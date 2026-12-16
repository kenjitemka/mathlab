/* Mathlab — хөдөлгүүр: оношилгоо, нөхөх замнал, шатлалтай тусламж, давтлага, сэдэл.
   Босго (2 дараалсан зөв, 3 алдаа, 1/3/7/21 хоног, өдрийн шугам 20/30 г.м.) нь туршиж батлах САНАЛ, баталгаажсан дүрэм биш. */
(function () {
'use strict';
const MP = globalThis.MP; const E = MP.E = {};
const DAY = 864e5, now = () => Date.now();
E.RULES = { minLv: 3, runUp: 2, win: 6, drop: 3, wMax: 10, pkUp: 0.95, boost: 3, gaps: [1, 3, 7, 21, 60], mixPer: 3, mixNonMc: 2, stackMax: 4, fastMs: 3000,
  // Merge of the item-based rules (origin/dev_era, decisions.md A1-A8) with Step 8/9 (dev_era). Levelling is the item rule
  // described below. Progress weights (honest %): Эзэмшсэн wMast, Чадварлаг wProf, diagnosed (dp, «оношилгоогоор») wDp,
  // in practice (lv - 1) / 3 * wProf; a 'dp' or 'ok' saved by a build without these weights keeps wLegacy (grandfathered).
  // Calendar days are counted in Asia/Ulaanbaatar (UTC+8, no DST): tzMin minutes east of UTC.
  // revCap review items in a rolling revWin; ncMax items in a row at one level with no clean solve -> teacher flag + lesson
  // offer; stuckN items on one skill with no new best level -> worked example opens, prerequisite, «Тусламж хэрэгтэй» flag;
  // autoEx: up to this grade the theory lesson opens by itself after a level drop (E.autoEx below is the separate
  // worked-example rule for grades 3-6).
  wMast: 1, wProf: 0.8, wDp: 0.8, wLegacy: 1, tzMin: 480, revCap: 6, revWin: 20 * 36e5, ncMax: 6, stuckN: 40, autoEx: 4,
  // Step 9 (goals and play economy; the 2400-a-month goal is retired). line: [highest grade, problems] daily finish line for
  // grades 3-6 (counts correctly solved items, Asia/Ulaanbaatar days). wkChoices/wkDef: weekly minutes a grade 7-12 student
  // may pick and the default. idleCap: at most this many ms count per answer (idle gaps are capped, not summed).
  // sessMin: solved items that make a day a practice session; awDays / awUps: practice days and skills moved that make a
  // week active; awKeep: weeks of detail kept (older active weeks fold into one counter). wkMore: extra weekly-minutes choice for
  // grades 11-12. A week is only CREDITED (counted, celebrated once) when it is active, its number is above act.b (the last credited
  // week), it holds >= awMs of active answer time and >= awGap passed since the previous credit on the monotonic answer clock act.t. Games cost play / maths points
  // in grades 3-6 and teen points in grades 7-12; playCap capped plays a day.
  line: [[4, 20], [6, 30]], wkChoices: [30, 60, 90, 120], wkDef: 60, idleCap: 180000, sessMin: 3, awDays: 3, awUps: 1, awKeep: 104, wkMore: 150, awMs: 180000, awGap: 2 * DAY,
  play: 80, maths: 40, teen: 100, playCap: 3 };
/* Levelling counts ITEMS, not attempts (decisions.md A1-A3). Each finished learn item at the current level leaves one mark
   in the window s.w: 'c' clean (first attempt, no hint, no faded steps), 'a' assisted (correct after a hint, or shown after
   «Мэдэхгүй» without a wrong answer), 'x' missed (at least one wrong answer; 3 wrong attempts on one item are still one 'x').
   Hints, «Мэдэхгүй» and format errors (MP.check res.bad never reaches E.answer) are never a miss.
   Up: >= minLv 'c' marks in the window and the last runUp marks are 'c' (one miss does not reset progress).
   Down: drop marks 'x' among the last win marks -> exactly one level down; at L1 the prerequisite path instead.
   BKT pk is still updated for the parent and teacher views but no longer gates a level-up, so E.need is exact. */
const BK = { p0: 0.3, pReset: 0.15, T: 0.12, slip: 0.1 };
const guessOf = p => p.type === 'mc' && p.opts ? 1 / p.opts.length : 0.05;
function bkt(pk, ok, g) { const a = ok ? pk * (1 - BK.slip) : pk * BK.slip, b = ok ? (1 - pk) * g : (1 - pk) * (1 - g); const post = a / (a + b || 1); return Math.min(0.999, post + (1 - post) * BK.T); }
E.BK = BK;

/* ---------- бодлогын сан (тест/test.js-тэй ижил үүсгэлт) ---------- */
const cache = new Map();
E.bank = function (id, lv) {
  if (MP.skId(id) !== id) return []; // unknown, aliased or hostile id: no items (callers get null, never a throw)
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
  const b = E.bank(id, lv); if (!b.length) return null; const sk = `${id}|${lv}`; pr.seen[sk] = pr.seen[sk] || [];
  const seen = new Set(pr.seen[sk]); let pool = b.filter((p, i) => !seen.has(i) && (!filt || filt(i)));
  if (!pool.length) { pr.seen[sk] = []; pool = b.filter((p, i) => !filt || filt(i)); }
  const p = pool[Math.floor(Math.random() * pool.length)]; pr.seen[sk].push(p.ix); if (pr.seen[sk].length > 120) pr.seen[sk].shift(); return p;
}
E.example = function (pr, id, lv, notIx) { const b = E.bank(id, lv); if (!b.length) return null; let p; for (let k = 0; k < 8; k++) { p = b[Math.floor(Math.random() * b.length)]; if (p.ix !== notIx) break; } return p; };

/* ---------- хадгалах ---------- */
/* Saved-data contract (see test/fixtures): one key, top-level `v: 1` (never bumped, older builds check it) and `sv`, the
   schema revision. Anything we cannot read is copied to a backup key and the original is never overwritten until the
   user explicitly chooses "start fresh" on the recovery screen. */
const KEY = 'mathchin.v1', BAK = KEY + '.bak-', BAK_MAX = 3;
E.KEY = KEY; E.BAK = BAK;
E.SV = 1; // current schema revision; E.MIGR[i] upgrades sv i -> i+1
// set.month (the retired 2400-a-month goal) stays stored so older builds can still read the data; nothing reads it any more.
E.fresh = () => ({ v: 1, profs: {}, cur: null, auth: { admin: null, teachers: [], salt: Math.random().toString(36).slice(2) }, set: { month: 2400, yr: {} }, sess: null, sv: E.SV });
E.set = { month: 2400, yr: {} };
// I/O health shared with the UI: fail = null | 'quota' | 'denied' | 'error' | 'stale' | 'locked'; last = last string read or written.
E.io = { fail: null, err: null, last: null, stale: false, evicted: 0, unsaved: false };
// evicted: backups dropped under quota pressure since load; unsaved: the last E.save attempt failed, so memory holds work
// that is not in storage (the UI must offer a download before it reloads).
E.recovery = null; // { why: 'parse'|'shape'|'version'|'invalid', bak: key|null, size } while the stored blob could not be read

const isObj = x => x != null && typeof x === 'object' && !Array.isArray(x);
const fin = x => typeof x === 'number' && isFinite(x);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const BADK = ['__proto__', 'constructor', 'prototype'];
// Drop own keys that could re-point a prototype when the object is later merged or assigned.
function scrub(o, fx) { BADK.forEach(k => { if (own(o, k)) { delete o[k]; fx.n++; } }); return o; }
// Assign only safe own keys (Object.assign would invoke the __proto__ setter).
function safeAssign(t, s) { if (isObj(s)) Object.keys(s).forEach(k => { if (!BADK.includes(k)) t[k] = s[k]; }); return t; }
// Coerce o[k] to a finite number. Missing -> default (a backfill, not counted as a repair); wrong type -> repaired.
function numF(o, k, d, min, max, fx) {
  const v = o[k]; if (v === undefined) { o[k] = d; return; }
  let n = fin(v) ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; if (!isFinite(n)) n = d;
  if (min != null && n < min) n = min; if (max != null && n > max) n = max; if (n !== v) { o[k] = n; fx.n++; }
}
const numOpt = (o, k, d, min, max, fx) => { if (k in o) numF(o, k, d, min, max, fx); };
function strF(o, k, d, max, fx, nullable) {
  const v = o[k]; if (v === undefined) { o[k] = d; return; } if (nullable && v === null) return;
  let s = typeof v === 'string' ? v : fin(v) ? String(v) : d; if (s === undefined) s = ''; if (s != null && max && s.length > max) s = s.slice(0, max); if (s !== v) { o[k] = s; fx.n++; }
}
// Optional string field: left alone when absent; a non-string becomes its String() (numbers) or the default.
function strOpt(o, k, d, max, fx) { if (!(k in o) || o[k] === null) return; strF(o, k, d, max, fx); }
const boolOpt = (o, k, fx) => { if (k in o && typeof o[k] !== 'boolean') { o[k] = !!o[k]; fx.n++; } };
function arrF(o, k, keep, fx, map) {
  const v = o[k]; if (v === undefined) { o[k] = []; return; } if (!Array.isArray(v)) { o[k] = []; fx.n++; return; }
  const out = v.filter(keep); if (out.length !== v.length) { o[k] = out; fx.n++; }
  if (map) o[k].forEach((x, i) => { const y = map(x); if (y !== x) { o[k][i] = y; fx.n++; } });
}
function objF(o, k, d, fx) { const v = o[k]; if (v === undefined) { o[k] = d; return; } if (!isObj(v)) { o[k] = d; fx.n++; return; } scrub(v, fx); }
// Map of finite numbers (cnt, dc, pet.best): bad values are coerced or removed.
function numMap(m, fx) { Object.keys(m).forEach(k => { const v = m[k]; if (fin(v)) return; const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; if (isFinite(n)) m[k] = n; else delete m[k]; fx.n++; }); }

/* Profile normaliser: known fields get their type back (coerced, or reset to the E.newProf default), missing E.newProf
   fields are backfilled, unknown fields are kept untouched. Healthy data is left byte-for-byte identical. Never throws
   on field contents; fx.n counts repairs (backfills are not repairs). Used on load and on import. */
const PCODE = /^[A-Z0-9][A-Z0-9-]{2,19}$/, PMON = /^\d{4}-(0[1-9]|1[0-2])$/; // promo code and month key shapes (E.promoNew)
const SKN = { lv: [1, 1, 3], run: [0, 0], err: [0, 0], n: [0, 0], ok: [0, 0], fails: [0, 0], box: [0, 0, 4], due: [0, 0], mast: [0, 0] };
const SKST = ['new', 'learn', 'gap', 'dp', 'ok', 'mast'];
const WM = ['c', 'a', 'x']; // window marks: clean, assisted, missed
E.normProf = function (p, key, fx) {
  fx = fx || { n: 0 }; if (!isObj(p)) return null; scrub(p, fx); const t = now();
  if (typeof p.id !== 'string' || !p.id) { p.id = typeof key === 'string' ? key : 'p' + t.toString(36); fx.n++; }
  strF(p, 'name', 'Сурагч', 30, fx);
  if (!MP.GRADES.includes(p.gr)) { const g = Math.round(Number(p.gr)); p.gr = MP.GRADES.includes(g) ? g : g > 12 ? 12 : 3; fx.n++; }
  arrF(p, 'interests', x => typeof x === 'string', fx);
  const L0 = Array.isArray(p.log) ? p.log.filter(isObj) : [];
  numF(p, 'created', L0.length && fin(L0[0].t) ? L0[0].t : t, 0, null, fx);
  objF(p, 'sk', {}, fx);
  Object.keys(p.sk).forEach(id => { if (!normSk(p.sk[id], fx)) { delete p.sk[id]; fx.n++; } });
  objF(p, 'seen', {}, fx); Object.keys(p.seen).forEach(k => { if (!Array.isArray(p.seen[k])) { delete p.seen[k]; fx.n++; } });
  arrF(p, 'stack', x => typeof x === 'string', fx);
  if (!('probe' in p)) p.probe = null;
  if (p.cur === undefined) p.cur = null; // any other non-live value is parked by skIds below
  arrF(p, 'diags', isObj, fx); p.diags.forEach(d => { scrub(d, fx); ['t', 'v', 'round', 'items', 'read', 'idk', 'gr', 'upto'].forEach(k => { if (d[k] !== null) numOpt(d, k, 0, null, null, fx); }); if ('k' in d && !isObj(d.k)) { d.k = {}; fx.n++; } });
  if (p.dg === undefined) p.dg = null; else if (p.dg !== null && !isObj(p.dg)) { p.dg = null; fx.n++; }
  arrF(p, 'log', isObj, fx); p.log.forEach(l => { numF(l, 't', 0, 0, null, fx); numOpt(l, 'ms', 0, 0, null, fx); });
  // flags / refl / att reach the teacher board: every field a view prints gets its type back (H1).
  arrF(p, 'flags', f => isObj(f) && typeof f.id === 'string', fx); p.flags.forEach(f => { scrub(f, fx); strOpt(f, 'why', '', 200, fx); numOpt(f, 't', 0, 0, null, fx); numOpt(f, 'auto', 0, 0, null, fx); boolOpt(f, 'done', fx); });
  arrF(p, 'refl', isObj, fx); p.refl.forEach(r => { scrub(r, fx); numOpt(r, 't', 0, 0, null, fx); strOpt(r, 'id', '', 40, fx); strOpt(r, 'txt', '', 500, fx); });
  arrF(p, 'att', isObj, fx); p.att.forEach(a => { scrub(a, fx); numOpt(a, 't', 0, 0, null, fx); numOpt(a, 'round', 0, 0, null, fx); if (!('a' in a)) return; if (!Array.isArray(a.a)) { a.a = []; fx.n++; return; }
    a.a.forEach((v, i) => { const y = v == null || typeof v === 'string' ? v : fin(v) ? String(v) : null; if (y !== v) { a.a[i] = y; fx.n++; } }); });
  numF(p, 'last', L0.length && fin(L0[L0.length - 1].t) ? L0[L0.length - 1].t : t, 0, null, fx);
  objF(p, 'cnt', {}, fx); numMap(p.cnt, fx);
  if (p.tot === undefined || p.tot === null) p.tot = p.log.filter(l => l.ok && l.m !== 'd').length; else numF(p, 'tot', 0, 0, null, fx);
  if (p.pet === undefined) p.pet = null; else if (p.pet !== null && !isObj(p.pet)) { p.pet = null; fx.n++; } else if (p.pet && MP.Pet) MP.Pet.fix(p.pet, fx);
  strF(p, 'pin', null, 0, fx, true); strF(p, 'ppin', null, 0, fx, true);
  objF(p, 'goal', { daily: 0, days: [] }, fx); numF(p.goal, 'daily', 0, 0, null, fx); if (!Array.isArray(p.goal.days)) { if (p.goal.days !== undefined) fx.n++; p.goal.days = []; }
  objF(p, 'opt', {}, fx);
  numF(p, 'pts', 0, 0, null, fx); numF(p, 'ptsAll', 0, 0, null, fx);
  // Fields added lazily elsewhere: never backfilled, only repaired when present with the wrong type.
  numOpt(p, 'mile', 0, 0, null, fx); numOpt(p, 'fs', 1, 0.5, 3, fx);
  if ('badges' in p) arrF(p, 'badges', x => typeof x === 'string', fx);
  if ('dc' in p) { objF(p, 'dc', {}, fx); numMap(p.dc, fx); }
  ['theme', 'g', 'gmail'].forEach(k => { if (k in p && typeof p[k] !== 'string') { delete p[k]; fx.n++; } });
  // Mixed review run of the day (E.challengeItems): { d: day key, q: [[id, lv, ix]], r: [0|1 first-attempt results], done }.
  if ('mix' in p && !mixOk(p.mix)) { delete p.mix; fx.n++; }
  // Redeemed promo codes (E.promoRedeem): { CODE: { t, pts } }; added lazily, never backfilled.
  if ('promo' in p) { objF(p, 'promo', {}, fx); Object.keys(p.promo).forEach(c => { const r = p.promo[c]; if (!PCODE.test(c) || !isObj(r)) { delete p.promo[c]; fx.n++; return; } scrub(r, fx); numF(r, 't', 0, 0, null, fx); numF(r, 'pts', 0, 0, 1000, fx); }); }
  ['snd', 'demo'].forEach(k => { if (k in p && typeof p[k] !== 'boolean') { p[k] = !!p[k]; fx.n++; } });
  if ('fade' in p && p.fade !== null && !isObj(p.fade)) { p.fade = null; fx.n++; }
  if ('logAgg' in p) { if (!isObj(p.logAgg)) { delete p.logAgg; fx.n++; } else { scrub(p.logAgg, fx); Object.keys(p.logAgg).forEach(k => { const r = p.logAgg[k];
    if (!Array.isArray(r) || r.length !== 10 || !r.slice(0, 9).every(fin) || !isObj(r[9])) { delete p.logAgg[k]; fx.n++; } }); } }
  if ('act' in p) normAct(p, fx);
  if ('wg' in p) { const v = Number(p.wg), g = fin(v) ? Math.min(p.gr >= 11 ? E.RULES.wkMore : 120, Math.max(30, Math.round(v / 30) * 30)) : E.RULES.wkDef; if (g !== p.wg) { p.wg = g; fx.n++; } }
  boolOpt(p, 'gon', fx); boolOpt(p, 'goff', fx); boolOpt(p, 'hoff', fx); // hoff: a parent or teacher hid the pet's hunger meter (Step 15)
  boolOpt(p, 'doff', fx); // doff: a parent or teacher switched item drops off (Step 16)
  skIds(p, fx);
  return p;
};
// Step 9 activity record (pr.act), present only after the first answer: { w: { "<Ulaanbaatar week>": { n: [7], pl: [7], u, ms, s, c } }, o, b, t, l }; pl = plays a day (not `g`: E.strip drops keys named g), c = week credited.
// Hostile or malformed values are clamped; at most awKeep weeks stay (older active weeks are folded into `o`).
const WKEY = /^(0|[1-9]\d{0,5})$/;
function sevenF(r, f, max, fx) {
  const a = Array.isArray(r[f]) ? r[f] : null, out = [0, 1, 2, 3, 4, 5, 6].map(i => { const v = a ? a[i] : 0, n = fin(v) ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : 0; return isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0; });
  if (!a || a.length !== 7 || out.some((x, i) => x !== a[i])) { r[f] = out; fx.n++; }
}
function normAct(p, fx) {
  const A = p.act; if (!isObj(A)) { delete p.act; fx.n++; return; } scrub(A, fx);
  numOpt(A, 'o', 0, 0, 10000, fx); ['b', 't', 'l'].forEach(k => numOpt(A, k, 0, 0, 8.64e15, fx)); const cur = ubWeek(now()); if (!isObj(A.w)) { if ('w' in A) fx.n++; A.w = {}; } scrub(A.w, fx);
  Object.keys(A.w).forEach(k => { const r = A.w[k]; if (!WKEY.test(k) || !isObj(r) || +k > cur + 1) { delete A.w[k]; fx.n++; return; } scrub(r, fx);
    sevenF(r, 'n', 5000, fx); sevenF(r, 'pl', 50, fx); numF(r, 'c', 0, 0, 1, fx); r.c = r.c >= 1 ? 1 : 0; numF(r, 'u', 0, 0, 1000, fx); numF(r, 'ms', 0, 0, 7 * DAY, fx); if ('s' in r) strF(r, 's', '', 40, fx); });
  const ks = Object.keys(A.w).sort((a, b) => a - b).filter(k => +k < cur); // the current week is never folded or evicted
  if (Object.keys(A.w).length > E.RULES.awKeep) { ks.slice(0, Object.keys(A.w).length - E.RULES.awKeep).forEach(k => { if (recCredited(A.w[k])) A.o = Math.min(10000, (fin(A.o) ? A.o : 0) + 1); delete A.w[k]; }); fx.n++; }
}
const mixOk = m => isObj(m) && typeof m.d === 'string' && Array.isArray(m.q) && m.q.length <= 12 && m.q.every(x => Array.isArray(x) && x.length === 3 && MP.skId(x[0]) === x[0] && (x[1] === 2 || x[1] === 3) && Number.isInteger(x[2]) && x[2] >= 0)
  && Array.isArray(m.r) && m.r.length <= m.q.length && m.r.every(x => x === 0 || x === 1) && (!('done' in m) || typeof m.done === 'boolean');
// One stored skill state: type repairs in place; false when it is not an object at all (the caller drops it).
function normSk(s, fx) {
  if (!isObj(s)) return false; scrub(s, fx);
  if (!SKST.includes(s.st)) { s.st = 'new'; fx.n++; }
  Object.keys(SKN).forEach(k => numF(s, k, SKN[k][0], SKN[k][1], SKN[k][2], fx)); numOpt(s, 'pk', BK.p0, 0, 1, fx); numOpt(s, 'nl', 0, 0, null, fx);
  // Optional fields, created lazily by E.answer (never backfilled here, so saved data written by an older build stays byte
  // for byte; see wOf for how a missing window is derived from the old counters). w: window marks 'c' / 'a' / 'x'. A window
  // saved by the unreleased Step 8 build (0 = solved, 1 = missed) is read as 'a' / 'x' (counted as a repair).
  if ('w' in s) { if (!Array.isArray(s.w)) { s.w = []; fx.n++; } else { const v = s.w.map(x => (x === 1 ? 'x' : x === 0 ? 'a' : x)).filter(x => WM.includes(x)).slice(-E.RULES.wMax); if (v.length !== s.w.length || v.some((x, i) => x !== s.w[i])) { s.w = v; fx.n++; } } }
  numOpt(s, 'okT', 0, 0, null, fx); numOpt(s, 'mk', 0, 0, E.RULES.boost, fx); numOpt(s, 'rm', 0, 0, null, fx); numOpt(s, 'dn', 0, 0, 1, fx);
  // Step 8 fields kept readable: nc/ng/hi stuck counters, dv diagnosis marker; rv/lg/rl/rs are no longer written.
  numOpt(s, 'rv', 0, 0, null, fx); ['nc', 'ng', 'rl', 'lg', 'hi', 'dv'].forEach(k => numOpt(s, k, 0, 0, null, fx));
  if ('rs' in s && !(isObj(s.rs) && fin(s.rs.d) && fin(s.rs.n) && Array.isArray(s.rs.ok) && s.rs.ok.every(x => typeof x === 'string'))) { delete s.rs; fx.n++; }
  // The unreleased Step 8 build stored Чадварлаг as st 'mast' with rv 0 (no lg): it is Чадварлаг ('ok') under the merged rules.
  if (s.st === 'mast' && s.rv === 0 && s.lg !== 1) { s.st = 'ok'; if (!fin(s.okT) || !s.okT) s.okT = fin(s.mast) && s.mast > 0 ? s.mast : 1; delete s.rv; delete s.rs; fx.n++; }
  if (!isObj(s.k)) { if (s.k !== undefined) fx.n++; s.k = {}; }
  return true;
}

/* Skill-id migration (Step 5, CTO H4; rules for ids in core.js next to MP.ALIAS). Runs on every load and import, after
   the repairs above. A profile whose ids are all live is left byte for byte (no `orphans` field is added).
   - Aliased ids are rewritten to the live id wherever a profile stores one: sk keys, cur, stack, fade, log, flags, refl,
     diags (q id/par, map and ms keys, st gaps), dg.q, logAgg keys; set.yr in E.normState. `seen` keys are left alone
     (bank indices of the old id mean nothing for the new one, and nothing reads them).
   - Merge rule when the old and the live id both hold a state: the stronger state is kept whole (status rank
     new < gap < learn < dp < ok < mast, then level, then pk; a tie keeps the live id's state), and the lifetime
     counters n, ok, fails and the error-kind counts k are summed. Colliding diag map/ms keys keep the live id's value;
     colliding logAgg rows are added together.
   - Unknown ids (not live, no alias, retired with ALIAS = null, non-strings) in sk, cur and stack are parked in
     p.orphans = { sk: { id: state }, cur, stack: [ids] } instead of being deleted. The bucket is an ordinary profile
     field, so it survives save, export and import; a parked state moves back into sk as soon as its id resolves again
     (e.g. an alias is added later). cur then falls back to the skill on top of the stack, else to the first skill
     E.nextSteps suggests for the grade (null before the first diagnostic). History (log, flags, refl, diags, dg) keeps
     unknown ids where they are: readers skip them or show «Энэ сэдэв шинэчлэгдсэн». */
const STRANK = { new: 0, gap: 1, learn: 2, dp: 3, ok: 4, mast: 5 };
const strength = s => [STRANK[s.st] || 0, fin(s.lv) ? s.lv : 0, fin(s.pk) ? s.pk : 0];
// a: the state already under the target id, b: the incoming one. Returns the merged state (a new object).
function mergeSk(a, b) {
  const x = strength(a), y = strength(b); let win = a;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) { if (y[i] > x[i]) win = b; break; }
  const out = safeAssign({}, win), add = (u, v) => (fin(u) ? u : 0) + (fin(v) ? v : 0);
  ['n', 'ok', 'fails'].forEach(k => { out[k] = add(a[k], b[k]); });
  const k = safeAssign({}, isObj(a.k) ? a.k : {}); if (isObj(b.k)) Object.keys(b.k).forEach(e => { if (!BADK.includes(e)) k[e] = add(k[e], b.k[e]); }); out.k = k;
  return out;
}
const liveId = id => typeof id === 'string' && own(MP.byId, id);
const ORPH_MAX = 100; // parked stack entries kept at most (a real stack holds E.RULES.stackMax)
function skIds(p, fx) {
  // After a migration the stack may hold an id twice, or cur itself: keep the first occurrence, never cur.
  const dedupe = () => { const seen = new Set(); const v = p.stack.filter(id => id !== p.cur && !seen.has(id) && seen.add(id)); if (v.length !== p.stack.length) { p.stack = v; fx.n++; } };
  const AL = Object.keys(MP.ALIAS).length > 0, re = id => (AL && typeof id === 'string' && !liveId(id) && MP.skId(id)) || id;
  let curBack = false, stackMoved = false;
  const bucket = () => (isObj(p.orphans) ? p.orphans : (p.orphans = {})), into = (m, id, s) => { m[id] = own(m, id) ? mergeSk(m[id], s) : s; };
  // A bucket from storage or a file: keep a safe shape, give back what resolves again.
  if ('orphans' in p) {
    if (!isObj(p.orphans)) { delete p.orphans; fx.n++; } else { const o = scrub(p.orphans, fx);
      if ('sk' in o) { if (!isObj(o.sk)) { o.sk = {}; fx.n++; } scrub(o.sk, fx);
        Object.keys(o.sk).forEach(id => { if (!normSk(o.sk[id], fx)) { delete o.sk[id]; fx.n++; return; } const to = MP.skId(id); if (to) { into(p.sk, to, o.sk[id]); delete o.sk[id]; fx.n++; } }); }
      if ('stack' in o) { const v = Array.isArray(o.stack) ? o.stack.filter(x => typeof x === 'string').slice(0, ORPH_MAX) : [];
        if (!Array.isArray(o.stack) || v.length !== o.stack.length) { o.stack = v; fx.n++; } }
      if ('cur' in o && o.cur !== null && typeof o.cur !== 'string') { delete o.cur; fx.n++; }
      // A parked cur whose id resolves again wins over the automatic fallback chosen when it was parked.
      if (typeof o.cur === 'string' && MP.skId(o.cur)) { p.cur = MP.skId(o.cur); delete o.cur; fx.n++; curBack = true; }
      if (isObj(o.sk) && !Object.keys(o.sk).length) delete o.sk; if (Array.isArray(o.stack) && !o.stack.length) delete o.stack;
      if (!Object.keys(o).length) delete p.orphans; } }
  Object.keys(p.sk).forEach(id => { if (liveId(id)) return; const s = p.sk[id], to = MP.skId(id); delete p.sk[id]; fx.n++;
    if (to) into(p.sk, to, s); else { const o = bucket(); if (!isObj(o.sk)) o.sk = {}; into(o.sk, id, s); } });
  if (p.stack.some(id => !liveId(id))) { fx.n++; stackMoved = true; p.stack = p.stack.filter(id => { const to = MP.skId(id); if (to) return true; const o = bucket(); if (!Array.isArray(o.stack)) o.stack = []; if (o.stack.length < ORPH_MAX) o.stack.push(id); return false; }).map(re); }
  if (p.cur !== null && !liveId(p.cur)) { fx.n++; stackMoved = true; const to = MP.skId(p.cur);
    if (to) p.cur = to;
    else { if (typeof p.cur === 'string') bucket().cur = p.cur; // a non-string cur is junk: dropped, not parked
      dedupe(); p.cur = p.stack.length ? p.stack.pop() : null;
      if (!p.cur && p.diags.length) { const ns = E.nextSteps(p, 1)[0]; p.cur = ns ? ns.id : null; } } }
  if (stackMoved || curBack) dedupe();
  if (!AL) return;
  const fix = (o, k) => { if (isObj(o) && typeof o[k] === 'string') { const y = re(o[k]); if (y !== o[k]) { o[k] = y; fx.n++; } } };
  const rekey = m => { if (isObj(m)) Object.keys(m).forEach(k => { const y = re(k); if (y !== k) { if (!own(m, y)) m[y] = m[k]; delete m[k]; fx.n++; } }); };
  fix(p.fade, 'id'); p.log.forEach(l => fix(l, 'id')); p.flags.forEach(f => fix(f, 'id')); p.refl.forEach(r => fix(r, 'id'));
  p.diags.forEach(d => { if (Array.isArray(d.q)) d.q.forEach(T => { fix(T, 'id'); fix(T, 'par'); }); rekey(d.map); rekey(d.ms);
    if (isObj(d.st)) Object.values(d.st).forEach(x => { if (isObj(x) && Array.isArray(x.gaps)) x.gaps.forEach((g, i) => { const y = re(g); if (y !== g) { x.gaps[i] = y; fx.n++; } }); }); });
  if (isObj(p.dg) && Array.isArray(p.dg.q)) p.dg.q.forEach(T => { fix(T, 'id'); fix(T, 'par'); });
  if (isObj(p.logAgg)) Object.keys(p.logAgg).forEach(key => { const a = key.split('|'), m = a.pop(), d = a.shift(), id = a.join('|'), y = re(id); if (y === id) return;
    const nk = d + '|' + y + '|' + m, r = p.logAgg[key]; delete p.logAgg[key]; fx.n++; if (!own(p.logAgg, nk)) { p.logAgg[nk] = r; return; }
    const t = p.logAgg[nk]; for (let i = 0; i < 9; i++) t[i] += r[i]; Object.keys(r[9]).forEach(e => { if (!BADK.includes(e)) t[9][e] = (fin(t[9][e]) ? t[9][e] : 0) + r[9][e]; }); });
}

/* Migrations: ordered, small, pure-ish (mutate and return the state), additive and idempotent. Index i upgrades sv i -> i+1. */
E.MIGR = [
  s => s // sv 0 -> 1: introduces `sv` itself; field defaults are applied by E.normProf on every load, so nothing else moves
];
E.migrate = function (s) { let v = s.sv == null ? 0 : s.sv; for (; v < E.SV; v++) s = E.MIGR[v](s) || s; s.sv = E.SV; return s; };

// Normalise the whole state in place; throws only when the top-level shape is unusable.
E.normState = function (s, fx) {
  fx = fx || { n: 0 };
  if (s.profs === undefined) s.profs = {}; if (!isObj(s.profs)) throw new Error('profs');
  scrub(s, fx); scrub(s.profs, fx);
  // Step 4 (privacy), done here rather than as an sv bump so a rolled-back build (which rejects sv > 1) still reads the
  // data: students keep only the Google id `g`, a stored Gmail address is dropped; the session no longer lives in the
  // blob (sessionStorage). Additive-safe and idempotent; not counted as a repair, so no backup keeps the e-mail.
  Object.keys(s.profs).forEach(id => { if (isObj(s.profs[id]) && own(s.profs[id], 'gmail')) delete s.profs[id].gmail; });
  Object.keys(s.profs).forEach(id => { if (!isObj(s.profs[id])) { delete s.profs[id]; fx.n++; return; } E.normProf(s.profs[id], id, fx); const first = !isObj(s.profs[id].logAgg); if (E.compact(s.profs[id]) && first) fx.compacted = true; });
  if (s.cur === undefined) s.cur = null; else if (s.cur !== null && typeof s.cur !== 'string') { s.cur = null; fx.n++; }
  const f = E.fresh();
  if (s.auth !== undefined && !isObj(s.auth)) fx.n++; s.auth = safeAssign(f.auth, s.auth);
  strF(s.auth, 'admin', null, 0, fx, true); strF(s.auth, 'salt', f.auth.salt, 0, fx);
  arrF(s.auth, 'teachers', x => isObj(x) && typeof x.id === 'string', fx); s.auth.teachers.forEach(x => { scrub(x, fx); strF(x, 'name', 'Багш', 30, fx); strOpt(x, 'gmail', '', 254, fx); strOpt(x, 'g', '', 255, fx); strOpt(x, 'pin', '', 0, fx); });
  if (s.set !== undefined && !isObj(s.set)) fx.n++; s.set = safeAssign(f.set, s.set);
  numF(s.set, 'month', 2400, 300, 6000, fx); objF(s.set, 'yr', {}, fx);
  // Aliased "current topic" overrides follow the rename; unknown ones are kept (MP.Year.plan ignores them).
  Object.keys(s.set.yr).forEach(g => { const v = s.set.yr[g]; if (typeof v === 'string' && !liveId(v) && MP.skId(v)) { s.set.yr[g] = MP.skId(v); fx.n++; } });
  // Promo codes (admin, this device only): { code, pts 1-1000, month 'YYYY-MM', max (0 = no limit), n used, on, t }.
  // Created lazily by E.promoNew (never backfilled, so older blobs stay byte-identical); entries a view or E.promoRedeem
  // could trip on are dropped.
  if ('promos' in s) arrF(s, 'promos', x => isObj(x) && typeof x.code === 'string' && PCODE.test(x.code), fx);
  if (Array.isArray(s.promos)) s.promos.forEach(x => { scrub(x, fx); numF(x, 'pts', 1, 1, 1000, fx); numF(x, 'max', 0, 0, null, fx); numF(x, 'n', 0, 0, null, fx); numOpt(x, 't', 0, 0, null, fx);
    if (x.on === undefined) x.on = true; else boolOpt(x, 'on', fx); if (x.month !== undefined && x.month !== null && !(typeof x.month === 'string' && PMON.test(x.month))) { x.month = null; x.on = false; fx.n++; } }); // a bad month turns the code off, never into an any-month code
  s.sess = null; // Step 4: sessions live in sessionStorage only (see E.sessRead); a stored one is ignored and cleared
  return s;
};

// Backup keys: BAK + <ms timestamp>, plus '-<seq>' when several are written in the same millisecond. Ordered by (ts, seq).
const bakOrd = k => { const m = /^(\d+)(?:-(\d+))?$/.exec(k.slice(BAK.length)); return m ? [+m[1], +(m[2] || 0)] : [0, 0]; };
function bakKeys() { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(BAK) === 0) out.push(k); } } catch (e) { }
  return out.sort((a, b) => { const x = bakOrd(a), y = bakOrd(b); return x[0] - y[0] || x[1] - y[1]; }); }
