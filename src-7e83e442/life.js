// 바다 생물과 사람들: 돌고래, 혹등고래, 새, 바다거북, 라인업에서 차례를 기다리는 서퍼들
import * as THREE from '../vendor/three.module.js';
import { C, clamp, mix, ss, surfaceY, params } from './wave.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rr = (a, b) => a + Math.random() * (b - a);
// 몸통: 길이 1 의 단면들을 이어 만든다. prof(u) → [반높이, 반폭, 중심 높이], u=0 코, 1 꼬리
function body(prof, color, nu = 26, nv = 14) {
  const p = [], c = [], ix = []; for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) { const u = i / nu, a = j / nv * Math.PI * 2, [h, w, y] = prof(u); p.push(0.5 - u, y + Math.sin(a) * h, Math.cos(a) * w); c.push(...color(u, Math.sin(a), Math.cos(a))); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * nv + j, b = i * nv + (j + 1) % nv; ix.push(a, b, a + nv, b, b + nv, a + nv); } return { p, c, ix };
}
function fin(m, pts, th, col) { // 납작한 지느러미: 윤곽 점들을 두 겹으로
  const o = m.p.length / 3, n = pts.length, a = V().subVectors(pts[1], pts[0]), b = V().subVectors(pts[n - 1], pts[0]), N = a.cross(b).normalize().multiplyScalar(th); for (const s of [1, -1]) for (const q of pts) { m.p.push(q.x + N.x * s, q.y + N.y * s, q.z + N.z * s); m.c.push(...col); }
  for (let i = 1; i < n - 1; i++) { m.ix.push(o, o + i, o + i + 1, o + n, o + n + i + 1, o + n + i); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.ix.push(o + i, o + n + i, o + j, o + j, o + n + i, o + n + j); } }
