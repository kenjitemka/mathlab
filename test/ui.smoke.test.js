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

// Known failures: "fixture/role/view" -> [regex, reason]. Empty since Step 2 (E.normProf backfills diags/flags/... on load,
// so legacy.json boots and renders). A stale entry (view no longer throws) fails the suite so the list cannot rot.
const KNOWN = {};
// Redirects the app makes on purpose because of the data (not the role): the legacy student has no diagnostic result yet, so
// #result and #learn send a student to #diag and other roles to their home. The stub DOM does not fire hashchange after go(),
// so these render nothing; we check the target instead. A stale entry fails the suite.
const DATA_REDIRECT = { 'legacy/student/result': '#diag', 'legacy/student/learn': '#diag', 'legacy/parent/result': '#parent', 'legacy/teacher/result': '#teacher', 'legacy/admin/result': '#admin',
  // edge p3x has no diagnostic either. Since Step 4 a student/parent session shows its own child (sess.id), not the
  // fixture's shared `cur`, so the matrix now really renders p3x for p3x and meets the same redirect as legacy.
  'edge/student/result#p3x': '#diag', 'edge/student/learn#p3x': '#diag', 'edge/parent/result#p3x': '#parent' };
// An allow-listed view must throw an error matching its regex; any other crash (or no crash) fails the suite.
const knownOk = (k, err) => { used.add(k); const [re, why] = KNOWN[k]; ok(!!err && re.test(err.message), `${k} expected to throw ${re} (${why}) but ${err ? 'threw: ' + err.message : 'did not throw; remove the entry'}`); };

let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
const key = (fx, role, view, who) => `${fx}/${role}/${view}` + (who ? '#' + who : '');

function boot(fxJson, sess, hash) {
  const clock = H.installDeterminism(7, H.NOW); const store = H.installStorage(); const dom = H.installDOM();
  delete globalThis.MP; H.loadFiles(H.ALL);
  const blob = JSON.parse(fxJson); if (sess) blob.sess = sess; store['mathchin.v1'] = H.signIn(JSON.stringify(blob));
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
        const rk = who && DATA_REDIRECT[k + '#' + who] ? k + '#' + who : k;
        if (DATA_REDIRECT[rk]) { used.add(rk); ok(globalThis.location.hash.replace(/^#?/, '#') === DATA_REDIRECT[rk], `${k}${who ? '#' + who : ''} should redirect to ${DATA_REDIRECT[rk]} (no diagnostic yet), went to ${globalThis.location.hash}`); continue; }
        if (allowed(role, view)) { ok(globalThis.location.hash === '#' + view, `${k}${who ? '#' + who : ''} was redirected to ${globalThis.location.hash} although the role may open it`); direct[role].add(view); } else redirected[role]++;
        ok(typeof r.html === 'string' && r.html.trim().length > 0, `${k}${who ? '#' + who : ''} rendered empty HTML`);
        ok(!/undefined|NaN|\[object Object\]/.test(r.html.replace(/<svg[\s\S]*?<\/svg>/g, '')), `${k}${who ? '#' + who : ''} leaks undefined/NaN/[object Object] into HTML`);
        const live = H.liveMarkup(r.html + ((ctx.dom.els['#nav'] || {}).innerHTML || '')); ok(live.length === 0, `${k}${who ? '#' + who : ''} renders stored data as live markup: ${live[0]}`);
      }
    }
  }
}
for (const k of Object.keys(DATA_REDIRECT)) ok(used.has(k), `data-redirect entry ${k} matches no rendered view`);
for (const k of Object.keys(KNOWN)) ok(used.has(k), `allow-list entry ${k} matches no rendered view`);

// 2. Load -> save round-trip keeps what a child has earned.
// (hostile.json is an attack fixture that load() repairs on purpose; it is checked in section 1 and test/security.test.js.)
const project = st => Object.fromEntries(Object.entries(st.profs).map(([id, p]) => [id, { pts: p.pts, ptsAll: p.ptsAll, tot: p.tot, mile: p.mile,
  pet: p.pet ? { kind: p.pet.kind, stage: p.pet.xp, name: p.pet.name, acc: p.pet.acc, wear: p.pet.wear, col: p.pet.col, bg: p.pet.bg, best: p.pet.best } : null,
  lv: Object.fromEntries(Object.entries(p.sk).map(([s, v]) => [s, [v.st, v.lv]])) }]));
