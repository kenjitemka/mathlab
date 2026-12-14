// Step 9 goals and play economy: daily finish line (grades 3-6), weekly minutes (7-12), active weeks, no streak / loss text,
// play costs and the daily cap, the games switch, normalisation of stored values, rollback to older builds, the game round
// flow in the pet room (pay, again, exit). Run: node test/goals.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path'), vm = require('vm'), { spawnSync } = require('child_process');
const H = require('./harness.js');
const ROOT = path.join(__dirname, '..'), FIX = path.join(__dirname, 'fixtures');
let bad = 0, total = 0; const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
let clock = H.installDeterminism(5, H.NOW); H.installStorage(); H.loadFiles(H.ENGINE);
let MP = globalThis.MP, E = MP.E; const DAY = 864e5, MIN = 6e4;
const R = { ok: true };
// Monday 2026-09-14 00:00 in Ulaanbaatar (UTC+8) = Sunday 16:00 UTC.
const MON = Date.UTC(2026, 8, 13, 16, 0, 0), at = (d, h, m) => MON + d * DAY + (h || 0) * 36e5 + (m || 0) * MIN;
const prof = gr => { const p = E.newProf('T', gr, []); return p; };
const skOf = gr => MP.skills.find(k => k.gr === gr).id;
// n correct answers at clock time t; clean = true gives level-ups (a skill moved), false uses a hint on every item (no level credit).
function solve(pr, t, n, clean, ms) {
  clock.t = t; let last; const id = skOf(pr.gr);
  for (let i = 0; i < n; i++) { E.start(pr, id); const x = { p: E.item(pr), tries: 0, help: clean ? 0 : 1, t0: clock.t - (ms == null ? 90000 : ms) }; last = E.answer(pr, x, R); }
  return last;
}

/* 1. Finish line per grade band, exactly at the boundary */
for (const [gr, T] of [[3, 20], [4, 20], [5, 30], [6, 30]]) {
  const pr = prof(gr); ok(E.line(pr).T === T && E.line(pr).n === 0 && !E.line(pr).done, `grade ${gr}: line is ${T} problems, nothing done yet`);
  solve(pr, at(0, 10), T - 1, false); ok(E.line(pr).n === T - 1 && !E.line(pr).done && E.line(pr).left === 1, `grade ${gr}: ${T - 1} solved is not done`);
  solve(pr, at(0, 10, 5), 1, false); ok(E.line(pr).n === T && E.line(pr).done && E.line(pr).left === 0 && E.line(pr).pct === 1, `grade ${gr}: the ${T}th problem finishes the line`);
  solve(pr, at(0, 11), 3, false); ok(E.line(pr).done && E.line(pr).n === T + 3, `grade ${gr}: the child may continue past the line`);
}
for (const gr of [7, 9, 12]) { const pr = prof(gr); solve(pr, at(0, 10), 30, false); ok(E.line(pr) === null, `grade ${gr}: no daily problem count`); }
{ const pr = prof(4); solve(pr, at(0, 10), 3, false); ok(!('month' in E.RULES) && E.month === undefined, 'the monthly goal is gone from the engine'); }

/* 2. Day boundary at midnight Ulaanbaatar; week boundary Sunday -> Monday */
{ const pr = prof(4); solve(pr, at(0, 23, 59), 2, false); const before = E.dayN(pr); ok(before === 2, 'two problems at 23:59 Monday');
  clock.t = at(1, 0, 0); ok(E.dayN(pr) === 0 && E.line(pr).n === 0, 'at 00:00 Tuesday the new day starts at 0'); solve(pr, at(1, 0, 1), 1, false); ok(E.dayN(pr) === 1, 'Tuesday counts from its own midnight');
  clock.t = at(0, 23, 59, 59); ok(E.dayN(pr) === 2, 'one minute before midnight the old day still shows 2');
  // 15:59 UTC is still Monday in Ulaanbaatar, 16:00 UTC is Tuesday
  clock.t = Date.UTC(2026, 8, 14, 15, 59, 59); ok(E.ubDay(clock.t) + 1 === E.ubDay(Date.UTC(2026, 8, 14, 16, 0, 0)) && E.ubWd(clock.t) === 0 && E.ubWd(Date.UTC(2026, 8, 14, 16, 0, 0)) === 1, 'Monday ends at 16:00 UTC'); }
{ clock.t = at(6, 23, 59); const sun = E.ubWeek(clock.t), sunWd = E.ubWd(clock.t); clock.t = at(7, 0, 0); ok(E.ubWeek(clock.t) === sun + 1 && E.ubWd(clock.t) === 0 && sunWd === 6, 'Sunday 23:59 is week N day 6, Monday 00:00 is week N+1 day 0'); }

/* 3. Minutes this week, idle gaps capped */
{ const pr = prof(8); const cap = E.RULES.idleCap;
  solve(pr, at(0, 10), 1, false, 40000); ok(E.weekAct(pr).ms === 40000, 'a 40 s item adds 40 s');
  solve(pr, at(0, 11), 1, false, 3600e3); ok(E.weekAct(pr).ms === 40000 + cap, 'a phone left open for an hour adds one capped segment (' + cap / 1000 + ' s), not the hour');
  clock.t = at(0, 12); const x = { p: (E.start(pr, skOf(8)), E.item(pr)), tries: 0, help: 0, t0: clock.t - 50000 }; E.answer(pr, x, { ok: false }); clock.t += 30000; E.answer(pr, x, R);
  ok(E.weekAct(pr).ms === 40000 + cap + 80000, 'two answers on one item add 50 s + 30 s, never the whole 80 s twice');
  solve(pr, at(7, 10), 1, false, 60000); ok(E.weekAct(pr).ms === 60000 && E.weekAct(pr, 1).ms === 40000 + cap + 80000, 'minutes belong to their own Monday-Sunday week');
  ok(E.weekAct(pr).min === 1 && E.wkGoal(pr) === 60, 'default weekly goal is 60 minutes; minutes round down');
  pr.wg = 90; ok(E.wkGoal(pr) === 90 && E.minPct(pr) < 0.02, 'a chosen goal is used'); pr.wg = 77; ok(E.wkGoal(pr) === 60, 'an unknown goal falls back to the default'); }

