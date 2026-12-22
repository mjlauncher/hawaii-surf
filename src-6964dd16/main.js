// 하와이 서핑: 장면 준비, 게임 흐름, 화면 갱신
import * as THREE from '../vendor/three.module.js';
import { C, PERIOD, clamp, mix, ss, params, setShape, surfaceY, bend, W } from './wave.js';
import { Ride, RIDE, BOARD } from './physics.js';
import { SPOTS } from './spots.js';
import { TIMES, sunOf, expOf } from './times.js';
import { BOARDS } from './boards.js';
import { createInput } from './input.js';
import { createSurfer } from './surfer.js';
import { createRider } from './rider.js';
import { createLeash } from './leash.js';
import { createFx } from './fx.js';
import { createCamera } from './camera.js';
import { createReplay } from './replay.js';
import { createFilm } from './film.js';
import { createGame, save, persist, unlocked } from './game.js';
import { createUI } from './ui.js';
import { daily, dailyDone } from './daily.js';
import { createLife } from './life.js';
import * as T from './textures.js';
import { createAudio } from './audio.js';
import { oceanVert, oceanFrag } from './shaders.js';
import { createSky } from './sky.js';
import { createBow } from './bow.js';
import { createRain } from './rain.js';
import { createSights } from './sights.js';
import { createIsland } from './island.js';
import { createPost } from './post.js';

const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches;
const box = $('game'), canvas = $('c');
const fail = m => { $('err').firstChild.textContent = m; $('err').style.display = 'flex'; };
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch { fail('이 브라우저에서는 3D 화면을 열 수 없습니다. 최신 버전의 Chrome 또는 Safari로 열어 주세요.'); throw new Error('no webgl2'); }
renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('화면이 중단되었습니다. 다시 시도를 눌러 주세요.'); });

// ── 장면 공통 값 ──
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 2, 0.2, 26000), sun = new THREE.Vector3(0.711, 0.530, 0.462).normalize();
const V3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), V4 = (...a) => ({ value: new THREE.Vector4(...a) });
const U = {
  uSun: { value: sun }, uSunCol: { value: new THREE.Color(3.0, 2.62, 2.08) }, uAmb: V3(0.36, 0.50, 0.66), tSky: { value: null }, tEnv: { value: null }, uEnvL: { value: 2 }, uFlip: { value: 1 }, uSkyA: V4(0, 0, 0, 0), uLand: V3(1, 1, 1), uZen: V3(), uHor: V3(), uGlow: V3(), uCld: V3(),
  uTime: { value: 0 }, uH: { value: 3 }, uCurlX: { value: 0 }, uCt: { value: 0 }, uB0: V3(0, -99, 0), uB1: V3(0, -98, 0), uBd: V3(0, -99, 0), uBf: V3(1, 0, 0),
  uS1: V4(3, 42, 35, 170), uS2: V4(1.3, 1.1, 0.09, 0.4), uLag: V4(6, 260, 0, 0), uDeep: V3(), uShal: V3(), uRain: { value: 0 },
};
const an = Math.min(touch ? 2 : 4, renderer.capabilities.getMaxAnisotropy()); // 높이면 선명하지만 급격히 느려진다
U.tRip = { value: T.ripples(an, touch ? 256 : 512) }; U.tFoam = { value: T.foam(touch ? 1 : 2) };

