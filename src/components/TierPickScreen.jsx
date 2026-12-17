"use client";

/**
 * 첫 화면 — 심플 카카오 스타일 (순백 배경 + 카카오 옐로 + 차콜).
 * ① 공감 훅 2줄(사용자 마음 대변) + 헤드라인 2줄(둘째 줄 '카톡 대화로 알아보자!'에 옐로 형광펜) + 짧은 부제 2줄
 * ② 카톡방 카드 1개(#BACEE0) — 상대/나 말풍선 3개 + 흰색 결과 바(호감 온도 68°C + 얇은 게이지)
 * ③ 카드와 32px 간격의 옐로 CTA 1개 + 회색 안내 1줄
 * 중간이 텅 비지 않도록 카드와 여백을 잡고, 모바일 뷰포트 안에서 블록 전체를 세로 중앙 정렬한다.
 *
 * '귀여운 둥근 폰트'(글자체만 교체, 레이아웃·여백 그대로):
 *   · 제목 → Cafe24 써라운드, 본문·말풍선·결과바·CTA → 나눔스퀘어라운드
 *   · 폰트는 globals.css의 .tier-cute / .mbti-kakao-shell 스코프에서만 적용 (입력·결과 화면 무영향)
 *
 * '귀여움 한 끗'(레이아웃·여백은 그대로, 디테일만):
 *   · 상대 말풍선 옆 동글동글 미니 아바타(자체 제작 SVG 얼굴)
 *   · 말풍선마다 작은 카톡 꼬리(curved tail)
 *   · 카드 오른쪽 위에 살짝 얹힌 두근두근 하트 스티커 1개
 *   · CTA는 rounded-full + 돋보기 속 미니 하트 포인트
 */

