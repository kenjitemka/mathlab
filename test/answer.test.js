// Step 7 answer suite: normalisation (MP.normAns), per-item-type equivalence (MP.check), format slips, and the answer pad.
//  1. unit tests of MP.normAns and MP.padPress;
//  2. a table (item kind, key, typed text, expected) in both directions: must accept / must still reject / format slip;
//  3. a property test over generated items: for every skill x level x seed the item's own key, re-typed in every allowed
//     equivalent form, is accepted; key+1 and -key are not; and the pad (simulated key presses) can produce the key;
//  4. app smoke: the pad renders in the practice view for every item kind, a format slip never reaches the engine.
// Run: node test/answer.test.js [--seeds=N] [--only=skill-prefix]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./harness.js');
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').split('=')[1];
const SEEDS = +arg('seeds') || 30, ONLY = arg('only') || '';
let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; if (bad < 80) console.log('FAIL', !m ? new Error().stack.split('\n').slice(2,4).join(' ') : m); } };

H.installDeterminism(); H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE);
const MP = globalThis.MP, P = MP.P;

/* ---------- 1. normalisation ---------- */
const N = (s, u) => MP.normAns(s, u);
const NORM = [ // typed -> canonical text (and second reading)
  ['  12  ', '12'], ['-5', '−5'], ['–5', '−5'], ['—5', '−5'], ['−5', '−5'], ['− 5', '−5'], ['+5', '5'], ['+ 5', '5'], ['x = −5', '−5'], ['x=-5', '−5'], ['x₁ = 2', '2'], ['A = 3,64', '3.64'],
  ['2,5', '2.5'], ['0,833', '0.833'], ['.5', '0.5'], ['5.', '5'], ['2.000', '2'], ['2.50', '2.5'], ['10.0', '10'], ['100', '100'], ['0', '0'], ['−0', '0'], ['-0.0', '0'],
  ['216 000', '216000'], ['216 000', '216000'], ['216 000', '216000'], ['216 000', '216000'], ["216'000", '216000'], ['216’000', '216000'], ['1,234,567', '1234567'], ['1,234.5', '1234.5'], ['1.234,5', '1234.5'], ['1 234,5', '1234.5'],
  ['１２３', '123'], ['－５', '−5'], ['３，５', '3.5'], ['½', '1/2'], ['1 / 2', '1/2'], ['−1 / 2', '−1/2'], ['1 1/2', '1 1/2'], ['-1 1/2', '−1 1/2'], ['3/4', '3/4'],
  ['12 000 м', '12 000 м'], // no unit declared: left alone (the checker then reports a format slip)
  ['abc', 'abc'], ['', ''], ['-', '−'], ['1 2', '1 2'], ['12 5', '12 5'], ['1.2.3', '1.2.3'],
];
for (const [i, o] of NORM) ok(N(i).s === o, 'normAns(' + JSON.stringify(i) + ') = ' + JSON.stringify(N(i).s) + ', want ' + JSON.stringify(o));
ok(N('216,000').s === '216' && N('216,000').alt === '216000', '«216,000» is read both ways: decimal comma 216, thousands comma 216000');
ok(N('2,500').alt === '2500' && N('12,345').alt === '12345' && N('0,833').alt === '' && N('1,5').alt === '' && N('1,234,567').alt === '', 'only d,ddd with 1-3 leading digits is ambiguous');
ok(N('12 см', 'см').s === '12' && N('12см', 'см').unit === true && N('12 СМ', 'см').s === '12' && N('12 см.', 'см').s === '12' && N('−3 °C', '°C').s === '−3' && N('50%', '%').s === '50' && N('5 см2', 'см²').s === '5' && N('5 см²', 'см²').s === '5', 'a trailing unit equal to the item unit is dropped');
ok(N('12 м', 'см').s === '12 м' && N('12 км', 'м').s === '12 км', 'a different unit is not dropped');
ok(N(null).s === '' && N(undefined).s === '' && N(12).s === '12' && N(-1.5).s === '−1.5', 'non-strings are tolerated');
// the pad's text edits
const press = (keys, v) => { v = v || ''; for (const k of keys) v = MP.padPress(v, k); return v; };
ok(press(['neg', '5']) === '−5' && press(['5', 'neg']) === '−5' && press(['neg', '5', 'neg']) === '5' && press(['neg']) === '−' && press(['neg', 'back']) === '', '− toggles the sign, also before the first digit');
ok(press(['dec']) === '0.' && press(['neg', 'dec', '5']) === '−0.5' && press(['1', 'dec', '2', 'dec', '3']) === '1.23' && press(['1', 'slash', '2', 'dec', '5']) === '1/2.5', 'decimal point: 0. at the start, one per number');
ok(press(['1', 'slash', '2']) === '1/2' && press(['slash']) === '' && press(['1', 'slash', 'slash']) === '1/' && press(['1', 'sp', '1', 'slash', '2']) === '1 1/2' && press(['sp']) === '' && press(['1', 'slash', '2', 'sp']) === '1/2', '«/» and the mixed-number space are only accepted where they make sense');
ok(press(['1', '2', 'back', 'back', 'back']) === '' && press(['back']) === '', 'backspace');
ok(press(Array(30).fill('7')).length === 14 && press(['neg'], '1234567890123') === '−1234567890123', 'length cap does not block the sign or backspace');
ok(press(['5'], '-3') === '−35', 'ASCII minus typed natively is folded');

