// Step 15 hunger and feeding: 0-3 meter that falls only on opened days, borts earned by 10-problem sessions (cap 5), one-tap
// feeding, warm asleep greeting after a long absence, one ask per day at session start (grades 3-6 only), grade bands, the
// parent/teacher switch, hostile stored values, clock changes, byte-identical fixtures, rollback, forbidden wording.
// Run: node test/hunger.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path'), vm = require('vm'), { spawnSync } = require('child_process');
const H = require('./harness.js');
const ROOT = path.join(__dirname, '..'), FIX = path.join(__dirname, 'fixtures');
let bad = 0, total = 0; const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
let clock = H.installDeterminism(9, H.NOW); H.installStorage(); H.loadFiles(H.ENGINE.concat(['pet']));
const MP = globalThis.MP, E = MP.E, Pet = MP.Pet, HS = Pet.HS, DAY = 864e5, MIN = 6e4;
const T0 = H.NOW, D0 = Pet.hDay(T0), at = d => T0 + d * DAY;
const mk = extra => Object.assign(Pet.newPet('hurga', 'Тест'), { xp: 40, food: 3, joy: 70, jt: T0 }, extra);
const cx = (gr, hide, now) => ({ gr, hide, now: now == null ? T0 : now });
const snap = p => JSON.stringify({ xp: p.xp, food: p.food, acc: p.acc, wear: p.wear, col: p.col, bg: p.bg, joy: p.joy, jt: p.jt, car: p.car, fly: p.fly, kind: p.kind, name: p.name, fed: p.fed });

/* 1. Meter: falls once on the first open of a day; away days cost nothing; floor 0 */
{ const p = mk(); ok(Pet.hg(p) === 3 && Pet.bf(p) === 0, 'a pet without hunger fields is full and holds no борц');
  ok(Pet.hTouch(p, cx(4, false, at(0))) && p.hd === D0 && Pet.hg(p) === 3, 'the first touch only stamps the day (no decay)');
  ok(!Pet.hTouch(p, cx(4, false, at(0) + 5 * 36e5)) && Pet.hg(p) === 3, 'a second open on the same day changes nothing');
  Pet.hTouch(p, cx(4, false, at(1))); ok(Pet.hg(p) === 2, 'the next day lowers the meter by one');
  Pet.hTouch(p, cx(4, false, at(1) + 3600e3)); ok(Pet.hg(p) === 2, 'opening again the same day does not');
  Pet.hTouch(p, cx(4, false, at(2))); Pet.hTouch(p, cx(4, false, at(3))); Pet.hTouch(p, cx(4, false, at(4))); Pet.hTouch(p, cx(4, false, at(5)));
  ok(Pet.hg(p) === 0, 'the meter never goes below 0'); }
{ const p = mk({ hg: 3, hd: D0 }); Pet.hTouch(p, cx(4, false, at(14))); ok(Pet.hg(p) === 2 && p.hd === D0 + 14, 'fourteen days away cost exactly one dot, on return'); }
{ const p = mk({ hg: 1, hd: D0 }); Pet.hTouch(p, cx(4, false, at(40))); ok(Pet.hg(p) === 0, 'forty days away: one dot at most'); }
{ // midnight Ulaanbaatar is the day edge
  const a = Date.UTC(2026, 8, 14, 15, 59, 59), b = Date.UTC(2026, 8, 14, 16, 0, 0); ok(Pet.hDay(b) === Pet.hDay(a) + 1, 'the hunger day turns at 00:00 Ulaanbaatar (16:00 UTC)'); }

/* 2. Borts: earned by the 10th problem of a session, cap 5, once per session */
{ const ss = {}, p = mk(), got = []; for (let i = 1; i <= 12; i++) { const hit = Pet.sessSolve(ss, T0 + i * MIN, 'a'); got.push(hit); if (hit) Pet.hEarn(p, cx(4)); }
  ok(got.slice(0, 9).every(x => !x) && got[9] === true && got.slice(10).every(x => !x) && Pet.bf(p) === 1, '9 problems earn nothing, the 10th earns one, the 11th and 12th nothing more');
  const ss2 = {}; let n = 0; for (let i = 1; i <= 9; i++) if (Pet.sessSolve(ss2, T0 + i * MIN, 'a')) n++; ok(n === 0, 'a session of 9 earns nothing');
  const t1 = T0 + 12 * MIN + 31 * MIN; let g2 = 0; for (let i = 0; i < 10; i++) if (Pet.sessSolve(ss, t1 + i * MIN, 'a')) g2++; ok(g2 === 1, 'after a 31-minute break a new session can earn again');
  const ss3 = {}; let g3 = 0; for (let i = 0; i < 9; i++) Pet.sessSolve(ss3, T0 + i * MIN, 'a'); if (Pet.sessSolve(ss3, T0 + 10 * MIN, 'b')) g3++; ok(g3 === 0, 'another child on the same device starts a new session'); }
{ const p = mk({ bf: 4 }); ok(Pet.hEarn(p, cx(4)) && Pet.bf(p) === 5 && !Pet.hEarn(p, cx(4)) && Pet.bf(p) === 5, 'a child holds at most 5 борц'); }
{ const p = mk(); ok(!Pet.hEarn(p, cx(11)) && !('bf' in p), 'grades 10-12 earn no борц'); ok(!Pet.hEarn(p, cx(4, true)) && !('bf' in p), 'hidden hunger earns no борц'); }
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8'), gamesSrc = fs.readFileSync(path.join(H.JS, 'games.js'), 'utf8');
ok(!/hEarn|\.bf\b|sessSolve|\.hg\b/.test(gamesSrc), 'games never touch hunger or борц');
ok((appSrc.match(/earnBorts\(p\)/g) || []).length === 2, 'borts are earned in exactly one place (the answer handler; the other match is the definition)');