/* ── 자체 제작 미니 아바타 (저작권 무관 단순 SVG 얼굴) ── */
function MiniAvatar() {
  return (
    <span
      className="mt-[2px] inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_2px_6px_rgba(96,124,150,0.22)]"
      aria-hidden="true"
    >
      <svg width="26" height="26" viewBox="0 0 32 32" focusable="false">
        <circle cx="16" cy="16" r="16" fill="#FFF3CC" />
        {/* 볼 */}
        <ellipse cx="10.3" cy="18.9" rx="2.2" ry="1.35" fill="#FFB3A2" opacity="0.85" />
        <ellipse cx="21.7" cy="18.9" rx="2.2" ry="1.35" fill="#FFB3A2" opacity="0.85" />
        {/* 눈 */}
        <ellipse cx="11.6" cy="14.1" rx="1.5" ry="1.9" fill="#3E3A33" />
        <ellipse cx="20.4" cy="14.1" rx="1.5" ry="1.9" fill="#3E3A33" />
        {/* 웃는 입 */}
        <path
          d="M13 19.4c0.9 1.15 2.1 1.7 3 1.7s2.1-0.55 3-1.7"
          fill="none"
          stroke="#3E3A33"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

/* ── 말풍선 꼬리 (카톡처럼 살짝 휘는 짧은 꼬리) ── */
function BubbleTail({ color, side }) {
  const isLeft = side === "left";
  return (
    <svg
      width="9"
      height="13"
      viewBox="0 0 9 13"
      aria-hidden="true"
      focusable="false"
      className={
        isLeft
          ? "pointer-events-none absolute -left-[7px] top-[9px]"
          : "pointer-events-none absolute -right-[7px] top-[9px]"
      }
    >
      <path
        d={
          isLeft
            ? "M8.7 0.2C8.7 3.4 7.2 6.6 4.8 8.8 3.2 10.3 0.2 12.1 0.2 12.1 0.5 9.8 1.3 7.3 2.6 5.3 4.1 2.9 6.2 1.1 8.7 0.2Z"
            : "M0.3 0.2C0.3 3.4 1.8 6.6 4.2 8.8 5.8 10.3 8.8 12.1 8.8 12.1 8.5 9.8 7.7 7.3 6.4 5.3 4.9 2.9 2.8 1.1 0.3 0.2Z"
        }
        fill={color}
        stroke={color}
        strokeWidth="1.1"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* ── 두근두근 하트 스티커 (카드 우상단에 살짝 얹힘) ── */
function HeartSticker() {
  return (
    <span
      className="pointer-events-none absolute right-3 top-3 z-10"
      aria-hidden="true"
    >
      <svg
        width="46"
        height="46"
        viewBox="0 0 46 46"
        focusable="false"
        className="anim-heart-beat drop-shadow-[0_3px_8px_rgba(255,96,124,0.30)]"
      >
        <defs>
          <linearGradient id="tierHeartGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF8E9E" />
            <stop offset="100%" stopColor="#FF5E7A" />
          </linearGradient>
        </defs>
        {/* 두근 모션선 */}
        <path
          d="M33.4 9.6c2.6 1.3 4.3 3.4 5 6"
          fill="none"
          stroke="#FFA7B2"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M27.6 7.4c3.3 0.6 5.6 2.1 7 4.4"
          fill="none"
          stroke="#FFC2CA"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* 하트 (흰 테두리 = 스티커 느낌) */}
        <path
          d="M23 38.6S9.4 30.2 9.4 21.3c0-4.9 3.6-8.1 7.8-8.1 2.6 0 4.6 1.3 5.8 3.3 1.2-2 3.2-3.3 5.8-3.3 4.2 0 7.8 3.2 7.8 8.1 0 8.9-13.6 17.3-13.6 17.3Z"
          fill="url(#tierHeartGrad)"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* 반짝 하이라이트 */}
        <ellipse
          cx="17.4"
          cy="18.6"
          rx="2.4"
          ry="1.6"
          fill="#FFFFFF"
          opacity="0.8"
          transform="rotate(-28 17.4 18.6)"
        />
      </svg>
    </span>
  );
}

/* ── CTA 속 미니 돋보기 + 하트 ── */
function MagnifierHeart() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      <circle cx="10.4" cy="10.4" r="7.3" fill="#FFFFFF" stroke="#191919" strokeWidth="2" />
      <path
        d="M15.9 15.9 20.6 20.6"
        fill="none"
        stroke="#191919"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M10.4 15.2s-3.7-2.3-3.7-4.7c0-1.3 1.1-2.3 2.3-2.3 0.6 0 1.1 0.25 1.4 0.7 0.3-0.45 0.8-0.7 1.4-0.7 1.2 0 2.3 1 2.3 2.3 0 2.4-3.7 4.7-3.7 4.7Z"
        fill="#FF5E7A"
        transform="translate(0 -0.9)"
      />
    </svg>
  );
}

