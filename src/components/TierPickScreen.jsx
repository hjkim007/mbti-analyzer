"use client";

/**
 * 첫 화면 — 심플 카카오 스타일 (순백 배경 + 카카오 옐로 + 차콜).
 * ① 헤드라인 2줄(둘째 줄 '지금 그 사람 마음'에 옐로 형광펜) + 짧은 부제 2줄
 * ② 카톡방 카드 1개(#BACEE0) — 상대/나 말풍선 3개 + 흰색 결과 바(호감 온도 68°C + 얇은 게이지)
 * ③ 카드와 32px 간격의 옐로 CTA 1개 + 회색 안내 1줄
 * 중간이 텅 비지 않도록 카드와 여백을 잡고, 모바일 뷰포트 안에서 블록 전체를 세로 중앙 정렬한다.
 */
export default function TierPickScreen({ onPickFree }) {
  return (
    <div className="relative z-10 flex min-h-[calc(100dvh-4rem)] flex-col justify-center pt-1 pb-2 mbti-warm-fade-in">
      {/* ① 헤드라인 */}
      <div className="mb-9">
        <h1
          className="text-[2.1rem] font-extrabold leading-[1.36] tracking-[-0.04em] break-keep"
          style={{ color: "#191919" }}
        >
          <span className="block">카톡 대화 몇 장으로</span>
          <span className="block">
            <span
              className="inline"
              style={{
                background: "linear-gradient(180deg, transparent 46%, #FEE500 46%)",
                boxDecorationBreak: "clone",
                WebkitBoxDecorationBreak: "clone",
                padding: "0 4px",
                margin: "0 -4px",
              }}
            >
              지금 그 사람 마음
            </span>{" "}
            읽기
          </span>
        </h1>
        <p
          className="mt-3.5 text-[0.98rem] font-medium leading-[1.62] tracking-[-0.02em] break-keep"
          style={{ color: "#8b8b8b" }}
        >
          캡처와 간단한 설문만으로
          <br />
          진짜 호감인지 어장인지 알려드려요.
        </p>
      </div>

      {/* ② 카톡방 카드 + 결과 미리보기 */}
      <div
        className="rounded-[28px] px-5 pt-[26px] pb-[22px]"
        style={{
          background: "#BACEE0",
          boxShadow: "0 12px 30px rgba(140,168,192,0.26)",
        }}
      >
        <div className="space-y-2.5">
          <div className="flex justify-start">
            <span className="max-w-[80%] rounded-[16px] rounded-tl-[4px] bg-white px-4 py-3 text-[15px] leading-[1.35] tracking-[-0.02em] text-[#191919]">
              이번 주말에 뭐해?
            </span>
          </div>
          <div className="flex justify-end">
            <span
              className="max-w-[80%] rounded-[16px] rounded-tr-[4px] px-4 py-3 text-[15px] leading-[1.35] tracking-[-0.02em] text-[#191919]"
              style={{ background: "#FEE500" }}
            >
              나 토요일은 좀 애매한데 ㅋㅋ
            </span>
          </div>
          <div className="flex justify-start">
            <span className="max-w-[80%] rounded-[16px] rounded-tl-[4px] bg-white px-4 py-3 text-[15px] leading-[1.35] tracking-[-0.02em] text-[#191919]">
              그럼 일욜 저녁은 어때?
            </span>
          </div>
        </div>

        {/* 결과 바 */}
        <div className="mt-5 rounded-[17px] bg-white px-4 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-bold tracking-[-0.02em] text-[#191919]">
                “일욜 저녁?” — 호감 온도
              </p>
              <div className="mt-2.5 h-[3px] w-full overflow-hidden rounded-full bg-[#EFF1F3]">
                <div
                  className="h-full rounded-full"
                  style={{ width: "68%", background: "#FF6A3D" }}
                />
              </div>
            </div>
            <p
              className="shrink-0 text-[28px] font-black leading-none tracking-[-0.04em]"
              style={{ color: "#FF5A28" }}
            >
              68
              <span className="text-[13.5px] font-extrabold">°C</span>
            </p>
          </div>
        </div>
      </div>

      {/* ③ CTA */}
      <button
        type="button"
        onClick={onPickFree}
        className="mt-8 w-full rounded-[18px] py-[19px] text-[1.1rem] font-extrabold tracking-[-0.03em] text-[#191919] transition-transform duration-150 active:scale-[0.985]"
        style={{
          background: "#FEE500",
          boxShadow: "0 6px 14px rgba(254,229,0,0.30)",
        }}
      >
        무료로 그 사람 마음 보기 →
      </button>

      <p
        className="mt-4 text-center text-[11.5px] font-medium tracking-[-0.02em]"
        style={{ color: "#a3a3a3" }}
      >
        캡처 원본은 분석 후 바로 폐기돼요
      </p>
    </div>
  );
}
