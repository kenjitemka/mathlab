/* Mathlab — хөдөлгүүр: оношилгоо, нөхөх замнал, шатлалтай тусламж, давтлага, сэдэл.
   Босго (2 дараалсан зөв, 3 алдаа, 1/3/7/21 хоног, сард 2400 г.м.) нь туршиж батлах САНАЛ, баталгаажсан дүрэм биш. */
(function () {
'use strict';
const MP = globalThis.MP; const E = MP.E = {};
const DAY = 864e5, now = () => Date.now();
E.RULES = { runUp: 2, minLv: 3, pkUp: 0.95, errReset: 3, gaps: [1, 3, 7, 21, 60], stackMax: 4, fastMs: 3000, month: 2400 };
/* Эзэмшлийн тооцоо (Bayesian Knowledge Tracing): түвшин бүрт «мэддэг болсон магадлал» pk-г хариулт бүрээр шинэчилнэ.
   Түвшин ахих нөхцөл: pk ≥ 0.95, тусламжгүй дараалсан 2+ зөв, тухайн түвшинд 3+ цэвэр зөв. Таах магадлал нь бодлогын төрлөөс хамаарна. */
const BK = { p0: 0.3, pReset: 0.15, T: 0.12, slip: 0.1 };
const guessOf = p => p.type === 'mc' && p.opts ? 1 / p.opts.length : 0.05;
function bkt(pk, ok, g) { const a = ok ? pk * (1 - BK.slip) : pk * BK.slip, b = ok ? (1 - pk) * g : (1 - pk) * (1 - g); const post = a / (a + b || 1); return Math.min(0.999, post + (1 - post) * BK.T); }
E.BK = BK;

/* ---------- бодлогын сан (тест/test.js-тэй ижил үүсгэлт) ---------- */
const cache = new Map();
E.bank = function (id, lv) {
  const key = id + '|' + lv; if (cache.has(key)) return cache.get(key);
  const sk = MP.byId[id], out = [], keys = new Set();
  for (let i = 0; i < MP.PER * 6 && out.length < MP.PER; i++) {
    let p; try { p = sk.g(new MP.R(MP.hash(id + '|' + lv + '|' + i)), lv); } catch (e) { continue; }
    if (!p) continue; const k = p.q + '|' + (p.fig || '') + (p.opts ? '|' + p.opts.map(o => o.h).sort().join('~') : '');
    if (keys.has(k)) continue; keys.add(k); p.id = id; p.lv = lv; p.ix = out.length; out.push(p);
  }
  cache.set(key, out); return out;
};
E.total = () => MP.skills.length * 3 * MP.PER; // дээд хязгаар; бодит тоо: test/test.js
function pickItem(pr, id, lv, filt) {
  const b = E.bank(id, lv); const sk = `${id}|${lv}`; pr.seen[sk] = pr.seen[sk] || [];
  const seen = new Set(pr.seen[sk]); let pool = b.filter((p, i) => !seen.has(i) && (!filt || filt(i)));
  if (!pool.length) { pr.seen[sk] = []; pool = b.filter((p, i) => !filt || filt(i)); }
  const p = pool[Math.floor(Math.random() * pool.length)]; pr.seen[sk].push(p.ix); if (pr.seen[sk].length > 120) pr.seen[sk].shift(); return p;
}
E.example = function (pr, id, lv, notIx) { const b = E.bank(id, lv); let p; for (let k = 0; k < 8; k++) { p = b[Math.floor(Math.random() * b.length)]; if (p.ix !== notIx) break; } return p; };

/* ---------- хадгалах ---------- */
const KEY = 'mathchin.v1';
E.fresh = () => ({ v: 1, profs: {}, cur: null, auth: { admin: null, teachers: [], salt: Math.random().toString(36).slice(2) }, set: { month: 2400, yr: {} }, promos: [], sess: null });
E.set = { month: 2400, yr: {} };
E.load = function () { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { } if (!s || s.v !== 1) s = E.fresh(); const f = E.fresh();
  s.auth = Object.assign(f.auth, s.auth || {}); s.set = Object.assign(f.set, s.set || {}); if (!('sess' in s)) s.sess = null;
  Object.values(s.profs || {}).forEach(p => { p.cnt = p.cnt || {}; if (p.tot == null) p.tot = (p.log || []).filter(l => l.ok && l.m !== 'd').length; if (!('pet' in p)) p.pet = null; if (!('pin' in p)) p.pin = null; if (!('ppin' in p)) p.ppin = null; });
  E.set = s.set; s.set.yr = s.set.yr || {}; s.promos = s.promos || [];
  return s; };
E.save = function (st) { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } };
E.newProf = function (name, gr, interests) {
  return { id: 'p' + now().toString(36) + Math.random().toString(36).slice(2, 5), name: String(name).slice(0, 30), gr, interests: interests || [], created: now(),
    sk: {}, seen: {}, stack: [], probe: null, cur: null, diags: [], dg: null, log: [], flags: [], refl: [], att: [], last: now(), cnt: {}, tot: 0, pet: null, pin: null, ppin: null, goal: { daily: 0, days: [] }, opt: {}, pts: 0, ptsAll: 0 };
};
const S = (pr, id) => (pr.sk[id] = pr.sk[id] || { st: 'new', lv: 1, run: 0, err: 0, n: 0, ok: 0, fails: 0, box: 0, due: 0, k: {}, mast: 0, pk: BK.p0, nl: 0 });
E.S = S;

/* ---------- хичээлийн жилийн хуваарь ----------
   Сэдвүүдийг хөтөлбөрийн кодын дарааллаар (4.1а → 4.1б → … → 4.4а) 9-р сарын 1-нээс 5-р сарын 31 хүртэлх
   хичээлийн хугацаанд жигд хуваарилна (өвлийн амралт 12/25–1/11 хасна). Энэ бол ОЙРОЛЦОО хуваарь: багш, админ
   анги бүрийн «одоо үзэж буй сэдэв»-ийг өөрөө тааруулж болно (E.set.yr). */
const Y = MP.Year = {};
const codeKey = c => { const m = /^(\d+)\.(\d+)(.*)$/.exec(c || ''); return m ? [+m[1], +m[2], m[3] || ''] : [99, 99, '']; };
const LISTS = {};
Y.list = gr => LISTS[gr] || (LISTS[gr] = MP.skills.map((k, i) => [k, i]).filter(([k]) => k.gr === gr && !k.el).sort((a, b) => { const x = codeKey(a[0].c), y = codeKey(b[0].c); return x[1] - y[1] || x[2].localeCompare(y[2], 'mn') || a[1] - b[1]; }).map(x => x[0]));
Y.ord = id => { const k = MP.byId[id]; return k ? Y.list(k.gr).indexOf(k) : 999; };
Y.span = t => { const d = new Date(t), y = d.getMonth() >= 5 ? d.getFullYear() : d.getFullYear() - 1; const a = new Date(y, 8, 1).getTime(), b = new Date(y + 1, 4, 31, 23).getTime();
  return { y, a, b, br: [[new Date(y, 11, 25).getTime(), new Date(y + 1, 0, 12).getTime()]] }; };
const teach = (S, t) => { const e = Math.min(Math.max(t, S.a), S.b); let x = e - S.a; S.br.forEach(([u, v]) => { x -= Math.max(0, Math.min(e, v) - Math.max(u, S.a)); }); return Math.max(0, x); };
Y.frac = t => { const S = Y.span(t); return teach(S, t) / teach(S, S.b); };
Y.dateAt = (S, f) => { const tot = teach(S, S.b), want = f * tot; let lo = S.a, hi = S.b; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (teach(S, m) < want) lo = m; else hi = m; } return hi; };
/* plan: {L, cur, frac, over, S} — cur: одоо үзэж буй сэдвийн индекс (-1: хичээлийн жил эхлээгүй) */
Y.plan = (gr, t) => { t = t || now(); const L = Y.list(gr), S = Y.span(t), f = teach(S, t) / teach(S, S.b), n = L.length; let cur = f <= 0 ? -1 : Math.min(n - 1, Math.floor(f * n)), over = false;
  const o = (E.set.yr || {})[gr]; if (o && L.some(k => k.id === o)) { cur = L.findIndex(k => k.id === o); over = true; }
  return { L, cur, frac: f, over, S, when: i => Y.dateAt(S, i / n) }; };
