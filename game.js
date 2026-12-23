{
const $ = i => document.getElementById(i), TAU = Math.PI * 2, RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = a => a[Math.random() * a.length | 0], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const family = k => k >= 38 ? 38 : k >= 34 ? 34 : k, fmt = s => (s / 60 | 0) + ':' + String(s % 60 | 0).padStart(2, '0');
const KEY = 'clack-mahjong-1';
let store = {}; try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
const opt = Object.assign({ sound: true, dim: true, set: 'ivory' }, store.opt), best = store.best || {};
let S = SETS.find(s => s.id === opt.set) || SETS[0], L = LAYOUTS[0];
let kinds = [], first = [], on = [], hist = [], secs = 0, helped = false, sel = -1, running = false, busy = true, won = false, chain = 0, chainAt = -99, topChain = 0;

/* ---------- sound: everything is synthesised ---------- */
let ac, out, noise;
const wake = () => {
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination); out = ac.createGain(); out.gain.value = .8; out.connect(comp);
    const ir = ac.createBuffer(2, ac.sampleRate * .7, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = rnd(1, -1) * (1 - i / d.length) ** 4; }
    const rv = ac.createConvolver(), rg = ac.createGain(); rv.buffer = ir; rg.gain.value = .16; out.connect(rv); rv.connect(rg); rg.connect(comp);
    noise = ac.createBuffer(1, ac.sampleRate * .2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd(1, -1);
  } catch (e) { ac = null; }
};
const live = () => ac && opt.sound && ac.state === 'running';
const tone = (f, t, dur, vol, f2) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur); };
const clack = (vol = .5, p = 1, wait = 0) => { if (!live()) return; const t = ac.currentTime + wait; p *= rnd(1.06, .94);
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noise; f.type = 'bandpass'; f.frequency.value = 2900 * p; f.Q.value = 1.1; g.gain.setValueAtTime(vol * 1.5, t); g.gain.exponentialRampToValueAtTime(.0001, t + .04); n.connect(f); f.connect(g); g.connect(out); n.start(t, rnd(.1), .06);
  tone(2150 * p, t, .05, vol * .4, 1700 * p); tone(1180 * p, t, .07, vol * .3); tone(240 * p, t, .08, vol * .5, 130); };
const thud = () => { if (live()) { tone(170, ac.currentTime, .13, .5, 80); clack(.1, .5); } };
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], note = (i, wait = 0, v = .2) => { if (!live()) return; const f = 392 * 2 ** (SCALE[Math.min(i, 10)] / 12), t = ac.currentTime + wait; tone(f, t, .7, v); tone(f * 4, t, .12, v * .35); tone(f * 2, t, .3, v * .2); };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

/* ---------- scene ---------- */
const TW = 1.5, TH = 2, TD = 1.02;
let R; try { R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('loadp').textContent = 'This game needs WebGL, which this browser has turned off.'; throw e; }
R.setPixelRatio(Math.min(devicePixelRatio, 2.5)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 1, 300);
{ // soft studio light for reflections
  const s = new THREE.Scene(); s.background = new THREE.Color(.34, .33, .33);
  const panel = (x, y, z, w, h, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v * .97, v * .9), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(-6, 9, -7, 9, 5, 7); panel(8, 7, 2, 3, 9, 2.5); panel(0, 5, 10, 12, 2, 1.2);
  const p = new THREE.PMREMGenerator(R); scene.environment = p.fromScene(s, .03).texture; }
const sun = new THREE.DirectionalLight('#fff3e0', 2.45); sun.position.set(-13, 25, -11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 5, far: 60 }); scene.add(sun, sun.target);

// tile geometry: a rounded box whose UVs point into the atlas
const baseGeo = (() => { const w = TW - .035, h = TD - .012, d = TH - .035, r = .13, n = 7, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3(), hs = .5 / n;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); q.copy(v); for (const a of ['x', 'y', 'z']) q[a] -= Math.sign(q[a]) * hs; q.normalize();
    P.setXYZ(i, (w / 2 - r) * Math.sign(v.x) + q.x * r, (h / 2 - r) * Math.sign(v.y) + q.y * r, (d / 2 - r) * Math.sign(v.z) + q.z * r); N.setXYZ(i, q.x, q.y, q.z); } return g; })();
const geoFor = k => { const g = baseGeo.clone(), P = g.attributes.position, U = g.attributes.uv, per = P.count / 6;
  const put = (i, cell, u, v) => U.setXY(i, (cell % COLS + .02 + u * .96) / COLS, 1 - ((cell / COLS | 0) + .02 + v * .96) / ROWS);
  for (let i = 0; i < P.count; i++) { const f = i / per | 0, x = P.getX(i) / TW + .5, y = .5 - P.getY(i) / TD, z = P.getZ(i) / TH + .5;
    if (f === 2) put(i, k, x, z); else if (f === 3) put(i, PLAIN, .5, .5); else put(i, SIDE, f < 2 ? z : x, y); } return g; };
