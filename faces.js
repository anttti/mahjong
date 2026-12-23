// Tile faces are painted on one canvas atlas: 42 kinds + a side strip + a plain cell.
// kinds: 0-8 dots, 9-17 bamboo, 18-26 characters, 27-30 winds, 31-33 dragons, 34-37 flowers, 38-41 seasons
const CW = 192, CH = 256, COLS = 8, ROWS = 6, SIDE = 42, PLAIN = 43;
const CJK = '"Noto Serif TC","Songti TC","Noto Serif CJK TC","Hiragino Mincho ProN",serif';
const SETS = [
  { id: 'ivory', name: 'Ivory and bamboo', note: 'The classic', front: '#fbf3df', edge: '#f0e2c0', back: '#2f7d4f', back2: '#246340', r: '#c3271f', g: '#15703d', b: '#1d4286', k: '#23201c', gold: '#b9821d', rough: .32, metal: 0,
    ui: ['#6d1a1c', '#3d0e12', '#fff3df', '#e9c7ad', '#f3b63f', '#33100a'], line: '#f0b45c' },
  { id: 'jade', name: 'Carved jade', note: 'Cool stone, cut deep', front: '#a9d8b8', edge: '#8cc7a1', back: '#3f8f6c', back2: '#2f7658', r: '#9c1f1c', g: '#0b4a30', b: '#143f63', k: '#0f2f24', gold: '#7c5200', rough: .16, metal: 0,
    ui: ['#3a2338', '#241425', '#f6ecf0', '#d3b7cb', '#8fdcae', '#12301f'], line: '#a9d8b8' },
  { id: 'lacquer', name: 'Black lacquer', note: 'Gold and vermilion', front: '#1b1719', edge: '#241d1f', back: '#b5271d', back2: '#8e1c15', r: '#ff6148', g: '#6fd1a4', b: '#f3c55e', k: '#fbefd4', gold: '#f3c55e', rough: .14, metal: 0,
    ui: ['#b9793a', '#4a2712', '#fff4df', '#f0d0a2', '#ffd36a', '#3a1c08'], line: '#fff0cf' },
  { id: 'clear', name: 'Big numerals', note: 'Easiest to read', front: '#ffffff', edge: '#eef1f4', back: '#e8553a', back2: '#c74129', r: '#d6281e', g: '#0a7d45', b: '#1556b8', k: '#17191d', gold: '#c07800', rough: .4, metal: 0,
    ui: ['#1f6a86', '#103f52', '#f4fbfd', '#b9dbe6', '#ffd24d', '#0c2f3d'], line: '#c8ecf6' },
  { id: 'orchard', name: 'Orchard', note: 'Fruit, leaves and sky', front: '#fff4ec', edge: '#ffe3d3', back: '#f0846c', back2: '#d96a54', r: '#e0402f', g: '#2f8a4a', b: '#2c6fb3', k: '#4a2b22', gold: '#f29a1f', rough: .28, metal: 0,
    ui: ['#175457', '#0c3335', '#f3fbf5', '#b5d8d2', '#ff9d7d', '#3a1409'], line: '#9ed8cc' },
];
const PIPS = { 1: [[.5,.5]], 2: [[.5,.27],[.5,.73]], 3: [[.25,.22],[.5,.5],[.75,.78]], 4: [[.28,.27],[.72,.27],[.28,.73],[.72,.73]], 5: [[.26,.23],[.74,.23],[.5,.5],[.26,.77],[.74,.77]],
  6: [[.3,.21],[.7,.21],[.3,.52],[.7,.52],[.3,.8],[.7,.8]], 7: [[.22,.16],[.5,.26],[.78,.36],[.3,.6],[.7,.6],[.3,.84],[.7,.84]], 8: [[.3,.15],[.7,.15],[.3,.385],[.7,.385],[.3,.62],[.7,.62],[.3,.855],[.7,.855]], 9: [[.21,.2],[.5,.2],[.79,.2],[.21,.5],[.5,.5],[.79,.5],[.21,.8],[.5,.8],[.79,.8]] };
