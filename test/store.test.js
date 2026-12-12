// Storage hardening (Step 2): never wipe, backups, migrations, profile normaliser, save failure, other tabs, log compaction.
// Run: node test/store.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./harness.js');
const FIX = path.join(__dirname, 'fixtures'), KEY = 'mathchin.v1';
// hostile.json is an attack fixture (repaired on load by design), not a compatibility contract: see make-hostile.js.
const fixtures = fs.readdirSync(FIX).filter(f => f.endsWith('.json') && f !== 'hostile.json').sort().map(f => [f.replace('.json', ''), fs.readFileSync(path.join(FIX, f), 'utf8')]);
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');

let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
// Step 4 (in E.normState, sv stays 1) intentionally removes two things from saved data: the session (`sess` becomes null; it now lives in
// sessionStorage) and students' Gmail addresses (`profs.*.gmail`; only the opaque Google id `g` stays). Round-trip
// expectations apply exactly this to the original fixture and nothing else; teachers' records are unchanged.
const step4 = b => { if (b && 'sess' in b) b.sess = null; Object.values((b && b.profs) || {}).forEach(p => { if (p && typeof p === 'object') delete p.gmail; }); return b; };
const canon = x => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));

// Engine + pet only, with the given raw blob in storage.
function engine(raw) {
  const clock = H.installDeterminism(7, H.NOW), store = H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE.concat(['pet']));
  if (raw !== undefined) store[KEY] = raw; return { E: globalThis.MP.E, Pet: globalThis.MP.Pet, store, clock };
}
// Full app boot (the real app.js) with the given raw blob in storage.
function app(raw, hash, host) {
  const clock = H.installDeterminism(7, H.NOW), store = H.installStorage(), dom = H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL);
  if (raw !== undefined) raw = H.signIn(raw);
  if (raw !== undefined) store[KEY] = raw; globalThis.location.hash = hash || '#home'; let reloads = 0; globalThis.location.reload = () => { reloads++; };
  if (host) globalThis.location.hostname = host; // localhost exposes MP.dbg() = { mem, st }
  globalThis.document.querySelector('#savebar').hidden = true; // index.html ships it hidden
  vm.runInThisContext(appSrc, { filename: 'app.js' });
  const render = view => { globalThis.location.hash = '#' + view; try { (dom.listeners.hashchange || []).forEach(f => f()); return null; } catch (e) { return e; } };
  return { E: globalThis.MP.E, store, dom, clock, render, reloads: () => reloads, bar: () => dom.els['#savebar'] };
}
const baks = store => Object.keys(store).filter(k => k.startsWith(KEY + '.bak-')).sort();
const mid = fixtures.find(f => f[0] === 'mid-practice')[1];

// 1. Unreadable blobs: backed up, original never overwritten, recovery screen instead of an empty app.
const BADS = [
  ['corrupt JSON', mid.slice(0, 5000), 'parse'],
  ['empty string', '', 'parse'],
  ['JSON null', 'null', 'shape'],
  ['array root', '[1,2]', 'shape'],
  ['v:2', JSON.stringify(Object.assign(JSON.parse(mid), { v: 2 })), 'version'],
  ['no v', JSON.stringify(Object.assign(JSON.parse(mid), { v: undefined })), 'version'],
  ['unknown sv 99', JSON.stringify(Object.assign(JSON.parse(mid), { sv: 99 })), 'version'],
  ['sv not an integer', JSON.stringify(Object.assign(JSON.parse(mid), { sv: '1' })), 'version'],
  ['profs is an array', JSON.stringify(Object.assign(JSON.parse(mid), { profs: [1] })), 'invalid']
];
for (const [name, raw, why] of BADS) {
  { const { E, store } = engine(raw); let st, err = null; try { st = E.load(); } catch (e) { err = e; }
    ok(!err, `${name}: E.load does not throw (${err && err.message})`);
    ok(E.recovery && E.recovery.why === why, `${name}: recovery flagged with why=${why} (got ${JSON.stringify(E.recovery)})`);
    const b = baks(store); ok(b.length === 1 && store[b[0]] === raw && E.recovery.bak === b[0], `${name}: raw blob copied to one ${KEY}.bak-<ts> key`);
    ok(E.save(st) === false && E.io.fail === 'locked', `${name}: E.save refuses while in recovery`);
    ok(store[KEY] === raw, `${name}: original key untouched after save`); }
  { const a = app(raw, '#home'); const html = a.dom.app().innerHTML;
    ok(/Өгөгдлийг нээж чадсангүй/.test(html) && /data-g="retry"/.test(html) && /data-g="dlraw"/.test(html) && /data-g="fresh"/.test(html) === (why !== 'version'), `${name}: app shows the recovery screen with retry, download${why === 'version' ? ' and NO start-fresh (newer-version data)' : ' and start-fresh'}`);
    for (const v of ['home', 'learn', 'admin', 'in-admin']) { const e = a.render(v); ok(!e && /data-g="retry"/.test(a.dom.app().innerHTML), `${name}: #${v} still shows the recovery screen`); }
    ok(a.store[KEY] === raw, `${name}: original key untouched after app boot and navigation`);
    ok(a.bar().hidden !== false, `${name}: no save-failure banner in recovery mode`); }
}
// Leaving recovery ("start fresh" after confirm) writes a new blob, keeps the backup.
{ const raw = mid.slice(0, 3000), { E, store } = engine(raw); E.load(); const bak = E.recovery.bak; E.endRecovery(); const st = E.fresh();
  ok(E.save(st) === true && JSON.parse(store[KEY]).sv === E.SV && store[bak] === raw, 'start fresh: new blob saved, backup kept'); }
