// 만난 풍경: 해변과 시간대 9가지, 그리고 바다에서 마주친 것들을 처음 볼 때 한 번 알려 주고 모아 둔다
import * as THREE from '../vendor/three.module.js';
import { SPOTS } from './spots.js';
import { TIMES } from './times.js';
import { save, persist } from './game.js';
export const MEET = { dolphin: ['돌고래 떼', '배와 파도를 따라 함께 달립니다'], turtle: ['푸른바다거북', '하와이 말로 호누라고 부릅니다'], whale: ['혹등고래', '겨울마다 알래스카에서 하와이로 옵니다'], rain: ['지나가는 비', '하와이에서는 비를 축복으로 여깁니다'], bow: ['무지개', '비가 그칠 때, 그리고 하날레이의 아침에 뜹니다'] };
export const sights = () => [...Object.keys(SPOTS).flatMap(k => Object.keys(TIMES).map(w => ({ id: k + '-' + w, name: SPOTS[k].name + ' ' + TIMES[w].name }))), ...Object.entries(MEET).map(([id, [name]]) => ({ id, name }))].map(o => ({ ...o, ok: !!save.seen[o.id] }));
export function createSights(life, bow, rain, cam, sun, tell) {
  const p = new THREE.Vector3(), a = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), held = {}; let here = '', stay = 0, tick = 0;
  const seen = (o, far) => { if (!o?.visible) return false; o.getWorldPosition(p); const d = p.distanceTo(cam.position); p.project(cam); return d < far && p.z < 1 && Math.abs(p.x) < 0.85 && Math.abs(p.y) < 0.85; };
  function arc() { // 무지개 활의 한 점이라도 화면 안에 있는가
    if (!bow.mesh.visible) return false; a.copy(sun).negate(); u.set(0, 1, 0).addScaledVector(a, -a.y).normalize(); v.crossVectors(a, u);
    for (let i = -4; i <= 4; i++) { const g = i * 0.28; p.copy(a).multiplyScalar(0.743).addScaledVector(u, 0.669 * Math.cos(g)).addScaledVector(v, 0.669 * Math.sin(g)); if (p.y < 0.06) continue; p.multiplyScalar(1000).add(cam.position).project(cam); if (p.z < 1 && Math.abs(p.x) < 0.8 && Math.abs(p.y) < 0.8) return true; } return false; }
  const add = (id, name, note) => { save.seen[id] = 1; persist(); tell(name, note, sights().filter(o => o.ok).length, sights().length); };
  return { step(dt, spot, when) {
    tick += dt; if (tick < 0.2) return; const e = tick; tick = 0; const k = spot + '-' + when; if (k !== here) { here = k; stay = 0; } stay += e;
    if (stay > 25 && !save.seen[k]) return add(k, SPOTS[spot].name + ' ' + TIMES[when].name);
    const D = life.debug, now = { dolphin: () => D.pod.some(d => seen(d.m, 60)), turtle: () => seen(D.turtle, 42), whale: () => seen(D.whale, 360), rain: () => rain.k > 0.6, bow: arc };
    for (const id in now) if (!save.seen[id]) { held[id] = now[id]() ? (held[id] || 0) + e : 0; if (held[id] > (id === 'bow' ? 2 : 0.7)) return add(id, ...MEET[id]); }
  } };
}
