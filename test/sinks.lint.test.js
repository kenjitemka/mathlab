// HTML-sink lint (Step 3, CTO H1). Zero dependencies; a heuristic, kept deliberately simple:
//  1. Ratchet: per file, the number of HTML sinks (innerHTML/outerHTML assignment, insertAdjacentHTML, document.write) and
//     the number of "unwrapped" template interpolations may not rise above test/sinks.baseline.json. Every ${...} in a
//     template literal counts (builders return strings that end up in a sink later), unless the whole expression is one
//     call to an allow-listed safe builder (WRAP). When a count falls, the suite prints it; lower the baseline with
//     `node test/sinks.lint.test.js --update` (it never raises a number by itself: raising one is a reviewed edit).
//  2. Strict: a bare member path (${a.b.c}, no call) that reads stored or imported data must be wrapped in esc()/num():
//     its root is a profile/pet variable (DATA_ROOTS) or one of its property names is a stored field (STORED). A false
//     positive is allowed only with an inline marker inside the interpolation: ${/* sink-ok: reason */ x.y}.
//     Applied to the files that render stored data (STRICT); the problem generators (core.js, g-*.js) only see their
//     own tables and random numbers, so for them the ratchet alone applies.
// Run: node test/sinks.lint.test.js [--update]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), BASE = path.join(__dirname, 'sinks.baseline.json');
const FILES = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).sort().map(f => 'js/' + f);
// Safe builders: escape their input, coerce to a number, or build markup only from tables and numbers.
const WRAP = ['esc', 'num', 'T', 'fmtN', 'PT', 'Pet.svg', 'Pet.view', 'Pet.stageName', 'Pet.say', 'MP.ansText', 'ico', 'day', 'Math.round', 'Math.min', 'Math.max']; // not String(): it converts, it does not escape
const STRICT = ['js/app.js', 'js/games.js', 'js/pet.js', 'js/tutor.js', 'js/gauth.js'];
// Files whose raw count is not ratcheted. js/pet.js is a table-driven SVG renderer: most of its interpolations are
// number formatters, so the count says nothing about safety there (a deliberate raw `col` leak did not move it). Its
// gate is the fuzz and attribute allow-list in the named test, which must exist; the sink count, the sink-ok count
// and the stored-path check above still apply to the file.
const RAW_EXEMPT = { 'js/pet.js': { gate: 'test/pet.test.js', marker: 'allow-list' } };
const DATA_ROOTS = ['p', 'pp', 'pt', 'pet', 'prof', 'r', 'f', 'fl', 'flag'];
const STORED = ['name', 'why', 'gmail', 'email', 'items', 'food', 'best', 'att', 'refl', 'txt', 'pts', 'ptsAll', 'tot', 'mile', 'xp', 'joy', 'theme', 'kindRaw', 'pin', 'ppin', 'interests', 'month', 'diags', 'flags', 'log', 'cnt', 'badges', 'goal', 'sess'];

