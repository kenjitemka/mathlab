// Step 12 pet contract suite: the production renderer (js/pet.js, art direction C) for every kind x growth form x state x
// wardrobe, the CSS/game hooks, saved pets from every fixture, determinism, size budget and render time.
// Run: node test/pet.test.js
'use strict';
require('./harness.js'); // sets --no-sparkplug before any vm compile (V8 GC crash workaround, see harness.js)
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./harness.js');
globalThis.MP = {};
vm.runInThisContext(fs.readFileSync(path.join(H.JS, 'pet.js'), 'utf8'), { filename: 'pet.js' });
const Pet = globalThis.MP.Pet;

let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; if (bad < 60) console.log('FAIL', m); } };

const KINDS = Object.keys(Pet.KINDS);
const GRADES = [3, 5, 7, 10]; // one grade per growth form: Төл, Залуу, Өсвөр, Боловсорсон
const STATES = ['idle', 'happy', 'cheer', 'sleep', 'hungry', 'eat'];
// Pinned: every drawn shop id (21 wearables/parts + 2 abilities = 23). Removing one from Pet.SHOP or the renderer must fail here.
const WEAR = ['scarf', 'flower', 'glasses', 'bell', 'hat', 'cape', 'medal', 'deel', 'crown'];
const BOT = ['head2', 'arm2', 'body2', 'shield', 'sword', 'head3', 'jet', 'arm3', 'body3', 'car'];
const HM = ['mane', 'saddle', 'wing2', 'fly'];
const COLS = ['gold', 'sky', 'rose', 'mint', 'night', 'snow'];
const ABILITY = ['car', 'fly']; // bought as abilities, drawn from pet.car / pet.fly, never from wear
const itemsFor = kind => WEAR.concat(kind === 'robot' ? BOT : kind === 'hiimori' ? HM : []).filter(x => !ABILITY.includes(x));
const pet = (kind, extra) => Object.assign({ kind, name: 'Т', xp: 120, food: 0, acc: [], wear: [], born: 1784167200000, col: 'base', bg: 'tal', joy: 70, jt: 0, car: false, fly: false, best: {} }, extra);