for (const [fx, json] of fixtures.filter(f => f[0] !== 'hostile')) {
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
  // Step 2 adds exactly one top-level field, `sv` (schema revision); everything else must be byte-for-byte identical.
  const saved = JSON.parse(store['mathchin.v1']); ok(saved.sv === E.SV, `${fx}: saved blob carries sv = ${E.SV}`); delete saved.sv;
  // Step 4 (E.normState; sv stays 1) intentionally clears `sess` (now in sessionStorage) and removes students' `gmail`; nothing else may move.
  const step4 = b => { if ('sess' in b) b.sess = null; Object.values(b.profs || {}).forEach(p => { delete p.gmail; }); return b; };
  if (fx !== 'legacy') ok(JSON.stringify(saved) === JSON.stringify(step4(JSON.parse(json))), `${fx}: load -> save reproduces the whole blob byte for byte (modulo sv and the Step 4 removals)`);
  else { const A = JSON.parse(json), B = JSON.parse(store['mathchin.v1']), added = [], changed = [];
    const walk = (x, y, p) => { if (x && typeof x === 'object' && y && typeof y === 'object') { for (const k of Object.keys(x)) { if (!(k in y)) changed.push(p + '/' + k + ' (removed)'); else walk(x[k], y[k], p + '/' + k); } for (const k of Object.keys(y)) if (!(k in x)) added.push(p + '/' + k); } else if (JSON.stringify(x) !== JSON.stringify(y)) changed.push(p); };
    walk(A, B, ''); const gen = added.map(x => x.replace(/^\/profs\/[^/]+\//, '/profs/*/'));
    ok(changed.length === 0, `${fx}: every original leaf survives load -> save unchanged (changed: ${changed.slice(0, 5)})`);
    // Backfilled: every E.newProf field the legacy profile lacks (E.normProf), plus top-level auth/set/sess and sv.
    const NEWP = ['interests', 'created', 'seen', 'stack', 'probe', 'cur', 'diags', 'dg', 'flags', 'refl', 'att', 'last', 'cnt', 'tot', 'pet', 'pin', 'ppin', 'goal', 'opt', 'pts', 'ptsAll'].map(k => '/profs/*/' + k);
    ok(JSON.stringify([...new Set(gen)].sort()) === JSON.stringify(['/auth', '/sess', '/set', '/sv'].concat(NEWP).sort()), `${fx}: only newProf defaults, auth, set, sess and sv are added (got ${[...new Set(gen)]})`);
    ok(globalThis.localStorage.getItem('mathchin.v1.bak-' + H.NOW) === null && !Object.keys(store).some(k => k.includes('.bak-')), `${fx}: a plain backfill is not a repair, so no backup is written`); }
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

// 4. Mixed review «Холимог давтлага» end to end: entry card on home, a run of 6 items without hints, results applied once.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]), p = mp.profs.p1x, D = 864e5;
  ['g7_eq', 'g6_ratio', 'g7_int'].forEach(id => { p.sk[id] = Object.assign({ st: 'ok', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: H.NOW + D, k: {}, mast: 0, pk: 0.9, nl: 0 }, { okT: H.NOW - 2 * D }); });
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const click = a => (c.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: { a } } : null) }, preventDefault() { } }));
  let r = render(c, 'home'); ok(!r.err && /data-h="mix"/.test(r.html) && /Холимог давтлага/.test(r.html), 'mix: home shows the entry card when 3 skills are proficient for a day');
  r = render(c, 'mix'); ok(!r.err && /Холимог давтлага · 1\/6/.test(r.html) && !/E\.mpct|% эзэмшил/.test(r.html), 'mix: run starts at item 1/6 ' + (r.err ? r.err.message : ''));
  let n = 0; for (let i = 0; i < 6; i++) { click('idk'); n += /Энэ бодлогын бодолтыг харъя/.test(c.dom.els['#fb'] ? c.dom.els['#fb'].innerHTML : '') ? 1 : 0; click('next'); }
  const html = c.dom.app().innerHTML, st = JSON.parse(c.store['mathchin.v1']), q = st && st.profs.p1x;
  ok(/Холимог давтлага дууслаа/.test(html) && n === 6, `mix: six final answers, then the result card (${n})`);
  ok(q && q.mix && q.mix.done && q.mix.r.join('') === '000000' && [...new Set(q.mix.q.map(x => x[0]))].every(id => q.sk[id].st === 'learn' && q.sk[id].lv === 3), 'mix: 0/2 on each proficient (or diagnostic-solid) skill -> back to Хүнд practice, saved');
  r = render(c, 'home'); ok(!r.err && !/data-h="mix"/.test(r.html), 'mix: once a day, no entry card after the run');
  r = render(c, 'mix'); ok(!r.err && /хийгдсэн|дууслаа/.test(c.dom.app().innerHTML), 'mix: reopening today shows that it is done'); }

