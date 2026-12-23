// 보드 물리 엔진. 파도와 함께 움직이는 좌표계에서 힘을 더해 1/120초 간격으로 적분한다.
//
//  힘 (단위 질량당, 파도 표면의 접평면에서 계산)
//   · 중력        : 경사를 따라 미끄러지는 성분. 표면을 누르는 성분은 하중 N 이 된다.
//   · 곡면 하중   : 오목한 바닥을 빠르게 지나면 v²κ 만큼 더 눌리고, 꼭대기를 넘으면 떠오른다. N < 0 이면 공중으로 뜬다.
//   · 물의 흐름   : 파도에서 보면 물은 앞면을 타고 위로 흐른다. 베르누이 식처럼 높이 올라갈수록 느려진다.
//   · 항력        : 물에 대한 상대 속도의 제곱 + 하중에 비례하는 활주 저항.
//   · 레일·핀     : 옆으로 미끄러지는 속도를 없애는 힘. 하중과 기울기로 정해지는 한계를 넘으면 테일이 미끄러진다.
//  보드가 도는 것은 이 레일 힘이 속도 방향을 바꾸기 때문이라, 빠를수록 크게 돌고 느릴수록 작게 돈다.
import { C, W, clamp, mix, ss, face, faceLen, params, barrelLen, bend, surfaceY } from './wave.js';
const G = 9.81, GA = 6.0, /* 공중에서만 쓰는 중력. 실제보다 약하게 해서 높이 오래 뜨고 기술을 넣을 시간을 준다 */ D = Math.PI / 180, H120 = 1 / 120;
const f0 = {}, f1 = {}, f2 = {}, f3 = {};
export const RIDE = { H: [3.1, 0.75, 0.3], tubeH: 4.3, cyc: 34, tube: [24, 27, 31, 33], home: 12, deep: -8, peel: 9, speed: 1 }; // 스팟 설정(spots.js)으로 바뀐다
// 보드 특성 (boards.js 가 바꾼다). grip 레일 한계, turn 회전 속도, drag 저항, pump 가속, pop 점프, hold 안정감
export const BOARD = { grip: 1, turn: 1, drag: 1, pump: 1, pop: 1, hold: 1 };
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// 접평면 위 점 (s, n) 에 해당하는 앞면 매개변수 p
function locate(H, s, n) {
  const e = params(H, s), b = n - bend(s);
  if (b >= e.nEnd) return 1 + (b - e.nEnd) / faceLen(H, s);
  let lo = 0.12, hi = 1;
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; face(H, s, m, f3); (f3.n - bend(s) < b) ? lo = m : hi = m; }
  return (lo + hi) / 2;
}

// 높이 y0~y1 에서 물벽이 해변 쪽으로 가장 튀어나온 자리. 뜬 몸은 이보다 앞에 있어야 물에 묻히지 않는다
export function front(H, s, y0, y1) { let m = -1e9; for (let i = 0; i <= 16; i++) { face(H, s, i * 0.03, f3); if (f3.y >= y0 && f3.y <= y1 && f3.n > m) m = f3.n; } return m; }

