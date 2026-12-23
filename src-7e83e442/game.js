// 게임 진행: 자유 라이딩, 대회, 도전 과제, 저장
import { Judge, bandOf } from './tricks.js';
import { BOARDS } from './boards.js';
import { RIDE } from './physics.js';
import { daily, dailyDone, dailyWin } from './daily.js';
const KEY = 'hawaii-surf-v2';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const save = Object.assign({ done: {}, best: {}, cups: {}, board: 'short', time: {}, set: {}, tut: false, rides: 0, tube: 0, air: 0 }, load());
for (const k of ['done', 'best', 'cups', 'time', 'set', 'seen']) if (!save[k] || typeof save[k] !== 'object') save[k] = {};
if (save.day && !(save.day.n > 0 && save.day.run > 0)) delete save.day;
for (const k of ['rides', 'tube', 'air']) save[k] = +save[k] || 0; // 저장이 망가졌어도 게임은 열린다
// 서핑 일지: 탄 파도 수, 시간, 거리, 가장 길게 탄 시간, 대회 우승 수, 성공한 기술 횟수, 가장 좋았던 파도 다섯 개
if (!save.log || typeof save.log !== 'object' || Array.isArray(save.log)) save.log = {}; for (const k of ['waves', 'sec', 'dist', 'long', 'wins']) save.log[k] = +save.log[k] || 0; if (!save.log.tricks || typeof save.log.tricks !== 'object') save.log.tricks = {}; if (!Array.isArray(save.log.top)) save.log.top = []; save.log.top = save.log.top.filter(o => o && o.sc > 0).slice(0, 5);
export const TRICKS = { top: '톱 턴', cut: '컷백', lip: '오프더립', round: '라운드하우스', slide: '테일 슬라이드', float: '플로터', tube: '배럴', air0: '에어', air180: '에어 리버스', air360: '에어 360', air540: '에어 540', air720: '에어 720', air900: '에어 900', grab: '보드 잡기' };
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

// 도전 과제. 어느 모드에서든 달성된다. t(이벤트, 파도 기록, 판) → 참이면 달성
const ONLY = { sunset: 'dusk', morning: 'dawn', bow: 'dawn' };
const has = (w, k) => w.list.some(e => e.key.startsWith(k));
export const MISSIONS = {
  waikiki: [
    ['cut', '컷백 성공하기', (e) => e.key === 'cut' || e.key === 'round'], ['lip', '가속을 떼고 꼭대기를 치고 내려오기', (e) => e.key === 'lip' || e.key === 'slide'],
    ['combo', '기술 5개를 끊지 않고 잇기', (e) => e.chain >= 5], ['air', '3m 넘게 점프해 착지하기', (e) => e.height >= 3], ['score5', '파도 하나로 5점 받기', (e, w) => w.score >= 5], ['cup', '와이키키 대회 우승', (e, w, g) => g?.won], ['sunset', '노을 속에서 4점 넘는 파도 타기', (e, w, x, g) => g.when === 'dusk' && w.score >= 4],
  ],
  pipeline: [
    ['tube2', '배럴 안에서 2초 버티고 나오기', (e) => e.tube >= 2], ['round', '컷백 뒤 바로 꼭대기 치기(라운드하우스)', (e) => e.key === 'round'],
    ['tube5', '배럴 안에서 5초 버티고 나오기', (e) => e.tube >= 5], ['tubeair', '한 파도에서 배럴과 에어 모두 성공', (e, w) => has(w, 'tube') && has(w, 'air')], ['score7', '파도 하나로 6.5점 받기', (e, w) => w.score >= 6.5], ['cup', '파이프라인 대회 우승', (e, w, g) => g?.won], ['morning', '아침 배럴 안에서 3초 버티고 나오기', (e, w, x, g) => g.when === 'dawn' && e.tube >= 3],
  ],
  hanalei: [
    ['long', '넘어지지 않고 60초 타기', (e, w, g) => e.key === 'ride' && e.sec >= 60], ['five', '한 파도에서 서로 다른 기술 5가지', (e, w) => Object.keys(w.count).length >= 5],
    ['a360', '360도 회전 착지', (e) => e.rot >= 360], ['grab', '공중에서 가속을 다시 눌러 보드 잡기', (e) => /^air\d+g/.test(e.key)], ['score8', '파도 하나로 7.5점 받기', (e, w) => w.score >= 7.5], ['cup', '하날레이 대회 우승', (e, w, g) => g?.won], ['bow', '아침 무지개를 배경으로 2.5m 넘게 점프하기', (e, w, x, g) => g.when === 'dawn' && e.height >= 2.5],
  ],
};
// 한꺼번에 다 달성되지 않도록 앞에서부터 두 개씩만 열어 두고, 파도 하나에 하나씩만 인정한다(대회 우승은 늘 열려 있다)
export const openAt = k => { const d = save.done[k] || {}; return MISSIONS[k].filter(([id]) => id !== 'cup' && !d[id]).slice(0, 2).map(m => m[0]); };
export const starsAt = k => (MISSIONS[k] || []).filter(([id]) => save.done[k]?.[id]).length, stars = () => Object.keys(MISSIONS).reduce((n, k) => n + starsAt(k), 0);
export const crowns = () => Object.keys(MISSIONS).filter(k => save.done[k]?.cup).length; // 우승한 해변 수. 셋이면 하와이 트리플 크라운
export const unlocked = k => stars() >= BOARDS[k].stars && crowns() >= (BOARDS[k].cups || 0);
export const HEAT = { sec: 150, wave: 34, rounds: ['예선', '준결승', '결승'] };
const RIVALS = ['카이', '모아나', '레일라니', '코아', '날루', '마카니', '케알라', '이카이카'];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

