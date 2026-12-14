// Step 8 engine rules (round-table set): 3-of-6 one-level drop, Чадварлаг / Эзэмшсэн, honest progress %, saved-data
// migration, rollback to older builds, and simulated learners (old rules vs new rules). Run: node test/rules.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path'), vm = require('vm'), { spawnSync } = require('child_process');
const H = require('./harness.js');
const ROOT = path.join(__dirname, '..'), FIX = path.join(__dirname, 'fixtures');
const clock = H.installDeterminism(11, H.NOW); H.installStorage(); H.loadFiles(H.ENGINE);
const MP = globalThis.MP, E = MP.E, DAY = 864e5, HR = 36e5;
let bad = 0, total = 0; const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
const W = { ok: false }, R = { ok: true }, IDK = { ok: false, idk: true };
const it = (p, help) => ({ p, tries: 0, help: help || 0, t0: Date.now() - 9000 });
const P = gr => E.newProf('T', gr || 7, []);
const ID = 'g7_eq';
// Play one item to its end with a scripted list of answers; returns the last engine result.
function play(pr, seq, help) { const x = it(E.item(pr), help); let a; for (const r of seq) { a = E.answer(pr, x, r); if (!['hint', 'example'].includes(a.act)) break; } return a; }
const MISS = [W, R], HINTED = 'hinted', CLEAN = [R];
// One item of each kind: 'm' missed (wrong, then fixed), 'o' solved after a hint (not a miss, not clean), 'i' «Мэдэхгүй» x3.
function item(pr, c) { if (c === 'm') return play(pr, MISS); if (c === 'o') return play(pr, CLEAN, 1); if (c === 'i') return play(pr, [IDK, IDK, IDK]); if (c === 'c') return play(pr, CLEAN); throw c; }
function at(lv, gr) { const pr = P(gr); E.start(pr, ID); E.S(pr, ID).lv = lv; return pr; }

/* 1. The 3-of-6 window */
{ // exact boundary: miss, ok, ok, ok, miss, miss -> the 6th item is the 3rd miss in 6 -> drop
  const pr = at(3), s = E.S(pr, ID); let a; for (const c of 'mooom') a = item(pr, c);
  ok(s.lv === 3 && E.winMiss(s) === 2 && s.w.length === 5, 'window: 2 misses in 5 items, no drop');
  a = item(pr, 'm'); ok(a.act === 'reset' && a.from === 3 && a.lv === 2 && s.lv === 2, 'window: 3rd miss within the last 6 items drops one level (3 -> 2)'); }
{ // the oldest miss slides out: miss, ok x5, miss, miss -> last 6 = ok x4, miss, miss -> no drop
  const pr = at(3), s = E.S(pr, ID); let a; for (const c of 'mooooomm') a = item(pr, c);
  ok(a.act !== 'reset' && s.lv === 3 && E.winMiss(s) === 2 && s.w.length === 6, 'window: a miss 7 items back no longer counts'); a = item(pr, 'm');
  ok(a.act === 'reset' && s.lv === 2, 'window: then a 3rd miss inside the 6 drops'); }
{ // miss, miss, ok x4, miss: with item 1 it would be 3 misses in 7; the last 6 hold only 2
  const pr = at(2), s = E.S(pr, ID); let a; for (const c of 'mmoooom') a = item(pr, c); ok(s.lv === 2 && a.act !== 'reset' && E.winMiss(s) === 2, 'window: 3 misses spread over 7 items do not drop'); }
{ // «Мэдэхгүй» and hints are never misses; one item with 3 wrong answers is one miss
  const pr = at(3), s = E.S(pr, ID); for (let i = 0; i < 4; i++) item(pr, 'i'); ok(E.winMiss(s) === 0 && s.lv === 3, '«Мэдэхгүй» on 4 items: no miss, no drop');
  for (let i = 0; i < 5; i++) item(pr, 'o'); ok(E.winMiss(s) === 0 && s.lv === 3 && s.w.every(x => x === 0), 'hinted correct answers count as solved, not missed');
  const a = play(pr, [W, W, W]); ok(a.act === 'reveal' && E.winMiss(s) === 1 && s.lv === 3, 'one item, three wrong answers = one missed item');
  const b = play(pr, [IDK, W, R]); ok(b.act === 'ok' && E.winMiss(s) === 2, '«Мэдэхгүй» then a wrong answer: the wrong answer makes it a miss'); }
{ // format slips never reach E.answer (MP.check returns {bad}); the window resets on every level change
  const pr = at(1), s = E.S(pr, ID); item(pr, 'm'); ok(s.w.length === 1, 'window has the miss'); let a, n = 0; do { a = item(pr, 'c'); n++; } while (a.act !== 'levelup' && n < 20);
  ok(a.act === 'levelup' && s.lv === 2 && s.w.length === 0 && E.winMiss(s) === 0, 'level up: the window starts empty');
  for (const c of 'mmm') a = item(pr, c); ok(a.act === 'reset' && s.lv === 1 && s.w.length === 0, 'level down: the window starts empty'); }

/* 2. One level at a time; the lowest level */
{ const pr = at(3), s = E.S(pr, ID), seen = []; for (let k = 0; k < 3; k++) { let a; for (const c of 'mmm') a = item(pr, c); seen.push([a.from, a.lv, a.down || null]); }
  ok(JSON.stringify(seen.slice(0, 2)) === JSON.stringify([[3, 2, null], [2, 1, null]]), 'drops go 3 -> 2 -> 1, never 3 -> 1: ' + JSON.stringify(seen));
  ok(seen[2][0] === 1 && seen[2][1] === 1 && (seen[2][2] || pr.flags.length), 'at Easy, 3 of 6 -> prerequisite skill (or stays at Easy with a teacher flag)'); }
{ // at Easy with no prerequisite left: stays at Easy, flags the teacher, window restarts (no loop of forced detours)
  const pr = P(3); const id = MP.Year.list(3)[0].id; E.start(pr, id); const s = E.S(pr, id); let a; for (const c of 'mmm') a = item(pr, c);
  ok(a.act === 'reset' && s.lv === 1 && (a.stuck || a.down) && s.w.length === 0 && a.offer, 'lowest level: one reset, lesson offered, window restarts: ' + JSON.stringify({ stuck: a.stuck, down: a.down })); }
{ const pr = at(2); let a; for (const c of 'mmm') a = item(pr, c); ok(a.offer === ID && !('lesson' in a), 'the theory lesson is an offer after the drop, not a forced detour'); }

