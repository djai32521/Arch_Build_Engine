/* 아키 빌드 엔진 — UI, 편집 기록, 사진 맞추기, Gemini 호출, 저장 */
import { I18N, DEMO_TEXT, DEMO_CRIT, demoPick } from "./i18n.js";
import { SHAPES, FACADES, ROOFS, TONES, PLANS, cleanBlock, stats } from "./model.js";
import { DEMO_CAM, paintSite } from "./site.js";

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], qs = new URLSearchParams(location.search), DEMO = qs.has("demo");
const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem("arch." + k); localStorage.setItem("arch." + k, v); } catch { return null; } };
const st = { lang: (qs.get("lang") || LS("lang")) === "en" ? "en" : "ko", key: LS("key") || "", model: LS("model") || "gemini-4-neon", muted: LS("muted") !== "0", hist: [], photoSrc: null };
const t = (k) => I18N[st.lang][k] ?? k, esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const toast = (m) => { const e = $("#toast"); e.textContent = m; e.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove("on"), 2800); };
let V = null, S = null;

/* ---------- 편집과 기록 ---------- */
const snap = () => JSON.stringify({ blocks: S.blocks, site: S.site, month: S.month, hour: S.hour, lat: S.lat });
const begin = () => { const s = snap(); if (st.hist.at(-1) !== s) st.hist.push(s); if (st.hist.length > 60) st.hist.shift(); };
const persist = () => { if (!DEMO) LS("project", snap()); };
function changed(ui = true) { V.sync(); showStats(); if (ui) { list(); inspect(); } persist(); }
function edit(id, o) { const b = S.blocks.find((x) => x.id === id); if (!b) return; const before = b.floors + "," + b.x + "," + b.z; Object.assign(b, o); if (before !== b.floors + "," + b.x + "," + b.z) tick(b.floors); V.sync(); showStats(); inspect(true); listInfo(); }
function select(id) { S.sel = id; V.overlay(); list(); inspect(); if (id) setTab("mass"); }
function load(p, keepHist) { if (!keepHist) begin(); const prev = S.site; const site = { w: +p.site.w, d: +p.site.d, bcr: +p.site.bcr, far: +p.site.far }; S.blocks = p.blocks.map((b) => cleanBlock(b)); S.sel = null; if (p.month) S.month = +p.month; if (p.hour) S.hour = +p.hour; if (p.lat) S.lat = +p.lat; if (JSON.stringify(prev) !== JSON.stringify(site)) V.setSite(site); V.light(); syncSun(); siteFields(); changed(); }
$("#undoBtn").onclick = () => { const h = st.hist.pop(); if (h) load(JSON.parse(h), true); };
$$("[data-add]").forEach((b) => (b.onclick = () => { begin(); const k = b.dataset.add, n = cleanBlock({ shape: k, x: (S.blocks.length % 3) * 4 - 4, z: 5, w: k === "round" ? 9 : 12, d: 9, floors: 2, fh: 3.4, facade: FACADES[S.blocks.length % 5], roof: "flat", tone: TONES[S.blocks.length % TONES.length] }); S.blocks.push(n); S.sel = n.id; tick(3); changed(); }));
const cur = () => S.blocks.find((b) => b.id === S.sel);
const NAMES = { 열람동: "Reading hall", 서고: "Stacks", 이야기방: "Story room", 거실채: "Living wing", 침실채: "Bedroom wing", 작업실: "Studio", 저층부: "Base", 중층부: "Middle", 고층부: "Tower", 공방: "Workshop", 카페: "Café", 전시실: "Gallery", 게스트하우스: "Guest house" };
const label = (b) => (st.lang === "en" && NAMES[b.name]) || b.name || t("shape")[b.shape];
function list() { $("#list").innerHTML = S.blocks.map((b) => `<li data-id="${b.id}" class="${b.id === S.sel ? "on" : ""}" tabindex="0"><i style="background:${b.tone}"></i><span>${esc(label(b))}</span><small></small></li>`).join(""); $$("#list li").forEach((l) => { l.onclick = () => select(+l.dataset.id); l.onkeydown = (e) => e.key === "Enter" && l.click(); }); listInfo(); }
const listInfo = () => $$("#list li").forEach((l) => { const b = S.blocks.find((x) => x.id === +l.dataset.id); if (b) l.lastChild.textContent = `${b.w}×${b.d}m · ${b.floors}F`; });
const RANGE = { floors: [1, 30, 1], w: [3, 60, 0.5], d: [3, 60, 0.5], fh: [2.6, 7, 0.1], base: [0, 90, 0.1], x: [-40, 40, 0.5], z: [-40, 40, 0.5], rot: [-180, 180, 1] };
function rangeField(box, key, name, [a, b, s], val, on) { const l = document.createElement("label"); l.dataset.k = key; l.innerHTML = `<span>${name}</span><input type="range" min="${a}" max="${b}" step="${s}"><input type="number" min="${a}" max="${b}" step="${s}">`; const [r, n] = l.querySelectorAll("input"); r.value = n.value = val; r.onpointerdown = () => begin(); r.oninput = () => { n.value = r.value; on(+r.value); }; n.onchange = () => { begin(); r.value = n.value; n.value = r.value; on(+r.value); persist(); }; r.onchange = persist; box.append(l); }
function inspect(soft) {
  const b = cur(), box = $("#insp"); if (soft && b && box.dataset.id === String(b.id)) { box.querySelectorAll("label[data-k]").forEach((l) => l.querySelectorAll("input").forEach((i) => i !== document.activeElement && (i.value = +(+b[l.dataset.k]).toFixed(2)))); return; }
  box.innerHTML = ""; box.dataset.id = b ? b.id : ""; if (!b) { box.innerHTML = `<p class="mut">${esc(t("pickHint"))}</p>`; return; }
  const f = document.createElement("div"); f.className = "fields"; box.append(f);
  for (const [k, opts, names] of [["facade", FACADES, t("facades")], ["roof", b.shape === "box" ? ROOFS : ROOFS.slice(0, 2), t("roofs")]]) { const l = document.createElement("label"); l.innerHTML = `<span>${t("f")[k]}</span><select id="in_${k}">${opts.map((o) => `<option value="${o}" ${b[k] === o ? "selected" : ""}>${names[o]}</option>`).join("")}</select>`; l.querySelector("select").onchange = (e) => { begin(); b[k] = e.target.value; changed(false); }; f.append(l); }
  const c = document.createElement("label"); c.innerHTML = `<span>${t("f").tone}</span><div class="tones">${TONES.map((x) => `<button type="button" aria-label="${x}" data-c="${x}" class="${x === b.tone ? "on" : ""}" style="background:${x}"></button>`).join("")}</div>`; c.querySelectorAll("button").forEach((q) => (q.onclick = (e) => { e.preventDefault(); begin(); b.tone = q.dataset.c; changed(); })); f.append(c);
  for (const k of Object.keys(RANGE)) rangeField(f, k, t("f")[k], RANGE[k], +b[k].toFixed(2), (v) => edit(b.id, { [k]: v }));
  const r = document.createElement("div"); r.className = "row"; r.innerHTML = `<button id="dupBtn">${t("dup")}</button><button id="stackBtn">${t("stack")}</button><button id="delBtn">${t("del")}</button>`; box.append(r);
  $("#dupBtn").onclick = () => copy({ x: b.x + 3, z: b.z + 3 }); $("#stackBtn").onclick = () => copy({ base: +(b.base + b.floors * b.fh).toFixed(2), w: Math.max(3, b.w - 4), d: Math.max(3, b.d - 3), floors: Math.max(1, Math.ceil(b.floors / 2)) }); $("#delBtn").onclick = remove;
}
function copy(o) { const b = cur(); if (!b) return; begin(); const n = cleanBlock({ ...b, ...o }); S.blocks.push(n); S.sel = n.id; tick(4); changed(); }
function remove() { if (!cur()) return; begin(); S.blocks = S.blocks.filter((b) => b.id !== S.sel); S.sel = null; changed(); }
addEventListener("keydown", (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $("dialog[open]")) return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); return $("#undoBtn").click(); } const b = cur(); if (!b || e.ctrlKey || e.metaKey) return; const k = { ArrowLeft: { x: b.x - 0.5 }, ArrowRight: { x: b.x + 0.5 }, ArrowUp: { z: b.z - 0.5 }, ArrowDown: { z: b.z + 0.5 }, "+": { floors: Math.min(30, b.floors + 1) }, "=": { floors: Math.min(30, b.floors + 1) }, "-": { floors: Math.max(1, b.floors - 1) }, r: { rot: ((b.rot + 195) % 360) - 180 } }[e.key]; if (k) { e.preventDefault(); begin(); edit(b.id, k); persist(); } if (e.key === "Delete" || e.key === "Backspace") remove(); if (e.key === "d") copy({ x: b.x + 3, z: b.z + 3 }); if (e.key === "Escape") select(null); });

