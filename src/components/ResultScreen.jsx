"use client";

import { useState, useEffect } from "react";
import GlassCard from "./GlassCard";
import ReadableBlock from "./ReadableBlock";
import { getMbtiMeta } from "@/constants/mbti-data";
import { PRODUCT_INFO } from "@/lib/business-info";
import {
  ANALYSIS_MODE,
  normalizeAnalysisMode,
} from "@/lib/analysis-tier";
import {
  axisStrengthFromConfidence,
  confidenceLevelToKorean,
} from "@/lib/result-confidence";
import {
  resolveCandidateRows,
  legacyIndicatorsToAxisAnalysis,
  mergeAxisAnalysis,
  shouldUseEvidenceLayout,
  flattenLimitationLines,
  normalizeMbtiCode,
  dedupeOverlappingEvidenceLines,
} from "@/lib/result-evidence-helpers";

const AXIS_ORDER = ["EI", "SN", "TF", "JP"];
const AXIS_LABELS = {
  EI: ["E 외향", "I 내향"],
  SN: ["S 감각", "N 직관"],
  TF: ["T 사고", "F 감정"],
  JP: ["J 판단", "P 인식"],
};
/** 접힌 상태 카드 제목 — 사용자 요청 형식 (E vs. I) */
const AXIS_COMPACT_TITLE = {
  EI: "E vs. I",
  SN: "S vs. N",
  TF: "T vs. F",
  JP: "J vs. P",
};

const ACCORDION_MAX_H = 9999;
const ACCORDION_EASE = "cubic-bezier(0.4, 0, 0.2, 1)";

/** 찬성 근거 문자열에 (반대) 라벨이 붙은 경우 — 반대·예외 쪽으로 분류 */
function hasOppositionMarker(text) {
  return String(text).includes("(반대)");
}

/** UI 표시용: ✅·(반대)·굵게 표기 등만 정리 (본문은 유지) */
function stripOppositionMarker(text) {
  let s = String(text).trim();
  s = s.replace(/^[\s✅✔√•·]+/u, "");
  s = s.replace(/^\*{0,2}\s*\(반대\)\s*\*{0,2}\s*/u, "");
  s = s.replace(/^\(반대\)\s*/u, "");
  s = s.replace(/\*{2,}/g, "");
  s = s.replace(/\s+/g, " ").trim();
  return s || String(text).trim();
}

function normalizeEvidenceKey(t) {
  return String(t)
    .replace(/\*{2,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * API가 찬성 배열에 (반대) 문장을 넣은 경우 분리 후 반대 목록과 합침.
 * 동일 문장이 양쪽에 있으면 한 번만 표시.
 */
function partitionAxisEvidence(forEvidence, againstEvidence) {
  const forRaw = Array.isArray(forEvidence) ? forEvidence : [];
  const againstRaw = Array.isArray(againstEvidence) ? againstEvidence : [];
  const forDisplay = [];
  const pulledAgainst = [];

  for (const item of forRaw) {
    if (hasOppositionMarker(item)) {
      pulledAgainst.push(stripOppositionMarker(item));
    } else {
      forDisplay.push(item);
    }
  }

  const seen = new Set();
  const againstDisplay = [];

  for (const t of pulledAgainst) {
    const key = normalizeEvidenceKey(t);
    if (!key) continue;
    if (!seen.has(key)) {
      seen.add(key);
      againstDisplay.push(t);
    }
  }
  for (const t of againstRaw) {
    const key = normalizeEvidenceKey(t);
    if (!key) continue;
    if (!seen.has(key)) {
      seen.add(key);
      againstDisplay.push(t);
    }
  }

  return { forDisplay, againstDisplay };
}

function ClickBadge() {
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-[6px] px-1.5 py-0.5 text-[11px] font-bold"
      style={{
        background: "rgba(180,120,0,0.13)",
        color: "#B45309",
      }}
    >
      [클릭]
    </span>
  );
}

/** 열릴 때 왼쪽→오른쪽으로 채워지는 축 게이지 (0.9s) */
function AxisGaugeBar({ open, confPct }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!open) {
      setW(0);
      return;
    }
    const tid = window.setTimeout(() => {
      setW(Math.min(100, Math.max(0, confPct)));
    }, 60);
    return () => clearTimeout(tid);
  }, [open, confPct]);

  return (
    <div className="mb-3.5 h-3 w-full overflow-hidden rounded-full bg-amber-100/90">
      <div
        className="h-full rounded-full"
        style={{
          width: `${w}%`,
          transition: `width 0.9s ${ACCORDION_EASE}`,
          background: "linear-gradient(90deg, #FBBF24, #D97706, #B45309)",
        }}
      />
    </div>
  );
}

