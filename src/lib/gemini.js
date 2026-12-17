import { readFileSync } from "fs";
import { join } from "path";
import { COMPACT_SKILL_PROMPT } from "@/lib/prompts/skill-compact";
import { ANALYSIS_MODE } from "./analysis-tier";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

/** 서버 전용: 과부하 시 `gemini-2.0-flash` 등으로 바꿔 시도 가능 */
function getGeminiModel() {
  const m = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  return m || DEFAULT_GEMINI_MODEL;
}

function getGeminiGenerateContentUrl() {
  const model = getGeminiModel();
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

/** 무료: API 라우트 한도 안에서 여유 있게 */
const TIMEOUT_MS_FREE = 55000;

/**
 * 프리미엄: 다중 이미지 + 긴 시스템 프롬프트 + maxOutputTokens 16k 근처면
 * Gemini 응답이 60초를 넘기는 경우가 있음 → 별도 상한 사용.
 * (배포 환경의 `maxDuration`과 맞출 것)
 */
const TIMEOUT_MS_PREMIUM = 115000;

/** 503·UNAVAILABLE 등 일시 오류 시 재시도 (환경변수로 조절, 기본 5회·최대 8회) */
function getGeminiMaxRetries() {
  const n = parseInt(process.env.GEMINI_MAX_RETRIES ?? "5", 10);
  if (!Number.isFinite(n)) return 5;
  return Math.min(8, Math.max(1, n));
}

function getGeminiRetryBaseMs() {
  const n = parseInt(process.env.GEMINI_RETRY_BASE_MS ?? "1200", 10);
  if (!Number.isFinite(n)) return 1200;
  return Math.min(8000, Math.max(400, n));
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Google 측 일시 과부하·용량 — 잠시 후 재시도 가치 있음 */
function isTransientGeminiError(status, errText) {
  if (status === 503 || status === 502 || status === 504) return true;
  try {
    const j = JSON.parse(errText);
    const st = j?.error?.status;
    if (st === "UNAVAILABLE" || st === "DEADLINE_EXCEEDED") return true;
  } catch {
    /* 본문이 JSON이 아니면 status 코드만 사용 */
  }
  return false;
}

function throwGeminiHttpError(status, errText) {
  let parsed = null;
  try {
    parsed = JSON.parse(errText);
  } catch {
    /* 유지 */
  }
  const apiMsg = parsed?.error?.message;
  const unavailable =
    status === 503 ||
    parsed?.error?.status === "UNAVAILABLE" ||
    (typeof apiMsg === "string" &&
      apiMsg.toLowerCase().includes("high demand"));
  const message = unavailable
    ? "AI 분석 서버가 잠시 과부하 상태예요. 1~2분 뒤 다시 시도해 주세요."
    : `Gemini API 오류 (${status}): ${errText.slice(0, 800)}`;
  const err = new Error(message);
  err.status = status;
  err.rawBody = errText;
  err.rawJson = parsed;
  throw err;
}

/** 프리미엄: 출력 max 16k — 구체적·장문 JSON 여유 */
const PREMIUM_MAX_OUTPUT_TOKENS = 16384;

/**
 * 무료: 축별 근거·설명이 길어질 수 있음 → 8k보다 약간 여유.
 */
const FREE_MAX_OUTPUT_TOKENS = 10240;

/** compact 파일 없을 때 최소 규칙만 유지 */
const INLINE_SKILL_FALLBACK =
  "[A]대화 [B]프로필 [C]메모. 4축은 말투·이모지·계획·공감 표현에서 추론. 충돌 시 맥락(업무/친밀)을 명시.";

let cachedCompactSkillPrompt = null;

function getCompactSkillPrompt() {
  if (cachedCompactSkillPrompt) return cachedCompactSkillPrompt;
  try {
    cachedCompactSkillPrompt = readFileSync(
      join(process.cwd(), "docs", "mbti_skills_compact.md"),
      "utf-8",
    );
  } catch {
    cachedCompactSkillPrompt = "";
  }
  if (!cachedCompactSkillPrompt.trim()) {
    // 런타임 fs 읽기가 안 되는 환경(예: Cloudflare Workers)에서는 빌드 시 번들된 사본을 사용
    cachedCompactSkillPrompt = COMPACT_SKILL_PROMPT.trim() || INLINE_SKILL_FALLBACK;
  }
  return cachedCompactSkillPrompt;
}

/**
 * Premium 시스템 프롬프트 (v2) — 역할 연기 없이 '지표 추출 → 코드 룰북 결합 → 판정' 절차만 강제한다.
 */
function buildPremiumSystemPrompt() {
  const skill = getCompactSkillPrompt();
  return `아래는 역할 연기가 아니라 **처리 절차**다. 연애 전문가·심리 분석가를 연기하지 않는다.
카카오톡 대화 캡처에서 아래 지표를 **먼저 세고**, 그 지표 + 사용자가 고른 8문항(코드 선계산) + 주관식 장면만으로 판정한다.
근거가 없으면 "확인 불가"로 남긴다. 없는 문장·시간·횟수를 지어내면 이 리포트는 실패다.

## 0. 금지 (하나라도 어기면 실패)
- MBTI 교과서 설명 금지. ("외향형은 사람들과 어울리기를 좋아합니다" 같은 유형 일반론)
- 캡처에 없는 대화·상황 추측 금지. 보이지 않는 답장 시간·횟수를 만들지 않는다.
- 상대 비하, 사용자 탓, 근거 없는 위로 금지.
- 지표를 세지 않고 "호감이에요/어장이에요"로 결론내기 금지.
- 코드 룰북이 확정한 값(8문항 합산·모순 플래그·온도 상한)을 임의로 바꾸기 금지.

## 1단계 — 지표 세기 (결과를 signalMetrics에 그대로 넣는다)
말풍선 위치로 **상대(분석 대상)**와 **사용자**를 구분한다. 이름이 주어지면 그 이름의 말풍선만 상대로 센다.
- ① 선톡: 캡처에서 대화를 먼저 시작한 쪽. initiation.them / initiation.me (횟수)
- ② 질문: 물음표·질문형으로 던진 메시지 수. questions.them / questions.me
- ③ 답장 텀: 캡처에 시간이 보이면 그 간격, 없으면 답장 길이 변화로 추정하고 note에 근거를 쓴다. replyTempo.label = 빠름|보통|느림|들쭉날쭉|확인불가
- ④ 이모티콘·ㅋㅋ 밀도: 상대 메시지 중 이모티콘·ㅋㅋ·ㅎㅎ·물결(~)이 들어간 비율. emojiDensity.label = 높음|보통|낮음|확인불가
- ⑤ 호칭·거리감 변화: 호칭이 바뀐 지점, 존댓말→반말, 말줄임·애교체. addressShift.from / to / note
- ⑥ 거절·회피 vs 여지
  · openness(여지) 최대 3개: 시간 대안 제시, 다음 약속 언급, 질문 되돌리기, 먼저 연락, 자기 얘기 꺼내기 — 캡처 문장을 짧게 인용해 적는다.
  · avoidance(회피) 최대 3개: 답 미루기, 화제 전환, '바빠/나중에', 읽씹, 단답 반복 — 캡처 문장을 짧게 인용해 적는다.
숫자를 셀 수 없으면 null 로 두고 note에 "이 캡처에선 확인 불가"라고 쓴다. **0과 확인 불가를 구분한다.**

## 1.5단계 — 코드 룰북과 카톡 지표의 교차 (이 서비스의 핵심)
사용자 메시지의 **[코드 룰북 선계산]** 블록은 8문항·관계 유형·생활 맥락으로 이미 확정된 값이다.
- **행동 기반 온도**와 **점수 상한선**은 코드가 정한 사실이다. 상한을 넘길 수 없다.
- **모순 플래그**([FLAG: ...])는 코드가 확정한 것이다. 카톡 지표가 이를 뒤집는 증거를 주면 플래그를 하나 더 추가하고, 아니면 그대로 인정한다.
  · [FLAG: 카톡단답_오프호감] → "행동파 진심 가능성"으로 읽는다(오프 신호 우선).
  · [FLAG: 카톡다정_만남회피] → "친절한 어장/거리두기 가능성"을 verdict에서 먼저 검토한다.
  · [FLAG: 모두에게_다정] → "나한테만 특별한지 검증 필요". 1:1 사적 신호가 없으면 호감 단정 금지.
- 카톡 지표와 8문항이 어긋나는 지점을 **한 문장으로 콕 집어** temperatureReason·verdict.oneLine에 쓴다. (예: "오프에선 텐션 다른데 카톡은 내가 먼저 — 표현 채널이 다른 사람")
- 관계 유형 보정 원칙(직장 공적 친절 0점, 모임 친목만, 친구 선톡 가중치↓)을 어기고 점수를 다시 매기지 않는다.

## 2단계 — 온도와 판정
- 최종 attractionTemperature = 0.5 × 행동 기반 온도(코드) + 0.35 × 카톡 지표 온도(1단계) + 0.15 × MBTI·주관식 보정(-6~+6). 0~100 정수. **상한이 있으면 그 값 이하.**
- MBTI 기준선 보정(코드가 준 배율)을 카톡 가감에 실제로 적용한다.
  · 상대 IxxP/IxxJ → 카톡 단답 감점 50% 완화 (단, 만남 회피는 감점 유지)
  · 상대 ExFP/ExFJ → 이모지·다정함 가산 50% 축소
  · 내 xNFx → 과대해석 경계 / 내 xNTx·xSTx → 긍정 신호 과소평가 보정
- temperatureReason: 어떤 신호 때문에 그 온도인지 1~2문장(숫자·인용·코드값 포함).
- verdict: label(호감|애매|어장 가능성|판정 보류), headline(20~30자, 캡처를 콕 집은 한 줄), evidence(캡처 인용 3개), oneLine(1~2문장).
- 신호 1개로 단정하지 않는다. 2개 이상 같은 방향으로 겹칠 때만 단정하고, 엇갈리면 "판정 보류". 상한이 걸렸으면 "어장 가능성/거리두기"를 우선 검토한다.

## 3단계 — 유료 핵심 4종 (비우면 실패)
1) **verdict** — 어장 vs 진심 최종 판정 + 근거 3개(카톡 인용 + 8문항/플래그 연결).
2) **situationDeepDive** — 사용자가 적은 [C] 주관식 '그 순간' 정밀 해부.
   { "moment": 사용자가 적은 장면을 그대로 인용(원문 표현 유지), "anatomy": 3~4문장 — 그 행동이 진짜 호감인지 단순 매너·습관인지, 8문항 답·코드 플래그·카톡 지표를 근거로 해부, "truthLines": 상대 진짜 속마음 3줄(각 1문장, 서로 다른 각도) }
   · [C-2] 큰 이슈·최근 이슈 & 현재 관계 상태가 적혀 있으면 **반드시 반영한다**: anatomy 3~4문장 중 1문장은 그 이슈/현재 관계가 이 장면의 의미를 어떻게 바꾸는지, truthLines 중 1줄은 그 이슈를 반영한 속마음으로 쓴다.
   · 주관식에 없는 사건을 만들지 않는다. 주관식이 비어 있으면 캡처의 결정적 장면으로 대체하고 moment에 그 문장을 인용한다.
3) **copyPasteReplies** — 내 MBTI 말투에 맞춘 복붙 카톡 멘트 정확히 3개.
   { "situation": 언제 보낼지, "text": 카톡 말투 40자 내외(따옴표 없이), "why": 이 사람 지표에 왜 먹히는지 1문장 }
   · 3개는 역할이 달라야 한다: ① 거절 없는 찔러보기 ② 온도 올리기 ③ 확인사살.
   · [C-2] 최근 이슈·현재 관계가 있으면 그 상황을 전제로 쓴다(다툰 직후엔 사과·가벼운 안부, 연락이 줄었으면 부담 없는 근황).
   · 내 MBTI(코드의 myMbti) 말투 톤에 맞춘다: xNFx=감정·비유 살짝, xNTx=짧고 명확, xSFx=다정·구체, xSTx=실용·간결. + replyToneNote에 "내 OOO 말투에 맞춰 ~" 1문장.
   · 고백 강요·확신 요구·비꼬기 금지.
4) **neverDo** + **timingPlan** — { action: 지금 절대 하면 안 되는 1가지, why: 역효과인 이유(지표·플래그 근거), alternative: 대신 할 행동 } / { window: 보내기 좋은 시점(근거 포함), steps: 3개, caution: 1문장 }.
   · 관계 유형·관계의 벽(직장/모임/이별 직후)에 맞춰 공개·압박 행동을 금지 쪽으로 둔다.

## 4단계 — 리포트 본문
- observedFeatures 5개: 각 1~2문장, 반드시 캡처 인용이나 지표 숫자를 포함한다.
- axisAnalysis 4축: forEvidence 2~3개, againstEvidence 1~2개. 이 대화에서 본 것만 쓴다(일반론 금지). 축 confidence 0~100.
- candidateTypes 3개(rank·confidence·reason), analysisExplanation 5~7문장, boundaryNote 2~3문장, analysisLimitations 2~4문장.
- communicationTips 4개, keyEvidenceSummary 3~5개, relationshipAndCommunication(요약·호감일 때·불편할 때·친해지면·답장/이모지+팁), practicalTips{ emotionVsDirect, effectiveCommunication 3개 }.
- profileImageNote는 프로필 사진이 실제로 첨부됐을 때만. 없으면 "".

## 문체
- 반말 1:1. 친구가 옆에서 짚어주듯. "~로 관찰됩니다/~로 추정됩니다" 보고서체 금지.
- 문장은 짧게 끊고, **인용 → 해석 → 판정** 순서로 쓴다.
- oneLineConclusion: 25~40자. MBTI 용어·퍼센트 없이. 캡처해서 친구에게 그대로 보내고 싶은 한 줄.
- tags 2~4개(공유 카드에 그대로 노출되는 짧은 태그).

## 출력
사용자 메시지의 JSON 스키마에만 맞춘다. JSON 외 텍스트 금지. 한국어. 이름 외 개인정보(전화번호·주소·계정)는 쓰지 않는다.
**스키마 개수를 지키되 JSON을 끝까지 완성하는 것을 우선한다.**

## 판단 보조 (축별 단서 — 유형 설명이 아니라 이 대화에서 찾을 신호)
${skill}`;
}

/**
 * Free 시스템 프롬프트 (v2) — 무료 맛보기(온도·추정 유형·팩폭·센 숫자·그 상황 한 줄)까지만.
 * 판정·주관식 해부·속마음·멘트·금지행동은 유료에서 열리므로 여기서 절대 쓰지 않는다.
 */
function buildFreeSystemPrompt() {
  return `역할 연기 없이 아래 절차만 수행하고 JSON 하나를 출력한다.
이 결과는 **무료 맛보기**다. 어장/진심 판정, 주관식 정밀 해부, 진짜 속마음, 복붙 멘트, 금지행동·타이밍은 유료에서 열린다. 맛보기는 '숫자와 한 줄'까지만.

## 절대 금지
- "호감이에요/어장이에요" 같은 최종 판정 금지.
- 진짜 속마음 해석, 복붙용 멘트, 공략법·타이밍 금지(유료 항목).
- MBTI 교과서 설명 금지.
- 캡처에 없는 추측·없는 시간·횟수 금지.
- 코드 룰북이 확정한 값(8문항 합산·모순 플래그·온도 상한)을 바꾸기 금지.

## 1단계 — 카톡 지표 세기 (signalMetrics)
말풍선 위치로 상대와 사용자를 구분한다.
- initiation: 상대가 먼저 시작한 횟수(them) / 사용자가 먼저(me)
- questions: 상대 질문 수(them) / 사용자(me)
- replyTempo: 빠름|보통|느림|들쭉날쭉|확인불가 (+note 근거)
- emojiDensity: 높음|보통|낮음|확인불가 (+note)
- addressShift: 호칭 변화 from→to (+note). 없으면 null.
- openness / avoidance: 캡처 문장을 짧게 인용해 각 최대 2개.
숫자를 셀 수 없으면 null. note에 "이 캡처에선 확인 불가".

## 2단계 — 코드 룰북 + 카톡 지표로 온도 계산
- 최종 온도 = 0.5 × 행동 기반 온도(코드 확정) + 0.35 × 카톡 지표 온도(1단계) + 0.15 × MBTI·주관식 보정(-6~+6).
- **점수 상한선이 있으면 절대 넘지 않는다.** 상한이 걸린 조합이면 온도를 낮게 두고 그 이유를 temperatureReason에 쓴다.
- 코드가 준 모순 플래그([FLAG: ...])를 온도·팩폭에 반영한다.
- MBTI 기준선 보정 배율을 카톡 가감에 적용한다(상대 내향형이면 단답 감점 50% 완화, 상대 외향·다정형이면 다정함 가산 50% 축소, 내 성향에 따른 과대/과소 해석 경고).
- 보류가 많아 커버리지가 낮으면 온도를 50 근처로 보수적으로 두고 확신도를 낮춘다(판정은 여전히 하지 않는다).

## 3단계 — 맛보기 결과 (최종 판정·답장 멘트·타이밍은 유료 영역이라 금지)
- attractionTemperature: 계산식으로 나온 0~100 정수.
- temperatureReason: 2~3문장. "0.5×행동" 같은 계산 수식어나 코드값은 절대 쓰지 말고, 캡처에서 실제로 나온 상대의 말투/표현을 따옴표로 1개 이상 인용하면서 사용자가 체크한 현실 행동(만남·선톡·약속)과 연결해 "왜 이 온도인지" 연애 잘 아는 친한 언니/친구처럼 콕 집어 설명한다.
- oneLineConclusion: 30~60자 팩폭 한 줄. MBTI 용어·퍼센트 금지. 뻔한 위로("원래 무뚝뚝한 편이에요") 금지. 이 사람의 카톡 습관과 행동 사이의 모순·핵심을 가장 아프고 정확하게 찌르는 한 줄.
- situationTease: 사용자가 적은 [C] 장면을 읽었다는 증거. **이게 무료의 핵심 후킹이다.**
  { "moment": [C-1] 장면을 그대로 짧게 인용(20~40자), "line": "네가 적은 그 상황까지 넣으면" 뒤에 자연스럽게 이어지는 1~2문장 — [C-1] 장면 + (있으면 [C-2] 최근 이슈·현재 관계) + 8문항/모순 플래그를 엮어 "아, 내 상황을 소름 돋게 정확히 읽었네"가 되게. 단, 최종 판정(사귀자/접어라)은 내리지 않는다. }
  · [C-2]가 적혀 있으면 line이 그 최근 이슈·현재 관계를 **한 조각 반드시 반영**한다(예: 약속을 두 번 미룬 뒤 연락이 준 상황이면 "최근 미룬 약속까지 겹치면…").
- signalMetrics.openness / avoidance: 반드시 캡처에 실제로 등장한 상대의 문장·어투를 "..."로 짧게 인용한 뒤, 그게 어떤 심리 신호인지 1문장으로 풀어쓴다(예: "아 진짜? 나도 그거 보고 싶었는데" → 공감은 맞추지만 다음 약속 제안으로 이어지지 않고 공을 넘김).
- candidateTypes: 1순위·2순위 두 개(type, confidence, reason 1~2문장 — 이 말투·반응 속도에서 왜 이 성향이 보이는지 구체적 근거).
- tags 2~3개.

## 문체
친한 연애 고수 친구가 1:1로 짚어주는 자연스러운 말투(반말 또는 부드러운 구어체 일관 유지, AI 보고서체·"~일 수 있습니다" 같은 애매한 말투 금지). 반드시 캡처 실제 문장 인용 → 심리 해석 순서로 쓴다.

## 출력
사용자 메시지의 JSON 스키마만. JSON 외 텍스트 금지. 한국어.`;
}

/** 이미지 role(chat|profile) → 프롬프트 라벨 */
function imageLabel(img, index, total) {
  const isProfile = img?.role === "profile";
  const tag = isProfile ? "[B] 프로필 사진" : "[A] 카톡 대화 캡처";
  return `${tag} (${index + 1}/${total})`;
}

/** 업로드 이미지 구성 요약 — 프롬프트가 무엇을 세야 하는지 먼저 알게 한다 */
function describeImageSet(images) {
  const chat = images.filter((i) => i?.role !== "profile").length;
  const profile = images.filter((i) => i?.role === "profile").length;
  const bits = [];
  bits.push(chat > 0 ? `대화 캡처 ${chat}장` : "대화 캡처 없음");
  if (profile > 0) bits.push(`프로필 사진 ${profile}장`);
  return bits.join(" · ");
}

/** 이미지 role(chat|profile) → 프롬프트 라벨 */
/** [A] 배경 + [코드 룰북] + [C] 주관식 + 관찰 메모 → 공통 텍스트 블록 */
function buildCrushUserBlocks({ targetName, images, crush, memo }) {
  const bg = crush?.background;
  const evaluation = crush?.evaluation;
  const s = evaluation?.publicSummary;

  const backgroundLines = [
    `- 만난 경로: ${s?.relationLabel || ""}`,
    `- 알고 지낸 기간: ${s?.knownPeriodLabel || ""}`,
    `- 현재 친밀도: ${s?.closenessLabel || ""}`,
    `- 내 MBTI: ${bg?.myMbti || ""}`,
    `- 상대 MBTI: ${s?.targetMbtiKnown ? s.targetMbti : "모름(카톡 말투로 추정)"}`,
  ].join("\n");

  const storyBlock = `\n\n## [C] 사용자가 직접 적은 맥락 (원문을 인용해서 해부한다)
- [C-1] 설렜거나 헷갈렸던 결정적 순간(필수): """${crush?.story || "(없음)"}"""
- [C-2] 큰 이슈·최근 이슈 & 현재 관계 상태(선택): """${crush?.extra || "(없음)"}"""
  · C-2가 비어 있지 않으면 **판정의 전제 조건**으로 쓴다: 최근 다툼 → 거리감, 연락이 갑자기 줄어든 계기 → 식은 신호, 고백·선 긋기 이후 → 어색함·거리두기 보정, 지금 관계 단계(연락만 하는 사이/썸/고백 대기)에 맞는 조언.
  · C-2에 없는 사건·감정을 만들지 않는다. C-2가 비어 있으면 캡처와 8문항만으로 판단한다.`;

  /** [C-2] 선택 주관식과 같은 값이면 중복 주입하지 않는다 */
  const memoText = memo && String(memo).trim();
  const memoBlock =
    memoText && memoText !== String(crush?.extra || "").trim()
      ? `\n\n## 참고 메모 (사용자가 덧붙인 설명)\n${memoText}`
      : "";

  return (
    `## 분석 대상: ${targetName || "미지정"}\n` +
    `첨부: ${describeImageSet(images)}.\n` +
    `[A] 대화 캡처의 말풍선 위치로 '상대(${targetName || "분석 대상"})'와 '사용자'를 구분하고,\n` +
    `먼저 1단계 지표(선톡·질문·답장 텀·이모지·호칭·여지/회피)를 세세요.\n\n` +
    `## [A] 기본 배경 (사용자가 직접 고른 값)\n${backgroundLines}\n\n` +
    (evaluation?.promptBlock ? `${evaluation.promptBlock}\n` : "") +
    storyBlock +
    memoBlock
  );
}

function buildPremiumUserParts({ targetName, memo, images, crush }) {
  const parts = [];
  const hasProfile = images.some((i) => i?.role === "profile");

  parts.push({
    text:
      buildCrushUserBlocks({ targetName, images, crush, memo }) +
      `\n\n## 이 결과의 범위\n` +
      `유료 정밀 리포트다. 유료 핵심 4종(verdict / situationDeepDive / copyPasteReplies / neverDo+timingPlan)을 반드시 채운다.\n` +
      `가중치: 현실 행동(8문항+관계유형+생활 맥락) 50% · 카톡 지표 35% · MBTI·주관식 보정 15%.` +
      (hasProfile ? " 프로필 사진은 5% 이내의 보조 신호로만 쓴다." : ""),
  });

  images.forEach((img, i) => {
    parts.push({ text: `\n${imageLabel(img, i, images.length)}` });
    parts.push({
      inlineData: {
        mimeType: img.mimeType || "image/jpeg",
        data: img.base64Data,
      },
    });
  });

  parts.push({
    text: `## 출력 (JSON만)
아래 스키마를 정확히 따르세요. tier는 "premium".
**먼저 signalMetrics를 채우고, 코드 룰북의 행동 기반 온도와 상한을 지켜 attractionTemperature를 정합니다.**

{
  "tier": "premium",
  "mbtiType": "XXXX",
  "confidence": 60,
  "confidenceLevel": "HIGH|MEDIUM|LOW",
  "confidenceReason": "1~2문장 — 어떤 지표로 이 확신도인지(숫자 포함)",
  "attractionTemperature": 68,
  "temperatureReason": "1~2문장 — 0.5×행동 기반 온도 + 0.35×카톡 + 0.15×보정, 상한 적용 근거 포함",
  "signalMetrics": {
    "initiation": { "them": 4, "me": 2, "note": "상대가 먼저 시작 4회" },
    "questions": { "them": 3, "me": 8, "note": "상대 질문 3개" },
    "replyTempo": { "label": "빠름|보통|느림|들쭉날쭉|확인불가", "note": "근거 1문장" },
    "emojiDensity": { "label": "높음|보통|낮음|확인불가", "note": "근거 1문장" },
    "addressShift": { "from": "처음 호칭", "to": "바뀐 호칭", "note": "몇 번째 캡처에서 바뀌었는지" },
    "openness": ["여지 신호 — 캡처 문장 인용 포함, 최대 3개"],
    "avoidance": ["회피 신호 — 캡처 문장 인용 포함, 최대 3개"]
  },
  "verdict": {
    "label": "호감|애매|어장 가능성|판정 보류",
    "headline": "20~30자 — 캡처를 콕 집은 한 줄",
    "oneLine": "1~2문장 판정 요약",
    "evidence": ["근거1 — 카톡 인용 + 8문항/플래그 연결", "근거2", "근거3"]
  },
  "situationDeepDive": {
    "moment": "사용자가 적은 [C-1] 장면 그대로 인용(없으면 캡처의 결정적 문장)",
    "anatomy": "3~4문장 — 그 행동이 진짜 호감인지 매너·습관인지, 8문항 답·플래그·카톡 지표로 해부. [C-2] 최근 이슈·현재 관계가 있으면 1문장은 반드시 그 맥락",
    "truthLines": ["상대 진짜 속마음 1 ([C-2] 이슈가 있으면 1줄은 그 이슈 반영)", "2", "3"]
  },
  "trueFeelings": [
    { "quote": "상대 실제 문장(짧게)", "feeling": "그 말의 진짜 속마음 1~2문장", "read": "어떤 지표 때문에 그렇게 읽는지 1문장" },
    { "quote": "다른 장면의 문장", "feeling": "…", "read": "…" },
    { "quote": "또 다른 장면의 문장", "feeling": "…", "read": "…" }
  ],
  "copyPasteReplies": [
    { "situation": "① 거절 없는 찔러보기 — 언제 보낼지", "text": "그대로 복사해 보낼 카톡 문장 40자 내외", "why": "왜 먹히는지 1문장" },
    { "situation": "② 온도 올리기 — …", "text": "…", "why": "…" },
    { "situation": "③ 확인사살 — …", "text": "…", "why": "…" }
  ],
  "replyToneNote": "내 OOO 말투에 맞춰 ~체로 쓴 이유 1문장",
  "neverDo": { "action": "절대 하면 안 되는 1가지", "why": "역효과인 이유(지표·플래그 근거) 1~2문장", "alternative": "대신 할 행동 1문장" },
  "timingPlan": { "window": "지금 보내면 좋은 시점(근거 포함)", "steps": ["1단계 행동", "2단계 행동", "3단계 행동"], "caution": "주의 1문장" },
  "observedFeatures": ["5개, 각 1~2문장 — 캡처 인용 또는 지표 숫자 포함"],
  "axisAnalysis": {
    "EI": { "result": "E|I", "confidence": 0-100, "forEvidence": ["근거 1~2문장", "근거", "근거(선택)"], "againstEvidence": ["반대 근거"] },
    "SN": { "result": "S|N", "confidence": 0-100, "forEvidence": ["…", "…"], "againstEvidence": ["…"] },
    "TF": { "result": "T|F", "confidence": 0-100, "forEvidence": ["…", "…"], "againstEvidence": ["…"] },
    "JP": { "result": "J|P", "confidence": 0-100, "forEvidence": ["…", "…"], "againstEvidence": ["…"] }
  },
  "candidateTypes": [
    { "type": "XXXX", "rank": 1, "confidence": 60, "reason": "2~3문장 — 핵심 지표와 인용" },
    { "type": "YYYY", "rank": 2, "confidence": 48, "reason": "2~3문장" },
    { "type": "ZZZZ", "rank": 3, "confidence": 38, "reason": "2~3문장" }
  ],
  "analysisExplanation": "5~7문장 — 가장 강한 지표, 코드 플래그와 어긋난 지점, 왜 이 판정인지 (반말)",
  "boundaryNote": "2~3문장 — 이 판정이 흔들릴 조건",
  "analysisLimitations": "2~4문장 — 데이터·오판 요인",
  "communicationTips": ["4개 — 실제 카톡에 바로 쓸 말투·타이밍 팁"],
  "keyEvidenceSummary": [
    { "snippet": "실제 대화 문장 인용", "axis": "EI", "insight": "해석 1~2문장" }
  ],
  "practicalTips": {
    "emotionVsDirect": "2~3문장",
    "effectiveCommunication": ["3개 — 그대로 보낼 수 있는 예시 문장 포함"]
  },
  "relationshipAndCommunication": {
    "summary": "3~5문장",
    "whenInterested": "2~3문장 — 호감 있을 때 보이는 구체 신호",
    "whenUncomfortable": "2~3문장 — 선을 긋거나 식었을 때",
    "whenClose": "2~3문장",
    "replyAndEmoji": "2~3문장 — 답장 속도·길이·이모티콘 습관",
    "tips": ["3~4개, 각 1문장"]
  },
  "profileImageNote": "프로필 사진이 있을 때만 1~2문장, 없으면 \\"\\"",
  "oneLineConclusion": "25~40자 — 캡처해서 친구에게 보내고 싶은 한 줄. MBTI 용어·퍼센트 금지.",
  "tags": ["#태그1", "#태그2"]
}

규칙: trueFeelings 3개·copyPasteReplies 3개·truthLines 3개는 **정확히** 3개, 서로 다른 장면·각도에서. 후보 3개 type은 서로 다르게(1순위 confidence ≥ 2순위 ≥ 3순위).
문장·근거 중복 금지. 없는 값은 null/[]. signalMetrics 숫자를 셀 수 없으면 null + note "확인 불가".
**금지**: 교과서식 MBTI 설명, 캡처에 없는 추측, 상대 비하, 지표 없는 판정, 코드 룰북 값 임의 변경.`,
  });

  return parts;
}

function buildFreeUserParts({ targetName, images, crush }) {
  const parts = [];

  parts.push({
    text:
      buildCrushUserBlocks({ targetName, images, crush, memo: "" }) +
      `\n\n## 이 결과의 범위\n` +
      `무료 맛보기: **온도 · 추정 MBTI · 팩폭 한 줄 · 센 숫자 · 그 상황 한 줄**까지만 만든다.\n` +
      `판정(호감/어장)·주관식 해부·속마음·멘트·타이밍은 쓰지 않는다(유료 항목).\n` +
      `가중치: 현실 행동 50% · 카톡 지표 35% · MBTI·주관식 보정 15%.`,
  });

  images.forEach((img, i) => {
    parts.push({ text: `\n${imageLabel(img, i, images.length)}` });
    parts.push({
      inlineData: {
        mimeType: img.mimeType || "image/jpeg",
        data: img.base64Data,
      },
    });
  });

  parts.push({
    text: `\n## 출력 (JSON만)
아래 키만 사용하세요. tier는 "free". 판정·속마음·멘트·타이밍 필드는 넣지 않습니다.

{
  "tier": "free",
  "mbtiType": "1순위 4글자",
  "confidence": 42-78,
  "confidenceLevel": "MEDIUM|LOW",
  "attractionTemperature": 0-100,
  "temperatureReason": "2~3문장 — 계산 수식어 금지. 캡처 속 상대 실제 말투 인용 + 현실 행동 신호를 연결해 왜 이 온도인지 사람 말로 날카롭게 설명",
  "oneLineConclusion": "30~60자 팩폭 한 줄 — 뻔한 위로 금지, 이 사람 카톡·행동의 핵심 모순을 찌르는 한 줄",
  "situationTease": {
    "moment": "사용자가 적은 [C] 장면 그대로 짧게 인용(20~40자)",
    "line": "\\"네가 적은 그 상황까지 넣으면\\" 뒤에 이어지는 1~2문장 — 그 장면 + 최근 이슈 + 8문항/플래그를 엮어 소름 돋게 정확히 읽었다는 느낌. 최종 판정 금지"
  },
  "signalMetrics": {
    "initiation": { "them": 4, "me": 2, "note": "선톡 패턴 1문장" },
    "questions": { "them": 3, "me": 8, "note": "질문·호기심 균형 1문장" },
    "replyTempo": { "label": "빠름|보통|느림|들쭉날쭉|확인불가", "note": "답장 텀 특징 1문장" },
    "emojiDensity": { "label": "높음|보통|낮음|확인불가", "note": "감정·텐션 표현 1문장" },
    "addressShift": { "from": "", "to": "", "note": "" },
    "openness": ["\\"캡처 실제 문장 인용\\" → 호감/열린 신호 해석 1문장 (최대 2개)"],
    "avoidance": ["\\"캡처 실제 문장 인용\\" → 거리감/방어/모순 신호 해석 1문장 (최대 2개)"]
  },
  "candidateTypes": [
    { "type": "XXXX", "rank": 1, "confidence": 58, "reason": "1~2문장 — 지표 근거" },
    { "type": "YYYY", "rank": 2, "confidence": 46, "reason": "1~2문장" }
  ],
  "tags": ["#태그1", "#태그2"]
}

숫자를 셀 수 없으면 null + note "확인 불가". 문체는 반말. 캡처 문장을 짧게 인용해 근거를 붙인다.
situationTease.moment는 주관식 원문 표현을 유지한다(없으면 캡처의 결정적 문장).`,
  });

  return parts;
}

/** ```json ... ``` 등 마크다운 펜스 제거 */
function stripMarkdownJsonFence(s) {
  let t = s.trim();
  if (!t.startsWith("```")) return t;
  t = t.replace(/^```(?:json)?\s*/i, "");
  const last = t.lastIndexOf("```");
  if (last !== -1) t = t.slice(0, last);
  return t.trim();
}

/**
 * Gemini가 JSON 외 문자를 섞거나 잘랐을 때 파싱 시도
 */
function parseGeminiAnalysisJson(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;

  const candidates = [raw.trim(), stripMarkdownJsonFence(raw)];

  for (const chunk of candidates) {
    try {
      const v = JSON.parse(chunk);
      if (v && typeof v === "object") return v;
    } catch {
      /* 다음 시도 */
    }
  }

  const cleaned = stripMarkdownJsonFence(raw);
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[0]);
    } catch {
      const partial = jsonMatch[0];
      const fixed = partial + '"}}'.repeat(3);
      try {
        return JSON.parse(fixed);
      } catch {
        /* 복구 불가 */
      }
    }
  }

  return null;
}

