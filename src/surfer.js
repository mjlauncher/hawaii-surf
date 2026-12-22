// 서퍼: Microsoft Rocketbox 인물 모델(MIT)을 관절 계산으로 서핑 자세에 맞춘다.
// 로컬 축: +x 진행 방향, +y 위, +z 파도 쪽(가슴 방향). 왼발이 앞(레귤러).
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), D = Math.PI / 180;
function boardGeo() { // 앞쪽이 +x
  const L = 1.92, W = 0.248, nx = 48, nz = 16, pos = [], uv = [], idx = [];
  for (const side of [1, -1]) for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const a = i / nx, x = (a - 0.5) * L, b = Math.sin((j / nz - 0.5) * Math.PI), tail = Math.min(1, Math.sqrt(a / 0.05 + 0.10)), w = W * Math.pow(Math.max(Math.sin(Math.PI * (0.20 + 0.80 * a)) , 0), 0.60) * tail, th = 0.032 * Math.pow(Math.max(1 - b * b, 0), 0.42) * Math.min(1, w * 11);
    pos.push(x, 0.17 * Math.pow(Math.max(a - 0.42, 0) / 0.58, 2.5) + 0.035 * Math.pow(Math.max(0.25 - a, 0) / 0.25, 2) + (side > 0 ? th * 0.75 : -th), b * w); uv.push(a, side > 0 ? 0.5 + 0.5 * (b * 0.5 + 0.5) : 0.5 * (b * 0.5 + 0.5));
  }
  const row = nz + 1, half = (nx + 1) * row;
  for (let k = 0; k < 2; k++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = k * half + i * row + j, b = a + row; k ? idx.push(a, b, a + 1, b, b + 1, a + 1) : idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function boardMap() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#f3efe4'; g.fillRect(0, 0, 1024, 512);
  for (const y of [0, 256]) { const m = y + 128; g.save(); g.beginPath(); g.rect(0, y, 1024, 256); g.clip(); g.fillStyle = '#d8462b'; g.beginPath(); g.moveTo(760, y); g.lineTo(1024, y); g.lineTo(1024, y + 256); g.lineTo(700, y + 256); g.fill(); g.fillStyle = '#f0a53a'; g.beginPath(); g.moveTo(724, y); g.lineTo(760, y); g.lineTo(700, y + 256); g.lineTo(664, y + 256); g.fill(); g.fillStyle = '#123f52'; g.fillRect(0, y, 66, 256); g.fillStyle = 'rgba(120,84,48,.75)'; g.fillRect(0, m - 1.5, 1024, 3); g.restore(); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .22})`; const x = 120 + Math.random() * 600; g.beginPath(); g.arc(x, 50 + Math.random() * 156, 1 + Math.random() * 3.4, 0, 7); g.fill(); g.fillStyle = `rgba(90,80,60,${Math.random() * .07})`; g.beginPath(); g.arc(x + 3, 52 + Math.random() * 156, 1 + Math.random() * 3, 0, 7); g.fill(); }
  g.fillStyle = '#26292b'; g.fillRect(92, 58, 120, 140); g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 9; i++) g.fillRect(96 + i * 13, 62, 5, 132);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; return t;
}
const mB = new THREE.Matrix4(), a1 = v(), a2 = v(), a3 = v();
const basis = (d, p, q) => { a1.copy(d).normalize(); a2.copy(p).addScaledVector(a1, -p.dot(a1)).normalize(); a3.crossVectors(a1, a2); return q.setFromRotationMatrix(mB.makeBasis(a1, a2, a3)); };
const eu = new THREE.Euler(), rot = (y, x = 0, z = 0) => new THREE.Quaternion().setFromEuler(eu.set(x, y, z, 'YXZ'));

export async function createSurfer(touch) {
  const L = new THREE.TextureLoader(), tx = async (n, srgb) => { const t = await L.loadAsync('assets/' + n); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; };
  const [glb, bc, bn, hc, hn] = await Promise.all([new GLTFLoader().loadAsync('assets/surfer.glb'), tx('surfer_body.jpg', 1), tx('surfer_body_n.jpg'), tx('surfer_head.jpg', 1), tx('surfer_head_n.jpg')]);
  const root = new THREE.Group(), man = new THREE.Group(), boardG = new THREE.Group(); root.add(boardG, man);
  // 보드
  const board = new THREE.Mesh(boardGeo(), new THREE.MeshPhysicalMaterial({ map: boardMap(), color: 0xdcdcdc, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08 })); boardG.add(board);
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.quadraticCurveTo(-0.03, -0.09, -0.10, -0.115); fin.quadraticCurveTo(-0.085, -0.05, -0.10, 0); const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.006, bevelEnabled: false }), fm = new THREE.MeshStandardMaterial({ color: 0x16323c, roughness: 0.3 });
  for (const [x, z, r] of [[-0.74, 0, 0], [-0.60, 0.13, 0.09], [-0.60, -0.13, -0.09]]) { const f = new THREE.Mesh(fg, fm); f.position.set(x, -0.005, z); f.rotation.y = r; boardG.add(f); }
  // 몸
  const g = glb.scene, wet = { envMapIntensity: 1.0 }, sm = []; g.traverse(o => { if (o.isSkinnedMesh) sm.push(o); });
  const skinB = new THREE.MeshPhysicalMaterial({ map: bc, normalMap: bn, roughness: 0.46, clearcoat: touch ? 0 : 0.35, clearcoatRoughness: 0.28, color: 0xf2d2b4, ...wet }), skinH = new THREE.MeshPhysicalMaterial({ map: hc, normalMap: hn, roughness: 0.48, clearcoat: touch ? 0 : 0.25, clearcoatRoughness: 0.3, color: 0xf2d2b4, ...wet });
  g.updateMatrixWorld(true); const isHead = o => (o.material.name || '') === 'head'; for (const o of sm) { o.material = isHead(o) ? skinH : skinB; o.frustumCulled = false; }
  // 보드쇼츠: 다리·골반 피부를 바깥으로 부풀린 천
  for (const o of sm.filter(o => o.material === skinB)) {
    const s = o.geometry, p = s.attributes.position, n = s.attributes.normal, ix = s.index.array, keep = [], N = p.count, np = new Float32Array(N * 3), wp = new Float32Array(N * 3), P = v(), Nn = v(), W = o.matrixWorld, Wi = W.clone().invert(), WN = new THREE.Matrix3().getNormalMatrix(W);
    for (let i = 0; i < N; i++) { P.fromBufferAttribute(p, i).applyMatrix4(W); wp.set([P.x, P.y, P.z], i * 3); }
    const inR = i => { const x = wp[i * 3], y = wp[i * 3 + 1]; return y > 50 && y < 104 && Math.abs(x) < 34; };
    for (let i = 0; i < ix.length; i += 3) if (inR(ix[i]) && inR(ix[i + 1]) && inR(ix[i + 2])) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    for (let i = 0; i < N; i++) { P.fromArray(wp, i * 3); Nn.fromBufferAttribute(n, i).applyMatrix3(WN).normalize(); Nn.y *= 0.3; const k = clamp((99 - P.y) / 42, 0, 1.2); P.addScaledVector(Nn, 1.0 + 2.6 * k).applyMatrix4(Wi); np.set([P.x, P.y, P.z], i * 3); }
    const c = new THREE.BufferGeometry(); for (const k in s.attributes) c.setAttribute(k, s.attributes[k]); c.setAttribute('position', new THREE.BufferAttribute(np, 3)); c.setAttribute('aB', new THREE.BufferAttribute(wp, 3)); c.setIndex(keep);
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, side: THREE.DoubleSide });
    m.onBeforeCompile = h => {
      h.vertexShader = 'attribute vec3 aB; varying vec3 vB;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB=aB;');
      h.fragmentShader = 'varying vec3 vB;\n' + h.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if(vB.y<56.5+.6*sin(vB.x*1.3+vB.z)||vB.y>98.5) discard; float hem=smoothstep(57.6,57.9,vB.y); float wb=smoothstep(95.4,95.7,vB.y); vec3 cl=vec3(.035,.17,.27); float leaf=sin(vB.x*.62+sin(vB.y*.31)*2.2)*sin(vB.y*.47+sin(vB.z*.42+vB.x*.2)*1.9); cl=mix(cl,vec3(.05,.42,.46),smoothstep(.25,.33,leaf)); cl=mix(cl,vec3(.85,.80,.68),smoothstep(.62,.68,leaf)*.8); cl=mix(cl,vec3(.80,.20,.08),wb); cl*=mix(.6,1.,hem); cl*=.86+.14*sin(vB.x*3.+vB.y*.6)*sin(vB.z*2.6); diffuseColor.rgb=cl;`);
    };
    const t = new THREE.SkinnedMesh(c, m); t.bind(o.skeleton, o.bindMatrix); t.position.copy(o.position); t.quaternion.copy(o.quaternion); t.scale.copy(o.scale); t.frustumCulled = false; o.parent.add(t); sm.push(t);
  }
  for (const o of [...sm, board]) { o.castShadow = true; o.receiveShadow = true; }
  g.scale.setScalar(0.01); man.add(g);
  // 관절 표
  const B = {}, order = ['', '_Pelvis', '_Spine', '_Spine1', '_Spine2', '_Neck', '_Head', '_L_Clavicle', '_L_UpperArm', '_L_Forearm', '_L_Hand', '_R_Clavicle', '_R_UpperArm', '_R_Forearm', '_R_Hand', '_L_Thigh', '_L_Calf', '_L_Foot', '_R_Thigh', '_R_Calf', '_R_Foot'];
  g.scale.setScalar(1); g.updateMatrixWorld(true); const ginv = g.matrixWorld.clone().invert(), M = new THREE.Matrix4(), S = v();
  for (const n of order) { const b = g.getObjectByName('Bip01' + n); if (!b) throw new Error('bone ' + n); const e = { b, q: new THREE.Quaternion(), p: v(), Q: new THREE.Quaternion(), P: v(), l: b.position.clone() }; M.multiplyMatrices(ginv, b.matrixWorld).decompose(e.p, e.q, S); B[n] = e; }
  for (const n of order) { const par = B[n].b.parent; B[n].par = order.map(k => B[k]).find(e => e.b === par) || null; }
  const pw = new THREE.Quaternion(), pp = v(), ps = v(); { const par = B[''].b.parent; M.multiplyMatrices(ginv, par.matrixWorld).decompose(pp, pw, ps); }
  g.scale.setScalar(0.01);
  const fingers = []; g.traverse(o => { const m = /_([LR])_Finger([1-4])(\d?)$/.exec(o.name); if (m) fingers.push({ o, q: o.quaternion.clone(), k: m[3] ? 0.30 : 0.16 }); });
  const qi = new THREE.Quaternion(), qx = new THREE.Quaternion(), ax = v(0, 0, 1);
  const set = (n, R, P) => { const e = B[n], pr = e.par, Qp = pr ? pr.Q : pw; e.Q.multiplyQuaternions(R, e.q); e.b.quaternion.copy(qi.copy(Qp).invert()).multiply(e.Q); if (P) { e.P.copy(P); e.b.position.copy(P).sub(pp).applyQuaternion(qi.copy(pw).invert()); } else e.P.copy(e.l).applyQuaternion(pr.Q).add(pr.P); };
  const bd = (a, b) => v().subVectors(B[b].p, B[a].p), bq = (d, p) => basis(d, p, new THREE.Quaternion()).invert(), Z = v(0, 0, 1), Zn = v(0, 0, -1), limb = {};
  for (const s of ['_L', '_R']) { limb[s] = { l1: bd(s + '_Thigh', s + '_Calf').length(), l2: bd(s + '_Calf', s + '_Foot').length(), q1: bq(bd(s + '_Thigh', s + '_Calf'), Z), q2: bq(bd(s + '_Calf', s + '_Foot'), Z), m1: bd(s + '_UpperArm', s + '_Forearm').length(), m2: bd(s + '_Forearm', s + '_Hand').length(), r1: bq(bd(s + '_UpperArm', s + '_Forearm'), Zn), r2: bq(bd(s + '_Forearm', s + '_Hand'), Zn) }; }
  const t = v(), h = v(), R1 = new THREE.Quaternion(), R2 = new THREE.Quaternion();
  function ik(a, target, l1, l2, pole, out) { t.subVectors(target, a); const d = clamp(t.length(), Math.abs(l1 - l2) + 2, (l1 + l2) * 0.995); t.normalize(); const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), y = Math.sqrt(Math.max(l1 * l1 - x * x, 0)); h.copy(pole).addScaledVector(t, -pole.dot(t)).normalize(); out.k.copy(a).addScaledVector(t, x).addScaledVector(h, y); out.e.copy(a).addScaledVector(t, d); return out; }
  const J = { k: v(), e: v() }, seg = v();
  const st = {}; // 관성이 있는 움직임
  const spr = (k, goal, dt, w = 9, z = 0.75) => { const s = st[k] || (st[k] = { x: goal, v: 0 }); const n = Math.max(1, Math.ceil(dt / 0.012)), e = dt / n; for (let i = 0; i < n; i++) { s.v += (w * w * (goal - s.x) - 2 * z * w * s.v) * e; s.x += s.v * e; } return s.x; };
  // o: crouch 0~1.1, lean(+ 파도 쪽), turn -1~1(+ 위로), arms 0~1, grab 0~1, look(고개, 도), t, fall 0~1
  function pose(o, dt) {
    const c = spr('c', o.crouch, dt, 11, 0.62), ln = spr('l', o.lean, dt, 10), tw = spr('t', o.turn, dt, 8, 0.62), ar = spr('a', o.arms, dt, 7, 0.5), gb = spr('g', o.grab, dt, 12, 0.9), fl = o.fall || 0, T = o.t, sway = Math.sin(T * 1.7) * 0.012;
    const tilt = ln * 0.42, hy = 0.845 - 0.36 * c, hip = v(-0.075 + sway - 0.03 * tw, hy, -0.085 - 0.17 * c + hy * tilt);
    const yaw = (44 - 30 * tw + 5 * Math.sin(T * 0.9)) * D, bendX = (14 + 34 * c - 6 * tw + 14 * gb) * D;
    const Rh = rot((30 - 14 * tw) * D, (6 + 20 * c) * D, -tilt * 0.3), Rc = rot(yaw, bendX, -0.05 - 0.10 * tw), Rm = Rh.clone().slerp(Rc, 0.5), head = rot((o.look ?? 74) * D, (8 + 6 * c) * D, 0.05 * tw);
    const tq = new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), tilt * 0.55); for (const q of [Rh, Rc, Rm]) q.premultiply(tq);
    const HP = hip.clone().multiplyScalar(100); set('', Rh, HP); set('_Pelvis', Rh); set('_Spine', Rh); set('_Spine1', Rm); set('_Spine2', Rc); set('_Neck', Rc.clone().slerp(head, 0.45)); set('_Head', head);
    for (const [s, fx, fz, fy, kx, kz] of [['_L', 0.37, -0.075, 42, 0.62, 0.78], ['_R', -0.45, -0.095, 8, 0.02, 1.0]]) {
      const l = limb[s], foot = v(fx, 0.128 + (s === '_R' ? 0.004 : 0.0), fz).multiplyScalar(100); if (fl) foot.add(v(Math.sin(T * 9 + fx * 9) * 22 * fl, (18 + 14 * Math.sin(T * 7 + fx * 5)) * fl, -20 * fl));
      set(s + '_Thigh', R1.identity()); const pole = v(kx, 0.05, kz - 0.25 * c); ik(B[s + '_Thigh'].P, foot, l.l1, l.l2, pole, J);
      set(s + '_Thigh', basis(seg.subVectors(J.k, B[s + '_Thigh'].P), pole, R1).multiply(l.q1)); set(s + '_Calf', basis(seg.subVectors(J.e, J.k), pole, R2).multiply(l.q2)); set(s + '_Foot', rot((fy - (s === '_L' ? 14 : -14)) * D));
    }
    const sh = { L: v(0.16, 0.41, 0), R: v(-0.16, 0.41, 0) };
    for (const [s, sg] of [['_L', 1], ['_R', -1]]) {
      const l = limb[s]; set(s + '_Clavicle', Rc); set(s + '_UpperArm', R1.identity()); const A = B[s + '_UpperArm'].P, w1 = Math.sin(T * 2.3 + sg) * 0.02, w2 = Math.sin(T * 1.9 + sg * 2) * 0.02;
      const f = s === '_L' ? v(0.36 - 0.10 * Math.max(tw, 0), -0.20 + 0.22 * ar - 0.14 * Math.max(tw, 0) + w1, 0.20 + 0.20 * tw + w2) : v(-0.40 + 0.06 * tw, -0.10 + 0.24 * ar - 0.10 * Math.max(tw, 0) + w1, -0.10 + 0.30 * Math.max(tw, 0) + 0.10 * Math.min(tw, 0) + w2);
      if (fl) f.set(sg * 0.42, 0.25 + 0.2 * Math.sin(T * 8 + sg), 0.1 * sg); f.y -= ln * 0.10; const H = f.multiplyScalar(100).add(A); if (s === '_R' && gb > 0.01) H.lerp(v(-0.02, 0.05, 0.25).multiplyScalar(100), clamp(gb, 0, 1));
      const pole = s === '_L' ? v(0.25, -0.9, -0.45) : v(-0.35, -0.8, -0.55 + 0.5 * gb); ik(A, H, l.m1, l.m2, pole, J);
      set(s + '_UpperArm', basis(seg.subVectors(J.k, A), pole, R1).multiply(l.r1)); set(s + '_Forearm', basis(seg.subVectors(J.e, J.k), pole, R2).multiply(l.r2)); set(s + '_Hand', R2);
    }
    for (const f of fingers) f.o.quaternion.copy(f.q).multiply(qx.setFromAxisAngle(ax, -f.k * (0.6 + gb * 2)));
  }
  pose({ crouch: 0.4, lean: 0, turn: 0, arms: 0.5, grab: 0, t: 0 }, 1);
  return { root, pose, man, boardG, head: B['_Head'], hip: B[''], B };
}