/* 3. Feeding: costs one борц, raises the meter, never touches growth, joy, items, points */
{ const p = mk({ hg: 0, bf: 2 }), before = snap(p); ok(Pet.hFeed(p, cx(4)) && Pet.hg(p) === 1 && Pet.bf(p) === 1, 'feeding costs one борц and raises the meter by one');
  ok(snap(p) === before, 'hunger feeding alone changes no xp, charge, joy or item');
  Pet.hFeed(p, cx(4)); ok(Pet.hg(p) === 2 && Pet.bf(p) === 0 && !Pet.hFeed(p, cx(4)), 'without борц nothing happens');
  const q = mk({ hg: 3, bf: 2 }); ok(!Pet.hFeed(q, cx(4)) && Pet.bf(q) === 2, 'a full pet does not spend a борц'); }

/* 4. Long absence: asleep, one free борц on waking, once, no repeat from clock tricks */
{ const p = mk({ hg: 3, hd: D0 }); Pet.hTouch(p, cx(4, false, at(7))); ok(p.hs === true && Pet.hLook(p, cx(4)) === 'sleep', '7 days away: found asleep');
  ok(Pet.bf(p) === 0, 'the free борц comes on the tap, not before'); ok(Pet.hWake(p) && Pet.bf(p) === 1 && p.hs === false, 'waking gives exactly one free борц'); ok(!Pet.hWake(p) && Pet.bf(p) === 1, 'a second tap gives nothing');
  const q = mk({ hg: 3, hd: D0 }); Pet.hTouch(q, cx(4, false, at(6))); ok(q.hs !== true, '6 days away is not a long absence');
  Pet.hTouch(p, cx(4, false, at(9))); Pet.hTouch(p, cx(4, false, at(15))); ok(p.hs === false, 'a gap soon after a welcome does not put the pet to sleep again');
  Pet.hTouch(p, cx(4, false, at(30))); ok(p.hs === true, 'a later long absence is welcomed again'); }
{ // clock set forward then back: no extra drain, no minted food
  const p = mk({ hg: 3, hd: D0, bf: 0 }); Pet.hTouch(p, cx(4, false, at(20))); Pet.hWake(p); const g = Pet.hg(p), b = Pet.bf(p);
  Pet.hTouch(p, cx(4, false, at(0))); Pet.hTouch(p, cx(4, false, at(1))); Pet.hTouch(p, cx(4, false, at(-30)));
  ok(Pet.hg(p) === g && Pet.bf(p) === b && p.hs === false, 'a clock set back changes nothing (no drain, no free food)');
  Pet.hTouch(p, cx(4, false, at(21))); ok(Pet.hg(p) === g - 1, 'the next real day costs one dot');
  const f = mk({ hg: 3, hd: D0 }); for (let k = 1; k <= 5; k++) Pet.hTouch(f, cx(4, false, at(100 * k))); ok(Pet.hg(f) >= 0 && f.bf === undefined, 'repeated big forward jumps mint no food by themselves'); }

/* 5. Never harms: property test over random days, opens, earns, feeds, wakes */
{ let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296; let violations = 0, steps = 0;
  for (let run = 0; run < 200; run++) { const gr = 3 + Math.floor(rnd() * 10), hide = rnd() < .2, p = mk({ xp: Math.floor(rnd() * 900), food: Math.floor(rnd() * 20), acc: ['hat'], wear: ['scarf'], joy: 20 + Math.floor(rnd() * 80) }), ss = {}; let t = T0;
    const s0 = snap(p), st0 = Pet.stage(p.xp), pts = 123;
    for (let k = 0; k < 60; k++) { steps++; const r = rnd(); t += Math.floor((rnd() < .2 ? -3 : rnd() < .2 ? 20 : 1) * rnd() * DAY * 2); const c = cx(gr, hide, t), g0 = Pet.hg(p), b0 = Pet.bf(p);
      if (r < .35) { Pet.hTouch(p, c); if (Pet.hg(p) < g0 - 1) violations++; } else if (r < .55) { if (Pet.sessSolve(ss, t, 'p')) Pet.hEarn(p, c); } else if (r < .8) Pet.hFeed(p, c); else if (r < .9) Pet.hWake(p); else Pet.hAsked(p, c);
      if (Pet.hg(p) < 0 || Pet.hg(p) > 3 || Pet.bf(p) < 0 || Pet.bf(p) > 5 || !Number.isInteger(Pet.hg(p))) violations++; }
    if (snap(p) !== s0 || Pet.stage(p.xp) !== st0) violations++; }
  ok(violations === 0, 'property: no hunger path changes xp, stage, charges, joy, items or points, drains more than 1 per touch, or leaves 0..3 / 0..5 (' + steps + ' steps, ' + violations + ' violations)'); }