export class Ride {
  constructor() {
    this.time = 0; this.curlX = 0; this.H = 3; this.assist = 1; this.band = 0.55; this.events = []; this.close = 0;
    this.stats = { air: 0, wipe: 0, tube: 0, best: 0, why: '' }; this.reset(false);
  }
  reset(take = true) {
    this.over = false; this.ebb = 0;
    Object.assign(this, { mode: take ? 'take' : 'face', s: take ? 15 : 13, p: take ? 0.05 : 0.4, psi: -0.3, om: 0, va: take ? 4 : 10, vu: 0, V: take ? 4 : 10, turn: 0, steer: 0, charge: 0, fLat: 0, snapT: 0, tired: false,
      vs: 0, vy: 0, vn: 0, y: 0, y0: 0, n: 0, yaw: 0, spin: 0, airT: 0, wipeT: 0, takeT: 0, tube: 0, grace: 2.5, N: G, aLat: 0, aFor: 0, slip: 0, wob: 0, press: 0, pumpT: 0, grab: 0, grabbed: 0, lazy: 0, sink: 0, jy: 0, jn: 0, height: 0, inTube: false, impact: 0 });
    this.frame();
  }
  // 현재 위치의 표면 좌표축: along(진행), up(파도 위쪽), nrm(수면 바깥) — 모두 (s, y, n)
  frame() {
    const e = 0.02, H = this.H; face(H, this.s, this.p, f0); face(H, this.s + 0.1, this.p, f1); face(H, this.s, this.p + e, f2); face(H, this.s, Math.max(this.p - 0.04, 0), f3);
    this.Lp = Math.max(Math.hypot(f2.n - f0.n, f2.y - f0.y) / e, 0.5);
    let uy = -(f2.y - f0.y), un = -(f2.n - f0.n), ul = Math.hypot(uy, un) || 1; uy /= ul; un /= ul;
    const ty = (f1.y - f0.y) / 0.1, tn = (f1.n - f0.n) / 0.1, d = ty * uy + tn * un, ay = ty - d * uy, an = tn - d * un, al = Math.hypot(1, ay, an);
    this.tu = d; this.tl = al; this.up = [0, uy, un]; this.along = [1 / al, ay / al, an / al];
    const A = this.along; this.nrm = [A[1] * un - A[2] * uy, -A[0] * un, A[0] * uy]; // along × up
    // 위쪽으로 갈 때의 표면 휘어짐 (오목 +)
    const vy = f3.y - f0.y, vn = f3.n - f0.n, vl = Math.hypot(vy, vn); this.kap = vl > 1e-3 ? clamp(((vy / vl - uy) * this.nrm[1] + (vn / vl - un) * this.nrm[2]) / vl * 2, -1.2, 1.2) : 0;
    this.pos = [this.s, f0.y + this.jy, f0.n + this.jn]; // jy, jn: 착지한 자리와 수면 자리의 차이를 짧은 시간에 걸쳐 메운다
  }
  update(dt, input) { const n = Math.max(1, Math.ceil(dt / H120 - 1e-6)); for (let i = 0; i < n; i++) this.tick(dt / n, input); }
  tick(dt, input) {
    this.time += dt; { const e = Math.exp(-dt * 9); this.jy *= e; this.jn *= e; } const T = this.time, g = RIDE, [t0, t1, t2, t3] = g.tube;
    // 파도 크기와 깨지는 속도는 천천히 변한다. 일정한 간격으로 배럴 구간이 온다.
    const sz = this.sz = clamp(this.size ?? 1, (this.sz ?? this.size ?? 1) - 0.12 * dt, (this.sz ?? this.size ?? 1) + 0.12 * dt); /* 타는 중에 크기를 바꾸면 서서히 자란다 */ this.H = sz * (g.H[0] + g.H[1] * Math.sin(T * 0.13) + g.H[2] * Math.sin(T * 0.31 + 1));
    this.letK = clamp((this.letK || 0) + (this.letGo ? 0.7 : -2) * dt, 0, 1); /* 대회 파도가 끝날 때 배럴 밖으로 내보낸다 */ const cyc = T % g.cyc, call = ss(t0, t1, cyc) * (1 - ss(t2, t3, cyc)), home = mix(g.home, g.deep + 3.2 * Math.sin(T * 1.9) + 1.6 * Math.sin(T * 3.1 + 1), call * (1 - this.letK)) + 6 * this.letK; /* 배럴은 숨 쉬듯 넓어졌다 좁아진다 */ this.cyc = cyc; this.call = call;
    this.H += (g.tubeH * sz - this.H) * 0.8 * ss(t0 - 3, t1 - 1, cyc) * (1 - ss(t2, t3 + 1, cyc));
    const lead = this.mode === 'face' || this.mode === 'air' ? this.s - home : this.mode === 'wipe' ? clamp((this.s + 18) * 1.7, 0, 15) : (this.s - 12) * 1.5; // 넘어지면 부서지는 파도가 따라와 덮친다
    if (this.ebb > 0) { this.H *= 1 - 0.62 * ss(0, 1, this.ebb); if (this.ebb >= 1 && !this.over && this.mode === 'face') { this.over = true; this.events.push({ type: 'kick', end: true }); } } // 파도가 깊은 물에서 힘을 잃고 낮아지며 끝난다
    // 배럴 안에서 손을 놓고 있으면 거품이 밀려와 안으로 빨려든다. 가속하거나 방향을 잡으면 버틴다. 배럴이 닫힐 때는 빠져나와야 한다
    { const busy = this.press > 0.25 || Math.abs(this.steer) > 0.2; this.lazy = this.inTube && !this.safe ? clamp(this.lazy + (call < 0.35 && this.s < -3 ? (this.letGo ? -3 : this.press > 0.25 ? 0.2 : busy ? mix(0.9, -1.2, ss(0.60, 0.85, this.assist)) : 1.3) : !busy ? 1 : mix(Math.abs(this.psi) > 0.85 || this.p < 0.2 || this.p > 0.92 ? 1.1 : Math.abs(this.psi) < 0.6 ? -3.2 : 0.5, -3.2, ss(0.60, 0.85, this.assist))) * dt, 0, 6) : 0; } const sink = this.sink = ss(1.8, 3.6, this.lazy);
    const kind = this.assist * this.assist * (1 - sink), lag = this.mode === 'face' && !this.close ? Math.min(0, this.s + barrelLen(this.H) * mix(0.64, 0.36, kind)) * mix(0.2, 1.5, kind) : 0; // 거품에 잡히기 전에 파도가 조금 기다려 준다(도움이 클수록 많이)
    this.peel = clamp(g.peel * Math.sqrt(sz) + lead * this.band * (1 - this.close) + this.close * 9 + lag + sink * (4.5 + 5 * (1 - this.assist)), mix(3, 0.5, kind), 18 + this.close * 2); this.curlX += this.peel * dt;
    this.steer += (clamp(input.x, -1, 1) - this.steer) * Math.min(1, dt * 12);
    this.press += ((input.boost ? 1 : 0) - this.press) * Math.min(1, dt * 9);
    this.charge = clamp(this.charge + (input.boost ? dt * 1.7 : -dt * 1.4), 0, 1); this.grace -= dt; this.impact *= Math.exp(-dt * 3.2);
    this[this.mode](dt, input);
    if (!(Math.abs(this.s) < 200 && Number.isFinite(this.V + this.p + this.pos[1]))) this.reset(false); // 만일의 계산 이상
  }