// Recovery buttons through the real click handler and dialog.
function clickG(a, g) { (a.dom.listeners['doc:click'] || []).forEach(f => f({ target: { closest: sel => (sel === '[data-g]' ? { dataset: { g } } : null) }, preventDefault() { } })); }
function withDialogs(fn) { const made = [], orig = globalThis.document.createElement; globalThis.document.createElement = t => { const e = orig(t); made.push(e); return e; }; try { fn(); } finally { globalThis.document.createElement = orig; } return made.filter(e => e.className === 'dlg'); }
const answer = (d, k) => d._L.click.forEach(f => f({ target: { closest: sel => (sel === '[data-d]' ? { dataset: { d: k } } : null) } }));
{ const raw = mid.slice(0, 4000), a = app(raw, '#home'); a.store[KEY] = 'NEWER-FROM-OTHER-TAB'; // another tab wrote while we sat in recovery
  const dl = withDialogs(() => clickG(a, 'fresh')); ok(dl.length === 1, 'start fresh asks for confirmation');
  ok(a.store[KEY] === 'NEWER-FROM-OTHER-TAB', 'nothing is overwritten before the confirmation');
  answer(dl[0], 'y'); const vals = baks(a.store).map(k => a.store[k]);
  ok(vals.includes(raw) && vals.includes('NEWER-FROM-OTHER-TAB'), 'start fresh backs up the CURRENT stored value as well as the original');
  ok(JSON.parse(a.store[KEY]).sv === a.E.SV && !a.E.recovery, 'after confirmation a fresh blob is saved and recovery ends'); }
{ const raw = JSON.stringify(Object.assign(JSON.parse(mid), { v: 2 })), a = app(raw, '#home'); const dl = withDialogs(() => clickG(a, 'fresh'));
  ok(dl.length === 0 && a.store[KEY] === raw && a.E.recovery, 'newer-version data: start fresh is not offered and does nothing'); }
{ const raw = '{broken', a = app(raw, '#home'); globalThis.localStorage.setItem = () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; };
  for (const k of baks(a.store)) delete a.store[k]; a.store[KEY] = 'ONLY-COPY';
  const dl = withDialogs(() => clickG(a, 'fresh')); ok(dl.length === 0 && a.store[KEY] === 'ONLY-COPY', 'no backup possible and nothing downloaded: start fresh refuses'); }
// Same-millisecond backups get a -<seq> suffix and keep (ts, seq) order: only the oldest is dropped.
{ const { E, store } = engine(); const ks = ['A', 'B', 'C', 'D'].map(x => E.backup(x));
  ok(ks[1] === ks[0] + '-1' && ks[2] === ks[0] + '-2', `same-ms keys use -<seq> (got ${ks})`);
  ok(JSON.stringify(baks(store).length) === '3' && JSON.stringify(E.backups().map(k => store[k])) === '["B","C","D"]', `4 backups in one ms: only the oldest dropped (got ${E.backups().map(k => store[k])})`); }
// Quota: backups give way to live data.
{ const { E, store } = engine(mid); const st = E.load(); store[KEY + '.bak-1'] = mid; store[KEY + '.bak-2'] = mid.slice(0, 100); const LIMIT = Math.floor(mid.length * 1.5);
  globalThis.localStorage.setItem = (k, v) => { const size = Object.keys(store).reduce((n, x) => n + (x === k ? 0 : store[x].length), 0) + String(v).length; if (size > LIMIT) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } store[k] = String(v); };
  ok(E.save(st) === true && E.io.fail === null && !(KEY + '.bak-1' in store) && (KEY + '.bak-2' in store), 'quota: oldest backup deleted, save retried and succeeded, newer backup kept while it fits');
  globalThis.localStorage.setItem = () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; };
  ok(E.save(st) === false && E.io.fail === 'quota' && baks(store).length === 0, 'quota that backups cannot cure: save fails cleanly after trying'); }
