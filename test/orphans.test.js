// Unknown, aliased and hostile skill ids in saved data (Step 5, CTO H4). Every fixture gets a bad id written into each
// slot that stores a skill id (cur, stack, sk, log, flags, refl, fade, the last diagnostic, an unfinished diagnostic,
// set.yr). Then: the engine calls that crashed before (E.item, E.nextSteps, review, diag) must not throw; every view x
// role must render; nothing may be lost: unknown ids are parked in profile.orphans and survive save -> load -> export ->
// import; aliased ids are migrated (and merged with the live id's state by the documented rule); Object.prototype stays clean.
// Run: node test/orphans.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./harness.js');
const FIX = path.join(__dirname, 'fixtures'), KEY = 'mathchin.v1', DAY = 864e5;
const fixtures = fs.readdirSync(FIX).filter(f => f.endsWith('.json')).sort().map(f => [f.replace('.json', ''), fs.readFileSync(path.join(FIX, f), 'utf8')]);
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');
const VIEWS = [...new Set([...appSrc.matchAll(/\bV(?:\.([a-z]+)|\['([a-z-]+)'\])\s*=\s/g)].map(m => m[1] || m[2]))];
const ROLES = ['student', 'parent', 'teacher', 'admin'];

let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; if (bad <= 60) console.log('FAIL', m); } };
const isObj = x => x != null && typeof x === 'object' && !Array.isArray(x);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const put = (o, k, v) => Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true }); // own key, even '__proto__'
const PROTO0 = Object.getOwnPropertyNames(Object.prototype).sort().join();
const clean = () => Object.getOwnPropertyNames(Object.prototype).sort().join() === PROTO0 && ({}).st === undefined && ({}).n === undefined && ({}).lv === undefined;

const ALIAS_OLD = 'g5_old_alias', ALIAS_NEW = 'g5_frac_add', UNKNOWN = 'g5_removed_skill';
const VARIANTS = [['unknown', UNKNOWN], ['aliased', ALIAS_OLD], ['__proto__', '__proto__'], ['constructor', 'constructor'], ['toString', 'toString'],
  ['hasOwnProperty', 'hasOwnProperty'], ['empty', ''], ['number', 42], ['object', { x: 1 }]];
const keyOf = id => String(id); // how the id ends up as a map key in JSON
const SCRUBBED = ['__proto__', 'constructor', 'prototype']; // Step 2 removes these keys from every map on load (prototype safety)
const state = () => ({ st: 'mast', lv: 3, run: 0, err: 0, n: 7, ok: 6, fails: 1, box: 1, due: H.NOW - DAY, k: { cal: 2 }, mast: H.NOW - 5 * DAY, pk: 0.9, nl: 0 });

// Write `id` into every skill-id slot of every profile (and set.yr). Returns the mutated blob.
function inject(json, id) {
  const b = JSON.parse(json);
  if (isObj(b.set) && isObj(b.set.yr)) Object.keys(b.set.yr).forEach(g => { b.set.yr[g] = id; });
  if (isObj(b.set) && isObj(b.set.yr)) b.set.yr['5'] = id;
  for (const p of Object.values(b.profs || {})) {
    if (!isObj(p)) continue;
    p.cur = id; p.stack = (Array.isArray(p.stack) ? p.stack : []).concat([id]);
    if (!isObj(p.sk)) p.sk = {}; put(p.sk, keyOf(id), state());
    if (Array.isArray(p.log)) p.log.push({ t: H.NOW - 3600e3, id, lv: 2, ok: false, k: 'cal', try: 1, help: 0, m: 'l', ms: 9000 });
    if (Array.isArray(p.flags)) p.flags.push({ id, why: 'test', t: H.NOW - 1000, done: false });
    if (Array.isArray(p.refl)) p.refl.push({ t: H.NOW - 2000, id, txt: 'x' });
    p.fade = { id, n: 2 };
    const r = Array.isArray(p.diags) && p.diags[p.diags.length - 1];
    if (isObj(r)) { if (isObj(r.map)) put(r.map, keyOf(id), 'gap'); if (isObj(r.ms)) put(r.ms, keyOf(id), 5000);
      if (Array.isArray(r.q)) r.q.push({ id, why: 'gr', par: null, res: 'gap' }); if (isObj(r.st) && isObj(r.st.N) && Array.isArray(r.st.N.gaps)) r.st.N.gaps.push(id); }
    if (isObj(p.dg) && Array.isArray(p.dg.q)) p.dg.q.splice(p.dg.i || 0, 0, { id, why: 'gr', depth: 0, par: null, res: null, n: 0, ok: 0, ms: 0 });
  }
  return b;
}

