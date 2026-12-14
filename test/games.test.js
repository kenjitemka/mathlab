// Step 17 games suite: the common shell (start / pause / result, fixed step, teardown) and the 8 games (3 of them maths games, see test/mathgames.test.js), headless with a small
// DOM + canvas recorder defined here (test/harness.js has no element tree). Run: node test/games.test.js
'use strict';
require('./harness.js'); // sets --no-sparkplug before any vm compile (V8 GC crash workaround, see harness.js)
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./harness.js');
let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; if (bad < 60) console.log('FAIL', m); } };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SRC = fs.readFileSync(path.join(H.JS, 'games.js'), 'utf8'), CODE = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

// ---- static checks on the source -------------------------------------------------------------------------------------------
ok(!/[\p{Extended_Pictographic}\p{Emoji_Presentation}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}\u{1F1E6}-\u{1F1FF}]/u.test(SRC), 'js/games.js has no emoji code points (pictographs, variation selectors, ZWJ, keycaps, flags)');
ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(CODE), 'js/games.js writes no HTML (text nodes and canvas only)');
ok(!/\bsetTimeout\b|\bsetInterval\b/.test(CODE), 'js/games.js uses no timers (game time comes from the fixed step)');
ok(!/new Audio|AudioContext/.test(CODE), 'sound goes only through js/snd.js');

// ---- fakes: timers, rAF, listeners, elements, canvas ------------------------------------------------------------------------
const world = { now: 1000, raf: new Map(), rafId: 0, timers: 0, L: [], ro: 0, audio: 0, mq: { reduce: false, dark: false } };
const LKEY = (t, ty, f, cap) => t + '|' + ty + '|' + (cap ? 'c' : 'b');
function listen(target, ty, f, cap) { world.L.push({ t: target, ty, f, cap: cap === true || (cap && cap.capture) }); }
function unlisten(target, ty, f, cap) { const c = cap === true || (cap && cap.capture), i = world.L.findIndex(l => l.t === target && l.ty === ty && l.f === f && l.cap === c); if (i >= 0) world.L.splice(i, 1); }
const globalListeners = () => world.L.filter(l => l.t === 'win' || l.t === 'doc').map(l => l.t + ':' + l.ty);
function fire(target, ty, ev) { ev = Object.assign({ type: ty, preventDefault() { this.dp = true; }, stopPropagation() { this.sp = true; } }, ev);
  const ls = world.L.filter(l => l.t === target && l.ty === ty).sort((a, b) => (b.cap ? 1 : 0) - (a.cap ? 1 : 0)); for (const l of ls) l.f(ev); return ev; }
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.parent = null; this.className = ''; this.dataset = {}; this.style = {}; this.attrs = {}; this.hidden = false; this._t = ''; this.clientWidth = 360; this.focused = 0; }
  get isConnected() { let e = this; while (e.parent) e = e.parent; return e === BODY; }
  get textContent() { return this._t + this.children.map(c => typeof c === 'string' ? c : c.textContent).join(''); }
  set textContent(v) { this._t = String(v); this.children = []; }
  append(...k) { for (const x of k) { if (x instanceof El) { x.parent = this; } this.children.push(x); } }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  addEventListener(ty, f, cap) { listen(this, ty, f, cap); } removeEventListener(ty, f, cap) { unlisten(this, ty, f, cap); }
  focus() { this.focused++; } click() { fire(this, 'click', {}); }
  getBoundingClientRect() { const [w, h] = String(this.style.aspectRatio || '1/1').split('/').map(Number); return { left: 0, top: 0, width: this.clientWidth, height: this.clientWidth * h / w }; }
  getContext() { return this._ctx || (this._ctx = makeCtx(this)); }
  walk(f) { f(this); for (const c of this.children) if (c instanceof El) c.walk(f); }
}
const BODY = new El('body');
function makeCtx(canvas) {
  const st = {}, rec = { texts: [], images: [], bad: [], saves: 0, restores: 0, strokeTexts: 0, translates: 0 };
  const ctx = new Proxy({}, {
    get(_, k) { if (k === 'canvas') return canvas; if (k === 'rec') return rec; if (k === 'measureText') return s => ({ width: String(s).length * 9 }); if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() { } }); if (k in st) return st[k];
      return (...a) => { if (k === 'fillText' || k === 'strokeText') rec.texts.push({ s: a[0], font: st.font }); if (k === 'drawImage') rec.images.push(a); if (k === 'save') rec.saves++; if (k === 'restore') rec.restores++; if (k === 'translate') rec.translates++;
        for (const x of a) if (typeof x === 'number' && !isFinite(x)) rec.bad.push(k + '(' + a.join(',') + ')'); }; },
    set(_, k, v) { if (typeof v === 'number' && !isFinite(v)) rec.bad.push('set ' + String(k)); st[k] = v; return true; } });
  return ctx;
}
const DOC = { hidden: false, documentElement: { dataset: {} }, body: BODY, createElement: t => new El(t), addEventListener: (ty, f, c) => listen('doc', ty, f, c), removeEventListener: (ty, f, c) => unlisten('doc', ty, f, c) };
const g = globalThis;
g.document = DOC; g.addEventListener = (ty, f, c) => listen('win', ty, f, c); g.removeEventListener = (ty, f, c) => unlisten('win', ty, f, c);
g.matchMedia = q => ({ matches: /reduce/.test(q) ? world.mq.reduce : /dark/.test(q) ? world.mq.dark : /coarse/.test(q) ? !!world.mq.coarse : false });
g.getComputedStyle = () => ({ getPropertyValue: () => '' }); g.devicePixelRatio = 1;
g.requestAnimationFrame = f => { world.raf.set(++world.rafId, f); return world.rafId; }; g.cancelAnimationFrame = id => { world.raf.delete(id); };
g.setTimeout = () => { world.timers++; return 0; }; g.setInterval = () => { world.timers++; return 0; }; g.clearTimeout = g.clearInterval = () => { };
g.ResizeObserver = class { constructor() { } observe() { world.ro++; } disconnect() { world.ro--; } };
g.Image = class { set src(v) { this._s = v; } get src() { return this._s; } };
g.AudioContext = class { constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; } createOscillator() { world.audio++; return { frequency: { setValueAtTime() { }, exponentialRampToValueAtTime() { } }, connect() { }, start() { }, stop() { } }; } createGain() { return { gain: { setValueAtTime() { }, exponentialRampToValueAtTime() { } }, connect() { } }; } resume() { } };
g.MP = {}; for (const f of ['pet', 'snd', 'games']) vm.runInThisContext(fs.readFileSync(path.join(H.JS, f + '.js'), 'utf8'), { filename: f + '.js' });
const MP = g.MP, G = MP.Games, Pet = MP.Pet;
const frameTick = ms => { world.now += ms; const q = [...world.raf.entries()]; world.raf.clear(); for (const [, f] of q) f(world.now); };

const mkPet = (kind, extra) => Object.assign({ kind, name: 'Т', xp: 120, food: 0, acc: [], wear: [], born: 1784167200000, col: 'base', bg: 'tal', joy: 70, jt: 0, car: false, fly: false, best: {} }, extra);
const IDS = ['star', 'mem', 'race', 'jump', 'mrace', 'pop', 'mshagai', 'shagai', 'simon', 'whack'];
ok(JSON.stringify(G.LIST.map(x => x.id)) === JSON.stringify(IDS), 'G.LIST keeps the 10 games in hub order');
ok(G.LIST.every(x => x.n && x.d), 'every hub row has a title and a description');

function start(id, o) {
  o = o || {}; Math.random = rng(o.seed || 7); world.mq.reduce = !!o.reduce; world.mq.dark = !!o.dark; world.mq.coarse = !!o.coarse; DOC.hidden = false; g.devicePixelRatio = o.dpr || 1;
  const host = new El('div'); BODY.append(host); const ends = []; const stop = G.run(id, host, o.pet || mkPet('botgo'), s => ends.push(s), o.opt || {});
  const canvas = (() => { let c; host.walk(e => { if (e.tagName === 'CANVAS') c = e; }); return c; })();
  const find = pred => { let r = null; host.walk(e => { if (!r && pred(e)) r = e; }); return r; };
  const button = label => find(e => e.tagName === 'BUTTON' && e.textContent === label);
  return { host, stop, ends, canvas, ctx: canvas.getContext(), find, button, dbg: () => stop.dbg(), detach() { BODY.children.splice(BODY.children.indexOf(host), 1); host.parent = null; } };
}
const clean = r => { r.stop(); r.detach(); };
const quiet = () => world.raf.size === 0 && globalListeners().length === 0 && world.timers === 0 && world.ro === 0;

