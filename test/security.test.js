// Step 3 security suite (CTO H1, M3, L1): hostile import through the real admin action, every view x role rendered with
// the imported data, router prototype keys, forged roles, inline scripts / handlers in the HTML files, vercel.json headers,
// quota eviction notice, and the stale-tab reload. Run: node test/security.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./harness.js');
const ROOT = path.join(__dirname, '..'), KEY = 'mathchin.v1';
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');
const hostile = fs.readFileSync(path.join(__dirname, 'fixtures', 'hostile.json'), 'utf8');
const cls5 = fs.readFileSync(path.join(__dirname, 'fixtures', 'class-of-5.json'), 'utf8');
const { P } = require('./fixtures/make-hostile.js');

let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
const VIEWS = [...new Set([...appSrc.matchAll(/\bV(?:\.([a-z]+)|\['([a-z-]+)'\])\s*=\s/g)].map(m => m[1] || m[2]))];
const ROLES = ['guest', 'student', 'parent', 'teacher', 'admin'];

function app(raw, hash, forge) { // forge: store raw.sess unsealed in sessionStorage (a hand-edited session)
  const clock = H.installDeterminism(7, H.NOW), store = H.installStorage(), dom = H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL);
  if (raw !== undefined && forge) { const s = JSON.parse(raw).sess; if (s != null) sessionStorage.setItem(globalThis.MP.E.SKEY, JSON.stringify(s)); }
  else if (raw !== undefined) raw = H.signIn(raw);
  if (raw !== undefined) store[KEY] = raw; globalThis.location.hash = hash || '#home'; let reloads = 0; globalThis.location.reload = () => { reloads++; };
  globalThis.location.hostname = 'localhost'; // exposes MP.dbg() = { mem, st }
  globalThis.document.querySelector('#savebar').hidden = true;
  vm.runInThisContext(appSrc, { filename: 'app.js' });
  const render = view => { const a = dom.app(); a.innerHTML = ''; globalThis.location.hash = '#' + view; try { (dom.listeners.hashchange || []).forEach(f => f()); return { html: a.innerHTML + ((dom.els['#nav'] || {}).innerHTML || '') + ((dom.els['#who'] || {}).innerHTML || '') }; } catch (e) { return { err: e }; } };
  const click = (sel, dataset) => (dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === sel ? { dataset } : null) }, preventDefault() { } }));
  return { E: globalThis.MP.E, store, dom, clock, render, click, reloads: () => reloads, bar: () => dom.els['#savebar'], st: () => globalThis.MP.dbg().st };
}
const withSess = (raw, sess) => { const b = JSON.parse(raw); b.sess = sess; return JSON.stringify(b); };

