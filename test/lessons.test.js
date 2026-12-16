// Redesign phase 4: the short «Ойлгоё» lessons (g3_place, g3_mult, g4_dec) in the real app.js, driven like a keyboard user:
//  1. every control the lesson asks for is a native <button type="button"> (Enter/Space) that is not disabled, or the
//     labelled range; the lesson is walked step by step to the end by pressing only such controls;
//  2. «Цааш» is never a disabled button: before the step is done it is aria-disabled, does not advance and repeats what
//     to do; after it is done it advances; the last step goes to practice and logs one m 't' line ("lesson seen");
//  3. «Цааш» never gets stuck: after 150 random presses on enabled controls the step can still be finished;
//  4. markup: one h1, a progressbar with the step number, decimal comma in every visible text, the teachers' fixes;
//  5. reachable: the grade page «Ойлгоё» row opens it; a new topic offers it once (E.lessonNew), × closes it;
//  6. other skills keep the classic lesson.
// Run: node test/lessons.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./harness.js');
let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');
const FX = fs.readFileSync(path.join(__dirname, 'fixtures', 'class-of-5.json'), 'utf8');

function boot(edit, hash) {
  H.installDeterminism(7, H.NOW); const store = H.installStorage(); const dom = H.installDOM();
  delete globalThis.MP; H.loadFiles(H.ALL);
  const b = JSON.parse(FX); b.sess = { role: 'student', id: 'p1x', t: H.NOW }; if (edit) edit(b.profs.p1x);
  store['mathchin.v1'] = H.signIn(JSON.stringify(b)); globalThis.location.hash = hash || '#home'; globalThis.location.hostname = 'localhost';
  vm.runInThisContext(appSrc, { filename: 'app.js' });
  const app = dom.app(), dbg = () => globalThis.MP.dbg();
  const click = (a, ds) => (app._L.click || []).forEach(f => f({ target: { closest: s => (s === '[data-a]' ? { dataset: Object.assign({ a }, ds || {}) } : null) }, preventDefault() { } }));
  const render = view => { app.innerHTML = ''; globalThis.location.hash = '#' + view; (dom.listeners.hashchange || []).forEach(f => f()); return app.innerHTML; };
  return { store, dom, app, dbg, click, render, html: () => app.innerHTML, srl: () => (dom.els['#srl'] || {}).textContent || '', hint: () => dom.els['#lhint'] };
}
// The enabled controls of the current lesson screen, as a keyboard user would tab to them.
const controls = h => [...h.matchAll(/<button type="button"([^>]*)data-a="lc" data-v="([^"]+)"([^>]*)>/g)].filter(m => !/\sdisabled\b/.test(m[1] + m[3])).map(m => m[2]);
const visText = h => h.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ');
// What a child would press next to finish the step (a "keyboard script" computed from the lesson's own state).
const SOLVE = {
  g3_place: [s => (s.u >= 10 ? 'group' : 'u+'), () => 'p1', () => 'sw', () => 'c306'],
  g3_mult: [() => 'next', s => (s.r < 6 ? 'r:1' : 'r:-1'), () => 'rot', s => (s.sp > 1 ? 'sp:-1' : 'sp:1')],
  g4_dec: [s => (s.n < 50 ? 'p' : 'm'), s => (s.n > 25 ? 'z' : s.n <= 15 ? 't' : 'h'), s => (s.v > 0.25 + 1e-9 ? 'm' : 'p'), () => 'c0,4']
};
const NSTEP = { g3_place: 4, g3_mult: 4, g4_dec: 4 };
const T0 = { g3_place: 'Орны утга', g3_mult: 'Үржих: эгнээтэй тор', g4_dec: 'Аравтын бутархай' };

