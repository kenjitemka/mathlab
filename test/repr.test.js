// Phase 3 picture helpers: F.blocks, F.tor, F.grid100, F.line01, F.fracBar, F.barModel, F.area (js/core.js).
// Well-formed SVG, element counts equal the quantities (checked by class, never by colour), aria-labels state the numbers,
// hostile input neither throws nor injects markup, every colour is a CSS custom property with a fallback, output is
// deterministic, and the older F.numline / F.fracShape output is unchanged. Zero dependencies. Run: node test/repr.test.js
'use strict';
require('./harness.js'); // sets --no-sparkplug before any vm compile (V8 GC crash workaround, see harness.js)
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const H = require('./harness.js');
globalThis.MP = {};
vm.runInThisContext(fs.readFileSync(path.join(H.JS, 'core.js'), 'utf8'), { filename: 'core.js' });
const F = globalThis.MP.F;

let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; if (bad < 60) console.log('FAIL', m); } };
const NB = ' '; // thin no-break space used by the app for 12 345

const TAGS = new Set(['svg', 'g', 'rect', 'circle', 'path', 'text', 'tspan', 'line']);
const ATTRS = new Set(['xmlns', 'class', 'viewBox', 'role', 'aria-label', 'focusable', 'style', 'x', 'y', 'width', 'height', 'rx', 'cx', 'cy', 'r', 'd', 'fill', 'stroke',
  'stroke-width', 'stroke-opacity', 'stroke-linejoin', 'stroke-linecap', 'stroke-dasharray', 'text-anchor', 'transform']);
// Parse the SVG strictly: known tags and attributes only, balanced, attribute values without raw quotes or '<'.
function check(svg, what) {
  const probs = [], chk = (c, m) => { if (!c) probs.push(m); };
  chk(typeof svg === 'string', what + ': a string');
  if (typeof svg !== 'string') { ok(false, probs.join('; ')); return null; }
  chk(/^<svg /.test(svg) && /<\/svg>$/.test(svg), what + ': one svg element');
  chk(!/NaN|undefined|Infinity|\bnull\b|\[object/.test(svg), what + ': no NaN/undefined/Infinity');
  const stack = []; let m, root = null; const re = /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g, last = { i: 0 };
  while ((m = re.exec(svg))) {
    const text = svg.slice(last.i, m.index); if (/[<]/.test(text)) { chk(false, what + ': raw < in text'); break; } last.i = re.lastIndex;
    const [, close, tag, attrs, self] = m;
    chk(TAGS.has(tag), what + ': tag ' + tag);
    if (close) { chk(stack.pop() === tag, what + ': balanced </' + tag + '>'); continue; }
    const at = {}; let a; const ar = /\s+([\w:-]+)="([^"]*)"/g;
    while ((a = ar.exec(attrs))) { chk(ATTRS.has(a[1]), what + ': attribute ' + a[1]); at[a[1]] = a[2]; }
    for (const k of ['width', 'height', 'r', 'rx']) if (k in at && k !== 'height' || (k === 'height' && at.height !== undefined && tag !== 'svg')) chk(+at[k] >= 0, what + ': negative ' + k + '=' + at[k]);
    if (!root) root = at;
    if (!self) stack.push(tag);
  }
  chk(stack.length === 0, what + ': all tags closed');
  chk(svg.slice(last.i).replace(/<\/svg>/, '') === '' || last.i >= svg.length - 6, what + ': nothing after the last tag');
  const vb = root && root.viewBox ? root.viewBox.split(' ').map(Number) : [];
  chk(vb.length === 4 && vb.every(isFinite) && vb[2] > 0 && vb[3] > 0, what + ': viewBox ' + (root && root.viewBox));
  chk(root && root.role === 'img' && root['aria-label'] && root['aria-label'].length > 3, what + ': role=img and aria-label');
  chk(root && /width:100%/.test(root.style), what + ': scales to its container');
  // Every colour is a custom property with a fallback; no bare colour literal outside var().
  const bare = svg.replace(/var\((?:[^()]|\([^()]*\))*\)/g, '');
  chk(!/#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/.test(bare), what + ': bare colour literal');
  ok(probs.length === 0, probs.slice(0, 3).join('; ') || what);
  return root;
}
const aria = svg => ((/aria-label="([^"]*)"/.exec(svg) || [])[1]) || '';
const count = (svg, cls) => (svg.match(new RegExp('class="(?:[^"]*\\s)?' + cls + '(?:\\s[^"]*)?"', 'g')) || []).length;

