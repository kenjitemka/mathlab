// Semantic content tests (Step 6). Each check recomputes the answer of a rewritten generator from the visible question
// (or its figure) with independent arithmetic and compares it with the stored key. They guard the maths of the problems
// the teachers' review found wrong or weak; the generic rules live in content.lint.test.js.
// node test/content.semantic.test.js [--seeds=N]
'use strict';
require('./harness.js');
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', 'js');
for (const f of ['core.js', 'g-primary.js', 'g-suuri.js', 'g-ahlah.js', 'engine.js']) vm.runInThisContext(fs.readFileSync(path.join(JS, f), 'utf8'), { filename: f });
const MP = globalThis.MP;
const SEEDS = +((process.argv.find(a => a.startsWith('--seeds=')) || '').split('=')[1]) || 120;

let fails = 0, checks = 0; const shown = {};
const bad = (tag, msg) => { fails++; shown[tag] = (shown[tag] || 0) + 1; if (shown[tag] <= 3) console.log('FAIL ' + tag + ': ' + msg); };
const gen = (id, lv, i) => MP.byId[id].g(new MP.R(MP.hash(id + '|' + lv + '|' + i)), lv);
// Text with exponents as ^n, minus as '-', fractions as (n)/(d), roots as sqrt(n); numbers only, for evaluation.
const calc = h => String(h).replace(/<span class="rt">√<span>(\d+)<\/span><\/span>/g, 'Math.sqrt($1)')
  .replace(/<span class="fr"><span>((?:(?!<\/span><span>).)*)<\/span><span>(\d+)<\/span><\/span>/g, '(($1)/($2))')
  .replace(/<sup>([^<]*)<\/sup>/g, '^$1').replace(/<[^>]*>/g, '').replace(/−/g, '-').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const txt = h => calc(h).replace(/Math\.sqrt/g, 'sqrt');
const fv = (p, k) => p.fs[k].a;

// 1. Vieta: D > 0 and the key is the sum, the product or the sum of squares of the real roots.
for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < SEEDS; i++) {
  const p = gen('g11_vieta', lv, i), t = txt(p.q).replace(/\s/g, '');
  const m = t.match(/^(-?\d*)x\^2(?:([+-]\d*)x)?([+-]\d+)?=0/); checks++;
  if (!m) { bad('vieta-parse', t); continue; }
  const num = s => (s === '' || s === '+' ? 1 : s === '-' ? -1 : +s), a = num(m[1]), b = m[2] ? num(m[2]) : 0, c = m[3] ? +m[3] : 0;
  if (b * b - 4 * a * c <= 0) bad('vieta-D', t);
  const sum = -b / a, prod = c / a;
  const want = /x₁²\+x₂²/.test(t) ? sum * sum - 2 * prod : /нийлбэр/.test(t) ? sum : prod;
  if (Math.abs(+p.ans - want) > 1e-9 && !(p.type === 'frac')) bad('vieta-key', t + ' key ' + p.ans + ' want ' + want);
}

// 2. Standard form (g9_sci L2): (A x 10^m)(B x 10^n) = A' x 10^n'; check against exact decimal arithmetic.
for (let i = 0; i < SEEDS; i++) {
  const p = gen('g9_sci', 2, i), m = txt(p.q).replace(/\s/g, '').match(/\(([\d.]+)×10\^(-?\d+)\)×\(([\d.]+)×10\^(-?\d+)\)/); checks++;
  if (!m) { bad('sci-parse', txt(p.q)); continue; }
  let mant = +m[1] * +m[3], e = +m[2] + +m[4]; while (mant >= 10) { mant /= 10; e++; } while (mant < 1) { mant *= 10; e--; }
  if (Math.abs(fv(p, 0) - mant) > 0.0051 || fv(p, 1) !== e) bad('sci-key', txt(p.q) + ' key ' + fv(p, 0) + ',' + fv(p, 1) + ' want ' + mant + ',' + e);
}
// g9_sci L1/L3: the key must reproduce the number written in the question (or answer the reverse conversion).
for (const lv of [1, 3]) for (let i = 0; i < SEEDS; i++) {
  const p = gen('g9_sci', lv, i), t = txt(p.q); checks++;
  const m = t.match(/^([\d.]+) тоог стандарт/);
  if (m) { if (Math.abs(fv(p, 0) * Math.pow(10, fv(p, 1)) - +m[1]) > 1e-9 * +m[1] || fv(p, 0) < 1 || fv(p, 0) >= 10) bad('sci-L' + lv, t + ' key ' + fv(p, 0) + ',' + fv(p, 1)); }
  else if (!/10\^/.test(t) && !/×/.test(t)) bad('sci-shape-L' + lv, t);
}

