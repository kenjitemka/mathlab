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
const WRAP = ['esc', 'num', 'T', 'fmtN', 'PT', 'Pet.svg', 'Pet.view', 'Pet.stageName', 'Pet.say', 'MP.ansText', 'ico', 'day', 'Math.round', 'Math.min', 'Math.max', // not String(): it converts, it does not escape
  // core.js picture builders (redesign phase 4 lessons): every attribute goes through rel() (num() or esc()), text through rtext().
  'MP.F.blocks', 'MP.F.tor', 'MP.F.grid100', 'MP.F.line01'];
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

// 3. Concatenation (strict, NO baseline): HTML built with `+` is invisible to the template scan above. A chain of `+`
//    operands is checked when a neighbouring string literal looks like markup ([<>] or an attribute context `x="`), or
//    when it is assigned to innerHTML/outerHTML or passed to insertAdjacentHTML/dialog(). Every non-literal operand must
//    then be a WRAP call, a numeric literal, a parenthesised ternary/|| whose branches pass the same test, arithmetic
//    (`* / % -` yield numbers), or carry a /* sink-ok: reason */ marker in front of it. Ignored on purpose: chains with
//    no markup literal outside a sink (keys, class names, text), `+=` targets (only the right side is read), a bare
//    `h += x` / `el.innerHTML = x` with no `+` chain (the ratchet and review cover those), unary `+x`, and `a - b`.
const CONCAT_SINKFN = ['insertAdjacentHTML', 'dialog'];
const KW = ['return', 'typeof', 'case', 'in', 'of', 'void', 'delete', 'throw', 'else', 'do'];
const DELIM = new Set([',', ';', '=', '==', '===', '!=', '!==', '<', '>', '<=', '>=', '&&', '||', '??', '?', ':', '=>', '+=', '-=', '*=', '/=', '%=', '||=', '&&=', '??=']);
const PUNCTS = ['>>>=', '...', '===', '!==', '<<=', '>>=', '>>>', '&&=', '||=', '??=', '**=', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '<<', '>>', '**'];
// Token tree: {t:'s'|'n'|'i'|'p'|'ok'|'g', at, end, v}; a template is 't:'s'' with .tpl=true; groups hold .items.
function tokenTree(src) {
  let i = 0; const n = src.length;
  function parse(closer) {
    const items = [];
    while (i < n) {
      const c = src[i], d = src[i + 1], at = i;
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2), end = e < 0 ? n : e + 2; if (/^\/\*\s*sink-ok:/.test(src.slice(i, end))) items.push({ t: 'ok', at, end }); i = end; continue; }
      if (closer && c === closer) { i++; return items; }
      if (c === '"' || c === "'") { i++; while (i < n && src[i] !== c) { if (src[i] === '\\') i++; i++; } i++; items.push({ t: 's', at, end: i, v: src.slice(at + 1, i - 1) }); continue; }
      if (c === '`') {
        i++; let raw = ''; const exprs = [];
        while (i < n && src[i] !== '`') {
          if (src[i] === '\\') { raw += src.slice(i, i + 2); i += 2; continue; }
          if (src[i] === '$' && src[i + 1] === '{') { i += 2; exprs.push(parse('}')); raw += '${}'; continue; }
          raw += src[i++];
        }
        i++; items.push({ t: 's', tpl: true, at, end: i, v: raw, exprs }); continue;
      }
      if (c === '(' || c === '[' || c === '{') { i++; const g = { t: 'g', o: c, at, items: parse(c === '(' ? ')' : c === '[' ? ']' : '}') }; g.end = i; items.push(g); continue; }
      if (c === '/') { const last = items[items.length - 1]; if (!last || last.t === 'p' || (last.t === 'i' && KW.includes(last.v))) { i++; let cls = false; while (i < n) { const x = src[i]; if (x === '\\') { i += 2; continue; } if (x === '[') cls = true; else if (x === ']') cls = false; else if (x === '/' && !cls) break; else if (x === '\n') break; i++; } i++; while (/[a-z]/i.test(src[i] || '')) i++; items.push({ t: 'n', at, end: i, v: '/re/' }); continue; } }
      if (/\d/.test(c)) { while (i < n && /[\w.]/.test(src[i])) i++; items.push({ t: 'n', at, end: i, v: src.slice(at, i) }); continue; }
      if (/[A-Za-z_$]/.test(c)) { while (i < n && /[\w$]/.test(src[i])) i++; items.push({ t: 'i', at, end: i, v: src.slice(at, i) }); continue; }
      const p = PUNCTS.find(x => src.startsWith(x, i)) || c; i += p.length; items.push({ t: 'p', at, end: i, v: p });
    }
    return items;
  }
  return parse(null);
}
const isPunct = (x, v) => x.t === 'p' && (Array.isArray(v) ? v.includes(x.v) : x.v === v);
const markup = x => x.t === 's' && (/[<>]/.test(x.v) || /[\w-]=\\?["']?\s*$/.test(x.v));
function splitOn(items, pred) { const out = [[]]; for (const x of items) { if (pred(x)) out.push([]); else out[out.length - 1].push(x); } return out; }
// Definitions seen anywhere in the file, used to follow an operand back to its source: variables (every right-hand side of
// `name = …` / `name += …`), local functions (arrow or declaration bodies) and parameter names (never followed).
function collectDefs(tree) {
  const vars = new Map(), funcs = new Map(), params = new Set(), notFunc = new Set(), add = (m, k, v) => m.set(k, (m.get(k) || []).concat([v]));
  (function scan(items) {
    items.forEach((x, k) => {
      const nx = items[k + 1];
      if (x.t === 'g' && nx && isPunct(nx, '=>')) x.items.forEach(y => { if (y.t === 'i') params.add(y.v); });
      if (x.t === 'i' && nx && isPunct(nx, '=>')) params.add(x.v);
      if (x.t === 'i' && x.v === 'function') { const nm = nx && nx.t === 'i' ? 1 : 0, pg = items[k + 1 + nm], bg = items[k + 2 + nm]; if (pg && pg.t === 'g' && pg.o === '(') pg.items.forEach(y => { if (y.t === 'i') params.add(y.v); }); if (nm && bg && bg.t === 'g' && bg.o === '{') add(funcs, nx.v, { block: bg.items }); }
      if (isPunct(x, ['=', '+=']) && k > 0 && items[k - 1].t === 'i' && !(items[k - 2] && isPunct(items[k - 2], '.'))) {
        let e = k + 1; while (e < items.length && !isPunct(items[e], [',', ';'])) e++;
        const rhs = items.slice(k + 1, e), ai = rhs.findIndex(y => isPunct(y, '=>'));
        if (ai >= 0 && x.v === '=') add(funcs, items[k - 1].v, { arrow: rhs.slice(ai + 1) }); else { add(vars, items[k - 1].v, rhs); notFunc.add(items[k - 1].v); }
      }
      if (x.t === 'g') scan(x.items);
      if (x.exprs) x.exprs.forEach(scan);
    });
  })(tree);
  return { vars, funcs, params, notFunc };
}
// Every `return <expr>` of a function body (block bodies, nested blocks included) or the expression body itself.
function returnsOf(def) {
  if (def.block) { const out = []; (function rec(items) { items.forEach((x, k) => { if (x.t === 'i' && x.v === 'return') { let e = k + 1; while (e < items.length && !isPunct(items[e], ';')) e++; out.push(items.slice(k + 1, e)); } if (x.t === 'g' && x.o === '{' && !(items[k - 1] && isPunct(items[k - 1], '=>'))) rec(x.items); }); })(def.block); return out; }
  const b = def.arrow; return b.length === 1 && b[0].t === 'g' && b[0].o === '{' ? returnsOf({ block: b[0].items }) : [b];
}
// Returns the operands (token lists) that are not provably safe. cx = { defs, seen, oks } (oks: positions of used markers).
function unsafeOperands(items, cx) {
  const sub = list => unsafeOperands([{ t: 'g', o: '(', items: list }], cx);
  if (items[0] && items[0].t === 'ok') { cx.oks.add(items[0].at); return []; }
  if (items.length === 1 && (items[0].t === 's' || items[0].t === 'n')) return [];
  if (items.some(x => isPunct(x, ['*', '/', '%', '-']))) return [];
  const gi = items.findIndex(x => x.t === 'g' && x.o === '(');
  if (gi > 0 && gi === items.length - 1 && items.slice(0, gi).every(x => x.t === 'i' || isPunct(x, '.')) && WRAP.includes(items.slice(0, gi).map(x => x.v).join(''))) return [];
  const L = items.length, at = k => items[L + k];
  // 'literal'.repeat(n): a repeated constant.
  if (L === 4 && items[0].t === 's' && isPunct(items[1], '.') && items[2].t === 'i' && items[2].v === 'repeat' && items[3].t === 'g') return [];
  // recv.map(cb).join(…) and [a, b].join(…): safe when the callback results / the elements are.
  if (L >= 4 && at(-1).t === 'g' && at(-2).t === 'i' && at(-2).v === 'join' && isPunct(at(-3), '.')) {
    const recv = items.slice(0, L - 3), R = recv.length;
    if (R >= 4 && recv[R - 1].t === 'g' && recv[R - 2].t === 'i' && recv[R - 2].v === 'map' && isPunct(recv[R - 3], '.')) {
      const cb = recv[R - 1].items, ai = cb.findIndex(y => isPunct(y, '=>'));
      if (ai < 0) return [items];
      return returnsOf({ arrow: cb.slice(ai + 1) }).flatMap(r => sub(r));
    }
    if (R === 1 && (recv[0].t === 'i' || (recv[0].t === 'g' && recv[0].o === '['))) return unsafeOperands(recv, cx);
    return [items];
  }
  if (items.length === 1 && items[0].t === 'g' && items[0].o === '[') return splitOn(items[0].items, x => isPunct(x, ',')).filter(e => e.length).flatMap(e => sub(e));
  // A variable whose every assignment passes; a call to a local function whose every return passes.
  const d = cx.defs;
  if (items.length === 1 && items[0].t === 'i' && d.vars.has(items[0].v) && !d.params.has(items[0].v) && !d.funcs.has(items[0].v)) {
    const key = 'v:' + items[0].v; if (cx.seen.has(key)) return [];
    cx.seen.add(key); const bad = d.vars.get(items[0].v).flatMap(r => sub(r)); cx.seen.delete(key);
    return bad.length ? [items] : [];
  }
  if (items.length === 2 && items[0].t === 'i' && items[1].t === 'g' && items[1].o === '(' && d.funcs.has(items[0].v) && !d.notFunc.has(items[0].v)) {
    const key = 'f:' + items[0].v; if (cx.seen.has(key)) return [];
    cx.seen.add(key); const bad = d.funcs.get(items[0].v).flatMap(def => returnsOf(def).flatMap(r => sub(r))); cx.seen.delete(key);
    return bad.length ? [items] : [];
  }
  if (items.length === 1 && items[0].t === 'g' && items[0].o === '(') {
    // Ternary: a part followed by `?` is a condition (not output); a comparison-only group is a boolean.
    const inner = items[0].items, bad = [], parts = [[]], seps = [];
    for (const x of inner) { if (isPunct(x, ['?', ':'])) { seps.push(x.v); parts.push([]); } else parts[parts.length - 1].push(x); }
    if (!seps.length && inner.some(x => isPunct(x, ['===', '==', '!==', '!=', '<', '>', '<=', '>='])) && !inner.some(x => isPunct(x, ['||', '??']))) return [];
    parts.forEach((part, k) => {
      if (seps[k] === '?') return;
      if (part.some(x => isPunct(x, '&&'))) { const seg = splitOn(part, x => isPunct(x, '&&')); part = seg[seg.length - 1]; }
      for (const piece of splitOn(part, x => isPunct(x, ['||', '??']))) for (const op of splitOn(piece, x => isPunct(x, '+'))) if (op.length) bad.push(...unsafeOperands(op, cx));
    });
    return bad;
  }
  return [items];
}
// Unsafe concatenation operands in one source text: { bad: [{at, text}], oks: number of /* sink-ok */ markers relied on }.
function concatFindings(src) {
  const out = [], tree = tokenTree(src), cx = { defs: collectDefs(tree), seen: new Set(), oks: new Set() };
  (function walk(items, inSinkCall) {
    let seg = [], sink = false;
    const flush = () => {
      const ops = splitOn(seg[0] && isPunct(seg[0], '+') ? seg.slice(1) : seg, x => isPunct(x, '+'));
      if (ops.length > 1 && (sink || inSinkCall || ops.some(o => o.length === 1 && markup(o[0])))) for (const o of ops) if (o.length) for (const b of unsafeOperands(o, cx)) out.push({ at: b[0].at, text: src.slice(b[0].at, b[b.length - 1].end) });
      seg = [];
    };
    items.forEach((x, k) => {
      if (x.t === 'p' && (DELIM.has(x.v) || x.v === ';') || (x.t === 'i' && KW.includes(x.v))) {
        flush(); const prev = items[k - 1];
        if (isPunct(x, [',', ';'])) sink = false; else if (isPunct(x, ['=', '+='])) sink = !!prev && prev.t === 'i' && ['innerHTML', 'outerHTML'].includes(prev.v);
        return;
      }
      seg.push(x);
      if (x.exprs) x.exprs.forEach(e => walk(e, false));
      if (x.t === 'g') { const prev = items[k - 1]; walk(x.items, x.o === '(' && !!prev && prev.t === 'i' && CONCAT_SINKFN.includes(prev.v)); }
    });
    flush();
  })(tree, false);
  const seen = new Set();
  return { bad: out.filter(c => !seen.has(c.at) && seen.add(c.at)), oks: cx.oks.size };
}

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

// Concatenation check: strict, no baseline, every linted file. Files with a gate in RAW_EXEMPT (js/pet.js) are skipped
// while that gate test exists and still contains its marker. A /* sink-ok */ marker in a chain is counted per file and
// may not exceed CONCAT_OK (raise a cap only as a reviewed edit; prefer esc()/num() or letting the lint follow a builder).
const CONCAT_OK = { 'js/app.js': 1, 'js/core.js': 1 };
const gateOK = f => { const ex = RAW_EXEMPT[f]; if (!ex) return false; const g = path.join(ROOT, ex.gate); return fs.existsSync(g) && fs.readFileSync(g, 'utf8').includes(ex.marker); };
const capState = (f, n) => { const cap = CONCAT_OK[f] || 0; return n > cap ? 'over' : n < cap ? 'under' : null; };
const concatOks = {};
for (const f of FILES) {
  concatOks[f] = 0; if (gateOK(f)) continue;
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8'), r = concatFindings(src); concatOks[f] = r.oks;
  for (const c of r.bad) fail(`${f}:${lineOf(src, c.at)} HTML concatenation operand \`${c.text.slice(0, 60)}\` is not wrapped (esc()/num(), a literal, or /* sink-ok: reason */)`);
  const st = capState(f, r.oks);
  if (st === 'over') fail(`${f}: ${r.oks} concatenation sink-ok markers, cap is ${CONCAT_OK[f] || 0}: wrap the value with esc()/num(), or justify raising CONCAT_OK in review`);
  else if (st === 'under') console.log(`note: ${f} concatenation sink-ok markers fell to ${r.oks}; lower CONCAT_OK to match`);
}
// Self-test of the concatenation check (planted cases).
{
  const t = (name, code, expectBad) => { const r = concatFindings(code).bad.length > 0; if (r !== expectBad) fail(`concat self-check "${name}": expected ${expectBad ? 'a finding' : 'no finding'}`); };
  t('raw name in markup', "const h = '<b>' + p.name + '</b>';", true);
  t('raw name in attribute', "const h = '<i title=\"' + p.name + '\">';", true);
  t('raw name, markup further left', "x += '<p>' + a + b;", true);
  t('raw name via += chain', "h += '<li>' + p.name;", true);
  t('raw name into innerHTML', "el.innerHTML = p.name + ' ';", true);
  t('raw name in dialog()', "dialog(p.name + ' ' + q);", true);
  t('raw inside template expression', "const h = `<a>${'<b>' + p.name}</a>`;", true);
  t('raw in ternary branch', "const h = '<b>' + (c ? p.name : '') + '</b>';", true);
  t('raw behind || fallback', "const h = '<b>' + (p.name || 'x') + '</b>';", true);
  t('esc() passes', "const h = '<b>' + esc(p.name) + '</b>';", false);
  t('num() passes', "const h = '<b>' + num(p.xp) + '</b>';", false);
  t('Pet.svg() passes', "const h = '<b>' + Pet.svg(p.pet, {}) + '</b>';", false);
  t('wrapped ternary passes', "const h = '<b>' + (c ? esc(p.name) : 'x') + '</b>';", false);
  t('numeric literal, arithmetic, template pass', "const h = '<b>' + 5 + (i * 2) + `${num(k)}` + '</b>';", false);
  t('sink-ok marker passes', "const h = '<b>' + /* sink-ok: built above */ body + '</b>';", false);
  t('key from constants is ignored', "const k = 'prog:' + grade + ':' + p.name;", false);
  t('class name is ignored', "el.className = 'card ' + kind;", false);
  t('text label is ignored', "const s = name + ' (' + n + ')';", false);
  t('&& guard in a wrapped branch', "const h = '<b>' + (a && esc(b)) + '</b>';", false);
  t('regex and comment are not code', "const r = /<a>/ + 1; // '<b>' + x\n", false);
  t('followed const built from esc() passes', "function f(p) { const n = esc(p.name); return '<b>' + n + '</b>'; }", false);
  t('followed const built from raw p.name fails', "function f(p) { const n = p.name; return '<b>' + n + '</b>'; }", true);
  t('followed accumulator with a raw right side fails', "function f(p) { let h = ''; h += p.name; return '<b>' + h + '</b>'; }", true);
  t('followed accumulator with wrapped right sides passes', "function f(p) { let h = ''; h += esc(p.name); h += '<i>' + num(p.xp) + '</i>'; return '<b>' + h + '</b>'; }", false);
  t('parameter is never followed', "const n = esc(a); function f(n) { return '<b>' + n + '</b>'; }", true);
  t('followed local builder with raw return fails', "const row = p => '<li>' + p.name + '</li>'; const h = '<ul>' + row(p) + '</ul>';", true);
  t('followed local builder with wrapped parts passes', "const row = p => '<li>' + esc(p.name) + '</li>'; const h = '<ul>' + row(p) + '</ul>';", false);
  t('map/join with raw x.name fails', "const h = '<ul>' + xs.map(x => '<li>' + x.name + '</li>').join('') + '</ul>';", true);
  t('map/join with esc(x.name) passes', "const h = '<ul>' + xs.map(x => '<li>' + esc(x.name) + '</li>').join('') + '</ul>';", false);
  t('map/join with a raw block return fails', "const h = '<ul>' + xs.map(x => { return x.name; }).join('') + '</ul>';", true);
  t('array literal join with raw element fails', "const h = '<ul>' + [a, esc(b)].join('') + '</ul>';", true);
  t('repeat of a literal passes', "const h = '<p>' + '<i></i>'.repeat(n) + '</p>';", false);
  { const r = concatFindings("const h = '<b>' + /* sink-ok: x */ p.name + '</b>';"); if (r.oks !== 1 || r.bad.length) fail('concat self-check "marker is counted": oks=' + r.oks); }
  if (capState('js/none.js', 1) !== 'over') fail('concat self-check "a marker beyond the cap fails"');
  if (capState('js/none.js', 0) !== null) fail('concat self-check "cap met exactly is silent"');
}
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
console.log(`sinks lint: ${FILES.length} files, ${tot('sinks')} sinks, ${tot('raw')} unwrapped interpolations, ${tot('allowed')} sink-ok markers, ${FILES.reduce((n, f) => n + concatOks[f], 0)} concat sink-ok markers (${FILES.filter(f => concatOks[f]).map(f => f + ' ' + concatOks[f]).join(', ') || 'none'}), ${bad} failed`);
process.exit(bad ? 1 : 0);