// ---- blocks ----
for (const k of [0, 1, 4, 9, 12]) for (const h of [0, 3, 7, 12]) for (const t of [0, 2, 10, 15]) for (const u of [0, 5, 10, 14, 20]) {
  const s = F.blocks(k, h, t, u, { ring: u > 9 }); check(s, `blocks(${k},${h},${t},${u})`);
  ok(count(s, 'rp-k') === k && count(s, 'rp-h') === h && count(s, 'rp-t') === t && count(s, 'rp-u') === u, `blocks(${k},${h},${t},${u}) counts`);
  ok(count(s, 'rp-ring') === (u >= 10 ? 1 : 0), `blocks ring ${u}`);
  ok(F.blocks(k, h, t, u, { ring: u > 9 }) === s, 'blocks deterministic');
}
{
  const s = F.blocks(4, 7, 2, 5); check(s, 'blocks 4725');
  ok(count(s, 'rp-k') === 4 && count(s, 'rp-h') === 7 && count(s, 'rp-t') === 2 && count(s, 'rp-u') === 5, 'blocks(4,7,2,5) draws 4 cubes, 7 flats, 2 rods, 5 units');
  ok(aria(s) === 'Орны блок: 4 мянгат, 7 зуут, 2 аравт, 5 нэгж', 'blocks aria: ' + aria(s));
  for (const w of ['мянгат', 'зуут', 'аравт', 'нэгж']) ok(s.includes('>' + (w === 'мянгат' ? '4' : w === 'зуут' ? '7' : w === 'аравт' ? '2' : '5') + ' ' + w + '<'), 'blocks column label ' + w);
  ok(!/Нийт|4725/.test(aria(s)), 'blocks aria does not give away the total');
  ok(count(F.blocks(1, 2, 3, 4), 'rp-ring') === 0 && count(F.blocks(0, 0, 0, 14, { ring: true }), 'rp-ring') === 1, 'ring only with ten or more units and ring:true');
  ok(F.blocks(0, 0, 0, 14, { ring: true }).includes('rp-u') && aria(F.blocks(0, 0, 0, 14, { ring: true })).includes('14 нэгж'), 'blocks 14 units');
  ok(F.blocks(1, 2, 3, 4, { hl: 'h' }) !== F.blocks(1, 2, 3, 4), 'hl changes the picture');
  ok(F.blocks(1, 2, 3, 4, { hl: 'zz' }) === F.blocks(1, 2, 3, 4), 'unknown hl ignored');
  ok(F.blocks(1, 2, 3, 4, { hl: 'u' }).includes('stroke-dasharray'), 'hl draws a dashed frame');
  ok(count(F.blocks(99, 99, 99, 99), 'rp-u') === 20 && count(F.blocks(99, 99, 99, 99), 'rp-t') === 15, 'blocks clamps huge counts');
  ok(F.blocks(12, 12, 15, 20, { ring: true }).length < 120000, 'blocks size budget');
}

// ---- tor ----
for (const r of [0, 1, 3, 6, 20]) for (const p of [0, 1, 4, 7, 20]) for (const sp of [undefined, 0, 1, 3, 99]) {
  const s = F.tor(r, p, { split: sp }); check(s, `tor(${r},${p},${sp})`);
  ok(count(s, 'rp-c') === r * p, `tor(${r},${p}) counters ${count(s, 'rp-c')}`);
  const eff = sp > 0 && sp < p ? p - sp : 0; ok(count(s, 'rp-c2') === eff * r, `tor split ${sp} of ${p}`);
}
{
  const s = F.tor(3, 4); check(s, 'tor 3x4');
  ok(count(s, 'rp-c') === 12, 'tor(3,4) draws 12 counters');
  ok(aria(s) === 'Эгнээ ба баганатай тор: 3 эгнээ, эгнээ бүрд 4', 'tor aria: ' + aria(s));
  ok(s.includes('>3 эгнээ<') && s.includes('>эгнээ бүрд 4<'), 'tor side labels');
  ok(!F.tor(3, 4, { labels: false }).includes('эгнээ</text>') && !F.tor(3, 4, { labels: false }).includes('<text'), 'tor labels:false hides them');
  ok(F.tor(3, 4, { labels: { row: 'Q', col: 'W' } }).includes('>Q<') && F.tor(3, 4, { labels: { row: 'Q', col: 'W' } }).includes('>W<'), 'tor label override');
  ok(aria(F.tor(6, 7, { split: 5 })).includes('5 ба 2'), 'tor split aria');
  ok(F.tor(3, 4, { split: 2 }).includes('stroke-dasharray'), 'tor split draws the dashed line');
}

