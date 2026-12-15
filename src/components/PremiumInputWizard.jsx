"use client";

import { useState, useCallback, useMemo } from "react";
import UploadCard from "@/components/UploadCard";
import AnalyzeButton from "@/components/AnalyzeButton";
import ContextQuestions from "@/components/ContextQuestions";
import { MAX_IMAGES_SENT_PREMIUM } from "@/lib/analysis-tier";
import { CONTEXT_QUESTIONS } from "@/constants/context-questions";

/**
 * 프리미엄 입력 — 업로드 → 현실 맥락 5문항 → 확인(메모)·결제.
 * 무료와 같은 5문항을 쓴다(통합 퍼널). 무료 결과에서 올라온 경우 이미 고른 답이 그대로 남아 있다.
 */
export default function PremiumInputWizard({
  onBackToTier,
  images,
  targetName,
  memo,
  onAddImages,
  onRemoveImage,
  onTargetNameChange,
  onMemoChange,
  contextAnswers,
  onContextAnswer,
  maxImages,
  requestAnalysis,
  canAnalyze,
  isAnalysisBusy,
  freeCount,
  isMulti,
  hasMemo,
  imageCount,
  allContextAnswered,
  formIncompleteHint,
  /** 무료 결과의 잠금 CTA로 들어온 경우 — "이미 올린 캡처 그대로" 안내 */
  isUpgrade = false,
}) {
  const [step, setStep] = useState(0);
  const [fadeKey, setFadeKey] = useState(0);

  const nQ = CONTEXT_QUESTIONS.length;
  /** 0 업로드 · 1 현실 맥락 5문항 · 2 입력 확인 */
  const totalSteps = 3;
  const lastStep = totalSteps - 1;

  const goTo = useCallback((n) => {
    setFadeKey((k) => k + 1);
    setStep(n);
  }, []);

  const answeredCount = useMemo(
    () => CONTEXT_QUESTIONS.filter((q) => contextAnswers?.[q.id] !== undefined).length,
    [contextAnswers],
  );

  const progress = useMemo(
    () => ((step + 1) / totalSteps) * 100,
    [step, totalSteps],
  );

  const canGoNext = useCallback(() => {
    if (step === 0) return imageCount >= 1;
    if (step === 1) return allContextAnswered;
    return true;
  }, [step, imageCount, allContextAnswered]);

  const goNext = () => {
    if (canGoNext() && step < lastStep) goTo(step + 1);
  };

  const goPrev = () => {
    if (step > 0) goTo(step - 1);
  };

  const stepLabel =
    step === 0 ? "대화 캡처" : step === 1 ? "현실 맥락" : "입력 확인";

  const accent = "var(--mbti-warm-accent)";
  const accentLight = "var(--mbti-warm-accent-light)";

  return (
    <div className="relative z-10 pb-28 max-w-lg mx-auto w-full px-1">
      <div className="sticky top-0 z-20 pt-2 pb-3 -mx-1 px-1 bg-gradient-to-b from-[#fffbf0] via-[#fffbf0]/95 to-transparent">
        <div className="mbti-warm-card px-4 py-3">
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  background: accent,
                  boxShadow: `0 0 8px ${accentLight}`,
                }}
              />
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "var(--mbti-warm-text-body)" }}
              >
                {stepLabel}
              </span>
            </div>
            <span
              className="text-[10px] font-mono tabular-nums"
              style={{ color: "#c4b49a" }}
            >
              {step + 1}/{totalSteps}
            </span>
          </div>
          <div
            className="h-1 rounded-full overflow-hidden"
            style={{ background: "rgba(232,120,10,0.08)" }}
          >
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-out"
              style={{
                width: `${progress}%`,
                background: `linear-gradient(90deg, ${accent}, ${accentLight})`,
              }}
            />
          </div>
        </div>
      </div>

      <div key={fadeKey} className="mbti-warm-fade-in px-0.5">
        {step === 0 && (
          <div>
            <StepBadge num="01" />
            <h2
              className="text-2xl font-extrabold leading-snug mb-3"
              style={{ color: "var(--mbti-warm-text)" }}
            >
              {isUpgrade ? (
                <>
                  판정까지
                  <br />
                  한 걸음 남았어요
                </>
              ) : (
                <>
                  그 사람과의
                  <br />
                  카톡 캡처를 올려주세요
                </>
              )}
            </h2>
            <p
              className="text-sm mb-5 leading-relaxed"
              style={{ color: "var(--mbti-warm-text-muted)" }}
            >
              {isUpgrade ? (
                <>
                  방금 올린 캡처 그대로 써요. 다시 안 올려도 돼요.
                  <br />
                  위아래로 이어진 대화를 한 장만 더 넣으면 답장 텀까지 읽어요.
                </>
              ) : (
                <>
                  분석할 상대와의 대화 스크린샷이에요.
                  <br />
                  여러 장 쌓일수록 흐름과 답장 텐션이 또렷해져요 (최대 {maxImages}장).
                </>
              )}
            </p>
            <UploadCard
              images={images}
              targetName={targetName}
              onAddImages={onAddImages}
              onRemoveImage={onRemoveImage}
              onTargetNameChange={onTargetNameChange}
              maxImages={maxImages}
              tierHint={`분석은 대표 ${MAX_IMAGES_SENT_PREMIUM}장까지`}
              allowProfile
            />
          </div>
        )}

        {step === 1 && (
          <div>
            <StepBadge num="02" />
            <h2
              className="text-2xl font-extrabold leading-snug mb-2"
              style={{ color: "var(--mbti-warm-text)" }}
            >
              카톡 밖 현실은
              <br />
              어때요?
            </h2>
            <p
              className="text-sm mb-5 leading-relaxed"
              style={{ color: "var(--mbti-warm-text-muted)" }}
            >
              버튼 5번이면 끝나요. 같은 말투도 만나서의 온도에 따라 다르게 읽혀요.
            </p>
            <ContextQuestions
              answers={contextAnswers || {}}
              onAnswer={onContextAnswer}
            />
          </div>
        )}

        {step === lastStep && (
          <div>
            <StepBadge num="✓" />
            <h2
              className="text-2xl font-extrabold leading-snug mb-3"
              style={{ color: "var(--mbti-warm-text)" }}
            >
              거의 다 왔어요
              <br />
              이대로 분석할까요?
            </h2>
            <p
              className="text-sm mb-5 leading-relaxed"
              style={{ color: "var(--mbti-warm-text-muted)" }}
            >
              캡처에 안 담긴 분위기가 있으면 한 줄만 적어주세요. 없으면 그냥
              결제하고 시작해도 돼요. (선택)
            </p>
            <div
              className="mbti-warm-card p-4 mb-4"
              style={{ borderColor: "var(--mbti-warm-border)" }}
            >
              <label
                className="text-xs font-bold block mb-2"
                style={{ color: "var(--mbti-warm-text)" }}
              >
                직접 적고 싶은 내용{" "}
                <span
                  className="font-normal"
                  style={{ color: "var(--mbti-warm-text-muted)" }}
                >
                  (선택)
                </span>
              </label>
              <textarea
                value={memo}
                onChange={(e) => onMemoChange(e.target.value.slice(0, 300))}
                placeholder="예) 단톡방에선 말 많은데, 1:1로만 하면 조용해져요"
                rows={3}
                className="w-full text-sm rounded-2xl p-3.5 resize-none bg-white/70"
                style={{
                  border:
                    memo.trim().length > 0
                      ? "1.5px solid rgba(232,120,10,0.35)"
                      : "1.5px solid var(--mbti-warm-border)",
                  color: "var(--mbti-warm-text-body)",
                  lineHeight: 1.65,
                }}
              />
              <div className="flex justify-end mt-1">
                <span
                  className="text-[11px] tabular-nums"
                  style={{
                    color: memo.length > 260 ? "#EF4444" : "#c4b49a",
                  }}
                >
                  {memo.length} / 300
                </span>
              </div>
            </div>
            <div
              className="mbti-warm-card mt-2 p-4 text-sm leading-8"
              style={{ color: "var(--mbti-warm-text-body)" }}
            >
              <div
                className="font-bold text-xs mb-2 tracking-wide"
                style={{ color: "var(--mbti-warm-text)" }}
              >
                입력 요약
              </div>
              <div>📸 사진 {imageCount}장</div>
              <div>
                ✅ 현실 맥락 {answeredCount}/{nQ} 문항
              </div>
              {memo.trim() ? <div>📝 추가 메모 있음</div> : null}
            </div>
            <AnalyzeButton
              canAnalyze={canAnalyze}
              freeCount={freeCount}
              isMulti={isMulti}
              hasMemo={hasMemo}
              imageCount={imageCount}
              onAnalyze={requestAnalysis}
              isLoading={isAnalysisBusy}
              isDeepTab
              memoLength={memo.trim().length}
              showRelationship={false}
              behaviorOk={allContextAnswered}
              questionCount={nQ}
              formIncompleteHint={formIncompleteHint}
            />
          </div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none">
        <div className="max-w-lg mx-auto px-4 pb-6 pt-2 pointer-events-auto bg-gradient-to-t from-[#fff7e6] via-[#fff7e6]/95 to-transparent">
          <div className="flex justify-between items-center gap-2">
            <button
              type="button"
              onClick={step === 0 ? onBackToTier : goPrev}
              className="mbti-warm-card px-4 py-2.5 text-xs font-medium shrink-0"
              style={{
                color:
                  step === 0
                    ? "var(--mbti-warm-text-muted)"
                    : "var(--mbti-warm-text-body)",
              }}
            >
              ← {step === 0 ? "처음으로" : "이전"}
            </button>
            <div className="flex gap-1.5 items-center">
              {[0, 1, 2].map((gi) => {
                const active = gi === step;
                const past = gi < step;
                return (
                  <div
                    key={gi}
                    className="h-2 rounded transition-all duration-300"
                    style={{
                      width: active ? 24 : 8,
                      background: active
                        ? `linear-gradient(90deg, ${accent}, ${accentLight})`
                        : past
                          ? accentLight
                          : "rgba(232,120,10,0.12)",
                      boxShadow: active
                        ? "0 0 10px rgba(232,120,10,0.25)"
                        : "none",
                    }}
                  />
                );
              })}
            </div>
            {step < lastStep ? (
              <button
                type="button"
                onClick={goNext}
                disabled={!canGoNext()}
                className="mbti-warm-card px-4 py-2.5 text-xs font-semibold shrink-0 transition-all"
                style={{
                  color: canGoNext() ? accent : "var(--mbti-warm-text-muted)",
                  opacity: canGoNext() ? 1 : 0.6,
                }}
              >
                다음 →
              </button>
            ) : (
              <div className="w-[4.5rem] shrink-0" aria-hidden />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepBadge({ num }) {
  return (
    <div
      className="inline-flex items-center gap-2 mb-4 px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border"
      style={{
        background: "rgba(232,120,10,0.08)",
        borderColor: "rgba(232,120,10,0.12)",
        color: "var(--mbti-warm-accent)",
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ background: "var(--mbti-warm-accent)" }}
      />
      Step {num}
    </div>
  );
}
