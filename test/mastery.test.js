// Item-based levelling, review and mixed review (decisions.md section A). Run: node test/mastery.test.js
'use strict';
require('./harness.js'); // sets --no-sparkplug before any vm compile (V8 GC crash workaround, see harness.js)
global.localStorage = { _s: {}, getItem(k) { return this._s[k] || null; }, setItem(k, v) { this._s[k] = v; }, removeItem(k) { delete this._s[k]; }, key(i) { return Object.keys(this._s)[i]; }, get length() { return Object.keys(this._s).length; } };
const fs = require('fs'), path = require('path'), vm = require('vm'), dir = path.join(__dirname, '..', 'js');
for (const f of ['core', 'g-primary', 'g-suuri', 'g-ahlah', 'engine']) vm.runInThisContext(fs.readFileSync(path.join(dir, f + '.js'), 'utf8'));
const E = MP.E, DAY = 864e5; let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
const W = { ok: false }, R = { ok: true }, it = p => ({ p, tries: 0, help: 0, t0: Date.now() - 9000 });
// One learn item: `w` wrong answers, then a correct one unless the item already ended (solution shown or level changed).
const item = (p, w, opt) => { opt = opt || {}; const x = it(E.item(p, opt.mode)); if (opt.help) x.help = 1; let a;
  for (let i = 0; i < w; i++) { a = E.answer(p, x, opt.idk ? { ok: false, idk: true } : W); if (['reveal', 'down', 'reset'].includes(a.act)) return a; } return E.answer(p, x, R); };
const learner = (gr, id, lv) => { const p = E.newProf('T', gr, []); E.start(p, id); const s = E.S(p, id); s.lv = lv || 1; return [p, s]; };

// 1. ✓✗✓✓ levels up: one miss does not reset progress.
{ const [p, s] = learner(7, 'g7_eq'); const acts = [item(p, 0), item(p, 1), item(p, 0), item(p, 0)].map(a => a.act);
  ok(acts.join() === 'ok,ok,ok,levelup' && s.lv === 2, '✓✗✓✓ -> Дунд on the 4th item: ' + acts.join()); }
// ✓✓a✓ does not (hinted correct breaks the run and is not clean); one more clean does.
{ const [p, s] = learner(7, 'g7_eq'); item(p, 0); item(p, 0); const h = item(p, 0, { help: true }); ok(h.act === 'ok' && h.note === 'help' && E.need(p, 'g7_eq').need === 2, 'hinted correct: not counted, not a miss; need 2 (' + E.need(p, 'g7_eq').need + ')');
  ok(item(p, 0).act === 'ok' && item(p, 0).act === 'levelup' && s.lv === 2, '✓✓(hint)✓✓ -> Дунд'); }
