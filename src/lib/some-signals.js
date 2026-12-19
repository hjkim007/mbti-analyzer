/**
 * 썸·짝사랑 지표(signalMetrics) · 호감 온도 공통 유틸
 * — API 응답(Gemini) → 화면 표시용 정규화와 파생값만 담당한다.
 *   무료 결과(FreeResultLocked)와 유료 결과(PremiumValueStack)·공유 카드가 같은 값을 쓴다.
 */

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const str = (v) => (typeof v === "string" ? v.trim() : "");

function nonNegInt(v) {
  const n = num(v);
  if (n == null) return null;
  return Math.max(0, Math.min(200, Math.round(n)));
}

function labelOf(raw, allowed, fallback = "") {
  const s = str(raw).replace(/\s/g, "");
  if (!s) return fallback;
  for (const a of allowed) {
    if (s === a) return a;
  }
  for (const a of allowed) {
    if (s.includes(a)) return a;
  }
  return fallback;
}

/**
 * Gemini가 준 signalMetrics를 화면에서 바로 쓸 수 있는 형태로 정리한다.
 * 값이 없으면 null 을 돌려주고, 화면은 그 블록을 숨긴다(없는 수치를 만들지 않는다).
 */
export function normalizeSignalMetrics(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  const init = raw.initiation && typeof raw.initiation === "object" ? raw.initiation : null;
  const q = raw.questions && typeof raw.questions === "object" ? raw.questions : null;
  const tempo = raw.replyTempo && typeof raw.replyTempo === "object" ? raw.replyTempo : null;
  const emoji = raw.emojiDensity && typeof raw.emojiDensity === "object" ? raw.emojiDensity : null;
  const addr = raw.addressShift && typeof raw.addressShift === "object" ? raw.addressShift : null;

  const out = {
    initiation: init
      ? {
          them: nonNegInt(init.them),
          me: nonNegInt(init.me),
          note: str(init.note),
        }
      : null,
    questions: q
      ? {
          them: nonNegInt(q.them),
          me: nonNegInt(q.me),
          note: str(q.note),
        }
      : null,
    replyTempo: tempo
      ? {
          label: labelOf(tempo.label, ["빠름", "보통", "느림", "들쭉날쭉", "확인불가"]),
          note: str(tempo.note),
        }
      : null,
    emojiDensity: emoji
      ? {
          label: labelOf(emoji.label, ["높음", "보통", "낮음", "확인불가"]),
          note: str(emoji.note),
        }
      : null,
    addressShift: addr
      ? { from: str(addr.from).slice(0, 20), to: str(addr.to).slice(0, 20), note: str(addr.note) }
      : null,
    openness: Array.isArray(raw.openness) ? raw.openness.map(str).filter(Boolean).slice(0, 4) : [],
    avoidance: Array.isArray(raw.avoidance) ? raw.avoidance.map(str).filter(Boolean).slice(0, 4) : [],
  };

  const hasAny =
    out.initiation ||
    out.questions ||
    out.replyTempo ||
    out.emojiDensity ||
    out.addressShift ||
    out.openness.length ||
    out.avoidance.length;
  return hasAny ? out : null;
}

