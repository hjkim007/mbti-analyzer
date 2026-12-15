/**
 * Free(무료 맛보기) / Premium(정밀 리포트) 티어 상수 및 서버 검증
 * — 클라이언트·API 라우트에서 공통 사용
 *
 * 비용: Free는 Gemini를 **짧은 출력 전용 스키마**로만 호출(풀 리포트 미생성).
 * Premium은 별도 풍부 스키마로 호출한다.
 *
 * 이미지 정책(설계서 v2 [D]):
 * - 무료: 대화 캡처 1~3장 (+ 프로필 1장 선택) = 최대 4장
 * - 유료: 대화 캡처 최대 8장 (+ 프로필 1장 선택) = 최대 9장
 */

/** 디바이스당 무료 분석 횟수 */
export const FREE_LIMIT = 3;

/** 대화 캡처 상한 (무료 / 유료) */
export const MAX_IMAGES_FREE = 3;
export const MAX_IMAGES_PREMIUM = 8;

/** 상대 프로필 사진은 무료·유료 모두 1장까지 */
export const MAX_PROFILE_IMAGES = 1;

/** 실제 Gemini로 전송하는 상한(대화 캡처 + 프로필) */
export const MAX_IMAGES_SENT_FREE = MAX_IMAGES_FREE + MAX_PROFILE_IMAGES; // 4
export const MAX_IMAGES_SENT_PREMIUM = MAX_IMAGES_PREMIUM + MAX_PROFILE_IMAGES; // 9

/** 티어별 대화 캡처 상한 */
export function chatImageCap(mode) {
  return normalizeAnalysisMode(mode) === ANALYSIS_MODE.PREMIUM
    ? MAX_IMAGES_PREMIUM
    : MAX_IMAGES_FREE;
}

/** 티어별 전체(대화+프로필) 상한 */
export function totalImageCap(mode) {
  return chatImageCap(mode) + MAX_PROFILE_IMAGES;
}

export const ANALYSIS_MODE = {
  FREE: "free",
  PREMIUM: "premium",
};

/** API·DB 레거시 값(simple/deep)을 free/premium으로 통일 */
export function normalizeAnalysisMode(raw) {
  if (raw === ANALYSIS_MODE.PREMIUM || raw === "deep") {
    return ANALYSIS_MODE.PREMIUM;
  }
  if (raw === ANALYSIS_MODE.FREE || raw === "simple") {
    return ANALYSIS_MODE.FREE;
  }
  return ANALYSIS_MODE.FREE;
}

/**
 * @param {{ mode: string, images: unknown[], memo?: string }} p
 * @returns {{ ok: true } | { ok: false, status: number, error: string, message: string, freeCount?: { used: number, remaining: number } }}
 */
export function validateAnalysisRequest({ mode, images }) {
  const list = Array.isArray(images) ? images : [];
  const m = normalizeAnalysisMode(mode);
  const chatCap = chatImageCap(m);

  const chat = list.filter((i) => i?.role !== "profile");
  const profile = list.filter((i) => i?.role === "profile");

  if (chat.length < 1) {
    return {
      ok: false,
      status: 400,
      error: "INVALID_INPUT",
      message: "카톡 대화 캡처가 1장 이상 필요해요",
    };
  }
  if (chat.length > chatCap) {
    return {
      ok: false,
      status: 400,
      error: "INVALID_INPUT",
      message:
        m === ANALYSIS_MODE.PREMIUM
          ? `대화 캡처는 최대 ${chatCap}장까지예요`
          : `무료는 대화 캡처 ${MAX_IMAGES_FREE}장까지예요 (더 보려면 정밀 리포트)`,
    };
  }
  if (profile.length > MAX_PROFILE_IMAGES) {
    return {
      ok: false,
      status: 400,
      error: "INVALID_INPUT",
      message: "프로필 사진은 1장까지예요",
    };
  }
  if (list.length > chatCap + MAX_PROFILE_IMAGES) {
    return {
      ok: false,
      status: 400,
      error: "INVALID_INPUT",
      message: `이미지는 최대 ${chatCap + MAX_PROFILE_IMAGES}장(대화 ${chatCap} + 프로필 1)까지예요`,
    };
  }

  return { ok: true };
}

/**
 * 결제가 필요한지 (서버 기준)
 * - Premium: 항상 결제 후 분석
 * - Free: 무료 횟수(FREE_LIMIT) 이상이면 더 이상 무료 호출 불가
 */
export function requiresPayment(mode, countBeforeThisRequest) {
  const m = normalizeAnalysisMode(mode);
  if (m === ANALYSIS_MODE.PREMIUM) return true;
  return countBeforeThisRequest >= FREE_LIMIT;
}