// ---- grid100 ----
for (const n of [0, 1, 10, 25, 50, 99, 100, 250]) for (const n2 of [undefined, 0, 25, 100]) {
  const s = F.grid100(n, { n2 }); check(s, `grid100(${n},${n2})`);
  const a = Math.min(n, 100), b = Math.min(n2 || 0, 100 - a);
  ok(count(s, 'rp-g') === a + b && count(s, 'rp-g2') === b, `grid100(${n},${n2}) cells ${count(s, 'rp-g')}/${count(s, 'rp-g2')}`);
}
{
  ok(count(F.grid100(25), 'rp-g') === 25, 'grid100(25) fills 25 cells');
  ok(aria(F.grid100(25)) === '100 нүднээс 25 нь будсан', 'grid100 aria: ' + aria(F.grid100(25)));
  ok(/50 нь нэг өнгөөр, 25 нь нөгөө өнгөөр/.test(aria(F.grid100(50, { n2: 25 }))), 'grid100 two-colour aria');
  ok(count(F.grid100(30, { alt: true }), 'rp-g2') === 30, 'grid100 alt uses the second colour');
  const s = F.grid100(30); // tenths are full columns: the first three columns are x = 0, 18, 36
  ok(/<rect class="rp-g" x="36" y="162"/.test(s) && !/<rect class="rp-g" x="54"/.test(s), 'grid100 fills column by column');
}

// ---- line01 ----
for (const pts of [undefined, [], [{ v: 0.5, l: 'A' }], [{ v: 0.25, l: 0.25 }, { v: 0.3, label: '0.3' }, { v: 2 }, { v: -1 }], [{ v: 0.1, l: '?' }, { v: 0.12, l: '?' }, { v: 0.14, l: '?' }]]) for (const ticks of [false, true]) {
  const s = F.line01(pts, { ticks }); check(s, 'line01 ' + JSON.stringify(pts)); ok(count(s, 'rp-p') === (pts || []).length, 'line01 points');
}
{
  const s = F.line01([{ v: 0.25, l: 0.25 }, { v: 0.3, l: '0.3' }, { v: 0.5, l: '1/2' }]);
  ok(s.includes('>0,25<') && s.includes('>0,3<') && s.includes('>1/2<') && !/>0\.\d/.test(s), 'line01 decimal comma in point labels');
  ok(s.includes('>0<') && s.includes('>1<'), 'line01 labels 0 and 1');
  ok(aria(s) === '0-ээс 1 хүртэлх тооны шулуун, аравны тэмдэгтэй. Цэгүүд: 0,25, 0,3, 1/2', 'line01 aria: ' + aria(s));
  ok(F.line01([], { ticks: true }).includes('>0,7<') && !F.line01([]).includes('>0,7<'), 'line01 ticks option labels tenths');
  ok(aria(F.line01([])).indexOf('Цэгүүд') < 0, 'line01 aria without points');
}

// ---- fracBar ----
for (const d of [0, 1, 4, 8, 12, 24, 99]) for (const a of [0, 1, 3, 50]) for (const b of [0, 2, 50]) {
  const s = F.fracBar(d, a, b); check(s, `fracBar(${d},${a},${b})`);
  const D = Math.max(1, Math.min(d, 24)), A = Math.min(a, D), B = Math.min(b, D - A);
  ok(count(s, 'rp-f') === A + B && count(s, 'rp-f2') === B, `fracBar(${d},${a},${b}) parts`);
}
{
  const s = F.fracBar(8, 3, 2); check(s, 'fracBar 8');
  ok(aria(s) === 'Бутархайн зурвас: 8 тэнцүү хэсэг, 3 хэсэг нэг өнгөөр, 2 хэсэг нөгөө өнгөөр будсан', 'fracBar aria: ' + aria(s));
  ok(s.includes('>8 тэнцүү хэсэг<') && (s.match(/>8</g) || []).length === 2 && s.includes('>3<') && s.includes('>2<'), 'fracBar labels a/d and b/d');
  ok(s.includes('d="M'), 'fracBar hatches the second colour');
  ok(aria(F.fracBar(4, 1, 0)) === 'Бутархайн зурвас: 4 тэнцүү хэсэг, 1 хэсэг нэг өнгөөр будсан', 'fracBar aria single');
}