/* 4. Active week = >= 3 practice days (>= 3 solved each) AND >= 1 skill moved */
{ const pr = prof(5); solve(pr, at(0, 10), 3, true); solve(pr, at(1, 10), 3, true); clock.t = at(2, 9); const w = E.weekAct(pr);
  ok(w.days === 2 && w.ups >= 1 && !w.active && E.activeWeeks(pr) === 0, '2 days + skill up: not active'); }
{ const pr = prof(5); [0, 1, 2].forEach(d => solve(pr, at(d, 10), 3, false)); clock.t = at(3, 9); const w = E.weekAct(pr);
  ok(w.days === 3 && w.ups === 0 && !w.active && E.activeWeeks(pr) === 0, '3 days, no skill up: not active'); }
{ const pr = prof(5); solve(pr, at(0, 10), 3, false); solve(pr, at(1, 10), 3, false); const a = solve(pr, at(2, 10), 3, true); clock.t = at(2, 11); const w = E.weekAct(pr);
  ok(w.days === 3 && w.ups >= 1 && w.active && E.activeWeeks(pr) === 1 && E.activeList(pr).length === 1, '3 days + skill up: active (' + JSON.stringify(a.act) + ')');
  ok(w.skill && !!MP.byId[w.skill], 'the week remembers which skill moved (to name it in the celebration)'); }
{ const pr = prof(5); solve(pr, at(0, 10), 2, true); solve(pr, at(1, 10), 2, true); solve(pr, at(2, 10), 2, true); clock.t = at(3, 9); ok(E.weekAct(pr).days === 0 && !E.weekAct(pr).active, 'a day with fewer than 3 solved problems is not a practice day'); }
{ const pr = prof(5); // Sat + Sun in week 1, Mon in week 2: days do not combine across the Sunday -> Monday boundary
  solve(pr, at(5, 10), 3, true); solve(pr, at(6, 10), 3, true); solve(pr, at(7, 10), 3, true); clock.t = at(7, 12);
  ok(E.weekAct(pr).days === 1 && E.weekAct(pr, 1).days === 2 && !E.weekAct(pr).active && !E.weekAct(pr, 1).active && E.activeWeeks(pr) === 0, 'Sat+Sun and Mon never make one week'); }
{ const pr = prof(5); [2, 3, 6].forEach(d => solve(pr, at(d, 10), 3, d === 3)); solve(pr, at(7, 10), 1, false); clock.t = at(7, 12);
  ok(E.weekAct(pr, 1).active && E.activeWeeks(pr) === 1 && E.weekAct(pr).days === 0, 'Wed+Thu+Sun active; Monday starts a fresh week and the finished week stays counted');
  clock.t = at(21, 10); ok(E.activeWeeks(pr) === 1, 'two empty weeks later the count is unchanged: a missed week is simply not counted'); }
{ const pr = prof(5); pr.act = { w: {}, o: 0 }; const w0 = E.ubWeek(at(7 * 150, 10)); for (let i = 1; i <= 150; i++) pr.act.w[w0 - i] = { n: [3, 3, 3, 0, 0, 0, 0], pl: [0, 0, 0, 0, 0, 0, 0], u: 1, ms: 0, c: 1 };
  solve(pr, at(7 * 150, 10), 1, false); ok(E.activeWeeks(pr) === 150 && Object.keys(pr.act.w).length <= E.RULES.awKeep, 'old weeks fold into a counter, none is lost: ' + E.activeWeeks(pr) + ' active, ' + Object.keys(pr.act.w).length + ' kept'); }

