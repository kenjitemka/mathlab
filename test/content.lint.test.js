// Content lint for generated problems (Step 6). For every skill x level over many seeds it asserts what a reader or
// the checker would otherwise find out the hard way: broken markup, float noise, duplicated or missing keys, constant
// answers, mechanically glued words. Every rule has a regression proof in the "self-test" block at the bottom, so the
// rules themselves cannot silently go blind. Allow-lists are explicit and carry a reason.
// node test/content.lint.test.js [--seeds=N] [--only=prefix] [--report]
'use strict';
require('./harness.js');
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', 'js');
for (const f of ['core.js', 'g-primary.js', 'g-suuri.js', 'g-ahlah.js', 'engine.js']) vm.runInThisContext(fs.readFileSync(path.join(JS, f), 'utf8'), { filename: f });
const MP = globalThis.MP;
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').split('=')[1];
const SEEDS = +arg('seeds') || 90, ONLY = arg('only') || '', REPORT = process.argv.includes('--report');

/* ---------- allow-lists (each entry needs a reason) ---------- */
// Levels whose answer is a choice between only two outcomes by nature (comparison sign, which of two packs is cheaper, ...).
// They may have 2 distinct answers (instead of >= 3), but the >90% single-answer rule still applies to them.
const TWO_ANSWER_OK = {
  'g3_compare:L2': 'comparison sign: < or >', 'g3_frac_cmp': 'comparison sign: < or >', 'g4_place:L2': 'comparison sign: < or >',
  'g4_neg:L1': 'comparison sign: < or >', 'g4_dec:L3': 'comparison sign: < or >', 'g6_frac_cmp': 'comparison sign: < or >',
  'g4_word:L3': 'which of two packs is cheaper: A or B', 'g5_quad:L1': 'square or rectangle (the two shapes of the level)',
};
// Skill ids whose solution deliberately shows trailing zeros (column alignment is the taught method).
const PAD_OK = { g4_dec_add: 'decimals are aligned to the same number of places: «5 = 5.00», «6.10 + 7.92»' };
// Words that are legitimately assembled from pieces in source (not present as a whole word in js/*.js), lower case.
const WORD_ALLOW = new Set(['саяаар' /* сая + аар (case suffix on a number word) */]);

