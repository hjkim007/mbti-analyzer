/**
 * 공유 카드 캔버스 렌더러 (1080×1350, 인스타/스레드 캡처용 4:5)
 * - 화면에 그린 캔버스를 그대로 보여주고, 같은 캔버스를 PNG로 저장·공유한다.
 * - 이모지는 폰트에 따라 깨질 수 있어 쓰지 않고, 도형·텍스트만으로 그린다.
 */
import {
  buildSignalChips,
  resolveAttractionTemperature,
  temperatureBand,
} from "./some-signals";

const FONT = '"Pretendard","Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo",sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth, maxLines = 3) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  if (!s) return [];
  const words = s.split(" ");
  const lines = [];
  let cur = "";
  const pushChar = (word) => {
    // 공백 없는 긴 국문 문장 대비: 글자 단위로 쪼갠다
    for (const ch of word) {
      const test = cur + ch;
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = ch;
        if (lines.length >= maxLines) return;
      } else {
        cur = test;
      }
    }
  };
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      cur = test;
      continue;
    }
    if (cur) {
      lines.push(cur);
      cur = "";
      if (lines.length >= maxLines) break;
    }
    if (ctx.measureText(w).width > maxWidth) {
      pushChar(w);
      if (lines.length >= maxLines) break;
    } else {
      cur = w;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  // 넘친 경우 마지막 줄에 … 붙이기
  if (lines.length === maxLines) {
    const joined = lines.join(" ").replace(/\s+/g, " ");
    if (joined.length < s.length) {
      let last = lines[maxLines - 1];
      while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 1) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = `${last}…`;
    }
  }
  return lines;
}

export const SHARE_CARD_W = 1080;
export const SHARE_CARD_H = 1350;