E.backups = bakKeys;
// Copy a raw blob to a backup key; keeps at most BAK_MAX (oldest dropped). Returns the key, or null if it could not be stored.
E.backup = function (raw) {
  if (raw == null) return null; const ks = bakKeys(), last = ks[ks.length - 1];
  try { if (last && localStorage.getItem(last) === raw) return last; } catch (e) { }
  const t = now(); let k = BAK + t, seq = 0; while (ks.includes(k)) k = BAK + t + '-' + (++seq);
  try { localStorage.setItem(k, raw); } catch (e) { return null; }
  ks.push(k); while (ks.length > BAK_MAX) { try { localStorage.removeItem(ks.shift()); } catch (e) { } }
  return k;
};
E.load = function () {
  let raw = null; E.recovery = null; E.io = { fail: null, err: null, last: null, stale: false, evicted: 0, unsaved: false };
  try { raw = localStorage.getItem(KEY); } catch (e) { E.io.fail = 'denied'; E.io.err = String(e && e.name); }
  E.io.last = raw;
  const fail = why => { E.recovery = { why, bak: E.backup(raw), size: raw.length }; const s = E.fresh(); E.set = s.set; return s; };
  if (raw == null) { const s = E.fresh(); E.set = s.set; return s; }
  let s; try { s = JSON.parse(raw); } catch (e) { return fail('parse'); }
  if (!isObj(s)) return fail('shape');
  if (s.v !== 1 || (s.sv != null && !(Number.isInteger(s.sv) && s.sv >= 0 && s.sv <= E.SV))) return fail('version');
  const fx = { n: 0 };
  try { s = E.normState(E.migrate(s), fx); } catch (e) { return fail('invalid'); }
  // Known limitation: if this backup cannot be written (quota), the compaction above still stands, since freeing space is
  // the point; totals are preserved, per-entry detail of the folded entries is not.
  if (fx.n || fx.compacted) E.backup(raw); // repaired, or a log compacted for the first time: keep the original copy too
  E.set = s.set;
  return s;
};
// Leave recovery mode: the unreadable blob must already be in a backup (or downloaded); the next save overwrites the key.
// Serialise the state for storage or a local backup. The session is never written to localStorage (see E.sessRead).
E.dump = st => JSON.stringify(isObj(st) && 'sess' in st ? Object.assign({}, st, { sess: null }) : st);

