// Хөдөлгүүрийн дүрмийн тест: node test/engine.test.js
global.localStorage = { _s: {}, getItem(k) { return this._s[k] || null; }, setItem(k, v) { this._s[k] = v; } };
const fs = require('fs'), path = require('path'), vm = require('vm'), dir = path.join(__dirname, '..', 'js');
for (const f of ['core', 'g-primary', 'g-suuri', 'g-ahlah', 'engine']) vm.runInThisContext(fs.readFileSync(path.join(dir, f + '.js'), 'utf8'));
const E = MP.E; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('✗', m); } else console.log('✓', m); };
const P = () => { const p = E.newProf('T', 7, []); return p; };
const W = { ok: false }, R = { ok: true };
const it = p => ({ p, tries: 0, help: 0, t0: Date.now() - 9000 });
// 1. Дунд түвшинд 3 алдаа (өөр өөр бодлогод) → Хялбар руу
{ const p = P(); E.start(p, 'g7_eq'); const s = E.S(p, 'g7_eq'); s.lv = 2;
  let a = E.answer(p, it(E.item(p)), W); ok(a.act === 'hint' && s.err === 1, '1 дэх алдаа → зөвлөгөө');
  let i2 = it(E.item(p)); a = E.answer(p, i2, W); ok(a.act === 'hint' && s.err === 2, '2 дахь алдаа (шинэ бодлого) → зөвлөгөө');
  a = E.answer(p, i2, R); ok(a.act === 'ok', 'засаж зөв');
  a = E.answer(p, it(E.item(p)), W); ok(a.act === 'reset' && s.lv === 1 && s.err === 0, '3 дахь алдаа → Хялбар түвшин рүү дахин ачаална');
  ok(E.item(p).lv === 1, 'дараагийн бодлого Хялбар'); }
// 2. Нэг бодлогод 3 алдаа: зөвлөгөө → жишээ → reset
{ const p = P(); E.start(p, 'g7_eq'); const s = E.S(p, 'g7_eq'); s.lv = 3; const x = it(E.item(p));
  const a1 = E.answer(p, x, W), a2 = E.answer(p, x, W), a3 = E.answer(p, x, W);
  ok(a1.act === 'hint' && a2.act === 'example' && a2.ex && a3.act === 'reset' && s.lv === 1, 'нэг бодлого: зөвлөгөө → жишээ → анхдагч руу'); }
// 3. Хялбар түвшинд 3 алдаа → суурь сэдэв рүү, эзэмшвэл буцна
{ const p = P(); E.start(p, 'g7_frac_div'); const s = E.S(p, 'g7_frac_div'); s.lv = 1; const x = it(E.item(p));
  E.answer(p, x, W); E.answer(p, x, W); const a = E.answer(p, x, W);
  ok(a.act === 'reset' && a.down && p.cur === a.down && p.stack[0] === 'g7_frac_div', 'Хялбар дээр 3 алдаа → суурь сэдэв: ' + (a.down && MP.byId[a.down].t));
  ok(p.flags.some(f => f.id === 'g7_frac_div'), 'багшид дохио');
  let last, n = 0; for (let i = 0; i < 30; i++) { last = E.answer(p, it(E.item(p)), R); n++; if (last.act === 'mastered') break; }
  ok(n >= 9, 'суурь сэдвийг эзэмших хамгийн багадаа 9 цэвэр зөв (3 түвшин × 3): ' + n);
  ok(last.act === 'mastered' && last.back === 'g7_frac_div' && p.cur === 'g7_frac_div' && E.S(p, 'g7_frac_div').lv === 1, 'суурийг эзэмшээд үндсэн сэдвийн анхдагч руу буцна'); }
// 4. «Мэдэхгүй» ч алдаа гэж тоологдоно
{ const p = P(); E.start(p, 'g7_eq'); E.S(p, 'g7_eq').lv = 2; const x = it(E.item(p)); E.answer(p, x, { ok: false, idk: true }); E.answer(p, x, { ok: false, idk: true }); const a = E.answer(p, x, { ok: false, idk: true });
  ok(a.act === 'reset', '3 «Мэдэхгүй» → анхдагч'); }
