// 다시보기: 최근 22초의 물리 상태를 저장해 두고, 가장 좋은 장면을 방송 시점과 느린 화면으로 다시 보여준다
const KEEP = 22, SKIP = new Set(['events', 'stats']);
export function createReplay() {
  let buf = [], kept = null, want = null, src = buf, clip = null, t = 0, i = 0, shots = [], fired = 0; const R = {};
  R.clear = () => { buf = []; kept = want = null; };
  R.record = (r, ev) => { const o = {}; for (const k in r) if (!SKIP.has(k)) o[k] = r[k]; o.ev = ev; buf.push(o); if (want && r.time > want.time + 1.15) keep(); if (buf.length > 60 && buf[60].time < r.time - KEEP) buf.splice(0, 60); };
  // 지금까지 가장 좋은 장면은 따로 떼어 둔다 (긴 파도에서 앞부분의 좋은 장면이 지워지지 않게)
  const keep = () => { const c = cut(want.time, want); if (c) kept = { c, buf: buf.filter(o => o.time >= c.from - 0.1 && o.time <= c.to + 0.1), pts: want.pts, name: want.name }; want = null; };
  R.mark = e => { if (e.pts > Math.max(kept?.pts || 0, want?.pts || 0)) { if (want) keep(); want = e; } };
  const find = x => { let a = 0, b = src.length - 1; while (b - a > 1) { const m = (a + b) >> 1; src[m].time > x ? b = m : a = m; } return a; };
  // at: 기술이 판정된 시각
  R.clip = () => { if (want) keep(); return kept && { ...kept.c, buf: kept.buf, pts: kept.pts, name: kept.name, id: kept.c.from + '/' + kept.pts }; };
  const cut = (at, best) => {
    if (buf.length < 90) return null; const tube = best.tube || 0, air = best.air || 0, from = Math.max(buf[0].time, at - (tube ? Math.min(tube, 4) + 1.2 : air ? air + 1.7 : 2.6)), to = Math.min(buf[buf.length - 1].time, at + (tube ? 0.9 : 1.1)); if (to - from < 1.2) return null;
    return { from, to, kind: tube ? 'tube' : air ? 'air' : 'turn', slow: [at - (air ? Math.min(air, 1.5) + 0.05 : tube ? 0.9 : 1.0), at + 0.15] };
  };
  // 물가에서 보는 시점(shore)은 물벽만 가득 차서 쓰지 않는다
  R.play = c => { clip = c; src = c.buf; t = c.from; fired = c.from; const pick = a => a[Math.floor(Math.random() * a.length)]; const a = { tube: ['peel', 'tube'], air: [pick(['peel', 'shore']), pick(['front', 'low'])], turn: [pick(['front', 'low']), pick(['peel', 'shore'])] }[c.kind]; shots = [[c.from, a[0]], [c.from + (c.to - c.from) * (c.kind === 'tube' ? 0.42 : 0.5), a[1]]]; if (c.kind === 'air' && Math.random() < 0.4) shots = [[c.from, 'front']]; };
  const ghost = {};
  R.next = dt => { // 다음 화면 상태. 두 기록 사이를 이어서 느린 화면도 부드럽다
    if (!clip) return null; const slow = t > clip.slow[0] && t < clip.slow[1], rate = slow ? 0.42 : 0.9; t += dt * rate; if (t >= clip.to) { clip = null; return null; }
    i = find(t); const a = src[i], b = src[Math.min(i + 1, src.length - 1)], k = Math.min(1, Math.max(0, (t - a.time) / Math.max(b.time - a.time, 1e-4)));
    for (const n in b) { const x = a[n], y = b[n]; ghost[n] = a.mode !== b.mode ? y : typeof y === 'number' && typeof x === 'number' ? x + (y - x) * k : Array.isArray(y) && Array.isArray(x) && n !== 'ev' ? y.map((v, j) => x[j] + (v - x[j]) * k) : y; } ghost.mode = b.mode; ghost.time = t;
    const events = []; for (let j = i; j >= 0 && src[j].time > fired; j--) events.push(...src[j].ev); fired = Math.max(fired, a.time);
    let shot = shots[0][1]; for (const [x, n] of shots) if (t >= x) shot = n; return { r: ghost, rate, shot, events };
  };
  return R;
}
