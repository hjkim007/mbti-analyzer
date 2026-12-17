"use client";

import { useState } from "react";
import {
  buildSignalChips,
  resolveAttractionTemperature,
  temperatureBand,
  buildShareText,
} from "@/lib/some-signals";
import { PRODUCT_INFO } from "@/lib/business-info";
import ShareCard from "./ShareCard";

const TEXT = "var(--mbti-warm-text)";
const BODY = "var(--mbti-warm-text-body)";
const MUTED = "var(--mbti-warm-text-muted)";

/** 온도 구간 순서 — some-signals.temperatureBand 의 key 와 같다 */
const BAND_ORDER = [
  { key: "ice", label: "차가움" },
  { key: "cool", label: "미지근" },
  { key: "mild", label: "애매" },
  { key: "warm", label: "따뜻함" },
  { key: "hot", label: "뜨거움" },
  { key: "blaze", label: "활활" },
];

function FaceIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 34 34" aria-hidden="true" focusable="false">
      <circle cx="17" cy="17" r="17" fill="#FFEBD6" />
      <circle cx="12.5" cy="15.5" r="1.7" fill="#3A2A1C" />
      <circle cx="21.5" cy="15.5" r="1.7" fill="#3A2A1C" />
      <circle cx="9.6" cy="20" r="2.4" fill="#FFB8B0" />
      <circle cx="24.4" cy="20" r="2.4" fill="#FFB8B0" />
      <path d="M14 20.6c1.7 1.6 4.3 1.6 6 0" stroke="#3A2A1C" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function LockIcon({ size = 14, color = "#76593F", open = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d={open ? "M8 11V7a4 4 0 0 1 7.5-1.8" : "M8 11V7a4 4 0 0 1 8 0v4"} />
    </svg>
  );
}