{ // part shapes stay inside the rounded outline; the bar uses no clipPath, so two bars never share an id
  const bbox = d => { let x = 0, y = 0, X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9; const pt = () => { X0 = Math.min(X0, x); X1 = Math.max(X1, x); Y0 = Math.min(Y0, y); Y1 = Math.max(Y1, y); };
    for (const m of d.matchAll(/([MHVazZ])([^MHVazZ]*)/g)) { const n = (m[2].match(/-?[\d.]+/g) || []).map(Number); if (m[1] === 'M') { x = n[0]; y = n[1]; } else if (m[1] === 'H') x = n[0]; else if (m[1] === 'V') y = n[0]; else if (m[1] === 'a') { x += n[5]; y += n[6]; } pt(); }
    return [X0, Y0, X1, Y1]; };
  for (const d of [1, 2, 3, 8, 24]) for (const [a, b] of [[1, 0], [d, 0], [0, d], [Math.ceil(d / 2), Math.floor(d / 2)]]) {
    const s = F.fracBar(d, a, b), parts = s.match(/<path class="rp-f[^"]*" d="[^"]*"/g) || [];
    ok(parts.length === Math.min(a, d) + Math.min(b, d - Math.min(a, d)), 'fracBar part shapes ' + d + ',' + a + ',' + b);
    for (const p of parts) { const [x0, y0, x1, y1] = bbox(/ d="([^"]*)"/.exec(p)[1]); ok(x0 >= -0.01 && y0 >= -0.01 && x1 <= 320.01 && y1 <= 56.01, 'fracBar part inside the outline: ' + [x0, y0, x1, y1]); }
    ok(!/\bid=|clipPath|url\(#/.test(s), 'fracBar has no ids or clipPath');
  }
  const ids = svg => (svg.match(/\bid="[^"]*"/g) || []); ok(ids(F.fracBar(4, 1, 2)).filter(i => ids(F.fracBar(4, 1, 2)).includes(i)).length === 0, 'two fracBars share no id');
}

// ---- barModel ----
for (const parts of [[], [5], [20, 16], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [0, 0], [-5, 3], [{ v: 7, l: 'a' }, 'x', null, NaN]]) for (const total of [0, 36, -1, NaN, 'abc', undefined, 1e12]) for (const unknown of [undefined, 0, 1, 'total', 99, -3]) {
  const s = F.barModel(parts, total, { unknown }); check(s, `barModel ${JSON.stringify(parts)} ${total} ${unknown}`);
  ok(count(s, 'rp-b') === Math.min(parts.length, 8), 'barModel parts count');
}
{
  const s = F.barModel([20, 16], 36); check(s, 'barModel');
  ok(count(s, 'rp-b') === 2 && count(s, 'rp-bq') === 0 && s.includes('>36<') && s.includes('>20<') && s.includes('>16<'), 'barModel labels');
  ok(aria(s) === 'Хэрчим зураг: нийт 36, хэсгүүд 20, 16', 'barModel aria: ' + aria(s));
  const u = F.barModel([20, 16], 36, { unknown: 1 });
  ok(count(u, 'rp-bq') === 1 && u.includes('>?<') && !u.includes('>16<') && aria(u) === 'Хэрчим зураг: нийт 36, хэсгүүд 20, ? (? нь олох тоо)', 'barModel unknown part: ' + aria(u));
  const t = F.barModel([20, 16], 36, { unknown: 'total' });
  ok(!t.includes('>36<') && t.includes('>?<') && aria(t).startsWith('Хэрчим зураг: нийт ? (олох)'), 'barModel unknown total');
  const big = F.barModel([12345, 4725], 17070);
  ok(big.includes('>12' + NB + '345<') && big.includes('>4725<') && big.includes('>17' + NB + '070<'), 'barModel number format: 4725 and 12' + NB + '345');
  ok(F.barModel([1.5, 0.25], 1.75).includes('>1,5<') && F.barModel([-3, 5], 2).includes('>−3<'), 'barModel decimal comma and U+2212 minus');
  ok(F.barModel([20, 16]).includes('>36<'), 'barModel total defaults to the sum');
}

// ---- area ----
const T = (c, v) => (v ? { c, v } : { c });
const AREA = [
  [[T(1, 'x'), T(3)], [T(1, 'x'), T(2)]], [[T(1, 'x'), T(-3)], [T(2, 'x'), T(1)]], [[T(1, 'x'), T(-2)], [T(1, 'x'), T(-3)]],
  [[T(2, 'x'), T(-1), T(4)], [T(3, 'x'), T(-5)]], [[T(-1, 'x')], [T(1, 'x'), T(1)]], [[], []], [[T(1, 'x')], []], [[T(0)], [T(0, 'y')]], [[T(1, 'x')], [T(1, 'y')]]
];
for (const [r, c] of AREA) {
  const s = F.area(r, c); check(s, 'area ' + JSON.stringify([r, c]));
  ok(count(s, 'rp-a') === r.length * c.length, 'area cells');
  const neg = r.reduce((n, a) => n + c.filter(b => a.c * b.c < 0).length, 0); ok(count(s, 'rp-neg') === neg, 'area negative cells ' + neg);
  ok(count(s, 'rp-neg') === 0 || /d="M[^"]*L/.test(s), 'negative cells are hatched, not colour alone');
}
{
  const s = F.area([T(1, 'x'), T(-3)], [T(2, 'x'), T(1)]); check(s, 'area (x-3)(2x+1)');
  ok(aria(s) === 'Талбайн загвар: (x − 3) × (2x + 1), 4 нүд', 'area aria: ' + aria(s));
  for (const t of ['2x²', 'x', '−6x', '−3']) ok(s.includes('>' + t + '<'), 'area cell ' + t);
  const p = F.area([T(1, 'x'), T(3)], [T(1, 'x'), T(2)]);
  for (const t of ['x²', '2x', '3x', '6']) ok(p.includes('>' + t + '<'), 'area cell ' + t);
  ok(count(p, 'rp-neg') === 0, 'no negative cells in (x+3)(x+2)');
  const q = F.area([T(1, 'x'), T(-2)], [T(1, 'x'), T(-3)]);
  ok(count(q, 'rp-neg') === 2 && q.includes('>6<') && q.includes('>−3x<') && q.includes('>−2x<'), 'area (x-2)(x-3): two negative cells, positive 6');
  ok(F.area([T(1, 'x')], [T(1, 'y')]).includes('>xy<'), 'area mixed variables give xy');
  ok(F.area([T(12345, 'x')], [T(1)]).includes('12' + NB + '345x'), 'area large coefficient uses a space');
}

// ---- hostile and odd inputs: never throw, never inject ----
const HOSTILE = ['"><script>alert(1)</script>', '<img src=x onerror=alert(1)>', '\' onload=\'x', '&amp;&lt;', 'a'.repeat(5000), '\u0000\n', '`${1}`', '</svg><svg onload=alert(1)>'];
const ODD = [0, -1, -1e9, 1e9, 1e308, NaN, Infinity, -Infinity, '7', 'abc', '', null, undefined, {}, [], [1, 2], true, () => 1, Symbol.iterator];
const call = (name, fn) => { try { return fn(); } catch (e) { ok(false, name + ' threw ' + e.message); return null; } };
for (const a of ODD) for (const b of ODD.slice(0, 12)) {
  const tag = '(' + String(typeof a === 'symbol' ? 'sym' : a) + ',' + String(typeof b === 'symbol' ? 'sym' : b) + ')';
  for (const [n, fn] of [['blocks', () => F.blocks(a, b, a, b, { hl: a, ring: true })], ['tor', () => F.tor(a, b, { split: b, labels: a })], ['grid100', () => F.grid100(a, { n2: b })],
    ['line01', () => F.line01([{ v: a, l: b }, a, null, { v: b }], { ticks: a })], ['fracBar', () => F.fracBar(a, b, a)], ['barModel', () => F.barModel([a, b], a, { unknown: b })], ['area', () => F.area([{ c: a, v: b }], [{ c: b, v: a }])]]) {
    const s = call(n + tag, fn); if (s) check(s, n + tag);
  }
}
for (const [n, fn] of [['blocks', () => F.blocks(), 0], ['tor', () => F.tor(), 0], ['grid100', () => F.grid100(), 0], ['line01', () => F.line01(), 0], ['fracBar', () => F.fracBar(), 0], ['barModel', () => F.barModel(), 0], ['area', () => F.area(), 0],
  ['line01 non-array', () => F.line01('x'), 0], ['barModel opts null', () => F.barModel([1], 1, null), 0], ['area null terms', () => F.area([null, 3], [undefined]), 0]]) { const s = call(n + ' no arguments', fn); if (s) check(s, n + ' no arguments'); }
for (const h of HOSTILE) {
  for (const [n, s] of [['line01', F.line01([{ v: 0.5, l: h }, { v: 0.2, label: h }])], ['tor', F.tor(2, 3, { labels: { row: h, col: h } })], ['barModel', F.barModel([{ v: 1, l: h }, h], h)],
    ['area', F.area([{ c: 1, v: h }], [{ c: h, v: h }])], ['blocks', F.blocks(1, 1, 1, 1, { hl: h })], ['fracBar', F.fracBar(h, h, h)], ['grid100', F.grid100(h, { n2: h })]]) {
    check(s, n + ' hostile'); ok(!/<script|<img|<svg[^>]*onload/i.test(s.replace(/^<svg/, '')), n + ' no injected tag');
    ok((s.match(/<svg/g) || []).length === 1, n + ' one svg');
    ok(s.length < 40000, n + ' hostile label bounded (' + s.length + ')');
  }
}
{ const s = F.line01([{ v: 0.5, l: '<b>x</b>"q"' }]); ok(s.includes('&lt;b>x&lt;/b>’q’'), 'line01 label escaped: ' + (s.match(/>&lt;[^<]*/) || [])[0]); }
{ const s = F.line01([{ v: 0.5, l: '"onmouseover="x' }]); check(s, 'attr breakout'); ok(!/aria-label="[^"]*"onmouseover/.test(s) && !/onmouseover="/.test(s), 'aria-label cannot be broken out of'); }

// ---- contrast: dark label text on every sticker fill that carries text (WCAG 2) ----
{
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const all = F.blocks(1, 1, 1, 1) + F.area([T(1, 'x'), T(-1)], [T(1, 'x')]) + F.barModel([1, 2], 3) + F.tor(1, 2, { split: 1 }) + F.grid100(1, { n2: 1 });
  const fb = n => (new RegExp('var\\(--rd-' + n + ',(#[0-9a-f]{6})\\)').exec(all) || [])[1];
  const ink = fb('line'); ok(!!ink, 'ink fallback found');
  ok(/paint-order:stroke;stroke:var\(--rd-halo,#ffffff\)/.test(F.barModel([1, 2], 3)), 'barModel labels carry a white halo in both modes (the blue part is below 4.5:1 with plain ink)');
  for (const n of ['u', 't', 'h', 'part2', 'neg']) { const f = fb(n); ok(!!f && cr(ink, f) >= 4.5, 'text contrast on --rd-' + n + ' ' + f + ' = ' + (f ? cr(ink, f).toFixed(2) : '?')); }
  for (const n of ['u', 't', 'h', 'k', 'fill', 'part2', 'neg']) ok(!!fb(n), 'fallback present for --rd-' + n);
  ok(/--rd-text,/.test(all) && /--rd-bg,/.test(all) && /--rd-line,/.test(all), 'text, background and outline tokens are used');
}

// ---- contrast with the REAL page tokens (index.html :root and its light-dark() block), light and dark (spec §4.2) ----
{
  const html = fs.readFileSync(path.join(H.JS, '..', 'index.html'), 'utf8');
  const plain = html.slice(html.indexOf(':root{color-scheme'), html.indexOf('@supports (color:light-dark'));
  const sup = html.slice(html.indexOf('@supports (color:light-dark'), html.indexOf(':root[data-theme=light]'));
  const L = {}, D = {};
  for (const m of plain.matchAll(/--([\w-]+):(#[0-9a-f]{6})\b/gi)) L[m[1]] = D[m[1]] = m[2].toLowerCase();
  for (const m of plain.matchAll(/--([\w-]+):var\(--([\w-]+)\)/g)) { L[m[1]] = '@' + m[2]; D[m[1]] = '@' + m[2]; }
  for (const m of sup.matchAll(/--([\w-]+):light-dark\((#[0-9a-f]{6}),(#[0-9a-f]{6})\)/gi)) { L[m[1]] = m[2].toLowerCase(); D[m[1]] = m[3].toLowerCase(); }
  const res = (M, n, k = 0) => { const v = M[n]; return v && v[0] === '@' && k < 5 ? res(M, v.slice(1), k + 1) : v; };
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const PAIRS = [ // [foreground, background, minimum, what]
    ...['u', 't', 'h', 'part2', 'neg', 'k2', 'bg'].map(b => ['rd-line', 'rd-' + b, 4.5, 'label on --rd-' + b]),
    ...['u', 't', 'h', 'k', 'k3', 'fill', 'part2', 'neg', 'bg'].map(b => ['rd-line', 'rd-' + b, 3, 'outline against --rd-' + b]),
    ['rd-line', 'rd-halo', 4.5, 'label inside its white halo (blue part)'], ['rd-grid', 'rd-bg', 3, 'grid lines on an empty cell'],
    ['rd-text', 'paper', 4.5, 'caption on the card'], ['rd-text', 'paper2', 4.5, 'caption on the inset mat']];
  for (const [mode, M] of [['light', L], ['dark', D]]) for (const [a, b, min, what] of PAIRS) {
    const x = res(M, a), y = res(M, b);
    ok(!!x && !!y, `${mode}: tokens --${a}/--${b} resolve (${x}/${y})`);
    if (x && y) ok(cr(x, y) >= min, `${mode}: ${what} --${a} ${x} on --${b} ${y} = ${cr(x, y).toFixed(2)}:1, needs ${min}`);
  }
  // every fallback in the helpers equals the page's light value, so a page without tokens looks the same
  const all = F.blocks(1, 1, 1, 1) + F.area([T(1, 'x'), T(-1)], [T(1, 'x')]) + F.barModel([1, 2], 3, { unknown: 1 }) + F.tor(1, 2, { split: 1 }) + F.grid100(1, { n2: 1 }) + F.fracBar(1, 4) + F.line01([{ v: 0.5, l: 'a' }]);
  for (const m of all.matchAll(/var\(--(rd-[\w-]+),(#[0-9a-f]{6})\)/g)) ok(res(L, m[1]) === m[2], `fallback for --${m[1]} (${m[2]}) equals the page token (${res(L, m[1])})`);
  // the «?» cell of a bar model is on --rd-bg, so its frame and label use --rd-line (was --rd-text: 1:1 in dark mode)
  const q = F.barModel([3, 4], 7, { unknown: 1 });
  ok(/<text[^>]*fill="var\(--rd-line,[^"]*"[^>]*>\?<\/text>/.test(q), 'barModel «?» label uses --rd-line');
  ok(/stroke="var\(--rd-line,[^"]*" stroke-width="1.4" stroke-dasharray="5 4"/.test(q), 'barModel «?» dashed frame uses --rd-line');
}

// ---- older helpers unchanged (hashes of the output before phase 3) ----
{
  const h = (n, a) => crypto.createHash('sha256').update(F[n](...a)).digest('hex').slice(0, 16);
  const want = [['numline', [0, 1, 0.1, 0.5, [{ v: 0.3, l: 'A' }]], '78ad28849d8eed8b'], ['numline', [-5, 5, 1, 1, [{ v: -2, l: 'B' }, { v: 3, l: 'C' }]], 'd6c281e46c7bfede'], ['numline', [0, 100, 10, 20], '53db3d525a40eefb'],
    ['numline', [0, 1, 0.25, 0.25, []], 'e8c5906479680d47'], ['fracShape', [3, 4], '3f4412d3d958cd33'], ['fracShape', [1, 2, 'circle'], 'f361c2f672cb883d'], ['fracShape', [5, 8, 'bar'], 'b5da605a3905e415'],
    ['fracShape', [0, 3, 'circle'], '11fc29c54f22ed75'], ['fracShape', [1, 1, 'circle'], '77eb10a9ecd28403']];
  for (const [n, a, hx] of want) ok(h(n, a) === hx, `${n}(${JSON.stringify(a)}) output unchanged`);
}

console.log(`repr: ${total - bad}/${total} checks passed`);
process.exit(bad ? 1 : 0);