// 2. Down: 3 misses in the last 6 items -> exactly one level (Хүнд -> Дунд), 2 misses do not.
{ const [p, s] = learner(7, 'g7_eq', 3); item(p, 1); item(p, 0); item(p, 1); ok(s.lv === 3, '2 misses in 3 items: stays Хүнд');
  const a = item(p, 3); ok(a.act === 'down' && a.lv === 2 && s.lv === 2 && s.w.length === 0, '3rd missed item (solution shown) -> Дунд, not Хялбар: ' + a.act + ' lv ' + s.lv);
  const f = item(p, 1); ok(f.act === 'ok' && f.pts === E.PTS.clean, 'first correct after the drop earns full points even if not clean: ' + f.pts); }
{ const [p, s] = learner(7, 'g7_eq', 3); [1, 'h', 'h', 1, 'h', 'h', 1].forEach(w => (w === 'h' ? item(p, 0, { help: true }) : item(p, w))); ok(s.lv === 3, '3 misses spread over 7 items (never 3 in the last 6): no drop'); }
{ const [p, s] = learner(7, 'g7_eq', 2); [1, 1, 1].forEach(w => item(p, w)); ok(s.lv === 1, 'Дунд -> Хялбар'); }
// 3. Three wrong attempts on one item are one miss; «Мэдэхгүй» and hints are never a miss.
{ const [p, s] = learner(7, 'g7_eq', 3); const a = item(p, 3); ok(a.act === 'reveal' && s.lv === 3 && s.w.join() === 'x', '3 wrong attempts = 1 miss, stays Хүнд');
  item(p, 3); ok(s.lv === 3 && s.w.join() === 'x,x', 'two such items: still Хүнд'); }
{ const [p, s] = learner(7, 'g7_eq', 2); for (let i = 0; i < 8; i++) item(p, 2, { idk: true }); ok(s.lv === 2 && s.w.every(m => m === 'a'), '«Мэдэхгүй» on 8 items: no miss, no drop'); }
{ const [p, s] = learner(7, 'g7_eq', 2); const x = it(E.item(p)); E.answer(p, x, { ok: false, idk: true }); E.answer(p, x, W); E.answer(p, x, R); ok(s.w.join() === 'x', '«Мэдэхгүй» then a wrong answer on the same item: one miss'); }
// 4. E.need is exact: for random histories, the counter says k and the k-th clean item (not earlier) changes the level.
{ let fails = 0; for (let t = 0; t < 300; t++) { const [p, s] = learner(7, 'g7_eq', 1 + (t % 3)); const lv0 = s.lv;
    for (let i = 0, n = t % 6; i < n; i++) { const r = (t * 7 + i * 13) % 5; item(p, r === 0 ? 1 : 0, { help: r === 1 }); if (s.lv !== lv0 || s.st !== 'learn') break; }
    if (s.lv !== lv0 || s.st !== 'learn') continue; const nd = E.need(p, 'g7_eq'); let k = 0, a;
    do { a = E.answer(p, it(E.item(p)), R); k++; } while (a.act === 'ok' && k < 8);
    if (k !== nd.need || nd.next !== (lv0 === 3 ? 'ok' : lv0 + 1)) { fails++; if (fails < 4) console.log('need mismatch', JSON.stringify(nd), k, a.act); } }
  ok(fails === 0, 'E.need matches the engine on 300 random histories (' + fails + ' mismatches)'); }
{ const p = E.newProf('T', 7, []); p.sk.g7_eq = { st: 'learn', lv: 2, run: 2, err: 0, n: 5, ok: 4, fails: 0, box: 0, due: 0, k: {}, mast: 0, pk: 0.8, nl: 4 };
  const nd = E.need(p, 'g7_eq'); ok(nd.need === 1 && nd.next === 3 && !('w' in p.sk.g7_eq), 'old state without a window: nl seeds 2 clean marks, need 1; E.need does not write'); }
// 5. Хүнд finished -> Чадварлаг, review tomorrow; mlevel names.
{ const [p, s] = learner(7, 'g7_eq', 3); item(p, 0); item(p, 0); const a = item(p, 0);
  ok(a.act === 'proficient' && s.st === 'ok' && s.box === 0 && Math.abs(s.due - Date.now() - DAY) < 5000 && E.mlevel(p, 'g7_eq') === 3, 'Хүнд 3 clean -> Чадварлаг, review due in 1 day');
  ok(E.LVN.join() === 'Эхлээгүй,Эхэлсэн,Танил,Чадварлаг,Эзэмшсэн', 'five state names');
  const [q, t] = learner(7, 'g7_int', 3); t.n = 4; ok(E.mlevel(q, 'g7_int') === 2, 'practising at Хүнд is Танил, not Чадварлаг'); }
