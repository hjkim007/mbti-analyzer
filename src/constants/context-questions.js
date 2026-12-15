/**
 * 현실 맥락 객관식 5문항 — 무료/유료 **공통 입력 퍼널**.
 * 카톡 캡처(말투)만으로는 알 수 없는 '관계의 실제 온도'를 버튼 5번으로 받는다(15초 컷).
 * - id/값은 순서 고정. UI·API·프롬프트가 모두 이 파일을 읽는다.
 * - 각 옵션의 `hint`는 Gemini 프롬프트에 그대로 들어가는 해석 메모다(UI에는 노출하지 않음).
 */
export const CONTEXT_QUESTIONS = [
  {
    id: "meet",
    label: "만남 추진력",
    question: "단둘이 보자고 하면?",
    options: [
      { value: "lead", label: "먼저 잡음", hint: "상대가 먼저 약속을 잡음 — 적극 신호" },
      { value: "ok", label: "오케이함", hint: "말하면 응함 — 중립~긍정" },
      { value: "delay", label: "자꾸 미룸·핑계", hint: "미루거나 핑계 — 회피 신호" },
      { value: "notyet", label: "아직 안 물어봄", hint: "아직 물어보지 않음 — 정보 없음" },
    ],
  },
  {
    id: "offline",
    label: "오프 실물 온도",
    question: "실제로 만났을 때 느낌은?",
    options: [
      { value: "onlyme", label: "나한테만 텐션·눈빛 다름", hint: "오프에서 나에게만 다른 텐션 — 강한 호감 신호" },
      { value: "normal", label: "무난·친절", hint: "무난하고 친절 — 중립" },
      { value: "distant", label: "거리감 있음", hint: "거리감 있음 — 회피 신호" },
      { value: "notmet", label: "아직 못 만남", hint: "아직 만난 적 없음 — 정보 없음" },
    ],
  },
  {
    id: "contact",
    label: "연락 주도권",
    question: "요즘 먼저 톡 보내는 쪽은?",
    options: [
      { value: "them", label: "상대가 더 자주", hint: "상대가 더 자주 선톡 — 호감 신호" },
      { value: "half", label: "반반", hint: "선톡이 반반 — 균형" },
      { value: "me", label: "거의 내가 먼저", hint: "거의 사용자가 먼저 — 사용자가 더 애쓰는 중" },
      { value: "work", label: "업무·모임 얘기만", hint: "업무·모임 얘기만 오감 — 관계가 얕음" },
    ],
  },
  {
    id: "wall",
    label: "관계의 벽",
    question: "알고 있는 상대 상황은?",
    options: [
      { value: "solo", label: "완전 솔로", hint: "제약 없음 — 밀어도 되는 상황" },
      { value: "careful", label: "직장·모임 등 조심할 사이", hint: "직장·모임 등 조심해야 하는 사이 — 공개적 접근 주의" },
      { value: "recent", label: "이별 직후·애매함", hint: "이별 직후·애매한 상태 — 급하게 밀면 역효과" },
      { value: "unknown", label: "모름", hint: "상대 상황을 모름" },
    ],
  },
  {
    id: "focus",
    label: "제일 궁금한 포인트",
    question: "지금 가장 알고 싶은 건?",
    options: [
      { value: "verdict", label: "어장 vs 진심 판정", hint: "어장 vs 진심 판정이 최우선 — 판정 근거를 앞세울 것" },
      { value: "timing", label: "만남 잡는 타이밍", hint: "만남 잡는 타이밍이 궁금 — 약속 제안 타이밍을 앞세울 것" },
      { value: "reply", label: "오늘 보낼 답장 멘트", hint: "오늘 보낼 답장 멘트가 궁금 — 바로 쓸 문장을 앞세울 것" },
      { value: "why", label: "갑자기 식은 이유", hint: "갑자기 식은 이유가 궁금 — 톤 변화 원인을 앞세울 것" },
    ],
  },
];

export const CONTEXT_QUESTION_IDS = CONTEXT_QUESTIONS.map((q) => q.id);

/** id → question */
export const CONTEXT_QUESTION_MAP = Object.fromEntries(
  CONTEXT_QUESTIONS.map((q) => [q.id, q]),
);