/* 6. Ask rules (pure) */
{ const p = mk({ hg: 1, hd: D0 }); ok(Pet.hAskDue(p, cx(4)), 'meter 1, grade 4, not asked today: due'); Pet.hAsked(p, cx(4)); ok(!Pet.hAskDue(p, cx(4)) && Pet.hAskDue(p, cx(4, false, at(1))), 'once per day, due again tomorrow');
  ok(!Pet.hAskDue(mk({ hg: 2 }), cx(4)), 'meter 2: no ask'); ok(Pet.hAskDue(mk({ hg: 0 }), cx(6)), 'meter 0, grade 6: ask');
  for (const gr of [7, 8, 9, 10, 11, 12]) ok(!Pet.hAskDue(mk({ hg: 0 }), cx(gr)), `grade ${gr}: the pet never asks`);
  ok(!Pet.hAskDue(mk({ hg: 0 }), cx(4, true)), 'hidden: no ask'); ok(!Pet.hAskDue(mk({ hg: 0, hs: true }), cx(4)), 'asleep: no ask');
  for (const gr of [3, 4, 5, 6, 7, 8, 9]) ok(Pet.hOn(gr, false), `grade ${gr}: hunger on`); for (const gr of [10, 11, 12]) ok(!Pet.hOn(gr, false) && Pet.hLook(mk({ hg: 0 }), cx(gr)) === null && !Pet.hTouch(mk(), cx(gr)), `grade ${gr}: hunger off entirely`);
  ok(Pet.hLook(mk({ hg: 0 }), cx(8)) === 'hungry' && Pet.hLook(mk({ hg: 1 }), cx(8)) === null, 'meter 0 looks hungry (grades 7-9 too), meter 1 does not'); ok(Pet.hLook(mk({ hg: 0 }), cx(4, true)) === null, 'hidden: always neutral'); }

/* 7. Hostile stored values */
{ const hv = [NaN, Infinity, -Infinity, -5, 1e300, 2.7, '2', 'abc', '', null, {}, [], true]; let okAll = true;
  for (const k of ['hg', 'bf']) for (const v of hv) { const p = mk(); p[k] = v; Pet.fix(p); const g = Pet.hg(p), b = Pet.bf(p); if (!(g >= 0 && g <= 3 && b >= 0 && b <= 5) || (p[k] !== undefined && !(Number.isInteger(p[k]) && p[k] >= 0))) { okAll = false; console.log('bad', k, v, p[k]); } }
  ok(okAll, 'hg / bf: NaN, negatives, 1e300, strings, objects all end as integers in range');
  let dayOk = true; for (const k of ['hd', 'ha', 'hw']) for (const v of hv.concat([-1, 1e9, D0 + 400, '20000'])) { const p = mk(); p[k] = v; Pet.fix(p); if (p[k] !== undefined && !(Number.isInteger(p[k]) && p[k] >= 0 && p[k] <= Pet.H.MAXDAY)) { dayOk = false; console.log('bad', k, v, p[k]); } }
  ok(dayOk, 'hd / ha / hw: hostile values are dropped or made into valid day numbers');
  for (const v of ['false', 'yes', 1, 'true', null, {}]) { const p = mk({ hs: v }); Pet.fix(p); ok(p.hs === false, 'hs ' + JSON.stringify(v) + ' becomes false: only a real true counts'); } { const p = mk({ hs: true }); Pet.fix(p); ok(p.hs === true, 'a real hs true survives'); } const q = mk({ hd: 1e300, hg: 0 }); Pet.fix(q); ok(!('hd' in q) && Pet.hTouch(q, cx(4)) && Pet.hg(q) === 0, 'a hostile hd is dropped and the pet just restarts its day count (no decay, no sleep)');
  const f = mk({ hd: D0 + 400, hg: 3 }); Pet.hTouch(f, cx(4)); ok(Pet.hg(f) === 3, 'a stored day far in the future never drains');
  const st = E.fresh(), pr = E.newProf('Т', 5, []); pr.pet = mk({ hg: '1', bf: 99 }); pr.hoff = 'yes'; st.profs[pr.id] = pr; st.cur = pr.id; H.installStorage(); E.save(st); const back = E.load().profs[pr.id];
  ok(back.hoff === true && back.pet.hg === 1 && back.pet.bf === 5, 'E.normProf: hoff boolean, hunger numbers clamped, after a real save/load'); }