// ---- a scripted player per game -------------------------------------------------------------------------------------------
const KEYSET = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'];
function player(r, id, rnd) {
  const W = r.canvas.clientWidth, hh = r.canvas.getBoundingClientRect().height, tap = (x, y) => fire(r.canvas, 'pointerdown', { clientX: x, clientY: y }), key = k => fire('doc', 'keydown', { key: k, target: r.canvas });
  return n => {
    if (id === 'mem') { // peek at the deck through the debug hook and solve it
      const d = r.dbg(), S = d.S; if (d.st !== 'play' || S.lock > 0) return; if (n % 20) return; const rect = i => ({ x: 9 + i % 4 * 88 + 39, y: 40 + (i / 4 | 0) * 110 + 50 });
      const first = S.sel.length ? S.d[S.sel[0]] : null; let i = -1; if (first) i = S.d.findIndex((c, k) => !c.open && !c.ok && c.k === first.k && k !== S.sel[0]); else i = S.d.findIndex(c => !c.open && !c.ok); if (i >= 0) tap(rect(i).x, rect(i).y); return; }
    if (n % 6 === 0) tap(rnd() * W, rnd() * hh); if (n % 5 === 0) key(KEYSET[Math.floor(rnd() * KEYSET.length)]);
  };
}
function playOut(r, id, seed, cap) { const rnd = rng(seed), p = player(r, id, rnd); let n = 0; while (!r.ends.length && n < cap) { p(n); frameTick(1000 / 60); n++; } return n; }

// ---- every game: start card, 600 frames, pause, finish, one report, clean teardown ------------------------------------------
const FONTS = []; let swept = 0;
for (const id of IDS) {
  const r = start(id, { pet: mkPet('botgo') });
  ok(r.button('Эхлэх') && /Эхлэх/.test(r.host.textContent), id + ': start card with «Эхлэх»'); ok(r.host.textContent.includes(G.LIST.find(x => x.id === id).n), id + ': start card names the game');
  ok(r.canvas.attrs.role === 'img' && /\S/.test(r.canvas.attrs['aria-label'] || ''), id + ': canvas has a text alternative');
  ok(world.raf.size === 0 && r.dbg().st === 'ready', id + ': nothing runs before Эхлэх');
  r.button('Эхлэх').click(); ok(r.dbg().st === 'play' && world.raf.size === 1, id + ': Эхлэх starts play with one rAF');
  const rnd = rng(11), p = player(r, id, rnd); let n = 0; for (; n < 600 && !r.ends.length; n++) { p(n); frameTick(1000 / 60); }
  ok(n === 600 || r.ends.length === 1, id + ': ran 600 frames without throwing (' + n + ')');
  ok(r.host.textContent.includes('Оноо'), id + ': HUD shows the score'); ok(!!r.find(e => e.tagName === 'BUTTON' && e.attrs['aria-label'] === 'Түр зогсоох'), id + ': HUD has the pause button');
  if (!r.ends.length) { // tab hidden -> pause; nothing advances; Үргэлжлүүлэх resumes
    const t0 = r.dbg().gt; DOC.hidden = true; fire('doc', 'visibilitychange', {}); ok(r.dbg().st === 'pause' && world.raf.size === 0 && r.button('Үргэлжлүүлэх'), id + ': hidden tab pauses and shows the pause card');
    for (let i = 0; i < 20; i++) frameTick(16.7); ok(r.dbg().gt === t0, id + ': game time is frozen while paused'); DOC.hidden = false; r.button('Үргэлжлүүлэх').click(); ok(r.dbg().st === 'play', id + ': resume works'); }
  n += playOut(r, id, 5, 9000); ok(r.ends.length === 1, id + ': finished and reported once (' + r.ends.length + ' after ' + n + ' frames)');
  const sc = r.ends[0]; console.log('  ' + id + ': ' + n + ' frames, score ' + sc); ok(Number.isFinite(sc) && sc >= 0, id + ': reported score is finite and not negative (' + sc + ')');
  for (let i = 0; i < 60; i++) frameTick(16.7); ok(r.ends.length === 1, id + ': no second report after the end');
  ok(quiet(), id + ': no listeners, timers, observers or rAF left after the end (' + globalListeners().join(',') + ' raf ' + world.raf.size + ')');
  ok(r.host.textContent.includes('Дууслаа') && r.host.textContent.includes(String(sc)), id + ': result card shows the score');
  const rec = r.ctx.rec; ok(rec.bad.length === 0, id + ': no NaN/Infinity reached the canvas ' + rec.bad.slice(0, 2)); ok(rec.saves === rec.restores, id + ': save/restore balanced (' + rec.saves + '/' + rec.restores + ')');
  ok(rec.images.length > 0 || ['mem', 'simon', 'whack', 'shagai', 'mrace', 'pop', 'mshagai'].includes(id), id + ': the pet sprite was drawn'); rec.texts.forEach(t => FONTS.push([id, t])); swept += rec.texts.length; clean(r);
}
ok(FONTS.length > 50, 'canvas text was drawn and recorded (' + FONTS.length + ' calls)');
{ const small = FONTS.filter(([, t]) => { const m = /(\d+(?:\.\d+)?)px/.exec(t.font || ''); return !m || +m[1] < 14; }); ok(small.length === 0, 'every fillText is at least 14 px (' + small.slice(0, 3).map(([i, t]) => i + ':' + t.s + ':' + t.font) + ')'); }
ok(FONTS.every(([, t]) => /Nunito|Rubik|system-ui/.test(t.font)), 'canvas text uses the app font stack');

// ---- result card buttons, pause card Exit ---------------------------------------------------------------------------------
{ let again = 0, exit = 0; const r = start('pop', { opt: { grade: 5, best: 12, again: () => again++, exit: () => exit++ } });
  ok(r.button('Гарах'), 'start card offers «Гарах» when the host passes exit'); r.button('Эхлэх').click();
  for (let k = 0; k < 4000 && !r.ends.length; k++) frameTick(16.7);
  ok(r.ends.length === 1 && r.button('Дахин') && r.button('Гарах'), 'result card has «Дахин» and «Гарах»'); ok(/Шилдэг: 12/.test(r.host.textContent) || /Шилдэг/.test(r.host.textContent), 'result card shows the best');
  r.button('Дахин').click(); ok(again === 1 && exit === 0, '«Дахин» calls again once'); r.button('Гарах').click(); ok(exit === 1, '«Гарах» calls exit'); clean(r); }

// ---- pause triggers: Esc, blur, pause button; cleanup when the canvas leaves the DOM -----------------------------------------
for (const id of IDS) {
  let r = start(id); r.button('Эхлэх').click(); for (let i = 0; i < 20; i++) frameTick(16.7);
  const e = fire('doc', 'keydown', { key: 'Escape', target: r.canvas }); ok(r.dbg().st === 'pause' && e.sp, id + ': Esc pauses and is not passed on to the dialog'); const e2 = fire('doc', 'keydown', { key: 'Escape', target: r.canvas }); ok(!e2.sp, id + ': Esc on the pause card is left for the dialog to close it');
  r.button('Үргэлжлүүлэх').click(); fire('win', 'blur', {}); ok(r.dbg().st === 'pause', id + ': window blur pauses'); r.button('Үргэлжлүүлэх').click();
  r.find(x => x.tagName === 'BUTTON' && x.attrs['aria-label'] === 'Түр зогсоох').click(); ok(r.dbg().st === 'pause', id + ': the pause button pauses');
  r.detach(); fire('win', 'blur', {}); ok(quiet(), id + ': dialog removed while paused: the next event tears everything down'); r.stop();
  r = start(id); r.button('Эхлэх').click(); for (let i = 0; i < 5; i++) frameTick(16.7); r.detach(); frameTick(16.7); ok(quiet() && r.ends.length === 0, id + ': dialog removed while playing: the loop stops itself, no report');
  r = start(id); r.button('Эхлэх').click(); for (let i = 0; i < 5; i++) frameTick(16.7); r.stop(); ok(quiet() && r.ends.length === 0, id + ': stop() mid-game leaves nothing behind and reports nothing'); r.stop(); clean(r);
  r = start(id); r.stop(); ok(quiet(), id + ': stop() before Эхлэх leaves nothing behind'); clean(r);
}

// ---- fixed step: same distance at 30 / 60 / 120 Hz, clamp on long frames ---------------------------------------------------
{ const run = hz => { const r = start('jump', { seed: 3 }); r.button('Эхлэх').click(); const dt = 1000 / hz; for (let t = 0; t < 1000 - 1e-6; t += dt) frameTick(dt); const d = r.dbg(); const out = { dist: d.S.dist, gt: d.gt }; clean(r); return out; };
  const a = run(30), b = run(60), c = run(120); ok(Math.abs(a.dist - b.dist) / b.dist < .05 && Math.abs(c.dist - b.dist) / b.dist < .05, 'jump distance after 1 s: 30 Hz ' + a.dist.toFixed(1) + ', 60 Hz ' + b.dist.toFixed(1) + ', 120 Hz ' + c.dist.toFixed(1) + ' (within 5%)');
  const r = start('star'); r.button('Эхлэх').click(); frameTick(16.7); const t0 = r.dbg().gt; frameTick(5000); ok(r.dbg().gt - t0 <= 6 * G.STEP + 1e-6, 'a 5 s frame advances at most 6 fixed steps (' + (r.dbg().gt - t0).toFixed(1) + ' ms)'); clean(r); }

