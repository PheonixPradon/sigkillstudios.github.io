/* Three levels of Paint Shots for the web page, with the game's own numbers: launch, flight, paint
   shots, slow motion, targets and layouts. The first teaches launching and shooting with the gloved
   hand, the second is the stencil of Wild Cuts
   that brings in the easel crank, the third a turning wall of Golden Hour.
   Everything is worked out on the game's 1920 x 1080 screen, in steps of 1/60 s. */
(() => {
"use strict";
const root = document.getElementById("game");
if (!root) return;
const $ = s => root.querySelector(s);
const cv = $(".cv"), view = $("#play"), ctx = view.getContext("2d");
const elPct = $("#pct"), elBar = $("#bar"), elShots = $("#shots"), elSay = document.getElementById("say");
const bLast = $("#last"), bSound = $("#sound"), bFull = $("#full"), bSlow = $("#slow"), pop = $("#pop");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const W = 1920, H = 1080, DT = 1 / 60, TAU = Math.PI * 2;
const GRAVITY = 980, DAMP = .1, DRAG_MIN = 28, DRAG_MAX = 280, V_MIN = 450, V_MAX = 2600, CURVE = 1.4, PULL_SHOWN = 110;
const TARGET_R = 69.1, BODY_R = 23.4, BODY_HALF = 9.9, SHOT_R = 18, SHOT_V = 3520, SHOTS = 3;
const SLOW = .15, LAST_SHOTS = 3;
const RADIUS = {spray: 33, dash: 43, turner: 30}, TAPS = {brush: SHOTS, spray: 1, dash: 1, turner: 0}, DASH_V = 1700, BURST_R = 220, BURST_REACH = 275;
const HIDE = 3, HIDE_SHOW = 2.3, HAND_SHOTS = 2;

// The layouts, taken over from the game. A turn: launch box [column, row] of the 5 x 5 grid, what a hit
// does (mode), the brush (power) and per target x, y and its area (offset x, y, radius x, y).
const twice = list => ["splash", "reveal"].flatMap(mode => list.map(([cell, ...targets]) => ({cell, mode, power: "brush", targets})));
const LEVELS = [
 {name: "Pastel Dream", art: "img/ps-rain.webp", alt: "rainy evening traffic", miss: 4, lesson: true, turns: twice([
  [[0,3], [560,520,-176,80,555,504], [850,300,-76,-60,274,351], [700,860,-268,-2,623,325]],
  [[4,3], [1360,520,176,-46,555,683], [1070,300,172,-60,410,351], [1220,860,268,-2,623,325]],
  [[2,0], [960,480,0,24,300,215], [960,820,0,44,232,317], [320,300,-26,144,428,641]]])},
 {name: "Wild Cuts", art: "img/ps-gesso.webp", alt: "the octopus", miss: 4, stencil: "img/ps-octopus.webp", film: [169,214,229], crank: [1400,660],
  intro: ["The Easel Crank", "Some parts can only be painted after the easel crank is turned. Hit the crank first!"], turns: [
  // A letter at the end: the target can only be hit while the crank stands on it (A = arm up, B = arm down).
  {cell: [0,2], mode: "coat", power: "brush", targets: [[650,470,-248,-164,581,444], [950,430,-8,-10,240,232,"B"], [1250,480,256,120,598,692,"A"]]},
  {cell: [4,4], mode: "coat", power: "brush", targets: [[1000,690,164,120,538,393,"B"], [760,620,-4,94,214,342,"B"], [530,740,-128,-26,581,530]]},
  {cell: [0,0], mode: "coat", power: "spray", targets: [[990,140,-168,-2,428,206,"A"], [1160,180,334,-18,615,240,"A"], [1080,305,6,25,223,189,"A"]]},
  // Stencil targets: x, y, colour, how far the splash on the sheet and the paint in the cut-outs go.
  {cell: [4,4], mode: "stencil", power: "brush", targets: [[959,156,[226,88,62],170,176,"A"], [705,186,[192,57,43],170,199], [1212,156,[192,57,43],170,174]]},
  {cell: [0,3], mode: "stencil", power: "spray", targets: [[1077,463,[230,126,34],183,240,"B"], [965,678,[155,89,182],175,233,"B"], [834,474,[211,84,0],194,251,"B"]]},
  {cell: [4,1], mode: "stencil", power: "brush", targets: [[683,922,[242,132,130],194,294,"A"], [1234,892,[63,163,77],179,244,"A"], [1045,990,[244,162,97],170,202,"B"]]}]},
 {name: "Golden Hour", art: "img/ps-leaves.webp", alt: "light through leaves", miss: 1, white: true, notes: [5,5,0,0], hint: "Tap the wall to turn it, then launch",
  wall: [960,540,45,400], bars: [[755,185,90,370,[0,-1]], [755,880,90,400,[1,0]], [1165,185,90,370,[0,1]], [1165,880,90,400,[-1,0]], [960,165,90,330,[0,0]], [960,915,90,330,[0,0]], [653.5,353,0,237,[1,1]], [1266.5,353,0,237,[1,1]]], turns: [
  {cell: [0,2], mode: "splash", power: "turner", whole: true, targets: [[854,150,-374,390,510,600]]},
  {cell: [4,2], mode: "splash", power: "turner", whole: true, targets: [[1066,150,374,390,510,600]]},
  {cell: [0,2], mode: "reveal", power: "turner", whole: true, targets: [[854,940,-374,-400,510,600]]},
  {cell: [4,2], mode: "reveal", power: "turner", whole: true, targets: [[1066,940,374,-400,510,600]]}]}];
const RING = ["#e63333","#fa851a","#f7d626","#9edb2e","#2ea84d","#1fc2c2","#3373f2","#9452e0","#f261b3"];
const NOTE = [392,440,523.25,587.33,659.25,783.99,880,1046.5,1174.66];
const SPRAY = ["#ff730d","#f54d08","#ff9414"];
const SPR = {f0:[0,0,189,215,305,346],f3:[191,0,189,215,305,346],f5:[382,0,189,215,305,346],s0:[573,0,176,164,220,205],s1:[751,0,176,164,220,205],s2:[0,217,176,164,220,205],target:[178,217,178,149,357,298],p01:[358,217,258,144,430,240],p08:[618,217,258,144,430,240],p09:[0,383,258,144,430,240],p30:[260,383,258,144,430,240],ball:[520,383,192,132,320,220],c01:[714,383,180,128,300,214],c10:[0,529,180,128,300,214],c22:[182,529,180,128,300,214],c34:[364,529,180,128,300,214],press:[546,529,80,98,194,238],hand:[626,529,80,98,194,238],shot:[708,529,126,59,280,131]};
const IDLE = [["c01",5],["c10",11],["c34",2],["c22",14],["c34",4],["c01",15]], IDLE_LEN = 51 / 12;

const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

/* ---------- the canvas: sheet, paint, revealed painting ---------- */
const BW = 1440, BH = 810, BS = BW / W;
let sprites, sheets, sheet, weave, art = null, base, under, paint, revealed, mix, cut, film, stencil = null;
let baseDirty = true, grid = [], showColors = SPRAY, jobs = [], clear = 0;
const layer = () => { const c = canvas(BW, BH); c.getContext("2d").scale(BS, BS); return c; };

function makeWeave() {
  weave = canvas(BW, BH);
  const c = weave.getContext("2d"); c.drawImage(sheet, 0, 0, BW, BH);
  const d = c.getImageData(0, 0, BW, BH), p = d.data;
  for (let i = 0; i < p.length; i += 4) p[i] = p[i+1] = p[i+2] = Math.min(255, (p[i] + p[i+1] + p[i+2]) / 3 * 1.12);
  c.putImageData(d, 0, 0);
}
function fitArt(img) {           // fills the 16:9 canvas as in the game
  const c = canvas(BW, BH), s = Math.max(BW / img.width, BH / img.height);
  c.getContext("2d").drawImage(img, (BW - img.width * s) / 2, (BH - img.height * s) / 2, img.width * s, img.height * s);
  return c;
}
function hsv(r, g, b) {
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b); let h = 0;
  if (d) h = v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, v ? d / v : 0, v / 255];
}
function fromHsv(h, s, v) {
  const f = n => { const k = (n + h * 6) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))); };
  return `rgb(${f(5)},${f(3)},${f(1)})`;
}
function readColors() {          // the strongest colour in each cell of a 25 x 25 grid
  const n = 25, per = 6, c = canvas(n * per, n * per), x = c.getContext("2d", {willReadFrequently: true});
  x.drawImage(art, 0, 0, n * per, n * per);
  const d = x.getImageData(0, 0, n * per, n * per).data, hues = new Map();
  grid = [];
  for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
    const bins = Array.from({length: 13}, () => [0, 0, 0, 0]);
    for (let y = 0; y < per; y++) for (let k = 0; k < per; k++) {
      const i = ((gy * per + y) * n * per + gx * per + k) * 4, [h, s] = hsv(d[i], d[i+1], d[i+2]);
      const b = bins[s < .12 ? 12 : Math.min(11, Math.floor(h * 12))];
      b[0] += d[i]; b[1] += d[i+1]; b[2] += d[i+2]; b[3]++;
    }
    const b = bins.reduce((a, q) => q[3] > a[3] ? q : a), rgb = [b[0] / b[3], b[1] / b[3], b[2] / b[3]];
    grid.push(`rgb(${rgb.map(Math.round).join()})`);
    const [h, s, v] = hsv(...rgb);
    if (s >= .1 && v >= .12) { const key = Math.floor(h * 24), q = hues.get(key) || [0, 0, 0, 0]; q[0] += h; q[1] += s; q[2] += v; q[3]++; hues.set(key, q); }
  }
  showColors = [...hues.values()].sort((a, b) => Math.sqrt(b[3]) * (.15 + b[1] / b[3]) - Math.sqrt(a[3]) * (.15 + a[1] / a[3])).slice(0, 6)
    .map(q => q.slice(0, 3).map(v => v / q[3])).sort((a, b) => a[0] - b[0])
    .map(([h, s, v]) => fromHsv(h, clamp(s * 1.6, .5, .88), clamp(.72 + v * .3, .78, 1)));
  if (showColors.length < 3) showColors = SPRAY;
}
const gridColor = (x, y) => grid[clamp(Math.floor(y / H * 25), 0, 24) * 25 + clamp(Math.floor(x / W * 25), 0, 24)];
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(.1, r), 0, TAU); c.fill(); };