/* 8. Fixtures: loading and saving add no hunger field, and round-trip is a fixed point */
for (const f of fs.readdirSync(FIX).filter(x => x.endsWith('.json') && x !== 'hostile.json')) { const raw = fs.readFileSync(path.join(FIX, f), 'utf8'), b = JSON.parse(raw);
  H.installStorage(); globalThis.localStorage._s['mathchin.v1'] = raw; const st = E.load(); E.save(st); const once = globalThis.localStorage._s['mathchin.v1']; const st2 = E.load(); E.save(st2);
  ok(globalThis.localStorage._s['mathchin.v1'] === once, f + ': save -> load -> save is a fixed point');
  ok(Object.values(JSON.parse(once).profs).every(p => !('hoff' in p) && (!p.pet || !['hg', 'bf', 'hd', 'ha', 'hw', 'hs'].some(k => k in p.pet))), f + ': load and save add no hunger field (existing pets are simply full)');
  ok(Object.values(b.profs).every(p => !('hoff' in p)), f + ': fixture has no hunger fields to begin with'); }

/* 9. Forbidden wording and the food word */
{ const strs = []; const walk = o => { for (const v of Object.values(o)) typeof v === 'string' ? strs.push(v) : typeof v === 'function' ? strs.push(v(2)) : walk(v); }; walk(HS);
  const BAD = /үхэ|орхи|гомд|уйл|алда/i; ok(strs.length >= 15 && strs.every(s => !BAD.test(s)), 'no guilt or loss wording in any hunger string (' + strs.length + ' strings)');
  ok(HS.ask === 'Гэдэс маань өлслөө. Нэг борц өгөх үү?' && HS.none === '10 бодлого бодвол нэг борц олно.' && HS.wake === 'Би чамайг санасан!' && HS.yes === 'Өгье' && HS.no === 'Дараа', 'the approved sentences are exact');
  ok(!/<[a-z]/i.test(strs.join('')), 'hunger strings carry no markup'); }

