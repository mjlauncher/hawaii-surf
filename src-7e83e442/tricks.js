// 기술 판정과 채점. 실제 대회처럼 파도 하나를 0~10점으로 매긴다.
// 기준: 난도와 위험(립·배럴 가까이), 다양성(같은 기술은 점점 낮게), 연결(콤보), 속도·힘·흐름
import { clamp, ss, mix } from './wave.js';
const AIR = { 0: '에어', 180: '에어 리버스', 360: '에어 360', 540: '에어 540', 720: '에어 720', 900: '에어 900' };
export const bandOf = s => s >= 8 ? '최고' : s >= 6 ? '훌륭함' : s >= 4 ? '좋음' : s >= 2 ? '무난함' : '아쉬움';
export class Judge {
  constructor() { this.wave(); }
  wave() { this.base = 0; this.top = []; this.count = {}; this.chain = 0; this.chainT = 0; this.list = []; this.best = null; this.t = 0; this.tubeT = 0; this.tubeQ = 0; this.upPsi = 0; this.upAt = -9; this.cut = null; this.deepAt = -9; this.turnPeak = 0; this.turnAt = -9; this.floatT = 0; this.lipAt = -9; this.lipV = 0; this.last = 0; this.vmax = 0; this.lo = 0; this.hi = 1; this.minor = 0; this.jit = 0; this.sgn = 0; this.act = 0; this.bt = 0; this.btAt = -9; this.dn = 0; this.lastKey = ''; }
  get raw() { return this.base + this.top.reduce((a, b) => a + b, 0); } // 가장 좋은 기술 여섯 개만 합산한다. 오래 탄다고 점수가 쌓이지는 않는다
  get score() { return Math.min(10, 10 * (1 - Math.exp(-Math.pow(Math.max(this.raw, 0) / 15, 1.5)))); }
  give(r, key, name, pts, extra = {}) {
    const n = this.count[key] = (this.count[key] || 0) + 1, vary = Math.pow(key.startsWith('air') ? 0.42 : 0.58, n - 1) * (extra.size ?? 1) * mix(1, 0.25, ss(0.65, 1.3, this.jit)) * (key === 'top' || key === 'cut' ? Math.pow(0.86, this.minor++) : 1), turnK = /^(top|cut|lip|slide|round|float)$/.test(key), fast = turnK ? mix(0.3, 1.2, ss(3.2, 9.5, r.V)) : clamp(0.8 + (r.V - 7) * 0.04, 0.75, 1.15); // 멈춰 서듯 끝난 턴은 거의 쳐주지 않는다. 속도를 살려 빠져나와야 점수가 된다
     this.chain = this.chainT > 0 ? this.chain + (key === this.lastKey ? 0 : 1) : 1; this.lastKey = key; this.chainT = 4.5; // 똑같은 기술만 되풀이하면 연속으로 치지 않는다
    const turn = this.t - this.turnAt < 2.5 ? 1 + 0.15 * clamp((this.turnPeak - 12) / 14, 0, 1) : 1, combo = 1 + 0.08 * Math.min(this.chain - 1, 4), p = pts * vary * fast * turn * combo, was = this.score; this.top.push(p); this.top.sort((a, b) => b - a); this.top.length = Math.min(this.top.length, 6); this.turnPeak = 0;
    const e = { key, name, pts: p, gain: this.score - was, time: r.time, chain: this.chain, big: pts > 2.2, ...extra }; this.list.push(e); if (!this.best || p > this.best.pts) this.best = e; return e;
  }
  // 바텀 턴의 질(0~1). 아래까지 내려가 속도를 살려 힘 있게 돌아 올라온 만큼, 뒤따르는 큰 기술을 높게 친다
  get turnIn() { return this.t - this.btAt < 2.6 ? this.bt : 0; }
  // 이번 갱신에서 성공한 기술들을 돌려준다
  update(dt, r, events) {
    const out = [], psi = r.psi, near = clamp(1 - (r.s - 1) / 12, 0, 1); this.t += dt; if (this.chainT > 0) { this.chainT -= dt; if (this.chainT <= 0) this.chain = 0; }
    if (r.mode === 'face') {
      this.vmax = Math.max(this.vmax, r.V); this.lo = Math.max(this.lo - dt * 0.12, r.p); this.hi = Math.min(this.hi + dt * 0.12, r.p); this.act += ((Math.abs(r.steer) > 0.15 || r.press > 0.2 ? 1 : 0) - this.act) * Math.min(1, dt * 0.35);
      const sg = r.steer > 0.3 ? 1 : r.steer < -0.3 ? -1 : 0; if (sg && sg !== this.sgn) { if (this.sgn) this.jit += 0.4; this.sgn = sg; } this.jit *= Math.exp(-dt * 0.4); // 좌우로 마구 흔드는 정도(초당 방향 바꿈 수)
      const size = 0.18 + 0.82 * ss(0.30, 0.74, this.lo - this.hi); // 파도를 위아래로 넓게 쓴 턴일수록 높게 친다
      this.base += dt * 0.006 * clamp(r.V / 10, 0, 1.5) * (0.5 + near);
      if (r.p > 0.5 && r.fLat > 11) { this.turnPeak = Math.max(this.turnPeak, r.fLat); this.turnAt = this.t; }
      if (psi < -0.15 && r.p > 0.3) this.dn = this.t; if (r.p > 0.52 && psi > 0.15 && this.t - this.dn < 1.6) { const q = ss(0.52, 0.86, this.lo) * ss(5.5, 10, r.V) * ss(5, 13, r.fLat); if (this.t - this.btAt > 1.2) this.bt = 0; if (q > this.bt) { this.bt = q; } if (this.bt > 0.1) this.btAt = this.t; }
      const out_ = !r.inTube && r.s > -1.2; if (!out_) { this.cut = null; this.upPsi = 0; this.upAt = this.deepAt = -9; } // 배럴 안에서 몸을 흔드는 것은 턴이 아니다
      if (out_ && psi > 0.35 && r.p < 0.62) { this.upPsi = Math.max(this.t - this.upAt < 1 ? this.upPsi : 0, psi); this.upAt = this.t; }
      // 립을 쳤는가, 그냥 위에서 돌았는가
      if (psi < -0.45 && this.t - this.upAt < 0.95 && this.upPsi > 0) {
        const hit = this.t - this.lipAt < 1.1, sl = r.slip > 0.35; this.upPsi = 0; this.upAt = -9;
        if (hit && this.lipV > 1.9) out.push(this.give(r, sl ? 'slide' : 'lip', sl ? '테일 슬라이드' : '오프더립', 1.15 + 0.16 * Math.min(this.lipV, 8) + 0.8 * near, { size: Math.max(size, 0.5) * mix(0.35, 1, this.turnIn) })); else if (r.p < 0.4) out.push(this.give(r, 'top', '톱 턴', 0.75 + 0.4 * near, { size: size * mix(1, 0.4, ss(0.12, 0.34, this.hi)) * mix(0.35, 1, this.turnIn) })); this.lipV = 0;
        // 라운드하우스: 깊은 컷백으로 되돌아온 뒤 끊지 않고 꼭대기를 쳐서 다시 진행 방향으로 나온다
        if (this.t - this.deepAt < 2.6 && (hit || r.p < 0.4)) { this.deepAt = -9; out.push(this.give(r, 'round', '라운드하우스 컷백', 1.5 + 0.5 * near, { size: Math.max(size, 0.6) * mix(0.5, 1, this.turnIn) })); }
      }
      // 컷백: 파도의 힘이 있는 쪽으로 되돌아온다
      if (out_ && psi < -1.5) { this.cut = this.cut || { s0: r.s, s1: r.s, m: 0 }; this.cut.s1 = Math.min(this.cut.s1, r.s); this.cut.m = Math.min(this.cut.m, psi); }
      else if (this.cut && psi > -1.0) { const c = this.cut, d = c.s0 - c.s1; if (d > 2.6) { if (d > 3.2 && c.m < -1.7) this.deepAt = this.t; out.push(this.give(r, 'cut', '컷백', 1.0 + Math.min(d, 9) * 0.08, { size })); } this.cut = null; this.upAt = -9; }
      // 플로터
      if (r.p < 0.055 && r.s < 7 && !(r.snapT > 0) && !r.inTube) this.floatT += dt; else { if (this.floatT > 0.7) out.push(this.give(r, 'float', '플로터', 0.8 + Math.min(this.floatT, 2.5) * 0.5)); this.floatT = 0; }
      // 배럴
      if (r.inTube) { this.tubeT += dt * (1 - (r.sink || 0)); this.tubeQ += dt * (1 - ss(0.45, 0.95, Math.abs(psi))); } else if (this.tubeT > 0) { this.outT = (this.outT || 0) + dt; if (this.outT > 0.25) { if (this.tubeT > 0.8) out.push(this.give(r, 'tube', '배럴 ' + this.tubeT.toFixed(1) + '초', 0.4 + 6 * (1 - Math.exp(-this.tubeT / 4.5)), { size: (0.5 + 0.5 * ss(0.05, 0.45, this.act)) * mix(0.35, 1, ss(0.45, 0.85, this.tubeQ / this.tubeT)), tube: this.tubeT, big: this.tubeT > 2 })); this.tubeT = this.tubeQ = 0; } } if (r.inTube) this.outT = 0;
    }
    for (const e of events) {
      if (e.type === 'lip') { this.lipAt = this.t; this.lipV = e.v; }
      if (e.type === 'launch') { this.airIn = mix(0.25, 1, this.turnIn); this.upAt = -9; this.cut = null; }
      if (e.type === 'land' && !e.bad) { const rot = Math.min(e.rot, 900); if (e.height > 0.25 || rot) out.push(this.give(r, 'air' + rot + (e.grab ? 'g' : ''), (e.grab ? (e.grab === 2 ? '뮤트 ' : '인디 ') : '') + (AIR[rot] || AIR[900]), 0.45 + 0.58 * e.height + rot / 180 * 0.88 + (e.grab ? 0.6 : 0) + (e.clean ? 0.3 : 0), { size: this.airIn ?? 1, height: e.height, rot, air: e.air, big: e.height > 3.2 || rot >= 360 })); this.upAt = -9; }
      if (e.type === 'wipe' && this.tubeT > 0) { this.base += 0.35 * this.tubeT; this.tubeT = this.tubeQ = 0; }
    }
    return out;
  }
}
