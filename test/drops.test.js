// Step 16 drops («Олз»): weekly bundle (choose 1 of 3), mastery drop (max 3 a week), published odds and pity, no
// duplicates and fallbacks, rolls fixed by a stored seed (reload, second tab, clock), seeds and fancy finishes in the art,
// «Ур сорил», the wardrobe slots, the parent switch, the grades 10-12 quiet path, hostile stored values, byte-identical
// fixtures, rollback on older builds, forbidden wording, and every view x role with drop state present.
// Run: node test/drops.test.js
'use strict';
process.env.TZ = 'Asia/Ulaanbaatar';
const fs = require('fs'), path = require('path'), vm = require('vm'), { spawnSync } = require('child_process');
const H = require('./harness.js');
const ROOT = path.join(__dirname, '..'), FIX = path.join(__dirname, 'fixtures');
let bad = 0, total = 0; const ok = (c, m) => { total++; if (!c) { bad++; if (bad < 80) console.log('FAIL', m); } };
H.installDeterminism(9, H.NOW); H.installStorage(); H.loadFiles(H.ENGINE.concat(['pet']));
const MP = globalThis.MP, E = MP.E, Pet = MP.Pet, D = Pet.D, S = D.S, DAY = 864e5, WEEK = 7 * DAY;
const T0 = H.NOW, W0 = D.week(T0);
const mk = extra => Object.assign(Pet.newPet('hurga', 'Тест'), { xp: 40 }, extra);
const ctx = (now, seed, off) => ({ now: now == null ? T0 : now, seed: seed == null ? 12345 : seed, off });
const appSrc = fs.readFileSync(path.join(H.JS, 'app.js'), 'utf8'), petSrc = fs.readFileSync(path.join(H.JS, 'pet.js'), 'utf8'), engSrc = fs.readFileSync(path.join(H.JS, 'engine.js'), 'utf8');

/* 1. Catalogue: 8 types, stable ids, tiers, distinct from the shop */
{ ok(D.TYPES.length === 8 && D.TYPES.map(t => t[1]).join('|') === 'Дээл|Малгай|Эмээл|Барьсан зүйл|Хээ|Туяа|Суурь|Өнгө', 'eight item types with Mongolian names');
  const ids = D.CAT.map(x => x.id); ok(new Set(ids).size === ids.length && ids.every(id => /^[a-z][a-z0-9_]{1,19}$/.test(id)), 'catalogue ids are unique, short and plain');
  ok(D.CAT.length >= 60 && D.CAT.length <= 80, 'catalogue size 60-80 (' + D.CAT.length + ')');
  ok(D.TYPES.every(([t]) => D.CAT.filter(x => x.ty === t).length >= 7), 'every type has at least 7 items');
  ok([0, 1, 2, 3, 4].every(t => D.CAT.some(x => x.t === t)), 'every tier has items');
  ok(D.CAT.every(x => typeof x.n === 'string' && x.n.length > 2 && /^[А-ЯЁӨҮа-яёөү «»\-]+$/.test(x.n)), 'every item has a Cyrillic name');
  ok(!ids.some(id => Pet.SHOP.some(s => s[1] === id) || Pet.COLS[id]), 'drop ids never collide with shop ids or shop colours');
  ok(Object.isFrozen(S) && D.ODDS.join() === '60,25,10,4,1' && D.PITY === 12, 'published odds 60/25/10/4/1, pity at 12, strings frozen'); }

/* 2. Odds: 200,000 tier rolls, and the three bundle slots roll independently */
{ const r = D.rng(20260914), c = [0, 0, 0, 0, 0], N = 200000; for (let i = 0; i < N; i++) c[D.rollTier(r)]++;
  const tol = [.6, .5, .4, .2, .1]; ok(c.every((n, t) => Math.abs(n / N * 100 - D.ODDS[t]) <= tol[t]), 'tier odds over 200,000 rolls: ' + c.map(n => (n / N * 100).toFixed(2) + '%').join(' '));
  const sl = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]; let both = 0; const M = 30000;
  for (let i = 0; i < M; i++) { const b = D.rollBundle(i + 1, [], 0); b.tiers.forEach((t, j) => sl[j][t]++); if (b.tiers[0] === 0 && b.tiers[1] === 0) both++; }
  ok(sl.every(s => Math.abs(s[0] / M * 100 - 60) < 1.5 && Math.abs(s[1] / M * 100 - 25) < 1.5), 'each of the three slots follows the odds on its own');
  ok(Math.abs(both / M - .36) < .015, 'slots are independent (P(slot1 and slot2 Энгийн) ~ 0.36: ' + (both / M).toFixed(3) + ')'); }

/* 3. Pity: the 12th bundle without a Домогт or better shows one */
{ let lifted = 0, base = 0; for (let s = 1; s <= 600; s++) { if (D.rollBundle(s, [], 11).top) lifted++; if (D.rollBundle(s, [], 10).top) base++; }
  ok(lifted === 600, 'pity 11 (12th bundle): every bundle offers Домогт or better (' + lifted + '/600)'); ok(base < 150, 'pity 10: no forced lift (' + base + '/600 by chance)');
  let worstRun = 0; for (let k = 0; k < 120; k++) { const p = mk(); let run = 0;
    for (let w = 0; w < 40; w++) { const b = D.grant(p, ctx(T0 + w * WEEK, 1000 * k + w + 1)); if (!b || !b.o) continue; run = b.o.some(x => D.item(x[0]) && x[2] >= 3) ? 0 : run + 1; worstRun = Math.max(worstRun, run); D.choose(p, w % 3, ctx(T0 + w * WEEK, 7)); } }
  ok(worstRun <= 11, 'never 12 bundles in a row without a Домогт or better offer (longest run ' + worstRun + ')'); }

/* 4. No duplicates, fallbacks, everything owned */
{ const p = mk(); let dup = 0, offered = 0, weeks = 0; for (let w = 0; w < 200 && !D.allOwned(p); w++) { const b = D.grant(p, ctx(T0 + w * WEEK, 77 + w)); weeks++; if (!b || !b.o) continue;
    const ids = b.o.map(x => x[0]).filter(id => D.item(id)); offered += ids.length; if (new Set(ids).size !== ids.length || ids.some(id => D.owned(p).has(id))) dup++; D.choose(p, w % 3, ctx(T0 + w * WEEK, 5)); }
  const own = (p.inv || []).map(x => x.id); ok(dup === 0 && new Set(own).size === own.length, 'no bundle repeats an owned item or itself; the inventory has no duplicates (' + weeks + ' weeks)');
  ok(D.allOwned(p) && own.length === D.CAT.length, 'choosing one a week eventually collects every item exactly once');
  const b = D.grant(p, ctx(T0 + 300 * WEEK, 9)); ok(b && b.o.every(x => x[0] === 'tk'), 'everything owned: the bundle offers «Ур сорил» tokens');
  const tk0 = p.tk | 0, got = D.choose(p, 0, ctx(T0 + 300 * WEEK, 9)); ok(got && got.tk && p.tk === tk0 + 1 && p.inv.length === D.CAT.length, 'choosing a token adds one token and no item');
  const m = mk({ inv: D.CAT.map(x => ({ id: x.id, s: 1 })) }); const g = D.mastery(m, ctx()); ok(g && g.tk && m.tk === 1, 'everything owned: a mastery drop gives a token');
  const r = D.rng(1), allTop = new Set(D.CAT.filter(x => x.t === 4).map(x => x.id)), it = D.pick(r, 4, allTop); ok(it && it.t === 3, 'Тэнгэрийн exhausted: the next lower tier (Домогт)');
  const low = new Set(D.CAT.filter(x => x.t === 0).map(x => x.id)), it2 = D.pick(D.rng(2), 0, low); ok(it2 && it2.t === 1, 'Энгийн exhausted: the next higher tier (Ховор)');
  ok(D.pick(D.rng(3), 2, new Set(D.CAT.map(x => x.id))) === null, 'nothing left: pick returns null (the caller offers a token)');
  const q = mk(); D.grant(q, ctx(T0, 11)); D.grant(q, ctx(T0 + WEEK, 12)); const ids = q.bq.flatMap(b => b.o.map(x => x[0])); ok(new Set(ids).size === 6, 'two waiting bundles never offer the same item'); }

