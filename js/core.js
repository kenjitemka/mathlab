/* Математикийн шат — цөм: санамсаргүй тоо, томьёоны бичлэг, зураг, бодлогын төрөл, хариу шалгалт */
(function () {
'use strict';
const MP = globalThis.MP = globalThis.MP || {};
MP.skills = []; MP.byId = Object.create(null);
MP.STR = { N: 'Тоо тоолол', A: 'Алгебр', G: 'Геометр', M: 'Хэмжигдэхүүн', S: 'Магадлал, статистик' };
MP.DSTR = { N: 'Тоо тоолол', A: 'Алгебр', G: 'Геометр, хэмжигдэхүүн', S: 'Статистик, магадлал' };
MP.DKEYS = ['N', 'A', 'G', 'S'];
MP.dOf = s => (s === 'M' ? 'G' : s);
MP.GRADES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
MP.LV = ['', 'Хялбар', 'Дунд', 'Хүнд'];
// алдааны ангилал
MP.K = { con: 'Ойлголтын алдаа', ord: 'Үйлдлийн дарааллын алдаа', cal: 'Тооцооллын алдаа', not: 'Тэмдэглэгээ, бичлэгийн алдаа', read: 'Бодлогыг уншиж ойлгохтой холбоотой', att: 'Анхаарал алдсан (санамсаргүй)', pre: 'Өмнөх суурь чадвар дутуу', pro: 'Алхам, журмын алдаа', unk: 'Тодорхойгүй' };
MP.PER = 250; // нэг сэдэв, нэг түвшинд ногдох бодлогын тоо (3 түвшин)

/* ---------- санамсаргүй тоо ---------- */
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
MP.hash = hash;
class R {
  constructor(seed) { this.f = mulberry(seed); }
  n(a, b) { return a + Math.floor(this.f() * (b - a + 1)); }
  nz(a, b) { let x; do { x = this.n(a, b); } while (x === 0); return x; }
  p(a) { return a[Math.floor(this.f() * a.length)]; }
  sh(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  k(c, a, b) { const s = new Set(); while (s.size < c) s.add(this.n(a, b)); return [...s]; }
  ch(p) { return this.f() < (p === undefined ? 0.5 : p); }
  s() { return this.f() < 0.5 ? -1 : 1; }
}
MP.R = R;

/* ---------- математик ---------- */
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
const fact = n => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
const C = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); };
const Pm = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r *= (n - i); return r; };
const isPrime = n => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
const factors = n => { const f = []; let d = 2; while (n > 1) { while (n % d === 0) { f.push(d); n /= d; } d++; } return f; };
const round = (x, dp) => { const m = Math.pow(10, dp); return Math.round((x + Math.sign(x) * 1e-11) * m) / m; };
MP.m = { gcd, lcm, fact, C, Pm, isPrime, factors, round };

/* ---------- бичлэг ---------- */
const NB = ' ';
function fmt(x, dp) {
  if (typeof x === 'string') return x;
  if (!isFinite(x)) return String(x);
  let v = dp === undefined ? x : round(x, dp);
  if (Math.abs(v) < 1e-12) v = 0;
  let s = String(+v.toFixed(10)); if (/e/.test(s)) s = v.toFixed(10).replace(/\.?0+$/, ''); // 7.59e-7 must never reach the screen
  if (dp !== undefined && dp > 0) { s = Math.abs(v).toFixed(dp); if (v < 0) s = '-' + s; }
  const neg = s[0] === '-'; if (neg) s = s.slice(1);
  let [i, d] = s.split('.');
  if (i.length > 4) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  return (neg ? '−' : '') + i + (d ? '.' + d : '');
}
const fr = (a, b) => `<span class="fr"><span>${a}</span><span>${b}</span></span>`;
function frs(n, d) { // хураасан, тэмдэгтэй бутархай
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1; n /= g; d /= g;
  if (d === 1) return fmt(n);
  return (n < 0 ? '−' : '') + fr(Math.abs(n), d);
}
function mixed(n, d, keep) { // буруу бутархайг холимог болгож бичих (keep: хуваарийг хураахгүй)
  const g = keep ? 1 : gcd(n, d); n /= g; d /= g;
  const w = Math.floor(Math.abs(n) / d), r = Math.abs(n) % d, sg = n < 0 ? '−' : '';
  if (!r) return sg + fmt(w);
  return sg + (w ? fmt(w) : '') + fr(r, d);
}
const sq = x => `<span class="rt">√<span>${x}</span></span>`;
const v = x => `<i>${x}</i>`;
const sup = (b, e) => `${b}<sup>${e}</sup>`;
function term(c, x, p, first) {
  if (c === 0) return '';
  const neg = c < 0, a = Math.abs(c);
  const vv = p === 0 ? '' : (p === 1 ? v(x) : /* sink-ok: v() wraps a variable-name constant in <i> */ v(x) + `<sup>${p}</sup>`);
  const cf = (a === 1 && p !== 0) ? '' : fmt(a);
  return first ? (neg ? '−' : '') + cf + vv : (neg ? ' − ' : ' + ') + cf + vv;
}
function poly(cs, x) { // [a_n ... a_0]
  x = x || 'x'; let out = ''; const n = cs.length - 1;
  cs.forEach((c, i) => { const t = term(c, x, n - i, out === ''); out += t; });
  return out || '0';
}
function lin(terms) { // [[c,'x'],[c,'y'],[c,'']]
  let out = '';
  for (const [c, x] of terms) { if (c === 0) continue; out += term(c, x || '', x ? 1 : 0, out === ''); }
  return out || '0';
}
const sgn = n => (n < 0 ? '−' + fmt(-n) : fmt(n));
const coef = n => (n === 1 ? '' : n === -1 ? '−' : sgn(n)); // coefficient prefix: 1 and −1 are not written («x», «−x», never «1x»)
const par = n => (n < 0 ? '(' + sgn(n) + ')' : fmt(n));
const plusm = n => (n < 0 ? ' − ' + fmt(-n) : ' + ' + fmt(n));
// hz('Нэм: {0} + {1}.', a, b): fills numbered slots. The generators' step templates (hs) use it instead of template literals.
const hz = (s, ...v) => String(s).replace(/\{(\d)\}/g, (m, i) => String(v[+i]));
MP.f = { fmt, fr, frs, mixed, sq, v, sup, term, poly, lin, sgn, par, plusm, coef, NB, hz };

/* ---------- бодлогын төрөл ---------- */
function uniqOpts(right, wrongs) {
  const seen = new Set([strip(right)]), out = [];
  for (const w of wrongs) {
    const o = Array.isArray(w) ? { h: w[0], mis: w[1], pre: w[2], k: w[3] } : { h: w };
    const k = strip(o.h); if (o.h === undefined || o.h === null || seen.has(k) || /NaN|undefined|Infinity/.test(k)) continue;
    seen.add(k); out.push(o);
  }
  return out;
}
function strip(h) { return String(h).replace(/<[^>]+>/g, '').replace(/\s+/g, ''); }
MP.strip = strip;
const P = {
  num(q, ans, o) { if (isFinite(ans) && !Number.isInteger(ans)) ans = round(ans, 9); const r = Object.assign({ type: 'num', q, ans }, o || {}); if (r.errs) r.errs = r.errs.filter(e => e && isFinite(e[0]) && Math.abs(e[0] - ans) > 1e-9 && e[1]); return r; },
  frac(q, n, d, o) { if (d < 0) { n = -n; d = -d; } const g = (o && o.anyForm) ? 1 : (gcd(n, d) || 1); const r = Object.assign({ type: 'frac', q, ans: [n / g, d / g] }, o || {}); if (r.errs) r.errs = r.errs.filter(e => e && isFinite(e[0]) && Math.abs(e[0] - n / d) > 1e-9 && e[1]); return r; },
  fields(q, fs, o) { const r = Object.assign({ type: 'fields', q, fs }, o || {}); if (r.errs) r.errs = r.errs.filter(e => e && e[1] && e[0].every(isFinite) && !e[0].every((y, i) => Math.abs(y - fs[i].a) < 1e-9)); return r; },
  mc(rg, q, right, wrongs, o) {
    const ws = uniqOpts(String(right), wrongs).slice(0, 3);
    const opts = rg.sh([{ h: String(right), ok: true }].concat(ws.map(w => ({ h: String(w.h), ok: false, mis: w.mis, pre: w.pre, k: w.k }))));
    return Object.assign({ type: 'mc', q, opts }, o || {});
  },
  // тоон сонголт: дутуу бол ойролцоо утгаар нөхнө
  mcn(rg, q, ans, wrongs, o) {
    o = o || {}; const dp = o.dp, u = o.unit ? ' ' + o.unit : '';
    const f = x => fmt(x, dp) + u;
    const list = wrongs.map(w => (Array.isArray(w) ? [f(w[0]), w[1], w[2], w[3]] : f(w)));
    const step = Number.isInteger(ans) ? Math.max(1, Math.round(Math.abs(ans) / 10)) : Math.max(0.1, round(Math.abs(ans) / 10, 1));
    for (const k of [1, -1, 2, -2, 3, 4]) list.push(f(round(ans + k * step, dp === undefined ? 6 : dp)));
    return P.mc(rg, q, f(ans), list, o);
  }
};
MP.P = P;

/* ---------- хариу шалгах ---------- */
/* Step 7: answer normalisation (MP.normAns), per-item-type equivalence and the answer pad's model (MP.padSpec, MP.padPress).
   A FORMAT slip (the text cannot be read as the expected kind, or it is the right value in a form the skill forbids) returns
   { bad: true, fmt: true, msg }: the app shows msg, keeps the input and never calls E.answer, so no error is recorded and
   no try is used. Only a different value is { ok: false }. This block avoids template literals on purpose (sink ratchet). */
const MINUS = '−';
const nfkc = s => { try { return String(s).normalize('NFKC'); } catch (e) { return String(s); } };
const tidyNum = x => { if (x.indexOf('.') >= 0) x = x.replace(/0+$/, '').replace(/\.$/, ''); return x.charAt(0) === '.' ? '0' + x : x; };
/* One function for every spelling a child may type. Returns { s, alt, unit }:
   s     canonical text: «−» for every minus-like dash, no leading «+», no thousands separators, decimal point, no trailing
         zeros or point, fractions as n/d or "w n/d" (full-width digits, NBSP and thin spaces are folded by NFKC);
   alt   a second reading when one text is ambiguous: «216,000» is 216000 (thousands comma) or 216 (decimal comma), s is
         the decimal reading and the checker accepts either;
   unit  true when a trailing unit equal to the item's unit was removed. A leading label such as «x =» is dropped.
   dec   decimals as typed, before trailing zeros are dropped («0.190» has 3): the precision a child wrote;
   dot   «216.000»: the thousands reading of a single dotted group (the checker only uses it to name a slip). A superscript
         digit («10³») is never folded into the number: it makes the text unreadable. */