export default function TierPickScreen({ onPickFree }) {
  return (
    <div className="tier-cute relative z-10 flex min-h-[calc(100dvh-4rem)] flex-col justify-center pt-1 pb-2 mbti-warm-fade-in">
      {/* ① 공감 훅 + 헤드라인 */}
      <div className="mb-7">
        {/* 사용자 마음을 그대로 대변하는 한마디 (작고 톡톡 튀게) */}
        <div className="mb-2.5">
          <p
            className="text-[0.95rem] font-extrabold leading-[1.45] tracking-[-0.02em] break-keep"
            style={{ color: "#5c5c5c" }}
          >
            도대체 얘 마음은 뭐지?
          </p>
          <p
            className="mt-0.5 text-[0.84rem] font-semibold leading-[1.45] tracking-[-0.02em] break-keep"
            style={{ color: "#a6a6a6" }}
          >
            나를 좋아하는 건가, 아니면 원래 저런 성격인가?
          </p>
        </div>

        <h1
          className="text-[2.1rem] font-extrabold leading-[1.34] tracking-[-0.02em] break-keep"
          style={{ color: "#191919" }}
        >
          <span className="block">혼자 망상하지 말고</span>
          <span className="block">
            <span
              className="inline"
              style={{
                background: "linear-gradient(180deg, transparent 46%, #FEE500 46%)",
                boxDecorationBreak: "clone",
                WebkitBoxDecorationBreak: "clone",
                padding: "0 4px",
                margin: "0 -4px",
              }}
            >
              카톡 대화로 알아보자!
            </span>
          </span>
        </h1>
        <p
          className="mt-2.5 text-[0.95rem] font-medium leading-[1.6] tracking-[-0.02em] break-keep"
          style={{ color: "#8b8b8b" }}
        >
          캡처와 간단한 설문만으로
          <br />
          진짜 호감인지 어장인지 알려드려요.
        </p>
      </div>

      {/* ② 카톡방 카드 + 결과 미리보기 */}
      <div
        className="relative rounded-[28px] px-5 pt-[26px] pb-[22px]"
        style={{
          background: "#BACEE0",
          boxShadow: "0 12px 30px rgba(140,168,192,0.26)",
        }}
      >
        <HeartSticker />

        <div className="space-y-2.5">
          {/* 상대 */}
          <div className="flex items-start gap-2">
            <MiniAvatar />
            <span className="relative max-w-[80%] rounded-[16px] bg-white px-4 py-3 text-[15px] leading-[1.35] tracking-[-0.02em] text-[#191919]">
              <BubbleTail color="#FFFFFF" side="left" />
              이번 주말에 뭐해?
            </span>
          </div>

          {/* 나 */}
          <div className="flex justify-end">
            <span
              className="relative max-w-[80%] rounded-[16px] px-4 py-3 text-[15px] leading-[1.35] tracking-[-0.02em] text-[#191919]"
              style={{ background: "#FEE500" }}
            >
              <BubbleTail color="#FEE500" side="right" />
              나 토요일은 좀 애매한데 ㅋㅋ
            </span>
          </div>

          {/* 상대 */}
          <div className="flex items-start gap-2">
            <MiniAvatar />
            <span className="relative max-w-[80%] rounded-[16px] bg-white px-4 py-3 text-[15px] leading-[1.35] tracking-[-0.02em] text-[#191919]">
              <BubbleTail color="#FFFFFF" side="left" />
              그럼 일욜 저녁은 어때?
            </span>
          </div>
        </div>

        {/* 결과 바 */}
        <div className="mt-5 rounded-[17px] bg-white px-4 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-bold tracking-[-0.02em] text-[#191919]">
                “일욜 저녁?” — 호감 온도
              </p>
              <div className="mt-2.5 h-[3px] w-full overflow-hidden rounded-full bg-[#EFF1F3]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: "68%",
                    background: "linear-gradient(90deg, #FFA07A 0%, #FF5A28 100%)",
                  }}
                />
              </div>
            </div>
            <p
              className="shrink-0 text-[28px] font-black leading-none tracking-[-0.04em]"
              style={{ color: "#FF5A28" }}
            >
              68
              <span className="text-[13.5px] font-extrabold">°C</span>
            </p>
          </div>
        </div>
      </div>

      {/* ③ CTA */}
      <button
        type="button"
        onClick={onPickFree}
        className="mt-7 flex w-full items-center justify-center gap-2 rounded-full py-[17px] text-[1.1rem] font-extrabold tracking-[-0.03em] text-[#191919] transition-transform duration-150 active:scale-[0.985]"
        style={{
          background: "#FEE500",
          boxShadow: "0 6px 14px rgba(254,229,0,0.30)",
        }}
      >
        <MagnifierHeart />
        <span>무료로 그 사람 마음 보기</span>
        <span aria-hidden="true">→</span>
      </button>

      <p
        className="mt-3 text-center text-[11.5px] font-medium tracking-[-0.02em]"
        style={{ color: "#a3a3a3" }}
      >
        캡처 원본은 분석 후 바로 폐기돼요
      </p>
    </div>
  );
}
