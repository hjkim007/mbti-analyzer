"use client";

import { useEffect, useState } from "react";

/** 노란 말풍선 로고 (이모지 대신 SVG — 기기마다 모양이 달라지지 않게) */
function LogoMark() {
  return (
    <span
      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
      style={{ background: "#FEE500" }}
      aria-hidden
    >
      <svg width="22" height="22" viewBox="0 0 48 48" focusable="false">
        <path
          d="M24 8C14 8 7 14.2 7 21.8c0 4.6 2.7 8.6 7 11L12.8 39l7-4.2c1.3.3 2.7.4 4.2.4 10 0 17-6.2 17-13.4S34 8 24 8z"
          fill="#FFFFFF"
        />
      </svg>
    </span>
  );
}

/**
 * v2: 무료 횟수 배지는 첫 화면에서 뺐다(차분한 첫인상). props는 하위 호환으로 남겨 둔다.
 * @param {{ freeRemaining?: number | null, onGoHome?: () => void, showFreeBadge?: boolean }} props
 */
export default function Header({ onGoHome }) {
  /** 스크롤을 내려 본문이 헤더 뒤를 지나갈 때만 반투명 배경을 켠다(첫 화면은 투명하게 그라데이션 위에 얹힘) */
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      setScrolled(window.scrollY > 8);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const brand = (
    <>
      <LogoMark />
      <span className="font-bold text-[16px] truncate" style={{ color: "var(--mbti-warm-text)" }}>
        카톡 썸 스캐너
      </span>
    </>
  );

  return (
    <header className={`glass-header sticky top-0 z-40${scrolled ? " is-scrolled" : ""}`}>
      <div className="max-w-lg mx-auto px-5 h-16 flex items-center gap-2">
        {onGoHome ? (
          <button
            type="button"
            onClick={() => {
              onGoHome();
              window.scrollTo(0, 0);
            }}
            className="flex items-center gap-2.5 min-w-0 rounded-xl px-1 -mx-1 py-0.5 text-left transition-opacity hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-offset-2"
            aria-label="처음 화면으로 이동"
          >
            {brand}
          </button>
        ) : (
          <div className="flex items-center gap-2.5">{brand}</div>
        )}
      </div>
    </header>
  );
}
