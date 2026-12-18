import { NextResponse } from "next/server";
import { callGemini } from "@/lib/gemini";
import {
  getAnalysisCount,
  incrementAnalysisCount,
  saveAnalysis,
  FREE_LIMIT,
} from "@/lib/analysis-count";
import { getMbtiMeta } from "@/constants/mbti-data";
import {
  ANALYSIS_MODE,
  MAX_IMAGES_SENT_FREE,
  MAX_IMAGES_SENT_PREMIUM,
  normalizeAnalysisMode,
  validateAnalysisRequest,
  requiresPayment,
} from "@/lib/analysis-tier";
import { selectImagesForApi } from "@/lib/analysis-images";
import { normalizeGeminiAnalysisResult } from "@/lib/analysis-result-normalize";
import { applyCrushRollup, stripPremiumOnlyFields } from "@/lib/crush-result";
import {
  sanitizeCrushBackground,
  sanitizeCrushAnswers,
  sanitizeCrushStory,
  sanitizeCrushExtra,
  sanitizeCrushRelationshipGoal,
} from "@/lib/crush-answers";
import { evaluateCrushSignals } from "@/lib/crush-rulebook";
import { computeReportQuality } from "@/lib/some-signals";
import {
  isDevModeServer,
  isTestModeServer,
  summarizeAnalyzeBodyForLog,
} from "@/lib/dev-mode";

/** DEV_MODE 시 Gemini·기타 오류를 화면에 넘길 직렬화 가능 객체 */
function serializeDevGeminiError(err) {
  if (!err) return null;
  const o =
    typeof err === "object"
      ? err
      : { message: String(err), name: "Error" };
  return {
    name: o.name,
    message: o.message,
    stack: o.stack,
    status: o.status,
    rawJson: o.rawJson ?? undefined,
    rawBody: o.rawBody ?? undefined,
    rawPreview: o.rawPreview ?? undefined,
    finishReason: o.finishReason ?? undefined,
  };
}

/**
 * 프리미엄: 다중 이미지·긴 JSON 생성 시 60초를 넘길 수 있음.
 * Vercel Hobby는 플랜상 최대 60초로 제한될 수 있음 → 그 경우 Hobby에서는
 * 타임아웃이 날 수 있으니 Pro 이상 또는 self-host에서 120 권장.
 */
export const maxDuration = 120;

