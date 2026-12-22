// 시간대. az 는 진행 방향에서 바다 쪽(오른쪽)으로 잰 태양 방위각, el 은 높이(도)
// sky: (다시 칠하는 정도, 구름 문턱, 구름 밝기 섞기, 사진 하늘을 돌리는 각) / zen 천정, hor 수평선, glow 태양 둘레, cloud 구름 빛
export const TIMES = {
  dawn: { name: '아침', sun: [3.1, 2.15, 1.35], amb: [0.36, 0.40, 0.52], water: 0.92, key: 0.95, exp: 0.86, sky: [1, 0.16, 0.85, 2.4], zen: [0.14, 0.335, 0.62], hor: [1.05, 0.80, 0.66], glow: [2.6, 1.35, 0.55], cloud: [1.35, 1.02, 0.86], land: [0.86, 0.68, 0.56], tint: [1.03, 1.0, 0.98] },
  noon: { name: '한낮', sun: null, amb: [0.36, 0.50, 0.66], water: 1, key: 1, exp: 0.82, sky: [0, 0, 0, 0], zen: [0, 0, 0], hor: [0, 0, 0], glow: [0, 0, 0], cloud: [0, 0, 0], land: [1, 1, 1], tint: [1, 1, 1] },
  dusk: { name: '노을', sun: [3.3, 1.45, 0.52], amb: [0.40, 0.36, 0.48], water: 0.80, key: 0.95, exp: 0.94, sky: [1, 0.16, 0.9, 2.4], zen: [0.075, 0.215, 0.38], hor: [1.30, 0.52, 0.22], glow: [3.8, 1.25, 0.28], cloud: [1.55, 0.62, 0.40], land: [0.74, 0.40, 0.29], tint: [1.05, 0.99, 0.95] },
};
const D = Math.PI / 180, POS = {
  waikiki: { dawn: [16, 13], noon: null, dusk: [118, 9] }, pipeline: { dawn: [140, 15, 1.12], noon: null, dusk: [24, 8] }, hanalei: { dawn: [150, 14, 1.24], noon: null, dusk: [38, 8] },
};
export const expOf = (spot, when) => TIMES[when].exp * (POS[spot]?.[when]?.[2] || 1); // 해를 등지는 곳은 조금 밝게
export function sunOf(spot, when, out) { const p = POS[spot]?.[when]; if (!p) return out.set(0.711, 0.530, 0.462).normalize(); const [a, e] = p; return out.set(Math.cos(a * D) * Math.cos(e * D), Math.sin(e * D), Math.sin(a * D) * Math.cos(e * D)); }
