import { NextResponse } from "next/server";
import { isTestModeServer } from "@/lib/dev-mode";

/**
 * 프리뷰 테스트 모드 사용 가능 여부.
 * - 서버 런타임에서 매 요청마다 계산한다(빌드 타임 값에 의존하지 않음).
 * - Vercel Preview 배포(VERCEL_ENV=preview) 또는 로컬 dev-mode 에서만 true.
 * - 운영(production)에서는 항상 false → 클라이언트가 켜도 서버가 결제를 요구한다.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { enabled: isTestModeServer() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
