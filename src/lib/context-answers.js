import {
  CONTEXT_QUESTION_IDS,
  CONTEXT_QUESTION_MAP,
} from "@/constants/context-questions";

/**
 * 현실 맥락 5문항 응답 검증 — 5개 모두 유효한 값이어야 통과.
 * @param {unknown} raw
 * @returns {Record<string, string> | null}
 */
export function sanitizeContextAnswers(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {};
  for (const id of CONTEXT_QUESTION_IDS) {
    const q = CONTEXT_QUESTION_MAP[id];
    const v = raw[id];
    if (typeof v !== "string") return null;
    const opt = q.options.find((o) => o.value === v);
    if (!opt) return null;
    out[id] = v;
  }
  return out;
}

/**
 * 5문항 응답을 Gemini 프롬프트용 한국어 블록으로 변환.
 * 값 + 해석 힌트를 함께 넣어, 모델이 '현실 맥락'을 실제로 반영하게 한다.
 * @param {Record<string, string> | null | undefined} answers
 */
export function formatContextAnswers(answers) {
  const safe = sanitizeContextAnswers(answers);
  if (!safe) return "";
  return CONTEXT_QUESTION_IDS.map((id) => {
    const q = CONTEXT_QUESTION_MAP[id];
    const opt = q.options.find((o) => o.value === safe[id]);
    if (!opt) return null;
    return `- ${q.label} (${q.question}) → ${opt.label} · ${opt.hint}`;
  })
    .filter(Boolean)
    .join("\n");
}

/** 화면에 보여줄 요약 라벨 배열 (예: ["먼저 잡음", "무난·친절", ...]) */
export function contextAnswerLabels(answers) {
  const safe = sanitizeContextAnswers(answers);
  if (!safe) return [];
  return CONTEXT_QUESTION_IDS.map((id) => {
    const q = CONTEXT_QUESTION_MAP[id];
    return q.options.find((o) => o.value === safe[id])?.label || "";
  }).filter(Boolean);
}
