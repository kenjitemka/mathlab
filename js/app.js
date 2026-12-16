/* Mathlab — дэлгэцүүд, нэвтрэх (сурагч / эцэг эх / багш / админ), сэдэл */
{
const MP = globalThis.MP, E = MP.E, Pet = MP.Pet, Stars = MP.Stars, Tu = MP.Tutor, $ = s => document.querySelector(s), app = $('#app');
app.setAttribute('tabindex', '-1'); // route changes move focus here (see the hashchange listener)
let st = E.load(); const mem = { sess: { n: 0 }, meal: {}, gv: null }; // gv: last Google result api/auth.js verified, memory only ({ sub, admin })
st.sess = E.sessRead(); // the signed-in role lives in sessionStorage (E.SKEY), never in the saved blob
// Parent PINs that existed when the app started: one of them (or a teacher PIN) may bootstrap the first admin on a device
// that has students but no admin. A parent PIN created during this visit does not count.
const ppin0 = new Set(Object.values(st.profs).map(p => p.ppin).filter(x => typeof x === 'string' && x));
const pr = () => st.profs[st.cur] || null;
// Google mode: /api/config returned a client id, so admin is only an ADMIN_EMAILS account that api/auth.js verified.
const gOn = () => !!(MP.GA && MP.GA.on === true);
// The role a session really grants (E.sessRole): a known role, sealed for a stored record that still exists (admin PIN,
// teacher, parent PIN, profile); a Google admin/teacher also needs this page's in-memory verification. Anything else
// (a hand-edited role, "__proto__", a deleted teacher, a changed PIN) is a guest. Convenience lock only: see engine.js.
const role = () => E.sessRole(st, st.sess, { g: gOn(), gv: mem.gv });
function setSess(s) { if (s) s.k = E.sessSeal(st, s, { g: gOn(), gv: mem.gv }); st.sess = s || null; E.sessWrite(st.sess); }
// st.cur is shared by every tab through localStorage; a valid (sealed) student/parent session in this tab keeps its own child.
{ const r = role(); if ((r === 'student' || r === 'parent') && Object.hasOwn(st.profs, st.sess.id)) st.cur = st.sess.id; }
// Every change calls save(); a failed save keeps the state in memory, shows a persistent banner and is retried on the next change.
const save = () => { if (E.recovery) return false; const ok = E.save(st); saveBar(); return ok; };
/* HTML sinks: every stored or imported value printed into innerHTML goes through esc() (text) or num() (numbers).
   test/sinks.lint.test.js enforces this; T(id), fmtN, Pet.svg and the MP.* tables are the allow-listed safe builders. */
const str = s => { try { return s == null ? '' : String(s); } catch (e) { return ''; } }; // String() can throw on {toString:null}
const esc = s => str(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (x, d = 0) => (typeof x === 'number' && isFinite(x) ? x : d); // a finite number or the default, never markup
const SN = MP.DSTR, SHORT = { N: 'Тоо', A: 'Алгебр', G: 'Геометр', S: 'Статистик' };
// Skill title for a stored id (aliases followed); an id that no longer exists gets a fixed label, never the raw id (Step 5, H4).
const GONE = 'Энэ сэдэв шинэчлэгдсэн';
const T = id => { const k = MP.sk(id); return k ? k.t : GONE; };
const pickB = (id, lv, i) => { const b = E.bank(id, lv); return b[i % b.length]; };
const MON = ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар'];
const day = t => { const d = new Date(t); return `${d.getMonth() + 1}-р сарын ${d.getDate()}`; };
const young = p => !!p && p.gr <= 6;
const fmtN = n => Number(n).toLocaleString('ru-RU');
let act = {};
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) { e.preventDefault(); act[b.dataset.a](b, e); } });
app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input.in') && act.submit) { e.preventDefault(); act.submit(); } });
// Exercise screen: a changed answer turns «Дахин оролдох» into «Дахин шалгах» (mem.onEdit is set by practice()).
app.addEventListener('input', () => { if (mem.onEdit) mem.onEdit(); });
// The lesson's number-line slider: the label follows while dragging, the lesson redraws when the value is set.
app.addEventListener('input', e => { if (e.target && e.target.id === 'lrg' && act.lrg) act.lrg(e.target, false); });
app.addEventListener('change', e => { if (e.target && e.target.id === 'lrg' && act.lrg) act.lrg(e.target, true); });
app.addEventListener('click', e => { if (mem.onEdit && e.target.closest('.opt, .apk')) mem.onEdit(); });
// The OS keyboard is up (pad off, a typing input focused): the action bar leaves the bottom edge and sits in the flow
// (body.kb-up, CSS), so it never covers the input. A class toggled on focus, not :has(), for older phones.
const kbIn = t => !!t && !!t.matches && t.matches('input.in, textarea') && t.getAttribute('inputmode') !== 'none' && matchMedia('(pointer: coarse)').matches; // touch only: a desktop has no on-screen keyboard
document.addEventListener('focusin', e => { if (document.body.getAttribute('data-prac') != null) document.body.classList.toggle('kb-up', kbIn(e.target)); });
// Removal waits: a tap on the bar blurs the input on pointerdown, and dropping kb-up then would move the bar from the flow to
// the bottom edge under the finger, losing the tap. So a bar press holds kb-up until its click has run; any other blur
// drops it a frame later unless focus went on to another typing input.
let kbHold = false; const kbDrop = () => { if (!kbHold && !kbIn(document.activeElement)) document.body.classList.remove('kb-up'); };
document.addEventListener('pointerdown', e => { kbHold = !!(e.target && e.target.closest && e.target.closest('.abar')); }, true);
document.addEventListener('pointercancel', () => { if (kbHold) { kbHold = false; requestAnimationFrame(kbDrop); } }, true);
document.addEventListener('focusout', () => requestAnimationFrame(kbDrop));
document.addEventListener('click', () => { if (kbHold) { kbHold = false; setTimeout(kbDrop, 0); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b && GACT[b.dataset.g]) { e.preventDefault(); GACT[b.dataset.g](b); } });
function toast(m) { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 3200); }
function dialog(html, acts, cls) { const d = document.createElement('div'), from = document.activeElement; d.className = 'dlg';
  d.innerHTML = `<div class="card pop ${cls || ''}" role="dialog" aria-modal="true">${/room-dlg/.test(cls || '') ? '' : '<button class="ibtn dlg-x" data-d="__x" aria-label="Хаах">' + ico('close') + '</button>'}${html}</div>`; document.body.appendChild(d);
  // Name the dialog after its first heading; close restores focus to what opened it (set before the first render).
  const card = d.querySelector('[role=dialog]'), hd = d.querySelector('h1,h2,h3'); if (card && card.setAttribute) { if (hd) { hd.id = 'dlg-t'; card.setAttribute('aria-labelledby', 'dlg-t'); } else card.setAttribute('aria-label', 'Цонх'); }
  const rm = d.remove.bind(d); d.remove = () => { rm(); if (from && from.isConnected && from.focus) from.focus({ preventScroll: true }); };
  d.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (e.target === d) d.remove(); if (!b) return; const f = acts[b.dataset.d]; if (f && f(b, d) === false) return; d.remove(); });
  d.addEventListener('keydown', e => { if (e.key === 'Escape') return d.remove(); if (e.key !== 'Tab') return;
    const fs = [...d.querySelectorAll('button:not(:disabled),input:not(:disabled),select,textarea,a[href],[tabindex]:not([tabindex="-1"])')]; if (!fs.length) return;
    const a = fs.indexOf(document.activeElement); if (e.shiftKey && a <= 0) { e.preventDefault(); fs[fs.length - 1].focus(); } else if (!e.shiftKey && (a === fs.length - 1 || a < 0)) { e.preventDefault(); fs[0].focus(); } });
  const f = d.querySelector('input,button:not(.dlg-x)') || d.querySelector('button'); if (f) f.focus(); return d; }

/* ---------- жижиг дүрс тэмдэг ---------- */
const IC = { rot: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 3.5v5h-5"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', right: '<path d="M9 5l7 7-7 7"/>', home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>', learn: '<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>', path: '<path d="M7 21V3M17 21V3M7 7h10M7 12h10M7 17h10"/>',
  buddy: '<circle cx="6.5" cy="10" r="2"/><circle cx="10" cy="6" r="2"/><circle cx="14" cy="6" r="2"/><circle cx="17.5" cy="10" r="2"/><path d="M12 12c-3.5 0-6 3.5-6 5.5 0 2 2 2.5 3 2.5h6c1 0 3-.5 3-2.5 0-2-2.5-5.5-6-5.5z"/>',
  star: '<path d="M12 3l2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.6l-5.3 2.8 1.1-6L3.4 9.3l6-.8z"/>', month: '<path d="M5 21V4M5 4h12l-2.5 4L17 12H5"/>',
  parent: '<circle cx="8.5" cy="7.5" r="3"/><circle cx="17" cy="9.5" r="2.3"/><path d="M3 20c0-3.5 2.5-6 5.5-6s5.5 2.5 5.5 6M14.5 20c0-2.6 1.2-4.6 2.6-4.6S21 17.4 21 20"/>',
  teacher: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4M7 9h6M7 12h4"/>', admin: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  student: '<circle cx="12" cy="7.5" r="4"/><path d="M4 21c0-4.5 3.6-7 8-7s8 2.5 8 7"/>', map: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14"/>',
  bank: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>', speak: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 9c1.3 1.6 1.3 4.4 0 6M19 6.5c2.6 3 2.6 8 0 11"/>',
  out: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', mute: '<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>' };
Object.assign(IC, { // pet room, shop and effects (Step 11): drawn, not emoji
  scarf: '<path d="M5 8h14v4H5zM8 12v8h4v-8"/>', flower: '<circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="12" r="2.5"/>',
  glasses: '<circle cx="7" cy="14" r="3.5"/><circle cx="17" cy="14" r="3.5"/><path d="M10.5 14h3M3.5 14 5 8M20.5 14 19 8"/>', bell: '<path d="M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>',
  hat: '<path d="M3 17h18M6 17c0-6 2-9 6-9s6 3 6 9M12 4v4"/>', cape: '<path d="M7 4h10l3 16H4zM10 4v4h4V4"/>', medal: '<circle cx="12" cy="15" r="5"/><path d="M8 3l4 7 4-7M12 12v6"/>',
  deel: '<path d="M8 4l4 3 4-3 4 4-3 3v9H7v-9L4 8z"/>', crown: '<path d="M4 18h16l1-10-5 4-4-7-4 7-5-4z"/>', head2: '<circle cx="12" cy="9" r="5"/><path d="M12 14v6M8 20h8"/>',
  arm2: '<rect x="4" y="10" width="12" height="6" rx="3"/><path d="M16 13h4M7 10V6"/>', body2: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>', shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 8v8M8 12h8"/>',
  sword: '<path d="M5 19 17 7M14 4h6v6M6 14l4 4M4 20l3-3"/>', head3: '<path d="M4 15a8 8 0 0 1 16 0zM3 18h18M12 7v3"/>', jet: '<path d="M12 3c3 3 4 7 3 12H9c-1-5 0-9 3-12zM9 15l-3 4h12l-3-4"/>',
  arm3: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>', body3: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8"/>',
  car: '<path d="M4 16v-4l2-5h12l2 5v4zM4 16h16"/><circle cx="8" cy="18" r="1.6"/><circle cx="16" cy="18" r="1.6"/>', mane: '<path d="M5 18c0-8 4-13 12-13-2 3-1 5 1 6-4 0-5 3-5 7M5 18h8"/>',
  saddle: '<path d="M4 12c3-3 13-3 16 0v3H4zM8 15v4M16 15v4"/>', wing2: '<path d="M4 16c0-6 5-11 16-11-1 7-5 11-12 11zM8 13l4-3"/>', fly: '<path d="M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10 1 3.5 3.5 0 0 1 0 7z"/>',
  gobi: '<path d="M3 18c3-6 6-6 9 0 2-3 5-4 9 0"/><circle cx="17" cy="6" r="2"/>', nuur: '<path d="M3 14c3-2 6 2 9 0s6-2 9 0M3 19c3-2 6 2 9 0s6-2 9 0"/><circle cx="17" cy="6" r="2"/>',
  naadam: '<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>', space: '<circle cx="12" cy="12" r="5"/><path d="M3 15c4 2 14-3 18-6"/>', tal: '<path d="M3 20h18M5 20v-6l7-6 7 6v6M10 20v-4h4v4"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M12 9v11M4 13h16M12 9C9 5 6 8 8 9zM12 9c3-4 6-1 4 0z"/>',
  apple: '<path d="M12 8c-3-2-7 0-7 5 0 4 3 8 5 8 1 0 1-1 2-1s1 1 2 1c2 0 5-4 5-8 0-5-4-7-7-5zM12 8c0-2 1-4 3-5"/>', ball: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/>',
  drop: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>', moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  bot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01"/>', sprout: '<path d="M12 21v-9M12 12c-4 0-6-3-6-6 4 0 6 2 6 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>', shop: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  shirt: '<path d="M8 4 3 8l3 3 2-1v10h8V10l2 1 3-3-5-4c-1 2-5 2-6 0z"/>', pad: '<rect x="3" y="8" width="18" height="10" rx="4"/><path d="M8 11v4M6 13h4M16 12h.01M18 14h.01"/>' });
const ico = (k, c) => `<svg class="ic ${c || ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;

/* ---------- өгөгдөл ---------- */
const INT = { sport: ['Спорт', { N: 'оноо, хугацааг харьцуулж тоймлох', A: 'тоглогчийн статистикийг томьёогоор тооцох', G: 'талбайн хэмжээ, бөмбөгийн нисэх зам', S: 'дундаж оноо, хожих магадлал' }], animals: ['Амьтан', { N: 'малын тооллого, сүргийн тоо', A: 'өсөлтийг таамаглах', G: 'хашааны периметр, талбай', S: 'амьтны жингийн дундаж' }], money: ['Мөнгө, дэлгүүр', { N: 'хямдрал, хүү, хариулт мөнгө', A: 'төсвөө тэгшитгэлээр төлөвлөх', G: 'савлагааны хэмжээ, эзлэхүүн', S: 'үнийн өөрчлөлтийн график' }], art: ['Зураг, урлаг', { N: 'харьцаа, будаг холих', A: 'хээ угалзны давталт, зүй тогтол', G: 'тэгш хэм, хувиргалт', S: 'санал асуулгын диаграмм' }], tech: ['Технологи', { N: 'МБ, ГБ — их тоо', A: 'кодын хувьсагч, функц', G: 'дэлгэцийн координат, хөдөлгөөн', S: 'тоглоомын санамсаргүй үзэгдэл' }], nature: ['Байгаль, аялал', { N: 'температур, сөрөг тоо', A: 'хурд, зам, хугацаа', G: 'газрын зураг, масштаб, азимут', S: 'цаг агаарын өгөгдөл' }] };
const CAREER = { sport: 'Спортын шинжээч, дасгалжуулагч тоглолтын өгөгдлийг статистикаар задалдаг.', animals: 'Мал эмч, биологич тун, өсөлт, популяцийг тооцдог.', money: 'Нягтлан, банкир, бизнес эрхлэгч хүү, процент, төсвөөр ажилладаг.', art: 'Дизайнер, архитектор харьцаа, тэгш хэм, геометр ашигладаг.', tech: 'Программист, тоглоом хөгжүүлэгч функц, координат, магадлалаар ажилладаг.', nature: 'Цаг уурч, газарзүйч масштаб, өгөгдөл, загварчлал ашигладаг.' };
const HOME = { N: 'Дэлгүүрт хоёр барааны үнийг тоймлон нэмж, нийт хэд орчим болохыг хүүхдээр таалгаарай. Дараа нь бодит дүнтэй харьцуулаарай.', A: '«Би нэг тоо бодлоо: 3-аар үржүүлээд 2 нэмэхэд 17 болсон. Ямар тоо вэ?» гэх мэт нууц тооны тоглоомыг ээлжлэн тоглоорой.', G: 'Гэрийн ширээ, цонхны урт, өргөнийг хамт хэмжиж периметр, талбайг нь тооцоорой.', S: 'Долоо хоногийн өглөөний температурыг тэмдэглэж, хамгийн их, хамгийн бага, дунджийг олуулаарай.' };
const SUPPORT = ['Алдаа бол тархи шинэ зүйл сурч байгаагийн тэмдэг.', 'Одоохондоо чадахгүй байна — «одоохондоо» гэдэг үг чухал.', 'Ямар алхам хийснээ тайлбарлаж чадах уу?', 'Өчигдрөөс юугаараа ахисан бэ?', 'Тусламж хүсэх нь сайн суралцагчийн зуршил.'];
const OKS = ['Зөв!', 'Тийм, зөв байна.', 'Зөв. Алхмаа шалгасан нь харагдаж байна.', 'Яг зөв. Дараагийнх руу.', 'Зөв! Сайн бодлоо.'];
const ATT = ['Математик надад таалагддаг.', 'Хэцүү бодлого гарахад би оролддог.', 'Би алдаанаасаа сурч чадна.'];
// Wrong-answer words (spec §3.5): y = grades 3-6, t = grades 7-12. Never red, never ×, never the answer on a first miss.
const WRONG = {
  y: { miss: 'Арай өөр гарлаа', retry: 'Дахин оролдох', again: 'Дахин шалгах', step1: 'Эхний алхам', exH: 'Төстэй жишээг хамт харъя', exL: 'Дараа нь өөрийнхөө бодлогыг дахин бод.', tutor: 'Хамт бодъё', self: 'Өөрөө засах' },
  t: { miss: 'Хариу таарсангүй', retry: 'Засах', again: 'Дахин шалгах', step1: 'Алхамтай бодох', exH: 'Өөр тоотой жишээ', exL: 'Дараа нь алхам алхмаар бодож болно.', tutor: 'Хамт бодъё', self: 'Өөрөө засах' }
};
const CHECK = { num: 'Хариугаа бодлогын нөхцөлд буцааж тавиад таарч байгаа эсэхийг шалга. Тоймлон бодоход ойролцоо гарч байна уу?', frac: 'Бутархайгаа хураасан эсэхээ, тэмдэг нь зөв эсэхийг шалга.', mc: 'Бусад хариулт яагаад тохирохгүйг тайлбарлаж чадах уу?', fields: 'Олсон утга бүрээ нөхцөлд орлуулж шалга.' };
const ADV = { con: 'Ойлголтоо бататгая: юу гэж юуг хэлдгийг, яагаад тийм болдгийг жишээн дээр харна. Бодит зүйл → зураг → тоо гэсэн дарааллаар бод.',
  ord: 'Үйлдлийн дарааллыг санаарай: хаалт → зэрэг → үржих, хуваах → нэмэх, хасах. Алхам бүрээ тусад нь мөрөнд бич.',
  cal: 'Тооцоогоо урвуу үйлдлээр шалга: нэмсэн бол хасаад, үржүүлсэн бол хуваагаад буцааж үз.', not: 'Бичлэгээ нямбай болгоё: тэмдэг, бутархайн зураас, нэгжээ зөв бич.',
  read: 'Бодлогоо 2 удаа уншаад «Юу өгөгдсөн? Юуг олох вэ?» гэдгийг өөрөө хэл. Түлхүүр үгсийг анзаар.', att: 'Яаралгүй, анхааралтай: хариугаа бичихийн өмнө нэг удаа шалга.',
  pre: 'Энэ сэдэв өмнөх сэдэв дээр тулгуурладаг. Суурийг нь сэргээе.', pro: 'Алхмуудыг дарааллаар нь хий. Жишээний алхам бүрийг ажигла.', unk: '«Мэдэхгүй» гэж хэлсэн нь зөв. Одоо хамтдаа эхнээс нь сурцгаая.' };
const ADVS = { con: 'ойлголтыг бодит зүйл, зургаар дахин тайлбарлах', ord: 'үйлдлийн дарааллыг давтах', cal: 'урвуу үйлдлээр шалгах дадал', not: 'бичлэгийн нямбай байдал', read: 'бодлогоо чангаар уншиж, өгөгдсөн/олохыг ялгах', att: 'анхаарал, шалгах дадал', pre: 'суурь сэдвийг нөхөх', pro: 'алхам, журмыг жишээгээр давтах' };
const secs = ms => ms >= 60000 ? Math.floor(ms / 60000) + ' мин ' + Math.round(ms % 60000 / 1000) + ' с' : Math.round(ms / 1000) + ' сек';
const hm = ms => { const m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' ц ' + (m % 60) + ' мин' : m + ' мин'; };
const PT = n => `<span class="pts" title="Оноо: дасгал хийж цуглуулна">★ <b>${fmtN(n || 0)}</b></span>`;
function recOf(x) { const kk = Object.entries(x.k || {}).filter(e => e[0] !== 'unk').sort((a, b) => b[1] - a[1])[0];
  if (x.n < 3) return '<span class="sm mut">Мэдээлэл цөөн</span>';
  if (x.acc < 60 && x.avg > 90000) return 'Ойлголт сул, удаан: онолын хичээлийг багштай хамт давтаж, бодит зүйлээр үзүүлэх';
  if (x.acc < 60 && x.avg < 20000) return 'Яарч таамаглаж байна: бодлогоо чангаар уншиж, алхмаа бичүүлэх';
  if (x.acc >= 80 && x.avg > 120000) return 'Зөв боддог ч удаан: ижил төрлийн дасгалаар хурдыг нэмэх';
  if (x.idk >= 3) return 'Олон «Мэдэхгүй»: суурь сэдвийг шалгах';
  if (kk && x.acc < 85) return `${MP.K[kk[0]] || ''}: ${ADVS[kk[0]] || ''}`;
  return 'Хэвийн явж байна'; }
function timeTable(p, lim) { const ts = E.timeStats(p).filter(x => MP.byId[x.id]).slice(0, lim || 12); if (!ts.length) return '<p class="sm mut">Одоогоор бодсон бодлого алга.</p>';
  return `<div class="scroll"><table class="stack"><thead><tr><th>Сэдэв</th><th>Нийт цаг</th><th>Бодлого</th><th>Нэг бодлогод</th><th>Зөв</th><th>Онолын хичээл</th><th>Дүгнэлт, зөвлөмж</th></tr></thead><tbody>${ts.map(x => `<tr><td>${T(x.id)} <span class="sm mut">${MP.byId[x.id].gr}-р анги</span></td><td class="num">${hm(x.ms)}</td><td class="num">${x.n}</td><td class="num">${secs(x.avg)}</td><td class="num">${num(x.acc)}%</td><td class="num">${x.les || '—'}</td><td>${recOf(x)}</td></tr>`).join('')}</tbody></table></div>`; }
function timeHead(p) { const now = Date.now(), w = E.totalMs(p, E.weekStart(now)), d0 = new Date(now); d0.setDate(1); d0.setHours(0, 0, 0, 0); const m = E.totalMs(p, d0.getTime()), all = E.totalMs(p); const n = E.logTally(p, 't').n;
  return `<p>Энэ 7 хоногт <b>${hm(w)}</b>, энэ сард <b>${hm(m)}</b>, нийт <b>${hm(all)}</b>. ${n ? `Нэг бодлогод дунджаар ${secs(all / n)}.` : ''}</p><p class="sm mut">Нэг бодлогод 5 минутаас дээш хугацааг 5 минут гэж тоолно (завсарласан хугацаа орохгүй). Цаг их зарцуулсан, зөв хувь бага сэдэв нь гацаж буй газар.</p>`; }
function classTime(ps) { const agg = {}; ps.forEach(p => E.timeStats(p).forEach(x => { if (!MP.byId[x.id]) return; const a = agg[x.id] = agg[x.id] || { id: x.id, ms: 0, n: 0, ok: 0, bad: 0, idk: 0, k: {}, who: [] }; a.ms += x.ms; a.n += x.n; a.ok += x.ok; a.bad += x.bad; a.idk += x.idk; Object.entries(x.k).forEach(([k, v]) => { a.k[k] = (a.k[k] || 0) + v; }); a.who.push([p.name, x.ms, x.acc]); }));
  const L = Object.values(agg).map(a => Object.assign(a, { avg: a.n ? a.ms / a.n : 0, acc: Math.round(a.ok / (a.ok + a.bad || 1) * 100) })).sort((a, b) => b.ms - a.ms).slice(0, 10); if (!L.length) return '';
  return `<h2 class="sec">Цаг ба гацаа</h2><div class="card"><p class="sm">Сурагчид аль сэдэв дээр хамгийн их цаг зарцуулж, хаана алдаж байгаа нь. Нэг бодлогод 5 минутаас дээш хугацааг 5 минут гэж тоолно.</p><div class="scroll"><table class="stack"><thead><tr><th>Сэдэв</th><th>Нийт цаг</th><th>Нэг бодлогод</th><th>Зөв</th><th>Хэн (цаг, зөв %)</th><th>Дүгнэлт, зөвлөмж</th></tr></thead><tbody>${L.map(a => `<tr><td>${T(a.id)} <span class="sm mut">${MP.byId[a.id].gr}-р анги</span></td><td class="num">${hm(a.ms)}</td><td class="num">${secs(a.avg)}</td><td class="num">${a.acc}%</td><td class="sm">${a.who.sort((x, y) => y[1] - x[1]).slice(0, 4).map(w => `${esc(w[0])} (${hm(w[1])}, ${w[2]}%)`).join(', ')}</td><td>${recOf(a)}</td></tr>`).join('')}</tbody></table></div></div>`; }
function schedCard() { const grs = [...new Set(Object.values(st.profs).map(p => p.gr))].sort((a, b) => a - b); const G = grs.length ? grs : [4];
  return `<h2 class="sec">Хичээлийн хуваарь</h2><div class="card"><p class="sm">Оношилгоо ба «Миний хөтөлбөр» нь анги бүрийн «одоо үзэж буй сэдэв» хүртэлх хичээлийг хамарна. Анхдагчаар 9/1–5/31-ний хичээлийн хугацаагаар (өвлийн амралт хасаад) ойролцоогоор тооцно. Танай сургуулийн хуваарь өөр бол энд тааруулна уу.</p>
  <div class="sched">${G.map(g => { const L = MP.Year.list(g), o = (st.set.yr || {})[g]; return `<label class="f">${g}-р анги: одоо үзэж буй сэдэв <select data-yr="${g}"><option value="">Автоматаар (хуанлиар)</option>${L.map(k => `<option value="${k.id}"${k.id === o ? ' selected' : ''}>${k.c} · ${esc(k.t)}</option>`).join('')}</select></label>`; }).join('')}</div></div>`; }
function bindSched(re) { app.querySelectorAll('select[data-yr]').forEach(x => { x.onchange = () => { st.set.yr = st.set.yr || {}; if (x.value) st.set.yr[x.dataset.yr] = x.value; else delete st.set.yr[x.dataset.yr]; E.set = st.set; save(); toast('Хуваарь шинэчлэгдлээ'); re(); }; }); }
/* хичээлийн жилийн шугам: 9-р сараас 5-р сар хүртэл, сэдэв бүр нэг дөрвөлжин (Khan Academy-ийн эзэмшлийн өнгө) */
function yearLine(p, Yp) { const L = Yp.L, ms = [8, 9, 10, 11, 0, 1, 2, 3, 4];
  const lab = ms.map(m => { const t = new Date(m >= 8 ? Yp.S.y : Yp.S.y + 1, m, 1).getTime(); return `<span style="left:${(MP.Year.frac(Math.max(t, Yp.S.a)) * 100).toFixed(1)}%">${m + 1}</span>`; }).join('');
  const lbl = p ? `${num(mCount(p, Yp).ok)} / ${num(L.length)} сэдэв ${role() === 'student' ? 'Чадварлаг буюу Эзэмшсэн' : 'Чадварлаг+'}${Yp.cur >= 0 ? ', одоо: ' + L[Yp.cur].t : ''}` : `Хичээлийн жилийн ${num(L.length)} сэдэв`;
  return `<div class="yl"><div class="yl-t" role="img" aria-label="${esc(lbl)}">${L.map((k, i) => `<i class="sq l${p ? E.mlevel(p, k.id) : 0}${i === Yp.cur ? ' now' : ''}${i > Yp.cur ? ' fut' : ''}" aria-hidden="true" title="${esc(k.t)}"></i>`).join('')}</div><div class="yl-m">${lab}</div>${Yp.cur >= 0 ? `<b class="yl-flag" aria-hidden="true" style="left:${((Yp.cur + .5) / L.length * 100).toFixed(1)}%">Одоо</b>` : ''}</div><p class="sm mut yl-cap">Сар (9 → 5) · дөрвөлжин бүр нэг сэдэв. ${Yp.over ? 'Багш хуваарийг тааруулсан.' : 'Хуваарь ойролцоо.'}</p>`; }
// Level chip: shape + words, never colour alone (the five level shapes .sq.l0-.l4); an open help flag gets the triangle.
const mch = (p, id) => '<span class="mch"><i class="sq l' + num(E.mlevel(p, id)) + '" aria-hidden="true"></i>' + esc(E.mlabel(p, id)) + '</span>';
const helpChip = '<span class="mch"><i class="sq hp" aria-hidden="true"></i>Тусламж хэрэгтэй</span>';
/* Mastery icon (the same five shapes, no words): home, path and the teacher grid. t = topic title (escaped here). */
const mi = (lv, t, who) => `<i class="sq mi l${num(lv)}" role="img" aria-label="${esc((t ? t + ': ' : '') + E.LVN[lv] + (who ? ' (' + who + ')' : ''))}"></i>`; // the student name goes last: no attribute value may start with stored text
const mlegend = () => `<div class="mleg" aria-label="Түвшний тэмдэг">${E.LVN.map((n, i) => `<span class="mch"><i class="sq l${i}" aria-hidden="true"></i>${n}</span>`).join('')}</div>`;
/* Chapter grouping of a year plan: [{ch, s, n, ks:[[skill, index]]}]. Used by the path and the teacher grid. */
const unitsOf = L => { const units = []; L.forEach((k, i) => { const ch = (/^(\d+\.\d+)/.exec(k.c || '') || [, '?'])[1]; let u = units[units.length - 1]; if (!u || u.ch !== ch) units.push(u = { ch, ks: [] }); u.ks.push([k, i]); });
  units.forEach(u => { const c = {}; u.ks.forEach(([k]) => { c[k.s] = (c[k.s] || 0) + 1; }); u.s = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; u.n = MP.STR[u.s] || ''; }); return units; };
/* Topics at Чадварлаг+ (level >= 3), shown next to the honest grade % (E.gradeProg) on home and path. */
// A child would read «+» as adding, so the student sees words; parents and teachers keep the short «Чадварлаг+».
const okWord = () => (role() === 'student' ? 'сэдэв Чадварлаг болсон' : 'сэдэв Чадварлаг+');
const mCount = (p, Yp) => { const M = Yp.L.length, ok = p ? Yp.L.filter(k => E.mlevel(p, k.id) >= 3).length : 0; return { ok, M, html: `<p class="mcount"><b>${num(ok)} / ${num(M)}</b> ${esc(okWord())}</p>` }; };
const misCache = new Map();
function misOf(id) { if (misCache.has(id)) return misCache.get(id); const m = new Map(); [1, 2, 3].forEach(lv => E.bank(id, lv).slice(0, 40).forEach(p => { (p.errs || []).forEach(e => e[1] && m.set(e[1], (m.get(e[1]) || 0) + 1)); (p.opts || []).forEach(o => o.mis && m.set(o.mis, (m.get(o.mis) || 0) + 1)); })); const r = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]); misCache.set(id, r); return r; }

/* ---------- үүрэг, навигаци ---------- */
const NAVS = { guest: [['home', 'Нүүр', 'home'], ['map', 'Анги', 'map']],
  student: [['home', 'Нүүр', 'home'], ['learn', 'Дасгал', 'learn'], ['path', 'Анги', 'path'], ['buddy', '', ''], ['month', 'Аялал', 'month']],
  parent: [['parent', 'Тайлан', 'parent'], ['month', 'Аялал', 'month'], ['map', 'Анги', 'map']],
  teacher: [['teacher', 'Самбар', 'teacher'], ['map', 'Анги', 'map'], ['bank', 'Сан', 'bank']],
  admin: [['admin', 'Удирдлага', 'admin'], ['teacher', 'Самбар', 'teacher'], ['map', 'Анги', 'map'], ['bank', 'Сан', 'bank']] };
const HOMEOF = { guest: 'home', student: 'home', parent: 'parent', teacher: 'teacher', admin: 'admin' };
const ALLOW = { home: ['guest', 'student'], learn: ['student'], review: ['student'], challenge: ['student'], mix: ['student'], diag: ['student'], result: ['student', 'parent', 'teacher', 'admin'], path: '*', grade: '*', profile: ['student'], buddy: ['student'], trial: ['student'], stars: ['student'], month: ['student', 'parent'],
  map: '*', bank: ['teacher', 'admin'], teacher: ['teacher', 'admin'], parent: ['parent', 'teacher', 'admin'], admin: ['admin'], 'in-student': ['guest'], 'in-parent': ['guest'], 'in-teacher': ['guest'], 'in-admin': ['guest', 'teacher'] }; // teacher: first-admin claim (canClaimAdmin)
function navList() { const r = role(), L = NAVS[r].slice(); if (r === 'student') L[3] = ['buddy', 'Тамагочи', 'buddy']; return L; }
const V = {};
function route() {
  if (E.recovery) return recoveryView();
  // Another tab saved newer data and this tab may no longer save. With nothing unsaved in memory, reload at the next
  // navigation so the child does not practise into a state that cannot be kept. With unsaved work, stay on the current
  // page and let the user choose on the banner: download a copy, or reload (losing it).
  if (E.io.stale) { if (!E.io.unsaved) return location.reload(); if (mem.view) history.replaceState(null, '', '#' + mem.view); return saveBar(); }
  // Own keys only: "#constructor" / "#__proto__" must not resolve to Object.prototype members (CTO L1).
  let h = (location.hash || '#home').slice(1); if (!Object.hasOwn(V, h)) h = 'home'; const r = role();
  if (r === 'guest' && st.sess) setSess(null); // forged, expired or no longer backed by a record
  if (r === 'student' && !pr()) { setSess(null); return route(); }
  if (h === 'home' && r !== 'guest' && r !== 'student') h = HOMEOF[r];
  const a = Object.hasOwn(ALLOW, h) ? ALLOW[h] : null; if (a !== '*' && !(a || []).includes(r)) { h = HOMEOF[r]; history.replaceState(null, '', '#' + h); }
  E.set = st.set; const pp = pr(); { const pid = r === 'student' && pp ? pp.id : null; if (mem.sessPid !== pid) { mem.sessPid = pid; mem.sess = { n: 0 }; mem.meal = {}; mem.trial = null; } } /* a new child (or sign-out) starts a new session */ if (r === 'student' && h !== 'diag') hungerTouch(pp); MP.Snd.on = !(r === 'student' && pp && pp.snd === false);
  mem.view = h; chrome(h); document.body.removeAttribute('data-prac'); document.body.removeAttribute('data-les'); document.body.classList.remove('kb-up'); mem.onEdit = null; act = {}; Pet.live.leave(); /* the 3D pet never outlives its screen */ V[h](); Tu.show(r === 'student' && h !== 'diag' && h !== 'trial' && h !== 'mix'); /* «Ур сорил» and the mixed review have no hints */ Tu.changed();
  if (r === 'student' && pp && Pet.night() && h !== 'diag' && (!mem.nightAt || Date.now() - mem.nightAt > 3600e3)) { mem.nightAt = Date.now(); setTimeout(bedtime, 400); }
}
function go(h) { if (location.hash === '#' + h) route(); else location.hash = h; }
addEventListener('hashchange', () => { route(); scrollTo(0, 0); const ae = document.activeElement; if (ae && ae.closest && ae.closest('.dlg')) return; /* never steal focus from an open dialog */ if (app.focus && !(ae && app.contains && app.contains(ae) && ae !== app)) app.focus({ preventScroll: true }); });
function chrome(h) {
  const r = role(), p = pr(), L = navList(), GR = ['path', 'map', 'grade'], cur = h === 'review' || h === 'challenge' || h === 'mix' ? 'learn' : GR.includes(h) ? (L.find(x => GR.includes(x[0])) || [h])[0] : h; // the three grade routes light the one «Анги» entry
  document.body.dataset.role = r; document.documentElement.dataset.young = r === 'student' && young(p) ? '1' : ''; document.documentElement.dataset.band = r === 'student' && p ? (young(p) ? 'young' : 'teen') : ''; document.body.dataset.view = h; document.documentElement.style.setProperty('--fs', r === 'student' && p && p.fs ? p.fs : 1);
  // The grade entry is labelled «Анги» (redesign §2); its routes #path / #map are unchanged.
  $('#nav').innerHTML = L.map(([a, t]) => `<a href="#${a}"${a === cur ? ' aria-current="page"' : ''}>${t}</a>`).join('') + (r === 'guest' || r === 'student' ? '' : '<a class="nav-ag" href="arga-zui.html">Арга зүй</a>');
  $('#tabbar').innerHTML = r === 'student' ? L.map(([a, t, i]) => `<a href="#${a}"${a === cur ? ' aria-current="page"' : ''}>${ico(i, i === 'buddy' || i === 'star' ? 'fill' : '')}${i === 'buddy' ? dDot(p) : ''}<span>${t.replace('Миний амьтан', 'Амьтан').replace('Миний зам', 'Зам')}</span></a>`).join('') : '';
  $('#tabbar').hidden = r !== 'student';
  const RL = { student: p ? `${esc(p.name)} · ${num(p.gr)}-р анги` : '', parent: `Эцэг эх${p ? ' · ' + esc(p.name) : ''}`, teacher: 'Багш' + (st.sess && st.sess.name ? ' · ' + esc(st.sess.name) : ''), admin: 'Админ' };
  $('#who').innerHTML = r === 'guest' ? `<a class="btn sm" href="#in-student">Нэвтрэх</a>` : `<details class="menu"><summary><span class="av">${esc((RL[r] || '?').trim()[0])}</span><span class="wl">${RL[r]}</span></summary><div class="menu-b">
    ${r === 'student' ? `<a class="btn lt" href="#profile">${ico('student')} Миний профайл</a>` : ''}
    ${r === 'student' ? `<p class="sm mut">Үсгийн хэмжээ</p><div class="row">${[[1, 'Аа'], [1.12, 'Аа+'], [1.25, 'Аа++']].map(([v, t]) => `<button class="chip" data-g="fs" data-v="${v}" aria-pressed="${(p.fs || 1) === v}">${t}</button>`).join('')}</div>` : ''}
    ${r === 'student' ? `<p class="sm mut">Дуу</p><div class="row"><button class="chip" data-g="snd" aria-pressed="${p.snd !== false}">${ico(p.snd !== false ? 'speak' : 'mute')} ${p.snd !== false ? 'Асаалттай' : 'Унтраалттай'}</button></div>` : ''}
    ${r === 'guest' || r === 'student' ? '' : '<a class="btn lt ag-m" href="arga-zui.html">Арга зүй</a>'}<button class="btn lt" data-g="logout">${ico('out')} Гарах</button></div></details>`;
}
const GACT = { logout: () => { MP.GA && MP.GA.out(); setSess(null); mem.gv = null; mem.it = null; mem.dItem = null; save(); document.querySelector('.menu') && document.querySelector('.menu').removeAttribute('open'); go('home'); toast('Гарлаа'); },
  fs: b => { const p = pr(); if (!p) return; p.fs = +b.dataset.v; save(); route(); },
  snd: () => { const p = pr(); if (!p) return; p.snd = p.snd === false; MP.Snd.on = p.snd !== false; save(); MP.Snd.on && MP.Snd.ok(); chrome(mem.view); } };
/* ---------- storage safety: download, save-failure banner, recovery screen, other tabs ---------- */
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
function dl(name, text) { // returns false when the browser cannot download (the caller then offers copy instead)
  try { const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); return true; }
  catch (e) { toast('Татаж чадсангүй. Админ хэсгийн «Бүх өгөгдлийг хуулах»-ыг ашиглана уу.'); return false; }
}
const SAVEMSG = { quota: 'Төхөөрөмжийн санах ой дүүрсэн тул сүүлийн өөрчлөлт хадгалагдсангүй.', denied: 'Энэ хөтөч өгөгдөл хадгалахыг зөвшөөрөхгүй байна (нууц горим байж магадгүй).', error: 'Өгөгдөл хадгалахад алдаа гарлаа.' };
// Persistent banner while saving fails; hidden again as soon as a later save succeeds.
function saveBar() {
  const b = $('#savebar'); if (!b) return; const f = E.recovery ? null : E.io.fail;
  // Saved, but only after old backup copies were dropped to make room: say so once, calmly, and offer a download.
  if (!f && E.io.evicted > (mem.evSeen || 0)) { b.hidden = false; b.dataset.fail = 'evicted';
    b.innerHTML = `<span>Төхөөрөмжийн санах ой бараг дүүрсэн тул хуучин нөөц хуулбарыг устгаж, таны ахицыг хадгаллаа. Илүү найдвартай байлгахын тулд хуулбар татаж авч болно.</span><button class="btn sm" data-g="dlall">Хуулбар татах</button><button class="btn sm lt" data-g="evok">Ойлголоо</button>`; return; }
  if (!f) { if (!b.hidden) { b.hidden = true; b.innerHTML = ''; } return; }
  b.hidden = false; b.dataset.fail = f;
  b.innerHTML = f === 'stale' ? `<span>Энэ апп өөр цонхонд нээлттэй байж, тэнд өөрчлөлт хадгалагдлаа. Хоёулаа нэг нэгнээ дарж бичихгүйн тулд энд хадгалахыг түр зогсоолоо.${E.io.unsaved ? ' Энд хадгалагдаагүй ахиц байна: шинэчлэхээс өмнө хуулбар татаж аваарай.' : ''}</span>${E.io.unsaved ? '<button class="btn sm" data-g="dlall">Хуулбар татах</button>' : ''}<button class="btn sm" data-g="reload">Шинэчлэх</button>`
    : `<span>${SAVEMSG[f] || SAVEMSG.error} Апп хаахаас өмнө хуулбар татаж аваарай. Дараагийн өөрчлөлтөөр дахин хадгалахыг оролдоно.</span><button class="btn sm" data-g="dlall">Хуулбар татах</button>`;
}
const WHY = { parse: 'Хадгалсан өгөгдөл гэмтсэн байна.', shape: 'Хадгалсан өгөгдлийн бүтэц танигдсангүй.', invalid: 'Хадгалсан өгөгдлийн бүтэц танигдсангүй.', version: 'Өгөгдлийг энэ аппын шинэ хувилбар хадгалсан байна. Хуудсаа шинэчилж (refresh) үзнэ үү.' };
function recoveryView() {
  const R = E.recovery; document.body.dataset.role = 'guest'; $('#nav').textContent = ''; $('#who').textContent = ''; $('#tabbar').textContent = ''; $('#tabbar').hidden = true; mem.view = 'recovery'; act = {};
  app.innerHTML = `<section class="card recov" role="alert"><h1>Өгөгдлийг нээж чадсангүй</h1>
    <p>${esc(WHY[R.why] || WHY.shape)}</p>
    <p><b>Санаа зоволтгүй, юу ч устаагүй.</b> ${R.bak ? 'Өгөгдлийн хуулбарыг энэ төхөөрөмж дээр нөөцөлсөн.' : 'Өгөгдөл энэ төхөөрөмж дээр хэвээрээ байна.'} Багш эсвэл эцэг эхдээ энэ дэлгэцийг үзүүлээрэй.</p>
    <div class="row"><button class="btn" data-g="retry">Дахин оролдох</button><button class="btn lt" data-g="dlraw">Нөөц файлыг татах</button>${R.why === 'version' ? '' : '<button class="btn lt" data-g="fresh">Шинээр эхлэх</button>'}</div>
    ${R.bak ? `<p class="sm mut">Нөөцийн нэр: ${esc(R.bak)}</p>` : ''}</section>`;
}
Object.assign(GACT, {
  // Rescue copy from the save banner: no PIN hash or e-mail. Teacher/admin get every profile, a signed-in student or parent
  // only their own child, a guest nothing (st.cur alone does not prove who is at the device).
  dlall: () => { const r = role(), ids = r === 'admin' || r === 'teacher' ? null : (r === 'student' || r === 'parent') && Object.hasOwn(st.profs, st.sess.id) ? [st.sess.id] : null;
    if (!ids && r !== 'admin' && r !== 'teacher') return toast('Хуулбар татахын тулд эхлээд нэвтэрнэ үү.');
    dl(`mathlab-${stamp()}.json`, JSON.stringify(E.exportData(st, ids))); },
  reload: () => location.reload(),
  evok: () => { mem.evSeen = E.io.evicted; saveBar(); },
  retry: () => location.reload(),
  dlraw: () => { let raw = null; try { raw = localStorage.getItem(E.KEY); if (raw == null && E.recovery.bak) raw = localStorage.getItem(E.recovery.bak); } catch (e) { } if (raw != null && dl(`mathlab-noots-${stamp()}.json`, raw)) mem.rawSaved = raw; },
  fresh: () => {
    if (!E.recovery || E.recovery.why === 'version') return; // newer-version data: only a newer app may replace it
    const guard = () => { // back up what is stored NOW (another tab may have written since we loaded); true if it is safe to overwrite
      let raw = null; try { raw = localStorage.getItem(E.KEY); } catch (e) { } if (raw == null) return true;
      const bak = E.backup(raw); if (bak) { E.recovery.bak = bak; return true; } return mem.rawSaved === raw; };
    if (!guard()) return toast('Эхлээд «Нөөц файлыг татах»-аар хуулбараа аваарай.'); // the only copy must not be overwritten
    dialog(`<h2>Шинээр эхлэх үү?</h2><p>Энэ төхөөрөмж дээр хоосон апп нээгдэнэ. Хуучин өгөгдлийн хуулбар ${E.recovery.bak ? 'төхөөрөмжийн нөөцөд' : 'таны татаж авсан файлд'} үлдэнэ.</p><div class="row"><button class="btn danger" data-d="y">Тийм, шинээр эхлэх</button><button class="btn lt" data-d="n">Болих</button></div>`,
      { y: () => { if (!guard()) return toast('Эхлээд «Нөөц файлыг татах»-аар хуулбараа аваарай.'); E.endRecovery(); st = E.fresh(); save(); go('home'); }, n: () => { } });
  }
});
// Another tab wrote the same key. Simplest safe rule: a hidden tab with nothing unsaved reloads itself; a visible tab stops
// saving (so it cannot overwrite the other tab's newer data) and shows the banner with a reload button.
addEventListener('storage', e => {
  if (E.recovery || (e.key !== E.KEY && e.key !== null)) return; const unsaved = E.io.unsaved || !!E.io.fail; if (!E.external(e.key === null ? null : e.newValue)) return;
  if (document.hidden && !unsaved) return location.reload(); saveBar();
});
/* Орой 21 цагаас хойш: тамагочи гарч ирж унтахыг сануулна (хайраар, албадлагагүй) */
function bedtime() { const p = pr(); if (!p || role() !== 'student') return; const pet = p.pet ? Pet.fix(p.pet) : null; MP.Snd.night();
  dialog(`<div class="gift night-g">${pet ? Pet.view(pet, { state: 'sleep', grade: p.gr, context: 'list' }) : '<span class="gift-i">' + ico('moon') + '</span>'}</div><h2>${pet ? esc(pet.name) + ': ' : ''}Оройтлоо…</h2><p>${Pet.say('шөнө')}</p><p class="sm mut">Өнөөдөр ${E.today(p)} бодлого бодсон байна. Сайн унтсан хүүхдийн тархи маргааш илүү сайн ажилладаг.</p>
    <div class="row" style="justify-content:center"><button class="btn" data-d="bye">Сайхан амраарай (гарах)</button><button class="btn lt" data-d="x">Жаахан л үлдлээ</button></div>`, { bye: () => GACT.logout(), x: () => { } }, 'celebrate night-d'); }
function login(r, id, extra) { if (id && st.profs[id]) st.cur = id; setSess(Object.assign({ role: r, id, t: Date.now() }, extra || {})); save(); mem.it = null; const p = pr();
  go(r === 'student' ? (p && !p.diags.length ? 'diag' : 'home') : HOMEOF[r]); }

/* ---------- PIN (зөвхөн энэ төхөөрөмж дээр) ---------- */
async function hpin(pin) { const s = st.auth.salt + ':' + pin; try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return 'f' + (h >>> 0).toString(16); } }
/* PIN pad: check(v, h) gets the digits and their salted hash. The hash is computed here, and if the pad was closed
   meanwhile (Болих, Escape, backdrop) check never runs, so a cancelled sign-in cannot complete afterwards. */
function pinPad(title, sub, check) {
  let v = '', gone = false; const upd = dd => dd.querySelectorAll('.pin-dots i').forEach((i, k) => i.classList.toggle('f', k < v.length));
  const d = dialog(`<h2>${title}</h2>${sub ? `<p class="mut">${sub}</p>` : ''}<div class="pin-dots" aria-label="Оруулсан орон">${'<i></i>'.repeat(4)}</div><p class="pin-err" role="alert"></p>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="key" data-d="k" data-n="${n}">${n}</button>`).join('')}<button class="key lt" data-d="x">Болих</button><button class="key" data-d="k" data-n="0">0</button><button class="key lt" data-d="b" aria-label="Устгах">←</button></div>`, {
    k: (b, dd) => { if (v.length >= 4) return false; v += b.dataset.n; upd(dd); if (v.length === 4) { const pv = v; hpin(pv).then(h => gone || !dd.isConnected ? null : check(pv, h)).then(r => { if (gone || !dd.isConnected) return; if (r === true) { dd.remove(); return; } dd.querySelector('.pin-err').textContent = typeof r === 'string' ? r : 'PIN таарсангүй. Дахин оролдоорой.'; v = ''; upd(dd); const q = dd.querySelector('.pin-dots'); q.classList.add('shake'); setTimeout(() => q.classList.remove('shake'), 450); }); } return false; },
    b: (b, dd) => { v = v.slice(0, -1); upd(dd); return false; }, x: () => { gone = true; } }, 'pin');
  d.addEventListener('keydown', e => { if (/^\d$/.test(e.key)) d.querySelector(`[data-n="${e.key}"]`).click(); else if (e.key === 'Backspace') d.querySelector('[data-d=b]').click(); });
}
function newPin(title, done) { pinPad(title, '4 оронтой тоо сонго. Мартвал админ шинэчилнэ.', p1 => { setTimeout(() => pinPad('PIN-ээ дахин оруул', 'Баталгаажуулах', async (p2, h) => { if (p2 !== p1) return 'Эхний PIN-тэй таарсангүй. Дахин оруул.'; done(h); return true; }), 30); return true; }); }

