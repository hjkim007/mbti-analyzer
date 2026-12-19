"use client";

import { useRef, useState } from "react";
import { MIN_CHAT_IMAGES, MAX_CHAT_IMAGES } from "@/lib/analysis-tier";

const TEXT = "var(--mbti-warm-text)";
const MUTED = "var(--mbti-warm-text-muted)";

/**
 * 통합 첫 화면 — 기존 1페이지(랜딩) + 2페이지(카톡 캡처 업로드) 합본. 시안 C_yellow 레이아웃.
 * ① "카톡 대화로 읽는 마음" pill + 기존 V2 훅 헤드라인(나한테 관심 있는 걸까? / 말투로 알려드려요)
 * ② 첫 화면에서 바로 올리는 점선 업로드 박스(+ 대화 캡처 올리기) + 샘플 대화로 미리보기
 * ③ 하단 노란 CTA(무료로 속마음 먼저 보기 >) + 안심 문구
 * 첫 화면에는 프리미엄 결제 박스·결제 CTA·관계 칩·무료 3회 배지를 두지 않는다.
 * (결제는 무료 진단 결과의 잠금 카드/결제 모달에서만 연다.)
 */
export default function TierPickScreen({
  onPickFree,
  /** 업로드된 캡처(공통 images 배열: { file, preview, role }) */
  images = [],
  onAddImages,
  onRemoveImage,
  onSamplePreview,
  isSampleLoading = false,
  maxImages = MAX_CHAT_IMAGES,
  minImages = MIN_CHAT_IMAGES,
}) {
  const fileRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const list = Array.isArray(images) ? images : [];
  const chatImages = list.filter((img) => img && img.role !== "profile");
  const chatCount = chatImages.length;
  const slotsLeft = Math.max(0, maxImages - chatCount);
  const canPick = typeof onAddImages === "function";

  const openPicker = () => {
    if (canPick && slotsLeft > 0) fileRef.current?.click();
  };

  const removeByImage = (img) => {
    const idx = list.indexOf(img);
    if (idx >= 0 && typeof onRemoveImage === "function") onRemoveImage(idx);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (canPick) onAddImages(e.dataTransfer.files, { role: "chat" });
  };

  return (
    <div className="tier-cute relative z-10 pt-4 pb-5 mbti-warm-fade-in">
      {/* ① 훅 배지 + V2 훅 헤드라인 (문구는 기존 그대로) */}
      <div className="flex flex-col items-center text-center px-2">
        <span
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[12.5px] font-bold"
          style={{
            background: "rgba(255,255,255,0.78)",
            color: "#8a5a1e",
            border: "1px solid rgba(255,255,255,0.9)",
          }}
        >
          ✦ 카톡 대화로 읽는 마음
        </span>
        <h1
          className="mt-4 text-[29px] font-extrabold leading-[1.36] tracking-[-0.03em]"
          style={{ color: TEXT }}
        >
          나한테 관심 있는 걸까?
          <br />
          <span
            style={{
              background:
                "linear-gradient(transparent 56%, #FFDF4D 56%, #FFDF4D 94%, transparent 94%)",
              padding: "0 3px",
            }}
          >
            말투로 알려드려요
          </span>
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6]" style={{ color: MUTED }}>
          캡처 몇 장과 간단한 질문이면
          <br />
          호감인지 어장인지 알려드려요.
        </p>
      </div>

      {/* ② 업로드 카드 — 기존 2페이지 '카톡 캡처' 업로드를 첫 화면에 통합 */}
      <div
        className="mt-6 rounded-[28px] p-3.5"
        style={{
          background: "rgba(255,255,255,0.86)",
          border: "1px solid rgba(255,255,255,0.92)",
          boxShadow: "0 14px 34px rgba(190,140,20,0.14)",
        }}
      >
        <div
          role="button"
          tabIndex={0}
          aria-label={
            chatCount > 0
              ? `대화 캡처 ${chatCount}장 — 캡처 추가하기`
              : "대화 캡처 올리기"
          }
          onClick={openPicker}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openPicker();
            }
          }}
          onDrop={handleDrop}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          className="rounded-[22px] px-4 py-6 text-center cursor-pointer transition-colors"
          style={{
            border: `1.5px dashed ${isDragging ? "#f5b800" : "rgba(240,190,80,0.9)"}`,
            background: isDragging
              ? "rgba(255,229,0,0.12)"
              : "linear-gradient(180deg, rgba(255,252,238,0.92), rgba(255,248,220,0.7))",
          }}
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple={maxImages > 1}
            className="hidden"
            onChange={(e) => {
              onAddImages(e.target.files, { role: "chat" });
              e.target.value = "";
            }}
          />

          {chatCount === 0 ? (
            <>
              <div
                className="w-14 h-14 rounded-[18px] mx-auto mb-3 flex items-center justify-center text-[28px] font-bold leading-none text-gray-900"
                style={{
                  background: "linear-gradient(160deg,#FFE95A,#FFD014)",
                  boxShadow: "0 8px 18px rgba(255,205,0,0.35)",
                }}
                aria-hidden
              >
                +
              </div>
              <p className="text-[17px] font-extrabold text-gray-900">
                대화 캡처 올리기
              </p>
              <p className="mt-1.5 text-[13px] font-bold" style={{ color: "#7a5a2e" }}>
                카톡 대화 화면을 캡처해서 올려주세요
              </p>
              <p className="mt-0.5 text-[11.5px]" style={{ color: "#a08050" }}>
                최소 {minImages}장 · 최대 {maxImages}장 · JPG/PNG
              </p>
            </>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 mb-2">
                {chatImages.map((img, i) => (
                  <div
                    key={img.preview || i}
                    className="relative rounded-xl overflow-hidden"
                    style={{ aspectRatio: "1" }}
                  >
                    <img
                      src={img.preview}
                      alt={`대화 캡처 ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeByImage(img);
                      }}
                      aria-label="이 캡처 삭제"
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center text-white text-[10px]"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {slotsLeft > 0 && (
                  <div
                    className="rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-0.5"
                    style={{
                      borderColor: "rgba(240,190,80,0.7)",
                      color: "#b08030",
                      aspectRatio: "1",
                    }}
                  >
                    <span className="text-xl font-light leading-none">+</span>
                    <span className="text-[11px] font-bold">추가</span>
                  </div>
                )}
              </div>
              <p className="text-[12px] font-bold" style={{ color: "#8a6a35" }}>
                대화 {chatCount}장 올렸어요 ·{" "}
                {chatCount >= minImages
                  ? "다음으로 넘어가도 돼요"
                  : `${minImages - chatCount}장 더 올려주세요`}
              </p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onSamplePreview}
          disabled={isSampleLoading || typeof onSamplePreview !== "function"}
          className="mt-3 w-full py-1 text-[14px] font-extrabold underline underline-offset-4 decoration-2 active:scale-[0.99] disabled:opacity-60"
          style={{ color: "#8a4b12", textDecorationColor: "rgba(232,120,10,0.4)" }}
        >
          {isSampleLoading ? "샘플 대화 불러오는 중…" : "샘플 대화로 미리보기"}
        </button>
      </div>

      {/* ③ 하단 메인 노란 CTA (무료 진단) */}
      <button
        type="button"
        onClick={onPickFree}
        className="v2-btn-primary mt-6 w-full h-[58px] text-[17px] rounded-[20px]"
      >
        무료로 속마음 먼저 보기 &gt;
      </button>
      <p className="mt-2.5 text-center text-[13px]" style={{ color: MUTED }}>
        결제 없이 온도·지표 먼저 확인 · 30초 컷
      </p>
      <p className="mt-1 text-center text-[11.5px]" style={{ color: MUTED }}>
        가입 없이 시작 · 캡처는 분석 후 바로 삭제돼요
      </p>
    </div>
  );
}
