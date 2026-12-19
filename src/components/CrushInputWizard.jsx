"use client";

import { useMemo, useState } from "react";
import UploadCard from "@/components/UploadCard";
import AnalyzeButton from "@/components/AnalyzeButton";
import { MIN_CHAT_IMAGES, MAX_CHAT_IMAGES, FREE_LIMIT } from "@/lib/analysis-tier";
import {
  CRUSH_RELATION_TYPES,
  CRUSH_KNOWN_PERIODS,
  CRUSH_CLOSENESS_LEVELS,
  CRUSH_MBTI_UNKNOWN,
  CRUSH_QUESTIONS,
  CRUSH_STORY_LABEL,
  CRUSH_STORY_HINT,
  CRUSH_STORY_MIN_LEN,
  CRUSH_STORY_MAX_LEN,
  CRUSH_RECENT_ISSUES_LABEL,
  CRUSH_RECENT_ISSUES_HINT,
  CRUSH_RECENT_ISSUE_EXAMPLES,
  CRUSH_RECENT_ISSUES_MAX_LEN,
  CRUSH_RELATIONSHIP_GOALS,
} from "@/constants/crush-scan";

/**
 * 입력 4블록 — v2 "차분하고 귀엽게".
 * [1] 카톡 캡처 → [2] 배경·MBTI → [3] 행동 8문항(한 화면에 한 문항) → [4] 그 순간 + 최근 이슈
 * 저장되는 값(id·value)은 기존과 같다. 화면 구성만 바뀌었다.
 */
const STEPS = [
  { key: "capture", label: "카톡 캡처" },
  { key: "background", label: "배경 정보" },
  { key: "behavior", label: "행동 질문" },
  { key: "story", label: "그 순간" },
];

const TEXT = "var(--mbti-warm-text)";
const BODY = "var(--mbti-warm-text-body)";
const MUTED = "var(--mbti-warm-text-muted)";