/* ---------- 2. table ---------- */
const withId = (p, id) => { if (id) { const [i, l] = id.split('@'); p.id = i; if (l) p.lv = +l; } return p; }; // 'skill@level'
const NUM = (ans, o, id) => withId(P.num('q', ans, o), id);
const FR = (n, d, o, id) => withId(P.frac('q', n, d, o), id);
const FLD = (fs, o, id) => withId(P.fields('q', fs, o), id);
const verdict = (p, inp) => { const r = MP.check(p, inp); return r.ok ? 'correct' : r.bad && r.fmt ? 'slip' : r.bad ? 'bad' : 'wrong'; };
const T = []; // [label, item, input, expected]
const add = (label, item, ins, want) => { for (const i of [].concat(ins)) T.push([label, item, i, want]); };
const mid = ' ';
// plain numeric keys
add('216000', NUM(216000), ['216000', '216,000', '216 000', "216'000", '216' + mid + '000', '216 000 ', ' 216000', '+216000', '216000.0', '216 000.00', '２１６０００'], 'correct');
add('216000', NUM(216000), ['21600', '216', '2160000', '-216000'], 'wrong');
add('216000', NUM(216000), ['216.000'], 'slip'); // thousands with a dot: told to use a space
add('216000', NUM(216000), ['216 000', '216000'], 'correct');
add('2949000', NUM(2949000), ['2.949.000', '2 949 000', '2949 000', '2,949,000', '2949000'], 'correct');
add('2949000', NUM(2949000), ['2.949', '29.490.000'], 'wrong');
add('2500', NUM(2500), ['2.500'], 'slip');
add('2500', NUM(2500), ['2 500', '2,500', '2500'], 'correct');
add('216000', NUM(216000), ['216 00', '2 16 000'], 'slip');
add('2', NUM(2), ['2.000', '2,0', '2.', '4/2', '2.0'], 'correct');
add('2.5', NUM(2.5), ['2,5', '2.50', '5/2', '2 1/2', '10/4', '25/10', '2,500', '+2.5', '2.5 '], 'correct');
add('2.5', NUM(2.5), ['2,6', '25', '−2.5', '2/5', '3'], 'wrong');
add('-6', NUM(-6), ['-6', '–6', '—6', '−6', '− 6', '−6.0', '-6,0', 'x = −6', 'x=-6', '－６', '−12/2'], 'correct');
add('-6', NUM(-6), ['6', '+6', '−5', '-60'], 'wrong');
add('-6', NUM(-6), ['- 6 6'], 'slip');
add('0.75', NUM(0.75), ['3/4', '6/8', '0,75', '.75', '0.750', '75/100'], 'correct');
add('0.75', NUM(0.75), ['0.7', '3/5', '0.76'], 'wrong');
add('0', NUM(0), ['0', '−0', '0.0', '-0', '+0', '0/5'], 'correct');
add('0', NUM(0), ['1', '−1'], 'wrong');
add('5/6 (no precision)', NUM(5 / 6), ['5/6', '10/12', '0.833', '0,833', '0.8333', '0.83333', '0.8333333'], 'correct');
add('5/6 (no precision)', NUM(5 / 6), ['0.83', '0,8'], 'slip'); // right to the digits typed, but fewer than three decimals
add('5/6 (no precision)', NUM(5 / 6), ['0.8333', '0.834', '0.833', '0.8334', '0.83334'], 'correct'); // rounded or cut, 3+ decimals within 10^-k
add('5/6 (no precision)', NUM(5 / 6), ['0.835', '0.832', '0.84', '0.82', '1', '−0.833', '6/5', '0.8335'], 'wrong');
add('-1/3 (no precision)', NUM(-1 / 3), ['−1/3', '-1/3', '−0.333', '-0.3333', '−0,333', '1/−3', '−2/6', '−0.334'], 'correct');
add('-1/3 (no precision)', NUM(-1 / 3), ['−0.33', '-0.3'], 'slip');
add('-1/3 (no precision)', NUM(-1 / 3), ['0.333', '1/3', '−0.335', '−0.34', '−1/4'], 'wrong');
add('0.833, 3 decimals stated', NUM(0.833, { dp: 3 }), ['0.833', '0,833', '0.8330'], 'correct');
add('0.833, 3 decimals stated', NUM(0.833, { dp: 3 }), ['0.84', '0.832', '0.834', '2', '0.9'], 'wrong');
add('0.833, 3 decimals stated', NUM(0.833, { dp: 3 }), ['0.83', '0.8', '1'], 'slip'); // coarser than asked, equal to the key rounded further
add('0.833, 3 decimals stated', NUM(0.833, { dp: 3 }), ['0.8333', '0.83333', '0.8331'], 'slip'); // not rounded yet
add('0.833, 3 decimals stated', NUM(0.833, { dp: 3 }), ['5/6'], 'slip'); // a fraction is not a rounded decimal
add('0.33, 2 decimals stated', NUM(0.33, { dp: 2 }), ['0.33', '0,33', '0.330', '33/100'], 'correct');
add('0.33, 2 decimals stated', NUM(0.33, { dp: 2 }), ['1/3'], 'slip');
add('0.33, 2 decimals stated', NUM(0.33, { dp: 2 }), ['0.34', '0.4', '0.32', '3'], 'wrong');
add('0.33, 2 decimals stated', NUM(0.33, { dp: 2 }), ['0.3', '0'], 'slip');
add('0.33, 2 decimals stated', NUM(0.33, { dp: 2 }), ['0.333', '0.3333', '0.331'], 'slip');
add('0.25, 2 decimals stated', NUM(0.25, { dp: 2 }), ['1/4', '0.25', '0,25'], 'correct'); // an exactly equal fraction is fine
add('12 см', NUM(12, { unit: 'см' }), ['12', '12 см', '12см', '12 СМ', '12.0 см', '+12 см', '12 см.'], 'correct');
add('12 см', NUM(12, { unit: 'см' }), ['12 м', '12 км', 'см', '12 cm'], 'slip');
add('12 см', NUM(12, { unit: 'см' }), ['13 см', '120'], 'wrong');
add('-5, label', NUM(-5), ['x = −5', 'x=-5', 'x = -5 ', 'n=−5'], 'correct');
add('unreadable', NUM(5), ['', ' ', 'abc', '5a', '--5', '5-', '1.2.3', '1,2,3', '1/0', '5/', '/5', '1e3', '5 5'], 'slip');
add('1000', NUM(1000), ['1 000', '1,000', "1'000", '1000.0', '1 000,0'], 'correct');
add('1000', NUM(1000), ['100', '10 000'], 'wrong');
add('1000', NUM(1000), ['1.000'], 'slip');
add('1.5', NUM(1.5), ['1,5', '1,500', '3/2'], 'correct');
add('1234567', NUM(1234567), ['1,234,567', '1 234 567', "1'234'567", '1234567'], 'correct');
// fraction keys: unreduced is correct unless the skill asks for lowest terms
add('1/2', FR(1, 2), ['1/2', '2/4', '50/100', '0.5', '0,5', '0.50', ' 1/2 ', '１／２', '1 / 2', '−1/−2'], 'correct');
add('1/2', FR(1, 2), ['1/3', '2/3', '−1/2', '0.4', '1/4', '0'], 'wrong');
add('5/6', FR(5, 6), ['5/6', '10/12', '0.833', '0.8333', '0,833'], 'correct');
add('5/6', FR(5, 6), ['0.83', '0.8'], 'slip');
add('5/6', FR(5, 6), ['0.84', '0.835', '6/5', '−5/6'], 'wrong');
add('5/6', FR(5, 6), ['0.834', '0.8334'], 'correct');
add('-1/3', FR(-1, 3), ['−1/3', '-1/3', '−2/6', '−0.333', '1/−3'], 'correct');
add('-1/3', FR(-1, 3), ['−0.33'], 'slip');
add('-1/3', FR(-1, 3), ['1/3', '0.333', '−1/4'], 'wrong');
add('3', FR(6, 2), ['3', '6/2', '3/1', '3.0', '+3'], 'correct');
add('1/2 lowest terms asked (g5_frac_equiv)', FR(1, 2, {}, 'g5_frac_equiv'), ['1/2'], 'correct');
add('1/2 lowest terms asked (g5_frac_equiv)', FR(1, 2, {}, 'g5_frac_equiv'), ['2/4', '50/100', '3/6'], 'slip');
add('1/2 lowest terms asked (g5_frac_equiv)', FR(1, 2, {}, 'g5_frac_equiv'), ['0.5', '0,5'], 'slip'); // a decimal where a fraction is the form
add('1/2 lowest terms asked (g5_frac_equiv)', FR(1, 2, {}, 'g5_frac_equiv'), ['1/3', '2/5'], 'wrong');
add('1/2 reduced form asked (g6_frac_add)', FR(1, 2, {}, 'g6_frac_add'), ['2/4', '0.5'], 'slip');
add('1/2 reduced form asked (g6_frac_add)', FR(1, 2, {}, 'g6_frac_add'), ['1/2'], 'correct');
add('1/2 asked in the question text', FR(1, 2, { q: 'Бод. Хариуг хураасан хэлбэрээр бич.' }), [], 'correct');
add('7/20 decimal to fraction (g6_dec_frac)', FR(7, 20, {}, 'g6_dec_frac@1'), ['7/20'], 'correct');
add('7/20 decimal to fraction (g6_dec_frac)', FR(7, 20, {}, 'g6_dec_frac@1'), ['14/40', '35/100', '0.35', '0,35'], 'slip');
add('7/20 decimal to fraction (g6_dec_frac)', FR(7, 20, {}, 'g6_dec_frac@1'), ['7/21', '0.36'], 'wrong');
add('2.5 as fraction (g6_dec_frac)', FR(5, 2, {}, 'g6_dec_frac@1'), ['2.50', '2.5', '10/4'], 'slip');
add('3/6 shown from a picture (anyForm)', FR(3, 6, { anyForm: true }, 'g3_frac_id'), ['3/6', '1/2', '6/12'], 'correct');
add('3/6 shown from a picture (anyForm)', FR(3, 6, { anyForm: true }, 'g3_frac_id'), ['0.5'], 'slip');
add('improper asked (form)', FR(11, 4, { form: 'improper' }, 'g4_mixed'), ['11/4', '22/8'], 'correct');
add('improper asked (form)', FR(11, 4, { form: 'improper' }, 'g4_mixed'), ['2 3/4', '2.75'], 'slip');
add('improper asked (form)', FR(11, 4, { form: 'improper' }, 'g4_mixed'), ['12/4', '2 1/4'], 'wrong');
add('mixed asked (form)', FR(11, 4, { form: 'mixed' }, 'g4_mixed'), ['2 3/4', '2 6/8'], 'correct');
add('mixed asked (form)', FR(11, 4, { form: 'mixed' }, 'g4_mixed'), ['11/4', '2.75'], 'slip');
add('mixed asked (form)', FR(11, 4, { form: 'mixed' }, 'g4_mixed'), ['2 1/4', '3 3/4', '−2 3/4'], 'wrong');
add('negative mixed', FR(-7, 4, { form: 'mixed' }, 'g4_mixed'), ['−1 3/4', '-1 3/4'], 'correct');
add('negative mixed', FR(-7, 4, { form: 'mixed' }, 'g4_mixed'), ['−7/4'], 'slip');
add('mixed arithmetic, any form (anyForm)', FR(19, 2, { anyForm: true }, 'g4_mixed_add'), ['19/2', '9 1/2', '9 2/4', '38/4'], 'correct');
add('mixed arithmetic, any form (anyForm)', FR(19, 2, { anyForm: true }, 'g4_mixed_add'), ['9.5'], 'slip');
add('fraction answer typed as integer', FR(4, 1), ['4', '8/2', '4.0'], 'correct');
add('fraction unreadable', FR(1, 2), ['', 'abc', '1/0', 'a/b', '1/2/3'], 'slip');
// strict-form skills (rounding, decimal form, standard form): never loosened
add('7200 rounding (g3_round)', NUM(7200, {}, 'g3_round'), ['7200', '7 200', '7,200', '7200.0'], 'correct');
add('7200 rounding (g3_round)', NUM(7200, {}, 'g3_round'), ['14400/2'], 'correct'); // integer key: no form to guard (D6)
add('7200 rounding (g3_round)', NUM(7200, {}, 'g3_round'), ['7000', '7300', '7210'], 'wrong');
add('3.5 rounded (g6_round)', NUM(3.5, { dp: 1 }, 'g6_round'), ['3.5', '3,5', '3.50'], 'correct');
add('3.5 rounded (g6_round)', NUM(3.5, { dp: 1 }, 'g6_round'), ['7/2'], 'slip');
add('3.5 rounded (g6_round)', NUM(3.5, { dp: 1 }, 'g6_round'), ['3.6', '3', '3.4', '35'], 'wrong');
add('3.5 rounded (g6_round)', NUM(3.5, { dp: 1 }, 'g6_round'), ['4', '3.54', '3.45', '3.499'], 'slip');
add('place value 0.04 (g5_dec)', NUM(0.04, {}, 'g5_dec'), ['0.04', '0,04', '.04'], 'correct');
add('place value 0.04 (g5_dec L1)', NUM(0.04, {}, 'g5_dec@1'), ['1/25', '4/100'], 'correct'); // D7: level 1 reads a digit
add('rounding 0.04 (g5_dec L2)', NUM(0.04, { dp: 2 }, 'g5_dec@2'), ['1/25', '4/100'], 'slip');
add('place value 0.04 (g5_dec)', NUM(0.04, {}, 'g5_dec'), ['4', '0.4', '400'], 'wrong');
add('standard form (g9_sci)', FLD([{ l: 'A', a: 3.64, dp: 2 }, { l: 'n', a: 11 }], {}, 'g9_sci'), [['3.64', '11'], ['3,64', '11'], ['+3.64', '11.0'], ['A = 3.64', 'n = 11']], 'correct');
add('standard form (g9_sci)', FLD([{ l: 'A', a: 3.64, dp: 2 }, { l: 'n', a: 11 }], {}, 'g9_sci'), [['91/25', '11']], 'slip');
add('standard form (g9_sci)', FLD([{ l: 'A', a: 3.64, dp: 2 }, { l: 'n', a: 11 }], {}, 'g9_sci'), [['3.65', '11'], ['36.4', '10'], ['3.64', '12'], ['−3.64', '11']], 'wrong');
add('standard form (g9_sci)', FLD([{ l: 'A', a: 3.64, dp: 2 }, { l: 'n', a: 11 }], {}, 'g9_sci'), [['3.64', 'abc'], ['', '11']], 'slip');
// fields: negative and fractional roots (g9_quad L3 shape), ordered fields
const ROOTS = () => FLD([{ l: 'x₁', a: 1, tol: 1e-6 }, { l: 'x₂', a: 5 / 3, tol: 1e-6 }], { unordered: true });
add('roots 1 and 5/3', ROOTS(), [['1', '5/3'], ['5/3', '1'], ['1', '1.667'], ['1', '1,667'], ['1.667', '1'], ['1', '1.6667'], ['1.0', '10/6'], ['x = 1', 'x = 5/3'], ['1', '1 2/3']], 'correct');
add('roots 1 and 5/3', ROOTS(), [['1', '1.67'], ['1', '1.7'], ['1', '1.66'], ['1', '1.6']], 'slip');
add('roots 1 and 5/3', ROOTS(), [['1', '1.668'], ['2', '5/3'], ['−1', '−5/3'], ['1', '3/5'], ['5/3', '5/3']], 'wrong');
const NEG2 = () => FLD([{ l: 'x₁', a: -6, tol: 1e-6 }, { l: 'x₂', a: -2.5, tol: 1e-6 }], { unordered: true });
add('roots -6 and -2.5', NEG2(), [['-6', '-2.5'], ['−2,5', '–6'], ['−5/2', '−6'], ['−6', '−5/2'], ['−12/2', '−2.50']], 'correct');
add('roots -6 and -2.5', NEG2(), [['6', '2.5'], ['−6', '2.5'], ['−6', '−2'], ['−6', '−6']], 'wrong');
const ORD = () => FLD([{ l: 'ногдвор', a: 9 }, { l: 'үлдэгдэл', a: 2 }], {});
add('quotient 9, remainder 2 (ordered)', ORD(), [['9', '2'], ['+9', '2.0'], ['9,0', '2']], 'correct');
add('quotient 9, remainder 2 (ordered)', ORD(), [['2', '9'], ['9', '3'], ['−9', '2']], 'wrong');
add('fields: a negative with a unit', FLD([{ l: 'x', a: -3 }, { l: 'y', a: 4 }], { unit: 'см' }), [['−3 см', '4 см'], ['-3', '4см']], 'correct');
add('fields: a format slip beats nothing', FLD([{ l: 'x', a: -3 }, { l: 'y', a: 4 }], {}), [['-3', ''], ['', ''], ['abc', '4']], 'slip');
// a slip never carries ok / err, so no consumer can record it as an error
{ const r = MP.check(FR(1, 2, {}, 'g5_frac_equiv'), '2/4'); ok(r.bad === true && r.fmt === true && !('ok' in r) && !('err' in r) && /^Утга нь зөв\. Гэхдээ бутархай бүр хураагдана/.test(r.msg) && !/Хариу зөв/.test(r.msg), 'a lowest-terms slip is {bad, fmt, msg} with the agreed wording: ' + JSON.stringify(r)); }
{ const r = MP.check(FR(1, 2), '2/4'); ok(r.ok === true && /1\/2/.test(r.nudge), 'an equal unreduced fraction is correct with a gentle nudge: ' + JSON.stringify(r)); }
{ const r = MP.check(NUM(2.5), '2.5'); ok(r.ok === true && !('nudge' in r), 'no nudge for a plain correct answer'); }
// the error table still matches typed variants of a known wrong value
{ const it = NUM(8, { errs: [[-8, 'Тэмдгийн алдаа', null, 'not']] }); const r = MP.check(it, '-8'); ok(r.ok === false && r.err && r.err.mis === 'Тэмдгийн алдаа', 'a known wrong value typed with an ASCII minus still finds its error entry'); }
/* teacher rules (round 2): rows in both directions */
const Q = (it, q) => Object.assign(it, { q });
// D2: a number question that asks for a decimal is dec-strict
add('decimal asked in words (D2)', Q(NUM(0.425, {}, 'g6_dec_frac@3'), 'Бутархайг аравтын бутархайгаар бич.'), ['17/40', '34/80'], 'slip');
add('decimal asked in words (D2)', Q(NUM(0.425, {}, 'g6_dec_frac@3'), 'Бутархайг аравтын бутархайгаар бич.'), ['0.425', '0,425'], 'correct');
add('decimal asked in words (D2)', Q(NUM(0.425, {}, 'g6_dec_frac@3'), 'Бутархайг аравтын бутархайгаар бич.'), ['0.45', '17/41'], 'wrong');
// D3: the fractional part of a mixed number is below 1
add('mixed 8/9 (g4_mixed)', FR(73, 8, { form: 'mixed' }, 'g4_mixed@1'), ['9 1/8'], 'correct');
add('mixed 8/9 (g4_mixed)', FR(73, 8, { form: 'mixed' }, 'g4_mixed@1'), ['8 9/8', '0 73/8', '73/8'], 'slip');
add('mixed 8/9 (g4_mixed)', FR(73, 8, { form: 'mixed' }, 'g4_mixed@1'), ['9 2/16'], 'correct');
add('mixed 8/9 (g4_mixed)', FR(73, 8, { form: 'mixed' }, 'g4_mixed@1'), ['9 1/9', '8 1/8'], 'wrong');
// D5: an unreduced ratio is a slip, not an error
const RAT = (a, b, id) => Q(FLD([{ l: 'Эхний тоо', a }, { l: 'Хоёр дахь тоо', a: b }], {}, id), '8 : 10 харьцааг хамгийн энгийн хэлбэрт оруул.');
add('ratio 4:5 (D5)', RAT(4, 5, 'g4_ratio@1'), [['4', '5']], 'correct');
add('ratio 4:5 (D5)', RAT(4, 5, 'g4_ratio@1'), [['8', '10'], ['12', '15']], 'slip');
add('ratio 4:5 (D5)', RAT(4, 5, 'g4_ratio@1'), [['5', '4'], ['4', '6']], 'wrong');
add('ratio 1:10 (D5)', RAT(1, 10, 'g6_ratio@1'), [['2', '20']], 'slip');
// D8: an improper answer to a mixed-number sum is correct with a nudge
{ const r = MP.check(FR(17, 8, { anyForm: true }, 'g4_mixed_add@1'), '17/8'); ok(r.ok === true && /^Холимог бутархайгаар: /.test(r.nudge || ''), 'g4_mixed_add: improper answer is correct with a mixed-number nudge: ' + JSON.stringify(r)); }
// D4: a slip never praises with «Хариу зөв»; a copy of the question is named as such
{ const it = Q(FR(1, 3, {}, 'g5_frac_equiv@1'), '<span class="fr"><span>8</span><span>24</span></span> бутархайг хамгийн энгийн хэлбэрт оруул.'); const r = MP.check(it, '8/24'); ok(r.bad && /анхны бутархай/.test(r.msg) && !/Хариу зөв/.test(r.msg), 'copying the question back is not praised: ' + JSON.stringify(r)); const r2 = MP.check(it, '2/6'); ok(r2.bad && /^Утга нь зөв\./.test(r2.msg), 'an equal unreduced fraction: «Утга нь зөв.» + what to do: ' + JSON.stringify(r2)); }
// D1/C2: stated places - finer and coarser are slips, the right place with a wrong value is an error
add('rounded 12.3 (C2)', NUM(12.3, { dp: 1 }, 'g10_sine@2'), ['12', '12.0'], 'slip');
add('rounded 12.3 (C2)', NUM(12.3, { dp: 1 }, 'g10_sine@2'), ['12.3', '12,3', '12.30'], 'correct');
add('rounded 12.3 (C2)', NUM(12.3, { dp: 1 }, 'g10_sine@2'), ['12.34', '12.25'], 'slip');
add('rounded 12.3 (C2)', NUM(12.3, { dp: 1 }, 'g10_sine@2'), ['12.4', '12.2', '13'], 'wrong');
add('rounded 2.09 (C2)', NUM(2.09, { dp: 2 }, 'g9_trig@2'), ['2.1'], 'slip');
// C1: non-terminating keys accept 3+ typed decimals, rounded or cut; 1-2 decimals are a slip
add('2/3 (C1)', FR(2, 3, {}, 'g7_prob@1'), ['0.666', '0.667', '0.6666', '0.66667'], 'correct');
add('2/3 (C1)', FR(2, 3, {}, 'g7_prob@1'), ['0.67', '0.7', '0.6'], 'slip');
add('2/3 (C1)', FR(2, 3, {}, 'g7_prob@1'), ['0.665', '0.668', '0.68'], 'wrong');
// C3 rows live with the thousands rows above. C5: the same surd with a larger radicand is a slip
const SURD = Q(FLD([{ l: 'a', a: 2 }, { l: 'b', a: 10 }], {}, 'g9_surd@1'), '√40-г a√b хэлбэрт оруул (b хамгийн бага).');
add('2√10 (C5)', SURD, [['2', '10']], 'correct');
add('2√10 (C5)', SURD, [['1', '40']], 'slip');
add('2√10 (C5)', SURD, [['2', '11'], ['3', '10'], ['10', '2']], 'wrong');
// C6: g7_frac_mix accepts an exactly equal terminating decimal
add('-7/4 (C6)', FR(-7, 4, {}, 'g7_frac_mix@1'), ['−1.75', '-1,75', '−7/4', '−1 3/4'], 'correct');
add('-7/4 (C6)', FR(-7, 4, {}, 'g7_frac_mix@1'), ['1.75', '−1.7'], 'wrong');
// C7: g11_rad level 1 asks for k as a fraction of π
add('k = 2/3 (C7)', FR(2, 3, {}, 'g11_rad@1'), ['0.667', '0.6667', '0.67'], 'slip');
add('k = 2/3 (C7)', FR(2, 3, {}, 'g11_rad@1'), ['2/3', '4/6'], 'correct');
add('k = 2/3 (C7)', FR(2, 3, {}, 'g11_rad@1'), ['3/2', '0.5'], 'wrong');
add('k = 2/3 (C7 level 2 stays kind)', FR(2, 3, {}, 'g11_rad@2'), ['0.667'], 'correct');
// C8: a superscript is never folded into the number
add('exponent 3 (C8)', NUM(3, {}, 'g9_sci@1'), ['10³', '10²'], 'slip');
add('exponent 3 (C8)', NUM(3, {}, 'g9_sci@1'), ['3'], 'correct');
add('exponent 3 (C8)', NUM(3, {}, 'g9_sci@1'), ['10^3', '3×10', '1e3'.replace('e', '×')], 'slip');
add('ratio 1:10 (C4)', RAT(1, 10, 'g7_ratio3@3'), [['2', '20'], ['10', '100']], 'slip');
add('ratio 1:10 (C4)', RAT(1, 10, 'g7_ratio3@3'), [['1', '10']], 'correct');
add('ratio 1:10 (C4)', RAT(1, 10, 'g7_ratio3@3'), [['10', '1'], ['2', '21']], 'wrong');
// empty box: focus goes to the first empty one and it is named
{ const it = FLD([{ l: 'x₁', a: 1 }, { l: 'x₂', a: 2 }], {}, 'g9_quad@1'); const r = MP.check(it, ['1', '']); ok(r.bad && r.focus === 1 && /x₂/.test(r.msg), 'an empty second box is named and focused: ' + JSON.stringify(r)); }
// C9: π = 3.14 and the calculator π are both accepted, nothing in between
{ const k = 2 * 5 * 3.14, kc = Math.round(2 * 5 * Math.PI * 100) / 100, it = Object.assign(NUM(k, { dp: 2, unit: 'см', tol: 0.006, alt: [kc] }, 'g7_circle@1')); ok(MP.check(it, String(k)).ok && MP.check(it, String(kc)).ok && !MP.check(it, String(+(k + 0.03).toFixed(2))).ok && !MP.check(it, String(+(kc + 0.03).toFixed(2))).ok, 'π 3.14 and calculator π accepted, a hundredth beyond is not'); }
for (const [label, item, inp, want] of T) { const got = verdict(item, inp); ok(got === want, label + ': typed ' + JSON.stringify(inp) + ' -> ' + got + ', expected ' + want); }
// table sanity: the skills named in FORMS are real
for (const id of Object.keys(MP.FORMS)) ok(!!MP.byId[id] && typeof MP.FORMS[id].why === 'string' && MP.FORMS[id].why.length > 8, 'FORMS entry ' + id + ' names a live skill and gives a reason');

