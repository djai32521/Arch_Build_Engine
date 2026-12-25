/* 매싱 데이터 모델: 블록, 면적 계산, 태양 위치, 예시 계획안 */
export const SHAPES = ["box", "ell", "round"], FACADES = ["curtain", "grid", "brick", "louver", "concrete"], ROOFS = ["flat", "green", "gable", "shed"];
export const TONES = ["#e9e4da", "#c9c2b5", "#a9a9a6", "#b5694a", "#8d4f3c", "#a97b50", "#5a4636", "#3b4146", "#d8b98f", "#7d8b80"];
const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
let uid = 1;
export function cleanBlock(b, site) {
  const pick = (v, list) => (list.includes(v) ? v : list[0]);
  const o = { id: uid++, name: String(b.name || "").slice(0, 24), shape: pick(b.shape, SHAPES), x: num(b.x, -60, 60, 0), z: num(b.z, -60, 60, 0), w: num(b.w, 3, 60, 12), d: num(b.d, 3, 60, 10), base: num(b.base, 0, 90, 0), floors: Math.round(num(b.floors, 1, 30, 3)), fh: num(b.fh, 2.6, 7, 3.4), rot: num(b.rot, -180, 180, 0), facade: pick(b.facade, FACADES), roof: pick(b.roof, ROOFS), tone: /^#[0-9a-f]{6}$/i.test(b.tone) ? b.tone : TONES[0] };
  if (o.shape !== "box" && (o.roof === "gable" || o.roof === "shed")) o.roof = "flat";
  if (site) { o.x = num(o.x, -site.w / 2 + 1, site.w / 2 - 1, 0); o.z = num(o.z, -site.d / 2 + 1, site.d / 2 - 1, 0); }
  return o;
}
/* 평면 다각형(블록 중심 기준, 반시계) — 모든 입면은 이 변을 따라 만들어진다 */
export function polygon(b) {
  const w = b.w / 2, d = b.d / 2;
  if (b.shape === "ell") return [[-w, d], [w, d], [w, -d], [w * 0.1, -d], [w * 0.1, d * 0.05], [-w, d * 0.05]];
  if (b.shape === "round") return Array.from({ length: 28 }, (_, i) => { const a = Math.PI / 2 - (i / 28) * Math.PI * 2 + Math.PI / 28; return [Math.cos(a) * w, Math.sin(a) * d]; });
  return [[-w, d], [w, d], [w, -d], [-w, -d]];
}
export const toWorld = (b, [x, z]) => { const a = (b.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [b.x + x * c + z * s, b.z - x * s + z * c]; };
export const area = (p) => Math.abs(p.reduce((s, [x, z], i) => { const [X, Z] = p[(i + 1) % p.length]; return s + x * Z - X * z; }, 0)) / 2;
export const topOf = (b) => b.base + b.floors * b.fh + (b.roof === "gable" ? b.d * 0.36 : b.roof === "shed" ? b.d * 0.2 : 0.6);
const inside = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
export function stats(blocks, site) {
  const ps = blocks.map((b) => polygon(b).map((q) => toWorld(b, q))), step = 0.5; let foot = 0, out = 0;
  for (let x = -70; x < 70; x += step) for (let z = -70; z < 70; z += step) if (ps.some((p) => inside(p, x + step / 2, z + step / 2))) { foot++; if (Math.abs(x + step / 2) > site.w / 2 || Math.abs(z + step / 2) > site.d / 2) out++; } // 겹친 부분은 한 번만
  foot *= step * step; const S = site.w * site.d, gfa = blocks.reduce((s, b) => s + area(polygon(b)) * b.floors, 0);
  return { site: S, foot, gfa, bcr: (foot / S) * 100, far: (gfa / S) * 100, height: Math.max(0, ...blocks.map(topOf)), outside: out * step * step };
}
/* 태양 위치 근사(태양시). 북 = -z, 동 = +x */
export function sun(lat, month, hour) {
  const R = Math.PI / 180, N = 30.4 * (month - 1) + 21, dec = -23.44 * Math.cos(((N + 10) / 365) * 2 * Math.PI) * R, H = (hour - 12) * 15 * R, p = lat * R;
  const sa = Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H), alt = Math.asin(sa);
  const e = -Math.cos(dec) * Math.sin(H), n = Math.cos(p) * Math.sin(dec) - Math.sin(p) * Math.cos(dec) * Math.cos(H);
  return { alt: alt / R, az: (Math.atan2(e, n) / R + 360) % 360, dir: [e, sa, -n] };
}
const B = (name, shape, x, z, w, d, base, floors, fh, rot, facade, roof, tone) => ({ name, shape, x, z, w, d, base, floors, fh, rot, facade, roof, tone });
/* 시작용 매싱 + 데모의 'AI 설계' 예시(사전 준비) — 같은 형식 */
export const PLANS = {
  library: { site: { w: 44, d: 32, bcr: 60, far: 200 }, month: 4, hour: 15, blocks: [B("열람동", "box", -5, -3, 26, 15, 0, 2, 4.4, 0, "louver", "green", "#a97b50"), B("서고", "box", 11.5, -5, 11, 17, 0, 4, 3.6, 0, "concrete", "flat", "#c9c2b5"), B("이야기방", "round", -13, 8, 10, 10, 0, 1, 4.6, 0, "curtain", "green", "#e9e4da")] },
  house: { site: { w: 26, d: 22, bcr: 50, far: 150 }, month: 10, hour: 16, blocks: [B("거실채", "box", -4, 1.5, 11, 7.5, 0, 1, 3.4, 0, "curtain", "green", "#3b4146"), B("침실채", "box", 3.6, -2.5, 7, 13, 0, 2, 3, 0, "brick", "gable", "#b5694a"), B("작업실", "box", -5.5, -6, 7, 5.5, 0, 1, 3.8, 0, "louver", "shed", "#5a4636")] },
  office: { site: { w: 46, d: 34, bcr: 60, far: 800 }, month: 6, hour: 10, blocks: [B("저층부", "box", 0, 0, 34, 22, 0, 2, 4.8, 0, "grid", "green", "#e9e4da"), B("중층부", "box", 4, -2, 22, 16, 9.6, 6, 3.8, 0, "grid", "green", "#e9e4da"), B("고층부", "box", 7, -3, 15, 13, 32.4, 6, 3.8, 0, "curtain", "flat", "#3b4146")] },
  village: { site: { w: 48, d: 34, bcr: 60, far: 150 }, month: 9, hour: 9, blocks: [B("공방", "box", -14, 5, 10, 8, 0, 2, 3.2, 8, "brick", "gable", "#8d4f3c"), B("카페", "box", -2, 7, 9, 7, 0, 1, 3.6, -6, "curtain", "shed", "#3b4146"), B("전시실", "ell", 11, 1, 16, 14, 0, 2, 3.8, 0, "concrete", "green", "#e9e4da"), B("게스트하우스", "box", -9, -8, 14, 7, 0, 3, 3, 0, "louver", "gable", "#a97b50")] },
};