export async function POST(request) {
  const devMode = isDevModeServer();

  try {
    const body = await request.json();
    const {
      deviceId,
      targetName,
      memo,
      images,
      paymentId,
      mode: rawMode,
      background: rawBackground,
      behaviorCheck: rawBehaviorCheck,
      story: rawStory,
      relationshipGoal: rawRelationshipGoal,
      testMode: rawTestMode,
    } = body;

    /** 프리뷰(Vercel Preview)·로컬 dev 에서만 허용되는 결제 생략 테스트 모드 */
    const testModeAllowed = Boolean(rawTestMode) && isTestModeServer();

    if (devMode) {
      console.log(
        "[DEV_MODE] /api/analyze 요청",
        JSON.stringify(summarizeAnalyzeBodyForLog(body), null, 2),
      );
    }

    const mode = normalizeAnalysisMode(rawMode);

    if (!deviceId) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_INPUT",
          message: "디바이스 ID가 필요합니다",
        },
        { status: 400 },
      );
    }

    const { profileId, count } = await getAnalysisCount(deviceId);

    const tierCheck = validateAnalysisRequest({
      mode,
      images: images || [],
    });
    if (!tierCheck.ok) {
      return NextResponse.json(
        {
          success: false,
          error: tierCheck.error,
          message: tierCheck.message,
          ...(tierCheck.freeCount ? { freeCount: tierCheck.freeCount } : {}),
        },
        { status: tierCheck.status },
      );
    }

    /** [A] 배경·MBTI / [B] 행동 8문항 / [C] 주관식 — 설계서 v2 필수 입력 */
    const background = sanitizeCrushBackground(rawBackground);
    if (!background) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_INPUT",
          message: "만난 경로·기간·친밀도·내 MBTI를 모두 골라주세요",
        },
        { status: 400 },
      );
    }

    const answers = sanitizeCrushAnswers(rawBehaviorCheck);
    if (!answers) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_INPUT",
          message: "행동 체크 8문항에 모두 답해주세요",
        },
        { status: 400 },
      );
    }

    const story = sanitizeCrushStory(rawStory);
    if (story.error) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_INPUT",
          message: "제일 헷갈리는 그 상황을 5자 이상 적어주세요",
        },
        { status: 400 },
      );
    }

    /** [C-2] 선택 주관식(상대 상황·가장 궁금한 것) — 무료·유료 공통 */
    const extra = sanitizeCrushExtra(memo);

    /** [D] 원하는 관계 방향 — 4지선다(사귀고 싶어/어장이면 정리/속마음만/설렘 유지). 없으면 기본값 */
    const relationshipGoal = sanitizeCrushRelationshipGoal(rawRelationshipGoal);

    /** 코드 룰북 선계산 — 8문항·관계 보정·모순 플래그·온도 상한을 여기서 확정한다 */
    const evaluation = evaluateCrushSignals({
      background,
      answers,
      story: story.text,
      extra,
    });
    const crush = {
      background,
      answers,
      story: story.text,
      extra,
      relationshipGoal,
      evaluation,
    };

    /** 무료·유료 공통 대화 2~8장 + 프로필 1장 — 상한 안에서 대표 장만 전송 */
    const sendCap =
      mode === ANALYSIS_MODE.PREMIUM
        ? MAX_IMAGES_SENT_PREMIUM
        : MAX_IMAGES_SENT_FREE;
    let imagesForGemini = selectImagesForApi(images || [], sendCap);
    /** role 은 chat|profile 만 허용 — 그 외 값은 대화 캡처로 본다 */
    imagesForGemini = imagesForGemini.map((img) => ({
      ...img,
      role: img?.role === "profile" ? "profile" : "chat",
    }));

    const needPay = requiresPayment(mode, count);
    if (needPay && !paymentId && !devMode && !testModeAllowed) {
      return NextResponse.json(
        {
          success: false,
          error: "PAYMENT_REQUIRED",
          message:
            mode === ANALYSIS_MODE.PREMIUM
              ? "정밀 리포트는 결제 후 이용할 수 있어요"
              : "무료 분석 횟수를 모두 사용했어요. 정밀 리포트 탭에서 결제 후 이용해 주세요",
          freeCount: { used: count, remaining: Math.max(0, FREE_LIMIT - count) },
        },
        { status: 402 },
      );
    }

    /** devMode·테스트 모드에서 결제를 생략하면 유료 결제로 기록하지 않음 */
    const isPaid = needPay && Boolean(paymentId) && !devMode && !testModeAllowed;

    let result;
    try {
      result = await callGemini({
        targetName: targetName || "미지정",
        memo: extra,
        images: imagesForGemini,
        mode,
        crush,
      });
    } catch (err) {
      const devErr = devMode
        ? { devGeminiError: serializeDevGeminiError(err) }
        : {};
      if (err.message === "ANALYSIS_TIMEOUT") {
        const payload = {
          success: false,
          error: "ANALYSIS_TIMEOUT",
          message: "분석 시간이 초과되었습니다. 다시 시도해주세요.",
          ...devErr,
        };
        if (devMode) {
          console.log("[DEV_MODE] /api/analyze 응답", JSON.stringify(payload, null, 2));
        }
        return NextResponse.json(payload, { status: 504 });
      }
      if (err.message === "QUOTA_EXCEEDED") {
        const payload = {
          success: false,
          error: "QUOTA_EXCEEDED",
          message:
            "AI 서버 요청 한도를 초과했습니다. 1분 후 다시 시도해주세요.",
          ...devErr,
        };
        if (devMode) {
          console.log("[DEV_MODE] /api/analyze 응답", JSON.stringify(payload, null, 2));
        }
        return NextResponse.json(payload, { status: 429 });
      }

      /** Gemini 503·UNAVAILABLE 등 — 재시도 후에도 실패한 일시 과부하 */
      const httpStatus =
        typeof err.status === "number" ? err.status : undefined;
      const msg =
        typeof err.message === "string" ? err.message : "";
      const isGeminiUnavailable =
        httpStatus === 503 ||
        httpStatus === 502 ||
        httpStatus === 504 ||
        msg.includes("과부하") ||
        (msg.includes("잠시") && msg.includes("다시 시도"));

      if (isGeminiUnavailable) {
        const payload = {
          success: false,
          error: "GEMINI_UNAVAILABLE",
          message:
            msg ||
            "AI 분석 서버가 잠시 사용할 수 없어요. 잠시 후 다시 시도해 주세요.",
          ...devErr,
        };
        if (devMode) {
          console.log(
            "[DEV_MODE] /api/analyze 응답",
            JSON.stringify(payload, null, 2),
          );
        }
        return NextResponse.json(payload, { status: 503 });
      }

      console.error("Gemini 분석 오류:", err);
      const failPayload = {
        success: false,
        error: "ANALYSIS_FAILED",
        message: msg || "AI 분석 중 오류가 발생했습니다.",
        ...devErr,
      };
      if (devMode) {
        console.log(
          "[DEV_MODE] /api/analyze 응답",
          JSON.stringify(failPayload, null, 2),
        );
      }
      return NextResponse.json(failPayload, { status: 500 });
    }

    result = normalizeGeminiAnalysisResult(result, { mode });

    /** 점수 상한선 룰 — AI가 넘겨도 서버 온도에서 실제로 자른다 */
    result = applyCrushRollup(result, evaluation, { mode });

    /** 무료 결과에는 유료 항목을 스키마 단계에서 남기지 않는다 */
    if (mode === ANALYSIS_MODE.FREE) {
      result = stripPremiumOnlyFields(result);
    } else {
      /** 유료 리포트 품질 감사 — 캡처 대사 인용 수·3단 스토리(결론·①·②) 충족 여부(프리뷰 채점 바·로그용) */
      result = { ...result, reportMeta: computeReportQuality(result) };
      const q = result.reportMeta;
      if (!q.quoteMinOk || q.stepsFilled < q.stepsTotal) {
        console.warn("[analyze] 유료 리포트 품질 미달", JSON.stringify(q));
      }
    }

    const analysisId = await saveAnalysis({
      profileId,
      targetName: targetName || "미지정",
      result,
      memo: extra || null,
      imageCount: imagesForGemini?.length || 0,
      isPaid,
      paymentId,
      analysisMode: mode,
    });

    /** 테스트 모드에서는 무료 횟수를 소모하지 않는다(반복 채점용) */
    if (!testModeAllowed) {
      await incrementAnalysisCount(profileId);
    }
    const newCount = testModeAllowed ? count : count + 1;

    const meta = getMbtiMeta(result.mbtiType);

    const okPayload = {
      success: true,
      data: {
        analysisId,
        ...result,
        relationshipGoal,
        emoji: meta.emoji,
        title: meta.title,
        color: meta.color,
        analysisMode: mode,
        ...(testModeAllowed ? { testModeApplied: true } : {}),
      },
      freeCount: {
        used: newCount,
        remaining: Math.max(0, FREE_LIMIT - newCount),
      },
    };
    if (devMode) {
      console.log(
        "[DEV_MODE] /api/analyze 응답",
        JSON.stringify(okPayload, null, 2),
      );
    }
    return NextResponse.json(okPayload);
  } catch (err) {
    console.error("분석 API 오류:", err);
    return NextResponse.json(
      {
        success: false,
        error: "SERVER_ERROR",
        message: "서버 오류가 발생했습니다",
      },
      { status: 500 },
    );
  }
}
