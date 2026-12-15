"use client";

import { useState } from "react";
import {
  buildSignalChips,
  resolveAttractionTemperature,
  temperatureBand,
  buildShareText,
} from "@/lib/some-signals";
import { PRODUCT_INFO } from "@/lib/business-info";
import TemperatureGauge from "./TemperatureGauge";
import ShareCard from "./ShareCard";

const LOCKED_CARDS = [
  {
    icon: "⚖️",
    title: "어장 vs 진심 최종 판정",
    meta: "판정 + 카톡·현실 근거 3개",
    lines: [72, 92, 80],
  },
  {
    icon: "🔬",
    title: "네가 적은 '그 순간' 정밀 해부",
    meta: "장면 해부 + 상대 속마음 3줄",
    lines: [96, 88, 62],
  },
  {
    icon: "📤",
    title: "내 MBTI 말투 맞춤 멘트 3선",
    meta: "찔러보기 · 온도 올리기 · 확인사살",
    lines: [90, 74, 84],
  },
  {
    icon: "⛔",
    title: "지금 하면 안 되는 행동 1가지",
    meta: "역효과 나는 행동 + 공략 타이밍",
    lines: [88, 54],
  },
];

/**
 * 무료 결과 = 페이월.
 * 보여주는 것: 호감 온도 · 추정 MBTI · 팩폭 한 줄 · 캡처에서 센 지표 숫자 (+ 갈림길 문장 하나)
 * 잠그는 것: 진짜 속마음 3줄 · 어장/호감 판정 · 복붙 멘트 3선 · 절대 하면 안 되는 1가지 · 공략 타이밍
 */