// Returns the expressions of every ${...} inside template literals (nested templates included). Understands strings,
// comments, template nesting and regex literals (by the usual "previous significant character" rule).
function interpolations(src) {
  const out = []; let i = 0; const n = src.length;
  const regexOK = prev => !prev || /[(,=:[!&|?{};+\-*%<>~^]/.test(prev);
  function skipString(q) { i++; while (i < n && src[i] !== q) { if (src[i] === '\\') i++; i++; } i++; }
  function skipRegex() { i++; let cls = false; while (i < n) { const c = src[i]; if (c === '\\') { i += 2; continue; } if (c === '[') cls = true; else if (c === ']') cls = false; else if (c === '/' && !cls) break; else if (c === '\n') break; i++; } i++; while (/[a-z]/i.test(src[i] || '')) i++; }
  // Scan code until an unmatched `}` (when inExpr) or end of input; returns the end index.
  function code(inExpr) {
    let depth = 0, prev = '';
    while (i < n) {
      const c = src[i], d = src[i + 1];
      if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
      if (c === '"' || c === "'") { skipString(c); prev = 'a'; continue; }
      if (c === '`') { template(); prev = 'a'; continue; }
      if (c === '/') { if (regexOK(prev) || /\b(return|typeof|case|in|of)\s*$/.test(src.slice(Math.max(0, i - 8), i))) { skipRegex(); prev = 'a'; continue; } }
      if (c === '{') depth++;
      if (c === '}') { if (inExpr && depth === 0) return i; depth--; }
      if (!/\s/.test(c)) prev = /[\w$)\]]/.test(c) ? 'a' : c;
      i++;
    }
    return i;
  }
  function template() {
    i++;
    while (i < n && src[i] !== '`') {
      if (src[i] === '\\') { i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') { i += 2; const s = i, e = code(true); out.push({ expr: src.slice(s, e), at: s }); i = e + 1; continue; }
      i++;
    }
    i++;
  }
  code(false);
  return out;
}
const SINK = /\.(innerHTML|outerHTML)\s*\+?=(?!=)|\binsertAdjacentHTML\s*\(|\bdocument\.write(ln)?\s*\(/g;
const PATH = /^[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*|\[[^\]]*\])+$/;
// The whole expression is one call to a WRAP function: name( ... ) with the closing paren at the very end.
function wrapped(e) {
  const m = /^([\w$.]+)\s*\(/.exec(e); if (!m || !WRAP.includes(m[1])) return false;
  let depth = 0; for (let k = m[0].length - 1; k < e.length; k++) { if (e[k] === '(') depth++; else if (e[k] === ')' && --depth === 0) return k === e.length - 1; }
  return false;
}
const lineOf = (src, at) => src.slice(0, at).split('\n').length;

let bad = 0; const fail = m => { bad++; console.log('FAIL', m); };
const now = {};
for (const f of FILES) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8'), ins = interpolations(src);
  let raw = 0, allowed = 0;
  for (const { expr, at } of ins) {
    const e = expr.trim();
    if (/^\/\*\s*sink-ok:[^*]+\*\//.test(e)) { allowed++; continue; }
    if (wrapped(e)) continue;
    raw++;
    if (STRICT.includes(f) && PATH.test(e)) { const segs = e.split(/\??\.|\[/).map(s => s.replace(/\]$/, '')); if (DATA_ROOTS.includes(segs[0]) || segs.slice(1).some(s => STORED.includes(s))) fail(`${f}:${lineOf(src, at)} \${${e}} reads stored data without esc()/num()`); }
  }
  now[f] = { sinks: (src.match(SINK) || []).length, raw, allowed };
}
// Parser self-check: the scanner must see the same number of "${" as a plain count outside comments in a known file.
{ const ins = interpolations('const a = `x${b}y${`n${c.d}`}`; const r = /`[$]{/g; const s = "${no}"; // `${no}`\n');
  if (ins.map(x => x.expr).join('|') !== 'b|c.d|`n${c.d}`') fail('scanner self-check: ' + ins.map(x => x.expr).join('|')); }

const base = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : {};
if (process.argv.includes('--update')) {
  const next = {}; for (const f of FILES) { const b = base[f]; next[f] = b ? { sinks: Math.min(b.sinks, now[f].sinks), raw: Math.min(b.raw, now[f].raw), allowed: Math.min(b.allowed, now[f].allowed) } : now[f]; }
  fs.writeFileSync(BASE, JSON.stringify(next, null, 2) + '\n'); console.log('baseline written (new files added as-is; existing numbers only lowered)');
}
for (const f of FILES) {
  const b = base[f]; if (!b) { fail(`${f}: not in test/sinks.baseline.json (add it with --update and review the numbers)`); continue; }
  const ex = RAW_EXEMPT[f];
  if (ex) { const g = path.join(ROOT, ex.gate); if (!fs.existsSync(g) || !fs.readFileSync(g, 'utf8').includes(ex.marker)) fail(`${f}: exempt from the raw ratchet but its gate ${ex.gate} is missing`); }
  for (const k of ex ? ['sinks', 'allowed'] : ['sinks', 'raw', 'allowed']) { if (now[f][k] > b[k]) fail(`${f}: ${k} rose ${b[k]} -> ${now[f][k]} (escape the new interpolation, or justify it in review)`); else if (now[f][k] < b[k]) console.log(`note: ${f} ${k} fell ${b[k]} -> ${now[f][k]}; lower the baseline with --update`); }
}
const tot = k => FILES.reduce((s, f) => s + now[f][k], 0);
console.log(`sinks lint: ${FILES.length} files, ${tot('sinks')} sinks, ${tot('raw')} unwrapped interpolations, ${tot('allowed')} sink-ok markers, ${bad} failed`);
process.exit(bad ? 1 : 0);
