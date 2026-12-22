// 실제 하늘 사진(Poly Haven, CC0)과 거기서 얻는 조명
import * as THREE from '../vendor/three.module.js';
import { common } from './shaders.js';
export async function createSky(renderer, U) {
  const t = await new THREE.TextureLoader().loadAsync('assets/sky.webp');
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; U.tSky.value = t;
  const mat = env => new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=${env ? 'p' : 'p.xyww'}; }`,
    fragmentShader: `precision highp float; varying vec3 vD; ${common} void main(){ vec3 d=normalize(vD); vec3 c=skyAt(vec3(d.x,max(d.y,.0),d.z),0.); float a=max(dot(d,uSun),0.);
      ${env ? 'c=mix(c,vec3(.02,.13,.16)*1.5,smoothstep(.01,-.08,d.y));' : 'c+=uSunCol*(smoothstep(.99985,.99996,a)*60.+pow(a,2600.)*3.+pow(a,260.)*.35+pow(a,28.)*.07); c=mix(c,hazeAt(d),exp(-max(d.y,0.)*26.)*.55);'} gl_FragColor=vec4(c,1.); }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat(false)); dome.frustumCulled = false; dome.renderOrder = 5;
  const es = new THREE.Scene(), ed = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat(true)); es.add(ed);
  let rt; const light = () => { const pm = new THREE.PMREMGenerator(renderer), old = rt; rt = pm.fromScene(es, 0.02, 0.1, 100); pm.dispose(); old?.dispose(); return rt.texture; }; // 스팟마다 하늘이 달라지면 다시 만든다
  return { dome, light };
}
