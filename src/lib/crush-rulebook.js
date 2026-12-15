/**
 * 카톡 썸 스캐너 v2 — 코드 룰북 & 스코어링 엔진.
 *
 * 설계 원칙(설계서 §1): "AI 단독 추측 금지".
 * 여기서 **관계 유형 보정 + 8문항 점수/신호 태그 + 모순 플래그 + 점수 상한선**을
 * 결정론적으로 확정해 프롬프트에 넘기고, AI는 카톡 인용·주관식 해부·MBTI 기준선만 맡는다.
 *
 * 모든 함수는 순수 함수다(같은 입력 → 같은 JSON). 서버(API route)와 클라이언트
 * (입력 화면 미리보기·결과 표시)가 같은 값을 공유한다.
 */
import {
  CRUSH_ANSWER_IDS,
  CRUSH_QUESTION_MAP,
  CRUSH_RELATION_LABEL_MAP,
  CRUSH_PERIOD_LABEL_MAP,
  CRUSH_CLOSENESS_LABEL_MAP,
  CRUSH_MBTI_UNKNOWN,
} from "@/constants/crush-scan";

/** 온도 계산 기준값 */
const BASE_TEMP = 50;
/** 8문항 합산(-118~118)을 온도 변화량(-50~+50)으로 스케일 */
const SCORE_TO_TEMP = 0.42;
export const MAX_ABS_BEHAVIOR_SCORE = 118;

/** 가중치 비율(설계서 §4-1): 현실 50% + 카톡 35% + MBTI·주관식 15% */
export const SIGNAL_WEIGHTS = { behavior: 0.5, kakao: 0.35, mbtiStory: 0.15 };

/** 친밀도 보정(생활 맥락) — 근거: "단둘이 자주 봄"은 이미 사적 관계 진입 신호 */
const CLOSENESS_DELTA = { awkward: -3, casual: 0, joke: 1, often: 4 };
/** 알고 지낸 기간 보정 — 1달 미만은 아직 판단 근거가 얕다 */
const PERIOD_DELTA = { under1m: -2, m1to6: 0, m6to2y: 1, over2y: 0 };

const clamp = (n, min, max) => Math.min(max, Math.max(min, Math.round(n)));

/** 8문항 답 → 항목별 점수(가중치 적용 전 점수는 option.score, 적용 후 base) */
function buildItems(answers) {
  return CRUSH_ANSWER_IDS.map((id) => {
    const q = CRUSH_QUESTION_MAP[id];
    const opt = q.options.find((o) => o.value === answers[id]);
    const base = (opt?.score ?? 0) * (q.weight || 1);
    return {
      id,
      label: q.label,
      question: q.question,
      weight: q.weight || 1,
      value: answers[id],
      optionLabel: opt?.label || "",
      tag: opt?.tag || "보류",
      base,
      score: base,
      adjustments: [],
    };
  });
}

/**
 * 관계 유형별 해석 보정(설계서 §3).
 * 같은 행동도 관계가 다르면 점수가 달라진다 — 보정 내역은 notes로 남긴다.
 */
