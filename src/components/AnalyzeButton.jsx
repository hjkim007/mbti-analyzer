"use client";

import { FREE_LIMIT, MIN_CHAT_IMAGES } from "@/lib/analysis-tier";

const PRICE = 1900;

/**
 * 분석 시작 버튼 — v2: 하단 고정 바 안에 들어가는 둥근 노란 버튼.
 * 라벨·결제 분기 로직은 기존과 같다(무료 소진 시 결제 안내).
 */
export default function AnalyzeButton({
  canAnalyze,
  freeCount,
  imageCount,
  onAnalyze,
  isLoading,
  isDeepTab,
  className = "",
}) {
  const used = freeCount?.used ?? 0;
  const freeNeedsPay = !isDeepTab && used >= FREE_LIMIT;

  const buttonLabel = (() => {
    if (isLoading) return "확인 중...";
    if (isDeepTab) {
      if (imageCount < MIN_CHAT_IMAGES) return `캡처를 ${MIN_CHAT_IMAGES}장 이상 올려주세요`;
      return `결제하고 정밀 리포트 받기 · ₩${PRICE.toLocaleString()}`;
    }
    if (freeNeedsPay) return `결제하고 정밀 리포트 받기 · ₩${PRICE.toLocaleString()}`;
    return "내 썸 온도 확인하기";
  })();

  const showHeart = !isDeepTab && !freeNeedsPay && !isLoading;

  return (
    <button
      type="button"
      onClick={onAnalyze}
      disabled={!canAnalyze || isLoading}
      className={`v2-btn-primary h-[58px] text-[16px] flex items-center justify-center gap-1.5 ${className}`}
    >
      {showHeart && (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 21s-8-4.9-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.1-8 11-8 11z" fill="#F4A06B" />
        </svg>
      )}
      <span>{buttonLabel}</span>
    </button>
  );
}