// Pet.fix: an unknown kind comes back once a build knows it.
{ const { Pet } = engine(); const pet = Pet.newPet('hurga', 'Луу'); pet.kind = 'dragon'; Pet.fix(pet); const first = JSON.stringify(pet);
  ok(pet.kind === 'hurga' && pet.kindRaw === 'dragon', 'unknown kind shown as hurga, original kept in kindRaw');
  Pet.fix(pet); ok(JSON.stringify(pet) === first, 'Pet.fix is idempotent while the kind is unknown');
  Pet.KINDS.dragon = { n: 'Луу', d: '', food: 'амттан', eat: 'Хооллох' }; const fx = { n: 0 }; Pet.fix(pet, fx); delete Pet.KINDS.dragon;
  ok(pet.kind === 'dragon' && !('kindRaw' in pet) && fx.n === 1, 'kindRaw restored when the kind is known again'); }
// Admin import (act.imp) through the real [data-a] click handler.
function importRun(a, payload) { globalThis.document.querySelector('#io').value = payload; const made = [], orig = globalThis.document.createElement;
  globalThis.document.createElement = t => { const e = orig(t); made.push(e); return e; };
  try { (a.dom.app()._L.click || []).forEach(f => f({ target: { closest: sel => (sel === '[data-a]' ? { dataset: { a: 'imp' } } : null) }, preventDefault() { } })); } finally { globalThis.document.createElement = orig; }
  return made.filter(e => e.className === 'toast').map(e => e.textContent); }
const cls5 = fixtures.find(f => f[0] === 'class-of-5')[1], ADMIN = raw => { const b = JSON.parse(raw); b.sess = { role: 'admin', t: H.NOW }; return JSON.stringify(b); };
const IMP = JSON.stringify({ v: 1, profs: { pimp: { id: 'pimp', name: 'Импорт', gr: '6', sk: {}, log: [], pts: '40', pet: { kind: 'dragon', xp: '5' } } } });
{ const a = app(ADMIN(cls5), '#admin', 'localhost'); const t = importRun(a, IMP), st = globalThis.MP.dbg().st, p = st.profs.pimp;
  ok(t.length === 1 && /1 сурагчийн өгөгдөл орлоо/.test(t[0]), `import ok: success reported (${t})`);
  ok(p && p.gr === 6 && p.pts === 40 && Array.isArray(p.diags) && p.pet.kind === 'hurga' && p.pet.kindRaw === 'dragon' && p.pet.xp === 5, 'import ok: profile normalised (gr, pts coerced, diags backfilled, unknown pet kind kept in kindRaw)');
  ok(JSON.parse(a.store[KEY]).profs.pimp, 'import ok: saved to storage'); }
{ const a = app(ADMIN(cls5), '#admin', 'localhost'); const before = a.store[KEY];
  globalThis.localStorage.setItem = () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; };
  const t = importRun(a, IMP), st = globalThis.MP.dbg().st;
  ok(t.length === 1 && !/орлоо/.test(t[0]) && /хадгалж чадсангүй/.test(t[0]), `import + quota: not reported as success (${t})`);
  ok(st.profs.pimp && st.profs.pimp.name === 'Импорт', 'import + quota: imported data kept in memory, not discarded by a reload');
  ok(a.E.io.fail === 'quota' && a.bar().hidden === false && a.store[KEY] === before, 'import + quota: banner flag set, stored blob untouched'); }
{ const a = app(ADMIN(cls5), '#admin', 'localhost'); const other = JSON.stringify(Object.assign(JSON.parse(cls5), { sv: 1 })); a.store[KEY] = other;
  (a.dom.listeners.storage || []).forEach(f => f({ key: KEY, newValue: other })); const t = importRun(a, IMP);
  ok(a.E.io.stale === true && a.E.io.fail === 'stale' && a.store[KEY] === other && !/орлоо/.test(t[0] || ''), 'import while another tab wrote: io.stale not cleared, other tab\'s data not overwritten, no success toast'); }