function splat(c, x, y, r, col) {
  c.fillStyle = col; dot(c, x, y, r);
  for (let i = 0; i < 2; i++) { const a = rnd(0, TAU); dot(c, x + Math.cos(a) * r * .7, y + Math.sin(a) * r * .7, r * rnd(.4, .65)); }
  if (Math.random() < .35) { const a = rnd(0, TAU), d = r * rnd(1.3, 1.9); dot(c, x + Math.cos(a) * d, y + Math.sin(a) * d, r * rnd(.08, .2)); }
}
function splashPaint(t) {        // a hit in a paint turn: opaque paint over the target's area
  const [rx, ry] = [t.rx, t.ry], core = Math.min(rx, ry), blob = clamp(core * .42, 38, 115), step = blob * .95, blobs = [], extras = [];
  const inside = (x, y, grow) => (t.whole ? Math.max(Math.abs(x - t.cx) / rx, Math.abs(y - t.cy) / ry) : Math.hypot((x - t.cx) / rx, (y - t.cy) / ry)) <= 1 + grow;
  for (let y = t.cy - ry * 1.22; y <= t.cy + ry * 1.22; y += step) for (let x = t.cx - rx * 1.22; x <= t.cx + rx * 1.22; x += step) {
    const px = x + rnd(-.35, .35) * step, py = y + rnd(-.35, .35) * step;
    if (px < -120 || py < -120 || px > W + 120 || py > H + 120 || !inside(px, py, .22 * rnd(.1, 1.5))) continue;
    blobs.push({x: px, y: py, r: blob * rnd(.75, 1.15), c: gridColor(px, py), d: Math.hypot(px - t.x, py - t.y)});
  }
  [...blobs].sort((a, b) => b.y - a.y).slice(0, 5).forEach(b => { if (Math.random() < .75) extras.push({x: b.x + rnd(-.6, .6) * blob, y: b.y + blob * .6, len: rnd(50, 170), w: rnd(12, 26), c: b.c}); });
  for (let i = 0; i < 14; i++) { const x = t.cx + rnd(-1.66, 1.66) * rx, y = t.cy + rnd(-1.66, 1.66) * ry; if (!inside(x, y, .22)) extras.push({x, y, r: rnd(6, 20), c: gridColor(x, y)}); }
  blobs.sort((a, b) => a.d - b.d);
  const far = blobs.length ? blobs[blobs.length - 1].d : 1, c = paint.getContext("2d");
  let next = 0;
  jobs.push({age: 0, run(dt) {
    this.age += dt; const front = far * (1 - (1 - clamp(this.age / .7, 0, 1)) ** 2);
    while (next < blobs.length && blobs[next].d <= front + .01) { const b = blobs[next++]; splat(c, b.x, b.y, b.r, b.c); }
    baseDirty = true;
    if (next < blobs.length && this.age < .8) return true;
    for (const e of extras) if (e.len) { c.strokeStyle = e.c; c.lineWidth = e.w; c.lineCap = "round"; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x, e.y + e.len); c.stroke(); splat(c, e.x, e.y + e.len, e.w * .7, e.c); } else splat(c, e.x, e.y, e.r, e.c);
    return false;
  }});
}
function wobble(n) {             // a closed ragged line, 0..1 at every angle
  const w = [3, 5, 8, 13].map((f, i) => [f, rnd(0, TAU), [.4, .28, .2, .12][i]]);
  return Array.from({length: n}, (_, i) => .5 + .5 * w.reduce((s, [f, p, a]) => s + a * Math.sin(f * i / n * TAU + p), 0));
}
function revealArea(t) {         // a hit in a reveal turn: the painting floods out from the target
  const n = 120, edge = wobble(n), front = wobble(n), c = revealed.getContext("2d");
  const far = Math.hypot(Math.abs(t.x - t.cx) + t.rx, Math.abs(t.y - t.cy) + t.ry) + 170;
  const flecks = Array.from({length: 12}, () => { const a = rnd(0, TAU), k = rnd(90, 170); return [t.cx + Math.cos(a) * (t.rx + k), t.cy + Math.sin(a) * (t.ry + k), rnd(6, 20)]; });
  const ring = (x, y, rx, ry, w, grow, square) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU, g = w[i] * grow, u = Math.cos(a), v = Math.sin(a), q = square ? 1 / Math.max(Math.abs(u), Math.abs(v)) : 1; c.lineTo(x + u * q * (rx + g), y + v * q * (ry + g)); } c.closePath(); };
  jobs.push({age: 0, run(dt) {
    this.age += dt; const k = clamp(this.age / .9, 0, 1), reach = far * (1 - (1 - k) ** 2);
    c.save(); ring(t.cx, t.cy, t.rx, t.ry, edge, 85, t.whole); c.clip(); ring(t.x, t.y, reach, reach, front, 70); c.clip(); c.drawImage(art, 0, 0, W, H); c.restore();
    if (k < 1) return true;
    c.save(); c.beginPath(); for (const [x, y, r] of flecks) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.clip(); c.drawImage(art, 0, 0, W, H); c.restore();
    return false;
  }});
}
function mixBase() {             // paint takes on the weave of the canvas
  const m = mix.getContext("2d"), b = base.getContext("2d");
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.globalCompositeOperation = "source-over"; m.clearRect(0, 0, BW, BH); m.drawImage(under, 0, 0); m.drawImage(paint, 0, 0);
  m.globalCompositeOperation = "source-atop"; m.fillStyle = "#000"; m.globalCompositeOperation = "multiply"; m.drawImage(weave, 0, 0);
  m.globalCompositeOperation = "destination-in"; m.drawImage(paint, 0, 0);
  b.setTransform(1, 0, 0, 1, 0, 0); b.drawImage(sheet, 0, 0, BW, BH); b.drawImage(under, 0, 0); b.drawImage(mix, 0, 0);
  baseDirty = false;
}

/* ---------- the stencil of Wild Cuts ---------- */
// The picture holds the cut-outs (red) and which target paints which piece (green, 16 a target).
function readStencil(img) {
  const c = canvas(BW, BH), x = c.getContext("2d", {willReadFrequently: true}); x.drawImage(img, 0, 0, BW, BH);
  const p = x.getImageData(0, 0, BW, BH).data, n = BW * BH, cover = new Uint8Array(n), owner = new Uint8Array(n);
  for (let i = 0; i < n; i++) { cover[i] = p[i * 4]; owner[i] = Math.round(p[i * 4 + 1] / 16); }
  stencil = {cover, owner, sheet: null, holes: pieces([0,0,0], 0, cover, owner)};
  stencil.shade = canvas(BW, BH); const s = stencil.shade.getContext("2d");
  s.globalAlpha = .26; s.drawImage(stencil.holes, 0, 0); s.globalAlpha = 1; s.globalCompositeOperation = "destination-out"; s.drawImage(stencil.holes, 5 * BS, 7 * BS);
}
function pieces([r, g, b], who, cover, owner) {   // the cut-outs of one target (0 = all) in one colour
  const c = canvas(BW, BH), x = c.getContext("2d"), d = x.createImageData(BW, BH), p = d.data;
  for (let i = 0; i < cover.length; i++) if (cover[i] && (!who || owner[i] === who)) { const k = i * 4; p[k] = r; p[k+1] = g; p[k+2] = b; p[k+3] = cover[i]; }
  x.putImageData(d, 0, 0); return c;
}
function newFilm() {             // a clean sheet with its holes
  const x = film.getContext("2d"); x.clearRect(0, 0, W, H);
  x.fillStyle = `rgb(${lvl().film})`; x.fillRect(0, 0, W, H);
  x.save(); x.globalCompositeOperation = "destination-out"; x.drawImage(stencil.holes, 0, 0, W, H); x.restore();
}
function paintStencil(t) {       // paint floods the target's cut-outs and splashes on the sheet
  const mine = pieces(t.color, t.index + 1, stencil.cover, stencil.owner), n = 90, w = wobble(n), lobes = wobble(n), x = cut.getContext("2d"), f = film.getContext("2d");
  const far = 1.1 * Math.max(900, t.far) + 45, flecks = Array.from({length: 26}, () => { const a = rnd(0, TAU), d = t.reach * rnd(1, 1.3); return [t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, rnd(2.5, 6.5)]; });
  const blob = (c, r) => { c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(t.x + Math.cos(i / n * TAU) * r(i), t.y + Math.sin(i / n * TAU) * r(i)); c.closePath(); };
  jobs.push({age: 0, run(dt) {
    this.age += dt; const front = this.age * 1500, k = 1 - (1 - clamp(this.age / .35, 0, 1)) ** 2;
    x.save(); if (front < far) { blob(x, i => Math.max(0, front + w[i] * 90 - 45)); x.clip(); } x.drawImage(mine, 0, 0, W, H); x.restore();
    f.save(); f.globalCompositeOperation = "source-atop"; f.fillStyle = `rgb(${t.color})`; blob(f, i => t.reach * k * (.72 + .5 * lobes[i])); f.fill();
    if (k === 1) for (const [a, b, r] of flecks) dot(f, a, b, r);
    f.restore(); return front < far;
  }});
}
function drawSheet() {
  const {l, r} = stencil.sheet, c = lvl().film, roll = 68;
  ctx.save(); ctx.beginPath(); ctx.rect(l, -H, r - l, H * 3); ctx.clip(); ctx.drawImage(stencil.shade, 0, 0, W, H); ctx.drawImage(film, 0, 0, W, H); ctx.restore();
  for (const [at, way] of [[r, 1], [l, -1]]) {
    if (at < -roll || at > W + roll) continue;
    const g = ctx.createLinearGradient(at, 0, at + roll * way, 0);
    for (let i = 0; i <= 6; i++) { const q = .62 + .45 * Math.sin(i / 6 * Math.PI); g.addColorStop(i / 6, `rgb(${c.map(v => Math.min(255, Math.round(v * q)))})`); }
    ctx.fillStyle = g; ctx.fillRect(Math.min(at, at + roll * way), 0, roll, H);
    const h = ctx.createLinearGradient(at + roll * way, 0, at + roll * 1.6 * way, 0); h.addColorStop(0, "rgba(0,0,0,.22)"); h.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = h; ctx.fillRect(way > 0 ? at + roll : at - roll * 1.6, 0, roll * .6, H);
  }
}

