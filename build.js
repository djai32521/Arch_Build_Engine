/* 블록 → 입면 디테일까지 있는 메시. 모든 상세는 평면 다각형의 변을 따라 상자를 놓아 만든다 */
import * as THREE from "three";
import { polygon, topOf } from "./model.js";

let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const cnv = (w, h, fn) => { const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const speck = (c, w, h, n, a) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? "0,0,0" : "255,255,255"},${rnd() * a})`; const s = 1 + rnd() * 3; c.fillRect(rnd() * w, rnd() * h, s, s); } };
const T = {
  brick: cnv(256, 256, (c) => { c.fillStyle = "#cfc6ba"; c.fillRect(0, 0, 256, 256); for (let r = 0; r < 16; r++) for (let k = -1; k < 5; k++) { const v = 205 + rnd() * 50; c.fillStyle = `rgb(${v},${v - 6},${v - 10})`; c.fillRect(k * 64 + (r % 2) * 32 + 1.5, r * 16 + 1.5, 61, 13); } speck(c, 256, 256, 900, 0.1); }), // 1타일 = 1m
  conc: cnv(256, 256, (c) => { c.fillStyle = "#f0efec"; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(0,0,0,${0.02 + rnd() * 0.05})`; c.fillRect(i * 32, 0, 32, 256); c.fillStyle = "rgba(0,0,0,.13)"; c.fillRect(i * 32, 0, 1, 256); } speck(c, 256, 256, 1400, 0.07); }),
  lit: cnv(256, 256, (c) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) { const v = rnd() < 0.62 ? 90 + rnd() * 165 : 14; c.fillStyle = `rgb(${v},${v * 0.76},${v * 0.46})`; c.fillRect(x * 16, y * 16, 16, 16); } }),
  grass: cnv(512, 512, (c) => { c.fillStyle = "#6f8450"; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { c.fillStyle = `hsla(${72 + rnd() * 28},${24 + rnd() * 18}%,${28 + rnd() * 20}%,.5)`; c.fillRect(rnd() * 512, rnd() * 512, 2, 4); } }),
  pave: cnv(256, 256, (c) => { c.fillStyle = "#b9b4aa"; c.fillRect(0, 0, 256, 256); for (let x = 0; x < 4; x++) for (let y = 0; y < 8; y++) { const v = 188 + rnd() * 26; c.fillStyle = `rgb(${v},${v - 4},${v - 11})`; c.fillRect(x * 64 + (y % 2) * 32 - (x === 3 && y % 2 ? 0 : 0) + 1, y * 32 + 1, 62, 30); } speck(c, 256, 256, 900, 0.08); }),
  road: cnv(256, 256, (c) => { c.fillStyle = "#5b5d5f"; c.fillRect(0, 0, 256, 256); speck(c, 256, 256, 6000, 0.12); }),
};
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
const cache = new Map();
export const glassMat = std({ color: "#7f97a0", metalness: 0.72, roughness: 0.07, emissive: "#ffffff", emissiveMap: T.lit, emissiveIntensity: 0, envMapIntensity: 1.25 });
export const MATS = { glass: glassMat, dark: std({ color: "#2e3336", metalness: 0.5, roughness: 0.45 }), grass: std({ color: "#ffffff", map: T.grass, roughness: 1 }), leaf: std({ color: "#5f7d42", roughness: 1, flatShading: true }), leaf2: std({ color: "#7c9450", roughness: 1, flatShading: true }), trunk: std({ color: "#6a523d" }), roof: std({ color: "#474c50", metalness: 0.35, roughness: 0.5 }), pave: std({ map: T.pave }), road: std({ map: T.road, roughness: 0.95 }), line: std({ color: "#e8e6df" }), ctx: std({ color: "#dedbd4", roughness: 0.95 }), skin: std({ color: "#d9b28f" }), c1: std({ color: "#b5472f" }), c2: std({ color: "#2f4f66" }), c3: std({ color: "#d9b24c" }) };
const toned = (kind, tone) => { const k = kind + tone; if (!cache.has(k)) cache.set(k, std({ color: tone, map: kind === "brick" ? T.brick : kind === "conc" ? T.conc : null, roughness: kind === "wood" ? 0.65 : 0.9 })); return cache.get(k); };
const CLAY = std({ color: "#f1efe9", roughness: 1 }), CLAYG = std({ color: "#c4cace", roughness: 0.35, metalness: 0.1 }), CLAYV = std({ color: "#dfe2d6", roughness: 1, flatShading: true });
export function styleMesh(m, clay) { m.userData.mat ??= m.material; const k = m.userData.mat; m.material = !clay ? k : k === glassMat ? CLAYG : k === MATS.leaf || k === MATS.leaf2 || k === MATS.grass ? CLAYV : CLAY; }