const geo = m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(m.c, 3)); g.setIndex(m.ix); g.computeVertexNormals(); return g; };
const sw = (a, b, x) => ss(a, b, x);
function dolphinGeo() {
  const gray = [0.10, 0.125, 0.15], pale = [0.50, 0.52, 0.53], m = body(u => { const k = u < 0.09 ? 0.024 + 0.010 * u / 0.09 : u < 0.17 ? mix(0.034, 0.062, sw(0.09, 0.15, u)) : u < 0.42 ? mix(0.062, 0.098, sw(0.15, 0.40, u)) : mix(0.098, 0.014, Math.pow((u - 0.42) / 0.58, 1.15)); return [k * (u > 0.8 ? 1.25 : 1), k * (u > 0.8 ? 0.7 : 0.94), u < 0.17 ? -0.012 : 0.006 * Math.sin(u * 3)]; }, (u, s) => { const k = sw(-0.15, -0.62, s) * (1 - sw(0.62, 0.8, u)); return gray.map((g, i) => mix(g, pale[i], k)); });
  fin(m, [V(0.06, 0.088, 0), V(-0.02, 0.150, 0), V(-0.075, 0.178, 0), V(-0.062, 0.12, 0), V(-0.07, 0.086, 0)], 0.006, gray);
  for (const s of [1, -1]) { fin(m, [V(0.20, -0.045, 0.06 * s), V(0.15, -0.085, 0.14 * s), V(0.09, -0.105, 0.17 * s), V(0.11, -0.055, 0.075 * s)], 0.006, gray); fin(m, [V(-0.46, 0, 0), V(-0.50, 0.004, 0.08 * s), V(-0.565, 0.004, 0.145 * s), V(-0.535, 0.002, 0.05 * s), V(-0.515, 0, 0)], 0.005, gray); }
  return geo(m);
}
function whaleGeo() {
  const dark = [0.035, 0.042, 0.052], pale = [0.46, 0.47, 0.47], m = body(u => { const k = u < 0.32 ? mix(0.03, 0.125, Math.pow(sw(-0.12, 0.34, u), 1.2)) : mix(0.125, 0.013, Math.pow((u - 0.32) / 0.68, 1.3)); return [k * (u < 0.3 ? 0.92 : 1), k * 0.96, u < 0.3 ? -0.012 * (1 - u / 0.3) : 0]; }, (u, s, z) => { const k = sw(-0.25, -0.55, s) * (1 - sw(0.45, 0.62, u)), g = 0.72 + 0.28 * Math.sin(z * 34); return dark.map((d, i) => mix(d, pale[i] * g, k)); }, 34, 22);
  fin(m, [V(-0.12, 0.10, 0), V(-0.17, 0.135, 0), V(-0.20, 0.128, 0), V(-0.21, 0.085, 0)], 0.008, dark);
  for (const s of [1, -1]) { fin(m, [V(0.17, -0.055, 0.10 * s), V(0.13, -0.10, 0.27 * s), V(0.04, -0.13, 0.40 * s), V(0.0, -0.13, 0.41 * s), V(0.03, -0.09, 0.24 * s), V(0.08, -0.06, 0.10 * s)], 0.008, [0.36, 0.37, 0.38]); fin(m, [V(-0.46, 0, 0), V(-0.50, 0.002, 0.10 * s), V(-0.575, 0.002, 0.19 * s), V(-0.545, 0.001, 0.06 * s), V(-0.525, 0, 0)], 0.006, dark); }
  return geo(m);
}
function turtleGeo() {
  const m = body(u => { const k = Math.pow(Math.sin(Math.PI * clamp(u, 0.02, 0.98)), 0.55); return [0.13 * k, 0.36 * k, 0]; }, (u, s, z) => { const w = 0.36 * Math.pow(Math.sin(Math.PI * clamp(u, 0.02, 0.98)), 0.55) * z, row = Math.abs(w) < 0.13 ? 0 : 0.5, a = Math.abs(((u * 5 + row) % 1) - 0.5) * 2, e = Math.min(Math.abs(Math.abs(w) - 0.13) * 16, (1 - a) * 2.2, 1), q = ss(0.05, 0.45, e), ray = 0.75 + 0.25 * Math.sin(u * 90 + w * 60); return s > -0.1 ? [0.040 + 0.115 * q * ray, 0.030 + 0.062 * q * ray, 0.016 + 0.018 * q] : [0.42, 0.36, 0.2]; }, 46, 56), sk = [0.12, 0.12, 0.075];
  const hd = body(u => [0.055 * Math.sin(Math.PI * clamp(u, 0.06, 0.9)), 0.05 * Math.sin(Math.PI * clamp(u, 0.06, 0.9)), 0], () => sk, 6, 8), o = m.p.length / 3; for (let i = 0; i < hd.p.length; i += 3) m.p.push(hd.p[i] * 0.26 + 0.6, hd.p[i + 1] + 0.02, hd.p[i + 2]); m.c.push(...hd.c); m.ix.push(...hd.ix.map(i => i + o));
  for (const s of [1, -1]) { fin(m, [V(0.34, 0, 0.24 * s), V(0.30, 0, 0.55 * s), V(0.10, -0.03, 0.78 * s), V(0.14, 0, 0.42 * s), V(0.2, 0, 0.26 * s)], 0.014, sk); fin(m, [V(-0.36, 0, 0.18 * s), V(-0.52, 0, 0.34 * s), V(-0.58, 0, 0.26 * s), V(-0.44, 0, 0.12 * s)], 0.012, sk); } return geo(m);
}
// 지금 관절 자세 그대로 굳힌 서퍼 모형 (라인업 사람들에게 쓴다)
function freeze(surfer, cloth) {
  const g = new THREE.Group(), p = V(); surfer.root.updateMatrixWorld(true); const inv = surfer.root.matrixWorld.clone().invert();
  surfer.man.traverse(o => { if (!o.isSkinnedMesh) return; const s = o.geometry, n = s.attributes.position.count, q = new Float32Array(n * 3), short = !!s.attributes.aB, M = inv.clone().multiply(o.matrixWorld); o.skeleton.update(); for (let i = 0; i < n; i++) { o.getVertexPosition(i, p).applyMatrix4(M); q.set([p.x, p.y, p.z], i * 3); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(q, 3)); b.setAttribute('uv', s.attributes.uv); let ix = s.index.array; if (short) { const y = s.attributes.aB, k = []; for (let i = 0; i < ix.length; i += 3) { const h = (y.getY(ix[i]) + y.getY(ix[i + 1]) + y.getY(ix[i + 2])) / 3; if (h > 57 && h < 98.5) k.push(ix[i], ix[i + 1], ix[i + 2]); } ix = k; } b.setIndex(Array.from(ix)); b.computeVertexNormals(); const h = new THREE.Mesh(b, short ? cloth : o.material); h.userData.short = short; g.add(h); });
  return g;
}
const SIT = up => { const j = { hip: [-0.05, 0.17, 0], hiL: [-0.05, 0.15, -0.10], hiR: [-0.05, 0.15, 0.10], knL: [0.32, 0.12, -0.33], knR: [0.32, 0.12, 0.33], anL: [0.36, -0.30, -0.36], anR: [0.34, -0.30, 0.36], shL: [-0.07, 0.62, -0.19], shR: [-0.07, 0.62, 0.19], chest: [-0.06, 0.68, 0], head: [-0.02, 0.80, 0.0], elL: [0.10, 0.40, -0.29], haL: [0.30, 0.26, -0.18], elR: up ? [0.02, 0.80, 0.40] : [0.10, 0.40, 0.29], haR: up ? [0.05, 1.08, 0.44] : [0.30, 0.26, 0.18] }; for (const k in j) j[k] = V(...j[k]); return j; };