// Step 4 (CTO q4): import "replace" under quota pressure. The backup written for the replace must not be evicted by the
// save that follows (E.io.keep); when live + backup cannot both fit, that save fails and the toast says so instead of
// pointing at a backup that is gone.
{ const a = app(ADMIN(cls5), '#admin', 'localhost'); const st0 = globalThis.MP.dbg().st, p = JSON.parse(JSON.stringify(st0.profs.p1x));
  for (let i = 0; i < 3; i++) p.log = p.log.concat(p.log); p.log = p.log.slice(0, 2000);
  const file = JSON.stringify({ v: 1, profs: { p1x: p } }), before = a.store[KEY], LIM = before.length * 2 + 50, set0 = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = (k, v) => { const tot = Object.keys(a.store).filter(x => x !== k).reduce((n, x) => n + a.store[x].length, 0) + String(v).length; if (tot > LIM) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } set0(k, v); };
  globalThis.document.querySelector('#io').value = file; const made = [], orig = globalThis.document.createElement;
  globalThis.document.createElement = t => { const e = orig(t); made.push(e); return e; };
  try { (a.dom.app()._L.click || []).forEach(f => f({ target: { closest: sel => (sel === '[data-a]' ? { dataset: { a: 'imp' } } : null) }, preventDefault() { } }));
    const d = made.filter(e => e.className === 'dlg').pop(); ok(d && /аль хэдийн/.test(d.innerHTML), 'quota import: the id collision asks first'); answer(d, 'replace'); } finally { globalThis.document.createElement = orig; }
  const toasts = made.filter(e => e.className === 'toast').map(e => e.textContent), bk = baks(a.store);
  ok(bk.length === 1 && JSON.parse(a.store[bk[0]]).profs.p1x.log.length === JSON.parse(before).profs.p1x.log.length, `quota import: the replace backup survives the save (backups: ${bk.length}, evicted: ${a.E.io.evicted})`);
  ok(a.store[KEY] === before && toasts.some(t => /хадгалж чадсангүй/.test(t)) && !toasts.some(t => /Нөөц хуулбар/.test(t)), `quota import: the save that cannot fit reports failure and claims no backup (${toasts})`);
  ok(!a.E.io.keep, 'quota import: io.keep is released after the change'); }
// Repeated loads of the same bad blob do not multiply backups; at most 3 backups, oldest dropped.
{ const { E, store, clock } = engine('{bad'); E.load(); clock.t += 1000; E.load(); ok(baks(store).length === 1, 'same unreadable blob loaded twice -> one backup');
  for (let i = 0; i < 5; i++) { clock.t += 1000; store[KEY] = '{bad' + i; E.load(); }
  const b = baks(store); ok(b.length === 3 && store[b[0]] === '{bad2' && store[b[2]] === '{bad4', `at most 3 backups, oldest dropped (got ${b.map(k => store[k])})`); }
// Storage that cannot be read: no throw, empty in-memory state, flagged.
{ const { E } = engine(); globalThis.localStorage.getItem = () => { throw Object.assign(new Error('denied'), { name: 'SecurityError' }); };
  let st, err = null; try { st = E.load(); } catch (e) { err = e; } ok(!err && st && st.v === 1 && E.io.fail === 'denied' && !E.recovery, 'getItem throwing: no throw, fresh state, io.fail=denied'); }

// 2. Migrations: sv 0 -> 1, idempotent and additive.
{ const { E } = engine(); const a = JSON.parse(mid), before = JSON.stringify(a); const m1 = E.migrate(a);
  ok(m1.sv === E.SV && E.SV === 1, 'migrate stamps sv = 1 (Step 4 keeps sv 1 so a rolled-back build still reads the data)');
  const c = JSON.parse(JSON.stringify(m1)); delete c.sv; ok(JSON.stringify(c) === before, 'migration 0 -> 1 is additive (only sv added)');
  const m0 = E.MIGR[0](JSON.parse(before)); ok(JSON.stringify(m0) === before, 'migration 0 -> 1 alone changes nothing (sv is stamped by E.migrate)');
  ok(JSON.stringify(E.migrate(JSON.parse(JSON.stringify(m1)))) === JSON.stringify(m1), 'migrate is idempotent');
  ok(E.MIGR.length === E.SV, 'one migration per schema revision'); }

