// 영화 같은 마무리: 넓은 밝기 범위로 그린 뒤 빛 번짐, 속도감 흐림, 색 보정을 입힌다
import * as THREE from '../vendor/three.module.js';
const VS = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export function createPost(renderer, touch) {
  const opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }, N = touch ? 4 : 6;
  const main = new THREE.WebGLRenderTarget(4, 4, { ...opt, depthBuffer: true, samples: touch ? 2 : 4 }), down = [], up = [];
  for (let i = 0; i < N; i++) { down.push(new THREE.WebGLRenderTarget(4, 4, opt)); if (i < N - 1) up.push(new THREE.WebGLRenderTarget(4, 4, opt)); }
  const cam = new THREE.Camera(), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(geo), sc = new THREE.Scene(); quad.frustumCulled = false; sc.add(quad);
  const mk = (u, fs) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 vU;' + fs, depthTest: false, depthWrite: false });
  const D = mk({ t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, `uniform sampler2D t; uniform vec2 px; uniform float first;
    vec3 s(vec2 o){ vec3 c=texture2D(t,vU+o*px).rgb; if(!(c.r+c.g+c.b<1e4)) c=vec3(0.); c=clamp(c,0.,40.); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=1./(1.+l*.06)*smoothstep(.75,2.6,l); } return c; }
    void main(){ vec3 c=s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625; gl_FragColor=vec4(c,1.); }`);
  const Up = mk({ t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } }, `uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=(2.-abs(float(x)))*(2.-abs(float(y)))/16.; c+=texture2D(b,vU+vec2(x,y)*px).rgb*w; } gl_FragColor=vec4(texture2D(t,vU).rgb+c*.92,1.); }`);
  const F = mk({ t: { value: null }, b: { value: null }, uC: { value: new THREE.Vector2(.5, .5) }, uS: { value: new THREE.Vector2(.5, .5) }, uBlur: { value: 0 }, uT: { value: 0 }, uAs: { value: 2 }, uExp: { value: .82 }, uWet: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, tN: { value: null }, uPx: { value: new THREE.Vector2() } }, `
    uniform sampler2D t,b,tN; uniform vec2 uC,uPx,uS; uniform vec3 uTint; uniform float uBlur,uT,uAs,uExp,uWet;
    float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537, c=v*(.983729*v+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/c),0.,1.); }
    void main(){
      vec2 uv=vU; float drop=0.;
      if(uWet>.01){ // 렌즈에 맺힌 물방울
        for(int i=0;i<2;i++){ float g=i==0?7.:15.; vec2 p=uv*vec2(uAs,1.)*g; vec2 id=floor(p); float r=h12(id+float(i)*17.); vec2 c=vec2(h12(id+3.1),h12(id+7.7))*.6+.2; vec2 q=(fract(p)-c); q.y*=.8; float R=.05+.24*r*r; q.x*=1.+.5*h12(id+5.3); float m=smoothstep(R,R*.55,length(q))*step(1.-uWet*.26,h12(id+9.4)); uv-=q/vec2(uAs,1.)/g*m*1.5; drop=max(drop,m); }
      }
      vec2 d=uv-uC; float l=length(d*vec2(uAs,1.)); vec2 sd=(uv-uS)*vec2(uAs,1.); vec2 st=d*uBlur*smoothstep(.30,1.15,l)*smoothstep(.16,.50,length(sd)); float j=h12(gl_FragCoord.xy+fract(uT)*61.);
      vec3 c=vec3(0.); for(int i=0;i<${touch ? 4 : 7};i++) c+=texture2D(t,uv-st*(float(i)+j)/${touch ? 4 : 7}.).rgb; c/=${touch ? 4 : 7}.;
      vec2 e=uPx; vec3 n4=texture2D(t,uv+vec2(e.x,0.)).rgb+texture2D(t,uv-vec2(e.x,0.)).rgb+texture2D(t,uv+vec2(0.,e.y)).rgb+texture2D(t,uv-vec2(0.,e.y)).rgb; vec3 dt=c-n4*.25; c+=clamp(dt,-.12,.12)*.45*(1.-smoothstep(.0,.02,uBlur*l*l)*.8);
      c=max(c,0.); c+=texture2D(b,uv).rgb*.115; c*=1.+drop*.10;
      c*=uExp*mix(1.,.72,smoothstep(.35,1.25,length((vU-.5)*vec2(uAs*.75,1.1))*1.25));
      c=aces(c*1.55*uTint);
      float L=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(L),c,1.10); c=mix(c,c*vec3(.94,1.01,1.07),(1.-smoothstep(0.,.45,L))*.8); c=mix(c,c*vec3(1.035,1.0,.95),smoothstep(.45,1.,L));
      c=pow(clamp(c,0.,1.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.16);
      c+=(h12(gl_FragCoord.xy*1.7+fract(uT*1.3)*97.)-.5)*.022; gl_FragColor=vec4(c,1.); }`);
  const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(sc, cam); }, sz = new THREE.Vector2();
  function resize() { renderer.getDrawingBufferSize(sz); main.setSize(sz.x, sz.y); let w = sz.x, h = sz.y; for (let i = 0; i < N; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); down[i].setSize(w, h); up[i]?.setSize(w, h); } }
  function render(scene, camera, o) {
    renderer.getDrawingBufferSize(sz); if (sz.x !== main.width || sz.y !== main.height) resize();
    renderer.setRenderTarget(main); renderer.render(scene, camera); const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    let src = main; for (let i = 0; i < N; i++) { D.uniforms.t.value = src.texture; D.uniforms.px.value.set(1 / src.width, 1 / src.height); D.uniforms.first.value = i ? 0 : 1; pass(D, down[i]); src = down[i]; }
    for (let i = N - 2; i >= 0; i--) { Up.uniforms.t.value = down[i].texture; Up.uniforms.b.value = src.texture; Up.uniforms.px.value.set(1 / src.width, 1 / src.height); pass(Up, up[i]); src = up[i]; }
    const f = F.uniforms; f.t.value = main.texture; f.b.value = src.texture; f.uC.value.copy(o.center); f.uS.value.copy(o.subject); f.uBlur.value = o.blur; f.uT.value = o.time % 10; f.uWet.value = o.wet; f.uAs.value = main.width / main.height; f.uPx.value.set(1 / main.width, 1 / main.height); pass(F, null);
    renderer.shadowMap.autoUpdate = sh;
  }
  return { render, resize, light(on = true) { main.samples = on ? 0 : touch ? 2 : 4; main.dispose(); }, exposure: F.uniforms.uExp, tint: F.uniforms.uTint };
}