// 6. Review: a miss lowers one box and Эзэмшсэн -> Чадварлаг; two in a row -> 3-item make-up set; never L1 / box 0 reset.
for (const [gr, id, mk] of [[4, 'g4_addsub', 2], [8, 'g8_factor', 3]]) {
  if (!MP.byId[id]) { ok(false, 'missing skill ' + id); continue; }
  const p = E.newProf('T', gr, []), s = E.S(p, id); Object.assign(s, { st: 'mast', lv: 3, box: 3, due: 0, mast: Date.now() - 9 * DAY });
  let a = item(p, 2, { mode: 'review' }); ok(a.act === 'reveal' && a.forgot && s.st === 'ok' && s.box === 2 && s.lv === 3 && s.due > Date.now(), `gr ${gr}: review miss -> box 3->2, Эзэмшсэн -> Чадварлаг, lv kept`);
  ok(!E.due(p).includes(id), `gr ${gr}: back tomorrow, not today`); s.due = 1;
  a = item(p, 1, { mode: 'review' }); ok(a.act === 'ok' && a.forgot && s.box === 1 && s.mk === 3, `gr ${gr}: second review miss in a row (fixed) -> box 1, make-up set of 3`);
  ok(E.due(p).includes(id), `gr ${gr}: make-up shows up as due`);
  const lvs = []; for (let i = 0; i < 3; i++) { const q = E.item(p, 'review'); lvs.push(q.mode + q.lv); const x = it(q); a = E.answer(p, x, i === 1 ? W : R); if (a.act === 'hint') a = E.answer(p, x, R); }
  ok(lvs.every(v => v === 'boost' + mk), `gr ${gr}: make-up items at level ${mk}: ${lvs}`);
  ok(a.boostDone && !('mk' in s) && s.st === 'ok' && s.lv === 3 && s.box === 1 && s.due > Date.now(), `gr ${gr}: make-up done, nothing reset`);
  s.due = 1; a = item(p, 0, { mode: "review" }); ok(a.act === 'ok' && s.box === 2 && s.rm === 0, `gr ${gr}: a clean review after it: box up again`); }
{ const p = E.newProf('T', 7, []), s = E.S(p, 'g7_eq'); Object.assign(s, { st: 'mast', box: 0, due: 0 }); item(p, 2, { mode: 'review' }); ok(s.box === 0 && s.st === 'ok', 'review miss at box 0 stays box 0'); }
{ const p = E.newProf('T', 7, []), s = E.S(p, 'g7_eq'); Object.assign(s, { st: 'mast', box: 2, due: 0 }); const a = item(p, 2, { mode: 'review', idk: true });
  ok(a.act === 'reveal' && !a.forgot && s.box === 2 && s.st === 'mast' && s.due > Date.now(), 'review «Мэдэхгүй» only: no miss, same box, back tomorrow'); }
// 7. Mixed review: unlock, size, once a day, first attempt only, 3/3 -> Эзэмшсэн, 1-2/3 same, 0/3 one step down.
const prof = (gr, ids, ago) => { const p = E.newProf('T', gr, []); ids.forEach((id, i) => Object.assign(E.S(p, id), { st: 'ok', lv: 3, box: 0, due: Date.now() + DAY, okT: Date.now() - (ago == null ? 2 : ago) * DAY, n: 9 })); return p; };
{ const g7 = Object.keys(MP.byId).filter(id => MP.byId[id].gr === 7 && !MP.byId[id].el && E.bank(id, 3).length >= 2).slice(0, 4);
  ok(!E.challengeAvail(prof(7, g7.slice(0, 2))).ok, 'grade 7: 2 proficient skills are not enough');
  ok(!E.challengeAvail(prof(7, g7.slice(0, 3), 0)).ok, 'grade 7: skills proficient for less than a day do not count');
  const p = prof(7, g7.slice(0, 3)); const av = E.challengeAvail(p); ok(av.ok && av.size === 9 && av.need === 3 && E.RULES.mixPer === 3, 'grade 7: 3 skills -> unlocked, 9 items');
  const items = E.challengeItems(p), by = {}; items.forEach(q => { by[q.id] = (by[q.id] || 0) + 1; });
  ok(items.length === 9 && Object.values(by).every(n => n === 3) && items.every(q => q.mode === 'mix' && q.lv === 3), '9 items, 3 per skill, Хүнд');
  ok(E.challengeAvail(p).resume && E.challengeItems(p).map(q => q.id + q.ix).join() === items.map(q => q.id + q.ix).join(), 'an open run resumes with the same items');
  const [A, B, C] = Object.keys(by), plan = { [A]: [1, 1, 1], [B]: [1, 0, 1], [C]: [0, 0, 0] }, seen = {};
  E.S(p, A).st = 'ok'; E.S(p, B).st = 'mast'; E.S(p, B).box = 2; const bBox = 2;
  items.forEach(q => { const j = seen[q.id] = (seen[q.id] || 0); seen[q.id]++; const x = it(q); const a = E.answer(p, x, plan[q.id][j] ? R : W); ok(a.mix && a.act === (plan[q.id][j] ? 'ok' : 'reveal'), 'mix answer is final: ' + a.act);
    if (!plan[q.id][j]) E.answer(p, x, R); });
  ok(p.mix.r.join('') .length === 9, 'only the first attempt of each item is recorded');
  const res = E.challengeFinish(p), r = id => res.find(x => x.id === id);
  ok(E.S(p, A).st === 'mast' && E.S(p, A).box === 1 && E.S(p, A).mast > 0 && r(A).to === 'mast', '3/3 -> Эзэмшсэн, box +1');
  ok(E.S(p, B).st === 'mast' && E.S(p, B).box === bBox, '2/3 -> unchanged');
  ok(E.S(p, C).st === 'learn' && E.S(p, C).lv === 3, '0/3 on Чадварлаг -> back to Хүнд practice');
  ok(E.challengeFinish(p) === null && !E.challengeAvail(p).ok && E.challengeAvail(p).done && E.challengeItems(p) === null, 'once a day: finished, not available again today');
  // 0/2 on Эзэмшсэн -> Чадварлаг
  const q = prof(7, g7.slice(0, 3)); const its = E.challengeItems(q); const M = its[0].id; Object.assign(E.S(q, M), { st: 'mast', box: 3 });
  its.forEach(x => E.answer(q, it(x), x.id === M ? W : R)); E.challengeFinish(q); ok(E.S(q, M).st === 'ok' && E.S(q, M).box === 2, '0/3 on Эзэмшсэн -> Чадварлаг'); }
{ const g3 = Object.keys(MP.byId).filter(id => MP.byId[id].gr === 3 && !MP.byId[id].el && E.bank(id, 3).length >= 2).slice(0, 2); const p = prof(3, g3); const av = E.challengeAvail(p);
  ok(av.ok && av.size === 6 && E.challengeItems(p).length === 6, 'grade 3: 2 skills -> 6 items'); }
{ const pick = g => Object.keys(MP.byId).filter(id => MP.byId[id].gr === g && !MP.byId[id].el && E.bank(id, 3).length >= 2);
  const p = prof(11, pick(11).slice(0, 5).concat(pick(8).slice(0, 1))); const ids = [...new Set(E.challengeItems(p).map(q => q.id))];
  ok(ids.length === 3 && ids.some(id => MP.byId[id].gr >= 7 && MP.byId[id].gr <= 9), 'grade 11: one of the 3 skills is from grades 7-9'); }