export default function FreeResultLocked({
  result,
  targetName,
  onGoPremium,
  onAddCapturesThenPay,
  onReset,
}) {
  const [shareNote, setShareNote] = useState("");
  if (!result) return null;

  const {
    mbtiType,
    emoji,
    title,
    color,
    confidenceDisplay,
    confidence,
    oneLineConclusion,
    temperatureReason,
    situationTease,
    codeSummary,
    temperatureCap,
    hookQuote,
    tags,
  } = result;

  /** [C] 주관식 + 모순 플래그를 읽었다는 증거 — AI 값 우선, 없으면 코드 선계산값 */
  const tease = {
    moment:
      situationTease?.moment?.trim() ||
      codeSummary?.storyMoment?.trim() ||
      "",
    line: situationTease?.line?.trim() || "",
  };
  const mbtiTag = codeSummary
    ? codeSummary.targetMbtiKnown
      ? `상대 ${codeSummary.targetMbti} 입력 기준`
      : "카톡 말투로 추정"
    : "";

  const temp = resolveAttractionTemperature(result);
  const band = temperatureBand(temp.value);
  const chips = buildSignalChips(result);
  const guessConf = confidenceDisplay != null ? confidenceDisplay : confidence;
  const who = targetName?.trim() || "이 사람";
  const price = PRODUCT_INFO.price;

  const handleShare = async () => {
    const text = `${buildShareText(result, targetName)}\n\n너도 카톡 캡처로 10초 만에 확인해봐`;
    const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://lcreelab.com").replace(/\/$/, "");
    const url = `${site}/?from=share`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "카톡 썸 스캐너 — 말투로 읽는 속마음", text, url });
        setShareNote("공유 창을 열었어요");
        return;
      }
      if (navigator?.clipboard) {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setShareNote("링크를 복사했어요. 카톡에 붙여넣기!");
      }
    } catch {
      setShareNote("공유가 취소됐어요");
    }
  };

  return (
    <div className="pt-5 pb-8 break-keep">
      {/* 무료 범위 안내 */}
      <div className="text-center mb-3 anim-slide-up">
        <span
          className="text-[11px] font-extrabold px-3.5 py-1.5 rounded-full"
          style={{
            background: "linear-gradient(90deg,rgba(254,229,0,0.85),rgba(254,229,0,0.45))",
            color: "#5b4300",
          }}
        >
          🎁 무료 맛보기 — 호감 온도까지
        </span>
      </div>

      {/* 1. 호감 온도 (히어로) */}
      <div
        className="anim-slide-up rounded-[1.5rem] p-5 mb-3 relative overflow-hidden"
        style={{
          background: `linear-gradient(160deg,#FFFFFF 0%, ${band.from}22 55%, ${band.to}26 100%)`,
          border: "1px solid rgba(232,120,10,0.16)",
          boxShadow: "0 12px 34px rgba(232,120,10,0.13)",
        }}
      >
        <div className="flex items-center justify-between mb-1">
          <p className="text-[11px] font-extrabold tracking-wide text-gray-500">
            💘 {who} 호감 온도
          </p>
          <span className="text-[10px] font-bold text-gray-400">
            캡처 {chips.length > 0 ? `${chips.length}개 지표 반영` : "지표 반영"}
          </span>
        </div>

        <TemperatureGauge value={temp.value} size="lg" showCaption />

        {temperatureReason?.trim() && (
          <p className="mt-2 text-[11.5px] leading-relaxed text-gray-600 text-center px-1">
            {temperatureReason.trim()}
          </p>
        )}

        <div className="mt-3 rounded-xl px-3 py-2 text-center"
          style={{ background: "rgba(255,255,255,0.72)" }}>
          <p className="text-[11px] font-bold text-gray-700">
            이 온도가 <span className="text-rose-600">호감</span>인지{" "}
            <span className="text-blue-600">예의</span>인지는 — 아래에서 갈려요
          </p>
        </div>

        {/* 8문항 중 핵심 신호가 반영됐다는 근거 한 줄 */}
        {temperatureCap?.applied && (
          <div
            className="mt-2 rounded-xl px-3 py-1.5 text-center"
            style={{ background: "rgba(37,99,235,0.08)", border: "1px solid rgba(37,99,235,0.18)" }}
          >
            <p className="text-[10.5px] font-bold text-blue-800">
              ⛓ 룰 상한 {temperatureCap.value}°C 적용 — 약속이 안 잡히는 조합은 온도를 억제했어요
            </p>
          </div>
        )}

        {/* 주관식 장면 + 모순 플래그 — "내 상황을 읽었네" 신뢰 확보 */}
        {(tease.moment || tease.line) && (
          <div
            className="mt-2 rounded-xl px-3 py-2"
            style={{
              background: "rgba(255,251,235,0.9)",
              border: "1px solid rgba(232,120,10,0.18)",
            }}
          >
            <p className="text-[10px] font-extrabold text-amber-800 mb-0.5">
              💬 네가 적은 그 상황까지 넣으면…
            </p>
            {tease.moment && (
              <p className="text-[11px] font-bold text-gray-700 leading-snug">
                「{tease.moment}」
              </p>
            )}
            {tease.line && (
              <p className="text-[11.5px] font-bold text-gray-800 leading-relaxed mt-0.5">
                {tease.line}
              </p>
            )}
            {codeSummary?.flags?.[0] && (
              <p className="mt-1 text-[10px] text-amber-700">
                모순 신호 · {codeSummary.flags[0].label}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 2. 추정 유형 + 3. 팩폭 한 줄 */}
      <div
        className="anim-slide-up rounded-[1.3rem] p-4 mb-3"
        style={{
          background: "rgba(255,255,255,0.85)",
          border: "1px solid rgba(200,180,150,0.35)",
        }}
      >
        <div className="flex items-center gap-2.5">
          <span className="text-2xl leading-none">{emoji || "🔮"}</span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-gray-400 leading-none mb-1">
              추정 유형 (참고){mbtiTag ? ` · ${mbtiTag}` : ""}
            </p>
            <p className="text-lg font-black tracking-wider leading-none" style={{ color }}>
              {mbtiType}{" "}
              <span className="text-[11px] font-bold text-gray-500 tracking-normal">
                {title}
              </span>
            </p>
          </div>
          <span className="ml-auto text-[10px] font-bold text-gray-400">
            확신 {guessConf}%
          </span>
        </div>

        <div className="mt-3 pt-3 border-t border-dashed border-amber-200/80">
          <p className="text-[10px] font-extrabold text-amber-700 mb-1">
            팩폭 한 줄
          </p>
          <p className="text-[15px] font-extrabold leading-snug text-gray-900">
            {oneLineConclusion?.trim() || `${who}의 말투는 원래 이렇게 짧은 편이에요.`}
          </p>
        </div>

        {tags?.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {tags.slice(0, 4).map((t) => (
              <span
                key={t}
                className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600"
              >
                {t}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 4. 지표 숫자 (신뢰) */}
      {chips.length > 0 && (
        <div className="anim-slide-up mb-3">
          <p className="text-[11px] font-extrabold text-gray-500 px-1 mb-1.5">
            캡처에서 직접 센 숫자
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {chips.map((c) => (
              <div
                key={c.key}
                className="rounded-xl px-3 py-2"
                style={{
                  background: "rgba(255,255,255,0.78)",
                  border: "1px solid rgba(200,180,150,0.28)",
                }}
              >
                <p className="text-[10px] font-bold text-gray-400">
                  {c.icon} {c.label}
                </p>
                <p className="text-[12.5px] font-extrabold text-gray-800 truncate">
                  {c.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. 갈림길 문장 — 진짜 뜻은 잠금 (호기심 갭) */}
      {hookQuote?.quote && (
        <div
          className="anim-slide-up rounded-[1.3rem] p-4 mb-3 relative overflow-hidden"
          style={{
            background: "linear-gradient(150deg,#FFFDF5,#FFF3D6)",
            border: "1.5px solid rgba(232,120,10,0.28)",
          }}
        >
          <p className="text-[10px] font-extrabold text-amber-700 mb-1.5">
            ⚡ 이 한마디가 갈림길이었어요
          </p>
          <p className="text-[15px] font-extrabold text-gray-900 leading-snug">
            「{hookQuote.quote}」
          </p>
          <div className="mt-2.5 relative">
            <div className="space-y-1.5" aria-hidden>
              {[94, 72].map((w) => (
                <div
                  key={w}
                  style={{
                    width: `${w}%`,
                    height: 11,
                    borderRadius: 6,
                    background:
                      "linear-gradient(90deg, rgba(120,90,40,0.28), rgba(120,90,40,0.12))",
                    filter: "blur(1.6px)",
                  }}
                />
              ))}
            </div>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-white/95 text-amber-800 shadow-sm border border-amber-200">
                🔒 이 말의 진짜 뜻
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 6. 잠긴 핵심 4종 */}
      <div className="anim-slide-up">
        <div className="flex items-center justify-between px-1 mb-1.5">
          <p className="text-[11px] font-extrabold text-gray-500">
            여기서부터가 진짜예요
          </p>
          <span className="text-[10px] font-bold text-gray-400">
            4개 잠김
          </span>
        </div>
        <div className="space-y-2">
          {LOCKED_CARDS.map((card) => (
            <div
              key={card.title}
              className="rounded-2xl px-3.5 py-3 relative overflow-hidden"
              style={{
                background: "rgba(255,255,255,0.9)",
                border: "1px solid rgba(200,180,150,0.35)",
              }}
            >
              <div className="flex items-center gap-2">
                <span className="text-base" aria-hidden>
                  {card.icon}
                </span>
                <p className="text-[13px] font-extrabold text-gray-900">
                  {card.title}
                </p>
                <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 shrink-0">
                  잠금
                </span>
              </div>
              <div className="mt-2 space-y-1.5" aria-hidden>
                {card.lines.map((w, i) => (
                  <div
                    key={i}
                    style={{
                      width: `${w}%`,
                      height: 10,
                      borderRadius: 6,
                      background:
                        "linear-gradient(90deg, rgba(120,100,70,0.26), rgba(120,100,70,0.12))",
                      filter: "blur(1.6px)",
                    }}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-[10px] text-gray-400">{card.meta}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 유료 결과 맛보기 예시 — "1,900원이면 이런 게 나온다"를 한 줄로 증명 */}
      <div
        className="mt-3 rounded-2xl px-3.5 py-3"
        style={{
          background: "rgba(255,255,255,0.78)",
          border: "1px dashed rgba(232,120,10,0.38)",
        }}
      >
        <p className="text-[10px] font-extrabold text-amber-800 mb-1">
          유료에서 나오는 문장 예시 <span className="font-bold text-gray-400">(다른 결과)</span>
        </p>
        <p className="text-[11.5px] text-gray-800 leading-relaxed">
          「ㅇㅋㅋ」 →{" "}
          <b className="font-extrabold">
            기분 상한 게 아니라, 이 사람이 문장을 아끼는 기본값이에요.
          </b>
          <span className="block mt-1 text-[10.5px] text-gray-500">
            답장 텀 3분 · 이모지 0회 → 관심은 속도로 나옵니다
          </span>
        </p>
      </div>

      {/* 7. 손실 프레임 + CTA */}
      <div className="mt-4 rounded-2xl px-3.5 py-3"
        style={{ background: "rgba(255,241,242,0.75)", border: "1px solid rgba(220,38,38,0.18)" }}>
        <p className="text-[12px] font-extrabold text-rose-900 leading-snug">
          여기서 닫으면, {who}의 그 짧은 답장이
          <br />
          <span className="text-rose-700">“바빠서”인지 “마음이 없어서”인지</span> 계속 모른 채예요.
        </p>
        <p className="mt-1 text-[11px] text-gray-600 leading-relaxed">
          판정이 갈리는 데는 신호 4개가 다 필요해요. 지금 캡처 그대로, 다시 안 올려도 돼요.
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between px-1">
        <p className="text-[11px] font-bold text-gray-500">
          판정 · 속마음 3줄 · 멘트 3선 · 타이밍
        </p>
        <p className="text-[11px] font-extrabold text-gray-800">
          ₩{price.toLocaleString()}
        </p>
      </div>

      {/* 8. 공유 (유입 동선) */}
      <div className="mt-4 text-center">
        <button
          type="button"
          onClick={handleShare}
          className="text-[11.5px] font-bold text-amber-800 underline underline-offset-2 decoration-amber-300"
        >
          친구한테 물어보기 — 링크 보내기 🔗
        </button>
        {shareNote && (
          <p className="text-[10px] text-gray-400 mt-1">{shareNote}</p>
        )}
      </div>

      {/* 공유 카드 — 무료 결과도 카드로 퍼지게 (판정은 빠져 있어서 궁금증이 남는다) */}
      <div className="mt-6">
        <ShareCard result={result} targetName={targetName} />
      </div>

      <div className="mt-1 flex gap-2">
        <button
          onClick={onReset}
          className="flex-1 py-3 rounded-2xl text-xs font-bold text-gray-600 bg-white/60 border border-white/50"
        >
          다시 분석하기
        </button>
      </div>

      <p className="mt-3 text-[10px] text-center text-gray-400 leading-relaxed px-2">
        이 분석은 재미로 보는 추정이에요. 사람 마음은 네 글자로 잘리지 않아요.
      </p>

      {/* 9. 고정 CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none">
        <div className="max-w-lg mx-auto px-3 pb-3 pt-2 pointer-events-auto"
          style={{ background: "linear-gradient(to top, rgba(255,250,240,0.98) 65%, rgba(255,250,240,0))" }}>
          <button
            type="button"
            onClick={onGoPremium}
            className="w-full rounded-2xl py-4 font-extrabold text-[15px] text-gray-900 active:scale-[0.99] transition-transform"
            style={{
              background: "linear-gradient(135deg,#FEE500,#FFC400)",
              boxShadow: "0 10px 26px rgba(254,229,0,0.5)",
            }}
          >
            🔓 잠긴 속마음 4종 열기 · ₩{price.toLocaleString()}
          </button>
          <p className="text-[10px] text-center text-gray-500 mt-1.5">
            방금 올린 캡처·답변 그대로 — 다시 안 올려도 돼요
          </p>
          {typeof onAddCapturesThenPay === "function" && (
            <button
              type="button"
              onClick={onAddCapturesThenPay}
              className="mt-1.5 w-full py-1.5 text-[10.5px] font-bold text-amber-800 underline underline-offset-2 decoration-amber-300"
            >
              캡처를 더 넣으면 답장 텀까지 더 정확해져요 (선택)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