/** 0~100 정수로 자른다 */
export function clampPercent(v, fallback = 0) {
  const n = num(v);
  if (n == null) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/**
 * 호감 온도 — 모델이 준 값을 우선 쓰고, 없으면 지표로 계산한다.
 * (지표도 없으면 확신도와 무관하게 중립 55를 써서 '근거 없는 숫자'를 만들지 않는다)
 * @returns {{ value: number, source: "model"|"signals"|"default" }}
 */
export function resolveAttractionTemperature(result) {
  if (!result || typeof result !== "object") return { value: 55, source: "default" };

  const direct = num(result.attractionTemperature);
  if (direct != null) {
    return { value: clampPercent(direct, 55), source: "model" };
  }

  const m = normalizeSignalMetrics(result.signalMetrics);
  if (!m) return { value: 55, source: "default" };

  let score = 50;
  if (m.initiation?.them != null && m.initiation?.me != null) {
    score += Math.max(-8, Math.min(8, (m.initiation.them - m.initiation.me) * 2));
  }
  if (m.questions?.them != null && m.questions?.me != null) {
    score += Math.max(-6, Math.min(6, (m.questions.them - m.questions.me) * 1.5));
  }
  if (m.replyTempo?.label === "빠름") score += 6;
  if (m.replyTempo?.label === "느림") score -= 6;
  if (m.emojiDensity?.label === "높음") score += 4;
  if (m.emojiDensity?.label === "낮음") score -= 2;
  if (m.addressShift?.to) score += 4;
  score += Math.min(4, m.openness.length * 2);
  score -= Math.min(6, m.avoidance.length * 3);

  return { value: clampPercent(score, 55), source: "signals" };
}

/** 온도 구간 — 라벨·색·한 줄 해석 */
export function temperatureBand(value) {
  const v = clampPercent(value, 55);
  if (v < 25) {
    return {
      key: "ice",
      label: "차가움",
      color: "#3B82F6",
      from: "#93C5FD",
      to: "#2563EB",
      caption: "지금은 상대 반응이 확실히 적은 구간이에요",
    };
  }
  if (v < 40) {
    return {
      key: "cool",
      label: "미지근",
      color: "#0EA5E9",
      from: "#7DD3FC",
      to: "#0284C7",
      caption: "아예 없는 건 아닌데, 아직 아껴두는 느낌이에요",
    };
  }
  if (v < 55) {
    return {
      key: "mild",
      label: "애매",
      color: "#F59E0B",
      from: "#FCD34D",
      to: "#D97706",
      caption: "호감과 예의가 딱 반반 — 제일 헷갈리는 구간이에요",
    };
  }
  if (v < 70) {
    return {
      key: "warm",
      label: "따뜻함",
      color: "#F97316",
      from: "#FDBA74",
      to: "#EA580C",
      caption: "표면적으로는 반응이 살아 있어요. 이유는 판정에서 갈려요",
    };
  }
  if (v < 85) {
    return {
      key: "hot",
      label: "뜨거움",
      color: "#EF4444",
      from: "#FCA5A5",
      to: "#DC2626",
      caption: "반응 밀도가 높아요. 호감인지 성격인지가 관건이에요",
    };
  }
  return {
    key: "blaze",
    label: "활활",
    color: "#DC2626",
    from: "#F87171",
    to: "#991B1B",
    caption: "거의 다 왔어요. 확신만 없어서 못 넘는 단계",
  };
}

/** '어장 vs 호감' 판정 라벨의 색·아이콘 */
export function verdictTone(label) {
  const s = str(label);
  if (s.includes("호감")) {
    return { color: "#DC2626", bg: "rgba(220,38,38,0.10)", border: "rgba(220,38,38,0.28)" };
  }
  if (s.includes("어장")) {
    return { color: "#2563EB", bg: "rgba(37,99,235,0.10)", border: "rgba(37,99,235,0.28)" };
  }
  if (s.includes("보류")) {
    return { color: "#6B7280", bg: "rgba(107,114,128,0.10)", border: "rgba(107,114,128,0.28)" };
  }
  return { color: "#B45309", bg: "rgba(180,83,9,0.10)", border: "rgba(180,83,9,0.28)" };
}

/** 지표 → 짧은 칩 문구 (없는 지표는 칩을 만들지 않는다) */
export function buildSignalChips(result) {
  const m = normalizeSignalMetrics(result?.signalMetrics);
  if (!m) return [];
  const chips = [];
  if (m.initiation?.them != null && m.initiation?.me != null) {
    const total = m.initiation.them + m.initiation.me;
    if (total > 0) {
      chips.push({
        key: "initiation",
        icon: "📨",
        label: "선톡",
        value: `상대 ${m.initiation.them} : 나 ${m.initiation.me}`,
        hint: m.initiation.note,
      });
    }
  }
  if (m.questions?.them != null) {
    chips.push({
      key: "questions",
      icon: "❓",
      label: "질문",
      value:
        m.questions.me != null
          ? `상대 ${m.questions.them} : 나 ${m.questions.me}`
          : `상대 ${m.questions.them}개`,
      hint: m.questions.note,
    });
  }
  if (m.replyTempo?.label) {
    chips.push({
      key: "tempo",
      icon: "⏱",
      label: "답장 텀",
      value: m.replyTempo.label,
      hint: m.replyTempo.note,
    });
  }
  if (m.emojiDensity?.label) {
    chips.push({
      key: "emoji",
      icon: "🙂",
      label: "이모티콘",
      value: m.emojiDensity.label,
      hint: m.emojiDensity.note,
    });
  }
  if (m.addressShift?.to) {
    chips.push({
      key: "address",
      icon: "🔤",
      label: "호칭",
      value: `${m.addressShift.from || "처음"} → ${m.addressShift.to}`,
      hint: m.addressShift.note,
    });
  }
  return chips;
}

/** 한글 받침 유무에 따른 조사 선택 (예: 지훈→으로, 현주→로) */
function josaFor(word, withBatchim, withoutBatchim) {
  const s = String(word || "").trim();
  if (!s) return withoutBatchim;
  const code = s.charCodeAt(s.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return withoutBatchim;
  return (code - 0xac00) % 28 !== 0 ? withBatchim : withoutBatchim;
}

/**
 * 종합 관심도 비교 — 캡처에서 센 양방향 지표(선톡·질문)를 축으로 삼아
 * 두 사람 사이 비중(합 100%)을 구하고, 상대 쪽만 관측 가능한 신호
 * (답장 텀·이모티콘·호칭 변화·개방/회피)를 상대 관심 오즈에 가감한다.
 * 양쪽을 비교할 수 있는 지표가 하나도 없으면 null — 화면은 블록을 숨긴다(없는 수치를 만들지 않음).
 * @returns {{
 *   themPct:number, mePct:number, gap:number, leader:"them"|"me"|"tie",
 *   headline:string, reason:string, detail:string[],
 *   dims:{key:string,label:string,them:number,me:number,lean:"them"|"me"|"even"}[],
 *   smoothed:boolean
 * } | null}
 */
export function buildInterestBalance(result) {
  const m = normalizeSignalMetrics(result?.signalMetrics);
  if (!m) return null;

  const allDims = [];
  if (m.initiation?.them != null && m.initiation?.me != null) {
    allDims.push({ key: "initiation", label: "선톡", weight: 0.45, them: m.initiation.them, me: m.initiation.me });
  }
  if (m.questions?.them != null && m.questions?.me != null) {
    allDims.push({ key: "questions", label: "질문", weight: 0.35, them: m.questions.them, me: m.questions.me });
  }
  const dims = allDims.filter((d) => d.them + d.me > 0);
  if (!dims.length) return null;

  const wSum = dims.reduce((s, d) => s + d.weight, 0);
  let shareThem = 0;
  const dimsOut = [];
  let smoothed = false;
  for (const d of dims) {
    if (d.them === 0 || d.me === 0) smoothed = true;
    /** 라플라스 보정: 0:5 같은 한쪽 몰림도 0%/100%로 단정하지 않는다 */
    const share = (d.them + 1) / (d.them + d.me + 2);
    shareThem += (d.weight / wSum) * share;
    dimsOut.push({
      key: d.key,
      label: d.label,
      them: d.them,
      me: d.me,
      lean: share > 0.55 ? "them" : share < 0.45 ? "me" : "even",
    });
  }

  /** 상대 쪽만 관측 가능한 신호 → 상대 관심 오즈 배수 */
  let factor = 1;
  const detail = [];
  const tempo = m.replyTempo?.label;
  if (tempo === "빠름") {
    factor *= 1.28;
    detail.push("답장이 빨라요");
  } else if (tempo === "느림") {
    factor *= 0.74;
    detail.push("답장이 느려요");
  } else if (tempo === "들쭉날쭉") {
    factor *= 0.94;
    detail.push("답장 텀이 들쭉날쭉해요");
  }
  const emoji = m.emojiDensity?.label;
  if (emoji === "높음") {
    factor *= 1.16;
    detail.push("이모티콘을 많이 써요");
  } else if (emoji === "낮음") {
    factor *= 0.86;
  }
  if (m.addressShift?.to && m.addressShift.to !== m.addressShift.from) {
    factor *= 1.12;
    detail.push(`호칭이 「${m.addressShift.to}」${josaFor(m.addressShift.to, "으로", "로")} 바뀌었어요`);
  }
  if (m.openness.length) factor *= Math.min(1.22, 1 + 0.05 * m.openness.length);
  if (m.avoidance.length) factor *= Math.max(0.68, 1 - 0.07 * m.avoidance.length);

  const odds = shareThem / Math.max(0.0001, 1 - shareThem);
  const pumped = odds * factor;
  const rawThem = pumped / (1 + pumped);
  /** 12~88%로 자른다 — 캡처 몇 장으로 0%/100%를 단정하지 않는다 */
  const themPct = Math.max(12, Math.min(88, Math.round(rawThem * 100)));
  const mePct = 100 - themPct;
  const gap = themPct - mePct;
  const leader = Math.abs(gap) <= 8 ? "tie" : gap > 0 ? "them" : "me";

  const leans = dimsOut.map((d) => d.lean);
  const bothSame = dimsOut.length > 1 && leans.every((l) => l === leans[0]);
  let reason;
  if (dimsOut.length === 1) {
    const d = dimsOut[0];
    reason =
      d.lean === "even"
        ? `${d.label} 숫자가 거의 같아요`
        : d.lean === "them"
          ? `${d.label}은 상대 쪽이 더 많아요`
          : `${d.label}은 네 쪽이 더 많아요`;
  } else if (bothSame && leans[0] === "them") reason = "먼저 연락도 질문도 상대 쪽이 더 많아요";
  else if (bothSame && leans[0] === "me") reason = "먼저 연락도 질문도 네 쪽이 더 많아요";
  else if (leans.every((l) => l === "even")) reason = "선톡과 질문 숫자가 거의 같아요";
  else reason = "먼저 연락과 질문의 방향이 엇갈려요";

  let headline;
  if (leader === "tie") headline = "거의 반반 — 지금은 팽팽해요";
  else if (leader === "them") headline = "지금은 상대가 더 달리는 쪽이에요";
  else headline = "지금은 네가 더 달리는 쪽이에요";

  return { themPct, mePct, gap, leader, headline, reason, detail, dims: dimsOut, smoothed };
}

/** 유료 핵심 4종 — 모델 응답을 화면이 바로 쓸 수 있게 정리 */
export function normalizeTrueFeelings(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => x && typeof x === "object")
    .map((x) => ({
      quote: str(x.quote).slice(0, 120),
      feeling: str(x.feeling).slice(0, 400),
      read: str(x.read).slice(0, 300),
    }))
    .filter((x) => x.quote && x.feeling)
    .slice(0, 3);
}

export function normalizeCopyPasteReplies(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => x && typeof x === "object")
    .map((x) => ({
      situation: str(x.situation).slice(0, 80),
      text: str(x.text).replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").slice(0, 160),
      why: str(x.why).slice(0, 240),
    }))
    .filter((x) => x.text)
    .slice(0, 3);
}