/* 10. The app: pet room, home row, ask dialog, switch, every grade band */
const appCode = appSrc;
function boot(id, edit, view, now) {
  const clk = H.installDeterminism(7, now == null ? T0 : now); const store = H.installStorage(); const dom = H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL);
  const blob = JSON.parse(fs.readFileSync(path.join(FIX, 'pets-full.json'), 'utf8')); blob.sess = { role: 'student', id, t: T0 }; if (edit) edit(blob.profs[id]);
  store['mathchin.v1'] = H.signIn(JSON.stringify(blob)); globalThis.location.hash = view ? '#' + view : '';
  const dlgs = []; globalThis.document.body.appendChild = d => { dlgs.push(d); }; const mkEl = globalThis.document.createElement; globalThis.document.createElement = t => { const e = mkEl(t); return e; };
  vm.runInThisContext(appCode, { filename: 'app.js' }); return { dom, store, clk, dlgs, E: globalThis.MP.E, saved: () => JSON.parse(store['mathchin.v1']).profs[id] };
}
function go(c, view) { const app = c.dom.app(); app.innerHTML = ''; globalThis.location.hash = '#' + view; (c.dom.listeners.hashchange || []).forEach(f => f()); return view === 'buddy' ? app.firstChild.innerHTML : app.innerHTML; } // the pet room draws into app.firstChild
const roomEl = c => c.dom.app().firstChild;
const ASK = 'Гэдэс маань өлслөө. Нэг борц өгөх үү?';
const askHtml = c => (c.dlgs.map(d => d.innerHTML).find(h => h.includes(ASK))) || '';
for (const [id, gr] of [['p1x', 3], ['p2x', 5]]) { // grades 3 and 5 are in the asking band; pets-full pets all start without hunger fields
  const c = boot(id, p => { p.pet.hg = 1; p.pet.hd = D0; p.pet.bf = 0; }, null); ok(!askHtml(c), `grade ${gr}: no ask on the home screen`);
  const home = go(c, 'home'); ok(/class="hg"[^>]*aria-label="Гэдэс: 1 \/ 3"/.test(home), `grade ${gr}: the home pet row shows the meter with a text alternative`);
  const learn = go(c, 'learn'); ok(askHtml(c).length > 0, `grade ${gr}: the ask appears at the start of practice`);
  const h = askHtml(c); ok((h.match(/class="btn"/g) || []).length === 2 && h.includes('>Өгье<') && h.includes('>Дараа<'), `grade ${gr}: two equal buttons`);
  ok(!/class="hg"/.test(learn) && !/Гэдэс:/.test(learn), `grade ${gr}: no meter in the practice header`);
  ok(c.saved().pet.ha === D0, `grade ${gr}: asking is remembered for the day`);
  const n = c.dlgs.length; go(c, 'home'); go(c, 'learn'); ok(c.dlgs.filter(d => d.innerHTML.includes(ASK)).length === 1, `grade ${gr}: only once per day (${c.dlgs.length - n} extra dialogs)`);
  // «Өгье» with no борц explains how to earn one and keeps meter and borts
  const d = c.dlgs.find(x => x.innerHTML.includes(ASK)); ok(!!d, 'dialog element found');
}
{ const c = boot('p2x', p => { p.pet.hg = 1; p.pet.hd = D0; p.pet.bf = 2; }, 'learn'); const d = c.dlgs.find(x => x.innerHTML.includes(ASK)); ok(!!d, 'ask shown for a pet with борц');
  d._L.click[0]({ target: { closest: () => ({ dataset: { d: 'yes' } }) } }); const s = c.saved().pet; ok(s.bf === 1 && s.hg === 2, '«Өгье» with a борц: feeds (one борц, one dot)'); }
{ const c = boot('p2x', p => { p.pet.hg = 0; p.pet.hd = D0; p.pet.bf = 0; }, 'learn'); const d = c.dlgs.find(x => x.innerHTML.includes(ASK)); const dq = d.querySelector('#hq'), b1 = { dataset: { d: 'yes' }, focus() { }, textContent: '' }; d.querySelectorAll = () => [b1, { remove() { } }]; // the stub DOM has no real buttons
  d._L.click[0]({ target: { closest: () => ({ dataset: { d: 'yes' } }) } }); ok(dq.textContent === HS.none && b1.textContent === HS.ok, '«Өгье» without борц says practice earns food and leaves one «За» button'); const s = c.saved().pet; ok(s.bf === undefined || s.bf === 0, 'and spends nothing'); ok(Pet.hg(s) === 0, 'meter unchanged'); }
{ const c = boot('p2x', p => { p.pet.hg = 1; p.pet.hd = D0; p.pet.bf = 2; }, 'learn'); const d = c.dlgs.find(x => x.innerHTML.includes(ASK)); d._L.click[0]({ target: { closest: () => ({ dataset: { d: 'no' } }) } }); const s = c.saved().pet; ok(s.bf === 2 && s.hg === 1, '«Дараа» dismisses and changes nothing'); }
// decay on the first open of the next day, through the router
{ const c = boot('p2x', p => { p.pet.hg = 3; p.pet.hd = D0 - 1; }, 'home'); ok(c.saved().pet.hg === 2 && c.saved().pet.hd === D0, 'opening the app on a new day lowers the meter once'); go(c, 'buddy'); go(c, 'home'); ok(c.saved().pet.hg === 2, 'more views the same day change nothing'); }
// grades 7-9: meter and hungry look but never an ask; 10-12: nothing
for (const [id, gr] of [['p3x', 7], ['p4x', 9]]) { const c = boot(id, p => { p.pet.hg = 0; p.pet.hd = D0; }, 'learn'); ok(!askHtml(c), `grade ${gr}: never asked`); const room = go(c, 'buddy'); ok(/class="hg"/.test(room) && /Гэдэс маань өлсөж байна/.test(room), `grade ${gr}: the room shows the meter and the pet says it is hungry`); }
for (const [id, gr] of [['p5x', 11], ['p6x', 12]]) { const c = boot(id, p => { p.pet.hg = 0; p.pet.hd = D0 - 30; }, 'learn'); ok(!askHtml(c), `grade ${gr}: never asked`); const room = go(c, 'buddy'), home = go(c, 'home');
  ok(!/class="hg"/.test(room + home) && !/өлсөж байна|санасан|Сэрээх/.test(room + home), `grade ${gr}: no meter, no hungry text, no asleep greeting`); ok(c.saved().pet.hd === D0 - 30 && c.saved().pet.hg === 0, `grade ${gr}: nothing is stored or decayed`); }
// hidden by a parent or teacher
{ const c = boot('p2x', p => { p.hoff = true; p.pet.hg = 0; p.pet.hd = D0 - 5; }, 'learn'); ok(!askHtml(c), 'hidden: never asked'); const room = go(c, 'buddy'); ok(!/class="hg"/.test(room + go(c, 'home')), 'hidden: no meter'); ok(c.saved().pet.hg === 0 && c.saved().pet.hd === D0 - 5, 'hidden: no decay'); }
// parent and teacher switch
for (const role of ['parent', 'teacher']) { const b = JSON.parse(fs.readFileSync(path.join(FIX, 'pets-full.json'), 'utf8')); b.sess = role === 'parent' ? { role: 'parent', id: 'p2x', t: T0 } : { role: 'teacher', tid: 'tfix1', name: 'Багш', t: T0 };
  H.installDeterminism(7, T0); const store = H.installStorage(); const dom = H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL); store['mathchin.v1'] = H.signIn(JSON.stringify(b)); globalThis.location.hash = '#parent'; vm.runInThisContext(appCode, { filename: 'app.js' });
  const html = go({ dom }, 'parent'); if (role === 'parent') { const i = html.indexOf('data-a="hsw"'); ok(i > 0 && html.includes('Гэдсийн хэмжүүр'), 'parent view has the hunger switch'); ok(i > 0 && !/орхи|гомд|уйл|алда|үхэ/.test(html.slice(i - 500, i + 200)), 'parent switch copy has no loss wording'); ok(/aria-pressed="false"/.test(html.slice(i, i + 60)), 'the switch starts on (not pressed = shown)'); } }