// 5. Дараалсан 2 зөв → түвшин ахина, сарын тоолуур
{ const p = P(); E.start(p, 'g7_eq'); let a = E.answer(p, it(E.item(p)), R); a = E.answer(p, it(E.item(p)), R);
  ok(a.act === 'ok', '2 цэвэр зөв хангалтгүй (эзэмшлийн магадлал + 3 зөв)'); a = E.answer(p, it(E.item(p)), R);
  ok(a.act === 'levelup' && a.lv === 2, '3 цэвэр зөв, pk ≥ 0.95 → Дунд'); ok(E.month(p).n === 3 && p.tot === 3 && p.pts >= 30 + 15, 'сарын тоолуур 3, оноо ' + p.pts);
  const m = E.month(p); ok(m.T === 2400 && m.pace > 0 && m.left >= 1, 'сарын зорилго 2400, өдрийн хурд ' + m.pace); }
// 6. Сорилт: төлөвт нөлөөлөхгүй
{ const p = P(); const c = E.item(p, 'challenge'); ok(c && c.mode === 'challenge' && c.lv === 3, 'сорилтын бодлого Хүнд түвшин'); const a = E.answer(p, it(c), R); ok(a.challenge && p.tot === 1, 'сорилт тоологдоно'); }
// 7. Хуучин өгөгдлийн шилжилт
{ localStorage._s['mathchin.v1'] = JSON.stringify({ v: 1, profs: { a: { id: 'a', name: 'A', gr: 5, sk: {}, log: [{ ok: true, m: 'l' }, { ok: false, m: 'l' }] } }, cur: 'a' });
  const s = E.load(); ok(s.auth && s.set.month === 2400 && s.profs.a.tot === 1 && s.profs.a.cnt, 'хуучин өгөгдөл шинэ бүтэц рүү шилжинэ'); }
// 8. Алдааны дараа pk буурч, илүү олон зөв шаардана
{ const p = P(); E.start(p, 'g7_eq'); E.answer(p, it(E.item(p)), R); E.answer(p, it(E.item(p)), R); const x = it(E.item(p)); E.answer(p, x, W); E.answer(p, x, R);
  let n = 0, a; do { a = E.answer(p, it(E.item(p)), R); n++; } while (a.act !== 'levelup' && n < 10); ok(n >= 3, 'алдсаны дараа дахин 3+ цэвэр зөв: ' + n); }
// 9. 3 алдаа → онолын хичээл, «хагас бодсон» жишээ 2 → 1 → 0
{ const p = P(); E.start(p, 'g7_eq'); E.S(p, 'g7_eq').lv = 2; const x = it(E.item(p)); E.answer(p, x, W); E.answer(p, x, W); const a = E.answer(p, x, W);
  ok(a.lesson === 'g7_eq', '3 алдаа → онолын хичээл'); ok(E.item(p).fade === 2 && E.item(p).fade === 1 && E.item(p).fade === 0, 'хагас бодсон жишээ 2 → 1 → 0'); }
// 10. Хичээлийн жилийн хуваарь
{ const Y = MP.Year, L = Y.list(4); ok(L.length === 28 && L[0].c <= L[L.length - 1].c, '4-р анги 28 сэдэв, кодын дарааллаар');
  const dec = new Date(2026, 11, 11).getTime(); const pl = Y.plan(4, dec); ok(pl.cur >= 8 && pl.cur <= 13, '12/11-нд 4-р анги ~' + (pl.cur + 1) + '-р сэдэв: ' + L[pl.cur].t);
  ok(Y.plan(4, new Date(2026, 8, 3).getTime()).cur === 0 && Y.plan(4, new Date(2026, 6, 10).getTime()).cur === -1 && Y.plan(4, new Date(2027, 4, 30).getTime()).cur === 27, '9-р сарын эхэнд 1-р сэдэв, зун −1, 5-р сарын сүүлд сүүлийн сэдэв');
  E.set.yr = { 4: L[3].id }; ok(Y.plan(4, dec).cur === 3 && Y.plan(4, dec).over, 'багш одоогийн сэдвийг тааруулна'); E.set.yr = {}; }