/* Session (Step 4). The signed-in role lives in sessionStorage, so it ends with the browser session and is never part of
   the saved blob or an export. A session is honoured only while the record it was opened with still exists: the admin
   PIN hash, the teacher's PIN hash or Google id, the parent PIN of that child, the student profile. The seal binds the
   session to that record and to this device's salt.
   This is a convenience lock, not security: all data is on this device, so anyone with the device and devtools can read
   the stored hashes and forge a seal. What it does stop: a hand-edited role, a role surviving a browser restart, and a
   role whose PIN or teacher record was changed or removed. In Google mode (ctx.g) admin requires a Google sign-in that
   api/auth.js verified in this page's lifetime (ctx.gv, memory only); a PIN admin session is not honoured there. */
E.SKEY = KEY + '.sess';
const SROLES = ['student', 'parent', 'teacher', 'admin'];
const h32 = (s, h) => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };
const str1 = x => typeof x === 'string' && x !== '';
function sessSecret(st, s, ctx) {
  const a = isObj(st.auth) ? st.auth : {}, gv = ctx.gv;
  if (s.role === 'admin') return s.via === 'g' ? (isObj(gv) && gv.admin === true && str1(gv.sub) && gv.sub === s.sub ? 'g:' + gv.sub : null)
    : (!ctx.g && str1(a.admin) ? 'a:' + a.admin : null);
  if (s.role === 'teacher') { const t = (Array.isArray(a.teachers) ? a.teachers : []).find(x => isObj(x) && str1(x.id) && x.id === s.tid); if (!t) return null;
    return s.via === 'g' ? (str1(t.g) && isObj(gv) && gv.sub === t.g ? 'g:' + t.g : null) : (str1(t.pin) ? 't:' + t.pin : null); }
  const p = isObj(st.profs) && str1(s.id) && own(st.profs, s.id) && isObj(st.profs[s.id]) ? st.profs[s.id] : null; if (!p) return null;
  if (s.role === 'parent') return str1(p.ppin) ? 'p:' + p.ppin : null;
  return 's:' + (str1(p.pin) ? p.pin : '');
}
// Seal for a session object, or null when the role cannot be held right now. ctx = { g: Google mode on, gv: verified Google result }.
E.sessSeal = (st, s, ctx) => { if (!isObj(st) || !isObj(s) || !SROLES.includes(s.role)) return null; const sec = sessSecret(st, s, ctx || {}); if (sec == null) return null;
  const m = [isObj(st.auth) ? st.auth.salt : '', s.role, s.id, s.tid, s.via, s.sub, s.t, sec].map(x => x == null ? '' : String(x)).join('\u0001');
  return h32(m, 2166136261) + h32(m, 0x9747b28c); };