/* 5. Play economy */
{ const pr = prof(4); pr.pts = 1000; const GL = Object.keys(E.GAMEKIND);
  ok(GL.length === 10 && GL.filter(k => E.GAMEKIND[k] === 'maths').sort().join() === 'mrace,mshagai,pop' && GL.filter(k => E.GAMEKIND[k] === 'play').length === 7, 'of the 10 games exactly the three maths games are kind maths, kind is set in a table'); ok(E.gameCost(pr, 'star') === 80 && E.gamesOn(pr), 'grades 3-6: pure-play game costs 80');
  clock.t = at(0, 10); for (let i = 0; i < 3; i++) { const c = E.gamePay(pr, GL[i]); ok(c.ok && c.cost === 80, 'play ' + (i + 1) + ' is paid'); }
  ok(pr.pts === 760 && pr.ptsAll === undefined || pr.pts === 760, 'three plays cost 240'); const capd = E.gameCheck(pr, 'star'); ok(!capd.ok && capd.why === 'cap' && E.gamePay(pr, 'star').why === 'cap' && pr.pts === 760, 'a 4th pure-play game is refused at the cap and costs nothing');
  ok(E.gameKind('pop') === 'maths' && E.gameCost(pr, 'pop') === 40 && E.gameCheck(pr, 'pop').ok, 'maths game: 40 points, not capped'); const p0 = pr.pts; for (let i = 0; i < 5; i++) E.gamePay(pr, ['pop', 'mrace', 'mshagai'][i % 3]); ok(pr.pts === p0 - 200 && E.gamesToday(pr) === 3, 'five maths games in a row: all paid, the pure-play counter stays 3');
  clock.t = at(1, 0, 1); ok(E.gamesToday(pr) === 0 && E.gameCheck(pr, 'star').ok, 'the cap resets at midnight Ulaanbaatar');
  const poor = prof(5); poor.pts = 79; ok(E.gameCheck(poor, 'star').why === 'pts', 'not enough points'); poor.pts = 80; ok(E.gameCheck(poor, 'star').ok, '80 points is enough');
  pr.goff = true; ok(!E.gamesOn(pr) && E.gameCheck(pr, 'star').why === 'off', 'a parent / teacher switch turns games off'); }
{ const pr = prof(8); pr.pts = 1000; clock.t = at(2, 10); ok(!E.gamesOn(pr) && E.gameCheck(pr, 'star').why === 'off', 'grades 7-12: games hidden by default');
  pr.gon = true; ok(E.gamesOn(pr) && E.gameCost(pr, 'star') === 100 && E.gamePay(pr, 'star').ok && pr.pts === 900, 'opt in: every game costs 100');
  ok(E.gameCost(pr, 'pop') === 100, 'grades 7-12: even a maths game costs 100');
  E.gamePay(pr, 'mem'); E.gamePay(pr, 'simon'); ok(E.gameCheck(pr, 'jump').why === 'cap', 'grades 7-12: at most 3 plays a day');
  pr.goff = true; ok(!E.gamesOn(pr), 'a parent switch beats the student opt-in'); }

/* 6. Hostile stored values */
{ const mk = extra => Object.assign({ id: 'h', name: 'H', gr: 5, log: [], sk: {} }, extra), N = p => { const fx = { n: 0 }; E.normProf(p, 'h', fx); return p; };
  let p = N(mk({ act: 'x', wg: 'abc', gon: 'yes', goff: 0 })); ok(!('act' in p) && p.wg === 60 && p.gon === true && p.goff === false, 'act/wg/gon/goff of the wrong type are repaired');
  p = N(mk({ wg: 45 })); ok(p.wg === 60, 'wg 45 snaps to a choice'); p = N(mk({ wg: 1e9 })); ok(p.wg === 120, 'wg huge -> 120'); p = N(mk({ wg: -5 })); ok(p.wg === 30, 'wg negative -> 30');
  const bigW = {}; for (let i = 0; i < 300; i++) bigW[1000 + i] = { n: [3, 3, 3, 0, 0, 0, 0], pl: [0, 0, 0, 0, 0, 0, 0], u: 1, ms: 0, c: 1 };
  bigW.abc = { n: [] }; bigW['5'] = { n: 'x', pl: [1e9, -5, '3', NaN, null, {}, 2.7], u: -4, ms: 1e99, s: 'x'.repeat(100) }; bigW['6'] = 7;
  p = N(mk({ act: { o: 'NaN', w: bigW } })); const A = p.act, ks = Object.keys(A.w);
  ok(ks.length <= E.RULES.awKeep && !('abc' in A.w) && !('6' in A.w), 'week map is bounded and junk keys are dropped (' + ks.length + ')'); ok(A.o >= 195 && A.o <= 10000, 'pruned active weeks fold into o (' + A.o + ')');
  p = N(mk({ act: { w: { 5: { n: 'x', pl: [1e9, -5, '3', NaN, null, {}, 2.7], u: -4, ms: 1e99, s: 'x'.repeat(100), c: 7 } } } })); const r = p.act.w[5]; ok(r.n.length === 7 && r.n.every(x => x === 0) && r.pl[0] === 50 && r.pl[1] === 0 && r.pl[2] === 3 && r.pl[6] === 2 && r.c === 1 && r.u === 0 && r.ms <= 7 * DAY && r.s.length === 40, 'a week record is clamped: ' + JSON.stringify(r).slice(0, 120));
  { const evil = JSON.parse('{"act":{"w":{"__proto__":{"n":[1,1,1,1,1,1,1]},"007":{"n":[1,1,1,1,1,1,1],"pl":[0,0,0,0,0,0,0],"u":1,"ms":5,"c":1},"7":{"n":[1,2,3,4,5,6,7],"pl":[0,0,0,0,0,0,0],"u":1,"ms":5,"c":1}},"__proto__":{"x":1}}}');
    p = N(Object.assign(mk({}), evil)); ok(({}).x === undefined && ({}).n === undefined && !Object.prototype.hasOwnProperty.call(p.act.w, '__proto__') && Object.keys(p.act.w).join() === '7', 'a __proto__ week key is dropped, "007" is not a canonical key, Object.prototype is clean'); }
  { const cur = E.ubWeek(H.NOW), ws = {}; ws[cur] = { n: [4, 0, 0, 0, 0, 0, 0], pl: [0, 0, 0, 0, 0, 0, 0], u: 0, ms: 0, c: 0 }; for (let i = 0; i < 200; i++) { ws[cur + 2 + i] = { n: [1, 1, 1, 0, 0, 0, 0], pl: [0, 0, 0, 0, 0, 0, 0], u: 1, ms: 0, c: 1 }; ws[cur - 1 - i] = { n: [1, 1, 1, 0, 0, 0, 0], pl: [0, 0, 0, 0, 0, 0, 0], u: 1, ms: 0, c: 1 }; }
    p = N(mk({ act: { w: ws } })); const k = Object.keys(p.act.w); ok(p.act.w[cur] && p.act.w[cur].n[0] === 4 && k.length <= E.RULES.awKeep && k.every(x => +x <= cur + 1), 'the current week is never evicted; far-future week keys are dropped (' + k.length + ' kept)'); }
  { const p5 = N(mk({ gr: 11, wg: 150 })), p8 = N(mk({ gr: 8, wg: 150 })), p12 = N(mk({ gr: 12, wg: 400 })); ok(p5.wg === 150 && p8.wg === 120 && p12.wg === 150, 'weekly minutes: 150 only for grades 11-12'); ok(E.wkOpts(prof(11)).includes(150) && !E.wkOpts(prof(8)).includes(150) && E.wkGoal(Object.assign(prof(8), { wg: 150 })) === 60, 'the 150 choice is offered to grades 11-12 only'); }
  // a valid record is left byte for byte as it is (load alone changes nothing)
  const good = mk({ act: { w: { 2900: { n: [3, 0, 4, 0, 0, 0, 0], pl: [1, 0, 0, 0, 0, 0, 0], u: 1, ms: 120000, s: 'g5_frac', c: 0 } }, o: 2, b: 2890, t: 1789351200000, l: 0 }, wg: 90, gon: true, goff: false }), before = JSON.stringify(good.act) + good.wg + good.gon;
  N(good); ok(JSON.stringify(good.act) + good.wg + good.gon === before, 'valid act / wg / gon pass through load unchanged'); }