// ── 바다: 뒷바다부터 파도, 앞바다까지 한 장의 그물 ──
function oceanGeo(q) {
  const rows = [], cols = [], [a, b, d, f, half] = q, add = (seg, n) => { for (let i = 0; i <= n; i++) rows.push([seg, i / n]); };
  for (let i = a; i >= 0; i--) rows.push([0, i / a]); add(1, b); add(2, b); add(3, d); add(4, f);
  const k = Math.log(8000 / 9) / half; for (let i = -half; i <= half; i++) cols.push(3 + Math.sign(i) * 9 * (Math.exp(Math.abs(i) * k) - 1));
  for (let s = -19; s <= 1; s += touch ? 0.62 : 0.4) cols.push(s); for (let s = -52; s < -19; s += touch ? 1.3 : 0.85) cols.push(s); cols.sort((x, y) => x - y); for (let i = cols.length - 1; i > 0; i--) if (cols[i] - cols[i - 1] < 0.16) cols.splice(i, 1); // 립이 떨어지는 곳은 촘촘하게
  const R = rows.length, S = cols.length, pos = new Float32Array(R * S * 3), seg = new Float32Array(R * S), t = new Float32Array(R * S), idx = new Uint32Array((R - 1) * (S - 1) * 6);
  let i = 0, o = 0;
  for (const [sg, tt] of rows) for (const s of cols) { pos[i * 3] = s; seg[i] = sg; t[i++] = tt; }
  for (let r = 0; r < R - 1; r++) for (let c = 0; c < S - 1; c++) { const p = r * S + c; idx.set([p, p + 1, p + S, p + 1, p + S + 1, p + S], o); o += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeg', new THREE.BufferAttribute(seg, 1)); g.setAttribute('aT', new THREE.BufferAttribute(t, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
const ocean = new THREE.Mesh(oceanGeo(touch ? [64, 12, 36, 52, 120] : [76, 16, 48, 60, 160]), new THREE.ShaderMaterial({ uniforms: U, vertexShader: oceanVert, fragmentShader: oceanFrag, side: THREE.DoubleSide, alphaToCoverage: true }));
ocean.frustumCulled = false; scene.add(ocean);

// ── 하늘·섬·서퍼 (실사 자료) ──
const islands = {}, loadIsland = k => islands[k] ||= createIsland(U, k, SPOTS[k].land).catch(e => { delete islands[k]; throw e; });
const [h0, h1] = location.hash.slice(1).split('/');
let sky, island, surfer, spot = SPOTS[h0] ? h0 : SPOTS[save.spot] ? save.spot : 'waikiki', when = TIMES[h1] ? h1 : TIMES[save.when] ? save.when : 'noon';
const post = createPost(renderer, touch), input = createInput(box, $('go'), () => box.classList.contains('rot'));
try {
  [sky, island, surfer] = await Promise.all([createSky(renderer, U), loadIsland(spot), createSurfer(touch)]); scene.add(sky.dome); scene.environmentIntensity = 1.15;
} catch (e) { fail('화면 자료를 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.'); throw e; }
scene.add(surfer.root);
const dl = new THREE.DirectionalLight(new THREE.Color(1, 0.88, 0.72), 4.3); dl.castShadow = true; dl.shadow.mapSize.setScalar(touch ? 512 : 1024);
Object.assign(dl.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 1, far: 14 }); dl.shadow.bias = -0.0012; dl.shadow.normalBias = 0.012; dl.shadow.radius = 2.5; scene.add(dl, dl.target);
const rider = createRider(surfer), fx = createFx(scene, U, touch), camera = createCamera(cam, input, rider), life = createLife(scene, U, surfer), replay = createReplay();
camera.touch = touch; life.link(fx); life.eye = cam.position; const leash = createLeash(surfer, touch); scene.add(leash.mesh); const bow = createBow(U); scene.add(bow.mesh); const rain = createRain(U, fx, touch); scene.add(rain.mesh); const sight = createSights(life, bow, rain, cam, sun, (name, note, n, all) => ui.meet(name, note, n, all));
const audio = createAudio(), ui = createUI(box, touch), game = createGame(ui), ride = new Ride(), film = createFilm(renderer.domElement, audio);

// 파도 모양, 물빛, 햇빛, 풍경을 고른 스팟과 시간대로 바꾼다
function applySpot(k, w, isl) { game.when = w;
  const c = SPOTS[k], h = c.shape, l = c.look, tm = TIMES[w], sc = tm.sun || l.sun, set = (u, a) => U[u].value.set(...a);
  if (island) scene.remove(island); island = isl; spot = k; when = w; scene.add(isl);
  setShape(h); Object.assign(RIDE, { spit: false }, c.ride); U.uS1.value.set(h.Lb, h.st, h.h0, h.h1); U.uS2.value.set(h.thr, h.wd, h.lip, h.hmin);
  sunOf(k, w, sun); set('uLag', l.lagoon); set('uDeep', l.deep); set('uShal', l.shal); U.uDeep.value.multiplyScalar(tm.water); U.uShal.value.multiplyScalar(tm.water); U.uFlip.value = l.flip;
  U.uSunCol.value.setRGB(...sc); set('uAmb', tm.amb); set('uSkyA', tm.sky); set('uLand', tm.land); set('uZen', tm.zen); set('uHor', tm.hor); set('uGlow', tm.glow); set('uCld', tm.cloud); post.exposure.value = expOf(k, w); post.tint.value.set(...tm.tint);
  dl.color.setRGB(1, 0.88 * Math.pow(sc[1] / sc[0] / 0.873, 0.5), 0.72 * Math.pow(sc[2] / sc[0] / 0.693, 0.5)); sky.bake(); scene.environment = sky.light(); life.spot(k, w); bow.set(!!c.bow?.includes(w)); save.spot = k; save.when = w; persist();
}

// ── 한 걸음 ──
let fresh = false, state = 'menu', auto = qs.has('auto'), fade = 0, lite = false, wet = 0, drift = 0, open = 1, after = null, view = ride;
const tmp = new THREE.Vector3(), o1 = new THREE.Vector3(), iq = new THREE.Quaternion(), subj = new THREE.Vector3(), vpC = new THREE.Vector2(0.5, 0.5), playing = () => state === 'play';
// 첫 화면 뒤에서 스스로 타는 서퍼
function autoInput(t) { if (ride.inTube) return { x: 0, boost: t % 2.6 < 0.8 }; if (ride.mode === 'air') return { x: 0, boost: ride.airT < 0.7 }; const c = t % 9; return { x: c < 1.0 ? -0.75 : c < 2.3 ? 0.95 : c < 5 ? 0 : c < 5.8 ? -1 : 0, boost: c < 2.3 }; }
function step(dt, inp) {
  ride.update(dt, inp); if (ride.mode === 'air' && ride.grab > 0.5) ride.grabbed = rider.mute ? 2 : 1;
  const ev = ride.events.splice(0); replay.record(ride, ev); for (const e of ev) react(e, ride);
  if (tour) { show(dt, ride); return; } const got = game.step(dt, ride, ev); for (const e of got) replay.mark(e); if (got.length && playing()) audio.trick(Math.max(...got.map(e => e.pts)), got[got.length - 1].chain); { const e = got.find(e => e.tube > 1.5); if (e && playing()) { fade = Math.max(fade, 0.45); audio.hit(0.45); ui.buzz(45); camera.shake = Math.max(camera.shake, 0.5); fx.exit(ride); } } { const e = got.find(e => e.tube > 3 || e.pts > 4.2); if (e) rider.proud(e.tube > 5 ? 9 : e.pts); }
  show(dt, ride); if (playing()) flow(dt);
}
function react(e, r) {
  fx.event(e, r); if (e.type === 'land') camera.shake = Math.min(1, e.hard * 0.7); if (e.type === 'wipe') camera.shake = 1;
  if (!playing()) return; audio.event(e, r); if (e.type === 'land') ui.buzz(18); if (e.type === 'wipe') { ui.buzz(60); if (r.s < -0.8 && !camera.shot) fade = Math.max(fade, 1); } if (e.type === 'lip') ui.buzz(8);
}
// 물리 상태 r 을 화면에 옮긴다 (실제 플레이와 다시보기가 함께 쓴다)
function show(dt, r) {
  view = r; U.uTime.value += dt; U.uH.value = r.H; U.uCurlX.value = r.curlX % PERIOD; U.uCt.value = (C * r.time) % PERIOD;
  rider.update(dt, r); const root = surfer.root, H = r.H, limp = rider.limp; leash.step(dt, rider.fw, r.mode === 'air' ? 3 : r.V || 0, limp);
  U.uB0.value.set(-0.04, 0.12, -0.07).applyMatrix4(root.matrixWorld); U.uB1.value.copy(surfer.head.P).multiplyScalar(0.01).applyMatrix4(root.matrixWorld); U.uBd.value.copy(root.position); U.uBf.value.copy(rider.fw); if (limp) U.uBd.value.y = -99;
  { const [s0, y0, n0] = r.pos, S = s0 + Math.max(n0, 0) * sun.x / sun.z, lit = (n0 < 0 ? 1 : ss(-1, 1.3, y0 + 0.9 + n0 * sun.y / sun.z - params(H, S).H * 0.97)) * (r.mode === 'face' ? 1 - 0.92 * ss(0.5, -3, s0) : 1); open = mix(open, lit, Math.min(1, dt * 6)); dl.intensity = 4.0 * TIMES[when].key * mix(0.22, 1, open) * (1 - 0.3 * rain.k); }
  scene.environmentIntensity = 1.15 * (1 - 0.5 * (r.mode === 'face' ? ss(0.5, -3, r.s) : 0)); // 배럴 안에서는 하늘이 물에 가린다
  dl.target.position.copy(root.position).addScaledVector(rider.nm, limp ? 0 : 0.8); dl.position.copy(dl.target.position).addScaledVector(sun, 7); dl.target.updateMatrixWorld();
  wet = r.mode === 'wipe' && r.pos[1] < 0.2 ? Math.min(1, wet + dt * 2) : r.mode === 'take' ? 0 : Math.max(0, wet - dt * 0.6); drift += dt / 100 * (1 - drift); input.tick(dt);
  fx.step(dt, r, rider); life.step(dt, r, camera); camera.update(dt, r); if (state === 'menu') { cam.updateMatrixWorld(); cam.rotateX(-0.13); } rain.step(dt, state === 'play' && game.mode === 'free' && !tut, r, camera.tubeK); bow.rain = rain.bow;
  const dark = state !== 'replay' && r.mode === 'wipe' && r.wipeT > r.wipeLen - 0.45 && !ride.hold ? 1 : 0; fade += (dark - fade) * Math.min(1, dt * (dark ? 9 : 3.5));
}
// 감상하기: 게임이 스스로 타고, 방송처럼 몇 초마다 다른 자리에서 보여 준다. 화면을 드래그하면 그 시점이 이어진다
let tour = null; const VIEWS = [null, 'high', 'peel', 'drone', 'front', null, 'high', 'back', 'peel', 'shore', 'low'];
const eyeA = new THREE.Vector3(), eyeB = new THREE.Vector3(), eyeQ = new THREE.Vector3(); let hid = 0;
// 카메라와 서퍼 사이를 물이나 떨어지는 립이 가리는가
function veiled() {
  const H = ride.H, a = eyeA.copy(cam.position), b = eyeB.set(0, 0.9, 0).applyQuaternion(surfer.root.quaternion).add(surfer.root.position), q = eyeQ; let was = null;
  const lip = p => { if (p.x >= 0) return null; const k = params(H, p.x), n = -p.z - bend(p.x), t = n / (W.thr * k.H); return t < 0 || t > k.u || k.m > 0.5 ? null : p.y - (k.H - 0.95 * k.H * t * t + 0.1 * k.H * t); };
  for (let i = 0; i <= 20; i++) { q.lerpVectors(a, b, i / 20); if (i < 19 && q.y < surfaceY(H, q.x, -q.z) - 0.05) return true; const l = lip(q); if (l !== null && was !== null && l * was < 0) return true; was = l; }
  return false;
}
function tourShot(dt) {
  hid = camera.shot && !camera.snap && ride.mode !== 'wipe' && veiled() ? hid + dt : 0;
  const T = tour; T.age += dt; if (T.age > 62 && !ride.inTube && ride.mode === 'face') travel(T); const loose = input.looking || input.idle < 3.5; if (loose) { if (camera.shot) { camera.shot = null; camera.snap = true; } T.left = 5; return; }
  T.left -= dt; const cut = camera.shot && ride.mode === 'take' || ride.mode === 'wipe' && camera.shot && camera.shot !== 'shore' || ride.s < 0.5 && /glide|back|high|shore|coast/.test(camera.shot) || hid > 0.5; if (T.left > 0 && !(cut && !T.cut)) return; T.cut = cut;
  let v = ride.inTube ? (T.last === 'tube' ? 'peel' : T.last === 'peel' ? null : 'tube') : cut ? null : VIEWS[T.i++ % VIEWS.length]; if (v === T.last && v) v = null; T.last = v; T.left = ride.inTube ? 4 : v === 'glide' || v === 'peel' || v === 'coast' ? 7 : v ? 5.5 : 9; camera.shot = v; camera.snap = true; fade = Math.max(fade, 0.55);
}
// 1분마다 다음 시간대로, 하루가 끝나면 다음 해변으로 옮긴다
async function travel(T) {
  T.age = -1e9; const ks = Object.keys(SPOTS), ws = Object.keys(TIMES), i = ws.indexOf(when) + 1, w = ws[i % ws.length], k = i < ws.length ? spot : ks[(ks.indexOf(spot) + 1) % ks.length];
  try { const isl = await loadIsland(k); if (tour !== T || state === 'menu') return; const moved = k !== spot; T.go = () => { applySpot(k, w, isl); fade = 1; if (moved) { ride.time = 0; ride.reset(); fx.clear(); replay.clear(); drift = 0; } camera.shot = null; camera.reset(); T.left = 9; T.last = null; T.age = 0; history.replaceState(null, '', location.pathname + location.search + '#' + k + '/' + w); ui.say(SPOTS[k].name + ' · ' + TIMES[w].name, 3500); }; }
  catch { T.age = 0; }
}
// 파도가 끝난 뒤: 점수 → 다시보기 → 다음 파도
function flow(dt) {
  if (!ride.over || tour) return; if (after) { after.t += dt; if (after.t > after.wait) next(); return; }
  const o = game.endWave(ride, ride.mode === 'wipe' ? '넘어짐' : ride.ebb >= 1 ? '파도가 끝남' : '파도에서 나옴'), heat = game.mode === 'heat', best = o.best;
  after = { t: 0, wait: heat ? 2.4 : 0, o }; if (heat) { ui.card(o, game); ui.table(game); audio.score(o.score); } else if (o.score > 2 && !tut) ui.say(`이번 파도 ${o.score.toFixed(2)}점 · ${o.band}${o.rec ? ' · 최고 기록' : ''}`, 2800);
  let clip = best && best.pts > (heat ? 1.2 : 2.6) && save.set.replay !== false && replay.clip(); if (clip && !(best4?.pts > clip.pts)) best4 = clip;
  // 대회에서는 흐름이 끊기지 않게 하고, 끝난 뒤 가장 좋았던 장면 하나만 보여 준다
  if (heat) { if (clip && !(heatClip?.pts > clip.pts)) heatClip = clip; clip = o.done || game.t <= 0 ? heatClip : null; if (clip) { $('skip').textContent = '이번 대회 최고 장면 · 화면을 누르면 넘어갑니다'; heatClip = null; } }
  if (clip) startReplay(clip);
}
function next() { const o = after?.o; after = null; ui.uncard(); if (o && (o.done || (game.mode === 'heat' && game.t <= 0))) finish(); else restart(); }
// 실제 바다처럼 파도 크기가 돌아가며 달라지고, 다섯 번에 한 번은 큰 파도가 온다(자유 라이딩만)
let heatClip = null; const SET = [1, 0.9, 1.08, 0.94, 1.24]; let setN = 0; const setK = () => game.mode === 'free' && !tour && !tut ? SET[setN % 5] : 1;
function restart() { warnN = 0; warnAt = -99; if (game.mode === 'free' && !tour) { ride.size = ride.sz = (SIZE[save.set.size] ?? 1) * setK(); if (setN % 5 === 4 && !tut) { ride.time += ((0.4 - ride.time * 0.13) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) / 0.13; ui.note('큰 파도가 옵니다', 2400, 4000); /* 너울이 가장 높아지는 때로 옮긴다 */ } setN++; } ride.hold = true; ride.over = false; ride.reset(); camera.reset(); fx.trail.length = 0; replay.clear(); fade = 1; }
function startReplay(clip) { state = 'replay'; if (game.mode === 'heat') ui.hush(); box.classList.add('replay'); $('skip').classList.remove('off'); camera.reset(); fx.trail.length = 0; wet = 0; fade = 0.8; replay.play(clip); }
function endReplay(whole) { if (film.on) return endFilm(!!whole); state = 'play'; box.classList.remove('replay'); $('skip').classList.add('off'); $('skip').textContent = '다시보기 · 화면을 누르면 넘어갑니다'; camera.shot = null; next(); if (state === 'play' && game.mode === 'free' && film.ok && !save.filmTip) { save.filmTip = true; persist(); ui.say('일시정지를 누르면 방금 장면을 영상으로 만들 수 있습니다', 4200); } }
function stepReplay(dt) { const f = replay.next(dt); if (!f) return endReplay(true); if (f.shot !== camera.shot) { camera.shot = f.shot; camera.snap = true; } for (const e of f.events) fx.event(e, f.r); show(dt * f.rate, f.r); }

// 부서지는 물이 어느 쪽에서 얼마나 가까이 오는지: 소리의 좌우와 화면 가장자리의 흰 기운으로 알려 준다
let edge = 0, warnN = 0, warnAt = -99, warnOn = false, wasGas = false;
function danger(dt) {
  o1.set(0, view.H * 0.5, 1).sub(cam.position).applyQuaternion(iq.copy(cam.quaternion).invert()); const pan = clamp(o1.x / (Math.hypot(o1.x, o1.z) || 1), -1, 1), live = playing() && state === 'play' && !tour && !camera.shot, r = ride;
  const want = live && (r.mode === 'face') ? Math.max(ss(5.5, 0.5, r.s) * (1 - camera.tubeK) * 0.75, (r.sink || 0) * 0.95) : 0; edge += (want - edge) * Math.min(1, dt * 5); const e = $('edge'); e.style.opacity = edge.toFixed(2); e.classList.toggle('l', pan < 0); e.classList.toggle('all', camera.tubeK > 0.5);
  const shut = r.call < 0.35; if (live && r.lazy > (shut ? 0.8 : 1.6) && !r.letGo && warnN < 3 && r.time - warnAt > 5) { warnN++; warnAt = r.time; warnOn = true; ui.warn(shut ? '배럴이 닫힙니다. 가속을 눌러 빠져나가세요' : '거품이 밀려옵니다. 가속을 톡톡 누르세요', 2200); ui.buzz(20); } if (warnOn && !(live && r.inTube)) { warnOn = false; ui.warn('', 0); } if (live && r.inTube && !warnOn && r.time - warnAt > 5 && !tut && (save.tubeTip || 0) < 3 && camera.tubeK > 0.6) { save.tubeTip = (save.tubeTip || 0) + 1; persist(); warnAt = r.time - 3; warnOn = true; ui.warn('배럴 안에서는 엄지를 놓고 가속을 톡톡', 2600, true); } box.classList.toggle('gas', live && r.inTube && shut && r.lazy > 0.8 && !input.boost);
  const gas = live && input.boost && r.mode === 'face'; if (gas && !wasGas) ui.buzz(10); wasGas = gas; return pan;
}

// ── 그리기 ──
let camHold = null;
function freeCam() { const p = surfer.root.position, z = input.zoom, y = input.yaw; o1.copy(camHold).multiplyScalar(z); const x = o1.x * Math.cos(y) + o1.z * Math.sin(y), w = -o1.x * Math.sin(y) + o1.z * Math.cos(y); tmp.set(p.x, p.y + 0.7, p.z); cam.position.set(p.x + x, Math.max(0.4, p.y + 0.7 + o1.y + input.pitch * 4 * z), p.z + w); camera.avoid(cam.position, tmp, view.H, view.mode === 'face' && view.s < 0.5); cam.lookAt(tmp); }
function render() {
  const r = view; fx.upload(r); sky.dome.position.copy(cam.position); bow.update(cam); island.position.set(-420 * drift, 0, 0);
  cam.updateProjectionMatrix(); fx.uPx.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
  cam.updateMatrixWorld(); cam.getWorldDirection(tmp); const ahead = Math.max(0, tmp.x), still = r.mode === 'wipe' || camera.shot || state === 'photo' || state === 'pause';
  o1.copy(cam.position); o1.x += 400; o1.project(cam); { const f = v => Number.isFinite(v) ? clamp(v * 0.5 + 0.5, -0.5, 1.5) : 0.5; vpC.set(f(o1.x), f(o1.y)); } // 정확히 옆을 볼 때는 소실점이 없다
  subj.copy(surfer.root.position); subj.y += 0.8; subj.project(cam); subj.set(subj.x * 0.5 + 0.5, subj.y * 0.5 + 0.5, 0);
  post.render(scene, cam, { center: vpC, blur: still ? 0 : ahead * ahead * (0.012 + 0.055 * ss(9, 17, r.V)), subject: subj, time: U.uTime.value, wet }); $('fade').style.opacity = state === 'photo' ? 0 : fade.toFixed(3);
  const k = playing() && touch ? input.knob : null, z = v => v + 'px'; $('ring').style.opacity = $('dot').style.opacity = k ? 1 : 0;
  if (k) { $('ring').style.left = z(k.ox); $('dot').style.left = z(k.ox); $('ring').style.top = z(k.oy); $('dot').style.top = z(k.oy - input.x * 40); }
}

// ── 화면 크기, 회전, 화질 자동 조절 ──
let scale = Math.min(devicePixelRatio || 1, touch ? 1.35 : 1.5); const maxScale = Math.min(devicePixelRatio || 1, 2);
function resize() {
  const rot = touch && innerHeight > innerWidth; box.classList.toggle('rot', rot);
  const w = rot ? innerHeight : innerWidth, h = rot ? innerWidth : innerHeight; if (!w || !h) return;
  renderer.setPixelRatio(scale); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); post.resize();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
const slow = []; let capped = false;
const goLite = (on = true) => { if (lite === on) return; lite = fx.lite = on; post.light(on); dl.castShadow = !on; };
function gfx(v) { if (v === 'low') { scale = Math.min(maxScale, 0.75); goLite(); } else { goLite(false); capped = false; slow.length = 0; scale = v === 'high' ? maxScale : Math.min(maxScale, touch ? 1.35 : 1.5); } resize(); }
let last = 0, ema = 16, tune = 0, frames = 0, fps = 0, ft = 0;
function adapt(raw) {
  if (raw < 200) { ema += (raw - ema) * 0.05; tune += raw; frames++; ft += raw; if (ft > 1000) { fps = frames * 1000 / ft; frames = ft = 0; } }
  // 느리면 해상도를 낮추고, 그래도 느리면 효과를 줄인다. 낮춰도 30fps 그대로면 기기의 절전 제한이므로 화질을 되돌린다
  if ((save.set.gfx || 'auto') !== 'auto' || raw >= 200 || tune <= (U.uTime.value < 15 ? 1300 : 2500)) return; tune = 0; const o = scale;
  if (ema > 24 && !capped) {
    if (slow.length >= 3 && ema > 32 && ema < 35 && Math.abs(slow[1] - ema) < 1.2) { capped = true; scale = Math.min(maxScale, touch ? 1.2 : 1.5); }
    else { slow.push(ema); scale = Math.max(0.6, scale * 0.82); if (o === scale) goLite(); }
  } else if (ema < 17.5 && scale < maxScale && !lite) { slow.length = 0; scale = Math.min(maxScale, scale * 1.05); }
  if (o !== scale) resize();
}
// 비·무지개·고래처럼 나중에 나타나는 것도 표지 사진이 떠 있는 동안 한 번 그려 둔다. 타는 중에 처음 나타날 때 끊기지 않게 한다
function warm() { const h = [], c = []; life.warm?.(true); scene.traverse(o => { if (!o.visible) { h.push(o); o.visible = true; } if ((o.isMesh || o.isPoints || o.isLine) && o.frustumCulled) { c.push(o); o.frustumCulled = false; } }); try { bow.rain = 1; render(); } catch (e) { console.warn(e); } bow.rain = 0; for (const o of h) o.visible = false; for (const o of c) o.frustumCulled = true; life.warm?.(false); }
let lit1 = false; function loop(now) { requestAnimationFrame(loop); if (!lit1) warm(); frame(now); if (!lit1) { lit1 = true; if (!renderer.getContext().isContextLost()) $('err').style.display = 'none'; $('menu').classList.remove('loading'); const cv = $('cover'); if (cv) { cv.style.opacity = 0; setTimeout(() => cv.remove(), 1000); } } } // 첫 장면이 그려지면 표지 사진을 걷는다
function frame(now) {
  const raw = now - last; last = now; if (window.__game.manual) { render(); return; }
  const dt = Math.min(raw / 1000, 0.05); if (dt <= 0) return; adapt(raw); const pad = input.poll(dt); if (pad) padKeys(pad);
  if (state === 'pause' || state === 'photo') { if (state === 'photo') freeCam(); render(); return; }
  if (state === 'replay') stepReplay(dt); else { if (tour) { if (tour.go) { const f = tour.go; tour.go = null; f(); } tourShot(dt); } const inp = winEnd ? { x: 0, boost: false } : playing() && !auto ? input : autoInput(ride.time), n = dt > 0.025 ? 2 : 1; for (let i = 0; i < n && state !== 'replay'; i++) step(dt / n, inp); }
  if (winEnd) winStep(dt); if (playing() && state !== 'replay' && !tut && !ride.inTube) sight.step(dt, spot, when); render(); film.draw(); if (state !== 'menu') audio.update(view, camera.tubeK, state === 'replay' ? 0.5 : 1, rain.k, danger(dt)); if (playing() && !tour) { ui.tick(game, ride); tutor(dt); }
  if (qs.has('debug')) $('dbg').textContent = `${fps.toFixed(0)} fps  화질 ${scale.toFixed(2)}${lite ? ' 가볍게' : ''}${capped ? ' 절전' : ''}\n${view.mode} ${ride.kmh.toFixed(0)}km/h  파고 ${ride.H.toFixed(1)}m  s ${ride.s.toFixed(1)}  p ${ride.p.toFixed(2)}\n하중 ${(ride.N / 9.81).toFixed(1)}  옆힘 ${ride.fLat.toFixed(0)}  미끄럼 ${ride.slip.toFixed(2)}  흔들림 ${ride.wob.toFixed(2)}`;
}
box.classList.toggle('touch', touch);

// ── 고르기: 스팟, 시간대, 보드 ──
let picking = 0; const ready = on => { $('start').disabled = $('heatgo').disabled = $('watch').disabled = !on; $('start').textContent = on ? '자유 라이딩' : '불러오는 중'; };
const mark = (k, w) => { ui.menu(k); for (const b of $('times').children) b.setAttribute('aria-pressed', String(b.dataset.k === w)); };
async function pick(k = spot, w = when) {
  if (state !== 'menu' || (k === spot && w === when && !$('start').disabled)) return; const id = ++picking; mark(k, w); ready(false); $('note').textContent = '';
  try {
    const isl = await loadIsland(k); if (id !== picking) return; const moved = k !== spot; applySpot(k, w, isl); fade = 1;
    if (moved) { ride.time = 0; ride.reset(false); fx.clear(); replay.clear(); drift = 0; camera.reset(); } history.replaceState(null, '', location.pathname + location.search + '#' + k + '/' + w); mark(k, w); ready(true);
  } catch (e) { if (id !== picking) return; console.warn(e); mark(spot, when); ready(true); $('note').textContent = '풍경을 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'; }
}
for (const [k, c] of Object.entries(SPOTS)) { const b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('span'), r = document.createElement('i'); b.type = 'button'; b.dataset.k = k; n.textContent = c.name; t.textContent = c.note; b.append(n, t, r); b.addEventListener('click', () => pick(k)); $('spots').append(b); }
for (const [k, c] of Object.entries(TIMES)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = c.name; b.addEventListener('click', () => pick(spot, k)); $('times').append(b); }
addEventListener('hashchange', () => { const [k, w] = location.hash.slice(1).split('/'); if (SPOTS[k]) pick(k, TIMES[w] ? w : when); });
function useBoard(k) { if (!BOARDS[k] || !unlocked(k)) k = 'short'; save.board = k; Object.assign(BOARD, BOARDS[k].phys); surfer.setBoard(BOARDS[k]); ui.menu(spot); }

// 오늘의 도전: 그 해변과 시간대로 옮겨 바로 시작한다. 소리는 누른 순간에 켜야 아이폰에서 나온다
async function goDay() { const q = daily(); if (state !== 'menu') return; audio.start(); audio.menu(); if (ui.isOpen()) ui.closeSheet(); await pick(q.spot, q.when); if (state === 'menu' && spot === q.spot && when === q.when) { await begin('free'); ui.say('오늘의 도전: ' + q.name, 4200); } }

// ── 시작, 멈춤, 끝 ──
async function begin(mode) {
  if (state !== 'menu' && state !== 'over') return; audio.start(); state = 'play'; box.classList.add('play'); $('menu').classList.add('off'); document.activeElement?.blur?.(); input.clear(); auto = mode === 'show' || qs.has('auto'); after = null; tour = mode === 'show' ? { i: 1, left: 7, last: null, age: 0 } : null; camera.view = tour ? 'back' : save.set.view ?? 'front'; /* 감상하기의 기본 장면은 풍경 쪽 */ box.classList.toggle('show', !!tour);
  ride.assist = mode === 'heat' ? Math.min(assist, [0.85, 0.72, 0.6][Math.min(save.cups[spot] || 0, 2)]) : freeHelp(); ride.band = mode === 'heat' ? 0.40 : 0.55; ride.safe = auto; ride.close = 0; ride.size = ride.sz = mode === 'heat' ? 1 : SIZE[save.set.size] ?? 1; if (mode === 'heat') { const [a, , , b] = RIDE.tube; ride.time = (b + 1 + Math.random() * Math.max(1, RIDE.cyc - (b - a) - 3)) % RIDE.cyc; heatClip = null; } game.start(tour ? 'free' : mode, spot); setN = 0; surfer.setTop(mode === 'heat' ? 'heat' : save.set.top); life.crowd = mode !== 'heat'; restart(); if (tour) { ride.hold = false; ride.assist = 1; ui.say(touch ? '화면을 드래그하면 둘러볼 수 있습니다' : '마우스로 드래그하면 둘러볼 수 있습니다', 3200); } else { tutStart();  }
  if (touch) { try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch {} resize(); } awake(true);
}
// 타는 동안 화면이 저절로 꺼지지 않게 한다
let lock = null; async function awake(on) { if (!touch) return; try { if (!on) { const l = lock; lock = null; await l?.release(); } else if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen') ?? null; } catch {} }
function toMenu() { ui.drop();
  awake(false); if (fresh) return location.reload(); best4 = shot4 = null; rain.clear(); state = 'menu'; game.state = 'menu'; life.crowd = true; after = null; setN = 0; surfer.setTop(save.set.top); Object.assign(ride, { size: SIZE[save.set.size] ?? 1, hold: false, over: false, close: 0, ebb: 0, assist: 1, band: 0.55 }); if (tour) mark(spot, when); tour = null; box.classList.remove('play', 'paused', 'heat', 'replay', 'photo', 'show'); for (const id of ['pause', 'photo', 'skip', 'tut']) $(id).classList.add('off');
  $('menu').classList.remove('off'); camera.shot = null; camera.view = 'back'; camera.reset(); input.clear(); ui.uncard(); ui.menu(spot); audio.menu(); if (ride.mode === 'wipe' || ride.mode === 'air') ride.reset(false); fade = 1; $('start').focus({ preventScroll: true });
}
function finish() {
  state = 'over'; box.classList.remove('play'); const o = game.finish(), end = () => { winT = 0; winEnd = null; camera.shot = null; box.classList.remove('win'); ui.result(game, o, () => begin('heat'), toMenu); }; if (o.won || o.up) audio.win(); if (!o.won) return end();
  // 우승하면 관중 앞을 달리며 자축하는 장면을 먼저 보여 준다
  winEnd = end; winT = 5; $('win').replaceChildren(o.crown ? '하와이 트리플 크라운' : `${SPOTS[spot].name} 우승`); box.classList.add('win'); ride.reset(false); ride.over = false; fx.clear(); camera.reset(); camera.shot = 'front'; fade = 1; rider.done = false; rider.proud(9);
}
let winT = 0, winEnd = null; function winStep(dt) { if (!winEnd) return; winT -= dt; if (winT > 1 && rider.claim < 0.7) { rider.done = false; rider.proud(9); } if (winT <= 0 || ride.mode === 'wipe') winEnd(); }
let back = 'play';
function pause() { if (film.on) return endFilm(false); if (state !== 'play' && state !== 'replay') return; back = state; state = 'pause'; ui.hold(true); box.classList.add('paused'); $('pause').classList.remove('off'); filmLabel(); audio.pause(true); input.clear(); $('pause').querySelector('button').focus({ preventScroll: true }); }
function resume() { if (state !== 'pause') return; state = back; box.classList.remove('paused'); $('pause').classList.add('off'); audio.pause(false); ui.hold(false); document.activeElement?.blur?.(); awake(true); }
// ── 명장면 영상 ──
let best4 = null, shot4 = null; // 이 해변에서 가장 좋았던 장면, 이미 만든 영상
function filmLabel(busy) { const b = $('pause').querySelector('[data-a=film]'); if (back === 'play' && !tour) { const c = replay.clip(); if (c && !(best4?.pts > c.pts)) best4 = c; } b.classList.toggle('off', !film.ok || !best4 || back !== 'play' || !!tour); b.disabled = !!busy || film.busy; b.textContent = b.disabled ? '영상 만드는 중' : shot4 && shot4.id === best4?.id ? '영상 저장하기' : '명장면 영상 만들기'; }
async function shootFilm() {
  if (!best4 || film.busy || film.on) return; if (shot4 && shot4.id === best4.id) return give(shot4.blob, `surf-${spot}-${when}.${shot4.ext}`, shot4.type);
  filmLabel(true); audio.pause(false); for (let i = 0; i < 12 && audio.ctx && audio.ctx.state !== 'running'; i++) await new Promise(r => setTimeout(r, 50)); // 소리가 살아난 뒤에 녹화를 시작한다
  if (state !== 'pause' || !best4) return; if (!film.start(`하와이 서핑 · ${SPOTS[spot].name}${best4.name ? ' · ' + best4.name : ''}`)) { audio.pause(true); ui.say(film.ok ? '영상을 시작하지 못했습니다. 한 번 더 눌러 주세요' : '이 기기에서는 영상을 만들 수 없습니다', 3600); return filmLabel(); }
  $('pause').classList.add('off'); box.classList.remove('paused'); $('skip').textContent = '영상을 만드는 중 · 화면을 누르면 취소합니다'; startReplay(best4); fade = 0;
}
async function endFilm(keep) {
  const id = best4?.id, p = film.stop(keep); state = 'play'; box.classList.remove('replay'); $('skip').classList.add('off'); $('skip').textContent = '다시보기 · 화면을 누르면 넘어갑니다'; camera.shot = null; camera.reset(); fx.trail.length = 0; show(1 / 60, ride); fade = 0; pause(); if (keep) filmLabel(true);
  const r = await p; if (r) shot4 = { ...r, id }; else if (keep && state === 'pause') ui.say(film.ok ? '영상을 만들지 못했습니다. 한 번 더 눌러 주세요' : '이 기기에서는 영상을 만들 수 없습니다', 3600); if (state === 'pause') filmLabel();
}
function photo(on) { state = on ? 'photo' : 'pause'; if (on) camHold = cam.position.clone().sub(surfer.root.position).sub(tmp.set(0, 0.7, 0)); else camera.snap = true; input.clear(); input.free = on; box.classList.toggle('photo', on); $('pause').classList.toggle('off', on); $('photo').classList.toggle('off', !on); }
$('pause').addEventListener('click', e => { const a = e.target.dataset?.a; if (a === 'resume') resume(); if (a === 'quit') { if (game.mode === 'free' && !after && !tour) game.endWave(ride, ''); audio.pause(false); toMenu(); } if (a === 'set') ui.settings(); if (a === 'how') ui.guide(); if (a === 'photo') photo(true); if (a === 'film') shootFilm(); });
$('photo').addEventListener('click', e => { const a = e.target.dataset?.a; if (a === 'back') photo(false); if (a === 'snap') shoot(); });
async function shoot() { // 화면을 다시 그린 직후 그림으로 뽑아 저장하거나 공유한다
  freeCam(); render(); const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.93)); if (blob) give(blob, `surf-${spot}-${when}.jpg`, 'image/jpeg');
}
async function give(blob, name, type) { // 휴대전화는 공유 창, PC 는 내려받기
  const file = new File([blob], name, { type });
  if (touch && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  if (touch && /KAKAOTALK|; wv\)/i.test(navigator.userAgent)) return ui.say('이 앱 안에서는 저장할 수 없습니다. Chrome 이나 Safari 로 열면 저장됩니다', 4200);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
for (const [id, f] of [['start', () => begin('free')], ['watch', () => begin('show')], ['heatgo', () => begin('heat')], ['pz', pause], ['vw', flipView], ['obd', ui.boards], ['oms', ui.missions], ['day', () => dailyDone(save) ? ui.missions() : goDay()], ['ost', () => ui.settings()]]) $(id).addEventListener('click', f);
for (const t of ['pointerup', 'click', 'keydown']) addEventListener(t, () => audio.start(), { once: true, capture: true }); addEventListener('pointerup', () => audio.wake(), true);
// 손가락을 대는 순간 화면이 바뀌므로, 그 손가락을 뗄 때 밑에 새로 나타난 단추가 함께 눌리지 않게 한다
let eat = false; addEventListener('pointerdown', () => { eat = false; }, true); addEventListener('click', e => { if (eat && e.detail > 0) { e.stopPropagation(); e.preventDefault(); } eat = false; }, true);
box.addEventListener('pointerdown', () => { if (film.on) { eat = true; endFilm(false); } else if (state === 'replay') { eat = true; endReplay(); } else if (winEnd && winT < 4) { eat = true; winEnd(); } });
addEventListener('keydown', e => {
  if (e.repeat) return; if (e.code === 'KeyM') audio.toggle(); if (e.code === 'KeyC' && state === 'play') flipView(); if (state === 'replay' && (e.code === 'Space' || e.code === 'Enter')) return endReplay(); if (winEnd && winT < 4 && (e.code === 'Space' || e.code === 'Enter')) return winEnd();
  if ((e.code === 'Escape' || e.code === 'KeyP') && ui.isOpen()) { if ($('sclose').style.display !== 'none') ui.closeSheet(); } else if (e.code === 'KeyP' || e.code === 'Escape') state === 'photo' ? photo(false) : state === 'pause' ? resume() : pause();
});
let padWas = false; function padKeys(g) { const b = !!g.buttons[9]?.pressed; if (b && !padWas) { if (ui.isOpen()) { if ($('sclose').style.display !== 'none') ui.closeSheet(); } else if (state === 'photo') photo(false); else state === 'pause' ? resume() : pause(); } padWas = b; if (g.buttons[1]?.pressed && state === 'replay') endReplay(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (film.on) endFilm(false); else if (state === 'play') pause(); audio.pause(true); audio.away(); } else if (state !== 'pause' && state !== 'photo') audio.pause(false); });

// 카카오톡 안에서 연 경우: 기본 브라우저로 옮기면 화면이 넓고 저장도 된다
if (/KAKAOTALK/i.test(navigator.userAgent)) { const b = $('ext'); b.classList.remove('off'); b.addEventListener('click', () => { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); }); }

