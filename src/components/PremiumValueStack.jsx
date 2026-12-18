"use client";

import { useState } from "react";
import TemperatureGauge from "./TemperatureGauge";
import {
  computeReportQuality,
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
 * 유료 리포트 — 읽는 순서 그대로 3단 스토리.
 *   ① 결론 (상단 카드): 호감 온도 + 판정 한 줄 + 핵심 근거 (짧고 간결하게)
 *   ① 왜 저러는지 (속마음 해부): 겉으로 하는 말 vs 진짜 속마음 — 캡처 대사 인용 + 여지·회피·호칭 비대칭을 문장 안에 녹여 설명
 *   ② 그래서 난 어떡해 (당장 할 행동 & 지뢰): 유리한 포지션 → 당장 할 추천 행동 → 상대에게 먹히는 공략 포인트
 *      → 절대 밟으면 안 되는 지뢰(이 사람이 제일 싫어하는 지뢰 + 대신할 행동)
 *   마무리(한 줄 결론 + 요약·공유 카드)는 ResultScreen 이 이 컴포넌트 뒤에 이어서 렌더한다.
 * '캡처에서 센 지표' 박스와 독립 '이 사람 취향 & 지뢰' 섹션은 없앴다(무료 화면의 4칸 숫자 요약만 유지).
 * 구버전 결과(trueFeelings·copyPasteReplies·timingPlan 등만 있는 경우)는 옛 레이아웃으로 폴백한다.
 */
export default function PremiumValueStack({ result, targetName, testMode = false }) {
  const [copied, setCopied] = useState(-1);
  if (!result) return null;

  const temp = resolveAttractionTemperature(result);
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
  const likes = Array.isArray(taste?.likes) ? taste.likes.filter(Boolean).slice(0, 3) : [];
  const dislikes = Array.isArray(taste?.dislikes)
    ? taste.dislikes.filter(Boolean).slice(0, 3)
    : [];
  const hasHowBlock =
    Boolean(actionGuide) ||
    likes.length > 0 ||
    dislikes.length > 0 ||
    neverDoList.length > 0;

  /** 신규 3단 스토리 필드 중 하나라도 있으면 새 레이아웃 */
  const hasNewCore = Boolean(contradiction || taste || actionGuide || neverDoList.length > 0);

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
      {/* 🧪 프리뷰 테스트 모드 — Eval 채점용 미니 바 (3단 스토리 기준) */}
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
            3단 스토리 <b>{quality.stepsFilled}/{quality.stepsTotal}</b>{" "}
            <span className="font-bold opacity-80">
              (결론 {quality.steps?.conclusion ? "✓" : "✗"} · ①{" "}
              {quality.steps?.why ? "✓" : "✗"} · ② {quality.steps?.how ? "✓" : "✗"})
            </span>
          </span>
        </div>
      )}

      {/* ===== 결론 (상단 카드) — 호감 온도 + 판정 한 줄 + 핵심 근거 ===== */}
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
            💘 {who} 호감 온도 · 결론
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
            <p className="text-[16.5px] font-extrabold text-gray-900 leading-snug">
              {verdict?.headline?.trim() || result.oneLineConclusion?.trim() || ""}
            </p>
          </div>
        </div>

        {verdict?.evidence?.length > 0 && (
          <div
            className="mt-3 rounded-xl px-3 py-2.5"
            style={{ background: "rgba(255,255,255,0.68)", border: "1px solid rgba(232,120,10,0.18)" }}
          >
            <p className="text-[9.5px] font-extrabold text-amber-700 mb-1">핵심 근거</p>
            <ul className="space-y-1">
              {verdict.evidence.slice(0, 3).map((e, i) => (
                <li key={i} className="flex gap-1.5 text-[11.5px] text-gray-800 leading-snug">
                  <span className="shrink-0 font-black text-amber-600">{i + 1}</span>
                  <span>{e}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* ===== ① 왜 저러는지 — 속마음 해부 ===== */}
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
            <h3 className="text-[15px] font-extrabold text-gray-900">
              왜 저러는지
            </h3>
            <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-white/80 text-amber-800 border border-amber-200">
              속마음 해부
            </span>
          </div>
          <p className="text-[10.5px] text-gray-500 mb-2.5">
            겉으로 하는 말 vs 진짜 속마음 — 캡처 대사로 해부했어요
          </p>

          {contradiction.contradiction && (
            <p className="text-[14px] font-extrabold text-gray-900 leading-snug">
              {contradiction.contradiction}
            </p>
          )}
          {contradiction.evidenceQuotes?.length > 0 && (
            <QuoteList quotes={contradiction.evidenceQuotes} />
          )}
          {contradiction.surface && (
            <div className="mt-3 rounded-xl bg-white/80 px-3 py-2 border border-amber-200/60">
              <p className="text-[9.5px] font-extrabold text-amber-700 mb-0.5">💬 겉으로 하는 말</p>
              <p className="text-[12px] text-gray-800 leading-relaxed whitespace-pre-wrap">
                {contradiction.surface}
              </p>
            </div>
          )}
          {contradiction.truth && (
            <div className="mt-2 rounded-xl px-3 py-2" style={{ background: "rgba(254,229,0,0.22)" }}>
              <p className="text-[9.5px] font-extrabold text-rose-700 mb-0.5">🫧 진짜 속마음</p>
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

      {/* ===== ② 그래서 난 어떡해 — 당장 할 행동 & 지뢰 (이 리포트의 메인) ===== */}
      {hasHowBlock && (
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
              ②
            </span>
            <h3 className="text-[15px] font-extrabold text-gray-900">
              그래서 난 어떡해
            </h3>
            <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-white/80 text-amber-800 border border-amber-200">
              이 리포트의 핵심
            </span>
          </div>
          <p className="text-[10.5px] text-amber-900/80 mb-3">
            당장 할 행동 &amp; 지뢰 — 유리한 포지션부터 순서대로
          </p>

          {/* 1) 지금 유리한 포지션 + 연락 템포 */}
          {(actionGuide?.position || actionGuide?.tempo) && (
            <div className="rounded-xl bg-white/80 px-3 py-2.5 border border-amber-200/70">
              {actionGuide?.position && (
                <>
                  <p className="text-[9.5px] font-extrabold text-amber-700 mb-0.5">
                    🏹 지금 유리한 포지션
                  </p>
                  <p className="text-[12.5px] font-bold text-gray-900 leading-relaxed whitespace-pre-wrap">
                    {actionGuide.position}
                  </p>
                </>
              )}
              {actionGuide?.tempo && (
                <p className="mt-1.5 text-[11.5px] text-gray-700 leading-relaxed whitespace-pre-wrap">
                  <span className="font-extrabold text-amber-800">⏱ 연락 템포 · </span>
                  {actionGuide.tempo}
                </p>
              )}
            </div>
          )}

          {/* 2) 당장 할 추천 행동 */}
          {actionGuide?.actions?.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] font-extrabold text-amber-800 mb-1.5">
                ✅ 당장 할 추천 행동 (순서대로)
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

          {/* 2-1) 상대에게 먹히는 공략 포인트 — 구 '취향 & 지뢰'의 좋아하는 쪽을 ② 안으로 통합 */}
          {likes.length > 0 && (
            <div
              className="mt-3 rounded-xl px-3 py-2.5"
              style={{ background: "rgba(255,255,255,0.84)", border: "1px solid rgba(16,185,129,0.38)" }}
            >
              <p className="text-[11px] font-extrabold text-emerald-800 mb-1.5">
                🍯 상대에게 먹히는 공략 포인트
              </p>
              <ul className="space-y-2">
                {likes.map((it, i) => (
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

          {/* 3) 절대 밟으면 안 되는 지뢰 — 이 사람이 제일 싫어하는 지뢰 + 대신할 행동 */}
          {(dislikes.length > 0 || neverDoList.length > 0) && (
            <div
              className="mt-2 rounded-xl px-3 py-2.5"
              style={{ background: "rgba(255,255,255,0.84)", border: "1px solid rgba(220,38,38,0.28)" }}
            >
              <p className="text-[11px] font-extrabold text-rose-800 mb-1.5">
                💣 절대 밟으면 안 되는 지뢰
              </p>

              {dislikes.length > 0 && (
                <div>
                  <p className="text-[10px] font-extrabold text-rose-700 mb-1">
                    이 사람이 제일 싫어하는 지뢰
                  </p>
                  <ul className="space-y-2">
                    {dislikes.map((it, i) => (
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

              {neverDoList.length > 0 && (
                <div className={dislikes.length > 0 ? "mt-2.5 pt-2.5 border-t border-rose-200/70" : ""}>
                  <p className="text-[10px] font-extrabold text-rose-700 mb-1">
                    지금 하면 바로 식는 행동 {neverDoList.length > 1 ? "1~2" : ""}
                  </p>
                  <ol className="space-y-2">
                    {neverDoList.map((n, i) => (
                      <li key={i}>
                        <p className="text-[12.5px] font-extrabold text-gray-900 leading-snug">
                          {neverDoList.length > 1 ? `${i + 1}. ` : ""}
                          {n.action}
                        </p>
                        {n.why && (
                          <p className="mt-0.5 text-[11.5px] text-gray-700 leading-relaxed">
                            → {n.why}
                          </p>
                        )}
                        {n.alternative && (
                          <p className="mt-1.5 text-[11.5px] font-semibold text-emerald-800 leading-relaxed rounded-lg bg-emerald-50/90 px-2.5 py-1.5">
                            대신 이렇게: {n.alternative}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===== 구버전 결과 호환 fallback (신규 3단 스토리 필드가 전혀 없을 때만) ===== */}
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
