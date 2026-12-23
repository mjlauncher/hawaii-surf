// 넘어질 때의 몸 물리. 관절을 질점으로, 뼈를 길이 제약으로 두고 위치 기반(XPBD)으로 푼다.
// 물에 잠기면 부력과 저항을 받고, 부서지는 파도 안에서는 말려 돈다. 보드도 질점 네 개짜리 강체로 떠오르며, 발목과 리시로 이어진다.
import * as THREE from '../vendor/three.module.js';
import { C, W, bend, surfaceY, params, barrelLen, clamp } from './wave.js';
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), H = 1 / 120;
const NAMES = ['hip', 'chest', 'head', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'hiL', 'hiR', 'knL', 'knR', 'anL', 'anR'], BRD = ['nose', 'tail', 'rl', 'rr'];
const INV = { hip: 0.5, chest: 0.5, head: 1, shL: 0.9, shR: 0.9, elL: 2.2, elR: 2.2, haL: 3, haR: 3, hiL: 0.7, hiR: 0.7, knL: 1.4, knR: 1.4, anL: 2, anR: 2, nose: 2.2, tail: 1.6, rl: 2, rr: 2 };
const LIMB = [['shL', 'elL'], ['elL', 'haL'], ['shR', 'elR'], ['elR', 'haR'], ['hiL', 'knL'], ['knL', 'anL'], ['hiR', 'knR'], ['knR', 'anR']];
const CORE = ['chest', 'head', 'shL', 'shR', 'hiL', 'hiR', 'hip'];
export function createRagdoll() {
  const P = {}, all = [...NAMES, ...BRD]; for (const k of all) P[k] = { p: v(), q: v(), v: v(), w: INV[k] };
  let cons = [], mins = [], T = 0, acc = 0; const d = v(), w = v(), out = {};
  function start(joints, root, boardQ, vel, spin) { // joints: root 좌표의 관절 위치, vel: 장면 좌표 속도
    const cen = v(); for (const k of NAMES) { P[k].p.copy(joints[k]).applyMatrix4(root.matrixWorld); cen.add(P[k].p); } cen.multiplyScalar(1 / NAMES.length);
    for (const [k, x, z] of [['nose', 0.92, 0], ['tail', -0.92, 0], ['rl', 0, 0.24], ['rr', 0, -0.24]]) P[k].p.set(x, 0.02, z).applyMatrix4(root.matrixWorld);
    for (const k of all) { const o = P[k]; o.v.copy(vel); d.subVectors(o.p, cen); o.v.add(w.crossVectors(spin, d)); if (BRD.includes(k)) o.v.multiplyScalar(0.8).add(v(1.2, 2.2, 0.8)); o.v.x += (Math.random() - 0.5) * 1.2; o.v.y += (Math.random() - 0.3) * 1.2; }
    const L = (a, b, s = 1, f = 1) => cons.push([P[a], P[b], P[a].p.distanceTo(P[b].p) * f, s]); cons = []; mins = [];
    for (const [a, b] of LIMB) L(a, b); for (let i = 0; i < CORE.length; i++) for (let j = i + 1; j < CORE.length; j++) L(CORE[i], CORE[j], CORE[i] === 'head' || CORE[j] === 'head' ? 0.35 : 0.75);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) L(BRD[i], BRD[j]);
    // 관절이 접히는 한계
    for (const s of ['L', 'R']) mins.push([P['hi' + s], P['an' + s], 0.34], [P['sh' + s], P['ha' + s], 0.24], [P['kn' + s], P.chest, 0.34], [P['ha' + s], P.hip, 0.2]); mins.push([P.knL, P.knR, 0.16], [P.anL, P.anR, 0.14], [P.elL, P.elR, 0.3]);
    T = acc = 0;
  }
  function sub(h, wave, peel) {
    const Lb = barrelLen(wave); T += h;
    for (const k of all) {
      const o = P[k], b = o.v, board = o.w > 1.5 && BRD.includes(k), y = Math.min(surfaceY(wave, o.p.x, -o.p.z), o.p.x < 0 ? wave * 0.32 : 99), dep = clamp((y - o.p.y) / (board ? 0.08 : 0.22), -1, 1); b.y -= 9.81 * h;
      if (dep > -0.2) { const m = params(wave, o.p.x);
        const front = bend(o.p.x) + W.thr * m.H + 0.3, push = o.p.x < 2.5 ? clamp((T - 0.05) / 0.2, 0, 1) * clamp((2.5 - o.p.x) / 2, 0, 1) : 0; // 거품이 몸을 파도 앞으로 밀어낸다
        const wet = clamp(dep + 0.2, 0, 1), foam = clamp((3.5 - o.p.x) / 6, 0, 1) * Math.exp(-T * 0.5); // 부서지는 곳에 가까울수록 거칠다
        b.y += (board ? 34 : 10.6 + 2.6 * Math.min(1, T * 0.7) + (o.w < 0.8 || k === 'head' ? 17 * clamp((T - (push > 0.5 ? 0.15 : 0.5)) / 0.5, 0, 1) * clamp((y - o.p.y) / 0.5, 0, 1) : 0)) * wet * h; // 1초쯤 지나면 몸이 물 위로 떠오른다
        w.set(-peel * 0.42, 0, -push * clamp((front + o.p.z) * 3.2, -1.5, 11)); // 물의 속도: 부서진 자리에 남겨지되, 거품에 떠밀려 해변 쪽으로 나온다
        const cy = m.H * 0.35, ry = o.p.y - cy, rz = -o.p.z - m.H * 0.9; w.y += foam * 3.4 * clamp(rz, -1.5, 1.5) * -(1 - push) + push * 5 * clamp(y + (k === 'head' ? 0.34 : k === 'chest' || k === 'shL' || k === 'shR' ? 0.1 : -0.14) - o.p.y, -0.25, 0.8); w.z += foam * 3.4 * clamp(ry, -1.5, 1.5) * -(1 - push);
        w.x += foam * 2.6 * Math.sin(T * 5.3 + o.p.z * 2.1); w.y += foam * 2.2 * Math.sin(T * 6.7 + o.p.x * 1.7); w.z += foam * 2.4 * Math.cos(T * 4.9 + o.p.y * 2.3);
        const dr = 1 - Math.exp(-h * ((board ? 2.6 : 3.8) + push * 3) * wet); b.lerp(w, dr);
      } else b.multiplyScalar(1 - 0.12 * h);
      o.q.copy(o.p); o.p.addScaledVector(b, h);
    }
    for (let it = 0; it < 6; it++) {
      for (const [a, b, L, s] of cons) { d.subVectors(b.p, a.p); const l = d.length() || 1e-6, e = (l - L) / l / (a.w + b.w) * s; a.p.addScaledVector(d, e * a.w); b.p.addScaledVector(d, -e * b.w); }
      for (const [a, b, L] of mins) { d.subVectors(b.p, a.p); const l = d.length() || 1e-6; if (l < L) { const e = (l - L) / l / (a.w + b.w) * 0.6; a.p.addScaledVector(d, e * a.w); b.p.addScaledVector(d, -e * b.w); } }
      { const a = P.anR, b = P.tail; d.subVectors(b.p, a.p); const l = d.length(), M = 2.1; if (l > M) { const e = (l - M) / l / (a.w + b.w) * 0.35; a.p.addScaledVector(d, e * a.w); b.p.addScaledVector(d, -e * b.w); } } // 리시
      { const a = P.hip, b = P.rl; d.subVectors(b.p, a.p); const l = d.length() || 1e-6; if (l < 0.45) { const e = (l - 0.45) / l * 0.25; a.p.addScaledVector(d, e * 0.3); for (const k of BRD) P[k].p.addScaledVector(d, -e * 0.7); } } // 몸과 보드가 겹치지 않게
    }
    for (const k of all) { const o = P[k]; o.v.subVectors(o.p, o.q).multiplyScalar(1 / h); const l = o.v.length(); if (l > 22) o.v.multiplyScalar(22 / l); }
  }
  const X = v(), Y = v(), Z = v(), M = new THREE.Matrix4();
  return {
    start, P,
    step(dt, wave, peel) { acc += dt; let n = 0; while (acc >= H && n++ < 8) { sub(H, wave, peel); acc -= H; } if (acc > H) acc = 0; },
    // man 좌표(원점 = root.position)로 돌려준다
    joints(origin) { for (const k of NAMES) (out[k] || (out[k] = v())).subVectors(P[k].p, origin); return out; },
    board(origin, g) { X.subVectors(P.nose.p, P.tail.p).normalize(); Z.subVectors(P.rl.p, P.rr.p); Z.addScaledVector(X, -Z.dot(X)).normalize(); Y.crossVectors(Z, X); g.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); g.position.addVectors(P.nose.p, P.tail.p).multiplyScalar(0.5).sub(origin); },
  };
}
