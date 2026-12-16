/* Mathlab — баруун доод булангийн «AI багш».
   Claude-тай холбогдох боломжтой бол (artifact-ын `sample`) Сократын аргаар ярилцана; боломжгүй бол
   бодлогын бэлэн бодолт, зөвлөгөөнд тулгуурлан алхам алхмаар тусална. Claude руу зөвхөн бодлого, хариу,
   оролдлогын тоог илгээнэ — хүүхдийн нэр, хувийн мэдээлэл илгээхгүй. */
(function () {
'use strict';
const MP = globalThis.MP; const Tu = MP.Tutor = {};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* HTML бодлогыг энгийн текст болгох: бутархай → a/b, язгуур → √(x), зэрэг → ^ */
Tu.plain = function (html) {
  if (!html) return ''; const t = document.createElement('template'); t.innerHTML = html; const r = t.content;
  r.querySelectorAll('.fr').forEach(e => { const [a, b] = e.children; e.replaceWith(`(${a ? a.textContent : ''}/${b ? b.textContent : ''})`); });
  r.querySelectorAll('.rt').forEach(e => e.replaceWith(`√(${(e.lastElementChild || e).textContent.replace(/^√/, '')})`));
  r.querySelectorAll('sup').forEach(e => e.replaceWith('^' + e.textContent)); r.querySelectorAll('sub').forEach(e => e.replaceWith('_' + e.textContent));
  r.querySelectorAll('.box').forEach(e => e.replaceWith('□')); r.querySelectorAll('.mat').forEach(e => e.replaceWith('[' + [...e.children].map(x => x.textContent.trim().replace(/\s+/g, ' ')).join('; ') + ']'));
  r.querySelectorAll('th,td').forEach(e => e.append(' ')); r.querySelectorAll('tr').forEach(e => e.append('; ')); r.querySelectorAll('svg').forEach(e => e.replaceWith(''));
  return r.textContent.replace(/\s+/g, ' ').trim();
};
Tu.figText = function (fig) { if (!fig) return ''; const t = document.createElement('template'); t.innerHTML = fig;
  const tb = [...t.content.querySelectorAll('table')].map(x => [...x.rows].map(r => [...r.cells].map(c => c.textContent.trim()).join(' | ')).join('\n'));
  if (tb.length) return 'Бодлогын хүснэгт (мөр бүр нэг мөр):\n' + tb.join('\n\n');
  const L = [...t.content.querySelectorAll('text')].map(x => x.textContent.trim()).filter(Boolean); return L.length ? 'Зураг дээрх бичээс: ' + L.slice(0, 30).join(', ') : 'Зурагтай бодлого.'; };

/* Бодлогын зургийг (SVG) AI багшид харуулах PNG болгох: хуудасны CSS-ийн өнгө, шугам, үсгийг элемент бүрт
   шууд бичиж (зураг дотор гадны CSS ажиллахгүй), канвас дээр буулгана. Алдаа гарвал null — бичээсээр л тусална. */
const PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'visibility', 'display'];
Tu.figBlob = async function (svgHtml) {
  if (!svgHtml) return null; const host = document.createElement('div'); host.className = 'fig'; host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:560px;pointer-events:none;color-scheme:light;background:var(--paper)'; host.innerHTML = svgHtml; document.body.append(host);
  try {
    const svg = host.querySelector('svg'); if (!svg) return null; const bg = getComputedStyle(host).backgroundColor || '#fff';
    const vb = svg.viewBox && svg.viewBox.baseVal, r = svg.getBoundingClientRect(); const w = (vb && vb.width) || r.width || 400, h = (vb && vb.height) || r.height || 300;
    const k = Math.min(3, 1000 / Math.max(w, h)), pad = 16;
    const clone = svg.cloneNode(true), src = [svg, ...svg.querySelectorAll('*')], dst = [clone, ...clone.querySelectorAll('*')];
    src.forEach((e, i) => { const cs = getComputedStyle(e); dst[i].setAttribute('style', PROPS.map(p => `${p}:${cs.getPropertyValue(p)}`).join(';')); });
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', Math.round(w * k)); clone.setAttribute('height', Math.round(h * k));
    if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
    try { const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      const cv = document.createElement('canvas'); cv.width = Math.round(w * k) + pad * 2; cv.height = Math.round(h * k) + pad * 2; const g = cv.getContext('2d');
      g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, pad, pad, Math.round(w * k), Math.round(h * k));
      return await new Promise(res => cv.toBlob(res, 'image/png'));
    } finally { URL.revokeObjectURL(url); }
  } catch (e) { return null; } finally { host.remove(); }
};

