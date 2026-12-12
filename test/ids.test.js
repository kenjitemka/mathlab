// Skill-id stability guard (Step 5, CTO H4). Learner progress is stored under skill ids, so the live id set may only grow:
// every id in test/skill-ids.snapshot.json must still exist or have an MP.ALIAS entry (rename/split -> successor,
// retired -> null), aliases must end at a live id (or null) without loops, alias keys must not be live ids, and a
// snapshot id must keep its grade (no reuse). Also unit-tests MP.skId / MP.sk.
// Run: node test/ids.test.js
// Regenerate the snapshot after legitimately ADDING ids (never removes an id, so retired ids stay reserved):
//   node test/ids.test.js --update
'use strict';
const fs = require('fs'), path = require('path');
const H = require('./harness.js');
const SNAP = path.join(__dirname, 'skill-ids.snapshot.json');

let bad = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { bad++; console.log('FAIL', m); } };

H.installDeterminism(); H.installStorage(); H.installDOM(); delete globalThis.MP; H.loadFiles(H.ENGINE);
const MP = globalThis.MP;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const live = () => Object.fromEntries(MP.skills.map(s => [s.id, s.gr]));

// Pure checker: snap = { id: grade }, ids = { id: grade } (live), alias = MP.ALIAS-like map. Returns a list of problems.
function check(snap, ids, alias) {
  const out = [];
  for (const id of Object.keys(snap)) {
    if (own(ids, id)) { if (ids[id] !== snap[id]) out.push(`id ${id} was grade ${snap[id]}, now grade ${ids[id]}: ids are never reused; add a new id and alias the old one`); }
    else if (!own(alias, id)) out.push(`id ${id} disappeared without an MP.ALIAS entry (rename/split: ALIAS[old] = new; removal: ALIAS[old] = null)`);
  }
  for (const id of Object.keys(alias)) {
    if (own(ids, id)) { out.push(`alias key ${id} is a live id (an alias may only name a removed id)`); continue; }
    const seen = new Set([id]); let x = alias[id];
    for (;;) {
      if (x === null) break;
      if (typeof x !== 'string' || !x) { out.push(`alias ${id} -> ${JSON.stringify(x)} is not an id or null`); break; }
      if (own(ids, x)) break;
      if (seen.has(x)) { out.push(`alias chain from ${id} loops at ${x}`); break; }
      if (!own(alias, x)) { out.push(`alias ${id} -> ${x}: ${x} is neither a live id nor another alias`); break; }
      seen.add(x); x = alias[x];
    }
  }
  for (const id of Object.keys(ids)) if (!own(snap, id)) out.push(`new id ${id} is not in the snapshot: run node test/ids.test.js --update`);
  return out;
}

const cur = live();
if (process.argv.includes('--update')) {
  const old = fs.existsSync(SNAP) ? JSON.parse(fs.readFileSync(SNAP, 'utf8')).ids : {};
  const probs = check(old, cur, MP.ALIAS).filter(p => !/^new id /.test(p));
  if (probs.length) { console.log('refusing to update: fix these first\n' + probs.join('\n')); process.exit(1); }
  const ids = Object.assign({}, old, cur), sorted = Object.fromEntries(Object.keys(ids).sort().map(k => [k, ids[k]]));
  fs.writeFileSync(SNAP, JSON.stringify({ note: 'Every skill id ever shipped -> grade. Only grows. Regenerate after adding ids: node test/ids.test.js --update', ids: sorted }, null, 1) + '\n');
  console.log(`snapshot: ${Object.keys(sorted).length} ids (${Object.keys(sorted).length - Object.keys(old).length} added)`); process.exit(0);
}

// 1. The real registry against the committed snapshot.
const snap = JSON.parse(fs.readFileSync(SNAP, 'utf8')).ids;
const sorted = Object.keys(snap); ok(JSON.stringify(sorted) === JSON.stringify(sorted.slice().sort()), 'snapshot ids are sorted');
const probs = check(snap, cur, MP.ALIAS); ok(probs.length === 0, 'live ids vs snapshot:\n  ' + probs.join('\n  '));
ok(Object.keys(snap).length >= MP.skills.length && MP.skills.length > 200, `snapshot covers the live set (${Object.keys(snap).length} >= ${MP.skills.length})`);
ok(Object.getPrototypeOf(MP.ALIAS) === null && Object.getPrototypeOf(MP.byId) === null, 'MP.ALIAS and MP.byId have no prototype');

