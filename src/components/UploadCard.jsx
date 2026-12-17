"use client";

import { useState, useRef } from "react";

/**
 * 카톡 캡처 업로드 카드 — v2 "차분하고 귀엽게".
 * - 대화 캡처(여러 장)만 받는 게 기본. 프로필 칸은 allowProfile 일 때만 보인다(v2 퍼널은 끔).
 * - images: [{ file, preview, role: "chat" | "profile" }]
 */
export default function UploadCard({
  images,
  targetName,
  onAddImages,
  onRemoveImage,
  onTargetNameChange,
  maxImages = 5,
  /** 대화 캡처 최소 장수 */
  minImages = 1,
  tierHint = "",
  /** 프로필 사진 칸을 보여줄지 */
  allowProfile = false,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const chatRef = useRef(null);
  const profileRef = useRef(null);

  const chatImages = images.filter((img) => img.role !== "profile");
  const profileImage = images.find((img) => img.role === "profile");

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    onAddImages(e.dataTransfer.files, { role: "chat" });
  };

  const removeByImage = (target) => {
    const idx = images.indexOf(target);
    if (idx >= 0) onRemoveImage(idx);
  };

  const chatSlotsLeft = Math.max(0, maxImages - chatImages.length);
  const openPicker = () => chatSlotsLeft > 0 && chatRef.current?.click();

  return (
    <div className="flex flex-col gap-3.5">
      {/* 올린 캡처 */}
      <div
        className="v2-card-lg p-4"
        onDrop={handleDrop}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        style={isDragging ? { borderColor: "#F2D48A", background: "#FFFAEC" } : undefined}
      >
        <input
          ref={chatRef}
          type="file"
          accept="image/*"
          multiple={maxImages > 1}
          className="hidden"
          onChange={(e) => {
            onAddImages(e.target.files, { role: "chat" });
            e.target.value = "";
          }}
        />
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[14px] font-bold" style={{ color: "var(--mbti-warm-text)" }}>
            올린 캡처
          </span>
          <span className="v2-pill text-[12px] px-2.5 py-[3px]" style={{ background: "#FFF4DC" }}>
            {chatImages.length} / {maxImages}장
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {chatImages.map((img, i) => (
            <div
              key={img.preview}
              className="relative rounded-[18px] overflow-hidden anim-pop"
              style={{ aspectRatio: "3 / 4", background: "#E4ECF3" }}
            >
              <img src={img.preview} alt={`대화 캡처 ${i + 1}`} className="w-full h-full object-cover" />
              <span
                className="absolute left-1.5 bottom-1.5 text-[11px] font-bold text-white rounded-md px-1.5"
                style={{ background: "rgba(58,42,28,0.7)" }}
              >
                {i + 1}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeByImage(img);
                }}
                aria-label={`캡처 ${i + 1} 삭제`}
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center"
                style={{ background: "rgba(58,42,28,0.75)" }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          ))}
          {chatSlotsLeft > 0 && (
            <button
              type="button"
              onClick={openPicker}
              className="rounded-[18px] flex flex-col items-center justify-center gap-1.5"
              style={{ aspectRatio: "3 / 4", background: "#FFFAEC", border: "2px dashed #F2D48A" }}
            >
              <span className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#FEE500" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3A2A1C" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </span>
              <span className="text-[13px] font-bold" style={{ color: "var(--mbti-warm-text-body)" }}>
                캡처 추가
              </span>
            </button>
          )}
        </div>
        {tierHint ? (
          <p className="mt-2 text-[12px]" style={{ color: "var(--mbti-warm-text-muted)" }}>{tierHint}</p>
        ) : null}
      </div>

      {/* 잘 분석되는 캡처 */}
      <div className="v2-card px-4 py-3.5">
        <p className="text-[14px] font-bold mb-2.5" style={{ color: "var(--mbti-warm-text)" }}>
          이런 캡처가 잘 분석돼요
        </p>
        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-2 text-[13px]" style={{ color: "var(--mbti-warm-text-body)" }}>
            <span className="w-6 h-6 rounded-full flex items-center justify-center shrink-0" style={{ background: "#E3F5E8" }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#1F7A3E" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12l5 5 9-10" />
              </svg>
            </span>
            상대 말풍선 3개 이상 + 시간이 보이는 화면
          </p>
          <p className="flex items-center gap-2 text-[13px]" style={{ color: "var(--mbti-warm-text-body)" }}>
            <span className="w-6 h-6 rounded-full flex items-center justify-center shrink-0" style={{ background: "#FCE8E8" }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#B42318" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </span>
            내 말만 있거나 잘린 화면은 아쉬워요
          </p>
        </div>
      </div>

      {/* 상대 이름 (선택) */}
      <div className="v2-card px-4 py-3.5">
        <label htmlFor="v2-target-name" className="block text-[14px] font-bold" style={{ color: "var(--mbti-warm-text)" }}>
          상대 이름{" "}
          <span className="text-[12px] font-medium" style={{ color: "var(--mbti-warm-text-muted)" }}>
            선택 · 캡처에 보이는 이름 그대로
          </span>
        </label>
        <input
          id="v2-target-name"
          type="text"
          value={targetName}
          onChange={(e) => onTargetNameChange(e.target.value.slice(0, 20))}
          placeholder="예) 김지훈, 지훈, ㅈㅎ"
          className="mt-2 w-full h-11 rounded-2xl px-3.5 text-[14px]"
          style={{
            background: "#FFFCF5",
            border: `1px solid ${targetName.trim() ? "#F2C94C" : "var(--v2-line)"}`,
            color: "var(--mbti-warm-text)",
          }}
        />
      </div>

      {/* 프로필 사진 (선택) — v2 퍼널에서는 기본으로 숨김 */}
      {allowProfile && (
        <div className="v2-card px-4 py-3.5">
          <input
            ref={profileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onAddImages(e.target.files, { role: "profile" });
              e.target.value = "";
            }}
          />
          {profileImage ? (
            <div className="flex items-center gap-3">
              <img src={profileImage.preview} alt="프로필" className="w-12 h-12 rounded-full object-cover shrink-0" />
              <p className="flex-1 text-[13px] font-bold" style={{ color: "var(--mbti-warm-text)" }}>
                프로필 사진 첨부됨
              </p>
              <button type="button" onClick={() => removeByImage(profileImage)} className="v2-btn-ghost text-[12px] px-3 h-9">
                삭제
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => profileRef.current?.click()} className="w-full text-[14px] font-bold" style={{ color: "var(--mbti-warm-text)" }}>
              + 상대 프로필 사진도 추가하기 <span className="font-normal" style={{ color: "var(--mbti-warm-text-muted)" }}>(선택)</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