// 3. Determinant (g10_det L2): the key makes the determinant of the printed matrix zero.
for (let i = 0; i < SEEDS; i++) {
  const p = gen('g10_det', 2, i), cells = String(p.q).match(/<span class="mat">(.*?)<\/span><\/span>/); checks++;
  const nums = cells ? cells[1].replace(/<i class="gap"><\/i>/g, ' ').replace(/<\/span><span>/g, ' ').replace(/<[^>]*>/g, '').replace(/−/g, '-').trim().split(/\s+/) : [];
  if (nums.length !== 4) { bad('det-parse', p.q); continue; }
  const v = nums.map(s => (s === 'k' ? NaN : s === '-k' ? NaN : /k$/.test(s) ? NaN : +s)); // exactly one entry holds k
  const k = +p.ans, val = s => (/k/.test(s) ? (s === 'k' ? k : s === '-k' ? -k : +s.replace('k', '') * k) : +s);
  const det = val(nums[0]) * val(nums[3]) - val(nums[1]) * val(nums[2]);
  if (det !== 0) bad('det-zero', nums.join(' ') + ' k=' + k + ' det=' + det);
  void v;
}

// 4. |ax + b| = c (g12_mod): both stored roots satisfy the equation, are distinct, and no other integer in range does.
for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < SEEDS; i++) {
  const p = gen('g12_mod', lv, i), t = txt(p.q).replace(/\s/g, ''), m = t.match(/\|(-?\d*)x([+-]\d+)?\|=(\d+)/); checks++;
  if (!m) { if (lv === 1) bad('mod-parse', t); continue; }
  const a = m[1] === '' ? 1 : m[1] === '-' ? -1 : +m[1], b = m[2] ? +m[2] : 0, c = +m[3];
  const roots = []; for (let x = -200; x <= 200; x++) if (Math.abs(a * x + b) === c) roots.push(x);
  const got = p.fs.map(f => f.a).sort((u, w) => u - w);
  if (got.length === 2 && (got[0] === got[1] || got.some(x => Math.abs(a * x + b) !== c))) bad('mod-root', t + ' got ' + got);
  if (roots.length >= 2 && JSON.stringify(roots.slice(0, 2)) !== JSON.stringify(got)) bad('mod-set', t + ' roots ' + roots + ' got ' + got);
}

// 5. Cylinder/prism with a right-triangle base (g8_cyl L3): integer hypotenuse and the surface area.
for (let i = 0; i < SEEDS; i++) {
  const p = gen('g8_cyl', 3, i), t = txt(p.q), m = t.match(/катетууд (\d+) см ба (\d+) см, өндөр (\d+) см/); checks++;
  if (!m) { continue; }
  const a = +m[1], b = +m[2], h = +m[3], c = Math.hypot(a, b);
  if (!Number.isInteger(c)) bad('cyl-hyp', t); else if (+p.ans !== a * b + (a + b + c) * h) bad('cyl-key', t + ' key ' + p.ans);
}

// 6. Proportion (g5_prop L1): solve x from the cross product of the printed ratio.
for (let i = 0; i < SEEDS; i++) {
  const p = gen('g5_prop', 1, i), t = txt(p.q).replace(/\s/g, ''), m = t.match(/:(.*)$/); checks++;
  const parts = t.replace(/^.*?ол:/, '').split(/[:=]/); if (parts.length !== 4) { bad('prop-parse', t); continue; }
  const xi = parts.indexOf('x'); const o = parts.map(Number);
  const want = xi === 0 ? o[1] * o[2] / o[3] : xi === 1 ? o[0] * o[3] / o[2] : xi === 2 ? o[0] * o[3] / o[1] : o[1] * o[2] / o[0];
  if (Math.abs(+p.ans - want) > 1e-9) bad('prop-key', t + ' key ' + p.ans + ' want ' + want); void m;
}