function normAns(raw, unit) {
  const rawS = raw == null ? '' : String(raw), unSup = !!unit && /[\u00b2\u00b3\u00b9\u2070\u2074-\u2079]/.test(String(unit));
  let s = nfkc(unSup ? rawS : rawS.replace(/[\u00b2\u00b3\u00b9\u2070\u2074-\u2079]/g, '\ue000')).replace(/[​-‍﻿]/g, '').replace(/[⁄∕]/g, '/').replace(/[‐-―−⁃﹘﹣－-]/g, MINUS).replace(/\s+/g, ' ').trim();
  s = s.replace(/^[A-Za-zͰ-ϿЀ-ӿ][A-Za-z0-9₀-₉′']{0,3}\s*=\s*(?=\S)/, '');
  let hadUnit = false;
  const un = unit ? nfkc(String(unit).replace(/<[^>]+>/g, '')).replace(/\s+/g, '').toLowerCase() : '';
  if (un) { const m = s.replace(/[.\s]+$/, ''); if (m.length > un.length && m.toLowerCase().endsWith(un) && /[\d\s.]$/.test(m.slice(0, m.length - un.length))) { s = m.slice(0, m.length - un.length).replace(/\s+$/, ''); hadUnit = true; } }
  s = s.replace(/^\+\s*/, '');
  let neg = false; if (s.charAt(0) === MINUS) { neg = true; s = s.slice(1).replace(/^\s+/, ''); }
  let alt = '', dec = 0, dot = '';
  if (s.indexOf('/') >= 0) s = s.replace(/\s*\/\s*/g, '/').replace(/,/g, '.');
  else if (/^[\d ,.'’]+$/.test(s)) {
    let t = s.replace(/’/g, "'");
    if (/^\d+( \d{3})+([.,]\d+)?$/.test(t)) t = t.replace(/ /g, '');
    else if (/^\d+('\d{3})+([.,]\d+)?$/.test(t)) t = t.replace(/'/g, '');
    else if (/^\d{1,3}(\.\d{3}){2,}$/.test(t)) t = t.replace(/\./g, '');
    else if (/^[1-9]\d{0,2}\.\d{3}$/.test(t)) dot = t.replace('.', '');
    else if (/^\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
    else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(t)) t = t.replace(/,/g, '');
    else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t)) t = t.replace(/\./g, '');
    else if (/^[1-9]\d{0,2},\d{3}$/.test(t)) alt = tidyNum(t.replace(',', ''));
    t = t.replace(',', '.'); dec = t.indexOf('.') >= 0 ? t.length - t.indexOf('.') - 1 : 0; s = tidyNum(t);
  }
  const sg = neg && s !== '0' ? MINUS : '';
  return { s: sg + s, alt: alt ? sg + alt : '', unit: hadUnit, dec, dot: dot ? sg + dot : '' };
}
MP.normAns = normAns;
// One canonical text -> { v, dec } (number; dec = digits after the point) | { n, d, frac, mixed } | null.
function readCanon(c) {
  const t = c.replace(/−/g, '-'); let m;
  if ((m = /^(-?)(\d+) (\d+)\/(\d+)$/.exec(t))) { const w = +m[2], n = +m[3], d = +m[4]; if (!d) return null; return { n: (m[1] ? -1 : 1) * (w * d + n), d, frac: true, mixed: true, pn: n, pd: d }; }
  if ((m = /^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(t))) { const n = +m[1], d = +m[2]; if (!d) return null; if (Number.isInteger(n) && Number.isInteger(d)) return { n, d, frac: true }; return { v: n / d, dec: 9 }; }
  if ((m = /^-?\d+(?:\.(\d+))?$/.exec(t))) return { v: +t, dec: m[1] ? m[1].length : 0 };
  return null;
}
// Every reading of a typed answer (usually one; two for «216,000»): [] when it cannot be read as a number or fraction.
function readAns(raw, unit) { const n = normAns(raw, unit), out = []; for (const c of [n.s, n.alt]) { if (!c) continue; const r = readCanon(c); if (r) { r.dt = r.v !== undefined && c === n.s && r.dec < 9 ? Math.max(r.dec, n.dec) : r.dec; out.push(r); } } if (n.dot && out.length) out.dot = +n.dot.replace(/\u2212/g, '-'); return out; }
function parse(s, unit) { return readAns(s, unit)[0] || null; }
const pval = p => (p ? (p.v !== undefined ? p.v : p.n / p.d) : NaN);
function tolOf(o, ans) { if (o.tol !== undefined) return o.tol; if (o.dp !== undefined) return 0.5 * Math.pow(10, -o.dp) + 1e-9; return 1e-9 * Math.max(1, Math.abs(ans)); }
const close = (a, b, t) => Math.abs(a - b) <= t;
function matchErr(errs, x, t) { if (!errs) return null; for (const e of errs) if (close(x, e[0], t)) return { mis: e[1], pre: e[2], k: e[3] }; return null; }
MP.parse = parse; MP.pval = pval;

/* Per-skill form rules. Equivalence is decided per item type and never loosens a skill whose point is the form:
     dec      the answer is a decimal: a typed fraction is a format slip (also every item with a stated precision, p.dp,
              and every number question that says «аравтын бутархайгаар»)
     frac     the answer is a common fraction: a typed decimal is a format slip
     simplest the question asks for lowest terms: an equal unreduced fraction is a format slip (everywhere else it is correct)
     mixedNudge  the answer is shown as a mixed number: an equal improper fraction is correct with a nudge
     surd     a√b with the smallest b: the same value with a larger b is a slip
     lv       the rule applies to these levels only
   Everything not listed accepts any equal value: decimals, fractions, unreduced fractions. A lowest-terms RATIO (fields,
   «хамгийн энгийн хэлбэр») is recognised from the question text. Integer-key skills (rounding to tens, place value of whole
   numbers) are not listed: there is no other form to guard. */
const FORMS = {
  g5_dec: { dec: 1, lv: [2], why: 'rounding a decimal to a stated place: the form is the skill (level 1 reads the value of a digit)' },
  g6_round: { dec: 1, why: 'rounding to a stated place' },
  g4_dec: { dec: 1, why: 'asks to write a fraction as a decimal' },
  g4_dec_add: { dec: 1, why: 'decimal arithmetic: the operands are decimals' },
  g5_dec_add: { dec: 1, why: 'decimal arithmetic: the operands are decimals' },
  g5_dec10: { dec: 1, why: 'multiplying and dividing decimals by 10, 100, 1000' },
  g6_dec_mul: { dec: 1, why: 'decimal arithmetic: the operands are decimals' },
  g6_dec_order: { dec: 1, why: 'order of operations on decimals' },
  g4_meas: { dec: 1, why: 'asks for the measure as a decimal' },
  g5_mass: { dec: 1, why: 'asks for mixed units as a decimal' },
  g7_pct_conv: { dec: 1, why: 'converting between percent, decimal and fraction: the target form is the skill' },
  g9_sci: { dec: 1, why: 'standard form A × 10ⁿ: A is a decimal rounded to a stated place' },
  g3_frac_id: { frac: 1, why: 'reading a fraction off a picture: a decimal does not show the parts' },
  g3_frac_add: { frac: 1, why: 'fraction arithmetic is the skill' },
  g4_mixed: { frac: 1, why: 'mixed number <-> improper fraction: the form (p.form) is the skill' },
  g4_mixed_add: { frac: 1, mixedNudge: 1, why: 'mixed-number arithmetic is the skill' },
  g5_frac_equiv: { frac: 1, simplest: 1, why: 'equivalent fractions and reducing: lowest terms is the skill' },
  g5_frac_add: { frac: 1, why: 'fraction arithmetic is the skill' },
  g6_frac_add: { frac: 1, simplest: 1, why: 'the question asks for the reduced form' },
  g6_frac_mul: { frac: 1, why: 'fraction arithmetic is the skill' },
  g6_dec_frac: { frac: 1, simplest: 1, lv: [1, 2], why: 'decimal -> reduced common fraction: the target form is the skill (level 3 goes the other way: fraction -> decimal, strict by its wording)' },
  g7_frac_div: { frac: 1, why: 'fraction arithmetic is the skill' },
  g11_rad: { frac: 1, lv: [1], why: 'k in kπ is read as a fraction of π' },
  g9_surd: { surd: 1, why: 'a√b with the smallest b: the form is the skill' }
};
MP.FORMS = FORMS;
const SIMPLEST_Q = /хураасан|хураа(?![а-яёөү])|хамгийн хялбар хэлбэр|хамгийн энгийн/i;
const DEC_Q = /аравтын бутархайгаар/i;
const plainOf = p => String(p.q).replace(/<[^>]+>/g, ' ');
const formOf = p => { const f = FORMS[p.id]; return f && (!f.lv || f.lv.indexOf(p.lv) >= 0) ? f : {}; };
const simplestOf = p => !p.anyForm && (p.simplest === true || !!formOf(p).simplest || SIMPLEST_Q.test(plainOf(p)));
const gradeOf = p => { const k = p && MP.byId[p.id]; return k ? k.gr : 12; };
// Hint texts. Grades 3-6 are short and warm; grades 7-12 use «бичнэ үү». A slip never says «Хариу зөв» (the value may be a copy of the question).
const place = dp => (dp === 0 ? 'бүхэл тоо хүртэл' : dp === 1 ? 'аравны нэг хүртэл' : dp === 2 ? 'зууны нэг хүртэл' : dp === 3 ? 'мянганы нэг хүртэл' : dp + ' орон хүртэл');
const placeBy = dp => (dp === 0 ? 'Бүхэл тоо хүртэл' : dp === 1 ? 'Аравны нэгээр' : dp === 2 ? 'Зууны нэгээр' : dp === 3 ? 'Мянганы нэгээр' : dp + ' оронтой болгон');
const thousands = k => String(Math.abs(k)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
function words(p) {
  const g = gradeOf(p), pri = g <= 6, plainKey = p.type === 'num' && !Number.isInteger(p.ans);
  return {
    num: pri ? 'Зөвхөн тоо бич. Жишээ нь ' + (plainKey ? '2.5' : '125') + '.' : 'Тоо бичнэ үү, жишээ нь −5 эсвэл 2.5.',
    unit: 'Нэгж таарахгүй байна. Хариуг «' + p.unit + '» нэгжээр эсвэл нэгжгүй, зөвхөн тоогоор бич' + (pri ? '.' : 'нэ үү.'),
    pct: 'Магадлалыг бутархай эсвэл аравтын бутархайгаар бичнэ үү (1/4 эсвэл 0.25).',
    frac: g <= 3 ? 'Бутархайг 3/4 хэлбэрээр бич (хүртвэр/хуваарь).' : pri ? 'Бутархайг 3/4 эсвэл 1 1/2 хэлбэрээр бич.' : 'Бутархайг 3/4 эсвэл 1 1/2 гэж бичнэ үү.',
    fields: pri ? 'Нүд бүрд тоо бич.' : 'Нүд бүрт нэг тоо бичнэ үү.',
    fieldBad: l => (pri ? l + ' нүдэнд тоо бич.' : l + ' нүдэнд тоо бичнэ үү.'),
    fieldEmpty: l => (pri ? 'Нүд бүрд тоо бич (' + l + ' хоосон байна).' : 'Нүд бүрт нэг тоо бичнэ үү (' + l + ' хоосон байна).'),
    sup: 'Зөвхөн зэргийн илтгэгчийг бич (жишээ нь 3).',
    simplest: pri ? 'Утга нь зөв. Гэхдээ бутархай бүр хураагдана. Хүртвэр, хуваарийг нэг тоогоор хуваагаад дахин бич.' : 'Утга зөв. Бутархайг хураагаад бичнэ үү.',
    copy: pri ? 'Энэ бол анхны бутархай. Хүртвэр, хуваарийг нэг тоогоор хуваа.' : 'Энэ бол бодлогын бутархай. Хураагаад бичнэ үү.',
    ratio: pri ? 'Утга нь зөв. Харьцааг хамгийн энгийн хэлбэрт хураагаад бич.' : 'Утга зөв. Харьцааг хураагаад бичнэ үү.',
    surd: pri ? 'Утга нь зөв. Язгуураас дахин гарга.' : 'Утга зөв. Язгуураас дахин гаргана уу.',
    fracOnly: pri ? 'Утга нь зөв. Энгийн бутархайгаар бич (жишээ нь 3/4).' : 'Утга зөв. Энгийн бутархайгаар бичнэ үү (жишээ нь 3/4).',
    mixed: pri ? 'Утга нь зөв. Холимог бутархай болгож бич (жишээ нь 2 3/4).' : 'Утга зөв. Холимог тоогоор бичнэ үү (жишээ нь 2 3/4).',
    improper: pri ? 'Утга нь зөв. Буруу бутархай болгож бич (жишээ нь 11/4).' : 'Утга зөв. Буруу бутархайгаар бичнэ үү (жишээ нь 11/4).',
    mixedCopy: pri ? 'Энэ бол бодлогын бутархай. Холимог бутархай болгож бич (жишээ нь 2 3/4).' : 'Энэ бол бодлогын бутархай. Холимог тоогоор бичнэ үү (жишээ нь 2 3/4).',
    part: pri ? 'Утга нь зөв. Бутархай хэсэг 1-ээс бага байх ёстой.' : 'Утга зөв. Бутархай хэсэг 1-ээс бага байх ёстой.',
    dec: pri ? (Number.isInteger(p.ans) && p.type === 'num' ? 'Утга нь зөв. Бүхэл тоогоор бич.' : 'Утга нь зөв. Аравтын бутархайгаар бич (жишээ нь 0.75).') : 'Утга зөв. Аравтын бутархайгаар бичнэ үү (жишээ нь 0.75).',
    nt: pri ? 'Бараг зөв. Бутархайгаар (жишээ нь 1/3) эсвэл дор хаяж 3 оронтой аравтын бутархайгаар (0.333) бич.' : 'Ойролцоо зөв, гэхдээ нарийвчлал хүрэхгүй. Бутархайгаар (1/3) эсвэл дор хаяж 3 оронтой аравтын бутархайгаар (0.333) бичнэ үү.',
    finer: dp => (pri ? 'Тоймлоогүй байна. ' + place(dp).charAt(0).toUpperCase() + place(dp).slice(1) + ' тоймлоод бич.' : 'Тоймлоогүй байна. ' + placeBy(dp) + ' тоймлон бичнэ үү.'),
    dp: dp => (dp === 0 ? (pri ? 'Бараг зөв. Бүхэл тоо болгож тоймлоод бич.' : 'Ойролцоо зөв. Бүхэл тоо хүртэл тоймлон бичнэ үү.') : pri ? 'Бараг зөв. Аравтын бутархайгаар бич: ' + place(dp) + ' тоймлоод таслалаас хойш ' + dp + ' цифртэй бич.' : 'Ойролцоо зөв. ' + placeBy(dp) + ' тоймлон бичнэ үү.'),
    thousands: k => (pri ? 'Мянгатыг цэгээр биш, зайгаар ялгаж бич: ' + thousands(k) + '.' : 'Мянгатыг зайгаар ялгаж бичнэ үү: ' + thousands(k) + '.'),
    nudge: pri ? 'Зөв! Хураавал ' : 'Зөв. Хураавал ',
    mixedNudge: 'Холимог бутархайгаар: '
  };
}
const V_OK = { k: 'ok' }, V_BAD = { k: 'wrong' };
const slip = msg => ({ k: 'slip', msg });
const statedPrec = o => o.dp !== undefined || (o.tol !== undefined && o.tol > 1e-5);
// Does the exact value key have an infinite decimal expansion (1/3, 5/6, 5/3)? fr = [n, d] when the key is known as a fraction.
function nonTerminating(key, fr) {
  let n, d;
  if (fr) { n = fr[0]; d = fr[1]; }
  else { d = 0; for (let k = 1; k <= 1000; k++) { const m = Math.round(key * k); if (m !== 0 && Math.abs(key * k - m) <= k * 1e-9 + 1e-12) { n = m; d = k; break; } } if (!d) return false; }
  d = d / (gcd(n, d) || 1); while (d % 2 === 0) d /= 2; while (d % 5 === 0) d /= 5; return d !== 1;
}
const trunc = (x, k) => { const m = Math.pow(10, k); return Math.sign(x) * Math.floor(Math.abs(x) * m + 1e-9) / m; };
// One typed reading r against one numeric key under the item's options o ({ dp, tol }), form rules F and hint texts W.
//   stated places (dp, no explicit tolerance): exactly the rounded key is correct; MORE places (an unrounded number) and FEWER
//   places that equal the key rounded further are slips; any other value is an error.
//   no stated precision, non-terminating key (5/6): >= 3 typed decimals within 10^-k pass (rounded or cut), 1-2 are a slip.
function scalarVerdict(r, key, o, F, fr, W) {
  const x = pval(r); if (!isFinite(x)) return V_BAD;
  const dp = o.dp, hasTol = o.tol !== undefined && o.tol > 1e-5, strict = dp !== undefined && !hasTol, kk = strict ? round(key, dp) : key, t = tolOf(o, key);
  const dpMsg = dp === undefined ? W.dec : W.dp(dp);
  if (r.frac) {
    const eq = close(x, kk, 1e-9);
    if (F.dec) return eq || close(x, kk, strict ? 0.5 * Math.pow(10, -dp) + 1e-9 : t) ? slip(dpMsg) : V_BAD;
    if (strict) return eq ? V_OK : close(x, kk, 0.5 * Math.pow(10, -dp) + 1e-9) ? slip(dpMsg) : V_BAD;
    return close(x, key, t) ? V_OK : V_BAD;
  }
  if (strict) {
    if (close(x, kk, 1e-9)) return V_OK;
    const k = r.dec;
    if (k > dp && close(x, kk, 0.5 * Math.pow(10, -dp) + 1e-9)) return slip(W.finer(dp));
    if (k < dp && close(x, round(kk, k), 1e-9)) return slip(W.dp(dp));
    return V_BAD;
  }
  if (close(x, key, t)) return V_OK;
  if (!statedPrec(o) && nonTerminating(key, fr)) {
    const k = r.dt;
    if (k >= 3 && close(x, key, Math.pow(10, -k) - 1e-12)) return V_OK;
    if (k >= 1 && k < 3 && (close(x, round(key, k), 1e-9) || close(x, trunc(key, k), 1e-9))) return slip(W.nt);
  }
  return V_BAD;
}
const pick = vs => vs.find(v => v.k === 'ok') || vs.find(v => v.k === 'slip') || V_BAD;
// All readings of one typed field; «216.000» for an integer key >= 1000 is a slip (thousands dot), never an error.
function verdictOf(rl, key, o, F, fr, W) {
  const v = pick([key].concat(o.alt || []).reduce((acc, kk) => acc.concat(rl.map(r => scalarVerdict(r, kk, o, F, fr, W))), []));
  if (v.k === 'wrong' && rl.dot !== undefined && Number.isInteger(key) && Math.abs(key) >= 1000 && close(rl.dot, key, 1e-9)) return slip(W.thousands(key));
  return v;
}
const slipRes = (msg, focus) => (focus === undefined ? { bad: true, fmt: true, msg } : { bad: true, fmt: true, msg, focus });
const lblOf = (p, i) => { const f = p.fs && p.fs[i]; const l = f && f.l ? strip(f.l).replace(/[<>&]/g, '') : ''; return l || 'Нүд ' + (i + 1); };
// The fractions printed in the question («8/24»): copying one back is not an answer.
function quoted(p) { const out = []; String(p.q).replace(/class="fr"><span>(-?\d+)<\/span><span>(\d+)<\/span>/g, (m, a, b) => { out.push([+a, +b]); return m; }); String(p.q).replace(/(\d+)\s*\/\s*(\d+)/g, (m, a, b) => { out.push([+a, +b]); return m; }); return out; }
const isCopy = (p, r) => r.frac && quoted(p).some(c => c[0] === r.n && c[1] === r.d);
const SUP = /[\u00b2\u00b3\u00b9\u2070\u2074-\u2079^\u00d7]/;
const unitMiss = raw => /^[\s−+-]*[\d.,]+\s*[^\d\s.,/−+-]/.test(String(raw == null ? '' : raw));
MP.check = function (p, inp) {
  if (p.type === 'mc') { const o = p.opts[inp]; if (!o) return { bad: true, msg: 'Нэг хариултыг сонгоно уу.' }; return o.ok ? { ok: true } : { ok: false, err: o.mis ? { mis: o.mis, pre: o.pre, k: o.k } : null }; }
  const F0 = formOf(p), W = words(p);
  if (p.type === 'num') {
    const F = DEC_Q.test(plainOf(p)) ? Object.assign({}, F0, { dec: 1 }) : F0;
    const rs = readAns(inp, p.unit);
    if (!rs.length) return slipRes(/%/.test(String(inp)) && !p.unit ? W.pct : p.unit && unitMiss(inp) ? W.unit : SUP.test(String(inp)) ? W.sup : W.num);
    const v = verdictOf(rs, p.ans, p, F, null, W);
    if (v.k === 'ok') return { ok: true };
    if (v.k === 'slip') return slipRes(v.msg);
    return { ok: false, err: matchErr(p.errs, pval(rs[0]), tolOf(p, p.ans)) };
  }
  if (p.type === 'frac') {
    const rs = readAns(inp, p.unit); if (!rs.length) return slipRes(/%/.test(String(inp)) ? W.pct : W.frac);
    const n = p.ans[0], d = p.ans[1], key = n / d, simp = simplestOf(p), asFrac = !!(p.fracOnly || F0.frac) && !Number.isInteger(key), improperKey = !Number.isInteger(key) && Math.abs(n) > d;
    const vs = rs.map(r => {
      if (!r.frac) { // decimal or integer
        const v = scalarVerdict(r, key, {}, {}, p.ans, W); if (v.k !== 'ok') return v;
        if (p.form === 'mixed' && improperKey) return slip(W.mixed);
        if (p.form === 'improper' && improperKey) return slip(W.improper);
        return asFrac ? slip(W.fracOnly) : V_OK;
      }
      if (!close(pval(r), key, 1e-9)) return V_BAD;
      if (r.mixed && r.pn >= r.pd) return slip(W.part);
      if (p.form === 'mixed' && !r.mixed && Math.abs(r.n) > r.d) return slip(isCopy(p, r) ? W.mixedCopy : W.mixed);
      if (p.form === 'improper' && r.mixed) return slip(W.improper);
      if (gcd(r.n, r.d) !== 1) return simp ? slip(isCopy(p, r) ? W.copy : W.simplest) : p.anyForm ? V_OK : { k: 'ok', nudge: W.nudge + MP.ansPlain(p) + ' болно.' };
      if (F0.mixedNudge && p.anyForm && !r.mixed && improperKey && Math.abs(r.n) > r.d) return { k: 'ok', nudge: W.mixedNudge + MP.ansPlain(p) };
      return V_OK;
    });
    const v = pick(vs);
    if (v.k === 'ok') return v.nudge ? { ok: true, nudge: v.nudge } : { ok: true };
    if (v.k === 'slip') return slipRes(v.msg);
    return { ok: false, err: matchErr(p.errs, pval(rs[0]), 1e-6) };
  }
  if (p.type === 'fields') {
    const F = DEC_Q.test(plainOf(p)) ? Object.assign({}, F0, { dec: 1 }) : F0;
    const rl = inp.map(s => readAns(s, p.unit));
    const bad0 = rl.findIndex(a => !a.length);
    if (bad0 >= 0) return slipRes(SUP.test(String(inp[bad0])) ? W.sup : String(inp[bad0] == null ? '' : inp[bad0]).trim() === '' ? W.fieldEmpty(lblOf(p, bad0)) : W.fieldBad(lblOf(p, bad0)), bad0);
    const xs = rl.map(a => pval(a[0]));
    let ord = xs.map((x, i) => i), keys = p.fs.map((f, i) => i);
    if (p.unordered) { ord = ord.sort((i, j) => xs[i] - xs[j]); keys = keys.sort((i, j) => p.fs[i].a - p.fs[j].a); }
    const vs = ord.map((i, k) => verdictOf(rl[i], p.fs[keys[k]].a, p.fs[keys[k]], F, null, W));
    if (vs.every(v => v.k === 'ok')) return { ok: true };
    if (!vs.some(v => v.k === 'wrong')) return slipRes(vs.find(v => v.k === 'slip').msg);
    // the same ratio or the same surd in a form the question forbids is a slip, not an error
    if (p.fs.length >= 2 && /хамгийн энгийн хэлбэр/i.test(plainOf(p)) && !p.unordered && p.fs.every(f => Number.isInteger(f.a))) {
      const key = p.fs.map(f => f.a), t = xs.map(Math.round);
      if (xs.every((x, i) => Math.abs(x - t[i]) < 1e-9) && t.every(x => x > 0) && key.every(x => x > 0) && t.some((x, i) => x !== key[i]) && t.every((x, i) => x * key[0] === t[0] * key[i]) && gcd(t[0], t[1]) > 1) return slipRes(W.ratio);
    }
    if (F.surd && p.fs.length === 2) { const a = p.fs[0].a, b = p.fs[1].a, ta = Math.round(xs[0]), tb = Math.round(xs[1]); if (Math.abs(xs[0] - ta) < 1e-9 && Math.abs(xs[1] - tb) < 1e-9 && ta > 0 && tb > b && ta * ta * tb === a * a * b) return slipRes(W.surd); }
    let err = null; if (p.errs) for (const e of p.errs) { if (e[0].every((y, i) => close(xs[i], y, 1e-6))) { err = { mis: e[1], pre: e[2], k: e[3] }; break; } }
    return { ok: false, err };
  }
  return { bad: true };
};

/* ---------- answer pad model (Step 7) ---------- */
/* The keys of a skill-level are decided from STATIC metadata and never from one item's key (that would leak the answer): a
   generated sample of the level (cached), the skill's grade and the form table. Every item of a skill-level therefore gets
   the same pad. Grades 3-6 offer only what the level can need («−» if a key can be negative, «.» if a key can be a decimal,
   «/» on fraction levels, «Зай» in mixed-number skills); grades 7-12 offer «−» and «.» always, «/» except where a fraction is a
   slip. */
const MIXED = ['g4_mixed', 'g4_mixed_add', 'g5_frac_add', 'g6_frac_add', 'g6_frac_mul'];
const LEVELS = Object.create(null);
function levelInfo(id, lv) {
  const k = id + ':' + lv; if (LEVELS[k]) return LEVELS[k];
  const sk = MP.byId[id], o = { frac: false, neg: false, dec: false, dp: false, decQ: false, n: 1 };
  for (let i = 0; i < 150; i++) {
    let p; try { p = sk.g(new R(hash(id + '|' + lv + '|pad|' + i)), lv); } catch (e) { continue; }
    if (!p || p.type === 'mc') continue;
    if (p.type !== 'frac' && DEC_Q.test(plainOf(p))) o.decQ = true;
    if (p.type === 'fields') { o.n = p.fs.length; for (const f of p.fs) { if (f.a < 0) o.neg = true; if (!Number.isInteger(f.a) || f.dp > 0) o.dec = true; if (f.dp !== undefined) o.dp = true; } }
    else if (p.type === 'frac') { o.frac = true; if (p.ans[0] < 0) o.neg = true; }
    else { if (p.ans < 0) o.neg = true; if (!Number.isInteger(p.ans) || p.dp > 0) o.dec = true; if (p.dp !== undefined) o.dp = true; }
  }
  return (LEVELS[k] = o);
}
MP.padSpec = function (p) {
  if (p.type === 'mc') return { n: 0, neg: false, dec: false, slash: false, space: false };
  const n = p.type === 'fields' ? p.fs.length : 1, sk = p.id && MP.byId[p.id];
  if (!sk || !p.lv) { const fr = p.type === 'frac'; return { n, neg: true, dec: !fr, slash: fr, space: fr }; } // an item outside the catalogue
  const F = formOf(p), L = levelInfo(p.id, p.lv);
  if (sk.gr <= 6) return { n, neg: L.neg, dec: L.dec, slash: L.frac, space: L.frac && MIXED.indexOf(p.id) >= 0 };
  return { n, neg: true, dec: !F.frac, slash: !F.dec && (L.frac || (!L.dp && !L.decQ)), space: L.frac };
};
// Pressing a pad key on the current text of a field: 0-9, dec, neg (toggles the sign), slash, sp, back.
MP.padPress = function (value, key) {
  const v = String(value == null ? '' : value).replace(/-/g, MINUS);
  if (key === 'back') return v.slice(0, -1);
  if (key === 'neg') return v.charAt(0) === MINUS ? v.slice(1) : MINUS + v;
  if (v.length >= 14) return v;
  const seg = v.split(/[ \/]/).pop();
  if (/^\d$/.test(key)) return v + key;
  if (key === 'dec') return seg.indexOf('.') >= 0 ? v : v + (seg === '' || seg === MINUS ? '0.' : '.');
  if (key === 'slash') return /\d$/.test(v) && v.indexOf('/') < 0 ? v + '/' : v;
  if (key === 'sp') return /\d$/.test(v) && v.indexOf(' ') < 0 && v.indexOf('/') < 0 ? v + ' ' : v;
  return v;
};
MP.ansText = function (p) {
  if (p.show) return p.show;
  if (p.type === 'mc') return p.opts.find(o => o.ok).h;
  // Padded zeros («57.400», «1000.0 г») are shown only when the question asks for a stated precision (тоймло, зууны нэгээр ...).
  const rounds = /тоймл|(?:зууны|аравны|мянганы) нэгээр/.test(strip(p.q)), shown = (x, dp) => (rounds || dp === undefined ? fmt(x, dp) : fmt(round(x, dp)));
  if (p.type === 'num') return shown(p.ans, p.dp) + (p.unit ? ' ' + p.unit : '');
  if (p.type === 'frac') return frs(p.ans[0], p.ans[1]); // always reduced, also when an unreduced form is accepted
  if (p.type === 'fields') return p.fs.map(f => (f.l ? f.l + ' = ' : '') + shown(f.a, f.dp === undefined ? p.dp : f.dp)).join('; ');
  return '';
};
MP.ansPlain = function (p) { // туршилтад: зөв хариуг бичих мөр
  if (p.type === 'num') return String(p.dp !== undefined ? round(p.ans, p.dp) : p.ans);
  if (p.type === 'frac') { const [n, d] = p.ans; if (d === 1) return String(n); if (p.form === 'mixed' && Math.abs(n) > d) return (n < 0 ? '-' : '') + Math.floor(Math.abs(n) / d) + ' ' + (Math.abs(n) % d) + '/' + d; return n + '/' + d; }
  if (p.type === 'fields') return p.fs.map(f => String(f.a));
  if (p.type === 'mc') return p.opts.findIndex(o => o.ok);
};

/* ---------- step hints: never give the answer away (redesign spec §3.6, CTO hints.js, teachers' STRICT rule) ----------
   Text is reduced to plain numbers: tags dropped, entities decoded, «−» -> «-», «12 345» -> «12345», decimal comma -> point.
   A step leaks when it contains any number of the answer (every part of a several-field answer, numerator and denominator
   and the value of a fraction, single digits too). A number the problem itself already prints is not a secret, so it only
   counts right after «=», «≈», «→» or «:» (the step would be stating the result). Answers with no number (a «<» choice)
   leak when the step shows that sign between two numbers or contains the whole answer text. */
const hNorm = h => String(h == null ? '' : h).replace(/<[^>]*>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&nbsp;|[\u00a0\u2009\u202f]/g, ' ')
  .replace(/[−–]/g, '-').replace(/(\d) (?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.');
const hNums = t => (hNorm(t).match(/\d+(?:\.\d+)?/g) || []).map(Number);
const hSame = (a, b) => Math.abs(a - b) < 1e-9;
MP.ansNums = function (p) {
  const out = []; let txt = '';
  try { txt = MP.ansText(p); } catch (e) { txt = ''; }
  // Split the normalised text once (re-normalising would read «x < -6 or x >» as a tag and drop the 6).
  hNorm(txt).split(';').forEach(part => { (part.replace(/^[^=]*=/, '').match(/\d+(?:\.\d+)?/g) || []).forEach(x => out.push(Number(x))); });
  // The stored pair too: a picture item keeps the unreduced count (3/6) while the answer line shows 1/2; both are the answer.
  if (p.type === 'frac' && Array.isArray(p.ans) && p.ans[1]) out.push(Math.abs(p.ans[0]), Math.abs(p.ans[1]), Math.abs(p.ans[0] / p.ans[1]));
  if (p.type === 'num' && isFinite(p.ans)) out.push(Math.abs(p.ans));
  if (p.type === 'fields' && Array.isArray(p.fs)) p.fs.forEach(f => { if (isFinite(f.a)) out.push(Math.abs(f.a)); });
  return out.filter((x, i) => out.findIndex(y => hSame(x, y)) === i);
};
MP.stepLeaks = function (step, p) {
  const t = hNorm(step), nums = MP.ansNums(p), seen = hNums([p.q, p.fig || ''].join(' '));
  if (!nums.length) { let a = ''; try { a = hNorm(MP.ansText(p)).replace(/\s+/g, ''); } catch (e) { a = ''; }
    if (!a) return false; if (a.length >= 2 && t.replace(/\s+/g, '').includes(a)) return true;
    return a.length === 1 && new RegExp('\\d\\s*' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\d').test(t); }
  const toks = [...t.matchAll(/\d+(?:\.\d+)?/g)];
  return toks.some(m => { const v = Number(m[0]); if (!nums.some(a => hSame(a, v))) return false;
    if (!seen.some(a => hSame(a, v))) return true;
    return /[=≈→:]\s*-?\s*$/.test(t.slice(0, m.index)); });
};
// Safe steps for one item of skill sk: [sk.tip (unless already shown)] + sk.hs + p.hs (teachers' step templates) + p.sol
// without its last line, minus every step that leaks the answer and every repeat. An hs entry may be [text, figure markup]
// (a picture redrawn with the item's own numbers). Returns [{ t, fig }].
// Compact form for the answer-part match: «<sup>» kept as «^» (so 3<sup>−1</sup> reads 3^-1, not 3-1), no spaces.
const hTight = h => hNorm(String(h == null ? '' : h).replace(/<sup>/g, '^')).replace(/\s+/g, '');
const hEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Answer parts of 2+ characters (each «;» part, text before «=» removed) the problem does not already print, as patterns
// matched at a number boundary. Used only on the item's own lines (p.hs, p.sol): MP.stepLeaks lets a number the problem
// prints through unless it follows «=», so «Нөгөө тал 90° хуваарьт» or «1/3 = 3^−1» slipped by.
function ansParts(p) {
  let a = ''; try { a = hTight(MP.ansText(p)); } catch (e) { a = ''; }
  const q = hTight([p.q, p.fig || ''].join(' '));
  return a.split(';').map(x => x.replace(/^[^=]*=/, '')).filter(x => x.length >= 2)
    .map(x => new RegExp('(^|[^\\d.,])' + hEsc(x) + '(?![\\d]|[.,]\\d)')).filter(re => !re.test(q));
}
MP.safeSteps = function (p, sk, tipShown) {
  sk = sk || {}; const tip = sk.tip, own = [].concat(p.hs || [], (p.sol || []).slice(0, -1)), src = [].concat(tipShown ? [] : [tip], sk.hs || [], own), out = [], seen = new Set();
  let parts = null;
  for (const x of src) { const t = Array.isArray(x) ? x[0] : x, fig = Array.isArray(x) ? x[1] || '' : ''; if (!t) continue;
    const k = strip(t); if (seen.has(k) || (tipShown && tip && k === strip(tip))) continue; seen.add(k);
    if (MP.stepLeaks(t, p) || (fig && MP.stepLeaks(fig, p))) continue;
    if (own.includes(x)) { parts = parts || ansParts(p); const tt = hTight(t); if (parts.some(re => re.test(tt))) continue; }
    out.push({ t, fig }); }
  return out;
};

/* ---------- зураг (SVG) ---------- */
const F = {};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, s, a, cls) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a || 'middle'}" class="${cls || 'lb'}">${s}</text>`;
const svg = (w, h, body, cls) => `<svg class="fg ${cls || ''}" viewBox="0 0 ${w} ${h}" role="img" xmlns="http://www.w3.org/2000/svg">${String(body).replace(/<i>(.*?)<\/i>/g, '<tspan class="it">$1</tspan>')}</svg>`; // SVG дотор HTML <i> хэрэглэвэл HTML задлагч SVG-ээс гардаг
F.clock = function (h, m) {
  let b = `<circle cx="100" cy="100" r="92" class="face"/>`;
  for (let i = 0; i < 60; i++) { const a = i * 6 * Math.PI / 180, r1 = i % 5 ? 84 : 78; b += `<line x1="${100 + 88 * Math.sin(a)}" y1="${100 - 88 * Math.cos(a)}" x2="${100 + r1 * Math.sin(a)}" y2="${100 - r1 * Math.cos(a)}" class="${i % 5 ? 'tk' : 'ln'}"/>`; }
  for (let i = 1; i <= 12; i++) { const a = i * 30 * Math.PI / 180; b += T(100 + 66 * Math.sin(a), 106 - 66 * Math.cos(a), i, 'middle', 'lb big'); }
  const ha = ((h % 12) + m / 60) * 30 * Math.PI / 180, ma = m * 6 * Math.PI / 180;
  b += `<line x1="100" y1="100" x2="${100 + 44 * Math.sin(ha)}" y2="${100 - 44 * Math.cos(ha)}" class="hand h"/>`;
  b += `<line x1="100" y1="100" x2="${100 + 70 * Math.sin(ma)}" y2="${100 - 70 * Math.cos(ma)}" class="hand"/><circle cx="100" cy="100" r="5" class="dot"/>`;
  return svg(200, 200, b, 'sm');
};
F.bars = function (labels, vals, step, unit) {
  const W = 380, H = 230, L = 44, B = 40, top = 14;
  const max = Math.ceil(Math.max(...vals) / step) * step || step;
  const bw = (W - L - 10) / labels.length;
  let b = '';
  for (let y = 0; y <= max; y += step) { const yy = H - B - (H - B - top) * y / max; b += `<line x1="${L}" y1="${yy}" x2="${W - 6}" y2="${yy}" class="gl"/>` + T(L - 6, yy + 4, fmt(y), 'end', 'lb sm'); }
  labels.forEach((l, i) => { const hh = (H - B - top) * vals[i] / max, x = L + i * bw + bw * 0.18; b += `<rect x="${x}" y="${H - B - hh}" width="${bw * 0.64}" height="${hh}" class="bar"/>` + T(x + bw * 0.32, H - B + 18, esc(l), 'middle', 'lb sm'); });
  b += `<line x1="${L}" y1="${H - B}" x2="${W - 6}" y2="${H - B}" class="ln"/>`;
  if (unit) b += T(L - 38, 10, esc(unit), 'start', 'lb sm');
  return svg(W, H, b);
};
F.picto = function (labels, counts, per) {
  const W = 380, rowH = 34, H = labels.length * rowH + 34;
  let b = '';
  labels.forEach((l, i) => {
    const y = 20 + i * rowH; b += T(8, y + 5, esc(l), 'start', 'lb');
    const full = Math.floor(counts[i] / per), half = counts[i] % per !== 0;
    for (let k = 0; k < full; k++) b += `<circle cx="${112 + k * 26}" cy="${y}" r="10" class="pic"/>`;
    if (half) b += `<path d="M${112 + full * 26} ${y - 10} A10 10 0 0 0 ${112 + full * 26} ${y + 10} Z" class="pic"/>`;
  });
  b += `<circle cx="18" cy="${H - 12}" r="8" class="pic"/>` + T(32, H - 7, `= ${per}`, 'start', 'lb');
  return svg(W, H, b);
};
F.numline = function (min, max, step, lstep, pts) {
  const W = 400, H = 80, L = 20, Rr = W - 20, y = 40, sx = x => L + (Rr - L) * (x - min) / (max - min);
  let b = `<line x1="${L - 8}" y1="${y}" x2="${Rr + 10}" y2="${y}" class="ln"/><path d="M${Rr + 10} ${y - 5} L${Rr + 18} ${y} L${Rr + 10} ${y + 5}Z" class="dot"/>`;
  const n = Math.round((max - min) / step);
  for (let i = 0; i <= n; i++) {
    const x = min + i * step, xx = sx(x), lab = Math.abs(((x - min) / lstep) - Math.round((x - min) / lstep)) < 1e-9;
    b += `<line x1="${xx}" y1="${y - (lab ? 8 : 5)}" x2="${xx}" y2="${y + (lab ? 8 : 5)}" class="ln"/>`;
    if (lab) b += T(xx, y + 26, fmt(round(x, 6)), 'middle', 'lb sm');
  }
  (pts || []).forEach(p => { b += `<circle cx="${sx(p.v)}" cy="${y}" r="6" class="hot"/>` + T(sx(p.v), y - 14, p.l, 'middle', 'lb big'); });
  return svg(W, H, b);
};
F.angle = function (deg, lab) {
  const W = 260, H = 170, cx = 70, cy = 140, r = 150, rot = 0;
  const a = deg * Math.PI / 180;
  const x2 = cx + r * Math.cos(a), y2 = cy - r * Math.sin(a);
  const sx = W / 2 - 60 + (deg > 100 ? 60 : 0);
  const ox = deg > 100 ? cx + 70 : cx;
  const X = (x) => x - cx + ox;
  const ar = 34, large = deg > 180 ? 1 : 0;
  let b = `<line x1="${X(cx)}" y1="${cy}" x2="${X(cx) + 170 - (deg > 100 ? 60 : 0)}" y2="${cy}" class="ln w"/><line x1="${X(cx)}" y1="${cy}" x2="${X(x2)}" y2="${y2}" class="ln w"/>`;
  if (deg === 90) b += `<path d="M${X(cx) + 22} ${cy} L${X(cx) + 22} ${cy - 22} L${X(cx)} ${cy - 22}" class="ln" fill="none"/>`;
  else b += `<path d="M${X(cx) + ar} ${cy} A${ar} ${ar} 0 ${large} 0 ${X(cx) + ar * Math.cos(a)} ${cy - ar * Math.sin(a)}" class="arc"/>`;
  if (lab) b += T(X(cx) + 52 * Math.cos(a / 2), cy - 52 * Math.sin(a / 2) + 5, lab, 'middle', 'lb big');
  void sx; void rot;
  return svg(W, H, b);
};
// олон өнцөгт: pts=[[x,y]...], o: {v:[нэрс], s:[талын шошго], a:[өнцгийн шошго], right:[индекс]}
F.poly = function (pts, o) {
  o = o || {}; const W = 320, H = 230, M = 34;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const mnx = Math.min(...xs), mxx = Math.max(...xs), mny = Math.min(...ys), mxy = Math.max(...ys);
  const k = Math.min((W - 2 * M) / ((mxx - mnx) || 1), (H - 2 * M) / ((mxy - mny) || 1));
  const ox = (W - (mxx - mnx) * k) / 2, oy = (H - (mxy - mny) * k) / 2;
  const P2 = pts.map(p => [ox + (p[0] - mnx) * k, H - (oy + (p[1] - mny) * k)]);
  const cx = P2.reduce((s, p) => s + p[0], 0) / P2.length, cy = P2.reduce((s, p) => s + p[1], 0) / P2.length;
  let b = `<polygon points="${P2.map(p => p.map(z => z.toFixed(1)).join(',')).join(' ')}" class="shape"/>`;
  const n = P2.length;
  P2.forEach((p, i) => {
    const q = P2[(i + 1) % n];
    if (o.s && o.s[i]) { const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; let dx = mx - cx, dy = my - cy; const L = Math.hypot(dx, dy) || 1; b += T(mx + dx / L * 18, my + dy / L * 18 + 5, o.s[i], 'middle', 'lb'); }
    if (o.v && o.v[i]) { let dx = p[0] - cx, dy = p[1] - cy; const L = Math.hypot(dx, dy) || 1; b += T(p[0] + dx / L * 16, p[1] + dy / L * 16 + 5, o.v[i], 'middle', 'lb big'); }
    if (o.a && o.a[i]) { let dx = cx - p[0], dy = cy - p[1]; const L = Math.hypot(dx, dy) || 1; b += T(p[0] + dx / L * 30, p[1] + dy / L * 30 + 5, o.a[i], 'middle', 'lb acc'); }
    if (o.right && o.right.includes(i)) {
      const pr = P2[(i - 1 + n) % n], nx = P2[(i + 1) % n]; const u = [(pr[0] - p[0]), (pr[1] - p[1])], w = [(nx[0] - p[0]), (nx[1] - p[1])];
      const lu = Math.hypot(...u), lw = Math.hypot(...w), s = 13;
      const a1 = [p[0] + u[0] / lu * s, p[1] + u[1] / lu * s], a2 = [a1[0] + w[0] / lw * s, a1[1] + w[1] / lw * s], a3 = [p[0] + w[0] / lw * s, p[1] + w[1] / lw * s];
      b += `<path d="M${a1[0]} ${a1[1]} L${a2[0]} ${a2[1]} L${a3[0]} ${a3[1]}" class="ln" fill="none"/>`;
    }
  });
  return svg(W, H, b);
};
F.gridShape = function (w, h, cells) {
  const s = 26, W = w * s + 4, H = h * s + 4; let b = '';
  cells.forEach(([x, y]) => { b += `<rect x="${2 + x * s}" y="${2 + y * s}" width="${s}" height="${s}" class="cell"/>`; });
  for (let i = 0; i <= w; i++) b += `<line x1="${2 + i * s}" y1="2" x2="${2 + i * s}" y2="${2 + h * s}" class="gl"/>`;
  for (let j = 0; j <= h; j++) b += `<line x1="2" y1="${2 + j * s}" x2="${2 + w * s}" y2="${2 + j * s}" class="gl"/>`;
  return svg(W, H, b, 'sm');
};
F.fracShape = function (n, d, kind) {
  let b = '';
  if (kind === 'circle') {
    for (let i = 0; i < d; i++) {
      const a0 = i / d * 2 * Math.PI - Math.PI / 2, a1 = (i + 1) / d * 2 * Math.PI - Math.PI / 2;
      b += `<path d="M80 80 L${80 + 70 * Math.cos(a0)} ${80 + 70 * Math.sin(a0)} A70 70 0 ${d === 1 ? 1 : 0} 1 ${80 + 70 * Math.cos(a1)} ${80 + 70 * Math.sin(a1)} Z" class="${i < n ? 'cell' : 'empty'}"/>`;
    }
    return svg(160, 160, b, 'sm');
  }
  const w = 300 / d;
  for (let i = 0; i < d; i++) b += `<rect x="${6 + i * w}" y="10" width="${w}" height="50" class="${i < n ? 'cell' : 'empty'}"/>`;
  return svg(312, 70, b);
};
// координатын хавтгай
F.coord = function (r, pts, polys, opt) {
  opt = opt || {}; const W = 300, H = 300, M = 22, x0 = r[0], x1 = r[1], y0 = r[2], y1 = r[3];
  const sx = x => M + (W - 2 * M) * (x - x0) / (x1 - x0), sy = y => H - M - (H - 2 * M) * (y - y0) / (y1 - y0);
  let b = '';
  for (let x = x0; x <= x1; x++) b += `<line x1="${sx(x)}" y1="${sy(y0)}" x2="${sx(x)}" y2="${sy(y1)}" class="gl"/>`;
  for (let y = y0; y <= y1; y++) b += `<line x1="${sx(x0)}" y1="${sy(y)}" x2="${sx(x1)}" y2="${sy(y)}" class="gl"/>`;
  if (y0 <= 0 && y1 >= 0) b += `<line x1="${sx(x0)}" y1="${sy(0)}" x2="${sx(x1)}" y2="${sy(0)}" class="ln"/>` + T(sx(x1) - 4, sy(0) - 6, v('x'), 'end', 'lb');
  if (x0 <= 0 && x1 >= 0) b += `<line x1="${sx(0)}" y1="${sy(y0)}" x2="${sx(0)}" y2="${sy(y1)}" class="ln"/>` + T(sx(0) + 8, sy(y1) + 12, v('y'), 'start', 'lb');
  const ls = opt.lstep || 1;
  for (let x = x0; x <= x1; x++) if (x !== 0 && x % ls === 0) b += T(sx(x), sy(Math.max(y0, Math.min(0, y1))) + 15, fmt(x), 'middle', 'lb sm');
  for (let y = y0; y <= y1; y++) if (y !== 0 && y % ls === 0) b += T(sx(Math.max(x0, Math.min(0, x1))) - 5, sy(y) + 4, fmt(y), 'end', 'lb sm');
  (polys || []).forEach(pg => { b += `<polygon points="${pg.map(p => sx(p[0]) + ',' + sy(p[1])).join(' ')}" class="shape ${pg.cls || ''}"/>`; });
  (opt.lines || []).forEach(l => { b += `<line x1="${sx(l[0])}" y1="${sy(l[1])}" x2="${sx(l[2])}" y2="${sy(l[3])}" class="ln acc w"/>`; });
  (opt.curve || []).forEach(c => { b += `<polyline points="${c.map(p => sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1)).join(' ')}" class="curve"/>`; });
  (pts || []).forEach(p => { b += `<circle cx="${sx(p[0])}" cy="${sy(p[1])}" r="5" class="hot"/>` + (p[2] ? T(sx(p[0]) + 9, sy(p[1]) - 8, p[2], 'start', 'lb big') : ''); });
  return svg(W, H, b);
};
F.cuboid = function (a, b2, c, la, lb, lc) {
  const s = Math.min(150 / Math.max(a, 1), 90 / Math.max(c, 1), 120 / Math.max(b2, 1)) * 0.9;
  const w = a * s, h = c * s, d = b2 * s * 0.5, x = 30, y = 30 + d;
  let b = `<polygon points="${x},${y} ${x + w},${y} ${x + w},${y + h} ${x},${y + h}" class="shape"/>`;
  b += `<polygon points="${x},${y} ${x + d},${y - d} ${x + w + d},${y - d} ${x + w},${y}" class="shape top"/>`;
  b += `<polygon points="${x + w},${y} ${x + w + d},${y - d} ${x + w + d},${y + h - d} ${x + w},${y + h}" class="shape side"/>`;
  b += T(x + w / 2, y + h + 20, la, 'middle', 'lb') + T(x + w + d + 8, y + h / 2 - d / 2 + 4, lc, 'start', 'lb') + T(x + w + d / 2 + 6, y + h - d / 2 + 14, lb, 'start', 'lb');
  return svg(Math.max(260, x + w + d + 70), y + h + 34, b);
};
F.pie = function (parts) {
  const tot = parts.reduce((s, p) => s + p.v, 0); let a = -Math.PI / 2, b = '';
  const cls = ['p1', 'p2', 'p3', 'p4', 'p5'];
  parts.forEach((p, i) => {
    const a1 = a + p.v / tot * 2 * Math.PI, lg = (a1 - a) > Math.PI ? 1 : 0;
    b += `<path d="M90 90 L${90 + 80 * Math.cos(a)} ${90 + 80 * Math.sin(a)} A80 80 0 ${lg} 1 ${90 + 80 * Math.cos(a1)} ${90 + 80 * Math.sin(a1)} Z" class="${cls[i % 5]}"/>`;
    b += `<rect x="192" y="${20 + i * 26}" width="16" height="16" class="${cls[i % 5]}"/>` + T(214, 33 + i * 26, esc(p.l) + (p.show ? ' — ' + p.show : ''), 'start', 'lb');
    a = a1;
  });
  return svg(380, Math.max(185, 30 + parts.length * 26), b);
};
F.line = function (labels, vals, step) {
  const W = 380, H = 220, L = 44, B = 36, top = 12, max = Math.ceil(Math.max(...vals) / step) * step;
  const sx = i => L + 14 + (W - L - 34) * i / (labels.length - 1), sy = y => H - B - (H - B - top) * y / max;
  let b = '';
  for (let y = 0; y <= max; y += step) b += `<line x1="${L}" y1="${sy(y)}" x2="${W - 6}" y2="${sy(y)}" class="gl"/>` + T(L - 6, sy(y) + 4, fmt(y), 'end', 'lb sm');
  b += `<polyline points="${vals.map((y, i) => sx(i) + ',' + sy(y)).join(' ')}" class="curve"/>`;
  vals.forEach((y, i) => { b += `<circle cx="${sx(i)}" cy="${sy(y)}" r="4" class="hot"/>` + T(sx(i), H - B + 18, esc(labels[i]), 'middle', 'lb sm'); });
  return svg(W, H, b);
};
F.scatter = function (pts) {
  const W = 300, H = 230, M = 26; const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let b = `<line x1="${M}" y1="${H - M}" x2="${W - 8}" y2="${H - M}" class="ln"/><line x1="${M}" y1="${H - M}" x2="${M}" y2="8" class="ln"/>`;
  pts.forEach(p => { b += `<circle cx="${M + 10 + (W - M - 30) * (p[0] - x0) / ((x1 - x0) || 1)}" cy="${H - M - 10 - (H - M - 30) * (p[1] - y0) / ((y1 - y0) || 1)}" r="4.5" class="hot"/>`; });
  return svg(W, H, b);
};
F.venn = function (la, lb, a, ab, b2, out) {
  let b = `<rect x="4" y="4" width="352" height="192" class="frame"/><circle cx="135" cy="102" r="74" class="va"/><circle cx="225" cy="102" r="74" class="vb"/>`;
  b += T(92, 26, esc(la), 'middle', 'lb') + T(268, 26, esc(lb), 'middle', 'lb');
  b += T(105, 110, a, 'middle', 'lb big') + T(180, 110, ab, 'middle', 'lb big') + T(255, 110, b2, 'middle', 'lb big');
  if (out !== undefined && out !== null) b += T(330, 184, out, 'middle', 'lb big');
  return svg(360, 200, b);
};
F.circ = function (rl, kind) {
  let b = `<circle cx="100" cy="100" r="80" class="shape"/><circle cx="100" cy="100" r="3.5" class="dot"/>`;
  if (kind === 'd') b += `<line x1="20" y1="100" x2="180" y2="100" class="ln acc w"/>` + T(100, 92, rl, 'middle', 'lb big');
  else b += `<line x1="100" y1="100" x2="180" y2="100" class="ln acc w"/>` + T(140, 92, rl, 'middle', 'lb big');
  return svg(200, 200, b, 'sm');
};
F.sector = function (deg, rl) {
  const a = deg * Math.PI / 180, lg = deg > 180 ? 1 : 0;
  let b = `<circle cx="110" cy="110" r="90" class="empty"/><path d="M110 110 L200 110 A90 90 0 ${lg} 0 ${110 + 90 * Math.cos(a)} ${110 - 90 * Math.sin(a)} Z" class="cell"/>`;
  b += T(110 + 30 * Math.cos(a / 2), 115 - 30 * Math.sin(a / 2), deg + '°', 'middle', 'lb') + T(160, 128, rl, 'middle', 'lb');
  return svg(220, 220, b, 'sm');
};
// тэгш өнцөгт гурвалжин: o.adj, o.opp, o.hyp — шошго (эсвэл хоосон), өнцөг θ нь зүүн доод оройд
F.rt = function (o) {
  const A = [30, 190], B = [270, 190], Cc = [270, 50];
  let b = `<polygon points="${A} ${B} ${Cc}" class="shape"/><path d="M256 190 L256 176 L270 176" class="ln" fill="none"/>`;
  b += `<path d="M72 190 A42 42 0 0 0 66.4 169.3" class="arc"/>` + T(88, 182, o.ang || 'θ', 'middle', 'lb acc');
  if (o.adj) b += T(150, 212, o.adj, 'middle', 'lb');
  if (o.opp) b += T(284, 125, o.opp, 'start', 'lb');
  if (o.hyp) b += T(140, 108, o.hyp, 'middle', 'lb');
  return svg(330, 225, b);
};
F.table = function (head, rows) { // HTML хүснэгт (зургийн оронд)
  return `<div class="scroll"><table class="dt"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
};
/* ---------- зургийн туслахууд (representations): pure functions returning an SVG string ----------
   Every colour is a CSS custom property with today's value as the fallback, so the pictures stay readable when the page
   does not define the tokens and follow the page when it does. All dynamic values go through num() / esc(rtx()), and the
   markup is assembled with array joins, so no label can break out of an attribute or a text node. Sizes are schematic. */
const RP = {
  LW: 1.6, // outline width of every sticker shape (one constant, thinned later by changing this value)
  // Fallbacks are the palette-D light values (index.html :root, spec §4.2). Rule: text on --rd-bg and on every fill is RP.line
  // (fixed dark in both modes), never RP.text, which follows --ink and turns light in dark mode.
  line: 'var(--rd-line,#12384a)', grid: 'var(--rd-grid,#6f8f98)', text: 'var(--rd-text,var(--ink,#12384a))', bg: 'var(--rd-bg,#ffffff)',
  rim: 'var(--rd-rim,#ffffff)', halo: 'var(--rd-halo,#ffffff)', u: 'var(--rd-u,#ffc94d)', t: 'var(--rd-t,#ff9a5c)', h: 'var(--rd-h,#7fb0f0)', k: 'var(--rd-k,#5bbfb5)', k2: 'var(--rd-k2,#bfe9e4)', k3: 'var(--rd-k3,#2b8c84)',
  fill: 'var(--rd-fill,#3d8be0)', part2: 'var(--rd-part2,#ff8fb1)', neg: 'var(--rd-neg,#cfdde3)',
  hlBg: 'var(--yelS,#e4f5ea)', hlLine: 'var(--yelD,#14633a)', ok: 'var(--grn,#18743f)', font: 'var(--font-body,system-ui,sans-serif)'
};
const rn = x => (typeof x === 'number' || typeof x === 'string' ? +x : NaN); // a number or NaN; never throws (symbols, objects)
const num = x => { x = rn(x); return isFinite(x) ? Math.round(x * 100) / 100 : 0; }; // finite number, 2 decimals, for attributes
const rq = s => String(s).replace(/["'`]/g, '\u2019').replace(/[\u0000-\u001f]/g, ' '); // no quotes or control characters in output
const rtx = s => rq(String(s).slice(0, 40)); // a caller label: bounded length
const cnt = (x, max) => { x = Math.floor(rn(x)); return isFinite(x) && x > 0 ? Math.min(x, max) : 0; };
const rf = x => fmt(rn(x)).replace('.', ','); // app number rules: decimal comma, 4725, 12 345, U+2212 minus
const rlab = s => { // a caller label: numbers and numeric strings follow the number rules, anything else is plain text
  if (typeof s === 'number') return isFinite(s) ? rf(s) : '';
  s = String(s).trim();
  return /^-?\d+(\.\d+)?$/.test(s) ? rf(s) : s;
};
function rel(name, a, inner) { // one element; attribute values: numbers via num(), strings via esc(rtx())
  const p = ['<', name];
  for (const k of Object.keys(a)) if (a[k] !== undefined && a[k] !== null) p.push(' ', k, '="', typeof a[k] === 'number' ? num(a[k]) : esc(rq(a[k])), '"');
  if (inner === undefined) p.push('/>'); else p.push('>', inner, '</', name, '>');
  return p.join('');
}
// Sticker shapes: a rim copy is drawn under the body so shapes stay readable on any background.
const rshape = (acc, name, a, cls, fill) => {
  acc.rim.push(rel(name, Object.assign({}, a, { fill: RP.rim, stroke: RP.rim, 'stroke-width': 5, 'stroke-linejoin': 'round' })));
  acc.body.push(rel(name, Object.assign({}, a, { class: cls, fill, stroke: RP.line, 'stroke-width': RP.LW, 'stroke-linejoin': 'round' })));
};
const rtext = (x, y, s, fs, o) => { // o: { a: anchor, fill, rot }
  o = o || {};
  return rel('text', { x, y, 'text-anchor': o.a || 'middle', fill: o.fill || RP.text, style: 'font:800 ' + num(fs) + 'px ' + RP.font + (o.halo ? ';paint-order:stroke;stroke:' + o.halo + ';stroke-width:4px;stroke-linejoin:round' : ''), transform: o.rot ? 'rotate(-90 ' + num(x) + ' ' + num(y) + ')' : undefined }, esc(rtx(s)));
};
const rfrac = (x, y, n, d, fs) => { // stacked fraction n over d, centred on x; y is the fraction line
  const w = Math.max(String(n).length, String(d).length) * fs * 0.62 + 6;
  return rtext(x, y - 4, rf(n), fs) + rel('path', { d: 'M' + num(x - w / 2) + ' ' + num(y) + 'h' + num(w), stroke: RP.text, 'stroke-width': 1.6 }) + rtext(x, y + fs, rf(d), fs);
};
const rhatch = (x, y, w, h, step) => { // 45-degree hatch lines clipped to a rectangle, as one path
  let d = '';
  for (let o = step; o < w + h; o += step) { const x1 = Math.min(o, w), y1 = o - x1, y2 = Math.min(o, h), x2 = o - y2; d += 'M' + num(x + x1) + ' ' + num(y + y1) + 'L' + num(x + x2) + ' ' + num(y + y2); }
  return rel('path', { d, stroke: RP.line, 'stroke-opacity': 0.45, 'stroke-width': 1.2, fill: 'none' });
};
const rsvg = (x, y, w, h, label, body, maxw) => rel('svg', { xmlns: 'http://www.w3.org/2000/svg', class: 'rp', viewBox: [x, y, w, h].map(num).join(' '), role: 'img', 'aria-label': label, focusable: 'false', style: 'display:block;width:100%;height:auto;max-width:' + num(maxw) + 'px' }, body);
const racc = () => ({ rim: [], body: [] });
const rout = acc => acc.rim.join('') + acc.body.join('');

// Place-value blocks. Counts are clamped for drawing (k 12, h 12, t 15, u 20); the label states the drawn counts.
// o.hl: 'k'|'h'|'t'|'u' highlights one place; o.ring: dashed ring around the first ten units (needs u >= 10).
F.blocks = function (k, h, t, u, o) {
  o = o || {}; k = cnt(k, 12); h = cnt(h, 12); t = cnt(t, 15); u = cnt(u, 20);
  const CS = 24, CD = 6, CP = 33, FL = 44, RH = 86, US = 16, UP = 18, GAP = 8, PAD = 8, MINW = 80;
  const groups = Math.ceil(u / 10), crows = Math.ceil(k / 3);
  const cw = { k: k ? Math.min(k, 3) * CP + CD - (CP - CS) : 0, h: h ? FL + (h - 1) * 6 : 0, t: t ? t * 9.6 - 1.6 : 0, u: u ? groups * (2 * UP - 2) + (groups - 1) * GAP : 0 };
  const ch = { k: k ? crows * CP + CD - (CP - CS) : 0, h: h ? FL + (h - 1) * 6 : 0, t: t ? RH : 0, u: u ? 5 * UP - 2 : 0 };
  const top = 10, H = Math.max(90, ch.k, ch.h, ch.t, ch.u), yb = top + H;
  const acc = racc(), under = [], front = [], labs = [], cols = { k, h, t, u }, names = { k: 'мянгат', h: 'зуут', t: 'аравт', u: 'нэгж' };
  let x = 0, W = 0;
  ['k', 'h', 't', 'u'].forEach(p => {
    const w = Math.max(MINW, cw[p] + 2 * PAD), cx0 = x + (w - cw[p]) / 2;
    if (o.hl === p) under.push(rel('rect', { x, y: 0, width: w, height: H + top + 34, rx: 10, fill: RP.hlBg, stroke: RP.hlLine, 'stroke-width': 2, 'stroke-dasharray': '5 4' }));
    if (p === 'k') for (let i = 0; i < k; i++) {
      const fx = cx0 + (i % 3) * CP, fy = yb - Math.floor(i / 3) * CP - CS;
      rshape(acc, 'rect', { x: fx, y: fy, width: CS, height: CS }, 'rp-k', RP.k);
      rshape(acc, 'path', { d: 'M' + num(fx) + ' ' + num(fy) + 'l' + CD + ' -' + CD + 'h' + CS + 'l-' + CD + ' ' + CD + 'z' }, 'rp-kf', RP.k2);
      rshape(acc, 'path', { d: 'M' + num(fx + CS) + ' ' + num(fy) + 'l' + CD + ' -' + CD + 'v' + CS + 'l-' + CD + ' ' + CD + 'z' }, 'rp-kf', RP.k3);
    }
    if (p === 'h') for (let i = 0; i < h; i++) {
      const fx = cx0 + i * 6, fy = yb - FL - i * 6; let g = '';
      for (let j = 1; j < 4; j++) g += 'M' + num(fx + j * 11) + ' ' + num(fy) + 'v' + FL + 'M' + num(fx) + ' ' + num(fy + j * 11) + 'h' + FL;
      rshape(acc, 'rect', { x: fx, y: fy, width: FL, height: FL, rx: 2 }, 'rp-h', RP.h);
      acc.body.push(rel('path', { d: g, stroke: RP.line, 'stroke-opacity': 0.35, 'stroke-width': 1, fill: 'none' }));
    }
    if (p === 't') for (let i = 0; i < t; i++) {
      const fx = cx0 + i * 9.6, fy = yb - RH; let g = '';
      for (let j = 1; j < 10; j++) g += 'M' + num(fx) + ' ' + num(fy + j * 8.6) + 'h8';
      rshape(acc, 'rect', { x: fx, y: fy, width: 8, height: RH, rx: 1.5 }, 'rp-t', RP.t);
      acc.body.push(rel('path', { d: g, stroke: RP.line, 'stroke-opacity': 0.4, 'stroke-width': 1, fill: 'none' }));
    }
    if (p === 'u') {
      for (let i = 0; i < u; i++) { // columns of five: one column is 5, two columns are 10
        const g = Math.floor(i / 10), j = i % 10;
        rshape(acc, 'rect', { x: cx0 + g * (2 * UP - 2 + GAP) + Math.floor(j / 5) * UP, y: yb - 5 * UP + 2 + (j % 5) * UP, width: US, height: US, rx: 2 }, 'rp-u', RP.u);
      }
      if (o.ring && u >= 10) front.push(rel('rect', { class: 'rp-ring', x: cx0 - 6, y: yb - 5 * UP - 4, width: 2 * UP - 2 + 12, height: 5 * UP + 10, rx: 9, fill: 'none', stroke: RP.ok, 'stroke-width': 2.5, 'stroke-dasharray': '6 4' }));
    }
    labs.push(rtext(x + w / 2, yb + 24, rf(cols[p]) + ' ' + names[p], 15));
    x += w + 4; W = x - 4;
  });
  const label = 'Орны блок: ' + rf(k) + ' мянгат, ' + rf(h) + ' зуут, ' + rf(t) + ' аравт, ' + rf(u) + ' нэгж' + (o.ring && u >= 10 ? ' (аравныг нь тойруулсан)' : '');
  return rsvg(-2, -2, W + 4, yb + 34 + 4, label, under.join('') + rout(acc) + front.join('') + labs.join(''), 440);
};

// Rows-and-columns grid of counters: a x b is b rows with a in each row, so F.tor(b, a). o.split: columns before the
// dashed line use the first colour; o.labels === false hides the side labels, or { row, col } overrides their text.
F.tor = function (rows, perRow, o) {
  o = o || {}; rows = cnt(rows, 20); perRow = cnt(perRow, 20);
  const C = 30, W = perRow * C, H = rows * C, acc = racc(), sp = Math.floor(rn(o.split));
  const split = isFinite(sp) && sp > 0 && sp < perRow ? sp : 0, lb = o.labels === false ? null : (o.labels || {});
  for (let r = 0; r < rows; r++) for (let c = 0; c < perRow; c++) rshape(acc, 'circle', { cx: c * C + 15, cy: r * C + 15, r: 11 }, split && c >= split ? 'rp-c rp-c2' : 'rp-c', split && c >= split ? RP.part2 : RP.u);
  let ex = '';
  if (split) ex += rel('path', { d: 'M' + num(split * C) + ' -6v' + num(H + 12), stroke: RP.text, 'stroke-width': 2.5, 'stroke-dasharray': '5 4', fill: 'none' });
  const mx = lb ? 30 : 6, my = lb ? 28 : 6;
  if (lb) ex += rtext(W / 2, -10, lb.col ? lb.col : 'эгнээ бүрд ' + rf(perRow), 14) + rtext(-14, H / 2 + 5, lb.row ? lb.row : rf(rows) + ' эгнээ', 14, { rot: true });
  const label = 'Эгнээ ба баганатай тор: ' + rf(rows) + ' эгнээ, эгнээ бүрд ' + rf(perRow) + (split ? '. Тасархай шугам эгнээг ' + rf(split) + ' ба ' + rf(perRow - split) + ' гэж хуваана' : '');
  return rsvg(-mx, -my, W + mx + 6, H + my + 6, label, rout(acc) + ex, Math.max(150, W + 80));
};

// 10 x 10 grid with n cells filled column by column (tenths are full columns). o.n2: a second quantity in another colour
// after the first; o.alt: draw n in the second colour (right-hand grid of a comparison).
F.grid100 = function (n, o) {
  o = o || {}; n = cnt(n, 100); const n2 = Math.min(cnt(o.n2, 100), 100 - n), c = 18, S = 180;
  const acc = racc(); let cells = '';
  acc.rim.push(rel('rect', { x: 0, y: 0, width: S, height: S, rx: 3, fill: RP.rim, stroke: RP.rim, 'stroke-width': 5 }));
  acc.body.push(rel('rect', { x: 0, y: 0, width: S, height: S, rx: 3, fill: RP.bg }));
  for (let i = 0; i < n + n2; i++) {
    const second = i >= n || o.alt, col = Math.floor(i / 10), row = i % 10;
    cells += rel('rect', { class: i < n ? (o.alt ? 'rp-g rp-g2' : 'rp-g') : 'rp-g rp-g2', x: col * c, y: row * c, width: c, height: c, fill: second ? RP.part2 : RP.fill });
  }
  let lines = ''; for (let i = 1; i < 10; i++) lines += 'M' + i * c + ' 0v' + S + 'M0 ' + i * c + 'h' + S;
  const body = rout(acc) + cells + rel('path', { d: lines, stroke: RP.grid, 'stroke-width': 1, fill: 'none' }) + rel('rect', { x: 0, y: 0, width: S, height: S, rx: 3, fill: 'none', stroke: RP.line, 'stroke-width': RP.LW });
  const label = n2 ? '100 нүднээс ' + rf(n) + ' нь нэг өнгөөр, ' + rf(n2) + ' нь нөгөө өнгөөр будсан' : '100 нүднээс ' + rf(n) + ' нь будсан';
  return rsvg(-6, -6, S + 12, S + 12, label, body, 240);
};

// Number line 0..1 with tenths ticks. pts: [{ v, l }] (l or label; numbers and "0.3" give the decimal comma). o.ticks: label every tenth.
F.line01 = function (pts, o) {
  o = o || {}; const X = v => 20 + v * 300, acc = [];
  acc.push(rel('path', { d: 'M20 50H322', stroke: RP.text, 'stroke-width': 2.4, fill: 'none' }));
  for (let i = 0; i <= 10; i++) {
    const big = i % 5 === 0;
    acc.push(rel('path', { d: 'M' + num(X(i / 10)) + ' ' + (big ? 41 : 44) + 'v' + (big ? 18 : 12), stroke: RP.text, 'stroke-width': big ? 2.4 : 1.6, fill: 'none' }));
    if (o.ticks || i === 0 || i === 10) acc.push(rtext(X(i / 10), 78, rf(i / 10), o.ticks ? 12 : 15));
  }
  const list = (Array.isArray(pts) ? pts : []).slice(0, 12).map(q => { q = q || {}; const v = Math.min(1, Math.max(0, rn(q.v) || 0)); return { v, l: rlab(q.l != null ? q.l : q.label != null ? q.label : v) }; }).sort((a, b) => a.v - b.v);
  let lastX = -1e9, lvl = 0;
  list.forEach(q => {
    lvl = X(q.v) - lastX < 40 ? (lvl + 1) % 2 : 0; lastX = X(q.v);
    const ly = 26 - lvl * 18;
    acc.push(rel('path', { class: 'rp-p', d: 'M' + num(X(q.v)) + ' 50l-9 -16h18z', fill: RP.fill, stroke: RP.line, 'stroke-width': RP.LW, 'stroke-linejoin': 'round' }) + rtext(X(q.v), ly, q.l, 15));
  });
  const label = '0-ээс 1 хүртэлх тооны шулуун, аравны тэмдэгтэй' + (list.length ? '. Цэгүүд: ' + list.map(q => rtx(q.l)).join(', ') : '');
  return rsvg(0, -12, 342, 104, label, acc.join(''), 440);
};

// Bar cut into d equal parts: a filled in the first colour, then b in the second (a/d + b/d). The second colour is also hatched.
F.fracBar = function (d, a, b) {
  d = Math.max(1, cnt(d, 24)); a = Math.min(cnt(a, 24), d); b = Math.min(cnt(b, 24), d - a);
  const W = 320, w = W / d, BH = 56, acc = racc(); let lines = '', ex = '';
  acc.rim.push(rel('rect', { x: 0, y: 0, width: W, height: BH, rx: 6, fill: RP.rim, stroke: RP.rim, 'stroke-width': 5 }));
  acc.body.push(rel('rect', { x: 0, y: 0, width: W, height: BH, rx: 6, fill: RP.bg }));
  for (let i = 0; i < a + b; i++) {
    const two = i >= a, rl = i === 0 ? 6 : 0, rr = i === d - 1 ? 6 : 0, x0 = i * w, x1 = (i + 1) * w; // the outer parts follow the rounded outline (no clipPath, so no ids)
    const pd = 'M' + num(x0 + rl) + ' 0H' + num(x1 - rr) + 'a' + rr + ' ' + rr + ' 0 0 1 ' + rr + ' ' + rr + 'V' + (BH - rr) + 'a' + rr + ' ' + rr + ' 0 0 1 -' + rr + ' ' + rr + 'H' + num(x0 + rl) + 'a' + rl + ' ' + rl + ' 0 0 1 -' + rl + ' -' + rl + 'V' + rl + 'a' + rl + ' ' + rl + ' 0 0 1 ' + rl + ' -' + rl + 'z';
    acc.body.push(rel('path', { class: two ? 'rp-f rp-f2' : 'rp-f', d: pd, fill: two ? RP.part2 : RP.fill }));
    if (two) acc.body.push(rhatch(x0 + (rl ? 3 : 0), rl || rr ? 3 : 0, w - (rl ? 3 : 0) - (rr ? 3 : 0), rl || rr ? BH - 6 : BH, 9));
  }
  for (let i = 1; i < d; i++) lines += 'M' + num(i * w) + ' 0v' + BH;
  const grp = (from, n, lab) => { // bracket under a run of parts with its fraction
    if (!n) return '';
    const x0 = from * w + 3, x1 = (from + n) * w - 3, cx0 = (x0 + x1) / 2;
    return rel('path', { d: 'M' + num(x0) + ' ' + (BH + 6) + 'v6h' + num(x1 - x0) + 'v-6', stroke: RP.text, 'stroke-width': 1.8, fill: 'none' }) + rfrac(cx0, BH + 34, lab[0], lab[1], 16);
  };
  ex += grp(0, a, [a, d]) + grp(a, b, [b, d]);
  const label = 'Бутархайн зурвас: ' + rf(d) + ' тэнцүү хэсэг, ' + rf(a) + ' хэсэг нэг өнгөөр' + (b ? ', ' + rf(b) + ' хэсэг нөгөө өнгөөр' : '') + ' будсан';
  return rsvg(-6, -6, W + 12, BH + 84, label, rout(acc) + rel('path', { d: lines, stroke: RP.grid, 'stroke-width': RP.LW, fill: 'none' }) + rel('rect', { x: 0, y: 0, width: W, height: BH, rx: 6, fill: 'none', stroke: RP.line, 'stroke-width': RP.LW }) + rtext(W / 2, BH + 78, rf(d) + ' тэнцүү хэсэг', 15) + ex, 440);
};

// «Хэрчим зураг»: one bar of labelled parts with a brace over it for the total. parts: numbers or { v, l }.
// o.unknown: the index of the part to find, or 'total' for the total; it is drawn dashed and shown as «?».
F.barModel = function (parts, total, o) {
  o = o || {}; const ps = (Array.isArray(parts) ? parts : []).slice(0, 8).map(p => (p !== null && typeof p === 'object' ? p : { v: p }));
  const raw = ps.map(p => (isFinite(rn(p.v)) ? rn(p.v) : 0)), vals = raw.map(x => Math.max(0, x)), sum = raw.reduce((s, x) => s + x, 0);
  const tot = isFinite(rn(total)) && total !== null && total !== '' ? rn(total) : sum;
  const W = 320, BH = 52, n = ps.length || 1, MINW = 44, uk = o.unknown, ukTotal = uk === 'total', ukIdx = Number.isInteger(uk) ? uk : -1;
  const base = vals, bs = base.reduce((s, x) => s + x, 0) || base.length;
  let ws = base.map(x => Math.max(MINW, (bs ? x / bs : 1 / n) * W)); const sw = ws.reduce((s, x) => s + x, 0) || 1; ws = ws.map(x => x * W / sw);
  const acc = racc(), fills = [RP.fill, RP.part2, RP.u, RP.t], Y = 36; let x = 0, txt = '';
  ws.forEach((w, i) => {
    const q = i === ukIdx, lab = q ? '?' : rlab(ps[i].l != null ? ps[i].l : raw[i]);
    rshape(acc, 'rect', { x, y: Y, width: w, height: BH, rx: 5 }, q ? 'rp-b rp-bq' : 'rp-b', q ? RP.bg : fills[i % 4]);
    // The «?» cell is --rd-bg (light in both modes), so its dashed frame and label use RP.line; RP.text was 1:1 in dark mode.
    if (q) acc.body.push(rel('rect', { x: x + 3, y: Y + 3, width: w - 6, height: BH - 6, rx: 3, fill: 'none', stroke: RP.line, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }));
    txt += rtext(x + w / 2, Y + BH / 2 + 7, lab, 20, { fill: RP.line, halo: q ? undefined : RP.halo }); // the white halo keeps the label readable on the blue part
    x += w;
  });
  const brace = 'M0 ' + (Y - 6) + 'q0 -10 10 -10h' + num(W / 2 - 20) + 'q10 0 10 -10q0 10 10 10h' + num(W / 2 - 20) + 'q10 0 10 10';
  const tl = ukTotal ? '?' : rlab(tot);
  const ex = rel('path', { d: brace, stroke: RP.text, 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round' }) + rtext(W / 2, 8, tl, 20);
  const plist = ps.map((p, i) => (i === ukIdx ? '?' : rtx(rlab(p.l != null ? p.l : raw[i])))).join(', ');
  const label = 'Хэрчим зураг: нийт ' + (ukTotal ? '? (олох)' : rtx(rlab(tot))) + ', хэсгүүд ' + plist + (ukIdx >= 0 ? ' (? нь олох тоо)' : '');
  return rsvg(-6, -14, W + 12, Y + BH + 20, label, rout(acc) + txt + ex, 440);
};

// Area model for expanding brackets. rows, cols: arrays of terms { c, v } (c coefficient, v an optional one-letter
// variable). Cells show the products; a negative cell has a different fill, hatching and its «−» sign in the label.
F.area = function (rows, cols) {
  const norm = a => (Array.isArray(a) ? a : []).slice(0, 4).map(t => { t = t || {}; const m = /^[a-z]$/i.exec(String(t.v === undefined ? '' : t.v)); return { c: isFinite(rn(t.c)) ? Math.max(-99999, Math.min(99999, rn(t.c))) : 0, v: m ? m[0] : '' }; });
  const R = norm(rows), C = norm(cols);
  const len = t => t.v ? Math.min(110, 70 + 12 * (Math.min(Math.abs(t.c), 4) - 1)) : Math.min(100, 30 + 10 * Math.min(Math.abs(t.c), 7));
  const sup = n => (n === 2 ? '²' : n === 3 ? '³' : n > 3 ? '^' + n : '');
  const prod = (p, q) => { // product text: coefficient, then variables with exponents
    const c = p.c * q.c, vs = (p.v + q.v).split('').sort(), cnts = {}; vs.forEach(ch => { cnts[ch] = (cnts[ch] || 0) + 1; });
    const body = Object.keys(cnts).map(ch => ch + sup(cnts[ch])).join('');
    return { c, s: (c < 0 ? '−' : '') + (body && Math.abs(c) === 1 ? '' : rf(Math.abs(c))) + body, deg: vs.length };
  };
  const tname = t => (t.c < 0 ? '−' : '') + (t.v && Math.abs(t.c) === 1 ? '' : rf(Math.abs(t.c))) + t.v;
  const acc = racc(); let y = 0, txt = '', side = '';
  const W = C.reduce((s, t) => s + len(t), 0), H = R.reduce((s, t) => s + len(t), 0);
  R.forEach(r => {
    let x = 0; const h = len(r);
    C.forEach(c => {
      const w = len(c), p = prod(r, c), neg = p.c < 0, fill = p.deg >= 2 ? RP.h : p.deg === 1 ? RP.t : RP.u;
      rshape(acc, 'rect', { x, y, width: w, height: h }, neg ? 'rp-a rp-neg' : 'rp-a', neg ? RP.neg : fill);
      if (neg) acc.body.push(rhatch(x, y, w, h, 9));
      txt += rtext(x + w / 2, y + h / 2 + 6, p.s, Math.min(18, Math.max(13, Math.min(w, h) / 2.4)), { fill: RP.line, halo: neg ? RP.neg : undefined });
      x += w;
    });
    y += h;
  });
  let x = 0; C.forEach(c => { side += rtext(x + len(c) / 2, -10, tname(c), 17); x += len(c); });
  y = 0; R.forEach(r => { side += rtext(-10, y + len(r) / 2 + 6, tname(r), 17, { a: 'end' }); y += len(r); });
  const sum = a => a.map((t, i) => (i === 0 ? tname(t) : (t.c < 0 ? ' − ' : ' + ') + tname({ c: Math.abs(t.c), v: t.v }))).join('');
  const label = 'Талбайн загвар: (' + rtx(sum(R)) + ') × (' + rtx(sum(C)) + '), ' + rf(R.length * C.length) + ' нүд';
  return rsvg(-60, -34, Math.max(W, 20) + 70, Math.max(H, 20) + 46, label, rout(acc) + txt + side, 400);
};
MP.F = F;

/* ---------- сэдэв бүртгэх ---------- */
MP.camb = function (sk) {
  if (sk.cam) return sk.cam;
  const g = sk.gr, en = { N: 'Number', A: g <= 6 ? 'Number' : 'Algebra', G: 'Geometry and Measure', M: 'Geometry and Measure', S: 'Statistics and Probability' }[sk.s];
  if (g <= 6) return `Cambridge Primary · Stage ${g} · ${en}`;
  if (g <= 9) return `Cambridge Lower Secondary · Stage ${g} · ${en}`;
  if (g <= 11) return `Cambridge IGCSE Mathematics 0580 · ${en}`;
  return `Cambridge AS & A Level Mathematics 9709 · ${sk.s === 'S' ? 'Probability & Statistics' : 'Pure Mathematics'}`;
};
/* ---------- one minus sign ----------
   Generators interpolate raw numbers («${a}»), so a negative one arrives as ASCII «-». tidy() rewrites a hyphen that
   is glued to a number or a lone letter, and sits after a space, bracket, «=», «:», «,», an operator or at the start of a
   text segment, into the real minus «−». Only text outside tags is touched (SVG/HTML attributes keep their hyphens);
   figures are untouched. Words and suffixes («x-ийг», «3-р») are not matched because a letter or digit precedes the hyphen. */
const MINUS_RE = /(^|[\s(\[{=:;,·×+*\/<>≤≥|])-(?=\d|[a-zA-Z](?![a-zA-Z]))/g;
function mn(s) {
  if (typeof s !== 'string' || s.indexOf('-') < 0) return s;
  return s.split(/(<[^>]*>)/).map((seg, i) => (i % 2 ? seg : seg.replace(MINUS_RE, '$1−'))).join('');
}
MP.mn = mn;
MP.tidy = function (p) {
  if (!p || typeof p !== 'object') return p;
  p.q = mn(p.q);
  if (Array.isArray(p.sol)) p.sol = p.sol.map(mn);
  if (p.show) p.show = mn(p.show);
  if (p.opts) for (const o of p.opts) { o.h = mn(o.h); if (o.mis) o.mis = mn(o.mis); }
  if (p.errs) for (const e of p.errs) if (e && typeof e[1] === 'string') e[1] = mn(e[1]);
  if (p.fs) for (const f of p.fs) if (f.l) f.l = mn(f.l);
  return p;
};
MP.def = function (gr, list) {
  for (const s of list) {
    s.gr = gr; s.p = s.p || [];
    if (MP.byId[s.id]) throw new Error('Давхардсан сэдэв: ' + s.id);
    const g0 = s.g; if (typeof g0 === 'function') s.g = function (R, lv) { return MP.tidy(g0.call(this, R, lv)); };
    MP.byId[s.id] = s; MP.skills.push(s);
  }
};

/* ---------- skill-id stability (CTO H4) ----------
   Skill ids are persistent keys: a learner's progress in localStorage (profs -> sk, cur, stack, log, flags, diags, dg,
   fade, logAgg, set.yr) is stored under them. Rules for anyone editing the generators:
   1. An id is never reused, not even for a similar topic or another grade.
   2. A rename keeps the new id and adds MP.ALIAS[old] = new.
   3. A split maps the old id to its closest successor (the part most of the old items went to).
   4. A removed topic maps to null ("retired"): stored data for it is parked in the profile's `orphans`, never deleted.
   test/ids.test.js enforces this against test/skill-ids.snapshot.json. Alias keys must not be live ids. */
MP.ALIAS = Object.create(null);
const ownKey = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
// Canonical live id for a stored id, following aliases; null for unknown, retired, non-string or looping ids.
// Own-property lookups only, so '__proto__', 'constructor', 'toString' and the like never resolve.
MP.skId = function (id) {
  for (let i = 0; i < 32; i++) { // more hops than any real chain: treat as a loop
    if (typeof id !== 'string' || !id) return null;
    if (ownKey(MP.byId, id)) return id;
    if (!ownKey(MP.ALIAS, id)) return null;
    id = MP.ALIAS[id];
  }
  return null;
};
// The skill object for a stored id (aliases followed), or null.
MP.sk = id => { const k = MP.skId(id); return k ? MP.byId[k] : null; };
})();
