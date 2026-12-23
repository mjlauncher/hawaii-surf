// 무지개: 태양 반대쪽 점을 중심으로 42도(바깥쪽 흐린 것은 51도)에 생긴다. 산보다 앞, 파도보다 뒤에 그린다
import * as THREE from '../vendor/three.module.js';
export function createBow(U) {
  const R = 1400, g = new THREE.SphereGeometry(R, 96, 14, 0, Math.PI * 2, 37 * Math.PI / 180, 18 * Math.PI / 180), amt = { value: 0 }, t = { value: 0 };
  const m = new THREE.ShaderMaterial({ uniforms: { uSun: U.uSun, uSunCol: U.uSunCol, uAmt: amt, uT: t }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vD=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 uSun,uSunCol; uniform float uAmt,uT;
      vec3 band(float a,float c,float s){ vec3 k=(vec3(a)-c-s*vec3(.62,.0,-.66))/vec3(.62,.58,.62); return exp(-k*k); }
      void main(){ vec3 d=normalize(vD); float a=degrees(acos(clamp(dot(d,-normalize(uSun)),-1.,1.)));
        vec3 c=band(a,41.6,1.)+vec3(.05)*smoothstep(42.,40.,a)*smoothstep(37.2,40.,a)+band((a-51.)*.62+51.,51.,-1.)*.22;
        float az=atan(d.z,d.x), rain=.62+.38*sin(az*5.+uT*.05)*sin(az*2.3-uT*.031+1.);
        gl_FragColor=vec4(c*vec3(1.,.86,.92)*uSunCol*uAmt*rain*smoothstep(-.012,.03,d.y)*mix(1.,.55,smoothstep(.1,.5,d.y)),1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 7; o.visible = false; const up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(); let on = false, clock = 0, t0 = 0; const B = {
    mesh: o, rain: 0, set(k) { on = k; t0 = performance.now() / 1000; o.visible = k; o.quaternion.setFromUnitVectors(up, v.copy(U.uSun.value).negate().normalize()); },
    // 소나기가 지나가듯 1분 반을 주기로 짙어졌다 옅어진다
    update(cam) { o.visible = on || B.rain > 0.02; if (!o.visible) return; clock = performance.now() / 1000 - t0; t.value = clock; amt.value = Math.max(on ? 0.085 * (0.55 + 0.45 * Math.sin(clock * 0.07 + 0.6)) : 0, 0.095 * B.rain); o.position.copy(cam.position); } }; return B;
}