export async function drawShareCard(canvas, result, targetName, opts = {}) {
  if (!canvas || !result) return;
  const ctx = canvas.getContext("2d");
  const W = SHARE_CARD_W;
  const H = SHARE_CARD_H;
  canvas.width = W;
  canvas.height = H;

  const temp = resolveAttractionTemperature(result);
  const band = temperatureBand(temp.value);
  const verdictLabel = result?.verdict?.label || "";
  const line =
    result?.oneLineConclusion?.trim() ||
    result?.verdict?.headline?.trim() ||
    result?.summary?.headline?.trim() ||
    "";
  const mbti = result?.mbtiType || "";
  const mbtiTitle = result?.title || "";
  const who = (targetName || "").trim();

  try {
    await document.fonts?.ready;
  } catch {
    /* 폰트 준비 실패해도 기본 폰트로 진행 */
  }

  // 배경
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#FFFDF7");
  bg.addColorStop(0.55, "#FFF3D6");
  bg.addColorStop(1, "#FFE4CE");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 배경 블롭
  const blob = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  blob(120, 120, 320, "rgba(254,229,0,0.30)");
  blob(W - 80, H - 160, 400, "rgba(232,120,10,0.16)");

  // 카드 틀
  ctx.save();
  ctx.shadowColor = "rgba(180,120,30,0.18)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = "rgba(255,255,255,0.86)";
  roundRect(ctx, 64, 64, W - 128, H - 128, 48);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "rgba(232,120,10,0.22)";
  ctx.lineWidth = 3;
  roundRect(ctx, 64, 64, W - 128, H - 128, 48);
  ctx.stroke();

  const padX = 124;
  let y = 150;

  // 상단 라벨
  ctx.textAlign = "left";
  ctx.fillStyle = "#9a6a12";
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText("카톡 말투로 읽은 속마음", padX, y);

  ctx.textAlign = "right";
  ctx.fillStyle = "#b09355";
  ctx.font = `600 26px ${FONT}`;
  ctx.fillText(who ? `${who} · 호감 온도` : "호감 온도", W - padX, y);

  // 후킹 헤드라인
  y += 78;
  ctx.textAlign = "left";
  ctx.fillStyle = "#2d1f0e";
  ctx.font = `800 60px ${FONT}`;
  ctx.fillText("얘 나한테 마음 있는 걸까?", padX, y);

  // 게이지
  y += 46;
  const cx = W / 2;
  const cy = y + 232;
  const R = 176;
  const arcW = 34;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.strokeStyle = "rgba(120,90,40,0.10)";
  ctx.lineWidth = arcW;
  ctx.arc(cx, cy, R, Math.PI, Math.PI * 2);
  ctx.stroke();

  const grad = ctx.createLinearGradient(cx - R, cy, cx + R, cy);
  grad.addColorStop(0, band.from);
  grad.addColorStop(1, band.to);
  ctx.beginPath();
  ctx.strokeStyle = grad;
  ctx.lineWidth = arcW;
  ctx.arc(cx, cy, R, Math.PI, Math.PI + Math.PI * (Math.max(0, Math.min(100, temp.value)) / 100));
  ctx.stroke();

  // 온도 숫자
  ctx.textAlign = "center";
  ctx.fillStyle = band.color;
  ctx.font = `900 128px ${FONT}`;
  ctx.fillText(String(temp.value), cx - 20, cy - 34);
  ctx.font = `900 52px ${FONT}`;
  ctx.fillText("°C", cx + 86, cy - 58);

  ctx.fillStyle = band.color;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(band.label, cx, cy + 26);

  y = cy + 84;

  // 판정 pill (있을 때만)
  if (verdictLabel) {
    ctx.font = `800 32px ${FONT}`;
    const tw = ctx.measureText(verdictLabel).width;
    const pw = tw + 64;
    const ph = 66;
    const px = cx - pw / 2;
    const py = y;
    ctx.fillStyle =
      verdictLabel.includes("호감")
        ? "rgba(220,38,38,0.10)"
        : verdictLabel.includes("어장")
          ? "rgba(37,99,235,0.10)"
          : "rgba(180,83,9,0.10)";
    roundRect(ctx, px, py, pw, ph, 33);
    ctx.fill();
    ctx.strokeStyle =
      verdictLabel.includes("호감")
        ? "rgba(220,38,38,0.35)"
        : verdictLabel.includes("어장")
          ? "rgba(37,99,235,0.32)"
          : "rgba(180,83,9,0.3)";
    ctx.lineWidth = 2.5;
    roundRect(ctx, px, py, pw, ph, 33);
    ctx.stroke();
    ctx.fillStyle = verdictLabel.includes("호감")
      ? "#B91C1C"
      : verdictLabel.includes("어장")
        ? "#1D4ED8"
        : "#B45309";
    ctx.textAlign = "center";
    ctx.fillText(verdictLabel, cx, py + 45);
    y = py + ph + 26;
  }

  // 팩폭 한 줄
  if (line) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#1f2937";
    ctx.font = `800 44px ${FONT}`;
    const lines = wrapLines(ctx, line, W - padX * 2 - 20, 3);
    lines.forEach((l, i) => {
      ctx.fillText(l, cx, y + 34 + i * 60);
    });
    y += 34 + lines.length * 60;
  }

  // MBTI + 지표
  const chips = buildSignalChips(result).slice(0, 3).map((c) => `${c.label} ${c.value}`);
  const metaBits = [];
  if (mbti) metaBits.push(`${mbti}${mbtiTitle ? ` · ${mbtiTitle}` : ""}`);

  ctx.textAlign = "center";
  if (metaBits.length) {
    ctx.fillStyle = "#5c4a32";
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(metaBits.join("  "), cx, y + 34);
    y += 52;
  }
  if (chips.length) {
    ctx.fillStyle = "#8a7a63";
    ctx.font = `600 26px ${FONT}`;
    ctx.fillText(chips.join("   ·   "), cx, y + 22);
    y += 40;
  }

  // 온도 근거 — 남는 공간을 채우고 '왜 이 숫자인지'를 카드 안에서 설명
  const reason = String(result?.temperatureReason || result?.verdict?.oneLine || "").trim();
  const footY = H - 168;
  if (reason) {
    const room = footY - 40 - y;
    if (room > 96) {
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(120,95,55,0.9)";
      ctx.font = `500 26px ${FONT}`;
      const rLines = wrapLines(ctx, reason, W - padX * 2 - 40, room > 170 ? 4 : 3);
      const startY = y + 46;
      rLines.forEach((l, i) => ctx.fillText(l, cx, startY + i * 40));
    }
  }

  // 푸터 (카드 안쪽 바닥)
  ctx.strokeStyle = "rgba(160,130,80,0.22)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, footY);
  ctx.lineTo(W - padX, footY);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#6b5836";
  ctx.font = `900 34px ${FONT}`;
  ctx.fillText("카톡 MBTI 스캐너", padX, footY + 56);

  ctx.fillStyle = "#9a8770";
  ctx.font = `600 26px ${FONT}`;
  ctx.fillText("내 썸도 카톡 캡처로 10초 만에", padX, footY + 98);

  ctx.textAlign = "right";
  ctx.fillStyle = "#b45309";
  ctx.font = `800 32px ${FONT}`;
  ctx.fillText(opts.siteLabel || "lcreelab.com", W - padX, footY + 56);
  ctx.fillStyle = "#9a8770";
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText("무료로 호감 온도 보기", W - padX, footY + 98);

  return canvas;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve) => {
    if (!canvas) return resolve(null);
    if (canvas.toBlob) {
      canvas.toBlob((b) => resolve(b), "image/png", 0.95);
      return;
    }
    resolve(null);
  });
}
