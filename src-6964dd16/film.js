// 명장면 영상: 다시보기 화면과 소리를 녹화해 영상 파일로 만든다. 지원하지 않는 기기에서는 단추가 나오지 않는다
const W = 1280, H = 720, KINDS = ['video/mp4;codecs=avc1.64002A,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export function createFilm(canvas, audio) {
  const can = (() => { try { return HTMLCanvasElement.prototype.captureStream ? KINDS.filter(k => MediaRecorder.isTypeSupported(k)) : []; } catch { return []; } })();
  const F = { on: false, busy: false, get ok() { return can.length > 0; } }; let c = null, x = null, job = null, note = '';
  // 녹화 하나에 쓰는 것은 모두 그 녹화에만 속한다. 앞 녹화의 늦은 마무리가 다음 녹화를 건드리지 않게 한다
  F.start = text => {
    if (!F.ok || F.on || F.busy) return false; if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; x = c.getContext('2d', { alpha: false }); } x.fillStyle = '#000'; x.fillRect(0, 0, W, H); note = text;
    const kind = can[0], j = { kind, parts: [], fail: false }; let tap = null, s = null;
    try {
      s = c.captureStream(30); tap = audio.ctx?.state === 'running' ? audio.tap() : null; if (tap?.track) s.addTrack(tap.track); // 소리가 멈춘 채 소리 길을 넣으면 아이폰에서는 빈 파일이 된다
      j.rec = new MediaRecorder(s, { mimeType: kind, videoBitsPerSecond: 9e6, audioBitsPerSecond: 128e3 });
      j.done = new Promise(r => { let once = false; j.end = () => { if (once) return; once = true; s.getTracks().forEach(t => t.stop()); tap?.off(); r(); }; }); // 아이폰은 오류 때 stop 을 보내지 않는다
      j.rec.ondataavailable = e => { if (e.data.size) j.parts.push(e.data); }; j.rec.onstop = j.end; j.rec.onerror = () => { j.fail = true; j.end(); }; j.rec.start(500); job = j; F.on = true; return true;
    } catch (e) { console.warn('film', e); s?.getTracks().forEach(t => t.stop()); tap?.off(); can.shift(); return false; }
  };
  // 화면을 그린 직후에 부른다. 16:9 로 가운데를 잘라 옮기고 어디서 무엇을 했는지 적는다
  F.draw = () => {
    if (!F.on) return; const w = canvas.width, h = canvas.height, k = Math.max(W / w, H / h), a = W / k, b = H / k; x.drawImage(canvas, (w - a) / 2, (h - b) / 2, a, b, 0, 0, W, H);
    x.font = '600 26px system-ui, sans-serif'; x.textBaseline = 'bottom'; x.shadowColor = 'rgba(0,20,30,.7)'; x.shadowBlur = 8; x.fillStyle = 'rgba(255,255,255,.92)'; x.fillText(note, 36, H - 30); x.shadowBlur = 0;
  };
  F.stop = async keep => {
    if (!F.on) return null; const j = job; F.on = false; F.busy = true; try { if (j.rec.state !== 'inactive') j.rec.stop(); else j.end(); } catch { j.fail = true; j.end(); }
    await Promise.race([j.done, new Promise(r => setTimeout(r, 4000))]); j.end(); F.busy = false; const t = j.kind.split(';')[0], b = new Blob(j.parts, { type: t }), good = !j.fail && b.size > 20000;
    if (!good && keep) can.shift(); return keep && good ? { blob: b, type: t, ext: t.endsWith('mp4') ? 'mp4' : 'webm' } : null; // 이 형식으로 안 되면 다음에는 다른 형식을 쓴다
  };
  return F;
}
