"use client";

import { useEffect, useRef, useState } from "react";
import { canvasToBlob, drawShareCard } from "@/lib/share-card-canvas";
import { buildShareText } from "@/lib/some-signals";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://lcreelab.com").replace(/\/$/, "");
const SITE_LABEL = SITE.replace(/^https?:\/\//, "");

/**
 * 결과 하단 공유 카드 — 저장·공유·링크 복사.
 * 저장한 이미지 한 장이 인스타 스토리/스레드/단톡방으로 퍼지고,
 * 카드 안의 주소(lcreelab.com)로 새 사람이 들어오는 동선을 만든다.
 */
export default function ShareCard({ result, targetName }) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState("");
  const fileName = useRef("카톡말투_호감온도.png");

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!canvasRef.current || !result) return;
      await drawShareCard(canvasRef.current, result, targetName, {
        siteLabel: SITE_LABEL,
      });
      if (alive) setReady(true);
      const who = (targetName || "그사람").replace(/\s+/g, "");
      fileName.current = `카톡말투_${who}_호감온도.png`;
    })();
    return () => {
      alive = false;
    };
  }, [result, targetName]);

  const shareUrl = () => `${SITE}/?from=share`;

  const handleSave = async () => {
    const blob = await canvasToBlob(canvasRef.current);
    if (!blob) {
      setNote("이미지를 만들지 못했어요. 화면을 캡처해 주세요.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName.current;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setNote("이미지를 저장했어요. 인스타·스레드에 올려보세요!");
  };

  const handleShare = async () => {
    const blob = await canvasToBlob(canvasRef.current);
    const text = `${buildShareText(result, targetName)}\n\n너도 카톡 캡처로 10초 만에 확인해봐`;
    try {
      if (blob && typeof navigator !== "undefined" && navigator.canShare) {
        const file = new File([blob], fileName.current, { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: "카톡 MBTI 스캐너 — 말투로 읽는 속마음",
            text,
          });
          setNote("공유 창을 열었어요");
          return;
        }
      }
      if (navigator?.share) {
        await navigator.share({
          title: "카톡 MBTI 스캐너 — 말투로 읽는 속마음",
          text,
          url: shareUrl(),
        });
        setNote("공유 창을 열었어요");
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${shareUrl()}`);
      setNote("공유 문구를 복사했어요. 카톡에 붙여넣기!");
    } catch {
      setNote("공유가 취소됐어요. '이미지 저장'을 눌러 캡처해도 돼요.");
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${buildShareText(result, targetName)}\n${shareUrl()}`);
      setNote("링크를 복사했어요");
    } catch {
      setNote("복사가 안 됐어요");
    }
  };

  return (
    <div className="anim-slide-up mb-6 break-keep">
      <div className="flex items-center justify-between px-1 mb-2">
        <h3 className="text-[13px] font-extrabold text-gray-900">
          📸 공유 카드 <span className="font-bold text-gray-400">— 캡처해서 보내도 돼요</span>
        </h3>
      </div>

      <div
        className="rounded-[1.25rem] p-2.5 mb-2.5"
        style={{
          background: "linear-gradient(150deg,rgba(255,255,255,0.9),rgba(255,244,224,0.9))",
          border: "1px solid rgba(232,120,10,0.18)",
          boxShadow: "0 10px 26px rgba(232,120,10,0.12)",
        }}
      >
        <canvas
          ref={canvasRef}
          className="w-full rounded-xl block"
          style={{ aspectRatio: "1080 / 1350", opacity: ready ? 1 : 0.4, transition: "opacity .3s" }}
          aria-label="공유용 결과 카드 미리보기"
        />
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleSave}
          className="flex-1 py-3 rounded-2xl text-[12px] font-extrabold text-gray-900 active:scale-[0.99] transition-transform"
          style={{ background: "linear-gradient(135deg,#FEE500,#FFC400)" }}
        >
          이미지로 저장
        </button>
        <button
          type="button"
          onClick={handleShare}
          className="flex-1 py-3 rounded-2xl text-[12px] font-extrabold text-white active:scale-[0.99] transition-transform"
          style={{ background: "linear-gradient(135deg,#e8780a,#c2650a)" }}
        >
          카톡·인스타로 공유
        </button>
      </div>
      <button
        type="button"
        onClick={handleCopyLink}
        className="mt-2 w-full py-2.5 rounded-2xl text-[11.5px] font-bold text-gray-600 bg-white/60 border border-white/60"
      >
        링크 복사 (친구가 누르면 자기 썸도 해볼 수 있어요)
      </button>
      {note && (
        <p className="mt-1.5 text-center text-[10.5px] text-gray-500">{note}</p>
      )}
    </div>
  );
}