// 8. Auto-open worked example after two missed items in a row, grades 3-6 only.
{ const [p] = learner(4, 'g4_addsub'); item(p, 1); ok(!E.autoEx(p, 'g4_addsub'), 'one miss: no auto example'); item(p, 1); ok(E.autoEx(p, 'g4_addsub'), 'grade 4, two missed items: example opens');
  const [q] = learner(8, 'g8_factor'); item(q, 1); item(q, 1); ok(!E.autoEx(q, 'g8_factor'), 'grade 8: not automatic'); }
// 9. Saved data: new fields are optional and validated; every fixture round-trips through practice without losing a field.
{ const fx = { n: 0 }, p = E.newProf('T', 7, []); p.sk.g7_eq = { st: 'ok', lv: 3, w: ['c', 'zz', 'x'], okT: 'x', mk: 9 }; p.mix = { d: 5 };
  E.normProf(p, p.id, fx); ok(p.sk.g7_eq.w.join() === 'c,x' && p.sk.g7_eq.okT === 0 && p.sk.g7_eq.mk === 3 && !('mix' in p) && fx.n >= 4, 'bad w / okT / mk / mix are repaired');
  const fy = { n: 0 }, q = E.newProf('T', 7, []); q.sk.g7_eq = { st: 'learn', lv: 2, run: 0, err: 0, n: 1, ok: 1, fails: 0, box: 0, due: 0, k: {}, mast: 0, pk: 0.3, nl: 0, w: ['c'], okT: 5, mk: 2, rm: 1, dn: 1 }; q.mix = { d: '2026-12-12', q: [['g7_eq', 3, 1]], r: [1], done: true };
  const before = JSON.stringify(q); E.normProf(q, q.id, fy); ok(fy.n === 0 && JSON.stringify(q) === before, 'valid new fields are left untouched'); }
