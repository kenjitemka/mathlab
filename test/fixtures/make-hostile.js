// Builds test/fixtures/hostile.json: the class-of-5 golden blob with attacker-controlled values injected into every field
// that is stored on the device or arrives through Admin -> import (CTO finding H1). This is NOT a compatibility fixture:
// load() is expected to repair it, so store.test.js and the smoke round-trip skip it; the smoke render matrix and
// test/security.test.js use it to prove that no payload reaches the page as live markup.
// Deterministic; re-run after editing: node test/fixtures/make-hostile.js
// Deliberately out of scope (Step 5, H4): unknown skill ids as keys of `sk`/`seen` or as `cur`/`set.yr` values.
'use strict';
const fs = require('fs'), path = require('path');
const DIR = __dirname;
const base = JSON.parse(fs.readFileSync(path.join(DIR, 'class-of-5.json'), 'utf8'));

// Every payload carries "XSS" so a leak is easy to spot in a failure message.
const P = {
  img: '<img src=x onerror=alert("XSS-img")>',
  attr: '"><svg onload=alert("XSS-attr")>',
  sq: "'><script>alert('XSS-sq')</script>",
  js: 'javascript:alert("XSS-js")',
  tpl: '${alert("XSS-tpl")}</td></tr><iframe src=javascript:alert(1)>'
};
const ALL = Object.values(P);
const s = base;
const ps = Object.values(s.profs);
const [a, b, c, d, e] = ps;

// Names and free text (escaped at every sink already; kept so a regression is caught).
a.name = P.img; b.name = P.attr; c.name = P.sq; d.name = P.js; e.name = P.tpl;
a.gmail = P.attr + '@example.com'; b.g = P.img;
a.interests = [P.img, 'space', P.attr];
s.auth.teachers.push({ id: P.attr, name: P.img, pin: 'hash-not-a-real-pin', g: P.sq, gmail: P.img });
s.auth.teachers[0].name = P.sq;

// H1 type-confused fields.
a.att = [{ t: 1786932344000, round: 0, a: [P.img, P.attr, 7, { x: P.sq }, null] }, { t: P.img, round: P.attr, a: P.img }];
b.att = [{ t: 1786932344000, round: 0, a: [P.sq] }, P.img, 42];
a.refl = { length: P.img };
b.refl = [{ t: 1786932344000, id: 'g5_frac', v: P.img, txt: P.attr }, P.img];
c.refl = P.attr;
a.flags = [{ id: P.attr, why: P.img, t: P.sq, done: 'yes' }, { id: 'g5_frac', why: { toString: null }, t: 1786932344000, done: false }];
b.flags = [{ id: P.img, why: P.attr, t: 1786932344000, done: false }];
c.flags = P.img;
ps.forEach((p, i) => { if (p.diags[0]) { p.diags[0].items = ALL[i]; p.diags[0].read = P.attr; p.diags[0].idk = { length: P.img }; } });
ps.forEach((p, i) => {
  const pt = p.pet; if (!pt) return;
  pt.name = ALL[(i + 1) % ALL.length]; pt.food = ALL[i];
  pt.best = { star: P.img, catch: P.attr, mem: '12' };
  pt.acc = [P.attr, 'hat']; pt.wear = [P.img, 'hat']; pt.col = P.attr; pt.bg = P.img; pt.joy = P.sq; pt.xp = P.attr;
});
d.pet && (d.pet.kind = P.img);
// Counters and other numbers a view prints.
a.pts = P.img; a.ptsAll = P.attr; a.tot = P.sq; a.mile = P.img; a.fs = P.attr;
b.goal = { daily: P.img, days: P.attr }; c.goal = P.img;
a.badges = [P.img, '2026-08']; b.badges = P.attr;
a.cnt = { '2026-09': P.img, [P.attr]: 5 };
a.theme = P.attr; b.opt = P.img; c.demo = P.img;
s.set.month = P.img;

module.exports = { P, ALL };
if (require.main === module) { fs.writeFileSync(path.join(DIR, 'hostile.json'), JSON.stringify(s)); console.log('wrote hostile.json with', ALL.length, 'payload kinds'); }