// 3. Type-confused and hostile profile: normalised without throwing, no prototype pollution, pre-repair backup kept.
{ const P = '"__proto__":{"polluted":"yes"},';
  const prof = `{${P}"id":"p1x","name":["<img src=x onerror=alert(1)>"],"gr":"5","interests":"sport","created":"17","sk":{${P}"g5_x":"junk","g5_frac_add":{${P}"st":"weird","lv":"2","run":null,"err":"x","n":"4","ok":4,"fails":0,"box":9,"due":0,"k":[],"mast":0}},
    "seen":[],"stack":{"0":"a"},"probe":null,"cur":5,"diags":{"0":1},"dg":"x","log":[1,"a",{"t":"1757800000000","id":"g5_frac_add","ok":true,"m":"l","ms":"9000"}],"flags":[{"id":{}}, {"id":"g5_frac_add","why":"x","t":1,"done":false}],
    "refl":"x","att":[{"t":1,"round":0,"a":[{"x":1},3,"<b>",null]}],"last":"x","cnt":{${P}"2026-09":"12","2026-08":"x"},"tot":"7","pin":5,"ppin":{},"goal":[],"opt":[],"pts":"120","ptsAll":-5,
    "mile":"2","badges":"x","theme":{},"fs":"9","snd":"yes","demo":1,"dc":[],"extraField":{"keep":true},
    "pet":{${P}"kind":"dragon","name":12,"xp":"30","food":"x","acc":["scarf",5,"unknown-id"],"wear":"scarf","col":7,"bg":null,"joy":"50","jt":"x","car":"no","best":{${P}"star":"12","mem":"x","race":3}}}`;
  const raw = `{${P}"v":1,"profs":{${P}"p1x":${prof},"p2x":"not a profile"},"cur":"p1x","auth":{${P}"admin":5,"teachers":[1,{"id":"t1","name":{"a":1}}],"salt":"s"},"set":[],"sess":"student"}`;
  const { E, Pet, store } = engine(raw); let st, err = null; try { st = E.load(); } catch (e) { err = e; }
  ok(!err && !E.recovery, `hostile blob: loads without throwing and without recovery (${err && err.stack})`);
  ok(({}).polluted === undefined && Object.prototype.polluted === undefined, 'hostile blob: Object.prototype not polluted');
  const p = st.profs.p1x;
  ok(p && Object.getPrototypeOf(p) === Object.prototype && Object.getPrototypeOf(p.sk) === Object.prototype && Object.getPrototypeOf(p.pet) === Object.prototype && Object.getPrototypeOf(p.pet.best) === Object.prototype && Object.getPrototypeOf(st.auth) === Object.prototype, 'hostile blob: every object keeps Object.prototype');
  ok(!Object.keys(p).includes('__proto__') && !Object.keys(p.sk).includes('__proto__') && !Object.keys(p.pet.best).includes('__proto__') && !Object.keys(st.profs).includes('__proto__') && !Object.keys(st).includes('__proto__'), 'hostile blob: __proto__ own keys removed');
  ok(!('p2x' in st.profs), 'non-object profile entry dropped');
  ok(p.gr === 5 && p.pts === 120 && p.ptsAll === 0 && p.tot === 7 && p.mile === 2 && p.fs === 3 && p.snd === true && p.demo === true, 'numbers and booleans coerced (gr "5" -> 5, pts "120" -> 120, negative ptsAll -> 0, fs clamped)');
  ok(typeof p.name === 'string' && p.name.length <= 30 && Array.isArray(p.interests) && p.interests.length === 0 && Array.isArray(p.stack) && p.cur === null && Array.isArray(p.diags) && p.dg === null && Array.isArray(p.refl) && Array.isArray(p.badges) && !('theme' in p), 'arrays/objects/strings reset to their known types');
  ok(!('g5_x' in p.sk) && p.sk.g5_frac_add.st === 'new' && p.sk.g5_frac_add.lv === 2 && p.sk.g5_frac_add.n === 4 && p.sk.g5_frac_add.box === 4 && p.sk.g5_frac_add.run === 0 && typeof p.sk.g5_frac_add.k === 'object' && !Array.isArray(p.sk.g5_frac_add.k), 'skill entries repaired (bad entry removed, numbers coerced, box clamped)');
  ok(p.log.length === 1 && p.log[0].t === 1757800000000 && p.log[0].ms === 9000, 'log keeps only objects; t and ms coerced');
  ok(p.flags.length === 1 && p.flags[0].id === 'g5_frac_add', 'flags with a non-string id dropped');
  ok(JSON.stringify(p.att[0].a) === JSON.stringify([null, '3', '<b>', null]), 'attitude answers become strings or null');
  ok(p.cnt['2026-09'] === 12 && !('2026-08' in p.cnt) && typeof p.dc === 'object' && !Array.isArray(p.dc), 'counter maps hold only numbers');
  ok(p.pin === '5' && p.ppin === null && !Array.isArray(p.goal) && p.goal.daily === 0 && Array.isArray(p.goal.days) && !Array.isArray(p.opt), 'pin/ppin/goal/opt typed');
  ok(p.extraField && p.extraField.keep === true, 'unknown fields are preserved');
  const pet = p.pet; ok(Pet.KINDS[pet.kind] && pet.kindRaw === 'dragon' && pet.name === '12' && pet.xp === 30 && pet.food === 0 && JSON.stringify(pet.acc) === '["scarf","unknown-id"]' && Array.isArray(pet.wear) && pet.col === 'base' && pet.bg === 'tal' && pet.joy === 50 && pet.car === true && JSON.stringify(pet.best) === '{"star":12,"race":3}', `strict Pet.fix (got ${JSON.stringify(pet)})`);
  ok(st.auth.admin === '5' && st.auth.teachers.length === 1 && typeof st.auth.teachers[0].name === 'string' && st.set.month === 2400 && st.sess === null, 'auth/set/sess typed');
  ok(baks(store).length === 1 && store[baks(store)[0]] === raw, 'repairs were needed -> the pre-repair blob is kept in a backup');
  const fx = { n: 0 }, again = JSON.stringify(p); E.normProf(p, 'p1x', fx); ok(fx.n === 0 && JSON.stringify(p) === again, 'normProf is idempotent (second pass repairs nothing)');
  ok(E.save(st) && JSON.parse(store[KEY]).sv === E.SV, 'repaired state saves');
  // The hostile blob boots the real app and every student view renders without throwing.
  const a = app(raw.replace('"sess":"student"', '"sess":{"role":"student","id":"p1x","t":1}'), '#home');
  for (const v of ['home', 'buddy', 'path', 'month', 'stars', 'result', 'learn']) { const e = a.render(v); ok(!e, `hostile blob: student #${v} renders (${e && e.message})`); }
  ok(({}).polluted === undefined, 'hostile blob: still no pollution after rendering'); }
