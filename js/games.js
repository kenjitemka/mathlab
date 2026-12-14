/* Mathlab — тамагочийн мини тоглоом. Тоглох эрхийг зөвхөн дасгал хийж цуглуулсан оноогоор авна (MP.Pet.GAME оноо).
   1) Од барих  2) Таван хошуу мал — хос олох  3) Хашаа үсрэх  4) Морин хуурын ая  5) Тарвага барих  — энгийн тоглоом.
   6) Наадмын уралдаан  7) Тооны бөмбөлөг  8) Шагайн үржвэр  — математикийн тоглоом (E.GAMEKIND: 'maths'). Тоглоом бүр 30–70 секунд.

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
                                                        'up'|'down'|'act'|'n1'..'n4' (number keys)}; only called while playing and not ending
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
function txt(g, s, x, y, size, col, o) { o = o || {}; if (G._rec) G._rec.push({ s, col: col || INK, on: o.rim ? o.rim : o.on, size: Math.max(14, size), w: o.w || 800 }); g.font = (o.w || 800) + ' ' + Math.max(14, size) + 'px ' + (o.head ? FH : FB); g.textAlign = o.al || 'center'; g.textBaseline = 'alphabetic';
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
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'act', Spacebar: 'act', Enter: 'act', 1: 'n1', 2: 'n2', 3: 'n3', 4: 'n4' }; // n1..n4: number keys, used by the maths games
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
    def.draw(g, S, A); fxs.forEach(f => { g.globalAlpha = f.a > 450 ? Math.max(0, 1 - (f.a - 450) / 250) : 1; txt(g, f.s, f.x, f.y - (reduce ? 0 : f.a * .04), 22, dark ? (f.col === INK ? RIM : lighten(f.col, .6)) : f.col, { head: true, rim: dark ? INK : RIM }); }); g.globalAlpha = 1;
    pts.forEach(p => { g.globalAlpha = Math.max(0, 1 - p.a / 400); sticker(g, circ(p.x, p.y, 4), p.col, { lw: 2 }); }); g.globalAlpha = 1; g.restore(); hudSet(); };
  // --- overlay cards ---
  const btn = (label, cls, fn) => { const b = tx('button', 'btn big-b ' + cls, label, { type: 'button' }); b.addEventListener('click', fn); return b; };
  const hv = x => typeof x === 'function' ? x(opt) : x, hint = hv(mm('(pointer: coarse)') && def.ctlT ? def.ctlT : def.ctl); let ctlE = null;
  const show = kind => { ov.textContent = ''; ctlE = null; const k = [], bs = [];
    if (kind === 'ready') { if (def.maths) k.push(tx('span', 'gm-chip', '× ÷ Математик', { style: 'display:inline-block;padding:2px 12px;border-radius:999px;background:#e3eeff;color:#1b2a6b;font:800 14px/1.5 var(--font-body)' })); k.push(tx('h3', '', def.title), tx('p', '', def.how)); if (hint) k.push(ctlE = tx('p', 'gm-ctl', hint)); bs.push(btn('Эхлэх', 'go', begin)); }
    else if (kind === 'pause') { k.push(tx('h3', '', 'Түр зогссон'), tx('p', '', 'Оноо: ' + score)); bs.push(btn('Үргэлжлүүлэх', 'go', begin)); }
    else { k.push(tx('h3', '', 'Дууслаа!'), tx('div', 'gm-big', String(score)), tx('p', '', 'оноо')); const rl = def.result && def.result(S, A); if (rl) k.push(tx('p', 'gm-ctl', rl)); if (opt.best != null) k.push(tx('p', 'gm-ctl', 'Шилдэг: ' + Math.max(opt.best | 0, score))); if (k.length) k[k.length - 1].setAttribute('style', 'margin-bottom:12px'); /* the last line stays clear of the button ring */ if (typeof opt.again === 'function') bs.push(btn('Дахин', 'go', () => { stop(); opt.again(); })); }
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
G.register({ id: 'race', title: 'Машины уралдаан', desc: 'Чулуунаас зайлж, од цуглуулж хурдлаарай!', how: 'Чулуунаас зайлж, од цуглуулж хурдлаарай. Од 5 оноо, зам бүр оноо.', ctl: 'Зүүн/баруун талыг дар · ← →', ctlT: 'Дэлгэцийн зүүн, баруун талыг дар', w: 360, h: 460, dur: 60000,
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

/* ---------- maths question generators (pure: grade + rnd() in [0,1), nothing else) ----------
   Shared by the three maths games below and replayed by test/mathgames in test/games.test.js. They never touch the adaptive engine:
   a game is fluency practice, so a miss or a hit creates no mastery credit and no stored field. Bands: a = grades 3-4, b = grades 5-6
   (percent and decimals from grade 6), c = grades 7-12 (negatives and order of operations at 7; squares, roots, cubes, powers from 8;
   10-12 are not targeted and only have to stay correct). Every question has exactly one right option; distractors are common slips
   (off-by-one fact, wrong operation, carry, digit swap, sign, bracket) and are never equal to the key. Decimals print with a comma. */
const MQ = G.MQ = {};
MQ.rng = seed => { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
MQ.band = gr => gr <= 4 ? 'a' : gr <= 6 ? 'b' : 'c';
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1)), pk = (r, arr) => arr[Math.floor(r() * arr.length)];
const shuf = (r, arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mn = v => (v < 0 ? '−' : '') + Math.abs(v);                       // integer as text, real minus sign
const mt = t => (t < 0 ? '−' : '') + String(Math.abs(t) / 10).replace('.', ','); // tenths as text with the Mongolian decimal comma: 47 -> «4,7», 30 -> «3»
const pr = v => v < 0 ? '(' + mn(v) + ')' : mn(v);                       // a negative second operand gets brackets
const bin = (x, op, y) => ((op === '×' || op === '÷') && x < 0 && y < 0 ? '(' + mn(x) + ')' : mn(x)) + ' ' + op + ' ' + pr(y); // (−7) × (−8), −7 × 6, 5 − (−3)
const sup = n => String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
const swapD = v => { const s = String(Math.abs(v)); return s.length === 2 && s[1] !== '0' && s[0] !== s[1] ? Math.sign(v) * +(s[1] + s[0]) : NaN; }; // 47 -> 74
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const pairs = (v, fa, fb) => { const o = []; for (let a = 2; a <= fa; a++) if (v % a === 0 && v / a >= 2 && v / a <= fb) o.push([a, v / a]); return o; };
const SQS = [4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144];
// Same question twice in a round (8 × 4 and 4 × 8 count as the same) is never shown: games keep a Set of these keys.
const canon = s => s.replace(/^(\d+) ([×+]) (\d+)$/, (m, a, o, b) => +a <= +b ? m : b + ' ' + o + ' ' + a);
const fresh = (seen, make, key) => { let q; for (let k = 0; k < 24; k++) { q = make(); if (!seen || !seen.has(canon(key(q)))) break; } if (seen) seen.add(canon(key(q))); return q; };
// n options for key: must (the trap that has to be there), then the slips for this item (random order), then plain +-1, +-2, +-10 fill.
MQ.choices = (r, key, cands, n, lo, hi, must) => { const seen = new Set([key]), out = [], add = v => { if (out.length < n - 1 && Number.isInteger(v) && v >= lo && v <= hi && !seen.has(v)) { seen.add(v); out.push(v); } };
  (must || []).forEach(add); shuf(r, cands).forEach(add); shuf(r, [1, -1, 2, -2, 10, -10, 3, -3, 5, -5]).forEach(d => add(key + d)); for (let d = 1; out.length < n - 1 && d < 400; d++) { add(key + d); add(key - d); }
  const all = shuf(r, [key].concat(out)); return { opts: all, key: all.indexOf(key) }; };
const mkQ = (r, q, ask, key, cands, n, lo, hi, fact, must) => { const c = MQ.choices(r, key, cands, n, lo, hi, must); return { q, ask, opts: c.opts.map(mn), key: c.key, val: mn(key), fact: fact || (ask === 'x = ?' ? q + ', x = ' + mn(key) : q + ' = ' + mn(key)) }; };

/* ---- balloons: a target value and expressions that equal it (or nearly) ---- */
// Target: { val: text, n: number, dec: bool }. Decimal targets are kept in tenths inside the generators so no float ever decides equality.
MQ.target = (gr, r) => { const b = MQ.band(gr);
  if (b === 'a') { const v = gr <= 3 ? ri(r, 10, 60) : ri(r, 12, 99); return { val: mn(v), n: v, dec: false }; }
  if (b === 'b') { if (gr >= 6 && r() < .34) { let t; do t = ri(r, 3, 60); while (t % 10 === 0); return { val: mt(t), n: t / 10, dec: true, t }; }
    const v = r() < .6 ? ri(r, 2, 12) * ri(r, 2, 12) : ri(r, 6, 120); return { val: mn(v), n: v, dec: false }; }
  const x = r(), ints = [-20, -19, -18, -17, -16, -15, -14, -13, -12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 25, 28, 30];
  const v = gr < 8 || x < .45 ? pk(r, ints) : x < .7 ? pk(r, SQS.slice(1)) : x < .86 ? pk(r, [8, 16, 32, 64, 128, 256]) : pk(r, [100, 1000]); return { val: mn(v), n: v, dec: false }; };
// An expression whose value is v (integer). Different forms for the same v keep a round from being a lookup table.
function exprInt(b, gr, v, r) { const c = [];
  if (b === 'a') { if (v >= 2) c.push(() => { const x = ri(r, 1, v - 1); return x + ' + ' + (v - x); }); if (v <= 98) c.push(() => { const x = ri(r, 1, Math.min(40, 100 - v)); return (v + x) + ' − ' + x; });
    const fp = pairs(v, 10, 10).filter(p => gr > 3 || [2, 3, 4, 5, 10].includes(p[0]) || [2, 3, 4, 5, 10].includes(p[1])); if (fp.length) c.push(() => { const p = pk(r, fp); return r() < .5 ? p[0] + ' × ' + p[1] : p[1] + ' × ' + p[0]; }); }
  else if (b === 'b') { if (v >= 2) c.push(() => { const x = ri(r, 1, v - 1); return x + ' + ' + (v - x); }); c.push(() => { const x = ri(r, 2, Math.max(2, Math.min(60, 150 - v))); return (v + x) + ' − ' + x; });
    const fp = pairs(v, 12, 12); if (fp.length) c.push(() => { const p = pk(r, fp); return r() < .5 ? p[0] + ' × ' + p[1] : p[1] + ' × ' + p[0]; });
    const dv = []; for (let k = 2; k <= 12; k++) if (v * k <= 144) dv.push(k); if (v >= 2 && dv.length) c.push(() => { const k = pk(r, dv); return (v * k) + ' ÷ ' + k; });
    const fr = []; for (const d of [2, 3, 4, 5, 10]) for (let n = 1; n < d; n++) if (gcd(n, d) === 1 && v % n === 0 && d * (v / n) <= 120 && v / n >= 2) fr.push([n, d]); if (fr.length) c.push(() => { const [n, d] = pk(r, fr); return n + '/' + d + ' × ' + (d * (v / n)); }); }
  else { c.push(() => { for (let k = 0; k < 20; k++) { const a = ri(r, Math.max(-40, v - 40), Math.min(40, v + 40)), b2 = v - a; if (a && b2) return mn(a) + ' + ' + pr(b2); } { const k = ri(r, 2, 9); return mn(v - k) + ' + ' + k; } });
    c.push(() => { for (let k = 0; k < 20; k++) { const b2 = ri(r, -30, 30); if (b2 && Math.abs(v + b2) <= 60) return mn(v + b2) + ' − ' + pr(b2); } { const k = ri(r, 2, 9); return mn(v + k) + ' − ' + k; } });
    const av = Math.abs(v); if (v) { const fp = pairs(av, 12, 12); if (fp.length) c.push(() => { const p = pk(r, fp), a = p[0] * (r() < .5 ? 1 : -1); return bin(a, '×', v / a); });
      const dv = []; for (let k = 2; k <= 12; k++) if (av * k <= 150) dv.push(k); if (dv.length) c.push(() => { const k = pk(r, dv) * (r() < .5 ? 1 : -1); return bin(v * k, '÷', k); }); }
    if (gr >= 8) { if (SQS.includes(v)) c.push(() => Math.sqrt(v) + '²'); if (v >= 2 && v <= 12) c.push(() => '√' + v * v); for (let k = 2; k <= 10; k++) if (v === 2 ** k) c.push(() => '2' + sup(k)); if (v === 100 || v === 1000) c.push(() => '10' + sup(Math.log10(v))); } }
  return pk(r, c)(); }
function exprDec(t, r) { const c = [() => { const x = ri(r, 1, t - 1); return mt(x) + ' + ' + mt(t - x); }, () => { const x = ri(r, 1, 30); return mt(t + x) + ' − ' + mt(x); }, () => t + ' ÷ 10'];
  if (t % 5 === 0) c.push(() => t / 5 + ' × 0,5'); return pk(r, c)(); }
// A value that is close to the target the way a child would miss it.
function decoy(b, T, r) { const v = T.dec ? T.t : T.n, near = [1, -1, 2, -2, 3, -3, 10, -10];
  if (T.dec) { const c = [v + 1, v - 1, v + 5, v - 5, v + 10, v - 10, swapD(v)].filter(x => x >= 2 && x <= 90 && x !== v); return pk(r, c); }
  const c = near.map(d => v + d), lo = b === 'c' ? -40 : 1, hi = b === 'a' ? 100 : b === 'b' ? 150 : 1100;
  if (b === 'c') { c.push(-v, -v + 1, -v - 1); const q = Math.sqrt(v); if (SQS.includes(v)) c.push(2 * q, 2 * q, (q + 1) ** 2, (q - 1) ** 2, v - q); for (let k = 3; k <= 10; k++) if (v === 2 ** k) c.push(2 * k, k * k, 2 ** (k + 1), 2 ** (k - 1)); if (v === 100 || v === 1000) c.push(10 * Math.log10(v), v / 10, v * 10); }
  else { const s = swapD(v); if (!isNaN(s)) c.push(s, s); }
  const ok = c.filter(x => Number.isInteger(x) && x !== v && x >= lo && x <= hi && (b === 'c' || x >= 1)); return pk(r, ok.length ? ok : [v + 1]); }
// One balloon: { txt, val, ok }. ok -> value equals the target; otherwise a plausible near miss. seen: expressions already shown this round.
MQ.balloon = (gr, r, T, ok, seen) => { const b = MQ.band(gr);
  return fresh(seen, () => { if (T.dec) { const t = ok ? T.t : decoy(b, T, r); return { txt: exprDec(t, r), val: mt(t), ok: !!ok }; }
    const v = ok ? T.n : decoy(b, T, r); return { txt: exprInt(b, gr, v, r), val: mn(v), ok: !!ok }; }, q => q.txt); };
// Balloon text layout: one line of 16-21 px if it fits 72 px at 16 px, else two lines of 17 px split at the last operator. meas(text, size) -> width.
MQ.balloonLay = (meas, s) => { if (meas(s, 16) <= 72) { let size = 21; while (size > 16 && meas(s, size) > 72) size--; return { lines: [s], size }; }
  const i = Math.max(...[' + ', ' − ', ' × ', ' ÷ '].map(o => s.lastIndexOf(o))); return i > 0 ? { lines: [s.slice(0, i), s.slice(i + 1)], size: 17 } : { lines: [s], size: 16 }; };

/* ---- times-table facts (Шагайн үржвэр) ---- */
// Fact: { op, a, b, s1?, s2? }. m: a x b · d: (a*b) / a · q: n squared · rt: root of n squared · cb: n cubed · nm: negative product · nd: negative quotient.
MQ.pool = gr => { const hi = gr <= 4 ? 10 : 12, o = []; for (let a = gr >= 7 ? 6 : 2; a <= hi; a++) for (let b = a; b <= hi; b++) { if (gr <= 3 && ![a, b].some(x => [2, 3, 4, 5, 10].includes(x))) continue; if (gr === 6 && (a === 10 || b === 10)) continue; o.push([a, b]); } return o; };
MQ.factKey = f => f.op + f.a + 'x' + f.b + (f.s1 ? (f.s1 > 0 ? 'p' : 'n') + (f.s2 > 0 ? 'p' : 'n') : '');
MQ.deck = (gr, r, n) => { const op = () => gr >= 5 && r() < .4 ? 'd' : 'm', pool = MQ.pool(gr), mk = p => ({ a: p[0], b: p[1], op: op() });
  if (gr <= 4) return shuf(r, pool).slice(0, n).map(mk);
  if (gr <= 6) { const big = pool.filter(p => p.includes(11) || p.includes(12)), small = pool.filter(p => !p.includes(11) && !p.includes(12)), nb = Math.floor(n * .2); return shuf(r, shuf(r, small).slice(0, n - nb).concat(shuf(r, big).slice(0, nb))).map(mk); }
  const ns = Math.round(n * .25), seen = new Set(), sp = [], sgn = () => pk(r, [[-1, 1], [1, -1], [-1, -1]]);
  const mkS = t => { if (t === 'q') { const k = ri(r, 6, 15); return { op: 'q', a: k, b: k }; } if (t === 'rt') { const k = ri(r, 6, 15); return { op: 'rt', a: k, b: k }; } if (t === 'cb') { const k = ri(r, 2, 5); return { op: 'cb', a: k, b: k }; }
    const [s1, s2] = sgn(); return { op: t, a: ri(r, 2, 12), b: ri(r, 2, 12), s1, s2 }; };
  const types = gr >= 8 ? ['q', 'rt', 'cb', 'nm', 'nd'] : ['q', 'nm', 'nd'], want = ['nm', 'q'].concat(Array.from({ length: Math.max(0, ns - 2) }, () => pk(r, types)));
  for (const t of want) for (let k = 0; k < 30; k++) { const f = mkS(t); if (!seen.has(MQ.factKey(f)) && !(f.op === 'nd' && f.a * f.b > 144)) { seen.add(MQ.factKey(f)); sp.push(f); break; } }
  return shuf(r, sp.concat(shuf(r, pool).slice(0, n - sp.length).map(mk))); };
MQ.ask = (gr, f, r, flip) => { const hi = gr <= 4 ? 110 : 156, k = f.a * f.b, n = f.a;
  if (f.op === 'm') { const x = flip ? f.b : f.a, y = flip ? f.a : f.b, q = x + ' × ' + y, s = swapD(k);
    return mkQ(r, q, '= ?', k, [x * (y + 1), x * (y - 1), (x + 1) * y, (x - 1) * y, x + y, k + 10, k - 10, k + 1, k - 1, s, s], 4, 2, hi, q + ' = ' + k); }
  if (f.op === 'd') { const d = flip ? f.b : f.a, q = k + ' ÷ ' + d, a = k / d; return mkQ(r, q, '= ?', a, [a + 1, a - 1, a + 2, a - 2, d, a + 10], 4, 1, hi <= 110 ? 12 : 16, q + ' = ' + a); }
  if (f.op === 'q') { const q = n + sup(2), s = swapD(n * n); return mkQ(r, q, '= ?', n * n, [(n + 1) ** 2, (n - 1) ** 2, 2 * n, n * n + 10, n * n - 10, n * n + n, s, s], 4, 1, 260, q + ' = ' + n * n); }
  if (f.op === 'rt') { const q = '√' + n * n; return mkQ(r, q, '= ?', n, [n + 1, n - 1, n + 2, n - 2, n * n / 2, 2 * n], 4, 1, 40, q + ' = ' + n); }
  if (f.op === 'cb') { const q = n + sup(3); return mkQ(r, q, '= ?', n ** 3, [n * n, 3 * n, (n + 1) ** 3, (n - 1) ** 3, 3 * n * n], 4, 1, 260, q + ' = ' + n ** 3); }
  if (f.op === 'nm') { const x = f.s1 * (flip ? f.b : f.a), y = f.s2 * (flip ? f.a : f.b), key = x * y, q = bin(x, '×', y); return mkQ(r, q, '= ?', key, [-key, key + f.a, key - f.a, key + f.b, key - f.b, x + y], 4, -160, 160, q + ' = ' + mn(key), [-key]); }
  const dd = f.s1 * f.a * f.b, dv = f.s2 * (flip ? f.b : f.a), key = dd / dv, q = bin(dd, '÷', dv); return mkQ(r, q, '= ?', key, [-key, key + 1, key - 1, key + 2, key - 2, dv], 4, -20, 20, q + ' = ' + mn(key), [-key]); };

/* ---- mixed mental arithmetic (Наадмын уралдаан) ---- */
function raceOne(gr, r) { const b = MQ.band(gr), n = gr <= 4 ? 3 : 4;
  if (b === 'a') { const t = r(), lo3 = gr <= 3;
    if (t < .32) { const x = lo3 ? ri(r, 11, 60) : ri(r, 12, 90), y = ri(r, lo3 ? 2 : 3, Math.min(lo3 ? 30 : 60, 100 - x)), k = x + y; return mkQ(r, x + ' + ' + y, '= ?', k, [k + 10, k - 10, k + 1, k - 1, x - y, swapD(k)], n, 1, 100); }
    if (t < .64) { const x = lo3 ? ri(r, 21, 80) : ri(r, 21, 99), y = ri(r, 3, Math.min(x - 1, lo3 ? 30 : 60)), k = x - y; return mkQ(r, x + ' − ' + y, '= ?', k, [k + 10, k - 10, k + 1, k - 1, x + y, swapD(k)], n, 1, 100); }
    if (t < .82) { const x = lo3 ? ri(r, 6, 30) : ri(r, 11, 49), k = 2 * x; return mkQ(r, '2 × ' + x, '= ?', k, [x + 2, k + 1, k - 1, k + 10, k - 10, x, swapD(k)], n, 1, 100); }
    const x = 2 * (lo3 ? ri(r, 4, 30) : ri(r, 6, 50)), k = x / 2; return mkQ(r, x + ' ÷ 2', '= ?', k, [k + 1, k - 1, k + 10, k - 10, x - 2, swapD(k)], n, 1, 100); }
  if (b === 'b') { const t = r(), pct = gr >= 6;
    if (t < (pct ? .3 : .38)) { const x = ri(r, 6, 15), y = ri(r, 3, 9), k = x * y, f = r() < .5, q = f ? x + ' × ' + y : y + ' × ' + x; return mkQ(r, q, '= ?', k, [x * (y + 1), x * (y - 1), (x + 1) * y, (x - 1) * y, k + 10, k - 10, x + y, swapD(k)], n, 2, 220); }
    if (t < (pct ? .52 : .7)) { const y = ri(r, 4, 15), d = ri(r, 3, 9), x = y * d; return mkQ(r, x + ' ÷ ' + d, '= ?', y, [y + 1, y - 1, y + 2, y - 2, d, y + 10, y - 10], n, 1, 220); }
    if (!pct || t < .78) { const d = pk(r, [2, 3, 4, 5, 10]), nn = pk(r, [1, 2, 3, 4, 7, 9].filter(z => z < d && gcd(z, d) === 1)), m = ri(r, 2, 12), N = d * m, k = nn * m; return mkQ(r, N + '-ийн ' + nn + '/' + d, '= ?', k, [m, k + m, k - m, N - k, (nn + 1) * m, (nn - 1) * m, N / d + nn], n, 1, 220); }
    const p = pk(r, [10, 25, 50]), N = p === 10 ? ri(r, 2, 20) * 10 : p === 25 ? 4 * ri(r, 3, 40) : 2 * ri(r, 5, 100), k = N * p / 100;
    return mkQ(r, N + '-ийн ' + p + '%', '= ?', k, [N / 10, N / 4, N / 2, N - k, 2 * k, k / 2, k + 10, k - 10], n, 1, 220); }
  const t = r(), LO = -150, HI = 1100, e = gr >= 8 ? (t < .1 ? 'add' : t < .2 ? 'sub' : t < .3 ? 'mul' : t < .38 ? 'div' : t < .55 ? 'ord' : t < .67 ? 'pow' : t < .75 ? 'root' : t < .85 ? 'trap' : 'lin') : (t < .15 ? 'add' : t < .3 ? 'sub' : t < .48 ? 'mul' : t < .6 ? 'div' : t < .8 ? 'ord' : 'lin');
  const nz = (a, z) => { let v = ri(r, a, z); while (!v) v = ri(r, a, z); return v; };
  if (e === 'add') { const x = nz(-25, 25); let y = nz(-25, 25); if (x > 0 && y > 0) y = -y; if (x === y) y = -y; const k = x + y; return mkQ(r, mn(x) + ' + ' + pr(y), '= ?', k, [-k, x - y, k + 1, k - 1, k + 10, k - 10], 4, LO, HI); }
  if (e === 'sub') { const x = nz(-25, 25); let y = nz(-25, 25); if (x > 0 && y > 0) y = -y; const k = x - y; return mkQ(r, bin(x, '−', y), '= ?', k, [-k, x + y, k + 1, k - 1, k + 10, k - 10], 4, LO, HI); }
  if (e === 'mul') { const x = ri(r, 2, 12) * (r() < .5 ? 1 : -1); let y = ri(r, 2, 9) * (r() < .8 ? -Math.sign(x) : Math.sign(x)); if (Math.abs(x) === Math.abs(y)) y = y < 0 ? y - 1 : y + 1; const k = x * y; return mkQ(r, bin(x, '×', y), '= ?', k, [-k, k + x, k - x, k + y, k - y, x + y], 4, LO, HI); }
  if (e === 'div') { const y = ri(r, 2, 9) * (r() < .5 ? 1 : -1), k = ri(r, 2, 12) * (r() < .5 ? 1 : -1), x = y * k; return mkQ(r, bin(x, '÷', y), '= ?', k, [-k, k + 1, k - 1, y, k + 2, k - 2], 4, LO, HI); }
  if (e === 'ord') { const u = r();
    if (u < .3) { const a = ri(r, 1, 20), x = ri(r, 2, 9), y = ri(r, 2, 9), k = a + x * y; return mkQ(r, a + ' + ' + x + ' × ' + y, '= ?', k, [(a + x) * y, k + 1, k - 1, k + 10, a * x + y], 4, LO, HI, null, [(a + x) * y]); }
    if (u < .6) { const a = ri(r, 1, 9), x = ri(r, 1, 9), y = ri(r, 2, 9), k = (a + x) * y; return mkQ(r, '(' + a + ' + ' + x + ') × ' + y, '= ?', k, [a + x * y, k + 1, k - 1, k + y, k - y], 4, LO, HI, null, [a + x * y]); }
    if (u < .85) { const d = ri(r, 2, 6), m = ri(r, 2, 9), B = d * m, A = ri(r, m + 2, m + 30), k = A - m; return mkQ(r, A + ' − ' + B + ' ÷ ' + d, '= ?', k, [(A - B) / d, A - B, k + 1, k - 1, k + 10], 4, LO, HI, null, [(A - B) / d]); }
    const a = ri(r, 20, 60), x = ri(r, 2, 6), y = ri(r, 2, 9), k = a - x * y; return mkQ(r, a + ' − ' + x + ' × ' + y, '= ?', k, [(a - x) * y, k + 1, k - 1, k + 10, k - 10], 4, LO, HI, null, [(a - x) * y]); }
  if (e === 'pow') { const [x, y] = pk(r, [[2, 5], [2, 4], [2, 6], [3, 3], [3, 4], [4, 3], [5, 2], [5, 3], [10, 2], [10, 3], [5, 0], [1, 7], [7, 0], [6, 2], [9, 2]]), k = x ** y; return mkQ(r, x + sup(y), '= ?', k, [x * y, x ** (y + 1), y === 0 ? 0 : x ** (y - 1), y ** x, x + y, 0], 4, LO, HI); }
  if (e === 'root') { const x = ri(r, 6, 15); return mkQ(r, '√' + x * x, '= ?', x, [x + 1, x - 1, x + 2, x - 2, x * x / 2, 2 * x], 4, LO, HI); }
  if (e === 'trap') { const x = ri(r, 2, 9); if (r() < .5) return mkQ(r, '(−' + x + ')' + sup(2), '= ?', x * x, [-x * x, 2 * x, x * x + x, x * x - x], 4, LO, HI, null, [-x * x]); return mkQ(r, '−' + x + sup(2), '= ?', -x * x, [x * x, -2 * x, -x * x - x, -x * x + x], 4, LO, HI, null, [x * x]); }
  let x = ri(r, -9, 15); if (!x) x = 6; const ty = ri(r, 0, 3);
  if (ty === 0) { const bb = ri(r, 2, 20), c = x + bb; return mkQ(r, 'x + ' + bb + ' = ' + mn(c), 'x = ?', x, [c + bb, bb - c, -x, c], 4, LO, HI); }
  if (ty === 1) { const bb = ri(r, 2, 20), c = x - bb; return mkQ(r, 'x − ' + bb + ' = ' + mn(c), 'x = ?', x, [c - bb, -x, c, bb - c], 4, LO, HI); }
  if (ty === 2) { const k = ri(r, 2, 9), c = k * x; return mkQ(r, k + 'x = ' + mn(c), 'x = ?', x, [c - k, c + k, -x, c], 4, LO, HI); }
  const k = ri(r, 2, 6), bb = ri(r, 1, 15), c = k * x + bb; return mkQ(r, k + 'x + ' + bb + ' = ' + mn(c), 'x = ?', x, [c - bb, (c + bb) / k, c / k + bb, -x, x + 1, x - 1], 4, LO, HI); }
MQ.race = (gr, r, seen) => fresh(seen, () => raceOne(gr, r), q => q.q);
// Range each band keeps its answers and options in (the tests hold the games to it).
MQ.range = (kind, gr) => { const b = MQ.band(gr); return kind === 'shagai' ? (b === 'c' ? [-160, 260] : [1, gr <= 4 ? 110 : 156]) : b === 'a' ? [1, 100] : b === 'b' ? [1, 220] : [-150, 1100]; };
const shagai = (g, x, y, s, fill) => { g.save(); g.translate(x, y); g.scale(s, s); sticker(g, g2 => { g2.moveTo(-12, -8); g2.quadraticCurveTo(0, -16, 12, -8); g2.quadraticCurveTo(16, 0, 12, 8); g2.quadraticCurveTo(0, 14, -12, 8); g2.quadraticCurveTo(-16, 0, -12, -8); g2.closePath(); }, fill, { lw: 2.5, hi: ['#fff', -2, -3] }); fillShape(g, ell(0, 0, 5, 4), INK, .22); g.restore(); };
/* ---------- shared bits of the three maths games ---------- */
const seedOf = () => Math.floor(Math.random() * 4294967296);
const gradeOf = a => { const g = a.look && +a.look.grade; return g >= 3 && g <= 12 ? g : 5; }; // 3..12, default 5
// Font size that keeps s inside maxW (never below 14).
const fitSize = (g, s, size, maxW, fam) => { g.font = '800 ' + size + 'px ' + fam; const w = g.measureText ? (g.measureText(s) || {}).width : 0; return w > maxW ? Math.max(14, Math.floor(size * maxW / w)) : size; };
const inRect = (e, r) => e.x >= r.x && e.x <= r.x + r.w && e.y >= r.y && e.y <= r.y + r.h;
// The «correct fact» card every maths game shows after a miss: it teaches, it never punishes (no red, no loss wording). Shown 3 s; a tap or Enter after 0.7 s moves on.
const HOLD = 3000, SKIP = 700;
function factCard(g, x, y, w, h, head, fact, size) { sticker(g, rrect(x, y, w, h, 14), C.cream, { lw: 3 }); txt(g, head, x + w / 2, y + 22, 15, INK, { on: C.cream, w: 700 });
  txt(g, fact, x + w / 2, y + h - 15, fitSize(g, fact, size, w - 24, FH), INK, { head: true, on: C.cream }); }
// Right-answer mark: a tick in a white disc with a navy ring (readable on tan, grass and sky, both themes). Wrong picks differ by shape: a dashed outline.
const badge = (g, x, y) => { sticker(g, circ(x, y, 11), '#ffffff', { lw: 3 }); line(g, [[x - 5, y + 1], [x - 1, y + 5], [x + 6, y - 5]], '#147a42', 3.2); };
const dashed = (g, f) => { g.lineJoin = 'round'; g.beginPath(); f(g); g.setLineDash([7, 5]); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.setLineDash([]); };
// Keys 1-4 pick an option; arrows move; Enter/space confirms. Shell passes digits as 'n1'..'n4'.
const numKey = e => e.t === 'key' && /^n[1-4]$/.test(e.k) ? +e.k[1] - 1 : -1;
const bonusOn = gr => gr < 7; // a small speed bonus for grades 3-6 only; older pupils are not paid for guessing fast

/* ---- Наадмын уралдаан: уралдааны морь, зөв хариу бүр хурдлуулна (maths) ---- */
const RTRK = { x0: 76, x1: 280, fin: 322, lane: [134, 194, 254], bot: 278, panel: 286 }; // horse centre x at 0 and at the line; finish line x; lane centres; track bottom; question card top
const raceOpts = n => n === 3 ? [0, 1, 2].map(i => ({ x: 16, y: 356 + i * 56, w: 328, h: 50 })) : [0, 1, 2, 3].map(i => ({ x: 16 + i % 2 * 168, y: 356 + (i >> 1) * 80, w: 160, h: 72 }));
function horse(g, x, y, s, col, hi, mane, rider, ph) {
  g.save(); g.translate(x, y); g.scale(s, s); const sw = Math.sin(ph) * 9, sw2 = -sw, leg = (lx, d, c) => { const pts = [[lx, 6], [lx + d * .5, 17], [lx + d, 27]]; line(g, pts, INK, 8); line(g, pts, c, 4.5); };
  const tail = [[-24, -6], [-37, 2], [-39, 15]]; line(g, tail, INK, 9); line(g, tail, mane, 5);
  leg(-14, sw2, lighten(col, .25)); leg(16, sw, lighten(col, .25)); leg(-19, sw, col); leg(11, sw2, col);
  sticker(g, ell(0, 0, 27, 14), col, { hi: [hi, -3, -4], lw: 2.5 });
  sticker(g, poly([[6, -4], [8, -26], [16, -38], [30, -44], [31, -34], [24, -26], [20, -12]]), mane, { lw: 2.5 }); // the mane, behind the neck
  sticker(g, poly([[12, -6], [22, -30], [32, -38], [44, -33], [51, -20], [46, -13], [35, -16], [27, -6]]), col, { hi: [hi, -2, -3], lw: 2.5 }); // neck and head as one shape
  sticker(g, poly([[30, -37], [33, -47], [38, -36]]), col, { lw: 2 }); fillShape(g, circ(41, -24, 2.6), INK);
  line(g, [[2, -24], [20, -20]], INK, 7); line(g, [[2, -24], [20, -20]], rider[0], 4); // the arm holding the reins
  sticker(g, ell(-3, -22, 8, 11, .15), rider[0], { lw: 2.5 }); sticker(g, circ(-2, -41, 7.5), '#ffd2a8', { lw: 2.5 }); sticker(g, poly([[-10, -43], [-2, -55], [7, -43]]), rider[1], { lw: 2 });
  g.restore(); }
function flags(g, x, y, n, w) { for (let i = 0; i < n; i++) { const fx = x + (i + .5) * w / n, sag = Math.sin((i + .5) / n * Math.PI) * 6; sticker(g, poly([[fx - 6, y + sag], [fx + 6, y + sag], [fx, y + sag + 14]]), [C.red, C.yel, C.grn, C.blu][i % 4], { lw: 2 }); } }
G.register({ id: 'mrace', title: 'Наадмын уралдаан', maths: true, desc: 'Математиктай тоглоом. Зөв хариу бүр морийг хурдлуулна!', how: 'Бодлогын зөв хариуг дар. Зөв бол морь чинь хурдална, алдвал түр удаашрана.',
  ctl: o => (o && o.grade <= 4 ? 'Хариу дар · 1–3 · ↑ ↓ ба зай' : 'Хариу дар · 1–4 · ← → ↑ ↓ ба зай'), ctlT: 'Хариугаа дар', w: 360, h: 520,
  init: a => { const gr = gradeOf(a), r = MQ.rng(seedOf()), S = { gr, r, seen: new Set(), p: 0, rv: [{ p: 0, v: 1000 / 46, ph: 0, done: 0 }, { p: 0, v: 1000 / 56, ph: 2.1, done: 0 }], q: null, qt: 0, ph: 'ask', fbT: 0, picked: -1, good: false, stumble: 0, burst: 0, leg: 0, fin: false, place: 0, sc: 0, sel: 0, kb: false, asked: 0, hits: 0 };
    S.q = MQ.race(gr, r, S.seen); a.say('Бодлого: ' + S.q.q + ' ' + S.q.ask); return S; },
  hud: S => ({ info: 'Зам ' + Math.min(100, Math.floor(S.p / 10)) + '%' }),
  update(S, dt, a) { const sec = a.t / 1000, sp = (9 + .2 * sec + .6 * Math.max(0, sec - 70)) * (S.stumble > 0 ? .5 : 1);
    if (!S.fin) { S.p += sp * dt / 1000; if (S.burst > 0) { const d = Math.min(S.burst, dt); S.p += 32 * d / 900; S.burst -= d; } S.leg += (sp + (S.burst > 0 ? 30 : 0)) * dt / 1000 * .5; }
    if (S.stumble > 0) S.stumble -= dt;
    for (const v of S.rv) if (!v.done) { v.p += v.v * (1 + .22 * Math.sin(sec / 1.9 + v.ph)) * dt / 1000; v.leg = (v.leg || 0) + v.v * dt / 2000; if (v.p >= 1000) { v.p = 1000; v.done = a.t; } }
    if (!S.fin && S.p >= 1000) { S.p = 1000; S.fin = true; S.ph = 'done'; S.place = 1 + S.rv.filter(v => v.done).length; S.sc += [15, 8, 3][S.place - 1]; a.set(S.sc); a.snd(S.place === 1 ? 'mast' : 'level'); a.say(S.place + '-р байр. ' + S.sc + ' оноо.'); a.end(1800); }
    if (S.ph === 'fb' && a.t - S.fbT >= (S.good ? 300 : HOLD)) { S.ph = 'ask'; S.q = MQ.race(S.gr, S.r, S.seen); S.qt = a.t; S.picked = -1; S.asked++; a.say('Бодлого: ' + S.q.q + ' ' + S.q.ask); } },
  input(S, e, a) { if (S.fin) return; const R = raceOpts(S.q.opts.length), n = R.length;
    if (S.ph === 'fb') { if (!S.good && a.t - S.fbT > SKIP && (e.t === 'down' || (e.t === 'key' && e.k === 'act'))) S.fbT = a.t - HOLD; return; }
    let i = -1; if (e.t === 'down') { S.kb = false; i = R.findIndex(r => inRect(e, r)); }
    else if (e.t === 'key') { S.kb = true; const k = numKey(e); if (k >= 0) i = k < n ? k : -1; else if (e.k === 'act') i = S.sel; else { const d = { left: -1, right: 1, up: n === 4 ? -2 : -1, down: n === 4 ? 2 : 1 }[e.k]; if (d) { const m = S.sel + d; if (m >= 0 && m < n && !(n === 4 && Math.abs(d) === 1 && (m >> 1) !== (S.sel >> 1))) S.sel = m; } } }
    if (i < 0) return; const Q = S.q; S.picked = i; S.good = i === Q.key; S.ph = 'fb'; S.fbT = a.t; S.sel = i; const c = R[i];
    if (S.good) { const add = 3 + (bonusOn(S.gr) && a.t - S.qt < (S.gr <= 4 ? 7000 : 5000) ? 1 : 0); S.sc += add; S.hits++; S.burst = Math.min(1800, S.burst + 900); a.set(S.sc); a.snd('ok'); a.burst(c.x + c.w / 2, c.y + c.h / 2, C.yel); a.fx(c.x + c.w / 2, c.y, '+' + add, '#147a42'); a.say('Зөв. ' + Q.fact); }
    else { S.stumble = 1300; a.snd('hint'); a.say('Зөв хариу: ' + Q.fact); } },
  draw(g, S, a) { const W = a.W, H = a.H, P = a.pal, off = a.reduce ? 0 : S.p * 1.6, Q = S.q, R = raceOpts(Q.opts.length), dk = P.dark, LN = RTRK.lane, TB = RTRK.bot, SC = .8;
    g.fillStyle = P.sky; g.fillRect(0, 0, W, TB); g.fillStyle = P.sky2; g.fillRect(0, 56, W, 56);
    const hill = (o, col, hg, k, base) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, base); for (let x = 0; x <= W; x += 10) g.lineTo(x, base - hg - Math.sin((x + o) / k) * hg * .6); g.lineTo(W, base); g.fill(); };
    hill(off * .1, P.hill2, 26, 60, 112); hill(off * .25, P.hill1, 14, 40, 120);
    g.fillStyle = P.sand; g.fillRect(0, 108, W, TB - 108); g.fillStyle = P.sandD; for (const y of [108, 164, 224, TB - 4]) g.fillRect(0, y, W, 4);
    for (let i = 0; i < 3; i++) for (let x = -(off % 56) - 56; x < W; x += 56) g.fillRect(x + 20, LN[i] + 22, 16, 3);
    g.fillStyle = P.hill1; g.fillRect(0, TB, W, H - TB); g.fillStyle = P.hill2; g.fillRect(0, TB, W, 6);
    // start line, finish gate: checker strip, two posts, a string of flags
    g.fillStyle = dk ? RIM : INK; g.globalAlpha = .5; g.fillRect(52, 108, 3, TB - 108); g.globalAlpha = 1;
    const ck = (TB - 108) / 14; for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? INK : RIM; g.fillRect(RTRK.fin, 108 + k * ck, 7, ck + .5); } line(g, [[RTRK.fin, 108], [RTRK.fin, TB]], INK, 1.5);
    line(g, [[56, 54], [RTRK.fin - 6, 54]], dk ? RIM : INK, 1.5); flags(g, 58, 54, 11, RTRK.fin - 72); sticker(g, rrect(49, 40, 7, 68, 3), C.wood, { lw: 2 }); sticker(g, rrect(RTRK.fin - 3, 40, 7, 68, 3), C.wood, { lw: 2 }); sticker(g, poly([[RTRK.fin + 4, 40], [RTRK.fin + 24, 47], [RTRK.fin + 4, 54]]), C.yel, { lw: 2 });
    const hx = p => RTRK.x0 + Math.min(1, p / 1000) * (RTRK.x1 - RTRK.x0), bob = ph => a.reduce ? 0 : Math.abs(Math.sin(ph)) * -2.5;
    horse(g, hx(S.rv[0].p), LN[0] + bob(S.rv[0].leg || 0), SC, '#e9e6f2', '#ffffff', '#8e98b5', ['#6aa5f5', '#2f6fd6'], a.reduce ? 0 : (S.rv[0].leg || 0) * 2);
    horse(g, hx(S.rv[1].p), LN[1] + bob(S.rv[1].leg || 0), SC, '#7a5a46', '#96735a', '#3a2a22', ['#ff8fa3', '#d9506a'], a.reduce ? 0 : (S.rv[1].leg || 0) * 2);
    shadow(g, hx(S.p), LN[2] + 24, 26); horse(g, hx(S.p), LN[2] + bob(S.leg) + (S.stumble > 0 && !a.reduce ? 3 : 0), SC, S.stumble > 0 ? '#c9a07a' : '#c97b3a', '#e09a55', '#4a2f1a', [C.yel, C.red], a.reduce || S.stumble > 0 ? 0 : S.leg * 2);
    sticker(g, rrect(6, LN[2] - 12, 36, 26, 13), C.yel, { lw: 2.5 }); txt(g, 'Чи', 24, LN[2] + 7, 16, INK, { head: true, on: C.yel });
    // question card
    const PY = RTRK.panel;
    if (S.fin) { sticker(g, rrect(16, PY, 328, 60, 16), C.cream, { lw: 3 }); txt(g, S.place + '-р байр!', W / 2, PY + 41, 32, INK, { head: true, on: C.cream }); }
    else if (S.ph === 'fb' && !S.good) factCard(g, 16, PY, 328, 60, 'Зөв хариу:', Q.fact, 26);
    else { sticker(g, rrect(16, PY, 328, 60, 16), C.cream, { lw: 3 }); const eq = Q.ask === 'x = ?';
      if (eq) { txt(g, Q.q, W / 2, PY + 31, fitSize(g, Q.q, 28, 300, FH), INK, { head: true, on: C.cream }); txt(g, 'x = ?', W / 2, PY + 52, 17, INK, { head: true, on: C.cream }); }
      else { const s = Q.q + ' = ?'; txt(g, s, W / 2, PY + 41, fitSize(g, s, 32, 300, FH), INK, { head: true, on: C.cream }); } }
    // answer buttons
    R.forEach((r, i) => { const sel = S.ph === 'fb' && i === S.picked, rev = S.ph === 'fb' && i === Q.key, fill = sel && S.good ? '#d3f3dd' : BAL[(i * 2 + 1) % 6], rr = rrect(r.x, r.y, r.w, r.h, 16);
      g.globalAlpha = sel && !S.good ? .55 : S.fin ? .6 : 1; sticker(g, rr, fill, { hi: [lighten(fill, .5), -3, -4] }); g.globalAlpha = 1; if (sel && !S.good) dashed(g, rr);
      const s = Q.opts[i]; txt(g, s, r.x + r.w / 2, r.y + r.h / 2 + 10, fitSize(g, s, 30, r.w - 56, FH), INK, { head: true, on: fill });
      if (S.kb) { fillShape(g, circ(r.x + 20, r.y + r.h / 2, 12), RIM); txt(g, String(i + 1), r.x + 20, r.y + r.h / 2 + 5, 14, INK, { head: true, on: RIM }); }
      if (rev) { focusRing(g, rrect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 18)); badge(g, r.x + r.w - 22, r.y + 22); }
      if (S.kb && S.ph === 'ask' && i === S.sel) focusRing(g, rrect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 18)); }); } });