/* 7. Saved data: a profile with the new fields survives save -> load unchanged; old data without them stays without them */
{ H.installStorage(); const st = E.fresh(), pr = prof(8); st.profs[pr.id] = pr; st.cur = pr.id; solve(pr, at(0, 10), 3, true); pr.wg = 120; pr.gon = true; E.save(st);
  const raw = globalThis.localStorage._s['mathchin.v1'], back = E.load(); E.save(back); ok(globalThis.localStorage._s['mathchin.v1'] === raw, 'save -> load -> save is a fixed point with the new fields'); ok(back.profs[pr.id].act.w && back.profs[pr.id].wg === 120, 'the new fields come back'); }
for (const f of fs.readdirSync(FIX).filter(x => x.endsWith('.json') && x !== 'hostile.json')) { const b = JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8')); ok(Object.values(b.profs).every(p => !('act' in p) && !('wg' in p) && !('gon' in p) && !('goff' in p)), f + ': existing data carries none of the new fields, and load does not add them'); }

/* 8. Rollback: older builds read data saved by this build */
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
function oldBuild(rev) { const src = ['core', 'g-primary', 'g-suuri', 'g-ahlah', 'engine'].map(f => git('show', rev + ':js/' + f + '.js')); if (src.some(r => r.status !== 0)) return null;
  const store = {}; const ctx = vm.createContext({ console, localStorage: { _s: store, getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] ?? null } });
  vm.runInContext('globalThis.self = globalThis; globalThis.window = globalThis;', ctx); src.forEach((r, i) => vm.runInContext(r.stdout, ctx, { filename: rev + '-' + i + '.js' })); return { E: vm.runInContext('MP.E', ctx), store }; }
let rolled = 0; const REVS = ['21bafc6', '402a401', '8fdcb59'];
const gitOk = git('rev-parse', '--is-inside-work-tree').stdout.trim() === 'true', shallow = git('rev-parse', '--is-shallow-repository').stdout.trim() === 'true', missing = REVS.filter(r => git('cat-file', '-e', r + '^{commit}').status !== 0);
const canRoll = gitOk && !shallow && missing.length === 0;
if (!canRoll) { const why = !gitOk ? 'no git work tree' : shallow ? 'shallow clone' : 'revs missing: ' + missing.join(','); console.log('SKIP rollback check (' + why + '); set MATHLAB_ROLLBACK=1 to make this a failure'); ok(process.env.MATHLAB_ROLLBACK !== '1', 'rollback check could not run (' + why + ') and MATHLAB_ROLLBACK=1'); }
if (canRoll) { H.installStorage(); const st = E.fresh(), pr = prof(8); st.profs[pr.id] = pr; st.cur = pr.id; solve(pr, at(0, 10), 4, true); pr.wg = 90; pr.gon = true; pr.goff = false; E.save(st); const blob = globalThis.localStorage._s['mathchin.v1'], id = pr.id;
  for (const rev of REVS) { const B = oldBuild(rev); if (!B) { console.log('note: ' + rev + ' not in this clone, skipped'); continue; }
    B.store['mathchin.v1'] = blob; let s2, err = null; try { s2 = B.E.load(); } catch (e) { err = e; } const a = s2 && s2.profs && s2.profs[id];
    ok(!err && a && !B.E.recovery, rev + ': loads data saved by the new code' + (err ? ' (' + err.message + ')' : '')); if (!a) continue;
    ok(a.pts === pr.pts && a.tot === pr.tot && Object.keys(a.sk).length === Object.keys(pr.sk).length, rev + ': points, counters and skills intact');
    let e2 = null; try { B.E.start(a, skOf(8)); B.E.answer(a, { p: B.E.item(a), tries: 0, help: 0, t0: Date.now() - 9000 }, { ok: true }); B.E.save(s2); } catch (e) { e2 = e; } ok(!e2, rev + ': practises and saves' + (e2 ? ' (' + e2.message + ')' : ''));
    H.installStorage()['mathchin.v1'] = B.store['mathchin.v1']; const back = MP.E.load(); ok(back && back.profs[id] && back.profs[id].act && back.profs[id].wg === 90 && back.profs[id].gon === true, rev + ': this build reads the old build\'s save back, new fields kept'); rolled++; } }