// 7. Mixed numbers (g4_mixed_add): same denominator, the key equals the exact sum or difference.
for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < SEEDS; i++) {
  const p = gen('g4_mixed_add', lv, i); checks++;
  const ops = [...String(p.q).matchAll(/(\d*)<span class="fr"><span>(\d+)<\/span><span>(\d+)<\/span><\/span>/g)].map(x => [(+x[1] || 0) * +x[3] + +x[2], +x[3]]);
  const sign = /−/.test(String(p.q).replace(/<[^>]*>/g, '')) ? -1 : 1;
  if (ops.length !== 2) { bad('mixed-parse', p.q); continue; }
  const [n1, d1] = ops[0], [n2, d2] = ops[1];
  if (d1 !== d2) bad('mixed-den', p.q);
  const n = n1 * d2 + sign * n2 * d1, d = d1 * d2, key = p.ans; // key = [num, den]
  if (n * key[1] !== key[0] * d) bad('mixed-key', p.q + ' key ' + key);
  if (n <= 0) bad('mixed-neg', p.q);
}

// 8. Biquadratic (g10_biquad): count the real roots by brute force over the t = x^2 roots.
for (let lv = 1; lv <= 2; lv++) for (let i = 0; i < SEEDS; i++) {
  const p = gen('g10_biquad', lv, i), t = txt(p.q).replace(/\s/g, ''), m = t.match(/^x\^4(?:([+-]\d*)x\^2)?([+-]\d+)=0/); checks++;
  if (!m) { bad('biquad-parse', t); continue; }
  const num = s => (s === '+' ? 1 : s === '-' ? -1 : +s), b = m[1] ? num(m[1]) : 0, c = +m[2];
  // real roots of t^2 + b t + c = 0 with t = x^2 >= 0, counted from the discriminant (not by scanning integers)
  const D = b * b - 4 * c, ts = D < 0 ? [] : D === 0 ? [-b / 2] : [(-b - Math.sqrt(D)) / 2, (-b + Math.sqrt(D)) / 2];
  const xs = []; for (const t0 of ts) { if (t0 > 1e-12) xs.push(Math.sqrt(t0), -Math.sqrt(t0)); else if (Math.abs(t0) <= 1e-12) xs.push(0); }
  const cnt = xs.length, best = xs.length ? Math.max(...xs) : -Infinity;
  const want = /хэдэнбодит/.test(t) ? cnt : best;
  if (+p.ans !== want) bad('biquad-key', t + ' key ' + p.ans + ' want ' + want);
}

// 9. Trigonometric equations (g11_trigeq): every stored solution satisfies the equation and no integer degree is missed.
for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < SEEDS; i++) {
  const p = gen('g11_trigeq', lv, i), t = calc(p.q), m = t.match(/(sin|cos|tg) x=(.+?) тэгшитгэлийн \[0°; 360°\)/); checks++;
  if (!m) continue;
  const rhs = Function('return ' + m[2])(), f = { sin: Math.sin, cos: Math.cos, tg: Math.tan }[m[1]], rad = d => d * Math.PI / 180;
  const want = []; for (let d = 0; d < 360; d++) { if (m[1] === 'tg' && (d === 90 || d === 270)) continue; if (Math.abs(f(rad(d)) - rhs) < 1e-9) want.push(d); }
  const got = p.fs.map(x => x.a).sort((u, w) => u - w);
  if (JSON.stringify(want) !== JSON.stringify(got)) bad('trig-set', t + ' want ' + want + ' got ' + got);
}

// 10. Normal probability (g12_normal L3): independent Phi from the erf Taylor series, tolerance of the problem.
const erf = x => { let s = 0, term = x; for (let n = 0; n < 80; n++) { s += term / (2 * n + 1); term *= -x * x / (n + 1); } return 2 / Math.sqrt(Math.PI) * s; };
const Phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
for (let i = 0; i < SEEDS; i++) {
  const p = gen('g12_normal', 3, i), t = txt(p.q).replace(/\s/g, ''), m = t.match(/N\((-?[\d.]+);(\d+)²\)\.P\((-?[\d.]+)<X<(-?[\d.]+)\)/); checks++;
  if (!m) { bad('normal-parse', t); continue; }
  const mu = +m[1], sd = +m[2], lo = +m[3], hi = +m[4], want = Phi((hi - mu) / sd) - Phi((lo - mu) / sd);
  if (Math.abs(+p.ans - want) > 0.0011) bad('normal-key', t + ' key ' + p.ans + ' want ' + want.toFixed(5));
  if (p.tol !== undefined && p.tol < 0.001) bad('normal-tol', 'tol ' + p.tol);
}

