// 오늘의 도전: 날짜로 해변, 시간대, 목표가 정해진다. 서버 없이 누구에게나 같은 날 같은 도전이 나온다
import { SPOTS } from './spots.js';
import { TIMES } from './times.js';
const has = (w, k) => w.list.filter(e => e.key.startsWith(k)).length, tube = s => [`배럴 안에서 ${s}초 버티고 나오기`, e => e.tube >= s], score = s => [`파도 하나로 ${s}점 받기`, (e, w) => w.score >= s], chain = n => [`기술 ${n}개를 끊지 않고 잇기`, e => e.chain >= n];
const kinds = n => [`한 파도에서 서로 다른 기술 ${n}가지`, (e, w) => Object.keys(w.count).length >= n], air = m => [`${m}m 넘게 점프해 착지하기`, e => e.height >= m];
const GOALS = {
  waikiki: [chain(4), kinds(4), air(1.2), ['한 파도에서 컷백 3번', (e, w) => has(w, 'cut') + has(w, 'round') >= 3], score(5), ['한 파도에서 파도 꼭대기 3번 치기', (e, w) => has(w, 'lip') + has(w, 'slide') + has(w, 'round') >= 3]],
  pipeline: [tube(2), tube(3), ['한 파도에서 배럴 뒤 에어까지 성공하기', (e, w) => has(w, 'tube') && has(w, 'air')], tube(4), score(6), chain(5)],
  hanalei: [['넘어지지 않고 60초 타기', e => e.key === 'ride' && e.sec >= 60], kinds(5), ['한 파도에서 점프 2번 착지하기', (e, w) => has(w, 'air') >= 2], ['보드를 잡고 착지하기', e => /^air\d+g/.test(e.key)], score(6), chain(6)],
};
const dayNo = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); // 기기 시계의 날짜
export function daily(n = dayNo()) {
  const S = Object.keys(SPOTS), T = Object.keys(TIMES), spot = S[n % S.length], when = T[(n + Math.floor(n / 3)) % T.length], h = (Math.imul(n ^ 0x5bd1, 0x9e3779b1) >>> 8), [name, test] = GOALS[spot][h % GOALS[spot].length];
  return { n, spot, when, name, test, place: `${SPOTS[spot].name} ${TIMES[when].name}` };
}
// 저장하는 값은 n 마지막으로 달성한 날, run 연속 일수, all 모두 며칠
export const dailyDone = (s, d = daily()) => s.day?.n === d.n;
export const dailyRun = (s, d = daily()) => s.day && d.n - s.day.n <= 1 ? s.day.run : 0;
export function dailyWin(s, d = daily()) { const run = s.day && s.day.n === d.n - 1 ? s.day.run + 1 : 1; s.day = { n: d.n, run, all: (s.day?.all || 0) + 1 }; return s.day; }
