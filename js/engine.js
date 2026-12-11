/* Mathlab — хөдөлгүүр: оношилгоо, нөхөх замнал, шатлалтай тусламж, давтлага, сэдэл.
   Босго (2 дараалсан зөв, 3 алдаа, 1/3/7/21 хоног, сард 2400 г.м.) нь туршиж батлах САНАЛ, баталгаажсан дүрэм биш. */
(function () {
'use strict';
const MP = globalThis.MP; const E = MP.E = {};
const DAY = 864e5, now = () => Date.now();
E.RULES = { runUp: 2, errReset: 3, gaps: [1, 3, 7, 21, 60], stackMax: 4, fastMs: 3000, month: 2400 };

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
E.fresh = () => ({ v: 1, profs: {}, cur: null, auth: { admin: null, teachers: [], salt: Math.random().toString(36).slice(2) }, set: { month: 2400 }, sess: null });
E.load = function () { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { } if (!s || s.v !== 1) s = E.fresh(); const f = E.fresh();
  s.auth = Object.assign(f.auth, s.auth || {}); s.set = Object.assign(f.set, s.set || {}); if (!('sess' in s)) s.sess = null;
  Object.values(s.profs || {}).forEach(p => { p.cnt = p.cnt || {}; if (p.tot == null) p.tot = (p.log || []).filter(l => l.ok && l.m !== 'd').length; if (!('pet' in p)) p.pet = null; if (!('pin' in p)) p.pin = null; if (!('ppin' in p)) p.ppin = null; });
  return s; };
E.save = function (st) { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } };
E.newProf = function (name, gr, interests) {
  return { id: 'p' + now().toString(36) + Math.random().toString(36).slice(2, 5), name: String(name).slice(0, 30), gr, interests: interests || [], created: now(),
    sk: {}, seen: {}, stack: [], probe: null, cur: null, diags: [], dg: null, log: [], flags: [], refl: [], att: [], last: now(), cnt: {}, tot: 0, pet: null, pin: null, ppin: null, goal: { daily: 0, days: [] }, opt: {} };
};
const S = (pr, id) => (pr.sk[id] = pr.sk[id] || { st: 'new', lv: 1, run: 0, err: 0, n: 0, ok: 0, fails: 0, box: 0, due: 0, k: {}, mast: 0 });
E.S = S;

/* ---------- оношилгоо: салбар бүрт ангиар хоёртын хайлт ---------- */
E.strandGrades = (s, maxG) => MP.GRADES.filter(g => g <= maxG && MP.skills.some(k => k.gr === g && MP.dOf(k.s) === s));
E.diagStart = function (pr) {
  pr.dg = { round: pr.diags.length, si: 0, t0: now(), items: 0, k: {}, read: 0, idk: 0,
    st: MP.DKEYS.map(s => { const gs = E.strandGrades(s, pr.gr); return { s, gs, lo: 0, hi: gs.length - 1, best: -1, test: null, gaps: [], tested: [], done: !gs.length }; }) };
  return E.diagNext(pr);
};
function diagTest(pr, T) {
  const mid = Math.floor((T.lo + T.hi + 1) / 2), g = T.gs[mid];
  const cands = MP.skills.filter(k => k.gr === g && MP.dOf(k.s) === T.s && !k.el && !T.tested.includes(k.id));
  const sk = cands[Math.floor(Math.random() * cands.length)] || MP.skills.find(k => k.gr === g && MP.dOf(k.s) === T.s);
  T.tested.push(sk.id); T.test = { mid, id: sk.id, ok: 0, bad: 0, n: 0 };
}
E.diagNext = function (pr) {
  const d = pr.dg; if (!d) return null;
  while (d.si < d.st.length && d.st[d.si].done) d.si++;
  if (d.si >= d.st.length) return null;
  const T = d.st[d.si]; if (!T.test) diagTest(pr, T);
  const par = d.round % 2; // давтан оношилгоо өөр бодлого (тэгш/сондгой индекс)
  return pickItem(pr, T.test.id, 2, i => i % 2 === par);
};
E.diagAnswer = function (pr, p, res, ms) {
  const d = pr.dg, T = d.st[d.si], t = T.test; d.items++; t.n++;
  if (res.ok) t.ok++; else { t.bad++; const k = res.idk ? 'unk' : (res.err && res.err.k) || 'unk'; d.k[k] = (d.k[k] || 0) + 1; if (k === 'read') d.read++; if (res.idk) d.idk++; }
  pr.log.push({ t: now(), id: p.id, lv: 2, ok: !!res.ok, k: res.ok ? null : (res.idk ? 'unk' : res.err && res.err.k), m: 'd', ms });
  let verdict = null; if (t.ok >= 2) verdict = true; else if (t.bad >= 2) verdict = false;
  if (verdict === null) return { more: true };
  if (verdict) { T.best = t.mid; T.lo = t.mid + 1; } else { T.gaps.push(t.id); T.hi = t.mid - 1; }
  T.test = null; if (T.lo > T.hi) { T.done = true; d.si++; }
  return { more: true, strandDone: T.done };
};
E.diagProgress = pr => { const d = pr.dg; if (!d) return 1; const tot = d.st.reduce((s, T) => s + Math.max(1, Math.ceil(Math.log2(T.gs.length + 1))), 0); const dn = d.st.reduce((s, T) => s + (T.done ? Math.max(1, Math.ceil(Math.log2(T.gs.length + 1))) : T.tested.length - (T.test ? 1 : 0)), 0); return Math.min(1, dn / tot); };
E.diagFinish = function (pr) {
  const d = pr.dg; const res = { t: now(), round: d.round, items: d.items, k: d.k, read: d.read, idk: d.idk, st: {} };
  d.st.forEach(T => { res.st[T.s] = { secure: T.best >= 0 ? T.gs[T.best] : 2, top: T.gs[T.gs.length - 1] || pr.gr, gaps: T.gaps.slice() }; });
  pr.diags.push(res); pr.dg = null; E.buildPath(pr); return res;
};

/* ---------- хувийн замнал ---------- */
const ORD = { N: 0, A: 1, G: 2, M: 2, S: 3 };
E.buildPath = function (pr) {
  const r = pr.diags[pr.diags.length - 1]; if (!r) return;
  MP.skills.forEach(k => { if (k.gr > pr.gr) return; const sec = (r.st[MP.dOf(k.s)] || {}).secure || 2; const s = S(pr, k.id); if (k.gr <= sec && s.st === 'new') s.st = 'dp'; });
  Object.values(r.st).forEach(x => x.gaps.forEach(id => { const s = S(pr, id); if (s.st === 'dp' || s.st === 'new') s.st = 'gap'; }));
};
E.pathList = function (pr) {
  return MP.skills.filter(k => k.gr <= pr.gr && !k.el).filter(k => { const s = pr.sk[k.id]; return !s || s.st !== 'dp'; })
    .sort((a, b) => a.gr - b.gr || ((pr.sk[b.id] || {}).st === 'gap') - ((pr.sk[a.id] || {}).st === 'gap') || ORD[a.s] - ORD[b.s] || MP.skills.indexOf(a) - MP.skills.indexOf(b));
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
  if (!pr.cur) return null; const s = S(pr, pr.cur); const p = pickItem(pr, pr.cur, s.lv); p.mode = 'learn'; return p;
};
/* it = {p, tries, help, t0}; res = MP.check(...) эсвэл {idk:true}. Буцаах: { act, ... } */
E.answer = function (pr, it, res) {
  const p = it.p, id = p.id, s = S(pr, id), ms = now() - it.t0, R = E.RULES; pr.last = now();
  if (res.ok) {
    pr.log.push({ t: now(), id, lv: p.lv, ok: true, try: it.tries, help: it.help, m: p.mode[0], ms }); if (pr.log.length > 4000) pr.log.splice(0, 500);
    s.n++; s.ok++; solved(pr); const clean = it.tries === 0 && it.help === 0; const note = it.tries > 0 ? 'fix' : it.help > 0 ? 'help' : null;
    if (p.mode === 'review') { s.box = Math.min(s.box + 1, R.gaps.length - 1); s.due = now() + R.gaps[s.box] * DAY; return { act: 'ok', note, review: true, clean }; }
    if (p.mode === 'challenge') return { act: 'ok', note, challenge: true, clean };
    if (clean) s.run++; if (it.help > 1) s.run = 0; s.fails = 0;
    if (s.run >= R.runUp) {
      s.run = 0; s.err = 0; if (s.lv < 3) { s.lv++; return { act: 'levelup', lv: s.lv, note, clean }; }
      s.st = 'mast'; s.mast = now(); s.box = 0; s.due = now() + R.gaps[0] * DAY; unflag(pr, id);
      if (pr.stack.length) { const back = pr.stack.pop(); pr.cur = back; const b = S(pr, back); b.fails = 0; b.lv = 1; b.run = 0; b.err = 0; return { act: 'mastered', back, note, clean }; }
      pr.cur = null; return { act: 'mastered', note, clean };
    }
    return { act: 'ok', note, clean };
  }
  // буруу эсвэл «Мэдэхгүй» — хоёулаа «алдаа» гэж тоологдоно
  it.tries++; const err = res.err || null; const k = res.idk ? 'unk' : (err && err.k) || 'unk';
  if (!res.idk) s.k[k] = (s.k[k] || 0) + 1; else it.help++;
  const fast = !res.idk && ms < R.fastMs;
  if (p.mode === 'review') {
    if (it.tries < 2) return { act: 'hint', err, k };
    s.box = 0; s.st = 'learn'; s.lv = 1; s.run = 0; s.err = 0; logFail(pr, p, k, it, ms); return { act: 'reveal', err, k, relearn: true };
  }
  if (p.mode === 'challenge') { if (it.tries < 2) return { act: 'hint', err, k }; logFail(pr, p, k, it, ms); return { act: 'reveal', err, k, challenge: true }; }
  s.err = (s.err || 0) + 1;
  if (s.err >= R.errReset) {
    logFail(pr, p, k, it, ms); s.n++; s.fails++; s.run = 0; s.err = 0;
    const recent = pr.log.slice(-12).filter(l => !l.ok && l.k === k && l.id === id).length;
    if (s.fails >= 3 || recent >= 3) flag(pr, id, s.fails >= 3 ? 'Олон удаа гацсан' : k === 'unk' ? 'Дараалан буруу эсвэл «Мэдэхгүй»' : `Нэг төрлийн алдаа давтагдаж байна: ${MP.K[k]}`);
    if (s.lv > 1) { s.lv = 1; return { act: 'reset', err, k, lv: 1 }; }
    const pre = pickPre(pr, id, err);
    if (pre && pr.stack.length < R.stackMax) { pr.stack.push(id); pr.cur = pre; const q = S(pr, pre); q.st = 'learn'; q.lv = 1; q.run = 0; q.err = 0; flag(pr, id, 'Хялбар түвшинд 3 алдаад суурь сэдэв рүү буцсан'); return { act: 'reset', err, k, down: pre }; }
    flag(pr, id, 'Хялбар түвшинд 3 удаа алдсан'); return { act: 'reset', err, k, lv: 1, stuck: true };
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
E.today = pr => pr.log.filter(l => l.t >= dayStart(now()) && l.m !== 'd').length;
E.week = function (pr, off) {
  const a = weekStart(now()) - (off || 0) * 7 * DAY, b = a + 7 * DAY; const L = pr.log.filter(l => l.t >= a && l.t < b && l.m !== 'd');
  const first = L.filter(l => l.ok && !l.try && !l.help).length; const done = L.length; const days = new Set(L.map(l => dayStart(l.t))).size;
  const mast = Object.values(pr.sk).filter(s => s.mast >= a && s.mast < b).length; const help = L.filter(l => l.help).length;
  return { done, first, acc: done ? Math.round(first / done * 100) : 0, days, mast, help };
};
E.errProfile = function (pr) { const c = {}; pr.log.filter(l => !l.ok && l.k).slice(-200).forEach(l => { c[l.k] = (c[l.k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
E.retention = function (pr) { const L = pr.log.filter(l => l.m === 'r'); const ok = L.filter(l => l.ok && !l.try).length; return { n: L.length, ok }; };
})();
/* санг хадгалахгүйгээр тоолох (Сан хуудас) */
MP.E.count = function (id, lv) { const sk = MP.byId[id], keys = new Set(); for (let i = 0; i < MP.PER * 6 && keys.size < MP.PER; i++) { let p; try { p = sk.g(new MP.R(MP.hash(id + '|' + lv + '|' + i)), lv); } catch (e) { continue; } if (p) keys.add(p.q + '|' + (p.fig || '') + (p.opts ? '|' + p.opts.map(o => o.h).sort().join('~') : '')); } return keys.size; };