/* ---------- the easel crank of Wild Cuts ---------- */
// Every brush and every paint shot that touches it swings it once, to the other position.
const CRANK_R = 58, CRANK_BLUE = "#1a9eb3";
let crank = "A", crankPic = null, swing = null;
const locked = (t, at = crank) => !!t.lock && t.lock !== at;
function onCrank(b, r, half, at) {   // half: how far the brush's body reaches up and down from its middle
  const [cx, cy] = lvl().crank, x = b.x - cx, y = b.y - cy, way = at === "A" ? -1 : 1, end = way * CRANK_R * 1.46;
  const rect = (my, w, h) => Math.hypot(Math.max(0, Math.abs(x) - w), Math.max(0, Math.abs(y - my) - h - half)) < r;
  const ball = (my, q) => Math.hypot(x, Math.max(0, Math.abs(y - my) - half)) < r + q;
  return rect(0, CRANK_R * .38, CRANK_R * 1.15) || ball(0, CRANK_R * .83) || rect(end / 2, 6, Math.abs(end) / 2) || ball(end, CRANK_R * .2);
}
function tryCrank(b, r, half) {
  if (!lvl().crank || b.cranked || !onCrank(b, r, half, crank)) return;
  b.cranked = true; const from = swing ? swing.a : crank === "A" ? 0 : Math.PI;
  crank = crank === "A" ? "B" : "A"; swing = {from, to: from + Math.PI, a: from, t: 0}; chime(NOTE[0]);
  for (const t of targets) if (t.lock && !t.hit) t.woke = locked(t) ? 0 : 1e-4;
}
function letter(x, y, r, size, text, ring) {
  const k = clamp(9 * W / (cv.clientWidth || W) / 28, 1, 1.8); r *= k; size *= k;   // readable on a phone too
  ctx.fillStyle = "#fff"; dot(ctx, x, y, r * 1.22); ctx.fillStyle = CRANK_BLUE; dot(ctx, x, y, r);
  if (ring) { ctx.strokeStyle = "#404047"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r * 1.15, 0, TAU); ctx.stroke(); }
  ctx.fillStyle = "#fff"; ctx.font = `700 ${size}px Karla, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x, y + size * .06);
}
function drawCrank(dt) {
  const [x, y] = lvl().crank, r = CRANK_R, half = Math.PI;
  if (swing) { swing.t += dt; swing.a = lerp(swing.from, swing.to, 1 - (1 - clamp(swing.t / .45, 0, 1)) ** 3); if (swing.t >= .45) swing = null; }
  ctx.lineCap = "butt"; ctx.strokeStyle = CRANK_BLUE; ctx.lineWidth = 5; ctx.globalAlpha *= .75; ctx.setLineDash([16, 16]);
  for (const t of open()) if (t.lock) {   // a dashed line to each target it unlocks
    const d = Math.hypot(t.x - x, t.y - y), ux = (t.x - x) / d, uy = (t.y - y) / d; if (d < r * 2.2) continue;
    ctx.beginPath(); ctx.moveTo(x + ux * r * 1.1, y + uy * r * 1.1); ctx.lineTo(t.x - ux * 80, t.y - uy * 80); ctx.stroke();
  }
  ctx.setLineDash([]); ctx.globalAlpha /= .75;
  ctx.fillStyle = "rgba(0,0,0,.2)"; dot(ctx, x, y + 8, r); ctx.drawImage(crankPic, 0, 0, 192, 266, x - 96 * .495, y - 133 * .495, 96, 133);
  for (const [w, c] of [[11, "rgba(255,255,255,.95)"], [5, CRANK_BLUE]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r * .88, 0, TAU); ctx.stroke(); }
  ctx.save(); ctx.translate(x, y); ctx.rotate((swing ? swing.a : crank === "A" ? 0 : half) - half / 2); ctx.scale(.5, .5); ctx.drawImage(crankPic, 194, 0, 234, 53, -25, -26.5, 234, 53); ctx.restore();
  letter(x, y + r * 1.52, r * .3, r * .4, crank);
}

/* ---------- the walls of Golden Hour ---------- */
let notch = 0, turning = null;
const wallAngle = () => lvl().wall[2] - 45 * notch;
function barShape(x, y, deg, length, ends = [1, 1]) {
  const hl = length / 2, ht = 17, m = Math.min(34, hl), a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-hl + (ends[0] > 0 ? m : 0), -ht], [hl - (ends[1] > 0 ? m : 0), -ht], [hl - (ends[1] < 0 ? m : 0), ht], [-hl + (ends[0] < 0 ? m : 0), ht]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
}
const walls = () => lvl().wall ? [barShape(...lvl().wall.slice(0, 2), wallAngle(), lvl().wall[3]), ...lvl().bars.map(b => barShape(...b))] : [];
function bounce(b, r, list) {    // off the nearest side, 0.8 of the speed comes back
  for (const q of list) {
    let best = 1e9, nx = 0, ny = 0, inn = true;
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = q[i], [cx, cy] = q[(i + 1) % 4], ex = cx - ax, ey = cy - ay, wx = b.x - ax, wy = b.y - ay, u = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), d = Math.hypot(wx - u * ex, wy - u * ey);
      if (d < best) { best = d; nx = ax + u * ex; ny = ay + u * ey; }
      if (ex * wy - ey * wx < 0) inn = false;
    }
    if (!inn && best >= r) continue;
    let ux = (b.x - nx) / Math.max(best, 1e-6), uy = (b.y - ny) / Math.max(best, 1e-6); if (inn) { ux = -ux; uy = -uy; best = -best; }
    b.x += ux * (r - best); b.y += uy * (r - best);
    const v = b.vx * ux + b.vy * uy; if (v < 0) { const e = v > -20 ? 1 : 1.8; b.vx -= e * v * ux; b.vy -= e * v * uy; if (v < -60) b.knock = true; }
  }
}
function turnWall() {
  if (!lvl().wall || !(state === "place" || state === "ready")) return;
  turning = {from: turning ? turning.a : wallAngle(), t: 0, a: turning ? turning.a : wallAngle()}; notch++; chime(NOTE[notch % 8]); hud();
}
const PINE = "#deb57d", PINE_LIGHT = "#f2d49e", PINE_DARK = "#9e6e40", PINE_LINE = "#5c381f";
function drawBar(x, y, deg, length, ends = [1, 1]) {
  const q = barShape(0, 0, 0, length, ends), hl = length / 2, path = p => { ctx.beginPath(); p.forEach(([a, b]) => ctx.lineTo(a, b)); ctx.closePath(); }, mid = (a, b) => [lerp(a[0], b[0], .21), lerp(a[1], b[1], .21)];
  const line = (a, b, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); };
  ctx.save(); ctx.translate(x, y); ctx.rotate(deg * Math.PI / 180); ctx.lineJoin = "round"; ctx.lineCap = "butt";
  path(q.map(([a, b]) => [a + 4, b + 6])); ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fill();
  path(q); ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = PINE; ctx.fill();
  const a = mid(q[0], q[3]), b = mid(q[1], q[2]); path([q[0], q[1], b, a]); ctx.fillStyle = PINE_LIGHT; ctx.fill(); line(a, b, 2, PINE_DARK);
  ctx.globalAlpha = .55; ctx.strokeStyle = PINE_DARK; ctx.lineWidth = 1.4;
  for (let r = 0; r < 3; r++) { const yy = -9.9 + 26.9 * (r + .6) / 3.4; ctx.beginPath(); for (let i = 0; i <= 18; i++) { const xx = lerp(-hl + 30, hl - 7, i / 18); ctx.lineTo(xx, yy + Math.sin(xx * .035 + r * 1.7) * 1.6); } ctx.stroke(); }
  ctx.globalAlpha = .7; ctx.fillStyle = PINE_DARK; dot(ctx, hl * .42, 4.2, 4.8); ctx.globalAlpha = 1; ctx.fillStyle = PINE_LINE; dot(ctx, hl * .42, 4.2, 2);
  line(q[0], q[3], 4, PINE_DARK); line(q[1], q[2], 4, PINE_DARK); path(q); ctx.strokeStyle = PINE_LINE; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
}
function turnArrow(x, y, r, w) {
  ctx.strokeStyle = ctx.fillStyle = "#fff"; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, -.4, Math.PI * 1.35); ctx.stroke();
  const a = x + Math.cos(-.4) * r, b = y + Math.sin(-.4) * r, k = r / 24; ctx.beginPath(); ctx.moveTo(a - 11 * k, b + 3 * k); ctx.lineTo(a + 11 * k, b + 5 * k); ctx.lineTo(a + 2 * k, b - 13 * k); ctx.fill();
}
function drawWalls(dt, live) {
  const [x, y, , length] = lvl().wall;
  if (turning) { turning.t += dt; const k = clamp(turning.t / .35, 0, 1) - 1, e = 1 + 2.70158 * k ** 3 + 1.70158 * k * k; turning.a = lerp(turning.from, wallAngle(), e); if (turning.t >= .35) turning = null; }
  for (const b of lvl().bars) drawBar(...b);
  drawBar(x, y, turning ? turning.a : wallAngle(), length);
  ctx.save(); ctx.translate(x, y); ctx.rotate((turning ? turning.a : wallAngle()) * Math.PI / 180);
  ctx.fillStyle = "rgba(0,0,0,.18)"; dot(ctx, 3, 5, 46); ctx.fillStyle = "#fff"; dot(ctx, 0, 0, 46); ctx.fillStyle = live ? "#148c8c" : "#8c8780"; dot(ctx, 0, 0, 41); turnArrow(0, 0, 24, 6); dot(ctx, 0, 0, 9); ctx.restore();
}
function drawNext() {            // where the next target will be, and the box it is shot from
  const n = lvl().turns[turn + 1]; if (!n) return;
  const [x, y] = n.targets[0], bx = n.cell[0] * 384 + 192, same = n.cell[0] === lvl().turns[turn].cell[0], by = n.cell[1] * 216 + 108 + (same ? 102 : 0);
  ctx.fillStyle = "rgba(255,255,255,.28)"; dot(ctx, x, y, 66);
  for (const [w, c] of [[9, "rgba(255,255,255,.95)"], [4, "#3d2117"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(x, y, 66, TAU * i / 14, TAU * (i + .55) / 14); ctx.stroke(); } }
  const px = Math.max(30, 13 * W / (cv.clientWidth || W)); ctx.font = `700 ${px}px Gaegu, cursive`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const [a, b, text] of [[x, y, "Next"], [bx, by, "Next: Twist"]]) { const w = ctx.measureText(text).width + 28; ctx.fillStyle = "rgba(255,255,255,.82)"; ctx.fillRect(a - w / 2, b - px * .67, w, px * 1.33); ctx.fillStyle = "#3d2117"; ctx.fillText(text, a, b + 1); }
}

/* ---------- the level ---------- */
let level = 0, turn = 0, targets = [], state = "load", hits = 0, misses = 0, total = 0, lastLeft = LAST_SHOTS, before = null, turnStart = null;
let box = null, rest = null, brush = null, shots = [], drops = [], bursts = [], shotsLeft = SHOTS, slowOn = true, slowPicked = true;
let press = null, touch = matchMedia("(pointer: coarse)").matches, keys = null, wait = 0, clock = 0, shakeT = 0, shakeA = 0, flown = 0;
let power = "brush", hideT = 0, handT = 0, launches = 0, air = 0, frozen = null, stopAt = 0, clouds = [], stroke = null, rollT = 0, done = 0;
const taught = {};               // brushes whose tap the hand has shown
// Reduced motion leaves out the shaking and the flashes; the rest moves only as the player plays.
let near = false, nearT = null, nearRate = 1, nearClock = 0, hold = 0, zoom = 1, focus = {x: W/2, y: H/2}, show = null;

const lvl = () => LEVELS[level], now = () => lvl().turns[turn], isLast = () => turn === lvl().turns.length - 1;
const open = () => targets.filter(t => !t.hit);
const showing = (t, later = 0) => t.phase < 0 || (hideT + later + t.phase) % HIDE < HIDE_SHOW;
const Tap = () => touch ? "Tap" : "Click";
function say(s) { if (elSay.textContent !== s) elSay.textContent = s; }

const kept = () => stencil ? [paint, under, revealed, cut, film] : [paint, under, revealed];
function copyLayers() { return kept().map(c => { const k = canvas(BW, BH); k.getContext("2d").drawImage(c, 0, 0); return k; }); }
function putLayers(l) { kept().forEach((c, i) => { const x = c.getContext("2d"); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, BW, BH); x.drawImage(l[i], 0, 0); x.restore(); }); baseDirty = true; }

async function startLevel(n) {
  state = "load"; pop.hidden = true; level = n; hud();
  const L = lvl(), [img, holes, pic] = await Promise.all([load(L.art), L.stencil ? load(L.stencil) : null, L.crank ? load("img/ps-crank.webp") : null]);
  if (lvl() !== L || state !== "load") return;
  crankPic = pic; crank = "A"; swing = null; art = fitArt(img); readColors(); sheet = L.white ? sheets[1] : sheets[0]; makeWeave(); stencil = null;
  for (const c of [paint, under, revealed, cut, film]) c.getContext("2d").clearRect(0, 0, W, H);
  if (holes) { readStencil(holes); newFilm(); showColors = [...new Set(L.turns.filter(t => t.mode === "stencil").flatMap(t => t.targets.map(q => `rgb(${q[2]})`)))]; }
  baseDirty = true; hits = misses = launches = notch = 0; turning = null; jobs = []; bursts = []; clouds = []; show = null; clear = 0; before = null; lastLeft = LAST_SHOTS;
  total = L.turns.reduce((s, t) => s + t.targets.length, 0);
  startTurn(0);
  if (L.intro) { state = "intro"; card(L.intro[0], "", L.intro[1], ["next"], "start"); hud(); say(L.intro.join(". ")); }
}
function startTurn(n) {
  turn = n;
  const L = lvl(), T = now(), before = L.turns.slice(0, n), first = before.reduce((s, t) => s + t.targets.length, 0), half = L.lesson ? total / 2 : 1e9;
  const index = before.filter(t => t.mode === "stencil").reduce((s, t) => s + t.targets.length, 0);
  power = T.power;
  targets = T.targets.map((q, i) => {
    const t = {x: q[0], y: q[1], hit: false, pop: 0, whole: T.whole, note: L.notes ? L.notes[n] : (first % half + i) % 9, phase: !L.hide ? -1 : power === "brush" ? HIDE * i / T.targets.length : 0};
    return Object.assign(t, T.mode === "stencil" ? {color: q[2], reach: q[3], far: q[4], lock: q[5], index: index + i} : {cx: q[0] + q[2], cy: q[1] + q[3], rx: q[4], ry: q[5], lock: q[6]});
  });
  box = {x: T.cell[0] * 384, y: T.cell[1] * 216, w: 384, h: 216};
  if (stencil) stencil.sheet = T.mode === "stencil" ? {l: -1000, r: 99999} : null;
  rest = brush = press = keys = frozen = stroke = null; shots = []; drops = []; shotsLeft = TAPS[power]; slowOn = slowPicked = true; near = false; hold = 0; zoom = 1; wait = 0;
  state = "place"; flown = air = hideT = handT = done = stopAt = 0;
  turnStart = {turn: n, hits, misses, notch, crank, layers: copyLayers()};
  hud(); tell();
}
const DOES = {splash: "splash the paint", reveal: "uncover the painting", coat: "lay the white coat", stencil: "paint through the stencil"};
function tell() {
  const at = `Shot ${turn + 1} of ${lvl().turns.length}: ${DOES[now().mode]}. `;
  if (frozen) say(frozen.words + ".");
  else if (state === "place") say(at + (lvl().hint ? lvl().hint + "." : "Press inside the box, pull back and let go."));
  else if (state === "ready") say(at + "Aim at the targets and let go.");
  else if (state === "fly") say(power === "turner" ? "Watch it bounce!" : power === "spray" ? (shotsLeft ? Tap() + " to burst Fizz near the targets." : "Splash!") : power === "dash" ? (shotsLeft ? Tap() + " to dash straight ahead." : "Off he goes!") : shotsLeft ? Tap() + (lvl().crank && open().some(t => locked(t)) ? " a target or the crank to throw paint at it." : " a target to throw paint at it.") : "No paint shots left. Watch it fly!");
}
const grab = $("#grab"), picks = [...root.querySelectorAll("[data-level]")];
function hud() {
  const p = Math.round(hits / total * 100) || 0, waiting = state === "place" || state === "ready";
  elPct.textContent = p + "%"; elBar.style.width = p + "%"; elShots.textContent = power === "turner" ? "" : `${{brush: "Shots", spray: "Burst", dash: "Dash"}[power]} x ${shotsLeft}`;
  bLast.disabled = !(before && lastLeft > 0 && waiting);
  bSlow.style.visibility = state === "fly" && shotsLeft > 0 && open().length ? "visible" : "hidden";
  bSlow.textContent = slowPicked ? "Cancel slow motion" : "Enable slow motion";
  // On a phone a finger on the picture scrolls the page, except in the launch box and while the brush flies.
  cv.style.touchAction = state === "fly" || root.classList.contains("full") ? "none" : "pan-y";
  grab.hidden = !waiting;
  if (waiting && box) Object.assign(grab.style, {left: box.x / W * 100 + "%", top: box.y / H * 100 + "%"});
  picks.forEach((b, i) => b.setAttribute("aria-pressed", i === level));
}
function takeBack() {
  if (!before || lastLeft < 1) return;
  const b = before; lastLeft--; before = null; hits = b.hits; misses = b.misses; notch = b.notch; crank = b.crank; turning = swing = null; jobs = []; bursts = []; clouds = []; show = null; clear = 0; pop.hidden = true;
  putLayers(b.layers); startTurn(b.turn);
}
function launchFrom(dir, len) {
  const k = clamp((len - DRAG_MIN) / (DRAG_MAX - DRAG_MIN), 0, 1), v = lerp(V_MIN, V_MAX, k ** CURVE);
  const back = Math.min(len, DRAG_MAX) / DRAG_MAX * PULL_SHOWN;
  const x = rest.x - dir.x * back, y = rest.y - dir.y * back, spin = across(dir) - Math.PI - .32;
  brush = {x, y, px: x, py: y, vx: dir.x * v, vy: dir.y * v, a: Math.atan2(dir.y, dir.x), left: dir.x < 0, spin, rate: Math.sign(dir.x || 1) * v * .008, f: 0};
  press = keys = null; state = "fly"; flown = air = stopAt = 0; slowOn = slowPicked && shotsLeft > 0; launches++;
  if (shotsLeft && power !== "brush" && !taught[power]) stopAt = bestTap();
  hud(); tell();
}
const lesson = () => lvl().lesson && power === "brush" && launches <= HAND_SHOTS && air >= 0;
function act(x, y) {             // a tap in flight
  if (!brush || shotsLeft < 1) return;
  if (lesson() && !frozen && air < .5) return;
  if (frozen) { taught[power] = true; frozen = null; stopAt = 0; air = -1e9; }
  if (power === "brush") throwPaint(x, y); else if (power === "spray") burst(); else dash();
}
function burst() {               // the Spray Can: a cloud that hits everything it touches
  const b = brush, u = under.getContext("2d"), n = 40, a = rnd(0, TAU); shotsLeft = 0; slowOn = false; brush = null;
  u.fillStyle = "#21a8a3"; u.beginPath();
  for (let i = 0; i < n; i++) { const q = i / n * TAU, k = BURST_R * .84 * (.82 + .14 * Math.sin(q * 3 + a) + rnd(-.08, .08) + (Math.random() < .18 ? rnd(.25, .6) : 0)); u.lineTo(b.x + Math.cos(q) * k, b.y + Math.sin(q) * k); }
  u.fill(); for (let i = 0; i < 14; i++) { const q = rnd(0, TAU), d = BURST_R * .84 * rnd(1.05, 1.35); dot(u, b.x + Math.cos(q) * d, b.y + Math.sin(q) * d, rnd(5, 14)); }
  baseDirty = true;
  const some = (n, f) => Array.from({length: n}, () => ({a: rnd(0, TAU), c: MIST[Math.floor(Math.random() * 4)], ...f()}));
  clouds.push({x: b.x, y: b.y, age: 0, puffs: some(26, () => ({d: rnd(.15, .78), r: rnd(.22, .42)})), specks: some(90, () => ({d: Math.sqrt(Math.random()) * 1.05, r: rnd(2, 6.5)}))});
  for (const t of targets) if (!t.hit && showing(t) && !locked(t) && Math.hypot(t.x - b.x, t.y - b.y) < BURST_REACH) hitTarget(t);
  hud(); tell();
}
function dash() {                // the Strongman: straight ahead, no gravity, a stroke of paint behind him
  const v = Math.hypot(brush.vx, brush.vy); if (v < 1) return;
  brush.dash = {x: brush.vx / v, y: brush.vy / v}; shotsLeft = 0; slowOn = false;
  stroke = {x: brush.x, y: brush.y, far: 0, hair: Array.from({length: 24}, (_, i) => ({off: (i + rnd(.1, .9)) / 24 - .5, w: rnd(.03, .065), c: `hsl(${rnd(0, 3)},72%,${rnd(38, 54)}%)`, on: true, left: rnd(30, 220)}))};
  hud(); tell();
}
function paintStroke() {
  const b = brush, d = Math.hypot(b.x - stroke.x, b.y - stroke.y); if (d < 6) return;
  const u = under.getContext("2d"), dry = clamp(stroke.far / 800, 0, 1), nx = -b.dash.y, ny = b.dash.x; u.lineCap = "round";
  for (const h of stroke.hair) {
    h.off = clamp(h.off + rnd(-.004, .004), -.5, .5);
    for (let at = 0; at < d;) {
      const run = Math.min(h.left, d - at), p = k => [lerp(stroke.x, b.x, k) + nx * h.off * 75, lerp(stroke.y, b.y, k) + ny * h.off * 75];
      if (h.on) { u.strokeStyle = h.c; u.lineWidth = h.w * 75; u.beginPath(); u.moveTo(...p(at / d)); u.lineTo(...p((at + run) / d)); u.stroke(); }
      at += run; h.left -= run;
      if (h.left <= .01) { h.on = !h.on; const e = Math.abs(h.off) * 2; h.left = h.on ? rnd(30, 220) * (1 - .65 * dry) * (1 - .5 * e) + 6 : rnd(8, 45) * (.5 + 2 * dry) * (1 + e); }
    }
  }
  stroke.x = b.x; stroke.y = b.y; stroke.far += d; baseDirty = true;
}
function throwPaint(x, y) {
  const d = Math.hypot(x - brush.x, y - brush.y) || 1;
  shots.push({x: brush.x, y: brush.y, px: brush.x, py: brush.y, vx: (x - brush.x) / d * SHOT_V, vy: (y - brush.y) / d * SHOT_V, trail: 0});
  shotsLeft--; if (!shotsLeft) slowOn = false;
  hud(); tell();
}
function hitTarget(t) {
  t.hit = true; t.pop = 1e-4; hits++; if (!(clock - t.rung < .5)) chime(NOTE[t.note]);   // often already on its way, see ringAhead
  bursts.push(makeBurst(t.x, t.y, 240, 22));
  const mode = now().mode;
  if (mode === "splash") { splashPaint(t); shake(8.4); } else if (mode === "stencil") { paintStencil(t); shake(8.4); } else { revealArea(t); shake(14); }
  if (!open().length) {
    slowOn = false;
    if (isLast() && misses <= lvl().miss) { hold = near ? .3 : 0; show = {t: 0, x: t.x, y: t.y, next: 0, fin: 0}; bursts.push(makeBurst(t.x, t.y, 520, 44)); fanfare(); }
  }
  hud();
}
// The computer lets a sound out some time after it is asked for (about 0.05 s, over Bluetooth 0.2 s and more).
// The flight is known, so the note of a target is asked for that much early and is heard as the paint hits.
function ringAhead() {
  if (!soundOn || !audio || audio.state !== "running" || frozen) return;
  const late = soundLag(), r = rate(), n = Math.min(40, Math.ceil(((late + .02) * r + acc) / DT)), damp = 1 / (1 + DAMP * DT);
  if (lesson() && brush && shotsLeft === SHOTS && air < .5 && air + late + .02 >= .5) return;   // the lesson is about to stop the clock
  const ring = (t, k) => { const at = (k * DT - acc) / r - late; if (at < .02) { t.rung = clock; chime(NOTE[t.note], Math.max(0, at)); } };
  const live = open().filter(t => !locked(t) && !(clock - t.rung < .5)); if (!live.length) return;
  const b = brush && {...brush}, list = b && walls(), fly = shots.map(s => ({...s}));
  for (let k = 1; k <= n; k++) {
    if (b && !(stopAt && b.f >= stopAt)) { move(b, list); for (const t of live) if (!(clock - t.rung < .5) && showing(t, k * DT) && touches(b, t)) ring(t, k); }
    for (const s of fly) { s.vx *= damp; s.vy *= damp; s.x += s.vx * DT; s.y += s.vy * DT; for (const t of live) if (!(clock - t.rung < .5) && showing(t, k * DT) && Math.hypot(s.x - t.x, s.y - t.y) < TARGET_R + SHOT_R) ring(t, k); }
  }
}
function shake(a) { if (!calm.matches) { shakeA = a; shakeT = .32; } }
const out = (b, m) => b.x < -m || b.y < -m || b.x > W + m || b.y > H + m;

const across = d => { const a = Math.atan2(d.x, -d.y); return Math.cos(a) < 0 ? a : Math.abs(Math.cos(a)) < .001 ? -Math.PI / 2 : a + Math.PI; };   // the can lies across the pull, cap to the left
function move(b, list) {         // one physics step of the game for a brush
  b.f++;
  if (b.dash) { b.vx = b.dash.x * DASH_V; b.vy = b.dash.y * DASH_V; b.x += b.vx * DT; b.y += b.vy * DT; return; }
  const k = 1 / (1 + DAMP * DT); b.vy += GRAVITY * DT; b.vx *= k; b.vy *= k;
  if (!list.length) { b.x += b.vx * DT; b.y += b.vy * DT; return; }
  for (let i = 0; i < 4; i++) { b.x += b.vx * DT / 4; b.y += b.vy * DT / 4; bounce(b, RADIUS[power], list); }
}
const touches = (b, t) => power === "brush" ? Math.hypot(b.x - t.x, Math.max(0, Math.abs(b.y - t.y) - BODY_HALF)) < TARGET_R + BODY_R : Math.hypot(b.x - t.x, b.y - t.y) < TARGET_R + RADIUS[power];
function trial(tap) {            // how many targets this flight hits when the player taps in step `tap`
  const b = {...brush}, got = new Set(); let at = crank, swung = b.cranked;
  for (let f = 1; f < 200 && !(f > 12 && out(b, 100)); f++) {
    move(b, []);
    if (lvl().crank && !swung && onCrank(b, power === "brush" ? BODY_R : RADIUS[power], power === "brush" ? BODY_HALF : 0, at)) { swung = true; at = at === "A" ? "B" : "A"; }
    const live = open().filter(t => showing(t, f * DT) && !locked(t, at));
    if (f === tap && power === "spray") { live.forEach(t => { if (Math.hypot(b.x - t.x, b.y - t.y) < BURST_REACH - 15) got.add(t); }); break; }
    for (const t of live) if (touches(b, t)) got.add(t);
    if (f === tap) { const v = Math.hypot(b.vx, b.vy); b.dash = {x: b.vx / v, y: b.vy / v}; }
  }
  return got.size;
}
function bestTap() {             // the step in which the hand shows the tap (0 = this flight has none worth showing)
  let most = trial(-1), good = [];
  for (let f = 6; f <= 130; f += 2) { const n = trial(f); if (n > most) { most = n; good = [f]; } else if (n === most && good.length) good.push(f); }
  return good.length ? good[good.length >> 1] : 0;
}
function freeze() {              // time stands still and the gloved hand shows the tap
  let at = {x: brush.x + 12, y: brush.y + 12};
  if (power === "brush") {       // the nearest target the brush will not reach by itself
    const live = open(), b = {...brush}, gap = live.map(() => 1e9); if (!live.length) return;
    for (let f = 0; f < 180; f++) { move(b, []); live.forEach((t, i) => gap[i] = Math.min(gap[i], Math.hypot(b.x - t.x, b.y - t.y))); }
    const far = live.filter((t, i) => gap[i] > 105), d = t => Math.hypot(t.x - brush.x, t.y - brush.y); at = (far.length ? far : live).sort((p, q) => d(p) - d(q))[0];
  }
  frozen = {x: at.x, y: at.y, t: 0, words: Tap() + {brush: " a target to throw paint at it", spray: " to burst Fizz", dash: " to dash straight ahead"}[power]}; tell();
}
function step() {                // one physics step of the game
  flown += DT; hideT += DT;
  const k = 1 / (1 + DAMP * DT);
  if (brush) {
    const b = brush; b.px = b.x; b.py = b.y; b.knock = false; move(b, walls()); if (b.knock) thud();
    if (stroke) paintStroke(); tryCrank(b, power === "brush" ? BODY_R : RADIUS[power], power === "brush" ? BODY_HALF : 0);
    for (const t of targets) if (!t.hit && showing(t) && !locked(t) && touches(b, t)) hitTarget(t);
    b.still = Math.hypot(b.vx, b.vy) < 100 ? (b.still || 0) + DT : 0; done = open().length ? 0 : done + DT;
    if (flown > .2 && out(b, 100) || b.still > 3 || flown > 15 || lvl().wall && done > .8) { brush = null; shotsLeft = 0; slowOn = false; hud(); }
    else if (stopAt && b.f >= stopAt && shotsLeft) freeze();
  }
  for (const s of shots) {
    s.px = s.x; s.py = s.y; s.vx *= k; s.vy *= k; s.x += s.vx * DT; s.y += s.vy * DT;
    tryCrank(s, SHOT_R, 0);
    for (const t of targets) if (!t.hit && showing(t) && !locked(t) && Math.hypot(s.x - t.x, s.y - t.y) < TARGET_R + SHOT_R) hitTarget(t);
    const v = Math.hypot(s.vx, s.vy), ux = s.vx / v, uy = s.vy / v;
    for (s.trail += v * DT; s.trail > 8; s.trail -= 8) {
      const side = rnd(-1, 1) * 11;
      drops.push({x: s.x - ux * s.trail - uy * side, y: s.y - uy * s.trail + ux * side, vx: rnd(-60, 60) + s.vx * .03, vy: rnd(-60, 60) + s.vy * .03, r: Math.random() < .15 ? rnd(5.5, 7.5) : rnd(2.8, 4.8), life: rnd(.04, .3), c: SPRAY[Math.floor(Math.random() * 3)]});
    }
  }
  shots = shots.filter(s => !out(s, 100));
  if (drops.length) {
    const u = under.getContext("2d");
    drops = drops.filter(d => { d.vy += 520 * DT; d.x += d.vx * DT; d.y += d.vy * DT; d.life -= DT; if (d.life > 0) return true; u.fillStyle = d.c; dot(u, d.x, d.y, d.r); baseDirty = true; return false; });
  }
}
function lookAhead() {           // is something about to reach, or just miss, the last target?
  const left = open();
  if (!isLast() || left.length !== 1 || locked(left[0]) || misses > lvl().miss || !slowPicked) return false;
  const t = left[0]; nearT = t; let yes = false;
  for (const b of [...shots, ...(brush ? [brush] : [])]) {
    const g = b === brush && !b.dash ? GRAVITY : 0; let best = Math.hypot(b.x - t.x, b.y - t.y), at = 0; const away = best;
    for (let i = 1; i <= 34; i++) { const s = i / 100, d = Math.hypot(b.x + b.vx * s - t.x, b.y + b.vy * s + g * s * s / 2 - t.y); if (d < best) { best = d; at = s; } }
    if (best - TARGET_R <= 110 && away <= 700 && at > 0 && at < .34) { yes = true; if (!near) nearRate = Math.hypot(b.vx, b.vy) > 2200 ? 8 / 60 : 12 / 60; }
  }
  return yes;
}
function endTurn() {
  misses += open().length; before = turnStart; turnStart = null;
  if (!isLast()) {
    if (lvl().turns[turn + 1].mode === "stencil" && now().mode !== "stencil") { state = "roll"; rollT = 0; targets = []; box = null; stencil.sheet = {l: -1000, r: -80}; hud(); say("Here comes the stencil."); }
    else startTurn(turn + 1);
    return;
  }
  const won = misses <= lvl().miss; state = won ? "won" : "lost"; targets = []; box = null; near = false; rollT = 0; hud(); if (won) { wait = stencil ? 2.2 : 1.6; say(stencil ? "Off comes the stencil!" : "Painting uncovered!"); } else result(false);
}
function card(title, medals, text, buttons, next) {
  pop.querySelector("h3").textContent = title; pop.querySelector(".medals").innerHTML = medals; pop.querySelector("p").textContent = text;
  for (const id of ["undo", "retry", "next"]) $("#" + id).hidden = !buttons.includes(id);
  $("#next").textContent = next; pop.hidden = false; $("#" + buttons[buttons.length - 1]).focus({preventScroll: true});
}
function result(won) {
  const most = lvl().miss, stars = !won ? 0 : misses === 0 ? 3 : misses <= most / 2 || most === 1 ? 2 : 1, more = misses - most, last = level === LEVELS.length - 1;
  const undo = before && lastLeft > 0 && stars < 3 ? ["undo"] : [], over = `${more} more ${more === 1 ? "target" : "targets"} and you clear it.`;
  card(won ? "Congrats!" : "Level Failed", won ? [0, 1, 2].map(i => `<img src="img/ps-star-${i < stars ? "gold" : "empty"}.webp" alt="" style="animation-delay:${.25 + i * .22}s">`).join("") : "",
    won ? `${stars} ${stars === 1 ? "star" : "stars"}. You ${stencil ? "painted" : "uncovered"} ${lvl().alt}.${last ? " The full game comes in January 2027." : ""}` : more <= 4 ? over : `Miss no more than ${most} targets to clear it.`,
    [...undo, ...(won ? ["retry", "next"] : ["retry"])], last ? "back to level 1" : "next level");
  say(won ? (stencil ? "Stencil painted!" : "Painting uncovered!") : more <= 4 ? "So close. Try it again." : "Level failed. Try it again.");
}

/* ---------- drawing ---------- */
function sprite(k, x, y, a, sc, ax, ay, flip) {
  const s = SPR[k]; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(sc, flip ? -sc : sc);
  ctx.drawImage(sprites, s[0], s[1], s[2], s[3], -ax, -ay, s[4], s[5]); ctx.restore();
}
function drawTarget(t) {
  if (t.hit && t.pop > .3) return;
  let sc = 1, a = 0, r = 0;
  if (!t.hit && t.phase >= 0) {  // it flashes, fades to a ghost and comes back
    const q = (hideT + t.phase) % HIDE, left = HIDE_SHOW - q; a = left <= 0 ? .82 : .82 * (1 - Math.min(1, q / .25, left / .25)); if (left > .25 && left < .6) sc = 1 + .12 * Math.sin((.6 - left) / .35 * Math.PI);
  }
  if (!t.hit && locked(t)) a = .55;
  if (!t.hit && t.woke) sc = t.woke < .12 ? 1 + .25 * t.woke / .12 : 1 + .25 * Math.max(0, 1 - (t.woke - .12) / .15);
  if (t.hit) { if (t.pop < .12) sc = 1 + .45 * (1 - (1 - t.pop / .12) ** 3); else { const k = ((t.pop - .12) / .18) ** 3; sc = lerp(1.45, .2, k); a = k; r = .8 * k; } }
  ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(r); ctx.scale(.3 * sc, .3 * sc); ctx.globalAlpha = 1 - a;
  const pulse = .5 + .5 * Math.sin(clock * 3), R = 178.5;
  ctx.fillStyle = "rgba(51,31,26,.28)"; dot(ctx, 0, 14, R + 30);
  ctx.strokeStyle = `rgba(255,214,77,${.35 + .35 * pulse})`; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(0, 0, R + 34 + 10 * pulse, 0, TAU); ctx.stroke();
  ctx.fillStyle = "#4d2e29"; dot(ctx, 0, 0, R + 26); ctx.fillStyle = RING[t.note]; dot(ctx, 0, 0, R + 18); ctx.fillStyle = "#fff7e6"; dot(ctx, 0, 0, R);
  const s = SPR.target; ctx.drawImage(sprites, s[0], s[1], s[2], s[3], -s[4] / 2, -s[5] / 2, s[4], s[5]);
  ctx.restore();
  if (t.lock && !t.hit) letter(t.x + 52, t.y - 52, 20, 28, t.lock, locked(t));
}
function drawBox() {
  const p = .5 + .5 * Math.sin(clock * 3.2), x = box.x + 14, y = box.y + 14, w = box.w - 28, h = box.h - 28;
  ctx.save(); ctx.globalAlpha = press && press.pull || keys ? .55 : 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 36); ctx.fillStyle = `rgba(250,140,107,${.32 + .2 * p})`; ctx.fill();
  ctx.lineWidth = 14; ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.stroke();
  ctx.lineWidth = 8; ctx.strokeStyle = "#db4533"; ctx.setLineDash([22, 14]); ctx.lineDashOffset = -clock * 30; ctx.stroke(); ctx.setLineDash([]);
  if (!rest) { const k = clock * .7 % 1, cx = x + w / 2, cy = y + h / 2; ctx.lineWidth = 6; ctx.strokeStyle = `rgba(255,255,255,${.9 * (1 - k)})`; ctx.beginPath(); ctx.arc(cx, cy, 14 + 60 * k, 0, TAU); ctx.stroke(); ctx.fillStyle = "#db4533"; dot(ctx, cx, cy, 12); }
  ctx.restore();
}
function drawAim(from, dir, len) {   // band, aim dots, pulled brush
  const k = clamp((len - DRAG_MIN) / (DRAG_MAX - DRAG_MIN), 0, 1), back = Math.min(len, DRAG_MAX) / DRAG_MAX * PULL_SHOWN;
  const bx = from.x - dir.x * back, by = from.y - dir.y * back;
  ctx.strokeStyle = "rgba(140,92,82,.55)"; ctx.lineWidth = 10; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(bx, by); ctx.stroke();
  if (len >= DRAG_MIN) {
    const v = lerp(V_MIN, V_MAX, k ** CURVE), n = Math.round(lerp(6, 20, k)), list = walls(), b = {x: bx, y: by, vx: dir.x * v, vy: dir.y * v, f: 0};
    let i = 0;
    for (let f = 1; i < n; f++) {
      move(b, list); const {x, y} = b;
      if (f % 4) continue;           // one dot every 0.06 s or so
      const q = i / Math.max(1, n - 1), r = lerp(11, 4, q); i++;
      ctx.fillStyle = `rgba(255,255,255,${lerp(.95, .4, q)})`; dot(ctx, x, y, r + 3);
      ctx.fillStyle = `rgba(${lerp(250, 173, q)},${lerp(140, 143, q)},${lerp(115, 235, q)},${lerp(.95, .35, q)})`; dot(ctx, x, y, r);
    }
  }
  const j = calm.matches || touchHand ? 0 : 3 * k * k; drawPulled(bx + rnd(-j, j), by + rnd(-j, j), dir, k);
}
let touchHand = false;
const spraySprite = (n, x, y, a) => { const s = SPR["s" + n]; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(-.351, .351); ctx.drawImage(sprites, s[0], s[1], s[2], s[3], -109, -103, s[4], s[5]); ctx.restore(); };
function drawPulled(x, y, dir, k) {
  const a = Math.atan2(dir.y, dir.x), left = dir.x < 0;
  if (power === "spray") spraySprite(Math.round(k * 2), x, y, across(dir) - Math.PI - .32);
  else if (power === "dash") sprite(k < .3 ? "f0" : k < .8 ? "f3" : "f5", x, y, a, .2925, 200, 151, left);
  else if (power === "turner") drawTurner(x, y, a);
  else sprite(k < .13 ? "p01" : k < .27 ? "p08" : k < .63 ? "p09" : "p30", x, y, a, .36, 262, 120, left);
}
function drawWaiting(x, y) {
  if (power === "spray") spraySprite(0, x, y + Math.sin(clock * 3) * 3, -.32);
  else if (power === "dash") sprite("f0", x, y, Math.sin(clock * 4) * .06, .2925, 200, 151);
  else if (power === "turner") drawTurner(x, y, 0);
  else sprite(idlePic(), x, y, 0, .36, 161, 122);
}
function drawTurner(x, y, a) {   // a stout brush in the walls' teal, drawn as in the game
  const ink = "#3d2117", bar = (a, b, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(b, 0); ctx.stroke(); }, hair = (l, c) => { ctx.fillStyle = c; ctx.beginPath(); l.forEach(p => ctx.lineTo(...p)); ctx.fill(); };
  const sway = Math.sin(clock * 9) * 3; ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (Math.cos(a) < 0) ctx.scale(1, -1); ctx.lineCap = "butt";
  bar(-62, 16, 40, "#fff"); bar(-60, 14, 34, ink); bar(-57, 8, 27, "#148c8c");
  hair([[14,-21],[40,-20],[66,sway],[40,20],[14,21]], ink); hair([[16,-17],[38,-16],[59,sway],[38,16],[16,17]], "#fabd38"); turnArrow(-34, 0, 9, 3.5);
  for (const e of [-5, 13]) { ctx.fillStyle = ink; dot(ctx, e, -4, 9.5); ctx.fillStyle = "#fff"; dot(ctx, e, -4, 7.5); ctx.fillStyle = ink; dot(ctx, e + 3, -4, 3.75); }
  ctx.restore();
}
function idlePic() { let f = clock % IDLE_LEN * 12; for (const [k, d] of IDLE) { if (f < d) return k; f -= d; } return "c01"; }
let demoAim = null;
function aimAt(from, t, len) {   // the direction that hits target t with this pull
  const v = lerp(V_MIN, V_MAX, ((len - DRAG_MIN) / (DRAG_MAX - DRAG_MIN)) ** CURVE), side = t.x < from.x ? -1 : 1; let best = 0, least = 1e9;
  for (let a = -1.4; a < 1.4; a += .02) {
    let vx = Math.cos(a) * v * side, vy = Math.sin(a) * v, x = from.x - vx / v * 75, y = from.y - vy / v * 75;
    for (let f = 0; f < 120; f++) { vy += GRAVITY * DT; x += vx * DT; y += vy * DT; const d = Math.hypot(x - t.x, y - t.y); if (d < least) { least = d; best = Math.atan2(Math.sin(a), Math.cos(a) * side); } }
  }
  return best;
}
function glove(down, x, y) { sprite(down ? "press" : "hand", x, y, 0, clamp(62 * W / (cv.clientWidth || W) / 194, .8, 1.6), 77, 76); }
function drawHand() {            // the gloved hand shows the launch: press in the box, pull back, let go
  const t = targets[0], c = handT % 2.3, from = {x: box.x + box.w / 2, y: box.y + box.h / 2}, e = .5 - .5 * Math.cos(clamp((c - .4) / 1.1, 0, 1) * Math.PI);
  if (!demoAim || demoAim.t !== t) demoAim = {t, a: aimAt(from, t, 190)};
  const a = demoAim.a, dir = {x: Math.cos(a), y: Math.sin(a)}, len = 190 * e, down = c > .15 && c < 1.7;
  ctx.save(); ctx.globalAlpha = c > 2.05 ? Math.max(0, (2.3 - c) / .25) : Math.min(1, c / .15);
  if (down) { touchHand = true; if (len > 6) drawAim(from, dir, len); else drawWaiting(from.x, from.y); touchHand = false; }
  glove(down, from.x - dir.x * len, from.y - dir.y * len); ctx.restore();
}
function banner(text, y, left) { // the game's torn paper line; small pictures have it below, in the text
  if (cv.clientWidth < 640) return;
  ctx.font = "700 46px Gaegu, cursive"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const w = ctx.measureText(text).width + 88, x = left ? left + w / 2 : W / 2;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, 78, 22); ctx.fillStyle = "rgba(255,247,235,.95)"; ctx.fill(); ctx.strokeStyle = "#f5b399"; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = "#6e4740"; ctx.fillText(text, x, y + 41);
}
const MIST = ["64,217,217", "92,199,224", "247,230,153", "224,128,122"];
function drawCloud(m, dt) {      // the Spray Can's cloud
  m.age += dt; const t = clamp(m.age / .85, 0, 1), r = BURST_R * (.55 + .45 * (1 - (1 - clamp(m.age / .12, 0, 1)) ** 3)), fade = 1 - t ** 1.6, thick = 1 + 1.2 * (1 - clamp(m.age / .25, 0, 1)), f = m.age / .18;
  const at = (p, k) => [m.x + Math.cos(p.a) * p.d * r * k, m.y + Math.sin(p.a) * p.d * r * k];
  if (f < 1) { ctx.fillStyle = `rgba(255,255,255,${.8 * (1 - f)})`; dot(ctx, m.x, m.y, 30 + 90 * f); }
  ctx.fillStyle = `rgba(64,217,217,${.16 * fade * thick})`; dot(ctx, m.x, m.y, r); ctx.fillStyle = `rgba(247,230,153,${.14 * fade * thick})`; dot(ctx, m.x, m.y, r * .7);
  for (const p of m.puffs) { ctx.fillStyle = `rgba(${p.c},${.22 * fade * thick})`; dot(ctx, ...at(p, 1 + .12 * t), p.r * r); }
  for (const p of m.specks) { ctx.fillStyle = `rgba(${p.c},${.85 * fade})`; dot(ctx, ...at(p, 1), p.r); }
  ctx.strokeStyle = `rgba(255,255,255,${.5 * fade})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, TAU); ctx.stroke(); return t < 1;
}
function makeBurst(x, y, ring, n) {
  const col = () => showColors[Math.floor(Math.random() * showColors.length)];
  return {x, y, ring, age: 0, c: col(), d: Array.from({length: n}, () => { const a = rnd(0, TAU), v = rnd(420, 1150); return {x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, r: rnd(7, 22), c: col()}; })};
}
function drawBurst(b, dt) {
  b.age += dt; const t = clamp(b.age / .95, 0, 1), e = 1 - (1 - t) ** 3, f = b.age / .22;
  if (f < 1 && !calm.matches) { ctx.fillStyle = `rgba(255,250,235,${.85 * (1 - f)})`; dot(ctx, b.x, b.y, 40 + 110 * f); }
  ctx.globalAlpha = .75 * (1 - t); ctx.strokeStyle = b.c; ctx.lineWidth = 16 * (1 - t) + 2; ctx.beginPath(); ctx.arc(b.x, b.y, b.ring * e, 0, TAU); ctx.stroke();
  ctx.globalAlpha *= .7; ctx.strokeStyle = "#fff"; ctx.lineWidth = 8 * (1 - t) + 1; ctx.beginPath(); ctx.arc(b.x, b.y, b.ring * .7 * e, 0, TAU); ctx.stroke();
  for (const d of b.d) {
    d.vx *= 1 - 1.8 * dt; d.vy = d.vy * (1 - 1.8 * dt) + 1500 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
    const r = d.r * (1 - t * .85); if (r < .5) continue;
    ctx.globalAlpha = (1 - t * t) * .85; ctx.fillStyle = "#fff"; dot(ctx, b.x + d.x, b.y + d.y, r + 3);
    ctx.globalAlpha = 1 - t * t; ctx.fillStyle = d.c; dot(ctx, b.x + d.x, b.y + d.y, r);
  }
  ctx.globalAlpha = 1; return t < 1;
}
const ROCKETS = [[.4,.18,.3,300],[.55,.82,.26,300],[.72,.36,.18,260],[.86,.66,.4,320],[1,.1,.52,260],[1.12,.9,.5,280],[1.24,.5,.16,340],[1.36,.28,.44,280],[1.46,.74,.18,300],[1.56,.14,.2,280],[1.66,.6,.3,260],[1.76,.88,.3,300],[1.86,.4,.34,300],[1.96,.24,.14,260],
  [2.25,.5,.32,560],[2.28,.12,.22,340],[2.31,.88,.22,340],[2.35,.3,.14,340],[2.38,.7,.14,340],[2.42,.08,.6,300],[2.45,.92,.6,300],[2.51,.32,.5,320],[2.55,.68,.5,320]];
