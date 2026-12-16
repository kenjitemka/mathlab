// Phase 3 (spec §3.6, teachers' STRICT rule): the steps a child can open never contain any part of the answer.
// For every skill, every level and at least 5 generated items per level:
//  1. every step MP.safeSteps returns passes an independent leak oracle written here (not MP.stepLeaks): no answer number
//     (each field, numerator, denominator and value of a fraction, single digits too; comma or dot) unless the problem
//     already prints it and it does not follow «=», «≈», «→» or «:»; no «n/d» answer fraction; for a sign answer, never
//     the sign between two numbers;
//  2. «Алхам i / N» counts the real list: no empty or repeated step; with the tip shown in the miss card it is not repeated;
//  3. the teachers' templates (hs) exist for the 30 agreed skills and most of them survive the filter.
// Run: node test/steps.test.js
'use strict';
const H = require('./harness.js');
let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; if (bad < 40) console.log('FAIL', m); } };
H.installDeterminism(); H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE);
const MP = globalThis.MP, E = MP.E;

// --- independent oracle ---
const plain = h => String(h == null ? '' : h).replace(/<[^>]*>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/&nbsp;/g, ' ').replace(/[   ]/g, ' ').replace(/[−–]/g, '-').replace(/(\d) (?=\d{3}(?!\d))/g, '$1').replace(/(\d),(\d)/g, '$1.$2');
const numsOf = s => (plain(s).match(/\d+(?:\.\d+)?/g) || []).map(Number);
const eq = (a, b) => Math.abs(a - b) < 1e-9;
function secrets(p) {
  const out = [];
  if (p.type === 'num') out.push(Math.abs(p.ans));
  if (p.type === 'frac') { const [n, d] = p.ans; out.push(Math.abs(n), Math.abs(d), Math.abs(n / d)); if (p.form === 'mixed' && Math.abs(n) > d) out.push(Math.floor(Math.abs(n) / d), Math.abs(n) % d); }
  if (p.type === 'fields') p.fs.forEach(f => { if (typeof f.a === 'number') out.push(Math.abs(f.a)); else numsOf(f.a).forEach(x => out.push(x)); });
  if (p.type === 'mc') { const o = p.opts.find(x => x.ok); if (o) numsOf(o.h).forEach(x => out.push(x)); }
  numsOf(String(MP.ansText(p)).replace(/[^;]*=/g, ' ')).forEach(x => out.push(x));
  return out;
}
function leaks(step, p) {
  const t = plain(step), sec = secrets(p), shown = numsOf(p.q + ' ' + (p.fig || ''));
  if (p.type === 'frac' && Array.isArray(p.ans) && p.ans[1] !== 1 && new RegExp('(^|[^\\d])' + Math.abs(p.ans[0]) + '\\s*/\\s*' + p.ans[1] + '(?!\\d)').test(t)) return 'fraction ' + p.ans.join('/');
  if (!sec.length) { const a = plain(MP.ansText(p)).replace(/\s+/g, ''); if (a.length === 1 && new RegExp('\\d\\s*\\' + a + '\\s*\\d').test(t)) return 'sign ' + a; if (a.length > 1 && t.replace(/\s+/g, '').includes(a)) return 'text ' + a; return ''; }
  for (const m of t.matchAll(/\d+(?:\.\d+)?/g)) {
    const v = Number(m[0]); if (!sec.some(a => eq(a, v))) continue;
    if (!shown.some(a => eq(a, v))) return 'number ' + m[0];
    if (/[=≈→:]\s*-?\s*$/.test(t.slice(0, m.index))) return 'result ' + m[0];
  }
  return '';
}

// --- 1, 2: every skill, level and item ---
const HS = ['g3_place', 'g3_round', 'g3_add', 'g3_sub', 'g3_mult', 'g3_mul2x1', 'g3_div', 'g3_frac_id', 'g3_frac_cmp', 'g3_frac_add', 'g3_word', 'g3_perim', 'g4_addsub', 'g4_mul', 'g4_div',
  'g7_eq', 'g8_ineq', 'g8_sys', 'g8_pyth', 'g8_line', 'g9_quad', 'g9_surd', 'g10_disc', 'g10_func', 'g11_qineq', 'g11_trigeq', 'g11_deriv', 'g11_extr', 'g12_logeq', 'g12_mod'];