function drawFace(c, S, k) { // draws in a 192x256 box
  const { r, g, b, gold, front } = S, K = S.k, T = Math.PI * 2;
  const circ = (x, y, R, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, R, 0, T); c.fill(); };
  const ring = (x, y, R, w, f) => { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.arc(x, y, R, 0, T); c.stroke(); };
  const at = (x, y, a, f, s = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); f(); c.restore(); };
  const petals = (x, y, n, R, w, f) => { for (let i = 0; i < n; i++) at(x, y, i / n * T, () => { c.fillStyle = f; c.beginPath(); c.ellipse(0, -R * .58, w, R * .46, 0, 0, T); c.fill(); }); };
  const text = (s, x, y, z, f, font = CJK, w = 900) => { c.fillStyle = f; c.font = `${w} ${z}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); };
  const path = (d, f, st, lw = 6) => { const p = new Path2D(d); if (f) { c.fillStyle = f; c.fill(p); } if (st) { c.strokeStyle = st; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.stroke(p); } };
  const px = p => [16 + p[0] * 160, 14 + p[1] * 228];
  const dot = (x, y, R, f, f2) => { circ(x, y, R, f); ring(x, y, R * .72, R * .1, front); petals(x, y, 6, R * .56, R * .13, front); circ(x, y, R * .2, f2 || front); };
  const stick = (x, y, h, f, a = 0) => at(x, y, a, () => { const w = 9; c.fillStyle = f;
    for (const s of [-1, 1]) { c.beginPath(); c.roundRect(-w, s < 0 ? -h / 2 : 2, w * 2, h / 2 - 2, 6); c.fill(); }
    c.fillRect(-w - 3, -h / 2, w * 2 + 6, 6); c.fillRect(-w - 3, -3.5, w * 2 + 6, 7); c.fillRect(-w - 3, h / 2 - 6, w * 2 + 6, 6);
    c.fillStyle = front; c.fillRect(-2, -h / 2 + 11, 4, h / 2 - 20); c.fillRect(-2, 9, 4, h / 2 - 20); });
  const bird = (body, wing, tail) => {
    path('M96 150C70 190 52 214 34 232M100 154C88 196 80 218 72 240M108 154C110 196 112 216 112 240', 0, tail, 12);
    for (const [x, y] of [[34,232],[72,238],[112,238]]) { circ(x, y, 13, wing); circ(x, y, 6, front); }
    path('M148 62C176 66 180 74 160 80C158 122 130 164 84 166C50 160 40 128 28 92C56 112 78 108 96 92C104 72 118 50 148 62Z', body);
    path('M40 104C62 132 92 136 124 106C120 146 74 160 52 138Z', wing); circ(143, 76, 6, front); path('M128 54C122 40 128 30 138 26M138 54C138 42 144 34 154 32', 0, wing, 6); };
  const leaf = (x, y, s, a, f) => at(x, y, a, () => { path('M0 -30C24 -14 24 14 0 32C-24 14 -24 -14 0 -30Z', f); path('M0 -18V30M0 4L10 -6M0 14L-10 4', 0, front, 3.5); }, s);
  const orange = (x, y, R, f) => { circ(x, y + R * .08, R * .92, f); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(x - R * .35, y - R * .25, R * .2, R * .13, -.7, 0, T); c.fill(); at(x + R * .1, y - R * .82, 1.1, () => { path('M0 8C-10 -4 -6 -20 0 -26C8 -18 10 -4 0 8Z', g); }, R / 34); };
  const n = k % 9 + 1, id = S.id, sz = [0, 74, 50, 36, 36, 33, 31, 27, 25, 25][n];
  if (k < 27) {
    const suit = k / 9 | 0;
    if (id === 'clear') {
      const col = [b, g, r][suit]; text(n, 96, 150, 176, col, 'Figtree,Arial,sans-serif', 700);
      if (suit === 0) for (let i = -1; i < 2; i++) { circ(96 + i * 42, 206, 17, col); circ(96 + i * 42, 206, 7, front); }
      if (suit === 1) for (let i = -1; i < 2; i++) stick(96 + i * 36, 206, 62, col);
      if (suit === 2) text('萬', 96, 234, 74, col);
      return;
    }
    if (id === 'orchard') {
      PIPS[n].forEach((p, i) => { const [x, y] = px(p);
        if (suit === 0) orange(x, y, sz * 1.02, i % 2 && n > 4 ? r : gold);
        if (suit === 1) leaf(x, y, sz / 31, i % 2 ? .35 : -.35, i % 2 && n > 4 ? '#7fae2a' : g);
        if (suit === 2) { petals(x, y, 5, sz * 1.08, sz * .33, i % 2 && n > 4 ? '#7b52b8' : b); circ(x, y, sz * .27, gold); } });
      return;
    }
    if (suit === 0) {
      if (n === 1) { circ(96, 128, 76, g); ring(96, 128, 64, 5, front); petals(96, 128, 12, 60, 8, front); circ(96, 128, 32, r); petals(96, 128, 6, 28, 5, front); circ(96, 128, 7, front); return; }
      const cols = { 2: [g, b], 3: [b, r, g], 4: [b, g, g, b], 5: [b, g, r, g, b], 6: [g, g, r, r, r, r], 7: [g, g, g, r, r, r, r], 8: Array(8).fill(b), 9: [g, g, g, r, r, r, b, b, b] }[n];
      PIPS[n].forEach((p, i) => dot(...px(p), sz, cols[i]));
    } else if (suit === 1) {
      if (n === 1) return bird(g, r, b);
      const X = [40, 96, 152], y2 = [72, 184];
      const s = { 2: [[96,72,b],[96,184,g]], 3: [[96,72,g],[56,184,b],[136,184,b]], 4: [[56,72,b],[136,72,g],[56,184,g],[136,184,b]], 5: [[44,72,g],[148,72,b],[96,128,r],[44,184,b],[148,184,g]],
        6: X.flatMap(x => [[x,72,g],[x,184,b]]), 7: [[96,46,r,60], ...X.flatMap(x => [[x,124,x === 96 ? b : g,68],[x,204,x === 96 ? b : g,68]])],
        8: [[36,72,g],[156,72,g],[74,76,b,94,-.42],[118,76,b,94,.42],[36,184,g],[156,184,g],[74,180,b,94,.42],[118,180,b,94,-.42]], 9: X.flatMap((x, i) => [46,128,210].map(y => [x, y, [g,r,b][i], 70])) }[n];
      s.forEach(([x, y, f, h = 96, a = 0]) => stick(x, y, h, f, a));
    } else { text('一二三四五六七八九'[n - 1], 96, 112, 98, b === gold ? K : b); text('萬', 96, 226, 104, r); }
    return;
  }
  if (k < 31) {
    const i = k - 27;
    if (id === 'clear') { text('ESWN'[i], 96, 166, 170, K, 'Figtree,Arial,sans-serif', 700); at(96, 210, [Math.PI / 2, Math.PI, -Math.PI / 2, 0][i], () => path('M0 -28L24 4H8V28H-8V4H-24Z', gold)); return; }
    if (id === 'orchard') {
      if (i === 0) { for (let j = 0; j < 12; j++) at(96, 128, j / 12 * T, () => path('M-10 -56L0 -88L10 -56Z', gold)); circ(96, 128, 48, r); }
      if (i === 1) path('M124 46A84 84 0 1 0 160 176A72 72 0 0 1 124 46Z', '#7b52b8');
      if (i === 2) { circ(66, 134, 34, b); circ(112, 112, 44, b); circ(142, 140, 28, b); c.fillStyle = b; c.fillRect(62, 134, 84, 34); for (const x of [66, 100, 134]) path(`M${x} 186L${x - 10} 212`, 0, b, 10); }
      if (i === 3) path('M96 42L119 100L180 104L133 143L149 204L96 170L43 204L59 143L12 104L73 100Z', gold);
      return;
    }
    text('東南西北'[i], 96, 180, 156, K); return;
  }
  if (k < 34) {
    const i = k - 31;
    if (id === 'orchard') {
      if (i === 0) { path('M112 44C80 90 64 120 62 156M112 44C124 92 134 124 136 148', 0, g, 8); circ(60, 178, 36, r); circ(136, 172, 36, r); circ(49, 166, 8, '#ffb3a4'); circ(125, 160, 8, '#ffb3a4'); path('M112 44C140 26 164 38 172 58C148 68 126 62 112 44Z', g); }
      if (i === 1) { path('M96 74C122 74 118 116 142 146C170 188 136 226 96 226C56 226 22 188 50 146C74 116 70 74 96 74Z', '#a9bf2e'); path('M96 76C96 56 102 44 110 34', 0, K, 9); path('M100 58C120 36 146 42 154 54C136 70 114 70 100 58Z', g); }
      if (i === 2) { path('M72 140H120L128 214Q96 230 64 214Z', '#e8c9a8'); path('M14 144C18 78 60 46 96 46C132 46 174 78 178 144C130 158 62 158 14 144Z', '#7b52b8'); circ(62, 104, 13, front); circ(110, 82, 15, front); circ(140, 122, 10, front); }
      return;
    }
    if (i === 0) text('中', 96, 186, 166, r);
    if (i === 1) text('發', 96, 184, 158, g);
    if (i === 2) { c.strokeStyle = b; c.lineWidth = 12; c.strokeRect(32, 34, 128, 188); c.lineWidth = 4; c.strokeRect(48, 50, 96, 156); for (const [x, y] of [[32,34],[160,34],[32,222],[160,222]]) circ(x, y, 13, b); }
    return;
  }
  const i = (k - 34) % 4, fl = k < 38;
  if (id === 'orchard') {
    const col = [r, gold, b, '#7b52b8'][i];
    if (fl) { for (const s of [-1, 1]) { c.save(); c.translate(96, 128); c.scale(s, 1); path('M6 -8C30 -84 88 -78 80 -30C76 -4 40 8 6 4Z', col); path('M6 6C44 8 72 28 60 58C44 84 14 56 6 14Z', col); circ(52, -38, 12, front); circ(40, 40, 8, front); c.restore(); } path('M96 100V176', 0, K, 11); path('M96 100C92 80 84 70 76 64M96 100C100 80 108 70 116 64', 0, K, 4); }
    else bird(col, K, col);
    return;
  }
  const col = fl ? r : g;
  if (fl) {
    path('M96 146C92 124 100 104 90 84', 0, g, 7);
    if (i === 0) { petals(90, 66, 5, 48, 18, r); circ(90, 66, 10, gold); }
    if (i === 1) { petals(90, 66, 3, 52, 12, b); petals(90, 66, 6, 30, 7, gold); }
    if (i === 2) { petals(90, 66, 14, 50, 7, gold); circ(90, 66, 13, r); }
    if (i === 3) for (const [x, a] of [[60,-.9],[84,-.3],[112,.35],[134,.9]]) at(x, 70, a, () => path('M0 -36C14 -10 10 20 0 36C-10 20 -14 -10 0 -36Z', g));
  } else {
    if (i === 0) { petals(96, 70, 5, 50, 20, r); petals(96, 70, 5, 28, 8, front); }
    if (i === 1) { circ(96, 70, 26, r); for (let j = 0; j < 10; j++) at(96, 70, j / 10 * T, () => path('M-6 -34L0 -54L6 -34Z', gold)); }
    if (i === 2) at(96, 72, .3, () => path('M0 -52L14 -24L42 -30L30 -4L46 14L14 18L0 50L-14 18L-46 14L-30 -4L-42 -30L-14 -24Z', gold));
    if (i === 3) for (let j = 0; j < 6; j++) at(96, 70, j / 6 * T, () => path('M0 0V-48M0 -28L-14 -40M0 -28L14 -40', 0, b, 7));
  }
  text((fl ? '梅蘭菊竹' : '春夏秋冬')[i], 96, 226, 92, col); text(i + 1, 164, 52, 38, K, 'Figtree,Arial,sans-serif', 700);
}
const atlases = {};
function atlas(S) {
  if (atlases[S.id]) return atlases[S.id];
  const A = document.createElement('canvas'); A.width = CW * COLS; A.height = CH * ROWS; const c = A.getContext('2d');
  c.fillStyle = S.front; c.fillRect(0, 0, A.width, A.height);
  const g = document.createElement('canvas'); g.width = CW; g.height = CH; const gc = g.getContext('2d');
  const t = document.createElement('canvas'); t.width = CW; t.height = CH; const tc = t.getContext('2d');
  const tint = col => { tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, CW, CH); tc.drawImage(g, 0, 0); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = col; tc.fillRect(0, 0, CW, CH); return t; };
  const dark = S.id === 'lacquer';
  for (let k = 0; k < 42; k++) {
    const x = k % COLS * CW, y = (k / COLS | 0) * CH;
    c.save(); c.beginPath(); c.rect(x, y, CW, CH); c.clip();
    gc.clearRect(0, 0, CW, CH); gc.save(); gc.translate(17, 22); gc.scale(.823, .828); drawFace(gc, S, k); gc.restore();
    // engraved look: lit lower lip, shaded upper lip
    c.globalAlpha = dark ? .3 : .95; c.drawImage(tint('#fff'), x + 1.5, y + 2.5);
    c.globalAlpha = .5; c.drawImage(tint('#000'), x - 1, y - 2); c.globalAlpha = 1; c.drawImage(g, x, y); c.restore();
  }
  // side strip: backing below, face material above, with a dovetailed seam
  const sx = SIDE % COLS * CW, sy = (SIDE / COLS | 0) * CH, cut = CH * .56;
  c.fillStyle = S.edge; c.fillRect(sx, sy, CW, cut);
  c.fillStyle = S.back; c.fillRect(sx, sy + cut, CW, CH - cut);
  c.fillStyle = S.back2; for (let i = 0; i < 9; i++) c.fillRect(sx + i * 22 + 4, sy + cut, 3, CH - cut);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(sx, sy + cut - 2, CW, 4);
  c.fillStyle = S.back; c.fillRect(PLAIN % COLS * CW, (PLAIN / COLS | 0) * CH, CW, CH);
  return atlases[S.id] = A;
}
