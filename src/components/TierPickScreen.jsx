"use client";

/**
 * 첫 화면 — v2 "차분하고 귀엽게" (메인 MBTI 스캐너 첫 화면 레이아웃 차용).
 * ① 큰 노란 말풍선 아이콘 + 가운데 정렬 제목 2줄 + 부제 2줄
 * ② 결과 미리보기 카드 1개 (카톡 말풍선 2개 + 호감 온도)
 * ③ 둥근 노란 CTA 1개 + 안심 문구 1줄
 */

function MiniAvatar() {
  return (
    <svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true" focusable="false" className="shrink-0">
      <circle cx="17" cy="17" r="17" fill="#FFEBD6" />
      <circle cx="12.5" cy="16" r="1.7" fill="#3A2A1C" />
      <circle cx="21.5" cy="16" r="1.7" fill="#3A2A1C" />
      <circle cx="10" cy="20.5" r="2.2" fill="#FFC2BE" />
      <circle cx="24" cy="20.5" r="2.2" fill="#FFC2BE" />
      <path d="M14.5 21.3c1.4 1.2 3.6 1.2 5 0" stroke="#3A2A1C" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function HeroIcon() {
  return (
    <div
      className="w-[88px] h-[88px] rounded-[28px] flex items-center justify-center"
      style={{ background: "#FEE500", boxShadow: "0 14px 34px rgba(240,200,0,0.35)" }}
      aria-hidden="true"
    >
      <svg width="46" height="46" viewBox="0 0 48 48" focusable="false">
        <path
          d="M24 7C13.5 7 6 13.6 6 21.5c0 4.8 2.9 9 7.4 11.6L12 40l7.6-4.6c1.4.3 2.9.4 4.4.4 10.5 0 18-6.6 18-14.3S34.5 7 24 7z"
          fill="#FFFFFF"
        />
        <path
          d="M24 27s-5.4-3.2-5.4-6.7c0-1.8 1.3-3.1 3-3.1 1.1 0 2 .6 2.4 1.5.4-.9 1.3-1.5 2.4-1.5 1.7 0 3 1.3 3 3.1 0 3.5-5.4 6.7-5.4 6.7z"
          fill="#F4A06B"
        />
      </svg>
    </div>
  );
}

function LockIcon({ color = "#76593F", size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export default function TierPickScreen({ onPickFree }) {
  return (
    <div className="relative z-10 flex min-h-[calc(100dvh-4rem)] flex-col justify-center pt-6 pb-6 mbti-warm-fade-in">
      {/* ① 아이콘 + 제목 */}
      <div className="flex flex-col items-center text-center px-2">
        <HeroIcon />
        <h1
          className="mt-6 text-[27px] font-extrabold leading-[1.38] tracking-[-0.03em]"
          style={{ color: "var(--mbti-warm-text)" }}
        >
          나한테 관심 있는 걸까?
          <br />
          말투로 알려드려요
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6]" style={{ color: "var(--mbti-warm-text-muted)" }}>
          캡처 몇 장과 간단한 질문이면
          <br />
          호감인지 어장인지 알려드려요.
        </p>
      </div>

      {/* ② 결과 미리보기 카드 */}
      <div className="mt-7">
        <div
          className="v2-card p-3.5"
          style={{ boxShadow: "0 8px 24px rgba(150,110,50,0.08)" }}
        >
          <div className="rounded-2xl p-3 flex flex-col gap-2" style={{ background: "#E4ECF3" }}>
            <div className="flex items-center gap-2">
              <MiniAvatar />
              <span
                className="bg-white px-3 py-[7px] text-[14px]"
                style={{ borderRadius: "6px 16px 16px 16px", color: "var(--mbti-warm-text)" }}
              >
                그럼 일욜 저녁은 어때?
              </span>
            </div>
            <div className="flex justify-end">
              <span
                className="px-3 py-[7px] text-[14px]"
                style={{ borderRadius: "16px 6px 16px 16px", background: "#FEE500", color: "var(--mbti-warm-text)" }}
              >
                좋아 ㅎㅎ 어디서 볼까?
              </span>
            </div>
          </div>
          <div className="px-1.5 pt-3.5 pb-1">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px]" style={{ color: "var(--mbti-warm-text-muted)" }}>호감 온도</p>
                <p className="text-[15px] font-bold mt-0.5" style={{ color: "var(--mbti-warm-text)" }}>
                  먼저 약속을 제안했어요
                </p>
              </div>
              <p className="shrink-0 text-[30px] font-extrabold leading-none" style={{ color: "var(--v2-temp)" }}>
                68<span className="text-[16px]">°C</span>
              </p>
            </div>
            <div className="mt-3 h-2.5 rounded-full overflow-hidden" style={{ background: "#FFF1DC" }}>
              <div className="h-full rounded-full" style={{ width: "68%", background: "var(--v2-progress)" }} />
            </div>
          </div>
        </div>
        <p className="mt-2 text-center text-[12px]" style={{ color: "var(--mbti-warm-text-muted)" }}>
          분석 결과 예시예요
        </p>
      </div>

      {/* ③ CTA */}
      <button
        type="button"
        onClick={onPickFree}
        className="v2-btn-primary mt-6 w-full h-[58px] text-[17px]"
      >
        무료로 그 사람 마음 보기
      </button>
      <p
        className="mt-2.5 flex items-center justify-center gap-1.5 text-[13px]"
        style={{ color: "var(--mbti-warm-text-muted)" }}
      >
        <LockIcon />
        가입 없이 시작 · 캡처는 분석 후 바로 삭제돼요
      </p>
    </div>
  );
}