// normProf contract on edge inputs.
{ const { E } = engine(); ok(E.normProf(null) === null && E.normProf('x') === null && E.normProf([]) === null, 'normProf(non-object) -> null');
  const p = E.normProf({}, 'pk'), n = E.newProf('x', 3, []); ok(Object.keys(n).every(k => k in p) && p.id === 'pk' && p.gr === 3, 'normProf({}) backfills every E.newProf field');
  ok(Array.isArray(p.diags) && Array.isArray(p.flags) && p.pts === 0 && p.ptsAll === 0, 'diags, flags, pts backfilled exactly like E.newProf'); }

// 4. Save failure: no throw, state intact, banner shown, retried on the next change.
{ const { E, store } = engine(mid); const st = E.load(), before = JSON.stringify(st), orig = store[KEY];
  globalThis.localStorage.setItem = () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; };
  let r, err = null; try { r = E.save(st); } catch (e) { err = e; }
  ok(!err && r === false && E.io.fail === 'quota', 'setItem throwing: E.save returns false, does not throw, io.fail=quota');
  ok(JSON.stringify(st) === before && store[KEY] === orig, 'setItem throwing: in-memory state and stored blob intact'); }
{ const a = app(mid, '#home', 'localhost'); const set = globalThis.localStorage.setItem; let fail = true;
  globalThis.localStorage.setItem = (k, v) => { if (fail) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } set(k, v); };
  let e = a.render('learn'); const b = a.bar();
  ok(!e && b.hidden === false && /data-g="dlall"/.test(b.innerHTML) && /санах ой/.test(b.innerHTML), `app: failed save shows the persistent banner with an export button (${e && e.message})`);
  a.render('home'); ok(a.bar().hidden === false, 'app: banner stays up across navigation while saving fails');
  fail = false; const dbg = globalThis.MP.dbg && globalThis.MP.dbg(); if (dbg) { const q = dbg.st.profs[dbg.st.cur]; q.cur = null; q.stack = []; } e = a.render('learn'); // a fresh skill start is a change -> save()
  ok(!e && a.bar().hidden === true && JSON.parse(a.store[KEY]).sv === a.E.SV, 'app: next change retries, succeeds and hides the banner'); }

// 5. Two tabs: a visible tab stops saving and warns; a hidden one reloads.
{ const a = app(mid, '#home'); const fire = v => (a.dom.listeners.storage || []).forEach(f => f({ key: KEY, newValue: v }));
  ok((a.dom.listeners.storage || []).length === 1, 'app registers one storage listener');
  fire(a.store[KEY]); ok(a.bar().hidden !== false, 'storage event carrying our own data is ignored');
  const other = JSON.stringify(Object.assign(JSON.parse(mid), { sv: 1, cur: null })); a.store[KEY] = other; fire(other);
  ok(a.bar().hidden === false && /data-g="reload"/.test(a.bar().innerHTML) && a.reloads() === 0, 'visible tab: banner with reload, no automatic reload');
  a.render('learn'); ok(a.store[KEY] === other, 'visible tab: does not overwrite the other tab\'s data'); }
{ const a = app(mid, '#home'); globalThis.document.hidden = true; const other = JSON.stringify(Object.assign(JSON.parse(mid), { sv: 1 }));
  (a.dom.listeners.storage || []).forEach(f => f({ key: KEY, newValue: other })); ok(a.reloads() === 1, 'hidden tab: reloads to pick up the other tab\'s data'); }

// 6. Every fixture: load -> save keeps every existing leaf; only sv (and legacy backfills) are added; fixed point.
for (const [fx, json] of fixtures) {
  const { E, store } = engine(json); const st = E.load(); ok(!E.recovery, `${fx}: loads without recovery`); ok(E.save(st), `${fx}: saves`);
  const A = JSON.parse(json), B = JSON.parse(store[KEY]), changed = [];
  const walk = (x, y, p) => { if (x && typeof x === 'object' && y && typeof y === 'object') { for (const k of Object.keys(x)) { if (!(k in y)) changed.push(p + '/' + k + ' (removed)'); else walk(x[k], y[k], p + '/' + k); } } else if (JSON.stringify(x) !== JSON.stringify(y)) changed.push(p); };
  step4(A); walk(A, B, ''); ok(changed.length === 0, `${fx}: every original leaf survives, apart from the Step 4 removals (changed: ${changed.slice(0, 5)})`);
  ok(B.sv === E.SV, `${fx}: sv = ${E.SV} saved`); ok(baks(store).length === 0, `${fx}: healthy data needs no backup`);
  if (fx !== 'legacy') { delete B.sv; ok(JSON.stringify(B) === JSON.stringify(A), `${fx}: whole blob identical apart from sv and the Step 4 removals`); }
  ok(Object.values(A.profs).every(p => p.log.length <= E.LOGMAX), `${fx}: below the log cap, so compaction does not touch it`);
  const s2 = E.load(); E.save(s2); ok(store[KEY] === JSON.stringify(s2) && JSON.stringify(s2) === JSON.stringify(st), `${fx}: second load/save is a fixed point`);
}

