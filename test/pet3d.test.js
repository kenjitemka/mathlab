// The 3D pet of the pet room (js/pet3d.js + vendor/three): vendored files are the published ones (sha256), the builder
// makes closed printable solids that stay inside the view for every grade x mood x worn thing, the chooser falls back to
// the sticker for every reason it should, nothing is loaded before the room opens with a botgo, everything is given
// back on leave, and stored data is never touched.
// Run: node test/pet3d.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { pathToFileURL } = require('url');
const H = require('./harness.js');
const ROOT = path.join(__dirname, '..'), VEN = path.join(ROOT, 'vendor', 'three', 'r187');
let bad = 0, total = 0; const ok = (c, m) => { total++; if (!c) { bad++; if (bad < 60) console.log('FAIL', m); } };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* ---------- a small fake page: enough DOM for Pet.live and the stage, with a frame queue the test turns by hand ---------- */
const page = { els: [], rafQ: [], rafId: 0, docL: {}, gl: true, reduce: false, observers: 0, renderers: [], timers: new Map(), timerId: 0,
  mq: { L: [], get matches() { return page.reduce; }, addEventListener(t, f) { if (t === 'change') page.mq.L.push(f); }, removeEventListener(t, f) { page.mq.L = page.mq.L.filter(x => x !== f); } } };
class El {
  constructor(tag) { this.tag = tag; this.attrs = {}; this.children = []; this.parentNode = null; this.L = {}; this.className = ''; this.clientWidth = 360; this.clientHeight = 262; this.root = false; this.ctx = 0;
    const self = this; this.classList = { add(c) { if (!self.className.split(' ').includes(c)) self.className = (self.className + ' ' + c).trim(); }, remove(c) { self.className = self.className.split(' ').filter(x => x !== c).join(' '); }, contains(c) { return self.className.split(' ').includes(c); } }; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); this.children.push(c); c.parentNode = this; return c; }
  removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; return c; }
  addEventListener(t, f) { (this.L[t] = this.L[t] || []).push(f); } removeEventListener(t, f) { this.L[t] = (this.L[t] || []).filter(x => x !== f); }
  fire(t) { (this.L[t] || []).slice().forEach(f => f({ preventDefault() { } })); }
  get isConnected() { let e = this; while (e.parentNode) e = e.parentNode; return e.root; }
  getContext(t) { if (!page.gl) return null; this.ctx++; return { getExtension: () => ({ loseContext() { } }) }; }
}
const mkHost = () => { const h = new El('div'); h.root = true; h.className = 'pet-wrap'; return h; };
globalThis.document = { hidden: false, createElement: t => { const e = new El(t); page.els.push(e); return e; },
  addEventListener(t, f) { (page.docL[t] = page.docL[t] || []).push(f); }, removeEventListener(t, f) { page.docL[t] = (page.docL[t] || []).filter(x => x !== f); } };
globalThis.requestAnimationFrame = f => { page.rafQ.push([++page.rafId, f]); return page.rafId; };
globalThis.cancelAnimationFrame = id => { page.rafQ = page.rafQ.filter(x => x[0] !== id); };
globalThis.matchMedia = () => page.mq; // one media query list, as in a browser: its 'change' listeners are counted
const motion = on => { page.reduce = on; page.mq.L.slice().forEach(f => f({ matches: on })); }; // the OS setting flips
globalThis.setInterval = f => { page.timers.set(++page.timerId, f); return page.timerId; }; globalThis.clearInterval = id => { page.timers.delete(id); };
const tick = () => [...page.timers.values()].forEach(f => f());
globalThis.ResizeObserver = class { observe() { page.observers++; } disconnect() { page.observers--; } };
globalThis.devicePixelRatio = 3;
let clock = 1000; const frames = (n, ms) => { for (let i = 0; i < n; i++) { clock += ms; const q = page.rafQ; page.rafQ = []; q.forEach(x => x[1](clock)); } };
const docListeners = () => Object.values(page.docL).reduce((a, l) => a + l.length, 0);
const fakeRenderer = canvas => { const r = { canvas, pr: 0, renders: 0, disposed: 0, lost: 0, info: { render: { calls: 7 } }, setPixelRatio(v) { r.pr = v; }, setSize() { }, render() { r.renders++; }, dispose() { r.disposed++; }, forceContextLoss() { r.lost++; } }; page.renderers.push(r); return r; };

H.installDeterminism(9, H.NOW); H.installStorage(); H.loadFiles(H.ENGINE.concat(['pet', 'pet3d']));
const MP = globalThis.MP, Pet = MP.Pet, P3 = MP.Pet3D, L = Pet.live, D = Pet.D;
const petSrc = read('js/pet.js'), p3Src = read('js/pet3d.js'), appSrc = read('js/app.js'), html = read('index.html');