// 4b. Mixed review that crosses midnight (cto-engine.md M1): the next item judges the answered ones and shows that result.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]), p = mp.profs.p1x, D = 864e5;
  ['g7_eq', 'g6_ratio', 'g7_int'].forEach(id => { p.sk[id] = Object.assign({ st: 'ok', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: H.NOW + D, k: {}, mast: 0, pk: 0.9, nl: 0 }, { okT: H.NOW - 2 * D }); });
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const click = a => (c.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: { a } } : null) }, preventDefault() { } }));
  let r = render(c, 'mix'); for (let i = 0; i < 3; i++) { click('idk'); if (i < 2) click('next'); }
  c.clock.t += D; click('next'); const html = c.dom.app().innerHTML, q = JSON.parse(c.store['mathchin.v1']).profs.p1x;
  const cnt = {}; q.mix.q.slice(0, 3).forEach(([id]) => { cnt[id] = (cnt[id] || 0) + 1; }); const two = Object.keys(cnt).filter(id => cnt[id] === 2);
  ok(!r.err && /Өмнөх холимог давтлагын дүн/.test(html) && q.mix.done && q.mix.r.length === 3 && two.every(id => q.sk[id].st === 'learn'), `mix across midnight: 3 answered items judged, result shown (${two.length} dropped)`); }
// 4c. A correct answer that ends in a level reset (cto-engine.md L4) is shown as correct, not as a solution walk-through.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]); const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const click = a => (c.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: { a } } : null) }, preventDefault() { } }));
  const r = render(c, 'learn'), E = globalThis.MP.E, orig = E.answer; E.answer = () => ({ act: 'reset', solved: true, pts: 5, k: 'unk', down: 'g6_eq', lesson: 'g6_eq' });
  click('idk'); E.answer = orig; const fb = (c.dom.els['#fb'] || {}).innerHTML || '';
  ok(!r.err && /<b>Зөв!<\/b>/.test(fb) && !/Энэ бодлогын бодолтыг харъя/.test(fb) && /g6_eq|суурь сэдэв/.test(fb), 'reset after a correct answer: «Зөв!», no solution walk-through'); }

// 5. Practice header: the exact counter from E.need in grade-dependent words, no BKT % for the student, hint pre-warning.
for (const [gr, re] of [[7, /(Дунд шат|Хүнд шат|Чадварлаг) хүртэл: \d+ зөв/], [5, /Дахиад \d+ бодлогыг өөрөө зөв бод → (Дунд шат|Хүнд шат|Чадварлаг)/]]) {
  const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]); mp.profs.p1x.gr = gr;
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home'); const r = render(c, 'learn');
  ok(!r.err && re.test(r.html) && !/% эзэмшил|class="errs"/.test(r.html) && /id="hw"/.test(r.html), `learn header for grade ${gr}: counter ${re}, no %, hint pre-warning ${r.err ? r.err.message : ''}`); }

// 5b. The hint pre-warning goes away once the child has answered or asked for help (it stays only before the first attempt).
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]); const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const click = a => (c.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: { a } } : null) }, preventDefault() { } }));
  const r = render(c, 'learn'), hw0 = c.dom.app().querySelector('#hw'); click('idk'); const hw = c.dom.app().querySelector('#hw');
  ok(!r.err && hw0 && (!hw || hw.hidden || hw.isConnected === false || hw._removed), `hint pre-warning is gone after the first answer (${hw ? 'still shown' : 'removed'})`); }

