/* Mathlab — тамагочийн мини тоглоом. Тоглох эрхийг зөвхөн дасгал хийж цуглуулсан оноогоор авна (MP.Pet.GAME оноо).
   1) Од барих  2) Таван хошуу мал — хос олох  3) Наадмын уралдаан (робот бол машинаар)  4) Хашаа үсрэх  5) Тооны бөмбөлөг
   6) Шагай харваа  7) Морин хуурын ая  8) Тарвага барих. Тоглоом бүр 30–70 секунд.

   ---- Game shell contract (Step 17) -------------------------------------------------------------------------------------
   Every game is a plain object handed to G.register(def); the shell owns everything else (start card, HUD, pause, result
   card, input, timing, canvas sizing, teardown). A game only holds its rules and its drawing:

     { id, title, how, desc?, ctl?, w?, h?, dur?,       id: key in pet.best · title: HUD/start card · how: one line, shown once on the
                                                        start card · desc: hub text (defaults to how) · ctl: controls hint line ·
                                                        w,h: logical canvas size (default 360x440) · dur: ms; the shell ends the game
                                                        and shows the time left in the HUD
       init(a)            -> state S                    called once; build the state, load sprites (a.sprite)
       update(S, dt, a)                                 fixed step, dt is always 1000/60 ms; a.t = game ms since Start (pause-proof)
       draw(g, S, a)                                    g is a 2D context already scaled to the logical w x h; paint everything
       input(S, e, a)                                   e = {t:'down'|'move'|'up', x, y} in logical px, or {t:'key', k:'left'|'right'|
                                                        'up'|'down'|'act'}; only called while playing and not ending
       hud(S, a)?         -> {goal?, val?, info?}       goal/val: centre line under the HUD; info: right pill (replaces the clock)
     }

   api `a`: W, H, t, g, pal (scene colours), dark, reduce (prefers-reduced-motion), pet, look, sprite(state) -> Image,
   add(n)/set(n)/score() (never below 0; the HUD follows), end(delayMs) (finish once; the score at that moment is reported),
   say(text) (screen-reader announcement), snd(name, ...) (js/snd.js only, so the sound toggle is respected),
   fx(x, y, text, colour) / burst(x, y, colour) (feedback; skipped or reduced under reduce), shake(px) (no-op under reduce).

   Lifecycle: G.run(id, host, pet, end, opt) -> stop. end(score) is called exactly once, when the game finishes by itself.
   stop() (also called by the shell when its canvas leaves the DOM) removes every listener and rAF; the shell uses no timers.
   opt = {grade, best?, exit?, again?}: exit/again add the «Гарах»/«Дахин» buttons (again must charge the play again).
   Pause: button, Esc, tab hidden or window blur. A new game is a register() call below plus an entry in the hub list.
   ------------------------------------------------------------------------------------------------------------------------ */
(function () {
'use strict';
const MP = globalThis.MP, G = MP.Games = {};
G.LIST = []; const REG = {};
G.register = def => { REG[def.id] = def; const i = G.LIST.findIndex(x => x.id === def.id), row = { id: def.id, n: def.title, d: def.desc || def.how }; if (i < 0) G.LIST.push(row); else G.LIST[i] = row; return def; };

/* ---------- pet sprite ---------- */
const imgOf = svg => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); return i; };
// The pet as a canvas sprite: the same self-contained SVG string as Pet.svg. look = { grade } from the profile (optional).
const sprite = (pet, state, look) => imgOf(MP.Pet.view(pet, { state, grade: look && look.grade, context: 'game' }));
// The game sprite has 36 extra units above the pet (viewBox 0 -36 220 236) so tall hats, outline included, are not clipped.
// Draw it where the old 220x200 picture of size w x h was drawn: same scale, feet in the same place.
const petDraw = (g, im, x, y, w, h) => { try { g.drawImage(im, x, y - 36 * h / 200, w, h * 236 / 200); } catch (e) { /* image not decoded yet */ } };
const snd = (k, ...r) => MP.Snd && MP.Snd[k] && MP.Snd[k](...r);

/* ---------- sticker style: one palette, inked rounded shapes with a white rim (pet art direction C) ---------- */
const INK = '#1b2a6b', RIM = '#ffffff', TAU = Math.PI * 2;
let FB = 'Nunito,system-ui,sans-serif', FH = 'Rubik,Nunito,system-ui,sans-serif'; // replaced by the page's font tokens at run time
// Scene colours mirror the index.html tokens (--sky, --hill1, --hill2) for light and dark; test/games.test.js keeps them in step.
G.palette = dark => ({ dark: !!dark, sky: dark ? '#1b2550' : '#cfe8ff', sky2: dark ? '#26336b' : '#eaf6ff', hill1: dark ? '#2f5a34' : '#8fcf6e', hill2: dark ? '#3c6d3f' : '#b8e09a',
  sand: dark ? '#6b5a3a' : '#ecd29c', sandD: dark ? '#57492f' : '#d9b877', night: '#141c44', night2: '#232f6b', grassN: '#2f5a34' });
G.INK = INK; G.RIM = RIM;
const BAL = ['#ffd3d6', '#cfe3ff', '#d3f3dd', '#fff0b3', '#e6d9ff', '#ffdcb8']; // balloon fills: ink text on them is above 8:1
G.BAL = BAL;
const C = { red: '#e0353a', yel: '#ffc53d', yelL: '#fff0a8', grn: '#1f9d55', blu: '#2f6fd6', pink: '#ff8fa3', stone: '#8e98b5', stoneL: '#aab3cd', wood: '#c98a4b', woodL: '#e0a868', cream: '#fffdf4', tan: '#d9a566', tanL: '#eec28b', brown: '#6b4a2b', dirt: '#8a5d33' };
const ell = (x, y, rx, ry, r) => g => g.ellipse(x, y, rx, ry, r || 0, 0, TAU);
const circ = (x, y, r) => ell(x, y, r, r);
const rrect = (x, y, w, h, r) => g => { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const poly = pts => g => { pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); };
const starP = (x, y, r, k) => g => { for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * (k || .5) : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); };
// Inked shape with a white rim. f(g) adds the shape to the current path. o.hi = [colour, dx, dy]: a lighter copy of the shape
// shifted inside it, which leaves a darker crescent on one side (the flat two-tone fill). o.lw: ink width (3, or 2.5 when small).
function sticker(g, f, fill, o) {
  o = o || {}; const lw = o.lw || 3; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); f(g); g.lineWidth = lw + 4; g.strokeStyle = RIM; g.stroke();
  if (fill) { g.fillStyle = fill; g.fill(); if (o.hi) { g.save(); g.clip(); g.translate(o.hi[1], o.hi[2]); g.fillStyle = o.hi[0]; g.beginPath(); f(g); g.fill(); g.restore(); g.beginPath(); f(g); } }
  g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
}
// Several overlapping round shapes drawn as one inked blob (wool, clouds): rims, then inks, then fills, so only the outer outline shows.
function blob(g, shapes, fill, lw) { lw = lw || 2.5; g.lineJoin = 'round'; for (const [w, col] of [[lw * 2 + 4, RIM], [lw * 2, INK]]) { g.strokeStyle = col; g.lineWidth = w; for (const f of shapes) { g.beginPath(); f(g); g.stroke(); } } g.fillStyle = fill; for (const f of shapes) { g.beginPath(); f(g); g.fill(); } }
function line(g, pts, col, w) { g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
function fillShape(g, f, col, alpha) { if (alpha != null) g.globalAlpha = alpha; g.fillStyle = col; g.beginPath(); f(g); g.fill(); g.globalAlpha = 1; }
const shadow = (g, x, y, rx) => fillShape(g, ell(x, y, rx, rx * .22), INK, .14);
// Text on the canvas: the app's font stack, never below 14 px, ink on a light ground (or fill + white rim over busy art).
function txt(g, s, x, y, size, col, o) { o = o || {}; if (G._rec) G._rec.push({ s, col: col || INK, on: o.rim ? RIM : o.on, size: Math.max(14, size), w: o.w || 800 }); g.font = (o.w || 800) + ' ' + Math.max(14, size) + 'px ' + (o.head ? FH : FB); g.textAlign = o.al || 'center'; g.textBaseline = 'alphabetic';
  if (o.rim) { g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = o.rim; g.strokeText(s, x, y); } g.fillStyle = col || INK; g.fillText(s, x, y); }
const focusRing = (g, f) => { g.lineJoin = 'round'; g.beginPath(); f(g); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = C.yel; g.stroke(); };
const stone = (g, x, y, rx, ry) => { sticker(g, ell(x, y, rx, ry, -.1), C.stone, { hi: [C.stoneL, -rx * .12, -ry * .25] }); line(g, [[x - rx * .15, y - ry * .65], [x, y - ry * .2], [x - rx * .15, y + ry * .05]], INK, 2); line(g, [[x + rx * .45, y + ry * .15], [x + rx * .3, y + ry * .55]], INK, 2); };
const gstar = (g, x, y, r, gold) => { sticker(g, starP(x, y, r), gold ? C.yel : C.yelL, { hi: [gold ? '#ffd966' : '#fffbe0', -r * .12, -r * .14] }); if (gold) { fillShape(g, circ(x - r * .18, y - r * .12, r * .13), '#fff'); } };
// The clamp: a coarse, bounded easing of a value toward a target (used for flip and rise animations).
const lighten = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + 255 * k).toString(16).padStart(2, '0')).join('');
const toward = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);