/* 3. Чадварлаг -> Эзэмшсэн, calendar days in Asia/Ulaanbaatar; per grade band: 2 clean items on different templates
   (grades 3-9), 3 items with 2 clean on different templates (10-12) */
const UB = (y, mo, d, h, mi) => Date.UTC(y, mo - 1, d, h - 8, mi || 0); // Ulaanbaatar wall time -> epoch
function toProf(t, gr) { clock.t = t; const pr = at(3, gr); let a, n = 0; do { a = item(pr, 'c'); n++; } while (a.act !== 'mastered' && n < 20); return { pr, a, s: E.S(pr, ID) }; }
// One review item; lv/ix pick the template (level 2 and level 3 items never share a template).
function review(pr, t, seq, help, lv, ix) { clock.t = t; const p = Object.assign({}, E.bank(ID, lv || 3)[ix || 0], { mode: 'review' }); const x = it(p, help); let a; for (const r of seq) { a = E.answer(pr, x, r); if (a.act !== 'hint') break; } return a; }
const pass2 = (pr, t) => [review(pr, t, CLEAN, 0, 3), review(pr, t + 60000, CLEAN, 0, 2)];
{ const { pr, a, s } = toProf(UB(2026, 9, 14, 23, 50));
  ok(a.act === 'mastered' && s.st === 'mast' && s.rv === 0 && E.isProf(pr, ID) && !E.isMast(pr, ID) && E.mlevel(pr, ID) === 3 && E.mpct(pr, ID) === 80, 'level 3 completed -> Чадварлаг (st mast, rv 0), 80%');
  ok(s.due === UB(2026, 9, 15, 23, 50) && E.okSt(s.st), 'Чадварлаг unlocks dependents and its review is due one day later');
  const b = review(pr, UB(2026, 9, 14, 23, 58), CLEAN); ok(b.proven === false && !b.more && E.isProf(pr, ID), 'a clean review on the same Ulaanbaatar day does not start the check');
  const c = review(pr, UB(2026, 9, 15, 0, 10), CLEAN, 0, 3); ok(c.proven === false && c.more === 1 && E.isProf(pr, ID) && E.due(pr).includes(ID), 'grade 7, next Ulaanbaatar day: one clean item is not enough, the skill stays due for a second');
  const d = review(pr, UB(2026, 9, 15, 0, 12), CLEAN, 0, 2); ok(d.proven === true && E.isMast(pr, ID) && E.mlevel(pr, ID) === 4 && E.mpct(pr, ID) === 100 && !E.due(pr).includes(ID), 'a second clean item on another template: Эзэмшсэн'); }
{ const { pr } = toProf(UB(2026, 9, 14, 10)); const a1 = review(pr, UB(2026, 9, 15, 10), CLEAN, 0, 3, 0), a2 = review(pr, UB(2026, 9, 15, 11), CLEAN, 0, 3, 0);
  ok(a1.more === 1 && !a2.proven && !E.isMast(pr, ID) && !E.due(pr).includes(ID), 'two clean items on the SAME template: no proof, the check closes, next review as scheduled'); }
{ // 00:30 UB = 16:30 UTC the day before: UTC days differ, Ulaanbaatar days do not
  const { pr } = toProf(UB(2026, 9, 14, 0, 30)); const b = pass2(pr, UB(2026, 9, 14, 23, 30));
  ok(!b[1].proven && !E.isMast(pr, ID), 'midnight in UTC is not a new day: 00:30 -> 23:30 Ulaanbaatar is the same day');
  const c = pass2(pr, UB(2026, 9, 15, 0, 5)); ok(c[1].proven && E.isMast(pr, ID), 'the next Ulaanbaatar day counts'); }
{ const { pr } = toProf(UB(2026, 9, 14, 10)); const b = review(pr, UB(2026, 9, 16, 10), [W, R]); ok(b.act === 'ok' && !b.proven && E.isProf(pr, ID), 'a review fixed after a hint keeps Чадварлаг (not Эзэмшсэн)'); }
{ const { pr } = toProf(UB(2026, 9, 14, 10), 3); const b = pass2(pr, UB(2026, 9, 15, 10)); ok(b[0].more === 1 && b[1].proven, 'grade 3: review item + a second item on a different template'); }
{ // grades 10-12: 3 mixed items, 2 clean pass; one missed item is tolerated, two are a failed review
  const { pr, s } = toProf(UB(2026, 9, 14, 10), 11); const t = UB(2026, 9, 15, 10);
  const a = review(pr, t, CLEAN, 0, 3), b = review(pr, t + 1, [W, W], 0, 2, 1), c = review(pr, t + 2, CLEAN, 0, 2, 2);
  ok(a.more === 2 - 1 && b.act === 'reveal' && !b.relearn && s.st === 'mast' && c.proven && E.isMast(pr, ID), 'grade 11: clean, missed, clean -> Эзэмшсэн');
  const q = toProf(UB(2026, 9, 14, 10), 11), t2 = UB(2026, 9, 15, 10); review(q.pr, t2, [W, W], 0, 3); const f = review(q.pr, t2 + 1, [W, W], 0, 2);
  ok(f.relearn && q.s.st === 'learn' && q.s.lv === 2, 'grade 11: two missed items -> failed review');
  const w = toProf(UB(2026, 9, 14, 10), 11), t3 = UB(2026, 9, 15, 10), m1 = review(w.pr, t3, [W, W], 0, 3), m2 = review(w.pr, t3 + 1, CLEAN, 0, 3, 1), m3 = review(w.pr, t3 + 2, CLEAN, 0, 2, 2);
  ok(!m1.relearn && m3.proven && E.isMast(w.pr, ID), 'grade 11: missed, clean, clean -> Эзэмшсэн (the first item may be the miss)');
  const v = toProf(UB(2026, 9, 14, 10), 7); const f7 = review(v.pr, UB(2026, 9, 15, 10), [W, W]); ok(f7.relearn, 'grade 7: one missed review item is a failed review'); }
{ // failed delayed review: Medium, one box back, then 3 clean Medium items -> Чадварлаг again (not the whole ladder)
  const { pr, s } = toProf(UB(2026, 9, 14, 10)); pass2(pr, UB(2026, 9, 15, 10)); review(pr, UB(2026, 9, 18, 10), CLEAN); const box = s.box;
  ok(E.isMast(pr, ID) && box === 2, 'proof then one more clean review: Эзэмшсэн, box 2');
  const f = review(pr, UB(2026, 9, 25, 10), [W, W]); ok(f.act === 'reveal' && f.relearn && s.st === 'learn' && s.lv === 2 && s.rl === 3 && s.box === box - 1 && E.mpct(pr, ID) === 53 && E.mlabel(pr, ID) === 'Сэргээж байна', 'failed review -> practice at Medium, one box back, shown 53% «Сэргээж байна» (not 0)');
  pr.cur = ID; let a, n = 0; do { a = item(pr, 'c'); n++; } while (a.act !== 'mastered' && n < 30);
  ok(a.act === 'mastered' && a.relearned && n === 3 && s.lv === 3 && E.isProf(pr, ID) && !E.isMast(pr, ID), 'regained after exactly 3 clean Medium items: Чадварлаг again (n=' + n + ')'); }
{ // re-practising a skill that is already Эзэмшсэн / legacy (path «Давтах») never lowers it (CTO #1)
  const { pr, s } = toProf(UB(2026, 9, 14, 10)); pass2(pr, UB(2026, 9, 15, 10)); const g0 = E.gradePct(pr), keep = JSON.stringify([s.mast, s.rv, s.due, s.box]);
  clock.t = UB(2026, 9, 16, 10); E.start(pr, ID); let a, n = 0; do { a = item(pr, 'c'); n++; } while (a.act !== 'mastered' && n < 20);
  ok(a.again && a.kept === 'mast' && E.isMast(pr, ID) && E.gradePct(pr) === g0 && JSON.stringify([s.mast, s.rv, s.due, s.box]) === keep, 'Эзэмшсэн + E.start + clean items: still Эзэмшсэн, same % and review date');
  const q = P(7); q.sk[ID] = { st: 'mast', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 2, due: clock.t + 5 * DAY, k: {}, mast: clock.t - 20 * DAY, pk: 0.97, nl: 0 }; const q0 = E.gradePct(q);
  E.start(q, ID); n = 0; do { a = item(q, 'c'); n++; } while (a.act !== 'mastered' && n < 20); ok(a.again && E.isMast(q, ID) && E.gradePct(q) === q0 && q.sk[ID].lg === 1, 'legacy-proof skill + E.start + clean items: still Эзэмшсэн, same %'); }