export function normalizeVerdict(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const label = labelOf(raw.label, ["호감", "애매", "어장 가능성", "판정 보류"]);
  const out = {
    label,
    headline: str(raw.headline).slice(0, 120),
    oneLine: str(raw.oneLine).slice(0, 400),
    evidence: Array.isArray(raw.evidence) ? raw.evidence.map(str).filter(Boolean).slice(0, 4) : [],
  };
  if (!out.label && !out.headline && !out.oneLine) return null;
  return out;
}

export function normalizeNeverDo(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {
    action: str(raw.action).slice(0, 160),
    why: str(raw.why).slice(0, 400),
    alternative: str(raw.alternative).slice(0, 240),
  };
  return out.action || out.why ? out : null;
}

export function normalizeTimingPlan(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {
    window: str(raw.window).slice(0, 160),
    steps: Array.isArray(raw.steps) ? raw.steps.map(str).filter(Boolean).slice(0, 4) : [],
    caution: str(raw.caution).slice(0, 240),
  };
  return out.window || out.steps.length ? out : null;
}

export function normalizeHookQuote(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const quote = str(raw.quote).slice(0, 140);
  const why = str(raw.why).slice(0, 300);
  return quote || why ? { quote, why } : null;
}

/** 대사 인용 문자열의 바깥 따옴표·괄호를 벗긴다 */
function cleanQuote(v) {
  return str(v)
    .replace(/^[\s"'“”‘’「」]+|[\s"'“”‘’「」]+$/g, "")
    .trim();
}

function strList(raw, max = 3, maxLen = 200) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => str(x).slice(0, maxLen))
    .filter(Boolean)
    .slice(0, max);
}

