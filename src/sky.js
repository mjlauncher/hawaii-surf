// 실제 하늘 사진(Poly Haven, CC0)과 거기서 얻는 조명
import * as THREE from '../vendor/three.module.js';
import { common } from './shaders.js';
export async function createSky(renderer, U) {
  const t = await new THREE.TextureLoader().loadAsync('assets/sky.webp');
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; U.tSky.value = t;
  const mat = env => new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=${env ? 'p' : 'p.xyww'}; }`,
    fragmentShader: `precision highp float; varying vec3 vD; ${common} void main(){ vec3 d=normalize(vD); vec3 c=skyRaw(vec3(d.x,max(d.y,.0),d.z),0.); float a=max(dot(d,uSun),0.);
      ${env ? 'c=mix(c,vec3(.02,.13,.16)*1.5,smoothstep(.01,-.08,d.y));' : 'c+=uSunCol*(smoothstep(.99985,.99996,a)*60.+pow(a,2600.)*3.+pow(a,260.)*.35+pow(a,28.)*.07); c=mix(c,vec3(dot(c,vec3(.3,.45,.25)))*vec3(.80,.86,.92),uRain*.42); c=mix(c,hazeAt(d),exp(-max(d.y,0.)*26.)*.55);'} gl_FragColor=vec4(c,1.); }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat(false)); dome.frustumCulled = false; dome.renderOrder = 5;
  // 반사용 하늘 굽기: 가로 한 바퀴 × 수평선~천정
  const W = 1024, H = 256, bt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }), empty = new THREE.DataTexture(new Uint8Array(4), 1, 1); empty.needsUpdate = true;
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const bs = new THREE.Scene(), bc = new THREE.Camera(), bL = Math.log2(t.image.width / W); U.uEnvL.value = bL;
  const bm = new THREE.Mesh(bg, new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; varying vec2 vU; ${common} void main(){ float a=(vU.x-.5)*6.2831853, e=vU.y*1.5707963; vec3 c=skyRaw(vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e)),${bL.toFixed(2)}); gl_FragColor=vec4(min(c,vec3(50.)),1.); }` })); bm.frustumCulled = false; bs.add(bm);
  const bake = () => { const o = renderer.getRenderTarget(); U.tEnv.value = empty; renderer.setRenderTarget(bt); renderer.render(bs, bc); renderer.setRenderTarget(o); U.tEnv.value = bt.texture; };
  const es = new THREE.Scene(), ed = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat(true)); es.add(ed);
  let rt; const light = () => { const pm = new THREE.PMREMGenerator(renderer), old = rt; rt = pm.fromScene(es, 0.02, 0.1, 100); pm.dispose(); old?.dispose(); return rt.texture; }; // 스팟마다 하늘이 달라지면 다시 만든다
  return { dome, light, bake };
}
