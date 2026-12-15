// Auth and privacy, device-local (Step 4, CTO H2/M1/M2): sealed sessions in sessionStorage, admin rules (Google mode,
// fresh-device PIN), teacher creation by admin only, re-authentication and backups before destructive actions, export
// without secrets, import id collisions, the sv 1 -> 2 privacy migration.
// Run: node test/auth.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const H = require('./harness.js');
const FIX = path.join(__dirname, 'fixtures'), KEY = 'mathchin.v1';
const fx = n => fs.readFileSync(path.join(FIX, n + '.json'), 'utf8');
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');

let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
const tick = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };
const hash = (salt, pin) => crypto.createHash('sha256').update(salt + ':' + pin).digest('hex'); // same as app.js hpin()
const baks = store => Object.keys(store).filter(k => k.startsWith(KEY + '.bak-')).sort();

/* Boot the real app. opts.sess: a session object written to sessionStorage as is (sealed or not, the test decides);
   opts.google: simulate Google mode (MP.GA.on = true, mount captured); opts.keepSess: reuse a previous sessionStorage. */
function boot(raw, hash0, opts = {}) {
  H.installDeterminism(7, H.NOW); const store = H.installStorage(), dom = H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL);
  if (opts.keepSess) Object.assign(globalThis.sessionStorage._s, opts.keepSess);
  const GA = globalThis.MP.GA, mounts = [];
  if (opts.google) { GA.on = true; GA.cfg = () => Promise.resolve({ gid: 'CID' }); GA.mount = async (el, cb) => { mounts.push(cb); return true; }; }
  if (raw !== undefined) store[KEY] = raw;
  if (opts.sess) globalThis.sessionStorage.setItem(globalThis.MP.E.SKEY, JSON.stringify(opts.sess));
  globalThis.location.hash = hash0 || '#home'; globalThis.location.hostname = 'localhost'; globalThis.location.reload = () => { };
  globalThis.document.querySelector('#savebar').hidden = true;
  const timers = []; globalThis.setTimeout = f => { timers.push(f); return 0; }; // run on demand with flush()
  const made = [], orig = globalThis.document.createElement; globalThis.document.createElement = t => { const e = orig(t); made.push(e); return e; };
  const blobs = []; globalThis.URL.createObjectURL = b => { blobs.push(b); return 'blob:test'; };
  vm.runInThisContext(appSrc, { filename: 'app.js' });
  const E = globalThis.MP.E, dbg = () => globalThis.MP.dbg();
  const render = view => { dom.app().innerHTML = ''; globalThis.location.hash = '#' + view; (dom.listeners.hashchange || []).forEach(f => f()); return dom.app().innerHTML; };
  const click = (a, ds = {}) => (dom.app()._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: Object.assign({ a }, ds) } : null) }, preventDefault() { } }));
  const clickG = g => (dom.listeners['doc:click'] || []).forEach(f => f({ target: { closest: s => (s === '[data-g]' ? { dataset: { g } } : null) }, preventDefault() { } }));
  const dialogs = () => made.filter(e => e.className === 'dlg');
  const toasts = () => made.filter(e => e.className === 'toast').map(e => e.textContent);
  const press = (d, k, n) => d._L.click.forEach(f => f({ target: { closest: s => (s === '[data-d]' ? { dataset: { d: k, n } } : null) } }));
  const flush = () => timers.splice(0).forEach(f => { try { f(); } catch (e) { } });
  // hpin() awaits crypto.subtle.digest, which runs on the thread pool: a few setImmediate ticks are not always enough
  // (1 flake in 60 runs). Wait real time (the harness stubs global setTimeout, so use timers/promises) until it settles.
  const pin = async (d, v) => { for (const c of v) press(d, 'k', c); for (let i = 0; i < 4; i++) { await tick(); await require('timers/promises').setTimeout(10); } flush(); };
  const sess = () => JSON.parse(globalThis.sessionStorage.getItem(E.SKEY));
  // role: what the app grants right now (the stub location does not fire hashchange, so body.dataset.role can be stale)
  const role = () => { const d = dbg(); return E.sessRole(d.st, d.st.sess, { g: GA.on === true, gv: d.mem.gv }); };
  return { E, store, dom, dbg, render, click, clickG, dialogs, toasts, press, pin, flush, sess, mounts, blobs, ss: globalThis.sessionStorage._s, role };
}
// A sealed session for state `raw` (what login() writes).
function sealed(raw, s, ctx) { H.installDeterminism(7, H.NOW); H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE.concat(['pet']));
  const E = globalThis.MP.E, rnd = Math.random; Math.random = () => 0.5; let st; try { st = E.normState(E.migrate(JSON.parse(raw))); } finally { Math.random = rnd; }
  return Object.assign({}, s, { k: E.sessSeal(st, s, ctx || {}) }); }
const lastDlg = a => a.dialogs()[a.dialogs().length - 1];
// Deep scan: every key name and every string value in an object.
function scan(o, keys = [], vals = []) { if (Array.isArray(o)) o.forEach(x => scan(x, keys, vals)); else if (o && typeof o === 'object') Object.keys(o).forEach(k => { keys.push(k); scan(o[k], keys, vals); }); else if (typeof o === 'string') vals.push(o); return { keys, vals }; }

