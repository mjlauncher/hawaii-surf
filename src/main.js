import * as THREE from '../vendor/three.module.js';
import { C, PERIOD, clamp, mix, ss, face, faceLen, params, surfaceY, barrelLen, bend, W, setShape } from './wave.js';
import { Ride, RIDE } from './ride.js';
import { SPOTS } from './spots.js';
import { createInput } from './input.js';
import { createSurfer } from './surfer.js';
import * as T from './textures.js';
import { createAudio } from './audio.js';
import { common, oceanVert, oceanFrag } from './shaders.js';
import { createSky } from './sky.js';
import { createIsland } from './island.js';
import { createPost } from './post.js';

const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches;
const box = $('game'), canvas = $('c');
const fail = m => { $('err').textContent = m; $('err').style.display = 'flex'; };
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch { fail('이 브라우저에서는 3D 화면을 열 수 없습니다. 최신 버전의 Chrome 또는 Safari로 열어 주세요.'); throw new Error('no webgl2'); }
renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('화면이 중단되었습니다. 페이지를 새로고침해 주세요.'); });

const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 2, 0.2, 26000);
const sun = new THREE.Vector3(0.711, 0.530, 0.462).normalize();
const U = { uSun: { value: sun }, uSunCol: { value: new THREE.Color(3.0, 2.62, 2.08) }, tSky: { value: null }, uTime: { value: 0 }, uH: { value: 3 }, uCurlX: { value: 0 }, uCt: { value: 0 },
  uB0: { value: new THREE.Vector3(0, -99, 0) }, uB1: { value: new THREE.Vector3(0, -98, 0) }, uBd: { value: new THREE.Vector3(0, -99, 0) }, uBf: { value: new THREE.Vector3(1, 0, 0) },
  uS1: { value: new THREE.Vector4(3, 42, 35, 170) }, uS2: { value: new THREE.Vector4(1.3, 1.1, 0.09, 0.4) }, uLag: { value: new THREE.Vector4(6, 260, 0, 0) }, uDeep: { value: new THREE.Vector3() }, uShal: { value: new THREE.Vector3() }, uFlip: { value: 1 } };
const an = Math.min(touch ? 2 : 4, renderer.capabilities.getMaxAnisotropy()); // 높이면 선명하지만 급격히 느려진다
U.tRip = { value: T.ripples(an, touch ? 256 : 512) }; U.tFoam = { value: T.foam(touch ? 1 : 2) };

