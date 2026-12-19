"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BUSINESS_HOURS,
  BUSINESS_INFO,
  FTC_CHECK_URL,
  LEGAL_DOCS,
  getPublicAddress,
} from "@/lib/business-info";

/**
 * 전자상거래법·PG 심사 대응용 전 페이지 하단 사업자 정보 푸터.
 * 값은 `@/lib/business-info` 한 곳에서만 관리한다.
 *
 * 배경·상단 구분선 없이 투명 처리 — 페이지 그라데이션이 푸터 끝까지 한 장으로 이어지게 한다.
 * (홈 셸 배경은 globals.css 의 body:has(.mbti-kakao-shell / .mbti-warm-shell / .legal-shell) 이 담당)
 *
 * 레이아웃(미니멀 3단, 컴팩트):
 * 1층 브랜드 + 약관 링크 → 2층 고객센터(연락처·운영시간 1~2줄) → 3층 사업자 정보 3줄 + 저작권.
 */
const TEL_HREF = `tel:${BUSINESS_INFO.phone.replace(/[^0-9+]/g, "")}`;
const MAIL_HREF = `mailto:${BUSINESS_INFO.email}`;

/* 운영시간을 한 줄로 압축 — 값은 business-info.js 한 곳에서만 가져온다 */
const HOURS_TEXT = `${BUSINESS_HOURS.weekday.label} ${BUSINESS_HOURS.weekday.time} · ${BUSINESS_HOURS.lunch.label} ${BUSINESS_HOURS.lunch.time}`;
const CLOSED_TEXT = BUSINESS_HOURS.closedNote
  .replace(/^\*\s*/, "")
  .replace(/,\s*/g, "·");

const LABEL_CLASS = "shrink-0 text-[11px] font-semibold text-[#7a6650]";

const LINK_CLASS =
  "rounded-sm font-medium text-[#4a3a24] underline-offset-2 transition-colors hover:text-[#c2650a] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]/50 focus-visible:ring-offset-1";

const SEP_CLASS = "mx-1.5 text-[#c9b99e]";

export default function SiteFooter() {
  const pathname = usePathname();
  /** 썸 스캐너 홈에서는 새 이름으로, 약관 등 다른 페이지에서는 기존 문서 표기와 맞춘다 */
  const serviceLabel =
    pathname === "/" ? "카톡 썸 스캐너" : BUSINESS_INFO.serviceName;

  return (
    <footer className="bg-transparent">
      <div className="mx-auto w-full max-w-lg px-5 pb-6 pt-2 text-[#5c4a32] sm:max-w-2xl sm:px-5 sm:pb-7 sm:pt-3">
        {/* 1층 — 브랜드 + 약관 링크 */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex items-center gap-1.5">
            <span
              className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] text-[9px] leading-none"
              style={{ background: "#FEE500" }}
              aria-hidden
            >
              💬
            </span>
            <span className="text-[12px] font-bold tracking-[-0.01em] text-[#2d1f0e]">
              {serviceLabel}
            </span>
          </div>

          <nav
            aria-label="약관 및 정책"
            className="flex flex-wrap items-center text-[11px] text-[#5f4e37]"
          >
            {LEGAL_DOCS.map((doc, i) => (
              <span key={doc.href} className="flex items-center">
                {i > 0 && (
                  <span aria-hidden className="mx-2 text-[#c9b99e]">
                    ·
                  </span>
                )}
                <Link href={doc.href} className={LINK_CLASS}>
                  {doc.label}
                </Link>
              </span>
            ))}
          </nav>
        </div>

        {/* 2층 — 고객센터: 연락처 1줄 + 운영시간 1줄 (모바일에서도 '고객센터' 라벨을 연락처 앞에 붙임) */}
        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:mt-3 sm:gap-x-4">
          <span className={LABEL_CLASS}>고객센터</span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="flex flex-wrap items-baseline gap-x-1.5 text-[11.5px] leading-relaxed">
              <a href={TEL_HREF} className={LINK_CLASS}>
                {BUSINESS_INFO.phone}
              </a>
              <span aria-hidden className="text-[#c9b99e]">
                ·
              </span>
              <a href={MAIL_HREF} className={`${LINK_CLASS} break-all`}>
                {BUSINESS_INFO.email}
              </a>
            </p>
            <p className="break-keep text-[10.5px] leading-relaxed text-[#6f5d44]">
              {HOURS_TEXT}
              <span className="text-[#7c6b53]"> ({CLOSED_TEXT})</span>
            </p>
          </div>
        </div>

        {/* 3층 — 사업자 정보 3줄 + 저작권 */}
        <div className="mt-2 space-y-0.5 break-keep text-[10.5px] leading-[1.65] text-[#6f5d44] sm:mt-2.5">
          <p>
            {BUSINESS_INFO.companyName}
            <span aria-hidden className={SEP_CLASS}>
              |
            </span>
            대표 {BUSINESS_INFO.representative}
            <span aria-hidden className={SEP_CLASS}>
              |
            </span>
            사업자등록번호 {BUSINESS_INFO.businessNumber}
            <span aria-hidden className={SEP_CLASS}>
              |
            </span>
            <a
              href={FTC_CHECK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm font-medium text-[#5f4e37] underline decoration-[rgba(160,135,95,0.75)] underline-offset-[3px] transition-colors hover:text-[#c2650a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]/50"
            >
              사업자정보확인
            </a>
          </p>
          {/* 모바일: 신고번호 / 주소를 두 줄로 나누고 구분자 없이 (주소가 한 줄로 떨어지게)
              데스크톱(sm 이상): 기존처럼 구분자 `|` 와 함께 한 줄 */}
          <p>
            통신판매업신고 {BUSINESS_INFO.mailOrderNumber}
            <span aria-hidden className="mx-1.5 hidden text-[#c9b99e] sm:inline">
              |
            </span>
            <span className="block sm:inline">{getPublicAddress()}</span>
          </p>
          <p className="text-[#7c6b53]">
            © {new Date().getFullYear()} {BUSINESS_INFO.companyName}. All rights
            reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