/* ---------- animals (card faces and pads): each fits a 64 x 64 box centred on 0,0 ---------- */
const ANI = {
  horse: g => { sticker(g, poly([[-22, 28], [-16, -4], [-10, -24], [-4, -34], [2, -24], [10, -20], [28, 2], [26, 11], [14, 10], [9, 15], [12, 28]]), C.wood, { lw: 2.5, hi: [C.woodL, 2, -2] });
    sticker(g, poly([[-22, 28], [-16, -4], [-10, -24], [-3, -22], [-10, 0], [-14, 28]]), C.brown, { lw: 2.5 }); fillShape(g, circ(8, -9, 2.6), INK); fillShape(g, circ(24, 3, 1.8), INK); },
  cow: g => { sticker(g, poly([[-12, -12], [-18, -28], [-5, -17]]), C.yel, { lw: 2.5 }); sticker(g, poly([[12, -12], [18, -28], [5, -17]]), C.yel, { lw: 2.5 }); sticker(g, ell(-20, -6, 8, 4.5, .5), C.pink, { lw: 2.5 }); sticker(g, ell(20, -6, 8, 4.5, -.5), C.pink, { lw: 2.5 });
    sticker(g, ell(0, 2, 17, 17), '#fff', { lw: 2.5 }); fillShape(g, ell(-9, -6, 6, 5, .3), '#4a4f66'); sticker(g, ell(0, 12, 12, 8), C.pink, { lw: 2.5 }); fillShape(g, circ(-4, 12, 1.8), INK); fillShape(g, circ(4, 12, 1.8), INK); fillShape(g, circ(-8, 0, 2.4), INK); fillShape(g, circ(8, 0, 2.4), INK); },
  camel: g => { sticker(g, rrect(-17, 14, 7, 16, 3), C.dirt, { lw: 2.5 }); sticker(g, rrect(9, 14, 7, 16, 3), C.dirt, { lw: 2.5 }); sticker(g, poly([[13, 4], [19, -14], [27, -12], [23, 8]]), C.tan, { lw: 2.5 });
    sticker(g, ell(-1, 8, 23, 12), C.tan, { lw: 2.5, hi: [C.tanL, -2, -3] }); sticker(g, circ(-10, -3, 8), C.tan, { lw: 2.5, hi: [C.tanL, -1, -2] }); sticker(g, circ(6, -3, 8), C.tan, { lw: 2.5, hi: [C.tanL, -1, -2] });
    sticker(g, ell(27, -16, 9, 6, -.2), C.tan, { lw: 2.5 }); fillShape(g, circ(26, -18, 1.8), INK); },
  sheep: g => { blob(g, [circ(-12, 2, 12), circ(0, -8, 13), circ(12, 2, 12), circ(-6, 11, 11), circ(6, 11, 11)], '#fff'); sticker(g, ell(0, 6, 10, 10), '#4a4f66', { lw: 2.5 }); sticker(g, ell(-11, 0, 5, 3, .4), '#4a4f66', { lw: 2 }); sticker(g, ell(11, 0, 5, 3, -.4), '#4a4f66', { lw: 2 });
    fillShape(g, circ(-4, 4, 2), '#fff'); fillShape(g, circ(4, 4, 2), '#fff'); fillShape(g, ell(0, 10, 3, 2), '#ffb3bd'); },
  goat: g => { line(g, [[-4, -12], [-16, -20], [-22, -32], [-14, -36]], INK, 8); line(g, [[-4, -12], [-16, -20], [-22, -32], [-14, -36]], C.woodL, 4);
    sticker(g, poly([[10, 14], [20, 14], [13, 34]]), '#fff', { lw: 2.5 }); sticker(g, poly([[-12, 14], [-10, -8], [4, -16], [20, -6], [28, 6], [24, 15], [12, 16], [-2, 18]]), '#f3e6cf', { lw: 2.5, hi: ['#fffaf0', 2, -2] });
    sticker(g, ell(-8, -2, 9, 4, .5), '#d9bf94', { lw: 2 }); fillShape(g, circ(11, -3, 2.6), INK); fillShape(g, circ(24, 7, 1.8), INK); },
  eagle: g => { sticker(g, ell(-19, 6, 9, 19, .25), C.dirt, { lw: 2.5 }); sticker(g, ell(19, 6, 9, 19, -.25), C.dirt, { lw: 2.5 }); sticker(g, ell(0, 8, 15, 21), C.wood, { lw: 2.5, hi: [C.woodL, -2, -3] });
    sticker(g, circ(0, -14, 11), '#fff', { lw: 2.5 }); sticker(g, poly([[-6, -12], [6, -12], [0, 0]]), C.yel, { lw: 2.5 }); fillShape(g, circ(-5, -17, 2.2), INK); fillShape(g, circ(5, -17, 2.2), INK); },
  flower: g => { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; sticker(g, ell(Math.cos(a) * 15, Math.sin(a) * 15, 9, 9), C.pink, { lw: 2.5 }); } sticker(g, circ(0, 0, 8), C.yel, { lw: 2.5 }); },
  star: g => { sticker(g, starP(0, 0, 28), C.yel, { lw: 2.5, hi: ['#ffd966', -3, -4] }); },
  mount: g => { sticker(g, poly([[-30, 24], [-8, -22], [10, 24]]), C.blu, { lw: 2.5, hi: ['#6aa5f5', -4, -3] }); sticker(g, poly([[-2, 24], [14, -6], [30, 24]]), '#4a8fe8', { lw: 2.5 }); sticker(g, poly([[-14, -6], [-8, -22], [-2, -6], [-8, -10]]), '#fff', { lw: 2 }); }
};

