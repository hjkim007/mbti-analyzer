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

/**
 * 잠긴 처방 3장 — 유료 4종(판정·속마음 3줄·복붙 멘트·금지행동/타이밍)을
 * 스크롤 피로 없이 3블록으로 압축한다. 카드 아무 곳이나 누르면 결제창이 뜬다.
 */
const PAID_CARDS = [
  {
    key: "feelings",
    icon: "💗",
    title: "상대 진짜 속마음 3줄",
    meta: "네가 적은 '그 순간' 해부 + 속마음 요약",
    bars: [94, 68],
  },
  {
    key: "replies",
    icon: "📤",
    title: "지금 보내면 먹히는 복붙 답장 3개",
    meta: "찔러보기 · 온도 올리기 · 확인사살",
    bars: [88, 62],
  },
  {
    key: "never",
    icon: "⛔",
    title: "지금 하면 안 되는 한 가지",
    meta: "역효과 나는 행동 + 대신 할 행동 · 타이밍",
    bars: [80, 56],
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
 * 맞춤 미끼 한 줄 — 실제 분석 값(인용·센 숫자)으로 앞부분을 선명하게 만들고
 * 뒷부분(진짜 뜻·갈리는 답)은 자물쇠로 막는다.
 */
function buildBait({ hookQuote, chips, temp, band, who }) {
  const quote = String(hookQuote?.quote || "").trim();
  const lead = quote
    ? `「${quote}」 이 한마디,`
    : `${who} 카톡에서 센 숫자 —`;
  const signalBits = chips
    .slice(0, 3)
    .map((c) => `${c.label} ${String(c.value).replace(/^상대\s*/, "상대 ")}`)
    .join(" · ");
  const signals =
    signalBits || `호감 온도 ${temp.value}° · ${band.label} 구간`;
  const lockedLabel = quote
    ? "그 말의 진짜 뜻은"
    : "이 숫자가 호감인지 예의인지, 답은";
  return { lead, signals, lockedLabel };
}

/**
 * 무료 결과 = 진단까지, 유료 = 처방.
 * 보여주는 것(진단): 호감 온도 · 추정 MBTI · 팩폭 한 줄 · 캡처에서 센 숫자 · 그 상황 한 줄
 * 잠그는 것(처방): 속마음 3줄 · 복붙 답장 3개 · 금지 행동/타이밍 (+ 어장 vs 진심 판정)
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
    signalMetrics,
    candidateTypes,
  } = result;

  const openEvidences = Array.isArray(signalMetrics?.openness)
    ? signalMetrics.openness.filter((x) => typeof x === "string" && x.trim()).slice(0, 2)
    : [];
  const avoidEvidences = Array.isArray(signalMetrics?.avoidance)
    ? signalMetrics.avoidance.filter((x) => typeof x === "string" && x.trim()).slice(0, 2)
    : [];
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
  const chips = buildSignalChips(result);
  const guessConf = confidenceDisplay != null ? confidenceDisplay : confidence;
  const who = targetName?.trim() || "이 사람";
  const price = PRODUCT_INFO.price;
  const bait = buildBait({ hookQuote, chips, temp, band, who });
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
    <div className="pt-4 pb-40 break-keep">
      {/* 무료 범위 안내 */}
      <div className="text-center mb-3 anim-slide-up">
        <span
          className="text-[11px] font-extrabold px-3.5 py-1.5 rounded-full"
          style={{
            background: "linear-gradient(90deg,rgba(254,229,0,0.85),rgba(254,229,0,0.45))",
            color: "#5b4300",
          }}
        >
          🎁 무료 진단 — 온도·센 숫자까지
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

      {/* 4-2. 캡처에서 딱 걸린 말투 근거 (실제 대사 인용) */}
      {(openEvidences.length > 0 || avoidEvidences.length > 0) && (
        <div
          className="anim-slide-up rounded-[1.3rem] p-4 mb-3"
          style={{
            background: "rgba(255,255,255,0.88)",
            border: "1px solid rgba(200,180,150,0.35)",
          }}
        >
          <p className="text-[11px] font-extrabold text-gray-700 mb-2">
            🔍 캡처에서 딱 걸린 말투 근거
          </p>
          <div className="space-y-2">
            {openEvidences.map((item, idx) => (
              <div
                key={`open-${idx}`}
                className="rounded-xl px-3 py-2 text-[12px] leading-relaxed text-emerald-950"
                style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)" }}
              >
                <span className="font-extrabold text-emerald-700 mr-1.5">💚 열린 신호</span>
                {item}
              </div>
            ))}
            {avoidEvidences.map((item, idx) => (
              <div
                key={`avoid-${idx}`}
                className="rounded-xl px-3 py-2 text-[12px] leading-relaxed text-rose-950"
                style={{ background: "rgba(244,63,94,0.07)", border: "1px solid rgba(244,63,94,0.18)" }}
              >
                <span className="font-extrabold text-rose-700 mr-1.5">🧊 거리·방어 신호</span>
                {item}
              </div>
            ))}
          </div>
        </div>
      )}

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
          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-white/95 text-amber-800 border border-amber-200 align-middle">
            🔒 판정
          </span>
        </p>
      </div>

      {/* 7. 진단 ↔ 처방 경계 */}
      <div className="anim-slide-up flex items-center gap-2 mt-4 mb-1 px-1">
        <span className="h-px flex-1" style={{ background: "rgba(232,120,10,0.25)" }} />
        <span className="text-[10px] font-extrabold text-amber-700">여기까지가 진단</span>
        <span className="h-px flex-1" style={{ background: "rgba(232,120,10,0.25)" }} />
      </div>
      <p className="text-center text-[11.5px] font-bold text-gray-600 mb-2 px-2 leading-snug">
        아래 3개는 <span className="text-amber-800">처방</span>이에요 — 판정이 아니라{" "}
        <span className="text-gray-900">“뭐라고 보낼지”</span>
      </p>

      {/* 8. 잠긴 처방 3장 — 카드 전체가 결제 버튼 */}
      <div className="space-y-2">
        {PAID_CARDS.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={canPay ? onGoPremium : undefined}
            disabled={!canPay}
            aria-label={`${card.title} — 잠김, 결제하고 열기`}
            className="w-full text-left rounded-2xl px-3.5 py-3 relative overflow-hidden active:scale-[0.995] transition-transform disabled:opacity-70"
            style={{
              background: "rgba(255,255,255,0.92)",
              border: "1px solid rgba(200,180,150,0.4)",
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-base" aria-hidden>
                {card.icon}
              </span>
              <p className="text-[13px] font-extrabold text-gray-900 truncate">
                {card.title}
              </p>
              <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 shrink-0">
                🔒 잠금
              </span>
            </div>
            <div className="mt-1.5 space-y-1" aria-hidden>
              {card.bars.map((w, i) => (
                <div
                  key={i}
                  style={{
                    width: `${w}%`,
                    height: 9,
                    borderRadius: 6,
                    background:
                      "linear-gradient(90deg, rgba(120,100,70,0.26), rgba(120,100,70,0.12))",
                    filter: "blur(1.6px)",
                  }}
                />
              ))}
            </div>
            <p className="mt-1 text-[10px] text-gray-400">{card.meta}</p>
          </button>
        ))}
      </div>

      {/* 9. 손실 프레임 — 짧게 한 줄 */}
      <div className="mt-3 rounded-2xl px-3.5 py-2.5"
        style={{ background: "rgba(255,241,242,0.75)", border: "1px solid rgba(220,38,38,0.18)" }}>
        <p className="text-[12px] font-extrabold text-rose-900 leading-snug">
          여기서 닫으면, {who}의 그 짧은 답장이{" "}
          <span className="text-rose-700">“바빠서”인지 “마음이 없어서”</span>인지 계속 모른 채예요.
        </p>
      </div>

      {/* 10. 가격 허들 — 단건 1회 결제 · 커피 반 잔 */}
      <div className="mt-3 flex items-center justify-between px-1">
        <p className="text-[11px] font-bold text-gray-500">
          판정 · 속마음 3줄 · 복붙 답장 3개 · 금지 1가지
        </p>
        <p className="text-[12px] font-extrabold text-gray-800">
          ₩{price.toLocaleString()}
        </p>
      </div>
      <p className="mt-1 px-1 text-[10.5px] font-bold text-amber-800">
        정기구독 아님 · 단건 1회 결제 · 커피 반 잔 값
      </p>

      {/* 11. 공유 (유입 동선) */}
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

      {/* 12. 고정 CTA */}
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
            🔓 처방 3개 + 판정 열기 · ₩{price.toLocaleString()}
          </button>
          <p className="text-[10px] text-center text-gray-500 mt-1.5 font-bold">
            정기구독 아님 · 1회 결제 · 커피 반 잔 값
          </p>
          <p className="text-[10px] text-center text-gray-400">
            방금 올린 캡처·답변 그대로 — 다시 안 올려도 돼요
          </p>
          {typeof onAddCapturesThenPay === "function" && (
            <button
              type="button"
              onClick={onAddCapturesThenPay}
              className="mt-1 w-full py-1.5 text-[10.5px] font-bold text-amber-800 underline underline-offset-2 decoration-amber-300"
            >
              캡처를 더 넣으면 답장 텀까지 더 정확해져요 (선택)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