/* ---------- мэдлэгийн шат ---------- */
function freeRO() { (mem.ros || []).forEach(r => r.disconnect()); mem.ros = []; }
const legend = '<p class="sm mut">Гишгүүр бүр нэг анги. <span class="tag l">шар</span> хэсэгчлэн, <span class="tag m">ногоон</span> бүрэн баттай; улаан тасархай хүрээ нь одоогийн сэдэв.</p>';

/* ---------- профайл үүсгэх ---------- */
function profForm(btn) {
  return `<form id="pf" class="form">
  <label class="f">Нэр эсвэл хоч <input id="pn" maxlength="30" autocomplete="off" required placeholder="жишээ нь Тэмүүжин"></label>
  <label class="f">Анги <select id="pg">${MP.GRADES.map(g => `<option value="${g}"${g === 5 ? ' selected' : ''}>${g}-р анги</option>`).join('')}</select></label>
  <div><b>Юу сонирхдог вэ?</b> <span class="sm mut">(заавал биш: бодлого хаана хэрэгтэйг тайлбарлахад ашиглана)</span><div class="row" style="margin-top:8px">${Object.entries(INT).map(([k, v]) => `<button type="button" class="chip" aria-pressed="false" data-a="int" data-k="${k}">${v[0]}</button>`).join('')}</div></div>
  <p class="sm mut">Нэр/хоч, анги, сонирхол, дасгалын явц хадгалагдана. Бүгд энэ төхөөрөмж дээр л үлдэнэ.</p>
  <div class="row"><button class="btn" type="submit">${btn || 'Эхлэх'}</button></div></form>`;
}
function bindProf(done) {
  const f = $('#pf'); if (!f) return; const ints = new Set();
  act.int = b => { const k = b.dataset.k; ints.has(k) ? ints.delete(k) : ints.add(k); b.setAttribute('aria-pressed', ints.has(k)); };
  f.addEventListener('submit', e => { e.preventDefault(); const n = $('#pn').value.trim(); if (!n) return $('#pn').focus(); const p = E.newProf(n, +$('#pg').value, [...ints]); st.profs[p.id] = p; save(); done(p); });
}
// Step 15 hunger glue. hCtx: grade band and the parent/teacher switch; the rules themselves live in pet.js (Pet.h*).
const hCtx = p => ({ now: Date.now(), gr: p.gr, hide: p.hoff === true });
function hungerTouch(p) { if (p && p.pet && Pet.hTouch(Pet.fix(p.pet), hCtx(p))) save(); }
function earnBorts(p) { if (!p.pet || !Pet.sessSolve(mem.meal, Date.now(), p.id)) return; if (Pet.hEarn(Pet.fix(p.pet), hCtx(p))) { save(); toast(Pet.HS.earned); } }
// At the start of a practice session, at most once a day, only when the meter is <= 1 and the grade is 3-6: one plain-text question, two equal buttons.
function hungerAsk(p, it) {
  const pt = p.pet, hc = hCtx(p), HS = Pet.HS; if (!Pet.hAskDue(pt, hc)) return; Pet.hAsked(pt, hc); save(); const t1 = Date.now();
  const d = dialog(`<h2>${esc(pt.name)}</h2><p id="hq">${esc(HS.ask)}</p><div class="row" id="hb"><button class="btn" data-d="yes">${esc(HS.yes)}</button><button class="btn" data-d="no">${esc(HS.no)}</button></div>`, {
    yes: (b, dd) => { if (Pet.hFeed(pt, hc)) { save(); toast(HS.thanks); return; } dd.querySelector('#hq').textContent = HS.none; const bs = dd.querySelectorAll('#hb button'); bs[0].textContent = HS.ok; bs[0].dataset.d = 'no'; bs[1].remove(); bs[0].focus(); return false; },
    no: () => { } }, 'hunger-dlg');
  const rm = d.remove.bind(d); d.remove = () => { if (it && !it.done) it.t0 += Date.now() - t1; rm(); }; // the time spent here is not answering time
}
const petMini = p => p && p.pet && young(p) ? Pet.view(p.pet, { grade: p.gr, context: 'list' }) : `<span class="av big">${esc(p ? p.name[0] : '?')}</span>`;

/* ================= НҮҮР (зочин) =================
   Redesign 00-landing: one line of intro and one picture, three role rows (the student row is the one green action),
   grade chips that only set mem.mapG and open the grade page (no guest profile is created), a quiet «Админ» link
   (#in-admin). «Хэрхэн ажилладаг вэ» follows below the fold. No pet here: pets live on the student home and room. */