/* ---------- the shell ---------- */
const STEP = 1000 / 60, MAXFRAME = 100, MAXSTEPS = 6; G.STEP = STEP;
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'act', Spacebar: 'act', Enter: 'act' };
const h = (tag, cls, kids, at) => { const e = document.createElement(tag); if (cls) e.className = cls; if (at) for (const k in at) e.setAttribute(k, at[k]); if (kids) for (const k of kids) e.append(k); return e; };
const tx = (tag, cls, s, at) => { const e = h(tag, cls, null, at); e.textContent = s; return e; };
function shell(def, host, pet, end, opt) {
  opt = opt || {}; const W = def.w || 360, H = def.h || 440;
  const cs = globalThis.getComputedStyle && document.documentElement && getComputedStyle(document.documentElement), tok = (n, d) => (cs && cs.getPropertyValue && cs.getPropertyValue(n).trim()) || d;
  FB = tok('--font-body', FB); FH = tok('--font-head', FH);
  const mm = q => !!(globalThis.matchMedia && matchMedia(q).matches), reduce = mm('(prefers-reduced-motion: reduce)');
  const th = document.documentElement && document.documentElement.dataset && document.documentElement.dataset.theme, dark = th ? th === 'dark' : mm('(prefers-color-scheme: dark)');
  // --- DOM: HUD, goal line, canvas stage with overlay card, live region. No innerHTML anywhere: every string is a text node. ---
  const scE = tx('b', '', '0'), tmE = tx('span', 'gm-pill', ''), pz = tx('button', 'gm-pz', '', { type: 'button', 'aria-label': 'Түр зогсоох' });
  const gl = tx('span', '', ''), gv = tx('b', '', ''), goalE = h('div', 'gm-goal', [gl, gv]); goalE.hidden = true; tmE.hidden = true;
  const c = h('canvas', 'gm-c', null, { role: 'img', tabindex: '-1', 'aria-label': def.title + '. ' + def.how }), ov = h('div', 'gm-ov'), live = h('div', 'gm-live', null, { 'aria-live': 'polite' });
  c.style.aspectRatio = W + '/' + H;
  const root = h('div', 'gm', [h('div', 'gm-hud', [h('span', 'gm-pill', [tx('small', '', 'Оноо'), scE]), h('div', 'gm-r', [tmE, pz])]), goalE, h('div', 'gm-stage', [c, ov, live])], { role: 'group', 'aria-label': def.title });
  host.textContent = ''; host.append(root);
  const g = c.getContext('2d');
  // --- state ---
  let st = 'ready', dead = false, fin = false, raf = 0, prev = 0, acc = 0, gt = 0, score = 0, endAt = -1, shk = 0, cssW = 0, dpr = 0, ro = null, S = null, fxs = [], pts = [], shown = [];
  const A = { W, H, g, pal: G.palette(dark), dark, reduce, pet, look: opt, t: 0, FB, FH,
    sprite: (state, who) => sprite(who || pet, state, opt), score: () => score, add: n => { score = Math.max(0, score + n); }, set: n => { score = Math.max(0, +n || 0); },
    end: d => { if (endAt < 0) endAt = gt + Math.max(0, d || 0); }, say: s => { live.textContent = s; }, snd,
    fx: (x, y, s, col) => { if (fxs.length < 8) fxs.push({ x, y, s, col: col || INK, a: 0 }); },
    burst: (x, y, col) => { if (reduce) return; for (let i = 0; i < 7 && pts.length < 24; i++) { const an = i / 7 * TAU + Math.random() * .5; pts.push({ x, y, vx: Math.cos(an) * 2.2, vy: Math.sin(an) * 2.2 - .6, col: col || C.yel, a: 0 }); } },
    shake: px => { if (!reduce) shk = Math.max(shk, px); } };
  // --- canvas sizing: backing store = CSS size x devicePixelRatio, drawing scaled from the logical W x H ---
  const fit = () => { const w = c.clientWidth || W, d = Math.min(3, globalThis.devicePixelRatio || 1); if (w === cssW && d === dpr) return; cssW = w; dpr = d; c.width = Math.round(w * d); c.height = Math.round(w * d * H / W); };
  const hudSet = () => { const hd = (def.hud && def.hud(S, A)) || {}, info = def.dur ? Math.max(0, Math.ceil((def.dur - gt) / 1000)) + ' сек' : hd.info || '', sc = String(score), cur = [sc, info, hd.goal || '', hd.val == null ? '' : String(hd.val)];
    if (cur.join('|') === shown.join('|')) return; shown = cur; scE.textContent = sc; tmE.textContent = info; tmE.hidden = !info; gl.textContent = cur[2]; gv.textContent = cur[3]; goalE.hidden = !cur[2] && !cur[3]; };
  const render = () => { fit(); const sx = c.width / W, sy = c.height / H; g.setTransform(sx, 0, 0, sy, 0, 0); g.save();
    if (shk > 0) g.translate(Math.sin(gt * .09) * shk, Math.cos(gt * .13) * shk * .6);
    def.draw(g, S, A); fxs.forEach(f => { g.globalAlpha = f.a > 450 ? Math.max(0, 1 - (f.a - 450) / 250) : 1; txt(g, f.s, f.x, f.y - (reduce ? 0 : f.a * .04), 22, f.col, { head: true, rim: RIM }); }); g.globalAlpha = 1;
    pts.forEach(p => { g.globalAlpha = Math.max(0, 1 - p.a / 400); sticker(g, circ(p.x, p.y, 4), p.col, { lw: 2 }); }); g.globalAlpha = 1; g.restore(); hudSet(); };
  // --- overlay cards ---
  const btn = (label, cls, fn) => { const b = tx('button', 'btn big-b ' + cls, label, { type: 'button' }); b.addEventListener('click', fn); return b; };
  const hint = mm('(pointer: coarse)') && def.ctlT ? def.ctlT : def.ctl; let ctlE = null;
  const show = kind => { ov.textContent = ''; ctlE = null; const k = [], bs = [];
    if (kind === 'ready') { k.push(tx('h3', '', def.title), tx('p', '', def.how)); if (hint) k.push(ctlE = tx('p', 'gm-ctl', hint)); bs.push(btn('Эхлэх', 'go', begin)); }
    else if (kind === 'pause') { k.push(tx('h3', '', 'Түр зогссон'), tx('p', '', 'Оноо: ' + score)); bs.push(btn('Үргэлжлүүлэх', 'go', begin)); }
    else { k.push(tx('h3', '', 'Дууслаа!'), tx('div', 'gm-big', String(score)), tx('p', '', 'оноо')); if (opt.best != null) k.push(tx('p', 'gm-ctl', 'Шилдэг: ' + Math.max(opt.best | 0, score))); if (typeof opt.again === 'function') bs.push(btn('Дахин', 'go', () => { stop(); opt.again(); })); }
    if (typeof opt.exit === 'function') bs.push(btn('Гарах', 'lt', () => { stop(); opt.exit(); }));
    const cardE = h('div', 'gm-card', k.concat(bs), { role: 'group', 'aria-label': def.title }); ov.append(cardE); ov.hidden = false; if (ctlE && cardE.offsetHeight > c.clientHeight && c.clientHeight) ctlE.hidden = true; /* a card taller than the stage drops its hint line */ const f = bs[0]; if (f && f.focus) f.focus(); };
  // --- loop: fixed 60 Hz steps from requestAnimationFrame, long frames clamped ---
  const stepOnce = () => { gt += STEP; A.t = gt; def.update(S, STEP, A);
    fxs.forEach(f => { f.a += STEP; }); fxs = fxs.filter(f => f.a < 700); pts.forEach(p => { p.a += STEP; p.x += p.vx; p.y += p.vy; p.vy += .08; }); pts = pts.filter(p => p.a < 400); if (shk > 0) shk = Math.max(0, shk - STEP * .02);
    if (def.dur && gt >= def.dur) A.end(0); if (endAt >= 0 && gt >= endAt) finish(); };
  const frame = now => { raf = 0; if (dead || st !== 'play') return; if (!c.isConnected) return stop();
    if (!prev) prev = now; let d = now - prev; prev = now; d = d < 0 ? 0 : d > MAXFRAME ? MAXFRAME : d; acc += d; let n = 0;
    while (acc >= STEP && n < MAXSTEPS && st === 'play') { acc -= STEP; n++; stepOnce(); } if (n === MAXSTEPS) acc = 0;
    if (st === 'play') { render(); raf = requestAnimationFrame(frame); } };
  function begin() { if (dead || (st !== 'ready' && st !== 'pause')) return; st = 'play'; prev = 0; acc = 0; ov.hidden = true; raf = requestAnimationFrame(frame); if (c.focus) c.focus(); }
  function pause() { if (st !== 'play') return; st = 'pause'; if (raf) cancelAnimationFrame(raf); raf = 0; render(); show('pause'); }
  function finish() { if (fin) return; fin = true; st = 'over'; if (raf) cancelAnimationFrame(raf); raf = 0; render(); unbind(); const sc = Math.max(0, Math.floor(isFinite(score) ? score : 0));
    show('over'); A.say('Тоглоом дууслаа. ' + sc + ' оноо.'); end(sc); }
  // --- input: canvas pointer + document keys (capture, so Esc pauses before the dialog would close) ---
  const pt = (e, t) => { const r = c.getBoundingClientRect(); return { t, x: (e.clientX - r.left) / (r.width || W) * W, y: (e.clientY - r.top) / (r.height || H) * H }; };
  const ptr = t => e => { if (st !== 'play' || endAt >= 0 || !def.input) return; if (t === 'down' && e.preventDefault) e.preventDefault(); def.input(S, pt(e, t), A); };
  const onKey = e => { if (!c.isConnected) return stop(); const k = e.key;
    if (k === 'Escape') { if (st === 'play') { if (e.stopPropagation) e.stopPropagation(); if (e.preventDefault) e.preventDefault(); pause(); } return; }
    const m = KEYS[k]; if (!m || st !== 'play' || endAt >= 0 || !def.input) return; if (m === 'act' && e.target && e.target.tagName === 'BUTTON') return; if (e.preventDefault) e.preventDefault(); def.input(S, { t: 'key', k: m }, A); };
  const onVis = () => { if (!c.isConnected) return stop(); if (document.hidden) pause(); };
  const onBlur = () => { if (!c.isConnected) return stop(); pause(); };
  const onSize = () => { if (!dead && st !== 'play') render(); };
  function unbind() { document.removeEventListener('keydown', onKey, true); document.removeEventListener('visibilitychange', onVis); removeEventListener('blur', onBlur); removeEventListener('resize', onSize); if (ro) { ro.disconnect(); ro = null; } }
  function stop() { if (dead) return; dead = true; if (raf) cancelAnimationFrame(raf); raf = 0; unbind(); }
  c.addEventListener('pointerdown', ptr('down')); c.addEventListener('pointermove', ptr('move')); c.addEventListener('pointerup', ptr('up')); pz.addEventListener('click', pause);
  document.addEventListener('keydown', onKey, true); document.addEventListener('visibilitychange', onVis); addEventListener('blur', onBlur); addEventListener('resize', onSize);
  if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(onSize); ro.observe(c); }
  S = def.init(A); render(); show('ready'); stop.dbg = () => ({ S, st, gt, score, shk, pts: pts.length, endAt }); // read-only view for test/games.test.js
  return stop;
}
G.run = (id, host, pet, end, look) => shell(REG[id] || REG.star, host, pet, end, look);

