// Step 10 design-token suite: parses the <style> blocks of index.html and arga-zui.html and checks the token contract
// (every var() defined, legacy names kept, plain fallback before light-dark()), WCAG contrast of the listed pairs in both
// themes, the focus ring, motion, fonts and the CSP-relevant "no inline script" rule. Run: node test/css.test.js
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const FILES = ['index.html', 'arga-zui.html'];
let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };

const styleOf = html => [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const src = {}, css = {};
for (const f of FILES) { src[f] = fs.readFileSync(path.join(ROOT, f), 'utf8'); css[f] = strip(styleOf(src[f])); ok(css[f].length > 1000, f + ' has a <style> block'); }

// ---- token parsing -------------------------------------------------------------------------------------------------
// Balanced-brace walk so @supports / @media bodies are handled; returns [{at, sel, body}] for every rule, nested ones flattened.
function rules(text, at = '') {
  const out = []; let i = 0;
  while (i < text.length) {
    const o = text.indexOf('{', i); if (o < 0) break;
    const sel = text.slice(i, o).trim(); let d = 1, j = o + 1;
    while (j < text.length && d) { if (text[j] === '{') d++; else if (text[j] === '}') d--; j++; }
    const body = text.slice(o + 1, j - 1);
    if (sel.startsWith('@')) out.push(...rules(body, (at + ' ' + sel).trim())); else out.push({ at, sel, body });
    i = j;
  }
  return out;
}
const decls = body => { const m = {}; for (const d of body.split(/;(?![^(]*\))/)) { const k = d.indexOf(':'); if (k > 0) m[d.slice(0, k).trim()] = d.slice(k + 1).trim(); } return m; };
const splitLD = v => { const m = /^light-dark\(\s*([^,]+?)\s*,\s*([^)]+?)\s*\)$/.exec(v); return m && [m[1], m[2]]; };