let imgOK = false, figC = { key: null, blob: null };
let ctxFn = () => null, sample = null, tts = null, open = false, hist = [], stepI = 0, busy = false, ctxKey = '', ac = null;
const box = document.createElement('div'); box.className = 'tu'; box.innerHTML = `
  <button class="tu-fab" type="button" aria-expanded="false" aria-controls="tu-p"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="var(--yel)"/><circle cx="20" cy="17" r="8" fill="#fff" stroke="#1b2a6b" stroke-width="2"/><circle cx="17" cy="16" r="1.6" fill="#1b2a6b"/><circle cx="23" cy="16" r="1.6" fill="#1b2a6b"/><path d="M16.5 20 q3.5 3 7 0" stroke="#1b2a6b" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M9 33 q11 -10 22 0" fill="#1b2a6b"/><rect x="13" y="7" width="14" height="4" rx="1" fill="#1b2a6b"/></svg><span>Багш</span></button>
  <section class="tu-p" id="tu-p" role="dialog" aria-label="AI багш" hidden>
    <header><div><b>AI багш</b><span class="tu-mode"></span></div><button class="tu-x" type="button" aria-label="Хаах">×</button></header>
    <div class="tu-ctx"></div><div class="tu-log" aria-live="polite"></div>
    <div class="tu-q"></div>
    <form class="tu-f"><textarea id="tu-in" rows="2" maxlength="400" placeholder="Асуултаа бич… (жишээ нь: Яагаад хуваарийг үржүүлдэг вэ?)"></textarea><button class="btn" type="submit">Илгээх</button></form>
    <p class="tu-note">Багшид зөвхөн бодлого, түүний зураг, хариу илгээгдэнэ. Нэр, хувийн мэдээлэл илгээхгүй.</p>
  </section>`;
const $ = s => box.querySelector(s);
function ctx() { try { return ctxFn(); } catch (e) { return null; } }
function mode() { $('.tu-mode').textContent = sample ? (imgOK ? ' · Claude · зураг харна' : ' · Claude') : ' · бэлэн тайлбар'; }
async function figFor(c) { if (!c || !c.figSvg || !imgOK) return null; if (figC.key !== c.key) figC = { key: c.key, blob: await Tu.figBlob(c.figSvg) }; return figC.blob; }
function add(role, text, cls) { const d = document.createElement('div'); d.className = 'tu-m ' + role + (cls ? ' ' + cls : ''); const p = document.createElement('div'); p.className = 'tx'; p.textContent = text; d.append(p);
  if (role === 'ai' && tts) { const b = document.createElement('button'); b.type = 'button'; b.className = 'tu-say'; b.textContent = 'Сонсох'; b.onclick = () => tts.speak(p.textContent.slice(0, 1900)).catch(() => { }); d.append(b); }
  $('.tu-log').append(d); $('.tu-log').scrollTop = 1e6; return p; }