// 11. Line through two marked points (g7_lin L2): the points lie on the drawn line and on y = mx + c of the key.
for (let i = 0; i < SEEDS; i++) {
  const p = gen('g7_lin', 2, i), svg = String(p.fig); checks++;
  const ln = svg.match(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)" class="ln acc w"\/>/);
  const pts = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="5" class="hot"\/>/g)].map(x => [+x[1], +x[2]]);
  if (!ln || pts.length < 2) { bad('lin-fig', 'no line/points'); continue; }
  const [x1, y1, x2, y2] = ln.slice(1).map(Number), m = fv(p, 0), c = fv(p, 1), sx = 256 / 12, sy = 256 / 16;
  for (const [cx, cy] of pts) {
    const X = (cx - 150) / sx, Y = (150 - cy) / sy;
    if (Math.abs(X - Math.round(X)) > 1e-6 || Math.abs(Y - Math.round(Y)) > 1e-6) bad('lin-lattice', X + ',' + Y);
    if (Math.abs(Y - (m * X + c)) > 1e-6) bad('lin-key', 'point ' + X + ',' + Y + ' vs y=' + m + 'x+' + c);
    if (Math.abs((x2 - x1) * (cy - y1) - (y2 - y1) * (cx - x1)) > 1e-6) bad('lin-drawn', 'point off drawn line');
  }
  const px = [(x1 - 150) / sx, (150 - y1) / sy, (x2 - 150) / sx, (150 - y2) / sy];
  if (Math.abs((px[3] - px[1]) / (px[2] - px[0]) - m) > 1e-6) bad('lin-slope', 'drawn slope ' + (px[3] - px[1]) / (px[2] - px[0]) + ' key ' + m);
}
// g7_lin L3: exactly one printed line passes through the point, and it is the keyed one.
for (let i = 0; i < SEEDS; i++) {
  const p = gen('g7_lin', 3, i), pt = txt(p.q).match(/\((-?\d+); (-?\d+)\) цэг/); checks++;
  if (!pt) continue;
  const X = +pt[1], Y = +pt[2];
  const hit = p.opts.map(o => { const s = txt(o.h).replace(/\s/g, '').match(/^y=(-?\d*)x([+-]\d+)?$/); if (!s) return null; const a = s[1] === '' ? 1 : s[1] === '-' ? -1 : +s[1]; return a * X + (s[2] ? +s[2] : 0) === Y; });
  if (hit.some(h => h === null)) continue;
  if (hit.filter(Boolean).length !== 1 || !p.opts[hit.indexOf(true)].ok) bad('lin-L3', txt(p.q) + ' ' + p.opts.map(o => txt(o.h)).join(' | '));
}

// 12. Rectangle / square / rhombus / parallelogram figures (g5_quad L1, L2): the keyed name is the most precise name of the drawn shape.
for (let lv = 1; lv <= 2; lv++) for (let i = 0; i < SEEDS; i++) {
  const p = gen('g5_quad', lv, i), poly = String(p.fig).match(/<polygon points="([^"]+)"/); checks++;
  if (!poly || !p.opts) continue;
  const P = poly[1].trim().split(/\s+/).map(s => s.split(',').map(Number)); if (P.length !== 4) continue;
  const side = k => Math.hypot(P[(k + 1) % 4][0] - P[k][0], P[(k + 1) % 4][1] - P[k][1]), eq = (u, w) => Math.abs(u - w) < 1e-6;
  const dot = k => { const a = [P[(k + 1) % 4][0] - P[k][0], P[(k + 1) % 4][1] - P[k][1]], b = [P[(k + 3) % 4][0] - P[k][0], P[(k + 3) % 4][1] - P[k][1]]; return a[0] * b[0] + a[1] * b[1]; };
  const allSides = eq(side(0), side(1)) && eq(side(1), side(2)) && eq(side(2), side(3)), opp = eq(side(0), side(2)) && eq(side(1), side(3));
  const right = Math.abs(dot(0)) < 1e-6 && Math.abs(dot(1)) < 1e-6;
  const par = (u, w) => Math.abs((P[(u + 1) % 4][0] - P[u][0]) * (P[(w + 1) % 4][1] - P[w][1]) - (P[(u + 1) % 4][1] - P[u][1]) * (P[(w + 1) % 4][0] - P[w][0])) < 1e-6;
  const name = !opp ? (par(0, 2) !== par(1, 3) ? 'Трапец' : '?') : allSides ? (right ? 'Квадрат' : 'Ромб') : right ? 'Тэгш өнцөгт' : 'Параллелограмм';
  const key = p.opts.find(o => o.ok).h.replace(/<[^>]*>/g, '');
  if (name === '?') bad('quad-shape', 'unrecognised polygon ' + poly[1]); else if (key !== name) bad('quad-key', 'drawn ' + name + ' key ' + key);
}

