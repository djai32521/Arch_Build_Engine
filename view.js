/* 렌더 파이프라인: 멈추면 태양·하늘·화소를 흔들어 여러 번 그린 뒤 평균 → 부드러운 그림자와 앰비언트 오클루전 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildBlock, buildContext, styleMesh, glassMat } from "./build.js";
import { sun, topOf, polygon, toWorld } from "./model.js";

const FSQ = (frag, uniforms, o = {}) => { const m = new THREE.ShaderMaterial({ uniforms, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 v;" + frag, depthTest: false, depthWrite: false, toneMapped: false, ...o }); const me = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); me.frustumCulled = false; const s = new THREE.Scene(); s.add(me); return { m, s, u: uniforms, me }; };
export function createView(host, api) {
  const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setPixelRatio(Math.min(devicePixelRatio, 1.6)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.autoClear = false; host.append(R.domElement);
  const el = R.domElement, scene = new THREE.Scene(), over = new THREE.Scene(), dummy = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const cam = new THREE.PerspectiveCamera(38, 1, 0.5, 900); cam.position.set(34, 22, 46); const ctl = new OrbitControls(cam, el); ctl.target.set(0, 5, 0); ctl.enableDamping = true; ctl.maxPolarAngle = 1.55; ctl.minDistance = 8; ctl.maxDistance = 190; ctl.update();
  const fog = new THREE.Fog("#fff", 110, 520); const pcam = new THREE.PerspectiveCamera(50, 1, 0.3, 900);

  /* 하늘(배경+반사) */
  const skyU = { sunDir: { value: new THREE.Vector3(0, 1, 0) }, alt: { value: 45 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU, vertexShader: "varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec3 d;uniform vec3 sunDir;uniform float alt;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.1;a*=.5;}return s;}
    void main(){ vec3 q=normalize(d); float y=max(q.y,0.),w=smoothstep(28.,2.,alt),k=smoothstep(-7.,6.,alt); vec3 top=mix(vec3(.13,.29,.56),vec3(.17,.23,.42),w),hor=mix(vec3(.66,.77,.86),vec3(1.0,.62,.36),w); vec3 c=mix(hor,top,pow(y,.48)); float s=max(dot(q,normalize(sunDir)),0.); c+=vec3(1.,.72,.42)*(pow(s,8.)*.22*(.4+w)+pow(s,400.)*2.);
      if(q.y>.02){ float cl=smoothstep(.5,.78,fb(q.xz/(q.y+.14)*1.5+3.)); c=mix(c,mix(vec3(.98,.98,.97),vec3(1.,.76,.6),w),cl*.62*smoothstep(.02,.2,q.y)); } if(q.y<0.) c=mix(hor,vec3(.36,.38,.32),smoothstep(0.,-.08,q.y)); gl_FragColor=vec4(c*mix(.05,1.,k),1.); }` })); scene.add(sky);
  const envScene = new THREE.Scene(); const envSky = sky.clone(); envScene.add(envSky); const pm = new THREE.PMREMGenerator(R); let envRT = null;
  const L = new THREE.DirectionalLight("#fff", 3), dome = new THREE.DirectionalLight("#cfe0f2", 1), hemi = new THREE.HemisphereLight("#cfe0f2", "#8c8674", 1);
  for (const l of [L, dome]) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 1, far: 320 }); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.06; scene.add(l, l.target); }
  scene.add(hemi);

  /* 사진 배경 + 앞가림 */
  const photo = { img: null, tex: null, mask: document.createElement("canvas"), aspect: 16 / 9 }; photo.mask.width = 960; photo.mask.height = 540; const maskT = new THREE.CanvasTexture(photo.mask);
  const phU = { t: { value: null }, m: { value: maskT }, sc: { value: new THREE.Vector2(1, 1) }, fg: { value: 0 }, dim: { value: 1 } };
  const phFrag = "uniform sampler2D t,m;uniform vec2 sc;uniform float fg,dim;void main(){vec2 u=(v-.5)*sc+.5;vec4 c=texture2D(t,u);float a=fg>.5?texture2D(m,u).r:1.;gl_FragColor=vec4(c.rgb*dim,a);}";
  const phBack = FSQ(phFrag, { ...phU, fg: { value: 0 } }), phFront = FSQ(phFrag, { ...phU, fg: { value: 1 } }, { transparent: true });
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.5, color: "#141a20" })); catcher.receiveShadow = true; catcher.visible = false; scene.add(catcher);

  /* 렌더 타깃 */
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...o });
  let A = rt({ samples: 4 }), acc = rt({ depthBuffer: false }), nd = rt({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const add = FSQ("uniform sampler2D t;uniform float a;void main(){gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(8.)),a);}", { t: { value: null }, a: { value: 1 } }, { transparent: true });
  const ndMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: "varying vec3 n;varying float z;void main(){n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}", fragmentShader: "varying vec3 n;varying float z;void main(){vec3 q=normalize(n);gl_FragColor=vec4(q.xy*.5+.5,z/300.,1.);}" });
  const post = FSQ(`uniform sampler2D t,g;uniform vec2 px;uniform float st,exp0,ph,asp;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    vec3 tone(vec3 c){c*=exp0;return mix(c,vec3(.68)+(1.-exp(-(c-.68)/.32))*.32,step(.68,c));} vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));} float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
    float edge(vec2 u,vec2 r){ vec4 a=texture2D(g,u+r*vec2(1,1)),b=texture2D(g,u-r*vec2(1,1)),c=texture2D(g,u+r*vec2(1,-1)),d=texture2D(g,u-r*vec2(1,-1)); float n0=length(a.xy-b.xy)+length(c.xy-d.xy); float z=min(min(a.z,b.z),min(c.z,d.z)); float dz=(abs(a.z-b.z)+abs(c.z-d.z))/(z+.004); return max(smoothstep(.12,.5,n0),smoothstep(.05,.14,dz))*smoothstep(1.02,.55,z); }
    void main(){ vec3 c; if(st<1.5){ c=srgb(tone(texture2D(t,v).rgb)); }
      else if(st<2.5){ // 청사진
        float e=edge(v,px*.75); float l=lum(srgb(tone(texture2D(t,v).rgb))); vec2 q=v*vec2(asp,1.); vec2 gr=abs(fract(q*24.)-.5); float li=smoothstep(.485,.5,max(gr.x,gr.y))*.10+smoothstep(.494,.5,max(abs(fract(q*4.8)-.5).x,abs(fract(q*4.8)-.5).y))*.12;
        float has=step(texture2D(g,v).z,.95); float sh=has*smoothstep(.62,.25,l)*step(.5,fract((v.x/px.x+v.y/px.y)/6.))*.16; c=vec3(.055,.17,.36)+n(q*260.)*.02+li+has*l*.06; c=mix(c,vec3(.93,.96,1.),clamp(e*.95+sh,0.,1.)); }
      else { // 잉크 + 담채
        vec2 q=v*vec2(asp,1.); vec2 w=(vec2(n(q*26.),n(q*26.+9.))-.5)*px*4.5; float e=max(edge(v+w,px*.9),edge(v+w*1.8+px*.6,px*.7)*.5); vec3 s=vec3(0.); for(int i=0;i<8;i++){float a=float(i)*.785;s+=texture2D(t,v+w*1.4+vec2(cos(a),sin(a))*px*3.5).rgb;} s=srgb(tone(s/8.)); float l=lum(s); s=mix(vec3(l),s,1.22); float lt=l*5.+(n(q*9.)-.5)*.5+(n(q*34.)-.5)*.22,lq=(floor(lt)+smoothstep(.36,.64,fract(lt)))/5.; s*=mix(1.,clamp(lq/max(l,.02),.6,1.5),.75); s*=1.+(n(q*5.)-.5)*.16; float pap=.955+.045*n(q*330.)+.02*n(q*70.); float bg=step(.95,texture2D(g,v).z)*(1.-ph);
        float wash=smoothstep(.1,.75,n(q*3.2)+n(q*8.)*.4); s=mix(vec3(1.),s,mix(.78,.5*wash+.12,bg)); c=mix(s,vec3(1.),.12)*vec3(.995,.982,.945)*pap; c=mix(c,vec3(.13,.13,.16),e*.86); vec2 m=min(v,1.-v)*vec2(asp,1.); float b=min(m.x,m.y)+(n(q*14.)-.5)*.02; c=mix(vec3(.97,.955,.915)*pap,c,smoothstep(.012,.032,b)); }
      gl_FragColor=vec4(c+(h(v*991.)-.5)/255.,1.); }`, { t: { value: null }, g: { value: null }, px: { value: new THREE.Vector2() }, st: { value: 0 }, exp0: { value: 1 }, ph: { value: 0 }, asp: { value: 1.6 } });

  /* 상태 */
  const S = { blocks: [], site: null, sel: null, mode: "model", style: 0, lat: 37.5, month: 4, hour: 15, ctx: true, match: null, n: 0, max: 64, dirty: true, view: null };
  const root = new THREE.Group(); scene.add(root); let ctx = null; const objs = new Map();
  const dirty = () => { S.n = 0; S.dirty = true; };
  const apply = (o) => o.traverse((m) => m.isMesh && styleMesh(m, S.style === 1 || (S.style === 2)));
  function sync() { // 바뀐 블록만 다시 만든다
    const keep = new Set(); for (const b of S.blocks) { const key = JSON.stringify([b.shape, b.w, b.d, b.floors, b.fh, b.facade, b.roof, b.tone, b.base < 0.1, b.base > 0]); let o = objs.get(b.id); if (!o || o.key !== key) { if (o) { root.remove(o.g); o.g.traverse((m) => m.geometry?.dispose()); } o = { g: buildBlock(b), key }; apply(o.g); root.add(o.g); objs.set(b.id, o); } o.g.position.set(b.x, b.base, b.z); o.g.rotation.y = (b.rot * Math.PI) / 180; keep.add(b.id); }
    for (const [id, o] of objs) if (!keep.has(id)) { root.remove(o.g); o.g.traverse((m) => m.geometry?.dispose()); objs.delete(id); } overlay(); dirty();
  }
  function setSite(s) { S.site = s; if (ctx) { scene.remove(ctx); ctx.traverse((m) => m.geometry?.dispose()); } ctx = buildContext(s); apply(ctx); scene.add(ctx); refreshMode(); overlay(); }
  function refreshMode() { const ph = S.mode === "photo"; ctl.enabled = !ph; if (ctx) { ctx.visible = !ph; ctx.getObjectByName("nb").visible = S.ctx; } catcher.visible = ph; sky.visible = !ph; scene.fog = ph ? null : fog; dirty(); overlay(); }
  function light() {
    const s = sun(S.lat, S.month, S.hour), w = THREE.MathUtils.smoothstep(24 - s.alt, 0, 22), day = THREE.MathUtils.smoothstep(s.alt, -4, 8); S.sun = s; skyU.sunDir.value.set(...s.dir); skyU.alt.value = s.alt; { const k = 0.05 + 0.95 * THREE.MathUtils.smoothstep(s.alt, -7, 6), q = THREE.MathUtils.smoothstep(30 - s.alt, 2, 28); fog.color.setRGB(k * (0.66 + 0.34 * q), k * (0.77 - 0.15 * q), k * (0.86 - 0.5 * q)); }
    L.color.set("#fff6e6").lerp(new THREE.Color("#ff9c55"), w); L.userData.i = 3.7 * day * (1 - w * 0.3); hemi.color.set("#cfe0f2").lerp(new THREE.Color("#c9a9a0"), w * 0.6); dome.color.copy(hemi.color); S.amb = 0.25 + 1.45 * day; glassMat.emissiveIntensity = 1.5 * (1 - THREE.MathUtils.smoothstep(s.alt, -2, 9)); S.exp = 0.92 + (1 - day) * 0.75;
    envSky.material = sky.material; const old = envRT; envRT = pm.fromScene(envScene, 0, 1, 900); scene.environment = envRT.texture; scene.environmentIntensity = 0.42; old?.dispose(); dirty();
  }
  function size(w, h, pr) { const W = Math.round(w * pr), H = Math.round(h * pr); for (const x of [A, acc, nd]) x.setSize(W, H); post.u.px.value.set(1 / W, 1 / H).multiplyScalar(Math.max(1, H / 900)); post.u.asp.value = W / H; S.asp = W / H; cam.aspect = S.asp; cam.updateProjectionMatrix(); dirty(); }
  const fit = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; R.setSize(w, h, false); size(w, h, R.getPixelRatio()); };
  function photoCam() { const m = S.match, a = photo.aspect, T = 12 / m.lens, v = S.asp > a ? a / S.asp : 1, y = (m.yaw * Math.PI) / 180, c = Math.cos(y), s = Math.sin(y); phU.sc.value.set(S.asp > a ? 1 : S.asp / a, v); for (const f of [phBack, phFront]) f.u.sc.value.copy(phU.sc.value);
    pcam.aspect = S.asp; pcam.fov = (Math.atan(T * v) * 360) / Math.PI; pcam.position.set(-m.shift * c + m.dist * s, m.eye, m.shift * s + m.dist * c); pcam.rotation.set(0, y, 0); pcam.updateProjectionMatrix(); pcam.userData.h = ((1 - m.horizon / 100) * -2 + 1) / v; }
  const camera = () => { if (S.mode === "photo") { photoCam(); return pcam; } cam.updateProjectionMatrix(); return cam; };
  function project(c, jx = 0, jy = 0) { const e = c.projectionMatrix.elements; e[8] += jx; e[9] += jy - (c === pcam ? pcam.userData.h : 0); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld(); return c; }
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const place = (l, d, k = 150) => { l.position.set(d.x * k, d.y * k, d.z * k); l.target.position.set(0, 4, 0); };
  function sample(i, refine) {
    const d = new THREE.Vector3(...S.sun.dir), W = A.width, H = A.height, c = project(camera(), refine ? ((halton(i + 1, 2) - 0.5) * 2) / W : 0, refine ? ((halton(i + 1, 3) - 0.5) * 2) / H : 0);
    if (refine) { const j = 0.013, u = halton(i + 1, 5), v = halton(i + 1, 7); d.x += (halton(i + 1, 3) - 0.5) * j * 2; d.y += (halton(i + 1, 5) - 0.5) * j; d.z += (halton(i + 1, 7) - 0.5) * j * 2; const r = Math.sqrt(u) * 0.985, a = v * 6.2832; place(dome, new THREE.Vector3(r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a))); dome.intensity = S.amb * 1.18; hemi.intensity = S.amb * 0.3; }
    else { place(dome, new THREE.Vector3(-d.x * 0.35 + 0.15, 1, -d.z * 0.35 + 0.1).normalize()); dome.intensity = S.amb * 0.42; hemi.intensity = S.amb * 0.72; }
    d.y = Math.max(d.y, 0.02); place(L, d.normalize()); L.intensity = S.sun.alt > -1 ? L.userData.i : 0;
    lot.visible = !S.hideOver && S.style < 2; R.setRenderTarget(A); R.setClearColor("#000", 1); R.clear(); if (S.mode === "photo" && photo.tex) R.render(phBack.s, dummy); R.render(scene, c); if (S.mode === "photo" && photo.tex) R.render(phFront.s, dummy); R.setRenderTarget(null); return c;
  }
  function normals(c) { const vis = [sky.visible, catcher.visible]; sky.visible = catcher.visible = lot.visible = false; scene.overrideMaterial = ndMat; const env = scene.environment; R.setRenderTarget(nd); R.setClearColor(new THREE.Color(0.5, 0.5, 1), 1); R.shadowMap.autoUpdate = false; R.clear(); R.render(scene, c); R.shadowMap.autoUpdate = true; R.setRenderTarget(null); scene.overrideMaterial = null; scene.environment = env;[sky.visible, catcher.visible] = vis; }
  function show(tex, target = null) { post.u.t.value = tex; post.u.g.value = nd.texture; post.u.st.value = S.style; post.u.exp0.value = S.mode === "photo" ? 1 : S.exp; post.u.ph.value = S.mode === "photo" ? 1 : 0; R.setRenderTarget(target); R.clear(); R.render(post.s, dummy); }
  function accumulate(i) { const c = sample(i, true); if (i === 0 && S.style > 1) normals(project(camera())); add.u.t.value = A.texture; add.u.a.value = 1 / (i + 1); R.setRenderTarget(acc); R.render(add.s, dummy); R.setRenderTarget(null); return c; }

  /* 선택 표시, 대지선, 높이 손잡이 */
  const lineM = new THREE.LineBasicMaterial({ color: "#e4502e", depthTest: false }), lotM = new THREE.LineDashedMaterial({ color: "#e4502e", dashSize: 1.2, gapSize: 0.7, transparent: true, opacity: 0.85 });
  const handle = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: "#e4502e", depthTest: false }); const a = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 20), m), b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 10), m); a.position.y = 2.6; b.position.y = 1.2; handle.add(a, b); }
  const lines = new THREE.Group(), lot = new THREE.Group(); over.add(lines, handle); scene.add(lot);
  function overlay() {
    lines.clear(); lot.clear(); handle.visible = false; if (!S.site) return; const loop = (pts, m, to = lines) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p))), m); l.computeLineDistances?.(); to.add(l); };
    const w = S.site.w / 2, d = S.site.d / 2; loop([[-w, 0.08, d], [w, 0.08, d], [w, 0.08, -d], [-w, 0.08, -d], [-w, 0.08, d]], lotM, lot); const b = S.blocks.find((q) => q.id === S.sel); if (!b) return;
    const p = polygon(b).map((q) => toWorld(b, q)), t = b.base + b.floors * b.fh; for (const y of [b.base + 0.05, t]) loop([...p, p[0]].map(([x, z]) => [x, y, z]), lineM); const every = p.length > 10 ? 7 : 1; p.forEach(([x, z], i) => i % every || loop([[x, b.base, z], [x, t, z]], lineM)); handle.position.set(b.x, topOf(b), b.z); handle.visible = true;
  }

  /* 클릭·드래그 편집 */
  const ray = new THREE.Raycaster(), ndc = (e) => { const r = el.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.x) / r.width) * 2 - 1, 1 - ((e.clientY - r.y) / r.height) * 2); };
  const cast = (e) => { ray.setFromCamera(ndc(e), project(camera())); return ray; }; const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), tmp = new THREE.Vector3(); let drag = null, down = null;
  el.addEventListener("pointerdown", (e) => {
    if (S.brush) { drag = { k: "mask" }; paintMask(e); el.setPointerCapture(e.pointerId); return; } down = [e.clientX, e.clientY]; const r = cast(e); if (handle.visible && r.intersectObject(handle, true).length) { drag = { k: "h", y: e.clientY, f: S.blocks.find((b) => b.id === S.sel).floors }; }
    else { const h = r.intersectObject(root, true)[0]; if (h && h.object.userData.id === S.sel) { const b = S.blocks.find((q) => q.id === S.sel); ground.constant = -h.point.y; r.ray.intersectPlane(ground, tmp); drag = { k: "m", dx: b.x - tmp.x, dz: b.z - tmp.z }; } }
    if (drag) { ctl.enabled = false; el.setPointerCapture(e.pointerId); api.begin(); }
  }, { capture: true });
  el.addEventListener("pointermove", (e) => { if (!drag) return; if (drag.k === "mask") return paintMask(e); const b = S.blocks.find((q) => q.id === S.sel); if (drag.k === "h") { const dist = camera().position.distanceTo(handle.position), c = camera(), m = (2 * Math.tan((c.fov * Math.PI) / 360) * dist) / el.clientHeight; api.edit(b.id, { floors: Math.max(1, Math.min(30, drag.f + Math.round(((drag.y - e.clientY) * m) / b.fh))) }); }
    else if (cast(e).ray.intersectPlane(ground, tmp)) api.edit(b.id, { x: Math.round((tmp.x + drag.dx) * 2) / 2, z: Math.round((tmp.z + drag.dz) * 2) / 2 }); });
  el.addEventListener("pointerup", (e) => { const was = drag; drag = null; ctl.enabled = S.mode !== "photo"; if (was) { if (was.k !== "mask") api.end(); return; } if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) { const h = cast(e).intersectObject(root, true)[0]; api.select(h ? h.object.userData.id : null); } });
  function paintMask(e) { const n = ndc(e), sc = phU.sc.value, u = (n.x / 2) * sc.x + 0.5, w = (n.y / 2) * sc.y + 0.5, c = photo.mask.getContext("2d"), r = S.brush.size, x = u * 960, y = (1 - w) * 540, g = c.createRadialGradient(x, y, r * 0.55, x, y, r); g.addColorStop(0, S.brush.erase ? "#000" : "#fff"); g.addColorStop(1, S.brush.erase ? "rgba(0,0,0,0)" : "rgba(255,255,255,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); maskT.needsUpdate = true; dirty(); }

  new ResizeObserver(fit).observe(host); fit();
  const last = new THREE.Matrix4(); let still = 0, busy = false;
  function tick() {
    requestAnimationFrame(tick); if (busy || !S.site) return; if (S.mode === "model") { ctl.update(); if (cam.matrix.elements.some((v, i) => Math.abs(v - last.elements[i]) > 1e-5)) { last.copy(cam.matrix); dirty(); } }
    if (S.dirty) { S.dirty = false; still = 0; const c = sample(0, false); if (S.style > 1) normals(c); show(A.texture); draw(c); return; }
    if (drag || ++still < 8 || S.n >= S.max) return; accumulate(S.n++); show(acc.texture); draw(project(camera())); api.progress?.(S.n / S.max);
  }
  const draw = (c) => { if (S.hideOver) return; const s = c.position.distanceTo(handle.position) / 45; handle.scale.setScalar(Math.max(0.5, s)); R.render(over, c); };
  requestAnimationFrame(tick);
  return {
    S, sync, setSite, light, dirty, refreshMode, cam, ctl, photo, overlay,
    setStyle(k) { S.style = k; apply(root); if (ctx) apply(ctx); dirty(); },
    setPhoto(img, w, h) { photo.tex?.dispose(); photo.tex = new THREE.CanvasTexture(img); photo.tex.colorSpace = THREE.SRGBColorSpace; photo.aspect = w / h; for (const f of [phBack, phFront]) f.u.t.value = photo.tex; this.clearMask(); },
    clearMask() { const c = photo.mask.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, 960, 540); maskT.needsUpdate = true; dirty(); },
    look(p, t) { cam.position.set(...p); ctl.target.set(...t); ctl.update(); dirty(); },
    /* 고해상도 저장: 화면 비율과 무관하게 W×H로 N장 평균 */
    async render(W, H, N, onP) {
      busy = true; S.hideOver = true; const pr = R.getPixelRatio(); R.setPixelRatio(1); R.setSize(W, H, false); size(W, H, 1);
      for (let i = 0; i < N; i++) { accumulate(i); if (i % 4 === 3) { onP?.((i + 1) / N); await new Promise((r) => setTimeout(r)); } }
      show(acc.texture); const blob = await new Promise((r) => el.toBlob(r, "image/png")); R.setPixelRatio(pr); busy = S.hideOver = false; fit(); return blob;
    },
    root, setLoop: (v) => (busy = v),
  };
}
