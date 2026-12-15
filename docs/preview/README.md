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

## 5. 2026-12-15 통합 입력 퍼널 — 현실 맥락 5문항

브랜드명을 `카톡 썸 스캐너`로 통일하면서, 무료/유료 입력을 **한 퍼널**로 합쳤다.

| 단계 | 무료 | 유료(정밀 리포트) |
|---|---|---|
| 1 | 캡처 1장 | 캡처 1~5장(+프로필) |
| 2 | **현실 맥락 5문항**(버튼) | **현실 맥락 5문항**(버튼) |
| 3 | 분석 → 온도·추정 유형·팩폭 1줄·**현실 한 줄** | 확인(메모 선택) → 결제 → 판정·속마음·멘트·타이밍 |

- 5문항 정의: `src/constants/context-questions.js` (만남 추진력 / 오프 실물 온도 / 연락 주도권 / 관계의 벽 / 제일 궁금한 포인트)
- 검증·프롬프트 변환: `src/lib/context-answers.js`
- UI 블록: `src/components/ContextQuestions.jsx`
- API: `/api/analyze` 가 `contextAnswers` 를 받아 Gemini 프롬프트 `[E] 현실 맥락` 블록으로 넣는다. 무료도 동일하게 반영되며, 무료 결과에는 `contextNote`(한 줄)로 노출된다.
- 무료 결과의 `₩1,900` CTA → **결제 모달 직행**(재입력 없음). 캡처를 더 넣고 싶을 때만 업로드 화면으로 가는 선택 링크를 둔다.
- 관계(relationship)/7문항은 화면에서 빠졌다(레거시 요청은 API에서 계속 허용).

### 캡처용 임시 라우트 (커밋 금지)
`src/app/preview-sample/page.js` 를 임시로 만들어 아래를 쓴다.
- `?view=flow` — 실제 `HomeContent`(무료 퍼널). `/api/analyze` 응답을 목킹하므로 결제·Gemini 호출 없이 클릭 흐름을 확인할 수 있다.
- `?tier=free` / `?tier=premium` — 결과 화면(무료 페이월 / 유료 리포트+공유 카드)

### 이번 캡처 산출물 (`downloads/crush-v2/`)
- `01_landing_mobile_390(.png/_full)` — 랜딩(헤더 `카톡 썸 스캐너`)
- `08_input_context_5q(.png/_full)`, `08_input_before_upload` — 무료 입력(캡처 + 5문항)
- `11_premium_step1_upload` · `12_premium_step2_context` · `13_premium_step3_confirm` — 유료 입력 3단계
- `09_free_result_paywall_top/_full` — 무료 페이월(현실 한 줄 + 1,900원 CTA)
- `10_payment_modal_direct` — 결과에서 바로 뜨는 결제 모달
- `04_share_card_only` — 공유 카드(하단 브랜드 `카톡 썸 스캐너`)

## 6. 2026-12-15 분석엔진 v2 — 코드 룰북 + 4블록 입력

설계서: `downloads/카톡썸스캐너_분석엔진_설계서_2026-12-15.md` (v2) → **그대로 구현**.
"AI 단독 추측 금지" 원칙대로, 점수·플래그·상한은 **코드가 먼저 확정**하고 AI는 카톡 인용·주관식 해부·MBTI 기준선만 맡는다.

### 6-1. 입력 4블록 (무료·유료 동일 퍼널)
| 블록 | 내용 | 무료 | 유료 |
|---|---|---|---|
| [A] | 만난 경로(5) · 알고 지낸 기간(4) · 친밀도(4) · **내 MBTI(필수 16)** · 상대 MBTI(16 + 모름) | 동일 | 동일 |
| [B] | 행동 체크 **8문항**(보기별 점수·신호 태그) — 만남 추진력·오프 온도는 ×2 | 동일 | 동일 |
| [C] | **필수**: "얘가 날 좋아하나? 싶었던 순간"(5자 이상, 1~3줄) / **선택**: 상대 상황·궁금한 것 | 동일 | 동일 |
| [D] | 대화 캡처 **1~3장** + 프로필 1장(선택) | 캡처 3장까지 | 캡처 **8장**까지 |