function engine(withAlias) {
  H.installDeterminism(7, H.NOW); const store = H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE.concat(['pet']));
  if (withAlias) globalThis.MP.ALIAS[ALIAS_OLD] = ALIAS_NEW;
  return { E: globalThis.MP.E, MP: globalThis.MP, store };
}
function boot(raw, sess, withAlias) {
  H.installDeterminism(7, H.NOW); const store = H.installStorage(), dom = H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL);
  if (withAlias) globalThis.MP.ALIAS[ALIAS_OLD] = ALIAS_NEW;
  const b = JSON.parse(raw); b.sess = sess; store[KEY] = H.signIn(JSON.stringify(b));
  globalThis.location.hash = '#home'; globalThis.location.hostname = 'localhost'; globalThis.location.reload = () => { };
  vm.runInThisContext(appSrc, { filename: 'app.js' });
  const render = view => { const a = dom.app(); a.innerHTML = ''; globalThis.location.hash = '#' + view; try { (dom.listeners.hashchange || []).forEach(f => f()); return { html: a.innerHTML + ((dom.els['#nav'] || {}).innerHTML || '') }; } catch (e) { return { err: e }; } };
  const click = (sel, dataset) => (dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === sel ? { dataset } : null) }, preventDefault() { } }));
  return { render, click, store };
}

// ---------- 0. Reproduction of H4 (engine level, no normaliser in between): a stored cur / stack / due id that no longer exists ----------
{ const { E, MP } = engine(); const st = E.load(); Object.assign(st, JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1])); E.normState(st);
  const p = Object.values(st.profs)[0];
  for (const id of [UNKNOWN, '__proto__', 'constructor', 'toString', 'hasOwnProperty', '', 42, { x: 1 }]) {
    const q = JSON.parse(JSON.stringify(p)); q.cur = id; q.stack = [id]; q.dg = null;
    if (typeof id === 'string' && !SCRUBBED.includes(id)) q.sk[id] = state();
    let e = null, r;
    try { r = [E.item(q), E.item(q, 'review'), E.nextSteps(q, 3), E.start(q, id), E.due(q), E.openFlags(q)]; } catch (x) { e = x; }
    ok(!e, `in-memory profile with cur/stack/sk = ${JSON.stringify(id)}: E.item / review / nextSteps / start do not throw (${e && e.stack.split('\n').slice(0, 2).join(' | ')})`);
    if (r) { ok(r[0] === null && r[3] === null, `unknown cur ${JSON.stringify(id)}: E.item and E.start return null`); ok(r[2].every(k => k && MP.byId[k.id] === k), `unknown cur ${JSON.stringify(id)}: nextSteps lists only live skills`);
      ok(r[4].every(x => MP.skId(x) === x), `unknown id ${JSON.stringify(id)} is never due for review`); }
    ok(clean(), `in-memory ${JSON.stringify(id)}: Object.prototype untouched`);
  }
  // A diagnostic whose current item is a removed skill: skipped, and the diagnostic can still finish.
  { const q = JSON.parse(JSON.stringify(p)); q.dg = null; let e = null; try { let it = E.diagStart(q); q.dg.q.splice(q.dg.i, 0, { id: UNKNOWN, why: 'gr', depth: 0, par: null, res: null, n: 0, ok: 0, ms: 0 }, { id: 'toString', why: 'gr', depth: 0, par: null, res: null, n: 0, ok: 0, ms: 0 });
      it = E.diagNext(q); ok(it && MP.byId[it.id], 'diag: an unknown current item is skipped to a live one');
      for (let i = 0; i < 200 && it; i++) { E.diagAnswer(q, it, { ok: true }, 1000); it = E.diagNext(q); } ok(!it && E.diagProgress(q) === 1, 'diag: progress reaches 100 % with unknown items in the queue');
      const res = E.diagFinish(q); ok(res && res.map && !(UNKNOWN in res.map), 'diag: finishes; the skipped unknown items are not graded'); } catch (x) { e = x; }
    ok(!e, `diag with unknown queue items does not throw (${e && e.stack.split('\n').slice(0, 2).join(' | ')})`); }
  // E.bank / E.example / E.count on unknown ids return nothing instead of throwing.
  { let e = null; try { ok(E.bank(UNKNOWN, 1).length === 0 && E.bank('toString', 1).length === 0 && E.example(p, UNKNOWN, 1) == null && E.count(UNKNOWN, 1) === 0, 'bank/example/count: unknown id -> empty'); } catch (x) { e = x; } ok(!e, `bank/example/count do not throw (${e && e.message})`); }
}