/* 정점 누적기 */
class Geo {
  p = []; n = []; u = []; i = [];
  quad(a, b, c, d, nn, uv) { const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) this.n.push(...nn); this.u.push(...uv); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  tri(a, b, c, nn, uv) { const k = this.p.length / 3; this.p.push(...a, ...b, ...c); for (let q = 0; q < 3; q++) this.n.push(...nn); this.u.push(...uv); this.i.push(k, k + 1, k + 2); }
  box(cx, cy, cz, sx, sy, sz, ang = 0) { // sx = 변 방향, sz = 바깥 방향
    const c = Math.cos(ang), s = Math.sin(ang), P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c], N = (x, z) => [x * c + z * s, 0, -x * s + z * c], X = sx / 2, Y = sy / 2, Z = sz / 2;
    this.quad(P(-X, -Y, Z), P(X, -Y, Z), P(X, Y, Z), P(-X, Y, Z), N(0, 1), [0, 0, sx, 0, sx, sy, 0, sy]); this.quad(P(X, -Y, -Z), P(-X, -Y, -Z), P(-X, Y, -Z), P(X, Y, -Z), N(0, -1), [0, 0, sx, 0, sx, sy, 0, sy]);
    this.quad(P(X, -Y, Z), P(X, -Y, -Z), P(X, Y, -Z), P(X, Y, Z), N(1, 0), [0, 0, sz, 0, sz, sy, 0, sy]); this.quad(P(-X, -Y, -Z), P(-X, -Y, Z), P(-X, Y, Z), P(-X, Y, -Z), N(-1, 0), [0, 0, sz, 0, sz, sy, 0, sy]);
    this.quad(P(-X, Y, Z), P(X, Y, Z), P(X, Y, -Z), P(-X, Y, -Z), [0, 1, 0], [0, 0, sx, 0, sx, sz, 0, sz]); this.quad(P(-X, -Y, -Z), P(X, -Y, -Z), P(X, -Y, Z), P(-X, -Y, Z), [0, -1, 0], [0, 0, sx, 0, sx, sz, 0, sz]);
  }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
}
export function buildBlock(b) {
  const g = new THREE.Group(); g.position.set(b.x, b.base, b.z); g.rotation.y = (b.rot * Math.PI) / 180; g.userData.id = b.id;
  const parts = new Map(), G = (m) => { if (!parts.has(m)) parts.set(m, new Geo()); return parts.get(m); };
  const poly = polygon(b), H = b.floors * b.fh, f = b.facade, solidF = f === "brick" || f === "concrete", skin = f === "brick" ? toned("brick", b.tone) : toned("conc", b.tone), trim = toned("plain", b.tone), wood = toned("wood", b.tone);
  const core = solidF ? skin : MATS.glass, round = b.shape === "round";
  // 변 정보: 시작점, 방향각, 길이, 바깥 법선
  const edges = poly.map((p, i) => { const q = poly[(i + 1) % poly.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), ang = Math.atan2(-dz, dx); return { p, q, L, ang, t: [dx / L, dz / L], n: [-dz / L, dx / L] }; });
  let run = 0;
  for (const e of edges) { const u = (v, y) => (solidF ? [v, y] : [v / 28, y / b.fh / 16]); G(core).quad([e.p[0], 0, e.p[1]], [e.q[0], 0, e.q[1]], [e.q[0], H, e.q[1]], [e.p[0], H, e.p[1]], [e.n[0], 0, e.n[1]], [...u(run, 0), ...u(run + e.L, 0), ...u(run + e.L, H), ...u(run, H)]); run += e.L; }
  const on = (e, s, off, y, m, sx, sy, sz) => G(m).box(e.p[0] + e.t[0] * s + e.n[0] * off, y, e.p[1] + e.t[1] * s + e.n[1] * off, sx, sy, sz, e.ang); // 변 위 s 지점에 상자
  const floorBand = (m, h, dep) => { for (const e of edges) for (let k = 0; k <= b.floors; k++) on(e, e.L / 2, dep / 2 - 0.02, k === 0 ? h / 2 : k * b.fh - h / 2, m, e.L + dep * (round ? 0.6 : 2) - 0.04, h, dep); };
  const each = (e, bay, fn) => { const n = Math.max(1, Math.round(e.L / bay)), w = e.L / n; for (let k = 0; k <= n; k++) fn(k * w, k, n, w); };
  if (f === "curtain") { floorBand(MATS.dark, 0.32, 0.12); for (const e of edges) each(e, round ? 9 : 1.5, (s) => on(e, s, 0.08, H / 2, MATS.dark, 0.06, H, 0.16)); }
  if (f === "grid") { floorBand(trim, 0.55, 0.55); for (const e of edges) each(e, round ? 9 : 3.4, (s, k, n) => on(e, s, 0.26, H / 2, trim, 0.46, H, 0.56)); for (const e of edges) each(e, 1.7, (s) => on(e, s, 0.03, H / 2, MATS.dark, 0.05, H, 0.08)); }
  if (f === "louver") { floorBand(MATS.dark, 0.26, 0.42); for (const e of edges) each(e, 0.42, (s) => on(e, s, 0.22, H / 2, wood, 0.07, H - 0.3, 0.26)); }
  if (f === "brick") for (const e of edges) if (e.L > 2) for (let k = 0; k < b.floors; k++) each(e, 2.6, (s, i, n, w) => { if (i === n) return; const c = s + w / 2, y = k * b.fh + b.fh * 0.54, ww = Math.min(1.35, w * 0.6), hh = b.fh * 0.56; on(e, c, 0.015, y, MATS.glass, ww, hh, 0.05); for (const d of [-1, 1]) on(e, c + (d * ww) / 2, 0.05, y, MATS.dark, 0.07, hh, 0.13); on(e, c, 0.05, y, MATS.dark, 0.05, hh, 0.09); on(e, c, 0.06, y + hh / 2 + 0.1, trim, ww + 0.36, 0.2, 0.16); on(e, c, 0.1, y - hh / 2 - 0.05, trim, ww + 0.3, 0.1, 0.24); });
  if (f === "concrete") for (const e of edges) if (e.L > 2 || round) for (let k = 0; k < b.floors; k++) { const y = k * b.fh + b.fh * 0.56, hh = b.fh * 0.42, L = round ? e.L : e.L - 1.6; on(e, e.L / 2, 0.015, y, MATS.glass, L, hh, 0.05); on(e, e.L / 2, 0.16, y + hh / 2 + 0.06, skin, L + 0.1, 0.12, 0.36); if (!round) each({ ...e, L }, 1.8, (s) => on(e, s + 0.8, 0.05, y, MATS.dark, 0.05, hh, 0.1)); }
  // 지붕
  const cap = (y, m, k = 1) => { const c = [0, 0]; poly.forEach((p) => { c[0] += p[0] / poly.length; c[1] += p[1] / poly.length; }); const sh = THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(...p)), []); for (const t of sh) { const v = t.map((i) => [poly[i][0] * k, y, poly[i][1] * k]); const up = (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) < 0 ? v : [v[0], v[2], v[1]]; G(m).tri(...up, [0, 1, 0], up.flatMap((q) => [q[0] / 6, q[2] / 6])); } };
  const under = () => { const G0 = G(trim), sh = THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(...p)), []); for (const t of sh) { const v = t.map((i) => [poly[i][0], 0, poly[i][1]]); const dn = (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) > 0 ? v : [v[0], v[2], v[1]]; G0.tri(...dn, [0, -1, 0], [0, 0, 1, 0, 1, 1]); } };
  if (b.base > 0) under();
  if (b.roof === "gable" || b.roof === "shed") {
    const W = b.w / 2 + 0.35, D = b.d / 2 + 0.45, up = b.roof === "gable" ? b.d * 0.36 : b.d * 0.2, m = G(MATS.roof), wall = G(solidF ? skin : f === "louver" ? wood : trim), w = b.w / 2, d = b.d / 2, th = 0.16;
    cap(H, MATS.roof);
    const slope = (z0, y0, z1, y1) => { const L = Math.hypot(z1 - z0, y1 - y0), ny = Math.abs(z1 - z0) / L, nz = (Math.sign(z0 - z1) * (y1 - y0)) / L; const P = [[-W, y0, z0], [W, y0, z0], [W, y1, z1], [-W, y1, z1]], o = P.map(([x, y, z]) => [x, y + th, z]); if (z0 > z1) { m.quad(...o, [0, ny, nz], [0, 0, 1, 0, 1, 1, 0, 1]); m.quad(P[3], P[2], P[1], P[0], [0, -ny, -nz], [0, 0, 1, 0, 1, 1, 0, 1]); } else { m.quad(o[1], o[0], o[3], o[2], [0, ny, nz], [0, 0, 1, 0, 1, 1, 0, 1]); m.quad(P[0], P[1], P[2], P[3], [0, -ny, -nz], [0, 0, 1, 0, 1, 1, 0, 1]); }
      for (const x of [-W, W]) { const q = [[x, y0, z0], [x, y1, z1], [x, y1 + th, z1], [x, y0 + th, z0]], s = Math.sign(x) * (z0 > z1 ? 1 : -1); m.quad(...(s > 0 ? q : q.reverse()), [Math.sign(x), 0, 0], [0, 0, 1, 0, 1, 1, 0, 1]); }
      m.box(0, y0 + th / 2, z0, W * 2, th, 0.06); m.box(0, y1 + th / 2, z1, W * 2, th, 0.06); };
    const eave = (up * 0.45) / d;
    if (b.roof === "gable") { slope(D, H - eave, 0, H + up); slope(-D, H - eave, 0, H + up); for (const s of [-1, 1]) { const v = [[s * w, H, s * d], [s * w, H, -s * d], [s * w, H + up, 0]]; wall.tri(...v, [s, 0, 0], [0, 0, b.d, 0, b.d / 2, up]); } }
    else { const e2 = (up * 0.45) / (2 * d); slope(D, H - e2, -D, H + up + e2); for (const s of [-1, 1]) { const v = [[s * w, H, s * d], [s * w, H, -s * d], [s * w, H + up, -d]]; const ok = s > 0 ? v : [[-w, H, -d], [-w, H, d], [-w, H + up, -d]]; wall.tri(...ok, [s, 0, 0], [0, 0, b.d, 0, b.d, up]); } wall.quad([w, H, -d], [-w, H, -d], [-w, H + up, -d], [w, H + up, -d], [0, 0, -1], [0, 0, b.w, 0, b.w, up, 0, up]); }
  } else {
    cap(H + 0.12, b.roof === "green" ? MATS.grass : trim); const pm = f === "curtain" || f === "louver" ? MATS.dark : solidF ? skin : trim;
    for (const e of edges) on(e, e.L / 2, round ? 0 : -0.02, H + 0.25, pm, e.L + (round ? 0.12 : 0.2), 0.7, 0.24);
    seed = 97 + b.id * 131; const spot = () => { const p = poly[Math.floor(rnd() * poly.length)], k = rnd() * 0.7; return b.shape === "ell" ? [b.w * (0.12 + rnd() * 0.3), b.d * (rnd() * 0.7 - 0.38)] : [p[0] * k, p[1] * k]; };
    if (b.roof === "green") for (let k = 0; k < Math.min(26, area2(b) / 7); k++) { const [x, z] = spot(), r = 0.3 + rnd() * 0.6; blob(G(rnd() < 0.5 ? MATS.leaf : MATS.leaf2), x, H + 0.1 + r * 0.6, z, r); }
    else if (b.w > 8 && b.d > 7) { const o = b.shape === "ell" ? [b.w * 0.28, 0] : [b.w * 0.12, -b.d * 0.1]; G(MATS.ctx).box(o[0], H + 0.95, o[1], b.w * 0.2, 1.7, b.d * 0.22); G(MATS.dark).box(o[0] - b.w * 0.18, H + 0.6, o[1] + b.d * 0.12, 1.6, 1, 1.2); }
  }
  // 1층 출입구: 가장 앞(+z)을 보는 변
  if (b.base < 0.1) { const e = edges.reduce((a, c) => (c.n[1] * 10 + c.L > a.n[1] * 10 + a.L ? c : a)), s = e.L * (round ? 0.5 : 0.36), dw = Math.min(2.2, e.L * 0.6); if (e.L > 3.5) { on(e, s, 0.32, 1.25, MATS.dark, dw + 0.3, 2.5, 0.6); on(e, s, 0.63, 1.2, MATS.glass, dw, 2.3, 0.04); on(e, s, 0.66, 1.2, MATS.dark, 0.06, 2.3, 0.05); on(e, s, 1.0, 2.62, MATS.dark, dw + 1.5, 0.14, 2); } }
  for (const [m, geo] of parts) { if (!geo.i.length) continue; const me = geo.mesh(m); me.userData.id = b.id; g.add(me); }
  return g;
}
const area2 = (b) => b.w * b.d * (b.shape === "ell" ? 0.75 : b.shape === "round" ? 0.78 : 1);
const ico = new THREE.IcosahedronGeometry(1, 1), IP = ico.attributes.position;
function blob(G, x, y, z, r) { for (let i = 0; i < IP.count; i += 3) { const v = [0, 1, 2].map((k) => { const X = IP.getX(i + k), Y = IP.getY(i + k), Z = IP.getZ(i + k), j = 1 + 0.16 * Math.sin(X * 7 + x) * Math.cos(Z * 6 + z + Y * 5); return [x + X * r * j, y + Y * r * j * 0.9, z + Z * r * j]; }); const n = new THREE.Vector3().subVectors(new THREE.Vector3(...v[1]), new THREE.Vector3(...v[0])).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...v[2]), new THREE.Vector3(...v[0]))).normalize(); G.tri(...v, n.toArray(), [0, 0, 1, 0, 1, 1]); } }