// ── 설정 ──
let assist = 1; const freeHelp = () => spot === 'pipeline' && !tour ? Math.min(assist, 0.8) : assist; // 파이프라인은 초보자 도움에서도 크게 실수하면 넘어진다
const SIZE = { s: 0.72, m: 1, l: 1.25 }; // 대회는 모두 같은 크기(보통)로 치른다
const setv = (k, v) => {
  if (k === 'assist') { assist = { full: 1, mid: 0.6, off: 0 }[v] ?? 1; if (state === 'pause' && game.mode === 'free' && !tour) ride.assist = freeHelp(); } if (k === 'sens') input.reach = mix(1.6, 0.55, v / 100); if (k === 'swap') { input.swap = !!v; box.classList.toggle('swap', !!v); }
  if (k === 'sfx' || k === 'music') audio.volume(k, v / 100); if (k === 'gfx') gfx(v); if (k === 'calm') camera.calm = !!v; if (k === 'view') { camera.view = state === 'menu' ? 'back' : v; if (state !== 'menu') camera.snap = true; } /* 첫 화면 배경은 풍경 쪽을 본다 */ if (k === 'shorts') surfer.setShorts(v); if (k === 'top' && !(game.mode === 'heat' && state !== 'menu')) surfer.setTop(v); if (k === 'size' && game.mode !== 'heat') ride.size = (SIZE[v] ?? 1) * (setN && !tut ? SET[(setN + 4) % 5] : 1);
};
function flipView() { if (state !== 'play' || tour) return; const v = camera.view === 'front' ? 'back' : 'front'; save.set.view = v; persist(); setv('view', v); fade = Math.max(fade, 0.4); ui.say(v === 'front' ? '앞에서 봅니다' : '뒤에서 봅니다', 1200); }
ui.onSet = setv; ui.onBoard = useBoard; ui.onDay = goDay; ui.onHorn = () => audio.horn(); ui.onMission = () => { audio.ding(); ui.menu(spot); }; ui.buzz = ms => { if (touch && save.set.buzz !== false) try { navigator.vibrate?.(ms); } catch {} }; fx.onSpit = () => { if (playing()) audio.hit(0.55); };
for (const [k, d] of [['assist', 'full'], ['sens', 50], ['swap', false], ['sfx', 80], ['music', 45], ['gfx', 'auto'], ['calm', false], ['view', 'front'], ['shorts', 'sea'], ['top', 'none'], ['size', 'm']]) setv(k, save.set[k] ?? d);