export function createLife(scene, U, surfer) {
  const grp = new THREE.Group(); scene.add(grp); const L = { group: grp, crowd: true }, mat = (r, o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, side: THREE.DoubleSide, envMapIntensity: 1, ...o }), wet = mat(0.22);
  let fx = null, spotK = 'waikiki', calm = 0, X = 0, lastCurl = null; L.link = f => { fx = f; };
  const splash = (s, y, n, k, cnt) => { if (!fx) return; for (let i = 0; i < cnt * (fx.lite ? 0.4 : 1); i++) { const a = rr(0, 6.283), v = Math.sqrt(Math.random()); fx.emit(s + Math.cos(a) * 0.35 * k, y, n + Math.sin(a) * 0.35 * k, Math.cos(a) * v * 2.2 * Math.sqrt(k) - 4, rr(1, 5.5) * Math.sqrt(k), Math.sin(a) * v * 2.2 * Math.sqrt(k) - 3, rr(0.5, 1.2) * Math.sqrt(k), Math.random() < 0.65 ? rr(0.02, 0.07) * Math.sqrt(k) : rr(0.25, 0.7) * k, 1); } };
  // ── 돌고래 떼: 나란히 달리며 차례로 뛰어오른다 ──
  const dg = dolphinGeo(), pod = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(dg, wet); m.scale.setScalar(2.35 - i * 0.12); m.visible = false; grp.add(m); return { m, ph: i * 0.62 + (i % 2) * 0.25, ds: [0, -2.6, 1.8, -5][i], dn: [0, 2.2, 3.6, 1.0][i], was: false }; }); let dT = -14, dN = 17;
  function dolphins(dt, r) {
    dT += dt; const on = dT > 0 && dT < 15; for (const d of pod) d.m.visible = false; if (dT > 15) { dT = -rr(34, 60); dN = rr(14, 24); } if (!on) return;
    for (const d of pod) { const T = 2.1, q = (dT + d.ph) / T, u = q % 1, f = u / 0.52, s = -7 + dT * 3.3 + d.ds + r.s * 0.3, n = dN + d.dn, h = 1.55, up = f < 1; const y = up ? 4 * h * f * (1 - f) - 0.25 : -1.4; d.m.visible = up; if (up) { d.m.position.set(s, y, -n); const sl = Math.atan2(4 * h * (1 - 2 * f), 5.2); d.m.rotation.set(0, 0.10, sl); } if (up !== d.was && dT > 0.3) splash(s + (up ? 0.8 : 0.9), 0.05, n, 0.9, 70); d.was = up; }
  }
  // ── 혹등고래: 겨울 하와이. 멀리서 솟구쳐 몸을 틀며 떨어진다 ──
  const whale = new THREE.Mesh(whaleGeo(), mat(0.3)); whale.scale.setScalar(13); whale.visible = false; grp.add(whale); let wT = -18, wP = [250, 90], fell = false;
  function whales(dt) {
    wT += dt; whale.visible = wT > 0 && wT < 3.6; if (wT > 3.8) { wT = -rr(45, 85); wP = [rr(190, 300), rr(60, 130)]; fell = false; } if (!whale.visible) return;
    const u = wT / 3.4, tilt = mix(1.32, 0.12, ss(0.35, 1, u)), y = -7.5 + 13.5 * Math.sin(Math.PI * clamp(u * 0.93, 0, 1)); whale.position.set(wP[0] + 6 * u, y, -wP[1]); whale.rotation.set(0, 0.5, tilt, 'YZX'); whale.rotateX(u * 2.4); if (u < 0.35 && Math.random() < 0.8) splash(wP[0], 0.2, wP[1], 3.4, 10); if (u > 0.86 && !fell) { fell = true; for (let i = -2; i <= 2; i++) splash(wP[0] + 6 + i * 2.6, 0.3, wP[1], 5.5, 90); }
  }
  // ── 새: 날갯짓은 셰이더로 ──
  const BN = 9, bg = new THREE.InstancedBufferGeometry(); { const w = [[0.16, 0, 0.0], [-0.16, 0, 0.0], [0.10, 0.5, 0.05], [-0.10, 0.5, 0.02], [-0.10, 1.05, 0.02]], p = [], ix = []; for (const s of [1, -1]) { const o = p.length / 3; for (const [x, z] of w) p.push(x, 0, z * s); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); } const o = p.length / 3; p.push(0.30, 0, 0, 0.02, 0.05, 0.055, 0.02, 0.05, -0.055, -0.34, 0.01, 0.07, -0.34, 0.01, -0.07, 0.02, -0.06, 0); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4, o, o + 5, o + 1, o, o + 2, o + 5, o + 5, o + 3, o + 1, o + 5, o + 2, o + 4, o + 5, o + 4, o + 3); bg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bg.setIndex(ix); }
  const bI = new THREE.InstancedBufferAttribute(new Float32Array(BN * 4), 4), bJ = new THREE.InstancedBufferAttribute(new Float32Array(BN * 2), 2); bg.setAttribute('aI', bI); bg.setAttribute('aJ', bJ); bg.instanceCount = BN;
  const birds = new THREE.Mesh(bg, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: `attribute vec4 aI; attribute vec2 aJ; uniform float uTime; varying vec3 vN2; varying float vS; void main(){ vec3 p=position; float z=abs(p.z), g=smoothstep(-.2,.7,sin(uTime*.35+aJ.x*9.)), f=sin(uTime*(8.+aJ.x*2.)+aJ.x*40.)*mix(.06,.62,g)+.12; p.y+=f*z*(z<.6?.9:1.)-(z>.6?(z-.5)*f*.9:0.); p.z*=1.-.18*abs(f); vS=step(.02,z); float c=cos(aI.w), s=sin(aI.w); p.y+=p.z*aJ.y; p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)*1.15; vN2=vec3(0.,1.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p+aI.xyz,1.); }`,
    fragmentShader: `precision highp float; varying float vS; uniform vec3 uSunCol,uAmb,uLand; void main(){ vec3 a=gl_FrontFacing?vec3(.62):vec3(.30); gl_FragColor=vec4(a*(uSunCol*.16+uAmb*.62),1.); }` })); birds.frustumCulled = false; grp.add(birds);
  const fl = Array.from({ length: BN }, (_, i) => ({ r: rr(6, 18), a: rr(0, 6.28), w: rr(0.16, 0.30) * (i % 2 ? 1 : 0.9), y: rr(9, 20), cx: rr(25, 60), cz: -rr(10, 45), low: i > 5 }));
  function flock(dt, t) { for (let i = 0; i < BN; i++) { const b = fl[i]; if (b.low) { // 물 위를 스치듯 줄지어 난다
        const k = ((t * 0.045 + 0.31) % 1), x = 110 - k * 190 - (i - 6) * 2.3, z = -26 - (i - 6) * 1.3; bI.array.set([x, 2.6 + 0.5 * Math.sin(t * 0.8 + i), z, Math.PI], i * 4); bJ.array.set([0.13 * i, 0], i * 2); continue; }
      b.a += b.w * dt; bI.array.set([b.cx + Math.cos(b.a) * b.r, b.y + Math.sin(t * 0.3 + i) * 1.2, b.cz + Math.sin(b.a) * b.r, -b.a - Math.PI / 2], i * 4); bJ.array.set([0.13 * i, 0.35], i * 2); } bI.needsUpdate = bJ.needsUpdate = true; }
  // ── 바다거북: 물 위로 등을 내밀고 쉬다가 파도가 오면 잠수한다 ──
  const turtle = new THREE.Mesh(turtleGeo(), mat(0.35)); turtle.visible = false; grp.add(turtle); let tu = { s: 0, n: 0, t: -9 };
  function turtles(dt, dx) { tu.t += dt; if (tu.t < 0) { turtle.visible = false; return; } if (!turtle.visible) { turtle.visible = true; tu.n = rr(30, 44); tu.s = rr(4, 16) + 9 * tu.n / C * 0.9; } tu.s -= dx; tu.n -= C * dt * 0.93; turtle.position.set(tu.s, -0.10 + 0.035 * Math.sin(tu.t * 2) - ss(9, 5, tu.n) * 0.9, -tu.n); turtle.rotation.set(0.05 * Math.sin(tu.t * 1.4), -0.5, 0.06 * Math.sin(tu.t * 1.9)); if (tu.n < 4 || tu.s < -30) { turtle.visible = false; tu.t = -rr(16, 34); } }
  // ── 라인업 서퍼 ──
  const crew = [], cols = [0x7a1f1f, 0x1d3f6e, 0x2c2c2e, 0xb8742a, 0x3f6b45], bcol = [0xf2ead2, 0xdfe9ee, 0xe9c25a, 0xd96b4a];
  try {
    const R0 = surfer.root, op = R0.position.clone(), oq = R0.quaternion.clone(); R0.position.set(0, 0, 0); R0.quaternion.identity(); R0.updateMatrixWorld(true); const cloth = cols.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, side: THREE.DoubleSide }));
    surfer.fromJoints(SIT(false)); const sitA = freeze(surfer, cloth[0]); surfer.fromJoints(SIT(true)); const sitB = freeze(surfer, cloth[0]), pad = []; for (let i = 0; i < 6; i++) { surfer.snap(); surfer.pose({ w: {}, lean: 0, load: 1, pumpT: 0, t: 0, prone: 1, stroke: i / 6 * Math.PI * 2, push: 0 }, 1); pad.push(freeze(surfer, cloth[0])); } surfer.snap(); R0.position.copy(op); R0.quaternion.copy(oq); R0.updateMatrixWorld(true);
    // 굳힌 몸은 뼈가 없어 주인공과 재질을 나눠 쓰면 매 프레임 설정을 다시 하게 된다. 따로 둔다
    const twin = new Map(), still = m => { if (!twin.has(m)) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; twin.set(m, c); } return twin.get(m); };
    const bg0 = surfer.board.geometry.clone();
    for (let i = 0; i < 5; i++) { const g = new THREE.Group(), fr = [sitA, sitB, ...pad].map(f => { const c = f.clone(); c.traverse(o => { if (o.userData.short) o.material = cloth[i]; else if (o.isMesh) o.material = still(o.material); }); return c; }), b = new THREE.Mesh(bg0, new THREE.MeshPhysicalMaterial({ color: bcol[i % 4], roughness: 0.4, clearcoat: 0.6 })); b.scale.set(1.25, 1, 1.12); g.add(b); crew.push({ g, fr, cur: null, on: false, t: -i * 2.5, s: 0, n: 0, wave: i % 2 === 0, yaw: 0 }); }
  } catch (e) { console.warn('lineup', e); }
  const q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), f1 = V(), u1 = V(), r1 = V();
  L.warm = on => { const c = crew[0]; if (!c || c.on) return; if (on) { c.g.add(c.fr[0]); grp.add(c.g); } else { c.g.remove(c.fr[0]); grp.remove(c.g); } }; // 다른 서퍼가 처음 나올 때 멈칫하지 않게 첫 화면에서 미리 그려 둔다
  function lineup(dt, dx, r) {
    const H = r.H; for (const c of crew) {
      c.t += dt; if (!c.on) { if (c.g.parent) grp.remove(c.g); if (c.t > 0 && L.crowd && r.close < 0.1) { c.on = true; grp.add(c.g); c.n = rr(48, 66); c.s = rr(33, 58) + r.peel * c.n / C; c.yaw = rr(-0.5, 0.5); c.look = rr(6, 12); } continue; }
      const go = ss(30, 22, c.n); c.s -= dx; if (L.eye) { const a = c.s - L.eye.x, b = Math.abs(c.n + L.eye.z), k = 1 - Math.abs(a) / 6.5; if (k > 0 && b < 16) c.s += (a < 0 ? -1 : 1) * dt * 5.5 * k; c.g.visible = Math.hypot(a, b) > 2.2; } // 카메라 코앞은 비켜 지나간다
      c.n -= (C + go * 0.9) * dt; const y = surfaceY(H, c.s, c.n), e = 0.5, sl = (surfaceY(H, c.s, c.n - e) - surfaceY(H, c.s, c.n + e)) / (2 * e), ya = mix(c.yaw + 1.2, Math.PI / 2, go); // 바다를 향해 (+z)
      f1.set(Math.cos(ya), 0, Math.sin(ya)); f1.y = sl * f1.z; f1.normalize(); u1.set(0, 1, -sl).normalize(); r1.crossVectors(f1, u1).normalize(); u1.crossVectors(r1, f1); m4.makeBasis(f1, u1, r1); c.g.quaternion.slerp(q1.setFromRotationMatrix(m4), Math.min(1, dt * 7)); c.g.position.set(c.s, y + 0.03 + 0.03 * Math.sin(c.t * 1.7), -c.n);
      const cheer = c.wave && c.n < 40 && c.n > 24, k = go > 0.3 ? 2 + (Math.floor(c.t * 7) % 6) : cheer ? (Math.sin(c.t * 7) > -0.2 ? 1 : 0) : 0; if (c.cur !== c.fr[k]) { if (c.cur) c.g.remove(c.cur); c.g.add(c.cur = c.fr[k]); } if (c.n < -45 || c.s < -45) { c.on = false; c.t = -rr(3, 16); }
    }
  }
  L.spot = (k, w) => { spotK = k; dT = -rr(6, 14); wT = -rr(12, 26); tu.t = -rr(3, 10); lastCurl = null; for (const c of crew) { c.on = false; c.t = -rr(0, 12); } };
  L.step = (dt, r) => { const dx = lastCurl === null || Math.abs(r.curlX - lastCurl) > 3 ? r.peel * dt : r.curlX - lastCurl; lastCurl = r.curlX; dolphins(dt, r); whales(dt); flock(dt, r.time); turtles(dt, dx); lineup(dt, dx, r); };
  L.debug = { pod, whale, turtle, crew, birds, set: o => { if (o.d !== undefined) dT = o.d; if (o.w !== undefined) wT = o.w; } };
  return L;
}
