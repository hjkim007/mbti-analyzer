"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import Header from "@/components/Header";
import TierPickScreen from "@/components/TierPickScreen";
import CrushInputWizard from "@/components/CrushInputWizard";
import PaymentModal from "@/components/PaymentModal";
import LoadingScreen from "@/components/LoadingScreen";
import ResultScreen from "@/components/ResultScreen";
import useAnalysis from "@/hooks/useAnalysis";
import usePayment from "@/hooks/usePayment";
import { getDeviceId } from "@/lib/device-id";
import {
  FREE_LIMIT,
  ANALYSIS_MODE,
  normalizeAnalysisMode,
  chatImageCap,
  MIN_CHAT_IMAGES,
} from "@/lib/analysis-tier";
import { softenOverallConfidenceForDisplay } from "@/lib/result-confidence";
import { normalizeCrushCore } from "@/lib/some-signals";
import { sanitizeAlternativeTypes } from "@/lib/alternative-types-sanitize";
import { isDevModeClient } from "@/lib/dev-mode";

export default function HomeContent() {
  const analysis = useAnalysis();
  const payment = usePayment();
  const formTopRef = useRef(null);

  /** 프리뷰(Vercel Preview)·로컬 dev 전용 테스트 모드 — 운영에선 서버가 항상 false */
  const [previewTestEnabled, setPreviewTestEnabled] = useState(false);
  const [testModeOn, setTestModeOn] = useState(true);
  /** 첫 화면 '샘플 대화로 미리보기' 로딩 중 */
  const [sampleLoading, setSampleLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/test-mode", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d?.enabled) {
          setPreviewTestEnabled(true);
          setTestModeOn(true);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const testModeActive = previewTestEnabled && testModeOn;

  const freeRemaining =
    analysis.freeCount != null
      ? Math.max(0, FREE_LIMIT - analysis.freeCount.used)
      : null;

  const handlePaymentConfirm = async () => {
    /** 프리뷰 테스트 모드 — 실제 PG 결제 없이 기존 테스트 잠금해제(유료 재분석) 로직을 유지 */
    if (testModeActive) {
      analysis.runPremiumTestAnalysis();
      return;
    }
    const deviceId = await getDeviceId();
    const paymentId = await payment.pay(deviceId);
    if (paymentId) {
      analysis.onPaymentComplete(paymentId);
    }
  };

  const normalizeResult = (raw) => {
    if (!raw) return null;
    const result = raw.data ?? raw;
    const analysisMode = normalizeAnalysisMode(
      result.analysisMode || ANALYSIS_MODE.FREE,
    );
    const tier =
      result.tier ||
      (analysisMode === ANALYSIS_MODE.PREMIUM ? "premium" : "free");

    const rankingsRaw = Array.isArray(result.mbtiRankings)
      ? result.mbtiRankings
      : [];
    const mbtiRankings = rankingsRaw
      .filter((x) => x && typeof x.mbtiType === "string")
      .map((x) => ({
        rank: Number(x.rank) || 0,
        mbtiType: String(x.mbtiType).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) || "XXXX",
        hint: typeof x.hint === "string" ? x.hint : "",
      }))
      .filter((x) => x.mbtiType.length === 4)
      .sort((a, b) => a.rank - b.rank);

    const rawConf = Number(result.confidence);
    const confidence = Number.isFinite(rawConf) ? Math.round(rawConf) : 0;

    return {
      mbtiType: result.mbtiType || "XXXX",
      emoji: result.emoji || "🤔",
      title: result.title || "",
      color: result.color || "#FEE500",
      /** 썸 코어: 호감 온도·지표·판정·속마음·멘트·타이밍 */
      ...normalizeCrushCore(result),
      /** [D] 사용자가 고른 원하는 관계 방향 (표시용) */
      relationshipGoal:
        typeof result.relationshipGoal === "string"
          ? result.relationshipGoal
          : null,
      confidence,
      confidenceDisplay: softenOverallConfidenceForDisplay(confidence),
      confidenceLevel: result.confidenceLevel || "LOW",
      confidenceReason:
        typeof result.confidenceReason === "string"
          ? result.confidenceReason
          : "",
      oneLineConclusion:
        typeof result.oneLineConclusion === "string"
          ? result.oneLineConclusion
          : "",
      keyEvidenceSummary: Array.isArray(result.keyEvidenceSummary)
        ? result.keyEvidenceSummary
            .filter((x) => x && typeof x === "object")
            .map((x) => ({
              snippet: typeof x.snippet === "string" ? x.snippet : "",
              axis:
                typeof x.axis === "string"
                  ? x.axis.replace(/[^A-Z]/gi, "").slice(0, 2).toUpperCase()
                  : "",
              insight: typeof x.insight === "string" ? x.insight : "",
            }))
            .filter((x) => x.snippet || x.insight)
        : [],
      tier,
      summary: result.summary || null,
      teaserBullets: Array.isArray(result.teaserBullets)
        ? result.teaserBullets
        : [],
      evidenceBullets: Array.isArray(result.evidenceBullets)
        ? result.evidenceBullets.map((x) =>
            typeof x === "object" && x !== null
              ? {
                  snippet:
                    typeof x.snippet === "string" ? x.snippet : String(x),
                  insight:
                    typeof x.insight === "string" ? x.insight : "",
                }
              : { snippet: String(x), insight: "" },
          )
        : [],
      lockedPreview: result.lockedPreview || null,
      indicators: (() => {
        const ind = result.indicators;
        if (!ind || typeof ind !== "object") return null;
        const keys = ["EI", "SN", "TF", "JP"];
        const out = {};
        for (const k of keys) {
          const v = ind[k];
          if (!v || typeof v !== "object") continue;
          const evidence = Array.isArray(v.evidence)
            ? v.evidence.map((e) => String(e))
            : [];
          out[k] = {
            result: String(v.result || "").slice(0, 1).toUpperCase(),
            score: Math.min(
              100,
              Math.max(0, Math.round(Number(v.score) || 0)),
            ),
            confidence: Math.min(
              100,
              Math.max(0, Math.round(Number(v.confidence) || 0)),
            ),
            evidence,
            interpretation:
              typeof v.interpretation === "string" ? v.interpretation : "",
            boundaryNote:
              typeof v.boundaryNote === "string" ? v.boundaryNote : "",
            strengthLabel:
              typeof v.strengthLabel === "string" ? v.strengthLabel : "",
          };
        }
        return Object.keys(out).length ? out : null;
      })(),
      highlights: result.highlights || {},
      traits: Array.isArray(result.traits) ? result.traits : [],
      tags: Array.isArray(result.tags) ? result.tags : [],
      conflicts: Array.isArray(result.conflicts)
        ? result.conflicts.map((c) =>
            typeof c === "object"
              ? c.description || c.indicator || JSON.stringify(c)
              : String(c),
          )
        : [],
      profile: result.profile || null,
      mbtiRankings,
      analysisMode,
      relationshipAndCommunication:
        result.relationshipAndCommunication &&
        typeof result.relationshipAndCommunication === "object"
          ? (() => {
              const r = result.relationshipAndCommunication;
              return {
                summary: typeof r.summary === "string" ? r.summary : "",
                tips: Array.isArray(r.tips) ? r.tips.map(String) : [],
                whenInterested:
                  typeof r.whenInterested === "string" ? r.whenInterested : "",
                whenUncomfortable:
                  typeof r.whenUncomfortable === "string"
                    ? r.whenUncomfortable
                    : "",
                whenClose: typeof r.whenClose === "string" ? r.whenClose : "",
                inConflict:
                  typeof r.inConflict === "string" ? r.inConflict : "",
                replyAndEmoji:
                  typeof r.replyAndEmoji === "string" ? r.replyAndEmoji : "",
                contactPreference:
                  typeof r.contactPreference === "string"
                    ? r.contactPreference
                    : "",
              };
            })()
          : null,
      workAndRoutine:
        result.workAndRoutine && typeof result.workAndRoutine === "object"
          ? {
              summary:
                typeof result.workAndRoutine.summary === "string"
                  ? result.workAndRoutine.summary
                  : "",
              tips: Array.isArray(result.workAndRoutine.tips)
                ? result.workAndRoutine.tips.map(String)
                : [],
            }
          : null,
      cautionAndMisread:
        result.cautionAndMisread &&
        typeof result.cautionAndMisread === "object"
          ? {
              points: Array.isArray(result.cautionAndMisread.points)
                ? result.cautionAndMisread.points.map(String)
                : [],
            }
          : null,
      practicalTips:
        result.practicalTips && typeof result.practicalTips === "object"
          ? {
              effectiveCommunication: Array.isArray(
                result.practicalTips.effectiveCommunication,
              )
                ? result.practicalTips.effectiveCommunication.map(String)
                : [],
              whenHurt: Array.isArray(result.practicalTips.whenHurt)
                ? result.practicalTips.whenHurt.map(String)
                : [],
              conflictAvoid: Array.isArray(result.practicalTips.conflictAvoid)
                ? result.practicalTips.conflictAvoid.map(String)
                : [],
              scheduling: Array.isArray(result.practicalTips.scheduling)
                ? result.practicalTips.scheduling.map(String)
                : [],
              emotionVsDirect:
                typeof result.practicalTips.emotionVsDirect === "string"
                  ? result.practicalTips.emotionVsDirect
                  : "",
            }
          : null,
      analysisLimitations:
        result.analysisLimitations &&
        typeof result.analysisLimitations === "object" &&
        Array.isArray(result.analysisLimitations.points)
          ? { points: result.analysisLimitations.points.map(String) }
          : null,
      alternativeTypes: sanitizeAlternativeTypes(
        result.alternativeTypes,
        result.mbtiType,
      ),
      quotedInsights: Array.isArray(result.quotedInsights)
        ? result.quotedInsights
            .filter((x) => x && typeof x === "object")
            .map((x) => ({
              quote: typeof x.quote === "string" ? x.quote : "",
              note: typeof x.note === "string" ? x.note : "",
            }))
            .filter((x) => x.quote || x.note)
        : [],
    };
  };

  /**
   * 첫 화면 '샘플 대화로 미리보기' — 샘플 카톡 캡처 6장을 올리고 바로 배경 정보(2/4) 단계로.
   * (샘플은 public/samples/kakao_sim_01~06.png · 실제 분석은 사용자가 답을 고른 뒤에만 돈다)
   */
  const handleSamplePreview = useCallback(async () => {
    if (sampleLoading) return;
    setSampleLoading(true);
    try {
      const names = ["01", "02", "03", "04", "05", "06"].map((n) => `kakao_sim_${n}.png`);
      const blobs = await Promise.all(
        names.map(async (name) => {
          const res = await fetch(`/samples/${name}`);
          if (!res.ok) throw new Error(`sample fetch failed: ${name}`);
          return res.blob();
        }),
      );
      const files = blobs.map(
        (b, i) => new File([b], names[i], { type: b.type || "image/png" }),
      );
      analysis.addImages(files, { role: "chat" });
      if (!analysis.targetName.trim()) analysis.setTargetName("팀장님");
      analysis.enterInputFlow("free", 1);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (err) {
      console.error("샘플 대화 불러오기 실패:", err);
    } finally {
      setSampleLoading(false);
    }
  }, [analysis, sampleLoading]);

  const handleGoPremium = useCallback(() => {
    /** 무료 결과의 잠금 카드·티저·CTA → 다시 입력하지 않고 결제 확인 모달로 직행.
     *  프리뷰 테스트 모드에서도 모달을 먼저 보여주고, 모달의 결제 버튼(handlePaymentConfirm)에서
     *  기존 테스트 잠금해제 로직을 탄다. */
    analysis.openUpgradePayment();
  }, [analysis]);

  const handleRequestAnalysis = () =>
    analysis.requestAnalysis({ testMode: testModeActive });

  /** 캡처를 더 넣고 싶을 때만 프리미엄 입력(업로드)으로 보낸다 */
  const handleAddCapturesThenPay = useCallback(() => {
    analysis.closeUpgradePayment();
    analysis.switchToPremiumTab();
    setTimeout(() => {
      formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, [analysis]);

  const normalizedResult = normalizeResult(analysis.result);

  /** 캡처(대화) 장수 — 무료·유료 모두 2~8장, 프로필은 별도 1장 */
  const chatCap = chatImageCap(
    analysis.isDeepTab ? ANALYSIS_MODE.PREMIUM : ANALYSIS_MODE.FREE,
  );
  const tierImagesOk =
    analysis.chatImageCount >= MIN_CHAT_IMAGES &&
    analysis.chatImageCount <= chatCap;

  const analyzeFormHint =
    (analysis.stage === "main" || analysis.stage === "payment") &&
    !analysis.isAnalysisBusy &&
    !analysis.canAnalyze
      ? !tierImagesOk
        ? analysis.chatImageCount < MIN_CHAT_IMAGES
          ? `카톡 대화 캡처를 ${MIN_CHAT_IMAGES}장 이상 올려주세요`
          : `대화 캡처는 최대 ${chatCap}장까지예요`
        : !analysis.backgroundComplete
          ? "만난 경로·기간·친밀도·내 MBTI를 골라주세요"
          : !analysis.allCheckAnswered
            ? "행동 8문항에 모두 답해주세요"
            : !analysis.storyComplete
              ? "설렜거나 헷갈렸던 순간을 5자 이상 적어주세요"
              : null
      : null;

  /** 결제 모달 중에도 프리미엄 마법사·무료 패널 언마운트 방지 */
  const showInputFlow =
    analysis.flowPhase === "input" &&
    (analysis.stage === "main" || analysis.stage === "payment");

  /** 첫 화면(티어 선택)은 심플 카카오 스타일 — 순백 배경 */
  const isPickTierLanding =
    analysis.stage === "main" && analysis.flowPhase === "pickTier";

  const useWarmShell =
    analysis.stage === "main" ||
    analysis.stage === "result" ||
    (analysis.stage === "payment" && analysis.flowPhase === "input");

  const loadingMode = analysis.isDeepTab
    ? ANALYSIS_MODE.PREMIUM
    : ANALYSIS_MODE.FREE;

  return (
    <div
      className={
        isPickTierLanding
          ? "mbti-kakao-shell"
          : useWarmShell
            ? "min-h-screen mbti-warm-shell"
            : "min-h-screen"
      }
    >
      <Header
        freeRemaining={freeRemaining}
        onGoHome={analysis.reset}
        showFreeBadge={isPickTierLanding}
      />

      <main
        className={`max-w-lg mx-auto px-4 relative ${isPickTierLanding ? "pb-6" : "pb-24"}`}
      >
        {previewTestEnabled && (
          <div
            className="mt-3 rounded-xl border border-violet-400/60 bg-violet-50/95 px-3 py-2 text-center text-[11px] text-violet-900"
            role="status"
          >
            <strong>🧪 프리뷰 테스트 모드</strong> — 결제 없이 유료 3단 리포트 열림{" "}
            <button
              type="button"
              onClick={() => setTestModeOn((v) => !v)}
              className="font-extrabold underline underline-offset-2"
            >
              {testModeOn ? "ON · 끄기" : "OFF · 켜기"}
            </button>
          </div>
        )}

        {isDevModeClient() && (
          <div
            className="mt-3 rounded-xl border border-amber-400/60 bg-amber-50/90 px-3 py-2 text-center text-[11px] text-amber-900"
            role="status"
          >
            <strong>DEV_MODE</strong>: 결제 단계 생략 · 브라우저 콘솔에 API 요청/응답 로그
            · Gemini 오류 시 아래에 JSON 표시
          </div>
        )}

        {analysis.geminiErrorDetail &&
          (analysis.stage === "main" || analysis.stage === "payment") && (
            <div className="mt-3 rounded-2xl border border-red-200 bg-red-50/95 p-3 text-left">
              <p className="text-xs font-bold text-red-700 mb-2">
                Gemini / 분석 오류 상세 (DEV_MODE)
              </p>
              <pre className="text-[10px] leading-snug text-red-900 whitespace-pre-wrap break-all max-h-64 overflow-y-auto font-mono bg-white/80 rounded-lg p-2 border border-red-100">
                {JSON.stringify(analysis.geminiErrorDetail, null, 2)}
              </pre>
              <button
                type="button"
                onClick={() => analysis.clearGeminiErrorDetail()}
                className="text-xs text-red-600 mt-2 underline"
              >
                상세 닫기
              </button>
            </div>
          )}

        {(analysis.error || payment.error) &&
          (analysis.stage === "main" || analysis.stage === "payment") && (
          <div className="mt-4 glass-highlight rounded-2xl p-3 text-center">
            <p className="text-xs font-bold text-red-600">
              {analysis.error || payment.error}
            </p>
            <button
              onClick={() => {
                analysis.setError(null);
                payment.clearError();
              }}
              className="text-xs text-gray-400 mt-1 underline"
            >
              닫기
            </button>
          </div>
        )}

        {analysis.stage === "main" &&
          analysis.flowPhase === "pickTier" && (
            <TierPickScreen
              onPickFree={() =>
                analysis.enterInputFlow(
                  "free",
                  analysis.chatImageCount >= MIN_CHAT_IMAGES ? 1 : 0,
                )
              }
              images={analysis.images}
              onAddImages={analysis.addImages}
              onRemoveImage={analysis.removeImage}
              onSamplePreview={handleSamplePreview}
              isSampleLoading={sampleLoading}
              maxImages={chatCap}
              minImages={MIN_CHAT_IMAGES}
            />
          )}

        {showInputFlow && (
          <div ref={formTopRef}>
            <CrushInputWizard
              isPremium={analysis.isDeepTab}
              isUpgrade={analysis.fromFreeResult}
              initialStep={analysis.initialStep}
              onBackToTier={analysis.backToTierPick}
              images={analysis.images}
              targetName={analysis.targetName}
              maxImages={analysis.maxImages}
              background={analysis.background}
              onBackgroundChange={analysis.setBackgroundField}
              answers={analysis.behaviorCheck}
              onAnswer={analysis.setCheckAnswer}
              story={analysis.story}
              onStoryChange={analysis.setStory}
              relationshipGoal={analysis.relationshipGoal}
              onRelationshipGoalChange={analysis.setRelationshipGoal}
              memo={analysis.memo}
              onMemoChange={analysis.setMemo}
              onAddImages={analysis.addImages}
              onRemoveImage={analysis.removeImage}
              onTargetNameChange={analysis.setTargetName}
              requestAnalysis={handleRequestAnalysis}
              canAnalyze={analysis.canAnalyze}
              isAnalysisBusy={analysis.isAnalysisBusy}
              freeCount={analysis.freeCount}
              isMulti={analysis.isMulti}
              hasMemo={analysis.hasMemo}
              imageCount={analysis.imageCount}
              formIncompleteHint={analyzeFormHint}
            />
          </div>
        )}

        <PaymentModal
          isOpen={analysis.stage === "payment" || analysis.upgradePayOpen}
          analysisCount={analysis.freeCount?.used ?? FREE_LIMIT}
          onConfirm={handlePaymentConfirm}
          onCancel={
            analysis.upgradePayOpen
              ? analysis.closeUpgradePayment
              : analysis.onPaymentCancel
          }
          isProcessing={payment.isProcessing}
          isDeepTab={analysis.isDeepTab || analysis.upgradePayOpen}
          fromResult={analysis.upgradePayOpen}
        />

        {analysis.stage === "loading" && (
          <LoadingScreen
            loadingStep={analysis.loadingStep}
            isMulti={analysis.isMulti}
            hasMemo={analysis.hasMemo}
            imageCount={analysis.images.length}
            mode={loadingMode}
          />
        )}

        {analysis.stage === "result" && normalizedResult && (
          <ResultScreen
            result={normalizedResult}
            targetName={analysis.targetName}
            memo={analysis.memo}
            isMulti={analysis.isMulti}
            hasMemo={analysis.hasMemo}
            onReset={analysis.reset}
            analysisMode={normalizedResult.analysisMode}
            onGoPremium={handleGoPremium}
            onAddCapturesThenPay={handleAddCapturesThenPay}
            testMode={testModeActive}
          />
        )}
      </main>
    </div>
  );
}
