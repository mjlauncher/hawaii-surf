// 물보라 입자와 보드가 남기는 항적
import * as THREE from '../vendor/three.module.js';
import { C, clamp, mix, ss, face, faceLen, params, barrelLen, W, surfaceY, bend } from './wave.js';
import { RIDE } from './physics.js';
import * as T from './textures.js';
import { common } from './shaders.js';
export const rr = (a, b) => a + Math.random() * (b - a);
export function createFx(scene, U, touch) {
  // ── 항적 ──
  const TN = 90, trail = [], tPos = new Float32Array(TN * 9), tA = new Float32Array(TN * 3), tUv = new Float32Array(TN * 6), tGeo = new THREE.BufferGeometry();
  { const idx = []; for (let i = 0; i < TN - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } tGeo.setIndex(idx); }
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); tGeo.setAttribute('aA', new THREE.BufferAttribute(tA, 1)); tGeo.setAttribute('aUv', new THREE.BufferAttribute(tUv, 2));
  const tMesh = new THREE.Mesh(tGeo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: 'attribute float aA; attribute vec2 aUv; varying float vA,vO; varying vec2 vU; uniform vec3 uSun; uniform float uH; void main(){ { float n0=-position.z; vO=n0<0.?1.:smoothstep(-1.,1.3,position.y+n0*uSun.y/uSun.z-uH*.97); } vA=aA; vU=aUv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `precision highp float; varying float vA,vO; varying vec2 vU; uniform sampler2D tFoam; ${common} void main(){ float t=texture2D(tFoam,vU/1.3).r*.5+texture2D(tFoam,vU.yx/3.3).r*.3+texture2D(tFoam,vU/8.).g*.2; float a=smoothstep(.96-vA,1.62-vA,t+.05)*smoothstep(0.,.35,vA); a=max(a,.20*vA*vA*smoothstep(.25,.6,t)); gl_FragColor=vec4(uSunCol*mix(.11,.32,vO)+uAmb*mix(.80,.62,vO),a*.92);
    }` })); tMesh.frustumCulled = false; tMesh.renderOrder = 6; scene.add(tMesh);
  const fA = {};
  // ── 턴 물막 ── 레일이 밀어낸 물이 끊기지 않고 부채꼴로 펼쳐진다. 항적의 점마다 물줄기 하나를 세우고 이웃끼리 잇는다
  const SN = 44, SM = 7, sPos = new Float32Array(SN * SM * 3), sA = new Float32Array(SN * SM * 4), sGeo = new THREE.BufferGeometry();
  { const idx = []; for (let i = 0; i < SN - 1; i++) for (let j = 0; j < SM - 1; j++) { const a = i * SM + j; idx.push(a, a + SM, a + 1, a + 1, a + SM, a + SM + 1); } sGeo.setIndex(idx); }
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sGeo.setAttribute('aA', new THREE.BufferAttribute(sA, 4));
  const sMesh = new THREE.Mesh(sGeo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 aA; varying vec4 vA; varying float vO,vB; uniform vec3 uSun; uniform float uH; void main(){ { float n0=-position.z; vO=n0<0.?1.:smoothstep(-1.,1.3,position.y+n0*uSun.y/uSun.z-uH*.97); } vB=max(dot(normalize(position-cameraPosition),uSun),0.); vA=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `precision highp float; varying vec4 vA; varying float vO,vB; uniform sampler2D tFoam; ${common} void main(){ float u=vA.x, age=vA.y, e=vA.w; if(e<.01) discard;
      float n=texture2D(tFoam,vec2(vA.z*.55,u*.16-age*.05)).g*.5+texture2D(tFoam,vec2(vA.z*1.3,u*.42-age*.1)).r*.3+texture2D(tFoam,vec2(vA.z*.21,u*.7)).b*.2; float d=texture2D(tFoam,vec2(vA.z*2.6,u*1.7-age*.3)).r;
      float cut=mix(.20,.74,sqrt(u))+age*.55-e*.16; float q=n*.72+d*.42; float a=smoothstep(cut,cut+.26,q)*.8+.34*smoothstep(cut-.30,cut+.15,q)*(1.-u); a*=smoothstep(0.,.15,u+.01)*(1.-smoothstep(.72,1.,u))*(1.-smoothstep(.45,1.,age))*min(1.,e*1.5)*mix(.80,.70,u);
      vec3 L=uSunCol*mix(.10,.34,vO)*(1.+1.6*pow(vB,8.))+uAmb*mix(.86,.66,vO); L=mix(L*vec3(.80,.94,.98),L,smoothstep(.2,.8,a)); gl_FragColor=vec4(L,a); }` })); sMesh.frustumCulled = false; sMesh.renderOrder = 6; scene.add(sMesh);
  const flip = i => { const a = trail[i].th[4]; for (let d = 1; d < 9; d++) for (const j of [i - d, i + d]) { const b = trail[j]; if (b ? !b.th || b.cut || b.th[4] !== a : j > 0) return ss(0, 1, (d - 1) / 8); } return 1; }; // 턴 방향이 바뀌는 자리에서는 물막을 잇지 않는다
  function updateSheet(r) {
    let on = false; const LIFE = 0.95;
    for (let i = 0; i < SN; i++) {
      const q = trail[Math.min(i, trail.length - 1)]; if (!q) continue; const age = r.time - q.t, fl = i < trail.length && q.th && !q.cut && age < LIFE ? flip(i) : 0, live = fl && q.th[3] * fl, s = q.X - r.curlX; if (live > 0.02) on = true;
      face(r.H, s, clamp((q.v - C * age * 0.55) / faceLen(r.H, s), 0.012, 3), fA); const k = Math.min(age, LIFE);
      for (let j = 0; j < SM; j++) { const u0 = j / (SM - 1), u = u0 * (0.35 + 0.65 * fl), o = i * SM + j, g = 4.4 * k * k * u; if (live) { sPos[o * 3] = s + q.th[0] * u * k; sPos[o * 3 + 1] = Math.max(fA.y + 0.03 + q.th[1] * u * k - g, fA.y - 0.4); sPos[o * 3 + 2] = -fA.n + q.th[2] * u * k; } else { sPos[o * 3] = s; sPos[o * 3 + 1] = fA.y; sPos[o * 3 + 2] = -fA.n; } sA[o * 4] = u0; sA[o * 4 + 1] = k / LIFE; sA[o * 4 + 2] = q.X % 240; sA[o * 4 + 3] = live; }
    }
    sMesh.visible = on; if (on) { sGeo.attributes.position.needsUpdate = true; sGeo.attributes.aA.needsUpdate = true; }
  }
  const vAt = (r, i) => { const q = trail[i]; return q.v - C * (r.time - q.t) * 0.8; };
  function updateTrail(r) {
    const H = r.H;
    for (let i = 0; i < TN; i++) {
      const q = trail[Math.min(i, trail.length - 1)]; let a = 0; if (!q) continue; const age = r.time - q.t, s = q.X - r.curlX, L = faceLen(H, s), v = q.v - C * age * 0.8, hw = 0.16 + 0.95 * age;
      if (i < trail.length && !q.cut && v > 0.1) a = (0.70 + 0.35 * q.e) * Math.max(0, 1 - age / 1.6) * ss(0, 0.6, v) * ss(0, 0.05, age);
      let wx = 0, wv = 1; if (i < trail.length) { const i0 = Math.max(0, i - 2), i1 = Math.min(trail.length - 1, i + 2), dx = trail[i1].X - trail[i0].X, dv = vAt(r, i1) - vAt(r, i0), l = Math.hypot(dx, dv); if (l > 0.05 && l < 6) { wx = dv / l; wv = -dx / l; } } // 폭은 늘 지나온 방향의 직각으로 벌어진다
      for (let j = 0; j < 3; j++) { const w = (j - 1) * hw, sj = s + wx * w; face(H, sj, Math.max(0.012, (v + wv * w) / L), fA); const o = i * 3 + j; tPos[o * 3] = sj; tPos[o * 3 + 1] = fA.y + 0.025; tPos[o * 3 + 2] = -fA.n - 0.025; tA[o] = j === 1 ? a : 0; tUv[o * 2] = q.X % 240 + wx * w; tUv[o * 2 + 1] = q.v + wv * w; }
    }
    for (const k of ['position', 'aA', 'aUv']) tGeo.attributes[k].needsUpdate = true; tMesh.visible = trail.length > 1;
  }
  // ── 물보라 입자 ──
  const PN = touch ? 3200 : 9000, P = { p: new Float32Array(PN * 3), v: new Float32Array(PN * 3), a: new Float32Array(PN * 2), life: new Float32Array(PN), max: new Float32Array(PN), size: new Float32Array(PN), g: new Float32Array(PN), many: new Uint8Array(PN), k: 0 };
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(P.p, 3)); pGeo.setAttribute('aS', new THREE.BufferAttribute(P.a, 2)); pGeo.setAttribute('aV', new THREE.BufferAttribute(P.v, 3));
  const pMat = new THREE.ShaderMaterial({ uniforms: { ...U, tSpl: { value: T.splash() }, uPx: { value: 500 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 aS; attribute vec3 aV; uniform float uPx, uH; uniform vec3 uSun; varying float vA,vB,vE,vS,vO,vC,vT; varying vec4 vR; varying vec2 vD;
      void main(){ float sx=abs(aS.x); vC=aS.x<0.?1.:0.; vS=sx; float h=float(gl_VertexID)*2.399; vR=vec4(cos(h),sin(h),fract(h*.37),aS.x<0.?1.:smoothstep(.06,.2,sx)); vec4 q=viewMatrix*vec4(position,1.); vec2 sv=(viewMatrix*vec4(aV,0.)).xy; float l=length(sv); vD=l>.01?sv/l:vec2(1.,0.); vE=clamp(l*.16,0.,1.);
        { float n0=-position.z; vO=n0<0.?1.:smoothstep(-1.,1.3,position.y+n0*uSun.y/uSun.z-uH*.97); vT=smoothstep(.5,-2.5,position.x)*smoothstep(-4.4*uH,-3.2*uH,position.x)*(1.-smoothstep(.75,1.35,n0/uH))*(1.-smoothstep(.72,.98,position.y/uH)); } // 파도 그늘에 든 물보라는 푸르고 어둡다. 배럴 안은 더 어둡다(vT)
        vA=aS.y*smoothstep(.5,2.6,-q.z); vB=max(dot(normalize(position-cameraPosition),uSun),0.); gl_Position=projectionMatrix*q; { vec4 pb=projectionMatrix*(q+vec4(0.,0.,min(sx*.7,-q.z*.5),0.)); gl_Position.z=pb.z/pb.w*gl_Position.w; } float sz=sx*mix(1.5,1.25,vR.w)*uPx/max(-q.z,.3); vA*=min(1.,sz/1.4); gl_PointSize=clamp(sz,1.4,420.); }`,
    fragmentShader: `precision highp float; varying float vA,vB,vE,vS,vO,vC,vT; varying vec4 vR; varying vec2 vD; uniform sampler2D tFoam,tSpl; ${common}
      void main(){ vec2 c=gl_PointCoord-.5; c.y=-c.y; vec2 p=vec2(dot(c,vD),dot(c,vec2(-vD.y,vD.x)));
        float drop=smoothstep(.5,.12,length(p*vec2(1.,mix(1.6,4.6,vE))));
        vec2 m=p*vec2(1.,mix(1.1,2.1,vE)); float r=length(m)*2.; vec2 q=vec2(p.x*mix(1.,.45,vE),p.y); float n=texture2D(tFoam,q*.34+vR.zx*.5).g*.55+texture2D(tFoam,q*.9+vR.yz).g*.30+texture2D(tFoam,q*2.3+vR.xz).g*.15;
        n=clamp((n-.30)*2.4,0.,1.); float body=max(0.,1.-r); float mist=body*body*(3.-2.*body)*n*n*mix(.55,.17,smoothstep(.35,1.7,vS)); float sp=smoothstep(.72,.95,texture2D(tFoam,q*mix(4.,11.,clamp(vS,0.,1.))+vR.yx).r)*smoothstep(0.,.8,body*(.4+n))*.42*(1.-smoothstep(.7,1.6,vS));
        float a=mix(drop,max(mist,sp),vR.w); if(vC>.5){ vec2 u=vec2(p.x*mix(1.,.5,vE),p.y); u=clamp(u,-.49,.49); a=texture2D(tSpl,(u+.5+floor(vec2(vR.z*2.,fract(vR.z*7.3)*2.)))*.5).r*smoothstep(.5,.32,length(c)); a*=.55+.45*a; n=vR.z*1.5-.55; } a*=vA; if(a<.004) discard;
        vec3 L=uSunCol*mix(.30,1.,vO)*(.25+.22*vB*vB+.9*pow(vB,12.))*(.72+.5*n)+uAmb*(.62+.2*c.y)*mix(1.25,1.,vO); float Y=dot(L,vec3(.3,.55,.15)); L=mix(vec3(Y)*vec3(1.04,1.,1.02),L,.52)*1.12; L=mix(L,Y*vec3(.40,.60,.66),vT); gl_FragColor=vec4(L,min(a*mix(1.,.8,vT),1.)); }`
  });
  const pMesh = new THREE.Points(pGeo, pMat); pMesh.frustumCulled = false; pMesh.renderOrder = 7; scene.add(pMesh);
  function emit(s, y, n, vs, vy, vn, life, size, g = 1) { const i = P.k; P.k = (i + 1) % PN; P.p.set([s, y, -n], i * 3); P.v.set([vs, vy, -vn], i * 3); P.life[i] = P.max[i] = life; P.g[i] = g; const m = size < 0.14 && Math.random() < 0.20; P.many[i] = m ? 1 : 0; P.size[i] = m ? 0.08 + size * 7 : size; } // many: 방울 하나가 아니라 튄 물 한 줌을 그리는 입자
  const acc = { lip: 0, hit: 0, ball: 0, roll: 0, foot: 0, rail: 0, spit: 0, hand: 0 }, tmp = new THREE.Vector3(), F = { emit, trail, spat: false, lite: false, uPx: pMat.uniforms.uPx, onSpit: null }, few = touch ? 0.6 : 1, wasIn = {};
  const burst = (n, f) => { for (let i = 0; i < n * few * (F.lite ? 0.5 : 1); i++) f(); };
  F.clear = () => { P.life.fill(0); P.a.fill(0); trail.length = 0; };
  F.exit = r => { const H = r.H; burst(touch ? 150 : 320, () => { const a = Math.random() < 0.6; emit(r.s - rr(2, 7), H * rr(0.12, 0.6), r.pos[2] + rr(-1.2, 1.6), rr(10, 22), rr(-0.2, 2.4), rr(-0.5, 2.5), rr(0.5, 1.2), a ? rr(0.010, 0.04) : rr(0.5, 1.5), 0.25); }); }; // 배럴을 빠져나올 때 뒤에서 뿜는 물안개
  F.event = (e, r) => {
    const [s, y, n] = r.pos, pk = r.peel;
    if (e.type === 'paddle') { const [a, b, c] = e.at; burst(46, () => emit(a + rr(-0.12, 0.12), b + 0.03, c + rr(-0.12, 0.12), -pk * 0.4 + rr(-1.4, 1.0), rr(0.5, 2.6), -C * 0.4 + rr(-1.2, 1.2), rr(0.25, 0.6), Math.random() < 0.85 ? rr(0.010, 0.035) : rr(0.10, 0.24))); }
    if (e.type === 'launch') burst(260, () => emit(s - rr(0, 1.4), y - 0.1, n + rr(-0.3, 0.3), (r.vs || 8) - pk + rr(-5, -1), rr(1, 6), rr(-2, 2), rr(0.4, 1.1), Math.random() < 0.8 ? rr(0.012, 0.05) : rr(0.2, 0.7)));
    if (e.type === 'lip') { const v = Math.min(e.v, 8) / 8; burst(180 + 420 * v, () => emit(s + rr(-0.9, 0.7), y + rr(-0.15, 0.1), n + rr(-0.3, 0.2), r.va - pk + rr(-3, 2), rr(1.2, 7.5) * (0.5 + v), -C * 0.5 + rr(-3, 1.2), rr(0.5, 1.3), Math.random() < 0.78 ? rr(0.012, 0.055) : rr(0.25, 0.9), 0.9)); }
    if (e.type === 'land') burst(330, () => emit(s + rr(-0.6, 0.6), y + 0.1, n + rr(-0.4, 0.4), rr(-6, 2), rr(1, 5) * (0.6 + 0.5 * e.hard), rr(-1, 5), rr(0.4, 1.1), Math.random() < 0.8 ? rr(0.012, 0.055) : rr(0.25, 0.9)));
    if (e.type === 'wipe') burst(560, () => emit(s + rr(-1, 1), y + rr(0, 0.6), n + rr(-1, 1), rr(-7, 1), rr(1, 7), rr(-3, 4), rr(0.5, 1.4), Math.random() < 0.75 ? rr(0.015, 0.07) : rr(0.3, 1.4)));
  };
  // 물막이 뻗는 방향과 세기 (장면 좌표, 물에 대한 속도)
  const thr = (r, { fw, rt, nm }) => { if (r.mode !== 'face') return null; const f = r.fLat, sg = Math.sign(f) || 1, e = clamp((Math.abs(f) - (f > 0 ? 9 : 3)) / 15 + 0.35 * Math.min(r.slip, 1), 0, 1) * clamp(r.V / 9, 0.3, 1.1), z = 0.72 + 0.28 * Math.sin(r.time * 23) * Math.sin(r.time * 37 + 1) + rr(-0.14, 0.14), o = -sg * (0.8 + 3.3 * e) * z, h = (0.5 + 3.1 * e) * z, b = r.V * 0.12; return [fw.x * b + rt.x * o + nm.x * h * 0.7, fw.y * b + rt.y * o * 0.5 + nm.y * h * 0.4 + h * 0.65, fw.z * b + rt.z * o + nm.z * h * 0.7, e, sg]; };
  F.step = (dt, r, rider) => {
    const H = r.H, Lb = barrelLen(H), peel = r.peel, lite = F.lite;
    // 립에서 뒤로 날리는 물보라, 립이 떨어지는 곳의 물기둥
    for (acc.lip += dt * (lite ? 250 : touch ? 620 : 1700); acc.lip > 1; acc.lip--) { const s = rr(-Lb * 1.05, 0) + Math.pow(Math.random(), 2) * 9, u = clamp(-s / Lb, 0, 1), k = params(H, s), low = u > 0.28; /* 이미 말린 립의 물보라는 배럴 안이 아니라 바깥으로 */ emit(s, k.H * (1 - 0.95 * u * u + 0.1 * u) + 0.05, W.thr * k.H * u + rr(-0.15, 0.1), -peel * 0.75 + rr(-1, 1), low ? rr(-1, 1.5) : rr(1.2, 3.8), low ? rr(1.5, 5) : -C * 0.75 - rr(0, 3), rr(0.4, 1.4), Math.random() < (low ? 0.86 : 0.62) ? rr(0.010, 0.035) : low ? rr(0.2, 0.6) : rr(0.5, 1.7), 0.4); }
    for (acc.hit += dt * (lite ? 220 : touch ? 520 : 1300); acc.hit > 1; acc.hit--) { const s = -Lb * rr(0.78, 1.9), k = params(H, s); emit(s, k.m * k.Hm * 0.7 + 0.1, rr(0.3, 1.7) * H, -peel * 0.6 + rr(-1.5, 1.5), rr(1.5, 7.5) * Math.sqrt(H / 3), rr(-2.5, 3), rr(0.5, 1.4), Math.random() < 0.6 ? rr(0.015, 0.07) : rr(0.4, 1.5), 0.9); }
    // 폼볼: 배럴 안쪽 끝에서 파도와 함께 굴러오는 하얀 거품 덩어리
    for (acc.roll += dt * (lite ? 24 : touch ? 130 : 420); acc.roll > 1; acc.roll--) { const s = -Lb * (0.95 + 3.2 * Math.pow(Math.random(), 2.0)), k = params(H, s), top = Math.random() < 0.55, h = Math.max(k.m * k.Hm, 0.4); emit(s, top ? h * rr(0.8, 1.02) : rr(0.05, 0.35), top ? rr(-0.1, 0.5) * H : rr(1.1, 1.9) * H, -peel * 0.5 + rr(-1, 1), top ? rr(0.6, 2.6) : rr(0.2, 1.2), top ? rr(-3, 0.5) : rr(-0.5, 1.6), rr(0.8, 1.7), rr(0.20, 0.50) * H, 0.15); } // 무너져 구르는 흰 물의 마루와 발치에 피어오르는 물안개
    if (r.mode === 'wipe') for (acc.foot += dt * (lite ? 40 : touch ? 260 : 800); acc.foot > 1; acc.foot--) { const s = Math.min(r.s, -Lb * 0.8) + rr(-9, 6), k = params(H, s); if (k.u < 0.8) continue; const big = Math.random() < 0.72; emit(s, rr(0.05, 0.13) * H, bend(s) + mix(W.thr * k.u, 1.45, k.m) * H + (rr(-0.1, 0.18) + 0.16 * (1 - k.m)) * H, -peel * 0.4 + rr(-1, 1), big ? rr(0.4, 1.8) : rr(1.2, 4.2), rr(-0.4, 2.2), rr(0.5, 1.1), big ? rr(0.16, 0.36) * H : rr(0.015, 0.06), big ? 0.3 : 0.9); } // 넘어져 물 가까이에서 볼 때: 무너진 물의 발치 선을 가리는 물보라
    for (acc.ball += dt * (lite ? 14 : touch ? 34 : 80); acc.ball > 1; acc.ball--) { const q = Math.random(), a = Math.random() * 1.7; emit(-Lb * rr(0.90, 1.30), H * (0.36 + 0.42 * Math.sin(a) * (q - 0.5) * 2), H * rr(0.02, 1.15), rr(-1.5, 1.8), rr(-1.2, 2.2), rr(-1, 1.6), rr(0.45, 0.95), rr(0.28, 0.62) * H, 0.05); }
    // 배럴이 닫힐 때 갇힌 공기가 물안개를 밖으로 뿜는다
    if (RIDE.spit) { const w = ss(RIDE.tube[2] - 0.9, RIDE.tube[2] - 0.6, r.cyc) * (1 - ss(RIDE.tube[2] + 0.5, RIDE.tube[2] + 1.3, r.cyc)); if (w > 0.5 && !F.spat) F.onSpit?.(); F.spat = w > 0.5;
      for (acc.spit += w * dt * (lite ? 200 : touch ? 520 : 1500); acc.spit > 1; acc.spit--) { const s = -Lb * rr(0.25, 0.75), fine = Math.random() < 0.55; emit(s, H * rr(0.18, 0.62), H * rr(0.05, 0.75), rr(14, 27), rr(-0.5, 2.2), rr(0, 3), rr(0.7, 1.7), fine ? rr(0.010, 0.035) : rr(0.8, 2.2), 0.25); } }
    if (r.mode === 'face') {
      // 레일에 걸린 힘만큼 턴 바깥쪽으로 부채꼴 물보라가 퍼진다
      const f = r.fLat, sgn = Math.sign(f) || 1, e = clamp((Math.abs(f) - (f > 0 ? 8.5 : 2)) / 17 + 0.35 * Math.min(r.slip, 1), 0, 1) * clamp(r.V / 9, 0.3, 1.2), { fw, rt, nm, root } = rider;
      for (acc.rail += dt * (55 + (lite ? 420 : touch ? 760 : 2000) * e * e); acc.rail > 1; acc.rail--) {
        const j = Math.random(), o = -sgn * (1.5 + 6 * j) * e, h = (0.4 + 4.2 * (1 - j * 0.6)) * (0.15 + e) * (f > 0 ? 0.6 : 1), sp = rr(0.5, 1) * r.V * 0.35;
        tmp.copy(root.position).addScaledVector(fw, rr(-0.95, 0.15)).addScaledVector(rt, -sgn * 0.16);
        emit(tmp.x, tmp.y + 0.02, -tmp.z, fw.x * sp + rt.x * o + nm.x * h - peel * 0.75, fw.y * sp * 0.4 + rt.y * o + nm.y * h, -(fw.z * sp + rt.z * o + nm.z * h) - C * 0.4, rr(0.3, 0.9), Math.random() > 0.15 * Math.min(1, e * 1.6) ? rr(0.010, 0.045) : rr(0.14, 0.46) * (0.4 + e), 0.9);
      }
      // 손이 물을 스치면 물줄기가 튄다
      const hd = rider.hand, gap = hd.y - surfaceY(H, hd.x, -hd.z); if (r.s > -2 && gap < 0.12 && gap > -0.5) for (acc.hand += dt * (lite ? 60 : touch ? 170 : 420); acc.hand > 1; acc.hand--) emit(hd.x + rr(-0.1, 0.1), hd.y + rr(-0.02, 0.05), -hd.z + rr(-0.06, 0.06), -peel * 0.55 + rr(-2.5, 0), rr(0.4, 2.6), -C * 0.3 + rr(-1.4, 1), rr(0.2, 0.55), rr(0.010, 0.032), 1);
    }
    if (r.mode === 'take' && r.takeT < 1.1) for (acc.hand += dt * (touch ? 60 : 130); acc.hand > 1; acc.hand--) { const q = rider.root.position; emit(q.x + rr(-1.2, 0.7), q.y + 0.05, -q.z + (Math.random() < 0.5 ? -1 : 1) * rr(0.25, 0.45), -peel * 0.7 + rr(-1, 1), rr(0.4, 2.2), rr(-1.2, 1.2) - 2, rr(0.2, 0.5), rr(0.012, 0.04), 1); }
    if (r.mode === 'wipe' && r.wipeT < 2.2) { const h = rider.limp && rider.doll.P.hip ? rider.doll.P.hip.p : null, a = h ? h.x : r.pos[0], b = h ? h.y : r.pos[1], c = h ? -h.z : r.pos[2], w = 1 - ss(1.2, 2.2, r.wipeT), y = Math.max(b, surfaceY(H, a, c)); // 넘어진 몸 둘레로 거품이 뒤덮는다
      for (acc.wipe = (acc.wipe || 0) + dt * w * (lite ? 110 : touch ? 260 : 620); acc.wipe > 1; acc.wipe--) { const big = Math.random() < 0.6; emit(a + rr(-0.9, 0.9), y + rr(-0.15, 0.35), c + rr(-0.8, 0.8), -peel * 0.35 + rr(-2, 2), rr(0.4, big ? 2.2 : 4.5), -C * 0.2 + rr(-2, 2), rr(0.45, 1.1), big ? rr(0.5, 1.5) : rr(0.015, 0.06), big ? 0.35 : 0.9); } }
    if (rider.limp) for (const k in rider.doll.P) { const o = rider.doll.P[k], y = surfaceY(H, o.p.x, -o.p.z), in_ = o.p.y < y; if (wasIn[k] !== undefined && wasIn[k] !== in_) burst(5, () => emit(o.p.x + rr(-0.15, 0.15), y + 0.03, -o.p.z + rr(-0.15, 0.15), o.v.x * 0.4 - peel * 0.2 + rr(-1, 1), rr(0.6, 3.4), -o.v.z * 0.4 + rr(-1, 1), rr(0.3, 0.8), rr(0.012, 0.05), 1)); wasIn[k] = in_; } else for (const k in wasIn) delete wasIn[k];
    for (let i = 0; i < PN; i++) if (P.life[i] > 0) {
      const j = i * 3; P.life[i] -= dt; const dr = Math.min(1, dt * 1.5);
      P.v[j] += (-peel - P.v[j]) * dr; P.v[j + 1] -= 9.8 * P.g[i] * dt + P.v[j + 1] * dr * 0.5; P.v[j + 2] += (C + 3 - P.v[j + 2]) * dr;
      P.p[j] += P.v[j] * dt; P.p[j + 1] += P.v[j + 1] * dt; P.p[j + 2] += P.v[j + 2] * dt;
      const a = 1 - P.life[i] / P.max[i]; const S = P.size[i]; if (P.many[i]) { P.a[i * 2] = -S * (0.55 + 1.1 * a); P.a[i * 2 + 1] = P.life[i] > 0 ? Math.min(1, a * 14 + 0.5) * (1 - a) * 0.95 : 0; continue; }
      P.a[i * 2] = S < 0.14 ? S : S * (0.6 + 1.5 * a); P.a[i * 2 + 1] = P.life[i] > 0 ? (P.size[i] < 0.14 ? 1 - a : (1 - a) * (1 - a)) * Math.min(1, a * 12 + 0.4) * Math.min(1.5, 0.45 + 0.12 / P.size[i]) : 0;
    }
    // 항적 기록
    if (r.mode === 'face' || r.mode === 'take') { const X = r.s + r.curlX, l = trail[0]; if (!l || Math.abs(X - l.X) > 0.16 || r.time - l.t > 0.05) trail.unshift({ X, v: r.p * faceLen(H, r.s), t: r.time, cut: false, e: clamp((Math.abs(r.fLat) - 6) / 14, 0, 1), th: thr(r, rider) }); } else if (trail[0]) trail[0].cut = true;
    if (trail.length > TN) trail.length = TN;
  };
  F.upload = r => { updateTrail(r); updateSheet(r); for (const k of ['position', 'aS', 'aV']) pGeo.attributes[k].needsUpdate = true; };
  return F;
}
