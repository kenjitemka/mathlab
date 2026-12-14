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
    { const lv = render(b.c, 'learn'); const h = lv.html || ''; ok(want === 'young' ? /Өнөөдөр <b class="mn">|Өнөөдрийн даалгавар биеллээ/.test(h) && !/Энэ долоо хоног <b/.test(h) : /Энэ долоо хоног <b class="mn">/.test(h) && !/Өнөөдөр <b class="mn">/.test(h), `grade ${gr}: the practice bar shows ${want === 'young' ? "today's goal" : 'weekly minutes'} (${globalThis.location.hash})`); }
    ok(!/\/ 3 өдөр|\/ 1 сэдэв/.test(b.html), `grade ${gr}: no "a / 3" week progress on home`);
    ok(b.html.includes(gr <= 6 ? 'Өнөөдрийн зорилго' : 'Энэ долоо хоногийн минут'), `grade ${gr}: home header shows ${gr <= 6 ? "today's goal" : 'weekly minutes'}`);
    ok((b.html.match(/class="btn pri/g) || []).length === 1, `grade ${gr}: exactly one primary (yellow) button on home`);
    ok(want === 'young' ? b.html.includes('href="#buddy"') : !b.html.includes('href="#buddy"'), `grade ${gr}: pet card on home only for the young band (teen: only after opting into games)`);
    const m = render(b.c, 'month'); ok(m.html && m.html.includes('data-block="active-weeks"'), `grade ${gr}: the active-week block is on the journey screen`);
  }
  { const bl = JSON.parse(fixtures.find(f => f[0] === 'pets-full')[1]); bl.profs.p3x.gon = true; const c = boot(JSON.stringify(bl), { role: 'student', id: 'p3x', t: H.NOW }, '#home'); const r = render(c, 'home'); ok(r.html.includes('href="#buddy"'), 'grade 7 with games switched on gets the pet card back'); }
  { const c = boot(fixtures.find(f => f[0] === 'class-of-5')[1], { role: 'teacher', id: null, t: H.NOW, name: 'Багш' }, '#teacher'); render(c, 'home'); ok(globalThis.document.documentElement.dataset.band === '', 'non-student roles carry no band'); }
  ok(/role="dialog" aria-modal="true"/.test(appSrc) && /e\.key === 'Escape'/.test(appSrc) && /e\.key !== 'Tab'/.test(appSrc) && /aria-label="Хаах"/.test(appSrc), 'dialog(): labelled, Escape closes, Tab is trapped, has a close button');
  const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ok(/<html lang="mn"/.test(idx) && /<header>/.test(idx) && /<nav id="nav" aria-label=/.test(idx) && /<main id="app"/.test(idx) && /<nav id="tabbar" aria-label=/.test(idx), 'index.html keeps the landmarks: banner, main, two labelled navs');
  ok((appSrc.match(/<h1[ >][^`]*\$\{esc\(pt\.name\)\}/g) || []).length === 1 && /<h1>\$\{sw \? 'Өөр тамагочи сонгох'/.test(appSrc), 'pet room: one h1 for the pet (or the adopt screen)');
  ok(!EMOJI.test(appSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), 'js/app.js contains no emoji code points (icons are inline SVG)');
  ok(/'role', 'status'/.test(appSrc) && /aria-live="polite"/.test(appSrc), 'toast and answer feedback are live regions');
  ok(audit('<button class="x"><svg></svg></button>', { noH1: true }).length === 1 && audit('<button aria-label="x"></button>', { noH1: true }).length === 0 && audit('<i title="t"></i>', { noH1: true }).length === 1 && audit('<p style="color:#fff">a</p>', { noH1: true }).length === 1 && audit('<input id="a">', { noH1: true }).length === 1, 'audit(): catches unnamed buttons, title-only names, hard-coded inline colours and unlabelled fields');
}

console.log(`ui smoke: ${fixtures.length} fixtures, ${ROLES.length} roles, ${VIEWS.length} routable views; ${renders} renders (student/parent iterate every profile), ${total} assertions, ${bad} failed`);
console.log('distinct views each role really renders (not redirected):', ROLES.map(r => `${r}=${direct[r].size}`).join(' '), '| redirected renders (disallowed pairs, only checked for no-throw):', ROLES.map(r => `${r}=${redirected[r]}`).join(' '));
console.log('views:', VIEWS.join(' '));
process.exit(bad ? 1 : 0);
