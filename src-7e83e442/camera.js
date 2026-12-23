// 카메라: 따라가는 시점 + 손가락으로 돌린 시점, 다시보기용 방송 시점, 사진 모드
import * as THREE from '../vendor/three.module.js';
import { clamp, mix, ss, params, surfaceY, barrelLen, bend, W } from './wave.js';
import { gapTo } from './rider.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BODY = [[0, 0.75, 0.62, 0.56, 0.50], [0, 1.55, 0.80, 0.86, 0.9], [0.92, 0.02, 0.93, 0.95, 0.90], [-0.92, 0.02, 0.93, 0.95, 0.90]]; // 화면 안에 담을 자리: 앞뒤, 높이, 좌우·위·아래 여백
export function createCamera(cam, input, rider) {
  const camP = V(6, 4, -6), camL = V(20, 1, 0), want = V(), look = V(), pv = V(), o1 = V(), l1 = V(), tmp = V(), tmp2 = V(), Yx = V(0, 1, 0), ax = V(), fr = V(), av = V(), iq = new THREE.Quaternion(), G = { y: 0, z: 0 }, G1 = { y: 0, z: 0 }, lw = V(), R = { camP, tubeK: 0, shake: 0, snap: true, shot: null, fovK: 0, view: "front", get insd() { return insd; } }; let insd = false, tIn = 0, tOut = 0, tCut = 9, lastTake = false, tFace = 9, scn = false, scnT = 0; let lastM = '', deepW = false, back = 0, bOn = false, bT = 0, bHold = 0, bCalm = 0, bRest = 0, bWas = false, bSt = 0, bFast = false, gw = 0, side = 0, s0 = 0, kick = 0, ex = 0, ey = 0, vy = 0, vp = 0, vz = 1, fov = 57;
  const spin = (v, yaw, pitch) => { v.applyAxisAngle(Yx, yaw); ax.set(v.z, 0, -v.x).normalize(); return v.applyAxisAngle(ax, -pitch); }, rj = () => Math.random() * 2 - 1;
  // 방송 시점: 이름마다 (s, y, n) 위치와 화각
  const SHOTS = {
    peel: r => [Math.max(r.s, -8) + 10, Math.max(1.3, r.pos[1] * 0.4 + r.H * 0.35 + 0.6), Math.max(r.pos[2], r.H * 0.5) + 8, 46, -2.6, -0.2, -0.8], // 물 위 앞쪽에서 말리는 파도 전체를 돌아본다
    coast: r => [r.s + 11.5, r.H + 2.7, r.pos[2] * 0.5 + 1.1, 44, -1, 1.85 - r.pos[1] * 0.5, 1 - r.pos[2] * 0.3], // 파도 마루 위에서 서퍼와 해변을 함께 내려다본다
    front: r => [r.s + 6.5, Math.max(1.0, r.pos[1] * 0.55 + 0.6), r.pos[2] + 3.4, 44], shore: r => [r.s + 1.8, 1.5 + r.pos[1] * 0.25, r.pos[2] + 11, 29], drone: r => [r.s - 5, r.H + 8.5, r.pos[2] + 9, 46],
    low: r => [r.s + 3.6, Math.max(0.7, r.pos[1] * 0.4 + 0.35), r.pos[2] + 2.6, 58], tube: r => [r.s + 5.2, r.H * 0.36, r.H * 0.62, 52], high: r => [r.s + 8, r.H + 3.5, r.pos[2] + 7, 40], glide: r => [r.s - 12, r.H + 4.4, r.pos[2] + 3.5, 54, 13, -1.6, 4], back: r => [r.s - 4.4, r.pos[1] * 0.6 + 1.8, r.pos[2] + 2.8, 56],
  };
  R.reset = () => { R.snap = true; ex = ey = 0; bRest = gw = side = 0; R.tubeK = 0; R.shake = 0; };
  // 카메라 o 가 물속이나 파도 뒤로 들어가지 않게 옮긴다. 배럴 안에서는 서퍼 쪽으로 당기고, 밖에서는 꼭대기 위로 올린다
  R.avoid = (o, p, H, tube) => {
    const q0 = params(H, p.x); if ((q0.near > 0.3 || q0.k > 0.5) && -o.z < -p.z + 0.4) { const dx = o.x - p.x; o.x = p.x + (dx < 0 ? -1 : 1) * Math.max(Math.abs(dx), 3.4); o.z = p.z - 0.4 - 2.6 * ss(0.3, 0.7, p.y / H); o.y = Math.min(o.y, p.y + 1.6); tube = tube || dx < 0; } // 벽 뒤로 돌리면 벽을 따라 앞뒤에서 보는 자리로
    if (tube) { const dx = o.x - p.x, dy = o.y - p.y, dz = o.z - p.z; let t = 1; for (let i = 1; i <= 24; i++) { const k = i / 24, x = p.x + dx * k, z = p.z + dz * k; if (-z - bend(x) < 0.25 || p.y + dy * k < surfaceY(H, x, -z) + 0.3) { t = (i - 1) / 24; break; } } t = Math.min(1, Math.max(t, 1.9 / Math.hypot(dx, dy, dz))); o.set(p.x + dx * t, p.y + dy * t, p.z + dz * t); return o; }
    o.y = Math.max(o.y, surfaceY(H, o.x, -o.z) + 0.45); const zc = -o.z - bend(o.x), zs = -p.z - bend(p.x);
    if (zc < 0 && zs > 0.05) { const t = zs / (zs - zc), hc = params(H, mix(p.x, o.x, t)).H + 0.5; o.y = Math.max(o.y, Math.min(p.y + (hc - p.y) / Math.max(t, 0.12), 12)); } return o;
  };
  // 카메라와 서퍼 사이에 물벽이 있으면 보일 때까지 해변 쪽으로 조금씩 물러난다
  const wet = (H, a, b) => { for (let i = 3; i <= 14; i++) { const w = lw.lerpVectors(a, b, i / 14), n = -w.z - bend(w.x); if (n < 0.02 ? w.y < surfaceY(H, w.x, -w.z) : w.y < H * 1.15 && n < H * 2.2 && gapTo(H, w, G1) < 0.05) return true; } return false; };
  R.clear = (o, p, H) => { let i = 0, m = 0; for (; i < 12 && (wet(H, p, o) ? (m = 2, 1) : m-- > 0); i++) { o.z -= (i < 6 ? 0.7 : 1.2); o.y = Math.min(o.y, p.y + 2.2); o.y = Math.max(o.y, surfaceY(H, o.x, -o.z) + 0.45); } return o; };
  R.update = (dt, r) => {
    if (r.mode === 'wipe' && lastM !== 'wipe') { deepW = r.s < -0.8; if (deepW && !R.shot) R.snap = true; } if (r.mode !== 'wipe') deepW = false; lastM = r.mode; // 배럴 안에서 넘어지면 바깥 시점으로 바로 옮긴다
    // 앞에서 보는 시점: 물 위 앞쪽에서 서퍼와 부서지는 파도를 돌아본다. 배럴에 들어가면 안쪽 시점으로, 나오면 다시 바깥으로 화면을 바꾼다
    { const tube = r.mode === 'face' && r.inTube; tIn = tube ? tIn + dt : 0; tOut = tube ? 0 : tOut + dt; if (r.mode === 'take') { lastTake = true; tFace = 0; } else { tFace += dt; if (tFace > 0.4) lastTake = false; } const was = insd, s1 = r.s; if (r.mode !== 'face' && r.mode !== 'air') scn = false; if (R.view !== 'front' || r.mode === 'wipe') insd = false; else if (r.mode === 'take' || (insd && lastTake && tFace < 0.25)) { insd = true; tCut = 9; } /* 파도를 잡는 동안은 가는 쪽 풍경을 보여 준다 */ else if (scn) { scnT += dt; if (tube) scn = false; else if (r.mode === 'face' && (scnT > 8 || (scnT > 2.8 && s1 < 3))) scn = insd = false; } else if (!insd && R.scenic && !tube && r.mode === 'face' && s1 > 6 && tFace > 7 && tCut > (bCalm > 0.7 ? 11 : 18)) { scn = insd = true; scnT = 0; } /* 자유 라이딩에서는 여유 있을 때 잠깐씩 앞쪽 풍경을 보여 준다 */ else if (!insd && tCut > 2.6 && tIn > (r.s < -2.2 ? 0.35 : 0.8)) insd = true; else if (insd && r.mode === 'face' && tCut > 2.6 && tOut > 0.45) insd = false; /* 잠깐 스친 배럴에서는 화면을 바꾸지 않는다 */ tCut = was !== insd ? 0 : tCut + dt; if (was !== insd && R.view === 'front' && !R.shot) R.snap = true; }
    const fw = R.view === 'front' && !insd ? 1 : 0;
    const snap = R.snap; R.snap = false; R.shake *= Math.exp(-5 * dt); const [s, y, n] = r.pos, H = r.H;
    if (R.shot) { // 다시보기
      const [cs, cy, cn, f, la = 0.3, lu = 0, ln = 0] = (SHOTS[R.shot] || SHOTS.shore)(r); want.set(cs, Math.max(cy, surfaceY(H, cs, cn) + 0.5), -cn); const k = snap ? 1 : 1 - Math.exp(-dt * 4); camP.lerp(want, k); look.set(s + la, y + 0.75 + lu, -n - ln); camL.lerp(look, snap ? 1 : 1 - Math.exp(-dt * 12)); cam.position.copy(camP); fov = snap ? f : fov + (f - fov) * Math.min(1, dt * 3); cam.fov = fov; cam.lookAt(camL); return;
    }
    { const g = r.mode === 'face' ? 1 - ss(-1, 5, s) : 0; R.tubeK += (g - R.tubeK) * (snap ? 1 : Math.min(1, dt * 4)); }
    const tb = fw ? 0 : R.tubeK, air = r.mode === 'air' ? 1 : 0, wipe = r.mode === 'wipe' ? 1 : 0, take = r.mode === 'take' ? 1 - ss(1.0, 1.9, r.takeT) : 0;
    // 거품에 가까워지면 카메라가 앞으로 돌아 나와, 뒤에서 쫓아오는 부서지는 물을 함께 보여 준다
    { bCalm = r.mode === 'face' && Math.abs(r.steer || 0) < 0.3 && Math.abs(r.psi) < 0.6 ? bCalm + dt : 0; if (r.mode !== 'face' || tb > 0.35 || snap) bOn = false; else if (R.view !== 'front' && s < 9 && !R.calm && !R.busy && bCalm > 0.8 && bRest <= 0 && !bOn) { bOn = true; bHold = 0; } else if (s > 14) bOn = false;
      { bSt = Math.abs(r.steer || 0) > 0.4 ? bSt + dt : Math.max(0, bSt - dt * 2); if (bOn && bSt > 0.45) { bOn = false; bFast = true; } if (bOn) bFast = false; } if (bOn && ((bHold += dt) > 6.5 || R.busy)) bOn = false; if (bWas && !bOn) bRest = 8; bWas = bOn; bRest -= dt; // 잠깐만 돌아본다. 오래 두면 앞쪽 풍경이 안 보인다
       bT = snap ? 0 : clamp(bT + (bOn ? 0.23 : bFast ? -0.32 : -0.24) * dt, 0, 1); back = ss(0, 1, bT); // 한 번 돌면 천천히 끝까지 돈다(자꾸 흔들리면 어지럽다)
      kick += ((r.mode === 'face' ? r.press || 0 : 0) - kick) * Math.min(1, dt * (r.press > kick ? 5 : 1.6)); }
    { const g = !fw && !scn && r.mode === 'face' && !R.calm ? ss(13, 7, s) * (1 - ss(0.0, 0.3, tb)) * (1 - back) : 0; side += (g - side) * (snap ? 1 : Math.min(1, dt * 0.9)); } // 말리는 곳에 가까우면 옆으로 물러나 부서지는 립까지 한 화면에 담는다
    const wk = wipe ? (deepW ? 1 : ss(0.05, 1.7, r.wipeT)) : 0, wo = wipe && !deepW ? Math.sin(Math.PI * wk) * 3.4 : 0; // 바깥에서 넘어지면 옆으로 둥글게 돌아 앞으로 나온다
    let cs = s - side * 0.6 - mix(5.0, 3.3, tb) - air * 1.4 + wk * 7.0 + take * 1.3 + back * 7.4 - kick * 0.7 * (1 - tb), cn = mix(n + 3.4, clamp(n + 0.20 * H, 0.22 * H, 0.50 * H), tb) + air * 1.5 + wipe * 1.4 + wo + take * 0.5 + back * 3.0 + side * 5.0, cy = mix((wipe ? Math.max(y, 0) : y) * 0.62 + 1.7, 0.47 * H, tb) + (air ? 0.6 - 0.44 * Math.max(0, y - r.y0) : 0) + wipe * 0.7 + take * 0.9; // 뜬 만큼 다 따라 올라가지 않아야 높이 뜬 것이 보인다
    if (fw) { const nn = mix(n, 0.55 * H, 0.45), hk = ss(2.2, 4.8, H); cs = s + mix(4.3, 5.4, hk) + air * 0.8 - kick * 0.5 - take * 1.4; cn = nn + mix(4.8, 6.0, hk) + air * 1.6 - kick * 0.8 - take * 2.2; cy = Math.max(1.25, (wipe ? Math.max(y, 0) : y) * mix(0.5, 0.86, take) + 1.35 + air * 0.3); }
    if (cs < 0) { const u = clamp(-cs / barrelLen(H), 0, 1); cn = Math.max(cn, mix(W.thr * H * u + 1.6 + 2.2 * params(H, cs).m, -99, ss(0.12, 0.3, tb))); }
    want.set(cs, cy, -cn); look.set(s - side * 5.8 + mix(5.2, 9, tb) - take * 2.0 - wk * 7.2 - back * 9.0, mix((wipe ? Math.max(y, 0) : y) * 0.75 + 0.75, 0.40 * H - Math.max(0, 0.32 * H - y) * 0.75, tb) + air * 0.4, -mix(n + 0.9 - side * 0.8, mix(0.42 * H, n, 0.45), tb));
    if (fw) look.set(s - 3.5, (wipe ? Math.max(y, 0) : y) * mix(0.62, 0.86, take) + 1.05 - take * 0.5 + air * 0.4, -(n + 0.9 - wipe * 0.7));
    const k = snap ? 1 : 1 - Math.exp(-dt * (wipe ? 3.6 : 5.5)); if (!snap && r.mode === 'face') { const d = Math.min(0, s - s0 + 3 * dt); if (d > -1.5) { camP.x += d * 0.85; camL.x += d * 0.6; } } s0 = s; camP.lerp(want, k); camL.lerp(look, snap ? 1 : 1 - Math.exp(-dt * (wipe ? 4 : 7))); // 서퍼가 뒤로 확 밀리면 카메라도 같이 물러난다. 늦으면 서퍼가 카메라를 지나쳐 화면이 휙 돈다
    if (tb < 0.4) camP.y = Math.max(camP.y, surfaceY(H, camP.x, -camP.z) + 0.75);
    // 손가락(마우스)으로 돌린 시점을 얹는다
    { const e = Math.min(1, dt * 16); vy += (input.yaw - vy) * e; vp += (input.pitch - vp) * e; vz += (input.zoom - vz) * Math.min(1, dt * 8); if (input.snapBack || input.idle > 3.5) vy = Math.abs(vy - input.yaw) > 3 ? input.yaw : vy;
      const w = ss(0.02, 0.6, Math.hypot(vy, vp)), tk = ss(0.25, 0.7, tb) * (1 - ss(0.25, 1.1, Math.hypot(vy, vp))); pv.copy(rider.root.position); pv.y += 0.75; if (wipe) pv.y = Math.max(pv.y, 0.9);
      o1.subVectors(camP, pv).multiplyScalar(mix(vz, 1, tk)); const el = Math.asin(clamp(o1.y / o1.length(), -1, 1)); spin(o1, vy, clamp(vp, -0.5 - el, 1.35 - el)); o1.add(pv);
      tmp.copy(o1); if (tk < 1) { const tu = s < 0.5 && !wipe && !fw; R.avoid(o1, pv, H, tu); if (!tu && !wipe && !air && w > 0.02) { tmp2.set(0, 0.95, 0).applyQuaternion(rider.root.quaternion).add(rider.root.position); R.clear(o1, tmp2, H); } } o1.sub(tmp); av.lerp(o1, snap ? 1 : 1 - Math.exp(-dt * 9)); o1.copy(tmp).add(av); // 물을 피해 비켜난 만큼은 부드럽게 옮긴다
      l1.subVectors(camL, pv).multiplyScalar(1 - w).add(pv); cam.position.lerpVectors(o1, camP, tk); if (tk < 1 && w > 0.02) cam.position.y = Math.max(cam.position.y, surfaceY(H, cam.position.x, -cam.position.z) + 0.4); { const c = cam.position, zc = -c.z - bend(c.x); let g = 0; if (tk < 1 && zc > -1.2 && zc < 4 && r.mode !== 'wipe') g = Math.max(0, 1.0 - gapTo(H, c, G)) * (1 - tk) * Math.min(1, w * 3); gw = g > 0 ? Math.max(g, gw + (g - gw) * Math.min(1, dt * 6)) : gw * Math.exp(-dt * 6); if (gw > 0.002) { c.y += G.y * gw; c.z += G.z * gw; } } // 물벽에 렌즈가 박히지 않게 떼어 놓는다
      tmp.subVectors(camL, camP); spin(tmp, vy, vp * 0.8).add(camP); l1.lerp(tmp, tk); }
    if (R.shake > 0.01) cam.position.add(tmp.set(rj(), rj(), rj()).multiplyScalar(R.shake * 0.06)); cam.lookAt(l1);
    const f = (fw ? 48 : 57) - (air && !r.kick ? ss(0.8, 2.6, r.height) * 7 : 0) + ss(10, 17, r.V) * (fw ? 4 : 7) + tb * 9 + side * 4 + kick * 8 * (1 - tb * 0.7); fov = snap ? f : fov + (f - fov) * Math.min(1, dt * 2.5);    cam.fov = fov;
    { // 서퍼가 화면 밖으로 나가지 않게: 여백을 넘은 만큼 카메라를 그쪽으로 돌린다
      cam.updateMatrixWorld(); iq.copy(cam.quaternion).invert(); const tv = Math.tan(fov * Math.PI / 360); let r1 = 0, l2 = 0, u1 = 0, d2 = 0;
      // 몸통은 넉넉히 안쪽에, 보드 앞뒤와 머리는 화면 끝에서 조금 안쪽에
      for (const [px, py, side, up, dn] of wipe ? BODY.slice(0, 1) : BODY) { fr.set(px, py, 0).applyQuaternion(rider.root.quaternion).add(rider.root.position).sub(cam.position).applyQuaternion(iq); const d = Math.max(-fr.z, 0.3), hx = Math.atan2(fr.x, d), hy = Math.atan2(fr.y, d), lx = Math.atan(tv * cam.aspect * (R.touch && !px && py < 1 ? 0.54 : side)); r1 = Math.max(r1, hx - lx); l2 = Math.min(l2, hx + lx); u1 = Math.max(u1, hy - Math.atan(tv * up)); d2 = Math.min(d2, hy + Math.atan(tv * dn)); }
      const gx = r1 + l2, gy = u1 + d2, k = snap ? 1 : 1 - Math.exp(-dt * 16); ex += (gx - ex) * k; ey += (gy - ey) * k; if (Math.abs(ex) > 1e-4) cam.rotateOnWorldAxis(Yx, -ex); if (Math.abs(ey) > 1e-4) cam.rotateX(ey); }
    cam.rotateZ((fw ? -0.6 : 1) * clamp(-r.turn * 0.014 - (r.fLat - 6) * 0.0016, -0.07, 0.07));
  };
  return R;
}