function showStats() {
  const s = stats(S.blocks, S.site), n = (v) => Math.round(v).toLocaleString(), rows = [[n(s.foot) + " m²"], [n(s.gfa) + " m²"], [s.bcr.toFixed(1) + "%", s.bcr > S.site.bcr], [s.far.toFixed(1) + "%", s.far > S.site.far], [s.height.toFixed(1) + " m"], [S.blocks.length]];
  $("#stats").innerHTML = rows.map(([v, bad], i) => `<div class="${bad ? "bad" : ""}"><dt>${t("st")[i]}${i === 2 ? ` / ${S.site.bcr}%` : i === 3 ? ` / ${S.site.far}%` : ""}</dt><dd>${v}</dd></div>`).join(""); $("#stats").title = s.outside > 1 ? t("stOut") : "";
}

/* ---------- 대지, 해, 사진 ---------- */
function siteFields() {
  const b = $("#siteF"); b.innerHTML = ""; const R = { w: [10, 100, 1], d: [10, 80, 1], bcr: [10, 100, 5], far: [50, 1300, 10] };
  for (const k of Object.keys(R)) rangeField(b, k, t("sf")[k], R[k], S.site[k], (v) => { const s = { ...S.site, [k]: v }; if (k === "w" || k === "d") V.setSite(s); else S.site = s; showStats(); });
  rangeField(b, "lat", t("sf").lat, [-60, 65, 0.5], S.lat, (v) => { S.lat = v; V.light(); syncSun(); });
  const m = $("#matchF"); m.innerHTML = ""; const M = { horizon: [10, 90, 0.5], lens: [14, 85, 1], eye: [0.5, 30, 0.1], dist: [10, 120, 0.5], shift: [-30, 30, 0.5], yaw: [-80, 80, 1] };
  for (const k of Object.keys(M)) rangeField(m, k, t("mf")[k], M[k], S.match[k], (v) => { S.match[k] = v; setMode("photo"); V.dirty(); });
}
function syncSun() { $("#month").value = S.month; $("#hour").value = S.hour; $("#monthO").textContent = S.month; $("#hourO").textContent = `${Math.floor(S.hour)}:${String(Math.round((S.hour % 1) * 60)).padStart(2, "0")}`; $("#sunO").textContent = t("sunAlt")(Math.round(S.sun.alt), Math.round(S.sun.az)); }
for (const k of ["month", "hour"]) $("#" + k).oninput = (e) => { S[k] = +e.target.value; V.light(); syncSun(); persist(); };
let sweeping = 0;
$("#sweep").onclick = () => { if (sweeping) return (sweeping = 0); const back = S.hour; let last = performance.now(), h = 6; sweeping = 1; (function go(now) { if (!sweeping || h > 19) { sweeping = 0; S.hour = back; V.light(); return syncSun(); } h += Math.min(0.1, (now - last) / 1000) * 1.7; last = now; S.hour = Math.min(19, h); V.light(); syncSun(); requestAnimationFrame(go); })(last); };
$("#ctx").onchange = (e) => { S.ctx = e.target.checked; V.refreshMode(); };
function setMode(m) { if (m === "photo" && !V.photo.tex) demoPhoto(); if (S.mode === m) return; S.mode = m; $$("#modeSeg button").forEach((b) => b.classList.toggle("on", b.dataset.m === m)); $("#camSeg").hidden = m === "photo"; if (m !== "photo") setBrush("off"); V.refreshMode(); }
$$("#modeSeg button").forEach((b) => (b.onclick = () => setMode(b.dataset.m)));
function demoPhoto() { const c = paintSite(); st.photoSrc = null; V.setPhoto(c, c.width, c.height); Object.assign(S.match, DEMO_CAM); siteFields(); }
$("#demoPhoto").onclick = () => { demoPhoto(); setMode("photo"); };
$("#photoIn").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { const im = await createImageBitmap(f), k = Math.min(1, 2400 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = im.width * k; c.height = im.height * k; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); st.photoSrc = c; V.setPhoto(c, c.width, c.height); setMode("photo"); V.dirty(); } catch { toast(t("bad")); } };
function setBrush(k) { S.brush = k === "off" ? null : { erase: k === "erase", size: +$("#maskSize").value }; $$("#maskSeg button").forEach((b) => b.classList.toggle("on", b.dataset.k === k)); $("#view").style.cursor = S.brush ? "crosshair" : ""; }
$$("#maskSeg button").forEach((b) => (b.onclick = () => { if (S.mode !== "photo" && b.dataset.k !== "off") { toast(t("maskNeed")); return; } setBrush(b.dataset.k); }));
$("#maskSize").oninput = (e) => S.brush && (S.brush.size = +e.target.value); $("#maskClear").onclick = () => V.clearMask();
$$("#styleSeg button").forEach((b) => (b.onclick = () => { V.setStyle(+b.dataset.s); $$("#styleSeg button").forEach((x) => x.classList.toggle("on", x === b)); }));
function camTo(k) { const h = Math.max(8, stats(S.blocks, S.site).height), r = Math.max(S.site.w, S.site.d, h * 1.65) * (V.cam.aspect < 1 ? 1.5 : 1); ({ bird: () => V.look([r * 0.74, h * 0.5 + r * 0.46, r * 1.06], [0, h * 0.4 - r * 0.1, 0]), eye: () => V.look([-Math.min(14, r * 0.3), 1.7, S.site.d / 2 + 19], [0, h * 0.32, 0]), top: () => V.look([0, r * 1.75, 0.1], [0, 0, 0]) })[k](); }
$$("#camSeg button").forEach((b) => (b.onclick = () => camTo(b.dataset.c)));