for (const id of Object.keys(SOLVE)) {
  // 5. From the grade page «Ойлгоё» row.
  const c = boot(p => { p.gr = id === 'g4_dec' ? 4 : 3; });
  c.render('path'); c.click('les', { id });
  ok(/^#?learn$/.test(globalThis.location.hash), `${id}: «Ойлгоё» on the grade page opens #learn`);
  let h = c.render('learn');
  ok(h.includes(`<div class="lsn" data-les="${id}">`), `${id}: the short lesson is shown (not the classic one)`);
  const L = () => c.dbg().mem.lesson;
  for (let i = 0; i < NSTEP[id]; i++) {
    h = c.html(); const last = i === NSTEP[id] - 1;
    ok((h.match(/<h1\b/g) || []).length === 1 && h.includes(`Ойлгоё · ${T0[id]} · ${i + 1}/${NSTEP[id]}`), `${id} step ${i + 1}: one h1 and «Ойлгоё · ${T0[id]} · ${i + 1}/${NSTEP[id]}»`);
    ok(new RegExp(`role="progressbar"[^>]*aria-valuemax="${NSTEP[id]}" aria-valuenow="${i + 1}"`).test(h), `${id} step ${i + 1}: progressbar says ${i + 1} of ${NSTEP[id]}`);
    ok(/<button class="btn pri blk" type="button" data-a="lgo" id="lgo" aria-disabled="true" aria-describedby="lhint">/.test(h) && !/data-a="lgo"[^>]*\sdisabled/.test(h), `${id} step ${i + 1}: «${last ? 'Дасгал руу' : 'Цааш'}» starts aria-disabled, never a disabled button`);
    ok(h.includes(last ? 'Дасгал руу' : 'Цааш'), `${id} step ${i + 1}: the button says ${last ? 'Дасгал руу' : 'Цааш'}`);
    ok(!/\d\.\d/.test(visText(h)), `${id} step ${i + 1}: decimal comma in every visible text (${(visText(h).match(/\S*\d\.\d\S*/) || [''])[0]})`);
    ok(!/<(div|span|p|li|i)\b[^>]*\b(onclick|tabindex="0")/.test(h) && !/role="button"/.test(h), `${id} step ${i + 1}: no clickable non-buttons`);
    // 2. Early «Цааш»: no advance, the hint says what to do (in #lhint and in the live region).
    const before = L().i; c.click('lgo');
    ok(L() && L().i === before && c.hint().textContent && c.srl() === c.hint().textContent, `${id} step ${i + 1}: early «Цааш» stays and repeats the task («${c.hint().textContent}»)`);
    // 3. Random presses never trap the step.
    { const save = JSON.stringify(L().s); let rnd = 1;
      for (let k = 0; k < 150; k++) { const cs = controls(c.html()); if (!cs.length) break; rnd = (rnd * 48271) % 2147483647; c.click('lc', { v: cs[rnd % cs.length] }); }
      let n = 0; while (/aria-disabled="true" aria-describedby="lhint"/.test(c.html()) && n < 60) { const v = SOLVE[id][i](L().s); ok(controls(c.html()).includes(v), `${id} step ${i + 1}: after random presses, «${v}» is an enabled button`); c.click('lc', { v }); n++; }
      ok(n < 60, `${id} step ${i + 1}: still finishable after 150 random presses`);
      L().s = JSON.parse(save); c.click('lc', { v: '__none__' }); } // back to the step's start, redrawn
    // 1. Keyboard script: only enabled native buttons, until «Цааш» is live.
    let n = 0;
    while (/data-a="lgo" id="lgo" aria-disabled="true"/.test(c.html()) && n < 60) { const v = SOLVE[id][i](L().s), cs = controls(c.html());
      ok(cs.includes(v), `${id} step ${i + 1}: «${v}» is an enabled <button type="button"> (got ${cs.join(' ')})`); if (!cs.includes(v)) break;
      c.click('lc', { v }); n++; ok(c.srl() === ((/<h1 class="ls-say" id="lsay" tabindex="-1">([^<]*)<\/h1>/.exec(c.html()) || [])[1] || '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&'), `${id} step ${i + 1}: the new sentence is read out (#srl)`); }
    ok(n > 0 && n < 60 && /<button class="btn pri blk" type="button" data-a="lgo" id="lgo">/.test(c.html()) && /<p class="ls-hint" id="lhint" hidden>/.test(c.html()), `${id} step ${i + 1}: done in ${n} presses, «Цааш» is live and the hint is hidden`);
    if (!last) { c.click('lgo'); ok(L() && L().i === i + 1, `${id} step ${i + 1}: «Цааш» goes to step ${i + 2}`); }
  }
  const log0 = c.dbg().st.profs.p1x.log.filter(l => l.id === id && l.m === 't').length;
  c.click('lgo'); h = c.html();
  ok(c.dbg().mem.lesson === null && /<div class="abar" id="abar">/.test(h), `${id}: the last «Дасгал руу» opens practice`);
  ok(c.dbg().st.profs.p1x.log.filter(l => l.id === id && l.m === 't').length === log0 + 1 && globalThis.MP.E.lessonNew(c.dbg().st.profs.p1x, id) === false, `${id}: one "lesson seen" log line; the topic is no longer new`);
}

// The number line also takes its range input (arrow keys on the slider): change sets the value and redraws.
{ const c = boot(p => { p.gr = 4; }); c.render('path'); c.click('les', { id: 'g4_dec' }); c.render('learn'); const L = () => c.dbg().mem.lesson;
  for (let i = 0; i < 2; i++) { while (/aria-disabled="true" aria-describedby="lhint"/.test(c.html())) c.click('lc', { v: SOLVE.g4_dec[i](L().s) }); c.click('lgo'); }
  ok(L().i === 2 && /<label for="lrg">Зөөх цэг: <b id="lrgv">0,8<\/b><\/label><input id="lrg" type="range" min="0" max="1" step="0.05" value="0.8" aria-valuetext="0,8">/.test(c.html()), 'dec step 3: a labelled range with a comma value text');
  const fire = (t, v) => (c.app._L[t] || []).forEach(f => f({ target: { id: 'lrg', value: v } }));
  fire('input', '0.25'); ok(L().s.v === 0.25 && /aria-disabled="true"/.test(c.html()), 'dec step 3: dragging (input) moves the value without a redraw');
  fire('change', '0.25'); ok(/<button class="btn pri blk" type="button" data-a="lgo" id="lgo">/.test(c.html()) && /0,25 нь 0 ба 0,5-ын яг дунд\./.test(c.html()), 'dec step 3: setting 0,25 on the slider finishes the step'); }

// 4. The primary teacher's lesson fixes, read from the rendered steps.
{ const c = boot(p => { p.gr = 4; }); c.render('path'); c.click('les', { id: 'g4_dec' }); let h = c.render('learn');
  ok(/<span class="hl">0<\/span> <span class="ls-sm">= 0 нүд<\/span>/.test(h), 'dec 1 (fix 14): 0 cells read «0», not «0,0»');
  for (let k = 0; k < 10; k++) c.click('lc', { v: 'p' }); ok(/<span class="hl">1<\/span>/.test(c.html()), 'dec 1 (fix 14): 100 cells read «1»');
  const L = () => c.dbg().mem.lesson; L().s.n = 50; c.click('lc', { v: '__none__' }); c.click('lgo');
  L().s.n = 25; c.click('lc', { v: '__none__' }); ok(c.html().includes('0,5 бол 50 нүд, 0,25 бол 25 нүд. 50 &gt; 25.') || c.html().includes('0,5 бол 50 нүд, 0,25 бол 25 нүд. 50 > 25.'), 'dec 2 (fix 3): «0,5 бол 50 нүд, 0,25 бол 25 нүд. 50 > 25.»');
  c.click('lgo'); L().s.v = 0.25; c.click('lc', { v: '__none__' }); c.click('lgo'); h = c.html();
  ok(h.includes('Аль нь их вэ: 0,4 уу, 0,35 уу?') && !/<svg[^>]*aria-label="100 нүднээс 50/.test(h) && /0,4 <span class="ls-sm">\?<\/span> 0,35/.test(h), 'dec 4 (fix 1): asks 0,4 or 0,35 with no 0,5 picture');
  c.click('lc', { v: 'c0,35' }); ok(c.html().includes('Хоёуланг нь зууны нэгээр бичье: 0,40 ба 0,35.'), 'dec 4 (fix 2): «Хоёуланг нь»'); }
{ const c = boot(); c.render('path'); c.click('les', { id: 'g3_place' }); let h = c.render('learn'); const L = () => c.dbg().mem.lesson;
  for (let k = 0; k < 5; k++) c.click('lc', { v: 'u+' }); h = c.html();
  ok(h.includes('Нэгжийн оронд зөвхөн нэг цифр бичигдэнэ.') && !h.includes('багтахгүй'), 'place 1 (fix 5): one digit per place');
  c.click('lc', { v: 'group' }); for (let k = 0; k < 12; k++) c.click('lc', { v: 'u+' });
  ok(L().s.t === 3 && L().s.u === 9 && /<button class="btn pri blk" type="button" data-a="lgo" id="lgo">/.test(c.html()), 'place 1 (fix 4): after the regroup the units stop at 9, the tens stay 3 and «Цааш» stays live');
  L().s = { t: 4, u: 0 }; c.click('lc', { v: '__none__' }); ok(/<button class="btn pri blk" type="button" data-a="lgo" id="lgo">/.test(c.html()), 'place 1 (fix 4): done is t >= 3, so a 4th ten never traps «Цааш»');
  c.click('lgo'); c.click('lc', { v: 'p1' }); c.click('lgo'); h = c.html(); ok(h.includes('«7» цифрийн утга: 700'), 'place 3 (fix 6): «7» цифрийн утга');
  c.click('lc', { v: 'sw' }); c.click('lgo'); c.click('lc', { v: 'c3006' }); ok(c.html().includes('3006 гэвэл 3 мянга болно. Блокоос мянга харагдаж байна уу?'), 'place 4 (fix 8): its own hint for 3006');
  c.click('lc', { v: 'c306' }); ok(c.html().includes('Хоосон оронд 0 бичнэ.'), 'place 4 (fix 7): «Хоосон оронд 0 бичнэ.»'); }
{ const c = boot(); c.render('path'); c.click('les', { id: 'g3_mult' }); c.render('learn'); const L = () => c.dbg().mem.lesson;
  for (let k = 0; k < 3; k++) c.click('lc', { v: 'next' }); ok(c.html().includes('4-ийг 3 удаа нэмлээ: 4 + 4 + 4 = 12.'), 'mult 1 (fix 13): 4 + 4 + 4 = 12');
  c.click('lgo'); let h = c.html();
  ok(h.includes('Тоогоо эгнээнд жагсаалаа. Үүнийг 4 × 3 гэж бичнэ.') && !/[Шш]агай/.test(visText(h)), 'mult 2 (fixes 9, 13): counters, not shagai; 4 × 3 introduced');
  ok(h.indexOf('id="ls-p">Эгнээ бүрд') > 0 && h.indexOf('id="ls-p">Эгнээ бүрд') < h.indexOf('id="ls-r">Эгнээ<'), 'mult 2 (fix 11): «Эгнээ бүрд» stepper before «Эгнээ»');
  ok(h.includes('Ойлгоё · Үржих: эгнээтэй тор') && /aria-label="Эгнээ ба баганатай тор: 3 эгнээ, эгнээ бүрд 4"/.test(h), 'mult 2 (fix 12): title «Үржих: эгнээтэй тор»; 4 × 3 = 3 rows of 4 in the picture');
  c.click('lc', { v: 'r:1' }); c.click('lgo'); c.click('lc', { v: 'rot' }); h = c.html();
  ok(h.includes('Одоо 4 эгнээ, эгнээ бүрд 3. Нийт 12 хэвээр.') && /aria-label="Эгнээ ба баганатай тор: 4 эгнээ, эгнээ бүрд 3"/.test(h), 'mult 3 (fix 10): rows and per-row named after the turn'); }

// 5. A new topic offers its lesson once (practice opens it), × closes it back to practice, and the classic lesson stays for others.
{ const c = boot(p => { p.gr = 3; p.cur = 'g3_mult'; delete p.sk.g3_mult; p.log = p.log.filter(l => l.id !== 'g3_mult'); p.diags = p.diags && p.diags.length ? p.diags : [{ t: H.NOW, r: {} }]; });
  ok(globalThis.MP.E.lessonNew(c.dbg().st.profs.p1x, 'g3_mult') === true, 'E.lessonNew: an untouched topic is new');
  let h = c.render('learn'); ok(h.includes('data-les="g3_mult"'), 'new topic: practice offers the short lesson first');
  c.click('lx'); h = c.html(); ok(c.dbg().mem.lesson === null && /<div class="abar" id="abar">/.test(h), '× closes the lesson to practice');
  h = c.render('learn'); ok(!h.includes('data-les=') && /id="abar"/.test(h), 'offered once: the next visit goes straight to practice'); }
{ const c = boot(p => { p.gr = 3; }); c.render('path'); c.click('les', { id: 'g3_add' }); const h = c.render('learn');
  ok(!h.includes('class="lsn"') && /lesson-v/.test(h) && /Гол санаа/.test(h), 'other topics keep the classic «Ойлгоё» lesson'); }
{ const c = boot(p => { p.gr = 3; }); c.render('path'); c.click('les', { id: 'g3_place' }); c.render('learn'); c.click('lc', { v: 'u+' });
  c.click('lx'); ok(/^#?path$/.test(globalThis.location.hash) && c.dbg().mem.lesson === null, '× from a lesson opened on the grade page goes back to the grade page'); }
// Engine: a practised, diagnosed or proficient topic is not new; a logged lesson counts as seen.
{ H.installDeterminism(1); H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE); const E = globalThis.MP.E;
  const pr = E.newProf('A', 3, []); ok(E.lessonNew(pr, 'g3_place'), 'lessonNew: fresh profile');
  pr.log.push({ t: 1, id: 'g3_place', m: 't', ok: null, ms: 1000 }); ok(!E.lessonNew(pr, 'g3_place'), 'lessonNew: a logged lesson is "seen"');
  ok(E.lessonNew(pr, 'g3_mult'), 'lessonNew: per topic'); pr.sk.g3_mult = Object.assign(pr.sk.g3_mult || {}, { st: 'ok' }); ok(!E.lessonNew(pr, 'g3_mult'), 'lessonNew: Чадварлаг is not new'); }

console.log(`lessons: ${total} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
