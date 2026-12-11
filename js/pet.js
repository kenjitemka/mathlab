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
    ['car', 'fly', 'nap'].forEach(k => { if (pet[k] !== undefined && typeof pet[k] !== 'boolean') { pet[k] = !!pet[k]; fx.n++; } });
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

/* ---------- өнгө ---------- */
const C = {
  botgo: { body: '#d9a066', dark: '#b07a3f', light: '#efc58e' },
  unaga: { body: '#a8643a', dark: '#5b2f17', light: '#c98a5c' },
  hurga: { body: '#fbf7ee', dark: '#3b3433', light: '#ffffff' },
  irves: { body: '#e6e8ec', dark: '#5d6470', light: '#f7f8fa' },
  robot: { body: '#9fb3c8', dark: '#4a5a70', light: '#dfe8f2' },
  hiimori: { body: '#f6f3ff', dark: '#8e7cc3', light: '#ffffff' }
};
Pet.COLS = { gold: { body: '#f2c14e', dark: '#b8860b', light: '#ffe39a' }, sky: { body: '#7cc4f2', dark: '#2f6fd6', light: '#bfe3fb' }, rose: { body: '#f6a5c0', dark: '#d14b7a', light: '#fcd3e1' },
  mint: { body: '#8fdcc0', dark: '#2e9e7a', light: '#c8f1e2' }, night: { body: '#6a6fb0', dark: '#2b2d5e', light: '#9ea2dc' }, snow: { body: '#fbfbff', dark: '#9aa0b5', light: '#ffffff' } };