let items = 0, steps = 0, zero = 0, zeroTip = 0; const hsUse = {}, firstLeak = [];
for (const sk of MP.skills) for (let lv = 1; lv <= 3; lv++) {
  // The item bank plus fresh generator runs (some banks hold fewer than 5 distinct items at a level).
  const gen = Array.from({ length: 6 }, (_, k) => { const q = sk.g(new MP.R(101 + k), lv); q.id = sk.id; q.lv = lv; return q; });
  const bank = E.bank(sk.id, lv).slice(0, 8).concat(gen); ok(bank.length >= 5, sk.id + ' L' + lv + ': at least 5 items (' + bank.length + ')');
  for (const p of bank) {
    items++;
    for (const tipShown of [false, true]) {
      const L = MP.safeSteps(p, sk, tipShown); if (!L.length) { if (tipShown) zeroTip++; else zero++; }
      const keys = L.map(x => MP.strip(x.t));
      ok(keys.every(k => k.trim()) && new Set(keys).size === keys.length, sk.id + ': steps are non-empty and distinct');
      if (tipShown && sk.tip) ok(!keys.includes(MP.strip(sk.tip)), sk.id + ': the tip shown in the miss card is not repeated as a step');
      for (const s of L) { steps++; const why = leaks(s.t, p) || (s.fig ? leaks(s.fig, p) : '');
        if (why && firstLeak.length < 12) firstLeak.push(sk.id + ' L' + lv + ' [' + why + '] ' + plain(s.t).slice(0, 90) + ' | q: ' + plain(p.q).slice(0, 60) + ' | ans: ' + plain(MP.ansText(p)));
        ok(!why, sk.id + ' L' + lv + ': a step gives the answer away'); }
    }
    if (HS.includes(sk.id)) { const all = [].concat(sk.hs || [], p.hs || []), u = hsUse[sk.id] = hsUse[sk.id] || [0, 0];
      u[0] += all.length; u[1] += all.filter(x => !MP.stepLeaks(Array.isArray(x) ? x[0] : x, p)).length; }
  }
}
firstLeak.forEach(x => console.log('  leak:', x));

// --- 3: teachers' templates ---
for (const id of HS) { const u = hsUse[id] || [0, 0]; ok(u[0] > 0, id + ': has teachers\' step templates (hs)'); ok(u[1] / Math.max(1, u[0]) >= 0.75, id + ': at least 75% of its templates survive the strict filter (' + u[1] + '/' + u[0] + ')'); }
// A template with a picture redraws it with the item's own numbers (F.* markup), for the two supported topics only.
{ const add = E.bank('g3_add', 1).find(p => (p.hs || []).some(x => Array.isArray(x) && x[1])), mul = E.bank('g3_mult', 1).find(p => (p.hs || []).some(x => Array.isArray(x) && x[1]));
  ok(!!add && !!mul, 'g3_add and g3_mult steps carry a redrawn picture');
  ok([add, mul].every(p => p && p.hs.filter(x => Array.isArray(x) && x[1]).every(x => /^<svg [^>]*viewBox=/.test(x[1]))), 'redrawn pictures are core F.* SVG');
  const other = MP.skills.filter(sk => !['g3_add', 'g3_mult'].includes(sk.id)).some(sk => E.bank(sk.id, 1).slice(0, 5).some(p => (p.hs || []).some(x => Array.isArray(x) && x[1])));
  ok(!other, 'no other topic redraws a picture in its steps'); }
// The oracle itself catches the obvious cases (so a pass above means something).
{ const p = MP.P.num('Бод: 12 + 30', 42); ok(!!leaks('Хариу нь 42', p) && !!leaks('4', MP.P.num('q 2 + 2', 4)) && !!leaks('Үр дүн: 4,5', MP.P.num('q', 4.5)) && !leaks('Нэмэх үйлдэл хий.', p), 'oracle: whole number, single digit and decimal comma leaks are caught');
  const f = MP.P.frac('q', 3, 4); ok(!!leaks('Хариу 3/4', f) && !!leaks('хуваарь 4', f), 'oracle: a fraction and its parts are caught');
  const q = MP.P.num('Бод: 7 + 5', 12); ok(!!leaks('7 + 5 = 12', q) && !leaks('Эхлээд 7 дээр 3 нэмж 10 болго.', MP.P.num('Бод: 7 + 5', 12)), 'oracle: a printed number is fine, the result after «=» is not'); }
// Release review: four skills printed the answer in their own first solution line (the number was in the problem, so the
// «after =» rule let it through). Whole banks at the reported levels, with the reviewer's text match (answer text without
// spaces or the degree sign, anywhere in the step).
{ const pl = s => String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/&nbsp;|[\u00a0\u2009\u202f]/g, ' ').replace(/[ °]/g, '');
  for (const [id, lv] of [['g4_protr', 1], ['g9_expeq', 3], ['g12_log', 3], ['g9_algfrac', 2], ['g7_pow10', 2]]) {
    const sk = MP.byId[id]; let n = 0;
    for (const p of E.bank(id, lv)) { const a = pl(MP.ansText(p)); if (MP.safeSteps(p, sk, false).some(s => pl(s.t).includes(a))) n++; }
    ok(n === 0, id + ' L' + lv + ': no step states the answer (' + n + ' items)'); }
  // The rule itself: an answer part of 2+ characters in the item's own steps is dropped even when the problem prints it.
  const p = MP.P.num('Бод: 1 − 2 = ?', -1, { sol: ['Үр дүн нь −1 болно.', 'Хасах тоо нь их байна.', 'Хариу'] });
  const L = MP.safeSteps(p, {}, false).map(s => s.t); ok(!L.includes('Үр дүн нь −1 болно.') && L.includes('Хасах тоо нь их байна.'), 'safeSteps: own step with an answer part is dropped, others kept');
  const q = MP.P.num('Бод: 12 + 30', 42, { sol: ['Нэгжүүд: 2 + 0 = 2.', 'Хариу'] }); ok(MP.safeSteps(q, {}, false).length === 1, 'safeSteps: a short part (2) in a step is left to the number rule'); }
console.log('steps: ' + MP.skills.length + ' skills, ' + items + ' items, ' + steps + ' steps checked; items with no safe step: ' + zero + ' (tip in steps), ' + zeroTip + ' (tip shown in the card)');
console.log('steps: ' + total + ' checks, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
