"use client";

import Link from "next/link";
import { FREE_LIMIT } from "@/lib/analysis-tier";
import { COMPANY_NAME, PRODUCT_INFO } from "@/lib/business-info";

const PRICE = PRODUCT_INFO.price;

/**
 * 유료 3단 스토리 리포트 제공 항목 — 실제 V2 결과(PremiumValueStack + ResultScreen 마무리)와 1:1.
 *   결론(verdict) → ① 왜 저러는지(contradictionReveal) → ② 그래서 난 어떡해(actionGuide + tasteAndLandmines + neverDoList) → 마무리(oneLineConclusion + 공유 카드)
 * 여기 없는 기능(복붙 답장 세트 등)은 약속하지 않는다.
 */
const INCLUDED_ITEMS = [
  "결론 — 호감 온도 + 판정 한 줄 + 핵심 근거",
  "① 왜 저러는지 — 겉으로 하는 말 vs 진짜 속마음 (캡처 대사 인용 · 속마음 3줄)",
  "② 그래서 난 어떡해 — 유리한 포지션 · 추천 행동 · 공략 포인트 · 절대 금지 지뢰",
  "마무리 — 고른 관계 방향에 맞춘 한 줄 결론 + 공유 카드",
];

export default function PaymentModal({
  isOpen,
  analysisCount,
  onConfirm,
  onCancel,
  isProcessing,
  /** Premium 탭에서 연 결제 여부 (무료 한도 소진 후 자동 전환 시에도 true) */
  isDeepTab = false,
  /** 무료 결과 화면에서 바로 연 결제 (입력 재요청 없음) */
  fromResult = false,
}) {
  if (!isOpen) return null;

  const title = "속마음 리포트 결제";
  const desc = fromResult
    ? "지금 본 캡처·답변 그대로, 판정과 전략 처방까지 한 번에"
    : isDeepTab
      ? "대화 최대 8장으로 판정과 3단 스토리 해답까지 한 번에"
      : `무료 빠른 추정 ${FREE_LIMIT}회를 모두 사용했어요. 판정까지 보려면 결제해 주세요`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 bg-black/35 backdrop-blur-[6px]"
        onClick={!isProcessing ? onCancel : undefined}
      />

      <div
        className="relative w-full max-w-sm px-5 pt-6 pb-5 anim-pop max-h-[94vh] overflow-y-auto"
        style={{
          background: "rgba(255,255,255,0.68)",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          border: "1px solid rgba(255,255,255,0.6)",
          borderRadius: 30,
          boxShadow: "0 24px 60px rgba(60,40,10,0.18)",
        }}
      >
        <div className="text-center mb-5">
          <div
            className="w-[66px] h-[66px] rounded-[1.4rem] flex items-center justify-center mx-auto mb-3.5 text-[30px] leading-none"
            style={{ background: "#FEE500", boxShadow: "0 8px 20px rgba(254,229,0,0.35)" }}
          >
            💳
          </div>
          <h3 className="text-[21px] font-extrabold text-gray-900 mb-1.5 tracking-tight">
            {title}
          </h3>
          <p className="text-[13px] text-gray-500 leading-snug">{desc}</p>
        </div>

        <div
          className="rounded-[1.25rem] px-4 py-4 mb-3.5"
          style={{
            background: "rgba(254,229,0,0.14)",
            border: "1px solid rgba(240,205,60,0.5)",
          }}
        >
          <div className="flex justify-between items-center mb-1">
            <span className="text-[15px] font-bold text-gray-800">속마음 리포트 1회</span>
            <span className="text-[22px] font-black text-gray-900 leading-none">
              ₩{PRICE.toLocaleString()}
            </span>
          </div>
          <p className="mb-2.5 text-[11.5px] font-extrabold" style={{ color: "#b45309" }}>
            정기구독 아님 · 단건 1회 결제 · 커피 반 잔 값
          </p>
          <ul className="space-y-1.5 mb-2.5">
            {INCLUDED_ITEMS.map((t) => (
              <li key={t} className="flex items-start gap-1.5 text-[12px] text-gray-700 leading-snug">
                <span className="text-amber-600 font-bold shrink-0">✓</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <div
            className="flex justify-between items-center text-[11.5px] text-gray-400 border-t pt-2"
            style={{ borderColor: "rgba(240,205,60,0.35)" }}
          >
            <span>지금까지 분석</span>
            <span>{analysisCount > 0 ? `${analysisCount}회` : "1회"}</span>
          </div>
        </div>

        <p className="mb-3.5 text-[11px] leading-relaxed text-gray-500">
          결제하면{" "}
          <Link
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-gray-700 underline underline-offset-2"
          >
            이용약관
          </Link>
          ,{" "}
          <Link
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-gray-700 underline underline-offset-2"
          >
            개인정보처리방침
          </Link>
          ,{" "}
          <Link
            href="/refund"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-gray-700 underline underline-offset-2"
          >
            환불 및 취소 규정
          </Link>
          에 동의한 것으로 봅니다. 결제 후 분석이 즉시 시작되며, 결과 화면이
          표시된 이후에는 청약철회가 제한됩니다.
        </p>

        <div className="space-y-2.5">
          <button
            onClick={onConfirm}
            disabled={isProcessing}
            className="w-full py-3.5 rounded-2xl font-extrabold text-[15px] transition-all active:scale-[0.98] disabled:opacity-60"
            style={{
              background: "linear-gradient(90deg, #FEE500 0%, #FFE100 45%, #FFD000 100%)",
              color: "#1a1a1a",
              boxShadow: "0 10px 24px rgba(254,222,0,0.5), 0 2px 0 rgba(225,180,0,0.25)",
            }}
          >
            {isProcessing
              ? "결제 진행 중..."
              : `₩${PRICE.toLocaleString()} 결제하고 바로 보기`}
          </button>
          <button
            onClick={onCancel}
            disabled={isProcessing}
            className="w-full py-3.5 rounded-2xl font-bold text-[15px] text-gray-500 bg-white/70 border border-white/70 transition-all active:scale-[0.98] disabled:opacity-50"
          >
            다음에 할게요
          </button>
          <p className="text-[11px] text-center text-gray-400 leading-relaxed pt-0.5">
            이번 1회만 결제돼요. 닫으면 지금 본 온도까지만 남아요.
          </p>
        </div>

        <p className="text-[11.5px] text-center text-gray-400 mt-2">
          신용·체크카드 결제 ({COMPANY_NAME})
        </p>
      </div>
    </div>
  );
}
