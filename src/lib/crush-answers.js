import {
  CRUSH_RELATION_TYPES,
  CRUSH_KNOWN_PERIODS,
  CRUSH_CLOSENESS_LEVELS,
  CRUSH_MBTI_TYPES,
  CRUSH_MBTI_UNKNOWN,
  CRUSH_QUESTION_MAP,
  CRUSH_ANSWER_IDS,
  CRUSH_STORY_MIN_LEN,
  CRUSH_STORY_MAX_LEN,
  CRUSH_RECENT_ISSUES_MAX_LEN,
  CRUSH_RELATIONSHIP_GOAL_MAP,
  CRUSH_RELATIONSHIP_GOAL_DEFAULT,
} from "@/constants/crush-scan";

const RELATION_VALUES = new Set(CRUSH_RELATION_TYPES.map((r) => r.value));
const PERIOD_VALUES = new Set(CRUSH_KNOWN_PERIODS.map((r) => r.value));
const CLOSENESS_VALUES = new Set(CRUSH_CLOSENESS_LEVELS.map((r) => r.value));
const MBTI_VALUES = new Set(CRUSH_MBTI_TYPES);

function oneLine(v, max) {
  if (typeof v !== "string") return "";
  return v.replace(/\s+/g, " ").trim().slice(0, max);
}

/** 1~3줄 유지 — 줄마다 공백만 정리하고 줄바꿈은 살린다 */
function fewLines(v, maxLines, max) {
  if (typeof v !== "string") return "";
  return v
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, maxLines)
    .join("\n")
    .slice(0, max);
}

/**
 * [A] 기본 배경 & MBTI 검증.
 * 필수: 만난 경로 · 알고 지낸 기간 · 현재 친밀도 · 내 MBTI
 * 선택: 상대 MBTI(모르면 "unknown")
 * @param {unknown} raw
 * @returns {{ relationType: string, relationTypeOther: string, knownPeriod: string, closeness: string, myMbti: string, targetMbti: string } | null}
 */
export function sanitizeCrushBackground(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  const relationType = typeof raw.relationType === "string" ? raw.relationType : "";
  if (!RELATION_VALUES.has(relationType)) return null;

  const relationTypeOther =
    relationType === "other" ? oneLine(raw.relationTypeOther, 20) : "";
  if (relationType === "other" && relationTypeOther.length < 1) return null;

  const knownPeriod = typeof raw.knownPeriod === "string" ? raw.knownPeriod : "";
  if (!PERIOD_VALUES.has(knownPeriod)) return null;

  const closeness = typeof raw.closeness === "string" ? raw.closeness : "";
  if (!CLOSENESS_VALUES.has(closeness)) return null;

  const myMbti = String(raw.myMbti || "").trim().toUpperCase();
  if (!MBTI_VALUES.has(myMbti)) return null;

  const rawTarget = String(raw.targetMbti || CRUSH_MBTI_UNKNOWN).trim().toUpperCase();
  const targetMbti = MBTI_VALUES.has(rawTarget) ? rawTarget : CRUSH_MBTI_UNKNOWN;

  return {
    relationType,
    relationTypeOther,
    knownPeriod,
    closeness,
    myMbti,
    targetMbti,
  };
}

/**
 * [B] 행동 8문항 검증 — 8개 모두 유효한 보기여야 통과.
 * @param {unknown} raw
 * @returns {Record<string, string> | null}
 */
export function sanitizeCrushAnswers(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {};
  for (const id of CRUSH_ANSWER_IDS) {
    const q = CRUSH_QUESTION_MAP[id];
    const v = raw[id];
    if (typeof v !== "string") return null;
    if (!q.options.some((o) => o.value === v)) return null;
    out[id] = v;
  }
  return out;
}

/**
 * [C-1] 필수 주관식 — 1~3줄, 최소 5자.
 * @returns {{ text: string, error?: string }}
 */
export function sanitizeCrushStory(raw) {
  const text = typeof raw === "string" ? raw.trim() : "";
  const dense = text.replace(/\s+/g, " ");
  if (dense.length < CRUSH_STORY_MIN_LEN) {
    return { text: dense.slice(0, CRUSH_STORY_MAX_LEN), error: "STORY_TOO_SHORT" };
  }
  return { text: dense.slice(0, CRUSH_STORY_MAX_LEN) };
}

/**
 * [C-2] 선택 주관식 — 둘 사이 큰 이슈·최근 이슈 & 현재 관계 상태.
 * 여러 줄을 허용한다(예: 최근 다툰 일 / 연락이 줄어든 계기 / 지금 관계 단계).
 */
export function sanitizeCrushExtra(raw) {
  return fewLines(raw, 4, CRUSH_RECENT_ISSUES_MAX_LEN);
}

/**
 * [D] 원하는 관계 방향 — 4지선다 중 하나. 비어 있거나 잘못된 값이면 기본값('date' 사귀고 싶어)으로.
 * 선택 항목이 없어도 분석은 막지 않는다.
 */
export function sanitizeCrushRelationshipGoal(raw) {
  const v = typeof raw === "string" ? raw.trim() : "";
  return CRUSH_RELATIONSHIP_GOAL_MAP[v] ? v : CRUSH_RELATIONSHIP_GOAL_DEFAULT;
}

/** 화면 표시용: 주관식 1~3줄 유지(줄바꿈 보존) */
export function normalizeCrushStoryForDisplay(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join("\n")
    .slice(0, CRUSH_STORY_MAX_LEN);
}