const FIX = path.join(__dirname, 'fixtures');
for (const f of fs.readdirSync(FIX).filter(f => f.endsWith('.json') && f !== 'hostile.json')) {
  const raw = fs.readFileSync(path.join(FIX, f), 'utf8'); localStorage._s = { 'mathchin.v1': raw }; const st = E.load(); const A = JSON.parse(raw); Object.values(A.profs).forEach(p => { delete p.gmail; }); // Step 4 privacy removal (see store.test.js)
  const mast0 = Object.values(A.profs).reduce((n, p) => n + Object.values(p.sk || {}).filter(s => s.st === 'mast').length, 0);
  ok(Object.values(st.profs).reduce((n, p) => n + Object.values(p.sk).filter(s => s.st === 'mast').length, 0) === mast0, f + ': existing Эзэмшсэн kept (grandfathered)');
  Object.values(st.profs).forEach(p => { const ns = E.nextSteps(p, 1)[0]; if (!ns) return; E.start(p, ns.id); for (let i = 0; i < 4; i++) item(p, i % 2); const rv = E.item(p, 'review'); if (rv) E.answer(p, it(rv), W); });
  E.save(st); const B = JSON.parse(localStorage._s['mathchin.v1']), lost = [];
  const walk = (x, y, pth) => { if (x && typeof x === 'object' && y && typeof y === 'object') Object.keys(x).forEach(k => { if (!(k in y)) lost.push(pth + '/' + k); else walk(x[k], y[k], pth + '/' + k); }); };
  walk(A.profs, B.profs, ''); ok(lost.length === 0, f + ': no field lost after practice + save (' + lost.slice(0, 3) + ')');
  const st2 = E.load(), fx = { n: 0 }; Object.keys(st2.profs).forEach(id => E.normProf(st2.profs[id], id, fx)); ok(fx.n === 0 && !E.recovery, f + ': reloaded data needs no repair');
  ok(JSON.stringify(st2.profs) === JSON.stringify(JSON.parse(localStorage._s['mathchin.v1']).profs), f + ': second load is a fixed point');
}
// 9. «Жишээ үзэх»: free before the first attempt, counts as help after one; a mixed-review item gets none.
{ const [p] = learner(7, 'g7_eq'); const x = it(E.item(p)); const ex = E.openExample(p, x);
  ok(ex && ex.id === 'g7_eq' && x.help === 0, 'example before any attempt: shown, not counted as help');
  const a = E.answer(p, x, R); ok(a.act === 'ok' && a.note == null && E.S(p, 'g7_eq').w.slice(-1)[0] === 'c', 'correct after a free example is still a clean item (' + a.note + ')');
  const y = it(E.item(p)); E.answer(p, y, W); E.openExample(p, y); ok(y.help === 1, 'example after a wrong attempt counts as help');
  const b = E.answer(p, y, R); ok(b.act === 'ok' && b.note === 'fix', 'corrected item stays not-clean (' + b.note + ')');
  const z = it(Object.assign({}, E.item(p), { mode: 'mix' })); ok(E.openExample(p, z) === null, 'no example in a mixed review'); }
