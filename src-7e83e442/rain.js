// 지나가는 비: 해가 뜬 채 잠깐 내리는 하와이 소나기. 그치면서 해 반대편에 무지개가 걸린다
import * as THREE from '../vendor/three.module.js';
import { C, ss, surfaceY } from './wave.js';
const rr = (a, b) => a + Math.random() * (b - a), BX = 24, BY = 14, RAMP = 9;
export function createRain(U, fx, touch) {
  const N = touch ? 2200 : 4200, pos = new Float32Array(N * 12), seed = new Float32Array(N * 16), idx = new Uint16Array(N * 6);
  for (let i = 0; i < N; i++) { const q = [Math.random(), Math.random(), Math.random(), Math.random()]; for (let k = 0; k < 4; k++) { pos.set([k & 1 ? 1 : -1, k >> 1, 0], (i * 4 + k) * 3); seed.set(q, (i * 4 + k) * 4); } idx.set([0, 1, 2, 1, 3, 2].map(v => v + i * 4), i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(seed, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const off = { value: new THREE.Vector3() }, vel = { value: new THREE.Vector3(0, -8, 0) }, amt = { value: 0 };
  const m = new THREE.ShaderMaterial({ uniforms: { uSun: U.uSun, uSunCol: U.uSunCol, uAmb: U.uAmb, uPx: fx.uPx, uOff: off, uVel: vel, uAmt: amt }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aS; uniform vec3 uOff, uVel; uniform float uPx, uAmt; varying float vA; varying vec3 vD; varying vec2 vU;
      void main(){ vec3 B=vec3(${BX}.,${BY}.,${BX}.), p=mod(aS.xyz*B+uOff-cameraPosition,B)-B*.5; float k=.75+.5*aS.w; vec3 v=uVel*k, ax=normalize(v); float d=length(p), w=.0032+.004*aS.w, mn=.55*d/uPx; vA=pow(min(1.,w/mn),.62); w=max(w,mn);
        vec3 sd=normalize(cross(ax,p+vec3(.001,0.,0.))); vec3 q=p+ax*(position.y-.5)*length(v)*(.016+.010*aS.w)+sd*position.x*w; vD=p/d; vU=position.xy; vA*=smoothstep(.9,2.6,d)*smoothstep(${BX / 2}.,${BX / 2 - 4}.,length(p.xz))*step(aS.w,uAmt);
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+q,1.); }`,
    fragmentShader: `precision highp float; varying float vA; varying vec3 vD; varying vec2 vU; uniform vec3 uSun,uSunCol,uAmb;
      void main(){ float f=pow(max(dot(vD,uSun),0.),6.), a=vA*(1.-vU.x*vU.x)*(1.-pow(abs(vU.y*2.-1.),3.)); gl_FragColor=vec4(uAmb*1.5+uSunCol*(.13+.75*f),a*(.24+.34*f)); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; o.visible = false;
  // wait 다음 비까지 남은 초, t 이번 비가 내린 초, len 내리는 길이
  const R = { mesh: o, k: 0, bow: 0, wait: 80, t: 0, len: 0,
    clear() { R.k = R.bow = 0; R.t = R.len = 0; R.wait = rr(70, 120); o.visible = false; U.uRain.value = 0; },
    start(len = rr(34, 48)) { R.len = len; R.t = 0; },
    step(dt, on, r, tube) {
      if (R.len) { R.t += dt; if (R.t > R.len) { R.len = 0; R.wait = rr(140, 230); } } else if (on && (R.wait -= dt) < 0) R.start();
      R.k = R.len ? ss(0, RAMP, R.t) * (1 - ss(R.len - RAMP, R.len, R.t)) : 0;
      const b = R.len && R.t > R.len * 0.5 ? 1 : 0; R.bow += (b - R.bow) * Math.min(1, dt / (b ? 6 : 16)); // 무지개는 비가 그친 뒤에도 잠시 남는다
      U.uRain.value = R.k; const q = R.k * (1 - ss(0.35, 0.9, tube)); amt.value = q; o.visible = q > 0.02; if (!o.visible) return;
      vel.value.set(-r.peel - 1.5, -7.5, C * 0.5); off.value.addScaledVector(vel.value, dt); off.value.set(off.value.x % (BX * 100), off.value.y % (BY * 100), off.value.z % (BX * 100));
      if (fx.lite || r.mode === 'wipe') return; const [s, , n] = r.pos; // 물에 떨어져 튀는 방울
      for (R.dr = (R.dr || 0) + q * dt * (touch ? 90 : 220); R.dr > 1; R.dr--) { const a = s + rr(-7, 9), b2 = n + rr(-3, 8), y = surfaceY(r.H, a, b2); if (Number.isFinite(y)) fx.emit(a, y + 0.02, b2, -r.peel, rr(0.6, 1.5), -C * 0.4, rr(0.12, 0.26), rr(0.008, 0.018)); }
    } };
  return R;
}