// 2. The checker itself catches each kind of breakage (so a green run means something).
{ const ids = { a1: 3, b1: 4, c1: 5 }, S = { a1: 3, b1: 4, c1: 5 };
  ok(check(S, ids, {}).length === 0, 'checker: identical sets pass');
  ok(check(S, { a1: 3, b1: 4 }, {}).some(p => /c1 disappeared/.test(p)), 'checker: a removed id without alias fails');
  ok(check(S, { a1: 3, b1: 4 }, { c1: 'a1' }).length === 0, 'checker: a removed id with an alias to a live id passes');
  ok(check(S, { a1: 3, b1: 4 }, { c1: null }).length === 0, 'checker: a retired id (alias null) passes');
  ok(check(S, { a1: 3, b1: 4 }, { c1: 'zz' }).some(p => /neither a live id/.test(p)), 'checker: an alias to a missing id fails');
  ok(check(S, { a1: 3, b1: 4 }, { c1: 'x', x: 'y', y: 'x' }).some(p => /loops/.test(p)), 'checker: an alias loop fails');
  ok(check(S, { a1: 3, b1: 4 }, { c1: 'c1' }).some(p => /loops|neither/.test(p)), 'checker: a self-alias fails');
  ok(check(S, { a1: 3, b1: 4, c1: 6 }, {}).some(p => /reused/.test(p)), 'checker: a snapshot id reused for another grade fails');
  ok(check(S, ids, { a1: 'b1' }).some(p => /is a live id/.test(p)), 'checker: an alias key that is a live id fails');
  ok(check(S, Object.assign({ d1: 6 }, ids), {}).some(p => /new id d1/.test(p)), 'checker: a new id missing from the snapshot fails');
  ok(check(S, ids, { q: 5 }).some(p => /not an id or null/.test(p)), 'checker: a non-string alias target fails'); }

// 3. MP.skId / MP.sk: own properties only, aliases followed, loops and junk -> null.
{ const real = MP.skills[0].id, A = MP.ALIAS;
  ok(MP.skId(real) === real && MP.sk(real) === MP.byId[real], 'skId: a live id resolves to itself');
  for (const h of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', 'prototype', '', 'g0_nope', 42, 0, null, undefined, {}, [], true, NaN])
    ok(MP.skId(h) === null && MP.sk(h) === null, `skId: hostile/unknown id ${String(JSON.stringify(h))} -> null`);
  A.t_old1 = real; A.t_old2 = 't_old1'; A.t_dead = null; A.t_l1 = 't_l2'; A.t_l2 = 't_l1'; A.t_bad = 7; A.t_live = MP.skills[1].id;
  ok(MP.skId('t_old1') === real && MP.skId('t_old2') === real && MP.sk('t_old2') === MP.byId[real], 'skId: alias and alias chain resolve to the live id');
  ok(MP.skId('t_dead') === null && MP.skId('t_l1') === null && MP.skId('t_bad') === null, 'skId: retired, looping and non-string aliases -> null (no hang)');
  A[real] = 't_old1'; ok(MP.skId(real) === real, 'skId: a live id wins over an alias entry with the same name'); delete A[real];
  ['t_old1', 't_old2', 't_dead', 't_l1', 't_l2', 't_bad', 't_live'].forEach(k => delete A[k]);
  Object.prototype.zzPolluted = real; try { ok(MP.skId('zzPolluted') === null, 'skId: a polluted Object.prototype key never resolves'); } finally { delete Object.prototype.zzPolluted; } }

console.log(`ids: ${MP.skills.length} live ids, ${Object.keys(snap).length} in snapshot, ${Object.keys(MP.ALIAS).length} aliases; ${total} assertions, ${bad} failed`);
process.exit(bad ? 1 : 0);
