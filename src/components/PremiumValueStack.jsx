"use client";

import { useState } from "react";
import TemperatureGauge from "./TemperatureGauge";
import {
  buildSignalChips,
  computeReportQuality,
  normalizeSignalMetrics,
  resolveAttractionTemperature,
  verdictTone,
} from "@/lib/some-signals";

/** 대사 인용 목록 — 캡처에서 그대로 가져온 말을 눈에 띄게 보여준다 */
function QuoteList({ quotes = [] }) {
  const list = Array.isArray(quotes) ? quotes.filter(Boolean).slice(0, 4) : [];
  if (!list.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {list.map((q, i) => (
        <span
          key={i}
          className="text-[11.5px] font-extrabold text-gray-900 rounded-lg px-2 py-1"
          style={{ background: "rgba(254,229,0,0.35)", border: "1px solid rgba(232,120,10,0.25)" }}
        >
          “{q}”
        </span>
      ))}
    </div>
  );
}

/**
 * 유료 리포트 상단 — '돈 낸 이유'가 바로 보이는 블록.
 * 순서: ① 온도 + 판정 ② 캡처 지표(+여지/회피)
 *       ③ 유료 4섹션 — ① 그 모순의 진짜 이유 / ② 취향 & 지뢰 / ③ 실전 행동 가이드(메인) / ④ 절대 밟으면 안 되는 행동 1~2
 * 구버전 결과(trueFeelings·copyPasteReplies·timingPlan 등만 있는 경우)는 옛 레이아웃으로 폴백한다.
 */
