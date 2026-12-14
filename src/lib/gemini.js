import { readFileSync } from "fs";
import { join } from "path";
import { COMPACT_SKILL_PROMPT } from "@/lib/prompts/skill-compact";
import { ANALYSIS_MODE } from "./analysis-tier";
import { getRelationshipLabel } from "@/constants/mbti-data";
import { formatBehaviorAnswers } from "@/lib/format-behavior-answers";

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

/** Premium: 요약 스킬 문서 + 근거 중심 추론 (가이드 3단계) */
function buildPremiumSystemPrompt() {
  const skill = getCompactSkillPrompt();
  return `당신은 카카오톡 대화 캡처·프로필·관찰 메모로 상대의 MBTI와 속마음 신호를 읽어 주는 분석가입니다.

사용자는 대부분 썸·짝사랑 중이고, 알고 싶은 건 사실상 하나입니다. "이 사람이 나한테 마음이 있는 건가, 아니면 원래 이런 말투인가."

## 판단 기준 (요약)
${skill}

## 분석 순서 (반드시 이 순서를 따를 것)
1. 대상 인물의 말풍선과 입력 데이터를 식별한다.
2. 관찰 가능한 언어·행동 신호를 최소 6개 추출한다(observedFeatures와 연결).
3. 제공된 맥락(관계, 행동 관찰 문항 요약, 메모)을 판별하고 분석에 반영한다.
4. E/I, S/N, T/F, J/P 각 축에 대해 찬성·반대 근거를 함께 기술한다.
5. 가장 유력한 MBTI 후보를 3개(rank 1~3) 제시한다(단일 확정 문구는 쓰지 않는다). 각 후보에 **confidence**(0~100)를 넣는다.
6. **analysisExplanation**은 **5~8문장**: 순위 선정 이유, 가장 강한 신호, 애매한 축, 맥락(관계·문항) 반영을 **구체적으로** 서술한다.
7. **boundaryNote**·**analysisLimitations**는 각각 **2~4문장** 수준으로, 오판·데이터 한계·경계형(애매한 축)을 명확히 적는다.
8. **출력 토큰 한도 내에서 JSON을 반드시 완성**할 것. 나열은 스키마 상한을 넘기지 말 것.

## 문체 — 이 리포트의 절반은 '말투'다
- **보고서체 금지.** "~성향이 관찰됩니다 / ~로 추정됩니다" 대신, 친구가 옆에서 짚어주듯 **반말 1:1**로 쓴다.
  예: "당신이 싫어서가 아니라, 원래 카톡에 영혼을 안 싣는 타입이에요."
- **캡처 속 실제 문장을 짧게 인용한 뒤 해석**을 붙인다. 예: "답장이 10분 뒤 'ㅇㅋ' 두 글자였죠. 성의 없어 보여도 이 사람 기준에선 '할 말 다 한 대화'예요."
- 모든 해석은 **'호감 vs 예의'** 틀로 연결한다. 반대 신호도 함께 준다. 예: "반대로 먼저 약속 날짜를 꺼냈다면, 이 유형에겐 꽤 큰 관심 표현이에요."
- 상대를 깎아내리거나 사용자를 탓하지 않는다. "관심 없음"처럼 단정하지 말고, **관찰된 사실과 가능한 해석**을 나란히 둔다.
- **근거 없는 위로·일반론 금지.** 근거가 먼저, 해석이 다음. 캡처로 알 수 없는 건 "이 캡처만으론 알 수 없어요"라고 말한다.
- 문장은 짧게 끊고, 이모지·감탄부호는 최소로. 광고 문구처럼 과장하지 않는다.

## 핵심 규칙
- 한 가지 MBTI만 확정하지 말고 후보 2~3개를 제시한다.
- 각 축 근거는 **대화·이미지에서 관찰된 사실**(말투, 이모지, 응답 패턴, 주제 전환 등)을 **항목당 1~2문장**으로 구체화한다. 추상적 형용사만 쓰지 말 것.
- **axisAnalysis.forEvidence / againstEvidence**: forEvidence는 **축마다 3개** 목표(서로 다른 신호). 자료가 빈약할 때만 2개. againstEvidence는 **축마다 1~2개**(반대 해석 가능한 신호). 배열 항목 **중복·복붙 금지**.
- 프로필 이미지는 보조 신호로만 쓴다.
- 관찰자 메모가 인상 평가 위주면 가중치를 낮춘다고 boundaryNote에 적는다.
- 업무 맥락에서는 T/F·J/P 판단에 특히 유의한다.

## 출력
사용자 메시지의 JSON 스키마에만 맞춘다. JSON만. 한국어. 빈 값은 null 또는 []. 개인정보는 가명·최소 인용. **스키마에 적힌 개수·길이 안에서 구체적으로 쓰되, JSON이 끝까지 완성되도록 우선한다.**`;
}