function quick() {
  const c = ctx(); const Q = c ? [['start', 'Хаанаас эхлэх вэ?'], ['step', 'Дараагийн алхам'], ['why', 'Яагаад ингэдэг вэ?'], ['simple', 'Зургаар тайлбарла'], ['ex', 'Өөр жишээ']] : [['what', 'Юу хийж чадах вэ?']];
  $('.tu-q').innerHTML = Q.map(([k, t]) => `<button type="button" class="chip" data-k="${k}">${t}</button>`).join('');
}
function refreshCtx() {
  const c = ctx(); const key = c ? c.key : ''; if (key !== ctxKey) { ctxKey = key; hist = []; stepI = 0; $('.tu-log').innerHTML = ''; greet(c); }
  $('.tu-ctx').textContent = c ? `${c.gr}-р анги · ${c.title}${c.figSvg && sample && imgOK ? ' · зургийг харж байна' : ''}` : 'Одоо бодлого нээгдээгүй байна'; quick();
}
function greet(c) { add('ai', c ? `Сайн уу! «${c.title}» сэдвийн энэ бодлого дээр хамтдаа бодъё. Хариуг шууд хэлэхгүй ч алхам бүрт чинь тусална. Доорх товчноос сонгох эсвэл асуултаа бичээрэй.` : 'Сайн уу! Дасгал эсвэл оношилгоо дээр бодлого нээгдсэн үед би тухайн бодлогыг хамтдаа бодоход тусална.'); }