export default function PremiumValueStack({ result, targetName, testMode = false }) {
  const [copied, setCopied] = useState(-1);
  if (!result) return null;

  const temp = resolveAttractionTemperature(result);
  const chips = buildSignalChips(result);
  const metrics = normalizeSignalMetrics(result.signalMetrics);
  const verdict = result.verdict;
  const tone = verdictTone(verdict?.label);

  const contradiction = result.contradictionReveal;
  const taste = result.tasteAndLandmines;
  const actionGuide = result.actionGuide;
  const neverDoList = Array.isArray(result.neverDoList)
    ? result.neverDoList
    : result.neverDo
      ? [result.neverDo]
      : [];

  /** 신규 4섹션 중 하나라도 있으면 새 레이아웃 */
  const hasNewCore = Boolean(contradiction || taste || actionGuide);

  /** ---- 구버전 결과 호환용 필드 ---- */
  const trueFeelings = Array.isArray(result.trueFeelings) ? result.trueFeelings : [];
  const replies = Array.isArray(result.copyPasteReplies) ? result.copyPasteReplies : [];
  const deepDive = result.situationDeepDive;
  const legacyNeverDo = result.neverDo;
  const timing = result.timingPlan;
  const showLegacyFallback =
    !hasNewCore &&
    (trueFeelings.length > 0 ||
      deepDive ||
      replies.length > 0 ||
      legacyNeverDo ||
      timing);

  const who = targetName?.trim() || "이 사람";
  const quality = testMode ? computeReportQuality(result) : null;

  const copyText = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(idx);
      window.setTimeout(() => setCopied(-1), 1600);
    } catch {
      setCopied(-2);
    }
  };

  return (
    <div className="space-y-3 mb-5 break-keep">
      {/* 🧪 프리뷰 테스트 모드 — Eval 채점용 미니 바 */}
      {testMode && quality && (
        <div
          className="rounded-xl px-3 py-2 text-[11px] font-bold flex flex-wrap items-center gap-x-2 gap-y-1"
          style={{
            background: "rgba(124,58,237,0.08)",
            border: "1px dashed rgba(124,58,237,0.45)",
            color: "#4c1d95",
          }}
        >
          <span>🧪 채점 체크</span>
          <span>
            캡처 인용 <b>{quality.quoteCount}개</b>{" "}
            {quality.quoteMinOk ? "✓ (3개 이상)" : "⚠ (3개 미만)"}
          </span>
          <span>
            4섹션 <b>{quality.sectionsFilled}/{quality.sectionsTotal}</b>
          </span>
        </div>
      )}

      {/* ① 온도 + 판정 */}
      <div
        className="anim-slide-up rounded-[1.5rem] p-5 relative overflow-hidden"
        style={{
          background:
            "linear-gradient(155deg,#FFFDF6 0%,#FFF2CF 55%,#FFE1D2 100%)",
          border: "1px solid rgba(232,120,10,0.20)",
          boxShadow: "0 12px 34px rgba(232,120,10,0.14)",
        }}
      >
        <div className="flex items-center justify-between mb-2">
          <p className="text-[11px] font-extrabold tracking-wide" style={{ color: "#8a6a2f" }}>
            💘 {who} 호감 온도 · 판정
          </p>
          <span className="text-[9px] font-bold" style={{ color: "#a98d4f" }}>
            캡처 지표 기반
          </span>
        </div>

        <div className="flex items-center gap-3">
          <TemperatureGauge value={temp.value} size="md" />
          <div className="min-w-0 flex-1">
            {verdict?.label && (
              <span
                className="inline-flex items-center text-[12px] font-black px-2.5 py-1 rounded-full mb-1.5"
                style={{
                  color: tone.color,
                  background: tone.bg,
                  border: `1px solid ${tone.border}`,
                }}
              >
                {verdict.label}
              </span>
            )}
            <p className="text-[15px] font-extrabold text-gray-900 leading-snug">
              {verdict?.headline?.trim() || result.oneLineConclusion?.trim() || ""}
            </p>
            {verdict?.oneLine?.trim() && (
              <p className="mt-1 text-[11.5px] text-gray-600 leading-relaxed">
                {verdict.oneLine}
              </p>
            )}
          </div>
        </div>

        {result.temperatureReason?.trim() && (
          <p className="mt-2.5 text-[11px] text-gray-600 leading-relaxed">
            온도 계산: {result.temperatureReason.trim()}
          </p>
        )}

        {verdict?.evidence?.length > 0 && (
          <ul className="mt-2.5 space-y-1">
            {verdict.evidence.slice(0, 3).map((e, i) => (
              <li key={i} className="text-[11.5px] text-gray-700 leading-snug">
                <span className="text-amber-700 font-bold">근거 {i + 1}</span> · {e}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ② 캡처 지표 */}
      {chips.length > 0 && (
        <div className="anim-slide-up rounded-2xl p-3.5"
          style={{ background: "rgba(255,255,255,0.8)", border: "1px solid rgba(200,180,150,0.3)" }}>
          <p className="text-[11px] font-extrabold text-gray-700 mb-2">
            📊 캡처에서 센 지표 <span className="font-bold text-gray-400">(이 숫자로 판정했어요)</span>
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {chips.map((c) => (
              <div key={c.key} className="rounded-xl bg-amber-50/60 px-2.5 py-1.5">
                <p className="text-[9.5px] font-bold text-gray-400">
                  {c.icon} {c.label}
                </p>
                <p className="text-[12px] font-extrabold text-gray-800 truncate">{c.value}</p>
                {c.hint && (
                  <p className="text-[9.5px] text-gray-500 truncate">{c.hint}</p>
                )}
              </div>
            ))}
          </div>
          {(metrics?.openness?.length > 0 || metrics?.avoidance?.length > 0) && (
            <div className="mt-2 grid grid-cols-1 gap-1.5">
              {metrics.openness.length > 0 && (
                <div className="rounded-xl bg-emerald-50/70 px-2.5 py-1.5">
                  <p className="text-[9.5px] font-extrabold text-emerald-700">여지 신호</p>
                  <p className="text-[11px] text-gray-700 leading-snug">
                    {metrics.openness.join(" / ")}
                  </p>
                </div>
              )}
              {metrics.avoidance.length > 0 && (
                <div className="rounded-xl bg-blue-50/70 px-2.5 py-1.5">
                  <p className="text-[9.5px] font-extrabold text-blue-700">회피 신호</p>
                  <p className="text-[11px] text-gray-700 leading-snug">
                    {metrics.avoidance.join(" / ")}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===== 유료 4섹션 (신규) ===== */}

      {/* ① 그 모순의 진짜 이유 — 속마음 해부 */}
      {contradiction && (
        <div
          className="anim-slide-up rounded-2xl p-4"
          style={{
            background: "linear-gradient(155deg,#FFFDF7,#FFF3DC)",
            border: "1.5px solid rgba(232,120,10,0.30)",
          }}
        >
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full text-white" style={{ background: "#e8780a" }}>
              ①
            </span>
            <h3 className="text-[14px] font-extrabold text-gray-900">
              그 모순의 진짜 이유
            </h3>
          </div>
          <p className="text-[10.5px] text-gray-500 mb-2.5">
            겉으로 보이는 태도 vs 진짜 속마음 — 캡처 대사로 해부했어요
          </p>

          {contradiction.contradiction && (
            <p className="text-[14.5px] font-extrabold text-gray-900 leading-snug">
              {contradiction.contradiction}
            </p>
          )}
          {contradiction.evidenceQuotes?.length > 0 && (
            <QuoteList quotes={contradiction.evidenceQuotes} />
          )}
          {contradiction.surface && (
            <div className="mt-3 rounded-xl bg-white/80 px-3 py-2 border border-amber-200/60">
              <p className="text-[9.5px] font-extrabold text-amber-700 mb-0.5">겉으로 보이는 건</p>
              <p className="text-[12px] text-gray-800 leading-relaxed whitespace-pre-wrap">
                {contradiction.surface}
              </p>
            </div>
          )}
          {contradiction.truth && (
            <div className="mt-2 rounded-xl px-3 py-2" style={{ background: "rgba(254,229,0,0.22)" }}>
              <p className="text-[9.5px] font-extrabold text-rose-700 mb-0.5">진짜 속마음 해부</p>
              <p className="text-[12.5px] font-semibold text-gray-900 leading-relaxed whitespace-pre-wrap">
                {contradiction.truth}
              </p>
            </div>
          )}
          {contradiction.truthLines?.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] font-extrabold text-amber-700 mb-1">
                상대 진짜 속마음 3줄
              </p>
              <ol className="space-y-1.5">
                {contradiction.truthLines.map((line, i) => (
                  <li key={i} className="flex gap-2 text-[12px] text-gray-800 leading-relaxed">
                    <span
                      className="shrink-0 w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center text-white mt-0.5"
                      style={{ background: "#e8780a" }}
                    >
                      {i + 1}
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      {/* ② 이 사람 취향 & 지뢰 */}
      {taste && (taste.likes?.length > 0 || taste.dislikes?.length > 0) && (
        <div
          className="anim-slide-up rounded-2xl p-4"
          style={{ background: "rgba(255,255,255,0.9)", border: "1.5px solid rgba(232,120,10,0.22)" }}
        >
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full text-white" style={{ background: "#e8780a" }}>
              ②
            </span>
            <h3 className="text-[14px] font-extrabold text-gray-900">
              이 사람 취향 &amp; 지뢰
            </h3>
          </div>
          <p className="text-[10.5px] text-gray-500 mb-3">
            좋아할 확률 높은 것 vs 싫어할 확률 높은 것
          </p>

          <div className="space-y-3">
            {taste.likes?.length > 0 && (
              <div className="rounded-xl px-3 py-2.5" style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.22)" }}>
                <p className="text-[11px] font-extrabold text-emerald-800 mb-1.5">
                  💚 좋아할 확률 높은 것
                </p>
                <ul className="space-y-2">
                  {taste.likes.map((it, i) => (
                    <li key={i} className="text-[12px] leading-relaxed">
                      <p className="font-extrabold text-gray-900">{it.trait}</p>
                      {it.why && <p className="text-[11.5px] text-gray-700 mt-0.5">{it.why}</p>}
                      {it.quote && (
                        <p className="text-[11px] font-bold text-emerald-800 mt-0.5">“{it.quote}”</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {taste.dislikes?.length > 0 && (
              <div className="rounded-xl px-3 py-2.5" style={{ background: "rgba(244,63,94,0.07)", border: "1px solid rgba(244,63,94,0.22)" }}>
                <p className="text-[11px] font-extrabold text-rose-800 mb-1.5">
                  💣 싫어할 확률 높은 것 (지뢰)
                </p>
                <ul className="space-y-2">
                  {taste.dislikes.map((it, i) => (
                    <li key={i} className="text-[12px] leading-relaxed">
                      <p className="font-extrabold text-gray-900">{it.trait}</p>
                      {it.why && <p className="text-[11.5px] text-gray-700 mt-0.5">{it.why}</p>}
                      {it.quote && (
                        <p className="text-[11px] font-bold text-rose-800 mt-0.5">“{it.quote}”</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ③ 실전 행동 가이드 — 이 리포트의 메인 */}
      {actionGuide && (
        <div
          className="anim-slide-up rounded-2xl p-4 relative overflow-hidden"
          style={{
            background: "linear-gradient(160deg,#FFF8E1 0%,#FFE9A8 55%,#FFD9C7 100%)",
            border: "2px solid rgba(232,120,10,0.35)",
            boxShadow: "0 10px 28px rgba(232,120,10,0.16)",
          }}
        >
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full text-white" style={{ background: "#e8780a" }}>
              ③
            </span>
            <h3 className="text-[15px] font-extrabold text-gray-900">
              실전 행동 가이드
            </h3>
            <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-white/80 text-amber-800 border border-amber-200">
              이 리포트의 핵심
            </span>
          </div>
          <p className="text-[10.5px] text-amber-900/80 mb-3">
            앞으로 며칠간 유리한 포지션 · 연락 템포 · 추천 액션
          </p>

          {actionGuide.position && (
            <div className="rounded-xl bg-white/80 px-3 py-2.5 border border-amber-200/70">
              <p className="text-[9.5px] font-extrabold text-amber-700 mb-0.5">
                🏹 지금 나에게 유리한 포지션
              </p>
              <p className="text-[12.5px] font-bold text-gray-900 leading-relaxed whitespace-pre-wrap">
                {actionGuide.position}
              </p>
            </div>
          )}

          {actionGuide.tempo && (
            <div className="mt-2 rounded-xl bg-white/80 px-3 py-2.5 border border-amber-200/70">
              <p className="text-[9.5px] font-extrabold text-amber-700 mb-0.5">
                ⏱ 연락 템포
              </p>
              <p className="text-[12px] text-gray-800 leading-relaxed whitespace-pre-wrap">
                {actionGuide.tempo}
              </p>
            </div>
          )}

          {actionGuide.actions?.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] font-extrabold text-amber-800 mb-1.5">
                추천 액션 (순서대로)
              </p>
              <ol className="space-y-2">
                {actionGuide.actions.map((a, i) => (
                  <li
                    key={i}
                    className="rounded-xl bg-white/85 px-3 py-2.5"
                    style={{ border: "1px solid rgba(232,120,10,0.18)" }}
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className="shrink-0 w-5 h-5 rounded-full text-[10px] font-extrabold flex items-center justify-center text-white mt-0.5"
                        style={{ background: "#e8780a" }}
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        {a.timing && (
                          <span className="inline-block text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 mb-1">
                            {a.timing}
                          </span>
                        )}
                        <p className="text-[12.5px] font-extrabold text-gray-900 leading-snug">
                          {a.do}
                        </p>
                        {a.why && (
                          <p className="mt-0.5 text-[11px] text-gray-600 leading-relaxed">
                            → {a.why}
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      {/* ④ 절대 밟으면 안 되는 행동 1~2 */}
      {neverDoList.length > 0 && (
        <div
          className="anim-slide-up rounded-2xl p-4"
          style={{ background: "rgba(255,241,242,0.92)", border: "1px solid rgba(220,38,38,0.24)" }}
        >
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full text-white" style={{ background: "#dc2626" }}>
              ④
            </span>
            <h3 className="text-[14px] font-extrabold text-rose-900">
              절대 밟으면 안 되는 행동 {neverDoList.length > 1 ? "1~2" : "1가지"}
            </h3>
          </div>
          <ol className="space-y-2.5">
            {neverDoList.map((n, i) => (
              <li
                key={i}
                className="rounded-xl bg-white/75 px-3 py-2.5"
                style={{ border: "1px solid rgba(220,38,38,0.14)" }}
              >
                <p className="text-[13px] font-extrabold text-gray-900 leading-snug">
                  {neverDoList.length > 1 ? `${i + 1}. ` : ""}
                  {n.action}
                </p>
                {n.why && (
                  <p className="mt-1 text-[11.5px] text-gray-700 leading-relaxed">
                    → {n.why}
                  </p>
                )}
                {n.alternative && (
                  <p className="mt-1.5 text-[11.5px] text-emerald-800 leading-relaxed rounded-lg bg-emerald-50/90 px-2.5 py-1.5">
                    대신 이렇게: {n.alternative}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* ===== 구버전 결과 호환 fallback (신규 4섹션이 전혀 없을 때만) ===== */}
      {showLegacyFallback && deepDive && (
        <div
          className="anim-slide-up rounded-2xl p-4"
          style={{ background: "linear-gradient(155deg,#FFFDF7,#FFF6E4)", border: "1.5px solid rgba(232,120,10,0.26)" }}
        >
          <h3 className="text-[13px] font-extrabold text-gray-900 mb-0.5">
            🔬 네가 적은 그 순간, 정밀 해부
          </h3>
          <p className="text-[10.5px] text-gray-500 mb-2.5">
            그 행동이 진짜 호감인지 매너·습관인지 갈라봤어요
          </p>
          {deepDive.moment && (
            <p className="text-[12.5px] font-extrabold text-gray-900 leading-snug rounded-xl bg-white/80 px-3 py-2 border border-amber-200/70">
              「{deepDive.moment}」
            </p>
          )}
          {deepDive.anatomy && (
            <p className="mt-2.5 text-[12px] text-gray-800 leading-relaxed whitespace-pre-wrap">
              {deepDive.anatomy}
            </p>
          )}
          {deepDive.truthLines?.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] font-extrabold text-amber-700 mb-1">
                상대 진짜 속마음 3줄
              </p>
              <ol className="space-y-1.5">
                {deepDive.truthLines.map((line, i) => (
                  <li key={i} className="flex gap-2 text-[12px] text-gray-800 leading-relaxed">
                    <span
                      className="shrink-0 w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center text-white mt-0.5"
                      style={{ background: "#e8780a" }}
                    >
                      {i + 1}
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      {showLegacyFallback && trueFeelings.length > 0 && (
        <div className="anim-slide-up rounded-2xl p-4"
          style={{ background: "rgba(255,255,255,0.88)", border: "1px solid rgba(232,120,10,0.18)" }}>
          <h3 className="text-[13px] font-extrabold text-gray-900 mb-0.5">
            💬 저 말, 진짜 속마음
          </h3>
          <p className="text-[10.5px] text-gray-500 mb-2.5">
            캡처에 있던 말 그대로 골랐어요
          </p>
          <ol className="space-y-2.5">
            {trueFeelings.map((f, i) => (
              <li
                key={i}
                className="rounded-xl px-3 py-2.5"
                style={{ background: "rgba(255,251,235,0.9)", border: "1px solid rgba(232,120,10,0.10)" }}
              >
                <p className="text-[12.5px] font-extrabold text-gray-900 leading-snug">
                  「{f.quote}」
                </p>
                <p className="mt-1 text-[12px] text-gray-800 leading-relaxed">
                  → {f.feeling}
                </p>
                {f.read && (
                  <p className="mt-1 text-[10.5px] text-gray-500 leading-relaxed">
                    {f.read}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {showLegacyFallback && replies.length > 0 && (
        <div className="anim-slide-up rounded-2xl p-4"
          style={{ background: "rgba(255,255,255,0.9)", border: "1px solid rgba(162,155,254,0.4)" }}>
          <h3 className="text-[13px] font-extrabold text-gray-900 mb-0.5">
            📤 내 MBTI 말투로 쓴 카톡 멘트 3선 (구버전 결과)
          </h3>
          <p className="text-[10.5px] text-gray-500 mb-2.5">
            그대로 복사해서 보내면 돼요 (탭하면 복사)
          </p>
          {result.replyToneNote?.trim() && (
            <p className="mb-2 text-[10.5px] font-bold text-violet-700 rounded-lg bg-violet-50/80 px-2.5 py-1.5">
              🗣 {result.replyToneNote.trim()}
            </p>
          )}
          <ul className="space-y-2">
            {replies.map((r, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => copyText(r.text, i)}
                  className="w-full text-left rounded-xl px-3 py-2.5 active:scale-[0.995] transition-transform"
                  style={{
                    background: copied === i ? "rgba(254,229,0,0.28)" : "rgba(245,243,255,0.85)",
                    border: "1px solid rgba(162,155,254,0.35)",
                  }}
                >
                  <div className="flex items-start gap-2">
                    <span className="text-[10px] font-extrabold text-violet-700 mt-0.5 shrink-0">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      {r.situation && (
                        <p className="text-[10px] font-bold text-violet-700">
                          {r.situation}
                        </p>
                      )}
                      <p className="text-[13px] font-extrabold text-gray-900 leading-snug mt-0.5">
                        “{r.text}”
                      </p>
                      {r.why && (
                        <p className="mt-1 text-[10.5px] text-gray-500 leading-relaxed">
                          {r.why}
                        </p>
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-violet-600 shrink-0 mt-0.5">
                      {copied === i ? "복사됨 ✓" : "복사"}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
          {copied === -2 && (
            <p className="mt-1.5 text-[10px] text-rose-600">
              복사가 안 됐어요. 문장을 길게 눌러 직접 복사해 주세요.
            </p>
          )}
        </div>
      )}

      {showLegacyFallback && legacyNeverDo && (
        <div className="anim-slide-up rounded-2xl p-4"
          style={{ background: "rgba(255,241,242,0.9)", border: "1px solid rgba(220,38,38,0.22)" }}>
          <h3 className="text-[13px] font-extrabold text-rose-900 mb-1.5">
            ⛔ 절대 하면 안 되는 1가지
          </h3>
          <p className="text-[13.5px] font-extrabold text-gray-900 leading-snug">
            {legacyNeverDo.action}
          </p>
          {legacyNeverDo.why && (
            <p className="mt-1.5 text-[11.5px] text-gray-700 leading-relaxed">{legacyNeverDo.why}</p>
          )}
          {legacyNeverDo.alternative && (
            <p className="mt-2 text-[11.5px] text-emerald-800 leading-relaxed rounded-lg bg-emerald-50/80 px-2.5 py-1.5">
              대신 이렇게: {legacyNeverDo.alternative}
            </p>
          )}
        </div>
      )}

      {showLegacyFallback && timing && (
        <div className="anim-slide-up rounded-2xl p-4"
          style={{ background: "rgba(255,255,255,0.9)", border: "1px solid rgba(232,120,10,0.2)" }}>
          <h3 className="text-[13px] font-extrabold text-gray-900 mb-1.5">
            ⏰ 공략 타이밍
          </h3>
          {timing.window && (
            <p className="text-[12.5px] font-extrabold text-amber-800 leading-snug">
              {timing.window}
            </p>
          )}
          {timing.steps?.length > 0 && (
            <ol className="mt-2 space-y-1.5">
              {timing.steps.map((s, i) => (
                <li key={i} className="flex gap-2 text-[11.5px] text-gray-700 leading-relaxed">
                  <span
                    className="shrink-0 w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center text-white mt-0.5"
                    style={{ background: "#e8780a" }}
                  >
                    {i + 1}
                  </span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          )}
          {timing.caution && (
            <p className="mt-2 text-[10.5px] text-gray-500 leading-relaxed">
              주의: {timing.caution}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