/* 4. Honest progress weights */
{ const pr = P(7), L = MP.Year.list(7); ok(E.gradePct(pr) === 0, 'new child: 0%');
  E.start(pr, ID); item(pr, 'm'); item(pr, 'm'); ok(E.mpct(pr, ID) === 0 && E.gradePct(pr) === 0, 'failed attempts at Easy add nothing');
  E.S(pr, ID).lv = 2; ok(E.mpct(pr, ID) === 27, 'Medium reached (Easy completed): 27%'); E.S(pr, ID).lv = 3; ok(E.mpct(pr, ID) === 53, 'Hard reached: 53%');
  const g = E.gradeProg(pr); ok(g.n === L.length && g.pct === Math.round(53 / L.length), 'grade % = mean skill weight over the core list: ' + g.pct); }

/* 4b. Stuck rules, rv clamp, diagnosed skills in review, review cap, auto-open, proof-index speed */
{ // «Мэдэхгүй» x3 on 30 items: no miss, but the stuck rule flags it and offers the lesson (CTO #2)
  const pr = at(1); let offers = 0, opens = 0; for (let i = 0; i < 30; i++) { const a = play(pr, [IDK, IDK, IDK]); if (a.offer) offers++; if (a.open) opens++; }
  ok(offers >= 1 && pr.flags.some(f => f.id === ID && !f.done) && E.S(pr, ID).lv === 1, 'IDK x3 thirty times: teacher flag + lesson offer (' + offers + ' offers), no level drop'); }
{ const pr = at(3); let offers = 0, a; for (let i = 0; i < 12; i++) { a = play(pr, [IDK, R]); if (a.offer) offers++; }
  ok(offers === 2 && E.S(pr, ID).lv === 3, '«Мэдэхгүй» then correct at Hard: an offer every 6 items without a clean solve (' + offers + ')'); }
{ // 40 items on one skill without a new best level -> worked example opens, prerequisite, «Тусламж хэрэгтэй» (teachers #2)
  const pr = at(1, 7); E.S(pr, ID).hi = 3; let a, n = 0, got = null; for (; n < 60 && !got; n++) { a = play(pr, [IDK, R]); if (a.open) got = a; }
  ok(got && n === 40 && got.stuck && pr.flags.some(f => f.why === 'Тусламж хэрэгтэй') && (got.down ? pr.cur === got.down && got.open === got.down : got.open === ID), 'stuck rule fires at item 40: ' + JSON.stringify(got && { down: got.down, open: got.open }));
  const q = at(2); let b = null; for (let i = 0; i < 39; i++) { const r = i % 2 ? play(q, CLEAN) : play(q, [IDK, R]); if (r.open) b = r; } ok(!b, 'a learner who gains a new best level is never stopped by the 40-item rule before item 40'); }
{ // normSk: rv from the future or absurd is no proof (CTO #3)
  const mk = rv => { const p = P(7); p.sk[ID] = { st: 'mast', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: Date.now() + DAY, k: {}, mast: Date.now() - DAY, pk: 0.9, nl: 0, rv }; E.normProf(p, p.id); return p; };
  ok(!E.isMast(mk(1e300), ID) && mk(1e300).sk[ID].rv === 1e300, 'rv = 1e300 is not Эзэмшсэн (checked on read, nothing written on load)'); ok(!E.isMast(mk(Date.now() + 3 * DAY), ID), 'rv three days ahead -> not Эзэмшсэн');
  ok(E.isMast(mk(Date.now() - 1000), ID), 'a real rv just before now stays'); }
{ // diagnosed skills: one lighter review item, 0.8 until it passes; an older diagnosis keeps 100 %
  const pr = P(7); pr.sk.g7_lin = { st: 'dp', lv: 1, run: 0, err: 0, n: 0, ok: 0, fails: 0, box: 0, due: 0, k: {}, mast: 0, pk: 0.3, nl: 0, dv: 1 }; pr.sk.g7_pow = { st: 'dp', lv: 1, run: 0, err: 0, n: 0, ok: 0, fails: 0, box: 0, due: 0, k: {}, mast: 0, pk: 0.3, nl: 0 };
  ok(E.mpct(pr, 'g7_lin') === 80 && E.mpct(pr, 'g7_pow') === 100, 'new diagnosis 80%, diagnosis saved by an older build 100%');
  const due = E.due(pr); ok(due.includes('g7_lin') && due.includes('g7_pow'), 'diagnosed skills are due for review');
  const x = E.item(pr, 'review'); ok(x && x.lv === 2, 'their review item is a lighter Medium item');
  const a = E.answer(pr, it(x), R); ok(a.proven && a.dp && E.isMast(pr, x.id) && E.mpct(pr, x.id) === 100 && !E.due(pr).includes(x.id), 'a clean pass makes it Эзэмшсэн (100%)'); }
{ // grades 3-4 open the worked example by themselves after a drop; 5-12 offer it
  const a3 = (() => { const pr = P(3), id = MP.Year.list(3)[4].id; E.start(pr, id); E.S(pr, id).lv = 2; let a; for (const c of 'mmm') { const x = it(E.item(pr)); a = E.answer(pr, x, W); E.answer(pr, x, R); } return a; })();
  const a5 = (() => { const pr = P(5), id = MP.Year.list(5)[4].id; E.start(pr, id); E.S(pr, id).lv = 2; let a; for (const c of 'mmm') { const x = it(E.item(pr)); a = E.answer(pr, x, W); E.answer(pr, x, R); } return a; })();
  ok(a3.act === 'reset' && a3.auto === true && a5.act === 'reset' && a5.auto === false, 'drop: auto-open for grade 3, offer for grade 5');
  const src = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8'); ok(/a\.act === 'reset' && a\.auto\)+ mem\.lesson = L0/.test(src) && /data-a="lend">Өөрөө бодъё</.test(src), 'app: auto drops open the lesson, which shows a visible «Өөрөө бодъё» button');
  ok(/a\.lv === 2 \? 'Дунд түвшний/.test(src), 'app: the drop message names the target level (Hard -> Medium is not «Хялбар хувилбараас»)'); }
{ // review cap: 6 a day, backlog spread, most overdue first; a learner back after 14 days with 15 due skills
  const t0 = UB(2026, 10, 1, 9); clock.t = t0; const pr = P(7), ids = MP.Year.list(7).slice(0, 15).map(k => k.id);
  ids.forEach((id, i) => { pr.sk[id] = { st: 'mast', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 2, due: t0 - (15 - i) * DAY, k: {}, mast: t0 - 40 * DAY, pk: 0.9, nl: 0, rv: t0 - 30 * DAY }; });
  const days = []; for (let d = 0; d < 4; d++) { clock.t = t0 + d * DAY; let n = 0, x; const first = E.due(pr)[0]; while ((x = E.item(pr, 'review')) && n < 20) { E.answer(pr, it(x), R); n++; } days.push([n, first]); }
  ok(JSON.stringify(days.map(d => d[0])) === '[6,6,3,0]', 'after 14 days away: 6, 6, 3 reviews on the next days (' + JSON.stringify(days.map(d => d[0])) + ')');
  ok(days[0][1] === ids[0], 'the most overdue skill comes first'); }
{ // proofOf reads compacted rows through a per-profile index (CTO #4)
  const big = []; for (let j = 0; j < 30; j++) { const pr = P(7); pr.logAgg = {}; for (let i = 0; i < 4000; i++) pr.logAgg[(UB(2025, 1, 1, 0) + i * DAY) + '|g7_x' + (i % 50) + '|l'] = [1, 1, 0, 0, 0, 0, 1, 1, 100, {}];
    MP.Year.list(7).forEach(k => { pr.sk[k.id] = { st: 'mast', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: 0, k: {}, mast: UB(2026, 1, 1, 0), pk: 0.9, nl: 0 }; }); big.push(pr); }
  const t = process.hrtime.bigint(); big.forEach(pr => E.gradePct(pr)); const ms = Number(process.hrtime.bigint() - t) / 1e6; ok(ms < 400, '30 profiles x 4000 compacted rows: grade % in ' + ms.toFixed(0) + ' ms'); }

/* 4c. Follow-up (CTO re-review) */
{ // #1 device clock set back: a saved proof survives loads at -400 days and +5 days
  const { pr } = toProf(UB(2026, 9, 14, 10)); pass2(pr, UB(2026, 9, 15, 10)); const st = E.fresh(); st.profs[pr.id] = pr; st.cur = pr.id; E.save(st);
  const T = clock.t; clock.t = T - 400 * DAY; let a = E.load(); ok(E.isMast(a.profs[pr.id], ID) && E.mpct(a.profs[pr.id], ID) === 100, 'clock 400 days back: still Эзэмшсэн'); E.save(a);
  clock.t = T + 5 * DAY; a = E.load(); ok(E.isMast(a.profs[pr.id], ID) && E.mpct(a.profs[pr.id], ID) === 100, 'then 5 days ahead: still Эзэмшсэн'); clock.t = T; }
{ // #2 practising a diagnosed skill keeps its credit until it drops to Easy
  const mk = dv => { const pr = P(7); pr.sk[ID] = Object.assign({ st: 'dp', lv: 1, run: 0, err: 0, n: 1, ok: 1, fails: 0, box: 0, due: Date.now() + DAY, k: {}, mast: 0, pk: 0.3, nl: 0 }, dv ? { dv: 1 } : {}); return pr; };
  for (const dv of [1, 0]) { const pr = mk(dv), g0 = E.gradePct(pr), m0 = E.mpct(pr, ID); E.start(pr, ID); item(pr, 'c'); ok(E.gradePct(pr) === g0 && E.mpct(pr, ID) === m0 && pr.sk[ID].st === 'dp', `dp${dv ? ' (dv:1)' : ' (legacy)'}: E.start and practice keep ${m0}%`);
    for (const c of 'mmm') item(pr, c); ok(pr.sk[ID].st === 'learn', `dp${dv ? ' (dv:1)' : ' (legacy)'}: 3 of 6 missed at Easy -> practice credit only`); }
  const pr = mk(0); E.start(pr, ID); let a, n = 0; do { a = item(pr, 'c'); n++; } while (a.act !== 'mastered' && n < 20); ok(a.act === 'mastered' && E.mpct(pr, ID) === 100, 'legacy dp practised to Чадварлаг keeps 100%'); }
{ // #3 + #6 a diagnosis: review due the next day, only the current grade's dp skills are queued
  clock.t = UB(2026, 10, 5, 10); const pr = E.newProf('D', 4, []); let q = E.diagStart(pr), n = 0; while (q && n++ < 300) { E.diagAnswer(pr, q, { ok: true }, 20000); q = E.diagNext(pr); } E.diagFinish(pr);
  const dps = Object.keys(pr.sk).filter(id => pr.sk[id].st === 'dp'), low = dps.filter(id => MP.byId[id].gr < 4), cur = dps.filter(id => MP.byId[id].gr === 4);
  ok(dps.length && dps.every(id => pr.sk[id].dv === 1), 'every dp written by the diagnosis carries dv:1 (' + dps.length + ', lower grades ' + low.length + ')');
  ok(E.due(pr).length === 0 && !E.item(pr, 'review'), 'no review on the diagnosis day');
  clock.t += DAY; const due = E.dueAll(pr); ok(cur.length > 0 && (due.length && due.every(id => MP.byId[id].gr === 4)), 'next day: only grade-4 dp skills are due (' + due.length + ')');
  if (cur.length) { const x = E.item(pr, 'review'), r = E.answer(pr, it(x), R); ok(r.proven && E.isMast(pr, x.id), 'next day: a clean review makes it Эзэмшсэн'); } }
{ // #4 the stronger help flag is never overwritten
  const pr = P(3), id = 'g3_place'; E.start(pr, id); E.S(pr, id).hi = 3; for (let i = 0; i < 46; i++) play(pr, [IDK, R]); const f = pr.flags.find(x => x.id === id && !x.done) || pr.flags.find(x => x.why === 'Тусламж хэрэгтэй');
  ok(f && f.why === 'Тусламж хэрэгтэй', 'after 46 items the open flag still says «Тусламж хэрэгтэй» (' + (f && f.why) + ')'); }
{ // lows: rolling 20-hour cap (no 12 reviews around midnight); rs.ok bounded; import cannot fake legacy
  const t0 = UB(2026, 10, 1, 23, 0); clock.t = t0; const pr = P(7), ids = MP.Year.list(7).slice(0, 14).map(k => k.id);
  ids.forEach(id => { pr.sk[id] = { st: 'mast', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 2, due: t0 - 3 * DAY, k: {}, mast: t0 - 40 * DAY, pk: 0.9, nl: 0, rv: t0 - 30 * DAY }; });
  let n = 0, x; while ((x = E.item(pr, 'review')) && n < 20) { E.answer(pr, it(x), R); n++; } clock.t = t0 + 2 * HR; let m = 0; while ((x = E.item(pr, 'review')) && m < 20) { E.answer(pr, it(x), R); m++; }
  ok(n === 6 && m === 0, 'review cap: 6 at 23:00, none at 01:00 the next calendar day (' + n + ', ' + m + ')'); clock.t = t0 + 21 * HR; ok(E.due(pr).length === 6, 'after 20 hours the next 6 come due');
  const s = { st: 'mast', lv: 3, mast: E.RULES.s8 + DAY, box: 0, due: 0, k: {}, lg: 1 }, old = { st: 'mast', lv: 3, mast: E.RULES.s8 - 30 * DAY, box: 0, due: 0, k: {} }, p = { sk: { a: s, b: old } }; E.importSk(p);
  ok(s.rv === 0 && !('lg' in s) && !('rv' in old), 'import: a post-Step-8 mast without rv / with lg is not legacy; a genuine legacy skill is untouched'); }

/* 5. Saved data: legacy 'mast' -> Чадварлаг / Эзэмшсэн (lazy, byte for byte on load) */
// Old-rule per-skill percentage (HEAD before Step 8), to show the re-labelling per fixture.
const oldPct = s => !s ? 0 : (s.st === 'mast' || s.st === 'dp' || s.st === 'ok') ? 100 : Math.round(((s.lv - 1) + Math.min(1, (s.pk || 0.3) / 0.95)) / 3 * 100);
const stage = (pr, id) => { const s = pr.sk[id]; return E.isMast(pr, id) ? 'Эзэмшсэн' : E.isProf(pr, id) ? 'Чадварлаг' : s.st === 'dp' ? 'оношилгоогоор' : s.st; };
const fixtures = fs.readdirSync(FIX).filter(f => f.endsWith('.json')).sort();
const table = [];
for (const f of fixtures) {
  const raw = fs.readFileSync(path.join(FIX, f), 'utf8'); localStorage._s['mathchin.v1'] = raw; const st = E.load();
  ok(st && !E.recovery, `${f}: loads`); const again = JSON.stringify(st); E.save(st); const st2 = E.load(); ok(JSON.stringify(st2) === again, `${f}: load -> save -> load is a fixed point (no field written on load)`);
  const src = JSON.parse(raw), map = {};
  for (const [pid, pr] of Object.entries(st.profs)) {
    const before = (src.profs || {})[pid] || {}; let oldG = 0, n = 0;
    for (const id of Object.keys(pr.sk)) {
      const s = pr.sk[id], k = s.st + ' -> ' + stage(pr, id); map[k] = (map[k] || 0) + 1;
      if (s.st === 'mast') { ok(E.okSt(s.st) && (E.isMast(pr, id) || E.isProf(pr, id)), `${f}/${pid}/${id}: an old 'mast' keeps its unlock and is Чадварлаг or Эзэмшсэн`);
        const hasProof = (pr.log || []).some(l => l.id === id && l.m === 'r' && l.ok && E.ubDay(l.t) > E.ubDay(s.mast)) || s.box >= 1;
        ok(E.isMast(pr, id) === hasProof, `${f}/${pid}/${id}: Эзэмшсэн exactly when its history proves a later-day review (box ${s.box})`); }
      const b = (before.sk || {})[id]; if (b && typeof b === 'object') ok(b.st === s.st, `${f}/${pid}/${id}: stored st unchanged (${b.st})`);
      if (s.st === 'mast' || s.st === 'dp' || s.st === 'ok') ok(E.mpct(pr, id) === oldPct(s), `${f}/${pid}/${id}: grandfathered ${s.st} keeps ${oldPct(s)}% (got ${E.mpct(pr, id)})`);
      else ok(E.mpct(pr, id) <= oldPct(s), `${f}/${pid}/${id}: ${s.st} never rises without new work`);
    }
    for (const k of MP.Year.list(pr.gr)) { oldG += oldPct(pr.sk[k.id]); n++; }
    // the only allowed decrease: in-practice skills no longer earn credit for starting (pk prior) and count (lv-1)/3 * 0.8
    let floor = 0; for (const k of MP.Year.list(pr.gr)) { const s = pr.sk[k.id]; floor += s && !['mast', 'dp', 'ok'].includes(s.st) ? E.mpct(pr, k.id) : oldPct(s); }
    ok(E.gradePct(pr) === Math.round(floor / Math.max(1, n)), `${f}/${pid}: grade % falls only by the in-practice re-count`);
    table.push([f.replace('.json', ''), pid, Math.round(oldG / Math.max(1, n)), E.gradePct(pr)]);
  }
  console.log(`migration ${f}: ` + JSON.stringify(map));
}
console.log('grade % old -> new per profile: ' + table.map(r => `${r[0]}/${r[1]} ${r[2]}->${r[3]}`).join(', '));
{ // constructed legacy histories
  const base = UB(2026, 9, 1, 10), mk = (s, log) => { const pr = P(7); pr.sk[ID] = Object.assign({ st: 'mast', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: base + DAY, k: {}, mast: base, pk: 0.97, nl: 0 }, s); pr.log = log || []; return pr; };
  ok(E.isMast(mk({}, [{ t: base + 30 * HR, id: ID, m: 'r', ok: true }]), ID), 'legacy: a correct review logged on a later day -> Эзэмшсэн');
  ok(!E.isMast(mk({}, [{ t: base + 2 * HR, id: ID, m: 'r', ok: true }]), ID), 'legacy: a correct review the same day -> Чадварлаг');
  ok(!E.isMast(mk({}, [{ t: base + 30 * HR, id: ID, m: 'r', ok: false }]), ID), 'legacy: only a failed review -> Чадварлаг');
  ok(E.isMast(mk({ box: 2, due: base + 10 * DAY }), ID), 'legacy: box 2 without log (compacted away) -> Эзэмшсэн');
  ok(!E.isMast(mk({ box: 0 }), ID) && E.isProf(mk({ box: 0 }), ID), 'legacy: box 0 without log -> Чадварлаг, review still due');
  const pa = mk({}); pa.logAgg = { [E.dayStart(base + 2 * DAY) + '|' + ID + '|r']: [1, 1, 0, 0, 0, 0, 1, 1, 9000, {}] }; ok(E.isMast(pa, ID), 'legacy: a compacted correct-review row two days later -> Эзэмшсэн');
  const pb = mk({}, [{ t: base + 30 * HR, id: ID, m: 'r', ok: true }]), j = JSON.stringify(pb); E.normProf(pb, pb.id); ok(JSON.stringify(pb) === j && !('rv' in pb.sk[ID]), 'legacy: normProf writes nothing (migration is read-time)');
  ok(E.mpct(mk({ box: 0 }), ID) === 100 && E.isLegacy(mk({ box: 0 }), ID), 'legacy Чадварлаг is grandfathered at 100%');
  clock.t = base + 5 * DAY; const pc = mk({ box: 0 }); const r1 = review(pc, clock.t, CLEAN, 0, 3); ok(pc.sk[ID].rv === 0 && pc.sk[ID].lg === 1 && r1.more === 1 && E.mpct(pc, ID) === 100, 'legacy Чадварлаг + one clean review: rv 0 and lg 1 written, still 100%');
  const r2 = review(pc, clock.t + 1, CLEAN, 0, 2); ok(r2.proven && E.isMast(pc, ID) && !('lg' in pc.sk[ID]), 'legacy Чадварлаг + second template -> Эзэмшсэн');
  const pf = mk({ box: 1, due: base + 2 * DAY }); review(pf, base + 3 * DAY, [W, W]); ok(pf.sk[ID].st === 'learn' && !E.isLegacy(pf, ID) && pf.sk[ID].lv === 2, 'legacy skill failing its review follows the normal rule');
  const pd = mk({ box: 2, due: base + 10 * DAY }); review(pd, base + 11 * DAY, CLEAN); ok(pd.sk[ID].rv > base && E.isMast(pd, ID), 'legacy Эзэмшсэн: the first write keeps it Эзэмшсэн (rv materialised from the history)'); }

/* 6. Same percentage in student, parent and teacher views (and the path view) for every fixture profile */
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');
function boot(json, sess, hash) {
  H.installDeterminism(7, H.NOW); const store = H.installStorage(); const dom = H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL);
  const blob = JSON.parse(json); blob.sess = sess; store['mathchin.v1'] = H.signIn(JSON.stringify(blob)); globalThis.location.hash = hash; vm.runInThisContext(appSrc, { filename: 'app.js' }); return dom;
}
function view(dom, v) { const app = dom.app(); app.innerHTML = ''; globalThis.location.hash = '#' + v; (dom.listeners.hashchange || []).forEach(f => f()); return app.innerHTML; }
let compared = 0;
for (const f of fixtures) {
  const json = fs.readFileSync(path.join(FIX, f), 'utf8'), blob = JSON.parse(json), pids = Object.keys(blob.profs || {}).filter(id => /^[\w-]+$/.test(id));
  const tid = ((blob.auth || {}).teachers || [])[0]; const td = boot(json, Object.assign({ role: 'teacher', t: H.NOW }, tid ? { tid: tid.id, name: tid.name } : { name: 'Багш' }), '#teacher'); const th = view(td, 'teacher');
  const want = {}; for (const id of pids) want[id] = globalThis.MP.E.gradePct(globalThis.MP.E.normProf(JSON.parse(JSON.stringify(blob.profs[id])), id));
  for (const id of pids) {
    const m = new RegExp('data-p="' + id + '"><b>[\\s\\S]*?<td class="num">(\\d+)% <span').exec(th); const t = m ? +m[1] : null;
    const sd = boot(json, { role: 'student', id, t: H.NOW }, '#home'), sh = view(sd, 'home'), ph = view(sd, 'path');
    const s1 = (/Ахиц <b>(\d+)%<\/b>/.exec(sh) || [])[1], s2 = (/Ахиц <b>(\d+)%<\/b> \(/.exec(ph) || [])[1];
    const pd = boot(json, { role: 'parent', id, t: H.NOW }, '#parent'), pp = (/ангийн ахиц: <b>(\d+)%<\/b>/.exec(view(pd, 'parent')) || [])[1];
    const got = [t, s1, s2, pp].map(x => (x == null ? null : +x));
    ok(got.every(x => x === want[id]), `${f}/${id}: grade % teacher/student home/path/parent = ${JSON.stringify(got)}, engine ${want[id]}`); compared++;
  }
}
ok(compared >= 10, 'compared percentages for ' + compared + ' profiles');

/* 7. Rollback: older builds load data saved by this build (additive fields only, st values they know) */
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const OLD = ['402a401', '8fdcb59', 'aaab45a', '721f4dc', 'b60cf64', '5ffae04', '9e99e77'];
function oldBuild(rev) {
  const src = ['core', 'g-primary', 'g-suuri', 'g-ahlah', 'engine'].map(f => git('show', rev + ':js/' + f + '.js')); if (src.some(r => r.status !== 0)) return null;
  const store = {}; const ctx = vm.createContext({ console, localStorage: { _s: store, getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] ?? null } });
  vm.runInContext('globalThis.self = globalThis; globalThis.window = globalThis;', ctx); src.forEach((r, i) => vm.runInContext(r.stdout, ctx, { filename: rev + '-' + i + '.js' })); return { E: vm.runInContext('MP.E', ctx), store, ctx };
}
// A blob saved by this build with every new kind of state: window, Чадварлаг, Эзэмшсэн, relearn after a failed review.
let newBlob; { H.installDeterminism(3, H.NOW); H.installStorage(); delete globalThis.MP; H.loadFiles(H.ENGINE); const E2 = globalThis.MP.E; const c2 = { t: H.NOW };
  const st = E2.fresh(), pr = E2.newProf('R', 7, []); st.profs[pr.id] = pr; st.cur = pr.id; E2.start(pr, ID); const x = { p: E2.item(pr), tries: 0, help: 0, t0: Date.now() - 9000 }; E2.answer(pr, x, W); E2.answer(pr, x, R);
  E2.start(pr, 'g7_lin'); for (let i = 0; i < 12 && pr.sk.g7_lin.st !== 'mast'; i++) E2.answer(pr, { p: E2.item(pr), tries: 0, help: 0, t0: Date.now() - 9000 }, R);
  pr.sk.g7_pow = { st: 'mast', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 1, due: H.NOW + 3 * DAY, k: {}, mast: H.NOW - 2 * DAY, pk: 0.97, nl: 0, rv: H.NOW - DAY, w: [] };
  pr.sk.g7_frac_div = { st: 'learn', lv: 2, run: 0, err: 1, n: 12, ok: 9, fails: 0, box: 0, due: 0, k: { sign: 1 }, mast: H.NOW - 9 * DAY, pk: 0.3, nl: 0, rv: 0, w: [1, 0], rl: 2, nc: 3, ng: 17, hi: 3 };
  pr.sk.g7_ratio3 = { st: 'dp', lv: 1, run: 0, err: 0, n: 1, ok: 1, fails: 0, box: 0, due: 0, k: {}, mast: 0, pk: 0.3, nl: 0, dv: 1 };
  pr.sk.g7_circle = { st: 'mast', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: H.NOW, k: {}, mast: H.NOW - 3 * DAY, pk: 0.97, nl: 0, rv: 0, lg: 1, rs: { d: E2.ubDay(H.NOW), n: 1, ok: ['3|x'] } };
  E2.save(st); newBlob = globalThis.localStorage._s['mathchin.v1']; void c2;
  ok(Array.isArray(pr.sk[ID].w) && pr.sk.g7_lin.st === 'mast' && pr.sk.g7_lin.rv === 0, 'new build saved a window, a Чадварлаг skill and an Эзэмшсэн skill'); }
let rolled = 0;
for (const rev of OLD) {
  let B; try { B = oldBuild(rev); } catch (e) { ok(false, `${rev}: old build failed to load: ${e.message}`); continue; } if (!B) { console.log(`note: ${rev} not in this clone, rollback check skipped`); continue; }
  B.store['mathchin.v1'] = newBlob; let st, err = null; try { st = B.E.load(); } catch (e) { err = e; }
  const src = JSON.parse(newBlob), id = src.cur, a = st && st.profs && st.profs[id], b = src.profs[id];
  ok(!err && a && !B.E.recovery, `${rev}: loads data saved by the new build${err ? ' (threw ' + err.message + ')' : ''}`);
  if (a) { for (const k of Object.keys(b.sk)) ok(a.sk[k] && a.sk[k].st === b.sk[k].st && a.sk[k].lv === b.sk[k].lv && JSON.stringify(a.sk[k].w) === JSON.stringify(b.sk[k].w) && a.sk[k].rv === b.sk[k].rv && ['rl', 'nc', 'ng', 'hi', 'dv', 'lg', 'rs'].every(f => JSON.stringify(a.sk[k][f]) === JSON.stringify(b.sk[k][f])), `${rev}: ${k} keeps st ${b.sk[k].st}, lv and every Step 8 field`);
    let e2 = null; try { B.E.start(a, ID); const p = B.E.item(a); B.E.answer(a, { p, tries: 0, help: 0, t0: Date.now() - 9000 }, { ok: false }); B.E.save(st); } catch (e) { e2 = e; }
    ok(!e2, `${rev}: practises on a skill that carries the new fields${e2 ? ' (threw ' + e2.message + ')' : ''}`);
    // ... and this build reads the old build's save back
    H.installStorage()['mathchin.v1'] = B.store['mathchin.v1']; const back = globalThis.MP.E.load(); ok(back && back.profs[id] && back.profs[id].sk.g7_pow && globalThis.MP.E.isMast(back.profs[id], 'g7_pow'), `${rev}: round trip back to this build keeps Эзэмшсэн`);
    rolled++; }
}
ok(rolled >= 1 || !fs.existsSync(path.join(ROOT, '.git')), 'rollback checked against at least one older build');
console.log(`rollback: ${rolled}/${OLD.length} older builds loaded the new save, practised on it, and saved data this build reads back`);

/* 8. Simulated learners: old rules (8fdcb59 engine) vs new rules, fixed seeds */
const mulberry = H.installDeterminism.length >= 0 && (a => function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; });
const KINDS = { strong: { base: [0.95, 0.9, 0.85], idk: 0, gain: 0.003 }, average: { base: [0.85, 0.72, 0.6], idk: 0.03, gain: 0.003 }, struggling: { base: [0.65, 0.5, 0.35], idk: 0.1, gain: 0.003 } };
const SIM_ID = 'g7_eq', CAP = 600;
function simulate(EE, setRandom, kind, seed) {
  const K = KINDS[kind], rnd = mulberry(seed * 7919 + 1); setRandom(mulberry(seed)); const pr = EE.newProf('S', 7, []); EE.start(pr, SIM_ID);
  const o = { items: 0, reached: false, drops: 0, toEasy: 0, skip: 0, theory: 0, offers: 0, opened: 0, stuck: 0, pre: 0, maxDrop: 0, grind: 0 }; const best = {}, since = {}; const done = new Set(['ok', 'levelup', 'mastered', 'reveal', 'reset']);
  while (o.items < CAP) {
    const p = EE.item(pr); if (!p) break; const s = pr.sk[pr.cur], lv0 = s.lv; o.items++;
    const pc = Math.min(0.97, K.base[p.lv - 1] + K.gain * o.items); const x = { p, tries: 0, help: 0, t0: Date.now() - 9000 }; let a;
    for (let t = 0; t < 4; t++) { const r = t === 0 && rnd() < K.idk ? { ok: false, idk: true } : rnd() < (t === 0 ? pc : 0.5) ? { ok: true } : { ok: false }; if (r.idk) x.idk = true; a = EE.answer(pr, x, r); if (done.has(a.act)) break; }
    const cs = pr.sk[p.id]; if (cs) { since[p.id] = (since[p.id] || 0) + 1; if ((cs.st === 'mast' ? 4 : cs.lv) > (best[p.id] || 1)) { best[p.id] = cs.st === 'mast' ? 4 : cs.lv; since[p.id] = 0; } o.grind = Math.max(o.grind, since[p.id]); }
    if (a.offer && !(a.act === 'reset' && a.auto)) o.offers++; if (a.open || (a.act === 'reset' && a.auto)) o.opened++; if (a.stuck && a.open) { o.stuck++; since[p.id] = 0; }
    if (a.act === 'reset') { o.drops++; const to = a.down ? null : pr.sk[p.id].lv; if (a.down) o.pre++; else { const d = lv0 - to; o.maxDrop = Math.max(o.maxDrop, d); if (to === 1 && lv0 > 1) o.toEasy++; if (d > 1) o.skip++; } if (a.lesson) o.theory++; }
    if (pr.sk[SIM_ID] && pr.sk[SIM_ID].st === 'mast') { o.reached = true; break; }
  }
  return o;
}
const OLDB = (() => { try { return oldBuild('8fdcb59'); } catch (e) { return null; } })();
H.installDeterminism(5, H.NOW); H.installStorage(); delete globalThis.MP; H.loadFiles(H.ENGINE); const EN = globalThis.MP.E;
const rows = [];
for (const kind of Object.keys(KINDS)) {
  const agg = (EE, setR) => { const L = []; for (let seed = 1; seed <= 25; seed++) L.push(simulate(EE, setR, kind, seed)); const m = k => +(L.reduce((a, o) => a + o[k], 0) / L.length).toFixed(1);
    const reached = L.filter(o => o.reached); return { n: L.length, reached: reached.length, items: reached.length ? +(reached.reduce((a, o) => a + o.items, 0) / reached.length).toFixed(1) : null, drops: m('drops'), toEasy: m('toEasy'), skip: m('skip'), theory: m('theory'), offers: m('offers'), opened: m('opened'), stuck: m('stuck'), grind: Math.max(...L.map(o => o.grind)), pre: m('pre'), maxDrop: Math.max(...L.map(o => o.maxDrop)), L }; };
  const nw = agg(EN, f => { Math.random = f; });
  const od = OLDB ? agg(OLDB.E, f => { OLDB.ctx.__r = f; vm.runInContext('Math.random = __r', OLDB.ctx); }) : null;
  rows.push([kind, od, nw]);
  ok(nw.maxDrop <= 1 && nw.L.every(o => o.skip === 0), `${kind}: new rules never drop more than one level at a time (max ${nw.maxDrop})`);
  ok(nw.L.every(o => o.items <= CAP), `${kind}: every simulated learner stops (reached or capped at ${CAP} items)`);
  ok(nw.grind <= E.RULES.stuckN + 1, `${kind}: no learner grinds more than ${E.RULES.stuckN} items on one skill without a new best level (max ${nw.grind})`);
}
const fmt = r => r ? `reached ${r.reached}/${r.n}, items to Чадварлаг ${r.items}, drops ${r.drops}, Hard->Easy ${r.skip}, prerequisite detours ${r.pre}, forced lessons ${r.theory}, lessons offered ${r.offers}, lessons opened ${r.opened}, stuck-rule stops ${r.stuck}, longest run without a new best level ${r.grind}` : 'old build not available';
console.log('simulated learners (25 seeds each, skill ' + SIM_ID + '):'); rows.forEach(([k, o, n]) => { console.log(`  ${k.padEnd(10)} OLD: ${fmt(o)}`); console.log(`  ${''.padEnd(10)} NEW: ${fmt(n)}`); });
const strug = rows.find(r => r[0] === 'struggling')[2]; ok(strug.reached >= 1, 'struggling learners can reach Чадварлаг (' + strug.reached + '/25)');

console.log(`rules: ${total} assertions, ${bad} failed`); process.exit(bad ? 1 : 0);
