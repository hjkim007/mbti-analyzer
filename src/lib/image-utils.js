/**
 * 무료·유료 공통: 긴 변 기준 리사이즈 + JPEG 압축
 *
 * 카톡 캡처는 세로로 긴(1170×2532 내외) 스크린샷이라
 * - 너무 작게 줄이면 말풍선 글자를 못 읽고(Gemini가 문장을 인용해야 함)
 * - 너무 크게 두면 장수가 늘 때(유료 8+1장) 페이로드가 커진다.
 * 그래서 티어별 상한을 나눈다.
 * - free: 대화 1~3장 + 프로필 1장 → 장당 여유 있게(900px)
 * - premium: 대화 최대 8장 + 프로필 1장 → 장당 820px, 압축 약간 강하게
 * 실측(1170×2532 카톡 캡처 기준): 900px/q62 ≈ 58KB, 820px/q58 ≈ 46KB
 *   → 유료 9장 합계 ≈ 0.42MB(JSON base64 ≈ 0.56MB)로 요청 한도 안에서 안정적.
 */
const PRESETS = {
  free: { maxSize: 900, quality: 0.62 },
  premium: { maxSize: 820, quality: 0.58 },
};

/** 예상치 못한 대용량(초고해상도·노이즈 많은 사진) 대비 2차 압축 기준 */
const TOTAL_BASE64_SOFT_LIMIT = 3_800_000;

function presetFor(tier, override = {}) {
  const base = PRESETS[tier === "premium" ? "premium" : "free"];
  return {
    maxSize: Number(override.maxSize) > 0 ? Number(override.maxSize) : base.maxSize,
    quality:
      Number(override.quality) > 0 && Number(override.quality) <= 1
        ? Number(override.quality)
        : base.quality,
  };
}

/**
 * File → Base64 변환
 * @param {File}   file        - 원본 이미지 파일
 * @param {number} totalImages - 호환용(이전 API)
 * @param {function} [onProgress] - (index, total) 콜백 (선택)
 * @param {{ tier?: 'free'|'premium', maxSize?: number, quality?: number }} [options]
 */
export function fileToBase64(file, totalImages = 1, onProgress, options = {}) {
  void totalImages;
  const preset = presetFor(options.tier, options);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;
        const { maxSize, quality } = preset;

        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        const base64 = canvas.toDataURL("image/jpeg", quality);
        if (onProgress) onProgress();
        resolve({
          base64,
          base64Data: base64.split(",")[1],
          mimeType: "image/jpeg",
          originalSize: file.size,
          compressedSize: Math.round((base64.length * 3) / 4),
          width,
          height,
        });
      };
      // 브라우저는 onerror 에 ProgressEvent 를 넘김 → reject(event) 시 Next 오버레이가 [object Event] 로만 표시됨
      img.onerror = () =>
        reject(new Error("이미지를 불러오거나 압축할 수 없습니다. 다른 파일로 시도해 주세요."));
      img.src = reader.result;
    };
    reader.onerror = () => {
      const hint = reader.error?.message;
      reject(
        new Error(
          hint
            ? `파일을 읽을 수 없습니다: ${hint}`
            : "이미지 파일을 읽을 수 없습니다.",
        ),
      );
    };
    reader.readAsDataURL(file);
  });
}

/**
 * 여러 장을 한 번에 인코딩하고, 합계가 soft limit을 넘으면 더 강하게 재압축한다.
 * (유료 8+1장에서도 API 요청이 터지지 않게 하는 안전장치)
 * @param {Array<{file: File, role?: string}>} items
 * @param {{ tier?: 'free'|'premium' }} options
 * @returns {Promise<Array<{base64Data: string, mimeType: string, role: 'chat'|'profile'}>>}
 */
export async function encodeImagesForApi(items, options = {}) {
  const tier = options.tier === "premium" ? "premium" : "free";
  const encode = (presetOverride) =>
    Promise.all(
      items.map(async (img) => {
        const converted = await fileToBase64(img.file, items.length, undefined, {
          tier,
          ...presetOverride,
        });
        return {
          base64Data: converted.base64Data,
          mimeType: converted.mimeType,
          role: img.role === "profile" ? "profile" : "chat",
        };
      }),
    );

  let encoded = await encode();
  let total = encoded.reduce((n, i) => n + i.base64Data.length, 0);

  if (total > TOTAL_BASE64_SOFT_LIMIT) {
    encoded = await encode({ maxSize: Math.round(PRESETS[tier].maxSize * 0.75), quality: 0.45 });
    total = encoded.reduce((n, i) => n + i.base64Data.length, 0);
  }

  return { images: encoded, base64Chars: total };
}

export function stripBase64Prefix(base64DataUri) {
  const idx = base64DataUri.indexOf(",");
  return idx >= 0 ? base64DataUri.slice(idx + 1) : base64DataUri;
}