const colOf = (kind, col) => Pet.COLS[col] || C[kind];
const A = { // толгой, хүзүү, цээж, нуруу (чимэг байрлуулах цэг)
  botgo: { h: [168, 54], n: [150, 84], c: [118, 120], b: [100, 94] },
  unaga: { h: [164, 60], n: [146, 88], c: [120, 118], b: [100, 94] },
  hiimori: { h: [164, 60], n: [146, 88], c: [120, 118], b: [100, 94] },
  hurga: { h: [153, 100], n: [138, 118], c: [118, 132], b: [96, 96] },
  irves: { h: [150, 104], n: [134, 124], c: [116, 134], b: [96, 110] },
  robot: { h: [110, 34], n: [110, 88], c: [110, 112], b: [110, 98] }
};
const eye = (x, y, sleep) => sleep ? `<path d="M${x - 4} ${y} q4 3 8 0" class="pe-l" fill="none"/>` : `<g class="pe-eye"><circle cx="${x}" cy="${y}" r="4.2" fill="#1d1a1a"/><circle cx="${x + 1.4}" cy="${y - 1.4}" r="1.4" fill="#fff"/></g>`;
const leg = (x, y1, y2, w, col, hoof) => `<rect x="${x}" y="${y1}" width="${w}" height="${y2 - y1}" rx="${w / 2}" fill="${col}"/>${hoof ? `<rect x="${x - 1}" y="${y2 - 6}" width="${w + 2}" height="7" rx="3" fill="${hoof}"/>` : ''}`;
function body(kind, sleep, cc) {
  const c = cc || C[kind];
  if (kind === 'botgo') return `
    <path d="M62 104 q-10 12 -6 28" stroke="${c.dark}" stroke-width="5" stroke-linecap="round" fill="none"/>
    ${leg(70, 118, 174, 10, c.dark, '#6e4a22')}${leg(126, 118, 174, 10, c.dark, '#6e4a22')}
    <g class="pe-body"><ellipse cx="104" cy="112" rx="46" ry="26" fill="${c.body}"/>
    <ellipse cx="86" cy="92" rx="15" ry="14" fill="${c.body}"/><ellipse cx="116" cy="92" rx="15" ry="14" fill="${c.body}"/>
    <ellipse cx="100" cy="122" rx="34" ry="10" fill="${c.dark}" opacity=".18"/>
    ${leg(84, 118, 174, 10, c.body, '#6e4a22')}${leg(140, 116, 174, 10, c.body, '#6e4a22')}
    <path d="M140 104 C150 96 150 76 160 60" stroke="${c.body}" stroke-width="19" stroke-linecap="round" fill="none"/>
    <g class="pe-head"><ellipse cx="168" cy="56" rx="17" ry="13" fill="${c.body}"/><ellipse cx="183" cy="62" rx="10" ry="8" fill="${c.light}"/>
    <ellipse cx="158" cy="44" rx="4" ry="7" fill="${c.dark}" transform="rotate(-20 158 44)"/>${eye(170, 52, sleep)}<circle cx="187" cy="60" r="1.6" fill="#6e4a22"/>
    <ellipse cx="174" cy="62" rx="4" ry="2.4" fill="#f29b8a" opacity=".7"/></g></g>`;
  if (kind === 'unaga') return `
    <path d="M62 100 C44 108 46 132 52 146" stroke="${c.dark}" stroke-width="9" stroke-linecap="round" fill="none"/>
    ${leg(72, 116, 174, 9, c.dark, '#2b1a10')}${leg(126, 116, 174, 9, c.dark, '#2b1a10')}
    <g class="pe-body"><ellipse cx="104" cy="108" rx="45" ry="24" fill="${c.body}"/>
    ${leg(86, 116, 174, 9, c.body, '#2b1a10')}${leg(140, 114, 174, 9, c.body, '#2b1a10')}
    <path d="M138 102 C146 92 148 80 154 68" stroke="${c.body}" stroke-width="22" stroke-linecap="round" fill="none"/>
    <path d="M132 96 C138 82 142 70 150 56" stroke="${c.dark}" stroke-width="8" stroke-linecap="round" fill="none"/>
    <g class="pe-head"><ellipse cx="164" cy="64" rx="21" ry="12" fill="${c.body}" transform="rotate(28 164 64)"/><ellipse cx="178" cy="74" rx="9" ry="8" fill="${c.light}"/>
    <path d="M150 50 l4 -14 l7 13 z" fill="${c.body}"/><path d="M146 52 q6 -10 12 -4" stroke="${c.dark}" stroke-width="6" stroke-linecap="round" fill="none"/>
    ${eye(162, 60, sleep)}<circle cx="182" cy="75" r="1.6" fill="#2b1a10"/><path d="M162 104 l0 0" /><circle cx="160" cy="70" r="0"/></g></g>`;
  if (kind === 'hurga') { let w = ''; [[70, 110], [86, 96], [104, 92], [122, 98], [134, 112], [124, 130], [104, 136], [84, 132], [68, 124], [104, 114]].forEach(([x, y], i) => { w += `<circle cx="${x}" cy="${y}" r="${i === 9 ? 26 : 17}" fill="${c.body}" stroke="#e6dfcf" stroke-width="1.5"/>`; });
    return `${leg(78, 132, 174, 9, c.dark)}${leg(118, 132, 174, 9, c.dark)}
    <g class="pe-body">${w}${leg(90, 134, 174, 9, c.dark)}${leg(130, 132, 174, 9, c.dark)}
    <g class="pe-head"><ellipse cx="153" cy="104" rx="16" ry="14" fill="${c.dark}"/><ellipse cx="139" cy="100" rx="10" ry="4.5" fill="${c.dark}" transform="rotate(25 139 100)"/>
    <circle cx="148" cy="90" r="8" fill="${c.body}"/><circle cx="157" cy="88" r="7" fill="${c.body}"/>
    ${sleep ? `<path d="M152 101 q4 3 8 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>` : `<g class="pe-eye"><circle cx="156" cy="101" r="3.6" fill="#fff"/><circle cx="156.8" cy="101.4" r="2" fill="#1d1a1a"/></g>`}
    <ellipse cx="164" cy="110" rx="3" ry="2" fill="#f29b8a"/></g></g>`; }
  // irves
  return `<path d="M60 124 C24 124 20 96 34 86" stroke="${c.body}" stroke-width="15" stroke-linecap="round" fill="none"/>
    <path d="M44 124 l0 0" /><circle cx="40" cy="122" r="3" fill="${c.dark}"/><circle cx="29" cy="106" r="3" fill="${c.dark}"/><circle cx="33" cy="91" r="3" fill="${c.dark}"/>
    ${leg(74, 130, 174, 14, '#cfd3d9')}${leg(118, 130, 174, 14, '#cfd3d9')}
    <g class="pe-body"><ellipse cx="100" cy="128" rx="45" ry="25" fill="${c.body}"/>
    ${[[80, 118], [98, 112], [116, 120], [90, 134], [110, 136], [70, 132]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="none" stroke="${c.dark}" stroke-width="2.4"/>`).join('')}
    ${leg(88, 134, 174, 14, c.body)}${leg(128, 132, 174, 14, c.body)}
    <g class="pe-head"><circle cx="150" cy="104" r="25" fill="${c.body}"/><circle cx="135" cy="84" r="8" fill="${c.body}"/><circle cx="135" cy="84" r="4" fill="#f2b8b0"/><circle cx="162" cy="83" r="8" fill="${c.body}"/><circle cx="162" cy="83" r="4" fill="#f2b8b0"/>
    <ellipse cx="160" cy="114" rx="11" ry="8" fill="${c.light}"/><path d="M157 109 l6 0 l-3 4 z" fill="#e58b86"/>
    <circle cx="140" cy="96" r="2.2" fill="${c.dark}"/><circle cx="146" cy="122" r="2" fill="${c.dark}"/>${eye(156, 100, sleep)}</g></g>`;
}
function acc(kind, wear) {
  const a = A[kind], [hx, hy] = a.h, [nx, ny] = a.n, [cx, cy] = a.c, [bx, by] = a.b; let s = '';
  if (wear.includes('cape')) s += `<path d="M${bx - 30} ${by - 4} q30 -14 52 0 l-6 34 q-22 10 -44 0 z" fill="#2f6fd6" opacity=".92"/>`;
  if (wear.includes('scarf')) s += `<path d="M${nx - 11} ${ny - 6} q11 10 22 0 l1 8 q-12 10 -24 0 z" fill="#e0353a"/><path d="M${nx - 6} ${ny + 4} l-6 18 l8 -2 z" fill="#c22a2f"/>`;
  if (wear.includes('bell')) s += `<circle cx="${nx}" cy="${ny + 10}" r="6.5" fill="#ffc53d" stroke="#b8860b" stroke-width="1.5"/><circle cx="${nx}" cy="${ny + 13}" r="1.6" fill="#7a5a00"/>`;
  if (wear.includes('medal')) s += `<path d="M${cx - 6} ${cy - 26} l6 14 l6 -14" stroke="#2f6fd6" stroke-width="4" fill="none"/><circle cx="${cx}" cy="${cy - 8}" r="7" fill="#ffc53d" stroke="#b8860b" stroke-width="1.5"/><path d="M${cx - 2.5} ${cy - 9} l2.5 -3 l2.5 3 l-2.5 3 z" fill="#b8860b"/>`;
  if (wear.includes('flower')) [-14, -6, 2, 10].forEach((dx, i) => { s += `<circle cx="${hx + dx}" cy="${hy - 15 + Math.abs(dx) / 4}" r="4" fill="${['#ff7aa8', '#ffc53d', '#ffffff', '#ff7aa8'][i]}" stroke="#d14b7a" stroke-width="1"/>`; });
  if (wear.includes('hat')) s += `<path d="M${hx - 16} ${hy - 12} q16 -8 32 0 l-4 -14 q-12 -6 -24 0 z" fill="#c22a2f"/><rect x="${hx - 17}" y="${hy - 14}" width="34" height="5" rx="2.5" fill="#ffc53d"/><circle cx="${hx}" cy="${hy - 30}" r="3.5" fill="#ffc53d"/><path d="M${hx} ${hy - 27} l0 4" stroke="#c22a2f" stroke-width="2"/>`;
  if (wear.includes('crown')) s += `<path d="M${hx - 13} ${hy - 14} l0 -14 l7 7 l6 -10 l6 10 l7 -7 l0 14 z" fill="#ffc53d" stroke="#b8860b" stroke-width="1.5"/><circle cx="${hx}" cy="${hy - 20}" r="2.4" fill="#e0353a"/>`;
  if (wear.includes('glasses')) { const ex = kind === 'robot' ? 121 : kind === 'hurga' ? 156 : kind === 'irves' ? 156 : kind === 'botgo' ? 170 : 162, ey = kind === 'robot' ? 61 : kind === 'hurga' ? 101 : kind === 'irves' ? 100 : kind === 'botgo' ? 52 : 60; s += `<circle cx="${ex}" cy="${ey}" r="7" fill="none" stroke="#1d1a1a" stroke-width="2"/><path d="M${ex - 7} ${ey} l-8 -2" stroke="#1d1a1a" stroke-width="2"/>`; }
  return s;
}
/* ---------- робот: толгой, гар, бие, сэлэм, бамбай, тийрэлтэт гутал; машин болдог ---------- */
const P = (pet, id) => !!pet && (pet.wear || []).includes(id);
function robot(pet, c, sleep) {
  const head = P(pet, 'head3') ? 3 : P(pet, 'head2') ? 2 : 1, arm = P(pet, 'arm3') ? 3 : P(pet, 'arm2') ? 2 : 1, bd = P(pet, 'body3') ? 3 : P(pet, 'body2') ? 2 : 1;
  const metal = bd === 3 ? { body: '#f2c14e', dark: '#9a6b00', light: '#ffe8a3' } : c;
  const eyes = sleep ? `<path d="M93 62 q6 4 12 0 M115 62 q6 4 12 0" stroke="#1b2a6b" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : `<g class="pe-eye"><rect x="92" y="54" width="14" height="14" rx="5" fill="#0d1b3e"/><rect x="114" y="54" width="14" height="14" rx="5" fill="#0d1b3e"/><circle cx="99" cy="61" r="4.2" fill="#4de1ff"/><circle cx="121" cy="61" r="4.2" fill="#4de1ff"/><circle cx="100.5" cy="59.5" r="1.4" fill="#fff"/><circle cx="122.5" cy="59.5" r="1.4" fill="#fff"/></g>`;
  const armL = arm === 1 ? `<rect x="58" y="96" width="14" height="40" rx="7" fill="${metal.dark}"/><circle cx="65" cy="140" r="8" fill="${metal.body}"/>`
    : arm === 2 ? `<rect x="52" y="94" width="20" height="40" rx="9" fill="${metal.dark}"/><rect x="50" y="128" width="24" height="18" rx="7" fill="${metal.body}" stroke="${metal.dark}" stroke-width="2"/>`
    : `<rect x="52" y="94" width="20" height="36" rx="9" fill="${metal.dark}"/><rect x="48" y="126" width="28" height="14" rx="4" fill="#33415c"/><rect x="54" y="140" width="16" height="8" rx="3" fill="#ff5470" class="laser"/>`;
  const armR = arm === 1 ? `<rect x="148" y="96" width="14" height="40" rx="7" fill="${metal.dark}"/><circle cx="155" cy="140" r="8" fill="${metal.body}"/>`
    : `<rect x="148" y="94" width="20" height="40" rx="9" fill="${metal.dark}"/><rect x="146" y="128" width="24" height="18" rx="7" fill="${metal.body}" stroke="${metal.dark}" stroke-width="2"/>`;
  const sword = P(pet, 'sword') ? `<g class="sword"><rect x="153" y="58" width="8" height="78" rx="3" fill="#bdf3ff" stroke="#4de1ff" stroke-width="2"/><rect x="146" y="132" width="22" height="6" rx="3" fill="#ffc53d"/><rect x="154" y="138" width="6" height="12" rx="2" fill="#6e4a22"/></g>` : '';
  const shield = P(pet, 'shield') ? `<g><circle cx="58" cy="128" r="22" fill="#c22a2f" stroke="#ffc53d" stroke-width="3"/><circle cx="58" cy="128" r="12" fill="none" stroke="#ffc53d" stroke-width="2.5"/><path d="M50 128 h16 M58 120 v16" stroke="#ffc53d" stroke-width="2.5"/></g>` : '';
  const legs = `<rect x="88" y="138" width="16" height="30" rx="6" fill="${metal.dark}"/><rect x="116" y="138" width="16" height="30" rx="6" fill="${metal.dark}"/>
    <rect x="${P(pet, 'jet') ? 82 : 84}" y="164" width="${P(pet, 'jet') ? 28 : 24}" height="11" rx="5" fill="${P(pet, 'jet') ? '#e0353a' : metal.body}"/><rect x="${P(pet, 'jet') ? 110 : 112}" y="164" width="${P(pet, 'jet') ? 28 : 24}" height="11" rx="5" fill="${P(pet, 'jet') ? '#e0353a' : metal.body}"/>
    ${P(pet, 'jet') ? '<g class="flame"><path d="M90 176 l6 14 l6 -14 z M118 176 l6 14 l6 -14 z" fill="#ffb020"/></g>' : ''}`;
  const torso = `<rect x="74" y="86" width="72" height="56" rx="14" fill="${metal.body}" stroke="${metal.dark}" stroke-width="2.5"/>
    <rect x="90" y="96" width="40" height="28" rx="7" fill="${metal.light}"/><path d="M110 116 l-7 -7 a4.5 4.5 0 0 1 7 -5 a4.5 4.5 0 0 1 7 5 z" fill="#ff5470" class="heart"/>
    ${bd >= 2 ? `<path d="M74 100 h72 M74 128 h72" stroke="${metal.dark}" stroke-width="3"/><circle cx="80" cy="92" r="2.4" fill="#ffc53d"/><circle cx="140" cy="92" r="2.4" fill="#ffc53d"/><circle cx="80" cy="136" r="2.4" fill="#ffc53d"/><circle cx="140" cy="136" r="2.4" fill="#ffc53d"/>` : ''}`;
  const headG = `<rect x="104" y="80" width="12" height="8" fill="${metal.dark}"/>
    <rect x="80" y="38" width="60" height="44" rx="15" fill="${metal.body}" stroke="${metal.dark}" stroke-width="2.5"/>${eyes}<path d="M101 73 q9 6 18 0" stroke="#1b2a6b" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <rect x="74" y="52" width="7" height="16" rx="3" fill="${metal.dark}"/><rect x="139" y="52" width="7" height="16" rx="3" fill="${metal.dark}"/>
    ${head === 2 ? `<path d="M110 38 v-16" stroke="${metal.dark}" stroke-width="3"/><circle cx="110" cy="20" r="5" fill="#ff5470" class="blinker"/>` : ''}
    ${head === 3 ? `<path d="M78 50 q32 -30 64 0 l0 -6 q-32 -26 -64 0 z" fill="#c22a2f" stroke="#ffc53d" stroke-width="2"/><path d="M110 18 l0 -12" stroke="#ffc53d" stroke-width="3"/><path d="M110 6 q-8 6 -4 14 M110 6 q8 6 4 14" stroke="#e0353a" stroke-width="3" fill="none"/>` : ''}`;
  return `${legs}<g class="pe-body">${armL}${shield}${torso}${armR}${sword}<g class="pe-head">${headG}</g></g>`;
}
function car(pet, c) {
  const bd = P(pet, 'body3'), metal = bd ? { body: '#f2c14e', dark: '#9a6b00', light: '#ffe8a3' } : c;
  return `<g class="car"><path d="M28 150 q0 -22 22 -24 l26 -2 l16 -22 q6 -6 16 -6 h28 q12 0 18 8 l14 20 l22 4 q16 3 16 20 v8 h-178 z" fill="${metal.body}" stroke="${metal.dark}" stroke-width="3"/>
    <path d="M98 104 h26 q8 0 12 6 l10 14 h-56 z" fill="#bfe3fb" stroke="${metal.dark}" stroke-width="2"/><rect x="102" y="110" width="9" height="9" rx="3" fill="#0d1b3e"/><rect x="118" y="110" width="9" height="9" rx="3" fill="#0d1b3e"/><circle cx="106" cy="114" r="2.6" fill="#4de1ff"/><circle cx="122" cy="114" r="2.6" fill="#4de1ff"/>
    <path d="M40 138 h150" stroke="${metal.dark}" stroke-width="2"/>${P(pet, 'body2') || bd ? `<path d="M60 144 h110" stroke="#e0353a" stroke-width="5"/>` : ''}<circle cx="196" cy="144" r="5" fill="#ffd34d" class="lamp"/><rect x="24" y="140" width="8" height="6" rx="2" fill="#e0353a"/>
    ${P(pet, 'sword') ? '<rect x="44" y="118" width="40" height="5" rx="2" fill="#bdf3ff" stroke="#4de1ff"/>' : ''}${P(pet, 'jet') ? '<g class="flame"><path d="M26 150 l-16 4 l16 4 z" fill="#ffb020"/></g>' : ''}
    <g class="wheel" style="transform-origin:68px 160px"><circle cx="68" cy="160" r="17" fill="#1d2433"/><circle cx="68" cy="160" r="7" fill="#c9d3e0"/><path d="M68 146 v28 M54 160 h28" stroke="#5d6470" stroke-width="2"/></g>
    <g class="wheel" style="transform-origin:160px 160px"><circle cx="160" cy="160" r="17" fill="#1d2433"/><circle cx="160" cy="160" r="7" fill="#c9d3e0"/><path d="M160 146 v28 M146 160 h28" stroke="#5d6470" stroke-width="2"/></g></g>`;
}
function wings(pet, c) { const big = P(pet, 'wing2'); const s = big ? 1.35 : 1;
  return `<g class="wing" style="transform-origin:104px 96px"><g transform="translate(104 96) scale(${s}) translate(-104 -96)"><path d="M100 96 C80 52 50 46 30 54 C46 60 52 66 54 72 C40 72 32 78 28 86 C44 84 54 88 58 92 C48 96 44 102 44 108 C66 100 86 102 100 100 z" fill="${c.light}" stroke="${c.dark}" stroke-width="2"/>
    <path d="M96 94 C80 70 64 64 50 64 M94 98 C78 86 64 84 52 86" stroke="${c.dark}" stroke-width="1.5" fill="none" opacity=".6"/></g></g>`; }
function mane() { return ['#e0353a', '#ff9f1a', '#ffd34d', '#2fbf71', '#2f6fd6', '#8e5cd9'].map((k, i) => `<path d="M${148 - i * 3} ${52 + i * 8} q-${10 + i} ${4} -${14 + i * 2} ${12}" stroke="${k}" stroke-width="5" stroke-linecap="round" fill="none"/>`).join(''); }
function saddle() { return `<path d="M84 86 q20 -8 40 0 l-2 16 q-18 6 -36 0 z" fill="#c22a2f" stroke="#ffc53d" stroke-width="2"/><path d="M90 92 h28" stroke="#ffc53d" stroke-width="2" stroke-dasharray="4 3"/><path d="M104 102 v20" stroke="#6e4a22" stroke-width="2"/><rect x="99" y="120" width="10" height="7" rx="2" fill="#ffc53d"/>`; }
/* хээтэй хөнжил (бүх амьтанд): монгол хээ бүхий нөмрөг */
function deel(kind) { const [bx, by] = A[kind].b; if (kind === 'robot') return `<path d="M76 100 h68 v30 q-34 10 -68 0 z" fill="#2f6fd6" opacity=".95"/><path d="M80 112 h60" stroke="#ffc53d" stroke-width="3" stroke-dasharray="6 4"/>`;
  return `<path d="M${bx - 28} ${by - 2} q28 -12 56 0 l-4 30 q-24 8 -48 0 z" fill="#2f6fd6"/><path d="M${bx - 22} ${by + 14} h44" stroke="#ffc53d" stroke-width="3" stroke-dasharray="5 4"/><circle cx="${bx}" cy="${by + 4}" r="5" fill="none" stroke="#ffc53d" stroke-width="2"/>`; }

/* opt: {stage, wear, mood:'idle'|'sleep'} — эхний аргумент нь амьтны төрөл эсвэл бүтэн pet обьект */
Pet.svg = function (kp, o) {
  o = o || {}; const pet = typeof kp === 'object' ? kp : null, kind = pet ? pet.kind : kp; if (!Pet.KINDS[kind]) return '';
  const st = o.stage != null ? o.stage : pet ? Pet.stage(pet.xp) : 0, sleep = o.mood === 'sleep', wear = o.wear || (pet ? pet.wear : []) || [];
  const c = colOf(kind, pet ? pet.col : null), pw = pet || { wear };
  const sc = st === 0 ? 0.62 : 0.66 + st * 0.057; let inner, cls = '';
  const acc2 = acc(kind === 'hiimori' ? 'unaga' : kind, wear) + (wear.includes('deel') ? deel(kind) : '');
  if (kind === 'robot') {
    if (st === 0) inner = `<g transform="translate(110 176) scale(.62) translate(-110 -176) translate(-4 12)">${robot(pw, c, true)}</g><path d="M44 120 h132 v56 h-132 z" fill="#c9965a" stroke="#8a5a2b" stroke-width="3"/><path d="M44 120 l-12 -18 h76 l2 18 M176 120 l12 -18 h-76" fill="#dcae73" stroke="#8a5a2b" stroke-width="3"/><text x="110" y="156" text-anchor="middle" font-size="16" font-weight="800" fill="#6e4a22">БОТ</text>`;
    else if (pet && pet.car) { cls = ' is-car'; inner = `<g class="pe-all" transform="translate(110 176) scale(${Math.min(1, sc + .1)}) translate(-110 -176)">${car(pw, c)}</g>`; }
    else inner = `<g class="pe-all" transform="translate(110 176) scale(${sc}) translate(-110 -176)">${robot(pw, c, sleep)}${acc('robot', wear.filter(w => ['hat', 'crown', 'medal', 'scarf', 'cape', 'glasses', 'bell'].includes(w))) }${wear.includes('deel') ? deel('robot') : ''}</g>`;
  } else {
    const bk = kind === 'hiimori' ? 'unaga' : kind;
    const bodyS = body(bk, sleep || st === 0, c);
    if (st === 0) inner = `<ellipse cx="110" cy="166" rx="62" ry="18" fill="#8a5a2b"/><ellipse cx="110" cy="160" rx="54" ry="12" fill="#c9965a"/>
      <g transform="translate(110 176) scale(${sc}) translate(-110 -176) translate(-8 26)">${kind === 'hiimori' ? wings(pw, c) : ''}${bodyS}</g><path d="M50 160 q60 26 120 0 l-6 14 q-54 18 -108 0 z" fill="#a0703c"/>`;
    else { const flying = kind === 'hiimori' && pet && pet.fly; if (flying) cls = ' is-fly';
      inner = `<g class="pe-all" transform="translate(110 ${flying ? 150 : 176}) scale(${sc}) translate(-110 -176)">${kind === 'hiimori' ? wings(pw, c) : ''}${bodyS}${kind === 'hiimori' && wear.includes('mane') ? mane() : ''}${kind === 'hiimori' && wear.includes('saddle') ? saddle() : ''}${acc2}</g>`; }
  }
  const z = sleep || st === 0 ? `<g class="pe-z"><text x="168" y="${st === 0 ? 120 : 70}" font-size="20" font-weight="800" fill="currentColor">z</text><text x="182" y="${st === 0 ? 104 : 54}" font-size="14" font-weight="800" fill="currentColor">z</text></g>` : '';
  return `<svg class="pet${sleep ? ' sleep' : ''}${cls}" viewBox="0 0 220 200" role="img" aria-label="${Pet.KINDS[kind].d}"><ellipse cx="110" cy="176" rx="${50 + st * 6}" ry="7" fill="#000" opacity=".12"/>${inner}${z}</svg>`;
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