  // ── 파도 위 ──
  face(dt, input) {
    this.frame(); const B = BOARD, A = this.along, U = this.up, H = this.H, y01 = clamp(this.pos[1] / H, 0, 1), q0 = params(H, this.s);
    const k = q0.k, flow = C * Math.sqrt(Math.max(0.04, 1 - 0.93 * y01)), gu = -G * U[1], ga = -G * A[1];
    const wr = this.vu - flow, N = G * this.nrm[1] + this.kap * (this.vu * this.vu + wr * wr) * 0.5; // 보드의 원심력과 휘어 오르는 물의 압력
    this.N += (N - this.N) * Math.min(1, dt * 30); const load = clamp(this.N, 0, 38);
    const ra = this.va, ru = this.vu - flow, r = Math.hypot(ra, ru), kL = 17, grip = B.grip * (7 + 1.25 * load) * mix(1, 0.72, y01);

    // 조종: 엄지로 정한 방향이 되도록 레일을 세운다. 손을 떼면 알맞은 높이를 스스로 찾는다.
    const deep = 1 - ss(-1, 4, this.s), trim = mix(mix(0.46 + 0.12 * Math.sin(T8(this.time)), 0.60, q0.near * 0.8), 0.68 + 0.07 * Math.sin(this.time * 1.7) - 0.12 * this.press, deep), hold = vu => Math.atan2(vu - flow, Math.max(ra, 2.5)) + clamp(-gu / (kL * Math.max(r, 3)), 0, 0.9);
    // 오를 힘이 떨어지면 스스로 내려와 속도를 다시 얻는다
    if (this.steer > 0.2 && this.vu < 0.8 && this.V < 8.6 * g_speed() && this.p < 0.75) this.tired = true; else if (this.V > 10.2 * g_speed() || this.steer < 0.1 || this.p > 0.9) this.tired = false;
    const x = this.tired ? -0.35 : this.steer, a = Math.abs(x), auto = hold(clamp((this.p - trim) * this.Lp * 1.5, -4.5, 4.5)), base = hold(0);
    const sn = this.s + (this.va - this.peel) * 0.55, back = ss(5, 13, sn) * (1 - deep), dn = mix(58, 160, back * ss(0.75, 0.98, a)), low = Math.max(ss(0.72, 0.98, this.p), this.va < 0 ? 1 - ss(1, 6, sn) : 0), wantPsi = x > 0 ? base + (1.45 - base) * Math.pow(x, 0.9) : mix(base + x * dn * D, hold(clamp((this.p - 0.9) * this.Lp * 1.5, -3, 4)), low);
    const beta = Math.atan2(ru, ra); let tgt = mix(auto, wantPsi, ss(0.05, 0.3, a));
    if (this.snapT > 0) { this.snapT -= dt; tgt = -1.05; } // 립을 치고 되돌아 내려온다
    tgt = this.psi + clamp(tgt - this.psi, beta - 0.62 - this.psi, beta + 0.95 - this.psi); const wmax = B.turn * Math.min(4.9, 6 + 34 / Math.max(this.V, 5)) * mix(0.42, 1, ss(0.05, 0.5, a));
    const wgoal = clamp((tgt - this.psi) * 6.5, -wmax, wmax); this.om += (wgoal - this.om) * Math.min(1, dt * 11); this.psi += this.om * dt;
    if (this.psi > 1.75) { this.psi = 1.75; this.om = Math.min(this.om, 0); }

    const c = Math.cos(this.psi), q = Math.sin(this.psi), rf = ra * c + ru * q, rl = -ra * q + ru * c;
    // 앞뒤 힘: 활주 저항 + 펌핑
    const steepK = 0.45 + 0.55 * k, pump = B.pump * (this.press * 3.7 * steepK + 0.75 * steepK), top = (14.2 + 2.5 * this.press) * g_speed();
    let af = -B.drag * (0.0105 * rf * Math.abs(rf) + 0.055 * load * Math.sign(rf)) + pump * clamp((top - this.V) / 3, 0, 1);
    if (this.V < 7.5 * g_speed() && Math.abs(this.psi) < 1.8) af += (7.5 * g_speed() - this.V) * 1.8 * mix(0.35, 1, this.assist);
    // 옆 힘: 한계를 넘으면 미끄러진다
    let al = -rl * kL; this.slip = clamp(Math.abs(al) / grip - 1, 0, 1.5); al = clamp(al, -grip * (1 - 0.18 * Math.min(this.slip, 1)), grip * (1 - 0.18 * Math.min(this.slip, 1)));
    const aa = af * c - al * q + ga, au = af * q + al * c + gu;
    this.va += aa * dt; this.vu += au * dt;
    if (this.nrm[1] < -0.05 && this.p < 0.5) { this.snapT = Math.max(this.snapT, 0.2); { const u0 = this.vu; this.vu -= (10 + 60 * -this.nrm[1]) * dt; if (u0 > 0) this.va = (this.va < 0 ? -1 : 1) * Math.sqrt(this.va * this.va + 0.8 * Math.max(0, u0 * u0 - Math.max(this.vu, 0) ** 2)); } this.p += Math.min(-this.nrm[1], 0.6) * 1.6 * dt; } // 천장처럼 뒤집힌 벽에는 붙어 있을 수 없다
    if (this.inTube && this.p < 0.5) { this.vu -= 26 * (0.5 - this.p) / 0.5 * dt; } // 배럴 안에서는 벽 위쪽에 매달리지 않고 가운데 높이로 내려온다
    this.V = Math.hypot(this.va, this.vu);
    if (this.V > 20) { const m = 20 / this.V; this.va *= m; this.vu *= m; this.V = 20; }
    this.aLat += (this.V * this.om * 0.5 + (al - (-gu) * c) * 0.5 - this.aLat) * Math.min(1, dt * 14); this.aFor += (af - this.aFor) * Math.min(1, dt * 12); this.fLat += (al - this.fLat) * Math.min(1, dt * 16);
    this.turn += (this.om - this.turn) * Math.min(1, dt * 14); this.pumpT += dt * (0.6 + 1.1 * this.press);

    // 이동. along 으로 가면서 생기는 위아래 어긋남은 p 로 되돌린다
    const ds = this.va * dt / this.tl; this.s += ds - this.peel * dt; this.p += (ds * this.tu - this.vu * dt) / this.Lp;
    if (this.p > 1.0) { this.vu += (flow * 0.55 - this.vu) * Math.min(1, dt * 1.6 * (this.p - 0.9)); if (this.p > 1.9) { this.p = 1.9; this.vu = Math.max(this.vu, 1.5); } } // 앞바다: 뒤따라온 파도가 다시 태운다
    if (this.s > 60) this.s = 60;

    // 배럴
    const uL = params(H, this.s).u, cov = this.pos[2] - bend(this.s) < W.thr * H * uL + 0.12 * H; /* 립이 정말로 머리 위를 덮을 때만 배럴이다 */ this.bare = cov ? 0 : (this.bare || 0) + dt; const inT = this.s < -0.8 && this.p > 0.12 && uL > 0.1 && (cov || (this.inTube && this.bare < 0.4)); this.inTube = inT; this.tube += ((inT ? 1 : 0) - this.tube) * Math.min(1, dt * 3); if (inT) this.stats.tube += dt;
    // 균형: 미끄러짐, 충격, 거품이 흔들고 시간이 지나면 되돌아온다
    const foam = ss(-barrelLen(H) * 0.62, -barrelLen(H) * 0.9, this.s); this.wob += (this.slip * 0.5 + foam * 1.1 - this.wob * 1.5) * dt / B.hold; this.wob = clamp(this.wob, 0, 1);

    // 립
    const over = this.nrm[1] < 0.06 && this.p < 0.4; // 앞으로 꺾여 넘어가는 립은 벽이 곧추서는 곳까지만 오를 수 있다
    if (this.p < 0.03 || (over && this.vu > 1.2 && !(this.snapT > 0))) {
      const vUp = this.vu; if (vUp > 2.4 && front(H, this.s, this.pos[1], 99) - this.pos[2] < 0.42 * H && (input.boost || this.charge > 0.25 || params(H, this.s).k < 0.3)) { this.launch(input); return; }
      if (vUp > 1.2 && !(this.snapT > 0)) { this.snapT = 0.5; this.events.push({ type: 'lip', v: vUp, s: this.s }); }
      this.p = Math.max(this.p, 0.03); if (this.vu > 0) { const e0 = this.va * this.va + 0.985 * this.vu * this.vu; this.vu *= over ? 0.45 : Math.exp(-14 * dt); this.va = (this.va < 0 ? -1 : 1) * Math.sqrt(Math.max(this.va * this.va, e0 - this.vu * this.vu)); } /* 꼭대기에 막히면 멈춰 서지 않고 립을 따라 옆으로 미끄러진다 */ this.lipT = (this.lipT || 0) + dt;
    } else this.lipT = 0;
    if (this.s < -barrelLen(H) * 0.92 && this.grace < 0) this.fall('foam');
    else if (this.wob >= 1 && this.assist < 0.5 && this.grace < 0) this.fall('slip');
  }