// ---------- 1. Load-time migration and retention, per fixture x variant ----------
let cycles = 0;
for (const [fx, json] of fixtures) for (const [vn, id] of VARIANTS) {
  const aliased = vn === 'aliased', label = `${fx}/${vn}`, blob = inject(json, id), raw = JSON.stringify(blob);
  const { E, MP, store } = engine(aliased); store[KEY] = raw; let st, e = null;
  try { st = E.load(); } catch (x) { e = x; }
  ok(!e && st && !E.recovery, `${label}: loads without throwing or recovery (${e && e.message}${E.recovery ? JSON.stringify(E.recovery) : ''})`); if (!st || E.recovery) continue;
  ok(clean(), `${label}: Object.prototype untouched after load`);
  const live = x => x === null || (typeof x === 'string' && own(MP.byId, x));
  for (const [pid, p] of Object.entries(st.profs)) {
    const src = blob.profs[pid], L = `${label}/${pid}`; if (!isObj(src)) continue;
    ok(live(p.cur), `${L}: cur is a live skill or null after load (got ${JSON.stringify(p.cur)})`);
    ok(p.stack.every(x => own(MP.byId, x)), `${L}: stack holds live skills only`);
    ok(Object.keys(p.sk).every(x => own(MP.byId, x)), `${L}: sk holds live skills only`);
    if (aliased) {
      const j = JSON.stringify(Object.assign({}, p, { seen: null }));
      ok(!j.includes(ALIAS_OLD), `${L}: no trace of the old aliased id outside seen`);
      ok(p.cur === ALIAS_NEW && !p.stack.includes(ALIAS_NEW) && p.fade.id === ALIAS_NEW, `${L}: cur and fade follow the alias; the stack no longer repeats cur`);
      if (Array.isArray(src.log) && Array.isArray(src.flags)) ok(p.log.some(l => l.id === ALIAS_NEW && l.t === H.NOW - 3600e3) && p.flags.some(f => f.id === ALIAS_NEW && f.why === 'test'), `${L}: log and flag entries follow the alias`);
      const before = src.sk[ALIAS_NEW], s = p.sk[ALIAS_NEW], inj = state();
      if (before) ok(s.n === before.n + inj.n && s.ok === before.ok + inj.ok && s.fails === (before.fails || 0) + inj.fails && s.st === 'mast', `${L}: both ids present -> merged (stronger state kept, counters summed)`);
      else ok(JSON.stringify(s) === JSON.stringify(inj), `${L}: only the old id present -> its state moves unchanged`);
      ok(!p.orphans, `${L}: an aliased id is migrated, not orphaned`);
      if (st.set.yr['5'] !== undefined) ok(st.set.yr['5'] === ALIAS_NEW, `${label}: set.yr follows the alias`);
    } else {
      const o = p.orphans; ok(isObj(o), `${L}: orphans bucket exists`); if (!isObj(o)) continue;
      if (typeof id === 'string') ok(o.cur === id, `${L}: the unknown cur is kept in orphans.cur`); else ok(!('cur' in o), `${L}: a non-string cur is junk, not parked`);
      if (typeof id === 'string') ok(Array.isArray(o.stack) && o.stack.includes(id), `${L}: the unknown stack entry is kept in orphans.stack`);
      if (!SCRUBBED.includes(keyOf(id))) ok(isObj(o.sk) && own(o.sk, keyOf(id)) && JSON.stringify(o.sk[keyOf(id)]) === JSON.stringify(state()), `${L}: the unknown skill state is kept in orphans.sk`);
      if (src.cur !== undefined && Array.isArray(src.stack) && src.stack.length > 1) ok(p.cur === src.stack[src.stack.length - 2], `${L}: cur falls back to the skill on top of the remaining stack`);
      // History is left where it was: log/flags/refl keep string ids as they were (views skip or label them).
      if (Array.isArray(src.log)) ok(p.log.some(l => JSON.stringify(l.id) === JSON.stringify(id) && l.t === H.NOW - 3600e3), `${L}: the log entry is kept`);
      if (typeof id === 'string' && Array.isArray(src.flags)) ok(p.flags.some(f => f.id === id && f.why === 'test'), `${L}: the flag is kept`);
    }
    // Unchanged elsewhere: points and the live skills' states.
    if (typeof src.pts === 'number' && src.pts >= 0) ok(p.pts === src.pts, `${L}: points unchanged`);
    for (const k of Object.keys(src.sk || {})) if (own(MP.byId, k) && !(aliased && k === ALIAS_NEW)) ok(JSON.stringify(p.sk[k]) === JSON.stringify(src.sk[k]), `${L}: live skill ${k} unchanged`);
  }
  // Engine calls on every loaded profile.
  for (const p of Object.values(st.profs)) { let x = null;
    try { E.item(p); E.item(p, 'review'); E.item(p, 'challenge'); E.nextSteps(p, 3); E.openFlags(p); E.timeStats(p); E.week(p, 0); if (p.dg) E.diagNext(p); MP.Year.plan(p.gr); } catch (er) { x = er; }
    ok(!x, `${label}/${p.id}: engine calls do not throw (${x && x.stack.split('\n').slice(0, 2).join(' | ')})`); }
  ok(clean(), `${label}: Object.prototype untouched after engine calls`);

  // save -> load -> export -> import -> save -> load: orphans survive byte for byte.
  if (!aliased) {
    const orph0 = JSON.stringify(Object.fromEntries(Object.entries(st.profs).map(([k, p]) => [k, p.orphans || null])));
    ok(E.save(st), `${label}: save succeeds`); const st2 = E.load();
    const exp = JSON.parse(JSON.stringify(E.exportData(st2))); const imp = {};
    Object.values(exp.profs).forEach(p => { E.normProf(p, p.id); imp[p.id] = p; }); // what app.js importData does per profile
    const st3 = Object.assign(E.fresh(), { profs: imp }); E.save(st3); const st4 = E.load(); cycles++;
    const orph4 = JSON.stringify(Object.fromEntries(Object.entries(st4.profs).map(([k, p]) => [k, p.orphans || null])));
    ok(orph0 === orph4, `${label}: orphans survive save/load/export/import/save/load unchanged`);
    ok(clean(), `${label}: Object.prototype untouched after the cycle`);
    // The id comes back (an alias is added later): the parked state is restored into sk and leaves the bucket.
    if (typeof id === 'string' && !SCRUBBED.includes(id) && id !== '') {
      const { E: E2, MP: MP2, store: s2 } = engine(false); MP2.ALIAS[id] = ALIAS_NEW; s2[KEY] = store[KEY]; const st5 = E2.load();
      for (const [pid, p] of Object.entries(st5.profs)) { if (!isObj(blob.profs[pid])) continue;
        ok(p.sk[ALIAS_NEW] && (!p.orphans || !p.orphans.sk || !own(p.orphans.sk, id)), `${label}/${pid}: a parked state is restored when its id resolves again`); }
    }
  }
}

