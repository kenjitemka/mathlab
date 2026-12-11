/* Mathlab — 3–6-р ангийн тэжээвэр амьтан ба 7+ ангийн «мэдлэгийн одон орон».
   Зарчим: шагнал нь хичээл зүтгэлийг (зөв бодсон бодлого) харуулна; амьтан хэзээ ч өлсөж үхэхгүй, гуниглахгүй —
   хүүхэд удаан ирэхгүй бол зүгээр л унтаж хүлээнэ (айдас, гэм буруугийн мэдрэмжгүй). */
(function () {
'use strict';
const MP = globalThis.MP;
const Pet = MP.Pet = {};
Pet.KINDS = {
  botgo: { n: 'Ботго', d: 'Тэмээний ботго', food: 'ногоо' },
  unaga: { n: 'Унага', d: 'Морины унага', food: 'өвс' },
  hurga: { n: 'Хурга', d: 'Хонины хурга', food: 'өвс' },
  irves: { n: 'Ирвэс', d: 'Ирвэсний бамбарууш', food: 'амттан' }
};
Pet.STAGES = [[0, 'Нялх'], [10, 'Бяцхан'], [60, 'Хөгжилтэй'], [200, 'Өсвөр'], [500, 'Хүчирхэг'], [1000, 'Том'], [2000, 'Аварга']];
Pet.stage = xp => { let s = 0; Pet.STAGES.forEach((x, i) => { if (xp >= x[0]) s = i; }); return s; };
Pet.next = xp => { const s = Pet.stage(xp); return s < Pet.STAGES.length - 1 ? Pet.STAGES[s + 1][0] : null; };
Pet.ACC = [['scarf', 'Улаан ороолт'], ['bell', 'Алтан хонх'], ['hat', 'Монгол малгай'], ['medal', 'Медаль'], ['glasses', 'Нүдний шил'], ['cape', 'Хөх нөмрөг'], ['flower', 'Цэцгийн хэлхээ'], ['crown', 'Аваргын титэм']];
Pet.STEP = 300; // сард 300 бодлого тутамд нэг чимэг нээгдэнэ (2400 = 8 чимэг)
Pet.newPet = (kind, name) => ({ kind, name: String(name || Pet.KINDS[kind].n).slice(0, 20), xp: 0, food: 0, acc: [], wear: [], born: Date.now(), fed: 0 });
Pet.mood = (pet, last) => (Date.now() - (last || 0) > 2 * 864e5 && Date.now() - (pet.fed || 0) > 2 * 864e5 ? 'sleep' : 'idle');

const C = {
  botgo: { body: '#d9a066', dark: '#b07a3f', light: '#efc58e' },
  unaga: { body: '#a8643a', dark: '#5b2f17', light: '#c98a5c' },
  hurga: { body: '#fbf7ee', dark: '#3b3433', light: '#ffffff' },
  irves: { body: '#e6e8ec', dark: '#5d6470', light: '#f7f8fa' }
};
const A = { // толгой, хүзүүний цэг (чимэг байрлуулах)
  botgo: { h: [168, 54], n: [150, 84], c: [118, 120], b: [100, 94] },
  unaga: { h: [164, 60], n: [146, 88], c: [120, 118], b: [100, 94] },
  hurga: { h: [153, 100], n: [138, 118], c: [118, 132], b: [96, 96] },
  irves: { h: [150, 104], n: [134, 124], c: [116, 134], b: [96, 110] }
};
const eye = (x, y, sleep) => sleep ? `<path d="M${x - 4} ${y} q4 3 8 0" class="pe-l" fill="none"/>` : `<g class="pe-eye"><circle cx="${x}" cy="${y}" r="4.2" fill="#1d1a1a"/><circle cx="${x + 1.4}" cy="${y - 1.4}" r="1.4" fill="#fff"/></g>`;
const leg = (x, y1, y2, w, col, hoof) => `<rect x="${x}" y="${y1}" width="${w}" height="${y2 - y1}" rx="${w / 2}" fill="${col}"/>${hoof ? `<rect x="${x - 1}" y="${y2 - 6}" width="${w + 2}" height="7" rx="3" fill="${hoof}"/>` : ''}`;
function body(kind, sleep) {
  const c = C[kind];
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
  if (wear.includes('glasses')) { const ex = kind === 'hurga' ? 156 : kind === 'irves' ? 156 : kind === 'botgo' ? 170 : 162, ey = kind === 'hurga' ? 101 : kind === 'irves' ? 100 : kind === 'botgo' ? 52 : 60; s += `<circle cx="${ex}" cy="${ey}" r="7" fill="none" stroke="#1d1a1a" stroke-width="2"/><path d="M${ex - 7} ${ey} l-8 -2" stroke="#1d1a1a" stroke-width="2"/>`; }
  return s;
}
/* opt: {stage, wear, mood:'idle'|'sleep', nest} */
Pet.svg = function (kind, o) {
  o = o || {}; const st = o.stage || 0, sleep = o.mood === 'sleep', wear = o.wear || [];
  const sc = st === 0 ? 0.62 : 0.66 + st * 0.057; let inner;
  if (st === 0) inner = `<ellipse cx="110" cy="166" rx="62" ry="18" fill="#8a5a2b"/><ellipse cx="110" cy="160" rx="54" ry="12" fill="#c9965a"/>
    <g transform="translate(110 176) scale(${sc}) translate(-110 -176) translate(-8 26)">${body(kind, true)}</g>
    <path d="M50 160 q60 26 120 0 l-6 14 q-54 18 -108 0 z" fill="#a0703c"/>`;
  else inner = `<g class="pe-all" transform="translate(110 176) scale(${sc}) translate(-110 -176)">${body(kind, sleep)}${acc(kind, wear)}</g>`;
  const z = sleep || st === 0 ? `<g class="pe-z"><text x="168" y="${st === 0 ? 120 : 70}" font-size="20" font-weight="800" fill="currentColor">z</text><text x="182" y="${st === 0 ? 104 : 54}" font-size="14" font-weight="800" fill="currentColor">z</text></g>` : '';
  return `<svg class="pet ${sleep ? 'sleep' : ''}" viewBox="0 0 220 200" role="img" aria-label="${Pet.KINDS[kind].d}, ${Pet.STAGES[st][1].toLowerCase()} үе"><ellipse cx="110" cy="176" rx="${50 + st * 6}" ry="7" fill="#000" opacity=".12"/>${inner}${z}</svg>`;
};
/* Тал нутгийн дэвсгэр (амьтны гэр) */
Pet.scene = () => `<svg class="pet-scene" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <rect width="400" height="220" fill="var(--sky)"/><circle cx="330" cy="48" r="24" fill="#ffd34d"/>
  <path d="M0 140 Q80 96 170 128 T400 112 V220 H0z" fill="var(--hill2)"/><path d="M0 168 Q120 132 240 158 T400 150 V220 H0z" fill="var(--hill1)"/>
  <g transform="translate(46 120)"><path d="M0 26 L22 6 L44 26 z" fill="#f4f1ea" stroke="#8b7d6b" stroke-width="1.5"/><rect x="0" y="26" width="44" height="22" fill="#fbf8f1" stroke="#8b7d6b" stroke-width="1.5"/><rect x="17" y="32" width="10" height="16" fill="#e0353a"/><path d="M0 34 h44" stroke="#2f6fd6" stroke-width="2"/></g></svg>`;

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
