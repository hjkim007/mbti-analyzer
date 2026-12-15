# 썸·짝사랑 타깃 개편 — 로컬 시안 미리보기

`preview/some-crush-target` 브랜치의 결과 화면(무료 페이월 / 유료 리포트·공유 카드)을 로컬에서 다시 확인할 때 쓰는 방법입니다.
**라이브 배포 대상이 아니므로 이 폴더의 파일은 앱에서 import하지 않습니다.**

## 1. 샘플 결과 데이터
- `sample-results.js`
  - `SAMPLE_RESULT` / `SAMPLE_FREE` — 기본 필드(축 분석·후보·요약 등)
  - `SAMPLE_CRUSH_CORE_PREMIUM` / `SAMPLE_CRUSH_CORE_FREE` — 썸 코어(호감 온도·signalMetrics·verdict·trueFeelings·copyPasteReplies·neverDo·timingPlan·hookQuote)
- 실제 Gemini 응답(새 스키마)과 같은 구조입니다. (호출 비용 없음)

## 2. 미리보기 라우트 (필요할 때만 임시 생성)
`src/app/preview-sample/page.js`

```jsx
"use client";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import ResultScreen from "@/components/ResultScreen";
import {
  SAMPLE_RESULT, SAMPLE_FREE,
  SAMPLE_CRUSH_CORE_PREMIUM, SAMPLE_CRUSH_CORE_FREE,
} from "../../../docs/preview/sample-results";

export default function Page() {
  const [tier, setTier] = useState("free");
  useEffect(() => {
    setTier(new URLSearchParams(window.location.search).get("tier") === "premium" ? "premium" : "free");
  }, []);
  const isPremium = tier === "premium";
  const result = isPremium
    ? { ...SAMPLE_RESULT, ...SAMPLE_CRUSH_CORE_PREMIUM }
    : { ...SAMPLE_FREE, ...SAMPLE_CRUSH_CORE_FREE };
  return (
    <div className="min-h-screen mbti-warm-shell">
      <Header freeRemaining={2} onGoHome={() => {}} />
      <main className="max-w-lg mx-auto px-4 pb-24 relative">
        <ResultScreen result={result} targetName="지훈" memo="" isMulti={isPremium}
          hasMemo={false} onReset={() => {}} analysisMode={tier} onGoPremium={() => {}} />
      </main>
    </div>
  );
}
```

## 3. 실행
```bash
npm run dev -- -p 3123
# http://localhost:3123/                     첫 화면(후킹 + 예시 카톡 + 무료 CTA)
# http://localhost:3123/preview-sample?tier=free      무료 결과(온도 → 잠금 4종 → 1,900원 CTA)
# http://localhost:3123/preview-sample?tier=premium   유료 결과(온도·판정·속마음3줄·멘트3선 + 공유 카드)
```

## 4. 2026-12-15 고도화 산출물
- `downloads/crush-v2/` — 모바일(390)·데스크톱(1440) 랜딩/무료/유료 스크린샷, 공유 카드 단독 이미지
- 새 컴포넌트: `FreeResultLocked`, `PremiumValueStack`, `ShareCard`, `TemperatureGauge`
- 새 라이브러리: `src/lib/some-signals.js`(지표·온도 정규화), `src/lib/share-card-canvas.js`(1080×1350 카드)