/* ---------- сүлжээгүй (бэлэн) багш ---------- */
const PIC = { N: 'Тоог зураасан шулуун (тооны шулуун) эсвэл бүлэг дугуйгаар зурж үз. Жишээ нь 3 × 4 бол 4 дугуйтай 3 мөр.', A: 'Үл мэдэгдэгчийг хайрцаг (□) гэж төсөөл. Тэнцүүгийн хоёр тал жингийн хоёр таваг шиг: нэг талд нь юу хийнэ, нөгөө талд нь яг тэгнэ.', G: 'Дүрсийг өөрөө цаасан дээр зурж, мэдэгдэх урт, өнцгийг бичиж тэмдэглээд, олох ёстой хэсгээ өнгөөр будаарай.', S: 'Өгөгдлийг жижиг хүснэгт эсвэл баганан диаграмм болгон зураарай. Магадлалд боломжит бүх үр дүнгээ жагсаа.' };
function local(k, c, text) {
  if (!c) return 'Би бодлого дээр тусалдаг. «Дасгал» хэсэгт орж бодлого нээгээд намайг дахин дуудаарай.';
  const sol = c.sol || [], canAll = c.done || c.tries >= 2;
  if (k === 'start') return `1) Ойлгох: Бодлогыг дахин удаан уншаад «юу өгөгдсөн бэ, юуг олох вэ?» гэдгийг өөрийнхөөрөө хэлээд үз.\n2) Төлөвлөх: ${c.tip}\n3) Дараа нь эхний алхмаа бичээд шалгаарай. Гацвал «Дараагийн алхам» дар.`;
  if (k === 'step') { const lim = canAll ? sol.length : Math.max(0, sol.length - 1); if (!sol.length) return 'Энэ бодлогод бэлэн алхам алга. Бодлогын нөхцөлөөс эхлээд нэг жижиг алхам хийгээд үз.'; if (stepI >= lim) return canAll ? 'Бүх алхмыг харлаа. Одоо хариугаа өөрөө шалгаарай: хариугаа нөхцөлд нь буцааж тавихад таарч байна уу?' : 'Сүүлийн алхмыг чи өөрөө хийгээд үз! Хариугаа бичээд «Шалгах» дар. Дахин гацвал би бүтэн бодолтыг харуулна.'; const s = sol[stepI++]; return `Алхам ${stepI}: ${s}\n${stepI < lim ? 'Дараагийн алхмыг эхлээд өөрөө оролдоорой.' : ''}`; }
  if (k === 'why') return `${c.tip}${c.mis ? '\nАнхаарах түгээмэл алдаа: ' + c.mis : ''}\nДүрэм цээжлэхээс илүү «яагаад?» гэж асуух нь ойлголтыг бат болгодог.`;
  if (k === 'simple') return PIC[c.strand] || PIC.N;
  if (k === 'ex') return c.ex ? `Ижил төрлийн жишээ:\n${c.ex.q}\nБодолт:\n${c.ex.sol.map((s, i) => (i + 1) + '. ' + s).join('\n')}\nХариу: ${c.ex.ans}\nОдоо өөрийн бодлогоо ингэж бодоод үз.` : 'Одоохондоо жишээ алга.';
  if (k === 'what') return 'Бодлогыг хаанаас эхлэх, дараагийн алхам, яагаад ингэдэг, зургаар хэрхэн төсөөлөх, ижил төрлийн жишээ — эдгээрийг тайлбарлана.';
  return `AI холболтгүй үед би бэлэн тайлбараар л тусалж чадна. Доорх товчноос сонгоорой.${text ? '' : ''}`;
}
/* ---------- Claude ---------- */
const ASK = { start: 'Энэ бодлогыг хаанаас эхлэхээ мэдэхгүй байна.', step: 'Дараагийн нэг алхмыг л тайлбарлаад өгөөч.', why: 'Яагаад ингэж боддог вэ? Санааг нь тайлбарлаач.', simple: 'Зураг, бодит зүйлээр төсөөлөхөд тусалж тайлбарлаач.', ex: 'Ижил төрлийн өөр нэг жишээг алхамтай нь үзүүлээч.', what: 'Чи надад юугаар тусалж чадах вэ?' };
function sys(c, withImg) {
  const lines = [`Чи бол ${c ? c.gr + '-р ангийн' : 'ЕБС-ийн'} сурагчид математик заадаг, тэвчээртэй, дулаахан, туршлагатай багш.`,
    'Монгол хэлээр, кирилл үсгээр, богино (90 үгээс ихгүй), энгийн өгүүлбэрээр ярь. Нэг удаад нэг л санаа, нэг л алхам.',
    'Сократын аргаар: хүүхдэд хөтлөх асуулт тавьж өөрөө бодоход нь тусал. Пойяагийн 4 алхам: ойлгох → төлөвлөх → бодох → шалгах.',
    'Боломжтой бол бодит зүйл → зураг → тоо, тэмдэг гэсэн дарааллаар (CPA) тайлбарла. Монгол хүүхдэд ойр жишээ (мал, дэлгүүр, гэр, хөдөө, спорт) ашигла.',
    'Эцсийн хариуг шууд бүү хэл. Хүүхэд 2-оос дээш удаа оролдсон эсвэл бодлого дууссан бол л бүтэн бодолтыг алхам алхмаар тайлбарла.',
    'Алдааг шүүмжлэхгүй, «буруу» гэж бүү загна. Хичээл зүтгэл, стратегийг магт («Алхмаа шалгасан чинь сайн»). «Ухаантай» гэж чадварыг бүү магт.',
    'Доорх зөв хариу ба бодолт бол үнэн: түүнтэй зөрчилдөж болохгүй. Тооцоогоо шалга.',
    'Математикийн тэмдэглэгээг энгийн текстээр бич: 3/4, x^2, √(16), ×, :. Markdown, од (*), # бүү хэрэглэ.',
    'Хүүхдийн нэр, хаяг зэрэг хувийн мэдээлэл бүү асуу. Математикаас өөр сэдэв асуувал эелдгээр хичээл рүү буцаа.'];
  if (c) lines.push('', `Сэдэв: ${c.title} (${c.gr}-р анги, ${c.level} түвшин).`, `Бодлого: ${c.q}`, withImg ? 'Бодлогын зургийг энэ мессежид PNG зураг болгон хавсаргав. Зураг дээрх урт, өнцөг, цэг, тэмдэглэгээ, хэлбэрийг анхааралтай ажиглаж тайлбартаа ашигла (жишээ нь «зураг дээрх AB тал»). Зурагт байхгүй зүйлийг бүү зохио; тодорхой харагдахгүй бол хүүхдээс асуу. ' + (c.fig || '') : c.fig ? c.fig : '', `Зөв хариу: ${c.ans}`, `Бодолтын алхам: ${(c.sol || []).map((s, i) => (i + 1) + ') ' + s).join(' ')}`, `Багшийн зөвлөгөө: ${c.tip}`, c.mis ? `Түгээмэл буруу ойлголт: ${c.mis}` : '', `Хүүхэд ${c.tries} удаа оролдсон${c.last ? ', сүүлийн хариу: ' + c.last : ''}. Бодлого ${c.done ? 'дууссан' : 'дуусаагүй'}.`);
  return lines.filter(x => x !== '').join('\n');
}
async function ask(k, text) {
  if (busy) return; const c = ctx(); const q = text || ASK[k] || ''; add('me', q);
  if (!sample) { add('ai', local(k, c, text)); return; }
  busy = true; const out = add('ai', '…', 'wait'); hist.push({ role: 'user', content: q });
  const blob = await figFor(c);
  const call = img => { const msgs = hist.slice(-10).map((m, i, a) => i === a.length - 1 && m.role === 'user' ? { role: 'user', content: sys(c, !!img) + '\n\nХүүхдийн асуулт: ' + m.content } : m);
    ac = new AbortController(); const o = { cache: false, signal: ac.signal, onText: ({ text }) => { out.textContent = text.replace(/[*#]+/g, ''); out.parentNode.classList.remove('wait'); $('.tu-log').scrollTop = 1e6; } };
    if (img) o.images = [img]; return sample(msgs, o); };
  try { let r;
    try { r = await call(blob); }
    catch (e) { if (!blob || !e || (e.code !== 'images_unavailable' && e.code !== 'image_rejected')) throw e; imgOK = false; mode(); refreshCtx(); r = await call(null); }
    const t = (r && r.text || '').replace(/[*#]+/g, '').trim(); out.textContent = t || local(k, c, text); out.parentNode.classList.remove('wait'); hist.push({ role: 'assistant', content: out.textContent });
  } catch (e) { hist.pop(); out.parentNode.classList.remove('wait'); if (e && e.code === 'not_granted') { sample = null; mode(); } out.textContent = (e && e.code === 'rate_limited' ? 'Түр завсарлаад дахин асуугаарай. Одоохондоо бэлэн тайлбар:\n' : '') + local(k, c, text); }
  busy = false;
}
Tu.init = function (fn) {
  ctxFn = fn || ctxFn; document.body.append(box);
  $('.tu-fab').onclick = () => Tu.toggle(); $('.tu-x').onclick = () => Tu.toggle(false);
  $('.tu-q').onclick = e => { const b = e.target.closest('[data-k]'); if (b) ask(b.dataset.k); };
  $('.tu-f').onsubmit = e => { e.preventDefault(); const v = $('#tu-in').value.trim(); if (!v) return; $('#tu-in').value = ''; ask('free', v); };
  $('#tu-in').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('.tu-f').requestSubmit(); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && open) Tu.toggle(false); });
  mode(); const cl = window.claude;
  if (cl && cl.use) { cl.use('sample').then(s => { sample = s || null; mode(); if (sample && sample.limits) sample.limits().then(l => { imgOK = !!(l && l.images); mode(); }).catch(() => { }); }).catch(() => { }); cl.use('tts').then(t => { tts = t || null; }).catch(() => { }); }
};
Tu.toggle = function (v) { open = v == null ? !open : v; $('.tu-p').hidden = !open; $('.tu-fab').setAttribute('aria-expanded', open); box.classList.toggle('on', open); document.body.classList.toggle('tu-open', open); /* the exercise action bar hides while the panel is open */ if (open) { refreshCtx(); setTimeout(() => $('#tu-in').focus({ preventScroll: true }), 50); } else if (ac) ac.abort(); };
Tu.show = function (v) { box.hidden = !v; if (!v && open) Tu.toggle(false); };
Tu.changed = function () { if (open) refreshCtx(); };
Tu.speak = function (text) { if (tts) return tts.speak(String(text).slice(0, 1900)).catch(() => { }); };
Tu.canSpeak = () => !!tts;
Tu.ask = text => { Tu.toggle(true); ask(null, text); };
Tu.plainSol = p => (p.sol || []).map(s => Tu.plain(s));
})();
