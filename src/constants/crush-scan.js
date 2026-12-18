/**
 * 카톡 썸 스캐너 v2 — 입력 스키마([A] 배경·MBTI / [B] 행동 8문항 / [C] 주관식).
 *
 * 설계서: 「카톡 썸 스캐너 — 정밀 분석 엔진 설계서 (v2)」
 * - id·value·순서는 고정. UI·API 검증·코드 룰북(crush-rulebook)·프롬프트가 모두 이 파일을 읽는다.
 * - 각 보기의 `score`/`tag`는 화면에 노출하지 않는다(코드 선계산 전용).
 */

/** [A] 만난 경로(관계 유형) */
export const CRUSH_RELATION_TYPES = [
  { value: "dating", label: "소개팅·데이팅앱" },
  { value: "work", label: "직장·동료" },
  { value: "club", label: "스터디·동호회·모임" },
  { value: "oldfriend", label: "학교·오래된 친구" },
  { value: "other", label: "기타(직접 입력)" },
];

/** [A] 알고 지낸 기간 */
export const CRUSH_KNOWN_PERIODS = [
  { value: "under1m", label: "1달 미만" },
  { value: "m1to6", label: "1~6개월" },
  { value: "m6to2y", label: "6개월~2년" },
  { value: "over2y", label: "2년 이상" },
];

/** [A] 현재 친밀도 */
export const CRUSH_CLOSENESS_LEVELS = [
  { value: "awkward", label: "아직 어색" },
  { value: "casual", label: "안부·가벼운 친분" },
  { value: "joke", label: "편하게 농담" },
  { value: "often", label: "단둘이 자주 봄" },
];

/** [A] MBTI 16유형 */
export const CRUSH_MBTI_TYPES = [
  "ENFP",
  "ENFJ",
  "ENTP",
  "ENTJ",
  "ESFP",
  "ESFJ",
  "ESTP",
  "ESTJ",
  "INFP",
  "INFJ",
  "INTP",
  "INTJ",
  "ISFP",
  "ISFJ",
  "ISTP",
  "ISTJ",
];

/** 상대 MBTI '모름(자동 추정)' 값 */
export const CRUSH_MBTI_UNKNOWN = "unknown";

/**
 * [B] 행동 체크 객관식 8문항.
 * `weight` 는 설계서의 가중치(만남 추진력·오프 실물 온도 ×2).
 * 보기 순서 = 설계서 표의 보기 1~4 (+ / +·중립 / - / 보류).
 */
export const CRUSH_QUESTIONS = [
  {
    id: "meet",
    label: "만남 추진력",
    question: "둘만 만나는 약속은 어떻게 잡혀요?",
    weight: 2,
    options: [
      { value: "lead", label: "먼저 보자고 함", score: 15, tag: "추진" },
      { value: "ok", label: "내가 잡으면 오케이", score: 8, tag: "수용" },
      { value: "delay", label: "자꾸 미룸·핑계", score: -18, tag: "회피_강" },
      { value: "notyet", label: "아직 안 물어봄", score: 0, tag: "보류" },
    ],
  },
  {
    id: "offline",
    label: "오프 실물 온도",
    question: "실제로 만나면 분위기가 어때요?",
    weight: 2,
    options: [
      { value: "onlyme", label: "나한테만 눈빛·텐션 다름", score: 15, tag: "오프호감" },
      { value: "normal", label: "누구에게나 무난·친절", score: 0, tag: "매너" },
      { value: "distant", label: "거리둠·시선 피함", score: -12, tag: "거리감" },
      { value: "notmet", label: "아직 못 만남", score: 0, tag: "보류" },
    ],
  },
  {
    id: "contact",
    label: "연락 주도권",
    question: "카톡은 누가 더 자주 먼저 해요?",
    weight: 1,
    options: [
      { value: "them", label: "상대가 먼저 자주", score: 10, tag: "선톡" },
      { value: "half", label: "반반 비슷함", score: 4, tag: "균형" },
      { value: "me", label: "거의 내가 먼저", score: -8, tag: "온도차" },
      { value: "work", label: "업무·모임 용건만", score: -10, tag: "선긋기" },
    ],
  },
  {
    id: "gap",
    label: "연락 끊겼을 때",
    question: "연락이 며칠 끊기면 어떻게 돼요?",
    weight: 1,
    options: [
      { value: "themAgain", label: "상대가 먼저 다시 톡 옴", score: 10, tag: "미련/관심" },
      { value: "later", label: "며칠 뒤 가볍게 안부", score: 4, tag: "여지" },
      { value: "none", label: "끝까지 연락 없음", score: -12, tag: "무관심" },
      { value: "notcut", label: "안 끊겨봄", score: 0, tag: "보류" },
    ],
  },
  {
    id: "jealousy",
    label: "다른 이성 언급",
    question: "다른 이성 얘기를 꺼내면요?",
    weight: 1,
    options: [
      { value: "care", label: "은근 신경 쓰거나 물어봄", score: 8, tag: "질투" },
      { value: "cool", label: "쿨하게 반응", score: 0, tag: "중립" },
      { value: "cheer", label: "오히려 응원·소개해줌", score: -10, tag: "이성적선긋기" },
      { value: "none", label: "그런 적 없음", score: 0, tag: "보류" },
    ],
  },
  {
    id: "memory",
    label: "사소한 기억",
    question: "사소한 걸 기억하고 챙겨줘요?",
    weight: 1,
    options: [
      { value: "detail", label: "내가 한 말 디테일 기억", score: 10, tag: "진심" },
      { value: "rough", label: "대충 기억함", score: 2, tag: "보통" },
      { value: "anew", label: "매번 새로 물어봄", score: -8, tag: "건성/어장" },
      { value: "unknown", label: "잘 모름", score: 0, tag: "보류" },
    ],
  },
  {
    id: "touch",
    label: "스킨십·거리",
    question: "스킨십·물리적 거리는 어때요?",
    weight: 1,
    options: [
      { value: "close", label: "은근 가깝고 가벼운 터치", score: 10, tag: "호감" },
      { value: "proper", label: "적정 거리 유지", score: 0, tag: "예의" },
      { value: "avoid", label: "확실히 피함", score: -12, tag: "철벽" },
      { value: "nonface", label: "비대면만", score: 0, tag: "보류" },
    ],
  },
  {
    id: "public",
    label: "주변 시선·공개 태도",
    question: "여럿이 있을 때 태도는 어때요?",
    weight: 1,
    options: [
      { value: "tipped", label: "여럿 중 나만 유독 챙김", score: 10, tag: "티남" },
      { value: "same", label: "모두에게 똑같이 다정", score: -6, tag: "어장주의" },
      { value: "hidden", label: "남들 앞선 모른 척·조심", score: 0, tag: "제약" },
      { value: "onlytwo", label: "둘이서만 봄", score: 0, tag: "보류" },
    ],
  },
];