const geos = Array.from({ length: 42 }, (_, k) => geoFor(k));
const tex = {}, texFor = s => { if (!tex[s.id]) { const t = tex[s.id] = new THREE.CanvasTexture(atlas(s)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); } return tex[s.id]; };
const tiles = Array.from({ length: 144 }, (_, i) => { const m = new THREE.Mesh(geos[0], new THREE.MeshStandardMaterial({ emissive: '#000' })); m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m);
  return { i, m, home: new THREE.Vector3(), lift: 0, vel: 0, want: 0, shade: 1, glow: 0, glowWant: 0, shake: 0, flying: false }; });

const cloth = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .25 })); cloth.rotation.x = -Math.PI / 2; cloth.receiveShadow = true; scene.add(cloth);
const frame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ transparent: true, roughness: .8, envMapIntensity: .3, depthWrite: false })); frame.rotation.x = -Math.PI / 2; frame.position.y = .012; frame.receiveShadow = true; scene.add(frame);
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function dressCloth() {
  const old = cloth.material.map; cloth.material.map = canvasTex(256, 256, c => { // seigaiha waves woven tone on tone
    c.fillStyle = S.ui[0]; c.fillRect(0, 0, 256, 256);
    for (let row = -1; row < 6; row++) for (let i = -1; i < 3; i++) { const x = i * 128 + (row & 1) * 64, y = row * 64 + 64;
      c.fillStyle = S.ui[0]; c.beginPath(); c.arc(x, y, 64, 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,0,0,.17)'; c.lineWidth = 5; for (const r of [60, 42, 24, 7]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); } }
    for (let i = 0; i < 5000; i++) { c.fillStyle = i & 1 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; c.fillRect(rnd(256), rnd(256), 3, 1); } });
  const t = cloth.material.map; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(38, 38); cloth.material.needsUpdate = true; if (old) old.dispose();
  scene.background = new THREE.Color(S.ui[0]);
}
function dressFrame() { // embroidered border with fretwork corners, fitted to the layout
  const w = L.w * TW / 2 + 2, h = L.h * TH / 2 + 2, q = 48, old = frame.material.map; frame.scale.set(w, h, 1);
  frame.material.map = canvasTex(Math.round(w * q), Math.round(h * q), c => { const W = c.canvas.width, H = c.canvas.height; c.strokeStyle = S.line; c.globalAlpha = .75; c.lineWidth = 5; const m = 12, k = 74;
    c.strokeRect(m, m, W - 2 * m, H - 2 * m); c.lineWidth = 2; c.strokeRect(m + 9, m + 9, W - 2 * m - 18, H - 2 * m - 18); c.lineWidth = 4;
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) { c.save(); c.translate(x, y); c.scale(sx, sy); c.beginPath(); c.moveTo(k + 24, 32); c.lineTo(32, 32); c.lineTo(32, k + 24); c.moveTo(44, 44); c.lineTo(k, 44); c.lineTo(k, k - 12); c.lineTo(58, k - 12); c.moveTo(44, 44); c.lineTo(44, k); c.stroke(); c.restore(); } });
  frame.material.needsUpdate = true; if (old) old.dispose();
}

// chips that fly off a match, and the ring
const CH_N = 260, chips = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.11), new THREE.MeshStandardMaterial({ roughness: .25 }), CH_N), cp = [], dm = new THREE.Object3D(); chips.frustumCulled = false; scene.add(chips);
for (let i = 0; i < CH_N; i++) { cp.push({ t: 9, life: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, s: 0 }); dm.scale.setScalar(0); dm.updateMatrix(); chips.setMatrixAt(i, dm.matrix); chips.setColorAt(i, new THREE.Color('#fff')); }
let ci = 0; const burst = (at, n, power) => { const cols = [S.front, S.back, S.ui[4], S.r].map(c => new THREE.Color(c)); for (let i = 0; i < n; i++) { const c = cp[ci]; c.t = 0; c.life = rnd(1, .5); c.p.copy(at); const a = rnd(TAU), u = rnd(1, .2); c.v.set(Math.cos(a) * power * u, rnd(power * 1.3, power * .2), Math.sin(a) * power * u); c.r = rnd(12, -12); c.s = rnd(1.5, .5); chips.setColorAt(ci, pick(cols)); ci = (ci + 1) % CH_N; } chips.instanceColor.needsUpdate = true; };
const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return m; }); let ri = 0;

