/* Mathlab — тамагочийн мини тоглоом. Тоглох эрхийг зөвхөн дасгал хийж цуглуулсан оноогоор авна (MP.Pet.GAME оноо).
   1) Од барих  2) Таван хошуу мал — хос олох  3) Наадмын уралдаан (робот бол машинаар). Тоглоом бүр 30–60 секунд. */
(function () {
'use strict';
const MP = globalThis.MP, G = MP.Games = {};
G.LIST = [
  { id: 'star', n: 'Од барих', d: 'Тэнгэрээс унах одыг бариарай. Алтан од 3 оноо!' },
  { id: 'mem', n: 'Таван хошуу мал', d: 'Ижил хоёр хөзрийг олоорой. Малынхаа нэрийг ч давтана.' },
  { id: 'race', n: 'Наадмын уралдаан', d: 'Чулуунаас зайлж, од цуглуулж хурдлаарай!' }
];
const imgOf = svg => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); return i; };
const snd = k => MP.Snd && MP.Snd[k] && MP.Snd[k]();
function frame(host, title) {
  host.innerHTML = `<div class="gm"><div class="gm-top"><b>${title}</b><span class="gm-s">Оноо: <b class="gs">0</b></span><span class="gm-t"></span></div><div class="gm-box"></div><p class="sm mut gm-help"></p></div>`;
  return { box: host.querySelector('.gm-box'), sc: host.querySelector('.gs'), tm: host.querySelector('.gm-t'), help: host.querySelector('.gm-help') };
}
function canvas(box, w, h) { const c = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1); c.width = w * dpr; c.height = h * dpr; c.style.width = '100%'; c.style.maxWidth = w + 'px'; c.style.aspectRatio = w + '/' + h; c.className = 'gm-c'; box.append(c); const g = c.getContext('2d'); g.scale(dpr, dpr); return { c, g }; }
const star = (g, x, y, r, col) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fillStyle = col; g.fill(); };
/* ---- 1. Од барих ---- */
function starGame(host, pet, end) {
  const W = 360, H = 440, F = frame(host, 'Од барих'), { c, g } = canvas(F.box, W, H); F.help.textContent = 'Хуруугаараа эсвэл хулганаараа чирж, ← → товчоор хөдөлгөнө.';
  const im = imgOf(MP.Pet.svg(pet, { mood: 'idle' })); let x = W / 2, sc = 0, t0 = performance.now(), items = [], last = 0, raf, over = false; const DUR = 35000;
  const mv = e => { const r = c.getBoundingClientRect(); const px = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; x = Math.max(30, Math.min(W - 30, px / r.width * W)); };
  c.addEventListener('pointermove', mv); c.addEventListener('touchmove', e => { e.preventDefault(); mv(e); }, { passive: false });
  const key = e => { if (e.key === 'ArrowLeft') x = Math.max(30, x - 26); if (e.key === 'ArrowRight') x = Math.min(W - 30, x + 26); }; addEventListener('keydown', key);
  const loop = now => { if (!c.isConnected) return fin(); const el = now - t0; if (el > DUR) return fin(); if (now - last > 520 - Math.min(300, el / 120)) { last = now; const r = Math.random(); items.push({ x: 20 + Math.random() * (W - 40), y: -20, v: 2 + Math.random() * 2 + el / 15000, k: r < .12 ? 'gold' : r < .3 ? 'rock' : 'star' }); }
    g.fillStyle = '#1a2350'; g.fillRect(0, 0, W, H); for (let i = 0; i < 30; i++) { g.fillStyle = '#ffffff55'; g.fillRect((i * 97) % W, (i * 61 + el / 30) % H, 2, 2); }
    g.fillStyle = '#2b6b4a'; g.fillRect(0, H - 30, W, 30);
    items.forEach(o => { o.y += o.v; if (o.k === 'rock') { g.fillStyle = '#8a8f9c'; g.beginPath(); g.arc(o.x, o.y, 13, 0, 7); g.fill(); g.fillStyle = '#5d6470'; g.beginPath(); g.arc(o.x - 4, o.y - 3, 4, 0, 7); g.fill(); } else star(g, o.x, o.y, o.k === 'gold' ? 16 : 11, o.k === 'gold' ? '#ffc53d' : '#fff6c8');
      if (o.y > H - 90 && o.y < H - 30 && Math.abs(o.x - x) < 40) { o.hit = 1; if (o.k === 'rock') { sc = Math.max(0, sc - 2); snd('boom'); } else { sc += o.k === 'gold' ? 3 : 1; snd('pop'); } F.sc.textContent = sc; } });
    items = items.filter(o => !o.hit && o.y < H + 20); try { g.drawImage(im, x - 45, H - 110, 90, 82); } catch (e) { }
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
function raceGame(host, pet, end) {
  const W = 330, H = 460, F = frame(host, pet.kind === 'robot' ? 'Машин уралдаан' : 'Наадмын уралдаан'), { c, g } = canvas(F.box, W, H); F.help.textContent = 'Зүүн, баруун талыг дарж эсвэл ← → товчоор эгнээ солино.';
  const look = Object.assign({}, pet, { car: pet.kind === 'robot' ? true : pet.car }); const im = imgOf(MP.Pet.svg(look, { mood: 'idle' }));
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
    try { g.drawImage(im, px - 48, H - 130, 96, 88); } catch (e) { }
    const total = sc + Math.floor(dist / 60); F.sc.textContent = total; F.tm.textContent = Math.floor(el / 1000) + ' сек'; if (el > 60000) return fin(); raf = requestAnimationFrame(loop); };
  const fin = () => { if (over) return; over = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); end(sc + Math.floor(dist / 60)); };
  raf = requestAnimationFrame(loop); return () => { over = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); };
}
G.run = (id, host, pet, end) => (id === 'mem' ? memGame : id === 'race' ? raceGame : starGame)(host, pet, end);
})();