export default function CrushInputWizard({
  isPremium,
  isUpgrade = false,
  /** 첫 화면에서 캡처를 이미 올린 경우 1(배경 정보)부터 시작 */
  initialStep = 0,
  images,
  targetName,
  maxImages,
  background,
  onBackgroundChange,
  answers,
  onAnswer,
  story,
  onStoryChange,
  relationshipGoal,
  onRelationshipGoalChange,
  memo,
  onMemoChange,
  onAddImages,
  onRemoveImage,
  onTargetNameChange,
  requestAnalysis,
  canAnalyze,
  isAnalysisBusy,
  freeCount,
  imageCount,
  formIncompleteHint,
  onBackToTier,
}) {
  const [step, setStep] = useState(() => {
    const n = Number(initialStep);
    return Number.isFinite(n) ? Math.max(0, Math.min(STEPS.length - 1, Math.floor(n))) : 0;
  });
  const [qIndex, setQIndex] = useState(0);
  const lastQ = CRUSH_QUESTIONS.length - 1;

  const safeAnswers = answers || {};
  const answeredCount = useMemo(
    () => CRUSH_QUESTIONS.filter((q) => safeAnswers[q.id] !== undefined).length,
    [safeAnswers],
  );
  const chatCount = useMemo(
    () => (images || []).filter((i) => i.role !== "profile").length,
    [images],
  );
  const captureReady = chatCount >= MIN_CHAT_IMAGES && chatCount <= maxImages;
  const backgroundReady = Boolean(
    background?.relationType &&
      (background.relationType !== "other" ||
        (background?.relationTypeOther || "").trim().length > 0) &&
      background?.knownPeriod &&
      background?.closeness &&
      background?.myMbti,
  );
  const behaviorReady = answeredCount === CRUSH_QUESTIONS.length;
  const storyReady = (story || "").trim().length >= CRUSH_STORY_MIN_LEN;
  const stepDone = [captureReady, backgroundReady, behaviorReady, storyReady];
  const lastStep = STEPS.length - 1;

  const goTo = (n, { fromBack = false } = {}) => {
    const next = Math.max(0, Math.min(lastStep, n));
    if (next === 2) {
      if (fromBack) setQIndex(lastQ);
      else {
        const firstOpen = CRUSH_QUESTIONS.findIndex((q) => safeAnswers[q.id] === undefined);
        setQIndex(firstOpen === -1 ? 0 : firstOpen);
      }
    }
    setStep(next);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const currentQ = CRUSH_QUESTIONS[qIndex];
  const currentQAnswered = safeAnswers[currentQ?.id] !== undefined;

  const handleBack = () => {
    if (step === 0) return onBackToTier();
    if (step === 2 && qIndex > 0) return setQIndex(qIndex - 1);
    goTo(step - 1, { fromBack: true });
  };

  const nextEnabled =
    step === 2 ? (qIndex < lastQ ? currentQAnswered : behaviorReady) : stepDone[step];

  const handleNext = () => {
    if (!nextEnabled) return;
    if (step === 2 && qIndex < lastQ) return setQIndex(qIndex + 1);
    goTo(step + 1);
  };

  const pickAnswer = (qid, value) => {
    onAnswer(qid, value);
    if (qIndex < lastQ) {
      window.setTimeout(() => setQIndex((i) => Math.min(i + 1, lastQ)), 220);
    }
  };

  const used = freeCount?.used ?? 0;
  const helper = (() => {
    if (step === 0) {
      if (chatCount > maxImages) return `대화 캡처는 최대 ${maxImages}장까지예요`;
      if (chatCount < MIN_CHAT_IMAGES) {
        const left = MIN_CHAT_IMAGES - chatCount;
        return chatCount === 0
          ? `대화 캡처를 ${MIN_CHAT_IMAGES}장 이상 올려주세요`
          : `${left}장 더 올리면 다음으로 넘어갈 수 있어요`;
      }
      return "좋아요! 다음은 배경 정보예요";
    }
    if (step === 1) return backgroundReady ? "버튼 몇 번이면 끝나요" : "만난 경로·기간·친밀도·내 MBTI를 골라주세요";
    if (step === 2) return `8문항 중 ${answeredCount}개 답했어요`;
    if (!relationshipGoal) return "이 관계, 어떻게 하고 싶은지 하나만 골라주세요";
    if (formIncompleteHint) return formIncompleteHint;
    if (canAnalyze && !isPremium && freeCount && used < FREE_LIMIT) {
      return `무료 ${Math.max(0, FREE_LIMIT - used)}회 남음 · 약 5~15초`;
    }
    return null;
  })();

  return (
    <div className="relative z-10 pb-44 max-w-lg mx-auto w-full mbti-warm-fade-in">
      {/* 진행 표시 */}
      <div
        className="sticky top-16 z-30 -mx-4 px-4 pt-1 pb-3"
        style={{ background: "linear-gradient(180deg, #FFFCF5 70%, rgba(255,252,245,0))" }}
      >
        <div className="flex items-center justify-between h-12">
          <button
            type="button"
            onClick={handleBack}
            aria-label={step === 0 ? "처음 화면으로" : "이전"}
            className="w-11 h-11 -ml-2 flex items-center justify-center rounded-full"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3A2A1C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span className="v2-pill text-[13px] px-3 py-1">
            {step + 1} / {STEPS.length} {STEPS[step].label}
          </span>
        </div>
        <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "var(--v2-progress-bg)" }}>
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-out"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%`, background: "var(--v2-progress)" }}
          />
        </div>
      </div>

      {step === 0 && (
        <CaptureStep
          isUpgrade={isUpgrade}
          images={images}
          targetName={targetName}
          onAddImages={onAddImages}
          onRemoveImage={onRemoveImage}
          onTargetNameChange={onTargetNameChange}
          maxImages={maxImages}
          chatCount={chatCount}
        />
      )}
      {step === 1 && <BackgroundStep background={background} onChange={onBackgroundChange} />}
      {step === 2 && currentQ && (
        <QuestionStep
          q={currentQ}
          index={qIndex}
          total={CRUSH_QUESTIONS.length}
          answers={safeAnswers}
          onPick={pickAnswer}
          onJump={setQIndex}
        />
      )}
      {step === 3 && (
        <StoryStep
          story={story}
          onStoryChange={onStoryChange}
          goal={relationshipGoal}
          onGoalChange={onRelationshipGoalChange}
          memo={memo}
          onMemoChange={onMemoChange}
          chatCount={chatCount}
          backgroundReady={backgroundReady}
          answeredCount={answeredCount}
        />
      )}

      {/* 하단 고정 바 */}
      <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none">
        <div
          className="max-w-lg mx-auto px-5 pt-3 pb-6 pointer-events-auto"
          style={{ background: "linear-gradient(0deg, #FFF4DE 78%, rgba(255,244,222,0))" }}
        >
          {helper && (
            <p className="text-center text-[13px] mb-2" style={{ color: MUTED }}>
              {helper}
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={handleBack} className="v2-btn-ghost shrink-0 w-24 h-[58px] text-[15px]">
              {step === 0 ? "처음으로" : "이전"}
            </button>
            {step < lastStep ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={!nextEnabled}
                className="v2-btn-primary flex-1 h-[58px] text-[17px]"
              >
                {step === 2 && qIndex < lastQ ? "다음 질문" : "다음"}
              </button>
            ) : (
              <AnalyzeButton
                className="flex-1"
                canAnalyze={canAnalyze}
                freeCount={freeCount}
                imageCount={chatCount}
                onAnalyze={requestAnalysis}
                isLoading={isAnalysisBusy}
                isDeepTab={isPremium}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepTitle({ children, sub }) {
  return (
    <div className="mt-4 mb-4 px-1">
      <h2 className="text-[25px] font-extrabold leading-[1.4] tracking-[-0.02em]" style={{ color: TEXT }}>
        {children}
      </h2>
      {sub && (
        <p className="mt-1.5 text-[14px] leading-[1.55]" style={{ color: MUTED }}>
          {sub}
        </p>
      )}
    </div>
  );
}

function SectionLabel({ children, tag, tagTone = "required" }) {
  return (
    <p className="text-[14px] font-bold mb-2.5" style={{ color: TEXT }}>
      {children}
      {tag && (
        <span
          className="ml-1.5 text-[12px] font-medium"
          style={{ color: tagTone === "required" ? "var(--v2-pill-text)" : MUTED }}
        >
          {tag}
        </span>
      )}
    </p>
  );
}

function Chip({ active, onClick, children, className = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`v2-chip text-[14px] leading-snug ${className}`}
    >
      {children}
    </button>
  );
}

function StepBadge({ num }) {
  return (
    <div
      className="inline-flex items-center gap-2 mb-3 px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border"
      style={{
        background: "rgba(232,120,10,0.08)",
        borderColor: "rgba(232,120,10,0.12)",
        color: "var(--mbti-warm-accent)",
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--mbti-warm-accent)" }} />
      Step {num}
    </div>
  );
}

/** [1] 카톡 캡처 — 기존(d54baa3) 디자인 유지 */
function CaptureStep({
  isUpgrade,
  images,
  targetName,
  onAddImages,
  onRemoveImage,
  onTargetNameChange,
  maxImages,
  chatCount,
}) {
  return (
    <div className="px-0.5">
      <StepBadge num="01" />
      <h2 className="text-[22px] font-extrabold leading-snug mb-1.5" style={{ color: "var(--mbti-warm-text)" }}>
        먼저 카톡 캡처
        <br />
        {chatCount >= MIN_CHAT_IMAGES ? "잘 받았어요" : `최소 ${MIN_CHAT_IMAGES}장부터`}
      </h2>
      <p className="text-[13px] font-bold mb-1 leading-relaxed" style={{ color: "var(--mbti-warm-text-body)" }}>
        카톡 대화창 4~8장을 올려주세요 (최소 2장 이상)
      </p>
      <p className="text-[12px] mb-3 leading-relaxed" style={{ color: "var(--mbti-warm-text-muted)" }}>
        대화 {MIN_CHAT_IMAGES}~{Math.min(MAX_CHAT_IMAGES, maxImages)}장 + 프로필 1장(선택). 시간이 보이는 캡처가 제일 좋아요.
        여러 장일수록 답장 텀·말투 변화까지 읽어요.
        {isUpgrade ? " 방금 올린 캡처는 그대로 남아 있어요." : ""}
      </p>

      <UploadCard
        images={images}
        targetName={targetName}
        onAddImages={onAddImages}
        onRemoveImage={onRemoveImage}
        onTargetNameChange={onTargetNameChange}
        maxImages={maxImages}
        minImages={MIN_CHAT_IMAGES}
        tierHint=""
        allowProfile
      />

      <div
        className="rounded-2xl px-3.5 py-3 text-[11.5px] leading-relaxed"
        style={{ background: "rgba(255,255,255,0.7)", border: "1px solid rgba(200,180,150,0.28)" }}
      >
        <p className="font-extrabold text-[11px] mb-1" style={{ color: "var(--mbti-warm-text)" }}>
          {chatCount >= MIN_CHAT_IMAGES ? "다음은 2단계 — 배경·MBTI" : `캡처 ${MIN_CHAT_IMAGES}장부터 넘어갈 수 있어요`}
        </p>
        <p style={{ color: "var(--mbti-warm-text-muted)" }}>
          {chatCount >= MIN_CHAT_IMAGES
            ? "버튼 몇 번 누르면 끝나요. 1분이면 분석까지 갈 수 있어요."
            : "대화가 이어지도록 위·아래로 겹치게 1장 더 올려주세요."}
        </p>
      </div>
    </div>
  );
}

const MBTI_PAIRS = [
  ["E", "I"],
  ["N", "S"],
  ["T", "F"],
  ["J", "P"],
];

function lettersFrom(value) {
  if (typeof value === "string" && /^[EI][NS][TF][JP]$/.test(value)) return value.split("");
  return [null, null, null, null];
}

/** MBTI 16칸 대신 네 칸 토글 — 네 글자가 다 골라지면 값을 저장한다 */
function MbtiToggle({ value, onComplete, label }) {
  const [letters, setLetters] = useState(() => lettersFrom(value));
  const pick = (i, letter) => {
    const next = [...letters];
    next[i] = letter;
    setLetters(next);
    if (next.every(Boolean)) onComplete(next.join(""));
  };
  return (
    <div>
      <div className="grid grid-cols-4 gap-2" role="group" aria-label={label}>
        {MBTI_PAIRS.map((pair, i) => (
          <div key={pair.join("")} className="flex flex-col gap-1 rounded-2xl p-1" style={{ background: "var(--v2-soft)" }}>
            {pair.map((letter) => {
              const active = letters[i] === letter;
              return (
                <button
                  key={letter}
                  type="button"
                  onClick={() => pick(i, letter)}
                  aria-pressed={active}
                  className="h-10 rounded-xl text-[15px] font-extrabold transition-colors"
                  style={{
                    background: active ? "#FEE500" : "transparent",
                    color: active ? TEXT : MUTED,
                  }}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function BackgroundStep({ background, onChange }) {
  const b = background || {};
  const targetKnown = b.targetMbti && b.targetMbti !== CRUSH_MBTI_UNKNOWN;
  const [pickTarget, setPickTarget] = useState(Boolean(targetKnown));
  const myPreview = lettersFrom(b.myMbti);

  return (
    <div>
      <StepTitle sub="같은 행동도 관계에 따라 다르게 읽혀요. 버튼만 톡톡 누르면 돼요.">
        둘이 어떻게 만났는지부터
        <br />
        알려줘요
      </StepTitle>

      <div className="flex flex-col gap-3">
        <div className="v2-card p-4">
          <SectionLabel tag="필수">만난 경로</SectionLabel>
          <div className="flex flex-wrap gap-2">
            {CRUSH_RELATION_TYPES.map((o) => (
              <Chip
                key={o.value}
                active={b.relationType === o.value}
                onClick={() => onChange("relationType", o.value)}
                className="h-10 px-3.5 rounded-full"
              >
                {o.label}
              </Chip>
            ))}
          </div>
          {b.relationType === "other" && (
            <input
              type="text"
              value={b.relationTypeOther || ""}
              onChange={(e) => onChange("relationTypeOther", e.target.value.slice(0, 20))}
              placeholder="예) 동네 헬스장, 이웃"
              aria-label="만난 경로 직접 입력"
              className="mt-2.5 w-full h-11 rounded-2xl px-3.5 text-[14px]"
              style={{ background: "#FFFCF5", border: "1px solid var(--v2-line)", color: TEXT }}
            />
          )}
        </div>

        <div className="v2-card p-4">
          <SectionLabel>알고 지낸 기간</SectionLabel>
          <div className="grid grid-cols-4 gap-1.5">
            {CRUSH_KNOWN_PERIODS.map((o) => (
              <Chip
                key={o.value}
                active={b.knownPeriod === o.value}
                onClick={() => onChange("knownPeriod", o.value)}
                className="h-11 rounded-[14px] !text-[13px] px-1"
              >
                {o.label}
              </Chip>
            ))}
          </div>
          <div className="mt-4">
            <SectionLabel>지금 친밀도</SectionLabel>
            <div className="grid grid-cols-2 gap-1.5">
              {CRUSH_CLOSENESS_LEVELS.map((o) => (
                <Chip
                  key={o.value}
                  active={b.closeness === o.value}
                  onClick={() => onChange("closeness", o.value)}
                  className="h-11 rounded-[14px] !text-[13px]"
                >
                  {o.label}
                </Chip>
              ))}
            </div>
          </div>
        </div>

        <div className="v2-card p-4">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-[14px] font-bold" style={{ color: TEXT }}>
              내 MBTI <span className="ml-1 text-[12px] font-medium" style={{ color: "var(--v2-pill-text)" }}>필수</span>
            </p>
            <span className="text-[15px] font-extrabold tracking-[2px]" style={{ color: "var(--v2-pill-text)" }}>
              {myPreview.map((l) => l || "_").join("")}
            </span>
          </div>
          <MbtiToggle
            label="내 MBTI"
            value={b.myMbti}
            onComplete={(v) => onChange("myMbti", v)}
          />

          <div className="h-px my-4" style={{ background: "var(--mbti-warm-border)" }} />

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[14px] font-bold" style={{ color: TEXT }}>상대 MBTI</p>
              <p className="text-[12px] mt-0.5" style={{ color: MUTED }}>모르면 카톡 말투로 추정해요</p>
            </div>
            <div className="flex shrink-0 rounded-full p-[3px]" style={{ background: "var(--v2-soft)" }}>
              <button
                type="button"
                aria-pressed={!pickTarget}
                onClick={() => {
                  setPickTarget(false);
                  onChange("targetMbti", CRUSH_MBTI_UNKNOWN);
                }}
                className="h-9 px-3 rounded-full text-[13px] font-bold"
                style={{ background: !pickTarget ? "#FEE500" : "transparent", color: !pickTarget ? TEXT : MUTED }}
              >
                모름
              </button>
              <button
                type="button"
                aria-pressed={pickTarget}
                onClick={() => setPickTarget(true)}
                className="h-9 px-3 rounded-full text-[13px] font-bold"
                style={{ background: pickTarget ? "#FEE500" : "transparent", color: pickTarget ? TEXT : MUTED }}
              >
                직접 고르기
              </button>
            </div>
          </div>
          {pickTarget && (
            <div className="mt-3">
              <MbtiToggle
                label="상대 MBTI"
                value={targetKnown ? b.targetMbti : null}
                onComplete={(v) => onChange("targetMbti", v)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** [3] 행동 질문 — 한 화면에 한 문항, 고르면 다음 문항으로 */
function QuestionStep({ q, index, total, answers, onPick, onJump }) {
  const chosen = answers[q.id];
  return (
    <div className="px-1">
      <div className="mt-5 flex items-center justify-between">
        <span className="text-[14px] font-bold" style={{ color: MUTED }}>
          질문 {index + 1} / {total}
        </span>
        <div className="flex gap-1.5" aria-label="질문 이동">
          {CRUSH_QUESTIONS.map((item, i) => {
            const answered = answers[item.id] !== undefined;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onJump(i)}
                aria-label={`질문 ${i + 1}로 이동${answered ? " (답함)" : ""}`}
                className="h-4 flex items-center"
              >
                <span
                  className="block h-1.5 rounded-full transition-all"
                  style={{
                    width: i === index ? 18 : 6,
                    background:
                      i === index ? "var(--v2-progress)" : answered ? "#F6C98E" : "var(--v2-line)",
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {q.weight > 1 && (
        <span className="v2-pill mt-5 text-[12px] px-2.5 py-[3px]">핵심 질문</span>
      )}
      <h2
        className={`${q.weight > 1 ? "mt-2.5" : "mt-5"} text-[26px] font-extrabold leading-[1.4] tracking-[-0.02em]`}
        style={{ color: TEXT }}
      >
        {q.question}
      </h2>
      <p className="mt-1 text-[13px]" style={{ color: MUTED }}>{q.label}</p>

      <div className="mt-6 flex flex-col gap-2.5">
        {q.options.map((opt) => {
          const active = chosen === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onPick(q.id, opt.value)}
              aria-pressed={active}
              className="min-h-16 rounded-[22px] px-5 py-3 flex items-center justify-between gap-3 text-left text-[16px] transition-all active:scale-[0.99]"
              style={{
                background: active ? "#FEE500" : "#FFFFFF",
                border: active ? "1px solid transparent" : "1px solid var(--mbti-warm-border)",
                boxShadow: active ? "0 6px 16px rgba(240,200,0,0.25)" : "none",
                color: TEXT,
                fontWeight: active ? 800 : 500,
              }}
            >
              <span>{opt.label}</span>
              {active ? (
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                  <circle cx="12" cy="12" r="11" fill="#3A2A1C" />
                  <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#FEE500" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <span className="w-5 h-5 rounded-full shrink-0" style={{ border: "2px solid var(--v2-line)" }} />
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-center text-[13px]" style={{ color: MUTED }}>
        고르면 다음 질문으로 넘어가요
      </p>
    </div>
  );
}

function CheckChip({ ok, children }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px]"
      style={ok ? { background: "#E6F4EA", color: "#1F6B3A" } : { background: "var(--v2-progress-bg)", color: MUTED }}
    >
      {ok && (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#1F6B3A" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12l5 5 9-10" />
        </svg>
      )}
      {children}
    </span>
  );
}

/** [4] 마지막 — 원하는 관계 방향(4지선다) + 결정적 순간(필수) + 최근 이슈·현재 관계(권장) */
function StoryStep({ story, onStoryChange, goal, onGoalChange, memo, onMemoChange, chatCount, backgroundReady, answeredCount }) {
  const len = (story || "").trim().length;
  const ok = len >= CRUSH_STORY_MIN_LEN;
  const issueLen = (memo || "").trim().length;

  /** 예시 칩 — 누르면 그 문장이 칸에 들어간다(이미 있으면 무시) */
  const pickExample = (example) => {
    const cur = (memo || "").trim();
    if (cur.includes(example)) return;
    const next = cur ? `${cur}\n${example}` : example;
    onMemoChange(next.slice(0, CRUSH_RECENT_ISSUES_MAX_LEN));
  };
  const memoText = memo || "";

  return (
    <div>
      <StepTitle sub="어떻게 하고 싶은지까지 골라야 전략이 딱 맞아요.">
        마지막으로
        <br />
        세 가지만 알려줘요
      </StepTitle>

      <div className="flex flex-col gap-3">
        <div className="v2-card p-4">
          <p className="text-[14px] font-bold" style={{ color: TEXT }}>
            이 관계, 너는 어떻게 하고 싶어?
            <span className="ml-1.5 text-[12px] font-medium" style={{ color: "var(--v2-pill-text)" }}>1택</span>
          </p>
          <p className="text-[12px] mt-0.5" style={{ color: MUTED }}>
            고른 방향에 맞춰 리포트 전략이 달라져요
          </p>
          <div className="mt-3 flex flex-col gap-2" role="group" aria-label="원하는 관계 방향">
            {CRUSH_RELATIONSHIP_GOALS.map((opt) => {
              const active = goal === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onGoalChange(opt.value)}
                  aria-pressed={active}
                  className="min-h-[58px] rounded-[20px] px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99]"
                  style={{
                    background: active ? "#FEE500" : "#FFFFFF",
                    border: active ? "1px solid transparent" : "1px solid var(--mbti-warm-border)",
                    boxShadow: active ? "0 6px 16px rgba(240,200,0,0.25)" : "none",
                    color: TEXT,
                  }}
                >
                  <span className="min-w-0">
                    <span className="block text-[15.5px] leading-snug" style={{ fontWeight: active ? 800 : 600 }}>
                      {opt.label}
                    </span>
                    <span className="block text-[12px] mt-0.5" style={{ color: active ? "rgba(58,42,28,0.72)" : MUTED }}>
                      {opt.hint}
                    </span>
                  </span>
                  {active ? (
                    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                      <circle cx="12" cy="12" r="11" fill="#3A2A1C" />
                      <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#FEE500" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <span className="w-5 h-5 rounded-full shrink-0" style={{ border: "2px solid var(--v2-line)" }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="v2-card p-4">
          <label htmlFor="v2-story" className="block text-[14px] font-bold" style={{ color: TEXT }}>
            {CRUSH_STORY_LABEL}
            <span className="ml-1.5 text-[12px] font-medium" style={{ color: "var(--v2-pill-text)" }}>필수</span>
          </label>
          <p className="text-[12px] mt-0.5" style={{ color: MUTED }}>{CRUSH_STORY_HINT}</p>
          <textarea
            id="v2-story"
            value={story || ""}
            onChange={(e) => onStoryChange(e.target.value.slice(0, CRUSH_STORY_MAX_LEN))}
            placeholder={"예) 내가 아프다고 했더니 약까지 챙겨줬어.\n근데 카톡 답장은 하루에 두 줄이야."}
            rows={3}
            className="mt-2.5 w-full rounded-2xl p-3 text-[14px] resize-none"
            style={{ background: "#FFFCF5", border: `1px solid ${ok ? "#F2C94C" : "var(--v2-line)"}`, color: TEXT, lineHeight: 1.6 }}
          />
          <div className="flex justify-between mt-1 text-[12px]" style={{ color: MUTED }}>
            <span style={{ color: ok ? "#1F6B3A" : "var(--v2-pill-text)" }}>
              {ok ? "적혔어요" : `최소 ${CRUSH_STORY_MIN_LEN}자`}
            </span>
            <span className="tabular-nums">{len} / {CRUSH_STORY_MAX_LEN}</span>
          </div>
        </div>

        <div className="v2-card p-4">
          <label htmlFor="v2-memo" className="block text-[14px] font-bold" style={{ color: TEXT }}>
            {CRUSH_RECENT_ISSUES_LABEL}
            <span className="ml-1.5 text-[12px] font-medium" style={{ color: MUTED }}>선택</span>
          </label>
          <p className="text-[12px] mt-0.5 leading-relaxed" style={{ color: MUTED }}>{CRUSH_RECENT_ISSUES_HINT}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {CRUSH_RECENT_ISSUE_EXAMPLES.map((ex) => (
              <Chip
                key={ex}
                active={memoText.includes(ex)}
                onClick={() => pickExample(ex)}
                className="h-9 px-3 rounded-full !text-[13px]"
              >
                {ex}
              </Chip>
            ))}
          </div>
          <textarea
            id="v2-memo"
            value={memoText}
            onChange={(e) => onMemoChange(e.target.value.slice(0, CRUSH_RECENT_ISSUES_MAX_LEN))}
            placeholder={"직접 적어도 돼요"}
            rows={2}
            className="mt-2.5 w-full rounded-2xl p-3 text-[14px] resize-none"
            style={{ background: "#FFFCF5", border: "1px solid var(--v2-line)", color: TEXT, lineHeight: 1.6 }}
          />
          <div className="flex justify-end mt-1 text-[12px] tabular-nums" style={{ color: MUTED }}>
            {issueLen} / {CRUSH_RECENT_ISSUES_MAX_LEN}
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-1.5">
          <CheckChip ok={Boolean(goal)}>관계 방향</CheckChip>
          <CheckChip ok={chatCount >= MIN_CHAT_IMAGES}>캡처 {chatCount}장</CheckChip>
          <CheckChip ok={backgroundReady}>배경 정보</CheckChip>
          <CheckChip ok={answeredCount === CRUSH_QUESTIONS.length}>질문 {answeredCount}/{CRUSH_QUESTIONS.length}</CheckChip>
          <CheckChip ok={ok}>{ok ? "그 순간" : "그 순간 작성 전"}</CheckChip>
        </div>
      </div>
    </div>
  );
}