/** 골드 스타일 + max-height 아코디언 (후보·소통팁·관계·실전 공통) */
function GoldAccordion({ idPrefix, open, onToggle, title, children }) {
  const panelId = `${idPrefix}-panel`;
  const triggerId = `${idPrefix}-trigger`;
  return (
    <div className="accordion-gold-card mb-4">
      <button
        type="button"
        id={triggerId}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full items-start justify-between gap-3 rounded-2xl p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/40"
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          {title}
          <ClickBadge />
        </div>
        <span
          className={`shrink-0 pt-0.5 text-sm font-bold leading-none text-[#78350F] transition-transform duration-[450ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden
        >
          ▼
        </span>
      </button>
      <div
        id={panelId}
        role="region"
        aria-labelledby={triggerId}
        className="overflow-hidden"
        style={{
          maxHeight: open ? ACCORDION_MAX_H : 0,
          transition: `max-height 450ms ${ACCORDION_EASE}`,
        }}
      >
        <div className="border-t border-amber-400/25 px-4 pb-4 pt-3">
          {children}
        </div>
      </div>
    </div>
  );
}

export default function ResultScreen({
  result,
  targetName,
  memo,
  isMulti,
  hasMemo,
  onReset,
  analysisMode = ANALYSIS_MODE.FREE,
  onGoPremium,
}) {
  const [axisExpanded, setAxisExpanded] = useState(() =>
    Object.fromEntries(AXIS_ORDER.map((k) => [k, false])),
  );
  const [candidateAccordionOpen, setCandidateAccordionOpen] = useState(false);
  const [communicationTipsAccordionOpen, setCommunicationTipsAccordionOpen] =
    useState(false);
  const [relationshipAccordionOpen, setRelationshipAccordionOpen] =
    useState(false);
  const [practicalAccordionOpen, setPracticalAccordionOpen] = useState(false);
  const [workRoutineAccordionOpen, setWorkRoutineAccordionOpen] =
    useState(false);

  if (!result) return null;

  const {
    mbtiType,
    emoji,
    title,
    color,
    confidence,
    confidenceDisplay,
    confidenceLevel,
    confidenceReason,
    oneLineConclusion,
    keyEvidenceSummary = [],
    evidenceBullets = [],
    indicators,
    highlights,
    traits,
    tags,
    conflicts,
    profile,
    summary,
    teaserBullets,
    lockedPreview,
    tier,
    mbtiRankings = [],
    relationshipAndCommunication,
    workAndRoutine,
    cautionAndMisread,
    analysisLimitations,
    practicalTips,
    alternativeTypes,
    quotedInsights = [],
    observedFeatures: rawObservedFeatures,
    axisAnalysis: rawAxisAnalysis,
    candidateTypes,
    boundaryNote,
    analysisExplanation,
    communicationTips: rawCommunicationTips,
    profileImageNote,
  } = result;

  const observedList =
    Array.isArray(rawObservedFeatures) && rawObservedFeatures.length > 0
      ? rawObservedFeatures.map((x) => String(x))
      : Array.isArray(traits) && traits.length > 0
        ? traits.map((x) => String(x))
        : [];

  const axisForCards = mergeAxisAnalysis(
    rawAxisAnalysis,
    legacyIndicatorsToAxisAnalysis(indicators),
  );

  const rootConfForCandidates =
    confidenceDisplay != null ? confidenceDisplay : confidence;

  const candidateRows = resolveCandidateRows(
    candidateTypes,
    mbtiRankings,
    mbtiType,
    rootConfForCandidates,
  );

  const useEvidenceLayout = shouldUseEvidenceLayout(
    observedList,
    axisForCards,
    candidateRows,
  );

  const communicationTipLines = (() => {
    if (Array.isArray(rawCommunicationTips) && rawCommunicationTips.length > 0) {
      return rawCommunicationTips.map((x) => String(x));
    }
    if (Array.isArray(practicalTips)) {
      return practicalTips.map((x) => String(x));
    }
    return [];
  })();

  const limitationLinesAll = flattenLimitationLines(
    analysisLimitations,
    cautionAndMisread,
  );

  const analysisExplanationText =
    typeof analysisExplanation === "string"
      ? analysisExplanation.trim()
      : "";

  const showAnalysisAboutBlock =
    useEvidenceLayout &&
    (limitationLinesAll.length > 0 || analysisExplanationText.length > 0);

  const displayConf =
    confidenceDisplay != null ? confidenceDisplay : confidence;
  const levelKo = confidenceLevelToKorean(confidenceLevel);

  const mode = normalizeAnalysisMode(analysisMode);
  const isPremium =
    mode === ANALYSIS_MODE.PREMIUM ||
    tier === "premium";
  const showFreeTeaser =
    !isPremium &&
    summary &&
    typeof summary.headline === "string";

  const rank2 =
    mbtiRankings?.find((r) => r.rank === 2) || mbtiRankings?.[1];
  const rank3 =
    mbtiRankings?.find((r) => r.rank === 3) || mbtiRankings?.[2];
  const meta2 = rank2 ? getMbtiMeta(rank2.mbtiType) : null;

  /** 프리미엄 상단 훅: API keyEvidenceSummary 없으면 인용에서 최대 3개 보강 */
  const premiumHookEvidence =
    isPremium && keyEvidenceSummary.length === 0 && quotedInsights.length > 0
      ? quotedInsights.slice(0, 3).map((q) => ({
          snippet: q.quote || "…",
          axis: "",
          insight: q.note || "",
        }))
      : keyEvidenceSummary;

  /** 근거 우선 레이아웃: 유력 후보 아코디언 펼침 시 함께 노출 (후보 행이 없을 때는 단독 표시) */
  const candidateSectionExtras = (
    <>
      {showAnalysisAboutBlock && (
        <div className="rounded-2xl p-4 bg-gray-100/80 border border-gray-200/80">
          <p className="text-sm font-bold text-gray-800 mb-2">
            분석에 대한 설명
          </p>
          <p className="text-sm text-gray-600 mb-3 leading-relaxed">
            이 분석은 캡처 몇 장으로 세운{" "}
            <mark className="hl-mark">추정</mark>이에요. 아래에서{" "}
            <span className="font-bold text-gray-800">1~3순위 후보</span>가 왜
            이렇게 나왔는지,{" "}
            <span className="font-bold text-gray-800">어디까지 믿으면 되는지</span>
            를 같이 적어둘게요.
          </p>
          {analysisExplanationText.length > 0 && (
            <div className="mb-4">
              <ReadableBlock
                text={analysisExplanationText}
                compact
                className="text-sm text-gray-800 read-body-p--scan whitespace-pre-wrap"
              />
            </div>
          )}
          {limitationLinesAll.length > 0 && (
            <>
              {analysisExplanationText.length > 0 && (
                <p className="text-xs font-bold text-gray-600 mb-2">
                  <mark className="hl-mark">추가로 참고할 점</mark>
                </p>
              )}
              <ul className="space-y-2.5">
                {limitationLinesAll.map((line, i) => (
                  <li key={i}>
                    <div className="read-li-long border-l-[3px] border-gray-300 bg-white/35 pl-2">
                      <ReadableBlock
                        text={String(line)}
                        compact
                        className="text-sm text-gray-700 read-body-p--scan"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {profileImageNote?.trim() && (
        <div className="text-[11px] text-gray-500 text-center px-2">
          <p className="font-bold text-gray-600 mb-1.5">
            📸 참고:{" "}
            <mark className="hl-mark">프로필 사진 인상</mark>
          </p>
          <ReadableBlock
            text={profileImageNote}
            compact
            className="text-[11px] text-gray-500 read-body-p--scan text-center"
          />
        </div>
      )}
      <div
        className="rounded-2xl overflow-hidden shadow-md w-full border anim-slide-up"
        style={{
          background: `linear-gradient(135deg,${color}18,${color}33)`,
          borderColor: `${color}44`,
        }}
      >
        <div className="p-4 text-center">
          {targetName?.trim() && (
            <p className="text-[10px] font-bold text-gray-400 mb-1 uppercase tracking-wide">
              {targetName}
            </p>
          )}
          <div className="text-3xl mb-1">{emoji}</div>
          <div
            className="text-3xl font-black tracking-widest mb-0.5"
            style={{ color }}
          >
            {normalizeMbtiCode(mbtiType) || mbtiType}
          </div>
          <p className="text-xs text-gray-600 font-semibold mb-1">{title}</p>
          <p className="text-[10px] text-gray-500">
            확신도 {displayConf}% · {levelKo}
          </p>
          {tags && tags.length > 0 && (
            <div className="flex justify-center gap-1 flex-wrap mt-2">
              {tags.slice(0, 6).map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                  style={{ background: color }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      <p className="text-center text-xs text-gray-500 mt-2 mb-1">
        가장 유력한 후보입니다
      </p>
      {isPremium && confidenceReason?.trim() && (
        <div className="text-[11px] text-gray-600 px-2 mt-2 max-w-md mx-auto text-left">
          <p className="font-bold text-gray-700 mb-1.5 text-center">
            <mark className="hl-mark">왜 이 정도로 봤나요?</mark>
          </p>
          <ReadableBlock
            text={confidenceReason}
            compact
            className="text-[11px] text-gray-600 read-body-p--scan"
          />
        </div>
      )}
    </>
  );

  return (
    <div className="pt-6">
      {/* 분석 티어 뱃지 */}
      <div className="text-center mb-4 anim-slide-up">
        <span
          className="text-xs font-bold px-4 py-1.5 rounded-full shadow-sm"
          style={{
            background: isPremium
              ? "linear-gradient(90deg,rgba(162,155,254,0.5),rgba(124,58,237,0.25))"
              : "linear-gradient(90deg,rgba(254,229,0,0.8),rgba(162,155,254,0.3))",
            color: "#333",
          }}
        >
          {isPremium
            ? "✨ Premium · 심층 리포트"
            : "🎁 Free · 빠른 추정"}
        </span>
      </div>

      {(isMulti || hasMemo) && (
        <div className="text-center mb-4 anim-slide-up">
          <span
            className="text-xs font-bold px-4 py-1.5 rounded-full shadow-sm inline-block"
            style={{
              background: "rgba(255,255,255,0.6)",
              color: "#555",
            }}
          >
            {isMulti && hasMemo
              ? "대화 + 프로필 + 추가정보 반영"
              : isMulti
                ? "대화 + 프로필 종합"
                : "추가 정보 반영"}
          </span>
        </div>
      )}

      {/* 최상단 요약 카드 — 프리미엄: 공유용 / 무료: 잠금(결제) 훅 */}
      {isPremium ? (
        <div
          className="anim-slide-up mb-4 rounded-[1.4rem] p-5 relative overflow-hidden"
          style={{
            background:
              "linear-gradient(150deg,#FFF8E1 0%,#FFE9A8 45%,#FFD9C7 100%)",
            border: "1px solid rgba(232,120,10,0.18)",
            boxShadow: "0 10px 30px rgba(232,120,10,0.14)",
          }}
        >
          <div
            className="flex items-center justify-between text-[10px] font-bold tracking-wide"
            style={{ color: "#8a6a2f" }}
          >
            <span>💬 카톡 말투 리포트</span>
            <span>
              {targetName?.trim()
                ? `${targetName} · ${mbtiType}`
                : mbtiType}
            </span>
          </div>
          <p className="mt-3 text-[11px] font-bold" style={{ color: "#8a6a2f" }}>
            이 사람, 한 줄로 말하면
          </p>
          <p className="mt-1 text-[17px] font-extrabold leading-snug text-gray-900">
            {oneLineConclusion?.trim() || `${mbtiType} / ${title}`}
          </p>
          <div className="mt-4 flex items-end gap-2 flex-wrap">
            <span className="text-2xl leading-none">{emoji}</span>
            <span
              className="text-[1.6rem] font-black tracking-widest leading-none"
              style={{ color }}
            >
              {normalizeMbtiCode(mbtiType) || mbtiType}
            </span>
            <span className="text-[11px] font-bold text-gray-600 pb-0.5">
              {title}
            </span>
            <span className="ml-auto text-[10px] font-bold text-gray-500 pb-0.5">
              확신도 {displayConf}% · {levelKo}
            </span>
          </div>
          {tags && tags.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tags.slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: "rgba(255,255,255,0.75)", color: "#7a5a1e" }}
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
          <p
            className="mt-3 text-[9px] font-semibold text-right"
            style={{ color: "#a98d4f" }}
          >
            카톡 MBTI 스캐너 · 캡처해서 보내도 좋아요
          </p>
        </div>
      ) : (
        <div
          className="anim-slide-up mb-4 rounded-[1.4rem] p-5"
          style={{
            background: "rgba(255,255,255,0.78)",
            border: "1px solid rgba(232,120,10,0.18)",
            boxShadow: "0 8px 24px rgba(232,120,10,0.10)",
          }}
        >
          <div className="flex items-center gap-2">
            <span className="text-lg">💘</span>
            <p className="text-sm font-extrabold text-gray-900">
              이 사람 속마음, 3가지만 열면 끝나요
            </p>
          </div>
          <div className="mt-3 flex items-end gap-2 flex-wrap">
            <span className="text-2xl leading-none">{emoji}</span>
            <span
              className="text-[1.5rem] font-black tracking-widest leading-none"
              style={{ color }}
            >
              {normalizeMbtiCode(mbtiType) || mbtiType}
            </span>
            <span className="text-[11px] font-bold text-gray-600 pb-0.5">
              {title}
            </span>
            <span className="ml-auto text-[10px] font-bold text-gray-500 pb-0.5">
              무료 추정 {displayConf}%
            </span>
          </div>
          <ul className="mt-4 space-y-2.5">
            {[
              {
                icon: "💘",
                label: "이 사람, 호감일까 예의일까",
                sample: "답장 텀과 먼저 연락한 쪽으로 보면 이 사람은…",
              },
              {
                icon: "💬",
                label: "답장이 짧은 진짜 이유",
                sample: "온도가 낮아서인지, 원래 그런 타입인지 갈려요…",
              },
              {
                icon: "🎯",
                label: "이 유형에게 통하는 말투",
                sample: "그대로 복사해 보낼 수 있는 예시 3개…",
              },
            ].map((row) => (
              <li
                key={row.label}
                className="flex items-center gap-2 rounded-xl px-3 py-2"
                style={{
                  background: "rgba(255,251,235,0.9)",
                  border: "1px solid rgba(232,120,10,0.10)",
                }}
              >
                <span className="text-sm shrink-0" aria-hidden>
                  {row.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-gray-800">{row.label}</p>
                  <p
                    className="text-[11px] text-gray-500 truncate select-none"
                    style={{ filter: "blur(4px)" }}
                    aria-hidden
                  >
                    {row.sample}
                  </p>
                </div>
                <span
                  className="text-[9px] font-bold shrink-0 px-1.5 py-0.5 rounded-full"
                  style={{ background: "rgba(232,120,10,0.12)", color: "#9a6a12" }}
                  aria-hidden
                >
                  잠금
                </span>
              </li>
            ))}
          </ul>
          {typeof onGoPremium === "function" && (
            <button
              type="button"
              onClick={onGoPremium}
              className="mt-4 w-full py-3.5 rounded-2xl font-extrabold text-sm text-gray-900 active:scale-[0.99] transition-transform"
              style={{
                background: "linear-gradient(135deg,#FEE500,#FFD000)",
                boxShadow: "0 6px 20px rgba(254,229,0,0.45)",
              }}
            >
              💘 잠긴 3가지 열기 · ₩{PRODUCT_INFO.price.toLocaleString()}
            </button>
          )}
          <p className="mt-2 text-[10px] text-center text-gray-500">
            카톡 여러 장(최대 5장)으로 흐름까지 보면 판정이 훨씬 또렷해져요
          </p>
        </div>
      )}

      {/* Premium: 핵심 근거 요약 — 관찰 특징이 없을 때만(중복 방지) */}
      {!useEvidenceLayout &&
        isPremium &&
        premiumHookEvidence.length > 0 && (
        <GlassCard animate className="mb-4 border-2 border-amber-200/80 bg-amber-50/30">
          <p className="text-[11px] font-extrabold text-amber-900 mb-2 uppercase tracking-wide">
            📌 대화에서 잡힌 핵심 근거
          </p>
          <ul className="space-y-2.5">
            {premiumHookEvidence.slice(0, 3).map((item, i) => (
              <li key={i} className="text-sm text-gray-800 leading-snug">
                <span className="font-bold text-violet-800">
                  {item.snippet ? `「${item.snippet.replace(/^「|」$/g, "")}」` : "—"}
                </span>
                {item.axis ? (
                  <span className="text-[10px] text-gray-500 ml-1">({item.axis}축)</span>
                ) : null}
                {item.insight ? (
                  <span className="block text-xs text-gray-600 mt-1 pl-0.5 border-l-2 border-violet-200">
                    → {item.insight}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </GlassCard>
      )}

      {/* Premium: 한 줄 결론 — 레거시 상단용 */}
      {!useEvidenceLayout &&
        isPremium &&
        (oneLineConclusion?.trim() || title) && (
        <div className="rounded-2xl p-4 mb-4 text-center border border-white/60 bg-white/35 anim-slide-up">
          <p className="text-[10px] font-bold text-gray-500 mb-1">한 줄 결론</p>
          <p className="text-base font-extrabold text-gray-900 leading-snug">
            {oneLineConclusion?.trim() || `${mbtiType} / ${title}`}
          </p>
        </div>
      )}

      {/* ——— 4단계: 근거 우선 본문 ——— */}
      {useEvidenceLayout && (
        <div className="space-y-4 mb-5 anim-slide-up">
          {isPremium &&
            observedList.length === 0 &&
            premiumHookEvidence.length > 0 && (
            <GlassCard animate className="border-2 border-amber-200/80 bg-amber-50/30">
              <p className="text-[11px] font-extrabold text-amber-900 mb-2 uppercase tracking-wide">
                📌 대화에서 잡힌 핵심 근거
              </p>
              <ul className="space-y-2.5">
                {premiumHookEvidence.slice(0, 3).map((item, i) => (
                  <li key={i} className="text-sm text-gray-800 leading-snug">
                    <span className="font-bold text-violet-800">
                      {item.snippet
                        ? `「${item.snippet.replace(/^「|」$/g, "")}」`
                        : "—"}
                    </span>
                    {item.insight ? (
                      <span className="block text-xs text-gray-600 mt-1 pl-0.5 border-l-2 border-violet-200">
                        → {item.insight}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </GlassCard>
          )}

          {/* 1. 관찰된 특징 */}
          {observedList.length > 0 && (
            <GlassCard animate className="border border-violet-100/80 bg-white/40">
              <h3 className="font-extrabold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                <span className="text-lg">💬</span>
                대화에서 발견된 특징
              </h3>
              <ul className="space-y-2.5">
                {observedList.map((line, i) => (
                  <li
                    key={i}
                    className="text-sm text-gray-800 leading-relaxed flex gap-2 items-start"
                  >
                    <span className="text-violet-500 font-bold shrink-0">💬</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </GlassCard>
          )}

          {/* 2. 축별 근거 카드 */}
          {axisForCards &&
            AXIS_ORDER.some((k) => axisForCards[k]) && (
            <div className="space-y-4">
              <p className="text-xs font-bold text-gray-600 px-1 leading-relaxed">
                네 가지 성향 축 —{" "}
                <span className="font-extrabold text-gray-800">
                  찬성·반대 근거
                </span>
              </p>
              {AXIS_ORDER.map((key) => {
                const ax = axisForCards[key];
                if (!ax) return null;
                const [leftL, rightL] = AXIS_LABELS[key] || [key[0], key[1]];
                const win = String(ax.result ?? key[0])
                  .trim()
                  .toUpperCase()
                  .slice(0, 1);
                const leftWins = win === key[0];
                const conf = Math.min(
                  100,
                  Math.max(0, Number(ax.confidence) || 0),
                );
                const ambiguous = conf < 65;
                const forList = dedupeOverlappingEvidenceLines(
                  Array.isArray(ax.forEvidence) ? ax.forEvidence : [],
                );
                const againstList = dedupeOverlappingEvidenceLines(
                  Array.isArray(ax.againstEvidence) ? ax.againstEvidence : [],
                );
                const { forDisplay, againstDisplay } = partitionAxisEvidence(
                  forList,
                  againstList,
                );
                const open = !!axisExpanded[key];
                const panelId = `axis-panel-${key}`;
                const compactTitle =
                  AXIS_COMPACT_TITLE[key] ?? `${key[0]} vs. ${key[1]}`;

                return (
                  <div key={key} className="accordion-gold-card mb-4">
                    <button
                      type="button"
                      id={`axis-trigger-${key}`}
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() =>
                        setAxisExpanded((prev) => ({
                          ...prev,
                          [key]: !prev[key],
                        }))
                      }
                      className="flex w-full items-start justify-between gap-3 rounded-2xl p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/40"
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <p
                          className="text-[24px] font-bold leading-tight text-[#78350F]"
                          style={{
                            textShadow: "0 1px 2px rgba(120, 53, 15, 0.12)",
                          }}
                        >
                          {compactTitle}
                        </p>
                        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm font-medium text-[#78350F]/95">
                          이 축, 대화 속에서 어느 쪽에 더 가까울까요?
                          <ClickBadge />
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-sm font-bold leading-none text-[#78350F] transition-transform duration-[450ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
                          open ? "rotate-180" : ""
                        }`}
                        aria-hidden
                      >
                        ▼
                      </span>
                    </button>
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={`axis-trigger-${key}`}
                      className="overflow-hidden"
                      style={{
                        maxHeight: open ? ACCORDION_MAX_H : 0,
                        transition: `max-height 450ms ${ACCORDION_EASE}`,
                      }}
                    >
                      {open && (
                        <div className="border-t border-amber-400/25 bg-white/50 px-4 pb-4 pt-4 backdrop-blur-[2px]">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <p className="text-base font-extrabold leading-snug text-gray-900">
                              <span
                                style={{
                                  color: leftWins ? color : "#9CA3AF",
                                }}
                              >
                                {leftL}
                              </span>
                              <span className="mx-1.5 font-normal text-gray-400">
                                /
                              </span>
                              <span
                                style={{
                                  color: !leftWins ? color : "#9CA3AF",
                                }}
                              >
                                {rightL}
                              </span>
                            </p>
                            {ambiguous && (
                              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                                판단 애매
                              </span>
                            )}
                          </div>
                          <AxisGaugeBar open={open} confPct={conf} />
                          <p className="mb-4 text-xs leading-relaxed text-gray-600">
                            이 축{" "}
                            <span className="font-bold text-gray-900">
                              판단 강도
                            </span>{" "}
                            약{" "}
                            <span className="font-bold text-gray-900">
                              {conf}%
                            </span>
                          </p>
                          {forDisplay.length > 0 && (
                            <div className="mb-5 last:mb-0">
                              <p className="mb-2.5 text-xs font-extrabold tracking-wide text-emerald-800">
                                찬성 근거
                              </p>
                              <ul className="space-y-3">
                                {forDisplay.map((t, i) => (
                                  <li
                                    key={i}
                                    className="acc-stagger-in"
                                    style={{
                                      "--stagger-delay": `${i * 90}ms`,
                                    }}
                                  >
                                    <div
                                      className="flex gap-2.5 rounded-lg px-2.5 py-2"
                                      style={{
                                        background: "rgba(34, 197, 94, 0.09)",
                                        color: "#166534",
                                      }}
                                    >
                                      <span className="shrink-0 pt-0.5 font-bold text-emerald-700">
                                        ✓
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <ReadableBlock
                                          text={String(t)}
                                          compact
                                          className="text-sm text-emerald-900 read-body-p--scan"
                                        />
                                      </div>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {againstDisplay.length > 0 && (
                            <div>
                              <p className="mb-2.5 text-xs font-extrabold tracking-wide text-amber-950">
                                반대·예외 근거
                              </p>
                              <ul className="space-y-3">
                                {againstDisplay.map((t, i) => (
                                  <li
                                    key={i}
                                    className="acc-stagger-in"
                                    style={{
                                      "--stagger-delay": `${(forDisplay.length + i) * 90}ms`,
                                    }}
                                  >
                                    <div
                                      className="flex gap-2.5 rounded-lg px-2.5 py-2"
                                      style={{
                                        background: "rgba(245, 158, 11, 0.1)",
                                        color: "#78350F",
                                      }}
                                    >
                                      <span className="shrink-0 pt-0.5 font-bold text-amber-800">
                                        ⚠
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <ReadableBlock
                                          text={String(t)}
                                          compact
                                          className="text-sm text-amber-950 read-body-p--scan"
                                        />
                                      </div>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 3. 유력 MBTI 후보 — 골드 아코디언 + 펼침 시 결론·분석 설명·메인 카드 동시 노출 */}
          {candidateRows.length > 0 ? (
            <GoldAccordion
              idPrefix="candidates"
              open={candidateAccordionOpen}
              onToggle={() =>
                setCandidateAccordionOpen((v) => !v)
              }
              title={
                <h3 className="font-extrabold text-gray-900 text-sm flex items-center gap-2">
                  <span>🔀</span> 유력 MBTI 후보
                </h3>
              }
            >
              <div className="flex flex-col gap-3">
                {candidateRows.map((row, idx) => {
                  const meta = getMbtiMeta(row.type);
                  const isFirst = row.rank === 1 || idx === 0;
                  const confPct =
                    typeof row.confidence === "number"
                      ? row.confidence
                      : null;
                  return (
                    <GlassCard
                      key={`${row.type}-${row.rank}`}
                      animate
                      className={`!p-4 text-left transition-transform ${
                        isFirst
                          ? "ring-2 ring-offset-2 ring-violet-400 bg-violet-50/40"
                          : "opacity-[0.98]"
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 mb-2">
                        <span className="text-xs font-bold text-gray-500">
                          {row.rank}위
                        </span>
                        <span className="text-xl" aria-hidden>
                          {meta?.emoji}
                        </span>
                        <span
                          className={`font-black tracking-widest text-gray-900 ${
                            isFirst ? "text-xl" : "text-lg"
                          }`}
                        >
                          {row.type}
                        </span>
                        {confPct != null && (
                          <span className="text-sm font-bold text-violet-700">
                            (신뢰도 {confPct}%)
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-800 leading-relaxed">
                        {row.reason || "—"}
                      </p>
                    </GlassCard>
                  );
                })}
              </div>
              <div className="mt-4 space-y-4 border-t border-amber-400/25 pt-4">
                {candidateSectionExtras}
              </div>
            </GoldAccordion>
          ) : (
            <div className="space-y-4">{candidateSectionExtras}</div>
          )}

          {/* 4. 왜 헷갈리는지 */}
          {boundaryNote?.trim() && (
            <div className="rounded-2xl p-4 border border-sky-100 bg-sky-50/50 text-sm text-sky-950">
              <p className="font-extrabold text-sky-900 mb-2 flex items-center gap-2">
                <span>💡</span>{" "}
                <mark className="hl-mark">왜 헷갈릴 수 있나요</mark>
              </p>
              <ReadableBlock
                text={boundaryNote}
                compact
                className="text-sm text-sky-950 read-body-p--scan"
              />
            </div>
          )}

          {/* 5. 소통 팁 — 골드 아코디언 */}
          {communicationTipLines.length > 0 && (
            <GoldAccordion
              idPrefix="comm-tips"
              open={communicationTipsAccordionOpen}
              onToggle={() =>
                setCommunicationTipsAccordionOpen((v) => !v)
              }
              title={
                <h3 className="font-extrabold text-gray-900 text-sm flex items-center gap-2">
                  <span>🤝</span>
                  이 사람과 소통하는 팁
                </h3>
              }
            >
              <GlassCard animate className="!p-4 border border-emerald-100/80 bg-emerald-50/20">
                <ol className="list-decimal pl-5 space-y-3 text-sm text-gray-800">
                  {communicationTipLines.map((t, i) => (
                    <li key={i} className="pl-1 marker:font-bold">
                      <div className="read-li-long read-li-long--emerald -ml-1">
                        <ReadableBlock
                          text={String(t)}
                          compact
                          className="text-sm text-gray-800 read-body-p--scan"
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              </GlassCard>
            </GoldAccordion>
          )}
        </div>
      )}

      {/* MBTI 메인 카드 — 레거시 상단 강조 */}
      {!useEvidenceLayout && (
      <div
        className="rounded-3xl overflow-hidden shadow-xl mb-4 anim-slide-up delay-1"
        style={{
          background: `linear-gradient(135deg,${color}22,${color}44)`,
          border: `2px solid ${color}44`,
        }}
      >
        <div className="p-6 text-center">
          {targetName?.trim() && (
            <p className="text-xs font-bold text-gray-400 mb-2 tracking-wide uppercase">
              {targetName}의 MBTI
            </p>
          )}
          <div className="text-5xl mb-3 anim-float">{emoji}</div>
          <div
            className="text-5xl font-black tracking-widest mb-1"
            style={{ color }}
          >
            {mbtiType}
          </div>
          <p className="text-gray-600 font-semibold text-sm mb-1">{title}</p>
          <p className="text-xs text-gray-500 mb-1">
            {isPremium ? (
              <>
                종합 확신: <span className="font-bold text-gray-800">{levelKo}</span>
                {" · "}
                표시 {displayConf}% (과장 방지를 위해 완화 표시)
              </>
            ) : (
              <>
                확신도 {displayConf}% ({levelKo})
              </>
            )}
          </p>
          {isPremium && confidenceReason?.trim() && (
            <div className="text-[11px] text-gray-600 mb-3 px-1 max-w-md mx-auto text-left">
              <p className="font-bold text-gray-700 mb-1.5 text-center">
                <mark className="hl-mark">왜 이 정도로 봤나요?</mark>
              </p>
              <ReadableBlock
                text={confidenceReason}
                compact
                className="text-[11px] text-gray-600 read-body-p--scan"
              />
            </div>
          )}
          {!isPremium && <p className="text-[10px] text-gray-400 mb-3">캡처만으로는 오판 가능성이 있어요</p>}
          {isPremium && !confidenceReason?.trim() && <div className="mb-2" />}
          <div className="flex justify-center gap-2 flex-wrap">
            {tags?.map((tag) => (
              <span
                key={tag}
                className="text-xs font-bold px-3 py-1 rounded-full text-white"
                style={{ background: color }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
      )}

      {/* Free: 가까운 후보 1개만 (개인화 깊이는 Premium에서) */}
      {!useEvidenceLayout && !isPremium && rank2 && (
        <div className="mb-4 anim-slide-up delay-1">
          <p className="text-[11px] font-bold text-gray-600 mb-2 px-1">
            빠른 추정 — 1순위와 비슷했던 다른 유형
          </p>
          <div
            className="flex items-center gap-3 rounded-2xl p-3 border border-white/50"
            style={{ background: "rgba(255,255,255,0.55)" }}
          >
            <span className="text-xs font-black text-violet-700 w-14 shrink-0">
              가까운 후보
            </span>
            <span className="text-2xl">{meta2?.emoji}</span>
            <div className="min-w-0 flex-1 text-left">
              <p className="text-sm font-black text-gray-900 tracking-wider">
                {rank2.mbtiType}
              </p>
              <p className="text-[11px] text-gray-600 truncate">
                {meta2?.title}
                {rank2.hint ? ` · ${rank2.hint}` : ""}
              </p>
            </div>
          </div>
          {rank3 && (
            <p className="text-[10px] text-gray-400 mt-2 px-1">
              3순위({rank3.mbtiType})까지의 비교·선택 이유는 Premium 리포트에서 볼 수 있어요.
            </p>
          )}
        </div>
      )}

      {/* Free 전용: 요약·티저·잠금 미리보기 */}
      {showFreeTeaser && (
        <GlassCard animate delay={2} className="mb-4">
          <h3 className="font-extrabold text-gray-900 mb-2 text-sm">
            {summary.headline}
          </h3>
          {summary.oneLiner && (
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              {summary.oneLiner}
            </p>
          )}
          {evidenceBullets.length > 0 && (
            <div className="mb-4 rounded-2xl p-3 bg-violet-50/50 border border-violet-100">
              <p className="text-[11px] font-bold text-violet-900 mb-2">
                캡처에서 잡힌 짧은 근거
              </p>
              <ul className="space-y-2">
                {evidenceBullets.slice(0, 3).map((ev, i) => (
                  <li key={i} className="text-xs text-gray-800">
                    {ev.snippet ? (
                      <span className="font-semibold text-violet-900">
                        「{String(ev.snippet).replace(/^「|」$/g, "")}」
                      </span>
                    ) : null}
                    {ev.insight ? (
                      <span className="block text-gray-600 mt-0.5">→ {ev.insight}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {teaserBullets?.length > 0 && (
            <ul className="space-y-2 mb-4">
              {teaserBullets.map((b, i) => (
                <li key={i} className="text-xs text-gray-700 flex gap-2">
                  <span className="text-amber-500 font-bold">•</span>
                  <span>{typeof b === "object" ? JSON.stringify(b) : String(b)}</span>
                </li>
              ))}
            </ul>
          )}
          {lockedPreview?.labels?.length > 0 && (
            <div
              className="rounded-2xl p-3 border border-dashed border-amber-200 bg-amber-50/40"
            >
              <p className="text-[11px] font-bold text-amber-900 mb-2">
                🔒 Premium에서 열리는 항목
              </p>
              <ul className="text-[11px] text-amber-800 space-y-1">
                {lockedPreview.labels.map((lb, i) => (
                  <li key={i}>· {lb}</li>
                ))}
              </ul>
            </div>
          )}
        </GlassCard>
      )}

      {/* 지표별 분석 — 근거 레이아웃에서는 축 카드로 대체 */}
      {indicators && !useEvidenceLayout && (
        <GlassCard animate delay={2} className="mb-4">
          <h3 className="font-extrabold text-gray-900 mb-1 flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center text-sm"
              style={{ background: "#FEE500" }}
            >
              📊
            </span>
            지표별 분석 (대화 근거)
          </h3>
          {isPremium && (
            <p className="text-[11px] text-gray-500 mb-4">
              각 축은 캡처 속 표현·말투 패턴을 바탕으로 본 것입니다. 애매한 축은 경계·혼합으로 표시될 수 있어요.
            </p>
          )}
          <div className="space-y-5">
            {Object.entries(indicators).map(([key, ind]) => {
              const [leftLabel, rightLabel] = {
                EI: ["E 외향", "I 내향"],
                SN: ["S 감각", "N 직관"],
                TF: ["T 사고", "F 감정"],
                JP: ["J 판단", "P 인식"],
              }[key] || [key[0], key[1]];

              const isLeft = ind.result === key[0];
              const percentage = Math.min(100, Math.max(0, ind.score));
              const winPct = percentage;
              const losePct = 100 - percentage;
              const leftPct = isLeft ? winPct : losePct;
              const rightPct = isLeft ? losePct : winPct;
              const axisConf = Number(ind.confidence);
              const strength =
                ind.strengthLabel?.trim() ||
                axisStrengthFromConfidence(axisConf);

              return (
                <div key={key} className="border-b border-white/40 pb-4 last:border-0 last:pb-0">
                  <div className="flex justify-between text-xs font-bold mb-1 gap-1 items-start">
                    <span
                      style={{
                        color: leftPct >= rightPct ? color : "#9CA3AF",
                      }}
                    >
                      {leftLabel} {leftPct}%
                    </span>
                    <span className="text-gray-500 text-[10px] shrink-0 pt-0.5">
                      축 {strength}
                    </span>
                    <span
                      style={{
                        color: rightPct > leftPct ? color : "#9CA3AF",
                      }}
                    >
                      {rightPct}% {rightLabel}
                    </span>
                  </div>
                  {isPremium && (
                    <p className="text-[10px] text-gray-500 mb-1.5 text-center">
                      {key[0]} {leftPct}% · {key[1]} {rightPct}%
                    </p>
                  )}
                  <div className="h-2.5 bg-gray-100/60 rounded-full overflow-hidden clear-both">
                    <div
                      className="h-full rounded-full transition-all duration-1000"
                      style={{
                        width: `${percentage}%`,
                        background: color,
                        marginLeft: isLeft ? 0 : "auto",
                        float: isLeft ? "left" : "right",
                      }}
                    />
                  </div>
                  {isPremium && ind.interpretation?.trim() && (
                    <p className="text-xs text-gray-700 mt-2 leading-relaxed bg-white/30 rounded-xl p-2">
                      {ind.interpretation}
                    </p>
                  )}
                  {isPremium && ind.boundaryNote?.trim() && (
                    <p className="text-[11px] text-amber-900 mt-1.5 bg-amber-50/60 rounded-lg px-2 py-1">
                      경계·혼합: {ind.boundaryNote}
                    </p>
                  )}
                  {ind.evidence && ind.evidence.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <p className="text-[10px] font-bold text-gray-500">
                        이 축 근거 {isPremium ? `(≥3)` : ""}
                      </p>
                      {(isPremium ? ind.evidence : ind.evidence.slice(0, 2)).map(
                        (e, i) => (
                          <p
                            key={i}
                            className="text-xs text-gray-600 pl-1 leading-relaxed border-l-2 border-violet-100"
                          >
                            {typeof e === "object" ? JSON.stringify(e) : String(e)}
                          </p>
                        ),
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}

      {/* 프리미엄: 1·2·3순위 비교 — 후보 카드가 있으면 중복 생략 */}
      {isPremium &&
        !useEvidenceLayout &&
        alternativeTypes &&
        (alternativeTypes.whyFirst?.trim() ||
          alternativeTypes.first?.mbtiType ||
          alternativeTypes.second?.mbtiType ||
          alternativeTypes.third?.mbtiType ||
          alternativeTypes.distinction?.trim()) && (
        <GlassCard animate delay={3} className="mb-4">
          <h3 className="font-extrabold text-gray-900 mb-2 flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center text-sm"
              style={{ background: "#DDD6FE" }}
            >
              🔀
            </span>
            헷갈릴 수 있는 유형 비교
          </h3>
          <p className="text-[11px] text-gray-500 mb-3">
            왜 {mbtiType}인지, 비슷한 다른 유형은 왜 아닌지 정리했어요.
          </p>
          {alternativeTypes.first?.mbtiType &&
            alternativeTypes.first.mbtiType.length === 4 &&
            alternativeTypes.first.mbtiType !== mbtiType && (
            <div className="rounded-2xl p-3 mb-3 bg-violet-50/50 border border-violet-100">
              <p className="text-xs font-black text-violet-900 mb-1">
                가장 가까웠던 다른 유형
              </p>
              <p className="text-lg font-black tracking-widest text-gray-900">
                {alternativeTypes.first.mbtiType}
              </p>
              {alternativeTypes.first?.oneLiner?.trim() && (
                <p className="text-xs text-gray-700 mt-1">
                  {alternativeTypes.first.oneLiner}
                </p>
              )}
            </div>
          )}
          {alternativeTypes.second?.mbtiType &&
            alternativeTypes.second.mbtiType.length === 4 &&
            alternativeTypes.second.mbtiType !== mbtiType && (
            <div className="mb-3 p-3 rounded-2xl bg-white/40 border border-white/60">
              <p className="text-xs font-bold text-gray-800 mb-1">
                2순위 후보 · {alternativeTypes.second.mbtiType}{" "}
                <span className="font-normal text-gray-500">
                  ({getMbtiMeta(alternativeTypes.second.mbtiType)?.title})
                </span>
              </p>
              {alternativeTypes.second.shared?.trim() && (
                <p className="text-[11px] text-gray-600 mb-1">
                  공통점: {alternativeTypes.second.shared}
                </p>
              )}
              {alternativeTypes.second.difference?.trim() && (
                <p className="text-[11px] text-violet-800">
                  최종에서 밀린 이유: {alternativeTypes.second.difference}
                </p>
              )}
            </div>
          )}
          {alternativeTypes.third?.mbtiType &&
            alternativeTypes.third.mbtiType.length === 4 &&
            alternativeTypes.third.mbtiType !== mbtiType && (
            <div className="mb-3 p-3 rounded-2xl bg-white/30 border border-white/50">
              <p className="text-xs font-bold text-gray-800 mb-1">
                3순위 후보 · {alternativeTypes.third.mbtiType}{" "}
                <span className="font-normal text-gray-500">
                  ({getMbtiMeta(alternativeTypes.third.mbtiType)?.title})
                </span>
              </p>
              {alternativeTypes.third.shared?.trim() && (
                <p className="text-[11px] text-gray-600 mb-1">
                  공통점: {alternativeTypes.third.shared}
                </p>
              )}
              {alternativeTypes.third.difference?.trim() && (
                <p className="text-[11px] text-violet-800">
                  최종에서 밀린 이유: {alternativeTypes.third.difference}
                </p>
              )}
            </div>
          )}
          {alternativeTypes.whyFirst?.trim() && (
            <div className="border-t border-violet-100 pt-3">
              <p className="text-sm font-extrabold text-violet-900 mb-2">
                <mark className="hl-mark">최종 선택 이유</mark>
              </p>
              <ReadableBlock
                text={alternativeTypes.whyFirst}
                compact
                className="text-sm text-gray-800 read-body-p--scan"
              />
            </div>
          )}
          {!alternativeTypes.whyFirst?.trim() &&
            alternativeTypes.distinction?.trim() && (
            <ReadableBlock
              text={alternativeTypes.distinction}
              compact
              className="text-sm text-gray-700 read-body-p--scan"
            />
          )}
        </GlassCard>
      )}

      {/* 프리미엄: 추가 인용 (보조) */}
      {isPremium && quotedInsights.length > 0 && (
        <GlassCard animate delay={2} className="mb-4">
          <h3 className="font-extrabold text-gray-900 mb-3 flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center text-sm"
              style={{ background: "#E0E7FF" }}
            >
              💬
            </span>
            추가 대화 인용
          </h3>
          <p className="text-[11px] text-gray-500 mb-3">
            지표 근거와 함께 보면 좋아요. 실명·전화번호 등은 가명 처리했을 수 있어요.
          </p>
          <div className="space-y-3">
            {quotedInsights.map((q, i) => (
              <div
                key={i}
                className="rounded-2xl p-3 bg-white/40 border border-white/50"
              >
                <p className="text-xs text-gray-800 font-medium italic mb-1">
                  &ldquo;{q.quote}&rdquo;
                </p>
                {q.note && (
                  <p className="text-[11px] text-gray-600">→ {q.note}</p>
                )}
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* 프리미엄: 관계·소통 (실전형) */}
      {isPremium &&
        relationshipAndCommunication &&
        (relationshipAndCommunication.summary?.trim() ||
          relationshipAndCommunication.whenInterested?.trim() ||
          relationshipAndCommunication.whenUncomfortable?.trim() ||
          relationshipAndCommunication.whenClose?.trim() ||
          relationshipAndCommunication.inConflict?.trim() ||
          relationshipAndCommunication.replyAndEmoji?.trim() ||
          relationshipAndCommunication.contactPreference?.trim() ||
          relationshipAndCommunication.tips?.length > 0) && (
        <GoldAccordion
          idPrefix="relationship"
          open={relationshipAccordionOpen}
          onToggle={() =>
            setRelationshipAccordionOpen((v) => !v)
          }
          title={
            <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2 leading-snug">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base"
                style={{ background: "#FBCFE8" }}
              >
                💕
              </span>
              관계·소통 스타일
            </h3>
          }
        >
          <GlassCard animate delay={2} className="w-full !shadow-none">
            {relationshipAndCommunication.summary?.trim() && (
              <div className="mb-5">
                <ReadableBlock
                  text={relationshipAndCommunication.summary}
                  className="text-base text-gray-800 read-body-p--scan"
                />
              </div>
            )}
            {[
              {
                k: "whenInterested",
                label: "호감이 있을 때",
                v: relationshipAndCommunication.whenInterested,
              },
              {
                k: "whenUncomfortable",
                label: "불편할 때",
                v: relationshipAndCommunication.whenUncomfortable,
              },
              {
                k: "whenClose",
                label: "친해졌을 때",
                v: relationshipAndCommunication.whenClose,
              },
              {
                k: "inConflict",
                label: "갈등·싸움",
                v: relationshipAndCommunication.inConflict,
              },
              {
                k: "replyAndEmoji",
                label: "답장·이모티콘·말투",
                v: relationshipAndCommunication.replyAndEmoji,
              },
              {
                k: "contactPreference",
                label: "연락 선호",
                v: relationshipAndCommunication.contactPreference,
              },
            ]
              .filter((x) => x.v?.trim())
              .map((x) => (
                <div
                  key={x.k}
                  className="mb-4 last:mb-0 rounded-2xl border border-pink-100/80 bg-pink-50/40 p-4"
                >
                  <p className="mb-2 text-sm font-extrabold text-pink-900">
                    {x.label}
                  </p>
                  <ReadableBlock
                    text={x.v}
                    compact
                    className="text-sm text-gray-800 read-body-p--scan"
                  />
                </div>
              ))}
            {relationshipAndCommunication.tips?.length > 0 && (
              <div className="mt-4 border-t border-pink-100/60 pt-1">
                <p className="mb-3 text-sm font-bold text-gray-700">
                  <mark className="hl-mark">연락·만남</mark> 전에 참고하면 좋아요
                </p>
                <ul className="space-y-3">
                  {relationshipAndCommunication.tips.map((t, i) => (
                    <li key={i}>
                      <div className="flex items-start gap-2.5">
                        <span className="shrink-0 pt-0.5 font-bold text-pink-500">
                          ✓
                        </span>
                        <div className="read-li-long read-li-long--pink min-w-0 flex-1">
                          <ReadableBlock
                            text={String(t)}
                            compact
                            className="text-sm text-gray-700 read-body-p--scan"
                          />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </GlassCard>
        </GoldAccordion>
      )}

      {/* 프리미엄: 실전 소통 팁 */}
      {isPremium &&
        practicalTips &&
        (practicalTips.emotionVsDirect?.trim() ||
          practicalTips.effectiveCommunication?.length > 0 ||
          practicalTips.whenHurt?.length > 0 ||
          practicalTips.conflictAvoid?.length > 0 ||
          practicalTips.scheduling?.length > 0) && (
        <GoldAccordion
          idPrefix="practical"
          open={practicalAccordionOpen}
          onToggle={() =>
            setPracticalAccordionOpen((v) => !v)
          }
          title={
            <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2 leading-snug">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base"
                style={{ background: "#6EE7B7" }}
              >
                ✅
              </span>
              실전 소통 가이드
            </h3>
          }
        >
          <GlassCard
            animate
            delay={2}
            className="w-full border border-emerald-100 bg-emerald-50/20 !shadow-none"
          >
            {practicalTips.emotionVsDirect?.trim() && (
              <div className="mb-4 rounded-xl bg-white/50 p-3">
                <p className="mb-2 text-sm font-extrabold text-emerald-900">
                  <mark className="hl-mark">감정</mark> vs{" "}
                  <mark className="hl-mark">핵심</mark>
                </p>
                <ReadableBlock
                  text={practicalTips.emotionVsDirect}
                  compact
                  className="text-sm text-gray-800 read-body-p--scan"
                />
              </div>
            )}
            {[
              {
                title: "이렇게 말하면 잘 통할 수 있어요",
                items: practicalTips.effectiveCommunication,
              },
              { title: "서운함을 전할 때", items: practicalTips.whenHurt },
              {
                title: "갈등 시 피하면 좋은 방식",
                items: practicalTips.conflictAvoid,
              },
              { title: "약속·일정·제안", items: practicalTips.scheduling },
            ]
              .filter((s) => s.items?.length > 0)
              .map((s) => (
                <div key={s.title} className="mb-4 last:mb-0">
                  <p className="mb-2 text-sm font-extrabold text-emerald-900">
                    {s.title}
                  </p>
                  <ul className="space-y-2.5">
                    {s.items.map((line, i) => (
                      <li key={i}>
                        <div className="flex items-start gap-2">
                          <span className="shrink-0 font-bold text-emerald-700">
                            •
                          </span>
                          <div className="read-li-long read-li-long--emerald min-w-0 flex-1">
                            <ReadableBlock
                              text={String(line)}
                              compact
                              className="text-sm text-gray-700 read-body-p--scan"
                            />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </GlassCard>
        </GoldAccordion>
      )}

      {/* 프리미엄: 일·학습·협업 — 골드 아코디언 (관계·실전과 동일 패턴) */}
      {isPremium &&
        workAndRoutine &&
        (workAndRoutine.summary?.trim() ||
          (Array.isArray(workAndRoutine.tips) &&
            workAndRoutine.tips.length > 0)) && (
        <GoldAccordion
          idPrefix="work-routine"
          open={workRoutineAccordionOpen}
          onToggle={() =>
            setWorkRoutineAccordionOpen((v) => !v)
          }
          title={
            <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2 leading-snug">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base"
                style={{ background: "#BFDBFE" }}
              >
                💼
              </span>
              일·학습·협업
            </h3>
          }
        >
          <GlassCard animate delay={2} className="w-full !shadow-none">
            {workAndRoutine.summary?.trim() && (
              <div className="mb-5">
                <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-sky-900/75">
                  업무·학습에서의 스타일
                </p>
                <div className="rounded-xl border border-sky-100/90 bg-sky-50/35 p-4">
                  <ReadableBlock
                    text={workAndRoutine.summary}
                    className="text-[15px] leading-relaxed text-gray-800 read-body-p--scan"
                  />
                </div>
              </div>
            )}
            {workAndRoutine.tips?.length > 0 && (
              <div
                className={
                  workAndRoutine.summary?.trim()
                    ? "border-t border-sky-100/80 pt-4"
                    : ""
                }
              >
                <p className="mb-3 text-sm font-bold text-gray-800">
                  <mark className="hl-mark">협업·학습</mark>할 때 이렇게 맞춰
                  보세요
                </p>
                <ul className="space-y-3">
                  {workAndRoutine.tips.map((t, i) => (
                    <li
                      key={i}
                      className="rounded-xl border border-sky-100/80 border-l-[3px] border-l-sky-500 bg-sky-50/55 py-2.5 pl-3 pr-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="shrink-0 pt-0.5 font-bold text-sky-600">
                          •
                        </span>
                        <div className="min-w-0 flex-1">
                          <ReadableBlock
                            text={String(t)}
                            compact
                            className="text-sm leading-relaxed text-gray-800 read-body-p--scan"
                          />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </GlassCard>
        </GoldAccordion>
      )}

      {/* 대화 + 프로필 요약 — 관찰 특징 블록이 있으면 생략 */}
      {(isPremium || isMulti) &&
        !useEvidenceLayout &&
        highlights &&
        Object.keys(highlights).length > 0 && (
        <div className="grid grid-cols-2 gap-3 mb-4 anim-slide-up delay-2">
          <GlassCard className="!p-4">
            <p className="text-xs font-extrabold text-gray-700 mb-2">
              💬 대화 분석
            </p>
            {(isPremium
              ? highlights.chatPatterns ?? []
              : (highlights.chatPatterns ?? []).slice(0, 2)
            ).map((t) => (
              <p key={String(t)} className="text-xs text-gray-500 mb-1">
                • {t}
              </p>
            ))}
          </GlassCard>
          <GlassCard className="!p-4">
            <p className="text-xs font-extrabold text-gray-700 mb-2">
              👤 프로필 분석
            </p>
            {profile ? (
              <>
                <p className="text-xs text-gray-500 mb-1">• {profile.mood}</p>
                <p className="text-xs text-gray-500">• {profile.status}</p>
              </>
            ) : (
              <p className="text-xs text-gray-400">
                {highlights.profileAnalysis || "프로필 분석 없음"}
              </p>
            )}
          </GlassCard>
        </div>
      )}

      {/* 입력 메모 */}
      {hasMemo && memo && (
        <GlassCard animate delay={2} className="mb-4">
          <h3 className="font-extrabold text-gray-900 mb-3 flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center text-sm"
              style={{ background: "#FEE500" }}
            >
              ✏️
            </span>
            입력하신 정보
          </h3>
          <div className="bg-white/40 rounded-2xl p-3">
            <ReadableBlock
              text={memo}
              compact
              className="text-sm text-gray-600 read-body-p--scan"
            />
          </div>
        </GlassCard>
      )}

      {/* 주요 말투 특징 — 관찰 목록과 겹치면 생략 */}
      {traits &&
        traits.length > 0 &&
        !(useEvidenceLayout && observedList.length > 0) && (
        <GlassCard animate delay={3} className="mb-4">
          <h3 className="font-extrabold text-gray-900 mb-4 flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center text-sm"
              style={{ background: "#FEE500" }}
            >
              💬
            </span>
            주요 말투 특징
          </h3>
          <div className="space-y-2.5">
            {traits.map((trait, i) => (
              <div
                key={trait}
                className="flex items-center gap-3 p-3 rounded-2xl bg-white/30 anim-slide-up"
                style={{ animationDelay: `${0.3 + i * 0.08}s`, opacity: 0 }}
              >
                <div
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 text-white"
                  style={{ background: color }}
                >
                  {i + 1}
                </div>
                <span className="text-sm text-gray-700 font-medium">
                  {typeof trait === "object" ? JSON.stringify(trait) : String(trait)}
                </span>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* 프로필 분석 상세 (종합 모드 또는 프리미엄) */}
      {(isPremium || isMulti) && profile && (
        <GlassCard animate delay={4} className="mb-4">
          <h3 className="font-extrabold text-gray-900 mb-4 flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center text-sm"
              style={{ background: "#A29BFE" }}
            >
              👤
            </span>
            프로필 분위기 분석
          </h3>
          <div className="space-y-2.5 mb-4">
            {[
              { label: "전체 무드", value: profile.mood, icon: "🌈" },
              { label: "상태 메시지 스타일", value: profile.status, icon: "✍️" },
              { label: "배경 이미지 취향", value: profile.bg, icon: "🖼️" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-start gap-3 p-3 rounded-2xl"
                style={{ background: "rgba(237,233,254,0.6)" }}
              >
                <span className="flex-shrink-0 mt-0.5 text-lg">
                  {item.icon}
                </span>
                <div>
                  <p className="text-xs font-bold text-purple-500 mb-0.5">
                    {item.label}
                  </p>
                  <p className="text-sm text-gray-700 font-medium">
                    {item.value}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-white/30 flex items-center gap-3">
            <span className="text-xs font-extrabold text-gray-700 whitespace-nowrap">
              ✨ 첫인상 점수
            </span>
            <div className="flex-1 h-2.5 bg-gray-100/60 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-1000"
                style={{
                  width: `${profile.score}%`,
                  background: "linear-gradient(90deg,#A29BFE,#7C3AED)",
                }}
              />
            </div>
            <span className="text-xl font-black" style={{ color: "#7C3AED" }}>
              {profile.score}
            </span>
          </div>
        </GlassCard>
      )}

      {/* 충돌 표시 */}
      {conflicts && conflicts.length > 0 && (
        <GlassCard animate delay={4} className="mb-4">
          <h3 className="font-extrabold text-gray-900 mb-3 flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center text-sm"
              style={{ background: "#FDE68A" }}
            >
              ⚠️
            </span>
            지표 간 충돌 발견
          </h3>
          {conflicts.map((c, i) => (
            <p key={i} className="text-xs text-amber-700 mb-1">
              • {typeof c === "object" ? (c.description || c.indicator || JSON.stringify(c)) : String(c)}
            </p>
          ))}
        </GlassCard>
      )}

      {/* 프리미엄: 오판 가능성 · 분석 한계 — 근거 블록에 한계를 넣었으면 생략 */}
      {isPremium &&
        !showAnalysisAboutBlock &&
        (cautionAndMisread?.points?.length > 0 ||
          analysisLimitations?.points?.length > 0 ||
          (typeof analysisLimitations === "string" &&
            analysisLimitations.trim())) && (
        <GlassCard animate delay={4} className="mb-4 border border-amber-200/80">
          <h3 className="font-extrabold text-gray-900 mb-3 flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center text-sm"
              style={{ background: "#FEF3C7" }}
            >
              🧭
            </span>
            오판 가능성 · 이 분석의 한계
          </h3>
          <p className="text-[11px] text-amber-950/90 mb-2">
            숨기지 않고 적어 두었어요. 오히려 이런 설명이 있을 때 분석을 더 믿을 수 있답니다.
          </p>
          <ul className="space-y-1.5">
            {[
              ...(cautionAndMisread?.points ?? []),
              ...(analysisLimitations?.points ?? []),
            ].map((p, i) => (
              <li key={i} className="text-xs text-amber-900 leading-relaxed">
                • {p}
              </li>
            ))}
          </ul>
          <p className="text-[10px] text-gray-600 mt-3">
            프로필 이미지·배경은 분위기 참고용이며, 결정적 근거는 대화 텍스트입니다.
          </p>
        </GlassCard>
      )}

      {/* 주의사항 — 본문 대비 선명한 대비색 */}
      <div
        className="rounded-2xl p-4 mb-5 anim-slide-up delay-5 border border-amber-400/90 bg-amber-50 shadow-sm"
      >
        <p className="text-sm font-extrabold text-amber-950 mb-1.5">
          ⚠️ 주의사항
        </p>
        <p className="text-sm text-gray-900 leading-relaxed font-medium">
          이 분석은 재미를 위한 것으로, 실제 MBTI와 다를 수 있어요. 사람의
          성격은 하나의 도구로 단정지을 수 없답니다.
        </p>
      </div>

      {/* 액션 버튼 — 프리미엄 유도보다 위: 다시 분석 / 공유 */}
      <div className="flex gap-3 anim-slide-up delay-6 mb-6">
        <button
          onClick={onReset}
          className="flex-1 py-4 rounded-2xl font-bold text-gray-700 glass border border-white/40 active:scale-95 transition-transform text-sm"
        >
          다시 분석하기
        </button>
        <button
          className="flex-1 py-4 rounded-2xl font-bold text-gray-900 active:scale-95 transition-transform text-sm shadow-lg"
          style={{ background: "#FEE500" }}
          onClick={() => {
            const shareLine = oneLineConclusion?.trim()
              ? `${targetName || "이 사람"}은 ${mbtiType}. "${oneLineConclusion.trim()}"`
              : `${targetName || "이 사람"}의 MBTI는 ${mbtiType} (${title})!`;
            if (navigator.share) {
              navigator.share({
                title: `${mbtiType} — 카톡 MBTI 스캐너`,
                text: `${shareLine} — 카톡 MBTI 스캐너`,
                url: window.location.href,
              }).catch(() => {});
            } else {
              navigator.clipboard.writeText(
                `${shareLine} — 카톡 MBTI 스캐너`,
              );
              alert("결과가 클립보드에 복사되었어요!");
            }
          }}
        >
          결과 공유하기 🔗
        </button>
      </div>

      {/* Free → Premium 유도 (화면 최하단: 후킹 멘트 → CTA) */}
      {!isPremium && typeof onGoPremium === "function" && (
        <div className="anim-slide-up delay-6 pt-2 border-t border-white/25">
          <div
            className="rounded-2xl p-4 mb-4"
            style={{
              background:
                "linear-gradient(145deg, rgba(124,58,237,0.08), rgba(254,229,0,0.12))",
              border: "1px solid rgba(124,58,237,0.2)",
            }}
          >
            <p className="text-sm font-extrabold text-gray-900 mb-2 leading-snug">
              무료는 캡처 1장{" "}
              <span className="text-amber-900">맛보기</span>예요. "호감인지
              예의인지"는 여러 장의 흐름을 봐야 갈려요.
            </p>
            <p className="text-sm text-gray-800 leading-relaxed mb-2">
              프리미엄은{" "}
              <span className="font-bold text-purple-900">
                답장 텐션·호감 신호·이 사람 공략법
              </span>
              까지, 카톡 여러 장(최대 5장) 기준으로 한 번에 정리해 드려요.
            </p>
            <p className="text-[11px] text-gray-600 leading-relaxed">
              아래 버튼을 누르면 프리미엄 탭으로 이동한 뒤 결제하고 리포트를 받을 수
              있어요.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoPremium}
            className="w-full py-4 rounded-2xl font-extrabold text-sm text-gray-900 shadow-lg active:scale-[0.99] transition-transform border-2 border-purple-200"
            style={{
              background:
                "linear-gradient(135deg, rgba(162,155,254,0.45), rgba(167,139,250,0.28))",
            }}
          >
            💘 이 사람 속마음까지 보기 (프리미엄)
          </button>
          <p className="text-[11px] text-center text-gray-400 mt-2.5 px-1">
            답장 텐션·호감 신호·공략 치트키는 프리미엄에서 열려요
          </p>
        </div>
      )}
    </div>
  );
}
