"use client";

import { useEffect, useState } from "react";
import { clampPercent, temperatureBand } from "@/lib/some-signals";

/**
 * 호감 온도 게이지 — 반원 SVG.
 * 결과 화면(무료·유료)에서 같은 컴포넌트를 쓴다. 캔버스 공유 카드는 별도 렌더러(share-card-canvas.js).
 */
export default function TemperatureGauge({
  value,
  size = "lg",
  showCaption = false,
  label,
}) {
  const v = clampPercent(value, 55);
  const band = temperatureBand(v);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    setShown(0);
    const t = window.setTimeout(() => setShown(v), 80);
    return () => window.clearTimeout(t);
  }, [v]);

  const R = 78;
  const CX = 100;
  const CY = 100;
  const len = Math.PI * R;
  const offset = len * (1 - shown / 100);

  const big = size === "lg";
  const w = big ? 236 : 172;

  return (
    <div className="flex flex-col items-center" style={{ width: w }}>
      <div className="relative w-full">
        <svg viewBox="0 0 200 134" className="w-full block" role="img"
          aria-label={`호감 온도 ${v}도, ${band.label}`}>
          <defs>
            <linearGradient id={`tempGrad-${band.key}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={band.from} />
              <stop offset="100%" stopColor={band.to} />
            </linearGradient>
          </defs>
          <path
            d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`}
            fill="none"
            stroke="rgba(0,0,0,0.07)"
            strokeWidth={big ? 16 : 13}
            strokeLinecap="round"
          />
          <path
            d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`}
            fill="none"
            stroke={`url(#tempGrad-${band.key})`}
            strokeWidth={big ? 16 : 13}
            strokeLinecap="round"
            strokeDasharray={len}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(0.4,0,0.2,1)" }}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <div className="flex items-start leading-none">
            <span
              className={`font-black tabular-nums ${big ? "text-[3.1rem]" : "text-[1.8rem]"}`}
              style={{ color: band.color }}
            >
              {v}
            </span>
            <span
              className={`font-black ${big ? "text-xl mt-2" : "text-sm mt-1"}`}
              style={{ color: band.color }}
            >
              °C
            </span>
          </div>
          <span
            className={`font-extrabold ${big ? "text-sm" : "text-[11.5px]"}`}
            style={{ color: band.color }}
          >
            {label || band.label}
          </span>
        </div>
      </div>
      {showCaption && (
        <p className="mt-1 text-[11px] text-gray-500 text-center leading-snug">
          {band.caption}
        </p>
      )}
    </div>
  );
}