/* ---- 1. Од барих ---- */
G.register({ id: 'star', title: 'Од барих', desc: 'Тэнгэрээс унах одыг бариарай. Алтан од 3 оноо!', how: 'Тэнгэрээс унах одыг бариарай. Алтан од 3 оноо, чулуу 2 оноо хасна.', ctl: 'Хуруугаараа чир · хулгана · ← →', ctlT: 'Хуруугаараа чирж хөдөлгө', w: 360, h: 440, dur: 35000,
  init: a => ({ im: a.sprite('idle'), x: a.W / 2, sc: 0, items: [], last: -1000 }),
  update(S, dt, a) { const el = a.t, W = a.W, H = a.H;
    if (el - S.last > 520 - Math.min(300, el / 120)) { S.last = el; const r = Math.random(); S.items.push({ x: 20 + Math.random() * (W - 40), y: -20, v: 2 + Math.random() * 2 + el / 15000, k: r < .12 ? 'gold' : r < .3 ? 'rock' : 'star' }); }
    for (const o of S.items) { o.y += o.v; if (o.y > H - 90 && o.y < H - 30 && Math.abs(o.x - S.x) < 40) { o.hit = 1;
      if (o.k === 'rock') { S.sc = Math.max(0, S.sc - 2); a.snd('boom'); a.shake(3); a.fx(o.x, H - 100, '−2', '#c9272d'); } else { const n = o.k === 'gold' ? 3 : 1; S.sc += n; a.snd('pop'); a.burst(o.x, H - 90, C.yel); a.fx(o.x, H - 100, '+' + n, '#147a42'); } a.set(S.sc); } }
    S.items = S.items.filter(o => !o.hit && o.y < H + 20); },
  input(S, e, a) { if (e.t === 'down' || e.t === 'move') S.x = Math.max(30, Math.min(a.W - 30, e.x)); else if (e.t === 'key') { if (e.k === 'left') S.x = Math.max(30, S.x - 26); if (e.k === 'right') S.x = Math.min(a.W - 30, S.x + 26); } },
  draw(g, S, a) { const W = a.W, H = a.H, P = a.pal; g.fillStyle = P.night; g.fillRect(0, 0, W, H); g.fillStyle = P.night2; g.fillRect(0, H * .55, W, H * .45);
    g.fillStyle = '#ffffff99'; for (let i = 0; i < 30; i++) g.fillRect((i * 97) % W, a.reduce ? (i * 61) % H : (i * 61 + a.t / 30) % H, 2, 2);
    g.fillStyle = P.grassN; g.fillRect(0, H - 30, W, 30); g.fillStyle = '#3f7a45'; g.fillRect(0, H - 30, W, 5);
    for (const o of S.items) { if (o.k === 'rock') stone(g, o.x, o.y, 15, 12); else gstar(g, o.x, o.y, o.k === 'gold' ? 17 : 12, o.k === 'gold'); }
    shadow(g, S.x, H - 30, 34); petDraw(g, S.im, S.x - 45, H - 110, 90, 82); } });

/* ---- 2. Таван хошуу мал: хос олох (canvas: 12 cards) ---- */
const MEM = [['horse', 'Морь'], ['cow', 'Үхэр'], ['camel', 'Тэмээ'], ['sheep', 'Хонь'], ['goat', 'Ямаа'], ['eagle', 'Бүргэд']];
const memRect = i => ({ x: 9 + i % 4 * 88, y: 40 + (i / 4 | 0) * 110, w: 78, h: 100 });
G.register({ id: 'mem', title: 'Таван хошуу мал', desc: 'Ижил хоёр хөзрийг олоорой. Малынхаа нэрийг ч давтана.', how: 'Хоёр хөзөр эргүүлж ижлийг нь ол. Таван хошуу мал, бүргэд: бүгдийг хос хослуул.', ctl: 'Хөзөр дар · ← ↑ ↓ → ба зай', ctlT: 'Хөзөр дар', w: 360, h: 400,
  init: a => { const d = MEM.concat(MEM).map(k => ({ k: k[0], n: k[1], open: false, ok: false, f: 0 })); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return { d, sel: [], lock: 0, moves: 0, got: 0, cur: 0, kb: false, pend: null }; },
  hud: (S, a) => ({ goal: 'Хос', val: S.got + '/6', info: 'Өнгөрсөн ' + Math.floor(a.t / 1000) + ' сек' }),
  update(S, dt, a) { if (S.lock > 0) { S.lock -= dt; if (S.lock <= 0 && S.pend) { S.pend.forEach(i => { S.d[i].open = false; }); S.pend = null; } }
    for (const c of S.d) c.f = a.reduce ? (c.open ? 1 : 0) : toward(c.f, c.open ? 1 : 0, dt / 180); },
  input(S, e, a) { let i = -1; if (e.t === 'down') { S.kb = false; i = S.d.findIndex((c, k) => { const r = memRect(k); return e.x >= r.x && e.x <= r.x + r.w && e.y >= r.y && e.y <= r.y + r.h; }); }
    else if (e.t === 'key') { S.kb = true; const m = { left: -1, right: 1, up: -4, down: 4 }[e.k]; if (m) { const n = S.cur + m; if (n >= 0 && n < 12 && !(Math.abs(m) === 1 && (n / 4 | 0) !== (S.cur / 4 | 0))) S.cur = n; } else if (e.k === 'act') i = S.cur; }
    if (i < 0 || S.lock > 0) return; const c = S.d[i]; if (c.open || c.ok) return; c.open = true; a.snd('pop'); S.sel.push(i); if (S.sel.length < 2) return;
    S.moves++; const [p, q] = S.sel; S.sel = [];
    if (S.d[p].k === S.d[q].k) { S.d[p].ok = S.d[q].ok = true; S.got++; a.snd('ok'); a.set(Math.max(5, 40 - S.moves * 2 + S.got * 5)); a.burst(memRect(q).x + 39, memRect(q).y + 50, C.yel); a.say(S.d[q].n + ': хос олдлоо'); if (S.got === MEM.length) a.end(600); }
    else { S.lock = 800; S.pend = [p, q]; } },
  draw(g, S, a) { const P = a.pal; g.fillStyle = P.sky; g.fillRect(0, 0, a.W, a.H); g.fillStyle = P.hill2; g.fillRect(0, a.H - 40, a.W, 40);
    S.d.forEach((c, i) => { const r = memRect(i), cx = r.x + r.w / 2, cy = r.y + r.h / 2, sx = Math.max(.04, Math.abs(Math.cos(Math.PI * c.f))); g.save(); g.translate(cx, cy); g.scale(sx, 1);
      if (c.f < .5) { sticker(g, rrect(-r.w / 2, -r.h / 2, r.w, r.h, 12), C.blu, { hi: ['#5b8fe6', -5, -6] }); sticker(g, starP(0, 0, 17), C.yelL, { lw: 2.5 }); }
      else { sticker(g, rrect(-r.w / 2, -r.h / 2, r.w, r.h, 12), c.ok ? '#d3f3dd' : C.cream); g.save(); g.translate(0, -10); g.scale(.86, .86); ANI[c.k](g); g.restore(); txt(g, c.n, 0, 40, 15, INK, { on: c.ok ? '#d3f3dd' : C.cream }); } g.restore();
      if (S.kb && i === S.cur) focusRing(g, rrect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 14)); }); } });