// the pet room: asleep greeting, feeding with growth intact
{ const c = boot('p2x', p => { p.pet.hg = 3; p.pet.hd = D0 - 10; p.pet.bf = 0; }, 'buddy'); const s = c.saved().pet; ok(s.hs === true && s.hg === 2, 'back after 10 days: asleep, one dot lost');
  const room = roomEl(c).innerHTML; ok(/data-r="wake"/.test(room) && /Зззз/.test(room), 'the room shows the pet asleep with a wake button');
  const app = roomEl(c); app.onclick({ target: { closest: () => ({ dataset: { r: 'wake' }, disabled: false }) } }); const w = c.saved().pet; ok(w.hs === false && w.bf === 1, 'tapping wakes the pet and gives one free борц'); ok(/Би чамайг санасан!/.test(app.innerHTML), 'the pet says it missed the child');
  app.onclick({ target: { closest: () => ({ dataset: { r: 'wake' }, disabled: false }) } }); ok(c.saved().pet.bf === 1, 'a second tap gives nothing'); }
const click = (c, r) => roomEl(c).onclick({ target: { closest: () => ({ dataset: { r }, disabled: false }) } });
const room = c => roomEl(c).innerHTML, btnTag = (h, r) => (new RegExp('<button[^>]*data-r="' + r + '"[^>]*>').exec(h) || [''])[0];
{ const c = boot('p2x', p => { p.pet.hg = 0; p.pet.hd = D0; p.pet.bf = 2; p.pet.food = 7; p.pet.xp = 10; }, 'buddy'); const before = c.saved().pet, j0 = Pet.joy(before), pts0 = c.saved().pts, h0 = room(c);
  ok(!/disabled/.test(btnTag(h0, 'bort')) && />Борц өгөх · 2</.test(h0), 'meter 0 with 2 борц: «Борц өгөх · 2» is enabled'); ok(/data-r="feed"/.test(h0) && />\s*<svg|Хоолло[хр]/.test(h0), 'the old feed button is still there');
  click(c, 'feed'); const a = c.saved().pet; ok(a.food === 0 && a.xp === 17 && Pet.hg(a) === 0 && Pet.bf(a) === 2, 'the feed button turns charges into growth and does not touch the belly or борц'); ok(c.saved().pts === pts0, 'feeding costs and earns no points'); ok(Pet.joy(a) >= j0 && a.acc.length === before.acc.length, 'joy and items are not reduced'); }
{ const c = boot('p2x', p => { p.pet.hg = 0; p.pet.hd = D0; p.pet.bf = 2; p.pet.food = 7; p.pet.xp = 10; p.pet.joy = 50; p.pet.jt = T0; }, 'buddy'), pts0 = c.saved().pts; click(c, 'bort'); const a = c.saved().pet;
  ok(a.bf === 1 && a.hg === 1, '«Борц өгөх»: one борц less, one dot more'); ok(a.food === 7 && a.xp === 10 && a.acc.length === c.saved().pet.acc.length && c.saved().pts === pts0, '«Борц өгөх» changes no charge, growth, item or point'); ok(Pet.joy(a) >= 50, 'joy is not reduced');
  ok(/Баярлалаа! Гэдэс маань жаахан дүүрлээ/.test(room(c)), 'the pet says thank you'); }
{ const c = boot('p2x', p => { p.pet.hg = 3; p.pet.hd = D0; p.pet.bf = 2; }, 'buddy'), h = room(c); ok(/disabled/.test(btnTag(h, 'bort')) && />Гэдэс дүүрэн</.test(h) && !/10 бодлого бодвол/.test(h), 'meter 3: «Гэдэс дүүрэн», disabled, no hint'); click(c, 'bort'); ok(c.saved().pet.bf === 2 && Pet.hg(c.saved().pet) === 3, 'a борц is never spent at meter 3'); }
{ const c = boot('p2x', p => { p.pet.hg = 1; p.pet.hd = D0; p.pet.bf = 0; p.pet.food = 4; p.pet.xp = 10; }, 'buddy'), h = room(c); ok(/disabled/.test(btnTag(h, 'bort')) && />Борц өгөх · 0</.test(h) && /10 бодлого бодвол нэг борц олно\./.test(h), 'no борц: the button is disabled and the hint says how to earn one'); ok(!/disabled/.test(btnTag(h, 'feed')), 'the feed button stays enabled with charges');
  click(c, 'feed'); const a = c.saved().pet; ok(Pet.hg(a) === 1 && Pet.bf(a) === 0 && a.xp === 14, 'charges but no борц: the belly does not change, growth does'); click(c, 'bort'); ok(Pet.hg(c.saved().pet) === 1, 'tapping the disabled belly button does nothing'); }
{ const c = boot('p2x', p => { p.pet.hg = 3; p.pet.hd = D0; p.pet.bf = 2; p.pet.food = 0; }, 'buddy'); ok(/disabled/.test(btnTag(room(c), 'feed')), 'no charges: the feed button is disabled'); }
{ const c = boot('p2x', p => { p.pet.hg = 1; p.pet.hd = D0; p.pet.bf = 1; }, 'home'); const h = go(c, 'home'); ok(/class="hg"/.test(h) && !/data-r="bort"|Борц өгөх/.test(h), 'the home row shows only the dots, no button'); }
for (const [id, gr] of [['p5x', 11]]) { const c = boot(id, p => { p.pet.bf = 2; }, 'buddy'); ok(!/data-r="bort"/.test(room(c)), `grade ${gr}: no belly button`); }

