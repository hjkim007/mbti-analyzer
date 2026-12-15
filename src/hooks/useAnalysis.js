"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { fileToBase64 } from "@/lib/image-utils";
import { selectImagesForApi } from "@/lib/analysis-images";
import { getDeviceId } from "@/lib/device-id";
import { getLoadingSteps } from "@/constants/loading-steps";
import { supabase } from "@/lib/supabase";
import {
  FREE_LIMIT,
  MAX_IMAGES_FREE,
  MAX_IMAGES_PREMIUM,
  MAX_IMAGES_SENT_PREMIUM,
  ANALYSIS_MODE,
} from "@/lib/analysis-tier";
import { BEHAVIOR_QUESTIONS } from "@/constants/behavior-questions";
import { CONTEXT_QUESTIONS } from "@/constants/context-questions";
import {
  isDevModeClient,
  summarizeAnalyzeBodyForLog,
} from "@/lib/dev-mode";
/** Promise 거부값이 Event 등 비-Error 일 때 [object Event] 방지 */
function rejectReasonToMessage(err, fallback) {
  if (typeof err === "string" && err.trim()) return err;
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === "object" && typeof err.message === "string" && err.message)
    return err.message;
  return fallback;
}

export default function useAnalysis() {
  const [stage, setStage] = useState("main");
  /** pickTier: 무료/유료 카드 선택 전 · input: 캡처 입력 플로우 */
  const [flowPhase, setFlowPhase] = useState("pickTier");
  /** free | premium — UI 탭 (API mode와 동일) */
  const [activeTab, setActiveTabState] = useState("free");
  const [images, setImages] = useState([]);
  const [targetName, setTargetName] = useState("");
  const [memo, setMemo] = useState("");
  const [relationship, setRelationship] = useState(null);
  /** { q1: "A"|"B"|"skip", ... } */
  const [behaviorAnswers, setBehaviorAnswers] = useState({});
  /** 현실 맥락 5문항 — { meet: "lead", offline: "onlyme", ... } (무료·유료 공통) */
  const [contextAnswers, setContextAnswers] = useState({});
  /** 무료 결과에서 '결제하고 바로 열기' — 입력 화면 없이 결제 모달만 띄운다 */
  const [upgradePayOpen, setUpgradePayOpen] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [result, setResult] = useState(null);
  const [freeCount, setFreeCount] = useState(null);
  const [error, setError] = useState(null);
  /** DEV_MODE: 서버가 내려준 Gemini/분석 오류 상세(JSON 표시용) */
  const [geminiErrorDetail, setGeminiErrorDetail] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  /** 무료 결과의 잠금 CTA로 들어온 업그레이드인지 (입력 화면 카피 분기) */
  const [fromFreeResult, setFromFreeResult] = useState(false);
  const timerRef = useRef(null);
  /** 로고·처음으로 이동 시 진행 중 분석 응답이 늦게 도착해 화면을 덮어쓰지 않도록 */
  const loadingSessionRef = useRef(0);

  const imageCount = images.length;
  /** 프로필 사진 제외한 대화 캡처 수 */
  const chatImageCount = images.filter((i) => i.role !== "profile").length;
  const maxImages =
    activeTab === "premium" ? MAX_IMAGES_PREMIUM : MAX_IMAGES_FREE;
  const isMulti = chatImageCount >= 2;
  const hasMemo = memo.trim().length > 0;
  const isPremiumTab = activeTab === "premium";

  const answeredCount = Object.keys(behaviorAnswers).length;
  const allBehaviorAnswered = answeredCount === BEHAVIOR_QUESTIONS.length;

  const contextAnsweredCount = CONTEXT_QUESTIONS.filter(
    (q) => contextAnswers[q.id] !== undefined,
  ).length;
  const allContextAnswered = contextAnsweredCount === CONTEXT_QUESTIONS.length;

  /** 무료·유료 모두 '캡처 + 현실 맥락 5문항'이 기본 입력이다 */
  const canAnalyze = isPremiumTab
    ? chatImageCount >= 1 &&
      imageCount <= MAX_IMAGES_PREMIUM &&
      allContextAnswered
    : chatImageCount >= 1 &&
      chatImageCount <= MAX_IMAGES_FREE &&
      allContextAnswered;

  useEffect(() => {
    (async () => {
      try {
        const deviceId = await getDeviceId();
        const { data, error } = await supabase
          .from("profiles")
          .select("analysis_count")
          .eq("device_id", deviceId)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          const used = Math.max(
            0,
            Math.floor(Number(data.analysis_count) || 0),
          );
          setFreeCount({
            used,
            remaining: Math.max(0, FREE_LIMIT - used),
          });
        } else {
          setFreeCount({ used: 0, remaining: FREE_LIMIT });
        }
      } catch {
        /* 네트워크 오류 시 분석 API에서 재조회 */
      }
    })();
  }, []);

  /** Free 탭에서는 캡처만 — 메모 비움 */
  useEffect(() => {
    if (!isPremiumTab) {
      setMemo("");
    }
  }, [isPremiumTab]);

  const addImages = useCallback(
    (files, opts = {}) => {
      const role = opts.role === "profile" ? "profile" : "chat";
      const cap =
        activeTab === "premium" ? MAX_IMAGES_PREMIUM : MAX_IMAGES_FREE;
      const picked = Array.from(files || []).filter(
        (f) => f && typeof f.type === "string" && f.type.startsWith("image/"),
      );
      if (!picked.length) return;

      setImages((prev) => {
        const revoke = (img) => {
          if (img?.preview) URL.revokeObjectURL(img.preview);
        };

        /** 프로필: 1장만 유지, 자리가 없으면 마지막 대화 캡처와 교체 */
        if (role === "profile") {
          if (activeTab !== "premium") return prev;
          prev.filter((i) => i.role === "profile").forEach(revoke);
          let base = prev.filter((i) => i.role !== "profile");
          if (base.length >= cap) {
            revoke(base[base.length - 1]);
            base = base.slice(0, Math.max(0, cap - 1));
          }
          return [
            ...base,
            { file: picked[0], preview: URL.createObjectURL(picked[0]), role },
          ];
        }

        const chatCount = prev.filter((i) => i.role !== "profile").length;
        const slots = Math.max(0, cap - chatCount);
        const added = picked.slice(0, slots).map((f) => ({
          file: f,
          preview: URL.createObjectURL(f),
          role: "chat",
        }));
        return added.length ? [...prev, ...added] : prev;
      });

      /** 프리미엄: 프로필 포함 상한 유지(대화 상한은 프로필과 별개로 계산) */
    },
    [activeTab],
  );

  const removeImage = useCallback((idx) => {
    setImages((prev) => {
      const removed = prev[idx];
      if (removed?.preview) URL.revokeObjectURL(removed.preview);
      return prev.filter((_, i) => i !== idx);
    });
  }, []);

  /** 탭 전환 시 장 수 상한·메모 정리 */
  const handleTabChange = useCallback((tabId) => {
    setActiveTabState(tabId);
    if (tabId === "free") {
      setMemo("");
      setImages((prev) => {
        /** 무료는 대화 1장만 — 프로필 사진과 나머지 대화는 반납 */
        const chats = prev.filter((i) => i.role !== "profile");
        const kept = chats.slice(0, MAX_IMAGES_FREE);
        prev.forEach((img) => {
          if (!kept.includes(img) && img?.preview) {
            URL.revokeObjectURL(img.preview);
          }
        });
        return kept;
      });
    }
  }, []);

  /** 티어 카드에서 선택 후 입력 단계로 */
  const enterInputFlow = useCallback((tabId) => {
    handleTabChange(tabId);
    setFlowPhase("input");
  }, [handleTabChange]);

  /** 티어 선택 화면으로 — 폼 초기화 */
  const backToTierPick = useCallback(() => {
    loadingSessionRef.current += 1;
    clearInterval(timerRef.current);
    setError(null);
    setGeminiErrorDetail(null);
    images.forEach((img) => {
      if (img?.preview) URL.revokeObjectURL(img.preview);
    });
    setImages([]);
    setTargetName("");
    setMemo("");
    setRelationship(null);
    setBehaviorAnswers({});
    setContextAnswers({});
    setUpgradePayOpen(false);
    setActiveTabState("free");
    setFlowPhase("pickTier");
    setFromFreeResult(false);
  }, [images]);

  const setBehaviorAnswer = useCallback((questionId, choice) => {
    setBehaviorAnswers((prev) => ({ ...prev, [questionId]: choice }));
  }, []);

  const setContextAnswer = useCallback((questionId, value) => {
    setContextAnswers((prev) => ({ ...prev, [questionId]: value }));
  }, []);

  const startLoading = useCallback(
    (apiPromise, modeOverride) => {
      const sessionAtLoad = ++loadingSessionRef.current;
      setStage("loading");
      setLoadingStep(0);

      const mode =
        modeOverride ||
        (isPremiumTab ? ANALYSIS_MODE.PREMIUM : ANALYSIS_MODE.FREE);
      const { messages } = getLoadingSteps(isMulti, hasMemo, imageCount, mode);

      let step = 0;
      /** 3단계 로딩 — 긴 간격은 체감 대기만 늘림 */
      const intervalMs = 700;

      timerRef.current = setInterval(() => {
        step++;
        if (step < messages.length) {
          setLoadingStep(step);
        }
      }, intervalMs);

      apiPromise
        .then((data) => {
          clearInterval(timerRef.current);
          if (sessionAtLoad !== loadingSessionRef.current) return;

          if (!data) return;

          setLoadingStep(messages.length);

          setTimeout(() => {
            if (sessionAtLoad !== loadingSessionRef.current) return;
            setResult(data);
            if (data.freeCount) setFreeCount(data.freeCount);
            setStage("result");
          }, 220);
        })
        .catch((err) => {
          clearInterval(timerRef.current);
          if (sessionAtLoad !== loadingSessionRef.current) return;
          setError(
            rejectReasonToMessage(err, "분석 중 오류가 발생했어요."),
          );
          setStage("main");
        });
    },
    [isMulti, hasMemo, imageCount, isPremiumTab],
  );

  const callAnalyzeApi = useCallback(
    async (paymentId, modeOverride) => {
      const deviceId = await getDeviceId();
      const mode =
        modeOverride ||
        (isPremiumTab ? ANALYSIS_MODE.PREMIUM : ANALYSIS_MODE.FREE);

      const imageTier =
        mode === ANALYSIS_MODE.PREMIUM ? "premium" : "free";
      /** 프리미엄은 대화 여러 장 + 프로필 1장(역할 표시해 전송) */
      const forEncode =
        mode === ANALYSIS_MODE.PREMIUM
          ? selectImagesForApi(images, MAX_IMAGES_SENT_PREMIUM)
          : images;
      const toEncode =
        mode === ANALYSIS_MODE.PREMIUM
          ? forEncode
          : forEncode.filter((i) => i.role !== "profile").slice(0, MAX_IMAGES_FREE);
      const total = toEncode.length;
      const base64Images = await Promise.all(
        toEncode.map(async (img) => {
          const converted = await fileToBase64(img.file, total, undefined, {
            tier: imageTier,
          });
          return {
            base64Data: converted.base64Data,
            mimeType: converted.mimeType,
            role: img.role === "profile" ? "profile" : "chat",
          };
        }),
      );

      const payload = {
        deviceId,
        targetName: targetName || "미지정",
        memo:
          mode === ANALYSIS_MODE.FREE
            ? ""
            : (memo && String(memo).trim()) || "",
        images: base64Images,
        paymentId,
        mode,
        /** 현실 맥락 5문항 — 무료에서도 분석에 반영 */
        contextAnswers,
        ...(mode === ANALYSIS_MODE.FREE
          ? {}
          : {
              relationship: relationship || undefined,
              behaviorAnswers,
            }),
      };

      if (isDevModeClient()) {
        console.log(
          "[DEV_MODE] /api/analyze 요청(클라이언트)",
          JSON.stringify(summarizeAnalyzeBodyForLog(payload), null, 2),
        );
      }

      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (isDevModeClient()) {
        console.log(
          "[DEV_MODE] /api/analyze 응답(클라이언트)",
          JSON.stringify(data, null, 2),
        );
      }

      if (!data.success) {
        if (isDevModeClient() && data.devGeminiError) {
          setGeminiErrorDetail(data.devGeminiError);
        } else {
          setGeminiErrorDetail(null);
        }
        if (data.error === "PAYMENT_REQUIRED") {
          setFreeCount(data.freeCount);
          throw new Error("PAYMENT_REQUIRED");
        }
        throw new Error(data.message || "분석에 실패했습니다");
      }

      setGeminiErrorDetail(null);
      return data;
    },
    [
      images,
      targetName,
      memo,
      isPremiumTab,
      relationship,
      behaviorAnswers,
      contextAnswers,
    ],
  );

  const requestAnalysis = useCallback(async () => {
    if (!canAnalyze) return;
    // 로딩 중 중복 요청 방지: 병렬 호출 시 나중에 실패한 요청이 setStage("main")으로 성공 화면을 덮어쓸 수 있음
    if (stage === "loading") return;
    setError(null);
    setGeminiErrorDetail(null);

    const mode = isPremiumTab ? ANALYSIS_MODE.PREMIUM : ANALYSIS_MODE.FREE;

    if (mode === ANALYSIS_MODE.PREMIUM) {
      if (isDevModeClient()) {
        setIsChecking(true);
        try {
          startLoading(callAnalyzeApi(null, ANALYSIS_MODE.PREMIUM));
        } catch (err) {
          setError(rejectReasonToMessage(err, "분석 요청을 시작할 수 없습니다."));
          setStage("main");
        } finally {
          setIsChecking(false);
        }
        return;
      }
      setStage("payment");
      return;
    }

    const used = freeCount?.used ?? 0;
    if (used >= FREE_LIMIT) {
      if (isDevModeClient()) {
        setIsChecking(true);
        try {
          startLoading(
            callAnalyzeApi(null, ANALYSIS_MODE.FREE).catch((err) => {
              if (
                err instanceof Error &&
                err.message === "PAYMENT_REQUIRED"
              ) {
                clearInterval(timerRef.current);
                setActiveTabState("premium");
                setStage("payment");
                setError(
                  "무료 횟수가 부족해요. 프리미엄 탭에서 결제 후 진행해 주세요.",
                );
                return null;
              }
              throw err;
            }),
          );
        } catch (err) {
          setError(rejectReasonToMessage(err, "분석 요청을 시작할 수 없습니다."));
          setStage("main");
        } finally {
          setIsChecking(false);
        }
        return;
      }
      setError(
        "무료 빠른 추정 3회를 모두 사용했어요. 프리미엄 리포트를 위해 결제를 진행해 주세요.",
      );
      setActiveTabState("premium");
      setStage("payment");
      return;
    }

    setIsChecking(true);

    try {
      const apiPromise = callAnalyzeApi(null, ANALYSIS_MODE.FREE);

      startLoading(
        apiPromise.catch((err) => {
          if (
            err instanceof Error &&
            err.message === "PAYMENT_REQUIRED"
          ) {
            clearInterval(timerRef.current);
            setActiveTabState("premium");
            setStage("payment");
            setError(
              "무료 횟수가 부족해요. 프리미엄 탭에서 결제 후 진행해 주세요.",
            );
            return null;
          }
          throw err;
        }),
      );
    } catch (err) {
      setError(rejectReasonToMessage(err, "분석 요청을 시작할 수 없습니다."));
      setStage("main");
    } finally {
      setIsChecking(false);
    }
  }, [canAnalyze, callAnalyzeApi, startLoading, isPremiumTab, freeCount, stage]);

  const onPaymentComplete = useCallback(
    async (paymentId) => {
      if (!paymentId) return;

      setError(null);
      setGeminiErrorDetail(null);
      setUpgradePayOpen(false);
      const apiPromise = callAnalyzeApi(paymentId, ANALYSIS_MODE.PREMIUM);
      /** 무료 결과에서 올라온 결제도 프리미엄 로딩 문구를 쓴다 */
      startLoading(apiPromise, ANALYSIS_MODE.PREMIUM);
    },
    [callAnalyzeApi, startLoading],
  );

  const onPaymentCancel = useCallback(() => {
    setUpgradePayOpen(false);
    /** 무료 결과에서 열었던 결제는 결과 화면으로 되돌아간다(입력 화면 아님) */
    setStage((prev) => (prev === "payment" ? "main" : prev));
    setError(null);
    setGeminiErrorDetail(null);
  }, []);

  /**
   * 무료 결과의 잠금 CTA → 이미 올린 캡처·5문항 그대로 결제 모달로 직행.
   * (다시 입력하지 않는다) */
  const openUpgradePayment = useCallback(() => {
    setError(null);
    setUpgradePayOpen(true);
  }, []);

  const closeUpgradePayment = useCallback(() => {
    setUpgradePayOpen(false);
  }, []);

  /** Free 결과 → 프리미엄 탭으로 (이미지·이름 유지) */
  const switchToPremiumTab = useCallback(() => {
    clearInterval(timerRef.current);
    setStage("main");
    setLoadingStep(0);
    setResult(null);
    setError(null);
    setGeminiErrorDetail(null);
    setActiveTabState("premium");
    setFlowPhase("input");
    setFromFreeResult(true);
  }, []);

  const reset = useCallback(() => {
    loadingSessionRef.current += 1;
    clearInterval(timerRef.current);
    setStage("main");
    setLoadingStep(0);
    setResult(null);
    images.forEach((img) => {
      if (img.preview) URL.revokeObjectURL(img.preview);
    });
    setImages([]);
    setTargetName("");
    setMemo("");
    setRelationship(null);
    setBehaviorAnswers({});
    setContextAnswers({});
    setUpgradePayOpen(false);
    setError(null);
    setGeminiErrorDetail(null);
    setActiveTabState("free");
    setFlowPhase("pickTier");
    setFromFreeResult(false);
  }, [images]);

  /** 분석 API 호출 중(버튼 중복 클릭 방지): 확인 중 또는 로딩 스테이지 */
  const isAnalysisBusy = isChecking || stage === "loading";

  const clearGeminiErrorDetail = useCallback(() => setGeminiErrorDetail(null), []);

  return {
    stage,
    flowPhase,
    enterInputFlow,
    backToTierPick,
    activeTab,
    setActiveTab: handleTabChange,
    images,
    targetName,
    memo,
    relationship,
    behaviorAnswers,
    contextAnswers,
    answeredCount,
    allBehaviorAnswered,
    contextAnsweredCount,
    allContextAnswered,
    upgradePayOpen,
    openUpgradePayment,
    closeUpgradePayment,
    setRelationship,
    loadingStep,
    result,
    freeCount,
    error,
    geminiErrorDetail,
    isChecking,
    isAnalysisBusy,
    imageCount,
    chatImageCount,
    maxImages,
    isMulti,
    hasMemo,
    canAnalyze,
    isDeepTab: isPremiumTab,
    fromFreeResult,

    addImages,
    removeImage,
    setTargetName,
    setMemo,
    setBehaviorAnswer,
    setContextAnswer,
    requestAnalysis,
    onPaymentComplete,
    onPaymentCancel,
    switchToPremiumTab,
    reset,
    setError,
    clearGeminiErrorDetail,
  };
}
