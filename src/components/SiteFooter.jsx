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
 * 레이아웃: 브랜드 + 약관 링크(상단) → 사업자 정보 그리드(모바일 1열 / 데스크톱 2열)
 * → 고객센터 연락처(누르기 쉬운 칩) + 운영시간 → 저작권·사업자정보확인(하단).
 */
const INFO_ROWS = [
  { label: "상호", value: BUSINESS_INFO.companyName },
  { label: "대표자", value: BUSINESS_INFO.representative },
  { label: "사업자등록번호", value: BUSINESS_INFO.businessNumber },
  { label: "통신판매업신고번호", value: BUSINESS_INFO.mailOrderNumber },
  { label: "사업장 주소", value: getPublicAddress(), wide: true },
];

const TEL_HREF = `tel:${BUSINESS_INFO.phone.replace(/[^0-9+]/g, "")}`;

const CHIP_CLASS =
  "inline-flex items-center gap-1 rounded-full border border-[rgba(200,180,150,0.55)] bg-white/80 px-2.5 py-1 text-[11.5px] font-semibold text-[#5c4a32] transition-colors hover:border-[rgba(232,120,10,0.55)] hover:bg-[#fff7e6] hover:text-[#c2650a]";

export default function SiteFooter() {
  return (
    <footer className="border-t border-[rgba(200,180,150,0.35)] bg-[rgba(255,253,247,0.82)] backdrop-blur-sm">
      <div className="mx-auto w-full max-w-lg px-4 py-8 text-[#5c4a32] sm:max-w-2xl sm:px-5 sm:py-9">
        {/* 브랜드 + 법적 고지 링크 */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex items-center gap-1.5">
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] leading-none"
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
            className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] font-semibold text-[#6b5a44]"
          >
            {LEGAL_DOCS.map((doc, i) => (
              <span key={doc.href} className="flex items-center gap-2.5">
                {i > 0 && (
                  <span
                    aria-hidden
                    className="h-2.5 w-px bg-[rgba(200,180,150,0.7)]"
                  />
                )}
                <Link
                  href={doc.href}
                  className="rounded-sm underline-offset-2 transition-colors hover:text-[#c2650a] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]/50 focus-visible:ring-offset-2"
                >
                  {doc.label}
                </Link>
              </span>
            ))}
          </nav>
        </div>

        <div
          aria-hidden
          className="my-4 h-px bg-[linear-gradient(90deg,rgba(200,180,150,0.55)_0%,rgba(200,180,150,0.12)_100%)]"
        />

        {/* 사업자 정보 */}
        <dl className="grid grid-cols-1 gap-x-8 gap-y-1.5 text-[11.5px] leading-relaxed sm:grid-cols-2 sm:gap-y-2 sm:text-[12px]">
          {INFO_ROWS.map(({ label, value, wide }) => (
            <div
              key={label}
              className={`flex min-w-0 items-baseline gap-1.5${
                wide ? " sm:col-span-2" : ""
              }`}
            >
              <dt className="shrink-0 text-[10.5px] font-medium text-[#7a6a55] sm:text-[11px]">
                {label}
              </dt>
              <dd className="min-w-0 break-keep font-medium text-[#4a3a24]">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {/* 고객센터 */}
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 sm:mt-5">
          <span className="shrink-0 text-[10.5px] font-medium text-[#7a6a55] sm:text-[11px]">
            고객센터
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            <a href={TEL_HREF} className={CHIP_CLASS}>
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden
              >
                <path
                  d="M4.2 3h2.1l1.1 3.1-1.4 1.2a9.3 9.3 0 0 0 5.3 5.3l1.2-1.4 3.1 1.1v2.1a1.6 1.6 0 0 1-1.8 1.6A13.3 13.3 0 0 1 2.6 4.8 1.6 1.6 0 0 1 4.2 3Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {BUSINESS_INFO.phone}
            </a>
            <a
              href={`mailto:${BUSINESS_INFO.email}`}
              className={`${CHIP_CLASS} max-w-full`}
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden
              >
                <path
                  d="M4.5 5.5h11A1.5 1.5 0 0 1 17 7v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 13V7a1.5 1.5 0 0 1 1.5-1.5Z"
                  strokeLinejoin="round"
                />
                <path
                  d="m3.4 6.3 6.6 4.5 6.6-4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="truncate">{BUSINESS_INFO.email}</span>
            </a>
          </span>
        </div>

        {/* 고객센터 운영시간 */}
        <dl className="mt-2.5 flex flex-col gap-0.5 border-l-2 border-[rgba(232,180,120,0.4)] pl-2.5 text-[11.5px] leading-relaxed sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-4 sm:gap-y-1">
          <div className="flex items-baseline gap-2 sm:gap-1.5">
            <dt className="w-[52px] shrink-0 text-[10.5px] font-medium text-[#7a6a55] sm:w-auto sm:text-[11px]">
              {BUSINESS_HOURS.weekday.label}
            </dt>
            <dd className="font-semibold text-[#4a3a24]">
              {BUSINESS_HOURS.weekday.time}
              <span className="ml-1 text-[10.5px] font-normal text-[#8a7a63]">
                ({BUSINESS_HOURS.weekday.days})
              </span>
            </dd>
          </div>
          <div className="flex items-baseline gap-2 sm:gap-1.5">
            <dt className="w-[52px] shrink-0 text-[10.5px] font-medium text-[#7a6a55] sm:w-auto sm:text-[11px]">
              {BUSINESS_HOURS.lunch.label}
            </dt>
            <dd className="font-semibold text-[#4a3a24]">
              {BUSINESS_HOURS.lunch.time}
            </dd>
          </div>
          <div className="flex items-baseline gap-2 sm:gap-0">
            <dt className="sr-only">휴무 안내</dt>
            <dd className="text-[10px] text-[#8a7a63]">
              {BUSINESS_HOURS.closedNote}
            </dd>
          </div>
        </dl>

        {/* 저작권 + 사업자정보확인 */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(200,180,150,0.3)] pt-4">
          <p className="text-[10.5px] text-[#7a6a55]">
            © {new Date().getFullYear()} {BUSINESS_INFO.companyName}. All rights
            reserved.
          </p>
          <a
            href={FTC_CHECK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-[rgba(200,180,150,0.6)] bg-white/70 px-2 py-1 text-[10.5px] font-semibold text-[#6b5a44] transition-colors hover:border-[rgba(232,120,10,0.55)] hover:bg-[#fff7e6] hover:text-[#c2650a]"
          >
            사업자정보확인
            <span aria-hidden>↗</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
