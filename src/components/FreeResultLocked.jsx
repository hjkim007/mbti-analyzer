"use client";

import { useState } from "react";
import {
  buildSignalChips,
  buildInterestBalance,
  resolveAttractionTemperature,
  temperatureBand,
  buildShareText,
} from "@/lib/some-signals";
import { PRODUCT_INFO } from "@/lib/business-info";
import TemperatureGauge from "./TemperatureGauge";
import InterestBalance from "./InterestBalance";
import ShareCard from "./ShareCard";

/**
 * 잠긴 해답 3장 — 유료 리포트 3단 스토리(결론 → ① 왜 저러는지 → ② 그래서 난 어떡해)를
 * 스크롤 피로 없이 3블록으로 압축한다. 카드 아무 곳이나 누르면 결제창이 뜬다.
 */
const PAID_CARDS = [
  {
    key: "conclusion",
    icon: "💘",
    title: "결론 — 판정 한 줄 & 핵심 근거",
    meta: "호감 온도 + 판정 한 줄 + 핵심 근거 (캡처 대사 인용)",
    bars: [94, 68],
  },
  {
    key: "why",
    icon: "💔",
    title: "① 왜 저러는지 — 속마음 해부",
    meta: "겉으로 하는 말 vs 진짜 속마음 — 캡처 대사로 해부 · 속마음 3줄",
    bars: [92, 66],
  },
  {
    key: "how",
    icon: "🧭",
    title: "② 그래서 난 어떡해",
    meta: "유리한 포지션 · 추천 행동 · 공략 포인트 · 절대 금지 지뢰",
    bars: [88, 74],
  },
];

/** 잠긴 뒷부분 표시용 — 문장이 잘려 있는 느낌만 준다(없는 내용을 지어내지 않음) */
function LockedTail({ blocks = 7 }) {
  return (
    <span
      aria-hidden
      className="inline-block align-middle select-none"
      style={{
        letterSpacing: "2px",
        color: "rgba(146,110,40,0.55)",
        filter: "blur(2.2px)",
        fontSize: 11,
      }}
    >
      {"▩".repeat(blocks)}
    </span>
  );
}

/**
 * 맞춤 미끼 한 줄 — 실제 분석 값(대사 인용·센 숫자)으로 앞부분을 선명하게 만들고
 * 뒷부분(결정적 이유·진짜 뜻)은 자물쇠로 막는다.
 */
function buildBait({ hookQuote, chips, temp, band, who, flags }) {
  const quote = String(hookQuote?.quote || "").trim();
  const quoteWhy = String(hookQuote?.why || "").trim();
  const lockedLabel = "이 사람이 멈칫한 결정적 이유 1가지가 잡혔어요. 그게";
  if (quote) {
    return {
      lead: `「${quote}」 이 한마디,`,
      signals: quoteWhy || "겉으로 보이는 태도와 실제 행동이 어긋나는 지점이 하나 잡혔어요.",
      lockedLabel,
    };
  }
  const signalBits = chips
    .slice(0, 3)
    .map((c) => `${c.label} ${String(c.value).replace(/^상대\s*/, "상대 ")}`)
    .join(" · ");
  const flagLabel = String(flags?.[0]?.label || "").trim();
  const signals =
    signalBits || `호감 온도 ${temp.value}° · ${band.label} 구간`;
  return {
    lead: flagLabel
      ? `「${flagLabel}」 이 모순,`
      : `${who} 카톡에서 센 숫자 —`,
    signals,
    lockedLabel,
  };
}