function applyRelationRules({ relationType, answers, items, caps, notes }) {
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));

  const setTo = (id, value, reason) => {
    const it = byId[id];
    if (!it || it.score === value) return;
    it.adjustments.push({ from: it.score, to: value, reason });
    it.score = value;
  };
  const scale = (id, mult, reason) => {
    const it = byId[id];
    if (!it) return;
    const to = Math.round(it.score * mult);
    if (to === it.score) return;
    it.adjustments.push({ from: it.score, to, reason });
    it.score = to;
  };

  if (relationType === "dating") {
    notes.push({
      rule: "소개팅·데이팅앱",
      effect: "만남 추진력이 곧 호감도",
      reason: "애프터를 미루는 관계는 카톡 톤과 무관하게 온도를 낮게 잡는다",
    });
    if (answers.meet === "delay") {
      caps.push({
        value: 50,
        rule: "소개팅 + 애프터 미룸",
        reason: "소개팅에서 약속을 자꾸 미루면 카톡이 다정해도 50°C 상한",
      });
    }
    return;
  }

  if (relationType === "work") {
    notes.push({
      rule: "직장·동료",
      effect: "공적 선 밖(퇴근 후 사적 연락·1:1 챙김)만 신호로 인정",
      reason: "업무시간 친절·단톡 리액션은 매너이므로 호감 점수를 주지 않는다",
    });
    if (byId.offline?.value === "normal") {
      setTo("offline", 0, "누구에게나 무난·친절 = 직장 매너 (0점)");
    }
    if (byId.public?.value === "same") {
      setTo("public", 0, "모두에게 똑같이 다정 = 공적 태도 (0점)");
    }
    if (byId.contact?.value === "work") {
      setTo("contact", 0, "업무·모임 용건 연락 = 공적 채널 (0점)");
    }
    return;
  }

  if (relationType === "club") {
    const hasPrivate =
      answers.contact === "them" ||
      answers.meet === "lead" ||
      answers.gap === "themAgain";
    notes.push({
      rule: "스터디·동호회·모임",
      effect: hasPrivate
        ? "모임 밖 사적 신호가 있어 단둘·사적 톡을 결정타로 반영"
        : "모임 안에서만 잘해주는 것은 친목 점수(30%)만 인정",
      reason: "모임 분위기에서의 호의는 관계 밖으로 나와야 호감이 된다",
    });
    if (!hasPrivate) {
      ["offline", "public", "memory", "touch"].forEach((id) => {
        if (["onlyme", "tipped", "detail", "close"].includes(byId[id]?.value)) {
          scale(id, 0.2, "모임 안 호의 = 친목 점수 20%만 인정(사적 신호 없음)");
        }
      });
      if (byId.public?.value === "same") {
        setTo("public", 0, "모임에서 모두에게 다정 = 친목 (0점)");
      }
      /* 사적 신호 없는 모임 관계는 친목 할인 */
      const meetItem = byId.meet;
      meetItem.adjustments.push({
        from: meetItem.score,
        to: meetItem.score - 6,
        reason: "모임 안 관계 할인",
      });
      meetItem.score -= 6;
    }
    return;
  }

  if (relationType === "oldfriend") {
    notes.push({
      rule: "학교·오래된 친구",
      effect: "선톡·장난 가중치 ↓, 이성 언급 반응·스킨십 가중치 ↑",
      reason: "원래 편한 사이라 선톡만으로는 호감을 가르기 어렵다",
    });
    if (["them", "half"].includes(byId.contact?.value)) {
      scale("contact", 0.5, "오래된 친구의 선톡은 기본값 — 가중치 50%");
    }
    if (byId.jealousy?.value === "care") {
      scale("jealousy", 1.5, "오래된 친구의 질투 반응은 이례적 — 가중치 150%");
    }
    if (byId.touch?.value === "close") {
      scale("touch", 1.5, "오래된 친구의 스킨십 변화는 결정적 — 가중치 150%");
    }
    return;
  }

  notes.push({
    rule: "기타",
    effect: "관계 보정 없음",
    reason: "관계 유형을 특정하지 못해 8문항 원점수만 사용",
  });
}

/**
 * 모순 교차 검증 — 자동 플래그(설계서 §4-3).
 * 카톡 지표는 AI가 세지만, 8문항만으로도 확정되는 조합은 코드가 먼저 박아 둔다.
 */