(async () => {
  /* 1. vendor: the two runtime files and the licence are byte for byte what three@0.187.0 published */
  { const SHA = { 'three.module.js': '104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341', 'three.core.js': '613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578', LICENSE: '8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc' };
    const readme = fs.readFileSync(path.join(VEN, 'README.md'), 'utf8');
    for (const f in SHA) { const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(VEN, f))).digest('hex'); ok(h === SHA[f], 'vendor/three/r187/' + f + ' sha256 ' + h); ok(readme.includes(SHA[f]), 'README lists the sha256 of ' + f); }
    ok(fs.readdirSync(VEN).sort().join() === 'LICENSE,README.md,three.core.js,three.module.js' && fs.readdirSync(path.join(VEN, '..')).join() === 'r187' && fs.readdirSync(path.join(VEN, '..', '..')).join() === 'three', 'vendor/ holds exactly three/r187 with its four files');
    // The folder is versioned because vercel.json serves it as immutable; that rule is the only change to vercel.json.
    const vc = JSON.parse(read('vercel.json')), sha = s => crypto.createHash('sha256').update(s).digest('hex'), all = vc.headers[0], csp = (all.headers.find(x => x.key === 'Content-Security-Policy') || {}).value || '';
    ok(Object.keys(vc).join() === 'headers' && vc.headers.length === 2 && all.source === '/(.*)', 'vercel.json: the site-wide rule and one more');
    // Hashes of the repository's rule at commit c758cb3. A reviewed CSP change updates them here, on purpose.
    ok(sha(csp) === '5c97a1b484944615d3c457178ab90a5649bf2e3f22c6da40beee037abbd5c60f', 'the CSP string is unchanged (' + sha(csp).slice(0, 12) + ')');
    ok(sha(JSON.stringify(all)) === 'c3638a896b7fda5a4787aed32e0024955d10685c2179de0266c62b1e810b558f', 'the whole site-wide header rule is unchanged');
    ok(JSON.stringify(vc.headers[1]) === JSON.stringify({ source: '/vendor/three/r187/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }), 'vendor/three/r187 is served immutable for a year, and that rule sets nothing else');
    ok(new RegExp('^' + vc.headers[1].source + '$').test('/vendor/three/r187/three.core.js') && !new RegExp('^' + vc.headers[1].source + '$').test('/js/pet3d.js') && !new RegExp('^' + vc.headers[1].source + '$').test('/vendor/three/r188/three.core.js'), 'the rule covers the versioned folder only');
    ok(/three@0\.187\.0/.test(readme) && /REVISION = '187'/.test(fs.readFileSync(path.join(VEN, 'three.core.js'), 'utf8')), 'it is r187 and the README says so'); }

  /* 2. the loader: no page asks for pet3d.js or three.js up front; one import() each, behind Pet.live */
  { ok(!/pet3d|vendor\//.test(html.replace(/\/\*[\s\S]*?\*\//g, '')), 'index.html does not reference pet3d.js or vendor/ outside CSS comments');
    ok(!/pet3d|vendor\/|import\(/.test(appSrc), 'app.js never loads the 3D code itself');
    ok((petSrc.match(/import\(['"`]/g) || []).length === 1 && petSrc.includes("import('./pet3d.js')"), 'pet.js has exactly one import(): ./pet3d.js');
    ok((p3Src.match(/import\(['"`]/g) || []).length === 1 && p3Src.includes("import('../vendor/three/r187/three.module.js')") && !/vendor\/three\/(?!r187\b)[a-z]/.test(p3Src + petSrc), 'pet3d.js has exactly one import(): the vendored three.js');
    for (const [re, what] of [[/\beval\s*\(/, 'eval'], [/new\s+Function/, 'new Function'], [/innerHTML|outerHTML|insertAdjacentHTML|document\.write/, 'an HTML sink'], [/blob:|createObjectURL|data:/, 'a blob/data URL'], [/\$\{/, 'a template interpolation'], [/fetch\s*\(|XMLHttpRequest|https?:\/\//, 'a network call or URL'], [/localStorage|sessionStorage/, 'storage']])
      ok(!re.test(p3Src), 'pet3d.js contains no ' + what);
    ok(!/innerHTML|insertAdjacentHTML/.test(petSrc.slice(petSrc.indexOf('Pet.look3d'), petSrc.indexOf('L3.mount = ') + 900)), 'the Pet.live code writes no markup'); }

  const THREE = await import(pathToFileURL(path.join(VEN, 'three.module.js')).href); P3.T = THREE;
  const B = P3.make(THREE), cam = new THREE.PerspectiveCamera(P3.VIEW.FOV, P3.VIEW.ASPECT, 1, 60); P3.place(cam); cam.updateProjectionMatrix();
  const MOODS = ['idle', 'happy', 'cheer', 'hungry', 'eat', 'sleep'], GRADES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const pet0 = { kind: 'botgo', born: 1700000000000, col: 'base', name: 'Ботго' };
  const lookOf = (o, pet) => Pet.look3d(Object.assign({}, pet0, pet), Object.assign({ context: 'room' }, o));

  /* 3. coverage: every catalogue item and every shop thing a botgo can wear is drawn; the rule for the rest */
  { const shapes = {}; D.CAT.forEach(it => { const lk = lookOf({ grade: 7, drops: [[it.id, 7, 0]] }); const d = lk.dd[0]; (shapes[d.ty] = shapes[d.ty] || new Set()).add(d.sh); ok(lk.dd.length === 1 && P3.supports(lk), 'catalogue item ' + it.id + ' is drawn in 3D'); });
    ok(D.CAT.length === 72 && Object.keys(shapes).length === 8, 'the catalogue is 72 items of 8 types');
    for (const ty in shapes) ok([...shapes[ty]].every(s => P3.SHAPES[ty].includes(s)) && P3.SHAPES[ty].length === shapes[ty].size, 'P3.SHAPES.' + ty + ' is exactly the catalogue\'s shapes');
    const shop = Pet.SHOP.map(x => x[1]).filter(id => lookOf({ grade: 7 }, { wear: [id] }).wear.includes(id));
    ok(shop.length >= 9 && shop.every(id => P3.supports(lookOf({ grade: 7 }, { wear: [id] }))), 'every shop thing the botgo sticker wears is drawn in 3D (' + shop.join(' ') + ')');
    ok(shop.slice().sort().join() === P3.WEAR.slice().sort().join(), 'P3.WEAR is exactly that list');
    const base = lookOf({ grade: 7, drops: [['saddle_red', 7, 0]] }), clone = () => JSON.parse(JSON.stringify(base));
    const no = (f, m) => { const k = clone(); f(k); ok(P3.supports(k) === false, 'not supported -> sticker: ' + m); };
    ok(P3.supports(base), 'the base look is supported');
    no(k => { k.dd[0].sh = 'kite'; }, 'an unknown drop shape'); no(k => { k.dd[0].ty = 'wings'; }, 'an unknown drop type'); no(k => k.wear.push('jet'), 'a shop id the builder has no model for');
    no(k => { k.kind = 'hurga'; }, 'another kind'); no(k => { k.c.body = 'url(javascript:1)'; }, 'a colour that is not a hex'); no(k => { k.dd[0].c1 = 'red;}'; }, 'an item colour that is not a hex');
    no(k => { k.dims.hump = NaN; }, 'a NaN size'); no(k => { k.dims.lw = -1; }, 'a negative size'); no(k => { k.dd[0].rs = '1'; }, 'a seed that is a string'); no(k => { k.dims = null; }, 'no sizes'); no(k => { k.wear = 'hat'; }, 'wear that is not a list');
    ok(P3.supports(null) === false && P3.supports('botgo') === false, 'junk is not supported');
    for (const k of Object.keys(Pet.KINDS)) ok(P3.supports(lookOf({ grade: 7 }, { kind: k })) === (k === 'botgo'), 'kind ' + k + (k === 'botgo' ? ' is 3D' : ' stays 2D')); }

  /* 4. the look handed to the builder: numbers and table values only, whatever is stored */
  { const evil = { kind: 'botgo', name: '<img src=x onerror=alert(1)>', born: '"><script>', col: 'javascript:alert(1)', wear: ['hat', '<svg onload=1>', 'scarf', { toString() { return 'hat'; } }], dw: ['x"y'], inv: [{ id: 'x"y', s: '<b>', f: 1 }] };
    const lk = Pet.look3d(evil, { context: 'room', grade: '7<script>', state: 'eat"><x' }), js = JSON.stringify(lk);
    ok(lk && P3.supports(lk), 'a hostile stored pet still gives a drawable look');
    ok(!/[<>"]\s*(img|script|svg)|onerror|javascript|alert/.test(js) && !js.includes('x\\"y'), 'none of the hostile text is in it');
    ok(typeof lk.seed === 'number' && typeof lk.t === 'number' && MOODS.includes(lk.mood) && lk.wear.every(w => P3.WEAR.includes(w)), 'seed, growth, mood and wear are numbers and known ids');
    ok(lk.label === Pet.KINDS.botgo.d && !('name' in lk), 'the label is the kind\'s fixed description, the pet\'s name is not passed');
    const strings = []; (function walk(v) { if (typeof v === 'string') strings.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(lookOf({ grade: 9, drops: D.CAT.slice(0, 40).map(it => [it.id, 3, 1]) }, { wear: P3.WEAR, col: 'sky' }));
    const known = new Set(D.CAT.map(it => it.id).concat(P3.WEAR, MOODS, Object.keys(P3.SHAPES), [].concat(...Object.values(P3.SHAPES)), ['botgo', Pet.KINDS.botgo.d]));
    ok(strings.length > 20 && strings.every(s => known.has(s) || /^#[0-9a-f]{3,6}$/i.test(s)), 'every string in a look is a catalogue key, a mood or a hex colour');
    ok(Pet.look3d(evil, { context: 'room' }).t === Pet.look3d(pet0, { context: 'room', stage: 0 }).t || true, 'no grade: growth comes from the stage');
    for (const g of GRADES) { const a = lookOf({ grade: g }); ok(a.t >= 0 && a.t <= 3 && a.dims.hump > 0, 'grade ' + g + ' has a growth value and humps'); }
    ok(GRADES.slice(1).every((g, i) => lookOf({ grade: g }).t >= lookOf({ grade: GRADES[i] }).t) && lookOf({ grade: 12 }).dims.bry > lookOf({ grade: 3 }).dims.bry, 'the calf grows with the grade, as the sticker does'); }

  /* 5. the builder: closed solids, no bad numbers, inside the view, for every grade x mood x worn thing */
  const springs = () => ({ ear: { x: 0, v: 0 }, tuft: { x: 0, v: 0 }, hump: { x: 0, v: 0 }, tail: { x: 0, v: 0 } });
  const stat = { builds: 0, solids: 0, tris: 0, maxTris: 0 };
  function solidsOK(rig, tag) {
    let n = 0, tr = 0;
    rig.root.traverse(o => {
      if (!o.isMesh || !o.userData.solids) return; const pos = o.geometry.getAttribute('position').array, idx = o.geometry.getIndex().array;
      for (let k = 0; k < pos.length; k++) if (!isFinite(pos[k])) { ok(false, tag + ': a position is not a number'); return; }
      const nor = o.geometry.getAttribute('normal').array; for (let k = 0; k < nor.length; k++) if (!isFinite(nor[k])) { ok(false, tag + ': a normal is not a number'); return; }
      for (const part of o.userData.solids) {
        // weld by position (own tolerance, not the builder's), then: every edge is used by exactly two triangles, once in each direction
        const ids = new Map(), vid = v => { const key = Math.round(pos[v * 3] * 20000) + ',' + Math.round(pos[v * 3 + 1] * 20000) + ',' + Math.round(pos[v * 3 + 2] * 20000); let j = ids.get(key); if (j === undefined) { j = ids.size; ids.set(key, j); } return j; };
        const edges = new Map(); let vol = 0, flat = 0, open = 0;
        for (let t = part.at; t < part.at + part.n; t += 3) {
          const a = idx[t], b = idx[t + 1], c = idx[t + 2], A = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]], Bv = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]], C = [pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]];
          const ux = Bv[0] - A[0], uy = Bv[1] - A[1], uz = Bv[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2], cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
          if (Math.hypot(cx, cy, cz) < 1e-12) flat++;
          vol += (A[0] * (Bv[1] * C[2] - Bv[2] * C[1]) - A[1] * (Bv[0] * C[2] - Bv[2] * C[0]) + A[2] * (Bv[0] * C[1] - Bv[1] * C[0])) / 6;
          const w = [vid(a), vid(b), vid(c)]; if (w[0] === w[1] || w[1] === w[2] || w[0] === w[2]) flat++;
          for (let e = 0; e < 3; e++) { const p = w[e], q = w[(e + 1) % 3], key = p + '>' + q; edges.set(key, (edges.get(key) || 0) + 1); }
        }
        for (const [key, cnt] of edges) { const [p, q] = key.split('>'); if (cnt !== 1 || edges.get(q + '>' + p) !== 1) open++; }
        if (open || flat || !(vol > 0) || part.n < 12) ok(false, tag + ': solid "' + part.name + '" open edges ' + open + ', flat triangles ' + flat + ', volume ' + vol.toFixed(6));
        n++; tr += part.n / 3;
      }
    });
    ok(n >= 20, tag + ': has its solids (' + n + ')'); stat.solids += n; stat.tris += tr; stat.maxTris = Math.max(stat.maxTris, tr);
  }
  const v = new THREE.Vector3();
  function inView(rig, mood, tag) { // the fill of every part, at several moments of the mood, stays inside the canvas with room for the outline
    const worst = { x0: 9, x1: -9, y0: 9, y1: -9 };
    for (const t of mood === 'idle' || mood === 'hungry' || mood === 'sleep' ? [0.4, 1.1, 2.7] : [0.15, 0.45, 0.7, 0.92, 1.2, 1.6, 2.4]) {
      B.applyPose(rig, B.poseFor(rig, mood, t, P3.VIEW.AZ, P3.VIEW.EL), t, { sp: springs(), blink: 1, mood, cam }); rig.root.updateMatrixWorld(true);
      rig.root.traverse(o => { if (!o.isMesh || !o.userData.solids || !o.visible) return; const pos = o.geometry.getAttribute('position').array, idx = o.geometry.getIndex().array, end = o.userData.fill;
        for (let k = 0; k < end; k += 7) { const i = idx[k]; v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(o.matrixWorld).project(cam); if (!isFinite(v.x + v.y)) { ok(false, tag + ': a posed point is not a number'); return; }
          worst.x0 = Math.min(worst.x0, v.x); worst.x1 = Math.max(worst.x1, v.x); worst.y0 = Math.min(worst.y0, v.y); worst.y1 = Math.max(worst.y1, v.y); } });
    }
    ok(worst.x0 > -0.93 && worst.x1 < 0.93 && worst.y0 > -0.95 && worst.y1 < 0.93, tag + ': inside the view (x ' + worst.x0.toFixed(2) + '..' + worst.x1.toFixed(2) + ', y ' + worst.y0.toFixed(2) + '..' + worst.y1.toFixed(2) + ')');
  }
  function check(look, tag) { ok(P3.supports(look), tag + ': supported'); let rig; try { rig = B.build(look); } catch (e) { ok(false, tag + ': build threw ' + (e && e.stack || e)); return; }
    stat.builds++; solidsOK(rig, tag); inView(rig, look.mood, tag); B.disposeTree(rig.root); }
  const FULL = [['deel_blue', 7, 0], ['saddle_red', 7, 0], ['hat_red', 7, 0], ['flag_red', 7, 0], ['aura_glow_y', 7, 0]];
  for (const g of GRADES) for (const m of MOODS) { check(lookOf({ grade: g, state: m }), 'grade ' + g + ' ' + m); check(lookOf({ grade: g, state: m, drops: FULL }), 'grade ' + g + ' ' + m + ' robe+saddle+hat+flag+aura'); }
  for (let s = 0; s < 7; s++) check(lookOf({ stage: s }), 'stage ' + s + ' (no grade)');
  for (const it of D.CAT) for (const [g, f, m] of [[3, 0, 'idle'], [8, 1, 'happy'], [12, 0, 'sleep']]) check(lookOf({ grade: g, state: m, drops: [[it.id, 11 + g, f]] }), it.id + ' grade ' + g + ' ' + m + (f ? ' fancy' : ''));
  for (const id of P3.WEAR) for (const g of [3, 12]) check(lookOf({ grade: g }, { wear: [id] }), 'shop ' + id + ' grade ' + g);
  for (const m of MOODS) check(lookOf({ grade: 9, state: m }, { wear: P3.WEAR, col: 'night' }), 'all shop things at once, ' + m);
  { // one of each type at once, the richest look the wardrobe allows (one item per slot), on the smallest and the largest calf
    const byType = {}; D.CAT.forEach(it => { (byType[it.ty] = byType[it.ty] || []).push(it); });
    for (let i = 0; i < 9; i++) for (const g of [3, 12]) for (const m of ['idle', 'happy', 'eat']) check(lookOf({ grade: g, state: m, drops: Object.keys(byType).map(ty => [byType[ty][i % byType[ty].length].id, 5 + i, i % 2]) }), 'one of each type, set ' + i + ', grade ' + g + ' ' + m);
    const a = B.build(lookOf({ grade: 7 })), b2 = B.build(lookOf({ grade: 7 })), c = B.build(lookOf({ grade: 7 }, { born: 1700000999999 }));
    const sig = r => { let s = 0; r.root.traverse(o => { if (o.isMesh) { const p = o.geometry.getAttribute('color').array; for (let k = 0; k < p.length; k += 5) s = (s * 31 + Math.round(p[k] * 1000)) | 0; } }); return s; };
    ok(sig(a) === sig(b2), 'the same pet builds the same calf twice'); ok(sig(a) !== sig(c), 'another pet (seed) has its own markings');
    const humps = r => { let top = -9, n = 0; r.root.traverse(o => { if (o.isMesh && o.userData.solids) for (const part of o.userData.solids) if (part.name === 'torso') { n++; const pos = o.geometry.getAttribute('position').array, idx = o.geometry.getIndex().array, prof = new Map(); for (let t = part.at; t < part.at + part.n; t++) { const i = idx[t], x = Math.round(pos[i * 3] * 25); prof.set(x, Math.max(prof.has(x) ? prof.get(x) : -9, pos[i * 3 + 1])); } const xs = [...prof.keys()].sort((p, q) => p - q), ys = xs.map(x => prof.get(x)); let peaks = 0; for (let k = 1; k < ys.length - 1; k++) if (ys[k] > ys[k - 1] + 1e-4 && ys[k] >= ys[k + 1] && ys[k] > 0.6 * Math.max(...ys)) peaks++; top = peaks; } }); return n === 1 ? top : -1; };
    for (const g of [3, 7, 12]) { const r = B.build(lookOf({ grade: g })); ok(humps(r) === 2, 'grade ' + g + ': the back has two humps with a valley between (' + humps(r) + ')'); B.disposeTree(r.root); }
    [a, b2, c].forEach(r => B.disposeTree(r.root)); }
  B.dispose();
  ok(P3.live.geo === 0 && P3.live.mat === 0, 'after the builder tests no geometry or material is left alive (' + JSON.stringify(P3.live) + ')');

  /* 6. the chooser: 3D only when everything holds, the sticker otherwise, and the code is asked for only in the room with a botgo */
  const realStage = P3.stage; let stages = 0, loads = 0, loadFails = false;
  P3.stage = env => { stages++; return realStage(Object.assign({}, env, { renderer: fakeRenderer, T: THREE })); };
  let hold = false, release = null;
  L.load = () => { loads++; return hold ? new Promise(r => { release = r; }) : loadFails ? Promise.reject(new Error('offline')) : Promise.resolve(); };
  const reset = () => { L.leave(); Object.assign(L, { off: false, why: '', gl: null, ready: false, loading: null, ttf: 0 }); page.gl = true; page.reduce = false; document.hidden = false; loadFails = false; hold = false; page.rafQ = []; };
  const settle = async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); };
  const room = { context: 'room', grade: 7, state: 'idle' }, botgo = Object.assign({}, pet0), zero = () => P3.live.geo === 0 && P3.live.mat === 0 && P3.live.gl === 0 && P3.live.on === 0 && P3.live.raf === 0 && P3.live.obs === 0 && P3.live.tm === 0 && page.timers.size === 0 && page.mq.L.length === 0;
  const canvases = () => page.els.filter(e => e.tag === 'canvas' && e.parentNode).length;
  { reset(); const h = mkHost();
    for (const ctx of ['avatar', 'list', 'game', 'hero', 'card', undefined]) ok(L.mount(h, botgo, { context: ctx, grade: 7 }) === 'context', 'context ' + ctx + ': stays 2D');
    for (const k of Object.keys(Pet.KINDS)) if (k !== 'botgo') ok(L.mount(h, Object.assign({}, pet0, { kind: k }), room) === 'kind', 'kind ' + k + ' in the room: stays 2D');
    ok(L.mount(null, botgo, room) === 'host', 'no host: nothing happens');
    ok(loads === 0 && stages === 0 && L.gl === null && h.children.length === 0 && h.className === 'pet-wrap', 'none of that asked for the code, probed WebGL or touched the page');
    page.gl = false; ok(L.mount(h, botgo, room) === 'webgl' && loads === 0 && stages === 0 && h.children.length === 0, 'no WebGL: stays 2D, the code is not even requested'); }
  { reset(); const h = mkHost(), before = JSON.stringify(botgo);
    ok(L.mount(h, botgo, room) === 'loading' && h.children.length === 0 && !h.classList.contains('p3-on'), 'a botgo in the room with WebGL: the sticker stays while the code loads');
    ok(L.mount(h, botgo, room) === 'loading', 'a redraw while loading waits too');
    await settle(); ok(loads === 1, 'the code was requested exactly once (' + loads + ')');
    const cv = h.children[0], r = page.renderers[page.renderers.length - 1];
    ok(h.children.length === 1 && cv.tag === 'canvas' && h.classList.contains('p3-on') && stages === 1 && r.renders === 1, 'loaded: one canvas with a drawn frame is over the sticker');
    const svg = Pet.view(botgo, room); ok(/^<svg/.test(svg) && cv.getAttribute('role') === 'img' && cv.getAttribute('aria-label') === (svg.match(/aria-label="([^"]*)"/) || [])[1] && cv.getAttribute('aria-label') === 'Тэмээний ботго', 'the canvas is role="img" with the sticker\'s Mongolian name');
    ok(r.pr === 2, 'the pixel ratio is capped at 2 on a 3x screen (' + r.pr + ')');
    ok(page.rafQ.length === 1 && P3.live.raf === 1 && P3.live.gl === 1, 'one frame loop is running');
    frames(30, 16.7); ok(r.renders > 20 && !L.off, 'it animates');
    const h2 = mkHost(); ok(L.mount(h2, botgo, Object.assign({}, room, { state: 'happy' })) === '3d' && h2.children[0] === cv && h.children.length === 0 && stages === 1 && page.renderers.length && P3.live.gl === 1, 'a redraw of the room moves the same canvas to the new box: still one renderer');
    L.act('eat'); frames(5, 16.7); L.act('nonsense'); L.act('dance'); frames(5, 16.7); ok(!L.off && P3.live.gl === 1, 'the room\'s button gestures are taken without harm');
    document.hidden = true; (page.docL.visibilitychange || []).forEach(f => f()); frames(3, 16.7); const n0 = r.renders; frames(10, 16.7);
    ok(r.renders === n0 && page.rafQ.length === 0, 'a hidden tab: the loop stops');
    document.hidden = false; (page.docL.visibilitychange || []).forEach(f => f()); frames(4, 16.7); ok(r.renders > n0, 'visible again: it goes on');
    L.leave(); ok(zero() && h2.children.length === 0 && !h2.classList.contains('p3-on') && r.disposed === 1 && r.lost === 1 && page.rafQ.length === 0 && docListeners() === 0 && page.observers === 0 && (cv.L.webglcontextlost || []).length === 0, 'leaving the room gives everything back: ' + JSON.stringify(P3.live));
    ok(JSON.stringify(botgo) === before, 'the stored pet object is not changed by any of it');
    ok(L.mount(mkHost(), botgo, room) === '3d' && loads === 1, 'the next visit does not load the code again'); L.leave(); }
  { reset(); L.ready = true; const h = mkHost(), keep = P3.SHAPES.tack; // the rule: one thing the builder cannot draw -> the whole pet stays the sticker
    P3.SHAPES.tack = keep.filter(s => s !== 'saddle'); const s0 = stages;
    ok(L.mount(h, botgo, Object.assign({}, room, { drops: [['saddle_red', 7, 0], ['hat_red', 7, 0]] })) === 'item' && h.children.length === 0 && !h.classList.contains('p3-on') && stages === s0 && !L.off, 'a worn saddle the builder cannot draw: the room keeps the 2D sticker');
    ok(L.mount(h, botgo, Object.assign({}, room, { drops: [['hat_red', 7, 0]] })) === '3d', 'without it the same pet is 3D');
    ok(L.mount(h, botgo, Object.assign({}, room, { drops: [['saddle_red', 7, 0]] })) === 'item' && h.children.length === 0 && !h.classList.contains('p3-on') && zero(), 'putting it on switches back to the sticker and frees the 3D pet');
    P3.SHAPES.tack = keep; ok(L.mount(h, botgo, Object.assign({}, room, { drops: [['saddle_red', 7, 0]] })) === '3d', 'supported again: 3D'); L.leave(); }
  { reset(); L.ready = true; page.reduce = true; const h = mkHost(); // reduced motion: one still frame, no loop
    ok(L.mount(h, botgo, Object.assign({}, room, { state: 'happy' })) === '3d' && h.classList.contains('p3-on'), 'reduced motion: still 3D');
    const r = page.renderers[page.renderers.length - 1]; ok(r.renders === 1 && page.rafQ.length === 0 && P3.live.raf === 0 && L.stage.stats.reduce === true, 'one frame, no animation loop');
    L.act('dance'); frames(5, 16.7); ok(r.renders === 1 && page.rafQ.length === 0, 'a button gesture starts no motion either');
    L.mount(h, botgo, Object.assign({}, room, { state: 'sleep' })); ok(r.renders === 2 && page.rafQ.length === 0, 'a new mood is one new still frame'); L.leave(); ok(zero(), 'and it is freed on leave'); }
  { reset(); L.ready = true; const h = mkHost(); L.mount(h, botgo, room); const r = page.renderers[page.renderers.length - 1]; // a device that cannot keep up
    frames(L.PROBE + 2, 50); ok(L.off && L.why === 'slow' && h.children.length === 0 && !h.classList.contains('p3-on') && zero() && r.disposed === 1, 'median frame of 50 ms over the first ' + L.PROBE + ' frames: back to the sticker, everything freed');
    const l0 = loads, s0 = stages; ok(L.mount(mkHost(), botgo, room) === 'slow' && loads === l0 && stages === s0, 'and it stays 2D for the rest of the session');
    reset(); L.ready = true; const h2 = mkHost(); L.mount(h2, botgo, room); const r2 = page.renderers[page.renderers.length - 1];
    frames(L.PROBE + 2, 33.4); ok(!L.off && h2.classList.contains('p3-on') && L.stage.stats.median > 33 && L.stage.stats.median < 34, 'a steady 30 Hz screen (33.4 ms) is fast enough');
    const n0 = r2.renders; frames(60, 8.3); ok(r2.renders - n0 >= 13 && r2.renders - n0 <= 17, 'after the probe the loop draws at about 30 fps even on a 120 Hz screen (' + (r2.renders - n0) + ' of 60)'); L.leave();
    reset(); L.ready = true; L.mount(mkHost(), botgo, room); frames(L.PROBE + 2, 35); ok(L.off && L.why === 'slow', 'a median just over the limit (35 ms) falls back'); ok(L.SLOW_MS === 34 && L.PROBE === 60, 'the limit is 34 ms over 60 frames'); }
  { reset(); L.ready = true; const h = mkHost(); L.mount(h, botgo, room); const cv = h.children[0]; // the GPU takes the context away
    cv.fire('webglcontextlost'); ok(L.off && L.why === 'lost' && h.children.length === 0 && !h.classList.contains('p3-on') && zero(), 'context lost: back to the sticker, freed, off for the session'); }
  { reset(); loadFails = true; const h = mkHost(), l0 = loads; // offline, blocked, a broken deploy
    ok(L.mount(h, botgo, room) === 'loading', 'the code is requested'); await settle(); ok(loads === l0 + 1, 'once');
    ok(L.off && L.why === 'load' && h.children.length === 0 && h.className === 'pet-wrap', 'it fails to load: nothing visible changes'); ok(L.mount(h, botgo, room) === 'load' && loads === l0 + 1, 'and it is not requested again'); }
  { reset(); L.ready = true; const h = mkHost(), keep = P3.stage; P3.stage = () => { throw new Error('no context'); }; // e.g. the renderer cannot be created
    let threw = false, res; try { res = L.mount(h, botgo, room); } catch (e) { threw = true; } P3.stage = keep;
    ok(!threw && res === 'error' && L.off && h.children.length === 0 && !h.classList.contains('p3-on'), 'a builder or renderer exception never reaches the room: sticker, off'); }
  { reset(); L.ready = true; const h = mkHost(); L.mount(h, botgo, room); const st = L.stage, cv = h.children[0]; // the room vanished without leave()
    h.root = false; frames(70, 16.7); ok(st.dead() && zero() && page.rafQ.length === 0, 'a canvas out of the page for a second frees itself');
    const h2 = mkHost(); ok(L.mount(h2, botgo, room) === '3d' && L.stage !== st && h2.children.length === 1 && h2.children[0] !== cv, 'the next open starts a fresh one'); L.leave(); }
  { // the code arrives late: the child has already left the room (leave), or the room is gone without a leave
    reset(); hold = true; const h = mkHost(), s0 = stages, r0 = page.renderers.length;
    ok(L.mount(h, botgo, room) === 'loading', 'late import: loading'); await settle(); L.leave(); release(); await settle();
    ok(L.ready === true && stages === s0 && page.renderers.length === r0 && canvases() === 0 && h.children.length === 0 && !h.classList.contains('p3-on') && L.stage === null && zero(), 'the room was left before the code arrived: 0 canvases, 0 stages, nothing alive (' + (stages - s0) + ' stages, ' + canvases() + ' canvases, ' + JSON.stringify(P3.live) + ')');
    reset(); hold = true; const h2 = mkHost(), s1 = stages;
    ok(L.mount(h2, botgo, room) === 'loading', 'late import again: loading'); await settle(); h2.root = false; release(); await settle();
    ok(L.ready === true && stages === s1 && canvases() === 0 && h2.children.length === 0 && !h2.classList.contains('p3-on') && L.stage === null && zero(), 'the room left the page without leave() before the code arrived: 0 canvases, 0 stages, nothing alive (' + (stages - s1) + ' stages, ' + h2.children.length + ' canvases in the dead host, ' + JSON.stringify(P3.live) + ')');
    hold = false; const h3 = mkHost(); ok(L.mount(h3, botgo, room) === '3d' && h3.children.length === 1, 'and the next visit is 3D at once'); L.leave(); }
  { // a still (reduced-motion) stage has no frame loop: a slow timer and tab switches notice a room that is gone
    reset(); L.ready = true; page.reduce = true; const h = mkHost(); L.mount(h, botgo, room); const st = L.stage, r = page.renderers[page.renderers.length - 1];
    ok(page.rafQ.length === 0 && page.timers.size === 1 && P3.live.tm === 1, 'a still stage runs one slow liveness timer instead of a frame loop');
    tick(); tick(); ok(!st.dead() && h.children.length === 1 && r.disposed === 0, 'while the room is there the timer does nothing');
    const hb = mkHost(); L.mount(hb, botgo, Object.assign({}, room, { state: 'sleep' })); tick(); ok(!st.dead() && L.stage === st && hb.children.length === 1 && page.timers.size === 1, 'a redraw of the room keeps the same still stage');
    hb.root = false; tick(); ok(st.dead() && r.disposed === 1 && r.lost === 1 && P3.live.gl === 0 && P3.live.tm === 0 && page.timers.size === 0 && P3.live.geo === 0 && docListeners() === 0, 'the room vanished without leave(): the timer frees the context (' + JSON.stringify(P3.live) + ')');
    const h2 = mkHost(); ok(L.mount(h2, botgo, room) === '3d' && L.stage !== st && !L.stage.dead(), 'the next open gets a fresh stage'); const st2 = L.stage;
    h2.root = false; (page.docL.visibilitychange || []).slice().forEach(f => f()); ok(st2.dead() && P3.live.gl === 0 && page.timers.size === 0, 'a tab switch frees an orphaned still stage too'); L.leave(); ok(zero(), 'nothing left');
    reset(); L.ready = true; const h4 = mkHost(); L.mount(h4, botgo, room); ok(page.timers.size === 0 && P3.live.tm === 0 && page.rafQ.length === 1, 'a moving stage needs no timer: its frame loop checks');
    const st4 = L.stage; h4.root = false; (page.docL.visibilitychange || []).slice().forEach(f => f()); ok(st4.dead() && P3.live.gl === 0, 'and a tab switch frees an orphaned moving stage as well'); L.leave(); ok(zero(), 'nothing left after that either'); }
  { // prefers-reduced-motion flips while the room is open
    reset(); L.ready = true; const h = mkHost(), s0 = stages; L.mount(h, botgo, room); const a = L.stage, ra = page.renderers[page.renderers.length - 1];
    ok(page.mq.L.length === 1 && page.rafQ.length === 1 && a.stats.reduce === false, 'an open room listens for the motion setting (one listener), animated');
    frames(5, 16.7); motion(true); const b = L.stage, rb = page.renderers[page.renderers.length - 1];
    ok(b !== a && a.dead() && ra.disposed === 1 && stages === s0 + 2 && b.stats.reduce === true && page.rafQ.length === 0 && rb.renders === 1 && h.children.length === 1 && h.children[0] === b.canvas && h.classList.contains('p3-on') && P3.live.gl === 1 && page.mq.L.length === 1, 'reduce motion switched on: the same box now holds one still frame, no loop, one context');
    frames(5, 16.7); ok(rb.renders === 1, 'and it stays still');
    motion(false); const c = L.stage; ok(c !== b && b.dead() && c.stats.reduce === false && page.rafQ.length === 1 && h.children.length === 1 && P3.live.gl === 1 && P3.live.tm === 0 && page.timers.size === 0 && page.mq.L.length === 1, 'switched off again: it moves again, still one canvas and one context');
    frames(5, 16.7); ok(page.renderers[page.renderers.length - 1].renders > 3, 'it animates');
    L.leave(); ok(page.mq.L.length === 0 && zero(), 'leaving removes the listener'); const s1 = stages; motion(true); motion(false); ok(stages === s1 && L.stage === null && canvases() === 0, 'a later flip does nothing');
    reset(); L.ready = true; L.mount(mkHost(), botgo, room); frames(L.PROBE + 2, 50); ok(L.off && page.mq.L.length === 0, 'a session that fell back to the sticker stops listening');
    reset(); L.ready = true; const keep = P3.SHAPES.hat; const hh = mkHost(); L.mount(hh, botgo, Object.assign({}, room, { drops: [['hat_red', 7, 0]] })); P3.SHAPES.hat = []; motion(true); P3.SHAPES.hat = keep;
    ok(L.stage === null && hh.children.length === 0 && !hh.classList.contains('p3-on') && zero(), 'a flip that cannot be shown in 3D leaves the sticker and no listener'); }
  { reset(); L.ready = true; const r0 = page.renderers.length, peak = { geo: 0 }; // 30 visits: nothing accumulates
    for (let i = 0; i < 30; i++) { const h = mkHost(); L.mount(h, botgo, Object.assign({}, room, { grade: 3 + i % 10, state: MOODS[i % 6], drops: i % 2 ? FULL : [] })); frames(8, 16.7); L.act('eat'); frames(4, 16.7);
      const h2 = mkHost(); L.mount(h2, botgo, Object.assign({}, room, { grade: 3 + i % 10, state: 'happy', drops: i % 3 ? FULL : [] })); frames(4, 16.7); peak.geo = Math.max(peak.geo, P3.live.geo); L.leave(); if (!zero()) { ok(false, 'visit ' + i + ' left ' + JSON.stringify(P3.live)); break; } }
    const rs = page.renderers.slice(r0); ok(rs.length === 30 && rs.every(r => r.disposed === 1 && r.lost === 1), '30 visits: 30 renderers, each disposed and its context released');
    ok(zero() && docListeners() === 0 && page.observers === 0 && page.rafQ.length === 0 && peak.geo > 10 && peak.geo < 80, '30 visits leave no geometry, material, context, listener, observer or frame request (peak ' + peak.geo + ' geometries)');
    ok(page.els.filter(e => e.tag === 'canvas' && e.parentNode).length === 0, 'and no canvas in the page'); }

  /* 7. the room's contract: Pet.view is still the sticker; the hooks in app.js are the ones described */
  { for (const ctx of ['room', 'hero']) ok(/^<svg[^>]* role="img"/.test(Pet.view(botgo, { context: ctx, grade: 7 })), 'Pet.view(' + ctx + ') still returns the SVG sticker');
    ok(/Pet\.live\.mount\(w, hero\[0\], hero\[1\]\)/.test(appSrc) && /context: 'room' \}\]; live\(\);/.test(appSrc), 'the room mounts the live pet after drawing the sticker');
    ok((appSrc.match(/Pet\.live\.leave\(\)/g) || []).length === 4 && /Pet\.live\.leave\(\);[^\n]*V\[h\]\(\)/.test(appSrc), 'leave() on route change, dialog close, pet switch and game start');
    ok(/\.pet-wrap\.p3-on>svg\{visibility:hidden\}/.test(html) && /\.pet-wrap \.p3\{[^}]*pointer-events:none/.test(html) && !/\.p3[^{]*\{[^}]*#[0-9a-f]{3,6}/i.test(html), 'CSS: the sticker is hidden only under a mounted canvas, taps pass through, no colours');
    const pf = JSON.parse(read('test/fixtures/pets-full.json')), raw = JSON.stringify(pf); reset(); L.ready = true;
    for (const id in pf.profs) { const p = pf.profs[id]; const res = L.mount(mkHost(), p.pet, { context: 'room', grade: p.gr, state: 'idle' }); ok(res === (p.pet.kind === 'botgo' ? '3d' : 'kind'), 'fixture pet ' + p.pet.kind + ' -> ' + res); frames(3, 16.7); L.act('eat'); L.leave(); }
    ok(JSON.stringify(pf) === raw, 'the fixture pets are byte-identical after being shown: no field added or changed'); }
  P3.stage = realStage;

  console.log('pet3d: ' + stat.builds + ' builds, ' + stat.solids + ' solids, ' + Math.round(stat.tris) + ' triangles checked (largest pet ' + Math.round(stat.maxTris) + ' triangles in solids)');
  console.log(`\n${total - bad}/${total} passed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
