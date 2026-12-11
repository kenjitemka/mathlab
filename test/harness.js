// Shared test harness: deterministic clock + RNG, in-memory localStorage, stub DOM, and loader for the real js/*.js.
// Not a suite (no .test.js suffix), so test/run.js does not execute it directly.
'use strict';
// Workaround for a V8 crash in Node 24.14 (not in our code): ~1-5% of ui.smoke runs died with SIGSEGV inside GC root
// marking (ClearStaleLeftTrimmedPointerVisitor <- InternalFrame::Iterate <- Runtime_StackGuardWithGap <-
// Builtins_BaselineOutOfLinePrologue): a Sparkplug-compiled function took a GC interrupt in its prologue and the GC read
// Smi 7 (0xe) as a pointer. Measured with scratchpad loops: 14/300 crashes as-is, 0/300 with Sparkplug off, same code.
// Must run before any vm-loaded code is compiled. Remove when the bug is fixed upstream (re-run the 300-run loop).
require('v8').setFlagsFromString('--no-sparkplug');
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', 'js');
const RealDate = Date;

// Fixed instant used by every fixture and by the smoke test (Mon 2026-09-14 10:00 Ulaanbaatar time).
const NOW = RealDate.UTC(2026, 8, 14, 2, 0, 0);

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Install a controllable clock and a seeded Math.random into this process.
function installDeterminism(seed, start) {
  const clock = { t: start == null ? NOW : start };
  globalThis.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(clock.t); }
    static now() { return clock.t; }
  };
  Math.random = mulberry32(seed == null ? 1 : seed);
  return clock;
}

function installStorage() {
  const store = {};
  globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, _s: store,
    get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] ?? null };
  return store;
}

// Minimal DOM: every selector yields a sticky element whose innerHTML can be read back.
function installDOM() {
  const listeners = {}, els = {};
  function el(name) {
    const L = {};
    const o = { _n: name, innerHTML: '', textContent: '', value: '', hidden: false, dataset: {}, style: { setProperty() { }, cssText: '' },
      classList: { add() { }, remove() { }, toggle() { }, contains() { return false; } }, children: [], isConnected: true, offsetWidth: 0, width: 300, height: 150,
      addEventListener(t, f) { (L[t] = L[t] || []).push(f); }, removeEventListener() { }, _L: L, removeAttribute() { }, setAttribute() { }, getAttribute() { return null; },
      append() { }, appendChild() { }, remove() { }, focus() { }, blur() { }, click() { }, scrollIntoView() { }, insertAdjacentHTML(_, h) { o.innerHTML += h; },
      querySelector(s) { return sub(name + ' ' + s); }, querySelectorAll() { return []; }, closest() { return null; }, matches() { return false; }, requestSubmit() { },
      getContext() { return new Proxy(function () { }, { get: (_, k) => (k === 'canvas' ? o : () => ({ addColorStop() { }, width: 0 })), set: () => true, apply: () => undefined }); },
      getBoundingClientRect() { return { left: 0, top: 0, width: 300, height: 150 }; } };
    Object.defineProperty(o, 'firstChild', { get() { return sub(name + '>first'); } });
    return o;
  }
  function sub(k) { return els[k] || (els[k] = el(k)); }
  const g = globalThis; g.window = g; g.self = g;
  g.document = { querySelector: s => sub(s), querySelectorAll: () => [], getElementById: id => sub('#' + id), createElement: t => el('new:' + t), addEventListener: (t, f) => { (listeners['doc:' + t] = listeners['doc:' + t] || []).push(f); }, removeEventListener() { },
    body: Object.assign(el('body'), { dataset: {} }), documentElement: Object.assign(el('html'), { dataset: {} }), head: el('head'), hidden: false };
  g.addEventListener = (t, f) => { (listeners[t] = listeners[t] || []).push(f); };
  g.removeEventListener = () => { };
  g.location = { hash: '', hostname: 'example.test', href: 'http://example.test/', search: '' };
  g.history = { replaceState(_, __, h) { g.location.hash = h; } };
  g.scrollTo = () => { }; g.setTimeout = () => 0; g.clearTimeout = () => { }; g.setInterval = () => 0; g.clearInterval = () => { };
  g.requestAnimationFrame = () => 0; g.cancelAnimationFrame = () => { };
  Object.defineProperty(g, 'navigator', { value: { language: 'mn', userAgent: 'node' }, configurable: true, writable: true });
  g.MutationObserver = class { observe() { } }; g.ResizeObserver = class { observe() { } disconnect() { } };
  g.matchMedia = () => ({ matches: false, addEventListener() { } });
  g.getComputedStyle = () => ({ getPropertyValue: () => '' });
  g.fetch = async () => ({ ok: false, json: async () => ({}) });
  return { listeners, app: () => sub('#app'), els };
}

function loadFiles(files) {
  for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(JS, f + '.js'), 'utf8'), { filename: f + '.js' });
}
const ENGINE = ['core', 'g-primary', 'g-suuri', 'g-ahlah', 'engine'];
const ALL = ENGINE.concat(['snd', 'pet', 'games', 'tutor', 'gauth']); // app.js is loaded separately, after state is in storage

// XSS oracle for rendered HTML (test/fixtures/hostile.json payloads). Escaped text such as "&lt;img onerror=x&gt;" is
// harmless, so plain substring checks would be wrong. Instead: (1) no <img>, <script>, <iframe>, <object>, <embed> tag
// may exist at all (the app never renders one); (2) inside every real tag, after removing quoted attribute values, no
// on*= event attribute may appear; (3) no attribute value may start with javascript:. Returns a list of problems.
function liveMarkup(html) {
  const bad = [];
  const m = /<(img|script|iframe|object|embed)\b/i.exec(html); if (m) bad.push('raw <' + m[1] + '> tag: ' + html.slice(Math.max(0, m.index - 60), m.index + 80));
  for (const t of html.matchAll(/<[a-zA-Z][^<>]*>/g)) {
    const bare = t[0].replace(/"[^"]*"|'[^']*'/g, '""');
    if (/[\s/"']on[a-z]+\s*=/i.test(bare)) bad.push('event attribute in tag: ' + t[0].slice(0, 160));
    if (/=\s*["']?\s*javascript:/i.test(t[0])) bad.push('javascript: URL in tag: ' + t[0].slice(0, 160));
  }
  return bad;
}

module.exports = { liveMarkup, NOW, JS, installDeterminism, installStorage, installDOM, loadFiles, ENGINE, ALL };