/* ---- 3. Наадмын уралдаан (3 эгнээ) ---- */
G.register({ id: 'race', title: 'Наадмын уралдаан', desc: 'Чулуунаас зайлж, од цуглуулж хурдлаарай!', how: 'Чулуунаас зайлж, од цуглуулж хурдлаарай. Од 5 оноо, зам бүр оноо.', ctl: 'Зүүн/баруун талыг дар · ← →', ctlT: 'Дэлгэцийн зүүн, баруун талыг дар', w: 360, h: 460, dur: 60000,
  init: a => ({ im: a.sprite('idle', Object.assign({}, a.pet, { car: a.pet.kind === 'robot' ? true : a.pet.car })), lane: 1, sc: 0, dist: 0, sp: 3.2, obs: [], last: -1000, dead: false }),
  update(S, dt, a) { if (S.dead) return; const el = a.t, W = a.W, H = a.H, LX = i => W / 6 + i * W / 3; S.sp = 3.2 + el / 9000; S.dist += S.sp;
    if (el - S.last > Math.max(380, 900 - el / 40)) { S.last = el; S.obs.push({ l: Math.floor(Math.random() * 3), y: -30, k: Math.random() < .35 ? 'star' : 'rock' }); }
    for (const o of S.obs) { o.y += S.sp; if (o.l === S.lane && o.y > H - 120 && o.y < H - 40) { if (o.k === 'star') { o.hit = 1; S.sc += 5; a.snd('pop'); a.burst(LX(o.l), o.y, C.yel); a.fx(LX(o.l), o.y - 20, '+5', '#147a42'); } else { a.snd('boom'); a.shake(5); S.dead = true; a.set(S.sc + Math.floor(S.dist / 60)); return a.end(350); } } }
    S.obs = S.obs.filter(o => !o.hit && o.y < H + 30); a.set(S.sc + Math.floor(S.dist / 60)); },
  input(S, e, a) { const d = e.t === 'down' ? (e.x < a.W / 2 ? -1 : 1) : e.t === 'key' ? (e.k === 'left' ? -1 : e.k === 'right' ? 1 : 0) : 0; S.lane = Math.max(0, Math.min(2, S.lane + d)); },
  draw(g, S, a) { const W = a.W, H = a.H, P = a.pal, LX = i => W / 6 + i * W / 3, off = a.reduce ? 0 : S.dist; g.fillStyle = P.hill1; g.fillRect(0, 0, W, H); g.fillStyle = P.sand; g.fillRect(16, 0, W - 32, H);
    g.fillStyle = P.sandD; g.fillRect(16, 0, 6, H); g.fillRect(W - 22, 0, 6, H); g.strokeStyle = INK; g.globalAlpha = .35; g.setLineDash([18, 18]); g.lineDashOffset = -off; g.lineWidth = 3; [1, 2].forEach(i => { g.beginPath(); g.moveTo(16 + i * (W - 32) / 3, 0); g.lineTo(16 + i * (W - 32) / 3, H); g.stroke(); }); g.setLineDash([]); g.globalAlpha = 1;
    for (let y = -(off % 120); y < H; y += 120) { sticker(g, rrect(3, y, 9, 34, 4), C.wood, { lw: 2.5 }); sticker(g, rrect(W - 12, y + 60, 9, 34, 4), C.wood, { lw: 2.5 }); }
    for (const o of S.obs) { if (o.k === 'rock') stone(g, LX(o.l), o.y, 24, 18); else gstar(g, LX(o.l), o.y, 16, true); }
    shadow(g, LX(S.lane), H - 44, 40); petDraw(g, S.im, LX(S.lane) - 48, H - 130, 96, 88); } });