function buildFlags(answers, relationType) {
  const flags = [];

  if (answers.offline === "onlyme" && (answers.contact === "me" || answers.gap === "none")) {
    flags.push({
      code: "카톡단답_오프호감",
      label: "오프는 뜨거운데 카톡은 내가 먼저",
      meaning: "행동파 진심 가능성 높음 — 마음이 없는 게 아니라 표현 채널이 다른 사람",
      verdictHint: "호감 쪽",
      weight: "행동(오프) 우선",
    });
  }

  if (
    answers.meet === "delay" &&
    (answers.contact === "them" || answers.gap === "themAgain" || answers.memory === "detail")
  ) {
    flags.push({
      code: "카톡다정_만남회피",
      label: "카톡은 다정한데 약속만 안 잡힘",
      meaning: "친절한 어장/거리두기 가능성 경고 — 호의와 확신을 분리해서 볼 것",
      verdictHint: "어장/거리두기 쪽",
      weight: "만남 회피 우선",
    });
  }

  /* 직장·모임은 '모두에게 다정'이 구조적 기본값이라 모순 플래그로 세우지 않는다 */
  if (
    answers.offline === "normal" &&
    answers.public === "same" &&
    relationType !== "work" &&
    relationType !== "club"
  ) {
    flags.push({
      code: "모두에게_다정",
      label: "모두에게 똑같이 다정",
      meaning: "나한테만 특별한 건지 검증 필요 — 1:1 사적 신호가 있는지 봐야 함",
      verdictHint: "판정 보류 쪽",
      weight: "1:1 신호 확인",
    });
  }

  if (answers.offline === "distant" && answers.contact === "them") {
    flags.push({
      code: "오프거리감_카톡친절",
      label: "카톡은 먼저 하는데 만나면 거리둠",
      meaning: "대면 회피가 우선 신호 — 온라인 호의가 오프로 넘어오지 않는 상태",
      verdictHint: "거리두기 쪽",
      weight: "오프 신호 우선",
    });
  }

  if (answers.jealousy === "cheer" && answers.gap === "themAgain") {
    flags.push({
      code: "소개해줌_선긋기",
      label: "응원·소개 + 먼저 연락",
      meaning: "호의는 있지만 연애 라인이 아닐 수 있음 — 이성적 선긋기 신호",
      verdictHint: "애매/거리두기 쪽",
      weight: "이성 언급 우선",
    });
  }

  return flags;
}

/**
 * MBTI 기준선 보정 가이드(설계서 §4-2) — 카톡 신호의 가감을 얼마나 믿을지.
 * 실제 온도 가감은 AI가 카톡 지표에 적용하고, 코드는 배율·경고만 확정해 넘긴다.
 */
function buildMbtiBaseline({ myMbti, targetMbti }) {
  const targetKnown = Boolean(targetMbti) && targetMbti !== CRUSH_MBTI_UNKNOWN;
  const target = targetKnown ? targetMbti : "";
  const my = myMbti || "";

  const introvertTarget = target.startsWith("I");
  const warmExtravertTarget = target.startsWith("E") && target[2] === "F";

  let myBias = null;
  if (my[1] === "N" && my[2] === "F") myBias = "overread";
  else if (my[2] === "T") myBias = "underread";

  return {
    targetMbti: targetKnown ? target : CRUSH_MBTI_UNKNOWN,
    targetKnown,
    myMbti: my,
    /** 내향·무뚝뚝형: 카톡 단답 감점 50% 완화(단, 만남 회피는 유지) */
    kakaoPenaltyScale: introvertTarget ? 0.5 : 1,
    /** 외향·다정형: 이모지·다정함 가산점 50% 축소 */
    warmthBonusScale: warmExtravertTarget ? 0.5 : 1,
    myBias,
    notes: [
      introvertTarget
        ? `상대 ${target} = 내향·무뚝뚝형 → 카톡 단답 감점 50% 완화 (만남 회피는 그대로 감점)`
        : null,
      warmExtravertTarget
        ? `상대 ${target} = 외향·다정형 → 이모지·다정함 가산점 50% 축소 (원래 다정할 확률 높음)`
        : null,
      myBias === "overread"
        ? `내 ${my} = 직관·감정형 → 과대해석 경계 (호의를 호감으로 키워 읽지 않기)`
        : null,
      myBias === "underread"
        ? `내 ${my} = 사고형 → 긍정 신호 과소평가 보정 (근거 있는 호감은 인정하기)`
        : null,
      !targetKnown ? "상대 MBTI 모름 → 카톡 말투만으로 추정(기준선 보정 없음)" : null,
    ].filter(Boolean),
  };
}

