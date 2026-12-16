// Phase 1 of the redesign: the practice screen is one quiet line (close, skill name, session dots), one yellow «Шалгах»,
// «Зөвлөгөө» / «Мэдэхгүй» / «Хамт бодъё» as quiet links, and an on-screen pad with «−», «,» and a stacked-fraction entry.
// Checks, for numeric, fraction, several-field and multiple-choice items:
//  1. the removed pieces (points, minutes, sound, pet, level chips, meta line, percent bar, floating tutor) are absent;
//  2. the pad has «−», «,» and the fraction key; a comma answer and a pad-built fraction grade like their existing twins;
//  3. the physical keyboard (typing into the field) still reaches the checker.
// Run: node test/practice.test.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./harness.js');
let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };
H.installDeterminism(); H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE);
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');
const FX = fs.readFileSync(path.join(__dirname, 'fixtures', 'mid-practice.json'), 'utf8');
function boot(coarse, skillId, gr) {
  H.installDeterminism(7, H.NOW); const store = H.installStorage(); const dom = H.installDOM();
  globalThis.matchMedia = q => ({ matches: !!coarse && /coarse/.test(q), addEventListener() { } });
  delete globalThis.MP; H.loadFiles(H.ALL);
  const blob = JSON.parse(FX); blob.sess = { role: 'student', id: 'p1x', t: H.NOW }; blob.profs.p1x.cur = skillId || 'g7_int'; if (gr) blob.profs.p1x.gr = gr;
  store['mathchin.v1'] = H.signIn(JSON.stringify(blob)); globalThis.location.hash = '#home'; // not #learn: the first practice item must come from the patched E.item
  vm.runInThisContext(appSrc, { filename: 'app.js' });
  const app = dom.app(), M2 = globalThis.MP; let queue = [];
  M2.E.item = () => queue.shift();
  globalThis.document.querySelector('#fb').append = function (n) { this.nudged = n.textContent; }; // the stub keeps no children: record the nudge text
  let focused = null, inputs = [], seenHtml = null;
  const mkInput = (i) => ({ value: '', disabled: false, selectionStart: 0, selectionEnd: 0, inputmode: null, dataset: { i: String(i) }, matches: s => s === 'input.in', setAttribute(k, v) { this[k] = v; }, setSelectionRange() { }, select() { }, focus() { focused = this; (app._L.focusin || []).forEach(f => f({ target: this })); } });
  // the stub DOM has no real inputs: derive them from the markup the app just wrote (lazily, so padSync sees them during render)
  const live = () => { const h = app.innerHTML; if (h !== seenHtml) { seenHtml = h; const n = (h.match(/class="in"/g) || []).length; inputs = Array.from({ length: n }, (_, i) => mkInput(i)); if (/data-fr="1"/.test(h)) inputs.forEach(x => { x.dataset.fr = '1'; }); } return inputs; };
  const orig = app.querySelector.bind(app); app.querySelectorAll = s => (s === 'input.in' ? live() : []); app.querySelector = s => (s === 'input.in' ? live()[0] || null : orig(s));
  const fire = (target) => { const ev = { target: { closest: sel => target[sel] || null }, preventDefault() { } }; (app._L.click || []).forEach(f => f(ev)); };
  const click = (a) => fire({ '[data-a]': { dataset: { a } } }), pk = (k) => fire({ '[data-pk]': { dataset: { pk: k } } });
  const render = (item) => { // show one item through the real practice view
    queue = [item]; app.innerHTML = ''; seenHtml = null; globalThis.location.hash = '#learn'; (dom.listeners.hashchange || []).forEach(f => f());
    if (live()[0]) live()[0].focus(); return app.innerHTML;
  };
  const next = (item) => { queue = [item]; click('next'); if (live()[0]) live()[0].focus(); return app.innerHTML; };
  return { store, dom, app, M: M2, render, next, click, pk, inputs: () => live(), focused: () => focused, fb: () => (dom.els['#fb'] || {}).innerHTML };
}
const mk = (M2, id, lv, seed) => { const p = M2.byId[id].g(new M2.R(seed), lv); p.id = id; p.lv = lv; p.ix = 0; p.mode = 'learn'; return p; };