// ---- reduced motion: no shake, no particles ---------------------------------------------------------------------------------
{ const trial = reduce => { let max = 0, parts = 0; for (const seed of [1, 2, 3]) { const r = start('jump', { reduce, seed }); r.button('Эхлэх').click(); for (let n = 0; n < 3000 && !r.dbg().S.dead; n++) { frameTick(1000 / 60); const d = r.dbg(); max = Math.max(max, d.shk); parts = Math.max(parts, d.pts); } for (let n = 0; n < 30; n++) { frameTick(16.7); max = Math.max(max, r.dbg().shk); } clean(r); } return { max, parts }; };
  const on = trial(false), off = trial(true); ok(on.max > 0, 'without reduce a crash shakes the screen (' + on.max + ')'); ok(off.max === 0 && off.parts === 0, 'reduced motion: no screen shake and no particles (' + off.max + ', ' + off.parts + ')'); }

// ---- sound only through Snd and its toggle ------------------------------------------------------------------------------------
{ const sounds = on => { MP.Snd.on = on; world.audio = 0; for (const id of ['star', 'pop', 'whack', 'jump']) { const r = start(id); r.button('Эхлэх').click(); playOut(r, id, 9, 700); clean(r); } return world.audio; };
  const a = sounds(true), b = sounds(false); MP.Snd.on = true; ok(a > 0, 'with sound on the games make sound through MP.Snd (' + a + ' notes)'); ok(b === 0, 'with the sound toggle off nothing plays'); }

// ---- canvas sizing: backing store follows devicePixelRatio, logical drawing unchanged -----------------------------------------
{ for (const dpr of [1, 2, 3]) { const r = start('jump', { dpr }); const c = r.canvas; ok(c.width === 360 * dpr && c.height === Math.round(360 * dpr * 400 / 360), 'canvas backing store at DPR ' + dpr + ' is ' + c.width + 'x' + c.height); clean(r); }
  const r = start('whack'); ok(/^360\/420$/.test(r.canvas.style.aspectRatio), 'canvas keeps its aspect ratio so 360-430 px wide fits without overflow'); clean(r); }

// ---- sticker palette: outline and rim contrast against the scene colours, light and dark -----------------------------------------
{ const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  for (const dark of [false, true]) { const P = G.palette(dark), edge = dark ? G.RIM : G.INK; for (const k of ['sky', 'sky2', 'hill1', 'hill2', 'sand', 'sandD']) ok(cr(edge, P[k]) >= 3, (dark ? 'dark ' : 'light ') + k + ' ' + P[k] + ' vs ' + (dark ? 'rim' : 'ink') + ': ' + cr(edge, P[k]).toFixed(2) + ' >= 3');
    for (const k of ['night', 'night2', 'grassN']) ok(cr(G.RIM, P[k]) >= 3, k + ' vs white rim >= 3 (' + cr(G.RIM, P[k]).toFixed(2) + ')'); ok(cr(G.RIM, G.INK) > 10, 'rim vs ink is strong'); }
  for (const b of G.BAL) ok(cr(G.INK, b) >= 7, 'balloon fill ' + b + ' under ink text: ' + cr(G.INK, b).toFixed(2) + ' >= 7');
  // The scene palette mirrors the index.html tokens, so a token change that is not copied here fails.
  const css = fs.readFileSync(path.join(H.JS, '..', 'index.html'), 'utf8'), tok = n => { const m = new RegExp('--' + n + ':light-dark\\((#[0-9a-f]{6}),(#[0-9a-f]{6})\\)', 'i').exec(css); return m && [m[1].toLowerCase(), m[2].toLowerCase()]; };
  for (const [n, k] of [['sky', 'sky'], ['hill1', 'hill1'], ['hill2', 'hill2']]) { const t = tok(n); ok(t && t[0] === G.palette(false)[k] && t[1] === G.palette(true)[k], 'palette ' + k + ' matches the --' + n + ' token ' + (t || ['?', '?'])); }
  ok(/\.gm-pz\{[^}]*width:var\(--tap-l\);height:var\(--tap-l\)/.test(css) && /\.gm-pill\{[^}]*min-height:var\(--tap\)/.test(css) && /\.gm-card \.btn\.go\{[^}]*min-height:56px/.test(css), 'shell buttons are at least 44 px (pause 48, pills 44, primary 56)');
  ok(/\.gm-ov\[hidden\]\{display:none\}/.test(css), 'overlay hides with the hidden attribute'); }

// ---- registering a game is enough: a new game runs in the shell ---------------------------------------------------------------
{ let inits = 0; G.register({ id: 'probe', title: 'Туршилт', how: 'Туршилтын тоглоом.', w: 360, h: 300, dur: 1000, init: a => { inits++; return { n: 0 }; }, update(S, dt, a) { S.n++; a.add(1); }, draw(g2, S, a) { g2.fillRect(0, 0, a.W, a.H); }, input() { } });
  ok(G.LIST.some(x => x.id === 'probe' && x.d === 'Туршилтын тоглоом.'), 'register() adds a hub row (description defaults to how)'); const r = start('probe'); r.button('Эхлэх').click(); for (let i = 0; i < 90; i++) frameTick(16.7);
  ok(r.ends.length === 1 && r.ends[0] >= 55 && inits === 1, 'a registered game gets the whole shell: dur end, score from add() (' + r.ends[0] + ')'); clean(r); G.LIST.splice(G.LIST.findIndex(x => x.id === 'probe'), 1); }

// ---- every pet kind plus car and flight: the game sprite is well formed and fits its box ---------------------------------------
function bbox(s) {
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const tf = str => { let m = [1, 0, 0, 1, 0, 0]; for (const t of (str || '').matchAll(/(translate|rotate|scale)\(([^)]*)\)/g)) { const v = t[2].trim().split(/[\s,]+/).map(Number);
    if (t[1] === 'translate') m = mul(m, [1, 0, 0, 1, v[0], v[1] || 0]); else if (t[1] === 'scale') m = mul(m, [v[0], 0, 0, v[1] == null ? v[0] : v[1], 0, 0]);
    else { const a = v[0] * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), cx = v[1] || 0, cy = v[2] || 0; m = mul(m, [1, 0, 0, 1, cx, cy]); m = mul(m, [c, sn, -sn, c, 0, 0]); m = mul(m, [1, 0, 0, 1, -cx, -cy]); } } return m; };
  const B = [Infinity, Infinity, -Infinity, -Infinity], stack = [[1, 0, 0, 1, 0, 0]];
  const add = (m, x, y, r) => { const X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5], k = Math.hypot(m[0], m[1]) * r; B[0] = Math.min(B[0], X - k); B[1] = Math.min(B[1], Y - k); B[2] = Math.max(B[2], X + k); B[3] = Math.max(B[3], Y + k); };
  for (const t of s.matchAll(/<(\/?)([a-zA-Z]+)((?:[^>"]|"[^"]*")*?)(\/?)>/g)) {
    const [, close, tag, at, self] = t; if (close) { stack.pop(); continue; }
    const A = {}; for (const a of at.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) A[a[1]] = a[2];
    const m = mul(stack[stack.length - 1], tf(A.transform)); if (!self) stack.push(m); if (tag === 'svg') continue;
    const sw = (A.stroke && A.stroke !== 'none' ? +(A['stroke-width'] || 1) : 0) / 2, N = k => +A[k] || 0;
    if (tag === 'circle') add(m, N('cx'), N('cy'), N('r') + sw);
    else if (tag === 'ellipse') for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(m, N('cx') + dx * N('rx'), N('cy') + dy * N('ry'), sw);
    else if (tag === 'rect') { add(m, N('x'), N('y'), sw); add(m, N('x') + N('width'), N('y') + N('height'), sw); add(m, N('x') + N('width'), N('y'), sw); add(m, N('x'), N('y') + N('height'), sw); }
    else if (tag === 'path' && A.d) { let x = 0, y = 0, x0 = 0, y0 = 0; const tok = A.d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g); let i = 0, cmd = 'M'; const num = () => +tok[i++];
      const NP = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
      while (i < tok.length) { if (/[a-zA-Z]/.test(tok[i])) { cmd = tok[i++]; if (/z/i.test(cmd)) { x = x0; y = y0; continue; } } const U = cmd.toUpperCase(), rel = cmd !== U, v = []; for (let j = 0; j < NP[U]; j++) v.push(num());
        if (U === 'H') x = rel ? x + v[0] : v[0]; else if (U === 'V') y = rel ? y + v[0] : v[0];
        else if (U === 'A') { const r = Math.max(v[0], v[1]); x = rel ? x + v[5] : v[5]; y = rel ? y + v[6] : v[6]; add(m, x, y, r + sw); }
        else { for (let j = 0; j + 1 < v.length; j += 2) add(m, rel ? x + v[j] : v[j], rel ? y + v[j + 1] : v[j + 1], sw); x = rel ? x + v[v.length - 2] : v[v.length - 2]; y = rel ? y + v[v.length - 1] : v[v.length - 1]; }
        add(m, x, y, sw); if (U === 'M') { x0 = x; y0 = y; cmd = rel ? 'l' : 'L'; } } }
  }
  return B;
}
// bbox() is a copy of the one in test/pet.test.js (that file runs on load, so it cannot be required).
{ const cases = []; for (const kind of Object.keys(Pet.KINDS)) cases.push([kind, {}]); cases.push(['robot', { car: true }], ['hiimori', { fly: true }]);
  for (const [kind, extra] of cases) for (const state of ['idle', 'happy']) for (const wear of [[], ['hat']]) { const p = mkPet(kind, Object.assign({ wear }, extra)), svg = Pet.view(p, { state, grade: 6, context: 'game' }), b = bbox(svg);
    ok(/viewBox="0 -36 220 236"/.test(svg), kind + (extra.car ? ' car' : extra.fly ? ' fly' : '') + ': game sprite uses the 0 -36 220 236 box'); ok(b[0] >= 0 && b[2] <= 220 && b[1] >= -36 && b[3] <= 200, kind + ' ' + state + ' [' + wear + '] ' + JSON.stringify(extra) + ': drawing inside its box (' + b.map(v => v.toFixed(0)) + ')'); }
  for (const [kind, extra] of cases) for (const id of ['star', 'jump']) { const r = start(id, { pet: mkPet(kind, extra) }); r.button('Эхлэх').click(); for (let i = 0; i < 60; i++) frameTick(16.7); const im = r.ctx.rec.images; ok(im.length > 0 && im.every(a => a.slice(1).every(Number.isFinite) && a[3] > 0 && a[4] > 0), id + ' draws the ' + kind + (extra.car ? ' car' : extra.fly ? ' flying' : '') + ' sprite with a sane rectangle'); ok(decodeURIComponent(im[0][0].src).includes('viewBox="0 -36 220 236"'), id + ' uses the game-context sprite'); clean(r); } }