/* 5. Choose: exactly one granted, two returned to the pool */
{ const p = mk(); const b = D.grant(p, ctx(T0, 4242)), offer = b.o.map(x => x[0]); const got = D.choose(p, 1, ctx());
  ok(p.inv.length === 1 && got.id === offer[1] && p.inv[0].id === offer[1] && p.inv[0].s === b.o[1][1], 'choosing grants exactly the chosen item with its stored seed');
  ok(!p.bq.length && !D.owned(p).has(offer[0]) && !D.owned(p).has(offer[2]) && !D.reserved(p).has(offer[0]), 'the other two are not owned and back in the pool');
  ok(D.choose(p, 0, ctx()) === null && p.inv.length === 1, 'nothing to choose: nothing changes');
  ok(p.dl.length === 1 && p.dl[0][2] === offer[1] && p.dl[0][3] === 'b' && p.dl[0][0] === W0, 'the drop log records week, tier, id and source');
  ok(Array.isArray(p.dr) && p.dr.reduce((a, c) => a + c, 0) === 3, 'observed tier tally counts the three rolled slots'); }

/* 6. One bundle per active week; queue; mastery at most 3 a week */
{ const p = mk(); ok(!!D.grant(p, ctx(T0, 1)) && D.grant(p, ctx(T0 + 3600e3, 2)) === null && p.bq.length === 1, 'a second weekActive in the same week grants nothing');
  ok(!!D.grant(p, ctx(T0 + WEEK, 3)) && p.bq.length === 2, 'the next week grants the next bundle');
  for (let w = 2; w < 6; w++) D.grant(p, ctx(T0 + w * WEEK, w + 10)); ok(p.bq.length === D.QMAX && p.bo === 2, 'unopened bundles wait (4 at most); later ones are owed, not lost');
  D.choose(p, 0, ctx(T0 + 6 * WEEK, 99)); ok(p.bq.length === D.QMAX && p.bo === 1, 'choosing from a full queue brings an owed bundle in');
  ok(D.grant(mk(), ctx(T0, 1, true)) === null, 'switched off: no bundle'); ok(D.mastery(mk(), ctx(T0, 1, true)) === null, 'switched off: no mastery drop');
  const m = mk(); const got = [1, 2, 3, 4, 5].map(i => D.mastery(m, ctx(T0 + i * 3600e3, i)));
  ok(got.filter(Boolean).length === 3 && m.inv.length === 3 && m.dn === 3, 'mastery drops: at most 3 per Ulaanbaatar week');
  ok(!!D.mastery(m, ctx(T0 + WEEK, 8)) && m.inv.length === 4, 'the cap resets the next week'); ok(m.dl.filter(e => e[3] === 'm').length === 4, 'mastery drops are logged with source m'); }

/* 7. Rolls are fixed: reload, a second tab, a clock change */
{ H.installStorage(); const st = E.fresh(), pr = E.newProf('Т', 5, []); pr.pet = mk(); st.profs[pr.id] = pr; st.cur = pr.id; D.grant(pr.pet, ctx(T0, 31337)); const offer = JSON.stringify(pr.pet.bq); E.save(st);
  const a = E.load().profs[pr.id], b = E.load().profs[pr.id]; ok(JSON.stringify(a.pet.bq) === offer && JSON.stringify(b.pet.bq) === offer, 'reload and a second tab see the same three offers');
  ok(D.grant(a.pet, ctx(T0 + 5 * 3600e3, 999)) === null && JSON.stringify(a.pet.bq) === offer, 'the second tab cannot roll a new bundle in the same week');
  ok(D.grant(a.pet, ctx(T0 - 3 * WEEK, 5)) === null && JSON.stringify(a.pet.bq) === offer, 'a clock set back changes nothing');
  ok(JSON.stringify(D.rollBundle(31337, [], 0)) === JSON.stringify(D.rollBundle(31337, [], 0)), 'a seed always gives the same roll');
  const c1 = mk(), c2 = mk(); D.grant(c1, ctx(T0, 5)); D.grant(c2, ctx(T0, 5)); D.choose(c1, 2, ctx(T0, 1)); D.choose(c2, 2, ctx(T0 + 9 * DAY, 2)); ok(c1.inv[0].id === c2.inv[0].id && c1.inv[0].s === c2.inv[0].s, 'the chosen item and seed do not depend on when it is opened');
  const lat = mk({ bw: W0 + 400 }); ok(!!D.grant(lat, ctx()), 'a last-granted week far in the future (wrong clock once) does not block forever'); }