function CardIcon({ kind }) {
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "#3A2A1C", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (kind === "feelings") {
    return (
      <svg {...common}>
        <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />
      </svg>
    );
  }
  if (kind === "replies") {
    return (
      <svg {...common}>
        <path d="M21 4L10 15M21 4l-7 17-4-6-6-4 17-7z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M6 18L18 6" />
    </svg>
  );
}

/**
 * 잠긴 처방 3장 — 유료 4종(판정·속마음 3줄·복붙 멘트·금지행동/타이밍)을
 * 스크롤 피로 없이 3블록으로 압축한다. 카드 아무 곳이나 누르면 결제창이 뜬다.
 */
const PAID_CARDS = [
  {
    key: "feelings",
    tint: "#FFDDE2",
    title: "상대 진짜 속마음 3줄",
    meta: "네가 적은 '그 순간' 해부 + 속마음 요약",
    bars: [94, 68],
  },
  {
    key: "replies",
    tint: "#FFF1B8",
    title: "지금 보내면 먹히는 복붙 답장 3개",
    meta: "찔러보기 · 온도 올리기 · 확인사살",
    bars: [88, 62],
  },
  {
    key: "never",
    tint: "#FFE3D3",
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
        color: "rgba(146,110,40,0.6)",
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
    title,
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

  const bandIdx = Math.max(0, BAND_ORDER.findIndex((b) => b.key === band.key));
  const tempReason = temperatureReason?.trim();

  return (
    <div className="pt-4 pb-52 break-keep flex flex-col gap-3" style={{ color: TEXT }}>
      {/* 무료 범위 안내 */}
      <span className="self-center v2-pill text-[12px] px-3.5 py-[5px]" style={{ background: "#FFF1B8", color: "#7A4B00" }}>
        무료 진단 · 온도와 센 숫자까지
      </span>

      {/* 1. 호감 온도 (히어로) */}
      <section className="v2-card-lg p-5 anim-slide-up">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-bold" style={{ color: MUTED }}>{who} 호감 온도</span>
          <span className="text-[11px] rounded-full px-2.5 py-[3px]" style={{ background: "var(--v2-soft)", color: MUTED }}>
            {chips.length > 0 ? `지표 ${chips.length}개 반영` : "지표 반영"}
          </span>
        </div>
        <div className="mt-3.5 flex flex-col items-center text-center">
          <FaceIcon />
          <p className="mt-1.5 font-extrabold leading-none tabular-nums" style={{ color: "var(--v2-temp)", fontSize: 54 }}>
            {temp.value}
            <span style={{ fontSize: 24 }}>°C</span>
          </p>
          <span className="mt-2.5 rounded-full px-3 py-[3px] text-[13px] font-extrabold" style={{ background: "#FFE7D1", color: "#9A3412" }}>
            {band.label}
          </span>
          <p className="mt-2 text-[14px] leading-[1.55]" style={{ color: BODY }}>{band.caption}</p>
        </div>
        <div className="mt-4 grid grid-cols-6 gap-1" aria-hidden>
          {BAND_ORDER.map((b, i) => (
            <span key={b.key} className="h-2.5 rounded-full" style={{ background: i <= bandIdx ? "var(--v2-progress)" : "var(--v2-progress-bg)" }} />
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-6 gap-1 text-center text-[10px]" style={{ color: MUTED }} aria-hidden>
          {BAND_ORDER.map((b, i) => (
            <span key={b.key} style={i === bandIdx ? { color: "#9A3412", fontWeight: 800 } : undefined}>{b.label}</span>
          ))}
        </div>
        {tempReason && (
          <p className="mt-3.5 rounded-2xl px-3 py-2.5 text-[13px] leading-[1.5]" style={{ background: "#FFFCF5", color: BODY }}>
            {tempReason}
          </p>
        )}
        {temperatureCap?.applied && (
          <p className="mt-2 rounded-2xl px-3 py-2 text-center text-[12px] font-bold" style={{ background: "#EEF4FF", color: "#1E40AF" }}>
            룰 상한 {temperatureCap.value}°C 적용 — 약속이 안 잡히는 조합은 온도를 억제했어요
          </p>
        )}
      </section>

      {/* 2. 추정 유형 + 3. 팩폭 한 줄 */}
      <section className="v2-card p-[18px] anim-slide-up">
        <div className="flex items-center gap-3">
          <span className="shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center text-[13px] font-extrabold tracking-[0.5px]" style={{ background: "#FEE500" }}>
            {mbtiType}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px]" style={{ color: MUTED }}>
              추정 유형 (참고){mbtiTag ? ` · ${mbtiTag}` : ""}
            </p>
            <p className="mt-0.5 text-[16px] font-extrabold truncate">
              {mbtiType} {title && <span className="text-[13px] font-medium" style={{ color: BODY }}>{title}</span>}
            </p>
          </div>
          <span className="shrink-0 text-[11px] font-bold" style={{ color: MUTED }}>확신 {guessConf}%</span>
        </div>
        <div className="h-px my-3.5" style={{ background: "var(--mbti-warm-border)" }} />
        <p className="text-[12px] font-extrabold" style={{ color: "var(--v2-pill-text)" }}>팩폭 한 줄</p>
        <p className="mt-1 text-[16px] font-extrabold leading-[1.5]">
          {oneLineConclusion?.trim() || `${who}의 말투는 원래 이렇게 짧은 편이에요.`}
        </p>
        {tags?.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {tags.slice(0, 4).map((t) => (
              <span key={t} className="text-[12px] rounded-full px-2.5 py-[3px]" style={{ background: "var(--v2-soft)", color: BODY }}>
                {t}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 4. 캡처에서 직접 센 숫자 */}
      {chips.length > 0 && (
        <section className="anim-slide-up">
          <p className="text-[14px] font-extrabold px-1 mt-1 mb-2">캡처에서 직접 센 숫자</p>
          <div className="grid grid-cols-2 gap-2">
            {chips.map((c, i) => (
              <div
                key={c.key}
                className="v2-card rounded-[18px] px-3.5 py-3"
                style={chips.length % 2 === 1 && i === chips.length - 1 ? { gridColumn: "span 2" } : undefined}
              >
                <p className="text-[12px]" style={{ color: MUTED }}>{c.label}</p>
                <p className="mt-0.5 text-[15px] font-extrabold truncate">{c.value}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. 주관식 장면 */}
      {(tease.moment || tease.line) && (
        <section className="rounded-3xl px-[18px] py-4 anim-slide-up" style={{ background: "#FFFAEC", border: "1px solid #F4E0B8" }}>
          <p className="text-[12px] font-extrabold" style={{ color: "var(--v2-pill-text)" }}>네가 적은 그 상황까지 넣으면…</p>
          {tease.moment && (
            <p className="mt-1.5 text-[14px] font-bold" style={{ color: BODY }}>「{tease.moment}」</p>
          )}
          {tease.line && <p className="mt-1 text-[14px] leading-[1.55]">{tease.line}</p>}
          {codeSummary?.flags?.[0] && (
            <p className="mt-1.5 text-[12px]" style={{ color: "#9A3412" }}>모순 신호 · {codeSummary.flags[0].label}</p>
          )}
        </section>
      )}

      {/* 6. 맞춤 미끼 한 줄 */}
      <section className="rounded-3xl bg-white px-[18px] py-4 anim-slide-up" style={{ border: "1.5px solid #F6C98E" }}>
        <p className="text-[12px] font-extrabold" style={{ color: "var(--v2-pill-text)" }}>{who}에게 지금 필요한 한 줄</p>
        <p className="mt-1.5 text-[16px] font-extrabold leading-snug">{bait.lead}</p>
        <p className="mt-1 text-[13px] leading-snug" style={{ color: BODY }}>{bait.signals}</p>
        <p className="mt-2 text-[14px] font-extrabold leading-snug flex flex-wrap items-center gap-1.5">
          {bait.lockedLabel} <LockedTail blocks={6} />
          <span className="v2-pill text-[11px] px-2 py-[2px]" style={{ background: "#FFF1DC", color: "#9A3412" }}>
            <LockIcon size={10} color="#9A3412" />
            판정
          </span>
        </p>
      </section>

      {/* 7. 진단 ↔ 처방 경계 */}
      <div className="mt-2 flex items-center gap-2.5">
        <span className="h-px flex-1" style={{ background: "#EBD3AE" }} />
        <span className="text-[12px] font-extrabold" style={{ color: "var(--v2-pill-text)" }}>여기까지가 진단</span>
        <span className="h-px flex-1" style={{ background: "#EBD3AE" }} />
      </div>
      <p className="-mt-1 text-center text-[14px]" style={{ color: BODY }}>
        아래 3개는 <b style={{ color: "#9A3412" }}>처방</b>이에요 — 판정이 아니라 <b style={{ color: TEXT }}>&ldquo;뭐라고 보낼지&rdquo;</b>
      </p>

      {/* 8. 잠긴 처방 3장 — 카드 전체가 결제 버튼 */}
      <div className="flex flex-col gap-2">
        {PAID_CARDS.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={canPay ? onGoPremium : undefined}
            disabled={!canPay}
            aria-label={`${card.title} — 잠김, 결제하고 열기`}
            className="v2-card rounded-[22px] w-full text-left px-4 py-3.5 active:scale-[0.995] transition-transform disabled:opacity-70"
          >
            <div className="flex items-center gap-2.5">
              <span className="shrink-0 w-[34px] h-[34px] rounded-xl flex items-center justify-center" style={{ background: card.tint }}>
                <CardIcon kind={card.key} />
              </span>
              <span className="text-[15px] font-extrabold truncate">{card.title}</span>
              <span className="ml-auto shrink-0 rounded-full px-2 py-[2px] text-[11px] font-bold" style={{ background: "#FFF1DC", color: "#9A3412" }}>
                잠금
              </span>
            </div>
            <div className="ml-11 mt-2.5 flex flex-col gap-1.5" aria-hidden>
              {card.bars.map((w, i) => (
                <span key={i} className="block h-[9px] rounded-md" style={{ width: `${w}%`, background: "#EFE3CF", filter: "blur(1.5px)" }} />
              ))}
            </div>
            <p className="ml-11 mt-2 text-[12px]" style={{ color: MUTED }}>{card.meta}</p>
          </button>
        ))}
      </div>

      {/* 9. 손실 프레임 */}
      <p className="rounded-[18px] px-3.5 py-3 text-[13px] font-bold leading-[1.5]" style={{ background: "#FFF1EE", color: "#7F1D1D" }}>
        여기서 닫으면, {who}의 그 짧은 답장이 &ldquo;바빠서&rdquo;인지 &ldquo;마음이 없어서&rdquo;인지 계속 모른 채예요.
      </p>

      {/* 10. 가격 */}
      <div className="flex items-center justify-between px-1">
        <span className="text-[12px]" style={{ color: BODY }}>판정 · 속마음 3줄 · 복붙 답장 3개 · 금지 1가지</span>
        <span className="text-[15px] font-extrabold">₩{price.toLocaleString()}</span>
      </div>

      {/* 11. 공유 */}
      <div className="text-center">
        <button
          type="button"
          onClick={handleShare}
          className="h-11 px-4 text-[14px] font-bold underline underline-offset-[3px]"
          style={{ color: "#9A3412" }}
        >
          친구한테 물어보기 · 링크 보내기
        </button>
        {shareNote && <p className="text-[12px]" style={{ color: MUTED }}>{shareNote}</p>}
      </div>

      <div className="mt-2">
        <ShareCard result={result} targetName={targetName} />
      </div>

      <button type="button" onClick={onReset} className="v2-btn-ghost w-full h-[50px] text-[14px]">
        다시 분석하기
      </button>

      <p className="text-center text-[12px] leading-relaxed px-2" style={{ color: MUTED }}>
        재미로 보는 추정이에요. 사람 마음은 네 글자로 잘리지 않아요.
      </p>

      {/* 12. 고정 CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none">
        <div
          className="max-w-lg mx-auto px-5 pt-3 pb-5 pointer-events-auto"
          style={{ background: "linear-gradient(0deg, #FFF4DE 80%, rgba(255,244,222,0))" }}
        >
          <button
            type="button"
            onClick={onGoPremium}
            className="v2-btn-primary w-full h-[58px] text-[16px] flex items-center justify-center gap-1.5"
          >
            <LockIcon size={18} color="#3A2A1C" open />
            처방 3개 + 판정 열기 · ₩{price.toLocaleString()}
          </button>
          <p className="mt-1.5 text-center text-[12px]" style={{ color: BODY }}>
            정기구독 아님 · 1회 결제 · 커피 반 잔 값
          </p>
          <p className="text-center text-[12px]" style={{ color: MUTED }}>
            방금 올린 캡처·답변 그대로 — 다시 안 올려도 돼요
          </p>
          {typeof onAddCapturesThenPay === "function" && (
            <button
              type="button"
              onClick={onAddCapturesThenPay}
              className="mt-0.5 w-full h-8 text-[12px] underline underline-offset-[3px]"
              style={{ color: "#9A3412" }}
            >
              캡처를 더 넣으면 답장 텀까지 더 정확해져요 (선택)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