/* ---- 4. Хашаа үсрэх (гүйдэг тоглоом) ---- */
G.register({ id: 'jump', title: 'Хашаа үсрэх', desc: 'Тал нутгаар гүйж, хашаа, чулуун дээгүүр үсэр. Давхар үсрэлт ч бий!', how: 'Хашаа, чулуун дээгүүр үсэр. Агаарт дахин дарвал давхар үсэрнэ. Од 3 оноо.', ctl: 'Дэлгэц дар · зай · ↑', ctlT: 'Дэлгэц дар', w: 360, h: 400, dur: 70000,
  init: a => ({ im: a.sprite('happy'), y: 0, vy: 0, jumps: 0, obs: [], stars: [], dist: 0, sp: 4, sc: 0, lastO: -1000, dead: false }),
  update(S, dt, a) { if (S.dead) return; const el = a.t, W = a.W, GY = a.H - 46; S.sp = 4 + el / 12000; S.dist += S.sp;
    if (el - S.lastO > Math.max(700, 1500 - el / 30) + Math.random() * 500) { S.lastO = el; const k = Math.random() < .55 ? 'fence' : 'rock'; S.obs.push({ x: W + 20, w: k === 'fence' ? 30 : 26, h: k === 'fence' ? 40 + Math.random() * 12 : 24, k }); if (Math.random() < .6) S.stars.push({ x: W + 60 + Math.random() * 60, y: GY - 90 - Math.random() * 60 }); }
    S.vy -= .55; S.y = Math.max(0, S.y + S.vy); if (S.y === 0) { S.vy = 0; S.jumps = 0; }
    const px = 80, py = GY - S.y; let hit = false;
    for (const o of S.obs) { o.x -= S.sp; if (o.x < px + 22 && o.x + o.w > px - 22 && py > GY - o.h + 4) hit = true; }
    for (const s of S.stars) { s.x -= S.sp; if (Math.abs(s.x - px) < 30 && Math.abs(s.y - (py - 35)) < 38) { s.hit = 1; S.sc += 3; a.snd('coin'); a.burst(s.x, s.y, C.yel); a.fx(s.x, s.y - 14, '+3', '#147a42'); } }
    S.obs = S.obs.filter(o => o.x > -50); S.stars = S.stars.filter(s => !s.hit && s.x > -20); a.set(S.sc + Math.floor(S.dist / 80));
    if (hit) { S.dead = true; a.snd('boom'); a.shake(5); a.end(350); } },
  input(S, e, a) { if (S.dead || !(e.t === 'down' || (e.t === 'key' && (e.k === 'act' || e.k === 'up')))) return; if (S.jumps < 2) { S.vy = S.jumps ? 8.5 : 10.5; S.jumps++; a.snd('pop'); } },
  draw(g, S, a) { const W = a.W, H = a.H, GY = H - 46, P = a.pal, off = a.reduce ? 0 : S.dist; g.fillStyle = P.sky; g.fillRect(0, 0, W, GY); g.fillStyle = P.sky2; g.fillRect(0, GY - 90, W, 90);
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(W - 50, 46, 22, 0, TAU); g.fill();
    const hill = (o, col, hgt, k) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, GY); for (let x = 0; x <= W; x += 10) g.lineTo(x, GY - hgt - Math.sin((x + o) / k) * hgt * .6); g.lineTo(W, GY); g.fill(); };
    hill(off * .2, P.hill2, 40, 70); hill(off * .5, P.hill1, 22, 45); g.fillStyle = P.sand; g.fillRect(0, GY, W, H - GY); g.fillStyle = P.sandD; for (let x = -(off % 40); x < W; x += 40) g.fillRect(x, GY + 14, 20, 4);
    for (const o of S.obs) { if (o.k === 'fence') { sticker(g, rrect(o.x - 2, GY - o.h + 8, o.w + 4, 7, 3), C.woodL, { lw: 2.5 }); sticker(g, rrect(o.x - 2, GY - o.h / 2, o.w + 4, 7, 3), C.woodL, { lw: 2.5 }); sticker(g, rrect(o.x, GY - o.h, 8, o.h, 3), C.wood, { lw: 2.5 }); sticker(g, rrect(o.x + o.w - 8, GY - o.h, 8, o.h, 3), C.wood, { lw: 2.5 }); } else stone(g, o.x + o.w / 2, GY - o.h / 2 + 2, o.w / 2 + 3, o.h / 2 + 2); }
    for (const s of S.stars) gstar(g, s.x, s.y, 12, true);
    const px = 80, py = GY - S.y; shadow(g, px, GY + 4, 30 - Math.min(18, S.y / 6)); petDraw(g, S.im, px - 40, py - 74, 80, 74); } });

/* ---- 5. Тооны бөмбөлөг: зорилтот тоотой тэнцүү илэрхийллийг хагална ---- */
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const expr = v => { const t = R(0, 3); if (t === 0) { const a = R(0, v); return a + ' + ' + (v - a); } if (t === 1) { const b = R(1, 10); return (v + b) + ' − ' + b; }
  if (t === 2) { const f = [2, 3, 4, 5].filter(k => v % k === 0 && v / k <= 10); if (f.length) { const k = f[R(0, f.length - 1)]; return k + ' × ' + (v / k); } } const a = R(1, Math.max(1, v - 1)); return a + ' + ' + (v - a); };
G.register({ id: 'pop', title: 'Тооны бөмбөлөг', desc: 'Зорилтот тоотой тэнцүү бөмбөлгийг хурдан ол: 3 + 4, 2 × 6, 15 − 8…', how: 'Дээр бичсэн тоотой тэнцүү бөмбөлгийг л хагалаарай! Зөв +3, буруу −1.', ctl: 'Бөмбөлөг дар · ← → сонгоод зай', ctlT: 'Бөмбөлөг дар', w: 360, h: 460, dur: 45000,
  init: a => ({ goal: R(6, 20), got: 0, sc: 0, bs: [], last: -1000, id: 0, sel: -1, kb: false }),
  hud: S => ({ goal: 'Хагалах тоо', val: S.goal }),
  update(S, dt, a) { const el = a.t, W = a.W, H = a.H;
    if (el - S.last > 650) { S.last = el; const ok = Math.random() < .45, v = ok ? S.goal : Math.max(1, S.goal + (Math.random() < .5 ? -1 : 1) * R(1, 4)); S.bs.push({ id: ++S.id, x: R(44, W - 44), y: H + 50, v: .9 + Math.random() * .7 + el / 40000, txt: expr(v), ok: v === S.goal, col: BAL[R(0, 5)], w: Math.random() * 6 }); }
    for (const b of S.bs) { b.y -= b.v; if (!a.reduce) b.w += .03; if (b.gone) b.y -= 6; } S.bs = S.bs.filter(b => b.y > -70); },
  input(S, e, a) { const live = () => S.bs.filter(b => !b.gone && b.y > 30 && b.y < a.H - 10).sort((p, q) => p.x - q.x); let hit = null;
    if (e.t === 'down') { S.kb = false; for (let i = S.bs.length - 1; i >= 0; i--) { const b = S.bs[i], dx = (e.x - b.x) / 44, dy = (e.y - b.y) / 50; if (dx * dx + dy * dy < 1) { hit = b; break; } } }
    else if (e.t === 'key') { S.kb = true; const L = live(); if (!L.length) return; let i = L.findIndex(b => b.id === S.sel);
      if (e.k === 'left' || e.k === 'right') { i = i < 0 ? 0 : Math.max(0, Math.min(L.length - 1, i + (e.k === 'right' ? 1 : -1))); S.sel = L[i].id; return; } if (e.k === 'act' || e.k === 'up') hit = L[Math.max(0, i)]; }
    if (!hit || hit.gone) return; S.bs.splice(S.bs.indexOf(hit), 1);
    if (hit.ok) { S.sc += 3; S.got++; a.snd('pop'); a.burst(hit.x, hit.y, C.yel); a.fx(hit.x, hit.y, '+3', '#147a42'); a.say('Зөв, +3');
      if (S.got % 5 === 0) { S.goal = R(6, 20); S.bs.forEach(o => { o.ok = false; o.gone = 1; }); a.snd('level'); a.fx(a.W / 2, a.H / 2, 'Шинэ тоо!', INK); a.say('Шинэ тоо: ' + S.goal); } }
    else { S.sc = Math.max(0, S.sc - 1); a.snd('bad'); a.fx(hit.x, hit.y, '−1', '#c9272d'); a.say('Буруу, −1'); } a.set(S.sc); },
  draw(g, S, a) { const W = a.W, H = a.H, P = a.pal; g.fillStyle = P.sky; g.fillRect(0, 0, W, H); g.fillStyle = P.sky2; g.fillRect(0, H * .6, W, H * .4);
    const cl = (x, y) => { x = a.reduce ? x : (x + a.t / 90) % (W + 120) - 60; fillShape(g, ell(x, y, 38, 12), '#fff', P.dark ? .18 : .7); fillShape(g, ell(x + 14, y - 10, 22, 12), '#fff', P.dark ? .18 : .7); }; cl(60, 90); cl(250, 220); cl(140, 340);
    for (const b of S.bs) { const bx = b.x + Math.sin(b.w) * 6, by = b.y; line(g, [[bx, by + 42], [bx - 6, by + 56], [bx, by + 70]], P.dark ? RIM : INK, 1.5);
      sticker(g, poly([[bx - 6, by + 42], [bx + 6, by + 42], [bx, by + 33]]), b.col, { lw: 2.5 }); sticker(g, ell(bx, by, 40, 44), b.col, { hi: [lighten(b.col, .55), -6, -7] }); fillShape(g, ell(bx - 18, by - 22, 6, 9, -.5), '#fff', .9);
      let fs = 20; g.font = '800 ' + fs + 'px ' + FH; const w = g.measureText ? (g.measureText(b.txt) || {}).width : 0; if (w > 62) fs = Math.max(16, Math.floor(fs * 62 / w)); txt(g, b.txt, bx, by + 7, fs, INK, { head: true, on: b.col });
      if (S.kb && b.id === S.sel) focusRing(g, ell(bx, by, 44, 48)); } } });