Y.MON = ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар'];
Y.mon = t => Y.MON[new Date(t).getMonth()];

/* ---------- оношилгоо: ангийн хөтөлбөрөөр (9-р сараас өнөөдрийг хүртэл үзсэн бүх сэдэв) ----------
   Сэдэв бүрт: Дунд түвшний 1 бодлого. Зөв → баттай. Буруу/«Мэдэхгүй» → Хялбар түвшний 1 бодлого:
   зөв → «бэхжүүлэх», буруу → «нөхөх» бөгөөд түүний суурь сэдвийг (өмнөх анги) мөн шалгана (2 шат хүртэл).
   Хичээлийн жил дөнгөж эхэлсэн бол (6-аас цөөн сэдэв) өмнөх ангийн бүх сэдвийг нэмж шалгана. */
E.diagStart = function (pr, opt) {
  opt = opt || {}; const Yp = Y.plan(pr.gr), L = Yp.L, upto = opt.all ? L.length - 1 : Yp.cur, q = [];
  const add = (k, why) => { if (k && !q.some(x => x.id === k.id)) q.push({ id: k.id, why, depth: 0, par: null, res: null, n: 0, ok: 0, ms: 0 }); };
  for (let i = 0; i <= upto; i++) add(L[i], 'gr');
  if (q.length < 6 && pr.gr > 3) Y.list(pr.gr - 1).forEach(k => add(k, 'prev'));
  if (!q.length) L.slice(0, 6).forEach(k => add(k, 'gr'));
  pr.dg = { v: 2, round: pr.diags.length, t0: now(), i: 0, items: 0, k: {}, read: 0, idk: 0, q, upto, all: !!opt.all };
  return E.diagNext(pr);
};
E.diagCur = pr => pr.dg && pr.dg.q[pr.dg.i];
E.diagNext = function (pr) {
  const d = pr.dg; if (!d || !d.q) return null;
  while (d.i < d.q.length && d.q[d.i].res) d.i++;
  if (d.i >= d.q.length) return null;
  const T = d.q[d.i], par = d.round % 2; // давтан оношилгоо өөр бодлого (тэгш/сондгой индекс)
  return pickItem(pr, T.id, T.n === 0 ? 2 : 1, i => i % 2 === par);
};
E.diagAnswer = function (pr, p, res, ms) {
  const d = pr.dg, T = d.q[d.i]; d.items++; T.n++; T.ms += Math.min(ms || 0, 300000);
  if (res.ok) T.ok++; else { const k = res.idk ? 'unk' : (res.err && res.err.k) || 'unk'; d.k[k] = (d.k[k] || 0) + 1; if (k === 'read') d.read++; if (res.idk) d.idk++; }
  pr.log.push({ t: now(), id: p.id, lv: p.lv, ok: !!res.ok, k: res.ok ? null : (res.idk ? 'unk' : res.err && res.err.k), m: 'd', ms, idk: !!res.idk });
  if (T.n === 1 && !res.ok) return { more: true };
  T.res = T.n === 1 ? 'ok' : res.ok ? 'weak' : 'gap';
  if (T.res === 'gap' && T.depth < 2) { const sk = MP.byId[T.id]; const pre = sk.p.map(x => MP.byId[x]).find(x => x && x.gr <= sk.gr && !x.el && !d.q.some(y => y.id === x.id));
    if (pre) d.q.splice(d.i + 1, 0, { id: pre.id, why: 'pre', depth: T.depth + 1, par: T.id, res: null, n: 0, ok: 0, ms: 0 }); }
  return { more: true, res: T.res, id: T.id };
};
E.diagProgress = pr => { const d = pr.dg; if (!d || !d.q) return 1; return d.q.filter(T => T.res).length / Math.max(1, d.q.length); };
E.diagFinish = function (pr) {
  const d = pr.dg, map = {}, ms = {}; d.q.forEach(T => { if (T.res) { map[T.id] = T.res; ms[T.id] = T.ms; } });
  const res = { t: now(), v: 2, round: d.round, items: d.items, k: d.k, read: d.read, idk: d.idk, gr: pr.gr, upto: d.upto, all: d.all, map, ms, q: d.q.map(T => ({ id: T.id, why: T.why, par: T.par, res: T.res })), st: {} };
  MP.DKEYS.forEach(s => { const inS = d.q.filter(T => T.res && MP.dOf(MP.byId[T.id].s) === s); let sec = pr.gr;
    if (inS.some(T => T.res !== 'ok' && MP.byId[T.id].gr === pr.gr)) sec = pr.gr - 1;
    inS.forEach(T => { const g = MP.byId[T.id].gr; if (T.res === 'gap' && g < pr.gr) sec = Math.min(sec, g - 1); });
    res.st[s] = { secure: Math.max(2, sec), top: pr.gr, gaps: inS.filter(T => T.res !== 'ok').map(T => T.id), n: inS.length }; });
  pr.diags.push(res); pr.dg = null; E.buildPath(pr); return res;
};