/* ---------- helpers ---------- */
const plain = h => String(h == null ? '' : h).replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const mathText = h => String(h == null ? '' : h).replace(/<i class="gap"><\/i>/g, ' , ').replace(/<\/span>\s*<span>/g, ' | ').replace(/<sup>/g, '^').replace(/<\/sup>/g, '').replace(/<sub>/g, '_').replace(/<\/sub>/g, '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
const walkText = p => { // every user-visible string of a problem, labelled
  const out = [['q', p.q]];
  if (p.fig) out.push(['fig', p.fig]);
  if (p.opts) p.opts.forEach((o, i) => { out.push(['opt' + i, o.h]); if (o.mis) out.push(['opt' + i + '.mis', o.mis]); });
  for (const s of [].concat(p.sol || [])) out.push(['sol', s]);
  for (const s of [].concat(p.hs || [])) { out.push(['hs', Array.isArray(s) ? s[0] : s]); if (Array.isArray(s) && s[1]) out.push(['hs.fig', s[1]]); }
  if (p.errs) p.errs.forEach(e => { if (e && e[1]) out.push(['err', e[1]]); });
  if (p.fs) p.fs.forEach(f => { if (f.l) out.push(['fs.l', f.l]); });
  if (p.unit) out.push(['unit', p.unit]);
  try { out.push(['ans', MP.ansText(p)]); } catch (e) { out.push(['ans', 'undefined']); }
  return out;
};
const answerSig = p => { try { return plain(MP.ansText(p)); } catch (e) { return '?'; } };

// Balanced-tag check. Returns a description of the first problem, or ''.
function markupProblem(html) {
  html = String(html == null ? '' : html);
  const stack = []; const re = /<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g; let m, last = 0, rest = '';
  const VOID = new Set(['br', 'hr', 'img', 'input', 'wbr']);
  while ((m = re.exec(html))) {
    rest += html.slice(last, m.index); last = re.lastIndex;
    const close = m[1] === '/', name = m[2].toLowerCase(), selfc = /\/\s*$/.test(m[3]);
    if (close) { const top = stack.pop(); if (top !== name) return `closing </${name}> but open <${top || 'none'}>`; }
    else if (!selfc && !VOID.has(name)) stack.push(name);
  }
  rest += html.slice(last);
  if (stack.length) return 'unclosed <' + stack[stack.length - 1] + '>';
  const bad = rest.match(/<(?!\s)[^]{0,12}/); // a raw '<' that does not start a tag
  if (bad && /<[^\s=]/.test(rest)) return 'stray "<" in text: ' + rest.slice(rest.indexOf('<'), rest.indexOf('<') + 14);
  return '';
}

const NOISE = /\d\.0*[1-9]\d{6,}/;                    // 0.30000000000000004, 999.9999999999, 5.6666666667 (7+ significant decimals); 0.000000759 is a legitimate small number
const BADTOK = /NaN|undefined|Infinity|\[object|null\b/;
const PAD0 = /\d\.0+(?!\d)/;                       // 37.0, 44.00 (grade <= 4: pupils have not met trailing zeros)
const ASCII_MINUS = /(?:^|[\s(=:;,{\[|])-\s?(?:\d|[a-zA-Z](?![a-zA-Z]))|\^\{?-\d/; // a hyphen used as a minus sign: the app prints the real minus «−» everywhere (MP.tidy)
const COEF_ONE = /(?<![\d.,\wА-Яа-я])1(?=[a-zA-Z])/;     // «1x», «1A»: a coefficient 1 is not written
const DOUBLE_SIGN = /[+−]\s*[+−]\s*(?:\d|[a-zA-Z])/;     // «+ −2x», «4 + −1»: write « − 2x» or brackets
const LONE_VAR = /\([a-zA-Z]\)(?=\^|[²³⁴])/;            // «(x)²» instead of «x²»
const DEN_ONE = /<span class="fr"><span>(?:(?!<\/span>).)*<\/span><span>1<\/span><\/span>/; // a fraction over 1 («8/1»)
const LATIN_IN_CYR = /[Ѐ-ӿ][A-Za-z]|[A-Za-z][Ѐ-ӿ]/;
const CYR_WORD = /[А-Яа-яЁёӨөҮү]+/g;

// Source lexicon: every Cyrillic word that exists as a whole word in a js/ source file.
const LEX = new Set();
for (const f of fs.readdirSync(JS)) if (/\.js$/.test(f)) for (const w of (fs.readFileSync(path.join(JS, f), 'utf8').match(CYR_WORD) || [])) LEX.add(w.toLowerCase());

function lintProblem(sk, lv, p, i, add) {
  const A = (rule, msg) => add(rule, sk, lv, i, msg, p);
  if (!p || !p.q) return A('empty', 'no question');
  const texts = walkText(p);
  // tokens
  for (const [lab, t] of texts) {
    const s = plain(t);
    if (/NaN|undefined|Infinity|\[object/.test(s) && lab !== 'opt0.mis') A('badtoken', lab + ': ' + s.slice(0, 80));
    if (lab !== 'fig') {
      const ms = mathText(t);
      if (COEF_ONE.test(ms)) A('unsimplified', lab + ': coefficient 1 written: ' + ms.slice(Math.max(0, ms.search(COEF_ONE) - 8), ms.search(COEF_ONE) + 10));
      if (DOUBLE_SIGN.test(ms)) A('unsimplified', lab + ': double sign: ' + ms.slice(Math.max(0, ms.search(DOUBLE_SIGN) - 8), ms.search(DOUBLE_SIGN) + 12));
      if (LONE_VAR.test(ms)) A('unsimplified', lab + ': (x) in brackets: ' + ms.slice(Math.max(0, ms.search(LONE_VAR) - 8), ms.search(LONE_VAR) + 10));
      if (DEN_ONE.test(String(t))) A('unsimplified', lab + ': fraction over 1');
    }
    if (lab !== 'fig' && ASCII_MINUS.test(s)) A('ascii-minus', lab + ': ' + s.slice(Math.max(0, s.search(ASCII_MINUS) - 12), s.search(ASCII_MINUS) + 14));
    if (NOISE.test(s)) A('floatnoise', lab + ': ' + (s.match(NOISE) || [''])[0]);
    if (sk.gr <= 4 && PAD0.test(s) && lab !== 'fig' && !PAD_OK[sk.id]) A('padzero', lab + ': ' + s.slice(0, 80));
    if (LATIN_IN_CYR.test(s) && lab !== 'fig') A('latin-in-cyrillic', lab + ': ' + (s.match(/\S*[Ѐ-ӿ][A-Za-z]\S*|\S*[A-Za-z][Ѐ-ӿ]\S*/) || [''])[0]);
    if (lab !== 'fig') for (const w of (s.match(CYR_WORD) || [])) { const lw = w.toLowerCase(); if (lw.length > 3 && !LEX.has(lw) && !WORD_ALLOW.has(lw)) A('glued-word', lab + ': ' + w); }
    const mp = markupProblem(t); if (mp) A('markup', lab + ': ' + mp);
  }
  // keys
  if (p.type === 'mc') {
    const hs = p.opts.map(o => plain(o.h).replace(/\s+/g, '')), okc = p.opts.filter(o => o.ok).length;
    if (okc !== 1) A('mc-key', okc + ' keys among ' + p.opts.length);
    if (new Set(hs).size !== hs.length) A('mc-dup', hs.join(' | '));
    const key = p.opts.find(o => o.ok); if (key && hs.filter(h => h === plain(key.h).replace(/\s+/g, '')).length !== 1) A('mc-key', 'key text appears more than once');
    if (p.opts.some(o => !o.h && o.h !== 0)) A('mc-empty', 'empty option');
  }
  // the app's own checker: key accepted, obvious wrong answers rejected
  try {
    const ok = MP.check(p, MP.ansPlain(p)); if (!ok.ok) A('check-key', 'canonical answer rejected ' + JSON.stringify(MP.ansPlain(p)).slice(0, 60));
    const wrong = [];
    if (p.type === 'mc') p.opts.forEach((o, k) => { if (!o.ok) wrong.push(k); });
    else if (p.type === 'num') { const t = Math.max(p.tol !== undefined ? p.tol : p.dp !== undefined ? 0.5 * Math.pow(10, -p.dp) : 1e-9 * Math.max(1, Math.abs(p.ans)), 0); for (const w of [p.ans + 1 + 2 * t, p.ans - 1 - 2 * t, p.ans === 0 ? 7 : p.ans * 2, -p.ans]) if (Math.abs(w - p.ans) > 2 * t + 1e-6 && !(p.alt || []).some(x => Math.abs(w - x) <= t + 1e-9)) wrong.push(String(w)); } // p.alt: the calculator-π answer is also correct
    else if (p.type === 'frac') { const [n, d] = p.ans; wrong.push((n + 1) + '/' + d); if (n !== 0) wrong.push(n + '/' + (d + 1)); } // 0/(d+1) equals a zero key (an equal unreduced fraction is correct since Step 7)
    else if (p.type === 'fields') p.fs.forEach((f, k) => { const a = MP.ansPlain(p).slice(); a[k] = String(f.a + 1 + 2 * (f.tol || (f.dp !== undefined ? 0.5 * Math.pow(10, -f.dp) : 0))); wrong.push(a); });
    for (const w of wrong) { const r = MP.check(p, w); if (r.ok) A('check-wrong', 'wrong answer accepted: ' + JSON.stringify(w)); }
  } catch (e) { A('check-throw', e.message); }
}

/* ---------- run ---------- */
function run(skills, seeds) {
  const found = new Map(); // rule -> Map(skill:lv -> {n, msg, ex})
  const add = (rule, sk, lv, i, msg, p) => {
    if (!found.has(rule)) found.set(rule, new Map());
    const k = sk.id + ':L' + lv, m = found.get(rule), e = m.get(k) || { n: 0, msg, q: plain(p && p.q).slice(0, 120) }; e.n++; m.set(k, e);
  };
  const answers = new Map();
  for (const sk of skills) for (let lv = 1; lv <= 3; lv++) {
    const seen = new Set(), sigs = new Map(); let uniq = 0;
    for (let i = 0; i < seeds; i++) {
      let p; try { p = sk.g(new MP.R(MP.hash(sk.id + '|' + lv + '|' + i)), lv); } catch (e) { add('throw', sk, lv, i, e.message, null); break; }
      const key = (p && p.q) + '|' + (p && p.fig || '') + (p && p.opts ? '|' + p.opts.map(o => o.h).sort().join('~') : ''); if (seen.has(key)) continue; seen.add(key); uniq++;
      lintProblem(sk, lv, p, i, add);
      const sig = answerSig(p); sigs.set(sig, (sigs.get(sig) || 0) + 1);
    }
    answers.set(sk.id + ':L' + lv, { uniq, sigs });
  }
  return { found, answers };
}

function answerFindings(answers, found) {
  for (const [k, { uniq, sigs }] of answers) {
    if (uniq < 6) continue; // too few items to judge (reported as pool size elsewhere)
    const top = Math.max(...sigs.values()), n = sigs.size;
    const id = k.split(':')[0], two = TWO_ANSWER_OK[k] || TWO_ANSWER_OK[id];
    if (top / uniq > 0.9 || n < (two ? 2 : 3)) {
      if (!found.has('constant-answer')) found.set('constant-answer', new Map());
      found.get('constant-answer').set(k, { n: uniq, msg: `${n} distinct answers, top share ${(100 * top / uniq).toFixed(0)}% of ${uniq}`, q: [...sigs.keys()].slice(0, 4).join(' / ') });
    }
  }
}

/* ---------- source-level lint ---------- */
// map(fmt) passes the array index as fmt's 2nd argument (decimal places): «37.0, 44.00, 51.000». Same trap for every helper with a 2nd parameter.
function sourceFindings() {
  const out = [], bare = /\.map\(\s*(?:MP\.f\.)?(fmt|fr|frs|mixed|term|poly|lin|round|gcd|lcm|C|Pm)\s*\)/g;
  for (const f of ['g-primary.js', 'g-suuri.js', 'g-ahlah.js', 'core.js']) {
    const src = fs.readFileSync(path.join(JS, f), 'utf8'); let m;
    while ((m = bare.exec(src))) out.push(`${f}: .map(${m[1]}) passes the index as the 2nd argument; write .map(x => ${m[1]}(x))`);
  }
  return out;
}

/* ---------- self-test: every rule must fire on a known-bad sample ---------- */
function selfTest() {
  const bad = [];
  const need = (name, ok) => { if (!ok) bad.push('rule is blind: ' + name); };
  need('markup/unclosed', !!markupProblem('<span class="rt">√<span>2</span>'));
  need('markup/misnested', !!markupProblem('<b><i>x</b></i>'));
  need('markup/stray <', !!markupProblem('<span>2<⁄span>'));
  need('markup/ok', !markupProblem('<span class="fr"><span>1</span><span>2</span></span> &lt; 3 <svg viewBox="0 0 1 1"><line x1="0"/></svg>'));
  need('noise', NOISE.test('0.30000000000000004') && NOISE.test('952 999.9999999999') && NOISE.test('5.6666666667') && !NOISE.test('0.0000131') && !NOISE.test('3.14'));
  need('pad0', PAD0.test('37.0') && PAD0.test('44.00') && !PAD0.test('3.05') && !PAD0.test('6.10'));
  need('ascii-minus', ASCII_MINUS.test('x = -5') && ASCII_MINUS.test('f(x) = -4x') && ASCII_MINUS.test('10^{-1}') && !ASCII_MINUS.test('x = −5') && !ASCII_MINUS.test('3-р анги') && !ASCII_MINUS.test('x-ийг'));
  need('unsimplified', COEF_ONE.test('x^4 − 1x^2') && !COEF_ONE.test('x^4 − x^2, 10x, 21x') && DOUBLE_SIGN.test('4 + −1') && !DOUBLE_SIGN.test('4 − 1') && LONE_VAR.test('y = (x)^2') && !LONE_VAR.test('sin(x)') && DEN_ONE.test('<span class="fr"><span>8</span><span>1</span></span>'));
  need('latin-in-cyrillic', LATIN_IN_CYR.test('талsтэй') && !LATIN_IN_CYR.test('x-ийг'));
  need('tidy', typeof MP.mn === 'function' && MP.mn('x = -5, y = -4') === 'x = −5, y = −4' && MP.mn('<svg x="-5">-3</svg>') === '<svg x="-5">−3</svg>' && MP.mn('3-р анги, x-ийг') === '3-р анги, x-ийг');
  need('fmt index', MP.f.fmt(7, 1) === '7.0'); // documents why .map(fmt) is wrong
  return bad;
}

if (require.main === module) {
  const skills = MP.skills.filter(s => !ONLY || s.id.startsWith(ONLY));
  const t0 = Date.now(), { found, answers } = run(skills, SEEDS);
  answerFindings(answers, found);
  // Deep pass: generators that call a function with a restricted domain (acos, asin, log, sqrt, atan2) can hit NaN on a rare
  // seed (parallel vectors gave acos(1.0000000002), ~0.3%). Scan those many more seeds for NaN / Infinity / undefined only.
  const FRAGILE = /Math\.(acos|asin|log|sqrt|hypot|atan2?)\(/, DEEP = 1500;
  const deepSkills = skills.filter(s => FRAGILE.test(String(s.g)) && !ONLY);
  for (const sk of deepSkills) for (let lv = 1; lv <= 3; lv++) for (let i = SEEDS; i < DEEP; i++) {
    let p; try { p = sk.g(new MP.R(MP.hash(sk.id + '|' + lv + '|' + i)), lv); } catch (e) { continue; }
    const t = walkText(p).map(x => plain(x[1])).join(' ');
    if (/NaN|Infinity|undefined/.test(t)) { const m = found.get('badtoken') || new Map(); found.set('badtoken', m); const k = sk.id + ':L' + lv; if (!m.has(k)) m.set(k, { n: 0, msg: 'deep seed ' + i + ': ' + t.slice(0, 70), q: '' }); m.get(k).n++; }
  }
  let bad = 0;
  for (const msg of selfTest().concat(sourceFindings())) { bad++; console.log('✗ ' + msg); }
  for (const [rule, m] of found) {
    const items = [...m.entries()]; bad += items.length;
    console.log(`\n✗ ${rule}: ${items.length} skill·level(s)`);
    for (const [k, e] of items.slice(0, REPORT ? 400 : 12)) console.log(`   ${k} ×${e.n}  ${e.msg}${REPORT ? '\n        ' + e.q : ''}`);
    if (items.length > (REPORT ? 400 : 12)) console.log(`   … ${items.length - (REPORT ? 400 : 12)} more`);
  }
  console.log(`\ncontent lint: ${skills.length} skills × 3 levels × ${SEEDS} seeds, ${bad} finding group(s), ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  process.exit(bad ? 1 : 0);
}
module.exports = { markupProblem, plain, NOISE, run, answerFindings, selfTest, sourceFindings };