// ── 처음 하는 사람을 위한 안내 ──
let tut = null; const TUT = touch
  ? ['<b>손을 떼고</b> 있어도 서퍼가 파도를 따라갑니다', '왼손 엄지를 <b>아래로</b> 밀어 파도 아래로 내려가세요', '이번에는 <b>위로</b> 밀어 파도 위로 올라가세요', '<b>가속</b>을 누른 채 <b>위로</b> 끝까지 밀면 점프합니다', '오른손으로 드래그하면 둘러볼 수 있고, 왼쪽 위 <b>카메라 단추</b>로 앞뒤 시점을 바꿉니다']
  : ['키를 누르지 않아도 서퍼가 파도를 따라갑니다', '<b>↓</b> 를 눌러 파도 아래로 내려가세요', '이번에는 <b>↑</b> 를 눌러 파도 위로 올라가세요', '<b>스페이스</b>와 <b>↑</b> 를 함께 길게 누르면 점프합니다', '마우스로 드래그하면 둘러볼 수 있고, <b>C</b> 를 누르면 앞뒤 시점이 바뀝니다'];
const HINT = ['', 'v l', 'v r', 'v r j', '']; const tutText = i => touch && HINT[i] ? `<span class="ht">${tutWord(i)}</span><span class="hint ${HINT[i]}"><i></i></span>` : tutWord(i); // 엄지를 어느 쪽으로 미는지 움직이는 그림으로도 보여 준다
const tutWord = i => input.swap ? TUT[i].replace('왼손', '@손').replace('오른손', '왼손').replace('@손', '오른손') : TUT[i];
function tutStart() { $('tut').classList.add('off'); tut = save.tut || qs.has('notut') ? null : { i: -1, t: 0, ok: 0 }; ui.noGoal = !!tut; ui.goal(game); }
ui.busy = () => state !== 'play' ||  (!!tut || (game.mode === 'heat' && !after && ride.mode !== 'take')); // 대회에서는 파도가 끝난 뒤에 알린다
function tutor(dt) {
  box.classList.toggle('jump', !!tut && tut.i === 3); camera.busy = !!tut; camera.scenic = !tut && game.mode === 'free' && !tour;
  if (!tut || ride.mode === 'take' || ride.mode === 'wipe') return; if (tut.i < 0) { tut.i = 0; $('tut').innerHTML = tutText(0); $('tut').classList.remove('off'); return; } tut.t += dt;
  if ([tut.t > 3, input.x < -0.4 && ride.vu < -1.5, input.x > 0.4 && ride.vu > 1.5, ride.mode === 'air' && ride.airT < tut.t, input.looking || tut.t > 6][tut.i]) tut.ok += dt; if (tut.t < 22 && (tut.ok <= (tut.i ? 0.3 : 0) || tut.t < 1.2)) return; // 22초가 지나면 못 했어도 다음으로 넘어간다
  tut.i++; tut.t = tut.ok = 0; if (tut.i < TUT.length) $('tut').innerHTML = tutText(tut.i); else { tut = null; save.tut = true; persist(); $('tut').classList.add('off'); ui.noGoal = false; ui.goal(game); }
}

