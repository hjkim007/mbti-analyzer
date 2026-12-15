/**
 * API로 보낼 이미지가 max를 넘을 때, 앞·중·뒤를 고르게 대표 샘플링
 * (업로드 순서 유지 — 사용자가 첫 장·마지막 장에 의미를 두는 경우 대비)
 * 프로필 사진(role: "profile")은 최대 1장을 항상 포함한다 — 대화 캡처만 골라내면 인상 신호가 사라짐.
 * @param {unknown[]} images
 * @param {number} max
 */
export function selectImagesForApi(images, max) {
  if (!Array.isArray(images) || images.length <= max) return images || [];
  const n = images.length;

  const keep = new Set();
  const profileIdx = images.findIndex((img) => img?.role === "profile");
  if (profileIdx >= 0) keep.add(profileIdx);

  const chatIdxs = [];
  for (let i = 0; i < n; i++) {
    if (images[i]?.role !== "profile") chatIdxs.push(i);
  }
  const chatQuota = Math.max(0, max - keep.size);

  if (chatIdxs.length <= chatQuota) {
    chatIdxs.forEach((i) => keep.add(i));
  } else if (chatQuota > 0) {
    const picked = [];
    for (let k = 0; k < chatQuota; k++) {
      const pos =
        chatQuota === 1
          ? 0
          : Math.round((k * (chatIdxs.length - 1)) / (chatQuota - 1));
      picked.push(chatIdxs[pos]);
    }
    picked.forEach((i) => keep.add(i));
  }

  return [...keep]
    .sort((a, b) => a - b)
    .map((i) => images[i]);
}