// 13. Column arithmetic (g3_add, g3_sub, g4_addsub): every simple «a ± b = c» written in the explanation is true,
// and the closing line states the true result of the question.
for (const id of ['g3_add', 'g3_sub', 'g4_addsub']) for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < SEEDS; i++) {
  const p = gen(id, lv, i), sol = [].concat(p.sol).join(' ').replace(/<[^>]*>/g, ''); checks++;
  for (const m of sol.matchAll(/(?<![\d.]|[+−×:] )(\d+) ([+−]) (\d+) = (\d+)(?![\d.]| [+−×:])/g)) {
    const v = m[2] === '+' ? +m[1] + +m[3] : +m[1] - +m[3];
    if (v !== +m[4]) bad('col-arith', id + ' L' + lv + ': ' + m[0]);
  }
  const q = txt(p.q).replace(/(\d)[\s\u00a0\u202f](?=\d{3}\b)/g, '$1').match(/(\d+) ([+−-]) (\d+)/);
  if (q && /Хариу: /.test(sol)) { const want = q[2] === '+' ? +q[1] + +q[3] : +q[1] - +q[3], got = sol.replace(/(\d)[\s\u00a0\u202f](?=\d{3}\b)/g, '$1').match(/Хариу: [^=]*= (\d+)/); if (got && +got[1] !== want) bad('col-result', id + ' ' + q[0] + ' says ' + got[1]); }
}

// 14. Equation x : a - b = c (g5_eq2 L3): the constant after the sign is at least 1 and the key solves it.
for (let i = 0; i < SEEDS; i++) {
  const p = gen('g5_eq2', 3, i), t = txt(p.q).replace(/\s/g, ''), m = t.match(/x:(\d+)([+-])(\d+)=(\d+)/); checks++;
  if (!m) continue;
  const a = +m[1], s = m[2] === '+' ? 1 : -1, b = +m[3], c = +m[4], x = +p.ans;
  if (b < 1 || x / a + s * b !== c) bad('eq2', t + ' key ' + x);
}


// 15. Angles between vectors (g10_dot L3, g11_vec3 L3): parallel and antiparallel vectors give 0 and 180, never NaN
// (cos computed as 1.0000000002). Scan many seeds and recompute the angle with an exact integer test for parallelism.
for (const [id, dim] of [['g10_dot', 2], ['g11_vec3', 3]]) for (let i = 0; i < 4000; i++) {
  const p = gen(id, 3, i), t = txt(p.q).match(/a⃗\(([^)]*)\), b⃗\(([^)]*)\)/); checks++;
  if (!t) continue;
  const a = t[1].split(';').map(Number), b = t[2].split(';').map(Number);
  if (a.length !== dim) continue;
  const dot = a.reduce((u, x, k) => u + x * b[k], 0), na = a.reduce((u, x) => u + x * x, 0), nb = b.reduce((u, x) => u + x * x, 0);
  const par = dot * dot === na * nb; // Cauchy-Schwarz equality in integers: exactly parallel
  const want = par ? (dot > 0 ? 0 : 180) : Math.round(Math.acos(dot / Math.sqrt(na * nb)) * 1800 / Math.PI) / 10;
  if (!(Math.abs(+p.ans - want) < 1e-9)) bad('angle-' + id, t[0] + ' key ' + p.ans + ' want ' + want);
}