// ── 바다: 뒷바다부터 파도, 앞바다까지 한 장의 그물 ──
function oceanGeo(q) {
  const rows = [], cols = [], [a, b, d, f, half] = q, add = (seg, n) => { for (let i = 0; i <= n; i++) rows.push([seg, i / n]); };
  for (let i = a; i >= 0; i--) rows.push([0, i / a]); add(1, b); add(2, b); add(3, d); add(4, f);
  const k = Math.log(8000 / 9) / half; for (let i = -half; i <= half; i++) cols.push(3 + Math.sign(i) * 9 * (Math.exp(Math.abs(i) * k) - 1));
  const R = rows.length, S = cols.length, pos = new Float32Array(R * S * 3), seg = new Float32Array(R * S), t = new Float32Array(R * S), idx = new Uint32Array((R - 1) * (S - 1) * 6);
  let i = 0, o = 0;
  for (const [sg, tt] of rows) for (const s of cols) { pos[i * 3] = s; seg[i] = sg; t[i++] = tt; }
  for (let r = 0; r < R - 1; r++) for (let c = 0; c < S - 1; c++) { const p = r * S + c; idx.set([p, p + 1, p + S, p + 1, p + S + 1, p + S], o); o += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeg', new THREE.BufferAttribute(seg, 1)); g.setAttribute('aT', new THREE.BufferAttribute(t, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
const ocean = new THREE.Mesh(oceanGeo(touch ? [64, 12, 36, 52, 120] : [76, 16, 48, 60, 160]), new THREE.ShaderMaterial({ uniforms: U, vertexShader: oceanVert, fragmentShader: oceanFrag, side: THREE.DoubleSide }));
ocean.frustumCulled = false; scene.add(ocean);

// ── 하늘·섬·서퍼 (실사 자료) ──
const islands = {}; function loadIsland(k) { return islands[k] ||= createIsland(U, k, SPOTS[k].land).catch(e => { delete islands[k]; throw e; }); }
let sky, island, surfer, spot = SPOTS[location.hash.slice(1)] ? location.hash.slice(1) : 'waikiki'; const post = createPost(renderer, touch);
const input = createInput(box, $('go'), () => box.classList.contains('rot'));
try {
  sky = await createSky(renderer, U); scene.add(sky.dome); scene.environmentIntensity = 1.15;
  [island, surfer] = await Promise.all([loadIsland(spot), createSurfer(touch)]);
} catch (e) { fail('화면 자료를 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.'); throw e; }
scene.add(surfer.root);
const dl = new THREE.DirectionalLight(new THREE.Color(1, 0.88, 0.72), 4.3); dl.castShadow = true; dl.shadow.mapSize.setScalar(touch ? 512 : 1024); Object.assign(dl.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 1, far: 14 }); dl.shadow.bias = -0.0012; dl.shadow.normalBias = 0.012; dl.shadow.radius = 2.5; scene.add(dl, dl.target);
// 파도 모양, 물빛, 햇빛, 풍경을 고른 스팟으로 바꾼다
function applySpot(k, isl) {
  const c = SPOTS[k], h = c.shape, l = c.look; if (island) scene.remove(island); island = isl; spot = k; scene.add(isl);
  setShape(h); Object.assign(RIDE, { spit: false }, c.ride); U.uS1.value.set(h.Lb, h.st, h.h0, h.h1); U.uS2.value.set(h.thr, h.wd, h.lip, h.hmin);
  U.uLag.value.set(...l.lagoon); U.uDeep.value.set(...l.deep); U.uShal.value.set(...l.shal); U.uFlip.value = l.flip; U.uSunCol.value.setRGB(...l.sun); dl.color.setRGB(1, 0.88 * l.sun[1] / l.sun[0] / 0.873, 0.72 * l.sun[2] / l.sun[0] / 0.693);
  scene.environment = sky.light();
}

// ── 항적 ──
const TN = 90, trail = [], tPos = new Float32Array(TN * 9), tA = new Float32Array(TN * 3), tUv = new Float32Array(TN * 6), tGeo = new THREE.BufferGeometry();
{ const idx = []; for (let i = 0; i < TN - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } tGeo.setIndex(idx); }
tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); tGeo.setAttribute('aA', new THREE.BufferAttribute(tA, 1)); tGeo.setAttribute('aUv', new THREE.BufferAttribute(tUv, 2));
const tMesh = new THREE.Mesh(tGeo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
  vertexShader: 'attribute float aA; attribute vec2 aUv; varying float vA; varying vec2 vU; void main(){ vA=aA; vU=aUv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
  fragmentShader: `precision highp float; varying float vA; varying vec2 vU; uniform sampler2D tFoam; ${common} void main(){ float t=texture2D(tFoam,vU/1.3).r*.5+texture2D(tFoam,vU.yx/3.3).r*.3+texture2D(tFoam,vU/8.).g*.2; float a=smoothstep(1.-vA,1.42-vA,t+.05)*smoothstep(0.,.35,vA); gl_FragColor=vec4(uSunCol*.30+vec3(.36,.50,.66)*.62,a*.92);
  }` })); tMesh.frustumCulled = false; tMesh.renderOrder = 6; scene.add(tMesh);

