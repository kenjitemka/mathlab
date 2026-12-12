// node test/test.js [files...] — бодлогын сангийн шалгалт
require('./harness.js'); // sets --no-sparkplug before any vm compile (V8 GC crash workaround, see harness.js)
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
const files = ['core.js', 'g-primary.js', 'g-suuri.js', 'g-ahlah.js', 'engine.js'].filter(f => fs.existsSync(path.join(dir, f)));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f });
const MP = globalThis.MP;
const SHOW = process.argv.includes('--show'), ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
let total = 0, errs = 0; const low = [];
const fail = (sk, lv, i, msg, p) => { errs++; if (errs < 60) console.log(`✗ ${sk.id} L${lv} #${i}: ${msg}` + (p ? '\n   ' + MP.strip(p.q).slice(0, 160) : '')); };
// граф
for (const s of MP.skills) for (const q of s.p) { const t = MP.byId[q]; if (!t) { errs++; console.log('✗ prereq missing', s.id, q); } else if (t.gr > s.gr) { errs++; console.log('✗ prereq grade', s.id, q); } }
const seen = new Set(), stack = new Set(); function dfs(id) { if (stack.has(id)) { errs++; console.log('✗ cycle', id); return; } if (seen.has(id)) return; stack.add(id); for (const q of MP.byId[id].p) if (MP.byId[q]) dfs(q); stack.delete(id); seen.add(id); }
MP.skills.forEach(s => dfs(s.id));
const pres = new Set(); for (const s of MP.skills) if (!s.c || !s.t || !s.tip || !MP.STR[s.s]) { errs++; console.log('✗ meta', s.id); }
for (const sk of MP.skills) {
  if (ONLY && !sk.id.startsWith(ONLY)) continue;
  for (let lv = 1; lv <= 3; lv++) {
    const keys = new Set(); let tries = 0;
    for (let i = 0; tries < MP.PER * 6 && keys.size < MP.PER; i++, tries++) {
      const R = new MP.R(MP.hash(sk.id + '|' + lv + '|' + i)); let p;
      try { p = sk.g(R, lv); } catch (e) { fail(sk, lv, i, 'throw ' + e.message); break; }
      if (!p || !p.q) { fail(sk, lv, i, 'empty'); continue; }
      const key = p.q + '|' + (p.fig || '') + (p.opts ? '|' + p.opts.map(o => o.h).sort().join('~') : ''); if (keys.has(key)) continue; keys.add(key);
      const blob = JSON.stringify(p, (k, v) => (typeof v === 'function' ? undefined : v));
      if (/NaN|undefined|Infinity|\[object/.test(blob.replace(/"mis":"[^"]*"/g, ''))) { fail(sk, lv, i, 'NaN/undefined', p); continue; }
      if (!p.sol || !p.sol.length) fail(sk, lv, i, 'no solution', p);
      if (p.type === 'mc') { const ok = p.opts.filter(o => o.ok).length; if (ok !== 1 || p.opts.length < 2) fail(sk, lv, i, 'mc options ' + ok + '/' + p.opts.length, p); }
      if (p.type === 'num' && !isFinite(p.ans)) fail(sk, lv, i, 'ans', p);
      if (p.type === 'num' && !Number.isInteger(p.ans) && p.dp === undefined && String(p.ans).split('.')[1]?.length > 4) fail(sk, lv, i, 'long decimal ' + p.ans, p);
      if (p.type === 'frac' && (!Number.isInteger(p.ans[0]) || !Number.isInteger(p.ans[1]) || p.ans[1] === 0)) fail(sk, lv, i, 'frac ans ' + p.ans, p);
      const r = MP.check(p, MP.ansPlain(p)); if (!r.ok) fail(sk, lv, i, 'canonical rejected ' + JSON.stringify(MP.ansPlain(p)) + ' ' + JSON.stringify(r), p);
      for (const e of (p.errs || [])) { if (p.type === 'num' && Math.abs(e[0] - p.ans) < 1e-9 && e[1]) fail(sk, lv, i, 'err equals answer', p); if (e[2] && !MP.byId[e[2]]) fail(sk, lv, i, 'err prereq missing ' + e[2]); if (e[3] && !MP.K[e[3]]) fail(sk, lv, i, 'bad k ' + e[3]); }
      if (p.type === 'mc') for (const o of p.opts) { if (o.pre && !MP.byId[o.pre]) fail(sk, lv, i, 'mc pre missing ' + o.pre); if (o.k && !MP.K[o.k]) fail(sk, lv, i, 'bad k ' + o.k); }
      if (SHOW && keys.size === 1) console.log(`· ${sk.id} L${lv}: ${MP.strip(p.q).slice(0, 150)} → ${MP.strip(MP.ansText(p))}`);
    }
    total += keys.size; if (keys.size < MP.PER) low.push(`${sk.id}·L${lv}=${keys.size}`);
  }
}
const by = {}; MP.skills.forEach(s => { by[s.gr] = (by[s.gr] || 0) + 1; });
console.log('skills', MP.skills.length, JSON.stringify(by));
console.log('low', low.length, low.slice(0, 80).join(' '));
console.log('TOTAL unique', total, 'errors', errs);
process.exit(errs ? 1 : 0);
