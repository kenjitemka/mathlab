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
  let last; for (let i = 0; i < 6; i++) last = E.answer(p, it(E.item(p)), R);
  ok(last.act === 'mastered' && last.back === 'g7_frac_div' && p.cur === 'g7_frac_div' && E.S(p, 'g7_frac_div').lv === 1, 'суурийг эзэмшээд үндсэн сэдвийн анхдагч руу буцна'); }
// 4. «Мэдэхгүй» ч алдаа гэж тоологдоно
{ const p = P(); E.start(p, 'g7_eq'); E.S(p, 'g7_eq').lv = 2; const x = it(E.item(p)); E.answer(p, x, { ok: false, idk: true }); E.answer(p, x, { ok: false, idk: true }); const a = E.answer(p, x, { ok: false, idk: true });
  ok(a.act === 'reset', '3 «Мэдэхгүй» → анхдагч'); }
// 5. Дараалсан 2 зөв → түвшин ахина, сарын тоолуур
{ const p = P(); E.start(p, 'g7_eq'); let a = E.answer(p, it(E.item(p)), R); a = E.answer(p, it(E.item(p)), R);
  ok(a.act === 'levelup' && a.lv === 2, '2 цэвэр зөв → Дунд'); ok(E.month(p).n === 2 && p.tot === 2, 'сарын тоолуур 2');
  const m = E.month(p); ok(m.T === 2400 && m.pace > 0 && m.left >= 1, 'сарын зорилго 2400, өдрийн хурд ' + m.pace); }
// 6. Сорилт: төлөвт нөлөөлөхгүй
{ const p = P(); const c = E.item(p, 'challenge'); ok(c && c.mode === 'challenge' && c.lv === 3, 'сорилтын бодлого Хүнд түвшин'); const a = E.answer(p, it(c), R); ok(a.challenge && p.tot === 1, 'сорилт тоологдоно'); }
// 7. Хуучин өгөгдлийн шилжилт
{ localStorage._s['mathchin.v1'] = JSON.stringify({ v: 1, profs: { a: { id: 'a', name: 'A', gr: 5, sk: {}, log: [{ ok: true, m: 'l' }, { ok: false, m: 'l' }] } }, cur: 'a' });
  const s = E.load(); ok(s.auth && s.set.month === 2400 && s.profs.a.tot === 1 && s.profs.a.cnt, 'хуучин өгөгдөл шинэ бүтэц рүү шилжинэ'); }
console.log(bad ? `АЛДАА ${bad}` : 'БҮГД ЗӨВ'); process.exit(bad ? 1 : 0);
