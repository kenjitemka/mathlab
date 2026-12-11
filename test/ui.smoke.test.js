// UI smoke: loads the real js/*.js in a stub DOM and renders every routable view for every fixture x role
// (x every profile for student/parent). Also checks the load -> save round-trip keeps points, pets and skill levels.
// Run: node test/ui.smoke.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path');
const H = require('./harness.js');
const FIX = path.join(__dirname, 'fixtures');
const fixtures = fs.readdirSync(FIX).filter(f => f.endsWith('.json')).sort().map(f => [f.replace('.json', ''), fs.readFileSync(path.join(FIX, f), 'utf8')]);
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');
// Every view the router knows: V.name = ... / V['name'] = ... (so new views are covered automatically).
const VIEWS = [...new Set([...appSrc.matchAll(/\bV(?:\.([a-z]+)|\['([a-z-]+)'\])\s*=\s/g)].map(m => m[1] || m[2]))];
const used = new Set();
// The router's own permission table, so we know which role+view pairs must render the requested view (not a redirect).
const ALLOW = new Function('return ' + /const ALLOW = (\{[\s\S]*?\});\s*\n/.exec(appSrc)[1])();
const allowed = (role, view) => ALLOW[view] === '*' || (ALLOW[view] || []).includes(role);
const ROLES = ['student', 'parent', 'teacher', 'admin'];

// Known failures on HEAD: "fixture/role/view" -> reason. Do NOT fix the app in the safety-net step; list it here.
// A stale entry (view no longer throws) fails the suite so the list cannot rot.
// Cause (all legacy): E.load() backfills cnt/tot/pet/pin/ppin but not diags/flags/refl/att, and the import validator
// (app.js act.imp) accepts a profile with only id/name/gr/sk/log, so the app crashes on first route or on these views.
const KNOWN = {
  'legacy/student#p1x/boot': [/reading 'length'/, 'initial route(): p.diags is undefined'],
  'legacy/parent#p1x/boot': [/reading 'length'/, 'initial route(): p.diags is undefined'],
  'legacy/teacher/boot': [/reading 'filter'/, 'initial route(): E.openFlags reads p.flags.filter, flags undefined'],
  'legacy/admin/result': [/reading 'length'/, 'V.result: p.diags is undefined (app.js:338)'],
  'legacy/admin/teacher': [/reading 'filter'/, 'E.openFlags: p.flags is undefined (engine.js:246)'],
  'legacy/admin/parent': [/reading 'length'/, 'V.parent: p.diags is undefined (app.js:756)']
};
// An allow-listed view must throw an error matching its regex; any other crash (or no crash) fails the suite.
const knownOk = (k, err) => { used.add(k); const [re, why] = KNOWN[k]; ok(!!err && re.test(err.message), `${k} expected to throw ${re} (${why}) but ${err ? 'threw: ' + err.message : 'did not throw; remove the entry'}`); };

let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
const key = (fx, role, view, who) => `${fx}/${role}/${view}` + (who ? '#' + who : '');

function boot(fxJson, sess, hash) {
  const clock = H.installDeterminism(7, H.NOW); const store = H.installStorage(); const dom = H.installDOM();
  delete globalThis.MP; H.loadFiles(H.ALL);
  const blob = JSON.parse(fxJson); if (sess) blob.sess = sess; store['mathchin.v1'] = JSON.stringify(blob);
  globalThis.location.hash = hash || '';
  require('vm').runInThisContext(appSrc, { filename: 'app.js' });
  return { dom, store, clock };
}
function render(ctx, view) {
  const app = ctx.dom.app(); app.innerHTML = ''; ctx.dom.els['#nav'] && (ctx.dom.els['#nav'].innerHTML = ''); globalThis.location.hash = '#' + view;
  try { (ctx.dom.listeners.hashchange || []).forEach(f => f()); } catch (e) { return { err: e }; }
  return { html: app.innerHTML };
}

// 1. Rendering matrix.
let renders = 0; const direct = {}, redirected = {}; ROLES.forEach(r => { direct[r] = new Set(); redirected[r] = 0; });
for (const [fx, json] of fixtures) {
  const blob = JSON.parse(json), pids = Object.keys(blob.profs), tid = ((blob.auth || {}).teachers || [])[0];
  for (const role of ROLES) {
    const whos = role === 'student' || role === 'parent' ? pids : [null];
    for (const who of whos) {
      const sess = { role, id: who, t: H.NOW }; if (role === 'teacher') Object.assign(sess, tid ? { tid: tid.id, name: tid.name } : { name: 'Багш' });
      const bk = `${fx}/${role}${who ? '#' + who : ''}/boot`; let ctx, bootErr = null; try { ctx = boot(json, sess, '#home'); } catch (e) { bootErr = e; }
      if (KNOWN[bk]) { knownOk(bk, bootErr); continue; }
      if (bootErr) { ok(false, `${bk} threw: ${bootErr.message}`); continue; }
      for (const view of VIEWS) {
        renders++; const k = key(fx, role, view), r = render(ctx, view);
        if (KNOWN[k]) { knownOk(k, r.err); continue; }
        if (r.err) { ok(false, `${k}${who ? '#' + who : ''} threw: ${r.err.stack.split('\n').slice(0, 2).join(' | ')}`); continue; }
        if (allowed(role, view)) { ok(globalThis.location.hash === '#' + view, `${k}${who ? '#' + who : ''} was redirected to ${globalThis.location.hash} although the role may open it`); direct[role].add(view); } else redirected[role]++;
        ok(typeof r.html === 'string' && r.html.trim().length > 0, `${k}${who ? '#' + who : ''} rendered empty HTML`);
        ok(!/undefined|NaN|\[object Object\]/.test(r.html.replace(/<svg[\s\S]*?<\/svg>/g, '')), `${k}${who ? '#' + who : ''} leaks undefined/NaN/[object Object] into HTML`);
      }
    }
  }
}
for (const k of Object.keys(KNOWN)) ok(used.has(k), `allow-list entry ${k} matches no rendered view`);