function drawShow(dt) {          // the last target: paint fireworks and the big word
  const s = show; s.t += dt;
  {
    while (s.next < ROCKETS.length && s.t >= ROCKETS[s.next][0]) { const r = ROCKETS[s.next++]; bursts.push(makeBurst(r[1] * W, r[2] * H, r[3], 20)); }
    for (let i = s.next; i < ROCKETS.length; i++) {
      const r = ROCKETS[i], up = 1 - (r[0] - s.t) / .34; if (up <= 0) continue;
      const tx = r[1] * W, ty = r[2] * H, fx = lerp(tx, W / 2, .25); ctx.fillStyle = showColors[i % showColors.length];
      for (let j = 0; j < 9; j++) { const at = clamp(1 - (1 - up) ** 2 - j * .035, 0, 1); ctx.globalAlpha = 1 - j * .1; dot(ctx, lerp(fx, tx, at), lerp(H + 40, ty, at), 14 - j * 1.4); }
    }
    ctx.globalAlpha = 1;
  }
  const word = "Masterstroke!", y = H * (s.y < H * .55 ? .76 : .3); ctx.font = "700 250px Gaegu, cursive"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  let x = (W - ctx.measureText(word).width) / 2;
  [...word].forEach((ch, i) => {
    const w = ctx.measureText(ch).width, a = clamp((s.t - .12 - i * .035) / .22, 0, 1);
    if (a) {
      const g = a * (1 + .7 * Math.sin(a * Math.PI) * (1 - a * .5)) * (1 + .28 * Math.sin(clamp((s.t - 2.25 - i * .02) / .35, 0, 1) * Math.PI));
      ctx.save(); ctx.globalAlpha = clamp((3.4 - s.t) / .35, 0, 1); ctx.translate(x + w / 2, y + Math.sin(s.t * 6 + i * .6) * 9); ctx.scale(g, g);
      ctx.lineWidth = 48; ctx.strokeStyle = "#fff"; ctx.strokeText(ch, 0, 0); ctx.lineWidth = 24; ctx.strokeStyle = "#4d2e29"; ctx.strokeText(ch, 0, 0); ctx.fillStyle = showColors[i % showColors.length]; ctx.fillText(ch, 0, 0); ctx.restore();
    }
    x += w;
  });
  if (s.t >= 3.4) show = null;
}
function pulled() {              // where the pull stands now: {dir, len}
  if (keys) return keys;
  if (!press || !press.pull) return null;
  const len = Math.hypot(press.x, press.y); return len < 1 ? null : {dir: {x: -press.x / len, y: -press.y / len}, len};
}
function draw(dt, between) {
  if (baseDirty) mixBase();
  const s = view.width / W; ctx.setTransform(1, 0, 0, 1, 0, 0);
  let sx = 0, sy = 0; if (shakeT > 0) { shakeT -= dt; const k = shakeA * Math.max(0, shakeT / .32); sx = rnd(-k, k); sy = rnd(-k, k); }
  ctx.fillStyle = "#e3dcca"; ctx.fillRect(0, 0, view.width, view.height);
  ctx.setTransform(s * zoom, 0, 0, s * zoom, s * (sx + focus.x * (1 - zoom)), s * (sy + focus.y * (1 - zoom)));
  ctx.drawImage(base, 0, 0, W, H); ctx.drawImage(revealed, 0, 0, W, H);
  if (clear) { ctx.globalAlpha = clear; ctx.drawImage(art, 0, 0, W, H); ctx.globalAlpha = 1; }
  if (stencil) { ctx.drawImage(cut, 0, 0, W, H); if (stencil.sheet) drawSheet(); }
  const waiting = state === "place" || state === "ready" || state === "intro";
  if (lvl().wall && clear < 1) { ctx.globalAlpha = 1 - clear; drawWalls(dt, waiting); ctx.globalAlpha = 1; if (waiting) drawNext(); }
  if (lvl().crank && state !== "lost") { ctx.globalAlpha = state === "won" ? Math.max(0, 1 - rollT / .4) : 1; if (ctx.globalAlpha) drawCrank(dt); ctx.globalAlpha = 1; }
  if (waiting) drawBox();
  for (const t of targets) { if (t.hit) t.pop += dt; if (t.woke) t.woke += dt; drawTarget(t); }
  if (waiting && rest) { const p = pulled(); if (p) drawAim(rest, p.dir, p.len); else drawWaiting(rest.x, rest.y); }
  if (state === "place" && lvl().lesson && launches < HAND_SHOTS) drawHand();
  if (state === "place" && lvl().hint && !turn && !notch) banner(lvl().hint, 790, 20);
  if (waiting && lvl().lesson && !launches && !turn) { const p = pulled(); if (p && p.len > DRAG_MIN) banner("Aim at the targets and let go to paint them!", 40); else banner("Press inside the box and pull back", 40); }
  for (const d of drops) { ctx.fillStyle = d.c; dot(ctx, d.x, d.y, d.r); }
  for (const q of shots) sprite("shot", lerp(q.px, q.x, between), lerp(q.py, q.y, between), Math.atan2(q.vy, q.vx), .21, 217, 65.5, q.vx < 0);
  if (brush) {
    const b = brush, to = Math.atan2(b.vy, b.vx), d = Math.atan2(Math.sin(to - b.a), Math.cos(to - b.a)); b.a += d * Math.min(1, (b.dash ? 40 : 16) * dt * rate());
    const x = lerp(b.px, b.x, between), y = lerp(b.py, b.y, between), a = b.a; b.spin += b.rate * dt * rate();
    if (power === "spray") spraySprite(2, x, y, b.spin); else if (power === "dash") sprite("f5", x, y, a, .2925, 200, 151, b.left); else if (power === "turner") drawTurner(x, y, a); else sprite("ball", x, y, a, .36, 243, 120, b.left);
  }
  clouds = clouds.filter(m => drawCloud(m, dt));
  if (frozen) { glove(frozen.t % .7 > .35, frozen.x, frozen.y); banner(frozen.words, 40); }
  bursts = bursts.filter(b => drawBurst(b, dt));
  if (show) drawShow(dt);
}