/* ---- 6. Шагай харваа: зөв мөчид дарж харвуулаа шагай руу явуулна ---- */
const shagai = (g, x, y, s, fill) => { g.save(); g.translate(x, y); g.scale(s, s); sticker(g, g2 => { g2.moveTo(-12, -8); g2.quadraticCurveTo(0, -16, 12, -8); g2.quadraticCurveTo(16, 0, 12, 8); g2.quadraticCurveTo(0, 14, -12, 8); g2.quadraticCurveTo(-16, 0, -12, -8); g2.closePath(); }, fill, { lw: 2.5, hi: ['#fff', -2, -3] }); fillShape(g, ell(0, 0, 5, 4), INK, .22); g.restore(); };
G.register({ id: 'shagai', title: 'Шагай харваа', desc: 'Монгол уламжлалт харваа: зөв мөчид дарж шагайгаа онож унага!', how: 'Чиглэл заагч зүүн, баруун тийш хөдөлнө. Шагай руу харсан мөчид дар! 10 харвах эрхтэй.', ctl: 'Дэлгэц дар · зай', ctlT: 'Дэлгэц дар', w: 360, h: 460,
  init: a => ({ shots: 10, sc: 0, ang: 0, dir: 1, fly: null, tx: a.W / 2, msg: '', msgA: 0 }),
  hud: S => ({ info: S.shots + ' харваа' }),
  update(S, dt, a) { const W = a.W, H = a.H; S.ang += S.dir * (.022 + (10 - S.shots) * .003); if (Math.abs(S.ang) > .55) S.dir = -S.dir;
    if (S.shots < 6) S.tx += (W / 2 + Math.sin(a.t / 900) * 60 - S.tx) * .12;
    if (S.fly) { const f = S.fly; f.x += Math.sin(f.a) * 9; f.y -= Math.cos(f.a) * 9;
      if (f.y < 66) { const d = Math.abs(f.x - S.tx); let p = 0; if (d < 9) { p = 10; S.msg = 'Уухай! Онож!'; a.snd('mast'); } else if (d < 30) { p = 5; S.msg = 'Оносон!'; a.snd('ok'); } else { S.msg = 'Алдлаа, дахиад!'; a.snd('bad'); }
        S.sc += p; if (p) a.burst(f.x, 66, C.yel); a.set(S.sc); a.say(S.msg); S.msgA = 1.3; S.fly = null; if (S.shots <= 0) a.end(900); } }
    if (S.msgA > 0) S.msgA -= .015; },
  input(S, e, a) { if (e.t === 'down' || (e.t === 'key' && (e.k === 'act' || e.k === 'up'))) { if (S.fly || S.shots <= 0) return; S.shots--; S.fly = { x: a.W / 2, y: a.H - 50, a: S.ang }; a.snd('pop'); } },
  draw(g, S, a) { const W = a.W, H = a.H, P = a.pal; g.fillStyle = P.hill2; g.fillRect(0, 0, W, H); g.fillStyle = P.hill1; g.fillRect(0, 0, W, 30);
    g.fillStyle = P.sand; g.beginPath(); g.moveTo(W / 2 - 46, 40); g.lineTo(W / 2 + 46, 40); g.lineTo(W - 16, H); g.lineTo(16, H); g.fill(); g.strokeStyle = P.sandD; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(W / 2 - 46 + i * 15.3, 40); g.lineTo(16 + i * (W - 32) / 6, H); g.stroke(); }
    sticker(g, rrect(S.tx - 50, 62, 100, 12, 5), C.wood, { lw: 2.5 }); fillShape(g, ell(S.tx, 56, 30, 22), C.red, .22); fillShape(g, circ(S.tx, 56, 9), C.red, .4); ['#f3e2c4', '#efd7ae', '#f3e2c4', '#e9cf9f'].forEach((col, i) => shagai(g, S.tx - 27 + i * 18, 56, .85, col));
    if (!S.fly) { g.save(); g.translate(W / 2, H - 50); g.rotate(S.ang); g.setLineDash([6, 8]); line(g, [[0, 0], [0, -150]], P.dark ? RIM : INK, 3); g.setLineDash([]); g.restore(); shagai(g, W / 2, H - 50, 1.2, '#ffd8a8'); }
    else shagai(g, S.fly.x, S.fly.y, 1 - (H - S.fly.y) / H * .45, '#ffd8a8');
    if (S.msgA > 0) { g.globalAlpha = Math.min(1, S.msgA); txt(g, S.msg, W / 2, H / 2, 26, INK, { rim: RIM, head: true }); g.globalAlpha = 1; }
    for (let i = 0; i < 10; i++) { if (i < S.shots) shagai(g, 18 + i * 17, H - 16, .5, '#ffd8a8'); else fillShape(g, circ(18 + i * 17, H - 16, 5), P.dark ? RIM : INK, .25); } } });

/* ---- 7. Морин хуурын ая: аяыг цээжилж давтах ---- */
const PADS = [['horse', 'Морь', 60, '#ffb067', '#ffe0c2'], ['flower', 'Цэцэг', 64, '#ff8fa3', '#ffd3d6'], ['star', 'Од', 67, '#ffc53d', '#fff0b3'], ['mount', 'Уул', 72, '#6aa5f5', '#cfe3ff']];
const padRect = i => ({ x: 10 + i % 2 * 176, y: 64 + (i >> 1) * 162, w: 164, h: 150 });
G.register({ id: 'simon', title: 'Морин хуурын ая', desc: 'Аяыг сонсоод яг тэр дарааллаар тогло. Хэр урт ая цээжлэх вэ?', how: 'Морин хуур тоглосон аяыг сонсоод, ижил дарааллаар дар. Ая бүр нэг нотоор уртасна.', ctl: 'Дөрвөн дүрсийг дар · ← ↑ ↓ → ба зай', ctlT: 'Дүрсийг дар', w: 360, h: 400,
  init: a => ({ seq: [], pos: 0, sc: 0, phase: 'wait', pt: 0, wait: 300, played: -1, lit: -1, litT: 0, msg: 'Сонсоорой…', cur: 0, kb: false }),
  hud: S => ({ info: 'Урт: ' + S.seq.length }),
  update(S, dt, a) { S.pt += dt; if (S.litT > 0) { S.litT -= dt; if (S.litT <= 0 && S.phase !== 'show') S.lit = -1; }
    if (S.phase === 'wait' && S.pt >= S.wait) { S.seq.push(Math.floor(Math.random() * 4)); S.phase = 'show'; S.pt = 0; S.played = -1; S.pos = 0; S.msg = 'Сонсоорой…'; S.lit = -1; a.say('Сонсоорой'); }
    else if (S.phase === 'show') { const d = Math.max(400, 600 - S.seq.length * 20), j = Math.floor((S.pt - 500) / d); // 400 ms floor: the tune never flashes faster than 2.5 Hz
      if (S.pt >= 500 && j < S.seq.length) { if (S.played < j) { S.played = j; a.snd('note', PADS[S.seq[j]][2], d / 1000); } S.lit = (S.pt - 500) % d < d - 60 ? S.seq[j] : -1; }
      else if (S.pt >= 500 + S.seq.length * d) { S.lit = -1; S.phase = 'input'; S.msg = 'Одоо чиний ээлж!'; a.say(S.msg); } } },
  input(S, e, a) { if (S.phase !== 'input') return; let i = -1; if (e.t === 'down') { S.kb = false; i = PADS.findIndex((p, k) => { const r = padRect(k); return e.x >= r.x && e.x <= r.x + r.w && e.y >= r.y && e.y <= r.y + r.h; }); }
    else if (e.t === 'key') { S.kb = true; const m = { left: -1, right: 1, up: -2, down: 2 }[e.k]; if (m) { const n = S.cur + m; if (n >= 0 && n < 4 && !(Math.abs(m) === 1 && (n >> 1) !== (S.cur >> 1))) S.cur = n; } else if (e.k === 'act') i = S.cur; }
    if (i < 0) return; S.lit = i; S.litT = 260; a.snd('note', PADS[i][2], .26);
    if (i !== S.seq[S.pos]) { S.phase = 'over'; S.msg = 'Өө, өөр нот байлаа. Сайн оролдлоо!'; a.snd('bad'); a.say(S.msg); return a.end(900); }
    if (++S.pos === S.seq.length) { S.sc = S.seq.length * 5; a.set(S.sc); S.msg = 'Зөв! Дараагийн ая…'; a.say(S.msg);
      if (S.seq.length >= 20) { S.phase = 'over'; a.snd('mast'); a.set(S.sc + 20); return a.end(900); } S.phase = 'wait'; S.pt = 0; S.wait = 800; } },
  draw(g, S, a) { const W = a.W, H = a.H, P = a.pal; g.fillStyle = P.sky; g.fillRect(0, 0, W, H); g.fillStyle = P.hill2; g.fillRect(0, H - 30, W, 30); txt(g, S.msg, W / 2, 40, 19, P.dark ? RIM : INK, { on: P.sky });
    PADS.forEach((p, i) => { const r = padRect(i), on = S.lit === i, f = rrect(r.x, r.y, r.w, r.h, 22); g.save(); if (on) { g.translate(r.x + r.w / 2, r.y + r.h / 2); g.scale(1.04, 1.04); g.translate(-r.x - r.w / 2, -r.y - r.h / 2); }
      sticker(g, f, on ? p[3] : p[4], { lw: on ? 4 : 3, hi: [lighten(on ? p[3] : p[4], .5), -6, -7] }); g.save(); g.translate(r.x + r.w / 2, r.y + 62); g.scale(1.05, 1.05); ANI[p[0]](g); g.restore(); txt(g, p[1], r.x + r.w / 2, r.y + r.h - 12, 17, INK, { on: on ? p[3] : p[4] }); g.restore();
      if (S.kb && S.phase === 'input' && i === S.cur) focusRing(g, rrect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 24)); }); } });