if (canRoll) { ok(rolled === 3, 'rollback checked on all 3 older builds'); console.log(`rollback: ${rolled}/3 older builds (21bafc6, 402a401, 8fdcb59) load and re-save data with the new fields`); }

/* 9. Rendered views: finish line / minutes, active week, no streak or loss text, games switch, game rounds */
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');
const LOSS = /тасал|алдлаа|streak|Streak|гинж|серий|2400|2[\s ,]400|сарын зорилго|Сарын аялал|Сарын аваргын|хоцорлоо|алдагдлаа|буурлаа/;
function boot(blob, sess, hash, pre, t0) {
  H.installDeterminism(7, t0 || H.NOW); const store = H.installStorage(); const dom = H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL); globalThis.location.hostname = 'localhost';
  const b = JSON.parse(JSON.stringify(blob)); if (sess) b.sess = sess; store['mathchin.v1'] = H.signIn(JSON.stringify(b)); globalThis.location.hash = hash || '';
  const body = globalThis.document.body; body.added = []; body.appendChild = el => { body.added.push(el); }; if (pre) pre(); vm.runInThisContext(appSrc, { filename: 'app.js' });
  return { dom, store, body };
}
const render = (c, view) => { const a = c.dom.app(); a.innerHTML = ''; globalThis.location.hash = '#' + view; try { (c.dom.listeners.hashchange || []).forEach(f => f()); } catch (e) { return 'THROW ' + e.stack.split('\n').slice(0, 3).join(' | '); } return a.innerHTML; };
const click = (c, sel, ds) => { const h = (c.dom.app()._L.click || [])[0]; h({ target: { closest: s => (s.includes(sel) ? { dataset: ds, disabled: false } : null) }, preventDefault() { } }); };
const base = JSON.parse(fs.readFileSync(path.join(FIX, 'pets-full.json'), 'utf8'));
const withAct = (id, n, extra) => { const b = JSON.parse(JSON.stringify(base)); const wk = E.ubWeek(H.NOW), wd = E.ubWd(H.NOW); b.profs[id].act = { w: { [wk]: { n: [0, 0, 0, 0, 0, 0, 0].map((x, i) => (i === wd ? n : 0)), pl: [0, 0, 0, 0, 0, 0, 0], u: 0, ms: 0, c: 0 } }, o: 3 }; Object.assign(b.profs[id], extra || {}); return b; };
const room = c => c.dom.els['#app>first'].innerHTML;
const S = id => ({ role: 'student', id, t: H.NOW });
{ const c = boot(withAct('p1x', 7), S('p1x'), '#home'); const h = render(c, 'home'); ok(!/^THROW/.test(h) && h.includes('Өнөөдрийн зорилго') && h.includes('7 / 20') && !h.includes('Идэвхтэй долоо хоног') && !h.includes('data-block="active-weeks"') && !/\/ 3 өдөр|\/ 1 сэдэв|өдөр бодлоо/.test(h), 'grade 3 home: today 7 / 20 and NO active-week text at all (it lives only on the journey screen)');
  ok(!LOSS.test(h), 'grade 3 home has no streak / loss / monthly wording: ' + (LOSS.exec(h) || [''])[0]); ok(!h.includes('Миний тохиргоо'), 'grade 3 has no weekly-minutes setting'); }
{ const c = boot(withAct('p1x', 20), S('p1x'), '#home'); const h = render(c, 'home'); ok(h.includes('Өнөөдрийн даалгавар биеллээ') && h.includes('20 / 20'), 'at 20 / 20 the home card says «Өнөөдрийн даалгавар биеллээ»'); }
{ const c = boot(withAct('p2x', 29), S('p2x'), '#home'); ok(render(c, 'home').includes('29 / 30'), 'grade 5: line is 30'); }
{ const c = boot(withAct('p3x', 0, { wg: 90 }), S('p3x'), '#home'); const h = render(c, 'home'); ok(h.includes('Энэ долоо хоногийн минут') && h.includes('/ 90 мин') && h.includes('Миний тохиргоо') && !h.includes('Өнөөдрийн зорилго'), 'grade 7 home: weekly minutes vs own goal 90, settings card'); ok(!LOSS.test(h), 'grade 7 home: no loss wording');
  click(c, 'data-a', { a: 'wg', m: '120' }); ok(JSON.parse(c.store['mathchin.v1']).profs.p3x.wg === 120, 'the student changes the goal to 120, saved');
  click(c, 'data-a', { a: 'gon' }); ok(JSON.parse(c.store['mathchin.v1']).profs.p3x.gon === true, 'the student opts in to games, saved'); }
{ const c = boot(withAct('p3x', 0), S('p3x'), '#buddy'); render(c, 'buddy'); ok(room(c).includes('data-t="shop"') && !room(c).includes('data-t="game"'), 'grade 7 pet room: no games tab by default');
  const c2 = boot(withAct('p3x', 0, { gon: true }), S('p3x'), '#buddy'); render(c2, 'buddy'); ok(room(c2).includes('data-t="game"'), 'grade 7 pet room: games tab after opt-in');
  const c3 = boot(withAct('p3x', 0, { gon: true, goff: true }), S('p3x'), '#buddy'); render(c3, 'buddy'); ok(room(c3).includes('data-t="shop"') && !room(c3).includes('data-t="game"'), 'a parent switch hides the tab even after opt-in'); }
{ const c = boot(withAct('p1x', 0), { role: 'parent', id: 'p1x', t: H.NOW }, '#parent'); const h = render(c, 'parent'); ok(h.includes('data-a="gsw"') && h.includes('Тоглоомыг хаах') && h.includes('Өнөөдрийн зорилго'), 'parent view: today\'s line, active weeks and the games switch');
  click(c, 'data-a', { a: 'gsw' }); const p = JSON.parse(c.store['mathchin.v1']).profs.p1x; ok(p.goff === true, 'parent switch saved: games off'); ok(render(c, 'parent').includes('Тоглоомыг нээх'), 'the switch now offers to turn games back on');
  const t = boot(withAct('p1x', 0), { role: 'teacher', id: null, t: H.NOW, tid: 't1', name: 'Багш' }, '#teacher'); const th = render(t, 'teacher'); ok(!/^THROW/.test(th) && !LOSS.test(th) && th.includes('идэвхтэй'), 'teacher board shows today / weekly measure and active weeks, no monthly total'); }