/* ---- Тооны бөмбөлөг: зорилтот тоотой тэнцүү илэрхийллийг хагална (maths; the old pop, upgraded in place: same id, same best) ---- */
const PSLOT = [48, 136, 224, 312];
G.register({ id: 'pop', title: 'Тооны бөмбөлөг', maths: true, desc: 'Математиктай тоглоом. Зорилтот тоотой тэнцүү бөмбөлгийг хагал: 3 + 4, 2 × 6…', how: 'Дээр бичсэн тоотой тэнцүү бөмбөлгийг л хага. Бусдыг нь орхи.', ctl: 'Бөмбөлөг дар · ← → сонгоод зай', ctlT: 'Бөмбөлөг дар', w: 360, h: 460,
  init: a => { const gr = gradeOf(a), r = MQ.rng(seedOf()), S = { gr, b: MQ.band(gr), r, T: MQ.target(gr, r), got: 0, bad: 0, sc: 0, bs: [], last: -1000, id: 0, sel: -1, kb: false, fb: null, since: 0, slots: [], pops: 0, spawned: 0, total: { a: 42, b: 42, c: 48 }[MQ.band(gr)], over: false, seen: new Set(), lastDec: null }; a.say('Хагалах тоо: ' + S.T.val); return S; },
  hud: S => ({ info: 'Үлдсэн бөмбөлөг ' + (S.total - S.spawned + S.bs.filter(b => !b.gone).length) }), // no clock: the round is a fixed number of balloons
  result: S => 'Зөв: ' + S.got + ' · Буруу: ' + S.bad,
  update(S, dt, a) { const el = a.t, W = a.W, H = a.H, b = S.b, gap = { a: 1300, b: 1050, c: 900 }[b], sp = { a: [.55, .8], b: [.75, 1.1], c: [.9, 1.3] }[b];
    if (S.fb) { if (el - S.fb.t < HOLD) { S.last += dt; S.bs.forEach(x => { x.born += dt; }); return; } S.fb = null; } // the fact card is up: balloons and the spawn clock wait
    if (S.spawned < S.total && el - S.last > gap) { S.last = el; S.spawned++; const ok = S.since >= 4 || S.r() < (S.b === 'a' ? .22 : .27); S.since = ok ? 0 : S.since + 1;
      let q; for (let k = 0; k < 4; k++) { q = MQ.balloon(S.gr, S.r, S.T, ok, S.seen); if (q.ok || q.val !== S.lastDec) break; } if (!q.ok) S.lastDec = q.val; // not the same near miss twice in a row
      let s; do s = Math.floor(S.r() * 4); while (S.slots.includes(s)); S.slots = [s, S.slots[0]].filter(x => x != null);
      S.bs.push({ id: ++S.id, x: PSLOT[s] + ri(S.r, -4, 4), y: H + 54, v: sp[0] + S.r() * (sp[1] - sp[0]) + (b === 'a' ? 0 : el / 90000), txt: q.txt, val: q.val, ok: q.ok, col: BAL[ri(S.r, 0, 5)], w: S.r() * 6, born: el }); }
    for (const b2 of S.bs) { b2.y -= b2.v; if (!a.reduce) b2.w += .03; if (b2.gone) b2.y -= 6; } S.bs = S.bs.filter(b2 => b2.y > -70); if (S.spawned >= S.total && !S.bs.length && !S.over) { S.over = true; a.end(400); } },
  input(S, e, a) { if (S.fb) { if (a.t - S.fb.t > SKIP && (e.t === 'down' || (e.t === 'key' && e.k === 'act'))) S.fb = null; return; }
    const live = () => S.bs.filter(b => !b.gone && b.y > 30 && b.y < a.H - 10).sort((p, q) => p.x - q.x); let hit = null;
    if (e.t === 'down') { S.kb = false; for (let i = S.bs.length - 1; i >= 0; i--) { const b = S.bs[i], dx = (e.x - b.x) / 46, dy = (e.y - b.y) / 52; if (dx * dx + dy * dy < 1) { hit = b; break; } } }
    else if (e.t === 'key') { S.kb = true; const L = live(); if (!L.length) return; let i = L.findIndex(b => b.id === S.sel);
      if (e.k === 'left' || e.k === 'right') { i = i < 0 ? 0 : Math.max(0, Math.min(L.length - 1, i + (e.k === 'right' ? 1 : -1))); S.sel = L[i].id; return; } if (e.k === 'act' || e.k === 'up') hit = L[Math.max(0, i)]; }
    if (!hit || hit.gone) return; S.bs.splice(S.bs.indexOf(hit), 1); S.pops++;
    if (hit.ok) { const add = 3 + (bonusOn(S.gr) && a.t - hit.born < 4000 ? 1 : 0); S.sc += add; S.got++; a.snd('pop'); a.burst(hit.x, hit.y, C.yel); a.fx(hit.x, hit.y, '+' + add, '#147a42'); a.say('Зөв, +' + add);
      if (S.got % 5 === 0) { const old = S.T.val; do S.T = MQ.target(S.gr, S.r); while (S.T.val === old); S.bs.forEach(o => { o.ok = false; o.gone = 1; }); a.snd('level'); a.fx(a.W / 2, a.H / 2, 'Шинэ тоо!', INK); a.say('Шинэ тоо: ' + S.T.val); } }
    else { S.bad++; S.sc = Math.max(0, S.sc - 2); S.fb = { t: a.t, txt: hit.txt, val: hit.val, goal: S.T.val }; a.snd('hint'); a.say(hit.txt + ' = ' + hit.val + '. Зорилт ' + S.T.val + ' биш.'); } a.set(S.sc); },
  draw(g, S, a) { const W = a.W, H = a.H, P = a.pal; g.fillStyle = P.sky; g.fillRect(0, 0, W, H); g.fillStyle = P.sky2; g.fillRect(0, H * .6, W, H * .4);
    const cl = (x, y) => { x = a.reduce ? x : (x + a.t / 90) % (W + 120) - 60; fillShape(g, ell(x, y, 38, 12), '#fff', P.dark ? .18 : .7); fillShape(g, ell(x + 14, y - 10, 22, 12), '#fff', P.dark ? .18 : .7); }; cl(60, 120); cl(250, 240); cl(140, 350);
    const meas = (t, sz) => { g.font = '800 ' + sz + 'px ' + FH; return g.measureText ? (g.measureText(t) || {}).width || 0 : t.length * 9; };
    for (const b of S.bs) { const bx = b.x + Math.sin(b.w) * 5, by = b.y, st = []; for (let k = 0; k <= 8; k++) st.push([bx + Math.sin(k / 8 * TAU) * 5, by + 47 + k * 22 / 8]); line(g, st, P.dark ? RIM : INK, 1.5); // a 22 px S-shaped string
      sticker(g, poly([[bx - 6, by + 46], [bx + 6, by + 46], [bx, by + 37]]), b.col, { lw: 2.5 }); sticker(g, ell(bx, by, 43, 47), b.col, { hi: [lighten(b.col, .55), -6, -7] }); fillShape(g, ell(bx - 19, by - 24, 6, 9, -.5), '#fff', .9);
      const L = MQ.balloonLay(meas, b.txt); if (L.lines.length === 1) txt(g, b.txt, bx, by + 7, L.size, INK, { head: true, on: b.col }); else { txt(g, L.lines[0], bx, by - 2, L.size, INK, { head: true, on: b.col }); txt(g, L.lines[1], bx, by + 17, L.size, INK, { head: true, on: b.col }); }
      if (S.kb && b.id === S.sel) focusRing(g, ell(bx, by, 47, 51)); }
    sticker(g, rrect(W / 2 - 74, 8, 148, 54, 16), C.cream, { lw: 3 }); txt(g, 'Хагалах тоо', W / 2, 27, 14, INK, { on: C.cream, w: 700 }); txt(g, S.T.val, W / 2, 55, 30, INK, { head: true, on: C.cream });
    if (S.fb) factCard(g, 20, H - 82, W - 40, 70, 'Зорилт ' + S.fb.goal + ' · энэ бөмбөлөг:', S.fb.txt + ' = ' + S.fb.val, 24); } });