/* ---------- camera ---------- */
const view = { az: 0, pol: .5, zoom: 1, x: 0, z: 0 }, now = { ...view }; let dist = 40, kick = 0, VW = 1, VH = 1;
const home = () => { Object.assign(view, { az: 0, pol: VW < VH ? .3 : .46, zoom: 1, x: 0, z: 0 }); $('reset').hidden = true; };
const place = d => { cam.position.set(now.x + Math.sin(now.az) * Math.sin(now.pol) * d, L.d * TD * .4 + Math.cos(now.pol) * d, now.z + Math.cos(now.az) * Math.sin(now.pol) * d); cam.lookAt(now.x, L.d * TD * .4, now.z); cam.updateMatrixWorld(); };
const v3 = new THREE.Vector3();
function fit() {
  const gl = $('gl'), pad = getComputedStyle($('shade')), px = k => parseFloat(pad[k]), t = $('top').offsetHeight + 4, b = px('paddingBottom'); VW = gl.clientWidth; VH = gl.clientHeight; R.setSize(VW, VH, false); cam.aspect = VW / VH; cam.setViewOffset(VW, VH, 0, 0, VW, VH);
  const keep = { ...now }; Object.assign(now, { az: 0, pol: VW < VH ? .3 : .46, x: 0, z: 0 }); let lo = 10, hi = 160; const w = L.w * TW / 4 + .35, h = L.h * TH / 4 + .95, mx = 1 - 2 * Math.max(px('paddingLeft'), px('paddingRight')) / VW, my = (VH - t - b) / VH, off = (b - t) / VH; let mid = 0;
  for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2; place(d); let ok = true, y0 = 9, y1 = -9; for (const x of [-w, w]) for (const z of [-h, h]) for (const y of [0, 2 * TD]) { v3.set(x, y, z).project(cam); if (Math.abs(v3.x) > mx) ok = false; y0 = Math.min(y0, v3.y); y1 = Math.max(y1, v3.y); } if (y1 - y0 > 2 * my) ok = false; mid = (y0 + y1) / 2; ok ? hi = d : lo = d; }
  // Perspective puts the table's centre above the middle of what is seen, so centre the outline instead.
  cam.setViewOffset(VW, VH, 0, (off - mid) * VH / 2, VW, VH);
  dist = hi; Object.assign(now, keep); dirty = 3;
}

/* ---------- animation ---------- */
let dirty = 3, shadowDirty = true, tweens = [], dance = 0;
const tween = (dur, f, done, wait = 0, own = null) => tweens.push({ t: -wait, dur: RM ? Math.min(dur, .12) : dur, f, done, own });
const ease = t => 1 - (1 - t) ** 3, inq = t => t * t * t, smooth = t => t * t * (3 - 2 * t);
let last = 0, clock = 0;
function tick(ms) {
  requestAnimationFrame(tick); const dt = Math.min(.04, (ms - last) / 1000 || 0); last = ms; step(dt); }
function step(dt) {
  clock += dt; if (running && !document.hidden && !$('veil').classList.contains('on')) { const a = secs | 0; secs += dt; if ((secs | 0) !== a) $('time').textContent = fmt(secs); }
  let act = false;
  const cur = tweens; tweens = []; for (const w of cur) { w.t += dt; if (w.t < 0) { tweens.push(w); act = true; continue; } const u = Math.min(1, w.t / w.dur); w.f(u); if (u < 1) tweens.push(w); else if (w.done) w.done(); act = shadowDirty = true; }
  for (const T of tiles) { if (!T.m.visible || T.flying) continue; const i = T.i;
    const a = (T.want - T.lift) * 420 - T.vel * 22; if (Math.abs(T.want - T.lift) > .002 || Math.abs(T.vel) > .02) { T.vel += a * dt; T.lift += T.vel * dt; if (T.lift < 0) { T.lift = 0; T.vel *= -.3; } act = shadowDirty = true; } else { T.lift = T.want; T.vel = 0; }
    if (T.shake > 0) { T.shake = Math.max(0, T.shake - dt * 2.6); act = shadowDirty = true; }
    T.m.position.set(T.home.x + Math.sin(T.shake * 32) * T.shake * .11, T.home.y + T.lift, T.home.z); T.m.rotation.set(T.lift * .1, 0, Math.sin(T.shake * 32) * T.shake * .05);
    const s = opt.dim && !T.free ? .66 : 1; if (Math.abs(s - T.shade) > .004) { T.shade += (s - T.shade) * Math.min(1, dt * 9); act = true; }
    let g = T.glowWant; if (g && g < 1) g *= .65 + .35 * Math.sin(clock * 7); if (T.glowWant && T.glowWant < 1) act = true; if (Math.abs(g - T.glow) > .01) { T.glow += (g - T.glow) * Math.min(1, dt * 16); act = true; }
    T.m.material.color.setScalar(T.shade); T.m.material.emissive.set(S.ui[4]).multiplyScalar(T.glow * .42); }
  let any = false; for (let i = 0; i < CH_N; i++) { const c = cp[i]; if (c.t > c.life) continue; any = true; c.t += dt; c.v.y -= 24 * dt; c.p.addScaledVector(c.v, dt); if (c.p.y < .1) { c.p.y = .1; c.v.y *= -.4; c.v.x *= .7; c.v.z *= .7; } dm.position.copy(c.p); dm.rotation.set(c.r * c.t, c.r * c.t * .7, 0); dm.scale.setScalar(c.t >= c.life ? 0 : c.s * (1 - (c.t / c.life) ** 3)); dm.updateMatrix(); chips.setMatrixAt(i, dm.matrix); }
  if (any) { chips.instanceMatrix.needsUpdate = true; act = true; }
  if (dance) { dance += dt; act = shadowDirty = true; tiles.forEach((T, i) => { const u = dance * .5 - i * .012, rise = ease(clamp(dance * .7 - i * .004, 0, 1)), a = i * .42 + dance * .8, r = 2 + (i / 144) * Math.min(9, L.w * .42); T.m.visible = rise > 0; T.m.position.set(Math.cos(a) * r, rise * (1 + Math.sin(u * 5) * .7 + (1 - i / 144) * 5) , Math.sin(a) * r * .95); T.m.rotation.set(Math.sin(u * 3) * .4, u * 1.4, Math.cos(u * 3) * .4); T.m.scale.setScalar(rise); }); if (Math.random() < dt * 2.4) burst(v3.set(rnd(7, -7), rnd(7, 3), rnd(5, -5)), 22, 5); }
  if (kick) { kick *= Math.exp(-dt * 9); if (kick < .004) kick = 0; act = true; }
  for (const k in view) { const d = view[k] - now[k]; if (Math.abs(d) > .0006) { now[k] += d * Math.min(1, dt * 11); act = true; } else now[k] = view[k]; }
  if (act) dirty = 2; if (dirty > 0) { dirty--; place(dist / now.zoom * (1 - kick * .02)); if (shadowDirty) { R.shadowMap.needsUpdate = true; shadowDirty = false; } R.render(scene, cam); }
}

