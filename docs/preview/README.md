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

## 7. 2026-12-15 프리뷰 피드백 반영 (v2.1)

사용자가 프리뷰를 직접 써보고 준 피드백 + 추가 확정 조건을 반영했다.

### 7-1. 첫 화면 = 무료 테스트 단일 진입 (`TierPickScreen.jsx`)
- `정밀 리포트 · ₩1,900` 카드, `유료`·`₩1,900`·`결제 전 결과 미리 보기`·`무료는 온도까지` 등 **가격/유료 암시 문구 전부 제거**.
- `무료로 내 썸 온도 보기` CTA **하나**만 남김 → 누구나 부담 없이 무료로 진입.
- 유료 진입은 무료 결과의 잠금 4종 CTA(결제 모달) 하나로만 남는다.
- `HomeContent`는 `TierPickScreen`에 `onPickPremium`을 더 이상 넘기지 않는다.

### 7-2. 입력 순서 — 카톡 캡처가 Step 1 (`CrushInputWizard.jsx`)
`[1] 카톡 캡처(+프로필) → [2] 배경·MBTI → [3] 행동 8문항 → [4] 그 순간 + 최근 이슈·현재 관계`
- `STEPS` 배열·블록 인디케이터·진행바·`stepDone`/`goNext` 검증을 새 순서에 1:1로 맞춤.
- 분석 시작 버튼(`AnalyzeButton`)과 입력 요약은 **마지막 Step 4**로 이동.

### 7-3. 주관식 2칸 — 결정적 순간 + 큰 이슈·최근 이슈/현재 관계
| 칸 | 필드 | 필수 | 정의 |
|---|---|---|---|
| C-1 | `story` | 필수(5자↑) | 설렜거나 헷갈렸던 결정적 순간 |
| C-2 | `memo`(=`extra`) | 권장(선택) | 큰 이슈·최근 이슈 & 현재 관계 상태 (최근 다툼·연락 급감 계기·고백/선 긋기 이후 등) |
- C-2는 예시 칩 5개(`CRUSH_RECENT_ISSUE_EXAMPLES`)를 누르면 칸에 문장이 들어간다. 최대 300자·최대 4줄 유지(`sanitizeCrushExtra`).
- 프롬프트 반영: `gemini.js` `[C]` 블록이 C-1/C-2로 분리되고, 유료 `situationDeepDive.anatomy`·`copyPasteReplies`, 무료 `situationTease.line`에 **C-2가 있으면 반드시 반영**하도록 지시. `crush-rulebook.js`의 `[C]` 블록 라벨도 갱신.

### 7-4. 캡처 장수 정책 — 무료·유료 공통 2~8장 (+프로필 1)
- `analysis-tier.js`: `MIN_CHAT_IMAGES = 2`, `MAX_CHAT_IMAGES = 8`, `MAX_IMAGES_SENT_* = 9`. `validateAnalysisRequest`는 두 티어 모두 2장 미만·8장 초과·프로필 2장을 거부.
- `useAnalysis.js` `canAnalyze`/`HomeContent` 안내 문구/`AnalyzeButton` 라벨/`UploadCard`(minImages)/`CrushInputWizard` `captureReady` 모두 2장 기준.
- `image-utils.js`: 무료도 9장을 보내므로 **두 티어 공통 820px/q0.58** 프리셋.
- 무료도 2~8장으로 기본 분석을 받고, 잠긴 심층 4종에서 결제한다.
- Step 1 안내 문구(고정): **"카톡 대화창 4~8장을 올려주세요 (최소 2장 이상)"**

### 7-5. 검증 (2026-12-15)
- `npm run build` 통과.
- 단위 테스트 45건 통과(`이미지 정책`·`[C-2] sanitize` 포함) + 프롬프트 테스트 16건 통과(fetch 스텁으로 [C-1]/[C-2] 주입 확인).
- Playwright 390×844 @2x: `downloads/crush-v3/01~07_*`
  - `01_landing_mobile_390(_full)` — 가격/유료 문구 0건(자동 검사: `1,900`·`₩`·`유료`·`정밀 리포트`·`결제` 없음)
  - `02/02b/03_input_step1_*` — 캡처 1장일 때 `다음 →` 비활성, 2장 이상에서 활성
  - `04_input_step2_background`, `05_input_step3_behavior`
  - `06_input_step4_story_issues(_empty/_full)` — 두 칸 + 예시 칩
  - `07_free_result_top` — 무료 페이월(온도 → 잠금 4종)