/* ---- Шагайн үржвэр: үржвэрийн хариуг агуулсан шагайг дар (maths) ---- */
const SGF = ['#f3e2c4', '#efd7ae', '#ffe3b3', '#e9cf9f'];
const sgTile = i => ({ x: 14 + i % 2 * 172, y: 142 + (i >> 1) * 116, w: 160, h: 104 });
// A knucklebone, about 94 x 62 px at s = 1: concave top edge (6 px), belly (8 px), one ridge. No context scale, so the ink stays 3 px.
const shagaiBig = (g, x, y, s, fill) => { const k = (a, b) => [x + a * s, y + b * s];
  sticker(g, g2 => { g2.moveTo(...k(-41, -29)); g2.quadraticCurveTo(...k(0, -17), ...k(41, -29)); g2.quadraticCurveTo(...k(53, -2), ...k(41, 25)); g2.quadraticCurveTo(...k(0, 41), ...k(-41, 25)); g2.quadraticCurveTo(...k(-53, -2), ...k(-41, -29)); g2.closePath(); }, fill, { lw: 3, hi: ['#ffffff', -2 * s, -3 * s] });
  line(g, [k(-24, 19), k(0, 25), k(24, 19)], INK, 3); };
G.LAYOUT = { race: raceOpts, shagai: sgTile }; // hit rectangles, read by the tests (every one must stay >= 48 logical px)
G.register({ id: 'mshagai', title: 'Шагайн үржвэр', maths: true, desc: 'Математиктай тоглоом. Үржвэрийн хариутай шагайг дар.', how: 'Бодлогын хариуг агуулсан шагайг дар. Алдсан үржвэр удалгүй дахин гарна.', ctl: 'Шагай дар · 1–4 · ← → ↑ ↓ ба зай', ctlT: 'Зөв хариутай шагайг дар', w: 360, h: 460,
  init: a => { const gr = gradeOf(a), r = MQ.rng(seedOf()), S = { gr, r, queue: MQ.deck(gr, r, 12).map(f => ({ f, re: 0 })), total: 12, first: 1, cur: null, qt: 0, ph: 'ask', fbT: 0, picked: -1, good: false, sel: 0, kb: false, miss: {}, log: [], sc: 0, fly: null };
    const nx = S.queue.shift(); S.cur = Object.assign(MQ.ask(gr, nx.f, r, false), { f: nx.f, re: 0 }); S.log.push(MQ.factKey(nx.f)); a.say('Бодлого: ' + S.cur.q); return S; },
  hud: S => ({ info: 'Бодлого ' + Math.min(S.first, S.total) + '/' + S.total + (S.cur && S.cur.re ? ' · дахин' : '') }), // the counter stays at 12; a returned fact is marked, not counted
  update(S, dt, a) { if (S.ph !== 'fb' || a.t - S.fbT < (S.good ? 450 : HOLD)) return;
    if (!S.queue.length) { S.ph = 'done'; a.end(500); return; } const nx = S.queue.shift(); if (!nx.re) S.first++; S.cur = Object.assign(MQ.ask(S.gr, nx.f, S.r, nx.re % 2 === 1), { f: nx.f, re: nx.re }); S.log.push(MQ.factKey(nx.f)); S.ph = 'ask'; S.qt = a.t; S.picked = -1; S.fly = null; a.say('Бодлого: ' + S.cur.q); },
  input(S, e, a) { if (S.ph === 'fb') { if (!S.good && a.t - S.fbT > SKIP && (e.t === 'down' || (e.t === 'key' && e.k === 'act'))) S.fbT = a.t - HOLD; return; } if (S.ph !== 'ask') return;
    let i = -1; if (e.t === 'down') { S.kb = false; i = [0, 1, 2, 3].findIndex(k => inRect(e, sgTile(k))); }
    else if (e.t === 'key') { S.kb = true; const k = numKey(e); if (k >= 0) i = k; else if (e.k === 'act') i = S.sel; else { const d = { left: -1, right: 1, up: -2, down: 2 }[e.k]; if (d) { const m = S.sel + d; if (m >= 0 && m < 4 && !(Math.abs(d) === 1 && (m >> 1) !== (S.sel >> 1))) S.sel = m; } } }
    if (i < 0) return; const Q = S.cur, t = sgTile(i); S.picked = i; S.sel = i; S.good = i === Q.key; S.ph = 'fb'; S.fbT = a.t; S.fly = { i, t: a.t };
    if (S.good) { const add = (Q.re ? 3 : 4) + (bonusOn(S.gr) && !Q.re && a.t - S.qt < (S.gr <= 4 ? 7000 : 4500) ? 2 : 0); S.sc += add; a.set(S.sc); a.snd('ok'); a.burst(t.x + t.w / 2, t.y + t.h / 2, C.yel); a.fx(t.x + t.w / 2, t.y + 10, '+' + add, '#147a42'); a.say('Зөв. ' + Q.fact); }
    else { const k = MQ.factKey(Q.f); a.snd('hint'); a.say('Зөв хариу: ' + Q.fact); if ((S.miss[k] | 0) < 2) { S.miss[k] = (S.miss[k] | 0) + 1; S.queue.splice(Math.min(2, S.queue.length), 0, { f: Q.f, re: Q.re + 1 }); } } },
  draw(g, S, a) { const W = a.W, H = a.H, P = a.pal, Q = S.cur; g.fillStyle = P.sky; g.fillRect(0, 0, W, H); g.fillStyle = P.hill2; g.fillRect(0, 118, W, H - 118); g.fillStyle = P.hill1; g.fillRect(0, 132, W, H - 132);
    sticker(g, rrect(24, 38, 312, 94, 18), C.wood, { lw: 3, hi: [C.woodL, -3, -4] }); sticker(g, rrect(36, 50, 288, 70, 12), C.cream, { lw: 2.5 });
    const s = Q.q + ' = ?'; txt(g, s, W / 2, 99, fitSize(g, s, 44, 268, FH), INK, { head: true, on: C.cream });
    if (Q.re) { sticker(g, rrect(24, 8, 72, 26, 13), C.yel, { lw: 2.5 }); txt(g, 'дахин', 60, 27, 15, INK, { head: true, on: C.yel }); } // a fact that came back
    for (let i = 0; i < 4; i++) { const t = sgTile(i), cx = t.x + t.w / 2, cy = t.y + t.h / 2, sel = S.ph !== 'ask' && i === S.picked, rev = S.ph === 'fb' && i === Q.key, rr = rrect(t.x, t.y, t.w, t.h, 18);
      sticker(g, rr, P.sand, { lw: 3 }); g.globalAlpha = sel && !S.good ? .55 : 1; shagaiBig(g, cx, cy, 1, SGF[i]); g.globalAlpha = 1; if (sel && !S.good) dashed(g, rr);
      txt(g, Q.opts[i], cx, cy + 11, fitSize(g, Q.opts[i], 32, 80, FH), INK, { head: true, on: SGF[i] });
      if (S.kb) { fillShape(g, circ(t.x + 18, t.y + 18, 12), RIM); txt(g, String(i + 1), t.x + 18, t.y + 23, 14, INK, { head: true, on: RIM }); }
      if (rev) { focusRing(g, rrect(t.x - 2, t.y - 2, t.w + 4, t.h + 4, 20)); badge(g, t.x + t.w - 20, t.y + 20); }
      if (S.kb && S.ph === 'ask' && i === S.sel) focusRing(g, rrect(t.x - 2, t.y - 2, t.w + 4, t.h + 4, 20)); }
    if (S.ph === 'fb' && !S.good) factCard(g, 30, 372, 300, 74, 'Зөв хариу:', Q.fact, 30);
    else { const f = S.fly, q = f ? (a.reduce ? 1 : Math.min(1, (a.t - f.t) / 300)) : 1, t = f ? sgTile(f.i) : null; if (f && q < 1) shagaiBig(g, W / 2 + (t.x + t.w / 2 - W / 2) * q, 410 + (t.y + t.h / 2 - 410) * q - Math.sin(q * Math.PI) * 40, .6 - q * .3, '#ffd8a8'); } } });

/* ---- 6. Шагай харваа: зөв мөчид дарж харвуулаа шагай руу явуулна ---- */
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