/* ---------- rules ---------- */
const free = i => isFree(L.slots, on, i), freeList = o => { const r = []; for (let i = 0; i < 144; i++) if (isFree(L.slots, o, i)) r.push(i); return r; };
// Deal by taking the full stack apart two free slots at a time, so each deal has a solution.
function assign(o, pairs) {
  for (let tr = 0; tr < 400; tr++) { const s = o.slice(), res = Array(144).fill(-1); let ok = true; mix(pairs);
    for (const [a, b] of pairs) { const f = freeList(s); if (f.length < 2) { ok = false; break; } mix(f); if (Math.random() < .6) f.sort((p, q) => L.slots[q].z - L.slots[p].z); res[f[0]] = a; res[f[1]] = b; s[f[0]] = s[f[1]] = false; }
    if (ok) return res; } return null; }
const moves = o => { const m = {}, r = []; for (const i of freeList(o)) { const f = family(kinds[i]); (m[f] = m[f] || []).push(i); } for (const f in m) for (let a = 0; a < m[f].length; a++) for (let b = a + 1; b < m[f].length; b++) r.push([m[f][a], m[f][b]]); return r; };
// Look for a full solution by random play; its first pair is a safe hint.
function solve() { const end = performance.now() + 140; do { const o = on.slice(); let start = null, m; while ((m = moves(o)).length) { const p = pick(m); start = start || p; o[p[0]] = o[p[1]] = false; } if (!o.some(Boolean)) return start; } while (performance.now() < end); return null; }

