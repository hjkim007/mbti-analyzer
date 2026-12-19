import Link from "next/link";
import { LEGAL_DOCS } from "@/lib/business-info";

/** 문서 안의 소제목 + 본문 블록 */
export function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h2 className="text-[14px] font-bold text-[#2d1f0e] sm:text-[15px]">
        {title}
      </h2>
      <div className="space-y-2 text-[12.5px] leading-relaxed text-[#5c4a32] sm:text-[13px]">
        {children}
      </div>
    </section>
  );
}

/** 번호 목록 */
export function List({ items }) {
  return (
    <ol className="list-decimal space-y-1 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ol>
  );
}

/** 불릿 목록 */
export function Bullets({ items }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

/** 표 (모바일 가로 스크롤) */
export function Table({ head, rows, caption }) {
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[420px] border-collapse text-[11.5px] leading-snug sm:text-[12px]">
        {caption ? (
          <caption className="pb-1 text-left text-[11px] text-[#9a8770]">
            {caption}
          </caption>
        ) : null}
        <thead>
          <tr className="bg-[#fff7e6] text-[#6b5a44]">
            {head.map((h) => (
              <th
                key={h}
                scope="col"
                className="border border-[rgba(200,180,150,0.45)] px-2 py-1.5 text-left font-semibold"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="align-top">
              {row.map((cell, j) => (
                <td
                  key={j}
                  className="border border-[rgba(200,180,150,0.45)] px-2 py-1.5"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * 법적 고지 문서 공통 레이아웃 (이용약관·개인정보처리방침·환불규정)
 * @param {{
 *  title: string,
 *  summary?: string,
 *  effectiveDate: string,
 *  currentHref: string,
 *  children: React.ReactNode,
 * }} props
 */
export default function LegalDocument({
  title,
  summary,
  effectiveDate,
  currentHref,
  children,
}) {
  const others = LEGAL_DOCS.filter((doc) => doc.href !== currentHref);

  return (
    <div className="legal-shell min-h-screen bg-[linear-gradient(180deg,#fffbf0_0%,#fff7e6_100%)]">
      <header className="sticky top-0 z-10 border-b border-[rgba(200,180,150,0.35)] bg-white/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-2 px-4 py-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-xl px-2 py-1 text-[12px] font-semibold text-[#7a6a55] transition-colors hover:bg-[#fff7e6] hover:text-[#c2650a]"
          >
            <span aria-hidden>←</span> 홈으로
          </Link>
          <span className="text-[13px] font-bold text-[#2d1f0e]">
            카톡 MBTI 스캐너
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 py-6">
        <article className="rounded-3xl border border-[rgba(200,180,150,0.35)] bg-white/90 p-5 shadow-sm sm:p-7">
          <h1 className="text-[19px] font-extrabold text-[#2d1f0e] sm:text-[22px]">
            {title}
          </h1>
          <p className="mt-1 text-[11.5px] text-[#9a8770]">
            시행일 {effectiveDate}
          </p>
          {summary ? (
            <p className="mt-3 rounded-2xl bg-[#fffbf0] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#6b5a44]">
              {summary}
            </p>
          ) : null}

          <div className="mt-6 space-y-6">{children}</div>
        </article>

        <nav
          aria-label="다른 법적 고지 문서"
          className="mt-4 flex flex-wrap gap-2"
        >
          {others.map((doc) => (
            <Link
              key={doc.href}
              href={doc.href}
              className="rounded-full border border-[rgba(200,180,150,0.6)] bg-white/80 px-3 py-1.5 text-[11.5px] font-semibold text-[#7a6a55] transition-colors hover:bg-[#fff7e6] hover:text-[#c2650a]"
            >
              {doc.label} →
            </Link>
          ))}
        </nav>
      </main>
    </div>
  );
}