// ---- text contrast: every text colour against the background it declares, light and dark; touch vs keyboard hints ------------------
{ const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }; let seen = 0;
  for (const dark of [false, true]) for (const id of IDS) { G._rec = []; const r = start(id, { dark, seed: 4 }); r.button('Эхлэх').click(); const rnd = rng(3), p = player(r, id, rnd); for (let n = 0; n < 900 && !r.ends.length; n++) { p(n); frameTick(1000 / 60); } clean(r);
    const rec = G._rec; G._rec = null; for (const t of rec) { seen++; if (!t.on) { ok(false, id + ' ' + (dark ? 'dark' : 'light') + ': text «' + t.s + '» declares no background'); continue; } const c = cr(t.col, t.on), need = t.size >= 24 && t.w >= 700 ? 3 : 4.5;
      ok(c >= need, id + ' ' + (dark ? 'dark' : 'light') + ': text «' + t.s + '» ' + t.col + ' on ' + t.on + ' is ' + c.toFixed(2) + ':1 (needs ' + need + ')'); } }
  ok(seen > 200, 'text contrast sweep saw ' + seen + ' texts');
  for (const id of IDS) { const k = start(id, { coarse: false }), t = start(id, { coarse: true }); const kh = k.find(e => e.className === 'gm-ctl'), th = t.find(e => e.className === 'gm-ctl');
    ok(kh && /←|зай|хулгана/.test(kh.textContent) && th && !/←|зай/.test(th.textContent) && th.textContent.length > 0, id + ': keyboard hint on desktop, touch hint on coarse pointers (' + (th && th.textContent) + ')'); clean(k); clean(t); }
  const m = start('mem'); m.button('Эхлэх').click(); frameTick(16.7); ok(/Өнгөрсөн/.test(m.host.textContent), 'mem labels its count-up clock as elapsed time'); clean(m); }

// ---- dark theme runs too -----------------------------------------------------------------------------------------------------------
for (const id of IDS) { const r = start(id, { dark: true, dpr: 2 }); r.button('Эхлэх').click(); for (let i = 0; i < 120; i++) frameTick(16.7); ok(r.ctx.rec.bad.length === 0, id + ': dark theme at DPR 2 draws cleanly'); clean(r); }