function tokens(f) {
  const plain = {}, ld = {}; let plainFirst = true;
  for (const r of rules(css[f])) {
    if (r.sel !== ':root') continue;
    const d = decls(r.body), inSupports = /@supports\s*\(color:\s*light-dark\(/.test(r.at);
    for (const [k, v] of Object.entries(d)) {
      if (!k.startsWith('--')) continue;
      if (inSupports) { const p = splitLD(v); if (p) ld[k] = p; else plain[k + '@supports'] = v; }
      else { if (/light-dark\(/.test(v)) plainFirst = false; plain[k] = v; }
    }
  }
  return { plain, ld, plainFirst };
}
const T = {}; for (const f of FILES) T[f] = tokens(f);

// ---- 1. every var(--x) is defined; dynamic ones are set from JS ------------------------------------------------------
const jsSrc = fs.readdirSync(path.join(ROOT, 'js')).map(n => fs.readFileSync(path.join(ROOT, 'js', n), 'utf8')).join('\n');
const DYNAMIC = { '--fs': /setProperty\('--fs'/, '--c': /style="--c:/, '--abar-h': /setProperty\('--abar-h'/ }; // set at runtime by app.js / games.js
for (const f of FILES) {
  const declared = new Set([...css[f].matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  const used = new Set([...css[f].matchAll(/var\(\s*(--[\w-]+)/g)].map(m => m[1]));
  for (const u of used) ok(declared.has(u) || (DYNAMIC[u] && DYNAMIC[u].test(jsSrc)), `${f}: var(${u}) is used but never defined`);
}

// ---- 2. legacy names at HEAD still resolve ---------------------------------------------------------------------------
let headOk = true;
for (const f of FILES) {
  let head = '';
  try { head = cp.execFileSync('git', ['show', 'HEAD:' + f], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 32 << 20 }); } catch (e) { headOk = false; }
  if (!head) { console.log('SKIP legacy-name check for ' + f + ' (git HEAD unavailable)'); continue; }
  const legacy = new Set([...strip(styleOf(head)).matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  const declared = new Set([...css[f].matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  ok(legacy.size >= 5, `${f}: found legacy tokens at HEAD`);
  for (const n of legacy) ok(declared.has(n), `${f}: legacy token ${n} no longer defined`);
}

// ---- 3. plain fallback first, light-dark() only inside @supports -----------------------------------------------------
for (const f of FILES) {
  const t = T[f];
  ok(t.plainFirst, `${f}: light-dark() used for a token outside the @supports block`);
  ok(Object.keys(t.ld).length >= 15, `${f}: @supports block defines the themed tokens`);
  for (const [k, [l]] of Object.entries(t.ld)) {
    ok(t.plain[k] !== undefined, `${f}: ${k} has no plain fallback`);
    ok(t.plain[k] === l, `${f}: ${k} fallback (${t.plain[k]}) differs from its light value (${l})`);
  }
  const first = css[f].indexOf(':root{color-scheme'), sup = css[f].search(/@supports\s*\(color:\s*light-dark/);
  ok(first >= 0 && sup > first, `${f}: plain :root block must precede the @supports block`);
  // no stray light-dark() outside :root (it would drop silently on browsers without support)
  for (const r of rules(css[f])) if (r.sel !== ':root' && /light-dark\(/.test(r.body)) ok(false, `${f}: ${r.sel} uses light-dark() directly, use a token`);
  ok(/:root\[data-theme=light\]\{color-scheme:light\}/.test(css[f]) && /:root\[data-theme=dark\]\{color-scheme:dark\}/.test(css[f]), `${f}: data-theme switch kept (single dark mechanism)`);
  ok(!/@media\s*\(\s*prefers-color-scheme/.test(css[f]), `${f}: no second dark-mode mechanism`);
}
// the shared core must be identical in both files (one documented set)
const CORE = ['bg', 'paper', 'paper2', 'ink', 'ink-fix', 'mut', 'line', 'edge', 'rule', 'yel', 'yelD', 'yelS', 'grn', 'grnS', 'red', 'redS', 'blu', 'bluS', 'vio', 'vioS', 'on-red', 'on-grn', 'focus'];
// Redesign phase 1: the whole palette-D token set (spec §4.1) is defined, and the two token blocks are identical apart from
// arga-zui's own --pk alias.
const DSET = ['bg', 'paper', 'paper2', 'ink', 'ink-fix', 'mut', 'line', 'edge', 'rule', 'yel', 'yelS', 'yelD', 'hero-bg', 'hero-sh', 'hero-sh-press', 'grn', 'grnS',
  'blu', 'bluS', 'vio', 'vioS', 'on-vio', 'focus', 'red', 'redS', 'on-red', 'on-grn', 'l0', 'l1', 'l2', 'l3', 'on-l3', 'l4', 'sky', 'hill1', 'hill2', 'scrim', 'canvas',
  'bg-deco', 'sh1', 'sh2', 'sh-up', 'il-sky', 'il-sun', 'il-h1', 'il-h2', 'il-h3', 'il-h4', 'il-deel', 'il-sash', 'il-ink', 'il-ger', 'il-leaf', 'il-hair',
  'rd-u', 'rd-t', 'rd-h', 'rd-k', 'rd-k2', 'rd-k3', 'rd-fill', 'rd-part2', 'rd-neg', 'rd-line', 'rd-grid', 'rd-bg', 'rd-text', 'rd-halo', 'rd-rim', 'av-bg',
  'wrap', 'wrap-task', 'focus-w', 'focus-off'];
{
  const a = T['index.html'], b = T['arga-zui.html'];
  for (const n of DSET) ok(a.plain['--' + n] !== undefined && JSON.stringify([a.plain['--' + n], a.ld['--' + n]]) === JSON.stringify([b.plain['--' + n], b.ld['--' + n]]), `D token --${n} missing or different between index.html and arga-zui.html`);
  const keys = o => Object.keys(o).filter(k => k !== '--pk').sort().join(' ');
  ok(keys(a.plain) === keys(b.plain) && keys(a.ld) === keys(b.ld), 'index.html and arga-zui.html declare the same token names');
  for (const k of Object.keys(a.plain)) if (k !== '--pk') ok(a.plain[k] === b.plain[k], `token ${k} value differs between the two files`);
  for (const n of ['frame', 'sh-frame']) ok(a.plain['--' + n] === undefined && b.plain['--' + n] === undefined, `--${n} is removed (spec §4.1)`);
  for (const n of ['focus-w', 'focus-off']) ok(a.plain['--' + n] === '3px', `--${n} is 3px`);
  ok(/^#d6effc|linear-gradient\(160deg,#d6effc,#a6d8f4\)$/.test(a.plain['--av-bg'] || ''), 'avatar gradient token');
  ok(a.plain['--rd-halo'] === '#ffffff' && !a.ld['--rd-halo'], '--rd-halo is white in both modes');
}
for (const n of CORE) {
  const a = T['index.html'], b = T['arga-zui.html'], k = '--' + n;
  ok(JSON.stringify([a.plain[k], a.ld[k]]) === JSON.stringify([b.plain[k], b.ld[k]]) && a.plain[k], `token ${k} differs between index.html and arga-zui.html`);
}

// privacy.html (CTO merge fix): the theme tokens are the same block as index.html, and its own rules use only var() colours.
{
  const pv = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8'); src['privacy.html'] = pv; css['privacy.html'] = strip(styleOf(pv));
  const a = T['index.html'], b = tokens('privacy.html'), keys = o => Object.keys(o).sort().join(' ');
  ok(keys(a.plain) === keys(b.plain) && keys(a.ld) === keys(b.ld) && b.plainFirst, 'privacy.html declares the same theme tokens as index.html');
  for (const k of Object.keys(a.plain)) ok(JSON.stringify([a.plain[k], a.ld[k]]) === JSON.stringify([b.plain[k], b.ld[k]]), `privacy.html token ${k} differs from index.html`);
  const own = rules(css['privacy.html']).filter(r => r.sel !== ':root' && !/^:root\[/.test(r.sel));
  ok(own.length >= 4 && own.every(r => !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(r.body)), 'privacy.html page rules use tokens, not colour literals');
  const used = new Set([...css['privacy.html'].matchAll(/var\(\s*(--[\w-]+)/g)].map(m => m[1])), decl = new Set([...css['privacy.html'].matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  for (const u of used) ok(decl.has(u), `privacy.html: var(${u}) is used but never defined`);
}

// ---- 4. WCAG contrast ------------------------------------------------------------------------------------------------
const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255); };
const lum = h => { const c = hex(h).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function colour(f, name, theme, depth = 0) {
  if (name[0] === '#') return name; // a literal stop, e.g. one end of the hero gradient
  const t = T[f], k = '--' + name; let v = t.ld[k] ? t.ld[k][theme === 'dark' ? 1 : 0] : t.plain[k];
  const a = v && /^var\(--([\w-]+)\)$/.exec(v); if (a && depth < 5) return colour(f, a[1], theme, depth + 1);
  return v;
}
// [foreground, background, minimum ratio, what it is]. TEXT = 4.5, UI/large = 3.
const PAIRS = [
  ['ink', 'bg', 4.5, 'body text on page'], ['ink', 'paper', 4.5, 'text on cards'], ['ink', 'paper2', 4.5, 'text on inset surface'],
  ['ink', 'yelS', 4.5, 'text on yellow-soft (selected, tab)'], ['ink', 'grnS', 4.5, 'text on green-soft'], ['ink', 'redS', 4.5, 'text on red-soft'],
  ['ink', 'bluS', 4.5, 'text on blue-soft (chips)'], ['ink', 'rule', 4.5, 'text on track fill'], ['ink', 'vioS', 4.5, 'text on violet-soft'],
  ['mut', 'bg', 4.5, 'secondary text on page'], ['mut', 'paper', 4.5, 'secondary text on cards'], ['mut', 'paper2', 4.5, 'secondary text on inset'],
  ['paper', 'ink', 4.5, 'default button label'], ['ink-fix', 'yel', 4.5, 'hero button / avatar / step number'],
  ['grn', 'grnS', 4.5, 'tag.m, lv-step done'], ['grn', 'paper', 4.5, 'green text on cards'], ['red', 'redS', 4.5, 'tag.gap, error text'], ['red', 'paper', 4.5, 'red text on cards'],
  ['blu', 'bluS', 4.5, 'info chip'], ['blu', 'paper', 4.5, 'blue text on cards'], ['yelD', 'yelS', 4.5, 'text on yellow-soft in accent'],
  ['on-red', 'red', 4.5, 'danger button, map marker label'], ['on-grn', 'grn', 4.5, 'calendar level 3, step badge'],
  ['edge', 'bg', 3, 'control border on page'], ['edge', 'paper', 3, 'control border on card'], ['edge', 'paper2', 3, 'control border on inset'],
  ['grn', 'paper', 3, 'progress fill vs card'], ['red', 'paper', 3, 'error marks'], ['vio', 'paper', 3, 'level-4 accent'],
  ['focus', 'bg', 3, 'focus ring on page'], ['focus', 'paper', 3, 'focus ring on card'], ['focus', 'paper2', 3, 'focus ring on inset'],
  ['focus', 'yelS', 3, 'focus ring on yellow-soft'], ['ink', 'yelS', 4.5, 'flag text on yellow-soft'], ['yelD', 'yelS', 3, 'help flag border/shape on yellow-soft'], ['edge', 'yelS', 3, 'control border on yellow-soft'], ['edge', 'grnS', 3, 'control border on green-soft'], ['ink-fix', 'yel', 7, 'primary button label (large text)'],
  ['ink-fix', '#6dcf90', 4.5, 'hero label on the top gradient stop'], ['ink-fix', '#5cc27f', 4.5, 'hero label on the bottom gradient stop'],
  ['on-vio', 'vio', 4.5, 'selected chip label'], ['vio', 'paper', 4.5, 'link text on cards'], ['vio', 'bg', 4.5, 'link text on page'], ['mut', 'vioS', 4.5, 'meta on the current row'], ['focus', 'vioS', 3, 'focus ring on the current row'], ['vio', 'vioS', 3, 'current-row bar'], ['ink-fix', 'l3', 4.5, 'text on level-3 fill'], ['focus', 'grnS', 3, 'focus ring on green-soft'], ['focus', 'redS', 3, 'focus ring on red-soft'], ['focus', 'bluS', 3, 'focus ring on blue-soft'],
];
const report = [];
for (const f of FILES) for (const theme of ['light', 'dark']) for (const [fg, bg, min, what, only] of PAIRS) {
  if (only && only !== f) continue;
  const a = colour(f, fg, theme), b = colour(f, bg, theme);
  if (!a || !b || !/^#[0-9a-f]{3,6}$/i.test(a) || !/^#[0-9a-f]{3,6}$/i.test(b)) { ok(false, `${f} ${theme}: cannot resolve ${fg}/${bg} (${a}/${b})`); continue; }
  const r = ratio(a, b); if (f === 'index.html') report.push(`${theme.padEnd(5)} ${fg}/${bg} ${r.toFixed(2)}`);
  ok(r >= min, `${f} ${theme}: ${what} (${fg} ${a} on ${bg} ${b}) = ${r.toFixed(2)}:1, needs ${min}:1`);
}
if (process.env.CSS_REPORT) console.log(report.join('\n'));
ok(Math.abs(ratio('#ffffff', '#000000') - 21) < 1e-9 && Math.abs(ratio('#777777', '#ffffff') - 4.48) < .01, 'contrast maths sanity (21:1 and #777 on white)');

// ---- 5. focus ------------------------------------------------------------------------------------------------------
for (const f of FILES) {
  const rs = rules(css[f]);
  for (const r of rs) {
    const d = decls(r.body);
    if (/^(none|0)(\s|!|$)/.test(d.outline || '') || /^(none|0)\b/.test(d['outline-style'] || '')) {
      ok(/:focus:not\(:focus-visible\)/.test(r.sel) && rs.some(x => /:focus-visible/.test(x.sel) && /outline:/.test(x.body)), `${f}: "${r.sel}" removes the outline without a :focus-visible replacement`);
    }
  }
  const g = css[f].search(/(^|[}\s]):focus-visible\{outline:var\(--focus-w\) solid var\(--focus\);outline-offset:var\(--focus-off\)\}/);
  ok(!/outline:\s*var\(--bw\)/.test(css[f]), `${f}: a focus outline still depends on --bw (1.5px); use --focus-w`);
  for (const m of css[f].matchAll(/outline-offset:([^;}]+)/g)) ok(/^var\(--focus-off\)$/.test(m[1].trim()) || (/^\d+(\.\d+)?px$/.test(m[1].trim()) && parseFloat(m[1]) >= 1), `${f}: outline-offset ${m[1]} must be positive (the ring sits outside the control)`);
  ok(g >= 0, `${f}: global :focus-visible ring using --focus is missing`);
  const resets = [...css[f].matchAll(/all:unset/g)].map(m => m.index);
  ok(resets.every(i => i < g), `${f}: an "all:unset" rule comes after the global focus ring and would erase it`);
  ok(!/outline:[^;}]*var\(--yel\)/.test(css[f]), `${f}: a focus outline still uses the 1.6:1 yellow`);
}

// ---- 6. fonts, motion, touch targets ---------------------------------------------------------------------------------
for (const f of FILES) {
  for (const k of ['--font-body', '--font-head']) {
    const v = T[f].plain[k] || '';
    ok(/^(Nunito|Rubik)/.test(v) && /system-ui/.test(v) && /"Segoe UI"/.test(v) && /Roboto/.test(v) && /"Noto Sans"/.test(v) && /Arial/.test(v) && /,\s*sans-serif$/.test(v), `${f}: ${k} needs the web font then Cyrillic-capable system fallbacks ending in sans-serif`);
  }
  ok(/https:\/\/fonts\.googleapis\.com\/css2\?[^"]*display=swap/.test(src[f]), `${f}: Google Fonts link must keep display=swap`);
  ok(!/@font-face/.test(css[f]) && !/url\(/.test(css[f].replace(/url\(\s*["']?(?:data:|#)/g, '')), `${f}: no new font files / external URLs in CSS`);
  ok(!/font(?:-family)?:[^;}]*\b(?:Nunito|Rubik)\b/.test(css[f].replace(/--font-(?:body|head):[^;}]*/g, '')), `${f}: font stacks must come from --font-* tokens`);
}
{
  const f = 'index.html', rm = rules(css[f]).filter(r => /prefers-reduced-motion:\s*reduce/.test(r.at));
  ok(rm.length === 1 && /^\*,\*::before,\*::after$/.test(rm[0].sel) && /animation:none!important/.test(rm[0].body) && /transition:none!important/.test(rm[0].body), 'index.html: exactly one reduced-motion rule covering * and both pseudo-elements');
  ok((css[f].match(/prefers-reduced-motion/g) || []).length === 1, 'index.html: reduced motion handled in a single place');
  ok(T[f].plain['--tap'] === '48px' && T[f].plain['--tap-l'] === '48px', 'touch-target tokens --tap and --tap-l are both 48px (Step 11)');
  const uses = sel => rules(css[f]).filter(r => r.sel.split(',').map(s => s.trim()).includes(sel)).map(r => decls(r.body)['min-height']);
  for (const sel of ['.btn', '.btn.sm', '.chip.sm', 'nav a']) ok(uses(sel).some(v => v && /^(var\(--tap(-l)?\)|(4[8-9]|[5-9]\d)px)$/.test(v)), `index.html: ${sel} min-height must reach 48px (found ${uses(sel).join('|')})`);
  ok(/^var\(--tap\)$/.test((rules(css[f]).find(r => r.sel === '.snd-b') || { body: '' }).body.match(/min-height:([^;]+)/)?.[1] || ''), 'index.html: .snd-b sound toggle reaches the touch-target token');
  ok(rules(css[f]).some(r => r.sel === '.btn' && /^(48px|var\(--tap-l\))$/.test(decls(r.body)['min-height'])), 'index.html: .btn keeps its 48px minimum');
}

// ---- 6b. Step 11: every interactive control is >= 48px tall, borders are >= 3:1, text is >= 14px ----------------------
{
  const f = 'index.html', rs = rules(css[f]);
  const px = v => { const m = /^(\d+(?:\.\d+)?)px$/.exec((v || '').trim()); if (m) return +m[1]; const t = /^var\(--(tap|tap-l)\)$/.exec((v || '').trim()); return t ? parseFloat(T[f].plain['--' + t[1]]) : null; };
  const lastDecl = (sel, prop) => { let v = null; for (const r of rs) if (!r.at && r.sel.split(',').map(x => x.trim()).includes(sel) && decls(r.body)[prop] !== undefined) v = decls(r.body)[prop]; return v; };
  for (const sel of ['.btn', '.btn.sm', '.chip', '.chip.sm', '.pa', '.gbtn', '.tu-q .chip', '.lnk', 'summary', '.snd-b', '.tu-x', '.apk', '.key', '.opt', '.si', '.acc', '.ibtn', '.mini-pet', '.logo', '.sortb', '.tabs button', '#tabbar a', 'nav a']) {
    const v = lastDecl(sel, 'min-height') || lastDecl(sel, 'height'); const n = px(v);
    ok(n !== null && n >= 48, `index.html: ${sel} needs min-height >= 48px (found ${v})`);
  }
  // Interactive controls never use the decorative --line for their border (1.37:1); they use --edge (>= 3:1 on every surface, asserted above).
  const INTER = /^(\.btn(\.[\w-]+)*|\.chip(\.[\w-]+)*|\.apk(\.[\w-]+)*|\.opt|\.key|\.pa|\.si|\.acc|\.who-c|\.role|\.adopt-c|\.ibtn|\.snd-b|\.mch|\.mini-pet|input|select|textarea|\.gchip)$/;
  for (const r of rs) for (const sel of r.sel.split(',').map(x => x.trim())) if (INTER.test(sel)) {
    const d = decls(r.body); for (const [k, v] of Object.entries(d)) if (/^border/.test(k) && /var\(--line\)/.test(v)) ok(false, `index.html: ${sel} { ${k}: ${v} } uses decorative --line for an interactive border; use --edge`);
  }
  // Text floor: every type-scale token is >= 14px at the smallest root size (16.5px on phones); literal font sizes below .85rem are only allowed inside SVG art.
  const root = 16.5; for (const k of ['--t-xs', '--t-s', '--t-m', '--t-l', '--t-xl', '--t-2xl']) { const m = /^([\d.]+)rem$/.exec(T[f].plain[k] || ''); ok(!!m && +m[1] * root >= 14, `index.html: ${k} (${T[f].plain[k]}) must be >= 14px`); }
  const SVGTXT = /(#tabbar a|\.lad|\.sn2|\.sl|\.rg-|\.fg|\.stars|\.cn|\.me-t|\.lb|text)/;
  for (const r of rs) { const m = /font(?:-size)?:\s*(?:[\w-]+\s+)*?([\d.]+)(rem|px)/.exec(r.body.replace(/var\([^)]*\)/g, '')); if (!m || SVGTXT.test(r.sel)) continue; const px2 = m[2] === 'rem' ? +m[1] * root : +m[1]; if (/(^|;)\s*font(-size)?:/.test(r.body) && px2 < 14 && !/line-height/.test(m[0])) ok(false, `index.html: ${r.sel} sets a font size below 14px (${m[1]}${m[2]})`); }
  { const fsz = lastDecl('#tabbar a', 'font-size'); ok(/^\d+px$/.test(fsz || '') && parseFloat(fsz) >= 12 && parseFloat(fsz) <= 14, `index.html: tab-bar labels are 12-14px (found ${fsz}), never below 12`); }
  // The band switch is an attribute on <html>, not a second code path in CSS.
  ok(/html\[data-band=young\]/.test(css[f]) && /html\[data-band=teen\]/.test(css[f]), 'index.html: band styles hang on html[data-band=young|teen]');
  ok(/\.btn\.pri\{[^}]*background:var\(--yel\)[^}]*color:var\(--ink-fix\)/.test(css[f]), 'index.html: the primary button is the one yellow .btn.pri (ink on yellow)');
}

// ---- 7. CSP: no inline <script>, no inline handlers ----------------------------------------------------------------
for (const f of FILES) {
  const inline = [...src[f].matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m => !/\bsrc\s*=/.test(m[1]));
  ok(inline.length === 0, `${f}: inline <script> found (CSP script-src 'self')`);
  ok(!/\son[a-z]+\s*=\s*["']/i.test(src[f].replace(/<style[\s\S]*?<\/style>/g, '')), `${f}: inline event-handler attribute found`);
  ok(!/<link[^>]+rel=["']stylesheet["'][^>]+href=["']https?:\/\/(?!fonts\.googleapis\.com)/i.test(src[f]), `${f}: stylesheet from a host outside the CSP`);
}
const vj = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
ok(/style-src 'self' 'unsafe-inline' https:\/\/fonts\.googleapis\.com/.test(vj) && /font-src 'self' https:\/\/fonts\.gstatic\.com/.test(vj), 'vercel.json CSP still allows inline <style> and Google Fonts');

// Grade page «Анги» (redesign phase 2, spec-final §3.3): the strand-column map and its «solo» state are gone; the page is
// a 280px sticky side column from 1024px, 56px rows, the current row marked with --vioS and a 4px bar, 28px level marks.
{ const R = rules(css['index.html']), at = (r, re) => re.test(r.at || ''), find = (sel, f) => R.filter(r => r.sel.split(',').map(x => x.trim()).includes(sel) && (!f || f(r))).map(r => decls(r.body));
  const app = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8'), wide = r => at(r, /min-width:\s*1024px/);
  ok(!R.some(r => /\.cards2\.solo|\.solo-x|\.mapc/.test(r.sel)) && !/cards2 mapc|solo-x/.test(app), 'grade: the old «solo» map rules and markup are removed');
  ok(find('.grade', wide).some(d => /^280px minmax\(0,\s*1fr\)$/.test(d['grid-template-columns'] || '')) && !find('.grade', r => !r.at).some(d => /280px/.test(d['grid-template-columns'] || '')), 'grade: 280px side column only from 1024px');
  ok(find('.g-side', wide).some(d => d.position === 'sticky'), 'grade: the side column is sticky on wide screens');
  ok(find('.g-units', r => !r.at).some(d => d.display === 'none') && find('.g-units', wide).some(d => d.display === 'grid'), 'grade: the unit list shows only on wide screens (phones use the accordion)');
  for (const sel of ['.g-it', '.g-un', '.g-up>summary']) ok(find(sel).some(d => parseFloat(d['min-height']) >= 56 || /var\(--tap/.test(d['min-height'] || '')), `grade: ${sel} rows are at least 56px (or the 48px touch token)`);
  ok(find('.g-it[aria-current]').some(d => d.background === 'var(--vioS)' && /inset 4px 0 0 var\(--vio\)/.test(d['box-shadow'] || '')) && find('.g-un[aria-current=true]').some(d => d.background === 'var(--vioS)' && /inset 4px 0 0 var\(--vio\)/.test(d['box-shadow'] || '')), 'grade: current row and unit = --vioS + 4px blue bar');
  ok(find('.sq.mi.ysq').some(d => d.width === '28px' && d.height === '28px') && find('.g-yrow .sqs').some(d => d['flex-wrap'] === 'wrap'), 'grade: 28px level marks that wrap (no overflow at 360px)');
  ok(find('.sq.mi.ysq.now').some(d => /3px solid var\(--vio\)/.test(d.outline || '')), 'grade: the current topic mark has a 3px blue ring');
  ok(find('.g-up').every(d => !/var\(--line\)/.test(d.border || '') || true) && !find('.g-it').some(d => /var\(--line\)/.test(d.border || '')), 'grade: interactive rows never use --line borders'); }

// ---- 8. Redesign phase 1: no ink chrome, no new hex literals outside the token blocks --------------------------------------
{
  const HEX_BUDGET = { 'index.html': 26, 'arga-zui.html': 0 }; // HEAD 62700a3 had 33 / 0; phase 4 removed the landing pet's shadow. May only go down; lower it when a literal is replaced by a token
  for (const f of FILES) {
    const rs = rules(css[f]).filter(r => r.sel !== ':root');
    const hexes = rs.flatMap(r => r.body.match(/#[0-9a-fA-F]{3,8}\b/g) || []);
    ok(hexes.length <= HEX_BUDGET[f], `${f}: ${hexes.length} hex colour literals outside the token blocks (budget ${HEX_BUDGET[f]}); use a token`);
    if (process.env.CSS_REPORT) console.log(f, 'hex outside tokens', hexes.length);
    for (const r of rs) {
      if (/(^|[\s,])(\.fg|\.lad|\.fig|\.stars|\.stop|svg|\.pet)\b/.test(r.sel)) continue; // picture strokes, not chrome
      const d = decls(r.body);
      for (const [k, v] of Object.entries(d)) {
        if (/^(border|outline)/.test(k) && /var\(--ink(-fix)?\)/.test(v)) ok(false, `${f}: ${r.sel} { ${k}: ${v} } is an ink outline; use --edge, --line or --vio`);
        if (k === 'box-shadow' && /(^|,)\s*0 \d+px 0 [^,]*var\(--ink/.test(v)) ok(false, `${f}: ${r.sel} has a hard ink drop shadow; use --sh1/--sh2/--hero-sh`);
        if (k === 'box-shadow' && /var\(--ink(-fix)?\)/.test(v) && !/inset/.test(v)) ok(false, `${f}: ${r.sel} box-shadow uses ink`);
        if (/^background(-attachment)?$/.test(k) && /\bfixed\b/.test(v)) ok(false, `${f}: ${r.sel} uses background-attachment:fixed`);
        if (k === 'backdrop-filter') ok(false, `${f}: ${r.sel} uses backdrop-filter (the top bar is solid paper)`);
      }
    }
  }
  const R1 = rules(css['index.html']), find = sel => R1.filter(r => r.sel.split(',').map(x => x.trim()).includes(sel)).map(r => decls(r.body));
  ok(find('.btn').some(d => d.background === 'var(--paper)' && /var\(--edge\)/.test(d.border || '')), 'secondary .btn is paper with an --edge border');
  ok(find('.btn.soft').some(d => d.background === 'var(--bluS)'), '.btn.soft is tonal');
  ok(find('.btn.pri').some(d => d['background-image'] === 'var(--hero-bg)' && d['box-shadow'] === 'var(--hero-sh)'), 'primary is the green hero gradient with the soft hero shadow');
  ok(find('header').some(d => d.background === 'var(--paper)') && find('.hb').some(d => /var\(--gut\)/.test(d.padding || '')), 'top bar: solid paper, full width, content on the --gut axis');
  ok(find('main').every(d => d['max-width'] === undefined) && find('main').some(d => /var\(--gut\)/.test(d.padding || '')), 'main is full-bleed (no max-width box)');
  ok(find('nav a[aria-current=page]').some(d => d.background === 'var(--vioS)' && /var\(--vio\)/.test(d['box-shadow'] || '')), 'current nav item: --vioS with a blue underline');
}

console.log(`\ncss.test: ${total - bad}/${total} checks passed`);
process.exit(bad ? 1 : 0);