// 7. Log compaction keeps totals for every statistics view.
{ const { E, clock } = engine(); const DAY = 864e5, p = E.newProf('L', 7, []), ids = ['g7_eq', 'g7_frac', 'g6_ratio'], modes = ['l', 'l', 'l', 'r', 'c', 'd', 't'], ks = [null, 'sign', 'unk', 'calc'];
  for (let i = 0; i < 4500; i++) { const t = H.NOW - 80 * DAY + i * 1500 * 1000, m = modes[i % 7], good = i % 5 !== 0;
    const l = m === 't' ? { t, id: ids[i % 3], m: 't', ok: null, ms: 40000 + i } : { t, id: ids[i % 3], lv: 1 + i % 3, ok: good, k: good ? null : ks[i % 4] || 'sign', try: i % 9 === 0 ? 1 : 0, help: i % 11 === 0 ? 1 : 0, m, ms: (i * 7919) % 400000, idk: !good && i % 4 === 2 };
    p.log.push(l); }
  p.pts = 777; p.ptsAll = 999; p.tot = 3000; p.cnt = { '2026-09': 50 }; p.badges = ['2026-08']; p.mile = 3;
  const d0 = new Date(H.NOW); d0.setDate(1); d0.setHours(0, 0, 0, 0);
  const stats = () => ({ ts: Object.fromEntries(E.timeStats(p).map(x => [x.id, x])), tsM: Object.fromEntries(E.timeStats(p, d0.getTime()).map(x => [x.id, x])), tsW: Object.fromEntries(E.timeStats(p, E.weekStart(H.NOW)).map(x => [x.id, x])),
    ts8: Object.fromEntries(E.timeStats(p, E.weekStart(H.NOW) - 8 * 7 * DAY).map(x => [x.id, x])), ms8: E.totalMs(p, E.weekStart(H.NOW) - 8 * 7 * DAY),
    all: E.totalMs(p), mon: E.totalMs(p, d0.getTime()), wk: E.totalMs(p, E.weekStart(H.NOW)), w0: E.week(p, 0), w5: E.week(p, 5), w9: E.week(p, 9), ret: E.retention(p), today: E.today(p),
    ins: ids.map(id => { const x = E.insight(p, id); delete x.med; delete x.slow; return x; }), tt: E.logTally(p, 't'), td: E.logTally(p, 'd'), earned: [p.pts, p.ptsAll, p.tot, p.cnt, p.badges, p.mile, p.sk] });
  const before = canon(stats()); const n = E.compact(p);
  ok(n === 3000 && p.log.length === 1500 && Object.keys(p.logAgg).length > 0, `above 4000 entries compact folds the oldest 3000 (got ${n}, log ${p.log.length})`);
  ok(canon(stats()) === before, 'compaction keeps timeStats (all/month/week), totalMs, week, retention, today, insight, tallies, points and badges');
  ok(stats().w9.done > 0 && stats().tsM && before.includes('"w9"'), 'compacted weeks still report their activity');
  const kept = JSON.stringify(p.logAgg); const fx = { n: 0 }; E.normProf(p, p.id, fx); ok(fx.n === 0 && JSON.stringify(p.logAgg) === kept, 'normProf keeps a valid logAgg untouched');
  ok(E.compact(p) === 0, 'compact is a no-op at or below the trigger');
  // A saved 4500-entry profile is compacted on load (backed up first) and shrinks; a 4000-entry one is left alone.
  { const s0 = E.fresh(); const q0 = E.newProf('M', 7, []); q0.id = 'p4'; s0.profs.p4 = q0; for (let i = 0; i < 4000; i++) q0.log.push({ t: H.NOW - i * 1e6, id: 'g7_eq', ok: true, m: 'l', ms: 1 });
    globalThis.localStorage.setItem(KEY, JSON.stringify(s0)); const st0 = E.load(); ok(st0.profs.p4.log.length === 4000 && !('logAgg' in st0.profs.p4) && baks(globalThis.localStorage._s).length === 0, '4000 raw entries: no compaction, no backup'); }
  { const s1 = E.fresh(); const q1 = E.newProf('M', 7, []); q1.id = 'p25'; s1.profs.p25 = q1; for (let i = 0; i < 2500; i++) q1.log.push({ t: H.NOW - i * 1e6, id: 'g7_eq', ok: i % 3 > 0, m: 'l', ms: i });
    const r1 = JSON.stringify(s1); globalThis.localStorage.setItem(KEY, r1); const st1 = E.load();
    ok(st1.profs.p25.log.length === 2500 && JSON.stringify(st1.profs.p25.log) === JSON.stringify(q1.log) && !('logAgg' in st1.profs.p25) && baks(globalThis.localStorage._s).length === 0, '2500 raw entries (between 1500 and 4000): not compacted on load, entries unchanged, no backup'); }
  const s = E.fresh(); const q = E.newProf('M', 7, []); q.id = 'pm'; s.profs.pm = q; for (let i = 0; i < 4500; i++) q.log.push({ t: H.NOW - 50 * DAY + i * 1000 * 1000, id: 'g7_eq', lv: 1, ok: true, try: 0, help: 0, m: 'l', ms: 9000 });
  const raw = JSON.stringify(s); globalThis.localStorage.setItem(KEY, raw); clock.t = H.NOW; const ms0 = E.totalMs(q);
  const st = E.load(); ok(st.profs.pm.log.length === 1500 && E.totalMs(st.profs.pm) === ms0, 'load compacts an oversized log and keeps total time');
  const bk = baks(globalThis.localStorage._s); ok(bk.length === 1 && globalThis.localStorage.getItem(bk[0]) === raw, 'first compaction on load backs up the uncompacted blob');
  E.save(st); ok(globalThis.localStorage.getItem(KEY).length < raw.length / 2, 'compacted blob is less than half the size');
  E.load(); ok(baks(globalThis.localStorage._s).length === 1, 'reloading a compacted profile makes no new backup'); }