/* ---------- play ---------- */
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state())); } catch (e) {} };
const state = () => ({ opt, best, game: won ? null : { l: L.id, kinds, first, hist, secs, helped, topChain } });
const toast = (s, ms = 1900) => { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms); };
function hud() { const n = on.filter(Boolean).length; $('left').textContent = n; $('free').textContent = moves(on).length; $('time').textContent = fmt(secs); $('lname').textContent = L.name; $('undo').disabled = !hist.length || won; $('hint').disabled = $('shuf').disabled = won; tiles.forEach(T => T.free = free(T.i)); dirty = 3; }
const clearMarks = () => tiles.forEach(T => { T.want = 0; T.glowWant = 0; }), unpick = () => { clearMarks(); sel = -1; };
function skin(i) { const T = tiles[i], m = T.m.material; T.m.geometry = geos[kinds[i]]; const need = !m.map; m.map = texFor(S); m.roughness = S.rough; m.envMapIntensity = S.id === 'lacquer' ? .9 : .5; if (need) m.needsUpdate = true; }
function setHomes() { tiles.forEach((T, i) => { const s = L.slots[i]; T.home.set((s.x + 1 - L.w / 2) * TW / 2, s.z * TD + TD / 2, (s.y + 1 - L.h / 2) * TH / 2); }); }
function rest(T) { T.flying = false; T.m.scale.setScalar(1); T.lift = T.vel = T.want = T.glowWant = T.shake = 0; }
function start(game) { // game: a saved one, or nothing for a new deal
  tweens = []; dance = 0; won = false; sel = -1; chain = 0; running = false; busy = true; close();
  if (game) { ({ kinds, first, hist, secs, helped, topChain = 0 } = game); }
  else { const p = []; for (let k = 0; k < 34; k++) p.push([k, k], [k, k]); for (const b of [34, 38]) { const q = mix([0, 1, 2, 3]); p.push([b + q[0], b + q[1]], [b + q[2], b + q[3]]); } kinds = assign(Array(144).fill(true), p); first = kinds.slice(); hist = []; secs = 0; helped = false; topChain = 0; }
  on = Array(144).fill(true); hist.forEach(h => { if (h.length === 2) on[h[0]] = on[h[1]] = false; });
  setHomes(); dressFrame(); home(); fit();
  let end = 0; tiles.forEach((T, i) => { skin(i); rest(T); T.m.visible = false; if (!on[i]) return; T.flying = true; T.shade = 1; const s = L.slots[i], wait = RM ? 0 : s.z * .2 + (s.x + s.y) * .011 + rnd(.08), rx = rnd(1, -1), rz = rnd(1, -1); end = Math.max(end, wait);
    tween(.36, u => { T.m.visible = true; const e = inq(u); T.m.position.set(T.home.x, T.home.y + (1 - e) * 13, T.home.z - (1 - e) * 3); T.m.rotation.set(rx * (1 - e), 0, rz * (1 - e)); }, () => { T.flying = false; T.vel = 2.2; if (i % 4 === 0) clack(.16, 1.1 - s.z * .06); }, wait); });
  tween(.05, () => {}, () => { busy = false; }, end + .3); hud(); save();
}
const setLayout = l => { L = l; };
function tap(i) {
  if (busy || won) return; const T = tiles[i];
  if (!T.free) { T.shake = 1; thud(); buzz(12); const s = L.slots[i], why = s.up.some(j => on[j]) ? s.up : [...s.l, ...s.r]; why.forEach(j => { if (on[j] && j !== sel) { tiles[j].glowWant = 1; setTimeout(() => { if (j !== sel) tiles[j].glowWant = 0; }, 260); } }); return; }
  running = true;
  if (sel === i) { unpick(); clack(.22, .8); return; }
  if (sel >= 0 && family(kinds[sel]) === family(kinds[i])) return match(sel, i);
  unpick(); sel = i; T.want = .5; T.glowWant = 1; clack(.34, 1.12); buzz(6);
}
function match(a, b) {
  unpick(); on[a] = on[b] = false; hist.push([a, b]); chain = clock - chainAt < 6 ? chain + 1 : 1; chainAt = clock; topChain = Math.max(topChain, chain);
  const c = chain, A = tiles[a], B = tiles[b], [l, r] = A.home.x <= B.home.x ? [A, B] : [B, A], mid = new THREE.Vector3().addVectors(A.home, B.home).multiplyScalar(.5); mid.y = Math.max(A.home.y, B.home.y, L.d * TD * .7) + 2.6;
  // face the camera while they meet
  const tilt = now.pol * .7;
  [[l, -1], [r, 1]].forEach(([T, s]) => { T.flying = true; T.glow = 0; T.m.material.color.setScalar(1); T.m.material.emissive.setScalar(0); const p0 = T.m.position.clone(), end = new THREE.Vector3(mid.x + s * TW / 2, mid.y, mid.z);
    tween(.3, u => { const e = u ** 2.4, h = Math.sin(Math.min(1, u * 1.15) * Math.PI / 2); T.m.position.set(p0.x + (end.x + s * 1.5 * Math.sin(u * Math.PI) - p0.x) * e, p0.y + (end.y - p0.y) * h, p0.z + (end.z - p0.z) * e); T.m.rotation.set(tilt * h, 0, -s * .35 * Math.sin(u * Math.PI)); },
      () => tween(.17, u => { T.m.position.x = end.x + s * .17 * Math.sin(u * Math.PI); T.m.rotation.z = s * .06 * Math.sin(u * Math.PI * 2); },
        () => tween(.34, u => { const e = inq(u); T.m.position.set(end.x + (mid.x - end.x) * e * .6, end.y + e * 5, end.z - e * 3); T.m.rotation.set(tilt + e * 4, 0, 0); T.m.scale.setScalar(1 - e); }, () => { if (!on[T.i]) T.m.visible = false; T.flying = false; T.m.scale.setScalar(1); }, 0, T), 0, T), 0, T); });
  tween(.01, () => {}, () => { clack(.75, 1 + Math.min(c, 8) * .02); clack(.35, 1.3, .035); note(c - 1); if (c > 2) note(c + 1, .07, .1); buzz(c > 2 ? [14, 30, 14] : 16); kick = RM ? 0 : 1; if (!RM) burst(mid, Math.min(60, 14 + c * 5), 4.5 + Math.min(c, 8) * .45);
    const g = rings[ri = (ri + 1) % 3]; g.visible = true; g.position.copy(mid); g.quaternion.copy(cam.quaternion); g.material.color.set(S.ui[4]); tween(.42, u => { g.scale.setScalar(.8 + ease(u) * (2 + Math.min(c, 8) * .25)); g.material.opacity = .85 * (1 - u); }, () => g.visible = false);
    if (c > 1) { const p = mid.clone().project(cam), el = $('chain'); el.textContent = c + ' in a row'; const x = clamp((p.x + 1) / 2 * VW, 90, VW - 90), y = Math.max(110, (1 - p.y) / 2 * VH - 50); el.getAnimations().forEach(q => q.cancel()); const at = `translate(${x}px,${y}px) translate(-50%,-50%) `; el.animate([{ opacity: 0, transform: at + 'scale(.5)' }, { opacity: 1, transform: at + 'scale(1.15)', offset: .2 }, { opacity: 1, transform: at + 'scale(1)', offset: .6 }, { opacity: 0, transform: at + 'translateY(-30px)' }], { duration: 950 }); }
  }, RM ? .1 : .29);
  hud(); if (!on.some(Boolean)) win(); else { save(); setTimeout(checkStuck, 900); }
}
function checkStuck() { if (won || !on.some(Boolean) || moves(on).length || busy) return; const can = shuffled(); $('stuckp').textContent = can ? `${on.filter(Boolean).length} tiles remain. Shuffle them, or step back and try another pair.` : 'These last tiles sit on top of each other, so a shuffle cannot help. Step back and try another pair.'; $('stucks').hidden = !can; open('stuck'); }
function shuffled() { const by = {}; for (let i = 0; i < 144; i++) if (on[i]) { const f = family(kinds[i]); (by[f] = by[f] || []).push(kinds[i]); } const p = []; for (const f in by) { mix(by[f]); for (let i = 0; i < by[f].length; i += 2) p.push([by[f][i], by[f][i + 1]]); } return assign(on, p); }
function shuffle() { if (busy || won) return; const k = shuffled(); if (!k) return toast('These tiles are stacked too tightly to shuffle. Try undo.'); unpick(); hist.push([kinds.slice()]); helped = true; busy = true; running = true;
  tiles.forEach((T, i) => { if (!on[i]) return; T.flying = true; const w = rnd(.12), a = rnd(TAU); tween(.75, u => { const h = Math.sin(u * Math.PI); T.m.position.set(T.home.x + Math.cos(a) * h * 2.4, T.home.y + h * 3, T.home.z + Math.sin(a) * h * 2.4); T.m.rotation.set(0, 0, smooth(u) * TAU); if (u > .5 && T.sw) { T.sw = 0; kinds[i] = k[i]; skin(i); } }, () => { T.flying = false; T.vel = 1.5; }, w); T.sw = 1; });
  for (let i = 0; i < 26; i++) clack(rnd(.25, .08), rnd(1.2, .8), .1 + i * .027); tween(.05, () => {}, () => { kinds = kinds.map((q, i) => on[i] ? k[i] : q); busy = false; hud(); save(); }, .95); }