// 1. The CTO PoC path: a clean admin device imports a crafted backup through the real [data-a="imp"] handler.
const evil = JSON.parse(hostile);
// make every hostile profile pass act.imp's minimal guard (name, sk, log, gr) so the normaliser is what has to stop it
Object.values(evil.profs).forEach(p => { if (!p.name) p.name = 'x'; });
evil.profs.pproto = Object.assign(JSON.parse(JSON.stringify(evil.profs.p1x)), { id: '__proto__' });
evil.profs.pempty = Object.assign(JSON.parse(JSON.stringify(evil.profs.p2x)), { id: '<>' });
const admin = app(withSess(JSON.stringify({ v: 1, profs: {}, cur: null, auth: { admin: null, teachers: [], salt: 's' }, set: { month: 2400, yr: {} }, sess: null }), { role: 'admin', t: H.NOW }), '#admin');
globalThis.document.querySelector('#io').value = JSON.stringify(evil);
admin.click('[data-a]', { a: 'imp' });
const saved = JSON.parse(admin.store[KEY]), ids = Object.keys(saved.profs);
ok(ids.length === 5 && ids.every(id => /^\w+$/.test(id) && saved.profs[id].id === id), `import keeps the 5 well-formed profiles and rejects "__proto__"/empty ids (got ${ids})`);
ok(Object.getPrototypeOf(admin.st().profs) === Object.prototype && !('kind' in {}), 'import with id "__proto__" does not touch any prototype');
{ const a = saved.profs.p1x, b = saved.profs.p2x, c = saved.profs.p3x;
  ok(Array.isArray(a.refl) && a.refl.length === 0 && Array.isArray(c.refl), 'refl {length:<payload>} and refl string become arrays');
  ok(b.refl.every(r => r && typeof r === 'object'), 'refl entries are objects');
  ok(a.att.every(x => (x.a || []).every(v => v === null || typeof v === 'string') && typeof x.t === 'number' && typeof x.round === 'number'), 'att entries: answers strings/null, t/round numbers');
  ok(b.att.length === 1, 'att: non-object entries dropped');
  ok(a.flags.every(f => typeof f.id === 'string' && typeof f.why === 'string' && typeof f.t === 'number' && typeof f.done === 'boolean'), 'flags: id/why strings, t number, done boolean');
  ok(Array.isArray(c.flags) && c.flags.length === 0, 'flags string becomes []');
  ok(Object.values(saved.profs).every(p => p.diags.every(d => typeof d.items === 'number' && typeof d.read === 'number' && typeof d.idk === 'number')), 'diags[].items/read/idk are numbers');
  ok(Object.values(saved.profs).every(p => !p.pet || (typeof p.pet.food === 'number' && typeof p.pet.xp === 'number' && typeof p.pet.joy === 'number' && Object.values(p.pet.best).every(v => typeof v === 'number'))), 'pet.food/xp/joy and every pet.best value are numbers');
  ok(saved.profs.p1x.pet.best.mem === 12 && !('star' in saved.profs.p1x.pet.best), 'pet.best: numeric strings coerced, payloads removed');
  ok(['pts', 'ptsAll', 'tot', 'mile', 'fs'].every(k => typeof a[k] === 'number'), 'pts/ptsAll/tot/mile/fs are numbers');
  ok(typeof b.goal.daily === 'number' && Array.isArray(b.goal.days) && typeof c.goal === 'object', 'goal coerced');
  ok(Object.values(a.cnt).every(v => typeof v === 'number'), 'cnt values are numbers'); }

// 2. Every view x role with the imported profiles (the PoC rendered #teacher, #result and #parent).
let renders = 0;
const sweep = (label, raw) => {
  const blob = JSON.parse(raw), pids = Object.keys(blob.profs), tid = (blob.auth.teachers || [])[0];
  for (const role of ROLES) for (const who of (role === 'student' || role === 'parent' ? pids : [null])) {
    const sess = role === 'guest' ? null : { role, id: who, t: H.NOW, name: P.img }; if (role === 'teacher' && tid) Object.assign(sess, { tid: tid.id, name: tid.name });
    const b = JSON.parse(raw); b.sess = sess; if (who) b.cur = who; const a = app(JSON.stringify(b), '#home');
    for (const view of VIEWS.concat(['constructor', '__proto__'])) { renders++; const r = a.render(view);
      if (r.err) { ok(false, `${label}/${role}${who ? '#' + who : ''}/${view} threw: ${r.err.message}`); continue; }
      const live = H.liveMarkup(r.html); ok(!live.length, `${label}/${role}${who ? '#' + who : ''}/${view}: ${live[0]}`); }
    // teacher: open each student (act.open) and render the result/parent pages the PoC used
    if (role === 'teacher') for (const id of pids) { a.render('teacher'); a.click('[data-a]', { a: 'open', p: id }); for (const v of ['result', 'parent']) { renders++; const r = a.render(v); ok(!r.err && !H.liveMarkup(r.html).length, `${label}/teacher opens ${id} -> ${v}: ${r.err ? r.err.message : H.liveMarkup(r.html)[0]}`); } }
  }
};
sweep('imported', admin.store[KEY]);
sweep('stored', hostile);

// 3. Tutor: a hostile question typed by the child is shown as text, never parsed as HTML.
{ const a = app(withSess(cls5, { role: 'student', id: 'p1x', t: H.NOW }), '#home'); const made = [], orig = globalThis.document.createElement;
  globalThis.document.createElement = t => { const e = orig(t); made.push(e); return e; };
  try { globalThis.MP.Tutor.ask(P.img); } catch (e) { /* the stub DOM may not support the whole panel; what matters is how text is written */ } finally { globalThis.document.createElement = orig; }
  ok(made.some(e => e.textContent === P.img), 'tutor: the question is written with textContent');
  ok(!made.some(e => String(e.innerHTML).includes('<img')), 'tutor: no element got the question through innerHTML'); }