// No streak or loss wording on any view, any role, any fixture profile
{ let n = 0, leaks = [];
  for (const f of fs.readdirSync(FIX).filter(x => x.endsWith('.json'))) { const blob = JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8'));
    for (const role of ['student', 'parent', 'teacher', 'admin']) for (const id of (role === 'student' || role === 'parent' ? Object.keys(blob.profs) : [null])) {
      const sess = { role, id, t: H.NOW }; if (role === 'teacher') Object.assign(sess, { tid: (((blob.auth || {}).teachers || [])[0] || {}).id, name: 'Багш' });
      let c; try { c = boot(blob, sess, '#home'); } catch (e) { continue; }
      for (const v of ['home', 'month', 'buddy', 'parent', 'teacher', 'admin', 'path', 'stars']) { const h = render(c, v); n++; if (/^THROW/.test(h)) { ok(false, `${f}/${role}/${v} ${h}`); continue; } const m = LOSS.exec(h.replace(/<svg[\s\S]*?<\/svg>/g, '')); if (m) leaks.push(`${f}/${role}/${v}: ${m[0]}`); } } }
  ok(leaks.length === 0, `no streak / loss / monthly-goal wording in ${n} renders ${leaks.slice(0, 3)}`); }
// The "Аялал" view shows both conditions of the current week
{ const b = withAct('p1x', 0); const wk = E.ubWeek(H.NOW), wd = E.ubWd(H.NOW); b.profs.p1x.act.w[wk].n[0] = 5; b.profs.p1x.act.w[wk].n[1] = 4; b.profs.p1x.act.w[wk].u = 0; b.profs.p1x.act.w[wk - 1] = { n: [3, 3, 3, 0, 0, 0, 0], pl: [0, 0, 0, 0, 0, 0, 0], u: 2, ms: 0, c: 1 };
  const c = boot(b, S('p1x'), '#month'); const h = render(c, 'month'); ok(h.includes('Энэ долоо хоногт 2 өдөр бодлоо, 0 сэдэв ахисан.') && h.includes('Идэвхтэй долоо хоногууд: 4') && !h.includes('/ 3') && !LOSS.test(h) && wd >= 0, 'Аялал view: 2 of 3 days, 0 of 1 skills, 4 active weeks, last active week listed'); }

/* 10. Game rounds in the pet room: pay, «Дахин», cap, exit */
function gameCtx(extra, grBlob) {
  const calls = []; const c = boot(grBlob || withAct('p1x', 0, extra), S('p1x'), '#buddy', null); render(c, 'buddy');
  const G = globalThis.MP.Games; G.run = (id, host, pet, end, opt) => { const rec = { id, pet, end, opt, stops: 0 }; rec.stop = () => { rec.stops++; }; calls.push(rec); return rec.stop; };
  const hub = c.dom.els['#app>first']; return { c, calls, hub, play: id => hub.onclick({ target: { closest: s => (s === '[data-r]' ? { dataset: { r: 'game', g: id }, disabled: false } : null) } }), pts: () => JSON.parse(c.store['mathchin.v1']).profs.p1x.pts }; }
{ const x = gameCtx({ pts: 400, pet: Object.assign({}, base.profs.p1x.pet, { best: { star: 12 } }) });
  x.play('star'); ok(x.calls.length === 1 && x.pts() === 320, 'grade 3: starting a game charges 80 (400 -> ' + x.pts() + ')'); const o = x.calls[0].opt;
  ok(typeof o.exit === 'function' && typeof o.again === 'function' && o.grade === 3 && o.best === 12, 'opt carries grade, numeric best, exit and again');
  o.again(); ok(x.calls.length === 2 && x.calls[0].stops === 1 && x.pts() === 240, '«Дахин» stops the first round once, charges 80 and starts a second');
  x.calls[1].opt.again(); ok(x.calls.length === 3 && x.calls[1].stops === 1 && x.pts() === 160, 'third round of the day paid');
  x.calls[2].opt.again(); ok(x.calls.length === 3 && x.calls[2].stops === 0 && x.pts() === 160, '«Дахин» at the cap starts nothing and costs nothing');
  ok(x.c.body.added.some(el => /3 тоглоом тоглолоо/.test(el.textContent)), 'the cap is explained kindly (toast)');
  x.calls[2].end(30); ok(JSON.parse(x.c.store['mathchin.v1']).profs.p1x.pet.best.star === 30, 'a finished round stores the new best once'); x.calls[2].end(10); // a second report is not expected from the shell; best never drops
  ok(JSON.parse(x.c.store['mathchin.v1']).profs.p1x.pet.best.star === 30, 'best never goes down');
  x.calls[2].opt.exit(); x.calls[2].opt.exit(); ok(x.calls[2].stops === 1, '«Гарах» stops the game exactly once'); }
{ const x = gameCtx({ pts: 100 }); x.play('star'); ok(x.calls.length === 1 && x.pts() === 20, 'with 100 points one game is paid'); x.calls[0].opt.again(); ok(x.calls.length === 1 && x.calls[0].stops === 0 && x.pts() === 20 && x.c.body.added.some(el => /Тоглоомд зориулсан оноо/.test(el.textContent)), '«Дахин» without enough points does not start and says so kindly'); }
{ const x = gameCtx({ pts: 400, goff: true }); x.play('star'); ok(x.calls.length === 0 && x.pts() === 400, 'games switched off: nothing starts, nothing is charged'); }
{ const x = gameCtx({ pts: 400 }); x.play('star'); x.calls[0].end(5); x.calls[0].end(5); ok(x.calls.length === 1, 'points / best are handled in the end callback, not by starting rounds'); }