/* ---------- the clock ---------- */
const rate = () => frozen ? 0 : state !== "fly" ? 1 : near ? nearRate : slowOn ? SLOW : 1;
let raf = 0, last = 0, acc = 0, seen = false, ready = false;
function frame(now) {
  raf = 0;
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; advance(dt); wake();
}
function advance(dt) {
  clock += dt; handT += dt; if (state === "place" || state === "ready" || state === "intro") hideT += dt;
  if (frozen) frozen.t += dt;
  if (state === "roll") { rollT += dt; stencil.sheet.r = lerp(-80, W + 90, .5 - .5 * Math.cos(Math.min(1, rollT / 1.3) * Math.PI)); if (rollT >= 1.3) startTurn(turn + 1); }
  if (state === "fly") {
    air += dt; if (lesson() && !frozen && brush && shotsLeft === SHOTS && air >= .5) freeze();
    const was = near; near = lookAhead(); if (near && !was) nearClock = 0; nearClock += dt; if (nearClock > 3) near = false; if (hold > 0) { hold -= dt; near = true; }
    acc += dt * rate(); while (acc >= DT) { step(); acc -= DT; } ringAhead();
    if (!brush && !shots.length) {
      if (!jobs.length && !show && !drops.length && !clouds.length) { wait += dt; if (wait > .45) endTurn(); }
    }
  }
  if (near && nearT) { if (zoom <= 1.001) focus = {x: nearT.x, y: nearT.y}; }
  zoom += ((near ? 1.35 : 1) - zoom) * Math.min(1, dt * (near ? 7 : 9)); if (!near && zoom < 1.002) zoom = 1;
  jobs = jobs.filter(j => j.run(dt));
  if (state === "won") { if (stencil) { if (stencil.sheet) { rollT += dt; stencil.sheet.l = lerp(-90, W + 90, .5 - .5 * Math.cos(Math.min(1, rollT / 1.5) * Math.PI)); if (rollT >= 1.5) stencil.sheet = null; } } else clear = Math.min(1, clear + dt / .6); if (wait > 0 && (wait -= dt) <= 0) result(true); }   // the clear painting first, then the stars
  if (state !== "load") draw(dt, acc / DT);
}
function wake() { if (!raf && ready && seen && !document.hidden) raf = requestAnimationFrame(frame); }
document.addEventListener("visibilitychange", () => { wake(); if (audio) document.hidden ? audio.suspend() : audio.resume(); });