/* ---- 8. Тарвага барих (canvas: 3 x 3 holes) ---- */
const holeAt = i => ({ x: 12 + i % 3 * 112, y: 18 + (i / 3 | 0) * 125, w: 112, h: 125 });
function marmot(g, gold) { const b = gold ? C.yel : '#a5673a', bl = gold ? '#ffd966' : '#c0824f', ear = gold ? '#e09a00' : '#7a4a28';
  sticker(g, circ(-15, -64, 6), ear, { lw: 2.5 }); sticker(g, circ(15, -64, 6), ear, { lw: 2.5 }); sticker(g, ell(0, -26, 27, 28), b, { lw: 3, hi: [bl, -4, -5] }); fillShape(g, ell(0, -18, 14, 17), gold ? '#fff0b3' : '#e6c49a');
  sticker(g, ell(0, -52, 20, 17), b, { lw: 3, hi: [bl, -3, -4] }); fillShape(g, circ(-8, -54, 2.8), INK); fillShape(g, circ(8, -54, 2.8), INK); sticker(g, ell(0, -46, 6, 4), '#f1d6b0', { lw: 2 }); fillShape(g, circ(0, -47, 1.8), INK); sticker(g, rrect(-3.5, -42, 7, 6, 2), '#fff', { lw: 1.8 });
  if (gold) { sticker(g, starP(20, -76, 9), '#fff', { lw: 2 }); } }
function hedgehog(g) { const sp = []; for (let i = 0; i <= 8; i++) { const an = Math.PI + i / 8 * Math.PI; sp.push([Math.cos(an) * 30, -22 + Math.sin(an) * 26], [Math.cos(an + Math.PI / 16) * 38, -22 + Math.sin(an + Math.PI / 16) * 34]); }
  sticker(g, poly(sp.concat([[30, -20], [-30, -20]])), '#4a3320', { lw: 2.5 }); sticker(g, ell(0, -20, 28, 20), '#8a5d33', { lw: 3, hi: ['#a9764a', -3, -4] }); sticker(g, ell(6, -22, 17, 14), '#f1d6b0', { lw: 2.5 }); fillShape(g, circ(2, -26, 2.6), INK); fillShape(g, circ(14, -26, 2.6), INK); fillShape(g, circ(10, -18, 3), INK); }
G.register({ id: 'whack', title: 'Тарвага барих', desc: 'Нүхнээс гарах тарвагыг бариарай. Алтан тарвага 5 оноо, зараанаас болгоомжил!', how: 'Нүхнээс гарсан тарвагыг дар. Алтан тарвага 5 оноо. Өргөстэй зараа дарвал 3 оноо хасна!', ctl: 'Нүх дар · ← ↑ ↓ → ба зай', ctlT: 'Нүх дар', w: 360, h: 420, dur: 35000,
  init: a => ({ holes: Array(9).fill(null), next: 400, sc: 0, cur: 4, kb: false }),
  update(S, dt, a) { const el = a.t; S.next -= dt;
    if (S.next <= 0) { const free = S.holes.map((x, i) => x ? -1 : i).filter(i => i >= 0); if (free.length) { const i = free[Math.floor(Math.random() * free.length)], k = Math.random() < .18 ? 'z' : Math.random() < .12 ? 'g' : 't'; S.holes[i] = { k, age: 0, life: Math.max(650, 1300 - el / 40) }; } S.next = Math.max(380, 850 - el / 60); }
    S.holes.forEach((m, i) => { if (m && (m.age += dt) >= m.life) S.holes[i] = null; }); },
  input(S, e, a) { let i = -1; if (e.t === 'down') { S.kb = false; i = S.holes.findIndex((m, k) => { const r = holeAt(k); return e.x >= r.x && e.x <= r.x + r.w && e.y >= r.y && e.y <= r.y + r.h; }); }
    else if (e.t === 'key') { S.kb = true; const mv = { left: -1, right: 1, up: -3, down: 3 }[e.k]; if (mv) { const n = S.cur + mv; if (n >= 0 && n < 9 && !(Math.abs(mv) === 1 && (n / 3 | 0) !== (S.cur / 3 | 0))) S.cur = n; } else if (e.k === 'act') i = S.cur; }
    const m = i < 0 ? null : S.holes[i]; if (!m) return; S.holes[i] = null; const r = holeAt(i), x = r.x + 56, y = r.y + 60;
    if (m.k === 'z') { S.sc = Math.max(0, S.sc - 3); a.snd('bad'); a.fx(x, y, '−3', '#c9272d'); } else { const n = m.k === 'g' ? 5 : 1; S.sc += n; a.snd(m.k === 'g' ? 'coin' : 'pop'); a.burst(x, y, C.yel); a.fx(x, y, '+' + n, '#147a42'); } a.set(S.sc); },
  draw(g, S, a) { const W = a.W, H = a.H, P = a.pal; g.fillStyle = P.hill1; g.fillRect(0, 0, W, H); g.fillStyle = P.hill2; for (let i = 0; i < 14; i++) g.fillRect((i * 83) % W, (i * 47) % H, 18, 4);
    S.holes.forEach((m, i) => { const r = holeAt(i), hx = r.x + 56, hy = r.y + 92; sticker(g, ell(hx, hy, 46, 17), '#3a2614', { lw: 3 });
      if (m) { const e = a.reduce ? 1 : Math.min(1, m.age / 120, (m.life - m.age) / 120), u = Math.max(0, e); g.save(); g.beginPath(); g.rect(hx - 70, hy - 130, 140, 140); g.clip(); g.translate(hx, hy + 6 + (1 - u) * 80); if (m.k === 'z') hedgehog(g); else marmot(g, m.k === 'g'); g.restore(); }
      sticker(g, g2 => { g2.ellipse(hx, hy, 50, 22, 0, 0, Math.PI); g2.quadraticCurveTo(hx, hy + 20, hx + 50, hy); g2.closePath(); }, C.dirt, { lw: 3, hi: ['#a9764a', -3, -4] });
      if (S.kb && i === S.cur) focusRing(g, rrect(r.x + 4, r.y + 4, r.w - 8, r.h - 8, 18)); }); } });
})();