/* 11. The «done for today» moment: appears on the 20th correct answer only, once, calm */
{ const dlgs = []; const c = boot(withAct('p1x', 18), S('p1x'), '#learn'); const body = c.body; body.appendChild = el => { dlgs.push(el.innerHTML || ''); };
  globalThis.setTimeout = f => { f(); return 0; }; render(c, 'learn'); const app = c.dom.app();
  const answerNow = () => { const q = globalThis.MP.dbg().mem.it.p; if (q.type === 'mc') { const i = q.opts.findIndex(o => o.ok); app.querySelectorAll = () => []; globalThis.MP.dbg().mem.sel = i; } else { const ans = globalThis.MP.ansText(q).replace(/<[^>]*>/g, '').replace(/[^\d,.\-/]/g, ''); app.querySelectorAll = () => [{ value: ans, setAttribute() { }, disabled: false, select() { }, focus() { } }]; }
    click(c, 'data-a', { a: 'submit' }); };
  const doneN = () => dlgs.filter(h => h.includes('Өнөөдрийн даалгавар биеллээ')).length, E2 = globalThis.MP.E, pr = () => JSON.parse(c.store['mathchin.v1']).profs.p1x;
  answerNow(); ok(E2.dayN(globalThis.MP.dbg().st.profs.p1x) === 19 && doneN() === 0, '19th correct answer: no dialog yet');
  click(c, 'data-a', { a: 'next' }); answerNow(); ok(E2.dayN(globalThis.MP.dbg().st.profs.p1x) === 20 && doneN() === 1, 'the 20th correct answer shows «Өнөөдрийн даалгавар биеллээ» once');
  ok(/Нүүр хуудас/.test(dlgs.find(h => h.includes('биеллээ'))) && /Үргэлжлүүлэх/.test(dlgs.find(h => h.includes('биеллээ'))) && !LOSS.test(dlgs.join(' ')), 'it offers rest or continue, nothing else');
  click(c, 'data-a', { a: 'next' }); answerNow(); ok(doneN() === 1 && E2.dayN(globalThis.MP.dbg().st.profs.p1x) === 21, 'the 21st answer does not repeat it'); void pr; }

/* 12. Active-week credit: once, monotonic, rate-limited; the plain celebration; plays survive export; calendar days; copy scan */
clock = H.installDeterminism(5, H.NOW); H.installStorage(); delete globalThis.MP; H.loadFiles(H.ENGINE); MP = globalThis.MP; E = MP.E; // fresh engine and clock after the UI sections
{ const pr = prof(5); const fired = []; const day = (d, clean) => { const a = solve(pr, at(d, 10), 3, clean); if (a.weekActive) fired.push(d); return a; };
  const first = (() => { const out = []; for (const d of [0, 1, 2]) { clock.t = at(d, 10); for (let i = 0; i < 3; i++) { E.start(pr, skOf(5)); const x = { p: E.item(pr), tries: 0, help: d === 2 ? 0 : 1, t0: clock.t - 90000 }; const a = E.answer(pr, x, R); if (a.weekActive) out.push(d + ':' + i); } } return out; })();
  ok(first.length === 1, 'E.answer reports weekActive exactly once, on the answer that makes the week active (' + first + ')'); const wkN = E.ubWeek(at(2, 10)); ok(pr.act.b === wkN && E.activeWeeks(pr) === 1 && E.weekAct(pr).credited, 'act.b holds the celebrated week');
  clock.t = at(2, 12); solve(pr, at(2, 12), 3, true); ok(fired.length === 0 && E.activeWeeks(pr) === 1, 'more answers the same week: no second celebration');
  // reload: the marker is stored, so a reloaded profile does not celebrate again
  H.installStorage(); const st = E.fresh(); st.profs[pr.id] = pr; st.cur = pr.id; E.save(st); const back = E.load(), pb = back.profs[pr.id]; clock.t = at(3, 10); let again = false; for (let i = 0; i < 4; i++) { E.start(pb, skOf(5)); if (E.answer(pb, { p: E.item(pb), tries: 0, help: 0, t0: clock.t - 90000 }, R).weekActive) again = true; }
  ok(!again && pb.act.b === wkN && E.activeWeeks(pb) === 1, 'after a reload the same week is not celebrated or counted again');
  // clock moved back then forward again
  solve(pb, at(-14, 10), 12, true); ok(E.activeWeeks(pb) === 1 && pb.act.b === wkN, 'practice in earlier weeks (clock moved back) is never credited'); solve(pb, at(4, 10), 12, true); ok(E.activeWeeks(pb) === 1, 'moving the clock forward again to the same week adds nothing'); }
{ // 90 answers across 10 fake weeks, fast (9 s each): no week reaches the minimum active time
  const pr = prof(5); let n = 0; for (let w = 0; w < 10; w++) for (const d of [0, 1, 2]) { solve(pr, at(7 * w + d, 10), 3, d === 2, 9000); n += 3; } clock.t = at(70, 10);
  ok(n === 90 && E.activeWeeks(pr) <= 1, '90 fast answers across 10 fake weeks credit at most 1 active week (' + E.activeWeeks(pr) + ')'); }
{ // the 2-day rule: a second credit needs awGap on the monotonic answer clock
  const pr = prof(5); [0, 1, 2].forEach(d => solve(pr, at(d, 10), 3, d === 2)); ok(E.activeWeeks(pr) === 1, 'first week credited'); const l0 = pr.act.l;
  [7, 8, 9].forEach(d => solve(pr, at(d, 10), 3, d === 9)); ok(E.activeWeeks(pr) === 2 && pr.act.l - l0 >= E.RULES.awGap, 'a real next week, 5+ days later, is credited');
  pr.act.l = at(14, 9); [14, 15].forEach(d => solve(pr, at(d, 10), 3, d === 15)); solve(pr, at(16, 8), 3, true); ok(E.activeWeeks(pr) === 2, 'a credit less than 2 days after the previous one waits'); solve(pr, at(16, 12), 3, true); solve(pr, at(18, 10), 1, false); ok(E.activeWeeks(pr) === 3, 'it is credited once the gap has passed (the week still counts)');
  const far = prof(5); [0, 1, 2].forEach(d => solve(far, at(70 + d, 10), 3, d === 2)); solve(far, at(0, 10), 12, true); [7, 8, 9].forEach(d => solve(far, at(d, 10), 3, true)); ok(E.activeWeeks(far) === 1, 'one fake far-future week, then the real clock again: real weeks below act.b are not credited'); }