/* ---------- mouse, touch and keys ---------- */
const toGame = e => { const r = view.getBoundingClientRect(); return {x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H, k: W / r.width}; };
const inBox = (p, room) => box && p.x >= box.x - room && p.x <= box.x + box.w + room && p.y >= box.y - room && p.y <= box.y + box.h + room;
function onWall(p, reach) {      // a tap on the wall that turns, or close by
  if (!lvl().wall) return false; const [x, y, , l] = lvl().wall, a = wallAngle() * Math.PI / 180, dx = p.x - x, dy = p.y - y, u = dx * Math.cos(a) + dy * Math.sin(a), v = dy * Math.cos(a) - dx * Math.sin(a);
  return Math.hypot(dx, dy) < reach + 18 || Math.hypot(u - clamp(u, -l / 2, l / 2), v) < reach;
}
function edgeGain(dx, dy, e, k) {   // full power stays in reach near the edge of the window
  const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  const room = Math.min(ux > 0 ? (innerWidth - 2 - e.x) / ux : ux < 0 ? (e.x - 2) / -ux : 1e9, uy > 0 ? (innerHeight - 2 - e.y) / uy : uy < 0 ? (e.y - 2) / -uy : 1e9) * k;
  return DRAG_MAX / clamp(room, 70, DRAG_MAX);
}
cv.addEventListener("pointerdown", e => {
  if (e.target.closest("button,.pop") || e.button > 0 || press) return;
  const t = e.pointerType !== "mouse"; if (t !== touch) { touch = t; tell(); }
  const p = toGame(e);
  if (state === "fly") { e.preventDefault(); act(p.x, p.y); return; }
  if (state !== "place" && state !== "ready") return;
  const finger = t ? 24 * p.k : 0;
  if (inBox(p, finger)) {        // press, drag and let go in one go, with a mouse and with a finger
    keys = null; rest = {x: clamp(p.x, box.x + 20, box.x + box.w - 20), y: clamp(p.y, box.y + 20, box.y + box.h - 20)}; state = "ready";
    // On a small picture a full pull needs no less than a thumb's width.
    press = {id: e.pointerId, at: {x: e.clientX, y: e.clientY}, k: t ? Math.min(p.k, 3.1) : p.k, x: 0, y: 0, pull: true}; cv.setPointerCapture(e.pointerId); e.preventDefault(); hud(); tell();
  } else if (onWall(p, Math.max(48, finger * 1.2))) turnWall();
});
cv.addEventListener("pointermove", e => {
  if (!press || e.pointerId !== press.id) return;
  const q = press, dx = (e.clientX - q.at.x) * q.k, dy = (e.clientY - q.at.y) * q.k, g = edgeGain(dx, dy, q.at, q.k); q.x = dx * g; q.y = dy * g;
});
function letGo(e, cancel) {
  if (!press || e.pointerId !== press.id) return;
  const p = pulled(); press = null;
  if (!cancel && p && p.len >= DRAG_MIN) launchFrom(p.dir, p.len);
  else { rest = null; state = "place"; handT = 0; hud(); tell(); }
}
cv.addEventListener("pointerup", e => letGo(e, false));
cv.addEventListener("pointercancel", e => letGo(e, true));
view.addEventListener("keydown", e => {
  if ((e.key === "t" || e.key === "T") && lvl().wall && !e.repeat) { turnWall(); return; }
  const go = e.key === " " || e.key === "Enter", arrows = {ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1}[e.key];
  if (!go && !arrows) return;
  if (state === "fly") {
    if (!go) return; e.preventDefault();
    const b = brush, free = open().filter(t => !locked(t)), t = b && (free.length || !lvl().crank ? free : [{x: lvl().crank[0], y: lvl().crank[1]}]).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0]; if (t && !e.repeat) act(t.x, t.y); return;
  }
  if (state !== "place" && state !== "ready") return;
  e.preventDefault();
  if (!keys) {
    if (e.repeat) return;
    rest = {x: box.x + box.w / 2, y: box.y + box.h / 2}; const a = Math.atan2(H * .3 - rest.y, W / 2 - rest.x);
    keys = {a, len: 180, dir: {x: Math.cos(a), y: Math.sin(a)}}; state = "ready"; hud(); say("Left and right turn the aim, up and down change the pull, space launches."); return;
  }
  if (go) { if (!e.repeat) launchFrom(keys.dir, keys.len); return; }
  if (e.key === "ArrowLeft") keys.a -= .035; if (e.key === "ArrowRight") keys.a += .035;
  if (e.key === "ArrowUp") keys.len = Math.min(DRAG_MAX, keys.len + 6); if (e.key === "ArrowDown") keys.len = Math.max(DRAG_MIN + 4, keys.len - 6);
  keys.dir = {x: Math.cos(keys.a), y: Math.sin(keys.a)};
});

