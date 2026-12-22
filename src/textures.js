// 무늬를 코드로 생성한다 (이미지 다운로드 없음)
import * as THREE from '../vendor/three.module.js';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tex(data, n, aniso) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
function equalize(a) { // 값 분포를 고르게
  const B = 2048, h = new Float32Array(B + 1); let lo = Infinity, hi = -Infinity;
  for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = (B - 1) / (hi - lo); for (const v of a) h[((v - lo) * k | 0) + 1]++;
  for (let i = 1; i <= B; i++) h[i] += h[i - 1];
  for (let i = 0; i < a.length; i++) a[i] = h[((a[i] - lo) * k | 0) + 1] / a.length; return a;
}
function fbm(n, f0, oct) {
  const out = new Float32Array(n * n); let amp = 1;
  for (let o = 0, f = f0; o < oct; o++, f *= 2, amp *= 0.52) {
    const g = Float32Array.from({ length: f * f }, rnd);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x * f / n, v = y * f / n, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      const i1 = (i + 1) % f, j1 = (j + 1) % f;
      out[y * n + x] += amp * ((g[j * f + i] * (1 - a) + g[j * f + i1] * a) * (1 - b) + (g[j1 * f + i] * (1 - a) + g[j1 * f + i1] * a) * b);
    }
  } return out;
}
function ifft2(re, im, n) {
  const bits = Math.log2(n), co = new Float64Array(n / 2), si = new Float64Array(n / 2), rev = new Uint32Array(n), a = new Float64Array(n), b = new Float64Array(n);
  for (let i = 0; i < n / 2; i++) { co[i] = Math.cos(2 * Math.PI * i / n); si[i] = Math.sin(2 * Math.PI * i / n); }
  for (let i = 0; i < n; i++) { let r = 0; for (let k = 0; k < bits; k++) r |= (i >> k & 1) << (bits - 1 - k); rev[i] = r; }
  const line = (o, st) => {
    for (let i = 0; i < n; i++) { a[rev[i]] = re[o + i * st]; b[rev[i]] = im[o + i * st]; }
    for (let L = 2; L <= n; L *= 2) for (let i = 0, h = L / 2, q = n / L; i < n; i += L) for (let j = 0; j < h; j++) { const c = co[j * q], s = si[j * q], u = i + j, v = u + h, x = a[v] * c - b[v] * s, y = a[v] * s + b[v] * c; a[v] = a[u] - x; b[v] = b[u] - y; a[u] += x; b[u] += y; }
    for (let i = 0; i < n; i++) { re[o + i * st] = a[i]; im[o + i * st] = b[i]; }
  };
  for (let y = 0; y < n; y++) line(y * n, 1); for (let x = 0; x < n; x++) line(x, n);
}
// 바람이 만드는 잔물결 (RG 기울기, B 높이, A 기울기 제곱: 멀리서 거칠기 계산용)
export function ripples(aniso, n = 512) {
  const f = () => new Float64Array(n * n), hr = f(), hi = f(), xr = f(), xi = f(), yr = f(), yi = f(), gs = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.28318 * rnd()), top = n / 4;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const kx = i < n / 2 ? i : i - n, ky = j < n / 2 ? j : j - n, k = Math.hypot(kx, ky); if (k < 1 || k > top) continue;
    const dir = ky / k, A = Math.pow(k, -2.05) * (0.16 + Math.pow(Math.max(dir, 0), 3)) * Math.exp(-((k / top) ** 2) * 1.5), p = j * n + i, a = gs() * A, b = gs() * A;
    hr[p] = a; hi[p] = b; xr[p] = -b * kx; xi[p] = a * kx; yr[p] = -b * ky; yi[p] = a * ky;
  }
  ifft2(hr, hi, n); ifft2(xr, xi, n); ifft2(yr, yi, n); let e = 0, hh = 0; for (let i = 0; i < n * n; i++) { e += xr[i] ** 2 + yr[i] ** 2; hh += hr[i] ** 2; }
  const k = 1 / Math.sqrt(e / (2 * n * n)), kh = 1 / Math.sqrt(hh / (n * n)), d = new Uint8Array(n * n * 4), q = v => Math.max(0, Math.min(255, v * 255));
  for (let i = 0; i < n * n; i++) { const x = Math.max(-3, Math.min(3, xr[i] * k)), y = Math.max(-3, Math.min(3, yr[i] * k)); d[i * 4] = q(x / 6 + 0.5); d[i * 4 + 1] = q(y / 6 + 0.5); d[i * 4 + 2] = q(hr[i] * kh / 6 + 0.5); d[i * 4 + 3] = q((x * x + y * y) / 8); }
  return tex(d, n, aniso);
}
export function foam(aniso, n = 512) {
  const a = new Float32Array(n * n), warp = fbm(n, 6, 4), warp2 = fbm(n, 6, 4);
  for (const [f, amp] of [[7, 1], [15, 0.75], [34, 0.5]]) {
    const px = Float32Array.from({ length: f * f }, rnd), py = Float32Array.from({ length: f * f }, rnd);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i0 = y * n + x, u = x * f / n + (warp[i0] - 1) * 0.9, v = y * f / n + (warp2[i0] - 1) * 0.9, i = Math.floor(u), j = Math.floor(v); let d1 = 9, d2 = 9;
      for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const q = ((j + b + f) % f) * f + (i + c + f) % f, d = (i + c + px[q] - u) ** 2 + (j + b + py[q] - v) ** 2; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      a[i0] += amp * Math.exp(-7 * (Math.sqrt(d2) - Math.sqrt(d1)));
    }
  }
  equalize(a); const g = equalize(fbm(n, 5, 5)), d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = g[i] * 255; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; }
  return tex(d, n, aniso);
}
export function puff(n = 64) { // 물보라 입자
  const f = equalize(fbm(n, 9, 3)), d = new Uint8Array(n * n * 4);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const r = Math.hypot(x / n - 0.5, y / n - 0.5) * 2; d.fill(255, i * 4, i * 4 + 3); d[i * 4 + 3] = 255 * Math.max(0, 1 - r) ** 1.4 * (0.5 + 0.5 * f[i]); }
  return tex(d, n, 1);
}