// export keeps today's plays
{ const pr = prof(4); pr.pts = 500; clock.t = at(1, 10); E.gamePay(pr, 'star'); E.gamePay(pr, 'mem'); const st = E.fresh(); st.profs[pr.id] = pr; const ex = JSON.parse(JSON.stringify(E.exportData(st))); const exp = ex.profs[pr.id];
  ok(exp && exp.act && exp.act.w[E.ubWeek(clock.t)].pl[E.ubWd(clock.t)] === 2 && !JSON.stringify(ex).includes('"g":['), 'export / backup keep the daily play count (field pl, not g)');
  const imp = E.normProf(JSON.parse(JSON.stringify(exp)), pr.id, { n: 0 }); E.normProf(imp, 'x', { n: 0 }); ok(E.gamesToday(imp) === 2, 'after import the play count is still 2'); E.gamePay(imp, 'simon'); ok(E.gameCheck(imp, 'jump').why === 'cap', 'the cap still holds after an import'); }
// the Аялал calendar uses Ulaanbaatar days, even on a device in another timezone
{ const old = process.env.TZ; process.env.TZ = 'Pacific/Honolulu'; try { const c = boot(withAct('p1x', 0), S('p1x'), '#month'); const h = render(c, 'month');
    ok(new Date(H.NOW).getDate() === 13 && /today" title="14:/.test(h), 'on a Honolulu device (Sunday 13th locally) the calendar marks Monday 14th, Ulaanbaatar time'); } finally { process.env.TZ = old; } }
// both calm moments in one dialog, with the marker already stored
{ const t = at(3, 10), b = withAct('p1x', 0), wk = E.ubWeek(t); b.profs.p1x.act = { w: { [wk]: { n: [3, 3, 3, 19, 0, 0, 0], pl: [0, 0, 0, 0, 0, 0, 0], u: 1, ms: 20 * MIN, c: 0, s: 'g3_add' } }, o: 0 };
  const dlgs = []; const c = boot(b, S('p1x'), '#learn', null, t); c.body.appendChild = el => { dlgs.push(el.innerHTML || ''); }; globalThis.setTimeout = f => { f(); return 0; }; render(c, 'learn'); const app = c.dom.app();
  const q = globalThis.MP.dbg().mem.it.p; if (q.type === 'mc') globalThis.MP.dbg().mem.sel = q.opts.findIndex(o => o.ok); else { const ans = globalThis.MP.ansText(q).replace(/<[^>]*>/g, '').replace(/[^\d,.\-/]/g, ''); app.querySelectorAll = () => [{ value: ans, setAttribute() { }, disabled: false, select() { }, focus() { } }]; }
  click(c, 'data-a', { a: 'submit' }); const one = dlgs.filter(h => h.includes('биеллээ'));
  ok(one.length === 1 && one[0].includes('Идэвхтэй долоо хоног боллоо') && dlgs.length === 1 && !/★|\+100|бонус/.test(one[0]) && JSON.parse(c.store['mathchin.v1']).profs.p1x.act.b === wk, 'line reached and week active at once: ONE dialog with both messages, no reward, marker stored'); }
// copy: no monthly goal, no streak or loss wording in the docs and the page shell
{ const RE = /2400|2[\s ,]400|сарын зорилго|сарын аялал|Сарын аялал|сард \d+ бодлого|streak|тасал|гинжийг бүү/i; const bad2 = ['index.html', 'arga-zui.html', 'README.md'].map(f => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]).filter(([, t]) => RE.test(t)).map(([f, t]) => f + ': ' + RE.exec(t)[0]);
  ok(bad2.length === 0, 'index.html, arga-zui.html and README.md carry no monthly goal / streak wording ' + bad2); }

console.log(`goals: ${total} assertions, ${bad} failed`);
process.exit(bad ? 1 : 0);
