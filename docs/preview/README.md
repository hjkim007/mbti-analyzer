# 썸·짝사랑 타깃 개편 — 로컬 시안 미리보기

`preview/some-crush-target` 브랜치의 카피·결과 화면 시안을 로컬에서 다시 확인할 때 쓰는 방법입니다.
**라이브 배포 대상이 아니므로 이 폴더의 파일은 앱에서 import하지 않습니다.**

## 1. 샘플 결과 데이터
- `sample-results.js` — `SAMPLE_RESULT`(프리미엄), `SAMPLE_FREE`(무료, 잠금·결제 훅 확인용)
- 실제 Gemini 응답과 같은 필드 구조를 쓰는 고정 샘플입니다. (호출 비용 없음)

## 2. 미리보기 라우트 (필요할 때만 임시 생성)
`src/app/preview-sample/page.js`

```jsx
"use client";
import Header from "@/components/Header";
import ResultScreen from "@/components/ResultScreen";
import { SAMPLE_RESULT } from "../../../docs/preview/sample-results";

export default function Page() {
  return (
    <div className="min-h-screen mbti-warm-shell">
      <Header freeRemaining={2} onGoHome={() => {}} />
      <main className="max-w-lg mx-auto px-4 pb-24 relative">
        <ResultScreen
          result={SAMPLE_RESULT}
          targetName="지훈"
          memo=""
          isMulti={true}
          hasMemo={false}
          onReset={() => {}}
          analysisMode="premium"
          onGoPremium={() => {}}
        />
      </main>
    </div>
  );
}
```

무료 버전은 같은 방식으로 `SAMPLE_FREE`, `analysisMode="free"`, `isMulti={false}`를 넘기면 됩니다.

## 3. 실행
```bash
npm run dev -- -p 3123 --turbopack
# http://localhost:3123/            첫 화면
# http://localhost:3123/preview-sample  결과 화면
```

## 4. 이번 시안 산출물
- `projects/lcreelab-deploy/preview-some-home.png` — 첫 화면(티어 선택)
- `projects/lcreelab-deploy/preview-some-result.png` — 프리미엄 결과(공유 카드 포함)
- `projects/lcreelab-deploy/preview-some-result-free.png` — 무료 결과(잠금·결제 훅)
