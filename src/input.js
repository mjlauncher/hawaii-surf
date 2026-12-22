// 터치: 왼쪽 드래그 = 방향, 오른쪽 드래그 = 시점, 가속 단추 = 가속·점프, 두 손가락 = 확대
// PC: 마우스 드래그 = 시점, 휠 = 확대, 방향키(또는 A/D) = 방향, 스페이스 = 가속
export function createInput(el, btn, isRotated) {
  const inp = { x: 0, boost: false, knob: null, yaw: 0, pitch: 0, zoom: 1, looking: false, idle: 99 }, keys = {}; let L = null, B = null; const V = new Map();
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const pt = e => isRotated() ? { x: e.clientY, y: innerWidth - e.clientX, w: innerHeight } : { x: e.clientX, y: e.clientY, w: innerWidth };
  const sync = () => {
    const k = (keys.ArrowRight || keys.KeyD || keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowLeft || keys.KeyA || keys.ArrowDown || keys.KeyS ? 1 : 0);
    inp.x = L ? clamp((L.x - L.ox) / 62, -1, 1) : k; inp.boost = B !== null || !!keys.Space; inp.knob = L; inp.looking = V.size > 0; btn.classList.toggle('on', inp.boost);
  };
  const spread = () => { const [a, b] = [...V.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  el.addEventListener('pointerdown', e => { const p = pt(e); if (e.pointerType !== 'mouse' && p.x < p.w * 0.42 && !L && !inp.free) L = { id: e.pointerId, ox: p.x, oy: p.y, x: p.x }; else if (V.size < 2) V.set(e.pointerId, p); try { el.setPointerCapture(e.pointerId); } catch {} sync(); });
  el.addEventListener('pointermove', e => {
    const p = pt(e); if (L && e.pointerId === L.id) { L.x = p.x; const d = L.x - L.ox; if (Math.abs(d) > 80) L.ox = L.x - Math.sign(d) * 80; sync(); return; }
    const o = V.get(e.pointerId); if (!o) return; const k = e.pointerType === 'mouse' ? 0.0052 : 0.0075;
    if (V.size === 2) { const s0 = spread(); o.x = p.x; o.y = p.y; inp.zoom = clamp(inp.zoom * s0 / Math.max(spread(), 20), 0.55, 3); }
    else { inp.yaw -= (p.x - o.x) * k; inp.pitch = clamp(inp.pitch + (p.y - o.y) * k * 0.8, -0.75, 1.25); o.x = p.x; o.y = p.y; } inp.idle = 0;
  });
  const end = e => { if (L && e.pointerId === L.id) L = null; V.delete(e.pointerId); sync(); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, end);
  btn.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); B = e.pointerId; try { btn.setPointerCapture(B); } catch {} sync(); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(t, e => { e.stopPropagation(); if (e.pointerId === B) { B = null; sync(); } });
  el.addEventListener('wheel', e => { e.preventDefault(); inp.zoom = clamp(inp.zoom * Math.exp(e.deltaY * 0.0011), 0.55, 3); inp.idle = 0; }, { passive: false });
  addEventListener('keydown', e => { if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.code === 'KeyR') { inp.idle = 99; inp.snapBack = true; } keys[e.code] = true; sync(); });
  addEventListener('keyup', e => { keys[e.code] = false; sync(); });
  addEventListener('blur', () => { L = null; B = null; V.clear(); for (const k in keys) keys[k] = false; sync(); });
  el.addEventListener('contextmenu', e => e.preventDefault());
  // 손을 떼면 3.5초 동안 그 시점을 유지하고, 그 뒤 천천히 원래 시점으로 돌아온다
  inp.tick = dt => {
    if (inp.looking) { inp.idle = 0; return; } inp.idle += dt; if (inp.idle < 3.5) return; const r = Math.exp(-dt * (inp.snapBack ? 6 : 1.5));
    inp.yaw = Math.atan2(Math.sin(inp.yaw), Math.cos(inp.yaw)) * r; inp.pitch *= r; if (Math.abs(inp.yaw) + Math.abs(inp.pitch) < 0.01) inp.snapBack = false;
  };
  return inp;
}