  // ── 공중 ──
  launch(input) {
    const A = this.along, U = this.up, N = this.nrm, pop = (1.1 + 3.1 * this.charge) * BOARD.pop, k = params(this.H, this.s).k;
    this.mode = 'air'; this.jy = this.jn = 0; this.airT = 0; this.yaw = 0; this.spin = 0; this.armed = false; this.tube = 0; this.inTube = false; this.grab = 0; this.grabbed = 0; this.free = false; this.airN = (this.airN || 0) + 1; this.kick = k < 0.30 && !input.boost;
    this.vs = Math.max(this.va * A[0], 6.8); const up = Math.max(this.va * A[1] + this.vu * U[1] + pop, 2.6); this.ga = this.kick ? G : GA; this.vy = this.kick ? Math.min(up, 6.5) : up < 5.4 ? up : 5.4 + 1.6 * ss(5, 14, up); // 빠르게 치고 오를수록 높이 뜬다(약 2.4~4m)
    this.vn = this.va * A[2] + this.vu * U[2] + N[2] * pop * 0.4;
    this.y = this.y0 = this.pos[1]; this.n = this.pos[2]; this.height = 0; this.psi0 = this.psi; this.charge = 0; this.lp = mix(0.36, 0.5, ss(0.25, 1, front(this.H, this.s, this.y, 99) - this.n)); this.plan(); this.stats.air++; this.events.push({ type: 'launch', v: this.vy, kick: this.kick });
  }
  // 앞으로의 착지점을 예측해, 바람과 몸짓으로 낼 수 있는 만큼만 옆으로 밀어 준다
  plan() { let T = this.landT || 1; const lp = this.lp || 0.36, g = this.ga || GA; for (let i = 0; i < 4; i++) { face(this.H, clamp(this.s + (this.vs - this.peel) * T, -20, 60), lp, f1); T = clamp((this.vy + Math.sqrt(Math.max(this.vy * this.vy + 2 * g * (this.y - f1.y), 0))) / g, 0.05, 4); } this.landT = T + (this.mode === 'air' ? this.airT : 0); this.tn = f1.n; this.left = T;
    { const s = f1.s, y = f1.y, n = f1.n; face(this.H, s, lp + 0.03, f2); const a = y - f2.y, b = n - f2.n, l = Math.hypot(a, b) || 1; this.lup = [0, a / l, b / l]; this.lnrm = [0, -b / l, a / l]; } } // 내릴 자리의 기울기: 착지 전에 보드를 여기에 맞춘다
  air(dt, input) {
    if (this.kick && this.over) { this.y = Math.max(this.y, surfaceY(this.H, this.s, this.n) + 0.1); this.vy = 0; this.pos = [this.s, this.y, this.n]; return; } // 파도를 넘어간 뒤에는 물에 떠서 기다린다
    this.airT += dt; this.plan(); const T = Math.max(this.left, 0.12), need = this.kick ? (-4.5 - this.vn) * 3 : 2 * (this.tn - this.n - this.vn * T) / (T * T); this.vn += clamp(need, -26, 26) * dt;
    if (!this.kick) { const gap = front(this.H, this.s, this.y - (this.vy > 0 ? 0.1 : 2.2), this.y + (this.vy > 0 ? 1.7 : 0.9)) + (this.vy > 0 ? 0.35 : 0.2) - this.n; if (gap > 0) this.vn += clamp(gap * 200 - this.vn * 24, 0, 170) * dt; } // 앞으로 휘어 넘어가는 물벽을 피해 바깥으로 돌아 오른다
    if (!this.kick) { const lag = 1.6 - (this.s + (this.vs - this.peel) * T); if (lag > 0) this.vs += Math.min(lag / T * 5, 30) * dt; } // 립 뒤로 떨어지지 않게 앞으로 뻗는다
    this.vs += -0.010 * this.vs * Math.abs(this.vs) * dt * 0.3; this.vy -= (this.ga + 0.006 * this.vy * Math.abs(this.vy)) * dt;
    this.s += (this.vs - this.peel) * dt; this.y += this.vy * dt; this.n += this.vn * dt; this.height = Math.max(this.height, this.y - this.y0); this.stats.best = Math.max(this.stats.best, this.height);
    if (Math.abs(input.x) < 0.2) this.armed = true; // 뜬 뒤 다시 밀어야 회전
    if (!input.boost) this.free = true; this.grab += ((input.boost && this.free && this.airT > 0.12 && this.left > 0.16 ? 1 : 0) - this.grab) * Math.min(1, dt * 12);
    // 회전: 몸을 말면(잡기) 관성이 작아져 빨라진다. 착지 직전에는 보드를 진행 방향으로 맞춰 준다
    const go = this.armed && Math.abs(this.steer) > 0.25, near = Math.round(this.yaw / Math.PI) * Math.PI, sp = go ? this.steer * (6.2 + 1.8 * this.grab) : clamp((near - this.yaw) * 7, -6.5, 6.5) * mix(0.4, 1, this.assist);
    this.spin += (sp - this.spin) * Math.min(1, dt * (go ? 9 : 15)); this.yaw += this.spin * dt; this.V = Math.hypot(this.vs, this.vy); this.turn += (0 - this.turn) * Math.min(1, dt * 5); this.aLat *= Math.exp(-dt * 5); this.fLat *= Math.exp(-dt * 6); this.N += (0 - this.N) * Math.min(1, dt * 12);
    this.pos = [this.s, this.y, this.n];
    if (this.kick) { if (this.airT > 1.25 || (this.vy < 0 && this.y < surfaceY(this.H, this.s, this.n))) { if (!this.over) { this.over = true; this.events.push({ type: 'kick' }); if (!this.hold) this.reset(); } } return; } // 파도를 넘어 빠져나간다
    if (this.vy < 0 && this.airT > 0.18) { const b = this.n - bend(this.s); let pr = locate(this.H, this.s, Math.max(this.n, bend(this.s) + 0.02)); face(this.H, this.s, pr, f2); let hit = this.y <= f2.y + 0.02;
      if (b < 0.1 && (hit || this.y < this.H * 0.8)) { // 벽이 안으로 파인 곳: 벽면에서 가장 가까운 자리에 내린다
        let best = 1e9; for (let i = 0; i <= 30; i++) { const q = 0.1 + i * 0.03; face(this.H, this.s, q, f2); const d = Math.hypot(f2.y - this.y, f2.n - this.n); if (d < best) { best = d; pr = q; } } hit = true; }
      if (hit) this.land(pr); }
  }
  land(p) {
    const y0 = this.y, n0 = this.n; this.mode = 'face'; this.p = clamp(p, 0.1, 1.6); this.jy = this.jn = 0; this.frame(); this.jy = y0 - this.pos[1]; this.jn = n0 - this.pos[2]; this.pos[1] = y0; this.pos[2] = n0; const v = [this.vs, this.vy, this.vn], dot = a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2], hit = -dot(this.nrm);
    const off = wrap(this.yaw), turns = Math.round(Math.abs(this.yaw) / Math.PI) * 180, fakie = Math.abs(off) > Math.PI / 2, err = fakie ? Math.PI - Math.abs(off) : Math.abs(off);
    this.va = clamp(dot(this.along) + 1.2, 6.5, 15); this.vu = clamp(dot(this.up), -6, 2); this.V = Math.hypot(this.va, this.vu); this.impact = clamp(hit / 7, 0.15, 1.3); this.N = G + hit * 4;
    const dir = Math.atan2(this.vu - 2, this.va); this.psi = dir + (fakie ? -Math.sign(off || 1) * 0.9 : clamp(off, -0.7, 0.7)); this.om = 0; this.turn = 0; this.wob = clamp(err * 0.55 + Math.max(0, hit - 6) * 0.07, 0, 0.95) * mix(1, 0.7, this.assist);
    const bad = err > mix(0.75, 1.15, this.assist) || (hit > 9.5 && this.assist < 0.5); this.events.push({ type: 'land', hard: this.impact, rot: turns, height: this.height, air: this.airT, grab: this.grabbed || 0, fakie, clean: err < 0.35, bad }); this.grabbed = this.grab = 0;
    if (bad && this.grace < 0) this.fall('spin');
  }

  // ── 패들링에서 일어서기 ──
  take(dt) {
    const t = this.takeT += dt, up = ss(1.05, 1.75, t); this.va += (mix(5.5, 10.5, up) - this.va) * Math.min(1, dt * 2.5); this.s += (13.5 - this.s) * Math.min(1, dt * 1.2);
    this.p += (mix(0.055, 0.26, ss(0.9, 1.9, t)) - this.p) * Math.min(1, dt * 4); this.psi += (mix(-0.9, -0.75, up) - this.psi) * Math.min(1, dt * 4); this.V = this.va; this.om = this.turn = 0; this.frame();
    this.N = G * 0.9; this.vu = -1.2 * up;
    { const k = Math.floor((t * 7.5 - 0.34) / Math.PI); if (t < 0.88 && k !== Math.floor(((t - dt) * 7.5 - 0.34) / Math.PI)) { const c = Math.cos(this.psi), q = Math.sin(this.psi), F = this.along.map((v, i) => v * c + this.up[i] * q), N = this.nrm, S = [F[1] * N[2] - F[2] * N[1], F[2] * N[0] - F[0] * N[2], F[0] * N[1] - F[1] * N[0]], m = k % 2 ? -0.4 : 0.4; this.events.push({ type: 'paddle', at: this.pos.map((v, i) => v + F[i] * 0.72 + S[i] * m) }); } } // 손이 물에 들어가는 순간
    if (t > 1.9) { this.mode = 'face'; this.grace = 2; this.vu = -2.5; this.events.push({ type: 'up' }); }
  }
  // ── 넘어짐 ──
  wipe(dt) { this.wipeT += dt; this.s += (2.5 - this.peel) * dt * 0.55; this.V *= Math.exp(-dt * 2); if (this.wipeT > this.wipeLen) { this.over = true; if (!this.hold) this.reset(); } }
  fall(why) {
    if (this.mode === 'wipe') return; const A = this.along, U = this.up; this.v3 = this.mode === 'air' ? [this.vs, this.vy, this.vn] : [this.va * A[0] + this.vu * U[0], this.va * A[1] + this.vu * U[1], this.va * A[2] + this.vu * U[2]];
    this.mode = 'wipe'; this.wipeT = 0; this.wipeLen = 2.7; this.over = false; this.inTube = false; this.stats.wipe++; this.stats.why = why; this.events.push({ type: 'wipe', why });
  }
  get kmh() { const A = this.along, U = this.up; return this.mode === 'air' ? Math.hypot(this.vs, C) * 3.6 : Math.hypot(this.va * A[0], C + this.va * A[2] + this.vu * U[2], this.va * A[1] + this.vu * U[1]) * 3.6; }
}
const T8 = t => t * 0.8, g_speed = () => RIDE.speed;