/* ---------- 3. property test over generated items ---------- */
const plainQ = h => String(h == null ? '' : h).replace(/<[^>]*>/g, ' ');
const ASCII = s => s.replace(/−/g, '-');
const fullW = s => s.replace(/[0-9]/g, d => String.fromCharCode(0xff10 + +d)).replace(/-/g, '－');
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const tolOf = o => o.tol !== undefined ? o.tol : o.dp !== undefined ? 0.5 * Math.pow(10, -o.dp) + 1e-9 : 1e-9;
function ratOf(x) { for (let d = 1; d <= 1000; d++) { const n = Math.round(x * d); if (Math.abs(x * d - n) <= d * 1e-9 + 1e-12) return [n, d]; } return null; }
const keyStr = k => String(k).replace(/-/g, '−'); // canonical typed form of a key text
// allowed equivalent spellings of one numeric key text K (already canonical, with «−»); opts: { dec: form is decimal, unit }
function spellings(K, o) {
  const out = [K, ASCII(K), K.replace(/−/g, '–'), K.replace(/−/g, '—'), '  ' + K + ' ', fullW(ASCII(K)), 'x = ' + K];
  if (K.charAt(0) !== '−') out.push('+' + K);
  if (K.indexOf('.') >= 0) out.push(K.replace('.', ','), K + '0', K + '000');
  else if (/^−?\d+$/.test(K)) {
    out.push(K + '.0', K + '.000', K + ',0');
    const m = /^(−?)(\d+)$/.exec(K);
    if (m[2].length > 3 && !/^0/.test(m[2])) { const g = m[2].replace(/\B(?=(\d{3})+(?!\d))/g, '#'); for (const sep of [' ', ' ', ' ', ',', "'"]) { if (sep === ',' && g.split('#').length === 2) { out.push(m[1] + g.replace(/#/g, sep)); continue; } out.push(m[1] + g.replace(/#/g, sep)); } }
  }
  if (o.unit) out.push(K + ' ' + o.unit, K + o.unit);
  return out;
}
function checkAccept(p, forms, tag) { for (const f of forms) { const r = MP.check(p, f); if (!r.ok) ok(false, tag + ' ' + JSON.stringify(f) + ' was not accepted (' + JSON.stringify(r).slice(0, 80) + ')'); else ok(true, ''); } }
let nItems = 0, nNeg = 0, nFrac = 0, nPadOk = 0, nPadNeed = 0; const skillsSeen = new Set();
function padString(p, K, spec) { // the text a child would type on the pad for key text K: long decimals as a fraction
  if (K.length <= 12) return K;
  const r = ratOf(parseFloat(K.replace(/−/g, '-'))); if (!r) return null;
  return (r[0] < 0 ? '−' : '') + Math.abs(r[0]) + '/' + r[1];
}
const KEYOF = { '.': 'dec', '/': 'slash', ' ': 'sp', '−': 'neg' };
function simulatePad(text, spec) { // press keys one by one; null when a needed key is not offered
  let v = '';
  for (const ch of text) { const k = /\d/.test(ch) ? ch : KEYOF[ch === '-' ? '−' : ch]; if (!k) return null; if (k === 'dec' && !spec.dec || k === 'slash' && !spec.slash || k === 'sp' && !spec.space || k === 'neg' && !spec.neg) return null; v = MP.padPress(v, k); }
  return v;
}
for (const sk of MP.skills.filter(s => !ONLY || s.id.startsWith(ONLY))) for (let lv = 1; lv <= 3; lv++) {
  const seen = new Set();
  for (let i = 0; i < SEEDS; i++) {
    let p; try { p = sk.g(new MP.R(MP.hash(sk.id + '|' + lv + '|' + i)), lv); } catch (e) { ok(false, sk.id + ' L' + lv + ' threw ' + e.message); break; }
    p.id = sk.id; p.lv = lv; const sig = plainQ(p.q) + '|' + MP.ansPlain(p); if (seen.has(sig)) continue; seen.add(sig); skillsSeen.add(sk.id);
    if (p.type === 'mc') continue; nItems++;
    const tag = sk.id + ' L' + lv + ' #' + i + ' (' + plainQ(p.q).slice(0, 40).trim() + ')';
    const F0 = MP.FORMS[sk.id] || {}, F = Object.assign({}, F0.lv && F0.lv.indexOf(lv) < 0 ? {} : F0, /аравтын бутархайгаар/i.test(plainQ(p.q)) ? { dec: 1 } : {}), spec = MP.padSpec(p);
    if (p.type === 'num') {
      const K = keyStr(MP.ansPlain(p)), key = p.ans;
      checkAccept(p, spellings(K, p), tag + ' key ' + K);
      if (!F.dec && p.dp === undefined) { const r = ratOf(key); if (r && r[1] > 1 && Math.abs(r[0] / r[1] - key) < 1e-9) checkAccept(p, [keyStr(r[0] + '/' + r[1]), keyStr(2 * r[0] + '/' + 2 * r[1])], tag + ' fraction form of ' + K); }
      const t = tolOf(p), wrongs = [keyStr(String(+(key + 1 + 2 * t).toPrecision(12)))]; if (key !== 0 && Math.abs(2 * key) > t + 1e-9) wrongs.push(keyStr(String(-key)));
      for (const w of wrongs.filter(w => !(p.alt || []).some(a2 => Math.abs(a2 - +w.replace('−', '-').replace(',', '.')) <= t + 1e-9))) ok(!MP.check(p, w).ok, tag + ' wrongly accepted ' + w + ' for key ' + K);
      const ps = padString(p, K, spec), sim = ps && simulatePad(ps, spec); nPadNeed++; if (sim !== null && sim !== undefined && MP.check(p, sim).ok) nPadOk++; else ok(false, tag + ' pad cannot produce the key ' + K + ' (pad text ' + ps + ', sim ' + sim + ')');
      if (key < 0) nNeg++;
    } else if (p.type === 'frac') {
      const K = keyStr(MP.ansPlain(p)), [n, d] = p.ans, key = n / d, simp = !p.anyForm && (p.simplest === true || F.simplest || /хураасан|хураа(?![а-яёөү])/i.test(plainQ(p.q)));
      checkAccept(p, [K, ASCII(K), '  ' + K + ' ', fullW(ASCII(K)), 'x = ' + K], tag + ' key ' + K);
      if (!simp && !p.form && n !== 0) checkAccept(p, [keyStr(2 * n + '/' + 2 * d), keyStr(3 * n + '/' + 3 * d)], tag + ' unreduced form of ' + K);
      const nt = (() => { let q = d / gcd(n, d); while (q % 2 === 0) q /= 2; while (q % 5 === 0) q /= 5; return q !== 1; })();
      if (!F.frac && !p.fracOnly && !p.form && !nt && key !== 0) checkAccept(p, [keyStr(String(key)), keyStr(String(key)).replace('.', ',')], tag + ' decimal form of ' + K);
      if (!F.frac && !p.fracOnly && !p.form && nt) checkAccept(p, [keyStr(key.toFixed(3)), keyStr(key.toFixed(4)), keyStr(key.toFixed(6))], tag + ' 3-decimal form of ' + K);
      ok(!MP.check(p, keyStr((n + d) + '/' + d)).ok, tag + ' wrongly accepted key+1'); if (n !== 0) ok(!MP.check(p, keyStr(String(-n) + '/' + d)).ok, tag + ' wrongly accepted -key');
      const sim = simulatePad(K, spec); nPadNeed++; if (sim !== null && MP.check(p, sim).ok) nPadOk++; else ok(false, tag + ' pad cannot produce the key ' + K + ' (sim ' + sim + ')');
      nFrac++; if (n < 0) nNeg++;
    } else if (p.type === 'fields') {
      const Ks = MP.ansPlain(p).map(keyStr); const per = (fn, pf) => Ks.map((K, k) => fn(K, p.fs[k]));
      const forms = [Ks, Ks.map(ASCII), Ks.map(K => K.replace(/−/g, '–')), Ks.map(K => ' ' + K + ' '), Ks.map(fullW).map(s => s.replace(/－/g, '－')), Ks.map(K => K.charAt(0) === '−' ? K : '+' + K), Ks.map(K => K.indexOf('.') >= 0 ? K.replace('.', ',') : K)];
      if (p.unit) forms.push(Ks.map(K => K + ' ' + p.unit));
      if (!F.dec) forms.push(Ks.map((K, k) => { const r = ratOf(p.fs[k].a); return r && Math.abs(r[0] / r[1] - p.fs[k].a) < 1e-9 && r[1] > 1 ? keyStr(r[0] + '/' + r[1]) : K; }));
      for (const f of forms) { const r = MP.check(p, f); ok(!!r.ok, tag + ' fields ' + JSON.stringify(f) + ' not accepted (' + JSON.stringify(r).slice(0, 80) + ')'); }
      // key + 1 in one field, and every field negated
      for (let k = 0; k < Ks.length; k++) { const t = tolOf(p.fs[k]); const w = Ks.slice(); w[k] = keyStr(String(+(p.fs[k].a + 1 + 2 * t).toPrecision(12))); ok(!MP.check(p, w).ok, tag + ' wrongly accepted field ' + k + ' + 1'); }
      const neg = p.fs.map(f => -f.a); if (p.fs.some(f => f.a !== 0)) { const same = p.unordered ? (() => { const a = neg.slice().sort((x, y) => x - y), b = p.fs.map(f => f.a).sort((x, y) => x - y); return a.every((x, j) => Math.abs(x - b[j]) <= tolOf(p.fs[j]) + 1e-9); })() : neg.every((x, j) => Math.abs(x - p.fs[j].a) <= tolOf(p.fs[j]) + 1e-9); if (!same) ok(!MP.check(p, neg.map(x => keyStr(String(+x.toPrecision(12))))).ok, tag + ' wrongly accepted every field negated'); }
      const typed = Ks.map((K, k) => padString(p, K, spec)), sims = typed.map(t => (t === null ? null : simulatePad(t, spec))); nPadNeed++;
      if (sims.every(s => s !== null) && MP.check(p, sims).ok) nPadOk++; else ok(false, tag + ' pad cannot produce the keys ' + JSON.stringify(Ks) + ' (typed ' + JSON.stringify(typed) + ')');
      if (p.fs.some(f => f.a < 0)) nNeg++;
    }
  }
}
ok(skillsSeen.size >= 200, 'the property test covered ' + skillsSeen.size + ' skills');
ok(nNeg > 500 && nFrac > 100, 'the sample contains negative and fraction keys (' + nNeg + ', ' + nFrac + ')');

/* ---------- 4. the app: pad markup, key presses through the DOM stub, slips never reach the engine ---------- */
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8');
const FX = fs.readFileSync(path.join(__dirname, 'fixtures', 'mid-practice.json'), 'utf8');
function boot(coarse, skillId) {
  H.installDeterminism(7, H.NOW); const store = H.installStorage(); const dom = H.installDOM();
  globalThis.matchMedia = q => ({ matches: !!coarse && /coarse/.test(q), addEventListener() { } });
  delete globalThis.MP; H.loadFiles(H.ALL);
  const blob = JSON.parse(FX); blob.sess = { role: 'student', id: 'p1x', t: H.NOW }; blob.profs.p1x.cur = skillId || 'g7_int';
  store['mathchin.v1'] = H.signIn(JSON.stringify(blob)); globalThis.location.hash = '#home'; // not #learn: the first practice item must come from the patched E.item
  vm.runInThisContext(appSrc, { filename: 'app.js' });
  const app = dom.app(), M2 = globalThis.MP; let queue = [];
  M2.E.item = () => queue.shift();
  globalThis.document.querySelector('#fb').append = function (n) { this.nudged = n.textContent; }; // the stub keeps no children: record the nudge text
  let focused = null, inputs = [], seenHtml = null;
  const mkInput = (i) => ({ value: '', disabled: false, selectionStart: 0, selectionEnd: 0, inputmode: null, dataset: { i: String(i) }, matches: s => s === 'input.in', setAttribute(k, v) { this[k] = v; }, setSelectionRange() { }, select() { }, focus() { focused = this; (app._L.focusin || []).forEach(f => f({ target: this })); } });
  // the stub DOM has no real inputs: derive them from the markup the app just wrote (lazily, so padSync sees them during render)
  const live = () => { const h = app.innerHTML; if (h !== seenHtml) { seenHtml = h; const n = (h.match(/class="in"/g) || []).length; inputs = Array.from({ length: n }, (_, i) => mkInput(i)); } return inputs; };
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
{ // 4a. markup: a pad on touch devices, hidden but present elsewhere, keys >= 44px by CSS, labelled in Mongolian
  for (const coarse of [true, false]) {
    const b = boot(coarse, 'g7_int'); const item = mk(b.M, 'g7_int', 1, 3), html = b.render(item);
    ok(/class="apad"/.test(html), 'pad markup is in the practice view (coarse=' + coarse + ')');
    ok(coarse ? !/class="apad"[^>]*hidden/.test(html) : /class="apad"[^>]*hidden/.test(html), 'pad is visible on touch devices only by default (coarse=' + coarse + ')');
    ok(/inputmode="text"/.test(html) && !/inputmode="decimal"/.test(html), 'the field is a plain text input in the markup, so a keyboard always reaches «−» and «/»');
    ok((html.match(/data-pk="[0-9a-z]+"/g) || []).length >= 14 && /aria-label="Хасах \(−\) тэмдэг/.test(html) && /aria-label="Арилгах"/.test(html) && /role="group" aria-label="Тооны самбар"/.test(html), 'keys have Mongolian aria-labels and the pad is a labelled group');
    ok((html.match(/<button type="button" class="apk[^"]*" data-pk="[^"]+" aria-label="[^"]+" tabindex="-1">/g) || []).length === (html.match(/data-pk="/g) || []).length - 1 && !/\bundefined\b|NaN|\[object/.test(html), 'every key is a typed button with a name; no undefined/NaN');
    ok(b.inputs()[0].inputmode === (coarse ? 'none' : 'text'), 'the system keyboard is suppressed only while the pad is visible (coarse=' + coarse + '): ' + b.inputs()[0].inputmode);
    { const b3 = boot(coarse, 'g3_round'), h3 = b3.render(mk(b3.M, 'g3_round', 1, 3)); ok(!/data-pk="slash"/.test(h3) && !/data-pk="sp"/.test(h3) && !/data-pk="dec"/.test(h3), 'a grade-3 whole-number level offers no «/», «.» or space key'); }
  }
  const css = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ok(/\.apk\{[^}]*min-height:var\(--tap-l\)/.test(css) && /\.apad\[hidden\]\{display:none\}/.test(css) && /\.apk\.off\{visibility:hidden/.test(css), 'CSS: keys use the 48px tap token, a hidden pad is display:none, empty cells keep the grid (no layout jump)');
  ok(!/\.apk[^{]*\{[^}]*#[0-9a-fA-F]{3,6}\b/.test(css.replace(/\.apk\.go\{[^}]*\}/, '')), 'CSS: pad colours come from tokens');
}
{ // 4b. toggle on desktop, then the keyboard is suppressed and the label changes
  const b = boot(false, 'g7_int'); b.render(mk(b.M, 'g7_int', 1, 3));
  const pad = () => b.dom.els['#app .apad'], tg = () => b.dom.els['#app .apad-t'];
  ok(pad().hidden === true, 'desktop starts without the pad');
  b.pk('tg'); ok(pad().hidden === false && b.inputs()[0].inputmode === 'none' && /нуух/.test(tg().textContent), 'the toggle opens the pad: pad visible, keyboard suppressed, label offers to hide it (' + tg().textContent + ')');
  b.pk('tg'); ok(pad().hidden === true && b.inputs()[0].inputmode === 'text', 'the toggle closes it again and the keyboard comes back');
}
{ // 4c. key presses reach the field; «Шалгах»/«Дараах» follow the field; a selected answer is replaced
  const b = boot(true, 'g7_int'); const item = mk(b.M, 'g7_int', 1, 3); b.render(item);
  for (const k of ['neg', '1', '2', 'dec', '5']) b.pk(k); ok(b.inputs()[0].value === '−12,5', 'pad keys (the key shows a decimal comma) edit the focused field: ' + b.inputs()[0].value);
  b.pk('back'); b.pk('back'); ok(b.inputs()[0].value === '−12', 'backspace');
  b.inputs()[0].selectionStart = 0; b.inputs()[0].selectionEnd = b.inputs()[0].value.length; b.pk('7'); ok(b.inputs()[0].value === '7', 'a fully selected (previous wrong) answer is replaced by the next key');
  const f = mk(b.M, 'g9_quad', 3, 5); const html = b.next(f); ok((html.match(/class="in"/g) || []).length === 2 && /data-pk="go"[^>]*>Дараах</.test(html), 'two fields: the last key says «Дараах»');
  b.pk('neg'); b.pk('5'); b.pk('slash'); b.pk('3'); ok(b.inputs()[0].value === '−5/3', 'a fraction with a sign on field 1: ' + b.inputs()[0].value);
  b.pk('go'); ok(b.focused() === b.inputs()[1], '«Дараах» moves to the next field'); b.pk('4'); ok(b.inputs()[1].value === '4' && b.inputs()[0].value === '−5/3', 'and keys now edit the second field');
  ok(/data-pk="slash"/.test(html), 'g9_quad L3 (fractional roots) offers «/»');
  const fr = mk(b.M, 'g5_frac_add', 1, 4); const h2 = b.next(fr); ok(/data-pk="slash"/.test(h2) && /data-pk="sp"/.test(h2) && !/data-pk="dec"/.test(h2), 'fraction items: «/» and the mixed-number space, no decimal key');
  const ng = mk(b.M, 'g4_neg', 3, 2); const h3 = b.next(ng); ok(/data-pk="neg"/.test(h3), 'negative-number items have «−»');
}
{ // 4d. a format slip is not an error: nothing is saved, no try is used; a wrong value is; the right form then passes
  const b = boot(true, 'g5_frac_equiv'); const item = mk(b.M, 'g5_frac_equiv', 1, 2), [n, d] = item.ans; b.render(item);
  const before = b.store['mathchin.v1'], typed = (v) => { b.inputs()[0].value = v; b.click('submit'); };
  // origin/dev_era E.fmtNote: a format slip is logged once per item as { m: 'f', ok: null, k: 'not' } for the teacher's
  // notation count. That note is the only change allowed: no skill state, no try, no error.
  const notes = s => { const o = JSON.parse(s); let n = 0; Object.values(o.profs || {}).forEach(p => { if (Array.isArray(p.log)) { n += p.log.filter(l => l && l.m === 'f').length; p.log = p.log.filter(l => !(l && l.m === 'f' && l.ok === null && l.k === 'not')); } }); return { n, rest: JSON.stringify(o) }; };
  const sameBut = (now, was) => notes(now).rest === notes(was).rest;
  for (let i = 0; i < 5; i++) typed(2 * n + '/' + 2 * d); // five unreduced answers in a row: three errors would reset the skill
  ok(sameBut(b.store['mathchin.v1'], before) && notes(b.store['mathchin.v1']).n - notes(before).n === 1, 'five lowest-terms slips leave the saved data untouched (no error, no try) apart from one notation note');
  ok(/Гэхдээ бутархай бүр хураагдана/.test(b.fb()) && !/class="nudge (ok|try|ex)/.test(b.fb()), 'the slip shows the calm hint: ' + String(b.fb()).slice(0, 90));
  ok(b.inputs()[0].value === 2 * n + '/' + 2 * d, 'the typed text stays in the field');
  const afterSlips = b.store['mathchin.v1']; typed('abc'); typed(''); ok(b.store['mathchin.v1'] === afterSlips && sameBut(afterSlips, before), 'unreadable input is a slip too');
  typed((n + d) + '/' + d); ok(b.store['mathchin.v1'] !== before && /class="nudge try/.test(b.fb()), 'a different value is still an error and is recorded (a calm miss card, phase 3)');
  const b2 = boot(true, 'g5_frac_equiv'); const it2 = mk(b2.M, 'g5_frac_equiv', 1, 2); b2.render(it2); const before2 = b2.store['mathchin.v1'];
  b2.inputs()[0].value = it2.ans[0] + '/' + it2.ans[1]; b2.click('submit'); ok(b2.store['mathchin.v1'] !== before2 && /class="nudge ok/.test(b2.fb()), 'the right form is accepted and saved');
  const b3 = boot(true, 'g6_frac_mul'); const it3 = mk(b3.M, 'g6_frac_mul', 1, 2); b3.render(it3); b3.inputs()[0].value = 2 * it3.ans[0] + '/' + 2 * it3.ans[1]; b3.click('submit');
  ok(/class="nudge ok/.test(b3.fb()) && /Хураавал/.test(b3.dom.els['#fb'].nudged || ''), 'an equal unreduced fraction is correct, with a nudge (' + String(b3.fb()).slice(0, 80) + ' / ' + b3.dom.els['#fb'].nudged + ')');
  const b4 = boot(true, 'g4_neg'); const it4 = mk(b4.M, 'g4_neg', 3, 7); b4.render(it4); const bf = b4.store['mathchin.v1'];
  for (const k of String(it4.ans).replace('-', '−')) b4.pk(/\d/.test(k) ? k : 'neg'); b4.click('submit');
  ok(b4.inputs()[0].value === String(it4.ans).replace('-', '−') && b4.store['mathchin.v1'] !== bf && /class="nudge ok/.test(b4.fb()), 'a negative answer typed on the pad is marked correct (key ' + it4.ans + ', field ' + b4.inputs()[0].value + ')');
}
{ // 4e. matrix: every skill x level renders its pad (or none for choices) without throwing
  const b = boot(true, 'g7_int'); let rendered = 0, thrown = 0;
  b.render(mk(b.M, 'g7_int', 1, 1));
  for (const sk of b.M.skills) for (let lv = 1; lv <= 3; lv++) {
    let html; try { html = b.next(mk(b.M, sk.id, lv, 11)); } catch (e) { thrown++; ok(false, 'practice view threw for ' + sk.id + ' L' + lv + ': ' + e.message); continue; }
    rendered++; const item = b.M.byId[sk.id].g(new b.M.R(11), lv), has = /class="apad"/.test(html), inputs = (html.match(/class="in"/g) || []).length;
    const want = item.type === 'mc' ? 0 : item.type === 'fields' ? item.fs.length : 1;
    if (inputs !== want || has !== (want > 0)) ok(false, sk.id + ' L' + lv + ': ' + inputs + ' inputs, pad ' + has + '; item type ' + item.type);
    else if (item.type !== 'mc') { item.id = sk.id; item.lv = lv; const sp = b.M.padSpec(item); ok(/data-pk="go"/.test(html) === (sp.n > 1) && !/data-pk="go"[^>]*>Шалгах</.test(html), sk.id + ' L' + lv + ': a «Дараах» key only for several fields; the pad has no second «Шалгах»'); ok((/data-pk="slash"/.test(html) === !!sp.slash) && (/data-pk="dec"/.test(html) === !!sp.dec) && (/data-pk="neg"/.test(html) === !!sp.neg), sk.id + ' L' + lv + ': the rendered keys match padSpec'); }
    ok(!/\bundefined\b|NaN\b|\[object Object\]/.test(html.replace(/<svg[\s\S]*?<\/svg>/g, '')), sk.id + ' L' + lv + ' prints undefined/NaN');
  }
  { // 4f. the pad layout is a property of the skill-level: no key may depend on one item's answer (that would leak it)
  let levels = 0;
  for (const sk of b.M.skills) for (let lv = 1; lv <= 3; lv++) {
    const seen = new Set(); let n = 0;
    for (let i = 0; i < 40; i++) { let p; try { p = sk.g(new b.M.R(b.M.hash(sk.id + '|inv|' + lv + '|' + i)), lv); } catch (e) { break; } p.id = sk.id; p.lv = lv; if (p.type === 'mc') continue; n++; const sp0 = b.M.padSpec(p); delete sp0.n; seen.add(JSON.stringify(sp0)); /* the number of boxes is visible on screen: only the keys must not vary */ }
    if (n) { levels++; ok(seen.size === 1, sk.id + ' L' + lv + ': pad layout differs between items of one level: ' + Array.from(seen).join(' | ')); }
  }
  ok(levels >= 400, 'layout invariance checked on ' + levels + ' skill-levels');
  // static rules, grades 3-6: «/» only on fraction levels, «Зай» only in the mixed-number skills; grades 7-12: «−» always, «.» except frac-strict, «/» except dec-strict
  const sp = (id, lv) => { const p = b.M.byId[id].g(new b.M.R(5), lv); p.id = id; p.lv = lv; return b.M.padSpec(p); };
  ok(!sp('g6_avg', 1).slash && !sp('g5_area', 3).slash && !sp('g3_round', 1).space, 'grades 3-6: no «/» or space on levels without fractions');
  ok(sp('g4_mixed', 1).slash && sp('g4_mixed', 1).space && sp('g5_frac_add', 1).space && !sp('g5_frac_equiv', 1).space, 'grades 3-6: «Зай» only in the mixed-number skills');
  ok(sp('g7_prob', 1).dec && sp('g7_prob', 1).slash && sp('g7_prob', 1).neg, 'grades 7-12: a fraction-type level still offers «.» and «−»');
  ok(!sp('g7_frac_div', 1).dec && sp('g7_frac_div', 1).slash, 'grades 7-12: frac-strict levels have no «.»');
  ok(!sp('g9_sci', 2).slash, 'grades 7-12: dec-strict levels have no «/»');
}
ok(rendered >= 600 && thrown === 0, 'matrix rendered ' + rendered + ' skill-levels, ' + thrown + ' threw');
}

console.log('answer: ' + total + ' checks, ' + nItems + ' typed items (' + nNeg + ' with a negative key, ' + nFrac + ' fraction items), pad produced ' + nPadOk + '/' + nPadNeed + ' keys, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
