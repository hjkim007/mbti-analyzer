"use client";

import { FREE_LIMIT } from "@/lib/analysis-tier";

const REL_ICONS = {
  free: "🔍",
  premium: "✨",
};

/** 무료·프리미엄 티어 카드 동일 최소 높이 */
const TIER_CARD_MIN_H = "min-h-[8.1rem]";

/**
 * 무료/유료(프리미엄) 선택 — mbti-input-prototype-v5 톤
 * @param {{ onPickFree: () => void, onPickPremium: () => void, freeRemaining: number | null }} p
 */
export default function TierPickScreen({
  onPickFree,
  onPickPremium,
  freeRemaining,
}) {
  const remaining =
    freeRemaining != null ? freeRemaining : FREE_LIMIT;

  return (
    <div className="relative z-10 pt-8 pb-6 px-1 mbti-warm-fade-in">
      <div className="text-center mb-10">
        {/* 헤더 로고와 동일 — 카카오톡 톤 옐로(#FEE500) */}
        <div
          className="inline-flex items-center justify-center w-[4.5rem] h-[4.5rem] rounded-3xl mb-5 text-4xl"
          style={{
            background: "#FEE500",
            boxShadow: "0 8px 28px rgba(254, 229, 0, 0.45)",
          }}
        >
          <span className="leading-none" aria-hidden>
            💬
          </span>
        </div>
        <h1
          className="text-[1.65rem] font-extrabold leading-snug mb-3"
          style={{ color: "var(--mbti-warm-text)" }}
        >
          그 사람 카톡 말투에
          <br />
          속마음이 다 보인다고?
        </h1>
        <p
          className="text-sm leading-relaxed max-w-[20rem] mx-auto"
          style={{ color: "var(--mbti-warm-text-muted)" }}
        >
          어장인지, 그냥 말수가 적은 건지 —
          <br />
          대화 여러 장으로 흐름까지 읽어드려요.
        </p>

        <div className="flex justify-center gap-2 mt-4 flex-wrap">
          {["💘 호감 vs 예의", "💬 답장 텐션", "🎯 공략 치트키"].map((t) => (
            <span
              key={t}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full border"
              style={{
                background: "rgba(255,255,255,0.7)",
                borderColor: "rgba(232,120,10,0.16)",
                color: "var(--mbti-warm-text-body)",
              }}
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4 max-w-md mx-auto">
        {/* 동일 min-height + 푸터 슬롯으로 두 카드 높이 맞춤 */}
        <button
          type="button"
          onClick={onPickFree}
          className={`mbti-warm-card text-left p-5 rounded-[1.125rem] transition-all duration-200 active:scale-[0.99] hover:shadow-md border-2 border-orange-200/30 hover:border-orange-300/50 ${TIER_CARD_MIN_H} flex flex-col`}
        >
          <div className="flex gap-4 flex-1 items-stretch min-h-0">
            <span className="text-3xl shrink-0" aria-hidden>
              {REL_ICONS.free}
            </span>
            <div className="min-w-0 flex flex-col flex-1">
              <p
                className="font-bold text-base mb-1"
                style={{ color: "var(--mbti-warm-text)" }}
              >
                빠른 속마음 추정 (무료)
              </p>
              <p
                className="text-xs leading-relaxed flex-1"
                style={{ color: "var(--mbti-warm-text-body)" }}
              >
                캡처 1장 맛보기로 MBTI 방향과
                <br />
                눈에 띄는 신호 하나를 짚어요.
              </p>
              <div className="mt-2 min-h-[1.75rem] flex items-end">
                <span
                  className="inline-block text-[11px] font-bold px-2.5 py-1 rounded-full"
                  style={{
                    background: "rgba(232,120,10,0.1)",
                    color: "var(--mbti-warm-accent)",
                  }}
                >
                  남은 무료 {remaining}회 / 전체 {FREE_LIMIT}회
                </span>
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onPickPremium}
          className={`mbti-warm-card text-left p-5 rounded-[1.125rem] transition-all duration-200 active:scale-[0.99] hover:shadow-md border-2 border-orange-300/40 hover:border-orange-400/60 ${TIER_CARD_MIN_H} flex flex-col`}
          style={{
            boxShadow: "0 4px 20px rgba(232,120,10,0.12)",
          }}
        >
          <div className="flex gap-4 flex-1 items-stretch min-h-0">
            <span className="text-3xl shrink-0" aria-hidden>
              {REL_ICONS.premium}
            </span>
            <div className="min-w-0 flex flex-col flex-1">
              <p
                className="font-bold text-base mb-1"
                style={{ color: "var(--mbti-warm-text)" }}
              >
                프리미엄 속마음 리포트 (유료)
              </p>
              <p
                className="text-xs leading-relaxed flex-1"
                style={{ color: "var(--mbti-warm-text-body)" }}
              >
                카톡 여러 장(최대 5장)
                <br />
                흐름·답장 텐션·호감 신호
                <br />
                읽고 공략법까지 정리해요
              </p>
              <div className="mt-2 min-h-[1.75rem] flex items-end">
                <span
                  className="inline-block text-[11px] font-bold px-2.5 py-1 rounded-full"
                  style={{
                    background: "rgba(232,120,10,0.08)",
                    color: "var(--mbti-warm-text-body)",
                  }}
                >
                  결제 후 풀 리포트
                </span>
              </div>
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}