/* ---------- buttons, sound, full screen ---------- */
let audio = null, soundOn = true;   // on from the start; browsers allow sound only after the first press
function wakeAudio() {
  if (!soundOn) return;
  if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); if (navigator.audioSession) navigator.audioSession.type = "playback";
    const hum = audio.createConstantSource(), g = audio.createGain(); g.gain.value = 1e-5; hum.connect(g).connect(audio.destination); hum.start(); }   // far below hearing: keeps the sound output awake, so no note waits for it
  if (audio.state !== "running") audio.resume();
}
["pointerdown", "pointerup", "keydown"].forEach(n => root.addEventListener(n, wakeAudio, true));
const soundLag = () => clamp((audio.outputLatency || (audio.baseLatency || .01) + .02) - .024, 0, .35);   // the picture itself is a frame late
function tone(f, at, len, vol) {
  [[1, 1], [2, .25], [3, .12]].forEach(([m, a]) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); });
}
function chime(f, at = 0) { if (soundOn && audio) tone(f, at, .9, .32); }
function thud() { if (soundOn && audio) tone(150, 0, .16, .2); }
function fanfare() { if (soundOn && audio) [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, .15 + i * .13, 1.2, .16)); }
bSound.addEventListener("click", () => { soundOn = !soundOn; wakeAudio(); bSound.textContent = soundOn ? "sound: on" : "sound: off"; if (soundOn) chime(NOTE[2]); });
bSlow.addEventListener("click", () => { slowPicked = !slowPicked; slowOn = slowPicked && shotsLeft > 0 && open().length > 0; hud(); view.focus({preventScroll: true}); });
bLast.addEventListener("click", takeBack); $("#undo").addEventListener("click", takeBack);
$("#retry").addEventListener("click", () => startLevel(level)); $("#next").addEventListener("click", () => { if (state === "intro") { pop.hidden = true; state = "place"; handT = hideT = 0; hud(); tell(); view.focus({preventScroll: true}); } else startLevel((level + 1) % LEVELS.length); });
picks.forEach((b, i) => b.addEventListener("click", () => { if (state !== "load") startLevel(i); }));
function setFull(on) {
  root.classList.toggle("full", on); document.documentElement.style.overflow = on ? "hidden" : ""; bFull.textContent = on ? "close" : "full screen"; hud();
  if (on && root.requestFullscreen) root.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock("landscape").catch(() => {})).catch(() => {});
  if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