// 튄 물 한 줌: 크고 작은 방울과 끊어지는 물줄기. 네 가지를 한 장에 담는다
export function splash() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), h = N / 2; x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.lineCap = 'round'; x.globalCompositeOperation = 'lighter';
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  for (let q = 0; q < 4; q++) {
    const ox = (q % 2) * h + h / 2, oy = (q >> 1) * h + h / 2, R = h * 0.46, lumps = Array.from({ length: 5 }, () => [gauss() * 0.55, gauss() * 0.4]);
    const at = s => { const l = lumps[Math.floor(Math.random() * 5)]; let a = l[0] + gauss() * s, b = l[1] + gauss() * s * 0.8; const m = Math.hypot(a, b); if (m > 1) { a /= m * 1.05; b /= m * 1.05; } return [ox + a * R, oy + b * R]; };
    for (let i = 0; i < 9; i++) { let [a, b] = at(0.5); let d = gauss() * 0.7, wd = 1 + Math.random() * 2; for (let k = 0; k < 14; k++) { d += gauss() * 0.35; const e = 3 + Math.random() * 4, a2 = a + Math.cos(d) * e, b2 = b + Math.sin(d) * e; if (Math.hypot(a2 - ox, b2 - oy) > R) break; if (Math.random() < 0.8) { x.strokeStyle = 'rgba(255,255,255,' + (0.25 + Math.random() * 0.4) + ')'; x.lineWidth = wd * (0.5 + Math.random()); x.beginPath(); x.moveTo(a, b); x.lineTo(a2, b2); x.stroke(); } a = a2; b = b2; } }
    for (let i = 0; i < 620; i++) { const [a, b] = at(0.75), r = 0.55 + 2.6 * Math.pow(Math.random(), 7); x.fillStyle = 'rgba(255,255,255,' + (0.45 + Math.random() * 0.55) + ')'; x.beginPath(); x.ellipse(a, b, r * (1 + Math.random() * 0.8), r, 0, 0, 7); x.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return t;
}
