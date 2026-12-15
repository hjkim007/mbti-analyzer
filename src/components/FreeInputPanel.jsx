"use client";

import UploadCard from "@/components/UploadCard";
import AnalyzeButton from "@/components/AnalyzeButton";
import ContextQuestions from "@/components/ContextQuestions";
import { MAX_IMAGES_FREE } from "@/lib/analysis-tier";
import { CONTEXT_QUESTIONS } from "@/constants/context-questions";

/**
 * 무료 빠른 추정 — 캡처 1장 + 현실 맥락 5문항 → 온도까지.
 * (말투만으로는 갈리지 않는 '실제 온도'를 버튼 5번으로 받아 결과에 반영한다)
 */
export default function FreeInputPanel({
  onBackToTier,
  images,
  targetName,
  onAddImages,
  onRemoveImage,
  onTargetNameChange,
  maxImages,
  requestAnalysis,
  canAnalyze,
  isAnalysisBusy,
  freeCount,
  isMulti,
  imageCount,
  formIncompleteHint,
  contextAnswers,
  onContextAnswer,
  contextAnsweredCount,
}) {
  const answered = contextAnsweredCount ?? 0;
  const total = CONTEXT_QUESTIONS.length;

  return (
    <div className="relative z-10 pb-28 max-w-lg mx-auto w-full px-1 mbti-warm-fade-in">
      <div className="sticky top-0 z-20 pt-2 pb-3 -mx-1 px-1 bg-gradient-to-b from-[#fffbf0] via-[#fffbf0]/95 to-transparent">
        <div className="mbti-warm-card px-4 py-3">
          <div className="flex justify-between items-center">
            <span
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--mbti-warm-text-body)" }}
            >
              캡처 + 현실 맥락
            </span>
            <span
              className="text-[10px] font-mono"
              style={{ color: "#c4b49a" }}
            >
              {imageCount > 0 ? "1" : "0"}/1 · {answered}/{total}
            </span>
          </div>
          <div
            className="h-1 rounded-full mt-2 overflow-hidden"
            style={{ background: "rgba(232,120,10,0.08)" }}
          >
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-out"
              style={{
                width: `${((imageCount > 0 ? 1 : 0) + answered) / (1 + total) * 100}%`,
                background:
                  "linear-gradient(90deg, var(--mbti-warm-accent), var(--mbti-warm-accent-light))",
              }}
            />
          </div>
        </div>
      </div>

      <div className="px-0.5">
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
          Step 01
        </div>
        <h2
          className="text-2xl font-extrabold leading-snug mb-3"
          style={{ color: "var(--mbti-warm-text)" }}
        >
          그 사람과의
          <br />
          카톡 캡처를 올려주세요
        </h2>
        <p
          className="text-sm mb-5 leading-relaxed"
          style={{ color: "var(--mbti-warm-text-muted)" }}
        >
          무료는 캡처 1장이면 돼요.
          <br />
          여러 장으로 흐름·답장 텐션까지 보려면 프리미엄(최대 5장)에서.
        </p>
        <UploadCard
          images={images}
          targetName={targetName}
          onAddImages={onAddImages}
          onRemoveImage={onRemoveImage}
          onTargetNameChange={onTargetNameChange}
          maxImages={maxImages}
          tierHint="대화 1장이면 충분"
          allowProfile={false}
        />

        {/* Step 02 — 현실 맥락 5문항 (버튼 5번, 15초) */}
        <div className="mt-7 mb-2 px-0.5">
          <div
            className="inline-flex items-center gap-2 mb-3 px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border"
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
            Step 02
          </div>
          <h3
            className="text-[17px] font-extrabold leading-snug mb-1"
            style={{ color: "var(--mbti-warm-text)" }}
          >
            카톡 밖 현실은 어때요?
          </h3>
          <p
            className="text-[12px] mb-3 leading-relaxed"
            style={{ color: "var(--mbti-warm-text-muted)" }}
          >
            버튼만 5번 누르면 돼요. 말투로는 안 갈리는 부분이 여기서 갈려요.
          </p>
          <ContextQuestions
            answers={contextAnswers || {}}
            onAnswer={onContextAnswer}
          />
        </div>

        <div className="mt-5">
          <AnalyzeButton
            canAnalyze={canAnalyze}
            freeCount={freeCount}
            isMulti={isMulti}
            hasMemo={false}
            imageCount={imageCount}
            onAnalyze={requestAnalysis}
            isLoading={isAnalysisBusy}
            isDeepTab={false}
            memoLength={0}
            relationshipOk
            behaviorOk={answered === total}
            questionCount={total}
            formIncompleteHint={formIncompleteHint}
            freePhotoOnly
          />
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none">
        <div className="max-w-lg mx-auto px-4 pb-6 pt-2 pointer-events-auto bg-gradient-to-t from-[#fff7e6] via-[#fff7e6]/95 to-transparent">
          <button
            type="button"
            onClick={onBackToTier}
            className="mbti-warm-card px-4 py-2.5 text-xs font-medium w-full"
            style={{ color: "var(--mbti-warm-text-body)" }}
          >
            ← 분석 방식 다시 선택
          </button>
        </div>
      </div>
    </div>
  );
}
