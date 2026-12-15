"use client";

import { useState, useRef } from "react";
import GlassCard from "./GlassCard";

/**
 * 카톡 캡처 업로드 카드
 * - 대화 캡처(여러 장)와 상대 프로필 사진(선택)을 **칸을 나눠** 받는다.
 *   (예전에는 2번째 장부터 자동으로 '프로필'로 표시돼서, 대화를 여러 장 올린 사용자가 헷갈렸다)
 * - images: [{ file, preview, role: "chat" | "profile" }]
 */
export default function UploadCard({
  images,
  targetName,
  onAddImages,
  onRemoveImage,
  onTargetNameChange,
  maxImages = 5,
  /** 대화 캡처 최소 장수 — 넘어가려면 이만큼 필요하다는 안내에 쓴다 */
  minImages = 1,
  tierHint = "",
  /** 프로필 사진 칸을 보여줄지 (무료 1장 모드에서는 숨김) */
  allowProfile = true,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const chatRef = useRef(null);
  const profileRef = useRef(null);

  const chatImages = images.filter((img) => img.role !== "profile");
  const profileImage = images.find((img) => img.role === "profile");
  const isMulti = chatImages.length >= 2;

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

  return (
    <GlassCard animate delay={2} className="mb-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="font-extrabold text-gray-900 text-sm">카톡 캡처 업로드</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            {maxImages === 1
              ? "대화 1장으로 분석해요"
              : `대화 최대 ${maxImages}장 · 프로필 1장 추가 가능`}
            {tierHint ? ` · ${tierHint}` : ""}
          </p>
        </div>
        {chatImages.length > 0 && (
          <span
            className="text-xs font-bold px-2.5 py-1 rounded-full text-gray-900"
            style={{ background: isMulti ? "#FEE500" : "#F3F4F6" }}
          >
            {isMulti ? `대화 ${chatImages.length}장 · 흐름 분석` : "📎 1장"}
          </span>
        )}
      </div>

      {/* 이름 입력 */}
      <div className="mb-3">
        <p className="text-xs font-bold text-gray-500 mb-0.5 flex items-center gap-1">
          👤 상대 이름
          <span className="text-xs font-normal text-gray-400 bg-white/50 px-1.5 py-0.5 rounded-full">
            정확할수록 좋아요
          </span>
        </p>
        <p className="text-xs text-gray-400 mb-1.5">
          캡처에 표시된 이름 그대로 적어주세요
        </p>
        <div className="relative">
          <input
            type="text"
            value={targetName}
            onChange={(e) => onTargetNameChange(e.target.value.slice(0, 20))}
            placeholder="예) 김지훈, 지훈, ㅈㅎ"
            className="w-full text-sm text-gray-700 rounded-xl px-4 py-2.5 transition-all duration-200 bg-white/60"
            style={{
              border: targetName.trim()
                ? "1.5px solid #FEE500"
                : "1.5px solid rgba(255,255,255,0.4)",
            }}
          />
          {targetName.trim() && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-green-400 flex items-center justify-center text-white text-xs font-bold">
              ✓
            </div>
          )}
        </div>
      </div>

      {/* 대화 캡처 */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onClick={() => chatSlotsLeft > 0 && chatRef.current?.click()}
        className="rounded-2xl border-2 border-dashed transition-all duration-200 cursor-pointer mb-2"
        style={{
          borderColor: isDragging
            ? "#FEE500"
            : chatImages.length > 0
              ? "rgba(255,255,255,0.4)"
              : "rgba(200,200,200,0.5)",
          background: isDragging
            ? "rgba(254,229,0,0.06)"
            : chatImages.length > 0
              ? "rgba(255,255,255,0.3)"
              : "rgba(255,255,255,0.2)",
        }}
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

        {chatImages.length === 0 ? (
          <div className="py-8 px-6 text-center">
            <div
              className="w-14 h-14 rounded-2xl mx-auto mb-3 flex items-center justify-center text-3xl"
              style={{ background: isDragging ? "#FEE500" : "#FFF9C4" }}
            >
              💬
            </div>
            <p className="font-bold text-gray-800 text-sm mb-1">
              그 사람과의 카톡 캡처를 여기에
            </p>
            <p className="text-gray-400 text-xs mb-3">
              클릭하거나 파일을 끌어다 놓으세요
            </p>
            <div
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-bold text-gray-900 text-xs shadow-md"
              style={{ background: "#FEE500" }}
            >
              📎 대화 캡처 선택
            </div>
            <p className="text-[11px] text-gray-400 mt-3 leading-relaxed">
              상대 말풍선이 보이는 화면을 2장 이상, 이어지게 좋아요
              <br />
              위·아래로 이어진 대화를 2~8장 올리면 답장 흐름까지 읽어요
            </p>
          </div>
        ) : (
          <div className="p-3">
            <div className="grid grid-cols-3 gap-2 mb-2">
              {chatImages.map((img) => (
                <div
                  key={img.preview}
                  className="relative rounded-xl overflow-hidden anim-pop"
                  style={{ aspectRatio: "1" }}
                >
                  <img
                    src={img.preview}
                    alt="대화 캡처"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-1 left-1">
                    <span
                      className="font-bold text-white rounded-md px-1.5 py-0.5 shadow"
                      style={{ background: "rgba(0,0,0,0.55)", fontSize: 9 }}
                    >
                      대화 {chatImages.indexOf(img) + 1}
                    </span>
                  </div>
                  <button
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
              {chatSlotsLeft > 0 && (
                <div
                  className="rounded-xl border-2 border-dashed border-amber-300/60 flex flex-col items-center justify-center gap-1 text-amber-400/80"
                  style={{ aspectRatio: "1" }}
                >
                  <span className="text-xl font-light">+</span>
                  <span className="text-xs">추가</span>
                </div>
              )}
            </div>
            <p className="text-xs text-center text-gray-400">
              대화 {chatImages.length}장 · ✕로 삭제
            </p>
          </div>
        )}
      </div>

      {/* 프로필 사진 (선택) */}
      {allowProfile && (
        <div className="mb-3">
          <div className="flex items-center gap-1.5 mb-1.5">
            <p className="text-xs font-bold text-gray-500">👤 상대 프로필 사진</p>
            <span className="text-[10px] font-bold text-amber-700 bg-amber-100/80 px-1.5 py-0.5 rounded-full">
              선택
            </span>
          </div>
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
            <div className="flex items-center gap-3 rounded-2xl p-2.5 bg-white/50 border border-white/50">
              <img
                src={profileImage.preview}
                alt="프로필"
                className="w-14 h-14 rounded-full object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-gray-700">
                  프로필 사진 첨부됨
                </p>
                <p className="text-[11px] text-gray-400">
                  분위기·상태 메시지까지 같이 읽어요
                </p>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => profileRef.current?.click()}
                  className="text-[11px] font-bold px-2 py-1.5 rounded-lg bg-white/70 text-gray-600"
                >
                  바꾸기
                </button>
                <button
                  type="button"
                  onClick={() => removeByImage(profileImage)}
                  aria-label="프로필 사진 삭제"
                  className="text-[11px] font-bold px-2 py-1.5 rounded-lg bg-black/5 text-gray-500"
                >
                  ✕
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => profileRef.current?.click()}
              className="w-full flex items-center gap-2.5 rounded-2xl px-3.5 py-3 border border-dashed text-left"
              style={{
                borderColor: "rgba(200,180,150,0.45)",
                background: "rgba(255,255,255,0.35)",
              }}
            >
              <span className="w-9 h-9 rounded-full bg-white/70 flex items-center justify-center text-base shrink-0">
                👤
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-gray-600">
                  프로필 화면 캡처 올리기
                </span>
                <span className="block text-[11px] text-gray-400">
                  없어도 분석돼요 · 있으면 인상·말투가 더 또렷해져요
                </span>
              </span>
              <span className="text-gray-300 text-lg shrink-0">+</span>
            </button>
          )}
        </div>
      )}

      {/* 상태 배너 */}
      <div
        className="rounded-2xl p-3"
        style={{
          background:
            chatImages.length === 0
              ? "rgba(255,251,235,0.8)"
              : isMulti
                ? "linear-gradient(135deg,rgba(254,229,0,0.1),rgba(162,155,254,0.08))"
                : "rgba(240,253,244,0.8)",
          border:
            chatImages.length === 0
              ? "1px solid #FDE68A"
              : isMulti
                ? "1px solid rgba(254,229,0,0.35)"
                : "1px solid #BBF7D0",
        }}
      >
        {chatImages.length === 0 && (
          <div className="space-y-1">
            <p className="text-xs font-bold text-amber-700 mb-1">
              💡 이런 캡처가 잘 분석돼요
            </p>
            <p className="text-xs text-amber-600">
              📱 <b>대화 캡처</b> — 상대 말풍선이 <b>3개 이상</b> 포함된 화면
            </p>
            <p className="text-xs text-amber-600">
              🕐 <b>시간이 보이는 캡처</b> — 답장 텀까지 읽을 수 있어요
            </p>
          </div>
        )}
        {chatImages.length > 0 && chatImages.length < Math.max(2, minImages) && (
          <p className="text-xs text-amber-700 font-bold text-center">
            📎 {Math.max(2, minImages) - chatImages.length}장 더 올려야 다음으로 넘어갈 수 있어요{" "}
            <span className="font-medium text-gray-500">
              (최소 {Math.max(2, minImages)}장)
            </span>
          </p>
        )}
        {chatImages.length >= Math.max(2, minImages) && !isMulti && (
          <p className="text-xs text-green-700 font-medium text-center">
            ✅ 업로드 완료!{" "}
            <span className="text-gray-500">
              1장 더 올리면 답장 텀·말투 변화까지 읽어요
            </span>
          </p>
        )}
        {isMulti && (
          <p className="text-xs font-bold text-center" style={{ color: "#856C00" }}>
            🚀 대화 {chatImages.length}장 — 말투 변화·답장 텀까지 같이 봐요
          </p>
        )}
      </div>
    </GlassCard>
  );
}