/**
 * 유료 ①: 그 모순의 진짜 이유 (속마음 해부)
 * { contradiction, surface, evidenceQuotes[], truth, truthLines[3] }
 */
export function normalizeContradictionReveal(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {
    contradiction: str(raw.contradiction).slice(0, 220),
    surface: str(raw.surface).slice(0, 420),
    evidenceQuotes: strList(raw.evidenceQuotes, 4, 140)
      .map(cleanQuote)
      .filter((q) => q.length >= 2),
    truth: str(raw.truth).slice(0, 1000),
    truthLines: strList(raw.truthLines, 3, 260),
  };
  if (
    !out.contradiction &&
    !out.surface &&
    !out.truth &&
    out.truthLines.length === 0 &&
    out.evidenceQuotes.length === 0
  ) {
    return null;
  }
  return out;
}

/**
 * 유료 ②: 이 사람 취향 & 지뢰
 * { likes: [{trait, why, quote}], dislikes: [{trait, why, quote}] }
 */
export function normalizeTasteAndLandmines(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const mapItem = (x) => {
    if (typeof x === "string") {
      const trait = x.trim().slice(0, 90);
      return trait ? { trait, why: "", quote: "" } : null;
    }
    if (!x || typeof x !== "object") return null;
    const trait = str(x.trait || x.item || x.label).slice(0, 90);
    const why = str(x.why || x.reason).slice(0, 320);
    const quote = cleanQuote(x.quote).slice(0, 140);
    if (!trait && !why) return null;
    return { trait, why, quote: quote.length >= 2 ? quote : "" };
  };
  const likes = (Array.isArray(raw.likes) ? raw.likes : [])
    .map(mapItem)
    .filter(Boolean)
    .slice(0, 4);
  const dislikes = (Array.isArray(raw.dislikes) ? raw.dislikes : [])
    .map(mapItem)
    .filter(Boolean)
    .slice(0, 4);
  if (!likes.length && !dislikes.length) return null;
  return { likes, dislikes };
}

