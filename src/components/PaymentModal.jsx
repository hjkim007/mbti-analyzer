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
}) {
  if (!isOpen) return null;

  const title = "프리미엄 리포트 결제";
  const desc = isDeepTab
    ? "Premium(캡처 최대 5장, 메모 선택) 풀 리포트는 회당 결제 후 진행돼요"
    : `무료 빠른 추정 ${FREE_LIMIT}회를 모두 사용했어요. Premium 리포트를 위해 결제해 주세요`;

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
          className="rounded-2xl p-4 mb-5"
          style={{
            background: "rgba(254,229,0,0.1)",
            border: "1px solid rgba(254,229,0,0.3)",
          }}
        >
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-gray-600">
              Premium MBTI 리포트 1회
            </span>
            <span className="text-lg font-extrabold text-gray-900">
              ₩{PRICE.toLocaleString()}
            </span>
          </div>
          <div className="flex justify-between items-center text-xs text-gray-400">
            <span>누적 분석 횟수</span>
            <span>{analysisCount}회 완료</span>
          </div>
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
              : `₩${PRICE.toLocaleString()} 결제하고 분석하기`}
          </button>
          <button
            onClick={onCancel}
            disabled={isProcessing}
            className="w-full py-3 rounded-2xl font-medium text-sm text-gray-500 bg-white/50 border border-white/40 transition-all active:scale-95 disabled:opacity-50"
          >
            다음에 할게요
          </button>
        </div>

        <p className="text-xs text-center text-gray-400 mt-3">
          신용·체크카드 결제 ({COMPANY_NAME})
        </p>
      </div>
    </div>
  );
}