// 4. Router: prototype keys and unknown routes go home; forged roles fall back to guest.
for (const role of ROLES) {
  const a = app(withSess(cls5, role === 'guest' ? null : { role, id: 'p1x', t: H.NOW }), '#home');
  for (const h of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', 'prototype', 'nope', '']) {
    const r = a.render(h); ok(!r.err && r.html.trim().length > 0, `route #${h} as ${role}: renders a page (${r.err ? r.err.message : 'empty'})`); }
}
for (const forged of ['__proto__', 'constructor', 'toString', 'root', 7, { x: 1 }]) {
  const a = app(withSess(cls5, { role: forged, t: H.NOW }), '#admin'); const r = a.render('admin');
  ok(!r.err && !/Удирдлага/.test(r.html), `forged sess.role ${JSON.stringify(forged)}: treated as guest, no admin page (${r.err ? r.err.message : ''})`); }

// 5. HTML files: no inline script bodies, no inline event handlers, scripts are local files in a fixed order.
for (const f of ['index.html', 'arga-zui.html']) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8'); const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  ok(scripts.length > 0 && scripts.every(m => /\bsrc=/.test(m[1]) && m[2].trim() === ''), `${f}: every <script> has src and an empty body`);
  ok(scripts.every(m => { const s = /src="([^"]+)"/.exec(m[1]); return s && (/^https:\/\/accounts\.google\.com\//.test(s[1]) || fs.existsSync(path.join(ROOT, s[1]))); }), `${f}: every script src is a local file (or Google Identity Services)`);
  const tags = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, '').match(/<[a-zA-Z][^>]*>/g) || [];
  const handlers = tags.filter(t => /\son[a-z]+\s*=/i.test(t.replace(/"[^"]*"|'[^']*'/g, '""')));
  ok(handlers.length === 0, `${f}: no on*= attributes (${handlers.slice(0, 2)})`);
  ok(!/href\s*=\s*["']?\s*javascript:/i.test(html), `${f}: no javascript: links`);
}
{ const order = s => [...fs.readFileSync(path.join(ROOT, s), 'utf8').matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(m => m[1]);
  const idx = order('index.html'); ok(idx.indexOf('js/app.js') > idx.indexOf('js/engine.js') && idx[idx.length - 1] !== 'js/core.js', `index.html script order keeps engine before app (${idx})`); }

// 6. vercel.json security headers.
{ let cfg = null; try { cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')); } catch (e) { }
  ok(!!cfg, 'vercel.json exists and parses');
  const all = ((cfg && cfg.headers) || []).find(h => h.source === '/(.*)'), hd = {}; ((all && all.headers) || []).forEach(x => { hd[x.key.toLowerCase()] = x.value; });
  const csp = hd['content-security-policy'] || '', dir = Object.fromEntries(csp.split(';').map(s => s.trim()).filter(Boolean).map(s => { const [k, ...v] = s.split(/\s+/); return [k, v]; }));
  ok(dir['default-src'] && dir['default-src'].join(' ') === "'self'", `CSP default-src 'self' (${csp})`);
  ok(dir['script-src'] && dir['script-src'][0] === "'self'" && !dir['script-src'].some(v => /unsafe|data:|\*/.test(v)), 'CSP script-src: self + exact origins, no unsafe-*, no wildcard');
  ok(dir['object-src'] && dir['object-src'].join(' ') === "'none'" && dir['base-uri'] && dir['base-uri'].join(' ') === "'self'" && dir['frame-ancestors'] && dir['frame-ancestors'].join(' ') === "'none'", 'CSP object-src none, base-uri self, frame-ancestors none');
  ok(hd['x-content-type-options'] === 'nosniff' && hd['referrer-policy'] === 'strict-origin-when-cross-origin' && /camera=\(\)/.test(hd['permissions-policy'] || ''), 'nosniff, referrer policy and a restrictive Permissions-Policy'); }

// 7. Quota eviction is reported calmly; the banner offers a download and can be dismissed.
{ const a = app(withSess(cls5, { role: 'student', id: 'p1x', t: H.NOW }), '#home'); const store = a.store; store[KEY + '.bak-1'] = cls5; store[KEY + '.bak-2'] = cls5;
  const LIMIT = Math.floor(cls5.length * 2.5);
  globalThis.localStorage.setItem = (k, v) => { const size = Object.keys(store).reduce((n, x) => n + (x === k ? 0 : store[x].length), 0) + String(v).length; if (size > LIMIT) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } store[k] = String(v); };
  const gclick = g => (a.dom.listeners['doc:click'] || []).forEach(f => f({ target: { closest: s => (s === '[data-g]' ? { dataset: { g } } : null) }, preventDefault() { } }));
  gclick('logout'); // any action that saves
  ok(a.E.io.fail === null && a.E.io.evicted >= 1, `quota: save succeeded after evicting ${a.E.io.evicted} backup(s)`);
  const b = a.bar(); ok(b.hidden === false && /нөөц/.test(b.innerHTML) && /data-g="dlall"/.test(b.innerHTML) && /data-g="evok"/.test(b.innerHTML), 'eviction: banner tells the user and offers a download');
  gclick('evok'); ok(b.hidden === true, 'eviction banner can be dismissed'); a.render('home'); ok(b.hidden === true, 'dismissed eviction banner stays hidden'); }

// 8. A visible stale tab reloads at the next navigation instead of letting the child practise without saving.
{ const a = app(withSess(cls5, { role: 'student', id: 'p1x', t: H.NOW }), '#home'); globalThis.document.hidden = false;
  const other = JSON.stringify(Object.assign(JSON.parse(cls5), { sv: 1, cur: 'p2x' })); a.store[KEY] = other;
  (a.dom.listeners.storage || []).forEach(f => f({ key: KEY, newValue: other }));
  ok(a.reloads() === 0 && a.bar().hidden === false, 'visible stale tab: banner first, no surprise reload mid-question');
  a.render('learn'); ok(a.reloads() === 1 && a.store[KEY] === other, 'visible stale tab: next navigation reloads, other tab\'s data kept');
  a.render('home'); ok(a.reloads() === 2, 'nothing unsaved: every navigation just reloads (one reload per navigation, no loop)'); }
// 8b. Unsaved work (a save failed on quota, then another tab wrote): never reload by itself; offer a download first.
// Repro from the CTO review (scratchpad cto/stale.js).
for (const later of [false, true]) {
  const a = app(withSess(cls5, { role: 'student', id: 'p1x', t: H.NOW }), '#home'); globalThis.document.hidden = false; const st = a.st();
  const quota = () => { const e = new Error('q'); e.name = 'QuotaExceededError'; throw e; }, real = globalThis.localStorage.setItem;
  if (!later) { globalThis.localStorage.setItem = quota; st.profs.p1x.pts += 50; a.E.save(st); globalThis.localStorage.setItem = real; }
  const other = JSON.stringify(Object.assign(JSON.parse(a.store[KEY]), { sv: 1, cur: 'p2x' })); a.store[KEY] = other;
  (a.dom.listeners.storage || []).forEach(f => f({ key: KEY, newValue: other }));
  if (later) { st.profs.p1x.pts += 50; a.E.save(st); } // work done after the tab went stale cannot be saved either
  const tag = later ? 'work after going stale' : 'quota failure before going stale';
  ok(a.E.io.unsaved === true && a.reloads() === 0, `${tag}: marked unsaved, no reload`);
  // (the direct E.save above bypasses the app's save(), which is what refreshes the banner; route() refreshes it too)
  if (!later) ok(/data-g="dlall"/.test(a.bar().innerHTML) && /data-g="reload"/.test(a.bar().innerHTML) && a.bar().hidden === false, `${tag}: stale banner offers download and reload`);
  a.render('learn'); ok(a.reloads() === 0 && globalThis.location.hash === '#home' && a.store[KEY] === other, `${tag}: next navigation neither reloads nor leaves the page (hash ${globalThis.location.hash})`);
  ok(/data-g="dlall"/.test(a.bar().innerHTML) && /data-g="reload"/.test(a.bar().innerHTML) && a.bar().hidden === false, `${tag}: after the navigation attempt the banner offers download and reload`);
  ok(st.profs.p1x.pts === JSON.parse(cls5).profs.p1x.pts + 50, `${tag}: the +50 points are still in memory for the download`);
}

// 9. Marker fuzz (CTO fuzz3/fuzz3b): put a unique live-tag marker into every string, then every number/boolean, then every
// map key (best/cnt/dc/opt/goal/seen) of each golden fixture, plus hostile profile ids and sess fields; render every view x
// role (teacher/admin also open each student) and require that no marker becomes a live element or attribute. Escaped
// markers are counted to prove the payload really reached the page. Skill-id slots (cur, stack, set.yr, dg.q) are fuzzed
// too since Step 5 (H4): an unknown id there is parked or skipped, never rendered raw.
let fuzzRenders = 0, fuzzEscaped = 0;
{ const mk = n => `"'><i x-pwn=${n}></i> x-pwn=${n} ;--x-pwn:${n}`;
  const SKIP = /^\.cur$|\.dg\.k\.|\.probe\.(id|sk)/; // top-level cur is the signed-in profile id, not a skill id
  const one = (v, mode, paths, p) => { if (SKIP.test(p)) return v; if (v && typeof v === 'object') return mutate(v, mode, paths, p);
    if ((mode === 'str' && typeof v === 'string') || (mode === 'num' && (typeof v === 'number' || typeof v === 'boolean'))) { paths.push(p); return mk(paths.length - 1); } return v; };
  function mutate(o, mode, paths, p) {
    if (Array.isArray(o)) { o.forEach((v, i) => { o[i] = one(v, mode, paths, p + '[' + i + ']'); }); return o; }
    for (const k of Object.keys(o)) { const v = one(o[k], mode, paths, p + '.' + k);
      if (mode === 'key' && /\.(best|cnt|dc|opt|goal|seen)$/.test(p)) { paths.push(p + '{key ' + k + '}'); delete o[k]; o[mk(paths.length - 1)] = v; } else o[k] = v; }
    return o; }
  const leak = (html, paths, ctx) => { fuzzEscaped += (html.match(/&lt;i x-pwn/g) || []).length; const where = n => paths[n] || '?';
    const t = /<i x-pwn=(\d+)/.exec(html); if (t) return `live <i> from ${where(t[1])} @${ctx}`;
    for (const m of html.matchAll(/<[a-zA-Z][^<>]*>/g)) { const bare = m[0].replace(/"[^"]*"|'[^']*'/g, '""'), x = /x-pwn=(\d+)/.exec(bare); if (x) return `attribute from ${where(x[1])} @${ctx}: ${m[0].slice(0, 120)}`;
      const sv = /\s(style|fill|stroke|href|src|xlink:href)="([^"]*x-pwn[^"]*)"/.exec(m[0]); if (sv) return `marker inside ${sv[1]}= @${ctx}: ${m[0].slice(0, 120)}`; }
    const live = H.liveMarkup(html); return live.length ? `${live[0]} @${ctx}` : null; };
  const run = (label, blob, pids, sessFor) => {
    for (const role of ROLES) for (const who of (role === 'student' || role === 'parent' ? pids : [null])) {
      const b = JSON.parse(JSON.stringify(blob)); b.sess = sessFor(role, who); if (who) b.cur = who; let a;
      try { a = app(JSON.stringify(b), '#home'); } catch (e) { ok(false, `fuzz ${label}/${role}: boot threw ${e.message}`); continue; }
      const check = (v, ctx) => { fuzzRenders++; const r = a.render(v); if (r.err) return ok(false, `fuzz ${ctx} threw: ${r.err.message}`); const l = leak(r.html + a.bar().innerHTML, blob.__paths, ctx); ok(!l, 'fuzz ' + l); };
      for (const v of VIEWS) check(v, `${label}/${role}${who ? '#' + who : ''}/${v}`);
      if (role === 'teacher' || role === 'admin') for (const id of pids) { a.render(role); a.click('[data-a]', { a: 'open', p: id }); for (const v of ['result', 'parent', 'buddy']) check(v, `${label}/${role} opens ${id}/${v}`); }
    } };
  for (const fx of ['class-of-5', 'pets-full', 'mid-practice', 'edge', 'legacy']) for (const mode of ['str', 'num', 'key']) {
    const base = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', fx + '.json'), 'utf8')), paths = [], cur = base.cur, ids = Object.keys(base.profs); delete base.sess;
    mutate(base, mode, paths, ''); ids.forEach(id => { base.profs[id].id = id; }); base.cur = cur; const tid = ((base.auth || {}).teachers || [])[0];
    Object.defineProperty(base, '__paths', { value: paths, enumerable: false });
    // Sample student/parent logins: the first two profiles carry every field shape the fixtures have; teacher/admin see all.
    run(`${fx}/${mode}`, base, ids.slice(0, 2), (role, who) => role === 'guest' ? null : Object.assign({ role, id: who, t: H.NOW }, role === 'teacher' && tid && typeof tid.id === 'string' ? { tid: tid.id } : {}));
  }
  // Hostile profile id and session fields (fuzz3b): the id is a map key, so it never passes through mutate().
  const base = JSON.parse(cls5), P0 = `"'><i x-pwn=0></i>`, p = base.profs.p1x; delete base.profs.p1x; p.id = P0; base.profs[P0] = p; base.cur = P0;
  Object.defineProperty(base, '__paths', { value: ['profile id / sess'], enumerable: false });
  run('hostile-id', base, [P0], (role, who) => role === 'guest' ? null : { role, id: who || P0, t: H.NOW, name: P0, tid: P0, g: P0 });
  ok(fuzzEscaped > 1000, `fuzz: markers reached the pages escaped (${fuzzEscaped} escaped hits), so the sweep is meaningful`); }

// Pet renderer (Step 12): hostile kind / col / wear / stage / state / grade / size / born never reach the SVG. Every value
// it prints must come from a table or a clamped number, so no payload text (escaped or not) may appear at all.
{ app(cls5, '#home'); const Pet = globalThis.MP.Pet, vals = Object.values(P).concat(['__proto__', 'constructor', 'toString', NaN, Infinity, -1e9, 1e9, '7"', {}, [], null, true, { toString: () => P.attr }]);
  let n = 0; const clean = (s, ctx) => { n++; const live = H.liveMarkup(s), hit = Object.values(P).find(p => s.includes(p.slice(0, 12))) || /XSS|alert|onload|onerror|javascript|\[object|NaN|undefined|Infinity/.exec(s);
    ok(!live.length && !hit, `pet fuzz ${ctx}: ${live[0] || hit}`); };
  for (const v of vals) {
    clean(Pet.svg(v), 'kind=' + String(v).slice(0, 20));
    for (const kind of Object.keys(Pet.KINDS)) {
      const base = { kind, name: P.attr, xp: 120, wear: ['hat'], acc: [], col: 'base', born: 1784167200000, car: false, fly: false, best: {} };
      clean(Pet.svg(Object.assign({}, base, { col: v })), `${kind} col`);
      clean(Pet.svg(Object.assign({}, base, { wear: [v, 'scarf', v] })), `${kind} wear item`);
      clean(Pet.svg(Object.assign({}, base, { wear: v })), `${kind} wear`);
      clean(Pet.svg(Object.assign({}, base, { xp: v, born: v, car: v, fly: v })), `${kind} xp/born/car/fly`);
      clean(Pet.view(base, { stage: v }), `${kind} stage`); clean(Pet.view(base, { state: v, mood: v }), `${kind} state`);
      clean(Pet.view(base, { grade: v }), `${kind} grade`); clean(Pet.view(base, { size: v, head: v, context: v, reducedMotion: v, wear: v }), `${kind} opts`);
      clean(Pet.svg(kind, { stage: v, wear: [v], mood: v, col: v }), `${kind} kind-call`);
    }
  }
  ok(n > 900, `pet fuzz: ${n} hostile pet renders`); }

console.log(`security: ${renders} hostile renders, ${fuzzRenders} fuzz renders (${fuzzEscaped} escaped markers), ${total} assertions, ${bad} failed`);
process.exit(bad ? 1 : 0);