function undo() { if (busy || won || !hist.length) return; unpick(); chain = 0; const h = hist.pop();
  if (h.length === 1) { kinds = h[0]; tiles.forEach((T, i) => { if (on[i]) skin(i); }); clack(.5, .9); toast('Shuffle undone'); }
  else h.forEach((i, n) => { const T = tiles[i]; on[i] = true; skin(i); T.sw = 0; tweens = tweens.filter(w => w.own !== T); T.m.visible = true; T.flying = true; T.shade = 1; T.m.scale.setScalar(1); tween(.3, u => { T.m.visible = true; T.m.scale.setScalar(Math.min(1, u * 3)); T.m.position.set(T.home.x, T.home.y + (1 - inq(u)) * 5, T.home.z); T.m.rotation.set(0, 0, 0); }, () => { rest(T); T.vel = 1.5; clack(.4, .95); }, n * .07, T); });
  busy = true; tween(.02, () => {}, () => busy = false, .45); hud(); save(); }
function hint() { if (busy || won) return; const m = moves(on); if (!m.length) return checkStuck(); unpick(); helped = true; running = true; const s = solve(), p = s || pick(m); p.forEach(i => { tiles[i].glowWant = .99; tiles[i].want = .16; }); note(2, 0, .12); toast(s ? 'This pair keeps the board winnable' : 'Here is a pair, but choose with care'); save(); }
function win() { won = true; running = false; const t = Math.floor(secs), old = best[L.id], rec = !old || t < old; if (rec) best[L.id] = Math.max(1, t); const nx = LAYOUTS[(LAYOUTS.indexOf(L) + 1) % LAYOUTS.length]; $('nextb').textContent = 'Next: ' + nx.name;
  $('winp').textContent = `${L.name} in ${fmt(t)}${rec ? ', your best time yet' : `. Your best is ${fmt(old)}`}. Longest run: ${topChain} in a row.${helped ? '' : ' No hints or shuffles used.'}`; hud(); save();
  setTimeout(() => { if (!won) return; for (let i = 0; i < 11; i++) note(i, i * .085, .17); if (!RM) { tiles.forEach(T => { T.flying = true; T.m.material.color.setScalar(1); T.m.material.emissive.setScalar(0); }); dance = .001; } }, 1000);
  setTimeout(() => won && open('win'), RM ? 900 : 4200); }

