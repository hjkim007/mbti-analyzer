"use client";

export default function HeroSection() {
  return (
    <div className="pt-10 pb-6 text-center anim-slide-up">
      <div className="anim-float inline-block mb-4">
        <div
          className="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto shadow-lg text-4xl"
          style={{ background: "#FEE500" }}
        >
          💬
        </div>
      </div>
      <h1 className="text-2xl font-extrabold text-gray-900 leading-tight mb-2">
        그 사람 카톡 말투에
        <br />
        속마음이 다 보인다고?
      </h1>
      <p className="text-gray-500 text-sm leading-relaxed">
        어장인지, 그냥 말수가 적은 건지 — 대화 여러 장이면 흐름까지 보여요
        <br />
        <span className="text-gray-400 text-xs">
          무료는 1장 맛보기 · 정밀 분석은 최대 5장
        </span>
      </p>

      <div className="flex justify-center gap-2 mt-5 flex-wrap anim-slide-up delay-1">
        {["💘 호감 vs 예의", "💬 답장 텐션", "🎯 공략 치트키"].map((t) => (
          <span
            key={t}
            className="text-xs glass-subtle text-gray-600 px-3 py-1.5 rounded-full font-medium"
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}
