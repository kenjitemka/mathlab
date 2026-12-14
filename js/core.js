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
  const vv = p === 0 ? '' : (p === 1 ? v(x) : v(x) + `<sup>${p}</sup>`);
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
MP.f = { fmt, fr, frs, mixed, sq, v, sup, term, poly, lin, sgn, par, plusm, coef, NB };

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
function parse(s) {
  s = String(s == null ? '' : s).trim().replace(/[−–—]/g, '-').replace(/,/g, '.').replace(/ | /g, ' ');
  let m = s.match(/^(-?)\s*(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) { const w = +m[2], n = +m[3], d = +m[4]; if (!d) return null; return { n: (m[1] ? -1 : 1) * (w * d + n), d, frac: true, mixed: true }; }
  s = s.replace(/\s+/g, '');
  m = s.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (m) { const n = +m[1], d = +m[2]; if (!d) return null; if (Number.isInteger(n) && Number.isInteger(d)) return { n, d, frac: true }; return { v: n / d }; }
  if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return { v: +s };
  return null;
}
const pval = p => (p ? (p.v !== undefined ? p.v : p.n / p.d) : NaN);
function tolOf(o, ans) { if (o.tol !== undefined) return o.tol; if (o.dp !== undefined) return 0.5 * Math.pow(10, -o.dp) + 1e-9; return 1e-9 * Math.max(1, Math.abs(ans)); }
const close = (a, b, t) => Math.abs(a - b) <= t;
function matchErr(errs, x, t) { if (!errs) return null; for (const e of errs) if (close(x, e[0], t)) return { mis: e[1], pre: e[2], k: e[3] }; return null; }
MP.parse = parse; MP.pval = pval;
MP.check = function (p, inp) {
  if (p.type === 'mc') { const o = p.opts[inp]; if (!o) return { bad: true, msg: 'Нэг хариултыг сонгоно уу.' }; return o.ok ? { ok: true } : { ok: false, err: o.mis ? { mis: o.mis, pre: o.pre, k: o.k } : null }; }
  if (p.type === 'num') {
    const x = pval(parse(inp)); if (!isFinite(x)) return { bad: true, msg: 'Хариултаа тоогоор бичнэ үү.' };
    const t = tolOf(p, p.ans); if (close(x, p.ans, t)) return { ok: true };
    return { ok: false, err: matchErr(p.errs, x, t) };
  }
  if (p.type === 'frac') {
    const q = parse(inp); const x = pval(q); if (!isFinite(x)) return { bad: true, msg: 'Бутархайг 3/4 эсвэл 1 1/2 хэлбэрээр бичнэ үү.' };
    const [n, d] = p.ans, t = 1e-9;
    if (close(x, n / d, t)) {
      if (q.frac && gcd(q.n, q.d) !== 1 && !p.anyForm) return { ok: false, err: { mis: 'Хариу зөв утгатай ч бутархайг хураагаагүй байна. Хүртвэр, хуваарийг хамгийн их ерөнхий хуваагчид хуваана.', pre: p.simpPre || 'g5_frac_equiv', k: 'not' } };
      if (q.v !== undefined && p.fracOnly) return { ok: false, err: { mis: 'Хариуг энгийн бутархайгаар бичнэ үү.', pre: null, k: 'not' } };
      if (p.form === 'mixed' && q.frac && !q.mixed && Math.abs(q.n) > q.d) return { ok: false, err: { mis: 'Утга нь зөв ч холимог бутархай хэлбэрээр (жишээ нь 2 3/4) бичих ёстой.', pre: null, k: 'not' } };
      if (p.form === 'improper' && q.mixed) return { ok: false, err: { mis: 'Утга нь зөв ч буруу бутархай хэлбэрээр (жишээ нь 11/4) бичих ёстой.', pre: null, k: 'not' } };
      return { ok: true };
    }
    return { ok: false, err: matchErr(p.errs, x, 1e-6) };
  }
  if (p.type === 'fields') {
    const xs = inp.map(s => pval(parse(s)));
    if (xs.some(x => !isFinite(x))) return { bad: true, msg: 'Бүх нүдийг тоогоор бөглөнө үү.' };
    let ys = p.fs.map(f => f.a);
    let a = xs.slice();
    if (p.unordered) { a.sort((x, y) => x - y); ys = ys.slice().sort((x, y) => x - y); }
    const ok = a.every((x, i) => close(x, ys[i], tolOf(p.fs[i] || p, ys[i])));
    if (ok) return { ok: true };
    let err = null; if (p.errs) for (const e of p.errs) { if (e[0].every((y, i) => close(xs[i], y, 1e-6))) { err = { mis: e[1], pre: e[2], k: e[3] }; break; } }
    return { ok: false, err };
  }
  return { bad: true };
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
