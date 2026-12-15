"use client";

import { FREE_LIMIT } from "@/lib/analysis-tier";

/**
 * 첫 화면 — 무료 테스트 **단일 진입** · 극도로 심플하게.
 * ① 두 줄 헤드라인(카톡 대화 + 몇 가지 질문 → 그 사람 마음)
 * ② 카톡 예시 + 호감 온도 미리보기 카드 1개(배지·구분선 없이 가볍게)
 * ③ 무료 시작 버튼 1개 + 얇은 안내 1줄
 * 상단 필 배지·'이렇게 읽어요' 3단계 카드·알약 칩 3개는 모두 제거(안내는 입력 화면에서).
 */
export default function TierPickScreen({ onPickFree, freeRemaining }) {
  const remaining = freeRemaining != null ? freeRemaining : FREE_LIMIT;

  return (
    <div className="relative z-10 px-1 pt-4 pb-16 mbti-warm-fade-in flex flex-col justify-center min-h-[calc(100dvh-8rem)]">
      {/* ① 헤드라인 — 두 줄, 핵심만 */}
      <div className="text-center mb-8">
        <p
          className="text-[1.2rem] font-bold leading-[1.4] tracking-tight break-keep mb-1.5"
          style={{ color: "var(--mbti-warm-text-body)" }}
        >
          카톡 대화랑 몇 가지 질문으로
        </p>
        <h1
          className="text-[1.56rem] font-extrabold leading-[1.3] tracking-tight break-keep"
          style={{ color: "var(--mbti-warm-text)" }}
        >
          지금 <span style={{ color: "var(--mbti-warm-accent)" }}>그 사람 마음</span>
          {" "}알려드려요
        </h1>
      </div>

      {/* ② 카톡 예시 + 결과 미리보기 — 카드 1개 */}
      <div
        className="mbti-warm-card px-4 py-5 mb-8"
        style={{ background: "rgba(255,255,255,0.94)" }}
      >
        <div className="flex items-center gap-1.5 mb-3">
          <span className="w-5 h-5 rounded-full bg-amber-100 flex items-center justify-center text-[9px]">
            👤
          </span>
          <span className="text-[11px] font-bold text-gray-700">지훈</span>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-start">
            <span className="max-w-[80%] text-[12.5px] leading-snug text-gray-800 bg-[#F2F4F6] rounded-2xl rounded-tl-md px-2.5 py-1.5">
              이번 주말에 뭐해?
            </span>
          </div>
          <div className="flex justify-end">
            <span className="max-w-[80%] text-[12.5px] leading-snug text-gray-900 bg-[#FEE500] rounded-2xl rounded-tr-md px-2.5 py-1.5">
              나 토요일은 좀 애매한데 ㅋㅋ
            </span>
          </div>
          <div className="flex justify-start">
            <span className="max-w-[80%] text-[12.5px] leading-snug text-gray-800 bg-[#F2F4F6] rounded-2xl rounded-tl-md px-2.5 py-1.5">
              그럼 일욜 저녁?
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div className="shrink-0 text-center">
            <p className="text-[9px] font-bold text-gray-400 leading-none">호감 온도</p>
            <p className="text-[24px] font-black leading-none mt-1" style={{ color: "#EA580C" }}>
              68<span className="text-[11px]">°C</span>
            </p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-gray-600 leading-snug">
              “일욜 저녁?” — <span className="text-rose-600">여지</span>일까,{" "}
              <span className="text-blue-600">회피</span>일까
            </p>
            <div className="mt-1.5 h-1 rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{ width: "68%", background: "linear-gradient(90deg,#FDBA74,#EA580C)" }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ③ 단일 CTA */}
      <button
        type="button"
        onClick={onPickFree}
        className="w-full rounded-2xl px-4 py-4.5 text-center transition-all duration-200 active:scale-[0.99]"
        style={{
          background: "linear-gradient(135deg,#FEE500,#FFD000)",
          boxShadow: "0 8px 22px rgba(254,229,0,0.38)",
        }}
      >
        <p className="text-[17px] font-extrabold text-gray-900">
          무료로 그 사람 마음 보기 →
        </p>
        <p className="mt-1 text-[10.5px] font-semibold text-gray-900/55">
          무료 {remaining}회 남음
        </p>
      </button>

      {/* 얇은 안내 1줄 */}
      <p
        className="mt-4 text-center text-[10.5px] font-medium"
        style={{ color: "var(--mbti-warm-text-muted)" }}
      >
        캡처 원본은 분석 후 바로 폐기돼요
      </p>
    </div>
  );
}
