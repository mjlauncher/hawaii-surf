// 파도 모양 (CPU용). shaders.js 의 GLSL 과 같은 식을 쓴다. 한쪽을 고치면 다른 쪽도 고칠 것.
// 좌표: s = 파도가 깨지는 지점보다 앞선 거리, n = 해변 쪽 거리, y = 높이. 파도와 함께 움직이는 좌표계다.
export const C = 6.5;           // 파도 진행 속도 (m/s)
export const PERIOD = 240;      // 무늬 반복 거리 (m)
// 스팟마다 달라지는 모양 값 (spots.js). 셰이더에는 uS1, uS2 로 들어간다
export const W = { Lb: 3, st: 42, h0: 35, h1: 170, hmin: 0.4, thr: 1.3, wd: 1.1, lip: 0.09 };
export const setShape = o => Object.assign(W, o);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export { clamp, ss, mix };

export const heightAt = (H, s) => H * mix(1, W.hmin, ss(W.h0, W.h1, s)) * mix(1, 0.04, ss(70, 190, s)); // 먼 어깨는 바다로 잦아든다
export const steep = s => Math.pow(1 - ss(3, W.st, s), 1.5);
export const bend = s => { const x = Math.max(s - 10, 0) / 30, z = Math.max(-s - 35, 0) / 55; return -(Math.sqrt(1 + x * x) - 1) * 10 - (Math.sqrt(1 + z * z) - 1) * 11; }; // 어깨도, 이미 부서진 물도 뒤로 처진다
export const barrelLen = H => W.Lb * H;

export function params(H0, s) {
  const H = heightAt(H0, s), k = steep(s), Lb = barrelLen(H0);
  const u = clamp(-s / Lb, 0, 1);
  const m = ss(Lb, Lb + 1.6 * H0, -s);
  const Hm = H * mix(0.68, 0.4, ss(20, 120, -s)) * mix(1, 0.02, ss(100, 330, -s)); // 부서진 물은 멀어질수록 잦아든다
  const near = 1 - ss(-1, 9, s), phi = mix(0.12, 1, near);
  const nEnd = mix(mix(3.2 * H, W.wd * H * Math.cos(phi), k), 1.45 * H, m);
  return { H, k, u, m, Hm, nEnd, near, phi, d: W.lip * H * k * (1 - ss(-4, 1, s)) };
}
export const faceLen = (H0, s) => { const q = params(H0, s); return mix(3.5, 1.75, q.k) * q.H; };

// 파도 앞면. p: 0 = 꼭대기, 1 = 바닥, 1 초과 = 앞쪽 평평한 바다
export function face(H0, s, p, out = {}) {
  const q = params(H0, s), H = q.H, Hd = H - q.d, pp = Math.min(p, 1);
  const kt = q.k * mix(mix(0.45, 1, ss(0, 0.4, pp)), 1, q.near), SIN = Math.sin(q.phi), COS = Math.cos(q.phi);
  const gn = 3.2 * H * pp, c = 0.5 + 0.5 * Math.cos(Math.PI * pp), gy = Hd * c;
  const ph = mix(-q.phi, Math.PI / 2, pp), Wh = W.wd * H;
  const qn = Wh * (COS - Math.cos(ph)), qy = Hd * (1 - Math.sin(ph)) / (1 + SIN);
  let n = mix(gn, qn, kt), y = mix(gy, qy, kt);
  n = mix(n, 0.35 * H + 1.1 * H * pp, q.m);
  y = mix(y, q.Hm * 0.88 * Math.pow(c, 0.8), q.m);
  if (p > 1) n += (p - 1) * faceLen(H0, s);
  out.s = s; out.n = n + bend(s); out.y = y;
  return out;
}
// 위에서 내려다본 수면 높이 (말린 립은 제외)
const tmp = {};
export function surfaceY(H0, s, n) {
  const q = params(H0, s), b = n - bend(s);
  let lo = 0.39 * q.near, hi = 1; // 립이 말린 곳에서는 말린 부분을 건너뛴다
  if (b <= 0 && !(q.near > 0.05 && b > face(H0, s, lo, tmp).n - bend(s))) return mix(q.H * Math.exp(-((b / (2.6 * q.H)) ** 2)), q.Hm * Math.exp(-((b / (3 * q.H)) ** 2)), q.m);
  if (b >= q.nEnd) return 0;
  for (let i = 0; i < 12; i++) { const md = (lo + hi) / 2; face(H0, s, md, tmp); (tmp.n - bend(s) < b) ? lo = md : hi = md; }
  return face(H0, s, lo, tmp).y;
}
