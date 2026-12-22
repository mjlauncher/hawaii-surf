// 실측 지형으로 만든 스팟별 해안: 지형(AWS Terrain Tiles / USGS), 항공사진(USGS), 건물(OpenStreetMap)
import * as THREE from '../vendor/three.module.js';
import { common } from './shaders.js';
const fogOf = d => `vec3 air(vec3 c, vec3 p){ vec3 v=p-cameraPosition; float l=length(v); vec3 d=v/l; float f=1.-exp(-l/${d.toFixed(1)}*exp(-max(p.y,0.)/1600.)); return mix(c, hazeAt(d)*vec3(.80,.92,1.06), f); }`;
let seed = 11, atlas; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function sprites() { if (atlas) return atlas; // 야자수, 넓은 나무, 파라솔, 돛단배를 한 장에
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  for (let k = 0; k < 2; k++) {
    g.save(); g.translate(128 + k * 256, 250); const bend = k ? -26 : 18; g.strokeStyle = '#6d5b46'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(bend * .2, -90, bend, -172); g.stroke(); g.strokeStyle = 'rgba(160,140,112,.7)'; g.lineWidth = 2.5; g.stroke();
    for (let i = 0; i < 17; i++) { const a = -Math.PI / 2 + (i / 16 - .5) * 4.4 + (rnd() - .5) * .2, L = 62 + rnd() * 22, x0 = bend, y0 = -174, x2 = x0 + Math.cos(a) * L, y2 = y0 + Math.sin(a) * L * .62 + 26, x1 = x0 + Math.cos(a) * L * .55, y1 = y0 + Math.sin(a) * L * .75 - 10, li = 22 + rnd() * 20 + (Math.sin(a) < 0 ? 12 : 0);
      for (let t = .08; t < 1; t += .035) { const u = 1 - t, x = u * u * x0 + 2 * u * t * x1 + t * t * x2, y = u * u * y0 + 2 * u * t * y1 + t * t * y2, w = 17 * Math.sin(Math.PI * Math.min(1, t * .85 + .12)); g.strokeStyle = `hsl(${78 + rnd() * 20},${38 + rnd() * 14}%,${li * .8}%)`; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7 - w * .25, y + w); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9 + w * .3, y - w * .35 + 4); g.stroke(); } }
    g.restore();
  }
  // 넓은 잎 나무: 크기가 다른 잎 덩어리를 뭉쳐 불규칙한 윤곽을 만든다
  g.save(); g.translate(640, 252); g.strokeStyle = '#463a2d'; g.lineCap = 'round'; for (const [x, y, w] of [[-6, -120, 11], [-44, -132, 6], [46, -140, 6], [14, -165, 6]]) { g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(x * .1, -60, x, y); g.stroke(); }
  const lobes = []; for (let i = 0; i < 15; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()); lobes.push([Math.cos(a) * r * 84, -118 + Math.sin(a) * r * 58 - (1 - Math.abs(Math.cos(a) * r)) * 22, 22 + rnd() * 22]); } lobes.sort((p, q) => q[1] - p[1]);
  for (const [x, y, r] of lobes) for (let i = 0; i < 210; i++) { const a = rnd() * 6.283, q = Math.pow(rnd(), .6) * 1.12, dx = Math.cos(a) * q * r * 1.18, dy = Math.sin(a) * q * r * .82, li = 9 + 20 * Math.max(0, .45 - dy / r * .75 + dx / r * .12) + rnd() * 7; g.fillStyle = `hsla(${76 + rnd() * 30},${30 + rnd() * 18}%,${li}%,.96)`; g.beginPath(); g.ellipse(x + dx, y + dy, 1.6 + rnd() * 3.4, 1.2 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); }
  g.restore();
  g.save(); g.translate(832, 252); g.strokeStyle = '#ddd'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -96); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-58, -70); g.quadraticCurveTo(-34, -118, 0, -122); g.quadraticCurveTo(34, -118, 58, -70); g.quadraticCurveTo(0, -84, -58, -70); g.fill(); g.restore();
  g.save(); g.translate(960, 250); g.fillStyle = '#f4f4f2'; g.beginPath(); g.moveTo(-52, -16); g.lineTo(56, -18); g.lineTo(44, 0); g.lineTo(-44, 0); g.fill(); g.fillStyle = '#fdfdfb'; g.beginPath(); g.moveTo(4, -22); g.lineTo(4, -232); g.quadraticCurveTo(-50, -110, -48, -28); g.fill(); g.fillStyle = '#eceff0'; g.beginPath(); g.moveTo(10, -22); g.lineTo(10, -200); g.quadraticCurveTo(44, -90, 54, -26); g.fill(); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 2; return atlas = t;
}
export async function createIsland(U, key, L0) {
  const [buf, map] = await Promise.all([fetch(`assets/${key}.bin`).then(r => { if (!r.ok) throw new Error(key + ' ' + r.status); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(`assets/${key}.jpg`)]);
  const FOG = fogOf(L0.fog), tc = L0.trees; seed = 11;
  map.colorSpace = THREE.NoColorSpace; map.anisotropy = 4;
  const [NA, NR, NB, n16] = new Int32Array(buf, 0, 4), fl = new Float32Array(buf, 16, 2 + NR), A0 = fl[0], A1 = fl[1], R = fl.subarray(2), hs = new Int16Array(buf, 16 + 4 * (2 + NR), NA * NR), bb = new Int16Array(buf, 16 + 4 * (2 + NR) + 2 * NA * NR, n16);
  const group = new THREE.Group(), ang = i => (A0 + (A1 - A0) * i / (NA - 1)) * Math.PI / 180;
  // 지형
  const pos = new Float32Array(NA * NR * 3), uv = new Float32Array(NA * NR * 2), idx = [];
  for (let j = 0, k = 0; j < NR; j++) for (let i = 0; i < NA; i++, k++) { const a = ang(i), h = hs[k] / 10; pos[k * 3] = Math.cos(a) * R[j]; pos[k * 3 + 1] = h > 0.4 ? h : Math.min(h, -1) - 2; pos[k * 3 + 2] = -Math.sin(a) * R[j]; uv[k * 2] = i / (NA - 1); uv[k * 2 + 1] = 1 - j / (NR - 1); if (i < NA - 1 && j < NR - 1 && Math.max(hs[k], hs[k + 1], hs[k + NA], hs[k + NA + 1]) > 4) idx.push(k, k + 1, k + NA, k + 1, k + NA + 1, k + NA); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const VS = `varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`;
  const land = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, tMap: { value: map } }, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: `precision highp float; varying vec2 vU; varying vec3 vP; uniform sampler2D tMap; ${common}${FOG}
    void main(){ vec3 c=pow(texture2D(tMap,vU).rgb,vec3(2.2)); if(vP.y<3.&&c.b>c.r*1.12) discard; float g=dot(c,vec3(.3,.6,.1)); c=mix(vec3(g),c,1.25)*vec3(1.10,1.0,.78)*1.05; float beach=smoothstep(.16,.34,g)*(1.-smoothstep(${L0.beach[0].toFixed(1)},${L0.beach[1].toFixed(1)},vP.y)); c=mix(c,vec3(.86,.74,.56)*.85,beach*.7); gl_FragColor=vec4(air(c,vP),1.); }` })); group.add(land);
  // 건물
  const bp = [], bn = [], bu = [], bc = [], bi = [], v2 = (x, y) => new THREE.Vector2(x, y);
  for (let b = 0, o = 0; b < NB; b++) { const n = bb[o++], h = bb[o++] / 10, y0 = bb[o++] / 10, P = []; for (let i = 0; i < n; i++) P.push([bb[o++] / 8, bb[o++] / 8]); const sd = rnd(), y1 = y0 + h;
    let L = 0; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], dx = q[0] - p[0], dw = q[1] - p[1], l = Math.hypot(dx, dw), k = bp.length / 3; bp.push(p[0], y0 - 3, -p[1], q[0], y0 - 3, -q[1], q[0], y1, -q[1], p[0], y1, -p[1]); for (let j = 0; j < 4; j++) { bn.push(dw / l, 0, dx / l); bc.push(sd, h); } bu.push(L, -3, L + l, -3, L + l, h, L, h); bi.push(k, k + 1, k + 2, k, k + 2, k + 3); L += l; }
    if (L0.houses) { // 낮은 주택은 모임지붕
      let cx = 0, cw = 0; for (const p of P) { cx += p[0] / n; cw += p[1] / n; } const top = y1 + Math.min(2.6, 0.9 + L * 0.022);
      for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], k = bp.length / 3, a = [q[0] - p[0], 0, -(q[1] - p[1])], b = [cx - p[0], top - y1, -(cw - p[1])]; let N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...N) * (N[1] < 0 ? -1 : 1) || 1; N = N.map(v => v / l); bp.push(p[0], y1, -p[1], q[0], y1, -q[1], cx, top, -cw); for (let j = 0; j < 3; j++) { bn.push(...N); bu.push(0, 0); bc.push(sd, h); } bi.push(k, k + 1, k + 2); }
      continue; }
    const k = bp.length / 3; for (const p of P) { bp.push(p[0], y1, -p[1]); bn.push(0, 1, 0); bu.push(0, 0); bc.push(sd, h); } for (const t of THREE.ShapeUtils.triangulateShape(P.map(p => v2(...p)), [])) bi.push(k + t[0], k + t[1], k + t[2]); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); G.setAttribute('aC', new THREE.Float32BufferAttribute(bc, 2)); G.setIndex(bi);
  group.add(new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: `attribute vec2 aC; varying vec2 vU,vC; varying vec3 vP,vNn; void main(){ vU=uv; vC=aC; vNn=normal; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `precision highp float; varying vec2 vU,vC; varying vec3 vP,vNn; ${common}${FOG} float h1(float x){ return fract(sin(x*127.1)*43758.5); }
    float band(float x,float a,float b){ float w=fwidth(x)*.75+1e-4, f=fract(x); float s=smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f)); return mix(s,b-a,smoothstep(.35,1.1,w)); }
    void main(){ vec3 n=normalize(vNn); float r=h1(vC.x*9.), r2=h1(vC.x*31.+2.); vec3 wall=mix(vec3(.74,.72,.67),vec3(.66,.58,.47),r*r); if(r2>.86) wall=vec3(.72,.50,.44); if(r2<.12) wall=vec3(.50,.53,.55);
      float nl=max(dot(n,uSun),0.); float side=step(.2,n.y); vec3 c=wall;
      if(side<.5){ float fl=vU.y/3.1, bay=vU.x/(3.4+2.*r); float win=band(fl,mix(.30,.42,r),.92)*mix(band(bay,mix(.08,.24,r2),.92),1.,step(.55,r)); float slab=band(fl,.0,.14); float shadeB=band(fl,.80,1.0); vec3 V=normalize(vP-cameraPosition); vec3 gl=mix(vec3(.12,.15,.18),skyAt(normalize(reflect(V,n)+vec3(0.,.15,0.)),5.)*.55,.45); float id=h1(floor(bay)*3.1+floor(fl)*17.+vC.x*50.); gl=mix(gl,wall*.55,step(.72,id)*.6*(1.-smoothstep(.3,1.,fwidth(fl)))); c=wall*(vec3(.46,.53,.62)+uSunCol*.34*nl); c=mix(c,gl,win*mix(.62,.34,smoothstep(500.,1600.,length(vP-cameraPosition)))); c*=1.-.25*shadeB*win; c+=wall*slab*.10*(.5+nl); }
      else c=${L0.houses ? 'mix(vec3(.20,.17,.15),r2>.6?vec3(.34,.20,.15):r2>.3?vec3(.30,.31,.32):vec3(.17,.23,.20),.8)' : 'wall*.62'}*(vec3(.46,.53,.62)+uSunCol*.34*nl);
      gl_FragColor=vec4(air(c,vP),1.); }` })));
  // 해변 나무·파라솔, 바다 위 돛단배
  const at = (i, j) => hs[j * NA + i] / 10, items = []; const put = (i, r, y, h, k, c) => items.push([Math.cos(ang(i)) * r, y, -Math.sin(ang(i)) * r, h, k, c]);
  const hAt = (f, r) => { let a = 0, b = NR - 1; while (b - a > 1) { const m = (a + b) >> 1; R[m] > r ? b = m : a = m; } return at(Math.min(NA - 1, Math.round(f)), b); };
  for (let i = 20; i < NA - 60; i++) { let j = 0; while (j < NR && at(i, j) < 0.9) j++; if (j >= NR - 4 || R[j] > 2400) continue; const r = R[j], w = r * (A1 - A0) / (NA - 1) * Math.PI / 180, cnt = x => Math.floor(x) + (rnd() < x % 1 ? 1 : 0);
    for (let q = cnt(w / tc.gap); q > 0; q--) { const f = i + rnd(), rr = r + tc.off + rnd() * tc.sp, y = hAt(f, rr); if (y > 0.8) { const pm = rnd() < tc.palm; put(f, rr, y - 0.4, tc.h[0] + rnd() * tc.h[1] + (pm ? tc.tall : 0), pm ? (rnd() < .5 ? 0 : 1) : 2, .75 + rnd() * .45); } }
    if (r < 1500) for (let q = cnt(w / L0.parasol); q > 0; q--) { const f = i + rnd(), rr = r + 5 + rnd() * Math.min(tc.off, 40) * .7; put(f, rr, hAt(f, rr) - .1, 2.5, 3, rnd()); }
    if (tc.hedge) for (let q = cnt(w / tc.hedge); q > 0; q--) { const f = i + rnd(), rr = r + tc.off - 4 + rnd() * 26, hh = 5 + rnd() * 5; put(f, rr, hAt(f, rr) - hh * (.36 + rnd() * .12), hh, 2, .75 + rnd() * .5); } // 줄기를 묻어 낮은 덤불로 쓴다
    for (let q = cnt(w / tc.back[2]); q > 0; q--) { const f = i + rnd(), rr = r + tc.back[0] + rnd() * tc.back[1], y = hAt(f, rr); if (y > .8) put(f, rr, y - .5, 8 + rnd() * 8, rnd() < tc.back[3] ? 0 : 2, .7 + rnd() * .4); } }
  if (L0.boats) for (const [a, r, h] of [[-0.35, 900, 13], [-0.62, 1700, 14], [0.10, 1250, 12], [-0.18, 2600, 15], [3.35, 1500, 14], [3.7, 2300, 13], [0.42, 620, 9]]) items.push([Math.cos(a) * r, -.4, -Math.sin(a) * r, h, 4, rnd()]);
  const Q = new THREE.InstancedBufferGeometry(); Q.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); Q.setIndex([0, 1, 2, 0, 2, 3]); Q.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(v => v.slice(0, 4))), 4)); Q.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(v => v.slice(4))), 2)); Q.instanceCount = items.length;
  const tr = new THREE.Mesh(Q, new THREE.ShaderMaterial({ uniforms: { ...U, tS: { value: sprites() } }, side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: `attribute vec4 aP; attribute vec2 aK; varying vec2 vU; varying float vK,vC; varying vec3 vP; void main(){ float k=aK.x; float x0=k<2.5?k*.25:(k<3.5?.75:.875), w=k<2.5?.25:.125; vU=vec2(x0+(position.x+.5)*w,position.y); vK=k; vC=aK.y; vec3 c=(modelMatrix*vec4(aP.xyz,1.)).xyz; vec3 r=normalize(vec3(-(c.z-cameraPosition.z),0.,c.x-cameraPosition.x)); vec3 p=c+r*position.x*aP.w*(k>2.5?.5:1.)*(fract(aK.y*7.)>.5?1.:-1.)+vec3(0.,position.y*aP.w,0.); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `precision highp float; varying vec2 vU; varying float vK,vC; varying vec3 vP; uniform sampler2D tS; ${common}${FOG} void main(){ vec4 t=texture2D(tS,vU); if(t.a<.22) discard; vec3 c=pow(t.rgb/max(t.a,.01),vec3(2.2)); if(vK<2.5) { float q=dot(c,vec3(.33)); c=mix(vec3(q),c,.72)*vec3(1.12,1.,.8)*1.25*vC*(.6+.6*vU.y); } else if(vK<3.5){ c*=.5+.6*(vC<.25?vec3(1.,.2,.12):vC<.5?vec3(.12,.35,.8):vC<.75?vec3(1.,.75,.15):vec3(1.)); } else c*=mix(vec3(1.),vC<.4?vec3(1.1,.35,.15):vec3(1.,.95,.9),step(.3,vU.y))*1.15; gl_FragColor=vec4(air(c,vP),t.a); }` })); tr.frustumCulled = false; group.add(tr);
  group.traverse(o => { o.frustumCulled = false; }); group.rotation.y = L0.rot; group.userData = { trees: items.length, buildings: NB }; return group;
}