// The role a session really grants: 'guest' unless it is sealed for a record that still exists.
E.sessRole = (st, s, ctx) => { if (!isObj(s) || typeof s.role !== 'string' || !SROLES.includes(s.role) || !str1(s.k)) return 'guest'; return E.sessSeal(st, s, ctx) === s.k ? s.role : 'guest'; };
E.sessRead = () => { try { const s = JSON.parse(sessionStorage.getItem(E.SKEY)); return isObj(s) ? scrub(s, { n: 0 }) : null; } catch (e) { return null; } };
E.sessWrite = s => { try { if (s) sessionStorage.setItem(E.SKEY, JSON.stringify(s)); else sessionStorage.removeItem(E.SKEY); return true; } catch (e) { return false; } };

/* Export (Step 4, M1): student profiles and settings only. No PIN hash (pin, ppin), no Google id or e-mail (g, gmail,
   email), no session, no auth block (admin hash, salt, teachers), removed at every depth. */
const SECRET = ['pin', 'ppin', 'g', 'gmail', 'email', 'sess'];
E.strip = function strip(o) { if (Array.isArray(o)) o.forEach(strip); else if (isObj(o)) Object.keys(o).forEach(k => { if (SECRET.includes(k)) delete o[k]; else strip(o[k]); }); return o; };
// ids: optional list of profile ids to include (default: all).
E.exportData = (st, ids) => { const profs = {}; Object.keys(st.profs || {}).filter(id => !ids || ids.includes(id)).forEach(id => { profs[id] = E.strip(JSON.parse(JSON.stringify(st.profs[id]))); });
  return { v: 1, sv: E.SV, kind: 'mathlab-export', t: now(), profs, set: E.strip(JSON.parse(JSON.stringify(st.set || {}))) }; };
// Local backups for the admin list: the key, its time and size; read and delete only keys that really are backups.
E.backupInfo = () => bakKeys().map(k => { let raw = null; try { raw = localStorage.getItem(k); } catch (e) { } return { k, t: bakOrd(k)[0], size: raw == null ? 0 : raw.length }; });
E.backupGet = k => { if (typeof k !== 'string' || !bakKeys().includes(k)) return null; try { return localStorage.getItem(k); } catch (e) { return null; } };
E.backupDel = k => { if (typeof k !== 'string' || !bakKeys().includes(k)) return false; try { localStorage.removeItem(k); return true; } catch (e) { return false; } };
E.endRecovery = function () { E.recovery = null; E.io.fail = null; };
E.save = function (st) { const ok = saveTry(st); E.io.unsaved = !ok; return ok; };
function saveTry(st) {
  const io = E.io;
  if (E.recovery) { io.fail = 'locked'; return false; } // never overwrite a blob we could not read
  if (io.stale) { io.fail = 'stale'; return false; }    // another tab wrote newer data; do not overwrite it blindly
  const kind = e => { const n = String(e && e.name || ''); io.err = n; return /quota/i.test(n) || (e && (e.code === 22 || e.code === 1014)) ? 'quota' : /security/i.test(n) ? 'denied' : 'error'; };
  let s; try { if (st && st.sv == null) st.sv = E.SV; s = E.dump(st); } catch (e) { io.fail = kind(e); return false; }
  const put = () => { localStorage.setItem(KEY, s); io.last = s; io.fail = null; io.err = null; return true; };
  try { return put(); } catch (e) { io.fail = kind(e); }
  // Quota: live data wins over old copies. Drop backups oldest-first (never the one a recovery screen points at), retrying after each.
  // Backups (repair and compaction ones included) can go this way; io.evicted counts them so the UI can tell the user.
  // io.keep: a backup made for the change being saved right now (app withBackup); it is never the one evicted for it.
  if (io.fail === 'quota') { const ks = bakKeys().filter(k => !(E.recovery && E.recovery.bak === k) && k !== io.keep);
    while (ks.length) { try { localStorage.removeItem(ks.shift()); io.evicted++; } catch (e) { break; } try { return put(); } catch (e) { io.fail = kind(e); if (io.fail !== 'quota') break; } } }
  return false;
}
// Called by the UI's `storage` listener: true if the key now holds data this tab did not write or read.
E.external = function (newValue) { if (newValue === E.io.last) return false; E.io.stale = true; E.io.fail = 'stale'; return true; };

/* ---------- log compaction (H3): keep the newest LOGMAX raw entries; fold older ones into per-day aggregates ----------
   pr.logAgg = { 'dayStartMs|skillId|mode': [c, ok, tr, nb, h, i, f, nt, ms, k{}] }
   c count, ok correct, tr sum of `try` on correct, nb not-correct, h with help, i idk/unk, f first-try correct without help,
   nt correct without retry, ms time (each entry capped like E.totalMs), k error-kind counts. Readers add these to the raw log. */
// Compaction starts when a log exceeds LOGTRIG raw entries and folds it down to the newest LOGMAX (hysteresis).
const LOGMAX = 1500, LOGTRIG = 4000; E.LOGMAX = LOGMAX; E.LOGTRIG = LOGTRIG;
function aggAdd(A, l) {
  const d = dayStart(+l.t || 0), key = d + '|' + (l.id || '') + '|' + (l.m || ''); if (BADK.includes(key)) return;
  const r = own(A, key) && Array.isArray(A[key]) ? A[key] : (A[key] = [0, 0, 0, 0, 0, 0, 0, 0, 0, {}]);
  r[0]++; if (l.ok) { r[1]++; r[2] += l.try || 0; if (!l.try) { r[7]++; if (!l.help) r[6]++; } } else r[3]++;
  if (l.help) r[4]++; if (l.idk || l.k === 'unk') r[5]++; r[8] += Math.min(l.ms || 0, CAP); if (l.k) r[9][l.k] = (r[9][l.k] || 0) + 1;
}
E.compact = function (pr, max, trig) {
  max = max || LOGMAX; if (!Array.isArray(pr.log) || pr.log.length <= (trig || LOGTRIG)) return 0;
  const old = pr.log.splice(0, pr.log.length - max); if (!isObj(pr.logAgg)) pr.logAgg = {}; old.forEach(l => aggAdd(pr.logAgg, l)); return old.length;
};
// Before a profile's first compaction, back up the stored blob (it still holds the full raw log). Known limitation: compaction
// proceeds even if that backup fails (quota), because freeing space is the point; totals survive, per-entry detail does not.
E.logPush = (pr, l) => { pr.log.push(l); if (pr.log.length > LOGTRIG) { if (!isObj(pr.logAgg)) { try { E.backup(localStorage.getItem(KEY)); } catch (e) { } } E.compact(pr); } };
// Aggregated rows as objects (empty when nothing was compacted).
E.aggRows = pr => !isObj(pr.logAgg) ? [] : Object.keys(pr.logAgg).map(key => { const r = pr.logAgg[key], a = key.split('|'), m = a.pop(), d = +a.shift();
  return { d, id: a.join('|'), m, c: r[0], ok: r[1], tr: r[2], nb: r[3], h: r[4], i: r[5], f: r[6], nt: r[7], ms: r[8], k: r[9] }; });
// Lifetime count of log entries whose mode is not `excl`, and how many of them used help (raw + aggregated).
E.logTally = function (pr, excl) { let n = 0, help = 0; pr.log.forEach(l => { if (l.m !== excl && l.m !== 'f') { n++; if (l.help) help++; } }); E.aggRows(pr).forEach(r => { if (r.m !== excl && r.m !== 'f') { n += r.c; help += r.h; } }); return { n, help }; };
/* A format nudge (MP.check: right value, wrong form, e.g. an unreduced fraction) is not an attempt: it never reaches E.answer
   and leaves mastery alone. It is logged once per item as { m: 'f', ok: null, k: 'not' } so teacher error statistics still
   show "did not simplify"; every attempt counter skips m 'f'. Returns true when a note was written. */
const noted = new WeakSet();
E.fmtNote = function (pr, p) { if (!isObj(p) || !p.id || noted.has(p)) return false; noted.add(p); E.logPush(pr, { t: now(), id: p.id, lv: p.lv, ok: null, k: 'not', m: 'f', ms: 0 }); return true; };
E.newProf = function (name, gr, interests) {
  return { id: 'p' + now().toString(36) + Math.random().toString(36).slice(2, 5), name: String(name).slice(0, 30), gr, interests: interests || [], created: now(),
    sk: {}, seen: {}, stack: [], probe: null, cur: null, diags: [], dg: null, log: [], flags: [], refl: [], att: [], last: now(), cnt: {}, tot: 0, pet: null, pin: null, ppin: null, goal: { daily: 0, days: [] }, opt: {}, pts: 0, ptsAll: 0 };
};
// Own keys only: an inherited name ('toString', 'constructor') must not return a prototype member, and a prototype key is never written.
const S = (pr, id) => { if (own(pr.sk, id)) return pr.sk[id]; const s = { st: 'new', lv: 1, run: 0, err: 0, n: 0, ok: 0, fails: 0, box: 0, due: 0, k: {}, mast: 0, pk: BK.p0, nl: 0 };
  if (typeof id === 'string' && !BADK.includes(id)) pr.sk[id] = s; return s; };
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
  while (d.i < d.q.length && (!isObj(d.q[d.i]) || d.q[d.i].res || !liveId(d.q[d.i].id))) d.i++; // unknown skills are skipped, not graded
  if (d.i >= d.q.length) return null;
  const T = d.q[d.i], par = d.round % 2; // давтан оношилгоо өөр бодлого (тэгш/сондгой индекс)
  return pickItem(pr, T.id, T.n === 0 ? 2 : 1, i => i % 2 === par);
};
E.diagAnswer = function (pr, p, res, ms) {
  const d = pr.dg, T = d.q[d.i]; d.items++; T.n++; T.ms += Math.min(ms || 0, 300000);
  if (res.ok) T.ok++; else { const k = res.idk ? 'unk' : (res.err && res.err.k) || 'unk'; d.k[k] = (d.k[k] || 0) + 1; if (k === 'read') d.read++; if (res.idk) d.idk++; }
  E.logPush(pr, { t: now(), id: p.id, lv: p.lv, ok: !!res.ok, k: res.ok ? null : (res.idk ? 'unk' : res.err && res.err.k), m: 'd', ms, idk: !!res.idk });
  if (T.n === 1 && !res.ok) return { more: true };
  T.res = T.n === 1 ? 'ok' : res.ok ? 'weak' : 'gap';
  if (T.res === 'gap' && T.depth < 2 && liveId(T.id)) { const sk = MP.byId[T.id]; const pre = sk.p.map(x => MP.byId[x]).find(x => x && x.gr <= sk.gr && !x.el && !d.q.some(y => y.id === x.id));
    if (pre) d.q.splice(d.i + 1, 0, { id: pre.id, why: 'pre', depth: T.depth + 1, par: T.id, res: null, n: 0, ok: 0, ms: 0 }); }
  return { more: true, res: T.res, id: T.id };
};
E.diagProgress = pr => { const d = pr.dg; if (!d || !d.q) return 1; return d.q.filter(T => !isObj(T) || T.res || !liveId(T.id)).length / Math.max(1, d.q.length); };
E.diagFinish = function (pr) {
  const d = pr.dg, map = {}, ms = {}, Q = d.q.filter(T => isObj(T) && liveId(T.id)); Q.forEach(T => { if (T.res) { map[T.id] = T.res; ms[T.id] = T.ms; } });
  const res = { t: now(), v: 2, round: d.round, items: d.items, k: d.k, read: d.read, idk: d.idk, gr: pr.gr, upto: d.upto, all: d.all, map, ms, q: Q.map(T => ({ id: T.id, why: T.why, par: T.par, res: T.res })), st: {} };
  MP.DKEYS.forEach(s => { const inS = Q.filter(T => T.res && MP.dOf(MP.byId[T.id].s) === s); let sec = pr.gr;
    if (inS.some(T => T.res !== 'ok' && MP.byId[T.id].gr === pr.gr)) sec = pr.gr - 1;
    inS.forEach(T => { const g = MP.byId[T.id].gr; if (T.res === 'gap' && g < pr.gr) sec = Math.min(sec, g - 1); });
    res.st[s] = { secure: Math.max(2, sec), top: pr.gr, gaps: inS.filter(T => T.res !== 'ok').map(T => T.id), n: inS.length }; });
  pr.diags.push(res); pr.dg = null; E.buildPath(pr); return res;
};