/* 대지·도로·이웃·나무·사람 */
export function buildContext(site) {
  const g = new THREE.Group(), parts = new Map(), G = (m) => { if (!parts.has(m)) parts.set(m, new Geo()); return parts.get(m); }; seed = 4242;
  const flat = (m, x, z, w, d, y, t) => G(m).quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], [0, 1, 0], [0, 0, w / t, 0, w / t, d / t, 0, d / t]);
  const W = site.w / 2, D = site.d / 2;
  flat(MATS.grass, 0, 0, 1300, 1300, -0.06, 9); flat(MATS.pave, 0, 0, site.w, site.d, 0, 2.4); flat(MATS.road, 0, D + 9, 1300, 9, -0.03, 6); flat(MATS.pave, 0, D + 2.6, 1300, 3.6, 0.02, 2.4); flat(MATS.pave, 0, D + 15.2, 1300, 3.2, 0.02, 2.4);
  for (let x = -120; x < 120; x += 6) flat(MATS.line, x, D + 9, 3, 0.16, -0.01, 1); for (let k = 0; k < 9; k++) flat(MATS.line, W * 0.55 + k * 1, D + 9, 0.55, 7, -0.005, 1);
  flat(MATS.grass, -W + 2.2, -D * 0.1, 3.6, site.d * 0.8, 0.03, 9); flat(MATS.grass, W * 0.1, -D + 1.6, site.w * 0.8, 2.6, 0.03, 9);
  const nb = new THREE.Group(), N = new Geo(); // 이웃 건물(흰 덩어리)
  for (const [x, z, w, d, h] of [[-W - 16, -2, 18, 20, 10], [-W - 38, -6, 18, 24, 16], [W + 16, -4, 17, 18, 13], [W + 38, 0, 20, 20, 9], [-22, -D - 20, 20, 16, 14], [4, -D - 22, 22, 18, 9], [30, -D - 21, 18, 16, 19], [-26, D + 28, 24, 16, 9], [28, D + 30, 26, 18, 12]]) { N.box(x, h / 2, z, w, h, d); N.box(x, h + 0.3, z, w * 0.4, 1.6, d * 0.4); for (let k = 1; k * 3.2 < h; k++) N.box(x, k * 3.2, z, w + 0.16, 0.12, d + 0.16); }
  nb.add(N.mesh(MATS.ctx)); nb.name = "nb"; g.add(nb);
  const tree = (x, z, s) => { G(MATS.trunk).box(x, s * 1.1, z, 0.24 * s, s * 2.2, 0.24 * s); const m = G(rnd() < 0.5 ? MATS.leaf : MATS.leaf2); for (const [a, b, c, r] of [[0, 3.1, 0, 1.45], [0.8, 2.7, 0.4, 1.0], [-0.8, 2.6, -0.3, 1.05], [0.1, 2.5, -0.8, 0.95], [0, 4.1, 0.1, 0.95]]) blob(m, x + a * s, b * s, z + c * s, r * s); };
  for (let x = -66; x <= 66; x += 11) { if (Math.abs(x - W * 0.55 - 4) > 6) tree(x + rnd() * 2, D + 3.6, 1.15 + rnd() * 0.3); const s = 1.1 + rnd() * 0.3; if (x < -32 || x > 6) tree(x + 5, D + 15.4, s); } // 눈높이 시점이 서는 자리는 비워 둔다
  for (let k = 0; k < 6; k++) tree(-W + 2.2, -D * 0.8 + k * site.d * 0.15, 0.85 + rnd() * 0.35);
  for (let k = 0; k < 14; k++) tree(-80 + k * 12 + rnd() * 5, -D - 6 - rnd() * 4, 1.1 + rnd() * 0.5);
  const man = (x, z, m, a) => { G(m).box(x, 1.12, z, 0.44, 0.62, 0.26, a); G(MATS.dark).box(x - 0.1 * Math.cos(a), 0.42, z + 0.1 * Math.sin(a), 0.16, 0.84, 0.2, a + 0.3); G(MATS.dark).box(x + 0.1 * Math.cos(a), 0.42, z - 0.1 * Math.sin(a), 0.16, 0.84, 0.2, a - 0.3); blob(G(MATS.skin), x, 1.6, z, 0.14); };
  man(-W * 0.2, D - 1.6, MATS.c1, 0.4); man(-W * 0.2 + 0.8, D - 1.4, MATS.c2, 0.2); man(W * 0.6, D + 2.8, MATS.c3, 1.4); man(-W * 0.8, D + 2.4, MATS.c2, 1.6); man(W * 0.2, D + 1.2, MATS.c1, -0.7);
  for (const [m, geo] of parts) { const me = geo.mesh(m); g.add(me); }
  return g;
}