/**
 * 유료 ③: 실전 행동 가이드 (이 리포트의 메인)
 * { position, tempo, actions: [{timing, do, why}] }
 */
export function normalizeActionGuide(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const actions = (Array.isArray(raw.actions) ? raw.actions : [])
    .map((x) => {
      if (typeof x === "string") {
        const doText = x.trim().slice(0, 260);
        return doText ? { timing: "", do: doText, why: "" } : null;
      }
      if (!x || typeof x !== "object") return null;
      const timing = str(x.timing || x.when).slice(0, 48);
      const doText = str(x.do || x.action).slice(0, 280);
      const why = str(x.why || x.reason).slice(0, 320);
      if (!doText && !why) return null;
      return { timing, do: doText, why };
    })
    .filter(Boolean)
    .slice(0, 4);
  const out = {
    position: str(raw.position).slice(0, 420),
    tempo: str(raw.tempo).slice(0, 320),
    actions,
  };
  if (!out.position && !out.tempo && out.actions.length === 0) return null;
  return out;
}

/**
 * 유료 ④: 절대 밟으면 안 되는 행동 1~2가지
 * [{ action, why, alternative }]
 */
export function normalizeNeverDoList(raw) {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const action = str(x.action).slice(0, 220);
      const why = str(x.why).slice(0, 420);
      const alternative = str(x.alternative).slice(0, 260);
      return action || why ? { action, why, alternative } : null;
    })
    .filter(Boolean)
    .slice(0, 2);
}