/**
 * 무료 결과 = 진단 + 미끼, 유료 = 3단 스토리 해답.
 * 보여주는 것(무료): 호감 온도 · 팩폭 한 줄 · 종합 관심도 비교 그래프 · 그 상황/고민 한 줄 · 결정적 한마디 미끼
 * 잠그는 것(유료 3단 스토리): 결론(판정 & 핵심 근거) → ① 왜 저러는지(속마음 해부) → ② 그래서 난 어떡해(당장 할 행동 & 지뢰) → 마무리
 * 금액·결제 버튼은 무료 영역에 두지 않는다 — 잠금 카드를 누르면 결제 모달이 뜨고,
 * 페이지 가장 마지막에만 최종 결제 안내(금액 포함)를 둔다.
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
    candidateTypes,
  } = result;

  const topTypeReason =
    Array.isArray(candidateTypes) && candidateTypes[0]?.reason
      ? String(candidateTypes[0].reason).trim()
      : "";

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
  const allChips = buildSignalChips(result);
  /** 무료 신뢰 카드는 "캡처에서 센 숫자 4칸"으로 고정한다(2×2 그리드) — 관심도 그래프가 없는 경우의 대체 표시 */
  const chips = allChips.slice(0, 4);
  /** 종합 관심도 비교(상대 vs 나 비중) — 양쪽 비교 지표가 있을 때만 그린다 */
  const balance = buildInterestBalance(result);
  const guessConf = confidenceDisplay != null ? confidenceDisplay : confidence;
  const who = targetName?.trim() || "이 사람";
  const price = PRODUCT_INFO.price;
  const bait = buildBait({
    hookQuote,
    chips,
    temp,
    band,
    who,
    flags: codeSummary?.flags,
  });
  const primaryFlag = codeSummary?.flags?.[0];
  const lossLine = primaryFlag?.label
    ? `${who}의 「${primaryFlag.label}」 모순을 모른 채 다음 연락을 보내면, 같은 자리에서 또 막혀요.`
    : `여기서 닫으면, ${who}의 그 태도가 “바빠서”인지 “마음이 없어서”인지 계속 모른 채예요.`;
  const canPay = typeof onGoPremium === "function";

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
    <div className="pt-4 pb-10 break-keep">
      {/* 무료 범위 안내 */}
      <div className="text-center mb-3 anim-slide-up">
        <span
          className="text-[11px] font-extrabold px-3.5 py-1.5 rounded-full"
          style={{
            background: "linear-gradient(90deg,rgba(254,229,0,0.85),rgba(254,229,0,0.45))",
            color: "#5b4300",
          }}
        >
          🎁 무료 진단 — 온도·관심도까지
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
            캡처 {allChips.length > 0 ? `${allChips.length}개 지표 반영` : "지표 반영"}
          </span>
        </div>

        <TemperatureGauge value={temp.value} size="lg" showCaption />

        {temperatureReason?.trim() && (
          <p className="mt-2 text-[11.5px] leading-relaxed text-gray-600 text-center px-1">
            {temperatureReason.trim()}
          </p>
        )}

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

        {topTypeReason && (
          <p className="mt-2 text-[11.5px] leading-relaxed text-gray-600">
            {topTypeReason}
          </p>
        )}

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

      {/* 4. 종합 관심도 비교 그래프 (신뢰) — 원시 숫자는 '계산 근거 보기'로 접힘 */}
      {balance ? (
        <InterestBalance balance={balance} result={result} who={who} />
      ) : chips.length > 0 ? (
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
      ) : null}

      {/* 5. 주관식 장면 — "내 상황을 읽었네" 신뢰 확보 */}
      {(tease.moment || tease.line) && (
        <div
          className="anim-slide-up rounded-[1.3rem] p-4 mb-3"
          style={{
            background: "rgba(255,251,235,0.9)",
            border: "1px solid rgba(232,120,10,0.18)",
          }}
        >
          <p className="text-[10px] font-extrabold text-amber-800 mb-1">
            💬 네가 적은 그 상황까지 넣으면…
          </p>
          {tease.moment && (
            <p className="text-[11.5px] font-bold text-gray-700 leading-snug">
              「{tease.moment}」
            </p>
          )}
          {tease.line && (
            <p className="text-[12px] font-bold text-gray-800 leading-relaxed mt-1">
              {tease.line}
            </p>
          )}
          {codeSummary?.flags?.[0] && (
            <p className="mt-1.5 text-[10px] text-amber-700">
              모순 신호 · {codeSummary.flags[0].label}
            </p>
          )}
        </div>
      )}

      {/* 6. 맞춤 미끼 한 줄 — 앞은 선명, 뒤는 잠금 */}
      <div
        className="anim-slide-up rounded-[1.3rem] p-4 mb-3"
        style={{
          background: "linear-gradient(150deg,#FFFDF5,#FFF3D6)",
          border: "1.5px solid rgba(232,120,10,0.28)",
        }}
      >
        <p className="text-[10px] font-extrabold text-amber-700 mb-1">
          🎯 {who}에게 지금 필요한 한 줄
        </p>
        <p className="text-[14.5px] font-extrabold text-gray-900 leading-snug">
          {bait.lead}
        </p>
        <p className="mt-1 text-[12px] font-bold text-gray-700 leading-snug">
          {bait.signals}
        </p>
        <p className="mt-1.5 text-[12.5px] font-extrabold text-gray-900 leading-snug">
          {bait.lockedLabel} <LockedTail blocks={6} />{" "}
          <button
            type="button"
            onClick={canPay ? onGoPremium : undefined}
            disabled={!canPay}
            aria-label="잠긴 판정 열기 — 결제 확인 모달 열기"
            className="align-middle text-[10.5px] font-extrabold px-2 py-0.5 rounded-full bg-white/95 text-amber-800 border border-amber-200 active:scale-95 transition-transform disabled:opacity-70"
          >
            🔒 판정
          </button>
        </p>
      </div>

      {/* 7. 진단 ↔ 처방 경계 */}
      <div className="anim-slide-up flex items-center gap-2.5 mt-5 mb-1.5 px-1">
        <span className="h-px flex-1" style={{ background: "rgba(232,120,10,0.32)" }} />
        <span className="text-[12.5px] font-extrabold tracking-tight" style={{ color: "#b45309" }}>
          여기까지가 진단
        </span>
        <span className="h-px flex-1" style={{ background: "rgba(232,120,10,0.32)" }} />
      </div>
      <p className="text-center text-[13px] font-bold text-gray-700 mb-3 px-2 leading-snug">
        아래 3개는 <span className="text-amber-800 font-extrabold">처방</span>이에요 — 판정 한 줄부터{" "}
        <span className="text-gray-900">“왜 그러는지, 그래서 난 어떡해”</span>까지
      </p>

      {/* 8. 잠긴 해답 3장 — 카드 전체가 결제 버튼 */}
      <div className="space-y-2.5">
        {PAID_CARDS.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={canPay ? onGoPremium : undefined}
            disabled={!canPay}
            aria-label={`${card.title} — 잠김, 결제하고 열기`}
            className="w-full text-left rounded-[1.35rem] px-4 py-3.5 relative overflow-hidden active:scale-[0.99] transition-transform disabled:opacity-70"
            style={{
              background: "rgba(255,255,255,0.94)",
              border: "1px solid rgba(236,222,200,0.9)",
              boxShadow: "0 4px 14px rgba(180,140,80,0.07)",
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-[17px] leading-none" aria-hidden>
                {card.icon}
              </span>
              <p className="min-w-0 flex-1 text-[15px] font-extrabold text-gray-900 leading-snug">
                {card.title}
              </p>
              <span
                className="ml-auto text-[11px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0"
                style={{ background: "#FEF0C7", color: "#92400e" }}
              >
                🔒 잠금
              </span>
            </div>
            <div className="mt-2.5 space-y-1.5" aria-hidden>
              {card.bars.map((w, i) => (
                <div
                  key={i}
                  style={{
                    width: `${w}%`,
                    height: 10,
                    borderRadius: 999,
                    background:
                      "linear-gradient(90deg, rgba(120,100,70,0.30), rgba(120,100,70,0.14))",
                    filter: "blur(2px)",
                  }}
                />
              ))}
            </div>
            <p className="mt-2 text-[11px] font-bold text-gray-400 leading-snug">{card.meta}</p>
          </button>
        ))}
      </div>

      {/* 9. 손실 프레임 — 짧게 한 줄 */}
      <div className="mt-3 rounded-2xl px-3.5 py-2.5"
        style={{ background: "rgba(255,241,242,0.75)", border: "1px solid rgba(220,38,38,0.18)" }}>
        <p className="text-[12px] font-extrabold text-rose-900 leading-snug">
          {lossLine}
        </p>
      </div>

      {/* 10. 공유 (유입 동선) */}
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

      {/* 11. 최종 결제 안내 — 페이지 가장 마지막에만 금액·결제 버튼 노출 */}
      <div
        className="anim-slide-up mt-6 rounded-[1.4rem] p-4 relative overflow-hidden"
        style={{
          background: "linear-gradient(160deg,#FFFDF2 0%,#FFF3CE 100%)",
          border: "1.5px solid rgba(232,180,40,0.55)",
          boxShadow: "0 12px 30px rgba(214,160,40,0.16)",
        }}
      >
        <div className="flex items-end justify-between gap-2 mb-1">
          <p className="text-[10px] font-extrabold text-amber-700">
            🔒 속마음 리포트 1회 · 결론부터 처방까지
          </p>
          <p className="shrink-0 text-[20px] font-black text-gray-900 leading-none">
            ₩{price.toLocaleString()}
          </p>
        </div>
        <p className="text-[11px] font-bold text-gray-600 leading-snug">
          결론 · ① 왜 저러는지 · ② 그래서 난 어떡해 · 마무리 — 정기구독 아님 · 단건 1회 결제
        </p>
        <button
          type="button"
          onClick={onGoPremium}
          className="mt-3 w-full rounded-[1.2rem] py-3.5 font-extrabold text-[15px] text-gray-900 active:scale-[0.99] transition-transform"
          style={{
            background: "linear-gradient(90deg,#FEE500 0%,#FFE100 45%,#FFD000 100%)",
            boxShadow: "0 10px 26px rgba(254,225,0,0.5), 0 2px 0 rgba(225,180,0,0.22)",
          }}
        >
          🔒 잠긴 3장 열기 · ₩{price.toLocaleString()}
        </button>
        <p className="mt-1.5 text-[10.5px] text-center text-gray-500 font-bold">
          방금 올린 캡처·답변 그대로 — 다시 안 올려도 돼요
        </p>
        {typeof onAddCapturesThenPay === "function" && (
          <button
            type="button"
            onClick={onAddCapturesThenPay}
            className="mt-1 w-full py-1.5 text-[11px] font-bold text-amber-800 underline underline-offset-2 decoration-amber-300"
          >
            캡처를 더 넣으면 인용 근거가 더 정확해져요 (선택)
          </button>
        )}
      </div>
    </div>
  );
}