// 6. Khan UI pass: one mastery number, new practice header and action bar, figure labels, teacher cards and grid.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]);
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const num = h => (/<p class="mcount"><b>([^<]+)<\/b>/.exec(h) || [])[1]; const a = render(c, 'home'), b = render(c, 'path');
  ok(!a.err && !b.err && num(a.html) && num(a.html) === num(b.html), `home and path show the same mastery number (${num(a.html)} / ${num(b.html)})`);
  ok(!/class="sq l\d[^>]*><\/i>/.test(b.html.replace(/aria-hidden="true"/g, '')) || /role="img" aria-label="[^"]+: [^"]+"/.test(b.html), 'path: mastery icons carry a topic and a state label');
  ok(!/yl-now|tag l">Одоо ангид/.test(b.html) && />Одоо</.test(b.html), 'path: «Одоо» is a word, not a red marker');
  const L = render(c, 'learn'); ok(!L.err && (L.html.match(/class="btn cta"/g) || []).length === 1 && /class="btn cta" data-a="submit"/.test(L.html) && /data-a="hint"/.test(L.html) && /data-a="exv"/.test(L.html) && /id="btns"/.test(L.html), 'practice: one .cta (Шалгах), Зөвлөгөө, Жишээ үзэх and #btns present');
  ok(L.html.indexOf('id="fb"') < L.html.indexOf('id="btns"') && !/snd-b|class="mbar"|class="errs"|mst-w/.test(L.html), 'practice: sticky action bar after the question card; sound, month bar and dots left the header');
  ok(/class="lnk idk" data-a="idk">Мэдэхгүй байна/.test(L.html), 'practice: «Мэдэхгүй байна» is a text button');
  const click = (c2, a2) => (c2.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: { a: a2 } } : null) }, preventDefault() { } }));
  click(c, 'exv'); ok(/Төстэй жишээг хамт харъя/.test((c.dom.els['#fb'] || {}).innerHTML || ''), 'practice: «Жишээ үзэх» opens a worked example in the feedback area');
  // Every figure of a sampled problem is a labelled image.
  const E = globalThis.MP.E, ids = globalThis.MP.skills.filter(k => [1, 2, 3].some(lv => E.bank(k.id, lv).some(p => p.fig))).map(k => k.id); let seen = 0, bad2 = [];
  for (const id of ids.filter((_, i) => i % 3 === 0)) { const mp2 = JSON.parse(JSON.stringify(mp)); const pp = mp2.profs.p1x; pp.cur = id; pp.sk[id] = pp.sk[id] || { st: 'learn', lv: 1, run: 0, err: 0, n: 0, ok: 0, fails: 0, box: 0, due: 0, k: {}, mast: 0, pk: 0.3, nl: 0 };
    const c3 = boot(JSON.stringify(mp2), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
    for (let t = 0; t < 6; t++) { const r = render(c3, 'learn'); if (r.err) { bad2.push(id + ': ' + r.err.message); break; } const m = /<div class="fig"[^>]*>/.exec(r.html); if (m) { seen++; if (!/role="img" aria-label="[^"]+"/.test(m[0])) bad2.push(id); break; } } }
  ok(seen > 5 && bad2.length === 0, `figures: ${seen} sampled problems have role=img and a non-empty aria-label (${bad2.slice(0, 3)})`); }
{ const c = boot(fixtures.find(f => f[0] === 'class-of-5')[1], { role: 'teacher', name: 'Багш', t: H.NOW }, '#home'); const r = render(c, 'teacher'); const n = Object.keys(JSON.parse(fixtures.find(f => f[0] === 'class-of-5')[1]).profs).length;
  ok(!r.err && (r.html.match(/<article class="st-card/g) || []).length === n && /class="card scroll t-wide"/.test(r.html), `teacher: ${n} phone cards beside the wide table`);
  ok(/class="mgrid"/.test(r.html) && !/class="mgrid stack"|class="stack mgrid"/.test(r.html) && /<button class="mg-c" data-a="cell"[^>]*><i class="sq l\d" role="img" aria-label="[^"]+: [^"]+/.test(r.html), 'teacher: student x topic grid with labelled, tappable cells');
  ok(!/tag gap[^>]*var\(--red|--red/.test(r.html), 'teacher: no red in the markup'); }

// 7. Answer keypad (plan step 7, decisions.md C): parse cases, equal-value forms are a format nudge, the pad on touch screens.
{ const mp = fixtures.find(f => f[0] === 'mid-practice')[1]; boot(mp, { role: 'student', id: 'p1x', t: H.NOW }, '#home'); const MPc = globalThis.MP, v = s => MPc.pval(MPc.parse(s));
  ok(v('−6') === -6 && v('-6') === -6 && v('2,5') === 2.5 && v('2.5') === 2.5 && v('1/2') === 0.5 && v('1 1/2') === 1.5 && v('−1 1/2') === -1.5 && v(' 3 / 4 ') === 0.75, 'parse: −6, 2,5, 2.5, 1/2, 1 1/2, −1 1/2');
  const num = { type: 'num', ans: 2.5 }, fr = { type: 'frac', ans: [1, 2] }, mx = { type: 'frac', ans: [3, 2], form: 'mixed' }, im = { type: 'frac', ans: [3, 2], form: 'improper' }, fo = { type: 'frac', ans: [1, 2], fracOnly: true };
  ok(MPc.check(num, '2,5').ok && MPc.check(num, '5/2').ok && MPc.check({ type: 'num', ans: -6 }, '−6').ok && MPc.check(fr, '1/2').ok && MPc.check(mx, '1 1/2').ok, 'check: comma decimal, minus sign, fraction and mixed number accepted');
  const nudge = r => r.bad === true && typeof r.msg === 'string' && r.msg.length > 10;
  ok(nudge(MPc.check(fr, '2/4')) && nudge(MPc.check(mx, '3/2')) && nudge(MPc.check(im, '1 1/2')) && nudge(MPc.check(fo, '0,5')), 'check: equal value in another form is a format nudge, not a miss');
  ok(MPc.check(fr, '1/3').ok === false && !MPc.check(fr, '1/3').bad, 'check: a different value is still a miss'); }
for (const coarse of [true, false]) {
  const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]); const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const mm = globalThis.matchMedia; globalThis.matchMedia = q => ({ matches: coarse && /pointer:\s*coarse/.test(q), addEventListener() { } });
  let r = null, n = 0; for (let t = 0; t < 12 && n < 1; t++) { r = render(c, 'learn'); if (/<input class="in"/.test(r.html)) n++; } globalThis.matchMedia = mm;
  if (!n) { ok(false, 'keypad: no typed-answer item found'); continue; }
  const keys = (r.html.match(/<button type="button" class="kp-k[^"]*" data-kp="[^"]*" aria-label="[^"]+">/g) || []).length, ims = (r.html.match(/inputmode="([^"]+)"/g) || []);
  if (coarse) ok(/class="kp" role="group" aria-label="[^"]+"/.test(r.html) && keys === 15 && ['−', ',', '/', ' ', 'bs'].every(k => r.html.includes(`data-kp="${k}"`)) && ims.every(x => x === 'inputmode="none"'), `keypad on a touch screen: 15 labelled keys, phone keyboard off (${keys}, ${ims})`);
  else ok(!/class="kp"/.test(r.html) && ims.every(x => x !== 'inputmode="none"'), 'keypad: not shown with a fine pointer; native inputmode kept');
}
// 8. Screenshot polish: one yellow hero on home (the next step), and nothing hides behind the sticky action bar.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]), p = mp.profs.p1x, D = 864e5;
  ['g7_eq', 'g6_ratio', 'g7_int'].forEach(id => { p.sk[id] = Object.assign({ st: 'ok', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: H.NOW + D, k: {}, mast: 0, pk: 0.9, nl: 0 }, { okT: H.NOW - 2 * D }); });
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home'); const r = render(c, 'home');
  ok(!r.err && (r.html.match(/class="btn cta[ "]/g) || []).length === 1 && /class="btn cta big-b" data-a="learn"/.test(r.html) && /class="btn o" data-a="go" data-h="mix"/.test(r.html), 'home: «Эхлэх» of the next step is the only .cta; the mix button is outline');
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  ok(/html:has\(\.act-bar\)\{scroll-padding-bottom:calc\(var\(--act-h\) \+ 20px \+ var\(--act-gap\) \+ env\(safe-area-inset-bottom\)\)\}/.test(css) && /html:has\(body\[data-role=student\] \.act-bar\)\{scroll-padding-bottom:calc\(var\(--tab-h\) \+ var\(--act-h\)/.test(css), 'practice: scroll padding clears the action bar (and the tab bar on phones)'); }
console.log(`ui smoke: ${fixtures.length} fixtures, ${ROLES.length} roles, ${VIEWS.length} routable views; ${renders} renders (student/parent iterate every profile), ${total} assertions, ${bad} failed`);
console.log('distinct views each role really renders (not redirected):', ROLES.map(r => `${r}=${direct[r].size}`).join(' '), '| redirected renders (disallowed pairs, only checked for no-throw):', ROLES.map(r => `${r}=${redirected[r]}`).join(' '));
console.log('views:', VIEWS.join(' '));
process.exit(bad ? 1 : 0);