/* ---------- Gemini ---------- */
async function gemini(model, parts, config) { const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": st.key }, body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: config }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || `HTTP ${r.status}`); return j.candidates?.[0]?.content?.parts || []; }
const json = async (parts, schema, temperature) => JSON.parse((await gemini(st.model, parts, { temperature, responseMimeType: "application/json", responseSchema: schema })).map((p) => p.text || "").join(""));
const nums = (ks) => Object.fromEntries(ks.map((k) => [k, { type: "NUMBER" }]));
const PLAN_SCHEMA = { type: "OBJECT", required: ["title", "concept", "notes", "month", "hour", "blocks"], properties: { title: { type: "STRING" }, concept: { type: "STRING" }, notes: { type: "ARRAY", minItems: 2, maxItems: 4, items: { type: "STRING" } }, month: { type: "INTEGER" }, hour: { type: "NUMBER" }, blocks: { type: "ARRAY", minItems: 1, maxItems: 10, items: { type: "OBJECT", required: ["name", "shape", "x", "z", "w", "d", "base", "floors", "fh", "rot", "facade", "roof", "tone"], properties: { name: { type: "STRING" }, shape: { type: "STRING", enum: SHAPES }, ...nums(["x", "z", "w", "d", "base", "fh", "rot"]), floors: { type: "INTEGER" }, facade: { type: "STRING", enum: FACADES }, roof: { type: "STRING", enum: ROOFS }, tone: { type: "STRING", enum: TONES } } } } } };
const img = (c, w = 1024) => { const o = document.createElement("canvas"); o.width = w; o.height = Math.round((w * c.height) / c.width); o.getContext("2d").drawImage(c, 0, 0, o.width, o.height); return { inlineData: { mimeType: "image/jpeg", data: o.toDataURL("image/jpeg", 0.88).split(",")[1] } }; };
const card = (box, title, text, notes, demo) => { box.hidden = false; box.innerHTML = `${title ? `<b>${esc(title)}</b>` : ""}<p>${esc(text)}</p><ul>${(notes || []).map((n) => `<li>${esc(n)}</li>`).join("")}</ul>${demo ? `<small>${esc(t("demoTag"))}</small>` : ""}`; };
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
$("#aiBtn").onclick = async () => {
  const q = $("#aiIn").value.trim() || t("aiPh").replace(/^(예: |e\.g\. )/, ""), stat = $("#aiStat");
  if (!st.key) {
    if (!DEMO) { toast(t("needKey")); return openKey(); } const k = demoPick(q); if (!k) return (stat.textContent = t("demoOnly"));
    stat.textContent = t("aiWait"); await nap(700); load(PLANS[k]); camTo("bird"); const [a, b, c] = DEMO_TEXT[st.lang][k]; card($("#plan"), a, b, c, true); return (stat.textContent = t("aiDone")(S.blocks.length));
  }
  stat.textContent = t("aiWait"); $("#aiBtn").disabled = true;
  try {
    const parts = st.photoSrc ? [img(st.photoSrc)] : [];
    const r = await json([...parts, { text: `너는 건축 매스 스터디를 돕는 건축가다. 요청: "${q}"${parts.length ? "\n첨부 이미지는 실제 대지 사진이다. 주변 높이와 재료를 참고하라." : ""}
대지: 동서 ${S.site.w}m × 남북 ${S.site.d}m, 원점은 대지 중심, x는 동(+), z는 남(+, 도로 쪽). 건폐율 한도 ${S.site.bcr}%, 용적률 한도 ${S.site.far}%. 위도 ${S.lat}.
블록 1~8개로 매스를 만든다. x,z는 블록 중심(m), w는 동서 너비, d는 남북 깊이, base는 바닥 높이(위에 쌓으면 아래 블록의 base+floors×fh), fh 층고(3~4.8), rot은 도. 모든 블록은 회전까지 포함해 대지 안에 두고, 경계에서 1.5m 이상 띄운다. gable·shed 지붕은 shape가 box일 때만.
한도를 넘지 말고, 남쪽 도로에서 보이는 입구와 외부 공간을 분명히 하라. month와 hour(7~18)는 매스가 가장 잘 읽히는 빛으로 정한다. title, concept(2~3문장), notes, name은 ${st.lang === "ko" ? "한국어" : "English"}로 쓴다.` }], PLAN_SCHEMA, 0.8);
    if (!r.blocks?.length) throw new Error("empty plan"); load({ site: S.site, month: Math.min(12, Math.max(1, Math.round(+r.month) || 5)), hour: Math.min(18, Math.max(7, +r.hour || 15)), blocks: r.blocks.slice(0, 10).map((b) => cleanBlock(b, S.site)) }); camTo("bird"); card($("#plan"), r.title, r.concept, r.notes); stat.textContent = t("aiDone")(S.blocks.length);
  } catch (e) { stat.textContent = "⚠ " + e.message; } finally { $("#aiBtn").disabled = false; }
};
const shotCanvas = () => { S.hideOver = true; V.dirty(); return new Promise((r) => { let n = 0; (function w() { if (S.n >= 12 || ++n > 240) { const c = $("#view canvas"), o = document.createElement("canvas"); o.width = c.width; o.height = c.height; o.getContext("2d").drawImage(c, 0, 0); S.hideOver = false; V.dirty(); r(o); } else requestAnimationFrame(w); })(); }); };
$("#critBtn").onclick = async () => {
  if (!st.key && !DEMO) { toast(t("needKey")); return openKey(); } const box = $("#crit"); box.hidden = false; box.textContent = t("critWait"); $("#critBtn").disabled = true;
  try { if (!st.key) { await nap(700); return card(box, "", ...DEMO_CRIT[st.lang], true); }
    const s = stats(S.blocks, S.site), r = await json([img(await shotCanvas()), { text: `첨부는 매스 스터디 화면이다. 대지 ${S.site.w}×${S.site.d}m, 건폐율 ${s.bcr.toFixed(1)}%(한도 ${S.site.bcr}%), 용적률 ${s.far.toFixed(1)}%(한도 ${S.site.far}%), 높이 ${s.height.toFixed(1)}m. 블록: ${JSON.stringify(S.blocks.map(({ id, ...b }) => b))}
비례, 채광(남쪽 = z+), 입구와 외부 공간을 검토해 summary 2문장과 notes 3~4개를 ${st.lang === "ko" ? "한국어" : "English"}로 써라. 블록 이름과 숫자를 짚어 구체적으로. 법규 적합 여부는 단정하지 말 것.` }], { type: "OBJECT", required: ["summary", "notes"], properties: { summary: { type: "STRING" }, notes: { type: "ARRAY", minItems: 3, maxItems: 4, items: { type: "STRING" } } } }, 0.6); card(box, "", r.summary, r.notes);
  } catch (e) { box.textContent = "⚠ " + e.message; } finally { $("#critBtn").disabled = false; }
};
$("#imgBtn").onclick = async () => {
  const stat = $("#imgStat"); if (!st.key) { if (DEMO) return (stat.textContent = t("gDemo")); toast(t("needKey")); return openKey(); } stat.textContent = t("gWait"); $("#imgBtn").disabled = true;
  try { const c = await shotCanvas(), names = [...new Set(S.blocks.map((b) => I18N.en.facades[b.facade]))].join(", "); const p = await gemini("gemini-nano-banana-3", [img(c, 1536), { text: `Turn this architectural massing view into a photorealistic architectural photograph. Keep the camera, perspective, building silhouette, number of floors and position exactly as shown${S.mode === "photo" ? ", and keep the surrounding site photo unchanged except for matching light" : ""}. Facade materials: ${names}. Mood: ${$("#imgIn").value.trim() || "soft natural daylight, realistic planting and people"}. No text, no watermark.` }], { responseModalities: ["IMAGE"] });
    const im = p.find((x) => x.inlineData); if (!im) throw new Error("no image"); $("#resA").src = `data:${im.inlineData.mimeType};base64,${im.inlineData.data}`; $("#resB").src = c.toDataURL("image/jpeg", 0.92); $("#resD").href = $("#resA").src; $("#resS").value = 100; $("#resS").oninput(); $("#resDlg").showModal(); stat.textContent = "";
  } catch (e) { stat.textContent = "⚠ " + e.message; } finally { $("#imgBtn").disabled = false; }
};
$("#resS").oninput = () => ($("#resA").style.clipPath = `inset(0 ${100 - $("#resS").value}% 0 0)`); $("#resX").onclick = () => $("#resDlg").close();

/* ---------- 저장 ---------- */
const save = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(t("saved2")); };
$("#renderBtn").onclick = async (e) => { const [w, h] = $("#rSize").value.split("x").map(Number), b = e.currentTarget; b.disabled = true; try { save(await V.render(w, h, +$("#rQ").value, (p) => (b.textContent = t("rWait")(Math.round(p * 100)))), `arch_${w}x${h}.png`); } finally { b.disabled = false; b.textContent = t("rBtn"); } };
async function glb() { const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js"); return new Promise((ok, no) => new GLTFExporter().parse(V.root, ok, no, { binary: true })); }
$("#glbBtn").onclick = async () => { try { save(new Blob([await glb()], { type: "model/gltf-binary" }), "massing.glb"); } catch (e) { toast(e.message); } };
$("#jsonBtn").onclick = () => save(new Blob([snap()], { type: "application/json" }), "arch_project.json");
$("#jsonIn").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { const p = JSON.parse(await f.text()); if (!Array.isArray(p.blocks) || !p.site) throw 0; load(p); camTo("bird"); } catch { toast(t("bad")); } };