// Fixtures with a real admin PIN (1234) and a real teacher PIN (5678) for the PIN pad.
const SALT = 'fixedsalt', APIN = '1234', TPIN = '5678';
const withAuth = (name, f) => { const b = JSON.parse(fx(name)); b.sess = null; b.auth.admin = hash(SALT, APIN); b.auth.teachers.forEach(t => { if (t.pin) t.pin = hash(SALT, TPIN); }); if (f) f(b); return JSON.stringify(b); };
const CLS = withAuth('class-of-5'), EDGE = withAuth('edge', b => { const p = b.profs.p1x; p.opt = Object.assign({}, p.opt, { gmail: 'deep@example.com', nested: [{ pin: 'deep-hash', email: 'x@example.com' }] }); });
const adminSess = raw => sealed(raw, { role: 'admin', id: undefined, t: H.NOW, via: 'pin' });

(async () => {
  // ---------- 1. Sessions: E.sessRole unit rules ----------
  { H.installDeterminism(7, H.NOW); H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE.concat(['pet']));
    const E = globalThis.MP.E, st = E.load(); Object.assign(st, JSON.parse(CLS)); E.normState(st);
    const seal = (s, ctx) => Object.assign(s, { k: E.sessSeal(st, s, ctx) });
    ok(E.sessRole(st, { role: 'admin', t: 1 }, {}) === 'guest', 'unsealed admin session -> guest');
    ok(E.sessRole(st, { role: 'admin', t: 1, k: 'deadbeefdeadbeef' }, {}) === 'guest', 'admin session with a made-up seal -> guest');
    const a = seal({ role: 'admin', t: 1, via: 'pin' }, {}); ok(E.sessRole(st, a, {}) === 'admin', 'sealed PIN admin session -> admin');
    ok(E.sessRole(st, a, { g: true }) === 'guest', 'Google mode: a PIN admin session is not honoured');
    ok(E.sessRole(st, Object.assign({}, a, { t: 2 }), {}) === 'guest', 'seal covers the login time (edited t -> guest)');
    const s2 = seal({ role: 'student', id: 'p1x', t: 1 }, {}); ok(E.sessRole(st, Object.assign({}, s2, { role: 'admin' }), {}) === 'guest', 'student seal with role edited to admin -> guest');
    const g = seal({ role: 'admin', t: 1, via: 'g', sub: 'S1' }, { g: true, gv: { sub: 'S1', admin: true } });
    ok(E.sessRole(st, g, { g: true, gv: { sub: 'S1', admin: true } }) === 'admin', 'Google admin with this page\'s verification -> admin');
    ok(E.sessRole(st, g, { g: true, gv: null }) === 'guest', 'Google admin after reload (no verification in memory) -> guest');
    ok(E.sessRole(st, g, { g: true, gv: { sub: 'S1', admin: false } }) === 'guest', 'Google account not in ADMIN_EMAILS -> guest');
    ok(E.sessRole(st, g, { g: true, gv: { sub: 'S2', admin: true } }) === 'guest', 'verification of another Google account -> guest');
    const t = seal({ role: 'teacher', t: 1, tid: 'tfix1', via: 'pin' }, {}); ok(E.sessRole(st, t, {}) === 'teacher', 'sealed PIN teacher -> teacher');
    ok(E.sessRole(st, Object.assign({}, t, { tid: 'tnope' }), {}) === 'guest', 'teacher session pointed at another id -> guest');
    const pin0 = st.auth.teachers[0].pin; st.auth.teachers[0].pin = 'changed'; ok(E.sessRole(st, t, {}) === 'guest', 'teacher PIN changed -> old session ends'); st.auth.teachers[0].pin = pin0;
    const ts = st.auth.teachers; st.auth.teachers = []; ok(E.sessRole(st, t, {}) === 'guest', 'teacher deleted -> session ends'); st.auth.teachers = ts;
    const ad0 = st.auth.admin; st.auth.admin = 'other'; ok(E.sessRole(st, a, {}) === 'guest', 'admin PIN changed -> old admin session ends'); st.auth.admin = ad0;
    ok(E.sessRole(st, seal({ role: 'parent', id: 'p1x', t: 1 }, {}), {}) === 'guest', 'parent of a child without a parent PIN -> guest (seal is null)');
    ok(E.sessRole(st, seal({ role: 'student', id: 'nope', t: 1 }, {}), {}) === 'guest', 'student session for a missing profile -> guest');
    const other = JSON.parse(JSON.stringify(st)); other.auth.salt = 'another-device'; ok(E.sessRole(other, a, {}) === 'guest', 'a seal copied from another device (other salt) -> guest'); }

  // ---------- 2. Forged sess.role in storage never opens admin or teacher views ----------
  for (const [label, where, s] of [['localStorage blob (old place)', 'blob', { role: 'admin', t: H.NOW }], ['localStorage blob (old place)', 'blob', { role: 'teacher', tid: 'tfix1', t: H.NOW, name: 'x' }],
    ['sessionStorage, unsealed', 'ss', { role: 'admin', t: H.NOW }], ['sessionStorage, unsealed', 'ss', { role: 'teacher', tid: 'tfix1', t: H.NOW }],
    ['sessionStorage, fake seal', 'ss', { role: 'admin', t: H.NOW, via: 'pin', k: '0123456789abcdef' }], ['sessionStorage, fake seal', 'ss', { role: 'teacher', tid: 'tfix1', via: 'pin', t: H.NOW, k: '0123456789abcdef' }]]) {
    const b = JSON.parse(CLS); if (where === 'blob') b.sess = s; const a = boot(JSON.stringify(b), '#home', where === 'ss' ? { sess: s } : {});
    for (const v of ['admin', 'teacher', 'bank']) { const html = a.render(v); ok(globalThis.location.hash !== '#' + v && !/Удирдлага|data-a="wipe"/.test(html) && a.role() === 'guest', `forged ${s.role} (${label}): #${v} not opened (went to ${globalThis.location.hash})`); }
    ok(globalThis.sessionStorage.getItem(a.E.SKEY) === null, `forged ${s.role} (${label}): the bad session is cleared`); }
  { const s = sealed(CLS, { role: 'student', id: 'p1x', t: H.NOW }); s.role = 'admin'; const a = boot(CLS, '#admin', { sess: s }); a.render('admin');
    ok(globalThis.location.hash !== '#admin' && a.role() === 'guest', 'a real student seal with role edited to admin does not open #admin'); }
  { const a = boot(CLS, '#admin', { sess: adminSess(CLS) }); const html = a.render('admin');
    ok(globalThis.location.hash === '#admin' && /Удирдлага/.test(html), 'positive control: a sealed admin session opens #admin');
    a.click('setm'); ok(JSON.parse(a.store[KEY]).sess === null && a.sess().role === 'admin', 'session is kept in sessionStorage; the saved blob carries sess: null'); }
  { const a = boot(CLS, '#teacher', { sess: sealed(CLS, { role: 'teacher', tid: 'tfix1', t: H.NOW, via: 'pin', name: 'Багш Оюун' }) }); a.render('teacher');
    ok(globalThis.location.hash === '#teacher', 'positive control: a sealed teacher session opens #teacher'); }
  { const b = JSON.parse(CLS); b.cur = 'p1x'; const raw = JSON.stringify(b), a = boot(raw, '#home', { sess: sealed(raw, { role: 'student', id: 'p2x', t: H.NOW }) });
    ok(a.dbg().st.cur === 'p2x', 'a student session shows its own child even when another tab saved a different cur'); }
  { const a = boot(CLS, '#home', { google: true, sess: adminSess(CLS) }); a.render('admin');
    ok(globalThis.location.hash !== '#admin', 'Google mode: a PIN admin session does not open #admin'); }

  // ---------- 3. Admin PIN creation only on a fresh device; Google mode only through ADMIN_EMAILS ----------
  const FRESH = JSON.stringify({ v: 1, sv: 1, profs: {}, cur: null, auth: { admin: null, teachers: [], salt: SALT }, set: { month: 2400, yr: {} }, sess: null });
  { const a = boot(FRESH, '#home'); await tick(); const html = a.render('in-admin');
    ok(/Админы PIN үүсгэх/.test(html) && /data-a="go"/.test(html), 'fresh device: admin PIN creation is offered');
    a.click('go'); let d = lastDlg(a); await a.pin(d, '4321'); d = lastDlg(a); await a.pin(d, '4321'); await tick();
    ok(a.role() === 'admin' && a.dbg().st.auth.admin === hash(SALT, '4321') && a.sess().via === 'pin', 'fresh device: creating the admin PIN signs the admin in'); }
  for (const [label, f] of [['students but no teacher/parent PIN', b => { b.auth.admin = null; b.auth.teachers = []; }]]) {
    const b = JSON.parse(CLS); f(b); const a = boot(JSON.stringify(b), '#home'); await tick(); const n0 = a.dialogs().length; const html = a.render('in-admin');
    ok(!/Админы PIN үүсгэх/.test(html) && !/data-a="go"/.test(html) && /боломжгүй/.test(html), `${label}, no admin yet: admin PIN creation is not offered`);
    a.click('go'); ok(a.dialogs().length === n0 && a.dbg().st.auth.admin === null && a.role() === 'guest', `${label}: a stale "go" click does nothing`); }
  { const a = boot(FRESH, '#home', { google: true }); await tick(); const html = a.render('in-admin');
    ok(!/data-a="go"/.test(html) && /Google/.test(html) && a.mounts.length === 1, 'Google mode on a fresh device: no PIN option, a Google button instead');
    a.click('go'); ok(a.dbg().st.auth.admin === null && a.role() === 'guest', 'Google mode: the PIN path cannot be triggered');
    a.mounts[0](null, { sub: 'KID', email: 'kid@example.com', name: 'Kid', admin: false }); ok(a.role() === 'guest' && a.toasts().some(t => /олгогдоогүй/.test(t)), 'Google mode: a non-admin account is refused');
    a.mounts[0](null, { sub: 'BOSS', email: 'boss@example.com', name: 'Boss', admin: true }); const s = a.sess();
    ok(a.role() === 'admin' && s.via === 'g' && s.sub === 'BOSS' && !JSON.stringify(s).includes('@') && !a.store[KEY].includes('boss@'), 'Google mode: an ADMIN_EMAILS account becomes admin; no e-mail in session or storage');
    const b = boot(a.store[KEY], '#admin', { google: true, keepSess: Object.assign({}, a.ss) }); await tick(); b.render('admin');
    ok(b.role() === 'guest' && globalThis.location.hash !== '#admin', 'Google mode: after a reload the admin must sign in with Google again'); }

  // Lock-out fix: a device with students but no admin bootstraps the first admin with an existing teacher PIN or a parent
  // PIN that existed when the app started.
  const claim = async (raw, v, label, expect) => { const a = boot(raw, '#home'); await tick(); const html = a.render('in-admin');
    ok(/data-a="go"/.test(html) && /(Багшийн|эцэг эхийн) PIN/i.test(html) && !/дахин нээ/.test(html), `${label}: bootstrap is offered (no coaching to set a PIN and reopen)`); a.click('go'); const d = lastDlg(a);
    await a.pin(d, '0000'); ok(a.dialogs().length === 1 && a.dbg().st.auth.admin === null, `${label}: a wrong PIN is refused`);
    await a.pin(d, v); const d2 = lastDlg(a); if (d2 !== d) { await a.pin(d2, '1357'); await a.pin(lastDlg(a), '1357'); }
    ok((a.dbg().st.auth.admin === hash(SALT, '1357') && a.role() === 'admin') === expect, `${label}: ${expect ? 'admin created after the right PIN' : 'refused'}`); return a; };
  { const b = JSON.parse(CLS); b.auth.admin = null; await claim(JSON.stringify(b), TPIN, 'existing teacher PIN', true); }
  { const b = JSON.parse(CLS); b.auth.admin = null; b.auth.teachers = []; b.profs.p2x.ppin = hash(SALT, '2468'); await claim(JSON.stringify(b), '2468', 'parent PIN set before this visit', true); }
  { const b = JSON.parse(CLS); b.auth.admin = null; b.auth.teachers = []; const a = boot(JSON.stringify(b), '#home'); await tick();
    a.render('in-parent'); a.click('pick', { id: 'p2x' }); await a.pin(lastDlg(a), '2468'); await a.pin(lastDlg(a), '2468');
    ok(a.dbg().st.profs.p2x.ppin === hash(SALT, '2468') && a.role() === 'parent', 'setup: a parent PIN created in this visit');
    a.clickG('logout'); const html = a.render('in-admin'); const n = a.dialogs().length; a.click('go');
    ok(!/data-a="go"/.test(html) && a.dialogs().length === n && a.dbg().st.auth.admin === null, 'a parent PIN created in the same visit cannot bootstrap the admin'); }

  { // Device with teachers (class-of-5): a child sets a parent PIN, the app is reopened; only teacher PINs count.
    const b = JSON.parse(CLS); b.auth.admin = null; let a = boot(JSON.stringify(b), '#home'); await tick();
    a.render('in-parent'); a.click('pick', { id: 'p2x' }); await a.pin(lastDlg(a), '2468'); await a.pin(lastDlg(a), '2468'); a.clickG('logout');
    a = boot(a.store[KEY], '#home'); await tick(); ok(a.dbg().st.profs.p2x.ppin === hash(SALT, '2468'), 'setup: the child-set parent PIN survived the reload');
    const html = a.render('in-admin'); ok(/Багшийн PIN/.test(html) && !/эцэг эх/i.test(html), 'device with teachers: copy asks only for a teacher PIN');
    a.click('go'); const d = lastDlg(a); await a.pin(d, '2468'); ok(a.dbg().st.auth.admin === null && lastDlg(a) === d, 'device with teachers: a child-set parent PIN does not give admin, even after a reload');
    await a.pin(d, TPIN); ok(lastDlg(a) !== d, 'device with teachers: the teacher PIN then opens admin PIN creation'); }
  { const b = JSON.parse(CLS); b.auth.admin = null; b.auth.teachers = []; const a = boot(JSON.stringify(b), '#home'); await tick(); const html = a.render('in-admin');
    ok(/боломжгүй/.test(html) && !/дахин нээ|PIN тавиад/.test(html), 'home device without any PIN: no path, and no coaching to set a parent PIN'); }
  // Step 5 follow-up: Google is on for sign-in but api/config reports adm:false (PIN rules for admin). A teacher who signed
  // in with Google has no PIN to re-enter: that session counts like a teacher PIN, after a fresh Google check of the same
  // account. A PIN teacher always re-enters the PIN (an open teacher tab is not enough).
  { const gOnly = () => { const b = JSON.parse(CLS); b.auth.admin = null; b.auth.teachers = [{ id: 'tg1', name: 'Багш Гэрэл', g: 'GSUB1' }]; return JSON.stringify(b); };
    const stubG = () => { const cbs = []; globalThis.MP.GA.mount = async (el, cb) => { cbs.push(cb); return true; }; return cbs; };
    const GT = { sub: 'GSUB1', email: 'g@example.com', name: 'Гэрэл', admin: false };
    let a = boot(gOnly(), '#home'); await tick(); let html = a.render('in-admin');
    ok(globalThis.MP.GA.on === false && /боломжгүй/.test(html) && !/data-a="go"/.test(html), 'Google teacher only, adm:false, nobody signed in: no admin path');
    a = boot(gOnly(), '#home'); await tick(); let cbs = stubG(); a.render('in-teacher'); await tick(); cbs[cbs.length - 1](null, GT);
    ok(a.role() === 'teacher' && a.sess().via === 'g', 'setup: the Google teacher is signed in (adm:false)');
    ok(/href="#in-admin"/.test(a.render('teacher')), 'teacher dashboard links to the first-admin claim while the device has no admin');
    html = a.render('in-admin'); await tick(); ok(/id="gbtn"/.test(html) && /Google-ээр дахин/.test(html) && !/data-a="go"/.test(html), 'signed-in Google teacher: claim offered behind a fresh Google check');
    const n0 = a.dialogs().length; a.click('go'); ok(a.dialogs().length === n0, 'signed-in Google teacher: no PIN-only shortcut');
    cbs[cbs.length - 1](null, { sub: 'OTHER', email: 'o@example.com', name: 'O', admin: false });
    ok(a.dialogs().length === n0 && a.dbg().st.auth.admin === null && a.toasts().some(t => /нэвтэрсэн багшийнх биш/.test(t)), 'Google check with another account: refused');
    cbs[cbs.length - 1](null, GT); let d = lastDlg(a); ok(a.dialogs().length === n0 + 1 && /Админы PIN үүсгэх/.test(d.innerHTML), 'Google check with the same account: admin PIN creation opens');
    await a.pin(d, '1357'); await a.pin(lastDlg(a), '1357'); await tick();
    ok(a.dbg().st.auth.admin === hash(SALT, '1357') && a.role() === 'admin', 'signed-in Google teacher: becomes the first admin');
    // A signed-in PIN teacher re-enters the teacher PIN.
    const b = JSON.parse(CLS); b.auth.admin = null; const raw = JSON.stringify(b);
    a = boot(raw, '#home', { sess: sealed(raw, { role: 'teacher', tid: 'tfix1', t: H.NOW, via: 'pin', name: 'Багш Оюун' }) }); await tick();
    ok(a.role() === 'teacher', 'setup: a PIN teacher is signed in');
    ok(!/href="#in-admin"/.test(boot(CLS, '#home', { sess: sealed(CLS, { role: 'teacher', tid: 'tfix1', t: H.NOW, via: 'pin', name: 'Багш Оюун' }) }).render('teacher')), 'no claim link once an admin exists');
    a = boot(raw, '#home', { sess: sealed(raw, { role: 'teacher', tid: 'tfix1', t: H.NOW, via: 'pin', name: 'Багш Оюун' }) }); await tick(); a.render('in-admin'); a.click('go'); d = lastDlg(a);
    ok(d && !/Админы PIN үүсгэх/.test(d.innerHTML) && /Багшийн PIN/.test(d.innerHTML), 'signed-in PIN teacher: asked for the teacher PIN again');
    await a.pin(d, '0000'); ok(a.dbg().st.auth.admin === null && lastDlg(a) === d, 'signed-in PIN teacher: a wrong PIN is refused');
    await a.pin(d, TPIN); ok(lastDlg(a) !== d && /Админы PIN үүсгэх/.test(lastDlg(a).innerHTML), 'signed-in PIN teacher: the right PIN opens admin PIN creation');
    // Google mode (adm:true): a teacher session never claims admin.
    a = boot(gOnly(), '#home', { google: true }); await tick(); a.render('in-teacher'); await tick(); a.mounts[a.mounts.length - 1](null, GT);
    ok(a.role() === 'teacher', 'setup: Google teacher signed in with adm:true'); html = a.render('in-admin'); const n2 = a.dialogs().length; a.click('go');
    ok(!/багшаар нэвтэрсэн|Google-ээр дахин/.test(html) && a.dialogs().length === n2 && a.dbg().st.auth.admin === null && !/href="#in-admin"/.test(a.render('teacher')), 'adm:true: a teacher session gets no claim');
    // A signed-in student on the Google-teacher device gets nothing.
    const rs = gOnly(); a = boot(rs, '#home', { sess: sealed(rs, { role: 'student', id: 'p1x', t: H.NOW }) }); await tick();
    ok(a.role() === 'student', 'setup: a student is signed in'); html = a.render('in-admin'); const n1 = a.dialogs().length; a.click('go');
    ok(!/Админы PIN үүсгэх|багшаар нэвтэрсэн/.test(html) && a.dialogs().length === n1 && a.dbg().st.auth.admin === null, 'signed-in student: no admin path (in-admin is not routed for a student; a stray "go" opens nothing)'); }
  { const a = boot(CLS, '#home'); await tick(); a.render('in-admin'); a.click('go'); const d = lastDlg(a); for (const c of APIN) a.press(d, 'k', c); a.press(d, 'x');
    for (let i = 0; i < 4; i++) { await tick(); await require('timers/promises').setTimeout(10); } a.flush();
    ok(a.role() === 'guest' && !a.sess(), 'PIN pad: «Болих» while the PIN is being checked cancels the sign-in'); }

  // ---------- 4. Only an admin creates teachers ----------
  { const b = JSON.parse(FRESH); b.profs = JSON.parse(CLS).profs; const a = boot(JSON.stringify(b), '#home'); await tick(); a.render('in-teacher');
    ok(!/id="tf"/.test(a.dom.app().innerHTML), 'no teacher and no admin: no self-registration form is shown');
    a.click('new'); ok(!/id="tf"/.test(a.dom.app().innerHTML + (a.dom.els['#reg'] || {}).innerHTML) && a.toasts().some(t => /админ алга/.test(t)), 'no admin on the device: "new teacher" is refused'); }
  { const a = boot(CLS, '#home'); await tick(); a.render('in-teacher'); a.click('new'); const d = lastDlg(a);
    ok(d && /pin-dots/.test(d.innerHTML) && /админы зөвшөөрөл/.test(d.innerHTML), 'new teacher asks for the admin PIN');
    await a.pin(d, '0000'); ok(!/id="tf"/.test((a.dom.els['#reg'] || {}).innerHTML || ''), 'wrong admin PIN: no teacher form');
    await a.pin(d, APIN); ok(/id="tf"/.test((a.dom.els['#reg'] || {}).innerHTML || ''), 'right admin PIN: the teacher form opens'); }
  { const a = boot(CLS, '#home', { google: true }); await tick(); a.render('in-teacher'); const n = a.dbg().st.auth.teachers.length;
    a.mounts[0](null, { sub: 'NEWT', email: 'newt@example.com', name: 'Шинэ', admin: false });
    ok(a.dbg().st.auth.teachers.length === n && a.role() === 'guest' && a.mounts.length === 2, 'Google mode: an unknown teacher account waits for admin approval');
    a.mounts[1](null, { sub: 'KID', email: 'kid@example.com', admin: false }); ok(a.dbg().st.auth.teachers.length === n, 'Google mode: approval by a non-admin account is refused');
    a.mounts[1](null, { sub: 'BOSS', email: 'boss@example.com', admin: true });
    ok(a.dbg().st.auth.teachers.length === n + 1 && a.role() === 'teacher' && a.sess().via === 'g', 'Google mode: after admin approval the teacher is created and signed in'); }

  // ---------- 5. Export: re-authentication, no PIN hash / e-mail / Google id anywhere ----------
  { const a = boot(EDGE, '#admin', { sess: adminSess(EDGE) }); a.render('admin'); const io = globalThis.document.querySelector('#io'); io.value = '';
    a.click('copy'); const d = lastDlg(a); ok(d && /pin-dots/.test(d.innerHTML) && io.value === '', 'full export asks for the admin PIN first');
    await a.pin(d, '9999'); ok(io.value === '', 'wrong PIN: nothing exported');
    await a.pin(d, APIN); let o = null; try { o = JSON.parse(io.value); } catch (e) { }
    ok(o && o.v === 1 && o.kind === 'mathlab-export' && Object.keys(o.profs).length === 3, 'right PIN: export written (format tag, every profile)');
    const { keys, vals } = scan(o || {}), BADK = ['pin', 'ppin', 'g', 'gmail', 'email', 'sess', 'auth', 'salt', 'admin', 'teachers'];
    ok(!keys.some(k => BADK.includes(k)), `export has no secret keys at any depth (found ${keys.filter(k => BADK.includes(k))})`);
    const secrets = [hash(SALT, APIN), hash(SALT, TPIN), 'fake-teacher-pin-hash', 'google-sub-0001', 'google-sub-0002', 'deep-hash'];
    ok(!vals.some(v => /@/.test(v)) && !secrets.some(x => io.value.includes(x)), 'export contains no e-mail address and no PIN hash or Google id value'); }
  { const a = boot(EDGE, '#home', { sess: sealed(EDGE, { role: 'student', id: 'p2x', t: H.NOW }) }); a.render('home'); a.clickG('dlall'); await tick();
    const o = a.blobs.length ? JSON.parse(await a.blobs[0].text()) : null;
    ok(o && JSON.stringify(Object.keys(o.profs)) === '["p2x"]' && !scan(o).keys.some(k => ['pin', 'ppin', 'g', 'gmail'].includes(k)), 'save-banner rescue copy as a student: only that student, no secrets'); }

  // ---------- 6. Import: PINs dropped, id collisions ask (replace with backup / keep both / skip) ----------
  const cls = JSON.parse(CLS), imp = JSON.parse(JSON.stringify(cls.profs.p1x)); imp.name = 'Файлын Бат'; imp.pts = 777; imp.pin = 'other-device-hash'; imp.ppin = 'x'; imp.g = 'sub'; imp.gmail = 'kid@example.com';
  const pnew = Object.assign(JSON.parse(JSON.stringify(cls.profs.p2x)), { id: 'pnew', name: 'Шинэ', pin: 'h' });
  const FILE = JSON.stringify({ v: 1, profs: { p1x: imp, pnew } });
  const importAs = async choice => { const a = boot(CLS, '#admin', { sess: adminSess(CLS) }); a.render('admin'); const before = a.store[KEY], b0 = baks(a.store).length;
    globalThis.document.querySelector('#io').value = FILE; a.click('imp'); const d = lastDlg(a);
    ok(d && /аль хэдийн бүртгэлтэй/.test(d.innerHTML) && /PIN арилна/.test(d.innerHTML) && a.store[KEY] === before, `import (${choice}): the id collision asks first and nothing is saved yet`);
    a.press(d, choice); return { a, st: JSON.parse(a.store[KEY]), b0 }; };
  { const { a, st, b0 } = await importAs('replace'); const bk = baks(a.store);
    ok(st.profs.p1x.name === 'Файлын Бат' && st.profs.p1x.pts === 777 && st.profs.pnew, 'replace: the file\'s profile replaces it, the new one is added');
    ok(bk.length === b0 + 1 && JSON.parse(a.store[bk[bk.length - 1]]).profs.p1x.name === cls.profs.p1x.name, 'replace: the existing data was backed up first');
    ok(st.profs.p1x.pin === null && st.profs.p1x.ppin === null && !('g' in st.profs.p1x) && !('gmail' in st.profs.p1x) && st.profs.pnew.pin === null, 'import drops PINs, Google id and e-mail'); }
  { const { st } = await importAs('both'); const ids = Object.keys(st.profs);
    ok(st.profs.p1x.name === cls.profs.p1x.name && st.profs.p1x_2 && st.profs.p1x_2.name === 'Файлын Бат (2)' && st.profs.p1x_2.id === 'p1x_2' && ids.length === 7, 'keep both: original untouched, file copy under a new id'); }
  { const { a, st } = await importAs('skip');
    ok(JSON.stringify(st.profs.p1x) === JSON.stringify(cls.profs.p1x) && st.profs.pnew && a.toasts().some(t => /1 сурагчийн өгөгдөл орлоо, 1 алгаслаа/.test(t)), 'skip: existing profile unchanged, the rest imported, skip reported'); }

  // ---------- 7. Wipe / delete: re-authentication and a backup first ----------
  { const a = boot(CLS, '#admin', { sess: adminSess(CLS) }); a.render('admin'); const before = a.store[KEY];
    a.click('wipe'); let d = lastDlg(a); await a.pin(d, '1111'); ok(a.store[KEY] === before && baks(a.store).length === 0, 'wipe with a wrong PIN: nothing happens');
    await a.pin(d, APIN); d = lastDlg(a); ok(/БҮХ өгөгдлийг устгах/.test(d.innerHTML) && a.store[KEY] === before, 'wipe: PIN accepted, then a confirmation');
    a.press(d, 'y'); const bk = baks(a.store), saved = JSON.parse(a.store[KEY]);
    ok(bk.length === 1 && Object.keys(JSON.parse(a.store[bk[0]]).profs).length === 5, 'wipe: a backup of all 5 students was written first');
    ok(Object.keys(saved.profs).length === 0 && a.role() === 'guest' && globalThis.sessionStorage.getItem(a.E.SKEY) === null, 'wipe: data cleared and the admin signed out');
    ok(/нөөц/.test(lastDlg(a).innerHTML), 'wipe: says where the backup is'); }
  { const a = boot(CLS, '#admin', { sess: adminSess(CLS) }); a.render('admin'); const before = a.store[KEY], set = globalThis.localStorage.setItem;
    globalThis.localStorage.setItem = (k, v) => { if (k.includes('.bak-')) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } set(k, v); };
    a.click('wipe'); await a.pin(lastDlg(a), APIN); a.press(lastDlg(a), 'y'); const d = lastDlg(a);
    ok(/зай алга/.test(d.innerHTML) && a.store[KEY] === before && Object.keys(a.dbg().st.profs).length === 5, 'wipe when no backup fits: offers a download first, nothing deleted yet');
    a.press(d, 'n'); ok(a.store[KEY] === before, 'cancelling the download: nothing deleted'); }
  { const a = boot(CLS, '#admin', { sess: adminSess(CLS) }); a.render('admin'); const set = globalThis.localStorage.setItem;
    const LIMIT = Math.floor(a.store[KEY].length * 1.5); // the CTO scenario: quota at 1.5x the live blob
    globalThis.localStorage.setItem = (k, v) => { const size = Object.keys(a.store).filter(x => x !== k).reduce((n, x) => n + a.store[x].length, 0) + String(v).length; if (size > LIMIT) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } set(k, v); };
    a.click('delp', { id: 'p3x' }); await a.pin(lastDlg(a), APIN); a.press(lastDlg(a), 'y'); const d = lastDlg(a);
    ok(/зай алга/.test(d.innerHTML) && a.dbg().st.profs.p3x, 'full storage: delete offers a download instead of refusing forever');
    a.press(d, 'dl'); await tick(); const o = a.blobs.length ? JSON.parse(await a.blobs[0].text()) : null;
    ok(o && o.profs.p3x && !scan(o).keys.includes('pin') && !JSON.parse(a.store[KEY]).profs.p3x, 'full storage: after the download the delete goes through (download has the data, no PINs)'); }
  { const a = boot(CLS, '#admin', { sess: adminSess(CLS) }); a.render('admin'); const set = globalThis.localStorage.setItem;
    globalThis.localStorage.setItem = (k, v) => { if (k.includes('.bak-')) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } set(k, v); };
    a.click('undemo'); ok(/зай алга/.test(lastDlg(a).innerHTML), 'full storage: removing demo students also offers the download'); }
  { const a = boot(CLS, '#admin', { sess: adminSess(CLS) }); a.render('admin');
    a.click('delp', { id: 'p3x' }); await a.pin(lastDlg(a), APIN); a.press(lastDlg(a), 'y'); const bk = baks(a.store);
    ok(!JSON.parse(a.store[KEY]).profs.p3x && bk.length === 1 && JSON.parse(a.store[bk[0]]).profs.p3x, 'delete profile: admin PIN, then a backup, then the delete'); }

  // ---------- 8. Backup list: download (re-auth, no secrets) and delete (confirm) ----------
  { const a = boot(EDGE, '#admin', { sess: adminSess(EDGE) }); a.store[KEY + '.bak-1789000000000'] = EDGE; a.store[KEY + '.bak-1789000000001'] = '{unreadable';
    const html = a.render('admin'); ok((html.match(/data-a="bdl"/g) || []).length === 2 && /Нөөц хуулбар/.test(html), 'admin page lists the stored backups');
    a.click('bdl', { k: KEY + '.bak-1789000000000' }); await a.pin(lastDlg(a), APIN); await tick();
    const o = a.blobs.length ? JSON.parse(await a.blobs[0].text()) : null;
    ok(o && o.kind === 'mathlab-export' && !scan(o).keys.some(k => ['pin', 'ppin', 'g', 'gmail', 'email'].includes(k)) && !scan(o).vals.some(v => /@/.test(v)), 'backup download: re-auth, then exported without PIN hashes or e-mail');
    a.click('bdel', { k: KEY + '.bak-1789000000001' }); ok(/pin-dots/.test(lastDlg(a).innerHTML) && KEY + '.bak-1789000000001' in a.store, 'backup delete asks for the admin PIN first');
    await a.pin(lastDlg(a), APIN); ok(KEY + '.bak-1789000000001' in a.store, 'backup delete then asks to confirm'); a.press(lastDlg(a), 'y'); ok(!(KEY + '.bak-1789000000001' in a.store) && (KEY + '.bak-1789000000000' in a.store), 'backup delete: only that backup removed');
    a.click('bdel', { k: KEY }); await a.pin(lastDlg(a), APIN); a.press(lastDlg(a), 'y'); ok(KEY in a.store, 'backup delete refuses a key that is not a backup'); }

  // ---------- 9. Students keep only the Google id; Step 4 removals in E.normState, sv stays 1 ----------
  { const a = boot(CLS, '#home', { google: true }); await tick(); a.render('in-student');
    a.mounts[0](null, { sub: 'KIDSUB', email: 'kid@example.com', name: 'Google Нэр', admin: false });
    const reg = (a.dom.els['#reg'] || {}).innerHTML || ''; ok(!reg.includes('kid@example.com') && globalThis.document.querySelector('#pn').value !== 'Google Нэр', 'student Google sign-up: e-mail not shown, Google name not prefilled'); }
  { H.installDeterminism(7, H.NOW); const store = H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE.concat(['pet'])); const E = globalThis.MP.E;
    for (const name of ['edge', 'hostile', 'class-of-5', 'legacy']) {
      const norm = o => { const r = Math.random; Math.random = () => 0.5; try { return E.normState(E.migrate(o)); } finally { Math.random = r; } };
      const raw = fx(name), A = JSON.parse(raw), m = norm(JSON.parse(raw)), again = norm(JSON.parse(JSON.stringify(m)));
      ok(Object.values(m.profs).every(p => !('gmail' in p)) && m.sess === null && m.sv === 1, `${name}: load removes student gmail and the stored session; sv stays 1`);
      ok(JSON.stringify(again) === JSON.stringify(m), `${name}: the removal is idempotent`);
      ok(Object.values(A.profs).every(p => !p.g || m.profs[p.id].g === p.g), `${name}: students keep the opaque Google id`);
      if (name !== 'hostile') ok(JSON.stringify((m.auth || {}).teachers) === JSON.stringify((A.auth || {}).teachers || []), `${name}: teachers' records are not touched`);
      store[KEY] = raw; const st = E.load(); ok(!E.recovery && st.sv === 1, `${name}: loads at sv 1`); E.save(st); ok(!/student@example\.com/.test(store[KEY]) && JSON.parse(store[KEY]).sess === null && JSON.parse(store[KEY]).sv === 1, `${name}: saved blob has no student e-mail and no session`); } }

  // ---------- 10. Google mode needs a client id AND an admin list; sticky once seen (offline does not reopen PIN admin) ----------
  { H.installDeterminism(7, H.NOW); const store = H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL);
    const run = async answer => { delete globalThis.MP; H.loadFiles(H.ALL); globalThis.fetch = answer; await globalThis.MP.GA.cfg(); return globalThis.MP.GA.on; };
    ok(await run(async () => ({ ok: true, json: async () => ({ gid: 'CID', adm: false }) })) === false, 'client id but empty admin list: PIN rules (GA.on false)');
    ok(await run(async () => { throw new Error('offline'); }) === false, 'offline on a device that never saw Google mode: PIN rules');
    ok(await run(async () => ({ ok: true, json: async () => ({ gid: 'CID', adm: true }) })) === true && store['mathchin.v1.gmode'] === '1', 'client id and admin list: Google mode, remembered on the device');
    ok(await run(async () => { throw new Error('offline'); }) === true, 'offline after Google mode was seen: Google mode stays on (no PIN-admin path)');
    ok(await run(async () => ({ ok: false, json: async () => ({}) })) === true, 'config error after Google mode was seen: stays on');
    ok(await run(async () => ({ ok: true, json: async () => ({ gid: null, adm: false }) })) === false && !('mathchin.v1.gmode' in store), 'config answered without client id: Google mode off again, flag removed'); }

  // ---------- 11. Rescue download only for a signed-in owner; cur follows only a valid session ----------
  { const a = boot(EDGE, '#home'); a.render('home'); a.clickG('dlall'); await tick();
    ok(a.blobs.length === 0 && a.toasts().some(t => /нэвтэрнэ/.test(t)), 'guest: the save-banner download gives nothing'); }
  { const a = boot(EDGE, '#teacher', { sess: sealed(EDGE, { role: 'teacher', tid: 'tg2', via: 'pin', t: H.NOW }) }); a.clickG('dlall'); await tick();
    const o = a.blobs.length ? JSON.parse(await a.blobs[0].text()) : null; ok(o && Object.keys(o.profs).length === 3, 'teacher: the rescue download has every student'); }
  { const a = boot(EDGE, '#home', { sess: sealed(EDGE, { role: 'student', id: 'p2x', t: H.NOW }) }); a.dbg().st.cur = 'p1x'; a.clickG('dlall'); await tick();
    const o = a.blobs.length ? JSON.parse(await a.blobs[0].text()) : null; ok(o && JSON.stringify(Object.keys(o.profs)) === '["p2x"]', 'rescue download follows the signed-in child (sess.id), not st.cur'); }
  { const b = JSON.parse(CLS); b.cur = 'p1x'; const a = boot(JSON.stringify(b), '#home', { sess: { role: 'student', id: 'p2x', t: H.NOW } });
    ok(a.dbg().st.cur === 'p1x' && a.role() === 'guest', 'an unsealed student session does not move cur'); }

  // Profile (origin/main d46a764): a student who sets or removes their own PIN stays signed in (the session is re-sealed).
  { const a = boot(CLS, '#home', { sess: sealed(CLS, { role: 'student', id: 'p1x', t: H.NOW }) }); await tick(); ok(a.role() === 'student', 'profile setup: student signed in');
    a.render('profile'); a.click('pin'); await a.pin(lastDlg(a), '1357'); await a.pin(lastDlg(a), '1357');
    ok(a.dbg().st.profs.p1x.pin === hash(SALT, '1357') && a.role() === 'student', 'profile: setting my PIN keeps me signed in (' + a.role() + ')');
    a.click('nopin'); await a.pin(lastDlg(a), '1357'); ok(a.dbg().st.profs.p1x.pin === null && a.role() === 'student', 'profile: removing my PIN keeps me signed in (' + a.role() + ')'); }

  console.log(`auth: ${total} assertions, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
