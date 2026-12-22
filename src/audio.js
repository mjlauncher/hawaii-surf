// 파도 소리를 코드로 합성한다 (음원 파일 없음)
export function createAudio() {
  let ctx, master, n = {}, muted = false;
  try { muted = localStorage.getItem('surf-muted') === '1'; } catch {}
  function noise(sec, brown) {
    const b = ctx.createBuffer(2, ctx.sampleRate * sec, ctx.sampleRate), F = ctx.sampleRate * 0.4 | 0;
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = brown ? (l + 0.03 * w) / 1.03 : w; d[i] = brown ? l * 4.5 : w * 0.5; } for (let i = 0; i < F; i++) { const k = i / F, e = d.length - F + i; d[e] = d[e] * (1 - k) + d[i] * k; } }
    return [b, F / ctx.sampleRate];
  }
  function layer(name, [buf, skip], type, f, q = 0.5) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; s.loopStart = skip; s.loopEnd = buf.duration; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(master); s.start(); n[name] = { g: g.gain, f: fl.frequency }; }
  const to = (p, v, t = 0.12) => p.setTargetAtTime(v, ctx.currentTime, t);
  return {
    get muted() { return muted; },
    start() {
      if (ctx) { ctx.resume(); return; }
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
        const lim = ctx.createDynamicsCompressor(); master.connect(lim).connect(ctx.destination);
        const br = noise(6, true), wh = noise(5, false);
        layer('roar', br, 'lowpass', 420); layer('crash', wh, 'bandpass', 900, 0.4); layer('wind', wh, 'bandpass', 500, 0.8); layer('hiss', wh, 'highpass', 3200); layer('sea', br, 'lowpass', 900); ctx.resume();
      } catch { ctx = null; }
    },
    toggle() { muted = !muted; try { localStorage.setItem('surf-muted', muted ? '1' : '0'); } catch {} if (ctx) to(master.gain, muted ? 0 : 0.8, 0.05); return muted; },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
    update(r, tube) {
      if (!ctx) return; const near = Math.exp(-Math.max(r.s, 0) / 11), air = r.mode === 'air', t = r.time, swell = 0.85 + 0.15 * Math.sin(t * 0.9) * Math.sin(t * 0.37), sp = Math.min(1, r.V / 16), tn = r.mode === 'face' ? Math.min(1, Math.abs(r.turn) / 3) : 0;
      to(n.sea.g, 0.22 * swell); to(n.roar.g, (0.25 + 0.75 * near) * swell * (air ? 0.6 : 1)); to(n.roar.f, 260 + 360 * near - 120 * tube);
      to(n.crash.g, (0.03 + 0.16 * near) * swell * (1 - 0.45 * tube)); to(n.crash.f, 700 + 700 * near - 750 * tube);
      to(n.wind.g, (air ? 0.16 : 0.05) * (0.4 + sp)); to(n.wind.f, 350 + 500 * sp + (air ? 350 : 0));
      to(n.hiss.g, air ? 0 : 0.012 + 0.03 * sp + 0.13 * tn * tn, 0.05);
    },
    hit(v) { if (!ctx) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), T = ctx.currentTime; s.buffer = noise.b || (noise.b = noise(1.4, false)[0]); f.type = 'lowpass'; f.frequency.setValueAtTime(2600, T); f.frequency.exponentialRampToValueAtTime(260, T + 0.9); g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(0.75 * v, T + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, T + 0.5 + 0.6 * v); s.connect(f).connect(g).connect(master); s.start(); s.stop(T + 1.3); },
  };
}
