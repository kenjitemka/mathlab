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
// ---- Step 11 markup audit: a tiny tag walker (no DOM in the stub). Returns problems found in one rendered screen. ----
const VOID = new Set(['input', 'br', 'img', 'hr', 'meta', 'link', 'path', 'circle', 'rect', 'line', 'ellipse', 'polygon', 'polyline', 'use', 'stop']);
function audit(html, opts) {
  opts = opts || {}; const probs = [], stack = [], re = /<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>|([^<]+)/g; let m, h1 = 0, labelFor = new Set(), fields = [];
  const attr = (a, n) => { const x = new RegExp('(?:^|\\s)' + n + '(?:=(?:"([^"]*)"|\'([^\']*)\'|(\\S+)))?(?=\\s|$)').exec(a); return x ? (x[1] ?? x[2] ?? x[3] ?? '') : null; };
  const mark = (key) => stack.forEach(e => { e[key] = true; });
  while ((m = re.exec(html))) {
    if (m[5] !== undefined) { if (m[5].replace(/&\w+;|\s/g, '') && !stack.some(e => e.tag === 'svg' || e.hid)) mark('text'); continue; }
    const close = m[1] === '/', tag = m[2].toLowerCase(), a = m[3] || '';
    if (close) { let i = stack.length - 1; while (i >= 0 && stack[i].tag !== tag) i--; if (i < 0) continue; const e = stack[i]; stack.length = i;
      if (e.tag === 'button' || (e.tag === 'a' && e.href)) { if (!(e.label || e.text || e.named)) probs.push(tag + ' without an accessible name: ' + e.raw.slice(0, 70)); }
      if (e.title !== null && !(e.label || e.text || e.named || e.hid)) probs.push('title attribute is the only name: ' + e.raw.slice(0, 70));
      if (e.label || e.text) { /* propagate to parents is done by mark() */ } continue; }
    const hid = attr(a, 'aria-hidden') === 'true', e = { tag, raw: '<' + tag + a + '>', label: !!(attr(a, 'aria-label') || attr(a, 'aria-labelledby')), title: attr(a, 'title'), href: attr(a, 'href') !== null, hid: hid || stack.some(x => x.hid) };
    if (e.label && !e.hid) stack.forEach(x => { x.named = true; });
    if (tag === 'h1') h1++;
    if (tag === 'label') { const fo = attr(a, 'for'); if (fo) labelFor.add(fo); }
    if (/^(input|select|textarea)$/.test(tag) && !/type="?(hidden|checkbox|radio)/.test(a)) fields.push({ raw: e.raw, id: attr(a, 'id'), label: e.label || stack.some(x => x.tag === 'label') });
    const st = attr(a, 'style'); if (st && !stack.some(x => x.tag === 'svg') && tag !== 'svg' && !/class="[^"]*\bsw\b/.test(a) && /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(st)) probs.push('inline style with a hard-coded colour: ' + e.raw.slice(0, 80));
    if (!m[4] && !VOID.has(tag)) stack.push(e); else if (e.title !== null && !e.label && !e.hid && tag !== 'svg') probs.push('title attribute is the only name: ' + e.raw.slice(0, 70));
    if (VOID.has(tag) && /^(input)$/.test(tag) === false) { /* decorative void elements need nothing */ }
  }
  fields.forEach(x => { if (!(x.label || (x.id && labelFor.has(x.id)))) probs.push('form field without a label: ' + x.raw.slice(0, 70)); });
  if (!opts.noH1 && h1 !== 1) probs.push('expected exactly one h1, found ' + h1);
  return probs;
}
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
const EMOJI = /\p{Emoji_Presentation}|\uFE0F/u, escH = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const key = (fx, role, view, who) => `${fx}/${role}/${view}` + (who ? '#' + who : '');

