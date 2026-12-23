// 리쉬: 뒷발목과 보드 꼬리를 잇는 줄. 점 13개를 잇는 줄로 계산하고 물살에 뒤로 끌린다
import * as THREE from '../vendor/three.module.js';
export function createLeash(surfer, touch) {
  const N = 13, SIDES = touch ? 4 : 6, LEN = 1.75, P = [], O = []; for (let i = 0; i < N; i++) { P.push(new THREE.Vector3()); O.push(new THREE.Vector3()); }
  const pos = new Float32Array(N * SIDES * 3), nor = new Float32Array(N * SIDES * 3), idx = [];
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES; idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ color: 0x14181b, roughness: 0.32 }), mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = !touch; mesh.customDepthMaterial = surfer.hard; mesh.receiveShadow = true;
  // 발목 띠: 정강이뼈에 붙는다 (뼈 좌표는 센티미터)
  const foot = surfer.B['_R_Foot'], calf = surfer.B['_R_Calf'], cuff = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 4.5, 5, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x14181b, roughness: 0.55, side: THREE.DoubleSide }));
  cuff.position.copy(foot.l).multiplyScalar(0.86); cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), foot.l.clone().normalize()); cuff.castShadow = true; cuff.customDepthMaterial = surfer.hard; calf.b.add(cuff);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(), w = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), x = new THREE.Vector3(), was = new THREE.Vector3(); let ready = false, len = 1.2, T = 0;
  function ends() { a.copy(foot.P).multiplyScalar(0.01).applyMatrix4(surfer.root.matrixWorld); surfer.boardG.updateWorldMatrix(true, false); surfer.board.geometry.boundingBox || surfer.board.geometry.computeBoundingBox(); b.set(surfer.board.geometry.boundingBox.min.x + 0.09, 0.075, 0).applyMatrix4(surfer.boardG.matrixWorld); up.set(0, 1, 0).transformDirection(surfer.boardG.matrixWorld); }
  function step(dt, fw, V, limp) {
    ends(); if (!ready || was.distanceTo(b) > 3) { for (let i = 0; i < N; i++) { P[i].lerpVectors(a, b, i / (N - 1)); O[i].copy(P[i]); } ready = true; } was.copy(b);
    len += ((limp ? LEN : 1.2) - len) * Math.min(1, dt * 6); T += dt; const seg = Math.max(len, a.distanceTo(b) * 1.01) / (N - 1), n = Math.max(1, Math.ceil(dt / 0.009)), e = dt / n; w.copy(fw).multiplyScalar(limp ? 0 : -Math.min(V, 9) * 0.36);
    for (let s = 0; s < n && dt > 0; s++) {
      for (let i = 1; i < N - 1; i++) { d.subVectors(P[i], O[i]).divideScalar(e); t.copy(w); if (!limp) { t.x += Math.sin(T * 11 + i * 1.1) * 0.7; t.y += Math.sin(T * 8.3 + i * 0.9) * 0.9; t.z += Math.sin(T * 9.7 + i * 1.3) * 1.3; } d.addScaledVector(t.sub(d), Math.min(1, e * 7)); d.y -= 9.8 * e * 0.7; const m = d.length(); if (m > 24) d.multiplyScalar(24 / m); O[i].copy(P[i]); P[i].addScaledVector(d, e); }
      for (let k = 0; k < 9; k++) {
        P[0].copy(a); P[N - 1].copy(b);
        for (let i = 0; i < N - 1; i++) { d.subVectors(P[i + 1], P[i]); const L = d.length() || 1e-6, q = (L - seg) / L; if (q > 0 || L < seg * 0.5) { const wa = i === 0 ? 0 : i === N - 2 ? 1 : 0.5, wb = 1 - wa; P[i].addScaledVector(d, q * wa); P[i + 1].addScaledVector(d, -q * wb); } }
        for (let i = 0; i < N - 4; i++) { d.subVectors(P[i + 4], P[i]); const L = d.length() || 1e-6, m = seg * 2.3; if (L < m) { const q = (m - L) / L * 0.35; if (i) P[i].addScaledVector(d, -q); if (i + 4 < N - 1) P[i + 4].addScaledVector(d, q); } } // 줄은 뾰족하게 접히지 않고 둥글게 휜다
        if (!limp) for (let i = 1; i < N - 1; i++) { const h = d.subVectors(P[i], b).dot(up); if (h < -0.03) P[i].addScaledVector(up, -0.03 - h); } // 데크와 물 위에 얹힌다
      }
    }
    P[0].copy(a); P[N - 1].copy(b); draw();
  }
  function draw() {
    const R = 0.0065; u.set(0.3, 1, 0.2);
    for (let i = 0; i < N; i++) { t.subVectors(P[Math.min(i + 1, N - 1)], P[Math.max(i - 1, 0)]).normalize(); x.crossVectors(t, u); if (x.lengthSq() < 1e-5) x.set(1, 0, 0); x.normalize(); u.crossVectors(x, t).normalize(); for (let j = 0; j < SIDES; j++) { const c = Math.cos(j / SIDES * 6.2832), s = Math.sin(j / SIDES * 6.2832), k = (i * SIDES + j) * 3; for (const [q, m] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const v = x[m] * c + u[m] * s; nor[k + q] = v; pos[k + q] = P[i][m] + v * R; } } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  return { mesh, step, P };
}
