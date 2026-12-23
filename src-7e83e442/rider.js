// 물리 값(ride)을 받아 보드와 서퍼를 움직인다
import * as THREE from '../vendor/three.module.js';
import { clamp, mix, ss, face, bend } from './wave.js';
import { createRagdoll } from './ragdoll.js';
const v3 = a => new THREE.Vector3(a[0], a[1], -a[2]);
// 점 w 가 파도 앞면에서 얼마나 떨어져 있는지(물속이면 음수)와 물에서 벗어나는 방향 (dy, dz)
const f0 = {}, f1 = {}; export function gapTo(H, w, out) { let best = 1e9, at = 0.3; for (let i = 0; i <= 14; i++) { const p = i * 0.075; face(H, w.x, p, f0); const d = (f0.y - w.y) ** 2 + (f0.n + w.z) ** 2; if (d < best) { best = d; at = p; } } face(H, w.x, at, f0); face(H, w.x, at + 0.03, f1); const a = f0.y - f1.y, b = f0.n - f1.n, l = Math.hypot(a, b) || 1; out.y = -b / l; out.z = -a / l; return (w.y - f0.y) * out.y + (w.z + f0.n) * out.z; }
// 보드 바로 밑 수면까지의 거리(물속이면 음수). p0 근처에서 시작해 촘촘히 찾으므로 값이 튀지 않는다
export function deckGap(H, x, y, n, p0) { let p = p0, a = 0, b = 0, l = 1; for (let i = 0; i < 5; i++) { face(H, x, p, f0); face(H, x, p + 0.01, f1); a = f1.n - f0.n; b = f1.y - f0.y; l = a * a + b * b || 1e-9; if (i < 4) p = clamp(p + clamp(0.01 * ((n - f0.n) * a + (y - f0.y) * b) / l, -0.15, 0.15), 0, 2.5); } l = Math.sqrt(l); return ((y - f0.y) * a - (n - f0.n) * b) / l; }
export function createRider(surfer) {
  const root = surfer.root, fw = new THREE.Vector3(1, 0, 0), nm = new THREE.Vector3(0, 1, 0), rt = new THREE.Vector3(0, 0, 1), sn = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), want = new THREE.Vector3(), q0 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), doll = createRagdoll();
  const R = { root, fw, nm, rt, sn, doll, limp: false, claim: 0, cheer: 0, done: false, roll: 0, mute: false, hand: new THREE.Vector3() }; let roll = 0, th = 0, pitch = 0, last = '', Ns = 9.8, tip = 0, joy = 0, was = '', gk = 0; const q1 = new THREE.Quaternion(), qs = new THREE.Quaternion(), gap = new THREE.Quaternion(), hp = new THREE.Vector3(), off = {}; let sT = 0, sN = 0, dodge = 0, dz = 0, dx = 0;
  R.reset = () => { R.limp = false; surfer.boardG.position.set(0, 0, 0); surfer.boardG.quaternion.identity(); surfer.snap(); last = ''; roll = th = 0; R.claim = 0; };
  R.proud = pts => { if (!R.done && !R.limp) { R.claim = 2.6; R.done = true; R.cheer = pts > 6 ? 0 : 1 + Math.floor(Math.random() * 3); } }; // 한 파도에 한 번만 자축한다
  R.fall = r => { // 넘어지는 순간의 속도와 회전을 몸 물리에 넘긴다
    root.updateMatrixWorld(true); const j = surfer.readJoints(), a = r.v3 || [6, 0, 0], vel = new THREE.Vector3(a[0] - r.peel, a[1] + 0.8, -a[2]).multiplyScalar(0.9), side = Math.sign(r.fLat || 1);
    if (r.s < 3) { vel.x *= 0.5; vel.y = Math.min(vel.y, 0.4); vel.z -= 5.5; } // 립에 맞으면 파도 앞쪽으로 튕겨 나간다
    const sp = new THREE.Vector3().copy(fw).multiplyScalar(side * 2.4).addScaledVector(rt, -3.2 - Math.random() * 2).addScaledVector(nm, r.spin ? -r.spin * 0.5 : (Math.random() - 0.5) * 3); doll.start(j, root, null, vel, sp); R.limp = true; };
  R.update = (dt, r) => {
    root.visible = true;
    if (r.mode === 'wipe') {
      if (!R.limp) R.fall(r); doll.step(dt, r.H, r.peel); const o = doll.P.hip.p; root.position.copy(o); root.quaternion.identity(); surfer.fromJoints(doll.joints(o)); doll.board(o, surfer.boardG); r.pos = [o.x, o.y, -o.z]; r.s = o.x; root.updateMatrixWorld(true); last = 'wipe'; return;
    }
    if (r.mode === 'take') R.done = false; if (R.limp) R.reset(); const first = last === '' || (last !== r.mode && r.mode === 'take'); last = r.mode;
    let lean = 0, load = Ns / 9.81, w = {}, prone = 0, stroke = 0, push = 0, pump = 0, look = 0;
    if (r.mode === 'face' || r.mode === 'take') {
      const al = v3(r.along), up = v3(r.up); sn.crossVectors(up, al).normalize(); if (sn.dot(v3(r.nrm)) < 0) sn.negate();
      fw.copy(al).multiplyScalar(Math.cos(r.psi)).addScaledVector(up, Math.sin(r.psi)).normalize();
      // 몸과 보드는 중력과 관성을 합친 힘의 방향으로 기운다
      Ns += (clamp(r.N, 3, 34) - Ns) * Math.min(1, dt * 11); const goal = r.mode === 'take' ? 0.25 : clamp(Math.atan2(r.fLat, Math.max(Ns, 5)), -1.05, 1.12); th += (goal - th) * Math.min(1, dt * 13); const nose = 1 - ss(2.5, 8, r.V);
      roll += (th * 0.60 - roll) * Math.min(1, dt * 15); pitch += (0.05 + 0.10 * nose + clamp(-r.aFor * 0.004, -0.04, 0.05) + 0.10 * (r.impact || 0) + 0.012 * Math.sin(r.time * 7.1) * Math.min(1, r.V / 10) - pitch) * Math.min(1, dt * 9);
      nm.copy(sn); rt.crossVectors(fw, nm).normalize(); nm.crossVectors(rt, fw).normalize(); q0.setFromAxisAngle(fw, roll); nm.applyQuaternion(q0); rt.applyQuaternion(q0); q0.setFromAxisAngle(rt, pitch); fw.applyQuaternion(q0); nm.applyQuaternion(q0);
      root.position.copy(v3(r.pos)).addScaledVector(sn, 0.016 + 0.034 * Math.abs(Math.sin(roll)) + 0.012 * ss(7, 13, r.V) + 0.010 * Math.sin(r.time * 5.3)); lean = th - roll;
      { const gy = fw.y, uy = nm.y, uz = rt.y, m = mix(0.42, 0.70, (r.tube || 0) * (r.inTube ? 1 : 0)), fy = Math.cos(lean) * (1 - m) + uy * m, fz = Math.sin(lean) * (1 - m) + uz * m; lean = clamp(Math.atan2(fz, Math.max(fy, 0.25)), -0.75, 0.8); tip += (clamp(gy * 0.75, -0.62, 0.55) - tip) * Math.min(1, dt * 10); } // 눈과 귀는 하늘 쪽을 기준으로 균형을 잡는다
      if (r.mode === 'take') { prone = 1 - ss(1.08, 1.72, r.takeT); stroke = r.takeT * 7.5; push = ss(0.82, 1.02, r.takeT); w = { drop: 1 - prone }; load = 1; }
      else {
        const back = ss(-0.5, -9, r.fLat), hi = 1 - ss(0.28, 0.5, r.p), tube = r.tube || 0;
        w.bottom = ss(9.5, 21, r.fLat) * mix(0.55, 1, ss(0.3, 0.6, r.p)) * (1 - tube * 0.6); w.snap = back * hi; w.cut = back * (1 - hi); { const q = tube * (1 - back), a = clamp((r.press || 0) * 1.1, 0, 1), b = (1 - a) * clamp(0.5 + 0.7 * Math.sin(r.time * 0.9) + (r.s < -5 ? 0.3 : 0), 0, 1) * ss(-0.5, -3, r.s); w.tuck = q * a; w.stall = q * b; w.tube = Math.max(0, q - w.tuck - w.stall); } w.drop = ss(1.8, 6, -r.vu) * (1 - back) * (1 - tube) * 0.9; w.float = ss(0.12, 0.4, r.lipT || 0) * (1 - back);
        pump = (r.press || 0) * clamp(1 - w.bottom - w.snap - w.cut - 0.7 * tube - w.drop, 0, 1); look = 10 * clamp(-r.om / 3, -1, 1);
      }
    } else { // 공중: 보드가 도는 만큼 상체가 먼저 돈다
      const a = clamp(r.vy * 0.055, -0.45, 0.6), k = Math.min(1, dt * 7); want.set(Math.cos(a), Math.sin(a), -0.12).applyAxisAngle(tmp.set(0, 1, 0), -r.yaw); fw.lerp(want, k * (r.spin ? 2.4 : 1)).normalize(); const tw = clamp((r.spin || 0) * 0.05, -0.4, 0.4);
      nm.lerp(tmp.set(-0.1 + 0.25 * r.grab * Math.sin(r.airT * 2), 1, -0.45 + tw), k).normalize();
      if (r.lnrm && !r.kick) { const e = ss(0.42, 0.04, r.left ?? 1), k2 = 1 - Math.exp(-dt * 16 * e); nm.lerp(v3(r.lnrm), k2).normalize(); want.set(1, 0, 0).addScaledVector(v3(r.lup), -0.5).normalize(); if (Math.cos(r.yaw) < 0) want.negate(); fw.lerp(want, k2 * 0.8).normalize(); } rt.crossVectors(fw, nm).normalize(); nm.crossVectors(rt, fw).normalize(); root.position.copy(v3(r.pos)).addScaledVector(nm, 0.045); th *= Math.exp(-dt * 6); roll = th * 0.6; tip *= Math.exp(-dt * 5); { const e = ss(0.34, 0.08, r.left ?? 1), b = 1 - ss(0, 0.22, r.airT); const sty = (r.airN || 0) % 3, st = (1 - r.grab) * (sty === 1 ? 0.55 : sty === 2 ? 0.5 : 0), ar = 1 - Math.max(e * 0.8, b * 0.7); w = { air: ar * (1 - st), drop: e * 0.8, float: b * 0.7 + (sty === 2 ? ar * st : 0), tuck: sty === 1 ? ar * st : 0 }; } /* 뛸 때마다 몸을 마는 정도와 팔을 펴는 정도가 다르다 */ load = 0.25; look = clamp(-(r.spin || 0) * 7, -50, 50); if (r.grab < 0.1) R.mute = Math.abs(r.steer) > 0.2 ? r.steer < 0 : (r.airN || 0) % 2 === 1;
    }
    m4.makeBasis(fw, nm, rt); q1.setFromRotationMatrix(m4); if (first || (was === 'air' && r.mode === 'face')) qs.copy(q1); else qs.slerp(q1, Math.min(1 - Math.exp(-dt * 30), 11 * dt / Math.max(qs.angleTo(q1), 1e-4))); q1.copy(qs); // 길이가 있는 보드는 물의 꺾인 곳을 단번에 따라 꺾이지 않는다
    // 공중에서 수면으로 이어질 때 남은 방향 차이를 0.3초쯤에 걸쳐 없앤다
    if (was === 'air' && r.mode === 'face') { gap.copy(root.quaternion).multiply(q0.copy(q1).invert()); gk = 0.34; } was = r.mode; if (first) gk = 0;
    if (gk > 0) { gk = Math.max(0, gk - dt); q0.identity().slerp(gap, ss(0, 0.34, gk)); q1.premultiply(q0); } root.quaternion.copy(q1); R.roll = roll;
    { // 오목하게 휜 물벽에서 보드의 꼬리나 코가 물속에 묻히지 않게 조금 들고 기울인다
      const a = (surfer.boardG.userData.L || 1.9) * 0.40, k = r.mode === 'face' ? 1 : 0; let t = 0, n = 0; if (k) { hp.set(-a, 0, 0).applyQuaternion(q1).add(root.position); t = clamp(0.03 - 0.085 * Math.abs(Math.sin(roll)) - deckGap(r.H, hp.x, hp.y, -hp.z, r.p), 0, 0.4); hp.set(a, 0.06, 0).applyQuaternion(q1).add(root.position); n = clamp(0.03 - deckGap(r.H, hp.x, hp.y, -hp.z, r.p), 0, 0.4); }
      sT += (t - sT) * Math.min(1, dt * (t > sT ? 26 : 9)); sN += (n - sN) * Math.min(1, dt * (n > sN ? 26 : 9)); if (first) { sT = t; sN = n; }
      if (sT + sN > 1e-3) { root.position.addScaledVector(sn, (sT + sN) / 2); q0.setFromAxisAngle(tmp.set(0, 0, 1), clamp((sN - sT) / (2 * a), -0.3, 0.3)); root.quaternion.multiply(q0); } R.sunk = [sT, sN];
    }
    if (first) dodge = dz = dx = 0; lean = clamp(lean + dodge * dz, -1.25, 1.25); const tp = clamp(tip + dodge * dx, -1, 1); { const calm = r.mode === 'face' && Math.abs(r.fLat) < 10 && !r.inTube; joy = calm ? joy + dt : 0; R.claim = Math.max(0, R.claim - dt * (joy > 0.25 ? 1.6 : 0.8)); } // 자축은 큰 턴이 끝나고 편하게 탈 때만
    surfer.pose({ w, lean, load, pump, pumpT: r.pumpT, impact: r.impact, wob: r.wob, tip: tp, prone, stroke, push, grab: r.mode === 'air' ? r.grab : 0, mute: R.mute, cheer: R.cheer, claim: joy > 0.25 && R.claim > 0 ? Math.min(1, R.claim * 2) : 0, t: r.time, look }, first ? 1 : dt);
    root.updateMatrixWorld(true);
    { // 머리가 물벽에 묻히지 않게 몸을 벽 반대쪽으로 숙인다
      let c = 9; if ((r.mode === 'face' || (r.mode === 'air' && !r.kick && r.vy < 1.5)) && r.s < 14) { hp.copy(surfer.B['_Head'].P).multiplyScalar(0.01).applyMatrix4(root.matrixWorld); c = hp.y < r.H + 0.1 ? gapTo(r.H, hp, off) : 9; /* 파도보다 높이 떴으면 피할 벽이 없다 */ if (c < 9) { const k = Math.min(1, dt * 12); dz += (off.y * rt.y + off.z * rt.z - dz) * k; dx += (off.y * fw.y + off.z * fw.z - dx) * k; } } R.gap = c;
      dodge = clamp(dodge + (c < (r.mode === 'air' ? 0.7 : 0.32) ? ((r.mode === 'air' ? 0.7 : 0.32) - c) * 26 : -Math.min(c - 0.32, 0.5) * 5) * dt, 0, 1.5); }
    R.hand.copy(surfer.B['_R_Hand'].P).multiplyScalar(0.01).applyMatrix4(root.matrixWorld);
  };
  return R;
}