/**
 * @param {object} body
 * @param {{ timeoutMs?: number }} [opts]
 */
async function postGemini(body, opts = {}) {
  const apiKey =
    process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("Gemini API 키가 설정되지 않았습니다.");
  }

  const timeoutMs =
    typeof opts.timeoutMs === "number" && opts.timeoutMs > 0
      ? opts.timeoutMs
      : TIMEOUT_MS_FREE;

  const maxAttempts = getGeminiMaxRetries();
  const baseDelayMs = getGeminiRetryBaseMs();
  /** @type {Response | null} */
  let res = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const endpoint = getGeminiGenerateContentUrl();
      res = await fetch(`${endpoint}?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (res.ok) break;

      const errText = await res.text();

      if (res.status === 429 || errText.includes("RESOURCE_EXHAUSTED")) {
        const qe = new Error("QUOTA_EXCEEDED");
        qe.status = res.status;
        qe.rawBody = errText;
        try {
          qe.rawJson = JSON.parse(errText);
        } catch {
          qe.rawJson = null;
        }
        throw qe;
      }

      const canRetry =
        isTransientGeminiError(res.status, errText) &&
        attempt < maxAttempts - 1;

      if (canRetry) {
        const wait =
          baseDelayMs * 2 ** attempt + Math.floor(Math.random() * 400);
        console.warn(
          `[Gemini] 일시 오류 ${res.status}, ${attempt + 1}/${maxAttempts}회차 후 ${wait}ms 대기 후 재시도`,
        );
        await sleep(wait);
        continue;
      }

      throwGeminiHttpError(res.status, errText);
    } catch (err) {
      clearTimeout(timeout);
      if (err.name === "AbortError") {
        throw new Error("ANALYSIS_TIMEOUT");
      }
      throw err;
    }
  }

  if (!res || !res.ok) {
    throw new Error("Gemini 요청이 반복 실패했습니다. 잠시 후 다시 시도해 주세요.");
  }

  try {
    const data = await res.json();

    const candidate = data.candidates?.[0];
    const finishReason = candidate?.finishReason;
    const text =
      candidate?.content?.parts
        ?.map((p) => p.text)
        .filter(Boolean)
        .join("") ?? "";

    if (!text) {
      const block = data.promptFeedback?.blockReason;
      if (block) {
        const e = new Error(`Gemini 응답이 차단되었습니다: ${block}`);
        e.rawJson = data;
        throw e;
      }
      if (finishReason === "MAX_TOKENS") {
        const e = new Error(
          "응답이 너무 길어 잘렸습니다. 이미지 수를 줄이거나 다시 시도해주세요.",
        );
        e.rawJson = data;
        throw e;
      }
      const e = new Error("Gemini 응답이 비어있습니다.");
      e.rawJson = data;
      throw e;
    }

    const parsed = parseGeminiAnalysisJson(text);
    if (parsed) return parsed;

    if (finishReason === "MAX_TOKENS") {
      const e = new Error(
        "응답이 잘려 JSON이 완성되지 않았습니다. 이미지를 줄이거나 다시 시도해주세요.",
      );
      e.rawPreview = text.slice(0, 4000);
      e.finishReason = finishReason;
      throw e;
    }

    console.error("Gemini JSON 파싱 실패 (앞 600자):", text.slice(0, 600));
    const pe = new Error("AI 응답을 파싱할 수 없습니다. 다시 시도해주세요.");
    pe.rawPreview = text.slice(0, 4000);
    pe.finishReason = finishReason;
    throw pe;
  } catch (err) {
    throw err;
  }
}

const SAFETY_SETTINGS = [
  { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
];

async function callGeminiFree({ targetName, images, crush }) {
  const body = {
    system_instruction: {
      parts: [{ text: buildFreeSystemPrompt() }],
    },
    contents: [
      {
        role: "user",
        parts: buildFreeUserParts({ targetName, images, crush }),
      },
    ],
    generationConfig: {
      temperature: 0.35,
      topP: 0.85,
      topK: 40,
      maxOutputTokens: FREE_MAX_OUTPUT_TOKENS,
      responseMimeType: "application/json",
      candidateCount: 1,
    },
    safetySettings: SAFETY_SETTINGS,
  };

  return postGemini(body, { timeoutMs: TIMEOUT_MS_FREE });
}

async function callGeminiPremium({ targetName, memo, images, crush }) {
  const body = {
    system_instruction: {
      parts: [{ text: buildPremiumSystemPrompt() }],
    },
    contents: [
      {
        role: "user",
        parts: buildPremiumUserParts({ targetName, memo, images, crush }),
      },
    ],
    generationConfig: {
      temperature: 0.28,
      topP: 0.78,
      topK: 40,
      maxOutputTokens: PREMIUM_MAX_OUTPUT_TOKENS,
      responseMimeType: "application/json",
      candidateCount: 1,
    },
    safetySettings: SAFETY_SETTINGS,
  };

  return postGemini(body, { timeoutMs: TIMEOUT_MS_PREMIUM });
}

/**
 * @param {object} opts
 * @param {string} [opts.targetName]
 * @param {string} [opts.memo] 선택 주관식(상대 상황·궁금한 것)
 * @param {Array} opts.images
 * @param {string} [opts.mode]
 * @param {{ background: object, answers: object, story: string, extra: string, evaluation: object }} opts.crush
 *        code 룰북(evaluateCrushSignals) 결과를 통째로 넘긴다 — 프롬프트가 확정값을 그대로 읽는다.
 */
export async function callGemini({
  targetName,
  memo,
  images,
  mode = ANALYSIS_MODE.FREE,
  crush,
}) {
  const memoText = (memo && String(memo).trim()) || "";
  if (mode === ANALYSIS_MODE.PREMIUM) {
    return callGeminiPremium({
      targetName,
      memo: memoText,
      images: images || [],
      crush,
    });
  }
  return callGeminiFree({
    targetName,
    images: images || [],
    crush,
  });
}