/** 주관식 첫 문장(최대 40자) — 화면·프롬프트에서 '그 순간'을 그대로 인용할 때 쓴다 */
function firstSentence(text, max = 40) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  const cut = t.split(/(?<=[.!?])\s|\.{3,}|…/)[0] || t;
  return cut.length > max ? `${cut.slice(0, max)}…` : cut;
}

function verdictHintOf({ flags, temperatureCap, rawScore }) {
  if (temperatureCap != null) return "어장/거리두기 우선 검토";
  if (flags.some((f) => f.verdictHint === "호감 쪽")) return "호감 우선(오프 신호 강함)";
  if (flags.some((f) => f.verdictHint === "어장/거리두기 쪽")) {
    return "어장/거리두기 경계";
  }
  if (rawScore >= 40) return "호감 우선";
  if (rawScore <= -20) return "거리두기/무관심 쪽";
  return "판정 보류 가능";
}

/**
 * 8문항 + 관계 유형 + 생활 맥락 → 결정론적 요약 JSON.
 *
 * @param {object} p
 * @param {{ relationType: string, relationTypeOther?: string, knownPeriod: string, closeness: string, myMbti: string, targetMbti: string }} p.background
 * @param {Record<string,string>} p.answers
 * @param {string} [p.story] 필수 주관식
 * @param {string} [p.extra] 선택 주관식
 */
export function evaluateCrushSignals({ background, answers, story = "", extra = "" }) {
  const items = buildItems(answers);
  const relationNotes = [];
  const caps = [];
  applyRelationRules({
    relationType: background.relationType,
    answers,
    items,
    caps,
    notes: relationNotes,
  });

  /**
   * 점수 상한선 룰(설계서 §4-4) — 관계 유형과 무관하게 적용되는 논리 붕괴 차단.
   * 만남 추진력=자꾸 미룸 AND 연락 주도권=거의 나 → 카톡이 아무리 다정해도 52°C 이하.
   */
  if (answers.meet === "delay" && answers.contact === "me") {
    caps.push({
      value: 52,
      rule: "만남 회피 + 내가 선톡",
      reason:
        "약속은 안 잡히는데 연락은 내가 먼저 — 카톡 말투가 좋아도 52°C 이하로 제한하고 어장/거리두기를 먼저 검토",
    });
  }

  const rawScore = items.reduce((sum, i) => sum + i.score, 0);
  const lifeDelta =
    (CLOSENESS_DELTA[background.closeness] ?? 0) +
    (PERIOD_DELTA[background.knownPeriod] ?? 0);

  const holdCount = items.filter((i) => i.tag === "보류").length;
  const coverage = items.length - holdCount;

  const flags = buildFlags(answers, background.relationType);
  const temperatureCap = caps.length
    ? Math.min(...caps.map((c) => c.value))
    : null;

  /** 커버리지(보류가 많을수록) 낮으면 점수를 50 쪽으로 수축 — 근거 없는 극단값 방지 */
  const coverageFactor = 0.6 + 0.4 * (coverage / items.length);
  const effectiveScore = rawScore * coverageFactor;

  let behaviorTemperature = clamp(BASE_TEMP + effectiveScore * SCORE_TO_TEMP + lifeDelta, 0, 100);
  let capApplied = false;
  if (temperatureCap != null && behaviorTemperature > temperatureCap) {
    behaviorTemperature = temperatureCap;
    capApplied = true;
  }

  const mbtiBaseline = buildMbtiBaseline({
    myMbti: background.myMbti,
    targetMbti: background.targetMbti,
  });

  const relationLabel =
    background.relationType === "other" && background.relationTypeOther
      ? `기타(${background.relationTypeOther})`
      : CRUSH_RELATION_LABEL_MAP[background.relationType] || "";

  const storyMoment = firstSentence(story);
  const storyPresent = storyMoment.length > 0;

  const publicSummary = {
    relationType: background.relationType,
    relationLabel,
    knownPeriodLabel: CRUSH_PERIOD_LABEL_MAP[background.knownPeriod] || "",
    closenessLabel: CRUSH_CLOSENESS_LABEL_MAP[background.closeness] || "",
    myMbti: background.myMbti,
    targetMbti: mbtiBaseline.targetKnown ? mbtiBaseline.targetMbti : CRUSH_MBTI_UNKNOWN,
    targetMbtiKnown: mbtiBaseline.targetKnown,
    behaviorScore: rawScore,
    behaviorScoreRange: [-MAX_ABS_BEHAVIOR_SCORE, MAX_ABS_BEHAVIOR_SCORE],
    behaviorTemperature,
    coverage,
    coverageFactor,
    holdCount,
    lifeDelta,
    temperatureCap,
    capApplied,
    flags,
    relationAdjustments: items.flatMap((i) =>
      i.adjustments.map((a) => ({ id: i.id, label: i.label, ...a })),
    ),
    mbtiBaseline,
    verdictHint: verdictHintOf({ flags, temperatureCap, rawScore }),
    storyMoment,
    storyPresent,
    weights: SIGNAL_WEIGHTS,
  };

  return {
    ok: true,
    items,
    answers,
    background,
    story,
    extra,
    rawScore,
    effectiveScore,
    coverage,
    coverageFactor,
    holdCount,
    lifeDelta,
    relationNotes,
    flags,
    caps,
    temperatureCap,
    capApplied,
    behaviorTemperature,
    mbtiBaseline,
    verdictHint: publicSummary.verdictHint,
    storyMoment,
    storyPresent,
    publicSummary,
    promptBlock: buildPromptBlock({
      background,
      relationLabel,
      items,
      rawScore,
      effectiveScore,
      coverage,
      coverageFactor,
      holdCount,
      lifeDelta,
      relationNotes,
      flags,
      caps,
      temperatureCap,
      behaviorTemperature,
      mbtiBaseline,
      storyMoment,
      storyPresent,
      extra,
      verdictHint: publicSummary.verdictHint,
    }),
    freeTeaseFallback: buildFreeTeaseFallback({ flags, storyMoment, temperatureCap }),
  };
}

