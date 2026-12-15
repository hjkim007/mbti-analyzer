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

  const timing = normalizeTimingPlan(raw.timingPlan);
  if (timing) out.timingPlan = timing;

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