export const CRUSH_QUESTION_MAP = Object.fromEntries(
  CRUSH_QUESTIONS.map((q) => [q.id, q]),
);

export const CRUSH_ANSWER_IDS = CRUSH_QUESTIONS.map((q) => q.id);

/** [C-1] 필수 주관식 — 결정적 순간 */
export const CRUSH_STORY_LABEL = "설렜거나 헷갈렸던 결정적 순간";
export const CRUSH_STORY_HINT =
  "얘가 날 좋아하나? 싶었던 장면, 또는 제일 헷갈리는 상황을 1~3줄로";

export const CRUSH_STORY_MIN_LEN = 5;
export const CRUSH_STORY_MAX_LEN = 300;

/** [C-2] 큰 이슈·최근 이슈 & 현재 관계 상태 (선택·권장) */
export const CRUSH_RECENT_ISSUES_LABEL = "큰 이슈·최근 이슈 & 현재 관계 상태";
export const CRUSH_RECENT_ISSUES_HINT =
  "최근 다툰 일, 연락이 갑자기 줄어든 계기, 고백·선 긋기 이후 어색해진 상태처럼 지금 둘 사이를 흔든 일";
export const CRUSH_RECENT_ISSUE_EXAMPLES = [
  "최근에 다퉜고 그 뒤로 어색해요",
  "연락이 갑자기 반으로 줄었어요",
  "고백했는데 대답을 미루고 있어요",
  "선을 긋는 말을 들었어요",
  "그냥 썸인지 어장인지 모르겠어요",
];
export const CRUSH_RECENT_ISSUES_MAX_LEN = 300;
/** 하위 호환 — [C-2] 길이 상한 */
export const CRUSH_EXTRA_MAX_LEN = CRUSH_RECENT_ISSUES_MAX_LEN;

/**
 * [D] 원하는 관계 방향 — 4/4 '그 순간' 화면 상단 1탭 4지선다.
 * 고른 방향에 맞춰 유료 리포트 ②(행동 전략)와 마무리 한 줄 결론의 방향이 달라진다.
 * value는 API payload(`relationshipGoal`)·프롬프트([D] 블록)와 공유하는 고정 값.
 */
export const CRUSH_RELATIONSHIP_GOALS = [
  { value: "date", label: "사귀고 싶어", hint: "연인으로 발전 · 공략 모드" },
  { value: "cut", label: "어장이면 정리하고 싶어", hint: "진심 판별 · 미련 없이 손절 모드" },
  { value: "observe", label: "일단 속마음만 알고 싶어", hint: "섣불리 움직이지 않고 관망·해석 모드" },
  { value: "keep", label: "설렘·좋은 사이만 유지하고 싶어", hint: "선 넘지 않고 기분 좋은 텐션 유지 모드" },
];

/** 미선택·잘못된 값일 때 쓰는 기본 방향 (첫 번째 선택지) */
export const CRUSH_RELATIONSHIP_GOAL_DEFAULT = "date";

export const CRUSH_RELATIONSHIP_GOAL_MAP = Object.fromEntries(
  CRUSH_RELATIONSHIP_GOALS.map((g) => [g.value, g]),
);

export const CRUSH_RELATION_LABEL_MAP = Object.fromEntries(
  CRUSH_RELATION_TYPES.map((r) => [r.value, r.label]),
);
export const CRUSH_PERIOD_LABEL_MAP = Object.fromEntries(
  CRUSH_KNOWN_PERIODS.map((r) => [r.value, r.label]),
);
export const CRUSH_CLOSENESS_LABEL_MAP = Object.fromEntries(
  CRUSH_CLOSENESS_LEVELS.map((r) => [r.value, r.label]),
);