/* 12. Review follow-ups */
{ const tick = (hr, f) => { const night = new Date(Date.UTC(2026, 8, 14, hr, 0, 0)).getTime(); return f(night); };
  ok(tick(15, n => !Pet.hAskDue(mk({ hg: 0, hd: D0 }), cx(4, false, n))), 'no ask at night (23:00 Ulaanbaatar), so it never stacks on the bedtime message'); ok(tick(4, n => Pet.hAskDue(mk({ hg: 0, hd: D0 }), cx(4, false, n))), 'the ask is allowed by day (12:00)'); }
{ const p = mk({ hg: 2, hd: D0 + 400, ha: D0 + 500, hw: D0 + 600 }); ok(Pet.hTouch(p, cx(4)) && p.hd === D0 && Pet.hg(p) === 2 && p.ha === undefined && p.hw === undefined, 'a clock once set far ahead: day re-stamped without decay, future ask and welcome days dropped');
  const q = mk({ hg: 1, hd: D0 + 10 }); Pet.hTouch(q, cx(4)); ok(q.hd === D0 + 10, 'a slightly-ahead hd (within 30 days) is kept'); ok(Pet.hAskDue(mk({ hg: 0, hd: D0 }), cx(4)), 'ask is due again after the future ask day is dropped'); }
{ const frozen = Object.isFrozen(Pet.HS); ok(frozen, 'Pet.HS is frozen'); ok(!Object.values(Pet.HS).some(v => typeof v === 'string' && /^$/.test(v)), 'no empty strings in HS');
  for (const k of Object.keys(Pet.HS)) { const re = new RegExp('HS\\.' + k + '\\b'), src = [fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8'), fs.readFileSync(path.join(H.JS, 'pet.js'), 'utf8')].join('\n'); ok(re.test(src), 'HS.' + k + ' is used'); } }
ok(/\.hgrow \.btn:disabled\{[^}]*opacity:1[^}]*background:var\(--paper2\)[^}]*color:var\(--mut\)/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')), 'the disabled «Борц өгөх» button keeps full opacity on paper2 with --mut text (checked >= 4.5:1 in css.test.js)');
// focus stays in the ask dialog, Escape = «Дараа»
{ const c = boot('p2x', p => { p.pet.hg = 1; p.pet.hd = D0; p.pet.bf = 1; }, 'home'); let focused = 0; const app = c.dom.app(); app.focus = () => { focused++; };
  go(c, 'learn'); const d = c.dlgs.find(x => x.innerHTML.includes(ASK)); ok(!!d, 'ask opened by navigating home -> practice');
  let removed = 0; const orig = d.remove; d.remove = () => { removed++; orig(); }; globalThis.document.activeElement = { closest: sel => (sel === '.dlg' ? d : null) };
  focused = 0; (c.dom.listeners.hashchange || []).forEach(f => f()); ok(focused === 0, 'the router does not steal focus from an open dialog');
  d._L.keydown[0]({ key: 'Escape' }); ok(removed === 1 && c.saved().pet.bf === 1, 'Escape dismisses the ask like «Дараа»'); globalThis.document.activeElement = null;
  focused = 0; (c.dom.listeners.hashchange || []).forEach(f => f()); ok(focused === 1, 'without a dialog the router moves focus as before'); }
// joy and growth: «Борц өгөх» does not add joy; the charge feed never feeds the belly
{ const c = boot('p2x', p => { p.pet.hg = 0; p.pet.hd = D0; p.pet.bf = 1; p.pet.joy = 40; p.pet.jt = T0; p.pet.food = 5; }, 'buddy'); click(c, 'bort'); const a = c.saved().pet; ok(a.joy === 40 && a.jt === T0, '«Борц өгөх» adds no joy'); click(c, 'feed'); ok(Pet.hg(c.saved().pet) === 1, 'the charge feed leaves the belly alone'); }
ok(!/Pet\.hFeed/.test(appSrc.slice(appSrc.indexOf("if (r === 'feed')"), appSrc.indexOf("if (r === 'play')"))), 'the charge feed handler never calls hFeed');
// switching hunger back on: the hidden days are not an absence
{ const b = JSON.parse(fs.readFileSync(path.join(FIX, 'pets-full.json'), 'utf8')); b.sess = { role: 'parent', id: 'p2x', t: T0 }; b.profs.p2x.hoff = true; Object.assign(b.profs.p2x.pet, { hg: 3, hd: D0 - 20, bf: 0 });
  H.installDeterminism(7, T0); const store = H.installStorage(); const dom = H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL); store['mathchin.v1'] = H.signIn(JSON.stringify(b)); globalThis.location.hash = '#parent'; vm.runInThisContext(appCode, { filename: 'app.js' });
  go({ dom }, 'parent'); const hsw = dom.app(); const btn = { dataset: { a: 'hsw' }, closest: () => btn }; hsw._L.click[0]({ target: btn, preventDefault() { } }); const pet = JSON.parse(store['mathchin.v1']).profs.p2x; 
  ok(pet.hoff === false && pet.pet.hd === D0 && pet.pet.hs !== true && (pet.pet.bf || 0) === 0, 'unhiding hunger after 20 days: no asleep greeting, no free борц'); }
// a sibling on the same device: the session counter and earning restart
{ const c = boot('p2x', null, 'home'); const mem0 = c.E; ok(true, 'booted');
  const src = appSrc; ok(/mem\.sessPid !== pid\)\s*\{[^}]*mem\.sess = \{ n: 0 \}; mem\.meal = \{\}/.test(src), 'route() resets the session counter and the борц session when the child changes'); }