// 10. CTO review of the mixed review (cto-engine.md M1, L1-L5, owner decisions a/b).
{ const g7 = Object.keys(MP.byId).filter(id => MP.byId[id].gr === 7 && !MP.byId[id].el && E.bank(id, 3).length >= 2).slice(0, 3), Y = E.dKey(Date.now() - DAY);
  const answered = (p, k) => { E.challengeItems(p); p.mix.q.sort((u, v) => (u[0] < v[0] ? -1 : u[0] > v[0] ? 1 : 0)); const its = E.challengeItems(p); its.slice(0, k).forEach(x => E.answer(p, it(x), W)); return its; };
  const full = (p, k) => { const c = {}; p.mix.q.forEach(([id], i) => { c[id] = c[id] || [0, 0]; c[id][0]++; if (i < k) c[id][1]++; }); return c; };
  // M1: walked away after 3 wrong answers; the next day's first challengeAvail judges them before a new run.
  { const p = prof(7, g7); answered(p, 3); const c = full(p, 3); p.mix.d = Y; const old = p.mix; E.challengeAvail(p);
    const two = Object.keys(c).filter(id => c[id][1] === c[id][0]), rest = Object.keys(c).filter(id => c[id][1] < c[id][0]);
    ok(old.done && two.length === 1 && rest.length === 2 && two.every(id => E.S(p, id).st === 'learn' && E.S(p, id).lv === 3) && rest.every(id => E.S(p, id).st === 'ok'),
      `M1: abandoned run (3 wrong) judged next day: ${two.length} skill(s) fully answered drop, the rest stay Чадварлаг`); }
  { const p = prof(7, g7); answered(p, 3); p.mix.d = Y; const old = p.mix, its = E.challengeItems(p); ok(old.done && (its === null || p.mix !== old), 'M1: challengeItems never overwrites an unjudged run'); }
  { const p = prof(7, g7); answered(p, 2); p.mix.d = Y; const res = E.mixSettle(p); ok(Array.isArray(res) && res.length >= 1 && p.mix.done && E.mixSettle(p) === null, 'M1: midnight rollover: E.mixSettle returns the results once'); }
  { const p = prof(7, g7); E.challengeItems(p); p.mix.d = Y; ok(E.mixSettle(p) === null && !('mix' in p) && E.challengeAvail(p).ok, 'M1: a stale run with no answers is cleared, today is free'); }
  // L1: unanswered items are not scored as 0.
  { const p = prof(7, g7); answered(p, 1); E.challengeFinish(p); ok(g7.every(id => E.S(p, id).st === 'ok'), 'L1: finishing after 1 of 9 answers changes no skill'); }
  { const p = prof(7, g7); answered(p, 1); const r = E.challengeFinish(p); ok(r.length === 1 && r[0].part === true && r[0].n === 1, 'L1: a half-answered skill is reported as part, untouched ones are not listed'); }
  // L2: the run vanished while an item was on screen.
  { const p = prof(7, g7); const its = E.challengeItems(p); delete p.mix; let a, err = null; try { a = E.answer(p, it(its[0]), R); } catch (e) { err = e; }
    ok(!err && a && a.mix && a.left === 0, 'L2: mixAnswer without pr.mix does not throw (' + (err && err.message) + ')'); }
  // L3: mixOk rejects bad lv / ix / ids; a stored run pointing at a missing item is dropped, not locked.
  for (const bad of [[g7[0], 3, 999.5], [g7[0], 1e9, 0], ['__proto__', 3, 0], ['nope_x', 3, 0], [g7[0], 3, -1]]) {
    const fx = { n: 0 }, p = E.newProf('T', 7, []); p.mix = { d: E.dKey(Date.now()), q: [bad], r: [] }; E.normProf(p, p.id, fx); ok(!('mix' in p) && fx.n === 1, 'L3: bad mix entry is repaired away: ' + JSON.stringify(bad)); }
  { const p = prof(7, g7); E.challengeItems(p); p.mix.q[0][2] = 999; const its = E.challengeItems(p); ok(Array.isArray(its) && its.length && !its.includes(null) && !p.mix.q.some(x => x[2] === 999), 'L3: a resume with a missing item drops the run and starts a fresh one'); }
  // L5: Хүнд pays proficient; the first Эзэмшсэн pays mastered once per skill.
  { const [p, s] = learner(7, 'g7_eq', 3); item(p, 0); item(p, 0); const a = item(p, 0); ok(a.act === 'proficient' && a.pts === E.PTS.clean + E.PTS.proficient, 'L5: proficient pays E.PTS.proficient (' + a.pts + ')'); }
  { const p = prof(7, g7); const its = E.challengeItems(p); its.forEach(x => E.answer(p, it(x), R)); const p0 = p.pts; E.challengeFinish(p);
    ok(p.pts - p0 === 3 * E.PTS.mastered && g7.every(id => E.S(p, id).st === 'mast'), 'L5: first Эзэмшсэн pays mastered once per skill');
    g7.forEach(id => Object.assign(E.S(p, id), { st: 'ok', okT: Date.now() - 2 * DAY })); delete p.mix; E.challengeItems(p).forEach(x => E.answer(p, it(x), R)); const p1 = p.pts; E.challengeFinish(p);
    ok(p.pts === p1 && g7.every(id => E.S(p, id).st === 'mast'), 'L5: earning Эзэмшсэн again pays no second mastered award'); }
  // Owner decision a: due Эзэмшсэн skills and diagnostic-solid (dp) skills count and enter the run.
  { const p = E.newProf('T', 7, []); Object.assign(E.S(p, g7[0]), { st: 'mast', box: 2, due: Date.now() - 1000, mast: 1 }); E.S(p, g7[1]).st = 'dp'; Object.assign(E.S(p, g7[2]), { st: 'ok', okT: Date.now() - 2 * DAY });
    const av = E.challengeAvail(p); ok(av.ok && av.have === 3, 'a: due mast + dp + ok count toward the unlock (' + av.have + ')');
    const its = E.challengeItems(p); ok(new Set(its.map(x => x.id)).size === 3, 'a: all three enter the run');
    its.forEach(x => E.answer(p, it(x), x.id === g7[1] ? R : W)); E.challengeFinish(p);
    ok(E.S(p, g7[1]).st === 'mast' && E.S(p, g7[1]).box === 1, 'a: dp 3/3 -> Эзэмшсэн'); ok(E.S(p, g7[0]).st === 'ok' && E.S(p, g7[0]).box === 1, 'a+b: mast 0/3 -> Чадварлаг, box 2 -> 1'); }
  { const p = E.newProf('T', 7, []); Object.assign(E.S(p, g7[0]), { st: 'mast', box: 2, due: Date.now() + 5 * DAY }); ok(E.challengeAvail(p).have === 0, 'a: a mast skill not yet due is not in the run'); }
  { const p = E.newProf('T', 7, []); g7.forEach(id => { E.S(p, id).st = 'dp'; }); E.challengeItems(p).forEach(x => E.answer(p, it(x), W)); E.challengeFinish(p); ok(g7.every(id => E.S(p, id).st === 'learn' && E.S(p, id).lv === 3), 'a: dp 0/3 -> Хүнд practice like Чадварлаг'); }
  // Owner decision b: a review miss never takes a box below 1.
  { const p = E.newProf('T', 7, []), s = E.S(p, 'g7_eq'); Object.assign(s, { st: 'ok', box: 2, due: 1 }); item(p, 2, { mode: 'review' }); s.due = 1; item(p, 2, { mode: 'review' });
    ok(s.box === 1 && s.mk === 3, 'b: two review misses from box 2 -> box 1 (not 0), make-up set owed'); }
}
// 11. CTO final nits: format nudges are logged as error kinds only; a resumed run that lost an item is judged first.
{ const g7 = Object.keys(MP.byId).filter(id => MP.byId[id].gr === 7 && !MP.byId[id].el && E.bank(id, 3).length >= 2).slice(0, 3);
  // A resumed run whose unanswered item no longer exists: answered skills are judged (only fully answered ones change).
  { const p = prof(7, g7); E.challengeItems(p); p.mix.q.sort((u, v) => (u[0] < v[0] ? -1 : u[0] > v[0] ? 1 : 0)); E.challengeItems(p).slice(0, 3).forEach(x => E.answer(p, it(x), W));
    const A = p.mix.q[0][0], B = p.mix.q[3][0], old = p.mix; p.mix.q[8][2] = 99999; const its = E.challengeItems(p);
    ok(old.done && E.S(p, A).st === 'learn' && E.S(p, B).st === 'ok', `lost item: run judged before it is dropped (A ${E.S(p, A).st}, B ${E.S(p, B).st}, done ${!!old.done})`);
    ok(its === null || p.mix !== old, 'lost item: the judged run is not resumed'); }
  // The unreduced-fraction nudge: k 'not' in the log for teachers, no attempt, no miss, no mastery change.
  { const [p, s] = learner(4, 'g4_mixed', 2); const q = E.item(p), id = q.id;
    const snap = JSON.stringify(s), n0 = E.logTally(p, 't').n, today0 = E.today(p);
    const r = E.fmtNote(p, q); E.fmtNote(p, q);
    const ts = E.timeStats(p).find(x => x.id === id) || { n: 0, k: {} };
    ok(r && p.log.filter(l => l.k === 'not').length === 1, 'nudge: one k:not entry per item, repeats are not logged again');
    ok(E.logTally(p, 't').n === n0 && E.today(p) === today0 && ts.n === 0 && ts.k.not === 1, `nudge: not an attempt (tally ${E.logTally(p, 't').n}, today ${E.today(p)}, n ${ts.n}) but counted as k.not (${ts.k.not})`);
    ok(JSON.stringify(s) === snap, 'nudge: skill state (mastery, window, level) unchanged');
    ok(E.errProfile(p).some(e => e[0] === 'not') && E.insight(p, id).k === 'not' && E.insight(p, id).n === 0, 'nudge: teacher error stats show did-not-simplify');
    for (let i = 0; i < 4; i++) E.fmtNote(p, Object.assign({}, q)); ok(!E.signals(p).includes('stuck'), 'nudge: never a "stuck" signal');
    E.compact(p, 1, 2); const ag = E.timeStats(p).find(x => x.id === id); ok(ag && ag.n === 0 && ag.k.not === 5 && E.logTally(p, 't').n === n0, 'nudge: compacted notes keep k.not, still no attempts'); }
}
// 12. Mixed review, 3 items per skill (teachers' review, phase 3 F): at least 2 typed answers where the skill has them; a run
// saved with 2 items per skill is still judged; Эзэмшсэн is reached only through the mixed review and does not oscillate.
{ const all = Object.keys(MP.byId).filter(id => !MP.byId[id].el && E.bank(id, 3).length >= 2); let checked = 0; const badPick = [];
  for (const id of all) { const b = E.bank(id, 3), nm = b.filter(x => x.type !== 'mc').length, mates = all.filter(x => x !== id).slice(0, 2);
    for (let t = 0; t < 4; t++) { const p = prof(12, [id].concat(mates)), q = (E.challengeItems(p) || []).filter(x => x.id === id); checked++;
      if (q.length !== Math.min(3, b.length) || q.filter(x => x.type !== 'mc').length < Math.min(2, nm) || new Set(q.map(x => x.ix)).size !== q.length) badPick.push(id + ':' + q.length); } }
  ok(checked > 400 && badPick.length === 0, `every skill: 3 distinct items, at least 2 typed where the bank has them (${checked} draws; bad ${badPick.slice(0, 4)})`); }
{ const g7 = Object.keys(MP.byId).filter(id => MP.byId[id].gr === 7 && !MP.byId[id].el && E.bank(id, 3).length >= 3).slice(0, 3);
  const p = prof(7, g7); const d = E.dKey(Date.now()); p.mix = { d, q: g7.flatMap(id => [[id, 3, E.bank(id, 3)[0].ix], [id, 3, E.bank(id, 3)[1].ix]]), r: [] };
  const fx = { n: 0 }; E.normProf(p, p.id, fx); ok(fx.n === 0 && p.mix.q.length === 6, 'a saved run with 2 items per skill is valid as it is');
  E.challengeItems(p).forEach(x => E.answer(p, it(x), R)); const res = E.challengeFinish(p);
  ok(res.length === 3 && res.every(x => x.n === 2 && x.ok === 2 && x.to === 'mast'), 'a saved 2-per-skill run is judged by its own items (2/2 -> Эзэмшсэн)'); }
{ // 40 simulated days of a learner who is right 85 % of the time (first attempts), with daily review and mixed review.
  const ids = Object.keys(MP.byId).filter(id => MP.byId[id].gr === 7 && !MP.byId[id].el && E.bank(id, 3).length >= 3).slice(0, 4); const p = E.newProf('T', 7, []);
  let clock = Date.now(); const realNow = Date.now; Date.now = () => clock; let rnd = 12345; const coin = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) < 0.85;
  const hist = {}, viaMix = new Set(), wrongMast = [];
  try {
    for (let day = 0; day < 40; day++) {
      for (const id of ids) { if (E.S(p, id).st === 'mast' || E.S(p, id).st === 'ok') continue; E.start(p, id); for (let k = 0; k < 6; k++) { const x = it(E.item(p)); if (!x.p || x.p.id !== id) break;
        const before = E.S(p, id).st; let a = E.answer(p, x, coin() ? R : W); if (a.act === 'hint' || a.act === 'example') a = E.answer(p, x, R); if (E.S(p, id).st === 'mast' && before !== 'mast') wrongMast.push(id); } }
      for (const id of E.due(p)) { const x = it(Object.assign({}, E.bank(id, 3)[0], { id, lv: 3, mode: 'review' })); const b0 = E.S(p, id).st; const a = E.answer(p, x, coin() ? R : W); if (a.act === 'hint') E.answer(p, x, R); if (E.S(p, id).st === 'mast' && b0 !== 'mast') wrongMast.push(id); }
      if (E.challengeAvail(p).ok) { const its = E.challengeItems(p) || []; its.forEach(x => E.answer(p, it(x), coin() ? R : W)); (E.challengeFinish(p) || []).forEach(r => { if (r.to === 'mast' && r.from !== 'mast') viaMix.add(r.id); }); }
      ids.forEach(id => { (hist[id] = hist[id] || []).push(E.S(p, id).st); });
      clock += DAY;
    }
  } finally { Date.now = realNow; }
  const flips = ids.map(id => hist[id].filter((st, i) => i > 1 && st !== hist[id][i - 1] && st === hist[id][i - 2]).length);
  ok(wrongMast.length === 0, 'simulation: practice and review never make a skill Эзэмшсэн (' + wrongMast + ')');
  ok(viaMix.size >= 1 && ids.filter(id => E.S(p, id).st === 'mast').every(id => viaMix.has(id)), `simulation: every Эзэмшсэн came from a mixed review (${viaMix.size} skills)`);
  ok(flips.every(n => n <= 2), 'simulation: no day-to-day oscillation of the state (A-B-A flips per skill: ' + flips + ')'); }
console.log(`mastery: ${total} assertions, ${bad} failed`); process.exit(bad ? 1 : 0);
