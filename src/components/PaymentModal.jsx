"use client";

import Link from "next/link";
import { FREE_LIMIT } from "@/lib/analysis-tier";
import { COMPANY_NAME, PRODUCT_INFO } from "@/lib/business-info";

const PRICE = PRODUCT_INFO.price;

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
    ? "지금 본 캡처·답변 그대로, 판정과 3단 스토리 해답을 한 번에"
    : isDeepTab
      ? "대화 최대 8장으로 판정까지 한 번에 정리해요"
      : `무료 빠른 추정 ${FREE_LIMIT}회를 모두 사용했어요. 판정까지 보려면 결제해 주세요`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={!isProcessing ? onCancel : undefined}
      />

      <div className="glass relative w-full max-w-sm p-6 anim-pop">
        <div className="text-center mb-5">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-3 text-3xl"
            style={{ background: "#FEE500" }}
          >
            💳
          </div>
          <h3 className="text-lg font-extrabold text-gray-900 mb-1">{title}</h3>
          <p className="text-sm text-gray-500">{desc}</p>
        </div>

        <div
          className="rounded-2xl p-4 mb-4"
          style={{
            background: "rgba(254,229,0,0.1)",
            border: "1px solid rgba(254,229,0,0.3)",
          }}
        >
          <div className="flex justify-between items-center mb-1">
            <span className="text-sm font-bold text-gray-700">
              속마음 리포트 1회
            </span>
            <span className="text-xl font-black text-gray-900">
              ₩{PRICE.toLocaleString()}
            </span>
          </div>
          <p className="mb-2.5 text-[10.5px] font-bold text-amber-800">
            정기구독 아님 · 단건 1회 결제 · 커피 반 잔 값
          </p>
          <ul className="space-y-1.5 mb-2.5">
            {[
              "결론 — 호감 온도 + 판정 한 줄 + 핵심 근거",
              "① 왜 저러는지 — 속마음 해부 (겉으로 하는 말 vs 진짜 속마음, 캡처 대사 인용)",
              "② 그래서 난 어떡해 — 유리한 포지션 · 추천 행동 · 먹히는 공략 포인트",
              "② 절대 밟으면 안 되는 지뢰 — 이 사람이 제일 싫어하는 지뢰 + 대신할 행동",
              "마무리 — 한 줄 결론 + 공유 카드",
            ].map((t) => (
              <li key={t} className="flex items-start gap-1.5 text-[11.5px] text-gray-700 leading-snug">
                <span className="text-amber-600 font-bold shrink-0">✓</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
          {analysisCount > 0 && (
            <div className="flex justify-between items-center text-[11px] text-gray-400 border-t border-amber-200/60 pt-2">
              <span>지금까지 분석</span>
              <span>{analysisCount}회</span>
            </div>
          )}
        </div>

        <p className="mb-4 text-[10.5px] leading-relaxed text-gray-500">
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
            className="w-full py-3.5 rounded-2xl font-bold text-sm transition-all active:scale-95 disabled:opacity-50"
            style={{
              background: "linear-gradient(135deg, #FEE500, #FFD000)",
              color: "#1a1a1a",
              boxShadow: "0 4px 16px rgba(254,229,0,0.4)",
            }}
          >
            {isProcessing
              ? "결제 진행 중..."
              : `₩${PRICE.toLocaleString()} 결제하고 바로 보기`}
          </button>
          <button
            onClick={onCancel}
            disabled={isProcessing}
            className="w-full py-3 rounded-2xl font-medium text-sm text-gray-500 bg-white/50 border border-white/40 transition-all active:scale-95 disabled:opacity-50"
          >
            다음에 할게요
          </button>
          <p className="text-[10.5px] text-center text-gray-400 leading-relaxed">
            이번 1회만 결제돼요. 닫으면 지금 본 온도까지만 남아요.
          </p>
        </div>

        <p className="text-xs text-center text-gray-400 mt-3">
          신용·체크카드 결제 ({COMPANY_NAME})
        </p>
      </div>
    </div>
  );
}
