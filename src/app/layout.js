import "./globals.css";
import SiteFooter from "@/components/SiteFooter";

/** 서버/클라이언트에서 canonical·OG URL 등 절대 URL 해석을 일치시키기 위함 */
const rawSite = process.env.NEXT_PUBLIC_SITE_URL?.trim();
const siteUrl =
  rawSite && /^https?:\/\//i.test(rawSite) ? rawSite : "http://localhost:3000";

const docTitle = "카톡 썸 스캐너 — 그 사람 속마음, 말투에 다 있어요";
const docDescription =
  "그 사람과의 카카오톡 캡처를 여러 장 올리면, 흐름과 답장 텐션으로 호감 신호를 읽어드려요. 어장인지, 원래 말수가 적은 건지 — 말투·이모티콘·연락 패턴까지 짚어드립니다.";

/**
 * `export const metadata`만으로도 Next가 MetadataTree를 쓰지만, 스트리밍 메타 여부는
 * next.config의 htmlLimitedBots 등으로 제어. 루트는 수동 `<head>`로 title/OG를 고정.
 */
export default function RootLayout({ children }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{docTitle}</title>
        <meta name="description" content={docDescription} />
        <meta property="og:title" content={docTitle} />
        <meta property="og:description" content={docDescription} />
        <meta property="og:url" content={siteUrl} />
        <meta property="og:type" content="website" />
        <link rel="canonical" href={siteUrl} />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        {/* 첫 화면 제목 폰트(Cafe24 써라운드) — 폰트 교체 깜빡임 최소화 */}
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href="/fonts/Cafe24Ssurround.woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body suppressHydrationWarning>
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