// 11. Ангийн оношилгоо: өнөөдрийг хүртэлх сэдэв, суурь руу гүнзгийрэх
{ const p = E.newProf('D', 4, []); let q = E.diagStart(p); const n0 = p.dg.q.length, cur = MP.Year.plan(4).cur; ok(n0 === Math.max(cur + 1, 0) || n0 >= 6, 'оношилгоонд ' + n0 + ' сэдэв');
  let steps = 0; while (q && steps++ < 200) { const wrong = q.id === p.dg.q[0].id || MP.byId[q.id].gr < 4; E.diagAnswer(p, q, wrong ? { ok: false, idk: true } : { ok: true }, 20000); q = E.diagNext(p); }
  const r = E.diagFinish(p); const first = r.q[0]; ok(r.map[first.id] === 'gap', 'эхний сэдэв нөхөх'); ok(r.q.some(x => x.why === 'pre' && x.par === first.id), 'нөхөх сэдвийн суурийг шалгасан');
  ok(E.S(p, first.id).st === 'gap' && E.pathList(p)[0].gr <= 4, 'замын эхэнд нөхөх сэдэв');
  const ts = E.timeStats(p); ok(ts.length && ts[0].ms > 0 && E.totalMs(p) > 0, 'сэдэв бүрийн зарцуулсан хугацаа'); }
{ // промо код
  const S0 = E.fresh(), a = E.newProf('А', 4, []), b = E.newProf('Б', 5, []); const now = Date.now();
  const r1 = E.promoNew(S0, { code: 'shine jil', pts: 100 }); ok(r1.promo && r1.promo.code === 'SHINEJIL' && r1.promo.month === E.monthKey(now), 'промо үүсгэх, тухайн сар');
  ok(E.promoNew(S0, { code: 'SHINEJIL', pts: 5 }).err === 'dup', 'давхар код'); ok(E.promoNew(S0, { pts: 0 }).err === 'pts', 'оноо 0 болохгүй');
  const g = E.promoNew(S0, { pts: 30, max: 1 }).promo; ok(/^ML-[2-9A-HJ-NP-Z]{6}$/.test(g.code), 'автомат код');
  const p0 = a.pts || 0; ok(E.promoRedeem(S0, a, ' shinejil ', now).pts === 100 && a.pts === p0 + 100 && a.ptsAll >= 100, 'код ашиглаж оноо авах');
  ok(E.promoRedeem(S0, a, 'SHINEJIL', now).err === 'used', 'нэг хэрэглэгч нэг удаа'); ok(E.promoRedeem(S0, b, 'SHINEJIL', now).ok, 'өөр хэрэглэгч ашиглаж болно');
  ok(E.promoRedeem(S0, a, g.code, now).ok && E.promoRedeem(S0, b, g.code, now).err === 'full', 'хүний тооны хязгаар');
  ok(E.promoRedeem(S0, a, 'BAIHGUI', now).err === 'invalid', 'буруу код');
  E.promoNew(S0, { code: 'NEXT', pts: 10, month: E.monthKey(now + 40 * 864e5) }); ok(E.promoRedeem(S0, a, 'NEXT', now).err === 'early', 'ирэх сарын код эрт');
  ok(E.promoRedeem(S0, a, 'NEXT', now + 40 * 864e5).ok, 'тэр сард нь ажиллана'); ok(E.promoRedeem(S0, b, 'SHINEJIL', now + 40 * 864e5).err !== undefined, 'хугацаа дууссан/ашигласан');
  const c2 = E.newProf('В', 3, []); ok(E.promoRedeem(S0, c2, 'SHINEJIL', now + 40 * 864e5).err === 'expired', 'өнгөрсөн сарын код'); }
console.log(bad ? `АЛДАА ${bad}` : 'БҮГД ЗӨВ'); process.exit(bad ? 1 : 0);