const GONE = /class="mbar"|class="prog"|class="ph-meta"|class="pts"|snd-b|mini-pet|class="lv-step"|class="lvrow"|class="eyebrow"|class="mst|% ахиц|data-a="snd"|data-a="pet"|Хялбар|Дунд<|Хүнд|Cambridge|class="lks"|tu-fab/;
const appJs = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8'), css = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const b = boot(true, 'g7_int');
const dec = (() => { for (const sk of b.M.skills) for (let lv = 1; lv <= 3; lv++) for (let s = 1; s < 30; s++) { const p = mk(b.M, sk.id, lv, s); if (p.type === 'num' && !Number.isInteger(p.ans) && b.M.padSpec(p).dec && String(p.ans).length < 7 && !p.unit) return p; } })();
const mc = (() => { for (const sk of b.M.skills) { const p = mk(b.M, sk.id, 1, 3); if (p.type === 'mc') return p; } })();
const CASES = [['num', mk(b.M, 'g7_int', 1, 3)], ['frac', mk(b.M, 'g5_frac_add', 1, 4)], ['fields', mk(b.M, 'g9_quad', 3, 5)], ['mc', mc]];
for (const [kind, item] of CASES) {
  const html = boot(true, 'g7_int').render(item); // a fresh app per item: a started item is kept until answered
  ok(!GONE.test(html), kind + ': removed controls are absent from the practice markup: ' + (html.match(GONE) || [''])[0]);
  // Phase 3 (spec §3.4): header = close + skill name; the five dots, «Мэдэхгүй» (.ex-skip) and the one «Шалгах» live in the bottom bar.
  ok(/<div class="qbar"><a class="ibtn" href="#home" aria-label="[^"]+">/.test(html) && /<h1 class="ttl">/.test(html) && !/<div class="qbar">(?:(?!<\/div>).)*class="dots"/.test(html), kind + ': one header line: close and skill name (no dots)');
  const bar = html.slice(html.indexOf('<div class="abar" id="abar">'));
  ok(html.includes('<div class="abar" id="abar">') && /class="aprog"><span class="dots" role="img"/.test(bar) && (bar.match(/<i class="[a-z ]*"><\/i>/g) || []).length === 5 && /5-аас \d/.test(bar), kind + ': the bar shows five dots and «5-аас N»');
  ok((html.match(/data-a="submit"/g) || []).length === 1 && /<button class="btn pri" data-a="submit" id="nx">Шалгах<\/button>/.test(bar) && /<div id="fb" role="status" aria-live="polite"><\/div>/.test(bar), kind + ': one «Шалгах» and the #fb status box, both in the bar');
  ok(!/data-a="hint"|data-a="exv"|id="qlk"|Зөвлөгөө</.test(html) && /<button class="ex-skip" type="button" data-a="idk"[^>]*>Мэдэхгүй<\/button>/.test(bar) && bar.indexOf('ex-skip') < bar.indexOf('data-a="submit"'), kind + ': «Зөвлөгөө» and «Жишээ үзэх» links are gone; «Мэдэхгүй» is a quiet button before «Шалгах»');
  if (kind === 'mc') ok(!/class="apad"/.test(html) && /class="opt"/.test(html), 'mc: choices stay, no pad');
  else {
    const sp = b.M.padSpec(item);
    ok(/class="apad"/.test(html) && /data-pk="back"/.test(html) && (!sp.neg || />−<\/button>/.test(html)) && (!sp.dec || />,<\/button>/.test(html)), kind + ': pad has digits, backspace' + (sp.neg ? ', «−»' : '') + (sp.dec ? ', «,»' : ''));
    if (kind === 'frac') ok(/data-pk="slash"[^>]*>Хуваарь ↓</.test(html) && /class="frv"/.test(html) && /data-fr="1"/.test(html), 'frac: «Хуваарь ↓» key and a stacked view');
  }
}
ok(/body\[data-prac\] \.tu-fab\{display:none\}/.test(css) && /setAttribute\('data-prac', ''\)/.test(appJs) && /removeAttribute\('data-prac'\)/.test(appJs), 'the floating tutor button is hidden by CSS on the practice screen only (attribute set/cleared by the app)');
ok(!/\.p1[^{]*\{[^}]*#[0-9a-fA-F]{3,8}\b/.test(css), 'new practice rules use tokens, not colour literals');

/* ---- comma and dot are graded alike ---- */
{
  const N = (a, o) => b.M.P.num('q', a, o), V = (p, t) => { const r = b.M.check(p, t); return r.ok ? 'ok' : r.bad ? 'bad' : 'no'; };
  for (const [a, good, wrong] of [[2.5, ['2,5', '2.5'], ['2,6', '2.6']], [0.5, ['0,5', '0.5', ',5'], ['0,05']], [-1.5, ['−1,5', '-1,5', '-1.5'], ['1,5']], [12, ['12', '12,0', '12.0'], ['1,2']]]) {
    const p = N(a); for (const t of good) ok(V(p, t) === 'ok', 'check(' + a + ', "' + t + '") accepted'); for (const t of wrong) ok(V(p, t) === 'no', 'check(' + a + ', "' + t + '") rejected');
    ok(V(p, good[0].replace(',', '.')) === V(p, good[0]), 'comma and dot grade alike for ' + a);
  }
  const f = b.M.P.frac('q', 3, 4); ok(V(f, '3/4') === 'ok', 'fraction 3/4 accepted');
}

/* ---- a decimal built on the pad shows a comma and is accepted; the field keeps working with the keyboard ---- */
{
  ok(!!dec, 'found a decimal numeric item'); const key = String(dec.ans).replace('-', '');
  const b2 = boot(true, 'g7_int'); b2.render(dec);
  if (String(dec.ans).startsWith('-')) b2.pk('neg');
  for (const ch of key) b2.pk(/\d/.test(ch) ? ch : 'dec');
  const shown = b2.inputs()[0].value; ok(/,/.test(shown) && !/\./.test(shown) && shown.replace(',', '.').replace('−', '-') === String(dec.ans), 'pad shows a decimal comma: ' + shown + ' for ' + dec.ans);
  b2.click('submit'); ok(/class="nudge ok/.test(b2.fb()), 'a decimal built with the «,» key is marked correct (' + shown + ')');
  const b3 = boot(true, 'g7_int'); b3.render(dec); b3.inputs()[0].value = String(dec.ans).replace('.', ','); b3.click('submit'); ok(/class="nudge ok/.test(b3.fb()), 'a comma typed on the physical keyboard is marked correct');
  const b4 = boot(true, 'g7_int'); b4.render(dec); b4.inputs()[0].value = String(dec.ans); b4.click('submit'); ok(/class="nudge ok/.test(b4.fb()), 'a dot typed on the physical keyboard is still marked correct');
}

/* ---- stacked fraction: digits, «Хуваарь ↓» / «Хүртвэр ↑», backspace; the text is what the checker already reads ---- */
{
  const fr = mk(b.M, 'g5_frac_add', 1, 4), [n, d] = fr.ans, label = bb => (bb.dom.els['#app .apad [data-pk="slash"].tx'] || {}).textContent;
  const b2 = boot(true, 'g7_int'); b2.render(fr); const v = () => b2.inputs()[0].value;
  for (const ch of String(n)) b2.pk(ch); b2.pk('slash'); ok(v() === n + '/' && label(b2) === 'Хүртвэр ↑', 'numerator, «Хуваарь ↓» adds the bar and moves down (' + v() + ', key "' + label(b2) + '")');
  for (const ch of String(d)) b2.pk(ch); ok(v() === n + '/' + d, 'denominator digits: ' + v());
  b2.click('submit'); ok(/class="nudge ok/.test(b2.fb()), 'a pad-built fraction ' + v() + ' is marked correct');
  const b3 = boot(true, 'g7_int'); b3.render(fr); b3.pk('1'); b3.pk('slash'); b3.pk('2'); b3.pk('slash'); b3.pk('3'); ok(b3.inputs()[0].value === '13/2', '«Хүртвэр ↑» moves back: digits edit the numerator (' + b3.inputs()[0].value + ')');
  b3.pk('slash'); b3.pk('back'); b3.pk('back'); ok(b3.inputs()[0].value === '13', 'backspace on an empty denominator drops the bar and returns to the numerator (' + b3.inputs()[0].value + ')');
  const b4 = boot(true, 'g7_int'); b4.render(fr); b4.inputs()[0].value = n + '/' + d; b4.click('submit'); ok(/class="nudge ok/.test(b4.fb()), 'a fraction typed on the physical keyboard is marked correct');
  const mx = mk(b.M, 'g4_mixed', 1, 2), b5 = boot(true, 'g7_int'); b5.render(mx);
  for (const k of ['1', 'sp', '1', 'slash', '2']) b5.pk(k); ok(b5.inputs()[0].value === '1 1/2', 'mixed number on the pad: ' + b5.inputs()[0].value);
  ok(b.M.check(Object.assign({}, b.M.P.frac('q', 3, 2, { form: 'mixed' })), '1 1/2').ok === true, 'the checker reads «1 1/2»');
}

/* ---- several fields and multiple choice keep working ---- */
{
  const q = mk(b.M, 'g9_quad', 3, 5), b2 = boot(true, 'g7_int'); b2.render(q);
  ok(b2.inputs().length === q.fs.length, 'fields: one input per field');
  const typed = b.M.ansPlain(q); b2.inputs().forEach((x, i) => { x.value = String(typed[i]).replace('.', ','); }); b2.click('submit'); ok(/class="nudge ok/.test(b2.fb()), 'fields typed (with commas) on the keyboard are marked correct');
  const m = mc, b3 = boot(true, 'g7_int'); b3.render(m); const good = m.opts.findIndex(o => o.ok);
  (b3.app._L.click || []).forEach(f => f({ target: { closest: s => (s.includes('[data-a]') ? { dataset: { a: 'sel', i: String(good) } } : null) }, preventDefault() { } })); b3.click('submit');
  ok(/class="nudge ok/.test(b3.fb()), 'multiple choice: picking the right option and «Шалгах» is marked correct');
}
/* ---- phase 3 wrong-answer flow (spec §3.5-3.6): a calm card, never the answer on a first miss, real step counts ---- */
{
  const el = (bb, id) => (bb.dom.els[id] || {}).innerHTML || '', txt = h => String(h).replace(/<[^>]*>/g, ' ');
  const wrong = (bb, item) => { bb.inputs()[0].value = String(Number(b.M.ansPlain(item)) + 1); bb.click('submit'); };
  for (const [gr, W] of [[5, { miss: 'Арай өөр гарлаа', retry: 'Дахин оролдох', step1: 'Эхний алхам' }], [9, { miss: 'Хариу таарсангүй', retry: 'Засах', step1: 'Алхамтай бодох' }]]) {
    const item = mk(b.M, 'g3_add', 2, 4), N = b.M.safeSteps(item, b.M.byId.g3_add, false).length, bb = boot(true, 'g3_add', gr); bb.render(item);
    const before = bb.store['mathchin.v1']; wrong(bb, item); const fbh = el(bb, '#fb');
    ok(/<div class="nudge try pop" ?/.test(fbh) && fbh.includes(W.miss) && !/×|class="fb no|bad/.test(fbh) && bb.store['mathchin.v1'] !== before, 'grade ' + gr + ': a first miss shows the calm card «' + W.miss + '» and is recorded');
    ok(!b.M.stepLeaks(fbh, item) && !txt(fbh + el(bb, '#stx')).includes(String(item.ans)) && !/Энэ бодлогын бодолтыг/.test(fbh + el(bb, '#stx')), 'grade ' + gr + ': the first miss never shows the answer (' + item.ans + ')');
    ok(el(bb, '#btns').includes('data-a="retry"') && el(bb, '#btns').includes('>' + W.retry + '<'), 'grade ' + gr + ': the hero says «' + W.retry + '»');
    const n1 = b.M.safeSteps(item, b.M.byId.g3_add, /<small>/.test(fbh)).length;
    ok(n1 === 0 ? !fbh.includes('data-a="step"') : fbh.includes('data-a="step">' + W.step1 + '<'), 'grade ' + gr + ': «' + W.step1 + '» only when a safe step is left (' + n1 + ')');
    if (n1) { bb.click('step'); const sx = el(bb, '#stx'); ok(new RegExp('Алхам 1 / ' + n1 + '<').test(sx) && !b.M.stepLeaks(sx, item), 'grade ' + gr + ': step 1 / ' + n1 + ' opens in the column, without the answer');
      if (n1 > 1) { bb.click('stn'); ok(new RegExp('Алхам 2 / ' + n1 + '<').test(el(bb, '#stx')), 'grade ' + gr + ': «Дараагийн алхам» shows step 2 / ' + n1); } }
    bb.click('retry'); ok(el(bb, '#btns').includes('>Дахин шалгах<') && el(bb, '#btns').includes('data-a="submit"'), 'grade ' + gr + ': «' + W.retry + '» returns to the answer, the hero now checks again');
    wrong(bb, item); const ex = el(bb, '#fb'), sx2 = el(bb, '#stx');
    ok(/class="ex-box"/.test(sx2) && /data-a="ai"[^>]*>Хамт бодъё</.test(el(bb, '#btns')) && !txt(ex).includes(String(item.ans) + ' '), 'grade ' + gr + ': the second miss opens a worked example (other numbers) and offers «Хамт бодъё»');
    ok(N >= n1, 'grade ' + gr + ': N with the tip (' + N + ') >= N after the tip was shown (' + n1 + ')');
  }
  // «Мэдэхгүй» before any answer: opens step 1, logs nothing, is counted as help (the item is no longer clean).
  { const item = mk(b.M, 'g3_add', 2, 4), N = b.M.safeSteps(item, b.M.byId.g3_add, false).length, bb = boot(true, 'g3_add', 5), html = bb.render(item);
    ok(N > 0 && /<button class="ex-skip" type="button" data-a="idk">Мэдэхгүй<\/button>/.test(html), '«Мэдэхгүй» is shown when the item has safe steps (' + N + ')');
    const before = bb.store['mathchin.v1']; bb.click('idk');
    ok(new RegExp('Алхам 1 / ' + N + '<').test(el(bb, '#stx')) && bb.store['mathchin.v1'] === before && !/nudge/.test(el(bb, '#fb')), '«Мэдэхгүй» opens step 1 / ' + N + ' and writes nothing');
    bb.inputs()[0].value = String(b.M.ansPlain(item)); bb.click('submit'); const lg = JSON.parse(bb.store['mathchin.v1']).profs.p1x.log.slice(-1)[0];
    ok(/nudge ok/.test(el(bb, '#fb')) && /Тусламжтай бодсон/.test(el(bb, '#fb')) && lg && lg.ok === true, 'after «Мэдэхгүй» a right answer is accepted and marked as helped'); }
  // No safe step left: neither «Мэдэхгүй» nor a step button.
  { let z = null; for (const sk of b.M.skills) { for (let s = 1; s < 6 && !z; s++) { const q = mk(b.M, sk.id, 1, s); if (q.type !== 'mc' && !b.M.safeSteps(q, sk, false).length) z = q; } if (z) break; }
    ok(!!z, 'found an item with no safe step'); if (z) { const html = boot(true, z.id, 5).render(z); ok(/data-a="idk" hidden>/.test(html), z.id + ': N = 0 hides «Мэдэхгүй»'); } }
}

/* ---- teacher-facing text follows the rules the engine runs (phase 3, E) ---- */
{
  const gaps = b.M.E.RULES.gaps.join(', '), lists = appJs.match(/Давтлага \d+(?:, \d+)+ хоногийн дараа/g) || [];
  ok(lists.length >= 2 && lists.every(x => x === 'Давтлага ' + gaps + ' хоногийн дараа'), 'every review-gap sentence says ' + gaps + ' (' + lists.join(' | ') + ')');
  ok(!/BKT\)?\s*≥\s*95|≥\s*95\s*%|95%-иас/.test(appJs), 'no stale «BKT ≥ 95%» level rule in the app text');
  ok(!/Зөвлөгөө авбал|data-a="hint"/.test(appJs), 'the «Зөвлөгөө» link and its warning are gone; the warning now speaks of help in general');
}

/* ---- decimal comma on screen (display only), over generated grade 4-6 items ---- */
{
  const bb = boot(true, 'g7_int', 5); let seen = 0, bad = [];
  for (const sk of b.M.skills.filter(k => k.gr >= 4 && k.gr <= 6)) for (let lv = 1; lv <= 3; lv++) for (let sd = 1; sd <= 3; sd++) {
    const q = mk(b.M, sk.id, lv, sd); if (!/\d\.\d/.test(String(q.q).replace(/<[^>]*>/g, ' ') + (q.type === 'num' ? ' ' + q.ans : ''))) continue;
    seen++; const html = bb.render(q), out = html.replace(/<[^>]*>/g, ' ');
    if (/\d\.\d/.test(out)) bad.push(sk.id + ': ' + (out.match(/[^ ]*\d\.\d[^ ]*/) || [''])[0]);
  }
  ok(seen >= 10 && !bad.length, 'grade 4-6 decimal items show a decimal comma (' + seen + ' items) ' + bad.slice(0, 3).join(' | '));
  const dq = dec; const h2 = boot(true, 'g7_int', 5); h2.render(dq); h2.inputs()[0].value = String(dq.ans); h2.click('submit');
  ok(/nudge ok/.test(h2.fb()), 'checking is unchanged: a dot answer is still right');
}
console.log('practice: ' + total + ' checks, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
