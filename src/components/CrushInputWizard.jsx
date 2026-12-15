"use client";

import { useMemo, useState } from "react";
import UploadCard from "@/components/UploadCard";
import AnalyzeButton from "@/components/AnalyzeButton";
import {
  CRUSH_RELATION_TYPES,
  CRUSH_KNOWN_PERIODS,
  CRUSH_CLOSENESS_LEVELS,
  CRUSH_MBTI_TYPES,
  CRUSH_MBTI_UNKNOWN,
  CRUSH_QUESTIONS,
  CRUSH_STORY_LABEL,
  CRUSH_STORY_MIN_LEN,
  CRUSH_STORY_MAX_LEN,
  CRUSH_RELATION_LABEL_MAP,
  CRUSH_PERIOD_LABEL_MAP,
  CRUSH_CLOSENESS_LABEL_MAP,
  CRUSH_EXTRA_MAX_LEN,
} from "@/constants/crush-scan";

const ACCENT = "var(--mbti-warm-accent)";
const ACCENT_LIGHT = "var(--mbti-warm-accent-light)";

const STEPS = [
  { key: "background", label: "배경·MBTI", short: "01" },
  { key: "behavior", label: "행동 8문항", short: "02" },
  { key: "story", label: "그 순간", short: "03" },
  { key: "capture", label: "카톡 캡처", short: "04" },
];

/**
 * 카톡 썸 스캐너 v2 공통 입력 퍼널 — 무료/유료가 **같은 4블록**을 쓴다.
 * [A] 배경·MBTI → [B] 행동 8문항 → [C] 주관식 → [D] 카톡 캡처(+프로필)
 * 무료는 캡처 1~3장, 유료는 최대 8장. 무료 결과에서 올라와도 입력은 그대로 유지된다.
 */