/* ---------- хувийн замнал ---------- */
E.buildPath = function (pr) {
  const r = pr.diags[pr.diags.length - 1]; if (!r) return;
  if (!r.map) { MP.skills.forEach(k => { if (k.gr > pr.gr) return; const sec = (r.st[MP.dOf(k.s)] || {}).secure || 2; const s = S(pr, k.id); if (k.gr <= sec && s.st === 'new') s.st = 'dp'; });
    Object.values(r.st).forEach(x => (x.gaps || []).forEach(id => { const s = S(pr, id); if (s.st === 'dp' || s.st === 'new') s.st = 'gap'; })); return; }
  MP.skills.forEach(k => { if (k.gr > pr.gr || k.el) return; const v = r.map[k.id]; const s = pr.sk[k.id];
    if (v === 'ok') { const x = S(pr, k.id); if (x.st === 'new' || x.st === 'gap') x.st = 'dp'; }
    else if (v === 'weak' || v === 'gap') { const x = S(pr, k.id); if (x.st !== 'mast' && x.st !== 'learn') { x.st = 'gap'; x.lv = 1; x.pk = BK.p0; x.nl = 0; } x.dg = v; }
    else if (k.gr < pr.gr && (!s || s.st === 'new')) S(pr, k.id).st = 'dp'; // өмнөх ангийн шалгаагүй сэдэв: баттай гэж үзнэ (алдвал суурь руу буухад дахин шалгагдана)
  });
};
const ORD = { N: 0, A: 1, G: 2, M: 2, S: 3 };
E.pathList = function (pr) {
  return MP.skills.filter(k => k.gr <= pr.gr && !k.el).filter(k => { const s = pr.sk[k.id]; return !s || s.st !== 'dp'; })
    .sort((a, b) => a.gr - b.gr || ((pr.sk[b.id] || {}).st === 'gap') - ((pr.sk[a.id] || {}).st === 'gap') || Y.ord(a.id) - Y.ord(b.id));
};
const okSt = st => st === 'mast' || st === 'dp' || st === 'ok';
E.ready = (pr, k) => k.p.every(q => !MP.byId[q] || MP.byId[q].gr > pr.gr || okSt((pr.sk[q] || {}).st));
E.okSt = okSt;
/* Санал болгох дараагийн алхам + бусад салбарын сонголт (сурагч өөрөө сонгоно) */
E.nextSteps = function (pr, n) {
  n = n || 3; if (pr.stack.length && pr.cur) return [MP.byId[pr.cur]].concat(E.pathList(pr).filter(k => k.id !== pr.cur && !okSt((pr.sk[k.id] || {}).st) && E.ready(pr, k) && MP.dOf(k.s) !== MP.dOf(MP.byId[pr.cur].s)).slice(0, n - 1));
  const todo = E.pathList(pr).filter(k => !okSt((pr.sk[k.id] || {}).st)); const ready = todo.filter(k => E.ready(pr, k));
  const out = []; const first = (pr.cur && MP.byId[pr.cur] && !okSt(S(pr, pr.cur).st)) ? MP.byId[pr.cur] : (ready[0] || todo[0]); if (!first) return out; out.push(first);
  for (const k of ready) { if (out.length >= n) break; if (!out.some(o => MP.dOf(o.s) === MP.dOf(k.s))) out.push(k); }
  return out;
};
E.due = pr => Object.keys(pr.sk).filter(id => pr.sk[id].st === 'mast' && pr.sk[id].due <= now());
/* Khan Academy-ийн 5 шат: 0 Эхлээгүй · 1 Туршсан · 2 Танил · 3 Чадварлаг · 4 Эзэмшсэн */
E.LVN = ['Эхлээгүй', 'Туршсан', 'Танил', 'Чадварлаг', 'Эзэмшсэн'];
E.mlevel = (pr, id) => { const s = pr.sk[id]; if (!s) return 0; if (s.st === 'mast') return 4; if (s.st === 'dp' || s.st === 'ok') return 3; if (s.st === 'gap' && !s.n) return s.dg === 'weak' ? 1 : 0; if (!s.n && s.st !== 'learn') return 0; return s.lv >= 3 ? 3 : s.lv === 2 ? 2 : 1; };
E.mpct = (pr, id) => { const s = pr.sk[id]; if (!s) return 0; if (s.st === 'mast' || s.st === 'dp' || s.st === 'ok') return 100; return Math.round(((s.lv - 1) + Math.min(1, (s.pk || BK.p0) / E.RULES.pkUp)) / 3 * 100); };
/* Цаг ба гацаа: сэдэв бүрт зарцуулсан хугацаа (нэг бодлого дээд тал нь 5 мин гэж тоолно), алдаа, тусламж */
const CAP = 300000;
E.timeStats = function (pr, since) {
  const o = {}; pr.log.forEach(l => { if (!l.id || (since && l.t < since)) return; const x = o[l.id] = o[l.id] || { id: l.id, ms: 0, n: 0, ok: 0, bad: 0, help: 0, les: 0, d: 0, idk: 0, k: {} };
    x.ms += Math.min(l.ms || 0, CAP); if (l.m === 't') { x.les++; return; } if (l.m === 'd') x.d++; x.n++;
    if (l.ok) { x.ok++; x.bad += l.try || 0; } else { x.bad++; if (l.idk || l.k === 'unk') x.idk++; } if (l.k) x.k[l.k] = (x.k[l.k] || 0) + 1; if (l.help) x.help++; });
  return Object.values(o).map(x => Object.assign(x, { avg: x.n ? x.ms / x.n : 0, acc: x.n ? Math.round(x.ok / (x.ok + x.bad || 1) * 100) : 0 })).sort((a, b) => b.ms - a.ms);
};
E.totalMs = (pr, since) => pr.log.reduce((a, l) => a + (!since || l.t >= since ? Math.min(l.ms || 0, CAP) : 0), 0);
/* Хаана гацаж байгааг шинжлэх: давамгай алдааны төрөл, удаашрал (өөрийнхөө дундаж хугацаанаас 1.8 дахин урт) */
E.insight = function (pr, id) {
  const L = pr.log.filter(l => l.id === id && l.m !== 't'); const c = {}; L.forEach(l => { if (!l.ok && l.k) c[l.k] = (c[l.k] || 0) + 1; });
  const top = Object.entries(c).filter(e => e[0] !== 'unk').sort((a, b) => b[1] - a[1])[0]; const ms = L.map(l => Math.min(l.ms || 0, CAP)); const avg = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0;
  const all = pr.log.filter(l => l.ok && l.m === 'l').map(l => Math.min(l.ms || 0, CAP)).sort((a, b) => a - b), med = all.length >= 8 ? all[all.length >> 1] : 40000;
  return { n: L.length, k: top ? top[0] : null, kN: top ? top[1] : 0, avg, med, slow: L.length >= 3 && avg > Math.max(60000, med * 1.8), idk: L.filter(l => l.idk || l.k === 'unk').length, les: pr.log.filter(l => l.id === id && l.m === 't').length };
};
E.award = (pr, n) => { pr.pts = (pr.pts || 0) + n; pr.ptsAll = (pr.ptsAll || 0) + n; return n; };
/* ---- Промо код: админ тухайн сард хүчинтэй код үүсгэнэ; хэрэглэгч бүр код бүрийг нэг л удаа ашиглана ---- */
const CA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
E.promoNorm = s => String(s || '').toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '');
E.monthKey = t => { const d = new Date(t == null ? Date.now() : t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
E.promoGen = () => { let x = ''; for (let i = 0; i < 6; i++) x += CA[Math.floor(Math.random() * 32)]; return 'ML-' + x; };
E.promoNew = (st, o) => { st.promos = st.promos || []; const code = E.promoNorm(o.code) || E.promoGen(), pts = Math.round(+o.pts), max = Math.max(0, Math.round(+o.max || 0));
  if (!/^[A-Z0-9][A-Z0-9-]{2,19}$/.test(code)) return { err: 'code' }; if (!(pts >= 1 && pts <= 1000)) return { err: 'pts' };
  if (st.promos.some(x => x.code === code)) return { err: 'dup' };
  const x = { code, pts, month: o.month || E.monthKey(), max, n: 0, on: true, t: Date.now() }; st.promos.unshift(x); return { promo: x }; };
E.promoRedeem = (st, p, code, now) => { const c = E.promoNorm(code), x = (st.promos || []).find(y => y.code === c); if (!c) return { err: 'empty' };
  if (!x || !x.on) return { err: 'invalid' }; const m = E.monthKey(now); if (x.month && x.month !== m) return { err: x.month < m ? 'expired' : 'early', month: x.month };
  p.promo = p.promo || {}; if (p.promo[c]) return { err: 'used' }; if (x.max && x.n >= x.max) return { err: 'full' };
  p.promo[c] = { t: now || Date.now(), pts: x.pts }; x.n++; E.award(p, x.pts); return { ok: true, pts: x.pts, code: c }; };
E.PTS = { clean: 10, ok: 5, review: 8, challenge: 15, levelup: 15, mastered: 40, diag: 50 };

/* ---------- дадлага: нэг бодлогын мөчлөг ----------
   Дүрэм: нэг төрлийн (нэг сэдвийн) бодлогод 3 удаа алдвал тухайн бүлгийн анхдагч руу буцна:
   Дунд/Хүнд түвшинд байвал «Хялбар» түвшнээс шинэ бодлогоор дахин эхэлнэ; «Хялбар» дээр 3 алдвал
   суурь (өмнөх) сэдэв рүү буулгаж, түүнийгээ эзэмшмэгц буцааж өргөнө. Бодлого бүр дотор: 1 дэх алдаа → зөвлөгөө,
   2 дахь → ижил төрлийн жишээ, 3 дахь → бүтэн бодолт + дахин ачаалах. */
const mKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
E.mKey = mKey;
const dKey = t => { const d = new Date(t); return mKey(t) + '-' + String(d.getDate()).padStart(2, '0'); };
E.dKey = dKey;
function solved(pr) { const k = mKey(now()); pr.cnt = pr.cnt || {}; pr.cnt[k] = (pr.cnt[k] || 0) + 1; pr.tot = (pr.tot || 0) + 1; pr.dc = pr.dc || {}; const d = dKey(now()); pr.dc[d] = (pr.dc[d] || 0) + 1;
  const ks = Object.keys(pr.dc); if (ks.length > 400) ks.sort().slice(0, ks.length - 400).forEach(x => delete pr.dc[x]); if (pr.pet) pr.pet.food = (pr.pet.food || 0) + 1; }
E.month = function (pr, target) {
  const d = new Date(now()), n = (pr.cnt || {})[mKey(d)] || 0, T = target || E.RULES.month, dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), day = d.getDate(), left = dim - day + 1;
  return { n, T, dim, day, left, pace: Math.max(0, Math.ceil((T - n) / left)), plan: Math.round(T * day / dim), pct: Math.min(1, n / T) };
};
E.start = function (pr, id) { if (pr.cur !== id) pr.stack = []; pr.cur = id; const s = S(pr, id); if (s.st === 'new' || s.st === 'gap' || s.st === 'dp') { s.st = 'learn'; s.lv = 1; } s.err = s.err || 0; pr.probe = null; return E.item(pr); };
E.challengeItem = function (pr) {
  const g = Math.min(12, pr.gr + 1); let c = MP.skills.filter(k => !k.el && k.gr === g && k.gr > pr.gr && E.ready(pr, k));
  if (!c.length) c = MP.skills.filter(k => !k.el && k.gr <= pr.gr && okSt((pr.sk[k.id] || {}).st));
  if (!c.length) c = MP.skills.filter(k => !k.el && k.gr === pr.gr);
  const k = c[Math.floor(Math.random() * c.length)]; const p = pickItem(pr, k.id, 3); p.mode = 'challenge'; return p;
};
E.item = function (pr, mode) {
  if (mode === 'review') { const due = E.due(pr); if (!due.length) return null; const id = due[Math.floor(Math.random() * due.length)]; const p = pickItem(pr, id, Math.random() < 0.5 ? 2 : 3); p.mode = 'review'; return p; }
  if (mode === 'challenge') return E.challengeItem(pr);
  if (!pr.cur) return null; const s = S(pr, pr.cur); const p = pickItem(pr, pr.cur, s.lv); p.mode = 'learn';
  p.fade = 0; if (pr.fade && pr.fade.id === pr.cur && pr.fade.n > 0) { p.fade = pr.fade.n; pr.fade.n--; } // онолын хичээлийн дараах «хагас бодсон» жишээ (2 → 1 → 0 алхам)
  return p;
};
/* it = {p, tries, help, t0}; res = MP.check(...) эсвэл {idk:true}. Буцаах: { act, ... } */
E.answer = function (pr, it, res) {
  const p = it.p, id = p.id, s = S(pr, id), ms = now() - it.t0, R = E.RULES; pr.last = now();
  if (res.ok) {
    pr.log.push({ t: now(), id, lv: p.lv, ok: true, try: it.tries, help: it.help, m: p.mode[0], ms }); if (pr.log.length > 4000) pr.log.splice(0, 500);
    s.n++; s.ok++; solved(pr); const clean = it.tries === 0 && it.help === 0 && !p.fade; const note = it.tries > 0 ? 'fix' : it.help > 0 ? 'help' : null;
    if (p.mode === 'review') { s.box = Math.min(s.box + 1, R.gaps.length - 1); s.due = now() + R.gaps[s.box] * DAY; return { act: 'ok', note, review: true, clean, pts: E.award(pr, E.PTS.review) }; }
    if (p.mode === 'challenge') return { act: 'ok', note, challenge: true, clean, pts: E.award(pr, E.PTS.challenge) };
    const g = guessOf(p); if (s.pk == null) s.pk = BK.p0;
    if (clean) { s.run++; s.nl = (s.nl || 0) + 1; s.pk = bkt(s.pk, true, g); } else { s.pk = Math.min(0.999, s.pk + (1 - s.pk) * BK.T * (it.tries ? 1 : 0.5)); }
    if (it.help > 1) s.run = 0; s.fails = 0; let pts = E.award(pr, clean ? E.PTS.clean : E.PTS.ok);
    if (clean && s.run >= R.runUp && s.pk >= R.pkUp && s.nl >= R.minLv) {
      s.run = 0; s.err = 0; s.nl = 0; if (s.lv < 3) { s.lv++; s.pk = BK.p0; pts += E.award(pr, E.PTS.levelup); return { act: 'levelup', lv: s.lv, note, clean, pts }; }
      s.st = 'mast'; s.mast = now(); s.box = 0; s.due = now() + R.gaps[0] * DAY; unflag(pr, id); pts += E.award(pr, E.PTS.mastered);
      if (pr.stack.length) { const back = pr.stack.pop(); pr.cur = back; const b = S(pr, back); b.fails = 0; b.lv = 1; b.run = 0; b.err = 0; b.pk = BK.p0; b.nl = 0; return { act: 'mastered', back, note, clean, pts }; }
      pr.cur = null; return { act: 'mastered', note, clean, pts };
    }
    return { act: 'ok', note, clean, pts, pk: s.pk };
  }
  // буруу эсвэл «Мэдэхгүй» — хоёулаа «алдаа» гэж тоологдоно
  it.tries++; const err = res.err || null; const k = res.idk ? 'unk' : (err && err.k) || 'unk';
  if (!res.idk) s.k[k] = (s.k[k] || 0) + 1; else it.help++;
  const fast = !res.idk && ms < R.fastMs;
  if (p.mode === 'review') {
    if (it.tries < 2) return { act: 'hint', err, k };
    s.box = 0; s.st = 'learn'; s.lv = 1; s.run = 0; s.err = 0; s.pk = BK.p0; s.nl = 0; logFail(pr, p, k, it, ms); return { act: 'reveal', err, k, relearn: true };
  }
  if (p.mode === 'challenge') { if (it.tries < 2) return { act: 'hint', err, k }; logFail(pr, p, k, it, ms); return { act: 'reveal', err, k, challenge: true }; }
  s.err = (s.err || 0) + 1; if (it.tries === 1) { if (s.pk == null) s.pk = BK.p0; s.pk = bkt(s.pk, false, guessOf(p)); s.nl = 0; }
  if (s.err >= R.errReset) {
    logFail(pr, p, k, it, ms); s.n++; s.fails++; s.run = 0; s.err = 0;
    const recent = pr.log.slice(-12).filter(l => !l.ok && l.k === k && l.id === id).length;
    if (s.fails >= 3 || recent >= 3) flag(pr, id, s.fails >= 3 ? 'Олон удаа гацсан' : k === 'unk' ? 'Дараалан буруу эсвэл «Мэдэхгүй»' : `Нэг төрлийн алдаа давтагдаж байна: ${MP.K[k]}`);
    if (s.lv > 1) { s.lv = 1; s.pk = BK.pReset; s.nl = 0; pr.fade = { id, n: 2 }; return { act: 'reset', err, k, lv: 1, lesson: id }; }
    const pre = pickPre(pr, id, err);
    if (pre && pr.stack.length < R.stackMax) { pr.stack.push(id); pr.cur = pre; const q = S(pr, pre); q.st = 'learn'; q.lv = 1; q.run = 0; q.err = 0; q.pk = BK.pReset; q.nl = 0; pr.fade = { id: pre, n: 2 }; flag(pr, id, 'Хялбар түвшинд 3 алдаад суурь сэдэв рүү буцсан'); return { act: 'reset', err, k, down: pre, lesson: pre }; }
    s.pk = BK.pReset; s.nl = 0; pr.fade = { id, n: 2 }; flag(pr, id, 'Хялбар түвшинд 3 удаа алдсан'); return { act: 'reset', err, k, lv: 1, stuck: true, lesson: id };
  }
  if (it.tries === 1) return { act: 'hint', err, k, fast, left: R.errReset - s.err };
  if (it.tries === 2) return { act: 'example', err, k, ex: E.example(pr, id, p.lv, p.ix), left: R.errReset - s.err };
  logFail(pr, p, k, it, ms); s.n++; s.run = 0; return { act: 'reveal', err, k };
};
function pickPre(pr, id, err) {
  const sk = MP.byId[id]; const cand = [];
  if (err && err.pre && MP.byId[err.pre] && MP.byId[err.pre].gr <= sk.gr) cand.push(err.pre);
  sk.p.forEach(q => { if (MP.byId[q] && MP.byId[q].gr <= pr.gr) cand.push(q); });
  return cand.find(q => { const st = (pr.sk[q] || {}).st; return st !== 'mast' && st !== 'ok' && !pr.stack.includes(q) && q !== pr.cur; }) || null;
}
function logFail(pr, p, k, it, ms) { pr.log.push({ t: now(), id: p.id, lv: p.lv, ok: false, k, try: it.tries, help: it.help, m: p.mode[0], ms, idk: !!it.idk }); if (pr.log.length > 4000) pr.log.splice(0, 500); }
function unflag(pr, id) { pr.flags.forEach(f => { if (f.id === id && !f.done) { f.done = true; f.auto = now(); } }); } // сэдвээ эзэмшвэл дохио өөрөө хаагдана
E.openFlags = pr => pr.flags.filter(f => !f.done && !okSt((pr.sk[f.id] || {}).st));
function flag(pr, id, why) { const f = pr.flags.find(x => x.id === id && !x.done); if (f) { f.t = now(); f.why = why; return; } pr.flags.push({ id, why, t: now(), done: false }); }

/* ---------- сэдлийн дохио, долоо хоногийн харьцуулалт ---------- */
E.signals = function (pr) {
  const L = pr.log.slice(-10), out = [];
  if (L.length >= 5 && L.filter(l => !l.ok && l.ms < E.RULES.fastMs).length >= 3) out.push('fast');
  if (L.length >= 4 && L.slice(-4).every(l => !l.ok)) out.push('stuck');
  if (L.filter(l => l.idk).length >= 4) out.push('idk');
  if (pr.log.length && now() - pr.last > 7 * DAY) out.push('away');
  return out;
};
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const weekStart = t => { const d = new Date(dayStart(t)); const w = (d.getDay() + 6) % 7; return d.getTime() - w * DAY; };
E.dayStart = dayStart; E.weekStart = weekStart;
E.today = pr => pr.log.filter(l => l.t >= dayStart(now()) && l.m !== 'd' && l.m !== 't').length;
E.week = function (pr, off) {
  const a = weekStart(now()) - (off || 0) * 7 * DAY, b = a + 7 * DAY; const L = pr.log.filter(l => l.t >= a && l.t < b && l.m !== 'd' && l.m !== 't');
  const first = L.filter(l => l.ok && !l.try && !l.help).length; const done = L.length; const days = new Set(L.map(l => dayStart(l.t))).size;
  const mast = Object.values(pr.sk).filter(s => s.mast >= a && s.mast < b).length; const help = L.filter(l => l.help).length;
  return { done, first, acc: done ? Math.round(first / done * 100) : 0, days, mast, help };
};
E.errProfile = function (pr) { const c = {}; pr.log.filter(l => !l.ok && l.k).slice(-200).forEach(l => { c[l.k] = (c[l.k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
E.retention = function (pr) { const L = pr.log.filter(l => l.m === 'r'); const ok = L.filter(l => l.ok && !l.try).length; return { n: L.length, ok }; };
})();
/* санг хадгалахгүйгээр тоолох (Сан хуудас) */
MP.E.count = function (id, lv) { const sk = MP.byId[id], keys = new Set(); for (let i = 0; i < MP.PER * 6 && keys.size < MP.PER; i++) { let p; try { p = sk.g(new MP.R(MP.hash(id + '|' + lv + '|' + i)), lv); } catch (e) { continue; } if (p) keys.add(p.q + '|' + (p.fig || '') + (p.opts ? '|' + p.opts.map(o => o.h).sort().join('~') : '')); } return keys.size; };
