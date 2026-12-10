import Link from "next/link";
import {
  BUSINESS_INFO,
  FTC_CHECK_URL,
  LEGAL_DOCS,
  getPublicAddress,
} from "@/lib/business-info";

/**
 * 전자상거래법·PG 심사 대응용 하단 사업자 정보 푸터.
 * 모든 페이지(레이아웃)에 표시되며, 값은 `@/lib/business-info` 한 곳에서 관리한다.
 */
export default function SiteFooter() {
  const rows = [
    ["상호", BUSINESS_INFO.companyName],
    ["대표자", BUSINESS_INFO.representative],
    ["사업자등록번호", BUSINESS_INFO.businessNumber],
    ["통신판매업신고번호", BUSINESS_INFO.mailOrderNumber],
    ["사업장 주소", getPublicAddress()],
  ];

  return (
    <footer className="border-t border-[rgba(200,180,150,0.4)] bg-white/70 px-4 py-7 backdrop-blur">
      <div className="mx-auto w-full max-w-lg space-y-4 text-[11px] leading-relaxed text-[#7a6a55]">
        <nav
          aria-label="법적 고지"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-semibold text-[#5c4a32]"
        >
          {LEGAL_DOCS.map((doc, i) => (
            <span key={doc.href} className="flex items-center gap-3">
              {i > 0 && (
                <span aria-hidden className="text-[#c8b496]">
                  |
                </span>
              )}
              <Link
                href={doc.href}
                className="underline-offset-2 hover:text-[#c2650a] hover:underline"
              >
                {doc.label}
              </Link>
            </span>
          ))}
        </nav>

        <dl className="space-y-0.5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-wrap gap-x-1.5">
              <dt className="font-semibold text-[#6b5a44]">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div className="flex flex-wrap gap-x-1.5">
            <dt className="font-semibold text-[#6b5a44]">고객센터</dt>
            <dd>
              <a
                href={`tel:${BUSINESS_INFO.phone.replace(/[^0-9+]/g, "")}`}
                className="hover:text-[#c2650a] hover:underline"
              >
                {BUSINESS_INFO.phone}
              </a>
              <span aria-hidden className="mx-1 text-[#c8b496]">
                /
              </span>
              <a
                href={`mailto:${BUSINESS_INFO.email}`}
                className="hover:text-[#c2650a] hover:underline"
              >
                {BUSINESS_INFO.email}
              </a>
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(200,180,150,0.3)] pt-3">
          <p className="text-[11px] text-[#9a8770]">
            © {new Date().getFullYear()} {BUSINESS_INFO.companyName}. All rights
            reserved.
          </p>
          <a
            href={FTC_CHECK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-[rgba(200,180,150,0.6)] px-2 py-1 text-[10px] font-semibold text-[#7a6a55] transition-colors hover:bg-[#fff7e6]"
          >
            사업자정보확인 ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