const QUOTE_PATTERN = /["“”「」]([^"“”「」]{2,90})["“”「」]/g;

function extractQuotesFromText(text) {
  const out = [];
  if (typeof text !== "string" || !text) return out;
  QUOTE_PATTERN.lastIndex = 0;
  let m;
  while ((m = QUOTE_PATTERN.exec(text)) !== null) {
    const q = m[1].trim();
    if (q.length >= 2) out.push(q);
  }
  return out;
}

function quoteKey(q) {
  return String(q)
    .replace(/[\s"'“”‘’「」·.,!?~…]+/g, "")
    .toLowerCase();
}

/**
 * 결과 전체에서 캡처 대사 인용(따옴표 안 문장)을 모아 중복 제거한다.
 * @returns {string[]}
 */
export function collectCaptureQuotes(result) {
  if (!result || typeof result !== "object") return [];
  const raw = [];

  const cr = result.contradictionReveal;
  if (cr && typeof cr === "object") {
    if (Array.isArray(cr.evidenceQuotes)) {
      cr.evidenceQuotes.forEach((q) => raw.push(cleanQuote(q)));
    }
    raw.push(...extractQuotesFromText(cr.contradiction));
    raw.push(...extractQuotesFromText(cr.surface));
    raw.push(...extractQuotesFromText(cr.truth));
    if (Array.isArray(cr.truthLines)) {
      cr.truthLines.forEach((t) => raw.push(...extractQuotesFromText(t)));
    }
  }

  const tl = result.tasteAndLandmines;
  if (tl && typeof tl === "object") {
    [...(tl.likes || []), ...(tl.dislikes || [])].forEach((it) => {
      if (!it || typeof it !== "object") return;
      if (it.quote) raw.push(cleanQuote(it.quote));
      raw.push(...extractQuotesFromText(it.why));
      raw.push(...extractQuotesFromText(it.trait));
    });
  }

  const ag = result.actionGuide;
  if (ag && typeof ag === "object") {
    raw.push(...extractQuotesFromText(ag.position));
    raw.push(...extractQuotesFromText(ag.tempo));
    (Array.isArray(ag.actions) ? ag.actions : []).forEach((a) => {
      if (!a || typeof a !== "object") return;
      raw.push(...extractQuotesFromText(a.do));
      raw.push(...extractQuotesFromText(a.why));
    });
  }

  (Array.isArray(result.neverDoList) ? result.neverDoList : []).forEach((n) => {
    if (!n || typeof n !== "object") return;
    raw.push(...extractQuotesFromText(n.action));
    raw.push(...extractQuotesFromText(n.why));
  });

  const v = result.verdict;
  if (v && typeof v === "object") {
    if (Array.isArray(v.evidence)) {
      v.evidence.forEach((e) => raw.push(...extractQuotesFromText(e)));
    }
    raw.push(...extractQuotesFromText(v.headline));
    raw.push(...extractQuotesFromText(v.oneLine));
  }

  const m = result.signalMetrics;
  if (m && typeof m === "object") {
    [...(m.openness || []), ...(m.avoidance || [])].forEach((x) => {
      raw.push(...extractQuotesFromText(x));
    });
  }

  if (Array.isArray(result.trueFeelings)) {
    result.trueFeelings.forEach((f) => {
      if (f && typeof f === "object" && f.quote) raw.push(cleanQuote(f.quote));
    });
  }
  if (Array.isArray(result.observedFeatures)) {
    result.observedFeatures.forEach((x) => raw.push(...extractQuotesFromText(x)));
  }
  if (Array.isArray(result.keyEvidenceSummary)) {
    result.keyEvidenceSummary.forEach((x) => {
      if (!x || typeof x !== "object") return;
      if (x.snippet) raw.push(cleanQuote(x.snippet));
      raw.push(...extractQuotesFromText(x.snippet));
    });
  }

  const seen = new Set();
  const unique = [];
  for (const q of raw) {
    const c = cleanQuote(q);
    if (c.length < 2 || c.length > 100) continue;
    const key = quoteKey(c);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(c);
  }
  return unique;
}

/**
 * 유료 리포트 품질 감사 — 캡처 인용 수·3단 스토리 충족 여부.
 * 서버(API 응답 reportMeta)와 프리뷰 채점 바가 같은 값을 쓴다.
 * 3단 스토리: 결론(verdict) → ① 왜 저러는지(contradictionReveal) → ② 그래서 난 어떡해(actionGuide + tasteAndLandmines + neverDoList)
 */
export function computeReportQuality(result) {
  const quotes = collectCaptureQuotes(result);
  const v = result?.verdict;
  const cr = result?.contradictionReveal;
  const tl = result?.tasteAndLandmines;
  const ag = result?.actionGuide;
  const nd = Array.isArray(result?.neverDoList) ? result.neverDoList : [];
  const steps = {
    conclusion: Boolean(
      v &&
        (v.label || v.headline) &&
        Array.isArray(v.evidence) &&
        v.evidence.length > 0,
    ),
    why: Boolean(
      cr && (cr.truth || cr.truthLines?.length || cr.evidenceQuotes?.length || cr.surface),
    ),
    how: Boolean(
      (ag && (ag.position || ag.tempo || ag.actions?.length > 0)) ||
        tl ||
        nd.length > 0,
    ),
  };
  const stepsFilled = Object.values(steps).filter(Boolean).length;
  return {
    quoteCount: quotes.length,
    quoteMinOk: quotes.length >= 3,
    steps,
    stepsFilled,
    stepsTotal: 3,
  };
}

/**
 * 유료 ②: 사용자가 적은 '그 순간' 정밀 해부 + 속마음 3줄
 * { moment, anatomy, truthLines[3] }
 */
export function normalizeSituationDeepDive(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const moment = str(raw.moment).slice(0, 200);
  const anatomy = str(raw.anatomy).slice(0, 800);
  const truthLines = Array.isArray(raw.truthLines)
    ? raw.truthLines.map(str).filter(Boolean).slice(0, 3)
    : [];
  if (!moment && !anatomy && truthLines.length === 0) return null;
  return { moment, anatomy, truthLines };
}

/** 무료: "네가 적은 그 상황까지 넣으면…" 한 줄 후킹 */
export function normalizeSituationTease(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const moment = str(raw.moment).slice(0, 140);
  const line = str(raw.line).slice(0, 320);
  return moment || line ? { moment, line } : null;
}

/** 코드 룰북 선계산 요약(화면·검증 공유용 — 필요한 필드만) */
export function normalizeCodeSummary(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const flags = Array.isArray(raw.flags)
    ? raw.flags
        .filter((f) => f && typeof f === "object")
        .map((f) => ({
          code: str(f.code),
          label: str(f.label),
          meaning: str(f.meaning),
          verdictHint: str(f.verdictHint),
        }))
        .filter((f) => f.code || f.label)
        .slice(0, 5)
    : [];
  const numOrNull = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.round(n) : null;
  };
  return {
    relationLabel: str(raw.relationLabel),
    knownPeriodLabel: str(raw.knownPeriodLabel),
    closenessLabel: str(raw.closenessLabel),
    myMbti: str(raw.myMbti),
    targetMbti: str(raw.targetMbti),
    targetMbtiKnown: Boolean(raw.targetMbtiKnown),
    behaviorTemperature: numOrNull(raw.behaviorTemperature),
    behaviorScore: numOrNull(raw.behaviorScore),
    coverage: numOrNull(raw.coverage),
    temperatureCap: numOrNull(raw.temperatureCap),
    capApplied: Boolean(raw.capApplied),
    verdictHint: str(raw.verdictHint),
    storyMoment: str(raw.storyMoment),
    mbtiNotes: Array.isArray(raw.mbtiBaseline?.notes)
      ? raw.mbtiBaseline.notes.map(str).filter(Boolean).slice(0, 4)
      : [],
    flags,
  };
}

/**
 * 썸 리포트 코어 필드 한 번에 정리 (서버 정규화·클라이언트 정규화 공용)
 * 값이 없는 항목은 키를 만들지 않는다.
 */
export function normalizeCrushCore(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;

  const temp = num(raw.attractionTemperature);
  if (temp != null) out.attractionTemperature = clampPercent(temp, 55);

  const temperatureReason = str(raw.temperatureReason);
  if (temperatureReason) out.temperatureReason = temperatureReason.slice(0, 400);

  const metrics = normalizeSignalMetrics(raw.signalMetrics);
  if (metrics) out.signalMetrics = metrics;

  const verdict = normalizeVerdict(raw.verdict);
  if (verdict) out.verdict = verdict;

  const trueFeelings = normalizeTrueFeelings(raw.trueFeelings);
  if (trueFeelings.length) out.trueFeelings = trueFeelings;

  const replies = normalizeCopyPasteReplies(raw.copyPasteReplies);
  if (replies.length) out.copyPasteReplies = replies;

  const neverDo = normalizeNeverDo(raw.neverDo);
  if (neverDo) out.neverDo = neverDo;

  /** 유료 4섹션(신규 스키마) */
  const contradictionReveal = normalizeContradictionReveal(raw.contradictionReveal);
  if (contradictionReveal) out.contradictionReveal = contradictionReveal;

  const tasteAndLandmines = normalizeTasteAndLandmines(raw.tasteAndLandmines);
  if (tasteAndLandmines) out.tasteAndLandmines = tasteAndLandmines;

  const actionGuide = normalizeActionGuide(raw.actionGuide);
  if (actionGuide) out.actionGuide = actionGuide;

  let neverDoList = normalizeNeverDoList(raw.neverDoList);
  /** 구버전 neverDo 단건 → neverDoList 1개로 호환 */
  if (neverDoList.length === 0 && neverDo) neverDoList = [neverDo];
  if (neverDoList.length) out.neverDoList = neverDoList;

  const timing = normalizeTimingPlan(raw.timingPlan);
  if (timing) out.timingPlan = timing;

  if (raw.reportMeta && typeof raw.reportMeta === "object" && !Array.isArray(raw.reportMeta)) {
    out.reportMeta = raw.reportMeta;
  }

  const hook = normalizeHookQuote(raw.hookQuote);
  if (hook) out.hookQuote = hook;

  const deepDive = normalizeSituationDeepDive(raw.situationDeepDive);
  if (deepDive) out.situationDeepDive = deepDive;

  const tease = normalizeSituationTease(raw.situationTease);
  if (tease) out.situationTease = tease;

  const replyToneNote = str(raw.replyToneNote);
  if (replyToneNote) out.replyToneNote = replyToneNote.slice(0, 300);

  const codeSummary = normalizeCodeSummary(raw.codeSummary);
  if (codeSummary) out.codeSummary = codeSummary;

  if (raw.temperatureCap && typeof raw.temperatureCap === "object") {
    const capNum = Number(raw.temperatureCap.value);
    out.temperatureCap = {
      value: Number.isFinite(capNum) ? Math.round(capNum) : null,
      requested: Number.isFinite(Number(raw.temperatureCap.requested))
        ? Math.round(Number(raw.temperatureCap.requested))
        : null,
      applied: Boolean(raw.temperatureCap.applied),
    };
  }

  return out;
}

/** 공유 문구(텍스트 공유·링크 복사) */
export function buildShareText(result, targetName) {
  const who = str(targetName) || "이 사람";
  const temp = resolveAttractionTemperature(result);
  const line = str(result?.oneLineConclusion) || str(result?.summary?.headline);
  const verdict = str(result?.verdict?.label);
  const bits = [`${who} 호감 온도 ${temp.value}°C`];
  if (verdict) bits.push(verdict);
  if (result?.mbtiType) bits.push(`${result.mbtiType} 추정`);
  const head = bits.join(" · ");
  return line ? `${head}\n"${line}"` : head;
}