## 8. 2026-12-16 첫 화면 귀여운 둥근 폰트 (제목·본문 모두 교체)
- 제목(`h1`) → **Cafe24 써라운드**, 그 외(헤더 브랜드·부제·말풍선·결과바·온도·CTA·배지·안내문) → **나눔스퀘어라운드**
- 폰트 파일은 `public/fonts/`에 self-host(woff2): `Cafe24Ssurround.woff2`(202KB, CDN 폴백 woff 포함)·`NanumSquareRound-R/B/EB.woff2`(각 ~230KB). 실패 시 눈누 jsDelivr·네이버 한글 CDN으로 폴백.
- 적용 스코프: `globals.css`의 `.tier-cute`(= `TierPickScreen` 루트) + `.mbti-kakao-shell`(첫 화면에서만 붙는 셸 클래스, 헤더 포함). `--tier-head-font` / `--tier-body-font` 변수로 관리 → 입력·결과·약관 화면은 기존 Pretendard 그대로.
- 제목 `letter-spacing` -0.04em → **-0.02em**(둥근 폰트는 좁히면 획이 붙어 보임). 크기·줄간격·여백은 그대로.
- 검증(Playwright 390×844 @2x, `downloads/crush-v3/01_landing_mobile_390.png` 덮어쓰기 + `read_file` 육안 확인)
  - Chrome CDP `CSS.getPlatformFontsForNode`: `h1`=Cafe24 Ssurround(14자) / 부제·말풍선2·결과바·온도·CTA·브랜드·배지·안내문=NanumSquareRound, 폴백·시스템 폰트 0건.
  - 360/390/430 모두 헤드라인 **2줄 유지**, 가로 넘침 없음, 카드→CTA 32px 유지.
  - CTA 클릭 후 Step 1 화면은 Pretendard 유지(`.mbti-kakao-shell` 없음) 확인.
- 비교 시안(같은 날): Cafe24 제목 / 나눔스퀘어라운드 EB 제목 / SUITE 제목·본문 / Cafe24 CTA 4종을 Playwright로 촬영해 비교 후 위 조합 확정.

## 9. 2026-12-17 유료 자물쇠·전환 장치 v3 (`FreeResultLocked` · `PaymentModal`)

무료 결과의 잠금 영역을 "4장 긴 카드"에서 **컴팩트 처방 3장 + 클릭 즉시 결제창**으로 바꿨다.

### 9-1. 잠금 카드 3장 (카드 전체가 버튼)
| 카드 | 유료 필드 | 문구 |
|---|---|---|
| 💗 상대 진짜 속마음 3줄 | `situationDeepDive` | 네가 적은 '그 순간' 해부 + 속마음 요약 |
| 📤 지금 보내면 먹히는 복붙 답장 3개 | `copyPasteReplies` | 찔러보기 · 온도 올리기 · 확인사살 |
| ⛔ 지금 하면 안 되는 한 가지 | `neverDo` + `timingPlan` | 역효과 나는 행동 + 대신 할 행동 · 타이밍 |
- 각 카드는 흐릿한 블러 라인 + `🔒 잠금` 칩, 카드 어디를 눌러도 `onGoPremium`(= 결제 모달)로 직행한다.
- 판정(`verdict`)은 카드 대신 **맞춤 미끼 한 줄의 잠긴 뒷부분**으로 옮겼다(가장 큰 궁금증을 카드 소비 없이 노출).
- 길이: 카드 1장 97px(390 기준) → 3장 합계 약 300px. 이전 4장(약 4×110px)보다 짧다.

### 9-2. 맞춤 미끼 한 줄 — 앞은 선명, 뒤는 잠금
- 실제 무료 응답 값으로만 만든다(없는 문장을 지어내지 않는다).
  1. `hookQuote.quote`가 있으면 `「인용」 이 한마디,` + `그 말의 진짜 뜻은`
  2. 없으면 `{이름} 카톡에서 센 숫자 —` + `signalMetrics` 칩 상위 3개(선톡·질문·답장 텀…)
  3. 지표도 없으면 `호감 온도 {N}° · {밴드}` 로 폴백
- 뒷부분은 `▩▩▩` 블러 + `🔒 판정` 칩. 잠긴 쪽이 유료 판정이라 "아는 걸 가리는" 낭비가 없다.

### 9-3. 무료 '진단' vs 유료 '처방' 분리
- 상단 배지 `🎁 무료 진단 — 온도·센 숫자까지`
- 카드 위 구분선 `여기까지가 진단` + `아래 3개는 처방이에요 — 판정이 아니라 "뭐라고 보낼지"`

### 9-4. 가격 허들 낮추기 (금액은 코드 값 그대로 1,900원)
- 카드 하단: `₩1,900` + `정기구독 아님 · 단건 1회 결제 · 커피 반 잔 값`
- 고정 CTA: `🔓 처방 3개 + 판정 열기 · ₩1,900` + `정기구독 아님 · 1회 결제 · 커피 반 잔 값`
- `PaymentModal`: 가격 줄 아래 `정기구독 아님 · 단건 1회 결제 · 커피 반 잔 값`, 안내 `이번 1회만 결제돼요`, 항목명도 처방 4종으로 정리.
- 가짜 결제 알림·가짜 카운트다운은 넣지 않는다(요청 금지 사항).

### 9-5. 검증 (2026-12-17)
- `npm run build` 통과.
- Playwright(로컬 `next start` + `/api/analyze` 목킹) — `downloads/crush-v5/`
  - `01_free_result_top_390` · `02_free_result_full_390` · `09_bait_line_390` · `10_divider_and_cards_390` · `11_cards_only_390`
  - `04_payment_modal_from_card_390` — 카드 클릭 → `속마음 리포트 결제` 모달
  - `05_payment_modal_from_cta_390` — 고정 CTA 클릭 → 같은 모달, 닫으면 결과 화면 복귀
  - `06_free_result_fallback_390` — 인용·지표·주관식이 모두 없는 응답에서도 폴백 문구로 정상 렌더(`undefined`/`NaN` 0건)
  - `07_free_result_full_360` / `07b_payment_modal_360` — 360px 가로 넘침 없음(`scrollWidth == clientWidth`)
  - `08_free_result_desktop_1280` — 데스크톱 동일 레이아웃
