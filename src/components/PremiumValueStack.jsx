"use client";

import { useState } from "react";
import TemperatureGauge from "./TemperatureGauge";
import {
  buildSignalChips,
  normalizeSignalMetrics,
  resolveAttractionTemperature,
  verdictTone,
} from "@/lib/some-signals";

/**
 * 유료 리포트 상단 — '돈 낸 이유'가 바로 보이는 블록.
 * ① 호감 온도 + 어장/호감 판정 ② 캡처 지표 ③ 진짜 속마음 3줄 ④ 복붙 멘트 3선
 * ⑤ 절대 하면 안 되는 1가지 ⑥ 공략 타이밍
 */
export default function PremiumValueStack({ result, targetName }) {
  const [copied, setCopied] = useState(-1);
  if (!result) return null;

  const temp = resolveAttractionTemperature(result);
  const chips = buildSignalChips(result);
  const metrics = normalizeSignalMetrics(result.signalMetrics);
  const verdict = result.verdict;
  const tone = verdictTone(verdict?.label);
  const trueFeelings = Array.isArray(result.trueFeelings) ? result.trueFeelings : [];
  const replies = Array.isArray(result.copyPasteReplies) ? result.copyPasteReplies : [];
  const deepDive = result.situationDeepDive;
  const neverDo = result.neverDo;
  const timing = result.timingPlan;
  const who = targetName?.trim() || "이 사람";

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

      {/* ③ 네가 적은 '그 순간' 정밀 해부 + 속마음 3줄 */}
      {deepDive && (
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

      {/* ④ 진짜 속마음 3줄 */}
      {trueFeelings.length > 0 && (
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

      {/* ⑤ 복붙 멘트 3선 */}
      {replies.length > 0 && (
        <div className="anim-slide-up rounded-2xl p-4"
          style={{ background: "rgba(255,255,255,0.9)", border: "1px solid rgba(162,155,254,0.4)" }}>
          <h3 className="text-[13px] font-extrabold text-gray-900 mb-0.5">
            📤 내 MBTI 말투로 쓴 카톡 멘트 3선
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

      {/* ⑥ 절대 하면 안 되는 1가지 */}
      {neverDo && (
        <div className="anim-slide-up rounded-2xl p-4"
          style={{ background: "rgba(255,241,242,0.9)", border: "1px solid rgba(220,38,38,0.22)" }}>
          <h3 className="text-[13px] font-extrabold text-rose-900 mb-1.5">
            ⛔ 절대 하면 안 되는 1가지
          </h3>
          <p className="text-[13.5px] font-extrabold text-gray-900 leading-snug">
            {neverDo.action}
          </p>
          {neverDo.why && (
            <p className="mt-1.5 text-[11.5px] text-gray-700 leading-relaxed">{neverDo.why}</p>
          )}
          {neverDo.alternative && (
            <p className="mt-2 text-[11.5px] text-emerald-800 leading-relaxed rounded-lg bg-emerald-50/80 px-2.5 py-1.5">
              대신 이렇게: {neverDo.alternative}
            </p>
          )}
        </div>
      )}

      {/* ⑦ 공략 타이밍 */}
      {timing && (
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
