"use client";

import { FREE_LIMIT } from "@/lib/analysis-tier";
import { PRODUCT_INFO } from "@/lib/business-info";

/**
 * 첫 화면 — 3초 안에 "무엇을, 무엇으로, 얼마 만에" 알아야 한다.
 * ① 후킹 헤드라인 ② 실제 카톡 모양 예시 + 결과 미리보기(호감 온도) ③ 무료 시작 버튼 ④ 유료 업그레이드
 */
export default function TierPickScreen({
  onPickFree,
  onPickPremium,
  freeRemaining,
}) {
  const remaining = freeRemaining != null ? freeRemaining : FREE_LIMIT;
  const price = PRODUCT_INFO.price;

  return (
    <div className="relative z-10 pt-4 pb-8 px-1 mbti-warm-fade-in">
      {/* ① 후킹 */}
      <div className="text-center mb-4">
        <div className="flex justify-center mb-2.5">
          <span
            className="inline-flex items-center gap-1.5 text-[11px] font-extrabold px-3 py-1 rounded-full"
            style={{
              background: "rgba(232,120,10,0.10)",
              color: "var(--mbti-warm-accent)",
            }}
          >
            💬 카톡 캡처 1장부터 시작
          </span>
        </div>
        <h1
          className="text-[1.62rem] font-extrabold leading-[1.28] mb-2"
          style={{ color: "var(--mbti-warm-text)" }}
        >
          내 썸남·썸녀 속마음,
          <br />
          카톡 캡처로 <span style={{ color: "var(--mbti-warm-accent)" }}>10초</span> 만에
        </h1>
        <p
          className="text-[13px] leading-relaxed"
          style={{ color: "var(--mbti-warm-text-body)" }}
        >
          답장 텀·선톡·이모지로 <b>어장인지 진짜 호감인지</b> 갈라봐요
        </p>
      </div>

      {/* ② 카톡 모양 예시 + 결과 미리보기 */}
      <div
        className="mbti-warm-card p-3 mb-4 relative"
        style={{ background: "rgba(255,255,255,0.92)" }}
      >
        <div className="flex items-center gap-1.5 mb-2">
          <span className="w-6 h-6 rounded-full bg-amber-100 flex items-center justify-center text-[11px]">
            👤
          </span>
          <span className="text-[11px] font-bold text-gray-700">지훈</span>
          <span className="text-[10px] text-gray-400">오후 9:41</span>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-start">
            <span className="max-w-[78%] text-[11.5px] leading-snug text-gray-800 bg-[#F2F4F6] rounded-2xl rounded-tl-md px-2.5 py-1.5">
              이번 주말에 뭐해?
            </span>
          </div>
          <div className="flex justify-end">
            <span className="max-w-[78%] text-[11.5px] leading-snug text-gray-900 bg-[#FEE500] rounded-2xl rounded-tr-md px-2.5 py-1.5">
              나 토요일은 좀 애매한데 ㅋㅋ
            </span>
          </div>
          <div className="flex justify-start items-end gap-1">
            <span className="max-w-[70%] text-[11.5px] leading-snug text-gray-800 bg-[#F2F4F6] rounded-2xl rounded-tl-md px-2.5 py-1.5">
              그럼 일욜 저녁?
            </span>
            <span className="text-[9px] text-amber-700 font-extrabold bg-amber-100 px-1.5 py-0.5 rounded-full shrink-0">
              여기!
            </span>
          </div>
        </div>

        <div className="mt-2.5 pt-2.5 border-t border-dashed border-amber-200 flex items-center gap-2">
          <div className="shrink-0 text-center">
            <p className="text-[9px] font-bold text-gray-400 leading-none">호감 온도</p>
            <p className="text-[19px] font-black leading-tight" style={{ color: "#EA580C" }}>
              68<span className="text-[10px]">°C</span>
            </p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10.5px] font-bold text-gray-700 leading-snug">
              “일욜 저녁?” — 이 한마디가 <span className="text-rose-600">여지</span>인지{" "}
              <span className="text-blue-600">회피</span>인지
            </p>
            <div className="mt-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{ width: "68%", background: "linear-gradient(90deg,#FDBA74,#EA580C)" }}
              />
            </div>
          </div>
          <span className="text-[9px] font-extrabold text-amber-800 bg-amber-100/80 px-1.5 py-0.5 rounded-full shrink-0">
            예시
          </span>
        </div>
      </div>

      {/* ③ 무료 시작 */}
      <button
        type="button"
        onClick={onPickFree}
        className="w-full text-left rounded-[1.15rem] p-4 mb-2.5 transition-all duration-200 active:scale-[0.99]"
        style={{
          background: "linear-gradient(135deg,#FEE500,#FFD000)",
          boxShadow: "0 10px 26px rgba(254,229,0,0.45)",
        }}
      >
        <div className="flex items-center gap-2">
          <span className="text-xl" aria-hidden>
            🔍
          </span>
          <p className="text-[15.5px] font-extrabold text-gray-900">
            무료로 내 썸 온도 보기
          </p>
          <span className="ml-auto text-[15px] font-black text-gray-900">→</span>
        </div>
        <p className="mt-0.5 text-[11.5px] font-semibold text-gray-800/80">
          캡처 1~3장 + 8문항(30초) · 온도까지 무료 (남은 {remaining}회)
        </p>
      </button>

      {/* ④ 유료 업그레이드 */}
      <button
        type="button"
        onClick={onPickPremium}
        className="w-full text-left mbti-warm-card p-3.5 transition-all duration-200 active:scale-[0.99]"
      >
        <div className="flex items-center gap-2">
          <span className="text-lg" aria-hidden>
            ✨
          </span>
          <p className="text-[13.5px] font-extrabold" style={{ color: "var(--mbti-warm-text)" }}>
            정밀 리포트 <span className="text-[11px] font-bold text-gray-500">대화 최대 8장</span>
          </p>
          <span
            className="ml-auto text-[12.5px] font-black px-2 py-0.5 rounded-full"
            style={{ background: "rgba(232,120,10,0.10)", color: "var(--mbti-warm-accent)" }}
          >
            ₩{price.toLocaleString()}
          </span>
        </div>
        <p
          className="mt-0.5 text-[11px] leading-relaxed"
          style={{ color: "var(--mbti-warm-text-muted)" }}
        >
          어장 vs 호감 판정 · 속마음 3줄 · 먹히는 멘트 3선 · 타이밍
        </p>
      </button>

      {/* 방법 3단계 — 빈 공간 채우기 + 근거 있는 서비스라는 신뢰 */}
      <div className="mt-4 rounded-2xl px-3.5 py-3 break-keep"
        style={{ background: "rgba(255,255,255,0.66)", border: "1px solid rgba(200,180,150,0.28)" }}>
        <p className="text-[11px] font-extrabold mb-2" style={{ color: "var(--mbti-warm-text)" }}>
          이렇게 읽어요
        </p>
        <ol className="space-y-1.5">
          {[
            ["1", "배경·MBTI + 카톡 캡처", "만난 경로·친밀도·말풍선 그대로"],
            ["2", "행동 8문항 + 그 순간 한 줄", "현실 행동·모순 신호·헷갈린 장면"],
            ["3", "호감 온도 → 판정", "무료는 온도까지, 판정은 정밀 리포트"],
          ].map(([n, t, d]) => (
            <li key={n} className="flex items-start gap-2">
              <span
                className="shrink-0 w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center text-white mt-0.5"
                style={{ background: "var(--mbti-warm-accent)" }}
              >
                {n}
              </span>
              <p className="text-[11px] leading-snug" style={{ color: "var(--mbti-warm-text-body)" }}>
                <b>{t}</b>
                <span style={{ color: "var(--mbti-warm-text-muted)" }}> — {d}</span>
              </p>
            </li>
          ))}
        </ol>
      </div>

      {/* 신뢰 라인 */}
      <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
        {["🔒 캡처 원본 저장 안 함", "💸 결제 전 결과 미리 보기", "🎈 재미로 보는 추정"].map(
          (t) => (
            <span
              key={t}
              className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
              style={{
                background: "rgba(255,255,255,0.7)",
                color: "var(--mbti-warm-text-muted)",
              }}
            >
              {t}
            </span>
          ),
        )}
      </div>
    </div>
  );
}