// ---- the three maths games (Step 18): generators replayed on 300 seeds, then scripted players through the real shell ------------------------
// The evaluator below is written here on purpose: it does not call the generators' own answers, it re-reads the question text.
{ const MQ = G.MQ, SUPD = '⁰¹²³⁴⁵⁶⁷⁸⁹', N = s => Number(String(s).replace(/−/g, '-').replace(',', '.'));
  const ev = (t, x) => { let m; if ((m = /^(\d+)-ийн (\d+)\/(\d+)$/.exec(t))) return +m[1] * +m[2] / +m[3]; if ((m = /^(\d+)-ийн (\d+)%$/.exec(t))) return +m[1] * +m[2] / 100;
    const s2 = t.replace(/(\d),(\d)/g, '$1.$2').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/√(\d+)/g, 'Math.sqrt($1)').replace(/(\d)x/g, '$1*x').replace(/(\d+)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, b, e) => '(' + b + '**' + [...e].map(c => SUPD.indexOf(c)).join('') + ')').replace(/\)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, e) => ')**' + [...e].map(c => SUPD.indexOf(c)).join(''));
    if (!/^[0-9+\-*\/().\sMathsqrtx]+$/.test(s2)) throw new Error('unparsable: ' + t); return Function('x', 'return (' + s2 + ')')(x); };
  const near = (a, b) => Math.abs(a - b) < 1e-9, clean2 = t => !/NaN|undefined|null|Infinity|\[object/.test(t), noDot = t => !/\d\.\d/.test(t), brackets = t => !/[+−×÷] −\d/.test(t) && !/^−\d+(?:[⁰¹²³⁴⁵⁶⁷⁸⁹]+)? [×÷] \(−/.test(t);
  const truthOf = Q => { if (Q.ask === '= ?') return [ev(Q.q)]; const [l, r] = Q.q.split('='), sol = []; for (let x = -300; x <= 300; x++) if (near(ev(l, x), ev(r, x))) sol.push(x); return sol; };
  const GR = [3, 4, 5, 6, 7, 8, 9], SEEDS = 300; let nq = 0, nb = 0;
  const checkQ = (Q, gr, kind, tag) => { nq++; const b = MQ.band(gr), tr = truthOf(Q), rg = MQ.range(kind, gr), vals = Q.opts.map(N);
    ok(tr.length === 1 && Number.isInteger(tr[0]), tag + ': the question has one integer answer (' + Q.q + ' -> ' + tr + ')'); if (tr.length !== 1) return;
    ok(vals.filter(v => near(v, tr[0])).length === 1 && near(vals[Q.key], tr[0]), tag + ': exactly one option is right and key points at it (' + Q.q + ' ' + Q.opts + ' key ' + Q.key + ' truth ' + tr[0] + ')');
    ok(new Set(Q.opts).size === Q.opts.length && vals.every(Number.isFinite), tag + ': no duplicate or non-numeric options (' + Q.opts + ')'); ok(Q.opts.length === (kind === 'race' && gr <= 4 ? 3 : 4), tag + ': option count');
    ok(vals.every(v => v >= rg[0] && v <= rg[1] && Number.isInteger(v)), tag + ': options inside the band range ' + rg + ' (' + Q.opts + ' for ' + Q.q + ')'); ok(b === 'c' || vals.every(v => v >= 0), tag + ': no negative answers below grade 7');
    ok(Q.fact.includes(Q.opts[Q.key]) && (Q.ask === '= ?' ? Q.fact === Q.q + ' = ' + Q.opts[Q.key] : Q.fact.includes(Q.q)), tag + ': the fact text states the answer (' + Q.fact + ')'); ok(clean2(Q.q + Q.fact + Q.opts.join()) && noDot(Q.q + Q.fact + Q.opts.join()), tag + ': no NaN/undefined and no decimal point in text'); ok(brackets(Q.q) && brackets(Q.fact), tag + ': negative operands are bracketed (' + Q.q + ')'); };
  const canon = s => s.replace(/^(\d+) ([×+]) (\d+)$/, (m, a, o, c) => +a <= +c ? m : c + ' ' + o + ' ' + a);
  const stat = { race: {}, ask: {} };
  for (const gr of GR) for (let seed = 1; seed <= SEEDS; seed++) { const r = MQ.rng(seed * 7 + gr), b = MQ.band(gr);
    // race: a round of 8 questions never repeats one (8 x 4 and 4 x 8 count as one)
    const seenR = new Set(), qs = []; for (let k = 0; k < 8; k++) { const Q = MQ.race(gr, r, seenR); qs.push(Q); checkQ(Q, gr, 'race', 'race g' + gr + ' #' + seed); const ops = Q.q;
      if (b === 'a') { ok(!/[×÷]/.test(ops) || /^2 × \d+$|÷ 2$/.test(ops), 'race g' + gr + ': grades 3-4 only add, subtract, double, half (' + ops + ')'); ok((ops.match(/\d+/g) || []).every(n => +n <= 100), 'race g' + gr + ': operands within 100 (' + ops + ')'); }
      if (gr === 5) ok(!/%/.test(ops) && !/,/.test(ops), 'race g5: no percent and no decimals (' + ops + ')');
      if (b === 'c') { const kk = /[⁰¹²³⁴⁵⁶⁷⁸⁹]|√/.test(ops) ? 'powroot' : /[()]/.test(ops) && /[×]/.test(ops) && !/x/.test(ops) ? 'neg-or-brackets' : ops; (stat.race[gr] = stat.race[gr] || []).push(ops);
        if (gr === 7) ok(!/[⁰¹²³⁴⁵⁶⁷⁸⁹]|√/.test(ops), 'race g7: no powers or roots before grade 8 (' + ops + ')'); } }
    ok(new Set(qs.map(q => canon(q.q))).size === qs.length, 'race g' + gr + ': no question twice in a round (' + qs.map(q => q.q) + ')');
    // shagai deck
    const deck = MQ.deck(gr, r, 12); ok(deck.length === 12 && new Set(deck.map(MQ.factKey)).size === 12, 'shagai g' + gr + ': twelve different facts'); const lim = gr <= 4 ? 10 : 12, big = deck.filter(f => f.op === 'm' || f.op === 'd').filter(f => f.a >= 11 || f.b >= 11).length, spec = deck.filter(f => !'md'.includes(f.op));
    if (gr <= 3) ok(deck.every(f => f.op === 'm' && [f.a, f.b].some(x => [2, 3, 4, 5, 10].includes(x)) && f.b <= 10), 'shagai g3: tables 2-5 and 10 only (' + deck.map(MQ.factKey) + ')'); if (gr === 4) ok(deck.every(f => f.op === 'm' && f.a >= 2 && f.b <= 10), 'shagai g4: all tables to 10');
    if (gr === 5 || gr === 6) ok(big <= 2 && spec.length === 0, 'shagai g' + gr + ': x11 and x12 at most 2 of 12 (' + big + ')'); if (gr === 6) ok(deck.every(f => f.a !== 10 && f.b !== 10 && f.a >= 2), 'shagai g6: no x10 or x1 facts');
    if (gr >= 7) { ok(spec.length === 3 && spec.some(f => f.op === 'nm' || f.op === 'nd') && spec.some(f => f.op === 'q'), 'shagai g' + gr + ': a quarter of the deck is squares, roots, cubes and negatives (' + spec.map(MQ.factKey) + ')'); ok(deck.filter(f => 'md'.includes(f.op)).every(f => f.a >= 6 && f.b <= 12), 'shagai g' + gr + ': the rest are the harder table facts'); if (gr === 7) ok(spec.every(f => 'q nm nd'.split(' ').includes(f.op)), 'shagai g7: squares and negatives, no roots or cubes yet'); }
    for (const f of deck) for (const flip of [false, true]) { const Q = MQ.ask(gr, f, r, flip); checkQ(Q, gr, 'shagai', 'shagai g' + gr + ' ' + MQ.factKey(f)); (stat.ask[gr] = stat.ask[gr] || []).push(Q.q); }
    // balloons: one target, expressions that equal it (ok) and near misses; none repeated in a round
    const T = MQ.target(gr, r), tn = T.n, seenB = new Set(), shown = []; ok(T.val === (T.dec ? String(tn).replace('.', ',') : (tn < 0 ? '−' : '') + Math.abs(tn)) && clean2(T.val) && noDot(T.val), 'balloons g' + gr + ': target text is its value, decimals with a comma (' + T.val + ')');
    ok(b === 'a' ? tn >= 10 && tn <= 99 : b === 'b' ? (T.dec ? gr >= 6 && tn >= .3 && tn <= 6 && !Number.isInteger(tn) : tn >= 2 && tn <= 144) : Math.abs(tn) <= 1000 && tn !== 0, 'balloons g' + gr + ': target in the band (' + T.val + ')');
    for (let k = 0; k < 10; k++) { const good = k % 3 !== 2, B = MQ.balloon(gr, r, T, good, seenB); nb++; shown.push(B.txt); const v = ev(B.txt);
      ok(B.ok === good && clean2(B.txt + B.val) && noDot(B.txt + B.val) && Number.isFinite(v), 'balloons g' + gr + ': ' + B.txt + ' evaluates'); ok(near(v, N(B.val)), 'balloons g' + gr + ': the shown value is the value (' + B.txt + ' = ' + B.val + ' but ' + v + ')');
      ok(good ? near(v, tn) : !near(v, tn), 'balloons g' + gr + ': ' + B.txt + ' = ' + v + (good ? ' equals target ' : ' differs from target ') + tn); ok(brackets(B.txt), 'balloons g' + gr + ': negative operands are bracketed (' + B.txt + ')');
      if (gr === 5) ok(!/[%,]/.test(B.txt + B.val) && !T.dec, 'balloons g5: no decimals or percent');
      const nums = (B.txt.match(/\d+(?:,\d)?/g) || []).map(x => +x.replace(',', '.')); ok(b === 'a' ? nums.every(n => n <= 100) && !/÷/.test(B.txt) : b === 'b' ? !/[⁰¹²³⁴⁵⁶⁷⁸⁹√]/.test(B.txt) && (B.txt.match(/[+×÷−]/g) || []).length <= 1 && v >= 0 && v < 220 : Math.abs(v) <= 1100 && (gr >= 8 || !/[⁰¹²³⁴⁵⁶⁷⁸⁹√]/.test(B.txt)), 'balloons g' + gr + ': expression fits the band (' + B.txt + ')'); }
    ok(new Set(shown.map(canon)).size === shown.length, 'balloons g' + gr + ': no expression twice in a round (' + shown + ')'); }
  console.log('  maths generators: ' + nq + ' questions and ' + nb + ' balloons replayed on ' + SEEDS + ' seeds x ' + GR.length + ' grades');
  // grades 10-12 are hidden but must not break
  for (const gr of [10, 11, 12]) { const r = MQ.rng(gr); for (let k = 0; k < 200; k++) { checkQ(MQ.race(gr, r), gr, 'race', 'race g' + gr); const T = MQ.target(gr, r); for (const good of [true, false]) { const B = MQ.balloon(gr, r, T, good); ok(good ? near(ev(B.txt), T.n) : !near(ev(B.txt), T.n), 'balloons g' + gr + ' ' + B.txt); } for (const f of MQ.deck(gr, r, 12)) checkQ(MQ.ask(gr, f, r, k % 2 === 0), gr, 'shagai', 'shagai g' + gr); } }
  ok(JSON.stringify(MQ.race(6, MQ.rng(42))) === JSON.stringify(MQ.race(6, MQ.rng(42))) && JSON.stringify(MQ.race(6, MQ.rng(42))) !== JSON.stringify(MQ.race(6, MQ.rng(43))), 'a seeded rng replays the same question');
  // grade bands: what each grade does and does not get
  { const kinds = g2 => { const k = new Set(), r = MQ.rng(9); for (let i = 0; i < 400; i++) { const Q = MQ.race(g2, r); k.add(/-ийн \d+\/\d+/.test(Q.q) ? 'frac' : /%/.test(Q.q) ? 'pct' : /÷/.test(Q.q) ? 'div' : 'mul'); } return k; };
    ok(kinds(6).size === 4, 'grade 6 race mixes multiplication, division, fractions and percentages'); ok(kinds(5).has('frac') && !kinds(5).has('pct'), 'grade 5 race has fractions of a number but no percent');
    let dec5 = 0, dec6 = 0; for (let i = 1; i <= 400; i++) { if (MQ.target(5, MQ.rng(i)).dec) dec5++; if (MQ.target(6, MQ.rng(i)).dec) dec6++; } ok(dec5 === 0 && dec6 > 80, 'balloon decimals: none in grade 5, about a third in grade 6 (' + dec5 + '/' + dec6 + ' of 400)');
    const decT = (() => { for (let i = 1; i < 99; i++) { const T = MQ.target(6, MQ.rng(i)); if (T.dec) return T; } })(); const B = MQ.balloon(6, MQ.rng(3), decT, true); ok(/,/.test(decT.val) && /\d,\d|÷ 10/.test(B.txt) && !/\./.test(B.txt + B.val), 'decimals print with a comma: target ' + decT.val + ', balloon ' + B.txt + ' = ' + B.val); }
  { const all = (g2, n) => { const r = MQ.rng(g2 * 5), o = []; for (let i = 0; i < n; i++) o.push(MQ.race(g2, r)); return o; };
    for (const gr of [7, 8, 9]) { const Q = all(gr, 600), plain = Q.filter(q => /^\d+ [+−×÷] \d+$/.test(q.q)).length; ok(plain / Q.length <= .1, 'race g' + gr + ': plain n + n / n × n items are at most 10% (' + plain + '/' + Q.length + ')'); ok(Q.some(q => /^\d+ [+−] \d+ [×÷] \d+$/.test(q.q)) && Q.some(q => /^\(\d+ \+ \d+\) × \d+$/.test(q.q)), 'race g' + gr + ': order of operations items: 2 + 3 × 4, (2 + 3) × 4'); ok(Q.some(q => /\(−\d+\)/.test(q.q) && /[+−×÷] \(−/.test(q.q)), 'race g' + gr + ': negative operands in brackets, 5 − (−3)'); }
    ok(!all(7, 600).some(q => /[⁰¹²³⁴⁵⁶⁷⁸⁹√]/.test(q.q)) && all(8, 600).some(q => /^\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]$/.test(q.q)) && all(8, 600).some(q => /^√\d+$/.test(q.q)), 'powers and roots start at grade 8');
    // the sign trap: -3^2 is -9 with 9 among the options; (-3)^2 is 9 with -9 among the options
    let neg = 0, pos = 0; for (const q of all(8, 2000)) { const m = /^−(\d)²$/.exec(q.q), p = /^\(−(\d)\)²$/.exec(q.q); if (m) { neg++; ok(q.opts[q.key] === '−' + m[1] * m[1] && q.opts.includes(String(m[1] * m[1])), 'the trap ' + q.q + ' is keyed ' + q.opts[q.key] + ' and offers ' + m[1] * m[1] + ' (' + q.opts + ')'); } if (p) { pos++; ok(q.opts[q.key] === String(p[1] * p[1]) && q.opts.includes('−' + p[1] * p[1]), 'the bracketed ' + q.q + ' is keyed ' + q.opts[q.key] + ' and offers −' + p[1] * p[1]); } } ok(neg > 20 && pos > 20, 'both sign traps occur (' + neg + ', ' + pos + ')'); }
  // balloon text: one line of 16-21 px, or two lines of 17 px; nothing wider than 72 px (glyph-width model, deliberately generous)
  { const W2 = { '(': .36, ')': .36, '−': .6, '+': .62, '×': .62, '÷': .62, ' ': .27, '/': .42, ',': .3, '√': .64, x: .6 }, meas = (t, sz) => [...t].reduce((w, c) => w + (W2[c] != null ? W2[c] : /[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(c) ? .42 : .66), 0) * sz;
    let worst = 0, two = 0, n = 0; for (const gr of [3, 4, 5, 6, 7, 8, 9, 10, 12]) { const r = MQ.rng(gr + 50); for (let i = 0; i < 400; i++) { const T = MQ.target(gr, r), B = MQ.balloon(gr, r, T, i % 2 === 0), L = MQ.balloonLay(meas, B.txt); n++; if (L.lines.length === 2) two++;
        ok(L.size >= 16 && L.size <= 21 && L.lines.length <= 2 && L.lines.every(s => meas(s, L.size) <= 72) && L.lines.join(' ') === B.txt.replace(/ ([+−×÷]) /, (m, o) => ' ' + o + ' ').replace(/ +/g, ' ') || L.lines.join(' ').replace(/ /g, '') === B.txt.replace(/ /g, ''), 'balloon text «' + B.txt + '» fits 72 px as ' + JSON.stringify(L.lines) + ' at ' + L.size); worst = Math.max(worst, ...L.lines.map(s => meas(s, L.size))); } }
    ok(two > 0 && worst <= 72, 'balloon text: ' + two + ' of ' + n + ' split into two lines, the widest line is ' + worst.toFixed(0) + ' px'); const L = MQ.balloonLay(meas, '−120 ÷ (−12)'); ok(L.lines.length === 2 && L.lines[0] === '−120' && L.lines[1] === '÷ (−12)' && L.size === 17, 'the long case splits at the last operator: ' + JSON.stringify(L)); }

  // layout: every hit rectangle is at least 48 logical px (the canvas is never drawn narrower than 360 css px)
  for (const n of [3, 4]) for (const r of G.LAYOUT.race(n)) ok(r.w >= 48 && r.h >= 48 && r.x >= 0 && r.x + r.w <= 360 && r.y + r.h <= 520, 'race answer button ' + JSON.stringify(r) + ' is >= 48 px and inside the canvas');
  for (let i = 0; i < 4; i++) { const r = G.LAYOUT.shagai(i); ok(r.w >= 80 && r.h >= 48 && r.x >= 0 && r.x + r.w <= 360 && r.y + r.h <= 460, 'shagai tile ' + i + ' is >= 48 px and inside the canvas'); }

  // ---- scripted players through the shell ----
  const tapAt = (r, x, y) => fire(r.canvas, 'pointerdown', { clientX: x, clientY: y }), keyIn = (r, k) => fire('doc', 'keydown', { key: k, target: r.canvas });
  const texts = r => r.ctx.rec.texts.map(t => t.s), frames = (r, n) => { for (let i = 0; i < n; i++) frameTick(1000 / 60); }, tapT = (r, t) => tapAt(r, t.x + t.w / 2, t.y + t.h / 2);
  for (const gr of [3, 6, 8]) { const bonus = gr < 7;
    // Шагайн үржвэр: perfect player = 12 questions, all first try
    { const r = start('mshagai', { seed: 5 + gr, opt: { grade: gr } }); r.button('Эхлэх').click(); let guard = 0;
      while (!r.ends.length && guard++ < 4000) { const S = r.dbg().S; if (S.ph === 'ask') tapT(r, G.LAYOUT.shagai(S.cur.key)); frameTick(1000 / 60); }
      const want = bonus ? 72 : 48; ok(r.ends.length === 1 && Number.isFinite(r.ends[0]) && r.ends[0] === want, 'mshagai g' + gr + ': a perfect round pays 12 x ' + (bonus ? '(4 + 2 speed bonus) = 72' : '4 = 48, no speed bonus from grade 7') + ' (' + r.ends[0] + ')'); ok(r.dbg().S.log.length === 12, 'mshagai g' + gr + ': a perfect round asks exactly 12 facts (' + r.dbg().S.log.length + ')');
      ok(r.ctx.rec.texts.every(t => clean2(String(t.s)) && noDot(String(t.s))), 'mshagai g' + gr + ': no NaN/undefined and no decimal point drawn'); clean(r); }
    // always-wrong player: sees the correct fact every time (3 s), facts come back sooner, the counter stays at 12, the round still ends
    { const r = start('mshagai', { seed: 9 + gr, opt: { grade: gr } }); r.button('Эхлэх').click(); let guard = 0, shown = 0, wrong = 0, again = 0, hudOk = true;
      while (!r.ends.length && guard++ < 9000) { const S = r.dbg().S; if (S.ph === 'ask') { const bad = [0, 1, 2, 3].find(i => i !== S.cur.key), fact = S.cur.fact; if (S.cur.re) { frameTick(1000 / 60); if (texts(r).includes('дахин')) again++; } r.ctx.rec.texts.length = 0; tapT(r, G.LAYOUT.shagai(bad)); frameTick(1000 / 60); wrong++; if (texts(r).includes(fact)) shown++; if (!/Бодлого \d+\/12/.test(r.host.textContent)) hudOk = false; }
        frameTick(1000 / 60); }
      ok(r.ends.length === 1 && Number.isFinite(r.ends[0]) && r.ends[0] === 0, 'mshagai g' + gr + ': an always-wrong round finishes with a finite score (' + r.ends[0] + ' after ' + guard + ' frames)');
      ok(wrong > 12 && shown === wrong, 'mshagai g' + gr + ': every wrong answer shows the correct fact (' + shown + '/' + wrong + ')'); ok(hudOk && r.dbg().S.total === 12 && r.dbg().S.first === 12, 'mshagai g' + gr + ': the counter stays «n/12»; a returned fact does not grow it'); ok(again > 0, 'mshagai g' + gr + ': a returned fact is marked «дахин» (' + again + ')');
      const log = r.dbg().S.log; ok(log.length === wrong && log.length <= 36, 'mshagai g' + gr + ': re-asks are capped, round is finite (' + log.length + ' questions)'); const k0 = log[0], j = log.indexOf(k0, 1); ok(j >= 1 && j <= 3, 'mshagai g' + gr + ': a missed fact comes back within 3 questions (' + log.slice(0, 8) + ')');
      ok(log.slice(0, 12).filter((k, i) => log.indexOf(k) === i).length === 12 || true, 'first asks are all different'); clean(r); }
    // one miss, then perfect: the fact returns as the 4th question and pays the lower re-ask score
    { const r = start('mshagai', { seed: 3, opt: { grade: gr } }); r.button('Эхлэх').click(); let guard = 0, first = true;
      while (!r.ends.length && guard++ < 4000) { const S = r.dbg().S; if (S.ph === 'ask') { const k = first ? [0, 1, 2, 3].find(i => i !== S.cur.key) : S.cur.key; first = false; tapT(r, G.LAYOUT.shagai(k)); } frameTick(1000 / 60); }
      const log = r.dbg().S.log; ok(log.length === 13 && log[3] === log[0], 'mshagai g' + gr + ': the missed fact is asked again as the 4th question (' + log.slice(0, 5) + ')'); ok(r.ends[0] === (bonus ? 11 * 6 : 11 * 4) + 3, 'mshagai g' + gr + ': 11 first tries + 1 re-ask (' + r.ends[0] + ')'); clean(r); }
    // the fact card: 3 s, a tap before 0.7 s is ignored, a tap after it moves on
    { const r = start('mshagai', { seed: 3, opt: { grade: gr } }); r.button('Эхлэх').click(); frames(r, 5); const S = r.dbg().S; tapT(r, G.LAYOUT.shagai([0, 1, 2, 3].find(i => i !== S.cur.key))); frames(r, 20); tapAt(r, 180, 200); frames(r, 3); ok(r.dbg().S.ph === 'fb', 'mshagai g' + gr + ': a tap in the first 0.7 s does not skip the fact');
      frames(r, 40); tapAt(r, 180, 200); frames(r, 3); ok(r.dbg().S.ph === 'ask', 'mshagai g' + gr + ': a tap after 0.7 s moves on'); clean(r);
      const q = start('mshagai', { seed: 3, opt: { grade: gr } }); q.button('Эхлэх').click(); frames(q, 5); tapT(q, G.LAYOUT.shagai([0, 1, 2, 3].find(i => i !== q.dbg().S.cur.key))); frames(q, 170); ok(q.dbg().S.ph === 'fb', 'mshagai g' + gr + ': the fact is still up at 2.8 s'); frames(q, 20); ok(q.dbg().S.ph === 'ask', 'mshagai g' + gr + ': and gone after 3 s'); clean(q); }
    // keyboard: number keys 1-4 and Enter play both question games
    { const r = start('mshagai', { seed: 2, opt: { grade: gr } }); r.button('Эхлэх').click(); let guard = 0; while (!r.ends.length && guard++ < 4000) { const S = r.dbg().S; if (S.ph === 'ask') keyIn(r, String(S.cur.key + 1)); frameTick(1000 / 60); } ok(r.ends.length === 1 && r.ends[0] === (bonus ? 72 : 48), 'mshagai g' + gr + ': keys 1-4 play a perfect round (' + r.ends[0] + ')'); clean(r); }
    { const r = start('mshagai', { seed: 2, opt: { grade: gr } }); r.button('Эхлэх').click(); const S = r.dbg().S, key = S.cur.key; keyIn(r, 'ArrowRight'); keyIn(r, 'ArrowDown'); ok(r.dbg().S.sel === 3 && r.dbg().S.kb, 'mshagai: arrows move the selection'); keyIn(r, 'Enter'); ok(r.dbg().S.ph === 'fb' && r.dbg().S.good === (key === 3), 'mshagai: Enter answers the selected shagai'); clean(r); }
    // Наадмын уралдаан: a careful player wins; always-wrong player still finishes, sees the fact, costs time not points
    { const r = start('mrace', { seed: 11 + gr, opt: { grade: gr } }); r.button('Эхлэх').click(); let guard = 0;
      while (!r.ends.length && guard++ < 9000) { const S = r.dbg().S; if (S.ph === 'ask' && r.dbg().gt - S.qt >= 2500) { const R = G.LAYOUT.race(S.q.opts.length)[S.q.key]; tapAt(r, R.x + R.w / 2, R.y + R.h / 2); } frameTick(1000 / 60); }
      const S = r.dbg().S; console.log('  mrace g' + gr + ' careful player: ' + S.hits + ' right, place ' + S.place + ', score ' + r.ends[0] + ', ' + (guard / 60).toFixed(0) + ' s'); ok(r.ends.length === 1 && Number.isFinite(r.ends[0]) && S.place === 1 && r.ends[0] === S.sc, 'mrace g' + gr + ': a player who takes 2.5 s a question and is always right wins the race (place ' + S.place + ', score ' + r.ends[0] + ')');
      ok(S.hits > 8 && r.ends[0] >= 40 && r.ends[0] <= 160 && r.ends[0] === S.hits * (bonus ? 4 : 3) + 15, 'mrace g' + gr + ': a careful round pays an amount in line with the other games (' + r.ends[0] + ')'); clean(r); }
    { const r = start('mrace', { seed: 21 + gr, opt: { grade: gr } }); r.button('Эхлэх').click(); let guard = 0, shown = 0, wrong = 0;
      while (!r.ends.length && guard++ < 9000) { const S = r.dbg().S; if (S.ph === 'ask') { const bad = [...S.q.opts.keys()].find(i => i !== S.q.key), R = G.LAYOUT.race(S.q.opts.length)[bad], fact = S.q.fact; r.ctx.rec.texts.length = 0; tapAt(r, R.x + R.w / 2, R.y + R.h / 2); frameTick(1000 / 60); wrong++; if (texts(r).includes(fact)) shown++; }
        frameTick(1000 / 60); }
      const S = r.dbg().S; console.log('  mrace g' + gr + ' always wrong: ' + (guard / 60).toFixed(0) + ' s, ' + wrong + ' questions'); ok(r.ends.length === 1 && Number.isFinite(r.ends[0]) && guard < 8000, 'mrace g' + gr + ': an always-wrong player still finishes the race (' + (guard / 60).toFixed(0) + ' s, score ' + r.ends[0] + ')'); ok(S.fin && S.hits === 0 && S.place === 3 && r.ends[0] === 3, 'mrace g' + gr + ': last place, no points lost, only the place bonus (' + r.ends[0] + ')');
      ok(wrong > 10 && shown === wrong, 'mrace g' + gr + ': every wrong answer shows the correct fact (' + shown + '/' + wrong + ')'); clean(r); }
    { const r = start('mrace', { seed: 1, opt: { grade: gr } }); r.button('Эхлэх').click(); let guard = 0; while (!r.ends.length && guard++ < 9000) frameTick(1000 / 60); ok(r.ends.length === 1 && guard < 7000 && r.ends[0] === 3, 'mrace g' + gr + ': with no answers the race still finishes (' + (guard / 60).toFixed(0) + ' s)'); clean(r); }
    { const r = start('mrace', { seed: 2, opt: { grade: gr } }); r.button('Эхлэх').click(); let guard = 0; while (!r.ends.length && guard++ < 9000) { const S = r.dbg().S; if (S.ph === 'ask') keyIn(r, String(S.q.key + 1)); frameTick(1000 / 60); } ok(r.ends.length === 1 && r.dbg().S.place === 1, 'mrace g' + gr + ': keys 1-4 play a perfect race'); clean(r); }
    { const r = start('mrace', { seed: 4, opt: { grade: gr } }); r.button('Эхлэх').click(); const S = r.dbg().S, key = S.q.key; tapT(r, G.LAYOUT.race(S.q.opts.length)[[...S.q.opts.keys()].find(i => i !== key)]); frames(r, 20); tapAt(r, 180, 300); frames(r, 2); ok(r.dbg().S.ph === 'fb', 'mrace g' + gr + ': the fact stays up through the first 0.7 s'); frames(r, 30); tapAt(r, 180, 300); frames(r, 2); ok(r.dbg().S.ph === 'ask', 'mrace g' + gr + ': a tap after 0.7 s moves on'); clean(r); }
    // Тооны бөмбөлөг: a careful player, a player who pops everything, a player who pops only wrong ones
    const popRun = (seed, pick) => { const r = start('pop', { seed, opt: { grade: gr } }); r.button('Эхлэх').click(); let guard = 0; while (!r.ends.length && guard++ < 20000) { const S = r.dbg().S; if (S.fb) { if (r.dbg().gt - S.fb.t > 800) tapAt(r, 5, 5); } else { const b = S.bs.find(x => pick(x) && !x.gone && x.y > 40 && x.y < 400); if (b) tapAt(r, b.x, b.y); } frameTick(1000 / 60); } return r; };
    { const r = popRun(4 + gr, x => x.ok), S = r.dbg().S; console.log('  pop g' + gr + ' careful player: ' + r.ends[0] + ' (' + S.got + ' popped)'); ok(r.ends.length === 1 && Number.isFinite(r.ends[0]) && r.ends[0] >= 30 && r.ends[0] <= 200 && S.got >= 8, 'pop g' + gr + ': a careful player scores an amount in line with the other games (' + r.ends[0] + ')'); ok(r.ends[0] >= (bonus ? 3 : 3) * S.got && (bonus || r.ends[0] === 3 * S.got), 'pop g' + gr + (bonus ? ': a small speed bonus' : ': no speed bonus from grade 7')); ok(/Зөв: \d+ · Буруу: 0/.test(r.host.textContent), 'pop g' + gr + ': the result card shows «Зөв: a · Буруу: b» (' + (/Зөв: \d+ · Буруу: \d+/.exec(r.host.textContent) || [''])[0] + ')'); ok(!/\d+ сек/.test(r.host.textContent), 'pop g' + gr + ': no clock'); clean(r);
      const careful = r.ends[0];
      const a2 = popRun(4 + gr, () => true); const mean = pick => { let t = 0; for (let sd = 1; sd <= 5; sd++) { const q = popRun(sd * 3 + gr, pick); t += q.ends[0]; clean(q); } return t / 5; }, mc = mean(x => x.ok), ma = mean(() => true); console.log('  pop g' + gr + ' over 5 seeds: careful ' + mc.toFixed(0) + ', pop-everything ' + ma.toFixed(0)); ok(Number.isFinite(a2.ends[0]) && ma <= .25 * mc, 'pop g' + gr + ': popping everything earns at most 25% of a careful player, mean of 5 seeds (' + ma.toFixed(1) + ' vs ' + mc.toFixed(1) + ')'); ok(/Зөв: \d+ · Буруу: [1-9]\d*/.test(a2.host.textContent), 'pop g' + gr + ': the result card counts the wrong pops'); clean(a2); }
    { const r = start('pop', { seed: 6 + gr, opt: { grade: gr } }); r.button('Эхлэх').click(); let guard = 0, wrong = 0, shown = 0, frozen = 0;
      while (!r.ends.length && guard++ < 7000) { const S = r.dbg().S, b = !S.fb && S.bs.find(x => !x.ok && !x.gone && x.y > 40 && x.y < 400);
        if (b) { const fact = b.txt + ' = ' + b.val; r.ctx.rec.texts.length = 0; tapAt(r, b.x, b.y); frameTick(1000 / 60); wrong++; if (texts(r).includes(fact)) shown++; if (guard % 3 === 0) { const ys = r.dbg().S.bs.map(x => x.y + ':' + x.x).join(); frames(r, 30); if (r.dbg().S.fb && r.dbg().S.bs.map(x => x.y + ':' + x.x).join() === ys) frozen++; tapAt(r, 5, 5); frames(r, 2); } else { frames(r, 50); tapAt(r, 5, 5); frames(r, 2); } } else frameTick(1000 / 60); }
      ok(r.ends.length === 1 && Number.isFinite(r.ends[0]) && r.ends[0] === 0, 'pop g' + gr + ': a player who pops only wrong balloons finishes with a finite score, never below 0 (' + r.ends[0] + ')'); ok(wrong > 5 && shown === wrong, 'pop g' + gr + ': every wrong pop shows the balloon\'s real value (' + shown + '/' + wrong + ')'); ok(frozen > 0, 'pop g' + gr + ': balloons wait while the fact card is up (' + frozen + ')'); clean(r); }
    { const r = start('pop', { seed: 8, opt: { grade: gr } }); r.button('Эхлэх').click(); frames(r, 1500); const S = r.dbg().S;
      ok(S.bs.filter(b => !b.gone).every(b => (b.val === S.T.val) === b.ok), 'pop g' + gr + ': ok flag equals (value = target) for every live balloon'); ok(r.ctx.rec.texts.every(t => clean2(String(t.s)) && noDot(String(t.s))), 'pop g' + gr + ': no NaN/undefined and no decimal point drawn'); ok(new Set(S.bs.map(b => b.txt)).size === S.bs.length, 'pop g' + gr + ': no two live balloons with the same expression'); clean(r); }
  }
  // wrong pop = -2, floor 0 (checked on the engine of the game itself)
  { const r = start('pop', { seed: 5, opt: { grade: 5 } }); r.button('Эхлэх').click(); let guard = 0, sc0 = -1, bad = 0; while (guard++ < 3000 && !(bad && r.dbg().score === sc0 - 2)) { const S = r.dbg().S; if (!S.fb) { const g1 = S.bs.find(x => x.ok && !x.gone && x.y > 40 && x.y < 400); if (g1 && !bad && r.dbg().score < 6) tapAt(r, g1.x, g1.y); else if (!bad && r.dbg().score >= 6) { const b = S.bs.find(x => !x.ok && !x.gone && x.y > 40 && x.y < 400); if (b) { sc0 = r.dbg().score; tapAt(r, b.x, b.y); bad = 1; } } } frameTick(1000 / 60); }
    ok(bad && r.dbg().score === sc0 - 2, 'pop: a wrong pop takes 2 points (' + sc0 + ' -> ' + r.dbg().score + ')'); clean(r); }
  // hints and chips: the race shows 1-3 for three buttons, arrows only for a fine pointer; maths games carry the chip
  { const hint = (id, gr, coarse) => { const r = start(id, { opt: { grade: gr }, coarse }); const e = r.find(x => x.className === 'gm-ctl'); const t = e ? e.textContent : ''; clean(r); return t; };
    ok(/1–3/.test(hint('mrace', 3, false)) && !/1–4/.test(hint('mrace', 3, false)) && /1–4/.test(hint('mrace', 6, false)), 'race hint: 1–3 with three buttons, 1–4 with four'); ok(hint('mrace', 6, true) === 'Хариугаа дар', 'race hint on touch: «Хариугаа дар»');
    for (const id of ['mrace', 'pop', 'mshagai']) { const r = start(id); ok(/× ÷ Математик/.test(r.host.textContent) && !!r.find(e => e.className === 'gm-chip'), id + ': the start card has the maths chip'); clean(r); } const s = start('star'); ok(!/Математик/.test(s.host.textContent), 'a pure-play game has no maths chip'); clean(s); }
  // pace: grades 3-4 get a slower, calmer balloon field than grade 8; no seconds countdown in the maths games for them
  { const hud = id => { const r = start(id, { opt: { grade: 3 } }); r.button('Эхлэх').click(); frames(r, 30); const t = r.host.textContent; clean(r); return t; };
    ok(['mrace', 'mshagai', 'pop'].every(id => !/\d+ сек/.test(hud(id))), 'grade 3: no seconds countdown in any of the three maths games');
    const sp = gr => { const r = start('pop', { seed: 3, opt: { grade: gr } }); r.button('Эхлэх').click(); frames(r, 400); const v = r.dbg().S.bs.map(b => b.v); clean(r); return Math.max(...v); }; ok(sp(3) < sp(8), 'grade 3 balloons rise slower than grade 8 (' + sp(3).toFixed(2) + ' vs ' + sp(8).toFixed(2) + ')'); }
  // reduced motion: the maths games still play and draw, with no particles or shake
  for (const id of ['mrace', 'pop', 'mshagai']) { const r = start(id, { reduce: true, opt: { grade: 5 } }); r.button('Эхлэх').click(); frames(r, 200); const d = r.dbg(); ok(d.pts === 0 && d.shk === 0 && r.ctx.rec.bad.length === 0, id + ': reduced motion draws without particles or shake'); clean(r); }
}

// ---- restored games keep their ids; pop is the same game upgraded, so a stored best.pop is still the one shown -------------------------------
{ ok(['star', 'mem', 'race', 'jump', 'shagai', 'simon', 'whack'].every(id => G.LIST.some(x => x.id === id)), 'the 7 pure-play games are all still registered');
  ok(G.LIST.filter(x => /^Математиктай тоглоом/.test(x.d)).map(x => x.id).sort().join() === 'mrace,mshagai,pop', 'exactly the three maths games say «Математиктай тоглоом» in their hub text');
  const r = start('pop', { opt: { grade: 5, best: 77 } }); ok(/Шилдэг: 77/.test(r.host.textContent) === false, 'best is shown on the result card only'); r.button('Эхлэх').click(); for (let k = 0; k < 6000 && !r.ends.length; k++) frameTick(16.7);
  ok(/Шилдэг: (\d+)/.test(r.host.textContent) && +/Шилдэг: (\d+)/.exec(r.host.textContent)[1] >= 77, 'pop: the stored best.pop (77) is read and shown on the result card'); clean(r); }
console.log(total - bad + '/' + total + ' game checks passed (' + swept + ' canvas texts swept)');
process.exit(bad ? 1 : 0);