// Structural check: one <svg> root, balanced tags, quoted attributes only, the 220x200 box, no broken numbers.
function wellFormed(s) {
  const err = [];
  if (!s.startsWith('<svg ')) err.push('does not start with "<svg "');
  if (/xmlns/.test(s)) err.push('has xmlns (games.js adds it; a second one breaks the image)');
  if (/\b(NaN|undefined|Infinity|null)\b/.test(s)) err.push('contains NaN/undefined/Infinity/null');
  const stack = []; let roots = 0;
  for (const m of s.matchAll(/<(\/?)([a-zA-Z]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g)) {
    const [, close, tag, attrs, self] = m;
    if (/[<>]/.test(attrs.replace(/"[^"]*"/g, ''))) err.push('stray < or > in <' + tag + '>');
    if (/=\s*[^"\s]/.test(attrs.replace(/"[^"]*"/g, '""'))) err.push('unquoted attribute in <' + tag + '>');
    if (close) { if (stack.pop() !== tag) err.push('unbalanced </' + tag + '>'); if (!stack.length && tag === 'svg') roots++; }
    else if (!self) { if (!stack.length && tag !== 'svg') err.push('content outside the root'); stack.push(tag); }
  }
  if (stack.length) err.push('unclosed ' + stack.join(','));
  if (roots !== 1) err.push('root count ' + roots);
  if (!/^<svg [^>]*viewBox="0 0 220 200"/.test(s)) err.push('viewBox is not 0 0 220 200');
  return err;
}
const classes = s => new Set([...s.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/)));
const rootCls = s => new Set((/^<svg class="([^"]*)"/.exec(s) || [, ''])[1].split(/\s+/));
// Visible eyes: an open eye is a .pe-eye group with a painted shape, a closed eye a .pe-lid path with a painted stroke. Nothing in
// the SVG may hide parts (visibility, display, style, zero opacity), so a counted eye is a seen eye.
const HIDE = /\b(visibility|display|style)=|\b(fill-|stroke-)?opacity="0*\.?0*"/;
const eyes = s => { if (HIDE.test(s)) return 0;
  const open = [...s.matchAll(/<g class="pe-eye">(.*?)<\/g>/g)].filter(m => /fill="#[0-9a-fA-F]{3,6}"/.test(m[1])).length;
  const lid = [...s.matchAll(/<path class="pe-lid"[^>]*>/g)].filter(m => /stroke="#[0-9a-fA-F]{3,6}"/.test(m[0]) && /stroke-width="(?!0")[0-9.]+"/.test(m[0])).length;
  return open + lid; };

// ---- 1. matrix: 6 kinds x 4 forms x 6 states x {no wear, each item, all items} ------------------------------------------
const size = {}, sizeMax = { n: 0 }; let renders = 0, over20 = [];
for (const kind of KINDS) for (const grade of GRADES) for (const state of STATES) {
  const items = itemsFor(kind), sets = [[]].concat(items.map(x => [x]), [items]);
  const plain = Pet.view(pet(kind), { state, grade });
  for (const wear of sets) {
    const p = pet(kind, { wear: wear.slice() }), s = Pet.view(p, { state, grade }), tag = `${kind}/g${grade}/${state}/[${wear.join(',')}]`; renders++;
    const wf = wellFormed(s); ok(!wf.length, tag + ': ' + wf.join('; '));
    const c = classes(s), r = rootCls(s);
    ok(['pet', 'pet-c', 'm-' + state].every(k => r.has(k)), tag + ': root classes');
    ok(['pe-all', 'pe-body', 'pe-head', 'pe-key'].every(k => c.has(k)), tag + ': part hooks pe-all/pe-body/pe-head/pe-key');
    ok(eyes(s) >= 2, tag + ': two eyes (open .pe-eye or closed .pe-lid)');
    if (state === 'sleep') ok(r.has('sleep') && c.has('pe-z') && !/class="pe-eye"/.test(s), tag + ': sleeping pet has .sleep, zzz and closed eyes');
    else ok(c.has('pe-eye') || state === 'happy' || state === 'eat', tag + ': open eyes');
    if (state === 'sleep' || state === 'happy' || state === 'eat') ok(/class="pe-lid"[^>]*stroke="#/.test(s), tag + ': closed eyes carry their own stroke');
    if (state === 'eat') ok(c.has('pe-chew') && c.has('pe-food'), tag + ': eating shows food and chewing');
    if (state === 'hungry') ok(c.has('pe-bub'), tag + ': hungry shows the thought bubble');
    if (kind === 'hiimori') ok(c.has('wing'), tag + ': wings');
    if (wear.length === 1) {
      ok(s !== plain, tag + ': the item changes the picture'); const id = wear[0];
      if (id === 'arm3') ok(c.has('laser'), tag + ': .laser'); if (id === 'sword') ok(c.has('sword'), tag + ': .sword');
      if (id === 'jet') ok(c.has('flame'), tag + ': .flame'); if (id === 'head2') ok(c.has('blinker'), tag + ': .blinker');
    }
    const k = `${kind}/${grade}`; if (!wear.length) (size[k] = size[k] || []).push(s.length);
    if (s.length > sizeMax.n) Object.assign(sizeMax, { n: s.length, tag }); if (s.length > 20480) over20.push(tag + ' ' + s.length);
  }
}
// car and flight, every form, with and without their parts
for (const grade of GRADES) for (const state of STATES) {
  const car = Pet.view(pet('robot', { car: true, wear: ['sword', 'jet', 'body2'] }), { state, grade }), cc = classes(car);
  ok(!wellFormed(car).length && rootCls(car).has('is-car') && ['wheel', 'lamp', 'sword', 'flame', 'pe-all', 'pe-head'].every(k => cc.has(k)) && eyes(car) >= 2, `robot car g${grade}/${state}: hooks, eyes, sword and jet`);
  const fl = Pet.view(pet('hiimori', { fly: true, wear: ['wing2', 'saddle', 'mane'] }), { state, grade });
  ok(!wellFormed(fl).length && rootCls(fl).has('is-fly') === !['sleep', 'hungry', 'eat'].includes(state) && classes(fl).has('wing'), `hiimori fly g${grade}/${state}: .is-fly unless asleep or eating (lands for food)`);
}
// the old art had eyeless sleeping and stage-0 pets (designer bug 2): every stored stage now has eyes, awake or asleep
for (const kind of KINDS) for (let st = 0; st <= 6; st++) for (const mood of ['idle', 'sleep']) {
  const s = Pet.svg(kind, { stage: st, mood }); ok(!wellFormed(s).length && eyes(s) >= 2, `${kind} stage ${st} ${mood}: eyes`);
}

// ---- 2. growth forms --------------------------------------------------------------------------------------------------
const forms = [0, 1, 2, 3, 4, 5, 6].map(st => Pet.formOf(null, st));
ok(forms.every(F => F >= 0 && F <= 3) && forms.every((F, i) => !i || F >= forms[i - 1]) && forms[0] === 0 && forms[6] === 3, 'every stored stage 0..6 maps to a growth form, in order: ' + forms.join(','));
ok([3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(g => Pet.formOf(g)).join('') === '0011222333', 'grade -> form: 3-4 Төл, 5-6 Залуу, 7-9 Өсвөр, 10-12 Боловсорсон');
ok(Pet.FORMS.length === 4, 'four form names');
{ const p = pet('botgo', { xp: 5 }); ok(Pet.view(p, { grade: 10 }) !== Pet.view(p, {}), 'the profile grade wins over the stored stage');
  ok(Pet.view(p, {}) === Pet.view(p, { stage: 0 }) && Pet.view(p, {}) !== Pet.view(p, { stage: 6 }), 'no grade: the stored stage (from xp) decides');
  const a = Pet.view(pet('irves', { xp: 0 }), {}), b = Pet.view(pet('irves', { xp: 5000 }), {}); ok(a !== b, 'no grade: stage 0 and stage 6 differ'); }

// ---- 3. colours, seed, determinism, call shapes -------------------------------------------------------------------------
for (const [col, c] of Object.entries(Pet.COLS)) for (const kind of KINDS) ok(Pet.view(pet(kind, { col }), { grade: 7 }).includes(c.body), `${kind} col ${col}: body colour used`);
ok(Pet.view(pet('irves', { born: 1 }), { grade: 7 }) !== Pet.view(pet('irves', { born: 2 }), { grade: 7 }), 'markings follow the stable birth time');
ok(Pet.view(pet('irves', { born: 1, name: 'А' }), { grade: 7 }) === Pet.view(pet('irves', { born: 1, name: 'Б' }), { grade: 7 }), 'renaming does not change the markings');
{ const p = pet('unaga', { wear: ['hat', 'scarf'] }), q = pet('unaga', { wear: ['scarf', 'hat', 'unknown-id'] }); const a = Pet.view(p, { grade: 8, state: 'cheer' });
  ok(a === Pet.view(JSON.parse(JSON.stringify(p)), { grade: 8, state: 'cheer' }), 'deterministic for the same input');
  ok(a === Pet.view(q, { grade: 8, state: 'cheer' }), 'wear order and unknown ids do not change the picture'); }
ok(Pet.svg('nope') === '' && Pet.view({ kind: 'nope' }) === '', 'unknown kind: empty string, as before');
ok(Pet.svg('botgo', { stage: 3, wear: ['scarf'] }).includes('pet-c'), 'old call shape (kind, {stage, wear})');
ok(rootCls(Pet.svg(pet('hurga'), { mood: 'happy' })).has('m-happy'), 'mood:"happy" from games.js is now drawn');
ok(rootCls(Pet.view(pet('hurga'), { state: 'eating' })).has('m-eat'), 'state "eating" is accepted');
ok(rootCls(Pet.view(pet('hurga'), { reducedMotion: true })).has('still'), 'reducedMotion adds .still');
ok(/^<svg [^>]*width="48" height="48"/.test(Pet.view(pet('hurga'), { size: 48 })) && !/^<svg[^>]* width=/.test(Pet.view(pet('hurga'))), 'size only when asked (games need none)');
ok(!wellFormed(Pet.view(pet('robot'), { head: true }).replace(/viewBox="[^"]*"/, 'viewBox="0 0 220 200"')).length, 'head crop is well formed');
for (const ctx of ['room', 'hero', 'avatar', 'list']) ok(Pet.view(pet('botgo'), { context: ctx, grade: 6 }) === Pet.svg(pet('botgo'), { grade: 6 }), `context ${ctx}: today always the SVG`);
ok(Pet.view(pet('botgo'), { context: 'game', grade: 6 }) === Pet.svg(pet('botgo'), { grade: 6 }).replace('viewBox="0 0 220 200"', 'viewBox="0 -36 220 236"'), 'context game: same SVG with 36 units of headroom (viewBox 0 -36 220 236)');

// Game sprites must not clip: the coarse bounding box of all drawn geometry (transforms applied, stroke included) lies inside
// the sprite viewBox for every kind x form with each headwear, and for car / flight.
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
    else if (tag === 'ellipse') for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(m, N('cx') + dx * N('rx'), N('cy') + dy * N('ry'), sw); // corners of the box: coarse, safe under rotation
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
{ const VB = [0, -36, 220, 200]; let worst = [Infinity, Infinity, -Infinity, -Infinity];
  for (const kind of KINDS) for (const grade of GRADES) for (const w of [[], ['hat'], ['crown'], ['flower']].concat(kind === 'robot' ? [['head3'], ['head2'], ['sword']] : []))
    for (const extra of [{}].concat(kind === 'robot' ? [{ car: true }] : kind === 'hiimori' ? [{ fly: true }] : []))
      for (const state of ['idle', 'happy', 'cheer', 'hungry']) { const b = bbox(Pet.view(pet(kind, Object.assign({ wear: w }, extra)), { grade, state, context: 'game' }));
        worst = [Math.min(worst[0], b[0]), Math.min(worst[1], b[1]), Math.max(worst[2], b[2]), Math.max(worst[3], b[3])];
        ok(b[1] >= VB[1] && b[3] <= VB[3], `game sprite ${kind} g${grade} ${state} [${w}] ${JSON.stringify(extra)}: y ${b[1].toFixed(1)}..${b[3].toFixed(1)} inside -36..200`); }
  ok(worst[1] < 0, 'bbox check is live: some hats rise above y=0 (' + worst[1].toFixed(1) + '), which the old 0 0 220 200 sprite clipped');
  console.log('game sprite bounds (all cases): x ' + worst[0].toFixed(1) + '..' + worst[2].toFixed(1) + ', y ' + worst[1].toFixed(1) + '..' + worst[3].toFixed(1)); }

// ---- 4. saved pets from every fixture: render, keep every owned item, never mutate ----------------------------------------
let fxPets = 0;
for (const f of fs.readdirSync(path.join(__dirname, 'fixtures')).filter(f => f.endsWith('.json'))) {
  const blob = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));
  for (const [id, p] of Object.entries(blob.profs || {})) {
    if (!p || !p.pet || typeof p.pet !== 'object') continue; fxPets++;
    const raw = JSON.stringify(p.pet), pt = Pet.fix(JSON.parse(raw)), before = JSON.stringify(pt);
    for (const state of STATES) { const s = Pet.view(pt, { grade: p.gr, state }); ok(s && !wellFormed(s).length && eyes(s) >= 2, `${f}/${id}: renders (${state})`); }
    ok(JSON.stringify(pt) === before, `${f}/${id}: rendering does not change the saved pet`);
    const full = Pet.view(pt, { grade: p.gr });
    for (const w of (pt.wear || []).filter(w => itemsFor(pt.kind).includes(w))) {
      const without = Pet.view(Object.assign({}, pt, { wear: pt.wear.filter(x => x !== w) }), { grade: p.gr });
      ok(full !== without || (pt.car && pt.kind === 'robot' && !['sword', 'jet', 'body2', 'body3'].includes(w)), `${f}/${id}: owned item ${w} is drawn`);
    }
  }
}
ok(fxPets >= 6, `fixtures carry pets (${fxPets})`);

// ---- 4b. pinned ids, kind filter, list renders keep the look -----------------------------------------------------------
{ const shop = id => Pet.SHOP.some(x => x[1] === id), pinned = WEAR.concat(BOT, HM), sold = Pet.SHOP.filter(x => ['wear', 'bot', 'hm'].includes(x[0])).map(x => x[1]);
  ok(pinned.length === 23 && pinned.every(shop), `all 23 pinned drawn ids are still sold (${pinned.filter(x => !shop(x)).join(',') || 'ok'})`);
  ok(sold.every(id => pinned.includes(id)), 'every sold wearable/part is in the pinned drawn list: ' + sold.filter(id => !pinned.includes(id)).join(','));
  ok(COLS.every(c => Pet.COLS[c] && Pet.SHOP.some(x => x[0] === 'col' && x[1] === c)), 'all 6 colours still sold and defined');
  for (const id of BOT.concat(HM).filter(x => !ABILITY.includes(x))) for (const kind of KINDS.filter(k => !itemsFor(k).includes(id)))
    ok(Pet.view(pet(kind, { wear: [id] }), { grade: 7 }) === Pet.view(pet(kind), { grade: 7 }), `${id} is not drawn on ${kind} (hand-edited data)`);
  // app.js petMini and friends pass the pet object: a list render keeps the bought colour and the birth-seeded markings
  const rose = pet('irves', { col: 'rose', born: 99 }), list = Pet.view(rose, { grade: 7, context: 'list' });
  ok(list.includes(Pet.COLS.rose.body) && list === Pet.view(rose, { grade: 7, context: 'room' }), 'list render of a rose pet contains its colour and matches the room');
  const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');
  ok(!/Pet\.(view|svg)\(\s*p\.pet\.kind\b/.test(appSrc) && !/Pet\.(view|svg)\(\s*pt\.kind\b/.test(appSrc), 'app.js never draws a saved pet by its kind alone'); }

// ---- 4c. fuzz (ported from the CTO review): per-field hostile values equal the default render; attributes are allow-listed
{ const MARK = 'Zq9"><img src=x onerror=alert(1)>';
  const HOSTILE = [MARK, '__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', NaN, Infinity, -Infinity, '7"', '7 ', ' 7', '0x7', '1e3', {}, [], [7], null, true,
    { toString: () => MARK, valueOf: () => 7 }, Object.create(null), new Number(7), new String('robot'), Symbol.iterator, () => 1];
  const NUMERIC = v => typeof v === 'number' && isFinite(v), BOOL = ['car', 'fly', 'head', 'reducedMotion', 'still']; // true is a real value for these
  const CLS = new Set(['pet', 'pet-c', 'sleep', 'is-car', 'is-fly', 'still', 'pet-head', 'pe-all', 'pe-body', 'pe-head', 'pe-eye', 'pe-lid', 'pe-z', 'pe-key', 'pe-bub', 'pe-chew', 'pe-food', 'pe-crumb', 'pe-tail',
    'wing', 'wheel', 'lamp', 'car', 'flame', 'laser', 'sword', 'heart', 'blinker'].concat(STATES.map(s => 'm-' + s)));
  const NUMS = /^-?[0-9.]+(e-?\d+)?( -?[0-9.]+(e-?\d+)?)*$/, COL = /^(#[0-9a-f]{3}|#[0-9a-f]{6}|none)$/;
  const ATTR = {
    class: v => v.split(' ').every(c => CLS.has(c)), d: v => /^[MmLlHhVvCcSsQqTtAaZz0-9 .,e-]*$/.test(v), transform: v => /^((translate|rotate|scale)\(-?[0-9.]+( -?[0-9.]+)*\) ?)+$/.test(v.trim()),
    fill: v => COL.test(v), stroke: v => COL.test(v), viewBox: v => NUMS.test(v), role: v => v === 'img', 'aria-label': v => Object.values(Pet.KINDS).some(k => k.d === v), overflow: v => v === 'hidden',
    'stroke-linecap': v => v === 'round', 'stroke-linejoin': v => v === 'round', 'stroke-dasharray': v => NUMS.test(v) };
  let fz = 0; const audit = (s, tag) => { fz++; if (s === '') return true;
    if (/<(script|foreignObject|image|use|a|style|iframe|text)\b|href=|url\(|var\(|\bon[a-z]+=|Zq9|alert|\[object|NaN|undefined|Infinity|=>/.test(s)) return ok(false, `fuzz ${tag}: forbidden content`), false;
    if (s.replace(/<[^>]*>/g, '') !== '') return ok(false, `fuzz ${tag}: text nodes`), false;
    for (const m of s.matchAll(/ ([a-zA-Z:-]+)="([^"]*)"/g)) { const chk = ATTR[m[1]] || (v => NUMS.test(v)); if (!chk(m[2])) return ok(false, `fuzz ${tag}: ${m[1]}="${m[2].slice(0, 40)}"`), false; }
    return true; };
  const base = k => ({ kind: k, name: MARK, xp: 120, food: 0, acc: [], wear: ['hat'], born: 1784167200000, col: 'base', bg: 'tal', joy: 70, jt: 0, car: false, fly: false, best: {} });
  // the value a field falls back to when it is unusable
  const DEF = { col: 'base', xp: 0, born: undefined, car: false, fly: false, kind: null };
  let same = 0, sameBad = 0; const eq = (a, b, tag) => { same++; if (a !== b) { sameBad++; ok(false, `fuzz ${tag}: differs from the default render`); } };
  for (const k of KINDS) {
    const ref = Pet.view(base(k), { grade: 7 }); ok(audit(ref, k + ' reference'), `${k}: reference render passes the allow-list`);
    for (const v of HOSTILE) {
      const t = (typeof v === 'symbol' ? 'symbol' : typeof v === 'function' ? 'fn' : (() => { try { return JSON.stringify(v); } catch (e) { return 'obj'; } })()) || String(v);
      for (const fld of ['col', 'xp', 'born', 'car', 'fly']) { const s = Pet.view(Object.assign(base(k), { [fld]: v }), { grade: 7 }); audit(s, `${k} pet.${fld}=${t}`);
        if (!NUMERIC(v) && !(v === true && BOOL.includes(fld))) { const d = base(k); if (DEF[fld] === undefined) delete d[fld]; else d[fld] = DEF[fld]; eq(s, Pet.view(d, { grade: 7 }), `${k} pet.${fld}=${t}`); } }
      { const s = Pet.view(Object.assign(base(k), { kind: v }), { grade: 7 }); audit(s, `${k} pet.kind=${t}`); if (!(typeof v === 'object' && v instanceof String)) eq(s, '', `${k} pet.kind=${t}`); }
      eq(Pet.view(Object.assign(base(k), { wear: [v, 'hat', v] }), { grade: 7 }), ref, `${k} wear[]=${t}`);
      { const s = Pet.view(Object.assign(base(k), { wear: v }), { grade: 7 }); audit(s, `${k} wear=${t}`); eq(s, Pet.view(Object.assign(base(k), { wear: [] }), { grade: 7 }), `${k} wear=${t}`); }
      for (const opt of ['stage', 'state', 'mood', 'grade', 'size', 'head', 'context', 'reducedMotion', 'still', 'car', 'fly']) {
        const s = Pet.view(base(k), { grade: 7, [opt]: opt === 'grade' ? v : v }); audit(s, `${k} opt.${opt}=${t}`);
        if (!NUMERIC(v) && opt !== 'grade' && !(v === true && BOOL.includes(opt))) eq(s, ref, `${k} opt.${opt}=${t}`);
        if (opt === 'grade' && !NUMERIC(v)) eq(s, Pet.view(base(k), {}), `${k} opt.grade=${t}`);
      }
      audit(Pet.svg(k, { stage: v, wear: [v], mood: v, col: v, grade: v, size: v }), `${k} kind-call ${t}`);
    }
  }
  for (const v of HOSTILE) ok(Pet.svg(v) === '' || v instanceof String, 'hostile kind string -> empty');
  const jp = JSON.parse('{"kind":"robot","col":"__proto__","wear":["__proto__","hat"],"__proto__":{"kind":"x"},"xp":"__proto__","born":"__proto__"}');
  ok(audit(Pet.view(jp, { grade: '__proto__' }), 'json own __proto__'), 'own __proto__ keys from JSON render safely');
  for (const v of [0, -5, 7, 8.4, 1024.6, 1e9, '48', '48px', NaN]) { const m = / width="([^"]*)"/.exec(Pet.view(base('robot'), { size: v }).slice(0, 300)); ok(!m || (/^\d+$/.test(m[1]) && +m[1] >= 8 && +m[1] <= 1024), `size ${v} -> ${m && m[1]}`); }
  // ---- 4d. Step 16 drops: every catalogue item x 6 kinds x 4 forms x 6 states, plain and fancy, inside the viewBox and allow-listed;
  // hostile seeds / ids / stored drop fields never reach the markup; seeds and finishes are part of the render (cache key).
  { const D = Pet.D; let dn = 0, dBad = 0, worstD = [Infinity, Infinity, -Infinity, -Infinity];
    ok(D && D.CAT.length >= 60 && D.CAT.length <= 80, 'drop catalogue has 60-80 items (' + (D && D.CAT.length) + ')');
    // Bounds: the game sprite box (x 0..220, y -36..200), widened only where the plain pet itself already reaches (a stroke at x -2).
    const plainB = {}; for (const k of KINDS) for (const g of GRADES) for (const st of STATES) plainB[k + g + st] = bbox(Pet.view(pet(k), { grade: g, state: st }));
    for (const it of D.CAT) for (const k of KINDS) for (const g of GRADES) for (const st of STATES) { const fzz = (dn & 1) ? 1 : 0, sd = (dn * 7919) % 10000, P0 = plainB[k + g + st];
      const sv = Pet.view(pet(k), { grade: g, state: st, drops: [[it.id, sd, fzz]] }); dn++;
      const wf = wellFormed(sv), au = audit(sv, `drop ${it.id} ${k} g${g} ${st}`), b = bbox(sv); worstD = [Math.min(worstD[0], b[0]), Math.min(worstD[1], b[1]), Math.max(worstD[2], b[2]), Math.max(worstD[3], b[3])];
      if (wf.length || !au || eyes(sv) < 2 || b[0] < Math.min(0, P0[0]) - .01 || b[2] > Math.max(220, P0[2]) + .01 || b[1] < -36 || b[3] > Math.max(200, P0[3]) + .01) { dBad++; if (dBad < 8) console.log('drop render', it.id, k, g, st, wf.join(';'), b.map(x => x.toFixed(1)).join(',')); } }
    ok(dn === D.CAT.length * 144 && !dBad, `drops: ${dn} renders (every item x 6 kinds x 4 forms x 6 states) well formed, allow-listed, eyes visible, inside x 0..220 y -36..200 or the plain pet's own bounds (${dBad} bad; bounds x ${worstD[0].toFixed(1)}..${worstD[2].toFixed(1)} y ${worstD[1].toFixed(1)}..${worstD[3].toFixed(1)})`);
    // Seeds pick a look from a finite set (tint step x mark variant), so two seeds can coincide; five seeds must give at least four looks.
    let vis = 0, fin = 0; for (const it of D.CAT) { const R = [3, 427, 2026, 5150, 9876].map(sd => Pet.view(pet('botgo'), { grade: 7, drops: [[it.id, sd, 0]] })); if (new Set(R).size >= 4) vis++;
      if (Pet.view(pet('botgo'), { grade: 7, drops: [[it.id, 427, 1]] }) !== R[1]) fin++; }
    ok(vis === D.CAT.length, `five seeds give at least four different renders, for every item (${vis}/${D.CAT.length})`); ok(fin === D.CAT.length, `the fancy finish changes the render of every item (${fin}/${D.CAT.length})`);
    const MARK2 = 'Zq9"><img src=x onerror=alert(1)>', HS2 = [NaN, -1, 1e300, -1e300, '427', MARK2, '__proto__', {}, [], null, true, 2.5, 99999];
    const ref = Pet.view(pet('robot'), { grade: 7, drops: [['hat_red', 0, 0]] });
    for (const v of HS2) { const s1 = Pet.view(pet('robot'), { grade: 7, drops: [['hat_red', v, v]] }); audit(s1, 'drop seed ' + String(v)); ok(!wellFormed(s1).length, 'hostile seed/finish ' + String(v).slice(0, 20) + ': well formed');
      const s2 = Pet.view(pet('robot'), { grade: 7, drops: [[v, 3, 0], ['hat_red', 0, 0]] }); ok(audit(s2, 'drop id') && s2 === ref, 'hostile drop id ' + String(v).slice(0, 20) + ' is ignored');
      const s3 = Pet.view(pet('robot', { dw: [v, 'hat_red'], inv: [{ id: 'hat_red', s: 0 }, v] }), { grade: 7 }); ok(audit(s3, 'stored dw/inv') && s3 === ref, 'stored dw/inv with ' + String(v).slice(0, 20) + ' renders like the clean pet');
      const s4 = Pet.view(pet('robot', { dw: v, inv: v }), { grade: 7 }); ok(audit(s4, 'dw=' + String(v)) && s4 === Pet.view(pet('robot'), { grade: 7 }), 'dw / inv = ' + String(v).slice(0, 20) + ': no drops drawn'); }
    const jp2 = JSON.parse('{"kind":"robot","dw":["__proto__","hat_red"],"inv":[{"id":"hat_red","s":"__proto__","f":"__proto__"},{"__proto__":{"id":"crown_gold"}}]}');
    ok(audit(Pet.view(jp2, { grade: 7 }), 'json __proto__ drops'), 'own __proto__ keys in drop data render safely');
    const wp = pet('hurga', { dw: ['deel_blue'], inv: [{ id: 'deel_blue', s: 1 }] }), w1 = Pet.view(wp, { grade: 7 }); wp.inv[0].s = 2; const w2 = Pet.view(wp, { grade: 7 }); wp.inv[0].f = 1; const w3 = Pet.view(wp, { grade: 7 });
    ok(w1 !== w2 && w2 !== w3, 'the memo key includes the seed and the finish of worn drops (no stale cached art)'); }
  ok(fz > 2500 && same > 1500 && !sameBad, `fuzz: ${fz} audited renders, ${same} default-equality checks`); }

// ---- 5. render time ---------------------------------------------------------------------------------------------------
const hundred = Array.from({ length: 100 }, (_, i) => pet(KINDS[i % 6], { xp: i * 25, born: 1784167200000 + i * 977, wear: itemsFor(KINDS[i % 6]).filter((_, j) => (i >> j) & 1).slice(0, 4) }));
let t = process.hrtime.bigint(); hundred.forEach((p, i) => Pet.view(p, { grade: 3 + i % 10 })); const cold = Number(process.hrtime.bigint() - t) / 1e6;
t = process.hrtime.bigint(); hundred.forEach((p, i) => Pet.view(p, { grade: 3 + i % 10 })); const warm = Number(process.hrtime.bigint() - t) / 1e6;
ok(cold < 1000 && warm < cold, `100 pets: ${cold.toFixed(1)} ms cold, ${warm.toFixed(1)} ms memoised`);

const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
console.log('SVG bytes, average of 6 states, no wear (Төл / Залуу / Өсвөр / Боловсорсон):');
for (const kind of KINDS) console.log(`  ${kind.padEnd(8)} ${GRADES.map(g => String(avg(size[kind + '/' + g])).padStart(6)).join(' ')}`);
console.log(`  largest: ${sizeMax.n} B (${sizeMax.tag}); over 20 KB: ${over20.length}${over20.length ? ' e.g. ' + over20.slice(0, 3).join(' | ') : ''}`);
console.log(`  100 pets: ${cold.toFixed(1)} ms cold, ${warm.toFixed(1)} ms memoised`);
ok(KINDS.every(k => GRADES.every(g => avg(size[k + '/' + g]) < 20480)), 'average SVG per kind x form under 20 KB');
console.log(`pet: ${renders} matrix renders, ${fxPets} fixture pets, ${total} assertions, ${bad} failed`);
process.exit(bad ? 1 : 0);