// 2. Load -> save round-trip keeps what a child has earned.
const project = st => Object.fromEntries(Object.entries(st.profs).map(([id, p]) => [id, { pts: p.pts, ptsAll: p.ptsAll, tot: p.tot, mile: p.mile,
  pet: p.pet ? { kind: p.pet.kind, stage: p.pet.xp, name: p.pet.name, acc: p.pet.acc, wear: p.pet.wear, col: p.pet.col, bg: p.pet.bg, best: p.pet.best } : null,
  lv: Object.fromEntries(Object.entries(p.sk).map(([s, v]) => [s, [v.st, v.lv]])) }]));
for (const [fx, json] of fixtures) {
  H.installDeterminism(7, H.NOW); const store = H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE.concat(['pet']));
  const E = globalThis.MP.E, Pet = globalThis.MP.Pet; store['mathchin.v1'] = json;
  const before = project(JSON.parse(json)); const st = E.load(); ok(E.save(st), `${fx}: save succeeds`);
  const after = project(JSON.parse(store['mathchin.v1']));
  // Normalise legacy fields that load() is documented to add (pts/tot are filled in, never changed when present).
  for (const id of Object.keys(before)) { const b = before[id], a = after[id]; ok(!!a, `${fx}/${id}: profile survives`); if (!a) continue;
    if (b.pts != null) ok(b.pts === a.pts && b.ptsAll === a.ptsAll, `${fx}/${id}: points unchanged`);
    ok(JSON.stringify(b.lv) === JSON.stringify(a.lv), `${fx}/${id}: per-skill state and level unchanged`);
    ok(JSON.stringify(b.pet) === JSON.stringify(a.pet), `${fx}/${id}: pet kind, xp/stage, inventory, colour, background unchanged`);
    if (a.pet) ok(Pet.KINDS[a.pet.kind] && Pet.stage(a.pet.stage) === Pet.stage(b.pet.stage), `${fx}/${id}: pet kind is known and stage stable`);
    if (b.tot != null) ok(b.tot === a.tot, `${fx}/${id}: lifetime counter unchanged`); }
  if (fx !== 'legacy') ok(store['mathchin.v1'] === JSON.stringify(JSON.parse(json)), `${fx}: load -> save reproduces the whole blob byte for byte`);
  else { const A = JSON.parse(json), B = JSON.parse(store['mathchin.v1']), added = [], changed = [];
    const walk = (x, y, p) => { if (x && typeof x === 'object' && y && typeof y === 'object') { for (const k of Object.keys(x)) { if (!(k in y)) changed.push(p + '/' + k + ' (removed)'); else walk(x[k], y[k], p + '/' + k); } for (const k of Object.keys(y)) if (!(k in x)) added.push(p + '/' + k); } else if (JSON.stringify(x) !== JSON.stringify(y)) changed.push(p); };
    walk(A, B, ''); const gen = added.map(x => x.replace(/^\/profs\/[^/]+\//, '/profs/*/'));
    ok(changed.length === 0, `${fx}: every original leaf survives load -> save unchanged (changed: ${changed.slice(0, 5)})`);
    ok(JSON.stringify([...new Set(gen)].sort()) === JSON.stringify(['/auth', '/profs/*/cnt', '/profs/*/pet', '/profs/*/pin', '/profs/*/ppin', '/profs/*/tot', '/sess', '/set'].sort()), `${fx}: only auth, set, sess, cnt, tot, pet, pin, ppin are added (got ${[...new Set(gen)]})`); }
  // A second round-trip must be a fixed point.
  const again = E.load(); E.save(again); ok(store['mathchin.v1'] === JSON.stringify(again), `${fx}: second load/save is a fixed point`);
}

// 2b. Pet rooms really draw the pet: the buddy view of every pets-full student calls Pet.svg and gets a non-empty SVG.
{ const pf = fixtures.find(f => f[0] === 'pets-full'); for (const id of Object.keys(JSON.parse(pf[1]).profs)) {
  const c = boot(pf[1], { role: 'student', id, t: H.NOW }, '#home'); const Pet = globalThis.MP.Pet, orig = Pet.svg; let n = 0, last = '';
  Pet.svg = function () { n++; last = orig.apply(this, arguments); return last; }; const r = render(c, 'buddy'); Pet.svg = orig;
  ok(!r.err && n > 0 && /^<svg/.test(last.trim()) && last.length > 500, `pets-full/student#${id} buddy view draws an SVG pet (calls: ${n})`); } }

// 3. The set of pet kinds in pets-full covers all six.
{ const pf = fixtures.find(f => f[0] === 'pets-full'); const kinds = new Set(Object.values(JSON.parse(pf[1]).profs).map(p => p.pet.kind));
  ok(kinds.size === 6, 'pets-full contains all six pet kinds'); }

console.log(`ui smoke: ${fixtures.length} fixtures, ${ROLES.length} roles, ${VIEWS.length} routable views; ${renders} renders (student/parent iterate every profile), ${total} assertions, ${bad} failed`);
console.log('distinct views each role really renders (not redirected):', ROLES.map(r => `${r}=${direct[r].size}`).join(' '), '| redirected renders (disallowed pairs, only checked for no-throw):', ROLES.map(r => `${r}=${redirected[r]}`).join(' '));
console.log('views:', VIEWS.join(' '));
process.exit(bad ? 1 : 0);