// ── 물보라 입자 ──
const PN = touch ? 3200 : 9000, P = { p: new Float32Array(PN * 3), v: new Float32Array(PN * 3), a: new Float32Array(PN * 2), life: new Float32Array(PN), max: new Float32Array(PN), size: new Float32Array(PN), g: new Float32Array(PN), k: 0 };
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(P.p, 3)); pGeo.setAttribute('aS', new THREE.BufferAttribute(P.a, 2)); pGeo.setAttribute('aV', new THREE.BufferAttribute(P.v, 3));
const pMat = new THREE.ShaderMaterial({ uniforms: { ...U, tPuff: { value: T.puff() }, uPx: { value: 500 } }, transparent: true, depthWrite: false,
  vertexShader: `attribute vec2 aS; attribute vec3 aV; uniform float uPx; uniform vec3 uSun; varying float vA,vB,vE,vS; varying vec4 vR; varying vec2 vD;
    void main(){ vS=aS.x; float h=float(gl_VertexID)*2.399; vR=vec4(cos(h),sin(h),fract(h*.37),smoothstep(.06,.2,aS.x)); vec4 q=viewMatrix*vec4(position,1.); vec2 sv=(viewMatrix*vec4(aV,0.)).xy; float l=length(sv); vD=l>.01?sv/l:vec2(1.,0.); vE=clamp(l*.16,0.,1.);
      vA=aS.y*smoothstep(.5,2.6,-q.z); vB=max(dot(normalize(position-cameraPosition),uSun),0.); gl_Position=projectionMatrix*q; { vec4 pb=projectionMatrix*(q+vec4(0.,0.,min(aS.x*.7,-q.z*.5),0.)); gl_Position.z=pb.z/pb.w*gl_Position.w; } float sz=aS.x*mix(2.4,1.25,vR.w)*uPx/max(-q.z,.3); vA*=min(1.,sz/1.6); gl_PointSize=clamp(sz,1.6,420.); }`,
  fragmentShader: `precision highp float; varying float vA,vB,vE,vS; varying vec4 vR; varying vec2 vD; uniform sampler2D tFoam; ${common}
    void main(){ vec2 c=gl_PointCoord-.5; c.y=-c.y; vec2 p=vec2(dot(c,vD),dot(c,vec2(-vD.y,vD.x)));
      float drop=smoothstep(.5,.12,length(p*vec2(1.,mix(1.6,4.6,vE))));
      vec2 m=p*vec2(1.,mix(1.1,2.1,vE)); float r=length(m)*2.; vec2 q=vec2(p.x*mix(1.,.45,vE),p.y); float n=texture2D(tFoam,q*.34+vR.zx*.5).g*.55+texture2D(tFoam,q*.9+vR.yz).g*.30+texture2D(tFoam,q*2.3+vR.xz).g*.15;
      n=clamp((n-.30)*2.4,0.,1.); float body=max(0.,1.-r); float mist=body*body*(3.-2.*body)*n*n*mix(.62,.34,smoothstep(.4,1.6,vS)); float sp=smoothstep(.72,.95,texture2D(tFoam,q*mix(4.,11.,clamp(vS,0.,1.))+vR.yx).r)*smoothstep(0.,.8,body*(.4+n))*.42*(1.-smoothstep(.7,1.6,vS));
      float a=mix(drop,max(mist,sp),vR.w)*vA; if(a<.004) discard;
      vec3 L=uSunCol*(.25+.22*vB*vB+.9*pow(vB,12.))*(.72+.5*n)+vec3(.36,.50,.66)*(.62+.2*c.y); gl_FragColor=vec4(L,min(a,1.)); }`
});
const pMesh = new THREE.Points(pGeo, pMat); pMesh.frustumCulled = false; pMesh.renderOrder = 7; scene.add(pMesh);
const r0 = () => 0.5 + 0.5 * Math.random(), rr = (a, b) => a + Math.random() * (b - a);
function emit(s, y, n, vs, vy, vn, life, size, g = 1) { const i = P.k; P.k = (i + 1) % PN; P.p.set([s, y, -n], i * 3); P.v.set([vs, vy, -vn], i * 3); P.life[i] = P.max[i] = life; P.size[i] = size; P.g[i] = g; }

// ── 상태 ──
applySpot(spot, island); const ride = new Ride();
const audio = createAudio(); let playing = false, auto = qs.has('auto'), fade = 0, shake = 0, crouch = 0.4, lean = 0, spat = false, acc = { lip: 0, hit: 0, rail: 0, spit: 0 };
const camP = new THREE.Vector3(6, 4, -6), camL = new THREE.Vector3(20, 1, 0), v3 = (a) => new THREE.Vector3(a[0], a[1], -a[2]);
const fw = new THREE.Vector3(), nm = new THREE.Vector3(), rt = new THREE.Vector3(), q0 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), tmp = new THREE.Vector3(), want = new THREE.Vector3(), look = new THREE.Vector3();

