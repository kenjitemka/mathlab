// Zero-dependency runner: executes test/test.js and every test/*.test.js as child processes.
// New suites are picked up automatically by the file name. Usage: node test/run.js [name-filter]
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const dir = __dirname, filter = process.argv[2] || '';
const suites = ['test.js'].concat(fs.readdirSync(dir).filter(f => /\.test\.js$/.test(f)).sort()).filter(f => fs.existsSync(path.join(dir, f)) && f.includes(filter));
console.log(`node ${process.version}`);
let failed = 0; const t0 = Date.now();
for (const f of suites) {
  const t = Date.now(), r = spawnSync(process.execPath, [path.join(dir, f)], { cwd: path.join(dir, '..'), encoding: 'utf8', maxBuffer: 64 << 20 });
  const out = (r.stdout || '') + (r.stderr || ''), ok = r.status === 0 && !r.error;
  if (!ok) { failed++; console.log(out.split('\n').slice(-40).join('\n')); }
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${f}  (${((Date.now() - t) / 1000).toFixed(1)}s${ok ? '' : ', exit ' + (r.status == null ? r.error : r.status)})`);
}
console.log(`\n${suites.length - failed}/${suites.length} suites passed in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
process.exit(failed || !suites.length ? 1 : 0);