// ---------- 2. Merge rule (unit) ----------
{ const { E, MP } = engine(true);
  const mk = (sk, cur) => { const p = E.newProf('x', 5); p.sk = sk; p.cur = cur || null; return p; };
  const weak = { st: 'learn', lv: 2, run: 1, err: 1, n: 4, ok: 2, fails: 2, box: 0, due: 0, k: { cal: 1, ord: 2 }, mast: 0, pk: 0.4, nl: 1 };
  const strong = { st: 'mast', lv: 3, run: 0, err: 0, n: 10, ok: 9, fails: 0, box: 2, due: 5, k: { cal: 3 }, mast: 77, pk: 0.97, nl: 0 };
  let p = mk({ [ALIAS_OLD]: Object.assign({}, strong), [ALIAS_NEW]: Object.assign({}, weak) }); E.normProf(p, p.id); let s = p.sk[ALIAS_NEW];
  ok(s.st === 'mast' && s.lv === 3 && s.box === 2 && s.due === 5 && s.mast === 77 && s.pk === 0.97, 'merge: the stronger state (old id here) wins wholesale');
  ok(s.n === 14 && s.ok === 11 && s.fails === 2 && s.k.cal === 4 && s.k.ord === 2, 'merge: n, ok, fails and the error-kind map are summed');
  ok(!(ALIAS_OLD in p.sk), 'merge: the old key is removed');
  p = mk({ [ALIAS_OLD]: Object.assign({}, weak), [ALIAS_NEW]: Object.assign({}, strong) }); E.normProf(p, p.id); s = p.sk[ALIAS_NEW];
  ok(s.st === 'mast' && s.mast === 77 && s.n === 14, 'merge: the stronger state (new id here) wins, counters still summed');
  p = mk({ [ALIAS_OLD]: Object.assign({}, weak, { lv: 3 }), [ALIAS_NEW]: Object.assign({}, weak, { lv: 1 }) }); E.normProf(p, p.id);
  ok(p.sk[ALIAS_NEW].lv === 3, 'merge: same status -> the higher level wins');
  // A valid profile is untouched (no orphans field, same bytes).
  const v = mk({ [ALIAS_NEW]: Object.assign({}, weak) }, ALIAS_NEW), j0 = JSON.stringify(v); E.normProf(v, v.id); ok(JSON.stringify(v) === j0 && !('orphans' in v), 'valid profile: normProf leaves it byte for byte');
  // A hostile orphans bucket from a file is repaired without throwing.
  for (const o of ['x', 5, [], { sk: 'x' }, { sk: { a: 1, toString: 'y' } }, JSON.parse('{"__proto__":{"polluted":1},"sk":{"__proto__":{"st":"mast"}}}')]) {
    const q = mk({}); q.orphans = o; let e = null; try { E.normProf(q, q.id); } catch (x) { e = x; } ok(!e && clean() && ({}).polluted === undefined, `hostile orphans ${JSON.stringify(o)}: repaired without throwing`); }
  ok(MP.ALIAS[ALIAS_OLD] === ALIAS_NEW, 'test alias in place');
  // Alias migration must not leave duplicates in the stack or the stack holding cur (CTO follow-up).
  { const A2 = 'g4_round'; MP.ALIAS.t_oldA = A2; MP.ALIAS.t_oldB = 'g4_place';
    let q = mk({}, 't_oldA'); q.stack = ['t_oldA', A2, 't_oldB', 'g4_place', 'g4_addsub']; E.normProf(q, q.id);
    ok(q.cur === A2 && JSON.stringify(q.stack) === JSON.stringify(['g4_place', 'g4_addsub']), `alias: stack de-duplicated (first kept) and cur dropped from it (got cur ${q.cur}, stack ${JSON.stringify(q.stack)})`);
    q = mk({}, UNKNOWN); q.stack = ['g4_addsub', 't_oldA', A2]; E.normProf(q, q.id);
    ok(q.cur === A2 && JSON.stringify(q.stack) === JSON.stringify(['g4_addsub']), `unknown cur: falls back to the stack top, no duplicate left behind (got ${q.cur}, ${JSON.stringify(q.stack)})`);
    delete MP.ALIAS.t_oldA; delete MP.ALIAS.t_oldB; }
  // orphans.cur is a string or null, orphans.stack strings only (capped); a parked cur comes back when its id resolves.
  { let q = mk({}, null); q.orphans = { cur: { x: 1 }, stack: ['a', 5, null, { y: 1 }, 'b'].concat(Array(300).fill('z')) }; E.normProf(q, q.id);
    ok(!('cur' in q.orphans) && q.orphans.stack.every(x => typeof x === 'string') && q.orphans.stack.length <= 100 && q.orphans.stack[0] === 'a', `orphans: cur must be string|null, stack strings only and capped (got ${JSON.stringify(q.orphans).slice(0, 80)})`);
    q = mk({}, 42); E.normProf(q, q.id); ok(q.cur === null && (!q.orphans || !('cur' in q.orphans)), 'non-string cur: dropped, not parked');
    q = mk({}, UNKNOWN); E.normProf(q, q.id); ok(q.orphans.cur === UNKNOWN, 'setup: unknown cur parked');
    MP.ALIAS[UNKNOWN] = 'g4_place'; E.normProf(q, q.id); delete MP.ALIAS[UNKNOWN];
    ok(q.cur === 'g4_place' && !q.orphans, `parked cur restored when its id resolves again; empty bucket removed (got ${q.cur}, ${JSON.stringify(q.orphans)})`); }
  // cur fallback: top of the stack first, else the first next step for the grade, else null (no diagnostic yet).
  { const base = Object.values(JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]).profs)[0]; E.normProf(base, base.id);
    const want = (q => { q.cur = null; q.stack = []; return E.nextSteps(q, 1)[0].id; })(JSON.parse(JSON.stringify(base)));
    let q = JSON.parse(JSON.stringify(base)); q.cur = UNKNOWN; q.stack = []; E.normProf(q, q.id); ok(q.cur === want && q.orphans.cur === UNKNOWN, `cur fallback without a stack: the next step ${want} (got ${q.cur})`);
    q = JSON.parse(JSON.stringify(base)); q.cur = UNKNOWN; q.stack = ['g4_round', UNKNOWN]; E.normProf(q, q.id); ok(q.cur === 'g4_round' && q.stack.length === 0 && q.orphans.stack[0] === UNKNOWN, 'cur fallback with a stack: the live skill on top of it');
    q = JSON.parse(JSON.stringify(base)); q.cur = UNKNOWN; q.stack = []; q.diags = []; E.normProf(q, q.id); ok(q.cur === null, 'cur fallback before any diagnostic: null (the app starts the diagnostic)'); }
}