bFull.addEventListener("click", () => setFull(!root.classList.contains("full")));
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && root.classList.contains("full")) setFull(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && root.classList.contains("full")) setFull(false); });

function size() { const w = Math.round(Math.min(W, cv.clientWidth * Math.min(devicePixelRatio || 1, 2))); if (w && w !== view.width) { view.width = w; view.height = Math.round(w * 9 / 16); if (state !== "load") draw(0, 1); } }
new ResizeObserver(size).observe(cv);

async function begin() {
  try {
    [sprites, ...sheets] = await Promise.all(["sprites", "canvas", "gesso"].map(n => load(`img/ps-${n}.webp`)));
    [base, under, paint, revealed, cut, film] = Array.from({length: 6}, layer); mix = canvas(BW, BH);
    await startLevel(0); size(); ready = true; wake();
  } catch (err) { say("The game could not load. Reload the page to try again."); console.error(err); }
}
let begun = false;
new IntersectionObserver(l => { if (l[0].isIntersecting && !begun) { begun = true; begin(); } }, {rootMargin: "500px"}).observe(root);
new IntersectionObserver(l => { seen = l[0].isIntersecting; wake(); }).observe(root);
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.psTest = {   // only for checks on this PC
  get s() { return {state, turn, hits, misses, total, shotsLeft, near, lastLeft, slow: rate(), level, power, notch, crank, hideT, frozen: frozen && {...frozen}, stopAt, press: !!press, pop: pop.hidden ? "" : pop.innerText, brush: brush && {...brush}, box, targets: targets.map(t => ({...t})), jobs: jobs.length}; },
  launch(x, y, a, k) { rest = {x, y}; launchFrom({x: Math.cos(a), y: Math.sin(a)}, lerp(DRAG_MIN, DRAG_MAX, k)); }, shoot: act, wall: turnWall, showing: i => showing(targets[i]), step, run(sec) { for (let i = 0; i < sec * 60; i++) advance(DT); }, level: startLevel};
})();