// 16. g12_cplx L3: negative bases bracketed in the denominator, no «(1)i» / «(0)i», no rounding ties, key matches exact arithmetic.
const parseC = u => { u = u.replace(/\s/g, ''); const cut = Math.max(u.lastIndexOf('+'), u.lastIndexOf('-')), imag = t => (t === 'i' || t === '+i' ? 1 : t === '-i' ? -1 : +t.slice(0, -1));
  if (!/i$/.test(u)) return /^-?\d+$/.test(u) ? [+u, 0] : null; if (cut <= 0) return [0, imag(u)]; return [+u.slice(0, cut), imag(u.slice(cut))]; };
for (let i = 0; i < 400; i++) {
  const p = gen('g12_cplx', 3, i), m = txt(p.q).match(/^\(([^)]*)\) : \(([^)]*)\)/), sol = [].concat(p.sol).join(' ').replace(/<[^>]*>/g, ''); checks++;
  if (!m) { bad('cplx-parse', txt(p.q)); continue; }
  const z = parseC(m[1]), w = parseC(m[2]); if (!z || !w) { bad('cplx-parse', m[0]); continue; }
  const den = w[0] * w[0] + w[1] * w[1], re = z[0] * w[0] + z[1] * w[1], im = z[1] * w[0] - z[0] * w[1];
  const half = n => ((200 * n) % (2 * den) + 2 * den) % (2 * den) === den;
  if (half(re) || half(im)) bad('cplx-tie', m[0]);
  if (Math.abs(fv(p, 0) - re / den) > 0.0051 || Math.abs(fv(p, 1) - im / den) > 0.0051) bad('cplx-key', m[0] + ' key ' + fv(p, 0) + ',' + fv(p, 1));
  if (/(^|[^(\d])−\d+² \+/.test(sol) || /Хуваарь: −/.test(sol)) bad('cplx-bracket', sol.slice(0, 80));
  if (/\(1\)i|\(0\)i|\(−1\)i|\+ 0i/.test(sol.replace(/\s/g, ' '))) bad('cplx-coef', sol.slice(0, 120));
}

// 17. g9_quad L2: the factored form is «x(x + 8) = 0», never «(x + 8)(x) = 0».
for (let i = 0; i < 600; i++) { const p = gen('g9_quad', 2, i), sol = [].concat(p.sol).join(' ').replace(/<[^>]*>/g, ''); checks++; if (/\(x\)/.test(sol)) bad('quad-factor', sol.slice(0, 100)); if (/\)x /.test(sol)) bad('quad-factor-order', sol.slice(0, 100)); }

// 18. g9_trig L3: the solution shows the exact ratio, and arctg of it is the key.
for (let i = 0; i < 300; i++) {
  const p = gen('g9_trig', 3, i), t = txt(p.q).match(/катетууд (\d+) см[^)]*\) ба (\d+) см/), sol = [].concat(p.sol).join(' ').replace(/<[^>]*>/g, ''); checks++;
  if (!t) continue;
  const want = Math.round(Math.atan(+t[2] / +t[1]) * 1800 / Math.PI) / 10;
  if (Math.abs(+p.ans - want) > 1e-9) bad('trig-key', t[0] + ' key ' + p.ans + ' want ' + want);
  if (/arctg \d+\.\d/.test(sol)) bad('trig-rounded-ratio', sol);
}

// 19. g10_det L3 never writes a fraction over 1; g7_frac_div operands are in lowest terms.
const gcd = (u, w) => (w ? gcd(w, u % w) : Math.abs(u));
for (let i = 0; i < 800; i++) { const p = gen('g10_det', 3, i), all = [p.q].concat(p.sol).join(' '); checks++; if (/<span>[^<]*<\/span><span>1<\/span>/.test(all)) bad('det-over-1', all.replace(/<[^>]*>/g, ' ').slice(0, 100)); }
for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < 400; i++) {
  const p = gen('g7_frac_div', lv, i); checks++;
  for (const f of String(p.q).matchAll(/<span class="fr"><span>(\d+)<\/span><span>(\d+)<\/span><\/span>/g)) if (gcd(+f[1], +f[2]) !== 1) bad('fracdiv-unreduced', txt(p.q));
}

