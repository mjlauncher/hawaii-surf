// 보드 조작과 물리. 실제 물리를 단순화한 "활강" 모델이라 초보자도 넘어지기 어렵다.
import { C, clamp, mix, ss, face, faceLen, params, barrelLen } from './wave.js';
const G = 9.8, D = Math.PI / 180;
const f0 = {}, f1 = {}, f2 = {};
export const RIDE = { H: [3.1, 0.75, 0.3], tubeH: 4.3, cyc: 34, tube: [24, 27, 31, 33], home: 12, deep: -8, peel: 9, speed: 1 }; // 스팟 설정(spots.js)으로 바뀐다
export class Ride {
  constructor() { this.time = 0; this.curlX = 0; this.H = 3; this.stats = { air: 0, wipe: 0, tube: 0, best: 0 }; this.events = []; this.reset(); }
  reset() {
    Object.assign(this, { mode: 'face', s: 13, p: 0.4, psi: -0.2, V: 10, turn: 0, steer: 0, charge: 0, x: 0, y: 0, n: 0, vy: 0, vn: 0, vs: 0, yaw: 0, airT: 0, wipeT: 0, tube: 0, grace: 1.5 });
    this.frame(0);
  }
  // 현재 위치에서 표면의 위치·방향 벡터 계산
  frame() {
    const e = 0.02; face(this.H, this.s, this.p, f0); face(this.H, this.s + 0.1, this.p, f1); face(this.H, this.s, this.p + e, f2);
    this.Lp = Math.hypot(f2.n - f0.n, f2.y - f0.y) / e || 1;
    const u = [0, -(f2.y - f0.y), -(f2.n - f0.n)]; const ul = Math.hypot(u[1], u[2]) || 1; u[1] /= ul; u[2] /= ul;       // 파도 위쪽 방향 (s,y,n)
    let t = [0.1, f1.y - f0.y, f1.n - f0.n]; const dt = t[1] * u[1] + t[2] * u[2]; t[1] -= dt * u[1]; t[2] -= dt * u[2];
    const tl = Math.hypot(...t); t = t.map(v => v / tl);
    this.up = u; this.along = t; this.pos = [this.s, f0.y, f0.n];
  }
  update(dt, input) {
    this.time += dt; const T = this.time;
    // 파도 크기와 깨지는 속도는 천천히 변한다. 일정한 간격으로 배럴 구간이 온다.
    const g = RIDE, [t0, t1, t2, t3] = g.tube; this.H = g.H[0] + g.H[1] * Math.sin(T * 0.13) + g.H[2] * Math.sin(T * 0.31 + 1);
    const cyc = T % g.cyc, tubeCall = ss(t0, t1, cyc) * (1 - ss(t2, t3, cyc)), home = mix(g.home, g.deep, tubeCall); this.cyc = cyc;
    this.H += (g.tubeH - this.H) * 0.8 * ss(t0 - 3, t1 - 1, cyc) * (1 - ss(t2, t3 + 1, cyc));
    const peel = clamp(g.peel + (this.s - home) * 0.55, 3, 17); this.peel = peel; this.curlX += peel * dt;
    this.steer += (clamp(input.x, -1, 1) - this.steer) * Math.min(1, dt * 11);
    this.charge = clamp(this.charge + (input.boost ? dt * 1.6 : -dt * 1.2), 0, 1); this.grace -= dt;

    if (this.mode === 'face') {
      const deep = 1 - ss(-1, 4, this.s), trim = mix(0.46 + 0.13 * Math.sin(T * 0.8), 0.72, deep), auto = clamp((this.p - trim) * 2.6, -0.8, 0.8);
      const a = Math.abs(this.steer), want = this.steer > 0 ? this.steer * 82 * D : this.steer * 58 * D;
      const tgt = mix(auto, want, ss(0.05, 0.3, a)), old = this.psi;
      this.psi += clamp((tgt - this.psi) * 7, -4.2, 4.2) * dt; this.turn += ((this.psi - old) / dt - this.turn) * Math.min(1, dt * 9);
      this.frame();
      const c = Math.cos(this.psi), q = Math.sin(this.psi), dy = this.along[1] * c + this.up[1] * q;
      const goal = (9.6 + 4.8 * this.charge) * g.speed;
      this.V += (-G * dy * 0.62 + (goal - this.V) * (this.V > goal ? 0.55 : 1.1)) * dt; this.V = clamp(this.V, 4.5, 19);
      this.s += (this.V * c * this.along[0] - peel) * dt; this.p -= this.V * q / this.Lp * dt;
      if (this.p > 0.82) this.p -= (this.p - 0.82) * 4.5 * dt * C / this.Lp;          // 앞바다로 나가면 파도가 따라와 다시 태운다
      if (this.p > 1.35) this.p = 1.35;
      this.s = clamp(this.s, -40, 60);
      const inTube = this.s < -0.8 && this.p > 0.12 && params(this.H, this.s).u > 0.1; this.tube += ((inTube ? 1 : 0) - this.tube) * Math.min(1, dt * 3);
      if (inTube) this.stats.tube += dt;
      if (this.p < 0.03) {
        if (this.V * q > 3.2 && this.s > -1.5) this.launch(); else { this.p = 0.03; if (this.psi > 0) this.psi *= Math.exp(-9 * dt); }
      }
      if (this.s < -barrelLen(this.H) * 0.92 && this.grace < 0) this.wipe('foam');
    } else if (this.mode === 'air') {
      this.airT += dt; this.s += (this.vs - peel) * dt; this.y += this.vy * dt - G * dt * dt / 2; this.vy -= G * dt; this.n += this.vn * dt;
      if (Math.abs(input.x) < 0.2) this.armed = true;               // 뜬 뒤 다시 밀어야 회전
      const sp = this.armed && Math.abs(this.steer) > 0.25 ? this.steer * 7.2 : 0; this.spin += (sp - this.spin) * Math.min(1, dt * 6); this.yaw += this.spin * dt;
      this.pos = [this.s, this.y, this.n]; this.stats.best = Math.max(this.stats.best, this.y - this.y0);
      if (this.airT >= this.landT) {
        const off = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)), rot = Math.round(Math.abs(this.yaw) / (2 * Math.PI)) * 360;
        this.mode = 'face'; this.p = this.landP; this.V = clamp(this.vs + 1.5, 7, 14); this.psi = -0.55; this.turn = 0; this.frame();
        this.events.push({ type: 'land', hard: this.landT, rot });
        if (Math.abs(off) > 2.0 && this.grace < 0) this.wipe('spin');
      }
    } else { this.wipeT += dt; this.s += (3 - peel) * dt; if (this.wipeT > 1.7) this.reset(); }
  }
  launch() {
    const v = this.V * Math.sin(this.psi); this.mode = 'air'; this.airT = 0; this.yaw = 0; this.spin = 0; this.armed = false; this.tube = 0;
    this.vs = Math.max(this.V * Math.cos(this.psi), 7.5); this.vy = clamp(v * 0.62 + this.charge * 3.6, 3, 11); this.charge = 0;
    this.y = this.y0 = this.pos[1]; this.n = this.pos[2]; this.landP = 0.34;
    let T = 1; for (let i = 0; i < 4; i++) { face(this.H, this.s + (this.vs - this.peel) * T, this.landP, f1); T = (this.vy + Math.sqrt(this.vy ** 2 + 2 * G * Math.max(this.y - f1.y, 0))) / G; }
    this.landT = T; this.vn = (f1.n - this.n) / T; this.stats.air++; this.events.push({ type: 'launch' });
  }
  wipe(why) { this.mode = 'wipe'; this.wipeT = 0; this.stats.wipe++; this.stats.why = why; this.events.push({ type: 'wipe' }); }
}