/* ---------- pointer ---------- */
const ray = new THREE.Raycaster(), pts = new Map(); let drag = null, pinch = null;
function hit(x, y) { ray.setFromCamera(new THREE.Vector2(x / VW * 2 - 1, 1 - y / VH * 2), cam); const h = ray.intersectObjects(tiles.filter(T => on[T.i] && !T.flying).map(T => T.m))[0], i = h ? tiles.findIndex(T => T.m === h.object) : -1; if (i >= 0 && tiles[i].free) return i;
  let b = -1, bd = 15; for (const T of tiles) if (on[T.i] && T.free && !T.flying) { v3.copy(T.m.position); v3.y += TD / 2; v3.project(cam); const hw = TW / 2, dx = Math.abs((v3.x + 1) / 2 * VW - x), dy = Math.abs((1 - v3.y) / 2 * VH - y), px = VH / (2 * Math.tan(cam.fov * Math.PI / 360) * dist / now.zoom); const d = Math.hypot(Math.max(0, dx - hw * px), Math.max(0, dy - TH / 2 * px)); if (d < bd && (i < 0 || d < 6)) { bd = d; b = T.i; } } return b >= 0 ? b : i; }
const el = $('gl');
el.addEventListener('pointerdown', e => { wake(); try { el.setPointerCapture(e.pointerId); } catch (x) {} pts.set(e.pointerId, e); if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, moved: false, btn: e.button, touch: e.pointerType !== 'mouse' }; else { if (drag) drag.moved = true; pinch = null; } });
const limits = () => { view.zoom = clamp(view.zoom, .8, 4.5); view.pol = clamp(view.pol, .02, 1.12); view.az = clamp(view.az, -1.1, 1.1); view.x = clamp(view.x, -L.w * TW / 4, L.w * TW / 4); view.z = clamp(view.z, -L.h * TH / 4, L.h * TH / 4); $('reset').hidden = false; };
const pan = (dx, dy) => { const k = 2 * Math.tan(cam.fov * Math.PI / 360) * dist / view.zoom / VH, c = Math.cos(view.az), s = Math.sin(view.az); dx *= k; dy *= k; view.x -= dx * c + dy * s; view.z -= dy * c - dx * s; };
el.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') el.style.cursor = !busy && hit(e.clientX, e.clientY) >= 0 ? 'pointer' : 'grab'; return; } pts.set(e.pointerId, e);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2; if (pinch) { view.zoom *= d / pinch.d; pan(x - pinch.x, y - pinch.y); limits(); } pinch = { d, x, y }; return; }
  if (!drag) return; if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > (drag.touch ? 11 : 5)) drag.moved = true;
  if (drag.moved && !pinch) { const dx = e.clientX - drag.px, dy = e.clientY - drag.py; if (view.zoom > 1.2 && drag.btn === 0) pan(dx, dy); else { view.az -= dx * .005; view.pol -= dy * .005; } limits(); } drag.px = e.clientX; drag.py = e.clientY; });
const up = e => { if (!pts.delete(e.pointerId)) return; if (e.type === 'pointerup' && drag && !drag.moved && !pts.size) { const i = hit(e.clientX, e.clientY); if (i >= 0) tap(i); else if (sel >= 0) unpick(); } if (!pts.size) { drag = null; pinch = null; } else pinch = null; };
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
el.addEventListener('wheel', e => { e.preventDefault(); view.zoom *= Math.exp(-e.deltaY * .0015); limits(); }, { passive: false });
$('reset').onclick = home;
// Not the resize event: on rotation iOS fires it while sizes are still partly those of the old orientation.
// Drawing at once avoids a blank frame, as resizing clears the canvas.
const sized = new ResizeObserver(() => { if (!kinds.length) return; fit(); if ($('reset').hidden) home(); step(0); }); sized.observe(el); sized.observe($('top'));
// Rotating back to portrait leaves an iOS home screen app scrolled by the status bar's height. Nothing looks different,
// but buttons then respond that far above where they are drawn.
addEventListener('scroll', () => scrollTo(0, 0));
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); dirty = 3; });
addEventListener('keydown', e => { if (e.key === 'Escape' && !won) close(); if (e.target.closest('.sheet') || $('veil').classList.contains('on') || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'u' || (k === 'z' && (e.metaKey || e.ctrlKey))) undo(); else if (k === 'h' && !e.metaKey) hint(); });

