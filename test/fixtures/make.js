// REGENERATE ONLY ON PURPOSE: these fixtures are the saved-data compatibility contract (golden localStorage blobs
// captured from the app's real engine/pet code at HEAD 35c3168). Regenerate only when a change to the saved-data
// shape is deliberate and has a migration + a review; never to "make a failing test pass". Usage: node test/fixtures/make.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar'; // day keys (cnt/dc) depend on the local time zone
const fs = require('fs'), path = require('path');
const H = require('../harness.js');

const DAY = 864e5;
function build() {
  const clock = H.installDeterminism(20260914, H.NOW);
  H.installStorage(); H.installDOM(); H.loadFiles(H.ENGINE.concat(['snd', 'pet']));
  const MP = globalThis.MP, E = MP.E, Pet = MP.Pet;
  const errKeys = Object.keys(MP.K);
  const rnd = () => Math.random();
  const fresh = () => { const s = E.fresh(); s.auth.salt = 'fixedsalt'; return s; };
  const mkProf = (st, name, gr, interests, born) => { clock.t = born; const p = E.newProf(name, gr, interests); p.id = 'p' + (Object.keys(st.profs).length + 1) + 'x'; st.profs[p.id] = p; if (!st.cur) st.cur = p.id; return p; };
  const it = p => ({ p, tries: 0, help: 0, t0: clock.t - 6000 });
  const wrong = () => ({ ok: false, err: { k: errKeys[Math.floor(rnd() * errKeys.length)] } });
  const tick = ms => { clock.t += ms; };

  // Run the real diagnostic with a seeded mix of right and wrong answers.
  function diagnose(p, okRate) {
    let q = E.diagStart(p, {}), guard = 0;
    while (q && guard++ < 400) { const good = rnd() < okRate; tick(8000); E.diagAnswer(p, q, good ? { ok: true } : wrong(), 8000); q = E.diagNext(p); }
    E.diagFinish(p); E.award(p, E.PTS.diag); p.last = clock.t;
  }
  // Practise one skill for `n` answers (real E.start/E.item/E.answer); wrongRate adds mistakes.
  function practise(p, id, n, wrongRate) {
    E.start(p, id);
    for (let i = 0; i < n && p.cur; i++) { const x = it(E.item(p)); tick(9000); const r = rnd() < wrongRate ? E.answer(p, x, wrong()) : E.answer(p, x, { ok: true }); if (r.act === 'hint' || r.act === 'example') { tick(5000); E.answer(p, it(x.p), { ok: true }); } }
  }
  function reviews(p, n) { for (let i = 0; i < n; i++) { const x = E.item(p, 'review'); if (!x) break; tick(7000); E.answer(p, it(x), { ok: true }); } }
  const gradeIds = (gr, k) => MP.skills.filter(s => s.gr === gr && !s.el).slice(0, k).map(s => s.id);

  const out = {};

  // 1. fresh: a new student right after the diagnostic (no pet yet).
  { const st = fresh(); const p = mkProf(st, 'Болд', 5, ['sport', 'animals'], H.NOW - 2 * 3600e3); diagnose(p, 0.7); st.sess = { role: 'student', id: p.id, t: clock.t }; out.fresh = st; }

  // 2. mid-practice: several skills at different levels, mastered/due reviews, points, a pet, a month of log.
  { clock.t = H.NOW - 40 * DAY; const st = fresh(); const p = mkProf(st, 'Сарнай', 7, ['art', 'tech', 'nature'], H.NOW - 40 * DAY); diagnose(p, 0.6);
    const ids = gradeIds(7, 8).concat(gradeIds(6, 2));
    p.pet = Pet.newPet('hurga', 'Цагаан'); p.pet.food = 3;
    ids.forEach((id, i) => { clock.t = H.NOW - (36 - i * 4) * DAY; practise(p, id, i < 4 ? 40 : 6 + i, i % 3 === 0 ? 0.35 : 0.1); p.pet.xp += 12; });
    clock.t = H.NOW - 3 * DAY; reviews(p, 3);
    clock.t = H.NOW - 30 * 6e4; practise(p, ids[5], 3, 0);
    p.mile = 2; p.theme = MP.Stars.THEMES[1][0]; p.fs = 1.12; p.goal = { daily: 10, days: [] }; p.pet.acc.push('scarf', 'hat'); p.pet.wear.push('scarf');
    p.refl.push({ t: H.NOW - 5 * DAY, id: ids[0], v: 2 }); p.last = H.NOW - 30 * 6e4; clock.t = H.NOW;
    st.sess = { role: 'student', id: p.id, t: clock.t }; out['mid-practice'] = st; }

  // 3. pets-full: all six kinds at assorted stages, full wardrobe and every background.
  { const st = fresh(); const kinds = Object.keys(Pet.KINDS), xps = [0, 14, 75, 260, 640, 2300];
    const wearAll = Pet.SHOP.filter(x => ['wear'].includes(x[0])).map(x => x[1]);
    kinds.forEach((k, i) => { const p = mkProf(st, 'Тоглогч' + (i + 1), [3, 5, 7, 9, 11, 12][i], ['animals'], H.NOW - (60 - i) * DAY); clock.t = H.NOW - (50 - i) * DAY; diagnose(p, 0.8);
      gradeIds(p.gr, 2).forEach((id, j) => practise(p, id, 12 + j * 4, 0.1));
      const pet = p.pet = Pet.newPet(k, Pet.KINDS[k].n + i); pet.xp = xps[i]; pet.food = i * 2; pet.fed = H.NOW - i * DAY; pet.joy = 40 + i * 10; pet.jt = H.NOW - i * 3600e3;
      pet.acc = Pet.SHOP.filter(x => Pet.forKind(x[0], k) && x[1] !== 'car' && x[1] !== 'fly').map(x => x[1]);
      if (k === 'robot') pet.acc.push('car'); if (k === 'hiimori') pet.acc.push('fly');
      pet.wear = wearAll.filter((id, n) => (n + i) % 2 === 0); if (k === 'robot') pet.wear.push('head3', 'arm2', 'body3', 'shield', 'jet'); if (k === 'hiimori') pet.wear.push('mane', 'saddle', 'wing2');
      pet.col = ['base', 'gold', 'sky', 'rose', 'mint', 'night'][i]; pet.bg = ['tal', 'gobi', 'nuur', 'naadam', 'space', 'tal'][i];
      pet.car = k === 'robot' && Pet.stage(pet.xp) >= 3; pet.fly = k === 'hiimori' && Pet.stage(pet.xp) >= 3;
      pet.best = { star: 12 + i, mem: 6, race: 3 + i, jump: 20, pop: 9, shagai: 4, simon: 7, whack: 15 }; p.pts += 500 + i * 40; p.ptsAll += 900 + i * 60; p.mile = i + 1; p.last = H.NOW - i * DAY; });
    clock.t = H.NOW; st.sess = { role: 'student', id: st.cur, t: clock.t }; out['pets-full'] = st; }

  // 4. class-of-5: one teacher and five students in different grades, progress and activity.
  { const st = fresh(); st.auth.teachers.push({ id: 'tfix1', name: 'Багш Оюун', pin: 'hash-not-a-real-pin', g: 'google-sub-0003', gmail: 'oyuun@example.com' }); st.auth.admin = 'hash-not-a-real-admin-pin';
    const grades = [4, 5, 5, 6, 8], names = ['Анар', 'Билгүүн', 'Цэцэг', 'Дорж', 'Энхээ'], kinds = ['robot', 'botgo', null, 'unaga', 'irves'];
    names.forEach((n, i) => { const p = mkProf(st, n, grades[i], [['sport'], ['tech', 'money'], ['art'], ['animals', 'nature'], ['tech']][i], H.NOW - (30 + i) * DAY); clock.t = H.NOW - (28 - i) * DAY; diagnose(p, 0.45 + i * 0.1);
      gradeIds(p.gr, 3).forEach((id, j) => { clock.t = H.NOW - (20 - i - j * 3) * DAY; practise(p, id, 10 + i * 6, i === 3 ? 0.5 : 0.12); });
      if (i === 3) { for (let k = 0; k < 4; k++) E.answer(p, it(E.start(p, gradeIds(p.gr, 4)[3])), wrong()); } // a struggling student: gives the teacher flags
      if (kinds[i]) { p.pet = Pet.newPet(kinds[i], n + 'ийн амьтан'); p.pet.xp = 20 + i * 40; } p.last = H.NOW - i * DAY; });
    st.set.yr = { 5: gradeIds(5, 3)[2] }; clock.t = H.NOW; st.sess = { role: 'teacher', id: null, t: clock.t, tid: 'tfix1', name: 'Багш Оюун', gmail: 'oyuun@example.com' }; out['class-of-5'] = st; }

  // 5. legacy: the oldest shape E.load still accepts (the import validator's minimum: id, name, gr, sk, log);
  //    no auth/set/sess, no cnt/tot/pet/pin/ppin/pts/goal, and skill entries without the later pk/nl fields.
  { const st = fresh(); const p = mkProf(st, 'Хуучин', 6, [], H.NOW - 300 * DAY); diagnose(p, 0.6); gradeIds(6, 3).forEach(id => practise(p, id, 25, 0.1)); clock.t = H.NOW;
    const min = { id: p.id, name: p.name, gr: p.gr, sk: p.sk, log: p.log };
    Object.values(min.sk).forEach(s => { delete s.pk; delete s.nl; });
    min.log.forEach(l => { delete l.ms; delete l.idk; });
    out.legacy = { v: 1, profs: { [p.id]: min }, cur: p.id }; }
  // 6. edge: rarely-used fields and shapes (kept apart so the other fixtures stay realistic).
  { const st = fresh(); st.auth.teachers.push({ id: 'tg1', name: 'Google Багш', g: 'google-sub-0001', gmail: 'teacher@example.com' }, { id: 'tg2', name: 'PIN Багш', pin: 'fake-teacher-pin-hash' });
    st.auth.admin = 'fake-admin-pin-hash'; st.set.month = 1800; st.set.yr = { 6: gradeIds(6, 4)[3] };
    // A: old diagnostic result shape, repeated reviews (box > 1), challenge + lesson log entries, badges, attitude entries, PIN hashes, Google link, snd off, demo flag.
    const a = mkProf(st, 'Онцгой', 6, ['money', 'nature'], H.NOW - 120 * DAY); clock.t = H.NOW - 118 * DAY; diagnose(a, 0.6);
    { const r = a.diags[0]; a.diags[0] = { t: r.t, items: r.items, k: r.k, read: r.read, idk: r.idk, gr: r.gr, st: r.st }; } // pre-"map" result shape (V.result -> resultOld)
    clock.t = H.NOW - 110 * DAY; diagnose(a, 0.8);
    gradeIds(6, 2).forEach((id, i) => { clock.t = H.NOW - (100 - i * 10) * DAY; practise(a, id, 40, 0.05); });
    [2, 5, 11, 26, 61].forEach(d => { clock.t += d * DAY; reviews(a, 2); }); // each correct review moves the skill up one Leitner box
    clock.t = H.NOW - 2 * DAY; for (let i = 0; i < 4; i++) { const x = E.item(a, 'challenge'); tick(9000); E.answer(a, it(x), i % 2 ? wrong() : { ok: true }); if (i % 2) E.answer(a, it(x), wrong()); }
    a.log.push({ t: clock.t, id: gradeIds(6, 1)[0], m: 't', ok: null, ms: 45000 }); // lesson view, as app.js writes it
    a.att.push({ t: H.NOW - 118 * DAY, round: 0, a: ['12', null, '3/4'] }); a.badges = [E.mKey(H.NOW - 30 * DAY), E.mKey(H.NOW - 60 * DAY)];
    a.pin = 'fake-student-pin-hash'; a.ppin = 'fake-parent-pin-hash'; a.g = 'google-sub-0002'; a.gmail = 'student@example.com'; a.snd = false; a.demo = true;
    a.sk[gradeIds(6, 5)[4]] = { st: 'ok', lv: 3, run: 0, err: 0, n: 12, ok: 12, fails: 0, box: 0, due: 0, k: {}, mast: 0, pk: 0.97, nl: 0 }; // 'ok' is never written by current code, but okSt() and old data use it
    E.S(a, gradeIds(6, 6)[5]); // st 'new'
    a.pet = Pet.newPet('botgo', 'Нойрмог'); a.pet.nap = true; a.pet.xp = 90; a.last = H.NOW - DAY;
    // B: a student who got stuck and was sent down to a prerequisite (non-empty stack).
    const b = mkProf(st, 'Гацсан', 8, [], H.NOW - 20 * DAY); clock.t = H.NOW - 19 * DAY; diagnose(b, 0.4);
    { const id = MP.skills.find(k => k.gr === 8 && !k.el && k.p.some(q => MP.byId[q] && MP.byId[q].gr <= 8)).id; E.start(b, id); E.S(b, id).lv = 1; const x = it(E.item(b)); for (let i = 0; i < 3; i++) E.answer(b, x, wrong()); }
    // C: a diagnostic that is still running (dg set).
    const c = mkProf(st, 'Дундуур', 4, ['art'], H.NOW - DAY); clock.t = H.NOW - 3600e3; let q = E.diagStart(c, {}); for (let i = 0; i < 4 && q; i++) { tick(8000); E.diagAnswer(c, q, { ok: true }, 8000); q = E.diagNext(c); }
    clock.t = H.NOW; st.cur = a.id; st.sess = { role: 'parent', id: a.id, t: clock.t, gmail: 'parent@example.com' }; out.edge = st; }
  return out;
}

if (require.main === module) {
  const out = build();
  for (const [name, blob] of Object.entries(out)) {
    const f = path.join(__dirname, name + '.json'); fs.writeFileSync(f, JSON.stringify(blob, null, 1) + '\n');
    const n = Object.keys(blob.profs).length; console.log('wrote', path.relative(process.cwd(), f), fs.statSync(f).size + ' bytes,', n + ' profile(s)');
  }
}
module.exports = { build };