export default function CrushInputWizard({
  isPremium,
  isUpgrade = false,
  images,
  targetName,
  maxImages,
  background,
  onBackgroundChange,
  answers,
  onAnswer,
  story,
  onStoryChange,
  memo,
  onMemoChange,
  onAddImages,
  onRemoveImage,
  onTargetNameChange,
  requestAnalysis,
  canAnalyze,
  isAnalysisBusy,
  freeCount,
  isMulti,
  hasMemo,
  imageCount,
  formIncompleteHint,
  onBackToTier,
}) {
  const [step, setStep] = useState(0);

  const answeredCount = useMemo(
    () => CRUSH_QUESTIONS.filter((q) => answers?.[q.id] !== undefined).length,
    [answers],
  );
  const backgroundReady = Boolean(
    background?.relationType &&
      (background.relationType !== "other" ||
        (background?.relationTypeOther || "").trim().length > 0) &&
      background?.knownPeriod &&
      background?.closeness &&
      background?.myMbti,
  );
  const storyReady = (story || "").trim().length >= CRUSH_STORY_MIN_LEN;

  const stepDone = [backgroundReady, answeredCount === CRUSH_QUESTIONS.length, storyReady, canAnalyze];
  const progress = ((step + 1) / STEPS.length) * 100;
  const lastStep = STEPS.length - 1;

  const goTo = (n) => setStep(Math.max(0, Math.min(lastStep, n)));
  const goNext = () => {
    if (stepDone[step] && step < lastStep) goTo(step + 1);
  };

  return (
    <div className="relative z-10 pb-28 max-w-lg mx-auto w-full px-1 mbti-warm-fade-in">
      {/* 진행바 */}
      <div className="sticky top-0 z-20 pt-2 pb-2 -mx-1 px-1 bg-gradient-to-b from-[#fffbf0] via-[#fffbf0]/95 to-transparent">
        <div className="mbti-warm-card px-4 py-3">
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ background: ACCENT, boxShadow: `0 0 8px ${ACCENT_LIGHT}` }}
              />
              <span
                className="text-[11px] font-bold uppercase tracking-wider truncate"
                style={{ color: "var(--mbti-warm-text-body)" }}
              >
                {STEPS[step].label}
                {!isPremium && (
                  <span className="ml-1.5 font-extrabold" style={{ color: ACCENT }}>
                    무료
                  </span>
                )}
              </span>
            </div>
            <span className="text-[10px] font-mono tabular-nums shrink-0" style={{ color: "#c4b49a" }}>
              {step + 1}/{STEPS.length}
            </span>
          </div>
          <div className="h-1 rounded-full overflow-hidden" style={{ background: "rgba(232,120,10,0.08)" }}>
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-out"
              style={{
                width: `${progress}%`,
                background: `linear-gradient(90deg, ${ACCENT}, ${ACCENT_LIGHT})`,
              }}
            />
          </div>
          {/* 블록 인디케이터 — 4블록이 한 흐름이라는 걸 보여준다 */}
          <div className="mt-2 flex gap-1">
            {STEPS.map((s, i) => (
              <button
                key={s.key}
                type="button"
                onClick={() => goTo(i)}
                className="flex-1 rounded-md py-1 text-[9.5px] font-bold transition-colors"
                style={{
                  background:
                    i === step
                      ? "rgba(232,120,10,0.12)"
                      : stepDone[i]
                        ? "rgba(232,120,10,0.06)"
                        : "rgba(255,255,255,0.6)",
                  color:
                    i === step
                      ? ACCENT
                      : stepDone[i]
                        ? "var(--mbti-warm-text-body)"
                        : "#b9ab97",
                }}
              >
                {stepDone[i] && i !== step ? "✓ " : ""}
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {step === 0 && (
        <BackgroundStep background={background} onChange={onBackgroundChange} />
      )}
      {step === 1 && (
        <BehaviorStep answers={answers || {}} onAnswer={onAnswer} />
      )}
      {step === 2 && (
        <StoryStep
          story={story}
          onStoryChange={onStoryChange}
          memo={memo}
          onMemoChange={onMemoChange}
        />
      )}
      {step === 3 && (
        <CaptureStep
          isPremium={isPremium}
          isUpgrade={isUpgrade}
          images={images}
          targetName={targetName}
          onAddImages={onAddImages}
          onRemoveImage={onRemoveImage}
          onTargetNameChange={onTargetNameChange}
          maxImages={maxImages}
          background={background}
          answeredCount={answeredCount}
          story={story}
          imageCount={imageCount}
          canAnalyze={canAnalyze}
          requestAnalysis={requestAnalysis}
          isAnalysisBusy={isAnalysisBusy}
          freeCount={freeCount}
          isMulti={isMulti}
          hasMemo={hasMemo}
          formIncompleteHint={formIncompleteHint}
        />
      )}

      {/* 하단 내비게이션 */}
      <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none">
        <div className="max-w-lg mx-auto px-4 pb-6 pt-2 pointer-events-auto bg-gradient-to-t from-[#fff7e6] via-[#fff7e6]/95 to-transparent">
          <div className="flex justify-between items-center gap-2">
            <button
              type="button"
              onClick={() => (step === 0 ? onBackToTier() : goTo(step - 1))}
              className="mbti-warm-card px-4 py-2.5 text-xs font-medium shrink-0"
              style={{
                color: step === 0 ? "var(--mbti-warm-text-muted)" : "var(--mbti-warm-text-body)",
              }}
            >
              ← {step === 0 ? "처음으로" : "이전"}
            </button>
            <div className="flex gap-1.5 items-center">
              {STEPS.map((s, gi) => (
                <div
                  key={s.key}
                  className="h-2 rounded transition-all duration-300"
                  style={{
                    width: gi === step ? 22 : 7,
                    background:
                      gi === step
                        ? `linear-gradient(90deg, ${ACCENT}, ${ACCENT_LIGHT})`
                        : gi < step
                          ? ACCENT_LIGHT
                          : "rgba(232,120,10,0.12)",
                  }}
                />
              ))}
            </div>
            {step < lastStep ? (
              <button
                type="button"
                onClick={goNext}
                disabled={!stepDone[step]}
                className="mbti-warm-card px-4 py-2.5 text-xs font-semibold shrink-0 transition-all"
                style={{
                  color: stepDone[step] ? ACCENT : "var(--mbti-warm-text-muted)",
                  opacity: stepDone[step] ? 1 : 0.6,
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
      className="inline-flex items-center gap-2 mb-3 px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border"
      style={{
        background: "rgba(232,120,10,0.08)",
        borderColor: "rgba(232,120,10,0.12)",
        color: ACCENT,
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: ACCENT }} />
      Step {num}
    </div>
  );
}

function ChipGroup({ title, hint, options, value, onPick, columns = 2 }) {
  return (
    <div className="mb-3.5">
      <p className="text-[11.5px] font-extrabold mb-1.5" style={{ color: "var(--mbti-warm-text)" }}>
        {title}
        {hint && (
          <span className="ml-1 font-bold text-[10px] " style={{ color: "var(--mbti-warm-text-muted)" }}>
            {hint}
          </span>
        )}
      </p>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0,1fr))` }}>
        {options.map((o) => {
          const active = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onPick(o.value)}
              aria-pressed={active}
              className="rounded-xl px-2 py-2.5 text-[11.5px] font-bold leading-snug text-center transition-all active:scale-[0.98]"
              style={{
                background: active
                  ? `linear-gradient(135deg, ${ACCENT}, ${ACCENT_LIGHT})`
                  : "rgba(250,246,238,0.95)",
                color: active ? "#fff" : "var(--mbti-warm-text-body)",
                border: active ? "1px solid transparent" : "1px solid rgba(200,180,150,0.45)",
                boxShadow: active ? "0 4px 14px rgba(232,120,10,0.22)" : "none",
              }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BackgroundStep({ background, onChange }) {
  const b = background || {};
  return (
    <div className="px-0.5">
      <StepBadge num="01" />
      <h2 className="text-[22px] font-extrabold leading-snug mb-1.5" style={{ color: "var(--mbti-warm-text)" }}>
        둘이 어떻게 만났는지부터
        <br />
        알려줘요
      </h2>
      <p className="text-[12.5px] mb-4 leading-relaxed" style={{ color: "var(--mbti-warm-text-muted)" }}>
        같은 행동도 관계에 따라 다르게 읽혀요. 버튼만 톡톡 누르면 돼요.
      </p>

      <ChipGroup
        title="만난 경로"
        hint="필수"
        options={CRUSH_RELATION_TYPES}
        value={b.relationType}
        onPick={(v) => onChange("relationType", v)}
      />
      {b.relationType === "other" && (
        <div className="mb-3.5">
          <input
            type="text"
            value={b.relationTypeOther || ""}
            onChange={(e) => onChange("relationTypeOther", e.target.value.slice(0, 20))}
            placeholder="예) 동네 헬스장, 이웃"
            className="w-full text-sm rounded-xl px-3.5 py-2.5 bg-white/80"
            style={{ border: "1.5px solid rgba(232,120,10,0.3)", color: "var(--mbti-warm-text-body)" }}
          />
        </div>
      )}

      <ChipGroup
        title="알고 지낸 기간"
        options={CRUSH_KNOWN_PERIODS}
        value={b.knownPeriod}
        onPick={(v) => onChange("knownPeriod", v)}
      />
      <ChipGroup
        title="지금 친밀도"
        options={CRUSH_CLOSENESS_LEVELS}
        value={b.closeness}
        onPick={(v) => onChange("closeness", v)}
      />

      <div
        className="rounded-2xl px-3 pt-3 pb-2.5 mt-1"
        style={{ background: "rgba(255,255,255,0.9)", border: "1px solid rgba(200,180,150,0.35)" }}
      >
        <p className="text-[11.5px] font-extrabold mb-1" style={{ color: "var(--mbti-warm-text)" }}>
          내 MBTI <span className="font-bold text-[10px]" style={{ color: "var(--mbti-warm-text-muted)" }}>필수</span>
        </p>
        <p className="text-[10.5px] mb-2 leading-relaxed" style={{ color: "var(--mbti-warm-text-muted)" }}>
          내가 과대해석하는 편인지 보정하고, 멘트 톤을 맞춰요
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {CRUSH_MBTI_TYPES.map((t) => {
            const active = b.myMbti === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => onChange("myMbti", t)}
                aria-pressed={active}
                className="rounded-lg py-2 text-[11px] font-extrabold tracking-wide transition-all active:scale-[0.97]"
                style={{
                  background: active
                    ? `linear-gradient(135deg, ${ACCENT}, ${ACCENT_LIGHT})`
                    : "rgba(250,246,238,0.95)",
                  color: active ? "#fff" : "var(--mbti-warm-text-body)",
                  border: active ? "1px solid transparent" : "1px solid rgba(200,180,150,0.45)",
                }}
              >
                {t}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="rounded-2xl px-3 pt-3 pb-2.5 mt-2.5"
        style={{ background: "rgba(255,255,255,0.9)", border: "1px solid rgba(200,180,150,0.35)" }}
      >
        <p className="text-[11.5px] font-extrabold mb-1" style={{ color: "var(--mbti-warm-text)" }}>
          상대 MBTI{" "}
          <span className="font-bold text-[10px]" style={{ color: "var(--mbti-warm-text-muted)" }}>선택</span>
        </p>
        <p className="text-[10.5px] mb-2 leading-relaxed" style={{ color: "var(--mbti-warm-text-muted)" }}>
          알면 고르고, 모르면 그대로 두면 카톡 말투로 추정해요
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {CRUSH_MBTI_TYPES.map((t) => {
            const active = b.targetMbti === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => onChange("targetMbti", t)}
                aria-pressed={active}
                className="rounded-lg py-2 text-[11px] font-extrabold tracking-wide transition-all active:scale-[0.97]"
                style={{
                  background: active
                    ? `linear-gradient(135deg, ${ACCENT}, ${ACCENT_LIGHT})`
                    : "rgba(250,246,238,0.95)",
                  color: active ? "#fff" : "var(--mbti-warm-text-body)",
                  border: active ? "1px solid transparent" : "1px solid rgba(200,180,150,0.45)",
                }}
              >
                {t}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => onChange("targetMbti", CRUSH_MBTI_UNKNOWN)}
          aria-pressed={!b.targetMbti || b.targetMbti === CRUSH_MBTI_UNKNOWN}
          className="w-full mt-1.5 rounded-lg py-2 text-[11px] font-bold transition-all"
          style={{
            background:
              !b.targetMbti || b.targetMbti === CRUSH_MBTI_UNKNOWN
                ? "rgba(232,120,10,0.12)"
                : "rgba(250,246,238,0.95)",
            color:
              !b.targetMbti || b.targetMbti === CRUSH_MBTI_UNKNOWN
                ? ACCENT
                : "var(--mbti-warm-text-body)",
            border: "1px solid rgba(200,180,150,0.45)",
          }}
        >
          모름 (카톡으로 자동 추정)
        </button>
      </div>
    </div>
  );
}

function BehaviorStep({ answers, onAnswer }) {
  return (
    <div className="px-0.5">
      <StepBadge num="02" />
      <h2 className="text-[22px] font-extrabold leading-snug mb-1.5" style={{ color: "var(--mbti-warm-text)" }}>
        현실에서 어떻게 굴어요?
      </h2>
      <p className="text-[12.5px] mb-3.5 leading-relaxed" style={{ color: "var(--mbti-warm-text-muted)" }}>
        8문항이에요. 해당 없으면 그 칸을 골라주세요. (정확도 50%가 여기서 나와요)
      </p>

      <div className="space-y-2.5">
        {CRUSH_QUESTIONS.map((q, idx) => (
          <div
            key={q.id}
            className="rounded-2xl px-3 pt-2.5 pb-3"
            style={{
              background: "rgba(255,255,255,0.9)",
              border: answers[q.id]
                ? "1.5px solid rgba(232,120,10,0.28)"
                : "1px solid rgba(200,180,150,0.32)",
            }}
          >
            <div className="flex items-baseline gap-1.5 mb-1.5">
              <span className="text-[9.5px] font-extrabold shrink-0" style={{ color: "#b45309" }}>
                {idx + 1}. {q.label}
              </span>
              {q.weight > 1 && (
                <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                  핵심
                </span>
              )}
            </div>
            <p className="text-[12px] font-bold leading-snug mb-1.5" style={{ color: "var(--mbti-warm-text)" }}>
              {q.question}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {q.options.map((opt) => {
                const active = answers[q.id] === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onAnswer(q.id, opt.value)}
                    aria-pressed={active}
                    className="rounded-xl px-2 py-2 text-[11px] font-bold leading-snug text-center transition-all active:scale-[0.98]"
                    style={{
                      background: active
                        ? `linear-gradient(135deg, ${ACCENT}, ${ACCENT_LIGHT})`
                        : "rgba(250,246,238,0.95)",
                      color: active ? "#fff" : "var(--mbti-warm-text-body)",
                      border: active ? "1px solid transparent" : "1px solid rgba(200,180,150,0.45)",
                      boxShadow: active ? "0 4px 14px rgba(232,120,10,0.22)" : "none",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StoryStep({ story, onStoryChange, memo, onMemoChange }) {
  const len = (story || "").trim().length;
  const ok = len >= CRUSH_STORY_MIN_LEN;
  return (
    <div className="px-0.5">
      <StepBadge num="03" />
      <h2 className="text-[22px] font-extrabold leading-snug mb-1.5" style={{ color: "var(--mbti-warm-text)" }}>
        제일 헷갈리는
        <br />그 순간 한 줄
      </h2>
      <p className="text-[12.5px] mb-3.5 leading-relaxed" style={{ color: "var(--mbti-warm-text-muted)" }}>
        이 장면을 그대로 인용해서 &lsquo;진짜 호감인지 매너인지&rsquo; 해부해요.
      </p>

      <div
        className="rounded-2xl p-3"
        style={{
          background: "rgba(255,255,255,0.92)",
          border: ok ? "1.5px solid rgba(232,120,10,0.32)" : "1.5px solid rgba(200,180,150,0.4)",
        }}
      >
        <label className="text-[11.5px] font-extrabold block mb-1" style={{ color: "var(--mbti-warm-text)" }}>
          {CRUSH_STORY_LABEL}
          <span className="ml-1 text-[10px] font-bold" style={{ color: "#b45309" }}>
            필수 · 1~3줄
          </span>
        </label>
        <textarea
          value={story || ""}
          onChange={(e) => onStoryChange(e.target.value.slice(0, CRUSH_STORY_MAX_LEN))}
          placeholder={"예) 내가 아프다고 했더니 약까지 챙겨줬어.\n근데 카톡 답장은 하루에 두 줄이야."}
          rows={3}
          className="w-full text-[13px] rounded-xl p-3 resize-none bg-white/80"
          style={{
            border: "1px solid rgba(200,180,150,0.45)",
            color: "var(--mbti-warm-text-body)",
            lineHeight: 1.6,
          }}
        />
        <div className="flex justify-between items-center mt-1">
          <span className="text-[10px]" style={{ color: ok ? "#15803d" : "#b45309" }}>
            {ok ? "✓ 적혔어요" : `최소 ${CRUSH_STORY_MIN_LEN}자`}
          </span>
          <span className="text-[10px] tabular-nums" style={{ color: "#c4b49a" }}>
            {len} / {CRUSH_STORY_MAX_LEN}
          </span>
        </div>
      </div>

      <div
        className="rounded-2xl p-3 mt-2.5"
        style={{ background: "rgba(255,255,255,0.9)", border: "1px solid rgba(200,180,150,0.35)" }}
      >
        <label className="text-[11.5px] font-extrabold block mb-1" style={{ color: "var(--mbti-warm-text)" }}>
          상대 현재 상황 · 제일 궁금한 것
          <span className="ml-1 text-[10px] font-bold" style={{ color: "var(--mbti-warm-text-muted)" }}>
            선택
          </span>
        </label>
        <p className="text-[10.5px] mb-1.5" style={{ color: "var(--mbti-warm-text-muted)" }}>
          예) 직장 선배고 최근 이별했어 / 어장인지 진심인지 알고 싶어
        </p>
        <textarea
          value={memo || ""}
          onChange={(e) => onMemoChange(e.target.value.slice(0, CRUSH_EXTRA_MAX_LEN))}
          placeholder="한 줄이면 충분해요"
          rows={2}
          className="w-full text-[12.5px] rounded-xl p-3 resize-none bg-white/80"
          style={{
            border: "1px solid rgba(200,180,150,0.45)",
            color: "var(--mbti-warm-text-body)",
            lineHeight: 1.6,
          }}
        />
        <div className="flex justify-end">
          <span className="text-[10px] tabular-nums" style={{ color: "#c4b49a" }}>
            {(memo || "").length} / {CRUSH_EXTRA_MAX_LEN}
          </span>
        </div>
      </div>
    </div>
  );
}

function CaptureStep({
  isPremium,
  isUpgrade,
  images,
  targetName,
  onAddImages,
  onRemoveImage,
  onTargetNameChange,
  maxImages,
  background,
  answeredCount,
  story,
  imageCount,
  canAnalyze,
  requestAnalysis,
  isAnalysisBusy,
  freeCount,
  isMulti,
  hasMemo,
  formIncompleteHint,
}) {
  const b = background || {};
  const bgSummary = [
    CRUSH_RELATION_LABEL_MAP[b.relationType] || "",
    CRUSH_PERIOD_LABEL_MAP[b.knownPeriod] || "",
    CRUSH_CLOSENESS_LABEL_MAP[b.closeness] || "",
    b.myMbti ? `나 ${b.myMbti}` : "",
    b.targetMbti && b.targetMbti !== CRUSH_MBTI_UNKNOWN ? `상대 ${b.targetMbti}` : "상대 모름",
  ].filter(Boolean);

  return (
    <div className="px-0.5">
      <StepBadge num="04" />
      <h2 className="text-[22px] font-extrabold leading-snug mb-1.5" style={{ color: "var(--mbti-warm-text)" }}>
        마지막, 카톡 캡처
      </h2>
      <p className="text-[12.5px] mb-3 leading-relaxed" style={{ color: "var(--mbti-warm-text-muted)" }}>
        {isPremium ? (
          <>
            대화 {maxImages}장까지 + 프로필 1장. 여러 장일수록 답장 텀·말투 변화까지 읽어요.
            {isUpgrade ? " 방금 올린 캡처는 그대로 남아 있어요." : ""}
          </>
        ) : (
          <>
            대화 1~{maxImages}장이면 충분해요. 시간이 보이는 캡처가 제일 좋아요. (프로필 1장 선택)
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
        tierHint=""
        allowProfile
      />

      <div
        className="mbti-warm-card p-3.5 mt-1 text-[11.5px] leading-6"
        style={{ color: "var(--mbti-warm-text-body)" }}
      >
        <div className="font-extrabold text-[11px] mb-1.5" style={{ color: "var(--mbti-warm-text)" }}>
          입력 요약
        </div>
        <div>🧭 {bgSummary.join(" · ") || "배경 미선택"}</div>
        <div>
          ✅ 행동 {answeredCount}/{CRUSH_QUESTIONS.length}문항
        </div>
        <div>
          💬 그 순간{" "}
          {story?.trim() ? `“${story.trim().slice(0, 28)}${story.trim().length > 28 ? "…" : ""}”` : "미작성"}
        </div>
        <div>📸 캡처 {imageCount}장</div>
      </div>

      <div className="mt-3">
        <AnalyzeButton
          canAnalyze={canAnalyze}
          freeCount={freeCount}
          isMulti={isMulti}
          hasMemo={hasMemo}
          imageCount={imageCount}
          onAnalyze={requestAnalysis}
          isLoading={isAnalysisBusy}
          isDeepTab={isPremium}
          memoLength={0}
          showRelationship={false}
          behaviorOk={answeredCount === CRUSH_QUESTIONS.length}
          questionCount={CRUSH_QUESTIONS.length}
          formIncompleteHint={formIncompleteHint}
        />
      </div>
    </div>
  );
}
