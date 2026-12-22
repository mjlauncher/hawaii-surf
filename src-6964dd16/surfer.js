// 서퍼: Microsoft Rocketbox 인물 모델(MIT)을 관절 계산으로 서핑 자세에 맞춘다.
// 로컬 축: +x 진행 방향, +y 위, +z 파도 쪽(가슴 방향). 왼발이 앞(레귤러).
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { BOARDS } from './boards.js';
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), D = Math.PI / 180;
function boardGeo({ L, W, nose, rock, th: TH, swallow }) { // 앞쪽이 +x
  const nx = 48, nz = 16, pos = [], uv = [], idx = [];
  for (const side of [1, -1]) for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const a = i / nx, x = (a - 0.5) * L, b = Math.sin((j / nz - 0.5) * Math.PI), tail = Math.min(1, Math.sqrt(a / 0.05 + 0.10)), w = W * Math.pow(Math.max(Math.sin(Math.PI * (0.20 + 0.80 * a)) , 0), nose) * tail, th = TH * Math.pow(Math.max(1 - b * b, 0), 0.42) * Math.min(1, w * 11);
    pos.push(x + (swallow && a < 0.09 ? (1 - Math.abs(b)) * (0.09 - a) * 1.7 : 0), rock * Math.pow(Math.max(a - 0.42, 0) / 0.58, 2.5) + 0.035 * Math.pow(Math.max(0.25 - a, 0) / 0.25, 2) + (side > 0 ? th * 0.75 : -th), b * w); uv.push(a, side > 0 ? 0.5 + 0.5 * (b * 0.5 + 0.5) : 0.5 * (b * 0.5 + 0.5));
  }
  const row = nz + 1, half = (nx + 1) * row;
  for (let k = 0; k < 2; k++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = k * half + i * row + j, b = a + row; k ? idx.push(a, b, a + 1, b, b + 1, a + 1) : idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function boardMap([base, tip, line, tail]) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 1024, 512);
  for (const y of [0, 256]) { const m = y + 128; g.save(); g.beginPath(); g.rect(0, y, 1024, 256); g.clip(); g.fillStyle = tip; g.beginPath(); g.moveTo(760, y); g.lineTo(1024, y); g.lineTo(1024, y + 256); g.lineTo(700, y + 256); g.fill(); g.fillStyle = line; g.beginPath(); g.moveTo(724, y); g.lineTo(760, y); g.lineTo(700, y + 256); g.lineTo(664, y + 256); g.fill(); g.fillStyle = tail; g.fillRect(0, y, 66, 256); g.fillStyle = 'rgba(120,84,48,.75)'; g.fillRect(0, m - 1.5, 1024, 3); g.restore(); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .22})`; const x = 120 + Math.random() * 600; g.beginPath(); g.arc(x, 50 + Math.random() * 156, 1 + Math.random() * 3.4, 0, 7); g.fill(); g.fillStyle = `rgba(90,80,60,${Math.random() * .07})`; g.beginPath(); g.arc(x + 3, 52 + Math.random() * 156, 1 + Math.random() * 3, 0, 7); g.fill(); }
  g.fillStyle = '#26292b'; g.fillRect(92, 58, 120, 140); g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 9; i++) g.fillRect(96 + i * 13, 62, 5, 132);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; return t;
}
const mB = new THREE.Matrix4(), a1 = v(), a2 = v(), a3 = v();
const basis = (d, p, q) => { a1.copy(d).normalize(); a2.copy(p).addScaledVector(a1, -p.dot(a1)).normalize(); a3.crossVectors(a1, a2); return q.setFromRotationMatrix(mB.makeBasis(a1, a2, a3)); };
const eu = new THREE.Euler(), rot = (y, x = 0, z = 0) => new THREE.Quaternion().setFromEuler(eu.set(x, y, z, 'YXZ'));

// 자세 표. h 골반 높이, hx·hz 골반 위치, hy·hb 골반 방향·숙임, cy·cb·cs 가슴 방향·숙임·옆 기울기, ly·lp 시선, L·R 어깨에서 손까지, fw 앞발 위치, bh 뒤꿈치 들기
// 반바지 무늬: 바탕, 잎, 밝은 잎, 허리띠
// 상의: 몸판, 소매, 옆선·깃 색(선형 값)과 소매 길이(가운데에서 cm). heat 는 대회에서 입는 조끼(고르는 목록에는 없다)
export const TOPS = {
  none: { name: '없음' }, navy: { name: '남색', c: [[.018, .045, .10], [.018, .045, .10], [.75, .72, .62]], l: 56 }, white: { name: '흰색', c: [[.72, .71, .67], [.62, .12, .06], [.62, .12, .06]], l: 56 }, black: { name: '검정', c: [[.012, .013, .015], [.012, .013, .015], [.02, .32, .34]], l: 56 },
  heat: { c: [[.86, .50, .035], [.86, .50, .035], [.03, .05, .08]], l: 31 },
};
export const SHORTS = {
  sea: { name: '바다', c: [[.035, .17, .27], [.05, .42, .46], [.85, .80, .68], [.80, .20, .08]] },
  sunset: { name: '노을', c: [[.42, .07, .05], [.80, .25, .06], [.92, .70, .36], [.05, .06, .12]] },
  leaf: { name: '숲', c: [[.03, .13, .07], [.09, .33, .13], [.80, .78, .52], [.75, .55, .10]] },
  ink: { name: '먹색', c: [[.022, .024, .03], [.05, .055, .065], [.55, .56, .58], [.55, .56, .58]] },
};
// 자축: 왼손(앞), 오른손(뒤)의 자리와 흔드는 폭. 두 팔 들기 · 앞손 치켜들기 · 뒷손 샤카 · 앞을 가리키기
const CHEER = [[[0.15, 0.56, 0.06, 0], [-0.05, 0.5, 0.06, 0]], [[0.2, 0.55, 0.05, 0.05], null], [null, [-0.22, 0.42, 0.3, 0.025]], [[0.55, 0.16, 0.05, 0.02], null]];
export const POSES = {
  trim:   { h: 0.63, hx: -0.04, hz: 0.01, hy: 34, hb: 17, cy: 56,  cb: 27, cs: 0,   ly: 80,  lp: 13,  L: [0.43, -0.20, 0.20],  R: [-0.39, -0.03, 0.04],  fw: 0, bh: 6 },
  bottom: { h: 0.56, hx: 0.02,  hz: 0.02, hy: 46, hb: 20, cy: 74,  cb: 34, cs: 8,   ly: 58,  lp: -16, L: [0.40, 0.12, 0.34],   R: [-0.20, -0.50, 0.34],  fw: 0, bh: 16 },
  snap:   { h: 0.66, hx: -0.16, hz: -0.02, hy: 24, hb: 8, cy: 98,  cb: 20, cs: -14, ly: 112, lp: 22,  L: [0.20, 0.06, -0.48],  R: [0.16, 0.20, 0.44],    fw: 0, bh: 0 },
  cut:    { h: 0.54, hx: -0.10, hz: -0.02, hy: 40, hb: 16, cy: 92, cb: 28, cs: -10, ly: 124, lp: 14,  L: [0.30, -0.26, -0.40], R: [-0.10, 0.34, 0.34],   fw: 0, bh: 0 },
  tube:   { h: 0.47, hx: 0.00,  hz: 0.00, hy: 40, hb: 26, cy: 60,  cb: 44, cs: 0,   ly: 86,  lp: 2,   L: [0.50, -0.02, 0.10],  R: [-0.30, -0.12, 0.46],  fw: 0.06, bh: 14 },
  tuck:   { h: 0.37, hx: 0.06,  hz: 0.02, hy: 44, hb: 34, cy: 66,  cb: 54, cs: 0,   ly: 84,  lp: -2,  L: [0.56, -0.16, 0.06],  R: [0.02, -0.24, 0.40],   fw: 0.06, bh: 10 },
  stall:  { h: 0.62, hx: -0.12, hz: 0.00, hy: 34, hb: 14, cy: 66,  cb: 22, cs: -4,  ly: 80,  lp: 6,   L: [0.40, -0.22, 0.12],  R: [-0.34, 0.02, 0.50],   fw: 0.04, bh: 14 },
  drop:   { h: 0.60, hx: -0.18, hz: 0.00, hy: 34, hb: 10, cy: 52,  cb: 16, cs: 0,   ly: 74,  lp: 26,  L: [0.44, 0.10, 0.22],   R: [-0.42, 0.24, -0.10],  fw: 0, bh: 0 },
  air:    { h: 0.48, hx: -0.02, hz: 0.02, hy: 26, hb: 22, cy: 56,  cb: 30, cs: 0,   ly: 84,  lp: 26,  L: [0.36, 0.26, -0.26],  R: [-0.40, 0.22, 0.02],   fw: 0, bh: 0 },
  float:  { h: 0.68, hx: -0.02, hz: 0.00, hy: 26, hb: 10, cy: 58,  cb: 16, cs: 0,   ly: 80,  lp: 20,  L: [0.44, 0.24, 0.12],   R: [-0.44, 0.22, 0.00],   fw: 0, bh: 0 },
};

export async function createSurfer(touch) {
  const L = new THREE.TextureLoader(), tx = async (n, srgb) => { const t = await L.loadAsync('assets/' + n); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; };
  const [glb, bc, bn, hc, hn] = await Promise.all([new GLTFLoader().loadAsync('assets/surfer.glb'), tx('surfer_body.jpg', 1), tx('surfer_body_n.jpg'), tx('surfer_head.jpg', 1), tx('surfer_head_n.jpg')]);
  const root = new THREE.Group(), man = new THREE.Group(), boardG = new THREE.Group(); root.add(boardG, man);
  // 보드
  const B0 = BOARDS.short, board = new THREE.Mesh(boardGeo(B0.shape), new THREE.MeshPhysicalMaterial({ map: boardMap(B0.art), color: 0xdcdcdc, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08 })); boardG.add(board);
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.quadraticCurveTo(-0.03, -0.09, -0.10, -0.115); fin.quadraticCurveTo(-0.085, -0.05, -0.10, 0); const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.006, bevelEnabled: false }), fm = new THREE.MeshStandardMaterial({ color: 0x16323c, roughness: 0.3 });
  const fins = new THREE.Group(); boardG.add(fins);
  function setBoard(c) { boardG.userData.L = c.shape.L; // 보드를 바꾼다: 모양, 그림, 핀
    board.geometry.dispose(); board.geometry = boardGeo(c.shape); board.material.map.dispose(); board.material.map = boardMap(c.art); fins.clear(); const e = c.shape.L / 2, set = { 1: [[-e + 0.34, 0, 0, 1.7]], 2: [[-e + 0.26, 0.11, 0.05, 1.25], [-e + 0.26, -0.11, -0.05, 1.25]], 3: [[-e + 0.22, 0, 0, 1], [-e + 0.36, 0.13, 0.09, 1], [-e + 0.36, -0.13, -0.09, 1]] }[c.shape.fins];
    for (const [x, z, r, k] of set) { const f = new THREE.Mesh(fg, fm); f.position.set(x, -0.005, z); f.rotation.y = r; f.scale.setScalar(k); fins.add(f); }
  }
  setBoard(B0);
  // 몸
  const g = glb.scene, wet = { envMapIntensity: 1.0 }, sm = []; g.traverse(o => { if (o.isSkinnedMesh) sm.push(o); });
  const skinB = new THREE.MeshPhysicalMaterial({ map: bc, normalMap: bn, roughness: 0.46, clearcoat: touch ? 0 : 0.35, clearcoatRoughness: 0.28, color: 0xf2d2b4, ...wet }), skinH = new THREE.MeshPhysicalMaterial({ map: hc, normalMap: hn, roughness: 0.48, clearcoat: touch ? 0 : 0.25, clearcoatRoughness: 0.3, color: 0xf2d2b4, ...wet });
  const top = { uT: { value: 0 }, uTl: { value: 56 }, uT0: { value: new THREE.Color() }, uT1: { value: new THREE.Color() }, uT2: { value: new THREE.Color() } }, setTop = k => { const c = TOPS[k]?.c; top.uT.value = c ? 1 : 0; if (c) { c.forEach((v, i) => top['uT' + i].value.setRGB(...v)); top.uTl.value = TOPS[k].l; } };
  // 젖은 피부: 물이 흘러 매끈한 곳과 마른 곳이 섞여 번들거림이 고르지 않다
  for (const m of [skinB, skinH]) m.onBeforeCompile = h => { const body = m === skinB; if (body) Object.assign(h.uniforms, top); h.vertexShader = 'varying vec3 vSk; uniform float uT, uTl;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSk=position;' + (body ? ' transformed+=objectNormal*.45*uT*step(97.,position.z)*step(abs(position.x),uTl);' : '')); h.fragmentShader = 'varying vec3 vSk; uniform float uT, uTl; uniform vec3 uT0, uT1, uT2;\n' + h.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        { vec3 q=vSk*vec3(.55,.20,.55); float n=sin(q.x*1.7+sin(q.y*2.3+q.z)*1.6)*sin(q.z*1.9+sin(q.x*1.3-q.y*1.1)*1.7); n+=.5*sin(q.x*4.3+q.y*2.1+2.*sin(q.z*3.7))*sin(q.y*5.1+q.z*3.3); roughnessFactor=mix(.50,.20,smoothstep(-.10,.75,n)); diffuseColor.rgb*=mix(1.,.90,smoothstep(-.1,.75,n)); }` + (body ? `
        if(uT>.5){ float ax=abs(vSk.x), neck=length(vec2(vSk.x/7.6,(vSk.y+1.)/7.2)), m=step(98.,vSk.z)*step(ax,uTl)*step(vSk.z,155.5+min(ax*.0,0.)); if(vSk.z>150.) m*=step(1.02,neck)+step(vSk.z,152.5); if(m>.5){ float arm=smoothstep(18.6,19.4,ax-(vSk.z-138.)*.10), side=smoothstep(3.4,3.0,abs(vSk.y+1.))*(1.-arm)*step(11.5,ax), cuff=smoothstep(uTl-2.2,uTl-1.9,ax), col=step(150.8,vSk.z)*(1.-arm); vec3 k=mix(uT0,uT1,arm); k=mix(k,uT2,max(max(side,cuff),col)); k*=.93+.07*sin(vSk.z*1.9+sin(vSk.x*.5)*2.)*sin(vSk.x*.7+vSk.y*.9); diffuseColor.rgb=k; roughnessFactor=mix(.62,.40,smoothstep(-.2,.6,sin(vSk.x*.21+vSk.z*.13)*sin(vSk.z*.19-vSk.y*.2))); } }` : '')).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #ifdef USE_ENVMAP
        { vec3 up=getIBLIrradiance(normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz))*BRDF_Lambert(material.diffuseColor); reflectedLight.indirectDiffuse=max(reflectedLight.indirectDiffuse,up*vec3(.46,.36,.32)); }
        #endif`); }; // 접힌 살도 새까매지지 않는다: 피부 속으로 스며든 빛
  g.updateMatrixWorld(true); const isHead = o => (o.material.name || '') === 'head'; for (const o of sm) { o.material = isHead(o) ? skinH : skinB; o.frustumCulled = false; }
  const dye = { uD0: { value: new THREE.Color() }, uD1: { value: new THREE.Color() }, uD2: { value: new THREE.Color() }, uD3: { value: new THREE.Color() } }, setShorts = k => (SHORTS[k] || SHORTS.sea).c.forEach((c, i) => dye['uD' + i].value.setRGB(...c)); setShorts('sea');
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
      Object.assign(h.uniforms, dye); h.vertexShader = 'attribute vec3 aB; varying vec3 vB;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB=aB;');
      h.fragmentShader = 'varying vec3 vB; uniform vec3 uD0, uD1, uD2, uD3;\n' + h.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if(vB.y<56.5+.6*sin(vB.x*1.3+vB.z)||vB.y>98.5) discard; float hem=smoothstep(57.6,57.9,vB.y); float wb=smoothstep(95.4,95.7,vB.y); vec3 cl=uD0; float leaf=sin(vB.x*.62+sin(vB.y*.31)*2.2)*sin(vB.y*.47+sin(vB.z*.42+vB.x*.2)*1.9); cl=mix(cl,uD1,smoothstep(.25,.33,leaf)); cl=mix(cl,uD2,smoothstep(.62,.68,leaf)*.8); cl=mix(cl,uD3,wb); cl*=mix(.6,1.,hem); cl*=.86+.14*sin(vB.x*3.+vB.y*.6)*sin(vB.z*2.6); diffuseColor.rgb=cl;`);
    };
    const t = new THREE.SkinnedMesh(c, m); t.bind(o.skeleton, o.bindMatrix); t.position.copy(o.position); t.quaternion.copy(o.quaternion); t.scale.copy(o.scale); t.frustumCulled = false; o.parent.add(t); sm.push(t);
  }
  for (const o of [...sm, board]) { o.castShadow = true; o.receiveShadow = true; }
  const hard = new THREE.MeshDepthMaterial(); board.customDepthMaterial = hard; // 뼈가 없는 것들의 그림자 재질. 몸과 나눠 써야 매 프레임 다시 설정하지 않는다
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
  // ── 동작 ──
  // 물리 엔진이 준 힘(하중, 옆 힘, 앞뒤 힘)으로 무게중심을 잡고, 기술마다 다른 몸짓을 섞은 뒤, 관성이 있는 용수철로 이어 준다.
  const st = {}, keys = Object.keys(POSES.trim);
  const spr = (k, goal, dt, w = 9, z = 0.75, kick = 0) => { const s = st[k] || (st[k] = { x: goal, v: 0 }); const n = Math.max(1, Math.ceil(dt / 0.012)), e = dt / n; for (let i = 0; i < n; i++) { s.v += (w * w * (goal - s.x) - 2 * z * w * s.v + kick) * e; s.x += s.v * e; } return s.x; };
  const cur = {}, W = {}, sum = {}, qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), X1 = v(1, 0, 0), Rp = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(0, 0, -1), v(1, 0, 0), v(0, -1, 0))); // 엎드림: 머리가 앞, 가슴이 아래
  const LEG = (limb._L.l1 + limb._L.l2) * 0.985, footP = { _L: v(), _R: v() };
  let still = false;
  function snap() { for (const k in st) delete st[k]; }
  // o: w {자세 이름: 비중}, lean 보드 위에서 몸이 기우는 각(rad, + 파도 쪽), load 하중(중력의 배수), pump 0~1 과 pumpT, impact, wob, prone 0~1, stroke, grab 0~1, mute, claim, t, look 보정
  function pose(o, dt) {
    let tot = 0; for (const k in o.w) tot += o.w[k]; for (const k of keys) { const b = POSES.trim[k], arr = Array.isArray(b); if (arr) { const r = sum[k] || (sum[k] = [0, 0, 0]); r[0] = r[1] = r[2] = 0; } else sum[k] = 0; }
    const add = (P, w) => { for (const k of keys) { const x = P[k]; if (Array.isArray(x)) for (let i = 0; i < 3; i++) sum[k][i] += x[i] * w; else sum[k] += x * w; } };
    const nrm = Math.max(tot, 1); for (const k in o.w) if (o.w[k] > 0.001) add(POSES[k], o.w[k] / nrm); if (tot < 1) add(POSES.trim, 1 - tot);
    const T = o.t, wob = o.wob || 0, pr = o.prone || 0, gt = clamp((o.grab || 0) * 1.7, 0, 1), gl = spr('gl', o.mute ? gt : 0, dt, 15, 0.9), gr = spr('gr', o.mute ? 0 : gt, dt, 15, 0.9), gb = Math.max(gl, gr), cl = spr('cl', o.claim || 0, dt, 9, 0.6), ph = o.pumpT * 6.2, pu = (o.pump || 0) * (1 - pr);
    const calm = clamp(1 - tot, 0, 1) * (1 - pr) + 0.45 * clamp((o.w.tube || 0) + (o.w.tuck || 0) + (o.w.stall || 0), 0, 1), nz = (a, b) => Math.sin(o.t * a + b) * 0.6 + Math.sin(o.t * a * 1.73 + b * 2.1) * 0.4;
    if (calm > 0.01) { sum.h += calm * 0.045 * nz(0.83, 1.3); sum.hz += calm * 0.03 * nz(1.07, 0.4); sum.hx += calm * 0.035 * nz(0.71, 2.2); sum.cy += calm * 11 * nz(0.62, 0.9); sum.cb += calm * 6 * nz(0.77, 3.1); sum.cs += calm * 5 * nz(1.13, 1.9); sum.hy += calm * 6 * nz(0.55, 2.7); { const g = nz(0.37, 4.2); sum.ly += calm * (g > 0.45 ? 26 * (g - 0.45) / 0.55 : g < -0.5 ? 46 * (g + 0.5) : 0); } }
    // 보드를 잡을 때: 무릎을 가슴까지 접고 상체를 발가락 쪽 가장자리로 숙인다
    if (gb > 0.01) { const m = (k, x) => { sum[k] += (x - sum[k]) * clamp(gt + gb * 0.5, 0, 1); }; m('h', 0.28); m('cb', 76); m('cy', gl > gr ? 40 : 14); m('cs', gl > gr ? 14 : -14); m('hb', 38); m('hy', 22); m('hz', -0.05); m('lp', 2); }
    // 하중이 걸리면 무릎이 눌리고, 가벼워지면 펴진다
    const h = clamp(spr('h', sum.h + pu * 0.11 * Math.sin(ph) - pu * 0.03 - 0.05 * wob, dt, 11 + 7 * gt, 0.58 + 0.2 * gt, -((o.load - 1) * 6.5 + (o.impact || 0) * 34)), 0.34, 0.88);
    for (const k of ['hx', 'hz', 'hy', 'hb', 'cy', 'cb', 'cs', 'ly', 'lp', 'fw', 'bh']) cur[k] = spr(k, sum[k], dt, (k[0] === 'c' ? 8.5 : k[0] === 'l' ? 11 : 9.5) * (1 + 0.8 * gt), k[0] === 'c' ? 0.62 + 0.2 * gt : 0.78);
    const lean = spr('lean', o.lean, dt, 12, 0.7) + wob * 0.16 * Math.sin(T * 7.3), low = clamp((0.80 - h) / 0.4, 0, 1), c = Math.cos(lean), s = Math.sin(lean), br = Math.sin(T * 1.6) * 0.006, tip = spr('tip', o.tip || 0, dt, 9, 0.75);
    const hip = v(cur.hx + h * 0.42 * Math.sin(tip) + wob * 0.05 * Math.sin(T * 5.1), 0.05 + h * c + br, cur.hz * (1 - low * 0.2) - 0.05 - 0.10 * low + h * s * 0.92);
    const cb = cur.cb + 20 * low + pu * 9 * Math.cos(ph + 0.6), cy = cur.cy + pu * 9 * Math.sin(ph + 0.4) + wob * 14 * Math.sin(T * 6.1), hb = cur.hb + 10 * low;
    const Rh = rot(cur.hy * D, hb * D, -s * 0.10), Rc = rot(cy * D, cb * D, cur.cs * D + wob * 0.2 * Math.sin(T * 5.7)), head = rot((cur.ly + (o.look || 0)) * D, cur.lp * D, -s * 0.12);
    qa.setFromAxisAngle(X1, lean * 0.62); Rh.premultiply(qa); qa.setFromAxisAngle(X1, lean * 0.50); Rc.premultiply(qa); qa.setFromAxisAngle(X1, lean * 0.12); head.premultiply(qa);
    qb.setFromAxisAngle(v(0, 0, 1), -tip * 0.55); Rh.premultiply(qb); qb.setFromAxisAngle(v(0, 0, 1), -tip * 0.85); Rc.premultiply(qb); qb.setFromAxisAngle(v(0, 0, 1), -tip * 0.4); head.premultiply(qb);
    // 엎드려 젓기 → 일어서기
    const stroke = o.stroke || 0, plant = Math.sin(Math.PI * clamp(1 - pr, 0, 1));
    if (pr > 0.001) { const e = pr * pr * (3 - 2 * pr), arch = rot(0, 0, 0); hip.lerp(v(-0.30, 0.17, 0), e); hip.y += plant * 0.16; Rh.slerp(Rp, e); qb.setFromAxisAngle(v(0, 0, 1), 0.36 + 0.10 * plant); arch.copy(qb).multiply(Rp); qa.setFromAxisAngle(X1, -Math.sin(stroke) * 0.13); arch.premultiply(qa); Rc.slerp(arch, e); qb.setFromAxisAngle(v(0, 0, 1), 1.25); arch.copy(qb).multiply(Rp); head.slerp(arch, e); }
    // 발은 데크에 붙어 있다. 다리가 닿지 않으면 골반을 내린다
    for (const [k, fx, fz] of [['_L', 0.37 + cur.fw, -0.075], ['_R', -0.45, -0.095]]) { const F = footP[k].set(fx, 0.128, fz); if (pr > 0.001) { const sd = k === '_L' ? 1 : -1, e = clamp(pr * 1.7 - (k === '_L' ? 0.66 : 0.36), 0, 1); F.lerp(v(-1.14, 0.17, -0.09 * sd), e); F.y += 0.17 * Math.sin(Math.PI * e); } if (o.tuck) F.y += 0; }
    const hj = v(); for (let it = 0; it < 3; it++) for (const k of ['_L', '_R']) { hj.set(k === '_L' ? 0.09 : -0.09, -0.03, 0).applyQuaternion(Rh).add(hip); t.subVectors(footP[k], hj); const d = t.length(), m = LEG / 100; if (d > m) hip.addScaledVector(t, (d - m) / d); }
    const Rm = Rh.clone().slerp(Rc, 0.5), HP = hip.clone().multiplyScalar(100); set('', Rh, HP); set('_Pelvis', Rh); set('_Spine', Rh.clone().slerp(Rc, 0.2)); set('_Spine1', Rm); set('_Spine2', Rc); set('_Neck', Rc.clone().slerp(head, 0.45)); set('_Head', head);
    for (const [k, fy, kx, kz] of [['_L', 42, 0.62, 0.78], ['_R', 8, 0.02 + 0.25 * low, 1.0]]) {
      const l = limb[k], foot = J2.copy(footP[k]).multiplyScalar(100); set(k + '_Thigh', R1.identity()); const pole = v(kx, 0.05, kz - 0.25 * low); if (pr > 0.4) pole.set(0, -1, 0.1);
      ik(B[k + '_Thigh'].P, foot, l.l1, l.l2, pole, J); set(k + '_Thigh', basis(seg.subVectors(J.k, B[k + '_Thigh'].P), pole, R1).multiply(l.q1)); set(k + '_Calf', basis(seg.subVectors(J.e, J.k), pole, R2).multiply(l.q2));
      const fr = rot((fy - (k === '_L' ? 14 : -14)) * D, k === '_R' ? cur.bh * D : 0); if (pr > 0.3) { qb.setFromAxisAngle(v(0, 0, 1), -1.9); fr.slerp(qb.multiply(Rp), clamp((pr - 0.3) * 2, 0, 1)); } set(k + '_Foot', fr);
    }
    for (const [k, sg] of [['_L', 1], ['_R', -1]]) {
      const l = limb[k], P = k === '_L' ? sum.L : sum.R, f = v(); set(k + '_Clavicle', Rc); set(k + '_UpperArm', R1.identity()); const A = B[k + '_UpperArm'].P;
      f.set(P[0], P[1], P[2]); f.y += pu * 0.20 * Math.sin(ph + 0.9 + (sg > 0 ? 0 : 0.5)); f.x += pu * 0.10 * Math.cos(ph) * sg; f.x += 0.012 * Math.sin(T * 1.3 + sg); f.y += 0.014 * Math.sin(T * 1.9 + sg * 2); if (calm > 0.01) { f.x += calm * 0.07 * nz(0.91, sg * 1.4); f.y += calm * 0.11 * nz(0.74, sg * 2.3 + 1); f.z += calm * 0.09 * nz(1.03, sg * 0.8 + 3); }
      if (wob > 0.02) f.add(v(0.10 * Math.sin(T * 8 + sg), 0.34 + 0.20 * Math.sin(T * 9.1 + sg * 1.7), 0.18 * Math.cos(T * 7.4 + sg)).multiplyScalar(wob)); if (cl > 0.01) { const K = CHEER[o.cheer || 0][sg > 0 ? 0 : 1]; if (K) f.lerp(v(K[0], K[1] + K[3] * Math.sin(T * 9), K[2]), cl); }
      f.y -= (o.impact || 0) * 0.05; for (const [i, ax] of ['x', 'y', 'z'].entries()) f[ax] = spr(k + i, f[ax], dt, 8.2, 0.52);
      f.applyQuaternion(qa.setFromAxisAngle(X1, lean * 0.42)); const H = f.multiplyScalar(100).add(A);
      if (pr > 0.001) { // 팔 젓기, 그다음 두 손으로 데크 짚기
        const a = stroke + (sg > 0 ? 0 : Math.PI), pd = v(0.28 + 0.46 * Math.cos(a), Math.max(-0.16, 0.10 - 0.30 * Math.sin(a)), -sg * (0.36 - 0.05 * Math.sin(a))), hold = v(0.02, 0.09, -sg * 0.21), m = clamp(o.push || 0, 0, 1); pd.lerp(hold, m); H.lerp(pd.multiplyScalar(100), clamp(pr * 2.6, 0, 1)); }
      const gh = k === '_L' ? gl : gr; if (gh > 0.01) H.lerp(v(k === '_L' ? 0.10 : -0.04, 0.05, 0.25).multiplyScalar(100), clamp(gh, 0, 1)); // 잡는 손은 손마다 따로 풀린다
      const pole = k === '_L' ? v(0.25, -0.9, -0.45) : v(-0.35, -0.8, -0.55 + 0.5 * gb); if (pr > 0.3) pole.set(-0.5, 0.8, -sg * 0.6); if (cl > 0.3 && CHEER[o.cheer || 0][sg > 0 ? 0 : 1]) pole.set(sg * 0.8, -0.2, -0.3); ik(A, H, l.m1, l.m2, pole, J);
      set(k + '_UpperArm', basis(seg.subVectors(J.k, A), pole, R1).multiply(l.r1)); set(k + '_Forearm', basis(seg.subVectors(J.e, J.k), pole, R2).multiply(l.r2)); set(k + '_Hand', R2);
    }
    for (const f of fingers) f.o.quaternion.copy(f.q).multiply(qx.setFromAxisAngle(ax, -f.k * (0.6 + gb * 2 + cl)));
  }
  const J2 = v();
  // ── 몸 물리 ── ragdoll.js 가 계산한 관절 위치(미터, man 좌표)에 뼈대를 맞춘다
  const jt = { hip: '_Pelvis', chest: '_Neck', head: '_Head', shL: '_L_UpperArm', shR: '_R_UpperArm', elL: '_L_Forearm', elR: '_R_Forearm', haL: '_L_Hand', haR: '_R_Hand', hiL: '_L_Thigh', hiR: '_R_Thigh', knL: '_L_Calf', knR: '_R_Calf', anL: '_L_Foot', anR: '_R_Foot' };
  const readJoints = () => { const o = {}; for (const k in jt) o[k] = B[jt[k]].P.clone().multiplyScalar(0.01); return o; };
  const Mx = new THREE.Matrix4(), e1 = v(), e2 = v(), e3 = v(), frameQ = (side, up, q) => { e2.copy(up).normalize(); e1.copy(side).addScaledVector(e2, -side.dot(e2)).normalize(); e3.crossVectors(e1, e2); return q.setFromRotationMatrix(Mx.makeBasis(e1, e2, e3)); };
  function fromJoints(p) {
    const cen = (a, b) => v().addVectors(p[a], p[b]).multiplyScalar(0.5), hc = cen('hiL', 'hiR'), sc = cen('shL', 'shR'), upv = v().subVectors(sc, hc), Rh = frameQ(v().subVectors(p.hiL, p.hiR), upv, new THREE.Quaternion()), Rc = frameQ(v().subVectors(p.shL, p.shR), upv, new THREE.Quaternion()), front = v(0, 0, 1).applyQuaternion(Rh), back = v(0, 0, -1).applyQuaternion(Rc), Hd = frameQ(v().subVectors(p.shL, p.shR), v().subVectors(p.head, sc), new THREE.Quaternion());
    set('', Rh, v().copy(hc).addScaledVector(v(0, 1, 0).applyQuaternion(Rh), 0.03).multiplyScalar(100)); set('_Pelvis', Rh); set('_Spine', Rh.clone().slerp(Rc, 0.2)); set('_Spine1', Rh.clone().slerp(Rc, 0.5)); set('_Spine2', Rc); set('_Neck', Rc.clone().slerp(Hd, 0.5)); set('_Head', Hd);
    for (const k of ['L', 'R']) { const l = limb['_' + k], b1 = '_' + k; set(b1 + '_Thigh', basis(seg.subVectors(p['kn' + k], p['hi' + k]), front, R1).multiply(l.q1)); set(b1 + '_Calf', basis(seg.subVectors(p['an' + k], p['kn' + k]), front, R2).multiply(l.q2)); set(b1 + '_Foot', R2.clone().multiply(l.q2.clone().invert()).multiply(l.q2));
      set(b1 + '_Clavicle', Rc); set(b1 + '_UpperArm', basis(seg.subVectors(p['el' + k], p['sh' + k]), back, R1).multiply(l.r1)); set(b1 + '_Forearm', basis(seg.subVectors(p['ha' + k], p['el' + k]), back, R2).multiply(l.r2)); set(b1 + '_Hand', R2); }
  }
  pose({ w: {}, lean: 0, load: 1, pumpT: 0, t: 0 }, 1);
  return { root, hard, setBoard, setShorts, setTop, pose, snap, man, boardG, board, readJoints, fromJoints, head: B['_Head'], hip: B[''], B };
}
