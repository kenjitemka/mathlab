/* Mathlab — тамагочийн мини тоглоом. Тоглох эрхийг зөвхөн дасгал хийж цуглуулсан оноогоор авна (MP.Pet.GAME оноо).
   1) Од барих  2) Таван хошуу мал — хос олох  3) Наадмын уралдаан (робот бол машинаар)  4) Хашаа үсрэх  5) Тооны бөмбөлөг
   6) Шагай харваа  7) Морин хуурын ая  8) Тарвага барих. Тоглоом бүр 30–70 секунд. */
(function () {
'use strict';
const MP = globalThis.MP, G = MP.Games = {};
G.LIST = [
  { id: 'star', n: 'Од барих', d: 'Тэнгэрээс унах одыг бариарай. Алтан од 3 оноо!' },
  { id: 'mem', n: 'Таван хошуу мал', d: 'Ижил хоёр хөзрийг олоорой. Малынхаа нэрийг ч давтана.' },
  { id: 'race', n: 'Наадмын уралдаан', d: 'Чулуунаас зайлж, од цуглуулж хурдлаарай!' },
  { id: 'jump', n: 'Хашаа үсрэх', d: 'Тал нутгаар гүйж, хашаа, чулуун дээгүүр үсэр. Давхар үсрэлт ч бий!' },
  { id: 'pop', n: 'Тооны бөмбөлөг', d: 'Зорилтот тоотой тэнцүү бөмбөлгийг хурдан ол: 3 + 4, 2 × 6, 15 − 8…' },
  { id: 'shagai', n: 'Шагай харваа', d: 'Монгол уламжлалт харваа: зөв мөчид дарж шагайгаа онож унага!' },
  { id: 'simon', n: 'Морин хуурын ая', d: 'Аяыг сонсоод яг тэр дарааллаар тогло. Хэр урт ая цээжлэх вэ?' },
  { id: 'whack', n: 'Тарвага барих', d: 'Нүхнээс гарах тарвагыг бариарай. Алтан тарвага 5 оноо, зараанаас болгоомжил!' }
];
const imgOf = svg => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); return i; };
// The pet as a canvas sprite: the same self-contained SVG string as Pet.svg. look = { grade } from the profile (optional).
const sprite = (pet, state, look) => imgOf(MP.Pet.view(pet, { state, grade: look && look.grade, context: 'game' }));
// The game sprite has 36 extra units above the pet (viewBox 0 -36 220 236) so tall hats, outline included, are not clipped.
// Draw it where the old 220x200 picture of size w x h was drawn: same scale, feet in the same place.
const petDraw = (g, im, x, y, w, h) => g.drawImage(im, x, y - 36 * h / 200, w, h * 236 / 200);
const snd = k => MP.Snd && MP.Snd[k] && MP.Snd[k]();
function frame(host, title) {
  host.innerHTML = `<div class="gm"><div class="gm-top"><b>${title}</b><span class="gm-s">Оноо: <b class="gs">0</b></span><span class="gm-t"></span></div><div class="gm-box"></div><p class="sm mut gm-help"></p></div>`;
  return { box: host.querySelector('.gm-box'), sc: host.querySelector('.gs'), tm: host.querySelector('.gm-t'), help: host.querySelector('.gm-help') };
}
function canvas(box, w, h) { const c = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1); c.width = w * dpr; c.height = h * dpr; c.style.width = '100%'; c.style.maxWidth = w + 'px'; c.style.aspectRatio = w + '/' + h; c.className = 'gm-c'; box.append(c); const g = c.getContext('2d'); g.scale(dpr, dpr); return { c, g }; }
const star = (g, x, y, r, col) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fillStyle = col; g.fill(); };
/* ---- 1. Од барих ---- */
function starGame(host, pet, end, look) {
  const W = 360, H = 440, F = frame(host, 'Од барих'), { c, g } = canvas(F.box, W, H); F.help.textContent = 'Хуруугаараа эсвэл хулганаараа чирж, ← → товчоор хөдөлгөнө.';
  const im = sprite(pet, 'idle', look); let x = W / 2, sc = 0, t0 = performance.now(), items = [], last = 0, raf, over = false; const DUR = 35000;
  const mv = e => { const r = c.getBoundingClientRect(); const px = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; x = Math.max(30, Math.min(W - 30, px / r.width * W)); };
  c.addEventListener('pointermove', mv); c.addEventListener('touchmove', e => { e.preventDefault(); mv(e); }, { passive: false });
  const key = e => { if (e.key === 'ArrowLeft') x = Math.max(30, x - 26); if (e.key === 'ArrowRight') x = Math.min(W - 30, x + 26); }; addEventListener('keydown', key);
  const loop = now => { if (!c.isConnected) return fin(); const el = now - t0; if (el > DUR) return fin(); if (now - last > 520 - Math.min(300, el / 120)) { last = now; const r = Math.random(); items.push({ x: 20 + Math.random() * (W - 40), y: -20, v: 2 + Math.random() * 2 + el / 15000, k: r < .12 ? 'gold' : r < .3 ? 'rock' : 'star' }); }
    g.fillStyle = '#1a2350'; g.fillRect(0, 0, W, H); for (let i = 0; i < 30; i++) { g.fillStyle = '#ffffff55'; g.fillRect((i * 97) % W, (i * 61 + el / 30) % H, 2, 2); }
    g.fillStyle = '#2b6b4a'; g.fillRect(0, H - 30, W, 30);
    items.forEach(o => { o.y += o.v; if (o.k === 'rock') { g.fillStyle = '#8a8f9c'; g.beginPath(); g.arc(o.x, o.y, 13, 0, 7); g.fill(); g.fillStyle = '#5d6470'; g.beginPath(); g.arc(o.x - 4, o.y - 3, 4, 0, 7); g.fill(); } else star(g, o.x, o.y, o.k === 'gold' ? 16 : 11, o.k === 'gold' ? '#ffc53d' : '#fff6c8');
      if (o.y > H - 90 && o.y < H - 30 && Math.abs(o.x - x) < 40) { o.hit = 1; if (o.k === 'rock') { sc = Math.max(0, sc - 2); snd('boom'); } else { sc += o.k === 'gold' ? 3 : 1; snd('pop'); } F.sc.textContent = sc; } });
    items = items.filter(o => !o.hit && o.y < H + 20); try { petDraw(g, im, x - 45, H - 110, 90, 82); } catch (e) { }
    F.tm.textContent = Math.ceil((DUR - el) / 1000) + ' сек'; raf = requestAnimationFrame(loop); };
  const fin = () => { if (over) return; over = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); end(sc); };
  raf = requestAnimationFrame(loop); return () => { over = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); };
}
/* ---- 2. Таван хошуу мал: хос олох ---- */
function memGame(host, pet, end) {
  const F = frame(host, 'Таван хошуу мал'); F.help.textContent = 'Хоёр хөзөр эргүүлж ижлийг нь ол. Таван хошуу мал: морь, үхэр, тэмээ, хонь, ямаа.';
  const S = [['🐎', 'Морь'], ['🐄', 'Үхэр'], ['🐫', 'Тэмээ'], ['🐑', 'Хонь'], ['🐐', 'Ямаа'], ['🦅', 'Бүргэд']];
  const deck = S.concat(S).map((x, i) => ({ x, i })).sort(() => Math.random() - .5); let open = [], moves = 0, got = 0, lock = false, t0 = Date.now(), tick;
  F.box.innerHTML = `<div class="mem">${deck.map((d, i) => `<button class="mc" data-i="${i}" aria-label="Хөзөр ${i + 1}"><span class="f">?</span><span class="b"><span class="e">${d.x[0]}</span><span class="sm">${d.x[1]}</span></span></button>`).join('')}</div>`;
  tick = setInterval(() => { F.tm.textContent = Math.floor((Date.now() - t0) / 1000) + ' сек'; }, 500);
  F.box.addEventListener('click', e => { const b = e.target.closest('.mc'); if (!b || lock || b.classList.contains('on')) return; b.classList.add('on'); snd('pop'); open.push(b);
    if (open.length < 2) return; moves++; const [a, c] = open; open = [];
    if (deck[a.dataset.i].x[0] === deck[c.dataset.i].x[0]) { got++; a.classList.add('ok'); c.classList.add('ok'); snd('ok'); const sc = Math.max(5, 40 - moves * 2 + got * 5); F.sc.textContent = sc; if (got === S.length) { clearInterval(tick); setTimeout(() => end(sc), 600); } }
    else { lock = true; setTimeout(() => { a.classList.remove('on'); c.classList.remove('on'); lock = false; }, 800); } });
  return () => clearInterval(tick);
}
/* ---- 3. Наадмын уралдаан (3 эгнээ) ---- */
function raceGame(host, pet, end, opt) {
  const W = 330, H = 460, F = frame(host, pet.kind === 'robot' ? 'Машин уралдаан' : 'Наадмын уралдаан'), { c, g } = canvas(F.box, W, H); F.help.textContent = 'Зүүн, баруун талыг дарж эсвэл ← → товчоор эгнээ солино.';
  const look = Object.assign({}, pet, { car: pet.kind === 'robot' ? true : pet.car }); const im = sprite(look, 'idle', opt);
  let lane = 1, sc = 0, dist = 0, sp = 3.2, obs = [], raf, over = false, last = 0, t0 = performance.now(); const LX = i => W / 6 + i * W / 3;
  const L = () => { lane = Math.max(0, lane - 1); }, R = () => { lane = Math.min(2, lane + 1); };
  c.addEventListener('pointerdown', e => { const r = c.getBoundingClientRect(); (e.clientX - r.left < r.width / 2 ? L : R)(); });
  const key = e => { if (e.key === 'ArrowLeft') L(); if (e.key === 'ArrowRight') R(); }; addEventListener('keydown', key);
  const loop = now => { if (!c.isConnected) return fin(); const el = now - t0; sp = 3.2 + el / 9000; dist += sp;
    if (now - last > Math.max(380, 900 - el / 40)) { last = now; const ln = Math.floor(Math.random() * 3); obs.push({ l: ln, y: -30, k: Math.random() < .35 ? 'star' : 'rock' }); }
    g.fillStyle = '#7fbf6a'; g.fillRect(0, 0, W, H); g.fillStyle = '#d9b77a'; g.fillRect(16, 0, W - 32, H);
    g.strokeStyle = '#fff8'; g.setLineDash([18, 18]); g.lineDashOffset = -dist; g.lineWidth = 3; [1, 2].forEach(i => { g.beginPath(); g.moveTo(16 + i * (W - 32) / 3, 0); g.lineTo(16 + i * (W - 32) / 3, H); g.stroke(); }); g.setLineDash([]);
    let px = LX(lane);
    obs.forEach(o => { o.y += sp; const ox = LX(o.l); if (o.k === 'rock') { g.fillStyle = '#7a7f8c'; g.beginPath(); g.ellipse(ox, o.y, 22, 16, 0, 0, 7); g.fill(); } else star(g, ox, o.y, 14, '#ffc53d');
      if (o.l === lane && o.y > H - 120 && o.y < H - 40) { if (o.k === 'star') { o.hit = 1; sc += 5; snd('pop'); } else { snd('boom'); return fin(); } } });
    if (over) return; obs = obs.filter(o => !o.hit && o.y < H + 30);
    try { petDraw(g, im, px - 48, H - 130, 96, 88); } catch (e) { }
    const total = sc + Math.floor(dist / 60); F.sc.textContent = total; F.tm.textContent = Math.floor(el / 1000) + ' сек'; if (el > 60000) return fin(); raf = requestAnimationFrame(loop); };
  const fin = () => { if (over) return; over = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); end(sc + Math.floor(dist / 60)); };
  raf = requestAnimationFrame(loop); return () => { over = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); };
}
/* ---- 4. Хашаа үсрэх (гүйдэг тоглоом) ---- */
function jumpGame(host, pet, end, look) {
  const W = 380, H = 300, GY = H - 46, F = frame(host, 'Хашаа үсрэх'), { c, g } = canvas(F.box, W, H); F.help.textContent = 'Дэлгэц дээр дарж эсвэл зай (space), ↑ товчоор үсэрнэ. Агаарт дахин дарвал давхар үсэрнэ!';
  const im = sprite(pet, 'happy', look); let y = 0, vy = 0, jumps = 0, obs = [], stars = [], dist = 0, sp = 4, sc = 0, raf, over = false, lastO = 0, t0 = performance.now();
  const jump = () => { if (jumps < 2) { vy = jumps ? 8.5 : 10.5; jumps++; snd('pop'); } };
  c.addEventListener('pointerdown', e => { e.preventDefault(); jump(); });
  const key = e => { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); jump(); } }; addEventListener('keydown', key);
  const hill = (off, col, hgt, k) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, GY); for (let x = 0; x <= W; x += 10) g.lineTo(x, GY - hgt - Math.sin((x + off) / k) * hgt * .6); g.lineTo(W, GY); g.fill(); };
  const loop = now => { if (!c.isConnected) return fin(); const el = now - t0; sp = 4 + el / 12000; dist += sp;
    if (now - lastO > Math.max(700, 1500 - el / 30) + Math.random() * 500) { lastO = now; const k = Math.random() < .55 ? 'fence' : 'rock'; obs.push({ x: W + 20, w: k === 'fence' ? 30 : 26, h: k === 'fence' ? 40 + Math.random() * 12 : 24, k }); if (Math.random() < .6) stars.push({ x: W + 20 + 40 + Math.random() * 60, y: GY - 90 - Math.random() * 60 }); }
    vy -= .55; y = Math.max(0, y + vy); if (y === 0) { vy = 0; jumps = 0; }
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#7cc8ff'); sky.addColorStop(1, '#d8f0ff'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(W - 50, 46, 22, 0, 7); g.fill();
    hill(dist * .2, '#9fd18b', 40, 70); hill(dist * .5, '#6fb35a', 22, 45); g.fillStyle = '#c9a46a'; g.fillRect(0, GY, W, H - GY); g.fillStyle = '#b08b52'; for (let x = -(dist % 40); x < W; x += 40) g.fillRect(x, GY + 14, 20, 4);
    const px = 80, py = GY - y; let hit = false;
    obs.forEach(o => { o.x -= sp; if (o.k === 'fence') { g.fillStyle = '#8b5a2b'; g.fillRect(o.x, GY - o.h, 6, o.h); g.fillRect(o.x + o.w - 6, GY - o.h, 6, o.h); g.fillStyle = '#b5773a'; g.fillRect(o.x - 2, GY - o.h + 6, o.w + 4, 6); g.fillRect(o.x - 2, GY - o.h / 2, o.w + 4, 6); }
      else { g.fillStyle = '#7a7f8c'; g.beginPath(); g.ellipse(o.x + o.w / 2, GY - o.h / 2 + 2, o.w / 2 + 2, o.h / 2, 0, 0, 7); g.fill(); }
      if (o.x < px + 22 && o.x + o.w > px - 22 && py > GY - o.h + 4) hit = true; });
    stars.forEach(s => { s.x -= sp; star(g, s.x, s.y, 12, '#ffc53d'); if (Math.abs(s.x - px) < 30 && Math.abs(s.y - (py - 35)) < 38) { s.hit = 1; sc += 3; snd('coin'); } });
    obs = obs.filter(o => o.x > -50); stars = stars.filter(s => !s.hit && s.x > -20);
    g.fillStyle = '#0002'; g.beginPath(); g.ellipse(px, GY + 4, 30 - Math.min(18, y / 6), 6, 0, 0, 7); g.fill();
    try { petDraw(g, im, px - 40, py - 74, 80, 74); } catch (e) { }
    const total = sc + Math.floor(dist / 80); F.sc.textContent = total; F.tm.textContent = Math.floor(el / 1000) + ' сек';
    if (hit) { snd('boom'); return fin(); } if (el > 70000) return fin(); raf = requestAnimationFrame(loop); };
  const fin = () => { if (over) return; over = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); end(sc + Math.floor(dist / 80)); };
  raf = requestAnimationFrame(loop); return () => { over = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); };
}
/* ---- 5. Тооны бөмбөлөг: зорилтот тоотой тэнцүү илэрхийллийг хагална ---- */
function popGame(host, pet, end) {
  const W = 360, H = 460, F = frame(host, 'Тооны бөмбөлөг'), { c, g } = canvas(F.box, W, H); F.help.textContent = 'Дээр бичсэн тоотой тэнцүү бөмбөлгийг л хагалаарай! Зөв: +3, буруу: −1.';
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), COL = ['#ff6b6b', '#4dabf7', '#51cf66', '#fcc419', '#cc5de8', '#ff922b'];
  const expr = v => { const t = R(0, 3); if (t === 0) { const a = R(0, v); return `${a} + ${v - a}`; } if (t === 1) { const b = R(1, 10); return `${v + b} − ${b}`; }
    if (t === 2) { const f = [2, 3, 4, 5].filter(k => v % k === 0 && v / k <= 10); if (f.length) { const k = f[R(0, f.length - 1)]; return `${k} × ${v / k}`; } } const a = R(1, Math.max(1, v - 1)); return `${a} + ${v - a}`; };
  let goal = R(6, 20), got = 0, sc = 0, bs = [], fx = [], raf, over = false, last = 0, t0 = performance.now(); const DUR = 45000;
  const spawn = () => { const ok = Math.random() < .45, v = ok ? goal : Math.max(1, goal + (Math.random() < .5 ? -1 : 1) * R(1, 4)); bs.push({ x: R(40, W - 40), y: H + 40, v: .9 + Math.random() * .7 + (performance.now() - t0) / 40000, txt: expr(v), ok: v === goal, col: COL[R(0, 5)], w: Math.random() * 6 }); };
  c.addEventListener('pointerdown', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    for (let i = bs.length - 1; i >= 0; i--) { const b = bs[i]; if (Math.hypot(b.x - x, b.y - y) < 38) { bs.splice(i, 1);
      if (b.ok) { sc += 3; got++; snd('pop'); fx.push({ x: b.x, y: b.y, t: '+3', c: '#51cf66', a: 1 }); if (got % 5 === 0) { goal = R(6, 20); bs.forEach(o => { o.ok = false; o.gone = 1; }); snd('level'); fx.push({ x: W / 2, y: H / 2, t: 'Шинэ тоо!', c: '#fff6c8', a: 1.4 }); } }
      else { sc = Math.max(0, sc - 1); snd('bad'); fx.push({ x: b.x, y: b.y, t: '−1', c: '#ff8787', a: 1 }); }
      F.sc.textContent = sc; break; } } });
  const loop = now => { if (!c.isConnected) return fin(); const el = now - t0; if (el > DUR) return fin(); if (now - last > 650) { last = now; spawn(); }
    g.fillStyle = '#1a2350'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = '800 15px Nunito,sans-serif'; g.textAlign = 'center'; g.fillText('Хагалах тоо', W / 2, 26);
    g.font = '800 38px Rubik,sans-serif'; g.fillStyle = '#ffc53d'; g.fillText(goal, W / 2, 66);
    bs.forEach(b => { b.y -= b.v; b.w += .03; const bx = b.x + Math.sin(b.w) * 6; if (b.gone) { b.y -= 6; }
      g.strokeStyle = '#ffffff66'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(bx, b.y + 36); g.quadraticCurveTo(bx - 6, b.y + 52, bx, b.y + 66); g.stroke();
      g.fillStyle = b.col; g.beginPath(); g.ellipse(bx, b.y, 36, 40, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff55'; g.beginPath(); g.ellipse(bx - 13, b.y - 15, 7, 11, -.5, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = '800 17px Nunito,sans-serif'; g.fillText(b.txt, bx, b.y + 6); b.x = b.x; });
    bs = bs.filter(b => b.y > -60);
    fx.forEach(f => { f.a -= .02; f.y -= 1; g.globalAlpha = Math.max(0, Math.min(1, f.a)); g.fillStyle = f.c; g.font = '800 22px Nunito,sans-serif'; g.fillText(f.t, f.x, f.y); g.globalAlpha = 1; }); fx = fx.filter(f => f.a > 0);
    F.tm.textContent = Math.ceil((DUR - el) / 1000) + ' сек'; raf = requestAnimationFrame(loop); };
  const fin = () => { if (over) return; over = true; cancelAnimationFrame(raf); end(sc); };
  raf = requestAnimationFrame(loop); return () => { over = true; cancelAnimationFrame(raf); };
}
/* ---- 6. Шагай харваа: зөв мөчид дарж харвуулаа шагай руу явуулна ---- */
function shagaiGame(host, pet, end) {
  const W = 340, H = 460, F = frame(host, 'Шагай харваа'), { c, g } = canvas(F.box, W, H); F.help.textContent = 'Чиглэл заагч баруун, зүүн тийш хөдөлнө. Шагай руу харсан мөчид дар! 10 харвах эрхтэй.';
  let shots = 10, sc = 0, ang = 0, dir = 1, fly = null, tx = W / 2, msg = '', msgA = 0, raf, over = false, t0 = performance.now(), knocked = 0;
  const shoot = () => { if (fly || shots <= 0) return; shots--; fly = { x: W / 2, y: H - 50, a: ang }; snd('pop'); };
  c.addEventListener('pointerdown', e => { e.preventDefault(); shoot(); }); const key = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); shoot(); } }; addEventListener('keydown', key);
  const shagai = (x, y, s, col) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.beginPath(); g.moveTo(-12, -8); g.quadraticCurveTo(0, -16, 12, -8); g.quadraticCurveTo(16, 0, 12, 8); g.quadraticCurveTo(0, 14, -12, 8); g.quadraticCurveTo(-16, 0, -12, -8); g.fill(); g.fillStyle = '#0002'; g.beginPath(); g.ellipse(0, 0, 5, 4, 0, 0, 7); g.fill(); g.restore(); };
  const loop = now => { if (!c.isConnected) return fin(); const el = now - t0; const spd = .022 + (10 - shots) * .003; ang += dir * spd; if (Math.abs(ang) > .55) dir = -dir;
    if (shots < 6) tx = W / 2 + Math.sin(el / 900) * 60;
    g.fillStyle = '#3b2a1e'; g.fillRect(0, 0, W, H); g.fillStyle = '#c99a5b'; g.beginPath(); g.moveTo(W / 2 - 40, 40); g.lineTo(W / 2 + 40, 40); g.lineTo(W - 20, H); g.lineTo(20, H); g.fill();
    g.strokeStyle = '#a37840'; g.lineWidth = 1; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(W / 2 - 40 + i * 13, 40); g.lineTo(20 + i * (W - 40) / 6, H); g.stroke(); }
    g.fillStyle = '#6b4a2b'; g.fillRect(tx - 42, 64, 84, 10); ['#f3e2c4', '#efd7ae', '#f3e2c4', '#e9cf9f'].forEach((col, i) => shagai(tx - 27 + i * 18, 56, .85, col));
    if (!fly) { g.save(); g.translate(W / 2, H - 50); g.rotate(ang); g.strokeStyle = '#fff6c8'; g.setLineDash([6, 8]); g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -150); g.stroke(); g.setLineDash([]); g.restore(); shagai(W / 2, H - 50, 1.2, '#ffd8a8'); }
    else { fly.x += Math.sin(fly.a) * 9; fly.y -= Math.cos(fly.a) * 9; shagai(fly.x, fly.y, 1 - (H - fly.y) / H * .45, '#ffd8a8');
      if (fly.y < 66) { const d = Math.abs(fly.x - tx); let p = 0; if (d < 9) { p = 10; msg = 'Уухай! Онож!'; snd('mast'); } else if (d < 30) { p = 5; msg = 'Оносон!'; snd('ok'); } else { msg = 'Алдлаа, дахиад!'; snd('bad'); }
        sc += p; if (p) knocked++; F.sc.textContent = sc; msgA = 1.3; fly = null; if (shots <= 0) setTimeout(fin, 900); } }
    if (msgA > 0) { msgA -= .015; g.globalAlpha = Math.min(1, msgA); g.fillStyle = '#fff'; g.font = '800 26px Nunito,sans-serif'; g.textAlign = 'center'; g.fillText(msg, W / 2, H / 2); g.globalAlpha = 1; }
    for (let i = 0; i < 10; i++) { g.fillStyle = i < shots ? '#ffd8a8' : '#ffffff22'; g.beginPath(); g.arc(18 + i * 14, H - 14, 5, 0, 7); g.fill(); }
    F.tm.textContent = `${shots} харваа үлдсэн`; raf = requestAnimationFrame(loop); };
  const fin = () => { if (over) return; over = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); end(sc); };
  raf = requestAnimationFrame(loop); return () => { over = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); };
}
/* ---- 7. Морин хуурын ая: аяыг цээжилж давтах ---- */
function simonGame(host, pet, end) {
  const F = frame(host, 'Морин хуурын ая'); F.help.textContent = 'Морин хуур тоглосон аяыг сонсоод, ижил дарааллаар дараарай. Ая бүр нэг нотоор уртасна.';
  const P = [['🐎', 'Морь', 60, '#e8590c'], ['🌸', 'Цэцэг', 64, '#d6336c'], ['⭐', 'Од', 67, '#f59f00'], ['🏔️', 'Уул', 72, '#1c7ed6']];
  F.box.innerHTML = `<p class="sm smn-m" aria-live="polite">Сонсоорой…</p><div class="smn">${P.map((x, i) => `<button class="smn-p" data-i="${i}" style="--c:${x[3]}" disabled><span class="e">${x[0]}</span><span class="sm">${x[1]}</span></button>`).join('')}</div>`;
  const btn = [...F.box.querySelectorAll('.smn-p')], M = F.box.querySelector('.smn-m'); let seq = [], pos = 0, sc = 0, tm = [], dead = false;
  const lit = (i, d) => { btn[i].classList.add('on'); MP.Snd.note && MP.Snd.note(P[i][2], d / 1000); tm.push(setTimeout(() => btn[i].classList.remove('on'), d - 60)); };
  const play = () => { pos = 0; btn.forEach(b => b.disabled = true); M.textContent = 'Сонсоорой…'; const d = Math.max(320, 600 - seq.length * 20);
    seq.forEach((k, j) => tm.push(setTimeout(() => !dead && lit(k, d), 500 + j * d))); tm.push(setTimeout(() => { if (dead) return; btn.forEach(b => b.disabled = false); M.textContent = 'Одоо чиний ээлж!'; }, 500 + seq.length * d)); };
  const next = () => { seq.push(Math.floor(Math.random() * 4)); F.tm.textContent = `Урт: ${seq.length}`; play(); };
  F.box.addEventListener('click', e => { const b = e.target.closest('.smn-p'); if (!b || b.disabled || dead) return; const i = +b.dataset.i; lit(i, 260);
    if (i !== seq[pos]) { dead = true; btn.forEach(x => x.disabled = true); M.textContent = 'Өө, өөр нот байлаа. Сайн оролдлоо!'; snd('bad'); return tm.push(setTimeout(() => end(sc), 900)); }
    if (++pos === seq.length) { sc = seq.length * 5; F.sc.textContent = sc; M.textContent = 'Зөв! Дараагийн ая…'; btn.forEach(x => x.disabled = true); if (seq.length >= 20) { dead = true; snd('mast'); return tm.push(setTimeout(() => end(sc + 20), 900)); } tm.push(setTimeout(next, 800)); } });
  tm.push(setTimeout(next, 300)); return () => { dead = true; tm.forEach(clearTimeout); };
}
/* ---- 8. Тарвага барих ---- */
const TARV = '<svg viewBox="0 0 60 56" aria-hidden="true"><ellipse cx="30" cy="40" rx="20" ry="18" fill="#b5834e"/><ellipse cx="30" cy="22" rx="15" ry="13" fill="#c99560"/><circle cx="18" cy="12" r="4" fill="#8a5d33"/><circle cx="42" cy="12" r="4" fill="#8a5d33"/><circle cx="24" cy="21" r="2.6" fill="#222"/><circle cx="36" cy="21" r="2.6" fill="#222"/><ellipse cx="30" cy="28" rx="5" ry="3.5" fill="#f1d6b0"/><circle cx="30" cy="26" r="1.8" fill="#5a3a1e"/><ellipse cx="30" cy="44" rx="10" ry="9" fill="#e0b98a"/></svg>';
function whackGame(host, pet, end) {
  const F = frame(host, 'Тарвага барих'); F.help.textContent = 'Нүхнээс гарч ирсэн тарвагыг дар! Зараа 🦔 дарвал оноо хасагдана.';
  F.box.innerHTML = `<div class="wk">${Array.from({ length: 9 }, (_, i) => `<button class="wk-h" data-i="${i}" aria-label="Нүх ${i + 1}"><span class="wk-a"></span></button>`).join('')}</div>`;
  const H = [...F.box.querySelectorAll('.wk-h')]; let sc = 0, t0 = Date.now(), tm, dead = false; const DUR = 35000, up = new Map();
  const tick = () => { if (dead) return; if (!host.isConnected) return stop(); const el = Date.now() - t0; F.tm.textContent = Math.max(0, Math.ceil((DUR - el) / 1000)) + ' сек'; if (el > DUR) { stop(); return end(sc); }
    const free = H.filter(h => !up.has(h)); if (free.length) { const h = free[Math.floor(Math.random() * free.length)], k = Math.random() < .18 ? 'z' : Math.random() < .12 ? 'g' : 't';
      h.querySelector('.wk-a').innerHTML = k === 'z' ? '<span class="e">🦔</span>' : TARV; h.classList.add('up'); h.classList.toggle('gold', k === 'g'); up.set(h, k);
      const life = Math.max(650, 1300 - el / 40); setTimeout(() => { if (up.get(h) === k) { up.delete(h); h.classList.remove('up', 'gold'); } }, life); }
    tm = setTimeout(tick, Math.max(380, 850 - el / 60)); };
  F.box.addEventListener('pointerdown', e => { const h = e.target.closest('.wk-h'); if (!h || !up.has(h) || dead) return; const k = up.get(h); up.delete(h); h.classList.remove('up', 'gold');
    if (k === 'z') { sc = Math.max(0, sc - 3); snd('bad'); } else { sc += k === 'g' ? 5 : 1; snd(k === 'g' ? 'coin' : 'pop'); h.classList.add('hit'); setTimeout(() => h.classList.remove('hit'), 300); } F.sc.textContent = sc; });
  const stop = () => { dead = true; clearTimeout(tm); }; tm = setTimeout(tick, 400); return stop;
}
const RUN = { star: starGame, mem: memGame, race: raceGame, jump: jumpGame, pop: popGame, shagai: shagaiGame, simon: simonGame, whack: whackGame };
G.run = (id, host, pet, end, look) => (RUN[id] || starGame)(host, pet, end, look);
})();