/* ---------- хувийн замнал ---------- */
// dv: diagnosed by this build (0.8 until its review passes); the review is due a day later, never on the diagnosis day.
function diagDp(x) { x.st = 'dp'; x.dv = 1; x.due = now() + E.RULES.gaps[0] * DAY; }
E.buildPath = function (pr) {
  const r = pr.diags[pr.diags.length - 1]; if (!r) return;
  if (!r.map) { MP.skills.forEach(k => { if (k.gr > pr.gr) return; const sec = (r.st[MP.dOf(k.s)] || {}).secure || 2; const s = S(pr, k.id); if (k.gr <= sec && s.st === 'new') diagDp(s); });
    Object.values(r.st).forEach(x => (x.gaps || []).forEach(id => { const s = S(pr, id); if (s.st === 'dp' || s.st === 'new') s.st = 'gap'; })); return; }
  MP.skills.forEach(k => { if (k.gr > pr.gr || k.el) return; const v = r.map[k.id]; const s = pr.sk[k.id];
    if (v === 'ok') { const x = S(pr, k.id); if (x.st === 'new' || x.st === 'gap') diagDp(x); }
    else if (v === 'weak' || v === 'gap') { const x = S(pr, k.id); if (x.st !== 'mast' && x.st !== 'learn') { x.st = 'gap'; x.lv = 1; x.pk = BK.p0; x.nl = 0; } x.dg = v; }
    else if (k.gr < pr.gr && (!s || s.st === 'new')) diagDp(S(pr, k.id)); // өмнөх ангийн шалгаагүй сэдэв: баттай гэж үзнэ (алдвал суурь руу буухад дахин шалгагдана)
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
  n = n || 3; if (pr.stack.length && liveId(pr.cur)) return [MP.byId[pr.cur]].concat(E.pathList(pr).filter(k => k.id !== pr.cur && !okSt((pr.sk[k.id] || {}).st) && E.ready(pr, k) && MP.dOf(k.s) !== MP.dOf(MP.byId[pr.cur].s)).slice(0, n - 1));
  const todo = E.pathList(pr).filter(k => !okSt((pr.sk[k.id] || {}).st)); const ready = todo.filter(k => E.ready(pr, k));
  const out = []; const first = (liveId(pr.cur) && !okSt(S(pr, pr.cur).st)) ? MP.byId[pr.cur] : (ready[0] || todo[0]); if (!first) return out; out.push(first);
  for (const k of ready) { if (out.length >= n) break; if (!out.some(o => MP.dOf(o.s) === MP.dOf(k.s))) out.push(k); }
  return out;
};
/* Reviews: Чадварлаг ('ok' with a review date) and Эзэмшсэн ('mast') skills whose day has come, plus any skill owing a
   make-up set (s.mk > 0). At most revCap review items in a rolling revWin (counted from the log: review 'r' and make-up
   'b' entries); the rest wait. Order: make-up sets first, then the most overdue. E.dueAll is the uncapped list. */
E.dueAll = pr => Object.keys(pr.sk).filter(id => { if (!liveId(id)) return false; const s = pr.sk[id]; return s.mk > 0 || ((s.st === 'mast' || (s.st === 'ok' && s.due > 0)) && s.due <= now()); })
  .sort((a, b) => { const x = pr.sk[a], y = pr.sk[b]; return ((y.mk > 0) - (x.mk > 0)) || (x.due - y.due); });
E.revToday = pr => { const a = now() - E.RULES.revWin; return pr.log.reduce((n, l) => n + ((l.m === 'r' || l.m === 'b') && fin(l.t) && l.t > a && l.t <= now() ? 1 : 0), 0); }; // rolling window, not the calendar day
E.due = pr => { const left = E.RULES.revCap - E.revToday(pr); return left > 0 ? E.dueAll(pr).slice(0, left) : []; };
const ubDay = t => Math.floor((t + E.RULES.tzMin * 60000) / DAY);
E.ubDay = ubDay;
const stOf = (pr, id) => (own(pr.sk, id) && isObj(pr.sk[id]) ? pr.sk[id] : null);
// Эзэмшсэн is st 'mast' (only the mixed review writes it; older builds' 'mast' stays Эзэмшсэн). Чадварлаг is st 'ok'.
const isMast = (pr, id) => { const s = stOf(pr, id); return !!s && s.st === 'mast'; };
const isProf = (pr, id) => { const s = stOf(pr, id); return !!s && s.st === 'ok'; };
E.isMast = isMast; E.isProf = isProf;
/* Five states (decisions.md A5): 0 Эхлээгүй · 1 Эхэлсэн · 2 Танил · 3 Чадварлаг · 4 Эзэмшсэн. Чадварлаг is reached by
   finishing Хүнд (st 'ok', or 'dp' from the diagnostic); Эзэмшсэн only through the mixed review (E.challengeFinish). */
E.LVN = ['Эхлээгүй', 'Эхэлсэн', 'Танил', 'Чадварлаг', 'Эзэмшсэн'];
E.mlevel = (pr, id) => { const s = stOf(pr, id); if (!s) return 0; if (s.st === 'mast') return 4; if (s.st === 'dp' || s.st === 'ok') return 3; if (s.st === 'gap' && !s.n) return s.dg === 'weak' ? 1 : 0; if (!s.n && s.st !== 'learn') return 0; return s.lv >= 2 ? 2 : 1; };
E.mlabel = (pr, id) => E.LVN[E.mlevel(pr, id)];
/* Progress weight of one skill (0..1), the single source for every percentage shown to child, parent and teacher.
   Only demonstrated work counts: completed levels, the diagnostic pass, Чадварлаг and Эзэмшсэн. Wrong or unfinished
   attempts at the current level add nothing (no pk prior, no attempt counts). Grandfathered: an 'ok' without okT and a 'dp'
   without dv were saved by builds that counted them 100 %. */
E.weight = function (pr, id) {
  const s = stOf(pr, id), R = E.RULES; if (!s) return 0;
  if (s.st === 'mast') return R.wMast; if (s.st === 'ok') return fin(s.okT) && s.okT > 0 ? R.wProf : R.wLegacy;
  if (s.st === 'dp') return s.dv === 1 ? R.wDp : R.wLegacy;
  const lv = fin(s.lv) ? Math.max(1, Math.min(3, s.lv)) : 1; return (lv - 1) / 3 * R.wProf;
};
E.mpct = (pr, id) => Math.round(E.weight(pr, id) * 100);
/* Grade progress: the mean weight over the grade's core skills (MP.Year.list: no electives), in whole percent, plus the
   counts behind it. Student home, path, parent and teacher views all call this, so one child shows one number. */
E.gradeProg = function (pr, gr) {
  const L = Y.list(gr == null ? pr.gr : gr); let w = 0, mast = 0, prof = 0, dp = 0;
  L.forEach(k => { const s = stOf(pr, k.id); w += E.weight(pr, k.id); if (isMast(pr, k.id)) mast++; else if (isProf(pr, k.id)) prof++; else if (s && s.st === 'dp') dp++; });
  return { pct: L.length ? Math.round(w / L.length * 100) : 0, mast, prof, dp, n: L.length };
};
E.gradePct = (pr, gr) => E.gradeProg(pr, gr).pct;
/* Цаг ба гацаа: сэдэв бүрт зарцуулсан хугацаа (нэг бодлого дээд тал нь 5 мин гэж тоолно), алдаа, тусламж */
const CAP = 300000;
E.timeStats = function (pr, since) { // o is keyed by stored log ids, so it has no prototype ('__proto__' stays an ordinary key)
  const o = Object.create(null); pr.log.forEach(l => { if (!l.id || (since && l.t < since)) return; const x = o[l.id] = o[l.id] || { id: l.id, ms: 0, n: 0, ok: 0, bad: 0, help: 0, les: 0, d: 0, idk: 0, k: {} };
    x.ms += Math.min(l.ms || 0, CAP); if (l.m === 't') { x.les++; return; } if (l.m === 'f') { x.k.not = (x.k.not || 0) + 1; return; } if (l.m === 'd') x.d++; x.n++;
    if (l.ok) { x.ok++; x.bad += l.try || 0; } else { x.bad++; if (l.idk || l.k === 'unk') x.idk++; } if (l.k) x.k[l.k] = (x.k[l.k] || 0) + 1; if (l.help) x.help++; });
  // Compacted rows are keyed by their day start: `since` is exact on day/week/month boundaries; a mid-day `since` leaves out that whole day's compacted rows.
  E.aggRows(pr).forEach(r => { if (!r.id || (since && r.d < since)) return; const x = o[r.id] = o[r.id] || { id: r.id, ms: 0, n: 0, ok: 0, bad: 0, help: 0, les: 0, d: 0, idk: 0, k: {} };
    x.ms += r.ms; if (r.m === 't') { x.les += r.c; return; } if (r.m === 'f') { x.k.not = (x.k.not || 0) + r.c; return; } if (r.m === 'd') x.d += r.c; x.n += r.c; x.ok += r.ok; x.bad += r.tr + r.nb; x.idk += r.i; x.help += r.h;
    Object.keys(r.k).forEach(k => { x.k[k] = (x.k[k] || 0) + r.k[k]; }); });
  return Object.values(o).map(x => Object.assign(x, { avg: x.n ? x.ms / x.n : 0, acc: x.n ? Math.round(x.ok / (x.ok + x.bad || 1) * 100) : 0 })).sort((a, b) => b.ms - a.ms);
};
E.totalMs = (pr, since) => pr.log.reduce((a, l) => a + (!since || l.t >= since ? Math.min(l.ms || 0, CAP) : 0), 0) + E.aggRows(pr).reduce((a, r) => a + (!since || r.d >= since ? r.ms : 0), 0);
/* Хаана гацаж байгааг шинжлэх: давамгай алдааны төрөл, удаашрал (өөрийнхөө дундаж хугацаанаас 1.8 дахин урт) */
E.insight = function (pr, id) {
  const L = pr.log.filter(l => l.id === id && l.m !== 't' && l.m !== 'f'); const c = {}; pr.log.forEach(l => { if (l.id === id && l.m !== 't' && !l.ok && l.k) c[l.k] = (c[l.k] || 0) + 1; });
  let n = L.length, tms = L.reduce((a, l) => a + Math.min(l.ms || 0, CAP), 0), idk = L.filter(l => l.idk || l.k === 'unk').length, les = pr.log.filter(l => l.id === id && l.m === 't').length;
  E.aggRows(pr).forEach(r => { if (r.id !== id) return; if (r.m === 't') { les += r.c; return; } if (r.m === 'f') { c.not = (c.not || 0) + r.c; return; } n += r.c; tms += r.ms; idk += r.i; Object.keys(r.k).forEach(k => { c[k] = (c[k] || 0) + r.k[k]; }); }); // r.k only counts wrong answers (correct ones carry k: null)
  const top = Object.entries(c).filter(e => e[0] !== 'unk').sort((a, b) => b[1] - a[1])[0]; const avg = n ? tms / n : 0;
  // The median of recent correct answers is a speed baseline; recent raw entries are enough for it.
  const all = pr.log.filter(l => l.ok && l.m === 'l').map(l => Math.min(l.ms || 0, CAP)).sort((a, b) => a - b), med = all.length >= 8 ? all[all.length >> 1] : 40000;
  return { n, k: top ? top[0] : null, kN: top ? top[1] : 0, avg, med, slow: n >= 3 && avg > Math.max(60000, med * 1.8), idk, les };
};
// A topic the child has not met yet: no practice on it and no lesson seen. The lesson's own log line (m 't', written when
// a lesson ends) is the "seen" mark, so nothing new is saved. The app uses it to offer the short interactive lesson once.
E.lessonNew = function (pr, id) {
  const s = isObj(pr.sk) && own(pr.sk, id) ? pr.sk[id] : null; if (s && (['ok', 'mast', 'dp'].includes(s.st) || s.n > 0)) return false;
  const x = E.insight(pr, id); return x.n === 0 && x.les === 0;
};
E.award = (pr, n) => { pr.pts = (pr.pts || 0) + n; pr.ptsAll = (pr.ptsAll || 0) + n; return n; };
/* ---- Промо код: админ тухайн сард хүчинтэй код үүсгэнэ; хэрэглэгч бүр код бүрийг нэг л удаа ашиглана ---- */
const CA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
E.promoNorm = s => String(s || '').toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '');
// Promo months follow the Ulaanbaatar calendar (same as every other date key); mKey is defined below and only called later.
E.monthKey = t => mKey(t == null ? now() : t);
E.promoGen = () => { let x = ''; for (let i = 0; i < 6; i++) x += CA[Math.floor(Math.random() * 32)]; return 'ML-' + x; };
E.promoNew = (st, o) => { st.promos = st.promos || []; const code = E.promoNorm(o.code) || E.promoGen(), pts = Math.round(+o.pts), max = Math.max(0, Math.round(+o.max || 0));
  if (!PCODE.test(code)) return { err: 'code' }; if (!(pts >= 1 && pts <= 1000)) return { err: 'pts' }; if (o.month && !PMON.test(o.month)) return { err: 'month' };
  if (st.promos.some(x => x.code === code)) return { err: 'dup' };
  const x = { code, pts, month: o.month || E.monthKey(), max, n: 0, on: true, t: now() }; st.promos.unshift(x); return { promo: x }; };
E.promoRedeem = (st, p, code, t) => { const c = E.promoNorm(code), x = (st.promos || []).find(y => y.code === c); if (!c) return { err: 'empty' };
  if (!x || !x.on) return { err: 'invalid' }; const m = E.monthKey(t); if (x.month && x.month !== m) return { err: x.month < m ? 'expired' : 'early', month: x.month };
  p.promo = p.promo || {}; if (p.promo[c]) return { err: 'used' }; if (x.max && x.n >= x.max) return { err: 'full' };
  p.promo[c] = { t: t || now(), pts: x.pts }; x.n++; E.award(p, x.pts); return { ok: true, pts: x.pts, code: c }; };
// proficient: finishing Хүнд. mastered: the first Эзэмшсэн of a skill through the mixed review, paid once per skill.
E.PTS = { clean: 10, ok: 5, review: 8, challenge: 15, levelup: 15, proficient: 40, mastered: 20, diag: 50 };

/* ---------- practice: one item at a time ----------
   Rules (items, not attempts): see the comment at E.RULES. Within an item: 1st wrong -> hint, 2nd -> similar example,
   3rd -> worked solution. Review misses lower one box; mixed review is the only path to Эзэмшсэн. */
// Month and day keys use Asia/Ulaanbaatar calendar days like every other day boundary (identical to local time on a Mongolian device).
const ubDate = t => new Date(t + E.RULES.tzMin * 60000);
const mKey = t => { const d = ubDate(t); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0'); };
E.mKey = mKey;
const dKey = t => mKey(t) + '-' + String(ubDate(t).getUTCDate()).padStart(2, '0');
E.dKey = dKey;
function solved(pr) { const k = mKey(now()); pr.cnt = pr.cnt || {}; pr.cnt[k] = (pr.cnt[k] || 0) + 1; pr.tot = (pr.tot || 0) + 1; pr.dc = pr.dc || {}; const d = dKey(now()); pr.dc[d] = (pr.dc[d] || 0) + 1;
  const ks = Object.keys(pr.dc); if (ks.length > 400) ks.sort().slice(0, ks.length - 400).forEach(x => delete pr.dc[x]); if (pr.pet) pr.pet.food = (pr.pet.food || 0) + 1; }
E.start = function (pr, id) { if (!liveId(id)) return null; if (pr.cur !== id) pr.stack = []; pr.cur = id; const s = S(pr, id); if (s.st === 'new' || s.st === 'gap') { s.st = 'learn'; s.lv = 1; } /* 'dp' stays 'dp' (and keeps its credit) while practised */ s.err = s.err || 0; pr.probe = null; return E.item(pr); };
E.challengeItem = function (pr) {
  const g = Math.min(12, pr.gr + 1); let c = MP.skills.filter(k => !k.el && k.gr === g && k.gr > pr.gr && E.ready(pr, k));
  if (!c.length) c = MP.skills.filter(k => !k.el && k.gr <= pr.gr && okSt((pr.sk[k.id] || {}).st));
  if (!c.length) c = MP.skills.filter(k => !k.el && k.gr === pr.gr);
  const k = c[Math.floor(Math.random() * c.length)]; const p = k && pickItem(pr, k.id, 3); if (!p) return null; p.mode = 'challenge'; return p;
};
/* Window helpers. A state saved by an older build has no s.w: its clean streak (nl, capped at runUp so nobody levels up
   on load) becomes the window, so in-progress learners keep their visible progress. */
const wSeed = s => Array(Math.max(0, Math.min(fin(s.nl) ? s.nl : 0, E.RULES.runUp))).fill('c');
const wOf = s => (Array.isArray(s.w) ? s.w : (s.w = wSeed(s)));
const wPush = (s, m) => { const w = wOf(s); w.push(m); if (w.length > E.RULES.wMax) w.splice(0, w.length - E.RULES.wMax); };
// The level-up rule itself; E.need and E.answer both call it, so the counter can never disagree with the engine.
function upOk(w) { const R = E.RULES, n = w.length; if (w.filter(x => x === 'c').length < R.minLv || n < R.runUp) return false; for (let i = n - R.runUp; i < n; i++) if (w[i] !== 'c') return false; return true; }
const dropOk = w => w.slice(-E.RULES.win).filter(x => x === 'x').length >= E.RULES.drop;
/* Exact counter for the student: how many more clean items move this skill up, and to what.
   next: 2 or 3 (the next level) or 'ok' (Чадварлаг after Хүнд). null for a skill that is not being practised. */
E.need = function (pr, id) {
  const s = isObj(pr.sk) && own(pr.sk, id) ? pr.sk[id] : null; if (!s || !['learn', 'gap', 'new', 'dp'].includes(s.st)) return { need: 0, next: null, lv: s ? s.lv : 1, clean: 0 };
  const w = Array.isArray(s.w) ? s.w.slice() : wSeed(s), lv = fin(s.lv) ? s.lv : 1; let k = 0;
  while (k < E.RULES.minLv + E.RULES.runUp && !upOk(w.concat(Array(k).fill('c')).slice(-E.RULES.wMax))) k++;
  return { need: k, next: lv >= 3 ? 'ok' : lv + 1, lv, clean: w.filter(x => x === 'c').length };
};
// Grades 3-6 get the worked example opened for them after two missed items in a row (decisions.md A8).
E.autoEx = (pr, id) => { const s = isObj(pr.sk) && own(pr.sk, id) ? pr.sk[id] : null; if (!s || pr.gr > 6 || !Array.isArray(s.w)) return false; const n = s.w.length; return n >= 2 && s.w[n - 1] === 'x' && s.w[n - 2] === 'x'; };
/* Button «Жишээ үзэх»: opens a similar worked example. Free (not help) while the item has no attempt yet; after an attempt it
   counts as help like a hint does (so a correct answer after it does not advance the level). Returns the example item. */
E.openExample = function (pr, it) { const p = it.p; if (!p || p.mode === 'mix') return null; if (it.tries > 0) it.help++; return E.example(pr, p.id, p.lv, p.ix); };
// Make-up set after two review misses in a row: Дунд for grades 3-6, Хүнд for 7-12 (never back to Хялбар / box 0).
const boostLv = pr => (pr.gr <= 6 ? 2 : 3);

E.item = function (pr, mode) {
  if (mode === 'review') { const due = E.due(pr); if (!due.length) return null;
    const mk = due.filter(id => pr.sk[id].mk > 0); if (mk.length) { const p = pickItem(pr, mk[0], boostLv(pr)); if (p) { p.mode = 'boost'; return p; } }
    const id = due[0]; const p = pickItem(pr, id, Math.random() < 0.5 ? 2 : 3); if (!p) return null; p.mode = 'review'; return p; } // most overdue first
  if (mode === 'challenge') return E.challengeItem(pr);
  if (!liveId(pr.cur)) return null; const s = S(pr, pr.cur); const p = pickItem(pr, pr.cur, s.lv); if (!p) return null; p.mode = 'learn';
  p.fade = 0; if (pr.fade && pr.fade.id === pr.cur && pr.fade.n > 0) { p.fade = pr.fade.n; pr.fade.n--; } // онолын хичээлийн дараах «хагас бодсон» жишээ (2 → 1 → 0 алхам)
  return p;
};
// Missed items among the last `win` window marks (the drop rule's count; teacher and test views).
const winMiss = s => (Array.isArray(s.w) ? s.w : []).slice(-E.RULES.win).filter(x => x === 'x').length;
E.winMiss = winMiss;
// Level change (up or down): a fresh window and a fresh count of clean answers.
function newLevel(s, lv, pk) { s.lv = lv; s.w = []; s.run = 0; s.err = 0; s.nl = 0; s.pk = pk; }
// Back from a prerequisite detour: the skill keeps the level it had (Step 8), with a fresh window.
function backFromStack(pr) { const back = pr.stack.pop(); pr.cur = back; const b = S(pr, back); b.fails = 0; b.run = 0; b.err = 0; b.w = []; b.nl = 0; b.nc = 0; b.pk = BK.p0; return { back, lv: b.lv }; }
// A finished learn item that brought no level gain (ng counts items since the skill last reached a NEW best level hi,
// so bouncing between Medium and Hard is not a gain): the two stuck rules. Returns extra fields for the result.
function stuckCheck(pr, id, s, cleanSolve, err) {
  const R = E.RULES; s.ng = (s.ng || 0) + 1; s.nc = cleanSolve ? 0 : (s.nc || 0) + 1;
  if (s.ng >= R.stuckN) { // long grind with no level gain: worked example, prerequisite, help flag
    s.ng = 0; s.nc = 0; flag(pr, id, 'Тусламж хэрэгтэй'); const pre = pickPre(pr, id, err);
    if (pre && pr.stack.length < R.stackMax) { pr.stack.push(id); pr.cur = pre; const q = S(pr, pre); q.st = 'learn'; newLevel(q, 1, BK.pReset); q.ng = 0; pr.fade = { id: pre, n: 2 }; return { stuck: true, open: pre, down: pre }; }
    return { stuck: true, open: id };
  }
  if (s.nc >= R.ncMax) { s.nc = 0; flag(pr, id, 'Тусламжтайгаар л бодож байна'); return { offer: id, nc: true }; }
  return {};
}
/* One answer to the item in `it` = {p, tries, help, t0, miss?}; res = MP.check(...) or {idk: true}. Returns { act, ... }.
   Within an item: 1st wrong -> hint, 2nd -> similar example, 3rd -> worked solution (reveal). None of these change the
   level by themselves; the item's single window mark is judged when the item ends. E.answer (below) wraps this and feeds
   the Step 9 activity record. */
const answerCore = function (pr, it, res) {
  const p = it.p, id = p.id, s = S(pr, id), ms = now() - it.t0, R = E.RULES; pr.last = now();
  if (p.mode === 'mix') return mixAnswer(pr, it, res, s, ms);
  if (res.ok) {
    E.logPush(pr, { t: now(), id, lv: p.lv, ok: true, try: it.tries, help: it.help, m: p.mode[0], ms });
    s.n++; s.ok++; solved(pr); const clean = it.tries === 0 && it.help === 0 && !p.fade; const note = it.tries > 0 ? 'fix' : it.help > 0 ? 'help' : null;
    if (p.mode === 'review') {
      if (it.miss) return { act: 'ok', note, review: true, forgot: true, clean, pts: E.award(pr, E.PTS.ok) }; // box already lowered at the miss
      s.rm = 0; s.box = Math.min(s.box + 1, R.gaps.length - 1); s.due = now() + R.gaps[s.box] * DAY; return { act: 'ok', note, review: true, clean, pts: E.award(pr, E.PTS.review) }; }
    if (p.mode === 'challenge') return { act: 'ok', note, challenge: true, clean, pts: E.award(pr, E.PTS.challenge) };
    if (p.mode === 'boost') return boostEnd(pr, s, { act: 'ok', note, clean, pts: E.award(pr, E.PTS.ok) });
    const g = guessOf(p); if (s.pk == null) s.pk = BK.p0;
    if (clean) s.pk = bkt(s.pk, true, g); else s.pk = Math.min(0.999, s.pk + (1 - s.pk) * BK.T * (it.tries ? 1 : 0.5));
    // The first correct answer after a level drop earns full points, clean or not (decisions.md A3).
    let pts = E.award(pr, clean || s.dn ? E.PTS.clean : E.PTS.ok); if ('dn' in s) delete s.dn;
    if (!it.miss) wPush(s, clean ? 'c' : 'a');
    s.run = clean ? s.run + 1 : 0; s.fails = 0; s.nl = wOf(s).filter(x => x === 'c').length; s.err = winMiss(s);
    if (it.miss) { const d = drop(pr, id, s, res.err, null); if (d) return Object.assign(d, { solved: true, note, pts }); }
    if (upOk(wOf(s))) {
      if (s.lv < 3) { newLevel(s, s.lv + 1, BK.p0); if (s.lv > (s.hi || 1)) { s.hi = s.lv; s.ng = 0; } else s.ng = (s.ng || 0) + 1; pts += E.award(pr, E.PTS.levelup); return { act: 'levelup', lv: s.lv, note, clean, pts }; }
      // Practising a skill that is already Чадварлаг or Эзэмшсэн (path «Давтах») never changes its state or review date
      // and pays no second proficient award.
      if (s.st === 'ok' || s.st === 'mast') { const kept = s.st; newLevel(s, 3, s.pk); s.ng = 0; pr.cur = null; return { act: 'proficient', again: true, kept, note, clean, pts }; }
      // Хүнд finished: Чадварлаг. Dependent skills unlock (E.ready); the first review is due tomorrow. A diagnosis saved by an
      // older build ('dp' without dv, counted 100 %) keeps its weight: no okT is written for it (see E.weight).
      const oldDp = s.st === 'dp' && s.dv !== 1; newLevel(s, 3, s.pk); s.st = 'ok'; if (!oldDp) s.okT = now(); ['rv', 'lg', 'rs', 'rl'].forEach(f => { delete s[f]; });
      s.ng = 0; s.box = 0; s.due = now() + R.gaps[0] * DAY; unflag(pr, id); pts += E.award(pr, E.PTS.proficient);
      if (pr.stack.length) return Object.assign({ act: 'proficient', note, clean, pts }, backFromStack(pr));
      pr.cur = null; return { act: 'proficient', note, clean, pts };
    }
    return Object.assign({ act: 'ok', note, clean, pts, pk: s.pk }, stuckCheck(pr, id, s, it.tries === 0 && it.help === 0, null));
  }
  // Wrong answer or «Мэдэхгүй». Only a real wrong answer makes the item a miss, and only once per item.
  it.tries++; const err = res.err || null; const k = res.idk ? 'unk' : (err && err.k) || 'unk';
  if (!res.idk) s.k[k] = (s.k[k] || 0) + 1; else it.help++;
  const first = !res.idk && !it.miss; if (first) it.miss = true;
  const fast = !res.idk && ms < R.fastMs;
  if (p.mode === 'review') {
    if (first) reviewMiss(s);
    if (it.tries < 2) return { act: 'hint', err, k, review: true, forgot: !!it.miss };
    logFail(pr, p, k, it, ms); s.n++; if (!it.miss) s.due = now() + DAY; // «Мэдэхгүй» only: same box, back tomorrow
    return { act: 'reveal', err, k, review: true, forgot: !!it.miss, boost: s.mk > 0 };
  }
  if (p.mode === 'challenge') { if (it.tries < 2) return { act: 'hint', err, k }; logFail(pr, p, k, it, ms); return { act: 'reveal', err, k, challenge: true }; }
  if (p.mode === 'boost') { if (it.tries === 1) return { act: 'hint', err, k, fast }; if (it.tries === 2) return { act: 'example', err, k, ex: E.example(pr, id, p.lv, p.ix) };
    logFail(pr, p, k, it, ms); s.n++; return boostEnd(pr, s, { act: 'reveal', err, k }); }
  if (first) { if (s.pk == null) s.pk = BK.p0; s.pk = bkt(s.pk, false, guessOf(p)); wPush(s, 'x'); s.run = 0; s.nl = wOf(s).filter(x => x === 'c').length; s.err = winMiss(s); }
  const left = R.drop - winMiss(s); // missed items left before a level drop
  if (it.tries === 1) return { act: 'hint', err, k, fast, left };
  if (it.tries === 2) return { act: 'example', err, k, ex: E.example(pr, id, p.lv, p.ix), left };
  logFail(pr, p, k, it, ms); s.n++; s.run = 0;
  if (!it.miss) { wPush(s, 'a'); return Object.assign({ act: 'reveal', err, k }, stuckCheck(pr, id, s, false, err)); } // shown after «Мэдэхгүй» only: assisted, not missed
  return drop(pr, id, s, err, k) || Object.assign({ act: 'reveal', err, k }, stuckCheck(pr, id, s, false, err));
};
/* A missed item just ended: too many misses among the last R.win marks -> exactly one level down (never below Хялбар).
   At Хялбар the prerequisite path stays as before: a short lesson, then the prerequisite skill if one is not yet solid. */
function drop(pr, id, s, err, k) {
  const R = E.RULES; if (!dropOk(wOf(s))) return null;
  k = k || (err && err.k) || 'unk'; const from = s.lv, auto = pr.gr <= R.autoEx; s.ng = (s.ng || 0) + 1; s.nc = 0;
  // The theory lesson is offered after a drop (opened by itself up to grade R.autoEx), never forced (Step 8).
  if (s.lv > 1) { newLevel(s, s.lv - 1, BK.pReset); s.dn = 1; if (s.st === 'dp' && s.lv === 1) s.st = 'learn'; pr.fade = { id, n: 2 }; return { act: 'down', err, k, lv: s.lv, from, offer: id, auto }; }
  newLevel(s, 1, BK.pReset); if (s.st === 'dp') s.st = 'learn'; s.fails++; const recent = pr.log.slice(-12).filter(l => !l.ok && l.k === k && l.id === id && l.m !== 'f').length;
  if (s.fails >= 3 || recent >= 3) flag(pr, id, s.fails >= 3 ? 'Олон удаа гацсан' : k === 'unk' ? 'Дараалан буруу эсвэл «Мэдэхгүй»' : `Нэг төрлийн алдаа давтагдаж байна: ${MP.K[k]}`);
  const pre = pickPre(pr, id, err);
  if (pre && pr.stack.length < R.stackMax) { pr.stack.push(id); pr.cur = pre; const q = S(pr, pre); q.st = 'learn'; newLevel(q, 1, BK.pReset); q.ng = 0; pr.fade = { id: pre, n: 2 }; flag(pr, id, 'Хялбар түвшинд 6 бодлогоос 3-ыг алдаад суурь сэдэв рүү буцсан'); return { act: 'reset', err, k, from, lv: 1, down: pre, offer: pre, auto }; }
  pr.fade = { id, n: 2 }; flag(pr, id, 'Хялбар түвшинд 6 бодлогоос 3-ыг алдсан'); return { act: 'reset', err, k, from, lv: 1, stuck: true, offer: id, auto };
}
// A missed review item: one box down, Эзэмшсэн -> Чадварлаг, back tomorrow; two in a row owe a make-up set. Never L1/box 0 reset.
// One box down for a Чадварлаг/Эзэмшсэн skill, never below box 1 once it got there (decisions.md A4: never back to box 0).
const boxDown = b => { b = b || 0; return Math.max(Math.min(1, b), b - 1); };
function reviewMiss(s) {
  s.box = boxDown(s.box); if (s.st === 'mast') { s.st = 'ok'; s.okT = now(); }
  s.due = now() + DAY; s.rm = (s.rm || 0) + 1; if (s.rm >= 2) { s.mk = E.RULES.boost; s.rm = 0; }
}
function boostEnd(pr, s, out) { s.mk = Math.max(0, (s.mk || 0) - 1); out.boost = true; if (!s.mk) { delete s.mk; s.due = now() + DAY; out.boostDone = true; } return out; }

/* ---------- mixed review «Холимог давтлага» (Mastery Challenge; decisions.md A6) ----------
   The only way to Эзэмшсэн. Grades 3-4: 2 skills, 5-12: 3 skills; RULES.mixPer (3) items per skill, at least
   RULES.mixNonMc (2) of them typed answers when the skill has them (teachers' review: 2 multiple-choice items were a 1/16
   guess). Runs saved with 2 items per skill are judged the same way (by their own item list). Unlocks once enough skills
   have been Чадварлаг for at least a day (2 for grades 3-4, 3 otherwise). Once a day, untimed, no hints or tutor, first
   attempt only. Per skill: all right -> Эзэмшсэн (+1 box), none right -> one step down (Эзэмшсэн -> Чадварлаг, Чадварлаг ->
   Хүнд practice), anything between -> unchanged.
   The run lives in pr.mix so a reload resumes it; it is marked for the day when it starts (no restarting for a better draw). */
const mixSize = pr => (pr.gr <= 4 ? 2 : 3); // skills per run; RULES.mixPer items each
/* A skill can enter a run when it is Чадварлаг for at least a day, Эзэмшсэн with its review due, or marked solid by the
   diagnostic ('dp', treated as Чадварлаг since okT 0) so it can still reach Эзэмшсэн. */
const mixReady = (pr, id) => { if (!liveId(id) || MP.byId[id].el || MP.byId[id].gr > pr.gr) return false; const s = pr.sk[id];
  if (s.st === 'dp') return true; if (s.st === 'mast') return s.due <= now();
  return s.st === 'ok' && (fin(s.okT) ? s.okT : 0) <= now() - DAY; };
/* A run left open on an earlier day (walked away, or the day rolled over mid-run) is judged on its answered items before
   anything else, so skipping a bad run is not a way out. Returns the results, or null when nothing was pending. */
E.mixSettle = function (pr) {
  const m = pr.mix; if (!isObj(m) || m.done || m.d === dKey(now())) return null;
  if (!m.r.length) { delete pr.mix; return null; } // nothing answered: nothing to judge, the slot is free
  return E.challengeFinish(pr);
};
E.challengeAvail = function (pr) {
  E.mixSettle(pr);
  const today = dKey(now()), m = isObj(pr.mix) && pr.mix.d === today ? pr.mix : null, n = mixSize(pr);
  const have = Object.keys(pr.sk).filter(id => mixReady(pr, id)).length;
  if (m && !m.done) return { ok: true, resume: true, size: m.q.length, need: n, have, done: false };
  return { ok: !m && have >= n, resume: false, size: n * E.RULES.mixPer, need: n, have, done: !!m };
};
// Today's items in order (p.mode 'mix', p.mi = index). Starts a run if none is open; null when not available.
E.challengeItems = function (pr) {
  const av = E.challengeAvail(pr); if (!av.ok) return null;
  if (!av.resume) {
    const n = mixSize(pr), rnd = a => a.map(x => [Math.random(), x]).sort((u, v) => u[0] - v[0]).map(x => x[1]);
    const ready = rnd(Object.keys(pr.sk).filter(id => mixReady(pr, id))).sort((a, b) => (pr.sk[a].okT || 0) - (pr.sk[b].okT || 0));
    let ids = ready.slice(0, n);
    // Grades 10-12: one of the skills comes from grades 7-9 when one is ready (ЭЕШ asks 7-12 as a whole).
    if (pr.gr >= 10 && !ids.some(id => MP.byId[id].gr >= 7 && MP.byId[id].gr <= 9)) { const b = ready.find(id => MP.byId[id].gr >= 7 && MP.byId[id].gr <= 9); if (b) ids[ids.length - 1] = b; }
    const q = []; ids.forEach(id => { let lv = 3, b = E.bank(id, 3); if (b.length < 2) { lv = 2; b = E.bank(id, 2); } mixPick(b, rnd).forEach(i => q.push([id, lv, i])); });
    if (!q.length) return null;
    pr.mix = { d: dKey(now()), q: rnd(q), r: [] };
  }
  const out = pr.mix.q.map(([id, lv, ix], i) => { const b = E.bank(id, lv), src = b[ix]; if (!src) return null; const p = Object.assign({}, src); p.mode = 'mix'; p.mi = i; return p; });
  if (!out.includes(null)) return out;
  // An item no longer exists (content update, bad import): judge what was answered (E.challengeFinish: only fully answered
  // skills change), then drop that run instead of locking the review for the day.
  if (pr.mix.r.length) E.challengeFinish(pr);
  delete pr.mix; return av.resume ? E.challengeItems(pr) : null;
};
// RULES.mixPer item indexes from one bank level, typed answers first: at least RULES.mixNonMc non-multiple-choice items
// when the bank has them, the rest drawn from everything left.
function mixPick(b, rnd) {
  const R = E.RULES, nm = rnd(b.filter(x => x.type !== 'mc').map(x => x.ix)), first = nm.slice(0, R.mixNonMc);
  const rest = rnd(b.map(x => x.ix).filter(i => !first.includes(i)));
  return first.concat(rest).slice(0, R.mixPer);
}
function mixAnswer(pr, it, res, s, ms) {
  const m = pr.mix, i = it.p.mi; it.tries++; const live = isObj(m) && Array.isArray(m.q) && Array.isArray(m.r), first = live && m.r[i] === undefined && i === m.r.length;
  if (first) m.r.push(res.ok ? 1 : 0); const left = live ? m.q.length - m.r.length : 0; // the run may be gone (import, repair)
  E.logPush(pr, { t: now(), id: it.p.id, lv: it.p.lv, ok: !!res.ok, k: res.ok ? null : res.idk ? 'unk' : (res.err && res.err.k) || 'unk', try: 0, help: 0, m: 'x', ms, idk: !!res.idk });
  if (res.ok) { s.n++; s.ok++; solved(pr); return { act: 'ok', mix: true, pts: E.award(pr, E.PTS.ok), left }; }
  s.n++; return { act: 'reveal', mix: true, err: res.err || null, k: res.idk ? 'unk' : (res.err && res.err.k) || 'unk', left };
}
/* Applies the run's results once. Only answered items count: a skill is judged when all of its items were answered, and a
   skill with some unanswered items stays as it is (part: true). Returns [{ id, n, ok, from, to, part? }] for skills with at
   least one answer (n: answered items; to: the new st, or 'learn' for Хүнд practice). */
E.challengeFinish = function (pr) {
  const m = pr.mix; if (!isObj(m) || m.done) return null; m.done = true; const R = E.RULES, by = {}, out = [];
  m.q.forEach(([id], i) => { if (!by[id]) by[id] = [0, 0, 0]; by[id][2]++; if (i < m.r.length) { by[id][0]++; if (m.r[i] === 1) by[id][1]++; } });
  Object.keys(by).forEach(id => { if (!liveId(id)) return; const [n, k, all] = by[id]; if (!n) return; const s = S(pr, id), from = s.st;
    if (n < all) { out.push({ id, n, ok: k, from, to: s.st, part: true }); return; }
    if (k === n) { ['rv', 'lg', 'rs', 'rl'].forEach(f => { delete s[f]; }); if (s.st !== 'mast') { const first = !(s.mast > 0); s.st = 'mast'; s.mast = now(); if (first) E.award(pr, E.PTS.mastered); } s.rm = 0; s.box = Math.min((s.box || 0) + 1, R.gaps.length - 1); s.due = now() + R.gaps[s.box] * DAY; }
    else if (k === 0) { if (s.st === 'mast') { s.st = 'ok'; s.okT = now(); s.box = boxDown(s.box); s.due = now() + DAY; }
      else if (s.st === 'ok' || s.st === 'dp') { s.st = 'learn'; s.lv = 3; s.w = []; s.run = 0; s.nl = 0; s.pk = BK.pReset; } }
    out.push({ id, n, ok: k, from, to: s.st }); });
  // A skill that became Эзэмшсэн moved this week (Step 9 active week; the app grants the mastery drop from `out`).
  const up = out.filter(x => x.to === 'mast' && x.from !== 'mast'); if (up.length) { const r = wrec(pr, ubWeek(now()), true); r.u = Math.min(1000, r.u + up.length); r.s = String(up[0].id).slice(0, 40); }
  return out;
};
// Every answer also feeds the Step 9 activity record (finish line, weekly minutes, active week).
E.answer = function (pr, it, res) { const a = answerCore(pr, it, res); if (track(pr, it, res, a)) a.weekActive = true; return a; }; // weekActive: this answer made the week active, once
function pickPre(pr, id, err) {
  const sk = MP.sk(id); const cand = []; if (!sk) return null;
  if (err && err.pre && MP.byId[err.pre] && MP.byId[err.pre].gr <= sk.gr) cand.push(err.pre);
  sk.p.forEach(q => { if (MP.byId[q] && MP.byId[q].gr <= pr.gr) cand.push(q); });
  return cand.find(q => { const st = (pr.sk[q] || {}).st; return st !== 'mast' && st !== 'ok' && !pr.stack.includes(q) && q !== pr.cur; }) || null;
}
function logFail(pr, p, k, it, ms) { E.logPush(pr, { t: now(), id: p.id, lv: p.lv, ok: false, k, try: it.tries, help: it.help, m: p.mode[0], ms, idk: !!it.idk }); }
function unflag(pr, id) { pr.flags.forEach(f => { if (f.id === id && !f.done) { f.done = true; f.auto = now(); } }); } // сэдвээ эзэмшвэл дохио өөрөө хаагдана
E.openFlags = pr => pr.flags.filter(f => !f.done && liveId(f.id) && !okSt((own(pr.sk, f.id) ? pr.sk[f.id] : {}).st)); // a flag on a removed skill stays stored, not shown
const HELP = 'Тусламж хэрэгтэй';
// An open «Тусламж хэрэгтэй» flag is never replaced by a weaker reason (only its time moves).
function flag(pr, id, why) { const f = pr.flags.find(x => x.id === id && !x.done); if (f) { f.t = now(); if (f.why !== HELP) f.why = why; return; } pr.flags.push({ id, why, t: now(), done: false }); }

/* ---------- сэдлийн дохио, долоо хоногийн харьцуулалт ---------- */
E.signals = function (pr) {
  const L = pr.log.filter(l => l.m !== 'f').slice(-10), out = [];
  if (L.length >= 5 && L.filter(l => !l.ok && l.ms < E.RULES.fastMs).length >= 3) out.push('fast');
  if (L.length >= 4 && L.slice(-4).every(l => !l.ok)) out.push('stuck');
  if (L.filter(l => l.idk).length >= 4) out.push('idk');
  if (pr.log.length && now() - pr.last > 7 * DAY) out.push('away');
  return out;
};
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const weekStart = t => { const d = new Date(dayStart(t)); const w = (d.getDay() + 6) % 7; return d.getTime() - w * DAY; };
E.dayStart = dayStart; E.weekStart = weekStart;
const att = m => m !== 'd' && m !== 't' && m !== 'f'; // counted as practice: not diagnostic, lesson or format note
E.today = pr => { const a = dayStart(now()); return pr.log.filter(l => l.t >= a && att(l.m)).length + E.aggRows(pr).reduce((s, r) => s + (r.d >= a && att(r.m) ? r.c : 0), 0); };
E.week = function (pr, off) {
  const a = weekStart(now()) - (off || 0) * 7 * DAY, b = a + 7 * DAY; const L = pr.log.filter(l => l.t >= a && l.t < b && att(l.m));
  let first = L.filter(l => l.ok && !l.try && !l.help).length, done = L.length, help = L.filter(l => l.help).length; const D = new Set(L.map(l => dayStart(l.t)));
  E.aggRows(pr).forEach(r => { if (r.d < a || r.d >= b || !att(r.m)) return; first += r.f; done += r.c; help += r.h; D.add(r.d); });
  const days = D.size; const mast = Object.values(pr.sk).filter(s => s.mast >= a && s.mast < b).length;
  return { done, first, acc: done ? Math.round(first / done * 100) : 0, days, mast, help };
};
E.errProfile = function (pr) { const c = {}; pr.log.filter(l => !l.ok && l.k).slice(-200).forEach(l => { c[l.k] = (c[l.k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
E.retention = function (pr) { const L = pr.log.filter(l => l.m === 'r'); let n = L.length, ok = L.filter(l => l.ok && !l.try).length; E.aggRows(pr).forEach(r => { if (r.m === 'r') { n += r.c; ok += r.nt; } }); return { n, ok }; };

/* ---------- Step 9: finish line, weekly minutes, active weeks, play economy ----------
   Stored additively in pr.act (see normAct). A "day" is an Asia/Ulaanbaatar calendar day (UTC+8), a week runs Monday-Sunday.
   Minutes: each answer adds the time since the item was shown (or since the previous answer on the same item), at most
   RULES.idleCap per answer, so a phone left open adds one capped segment, never the whole gap; reading feedback between items,
   lessons and the diagnostic add nothing. A week is active with >= awDays days of >= sessMin solved items AND >= awUps skills moved. */
const ubWeek = t => Math.floor((ubDay(t) + 3) / 7), ubWd = t => (ubDay(t) + 3) % 7; // 1970-01-01 was a Thursday
E.ubWeek = ubWeek; E.ubWd = ubWd;
function recCredited(r) { return recActive(r) && r.c === 1; }
function recActive(r) { const R = E.RULES; return isObj(r) && Array.isArray(r.n) && r.n.filter(x => fin(x) && x >= R.sessMin).length >= R.awDays && fin(r.u) && r.u >= R.awUps; }
function wrec(pr, wk, make) {
  if (!isObj(pr.act)) { if (!make) return null; pr.act = { w: {}, o: 0 }; }
  const A = pr.act; if (!isObj(A.w)) { if (!make) return null; A.w = {}; }
  let r = A.w[wk]; if (isObj(r) && Array.isArray(r.n) && r.n.length === 7 && Array.isArray(r.pl) && r.pl.length === 7) return r;
  if (!make) return null; r = A.w[wk] = { n: [0, 0, 0, 0, 0, 0, 0], pl: [0, 0, 0, 0, 0, 0, 0], u: 0, ms: 0, c: 0 };
  const ks = Object.keys(A.w).filter(k => +k !== +wk); if (ks.length + 1 > E.RULES.awKeep) ks.sort((a, b) => a - b).slice(0, ks.length + 1 - E.RULES.awKeep).forEach(k => { if (recCredited(A.w[k])) A.o = (fin(A.o) ? A.o : 0) + 1; delete A.w[k]; });
  return r;
}
function track(pr, it, res, a) {
  const R = E.RULES, t = now(), r = wrec(pr, ubWeek(t), true), ms = t - it.t0, add = Math.max(0, Math.min(R.idleCap, ms - (fin(it.mc) ? it.mc : 0)));
  it.mc = Math.max(ms, fin(it.mc) ? it.mc : 0); r.ms = Math.min(7 * DAY, r.ms + add);
  if (res.ok) r.n[ubWd(t)] = Math.min(5000, r.n[ubWd(t)] + 1);
  if (a.act === 'levelup' || (a.act === 'proficient' && !a.again)) { r.u = Math.min(1000, r.u + 1); r.s = String(it.p.id).slice(0, 40); }
  // Credit a week once: act.b only ever grows, act.t is the highest answer time seen (a clock moved back cannot reopen an old week).
  const A = pr.act, wk = ubWeek(t), T = Math.max(t, fin(A.t) ? A.t : 0); A.t = T;
  if (r.c !== 1 && recActive(r) && r.ms >= R.awMs && wk > (fin(A.b) ? A.b : -1) && (!fin(A.l) || !A.l || T - A.l >= R.awGap)) { r.c = 1; A.b = wk; A.l = T; return true; }
  return false;
}
// Daily finish line for grades 3-6: null for grades 7-12 (no daily problem count there).
E.dayN = pr => { const r = wrec(pr, ubWeek(now()), false); return r ? r.n[ubWd(now())] : 0; };
E.line = pr => { if (!pr || pr.gr > 6) return null; const T = (E.RULES.line.find(x => pr.gr <= x[0]) || E.RULES.line[E.RULES.line.length - 1])[1], n = E.dayN(pr); return { n, T, done: n >= T, left: Math.max(0, T - n), pct: Math.min(1, n / T) }; };
// Weekly minutes goal of a grade 7-12 student (one of RULES.wkChoices).
E.wkOpts = pr => (pr && pr.gr >= 11 ? E.RULES.wkChoices.concat(E.RULES.wkMore) : E.RULES.wkChoices); // 150 is offered to grades 11-12 only
E.wkGoal = pr => (pr && E.wkOpts(pr).includes(pr.wg) ? pr.wg : E.RULES.wkDef);
E.weekAct = function (pr, off) {
  const R = E.RULES, wk = ubWeek(now()) - (off || 0), r = wrec(pr, wk, false), n = r ? r.n : [], days = n.filter(x => x >= R.sessMin).length, ups = r ? r.u : 0, ms = r ? r.ms : 0;
  return { wk, days, ups, ms, min: Math.floor(ms / 60000), solved: n.reduce((x, y) => x + y, 0), active: days >= R.awDays && ups >= R.awUps, credited: !!r && r.c === 1, skill: r && typeof r.s === 'string' && liveId(r.s) ? r.s : null };
};
E.activeList = pr => (isObj(pr && pr.act) && isObj(pr.act.w) ? Object.keys(pr.act.w).filter(k => recCredited(pr.act.w[k])).map(Number).sort((a, b) => b - a) : []);
E.minPct = pr => Math.min(1, E.weekAct(pr).min / E.wkGoal(pr));
E.activeWeeks = pr => { const A = pr && pr.act; if (!isObj(A)) return 0; let n = fin(A.o) ? A.o : 0; if (isObj(A.w)) Object.keys(A.w).forEach(k => { if (recCredited(A.w[k])) n++; }); return n; };
// Play economy. Every game has a kind: 'maths' games (js/games.js: pop, mrace, mshagai) cost less and are not capped.
E.GAMEKIND = { star: 'play', mem: 'play', race: 'play', jump: 'play', shagai: 'play', simon: 'play', whack: 'play', pop: 'maths', mrace: 'maths', mshagai: 'maths' }; // maths games cost 40 and are not counted in the daily pure-play cap
E.gameKind = id => (own(E.GAMEKIND, id) && E.GAMEKIND[id] === 'maths' ? 'maths' : 'play');
E.gamesOn = pr => !!pr && pr.goff !== true && (pr.gr <= 6 || pr.gon === true); // grades 7-12 opt in; a parent or teacher can switch games off
E.gameCost = (pr, id) => (pr.gr >= 7 ? E.RULES.teen : E.gameKind(id) === 'maths' ? E.RULES.maths : E.RULES.play);
E.gameCapped = (pr, id) => pr.gr >= 7 || E.gameKind(id) === 'play';
E.gamesToday = pr => { const r = wrec(pr, ubWeek(now()), false); return r ? r.pl[ubWd(now())] : 0; };
E.gameCheck = function (pr, id) {
  const cost = E.gameCost(pr, id); if (!E.gamesOn(pr)) return { ok: false, why: 'off', cost };
  if (E.gameCapped(pr, id) && E.gamesToday(pr) >= E.RULES.playCap) return { ok: false, why: 'cap', cost };
  if ((pr.pts || 0) < cost) return { ok: false, why: 'pts', cost }; return { ok: true, cost };
};
E.gamePay = function (pr, id) { const c = E.gameCheck(pr, id); if (!c.ok) return c; pr.pts = (pr.pts || 0) - c.cost; if (E.gameCapped(pr, id)) { const r = wrec(pr, ubWeek(now()), true), d = ubWd(now()); r.pl[d] = Math.min(50, r.pl[d] + 1); } return c; };
})();
/* санг хадгалахгүйгээр тоолох (Сан хуудас) */
MP.E.count = function (id, lv) { if (MP.skId(id) !== id) return 0; const sk = MP.byId[id], keys = new Set(); for (let i = 0; i < MP.PER * 6 && keys.size < MP.PER; i++) { let p; try { p = sk.g(new MP.R(MP.hash(id + '|' + lv + '|' + i)), lv); } catch (e) { continue; } if (p) keys.add(p.q + '|' + (p.fig || '') + (p.opts ? '|' + p.opts.map(o => o.h).sort().join('~') : '')); } return keys.size; };