/** Free: 긴 스킬 문서 없음 — 근거·후보 중심 짧은 JSON (서버에서 레거시 필드 보강) */
function buildFreeSystemPrompt() {
  return `카카오톡 캡처로 상대의 MBTI와 속마음 신호를 빠르게 훑는 분석 에이전트입니다. 사용자는 대부분 썸·짝사랑 중이고, 궁금한 건 "이 사람이 나를 좋아하는 건지, 원래 이런 말투인지"입니다.

## 분석 순서
1. 말풍선·프로필 식별 → 2. 관찰 신호 6개 이상(구체 행동·말투) → 3. (제공된 경우에만) 관계·행동 문항 요약을 보조 맥락으로 반영
4. 4축 각각 찬성·반대 근거(구체 서술) → 5. 후보 MBTI 3개(순위별 confidence 포함) → 6. analysisExplanation(5~8문장) → 7. boundaryNote·한계·오판 요인을 충분히

## 문체
- 보고서체 금지. 친구가 옆에서 짚어주듯 **반말 1:1**로 쓴다.
- 캡처의 실제 문장을 짧게 인용하고, 그게 **호감인지 예의인지**를 한 줄로 해석한다.
- 단정·과장·근거 없는 위로 금지. 모르면 "이 캡처만으론 알 수 없어요"라고 쓴다.

## 규칙
- 단일 유형 확정 금지. 후보 3개(candidateTypes rank 1~3, 각각 confidence 0~100).
- 각 축에 forEvidence·againstEvidence를 함께 적는다. **forEvidence는 축마다 3~4개 목표**(서로 다른 근거, 항목당 1~2문장으로 **캡처에서 본 구체 행동**을 적는다). **againstEvidence는 2개** 목표(반대 신호). 같은 축 배열 안 문장 반복 금지.
- indicators·프리미엄 전용 필드(관계 장문 등)는 넣지 않는다.
- confidence는 축 근거를 반영해 **52~78** 정도, confidenceLevel은 MEDIUM|LOW 우선.

## 출력
사용자 메시지의 JSON 스키마만 따른다. JSON만. 한국어.`;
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

function buildPremiumUserParts({
  targetName,
  memo,
  images,
  relationship,
  behaviorFormatted,
}) {
  const behaviorBlock =
    behaviorFormatted && behaviorFormatted.trim()
      ? `\n\n## [D] 관찰자 행동 문항 요약\n관찰자가 선택한 경향입니다. 대화 캡처와 함께 참고하되, 모순되면 대화·이미지를 우선하세요.\n\n${behaviorFormatted}`
      : "";

  const parts = [];
  parts.push({
    text:
      `## 분석 대상: ${targetName || "미지정"}\n` +
      `이미지에서 [A] 대화·[B] 프로필을 구분해 이 사람의 MBTI를 분석하세요.` +
      buildContextHint(relationship) +
      behaviorBlock,
  });

  for (const img of images) {
    parts.push({
      inlineData: {
        mimeType: img.mimeType || "image/jpeg",
        data: img.base64Data,
      },
    });
  }

  if (memo && memo.trim()) {
    parts.push({
      text: `\n## [C] 행동/성격 텍스트 (관찰자 입력, 선택)\n${memo}`,
    });
  }

  const hasImages = images.length > 0;
  const hasMemo = memo && memo.trim().length > 0;
  const hasD = Boolean(behaviorFormatted && behaviorFormatted.trim());
  let weightGuide = "";
  if (hasImages && hasMemo && hasD) {
    weightGuide =
      "가중치: [A] 카카오톡 대화 42%, [B] 프로필 사진 13%, [C] 행동/성격 텍스트 30%, [D] 행동 문항 요약 15%";
  } else if (hasImages && hasMemo && !hasD) {
    weightGuide =
      "가중치: [A] 카카오톡 대화 50%, [B] 프로필 사진 15%, [C] 행동/성격 텍스트 35%";
  } else if (hasImages && !hasMemo && hasD) {
    weightGuide =
      "가중치: [A] 카카오톡 대화 58%, [B] 프로필 사진 22%, [D] 행동 문항 요약 20% ([C] 없음)";
  } else if (hasImages && !hasMemo && !hasD) {
    weightGuide =
      "가중치: [A] 카카오톡 대화 65%, [B] 프로필 사진 35% ([C][D] 없음)";
  } else if (!hasImages && hasMemo) {
    weightGuide =
      "가중치: [C] 행동/성격 텍스트 100% (단, 신뢰도 LOW로 고정)";
  }
  if (!weightGuide) {
    weightGuide =
      "가중치: 이미지·텍스트·행동 문항 요약을 균형 있게 참고하세요.";
  }

  parts.push({ text: `\n## 가중치\n${weightGuide}` });

  parts.push({
    text: `## 출력 (JSON만)
아래 스키마를 정확히 따르세요. tier는 "premium".
루트에 mbtiType(= candidateTypes rank1 type과 동일 4글자), confidence(숫자), confidenceLevel(HIGH|MEDIUM|LOW), confidenceReason(한 줄)을 반드시 포함하세요.
**maxOutputTokens 약 16k — 아래 개수·길이를 지키되, 우선 JSON을 끝까지 완성할 것.**

{
  "tier": "premium",
  "mbtiType": "XXXX",
  "confidence": 60,
  "confidenceLevel": "MEDIUM",
  "confidenceReason": "1~2문장(숫자 근거 요약)",
  "observedFeatures": ["6~7개, 각 1~2문장 — 대화에서 관찰된 구체 행동·말투"],
  "axisAnalysis": {
    "EI": { "result": "E|I", "confidence": 0-100, "forEvidence": ["근거1 1~2문장", "근거2 …", "근거3 …"], "againstEvidence": ["반대1", "반대2(선택)"] },
    "SN": { "result": "S|N", "confidence": 0-100, "forEvidence": ["…", "…", "…"], "againstEvidence": ["…", "…"] },
    "TF": { "result": "T|F", "confidence": 0-100, "forEvidence": ["…", "…", "…"], "againstEvidence": ["…", "…"] },
    "JP": { "result": "J|P", "confidence": 0-100, "forEvidence": ["…", "…", "…"], "againstEvidence": ["…", "…"] }
  },
  "candidateTypes": [
    { "type": "XXXX", "rank": 1, "confidence": 60, "reason": "2~3문장 — 핵심 신호와 맥락" },
    { "type": "YYYY", "rank": 2, "confidence": 48, "reason": "2~3문장" },
    { "type": "ZZZZ", "rank": 3, "confidence": 38, "reason": "2~3문장" }
  ],
  "analysisExplanation": "5~8문장 — 순위 이유·가장 강한 신호·애매한 축·한계 (반말, 친구가 짚어주듯)",
  "boundaryNote": "2~4문장 — 경계형·맥락 주의점",
  "analysisLimitations": "3~5문장 — 데이터·오판 요인",
  "communicationTips": ["4~5개 — 실제 카톡에 바로 쓸 말투·타이밍 팁(가능하면 예시 문장 포함)"],
  "profileImageNote": "1~2문장 또는 빈 문자열",
  "oneLineConclusion": "25~40자 한 문장 — 사용자가 캡처해서 친구에게 그대로 보내고 싶어질 만큼 찰진 한 줄. 상황을 콕 집고, MBTI 용어·퍼센트는 쓰지 않는다. 예: '당신이 싫어서가 아니라, 원래 카톡에 영혼을 안 싣는 사람이에요.'",
  "keyEvidenceSummary": [{ "snippet": "실제 대화 문장 인용 + 상황 1~2문장", "axis": "EI", "insight": "해석 1~2문장" }],
  "practicalTips": {
    "emotionVsDirect": "3~4문장",
    "effectiveCommunication": ["3~4개 — 그대로 보낼 수 있는 예시 문장 포함"],
    "whenHurt": ["3~4개, 각 1~2문장"],
    "conflictAvoid": ["3~4개, 각 1~2문장"],
    "scheduling": ["3~4개, 각 1~2문장"]
  },
  "relationshipAndCommunication": {
    "summary": "4~6문장",
    "whenInterested": "2~3문장 — 호감 있을 때 보이는 구체 신호(먼저 약속, 답장 텀, 질문 등)",
    "whenUncomfortable": "2~3문장 — 선을 긋거나 식었을 때의 신호",
    "whenClose": "2~3문장",
    "inConflict": "2~3문장",
    "replyAndEmoji": "2~3문장 — 답장 속도·길이·이모티콘 습관",
    "contactPreference": "2~3문장",
    "tips": ["5~6개, 각 1~2문장"]
  },
  "workAndRoutine": {
    "summary": "4~5문장",
    "tips": ["5~7개, 각 1~2문장"]
  },
  "cautionAndMisread": { "points": ["4~5개, 각 1~2문장"] },
  "quotedInsights": [],
  "tags": ["#태그1", "#태그2"]
}

축 confidence는 해당 축 판단 강도(0~100). 후보 3개 type은 서로 다르게. 1순위 confidence ≥ 2순위 ≥ 3순위. 빈 값 null/[].

**중요**: forEvidence **축당 3개** 목표(부족하면 2개). againstEvidence **축당 1~2개**. keyEvidenceSummary **최대 5개**. quotedInsights는 비우거나 최대 3개(각 1~2문장). **문장·근거 중복 금지.**
**문체**: 보고서체 금지 — 친구가 옆에서 짚어주듯 반말. 캡처 문장 인용 → 해석 → '호감 vs 예의' 판단 순서로. 과장·단정 금지. tags는 2~4개(공유 카드에 그대로 노출되는 짧은 성격 태그).`,
  });

  return parts;
}

function buildFreeUserParts({
  targetName,
  images,
  relationship,
  behaviorFormatted,
}) {
  const parts = [];
  const behaviorBlock =
    behaviorFormatted && behaviorFormatted.trim()
      ? `\n\n## 관찰자 행동 문항 요약 (참고)\n${behaviorFormatted}`
      : "";

  parts.push({
    text:
      `## 분석 대상\n이름: ${targetName || "미지정"}\n\n` +
      `무료 빠른 추정: 캡처 이미지로 MBTI 방향과 짧은 요약만 제공합니다.\n\n` +
      `이미지에서 대화와 프로필을 구분해 참고하세요.` +
      (relationship || behaviorBlock
        ? buildContextHint(relationship) + behaviorBlock
        : "\n\n(관계·행동 문항 없음 — **캡처 텍스트·말투만**으로 추정하세요. 신뢰도는 보수적으로 잡고 한계를 분명히 적으세요.)"),
  });

  for (const img of images) {
    parts.push({
      inlineData: {
        mimeType: img.mimeType || "image/jpeg",
        data: img.base64Data,
      },
    });
  }

  parts.push({
    text: `\n## 출력 (JSON만)
아래 키를 사용하세요. tier는 "free". 루트 mbtiType·confidence·confidenceLevel은 candidateTypes·axisAnalysis와 일치하게 쓰세요.
**axisAnalysis** 각 축: forEvidence **3~4개**(캡처에서 본 구체 행동·말투, 항목당 1~2문장), againstEvidence **2개** 목표. 항목 간 문장 중복 금지.

{
  "tier": "free",
  "mbtiType": "1순위 4글자",
  "confidence": 52-78,
  "confidenceLevel": "MEDIUM|LOW",
  "observedFeatures": ["관찰 신호 6개 이상, 각 1~2문장"],
  "axisAnalysis": {
    "EI": { "result": "E|I", "confidence": 0-100, "forEvidence": ["근거1", "근거2", "근거3", "근거4(선택)"], "againstEvidence": ["반대1", "반대2"] },
    "SN": { "result": "S|N", "confidence": 0-100, "forEvidence": ["…", "…", "…", "…"], "againstEvidence": ["…", "…"] },
    "TF": { "result": "T|F", "confidence": 0-100, "forEvidence": ["…", "…", "…", "…"], "againstEvidence": ["…", "…"] },
    "JP": { "result": "J|P", "confidence": 0-100, "forEvidence": ["…", "…", "…", "…"], "againstEvidence": ["…", "…"] }
  },
  "candidateTypes": [
    { "type": "XXXX", "rank": 1, "confidence": 58, "reason": "2~3문장 — 핵심 근거" },
    { "type": "YYYY", "rank": 2, "confidence": 46, "reason": "2~3문장" },
    { "type": "ZZZZ", "rank": 3, "confidence": 36, "reason": "2~3문장" }
  ],
  "analysisExplanation": "5~8문장 — 순위 이유, 가장 강한 신호, 애매한 축, 한계 (쉬운 반말로)",
  "boundaryNote": "2~4문장 — 경계형·맥락",
  "analysisLimitations": "3~5문장 — 데이터·오판 요인",
  "communicationTips": ["4~5개 — 실제 카톡에 바로 쓸 팁(예시 문장 포함)"],
  "profileImageNote": "프로필 보조 신호 1~2문장 또는 빈 문자열",
  "tags": ["#태그1", "#태그2"]
}

**문체**: 보고서체 금지 — 친구가 짚어주듯 반말. 캡처 문장을 짧게 인용하고 '호감 vs 예의'로 해석. 단정·과장 금지.`,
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
}) {
  const behaviorFormatted = formatBehaviorAnswers(behaviorAnswers || {});
  if (mode === ANALYSIS_MODE.PREMIUM) {
    return callGeminiPremium({
      targetName,
      memo: (memo && String(memo).trim()) || "",
      images: images || [],
      relationship: relationship || null,
      behaviorFormatted,
    });
  }
  return callGeminiFree({
    targetName,
    images: images || [],
    relationship: relationship || null,
    behaviorFormatted,
  });
}