// logPush: crossing the trigger backs up the stored blob once (first compaction only), then compacts to the cap.
{ const { E, store, clock } = engine('STORED-BEFORE-COMPACTION'); const p = E.newProf('Q', 6, []); for (let i = 0; i < 4000; i++) p.log.push({ t: H.NOW - 1e9 + i * 1e5, id: 'g6_x', ok: true, m: 'l', ms: 1000 });
  E.logPush(p, { t: H.NOW, id: 'g6_x', ok: true, m: 'l', ms: 1000 }); let b = baks(store);
  ok(p.log.length === 1500 && b.length === 1 && store[b[0]] === 'STORED-BEFORE-COMPACTION', 'logPush past 4000: backup of the stored blob, log folded to 1500');
  store[KEY] = 'LATER'; clock.t += 5; for (let i = 0; i < 2501; i++) E.logPush(p, { t: H.NOW + i, id: 'g6_x', ok: true, m: 'l', ms: 1000 });
  b = baks(store); ok(p.log.length === 1500 && b.length === 1, 'later compactions of the same profile make no new backup'); }

// Promo codes (origin/main d46a764): st.promos and p.promo are optional and never backfilled; valid ones survive a
// load -> save byte for byte, hostile ones are repaired.
{ const json = fixtures.find(f => f[0] === 'class-of-5')[1], b = JSON.parse(json);
  ok(!('promos' in b), 'fixture has no promos: older blobs keep no promos key after load (checked by the round-trip tests)');
  b.promos = [{ code: 'SHINEJIL', pts: 100, month: '2026-12', max: 0, n: 1, on: true, t: 1 }]; const pid = Object.keys(b.profs)[0]; b.profs[pid].promo = { SHINEJIL: { t: 2, pts: 100 } };
  const raw = JSON.stringify(b), { E, store } = engine(raw), st = E.load(); E.save(st);
  const B = JSON.parse(store[KEY]); delete B.sv; ok(JSON.stringify(B) === JSON.stringify(step4(JSON.parse(raw))) && !E.recovery && baks(store).length === 0, 'promos + p.promo: load -> save keeps them as they were');
  const h = JSON.parse(raw); h.promos = [{ code: '<img>', pts: 5 }, { code: 'OK1', pts: 'x', month: '2026-13', n: -4 }, 7]; h.profs[pid].promo = JSON.parse('{"__proto__":{"pts":1},"lower":{"t":1},"GOOD":{"t":"9","pts":5000}}');
  const r = engine(JSON.stringify(h)), s2 = r.E.load(), q = s2.promos, pp = s2.profs[pid].promo;
  ok(q.length === 1 && q[0].code === 'OK1' && q[0].pts === 1 && q[0].n === 0 && q[0].month === null && q[0].on === false, 'hostile promos: bad codes dropped, numbers clamped, a bad month turns the code off: ' + JSON.stringify(q));
  ok(Object.keys(pp).join() === 'GOOD' && pp.GOOD.t === 9 && pp.GOOD.pts === 1000 && r.E.promoRedeem(s2, s2.profs[pid], 'OK1').err === 'invalid', 'hostile p.promo: bad keys dropped, values coerced; an off code cannot be redeemed'); }

console.log(`store: ${total} assertions, ${bad} failed`);
process.exit(bad ? 1 : 0);