/* 8. Seeds: deterministic, visibly different, inside the palette; code shown as «№ 0427» */
{ ok(D.code(427) === '№ 0427' && D.code(0) === '№ 0000' && D.code(9999) === '№ 9999' && [-5, 1e300, 'x', NaN, {}, '__proto__'].every(v => /^№ \d{4}$/.test(D.code(v))), 'seed code is «№» and four digits, also for hostile stored seeds');
  const pet = k => ({ kind: k, name: 'Т', xp: 120, acc: [], wear: [], born: 1784167200000, col: 'base' });
  const cols = s => new Set([...s.matchAll(/(?:fill|stroke)="(#[0-9a-f]+)"/g)].map(m => m[1])); let det = 0, pal = 0, diff = 0, n = 0;
  for (const it of D.CAT) for (const k of ['botgo', 'robot', 'irves']) { n++; const a = Pet.view(pet(k), { grade: 7, drops: [[it.id, 427, 0]] });
    if (a === Pet.view(pet(k), { grade: 7, drops: [[it.id, 427, 0]] })) det++;
    if (new Set([3, 427, 2026, 5150, 9876].map(sd => Pet.view(pet(k), { grade: 7, drops: [[it.id, sd, 0]] }))).size >= 4) diff++;
    if (it.ty === 'col') { pal++; continue; } const base = cols(Pet.view(pet(k), { grade: 7 })), P = new Set(D.palette(it.id, 427)); if ([...cols(a)].every(c => base.has(c) || P.has(c))) pal++; }
  ok(det === n, 'same seed, same SVG (' + det + '/' + n + ')'); ok(diff === n, 'five seeds give at least four looks on every kind tested (' + diff + '/' + n + ')');
  ok(pal === n, 'every colour a drop adds comes from its palette (' + pal + '/' + n + ')');
  const ico = D.CAT.map(x => D.icon(x.id, 427, 1)), ICLS = /^(dico|tmk|pe-[a-z]+)$/; let icoOk = 0;
  for (const s of ico) if (s.startsWith('<svg class="dico"') && /aria-hidden="true"/.test(s) && !/<(script|text|image|use|a|style|foreignObject)\b|href=|url\(|var\(|\bon[a-z]+=|NaN|undefined|Infinity/.test(s) && s.replace(/<[^>]*>/g, '') === ''
    && [...s.matchAll(/ (fill|stroke)="([^"]*)"/g)].every(m => /^(#[0-9a-f]{3}|#[0-9a-f]{6}|none|currentColor)$/.test(m[2])) && [...s.matchAll(/class="([^"]*)"/g)].every(m => ICLS.test(m[1]))) icoOk++;
  ok(icoOk === D.CAT.length, 'every wardrobe icon is a clean, allow-listed, hidden-from-AT SVG (' + icoOk + ')');
  for (const v of [NaN, '__proto__', 'Zq9"><img>', -1, 1e300, {}]) { const s = D.icon('hat_red', v, v); ok(!/Zq9|NaN|<img|undefined/.test(s), 'icon with hostile seed ' + String(v)); ok(D.icon(v, 1, 0) === '', 'icon of a hostile id is empty: ' + String(v)); }
  ok([0, 1, 2, 3, 4].every(t => /^<svg class="tmk"/.test(D.tierMark(t))) && new Set([0, 1, 2, 3, 4].map(D.tierMark)).size === 5, 'five tier marks, each a different shape'); }

/* 9. Slots: one drop per type; a drop and a shop item in the same place replace each other */
{ const p = mk({ acc: ['hat', 'scarf'], wear: ['hat', 'scarf'], inv: [{ id: 'hat_red', s: 1 }, { id: 'crown_gold', s: 2 }, { id: 'aura_glow_y', s: 3 }] });
  D.wear(p, 'hat_red'); ok(p.dw.join() === 'hat_red' && !p.wear.includes('hat') && p.wear.includes('scarf'), 'wearing a drop hat takes off the shop hat only');
  D.wear(p, 'crown_gold'); ok(p.dw.join() === 'crown_gold', 'one drop per type: the crown replaces the hat');
  D.wear(p, 'aura_glow_y'); ok(p.dw.length === 2, 'different types are worn together'); D.wear(p, 'aura_glow_y'); ok(p.dw.join() === 'crown_gold', 'tapping a worn drop takes it off');
  ok(!D.wear(p, 'deel_blue') && !D.wear(p, '__proto__'), 'an item not owned (or a hostile id) cannot be worn');
  D.unslot(p, D.slotOfShop('crown')); ok(!p.dw.length, 'the shop crown takes the drop crown off (same slot)');
  ok(D.TYPES.every(([t]) => Array.isArray(D.SLOT[t])), 'every type has a slot rule'); }

/* 10. «Ур сорил» state machine */
{ const p = mk({ inv: [{ id: 'hat_red', s: 5 }] }), d0 = Pet.hDay(T0);
  ok(D.trialState(p, 'hat_red', T0) === 'ok' && D.trialStart(p, 'hat_red', T0) && p.inv[0].a === d0, 'start stamps today');
  ok(D.trialState(p, 'hat_red', T0 + 3600e3) === 'today' && !D.trialStart(p, 'hat_red', T0 + 3600e3), 'one attempt per item per day');
  ok(!D.trialEnd(p, 'hat_red', 5) && p.inv[0].f === undefined && p.inv.length === 1, '5 of 8: nothing gained, nothing lost');
  ok(D.trialState(p, 'hat_red', T0 + DAY) === 'ok', 'the next day it can be tried again');
  p.tk = 1; ok(D.trialState(p, 'hat_red', T0) === 'token' && D.trialStart(p, 'hat_red', T0) && p.tk === 0, 'a token buys one more attempt the same day');
  ok(D.trialEnd(p, 'hat_red', 6) && p.inv[0].f === 1 && D.trialState(p, 'hat_red', T0 + DAY) === 'done', '6 of 8: the fancy finish is permanent');
  ok(D.trialState(p, 'deel_blue', T0) === 'none' && D.trialState(p, '__proto__', T0) === 'none', 'items not owned cannot be tried'); }

/* 11. Hostile stored values: normalised, bounded, idempotent; unknown ids parked, never destroyed */
{ const HV = [NaN, Infinity, -Infinity, -5, 1e300, 2.7, '2', 'abc', '', null, {}, [], true, '__proto__'];
  let okAll = true; for (const k of ['dp', 'tk', 'dn', 'bo', 'bw']) for (const v of HV) { const p = mk({ [k]: v }); Pet.fix(p); if (k in p && !(Number.isInteger(p[k]) && p[k] >= 0)) { okAll = false; console.log('bad', k, v, p[k]); } }
  ok(okAll, 'counters: NaN, 1e300, strings, objects end as non-negative integers or are removed');
  const MARK = 'Zq9"><img src=x onerror=alert(1)>';
  const p = mk({ inv: [{ id: 'hat_red', s: '0427', f: true, t: 'x' }, { id: 'hat_red', s: 3 }, { id: 'future_item', s: 7, f: 1 }, MARK, null, { id: MARK.repeat(3) }, { id: '__proto__', s: 1 }, { id: 'crown_gold', s: NaN, a: 1e300 }],
    bq: [{ w: 'x', r: -1, o: [['hat_blue', 1e300, 9], MARK, [MARK, 1, 1]] }, 5, null, { o: 'no' }, { o: [] }, { o: [] }, { o: [] }, { o: [] }],
    dm: { w: 1e300, n: 99 }, dr: [1, 'x', -4, 1e300], dl: Array.from({ length: 80 }, (_, i) => [i, 9, 'hat_red', i % 2 ? 'b' : 'm']).concat([[1, 1, MARK.repeat(5), 'b'], 'x']), dw: [MARK, 'hat_red', 'hat_red', 7].concat(Array.from({ length: 30 }, (_, i) => 'x' + i)) });
  const fx = { n: 0 }; Pet.fix(p); D.fix(p, fx);
  ok(p.inv.length === 2 && p.inv[0].id === 'hat_red' && p.inv[0].s === 427 && p.inv[0].f === 1 && !('t' in p.inv[0]) && p.inv[1].id === 'crown_gold' && p.inv[1].s === 0 && !('a' in p.inv[1]), 'inventory: known ids kept once with the fancy finish, seeds and days repaired');
  ok(Array.isArray(p.invx) && p.invx.some(x => x.id === 'future_item' && x.f === 1) && p.invx.some(x => x.id === '__proto__'), 'unknown ids (a newer build\'s items) are parked in invx, not destroyed');
  ok(p.bq.length === D.QMAX && p.bq[0].o.length === 3 && p.bq[0].o[0][0] === 'hat_blue' && /^\d+$/.test(String(p.bq[0].o[0][1])) && p.bq[0].o[0][1] <= 9999 && p.bq[0].o[0][2] === 0 && p.bq[0].o[1][0] === 'tk' && p.bq[0].o[2][0] === MARK, 'bundles: offers repaired to three, seeds 0-9999, tiers 0-4, malformed offers become tokens, an unknown id string is kept (a newer build) and shown as a token');
  ok(p.bo >= 1, 'bundles beyond the queue size become owed, not dropped');
  ok(p.dm.n === D.MWEEK && p.dr.length === 5 && p.dr.every(x => Number.isInteger(x) && x >= 0) && p.dl.length <= D.LOGMAX && p.dl.every(e => e[1] <= 4) && p.dw.length <= 16 && new Set(p.dw).size === p.dw.length, 'counters, tally, log (50), worn list (16, unique) bounded');
  const before = JSON.stringify(p), fx2 = { n: 0 }; D.fix(p, fx2); ok(fx2.n === 0 && JSON.stringify(p) === before, 'repair is idempotent: a second pass changes nothing');
  ok(!Pet.view(p, { grade: 7 }).includes('Zq9'), 'hostile values never reach the SVG');
  const back = mk({ invx: [{ id: 'hat_red', s: 9 }] }); const fx3 = { n: 0 }; D.fix(back, fx3); ok(back.inv.length === 1 && back.inv[0].s === 9 && !('invx' in back), 'a parked id this build knows comes back into the inventory');
  const healthy = mk({ inv: [{ s: 4, id: 'hat_red', t: 3 }], dw: ['hat_red'], bq: [{ o: [['hat_blue', 1, 0], ['tk', 0, 0], ['crown_gold', 2, 3]], w: 5, r: 9 }], dm: { n: 1, w: 3 }, dr: [1, 0, 0, 0, 0], dl: [[3, 0, 'hat_red', 'b']], tk: 1, dp: 2, bw: 5 });
  const hs = JSON.stringify(healthy), fx4 = { n: 0 }; D.fix(healthy, fx4); ok(fx4.n === 0 && JSON.stringify(healthy) === hs, 'healthy data in another key order is not a repair (no backup spam, byte for byte)');
  const SECRET = ['pin', 'ppin', 'g', 'gmail', 'email', 'sess'], NEW = ['inv', 'invx', 'bq', 'bw', 'bo', 'dp', 'dm', 'dr', 'dl', 'dw', 'tk', 'dn', 'doff'];
  ok(!NEW.some(k => SECRET.includes(k)), 'no new field name collides with the E.strip secret list');
  { const st = E.fresh(), pr = E.newProf('Т', 5, []); pr.pet = mk({ tk: '3', inv: 'x' }); pr.doff = 'yes'; st.profs[pr.id] = pr; st.cur = pr.id; H.installStorage(); E.save(st); const L = E.load().profs[pr.id];
    ok(L.doff === true && L.pet.tk === 3 && Array.isArray(L.pet.inv) && !L.pet.inv.length, 'E.normProf: doff boolean, drop fields repaired after a real save/load'); }
  // worst-case stored size of the drop fields of one pet
  const big = '_'.repeat(40), maxPet = { inv: D.CAT.map(x => ({ id: x.id, s: 9999, f: 1, t: 99999, a: 99999 })), invx: Array.from({ length: 100 }, (_, i) => ({ id: big.slice(0, 37) + String(i).padStart(3, '0'), s: 9999, f: 1, t: 99999, a: 99999 })),
    bq: Array.from({ length: 4 }, () => ({ w: 1000000, r: 4294967295, o: [[big, 9999, 4], [big, 9999, 4], [big, 9999, 4]] })), bw: 1000000, bo: 50, dp: 99, dm: { w: 1000000, n: 3 }, dr: [1000000, 1000000, 1000000, 1000000, 1000000],
    dl: Array.from({ length: 50 }, () => [1000000, 4, big, 'm']), dw: Array.from({ length: 16 }, (_, i) => big.slice(0, 38) + String(i).padStart(2, '0')), tk: 9, dn: 99 };
  const fx5 = { n: 0 }, mp = mk(maxPet); D.fix(mp, fx5); const sz = JSON.stringify(Object.fromEntries(NEW.filter(k => k in mp).map(k => [k, mp[k]]))).length;
  ok(fx5.n === 0, 'the worst case is itself a valid stored value'); ok(sz < 20000, 'worst-case drop fields of one pet: ' + sz + ' bytes (< 20 KB)'); console.log('worst-case drop fields per pet: ' + sz + ' bytes');
  const real = mk({ inv: D.CAT.map(x => ({ id: x.id, s: 9999, f: 1, t: 99999, a: 99999 })), bq: maxPet.bq.map(b => ({ w: b.w, r: b.r, o: [['aura_orbit_s', 9999, 4], ['tk', 0, 0], ['tk', 0, 0]] })), dl: Array.from({ length: 50 }, () => [1000000, 4, 'aura_orbit_s', 'm']), dw: D.TYPES.map(([t]) => D.CAT.find(x => x.ty === t).id), dr: maxPet.dr, dm: maxPet.dm, tk: 9, dn: 99, dp: 99, bw: 1000000, bo: 50 });
  console.log('largest realistic drop fields per pet (every item owned, fancy, full queue and log): ' + JSON.stringify(Object.fromEntries(NEW.filter(k => k in real).map(k => [k, real[k]]))).length + ' bytes'); }

/* 12. Fixtures: load writes nothing, load+save adds no drop field, round trip is a fixed point */
for (const f of fs.readdirSync(FIX).filter(x => x.endsWith('.json') && x !== 'hostile.json')) { const raw = fs.readFileSync(path.join(FIX, f), 'utf8');
  const store = H.installStorage(); store['mathchin.v1'] = raw; E.load(); ok(store['mathchin.v1'] === raw, f + ': loading alone writes nothing');
  const st = E.load(); E.save(st); const once = store['mathchin.v1']; E.save(E.load()); ok(store['mathchin.v1'] === once, f + ': save -> load -> save is a fixed point');
  ok(Object.values(JSON.parse(once).profs).every(p => !('doff' in p) && (!p.pet || !['inv', 'invx', 'bq', 'bw', 'bo', 'dp', 'dm', 'dr', 'dl', 'dw', 'tk', 'dn'].some(k => k in p.pet))), f + ': no drop field is added to existing pets');
  const b = JSON.parse(raw), a = JSON.parse(once); for (const [id, p] of Object.entries(b.profs || {})) if (p && p.pet && a.profs[id]) ok(JSON.stringify(p.pet.wear) === JSON.stringify(a.profs[id].pet.wear) && JSON.stringify(p.pet.acc) === JSON.stringify(a.profs[id].pet.acc), f + '/' + id + ': shop items unchanged'); }

/* 13. Forbidden wording, plain strings, no markup */
{ const strs = []; const walk = o => { for (const v of Object.values(o)) typeof v === 'string' ? strs.push(v) : typeof v === 'function' ? strs.push(v(3, 9)) : walk(v); }; walk(S); strs.push(...D.CAT.map(x => x.n), ...D.TIERS, ...D.TYPES.map(t => t[1]));
  const BAD = /худалд|төлбөр|хязгаарлагдмал|яар|алд|сүүлчийн боломж/i; const hit = strs.filter(s => BAD.test(s.replace('Юу ч алдагдаагүй.', ''))); // the one reassurance «nothing was lost» is allowed
  ok(S.failL(5).includes('Юу ч алдагдаагүй.'), 'a failed trial says nothing was lost');
  ok(strs.length > 140 && !hit.length, 'no selling, payment, limited-time, hurry, loss or last-chance wording (' + strs.length + ' strings' + (hit.length ? ': ' + hit.join(' | ') : '') + ')');
  ok(!/<[a-z]/i.test(strs.join('')), 'drop strings carry no markup');
  const blk = appSrc.slice(appSrc.indexOf('/* ================= Step 16: drops'), appSrc.indexOf('/* ================= АНГИ: one grade page')); ok(blk.length > 2000 && !BAD.test(blk.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')), 'the app drop screens add no forbidden wording of their own');
  ok(!/setInterval|countdown|expire|Date\.now\(\) \+/.test(blk), 'no timers, countdowns or expiry in the drop screens');
  ok(S.odds.includes('60 %') && S.odds.includes('1 %') && S.pity.includes('12'), 'the published odds and the pity rule are plain text'); }

/* 14. The engine knows nothing about items */
{ ok(!/\bPet\.D\b|\binv\b|\bbq\b|rollBundle|D\.grant/.test(engSrc), 'engine.js has no item logic'); ok((engSrc.match(/doff/g) || []).length === 2, 'engine.js only normalises the doff switch');
  ok((appSrc.match(/dropsAfter\(/g) || []).length === 3 && /goalMoments\(p, before, a, dropsAfter\(p, a\)\)/.test(appSrc) && /const dr = a\.weekActive \|\| a\.proven \? dropsAfter\(p, a\) : null;/.test(appSrc) && /goalMoments\(p, before, a, dr\)/.test(appSrc) && (appSrc.match(/D\.grant\(|D\.mastery\(/g) || []).length === 2, 'drops are granted in exactly one place (whenever the engine reports the week active or a skill proven)'); ok(!/E\.answer|E\.addPts|pts\s*\+=|hEarn|earnBorts/.test(appSrc.slice(appSrc.indexOf('function trialItems'), appSrc.indexOf('// Parent / teacher card'))), '«Ур сорил» never calls E.answer, points or hunger'); }

/* 15. The app: bundle moment, wardrobe, mastery drop, quiet path, switch, trial, every view x role */
function boot(id, edit, view, role) {
  H.installDeterminism(7, T0); const store = H.installStorage(); const dom = H.installDOM(); delete globalThis.MP; H.loadFiles(H.ALL);
  const blob = JSON.parse(fs.readFileSync(path.join(FIX, 'pets-full.json'), 'utf8')); blob.sess = role === 'parent' ? { role: 'parent', id, t: T0 } : role === 'teacher' ? { role: 'teacher', tid: 'tfix1', name: 'Багш', t: T0 } : { role: 'student', id, t: T0 };
  if (edit) edit(blob.profs[id]); store['mathchin.v1'] = H.signIn(JSON.stringify(blob)); globalThis.location.hash = view ? '#' + view : '';
  const dlgs = []; globalThis.document.body.appendChild = d => { dlgs.push(d); }; globalThis.setTimeout = f => { f(); return 0; };
  vm.runInThisContext(appSrc, { filename: 'app.js' }); return { dom, store, dlgs, MP: globalThis.MP, saved: () => JSON.parse(store['mathchin.v1']).profs[id] };
}
function go(c, view) { const app = c.dom.app(); app.innerHTML = ''; globalThis.location.hash = '#' + view; (c.dom.listeners.hashchange || []).forEach(f => f()); return view === 'buddy' ? app.firstChild.innerHTML : app.innerHTML; }
const appClick = (c, ds) => { const t = { dataset: ds, closest: () => t, disabled: false }; c.dom.app()._L.click[0]({ target: t, preventDefault() { } }); };
const roomClick = (c, ds) => c.dom.app().firstChild.onclick({ target: { closest: () => ({ dataset: ds, disabled: false }) } });
const dlgClick = (d, ds) => d._L.click[0]({ target: { closest: () => ({ dataset: ds }) } });
const lastDlg = (c, re) => c.dlgs.filter(d => re.test(d.innerHTML || '')).pop();
// a correct answer that the engine reports as week-active / proven (the engine path itself is covered by goals/engine tests)
function answer(c, extra) { go(c, 'learn'); const E2 = c.MP.E, orig = E2.answer; c.MP.check = () => ({ ok: true }); E2.answer = (...x) => Object.assign(orig(...x), { act: 'ok' }, extra); appClick(c, { a: 'submit' }); E2.answer = orig; }
const NODROP = p => { delete p.pet.inv; };
{ const c = boot('p2x', null, 'home'); answer(c, { weekActive: true }); const calm = lastDlg(c, /Идэвхтэй долоо хоног/);
  ok(calm && calm.innerHTML.includes('>' + S.bunOpen + '<') && calm.innerHTML.includes(S.bunArrived), 'grade 5: the week-active moment offers «Багц нээх» in the same calm dialog');
  const s1 = c.saved().pet; ok(s1.bq.length === 1 && s1.bw === W0 && typeof s1.bq[0].r === 'number', 'the bundle and its seed are saved at once');
  dlgClick(calm, { d: 'bun' }); const bun = lastDlg(c, /d-offs/); ok(!!bun, 'the bundle dialog opens');
  const h = bun.innerHTML; ok((h.match(/class="d-off"/g) || []).length === 3 && h.includes(S.oddsHead) && h.includes(S.fallback) && h.includes(S.pity) && h.includes(S.fairBun) && h.includes('>' + S.later + '<'), 'three cards, the odds, the fallback line, the pity rule, the fairness line and «Дараа»');
  const ods = h.split('<span class="d-od">').slice(1).map(x => x.slice(0, x.indexOf(' %</span>') + 2)); ok(ods.length === 5 && ods.every((x, i) => x.includes('class="tr tr' + i + '"') && x.includes('tmk') && x.includes(D.TIERS[i]) && x.includes(D.ODDS[i] + ' %')), 'each tier in the odds line has its shape, its name and its odds');
  ok(!h.includes('нэг ч зүйл хасагдахгүй') && (h.match(new RegExp(S.pick, 'g')) || []).length === 3 && S.pick === 'Үүнийг авъя' && S.pity === '12 багц тутамд дор хаяж нэг Домогт заавал орно.', 'bundle copy: «Үүнийг авъя», the short pity rule, no «нэг ч зүйл хасагдахгүй»');
  ok(s1.bq[0].o.every(o => !D.item(o[0]) || (h.includes(D.code(o[1])) && h.includes(D.item(o[0]).n))), 'each card shows the item name and its seed code');
  ok(!/<button[^>]*class="d-off"[^>]*>(?:(?!<\/button>).)*<button/.test(h), 'no button inside a card button');
  dlgClick(bun, { d: 'c', i: '2' }); const s2 = c.saved().pet; ok(s2.inv.length === 1 && s2.inv[0].id === s1.bq[0].o[2][0] && !s2.bq.length, 'choosing the third card grants exactly that item');
  const res = lastDlg(c, /Шүүгээнд нэмэгдлээ/); ok(res && res.innerHTML.includes(S.wearNow), 'the result names the item and offers «Одоо өмсгөх»'); dlgClick(res, { d: 'w' }); ok(c.saved().pet.dw.join() === s2.inv[0].id, '«Одоо өмсгөх» wears it');
  answer(c, { weekActive: true }); ok(c.saved().pet.bq.length === 0, 'a second week-active answer in the same week brings no second bundle');
  const room = go(c, 'buddy'); roomClick(c, { r: 'tab', t: 'wear' }); const wr = c.dom.app().firstChild.innerHTML;
  const it0 = D.item(s2.inv[0].id), tile = (wr.match(/<button class="d-it[^"]*"(?:(?!<\/button>).)*<\/button>/) || [''])[0];
  ok(wr.includes(S.invTitle) && tile.includes('data-r="dsheet"') && tile.includes('aria-label="' + it0.n + ', ' + D.TIERS[it0.t] + ', ' + S.wornA + '"') && /^<button[^>]*><span class="d-ic">(?:(?!<\/span><span class="tr).)*<\/span><span class="tr tr\d"><svg class="tmk"[\s\S]*<\/span><b>/.test(tile), 'each Шүүгээ tile is one button named by item, tier and worn state, the tier shape before the name');
  ok(wr.includes('data-r="dflt"') && !wr.includes('data-r="dtrial"') && !wr.includes(S.trial + '<') && wr.includes(S.slots), 'filter chips and the slot rule are shown; no «Ур сорил» button under the tiles');
  roomClick(c, { r: 'dsheet', id: s2.inv[0].id }); const sh = lastDlg(c, /d-sheet|class="d-got/); const sx = sh ? sh.innerHTML : '';
  ok(/class="card pop d-sheet"/.test(sx) && sx.includes('<svg class="pet') && sx.includes(it0.n) && sx.includes('class="tr tr' + it0.t + '"') && sx.includes(D.code(s2.inv[0].s)) && sx.includes('data-d="w"') && sx.includes('>' + S.remove + '<') && sx.includes('data-d="t"'), 'the detail sheet: the pet wearing it, name, tier, code, «Тайлах» and «Ур сорил»');
  dlgClick(sh, { d: 'w' }); ok(!c.saved().pet.dw.length, '«Тайлах» in the sheet takes it off'); ok(room.length > 0, 'the room renders'); }
{ const c = boot('p2x', p => { p.pet.inv = []; }, 'buddy'); roomClick(c, { r: 'tab', t: 'wear' }); const h = c.dom.app().firstChild.innerHTML; ok(h.includes(S.invEmpty) && !h.includes('data-r="dflt"'), 'empty wardrobe: explains how items arrive'); }
{ const c = boot('p3x', null, 'home'); answer(c, { proven: true }); const d = lastDlg(c, new RegExp(S.mastTitle)); ok(d && /class="d-got"/.test(d.innerHTML) && d.innerHTML.includes(S.mastLead), 'grade 7: the mastery drop shows in a calm dialog with the item');
  ok(c.saved().pet.inv.length === 1 && c.saved().pet.dn === 1, 'the mastery item is saved at once and marked new');
  ok(/class="ndot"/.test(c.dom.els['#tabbar'] ? c.dom.els['#tabbar'].innerHTML : ''), 'the pet tab shows a dot while something is new'); go(c, 'buddy'); roomClick(c, { r: 'tab', t: 'wear' }); ok(!('dn' in c.saved().pet), 'opening Шүүгээ clears the new mark'); }
// A mixed review left open on an earlier day is settled by E.mixSettle (home or #mix) and grants the same mastery drop as the
// same-day path (CTO merge fix): the skill becomes Эзэмшсэн, the item is saved and the calm dialog shows it.
for (const view of ['home', 'mix']) { const sid = 'g7_int';
  const c = boot('p3x', p => { p.sk[sid] = { st: 'ok', lv: 3, run: 0, err: 0, n: 9, ok: 9, fails: 0, box: 0, due: T0 + DAY, k: {}, mast: 0, pk: 0.9, nl: 0, okT: T0 - 3 * DAY, w: [] };
    p.mix = { d: globalThis.MP.E.dKey(T0 - DAY), q: [[sid, 3, 0], [sid, 3, 1]], r: [1, 1] }; }, view);
  const d = lastDlg(c, new RegExp(S.mastTitle)), sv = c.saved();
  ok(sv.sk[sid].st === 'mast' && sv.mix && sv.mix.done === true, view + ': the earlier day\'s run is settled and the skill is Эзэмшсэн');
  ok(d && /class="d-got"/.test(d.innerHTML) && sv.pet.inv.length === 1 && sv.pet.dn === 1, view + ': the next-day settle grants the mastery drop and shows it'); }
for (const id of ['p5x', 'p6x']) { const c = boot(id, null, 'home'); const n0 = c.dlgs.length; answer(c, { weekActive: true, proven: true });
  const after = c.dlgs.slice(n0).map(d => d.innerHTML + '|' + d.textContent).join('\n'); ok(!after.includes('d-offs') && !after.includes(S.bunOpen) && !after.includes(S.mastTitle), id + ' (grades 10-12): no bundle or drop modal');
  ok(after.includes(S.mastQuiet), id + ': a short toast says an item was added'); ok(c.saved().pet.bq.length === 1 && c.saved().pet.inv.length === 1, id + ': the bundle waits and the item is kept');
  ok(/class="ndot"/.test(c.dom.els['#tabbar'].innerHTML), id + ': the pet tab shows a dot'); }
for (const role of ['parent', 'teacher']) { const c = boot('p1x', p => { p.pet.inv = [{ id: 'hat_red', s: 427 }]; p.pet.dl = [[W0, 0, 'hat_red', 'b'], [W0, 0, 'tk', 'm']]; p.pet.dr = [3, 1, 0, 0, 0]; }, 'parent', role); const h = go(c, 'parent');
  ok(h.includes('data-a="dsw"') && h.includes(S.pLead) && h.includes(S.fair) && h.includes(S.pity) && h.includes(S.pKeep), role + ': the drop card with switch, rules, fairness line and «worn items stay»');
  ok(/60 %<\/td><td class="num">3 \(75 %\)/.test(h) && /1 %<\/td><td class="num">0 \(0 %\)</.test(h), role + ': published odds next to observed counts');
  ok(h.includes(D.item('hat_red').n) && h.includes(S.src.b) && h.includes(S.token), role + ': the drop log names item, source and token');
  appClick(c, { a: 'dsw' }); ok(c.saved().doff === true && go(c, 'parent').includes(S.swShow), role + ': the switch turns drops off'); }
{ const c = boot('p2x', p => { p.doff = true; p.pet.inv = [{ id: 'hat_red', s: 1 }]; p.pet.dw = ['hat_red']; }, 'home'); answer(c, { weekActive: true, proven: true }); const s = c.saved();
  ok(!('bq' in s.pet) && s.pet.inv.length === 1 && s.pet.dw.join() === 'hat_red', 'switched off: no new drops, owned and worn items stay');
  go(c, 'buddy'); roomClick(c, { r: 'tab', t: 'wear' }); const h = c.dom.app().firstChild.innerHTML; ok(h.includes(S.offNote) && !h.includes('data-r="dsheet"'), 'switched off: the wardrobe section is hidden with a calm note');
  ok(!/class="ndot"/.test(c.dom.els['#tabbar'].innerHTML), 'switched off: no dot'); }
// shop items and drops share slots
{ const c = boot('p2x', p => { p.pet.inv = [{ id: 'hat_red', s: 1 }, { id: 'col_gold', s: 2 }]; p.pet.dw = ['hat_red', 'col_gold']; p.pet.acc = (p.pet.acc || []).concat(['hat', 'gold']); p.pet.wear = (p.pet.wear || []).filter(w => w !== 'hat'); }, 'buddy');
  roomClick(c, { r: 'tab', t: 'wear' }); roomClick(c, { r: 'wear', id: 'hat' }); ok(!c.saved().pet.dw.includes('hat_red') && c.saved().pet.wear.includes('hat'), 'wearing the shop hat takes the drop hat off');
  roomClick(c, { r: 'col', id: 'gold' }); ok(!c.saved().pet.dw.includes('col_gold'), 'choosing a shop colour takes the drop colourway off'); ok(c.saved().pet.inv.length === 2, 'nothing leaves the inventory'); }
// «Ур сорил»: 8 problems from the child's own skills, pass at 6, no side effects
function trial(rightN, id) { const c = boot(id || 'p2x', p => { p.pet.inv = [{ id: 'deel_blue', s: 12 }]; }, 'buddy'); const s0 = c.saved();
  roomClick(c, { r: 'tab', t: 'wear' }); roomClick(c, { r: 'dsheet', id: 'deel_blue' }); const sh = lastDlg(c, /d-sheet/); if (!sh) return { c, s0 }; dlgClick(sh, { d: 't' }); const ask = lastDlg(c, new RegExp(S.trialLead)); if (!ask) return { c, s0 };
  dlgClick(ask, { d: 'go' }); globalThis.location.hash = '#trial'; (c.dom.listeners.hashchange || []).forEach(f => f()); /* the stub location does not fire hashchange */ const first = c.dom.app().innerHTML; let n = 0, shownAns = 0; const ids = new Set();
  for (let i = 0; i < 8; i++) { const h = c.dom.app().innerHTML; if (!h.includes('data-a="submit"')) break; n++; const m = /data-a="tidk"/.test(h); c.MP.check = () => ({ ok: i < rightN }); appClick(c, { a: 'submit' }); const fb = c.dom.app().innerHTML; if (i >= rightN && fb.includes(S.answer)) shownAns++; appClick(c, { a: 'tnext' }); ids.add(m); }
  return { c, s0, ask, first, n, shownAns, end: c.dom.app().innerHTML, s1: c.saved() }; }
{ const r = trial(6); ok(!!r.ask && r.ask.innerHTML.includes(S.trialGo), 'the trial asks first and explains the rule'); ok(r.n === 8 && r.first.includes(S.of(1, 8)), 'eight problems, counted 1 / 8');
  ok(!/data-a="hint"|data-a="ai"/.test(r.first) && /data-a="tidk"/.test(r.first), 'no hints and no AI tutor; «Мэдэхгүй» is there');
  ok(r.shownAns === 2, 'each wrong answer shows the correct answer afterwards'); ok(r.end.includes(S.passT) && r.s1.pet.inv[0].f === 1, '6 of 8: the fancy finish');
  const a = r.s0, b = r.s1; ok(a.pts === b.pts && JSON.stringify(a.sk) === JSON.stringify(b.sk) && a.log.length === b.log.length && a.tot === b.tot, 'no points, no mastery credit, no log entries');
  ok(a.pet.xp === b.pet.xp && a.pet.food === b.pet.food && (a.pet.bf | 0) === (b.pet.bf | 0) && a.pet.hg === b.pet.hg, 'no growth, charge or hunger change');
  const logIds = new Set(a.log.map(l => l.id)); ok(logIds.size > 0, 'the fixture child has practised skills'); }
{ const r = trial(5); ok(r.end.includes(S.failT) && r.end.includes(S.failL(5)) && r.s1.pet.inv.length === 1 && r.s1.pet.inv[0].f === undefined, '5 of 8: nothing gained, nothing lost, retry tomorrow');
  const n0 = r.c.dlgs.length; go(r.c, 'buddy'); roomClick(r.c, { r: 'tab', t: 'wear' }); roomClick(r.c, { r: 'dsheet', id: 'deel_blue' }); const sh = lastDlg(r.c, /d-sheet/);
  ok(sh && sh.innerHTML.includes(S.trialToday) && !sh.innerHTML.includes('data-d="t"'), 'the same day the sheet says when «Ур сорил» is open again, with no button');
  dlgClick(sh, { d: 't' }); ok(!r.c.dlgs.slice(n0).some(d => (d.innerHTML || '').includes(S.trialLead)), 'one attempt per item per day'); }
{ const c = boot('p2x', p => { p.log = []; p.pet.inv = [{ id: 'deel_blue', s: 1 }]; }, 'buddy'); roomClick(c, { r: 'tab', t: 'wear' }); roomClick(c, { r: 'dsheet', id: 'deel_blue' }); dlgClick(lastDlg(c, /d-sheet/), { d: 't' }); ok(!!lastDlg(c, new RegExp(S.noSkills)) && c.saved().pet.inv[0].a === undefined, 'no practised skills yet: a calm note, no attempt used'); }
{ // the trial items come from the child's recently practised skills, at their level
  const c = boot('p2x', null, 'home'), pr = JSON.parse(c.store['mathchin.v1']).profs.p2x, recent = new Set(); for (let i = pr.log.length - 1; i >= 0 && recent.size < 4; i--) if (c.MP.byId[pr.log[i].id]) recent.add(pr.log[i].id);
  const src = appSrc.slice(appSrc.indexOf('function trialItems'), appSrc.indexOf('function trialAsk')); const f = vm.runInThisContext('(function(MP, E, Pet){' + src + ' return trialItems; })')(c.MP, c.MP.E, c.MP.Pet);
  const qs = f(pr); ok(qs.length === 8 && qs.every(q => recent.has(q.id)), 'trial items: 8, all from the last practised skills (' + [...recent].join(',') + ')');
  ok(qs.every(q => q.lv === Math.max(1, Math.min(3, (pr.sk[q.id] && pr.sk[q.id].lv) | 0 || 1))), 'trial items are at the child\'s level for each skill'); ok(new Set(qs.map(q => q.id + q.ix + q.lv)).size >= 6, 'trial items do not repeat one problem'); }
// every view x role renders with drop state present (pending bundles, inventory, worn, log)
{ const VIEWS = ['home', 'learn', 'review', 'challenge', 'path', 'buddy', 'stars', 'month', 'trial', 'result', 'map', 'parent', 'teacher', 'bank', 'admin']; let rendered = 0, thrown = 0;
  const edit = p => { p.pet.inv = D.CAT.slice(0, 20).map((x, i) => ({ id: x.id, s: i * 97, f: i % 2 })); p.pet.dw = ['deel_teal', 'crown_gold', 'aura_orbit_s']; p.pet.bq = [{ w: W0, r: 5, o: [['hat_blue', 1, 0], ['tk', 0, 0], ['wand_purp', 3, 3]] }]; p.pet.dl = [[W0, 3, 'crown_gold', 'm']]; p.pet.tk = 2; p.pet.dn = 1; };
  for (const role of ['student', 'parent', 'teacher']) for (const id of ['p1x', 'p2x', 'p5x']) { const c = boot(id, edit, 'home', role); for (const v of VIEWS) { try { const h = go(c, v); if (h && h.length) rendered++; } catch (e) { thrown++; console.log('throw', role, id, v, e.message); } } }
  ok(thrown === 0 && rendered > 60, 'every view x role renders with drop state present (' + rendered + ' renders, ' + thrown + ' throws)'); }
// HTML from the drop screens is escaped: a hostile pet name and log entry never reach the markup raw
{ const MARK = 'Zq9"><img src=x onerror=alert(1)>'; const c = boot('p2x', p => { p.name = MARK; p.pet.name = MARK; p.pet.dl = [[W0, 0, MARK, 'b']]; p.pet.inv = [{ id: 'hat_red', s: 1 }]; }, 'parent', 'parent');
  const h = go(c, 'parent'); ok(!h.includes('<img src=x'), 'parent drop card escapes the child name and ignores unknown log ids'); }

/* 17. Review fixes (round 2): drops on any week-active answer, a failing drop never breaks the answer, the observed
   odds count what was delivered, monotonic weekly counters, stale dialogs, the trial clock, the colour clash rule */
{ // B6: a real wrong answer (no stubbed E.answer) that makes the week active still brings the bundle
  const c = boot('p2x', p => { const wk = E.ubWeek(T0); p.act = p.act && typeof p.act === 'object' ? p.act : { w: {}, o: 0 }; p.act.w = p.act.w || {}; const wd = (Pet.hDay(T0) + 3) % 7, n = [0, 0, 0, 0, 0, 0, 0];
    [0, 1, 2, 3, 4, 5, 6].filter(i => i !== wd).slice(0, 3).forEach(i => { n[i] = 3; }); p.act.w[wk] = { n, pl: [0, 0, 0, 0, 0, 0, 0], u: 1, ms: 179999.9, c: 0 }; delete p.act.b; delete p.act.l; }, 'home');
  go(c, 'learn'); c.MP.check = () => ({ ok: false }); const DN = Date.now; Date.now = () => DN() + 60000; const E2 = c.MP.E, orig = E2.answer; let wa = null; E2.answer = (...x) => (wa = orig(...x));
  let err = null; try { appClick(c, { a: 'submit' }); } catch (e) { err = e; } E2.answer = orig; Date.now = DN; const pet = c.saved().pet;
  ok((!err || /select is not a function/.test(err.message)) /* the stub DOM has no input.select() on the hint path */ && wa && wa.weekActive === true && !['ok', 'levelup', 'mastered'].includes(wa.act), 'the real engine reports a wrong answer as the week-active one (' + (wa && wa.act) + (err ? ' ' + err.stack.slice(0, 300) : '') + ')');
  ok(Array.isArray(pet.bq) && pet.bq.length === 1 && pet.bw === W0, 'a wrong answer that makes the week active grants the bundle (bq ' + (pet.bq && pet.bq.length) + ', bw ' + pet.bw + ')'); }
{ // G1: a throwing drop module never escapes the answer handler
  const c = boot('p2x', null, 'home'); go(c, 'learn'); const E2 = c.MP.E, orig = E2.answer, n0 = c.saved().log.length; c.MP.check = () => ({ ok: true });
  E2.answer = (...x) => Object.assign(orig(...x), { act: 'ok', weekActive: true }); c.MP.Pet.D.grant = () => { throw new Error('boom'); };
  let err = null; try { appClick(c, { a: 'submit' }); } catch (e) { err = e; } E2.answer = orig;
  const btns = () => (c.dom.els['#btns'] || {}).innerHTML || ''; ok(!err && /data-a="next"/.test(btns()) && c.saved().log.length === n0 + 1, 'a throwing drop grant: submit does not throw, feedback shows and the answer is saved' + (err ? ' (' + err.stack.slice(0, 300) + ')' : ' next ' + /data-a="next"/.test(btns()) + ' log ' + n0 + '->' + c.saved().log.length)); }
{ // fix 3: the observed column counts the tier that was delivered (offered / given), not the tier that was rolled
  const p = mk(), own = D.CAT.slice(0, 65); p.inv = own.map((x, i) => ({ id: x.id, s: i })); const before = [0, 0, 0, 0, 0]; let offered = [0, 0, 0, 0, 0], bad3 = 0;
  for (let w = 0; w < 40; w++) { p.bq = []; delete p.bw; const b = D.grant(p, ctx(T0 + w * WEEK, 1000 + w)); if (!b || !b.o) { bad3++; continue; } b.o.forEach(o => { const it = D.item(o[0]); if (it) offered[it.t]++; }); }
  ok(!bad3 && JSON.stringify(p.dr) === JSON.stringify(offered), 'with 65 of 72 owned the observed counts equal the offered tiers (' + p.dr.join('/') + ' vs ' + offered.join('/') + ')');
  const q = mk(); q.inv = D.CAT.filter(x => x.t === 0).map((x, i) => ({ id: x.id, s: i })); for (let i = 0; i < 3; i++) D.mastery(q, ctx(T0, 50 + i)); const got = q.inv.slice(-3).map(x => D.item(x.id).t), cnt = [0, 0, 0, 0, 0]; got.forEach(t => cnt[t]++);
  ok(JSON.stringify(q.dr) === JSON.stringify(cnt), 'mastery drops tally the tier of the item given (' + q.dr.join('/') + ')'); void before; }
{ // fix 4: the weekly mastery counter only moves forward
  const p = mk(); let n = 0; for (let i = 0; i < 12; i++) if (D.mastery(p, ctx(T0 + (i % 2) * WEEK, 300 + i))) n++;
  ok(n <= 6 && D.mastery(p, ctx(T0, 999)) === null, 'switching the clock between two weeks gives at most 3 a week and no back-week drops (' + n + ')');
  const q = mk(); for (let i = 0; i < 3; i++) D.mastery(q, ctx(T0 + WEEK, 400 + i)); ok(D.mastery(q, ctx(T0, 410)) === null && q.dm.w === W0 + 1, 'a clock moved back cannot reset the counter'); }
{ // fix 4: the trial clock — a stamp in the future (clock moved back) still counts as today's attempt
  const p = mk({ inv: [{ id: 'deel_blue', s: 1, a: Pet.hDay(T0) + 2 }] }); ok(D.trialState(p, 'deel_blue', T0) === 'today' && !D.trialStart(p, 'deel_blue', T0), 'moving the clock back does not give an extra «Ур сорил»');
  const q = mk({ inv: [{ id: 'deel_blue', s: 1, a: Pet.hDay(T0) - 1 }] }); ok(D.trialState(q, 'deel_blue', T0) === 'ok', 'yesterday\'s attempt leaves today open');
  ok(/mem\.sessPid = pid; mem\.sess = \{ n: 0 \}; mem\.meal = \{\}; mem\.trial = null;/.test(appSrc), 'a started trial is forgotten when the child changes'); }
{ // fix 4: choosing checks the bundle, so a stale dialog clicked twice never opens the next bundle
  const p = mk(); D.grant(p, ctx(T0 - 2 * WEEK, 11)); D.grant(p, ctx(T0 - WEEK, 12)); const b0 = p.bq[0], b1 = p.bq[1], C = { now: T0, seed: 5, r: b0.r, w: b0.w };
  ok(!!D.choose(p, 0, C) && D.choose(p, 0, C) === null && p.bq.length === 1 && p.bq[0] === b1 && p.inv.length + (p.tk | 0) === 1, 'choose(r) twice: one item, the next bundle stays unseen');
  const c = boot('p2x', pp => { D.grant(pp.pet, ctx(T0 - 2 * WEEK, 11)); D.grant(pp.pet, ctx(T0 - WEEK, 12)); }, 'buddy'); roomClick(c, { r: 'tab', t: 'wear' }); roomClick(c, { r: 'dbun' }); const bun = lastDlg(c, /d-offs/);
  dlgClick(bun, { d: 'c', i: '0' }); dlgClick(bun, { d: 'c', i: '0' }); const sv = c.saved().pet; ok(sv.bq.length === 1 && sv.inv.length + (sv.tk | 0) === 1, 'the app: a stale bundle dialog clicked twice takes one item only');
  ok(D.icon('hat_red', 3, 0) === D.icon('hat_red', 3, 0) && D.icon('hat_red', 3, 0) !== D.icon('hat_red', 4, 0) && D.icon('hat_red', 3, 1) !== D.icon('hat_red', 3, 0), 'icons are memoised by id, seed and finish');
  // A JSON object can shadow toString/valueOf with non-functions; building the memo key from it must not throw.
  let memoErr = null, memoOut; try { memoOut = D.icon(JSON.parse('{"toString":1,"valueOf":1}'), 1, 0); } catch (e) { memoErr = e; } ok(!memoErr && memoOut === '', 'icon of an id that cannot become a string is empty, not a crash'); }
{ // fix 9: an item that would melt into the body gets a white inner rim; every pair reaches 1.5:1 with the ink outline kept
  const INK = '#1b2a6b', kinds = Object.keys(Pet.KINDS), cols = Object.keys(Pet.COLS).concat(['base']), WORN = D.CAT.filter(x => ['deel', 'hat', 'tack', 'held', 'khee'].includes(x.ty)); let pairs = 0, rimmed = 0, low = [];
  for (const k of kinds) for (const col of cols) { const body = D.surface(k, col); if (!body) continue; for (const it of WORN) for (const sd of [0, 4321]) {
    const c1 = it.ty === 'khee' && it.t >= 3 ? '#f0b429' : D.palette(it.id, sd)[0] /* khee from Домогт up is drawn in gold */, cl = D.clash(c1, body), sv = Pet.view(Object.assign(Pet.newPet(k, 'Т'), { xp: 40, col }), { grade: 7, drops: [[it.id, sd, 0]] }); pairs++;
    const rim = it.ty === 'khee' ? /stroke="#fff" stroke-width="(2|7)"/.test(sv) || /stroke="#fff" stroke-width="[0-9.]+" fill="none" stroke-linecap="round"\/><path/.test(sv) : [...sv.matchAll(/stroke="(#[0-9a-f]{6}|#fff)" stroke-width="([0-9.]+)"/g)].some(m => D.contrast(m[1] === '#fff' ? '#ffffff' : m[1], body) >= 1.5 && (m[2] === '6' || m[2] === '15')); // the 6 px rim on a shape, 9 + 6 around the robot's belt line
    if (cl) rimmed++; if ((cl && !rim) || (!cl && D.contrast(c1, body) < 1.5) || !sv.includes('stroke="' + INK + '"') ) low.push(k + '/' + col + '/' + it.id); } }
  ok(pairs > 2000 && rimmed > 0 && !low.length, 'colour clash: ' + pairs + ' item x colourway pairs reach 1.5:1 or carry the white rim (' + rimmed + ' rimmed)' + (low.length ? ': ' + low.slice(0, 6).join(', ') : ''));
  const blue = Pet.view(Object.assign(Pet.newPet('robot', 'Т'), { xp: 40, col: 'sky' }), { grade: 7, drops: [['deel_blue', 1, 0]] }); ok(D.clash(D.palette('deel_blue', 1)[0], D.surface('robot', 'sky')) === D.clash(D.palette('deel_blue', 1)[0], Pet.COLS.sky.body), 'the clash test reads the robot plate colour'); void blue; }
{ // fix 10 / 11: the fancy finish has a gold outer ring; Домогт a gold inner rim; Тэнгэрийн a two-colour ring behind the pet
  const GOLD = '#f0b429', pv = (id, fz) => Pet.view(Object.assign(Pet.newPet('hurga', 'Т'), { xp: 40 }), { grade: 7, drops: [[id, 1, fz]] });
  const fancyRing = new RegExp('fill="none" stroke="' + GOLD + '" stroke-width="1[0-9.]*" stroke-linejoin="round"');
  ok(['deel', 'hat', 'tack', 'held'].every(ty => D.CAT.filter(x => x.ty === ty).every(x => fancyRing.test(pv(x.id, 1)) && !fancyRing.test(pv(x.id, 0)))), 'every fancy robe, hat, tack and held item has the gold outer ring; the plain one does not');
  ok(D.CAT.filter(x => x.t >= 3 && ['deel', 'hat', 'tack', 'held', 'base'].includes(x.ty)).every(x => pv(x.id, 0).includes('stroke="' + GOLD + '" stroke-width="3"')) && D.CAT.filter(x => x.t <= 2 && ['deel', 'hat', 'tack', 'held'].includes(x.ty)).every(x => !pv(x.id, 0).includes('stroke="' + GOLD + '" stroke-width="3"')), 'Домогт and Тэнгэрийн items carry a gold inner rim that lower tiers do not');
  ok(D.CAT.filter(x => x.t === 4).every(x => /rx="96" ry="78" fill="none"/.test(pv(x.id, 0))) && D.CAT.filter(x => x.t < 4).every(x => !/rx="96" ry="78" fill="none"/.test(pv(x.id, 0))), 'every Тэнгэрийн item, all 8 types, adds the two-colour aura ring');
  const icF = D.icon('deel_blue', 1, 1), icP = D.icon('deel_blue', 1, 0); ok(icF.includes('stroke="' + GOLD + '"') && icF !== icP, 'the fancy tile icon carries the gold ring'); }

/* 16. Rollback: older builds read data saved by this build and keep the drop fields */
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const REVS = ['97bbc55', '32cb7a3', '8e7714e', '402a401'];
function oldBuild(rev) { const names = ['core', 'g-primary', 'g-suuri', 'g-ahlah', 'engine', 'pet']; const src = names.map(f => git('show', rev + ':js/' + f + '.js')); if (src.some(r => r.status !== 0)) return null;
  const store = {}; const c2 = vm.createContext({ console, localStorage: { _s: store, getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] ?? null } });
  vm.runInContext('globalThis.self = globalThis; globalThis.window = globalThis;', c2); src.forEach((r, i) => vm.runInContext(r.stdout, c2, { filename: rev + '-' + i + '.js' })); return { E: vm.runInContext('MP.E', c2), store }; }
const gitOk = git('rev-parse', '--is-inside-work-tree').stdout.trim() === 'true', shallow = git('rev-parse', '--is-shallow-repository').stdout.trim() === 'true', missing = REVS.filter(r => git('cat-file', '-e', r + '^{commit}').status !== 0);
const canRoll = gitOk && !shallow && missing.length === 0; let rolled = 0;
if (!canRoll) { const why = !gitOk ? 'no git work tree' : shallow ? 'shallow clone' : 'revs missing: ' + missing.join(','); console.log('SKIP rollback check (' + why + '); set MATHLAB_ROLLBACK=1 to make this a failure'); ok(process.env.MATHLAB_ROLLBACK !== '1', 'rollback check could not run (' + why + ') and MATHLAB_ROLLBACK=1'); }
else { H.installDeterminism(9, T0); H.installStorage(); delete globalThis.MP; H.loadFiles(H.ENGINE.concat(['pet'])); const E3 = globalThis.MP.E, D3 = globalThis.MP.Pet.D;
  const st = E3.fresh(), pr = E3.newProf('Т', 5, []); pr.pet = Object.assign(globalThis.MP.Pet.newPet('robot', 'Тест'), { xp: 30 }); pr.doff = true; st.profs[pr.id] = pr; st.cur = pr.id;
  D3.grant(pr.pet, ctx(T0, 99)); D3.grant(pr.pet, ctx(T0 + WEEK, 98)); D3.choose(pr.pet, 0, ctx(T0 + WEEK, 1)); D3.mastery(pr.pet, ctx(T0 + WEEK, 3)); pr.pet.inv[0].f = 1; pr.pet.dw = [pr.pet.inv[0].id]; pr.pet.tk = 2; pr.pet.invx = [{ id: 'future_x', s: 3 }];
  E3.save(st); const blob = globalThis.localStorage._s['mathchin.v1'], id = pr.id, want = JSON.stringify(['inv', 'invx', 'bq', 'bw', 'dp', 'dm', 'dr', 'dl', 'dw', 'tk', 'dn'].map(k => pr.pet[k]));
  for (const rev of REVS) { const B = oldBuild(rev); if (!B) { console.log('note: ' + rev + ' not in this clone, skipped'); continue; } B.store['mathchin.v1'] = blob; let s2, err = null; try { s2 = B.E.load(); } catch (e) { err = e; } const a = s2 && s2.profs && s2.profs[id];
    ok(!err && a && !B.E.recovery, rev + ': loads data saved by the new code' + (err ? ' (' + err.message + ')' : '')); if (!a) continue; ok(a.pet && a.pet.xp === 30 && a.pet.name === 'Тест', rev + ': the pet is intact');
    let e2 = null; try { B.E.save(s2); } catch (e) { e2 = e; } ok(!e2, rev + ': re-saves' + (e2 ? ' (' + e2.message + ')' : ''));
    H.installStorage()['mathchin.v1'] = B.store['mathchin.v1']; const back = globalThis.MP.E.load().profs[id];
    ok(back && JSON.stringify(['inv', 'invx', 'bq', 'bw', 'dp', 'dm', 'dr', 'dl', 'dw', 'tk', 'dn'].map(k => back.pet[k])) === want && back.doff === true, rev + ': this build reads the old build\'s save back with every drop field kept'); rolled++; } }
if (canRoll) { ok(rolled === 4, 'rollback checked on all 4 older builds'); console.log(`rollback: ${rolled}/4 older builds (${REVS.join(', ')}) load and re-save data with the drop fields`); }

console.log(`drops: ${total} assertions, ${bad} failed`);
process.exit(bad ? 1 : 0);