/* 11. Rollback: older builds read data saved by this build and keep the new fields */
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const REVS = ['32cb7a3', '783749a', '8e7714e', '402a401'];
function oldBuild(rev) { const names = ['core', 'g-primary', 'g-suuri', 'g-ahlah', 'engine', 'pet']; const src = names.map(f => git('show', rev + ':js/' + f + '.js')); if (src.some(r => r.status !== 0)) return null;
  const store = {}; const ctx = vm.createContext({ console, localStorage: { _s: store, getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] ?? null } });
  vm.runInContext('globalThis.self = globalThis; globalThis.window = globalThis;', ctx); src.forEach((r, i) => vm.runInContext(r.stdout, ctx, { filename: rev + '-' + i + '.js' })); return { E: vm.runInContext('MP.E', ctx), store }; }
const gitOk = git('rev-parse', '--is-inside-work-tree').stdout.trim() === 'true', shallow = git('rev-parse', '--is-shallow-repository').stdout.trim() === 'true', missing = REVS.filter(r => git('cat-file', '-e', r + '^{commit}').status !== 0);
const canRoll = gitOk && !shallow && missing.length === 0; let rolled = 0;
if (!canRoll) { const why = !gitOk ? 'no git work tree' : shallow ? 'shallow clone' : 'revs missing: ' + missing.join(','); console.log('SKIP rollback check (' + why + '); set MATHLAB_ROLLBACK=1 to make this a failure'); ok(process.env.MATHLAB_ROLLBACK !== '1', 'rollback check could not run (' + why + ') and MATHLAB_ROLLBACK=1'); }
else { H.installStorage(); const st = E.fresh(), pr = E.newProf('Т', 5, []); pr.pet = mk({ hg: 1, bf: 3, hd: D0, ha: D0, hw: D0 - 20, hs: true, xp: 30 }); pr.hoff = true; st.profs[pr.id] = pr; st.cur = pr.id; E.save(st); const blob = globalThis.localStorage._s['mathchin.v1'], id = pr.id;
  for (const rev of REVS) { const B = oldBuild(rev); if (!B) { console.log('note: ' + rev + ' not in this clone, skipped'); continue; } B.store['mathchin.v1'] = blob; let s2, err = null; try { s2 = B.E.load(); } catch (e) { err = e; } const a = s2 && s2.profs && s2.profs[id];
    ok(!err && a && !B.E.recovery, rev + ': loads data saved by the new code' + (err ? ' (' + err.message + ')' : '')); if (!a) continue; ok(a.pet && a.pet.xp === 30 && a.pet.name === 'Тест', rev + ': the pet is intact');
    let e2 = null; try { B.E.save(s2); } catch (e) { e2 = e; } ok(!e2, rev + ': re-saves' + (e2 ? ' (' + e2.message + ')' : ''));
    H.installStorage()['mathchin.v1'] = B.store['mathchin.v1']; const back = MP.E.load().profs[id]; ok(back && back.pet.hg === 1 && back.pet.bf === 3 && back.pet.hs === true && back.pet.hd === D0 && back.hoff === true, rev + ': this build reads the old build\'s save back with the hunger fields kept'); rolled++; } }
if (canRoll) { ok(rolled === 4, 'rollback checked on all 4 older builds'); console.log(`rollback: ${rolled}/4 older builds (${REVS.join(', ')}) load and re-save data with the hunger fields`); }

console.log(`hunger: ${total} assertions, ${bad} failed`);
process.exit(bad ? 1 : 0);