/* ---------- 소리(블록 딸깍), 탭, 언어, 키 ---------- */
let ac = null; function tick(n) { if (st.muted || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), T = ac.currentTime; o.type = "triangle"; o.frequency.value = 220 + Math.min(n, 20) * 26; g.gain.setValueAtTime(0.09, T); g.gain.exponentialRampToValueAtTime(0.0001, T + 0.09); o.connect(g).connect(ac.destination); o.start(T); o.stop(T + 0.1); }
$("#muteBtn").onclick = () => { st.muted = !st.muted; LS("muted", st.muted ? "1" : "0"); if (!st.muted) { ac ??= new AudioContext(); ac.resume(); tick(6); } $("#muteBtn").textContent = st.muted ? "🔇" : "🔊"; }; addEventListener("pointerdown", () => { if (!st.muted) { ac ??= new AudioContext(); ac.resume(); } });
function setTab(k) { $$("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === k)); $$(".pane").forEach((p) => (p.hidden = p.dataset.p !== k)); }
$$("#tabs button").forEach((b) => (b.onclick = () => setTab(b.dataset.t)));
const MODELS = ["gemini-4-neon", "gemini-4-carbon", "gemini-helium"];
function openKey() { $("#keyIn").value = st.key; const c = !MODELS.includes(st.model); $("#modelSel").value = c ? "custom" : st.model; $("#modelCustom").hidden = !c; $("#modelCustom").value = c ? st.model : ""; $("#keyDlg").showModal(); }
$("#keyBtn").onclick = openKey; $("#modelSel").onchange = (e) => ($("#modelCustom").hidden = e.target.value !== "custom");
$("#keySave").onclick = () => { st.key = $("#keyIn").value.trim(); st.model = $("#modelSel").value === "custom" ? $("#modelCustom").value.trim() || MODELS[0] : $("#modelSel").value; LS("key", st.key); LS("model", st.model); toast(t("saved")); };
function applyLang() {
  document.documentElement.lang = st.lang; $$("[data-i]").forEach((e) => (e.textContent = t(e.dataset.i))); $$("[data-ph]").forEach((e) => (e.placeholder = t(e.dataset.ph))); $("#langBtn").textContent = st.lang === "ko" ? "EN" : "한국어"; $("#muteBtn").textContent = st.muted ? "🔇" : "🔊";
  $("#presets").innerHTML = ""; for (const k of Object.keys(PLANS)) { const b = document.createElement("button"); b.textContent = t("pre")[k]; b.dataset.pre = k; b.onclick = () => { load(PLANS[k]); camTo("bird"); }; $("#presets").append(b); }
  $("#aiChips").innerHTML = ""; for (const q of t("chips")) { const b = document.createElement("button"); b.textContent = q; b.onclick = () => { $("#aiIn").value = q; $("#aiBtn").click(); }; $("#aiChips").append(b); }
  if (V) { siteFields(); syncSun(); showStats(); list(); inspect(); }
}
$("#langBtn").onclick = () => { st.lang = st.lang === "ko" ? "en" : "ko"; LS("lang", st.lang); applyLang(); };

applyLang();
try {
  const m = await import("./view.js"); V = m.createView($("#view"), { begin, end: () => { persist(); inspect(); }, edit, select, progress: (p) => { $("#prog i").style.width = p * 100 + "%"; $("#prog").classList.toggle("done", p >= 1); } }); S = V.S; S.match = { ...DEMO_CAM };
  let p = PLANS.library; if (!DEMO && LS("project")) try { const q = JSON.parse(LS("project")); if (q.blocks && q.site) p = q; } catch {}
  load(p, true); camTo("bird");
} catch (e) { console.warn(e); $("#view").innerHTML = `<p class="nogl">${esc(t("webgl"))}</p>`; }
window.arch = { st, V: () => V, S: () => S, load, camTo, setMode, setTab, select, edit, stats: () => stats(S.blocks, S.site), glb, PLANS, demoPhoto };