// 20. g9_sci L2 never lands on a rounding tie (x.xx5 exactly), so half-up and half-even agree.
for (let i = 0; i < 1500; i++) {
  const p = gen('g9_sci', 2, i), m = txt(p.q).replace(/\s/g, '').match(/\(([\d.]+)×10\^(-?\d+)\)×\(([\d.]+)×10\^(-?\d+)\)/); checks++;
  if (!m) continue;
  const prod = Math.round(+m[1] * 100) * Math.round(+m[3] * 10); // in units of 1e-3
  if (prod % 10 === 5 || prod % 100 === 50) bad('sci-tie', txt(p.q));
}

// 21. g12_normal accepts a student's rounded answer: key 0.683 must accept 0.68 (tolerance 0.0035), and still reject 0.66.
for (let i = 0; i < 200; i++) {
  const p = gen('g12_normal', 3, i); checks++;
  if (!(p.tol >= 0.0035)) { bad('normal-tol', 'tol ' + p.tol); continue; }
  if (!MP.check(p, String(+p.ans + 0.0034)).ok) bad('normal-accepts', 'key ' + p.ans);
  if (MP.check(p, String(+p.ans + 0.02)).ok) bad('normal-rejects', 'key ' + p.ans);
}


// 22. g5_trad: the 12-year animal cycle (2020 = Хулгана) against known years.
{
  const CYCLE = ['Хулгана', 'Үхэр', 'Бар', 'Туулай', 'Луу', 'Могой', 'Морь', 'Хонь', 'Мич', 'Тахиа', 'Нохой', 'Гахай'];
  const src = fs.readFileSync(path.join(JS, 'g-primary.js'), 'utf8'), m = src.match(/const ANIMALS = \[([^\]]*)\]/); checks++;
  const list = m ? m[1].split(',').map(x => x.trim().replace(/'/g, '')) : [];
  if (JSON.stringify(list) !== JSON.stringify(CYCLE)) bad('animals', 'list ' + list.join(','));
  const animalOf = y => CYCLE[((y - 2020) % 12 + 12) % 12];
  for (const [y, a] of [[2008, 'Хулгана'], [2020, 'Хулгана'], [2024, 'Луу'], [2016, 'Мич'], [2004, 'Мич'], [2025, 'Могой'], [2019, 'Гахай']]) { checks++; if (animalOf(y) !== a) bad('animals-known', y + ' ' + a); }
  for (let i = 0; i < 300; i++) { const p = gen('g5_trad', 3, i), t = txt(p.q).match(/(\d{4}) он/); checks++; void t; if (/Бич/.test(String(p.q) + [].concat(p.sol).join(' '))) bad('animals-text', 'Бич'); }
}

// 23. Grades 3-5 never have a negative key unless the skill is about signed numbers (explicit exceptions with reasons).
{
  const NEG_OK = { g4_neg: 'negative numbers are the topic', g5_neg: 'negative numbers are the topic', g5_coord: 'coordinates and translations may be negative', g5_reflect: 'coordinates may be negative', g4_transl: 'coordinates may be negative', g5_eq: 'none expected', };
  for (const sk of MP.skills) if (/^g[345]_/.test(sk.id) && !(sk.id in NEG_OK)) for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < 150; i++) {
    const p = gen(sk.id, lv, i); checks++;
    const vals = p.type === 'fields' ? p.fs.map(f => f.a) : p.type === 'frac' ? [] : p.type === 'num' ? [p.ans] : [];
    if (vals.some(v => typeof v === 'number' && v < 0)) bad('neg-key-grade345', sk.id + ' L' + lv + ': ' + txt(p.q).slice(0, 70) + ' key ' + vals);
  }
}

// 24. «буруу бутархай» is the textbook term; «засагдах бутархай» must not appear anywhere (generators, feedback, core).
{
  checks++;
  for (const f of ['core.js', 'g-primary.js', 'g-suuri.js', 'g-ahlah.js', 'engine.js', 'app.js']) if (/засагдах/.test(fs.readFileSync(path.join(JS, f), 'utf8'))) bad('term-zasagdah', f);
}

