/* 직접 그린 예시 대지 그림. 눈높이 1.6m, 지평선 36%, 초점거리 f 인 1점 투시로 그려서 3D 카메라와 맞는다 */
export const DEMO_CAM = { lens: 24, eye: 1.6, horizon: 36, dist: 48, shift: 0, yaw: 0 };
export function paintSite(W = 1920, H = 1080) {
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); let s = 99; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const f = (DEMO_CAM.lens / 24) * H, hy = H * (1 - DEMO_CAM.horizon / 100) + 0, P = (X, Y, Z) => [W / 2 + (f * X) / Z, hy + (f * (1.6 - Y)) / Z];
  const poly = (pts, col) => { x.fillStyle = col; x.beginPath(); pts.forEach((p, i) => x[i ? "lineTo" : "moveTo"](...p)); x.closePath(); x.fill(); };
  let g = x.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, "#6f9dc6"); g.addColorStop(0.6, "#b5cfe0"); g.addColorStop(1, "#e9e6da"); x.fillStyle = g; x.fillRect(0, 0, W, hy + 2);
  for (let k = 0; k < 15; k++) { const cx = R() * W, cy = R() * hy * 0.62, w = 130 + R() * 260; for (let j = 0; j < 44; j++) { const a = cx + (R() - 0.5) * w, b = cy + (R() - 0.5) * w * 0.16, r = 14 + R() * w * 0.13, q = x.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, "rgba(255,253,248,.17)"); q.addColorStop(1, "rgba(255,253,248,0)"); x.fillStyle = q; x.fillRect(a - r, b - r, r * 2, r * 2); } }
  for (const [amp, base, col] of [[46, 74, "#9fb4bd"], [34, 44, "#829c93"], [20, 22, "#6b8671"]]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, hy + 4); for (let i = 0; i <= W; i += 6) x.lineTo(i, hy - base - amp * (Math.sin(i * 0.0041 + amp) * 0.6 + Math.sin(i * 0.011 + amp * 2) * 0.3) - R() * 2); x.lineTo(W, hy + 4); x.fill(); }
  g = x.createLinearGradient(0, hy, 0, H); g.addColorStop(0, "#93a06a"); g.addColorStop(1, "#6d7f45"); x.fillStyle = g; x.fillRect(0, hy, W, H - hy);
  // 멀리 있는 집들
  for (let k = 0; k < 16; k++) { const X = -120 + k * 16 + R() * 6, Z = 120 + R() * 30, w = 8 + R() * 6, h = 4 + R() * 6, [a, b] = P(X, h, Z), [a2, b2] = P(X + w, 0, Z); x.fillStyle = ["#d8cfc0", "#c9b9a6", "#e4ded2", "#b9a592"][k % 4]; x.fillRect(a, b, a2 - a, b2 - b); poly([[a - 3, b], [(a + a2) / 2, b - (a2 - a) * 0.25], [a2 + 3, b]], "#7d5a4b"); }
  const tuft = (X, Z, r, n, cols) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, q = Math.sqrt(R()), [px, py] = P(X + Math.cos(a) * r * q, r * 0.95 + 1.7 + Math.sin(a) * r * q * 0.95, Z), k = (f / Z) * (0.1 + R() * 0.2) * (r / 2); x.fillStyle = cols[Math.floor(R() * cols.length * (Math.sin(a) > 0.1 ? 1 : 0.6))]; x.beginPath(); x.ellipse(px, py, k, k * 0.8, 0, 0, 6.28); x.fill(); } };
  const tree = (X, Z, r) => { const [a, b] = P(X, r + 1.4, Z), [, b2] = P(X, 0, Z), w = (f / Z) * 0.17; poly([[a - w * 0.7, b], [a + w * 0.7, b], [a + w, b2], [a - w, b2]], "#5b4636"); const [sx, sy] = P(X + 1.5, 0, Z); x.fillStyle = "rgba(30,40,25,.28)"; x.beginPath(); x.ellipse(sx, sy, (f / Z) * r * 1.2, (f / Z) * 0.35, 0, 0, 6.28); x.fill(); tuft(X, Z, r, 520, ["#3f5a30", "#4c6b37", "#5d7f40", "#7a9a4e", "#93ad5d"]); };
  for (let k = 0; k < 22; k++) { const X = -66 + k * 6.4 + R() * 3; tree(X, 82 + R() * 10, 2.6 + R() * 1.4); }
  // 잔디 결, 대지 경계 흙바닥
  poly([P(-23, 0, 32), P(23, 0, 32), P(23, 0, 64), P(-23, 0, 64)], "#a59a78");
  for (let k = 0; k < 15000; k++) { const Z = 20 + (R() ** 2) * 84, X = (R() - 0.5) * Z * 2, [a, b] = P(X, 0, Z), h = (f / Z) * (0.06 + R() * 0.16), lot = Math.abs(X) < 23 && Z > 32 && Z < 64; x.strokeStyle = lot ? (R() < 0.35 ? "rgba(118,128,78,.7)" : "rgba(140,126,96,.5)") : ["rgba(92,112,58,.7)", "rgba(134,150,84,.6)", "rgba(74,94,48,.6)"][k % 3]; x.lineWidth = Math.max(0.6, h * 0.1); x.beginPath(); x.moveTo(a, b); x.lineTo(a + (R() - 0.5) * h * 0.6, b - h); x.stroke(); }
  // 인도와 차도
  poly([P(-90, 0, 17), P(90, 0, 17), P(90, 0, 21), P(-90, 0, 21)], "#bcb6aa"); for (let X = -40; X < 40; X += 1.2) { x.strokeStyle = "rgba(90,84,74,.35)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(...P(X, 0, 17)); x.lineTo(...P(X, 0, 21)); x.stroke(); }
  poly([P(-90, 0.14, 17), P(90, 0.14, 17), P(90, 0, 17), P(-90, 0, 17)], "#9a958b");
  g = x.createLinearGradient(0, P(0, 0, 17)[1], 0, H); g.addColorStop(0, "#696b6c"); g.addColorStop(1, "#4d4f51"); poly([P(-90, 0, 17), P(90, 0, 17), [W, H], [0, H]], g);
  for (let X = -14; X < 14; X += 5) poly([P(X, 0, 10.2), P(X + 3, 0, 10.2), P(X + 3, 0, 9.8), P(X, 0, 9.8)], "#dcd8c9");
  // 옆 건물 두 채 (대지 양옆)
  const house = (X0, X1, Z0, Z1, h, wall, side, inner) => { const sx = inner; poly([P(sx, 0, Z0), P(sx, h, Z0), P(sx, h, Z1), P(sx, 0, Z1)], side); poly([P(X0, 0, Z0), P(X0, h, Z0), P(X1, h, Z0), P(X1, 0, Z0)], wall); const n = 4, fl = Math.floor(h / 3); for (let j = 0; j < fl; j++) for (let k = 0; k < n; k++) { const a = X0 + ((X1 - X0) * (k + 0.24)) / n, b = X0 + ((X1 - X0) * (k + 0.76)) / n, y = 0.9 + j * 3; poly([P(a, y, Z0), P(a, y + 1.5, Z0), P(b, y + 1.5, Z0), P(b, y, Z0)], "#4d6170"); poly([P(a, y + 0.6, Z0), P(a, y + 1.5, Z0), P(b, y + 1.5, Z0)], "rgba(196,216,226,.35)"); poly([P(a - 0.1, y - 0.14, Z0), P(a - 0.1, y, Z0), P(b + 0.1, y, Z0), P(b + 0.1, y - 0.14, Z0)], "#e8e2d6"); } poly([P(X0 - 0.2, h, Z0), P(X0 - 0.2, h + 0.4, Z0), P(X1 + 0.2, h + 0.4, Z0), P(X1 + 0.2, h, Z0)], "#8b8378"); };
  house(-46, -28, 37, 56, 9.4, "#cbb79c", "#9f8d75", -28); house(28, 46, 38, 58, 6.6, "#b98268", "#8c5f4b", 28);
  tree(-26, 31, 2.9); tree(25.5, 30, 2.6); tree(14.6, 20, 1.9);
  // 가로등
  const [lx, ly] = P(-11, 0, 19), [, ly2] = P(-11, 6, 19), [lx3] = P(-9.6, 6, 19); x.strokeStyle = "#3f4649"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx, ly2); x.lineTo(lx3, ly2 - 6); x.stroke(); x.fillStyle = "#e9e3cf"; x.fillRect(lx3 - 12, ly2 - 4, 44, 10);
  // 필름 입자
  const n = x.getImageData(0, 0, W, H), d = n.data; for (let i = 0; i < d.length; i += 4) { const v = (R() - 0.5) * 13; d[i] += v; d[i + 1] += v; d[i + 2] += v * 0.9; } x.putImageData(n, 0, 0);
  return c;
}
