/* Mathlab — тамагочи (бүх ангид) ба 7+ ангийн «мэдлэгийн одон орон».
   Зарчим: шагнал нь хичээл зүтгэлийг харуулна. Оноо, амттан зөвхөн бодлого бодож цуглуулна; тоглоом тоглох эрхийг оноогоор авна.
   Амьтан хэзээ ч өлсөж үхэхгүй, гуниглахгүй — удаан ирэхгүй бол зүгээр л унтаж хүлээнэ (айдас, гэм буруугийн мэдрэмжгүй). */
(function () {
'use strict';
const MP = globalThis.MP;
const Pet = MP.Pet = {};
Pet.KINDS = {
  robot: { n: 'Робот', d: 'Ухаалаг робот — машин болдог', food: 'цэнэг', eat: 'Цэнэглэх' },
  hiimori: { n: 'Хийморь', d: 'Далавчтай хийморийн хүлэг — нисдэг', food: 'өвс', eat: 'Хооллох' },
  botgo: { n: 'Ботго', d: 'Тэмээний ботго', food: 'ногоо', eat: 'Хооллох' },
  unaga: { n: 'Унага', d: 'Морины унага', food: 'өвс', eat: 'Хооллох' },
  hurga: { n: 'Хурга', d: 'Хонины хурга', food: 'өвс', eat: 'Хооллох' },
  irves: { n: 'Ирвэс', d: 'Ирвэсний бамбарууш', food: 'амттан', eat: 'Хооллох' }
};
Pet.STAGES = [[0, 'Нялх'], [10, 'Бяцхан'], [60, 'Хөгжилтэй'], [200, 'Өсвөр'], [500, 'Хүчирхэг'], [1000, 'Том'], [2000, 'Аварга']];
const BOTST = ['Хайрцагтай', 'Бяцхан бот', 'Туслах бот', 'Ухаалаг бот', 'Хүчит бот', 'Баатар бот', 'Аварга бот'];
Pet.stage = xp => { let s = 0; Pet.STAGES.forEach((x, i) => { if (xp >= x[0]) s = i; }); return s; };
Pet.next = xp => { const s = Pet.stage(xp); return s < Pet.STAGES.length - 1 ? Pet.STAGES[s + 1][0] : null; };
Pet.stageName = (pet, s) => (pet && pet.kind === 'robot' ? BOTST : Pet.STAGES.map(x => x[1]))[s == null ? Pet.stage(pet.xp) : s];
Pet.ACC = [['scarf', 'Улаан ороолт'], ['bell', 'Алтан хонх'], ['hat', 'Монгол малгай'], ['medal', 'Медаль'], ['glasses', 'Нүдний шил'], ['cape', 'Хөх нөмрөг'], ['flower', 'Цэцгийн хэлхээ'], ['crown', 'Аваргын титэм']];
Pet.STEP = 300;
Pet.GAME = 30; // нэг тоглоом = 30 оноо
/* ---------- дэлгүүр: оноогоор авна ---------- */
Pet.SHOP = [
  ['wear', 'scarf', 'Улаан ороолт', 60], ['wear', 'flower', 'Цэцгийн хэлхээ', 70], ['wear', 'glasses', 'Нүдний шил', 80], ['wear', 'bell', 'Алтан хонх', 90],
  ['wear', 'hat', 'Монгол малгай', 120], ['wear', 'cape', 'Хөх нөмрөг', 140], ['wear', 'medal', 'Медаль', 150], ['wear', 'deel', 'Хээтэй хөнжил', 180], ['wear', 'crown', 'Аваргын титэм', 300],
  ['col', 'gold', 'Алтан шар', 40], ['col', 'sky', 'Цэнхэр', 40], ['col', 'rose', 'Ягаан', 40], ['col', 'mint', 'Ногоовтор', 40], ['col', 'night', 'Шөнийн хөх', 50], ['col', 'snow', 'Цасан цагаан', 50],
  ['bot', 'head2', 'Антентай толгой', 80], ['bot', 'arm2', 'Хүчтэй гар', 100], ['bot', 'body2', 'Төмөр хуяг', 150], ['bot', 'shield', 'Хээтэй бамбай', 160], ['bot', 'sword', 'Гэрэлт сэлэм', 200],
  ['bot', 'head3', 'Баатрын дуулга', 220], ['bot', 'jet', 'Тийрэлтэт гутал', 240], ['bot', 'arm3', 'Лазер гар', 260], ['bot', 'body3', 'Алтан хуяг', 350], ['bot', 'car', 'Машин болох чадвар', 300],
  ['hm', 'mane', 'Солонгон дэл', 120], ['hm', 'saddle', 'Монгол эмээл', 160], ['hm', 'wing2', 'Том далавч', 200], ['hm', 'fly', 'Нисэх чадвар', 300],
  ['bg', 'gobi', 'Говь', 100], ['bg', 'nuur', 'Хөвсгөл нуур', 120], ['bg', 'naadam', 'Наадам', 150], ['bg', 'space', 'Сансар', 200]
];
Pet.CATS = { wear: 'Хувцас, чимэг', col: 'Өнгө', bot: 'Роботын эд анги', hm: 'Хүлгийн хэрэгсэл', bg: 'Дэвсгэр' };
Pet.item = id => Pet.SHOP.find(x => x[1] === id);
Pet.forKind = (cat, kind) => cat === 'bot' ? kind === 'robot' : cat === 'hm' ? kind === 'hiimori' : true;
Pet.newPet = (kind, name) => ({ kind, name: String(name || Pet.KINDS[kind].n).slice(0, 20), xp: 0, food: 0, acc: [], wear: [], born: Date.now(), fed: 0, col: 'base', bg: 'tal', joy: 70, jt: Date.now(), car: false, fly: false, best: {} });
/* Repair a pet in place without ever throwing. A healthy pet is left untouched. kind must be a known key (an unknown one is
   kept in `kindRaw` and the pet is shown as a lamb; once a build knows `kindRaw`, the original kind comes back); numbers are coerced; inventory keeps every string id, including ids this
   build does not sell (they are ignored when drawing). fx.n counts repairs (optional, used by E.normProf). */
Pet.fix = (pet, fx) => {
  fx = fx || { n: 0 }; if (!pet || typeof pet !== 'object' || Array.isArray(pet)) return pet;
  try {
    const own = k => Object.prototype.hasOwnProperty.call(pet, k), fin = x => typeof x === 'number' && isFinite(x);
    ['__proto__', 'constructor', 'prototype'].forEach(k => { if (own(k)) { delete pet[k]; fx.n++; } });
    const known = k => typeof k === 'string' && Object.prototype.hasOwnProperty.call(Pet.KINDS, k);
    if (pet.kindRaw !== undefined && known(pet.kindRaw)) { pet.kind = pet.kindRaw; delete pet.kindRaw; fx.n++; } // this build knows the kind again
    if (!known(pet.kind)) { if (pet.kindRaw === undefined) pet.kindRaw = pet.kind; pet.kind = 'hurga'; fx.n++; }
    if (typeof pet.name !== 'string') { pet.name = fin(pet.name) ? String(pet.name) : Pet.KINDS[pet.kind].n; fx.n++; } else if (pet.name.length > 20) { pet.name = pet.name.slice(0, 20); fx.n++; }
    const num = (k, d, keep) => { const v = pet[k]; if (v === undefined) { if (!keep) pet[k] = d; return; } if (fin(v) && v >= 0) return; const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; pet[k] = isFinite(n) && n >= 0 ? n : d; fx.n++; };
    num('xp', 0); num('food', 0); num('fed', 0, true); num('born', 0, true);
    ['acc', 'wear'].forEach(k => { const v = pet[k]; if (!Array.isArray(v)) { if (v !== undefined) fx.n++; pet[k] = []; return; } const o = v.filter(x => typeof x === 'string'); if (o.length !== v.length) { pet[k] = o; fx.n++; } });
    if (typeof pet.col !== 'string' || !pet.col) { if (pet.col !== undefined) fx.n++; pet.col = 'base'; }
    if (typeof pet.bg !== 'string' || !pet.bg) { if (pet.bg !== undefined) fx.n++; pet.bg = 'tal'; }
    if (pet.joy == null) { pet.joy = 70; pet.jt = Date.now(); } else if (!fin(pet.joy)) { const n = Number(pet.joy); pet.joy = isFinite(n) ? n : 70; fx.n++; }
    if (pet.jt !== undefined && !fin(pet.jt)) { const n = Number(pet.jt); pet.jt = isFinite(n) ? n : Date.now(); fx.n++; }
    if (pet.hs !== undefined && typeof pet.hs !== 'boolean') { pet.hs = false; fx.n++; } // only a real true counts
    ['car', 'fly', 'nap'].forEach(k => { if (pet[k] !== undefined && typeof pet[k] !== 'boolean') { pet[k] = !!pet[k]; fx.n++; } });
    // Step 15 hunger fields (all optional; absent = default, and an absent field is never written by a repair).
    // hg meter 0..3, bf borts held 0..5 (clamped); hd / ha / hw are Ulaanbaatar day numbers (a hostile value is dropped).
    [['hg', 3], ['bf', 5]].forEach(([k, hi]) => { const v = pet[k]; if (v === undefined) return; const n = fin(v) ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
      if (!isFinite(n)) { delete pet[k]; fx.n++; return; } const c = Math.max(0, Math.min(hi, Math.round(n))); if (c !== v) { pet[k] = c; fx.n++; } });
    ['hd', 'ha', 'hw'].forEach(k => { const v = pet[k]; if (v === undefined) return; const n = fin(v) ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
      if (!isFinite(n) || n < 0 || n > Pet.H.MAXDAY) { delete pet[k]; fx.n++; return; } const c = Math.floor(n); if (c !== v) { pet[k] = c; fx.n++; } });
    if (!pet.best || typeof pet.best !== 'object' || Array.isArray(pet.best)) { if (pet.best !== undefined) fx.n++; pet.best = {}; }
    Object.keys(pet.best).forEach(k => { const v = pet.best[k]; if (['__proto__', 'constructor', 'prototype'].includes(k)) { delete pet.best[k]; fx.n++; return; } if (fin(v)) return; const n = Number(v); if (typeof v === 'string' && v.trim() !== '' && isFinite(n)) pet.best[k] = n; else delete pet.best[k]; fx.n++; });
  } catch (e) { fx.n++; }
  return pet;
};
Pet.has = (pet, id) => pet.acc.includes(id) || (id === 'car' && pet.kind === 'robot' && Pet.stage(pet.xp) >= 3) || (id === 'fly' && pet.kind === 'hiimori' && Pet.stage(pet.xp) >= 3);
/* баяр: өдөрт 8 оноогоор аажмаар буурна, гэхдээ хэзээ ч 25-аас доош орохгүй (гуниглахгүй) */
Pet.joy = pet => Math.max(25, Math.min(100, Math.round((pet.joy == null ? 70 : pet.joy) - (Date.now() - (pet.jt || Date.now())) / 864e5 * 8)));
Pet.addJoy = (pet, n) => { pet.joy = Math.min(100, Pet.joy(pet) + n); pet.jt = Date.now(); };
Pet.night = d => { const h = (d || new Date()).getHours(); return h >= 21 || h < 6; };
Pet.mood = (pet, last) => (Pet.night() || (Date.now() - (last || 0) > 2 * 864e5 && Date.now() - (pet.fed || 0) > 2 * 864e5) ? 'sleep' : 'idle');

/* ---------- Step 15: hunger and feeding ----------
   Two separate things: the feed button pours «цэнэг» (pet.food, +1 per solved problem) into growth as before and never touches
   the belly; the «Борц өгөх» button spends one борц (pet.bf, +1 per practice session of >= 10 problems, at most 5) to lift the
   hunger meter (pet.hg, 0..3) by one and changes nothing else.
   Hunger never touches xp, stage, joy, items or points: at 0 the pet only LOOKS hungry. Fully active for grades 3-6 (asks once a
   day), grades 7-9 keep the meter and the look but the pet never asks, grades 10-12 and any profile with hoff have none of it. */
Pet.H = { MAX: 3, BORTS: 5, AWAY: 7, MAXDAY: 100000, SESS: 10 };
Pet.hDay = t => Math.floor((t + 288e5) / 864e5); // Asia/Ulaanbaatar calendar day number (UTC+8, no DST)
Pet.hOn = (gr, hide) => hide !== true && typeof gr === 'number' && gr <= 9;
Pet.hAsks = (gr, hide) => Pet.hOn(gr, hide) && gr <= 6;
const hInt = (v, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(hi, Math.round(v))) : d);
Pet.hg = pet => hInt(pet && pet.hg, Pet.H.MAX, Pet.H.MAX); // a pet that never stored a meter is full
Pet.bf = pet => hInt(pet && pet.bf, Pet.H.BORTS, 0);
// The first open of an Ulaanbaatar day lowers the meter by one (never below 0); days away cost nothing. A clock set back
// changes nothing; a clock set forward costs at most one dot per distinct day opened. Returns true when the pet changed.
Pet.hTouch = (pet, o) => {
  if (!pet || !Pet.hOn(o.gr, o.hide)) return false; const today = Pet.hDay(o.now); if (!isFinite(today)) return false;
  if (pet.hd === undefined) { pet.hd = today; return true; }
  let ch = false; if (pet.ha !== undefined && pet.ha > today + 30) { delete pet.ha; ch = true; } if (pet.hw !== undefined && pet.hw > today + 30) { delete pet.hw; ch = true; } // a clock once set far ahead
  if (pet.hd > today + 30) { pet.hd = today; return true; }
  if (today <= pet.hd) return ch;
  const gap = today - pet.hd; pet.hd = today; pet.hg = Math.max(0, Pet.hg(pet) - 1);
  if (gap >= Pet.H.AWAY && (pet.hw === undefined || today - pet.hw >= Pet.H.AWAY)) { pet.hs = true; pet.hw = today; } // found asleep, welcomed at most once per week
  return true;
};
// Waking by tap after a long absence: one free борц, once (hs is cleared by the same tap).
Pet.hWake = pet => { if (!pet || pet.hs !== true) return false; pet.hs = false; pet.bf = Math.min(Pet.H.BORTS, Pet.bf(pet) + 1); return true; };
Pet.hEarn = (pet, o) => { if (!pet || !Pet.hOn(o.gr, o.hide) || Pet.bf(pet) >= Pet.H.BORTS) return false; pet.bf = Pet.bf(pet) + 1; return true; };
Pet.hCanFeed = (pet, o) => !!pet && Pet.hOn(o.gr, o.hide) && Pet.hg(pet) < Pet.H.MAX && Pet.bf(pet) > 0;
Pet.hFeed = (pet, o) => { if (!Pet.hCanFeed(pet, o)) return false; pet.bf = Pet.bf(pet) - 1; pet.hg = Pet.hg(pet) + 1; return true; };
Pet.hAskDue = (pet, o) => !!pet && Pet.hAsks(o.gr, o.hide) && Pet.hg(pet) <= 1 && pet.hs !== true && !Pet.night(new Date(o.now)) && (pet.ha === undefined || pet.ha < Pet.hDay(o.now));
Pet.hAsked = (pet, o) => { pet.ha = Pet.hDay(o.now); };
// 'sleep' (found asleep after a long absence), 'hungry' (meter 0) or null (look as usual).
Pet.hLook = (pet, o) => (!pet || !Pet.hOn(o.gr, o.hide) ? null : pet.hs === true ? 'sleep' : Pet.hg(pet) === 0 ? 'hungry' : null);
// Counts one solved problem into a practice session (ss lives in memory only): a session is a run of solves with no gap over 30 minutes.
// Returns true exactly on the 10th problem of a session that has not been paid yet.
Pet.sessSolve = (ss, t, pid) => {
  if (!ss.at || ss.pid !== pid || t - ss.at > 18e5 || t < ss.at - 18e5) { ss.n = 0; ss.paid = false; } ss.pid = pid; ss.at = t; ss.n = (ss.n || 0) + 1;
  if (ss.n >= Pet.H.SESS && !ss.paid) { ss.paid = true; return true; } return false;
};
// All hunger copy lives here (first person, warm, no blame). Food word: «борц».
Pet.HS = {
  ask: 'Гэдэс маань өлслөө. Нэг борц өгөх үү?', yes: 'Өгье', no: 'Дараа', none: '10 бодлого бодвол нэг борц олно.', ok: 'За',
  thanks: 'Баярлалаа! Гэдэс маань жаахан дүүрлээ.', hungry: 'Гэдэс маань өлсөж байна. Нэг борц өгвөл баярлана!', asleep: 'Зззз… Намайг товшиж сэрээгээрэй.',
  wake: 'Би чамайг санасан!', wakeBtn: 'Сэрээх', earned: 'Нэг борц олдлоо!', full: 'Гэдэс дүүрэн', give: 'Борц өгөх',
  meter: n => 'Гэдэс: ' + n + ' / 3', title: 'Гэдэс', sw: 'Гэдсийн хэмжүүр', swOff: 'Гэдсийг харуулах', swHide: 'Гэдсийг нуух'
};
// Three small borts; a filled one is a solid shape, an empty one is hollow (no warning colour). n is clamped, so no stored text reaches markup.
Object.freeze(Pet.HS);
Pet.meterHTML = n => { const v = hInt(n, 3, 3); let d = ''; for (let i = 0; i < 3; i++) d += '<i class="' + (i < v ? 'on' : 'off') + '"></i>'; return '<span class="hg" role="img" aria-label="' + Pet.HS.meter(v) + '">' + d + '</span>'; };

/* ---------- монгол ёс заншил, сайхан үг ---------- */
Pet.SAY = {
  ёс: ['Ээж аавдаа тусалъя! Өнөөдөр аяга таваг угаалцаад үзээрэй.', 'Эмээ өвөөдөө цай аягалж, хоёр гараараа барьж өгдөг нь монгол ёс.', 'Гэрт орохдоо босго гишгэдэггүй. Энэ бол манай сайхан ёс.',
    'Ахыгаа хүндэлж, дүүгээ хайрлах нь монгол хүний чанар.', 'Ахмад хүнтэй уулзахдаа эхэлж мэндлээрэй.', 'Хоолоо идээд «Баярлалаа» гэж хэлдэг.', 'Ус бол үнэтэй. Усаа хэмнэж, гол горхио цэвэр байлгая.',
    'Мал амьтанд энэрэнгүй хандъя. Тэд ч бас бидэнтэй адил мэдэрдэг.', 'Багшдаа мэндлээд, хичээлдээ анхааралтай сууя.', 'Монгол хэл, бичгээ сайн сурч, эх орноо хайрлая.',
    'Найздаа тусалж, сайхан үг хэлье. Сайхан үг сэтгэл дулаацуулдаг.', 'Аав ээждээ «Би чамд хайртай» гэж хэлээрэй. Тэд маш их баярлана.', 'Хогоо хогийн саванд хийж, байгаль дэлхийгээ цэвэр байлгая.',
    'Үгэндээ хүрдэг хүүхэд итгэл хүлээдэг.', 'Өглөө эрт босож, нар мандахыг угтвал өдөр сайхан эхэлдэг.'],
  хичээл: ['Хичээлээ хийгээд мундаг хүн болъё!', 'Алдах нь сурах замын нэг хэсэг. Дахиад оролдъё!', 'Бодлого бүр чамайг улам ухаалаг болгож байна.', 'Чи өчигдрөөс илүү сайн болсон байна!',
    'Хэцүү бодлогыг алхам алхмаар бодвол амархан болдог.', 'Би чамаар бахархаж байна!', 'Хамтдаа дахиад хэдэн бодлого бодох уу?'],
  эрүүл: ['Ус уугаарай. Тархи ч усаар цэнэглэгддэг.', 'Хоолныхоо өмнө гараа угааарай.', 'Гадаа гарч жаахан гүйгээд ирэх үү?', 'Нүдээ амраая: цонхоор хол хараад 20 тоолоорой.'],
  баяр: ['Ёооо! Чамтай тоглох ямар хөгжилтэй юм бэ!', 'Би чамд хайртай!', 'Хамгийн сайн найз минь!', 'Гоё байна! Дахиад!'],
  шөнө: ['Оройтлоо. Одоо унтаарай, би ч ядарлаа. Маргааш хамт бодлого бодъё!', 'Сайхан амраарай. Сайн унтсан хүүхдийн тархи маргааш илүү хурдан боддог.', 'Шүдээ угаагаад унтаарай. Сайхан зүүдлээрэй!']
};
Pet.say = cat => { const L = Pet.SAY[cat] || Pet.SAY.ёс; return L[Math.floor(Math.random() * L.length)]; };
Pet.sayAny = () => { const r = Math.random(); return Pet.say(r < .5 ? 'ёс' : r < .8 ? 'хичээл' : 'эрүүл'); };

/* ---------- art: direction C «Бэхэн наалт», cute variant ----------
   Navy ink outline, flat two-tone fills, white sticker keyline, baby proportions in every growth form. Ported from the
   designer's reference (scratchpad mockups/pet-style-reference-c.js, called with cute: true).
   Contract kept for callers: root <svg class="pet …" viewBox="0 0 220 200"> starting with exactly "<svg ", ground at
   y≈176, inline paint only (games draw it to a canvas), CSS hooks pe-all pe-body pe-head pe-eye pe-z wing wheel lamp
   flame laser sword heart blinker, root classes sleep is-car is-fly. New: pet-c, m-<mood>, still, pe-key (white
   keyline), pe-lid (closed eyes, carry their own stroke), pe-bub, pe-chew, pe-food, pe-crumb.
   Safety: every attribute value comes from these tables or a number; saved strings are only compared, never printed. */
Pet.COLS = { gold: { body: '#f2c14e', dark: '#b8860b', light: '#ffe39a' }, sky: { body: '#7cc4f2', dark: '#2f6fd6', light: '#bfe3fb' }, rose: { body: '#f6a5c0', dark: '#d14b7a', light: '#fcd3e1' },
  mint: { body: '#8fdcc0', dark: '#2e9e7a', light: '#c8f1e2' }, night: { body: '#6a6fb0', dark: '#2b2d5e', light: '#9ea2dc' }, snow: { body: '#fbfbff', dark: '#9aa0b5', light: '#ffffff' } };
const INK = '#1b2a6b', RED = '#e0353a', YEL = '#ffc53d', PINK = '#ff8fa3', GOLD = '#f0b429', BLUE = '#2f6fd6', GRN = '#3fae5a';
const PAL = {
  botgo: { body: '#dfa468', dark: '#b97a3c', light: '#f6dcb4' },
  robot: { body: '#7db4ff', dark: '#2f6fd6', light: '#deebff' },
  unaga: { body: '#de9a62', dark: '#86492a', light: '#fbe3c6' },
  hurga: { body: '#fdf8ee', dark: '#7a5a50', light: '#ffffff' },
  irves: { body: '#edf0f6', dark: '#707a92', light: '#ffffff' },
  hiimori: { body: '#f4f0ff', dark: '#8f78dc', light: '#ffffff' }
};
const COLS = Pet.COLS;
const f = n => +(+n).toFixed(1);
const mix = (a, b, k) => typeof a === 'number' ? (b == null ? a : +(a + (b - a) * k).toFixed(1)) : Array.isArray(a) ? a.map((x, i) => mix(x, b ? b[i] : null, k)) : a;
/* Linear interpolation between N key tables; an integer t returns that table exactly */
const tblN = (TBL, t) => { const n = TBL.length - 1; t = Math.max(0, Math.min(n, +t || 0)); if (t === Math.floor(t)) return Object.assign({}, TBL[t]); const i = Math.floor(t), k = t - i, a = TBL[i], b = TBL[i + 1], r = {}; for (const key in a) r[key] = mix(a[key], b[key], k); return r; };
const h2 = h => { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
const mixHex = (a, b, k) => '#' + h2(a).map((v, i) => Math.round(v + (h2(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
const rng = seed => { let a = (seed | 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hash = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/* ---------- age: grade -> growth form (4) and in-between t (10 steps) ---------- */
const FORMS = ['Төл', 'Залуу', 'Өсвөр', 'Боловсорсон'];
const GRADE_T = { 3: 0, 4: .4, 5: 1, 6: 1.4, 7: 2, 8: 2.3, 9: 2.6, 10: 3, 11: 3, 12: 3 };
const formOfGrade = g => g <= 4 ? 0 : g <= 6 ? 1 : g <= 9 ? 2 : 3;
const STAGE7_GRADE = [3, 4, 5, 6, 7, 9, 10]; // stored stage 0..6 -> grade, used only when the grade is unknown
function age(o) {
  if (o.t != null) { const t = Math.max(0, Math.min(3, +o.t)); return { g: null, t, F: t >= 3 ? 3 : Math.floor(t + 1e-9), polish: 0 }; }
  let g = o.grade; if (g == null && o.stage7 != null) g = STAGE7_GRADE[Math.max(0, Math.min(6, o.stage7 | 0))]; if (g == null && o.form != null) g = [3, 5, 7, 10][o.form]; if (g == null) g = 5;
  g = Math.max(3, Math.min(12, Math.round(+g) || 5)); return { g, t: GRADE_T[g], F: formOfGrade(g), polish: Math.max(0, g - 10) };
}

/* ---------- small glyphs ---------- */
const spark = (x, y, r, fill, extra) => { const q = r * .24; return `<path d="M${f(x)} ${f(y - r)}Q${f(x + q)} ${f(y - q)} ${f(x + r)} ${f(y)}Q${f(x + q)} ${f(y + q)} ${f(x)} ${f(y + r)}Q${f(x - q)} ${f(y + q)} ${f(x - r)} ${f(y)}Q${f(x - q)} ${f(y - q)} ${f(x)} ${f(y - r)}z" fill="${fill}" ${extra || ""}/>`; };
const heart = (x, y, k, fill, extra) => `<path transform="translate(${f(x)} ${f(y)}) scale(${k})" d="M0 6C-9 0-8-8-3-8-1-8 0-6.5 0-5.5 0-6.5 1-8 3-8 8-8 9 0 0 6z" fill="${fill}" ${extra || ''}/>`;
// zzz has a fixed colour: currentColor turns black when games draw the SVG to a canvas
const ZZZ = '#7f8fc4';
const zzz = (x, y, col) => `<g class="pe-z" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M${f(x)} ${f(y)}h9l-9 10h9"/><path d="M${f(x + 14)} ${f(y - 16)}h6l-6 7h6" stroke-width="2.4"/></g>`;
const ulzii = (x, y, k, col, sw) => `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${col}" stroke-width="${sw || 2}" stroke-linejoin="round"><path d="M0-10 10 0 0 10-10 0z"/><path d="M-6-2-2-6 6 2 2 6z"/><path d="M6-2 2-6-6 2-2 6z"/></g>`;
const hatShapes = (x, y, k) => ({
  crown: `M${f(x - 19 * k)} ${f(y + 5 * k)}C${f(x - 17 * k)} ${f(y - 16 * k)} ${f(x - 6 * k)} ${f(y - 24 * k)} ${f(x)} ${f(y - 27 * k)}C${f(x + 6 * k)} ${f(y - 24 * k)} ${f(x + 17 * k)} ${f(y - 16 * k)} ${f(x + 19 * k)} ${f(y + 5 * k)}z`,
  brim: `M${f(x - 28 * k)} ${f(y + 1 * k)}Q${f(x)} ${f(y + 10 * k)} ${f(x + 28 * k)} ${f(y + 1 * k)}L${f(x + 24 * k)} ${f(y + 13 * k)}Q${f(x)} ${f(y + 21 * k)} ${f(x - 24 * k)} ${f(y + 13 * k)}z`,
  knot: [f(x), f(y - 29 * k), f(5 * k)],
  band: `M${f(x - 16 * k)} ${f(y - 6 * k)}Q${f(x)} ${f(y + 1 * k)} ${f(x + 16 * k)} ${f(y - 6 * k)}`
});
/* ================= kitC: white keyline -> ink outline -> flat fill ================= */
function kitC(W, K) {
  const sh = (tag, attrs, fill) => ({
    w: `<${tag} ${attrs} fill="#fff" stroke="#fff" stroke-width="${2 * (W + K)}" stroke-linejoin="round"/>`,
    i: `<${tag} ${attrs} fill="${INK}" stroke="${INK}" stroke-width="${2 * W}" stroke-linejoin="round"/>`,
    f: `<${tag} ${attrs} fill="${fill}"/>`
  });
  const ln = (d, w, col) => {
    const b = `<path d="${d}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
    return { w: `${b} stroke="#fff" stroke-width="${w + 2 * (W + K)}"/>`, i: `${b} stroke="${INK}" stroke-width="${w + 2 * W}"/>`, f: `${b} stroke="${col}" stroke-width="${w}"/>` };
  };
  const raw = s => ({ w: '', i: '', f: s });
  const out = layers => {
    layers = layers.filter(Boolean);
    const g = (l, s) => l.tf ? `<g transform="${l.tf}">${l.cls ? `<g class="${l.cls}">${s}</g>` : s}</g>` : (l.cls ? `<g class="${l.cls}">${s}</g>` : s);
    return (K ? `<g class="pe-key">${layers.map(l => l.tf ? `<g transform="${l.tf}">${l.parts.map(p => p.w).join('')}</g>` : l.parts.map(p => p.w).join('')).join('')}</g>` : '') +
      layers.map(l => g(l, l.parts.map(p => p.i).join('') + l.parts.map(p => p.f).join('') + (l.det || ''))).join('');
  };
  return { sh, ln, raw, out };
}
const el = (cx, cy, rx, ry, rot) => `cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}"` + (rot ? ` transform="rotate(${rot} ${f(cx)} ${f(cy)})"` : '');
const rc = (x, y, w, h, r) => `x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(r)}"`;

/* ================= faces ================= */
/* (x,y) centre of the eye line, k scale. st: {gap, ink, lash, sclera, line, bo (blush opacity), bl (blush size)} */
function faceInk(x, y, k, mood, st) {
  const e = st.gap * k, ink = st.ink, sw = f(Math.max(2.2, 2.8 * k)), lc = st.line || ink, scl = st.sclera; let s = '';
  const open = (ex, big, up) => `<g class="pe-eye">${scl ? `<ellipse cx="${f(ex)}" cy="${f(y)}" rx="${f(7.9 * k)}" ry="${f(9.3 * k)}" fill="#fff"/>` : ''}<ellipse cx="${f(ex)}" cy="${f(y - (up ? 1.6 * k : 0))}" rx="${f((scl ? 5.6 : 6.2) * k)}" ry="${f((scl ? 7 : 7.8) * k)}" fill="${ink}"/><circle cx="${f(ex - 1.8 * k)}" cy="${f(y - (up ? 4.8 : 2.8) * k)}" r="${f((big ? 3 : 2.5) * k)}" fill="#fff"/><circle cx="${f(ex + 2.2 * k)}" cy="${f(y + (up ? 1.2 : 3) * k)}" r="${f(1.2 * k)}" fill="#fff" opacity=".8"/></g>`;
  const arc = (ex, up) => `<path class="pe-lid" d="M${f(ex - 6.5 * k)} ${f(y + (up ? 2 : -1) * k)}q${f(6.5 * k)} ${f((up ? -8 : 7) * k)} ${f(13 * k)} 0" fill="none" stroke="${lc}" stroke-width="${sw}" stroke-linecap="round"/>`;
  const lash = (ex, d) => st.lash ? `<path d="M${f(ex + d * 5.5 * k)} ${f(y - 6 * k)}l${f(d * 4 * k)} ${f(-3.5 * k)}M${f(ex + d * 7 * k)} ${f(y - 2.5 * k)}l${f(d * 4.5 * k)} ${f(-1.5 * k)}" stroke="${lc}" stroke-width="${f(2 * k)}" stroke-linecap="round" fill="none"/>` : '';
  const shut = mood === 'happy' || mood === 'eat';
  if (shut) s += arc(x - e, true) + arc(x + e, true);
  else if (mood === 'sleep') s += arc(x - e, false) + arc(x + e, false);
  else s += open(x - e, mood === 'cheer' || mood === 'hungry', mood === 'hungry') + open(x + e, mood === 'cheer' || mood === 'hungry', mood === 'hungry');
  if (!shut) s += lash(x - e, -1) + lash(x + e, 1);
  if (mood === 'cheer') s += `<path d="M${f(x - e - 7 * k)} ${f(y - 12 * k)}q${f(5 * k)} ${f(-5 * k)} ${f(11 * k)} ${f(-3.5 * k)}M${f(x + e + 7 * k)} ${f(y - 12 * k)}q${f(-5 * k)} ${f(-5 * k)} ${f(-11 * k)} ${f(-3.5 * k)}" stroke="${lc}" stroke-width="${f(2.2 * k)}" stroke-linecap="round" fill="none"/>`;
  /* hungry: symmetric raised brows (hopeful, never sad) */
  if (mood === 'hungry') s += [-1, 1].map(d => `<path d="M${f(x + d * e - 5.5 * k)} ${f(y - 13.5 * k)}q${f(5.5 * k)} ${f(-4.5 * k)} ${f(11 * k)} 0" stroke="${lc}" stroke-width="${f(2.2 * k)}" stroke-linecap="round" fill="none"/>`).join('');
  const bl = st.bl || 1, bo = shut ? .8 : (st.bo || .55), puff = mood === 'eat' ? 1.25 : 1;
  s += `<ellipse cx="${f(x - e - 5 * k)}" cy="${f(y + 12 * k)}" rx="${f(6 * k * bl * puff)}" ry="${f(3.8 * k * bl * puff)}" fill="${PINK}" opacity="${bo}"/><ellipse cx="${f(x + e + 5 * k)}" cy="${f(y + 12 * k)}" rx="${f(6 * k * bl * puff)}" ry="${f(3.8 * k * bl * puff)}" fill="${PINK}" opacity="${bo}"/>`;
  return s;
}
const oMouth = (x, y, k, ink) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(3.2 * k)}" ry="${f(3.8 * k)}" fill="#7a2233" stroke="${ink}" stroke-width="${f(Math.max(1.8, 2.2 * k))}"/><ellipse cx="${f(x)}" cy="${f(y + 1.6 * k)}" rx="${f(1.8 * k)}" ry="${f(1.3 * k)}" fill="#ff7b8f"/>`;
const chew = (x, y, k, ink) => `<path class="pe-chew" d="M${f(x - 6 * k)} ${f(y)}q${f(3 * k)} ${f(3.5 * k)} ${f(6 * k)} 0q${f(3 * k)} ${f(3.5 * k)} ${f(6 * k)} 0" stroke="${ink}" stroke-width="${f(Math.max(2, 2.4 * k))}" stroke-linecap="round" fill="none"/>`;
/* camel mouth (approved) + hungry / eating */
function camelMouth(x, y, k, mood, ink) {
  const sw = f(Math.max(2, 2.5 * k));
  let s = `<path d="M${f(x - 5.5 * k)} ${f(y - 5 * k)}l${f(1.5 * k)} ${f(2.5 * k)}M${f(x + 5.5 * k)} ${f(y - 5 * k)}l${f(-1.5 * k)} ${f(2.5 * k)}" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>`;
  if (mood === 'happy') s += `<path d="M${f(x - 7 * k)} ${f(y + 1 * k)}q${f(7 * k)} ${f(3 * k)} ${f(14 * k)} 0q${f(-1 * k)} ${f(10 * k)} ${f(-7 * k)} ${f(10 * k)}q${f(-6 * k)} 0 ${f(-7 * k)} ${f(-10 * k)}z" fill="#7a2233" stroke="${ink}" stroke-width="${sw}" stroke-linejoin="round"/><ellipse cx="${f(x)}" cy="${f(y + 8.5 * k)}" rx="${f(3.6 * k)}" ry="${f(2.4 * k)}" fill="#ff7b8f"/>`;
  else if (mood === 'sleep') s += `<path d="M${f(x - 4 * k)} ${f(y + 3 * k)}q${f(4 * k)} ${f(3 * k)} ${f(8 * k)} 0" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>`;
  else if (mood === 'hungry') s += oMouth(x, y + 5 * k, k, ink);
  else if (mood === 'eat') s += chew(x, y + 3 * k, k * 1.2, ink);
  else s += `<path d="M${f(x - 8 * k)} ${f(y + 1.5 * k)}q${f(4 * k)} ${f(5.5 * k)} ${f(8 * k)} 0q${f(4 * k)} ${f(5.5 * k)} ${f(8 * k)} 0" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  return s;
}
/* small mouth (unaga, hurga, irves, hiimori): style 'cat' | 'smile' */
function smallMouth(x, y, k, mood, style) {
  const sw = f(Math.max(2, 2.4 * k));
  if (mood === 'happy') return `<path d="M${f(x - 5.5 * k)} ${f(y)}q${f(5.5 * k)} ${f(2.4 * k)} ${f(11 * k)} 0q${f(-1 * k)} ${f(8 * k)} ${f(-5.5 * k)} ${f(8 * k)}q${f(-4.5 * k)} 0 ${f(-5.5 * k)} ${f(-8 * k)}z" fill="#7a2233" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/><ellipse cx="${f(x)}" cy="${f(y + 5.6 * k)}" rx="${f(2.8 * k)}" ry="${f(1.9 * k)}" fill="#ff7b8f"/>`;
  if (mood === 'sleep') return `<path d="M${f(x - 3 * k)} ${f(y + 2 * k)}q${f(3 * k)} ${f(2.4 * k)} ${f(6 * k)} 0" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>`;
  if (mood === 'hungry') return oMouth(x, y + 3 * k, k * .9, INK);
  if (mood === 'eat') return chew(x, y + 1 * k, k, INK);
  if (style === 'cat') return `<path d="M${f(x - 6 * k)} ${f(y)}q${f(3 * k)} ${f(4 * k)} ${f(6 * k)} 0q${f(3 * k)} ${f(4 * k)} ${f(6 * k)} 0" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  return `<path d="M${f(x - 4.5 * k)} ${f(y)}q${f(4.5 * k)} ${f(4.5 * k)} ${f(9 * k)} 0" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>`;
}

/* ================= food, bowl, thought bubble ================= */
/* (x,y) centre, k scale, rot rotation. Returns kitC parts, so food gets the same outline as other layers */
function foodLayer(K, id, x, y, k, rot, cls) {
  const { sh, ln } = K, P = [], tf = `translate(${f(x)} ${f(y)})${rot ? ` rotate(${rot})` : ''} scale(${f(k * 100) / 100})`; let det = '';
  if (id === 'ovs') { // grass bundle
    [[-13, -15, '#4fae3f'], [-5, -20, '#69c44f'], [4, -21, '#4fae3f'], [12, -14, '#69c44f'], [0, -12, '#8fd968']].forEach(([dx, dy, col]) => P.push(ln(`M0 12Q${f(dx * .3)} 0 ${dx} ${dy}`, 5, col)));
    P.push(sh('rect', rc(-8, 3, 16, 7, 3.5), YEL)); det = `<path d="M-5 6.5h10" stroke="#c98a00" stroke-width="1.6" stroke-linecap="round"/>`;
  } else if (id === 'borts') { // borts: three tied strips of dried meat
    [[-7, -8], [0, 0], [-4, 8]].forEach(([dx, dy], i) => P.push(sh('rect', `x="${-16 + dx}" y="${-4.5 + dy}" width="32" height="9" rx="4.5" transform="rotate(${[-8, 4, -3][i]} ${dx} ${dy})"`, ['#9c4a2f', '#b45a37', '#8a3f28'][i])));
    P.push(sh('rect', rc(-3, -15, 6, 29, 3), '#efd9ae')); det = `<path d="M-17-9h8M-10 1h9M6 0h7M-14 9h6" stroke="#d98a63" stroke-width="1.6" stroke-linecap="round"/>`;
  } else if (id === 'battery') { // battery
    P.push(sh('rect', rc(-5, -21, 10, 6, 2), '#c9d3e0'), sh('rect', rc(-11.5, -17, 23, 34, 7), '#5fd08a'));
    det = `<rect ${rc(-7.5, 1, 15, 12, 3)} fill="#2f9e63" opacity=".45"/><path d="M2-11-5 2h5l-3 9 8-12h-5z" fill="${YEL}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
  } else if (id === 'bowl') { // empty bowl with a blue band
    P.push(sh('path', 'd="M-24 0H24Q24 18 0 19Q-24 18-24 0z"', '#d99a5b'), sh('ellipse', el(0, 0, 24, 5.5), '#8a5a2b'));
    det = `<path d="M-21.5 7.5Q0 12 21.5 7.5" stroke="${BLUE}" stroke-width="3.2" fill="none"/><path d="M-15 9.6h3M-5 10.9h3M5 10.9h3M14 9.6h3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  return { parts: P, det, tf, cls };
}
const foodOf = kind => kind === 'robot' ? 'battery' : kind === 'irves' ? 'borts' : 'ovs';
/* outlined thought bubble with the food inside */
function bubble(x, y, id) {
  const K = kitC(2, 0);
  return `<g class="pe-bub"><circle cx="${f(x + 16)}" cy="${f(y + 28)}" r="3.2" fill="#fff" stroke="${INK}" stroke-width="2.2"/><circle cx="${f(x + 10)}" cy="${f(y + 21)}" r="5" fill="#fff" stroke="${INK}" stroke-width="2.2"/><circle cx="${f(x)}" cy="${f(y)}" r="15" fill="#fff" stroke="${INK}" stroke-width="2.6"/>${K.out([foodLayer(K, id, x, y + 1, .5)])}</g>`;
}

/* ================= wearables: each one is a layer, so it gets the outline ================= */
const HEADWEAR = ['hat', 'crown', 'head3'];
const hasHeadwear = w => HEADWEAR.some(x => w.includes(x));
/* A: {hx, hy, hr, top, tf, nk:[x,y], body:{bx,by,brx,bry}, back:[x,y], eyes:[[x,y],[x,y],r], foot:[x], kind} */
function wearBody(K, A, W, L) {
  const { sh, ln } = K, { bx, by, brx, bry } = A.body, cloth = (col, trim, lining, short) => {
    const x1 = bx - brx * (short ? .05 : .62), x2 = bx + brx * (short ? .62 : .46), yT = by - bry * .52, yB = by + bry * (short ? .28 : .5), mid = (x1 + x2) / 2;
    const d = `M${f(x1)} ${f(yT)}Q${f(mid)} ${f(by - bry * 1.25)} ${f(x2)} ${f(yT)}L${f(x2 - 3)} ${f(yB)}Q${f(mid)} ${f(yB + bry * .32)} ${f(x1 + 3)} ${f(yB)}Z`;
    const hem = `M${f(x1 + 4)} ${f(yB - 4)}Q${f(mid)} ${f(yB + bry * .32 - 4)} ${f(x2 - 6)} ${f(yB - 4)}`;
    return { parts: [sh('path', `d="${d}"`, col)], det: `<path d="${hem}" stroke="${trim}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="${hem}" stroke="${lining}" stroke-width="1.8" fill="none" stroke-dasharray="3 4"/>` + (short ? '' : ulzii(f(mid), f(by - bry * .22), bry / 30, trim, 2.2)) };
  };
  if (W.includes('cape')) { const x1 = bx - brx * .55, x2 = bx + brx * .72, yT = by - bry * .95, d = `M${f(x2)} ${f(yT - bry * .25)}Q${f(bx)} ${f(yT - bry * .45)} ${f(x1)} ${f(yT + bry * .2)}Q${f(x1 - 6)} ${f(by + bry * .35)} ${f(x1 + 4)} ${f(by + bry * .55)}Q${f(bx)} ${f(by + bry * .2)} ${f(x2 - 2)} ${f(by + bry * .2)}Z`;
    L.push({ parts: [sh('path', `d="${d}"`, BLUE), sh('circle', `cx="${f(x2)}" cy="${f(yT - bry * .22)}" r="5"`, YEL)], det: `<path d="M${f(x1 + 6)} ${f(by + bry * .42)}Q${f(bx)} ${f(by + bry * .08)} ${f(x2 - 6)} ${f(by + bry * .08)}" stroke="${YEL}" stroke-width="3" fill="none" stroke-linecap="round"/>` }); }
  if (W.includes('deel')) L.push(cloth('#2f6fd6', YEL, RED));
  if (W.includes('saddle') && A.kind !== 'robot') {
    const k = bry / 26, sx = A.back[0], sy = A.back[1];
    L.push({ parts: [sh('rect', rc(sx - 21 * k, sy - 3 * k, 42 * k, 22 * k, 7 * k), BLUE), ln(`M${f(sx)} ${f(sy + 6 * k)}V${f(sy + 30 * k)}`, 2.5, '#6b4423'), sh('rect', rc(sx - 5 * k, sy + 29 * k, 10 * k, 6 * k, 2.5), YEL),
      sh('path', `d="M${f(sx - 17 * k)} ${f(sy + 3 * k)}Q${f(sx - 20 * k)} ${f(sy - 15 * k)} ${f(sx - 11 * k)} ${f(sy - 13 * k)}Q${f(sx)} ${f(sy - 3 * k)} ${f(sx + 11 * k)} ${f(sy - 13 * k)}Q${f(sx + 20 * k)} ${f(sy - 15 * k)} ${f(sx + 17 * k)} ${f(sy + 3 * k)}Z"`, RED)],
      det: `<path d="M${f(sx - 17 * k)} ${f(sy + 14 * k)}h${f(34 * k)}" stroke="${YEL}" stroke-width="2" stroke-dasharray="4 3"/>` + [-9, 0, 9].map(d => `<circle cx="${f(sx + d * k)}" cy="${f(sy - (d ? 4 : 1) * k)}" r="${f(2.1 * k)}" fill="${YEL}"/>`).join('') });
  }
}
function wearNeck(K, A, W, L) {
  const { sh, ln } = K, [x, y] = A.nk, r = A.hr * 1.15;
  if (W.includes('scarf')) L.push({ parts: [sh('path', `d="M${f(x - r * .2)} ${f(y + 2)}l${f(-r * .2)} ${f(r * .55)}l${f(r * .28)} ${f(-r * .08)}l${f(r * .08)} ${f(-r * .45)}z"`, '#c22a2f'), sh('ellipse', el(x, y, r * .52, r * .2, -10), RED)], det: `<path d="M${f(x - r * .4)} ${f(y + 1)}q${f(r * .4)} ${f(r * .12)} ${f(r * .8)} ${f(-r * .1)}" stroke="${YEL}" stroke-width="2" fill="none" stroke-dasharray="3 3"/>` });
  if (W.includes('bell')) { const bx = x + r * .05, by = y + r * .18, b = r * .16; L.push({ parts: [sh('rect', rc(x - r * .4, y - 3, r * .8, 6, 3), '#6b4423'), sh('path', `d="M${f(bx - b)} ${f(by + b * 1.5)}Q${f(bx - b)} ${f(by - b * .2)} ${f(bx)} ${f(by - b * .2)}Q${f(bx + b)} ${f(by - b * .2)} ${f(bx + b)} ${f(by + b * 1.5)}Z"`, YEL)], det: `<circle cx="${f(bx)}" cy="${f(by + b * 1.5)}" r="${f(b * .3)}" fill="#8a5a00"/>` }); }
  if (W.includes('medal')) { const mx = x - r * .05, my = y + r * .42; L.push({ parts: [ln(`M${f(x - r * .3)} ${f(y - 2)}L${f(mx)} ${f(my)}L${f(x + r * .25)} ${f(y - 2)}`, 4.5, BLUE), sh('circle', `cx="${f(mx)}" cy="${f(my)}" r="${f(r * .17)}"`, YEL)], det: spark(mx, my, r * .09, '#c98a00') }); }
}
function wearHead(K, A, W, L, skipHat) {
  const { sh } = K, { hx, top, hr, tf } = A, k = hr / 42;
  if (W.includes('hat') && !skipHat) { const H = hatShapes(hx, top - 1, k); L.push({ parts: [sh('path', `d="${H.crown}"`, RED), sh('path', `d="${H.brim}"`, '#24306e'), sh('circle', `cx="${H.knot[0]}" cy="${H.knot[1]}" r="${H.knot[2]}"`, YEL)], det: `<path d="${H.band}" stroke="${YEL}" stroke-width="3" fill="none" stroke-linecap="round"/>`, tf }); }
  if (W.includes('crown')) { const y = top + 2; L.push({ parts: [sh('path', `d="M${f(hx - 18 * k)} ${f(y + 4 * k)}L${f(hx - 21 * k)} ${f(y - 17 * k)}L${f(hx - 9 * k)} ${f(y - 7 * k)}L${f(hx)} ${f(y - 22 * k)}L${f(hx + 9 * k)} ${f(y - 7 * k)}L${f(hx + 21 * k)} ${f(y - 17 * k)}L${f(hx + 18 * k)} ${f(y + 4 * k)}Z"`, YEL)], det: `<path d="M${f(hx - 17 * k)} ${f(y - 1 * k)}h${f(34 * k)}" stroke="#c98a00" stroke-width="2.4"/><circle cx="${f(hx)}" cy="${f(y - 6 * k)}" r="${f(3.4 * k)}" fill="${RED}"/><circle cx="${f(hx - 11 * k)}" cy="${f(y - 4 * k)}" r="${f(2.3 * k)}" fill="${BLUE}"/><circle cx="${f(hx + 11 * k)}" cy="${f(y - 4 * k)}" r="${f(2.3 * k)}" fill="${BLUE}"/>`, tf }); }
  if (W.includes('flower')) { const cols = [PINK, YEL, '#fff', '#8fd3ff', PINK, YEL, '#fff'], P = [], hy = A.hy; let det = ''; for (let i = 0; i < 7; i++) { const a = (-155 + i * 21.7) * Math.PI / 180, x = hx + Math.cos(a) * hr * .9, y = hy + Math.sin(a) * hr * .8; P.push(sh('circle', `cx="${f(x)}" cy="${f(y)}" r="${f(hr * .15)}"`, cols[i])); det += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(hr * .05)}" fill="${i % 2 ? '#e0353a' : '#c98a00'}"/>`; } L.push({ parts: P, det, tf }); }
  if (W.includes('glasses') && A.eyes) { const [[x1, y1], [x2], r] = A.eyes, rim = A.kind === 'robot' ? YEL : INK; L.push({ parts: [], det: `<g fill="#bfe3fb" fill-opacity=".35" stroke="${rim}" stroke-width="2.8"><circle cx="${f(x1)}" cy="${f(y1)}" r="${f(r)}"/><circle cx="${f(x2)}" cy="${f(y1)}" r="${f(r)}"/></g><path d="M${f(x1 + r)} ${f(y1 - 1)}q${f((x2 - x1 - 2 * r) / 2)} -4 ${f(x2 - x1 - 2 * r)} 0" stroke="${rim}" stroke-width="2.6" fill="none"/>`, tf }); }
}
const sealDet = (x, y, k) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(8 * k)}" fill="${GOLD}" stroke="${INK}" stroke-width="1.8"/>` + ulzii(f(x), f(y), f(.45 * k), INK, 2.6);
/* ================= botgo: approved, plus the cute variant (o.cute) ================= */
const BOT4 = [
  { hx: 124, hy: 108, hr: 41, bx: 78, by: 148, brx: 36, bry: 23, hump: 12, lw: 13 },
  { hx: 136, hy: 86, hr: 37, bx: 84, by: 131, brx: 45, bry: 27, hump: 16, lw: 13 },
  { hx: 140, hy: 74, hr: 35.5, bx: 85, by: 124.5, brx: 48.5, bry: 29, hump: 18, lw: 13.5 },
  { hx: 144, hy: 62, hr: 34, bx: 86, by: 118, brx: 52, bry: 31, hump: 20, lw: 14 }
];
function botgoC(o) {
  const K = kitC(o.W || 4, o.key === false ? 0 : 5), { sh, ln, out } = K, c = o.c, m = o.mood, F = o.F, s = F === 0 ? 0 : F === 3 ? 2 : 1, G = 182, W = o.wear || [];
  let { hx, hy, hr, bx, by, brx, bry, hump, lw } = tblN(BOT4, o.t); const sleep = m === 'sleep', hoof = o.polish > 1 ? GOLD : '#6b4423';
  if (o.cute) { hr *= 1.17; hy += hr * .1; bry *= 1.08; brx *= .93; by += 5; lw *= 1.2; hump *= 1.1; }
  if (sleep) { by = G - bry + 2; hx = bx + brx + hr * .42; hy = G - hr * .84; }
  if (o.cute && sleep) hx = Math.min(hx, 194 - hr);
  const dy = m === 'happy' ? -8 : 0, L = [];
  const legTop = by + bry * .35;
  const leg = (x, col, tf) => { const p = [sh('rect', rc(x - lw / 2, legTop, lw, G - 4 - legTop, lw / 2), col), sh('rect', rc(x - lw / 2 - 2.5, G - 10, lw + 5, 10, 5), hoof)]; return tf ? { parts: p, tf } : { parts: p }; };
  const fx1 = bx - brx * .52, fx2 = bx + brx * .56;
  L.push({ parts: [ln(`M${f(bx - brx * .9)} ${f(by - 4)}q${-14} ${2} ${-13} ${18}`, 5, c.dark), sh('ellipse', el(bx - brx * .9 - 13, by + 17, 5, 7), c.dark)] });
  const liftA = m === 'cheer' ? -24 : m === 'hungry' ? -14 : 0;
  if (!sleep) { L.push(leg(fx1 + 11, c.dark)); L.push(leg(fx2 + 11, c.dark, liftA ? `rotate(${liftA} ${f(fx2 + 11)} ${f(legTop + 4)})` : '')); }
  const body = [sh('ellipse', el(bx - brx * .4, by - bry * .78, hump * 1.05, hump * 1.2), c.body), sh('ellipse', el(bx + brx * .2, by - bry * .86, hump * 1.05, hump * 1.2), c.body), sh('ellipse', el(bx, by, brx, bry), c.body)];
  let bdet = `<ellipse ${el(bx - 2, by + bry * .5, brx * .78, bry * .42)} fill="${c.dark}" opacity=".28"/>` +
    [[-.4, -.78], [.2, -.86]].map(([a, b]) => `<path d="M${f(bx + brx * a - hump * .5)} ${f(by + bry * b - hump * .75)}q${f(hump * .5)} ${f(-hump * .45)} ${f(hump)} 0" stroke="${c.light}" stroke-width="3" stroke-linecap="round" fill="none"/>`).join('');
  bdet += markings('botgo', o.seed, { bx, by, brx, bry }, c) + (o.polish ? sealDet(bx - brx * .55, by + bry * .05, bry / 30) : '');
  L.push({ parts: body, det: bdet, cls: 'pe-body' });
  const A = { kind: 'botgo', hx, hy, hr, top: hy - hr * .86, body: { bx, by, brx, bry }, back: [bx - brx * .1, by - bry * .98], nk: [hx - hr * .3, hy + hr * .8], foot: fx2, lw };
  wearBody(K, A, W, L);
  if (!sleep) { L.push(leg(fx1, c.body)); L.push(leg(fx2, c.body)); }
  else L.push({ parts: [sh('ellipse', el(bx - brx * .5, G - 5, 13, 6), c.body), sh('ellipse', el(bx + brx * .3, G - 5, 13, 6), c.body)] });
  if (s > 0 && !sleep) {
    const nd = `M${f(bx + brx * .66)} ${f(by - bry * .1)}Q${f(bx + brx * 1.02)} ${f(by - bry * .5)} ${f(hx - 5)} ${f(hy + hr * .45)}`;
    const np = [ln(nd, s === 2 ? 25 : 23, c.body)];
    if (s === 2) [[.86, .28, 8], [1.02, -.06, 7.5], [1.1, -.42, 6.5]].forEach(([a, b, r]) => np.unshift(sh('circle', `cx="${f(bx + brx * a + 6)}" cy="${f(by + bry * b)}" r="${r}"`, c.dark)));
    if (F === 2) [[.92, .12, 6], [1.06, -.24, 5.5]].forEach(([a, b, r]) => np.unshift(sh('circle', `cx="${f(bx + brx * a + 6)}" cy="${f(by + bry * b)}" r="${r}"`, c.dark)));
    L.push({ parts: np });
  }
  wearNeck(K, A, W, L);
  const tilt = m === 'cheer' ? `rotate(-7 ${hx} ${f(hy + hr * .6)})` : m === 'hungry' ? 'translate(0 -3)' : '';
  const hat = hasHeadwear(W), top = hy - hr * .86;
  const head = [
    sh('ellipse', el(hx - hr * .95, hy - hr * .3, 7.5, 12, -62), c.body), sh('ellipse', el(hx + hr * .95, hy - hr * .3, 7.5, 12, 62), c.body),
    sh('ellipse', el(hx, hy, hr, hr * .86), c.body), sh('ellipse', el(hx, hy + hr * .5, hr * .52, hr * .37), c.light)];
  if (!hat) head.unshift(sh('circle', `cx="${f(hx - 9)}" cy="${f(top + 5)}" r="8.5"`, c.dark), sh('circle', `cx="${f(hx + 2)}" cy="${f(top + 1)}" r="10.5"`, c.dark), sh('circle', `cx="${f(hx + 12)}" cy="${f(top + 6)}" r="7.5"`, c.dark));
  const k = hr / 38, ek = o.cute ? k * 1.14 : k, ey = o.cute ? hy + hr * .04 : hy - hr * .02, gap = o.cute ? 16.2 : 17.5;
  let hdet = `<ellipse ${el(hx - hr * .95, hy - hr * .3, 3.5, 7, -62)} fill="${PINK}" opacity=".7"/><ellipse ${el(hx + hr * .95, hy - hr * .3, 3.5, 7, 62)} fill="${PINK}" opacity=".7"/>` +
    `<path d="M${f(hx - hr * .62)} ${f(hy - hr * .58)}q${f(hr * .3)} ${f(-hr * .2)} ${f(hr * .62)} ${f(-hr * .16)}" stroke="${c.light}" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".9"/>` +
    faceInk(hx, ey, ek, m, o.cute ? { gap, ink: INK, lash: true, bo: .72, bl: 1.1 } : { gap: 17.5, ink: INK, lash: true }) + camelMouth(hx, hy + hr * .5, k, m, INK);
  /* cute variant: a small felt flower in the tuft */
  if (o.cute && !hat) hdet += `<g transform="translate(${f(hx + 14)} ${f(top + 2)})">${[0, 72, 144, 216, 288].map(a => `<circle cx="${f(Math.cos(a * Math.PI / 180) * 4.6)}" cy="${f(Math.sin(a * Math.PI / 180) * 4.6)}" r="3.6" fill="#fff" stroke="${INK}" stroke-width="1.6"/>`).join('')}<circle r="3" fill="${YEL}" stroke="${INK}" stroke-width="1.6"/></g>`;
  L.push({ parts: head, det: hdet, tf: tilt, cls: 'pe-head' });
  A.tf = tilt; A.eyes = [[hx - gap * ek, ey], [hx + gap * ek, ey], 9.5 * ek];
  wearHead(K, A, W, L);
  if (m === 'eat') L.push(foodLayer(K, 'ovs', hx + hr * .1, hy + hr * .72, hr / 44, 80, 'pe-food'));
  if (m === 'hungry') L.push(foodLayer(K, 'bowl', Math.min(178, hx + hr * .4), G - 9, .85));
  let fx = '';
  if (m === 'happy') fx = spark(hx + hr + 8, hy - hr * .7, 9, YEL, `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`) + spark(hx - hr - 4, hy - hr * .95, 6, YEL, `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`) + spark(bx - brx * .7, by - bry - hump - 12, 5, '#fff', `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`);
  if (m === 'cheer') fx = heart(hx + hr + 6, hy - hr * .75, 1.5, RED, `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"`);
  if (sleep) fx = zzz(Math.min(176, hx + hr * .5), hy - hr - 8, ZZZ);
  if (m === 'hungry') fx = bubble(Math.max(20, hx - hr - 10), Math.max(18, hy - hr - 14), 'ovs');
  if (m === 'eat') fx = crumbs(hx + hr * .45, hy + hr * .95);
  const sw = brx + (sleep ? 34 : 24);
  return (o.noShadow ? '' : `<ellipse cx="${f(bx + (sleep ? 22 : 14))}" cy="184" rx="${f(sw * (dy ? .8 : 1))}" ry="6" fill="${INK}" opacity=".13"/>`) + `${dy ? `<g transform="translate(0 ${dy})">` : ''}<g class="pe-all">${out(L)}</g>${dy ? '</g>' : ''}${fx}`;
}
const crumbs = (x, y) => `<g class="pe-crumb">${spark(x + 10, y - 22, 5, YEL, `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"`)}<circle cx="${f(x + 4)}" cy="${f(y + 4)}" r="2.2" fill="#69c44f" stroke="${INK}" stroke-width="1.4"/><circle cx="${f(x + 12)}" cy="${f(y + 12)}" r="1.8" fill="#69c44f" stroke="${INK}" stroke-width="1.4"/></g>`;

/* per-pet markings from the seed (pe-body detail) */
function markings(kind, seed, B, c) {
  if (!seed) return '';
  const r = rng(seed), { bx, by, brx, bry } = B; let s = '';
  const inside = (u, v) => u * u + v * v < .62;
  if (kind === 'irves') { // 4-8 rosettes
    const n = 4 + Math.floor(r() * 5); let tries = 0, got = 0;
    while (got < n && tries++ < 60) { const u = r() * 2 - 1, v = r() * 1.5 - .95; if (!inside(u, v)) continue; const x = bx + u * brx, y = by + v * bry, rr = bry * (.16 + r() * .1), a0 = r() * 6;
      s += `<ellipse ${el(x, y, rr * .7, rr * .55)} fill="${mixHex(c.body, c.dark, .18)}"/>` + [0, 2.1, 4.2].map(o => { const a = a0 + o, a2 = a + 1.3; return `<path d="M${f(x + Math.cos(a) * rr)} ${f(y + Math.sin(a) * rr * .8)}A${f(rr)} ${f(rr * .8)} 0 0 1 ${f(x + Math.cos(a2) * rr)} ${f(y + Math.sin(a2) * rr * .8)}" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" fill="none"/>`; }).join(''); got++; }
  } else if (kind === 'unaga' || kind === 'botgo') { // light patches
    const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const u = r() * 1.4 - .8, v = r() * .9 - .6; s += `<ellipse ${el(bx + u * brx, by + v * bry, bry * (.22 + r() * .2), bry * (.16 + r() * .12), Math.round(r() * 60 - 30))} fill="${c.light}" opacity=".75"/>`; }
  } else if (kind === 'hurga') { // wool curls
    for (let i = 0; i < 6; i++) { const u = r() * 1.4 - .7, v = r() * 1.1 - .7; s += `<path d="M${f(bx + u * brx - 4)} ${f(by + v * bry)}q4 -5 8 0" stroke="${mixHex(c.body, c.dark, .22)}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`; }
  } else if (kind === 'robot') { // decal: stripes / dots / chevrons
    const v = seed % 3, x0 = bx - brx + 6, y0 = by - bry + 6;
    if (v === 0) s += `<path d="M${f(x0)} ${f(y0 + 10)}l10-10M${f(x0)} ${f(y0 + 18)}l18-18" stroke="${c.light}" stroke-width="3.5" stroke-linecap="round"/>`;
    else if (v === 1) s += [0, 1, 2].map(i => `<circle cx="${f(bx + brx - 8 - i * 7)}" cy="${f(y0 + 2)}" r="2.4" fill="${c.light}"/>`).join('');
    else s += `<path d="M${f(x0)} ${f(y0 + 6)}l5-5 5 5M${f(x0)} ${f(y0 + 12)}l5-5 5 5" stroke="${YEL}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (kind === 'hiimori') { // small stars
    for (let i = 0; i < 3 + Math.floor(r() * 3); i++) { const u = r() * 1.3 - .7, v = r() * .9 - .5; s += spark(bx + u * brx, by + v * bry, 3.5 + r() * 3, mixHex(c.dark, '#ffffff', .15)); }
  }
  return s;
}

/* ================= the four other animals: one builder, per-kind hooks ================= */
/* baby proportions in every form: big head (hr), short thick legs, small round body */
const SP = {};
SP.unaga = { T: [
  { hx: 126, hy: 96, hr: 42, bx: 80, by: 145, brx: 33, bry: 21, lw: 14 },
  { hx: 132, hy: 86, hr: 40, bx: 82, by: 139, brx: 38, bry: 23, lw: 14.5 },
  { hx: 138, hy: 77, hr: 38, bx: 84, by: 133, brx: 43, bry: 25, lw: 15 },
  { hx: 142, hy: 70, hr: 37, bx: 85, by: 129, brx: 47, bry: 27, lw: 15.5 }], horse: 1 };
SP.hiimori = { T: [
  { hx: 126, hy: 96, hr: 42, bx: 80, by: 145, brx: 33, bry: 21, lw: 13.5 },
  { hx: 132, hy: 86, hr: 40, bx: 82, by: 139, brx: 38, bry: 23, lw: 14 },
  { hx: 138, hy: 77, hr: 38, bx: 84, by: 133, brx: 43, bry: 25, lw: 14.5 },
  { hx: 142, hy: 70, hr: 37, bx: 85, by: 129, brx: 47, bry: 27, lw: 15 }], horse: 1, wings: 1 };
SP.hurga = { T: [
  { hx: 124, hy: 112, hr: 40, bx: 78, by: 151, brx: 36, bry: 25, lw: 11 },
  { hx: 130, hy: 104, hr: 39, bx: 81, by: 146, brx: 40, bry: 27, lw: 11.5 },
  { hx: 135, hy: 97, hr: 38, bx: 83, by: 141, brx: 44, bry: 29, lw: 12 },
  { hx: 139, hy: 91, hr: 37, bx: 85, by: 137, brx: 48, bry: 31, lw: 12.5 }] };
SP.irves = { T: [
  { hx: 124, hy: 113, hr: 44, bx: 76, by: 158, brx: 34, bry: 19, lw: 16 },
  { hx: 130, hy: 105, hr: 42, bx: 80, by: 153, brx: 39, bry: 21, lw: 16.5 },
  { hx: 135, hy: 98, hr: 40, bx: 83, by: 148, brx: 44, bry: 23, lw: 17 },
  { hx: 139, hy: 92, hr: 39, bx: 85, by: 144, brx: 49, bry: 25, lw: 17.5 }] };

function quadC(kind, o) {
  const K = kitC(o.W || 4, o.key === false ? 0 : 5), { sh, ln, out } = K, sp = SP[kind], c = o.c, m = o.mood, F = o.F, G = 182, W = o.wear || [], seed = o.seed || 0;
  const sleep = m === 'sleep', fly = !!o.fly && sp.wings && !sleep && m !== 'eat' && m !== 'hungry';
  let { hx, hy, hr, bx, by, brx, bry, lw } = tblN(sp.T, o.t);
  if (sleep) { by = G - bry + 1; hx = Math.min(194 - hr, bx + brx * .55 + hr * .72); hy = G - hr * .86; }
  const dy = m === 'happy' ? -8 : fly ? -24 : 0, L = [], legTop = by + bry * .3, r = rng(seed || 1);
  const fx1 = bx - brx * .5, fx2 = bx + brx * .5, off = lw * .8;
  const dark2 = mixHex(c.body, c.dark, kind === 'hurga' ? .0 : .28);
  const polishHoof = o.polish > 1;
  /* legs: hooves (unaga, hiimori, hurga) or paws (irves) */
  const leg = (x, col, i) => {
    let a = 0; if (fly) a = i % 2 ? -52 : 40; else if (m === 'cheer' && i === 1) a = -24; else if (m === 'hungry' && i === 1) a = -16;
    const tf = a ? `rotate(${a} ${f(x)} ${f(legTop + 4)})` : '';
    if (kind === 'irves') return { parts: [sh('rect', rc(x - lw / 2, legTop, lw, G - 6 - legTop, lw / 2), col), sh('ellipse', el(x + 2, G - 6, lw * .66, 6.5), col)], det: `<path d="M${f(x + 1)} ${f(G - 4)}v-3.5M${f(x + 6)} ${f(G - 4)}v-3.5" stroke="${mixHex(c.body, c.dark, .45)}" stroke-width="1.8" stroke-linecap="round"/>`, tf };
    const lc = kind === 'hurga' ? (i < 2 ? mixHex(c.dark, '#000', .18) : c.dark) : col, hoof = polishHoof ? GOLD : kind === 'hurga' ? '#3d2c28' : kind === 'hiimori' ? mixHex(c.dark, '#000', .25) : '#4a2c1a';
    const sock = kind === 'unaga' && seed > 0 && (seed >> (i + 2)) % 3 === 0;
    return { parts: [sh('rect', rc(x - lw / 2, legTop, lw, G - 4 - legTop, lw / 2), lc), sh('rect', rc(x - lw / 2 - 2.5, G - 10, lw + 5, 10, 5), hoof)], det: sock ? `<rect ${rc(x - lw / 2, G - 21, lw, 11, 3)} fill="#fff"/>` : '', tf };
  };
  const B = { bx, by, brx, bry };
  /* --- behind: wings (hiimori), tail --- */
  if (sp.wings) {
    const big = W.includes('wing2') ? 1.28 : 1, ws = (1 + F * .1) * hr / 38 * big, wx = bx + brx * .15, wy = by - bry * .72, up = fly || m === 'happy' ? -14 : 0;
    const wing = `M0 0C-2-22-16-40-42-46C-46-44-46-38-42-34C-48-32-48-25-42-22C-47-19-46-12-39-11C-40-6-35-2-29-3C-22 2-12 4-8 2Z`;
    const wd = `<path d="M-8-8C-18-18-28-26-40-34M-8-4C-18-10-28-16-40-22M-8-1C-16-4-24-8-34-10" stroke="${c.dark}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".4"/>`;
    L.push({ parts: [sh('path', `d="${wing}" transform="translate(${f(wx + 10)} ${f(wy - 3)}) rotate(${-8 + up}) scale(${f(ws)})"`, mixHex(c.light, c.dark, .28))], cls: 'wing' });
    L.push({ parts: [sh('path', `d="${wing}" transform="translate(${f(wx)} ${f(wy)}) rotate(${up}) scale(${f(ws)})"`, mixHex(c.light, c.dark, .1))], det: `<g transform="translate(${f(wx)} ${f(wy)}) rotate(${up}) scale(${f(ws)})">${wd}</g>`, cls: 'wing' });
  }
  let tailL = null;
  const maneCols = W.includes('mane') ? [RED, '#ff9f1a', YEL, GRN, BLUE, '#8e5cd9'] : sp.wings ? [c.dark, mixHex(c.dark, '#fff', .45)] : [c.dark];
  if (sp.horse) {
    const x0 = bx - brx * .92, y0 = by - bry * .5;
    if (sp.wings) { const P = [], pts = [[x0 - 4, y0 + 4, 7], [x0 - 12, y0 + 12, 8], [x0 - 14, y0 + 24, 9], [x0 - 8, y0 + 33, 7.5]]; pts.forEach(([x, y, rr], i) => P.push(sh('circle', `cx="${f(x)}" cy="${f(y)}" r="${f(rr * hr / 40)}"`, maneCols[i % maneCols.length]))); tailL = { parts: P, det: pts.map(([x, y, rr]) => `<path d="M${f(x - rr * .55)} ${f(y - rr * .1)}q${f(rr * .15)} ${f(-rr * .45)} ${f(rr * .55)} ${f(-rr * .5)}" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".85"/>`).join('') }; }
    else tailL = { parts: [ln(`M${f(x0)} ${f(y0)}q-15 2 -15 20`, 9, maneCols[0]), sh('ellipse', el(x0 - 16, y0 + 26, 8, 12, 12), maneCols[0])], det: W.includes('mane') ? `<path d="M${f(x0 - 16)} ${f(y0 + 18)}v14" stroke="${YEL}" stroke-width="3" stroke-linecap="round"/>` : '' };
  } else if (kind === 'hurga') {
    tailL = { parts: [sh('ellipse', el(bx - brx * .95, by + bry * .1, bry * .42, bry * .5), c.body)], det: `<path d="M${f(bx - brx * .95)} ${f(by - bry * .2)}v${f(bry * .55)}" stroke="${mixHex(c.body, c.dark, .25)}" stroke-width="2" stroke-linecap="round"/>` };
  } else if (kind === 'irves') {
    const tw = lw * 1.12;
    const P0 = sleep ? [bx - brx * .9, by + bry * .1] : [bx - brx * .82, by - bry * .1], P1 = sleep ? [bx - brx * .5, G + 6] : [bx - brx * 1.6, by + bry * .1], P2 = sleep ? [bx + brx * .7, G - 7] : [bx - brx * 1.32, by - bry * 2.15];
    const q = (t, i) => (1 - t) * (1 - t) * P0[i] + 2 * (1 - t) * t * P1[i] + t * t * P2[i], dq = (t, i) => 2 * (1 - t) * (P1[i] - P0[i]) + 2 * t * (P2[i] - P1[i]);
    let det = ''; [.42, .62, .8].forEach(t => { const x = q(t, 0), y = q(t, 1), dx = dq(t, 0), dy2 = dq(t, 1), n = Math.hypot(dx, dy2), nx = -dy2 / n * tw * .42, ny = dx / n * tw * .42; det += `<path d="M${f(x - nx)} ${f(y - ny)}Q${f(x + dx / n * 3)} ${f(y + dy2 / n * 3)} ${f(x + nx)} ${f(y + ny)}" stroke="${c.dark}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`; });
    tailL = { parts: [ln(`M${f(P0[0])} ${f(P0[1])}Q${f(P1[0])} ${f(P1[1])} ${f(P2[0])} ${f(P2[1])}`, tw, c.body), sh('circle', `cx="${f(P2[0])}" cy="${f(P2[1])}" r="${f(tw * .5)}"`, polishHoof ? GOLD : c.dark)], det, cls: 'pe-tail' };
  }
  if (!(kind === 'irves' && sleep)) L.push(tailL);
  if (!sleep) { L.push(leg(fx1 + off, dark2, 0)); L.push(leg(fx2 + off, dark2, 1)); }
  /* --- body --- */
  const body = [], belly = kind === 'hurga' ? '' : `<ellipse ${el(bx - 1, by + bry * .5, brx * .74, bry * .38)} fill="${kind === 'irves' ? c.light : c.dark}" opacity="${kind === 'irves' ? .9 : .22}"/>`;
  if (kind === 'hurga') { const n = 11; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2, sn = Math.sin(a); if (sn > .72) continue; body.push(sh('circle', `cx="${f(bx + Math.cos(a) * brx * .86)}" cy="${f(by + sn * bry * .8)}" r="${f(bry * .38)}"`, c.body)); } }
  if (sp.horse) body.push(sh('ellipse', el(bx - brx * .45, by - bry * .08, brx * .58, bry * .96), c.body), sh('ellipse', el(bx + brx * .5, by - bry * .14, brx * .52, bry * .95), c.body));
  if (kind === 'irves') body.push(sh('ellipse', el(bx + brx * .52, by - bry * .12, brx * .48, bry * .98), c.body));
  body.push(sh('ellipse', el(bx, by, brx, bry), c.body));
  const bdet = belly + markings(kind, seed, B, c) + (o.polish ? sealDet(bx - brx * .5, by + bry * .02, bry / 28) : '') +
    (kind === 'hurga' ? [[-.45, .1], [.05, -.25], [.4, .2], [-.1, .35]].map(([a, b]) => `<path d="M${f(bx + brx * a - 4)} ${f(by + bry * b)}q4-5 8 0" stroke="${mixHex(c.body, c.dark, .25)}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`).join('') + `<path d="M${f(bx - brx * .5)} ${f(by - bry * .62)}q${f(brx * .25)} ${f(-bry * .2)} ${f(brx * .5)} ${f(-bry * .1)}" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none"/>` : `<path d="M${f(bx - brx * .55)} ${f(by - bry * .7)}q${f(brx * .3)} ${f(-bry * .22)} ${f(brx * .6)} ${f(-bry * .2)}" stroke="${c.light}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".9"/>`);
  L.push({ parts: body, det: bdet, cls: 'pe-body' });
  const A = { kind, hx, hy, hr, top: hy - hr * .84, body: B, back: [bx - brx * .05, by - bry * .95], nk: [hx - hr * .34, hy + hr * .78], foot: fx2, lw };
  wearBody(K, A, W, L);
  if (!sleep) { L.push(leg(fx1, c.body, 2)); L.push(leg(fx2, c.body, 3)); }
  else L.push({ parts: [sh('ellipse', el(bx - brx * .45, G - 5, 12, 6), kind === 'hurga' ? c.dark : c.body), sh('ellipse', el(bx + brx * .35, G - 5, 12, 6), kind === 'hurga' ? c.dark : c.body)] });
  if (kind === 'irves' && sleep) L.push(tailL);
  /* --- neck and mane (horses) --- */
  if (sp.horse && !sleep) {
    const nd = `M${f(bx + brx * .5)} ${f(by - bry * .35)}Q${f(hx - hr * .55)} ${f(by - bry * .8)} ${f(hx - hr * .15)} ${f(hy + hr * .4)}`;
    const P = [], n = 3 + F; for (let i = 0; i < n; i++) { const t = i / (n - 1), x = (hx - hr * .62) * (1 - t) + (bx + brx * .28) * t, y = (hy - hr * .2) * (1 - t) + (by - bry * .7) * t, rr = hr * (.27 - t * .08); P.push(sh('circle', `cx="${f(x)}" cy="${f(y)}" r="${f(rr)}"`, maneCols[i % maneCols.length])); }
    P.push(ln(nd, hr * .62, c.body)); L.push({ parts: P });
  }
  wearNeck(K, A, kind === 'hurga' ? W.filter(x => x !== 'bell') : W, L);
  /* --- head --- */
  const tilt = m === 'cheer' ? `rotate(-7 ${f(hx)} ${f(hy + hr * .6)})` : m === 'hungry' ? 'translate(0 -3)' : sleep ? `rotate(6 ${f(hx)} ${f(hy + hr * .6)})` : '';
  const hat = hasHeadwear(W), k = hr / 38, head = []; let hdet = '', ey = hy + hr * .04, gap = 15.5, ek = k * 1.12, st = { gap, ink: INK, lash: true, bo: .72, bl: 1.15 };
  if (sp.horse) {
    const ear = (d) => `d="M0 0C${-hr * .2} 0 ${-hr * .24} ${-hr * .4} 0 ${-hr * .66}C${hr * .24} ${-hr * .4} ${hr * .2} 0 0 0Z" transform="translate(${f(hx + d * hr * .5)} ${f(hy - hr * .58)}) rotate(${d * 24})"`;
    head.push(sh('path', ear(-1), c.body), sh('path', ear(1), c.body), sh('ellipse', el(hx, hy, hr * .95, hr * .86), c.body), sh('ellipse', el(hx, hy + hr * .5, hr * .56, hr * .38), c.light));
    hdet += [-1, 1].map(d => `<path d="M0-6C${f(-hr * .09)} -8 ${f(-hr * .1)} ${f(-hr * .32)} 0 ${f(-hr * .5)}C${f(hr * .1)} ${f(-hr * .32)} ${f(hr * .09)} -8 0-6Z" transform="translate(${f(hx + d * hr * .5)} ${f(hy - hr * .58)}) rotate(${d * 24})" fill="${PINK}" opacity=".75"/>`).join('');
    if (!hat) { const t0 = hy - hr * .86; if (sp.wings) { [[-8, 4, 9], [3, -1, 10.5], [13, 6, 7.5]].forEach(([dx, dy2, rr], i) => head.push(sh('circle', `cx="${f(hx + dx)}" cy="${f(t0 + dy2)}" r="${rr}"`, maneCols[i % maneCols.length]))); hdet += `<path d="M${f(hx - 3)} ${f(t0 - 4)}q2-4 6-4.5M${f(hx - 14)} ${f(t0 + 2)}q1.5-3.5 5-4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".85"/>`; }
      else head.push(sh('path', `d="M${f(hx - 4)} ${f(t0 - 6)}Q${f(hx + 16)} ${f(t0 - 2)} ${f(hx + 9)} ${f(t0 + 17)}Q${f(hx + 2)} ${f(t0 + 6)} ${f(hx - 14)} ${f(t0 + 11)}Q${f(hx - 12)} ${f(t0 - 3)} ${f(hx - 4)} ${f(t0 - 6)}Z"`, maneCols[0])); }
    /* forehead mark from the seed: star / stripe / blaze / none */
    const v = seed % 4, fy = hy - hr * .46;
    if (sp.wings) hdet += spark(hx - 1, fy + 4, 5.5, GOLD, `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"`);
    else if (v === 1) hdet += `<path d="M${f(hx)} ${f(fy - 5)}l5 6-5 6-5-6z" fill="#fff"/>`;
    else if (v === 2) hdet += `<path d="M${f(hx - 3)} ${f(fy - 4)}h6l-1.5 ${f(hr * .82)}h-3z" fill="#fff" opacity=".95"/>`;
    else if (v === 3) hdet += `<path d="M${f(hx - 7)} ${f(fy - 4)}Q${f(hx)} ${f(fy - 9)} ${f(hx + 7)} ${f(fy - 4)}L${f(hx + 5)} ${f(fy + hr * .8)}H${f(hx - 5)}Z" fill="#fff" opacity=".95"/>`;
    hdet += faceInk(hx, ey, ek, m, st) + `<ellipse ${el(hx - hr * .17, hy + hr * .47, 2.4 * k, 3 * k)} fill="${INK}" opacity=".8"/><ellipse ${el(hx + hr * .17, hy + hr * .47, 2.4 * k, 3 * k)} fill="${INK}" opacity=".8"/>` + smallMouth(hx, hy + hr * .64, k, m, 'smile');
  } else if (kind === 'hurga') {
    const face = c.dark, muz = mixHex(c.dark, '#fff', .42);
    head.push(sh('ellipse', el(hx - hr * .9, hy - hr * .02, hr * .4, hr * .19, -28), face), sh('ellipse', el(hx + hr * .9, hy - hr * .02, hr * .4, hr * .19, 28), face));
    if (F >= 2) [-1, 1].forEach(d => head.push(sh('circle', `cx="${f(hx + d * hr * .7)}" cy="${f(hy - hr * .55)}" r="${f(hr * (F === 3 ? .26 : .17))}"`, '#efd9ae')));
    head.push(sh('ellipse', el(hx, hy, hr * .88, hr * .82), face), sh('ellipse', el(hx, hy + hr * .48, hr * .44, hr * .3), muz));
    if (!hat) [[-13, 3, 11], [0, -4, 13], [13, 3, 11], [-6, 7, 9], [7, 7, 9]].forEach(([dx, dy2, rr]) => head.push(sh('circle', `cx="${f(hx + dx * k)}" cy="${f(hy - hr * .8 + dy2 * k)}" r="${f(rr * k)}"`, c.body)));
    hdet += [-1, 1].map(d => `<ellipse ${el(hx + d * hr * .95, hy + hr * .01, hr * .22, hr * .08, d * 28)} fill="${PINK}" opacity=".8"/>`).join('');
    if (F >= 2) hdet += [-1, 1].map(d => `<path d="M${f(hx + d * hr * .7)} ${f(hy - hr * .55)}m${f(-hr * .1)} 0a${f(hr * .1)} ${f(hr * .1)} 0 1 1 ${f(hr * .1)} ${f(hr * .1)}" stroke="#c9a46a" stroke-width="2.2" fill="none"/>`).join('');
    st.sclera = true; st.line = '#fff6e8'; ey = hy - hr * .04; gap = 14.5; st.gap = gap; ek = k * 1.06;
    hdet += faceInk(hx, ey, ek, m, st) + `<path d="M${f(hx - 3.5 * k)} ${f(hy + hr * .38)}l${f(3.5 * k)} ${f(3 * k)}l${f(3.5 * k)} ${f(-3 * k)}" stroke="${INK}" stroke-width="${f(2.2 * k)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` + smallMouth(hx, hy + hr * .55, k * .9, m, 'smile');
  } else if (kind === 'irves') {
    [-1, 1].forEach(d => head.push(sh('circle', `cx="${f(hx + d * hr * .64)}" cy="${f(hy - hr * .64)}" r="${f(hr * .31)}"`, c.body)));
    [-1, 1].forEach(d => head.push(sh('path', `d="M${f(hx + d * hr * .8)} ${f(hy + hr * .05)}l${f(d * hr * .26)} ${f(hr * .16)}l${f(-d * hr * .12)} ${f(hr * .04)}l${f(d * hr * .14)} ${f(hr * .16)}l${f(-d * hr * .34)} ${f(-hr * .02)}z"`, c.body)));
    head.push(sh('ellipse', el(hx, hy, hr, hr * .86), c.body));
    hdet += [-1, 1].map(d => `<circle cx="${f(hx + d * hr * .64)}" cy="${f(hy - hr * .62)}" r="${f(hr * .16)}" fill="${PINK}" opacity=".8"/>`).join('');
    const rr = rng((seed || 1) * 3 + 11); if (!hat) for (let i = 0; i < 4; i++) hdet += `<circle cx="${f(hx + (rr() - .5) * hr * .7)}" cy="${f(hy - hr * (.5 + rr() * .2))}" r="${f(2 + rr() * 1.6)}" fill="${c.dark}" opacity=".75"/>`;
    hdet += `<ellipse ${el(hx - hr * .14, hy + hr * .42, hr * .19, hr * .14)} fill="${c.light}"/><ellipse ${el(hx + hr * .14, hy + hr * .42, hr * .19, hr * .14)} fill="${c.light}"/>` +
      [-1, 1].map(d => [0, 1, 2].map(j => `<circle cx="${f(hx + d * hr * (.16 + j * .07))}" cy="${f(hy + hr * (.4 + (j % 2) * .06))}" r="1.3" fill="${c.dark}"/>`).join('')).join('');
    st.gap = 16; ey = hy + hr * .02;
    hdet += faceInk(hx, ey, ek, m, st) + `<path d="M${f(hx - 4.5 * k)} ${f(hy + hr * .27)}q${f(4.5 * k)} ${f(-2 * k)} ${f(9 * k)} 0q${f(-1 * k)} ${f(4.5 * k)} ${f(-4.5 * k)} ${f(6 * k)}q${f(-3.5 * k)} ${f(-1.5 * k)} ${f(-4.5 * k)} ${f(-6 * k)}z" fill="#ff8fa3" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>` + smallMouth(hx, hy + hr * .44, k, m, 'cat');
  }
  L.push({ parts: head, det: hdet, tf: tilt, cls: 'pe-head' });
  if (kind === 'hurga' && W.includes('bell')) wearNeck(K, Object.assign({}, A, { nk: [hx, hy + hr * .78] }), ['bell'], L);
  A.tf = tilt; A.eyes = [[hx - st.gap * ek, ey], [hx + st.gap * ek, ey], 9.5 * ek];
  wearHead(K, A, W, L);
  if (m === 'eat') L.push(foodLayer(K, foodOf(kind), hx + hr * .08, hy + hr * .68, hr / 44, kind === 'irves' ? 0 : 80, 'pe-food'));
  if (m === 'hungry') L.push(foodLayer(K, 'bowl', Math.min(178, hx + hr * .45), G - 9, .85));
  let fx = '';
  const stk = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
  if (m === 'happy') fx = spark(Math.min(190, hx + hr + 6), hy - hr * .7, 9, YEL, stk) + spark(Math.max(10, hx - hr - 4), hy - hr * .9, 6, YEL, stk) + spark(bx - brx * .7, by - bry - 18, 5, '#fff', stk);
  if (m === 'cheer') fx = heart(Math.min(188, hx + hr + 4), hy - hr * .75, 1.5, RED, `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"`);
  if (sleep) fx = zzz(Math.min(172, hx + hr * .45), hy - hr - 6, ZZZ);
  if (m === 'hungry') fx = bubble(Math.max(20, hx - hr - 8), Math.max(18, hy - hr - 12), foodOf(kind));
  if (m === 'eat') fx = crumbs(hx + hr * .4, hy + hr * .92);
  const sw = brx + (sleep ? 36 : 26);
  return (o.noShadow ? '' : `<ellipse cx="${f(bx + (sleep ? 22 : 14))}" cy="184" rx="${f(sw * (dy ? (fly ? .55 : .8) : 1))}" ry="6" fill="${INK}" opacity=".13"/>`) + `${dy ? `<g transform="translate(0 ${dy})">` : ''}<g class="pe-all">${out(L)}</g>${dy ? '</g>' : ''}${fx}`;
}

/* ================= robot: approved, plus the Өсвөр form, parts and the cute variant ================= */
const ROB4 = [
  { hw: 46, hh: 37, hy: 131 },
  { hw: 42, hh: 32, hy: 84, tw: 29, th: 22, ty: 138, sx: 71, sy: 128, hands: [[56, 152], [144, 152]] },
  { hw: 41, hh: 31, hy: 73, tw: 32.5, th: 25.5, ty: 132, sx: 66, sy: 118, hands: [[51.5, 149], [148.5, 149]] },
  { hw: 40, hh: 30, hy: 62, tw: 36, th: 29, ty: 126, sx: 61, sy: 108, hands: [[47, 146], [153, 146]] }
];
const GOLDM = { body: '#f2c14e', dark: '#b8860b', light: '#ffe8a3' };
function botFace(x, y, k, mood, lit) {
  const e = 15 * k, sw = f(3 * k), col = lit === false ? '#7f8fc4' : '#ffd34d'; let s = '';
  const open = (ex, up) => `<g class="pe-eye"><ellipse cx="${f(ex)}" cy="${f(y - (up ? 1.5 * k : 0))}" rx="${f(6 * k)}" ry="${f(7.5 * k)}" fill="${col}"/><circle cx="${f(ex - 1.6 * k)}" cy="${f(y - (up ? 4.6 : 2.6) * k)}" r="${f(2.1 * k)}" fill="#fff"/></g>`;
  const arc = (ex, up) => `<path class="pe-lid" d="M${f(ex - 6.5 * k)} ${f(y + (up ? 3 : 0) * k)}q${f(6.5 * k)} ${f((up ? -9 : 6) * k)} ${f(13 * k)} 0" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;
  if (mood === 'happy') s += arc(x - e, true) + arc(x + e, true) + `<path d="M${f(x - 6 * k)} ${f(y + 9 * k)}h${f(12 * k)}q0 ${f(8 * k)} ${f(-6 * k)} ${f(8 * k)}q${f(-6 * k)} 0 ${f(-6 * k)} ${f(-8 * k)}z" fill="${col}"/>`;
  else if (mood === 'eat') s += arc(x - e, true) + arc(x + e, true) + `<path class="pe-chew" d="M${f(x - 6 * k)} ${f(y + 11 * k)}q${f(3 * k)} ${f(3 * k)} ${f(6 * k)} 0q${f(3 * k)} ${f(3 * k)} ${f(6 * k)} 0" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;
  else if (mood === 'sleep') s += arc(x - e, false) + arc(x + e, false) + `<path d="M${f(x - 3 * k)} ${f(y + 12 * k)}h${f(6 * k)}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;
  else if (mood === 'hungry') s += open(x - e, true) + open(x + e, true) + `<ellipse cx="${f(x)}" cy="${f(y + 13 * k)}" rx="${f(3.2 * k)}" ry="${f(3.8 * k)}" fill="none" stroke="${col}" stroke-width="${sw}"/>` + [-1, 1].map(d => `<path d="M${f(x + d * e - 5 * k)} ${f(y - 12 * k)}q${f(5 * k)} ${f(-4 * k)} ${f(10 * k)} 0" stroke="${col}" stroke-width="${f(2.2 * k)}" fill="none" stroke-linecap="round"/>`).join('');
  else {
    s += open(x - e) + open(x + e) + `<path d="M${f(x - 6 * k)} ${f(y + 11 * k)}q${f(6 * k)} ${f(6 * k)} ${f(12 * k)} 0" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;
    if (mood === 'cheer') s += `<path d="M${f(x - e - 6 * k)} ${f(y - 12 * k)}q${f(5 * k)} ${f(-4 * k)} ${f(10 * k)} ${f(-2 * k)}M${f(x + e + 6 * k)} ${f(y - 12 * k)}q${f(-5 * k)} ${f(-4 * k)} ${f(-10 * k)} ${f(-2 * k)}" stroke="${col}" stroke-width="${f(2.2 * k)}" stroke-linecap="round" fill="none"/>`;
  }
  if (mood !== 'sleep') s += `<rect ${rc(x - e - 13 * k, y + 8 * k, 8 * k, 4.5 * k, 2.2 * k)} fill="${PINK}" opacity=".85"/><rect ${rc(x + e + 5 * k, y + 8 * k, 8 * k, 4.5 * k, 2.2 * k)} fill="${PINK}" opacity=".85"/>`;
  return s;
}
function robotC(o) {
  const K = kitC(o.W || 4, o.key === false ? 0 : 5), { sh, ln, out } = K, m = o.mood, F = o.F, s = F === 0 ? 0 : F === 3 ? 2 : 1, G = 182, T = tblN(ROB4, F === 0 ? 0 : o.t), L = [], W = o.wear || [];
  const c = W.includes('body3') ? GOLDM : o.c;
  let { hw, hh, hy } = T; const sleep = m === 'sleep', hat = W.includes('hat'), helm = W.includes('head3'), VIS = '#16204d', mid = F === 2, full = s === 2;
  if (o.cute) { hw *= 1.06; hh *= 1.12; hy += hh * .05; }
  const dy = m === 'happy' ? -7 : 0, LED = sleep ? '#7f8fc4' : '#ffd34d';
  let held = null, lh = null, rh = null;
  if (s === 0) {
    L.push({ parts: [sh('rect', rc(70, G - 16, 26, 16, 8), W.includes('jet') ? RED : c.dark), sh('rect', rc(104, G - 16, 26, 16, 8), W.includes('jet') ? RED : c.dark)], cls: 'pe-body' });
    lh = [m === 'happy' ? 48 : 52, m === 'happy' ? 118 : 148]; rh = [m === 'happy' || m === 'cheer' ? 152 : 148, m === 'happy' || m === 'cheer' ? 118 : 148];
    if (m === 'eat') rh = [150, 122]; if (m === 'hungry') { lh = [60, 150]; rh = [140, 150]; }
    L.push({ parts: [sh('circle', `cx="${lh[0]}" cy="${lh[1]}" r="8"`, c.dark), sh('circle', `cx="${rh[0]}" cy="${rh[1]}" r="8"`, c.dark)] });
  } else {
    const { tw, th, ty, sx, sy, hands } = T, lg = full ? 15 : 13, boots = full || W.includes('jet') ? RED : c.body;
    L.push({ parts: [sh('rect', rc(100 - tw * .62 - lg / 2 + 3, ty + th - 6, lg, G - 8 - (ty + th - 6), 5), c.dark), sh('rect', rc(100 + tw * .62 - lg / 2 - 3, ty + th - 6, lg, G - 8 - (ty + th - 6), 5), c.dark)] });
    L.push({ parts: [sh('rect', rc(100 - tw * .62 - 13 + 1, G - 14, 27, 14, 7), boots), sh('rect', rc(100 + tw * .62 - 14 - 1, G - 14, 27, 14, 7), boots)] });
    let [l, rt] = hands.map(h => h.slice());
    if (m === 'happy') { l = [sx - 16, sy - 30]; rt = [200 - sx + 16, sy - 30]; }
    if (m === 'cheer') rt = [200 - sx + 15, sy - 26];
    if (m === 'hungry') l = [100 - tw * .2, ty + th * .45]; // hand on the tummy
    if (m === 'eat') { l = [100 - 15, ty - 2]; rt = [100 + 15, ty - 2]; }
    lh = l; rh = rt;
    const big = W.includes('arm2'), hr2 = full ? 9.5 : 8;
    const hand = (h, right) => right && W.includes('arm3') ? [sh('rect', rc(h[0] - 9, h[1] - 9, 18, 18, 5), '#33415c')] : big ? [sh('rect', rc(h[0] - 11, h[1] - 10, 22, 20, 7), c.body)] : [sh('circle', `cx="${h[0]}" cy="${h[1]}" r="${hr2}"`, c.body)];
    const arm = (x0, hnd, d, right) => [ln(`M${x0} ${sy}Q${f(x0 + d * -14)} ${f((sy + hnd[1]) / 2 + (hnd[1] < sy ? 6 : -2))} ${hnd[0]} ${hnd[1]}`, full ? 11 : 9, c.dark)].concat(hand(hnd, right));
    const armDet = (big ? [l, rt].map(h => `<path d="M${f(h[0] - 8)} ${f(h[1] - 3)}h16" stroke="${YEL}" stroke-width="3" stroke-linecap="round"/>`).join('') : '') + (W.includes('arm3') ? `<circle class="laser" cx="${rt[0]}" cy="${rt[1]}" r="4.5" fill="#ff5470"/>` : '');
    L.push({ parts: arm(sx, l, 1).concat(arm(200 - sx, rt, -1, true)), det: armDet });
    const tp = [sh('rect', rc(100 - tw, ty - th, tw * 2, th * 2, full ? 18 : 16), c.body)];
    if (full || mid) tp.unshift(sh('circle', `cx="${sx + 1}" cy="${sy}" r="${mid ? 9.5 : 11}"`, c.dark), sh('circle', `cx="${199 - sx}" cy="${sy}" r="${mid ? 9.5 : 11}"`, c.dark), ...(full ? [sh('rect', rc(91, hy + hh - 4, 18, 14, 4), c.dark)] : []));
    let tdet = `<path d="M${100 - tw + 6} ${f(ty + th * .45)}q${tw - 6} ${f(th * .5)} ${tw * 2 - 12} 0v${f(th * .2)}q0 ${f(th * .3)} -10 ${f(th * .3)}h${-(tw * 2 - 32)}q-10 0 -10 ${f(-th * .3)}z" fill="${c.dark}" opacity=".3"/>` +
      (full ? `<rect ${rc(100 - 17, ty - 19, 34, 30, 9)} fill="${VIS}"/>${ulzii(100, ty - 4, 1, sleep ? '#7f8fc4' : '#ffd34d', 2.2)}` : `<circle cx="100" cy="${ty - 3}" r="9" fill="${VIS}"/><circle cx="100" cy="${ty - 3}" r="4.5" fill="${sleep ? '#7f8fc4' : '#ffd34d'}" class="heart"/>`);
    if (W.includes('body2') || W.includes('body3')) tdet += [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => `<circle cx="${f(100 + a * (tw - 6))}" cy="${f(ty + b * (th - 6))}" r="2.6" fill="${YEL}" stroke="${INK}" stroke-width="1.2"/>`).join('') + `<path d="M${f(100 - tw)} ${f(ty + th * .62)}h${f(tw * 2)}" stroke="${c.dark}" stroke-width="3"/>`;
    tdet += markings('robot', o.seed, { bx: 100, by: ty, brx: tw, bry: th }, c);
    if (o.polish) tdet += sealDet(100 + tw - 9, ty + th - 9, .8);
    L.push({ parts: tp, det: tdet, cls: 'pe-body' });
    wearBody(K, { kind: 'robot', body: { bx: 100, by: ty + th * .2, brx: tw * 1.05, bry: th * .95 } }, W.filter(x => x === 'deel'), L);
    if (W.includes('cape')) L.unshift({ parts: [sh('path', `d="M${f(100 - tw + 4)} ${f(ty - th + 2)}H${f(100 + tw - 4)}L${f(100 + tw + 12)} ${f(ty + th + 16)}Q100 ${f(ty + th + 24)} ${f(100 - tw - 12)} ${f(ty + th + 16)}Z"`, BLUE)], det: `<path d="M${f(100 - tw - 8)} ${f(ty + th + 12)}Q100 ${f(ty + th + 19)} ${f(100 + tw + 8)} ${f(ty + th + 12)}" stroke="${YEL}" stroke-width="3" fill="none"/>` });
  }
  if (W.includes('jet')) L.unshift({ parts: [], det: `<g class="flame"><path d="M${s ? 100 - T.tw * .62 - 7 : 76} ${G}l7 12 7-12zM${s ? 100 + T.tw * .62 - 8 : 110} ${G}l7 12 7-12z" fill="#ffb020" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/></g>` });
  /* held items: shield in the left hand, sword in the right */
  if (W.includes('shield') && lh) L.push({ parts: [sh('circle', `cx="${lh[0] - 4}" cy="${lh[1] - 2}" r="17"`, '#c22a2f')], det: `<circle cx="${lh[0] - 4}" cy="${lh[1] - 2}" r="11" fill="none" stroke="${YEL}" stroke-width="2.4"/>` + ulzii(lh[0] - 4, lh[1] - 2, .55, YEL, 2.6) });
  const swd = s === 0 ? 10 : 0, swX = rh ? rh[0] + swd : 0; let swordL = null;
  if (W.includes('sword') && rh) swordL = ({ parts: [sh('rect', rc(swX - 3.5, rh[1] - 62, 7, 56, 3.5), '#bdf3ff'), sh('rect', rc(swX - 10, rh[1] - 8, 20, 6, 3), YEL)], det: `<rect ${rc(swX - 1, rh[1] - 58, 2, 46, 1)} fill="#fff"/>`, cls: 'sword' });
  if (swordL && s) L.push(swordL);
  // head
  const hp = [sh('rect', rc(100 - hw - 7, hy - 9, 12, 18, 5), c.dark), sh('rect', rc(100 + hw - 5, hy - 9, 12, 18, 5), c.dark), sh('rect', rc(100 - hw, hy - hh, hw * 2, hh * 2, s === 0 ? 30 : 24), c.body)];
  if (!hat && !helm) {
    const ax = sleep ? 108 : 100, ay = hy - hh - (s === 0 ? 15 : 16), ball = sleep ? c.dark : o.polish > 1 ? GOLD : RED;
    if (W.includes('head2')) hp.unshift(ln(`M${100 - 12} ${hy - hh + 2}L${100 - 18} ${ay - 2}`, 4, c.dark), ln(`M${100 + 12} ${hy - hh + 2}L${100 + 18} ${ay - 2}`, 4, c.dark), sh('circle', `cx="${100 - 18}" cy="${ay - 4}" r="5.5"`, ball), sh('circle', `cx="${100 + 18}" cy="${ay - 4}" r="5.5"`, YEL));
    else if (o.cute) hp.unshift(ln(`M100 ${hy - hh + 2}Q100 ${ay + 6} ${ax} ${ay + 2}`, 4, c.dark), sh('path', `d="M${ax} ${ay + 6}C${ax - 12} ${ay - 2} ${ax - 7} ${ay - 12} ${ax} ${ay - 6}C${ax + 7} ${ay - 12} ${ax + 12} ${ay - 2} ${ax} ${ay + 6}Z"`, sleep ? c.dark : RED));
    else hp.unshift(ln(`M100 ${hy - hh + 2}Q100 ${ay + 6} ${ax} ${ay + 2}`, 4, c.dark), sh('circle', `cx="${ax}" cy="${ay}" r="${s === 0 ? 6.5 : 6}"`, ball));
    if (full || mid) hp.unshift(sh('path', `d="M${100 - hw + 6} ${hy - hh + 6}l-9 -13 17 6z"`, YEL), sh('path', `d="M${100 + hw - 6} ${hy - hh + 6}l9 -13 -17 6z"`, YEL));
  }
  const vw = hw * .8, vt = hy - hh * .56, vh = hh * 1.2, fk = o.cute ? hw / 42 * 1.16 : hw / 42;
  const hdet = `<path d="M${f(100 - hw + 9)} ${f(hy - hh + 10)}q4 -6 16 -6" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".75"/>` +
    `<rect ${rc(100 - vw, vt, vw * 2, vh, 15)} fill="${VIS}"/>` + botFace(100, hy + hh * .02, fk, m, !sleep) +
    // head2 keeps the old `.blinker` CSS hook: a light on the left antenna ball
    (W.includes('head2') && !hat && !helm ? `<circle class="blinker" cx="82" cy="${f(hy - hh - (s === 0 ? 15 : 16) - 4)}" r="2.6" fill="#fff"/>` : '');
  const tilt = m === 'cheer' ? `rotate(6 100 ${hy + hh})` : sleep && s ? `rotate(5 100 ${hy + hh}) translate(0 3)` : m === 'hungry' ? 'translate(0 -3)' : '';
  L.push({ parts: hp, det: hdet, tf: tilt, cls: 'pe-head' });
  if (swordL && !s) L.push(swordL); // body-less form: the sword goes in front of the head-body
  if (hat) { const H = hatShapes(100, hy - hh - 5, hw / 46); L.push({ parts: [sh('path', `d="${H.crown}"`, RED), sh('path', `d="${H.brim}"`, '#24306e'), sh('circle', `cx="${H.knot[0]}" cy="${H.knot[1]}" r="${H.knot[2]}"`, YEL)], det: `<path d="${H.band}" stroke="${YEL}" stroke-width="3" fill="none" stroke-linecap="round"/>`, tf: tilt }); }
  if (helm) { const t = hy - hh, k = hw / 42; L.push({ parts: [sh('path', `d="M${f(100 - hw - 3)} ${f(t + 12 * k)}Q${f(100 - hw)} ${f(t - 18 * k)} 100 ${f(t - 20 * k)}Q${f(100 + hw)} ${f(t - 18 * k)} ${f(100 + hw + 3)} ${f(t + 12 * k)}Z"`, '#c22a2f'), sh('path', `d="M100 ${f(t - 18 * k)}l-6 -16 6 4 6 -4z"`, YEL)], det: `<path d="M${f(100 - hw + 2)} ${f(t + 6 * k)}Q100 ${f(t - 6 * k)} ${f(100 + hw - 2)} ${f(t + 6 * k)}" stroke="${YEL}" stroke-width="3" fill="none"/>` + ulzii(100, f(t - 6 * k), .5, YEL, 2.4), tf: tilt }); }
  const A = { kind: 'robot', hx: 100, hy, hr: hw, top: hy - hh - 4, tf: tilt, eyes: [[100 - 15 * fk, hy + hh * .02], [100 + 15 * fk, hy + hh * .02], 10 * fk] };
  wearHead(K, A, W.filter(x => x !== 'hat'), L, true);
  if (s && (W.includes('scarf') || W.includes('bell') || W.includes('medal'))) wearNeck(K, Object.assign(A, { nk: [100, hy + hh + 4] }), W, L);
  if (m === 'eat') L.push(foodLayer(K, 'battery', s ? 100 : rh[0], s ? T.ty - 8 : rh[1] - 18, .8, s ? 90 : 0, 'pe-food'));
  let fx = '';
  const stroke = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
  if (m === 'happy') fx = spark(100 + hw + 20, hy - hh - 4, 9, YEL, stroke) + spark(100 - hw - 18, hy - hh + 2, 6, YEL, stroke) + spark(100 + hw + 30, hy + 10, 5, '#fff', stroke);
  if (m === 'cheer') fx = heart(100 + hw + 22, hy - hh + (s ? -2 : 4), 1.5, RED, `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"`);
  if (sleep) fx = zzz(100 + hw + 6, hy - hh - 2, ZZZ);
  if (m === 'hungry') fx = bubble(100 + hw + 18 > 182 ? 100 - hw - 20 : 100 + hw + 18, Math.max(18, hy - hh - 8), 'battery');
  if (m === 'eat') fx = spark(100 + hw + 14, hy - 6, 7, YEL, stroke) + spark(100 - hw - 12, hy + 6, 5, '#fff', stroke);
  const sc = s === 0 && o.t ? 1 + o.t * .2 : 1, wrap = x => sc !== 1 ? `<g transform="translate(100 182) scale(${f(sc * 100) / 100}) translate(-100 -182)">${x}</g>` : x;
  return (o.noShadow ? '' : `<ellipse cx="100" cy="184" rx="${dy ? 44 : 54}" ry="6" fill="${INK}" opacity=".13"/>`) + wrap(`${dy ? `<g transform="translate(0 ${dy})">` : ''}<g class="pe-all">${out(L)}</g>${dy ? '</g>' : ''}${fx}`);
}
/* car form (bot: car) */
function carC(o) {
  const K = kitC(4, 5), { sh, out } = K, W = o.wear || [], c = W.includes('body3') ? GOLDM : o.c, VIS = '#16204d', L = [];
  L.push({ parts: [sh('path', 'd="M20 158q0-22 22-24l22-2 16-24q6-8 18-8h30q12 0 18 8l16 24 18 3q16 3 16 20v8H20z"', c.body)], det: `<path d="M34 146h146" stroke="${c.dark}" stroke-width="3"/>` + (W.includes('body2') || W.includes('body3') ? `<path d="M50 154h120" stroke="${RED}" stroke-width="5"/>` : '') + `<circle cx="186" cy="152" r="5" fill="#ffd34d" class="lamp"/>`, cls: 'pe-body' });
  L.push({ parts: [sh('path', 'd="M90 108h36q8 0 12 6l10 16H82l2-16q1-6 6-6z"', VIS)], det: botFace(113, 120, .55, o.mood || 'idle', o.mood !== 'sleep'), cls: 'pe-head' });
  [60, 156].forEach(x => L.push({ parts: [sh('circle', `cx="${x}" cy="166" r="16"`, '#2a3352')], det: `<circle cx="${x}" cy="166" r="6.5" fill="#c9d3e0"/><path d="M${x} 154v24M${x - 12} 166h24" stroke="#5d6470" stroke-width="2"/>`, cls: 'wheel' }));
  // the old car drew an owned sword on the car too; keep it (rear deck)
  if (W.includes('sword')) L.splice(1, 0, { parts: [sh('rect', rc(28, 126, 40, 6, 3), '#bdf3ff'), sh('rect', rc(64, 122, 6, 14, 3), YEL)], cls: 'sword' });
  if (W.includes('jet')) L.unshift({ parts: [], det: `<g class="flame"><path d="M20 156l-16 5 16 5z" fill="#ffb020" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/></g>` });
  return `<ellipse cx="108" cy="184" rx="86" ry="6" fill="${INK}" opacity=".13"/><g class="pe-all car">${out(L)}</g>`;
}

/* ================= public renderer ================= */
const GEN = { botgo: botgoC, robot: robotC, unaga: o => quadC('unaga', o), hurga: o => quadC('hurga', o), irves: o => quadC('irves', o), hiimori: o => quadC('hiimori', o) };
const own = (t, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(t, k);
const MOODS = ['idle', 'happy', 'cheer', 'sleep', 'hungry', 'eat'];
// Only ids this build draws reach the drawer; anything else in a saved list is ignored (as before), never interpolated.
// car/fly are abilities drawn from pet.car / pet.fly; an id is drawn only on the kinds the shop sells it to (Pet.forKind)
const DRAWN = Pet.SHOP.filter(x => (x[0] === 'wear' || x[0] === 'bot' || x[0] === 'hm') && x[1] !== 'car' && x[1] !== 'fly');
// The robot's Төл form has no body. If it wears a body-mounted part, it is drawn in the Залуу form so the part stays visible.
const ROBOT_BODY = ['scarf', 'bell', 'medal', 'cape', 'deel', 'body2', 'arm2', 'arm3'];
const num0 = v => typeof v === 'number' && isFinite(v) ? v : null; // real numbers only: Pet.fix / E.normProf already coerce saved data
Pet.FORMS = FORMS;
/* Growth form 0..3 (Төл, Залуу, Өсвөр, Боловсорсон). The profile's grade wins; with no grade the stored stage (0..6) decides. */
Pet.formOf = (grade, stage) => { const g = num0(grade); return g != null ? formOfGrade(Math.max(3, Math.min(12, Math.round(g)))) : formOfGrade(STAGE7_GRADE[Math.max(0, Math.min(6, num0(stage) | 0))]); };
/* Normalise the two call shapes into a plain look: only table keys, booleans and clamped numbers survive. */
function lookOf(kp, o) {
  o = o && typeof o === 'object' ? o : {};
  const pet = kp && typeof kp === 'object' ? kp : null, kind = pet ? pet.kind : kp;
  if (!own(Pet.KINDS, kind)) return null;
  const wsrc = Array.isArray(o.wear) ? o.wear : pet && Array.isArray(pet.wear) ? pet.wear : [];
  const wear = DRAWN.filter(x => Pet.forKind(x[0], kind) && wsrc.includes(x[1])).map(x => x[1]); // table order: same output for any order of the saved list
  const col = own(Pet.COLS, pet ? pet.col : o.col) ? (pet ? pet.col : o.col) : 'base';
  const mood = o.mood === 'eating' ? 'eat' : MOODS.includes(o.mood) ? o.mood : o.state === 'eating' ? 'eat' : MOODS.includes(o.state) ? o.state : 'idle';
  const g = num0(o.grade), grade = g != null ? Math.max(3, Math.min(12, Math.round(g))) : null;
  const st = num0(o.stage), stage = st != null ? Math.max(0, Math.min(6, st | 0)) : pet ? Pet.stage(num0(pet.xp) || 0) : 0;
  // Stable per-pet seed from the birth time (no stored field); 0 (no markings) when unknown.
  const born = pet ? num0(pet.born) : null, seed = born ? hash(String(born)) % 100000 : 0;
  const car = kind === 'robot' && (o.car != null ? o.car === true : !!pet && pet.car === true);
  const fly = kind === 'hiimori' && mood !== 'sleep' && (o.fly != null ? o.fly === true : !!pet && pet.fly === true);
  const sz = num0(o.size), size = sz != null && sz > 0 ? Math.max(8, Math.min(1024, Math.round(sz))) : 0;
  return { kind, wear, col, mood, grade, stage, seed, car, fly, size, head: o.head === true, tall: o.game === true && o.head !== true, still: o.still === true || o.reducedMotion === true };
}
function headBox(kind, a) {
  if (kind === 'robot') { const T = tblN(ROB4, a.F === 0 ? 0 : a.t), r = T.hw * 1.06 + 16; return [100 - r, T.hy - r - 4, 2 * r, 2 * r]; }
  const T = tblN(kind === 'botgo' ? BOT4 : SP[kind].T, a.t), hr = T.hr * (kind === 'botgo' ? 1.13 : 1), r = hr + 16; return [T.hx - r, T.hy + (kind === 'botgo' ? hr * .08 : 0) - r - 2, 2 * r, 2 * r];
}
function render(n) {
  let a = age(n.grade != null ? { grade: n.grade } : { stage7: n.stage });
  if (n.kind === 'robot' && a.F === 0 && n.wear.some(w => ROBOT_BODY.includes(w))) a = { g: a.g, t: 1, F: 1, polish: 0 };
  const sleep = n.mood === 'sleep', fly = n.fly && n.mood !== 'eat' && n.mood !== 'hungry';
  const o = { mood: n.mood, wear: n.wear, t: a.t, F: a.F, polish: a.polish, c: own(Pet.COLS, n.col) ? Pet.COLS[n.col] : PAL[n.kind], seed: n.seed, cute: true, fly, car: n.car };
  const body = n.car ? carC(o) : GEN[n.kind](o);
  const vb = n.head ? headBox(n.kind, a).map((v, i) => f(v + (i === 0 ? 10 : i === 1 ? -6 : 0))).join(' ') : n.tall ? '0 -36 220 236' : '0 0 220 200'; // tall: game sprites keep hats above the head
  const cls = `pet pet-c m-${n.mood}${sleep ? ' sleep' : ''}${n.car ? ' is-car' : ''}${fly ? ' is-fly' : ''}${n.still ? ' still' : ''}${n.head ? ' pet-head' : ''}`;
  // No xmlns and no width/height by default: games.js adds xmlns itself before drawing the SVG to a canvas.
  return `<svg class="${cls}" viewBox="${vb}"${n.size ? ` width="${n.size}" height="${n.size}"` : ''}${n.head ? ' overflow="hidden"' : ''} role="img" aria-label="${Pet.KINDS[n.kind].d}"><g transform="translate(10 -6)">${body}</g></svg>`;
}
// Home and list screens draw the same pets again and again: memoise by the normalised look (bounded).
const CACHE = new Map(), CACHE_MAX = 400;
/* opt: {stage 0..6, grade 3..12, wear, mood|state: idle happy cheer sleep hungry eat, size, head, still}.
   kp is a kind name or a saved pet object; returns '' for an unknown kind. */
Pet.svg = function (kp, o) {
  const n = lookOf(kp, o); if (!n) return '';
  const key = JSON.stringify(n); let s = CACHE.get(key);
  if (s === undefined) { s = render(n); if (CACHE.size >= CACHE_MAX) CACHE.clear(); CACHE.set(key, s); }
  return s;
};
/* The pet contract. Every screen asks for a pet through Pet.view and gets markup for the best renderer available.
   Today that is always the 2D SVG above. A later step may return a 3D canvas host for context 'room' / 'hero' and a
   cached snapshot elsewhere, without touching the callers.
   opts: size (px, optional) · state: idle | happy | cheer | sleep | hungry | eat ('eating' accepted) · grade 3..12 (the
   profile's grade picks the growth form; without it the stored stage does) · context: 'room' | 'hero' | 'avatar' | 'list' |
   'game' ('game' stays a plain self-contained SVG string, with viewBox 0 -36 220 236 so hats are not clipped: games.js rasterises it and draws it with petDraw) · reducedMotion (adds the .still
   class, no animation) · head (crop to the head, for avatars below ~56 px) · stage / wear / mood as for Pet.svg. */
Pet.view = (pet, opts) => {
  opts = opts && typeof opts === 'object' ? opts : {};
  return Pet.svg(pet, { mood: opts.state != null ? opts.state : opts.mood, grade: opts.grade, stage: opts.stage, wear: opts.wear, size: opts.size, head: opts.head, game: opts.context === 'game', still: opts.reducedMotion === true || opts.still === true, car: opts.car, fly: opts.fly });
};
Pet.of = (pet, o) => Pet.svg(pet, o);
/* ---------- дэвсгэр (амьтны гэр) ---------- */
const ger = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k || 1})"><path d="M0 26 L22 6 L44 26 z" fill="#f4f1ea" stroke="#8b7d6b" stroke-width="1.5"/><rect x="0" y="26" width="44" height="22" fill="#fbf8f1" stroke="#8b7d6b" stroke-width="1.5"/><rect x="17" y="32" width="10" height="16" fill="#e0353a"/><path d="M0 34 h44" stroke="#2f6fd6" stroke-width="2"/></g>`;
Pet.scene = (bg, night) => {
  const n = night == null ? Pet.night() : night, sky = n ? '#1a2350' : 'var(--sky)', sun = n ? '<circle cx="330" cy="46" r="20" fill="#fff6c8"/><circle cx="322" cy="40" r="18" fill="#1a2350"/>' + [[40, 30], [90, 60], [160, 24], [220, 52], [270, 20], [380, 70], [120, 90]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`).join('') : '<circle cx="330" cy="48" r="24" fill="#ffd34d"/>';
  let land;
  if (bg === 'gobi') land = `<path d="M0 150 Q90 110 190 146 T400 128 V220 H0z" fill="#e8b96a"/><path d="M0 178 Q140 140 260 170 T400 160 V220 H0z" fill="#d79a4a"/><g fill="#9b6a2f" opacity=".7"><path d="M292 150 q8 -14 16 0 q8 -12 14 0 l2 10 h-34z"/></g>`;
  else if (bg === 'nuur') land = `<path d="M0 120 L60 70 L110 112 L170 58 L240 116 L300 76 L400 120 V150 H0z" fill="#7d8fb3"/><path d="M60 70 l14 12 l-12 2z M170 58 l14 14 l-16 0z" fill="#fff"/><rect y="132" width="400" height="34" fill="#4aa3df"/><path d="M20 146 h50 M150 152 h60 M260 144 h40" stroke="#bfe3fb" stroke-width="2"/><path d="M0 166 Q120 150 240 170 T400 162 V220 H0z" fill="var(--hill1)"/>${[30, 50, 340, 362].map(x => `<path d="M${x} 168 l10 -28 l10 28z" fill="#1f7a4d"/>`).join('')}`;
  else if (bg === 'naadam') land = `<path d="M0 150 Q100 120 200 146 T400 136 V220 H0z" fill="var(--hill2)"/><path d="M0 172 Q140 150 260 168 T400 160 V220 H0z" fill="var(--hill1)"/>${ger(30, 112)}${ger(320, 108, .9)}
    <g><path d="M200 60 v90" stroke="#6e4a22" stroke-width="3"/><path d="M200 60 q-6 10 0 22 q6 10 0 22" stroke="#fff" stroke-width="6" fill="none"/></g>${[[110, '#e0353a'], [150, '#2f6fd6'], [250, '#ffd34d'], [290, '#2fbf71']].map(([x, k]) => `<path d="M${x} 100 v40" stroke="#6e4a22" stroke-width="2"/><path d="M${x} 100 l18 6 l-18 6z" fill="${k}"/>`).join('')}`;
  else if (bg === 'space') return `<svg class="pet-scene" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="400" height="220" fill="#0d1030"/>${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 97) % 400}" cy="${(i * 53) % 160}" r="${i % 3 ? 1 : 1.8}" fill="#fff" opacity="${.5 + (i % 4) / 8}"/>`).join('')}<circle cx="320" cy="50" r="26" fill="#8e5cd9"/><ellipse cx="320" cy="50" rx="42" ry="8" fill="none" stroke="#ffd34d" stroke-width="3"/><circle cx="70" cy="40" r="12" fill="#4aa3df"/><path d="M0 180 Q100 160 200 176 T400 170 V220 H0z" fill="#5d6470"/><circle cx="90" cy="196" r="8" fill="#4a5060"/><circle cx="300" cy="190" r="12" fill="#4a5060"/></svg>`;
  else land = `<path d="M0 140 Q80 96 170 128 T400 112 V220 H0z" fill="var(--hill2)"/><path d="M0 168 Q120 132 240 158 T400 150 V220 H0z" fill="var(--hill1)"/>${ger(46, 120)}`;
  return `<svg class="pet-scene" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="400" height="220" fill="${sky}"/>${sun}${land}${n ? '<rect width="400" height="220" fill="#0b1030" opacity=".35"/>' : ''}</svg>`;
};
/* ---------- 7+ анги: мэдлэгийн одон орон ---------- */
const Stars = MP.Stars = {};
Stars.TITLES = [[0, 'Эхлэгч'], [10, 'Судлаач'], [30, 'Шинжээч'], [60, 'Мастер'], [100, 'Эрдэмтэн'], [150, 'Академич']];
Stars.title = n => { let t = Stars.TITLES[0][1]; Stars.TITLES.forEach(x => { if (n >= x[0]) t = x[1]; }); return t; };
Stars.THEMES = [['night', 'Шөнийн тэнгэр'], ['aurora', 'Туйлын туяа'], ['gobi', 'Говийн үүр'], ['deep', 'Гүн огторгуй']];
Stars.svg = function (pr, W, H) {
  const ks = MP.skills.filter(k => !k.el && k.gr <= pr.gr), cols = MP.DKEYS, cw = W / cols.length, top = 34, bot = 26;
  let rnd = 12345; const r = () => (rnd = rnd * 16807 % 2147483647) / 2147483647; let s = '';
  for (let i = 0; i < 70; i++) s += `<circle cx="${(r() * W).toFixed(1)}" cy="${(r() * H).toFixed(1)}" r="${(r() * 1.1 + .3).toFixed(2)}" class="bg-st"/>`;
  cols.forEach((key, ci) => {
    const L = ks.filter(k => MP.dOf(k.s) === key); const pts = L.map((k, i) => { const y = H - bot - (i + .5) * (H - top - bot) / L.length; const x = ci * cw + cw * (.22 + .56 * (((i * 37 + ci * 11) % 17) / 16)); return [x, y, k]; });
    s += `<path d="M${pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L')}" class="cl"/>`;
    pts.forEach(([x, y, k]) => { const st = (pr.sk[k.id] || {}).st, on = st === 'mast', mid = st === 'dp' || st === 'ok', cur = pr.cur === k.id;
      s += `<g class="sk-st${on ? ' on' : mid ? ' mid' : ''}"><title>${k.gr}-р анги · ${k.t}</title>${cur ? `<circle cx="${x}" cy="${y}" r="11" class="cur"/>` : ''}<circle cx="${x}" cy="${y}" r="${on ? 4.6 : mid ? 3.4 : 2.4}"/></g>`; });
    s += `<text x="${ci * cw + cw / 2}" y="${H - 7}" text-anchor="middle" class="cn">${MP.DSTR[key].split(',')[0]}</text>`;
  });
  return `<svg class="stars" viewBox="0 0 ${W} ${H}" role="img" aria-label="Мэдлэгийн одон орон: эзэмшсэн сэдэв бүр тод од">${s}</svg>`;
};
})();
