/**
 * 코드 룰북 결과를 AI 결과에 합치는 후처리(서버 전용).
 * - 온도 상한선을 **실제로** 클램핑한다(설계서 §4-4).
 * - 무료 결과에서는 유료 4종 필드를 제거한다(스키마 단계 잠금).
 * - 코드 선계산 요약(codeSummary)을 결과에 남겨 화면·검증이 같은 값을 보게 한다.
 */
import { ANALYSIS_MODE, normalizeAnalysisMode } from "@/lib/analysis-tier";
import { clampFinalTemperature } from "@/lib/crush-rulebook";

/** 유료에서만 열리는 필드 — 무료 응답에는 절대 남기지 않는다 */
export const PREMIUM_ONLY_FIELDS = [
  "verdict",
  "trueFeelings",
  "situationDeepDive",
  "copyPasteReplies",
  "replyToneNote",
  "neverDo",
  "neverDoList",
  "timingPlan",
  /** 유료 4섹션(신규) */
  "contradictionReveal",
  "tasteAndLandmines",
  "actionGuide",
  "reportMeta",
];

/**
 * @param {Record<string, any>} result
 * @param {ReturnType<import("@/lib/crush-rulebook").evaluateCrushSignals>} evaluation
 * @param {{ mode?: string }} [opts]
 */
export function applyCrushRollup(result, evaluation, opts = {}) {
  if (!result || typeof result !== "object" || !evaluation?.publicSummary) {
    return result;
  }
  const mode = normalizeAnalysisMode(opts.mode ?? result.analysisMode);

  const clampInfo = clampFinalTemperature(
    result.attractionTemperature,
    evaluation.publicSummary,
  );

  const next = { ...result, attractionTemperature: clampInfo.value };

  if (clampInfo.capped) {
    const note = `[룰 상한 ${clampInfo.cap}°C 적용]`;
    const reason =
      typeof next.temperatureReason === "string" ? next.temperatureReason.trim() : "";
    next.temperatureReason = reason ? `${note} ${reason}` : note;
  }

  next.temperatureCap = {
    value: clampInfo.cap,
    requested: clampInfo.requested,
    applied: clampInfo.capped,
  };

  /** free: 코드가 만든 '그 상황 한 줄'로 비어 있는 후킹을 채운다 */
  if (mode === ANALYSIS_MODE.FREE) {
    const fallback = evaluation.freeTeaseFallback || {};
    const tease =
      next.situationTease && typeof next.situationTease === "object"
        ? next.situationTease
        : {};
    next.situationTease = {
      moment: String(tease.moment || fallback.moment || "").slice(0, 120),
      line: String(tease.line || fallback.line || "").slice(0, 300),
    };
  }

  next.codeSummary = {
    ...evaluation.publicSummary,
    storyMoment: evaluation.storyMoment,
  };

  return next;
}

/**
 * 무료 응답에서 유료 항목 제거(방어적 2차 확인 — 프롬프트가 비워도 스키마에서 막는다).
 * @template T
 * @param {T} result
 * @returns {T}
 */
export function stripPremiumOnlyFields(result) {
  if (!result || typeof result !== "object") return result;
  const out = { ...result };
  for (const k of PREMIUM_ONLY_FIELDS) {
    delete out[k];
  }
  return out;
}