function autoInput(t) { const c = t % 7; return { x: c < 1.1 ? -0.8 : c < 2.6 ? 1 : 0, boost: c < 2.6 }; }
function step(dt, inp) {
  ride.update(dt, inp); const H = ride.H, Lb = barrelLen(H), peel = ride.peel;
  U.uTime.value += dt; U.uH.value = H; U.uCurlX.value = ride.curlX % PERIOD; U.uCt.value = (C * ride.time) % PERIOD;
  for (const e of ride.events) {
    const [s, y, n] = ride.pos;
    if (e.type !== 'launch' && playing) audio.hit(e.type === 'wipe' ? 1 : Math.min(0.8, e.hard * 0.4));
    if (e.type === 'launch') for (let i = 0; i < 220; i++) emit(s - rr(0, 1.4), y - 0.1, n + rr(-0.3, 0.3), ride.vs - peel + rr(-5, -1), rr(1, 6), rr(-2, 2), rr(0.4, 1.1), Math.random() < 0.8 ? rr(0.012, 0.05) : rr(0.2, 0.7));
    if (e.type === 'land') { shake = Math.min(1, e.hard * 0.5); for (let i = 0; i < 300; i++) emit(s + rr(-0.6, 0.6), y + 0.1, n + rr(-0.4, 0.4), rr(-6, 2), rr(1, 5), rr(-1, 5), rr(0.4, 1.1), Math.random() < 0.8 ? rr(0.012, 0.055) : rr(0.25, 0.9)); }
    if (e.type === 'wipe') { shake = 1; for (let i = 0; i < 520; i++) emit(s + rr(-1, 1), y + rr(0, 0.6), n + rr(-1, 1), rr(-7, 1), rr(1, 7), rr(-3, 4), rr(0.5, 1.4), Math.random() < 0.75 ? rr(0.015, 0.07) : rr(0.3, 1.4)); }
  }
  ride.events.length = 0;
  // 립에서 뒤로 날리는 물보라, 립이 떨어지는 곳의 물기둥
  for (acc.lip += dt * (lite ? 250 : touch ? 620 : 1700); acc.lip > 1; acc.lip--) { const s = rr(-Lb * 1.05, 0) + Math.pow(Math.random(), 2) * 9, u = clamp(-s / Lb, 0, 1), k = params(H, s), low = u > 0.28; /* 이미 말린 립의 물보라는 배럴 안이 아니라 바깥으로 */ emit(s, k.H * (1 - 0.95 * u * u + 0.1 * u) + 0.05, W.thr * k.H * u + rr(-0.15, 0.1), -peel * 0.75 + rr(-1, 1), low ? rr(-1, 1.5) : rr(1.2, 3.8), low ? rr(1.5, 5) : -C * 0.75 - rr(0, 3), rr(0.4, 1.4), Math.random() < (low ? 0.86 : 0.62) ? rr(0.010, 0.035) : low ? rr(0.2, 0.6) : rr(0.5, 1.7), 0.4); }
  for (acc.hit += dt * (lite ? 220 : touch ? 520 : 1300); acc.hit > 1; acc.hit--) { const s = -Lb * rr(0.78, 1.9), k = params(H, s); emit(s, k.m * k.Hm * 0.7 + 0.1, rr(0.3, 1.7) * H, -peel * 0.6 + rr(-1.5, 1.5), rr(1.5, 7.5) * Math.sqrt(H / 3), rr(-2.5, 3), rr(0.5, 1.4), Math.random() < 0.6 ? rr(0.015, 0.07) : rr(0.4, 1.5), 0.9); }
  // 배럴이 닫힐 때 갇힌 공기가 물안개를 밖으로 뿜는다
  if (RIDE.spit) { const w = ss(RIDE.tube[2] - 0.9, RIDE.tube[2] - 0.6, ride.cyc) * (1 - ss(RIDE.tube[2] + 0.5, RIDE.tube[2] + 1.3, ride.cyc)); if (w > 0.5 && !spat && playing) audio.hit(0.55); spat = w > 0.5;
    for (acc.spit += w * dt * (lite ? 200 : touch ? 520 : 1500); acc.spit > 1; acc.spit--) { const s = -Lb * rr(0.25, 0.75), fine = Math.random() < 0.6; emit(s, H * rr(0.18, 0.62), H * rr(0.05, 0.75), rr(14, 27), rr(-0.5, 2.2), rr(0, 3), rr(0.7, 1.7), fine ? rr(0.010, 0.035) : rr(0.4, 1.5), 0.25); } }
  if (ride.mode === 'face') {
    const e = Math.min(1, Math.abs(ride.turn) / 2.6), sgn = Math.sign(ride.turn) || 1;
    // 턴할 때 레일에서 부채꼴로 퍼지는 물보라
    for (acc.rail += dt * (45 + (lite ? 380 : touch ? 900 : 2600) * e * e); acc.rail > 1; acc.rail--) {
      const j = Math.random(), o = -sgn * (1.5 + 5.5 * j) * e, h = (0.4 + 3.6 * (1 - j * 0.6)) * (0.15 + e), sp = r0() * ride.V * 0.35;
      tmp.copy(surfer.root.position).addScaledVector(fw, rr(-0.95, 0.15)).addScaledVector(rt, -sgn * 0.16);
      emit(tmp.x, tmp.y + 0.02, -tmp.z, fw.x * sp + rt.x * o + nm.x * h - peel * 0.75, fw.y * sp * 0.4 + rt.y * o + nm.y * h, -(fw.z * sp + rt.z * o + nm.z * h) - C * 0.4, rr(0.3, 0.85), Math.random() > 0.2 * Math.min(1, e * 1.6) ? rr(0.010, 0.040) : rr(0.18, 0.55) * (0.4 + e), 0.9);
    }
  }
  for (let i = 0; i < PN; i++) if (P.life[i] > 0) {
    const j = i * 3; P.life[i] -= dt; const dr = Math.min(1, dt * 1.5);
    P.v[j] += (-peel - P.v[j]) * dr; P.v[j + 1] -= 9.8 * P.g[i] * dt + P.v[j + 1] * dr * 0.5; P.v[j + 2] += (C + 3 - P.v[j + 2]) * dr;
    P.p[j] += P.v[j] * dt; P.p[j + 1] += P.v[j + 1] * dt; P.p[j + 2] += P.v[j + 2] * dt;
    const a = 1 - P.life[i] / P.max[i]; P.a[i * 2] = P.size[i] < 0.14 ? P.size[i] : P.size[i] * (0.6 + 1.5 * a); P.a[i * 2 + 1] = P.life[i] > 0 ? (1 - a) * Math.min(1, a * 12 + 0.4) * Math.min(1.5, 0.45 + 0.12 / P.size[i]) : 0;
  }
  // 항적 기록
  if (ride.mode === 'face') { const X = ride.s + ride.curlX, l = trail[0]; if (!l || Math.abs(X - l.X) > 0.16 || ride.time - l.t > 0.05) trail.unshift({ X, v: ride.p * faceLen(H, ride.s), t: ride.time, cut: false, e: Math.min(1, Math.abs(ride.turn) / 2.5) }); } else if (trail[0]) trail[0].cut = true;
  if (trail.length > TN) trail.length = TN;

  // 서퍼 자세
  const r = ride, root = surfer.root; root.visible = r.mode !== 'wipe' || r.wipeT < 0.75;
  if (r.mode === 'face') {
    const al = v3(r.along), up = v3(r.up); nm.crossVectors(up, al).normalize(); nm.lerp(tmp.set(0, 1, 0), 0.38).normalize(); fw.copy(al).multiplyScalar(Math.cos(r.psi)).addScaledVector(up, Math.sin(r.psi)).normalize();
  } else if (r.mode === 'air') {
    const a = clamp(r.vy * 0.05, -0.5, 0.6), k = Math.min(1, dt * 7); want.set(Math.cos(a), Math.sin(a), -0.12).applyAxisAngle(tmp.set(0, 1, 0), -r.yaw); fw.lerp(want, k * (r.spin ? 2.2 : 1)).normalize(); nm.lerp(tmp.set(-0.1, 1, -0.45), k).normalize();
  }
  if (r.mode === 'wipe') { q0.setFromAxisAngle(tmp.crossVectors(fw, nm), -dt * 4.5); nm.applyQuaternion(q0); fw.applyQuaternion(q0); }
  rt.crossVectors(fw, nm).normalize(); nm.crossVectors(rt, fw).normalize();
  const roll = r.mode === 'face' ? clamp(r.turn * 0.17, -0.55, 0.55) : 0; q0.setFromAxisAngle(fw, roll);
  m4.makeBasis(fw, tmp.copy(nm), rt); root.quaternion.setFromRotationMatrix(m4).premultiply(q0); if (r.mode === 'wipe') { root.position.x -= 4 * dt; root.position.y += (1.6 - 7.5 * r.wipeT) * dt; } else root.position.copy(v3(r.pos)).addScaledVector(nm, 0.045);
  crouch += ((r.mode === 'air' ? 0.95 : 0.35 + 0.35 * r.charge + 0.3 * Math.min(1, Math.abs(r.turn) / 3) + 0.5 * r.tube) - crouch) * Math.min(1, dt * 8); crouch = Math.min(crouch, 1.1);
  const gl = r.mode === 'face' ? clamp(rt.y * 0.8, -0.6, 0.7) : 0; lean += (gl + clamp(r.turn * 0.12, -0.35, 0.35) - lean) * Math.min(1, dt * 8);
  const tn = clamp(r.turn / 3, -1, 1), aim = Math.atan2(camP.x - root.position.x, camP.z - root.position.z);
  surfer.pose({ crouch, lean, turn: r.mode === 'air' ? clamp(r.spin * 0.12, -0.8, 0.8) : tn, arms: r.mode === 'air' ? 0.8 : 0.35 + 0.5 * Math.min(1, Math.abs(tn) * 1.3), grab: r.mode === 'air' && r.airT > 0.12 && r.airT < r.landT - 0.22 && r.landT > 0.7 ? 1 : 0, look: r.mode === 'face' ? 74 + 14 * tn : 60, t: r.time, fall: r.mode === 'wipe' ? Math.min(1, r.wipeT * 5) : 0 }, dt);
  root.updateMatrixWorld(true); U.uB0.value.set(-0.04, 0.12, -0.07).applyMatrix4(root.matrixWorld); U.uB1.value.copy(surfer.head.P).multiplyScalar(0.01).applyMatrix4(root.matrixWorld); U.uBd.value.copy(root.position); U.uBf.value.copy(fw); if (!root.visible) U.uBd.value.y = -99;
  { const [s0, y0, n0] = r.pos, S = s0 + Math.max(n0, 0) * sun.x / sun.z; open = mix(open, n0 < 0 ? 1 : ss(-1, 1.3, y0 + 0.9 + n0 * sun.y / sun.z - params(H, S).H * 0.97), Math.min(1, dt * 6)); dl.intensity = 4.0 * mix(0.22, 1, open); }
  dl.target.position.copy(root.position).addScaledVector(nm, 0.8); dl.position.copy(dl.target.position).addScaledVector(sun, 7); dl.target.updateMatrixWorld();
  if (r.mode === 'wipe') wet = Math.min(1, wet + dt * 3); else wet = Math.max(0, wet - dt * 0.28); drift += dt / 100 * (1 - drift); input.tick(dt);
  camera(dt); fade += ((r.mode === 'wipe' && r.wipeT > 1.25 ? 1 : 0) - fade) * Math.min(1, dt * (r.mode === 'wipe' ? 8 : 3)); shake *= Math.exp(-5 * dt);
}
let lite = false, snap = true, tubeK = 0, wet = 0, drift = 0, open = 1, vy = 0, vp = 0, vz = 1; const pv = new THREE.Vector3(), o1 = new THREE.Vector3(), l1 = new THREE.Vector3(), Yx = new THREE.Vector3(0, 1, 0), ax = new THREE.Vector3();
const spin = (v, yaw, pitch) => { v.applyAxisAngle(Yx, yaw); ax.set(v.z, 0, -v.x).normalize(); return v.applyAxisAngle(ax, -pitch); };
function camera(dt) {
  { const g = ride.mode === 'face' ? 1 - ss(-1, 5, ride.s) : 0; tubeK += (g - tubeK) * Math.min(1, dt * 4); }
  const r = ride, [s, y, n] = r.pos, H = r.H, tb = tubeK, air = r.mode === 'air' ? 1 : 0;
  let cs = s - mix(5.3, 3.3, tb) - air * 1.2, cn = mix(n + 3.3, 0.36 * H, tb) + air * 1.2, cy = mix(y * 0.62 + 1.75, 0.47 * H, tb) + air * 0.5;
  if (cs < 0) { const u = clamp(-cs / barrelLen(H), 0, 1); cn = Math.max(cn, mix(W.thr * H * u + 1.6 + 2.2 * params(H, cs).m, -99, ss(0.12, 0.3, tb))); }
  want.set(cs, cy, -cn); look.set(s + mix(5.5, 9, tb), mix(y * 0.75 + 0.75, 0.40 * H, tb) + air * 0.4, -mix(n + 0.9, 0.42 * H, tb));
  const k = snap ? 1 : 1 - Math.exp(-dt * 5.5); camP.lerp(want, k); camL.lerp(look, snap ? 1 : 1 - Math.exp(-dt * 7)); snap = false;
  if (tb < 0.4) camP.y = Math.max(camP.y, surfaceY(H, camP.x, -camP.z) + 0.75);
  // 손가락(마우스)으로 돌린 시점을 얹는다
  { const e = Math.min(1, dt * 16); vy += (input.yaw - vy) * e; vp += (input.pitch - vp) * e; vz += (input.zoom - vz) * Math.min(1, dt * 8); if (input.snapBack || input.idle > 3.5) vy = Math.abs(vy - input.yaw) > 3 ? input.yaw : vy;
    const w = ss(0.02, 0.6, Math.hypot(vy, vp)), tk = ss(0.25, 0.7, tb); pv.copy(surfer.root.position); pv.y += 0.75;
    o1.subVectors(camP, pv).multiplyScalar(mix(vz, 1, tk)); const el = Math.asin(clamp(o1.y / o1.length(), -1, 1)); spin(o1, vy, clamp(vp, -0.5 - el, 1.35 - el)); o1.add(pv);
    if (tk < 1) o1.y = Math.max(o1.y, surfaceY(H, o1.x, -o1.z) + 0.45);
    { const zc = -o1.z - bend(o1.x), zs = -pv.z - bend(pv.x); if (zc < 0 && zs > 0.05 && tk < 1) { const t = zs / (zs - zc), hc = params(H, mix(pv.x, o1.x, t)).H + 0.5; o1.y = Math.max(o1.y, Math.min(pv.y + (hc - pv.y) / Math.max(t, 0.12), 12)); } }
    l1.subVectors(camL, pv).multiplyScalar(1 - w).add(pv); cam.position.lerpVectors(o1, camP, tk); tmp.subVectors(camL, camP); spin(tmp, vy, -vp * 0.8 * -1).add(camP); l1.lerp(tmp, tk); }
  if (shake > 0.01) cam.position.add(tmp.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(shake * 0.06)); cam.lookAt(l1);
  const f = 57 + ss(10, 17, r.V) * 7 + tb * 12; cam.fov += (f - cam.fov) * Math.min(1, dt * 2.5); cam.rotateZ(clamp(-r.turn * 0.018, -0.06, 0.06));
}
const fA = {}, vpC = new THREE.Vector2(0.5, 0.5), subj = new THREE.Vector3();
function updateTrail() {
  const H = ride.H;
  for (let i = 0; i < TN; i++) {
    const q = trail[Math.min(i, trail.length - 1)]; let a = 0; if (!q) continue; const age = ride.time - q.t, s = q.X - ride.curlX, L = faceLen(H, s), v = q.v - C * age * 0.8, hw = 0.16 + 0.95 * age;
    if (i < trail.length && !q.cut && v > 0.1) a = (0.70 + 0.35 * q.e) * Math.max(0, 1 - age / 1.6) * ss(0, 0.6, v) * ss(0, 0.05, age);
    for (let j = 0; j < 3; j++) { face(H, s, Math.max(0.012, (v + (j - 1) * hw) / L), fA); const o = i * 3 + j; tPos[o * 3] = s; tPos[o * 3 + 1] = fA.y + 0.025; tPos[o * 3 + 2] = -fA.n - 0.025; tA[o] = j === 1 ? a : 0; tUv[o * 2] = q.X % 240; tUv[o * 2 + 1] = q.v + (j - 1) * hw; }
  }
  for (const k of ['position', 'aA', 'aUv']) tGeo.attributes[k].needsUpdate = true;
}
function render() {
  updateTrail(); pGeo.attributes.position.needsUpdate = pGeo.attributes.aS.needsUpdate = true;
  sky.dome.position.copy(cam.position); island.position.set(-420 * drift, 0, 0);
  cam.updateProjectionMatrix(); pGeo.attributes.aV.needsUpdate = true; pMat.uniforms.uPx.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
  cam.updateMatrixWorld(); cam.getWorldDirection(tmp); const ahead = Math.max(0, tmp.x); o1.copy(cam.position); o1.x += 400; o1.project(cam); vpC.set(clamp(o1.x * 0.5 + 0.5, -0.5, 1.5), clamp(o1.y * 0.5 + 0.5, -0.5, 1.5));
  subj.copy(surfer.root.position); subj.y += 0.8; subj.project(cam); subj.set(subj.x * 0.5 + 0.5, subj.y * 0.5 + 0.5, 0);
  post.render(scene, cam, { center: vpC, blur: ride.mode === 'wipe' ? 0 : ahead * ahead * (0.012 + 0.055 * ss(9, 17, ride.V)), subject: subj, time: U.uTime.value, wet }); $('fade').style.opacity = fade.toFixed(3);
  const k = playing && touch ? input.knob : null, z = v => v + 'px'; $('ring').style.opacity = $('dot').style.opacity = k ? 1 : 0;
  if (k) { $('ring').style.left = z(k.ox); $('ring').style.top = $('dot').style.top = z(k.oy); $('dot').style.left = z(k.ox + clamp(k.x - k.ox, -62, 62)); }
}