export function createGame(ui) {
  const judge = new Judge(), g = { mode: 'free', spot: 'waikiki', judge, t: 0, waves: [], waveT: 0, state: 'menu', round: 0, rivals: [], total: 0, rideT: 0, news: [], open: [], log: [], falls: { tube: 0, other: 0 } };
  const top2 = a => { const s = [...a].sort((x, y) => y - x); return (s[0] || 0) + (s[1] || 0); };
  const check = (e, extra) => { for (const [id, name, f] of MISSIONS[g.spot] || []) { const d = save.done[g.spot] || (save.done[g.spot] = {}); if (d[id] || (id !== 'cup' && ((g.hit !== false && g.rideT - g.hit < 4 && g.rideT >= g.hit) || !g.open.includes(id)))) continue; if (f(e, judge, extra, g)) { if (id !== 'cup') { g.hit = g.rideT; g.fresh = 4; } const before = Object.keys(BOARDS).filter(unlocked); d[id] = 1; persist(); const m = [name, Object.keys(BOARDS).filter(k => unlocked(k) && !before.includes(k)).map(k => BOARDS[k].name)]; g.news.push(m); ui.mission(...m); ui.goal(g, name); } }
    const q = daily(); if (q.spot === g.spot && q.when === g.when && !dailyDone(save, q) && q.test(e, judge)) { const s = dailyWin(save, q); persist(); g.news.push(['오늘의 도전', []]); ui.dayWin(q, s); ui.goal(g, q.name); } };
  g.start = (mode, spot) => {
    Object.assign(g, { mode, spot, t: mode === 'heat' ? HEAT.sec : 0, waves: [], waveT: 0, state: 'ride', total: 0, rideT: 0, horn: false, last30: false, long: false, nextWave: false, open: openAt(spot), hit: false, log: [], falls: { tube: 0, other: 0 } }); judge.wave(); save.rides++; persist();
    if (mode === 'heat') { g.round = Math.min(save.cups[spot] || 0, 2); g.guard = g.round === 2 && save.done[spot]?.cup ? Math.min(+save.guard?.[spot] || 0, 4) : -1; const base = g.guard >= 0 ? 14.0 + 0.35 * g.guard : [8.2, 11.2, 13.0][g.round], pool = [...RIVALS].sort(() => Math.random() - 0.5); g.rivals = pool.slice(0, 3).map((name, i) => { const goal = base + [1.4, 0, -1.8][i] + gauss() * 1.1, a = goal * (0.52 + Math.random() * 0.06); return { name, total: 0, wave: 0, plan: [[HEAT.sec * (0.84 - 0.1 * i - 0.06 * Math.random()), a * 0.6, a * 0.6], [HEAT.sec * (0.56 - 0.07 * i - 0.06 * Math.random()), a * 1.6, a], [i ? HEAT.sec * (0.30 - 0.06 * i - 0.05 * Math.random()) : 11 + Math.random() * 26, goal, goal - a]] }; }); }
    ui.begin(g);
  };
  // 화면 위에 띄워 둘 다음 목표: 지금 시간대에서 할 수 있는 것부터
  g.aim = () => { const L = MISSIONS[g.spot] || [], d = save.done[g.spot] || {}, q = daily(); if (q.spot === g.spot && q.when === g.when && !dailyDone(save, q)) return ['오늘의 도전', q.name]; const o = openAt(g.spot).find(id => !(ONLY[id] && ONLY[id] !== g.when)); if (o) return ['목표', L.find(m => m[0] === o)[1]]; return d.cup ? (save.best[g.spot] > 1 ? ['목표', `최고 기록 ${save.best[g.spot].toFixed(2)}점 넘기기`] : null) : ['목표', '대회에서 우승하기']; };
  // 통과(결승은 우승)하려면 다음 파도에서 몇 점이 필요한가. 이미 그 자리면 빈 문자열
  g.need = () => { const R = g.rivals.map(r => r.total).sort((a, b) => b - a), T = g.round === 2 ? R[0] : R[1], goal = g.round === 2 ? '1위' : '2위'; if (g.total > T || !T) return ''; const n = T - (g.waves.length ? Math.max(...g.waves) : 0) + 0.01; return n > 9.9 ? `${goal}까지 파도 두 개가 더 필요합니다` : `${goal}까지 ${n.toFixed(2)}점 파도가 필요합니다`; };
  g.place = () => 1 + g.rivals.filter(r => r.total > g.total).length;
  g.step = (dt, ride, events) => {
    if (g.state !== 'ride') return [];
    const got = judge.update(dt, ride, events); if (ride.mode === 'face' || ride.mode === 'air') { g.waveT += dt; g.rideT += dt; if (g.fresh > 0 && (g.fresh -= dt) <= 0) g.open = openAt(g.spot); /* 하나를 이루면 잠시 뒤 같은 파도에서 다음 과제가 열린다 */ const L = save.log; L.sec += dt; L.dist += ride.V * dt; if (g.rideT > L.long) L.long = g.rideT; }
    for (const e of got) { ui.trick(e, g); check(e); if (e.tube) save.tube = Math.max(save.tube, e.tube); if (e.height) save.air = Math.max(save.air, e.height); const T = save.log.tricks, k = e.key.replace(/g$/, '').replace('air900', 'air720'); if (TRICKS[k]) T[k] = (T[k] || 0) + 1; if (/^air\d+g/.test(e.key)) T.grab = (T.grab || 0) + 1; }
    if (g.rideT > 60 && !g.long) { g.long = true; check({ key: 'ride', sec: g.rideT }); }
    if (events.some(e => e.type === 'wipe')) g.falls[ride.s < -0.8 ? 'tube' : 'other']++; if (events.some(e => e.type === 'wipe' || e.type === 'kick')) { g.rideT = 0; g.long = false; }
    if (g.mode === 'heat') {
      g.t = Math.max(0, g.t - dt); ride.close = 0; ride.letGo = g.waveT > HEAT.wave - 2; if (g.waveT > HEAT.wave - 4 && !g.warned && ride.mode === 'face') { g.warned = true; ui.say('파도가 곧 끝납니다', 1800); } if (g.waveT > HEAT.wave && !ride.over && (ride.ebb > 0 || (ride.mode === 'face' && !ride.inTube && ride.call < 0.5) || g.waveT > HEAT.wave + 12)) ride.ebb = Math.min(1, ride.ebb + dt / 5); // 넘어뜨리지 않고 파도가 힘을 잃으며 끝난다
      for (const r of g.rivals) while (r.plan.length && g.t < r.plan[0][0]) { const was = g.place(); [, r.total, r.wave] = r.plan.shift(); ui.rival(r, g, was); }
      if (g.t <= 30 && !g.last30) { g.last30 = true; const n = g.need(); ui.say('마지막 30초' + (n ? `. ${n}` : '. 지금 순위를 지키세요'), 2600); }
      if (g.t <= 0 && !g.horn) { g.horn = true; ui.horn(); }
    } else { g.t += dt; ride.close = 0; ride.letGo = false; if (save.set.endless !== true && g.waveT > RIDE.len && (ride.ebb > 0 || (ride.call < 0.05 && ride.mode === 'face' && !ride.inTube))) ride.ebb = Math.min(1, ride.ebb + dt / 6); else if (save.set.endless === true && ride.ebb > 0 && !ride.over) ride.ebb = Math.max(0, ride.ebb - dt / 6); }
    return got;
  };
  // 파도 하나가 끝났을 때 (넘어짐, 빠져나감)
  g.endWave = (ride, why) => {
    const sc = +judge.score.toFixed(2), b = save.best[g.spot] || 0, rec = sc > b && sc > 1, best = judge.best, list = judge.list.length; if (rec) save.best[g.spot] = sc; if (sc > 0) { check({ key: 'wave' }); g.waves.push(sc); g.log.push({ sc, best: best?.name || '' }); save.log.waves++; if (sc > 1) { const L = save.log; L.top.push({ sc, spot: g.spot, when: g.when, best: best?.name || '', at: Date.now() }); L.top.sort((a, b) => b.sc - a.sc); L.top.length = Math.min(5, L.top.length); } } g.open = openAt(g.spot); g.hit = false; ui.goal(g); g.total = +top2(g.waves).toFixed(2); persist();
    const out = { score: sc, band: bandOf(sc), rec, best, list, why, done: g.mode === 'heat' && g.t <= 0 }; judge.wave(); g.waveT = 0; g.warned = false; ride.close = 0; return out;
  };
  g.finish = () => { g.state = 'result'; g.news = []; for (const r of g.rivals) while (r.plan.length) r.total = r.plan.shift()[1]; const p = g.place(), pass = p <= 2, final = g.round === 2, won = final && p === 1; let up = false;
    if (pass && !final) { save.cups[g.spot] = Math.max(save.cups[g.spot] || 0, g.round + 1); up = true; } const had = crowns(); if (won) { save.log.wins++; if (g.guard >= 0) { if (!save.guard || typeof save.guard !== 'object') save.guard = {}; save.guard[g.spot] = (+save.guard[g.spot] || 0) + 1; } check({ key: 'cup' }, { won: true }); } const crown = had < 3 && crowns() === 3; persist(); return { place: p, pass, final, won, up, crown, guard: g.guard, news: g.news }; };
  g.check = check; return g;
}
