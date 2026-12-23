// 소리를 모두 코드로 합성한다 (음원 파일 없음): 파도·바람, 효과음, 하와이 슬랙키 기타풍 음악
export function createAudio() {
  let held = false; let ctx, out, sfx, mus, under, mlp, rev, n = {}, muted = false, vol = { sfx: 0.8, music: 0.45 }, timer = 0, inMenu = true, wet = 0, lim = null, gone = false;
  try { muted = localStorage.getItem('surf-muted') === '1'; } catch {}
  const to = (p, v, t = 0.12) => p.setTargetAtTime(v, ctx.currentTime, t), curve = v => v * v * 1.25;
  function noise(sec, brown) {
    const SR = 44100, b = new AudioBuffer({ numberOfChannels: 2, length: SR * sec | 0, sampleRate: SR }), F = SR * 0.4 | 0;
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = brown ? (l + 0.03 * w) / 1.03 : w; d[i] = brown ? l * 4.5 : w * 0.5; } for (let i = 0; i < F; i++) { const k = i / F, e = d.length - F + i; d[e] = d[e] * (1 - k) + d[i] * k; } }
    return [b, F / SR];
  }
  // 거품 소리: 크기가 제각각인 물방울이 무수히 터지는 소리. 고른 잡음보다 물답고, 작은 스피커에서도 들린다
  function fizz(sec) { const [b, skip] = noise(sec, false), k = 1; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), F = skip * 44100 | 0; let e = 0, s = 0, u = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < 0.010 * k) e = Math.max(e, Math.pow(Math.random(), 3.2)); e *= 1 - 0.0045 * k; s += (e - s) * 0.06; u += (Math.random() - 0.5) * 0.0006; u *= 0.9998; d[i] *= (0.16 + 1.5 * s) * (1 + Math.max(-0.5, Math.min(0.5, u * 6))) * 1.6; } for (let i = 0; i < F; i++) { const q = i / F, j = d.length - F + i; d[j] = d[j] * (1 - q) + d[i] * q; } } return [b, skip]; }
  // 재료를 첫 화면에서 조금씩 미리 만들어 두어, 시작을 누를 때 멈칫하지 않게 한다
  const pre = {}, MAKE = { br: () => noise(6, true), wh: () => noise(5, false), fz: () => fizz(5), sh: () => noise(1.8, false) }, get = k => pre[k] || (pre[k] = MAKE[k]());
  function layer(name, [buf, skip], type, f, q = 0.5) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; s.loopStart = skip; s.loopEnd = buf.duration; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; s.connect(fl).connect(g); p ? g.connect(p).connect(under) : g.connect(under); s.start(); n[name] = { g: g.gain, f: fl.frequency, p: p && p.pan }; }

  // ── 줄 튕기는 소리 (Karplus-Strong) ──
  const strings = new Map(), hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function string(m) {
    let b = strings.get(m); if (b) return b; const R = ctx.sampleRate, f = hz(m), per = R / f, N = Math.ceil(per - 0.28) - 1, fr = N + 1.28 - per, L = R * 2.4 | 0; b = ctx.createBuffer(1, L, R); const d = b.getChannelData(0), ring = new Float32Array(N + 1); let lp = 0;
    for (let i = 0; i <= N; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.42; ring[i] = lp; } const pk = Math.floor(N * 0.17), src = ring.slice(); for (let i = 0; i <= N; i++) ring[i] = src[i] - 0.7 * src[(i + N + 1 - pk) % (N + 1)];
    let p = 0, last = 0; const damp = Math.pow(0.001, 1 / (f * (m < 55 ? 3.4 : 2.6))); for (let i = 0; i < L; i++) { const a = ring[p], q = ring[(p + 1) % (N + 1)], v = a * (1 - fr) + q * fr, y = (v * 0.72 + last * 0.28) * damp; last = v; d[i] = a * Math.min(1, i / 40) * Math.min(1, (L - i) / 4000); ring[p] = y; p = (p + 1) % (N + 1); }
    let mx = 0; for (let i = 0; i < 6000; i++) mx = Math.max(mx, Math.abs(d[i])); for (let i = 0; i < L; i++) d[i] *= 0.8 / mx; strings.set(m, b); return b;
  }
  function pluck(m, t, v, pan = 0, bus = mlp, bend = 0) { const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); s.buffer = string(m); if (bend) { s.detune?.setValueAtTime(-bend * 100, t); s.detune?.linearRampToValueAtTime(0, t + 0.07); } g.gain.value = v; if (p.pan) p.pan.value = pan; s.connect(g).connect(p).connect(bus); s.start(t); s.stop(t + 2.4); }

  // ── 음악: G 장조 슬랙키. 엄지는 낮은 줄을 번갈아, 나머지 손가락은 짧은 가락을 잇는다 ──
  const CH = { G: { b: [43, 50, 47, 50], l: [[71, 0, 74, 71, 0, 67, 69, 71], [67, 71, 74, 0, 76, 74, 71, 0], [74, 0, 71, 69, 67, 0, 62, 0], [0, 67, 69, 71, 74, 0, 71, 69], [79, 0, 78, 76, 74, 0, 71, 0]], e: [67, 0, 0, 62, 67, 0, 0, 0] }, C: { b: [48, 55, 52, 55], l: [[72, 0, 76, 72, 0, 67, 72, 0], [76, 74, 72, 0, 67, 0, 72, 74], [0, 64, 67, 72, 76, 0, 72, 0]] }, D: { b: [50, 57, 45, 50], l: [[74, 0, 72, 69, 0, 66, 69, 72], [69, 72, 74, 0, 72, 69, 66, 0], [0, 74, 78, 74, 72, 0, 69, 0]] }, E: { b: [52, 47, 52, 55], l: [[71, 0, 67, 64, 0, 67, 71, 0], [76, 0, 74, 71, 67, 0, 64, 0]] } };
  const FORM = 'GGCGGGDDGGCGGDGGCCGGCCGGEECCDDDD'; let bar = 0, beat = 0, next = 0, pick = {}, lick = null; const E8 = 60 / 86 / 2;
  let heatUp = 0; const shaker = (t, v) => { if (v < 0.002) return; const s = ctx.createBufferSource(), h = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise.b || (noise.b = noise(1.8, false)[0]); h.type = 'highpass'; h.frequency.value = 6200; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.018); g.gain.exponentialRampToValueAtTime(0.0004, t + 0.085); s.connect(h).connect(g).connect(mlp); s.start(t, Math.random()); s.stop(t + 0.1); };
  const drum = (t, v) => { if (v < 0.004) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(128, t); o.frequency.exponentialRampToValueAtTime(72, t + 0.09); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0006, t + 0.42); o.connect(g).connect(mlp); o.start(t); o.stop(t + 0.45); };
  function bars(until) {
    while (next < until) {
      const c = CH[FORM[bar % 32]], sec = (bar % 32) >> 3, end = sec !== 2 && bar % 8 === 7 && FORM[bar % 32] === 'G';
      if (beat === 0) { const k = FORM[bar % 32] + (bar % 4), i = (pick[k] ??= Math.random() * c.l.length | 0); if (Math.random() < 0.22) pick[k] = Math.random() * c.l.length | 0; lick = end ? c.e : c.l[i]; }
      const sw = beat % 2 ? E8 * 0.16 : 0, t = next + sw + Math.random() * 0.008, m = lick[beat];
      if (beat % 2 === 0) pluck(c.b[beat / 2], t, beat === 0 ? 0.50 : 0.36, -0.12); if (m) { pluck(m, t + 0.006, (beat % 4 === 0 ? 0.42 : 0.31) * (0.9 + Math.random() * 0.2), 0.14, mlp, Math.random() < 0.13 ? 2 : 0); if (beat % 4 === 0 && Math.random() < 0.4) pluck(m - (m % 12 === 2 ? 3 : 4), t + 0.012, 0.18, 0.2); }
      if (beat === 3 || beat === 7) for (let i = 0; i < 3; i++) pluck([62, 67, 71][i] + (FORM[bar % 32] === 'C' ? [2, 0, 1][i] : FORM[bar % 32] === 'D' ? [0, -1, -2][i] : 0), t + i * 0.011, 0.075, 0.45);
      if (heatUp > 0.3) { const e = (heatUp - 0.3) / 0.7; shaker(t, (beat % 2 ? 0.035 : 0.018) * e); if (beat === 0 || beat === 4 || (beat === 3 && bar % 2)) drum(t, (beat === 3 ? 0.16 : 0.30) * e); } // 긴박할수록 북(파후)과 셰이커가 살아난다
      next += E8; if (++beat === 8) { beat = 0; bar++; }
    }
  }
  const ss01 = x => Math.min(1, Math.max(0, x));
  const tone = (f, t, len, v, type = 'sine', bus = sfx) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, t + len); o.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.05); return o; };
  const mallet = (m, t, v) => { tone(hz(m), t, 0.7, v); tone(hz(m) * 3.98, t, 0.16, v * 0.22); };
  function burst(v, f0, f1, len, type = 'lowpass', q = 0.5, att = 0.015) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), T = ctx.currentTime; s.buffer = noise.b || (noise.b = noise(1.8, false)[0]); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, T); f.frequency.exponentialRampToValueAtTime(f1, T + len); g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.001), T + att); g.gain.exponentialRampToValueAtTime(0.0008, T + len); s.connect(f).connect(g).connect(under); s.start(0, Math.random() * 0.3); s.stop(T + len + 0.05); }
  const A = {
    get muted() { return muted; }, get ctx() { return ctx; },
    prep() { Object.keys(MAKE).forEach((k, i) => setTimeout(() => { try { get(k); } catch {} }, 400 + i * 350)); },
    start() {
      if (ctx) { ctx.resume(); return; }
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.85; lim = ctx.createDynamicsCompressor(); out.connect(lim).connect(ctx.destination);
        sfx = ctx.createGain(); sfx.gain.value = curve(vol.sfx); sfx.connect(out); under = ctx.createBiquadFilter(); under.type = 'lowpass'; under.frequency.value = 18000; under.connect(sfx);
        mus = ctx.createGain(); mus.gain.value = curve(vol.music); mus.connect(out); mlp = ctx.createBiquadFilter(); mlp.type = 'lowpass'; mlp.frequency.value = 6500; mlp.connect(mus);
        rev = ctx.createConvolver(); const ir = ctx.createBuffer(2, ctx.sampleRate * 1.5, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { l += (Math.random() * 2 - 1 - l) * 0.5; d[i] = l * Math.pow(1 - i / d.length, 3.2); } } rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.22; mlp.connect(rev).connect(rg).connect(mus);
        const br = get('br'), wh = get('wh'); noise.b = get('sh')[0]; layer('roar', br, 'lowpass', 420); layer('crash', wh, 'bandpass', 900, 0.4); layer('wind', wh, 'bandpass', 500, 0.8); layer('hiss', wh, 'highpass', 3200); layer('carve', wh, 'bandpass', 1500, 0.6); layer('sea', br, 'lowpass', 900); layer('rain', wh, 'highpass', 2100, 0.3); layer('fizz', get('fz'), 'highpass', 1500, 0.3);
        next = ctx.currentTime + 0.25; timer = setInterval(() => { if (ctx.state !== 'running' || vol.music <= 0.01) { next = Math.max(next, ctx.currentTime + 0.15); return; } if (next < ctx.currentTime) next = ctx.currentTime + 0.05; bars(ctx.currentTime + 0.9); }, 250);
        ctx.resume(); if (inMenu) A.menu();
      } catch (e) { console.warn(e); ctx = null; }
    },
    toggle() { muted = !muted; try { localStorage.setItem('surf-muted', muted ? '1' : '0'); } catch {} if (ctx) to(out.gain, muted ? 0 : 0.85, 0.05); return muted; },
    tap() { if (!ctx || !ctx.createMediaStreamDestination) return null; const d = ctx.createMediaStreamDestination(); lim.connect(d); return { track: d.stream.getAudioTracks()[0], off() { try { lim.disconnect(d); } catch {} } }; }, // 영상에 소리를 담을 때
    volume(k, v) { vol[k] = v; if (ctx) to((k === 'sfx' ? sfx : mus).gain, curve(v), 0.05); },
    pause(p) { held = p; if (ctx) p ? ctx.suspend() : ctx.resume(); }, away() { gone = true; },
    wake() { // 화면으로 돌아온 뒤 첫 터치. 아이폰은 소리가 죽은 채 돌아올 때가 있어, 시계가 가지 않으면 소리 장치를 새로 만든다
      if (!ctx || held) return; if (ctx.state !== 'running') ctx.resume(); if (!gone) return; gone = false; const c = ctx, t0 = c.currentTime;
      setTimeout(() => { if (ctx !== c || held || (c.state === 'running' && c.currentTime > t0 + 0.05)) return; clearInterval(timer); try { c.close(); } catch {} ctx = null; strings.clear(); noise.b = null; n = {}; A.start(); }, 700);
    }, // 전화가 왔다 끊긴 뒤처럼 소리가 멈춰 있으면 다음 터치에 되살린다
   
    menu() { inMenu = true; heatUp = 0; if (!ctx) return; to(n.sea.g, 0.20, 0.6); to(n.roar.g, 0.22, 0.6); to(n.crash.g, 0.03, 0.6); to(n.fizz.g, 0.05, 0.6); to(n.fizz.f, 1500, 0.6); for (const k of ['wind', 'hiss', 'carve', 'rain']) to(n[k].g, 0, 0.3); to(under.frequency, 18000, 0.2); to(mlp.frequency, 6500, 0.4); },
    update(r, tube, rate = 1, rain = 0, pan = 0) {
      inMenu = false; if (!ctx) return; const near = Math.exp(-Math.max(r.s, 0) / 11), air = r.mode === 'air', take = r.mode === 'take', t = r.time, swell = 0.85 + 0.15 * Math.sin(t * 0.9) * Math.sin(t * 0.37), sp = Math.min(1, r.V / 16), face = r.mode === 'face', tn = face ? Math.min(1, Math.max(0, Math.abs(r.fLat) - 7) / 22) : 0;
      wet += ((r.mode === 'wipe' && r.wipeT > 0.45 && r.wipeT < 1.9 ? 1 : 0) - wet) * 0.12; to(under.frequency, 18000 * Math.pow(0.022, wet) * (rate < 1 ? 0.35 : 1), 0.08); to(mlp.frequency, 6500 * Math.pow(0.12, Math.max(wet, tube * 0.75)) * (rate < 1 ? 0.6 : 1), 0.25);
      { const e = Math.min(1, 0.55 * near * (face ? 1 : 0.4) + 0.5 * ss01((sp - 0.62) / 0.3) + (air ? 0.45 : 0) + 0.5 * tube) * (r.mode === 'wipe' ? 0 : 1); heatUp += (e - heatUp) * (e > heatUp ? 0.02 : 0.006); }
      to(n.sea.g, 0.22 * swell); to(n.roar.g, (0.25 + 0.75 * near) * swell * (air ? 0.6 : 1)); to(n.roar.f, 260 + 360 * near - 120 * tube);
      to(n.crash.g, (0.03 + 0.16 * near) * swell * (1 - 0.45 * tube)); to(n.crash.f, 700 + 700 * near - 750 * tube);
      to(n.fizz.g, (0.07 + 0.42 * near + 0.16 * sp) * swell * (air ? 0.45 : 1) * (1 - 0.35 * tube) * (rate < 1 ? 0.6 : 1)); to(n.fizz.f, 1500 + 700 * (1 - near) - 500 * tube); if (n.fizz.p) to(n.fizz.p, pan * 0.7, 0.15);
      to(n.rain.g, 0.085 * rain * (1 - 0.7 * tube), 0.4); to(n.rain.f, 2100 - 900 * tube);
      const gas = face ? r.press || 0 : 0; to(n.wind.g, (air ? 0.17 : 0.05 + 0.09 * gas) * (0.4 + sp)); if (n.crash.p) { to(n.crash.p, pan * 0.85, 0.15); to(n.roar.p, pan * 0.5, 0.15); } to(n.wind.f, (350 + 500 * sp + (air ? 350 : 260 * gas)) * (rate < 1 ? 0.6 : 1));
      to(n.hiss.g, face ? 0.014 + 0.032 * sp + 0.05 * tn : take ? 0.012 : 0, 0.05); to(n.carve.g, 0.34 * tn * (0.5 + 0.5 * sp), 0.06); to(n.carve.f, (1000 + 1500 * tn) * (rate < 1 ? 0.6 : 1), 0.06);
    },
    event(e) { if (!ctx) return; if (e.type === 'wipe') { burst(0.85, 2600, 220, 1.3); burst(0.4, 500, 90, 1.6); } if (e.type === 'land') { burst(Math.min(0.75, 0.15 + e.hard * 0.55), 2200, 300, 0.6); if (e.hard > 0.3) tone(70, ctx.currentTime, 0.22, 0.35 * Math.min(1, e.hard)); } if (e.type === 'lip') burst(Math.min(0.55, 0.12 + e.v * 0.06), 3800, 700, 0.55, 'bandpass', 0.5); if (e.type === 'launch') burst(0.16, 500, 1500, 0.5, 'bandpass', 0.9, 0.12); if (e.type === 'paddle') { burst(0.20 + Math.random() * 0.06, 1700 + Math.random() * 500, 420, 0.34, 'bandpass', 0.7, 0.03); burst(0.10, 420, 160, 0.22); } if (e.type === 'up') { burst(0.12, 900, 500, 0.25); } },
    hit(v) { if (ctx) burst(0.55 * v, 700, 160, 1.7, 'lowpass', 0.6, 0.12); }, // 배럴에서 물안개를 뿜는 소리
    trick(p, chain) { if (!ctx) return; const T = ctx.currentTime + 0.02, S = [67, 71, 74, 79, 83, 86], k = Math.min(3, (p > 1 ? 1 : 0) + (p > 2.2 ? 1 : 0) + (p > 4 ? 1 : 0)), b = Math.min(2, chain - 1); for (let i = 0; i <= k; i++) mallet(S[Math.min(5, i + b)] + 12, T + i * 0.075, 0.055); },
    score(s) { if (!ctx) return; const T = ctx.currentTime + 0.05, k = 1 + Math.min(4, s / 2 | 0); for (let i = 0; i < k; i++) pluck([55, 62, 67, 71, 79][i], T + i * 0.11, 0.55, 0, sfx); },
    ding() { if (!ctx) return; const T = ctx.currentTime + 0.25; [74, 79, 83, 86].forEach((m, i) => mallet(m, T + i * 0.1, 0.10)); },
    win() { if (!ctx) return; const T = ctx.currentTime + 0.1; [55, 62, 67, 71, 74, 79, 83].forEach((m, i) => { pluck(m, T + i * 0.09, 0.6, (i - 3) * 0.1, sfx); pluck(m, T + 0.95 + i * 0.025, 0.4, (i - 3) * 0.1, sfx); }); },
    horn() { if (!ctx) return; const T = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1700; g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(0.16, T + 0.05); g.gain.setValueAtTime(0.16, T + 1.0); g.gain.exponentialRampToValueAtTime(0.0005, T + 1.4); g.connect(f).connect(sfx); for (const q of [311, 370, 466]) for (const d of [-4, 5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = q; o.detune.value = d; o.connect(g); o.start(T); o.stop(T + 1.45); } },
    pitch(m) { const k = ctx || new OfflineAudioContext(1, 10, 44100), o = ctx; ctx = k; strings.clear(); const b = string(m).getChannelData(0), R = k.sampleRate, p0 = R / hz(m); ctx = o; strings.clear(); let best = 0, at = 0; for (let l = p0 * 0.94; l < p0 * 1.06; l += 0.02) { let c = 0; const li = Math.floor(l), fr = l - li; for (let i = 4000; i < 12000; i++) c += b[i] * (b[i + li] * (1 - fr) + b[i + li + 1] * fr); if (c > best) { best = c; at = l; } } return +(1200 * Math.log2(p0 / at)).toFixed(1); },
    // 점검용: 음악을 실시간보다 빨리 만들어 소리 크기를 잰다
    async measure(sec = 12) { const keep = [ctx, mlp, next, bar, beat]; const o = new OfflineAudioContext(2, 44100 * sec, 44100); ctx = o; strings.clear(); mlp = o.createGain(); mlp.connect(o.destination); next = 0; bar = beat = 0; bars(sec - 0.5); const b = await o.startRendering(); [ctx, mlp, next, bar, beat] = keep; strings.clear(); const d = b.getChannelData(0); let pk = 0, sq = 0, bad = 0; for (const v of d) { if (!Number.isFinite(v)) bad++; pk = Math.max(pk, Math.abs(v)); sq += v * v; } return { peak: pk, rms: Math.sqrt(sq / d.length), bad }; },
  };
  return A;
}
