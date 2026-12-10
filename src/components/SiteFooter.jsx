import Link from "next/link";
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
 * 레이아웃(미니멀 3단):
 * 1층 브랜드 + 약관 링크 → 2층 고객센터(연락처·운영시간 1~2줄) → 3층 사업자 정보 3줄 + 저작권.
 * 장식(알약 테두리 칩·박스 버튼·5줄 라벨/값 표·구분선)은 덜어내고 텍스트 흐름만 남긴다.
 */
const TEL_HREF = `tel:${BUSINESS_INFO.phone.replace(/[^0-9+]/g, "")}`;
const MAIL_HREF = `mailto:${BUSINESS_INFO.email}`;

/* 운영시간을 한 줄로 압축 — 값은 business-info.js 한 곳에서만 가져온다 */
const HOURS_TEXT = `${BUSINESS_HOURS.weekday.label} ${BUSINESS_HOURS.weekday.time} · ${BUSINESS_HOURS.lunch.label} ${BUSINESS_HOURS.lunch.time}`;
const CLOSED_TEXT = BUSINESS_HOURS.closedNote
  .replace(/^\*\s*/, "")
  .replace(/,\s*/g, "·");

const LABEL_CLASS = "shrink-0 text-[11px] font-semibold text-[#8a7a63]";

const LINK_CLASS =
  "rounded-sm font-medium text-[#4a3a24] underline-offset-2 transition-colors hover:text-[#c2650a] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]/50 focus-visible:ring-offset-1";

const SEP_CLASS = "mx-1.5 text-[#d3c4ad]";

export default function SiteFooter() {
  return (
    <footer className="border-t border-[rgba(200,180,150,0.3)] bg-[rgba(255,253,247,0.82)] backdrop-blur-sm">
      <div className="mx-auto w-full max-w-lg px-4 py-7 text-[#5c4a32] sm:max-w-2xl sm:px-5 sm:py-8">
        {/* 1층 — 브랜드 + 약관 링크 */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex items-center gap-1.5">
            <span
              className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] text-[9px] leading-none"
              style={{ background: "#FEE500" }}
              aria-hidden
            >
              💬
            </span>
            <span className="text-[12px] font-bold tracking-[-0.01em] text-[#2d1f0e]">
              카톡 MBTI 스캐너
            </span>
          </div>

          <nav
            aria-label="약관 및 정책"
            className="flex flex-wrap items-center text-[11px] text-[#6b5a44]"
          >
            {LEGAL_DOCS.map((doc, i) => (
              <span key={doc.href} className="flex items-center">
                {i > 0 && (
                  <span aria-hidden className="mx-2 text-[#d3c4ad]">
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

        {/* 2층 — 고객센터: 연락처 1줄 + 운영시간 1줄 */}
        <div className="mt-5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
          <span className={LABEL_CLASS}>고객센터</span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="flex flex-wrap items-baseline gap-x-1.5 text-[11.5px] leading-relaxed">
              <a href={TEL_HREF} className={LINK_CLASS}>
                {BUSINESS_INFO.phone}
              </a>
              <span aria-hidden className="text-[#d3c4ad]">
                ·
              </span>
              <a href={MAIL_HREF} className={`${LINK_CLASS} break-all`}>
                {BUSINESS_INFO.email}
              </a>
            </p>
            <p className="break-keep text-[10.5px] leading-relaxed text-[#8a7a63]">
              {HOURS_TEXT}
              <span className="text-[#a3927b]"> ({CLOSED_TEXT})</span>
            </p>
          </div>
        </div>

        {/* 3층 — 사업자 정보 3줄 + 저작권 */}
        <div className="mt-4 space-y-0.5 break-keep text-[10.5px] leading-[1.7] text-[#8a7a63]">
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
              className="rounded-sm font-medium text-[#6b5a44] underline decoration-[rgba(200,180,150,0.8)] underline-offset-[3px] transition-colors hover:text-[#c2650a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]/50"
            >
              사업자정보확인
            </a>
          </p>
          {/* 모바일: 신고번호 / 주소를 두 줄로 나누고 구분자 없이 (주소가 한 줄로 떨어지게)
              데스크톱(sm 이상): 기존처럼 구분자 `|` 와 함께 한 줄 */}
          <p>
            통신판매업신고 {BUSINESS_INFO.mailOrderNumber}
            <span aria-hidden className="mx-1.5 hidden text-[#d3c4ad] sm:inline">
              |
            </span>
            <span className="block sm:inline">{getPublicAddress()}</span>
          </p>
          <p className="text-[#a3927b]">
            © {new Date().getFullYear()} {BUSINESS_INFO.companyName}. All rights
            reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