// ---------- 3. Every view x role renders with bad ids in the data ----------
let renders = 0;
for (const [fx, json] of fixtures) for (const [vn, id] of VARIANTS) {
  const raw = JSON.stringify(inject(json, id)), b = JSON.parse(json), pids = Object.keys(b.profs).slice(0, 2), tid = ((b.auth || {}).teachers || [])[0];
  for (const role of ROLES) for (const who of (role === 'student' || role === 'parent' ? pids : [null])) {
    const sess = { role, id: who, t: H.NOW }; if (role === 'teacher') Object.assign(sess, tid ? { tid: tid.id, name: tid.name } : { name: 'Багш' });
    const L = `${fx}/${vn}/${role}${who ? '#' + who : ''}`; let a; try { a = boot(raw, sess, vn === 'aliased'); } catch (e) { ok(false, `${L}: boot threw ${e.stack.split('\n').slice(0, 2).join(' | ')}`); continue; }
    const check = (v, ctx) => { renders++; const r = a.render(v); if (r.err) return ok(false, `${ctx} threw: ${r.err.stack.split('\n').slice(0, 2).join(' | ')}`);
      const lk = /\bundefined\b|NaN|\[object Object\]/.exec(r.html.replace(/<svg[\s\S]*?<\/svg>/g, '')); ok(!lk, `${ctx}: leaks ${lk && JSON.stringify(r.html.replace(/<svg[\s\S]*?<\/svg>/g, '').slice(Math.max(0, lk.index - 150), lk.index + 60))}`);
      const live = H.liveMarkup(r.html); ok(!live.length, `${ctx}: live markup ${live[0]}`); };
    for (const v of VIEWS) check(v, `${L}/${v}`);
    if (role === 'teacher' || role === 'admin') for (const pid of pids) { a.render(role); a.click('[data-a]', { a: 'open', p: pid }); for (const v of ['result', 'parent', 'buddy', 'learn']) check(v, `${L} opens ${pid}/${v}`); }
    ok(clean(), `${L}: Object.prototype untouched after rendering`);
  }
}

console.log(`orphans: ${fixtures.length} fixtures x ${VARIANTS.length} bad ids; ${cycles} save/export/import cycles; ${renders} renders; ${total} assertions, ${bad} failed`);
process.exit(bad ? 1 : 0);
