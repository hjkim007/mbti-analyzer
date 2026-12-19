"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { encodeImagesForApi } from "@/lib/image-utils";
import { selectImagesForApi } from "@/lib/analysis-images";
import { getDeviceId } from "@/lib/device-id";
import { getLoadingSteps } from "@/constants/loading-steps";
import { supabase } from "@/lib/supabase";
import {
  FREE_LIMIT,
  MAX_IMAGES_FREE,
  MAX_IMAGES_PREMIUM,
  MAX_IMAGES_SENT_FREE,
  MAX_IMAGES_SENT_PREMIUM,
  ANALYSIS_MODE,
  chatImageCap,
  MIN_CHAT_IMAGES,
} from "@/lib/analysis-tier";
import {
  CRUSH_QUESTIONS,
  CRUSH_STORY_MIN_LEN,
  CRUSH_MBTI_UNKNOWN,
  CRUSH_RELATIONSHIP_GOAL_DEFAULT,
} from "@/constants/crush-scan";
import {
  isDevModeClient,
  summarizeAnalyzeBodyForLog,
} from "@/lib/dev-mode";

/** [A] 배경 초기값 — 상대 MBTI는 기본 '모름(자동 추정)' */
const DEFAULT_BACKGROUND = {
  relationType: "",
  relationTypeOther: "",
  knownPeriod: "",
  closeness: "",
  myMbti: "",
  targetMbti: CRUSH_MBTI_UNKNOWN,
};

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
  /** pickTier: 통합 첫 화면(랜딩·업로드) · input: 입력 플로우 */
  const [flowPhase, setFlowPhase] = useState("pickTier");
  /** 입력 마법사가 처음 열릴 때 시작할 단계 (0=캡처, 1=배경 …) — 첫 화면에서 캡처를 이미 올렸으면 1 */
  const [initialStep, setInitialStep] = useState(0);
  /** free | premium — UI 탭 (API mode와 동일) */
  const [activeTab, setActiveTabState] = useState("free");
  const [images, setImages] = useState([]);
  const [targetName, setTargetName] = useState("");
  /** [C-2] 큰 이슈·최근 이슈 & 현재 관계 상태 (선택·권장) */
  const [memo, setMemo] = useState("");
  /** [A] 배경 & MBTI */
  const [background, setBackground] = useState(DEFAULT_BACKGROUND);
  /** [B] 행동 8문항 — { meet: "lead", offline: "onlyme", ... } */
  const [behaviorCheck, setBehaviorCheck] = useState({});
  /** [C-1] 필수 주관식 */
  const [story, setStory] = useState("");
  /** [D] 원하는 관계 방향 — 4/4 화면 상단 4지선다 (기본: 사귀고 싶어) */
  const [relationshipGoal, setRelationshipGoal] = useState(
    CRUSH_RELATIONSHIP_GOAL_DEFAULT,
  );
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
  const maxImages = chatImageCap(activeTab);
  const isMulti = chatImageCount >= 2;
  const hasMemo = memo.trim().length > 0;
  const isPremiumTab = activeTab === "premium";

  const checkAnsweredCount = CRUSH_QUESTIONS.filter(
    (q) => behaviorCheck[q.id] !== undefined,
  ).length;
  const allCheckAnswered = checkAnsweredCount === CRUSH_QUESTIONS.length;
  const backgroundComplete = Boolean(
    background.relationType &&
      (background.relationType !== "other" ||
        background.relationTypeOther.trim().length > 0) &&
      background.knownPeriod &&
      background.closeness &&
      background.myMbti,
  );
  const storyComplete = story.trim().length >= CRUSH_STORY_MIN_LEN;

  /** 무료·유료 모두 '배경 + 8문항 + 주관식 + 캡처'가 기본 입력이다 */
  const canAnalyze =
    chatImageCount >= MIN_CHAT_IMAGES &&
    chatImageCount <= maxImages &&
    backgroundComplete &&
    allCheckAnswered &&
    storyComplete;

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

        /** 프로필: 1장만 유지(대화 캡처 자리는 건드리지 않는다) */
        if (role === "profile") {
          prev.filter((i) => i.role === "profile").forEach(revoke);
          const base = prev.filter((i) => i.role !== "profile");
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

  /** 탭 전환 — 입력값(배경·문항·주관식)은 그대로 두고 캡처 장수만 상한에 맞춘다 */
  const handleTabChange = useCallback((tabId) => {
    setActiveTabState(tabId);
    const cap = tabId === "premium" ? MAX_IMAGES_PREMIUM : MAX_IMAGES_FREE;
    setImages((prev) => {
      const chats = prev.filter((i) => i.role !== "profile");
      const profiles = prev.filter((i) => i.role === "profile").slice(0, 1);
      const kept = [...chats.slice(0, cap), ...profiles];
      prev.forEach((img) => {
        if (!kept.includes(img) && img?.preview) {
          URL.revokeObjectURL(img.preview);
        }
      });
      return kept;
    });
  }, []);

  /** 첫 화면(또는 무료 진입)에서 입력 단계로. step: 마법사 시작 단계(0=캡처 · 1=배경 …) */
  const enterInputFlow = useCallback((tabId, step = 0) => {
    handleTabChange(tabId);
    const n = Number(step);
    setInitialStep(Number.isFinite(n) ? Math.max(0, Math.min(3, Math.floor(n))) : 0);
    setFlowPhase("input");
  }, [handleTabChange]);

  /** 입력 화면 '처음으로' → 통합 첫 화면(랜딩)으로. 올린 캡처·입력값은 그대로 둔다(첫 화면에서 이어서 업로드/재진입). */
  const backToTierPick = useCallback(() => {
    loadingSessionRef.current += 1;
    clearInterval(timerRef.current);
    setError(null);
    setGeminiErrorDetail(null);
    setUpgradePayOpen(false);
    setActiveTabState("free");
    setFlowPhase("pickTier");
    setFromFreeResult(false);
  }, []);

  const setBackgroundField = useCallback((key, value) => {
    setBackground((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setCheckAnswer = useCallback((questionId, choice) => {
    setBehaviorCheck((prev) => ({ ...prev, [questionId]: choice }));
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
    async (paymentId, modeOverride, opts = {}) => {
      const deviceId = await getDeviceId();
      const mode =
        modeOverride ||
        (isPremiumTab ? ANALYSIS_MODE.PREMIUM : ANALYSIS_MODE.FREE);

      const imageTier = mode === ANALYSIS_MODE.PREMIUM ? "premium" : "free";
      /** 무료·유료 모두 대화 8장 + 프로필 1장 — 상한 안에서 대표 장만 인코딩 */
      const sendCap =
        mode === ANALYSIS_MODE.PREMIUM
          ? MAX_IMAGES_SENT_PREMIUM
          : MAX_IMAGES_SENT_FREE;
      const toEncode = selectImagesForApi(images, sendCap);

      const { images: base64Images } = await encodeImagesForApi(toEncode, {
        tier: imageTier,
      });

      const payload = {
        deviceId,
        targetName: targetName || "미지정",
        memo: (memo && String(memo).trim()) || "",
        images: base64Images,
        paymentId,
        mode,
        /** 설계서 v2 [A][B][C] + [D] 원하는 관계 방향 */
        background,
        behaviorCheck,
        story,
        relationshipGoal,
        ...(opts?.testMode ? { testMode: true } : {}),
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
    [images, targetName, memo, isPremiumTab, background, behaviorCheck, story, relationshipGoal],
  );

  const requestAnalysis = useCallback(async (options = {}) => {
    if (!canAnalyze) return;
    // 로딩 중 중복 요청 방지: 병렬 호출 시 나중에 실패한 요청이 setStage("main")으로 성공 화면을 덮어쓸 수 있음
    if (stage === "loading") return;
    setError(null);
    setGeminiErrorDetail(null);

    const mode = isPremiumTab ? ANALYSIS_MODE.PREMIUM : ANALYSIS_MODE.FREE;

    /** 프리뷰 테스트 모드 — 결제·무료 횟수 한도 없이 바로 분석(서버가 preview 배포에서만 허용) */
    if (options?.testMode) {
      setIsChecking(true);
      try {
        startLoading(callAnalyzeApi(null, mode, { testMode: true }), mode);
      } catch (err) {
        setError(rejectReasonToMessage(err, "분석 요청을 시작할 수 없습니다."));
        setStage("main");
      } finally {
        setIsChecking(false);
      }
      return;
    }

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
                  "무료 횟수가 부족해요. 정밀 리포트 탭에서 결제 후 진행해 주세요.",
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
        "무료 분석 횟수를 모두 사용했어요. 정밀 리포트를 위해 결제를 진행해 주세요.",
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
              "무료 횟수가 부족해요. 정밀 리포트 탭에서 결제 후 진행해 주세요.",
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

  /** 프리뷰 테스트 모드 — 무료 결과에서 결제 없이 바로 유료 리포트 실행(기존 입력 그대로) */
  const runPremiumTestAnalysis = useCallback(() => {
    if (stage === "loading") return;
    setError(null);
    setGeminiErrorDetail(null);
    setUpgradePayOpen(false);
    const apiPromise = callAnalyzeApi(null, ANALYSIS_MODE.PREMIUM, { testMode: true });
    startLoading(apiPromise, ANALYSIS_MODE.PREMIUM);
  }, [callAnalyzeApi, startLoading, stage]);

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
   * 무료 결과의 잠금 CTA → 이미 올린 캡처·8문항·주관식 그대로 결제 모달로 직행.
   * (다시 입력하지 않는다) */
  const openUpgradePayment = useCallback(() => {
    setError(null);
    setUpgradePayOpen(true);
  }, []);

  const closeUpgradePayment = useCallback(() => {
    setUpgradePayOpen(false);
  }, []);

  /** Free 결과 → 프리미엄 탭으로 (입력값 유지) */
  const switchToPremiumTab = useCallback(() => {
    clearInterval(timerRef.current);
    setStage("main");
    setLoadingStep(0);
    setResult(null);
    setError(null);
    setGeminiErrorDetail(null);
    setInitialStep(0);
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
    setBackground(DEFAULT_BACKGROUND);
    setBehaviorCheck({});
    setStory("");
    setRelationshipGoal(CRUSH_RELATIONSHIP_GOAL_DEFAULT);
    setInitialStep(0);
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
    initialStep,
    images,
    targetName,
    memo,
    background,
    behaviorCheck,
    story,
    relationshipGoal,
    setRelationshipGoal,
    checkAnsweredCount,
    allCheckAnswered,
    backgroundComplete,
    storyComplete,
    upgradePayOpen,
    openUpgradePayment,
    closeUpgradePayment,
    setBackgroundField,
    setCheckAnswer,
    setStory,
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
    requestAnalysis,
    runPremiumTestAnalysis,
    onPaymentComplete,
    onPaymentCancel,
    switchToPremiumTab,
    reset,
    setError,
    clearGeminiErrorDetail,
  };
}