function boot(fxJson, sess, hash, local) { // local: hostname localhost, so MP.dbg() exposes mem/st
  const clock = H.installDeterminism(7, H.NOW); const store = H.installStorage(); const dom = H.installDOM();
  delete globalThis.MP; H.loadFiles(H.ALL);
  const blob = JSON.parse(fxJson); if (sess) blob.sess = sess; store['mathchin.v1'] = H.signIn(JSON.stringify(blob));
  globalThis.location.hash = hash || ''; if (local) globalThis.location.hostname = 'localhost';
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
        { const nm = [...Object.values(blob.profs).map(x => x.name), ...(((blob.auth || {}).teachers) || []).map(x => x.name), (sess.name || '')].filter(x => typeof x === 'string' && x); let h2 = r.html + ((ctx.dom.els['#who'] || {}).innerHTML || '') + ((ctx.dom.els['#tabbar'] || {}).innerHTML || '') + ((ctx.dom.els['#nav'] || {}).innerHTML || ''); for (const n of nm) h2 = h2.split(n).join('').split(escH(n)).join(''); ok(!EMOJI.test(h2), `${k}${who ? '#' + who : ''} renders an emoji code point (use an inline SVG icon): ${(EMOJI.exec(h2) || [''])[0]}`); }
        { const pb = allowed(role, view) ? audit(r.html, { noH1: view === 'buddy' }) : []; /* buddy: the stub keeps the pet room in a sub-element (room-h) that is not part of #app.innerHTML; its h1s are asserted from the source below */ ok(pb.length === 0, `${k}${who ? '#' + who : ''} markup: ${pb.slice(0, 3).join(' | ')}`); }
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

// 4. Step 11: band class, one primary button, active-week block only on the journey, dialog contract, landmarks.
{
  const bandOf = (fx, id) => { const c = boot(fixtures.find(f => f[0] === fx)[1], { role: 'student', id, t: H.NOW }, '#home'); const r = render(c, 'home'); return { band: globalThis.document.documentElement.dataset.band, html: r.html, c }; };
  const cases = [['pets-full', 'p1x', 3, 'young'], ['class-of-5', 'p4x', 6, 'young'], ['pets-full', 'p3x', 7, 'teen'], ['pets-full', 'p6x', 12, 'teen']];
  for (const [fx, id, gr, want] of cases) {
    const b = bandOf(fx, id); ok(b.band === want, `grade ${gr}: html data-band is "${want}" (got "${b.band}")`);
    ok(!b.html.includes('data-block="active-weeks"') && !/Идэвхтэй долоо хоног/.test(b.html), `grade ${gr}: no active-week text at all on the home screen`);
    if (want === 'young') ok(b.html.indexOf('class="btn pri') > 0 && b.html.indexOf('class="btn pri') < b.html.indexOf('href="#buddy"'), `grade ${gr}: the primary button comes before the pet row in DOM order`);
    { const lv = render(b.c, 'learn'); const h = lv.html || ''; ok(!/class="mbar"|Энэ долоо хоног <b|Өнөөдөр <b class="mn">|class="pts"|snd-b|mini-pet|class="lv-step"|class="eyebrow"|class="prog"/.test(h), `grade ${gr}: the practice screen shows no points, minutes, sound, pet, level chips, meta line or percent bar`); }
    ok(!/\/ 3 өдөр|\/ 1 сэдэв/.test(b.html), `grade ${gr}: no "a / 3" week progress on home`);
    ok(b.html.includes(gr <= 6 ? 'Өнөөдрийн зорилго' : 'Энэ долоо хоногийн минут'), `grade ${gr}: home header shows ${gr <= 6 ? "today's goal" : 'weekly minutes'}`);
    ok((b.html.match(/class="btn pri/g) || []).length === 1, `grade ${gr}: exactly one primary (yellow) button on home`);
    ok(want === 'young' ? b.html.includes('href="#buddy"') : !b.html.includes('href="#buddy"'), `grade ${gr}: pet card on home only for the young band`);
    const m = render(b.c, 'month'); ok(m.html && m.html.includes('data-block="active-weeks"'), `grade ${gr}: the active-week block is on the journey screen`);
  }
  { const bl = JSON.parse(fixtures.find(f => f[0] === 'pets-full')[1]); bl.profs.p3x.gon = true; const c = boot(JSON.stringify(bl), { role: 'student', id: 'p3x', t: H.NOW }, '#home'); const r = render(c, 'home'); ok(!r.html.includes('href="#buddy"') && !/pet-row|buddy adopt|class="pr-pet"/.test(r.html), 'grade 7 with games switched on: still no pet on home (phase 4: the room stays in the menu)'); }
  { const c = boot(fixtures.find(f => f[0] === 'class-of-5')[1], { role: 'teacher', id: null, t: H.NOW, name: 'Багш' }, '#teacher'); render(c, 'home'); ok(globalThis.document.documentElement.dataset.band === '', 'non-student roles carry no band'); }
  ok(/role="dialog" aria-modal="true"/.test(appSrc) && /e\.key === 'Escape'/.test(appSrc) && /e\.key !== 'Tab'/.test(appSrc) && /aria-label="Хаах"/.test(appSrc), 'dialog(): labelled, Escape closes, Tab is trapped, has a close button');
  const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ok(/<html lang="mn"/.test(idx) && /<header>/.test(idx) && /<nav id="nav" aria-label=/.test(idx) && /<main id="app"/.test(idx) && /<nav id="tabbar" aria-label=/.test(idx), 'index.html keeps the landmarks: banner, main, two labelled navs');
  ok((appSrc.match(/<h1[ >][^`]*\$\{esc\(pt\.name\)\}/g) || []).length === 1 && /<h1>\$\{sw \? 'Өөр тамагочи сонгох'/.test(appSrc), 'pet room: one h1 for the pet (or the adopt screen)');
  ok(!EMOJI.test(appSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), 'js/app.js contains no emoji code points (icons are inline SVG)');
  ok(/'role', 'status'/.test(appSrc) && /aria-live="polite"/.test(appSrc), 'toast and answer feedback are live regions');
  ok(audit('<button class="x"><svg></svg></button>', { noH1: true }).length === 1 && audit('<button aria-label="x"></button>', { noH1: true }).length === 0 && audit('<i title="t"></i>', { noH1: true }).length === 1 && audit('<p style="color:#fff">a</p>', { noH1: true }).length === 1 && audit('<input id="a">', { noH1: true }).length === 1, 'audit(): catches unnamed buttons, title-only names, hard-coded inline colours and unlabelled fields');
}

// 4m. Mixed review «Холимог давтлага» end to end: entry card on home, a run of 9 items (3 per skill) without hints, results applied once.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]), p = mp.profs.p1x, D = 864e5;
  ['g7_eq', 'g6_ratio', 'g7_int'].forEach(id => { p.sk[id] = Object.assign({ st: 'ok', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: H.NOW + D, k: {}, mast: 0, pk: 0.9, nl: 0 }, { okT: H.NOW - 2 * D }); });
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const click = a => (c.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: { a } } : null) }, preventDefault() { } }));
  let r = render(c, 'home'); ok(!r.err && /data-h="mix"/.test(r.html) && /Холимог давтлага/.test(r.html), 'mix: home shows the entry card when 3 skills are proficient for a day');
  r = render(c, 'mix'); ok(!r.err && /Холимог давтлага · 1\/9/.test(r.html) && !/E\.mpct|% эзэмшил/.test(r.html), 'mix: run starts at item 1/9 ' + (r.err ? r.err.message : ''));
  let n = 0; for (let i = 0; i < 9; i++) { click('idk'); n += /Энэ бодлогын бодолтыг харъя/.test(c.dom.els['#fb'] ? c.dom.els['#fb'].innerHTML : '') ? 1 : 0; click('next'); }
  const html = c.dom.app().innerHTML, st = JSON.parse(c.store['mathchin.v1']), q = st && st.profs.p1x;
  ok(/Холимог давтлага дууслаа/.test(html) && n === 9, `mix: nine final answers, then the result card (${n})`);
  ok(q && q.mix && q.mix.done && q.mix.r.join('') === '000000000' && [...new Set(q.mix.q.map(x => x[0]))].every(id => q.sk[id].st === 'learn' && q.sk[id].lv === 3), 'mix: 0/3 on each proficient (or diagnostic-solid) skill -> back to Хүнд practice, saved');
  r = render(c, 'home'); ok(!r.err && !/data-h="mix"/.test(r.html), 'mix: once a day, no entry card after the run');
  r = render(c, 'mix'); ok(!r.err && /хийгдсэн|дууслаа/.test(c.dom.app().innerHTML), 'mix: reopening today shows that it is done'); }

// 4n. Mixed review that crosses midnight (cto-engine.md M1): the next item judges the answered ones and shows that result.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]), p = mp.profs.p1x, D = 864e5;
  ['g7_eq', 'g6_ratio', 'g7_int'].forEach(id => { p.sk[id] = Object.assign({ st: 'ok', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: H.NOW + D, k: {}, mast: 0, pk: 0.9, nl: 0 }, { okT: H.NOW - 2 * D }); });
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const click = a => (c.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: { a } } : null) }, preventDefault() { } }));
  let r = render(c, 'mix'); for (let i = 0; i < 3; i++) { click('idk'); if (i < 2) click('next'); }
  c.clock.t += D; click('next'); const html = c.dom.app().innerHTML, q = JSON.parse(c.store['mathchin.v1']).profs.p1x;
  const cnt = {}; q.mix.q.slice(0, 3).forEach(([id]) => { cnt[id] = (cnt[id] || 0) + 1; }); const two = Object.keys(cnt).filter(id => cnt[id] === 2);
  ok(!r.err && /Өмнөх холимог давтлагын дүн/.test(html) && q.mix.done && q.mix.r.length === 3 && two.every(id => q.sk[id].st === 'learn'), `mix across midnight: 3 answered items judged, result shown (${two.length} dropped)`); }
// 4o. A correct answer that ends in a level reset (cto-engine.md L4) is shown as correct, not as a solution walk-through.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]); const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const click = a => (c.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: { a } } : null) }, preventDefault() { } }));
  const r = render(c, 'learn'), E = globalThis.MP.E, orig = E.answer, ck = globalThis.MP.check; E.answer = () => ({ act: 'reset', solved: true, pts: 5, k: 'unk', down: 'g6_eq', lesson: 'g6_eq' }); globalThis.MP.check = () => ({ ok: true });
  click('submit'); E.answer = orig; globalThis.MP.check = ck; const fb = (c.dom.els['#fb'] || {}).innerHTML || '';
  const stx = (c.dom.els['#stx'] || {}).innerHTML || '';
  ok(!r.err && /<b>Зөв!<\/b>/.test(fb) && !/Энэ бодлогын бодолтыг харъя/.test(fb + stx) && /g6_eq|суурь сэдэв/.test(stx), 'reset after a correct answer: «Зөв!», no solution walk-through'); }

// 5m. Practice header: the exact counter from E.need in grade-dependent words, no BKT % for the student, hint pre-warning.
for (const [gr, re] of [[7, /(Дунд шат|Хүнд шат|Чадварлаг) хүртэл: \d+ зөв/], [5, /Өөрөө зөв бодсон дахиад \d+ бодлого → (Дунд шат|Хүнд шат|Чадварлаг)/]]) {
  const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]); mp.profs.p1x.gr = gr;
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home'); const r = render(c, 'learn');
  ok(!r.err && re.test(r.html) && !/% эзэмшил|class="errs"/.test(r.html) && /id="hw"/.test(r.html), `learn header for grade ${gr}: counter ${re}, no %, hint pre-warning ${r.err ? r.err.message : ''}`); }

// 5n. The hint pre-warning goes away once the child has answered or asked for help (it stays only before the first attempt).
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]); const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const click = a => (c.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: { a } } : null) }, preventDefault() { } }));
  const r = render(c, 'learn'), hw0 = c.dom.app().querySelector('#hw'), ck = globalThis.MP.check; globalThis.MP.check = () => ({ ok: false }); click('submit'); globalThis.MP.check = ck; const hw = c.dom.app().querySelector('#hw');
  ok(!r.err && hw0 && (!hw || hw.hidden || hw.isConnected === false || hw._removed), `hint pre-warning is gone after the first answer (${hw ? 'still shown' : 'removed'})`); }

// 6m. Khan UI pass: one mastery number, new practice header and action bar, figure labels, teacher cards and grid.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]);
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const num = h => (/<p class="mcount"><b>([^<]+)<\/b>/.exec(h) || [])[1]; const a = render(c, 'home'), b = render(c, 'path');
  const gm = (/id="g-meta"><b>(\d+)<\/b> сэдэв · <b>(\d+)<\/b>/.exec(b.html) || []).slice(1); ok(!a.err && !b.err && num(a.html) && num(a.html) === `${gm[1]} / ${gm[0]}`, `home and the grade page show the same mastery number (${num(a.html)} / ${gm.join(',')})`);
  ok(!/class="sq l\d[^>]*><\/i>/.test(b.html.replace(/aria-hidden="true"/g, '')) || /role="img" aria-label="[^"]+: [^"]+"/.test(b.html), 'path: mastery icons carry a topic and a state label');
  ok(!/yl-now|tag l">Одоо ангид/.test(b.html) && />Одоо</.test(b.html), 'path: «Одоо» is a word, not a red marker');
  // Phase 3 layout (spec §3.4): the one primary «Шалгах» sits in the bottom bar (#btns) after the #fb status box and the quiet
  // «Мэдэхгүй»; «Зөвлөгөө» and «Жишээ үзэх» links are gone (a miss offers the first step, a second miss the worked example).
  const L = render(c, 'learn'), bar = L.html.slice(L.html.indexOf('id="abar"'));
  ok(!L.err && /<span id="btns"><button class="btn pri" data-a="submit" id="nx">Шалгах<\/button><\/span>/.test(bar) && (L.html.match(/data-a="submit"/g) || []).length === 1 && !/data-a="hint"|data-a="exv"/.test(L.html), 'practice: one primary (Шалгах) in the bar, no hint or example links');
  ok(bar.indexOf('id="fb"') > 0 && bar.indexOf('id="fb"') < bar.indexOf('id="btns"') && !/snd-b|class="mbar"|class="errs"|mst-w/.test(L.html), 'practice: feedback box in the bar; sound, month bar and error dots are not in the header');
  ok(/<button class="ex-skip" type="button" data-a="idk"[^>]*>Мэдэхгүй<\/button>/.test(bar), 'practice: «Мэдэхгүй» is a quiet button in the bar');
  const click = (c2, a2) => (c2.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: { a: a2 } } : null) }, preventDefault() { } }));
  const log0 = JSON.parse(c.store['mathchin.v1']).profs.p1x.log.length;
  click(c, 'idk'); const stx = (c.dom.els['#stx'] || {}).innerHTML || '';
  ok(/<p class="n">Алхам 1 \/ \d+<\/p>/.test(stx) && JSON.parse(c.store['mathchin.v1']).profs.p1x.log.length === log0, 'practice: «Мэдэхгүй» opens step 1 of N in the column and logs nothing (' + stx.slice(0, 60) + ')');
  // Every figure of a sampled problem is a labelled image.
  const E = globalThis.MP.E, ids = globalThis.MP.skills.filter(k => [1, 2, 3].some(lv => E.bank(k.id, lv).some(p => p.fig))).map(k => k.id); let seen = 0, bad2 = [];
  for (const id of ids.filter((_, i) => i % 3 === 0)) { const mp2 = JSON.parse(JSON.stringify(mp)); const pp = mp2.profs.p1x; pp.cur = id; pp.sk[id] = pp.sk[id] || { st: 'learn', lv: 1, run: 0, err: 0, n: 0, ok: 0, fails: 0, box: 0, due: 0, k: {}, mast: 0, pk: 0.3, nl: 0 };
    const c3 = boot(JSON.stringify(mp2), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
    for (let t = 0; t < 6; t++) { const r = render(c3, 'learn'); if (r.err) { bad2.push(id + ': ' + r.err.message); break; } const m = /<div class="fig"[^>]*>/.exec(r.html); if (m) { seen++; if (!/role="img" aria-label="[^"]+"/.test(m[0])) bad2.push(id); break; } } }
  ok(seen > 5 && bad2.length === 0, `figures: ${seen} sampled problems have role=img and a non-empty aria-label (${bad2.slice(0, 3)})`); }
{ const c = boot(fixtures.find(f => f[0] === 'class-of-5')[1], { role: 'teacher', name: 'Багш', t: H.NOW }, '#home'); const r = render(c, 'teacher'); const n = Object.keys(JSON.parse(fixtures.find(f => f[0] === 'class-of-5')[1]).profs).length;
  ok(!r.err && (r.html.match(/<article class="st-card/g) || []).length === n && /class="card scroll t-wide"/.test(r.html), `teacher: ${n} phone cards beside the wide table`);
  ok(/class="mgrid"/.test(r.html) && !/class="mgrid stack"|class="stack mgrid"/.test(r.html) && /<button class="mg-c" data-a="cell"[^>]*><i class="sq mi l\d" role="img" aria-label="[^"]+: [^"]+/.test(r.html), 'teacher: student x topic grid with labelled, tappable cells');
  ok(!/tag gap[^>]*var\(--red|--red/.test(r.html), 'teacher: no red in the markup'); }

// 7m. Answer keypad (plan step 7, decisions.md C): parse cases, equal-value forms are a format nudge, the pad on touch screens.
{ const mp = fixtures.find(f => f[0] === 'mid-practice')[1]; boot(mp, { role: 'student', id: 'p1x', t: H.NOW }, '#home'); const MPc = globalThis.MP, v = s => MPc.pval(MPc.parse(s));
  ok(v('−6') === -6 && v('-6') === -6 && v('2,5') === 2.5 && v('2.5') === 2.5 && v('1/2') === 0.5 && v('1 1/2') === 1.5 && v('−1 1/2') === -1.5 && v(' 3 / 4 ') === 0.75, 'parse: −6, 2,5, 2.5, 1/2, 1 1/2, −1 1/2');
  const num = { type: 'num', ans: 2.5 }, fr = { type: 'frac', ans: [1, 2] }, mx = { type: 'frac', ans: [3, 2], form: 'mixed' }, im = { type: 'frac', ans: [3, 2], form: 'improper' }, fo = { type: 'frac', ans: [1, 2], fracOnly: true };
  ok(MPc.check(num, '2,5').ok && MPc.check(num, '5/2').ok && MPc.check({ type: 'num', ans: -6 }, '−6').ok && MPc.check(fr, '1/2').ok && MPc.check(mx, '1 1/2').ok, 'check: comma decimal, minus sign, fraction and mixed number accepted');
  const nudge = r => r.bad === true && typeof r.msg === 'string' && r.msg.length > 10;
  ok(MPc.check(fr, '2/4').ok === true && /1\/2/.test(MPc.check(fr, '2/4').nudge || '') && nudge(MPc.check(mx, '3/2')) && nudge(MPc.check(im, '1 1/2')) && nudge(MPc.check(fo, '0,5')), 'check: an unreduced fraction is right with a reduce note (Step 7); a value in the wrong asked form is a format nudge, not a miss');
  ok(MPc.check(fr, '1/3').ok === false && !MPc.check(fr, '1/3').bad, 'check: a different value is still a miss'); }
for (const coarse of [true, false]) {
  const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]); const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home');
  const mm = globalThis.matchMedia; globalThis.matchMedia = q => ({ matches: coarse && /pointer:\s*coarse/.test(q), addEventListener() { } });
  let r = null, n = 0; for (let t = 0; t < 12 && n < 1; t++) { r = render(c, 'learn'); if (/<input class="in"/.test(r.html)) n++; } globalThis.matchMedia = mm;
  if (!n) { ok(false, 'keypad: no typed-answer item found'); continue; }
  // Merged pad (decisions.md): one on-screen pad (Step 7 .apad: «−», «,», stacked fractions) shown by default on touch screens.
  const keys = (r.html.match(/<button type="button" class="apk[^"]*" data-pk="[^"]*" aria-label="[^"]+" tabindex="-1">/g) || []).length;
  if (coarse) ok(/<div class="apad" role="group" aria-label="Тооны самбар">/.test(r.html) && keys >= 11 && ['0', '9', 'back'].every(k => r.html.includes(`data-pk="${k}"`)), `keypad on a touch screen: shown, labelled keys (${keys})`);
  else ok(/<div class="apad" role="group" aria-label="Тооны самбар" hidden>/.test(r.html) && /data-pk="tg">Тоон самбар гаргах</.test(r.html), 'keypad: hidden with a fine pointer, one tap to show it');
}
// 8m. Screenshot polish: one yellow hero on home (the next step), and nothing hides behind the sticky action bar.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]), p = mp.profs.p1x, D = 864e5;
  ['g7_eq', 'g6_ratio', 'g7_int'].forEach(id => { p.sk[id] = Object.assign({ st: 'ok', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: H.NOW + D, k: {}, mast: 0, pk: 0.9, nl: 0 }, { okT: H.NOW - 2 * D }); });
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home'); const r = render(c, 'home');
  ok(!r.err && (r.html.match(/class="btn pri[ "]/g) || []).length === 1 && /class="btn pri blk" data-a="learn"/.test(r.html) && /class="btn o" data-a="go" data-h="mix"/.test(r.html), 'home: «Эхлэх» of the next step is the only primary; the mix button is outline');
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  ok(/html:has\(body\[data-role=student\] \.p1\)\{scroll-padding-bottom:calc\(84px \+ env\(safe-area-inset-bottom\)\)\}/.test(css), 'practice: on phones, scroll padding keeps fields and feedback clear of the tab bar'); }
// 9m. Redesign phase 2: one «Анги» page (spec-final §3.3). #path, #map and #grade all land on it; its numbers are
// E.gradeProg's; the legend is shown once; the current unit is open on a phone, every unit on a wide screen.
{ const cj = fixtures.find(f => f[0] === 'class-of-5')[1];
  const clickD = (c, ds) => (c.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: ds } : null) }, preventDefault() { } }));
  const c = boot(cj, { role: 'student', id: 'p1x', t: H.NOW }, '#home'); const E = globalThis.MP.E, p = E.load().profs.p1x, gp = E.gradeProg(p), okN = gp.prof + gp.mast + gp.dp;
  const homeN = (/<p class="mcount"><b>([^<]+)<\/b>/.exec(render(c, 'home').html) || [])[1];
  const R = {}; for (const v of ['path', 'map', 'grade']) { R[v] = render(c, v); ok(!R[v].err && globalThis.location.hash === '#' + v && /<div class="grade"/.test(R[v].html) && (R[v].html.match(/<h1/g) || []).length === 1, `grade page: #${v} renders the «Анги» page (${R[v].err ? R[v].err.message : globalThis.location.hash})`); }
  ok(R.path.html === R.map.html && R.map.html === R.grade.html, 'grade page: #path, #map and #grade show the same page for a student');
  const h = R.path.html, meta = /id="g-meta"><b>(\d+)<\/b> сэдэв · <b>(\d+)<\/b>/.exec(h) || [];
  ok(+meta[1] === gp.n && +meta[2] === okN && homeN === `${okN} / ${gp.n}`, `grade page: the counts are E.gradeProg's (${meta[1]}/${meta[2]} vs ${gp.n}/${okN}, home ${homeN})`);
  const rows = [...h.matchAll(/<div class="g-yrow( low)?" role="img" aria-label="[^"]*: (\d+) сэдвээс (\d+) Чадварлаг/g)];
  ok(rows.filter(m => !m[1]).reduce((a, m) => a + +m[2], 0) === gp.n && rows.filter(m => !m[1]).reduce((a, m) => a + +m[3], 0) === okN, 'grade page: year-grid rows add up to the grade counts');
  ok((h.match(/class="sq mi ysq l\d/g) || []).length === rows.reduce((a, m) => a + +m[2], 0), 'grade page: one level mark per topic in the year grid');
  ok((h.match(/class="mleg"/g) || []).length === 1, 'grade page: the level legend is shown once');
  ok((h.match(/class="btn pri/g) || []).length === 1 && /class="btn pri blk" data-a="learn" data-id="[^"]+">Үргэлжлүүлье/.test(h), 'grade page: one green «Үргэлжлүүлье»');
  const ups = [...h.matchAll(/<details class="g-up( cur)?" id="u-[^"]+" data-u="[^"]+"( open)?>/g)];
  ok(ups.length >= 2 && ups.filter(m => m[1]).length === 1 && ups.every(m => !!m[1] === !!m[2]), 'grade page (phone): only the current unit is open');
  ok(/aria-current="true"[^>]*>|<button class="g-un" data-a="unit" data-u="[^"]+" aria-current="true"/.test(h), 'grade page: the current unit is marked in the unit list');
  ok(/<button class="g-it" data-a="les" data-id="[^"]+"><span class="ty">/.test(h) && /<button class="g-it" data-a="learn"/.test(h) && !/Сорилт<small>/.test(h), 'grade page: topic rows «Ойлгоё» and «Дасгал» (no per-topic «Сорилт»: the app has none)');
  // Keyboard order: unit list -> next card -> unit panels; no positive tabindex.
  const iU = h.indexOf('data-a="unit"'), iN = h.indexOf('class="btn pri'), iP = h.indexOf('<details class="g-up');
  ok(iU >= 0 && iU < iN && iN < iP && !/tabindex="[1-9]/.test(h), 'grade page: DOM (tab) order is unit list, next card, unit panels');
  // Accordion state lives in mem only: opening a unit from the list keeps it open on the next render, nothing is saved.
  const before = c.store['mathchin.v1'], other = ups.find(m => !m[1])[0].match(/data-u="([^"]+)"/)[1];
  clickD(c, { a: 'unit', u: other }); const h2 = render(c, 'path').html;
  ok(new RegExp(`data-u="${other}" open>`).test(h2) && c.store['mathchin.v1'] === before && /mem\.gOpen/.test(appSrc), 'grade page: an opened unit stays open (mem only, nothing saved)');
  // Wide screen: every unit is open.
  const c2 = boot(cj, { role: 'student', id: 'p1x', t: H.NOW }, '#home'), mm = globalThis.matchMedia; globalThis.matchMedia = q => ({ matches: /min-width:\s*1024px/.test(q), addEventListener() { } });
  const hw = render(c2, 'path').html; globalThis.matchMedia = mm;
  const upw = [...hw.matchAll(/<details class="g-up[^"]*" id="u-[^"]+" data-u="[^"]+"( open)?>/g)]; ok(upw.length && upw.every(m => m[1]), 'grade page (wide): every unit is open');
  // Teacher, parent and guest: grade chips use mem.mapG only; no profile is created and no practice button is shown.
  const t = boot(cj, { role: 'teacher', name: 'Багш', t: H.NOW }, '#home'); const nP = Object.keys(JSON.parse(t.store['mathchin.v1']).profs).length;
  let r = render(t, 'map'); ok(!r.err && /<div class="grade"/.test(r.html) && /data-a="g" data-g="7"/.test(r.html) && /Хөтөлбөрийн дэлгэрэнгүй/.test(r.html) && !/class="btn pri/.test(r.html), 'grade page (teacher): grade chips, curriculum details, no green button');
  clickD(t, { a: 'g', g: '7' }); r = render(t, 'path');
  ok(!r.err && globalThis.location.hash === '#path' && /<h1 class="h-page">7-р анги/.test(r.html) && /mem\.mapG = \+b\.dataset\.g/.test(appSrc) && Object.keys(JSON.parse(t.store['mathchin.v1']).profs).length === nP, 'grade page (teacher): #path works, switching grade sets mem.mapG only');
  const g0 = boot(cj, null, '#home'); r = render(g0, 'path'); ok(!r.err && globalThis.location.hash === '#path' && /<div class="grade"/.test(r.html), 'grade page (guest): #path lands on the grade page');
  const pa = boot(cj, { role: 'parent', id: 'p1x', t: H.NOW }, '#home'); r = render(pa, 'grade'); ok(!r.err && /<h1 class="h-page">4-р анги/.test(r.html) && /id="g-meta"><b>\d+<\/b> сэдэв · <b>\d+<\/b>/.test(r.html) && !/class="btn pri/.test(r.html), 'grade page (parent): the child\'s grade and counts, no practice button');
  ok(!/classList\.toggle\('solo'|act\.mapAll/.test(appSrc), 'grade page: the old strand-column «solo» map is gone'); }
// 10m. Promo months are Ulaanbaatar months (CTO merge fix): the first «Сар» option of the admin promo form is E.monthKey(),
// whatever the device's time zone. new Date(y, m, 1) in Seoul is 23:00 of the previous day in Ulaanbaatar.
for (const tz of ['Asia/Seoul', 'Asia/Ulaanbaatar']) for (const t of [H.NOW, Date.UTC(2026, 11, 31, 16, 30), Date.UTC(2027, 0, 31, 15, 30)]) {
  process.env.TZ = tz; const c = boot(fixtures.find(f => f[0] === 'class-of-5')[1], { role: 'admin', t: H.NOW }, '#home'); c.clock.t = t;
  const r = render(c, 'admin'), sel = /<select id="pnm">([\s\S]*?)<\/select>/.exec(r.html || ''), first = sel && (/<option value="([^"]+)"/.exec(sel[1]) || [])[1];
  const vals = sel ? [...sel[1].matchAll(/<option value="([^"]+)"/g)].map(m => m[1]) : [], mk = globalThis.MP.E.monthKey();
  ok(!r.err && first === mk && vals.length === 3 && vals.every((v, i) => !i || v > vals[i - 1]), `promo months in ${tz} at ${new Date(t).toISOString()}: first option ${first} === E.monthKey() ${mk}, then ${vals.slice(1)}`);
}
process.env.TZ = 'Asia/Ulaanbaatar';
// 9. Redesign phase 4: landing, grade chip without a profile, home hero = grade page, teen home without a pet, stale copy.
{ const guest = name => { const b = JSON.parse(fixtures.find(f => f[0] === name)[1]); delete b.sess; return JSON.stringify(b); };
  const clickC = (c, a, ds) => (c.dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: Object.assign({ a }, ds || {}) } : null) }, preventDefault() { } }));
  const memOf = () => globalThis.MP.dbg().mem;
  for (const fx of ['fresh', 'class-of-5']) {
    const c = boot(guest(fx), null, '#home', true), r = render(c, 'home'), h = r.html || '';
    const rows = [...h.matchAll(/<li><a class="ld-r( pri)?" href="#in-(student|parent|teacher)">/g)].map(m => [m[2], !!m[1]]);
    ok(!r.err && rows.length === 3 && rows.map(x => x[0]).join() === 'student,parent,teacher', `${fx} landing: three role rows student, parent, teacher (${rows.map(x => x[0])})`);
    ok(rows.filter(x => x[1]).length === 1 && rows[0][1] && (h.match(/class="btn pri/g) || []).length === 0, `${fx} landing: one green action, the student row`);
    ok(/<a href="#in-admin">Админ<\/a>/.test(h), `${fx} landing: the quiet «Админ» link to #in-admin stays`);
    ok(!/сарын аялал/.test(h) && /өдрийн 20–30 бодлогын зорилг/.test(h), `${fx} landing: parent row names the daily 20-30 goal, not a monthly journey`);
    ok([3, 4, 5, 6, 7, 8, 9, 10, 11, 12].every(g => h.includes(`data-a="lg" data-g="${g}"`)), `${fx} landing: grade chips 3-12`);
    ok(!/class="pet|pet-row|class="pr-pet"/.test(h) && audit(h).length === 0, `${fx} landing: no pet, markup audit clean (${audit(h).slice(0, 2)})`);
    const st0 = JSON.stringify(c.store), profs0 = Object.keys(JSON.parse(c.store['mathchin.v1']).profs || {}).length;
    clickC(c, 'lg', { g: '7' });
    ok(memOf().mapG === 7 && /^#?path$/.test(globalThis.location.hash), `${fx} grade chip: sets mem.mapG and opens the grade page (${memOf().mapG}, ${globalThis.location.hash})`);
    const g = render(c, 'path'); ok(!g.err && /7-р анги · Математик/.test(g.html) && /aria-pressed="true" data-a="g" data-g="7"/.test(g.html), `${fx} grade chip: the grade page shows grade 7`);
    ok(JSON.stringify(c.store) === st0 && Object.keys(JSON.parse(c.store['mathchin.v1']).profs || {}).length === profs0, `${fx} grade chip: nothing saved, no guest profile`);
    clickC(c, 'lg', { g: '99' }); ok(memOf().mapG === 7, `${fx} grade chip: an unknown grade is ignored`);
  }
  // The home hero and the grade page's next card come from one function: same label, topic, sentence and button.
  const card = h => { const m = /<section class="(?:h-next|g-next) card"[^>]*>([\s\S]*?)<\/section>/.exec(h || ''); return m ? m[1] : null; };
  let compared = 0;
  for (const [fx, json] of fixtures) { const pids = Object.keys(JSON.parse(json).profs || {});
    for (const id of pids) { const c = boot(json, { role: 'student', id, t: H.NOW }, '#home'), a = render(c, 'home'), b = render(c, 'path');
      if (a.err || b.err || globalThis.location.hash !== '#path') continue; const x = card(a.html), y = card(b.html);
      ok(x && y && x === y, `${fx}/${id}: home hero = grade page next card\n  home: ${String(x).slice(0, 160)}\n  path: ${String(y).slice(0, 160)}`); compared++; } }
  ok(compared >= 10, `home hero compared with the grade page for ${compared} students`);
  { const b = JSON.parse(fixtures.find(f => f[0] === 'class-of-5')[1]); b.profs.p1x.cur = 'g4_dec'; delete b.profs.p1x.sk.g4_dec; b.profs.p1x.log = (b.profs.p1x.log || []).filter(l => l.id !== 'g4_dec');
    const c = boot(JSON.stringify(b), { role: 'student', id: 'p1x', t: H.NOW }, '#home'), h = render(c, 'home').html || '';
    ok(/<h2 id="g-nx">Аравтын бутархай/.test(h) && /data-a="les" data-id="g4_dec">Эхэлье/.test(h) && /4 алхамтай «Ойлгоё»/.test(h), 'home: a new topic with a short lesson starts with «Ойлгоё» (Эхэлье)'); }
  { const c = boot(fixtures.find(f => f[0] === 'mid-practice')[1], { role: 'student', id: 'p1x', t: H.NOW }, '#home'), h = render(c, 'home').html || '';
    ok(/<section class="h-rec"/.test(h) && /class="h-ri" type="button" data-a="learn"/.test(h) && /class="mch"><i class="sq l\d"/.test(h.slice(h.indexOf('h-rec'))), 'home: recent topics with level marks'); }
  // Teen home: no pet at all (games on or off), denser card set, plainer words.
  for (const [id, gon] of [['p3x', false], ['p3x', true], ['p6x', true]]) {
    const b = JSON.parse(fixtures.find(f => f[0] === 'pets-full')[1]); b.profs[id].gon = gon;
    const c = boot(JSON.stringify(b), { role: 'student', id, t: H.NOW }, '#home'); const P = globalThis.MP.Pet, v0 = P.view, s0 = P.svg; let n = 0; P.view = function () { n++; return v0.apply(this, arguments); }; P.svg = function () { n++; return s0.apply(this, arguments); };
    const h = render(c, 'home').html || ''; P.view = v0; P.svg = s0;
    ok(n === 0 && !/href="#buddy"|pet-row|buddy adopt/.test(h) && /class="dash home2 teen"/.test(h), `teen ${id} (games ${gon ? 'on' : 'off'}): home draws no pet (${n} pet renders)`);
    ok(!/Үргэлжлүүлье|Эхэлье|!<\/b>|Тоолъё/.test(card(h) || ''), `teen ${id}: hero uses plain words («Үргэлжлүүлэх»)`); }
  { const b = JSON.parse(fixtures.find(f => f[0] === 'pets-full')[1]); const c = boot(JSON.stringify(b), { role: 'student', id: 'p1x', t: H.NOW }, '#home'); const h = render(c, 'home').html || '';
    ok(/href="#buddy"/.test(h) && /class="dash home2"/.test(h), 'grade 3 home keeps the pet card'); }
  // Stale copy (task): no monthly journey for parents, no «3 mistakes -> straight to Хялбар» rule anywhere.
  const all = ['js/app.js', 'index.html', 'arga-zui.html', 'README.md'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  ok(!/сарын аялал/.test(all) && !/3 алдвал онолын хичээл|3 алдаа гарвал анхдагч|3 удаа алдвал<\/b> тухайн|3 алдаа бол Хялбар түвшин|3 алдаа → Хялбар/.test(all), 'stale copy is gone (сарын аялал, 3 алдвал → Хялбар)');
  // Practice: an empty «Шалгах» is aria-disabled (set at run time; the markup stays one plain button).
  ok(/if \(empty && !it\.done\) b\.setAttribute\('aria-disabled', 'true'\)/.test(appSrc) && /\.btn\.pri\[aria-disabled=true\]/.test(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')), 'practice: empty «Шалгах» gets aria-disabled and a disabled look'); }

// Practice on a phone (release review): tapping «Шалгах» while the OS keyboard is up blurs the input first. kb-up must stay
// until the tap's click has run, or the bar jumps from the flow back to the bottom edge under the finger and the tap is lost.
{ const c = boot(fixtures.find(f => f[0] === 'mid-practice')[1], { role: 'student', id: 'p1x', t: H.NOW }, '#home'), L = c.dom.listeners, g = globalThis;
  const cls = new Set(), q = []; const body = g.document.body;
  body.classList = { add: k => cls.add(k), remove: k => cls.delete(k), toggle: (k, on) => (on ? cls.add(k) : cls.delete(k)), contains: k => cls.has(k) };
  body.getAttribute = k => (k === 'data-prac' ? '' : null); g.matchMedia = () => ({ matches: true, addEventListener() { } });
  g.requestAnimationFrame = f => (q.push(f), 1); g.setTimeout = f => (q.push(f), 1);
  const flush = () => { for (let i = 0; i < 20 && q.length; i++) q.splice(0).forEach(f => f()); };
  const input = { matches: () => true, getAttribute: () => null, closest: () => null };
  const input2 = { matches: () => true, getAttribute: () => null, closest: () => null };
  const btn = { matches: () => false, getAttribute: () => null, closest: s => (/\.abar/.test(s) ? btn : null) };
  const fire = (t, e) => (L['doc:' + t] || []).forEach(f => { try { f(Object.assign({ preventDefault() { } }, e)); } catch (err) { /* other click handlers need a real DOM */ } });
  const focus = el => { const was = g.document.activeElement; g.document.activeElement = body; if (was) fire('focusout', { target: was, relatedTarget: el }); g.document.activeElement = el; fire('focusin', { target: el }); };
  ok(!!(L['doc:focusout'] && L['doc:pointerdown']), 'kb-up: focusout and pointerdown are handled');
  focus(input); ok(cls.has('kb-up'), 'kb-up: on when a typing input gets focus on a touch screen');
  fire('pointerdown', { target: btn }); g.document.activeElement = body; fire('focusout', { target: input, relatedTarget: null }); flush();
  ok(cls.has('kb-up'), 'kb-up: a press on the action bar keeps the bar in place while the input blurs');
  fire('click', { target: btn }); flush(); ok(!cls.has('kb-up'), 'kb-up: removed after the bar\'s click has run');
  focus(input); fire('pointerdown', { target: body }); g.document.activeElement = body; fire('focusout', { target: input, relatedTarget: null }); flush();
  ok(!cls.has('kb-up'), 'kb-up: removed when focus leaves to the page');
  focus(input); focus(input2); flush(); ok(cls.has('kb-up'), 'kb-up: kept when focus moves to the next input');
  g.document.activeElement = undefined; }

// A child reads «+» as adding: the student's home and grade page say «сэдэв Чадварлаг болсон»; parents keep «Чадварлаг+».
{ const json = fixtures.find(f => f[0] === 'mid-practice')[1];
  const c = boot(json, { role: 'student', id: 'p1x', t: H.NOW }, '#home'), h = (render(c, 'home').html || '') + (render(c, 'path').html || '');
  ok(!/Чадварлаг\+/.test(h) && /сэдэв Чадварлаг болсон/.test(h), 'student: «сэдэв Чадварлаг болсон», never «Чадварлаг+»');
  const d = boot(json, { role: 'parent', id: 'p1x', t: H.NOW }, '#path'), g = render(d, 'path').html || '';
  ok(/Чадварлаг\+/.test(g) && !/Чадварлаг болсон/.test(g), 'parent: the grade page keeps «Чадварлаг+»'); }

// Release review, practice on a phone: one dot counter (the bar's «5-аас n»), not a second one in the header; the miss card
// keeps one hint line (the «Яарах хэрэггүй» note only when there is no hint); «Эхний алхам» leaves the card once steps open.
{ const mp = JSON.parse(fixtures.find(f => f[0] === 'mid-practice')[1]); mp.profs.p1x.gr = 5;
  const c = boot(JSON.stringify(mp), { role: 'student', id: 'p1x', t: H.NOW }, '#home'), h = render(c, 'learn').html || '', need = (/<span class="need"[^]*?<\/span><\/span>|<span class="need"[^>]*>[^<]*<\/span>/.exec(h) || [''])[0];
  ok(/Өөрөө зөв бодсон/.test(need) && !/[●○]/.test(need), 'practice header: words only, no second dot counter');
  ok(/\$\{a\.fast && !line \? '<small>Яарах хэрэггүй/.test(appSrc), 'miss card: the «Яарах хэрэггүй» note only when there is no hint line');
  ok(/act\.step = [^\n]*\n[^\n]*\n\s*const sb = app\.querySelector\('#fb \[data-a=step\]'\); if \(sb\) \{ sb\.remove\(\); abarFit\(\); \}/.test(appSrc)
    && /#stx\{scroll-margin-bottom:calc\(var\(--abar-h/.test(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')), 'steps: the card button goes and #stx scrolls clear of the bar'); }

console.log(`ui smoke: ${fixtures.length} fixtures, ${ROLES.length} roles, ${VIEWS.length} routable views; ${renders} renders (student/parent iterate every profile), ${total} assertions, ${bad} failed`);
console.log('distinct views each role really renders (not redirected):', ROLES.map(r => `${r}=${direct[r].size}`).join(' '), '| redirected renders (disallowed pairs, only checked for no-throw):', ROLES.map(r => `${r}=${redirected[r]}`).join(' '));
console.log('views:', VIEWS.join(' '));
process.exit(bad ? 1 : 0);