/* ---------- panels ---------- */
function open(id) { document.querySelectorAll('.sheet').forEach(s => s.classList.toggle('on', s.id === 's-' + id)); $('veil').classList.add('on'); const b = $('s-' + id).querySelector('button'); b && b.focus({ preventScroll: true }); if (id === 'lay') drawLays(); if (id === 'set') drawSets(); }
function close() { $('veil').classList.remove('on'); }
$('veil').addEventListener('click', e => { if (e.target.closest('.x') || (e.target === $('veil') && !won && !$('s-stuck').classList.contains('on'))) { close(); if (won) open('win'); } });
function drawLays() {
  $('lays').innerHTML = LAYOUTS.map((l, i) => `<button class="card" data-l="${i}" aria-pressed="${l === L}"><canvas width="280" height="200"></canvas>${l.name}<small>${best[l.id] ? 'Best ' + fmt(best[l.id]) : 'Not cleared yet'}</small></button>`).join('');
  document.querySelectorAll('[data-l] canvas').forEach((cv, i) => { const l = LAYOUTS[i], c = cv.getContext('2d'), k = Math.min(252 / (l.w * .75), 160 / l.h), w = 1.5 * k, h = 2 * k, d = .55 * k, ox = 140 - l.w * .75 * k / 2, oy = 106 - l.h * k / 2 + l.d * d / 3;
    for (const s of l.slots) { const x = ox + s.x * w / 2, y = oy + s.y * h / 2 - s.z * d; c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + d * .5, y + d * .6, w, h); c.fillStyle = S.back2; c.beginPath(); c.roundRect(x + .5, y + d * .7, w - 1, h - 1, 2); c.fill(); c.fillStyle = S.front; c.beginPath(); c.roundRect(x + .5, y + .5, w - 1, h - 1, 2); c.fill(); c.fillStyle = `rgba(${S.id === 'lacquer' ? '255,220,150' : '0,0,0'},${S.id === 'lacquer' ? s.z * .09 : .2 - s.z * .045})`; c.fill(); if (S.id === 'lacquer') { c.strokeStyle = 'rgba(243,197,94,.45)'; c.lineWidth = 1; c.stroke(); } } });
}
$('lays').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { setLayout(LAYOUTS[b.dataset.l]); start(); } };
function drawSets() {
  $('setl').innerHTML = SETS.map((s, i) => `<button class="card" data-s="${i}" aria-pressed="${s === S}" style="background:${s.ui[0]}"><canvas width="280" height="200"></canvas>${s.name}<small>${s.note}</small></button>`).join('');
  document.querySelectorAll('[data-s] canvas').forEach((cv, i) => { const s = SETS[i], a = atlas(s), c = cv.getContext('2d'); [4, 10, 22, 31, 0, 34].slice(0, 3).forEach((k, n) => { k = [[6, 9, 31], [4, 17, 31], [0, 20, 32], [6, 12, 27], [4, 27, 32]][i][n]; const w = 76, h = 101, x = 16 + n * 86, y = 40; c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.roundRect(x + 8, y + 22, w, h, 10); c.fill(); c.fillStyle = s.back; c.beginPath(); c.roundRect(x, y + 15, w, h, 10); c.fill(); c.fillStyle = s.edge; c.beginPath(); c.roundRect(x, y + 6, w, h, 10); c.fill(); c.save(); c.beginPath(); c.roundRect(x, y, w, h, 10); c.clip(); c.drawImage(a, k % COLS * CW, (k / COLS | 0) * CH, CW, CH, x, y, w, h); c.restore(); }); });
}
$('setl').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; wake(); dress(SETS[b.dataset.s]); close(); for (let i = 0; i < 9; i++) clack(.2, 1 + i * .03, i * .03); if (!RM && !busy) tiles.forEach((T, i) => { if (on[i]) setTimeout(() => { if (on[i]) T.vel = 5; }, L.slots[i].x * 16); }); save(); };
function dress(s) { S = s; opt.set = s.id; const r = document.documentElement.style; ['cloth', 'panel', 'ink', 'soft', 'acc', 'on'].forEach((n, i) => r.setProperty('--' + n, s.ui[i])); document.querySelector('meta[name=theme-color]').content = s.ui[0]; dressCloth(); if (kinds.length) { tiles.forEach((T, i) => skin(i)); dressFrame(); } dirty = 3; }
const flags = () => { $('o-sound').setAttribute('aria-checked', opt.sound); $('o-dim').setAttribute('aria-checked', opt.dim); };
$('o-sound').onclick = () => { opt.sound = !opt.sound; flags(); wake(); clack(.5); save(); }; $('o-dim').onclick = () => { opt.dim = !opt.dim; flags(); dirty = 3; save(); };
const act = { new: () => start(), again: () => start({ kinds: first.slice(), first, hist: [], secs: 0, helped: false }), lay: () => open('lay'), shuf: () => { close(); shuffle(); }, undo: () => { close(); undo(); }, hint: () => { close(); hint(); }, set: () => open('set'), next: () => { setLayout(LAYOUTS[(LAYOUTS.indexOf(L) + 1) % LAYOUTS.length]); start(); } };
document.querySelectorAll('[data-do]').forEach(b => b.onclick = () => { wake(); act[b.dataset.do](); });
$('menu').onclick = () => { wake(); open('menu'); };

/* ---------- go ---------- */
flags(); window.claude?.hot?.snapshot(state);
const boot = async d => {
  if (!store.game && d && d.game) store = d;
  await Promise.race([Promise.all([document.fonts.load('900 90px "Noto Serif TC"', '一萬東發春梅'), document.fonts.load('700 90px Figtree', '123')]).catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
  dress(S); const g = store.game, l = g && LAYOUTS.find(q => q.id === g.l); if (l) setLayout(l); start(l && g.kinds && g.kinds.length === 144 ? g : null);
  $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 450); requestAnimationFrame(tick);
};
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