useBoard(save.board); applySpot(spot, when, island); mark(spot, when); ready(true); ride.reset(false); resize();  audio.prep();
// 그래픽 가속이 꺼진 브라우저는 그림을 프로세서로 그려 매우 느리다. 가장 가볍게 시작하고 이유를 알린다
try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), n = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); if (/swiftshader|basic render|llvmpipe|software/i.test(n)) { if ((save.set.gfx || 'auto') === 'auto') { scale = 0.5; goLite(); resize(); } $('note').textContent = '이 브라우저는 그래픽 가속이 꺼져 있어 게임이 느릴 수 있습니다. 브라우저를 완전히 닫았다가 다시 열거나, 설정에서 그래픽 가속을 켜 주세요.'; } } catch {}
// 점검용: 실시간을 기다리지 않고 원하는 시간만큼 진행
window.__game = { frame, pick, begin, SPOTS, TIMES, THREE, get spot() { return spot; }, get when() { return when; }, get state() { return state; }, get island() { return island; }, get stats() { return { fps, scale, lite, capped }; }, get tut() { return tut; }, U, post, surfer, rider, sky, scene, step, stepReplay, applySpot, render, ride, input, camera, game, save, ui, fx, life, rain, replay, audio, manual: false, cam, renderer, pause, resume, toMenu, photo, finish,
  run(sec, inp, dt = 1 / 60) { let lo = 1e9, hi = -1e9; for (let t = 0; t < sec; t += dt) { if (state === 'replay') stepReplay(dt); else if (state === 'play' || state === 'menu') step(dt, typeof inp === 'function' ? inp(ride.time, ride) : inp || { x: 0, boost: false }); lo = Math.min(lo, ride.s); hi = Math.max(hi, ride.s); } if (playing()) ui.tick(game, ride); render(); return { state, mode: ride.mode, s: +ride.s.toFixed(1), sRange: [+lo.toFixed(1), +hi.toFixed(1)], p: +ride.p.toFixed(2), V: +ride.V.toFixed(1), H: +ride.H.toFixed(2), ...ride.stats }; } };
requestAnimationFrame(loop);
if ('serviceWorker' in navigator && (location.protocol === 'https:' && !/^(localhost|127\.)/.test(location.hostname) || qs.has('sw'))) (async () => {
  // 새 판이 다 받아지면 첫 화면에 있을 때만 새로 연다. 타는 중이면 그만 타기를 누를 때 연다
  const R = await navigator.serviceWorker.register('sw.js'), had = !!navigator.serviceWorker.controller, go = () => R.waiting?.postMessage('go');
  if (had) { navigator.serviceWorker.addEventListener('controllerchange', () => { if (state === 'menu' && !ui.isOpen()) location.reload(); else fresh = true; }); if (R.waiting) go(); R.addEventListener('updatefound', () => { const n = R.installing; n?.addEventListener('statechange', () => { if (n.state === 'installed') go(); }); }); }
  (await navigator.serviceWorker.ready).active.postMessage([location.href, ...performance.getEntriesByType('resource').map(e => e.name)]);
})().catch(() => {});