- 정의: `src/constants/crush-scan.js` (문항·보기·점수·태그)
- 검증: `src/lib/crush-answers.js`
- UI: `src/components/CrushInputWizard.jsx` (4단계 스텝 + 진행바 + 블록 인디케이터, 390px 기준)
  - 무료/유료가 같은 컴포넌트를 쓰고 캡처 상한만 다르다. 무료 결과 → 결제 모달로 갈 때도 입력값 유지.

### 6-2. 코드 룰북·스코어링 (`src/lib/crush-rulebook.js`)
`evaluateCrushSignals({ background, answers, story, extra })` → **결정론적 요약 JSON**
- 8문항 합산(범위 -118~+118, 가중치 적용) → 커버리지 계수로 50 근처 수축 → **행동 기반 온도**
- 관계 유형 보정: 직장(공적 친절·업무 용건 0점), 모임(사적 신호 없으면 친목 20% + 할인), 친구(선톡 ×0.5, 질투·스킨십 ×1.5), 소개팅(미룸 상한)
- 모순 플래그: `카톡단답_오프호감`, `카톡다정_만남회피`, `모두에게_다정`, `오프거리감_카톡친절`, `소개해줌_선긋기`
- 점수 상한선: `만남 회피 + 내가 선톡 → 52°C`, `소개팅 + 애프터 미룸 → 50°C`
- MBTI 기준선: 상대 IxxP/IxxJ → 카톡 단답 감점 50% 완화, ExFx → 다정함 가산 50% 축소, 내 xNFx 과대해석 경고 / xNTx·xSTx 과소평가 보정
- 가중치: 현실 행동 50% + 카톡 35% + MBTI·주관식 15%

### 6-3. 서버 후처리 (`src/lib/crush-result.js`)
- `applyCrushRollup` — AI가 준 `attractionTemperature`를 **상한으로 실제 클램핑**(`temperatureCap.applied`), 사유에 `[룰 상한 N°C 적용]` 추가, `codeSummary` 부착
- `stripPremiumOnlyFields` — 무료 응답에서 유료 4종(`verdict`·`trueFeelings`·`situationDeepDive`·`copyPasteReplies`·`replyToneNote`·`neverDo`·`timingPlan`) 제거

### 6-4. 출력 분배
- 무료(`FreeResultLocked`): 온도 · 추정 MBTI(+상대 MBTI 입력/추정 태그) · 팩폭 1줄 · 캡처 지표 · **"💬 네가 적은 그 상황까지 넣으면…"(주관식 장면 + 모순 1줄)** → 잠금 4종
- 유료(`PremiumValueStack`): ① 판정+근거3 ② 지표 ③ **그 순간 정밀 해부 + 속마음 3줄** ④ **내 MBTI 말투 멘트 3선** ⑤ 금지 행동 1가지 ⑥ 타이밍

### 6-5. 이미지 처리 (`src/lib/image-utils.js`)
- `encodeImagesForApi()`: free 900px/q0.62, premium 820px/q0.58 (장수에 맞춘 상한) + 합계가 3.8M자 초과 시 2차 압축
- 실측: 카톡 캡처(1170×2532) 9장 → 약 0.4~0.6MB, 사진형 최악 1.6MB(base64) → 9장 요청 정상 수락 확인

### 6-6. 2026-12-15 v2 검증 산출물
- `downloads/crush-v2/14_* ~ 27_*` — 입력 4단계 · 무료 페이월 · 결제 모달 · 9장 업로드 · 유료 결과(해부/멘트/금지/타이밍)
- 규칙·클램핑·잠금·이미지 상한 단위 검증 33건 통과(`/api/analyze` 목킹 + node 테스트)