// 25. Grade 3 text uses words, not ≥ / ≤ (g3_carroll and the rest of grade 3).
for (const sk of MP.skills) if (/^g3_/.test(sk.id)) for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < 100; i++) {
  const p = gen(sk.id, lv, i), all = [p.q].concat(p.sol || [], (p.opts || []).map(o => o.h)).join(' '); checks++;
  if (/[≥≤]/.test(all)) bad('grade3-symbol', sk.id + ' L' + lv + ' ' + txt(all).slice(0, 80));
}

// 26. SVG bounds: no coordinate of a figure lies outside its 300 x 300 viewBox (g5_quad parallelograms used to reach 303.6).
{
  const nums = f => [...String(f).matchAll(/\b(?:x|y|cx|cy|x1|y1|x2|y2)="(-?[\d.]+)"/g)].map(m => +m[1]).concat([...String(f).matchAll(/points="([^"]+)"/g)].flatMap(m => m[1].split(/[\s,]+/).map(Number)));
  for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < 1500; i++) {
    const p = gen('g5_quad', lv, i); checks++; if (!p.fig) continue;
    const out = nums(p.fig).filter(v => v < -0.5 || v > 300.5); if (out.length) bad('svg-bounds', 'g5_quad L' + lv + ' #' + i + ' ' + out.slice(0, 3));
  }
}

// 27. g4_mixed_add: a reduced fractional part is shown as a separate step «(4/8) = (1/2)».
for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < 400; i++) {
  const p = gen('g4_mixed_add', lv, i), sol = [].concat(p.sol), res = p.ans; checks++;
  const rem = res[0] % res[1]; const g = (u, w) => (w ? g(w, u % w) : u);
  const d0 = (String(p.q).match(/<span>(\d+)<\/span><\/span>/) || [])[1];
  if (!d0) continue;
  const d = +d0, r = res[0] / res[1] * d % d; // fractional part in units of 1/d
  const rn = Math.round(r); if (rn && g(rn, d) > 1 && !sol.some(x => /<span>\d+<\/span><span>\d+<\/span><\/span> = <span class="fr">/.test(String(x)) && String(x).replace(/<[^>]*>/g, '').trim().split(' = ').length === 2 && !/Хариу|Бүхэл/.test(String(x)))) bad('mixed-reduction', txt(p.q) + ' ' + sol.map(txt).join(' | ')); void rem;
}

// 28. g3_sub / g4_addsub borrowing explanation is plain words; g3_tri L3 needs no 180-degree sum and no figure; g5_neg L3 is a cold morning.
for (const id of ['g3_sub', 'g4_addsub']) for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < 300; i++) { const p = gen(id, lv, i); checks++; if (/0-ээс зээлсэн|хасах боломжгүй/.test([].concat(p.sol).join(' '))) bad('borrow-wording', id); }
for (let i = 0; i < 200; i++) {
  const p = gen('g3_tri', 3, i), all = [p.q].concat(p.sol).join(' '); checks++;
  if (/180/.test(all) || p.fig) bad('tri-L3', txt(all).slice(0, 90));
  const a = [...txt(p.q).matchAll(/(\d+)°/g)].map(m => +m[1]); if (a.length !== 3 || a.reduce((u, x) => u + x, 0) !== 180) bad('tri-L3-angles', a.join(','));
  const nm = Math.max(...a) < 90 ? 'Хурц өнцөгт' : Math.max(...a) === 90 ? 'Тэгш өнцөгт' : 'Мохоо өнцөгт'; if (p.opts.find(o => o.ok).h !== nm) bad('tri-L3-key', a.join(','));
}
for (let i = 0; i < 300; i++) { const p = gen('g5_neg', 3, i), t = [...txt(p.q).matchAll(/(-?\d+)°C/g)].map(m => +m[1]); checks++; if (t.some(v => v > 2) || /Өвлийн/.test(p.q) === false) bad('neg-winter', txt(p.q).slice(0, 90)); }
for (let i = 0; i < 300; i++) { const p = gen('g4_pattern', 3, i); checks++; if (+p.ans <= 0) bad('pattern-positive', txt(p.q) + ' key ' + p.ans); }

console.log(`content semantic: ${checks} checks, ${fails} failure(s)`);
process.exit(fails ? 1 : 0);