const ILL_LAND = '<svg class="ill" viewBox="0 0 360 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><rect width="360" height="220" fill="var(--il-sky)"/><circle cx="300" cy="50" r="22" fill="var(--il-sun)"/><path d="M60 52a10 10 0 0 1 19-4 8 8 0 0 1 12 7H54a6 6 0 0 1 6-3zM250 92a8 8 0 0 1 15-3 6 6 0 0 1 9 5h-28a5 5 0 0 1 4-2z" fill="var(--il-ger)"/><path d="M0 150C60 112 120 118 180 134S300 108 360 124V220H0z" fill="var(--il-h1)"/><g transform="translate(44 102) scale(1)"><ellipse cx="29" cy="49" rx="34" ry="5" fill="var(--il-ink)" opacity=".12"/><path d="M0 26Q29 0 58 26z" fill="var(--il-ger)"/><path d="M2 25h54v23H2z" fill="var(--il-ger)"/><path d="M2 30h54" stroke="var(--il-h1)" stroke-width="3"/><path d="M5 38h6v-4h6v4h6v-4h6v4h6v-4h6v4h6v-4h6v4" fill="none" stroke="var(--il-h3)" stroke-width="1.6" opacity=".7"/><rect x="23" y="34" width="12" height="14" rx="2" fill="var(--il-sash)"/><path d="M29 34v14" stroke="var(--il-ink)" stroke-width="1" opacity=".3"/><circle cx="29" cy="8" r="4" fill="var(--il-h3)"/><path d="M10 22Q29 6 48 22" fill="none" stroke="var(--il-h1)" stroke-width="2" opacity=".8"/></g><path d="M0 172C70 142 150 148 214 166S322 150 360 158V220H0z" fill="var(--il-h2)"/><path d="M118 220C160 172 262 160 360 176V220z" fill="var(--il-h3)"/><path d="M0 204C40 184 92 186 132 208V220H0z" fill="var(--il-h4)"/><path d="M150 198c4 -9 12 -12 16 -12c0 6 -5 13 -16 12z" fill="var(--il-leaf)" transform="rotate(-30 150 198)"/><path d="M150 198c3.2 -7.2 9.600000000000001 -9.600000000000001 12.8 -9.600000000000001c0 4.800000000000001 -4 10.4 -12.8 9.600000000000001z" fill="var(--il-leaf)" transform="rotate(-110 150 198)"/><path d="M150 198v8" stroke="var(--il-leaf)" stroke-width="2" stroke-linecap="round"/><path d="M336 186c3.6 -8.1 10.8 -10.8 14.4 -10.8c0 5.4 -4.5 11.700000000000001 -14.4 10.8z" fill="var(--il-leaf)" transform="rotate(-30 336 186)"/><path d="M336 186c2.8800000000000003 -6.48 8.64 -8.64 11.520000000000001 -8.64c0 4.32 -3.6000000000000005 9.360000000000001 -11.520000000000001 8.64z" fill="var(--il-leaf)" transform="rotate(-110 336 186)"/><path d="M336 186v7.2" stroke="var(--il-leaf)" stroke-width="2" stroke-linecap="round"/><path d="M26 176c3.2 -7.2 9.600000000000001 -9.600000000000001 12.8 -9.600000000000001c0 4.800000000000001 -4 10.4 -12.8 9.600000000000001z" fill="var(--il-leaf)" transform="rotate(-30 26 176)"/><path d="M26 176c2.5600000000000005 -5.760000000000002 7.6800000000000015 -7.6800000000000015 10.240000000000002 -7.6800000000000015c0 3.8400000000000007 -3.2000000000000006 8.320000000000002 -10.240000000000002 7.6800000000000015z" fill="var(--il-leaf)" transform="rotate(-110 26 176)"/><path d="M26 176v6.4" stroke="var(--il-leaf)" stroke-width="2" stroke-linecap="round"/><path d="M196 176c4.4 -9.9 13.200000000000001 -13.200000000000001 17.6 -13.200000000000001c0 6.6000000000000005 -5.5 14.3 -17.6 13.200000000000001z" fill="var(--il-leaf)" transform="rotate(-60 196 176)"/><g transform="translate(176 66)"><text x="0" y="0" text-anchor="middle" fill="var(--vio)" style="font:800 26px var(--font-head)">7</text></g><g transform="translate(214 34)"><path d="M0 -10l10 17h-20z" fill="var(--rd-part2)"/></g><g transform="translate(140 96)"><circle r="8" fill="none" stroke="var(--rd-u)" stroke-width="4"/></g><g transform="translate(318 104)"><text x="0" y="0" text-anchor="middle" fill="var(--il-deel)" style="font:800 28px var(--font-head)">+</text></g><g transform="translate(300 150)"><rect x="-7" y="-7" width="14" height="14" rx="3" fill="var(--rd-h)" transform="rotate(20)"/></g><g transform="translate(226 70)"><path d="M0 0c4 -9 12 -12 16 -12c0 6 -5 13 -16 12z" fill="var(--il-leaf)" transform="rotate(-20 0 0)"/></g><g transform="translate(120 44)"><text x="0" y="0" text-anchor="middle" fill="var(--rd-t)" style="font:800 20px var(--font-head)">3</text></g></svg>';
const LD_ROLES = [['student', 'Сурагч', 'Ангийнхаа дасгалыг эхлэх'], ['parent', 'Эцэг эх', 'Хүүхдийнхээ ахиц, өдрийн 20–30 бодлогын зорилгыг харах'], ['teacher', 'Багш', 'Ангийнхаа гацсан сэдвийг олох']];
V.home = function () {
  freeRO(); if (role() === 'student') return studentHome();
  app.innerHTML = `<div class="land"><div class="ld-lead"><p class="lbl">Mathlab</p><h1 class="h-page">Алхам алхмаар ойлгоод, өөрөө бодъё</h1>
    <p class="ld-sub">3–12-р ангийн математик. Дасгал нь хүүхэд бүрт тохирно.</p><div class="ld-pic" aria-hidden="true">${ILL_LAND}</div></div>
   <section class="ld-start" aria-labelledby="ld-st"><h2 id="ld-st" class="lbl">Хэн бэ?</h2><ul class="ld-roles">${LD_ROLES.map(([k, t, d]) => '<li><a class="ld-r' + (k === 'student' ? ' pri' : '') + '" href="#in-' + esc(k) + '">' + ico(k) + '<span><b>' + esc(t) + '</b><small>' + esc(d) + '</small></span>' + ico('right') + '</a></li>').join('')}</ul></section>
   <nav class="ld-grades" aria-labelledby="ld-gr"><h2 id="ld-gr" class="lbl">Анги сонгох</h2><div class="g-grades">${MP.GRADES.map(g => '<button class="chip" type="button" data-a="lg" data-g="' + num(g) + '">' + num(g) + '<span class="vh">-р анги</span></button>').join('')}</div></nav>
   <p class="meta ld-adm"><a href="#in-admin">Админ</a></p></div>
  <section class="band"><h2>Хэрхэн ажилладаг вэ</h2><div class="steps4">${[['Оношилгоо', '4 салбарт 25–40 богино бодлого. Дүн тавихгүй, «Мэдэхгүй» гэж хэлж болно. Салбар бүрт баттай ангийг олно.'], ['Өөрийн зам', 'Хамгийн сул гишгүүрээс эхэлнэ. Сэдэв бүр Хялбар → Дунд → Хүнд гурван шаттай.'], ['Нэг шат хялбар', 'Сүүлийн 6 бодлогоос 3-ыг алдвал нэг шат хялбар бодлого руу шилжиж, бэхжүүлээд дахин дээш ахина. «Мэдэхгүй», зөвлөгөө алдаанд тооцогдохгүй.'], ['Чадварлаг → Эзэмшсэн', 'Гурван шатаа давбал Чадварлаг. Маргаашаас «Холимог давтлага»-д зөвлөгөөгүй зөв бодвол Эзэмшсэн. Давтлага 1, 3, 7, 21, 60 хоногийн дараа.']].map(([t, d], i) => `<div class="st4"><span class="n">${num(i + 1)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div></section>
  <footer class="foot"><b>Mathlab</b><span>3–12-р анги · Монгол улсын ЕБС-ийн математикийн хөтөлбөр, Cambridge-тэй ойролцоо харгалзаатай</span><span>Өгөгдөл зөвхөн энэ төхөөрөмж дээр хадгалагдана.</span><a href="arga-zui.html">Арга зүй</a><a href="privacy.html">Нууцлал</a></footer><p class="sm mut" style="max-width:760px;margin:12px auto">${PRIV}</p>`;
  // A grade chip shows that grade's page to a visitor: memory only (mem.mapG), nothing is saved, no profile is made.
  act.lg = b => { const g = +b.dataset.g; if (!MP.GRADES.includes(g)) return; mem.mapG = g; go('path'); };
};

/* ================= НЭВТРЭХ ================= */
const back = '<p class="lks"><a href="#home">← Нүүр хуудас</a></p>';
/* Google sign-in: api/auth.js checks the Google ID token (audience, issuer, expiry, verified e-mail) and whether the e-mail
   is in ADMIN_EMAILS. Nothing else happens on a server: roles and data stay on this device. Without a client id the box stays hidden. */
const gBox = (t, d) => `<div class="card gbox" id="gbox" hidden><div><b>Gmail-ээр ${t}</b><p class="sm mut">${d || 'Google бүртгэлээрээ нэг товшоод нэвтэрнэ. PIN санах шаардлагагүй.'}</p></div><div class="gbtn" id="gbtn"></div></div>`;
function gMount(cb, text) { const el = $('#gbtn'); if (!el || !MP.GA) return Promise.resolve(false);
  return MP.GA.mount(el, (e, g) => { if (e) return toast('Gmail-ээр нэвтэрч чадсангүй. Дахин оролдоно уу.'); cb(g); }, text).then(ok => { const b = $('#gbox'); if (ok && b) b.hidden = false; return ok; }); }
V['in-student'] = function () {
  const ps = Object.values(st.profs).sort((a, b) => a.name.localeCompare(b.name));
  app.innerHTML = `${back}<h1>Сурагч нэвтрэх</h1><p class="lead">Нэрээ сонго. Анх удаа бол «Шинэ сурагч» дар.</p>
  <div class="who-grid">${ps.map(p => `<button class="who-c" data-a="pick" data-id="${esc(p.id)}"><span class="who-i">${petMini(p)}</span><b>${esc(p.name)}</b><span class="sm mut">${num(p.gr)}-р анги ${p.pin ? ico('lock', 'sm-ic') : ''}</span></button>`).join('')}
  <button class="who-c new" data-a="new"><span class="who-i">${ico('plus')}</span><b>Шинэ сурагч</b><span class="sm mut">бүртгүүлэх</span></button></div><div id="reg"></div>`;
  $('.lead').insertAdjacentHTML('afterend', gBox('нэвтрэх, бүртгүүлэх'));
  // Students: only Google's opaque account id (sub) is kept; the e-mail and Google name are neither stored nor shown.
  gMount(g => { const p = Object.values(st.profs).find(x => x.g === g.sub); if (p) return login('student', p.id);
    $('#reg').innerHTML = `<div class="card" style="margin-top:20px;max-width:620px"><h2>Шинэ сурагч</h2><p class="sm">Таны Google бүртгэл энэ сурагчтай холбогдоно. Имэйл хаяг хадгалахгүй, зөвхөн Google дугаарыг (имэйл биш) санана. Дараа нь энэ товчоор шууд нэвтэрнэ.</p>${profForm('Бүртгүүлээд эхлэх')}</div>`;
    bindProf(p => { p.g = g.sub; save(); login('student', p.id); }); $('#pn').focus(); $('#reg').scrollIntoView({ behavior: 'smooth' }); });
  act.pick = b => { const p = st.profs[b.dataset.id]; if (!p) return; if (!p.pin) return login('student', p.id); pinPad(`${esc(p.name)}, PIN-ээ оруул`, '', async (v, h) => h === p.pin ? (login('student', p.id), true) : false); };
  act.new = () => { $('#reg').innerHTML = `<div class="card" style="margin-top:20px;max-width:620px"><h2>Шинэ сурагч</h2>${profForm('Бүртгүүлээд эхлэх')}</div>`; bindProf(p => login('student', p.id)); $('#pn').focus(); };
  if (!ps.length) act.new();
};
V['in-parent'] = function () {
  const ps = Object.values(st.profs).sort((a, b) => a.name.localeCompare(b.name));
  app.innerHTML = `${back}<h1>Эцэг эх нэвтрэх</h1><p class="lead">Хүүхдээ сонго. Анх удаа бол хүүхдийнхээ эцэг эхийн PIN-ийг үүсгэнэ.</p>
  ${ps.length ? `<div class="who-grid">${ps.map(p => `<button class="who-c" data-a="pick" data-id="${esc(p.id)}"><span class="who-i">${petMini(p)}</span><b>${esc(p.name)}</b><span class="sm mut">${num(p.gr)}-р анги · ${p.ppin ? 'PIN бий' : 'PIN үүсгэнэ'}</span></button>`).join('')}</div>` : '<div class="card"><p>Одоогоор бүртгэлтэй сурагч алга. Хүүхэд тань эхлээд «Сурагч» хэсгээр бүртгүүлнэ.</p><a class="btn" href="#in-student">Сурагч бүртгэх</a></div>'}`;
  act.pick = b => { const p = st.profs[b.dataset.id]; if (!p) return; if (!p.ppin) return newPin(`${esc(p.name)}-ийн эцэг эхийн PIN үүсгэх`, h => { p.ppin = h; save(); login('parent', p.id); });
    pinPad('Эцэг эхийн PIN', esc(p.name), async (v, h) => h === p.ppin ? (login('parent', p.id), true) : false); };
};
/* Admin approval for an action (teacher creation, wipe, full export, delete). Google mode: an ADMIN_EMAILS account signs
   in again (sub must match the admin session when one is given); PIN mode: the admin PIN. A device-local convenience lock. */
const LOCKNOTE = 'Энэ нь зөвхөн энэ төхөөрөмж дээрх түгжээ: ах дүү, ангийнхан бие биеийн хэсэгт санамсаргүй орохоос сэргийлнэ. Сервер өгөгдлийг хамгаалдаггүй тул төхөөрөмжийг гартаа барьсан, техникийн мэдлэгтэй хүнээс хамгаалахгүй.';
function adminCheck(why, cb, sub) {
  if (gOn()) { const d = dialog(`<h2>Админы баталгаажуулалт</h2><p>${why}</p><p class="sm mut">Админ эрхтэй Gmail-ээр дахин нэвтэрнэ үү.</p><div class="gbtn" id="ragb"></div><div class="row"><button class="btn lt" data-d="x">Болих</button></div>`, { x: () => { } });
    MP.GA.mount(d.querySelector('#ragb'), (e, g) => { if (e) return toast('Gmail-ээр нэвтэрч чадсангүй. Дахин оролдоно уу.');
      if (!g.admin || (sub && g.sub !== sub)) return toast('Энэ Gmail-д админ эрх олгогдоогүй байна.');
      mem.gv = { sub: g.sub, admin: true }; d.remove(); cb(g); }).then(ok => { if (!ok) toast('Google нэвтрэлт ачаалагдсангүй. Интернэт холболтоо шалгана уу.'); });
    return; }
  if (!st.auth.admin) return toast('Энэ төхөөрөмж дээр админ алга. Үүнийг зөвхөн админ хийнэ.');
  pinPad('Админы PIN', why, async (v, h) => h === st.auth.admin ? (cb(), true) : false);
}
// Re-authenticate the signed-in admin right before a destructive or data-leaving action.
const reauth = (why, cb) => adminCheck(why, cb, st.sess && st.sess.via === 'g' ? st.sess.sub : null);
V['in-teacher'] = function () {
  const ts = st.auth.teachers;
  app.innerHTML = `${back}<h1>Багш нэвтрэх</h1><p class="lead">${ts.length ? 'Нэрээ сонгоод PIN-ээ оруул.' : 'Энэ төхөөрөмж дээр багшийн бүртгэл алга.'} Шинэ багшийн бүртгэлийг зөвхөн админ зөвшөөрнө.</p>
  <div class="who-grid">${ts.map(t => `<button class="who-c" data-a="pick" data-id="${esc(t.id)}"><span class="who-i">${ico('teacher')}</span><b>${esc(t.name)}</b><span class="sm mut">багш</span></button>`).join('')}<button class="who-c new" data-a="new"><span class="who-i">${ico('plus')}</span><b>Шинэ багш</b><span class="sm mut">админы зөвшөөрлөөр</span></button></div>
  <div id="reg"></div>`;
  $('.lead').insertAdjacentHTML('afterend', gBox('нэвтрэх', 'Google бүртгэлээрээ нэвтэрнэ. Анх удаа бол админ зөвшөөрснөөр багшийн бүртгэл үүснэ.'));
  const mk = g => { const t = { id: 't' + Date.now().toString(36), name: (g.name || g.email.split('@')[0]).slice(0, 30), g: g.sub, gmail: g.email }; st.auth.teachers.push(t); save(); mem.gv = { sub: g.sub, admin: !!g.admin }; login('teacher', null, { tid: t.id, name: t.name, via: 'g' }); };
  gMount(g => { const t = ts.find(x => x.g === g.sub); if (t) { mem.gv = { sub: g.sub, admin: !!g.admin }; return login('teacher', null, { tid: t.id, name: t.name, via: 'g' }); }
    if (g.admin) return mk(g);
    adminCheck('Энэ Gmail-ийг багшаар бүртгэхэд админы зөвшөөрөл хэрэгтэй.', () => mk(g)); });
  const form = () => { $('#reg').innerHTML = `<form id="tf" class="card form" style="margin-top:20px;max-width:520px"><h2>Багшийн бүртгэл</h2><label class="f">Нэр <input id="tn" maxlength="30" required autocomplete="off" placeholder="жишээ нь Сараа багш"></label><button class="btn" type="submit">PIN үүсгэх</button></form>`;
    $('#tf').addEventListener('submit', e => { e.preventDefault(); const n = $('#tn').value.trim(); if (!n) return; newPin('Багшийн PIN үүсгэх', h => { const t = { id: 't' + Date.now().toString(36), name: n.slice(0, 30), pin: h }; st.auth.teachers.push(t); save(); login('teacher', null, { tid: t.id, name: t.name, via: 'pin' }); }); }); $('#tn').focus(); };
  act.pick = b => { const t = ts.find(x => x.id === b.dataset.id); if (!t) return; if (!t.pin) return toast('Энэ багш Gmail-ээр нэвтэрнэ.'); pinPad(`${esc(t.name)}, PIN-ээ оруул`, '', async (v, h) => h === t.pin ? (login('teacher', null, { tid: t.id, name: t.name, via: 'pin' }), true) : false); };
  act.new = () => adminCheck('Шинэ багш бүртгэхэд админы зөвшөөрөл хэрэгтэй.', () => form());
};
// Without Google: an admin PIN may be created only on a fresh device (no student, no teacher yet). Elsewhere the first
// child to tap the button would become admin (CTO H2).
const canNewAdmin = () => !gOn() && !st.auth.admin && !Object.keys(st.profs).length && !st.auth.teachers.length;
// A device with students but no admin (installs from before Step 4): the first admin may be created by someone who
// re-enters an existing teacher PIN, or a parent PIN that already existed when the app started (ppin0). Still a
// device-local lock: a parent PIN set in one visit counts after the app is reopened.
// On a device with any teacher only teacher PINs count (a child can set a parent PIN); parent PINs that existed at app
// start count only on a device without teachers (a home device).
const claimPins = () => (st.auth.teachers.length ? st.auth.teachers.map(t => t.pin) : Object.values(st.profs).map(p => p.ppin).filter(h => ppin0.has(h))).filter(h => typeof h === 'string' && h);
// With adm:false a teacher registered through Google has no PIN, so they would have no path to the first admin. Their
// sealed Google session (an existing PIN-less teacher record) counts like a teacher PIN, after a fresh Google sign-in of
// the same account in V['in-admin']. A PIN teacher always re-enters the PIN: an open teacher tab is not enough.
const gTeacher = () => { if (role() !== 'teacher' || !st.sess || st.sess.via !== 'g') return null;
  const t = st.auth.teachers.find(x => x.id === st.sess.tid); return t && !t.pin && typeof t.g === 'string' && t.g ? t : null; };
const canClaimAdmin = () => !gOn() && !st.auth.admin && !canNewAdmin() && (!!gTeacher() || claimPins().length > 0);
V['in-admin'] = function () {
  const pending = MP.GA && MP.GA.on === null, G = gOn(), gt = !G && !pending && !st.auth.admin && canClaimAdmin() ? gTeacher() : null;
  const msg = pending ? 'Тохиргоог шалгаж байна…' : G ? 'Энэ сайтад админ эрхийг Google-ээр шалгана: админаар тохируулсан Gmail-ээр нэвтэрнэ үү. Энд админы PIN ашиглахгүй.'
    : st.auth.admin ? 'Админы PIN-ээ оруулна уу.' : canNewAdmin() ? 'Энэ төхөөрөмж шинэ байна. Админы PIN-ийг үүсгэнэ үү. Админ сурагч, багшийн бүртгэл, PIN, тохиргоо, өгөгдлийг удирдана.'
    : canClaimAdmin() ? (gt ? 'Энэ төхөөрөмж дээр админ алга. Та Google-ээр нэвтэрсэн багш: Google-ээр дахин баталгаажуулбал админы PIN үүсгэж болно.' : st.auth.teachers.length ? 'Энэ төхөөрөмж дээр админ алга. Бүртгэлтэй багшийн PIN-ээ оруулбал админы PIN үүсгэж болно.' : 'Энэ төхөөрөмж дээр админ алга. Өмнө нь тавьсан эцэг эхийн PIN-ээ оруулбал админы PIN үүсгэж болно.')
    : 'Энэ төхөөрөмж дээр админ үүсгэх боломжгүй.';
  const btn = pending || G ? '' : st.auth.admin ? 'PIN оруулах' : canNewAdmin() ? 'Админы PIN үүсгэх' : canClaimAdmin() ? (gt ? '' : st.auth.teachers.length ? 'Багшийн PIN оруулах' : 'Эцэг эхийн PIN оруулах') : '';
  app.innerHTML = `${back}<h1>Админ</h1><div class="card" style="max-width:620px"><p>${msg}</p><p class="sm mut">${LOCKNOTE}</p>${G || gt ? '<div class="gbtn" id="gbtn"></div>' : ''}${btn ? `<button class="btn" data-a="go">${btn}</button>` : ''}</div>`;
  const mkAdmin = () => newPin('Админы PIN үүсгэх', h => { if (gOn() || st.auth.admin) return; st.auth.admin = h; save(); login('admin', null, { via: 'pin' }); });
  act.go = () => { if (gOn()) return; if (st.auth.admin) return pinPad('Админы PIN', '', async (v, h) => h === st.auth.admin ? (login('admin', null, { via: 'pin' }), true) : false);
    if (canNewAdmin()) return mkAdmin();
    if (canClaimAdmin() && claimPins().length) pinPad(st.auth.teachers.length ? 'Багшийн PIN' : 'Эцэг эхийн PIN', 'Энэ төхөөрөмж дээр өмнө нь тавьсан PIN', async (v, h) => { if (!canClaimAdmin() || !claimPins().includes(h)) return false; mkAdmin(); return true; }); };
  if (G) MP.GA.mount($('#gbtn'), (e, g) => { if (e) return toast('Gmail-ээр нэвтэрч чадсангүй. Дахин оролдоно уу.');
    if (!g.admin) return toast('Энэ Gmail-д админ эрх олгогдоогүй байна.'); mem.gv = { sub: g.sub, admin: true }; login('admin', null, { via: 'g', sub: g.sub }); })
    .then(ok => { if (!ok) toast('Google нэвтрэлт ачаалагдсангүй. Интернэт холболтоо шалгана уу.'); });
  else if (gt) MP.GA.mount($('#gbtn'), (e, g) => { if (e) return toast('Gmail-ээр нэвтэрч чадсангүй. Дахин оролдоно уу.');
    const t = gTeacher(); if (!t || !canClaimAdmin() || !g || g.sub !== t.g) return toast('Энэ Gmail нь нэвтэрсэн багшийнх биш байна.'); mkAdmin(); })
    .then(ok => { if (!ok) toast('Google нэвтрэлт ачаалагдсангүй. Интернэт холболтоо шалгана уу.'); });
  else if (!pending && st.auth.admin) act.go();
};

/* ================= СУРАГЧИЙН НҮҮР ================= */
/* ---------- Step 9: finish line, weekly minutes, active weeks (no monthly goal, no streak, nothing is ever "lost") ---------- */
// What the home card, the practice bar and the parent card show: today's line (grades 3-6) or this week's minutes (7-12).
function goalInfo(p) {
  const ln = E.line(p), w = E.weekAct(p);
  if (ln) return { n: ln.n, T: ln.T, pct: ln.pct, unit: '', head: 'Өнөөдрийн зорилго', done: ln.done, aria: 'Өнөөдөр ' + fmtN(ln.n) + ' / ' + fmtN(ln.T) + ' бодлого',
    txt: ln.done ? 'Өнөөдрийн даалгавар биеллээ. Хүсвэл үргэлжлүүлж болно, хүсэхгүй бол амарч болно.' : 'Өнөөдөр ' + fmtN(ln.n) + ' бодлого бодлоо. Зорилго хүртэл ' + fmtN(ln.left) + ' үлдлээ.' };
  const T = E.wkGoal(p), done = w.min >= T;
  return { n: w.min, T, pct: E.minPct(p), unit: ' мин', head: 'Энэ долоо хоногийн минут', done, aria: 'Энэ долоо хоногт ' + fmtN(w.min) + ' / ' + fmtN(T) + ' минут',
    txt: done ? 'Энэ долоо хоногийн минутын зорилгодоо хүрлээ.' : 'Энэ долоо хоногт ' + fmtN(w.min) + ' минут бодлоо. Зорилго ' + fmtN(T) + ' минут.' };
}
function goalRing(g, mini) { const R = 52, C = 2 * Math.PI * R; if (mini) return '<svg class="ring" viewBox="0 0 130 130" aria-hidden="true"><circle cx="65" cy="65" r="' + num(R) + '" class="rg-b"/><circle cx="65" cy="65" r="' + num(R) + '" class="rg-f" stroke-dasharray="' + C * g.pct + ' ' + num(C) + '" transform="rotate(-90 65 65)"/></svg>'; return '<svg class="ring" viewBox="0 0 130 130" role="img" aria-label="' + esc(g.aria) + '"><circle cx="65" cy="65" r="' + num(R) + '" class="rg-b"/><circle cx="65" cy="65" r="' + num(R) + '" class="rg-f" stroke-dasharray="' + C * g.pct + ' ' + num(C) + '" transform="rotate(-90 65 65)"/><text x="65" y="62" text-anchor="middle" class="rg-n">' + fmtN(g.n) + '</text><text x="65" y="82" text-anchor="middle" class="rg-t">/ ' + fmtN(g.T) + esc(g.unit) + '</text></svg>'; }
// Count of active weeks and the rule, said once and plainly (the week's own progress is shown only on the journey screen).
function weekLine(p) { return 'Идэвхтэй долоо хоногууд: <b>' + fmtN(E.activeWeeks(p)) + '</b>. Идэвхтэй долоо хоног: ' + fmtN(E.RULES.awDays) + ' өдөр бодож, ' + fmtN(E.RULES.awUps) + ' сэдэвт ахисан долоо хоног.'; }// Home header goal: one chip. Today's line (3-6) or this week's minutes (7-12); when the line is reached the chip says so calmly.
// Active-week text (count, rule, list) lives only on the journey screen.
function goalChip(p) { const g = goalInfo(p); return '<a class="gchip" href="#month">' + goalRing(g, true) + '<span><b>' + fmtN(g.n) + ' / ' + fmtN(g.T) + esc(g.unit) + '</b><small>' + esc(g.done && !g.unit ? 'Өнөөдрийн даалгавар биеллээ' : g.head) + '</small></span></a>'; }
function goalCard(p) { const g = goalInfo(p); return '<a class="card month-c" href="#month">' + goalRing(g) + '<div><h3>' + esc(g.head) + '</h3><p>' + esc(g.txt) + '</p><p class="sm mut">' + weekLine(p) + '</p></div></a>'; }
// Teacher board cell: today's line (3-6) or weekly minutes (7-12), plus the active-week count.
function goalCell(p) { const g = goalInfo(p); return fmtN(g.n) + ' <span class="sm mut">/ ' + fmtN(g.T) + (g.unit ? ' мин энэ 7 хоног' : ' өнөөдөр') + '</span><br><span class="sm mut">идэвхтэй ' + fmtN(E.activeWeeks(p)) + ' долоо хоног</span>'; }
// Grades 7-12 choose their own weekly minutes and whether games exist for them; a parent or teacher can switch games off (p.goff).
function setCard(p) {
  if (young(p)) return '';
  const off = p.goff === true; return '<div class="card"><h3>Миний тохиргоо</h3><p class="sm" id="wglab">Долоо хоногт хэдэн минут бодох вэ? Хүссэн үедээ өөрчилж болно.</p><div class="row" role="group" aria-labelledby="wglab">'
    + E.wkOpts(p).map(m => '<button class="chip" data-a="wg" data-m="' + num(m) + '" aria-pressed="' + (E.wkGoal(p) === m) + '">' + num(m) + ' мин</button>').join('') + '</div>'
    + (off ? '<p class="sm mut" style="margin-top:12px">Тоглоомыг эцэг эх эсвэл багш хаасан байна.</p>' : '<p class="sm" style="margin-top:12px">Тоглоом: хүсвэл асааж болно. Нэг тоглоом ★ ' + fmtN(E.RULES.teen) + '.</p><button class="chip" data-a="gon" aria-pressed="' + (p.gon === true) + '">' + (p.gon === true ? 'Тоглоом асаалттай' : 'Тоглоом унтраалттай') + '</button>') + '</div>';
}
// Kind message when a game cannot start (never a warning, always a next step).
function gameMsg(why) { return why === 'cap' ? 'Өнөөдөр ' + E.RULES.playCap + ' тоглоом тоглолоо. Маргааш дахин тоглоно, эсвэл дасгал хийж болно.' : why === 'pts' ? 'Тоглоомд зориулсан оноо нэмэгдэхээр дахин тоглоно.' : 'Тоглоом одоогоор хаалттай байна.'; }
// Parent / teacher switch: games off for this child.
function gamesCard(p) { const off = p.goff === true; return '<div class="card"><h3>Тоглоом</h3><p class="sm">' + (off ? esc(p.name) + ' одоогоор тоглоом харахгүй.' : young(p) ? 'Тамагочийн өрөөнд оноогоор тоглодог тоглоомууд.' : 'Сурагч өөрөө асаавал л харагдана.') + '</p><button class="btn o" data-a="gsw" aria-pressed="' + (off ? 'true' : 'false') + '">' + (off ? 'Тоглоомыг нээх' : 'Тоглоомыг хаах') + '</button></div>'; }
// The student's next step, shared by the home hero and the grade page: the same target (p.cur, else the engine's next
// step), the same words and the same numbers (E.need). Grades 7-12 get plainer words (secondary teacher, §2).
const unitLbl = (p, id) => { const k = MP.sk(id); if (!k) return ''; const i = unitsOf(MP.Year.plan(p.gr).L).findIndex(u => u.ks.some(([x]) => x.id === k.id)); return i >= 0 ? 'Бүлэг ' + (i + 1) : k.el ? 'Заавал биш' : k.gr < p.gr ? 'Суурь' : k.gr > p.gr ? 'Урагшлах' : ''; };
function gNext(p) {
  const tn = !young(p), cont = tn ? 'Үргэлжлүүлэх' : 'Үргэлжлүүлье', dg = p.diags[p.diags.length - 1];
  if (p.dg) return { lbl: 'Оношилгоо', h: 'Оношилгоо дуусаагүй байна', say: 'Зогссон газраасаа үргэлжлүүлнэ.', btn: cont, a: 'go', v: 'diag' };
  if (!dg && !p.cur) return { lbl: 'Эхлээд', h: 'Богино оношилгоо', say: 'Хаанаас эхлэхийг олох 1–2 бодлого. Энэ бол шалгалт биш.', btn: 'Оношилгоо эхлэх', a: 'go', v: 'diag' };
  const t = p.cur ? MP.sk(p.cur) : E.nextSteps(p, 1)[0];
  if (!t) return { lbl: 'Дараагийнх', h: 'Ангийнхаа бүх сэдвийг эзэмшлээ!', say: 'Сорилт эсвэл давтлага хийж болно.', btn: 'Сорилт', a: 'go', v: 'challenge' };
  const l = E.mlevel(p, t.id), nd = E.need(p, t.id), to = nd.next === 'ok' ? 'Чадварлаг' : MP.LV[nd.next] + ' шат', u = unitLbl(p, t.id);
  // A topic the child has not met yet starts with its short «Ойлгоё» lesson (offered, the lesson can be closed).
  const fresh = !!LES[t.id] && E.lessonNew(p, t.id);
  const say = fresh ? 'Шинэ сэдэв. Эхлээд ' + LES[t.id].steps.length + ' алхамтай «Ойлгоё» хичээл.' : l >= 3 ? 'Давтаж бататгана.'
    : nd.next && nd.need ? (tn ? to + ' хүртэл ' + nd.need + ' цэвэр бодлого дутуу.' : nd.need + ' бодлогыг өөрөө зөв бодвол ' + to + ' болно.') : 'Хялбар шатнаас эхэлнэ.';
  return { t, lbl: 'Дараагийнх' + (u ? ' · ' + u : ''), h: t.t, say, fresh, btn: fresh ? 'Эхэлье' : cont, a: fresh ? 'les' : 'learn', v: t.id };
}
// The card for that step: label, topic, level mark, one sentence, the one green button and a quiet «Ойлгоё».
const nextCardHTML = (p, n, cls) => '<section class="' + esc(cls) + ' card" aria-labelledby="g-nx"><p class="lbl">' + esc(n.lbl) + '</p><h2 id="g-nx">' + esc(n.h) + '</h2>'
  + (n.t ? '<p class="g-lv">' + mch(p, n.t.id) + '</p>' : '') + '<p class="meta" id="g-say">' + esc(n.say) + '</p>'
  + '<button class="btn pri blk" data-a="' + esc(n.a) + '" ' + (n.a === 'go' ? 'data-h' : 'data-id') + '="' + esc(n.v) + '">' + esc(n.btn) + ' ' + ico('right') + '</button>'
  + (n.t && !n.fresh ? '<button class="btn o blk" data-a="les" data-id="' + esc(n.t.id) + '">' + ico('eye') + ' Ойлгоё</button>' : '') + '</section>';
/* Student home (redesign 01-home): greeting with today's goal, one hero card with the next step (gNext, the grade page's
   own logic), quiet second actions, the mixed-review card when open, the last few topics with their level marks, then the
   pet (grades 3-6 only). Grades 7-12: no pet on home (the room stays in the menu), denser cards, plainer words. */
function studentHome() {
  const p = pr(), r = p.diags[p.diags.length - 1], due = E.due(p), sig = E.signals(p), yg = young(p), n = gNext(p);
  const more = r && !p.dg ? '<div class="h-more">' + (due.length ? '<button class="btn o" data-a="go" data-h="review">Давтлага (' + num(due.length) + ')</button>' : '') + '<button class="btn lt" data-a="go" data-h="challenge">Сорилт</button><a class="btn lt" href="#path">Сэдвээ сонгох</a></div>' : '';
  // Recent topics: the last practised skills (newest first, not the hero's), each with its level mark; a tap continues it.
  const seen = new Set(n.t ? [n.t.id] : []), rec = [];
  for (let i = p.log.length - 1; i >= 0 && rec.length < 4; i--) { const l = p.log[i], k = l && l.m !== 'd' && l.m !== 'f' ? MP.sk(l.id) : null; if (!k || seen.has(k.id)) continue; seen.add(k.id); rec.push(k); }
  const recent = rec.length ? '<section class="h-rec" aria-labelledby="h-rh"><h2 class="lbl" id="h-rh">Сүүлд бодсон</h2><ul>' + rec.map(k => '<li><button class="h-ri" type="button" data-a="learn" data-id="' + esc(k.id) + '"><span class="h-rt">' + esc(k.t) + '</span>' + mch(p, k.id) + '</button></li>').join('') + '</ul></section>' : '';
  const Yp = MP.Year.plan(p.gr), gp = E.gradeProg(p), mc = mCount(p, Yp);
  const yc = `<a class="card yr-c" href="#path"><p class="sm mut">${num(p.gr)}-р ангийн хөтөлбөр · ${Yp.cur >= 0 ? 'ангид одоо: <b>' + esc(Yp.L[Yp.cur].t) + '</b>' : 'хичээлийн жил эхлээгүй'}</p>${yearLine(p, Yp)}<p class="sm">${num(Yp.L.length)} сэдвээс <b>${num(Yp.cur + 1)}</b> нь ангид үзэгдсэн. Ахиц <b>${num(gp.pct)}%</b>: Чадварлаг ${num(gp.prof)}, Эзэмшсэн ${num(gp.mast)}${gp.dp ? ', оношилгоогоор ' + num(gp.dp) : ''}.</p>${mc.html}</a>`;
  const pet = !yg ? '' : (p.pet ? (Pet.fix(p.pet), `<a class="card buddy pet-row" href="#buddy"><span class="pr-pet">${Pet.view(p.pet, { state: Pet.hLook(p.pet, hCtx(p)) || Pet.mood(p.pet, p.last), grade: p.gr, context: 'avatar' })}</span><span class="pr-t"><b>${esc(p.pet.name)}</b><span class="row"><span class="tag l">${Pet.stageName(p.pet)}</span>${PT(p.pts)}</span><span class="sm">${num(p.pet.food) ? `<b>${num(p.pet.food)}</b> ${/* sink-ok: pet kind table */ Pet.KINDS[p.pet.kind].food} хүлээж байна` : 'Бодлого бодоод амттан цуглуул'}</span>${Pet.hOn(p.gr, p.hoff === true) ? Pet.meterHTML(Pet.hg(p.pet)) : ''}</span></a>`)
      : `<a class="card buddy adopt" href="#buddy"><div class="pets sm4">${['robot', 'hiimori', 'botgo', 'irves'].map(k => Pet.view(k, { stage: 2, context: 'list' })).join('')}</div><h3>Өөрийн тамагочиг сонго!</h3><p class="sm">Робот, хийморийн хүлэг, ботго, унага, хурга, ирвэс. Зөв бодсон бодлого бүр түүнийг өсгөнө.</p></a>`);
  const sky = (!young(p) ? `<a class="card buddy sky" href="#stars"><div class="fig stars-box" id="sbox"></div><div class="row sp"><b>${Stars.title(Object.values(p.sk).filter(s => s.st === 'mast').length)}</b><span class="sm">${Object.values(p.sk).filter(s => s.st === 'mast').length} од асчээ</span></div></a>` : '');
  if (r && !p.dg) settleMix(p); // a run left open on an earlier day is judged first (see settleMix)
  const mx = r && !p.dg ? E.challengeAvail(p) : null;
  const mixC = mx && mx.ok ? `<div class="card mix-c"><h3>Холимог давтлага</h3><p>${num(mx.size / E.RULES.mixPer)} сэдвээс тус бүр ${num(E.RULES.mixPer)} бодлого, холилдож гарна. Цаг хэмжихгүй, зөвлөгөөгүй, эхний хариу тооцогдоно. Сэдвийн ${num(E.RULES.mixPer)} бодлогыг бүгдийг нь зөв бодвол Эзэмшсэн болно.</p><button class="btn o" data-a="go" data-h="mix">${esc(mx.resume ? 'Үргэлжлүүлэх' : 'Эхлэх')}</button></div>` : '';
  app.innerHTML = `<div class="dash home2${yg ? '' : ' teen'}"><div class="dash-l"><div class="home-h"><h1>Сайн уу, ${esc(p.name)}!</h1>${goalChip(p)}</div>
    ${sig.includes('away') ? '<p class="card y">Буцаад ирсэнд баяртай байна! Эхлээд богино давтлагаар сэргээе.</p>' : ''}${nextCardHTML(p, n, 'h-next')}${more}${mixC}${recent}${yg ? pet : ''}</div>
    <div class="dash-r">${yc}${yg ? '' : sky}${setCard(p)}${r ? '<p class="lks"><a href="#result">Оношилгооны дүгнэлт</a><a href="#path">Анги</a></p>' : ''}</div></div>`;
  act.les = b => { if (!MP.sk(b.dataset.id)) return; E.start(p, b.dataset.id); save(); mem.it = null; mem.lesson = { id: b.dataset.id, k: null, back: 'home' }; go('learn'); };
  act.go = b => go(b.dataset.h);
  act.wg = b => { const m = +b.dataset.m; if (!E.wkOpts(p).includes(m)) return; p.wg = m; save(); studentHome(); };
  act.gon = () => { p.gon = p.gon !== true; save(); studentHome(); };
  act.learn = b => { E.start(p, b.dataset.id); save(); mem.it = null; go('learn'); };
  const sb = $('#sbox'); if (sb) { const draw = () => { sb.innerHTML = Stars.svg(p, sb.clientWidth || 300, sb.clientHeight || 220); }; const ro = new ResizeObserver(draw); ro.observe(sb); (mem.ros = mem.ros || []).push(ro); }
}

/* ---------- бодлого зурах, хариу унших, алхамтай бодолт ---------- */
/* Accessible name of a problem figure; the stub DOM of the tests has no <template>, so fall back to a plain label. */
const figLabel = fig => { try { return (Tu.figText(fig) || 'Бодлогын зураг').replace(/\s*\n+\s*/g, '. '); } catch (e) { return 'Бодлогын зураг'; } };
/* ---------- answer pad (Step 7) ----------
   iPhone's decimal keypad has no «−» and no «/», so numeric items show an on-screen pad on touch devices (and on request
   elsewhere). Keys come from MP.padSpec(item), edits from MP.padPress(text, key). The input stays a normal text field
   (inputmode text + pattern) so a hardware or system keyboard always works; only padSync() sets inputmode none, and only
   while the pad is visible. Markup is built by concatenation of constants and numbers: no stored or typed text reaches it. */
const padOn = () => { if (mem.pad === undefined) { let c = false; try { c = !!matchMedia('(pointer: coarse)').matches; } catch (e) { } mem.pad = c; } return mem.pad; };
const PAD_T = ['Тоон самбар гаргах', 'Самбар нуух, гараар бичих'];
const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function padHTML(p) {
  const sp = MP.padSpec(p), on = padOn(), off = '<span class="apk off" aria-hidden="true"></span>';
  const keyBtn = (k, txt, aria, cls) => '<button type="button" class="apk' + (cls ? ' ' + esc(cls) : '') + '" data-pk="' + esc(k) + '" aria-label="' + esc(aria) + '" tabindex="-1">' + esc(txt) + '</button>';
  const D = n => keyBtn(String(n), String(n), 'Тоо ' + n);
  const keys = [D(7), D(8), D(9), keyBtn('back', 'Арилгах', 'Арилгах', 'fn tx'),
    D(4), D(5), D(6), sp.neg ? keyBtn('neg', '−', 'Хасах (−) тэмдэг: тэмдэг солих', 'fn') : off,
    D(1), D(2), D(3), sp.dec ? keyBtn('dec', ',', 'Аравтын таслал', 'fn') : off,
    D(0), sp.slash ? (p.type === 'frac' ? keyBtn('slash', 'Хуваарь ↓', 'Хуваарь руу шилжих: хүртвэрийн доорх нүд', 'fn tx') : keyBtn('slash', '/', 'Бутархайн зураас /', 'fn')) : off, sp.space ? keyBtn('sp', 'Зай', 'Зай: холимог бутархайн бүхэл ба бутархай хэсгийг ялгана', 'fn tx') : off,
    sp.n > 1 ? keyBtn('go', 'Дараах', 'Дараагийн нүд', 'go tx') : off]; // one field: the yellow «Шалгах» below is the only submit (Enter still submits)
  return '<div class="apad" role="group" aria-label="Тооны самбар"' + (on ? '' : ' hidden') + '>'
    + keys.join('') + '</div>'
    + '<button type="button" class="lnk apad-t" data-pk="tg">' + esc(PAD_T[on ? 1 : 0]) + '</button>';
}
function ansHTML(p) {
  const fr = p.type === 'frac', unit = p.unit ? '<span class="u">' + esc(p.unit) + '</span>' : '';
  const inp = (lab, ph, i, stk) => '<input class="in"' + (stk ? ' data-fr="1"' : '') + (i === undefined ? '' : ' data-i="' + num(i) + '"') + ' inputmode="text" pattern="[0-9−+.,/ \\-]*" enterkeyhint="done" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="' + esc(lab) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>';
  if (p.type === 'fields') return '<div class="ans">' + p.fs.map((f, i) => '<label class="fl"><span>' + /* sink-ok: f.l is generator-authored markup, never stored data */ (f.l || '') + ' =</span>' + inp(MP.strip(f.l || 'хариу'), '', i) + '</label>').join('') + unit + '</div>' + padHTML(p);
  if (fr) return '<div class="ans frs"><span class="frw">' + inp('Хариу: хүртвэр, хуваарь', '3/4 эсвэл 1 1/2', undefined, true) + '<span class="frv" aria-hidden="true"></span></span>' + unit + '</div><p class="sm mut hint-in">Бутархайг 3/4, холимог бутархайг 1 1/2 гэж бичнэ.</p>' + padHTML(p);
  return '<div class="ans">' + inp('Хариу', fr ? '3/4 эсвэл 1 1/2' : 'Хариу') + unit + '</div>' + (fr ? '<p class="sm mut hint-in">Бутархайг 3/4, холимог бутархайг 1 1/2 гэж бичнэ.</p>' : '') + padHTML(p);
}
let padFld = null, padAt = 'n'; // padAt: which box of a stacked fraction the pad edits ('n' numerator, 'd' denominator)
const fracSplit = v => { const i = v.indexOf('/'); return { left: i < 0 ? v : v.slice(0, i), den: i < 0 ? '' : v.slice(i + 1), has: i >= 0 }; };
// The stacked view mirrors the text field (whole part, numerator over denominator); built with textContent only.
function padShow() { app.querySelectorAll('.frw').forEach(w => { if (!w.querySelector) return; const fld = w.querySelector('input.in'), v = w.querySelector('.frv'); if (!fld || !v) return; const t = fracSplit(fld.value), parts = t.left.split(' '), mk = (c, x) => { const e = document.createElement('span'); e.className = c; e.textContent = x; return e; }, st = document.createElement('span'); st.className = 'frk'; const nu = mk(padAt === 'n' || !t.has ? 'on' : '', parts[parts.length - 1]); st.append(nu, document.createElement('i'), mk(padAt === 'd' && t.has ? 'on' : '', t.den)); v.textContent = ''; if (parts.length > 1) v.append(mk('frwh', parts[0])); v.append(st); }); }
// Pad edit of a stacked fraction: digits go to the active box, «Хуваарь ↓» / «Хүртвэр ↑» moves between boxes, backspace on an empty denominator returns to the numerator.
function fracPress(v, k) { const t = fracSplit(v); if (!t.has) padAt = 'n';
  if (k === 'slash') { if (padAt === 'd') { padAt = 'n'; return v; } if (/\d$/.test(t.left)) { padAt = 'd'; return t.left + '/' + t.den; } return v; }
  if (padAt === 'd' && t.has) { if (k === 'back') { if (t.den) return t.left + '/' + t.den.slice(0, -1); padAt = 'n'; return t.left; } return /^\d$/.test(k) && t.den.length < 4 ? t.left + '/' + t.den + k : v; }
  return MP.padPress(t.left, k) + (t.has ? '/' + t.den : ''); }
// Several fields: «Дараах» moves to the next box and disappears on the last one (the big «Шалгах» submits).
function padLabel() { padFrLabel(); const b = app.querySelector('[data-pk="go"]'); if (!b) return; const ins = [...app.querySelectorAll('input.in')], last = ins.length < 2 || ins.indexOf(padFld) === ins.length - 1; b.classList.toggle('off', last); b.disabled = last; }
function padFrLabel() { const k = app.querySelector('.apad [data-pk="slash"].tx'); if (k) k.textContent = padAt === 'd' ? 'Хүртвэр ↑' : 'Хуваарь ↓'; }
function padSync() { // after a render: pad visibility and the on-screen keyboard follow the same switch
  const on = padOn(); app.querySelectorAll('input.in').forEach(x => x.setAttribute('inputmode', on ? 'none' : 'text'));
  const pd = app.querySelector('.apad'); if (pd) pd.hidden = !on; const tg = app.querySelector('.apad-t'); if (tg) tg.textContent = PAD_T[on ? 1 : 0]; app.querySelectorAll('.frs').forEach(x => x.setAttribute('data-stk', on ? '1' : '0')); const hi = app.querySelector('.hint-in'); if (hi) hi.hidden = on; padFld = null; padAt = 'n'; padLabel(); padShow();
}
// A slip about one box (an empty or unreadable field) moves the cursor to that box.
// Exercise action bar (spec §3.4): its measured height goes to --abar-h (body padding, tutor offset); re-measured on resize.
function abarFit() {
  const b = $('#abar'); if (!b) return;
  const set = () => document.documentElement.style.setProperty('--abar-h', Math.ceil(b.getBoundingClientRect().height || 0) + 'px');
  set(); if (!b._ro && typeof ResizeObserver === 'function') { b._ro = new ResizeObserver(set); b._ro.observe(b); (mem.ros = mem.ros || []).push(b._ro); }
}
function badFocus(res) { if (res.focus === undefined) return; const f = app.querySelectorAll('input.in')[res.focus]; if (f) f.focus({ preventScroll: true }); }
function padKey(k) {
  if (k === 'tg') { mem.pad = !padOn(); padSync(); const f = app.querySelector('input.in'); if (f) f.focus({ preventScroll: true }); return; }
  const ins = [...app.querySelectorAll('input.in')]; if (!ins.length) return;
  let i = ins.indexOf(padFld); if (i < 0) i = 0; const cur = ins[i]; if (cur.disabled) return;
  if (k === 'go') { if (i < ins.length - 1) ins[i + 1].focus({ preventScroll: true }); else { const s = act.submit || act.gsub; if (s) s(); } return; }
  const v = cur.value, whole = v.length && cur.selectionStart === 0 && cur.selectionEnd === v.length; // a selected answer is replaced, like native typing
  if (whole) padAt = 'n';
  // The pad shows a decimal comma; the checker reads «0,5» and «0.5» alike (normAns), so the text is edited with a point and shown with a comma.
  const base = (whole ? '' : v).replace(/,/g, '.'); cur.value = (cur.dataset.fr ? fracPress(base, k) : MP.padPress(base, k)).replace(/\./g, ','); padLabel(); padShow(); cur.focus({ preventScroll: true }); try { cur.setSelectionRange(cur.value.length, cur.value.length); } catch (e) { }
}
app.addEventListener('click', e => { const b = e.target.closest('[data-pk]'); if (b) { e.preventDefault(); padKey(b.dataset.pk); } });
app.addEventListener('mousedown', e => { if (e.target.closest('[data-pk]')) e.preventDefault(); }); // keep focus in the field
app.addEventListener('input', e => { if (e.target.matches && e.target.matches('input.in[data-fr]')) { padAt = e.target.value.indexOf('/') >= 0 ? 'd' : 'n'; padLabel(); padShow(); } });
app.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('input.in')) { padFld = e.target; padLabel(); } });
// Decimal comma for the child (Mongolian school notation), display only: digits.digits -> digits,digits outside tags.
// Stored items, answers and checking are unchanged (MP.check already accepts both).
const dcm = h => String(h).replace(/(<[^>]*>)|(\d)\.(?=\d)/g, (m, tag, d) => tag || d + ',');
function itemHTML(p, o) {
  o = o || {}; let a = ''; const pad = !o.noAns && p.type !== 'mc' && padOn();
  if (p.type === 'mc') a = `<div class="opts" role="group" aria-label="Хариултын сонголт">${p.opts.map((x, i) => `<button class="opt" data-a="sel" data-i="${i}" aria-pressed="false"><span class="ol">${'АБВГД'[i]}</span><span>${x.h}</span></button>`).join('')}</div>`;
  else a = ansHTML(p);
  return dcm(`<div class="q">${/* sink-ok: generated problem markup */ p.q}</div>${p.fig ? `<div class="fig" role="img" aria-label="${esc(figLabel(p.fig))}">${/* sink-ok: generated problem markup */ p.fig}</div>` : ''}${o.noAns ? '' : a}`);
}
function readIn(p) { if (p.type === 'mc') return mem.sel; const ins = [...app.querySelectorAll('input.in')]; return p.type === 'fields' ? ins.map(x => x.value) : (ins[0] ? ins[0].value : ''); }
let svN = 0;
function sv(p, sk, all) {
  const sol = p.sol || [], id = 'sv' + (++svN), n0 = all ? sol.length : Math.min(1, sol.length);
  return dcm(`<div class="sv" id="${id}" data-n="${n0}">
    <div class="ph"><span class="pn">1</span><div><b>Ойлгох</b><p>${p.fig ? 'Зураг дээрх тоо, тэмдгийг ажигла. ' : ''}Юу өгөгдсөн, юуг олох вэ? Бодлогыг өөрийнхөөрөө хэлээд үз.</p></div></div>
    <div class="ph"><span class="pn">2</span><div><b>Төлөвлөх</b><p>${sk.tip}</p></div></div>
    <div class="ph"><span class="pn">3</span><div><b>Бодох</b><ol class="steps">${sol.map((s, i) => `<li${i >= n0 ? ' hidden' : ''}>${s}</li>`).join('')}</ol>${n0 < sol.length ? `<div class="row sv-b"><button class="btn o sm" data-a="svn" data-s="${id}">Дараагийн алхам</button><button class="btn lt sm" data-a="sva" data-s="${id}">Бүгдийг харах</button></div>` : ''}</div></div>
    <div class="ph last"${n0 < sol.length ? ' hidden' : ''}><span class="pn">4</span><div><b>Шалгах</b><p>${CHECK[p.type] || CHECK.num}</p><p class="ans-line"><b>Хариу:</b> ${MP.ansText(p)}</p></div></div></div>`);
}
function bindSv() {
  const show = (b, all) => { const d = document.getElementById(b.dataset.s); if (!d) return; const L = [...d.querySelectorAll('.steps li')]; let n = +d.dataset.n; n = all ? L.length : n + 1; d.dataset.n = n; L.forEach((li, i) => { if (i < n) li.hidden = false; }); if (n >= L.length) { d.querySelector('.ph.last').hidden = false; const bb = d.querySelector('.sv-b'); bb && bb.remove(); } };
  act.svn = b => show(b, false); act.sva = b => show(b, true);
}
function selAct() { act.sel = b => { mem.sel = +b.dataset.i; app.querySelectorAll('.opt').forEach(x => x.setAttribute('aria-pressed', x === b)); }; padSync(); }

/* ================= ОНОШИЛГОО ================= */
V.diag = function () {
  freeRO(); const p = pr(); if (p.dg && !p.dg.q) p.dg = null; // хуучин хэлбэрийн дуусаагүй оношилгоо
  if (!p.dg) {
    const Yp = MP.Year.plan(p.gr), L = Yp.L, n = Yp.cur + 1;
    app.innerHTML = `<div class="dash"><div class="dash-l"><h1>${num(p.gr)}-р ангийн оношилгоо</h1><p class="lead">Энэ бол дүн тавих шалгалт биш. ${n >= 6 ? `9-р сараас өнөөдрийг хүртэл ангидаа үзсэн <b>${n}</b> сэдэв бүрээс 1–2 бодлого гарна.` : n > 0 ? `Ангидаа үзсэн ${n} сэдэв ба ${p.gr > 3 ? (p.gr - 1) + '-р ангийн бүх сэдвээс' : 'эхний сэдвүүдээс'} шалгана.` : `Хичээлийн жил эхлээгүй тул ${p.gr > 3 ? (p.gr - 1) + '-р ангийн' : 'эхний'} сэдвүүдээс шалгана.`} Аль нэгэнд бэрхшээвэл түүний суурь сэдвийг (доод анги) бас шалгаж, хаанаас нөхөхийг олно.</p>
    <div class="card">${yearLine(null, Yp)}</div>
    <ul class="nice"><li>Сэдэв бүрт: эхлээд <b>Дунд</b> түвшний бодлого. Зөв бол баттай. Буруу бол <b>Хялбар</b> бодлого. Тэр нь ч буруу бол суурь сэдвийг шалгана.</li><li>Хариу зөв, буруу эсэхийг энд харуулахгүй. Тайван бод.</li><li>Мэдэхгүй бол «Мэдэхгүй» дар. Энэ нь яг хэрэгтэй мэдээлэл.</li><li>Хүссэн үедээ зогсоож, дараа нь үргэлжлүүлж болно.</li></ul>
    <label class="chk"><input type="checkbox" id="dall"> Бүтэн жилийн бүх ${num(L.length)} сэдвээр шалгах (урагшаа сурсан бол)</label>
    <h3 style="margin-top:22px">Эхлэхийн өмнө 3 богино асуулт <span class="sm mut">(заавал биш)</span></h3>
    ${ATT.map((q, i) => `<div style="margin:12px 0"><div>${q}</div><div class="row" role="group" style="margin-top:6px">${['Тийм', 'Заримдаа', 'Үгүй'].map((a, j) => `<button class="chip" aria-pressed="false" data-a="att" data-q="${i}" data-v="${2 - j}">${a}</button>`).join('')}</div></div>`).join('')}
    <div class="row" style="margin-top:20px"><button class="btn big-b" data-a="start">Оношилгоо эхлэх</button></div></div>
    <div class="dash-r"><div class="card y"><h3>Яагаад оношилгоо?</h3><p>Математикт сэдвүүд шат шиг бие биедээ тулгуурладаг. Доод гишгүүр сул бол дээшээ гарахад хэцүү. Оношилгоо ангийнхаа хөтөлбөрөөр явж, сул гишгүүрийг олоод, тэндээс эхлүүлнэ.</p></div>
    <div class="card"><h3>Шалгах сэдвүүд</h3><ol class="sm dlist">${L.slice(0, Math.max(n, 0)).map(k => `<li>${k.t}</li>`).join('') || '<li>Өмнөх ангийн сэдвүүд</li>'}</ol></div></div></div>`;
    const ans = [null, null, null];
    act.att = b => { ans[+b.dataset.q] = +b.dataset.v; b.parentNode.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    act.start = () => { if (ans.some(x => x !== null)) p.att.push({ t: Date.now(), round: p.diags.length, a: ans }); E.diagStart(p, { all: $('#dall').checked }); save(); mem.dItem = null; V.diag(); };
    return;
  }
  if (!mem.dItem) mem.dItem = E.diagNext(p);
  if (!mem.dItem) { E.diagFinish(p); E.award(p, E.PTS.diag); save(); MP.Snd.mast(); go('result'); return; }
  const it = mem.dItem, d = p.dg, Tt = E.diagCur(p), sk = MP.sk(Tt && Tt.id) || MP.byId[it.id], main = d.q.filter(x => x.why !== 'pre'); mem.sel = null; const t0 = Date.now();
  const lab = Tt.why === 'pre' ? `Суурь шалгалт · ${sk.gr}-р анги` : `Сэдэв ${main.indexOf(Tt) + 1}/${num(main.length)}${Tt.why === 'prev' ? ' · ' + sk.gr + '-р анги' : ''}`;
  app.innerHTML = `<div class="prac"><h1 class="sr">${num(p.gr)}-р ангийн оношилгоо</h1><div class="row sp"><span class="tag">${lab}</span><span class="sm mut">${d.items + 1}-р бодлого</span></div><p class="sm" style="margin:8px 0 0"><b>${sk.t}</b>${Tt.n ? ' · <span class="mut">Хялбар бодлого</span>' : ''}</p>
  <div class="prog" style="margin:12px 0 20px"><i style="width:${Math.round(E.diagProgress(p) * 100)}%"></i></div>
  <div class="card qcard">${Tu.canSpeak() ? `<button class="btn lt sm say" data-a="say">${ico('speak')} Уншиж өгөх</button>` : ''}${itemHTML(it)}<div class="row act-row"><button class="btn" data-a="submit">Хариулах</button><button class="btn o" data-a="idk">Мэдэхгүй</button></div><div id="fb"></div></div>
  <p class="sm" style="margin-top:14px"><a href="#home">Түр зогсоох</a>: дараа нь үргэлжлүүлнэ.</p></div>`;
  selAct(); const f = app.querySelector('input.in'); f && f.focus({ preventScroll: true });
  act.say = () => Tu.speak(Tu.plain(it.q));
  const next = res => { E.diagAnswer(p, it, res, Date.now() - t0); save(); mem.dItem = null; MP.Snd.pop(); V.diag(); };
  act.submit = () => { const res = MP.check(it, readIn(it)); if (res.bad) { if (res.fmt && E.fmtNote(p, it)) save(); $('#fb').innerHTML = `<p class="fb">${res.msg}</p>`; badFocus(res); return; } next(res); };
  act.idk = () => next({ ok: false, idk: true });
};

/* ================= ДҮГНЭЛТ ================= */
V.result = function () {
  freeRO(); const p = pr(); if (!p) return go(HOMEOF[role()]); const r = p.diags[p.diags.length - 1]; if (!r) return role() === 'student' ? go('diag') : go(HOMEOF[role()]);
  if (!r.map) return resultOld(p, r);
  const Yp = MP.Year.plan(p.gr), c = { ok: 0, weak: 0, gap: 0 }; Object.values(r.map).forEach(v => { c[v]++; }); const ks = Object.entries(r.k).sort((a, b) => b[1] - a[1]);
  const LB = { ok: ['m', 'Баттай'], weak: ['l', 'Бэхжүүлэх'], gap: ['gap', 'Нөхөх'] };
  const row = x => { const k = MP.byId[x.id]; if (!k) return ''; const lb = LB[x.res] || ['', '—']; return `<div class="sk${x.why === 'pre' ? ' pre' : ''}"><span class="c">${k.c}</span><span>${x.why === 'pre' ? '↳ Суурь: ' : ''}${k.t} <span class="sm mut">· ${num(k.gr)}-р анги${r.ms && r.ms[x.id] ? ' · ' + secs(r.ms[x.id]) : ''}</span></span><span class="tag ${lb[0]}">${lb[1]}</span></div>`; };
  app.innerHTML = `<h1>Оношилгооны дүгнэлт</h1><p class="lead">${day(r.t)} · ${num(r.items)} бодлого · ${num(r.q.length)} сэдэв. Энэ бол дүн биш: ${num(p.gr)}-р ангийн хөтөлбөрөөр хаанаас эхлэхийг харуулж байна. Дадлагын явцад байнга засагдана.</p>
  <div class="cards3"><div class="card g"><div class="big">${c.ok}</div><p>сэдэв <b>баттай</b>: дараа нь давтлагаар бататгана</p></div><div class="card y"><div class="big">${c.weak}</div><p><b>бэхжүүлэх</b>: Хялбар түвшнээс эхэлнэ</p></div><div class="card r"><div class="big">${c.gap}</div><p><b>нөхөх</b>: суурь сэдвээс нь эхэлнэ</p></div></div>
  <div class="card" style="margin-top:18px"><h3>${num(p.gr)}-р ангийн хөтөлбөр</h3>${yearLine(p, Yp)}${mlegend()}</div>
  <div class="card" style="margin-top:18px"><h3>Сэдэв бүрээр</h3>${r.q.map(row).join('')}</div>
  ${ks.length ? `<div class="card" style="margin-top:18px"><h3>Алдааны төрөл</h3><p class="sm mut">Буруу эсвэл «Мэдэхгүй» гэсэн хариултын ангилал. Багш, эцэг эхэд зориулав.</p><ul>${ks.map(([k, n]) => `<li>${MP.K[k] || k}: ${n}</li>`).join('')}</ul>
    ${r.read >= 2 ? '<p class="fb no">Бодлогын нөхцөлийг буруу уншсан алдаа хэд хэд байна. Энэ нь унших/ойлгох бэрхшээл байж болно. Бодлогыг чангаар уншиж өгөөд дахин шалгаарай.</p>' : ''}
    ${r.idk >= 6 ? '<p class="fb no">«Мэдэхгүй» олон байна. Ядарсан эсвэл санаа зовсон байж магадгүй: дараагийн удаа богино хэсгээр хийж болно.</p>' : ''}</div>` : ''}
  ${role() === 'student' ? `<div class="row" style="margin-top:20px"><button class="btn big-b" data-a="go" data-h="home">Замаа эхлүүлэх</button><button class="btn o" data-a="go" data-h="path">Миний хөтөлбөр</button><button class="btn lt" data-a="re">Дахин оношлох</button></div>` : `<p style="margin-top:16px"><a href="#parent">← Тайлан руу</a></p>`}`;
  act.go = b => go(b.dataset.h);
  act.re = () => dialog('<h2>Дахин оношлох уу?</h2><p>Өмнөхөөс өөр бодлогууд гарна. Эзэмшсэн сэдвүүд хадгалагдана.</p><div class="row"><button class="btn" data-d="y">Тийм</button><button class="btn lt" data-d="n">Үгүй</button></div>', { y: () => { p.dg = null; save(); go('diag'); }, n: () => { } });
};
function resultOld(p, r) {
  const r0 = p.diags.length > 1 ? p.diags[0] : null; const path = E.pathList(p); const ks = Object.entries(r.k).sort((a, b) => b[1] - a[1]);
  app.innerHTML = `<h1>Оношилгооны дүгнэлт</h1><p class="lead">${day(r.t)} · ${num(r.items)} бодлого. Энэ бол дүн биш: салбар бүрт хаанаас эхлэхийг харуулж байна. Нэг удаагийн оношилгоо алдаатай байж болох тул дадлагын явцад байнга засагдана.</p>
  <div class="cards4">${MP.DKEYS.map(k => { const x = r.st[k]; if (!x) return ''; const start = path.find(q => MP.dOf(q.s) === k && !E.okSt((p.sk[q.id] || {}).st));
    return `<div class="card"><p class="sm mut">${SN[k]}</p><div class="big">${x.secure >= 3 ? x.secure + '-р анги' : '3-р ангиас'}</div><p>${x.secure >= x.top ? 'Ангийнхаа түвшинд баттай. Давтлага, гүнзгийрүүлэлт.' : x.secure >= 3 ? 'хүртэлх сэдвүүд баттай.' : 'эхлэн бэхжүүлнэ.'}</p>
    ${x.gaps.length ? `<p class="sm"><b>Нөхөх:</b> ${x.gaps.map(T).join('; ')}</p>` : ''}${start ? `<p class="sm"><b>Эхлэх цэг:</b> ${start.t} (${start.gr}-р анги)</p>` : ''}
    ${r0 && r0.st[k] ? `<p class="sm mut">Анхны оношилгоо: ${r0.st[k].secure >= 3 ? r0.st[k].secure + '-р анги' : '3-р ангиас доош'} → одоо: ${x.secure >= 3 ? x.secure + '-р анги' : '3-р ангиас доош'}</p>` : ''}</div>`; }).join('')}</div>
  ${ks.length ? `<div class="card" style="margin-top:18px"><h3>Алдааны төрөл</h3><p class="sm mut">Буруу эсвэл «Мэдэхгүй» гэсэн хариултын ангилал. Багш, эцэг эхэд зориулав.</p><ul>${ks.map(([k, n]) => `<li>${MP.K[k] || k}: ${n}</li>`).join('')}</ul>
    ${r.read >= 2 ? '<p class="fb no">Бодлогын нөхцөлийг буруу уншсан алдаа хэд хэд байна. Энэ нь математикийн бус, унших/ойлгох бэрхшээл байж болно. Бодлогыг чангаар уншиж өгөөд дахин шалгаарай.</p>' : ''}
    ${r.idk >= 6 ? '<p class="fb no">«Мэдэхгүй» олон байна. Ядарсан эсвэл санаа зовсон байж магадгүй: дараагийн удаа богино хэсгээр хийж болно.</p>' : ''}</div>` : ''}
  ${role() === 'student' ? `<div class="row" style="margin-top:20px"><button class="btn big-b" data-a="go" data-h="home">Замаа эхлүүлэх</button><button class="btn o" data-a="re">Дахин оношлох</button></div>` : `<p style="margin-top:16px"><a href="#parent">← Тайлан руу</a></p>`}`;
  act.go = b => go(b.dataset.h);
  act.re = () => dialog('<h2>Дахин оношлох уу?</h2><p>Өмнөхөөс өөр бодлогууд гарна. Үр дүнг эхний оношилгоотой харьцуулна. Эзэмшсэн сэдвүүд хадгалагдана.</p><div class="row"><button class="btn" data-d="y">Тийм</button><button class="btn lt" data-d="n">Үгүй</button></div>', { y: () => { p.dg = null; save(); go('diag'); }, n: () => { } });
};

/* ================= ДАДЛАГА, ДАВТЛАГА, СОРИЛТ ================= */
function practice(mode) {
  freeRO(); document.body.removeAttribute('data-prac'); document.body.classList.remove('kb-up'); mem.onEdit = null; const p = pr(); if (p.pet) Pet.fix(p.pet);
  if (mode === 'learn' && mem.lesson && (!mem.it || mem.it.done)) return lessonView(mode);
  if (mode === 'learn' && !p.diags.length && !p.cur) return go('diag');
  if (mode === 'learn' && !p.cur) { const ns = E.nextSteps(p, 1)[0]; if (!ns) { app.innerHTML = `<div class="card g prac"><h1 class="h2">Ангийнхаа замыг дуусгасан байна!</h1><p>Сорилтын бодлого эсвэл давтлага хийж болно.</p><div class="row"><a class="btn" href="#challenge">Сорилт</a><a class="btn o" href="#review">Давтлага</a></div></div>`; return; } E.start(p, ns.id); save(); }
  // A topic with a short «Ойлгоё» lesson that the child has not met yet (E.lessonNew): the lesson opens once per visit
  // before the first item. It can be closed with ×; finishing it logs the "seen" mark, so it is not offered again.
  if (mode === 'learn' && p.cur && LES[p.cur] && (!mem.it || mem.it.done) && !(mem.lOff = mem.lOff || {})[p.cur] && E.lessonNew(p, p.cur)) { mem.lOff[p.cur] = 1; mem.lesson = { id: p.cur, k: null }; return lessonView(mode); }
  if (!mem.it || mem.it.done || mem.it.mode !== mode) {
    let item = null, settled = null;
    if (mode === 'review') item = (mem.sess.rev || 0) >= 10 ? null : E.item(p, 'review');
    else if (mode === 'challenge') item = E.item(p, 'challenge');
    else if (mode === 'mix') { settled = settleMix(p); // the day rolled over mid-run: show that run's results first
      const its = !settled && E.challengeAvail(p).ok ? E.challengeItems(p) : null; save(); item = its && p.mix && its[p.mix.r.length] || null; }
    else { if (mem.sess.n % 4 === 3 && E.due(p).length) item = E.item(p, 'review'); if (!item) item = E.item(p); }
    if (!item) { app.innerHTML = mode === 'mix' ? mixEnd(p, settled) : `<div class="card g prac"><h1 class="h2">${mode === 'review' ? 'Өнөөдрийн давтлага дууслаа' : 'Сэдэв алга'}</h1><p>${mode === 'review' ? 'Давтлага мартахаас сэргийлнэ. Дараагийн давтлагын хугацаа болоход энд гарна.' : ''}</p><a class="btn" href="#home">Нүүр рүү</a></div>`; mem.sess.rev = 0; return; }
    mem.it = { p: item, tries: 0, help: 0, t0: Date.now(), done: false, mode, last: '' }; mem.sel = null;
  }
  const it = mem.it, q = it.p, sk = MP.byId[q.id], s = E.S(p, q.id);
  const crumb = q.mode === 'review' && mode !== 'review' ? '<p class="crumb">Давтлага: өмнө эзэмшсэн сэдэв. Мартаагүй эсэхийг шалгана.</p>' : p.stack.length && q.mode === 'learn' ? `<p class="crumb">Суурийг бэхжүүлж байна. Эзэмшмэгц «${T(p.stack[p.stack.length - 1])}» руу буцна.</p>` : '';
  // Counter from E.need (the engine's own level-up rule), in grade-dependent words. The BKT % is for parents and teachers only.
  const needH = () => { const nd = E.need(p, q.id); if (!nd.next || !nd.need) return ''; const to = nd.next === 'ok' ? 'Чадварлаг' : MP.LV[nd.next] + ' шат';
    // Words only: the bar's «5-аас n» dots are the one dot counter on the screen.
    return `<span class="need" role="status">${young(p) ? `Өөрөө зөв бодсон дахиад ${num(nd.need)} бодлого → ${esc(to)}` : `${esc(to)} хүртэл: ${num(nd.need)} зөв`}</span>`; };
  // The one quiet line under the header: the counter while learning, otherwise what kind of item this is.
  const lvH = () => q.mode === 'learn' ? needH() : q.mode === 'challenge' ? '<span class="tag l">Сорилт · Хүнд</span>' : q.mode === 'mix' ? `<span class="tag l">Холимог давтлага · ${num(q.mi + 1)}/${num(p.mix ? p.mix.q.length : 0)}</span>` : q.mode === 'boost' ? '<span class="tag m">Нөхөх дасгал</span>' : '<span class="tag m">Давтлага</span>';
  const noHelp = q.mode === 'mix'; // mixed review: no hints, no worked example, no tutor, first attempt only
  // Grades 3-6: after two missed items in a row the worked example opens by itself (free, not counted as help).
  const auto = q.mode === 'learn' && !it.tries && !it.help && E.autoEx(p, q.id) ? E.example(p, q.id, q.lv, q.ix) : null;
  const autoH = auto ? `<b>Төстэй жишээг хамт харъя.</b><div class="ex-box">${itemHTML(auto, { noAns: true })}${sv(auto, sk, false)}</div><p>Дараа нь өөрийнхөө бодлогыг бод.</p>` : '';
  // Session progress (5 items) sits in the bottom action bar (spec §3.4); the header keeps close + skill name.
  const di = mem.sess.n % 5, dots = [0, 1, 2, 3, 4].map(i => '<i class="' + (i < di ? 'on' : i === di ? 'now' : '') + '"></i>').join(''), lv0 = lvH(), Wd = WRONG[young(p) ? 'y' : 't'];
  // Safe steps (MP.safeSteps: never a step that contains any part of the answer). `tipShown` drops the tip once the nudge
  // has shown it, so the child never reads the same sentence twice.
  let steps = noHelp ? [] : MP.safeSteps(q, sk, false), sI = -1, missV = null;
  const side = q.mode === 'learn' ? `<aside class="lside" aria-label="Хичээл"><div class="lhd"><div><p class="sm mut">${num(sk.gr)}-р анги</p><b>${esc(sk.t)}</b></div><button class="tog" type="button" data-a="side" aria-expanded="${esc(String(!mem.sideOff))}" aria-label="Хичээлийн цэс">${ico('right', mem.sideOff ? '' : 'flip')}</button></div>
    <ul class="g-its"><li><button class="g-it" data-a="sles"><span class="ty">${ico('eye')}</span><span>Ойлгоё<small>Гол санаа, жишээ</small></span></button></li><li><span class="g-it" aria-current="step"><span class="ty">${ico('learn')}</span><span>Дасгал<small>5 бодлого</small></span></span></li><li><a class="g-it" href="#path"><span class="ty">${ico('path')}</span><span>Анги<small>Бүх сэдэв</small></span></a></li></ul></aside>` : '';
  document.body.setAttribute('data-prac', ''); // hides the floating tutor button and the tab bar; «Хамт бодъё» opens the same panel
  app.innerHTML = `<div class="exw${side ? ' ws' : ''}${mem.sideOff ? ' closed' : ''}">${side}<div class="colx prac p1"><div class="qbar"><a class="ibtn" href="#home" aria-label="Завсарлах: нүүр рүү">${ico('close')}</a><h1 class="ttl">${esc(sk.t)}</h1></div><p class="lv-rule lvrow" id="lvr"${lv0 ? '' : ' hidden'}>${lv0}</p>${crumb}
  <div class="card qcard">${Tu.canSpeak() ? `<button class="btn lt sm say" data-a="say">${ico('speak')} Уншиж өгөх</button>` : ''}${itemHTML(q)}${fadeBox(q)}<p class="sm mut" id="hw" hidden>Тусламж авбал энэ бодлого шат ахихад тооцогдохгүй.</p></div>
  <div id="stx" class="stx" aria-live="polite"></div></div></div>
  <div class="abar" id="abar"><div class="abin"><div class="aprog"><span class="dots" role="img" aria-label="5 бодлогын ${num(di + 1)} дэх">${dots}</span><span>5-аас ${num(di + 1)}</span></div><div id="fb" role="status" aria-live="polite"></div><button class="ex-skip" type="button" data-a="idk"${steps.length || noHelp ? '' : ' hidden'}>Мэдэхгүй</button><span id="btns"><button class="btn pri" data-a="submit" id="nx">Шалгах</button></span></div></div>`;
  selAct(); bindSv(); const f = app.querySelector('input.in'); f && f.focus({ preventScroll: true });
  const hw = app.querySelector('#hw'); if (hw) hw.hidden = !(q.mode === 'learn' && !it.help && !it.tries);
  // An empty answer: «Шалгах» stays focusable but says it has nothing to check yet (aria-disabled), until the first edit.
  const syncNx = () => { const b = $('#nx'); if (!b || !b.setAttribute || b.dataset.a !== 'submit') return; const v = readIn(q), empty = q.type === 'mc' ? v == null : (Array.isArray(v) ? v : [v]).every(x => !String(x == null ? '' : x).trim());
    if (empty && !it.done) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); };
  abarFit(); mem.onEdit = () => { const b = $('#nx'); if (!b || it.done) return; if (b.dataset.a === 'retry') hero(Wd.again, 'submit'); else if (b.dataset.a === 'ai') { hero(Wd.again, 'submit'); skip(Wd.tutor, 'ai'); } syncNx(); };
  syncNx();
  act.say = () => Tu.speak(Tu.plain(q.q)); act.ai = () => { if (!noHelp) Tu.toggle(true); };
  act.side = () => { mem.sideOff = !mem.sideOff; practice(mode); };
  act.sles = () => { mem.lesson = { id: q.id, k: null, from: q.id }; mem.it = null; lessonView(mode); };
  // #fb in the bar: one short card (role=status, never closes itself). #stx in the column: steps, examples, solutions.
  // put(): the one writer for the screen's three boxes (#fb status card, #stx column panel, #btns), decimal comma applied.
  const put = (sel, html) => { const x = $(sel); x.innerHTML = dcm(html); if (sel !== '#stx') abarFit(); return x; };
  const fb = (cls, html) => { if (cls !== 'ex') { const hw = app.querySelector('#hw'); if (hw) hw.hidden = true; } put('#fb', html ? `<div class="nudge ${esc(cls)} pop">${html}</div>` : ''); };
  const panel = html => { const x = put('#stx', html); if (x.scrollIntoView && html) x.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  const hero = (label, a) => { put('#btns', `<button class="btn pri" data-a="${esc(a)}" id="nx">${esc(label)}</button>`); };
  const skip = (label, a) => { const b = app.querySelector('.ex-skip'); if (!b) return; b.hidden = !label; if (label) { b.textContent = label; b.dataset.a = a; } };
  const showStep = i => { sI = i; const s = steps[i], n = steps.length; if (!s) return;
    panel(`<div class="stepx"><p class="n">Алхам ${num(i + 1)} / ${num(n)}</p><p>${s.t}</p>${s.fig ? `<div class="fig sfig">${s.fig}</div>` : ''}${i + 1 < n ? `<button class="btn soft sm" data-a="stn">Дараагийн алхам (${num(i + 2)} / ${num(n)})</button>` : ''}</div>`); };
  act.stn = () => { if (sI + 1 < steps.length) showStep(sI + 1); };
  // «Эхний алхам» on the miss card, or «Мэдэхгүй» before any answer: opens step 1. Counted as help (the item is no longer
  // clean, like the old «Зөвлөгөө»); nothing is logged and no attempt is used (phase 3, owner decision on «Мэдэхгүй»).
  act.step = () => { if (it.done || noHelp || !steps.length) return; it.help++; const hw = app.querySelector('#hw'); if (hw) hw.remove();
    // The steps are open now: the card's «Эхний алхам» goes (the bar gets shorter before the panel scrolls above it).
    const sb = app.querySelector('#fb [data-a=step]'); if (sb) { sb.remove(); abarFit(); } skip(''); showStep(0); };
  if (autoH) panel(autoH);
  let offerL = null; // Step 8: a lesson offered next to the result (second button «Жишээ үзье»)
  const finish = (html, failed, label, alt, more) => { if (mem.lesson && mode === 'learn') { label = 'Жишээ үзье'; alt = ''; } else if (offerL && !alt) alt = 'Жишээ үзье'; it.done = true; mem.sess.n++; if (mode === 'review') mem.sess.rev = (mem.sess.rev || 0) + 1;
    put('#btns', `<button class="btn pri" data-a="next" id="nx">${esc(label || 'Дараагийн бодлого')}</button>${alt ? `<button class="btn lt" data-a="alt">${esc(alt)}</button>` : ''}`); skip('');
    fb(html[0], html[1]); panel((more || '') + (failed ? signals() : '')); $('#nx').focus({ preventScroll: true }); app.querySelectorAll('input.in').forEach(x => x.disabled = true); app.querySelectorAll('.apad, .apad-t').forEach(x => { x.hidden = true; }); Tu.changed(); };
  const signals = () => { if (mem.sess.n - (mem.sigAt || -9) < 5) return ''; const sg = E.signals(p); if (sg.length) mem.sigAt = mem.sess.n; let h = '';
    if (sg.includes('fast')) h += '<p class="fb no">Яарах хэрэггүй. Бодлогоо дахин уншаад, алхам алхмаар бодоорой.</p>';
    if (sg.includes('stuck')) h += '<p class="fb no">Хэд хэдэн бодлого хэцүү байлаа. Түр амрах уу, эсвэл өөр салбарын сэдэв сонгох уу? AI багш, багш, эцэг эхээсээ асуух нь ч зөв алхам. <a href="#path">Сэдэв сонгох</a></p>';
    if (sg.includes('idk')) h += '<p class="fb no">«Мэдэхгүй» гэж үнэнээр хэлсэн нь зөв. Хамгийн их тусалсан нь юу байсныг санаарай.</p>';
    return h; };
  act.next = () => { mem.it = null; if (mem.lesson && mode === 'learn') { lessonView(mode); Tu.changed(); return; } practice(mode); Tu.changed(); };
  // After a miss the hero says «Дахин оролдох» / «Засах»: it puts the cursor back in the answer; typing or a tap turns it into «Дахин шалгах».
  act.retry = () => { if (missV != null && JSON.stringify(readIn(q)) !== missV) return act.submit(); const g = app.querySelector('input.in'); if (g) { g.focus({ preventScroll: true }); try { g.select(); } catch (e) { } } hero(Wd.again, 'submit'); skip(''); };
  act.fix = () => { act.retry(); skip(Wd.tutor, 'ai'); }; // the worked example stays open while the child fixes the answer
  const handle = (a, before) => {
    // Step 8 lessons: `open` (stuck rule) and `auto` drops (grades 3-4) open the worked example on the next tap, with a visible
    // «Өөрөө бодъё» inside it; every other drop or stuck signal offers it as a second button.
    const L0 = a.open || a.offer ? { id: a.open || a.offer, k: a.k, from: q.id } : null; offerL = null;
    if (L0 && (a.open || ((a.act === 'reset' || a.act === 'down') && a.auto))) mem.lesson = L0; else if (L0) { offerL = L0; act.alt = () => { mem.lesson = L0; act.next(); }; }
    const stuckTxt = a.open ? '<p><b>Энэ сэдэв дээр удаан ажиллалаа.</b> Жишээг хамт харъя' + (a.down ? ', дараа нь суурь сэдвийг бэхжүүлье.' : '.') + ' Багшид чинь мэдэгдлээ.</p>' : a.nc ? '<p>Жишээг хамт харвал илүү амар болно.</p>' : '';
    // The last answer of a mixed review applies the run at once, so a skill that became Эзэмшсэн earns its mastery drop here.
    if (a.mix && a.left === 0 && p.mix && !p.mix.done) { mem.mixRes = E.challengeFinish(p); if ((mem.mixRes || []).some(x => x.to === 'mast' && x.from !== 'mast')) a.proven = true; }
    save(); const lr = app.querySelector('.lvrow'); if (lr) { const h = lvH(); lr.innerHTML = h; lr.hidden = !h; }
    const note = a.note === 'fix' ? ' Алдаагаа өөрөө олж засав. Энэ бол сайн стратеги.' : a.note === 'help' ? (q.mode === 'learn' ? ' Тусламжтай бодсон тул шат ахихад тооцогдсонгүй. Дараагийнхыг өөрөө бодоод үз.' : ' Тусламжийг ашиглаж бодлоо. Тусламж хүсэх нь ухаалаг алхам.') : '';
    const FORGOT = '<p>Энэ сэдвээ бага зэрэг мартжээ. Маргааш дахин сэргээе.</p>';
    const boostT = a.boostDone ? '<p>Нөхөх дасгал дууслаа. Маргааш давтлагаар дахин шалгана.</p>' : a.boost && a.review ? '<p>Дараагийн давтлагад энэ сэдвээр 3 бодлого бодож сэргээнэ.</p>' : '';
    if (q.type === 'mc' && ['ok', 'levelup', 'proficient', 'reveal', 'reset', 'down'].includes(a.act)) app.querySelectorAll('.opt').forEach((x, i) => { if (q.opts[i].ok) x.classList.add('ok'); x.disabled = true; });
    const SFX = a.solved ? { reset: 'ok', down: 'ok' } : { ok: 'ok', levelup: 'level', proficient: 'mast', example: 'bad', reset: 'hint', reveal: 'hint', down: 'hint' }; if (MP.Snd[SFX[a.act]]) MP.Snd[SFX[a.act]](); // no error sound on a first miss (spec §3.5)
    // Drops follow the engine's verdict, not the answer: a wrong or «Мэдэхгүй» answer can still make the week active.
    const dr = a.weekActive || a.proven ? dropsAfter(p, a) : null;
    if (['ok', 'levelup', 'proficient'].includes(a.act) || ((a.act === 'down' || a.act === 'reset') && a.solved) || a.proven) { goalMoments(p, before, a, dr); if (a.act !== 'reveal') earnBorts(p); }
    if (a.act === 'ok') return finish(['ok', `<b>${esc(OKS[Math.floor(Math.random() * OKS.length)])}</b>${note}${a.forgot ? FORGOT + boostT : a.review ? ` Дараагийн давтлага ${num(E.RULES.gaps[s.box])} хоногийн дараа.` : boostT}` + stuckTxt + `${a.challenge ? ' Сорилтын бодлогыг даван туллаа!' : ''}`], false, a.mix && !a.left ? 'Дүнг харах' : '');
    if (a.act === 'levelup') return finish(['ok', `<b>Сайн байна! Одоо ${esc(MP.LV[a.lv])} шат.</b>${note} Бодлого жаахан хүндрэнэ.`]);
    if (a.act === 'proficient' && a.again) return finish(['ok', '<b>«' + esc(sk.t) + '» сэдвийг дахин бодлоо.</b> ' + (a.kept === 'mast' ? 'Эзэмшсэн' : 'Чадварлаг') + ' хэвээр.' + note]);
    if (a.act === 'proficient') return finish(['ok', `<b>«${esc(sk.t)}» — Чадварлаг боллоо!</b>${note} Маргаашаас «Холимог давтлага»-д зөвлөгөөгүй зөв бодвол Эзэмшсэн болно.${a.back ? ` Одоо «${T(a.back)}» руугаа буцъя: суурь нь бэхжсэн.` : ''}`]);
    // The miss card shows the misconception note, or else the skill tip, only when it does not give the answer away.
    const safe = h => (h && !MP.stepLeaks(h, q) ? h : ''), mis = safe(a.err && a.err.mis), kt = a.k && a.k !== 'unk' ? ` <span class="tag">${esc(MP.K[a.k])}</span>` : '';
    const tryBox = () => { app.querySelectorAll('input.in').forEach(x => x.classList && x.classList.add('try')); };
    if (a.act === 'hint') { // first miss: never the answer, no red, no ×; the answer stays in the box
      const line = mis || safe(sk.tip); steps = noHelp ? [] : MP.safeSteps(q, sk, !mis && !!line); sI = -1; missV = JSON.stringify(readIn(q)); panel(''); tryBox();
      fb('try', `<span class="t"><b>${esc(Wd.miss)}</b>${line ? `<small>${line}</small>` : ''}${a.fast && !line ? '<small>Яарах хэрэггүй. Бодлогоо дахин уншаарай.</small>' : ''}</span>${steps.length ? `<button class="btn soft sm" data-a="step">${esc(Wd.step1)}</button>` : ''}${kt}`);
      hero(Wd.retry, 'retry'); skip(''); return; }
    if (a.act === 'example') { tryBox(); missV = JSON.stringify(readIn(q)); fb('ex', `<span class="t"><b>${esc(Wd.exH)}</b><small>${esc(Wd.exL)}</small></span>`);
      panel(`${mis ? `<p>${mis}</p>` : ''}<div class="ex-box">${itemHTML(a.ex, { noAns: true })}${sv(a.ex, sk, false)}</div>`);
      hero(Wd.tutor, 'ai'); skip(Wd.self, 'fix'); return; }
    // Step 8: a drop is one level (or, at Easy, a prerequisite). The words name the level the child goes to.
    if (a.act === 'down') return finish([a.solved ? 'ok' : 'ex', `${a.solved ? '<b>Зөв!</b>' : '<b>Энэ бодлогын бодолтыг харъя.</b>'} ${a.lv === 2 ? 'Дунд шатны бодлогоор бэхжүүлээд дахин ахья.' : 'Хялбар шатны бодлогоор бэхжүүлээд дахин ахья.'}`], !a.solved, '', '', `${a.solved ? '' : sv(q, sk, true)}<p>Би хамт байна.</p>${stuckTxt}`);
    if (a.act === 'reset') {
      const nxt = a.down ? `<p><b>Дараа нь:</b> суурь сэдэв «${T(a.down)}»-ийг Хялбар шатнаас бэхжүүлнэ. Чадварлаг болмогц «${esc(sk.t)}» руу буцна.</p>` : `<p><b>Дараа нь:</b> «${esc(sk.t)}» сэдвийн Хялбар шатны шинэ бодлого.</p>`;
      return finish([a.solved ? 'ok' : 'ex', `${a.solved ? '<b>Зөв!</b>' : '<b>Энэ бодлогын бодолтыг харъя.</b>'} Энэ шат одоохондоо хүнд байна. Суурийг нь хамт бэхжүүлье.`], !a.solved, '', '', `${a.solved ? '' : sv(q, sk, true)}${nxt}${a.stuck ? '<p>Багш эсвэл AI багшаас асуух нь сайн санаа.</p>' : ''}<p class="sm mut">${esc(SUPPORT[Math.floor(Math.random() * SUPPORT.length)])}</p>`);
    }
    if (a.act === 'reveal') { const extra = (a.forgot ? FORGOT : '') + boostT + stuckTxt + (a.challenge ? '<p>Сорилт хүнд байх ёстой. Бодолтоос нь суралцаад дахин оролдоорой.</p>' : '');
      return finish(['ex', `<b>${esc(it.idk && !a.mix ? 'Зүгээр ээ. Хамтдаа харъя.' : 'Энэ бодлогын бодолтыг харъя.')}</b> Дараагийн бодлогод ашиглаарай.`], !a.mix, a.mix && !a.left ? 'Дүнг харах' : '', '', `${mis ? `<p>Анхаарах: ${mis}</p>` : ''}${sv(q, sk, true)}${extra}`); }
  };
  act.submit = () => { if (it.done) return; const v = readIn(q); const res = MP.check(q, v); if (res.bad) { if (res.fmt && E.fmtNote(p, q)) save(); fb('', res.msg); badFocus(res); return; } it.idk = false; it.last = Array.isArray(v) ? v.join(', ') : q.type === 'mc' && v != null ? MP.strip(q.opts[v].h) : String(v); const before = goalSnap(p); handle(E.answer(p, it, res), before); if (res.ok && res.nudge) { const fbx = $('#fb'), n = document.createElement('p'); n.className = 'sm mut'; n.textContent = res.nudge; if (fbx) fbx.append(n); } Tu.changed(); };
  if (p.pet && mem.sess.n === 0 && !it.done) hungerAsk(p, it);
  // «Мэдэхгүй»: in practice it opens step 1 (act.step, counted as help). A mixed review has no help: there it stays an
  // honest «I don't know» answer, judged by the engine like before.
  act.idk = () => { if (it.done) return; if (!noHelp) return act.step(); it.idk = true; it.last = 'Мэдэхгүй'; const before = goalSnap(p); handle(E.answer(p, it, { ok: false, idk: true }), before); Tu.changed(); };
}
/* «Хагас бодсон» жишээ: онолын хичээлийн дараах эхний 2 бодлогод эхний алхмуудыг үзүүлнэ (faded worked examples) */
const fadeBox = q => q.fade && q.sol && q.sol.length > 1 ? dcm(`<div class="fade"><b>Хамтдаа эхэлье</b> <span class="sm mut">(онолын хичээлийн дараах дэмжлэг)</span><ol class="steps">${q.sol.slice(0, Math.min(q.fade, q.sol.length - 1)).map(x => `<li>${x}</li>`).join('')}</ol><p class="sm">Үлдсэнийг нь өөрөө бодоорой!</p></div>`) : '';
/* ---------- «Ойлгоё»: short interactive lessons (redesign 03-lesson, primary teacher's 14 fixes) ----------
   For a few topics the lesson is 4 small steps: one sentence, one picture (MP.F), one control, one green «Цааш».
   «Цааш» counts once the step's action is done; pressed earlier it only repeats what to do, so it never traps anyone.
   Every control is a <button> (the number line also has a labelled range), so keyboards and screen readers work; each
   change re-renders the lesson once and the new sentence is read out through #srl. State lives in mem.lesson only;
   finishing writes one m 't' log line, the same "lesson seen" mark as the classic lesson (nothing new is saved).
   Markup is built from these constant tables and numbers only (esc()/num()); no stored or typed text reaches it. */
const decC = x => String(Math.round(x * 100) / 100).replace('.', ','); // 0.25 -> "0,25", 0 -> "0", 1 -> "1"
// One lesson control: a real button; v goes to the step's act(), "id:±1" to its stepper.
const lcb = (v, txt, o) => { o = o || {}; return '<button type="button" class="btn lt lcb' + (o.wide ? ' wide' : '') + '" data-a="lc" data-v="' + esc(v) + '"' + (o.aria ? ' aria-label="' + esc(o.aria) + '"' : '')
  + (o.pr != null ? ' aria-pressed="' + (o.pr ? 'true' : 'false') + '"' : '') + (o.dis ? ' disabled' : '') + '>' + (o.ic ? ico(o.ic) : '') + esc(txt) + '</button>'; };
const lstp = (id, label, v, min, max) => '<div class="ctl"><span class="lab" id="ls-' + esc(id) + '">' + esc(label) + '</span><div class="stp" role="group" aria-labelledby="ls-' + esc(id) + '">'
  + '<button type="button" data-a="lc" data-v="' + esc(id) + ':-1" aria-label="' + esc(label) + ': хасах"' + (v <= min ? ' disabled' : '') + '>−</button><output>' + num(v) + '</output>'
  + '<button type="button" data-a="lc" data-v="' + esc(id) + ':1" aria-label="' + esc(label) + ': нэмэх"' + (v >= max ? ' disabled' : '') + '>+</button></div></div>';
const lhl = (on, x) => '<span' + (on ? ' class="hl"' : '') + '>' + esc(x) + '</span>';
const PLACE_N = ['Мянга', 'Зуу', 'Арав', 'Нэгж'], PLACE_SAY = ['4 нь мянгатын оронд: 4 мянга = 4000.', '7 нь зуутын оронд: 7 зуу = 700.', '2 нь аравтын оронд: 2 арав = 20.', '5 нь нэгжийн оронд: 5 нэгж = 5.'];
const ptabHead = PLACE_N.map(h => '<span class="h">' + esc(h) + '</span>').join('');
const LES = {
  g3_place: { t: 'Орны утга', steps: [
    { init: { t: 2, u: 5 },
      need: s => (s.u >= 10 ? '«10 нэгжийг 1 аравт болгох»-ыг дар.' : '«+ 1 нэгж»-ийг дарж 10 нэгж болго.'),
      say: s => (s.u >= 10 ? '10 нэгж боллоо. Тэднийг 1 аравт болгоё!' : s.t >= 3 ? '10 нэгж нийлээд 1 аравт боллоо.' : 'Нэгж нэмье. 10 болмогц юу болох вэ?'),
      view: s => '<div class="lmat">' + MP.F.blocks(4, 7, s.t, s.u, { hl: s.u >= 10 ? 'u' : s.t >= 3 ? 't' : null, ring: s.u >= 10 }) + '</div>'
        + (s.u >= 10 ? '<p class="ls-warn">Нэгжийн оронд зөвхөн нэг цифр бичигдэнэ.</p>' + lcb('group', '10 нэгжийг 1 аравт болгох', { wide: 1 })
          : '<div class="ctls">' + lcb('u-', '− 1 нэгж', { aria: '1 нэгж хасах', dis: s.u <= 0 }) + lcb('u+', '+ 1 нэгж', { aria: '1 нэгж нэмэх', dis: s.t >= 3 && s.u >= 9 }) + '</div>')
        + '<p class="notation">' + (s.u >= 10 ? '<span class="ls-sm">нэгжийн оронд</span> <span class="hl">10</span> ?' : '47' + lhl(s.t >= 3, s.t) + lhl(s.t < 3, s.u)) + '</p>',
      // After the regroup the units stop at 9, so the tens stay at 3 and the number stays a 4-digit one (fix 4).
      act: (v, s) => { if (v === 'u+' && s.u < 10 && !(s.t >= 3 && s.u >= 9)) s.u++; if (v === 'u-' && s.u > 0) s.u--; if (v === 'group' && s.u >= 10) { s.t++; s.u -= 10; } },
      done: s => s.t >= 3 && s.u < 10 },
    { init: { pick: -1 }, need: () => '«7» гэсэн нүдийг товш.',
      say: s => (s.pick < 0 ? 'Цифр бүр өөрийн оронтой. «7»-г товш.' : PLACE_SAY[s.pick]),
      view: s => '<div class="lmat">' + MP.F.blocks(4, 7, 2, 5, { hl: ['k', 'h', 't', 'u'][s.pick] }) + '<div class="ptab" role="group" aria-label="Орны хүснэгт">' + ptabHead
        + [4, 7, 2, 5].map((d, i) => '<button type="button" data-a="lc" data-v="p' + num(i) + '" aria-pressed="' + (s.pick === i ? 'true' : 'false') + '" aria-label="' + esc(PLACE_N[i]) + ': ' + num(d) + '">' + num(d) + '</button>').join('') + '</div></div>'
        + '<p class="notation">' + (s.pick < 0 ? '4725' : '<span class="hl">' + num([4000, 700, 20, 5][s.pick]) + '</span>') + '</p>',
      act: (v, s) => { const i = +v.slice(1); if (i >= 0 && i < 4) { s.pick = i; if (i === 1) s.ok = 1; } }, done: s => !!s.ok },
    { init: { sw: false },
      need: () => '«Байрыг солих» товчийг дар.',
      say: s => (s.sw ? 'Цифр өөр оронд орвол утга нь өөр.' : '7 ба 5-ын байрыг сольё. 7 юу болох вэ?'),
      view: s => { const n = s.sw ? [4, 5, 2, 7] : [4, 7, 2, 5]; return '<div class="lmat">' + MP.F.blocks(n[0], n[1], n[2], n[3], { hl: s.sw ? 'u' : 'h' }) + '</div>'
        + '<p class="notation sm2">' + num(n[0]) + num(n[1]) + num(n[2]) + num(n[3]) + ' = ' + num(n[0] * 1000) + ' + ' + lhl(!s.sw, n[1] * 100) + ' + ' + num(n[2] * 10) + ' + ' + lhl(s.sw, n[3]) + '</p>'
        + '<p class="cap">«7» цифрийн утга: ' + (s.sw ? '<s>700</s> → <span class="hl">7</span>' : '700') + '</p>'
        + lcb('sw', s.sw ? 'Буцааж солих' : '7 ба 5-ын байрыг солих', { wide: 1, ic: 'rot' }); },
      act: (v, s) => { if (v === 'sw') { s.sw = !s.sw; s.ok = 1; } }, done: s => !!s.ok },
    { init: { ch: null },
      need: () => 'Зөв бичлэгийг сонго.',
      say: s => (s.ch === '306' ? 'Хоосон оронд 0 бичнэ.' : s.ch === '36' ? '36 гэвэл 3 аравт болно. Блокоо хар.' : s.ch === '3006' ? '3006 гэвэл 3 мянга болно. Блокоос мянга харагдаж байна уу?' : 'Аравт алга. Энэ тоог яаж бичих вэ?'),
      view: s => '<div class="lmat">' + MP.F.blocks(0, 3, 0, 6, { hl: 't' }) + '<div class="ptab" role="img" aria-label="Орны хүснэгт: мянга хоосон, зуу 3, арав ' + (s.ch === '306' ? '0' : 'асуулт') + ', нэгж 6">' + ptabHead
        + '<span class="c" aria-hidden="true"></span><span class="c" aria-hidden="true">3</span><span class="c q" aria-hidden="true">' + (s.ch === '306' ? '0' : '?') + '</span><span class="c" aria-hidden="true">6</span></div></div>'
        + '<div class="choice" role="group" aria-label="Сонголт">' + ['36', '306', '3006'].map(c => lcb('c' + c, c, { pr: s.ch === c })).join('') + '</div>'
        + (s.ch === '306' ? '<p class="ok-line">' + ico('ok') + ' 3 зуу, 0 арав, 6 нэгж = 306</p>' : ''),
      act: (v, s) => { if (['c36', 'c306', 'c3006'].includes(v)) s.ch = v.slice(1); }, done: s => s.ch === '306' }
  ] },
  g3_mult: { t: 'Үржих: эгнээтэй тор', steps: [
    { init: { c: 0 }, need: () => '«Дараагийн бүлэг»-ийг 3 удаа дар.',
      say: s => (s.c < 3 ? '3 бүлэг, бүлэг бүрд 4. Тоолъё!' : '4-ийг 3 удаа нэмлээ: 4 + 4 + 4 = 12.'),
      view: s => '<div class="lmat">' + (s.c ? MP.F.tor(s.c, 4, { labels: { row: s.c + ' бүлэг', col: 'бүлэг бүрд 4' } }) : '<p class="meta">Бүлгүүд энд гарна.</p>') + '</div>'
        + '<p class="notation">' + (s.c ? '4 + '.repeat(s.c - 1) + '4' + (s.c === 3 ? ' = <span class="hl">12</span>' : '') : '?') + '</p>'
        + lcb('next', 'Дараагийн бүлэг (' + s.c + ' / 3)', { wide: 1, dis: s.c >= 3 }),
      act: (v, s) => { if (v === 'next' && s.c < 3) s.c++; }, done: s => s.c >= 3 },
    { init: { r: 3, p: 4 }, need: () => 'Эгнээ эсвэл эгнээ бүрдийн тоог өөрчилж үз.',
      say: s => (s.ok ? s.r + ' эгнээ, эгнээ бүрд ' + s.p + ': ' + s.p + ' × ' + s.r + ' = ' + s.r * s.p + '.' : 'Тоогоо эгнээнд жагсаалаа. Үүнийг 4 × 3 гэж бичнэ.'),
      view: s => '<div class="lmat">' + MP.F.tor(s.r, s.p) + '</div><p class="notation"><span class="hl">' + num(s.p) + '</span> × ' + num(s.r) + ' = ' + num(s.r * s.p) + '</p>'
        + '<p class="cap meta">эгнээ бүрд ' + num(s.p) + ' · ' + num(s.r) + ' эгнээ</p><div class="ctls">' + lstp('p', 'Эгнээ бүрд', s.p, 1, 6) + lstp('r', 'Эгнээ', s.r, 1, 6) + '</div>',
      stp: (id, d, s) => { if (id === 'r' || id === 'p') { s[id] = Math.max(1, Math.min(6, s[id] + d)); s.ok = 1; } }, done: s => !!s.ok },
    { init: { rot: false }, need: () => '«Эргүүлэх» товчийг дар.',
      say: s => (s.ok ? 'Одоо ' + (s.rot ? 4 : 3) + ' эгнээ, эгнээ бүрд ' + (s.rot ? 3 : 4) + '. Нийт 12 хэвээр.' : 'Торыг эргүүлбэл юу өөрчлөгдөх вэ?'),
      view: s => { const r = s.rot ? 4 : 3, p = s.rot ? 3 : 4; return '<div class="lmat">' + MP.F.tor(r, p) + '</div><p class="notation">' + (s.ok ? '4 × 3 = 3 × 4 = <span class="hl">12</span>' : num(p) + ' × ' + num(r) + ' = 12') + '</p>'
        + lcb('rot', 'Эргүүлэх', { wide: 1, ic: 'rot' }); },
      act: (v, s) => { if (v === 'rot') { s.rot = !s.rot; s.ok = 1; } }, done: s => !!s.ok },
    { init: { sp: 5 }, need: () => 'Тасархай шугамыг зөөж үз.',
      say: s => (s.ok ? 'Хоёр хэсгээ нэмбэл 7 × 6 гарна.' : '7 × 6 хэцүү юу? Торыг хоёр хуваая.'),
      view: s => '<div class="lmat">' + MP.F.tor(6, 7, { split: s.sp }) + '</div><p class="notation sm2">7 × 6 = <span class="lpa">' + num(s.sp) + ' × 6</span> + <span class="lpb">' + num(7 - s.sp) + ' × 6</span></p>'
        + '<p class="cap">' + num(s.sp * 6) + ' + ' + num((7 - s.sp) * 6) + ' = <span class="hl">42</span></p><div class="ctls">' + lstp('sp', 'Тасархай шугам', s.sp, 1, 6) + '</div>',
      stp: (id, d, s) => { if (id === 'sp') { s.sp = Math.max(1, Math.min(6, s.sp + d)); s.ok = 1; } }, done: s => !!s.ok }
  ] },
  g4_dec: { t: 'Аравтын бутархай', steps: [
    { init: { n: 0 }, need: () => '5 багана будаж 0,5 болго.',
      say: s => (s.n === 50 ? 'Бүтэн торны аравны 5 нь 0,5.' : 'Бүтэн тор = 1. 0,5 хүртэл будъя.'),
      view: s => '<div class="lmat">' + MP.F.grid100(s.n) + '</div><p class="notation"><span class="hl">' + esc(decC(s.n / 100)) + '</span> <span class="ls-sm">= ' + num(s.n) + ' нүд</span></p>'
        + '<div class="ctls">' + lcb('m', '− 0,1', { aria: '1 багана арилгах', dis: s.n <= 0 }) + lcb('p', '+ 0,1 (1 багана)', { aria: '1 багана будах', dis: s.n >= 100 }) + '</div>',
      act: (v, s) => { if (v === 'p' || v === 'm') s.n = Math.max(0, Math.min(100, s.n + (v === 'p' ? 10 : -10))); }, done: s => s.n === 50 },
    { init: { n: 0 }, need: () => '0,25 болтол буд. Илүү гарвал «Арилгах».',
      say: s => (s.n === 25 ? '0,5 бол 50 нүд, 0,25 бол 25 нүд. 50 > 25.' : 'Одоо 0,25-ыг будъя. Хэдэн нүд вэ?'),
      view: s => '<div class="two"><figure>' + MP.F.grid100(50) + '<figcaption>0,5</figcaption></figure><figure>' + MP.F.grid100(s.n, { alt: true }) + '<figcaption>' + esc(decC(s.n / 100)) + '</figcaption></figure></div>'
        + '<p class="notation sm2">' + (s.n === 25 ? '50 нүд <span class="hl">&gt;</span> 25 нүд' : num(s.n) + ' нүд') + '</p>'
        + '<div class="ctls">' + lcb('t', '+ 0,1', { aria: '0,1 нэмэх: 1 багана', dis: s.n > 90 }) + lcb('h', '+ 0,01', { aria: '0,01 нэмэх: 1 нүд', dis: s.n >= 100 }) + lcb('z', 'Арилгах', { dis: s.n === 0 }) + '</div>',
      act: (v, s) => { if (v === 't' && s.n <= 90) s.n += 10; if (v === 'h' && s.n < 100) s.n += 1; if (v === 'z') s.n = 0; }, done: s => s.n === 25 },
    { init: { v: 0.8 }, need: () => 'Цэгийг 0,25 дээр аваач.',
      say: s => (Math.abs(s.v - 0.25) < 1e-9 ? '0,25 нь 0 ба 0,5-ын яг дунд.' : '0,25 шулуун дээр хаана байх вэ?'),
      view: s => '<div class="lmat">' + MP.F.line01([{ v: 0.5, l: '0,5' }, { v: s.v, l: decC(s.v) }]) + '</div>'
        + '<div class="rng"><label for="lrg">Зөөх цэг: <b id="lrgv">' + esc(decC(s.v)) + '</b></label><input id="lrg" type="range" min="0" max="1" step="0.05" value="' + num(s.v) + '" aria-valuetext="' + esc(decC(s.v)) + '"></div>'
        + '<div class="ctls">' + lcb('m', '← 0,05', { aria: '0,05-аар багасгах', dis: s.v <= 0 }) + lcb('p', '0,05 →', { aria: '0,05-аар нэмэх', dis: s.v >= 1 }) + '</div>',
      act: (v, s) => { if (v === 'p' || v === 'm') s.v = Math.round(Math.max(0, Math.min(1, s.v + (v === 'p' ? 0.05 : -0.05))) * 100) / 100; },
      range: (x, s) => { if (isFinite(x)) s.v = Math.round(Math.max(0, Math.min(1, x)) * 20) / 20; }, done: s => Math.abs(s.v - 0.25) < 1e-9 },
    { init: { ch: null }, need: () => 'Аль нь их болохыг сонго.',
      say: s => (s.ch === '0,4' ? '0,4 = 0,40. 40 нүд нь 35-аас их.' : s.ch ? 'Хоёуланг нь зууны нэгээр бичье: 0,40 ба 0,35.' : 'Аль нь их вэ: 0,4 уу, 0,35 уу?'),
      view: s => (s.ch ? '<div class="two"><figure>' + MP.F.grid100(40) + '<figcaption>0,4 = 0,40</figcaption></figure><figure>' + MP.F.grid100(35, { alt: true }) + '<figcaption>0,35</figcaption></figure></div>'
          : '<p class="notation big">0,4 <span class="ls-sm">?</span> 0,35</p>')
        + '<div class="choice" role="group" aria-label="Аль нь их вэ">' + ['0,4', '0,35'].map(c => lcb('c' + c, c, { pr: s.ch === c })).join('') + '</div>'
        + (s.ch === '0,4' ? '<p class="ok-line">' + ico('ok') + ' Зөв! Цифр олон байх нь их гэсэн үг биш.</p>' : ''),
      act: (v, s) => { if (v === 'c0,4' || v === 'c0,35') s.ch = v.slice(1); }, done: s => s.ch === '0,4' }
  ] }
};
function lessonRich(mode, L) {
  const LD = LES[L.id], ST = LD.steps, p = pr(), t0 = Date.now();
  if (!Number.isInteger(L.i) || !ST[L.i]) { L.i = 0; L.s = Object.assign({}, ST[0].init); }
  document.body.setAttribute('data-les', '');
  const say = () => { const r = document.getElementById('srl'); if (r) { r.textContent = ''; r.textContent = ST[L.i].say(L.s); } }; // persistent live region
  const draw = sel => {
    const S = ST[L.i], s = L.s, ok = !!S.done(s), last = L.i === ST.length - 1;
    const dots = ST.map((_, i) => '<i class="' + (i < L.i ? 'on' : i === L.i ? 'now' : '') + '"></i>').join('');
    const foot = '<p class="ls-hint" id="lhint"' + (ok ? ' hidden' : '') + '>' + esc(S.need(s)) + '</p><button class="btn pri blk" type="button" data-a="lgo" id="lgo"' + (ok ? '' : ' aria-disabled="true" aria-describedby="lhint"') + '>'
      + (last ? 'Дасгал руу' : 'Цааш') + ' ' + ico('right') + '</button>' + (last ? '<button class="lnk ls-cl" type="button" data-a="lcl">Жишээгээр харъя</button>' : '');
    app.innerHTML = `<div class="lsn" data-les="${esc(L.id)}"><div class="qbar"><button class="ibtn" type="button" data-a="lx" aria-label="Хичээлийг хаах">${ico('close')}</button><div class="lsteps" role="progressbar" aria-label="Хичээлийн алхам" aria-valuemin="1" aria-valuemax="${num(ST.length)}" aria-valuenow="${num(L.i + 1)}">${dots}</div></div>
      <p class="lbl">Ойлгоё · ${esc(LD.t)} · ${num(L.i + 1)}/${num(ST.length)}</p><h1 class="ls-say" id="lsay" tabindex="-1">${esc(S.say(s))}</h1>
      <div class="ls-body">${S.view(s)}</div><div class="ls-foot">${foot}</div></div>`;
    const f = sel && app.querySelector(sel); if (f && !f.disabled && f.focus) f.focus({ preventScroll: true }); else if (sel) { const g = $('#lgo'); if (g && g.focus) g.focus({ preventScroll: true }); }
  };
  const finish = () => { E.logPush(p, { t: Date.now(), id: L.id, m: 't', ok: null, ms: Date.now() - t0 }); mem.lesson = null; save(); mem.it = null; document.body.removeAttribute('data-les'); practice(mode); Tu.changed(); };
  act.lc = b => { const S = ST[L.i], v = String(b.dataset.v || ''), m = /^(\w+):(-?1)$/.exec(v);
    if (m && S.stp) S.stp(m[1], +m[2], L.s); else if (S.act) S.act(v, L.s); draw('[data-a="lc"][data-v="' + esc(v) + '"]'); say(); };
  act.lgo = () => { const S = ST[L.i]; if (!S.done(L.s)) { const h = $('#lhint'); if (h) { h.hidden = false; h.textContent = ''; h.textContent = S.need(L.s); } const r = document.getElementById('srl'); if (r) { r.textContent = ''; r.textContent = S.need(L.s); } return; }
    if (L.i === ST.length - 1) return finish();
    L.i++; L.s = Object.assign({}, ST[L.i].init); draw('#lsay'); say(); scrollTo(0, 0); };
  act.lx = () => { const back = L.back; (mem.lOff = mem.lOff || {})[L.id] = 1; mem.lesson = null; mem.it = null; document.body.removeAttribute('data-les'); if (back) go(back); else practice(mode); };
  act.lcl = () => { L.classic = true; document.body.removeAttribute('data-les'); lessonView(mode); };
  act.lrg = (el, done) => { const S = ST[L.i]; if (!S.range) return; S.range(+el.value, L.s); if (done) { draw('#lrg'); say(); } else { const o = $('#lrgv'); if (o) o.textContent = decC(L.s.v); } };
  draw();
}
/* ---------- Classic lesson: offered after a drop or when stuck, and «Ойлгоё» for topics without a short lesson above
   (main idea -> worked example -> solve together -> on your own). The text follows the child's error kind and time (E.insight). */
function lessonView(mode) {
  freeRO(); document.body.removeAttribute('data-prac'); document.body.removeAttribute('data-les'); const p = pr(), L = mem.lesson; if (!L || !MP.byId[L.id]) { mem.lesson = null; return practice(mode); }
  if (LES[L.id] && !L.classic) return lessonRich(mode, L);
  const id = L.id, sk = MP.byId[id], ins = E.insight(p, id), k = L.k && L.k !== 'unk' ? L.k : (ins.k || L.k), t0 = Date.now(), o = Math.floor(Math.random() * 60);
  const ex1 = pickB(id, 1, o), ex2 = pickB(id, 1, o + 7); let step = 0, shown = Math.min(1, (ex2.sol || []).length - 1);
  const end = () => { E.logPush(p, { t: Date.now(), id, m: 't', ok: null, ms: Date.now() - t0 }); mem.lesson = null; save(); mem.it = null; practice(mode); Tu.changed(); };
  const pre = sk.p.map(x => MP.byId[x]).find(Boolean);
  const body = () => {
    if (step === 0) return `<h2>Гол санаа</h2><p class="big-tip">${sk.tip}</p>
      ${k && ADV[k] ? `<div class="fb ex"><b>Чиний алдаанаас харахад:</b> ${ADV[k]}</div>` : ''}
      ${ins.slow ? `<p class="fb no">Энэ сэдэв дээр нэг бодлогод дунджаар ${secs(ins.avg)} зарцуулж байна. Тиймээс алхмуудыг жижиг болгож, нэг нэгээр нь хамт бодъё.</p>` : ''}
      ${k === 'read' && Tu.canSpeak() ? `<p><button class="btn lt sm" data-a="lsay">${ico('speak')} Гол санааг уншиж өгөх</button></p>` : ''}
      ${(k === 'pre' || ins.idk >= 3) && pre ? `<p class="sm">Энэ сэдэв «${pre.t}» (${pre.gr}-р анги) дээр тулгуурладаг. Тэнд эргэлзээ байвал «Миний хөтөлбөр»-өөс давтаж болно.</p>` : ''}
      <div class="row"><button class="btn big-b" data-a="ls" data-n="1">Жишээгээр харъя</button><button class="btn lt" data-a="lai">AI багшаар тайлбарлуулах</button></div>`;
    if (step === 1) return `<h2>Жишээгээр харъя</h2><p class="sm mut">Алхам бүрийг уншаад «Дараагийн алхам» дар. Алхам бүр дээр «Яагаад ингэв?» гэж өөрөөсөө асуугаарай.</p><div class="ex-box">${itemHTML(ex1, { noAns: true })}${sv(ex1, sk, false)}</div>
      <div class="row"><button class="btn big-b" data-a="ls" data-n="2">Ойлголоо, хамтдаа бодъё</button><button class="btn lt" data-a="ls" data-n="0">Буцах</button></div>`;
    return `<h2>Хамтдаа бодъё</h2>${itemHTML(ex2)}${(ex2.sol || []).length > 1 ? `<div class="fade"><b>Алхмууд:</b><ol class="steps">${ex2.sol.slice(0, shown).map(x => `<li>${x}</li>`).join('')}</ol></div>` : ''}
      <div class="row act-row" id="lbtn"><button class="btn" data-a="gsub">Шалгах</button>${shown < (ex2.sol || []).length ? '<button class="btn o" data-a="gmore">Дараагийн алхам</button>' : ''}</div><div id="fb" aria-live="polite"></div>`;
  };
  const draw = () => {
    app.innerHTML = `<div class="prac lesson-v"><p class="sm mut" style="margin:0">${sk.gr}-р анги · ${sk.c} · Онолын хичээл</p><h1 class="h2">${sk.t}</h1>
      <ol class="lv-step">${['Гол санаа', 'Жишээ', 'Хамтдаа'].map((t, i) => `<li class="${i < step ? 'done' : i === step ? 'on' : ''}">${t}</li>`).join('')}</ol>
      <div class="card qcard pop">${body()}</div><div class="row" style="margin-top:14px"><button class="btn lt" data-a="lend">Өөрөө бодъё</button></div></div>`;
    selAct(); bindSv(); const f = app.querySelector('input.in'); f && f.focus({ preventScroll: true }); scrollTo(0, 0);
  };
  act.ls = b => { step = +b.dataset.n; draw(); }; act.lend = end; act.lsay = () => Tu.speak(Tu.plain(sk.tip));
  act.lai = () => Tu.ask(`«${Tu.plain(sk.t)}» сэдвийн гол санааг 3–4 богино өгүүлбэрээр, ${num(p.gr)}-р ангийн хүүхдэд ойлгомжтой энгийн жишээгээр тайлбарлаад өгөөч. ${k && MP.K[k] ? 'Миний гаргадаг алдаа: ' + MP.K[k] + '.' : ''}`);
  act.gmore = () => { shown = Math.min((ex2.sol || []).length, shown + 1); const keep = readIn(ex2); draw(); const i = app.querySelector('input.in'); if (i && typeof keep === 'string') i.value = keep; };
  act.gsub = () => { const res = MP.check(ex2, readIn(ex2)); const fbx = $('#fb'); if (res.bad) { fbx.innerHTML = `<p class="fb">${res.msg}</p>`; badFocus(res); return; }
    if (res.ok) { MP.Snd.ok(); fbx.innerHTML = `<div class="fb ok pop"><b>Зөв! Чи чадаж байна.</b> Одоо Хялбар түвшний бодлогыг өөрөө бодъё.</div>`; $('#lbtn').innerHTML = '<button class="btn big-b" data-a="lend" id="lgo">Өөрөө бодох</button>'; $('#lgo').focus(); return; }
    MP.Snd.bad(); if (shown < (ex2.sol || []).length) { shown++; const keep = readIn(ex2); draw(); const i = app.querySelector('input.in'); if (i && typeof keep === 'string') i.value = keep; $('#fb').innerHTML = '<div class="fb no pop">Таарсангүй. Нэг алхам нэмж харуулъя: түүнийг ашиглаад дахин оролдоорой.</div>'; }
    else { fbx.innerHTML = `<div class="fb ex pop"><b>Хариу:</b> ${MP.ansText(ex2)}. Алхмуудыг дахин нэг хараад, өөрөө шинэ бодлого бодъё.</div>`; $('#lbtn').innerHTML = '<button class="btn" data-a="lend">Өөрөө бодох</button>'; } };
  draw();
}
V.learn = () => practice('learn');
V.review = () => practice('review');
V.challenge = () => practice('challenge');
V.mix = () => practice('mix');
/* Mixed review «Холимог давтлага»: card markup (rendered by practice()) for the end of today's run, with the results
   applied once, or for why the run is not open. */
function mixEnd(p, settled) {
  const m = p.mix, today = m && m.d === E.dKey(Date.now()); let res = settled || null;
  if (res) { /* an earlier day's run, already judged by E.mixSettle */ } else if (today && !m.done && m.r.length >= m.q.length) { res = E.challengeFinish(p); mem.mixRes = res; save(); } else if (today && m.done) res = mem.mixRes || null;
  const av = E.challengeAvail(p), kept = x => (x.to === 'mast' ? 'Эзэмшсэн' : 'Чадварлаг') + ' хэвээр', TO = x => (x.part ? kept(x) + ' (дуусаагүй)' : x.to === 'mast' && x.from !== 'mast' ? 'Эзэмшсэн боллоо' : x.ok === x.n || x.ok ? kept(x) : x.to === 'learn' ? 'Хүнд шатаар дахин бэхжүүлнэ' : 'Чадварлаг шатанд буцлаа');
  const body = res ? `<h1 class="h2">${settled ? 'Өмнөх холимог давтлагын дүн' : 'Холимог давтлага дууслаа'}</h1><ul>${res.map(x => `<li>${T(x.id)}: <b>${num(x.ok)}/${num(x.n)}</b> · ${TO(x)}</li>`).join('')}</ul><p class="sm mut">${settled ? 'Хариулсан бодлогууд л тооцогдлоо. Өнөөдрийнхийг нүүр хуудаснаас эхлүүлж болно.' : 'Дараагийн холимог давтлага маргааш.'}</p>`
    : av.done ? '<h1 class="h2">Өнөөдрийн холимог давтлага хийгдсэн</h1><p>Маргааш дахин нээгдэнэ.</p>'
    : `<h1 class="h2">Холимог давтлага одоохондоо хаалттай</h1><p>Өчигдөр буюу түүнээс өмнө Чадварлаг болсон ${num(av.need)} сэдэв хэрэгтэй. Одоо: ${num(av.have)}.</p>`;
  return `<div class="card g prac">${body}<a class="btn" href="#home">Нүүр рүү</a></div>`;
}
/* Step 9 moments after a correct answer. Two calm, one-off events: the daily line is reached (grades 3-6), and a week turns
   active. Neither is a loss warning, nothing repeats, and the child can keep going or leave. */
const goalSnap = p => ({ n: E.dayN(p) });
// weekActive comes from the engine (act.b marker): once per week, also after a reload or a second tab. Both calm moments live in
// ONE dialog when they coincide, so closing it with Escape or the backdrop can never swallow the second message.
function goalMoments(p, before, a, dr) {
  const ln = E.line(p), crossed = ln && before.n < ln.T && ln.n >= ln.T, wk = a && a.weekActive ? E.weekAct(p) : null;
  // Step 16: grades 3-9 see the bundle and the mastery drop in the same calm dialog; grades 10-12 get a toast only.
  const dd = dr && !dQuiet(p) ? { bun: !!dr.b, m: dr.m } : null; if (dr && dr.m && dQuiet(p)) toast(Pet.D.S.mastQuiet);
  if (crossed || wk || (dd && dd.m)) setTimeout(() => calmMoment(p, crossed ? ln : null, wk, dd), 700);
}
function calmMoment(p, ln, wk, dd) {
  const skill = wk && wk.skill ? '<p>«' + esc(T(wk.skill)) + '» сэдвээр ахилаа.</p>' : '';
  const weekH = wk ? '<h2>' + (young(p) ? 'Идэвхтэй долоо хоног боллоо!' : 'Энэ долоо хоног идэвхтэй боллоо.') + '</h2>' + skill : '';
  const dayH = ln ? '<h2>Өнөөдрийн даалгавар биеллээ</h2><p>' + fmtN(ln.T) + ' бодлого бодлоо. Сайн ажиллалаа.</p><p>Одоо амарч болно. Хүсвэл үргэлжлүүлж болно.</p>' : '';
  const S = Pet.D.S, m = dd && dd.m, mi = m && m.id ? Pet.D.item(m.id) : null;
  const mastH = m ? '<h2>' + esc(S.mastTitle) + '</h2>' + (mi ? '<div class="d-got">' + dPrev(p, mi.id, m.s, 0) + '<p><b>' + esc(mi.n) + '</b> ' + dTier(mi.t) + '<br><span class="sm mut">' + esc(Pet.D.code(m.s)) + '</span></p></div><p>' + esc(S.mastLead) + '</p>' : '<p>' + esc(S.tokenLead) + '</p>') : '';
  const bunH = dd && dd.bun ? '<p class="d-arr"><b>' + esc(S.bunArrived) + '</b></p>' : '';
  dialog(dayH + weekH + mastH + bunH + '<div class="row">' + (dd && dd.bun ? '<button class="btn pri" data-d="bun">' + esc(S.bunOpen) + '</button>' : '') + (ln ? '<button class="btn" data-d="home">Нүүр хуудас</button>' : '') + '<button class="btn lt" data-d="x">' + (dd && dd.bun ? esc(S.later) : 'Үргэлжлүүлэх') + '</button></div>', { bun: () => { setTimeout(() => bundleDlg(p), 0); }, home: () => { go('home'); }, x: () => { } }, 'celebrate');
}

/* ================= Step 16: drops («Олз») — weekly bundle, mastery drop, wardrobe, «Ур сорил» =================
   The engine only reports weekActive / proven; everything about items lives in Pet.D. The roll seed is drawn here once
   (crypto) and stored with the bundle, so a reload, a second tab or a clock change cannot roll again. Nothing is ever
   taken away: no timers, no money, no trading. */
const dOn = p => !!(p && p.pet) && p.doff !== true;
const dQuiet = p => !!p && p.gr >= 10; // grades 10-12: no modal, only the dot on the pet tab and a short toast
const dDot = p => dOn(p) && Pet.D.pending(p.pet) ? '<i class="ndot" aria-hidden="true"></i><span class="sr"> (шинэ)</span>' : '';
// Preview: the pet wearing this one drop; shop items in the same slot are left out so the drop is what you see.
const dPrev = (p, id, s, f) => { const it = Pet.D.item(id), pv = it && Array.isArray(p.pet.wear) ? Object.assign({}, p.pet, { wear: p.pet.wear.filter(w => !Pet.D.SLOT[it.ty].includes(w)) }) : p.pet; return Pet.view(pv, { grade: p.gr, context: 'list', drops: [[id, s, f]] }); };
const dTier = t => `<span class="tr tr${num(t)}">${Pet.D.tierMark(t)}${esc(Pet.D.TIERS[t] || '')}</span>`;
// The published odds with each tier's shape, the honest fallback line and the pity rule.
const dOdds = () => { const PD = Pet.D, PS = PD.S; return `<p class="sm d-pub">${esc(PS.oddsHead)} ${PD.TIERS.map((t, i) => `<span class="d-od">${dTier(i)} ${num(PD.ODDS[i])} %</span>`).join(' ')}</p><p class="sm d-pub">${esc(PS.fallback)} ${esc(PS.pity)}</p>`; };
// A mixed review left open on an earlier day is judged by E.mixSettle. A skill that became Эзэмшсэн there earns the same
// mastery drop (and calm moment) as on the same-day path in practice(). Returns E.mixSettle's result.
function settleMix(p) {
  const res = E.mixSettle(p); if (!res) return null; save();
  if (res.some(x => x.to === 'mast' && x.from !== 'mast')) { const a = { proven: true }, before = goalSnap(p); goalMoments(p, before, a, dropsAfter(p, a)); }
  return res;
}
function dropsAfter(p, a) {
  // The answer is already saved: a failing drop must never cost the child the feedback or the points.
  try {
    if (!dOn(p) || !a || !(a.weekActive || a.proven)) return null; const pt = Pet.fix(p.pet), PD = Pet.D, now = Date.now();
    const b = a.weekActive ? PD.grant(pt, { now, seed: PD.seed() }) : null, m = a.proven ? PD.mastery(pt, { now, seed: PD.seed() }) : null;
    if (!b && !m) return null; save(); chrome(mem.view); return { b, m };
  } catch (e) { return null; }
}
// The oldest waiting bundle: three cards, choose one. done() redraws the caller (the pet room) afterwards.
function bundleDlg(p, done) {
  if (!dOn(p)) return; const pt = Pet.fix(p.pet), PD = Pet.D, PS = PD.S, b = Array.isArray(pt.bq) ? pt.bq[0] : null; if (!b || !Array.isArray(b.o)) return;
  const n = pt.bq.length, card = (o, i) => { const it = PD.item(o[0]);
    return it ? `<button class="d-off" data-d="c" data-i="${num(i)}"><span class="d-pv">${dPrev(p, it.id, o[1], 0)}<span class="d-pi">${PD.icon(it.id, o[1], 0)}</span></span><b>${esc(it.n)}</b>${dTier(it.t)}<span class="sm mut">${esc(PD.typeName(it.ty))} · ${esc(PD.code(o[1]))}</span><span class="d-pick">${esc(PS.pick)}</span></button>`
      : `<button class="d-off" data-d="c" data-i="${num(i)}"><span class="d-pv d-tk">${ico('star', 'fill')}</span><b>${esc(PS.token)}</b><span class="sm mut">${esc(PS.tokenLead)}</span><span class="d-pick">${esc(PS.pick)}</span></button>`; };
  dialog(`<h2>${esc(PS.bunTitle)}</h2><p>${esc(PS.bunLead)}</p><div class="d-offs">${b.o.map(card).join('')}</div>${dOdds()}<p class="sm mut">${esc(PS.fairBun)}${n > 1 ? ' ' + esc(PS.bunWait(n)) + '.' : ''}</p><div class="row"><button class="btn lt" data-d="x">${esc(PS.later)}</button></div>`,
    { c: bb => { const got = PD.choose(pt, +bb.dataset.i, { now: Date.now(), seed: PD.seed(), r: b.r, w: b.w }); if (!got) return; save(); MP.Snd.ok(); chrome(mem.view); setTimeout(() => gotDlg(p, got, done), 0); }, x: () => { done && done(); } }, 'wide d-bun');
  // Focus the dialog, not the first card: a focus ring on one offer would read as a suggestion.
  const dc = document.querySelector('.d-bun'); if (dc && dc.setAttribute) { dc.setAttribute('tabindex', '-1'); dc.focus({ preventScroll: true }); }
}
function gotDlg(p, got, done) {
  const PD = Pet.D, PS = PD.S, pt = p.pet, it = got && got.id ? PD.item(got.id) : null, more = Array.isArray(pt.bq) && pt.bq.length > 0;
  const gotH = it ? `<h2>${esc(PS.got)}</h2><div class="d-got">${dPrev(p, it.id, got.s, 0)}<p><b>${esc(it.n)}</b> ${dTier(it.t)}<br><span class="sm mut">${esc(PD.typeName(it.ty))} · ${esc(PD.code(got.s))}</span></p></div>` : `<h2>${esc(PS.token)}</h2><p>${esc(PS.tokenLead)}</p>`;
  dialog(gotH + `<div class="row">${it ? `<button class="btn pri" data-d="w">${esc(PS.wearNow)}</button>` : ''}${more ? `<button class="btn" data-d="n">${esc(PS.bunOpen)}</button>` : ''}<button class="btn lt" data-d="x">${esc(PS.ok)}</button></div>`,
    { w: () => { if (!PD.worn(pt).includes(it.id)) PD.wear(pt, it.id); save(); done && done(); }, n: () => { setTimeout(() => bundleDlg(p, done), 0); }, x: () => { done && done(); } }, 'celebrate d-res');
}
// Шүүгээ: the drop wardrobe, grouped by type, above the shop wardrobe.
function dropTab(p, pt) {
  const PD = Pet.D, PS = PD.S; if (p.doff === true) return `<p class="sm mut d-offn">${esc(PS.offNote)}</p>`;
  const inv = (Array.isArray(pt.inv) ? pt.inv : []).filter(x => x && PD.item(x.id)), W = PD.worn(pt), now = Date.now(), nq = Array.isArray(pt.bq) ? pt.bq.length : 0;
  const fl = PD.TYPES.some(t => t[0] === mem.dflt) ? mem.dflt : 'all';
  const cell = x => { const it = PD.item(x.id), on = W.includes(x.id), lab = it.n + ', ' + PD.TIERS[it.t] + ', ' + (on ? PS.wornA : PS.bareA) + (x.f === 1 ? ', ' + PS.fancy : '');
    return `<button class="d-it${on ? ' on' : ''}${x.f === 1 ? ' fz' : ''}" data-r="dsheet" data-id="${esc(x.id)}" aria-label="${esc(lab)}"><span class="d-ic">${PD.icon(x.id, x.s, x.f)}</span>${dTier(it.t)}<b>${esc(it.n)}</b>${x.f === 1 ? `<span class="tag d-fz">${esc(PS.fancy)}</span>` : ''}<span class="sm d-st">${esc(on ? PS.worn : PS.bare)}</span></button>`; };
  const groups = PD.TYPES.filter(([t]) => fl === 'all' || fl === t).map(([t, n]) => { const L = inv.filter(x => PD.item(x.id).ty === t); return L.length ? `<h4 class="d-h">${esc(n)}</h4><div class="d-inv">${L.map(cell).join('')}</div>` : ''; }).join('');
  return `${nq ? `<div class="d-ban"><p><b>${esc(PS.bunArrived)}</b>${nq > 1 ? ' ' + esc(PS.bunWait(nq)) + '.' : ''}</p><button class="btn pri" data-r="dbun">${esc(PS.bunOpen)}</button></div>` : ''}
    <h3>${esc(PS.invTitle)} <span class="sm mut">${esc(PS.count(inv.length, PD.CAT.length))}</span></h3>${(pt.tk | 0) > 0 ? `<p class="sm">${esc(PS.tokens(pt.tk | 0))}</p>` : ''}
    ${inv.length ? `<div class="row d-flt" role="group" aria-label="Төрлөөр шүүх">${[['all', PS.all]].concat(PD.TYPES.filter(([t]) => inv.some(x => PD.item(x.id).ty === t))).map(([t, n]) => `<button class="chip sm" data-r="dflt" data-t="${esc(t)}" aria-pressed="${t === fl ? 'true' : 'false'}">${esc(n)}</button>`).join('')}</div>${groups || `<p class="sm mut">${esc(PS.invEmpty)}</p>`}<p class="sm mut">${esc(PS.slots)}</p>` : `<p class="sm mut d-empty">${esc(PS.invEmpty)}</p>`}`;
}
// One item up close: the pet wearing it, its tier and code, wear / take off, and «Ур сорил» when today's try is open.
function itemSheet(p, id, redraw, leave) {
  const PD = Pet.D, PS = PD.S, pt = p.pet, it = PD.item(id), x = PD.inst(pt, id); if (!it || !x) return;
  const on = PD.worn(pt).includes(id), ts = PD.trialState(pt, id, Date.now());
  const tr = ts === 'ok' || ts === 'token' ? `<button class="btn" data-d="t">${esc(ts === 'token' ? PS.trialToken : PS.trial)}</button>` : '';
  const why = ts === 'today' ? PS.trialToday : ''; // a finished item already shows the «Гоёмсог өнгөлгөө» badge
  dialog(`<h2>${esc(it.n)}</h2><div class="d-got${x.f === 1 ? ' fz' : ''}">${dPrev(p, id, x.s, x.f)}<p>${dTier(it.t)}<br><span class="sm mut">${esc(PD.typeName(it.ty))} · ${esc(PD.code(x.s))}</span>${x.f === 1 ? `<br><span class="tag d-fz">${esc(PS.fancy)}</span>` : ''}</p></div>${why ? `<p class="sm mut">${esc(why)}</p>` : ''}<div class="row"><button class="btn pri" data-d="w" aria-pressed="${on ? 'true' : 'false'}">${esc(on ? PS.remove : PS.wear)}</button>${tr}<button class="btn lt" data-d="x">${esc(PS.back)}</button></div>`,
    { w: () => { if (PD.wear(pt, id)) { save(); MP.Snd.pop(); } redraw && redraw(); }, t: () => { setTimeout(() => trialAsk(p, id, leave), 0); }, x: () => { } }, 'd-sheet');
}
// «Ур сорил»: 8 problems from the child's recently practised skills at their level. No E.answer: no mastery credit, no
// points, no hunger; one attempt per item per day (PD.trialStart stamps it), nothing is lost on a low score.
function trialItems(p) {
  const ids = []; for (let i = p.log.length - 1; i >= 0 && ids.length < 4; i--) { const l = p.log[i]; if (l && typeof l.id === 'string' && MP.skId(l.id) === l.id && MP.byId[l.id] && !ids.includes(l.id)) ids.push(l.id); }
  if (!ids.length) return []; const r = Pet.D.rng(Pet.D.seed()), base = ids.map(() => Math.floor(r() * 997)), out = [];
  for (let k = 0; k < Pet.D.TRIAL; k++) { const j = k % ids.length, id = ids[j], s = p.sk[id], lv = Math.max(1, Math.min(3, (s && s.lv) | 0 || 1)), b = E.bank(id, lv); if (b.length) out.push(b[(base[j] + Math.floor(k / ids.length) * 7) % b.length]); }
  return out.length === Pet.D.TRIAL ? out : [];
}
function trialAsk(p, id, leave) {
  const PD = Pet.D, PS = PD.S, pt = p.pet, it = PD.item(id), x = PD.inst(pt, id), st = PD.trialState(pt, id, Date.now()); if (!it || !x || st === 'none' || st === 'done') return;
  if (st === 'today') return toast(PS.trialToday);
  const qs = trialItems(p); if (!qs.length) return dialog(`<h2>${esc(PS.trial)}</h2><p>${esc(PS.noSkills)}</p><div class="row"><button class="btn" data-d="x">${esc(PS.ok)}</button></div>`, { x: () => { } });
  dialog(`<h2>${esc(PS.trial)}: ${esc(it.n)}</h2><div class="d-got">${dPrev(p, id, x.s, 0)}${dPrev(p, id, x.s, 1)}</div><p>${esc(PS.trialLead)}</p><div class="row"><button class="btn pri" data-d="go">${esc(st === 'token' ? PS.trialToken : PS.trialGo)}</button><button class="btn lt" data-d="x">${esc(PS.back)}</button></div>`,
    { go: () => { if (!PD.trialStart(pt, id, Date.now())) return; save(); mem.trial = { id, qs, i: 0, right: 0, fb: null }; mem.sel = null; leave && leave(); go('trial'); }, x: () => { } });
}
V.trial = function () {
  freeRO(); const p = pr(), T0 = mem.trial, PD = Pet.D, PS = PD.S; if (!p) return go('home');
  // Opened without a started trial (a bookmark, the back button): say where trials start instead of bouncing.
  if (!p.pet || !T0 || !PD.inst(p.pet, T0.id) || !PD.item(T0.id)) { mem.trial = null; app.innerHTML = `<div class="prac"><div class="card"><h1 class="h2">${esc(PS.trial)}</h1><p>${esc(PS.trialPick)}</p><div class="row"><a class="btn pri" href="#buddy">${esc(PS.back)}</a></div></div></div>`; return; }
  const it = PD.item(T0.id), n = T0.qs.length; let h;
  if (T0.i >= n) { if (!T0.end) { T0.end = 1; T0.pass = PD.trialEnd(p.pet, T0.id, T0.right); save(); T0.pass ? MP.Snd.mast() : MP.Snd.ok(); } const x = PD.inst(p.pet, T0.id);
    h = `<div class="prac"><div class="card trial-r pop"><h1 class="h2">${esc(T0.pass ? PS.passT : PS.failT)}</h1><div class="d-got">${dPrev(p, T0.id, x.s, x.f)}</div><p>${esc(T0.pass ? PS.passL(T0.right) : PS.failL(T0.right))}</p><div class="row"><a class="btn pri" href="#buddy">${esc(PS.back)}</a></div></div></div>`; }
  else { const q = T0.qs[T0.i], fb = T0.fb;
    h = `<div class="prac trial"><div class="ph-row"><a class="ibtn" href="#buddy" aria-label="${esc(PS.back)}">${ico('close')}</a><div class="ttl"><p class="eyebrow">${esc(PS.trial)} · ${esc(it.n)}</p><h1 class="h2">${esc(PS.of(T0.i + 1, n))}</h1></div></div>
      <div class="card qcard">${itemHTML(q, { noAns: !!fb })}<div id="fb" aria-live="polite">${fb ? `<div class="fb ${fb.ok ? 'ok' : 'ex'} pop"><b>${esc(fb.ok ? PS.right : PS.answer)}</b>${fb.ok ? '' : ' ' + MP.ansText(q)}</div>` : ''}</div>
      <div class="row act-row" id="btns">${fb ? `<button class="btn" data-a="tnext" id="nx">${esc(T0.i + 1 >= n ? PS.ok : PS.next)}</button>` : `<button class="btn" data-a="submit">${esc(PS.check)}</button><button class="btn lt" data-a="tidk">${esc(PS.skip)}</button>`}</div></div></div>`;
    act.submit = () => { if (T0.fb) return; const res = MP.check(q, readIn(q)); if (res.bad) { toast(MP.strip(String(res.msg || ''))); badFocus(res); return; } T0.fb = { ok: !!res.ok }; if (res.ok) T0.right++; res.ok ? MP.Snd.ok() : MP.Snd.hint(); V.trial(); };
    act.tidk = () => { if (T0.fb) return; T0.fb = { ok: false }; MP.Snd.hint(); V.trial(); };
    act.tnext = () => { T0.i++; T0.fb = null; mem.sel = null; V.trial(); scrollTo(0, 0); }; }
  app.innerHTML = h; selAct(); const f = app.querySelector('#nx') || app.querySelector('input.in'); f && f.focus({ preventScroll: true });
};
// Parent / teacher card: the switch, the published odds next to what was observed, and the last drops.
function dropCard(p) {
  if (!p.pet) return ''; const PD = Pet.D, PS = PD.S, pt = Pet.fix(p.pet), off = p.doff === true, dr = Array.isArray(pt.dr) && pt.dr.length === 5 ? pt.dr : [0, 0, 0, 0, 0], tot = dr.reduce((a, b) => a + (b | 0), 0), L = (Array.isArray(pt.dl) ? pt.dl : []).slice(-8).reverse();
  return `<div class="card d-par"><h3>${esc(PS.sw)}</h3><p class="sm">${esc(off ? PS.pOff(p.name) : PS.pLead)}</p><p class="sm mut">${esc(PS.fair)} ${esc(PS.pKeep)}</p>
    <table class="d-odds"><thead><tr><th>${esc(PS.pTier)}</th><th class="num">${esc(PS.pPub)}</th><th class="num">${esc(PS.pSeen)}</th></tr></thead><tbody>${PD.TIERS.map((t, i) => `<tr><td>${dTier(i)}</td><td class="num">${num(PD.ODDS[i])} %</td><td class="num">${num(dr[i])}${tot ? ' (' + num(Math.round(dr[i] / tot * 100)) + ' %)' : ''}</td></tr>`).join('')}</tbody></table><p class="sm mut">${esc(PS.pity)}</p>
    ${L.length ? `<h4>${esc(PS.pLog)}</h4><ul class="nice d-log">${L.map(e => { const it = PD.item(e[2]); return `<li><b>${esc(it ? it.n : PS.token)}</b> · ${esc(PD.TIERS[e[1]] || '')} · ${esc(PS.src[e[3]] || '')} · ${esc(wkLabel(e[0]))}</li>`; }).join('')}</ul>` : `<p class="sm mut">${esc(PS.pNone)}</p>`}
    <button class="btn o" data-a="dsw" aria-pressed="${off ? 'true' : 'false'}">${esc(off ? PS.swShow : PS.swHide)}</button></div>`;
}

/* ================= АНГИ: one grade page for #path, #map and #grade (redesign spec-final §3.3) =================
   A student sees their own grade: progress (E.gradeProg), the next step with the one green button, and «Ойлгоё» /
   «Дасгал» rows per topic. Other roles pick a grade with chips (mem.mapG only, no profile is created) and get each
   topic's curriculum details instead; a parent also sees the child's levels on the child's grade. The per-topic
   «Сорилт» of the mockup is left out: the app's challenge mode is not per topic (E.challengeItem picks one).
   Accordion state lives in mem.gOpen only (spec §7: nothing new is saved). */
function srcOf(k) { if (k.gr <= 5) return `Шинэчилсэн бага боловсролын хөтөлбөр (БШУ-ны сайдын А/46, 2026; 3–5-р ангид 2027–2028 оны хичээлийн жилээс) · код ${esc(k.c)}. Одоо мөрдөж буй 2019 хөтөлбөрт: ${num(k.c19 || k.gr)}-р анги.`; return `${k.gr <= 9 ? 'Суурь' : 'Бүрэн дунд'} боловсролын математикийн суралцахуйн удирдамж (2019) · зорилт ${esc(k.c)}${k.el ? ' · сонгон судлах' : ''}.`; }
const gWide = () => { try { return !!matchMedia('(min-width:1024px)').matches; } catch (e) { return false; } };
const ysq = (lv, now) => `<i class="sq mi ysq l${num(lv)}${now ? ' now' : ''}" aria-hidden="true"></i>`;
function gradePage() {
  freeRO(); const r = role(), me = r === 'student' ? pr() : null, kid = r === 'parent' ? pr() : null;
  const g = me ? me.gr : MP.GRADES.includes(mem.mapG) ? mem.mapG : kid ? kid.gr : 3; if (!me) mem.mapG = g;
  const p = me || (kid && kid.gr === g ? kid : null); // whose levels are drawn; null = the curriculum only
  const Yp = MP.Year.plan(g), L = Yp.L, units = unitsOf(L), lv = k => (p ? E.mlevel(p, k.id) : 0), okOf = ks => ks.filter(([k]) => lv(k) >= 3).length;
  const gp = p ? E.gradeProg(p, g) : null, okN = gp ? gp.prof + gp.mast + gp.dp : 0; // mlevel 3+ = Чадварлаг (ok or diagnosed) or Эзэмшсэн
  const low = me ? MP.skills.filter(k => k.gr < g && !k.el && (['gap', 'learn'].includes((me.sk[k.id] || {}).st) || me.stack.includes(k.id))).sort((a, b) => a.gr - b.gr || MP.Year.ord(a.id) - MP.Year.ord(b.id)) : [];
  const el = MP.skills.filter(k => k.el && (me ? k.gr <= g : k.gr === g)), nx = me && okOf(L.map(k => [k])) >= L.length * .8 ? MP.skills.filter(k => !k.el && k.gr === g + 1) : [];
  const G = [].concat(low.length ? [{ key: 'low', lbl: 'Суурь', n: 'Нөхөх суурь', ks: low.map(k => [k, null]), low: true }] : [],
    units.map((u, i) => ({ key: String(i), lbl: 'Бүлэг ' + (i + 1), n: u.n, ks: u.ks })),
    nx.length ? [{ key: 'nx', lbl: 'Урагшлах', n: (g + 1) + '-р ангийн сэдэв', ks: nx.map(k => [k, null]) }] : [],
    el.length ? [{ key: 'el', lbl: 'Заавал биш', n: 'Сонгон судлах сэдэв', ks: el.map(k => [k, null]) }] : []);
  const dg = me ? me.diags[me.diags.length - 1] : null, tgt = me ? (me.cur ? MP.sk(me.cur) : dg ? E.nextSteps(me, 1)[0] : null) : null;
  const nowId = tgt ? tgt.id : Yp.cur >= 0 ? L[Yp.cur].id : null, inG = id => G.find(x => x.ks.some(([k]) => k.id === id));
  const curG = (nowId && inG(nowId)) || G.find(x => !x.low) || G[0], curKey = curG ? curG.key : '';
  const GO = mem.gOpen = mem.gOpen || {}, O = GO[r + ':' + g] = GO[r + ':' + g] || {}, wide = gWide(), isOpen = k => (Object.hasOwn(O, k) ? O[k] : wide || k === curKey);
  // Year grid: one row per unit (the make-up row first), one level mark per topic; each row is one sentence for screen readers.
  const yrow = x => { const M = x.ks.length, K = okOf(x.ks), say = `${x.lbl.toLowerCase()} ${x.n}: ${p ? `${M} сэдвээс ${K} Чадварлаг эсвэл Эзэмшсэн` : `${M} сэдэв`}`;
    return `<div class="g-yrow${x.low ? ' low' : ''}" role="img" aria-label="${esc(say)}"><span class="ul" aria-hidden="true">${esc(x.n)}</span><span class="sqs" aria-hidden="true">${x.ks.map(([k]) => ysq(lv(k), k.id === nowId)).join('')}</span></div>`; };
  const year = `<section class="g-year card" aria-labelledby="g-yh"><h2 id="g-yh">Жилийн зураг</h2>${p ? mlegend() : ''}<div class="g-yrows">${G.filter(x => x.low || /^\d+$/.test(x.key)).map(yrow).join('')}</div><p class="meta">${p ? 'Тэмдэг бүр нэг сэдэв. ' : 'Тэмдэг бүр нэг сэдэв, ангийн хуваарийн дарааллаар. '}${Yp.over ? 'Багш хуваарийг тааруулсан.' : 'Хуваарь ойролцоо.'}</p></section>`;
  const nextCard = () => nextCardHTML(me, gNext(me), 'g-next'); // the same card and numbers as the home hero
  const tagOf = (k, i) => (i == null ? (k.gr !== g ? `<span class="tag gap">${num(k.gr)}-р анги</span>` : k.el ? '<span class="tag el">сонгон</span>' : '')
    : p && (p.sk[k.id] || {}).st === 'gap' ? '<span class="tag gap">Нөхөх</span>' : i === Yp.cur ? '<span class="tag now">Одоо</span>' : '');
  const doH = k => { const l = lv(k), nd = E.need(me, k.id); return l >= 3 ? 'Давтах' : nd.next && nd.need && l ? `${nd.need} зөв → ${nd.next === 'ok' ? 'Чадварлаг' : MP.LV[nd.next] + ' шат'}` : 'Хялбар шатнаас'; };
  const skB = ([k, i]) => { const cur = me && me.cur === k.id;
    return `<div class="g-sk${cur ? ' now' : ''}"><h3><span class="g-skt">${me ? '' : `<span class="meta">${esc(k.c)}</span> `}${esc(k.t)}</span>${p ? mch(p, k.id) : ''}${tagOf(k, i)}</h3>${me
      ? `<ul class="g-its"><li><button class="g-it" data-a="les" data-id="${esc(k.id)}"><span class="ty">${ico('eye')}</span><span>Ойлгоё<small>Гол санаа, жишээ</small></span></button></li><li><button class="g-it" data-a="learn" data-id="${esc(k.id)}"${cur ? ' aria-current="step"' : ''}><span class="ty">${ico('learn')}</span><span>Дасгал<small>${esc(doH(k))}</small></span></button></li></ul>`
      : `<details class="g-more" data-id="${esc(k.id)}"><summary>Хөтөлбөрийн дэлгэрэнгүй</summary><div class="body"></div></details>`}</div>`; };
  const panel = x => `<details class="g-up${x.key === curKey ? ' cur' : ''}" id="u-${esc(x.key)}" data-u="${esc(x.key)}"${isOpen(x.key) ? ' open' : ''}><summary><span class="g-ut"><span class="lbl">${esc(x.lbl)}</span><h2>${esc(x.n)}</h2><span class="meta">${p ? `${num(okOf(x.ks))} / ${num(x.ks.length)} ${esc(okWord())}` : `${num(x.ks.length)} сэдэв`}</span></span></summary>${x.low ? '<p class="meta g-note">Оношилгоо эсвэл дадлагаар илэрсэн сул суурь. Эдгээрийг эзэмшвэл ангийнхаа сэдвүүд илүү амар болно.</p>' : ''}<div class="g-sks">${x.ks.map(skB).join('')}</div></details>`;
  const meta = p ? `<b>${num(gp.n)}</b> сэдэв · <b>${num(okN)}</b> нь Чадварлаг эсвэл Эзэмшсэн` : `${num(units.length)} бүлэг · ${num(L.length)} сэдэв. Сэдэв бүрийн «Хөтөлбөрийн дэлгэрэнгүй»: эх сурвалж, Cambridge-ийн харгалзаа, өмнөх мэдлэг, түгээмэл буруу ойлголт, жишээ бодлого.`;
  app.innerHTML = `<div class="grade"><aside class="g-side" aria-label="Анги ба бүлгүүд"><div class="g-card"><span class="g-badge" aria-hidden="true">${num(g)}</span><div><b>${num(g)}-р анги</b><p class="meta">${num(units.length)} бүлэг · ${num(L.length)} сэдэв</p></div></div>
    ${me ? '' : `<div class="g-grades" role="group" aria-label="Анги сонгох">${MP.GRADES.map(x => `<button class="chip" aria-pressed="${x === g}" data-a="g" data-g="${num(x)}">${num(x)}<span class="vh">-р анги</span></button>`).join('')}</div>`}
    <nav class="g-units" aria-label="Бүлгүүд">${G.map(x => `<button class="g-un" data-a="unit" data-u="${esc(x.key)}"${x.key === curKey ? ' aria-current="true"' : ''}><span class="lbl">${esc(x.lbl)}</span><span>${esc(x.n)}</span><small>${p ? `${num(okOf(x.ks))} / ${num(x.ks.length)} ${esc(role() === 'student' ? 'Чадварлаг болсон' : 'Чадварлаг+')}` : `${num(x.ks.length)} сэдэв`}</small></button>`).join('')}</nav></aside>
  <div class="g-main"><div class="g-head"><nav class="g-crumb" aria-label="Байршил"><a href="#${esc(HOMEOF[r])}">Нүүр</a>${ico('right')}<span aria-current="page">Анги</span></nav><h1 class="h-page">${num(g)}-р анги · Математик</h1><p class="meta" id="g-meta">${meta}</p></div>
    <div class="${esc(me ? 'g-top' : 'g-top one')}">${year}${me ? nextCard() : ''}</div><div class="g-ups">${G.map(panel).join('')}</div></div></div>`;
  act.go = b => go(b.dataset.h);
  act.g = b => { if (!MP.GRADES.includes(+b.dataset.g)) return; mem.mapG = +b.dataset.g; gradePage(); };
  act.learn = b => { if (!me) return; E.start(me, b.dataset.id); save(); mem.it = null; mem.lesson = null; go('learn'); };
  act.les = b => { if (!me || !MP.byId[b.dataset.id]) return; E.start(me, b.dataset.id); save(); mem.it = null; mem.lesson = { id: b.dataset.id, k: null, back: 'path' }; go('learn'); };
  act.unit = b => { const k = b.dataset.u, d = document.getElementById('u-' + k); O[k] = true; if (!d) return; d.open = true; d.dataset.o = '1';
    let rm = false; try { rm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { } if (d.scrollIntoView) d.scrollIntoView({ block: 'start', behavior: rm ? 'auto' : 'smooth' });
    const s = d.querySelector('summary'); if (s && s.focus) s.focus({ preventScroll: true }); };
  // Remember what the child opened or closed (the initial 'toggle' of a details rendered open changes nothing).
  app.querySelectorAll('details.g-up').forEach(d => { d.dataset.o = d.open ? '1' : ''; d.addEventListener('toggle', () => { if (!!d.open === !!d.dataset.o) return; d.dataset.o = d.open ? '1' : ''; O[d.dataset.u] = d.open; }); });
  bindSv(); app.querySelectorAll('details.g-more').forEach(d => d.addEventListener('toggle', () => { if (!d.open || d.dataset.f) return; d.dataset.f = 1; const k = MP.byId[d.dataset.id]; if (!k) return; const ex = E.bank(k.id, 2)[0];
    d.querySelector('.body').innerHTML = `<div class="kv"><b>Эх сурвалж</b><span>${srcOf(k)}</span><b>Cambridge</b><span>${esc(MP.camb(k))} (ойролцоо)</span>
    <b>Өмнөх мэдлэг</b><span>${k.p.length ? k.p.map(q => `${T(q)} <span class="sm mut">(${MP.byId[q] ? num(MP.byId[q].gr) + '-р анги' : ''})</span>`).join('; ') : '—'}</span>
    <b>Түгээмэл буруу ойлголт</b><span>${misOf(k.id).map(esc).join('<br>') || '—'}</span>
    <b>Хамгийн жижиг нөхөх алхам</b><span>${k.p[0] ? `«${T(k.p[0])}»-ийн Хялбар түвшин, дараа нь энэ сэдвийн Хялбар түвшин` : 'Энэ сэдвийн Хялбар түвшин, зурагтай жишээ'}</span>
    <b>Ахих нотолгоо</b><span>Шат бүрт сүүлийн 10 бодлогоос 3 цэвэр зөв, сүүлийн 2 нь цэвэр (Хялбар → Дунд → Хүнд). Сүүлийн 6 бодлогоос 3-ыг алдвал нэг шат доош, Хялбар дээр бол суурь сэдэв рүү. Давтлага 1, 3, 7, 21, 60 хоногийн дараа.</span>
    <b>Багшид зөвлөгөө</b><span>${k.tip}</span><b>Бодлогын сан</b><span>${num(MP.PER)} × 3 түвшин</span></div>
    <p style="margin:14px 0 6px"><b>Жишээ бодлого</b></p><div class="ex-box">${itemHTML(ex, { noAns: true })}<details><summary>Алхамтай бодолт</summary>${sv(ex, k, false)}</details></div>`; }));
}
V.path = gradePage;
V.map = gradePage;
V.grade = gradePage;
/* ================= ТАМАГОЧИ ================= */
const pic = id => ico(IC[id] ? id : 'gift');
const EXCL = [['head2', 'head3'], ['arm2', 'arm3'], ['body2', 'body3']];
function openPet() { const d = dialog('<div id="proom"></div>', {}, 'wide room-dlg'), rm = d.remove; d.remove = () => { Pet.live.leave(); rm(); }; /* every way out (button, Escape, backdrop) frees the 3D pet */ petRoom(d.querySelector('#proom'), true, () => { d.remove(); const p = pr(), mp = app.querySelector('.mini-pet'); if (mp && p.pet) mp.innerHTML = `${Pet.view(p.pet, { grade: p.gr, context: 'avatar' })}<span class="sm">${esc(p.pet.name)}</span>`; const pc = app.querySelector('.pts b'); if (pc) pc.textContent = fmtN(p.pts || 0); }); }
function petRoom(host, modal, onClose) {
  const p = pr(); host.innerHTML = '<div class="room-h"></div>'; const H = host.firstChild; let stopG = null, hero = null;
  // The hero is always drawn as the sticker first; Pet.live swaps a 3D pet in over it when it can (see js/pet.js).
  const live = () => { const w = H.querySelector('#pw'); if (w && hero && H.isConnected !== false) Pet.live.mount(w, hero[0], hero[1]); };
  const fx = (sym, n) => { const f = H.querySelector('#fx'); if (!f) return; for (let i = 0; i < n; i++) { const e = document.createElement('span'); e.className = 'fxi fx-' + sym; e.style.left = 20 + Math.random() * 60 + '%'; e.style.animationDelay = i * 0.08 + 's'; f.append(e); setTimeout(() => e.remove(), 1600); } };
  const anim = c => { const w = H.querySelector('#pw'); if (!w) return; w.classList.remove('eat', 'dance', 'wash', 'morph', 'love'); void w.offsetWidth; w.classList.add(c); Pet.live.act(c); };
  const sayIt = m => { mem.psay = m; const b = H.querySelector('#bub'); if (b) { b.textContent = m; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } };
  function adopt(sw) { let pick = sw ? p.pet.kind : 'robot'; hero = null; Pet.live.leave();
    H.innerHTML = `<h1>${sw ? 'Өөр тамагочи сонгох' : 'Өөрийн тамагочиг сонго'}</h1><p class="lead">${sw ? 'Өсөлт, оноо, худалдаж авсан бүх зүйл хадгалагдана.' : 'Зөв бодсон бодлого бүр 1 амттан, 5–10 оноо болно. Амттнаар хооллох тусам өсөж, оноогоор хувцас, өнгө, эд анги авч, тоглоом тоглоно. Санаа зоволтгүй: хэзээ ч өлсөж үхэхгүй.'}</p>
    <div class="adopt-grid">${Object.entries(Pet.KINDS).map(([k, v]) => `<button class="adopt-c" data-r="kind" data-k="${k}" aria-pressed="${k === pick}">${Pet.view(k, { stage: 2, context: 'list' })}<b>${v.n}</b><span class="sm mut">${v.d}</span></button>`).join('')}</div>
    <form class="row" style="margin-top:20px" id="af">${sw ? '' : '<label class="f">Нэр өгөх <input id="an" maxlength="20" autocomplete="off" placeholder="жишээ нь Цоохор, Бобо"></label>'}<button class="btn big-b" type="submit">${sw ? 'Солих' : 'Үрчлэх'}</button>${modal || sw ? '<button class="btn lt" type="button" data-r="back">Буцах</button>' : ''}</form>`;
    H.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; if (b.dataset.r === 'kind') { pick = b.dataset.k; H.querySelectorAll('.adopt-c').forEach(x => x.setAttribute('aria-pressed', x === b)); MP.Snd.pop(); } if (b.dataset.r === 'back') { if (p.pet) draw(); else onClose && onClose(); } };
    H.querySelector('#af').onsubmit = e => { e.preventDefault(); if (sw) { p.pet.kind = pick; p.pet.car = false; p.pet.fly = false; if (Object.values(Pet.KINDS).some(v => v.n === p.pet.name)) p.pet.name = Pet.KINDS[pick].n; }
      else { const nm = H.querySelector('#an').value.trim(); p.pet = Pet.newPet(pick, nm || Pet.KINDS[pick].n); p.pet.food = Math.min(5, p.tot || 0); }
      save(); MP.Snd.level(); toast(`${/* sink-ok: toast uses textContent */ p.pet.name} шинэ гэртэй боллоо!`); draw(null, Pet.say('баяр')); }; }
  function tabHTML(tab, pt, night) {
    if (tab === 'shop') return Object.keys(Pet.CATS).filter(c => Pet.forKind(c, pt.kind)).map(c => `<h3>${Pet.CATS[c]}</h3><div class="shop">${Pet.SHOP.filter(x => x[0] === c).map(([cat, id, n, cost]) => { const own = cat === 'bot' && id === 'car' || cat === 'hm' && id === 'fly' ? Pet.has(pt, id) : pt.acc.includes(id);
      return `<button class="si${own ? ' own' : ''}" data-r="${own ? 'equip' : 'buy'}" data-id="${id}" ${!own && ((p.pts || 0) < cost || night) ? 'disabled' : ''}>${cat === 'col' ? `<i class="sw" style="background:${Pet.COLS[id].body}"></i>` : `<span class="em">${pic(id)}</span>`}<span>${n}</span><span class="sm">${own ? 'Байгаа ✓' : '★ ' + cost}</span></button>`; }).join('')}</div>`).join('') + '<p class="sm mut">Оноог зөвхөн дасгал хийж цуглуулна. Зөв хариулт 5–10, шат ахих 15, сэдэв эзэмших 40 оноо.</p>';
    if (tab === 'wear') { const mine = pt.acc.filter(id => { const it = Pet.item(id); return it && (it[0] === 'wear' || it[0] === 'bot' || it[0] === 'hm') && id !== 'car' && id !== 'fly' && Pet.forKind(it[0], pt.kind); });
      const cols = ['base'].concat(pt.acc.filter(id => Pet.COLS[id])), bgs = ['tal'].concat(pt.acc.filter(id => ['gobi', 'nuur', 'naadam', 'space'].includes(id)));
      return `${p.pet ? dropTab(p, pt) : ''}<h3>Өмсгөх, зүүх</h3>${mine.length ? `<div class="shop">${mine.map(id => `<button class="si" data-r="wear" data-id="${id}" aria-pressed="${pt.wear.includes(id)}"><span class="em">${pic(id)}</span><span>${Pet.item(id)[2]}</span><span class="sm">${pt.wear.includes(id) ? 'Өмссөн' : 'Тайлсан'}</span></button>`).join('')}</div>` : '<p class="sm mut">Одоохондоо юм алга. Дэлгүүрээс оноогоор аваарай.</p>'}
        <h3>Өнгө</h3><div class="row">${cols.map(c => `<button class="chip" data-r="col" data-id="${c}" aria-pressed="${pt.col === c}"><i class="sw" style="background:${c === 'base' ? '#ccc' : Pet.COLS[c].body}"></i> ${c === 'base' ? 'Үндсэн' : Pet.item(c)[2]}</button>`).join('')}</div>
        <h3>Дэвсгэр</h3><div class="row">${bgs.map(c => `<button class="chip" data-r="bg" data-id="${c}" aria-pressed="${pt.bg === c}">${pic(c)} ${c === 'tal' ? 'Тал нутаг' : Pet.item(c)[2]}</button>`).join('')}</div>`; }
    if (night) return '<div class="card night-c"><p>Шөнө болсон тул тоглоом өглөө 6 цагаас нээгдэнэ. Сайхан амраарай!</p></div>';
    if (!E.gamesOn(p)) return '<div class="card night-c"><p>Тоглоом одоогоор хаалттай байна.' + (p.goff === true ? ' Эцэг эх эсвэл багш нээж өгч болно.' : '') + '</p></div>';
    const cost = g => E.gameCost(p, g.id), chk = g => E.gameCheck(p, g.id), capped = MP.Games.LIST.some(g => chk(g).why === 'cap'), hasMaths = MP.Games.LIST.some(g => E.gameKind(g.id) === 'maths');
    return '<p>' + (young(p) ? 'Энгийн тоглоом <b>★ ' + fmtN(E.RULES.play) + '</b>, математикийн тоглоом <b>★ ' + fmtN(E.RULES.maths) + '</b> оноо.' : 'Нэг тоглоом <b>★ ' + fmtN(E.RULES.teen) + '</b> оноо.') + ' Чамд одоо <b>★ ' + fmtN(p.pts || 0) + '</b> байна.</p>'
      + (capped ? '<p class="card night-c">Өнөөдөр ' + fmtN(E.RULES.playCap) + ' тоглоом тоглолоо. ' + (hasMaths && young(p) ? 'Математикийн тоглоом сонгож болно, эсвэл маргааш дахин тоглоно.' : 'Маргааш дахин тоглоно.') + '</p>' : '')
      + '<div class="games">' + MP.Games.LIST.map(g => '<div class="card gcard"><h3>' + esc(g.n) + '</h3><p class="sm">' + esc(g.d) + '</p>' + (E.gameKind(g.id) === 'maths' ? '<p><span class="mch maths">× ÷ Математик</span></p>' : young(p) ? '<p class="sm mut">Энгийн тоглоом</p>' : '') + '<p class="sm mut">Шилдэг: ' + fmtN(num(pt.best[g.id])) + '</p><button class="btn" data-r="game" data-g="' + esc(g.id) + '"' + (chk(g).ok ? '' : ' disabled') + '>Тоглох ★ ' + fmtN(cost(g)) + '</button></div>').join('') + '</div>'
      + (!capped && (p.pts || 0) < Math.min(...MP.Games.LIST.map(cost)) ? '<a class="btn o" href="#learn" data-r="go-learn">Дасгал хийж оноо цуглуулах</a>' : '');
  }
  function draw(tab, msg) {
    if (!p.pet) return adopt(false); const pt = Pet.fix(p.pet), sg = Pet.stage(pt.xp), nx = Pet.next(pt.xp), prev = Pet.STAGES[sg][0], night = Pet.night(), hc = hCtx(p), look = Pet.hLook(pt, hc), ov = mem.pst, mood = (mem.pst = null, night || pt.nap ? 'sleep' : ov || look || 'idle'), joy = Pet.joy(pt), K = Pet.KINDS[pt.kind];
    tab = tab || mem.ptab || 'shop'; if (tab === 'game' && !young(p) && !E.gamesOn(p)) tab = 'shop'; if (tab === 'wear' && pt.dn) { delete pt.dn; save(); chrome(mem.view); } /* the new mastery drops were seen */ mem.ptab = tab; const say = night ? Pet.say('шөнө') : msg || (look === 'sleep' ? Pet.HS.asleep : look === 'hungry' ? Pet.HS.hungry : mem.psay || Pet.sayAny()); mem.psay = say;
    const B = (id, label, dis, cls) => `<button class="pa ${cls || ''}" data-r="${id}"${dis ? ' disabled' : ''}>${label}</button>`;
    const sp = pt.kind === 'robot' ? (Pet.has(pt, 'car') ? B('car', pt.car ? ico('bot') + ' Робот болох' : ico('car') + ' Машин болох', false, 'hot') : B('lock', ico('lock') + ' Машин болох', false, 'lk')) : pt.kind === 'hiimori' ? (Pet.has(pt, 'fly') ? B('fly', pt.fly ? ico('sprout') + ' Газардах' : ico('wing2') + ' Нисэх', false, 'hot') : B('lock', ico('lock') + ' Нисэх', false, 'lk')) : '';
    H.innerHTML = `${modal ? '<div class="room-top"><button class="btn sm" data-r="close">← Бодлого руугаа буцах</button></div>' : ''}<div class="room${modal ? ' in-dlg' : ''}"><div class="room-l"><div class="scene big">${Pet.scene(pt.bg, night)}<div class="pet-wrap" id="pw"${look === 'sleep' && !night ? ' data-r="wake"' : ''}>${Pet.view(pt, { state: mood, grade: p.gr, context: 'room' })}</div><div class="bub pop" id="bub" aria-live="polite">${esc(say)}</div><div class="fx" id="fx" aria-hidden="true"></div></div>
      ${night ? `<div class="card night-c"><b>Оройтсон байна</b><p>${esc(pt.name)} унтаж байна. Чи ч бас амраарай. Тоглоом өглөө 6 цагаас нээгдэнэ.</p></div>` : `<div class="pacts">${look === 'sleep' ? B('wake', ico('sun') + ' ' + Pet.HS.wakeBtn, false, 'hot') : ''}${B('feed', `${ico('apple')} ${K.eat} <b>${num(pt.food)}</b>`, !pt.food)}${B('play', ico('ball') + ' Тоглох')}${B('wash', ico('drop') + ' Угаах')}${B('nap', pt.nap ? ico('sun') + ' Сэрээх' : ico('moon') + ' Унтуулах')}${B('talk', ico('chat') + ' Ярилцах')}${sp}</div>`}</div>
      <div class="room-r"><div class="row sp"><div><h1 class="h2" style="margin:0">${esc(pt.name)}</h1><p class="sm mut" style="margin:2px 0 0">${K.d} · <b>${Pet.stageName(pt, sg)}</b></p></div>${PT(p.pts)}</div>
      <div class="meters"><div><span class="sm">Баяр ${joy}%</span><div class="prog joy"><i style="width:${joy}%"></i></div></div>${Pet.hOn(p.gr, p.hoff === true) ? `<div class="hgrow"><span class="sm">${Pet.HS.title}</span>${Pet.meterHTML(Pet.hg(pt))}<button class="btn sm" data-r="bort"${Pet.hCanFeed(pt, hc) ? '' : ' disabled'}>${Pet.hg(pt) >= 3 ? Pet.HS.full : Pet.HS.give + ' · ' + num(Pet.bf(pt))}</button>${Pet.hg(pt) < 3 && !Pet.bf(pt) ? `<p class="sm mut hg-hint">${Pet.HS.none}</p>` : ''}</div>` : ''}<div><span class="sm">${nx ? `Өсөлт: «${Pet.stageName(pt, sg + 1)}» хүртэл ${fmtN(nx - pt.xp)} ${/* sink-ok: pet kind table */ K.food}` : 'Хамгийн том болсон!'}</span><div class="prog"><i style="width:${nx ? (pt.xp - prev) / (nx - prev) * 100 : 100}%"></i></div></div></div>
      <div class="tabs room-tabs" role="tablist">${[['shop', ico('shop') + ' Дэлгүүр'], ['wear', ico('shirt') + ' Шүүгээ' + dDot(p)]].concat(young(p) || E.gamesOn(p) ? [['game', ico('pad') + ' Тоглоом']] : []).map(([k, t]) => `<button role="tab" aria-selected="${k === tab}" data-r="tab" data-t="${k}">${t}</button>`).join('')}</div>
      <div class="tabc">${tabHTML(tab, pt, night)}</div>
      <p class="sm" style="margin-top:14px">${modal ? '<button class="btn" data-r="close">← Бодлого руугаа буцах</button> ' : '<a class="btn" href="#learn">Дасгал хийж оноо цуглуулах</a> '}<button class="lnk" data-r="rename">Нэр солих</button> · <button class="lnk" data-r="switch">Өөр тамагочи</button>${!young(p) ? ' · <a href="#stars">Мэдлэгийн одон орон</a>' : ''}</p></div></div>`;
    H.onclick = click; hero = [pt, { state: mood, grade: p.gr, context: 'room' }]; live();
  }
  function click(e) {
    const b = e.target.closest('[data-r]'); if (!b || b.disabled) return; const pt = p.pet, r = b.dataset.r, id = b.dataset.id;
    if (r === 'go-learn') { if (modal) { e.preventDefault(); onClose(); } return; }
    if (r === 'close') return onClose && onClose();
    if (r === 'tab') { MP.Snd.pop(); return draw(b.dataset.t); }
    if (r === 'wake') { if (Pet.hWake(pt)) { save(); MP.Snd.ok(); fx('heart', 5); draw(null, Pet.HS.wake); } return; }
    if (r === 'bort') { if (!Pet.hFeed(pt, hCtx(p))) return; save(); MP.Snd.ok(); mem.pst = 'eat'; draw(null, Pet.HS.thanks); fx('heart', 4); setTimeout(() => { if (H.isConnected) { mem.pst = 'happy'; draw(null, Pet.HS.thanks); } }, 900); return; }
    if (r === 'feed') { const n = pt.food, s0 = Pet.stage(pt.xp); pt.food = 0; pt.xp += n; pt.fed = Date.now(); Pet.addJoy(pt, Math.min(25, n * 2)); save(); anim('eat'); fx(pt.kind === 'robot' ? 'spark' : 'star', Math.min(8, n)); MP.Snd.ok();
      setTimeout(() => { const s1 = Pet.stage(pt.xp); draw(null, pt.kind === 'robot' ? 'Цэнэг дүүрлээ! Баярлалаа!' : 'Ямар амттай юм бэ! Баярлалаа!'); if (s1 > s0) { MP.Snd.mast(); dialog(`<h2>${esc(pt.name)} өслөө!</h2><div class="gift">${Pet.view(pt, { grade: p.gr, context: 'list' })}</div><p>Одоо <b>${Pet.stageName(pt, s1)}</b> боллоо. Чиний бодсон бодлого бүр түүнд хүч өгсөн.${s1 === 3 && (pt.kind === 'robot' || pt.kind === 'hiimori') ? ` Шинэ чадвар нээгдлээ: <b>${pt.kind === 'robot' ? 'машин болох' : 'нисэх'}</b>!` : ''}</p><button class="btn" data-d="x">Гоё!</button>`, { x: () => { } }, 'celebrate'); } }, 700); return; }
    if (r === 'play') { Pet.addJoy(pt, 8); save(); anim('dance'); fx('heart', 5); MP.Snd.level(); sayIt(Pet.say('баяр')); H.querySelector('.joy i').style.width = Pet.joy(pt) + '%'; return; }
    if (r === 'wash') { Pet.addJoy(pt, 5); save(); anim('wash'); fx('drop', 7); MP.Snd.pop(); sayIt('Цэвэрхэн боллоо! Чи ч бас хоолныхоо өмнө гараа угаагаарай.'); return; }
    if (r === 'nap') { pt.nap = !pt.nap; save(); return draw(null, pt.nap ? 'Жаахан унтаад сэрье… zzz' : 'Сайхан унтлаа! Хамт бодлого бодох уу?'); }
    if (r === 'talk') { const m = Pet.sayAny(); Pet.addJoy(pt, 2); save(); anim('love'); sayIt(m); if (Tu.canSpeak()) Tu.speak(m); return; }
    if (r === 'car' || r === 'fly') { pt[r] = !pt[r]; save(); MP.Snd.morph(); fx('spark', 8); anim('morph'); setTimeout(() => draw(null, r === 'car' ? (pt.car ? 'Врүүм! Би машин боллоо!' : 'Би буцаад робот боллоо!') : (pt.fly ? 'Хийморь минь сэргэлээ! Би нисч байна!' : 'Газардлаа!')), 450); return; }
    if (r === 'lock') { toast(pt.kind === 'robot' ? 'Дэлгүүрээс ★300 оноогоор эсвэл «Ухаалаг бот» үе хүрэхэд нээгдэнэ' : 'Дэлгүүрээс ★300 оноогоор эсвэл «Өсвөр» үе хүрэхэд нээгдэнэ'); return; }
    if (r === 'buy') { const it = Pet.item(id); if (!it || (p.pts || 0) < it[3]) return; p.pts -= it[3]; pt.acc.push(id);
      if (it[0] === 'col') { pt.col = id; Pet.D.unslot(pt, 'col'); } else if (it[0] === 'bg') pt.bg = id; else if (id !== 'car' && id !== 'fly') { EXCL.forEach(g => { if (g.includes(id)) pt.wear = pt.wear.filter(w => !g.includes(w)); }); pt.wear.push(id); Pet.D.unslot(pt, Pet.D.slotOfShop(id)); }
      if (id === 'car') pt.car = true; if (id === 'fly') pt.fly = true; Pet.addJoy(pt, 5); save(); MP.Snd.coin(); fx('star', 6); return draw(null, `Баярлалаа! ${it[2]} надад их таалагдлаа!`); }
    if (r === 'equip') { const it = Pet.item(id); if (it[0] === 'col') { pt.col = id; Pet.D.unslot(pt, 'col'); } else if (it[0] === 'bg') pt.bg = id; else if (id === 'car' || id === 'fly') pt[id] = !pt[id]; else { const i = pt.wear.indexOf(id); if (i < 0) { EXCL.forEach(g => { if (g.includes(id)) pt.wear = pt.wear.filter(w => !g.includes(w)); }); pt.wear.push(id); Pet.D.unslot(pt, Pet.D.slotOfShop(id)); } else pt.wear.splice(i, 1); } save(); MP.Snd.pop(); return draw(); }
    if (r === 'wear') { const i = pt.wear.indexOf(id); if (i < 0) { EXCL.forEach(g => { if (g.includes(id)) pt.wear = pt.wear.filter(w => !g.includes(w)); }); pt.wear.push(id); Pet.D.unslot(pt, Pet.D.slotOfShop(id)); } else pt.wear.splice(i, 1); save(); MP.Snd.pop(); return draw(); }
    if (r === 'col') { pt.col = id; Pet.D.unslot(pt, 'col'); save(); MP.Snd.pop(); return draw(); }
    if (r === 'bg') { pt.bg = id; save(); MP.Snd.pop(); return draw(); }
    if (r === 'dbun') return bundleDlg(p, () => { if (H.isConnected) draw('wear'); });
    if (r === 'dsheet') return itemSheet(p, id, () => { if (H.isConnected) draw('wear'); }, () => { if (modal && onClose) onClose(); });
    if (r === 'dflt') { mem.dflt = b.dataset.t; return draw('wear'); }
    if (r === 'rename') return dialog(`<h2>Шинэ нэр</h2><label class="f">Нэр <input id="rn" maxlength="20" value="${esc(pt.name)}"></label><div class="row" style="margin-top:12px"><button class="btn" data-d="s">Хадгалах</button><button class="btn lt" data-d="x">Болих</button></div>`, { s: (bb, d) => { const v = d.querySelector('#rn').value.trim(); if (v) { pt.name = v.slice(0, 20); save(); draw(); } }, x: () => { } });
    if (r === 'switch') return adopt(true);
    if (r === 'game') { const g = MP.Games.LIST.find(x => x.id === b.dataset.g); if (!g || Pet.night()) return draw('game'); const c = E.gamePay(p, g.id); if (!c.ok) return draw('game'); save();
      // One pay/cap path for the first round and «Дахин»; the shell's stop runs exactly once (leave or restart), the shell draws start / result cards.
      Pet.live.leave(); const d = dialog('<div id="gmh"></div>', {}, 'wide gmd'), rm = d.remove; d.remove = () => { rm(); live(); }; // one WebGL scene at a time: the room's pet rests while a game runs
      const kill = () => { if (stopG) { const f = stopG; stopG = null; f(); } };
      const launch = () => { const host = d.querySelector('#gmh'); host.innerHTML = '';
        stopG = MP.Games.run(g.id, host, pt, sc => { const nb = sc > (pt.best[g.id] || 0); if (nb) pt.best[g.id] = sc; Pet.addJoy(pt, 15); save(); MP.Snd.level(); toast(fmtN(num(sc)) + ' оноо' + (nb ? ' · Шинэ дээд амжилт!' : '')); },
          { grade: p.gr, best: num(pt.best[g.id]), exit: () => { kill(); d.remove(); draw('game'); }, again: () => { const k = E.gameCheck(p, g.id); if (!k.ok) return toast(gameMsg(k.why)); kill(); E.gamePay(p, g.id); save(); launch(); } }); };
      launch(); return; }
  }
  draw();
}
/* ================= ПРОФАЙЛ, ПРОМО КОД ================= */
const PERR = { empty: 'Кодоо бичээрэй.', invalid: 'Ийм код олдсонгүй. Үсэг, тоогоо шалгаад дахин оролдоорой.', used: 'Энэ кодыг чи аль хэдийн ашигласан байна. Код бүрийг нэг л удаа ашиглана.', full: 'Энэ кодыг ашиглах хүний тоо дүүрсэн байна.' };
const perr = r => r.err === 'expired' ? `Энэ код ${esc(r.month)}-ын код байсан, хугацаа нь дууссан.` : r.err === 'early' ? `Энэ код ${esc(r.month)}-д эхэлнэ. Тэр сард ашиглаарай.` : PERR[r.err] || 'Код ашиглаж чадсангүй.';
const ymLabel = m => { const [y, mo] = String(m || '').split('-'); return y && mo ? `${num(+y)} оны ${num(+mo)}-р сар` : '—'; };
V.profile = function () {
  freeRO(); const p = pr(); const ms = E.totalMs(p), mast = Object.keys(p.sk).filter(id => E.mlevel(p, id) >= 4).length, wk = E.weekAct(p), used = Object.entries(p.promo || {}).sort((a, b) => b[1].t - a[1].t);
  // n and t are built below from numbers (fmtN/num/hm) and fixed labels; c is a fixed class name.
  const stat = (n, t, c) => `<div class="card ${c || ''} pst"><div class="big">${n}</div><p>${t}</p></div>`;
  app.innerHTML = `<div class="card prof-h"><span class="who-i">${petMini(p)}</span><div><h1>${esc(p.name)}</h1><p class="mut">${num(p.gr)}-р анги${p.pet ? ` · ${esc(p.pet.name)}-ийн найз` : ''}</p></div>${PT(p.pts)}</div>
  <div class="cards3 prof-st">${stat(fmtN(Math.max(p.ptsAll || 0, p.pts || 0)) + '★', 'нийт цуглуулсан оноо', 'y')}${stat(hm(ms), 'нийт суралцсан хугацаа')}${stat(num(mast), 'эзэмшсэн сэдэв', 'g')}${stat(fmtN(wk.solved), 'энэ долоо хоногт бодсон бодлого')}${stat(fmtN(p.tot || 0), 'нийт зөв бодсон бодлого')}${stat(num(p.diags.length), 'оношилгоо өгсөн')}</div>
  <div class="cards2" style="margin-top:20px">
   <div class="card hi"><h2>Промо код</h2><p class="sm">Багш, админаас авсан сарын промо кодоо оруулаад оноо аваарай. Код бүрийг нэг л удаа ашиглана.</p>
    <form id="prf" class="row promo-in"><input id="pcode" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="жишээ нь SHINEJIL" aria-label="Промо код"><button class="btn" type="submit">Ашиглах</button></form>
    <p id="pmsg" class="pmsg" role="status"></p>
    ${used.length ? `<h3>Ашигласан кодууд</h3><ul class="nice">${used.map(([c, u]) => `<li><b>${esc(c)}</b> · +${num(u.pts)}★ <span class="sm mut">${esc(new Date(u.t).toLocaleDateString('mn-MN'))}</span></li>`).join('')}</ul>` : ''}</div>
   <div class="card"><h2>Миний мэдээлэл</h2>
    <form id="nf" class="row" style="align-items:end"><label class="f" style="flex:1">Нэр <input id="nn" maxlength="30"></label><button class="btn lt" type="submit">Хадгалах</button></form>
    <p>Анги: <b>${num(p.gr)}-р анги</b> <span class="sm mut">(ангийг админ өөрчилнө)</span></p>
    <p>Нэвтрэх PIN: <b>${p.pin ? 'тавьсан' : 'тавиагүй'}</b> <button class="chip sm" data-a="pin">${p.pin ? 'Солих' : 'Тавих'}</button>${p.pin ? ' <button class="chip sm" data-a="nopin">Арилгах</button>' : ''}</p>
    <p>Дуу: <button class="chip" data-a="snd" aria-pressed="${p.snd !== false}">${ico(p.snd !== false ? 'speak' : 'mute')} ${p.snd !== false ? 'Асаалттай' : 'Унтраалттай'}</button></p>
    <div class="row"><a class="btn lt" href="#result">Оношилгооны дүгнэлт</a><a class="btn lt" href="#buddy">Тамагочи</a><button class="btn lt" data-g="logout">Гарах</button></div></div>
  </div>`;
  $('#prf').addEventListener('submit', e => { e.preventDefault(); const r = E.promoRedeem(st, p, $('#pcode').value); const msg = $('#pmsg');
    if (!r.ok) { msg.className = 'pmsg bad'; msg.textContent = perr(r); MP.Snd.bad(); return; }
    save(); MP.Snd.mast(); V.profile(); dialog(`<h2>+${num(r.pts)}★ оноо!</h2><p>«${esc(r.code)}» промо код амжилттай. Одоо чамд ${fmtN(p.pts)}★ байна. Тамагочидоо гоё хувцас авах уу?</p><div class="row" style="justify-content:center"><a class="btn" href="#buddy" data-d="x">Тамагочи руу</a><button class="btn lt" data-d="x">Гоё!</button></div>`, { x: () => { } }, 'celebrate'); });
  $('#nn').value = p.name; // set as a property, not markup
  $('#nf').addEventListener('submit', e => { e.preventDefault(); const n = $('#nn').value.trim(); if (!n) return $('#nn').focus(); p.name = n.slice(0, 30); save(); chrome(mem.view); toast('Нэр хадгалагдлаа'); V.profile(); });
  // The student session is sealed with the PIN hash (E.sessSeal): re-seal it after a change, or the student is signed out.
  act.pin = () => newPin('Шинэ PIN тавих', h => { p.pin = h; setSess(st.sess); save(); toast('PIN хадгалагдлаа'); V.profile(); });
  act.nopin = () => pinPad('Одоогийн PIN-ээ оруул', 'PIN-ийг арилгахын өмнө баталгаажуулна.', async v => (await hpin(v)) === p.pin ? (p.pin = null, setSess(st.sess), save(), V.profile(), toast('PIN арилгалаа'), true) : false);
  act.snd = () => { p.snd = p.snd === false; MP.Snd.on = p.snd !== false; save(); MP.Snd.on && MP.Snd.ok(); V.profile(); };
};
function promoCard() {
  // Months are Ulaanbaatar calendar months (E.monthKey), counted from that key, not from the device's local clock.
  const L = st.promos || [], now = E.monthKey(), y0 = +now.slice(0, 4), m0 = +now.slice(5, 7) - 1, ms = [0, 1, 2].map(k => (y0 + Math.floor((m0 + k) / 12)) + '-' + String((m0 + k) % 12 + 1).padStart(2, '0'));
  return `<h2 class="sec">Промо код</h2><div class="card"><p class="sm">Тухайн сард хүчинтэй код үүсгээд сурагчдад өгнө. Сурагч профайл хэсэгтээ кодыг оруулж оноо авна. Хэрэглэгч бүр код бүрийг нэг л удаа ашиглана. Хэдэн ч код үүсгэж болно. Кодууд энэ төхөөрөмж дээр хадгалагдана.</p>
  <form id="pnf" class="promo-f"><label class="f">Код <input id="pnc" maxlength="20" placeholder="хоосон бол автоматаар" autocomplete="off" spellcheck="false"></label><label class="f">Оноо <input id="pnp" type="number" min="1" max="1000" value="100" required></label>
   <label class="f">Сар <select id="pnm">${ms.map((m, i) => `<option value="${esc(m)}">${esc(ymLabel(m))}${i ? '' : ' (энэ сар)'}</option>`).join('')}</select></label><label class="f">Хүний хязгаар (0 = хязгааргүй) <input id="pnx" type="number" min="0" value="0"></label><button class="btn" type="submit">Үүсгэх</button></form>
  <p class="sm mut">Код зөвхөн латин үсэг, тоо, зураас (жишээ нь SHINEJIL, DEC-100). Хүний хязгаар 0 бол хязгааргүй.</p>
  ${L.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Код</th><th>Оноо</th><th>Сар</th><th>Ашигласан</th><th>Төлөв</th><th></th></tr></thead><tbody>${L.map((x, i) => { const st0 = !x.on ? 'Зогсоосон' : x.month < now ? 'Хугацаа дууссан' : x.month > now ? 'Удахгүй' : 'Идэвхтэй';
    return `<tr><td><b class="code">${esc(x.code)}</b> <button class="chip sm" data-a="pcopy" data-i="${num(i)}">Хуулах</button></td><td class="num">${num(x.pts)}★</td><td>${esc(ymLabel(x.month))}</td><td class="num">${num(x.n)}${x.max ? ' / ' + num(x.max) : ''}</td><td><span class="tag${st0 === 'Идэвхтэй' ? ' m' : ''}">${st0}</span></td><td><button class="chip sm" data-a="ptog" data-i="${num(i)}">${x.on ? 'Зогсоох' : 'Идэвхжүүлэх'}</button> <button class="chip sm" data-a="pdel" data-i="${num(i)}">Устгах</button></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="sm mut">Одоогоор промо код алга.</p>'}</div>`;
}
function bindPromo(redraw) {
  const f = $('#pnf'); if (!f) return;
  f.addEventListener('submit', e => { e.preventDefault(); const r = E.promoNew(st, { code: $('#pnc').value, pts: $('#pnp').value, month: $('#pnm').value, max: $('#pnx').value });
    if (r.err) return toast({ code: 'Код зөвхөн латин үсэг, тоо, зураастай, 3–20 тэмдэгт байна.', pts: 'Оноо 1–1000 хооронд байна.', dup: 'Ийм код аль хэдийн байна.', month: 'Сар буруу байна.' }[r.err] || 'Код үүсгэж чадсангүй.');
    save(); redraw(); toast(`«${esc(r.promo.code)}» код үүслээ: ${num(r.promo.pts)}★`); });
  act.pcopy = b => { const x = st.promos[+b.dataset.i]; if (!x) return; try { navigator.clipboard.writeText(x.code); toast('Хууллаа: ' + x.code); } catch (e) { toast(x.code); } };
  act.ptog = b => { const x = st.promos[+b.dataset.i]; if (!x) return; x.on = !x.on; save(); redraw(); };
  act.pdel = b => { const x = st.promos[+b.dataset.i]; if (!x) return; dialog(`<h2>«${esc(x.code)}» кодыг устгах уу?</h2><p>Энэ кодоор өмнө нь авсан оноо хасагдахгүй. Устгасны дараа хэн ч ашиглаж чадахгүй.</p><div class="row"><button class="btn danger" data-d="y">Устгах</button><button class="btn lt" data-d="n">Болих</button></div>`, { y: () => { st.promos.splice(st.promos.indexOf(x), 1); save(); redraw(); }, n: () => { } }); };
}
V.buddy = function () { freeRO(); petRoom(app, false, null); };
V.stars = function () { freeRO(); starsView(pr()); };
function starsView(p) {
  const mast = Object.values(p.sk).filter(s => s.st === 'mast').length, title = Stars.title(mast), ni = Stars.TITLES.findIndex(x => x[0] > mast), w0 = E.week(p, 0), w1 = E.week(p, 1);
  const th = Stars.THEMES.slice(0, Math.min(Stars.THEMES.length, 1 + (p.mile || 0))); const cur = p.theme && th.some(x => x[0] === p.theme) ? p.theme : th[0][0];
  const ints = p.interests.filter(i => CAREER[i]);
  app.innerHTML = `<div class="sky-page th-${cur}"><div class="sky-head"><div><h1>Мэдлэгийн одон орон</h1><p class="lead">Чадварлаг болсон сэдэв бүр од болж асна. Одоо: <b>${title}</b> · ${mast} од${ni > 0 ? ` · «${Stars.TITLES[ni][1]}» цол хүртэл ${Stars.TITLES[ni][0] - mast} од` : ''}.</p></div>
    <div class="row">${th.map(([k, n]) => `<button class="chip" data-a="th" data-k="${k}" aria-pressed="${k === cur}">${n}</button>`).join('')}</div></div>
    <div class="fig sky-fig" id="sky"></div></div>
  <div class="cards3"><div class="card"><h3>Сорилтын бодлого</h3><p>Дараагийн ангийн эсвэл эзэмшсэн сэдвийн хамгийн хүнд түвшний бодлого. Заавал биш, гэхдээ тархинд сайн дасгал.</p><a class="btn" href="#challenge">Сорилт эхлэх</a></div>
    <div class="card"><h3>Өөрийн өсөлт</h3><table><tbody><tr><td>Бодсон (энэ / өмнөх 7 хоног)</td><td class="num"><b>${w0.done}</b> / ${w1.done}</td></tr><tr><td>Анхны оролдлогоор зөв</td><td class="num"><b>${w0.acc}%</b> / ${w1.acc}%</td></tr><tr><td>Чадварлаг болсон сэдэв</td><td class="num"><b>${w0.mast}</b> / ${w1.mast}</td></tr></tbody></table><p class="sm mut">Зөвхөн өөрийгөө өөртэйгөө харьцуулна.</p></div>
    <div class="card"><h3>Математик хаана хэрэгтэй вэ</h3>${ints.length ? ints.map(i => `<p><b>${INT[i][0]}:</b> ${CAREER[i]}</p>`).join('') : `<p>${Object.values(CAREER).slice(0, 3).join(' ')}</p><p class="sm mut">Профайлд сонирхлоо нэмбэл чамд тохирсон жишээ гарна.</p>`}</div></div>`;
  act.th = b => { p.theme = b.dataset.k; save(); V.stars(); };
  const sky = $('#sky'), draw = () => { sky.innerHTML = Stars.svg(p, sky.clientWidth || 600, sky.clientHeight || 360); }; const ro = new ResizeObserver(draw); ro.observe(sky); (mem.ros = mem.ros || []).push(ro); draw();
}

/* ================= АЯЛАЛ: идэвхтэй долоо хоногууд ================= */
const wkLabel = wk => { const a = new Date((wk * 7 - 3) * 864e5), b = new Date((wk * 7 + 3) * 864e5); return (a.getUTCMonth() + 1) + '-р сарын ' + a.getUTCDate() + ' – ' + (b.getUTCMonth() + 1) + '-р сарын ' + b.getUTCDate(); };
V.month = function () {
  freeRO(); const p = pr(); if (!p) return go(HOMEOF[role()]); const g = goalInfo(p), w = E.weekAct(p), now = new Date(Date.now() + E.RULES.tzMin * 60000), y = now.getUTCFullYear(), mo = now.getUTCMonth(), isP = role() === 'parent';
  const dc = p.dc || {}, first = (new Date(Date.UTC(y, mo, 1)).getUTCDay() + 6) % 7, dim = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(), ln = E.line(p), full = ln ? ln.T : 8, days = []; // Ulaanbaatar calendar days
  for (let d = 1; d <= dim; d++) days.push([d, num(dc[E.mKey(Date.now()) + '-' + String(d).padStart(2, '0')])]);
  const list = E.activeList(p).slice(0, 12);
  app.innerHTML = '<div class="row sp"><div><h1>Аялал' + (isP ? ': ' + esc(p.name) : '') + '</h1><p class="lead">' + esc(g.txt) + '</p></div>' + goalRing(g) + '</div>'
    + '<div class="cards3"><div class="card"><h3>Энэ долоо хоног</h3><p>Энэ долоо хоногт ' + fmtN(w.days) + ' өдөр бодлоо, ' + fmtN(w.ups) + ' сэдэв ахисан.</p>'
    + '<p class="sm mut">Идэвхтэй долоо хоног: ' + fmtN(E.RULES.awDays) + ' өдөр бодож (өдөр бүр ' + fmtN(E.RULES.sessMin) + '+ бодлого), ' + fmtN(E.RULES.awUps) + ' сэдэвт ахисан (шат ахисан эсвэл Чадварлаг, Эзэмшсэн болсон) долоо хоног.</p>' + (w.credited ? '<p class="sm">Энэ долоо хоног идэвхтэй боллоо.</p>' : '') + '</div>'
    + '<div class="card" data-block="active-weeks"><h3>Идэвхтэй долоо хоногууд: ' + fmtN(E.activeWeeks(p)) + '</h3>' + (list.length ? '<ul class="nice">' + list.map(k => '<li>' + esc(wkLabel(k)) + '</li>').join('') + '</ul>' : '<p class="sm">Долоо хоног бүр шинээр эхэлнэ.</p>') + '</div>'
    + '<div class="card"><h3>' + esc(MON[mo]) + 'ын өдрүүд</h3><div class="cal"><span>Да</span><span>Мя</span><span>Лх</span><span>Пү</span><span>Ба</span><span>Бя</span><span>Ня</span>' + '<i></i>'.repeat(first)
    + days.map(([d, n]) => '<b class="' + (n >= full ? 'l3' : n >= full / 2 ? 'l2' : n > 0 ? 'l1' : '') + (d === now.getUTCDate() ? ' today' : '') + '" title="' + num(d) + ': ' + fmtN(n) + ' бодлого">' + num(d) + '</b>').join('') + '</div>'
    + '<p class="sm mut">Өнгө тод байх тусам тухайн өдөр олон бодсон.</p></div></div>'
    + '<div class="card" style="margin-top:18px"><h3>' + (isP ? 'Эцэг эхэд' : 'Санамж') + '</h3><p>' + (isP ? 'Тоо нь зорилго биш, хүүхдийн хичээл зүтгэлийн толь. Долоо хоног бүр шинээр эхэлнэ. Хамтдаа бага зэрэг бодохыг санал болгоорой.' : 'Зөвхөн зөв бодсон бодлого тоологдоно: таамаглаж яарахаас илүү бодож бодох нь хурдан урагшлуулна. Долоо хоног бүр шинээр эхэлнэ.') + '</p></div>';
};


/* ================= САН ================= */
V.bank = function () {
  freeRO(); const g = mem.bG || 6, ks = MP.skills.filter(k => k.gr === g), id = ks.some(k => k.id === mem.bId) ? mem.bId : ks[0].id, lv = mem.bLv || 2, pg = mem.bPg || 0; mem.bG = g; mem.bId = id;
  const b = E.bank(id, lv), per = 8, pages = Math.ceil(b.length / per), items = b.slice(pg * per, pg * per + per), k = MP.byId[id];
  app.innerHTML = `<h1>Бодлогын сан</h1><p class="lead">${num(MP.skills.length)} сэдэв × 3 түвшин. Бодлого бүрийг программаар үүсгэж, хариу, бодолт, түгээмэл алдааны тайлбартай нь автомат тестээр шалгасан (давхардалгүй 125 мянга гаруй). <span id="cnt"></span></p>
  <div class="row filt"><label class="f">Анги <select id="bg">${MP.GRADES.map(x => `<option value="${x}"${x === g ? ' selected' : ''}>${x}-р анги</option>`).join('')}</select></label>
  <label class="f grow">Сэдэв <select id="bs">${ks.map(q => `<option value="${q.id}"${q.id === id ? ' selected' : ''}>${q.c} · ${q.t}</option>`).join('')}</select></label>
  <label class="f">Түвшин <select id="bl">${[1, 2, 3].map(x => `<option value="${x}"${x === lv ? ' selected' : ''}>${esc(MP.LV[x])}</option>`).join('')}</select></label></div>
  <p class="sm mut">${num(b.length)} бодлого · ${pg + 1}/${pages}-р хуудас <button class="chip" data-a="pv" ${pg ? '' : 'disabled'}>Өмнөх</button> <button class="chip" data-a="nx" ${pg < pages - 1 ? '' : 'disabled'}>Дараах</button> <button class="chip" data-a="all">Бүх санг тоолох</button></p>
  <div class="cards2">${items.map(p => `<div class="card"><p class="sm mut">№ ${p.ix + 1}</p>${itemHTML(p, { noAns: true })}${p.type === 'mc' ? `<p class="sm">${p.opts.map((o, i) => `${'АБВГД'[i]}) ${o.h}`).join(' &nbsp; ')}</p>` : ''}<details><summary>Алхамтай бодолт</summary>${sv(p, k, true)}</details></div>`).join('')}</div>`;
  bindSv();
  $('#bg').onchange = e => { mem.bG = +e.target.value; mem.bId = null; mem.bPg = 0; V.bank(); };
  $('#bs').onchange = e => { mem.bId = e.target.value; mem.bPg = 0; V.bank(); };
  $('#bl').onchange = e => { mem.bLv = +e.target.value; mem.bPg = 0; V.bank(); };
  act.pv = () => { mem.bPg = pg - 1; V.bank(); }; act.nx = () => { mem.bPg = pg + 1; V.bank(); };
  act.all = () => { const jobs = []; MP.skills.forEach(q => [1, 2, 3].forEach(l => jobs.push([q.id, l]))); let i = 0, tot = 0; const el = $('#cnt'); const step = () => { const t = performance.now(); while (i < jobs.length && performance.now() - t < 40) { tot += E.count(...jobs[i]); i++; } if (!el.isConnected) return; el.textContent = i < jobs.length ? `Тоолж байна: ${Math.round(i / jobs.length * 100)}% (${fmtN(tot)})` : `Нийт давхардалгүй: ${fmtN(tot)} бодлого.`; if (i < jobs.length) setTimeout(step, 0); }; step(); };
};

/* ================= БАГШ ================= */
const secTxt = (p, k) => { const r = p.diags[p.diags.length - 1]; if (!r || !r.st[k]) return '—'; const s = r.st[k].secure; return s >= 3 ? s + '' : '&lt;3'; };
function demoClass() {
  const DAY = 864e5, kids = [['Болд', 7, { N: 7, A: 5, G: 7, S: 7 }, 0.92, 0.06], ['Сараа', 5, { N: 5, A: 4, G: 5, S: 5 }, 0.85, 0.06], ['Тэмүүлэн', 4, { N: 3, A: 3, G: 4, S: 4 }, 0.8, 0.03], ['Номин', 9, { N: 9, A: 8, G: 9, S: 8 }, 0.95, 0.06], ['Ганаа', 7, { N: 5, A: 4, G: 4, S: 6 }, 0.7, 0.005]];
  const wrong = p => { const e = (p.errs || []).find(x => x && x[3]); return e ? { ok: false, err: { mis: e[1], pre: e[2], k: e[3] } } : { ok: false }; };
  kids.forEach(([nm, gr, ab, care, rate], ki) => { const pr2 = E.newProf(nm + ' (жишээ)', gr, [['money', 'sport', 'nature', 'tech', 'art'][ki]]); pr2.demo = true; const xp = {};
    const ok = id => { const k = MP.byId[id], base = k.gr <= ab[MP.dOf(k.s)] ? care : 0.2; return Math.random() < Math.min(care, base + (xp[id] || 0) * rate); };
    let q = E.diagStart(pr2), n = 0; while (q && n++ < 80) { const g = ok(q.id); E.diagAnswer(pr2, q, g ? { ok: true } : Math.random() < 0.2 ? { idk: true } : wrong(q), g ? 9000 : 5000); q = E.diagNext(pr2); } E.diagFinish(pr2);
    for (let i = 0; i < 260; i++) { if (!pr2.cur) { const ns = E.nextSteps(pr2, 1)[0]; if (!ns) break; E.start(pr2, ns.id); } const pp = E.item(pr2); if (!pp) break; const it = { p: pp, tries: 0, help: 0, t0: Date.now() - (Math.random() < 0.1 ? 1500 : 12000) };
      for (let t = 0; t < 3; t++) { const r = E.answer(pr2, it, ok(pp.id) ? { ok: true } : Math.random() < 0.1 ? { idk: true } : wrong(pp)); xp[pp.id] = (xp[pp.id] || 0) + 1; if (r.act === 'example') it.help++; if (r.act !== 'hint' && r.act !== 'example') break; } }
    const away = nm === 'Ганаа' ? 8 : 0, now = Date.now(), d0 = new Date(now); d0.setDate(1); d0.setHours(8, 0, 0, 0); const t0 = d0.getTime(), span = Math.max(DAY, now - away * DAY - t0);
    pr2.log.forEach((l, i) => { l.t = t0 + Math.floor(i / pr2.log.length * span); }); pr2.diags.forEach(d => d.t = t0); pr2.created = t0; pr2.last = pr2.log.length ? pr2.log[pr2.log.length - 1].t : t0;
    pr2.dc = {}; pr2.cnt = {}; pr2.log.filter(l => l.ok && l.m !== 'd').forEach(l => { const k = E.dKey(l.t); pr2.dc[k] = (pr2.dc[k] || 0) + 1; const mk = E.mKey(l.t); pr2.cnt[mk] = (pr2.cnt[mk] || 0) + 1; }); pr2.tot = Object.values(pr2.cnt).reduce((a, b) => a + b, 0);
    if (gr <= 6) { pr2.pet = Pet.newPet(['hurga', 'unaga', 'irves'][ki % 3]); pr2.pet.xp = Math.round(pr2.tot * .8); pr2.pet.food = pr2.tot - pr2.pet.xp; }
    pr2.flags.forEach(f => { f.t = pr2.last; }); pr2.att = [{ t: t0, round: 0, a: [ki % 3, 1, 2 - ki % 2] }]; st.profs[pr2.id] = pr2; });
}
function addStudentForm() { return `<form id="addf" class="row filt"><label class="f grow">Нэр <input id="adn" maxlength="30" required autocomplete="off" placeholder="Сурагчийн нэр"></label><label class="f">Анги <select id="adg">${MP.GRADES.map(g => `<option value="${g}">${g}-р анги</option>`).join('')}</select></label><button class="btn" type="submit">${ico('plus')} Нэмэх</button></form>`; }
function bindAdd(after) { const f = $('#addf'); if (!f) return; f.addEventListener('submit', e => { e.preventDefault(); const n = $('#adn').value.trim(); if (!n) return; const p = E.newProf(n, +$('#adg').value, []); st.profs[p.id] = p; save(); toast(`${n} нэмэгдлээ`); after(); }); }
V.teacher = function () {
  freeRO(); const now = Date.now(), DAY = 864e5;
  const ps = Object.values(st.profs).map(p => { const fl = E.openFlags(p), sg = E.signals(p), away = p.last ? Math.floor((now - p.last) / DAY) : null;
    const why = []; if (fl.length) why.push(`${num(fl.length)} сэдэв дээр гацсан: ${fl.slice(0, 2).map(f => T(f.id)).join(', ')}${fl.length > 2 ? '…' : ''}`);
    if (sg.includes('fast')) why.push('яаран таамаглаж байна'); if (sg.includes('stuck')) why.push('сүүлийн 4 бодлого буруу'); if (sg.includes('idk')) why.push('олон «Мэдэхгүй»');
    if (away != null && away >= 7) why.push(`${num(away)} хоног ороогүй`); if (!p.diags.length) why.push('оношилгоо өгөөгүй');
    return { p, fl, why, need: fl.length * 2 + (sg.includes('stuck') ? 2 : 0) + (sg.includes('fast') ? 1 : 0) + (away >= 7 ? 3 : 0) + (p.diags.length ? 0 : 1) }; })
    .sort((a, b) => b.need - a.need || a.p.name.localeCompare(b.p.name));
  // Sorting is a pair of real buttons (column header on wide screens, chip row on phones); the default order is who needs help first.
  const TS = { name: (a, b) => a.p.name.localeCompare(b.p.name), gr: (a, b) => a.p.gr - b.p.gr || a.p.name.localeCompare(b.p.name), pct: (a, b) => E.gradePct(b.p) - E.gradePct(a.p), last: (a, b) => (b.p.last || 0) - (a.p.last || 0) };
  const tsk = TS[mem.tsort] ? mem.tsort : 'need'; if (TS[tsk]) ps.sort(TS[tsk]);
  const TL = [['need', 'Анхаарах'], ['name', 'Нэр'], ['gr', 'Анги'], ['pct', 'Ахиц'], ['last', 'Сүүлд']];
  const sb = (k, t) => `<button class="sortb" data-a="tsort" data-k="${k}" aria-pressed="${tsk === k}">${t}</button>`;
  const groups = {}; ps.forEach(({ p, fl }) => { const id = p.cur || (fl[0] || {}).id; if (id && MP.byId[id]) (groups[id] = groups[id] || []).push(p); });
  const gl = Object.entries(groups).sort((a, b) => b[1].length - a[1].length || MP.byId[a[0]].gr - MP.byId[b[0]].gr);
  const help = ps.filter(x => x.why.length);
  const lg = `<p class="sm mut" style="margin:10px 0 0">${MP.DKEYS.map(k => `<b>${MP.DSTR[k][0]}</b> ${MP.DSTR[k]}`).join(' · ')}. Тоо нь тухайн салбарт баттай эзэмшсэн анги; «&lt;3» нь 3-р ангиас доош.</p>`;
  // One row of facts per student, shared by the wide table and the phone cards (index 0 = name, then HL).
  const HL = ['Анги', 'Баттай түвшин (Т/А/Г/С)', 'Ангийн ахиц (Ч / Э)', 'Долоо хоног', 'Одоо', 'Давтагддаг алдаа', 'Анхаарах', 'Сүүлд', '7 хоногт', 'Хамгийн их цаг'], NUMC = [3, 4, 9];
  const cells = ({ p, fl }) => { const ep = E.errProfile(p).filter(e => e[0] !== 'unk')[0], away = p.last ? Math.floor((now - p.last) / DAY) : 0, gp = E.gradeProg(p);
    const fh = f => `<i class="sq hp" aria-hidden="true"></i>${T(f.id)}: ${esc(f.why)} <button class="chip sm" data-a="done" data-p="${esc(p.id)}" data-id="${esc(f.id)}">Тусалсан</button>`, ts = E.timeStats(p).find(y => MP.byId[y.id]);
    return [`<button class="lnk" data-a="open" data-p="${esc(p.id)}"><b>${esc(p.name)}</b></button>`, num(p.gr), MP.DKEYS.map(k => secTxt(p, k)).join(' / '), `${num(E.gradePct(p))}% <span class="sm mut">(${num(gp.prof)} / ${num(gp.mast)})</span>`, goalCell(p),
      p.cur ? T(p.cur) : !p.diags.length ? '—' : E.nextSteps(p, 1).length ? 'сонгоогүй' : `<span class="tag m">${num(p.gr)}-р ангийн зам дууссан</span>`, ep ? MP.K[ep[0]] + ' (' + num(ep[1]) + ')' : '—',
      fl.length ? fl.slice(0, 2).map(fh).join('<br>') + (fl.length > 2 ? `<details><summary>Бас ${num(fl.length - 2)}</summary>${fl.slice(2).map(fh).join('<br>')}</details>` : '') : '—',
      (p.last ? day(p.last) : '—') + (away >= 7 ? ` <span class="tag gap">${num(away)} хоног</span>` : ''), hm(E.totalMs(p, E.weekStart(now))), ts ? `${T(ts.id)} <span class="sm mut">${hm(ts.ms)}, ${num(ts.acc)}%</span>` : '—']; };
  // cs = cells(x): markup built above from esc()/num()/T() pieces; why = the reasons built from T() and constants.
  const cardH = ({ p, why }, cs) => `<article class="st-card${why.length ? ' need' : ''}"><div class="row sp">${cs[0]}<span class="sm mut">${num(p.gr)}-р анги</span></div>${why.length ? `<p class="sm"><b>Туслах:</b> ${why.join('; ')}</p>` : ''}<dl><dt>Одоо</dt><dd>${cs[5]}</dd><dt>7 хоногт</dt><dd>${cs[9]}</dd></dl><details><summary>Дэлгэрэнгүй</summary><dl>${[2, 3, 4, 6, 7, 8, 10].map(i => `<dt>${esc(HL[i - 1])}</dt><dd>${cs[i]}</dd>`).join('')}</dl></details></article>`;
  // Student x topic grid (>= 768 px): one table per grade for the chapter the class is on; a cell opens its details.
  const gridH = (g, rows) => { const Yp = MP.Year.plan(g), us = unitsOf(Yp.L), ui = Math.max(0, us.findIndex(u => u.ks.some(([, j]) => j === Yp.cur))), u = us[ui] || us[0]; if (!u) return '';
    const head = '<th scope="col"><span class="vh">Сурагч</span></th>' + u.ks.map((_, i) => `<th scope="col">${num(i + 1)}</th>`).join('');
    const body = rows.map(x => `<tr class="${x.why.length ? 'need' : ''}"><th scope="row"><button class="lnk" data-a="open" data-p="${esc(x.p.id)}">${esc(x.p.name)}</button></th>${u.ks.map(([k]) => `<td><button class="mg-c" data-a="cell" data-p="${esc(x.p.id)}" data-id="${esc(k.id)}">${/* sink-ok: mi() escapes the topic and the name */ mi(E.mlevel(x.p, k.id), k.t, x.p.name)}</button></td>`).join('')}</tr>`).join('');
    return `<div class="card mg-card"><h3>Сэдвийн эзэмшил · ${num(g)}-р анги, Бүлэг ${num(ui + 1)}</h3><div class="mg-w"><table class="mgrid"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div><ol class="mkey">${u.ks.map(([k]) => `<li>${T(k.id)}</li>`).join('')}</ol>${mlegend()}<p class="sm mg-det" aria-live="polite"></p></div>`; };
  const gridsH = () => { const by = {}; ps.forEach(x => (by[x.p.gr] = by[x.p.gr] || []).push(x)); return Object.keys(by).sort((a, b) => a - b).map(g => gridH(+g, by[g])).join(''); };
  app.innerHTML = `<h1>Багшийн самбар</h1>${/* sink-ok: constant markup, no stored data */ role() === 'teacher' && canClaimAdmin() ? '<p class="sm"><a href="#in-admin">Энэ төхөөрөмж дээр админ алга: админы PIN үүсгэх</a></p>' : ''}<p class="lead">Энэ төхөөрөмж дээрх ${num(ps.length)} сурагч. Олон нийтэд харуулах жагсаалт, харьцуулалт хийхгүй. Зорилго нь хэнд, юугаар туслахаа олох.</p>
  ${ps.length ? `<div class="card ${help.length ? 'y' : 'g'}"><h2>Өнөөдөр хэнд туслах вэ</h2>${help.length ? `<ul class="nice">${help.map(x => `<li><button class="lnk" data-a="open" data-p="${esc(x.p.id)}"><b>${esc(x.p.name)}</b></button>: ${x.why.join('; ')}</li>`).join('')}</ul><p class="sm mut">Дохио нь таамаглал: шалтгааныг сурагчаас өөрөөс нь асууж тодруулна. Сэдвээ эзэмшмэгц дохио өөрөө хаагдана.</p>` : '<p>Одоогоор тусгай дохио алга.</p>'}</div>
  <h2 class="sec">Сурагч бүрийн явц</h2>${gridsH()}<div class="sortbar" role="group" aria-label="Эрэмбэлэх">${TL.map(([k, t]) => `<button class="chip" data-a="tsort" data-k="${k}" aria-pressed="${tsk === k}">${t}</button>`).join('')}</div><div class="card scroll t-wide"><table class="stack"><caption class="sr">Сурагч бүрийн явц</caption><thead><tr><th scope="col">${sb('name', 'Сурагч')}</th><th scope="col" class="num">${sb('gr', 'Анги')}</th><th>Баттай салбар</th><th scope="col" class="num">${sb('pct', 'Ангийн ахиц (Ч / Э)')}</th><th>Долоо хоног</th><th>Одоо</th><th>Анхаарах</th><th>Хамгийн их цаг</th><th>${sb('last', 'Дэлгэрэнгүй')}</th></tr></thead><tbody>
  ${ps.map(({ p, fl }) => { const ep = E.errProfile(p).filter(e => e[0] !== 'unk')[0], away = p.last ? Math.floor((now - p.last) / DAY) : 0;
    const fh = f => `<span class="flg"><i class="sq hp" aria-hidden="true"></i><span class="flg-t"><b>${T(f.id)}</b><span class="sm">${esc(f.why)}</span></span><button class="chip sm" data-a="done" data-p="${esc(p.id)}" data-id="${esc(f.id)}">Тусалсан</button></span>`;
    return `<tr><th scope="row" class="rh"><button class="lnk" data-a="open" data-p="${esc(p.id)}"><b>${esc(p.name)}</b></button></th><td class="num">${num(p.gr)}</td><td><span class="secs">${MP.DKEYS.map(k => `<span class="mch">${SHORT[k] === 'Статистик' ? 'Стат.' : SHORT[k]} <b>${secTxt(p, k)}</b></span>`).join('')}</span></td><td class="num">${num(E.gradePct(p))}% <span class="sm mut">(${num(E.gradeProg(p).prof)} / ${num(E.gradeProg(p).mast)})</span></td><td class="num">${goalCell(p)}</td><td>${p.cur ? T(p.cur) : !p.diags.length ? '—' : E.nextSteps(p, 1).length ? 'сонгоогүй' : `<span class="tag m">${num(p.gr)}-р ангийн зам дууссан</span>`}</td><td${fl.length ? ' class="al"' : ''}>${fl.length ? fl.slice(0, 2).map(fh).join('') + (fl.length > 2 ? `<details><summary>Бас ${num(fl.length - 2)}</summary>${fl.slice(2).map(fh).join('')}</details>` : '') : ''}</td><td>${(() => { const x = E.timeStats(p).find(y => MP.byId[y.id]); return x ? `${T(x.id)} <span class="sm mut">${hm(x.ms)}, ${num(x.acc)}%</span>` : '—'; })()}</td><td class="more"><details><summary>Дэлгэрэнгүй</summary><dl class="kv"><dt>Давтагдсан алдаа</dt><dd>${ep ? MP.K[ep[0]] + ' (' + ep[1] + ')' : '—'}</dd><dt>Сүүлд</dt><dd>${p.last ? day(p.last) : '—'}${away >= 7 ? ` <span class="tag gap">${num(away)} хоног</span>` : ''}</dd></dl></details></td></tr>`;}).join('')}</tbody></table>${lg}</div>
  <div class="st-cards">${ps.map(x => cardH(x, cells(x))).join('')}</div>`
  : '<div class="card"><p>Одоогоор сурагч алга. Доороос сурагч нэмэх эсвэл жишээ анги ачаалж самбарыг туршиж үзнэ үү.</p></div>'}
  ${gl.length ? `<h2 class="sec">Жижиг бүлэг (ижил сэдэв дээр)</h2><div class="cards3">${gl.map(([id, m]) => `<div class="card"><p class="sm mut">${num(MP.byId[id].gr)}-р анги · ${MP.byId[id].c} · ${num(m.length)} сурагч</p><h3>${T(id)}</h3><p class="sm">${m.map(p => esc(p.name)).join(', ')}</p><button class="btn o" data-a="lesson" data-id="${id}">10–15 мин хичээлийн төлөвлөгөө</button></div>`).join('')}</div><div id="lesson"></div>` : ''}
  ${classTime(ps.map(x => x.p))}${schedCard()}
  <h2 class="sec">Хэмжилт</h2><div class="card scroll"><table class="stack"><thead><tr><th>Сурагч</th><th>Оношилгоо: эхний → сүүлийн (Т/А/Г/С)</th><th>Давтлагад санаж байсан</th><th>Тусламж хүссэн</th><th>Эргэцүүлэл</th><th>Хандлага (эхний → сүүлийн)</th></tr></thead><tbody>
  ${ps.map(({ p }) => { const a = p.diags[0], b = p.diags[p.diags.length - 1], rt = E.retention(p), L = E.logTally(p, 'd'), hp = L.help, at = x => x && Array.isArray(x.a) ? x.a.map(v => v == null ? '·' : esc(v)).join('') : '—';
    return `<tr><td>${esc(p.name)}</td><td>${a ? MP.DKEYS.map(k => (a.st[k] ? (a.st[k].secure >= 3 ? a.st[k].secure : '&lt;3') : '—') + (b !== a && b.st[k] ? '→' + (b.st[k].secure >= 3 ? b.st[k].secure : '&lt;3') : '')).join(' / ') : '—'}</td><td>${rt.n ? Math.round(rt.ok / rt.n * 100) + '% (' + rt.n + ')' : 'давтлага хийгээгүй'}</td><td>${L.n ? Math.round(hp / L.n * 100) + '%' : '—'}</td><td>${num(p.refl.length)}</td><td>${at(p.att[0])}${p.att.length > 1 ? ' → ' + at(p.att[p.att.length - 1]) : ''}</td></tr>`; }).join('')}</tbody></table>
  <p class="sm mut">Давтан оношилгоо өөр бодлого ашиглана. Апп дээр зарцуулсан цаг, бодсон тоо нь сурсныг шууд хэмжихгүй. Хандлага: 3 асуулт, 2 = тийм, 1 = заримдаа, 0 = үгүй.</p></div>
  <h2 class="sec">Сурагч нэмэх</h2><div class="card">${addStudentForm()}<p class="sm mut" style="margin-top:10px">PIN, анги солих, устгах нь Админ хэсэгт. ${Object.values(st.profs).some(p => p.demo) ? '<button class="lnk" data-a="undemo">Жишээ сурагчдыг устгах</button>' : '<button class="lnk" data-a="demo">Жишээ анги нэмэх (5 сурагч)</button>'}</p></div>`;
  bindAdd(V.teacher); bindSv(); bindSched(V.teacher);
  act.tsort = b => { mem.tsort = b.dataset.k; V.teacher(); };
  act.demo = () => { demoClass(); save(); toast('5 жишээ сурагч нэмэгдлээ'); V.teacher(); };
  act.undemo = () => withBackup(() => { Object.keys(st.profs).forEach(id => { if (st.profs[id].demo) delete st.profs[id]; }); if (!st.profs[st.cur]) st.cur = Object.keys(st.profs)[0] || null; save(); toast('Жишээ сурагчид устлаа'); V.teacher(); });
  act.open = b => { st.cur = b.dataset.p; save(); go('parent'); };
  act.cell = b => { const p = st.profs[b.dataset.p], k = MP.byId[b.dataset.id], d = b.closest('.mg-card'), o = d && d.querySelector('.mg-det'); if (!p || !k || !o) return; const x = (p.sk && p.sk[k.id]) || {};
    o.textContent = p.name + ' · ' + k.t + ': ' + E.LVN[E.mlevel(p, k.id)] + '. ' + num(x.n || 0) + ' бодлого, ' + num(x.ok || 0) + ' зөв.' + (x.lv ? ' Шат: ' + MP.LV[x.lv] + '.' : ''); };
  act.done = b => { const p = st.profs[b.dataset.p]; p.flags.filter(f => f.id === b.dataset.id).forEach(f => f.done = true); save(); V.teacher(); };
  act.lesson = b => { const id = b.dataset.id, k = MP.byId[id], pre = k.p.find(q => MP.byId[q]); const o = b.dataset.more ? (mem.lsOff = (mem.lsOff || 0) + 6) : (mem.lsOff = 0); const w = pre ? pickB(pre, 1, o) : null, ex = pickB(id, 1, o + 1), g1 = pickB(id, 1, o + 2), g2 = pickB(id, 2, o + 3), ex2 = pickB(id, 2, o + 5); const Q = x => itemHTML(x, { noAns: true }); const mis = misOf(id)[0];
    $('#lesson').innerHTML = `<div class="card y pop lesson"><h3>«${k.t}»: 10–15 минутын жижиг бүлгийн хичээл</h3><ol>
    ${w ? `<li><b>2 мин · Суурь сэргээх</b> («${T(pre)}»): ${Q(w)} <span class="sm mut">Хариу: ${MP.ansText(w)}</span></li>` : ''}
    <li><b>4 мин · Багш чангаар бодож үзүүлнэ (бодит зүйл → зураг → тэмдэг):</b> ${Q(ex)}<div class="sm">${sv(ex, k, true)}</div></li>
    <li><b>5 мин · Хосоороо 2 бодлого, бодсоноо тайлбарлана:</b> <div>(1) ${Q(g1)} <span class="sm mut">→ ${MP.ansText(g1)}</span></div><div>(2) ${Q(g2)} <span class="sm mut">→ ${MP.ansText(g2)}</span></div></li>
    <li><b>2–3 мин · Гарах тасалбар (ганцаараа):</b> ${Q(ex2)} <span class="sm mut">→ ${MP.ansText(ex2)}</span></li></ol>
    ${mis ? `<p><b>Ярилцах буруу ойлголт:</b> ${esc(mis)}</p>` : ''}<p class="sm"><b>Зөвлөгөө:</b> ${k.tip}</p><button class="btn lt" data-a="lesson" data-id="${id}" data-more="1">Өөр бодлогоор</button></div>`; $('#lesson').scrollIntoView({ behavior: 'smooth' }); };
};

/* ================= АДМИН ================= */
/* ---------- privacy note, backups, import ---------- */
const PRIV = 'Нууцлал: сурагчийн нэр/хоч, анги, сонирхол, дасгалын явц, амьтан, PIN (кодлосон хэлбэрээр) зөвхөн энэ төхөөрөмжийн хөтөч дээр хадгалагдана. Mathlab эдгээрийг сервер рүү илгээдэггүй. Ганц үл хамаарах зүйл бол Gmail-ээр нэвтрэх үед Google-ийн нэвтрэлтийг манай сервер шалгах явдал. Сурагч Gmail-ээр бүртгүүлбэл зөвхөн Google дугаар (имэйл биш) хадгалагдана. «Хамт бодъё» (AI багш) AI үйлчилгээнд холбогдсон үед бодлогын текстийг тэр үйлчилгээ рүү илгээнэ. Хуудасны үсгийн хэв Google Fonts-оос ачаалагддаг.';
/* Back up the current state to a local key before a destructive change, then run cont(true). When storage is full the
   backup cannot be written: offer a download of the current data first (like an export: no PIN hash, no e-mail) and run
   cont(false) once the download was started, so a full device is never stuck. Nothing changes if the user cancels. */
function withBackup(cont) { const k = E.backup(E.dump(st));
  // The save inside cont must not evict the backup just written (E.io.keep); if both cannot fit, that save fails and the
  // usual "could not save" path runs, with the backup still there.
  if (k) { E.io.keep = k; try { return cont(true); } finally { E.io.keep = null; } }
  dialog('<h2>Нөөц хуулбар хадгалах зай алга</h2><p>Төхөөрөмжийн санах ой дүүрсэн тул энэ хөтөч дээр нөөц хуулбар хадгалж чадсангүй. Үргэлжлүүлэхээс өмнө одоогийн өгөгдлийг файлаар татаж авна уу (PIN, имэйл орохгүй).</p><div class="row"><button class="btn" data-d="dl">Татаж аваад үргэлжлүүлэх</button><button class="btn lt" data-d="n">Болих</button></div>',
    { dl: () => { if (dl('mathlab-' + stamp() + '.json', JSON.stringify(E.exportData(st)))) cont(false); }, n: () => { } }); }
const two = n => String(n).padStart(2, '0'), when = t => { const d = new Date(t); return [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join('.') + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()); };
function backupCard() { const L = E.backupInfo().reverse();
  return `<h2 class="sec">Нөөц хуулбар</h2><div class="card"><p class="sm">Устгах, солих зэрэг өөрчлөлтийн өмнө апп өгөгдлийн хуулбарыг энэ хөтөч дээр автоматаар хадгалдаг (хамгийн ихдээ 3, хуучин нь устна). Татаж авсан файлд PIN, имэйл орохгүй.</p>
  ${L.length ? `<ul class="nice">${L.map(b => `<li><b>${esc(when(b.t))}</b> <span class="sm mut">${num(Math.max(1, Math.round(b.size / 1024)))} КБ</span> <button class="chip sm" data-a="bdl" data-k="${esc(b.k)}">Татах</button> <button class="chip sm" data-a="bdel" data-k="${esc(b.k)}">Устгах</button></li>`).join('')}</ul>` : '<p class="sm mut">Одоогоор нөөц хуулбар алга.</p>'}</div>`; }
/* Import (M1): PINs, Google ids and e-mails in the file are dropped (another device's PIN hashes can never match here),
   every profile goes through E.normProf, and an id that already exists is never overwritten silently: the admin picks
   replace (the current data is backed up first), keep both (new id) or skip. Nothing changes until every question is
   answered; closing a question abandons the whole import. */
function importData(text) {
  let o; try { o = JSON.parse(text); } catch (e) { return toast('JSON буруу байна'); }
  if (!o || o.v !== 1 || !o.profs || typeof o.profs !== 'object') return toast('JSON буруу байна');
  const inc = [];
  Object.values(o.profs).forEach(p => { if (p && typeof p.id === 'string' && p.name && p.sk && Array.isArray(p.log) && MP.GRADES.includes(+p.gr)) { p.gr = +p.gr; p.id = p.id.replace(/[^\w]/g, ''); if (!p.id || ['__proto__', 'constructor', 'prototype'].includes(p.id)) return; p.name = str(p.name).slice(0, 30); p.interests = (Array.isArray(p.interests) ? p.interests : []).filter(x => typeof x === 'string' && Object.hasOwn(INT, x));
    E.strip(p); if (E.normProf(p, p.id) && !inc.some(q => q.id === p.id)) inc.push(p); } });
  const dec = inc.map(p => Object.hasOwn(st.profs, p.id) ? null : 'add');
  const apply = () => dec.includes('replace') ? withBackup(kept => put(kept ? 'bak' : 'file')) : put(null);
  const put = bak => { let n = 0, skip = 0;
    const taken = new Set(Object.keys(st.profs).concat(inc.map(p => p.id)));
    inc.forEach((p, i) => { if (dec[i] === 'skip') { skip++; return; }
      if (dec[i] === 'both') { let k = 2, id; do id = (p.id + '_' + k++).slice(0, 60); while (taken.has(id)); taken.add(id); p.id = id; p.name = p.name.slice(0, 26) + ' (2)'; }
      st.profs[p.id] = p; n++; });
    if (!save()) { toast(`${n} сурагчийн өгөгдлийг энэ төхөөрөмжид хадгалж чадсангүй. Дээрх анхааруулгыг уншина уу.`); return V.admin(); } // keep it in memory, banner explains
    const s0 = st.sess, ev = E.io.evicted; st = E.load(); st.sess = s0; E.io.evicted = ev; // E.load resets io
    toast(n + ' сурагчийн өгөгдөл орлоо' + (skip ? ', ' + skip + ' алгаслаа' : '') + (bak === 'bak' ? '. Солихоос өмнөх өгөгдөл «Нөөц хуулбар» хэсэгт байна.' : bak === 'file' ? '. Солихоос өмнөх өгөгдөл таны татсан файлд байна.' : '')); V.admin(); };
  const ask = i => { while (i < inc.length && dec[i]) i++; if (i >= inc.length) return apply();
    const p = inc[i], c = st.profs[p.id];
    dialog(`<h2>«${esc(p.name)}» аль хэдийн бүртгэлтэй</h2><p>Энэ төхөөрөмж дээр ижил дугаартай сурагч байна: «${esc(c.name)}», ${num(c.gr)}-р анги, ${fmtN(c.tot)} зөв бодлого. Файлд: «${esc(p.name)}», ${num(p.gr)}-р анги, ${fmtN(p.tot)} зөв бодлого.</p>
      <div class="row"><button class="btn" data-d="replace">Файлынхаар солих</button><button class="btn o" data-d="both">Хоёуланг нь үлдээх</button><button class="btn lt" data-d="skip">Алгасах</button></div><p class="sm mut">Солихоос өмнө одоогийн өгөгдлийг нөөц хуулбарт хадгална. Солиход энэ сурагчийн болон эцэг эхийн PIN арилна: файлд PIN ордоггүй тул админ дахин тавина.</p>`,
      { replace: () => { dec[i] = 'replace'; ask(i + 1); }, both: () => { dec[i] = 'both'; ask(i + 1); }, skip: () => { dec[i] = 'skip'; ask(i + 1); } }); };
  ask(0);
}
V.admin = function () {
  freeRO(); const ps = Object.values(st.profs).sort((a, b) => a.gr - b.gr || a.name.localeCompare(b.name)), ts = st.auth.teachers;
  app.innerHTML = `<h1>Удирдлага</h1><p class="lead">Сурагч, багшийн бүртгэл, PIN, тохиргоо, өгөгдөл. Нэвтрэлт зөвхөн энэ төхөөрөмж дээр ажиллана (сервергүй): ах дүү, ангийнхан бие биеийн хэсэгт санамсаргүй орохоос сэргийлнэ.</p>
  <h2 class="sec">Сурагчид (${num(ps.length)})</h2><div class="card scroll"><table class="stack lab-top"><caption class="sr">Сурагчид</caption><thead><tr><th scope="col">Нэр</th><th scope="col">Анги</th><th scope="col">Сурагчийн PIN</th><th scope="col">Эцэг эхийн PIN</th><th scope="col" class="num">Идэвхтэй долоо хоног</th><th scope="col">Бүртгэл</th></tr></thead><tbody>
  ${ps.map(p => `<tr><td><b>${esc(p.name)}</b>${p.g ? ' <span class="tag">Google</span>' : ''}</td><td><select data-gr="${esc(p.id)}" aria-label="Анги">${MP.GRADES.map(g => `<option value="${g}"${g === p.gr ? ' selected' : ''}>${g}</option>`).join('')}</select></td>
    <td>${p.pin ? `<span class="tag m">бий</span> <button class="chip sm" data-a="spin" data-id="${esc(p.id)}">Солих</button> <button class="chip sm" data-a="cpin" data-id="${esc(p.id)}" data-k="pin">Арилгах</button>` : `<button class="chip sm" data-a="spin" data-id="${esc(p.id)}">Тавих</button>`}</td>
    <td>${p.ppin ? `<span class="tag m">бий</span> <button class="chip sm" data-a="cpin" data-id="${esc(p.id)}" data-k="ppin">Шинэчлэх</button>` : '<span class="sm mut">эцэг эх анх нэвтрэхэд үүсгэнэ</span>'}</td>
    <td class="num">${fmtN(E.activeWeeks(p))}</td><td class="dng"><button class="btn lt danger sm" data-a="delp" data-id="${esc(p.id)}">Бүртгэл устгах<span class="sr">: ${esc(p.name)}</span></button></td></tr>`).join('') || '<tr><td colspan="6">Сурагч алга</td></tr>'}</tbody></table>
  <div style="margin-top:14px">${addStudentForm()}</div></div>
  <div class="cards2" style="margin-top:20px"><div class="card"><h2>Багш нар</h2>${ts.length ? `<ul class="nice">${ts.map(t => `<li><b>${esc(t.name)}</b>${t.gmail ? ` <span class="tag" title="${esc(t.gmail)}">Gmail</span>` : ''} <button class="chip sm" data-a="tpin" data-id="${esc(t.id)}">PIN солих</button> <button class="btn lt danger sm" data-a="tdel" data-id="${esc(t.id)}">Бүртгэл устгах<span class="sr">: ${esc(t.name)}</span></button></li>`).join('')}</ul>` : '<p class="sm mut">Багшийн бүртгэл алга.</p>'}
    <form id="tf" class="row filt"><label class="f grow">Шинэ багш <input id="tn" maxlength="30" required autocomplete="off" placeholder="Нэр"></label><button class="btn o" type="submit">PIN-тэй нэмэх</button></form>
    ${st.sess && st.sess.via === 'g' ? '' : '<p style="margin-top:14px"><button class="btn lt" data-a="apin">Админы PIN солих</button></p>'}</div>
  <div class="card"><h2>Тохиргоо</h2><p class="sm">Өдрийн зорилго: 3–4-р анги өдөрт 20, 5–6-р анги өдөрт 30 бодлого; 7–12-р анги долоо хоногийн минутаа өөрөө тавина. Идэвхтэй долоо хоног = 3 өдөр бодож, 1 сэдэвт ахисан. Сурагч бүрийн тоглоомыг «Явцын тойм» хуудаснаас хаана.</p>
    <h3 style="margin-top:14px">Суралцах дүрэм</h3><ul class="nice sm"><li>Шат бүрт сүүлийн 10 бодлогоос дор хаяж 3-ыг цэвэр (тусламжгүй, эхний оролдлогоор) зөв бодож, сүүлийн 2 нь цэвэр бол дараагийн шат. Эзэмшлийн тооцоо (BKT) шат ахиулахад оролцохгүй.</li><li>Тухайн түвшний сүүлийн 6 бодлогоос 3-ыг алдвал (алдаатай хариулт өгсөн бодлого; «Мэдэхгүй», зөвлөгөө, бичлэгийн алдаа тооцогдохгүй) яг нэг шат доош; Хялбар дээр мөн адил бол суурь сэдэв, Чадварлаг болмогц буцна. Буурсны дараа богино онолын хичээлийг санал болгоно (заавал биш), дараа нь «хагас бодсон» 2 жишээ.</li><li>Гурван шат цэвэр давбал Чадварлаг (дараагийн сэдвүүд нээгдэнэ); маргаашаас нээгдэх «Холимог давтлага»-д тухайн сэдвийн бодлогуудыг тусламжгүй, эхний оролдлогоор бүгдийг зөв бодвол Эзэмшсэн. Давтлагад алдвал Чадварлаг болж, богино нөхөх дасгал гарна.</li><li>Ахиц (%): Эзэмшсэн 100, Чадварлаг 80, оношилгоогоор 80, дадлагад давсан шат бүр 80/3; эхлээгүй 0. Сурагч, эцэг эх, багш ижил тоог харна.</li><li>Давтлага 1, 3, 7, 21, 60 хоногийн дараа.</li><li>3–6-р ангид тамагочи (оноогоор хувцас, эд анги; тоглоом ★80, математикийн тоглоом ★40, өдөрт 3 энгийн тоглоом хүртэл); 7–12-р ангид мэдлэгийн одон орон, тоглоом сурагчийн сонголтоор (★100). Орой 21 цагаас хойш тамагочи унтахыг сануулна.</li></ul></div></div>
  ${promoCard()}${schedCard()}
  ${ps.length ? `<h2 class="sec">Суралцсан хугацаа</h2><div class="card scroll"><table class="stack"><thead><tr><th>Сурагч</th><th>Анги</th><th>Энэ 7 хоног</th><th>Энэ сар</th><th>Нийт</th><th>Нэг бодлогод</th><th>Хамгийн их цаг зарцуулсан сэдэв</th></tr></thead><tbody>${ps.map(p => { const now = Date.now(), d0 = new Date(now); d0.setDate(1); d0.setHours(0, 0, 0, 0); const n = E.logTally(p, 't').n, all = E.totalMs(p), x = E.timeStats(p).find(y => MP.byId[y.id]); return `<tr><td><b>${esc(p.name)}</b></td><td>${num(p.gr)}</td><td class="num">${hm(E.totalMs(p, E.weekStart(now)))}</td><td class="num">${hm(E.totalMs(p, d0.getTime()))}</td><td class="num">${hm(all)}</td><td class="num">${n ? secs(all / n) : '—'}</td><td>${x ? `${T(x.id)} <span class="sm mut">${hm(x.ms)}, ${num(x.acc)}% зөв</span>` : '—'}</td></tr>`; }).join('')}</tbody></table><p class="sm mut">Сэдэв тус бүрийн дэлгэрэнгүй (алдаа, зөвлөмж) сурагчийн «Тайлан» хэсэгт.</p></div>${classTime(ps)}` : ''}
  <h2 class="sec">Өгөгдөл</h2><div class="card"><p class="sm">${PRIV}</p><p class="sm">Өөр төхөөрөмж рүү шилжүүлэх эсвэл нөөцлөхдөө хуулж аваад, нөгөө талд буулгана. Хуулбарт PIN, имэйл, Google дугаар орохгүй: шилжүүлсний дараа PIN-ийг дахин тавина.</p>
  <div class="row"><button class="btn o" data-a="copy">Бүх өгөгдлийг хуулах</button><button class="btn lt" data-a="imp">Буулгасныг оруулах</button>${ps.some(p => p.demo) ? '<button class="btn lt" data-a="undemo">Жишээ сурагчдыг устгах</button>' : '<button class="btn lt" data-a="demo">Жишээ анги нэмэх</button>'}<button class="btn lt danger" data-a="wipe">Бүгдийг устгах</button></div>
  <textarea id="io" aria-label="Өгөгдөл JSON" placeholder="Энд JSON буулгана" style="margin-top:12px"></textarea></div>
  ${backupCard()}`;
  bindAdd(V.admin); bindSched(V.admin);
  app.querySelectorAll('select[data-gr]').forEach(s => s.onchange = () => { const p = st.profs[s.dataset.gr]; p.gr = +s.value; save(); toast(`${/* sink-ok: toast uses textContent */ p.name}: ${num(p.gr)}-р анги`); });
  act.spin = b => { const p = st.profs[b.dataset.id]; newPin(`${esc(p.name)}-ийн PIN`, h => { p.pin = h; save(); toast('PIN хадгаллаа'); V.admin(); }); };
  act.cpin = b => { const p = st.profs[b.dataset.id]; p[b.dataset.k] = null; save(); toast(b.dataset.k === 'pin' ? 'Сурагчийн PIN арилгалаа' : 'Эцэг эх дараагийн удаа шинэ PIN үүсгэнэ'); V.admin(); };
  bindPromo(() => { const y = scrollY; V.admin(); scrollTo(0, y); });
  act.delp = b => { const p = st.profs[b.dataset.id]; if (!p) return; reauth(`«${esc(p.name)}»-ийг устгахын өмнө админ гэдгээ баталгаажуулна уу.`, () => dialog(`<h2>«${esc(p.name)}»-ийн бүх өгөгдлийг устгах уу?</h2><p>Явц, амьтан, оношилгоо бүгд устна. Устгахаас өмнө одоогийн өгөгдлийн хуулбарыг энэ хөтөч дээр («Нөөц хуулбар» хэсэгт) хадгална.</p><div class="row"><button class="btn danger" data-d="y">Устгах</button><button class="btn lt" data-d="n">Болих</button></div>`,
    { y: () => withBackup(kept => { delete st.profs[p.id]; if (st.cur === p.id) st.cur = null; if (!save()) { toast('Өөрчлөлтийг хадгалж чадсангүй. Дээрх анхааруулгыг уншина уу.'); return V.admin(); } toast(kept ? 'Устгалаа. Өмнөх хуулбар «Нөөц хуулбар» хэсэгт байна.' : 'Устгалаа. Өмнөх өгөгдөл таны татсан файлд байна.'); V.admin(); }), n: () => { } })); };
  act.tpin = b => { const t = ts.find(x => x.id === b.dataset.id); newPin(`${esc(t.name)}-ийн шинэ PIN`, h => { t.pin = h; save(); toast('PIN шинэчиллээ'); }); };
  act.tdel = b => { const t = ts.find(x => x.id === b.dataset.id); if (!t) return; dialog(`<h2>«${esc(t.name)}» багшийн бүртгэлийг устгах уу?</h2><p>Багшийн PIN устна. Устгахаас өмнө өгөгдлийн хуулбарыг «Нөөц хуулбар» хэсэгт хадгална.</p><div class="row"><button class="btn danger" data-d="y">Устгах</button><button class="btn lt" data-d="n">Болих</button></div>`, { y: () => withBackup(() => { st.auth.teachers = ts.filter(x => x.id !== t.id); save(); V.admin(); }), n: () => { } }); };
  // The admin session is sealed to the PIN hash: re-seal it after a change so the admin stays signed in.
  act.apin = () => { if (gOn()) return; newPin('Админы шинэ PIN', h => { st.auth.admin = h; save(); setSess(Object.assign({}, st.sess)); toast('Админы PIN шинэчиллээ'); }); };
  $('#tf').addEventListener('submit', e => { e.preventDefault(); const n = $('#tn').value.trim(); if (!n) return; newPin(`${esc(n)}-ийн PIN`, h => { st.auth.teachers.push({ id: 't' + Date.now().toString(36), name: n.slice(0, 30), pin: h }); save(); V.admin(); }); });
  act.demo = () => { demoClass(); save(); toast('5 жишээ сурагч нэмэгдлээ'); V.admin(); };
  act.undemo = () => withBackup(() => { Object.keys(st.profs).forEach(id => { if (st.profs[id].demo) delete st.profs[id]; }); if (!st.profs[st.cur]) st.cur = null; save(); V.admin(); });
  // Full export: re-authenticate first; no PIN hash, e-mail, Google id, session or auth block (E.exportData).
  act.copy = () => reauth('Бүх өгөгдлийг хуулахын өмнө админ гэдгээ баталгаажуулна уу.', () => { const s = JSON.stringify(E.exportData(st)); $('#io').value = s; if (navigator.clipboard) navigator.clipboard.writeText(s).then(() => toast('Хуулагдлаа'), () => toast('Доорх талбараас гараар хуулна уу')); else toast('Доорх талбараас гараар хуулна уу'); });
  act.imp = () => importData($('#io').value);
  act.wipe = () => reauth('Бүх өгөгдлийг устгахын өмнө админ гэдгээ баталгаажуулна уу.', () => dialog('<h2>Энэ төхөөрөмж дээрх БҮХ өгөгдлийг устгах уу?</h2><p>Бүх сурагч, багш, PIN, тохиргоо устна. Устгахаас өмнө одоогийн өгөгдлийн хуулбарыг энэ хөтөч дээр нөөц болгон хадгална.</p><div class="row"><button class="btn danger" data-d="y">Бүгдийг устгах</button><button class="btn lt" data-d="n">Болих</button></div>',
    { y: () => withBackup(kept => { st = E.fresh(); save(); setSess(null); mem.gv = null; go('home');
      dialog('<h2>Устгалаа</h2><p>' + (kept ? 'Өмнөх өгөгдлийн хуулбар энэ хөтөч дээр нөөц болгон үлдсэн. Шинэ админ «Удирдлага → Нөөц хуулбар» хэсгээс татаж авч болно. Хөтчийн өгөгдлийг цэвэрлэвэл энэ хуулбар ч устна.' : 'Өмнөх өгөгдөл таны татсан файлд байна.') + '</p><div class="row"><button class="btn" data-d="x">Ойлголоо</button></div>', { x: () => { } }); }), n: () => { } }));
  act.bdl = b => { const k = b.dataset.k; reauth('Нөөц хуулбар татахын өмнө админ гэдгээ баталгаажуулна уу.', () => { const raw = E.backupGet(k); if (raw == null) return toast('Нөөц олдсонгүй');
    // A readable backup is downloaded like an export (no PIN hash, no e-mail). An unreadable one can only be saved as is,
    // the same as the recovery screen's download (Step 2): it is the only copy of that data.
    let out = raw; try { const o = JSON.parse(raw); if (o && typeof o === 'object' && o.profs && typeof o.profs === 'object') out = JSON.stringify(E.exportData(o)); } catch (e) { }
    dl('mathlab-nooc-' + k.slice(E.BAK.length) + '.json', out); }); };
  act.bdel = b => { const k = b.dataset.k; reauth('Нөөц хуулбар устгахын өмнө админ гэдгээ баталгаажуулна уу.', () => dialog('<h2>Энэ нөөц хуулбарыг устгах уу?</h2><p>Устгасан хуулбарыг сэргээх боломжгүй. Хэрэгтэй бол эхлээд татаж аваарай.</p><div class="row"><button class="btn danger" data-d="y">Устгах</button><button class="btn lt" data-d="n">Болих</button></div>',
    { y: () => { toast(E.backupDel(k) ? 'Нөөц хуулбарыг устгалаа' : 'Нөөц олдсонгүй'); V.admin(); }, n: () => { } })); };
};

/* ================= ЭЦЭГ ЭХ ================= */
V.parent = function () {
  freeRO(); const p = pr(); if (!p) return go(HOMEOF[role()]); const r = p.diags[p.diags.length - 1], w0 = E.week(p, 0), w1 = E.week(p, 1), cur = p.cur ? MP.sk(p.cur) : (r ? E.nextSteps(p, 1)[0] : null);
  const gp = E.gradeProg(p); const strong = r ? MP.DKEYS.filter(k => r.st[k] && r.st[k].secure >= r.st[k].top) : [];
  app.innerHTML = `${role() !== 'parent' ? '<p class="lks"><a href="#teacher">← Самбар руу</a></p>' : ''}<h1>Явцын тойм: ${esc(p.name)}</h1><p class="lead">${num(p.gr)}-р анги. Бусад хүүхэдтэй харьцуулах шаардлагагүй: өөрийнх нь өсөлт л чухал.</p>
  <div class="dash"><div class="dash-l">${goalCard(p)}${gamesCard(p)}${p.pet && p.gr <= 9 ? `<div class="card"><h3>${esc(Pet.HS.sw)}</h3><p class="sm">${p.hoff === true ? esc(p.name) + '-ийн тамагочид гэдсийн хэмжүүр, асуулт байхгүй.' : 'Өлссөн үед тамагочи зүгээр л өлссөн харагдана: өсөлт, эд зүйл, оноо хэвээр үлдэнэ.'}</p><button class="btn o" data-a="hsw" aria-pressed="${p.hoff === true}">${esc(p.hoff === true ? Pet.HS.swOff : Pet.HS.swHide)}</button></div>` : ''}${dropCard(p)}
  <div class="card"><h3>Товчоор</h3><ul class="nice">
  <li>${num(p.gr)}-р ангийн ахиц: <b>${num(gp.pct)}%</b>. Чадварлаг ${num(gp.prof)}, Эзэмшсэн ${num(gp.mast)} (${num(gp.n)} сэдвээс). Энэ долоо хоногт Чадварлаг болсон: ${w0.mast} (өмнөх: ${w1.mast}).</li><li>Энэ долоо хоногт ${w0.days} өдөр, ${w0.done} бодлого бодсон. Анхны оролдлогоор зөв: ${w0.acc}%.</li>
  ${strong.length ? `<li>Ангийнхаа түвшинд баттай: ${strong.map(k => SN[k]).join(', ')}.</li>` : ''}${cur ? `<li>Одоо суралцаж буй: <b>${cur.t}</b> (${cur.gr}-р анги, ${SN[MP.dOf(cur.s)]}).</li>` : ''}
  ${p.stack.length ? '<li>Одоогоор доод ангийн суурь сэдвийг бэхжүүлж байна. Энэ бол хэвийн, зориуд хийж буй алхам.</li>' : ''}${p.pet && Pet.KINDS[p.pet.kind] ? `<li>Тамагочи: ${esc(p.pet.name)} (${Pet.KINDS[p.pet.kind].n}), ${Pet.stageName(Pet.fix(p.pet)).toLowerCase()}. Оноо: ★ ${fmtN(p.pts || 0)}.</li>` : ''}</ul>${r ? '<p class="lks"><a href="#result">Оношилгооны дүгнэлт</a></p>' : ''}</div>
  <div class="card"><h3>Хүүхдэд хэлж болох үг</h3><ul class="nice"><li>«Өнөөдөр юу шинээр сурсан бэ? Надад заагаад өгөөч.»</li><li>«Хэцүү байсан ч оролдсон чинь чухал.»</li><li>«Алдаагаа хаана гаргаснаа олсон уу?»</li></ul><p class="sm mut">«Чи ухаантай» гэхээсээ илүү хичээл зүтгэл, стратегийг нь онцлоорой.</p></div></div>
  <div class="dash-r"><div class="card y"><h3>Гэрт хийх нэг жижиг зүйл</h3><p>${HOME[cur ? MP.dOf(cur.s) : 'N']}</p><p class="sm mut">5–10 минут, тоглоом шиг. Дүн тавих, загнах хэрэггүй.</p></div>
  ${r ? `<div class="card"><h3>Салбар бүрийн баттай түвшин</h3><table><tbody>${MP.DKEYS.map(k => `<tr><td>${SN[k]}</td><td class="num">${r.st[k] ? (r.st[k].secure >= 3 ? r.st[k].secure + '-р анги' : '3-р ангиас доош') : '—'}</td></tr>`).join('')}</tbody></table><p class="sm mut">Оношилгоо (${day(r.t)}) ба дадлагын явцаар.</p></div>` : '<div class="card"><p>Хүүхэд оношилгоо өгөөгүй байна.</p></div>'}</div></div>
  <h2 class="sec">Цаг ба гацаа</h2><div class="card">${timeHead(p)}${timeTable(p, 15)}</div>`;
  act.gsw = () => { p.goff = p.goff !== true; save(); V.parent(); };
  act.dsw = () => { p.doff = p.doff !== true; save(); V.parent(); };
  act.hsw = () => { p.hoff = p.hoff !== true; if (p.hoff !== true && p.pet) { Pet.fix(p.pet); p.pet.hd = Pet.hDay(Date.now()); p.pet.hs = false; } /* days spent hidden are not an absence */ save(); V.parent(); };
};

/* ---------- AI багшид өгөх контекст ---------- */
Tu.init(() => {
  if (!['learn', 'review', 'challenge'].includes(mem.view) || !mem.it || role() !== 'student') return null; const it = mem.it, q = it.p, sk = MP.byId[q.id], p = pr();
  const ex = E.example(p, q.id, q.lv, q.ix);
  return { key: q.id + '|' + q.lv + '|' + q.ix, gr: p.gr, title: sk.t, level: MP.LV[q.lv], strand: MP.dOf(sk.s), q: Tu.plain(q.q), fig: q.fig ? Tu.figText(q.fig) : '', figSvg: q.fig || '', ans: Tu.plain(MP.ansText(q)), sol: Tu.plainSol(q), tip: Tu.plain(sk.tip), mis: Tu.plain(misOf(q.id)[0] || ''), tries: it.tries, done: it.done, last: it.last,
    ex: { q: Tu.plain(ex.q), sol: Tu.plainSol(ex), ans: Tu.plain(MP.ansText(ex)) } };
});
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) MP.dbg = () => ({ mem, st }); // зөвхөн дотоод туршилтад
route();
// Once /api/config answers, Google mode may end a PIN admin session (or redraw the admin sign-in page).
if (MP.GA) MP.GA.cfg().then(() => { if ((st.sess && role() !== st.sess.role) || mem.view === 'in-admin') route(); });
}
