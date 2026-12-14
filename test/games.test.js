// Step 17 games suite: the common shell (start / pause / result, fixed step, teardown) and the 8 games, headless with a small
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
const IDS = ['star', 'mem', 'race', 'jump', 'pop', 'shagai', 'simon', 'whack'];
ok(JSON.stringify(G.LIST.map(x => x.id)) === JSON.stringify(IDS), 'G.LIST keeps the 8 games in hub order');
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
  const r = start(id, { pet: mkPet(id === 'race' ? 'robot' : 'botgo', id === 'race' ? { car: true } : {}) });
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
  ok(rec.images.length > 0 || id === 'mem' || id === 'shagai' || id === 'simon' || id === 'whack' || id === 'pop', id + ': the pet sprite was drawn'); rec.texts.forEach(t => FONTS.push([id, t])); swept += rec.texts.length; clean(r);
}
ok(FONTS.length > 50, 'canvas text was drawn and recorded (' + FONTS.length + ' calls)');
{ const small = FONTS.filter(([, t]) => { const m = /(\d+(?:\.\d+)?)px/.exec(t.font || ''); return !m || +m[1] < 14; }); ok(small.length === 0, 'every fillText is at least 14 px (' + small.slice(0, 3).map(([i, t]) => i + ':' + t.s + ':' + t.font) + ')'); }
ok(FONTS.every(([, t]) => /Nunito|Rubik|system-ui/.test(t.font)), 'canvas text uses the app font stack');

// ---- result card buttons, pause card Exit ---------------------------------------------------------------------------------
{ let again = 0, exit = 0; const r = start('shagai', { opt: { grade: 5, best: 12, again: () => again++, exit: () => exit++ } });
  ok(r.button('Гарах'), 'start card offers «Гарах» when the host passes exit'); r.button('Эхлэх').click();
  for (let i = 0; i < 10; i++) { fire(r.canvas, 'pointerdown', { clientX: 10, clientY: 10 }); for (let k = 0; k < 120; k++) frameTick(16.7); }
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
{ const run = hz => { const r = start('race', { seed: 3 }); r.button('Эхлэх').click(); const dt = 1000 / hz; for (let t = 0; t < 1000 - 1e-6; t += dt) frameTick(dt); const d = r.dbg(); const out = { dist: d.S.dist, gt: d.gt }; clean(r); return out; };
  const a = run(30), b = run(60), c = run(120); ok(Math.abs(a.dist - b.dist) / b.dist < .05 && Math.abs(c.dist - b.dist) / b.dist < .05, 'race distance after 1 s: 30 Hz ' + a.dist.toFixed(1) + ', 60 Hz ' + b.dist.toFixed(1) + ', 120 Hz ' + c.dist.toFixed(1) + ' (within 5%)');
  const r = start('star'); r.button('Эхлэх').click(); frameTick(16.7); const t0 = r.dbg().gt; frameTick(5000); ok(r.dbg().gt - t0 <= 6 * G.STEP + 1e-6, 'a 5 s frame advances at most 6 fixed steps (' + (r.dbg().gt - t0).toFixed(1) + ' ms)'); clean(r); }

// ---- reduced motion: no shake, no particles ---------------------------------------------------------------------------------
{ const trial = reduce => { let max = 0, parts = 0; for (const seed of [1, 2, 3]) { const r = start('race', { reduce, seed }); r.button('Эхлэх').click(); for (let n = 0; n < 3000 && !r.dbg().S.dead; n++) { frameTick(1000 / 60); const d = r.dbg(); max = Math.max(max, d.shk); parts = Math.max(parts, d.pts); } for (let n = 0; n < 30; n++) { frameTick(16.7); max = Math.max(max, r.dbg().shk); } clean(r); } return { max, parts }; };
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

console.log(total - bad + '/' + total + ' game checks passed (' + swept + ' canvas texts swept)');
process.exit(bad ? 1 : 0);
