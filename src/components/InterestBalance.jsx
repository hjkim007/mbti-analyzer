"use client";

import { useEffect, useState } from "react";
import { buildSignalChips } from "@/lib/some-signals";

/**
 * 종합 관심도 비교 — 상대·나 비중(합 100%)을 가로 바로 한눈에 보여준다.
 * 기본 화면은 비율 + 한 줄 해석만 두고, 원시 숫자는 "계산 근거 보기"로 접어둔다.
 */
export default function InterestBalance({ balance, result, who }) {
  const [grown, setGrown] = useState(false);
  const [openBasis, setOpenBasis] = useState(false);

  useEffect(() => {
    const tid = window.setTimeout(() => setGrown(true), 90);
    return () => clearTimeout(tid);
  }, []);

  if (!balance) return null;
  const { themPct, mePct, leader, headline, reason, detail } = balance;
  const chips = buildSignalChips(result);
  const rows = [
    {
      key: "them",
      label: who,
      pct: themPct,
      fill: "linear-gradient(90deg,#FB923C 0%,#F43F5E 100%)",
      glow: "rgba(244,63,94,0.22)",
      text: "#BE123C",
    },
    {
      key: "me",
      label: "나",
      pct: mePct,
      fill: "linear-gradient(90deg,#FEE500 0%,#FFC800 100%)",
      glow: "rgba(254,229,0,0.45)",
      text: "#8A6B00",
    },
  ];
  const badge =
    leader === "tie"
      ? { label: "팽팽", bg: "rgba(120,113,108,0.12)", color: "#57534E" }
      : leader === "them"
        ? { label: "상대 우세", bg: "rgba(244,63,94,0.12)", color: "#BE123C" }
        : { label: "나 우세", bg: "rgba(254,229,0,0.28)", color: "#8A6B00" };

  return (
    <div
      className="anim-slide-up rounded-[1.5rem] p-4 mb-3 relative overflow-hidden"
      style={{
        background: "linear-gradient(155deg,#FFFFFF 0%, #FFFDF4 58%, #FFF4D6 100%)",
        border: "1px solid rgba(236,200,90,0.55)",
        boxShadow: "0 12px 30px rgba(214,160,40,0.13)",
      }}
    >
      <div className="flex items-start justify-between mb-3 gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold tracking-wide text-amber-800">
            🔥 종합 관심도 — 누가 더 달리고 있나
          </p>
          <p className="mt-0.5 text-[10px] font-bold text-gray-400">
            선톡·질문·답장 텀으로 두 사람 비중 100%
          </p>
        </div>
        <span
          className="shrink-0 text-[10.5px] font-extrabold px-2.5 py-1 rounded-full"
          style={{ background: badge.bg, color: badge.color }}
        >
          {badge.label}
        </span>
      </div>

      <div className="space-y-2.5">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-2">
            <span className="w-[54px] shrink-0 text-[11px] font-extrabold text-gray-600 truncate">
              {r.label}
            </span>
            <div
              className="relative flex-1 h-4 rounded-full overflow-hidden"
              style={{ background: "rgba(120,100,70,0.10)" }}
            >
              <span
                aria-hidden
                className="absolute top-0 bottom-0 w-px"
                style={{ left: "50%", background: "rgba(120,100,70,0.24)" }}
              />
              <div
                style={{
                  width: grown ? `${r.pct}%` : "0%",
                  height: "100%",
                  borderRadius: 999,
                  background: r.fill,
                  boxShadow: `0 0 10px ${r.glow}`,
                  transition: "width .9s cubic-bezier(.22,.8,.3,1)",
                }}
              />
            </div>
            <span
              className="w-[40px] shrink-0 text-right text-[15px] font-black leading-none"
              style={{ color: r.text }}
            >
              {r.pct}%
            </span>
          </div>
        ))}
      </div>

      <p className="mt-3 text-[13.5px] font-extrabold text-gray-900 leading-snug">
        {headline}
      </p>
      <p className="mt-0.5 text-[11.5px] font-bold text-gray-600 leading-snug">
        {reason}
        {detail.length > 0 ? ` · ${detail.slice(0, 2).join(" · ")}` : ""}
      </p>

      {chips.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setOpenBasis((v) => !v)}
            aria-expanded={openBasis}
            className="mt-2 text-[10.5px] font-bold text-amber-700 underline underline-offset-2 decoration-amber-300"
          >
            {openBasis ? "계산 근거 접기" : "계산 근거 보기"}
          </button>
          {openBasis && (
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {chips.map((c) => (
                <div
                  key={c.key}
                  className="rounded-lg px-2.5 py-1.5"
                  style={{
                    background: "rgba(255,255,255,0.85)",
                    border: "1px solid rgba(236,222,200,0.9)",
                  }}
                >
                  <p className="text-[9.5px] font-bold text-gray-400">
                    {c.icon} {c.label}
                  </p>
                  <p className="text-[11px] font-extrabold text-gray-700 truncate">
                    {c.value}
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