// ── 화면 크기, 회전, 화질 자동 조절 ──
let scale = Math.min(devicePixelRatio || 1, touch ? 1.35 : 1.5); const maxScale = Math.min(devicePixelRatio || 1, 2);
function resize() {
  const rot = touch && innerHeight > innerWidth; box.classList.toggle('rot', rot);
  const w = rot ? innerHeight : innerWidth, h = rot ? innerWidth : innerHeight; if (!w || !h) return;
  renderer.setPixelRatio(scale); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); post.resize();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();
const slow = []; let capped = false, last = 0, ema = 16, tune = 0, frames = 0, fps = 0, ft = 0;
function loop(now) { requestAnimationFrame(loop); frame(now); }
function frame(now) {
  const raw = now - last; last = now; if (window.__game.manual) { render(); return; }
  const dt = Math.min(raw / 1000, 0.05); if (dt <= 0) return;
  if (raw < 200) { ema += (raw - ema) * 0.05; tune += raw; frames++; ft += raw; if (ft > 1000) { fps = frames * 1000 / ft; frames = ft = 0; } }
  // 느리면 해상도를 낮추고, 그래도 느리면 효과를 줄인다. 낮춰도 30fps 그대로면 기기의 절전 제한이므로 화질을 되돌린다
  if (raw < 200 && tune > (U.uTime.value < 15 ? 1300 : 2500)) {
    tune = 0; const o = scale;
    if (ema > 24 && !capped) {
      if (slow.length >= 3 && ema > 32 && ema < 35 && Math.abs(slow[1] - ema) < 1.2) { capped = true; scale = Math.min(maxScale, touch ? 1.2 : 1.5); }
      else { slow.push(ema); scale = Math.max(0.6, scale * 0.82); if (o === scale && !lite) { lite = true; post.light(); dl.castShadow = false; } }
    } else if (ema < 17.5 && scale < maxScale && !lite) { slow.length = 0; scale = Math.min(maxScale, scale * 1.05); }
    if (o !== scale) resize();
  }
  const inp = playing && !auto ? input : autoInput(ride.time); const n = dt > 0.025 ? 2 : 1; for (let i = 0; i < n; i++) step(dt / n, inp);
  render(); if (playing) audio.update(ride, tubeK);
  if (qs.has('debug')) $('dbg').textContent = `${fps.toFixed(0)} fps  화질 ${scale.toFixed(2)}${lite ? ' 가볍게' : ''}${capped ? ' 절전' : ''}\n속도 ${ride.V.toFixed(1)}  파고 ${ride.H.toFixed(1)}m  s ${ride.s.toFixed(1)}  p ${ride.p.toFixed(2)}\n점프 ${ride.stats.air}  넘어짐 ${ride.stats.wipe}  배럴 ${ride.stats.tube.toFixed(1)}s`;
}
box.classList.toggle('touch', touch);
// ── 스팟 고르기 ──
const ready = on => { $('start').disabled = !on; $('start').textContent = on ? '파도 타기' : '불러오는 중'; }; let picking = 0;
const mark = k => { for (const b of $('spots').children) b.setAttribute('aria-pressed', String(b.dataset.k === k)); };
async function pick(k) {
  if (playing || (k === spot && !$('start').disabled)) return; const id = ++picking; mark(k); ready(false); $('note').textContent = '';
  try {
    const isl = await loadIsland(k); if (id !== picking) return;
    applySpot(k, isl); ride.time = 0; ride.reset(); snap = true; trail.length = 0; P.life.fill(0); P.a.fill(0); drift = 0; tubeK = 0; fade = 1; input.reset?.(); history.replaceState(null, '', location.pathname + location.search + '#' + k); ready(true);
  } catch { if (id !== picking) return; mark(spot); ready(true); $('note').textContent = '풍경을 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'; }
}
for (const [k, c] of Object.entries(SPOTS)) { const b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('span'); b.type = 'button'; b.dataset.k = k; n.textContent = c.name; t.textContent = c.note; b.append(n, t); b.addEventListener('click', () => pick(k)); $('spots').append(b); }
mark(spot); ready(true);
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (SPOTS[k]) pick(k); });
$('back').addEventListener('click', () => { playing = false; box.classList.remove('play'); $('menu').classList.remove('off'); audio.pause(true); $('back').blur(); });
for (const t of ['pointerdown', 'pointerup']) $('back').addEventListener(t, e => e.stopPropagation());
$('help').innerText = touch ? '왼쪽 화면: 좌우로 밀어 방향 전환 (오른쪽이 파도 위)\n오른쪽 화면: 드래그하면 시점 이동, 두 손가락으로 확대\n가속 단추: 누른 채 꼭대기로 올라가면 점프' : '← → 방향 전환 (→ 가 파도 위)   스페이스: 가속, 누른 채 꼭대기로 올라가면 점프\n마우스 드래그: 시점 이동   휠: 확대   R: 원래 시점';
for (const id of ["start", "cred", "spots"]) $(id).addEventListener("pointerdown", e => e.stopPropagation());
$('start').addEventListener('click', async () => {
  if (playing) return; playing = true; audio.start(); box.classList.add('play'); $('menu').classList.add('off'); $('start').blur(); ride.reset(); snap = true; trail.length = 0;
  if (touch) { try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch {} try { await navigator.wakeLock?.request('screen'); } catch {} resize(); }
});
const snd = $('snd'), label = () => { snd.textContent = audio.muted ? '소리 꺼짐' : '소리 켜짐'; snd.setAttribute('aria-pressed', String(!audio.muted)); };
for (const t of ['pointerdown', 'pointerup']) snd.addEventListener(t, e => e.stopPropagation());
snd.addEventListener('click', () => { audio.toggle(); label(); snd.blur(); }); label();
addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) { audio.toggle(); label(); } });
document.addEventListener('visibilitychange', () => audio.pause(document.hidden));
// 점검용: 실시간을 기다리지 않고 원하는 시간만큼 진행
window.__game = { frame, pick, SPOTS, get spot() { return spot; }, get island() { return island; }, U, post, surfer, sky, scene, step, render, ride, input, manual: false, cam, renderer, start: () => $('start').click(),
  run(sec, inp, dt = 1 / 60) { let lo = 1e9, hi = -1e9; for (let t = 0; t < sec; t += dt) { step(dt, typeof inp === 'function' ? inp(ride.time, ride) : inp || { x: 0, boost: false }); lo = Math.min(lo, ride.s); hi = Math.max(hi, ride.s); } render(); return { mode: ride.mode, s: +ride.s.toFixed(1), sRange: [+lo.toFixed(1), +hi.toFixed(1)], p: +ride.p.toFixed(2), V: +ride.V.toFixed(1), H: +ride.H.toFixed(2), ...ride.stats }; } };
requestAnimationFrame(loop);
