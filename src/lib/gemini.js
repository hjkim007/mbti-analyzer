import { readFileSync } from "fs";
import { join } from "path";
import { COMPACT_SKILL_PROMPT } from "@/lib/prompts/skill-compact";
import { ANALYSIS_MODE } from "./analysis-tier";
import { getRelationshipLabel } from "@/constants/mbti-data";
import { formatBehaviorAnswers } from "@/lib/format-behavior-answers";
import { formatContextAnswers } from "@/lib/context-answers";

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
 * Premium 시스템 프롬프트 — 역할 연기 없이 '지표 추출 → 판정 → 유료 핵심 4종' 절차만 강제한다.
 * (역할 부여("너는 연애 전문가")는 출력을 뻔한 일반론으로 끌어내리므로 쓰지 않는다.)
 */
function buildPremiumSystemPrompt() {
  const skill = getCompactSkillPrompt();
  return `아래는 역할 연기가 아니라 **처리 절차**다. 연애 전문가·심리 분석가를 연기하지 않는다.
카카오톡 대화 캡처에서 아래 지표를 **먼저 세고**, 그 지표와 캡처 속 실제 문장만으로 판정한다.
근거가 없으면 "확인 불가"로 남긴다. 없는 문장·시간·횟수를 지어내면 이 리포트는 실패다.

## 0. 금지 (하나라도 어기면 실패)
- MBTI 교과서 설명 금지. ("외향형은 사람들과 어울리기를 좋아합니다", "감정형은 공감을 중시합니다" 같은 유형 일반론)
- 캡처에 없는 대화·상황 추측 금지. 보이지 않는 답장 시간·횟수를 만들지 않는다.
- 상대 비하, 사용자 탓, 근거 없는 위로 금지.
- 지표를 세지 않고 "호감이에요/어장이에요"로 결론내기 금지.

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

## 1.5단계 — [E] 현실 맥락 반영 (있으면)
사용자가 고른 [E] 5문항은 카톡 밖의 실제 정보다. 지표만으로 갈리지 않는 부분을 [E]로 닫는다.
- [E] 오프 실물 온도와 캡처 톤이 어긋나면 그 조합 자체가 판정 근거다("만나면 다른데 카톡만 단답").
- [E] 만남 추진력 = 미룸·핑계 → 판정에 "연락은 되는데 약속이 안 잡히는 상태"를 반영.
- [E] 연락 주도권 = "거의 내가 먼저" → 사용자가 더 애쓰는 중임을 verdict.oneLine 또는 timingPlan.caution에 반영.
- [E] 관계의 벽 = 직장·모임 / 이별 직후 → neverDo는 공개·압박 행동 쪽으로, copyPasteReplies는 부담 낮은 문장으로 쓴다.
- [E] 제일 궁금한 포인트 → 그 항목을 가장 앞세운다(판정→verdict / 타이밍→timingPlan / 답장→copyPasteReplies / 식은 이유→observedFeatures·temperatureReason).
- 정보 없음("아직 안 물어봄·아직 못 만남·모름") 값은 근거로 쓰지 않는다.
- [E]는 캡처를 대체하지 않는다. 인용·지표는 반드시 [A]에서 가져온다.

## 2단계 — 지표 → 판정
- 호감 신호 = openness 개수 + 상대 선톡 우위 + 상대 질문 존재 + 답장 텀 짧음/호칭 변화
- 회피 신호 = avoidance 개수 + 단답만 이어짐 + 상대 질문 없음 + 약속 회피
- 신호 1개로 단정하지 않는다. 2개 이상 같은 방향으로 겹칠 때만 단정하고, 엇갈리면 verdict.label = "판정 보류".
- attractionTemperature: 50에서 시작해 위 신호로 가감한 0~100 정수.
- temperatureReason: 어떤 신호 때문에 그 온도가 나왔는지 1~2문장(숫자·인용 포함).
- verdict: label(호감|애매|어장 가능성|판정 보류), headline(20~30자, 캡처를 콕 집은 한 줄), evidence(캡처 인용 3개), oneLine(1~2문장).

## 3단계 — 유료 핵심 4종 (비우면 실패)
1) **trueFeelings** 정확히 3개 — 서로 다른 장면(연락 시작 / 답장 / 약속·거절)에서 하나씩.
   { "quote": 상대 실제 문장 짧게, "feeling": 그 말의 진짜 속마음 1~2문장, "read": 어떤 지표 때문에 그렇게 읽는지 1문장 }
2) **copyPasteReplies** 정확히 3개 — 사용자가 그대로 복사해 보낼 문장.
   { "situation": 언제 보낼지(예: "답장이 3시간 늦었을 때"), "text": 카톡 말투 40자 내외(따옴표 없이), "why": 이 사람 지표에 왜 먹히는지 1문장 }
   · 고백 강요·확신 요구·비꼬기 금지. 이 사람의 답장 텀·이모지 밀도·호칭에 맞춘 말투로 쓴다.
3) **neverDo** — { "action": 절대 하면 안 되는 1가지(한 줄), "why": 왜 역효과인지 지표 근거로 1~2문장, "alternative": 대신 할 행동 1문장 }
4) **timingPlan** — { "window": 지금 보내면 좋은 시점(근거가 된 답장 텀·시간대 포함), "steps": 3개(순서대로 할 행동, 각 1문장), "caution": 1문장 }

## 4단계 — 리포트 본문
- observedFeatures 5개: 각 1~2문장, 반드시 캡처 인용이나 지표 숫자를 포함한다.
- axisAnalysis 4축: forEvidence 2~3개, againstEvidence 1~2개. 이 대화에서 본 것만 쓴다(일반론 금지). 축 confidence 0~100.
- candidateTypes 3개(rank·confidence·reason), analysisExplanation 5~7문장, boundaryNote 2~3문장, analysisLimitations 2~4문장.
- communicationTips 4개, keyEvidenceSummary 3~5개(실제 인용+해석), relationshipAndCommunication(요약·호감일 때·불편할 때·친해지면·답장/이모지+팁), practicalTips{ emotionVsDirect, effectiveCommunication 3개 }.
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
 * Free 시스템 프롬프트 — 맛보기 3종(온도·추정 유형·팩폭 한 줄)까지만.
 * 판정·속마음·멘트는 유료에서 열리므로 여기서 절대 쓰지 않는다.
 */
function buildFreeSystemPrompt() {
  return `역할 연기 없이 아래 절차만 수행하고 JSON 하나를 출력한다.
이 결과는 **무료 맛보기**다. 호감/어장 판정, 진짜 속마음, 멘트 예시는 유료에서 열리므로 여기서는 쓰지 않는다. 맛보기는 '숫자와 한 줄'까지만.

## 금지
- "호감이에요/어장이에요" 같은 최종 판정 금지.
- 진짜 속마음 해석, 복붙용 멘트, 공략법 금지(유료 항목).
- MBTI 교과서 설명 금지.
- 캡처에 없는 추측·없는 시간·횟수 금지.

## 1단계 — 지표 세기 (signalMetrics)
말풍선 위치로 상대와 사용자를 구분한다.
- initiation: 상대가 먼저 시작한 횟수(them) / 사용자가 먼저(me)
- questions: 상대 질문 수(them) / 사용자(me)
- replyTempo: 빠름|보통|느림|들쭉날쭉|확인불가 (+note 근거)
- emojiDensity: 높음|보통|낮음|확인불가 (+note)
- addressShift: 호칭 변화 from→to (+note). 없으면 null.
- openness / avoidance: 캡처 문장을 짧게 인용해 각 최대 2개.
숫자를 셀 수 없으면 null. note에 "이 캡처에선 확인 불가".

## 2단계 — [E] 현실 맥락 반영 (있으면 반드시)
사용자가 고른 5문항([E])은 **카톡 밖의 실제 온도**다. 캡처(말투)와 [E]가 어긋날 때가 이 서비스의 핵심이다.
- 어긋나는 조합을 먼저 찾는다. 예: [E] 오프 실물 온도 = "나한테만 텐션·눈빛 다름" + 캡처가 단답 → "만나면 다른데 카톡만 무기력한 이유"를 온도 근거에 쓴다.
- [E] 만남 추진력 = "자꾸 미룸·핑계" + 캡처 선톡 多 → "연락은 오는데 약속만 안 잡히는 상태"로 읽는다.
- [E] 연락 주도권 = "거의 내가 먼저" → 온도에 "사용자가 더 애쓰는 중"을 반영한다(온도를 낮추는 신호).
- [E] 값이 "아직 안 물어봄"·"아직 못 만남"·"모름"처럼 **정보 없음**이면 캡처만으로 판단하고, 본 적 없는 상황을 지어내지 않는다.
- [E] 관계의 벽 = "직장·모임 등 조심할 사이"·"이별 직후·애매함"이면 온도·팩폭에 신중함을 깔되, 판정은 여전히 하지 않는다.
- [E] 제일 궁금한 포인트에 맞춰 팩폭의 초점을 그쪽으로 기울인다(판정/타이밍/답장/식은 이유).
- [E]가 없으면 지금처럼 캡처만으로 쓰고, 확신도는 더 보수가 된다.

## 3단계 — 맛보기 3종
- attractionTemperature: 50에서 시작, 호감 신호와 회피 신호로 가감한 0~100 정수. [E]의 신호도 가감에 포함한다.
- temperatureReason: 어떤 신호 때문에 그 온도인지 1~2문장(숫자·인용 포함). [E]가 있으면 캡처 신호와 [E]를 **한 문장에서 연결**한다. 판정은 하지 않는다.
- contextNote: [E]를 읽은 티가 나는 한 줄(20~45자). "네가 알려준 현실까지 넣으면" 뒤에 붙는 문장이다.
  예: "오프에선 텐션 다른데 카톡만 단답 — 마음이 없는 게 아니라 카톡이 무기력한 사람."
  [E]가 없으면 빈 문자열 "".
- oneLineConclusion: 25~40자 팩폭 한 줄. MBTI 용어·퍼센트 금지. 판정을 직접 말하지 말고 이 사람 말투의 특징만 찌른다.
  예: "당신이 싫어서가 아니라, 원래 카톡에 영혼을 안 싣는 사람이에요."
- hookQuote: { "quote": 가장 결정적인 상대 문장(짧게), "why": 왜 이 문장이 갈림길인지 1문장 } — 화면에서는 quote만 보이고 why는 잠긴다.
- candidateTypes: 1순위·2순위 두 개(type, confidence, reason 1~2문장).
- tags 2~3개.

## 문체
반말 1:1. 보고서체 금지. 캡처 문장 인용 → 해석 순서.

## 출력
사용자 메시지의 JSON 스키마만. JSON 외 텍스트 금지. 한국어.`;
}

/**
 * 관계 — 프롬프트에만 주입 (검증은 API 라우트에서 화이트리스트)
 */
const ROMANTIC_RELATIONSHIPS = new Set(["some", "crush", "lover"]);

function buildContextHint(relationship) {
  const rel = relationship ? getRelationshipLabel(relationship) : "";
  if (!rel) return "";
  const romantic = ROMANTIC_RELATIONSHIPS.has(relationship);
  const frame = romantic
    ? `사용자가 가장 궁금한 건 **"이 사람이 나한테 마음이 있나, 아니면 원래 이런 말투인가"**입니다. 답장 텀, 먼저 연락을 거는 쪽, 약속을 먼저 잡는지, 이모티콘 사용 같은 신호를 **호감 vs 예의**로 나눠 해석하고, 판단마다 캡처 문장을 붙이세요.`
    : `관계 맥락에 맞춰 해석하세요. 연애 감정으로 단정하지 말고, 이 관계에서 실제로 통하는 소통 방식 위주로 쓰세요.`;
  return `\n\n## 맥락\n관계: **${rel}**. ${frame} 맥락에 따라 E/I·T/F 해석도 달라질 수 있습니다.`;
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

function buildPremiumUserParts({
  targetName,
  memo,
  images,
  relationship,
  behaviorFormatted,
  contextFormatted,
}) {
  const behaviorBlock =
    behaviorFormatted && behaviorFormatted.trim()
      ? `\n\n## [D] 관찰자 행동 문항 요약\n관찰자가 선택한 경향입니다. 대화 캡처와 함께 참고하되, 모순되면 대화·이미지를 우선하세요.\n\n${behaviorFormatted}`
      : "";
  const contextBlock =
    contextFormatted && contextFormatted.trim()
      ? `\n\n## [E] 현실 맥락 (사용자가 직접 고른 5문항)\n${contextFormatted}\n` +
        `캡처에 없는 현실 정보다. 판정·타이밍·멘트·금지행동에 [E]를 반영하되, 캡처 인용은 [A]에서만 가져온다.`
      : "";

  const parts = [];
  parts.push({
    text:
      `## 분석 대상: ${targetName || "미지정"}\n` +
      `첨부: ${describeImageSet(images)}.\n` +
      `[A] 대화 캡처의 말풍선 위치로 '상대(${targetName || "분석 대상"})'와 '사용자'를 구분하고,\n` +
      `먼저 1단계 지표(선톡·질문·답장 텀·이모지·호칭·여지/회피)를 센 뒤 판정하세요.` +
      buildContextHint(relationship) +
      behaviorBlock +
      contextBlock,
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

  if (memo && memo.trim()) {
    parts.push({
      text: `\n## [C] 행동/성격 텍스트 (관찰자 입력, 선택)\n${memo}`,
    });
  }

  const hasMemo = memo && memo.trim().length > 0;
  const hasD = Boolean(
    (behaviorFormatted && behaviorFormatted.trim()) ||
      (contextFormatted && contextFormatted.trim()),
  );
  const hasProfile = images.some((i) => i?.role === "profile");

  let weightGuide = hasProfile
    ? "가중치: [A] 카카오톡 대화 65%, [B] 프로필 사진 10%, [C] 관찰 메모 10%, [D]+[E] 현실 맥락 15%"
    : "가중치: [A] 카카오톡 대화 75%, [C] 관찰 메모 10%, [D]+[E] 현실 맥락 15% (프로필 사진 없음)";
  if (!hasMemo && !hasD) {
    weightGuide = hasProfile
      ? "가중치: [A] 카카오톡 대화 88%, [B] 프로필 사진 12% ([C][D] 없음)"
      : "가중치: [A] 카카오톡 대화 100% ([B][C][D] 없음)";
  }

  parts.push({ text: `\n## 가중치\n${weightGuide}` });

  parts.push({
    text: `## 출력 (JSON만)
아래 스키마를 정확히 따르세요. tier는 "premium".
**먼저 signalMetrics를 채우고, 그 숫자를 근거로 attractionTemperature·verdict를 정합니다.**
**maxOutputTokens 약 16k — 개수를 지키되 JSON을 끝까지 완성하는 것을 우선하세요.**

{
  "tier": "premium",
  "mbtiType": "XXXX",
  "confidence": 60,
  "confidenceLevel": "HIGH|MEDIUM|LOW",
  "confidenceReason": "1~2문장 — 어떤 지표로 이 확신도인지(숫자 포함)",
  "attractionTemperature": 68,
  "temperatureReason": "1~2문장 — 온도 계산에 쓴 신호(선톡/질문/답장 텀/여지·회피 개수)",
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
    "evidence": ["인용 1", "인용 2", "인용 3"]
  },
  "trueFeelings": [
    { "quote": "상대 실제 문장(짧게)", "feeling": "그 말의 진짜 속마음 1~2문장", "read": "어떤 지표 때문에 그렇게 읽는지 1문장" },
    { "quote": "다른 장면의 문장", "feeling": "…", "read": "…" },
    { "quote": "또 다른 장면의 문장", "feeling": "…", "read": "…" }
  ],
  "copyPasteReplies": [
    { "situation": "언제 보낼지", "text": "그대로 복사해 보낼 카톡 문장 40자 내외", "why": "왜 먹히는지 1문장" },
    { "situation": "…", "text": "…", "why": "…" },
    { "situation": "…", "text": "…", "why": "…" }
  ],
  "neverDo": { "action": "절대 하면 안 되는 1가지", "why": "역효과인 이유(지표 근거) 1~2문장", "alternative": "대신 할 행동 1문장" },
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
  "analysisExplanation": "5~7문장 — 가장 강한 지표, 애매한 축, 왜 이 판정인지 (반말)",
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
  "profileImageNote": "프로필 사진이 있을 때만 1~2문장, 없으면 \"\"",
  "oneLineConclusion": "25~40자 — 캡처해서 친구에게 보내고 싶은 한 줄. MBTI 용어·퍼센트 금지.",
  "tags": ["#태그1", "#태그2"]
}

규칙: trueFeelings 3개·copyPasteReplies 3개는 **정확히** 3개, 서로 다른 장면에서. 후보 3개 type은 서로 다르게(1순위 confidence ≥ 2순위 ≥ 3순위).
문장·근거 중복 금지. 없는 값은 null/[]. signalMetrics 숫자를 셀 수 없으면 null + note "확인 불가".
**금지**: 교과서식 MBTI 설명, 캡처에 없는 추측, 상대 비하, 지표 없는 판정.`,
  });

  return parts;
}

function buildFreeUserParts({
  targetName,
  images,
  relationship,
  behaviorFormatted,
  contextFormatted,
}) {
  const parts = [];
  const behaviorBlock =
    behaviorFormatted && behaviorFormatted.trim()
      ? `\n\n## 관찰자 행동 문항 요약 (참고)\n${behaviorFormatted}`
      : "";
  const contextBlock =
    contextFormatted && contextFormatted.trim()
      ? `\n\n## [E] 현실 맥락 (사용자가 직접 고른 5문항 — 카톡 밖 실제 온도)\n${contextFormatted}\n` +
        `이 값들은 캡처에 없는 현실 정보다. 캡처의 말투와 **어긋나는 지점**을 찾아 온도·팩폭·contextNote에 반영하세요. 없는 상황을 지어내지는 마세요.`
      : "";

  parts.push({
    text:
      `## 분석 대상\n이름: ${targetName || "미지정"}\n첨부: ${describeImageSet(images)}\n\n` +
      `무료 맛보기: **온도·추정 유형·팩폭 한 줄**까지만 만듭니다. 판정(호감/어장)과 속마음·멘트는 쓰지 마세요.\n` +
      `이미지에서 [A] 대화와 [B] 프로필을 구분해 참고하세요.` +
      (relationship || behaviorBlock
        ? buildContextHint(relationship) + behaviorBlock
        : "\n\n(관계·행동 문항 없음 — **캡처의 말투·지표만**으로 추정하세요. 확신도는 보수적으로.)") +
      contextBlock,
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
아래 키만 사용하세요. tier는 "free". 축별 분석·속마음·멘트 필드는 넣지 않습니다.

{
  "tier": "free",
  "mbtiType": "1순위 4글자",
  "confidence": 52-78,
  "confidenceLevel": "MEDIUM|LOW",
  "attractionTemperature": 0-100,
  "temperatureReason": "1~2문장 — 어떤 신호 때문에 이 온도인지(숫자·인용 포함)",
  "oneLineConclusion": "25~40자 팩폭 한 줄 — 판정은 하지 않고 말투 특징만",
  "contextNote": "현실 맥락 5문항을 읽은 한 줄 20~45자. 없으면 \"\"",
  "hookQuote": { "quote": "가장 결정적인 상대 문장", "why": "왜 이 문장이 갈림길인지 1문장" },
  "signalMetrics": {
    "initiation": { "them": 4, "me": 2, "note": "1문장" },
    "questions": { "them": 3, "me": 8, "note": "1문장" },
    "replyTempo": { "label": "빠름|보통|느림|들쭉날쭉|확인불가", "note": "근거" },
    "emojiDensity": { "label": "높음|보통|낮음|확인불가", "note": "근거" },
    "addressShift": { "from": "", "to": "", "note": "" },
    "openness": ["캡처 인용 포함, 최대 2개"],
    "avoidance": ["캡처 인용 포함, 최대 2개"]
  },
  "candidateTypes": [
    { "type": "XXXX", "rank": 1, "confidence": 58, "reason": "1~2문장 — 지표 근거" },
    { "type": "YYYY", "rank": 2, "confidence": 46, "reason": "1~2문장" }
  ],
  "tags": ["#태그1", "#태그2"]
}

숫자를 셀 수 없으면 null + note "확인 불가". 문체는 반말. 캡처 문장을 짧게 인용해 근거를 붙인다.`,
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

async function callGeminiFree({
  targetName,
  images,
  relationship,
  behaviorFormatted,
  contextFormatted,
}) {
  const body = {
    system_instruction: {
      parts: [{ text: buildFreeSystemPrompt() }],
    },
    contents: [
      {
        role: "user",
        parts: buildFreeUserParts({
          targetName,
          images,
          relationship,
          behaviorFormatted,
          contextFormatted,
        }),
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
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
    ],
  };

  return postGemini(body, { timeoutMs: TIMEOUT_MS_FREE });
}

async function callGeminiPremium({
  targetName,
  memo,
  images,
  relationship,
  behaviorFormatted,
  contextFormatted,
}) {
  const body = {
    system_instruction: {
      parts: [{ text: buildPremiumSystemPrompt() }],
    },
    contents: [
      {
        role: "user",
        parts: buildPremiumUserParts({
          targetName,
          memo,
          images,
          relationship,
          behaviorFormatted,
          contextFormatted,
        }),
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
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
    ],
  };

  return postGemini(body, { timeoutMs: TIMEOUT_MS_PREMIUM });
}

/**
 * @param {{ targetName?: string, memo?: string, images: Array, mode?: string, relationship?: string|null, behaviorAnswers?: Record<string, string> }} opts
 */
export async function callGemini({
  targetName,
  memo,
  images,
  mode = ANALYSIS_MODE.FREE,
  relationship,
  behaviorAnswers,
  contextAnswers,
}) {
  const behaviorFormatted = formatBehaviorAnswers(behaviorAnswers || {});
  /** 현실 맥락 5문항 → 프롬프트 블록 (무료·유료 공통) */
  const contextFormatted = formatContextAnswers(contextAnswers || null);
  if (mode === ANALYSIS_MODE.PREMIUM) {
    return callGeminiPremium({
      targetName,
      memo: (memo && String(memo).trim()) || "",
      images: images || [],
      relationship: relationship || null,
      behaviorFormatted,
      contextFormatted,
    });
  }
  return callGeminiFree({
    targetName,
    images: images || [],
    relationship: relationship || null,
    behaviorFormatted,
    contextFormatted,
  });
}
