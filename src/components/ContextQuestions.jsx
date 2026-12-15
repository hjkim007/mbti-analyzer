"use client";

import { CONTEXT_QUESTIONS } from "@/constants/context-questions";

/**
 * 현실 맥락 객관식 5문항 — 무료/유료 공통 블록.
 * 버튼만 누르면 되는 빠른 입력(15초 컷). 답을 고르면 즉시 다음 판단에 반영된다.
 */
export default function ContextQuestions({
  answers = {},
  onAnswer,
  /** 상단 제목을 숨기고 문항만 그릴 때 */
  hideHeader = false,
}) {
  const answered = CONTEXT_QUESTIONS.filter(
    (q) => answers[q.id] !== undefined,
  ).length;

  return (
    <section className="anim-slide-up">
      {!hideHeader && (
        <div className="flex items-center justify-between px-1 mb-2">
          <p className="text-[11px] font-extrabold text-gray-500">
            💬 현실 맥락 5문항{" "}
            <span className="font-bold text-gray-400">— 15초</span>
          </p>
          <span
            className="text-[10px] font-extrabold px-2 py-0.5 rounded-full tabular-nums"
            style={{
              background:
                answered === CONTEXT_QUESTIONS.length
                  ? "rgba(232,120,10,0.12)"
                  : "rgba(255,255,255,0.75)",
              color:
                answered === CONTEXT_QUESTIONS.length
                  ? "var(--mbti-warm-accent)"
                  : "#a3927b",
            }}
          >
            {answered}/{CONTEXT_QUESTIONS.length}
          </span>
        </div>
      )}

      <div className="space-y-2.5">
        {CONTEXT_QUESTIONS.map((q) => (
          <div
            key={q.id}
            className="rounded-2xl px-3 pt-2.5 pb-3"
            style={{
              background: "rgba(255,255,255,0.88)",
              border: answers[q.id]
                ? "1.5px solid rgba(232,120,10,0.28)"
                : "1px solid rgba(200,180,150,0.32)",
            }}
          >
            <div className="flex items-baseline gap-1.5 mb-1.5">
              <span
                className="text-[9.5px] font-extrabold shrink-0"
                style={{ color: "#b45309" }}
              >
                {q.label}
              </span>
              <span
                className="text-[11.5px] font-bold leading-snug"
                style={{ color: "var(--mbti-warm-text)" }}
              >
                {q.question}
              </span>
            </div>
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
                        ? "linear-gradient(135deg, var(--mbti-warm-accent), var(--mbti-warm-accent-light))"
                        : "rgba(250,246,238,0.95)",
                      color: active ? "#fff" : "var(--mbti-warm-text-body)",
                      border: active
                        ? "1px solid transparent"
                        : "1px solid rgba(200,180,150,0.45)",
                      boxShadow: active
                        ? "0 4px 14px rgba(232,120,10,0.22)"
                        : "none",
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
    </section>
  );
}