function buildFreeTeaseFallback({ flags, storyMoment, temperatureCap }) {
  const primary = flags[0];
  const line = primary
    ? `${primary.label}: ${primary.meaning}`
    : temperatureCap != null
      ? "약속이 안 잡히는 조합 — 카톡 톤보다 '만남이 되는지'가 답이에요."
      : "네가 적은 그 장면, 8문항 조합이랑 겹치는 지점부터 갈려요.";
  return {
    moment: storyMoment || "",
    line,
    flagCode: primary?.code || null,
  };
}

/** 프롬프트 주입용 텍스트(한국어) — AI가 그대로 읽고 판정 근거로 쓴다 */
function buildPromptBlock({
  background,
  relationLabel,
  items,
  rawScore,
  effectiveScore,
  coverage,
  coverageFactor,
  holdCount,
  lifeDelta,
  relationNotes,
  flags,
  caps,
  temperatureCap,
  behaviorTemperature,
  mbtiBaseline,
  storyMoment,
  storyPresent,
  extra,
  verdictHint,
}) {
  const itemLines = items
    .map(
      (i) =>
        `- ${i.label}${i.weight > 1 ? ` (×${i.weight})` : ""}: ${i.optionLabel} → ${i.score > 0 ? "+" : ""}${i.score}점 [${i.tag}]` +
        (i.adjustments.length
          ? ` · 보정 ${i.adjustments.map((a) => `${a.from}→${a.to}(${a.reason})`).join(", ")}`
          : ""),
    )
    .join("\n");

  const flagLines = flags.length
    ? flags.map((f) => `- [FLAG: ${f.code}] ${f.label} → ${f.meaning}`).join("\n")
    : "- 없음 (8문항 안에서 확정되는 모순 조합 없음. 카톡 지표와 어긋나면 AI가 플래그를 추가한다)";

  const capLines = caps.length
    ? caps
        .map((c) => `- ${c.rule} → 최대 ${c.value}°C (${c.reason})`)
        .join("\n")
    : "- 없음";

  return `## [코드 룰북 선계산 — 이 값은 확정이다. 바꾸지 말고 근거로 쓴다]
- 관계 유형: ${relationLabel} / 알고 지낸 기간: ${CRUSH_PERIOD_LABEL_MAP[background.knownPeriod]} / 친밀도: ${CRUSH_CLOSENESS_LABEL_MAP[background.closeness]}
- 내 MBTI: ${background.myMbti} / 상대 MBTI: ${mbtiBaseline.targetKnown ? mbtiBaseline.targetMbti : "모름(추정)"}
- 행동 8문항 (가중치 적용 후):
${itemLines}
- 8문항 합산: ${rawScore}점 (범위 -${MAX_ABS_BEHAVIOR_SCORE}~+${MAX_ABS_BEHAVIOR_SCORE}) · 응답 커버리지 ${coverage}/8 (보류 ${holdCount}개, 커버리지 계수 ${coverageFactor.toFixed(2)})
- 생활 맥락 보정(친밀도·기간): ${lifeDelta > 0 ? "+" : ""}${lifeDelta}
- 관계 유형 보정 원칙: ${relationNotes.map((n) => `${n.rule} — ${n.effect}`).join(" / ")}
- **행동 기반 온도 = ${behaviorTemperature}°C** (50 + ${Math.round(effectiveScore)}×0.42 ${lifeDelta >= 0 ? "+" : "-"} ${Math.abs(lifeDelta)})
- 모순 플래그(코드 확정):
${flagLines}
- 점수 상한선 룰:
${capLines}
- MBTI 기준선 보정 가이드:
${mbtiBaseline.notes.map((n) => `  · ${n}`).join("\n") || "  · 없음"}
- 판정 힌트(코드): ${verdictHint}

## 최종 온도 계산식 (설계서 §4-1)
최종 attractionTemperature = 0.5 × 행동 기반 온도(${behaviorTemperature}) + 0.35 × 카톡 지표 온도 + 0.15 × MBTI·주관식 보정.
- 카톡 지표 온도는 [A] 캡처에서 센 선톡·질문·답장 텀·이모지·회피/여지로 0~100을 만든다.
- MBTI·주관식 보정은 -6~+6 범위로만 움직인다(과대해석/과소평가 보정).
- **상한선: ${temperatureCap != null ? `최대 ${temperatureCap}°C — 이 값을 넘길 수 없다.` : "없음"}**
- 보류가 많아 커버리지가 낮으면(4개 이하) 온도를 50 근처로 보수적으로 두고 확신도를 낮춘다.

## [C] 주관식 (사용자가 직접 적은 결정적 장면)
- [C-1] 필수(결정적 순간): ${storyPresent ? `"${storyMoment}" (원문 전체를 인용·해부 대상으로 삼는다)` : "(비어 있음)"}
- [C-2] 선택(큰 이슈·최근 이슈 & 현재 관계 상태): ${extra || "(없음)"}
- [C-2]가 있으면 판정·해부의 전제로 쓰고 없으면 지어내지 않는다.`;
}

/**
 * 서버 측 온도 클램핑(설계서 §4-4).
 * AI가 상한을 넘겨도 여기서 실제로 잘라낸다.
 * @param {unknown} rawTemp
 * @param {{ temperatureCap?: number|null, behaviorTemperature?: number }} summary
 */
export function clampFinalTemperature(rawTemp, summary) {
  const fallback = Number(summary?.behaviorTemperature);
  const n = Number(rawTemp);
  const base = Number.isFinite(n) ? n : Number.isFinite(fallback) ? fallback : 55;
  const capped = clamp(base, 0, 100);
  const cap = summary?.temperatureCap;
  if (typeof cap === "number" && capped > cap) {
    return { value: cap, capped: true, cap, requested: capped };
  }
  return { value: capped, capped: false, cap: typeof cap === "number" ? cap : null, requested: capped };
}
