/* Mathlab — дэлгэцүүд, нэвтрэх (сурагч / эцэг эх / багш / админ), сэдэл */
{
const MP = globalThis.MP, E = MP.E, Pet = MP.Pet, Stars = MP.Stars, Tu = MP.Tutor, $ = s => document.querySelector(s), app = $('#app');
let st = E.load(); const mem = { sess: { n: 0 }, gv: null }; // gv: last Google result api/auth.js verified, memory only ({ sub, admin })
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
document.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b && GACT[b.dataset.g]) { e.preventDefault(); GACT[b.dataset.g](b); } });
function toast(m) { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 3200); }
function dialog(html, acts, cls) { const d = document.createElement('div'); d.className = 'dlg'; d.innerHTML = `<div class="card pop ${cls || ''}" role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(d);
  d.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (e.target === d) d.remove(); if (!b) return; const f = acts[b.dataset.d]; if (f && f(b, d) === false) return; d.remove(); });
  d.addEventListener('keydown', e => { if (e.key === 'Escape') d.remove(); }); const f = d.querySelector('input,button'); if (f) f.focus(); return d; }

/* ---------- жижиг дүрс тэмдэг ---------- */
const IC = { home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>', learn: '<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>', path: '<path d="M7 21V3M17 21V3M7 7h10M7 12h10M7 17h10"/>',
  buddy: '<circle cx="6.5" cy="10" r="2"/><circle cx="10" cy="6" r="2"/><circle cx="14" cy="6" r="2"/><circle cx="17.5" cy="10" r="2"/><path d="M12 12c-3.5 0-6 3.5-6 5.5 0 2 2 2.5 3 2.5h6c1 0 3-.5 3-2.5 0-2-2.5-5.5-6-5.5z"/>',
  star: '<path d="M12 3l2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.6l-5.3 2.8 1.1-6L3.4 9.3l6-.8z"/>', month: '<path d="M5 21V4M5 4h12l-2.5 4L17 12H5"/>',
  parent: '<circle cx="8.5" cy="7.5" r="3"/><circle cx="17" cy="9.5" r="2.3"/><path d="M3 20c0-3.5 2.5-6 5.5-6s5.5 2.5 5.5 6M14.5 20c0-2.6 1.2-4.6 2.6-4.6S21 17.4 21 20"/>',
  teacher: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4M7 9h6M7 12h4"/>', admin: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  student: '<circle cx="12" cy="7.5" r="4"/><path d="M4 21c0-4.5 3.6-7 8-7s8 2.5 8 7"/>', map: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14"/>',
  bank: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>', speak: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 9c1.3 1.6 1.3 4.4 0 6M19 6.5c2.6 3 2.6 8 0 11"/>',
  out: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>', plus: '<path d="M12 5v14M5 12h14"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>' };
const ico = (k, c) => `<svg class="ic ${c || ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;

/* ---------- өгөгдөл ---------- */
const INT = { sport: ['Спорт', { N: 'оноо, хугацааг харьцуулж тоймлох', A: 'тоглогчийн статистикийг томьёогоор тооцох', G: 'талбайн хэмжээ, бөмбөгийн нисэх зам', S: 'дундаж оноо, хожих магадлал' }], animals: ['Амьтан', { N: 'малын тооллого, сүргийн тоо', A: 'өсөлтийг таамаглах', G: 'хашааны периметр, талбай', S: 'амьтны жингийн дундаж' }], money: ['Мөнгө, дэлгүүр', { N: 'хямдрал, хүү, хариулт мөнгө', A: 'төсвөө тэгшитгэлээр төлөвлөх', G: 'савлагааны хэмжээ, эзлэхүүн', S: 'үнийн өөрчлөлтийн график' }], art: ['Зураг, урлаг', { N: 'харьцаа, будаг холих', A: 'хээ угалзны давталт, зүй тогтол', G: 'тэгш хэм, хувиргалт', S: 'санал асуулгын диаграмм' }], tech: ['Технологи', { N: 'МБ, ГБ — их тоо', A: 'кодын хувьсагч, функц', G: 'дэлгэцийн координат, хөдөлгөөн', S: 'тоглоомын санамсаргүй үзэгдэл' }], nature: ['Байгаль, аялал', { N: 'температур, сөрөг тоо', A: 'хурд, зам, хугацаа', G: 'газрын зураг, масштаб, азимут', S: 'цаг агаарын өгөгдөл' }] };
const CAREER = { sport: 'Спортын шинжээч, дасгалжуулагч тоглолтын өгөгдлийг статистикаар задалдаг.', animals: 'Мал эмч, биологич тун, өсөлт, популяцийг тооцдог.', money: 'Нягтлан, банкир, бизнес эрхлэгч хүү, процент, төсвөөр ажилладаг.', art: 'Дизайнер, архитектор харьцаа, тэгш хэм, геометр ашигладаг.', tech: 'Программист, тоглоом хөгжүүлэгч функц, координат, магадлалаар ажилладаг.', nature: 'Цаг уурч, газарзүйч масштаб, өгөгдөл, загварчлал ашигладаг.' };
const HOME = { N: 'Дэлгүүрт хоёр барааны үнийг тоймлон нэмж, нийт хэд орчим болохыг хүүхдээр таалгаарай. Дараа нь бодит дүнтэй харьцуулаарай.', A: '«Би нэг тоо бодлоо: 3-аар үржүүлээд 2 нэмэхэд 17 болсон. Ямар тоо вэ?» гэх мэт нууц тооны тоглоомыг ээлжлэн тоглоорой.', G: 'Гэрийн ширээ, цонхны урт, өргөнийг хамт хэмжиж периметр, талбайг нь тооцоорой.', S: 'Долоо хоногийн өглөөний температурыг тэмдэглэж, хамгийн их, хамгийн бага, дунджийг олуулаарай.' };
const SUPPORT = ['Алдаа бол тархи шинэ зүйл сурч байгаагийн тэмдэг.', 'Одоохондоо чадахгүй байна — «одоохондоо» гэдэг үг чухал.', 'Ямар алхам хийснээ тайлбарлаж чадах уу?', 'Өчигдрөөс юугаараа ахисан бэ?', 'Тусламж хүсэх нь сайн суралцагчийн зуршил.'];
const OKS = ['Зөв!', 'Тийм, зөв байна.', 'Зөв. Алхмаа шалгасан нь харагдаж байна.', 'Яг зөв. Дараагийнх руу.', 'Зөв! Сайн бодлоо.'];
const ATT = ['Математик надад таалагддаг.', 'Хэцүү бодлого гарахад би оролддог.', 'Би алдаанаасаа сурч чадна.'];
const CHECK = { num: 'Хариугаа бодлогын нөхцөлд буцааж тавиад таарч байгаа эсэхийг шалга. Тоймлон бодоход ойролцоо гарч байна уу?', frac: 'Бутархайгаа хураасан эсэхээ, тэмдэг нь зөв эсэхийг шалга.', mc: 'Бусад хариулт яагаад тохирохгүйг тайлбарлаж чадах уу?', fields: 'Олсон утга бүрээ нөхцөлд орлуулж шалга.' };
const STOPS = ['Гэр', 'Тэрэлж', 'Хархорум', 'Орхоны хүрхрээ', 'Хөвсгөл нуур', 'Тэрхийн Цагаан нуур', 'Хонгорын элс', 'Алтай', 'Отгонтэнгэр'];
const stepOf = () => Math.max(50, Math.round(st.set.month / 8));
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
  return `<div class="scroll"><table class="stack"><thead><tr><th>Сэдэв</th><th>Нийт цаг</th><th>Бодлого</th><th>Нэг бодлогод</th><th>Зөв</th><th>Онолын хичээл</th><th>Дүгнэлт, зөвлөмж</th></tr></thead><tbody>${ts.map(x => `<tr><td>${T(x.id)} <span class="sm mut">${MP.byId[x.id].gr}-р анги</span></td><td class="num">${hm(x.ms)}</td><td class="num">${x.n}</td><td class="num">${secs(x.avg)}</td><td class="num">${x.acc}%</td><td class="num">${x.les || '—'}</td><td>${recOf(x)}</td></tr>`).join('')}</tbody></table></div>`; }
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
  const lbl = p ? `${num(mCount(p, Yp).ok)} / ${num(L.length)} сэдэв Чадварлаг+${Yp.cur >= 0 ? ', одоо: ' + L[Yp.cur].t : ''}` : `Хичээлийн жилийн ${num(L.length)} сэдэв`;
  return `<div class="yl"><div class="yl-t" role="img" aria-label="${esc(lbl)}">${L.map((k, i) => `<i class="sq l${p ? E.mlevel(p, k.id) : 0}${i === Yp.cur ? ' now' : ''}${i > Yp.cur ? ' fut' : ''}" aria-hidden="true" title="${esc(k.t)}"></i>`).join('')}</div><div class="yl-m">${lab}</div>${Yp.cur >= 0 ? `<b class="yl-flag" aria-hidden="true" style="left:${((Yp.cur + .5) / L.length * 100).toFixed(1)}%">Одоо</b>` : ''}</div><p class="sm mut yl-cap">Сар (9 → 5) · дөрвөлжин бүр нэг сэдэв. ${Yp.over ? 'Багш хуваарийг тааруулсан.' : 'Хуваарь ойролцоо.'}</p>`; }
/* Mastery icon: one helper for home, path and the teacher grid. t = topic title (escaped here). */
const mi = (lv, t, who) => `<i class="sq l${num(lv)}" role="img" aria-label="${esc((t ? t + ': ' : '') + E.LVN[lv] + (who ? ' (' + who + ')' : ''))}"></i>`; // the student name goes last: no attribute value may start with stored text
const mlegend = () => `<div class="mleg">${E.LVN.map((n, i) => `<span>${mi(i).replace('role="img"', 'aria-hidden="true"')}${n}</span>`).join('')}</div>`;
/* Chapter grouping of a year plan: [{ch, s, n, ks:[[skill, index]]}]. Used by the path and the teacher grid. */
const unitsOf = L => { const units = []; L.forEach((k, i) => { const ch = (/^(\d+\.\d+)/.exec(k.c || '') || [, '?'])[1]; let u = units[units.length - 1]; if (!u || u.ch !== ch) units.push(u = { ch, ks: [] }); u.ks.push([k, i]); });
  units.forEach(u => { const c = {}; u.ks.forEach(([k]) => { c[k.s] = (c[k.s] || 0) + 1; }); u.s = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; u.n = MP.STR[u.s] || ''; }); return units; };
/* The one mastery number (Чадварлаг+ = level >= 3). Home and path both show exactly this. */
const mCount = (p, Yp) => { const M = Yp.L.length, ok = p ? Yp.L.filter(k => E.mlevel(p, k.id) >= 3).length : 0; return { ok, M, html: `<p class="mcount"><b>${num(ok)} / ${num(M)}</b> сэдэв Чадварлаг+</p>` }; };
const misCache = new Map();
function misOf(id) { if (misCache.has(id)) return misCache.get(id); const m = new Map(); [1, 2, 3].forEach(lv => E.bank(id, lv).slice(0, 40).forEach(p => { (p.errs || []).forEach(e => e[1] && m.set(e[1], (m.get(e[1]) || 0) + 1)); (p.opts || []).forEach(o => o.mis && m.set(o.mis, (m.get(o.mis) || 0) + 1)); })); const r = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]); misCache.set(id, r); return r; }

/* ---------- үүрэг, навигаци ---------- */
const NAVS = { guest: [['home', 'Нүүр', 'home'], ['map', 'Хөтөлбөр', 'map']],
  student: [['home', 'Нүүр', 'home'], ['learn', 'Дасгал', 'learn'], ['path', 'Хөтөлбөр', 'path'], ['buddy', '', ''], ['month', 'Сарын аялал', 'month']],
  parent: [['parent', 'Тайлан', 'parent'], ['month', 'Сарын аялал', 'month'], ['map', 'Хөтөлбөр', 'map']],
  teacher: [['teacher', 'Самбар', 'teacher'], ['map', 'Хөтөлбөр', 'map'], ['bank', 'Сан', 'bank']],
  admin: [['admin', 'Удирдлага', 'admin'], ['teacher', 'Самбар', 'teacher'], ['map', 'Хөтөлбөр', 'map'], ['bank', 'Сан', 'bank']] };
const HOMEOF = { guest: 'home', student: 'home', parent: 'parent', teacher: 'teacher', admin: 'admin' };
const ALLOW = { home: ['guest', 'student'], learn: ['student'], review: ['student'], challenge: ['student'], mix: ['student'], diag: ['student'], result: ['student', 'parent', 'teacher', 'admin'], path: ['student'], profile: ['student'], buddy: ['student'], stars: ['student'], month: ['student', 'parent'],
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
  E.set = st.set; const pp = pr(); MP.Snd.on = !(r === 'student' && pp && pp.snd === false);
  mem.view = h; chrome(h); act = {}; V[h](); Tu.show(r === 'student' && h !== 'diag' && h !== 'mix'); Tu.changed();
  if (r === 'student' && pp && Pet.night() && h !== 'diag' && (!mem.nightAt || Date.now() - mem.nightAt > 3600e3)) { mem.nightAt = Date.now(); setTimeout(bedtime, 400); }
}
function go(h) { if (location.hash === '#' + h) route(); else location.hash = h; }
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
function chrome(h) {
  const r = role(), p = pr(), L = navList(), cur = h === 'review' || h === 'challenge' || h === 'mix' ? 'learn' : h;
  document.body.dataset.role = r; document.documentElement.dataset.young = r === 'student' && young(p) ? '1' : ''; document.documentElement.style.setProperty('--fs', r === 'student' && p && p.fs ? p.fs : 1);
  $('#nav').innerHTML = L.map(([a, t]) => `<a href="#${a}"${a === cur ? ' aria-current="page"' : ''}>${t}</a>`).join('') + (r === 'guest' || r === 'student' ? '' : '<a href="arga-zui.html">Арга зүй</a>');
  $('#tabbar').innerHTML = r === 'student' ? L.map(([a, t, i]) => `<a href="#${a}"${a === cur ? ' aria-current="page"' : ''}>${ico(i, i === 'buddy' || i === 'star' ? 'fill' : '')}<span>${t.replace('Сарын аялал', 'Аялал').replace('Миний амьтан', 'Амьтан').replace('Миний зам', 'Зам')}</span></a>`).join('') : '';
  $('#tabbar').hidden = r !== 'student';
  const RL = { student: p ? `${esc(p.name)} · ${num(p.gr)}-р анги` : '', parent: `Эцэг эх${p ? ' · ' + esc(p.name) : ''}`, teacher: 'Багш' + (st.sess && st.sess.name ? ' · ' + esc(st.sess.name) : ''), admin: 'Админ' };
  $('#who').innerHTML = r === 'guest' ? `<a class="btn sm" href="#in-student">Нэвтрэх</a>` : `<details class="menu"><summary><span class="av">${esc((RL[r] || '?').trim()[0])}</span><span class="wl">${RL[r]}</span></summary><div class="menu-b">
    ${r === 'student' ? `<a class="btn lt" href="#profile">${ico('student')} Миний профайл</a>` : ''}
    ${r === 'student' ? `<p class="sm mut">Үсгийн хэмжээ</p><div class="row">${[[1, 'Аа'], [1.12, 'Аа+'], [1.25, 'Аа++']].map(([v, t]) => `<button class="chip" data-g="fs" data-v="${v}" aria-pressed="${(p.fs || 1) === v}">${t}</button>`).join('')}</div>` : ''}
    ${r === 'student' ? `<p class="sm mut">Дуу</p><div class="row"><button class="chip" data-g="snd" aria-pressed="${p.snd !== false}">${p.snd !== false ? '🔊 Асаалттай' : '🔇 Унтраалттай'}</button></div>` : ''}
    <button class="btn lt" data-g="logout">${ico('out')} Гарах</button></div></details>`;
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
  const R = E.recovery; document.body.dataset.role = 'guest'; $('#nav').innerHTML = ''; $('#who').innerHTML = ''; $('#tabbar').innerHTML = ''; $('#tabbar').hidden = true; mem.view = 'recovery'; act = {};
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
  dialog(`<div class="gift night-g">${pet ? Pet.svg(pet, { mood: 'sleep' }) : '<span style="font-size:4rem">🌙</span>'}</div><h2>${pet ? esc(pet.name) + ': ' : ''}Оройтлоо…</h2><p>${Pet.say('шөнө')}</p><p class="sm mut">Өнөөдөр ${E.today(p)} бодлого бодсон байна. Сайн унтсан хүүхдийн тархи маргааш илүү сайн ажилладаг.</p>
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
function ladder(box, p) {
  const draw = () => {
    const W = box.clientWidth, H = box.clientHeight; if (!W) return; const gr = p ? p.gr : 9, gs = MP.GRADES.filter(g => g <= gr);
    const L = 34, B = 34, Tp = 10, cw = (W - L) / 4, rh = (H - B - Tp) / gs.length; const narrow = W < 420;
    const cur = p && p.cur && MP.byId[p.cur]; let s = '';
    MP.DKEYS.forEach((k, ci) => {
      const x0 = L + ci * cw + cw * 0.14, x1 = L + (ci + 1) * cw - cw * 0.14;
      s += `<line class="rail" x1="${x0}" y1="${Tp}" x2="${x0}" y2="${H - B}"/><line class="rail" x1="${x1}" y1="${Tp}" x2="${x1}" y2="${H - B}"/>`;
      gs.forEach((g, ri) => {
        const y = H - B - (ri + 0.5) * rh, hh = Math.min(14, rh * 0.5); const sks = MP.skills.filter(q => q.gr === g && MP.dOf(q.s) === k && !q.el);
        let f = 0; if (p) f = sks.length ? sks.filter(q => E.okSt((p.sk[q.id] || {}).st)).length / sks.length : 0; else f = g <= 5 ? 1 : g === 6 ? (ci % 2 ? .6 : .35) : 0;
        s += `<rect class="rung" x="${x0}" y="${y - hh / 2}" width="${x1 - x0}" height="${hh}" rx="4"/>`;
        if (f > 0) s += `<rect class="${f >= 1 ? 'full' : 'fill'}" x="${x0}" y="${y - hh / 2}" width="${(x1 - x0) * f}" height="${hh}" rx="4"/>`;
        if (cur && cur.gr === g && MP.dOf(cur.s) === k) s += `<rect class="cur" x="${x0 - 5}" y="${y - hh / 2 - 5}" width="${x1 - x0 + 10}" height="${hh + 10}" rx="7"/>`;
        if (ci === 0) s += `<text x="${L - 8}" y="${y + 4}" text-anchor="end">${g}</text>`;
      });
      s += `<text class="sn" x="${(x0 + x1) / 2}" y="${H - 12}" text-anchor="middle">${narrow ? SHORT[k].slice(0, 4) + (SHORT[k].length > 4 ? '.' : '') : SHORT[k]}</text>`;
    });
    box.innerHTML = `<svg class="lad" role="img" aria-label="Мэдлэгийн шат: салбар бүрийн ангиар бөглөгдсөн хэмжээ" viewBox="0 0 ${W} ${H}">${s}</svg>`;
  };
  const ro = new ResizeObserver(draw); ro.observe(box); (mem.ros = mem.ros || []).push(ro); draw();
}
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
const petMini = p => p && p.pet && young(p) ? Pet.svg(p.pet.kind, { stage: Pet.stage(p.pet.xp), wear: p.pet.wear }) : `<span class="av big">${esc(p ? p.name[0] : '?')}</span>`;

/* ================= НҮҮР (зочин) ================= */
V.home = function () {
  freeRO(); if (role() === 'student') return studentHome();
  app.innerHTML = `<section class="hero band"><div class="hero-t">
    <h1>Математикийн шатаа өөрийн хурдаар өгс</h1>
    <p class="lead">Mathlab эхлээд богино оношилгоогоор хүүхэд бүр салбар бүрт яг хаана байгааг олно. Тэндээс эхэлж, алдаа гарвал суурь руу нь буцаж бэхжүүлээд дахин дээш ахина. 3–12-р анги, ${MP.skills.length} сэдэв, 125 мянга гаруй бодлого.</p>
    <div class="roles">${[['student', 'Сурагч', 'Дасгал, миний зам, амьтан эсвэл одон орон'], ['parent', 'Эцэг эх', 'Хүүхдийн явц, сарын аялал, гэрийн дасгал'], ['teacher', 'Багш', 'Хэнд туслах, жижиг бүлгийн хичээл'], ['admin', 'Админ', 'Бүртгэл, PIN, тохиргоо, өгөгдөл']].map(([k, t, d]) => `<a class="role" href="#in-${k}">${ico(k)}<b>${t}</b><span>${d}</span></a>`).join('')}</div></div>
    <div class="hero-p"><div class="ladder" id="lad"></div><div class="hero-pet">${Pet.svg('botgo', { stage: 3, wear: ['scarf'] })}</div></div></section>
  <section class="band"><h2>Хэрхэн ажилладаг вэ</h2><div class="steps4">${[['Оношилгоо', '4 салбарт 25–40 богино бодлого. Дүн тавихгүй, «Мэдэхгүй» гэж хэлж болно. Салбар бүрт баттай ангийг олно.'], ['Өөрийн зам', 'Хамгийн сул гишгүүрээс эхэлнэ. Сэдэв бүр Хялбар → Дунд → Хүнд гурван шаттай.'], ['3 алдаа = суурь руу', 'Нэг төрлийн бодлогод 3 удаа алдвал тухайн бүлгийн анхдагч руу буцаж, бэхжүүлээд дахин дээш ахина.'], ['Мартахгүй', 'Эзэмшсэн сэдвийг 1, 3, 7, 21 хоногийн дараа шинэ бодлогоор давтана.']].map(([t, d], i) => `<div class="st4"><span class="n">${i + 1}</span><h3>${t}</h3><p>${d}</p></div>`).join('')}</div></section>
  <section class="band two-col"><div><h2>Хүүхэд бүрт тохирсон урам</h2><p><b>3–6-р анги:</b> зөв бодсон бодлого бүр амьтандаа амттан болно. Ботго, унага, хурга, ирвэсний бамбарууш таны хичээлээр өсөж томорно. Хэзээ ч өлсөж үхэхгүй, гуниглахгүй: удаан ирэхгүй бол зүгээр унтаж хүлээнэ.</p>
    <p><b>7–12-р анги:</b> эзэмшсэн сэдэв бүр «мэдлэгийн одон орон»-д тод од болж асна. Сорилтын бодлого, сонирхолтой холбосон мэргэжлийн жишээ, өөрийн өсөлтийн тоо.</p>
    <p><b>Сарын аялал:</b> сард ${fmtN(st.set.month)} бодлого. Гэрээс Отгонтэнгэр хүртэл 8 буудал: буудал бүрт шинэ чимэг, цол нээгдэнэ.</p></div>
    <div class="pets">${Object.keys(Pet.KINDS).map((k, i) => `<figure>${Pet.svg(k, { stage: 2 + i % 3, wear: [['bell'], ['hat'], ['scarf'], ['flower']][i] })}<figcaption>${Pet.KINDS[k].n}</figcaption></figure>`).join('')}</div></section>
  <section class="band two-col"><div><h2>Баруун доод буланд AI багш</h2><p>Хүүхэд гацвал «Хаанаас эхлэх вэ?», «Дараагийн алхам», «Яагаад?» гэж асууна. Багш хариуг шууд хэлэхгүй: асуулт тавьж, нэг алхмаар хөтөлнө. Бодолт бүр <b>Ойлгох → Төлөвлөх → Бодох → Шалгах</b> 4 үе шаттай, алхам алхмаар нээгдэнэ.</p></div>
    <div class="mock"><div class="tu-m me"><div class="tx">2/3 + 1/4 хэд вэ? Хаанаас эхлэх вэ?</div></div><div class="tu-m ai"><div class="tx">Сайн асуулт! Хоёр бутархайн хуваарь өөр байна. Хэдэд хоёулаа хуваагдах вэ? 3 ба 4-ийн хамгийн бага ерөнхий хуваагдагчийг олоод үз.</div></div></div></section>
  <section class="band"><h2>Олон улсын шилдэг арга барил, монгол хүүхдэд</h2><div class="methods">${[['Бодит зүйл → зураг → тэмдэг', 'Сингапурын математикийн CPA дараалал: шинэ ойлголтыг эхлээд бодит зүйл, зургаар, дараа нь тоогоор.'], ['Пойяагийн 4 алхам', 'Ойлгох, төлөвлөх, бодох, шалгах: бодолт бүр энэ бүтэцтэй.'], ['Ажилласан жишээ', 'Гацсан үед ижил төрлийн бүтэн бодолттой жишээ, дараа нь өөрөө.'], ['Зайтай давтлага, холих', 'Эзэмшсэн сэдэв тодорхой хугацааны дараа, бусад сэдэвтэй холилдож гарна.'], ['Өсөлтийн сэтгэлгээ', 'Чадвар биш хичээл зүтгэл, стратегийг магтана. Алдаа бол сурч буйн тэмдэг.'], ['Өөрийгөө өөртэйгөө', 'Ангийн жагсаалт, харьцуулалт байхгүй. Өчигдрөөс юугаараа ахисан нь чухал.']].map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join('')}</div><p><a href="arga-zui.html">Арга зүйг дэлгэрэнгүй унших</a></p></section>
  <footer class="foot"><b>Mathlab</b><span>3–12-р анги · Монгол улсын ЕБС-ийн математикийн хөтөлбөр, Cambridge-тэй ойролцоо харгалзаатай</span><span>Өгөгдөл зөвхөн энэ төхөөрөмж дээр хадгалагдана.</span><a href="arga-zui.html">Арга зүй</a><a href="privacy.html">Нууцлал</a></footer><p class="sm mut" style="max-width:760px;margin:12px auto">${PRIV}</p>`;
  ladder($('#lad'), null);
};

/* ================= НЭВТРЭХ ================= */
const back = '<p><a href="#home">← Нүүр хуудас</a></p>';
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
function monthRing(m) { const R = 52, C = 2 * Math.PI * R; return `<svg class="ring" viewBox="0 0 130 130" role="img" aria-label="Энэ сар ${m.n} / ${m.T}"><circle cx="65" cy="65" r="${R}" class="rg-b"/><circle cx="65" cy="65" r="${R}" class="rg-f" stroke-dasharray="${C * m.pct} ${C}" transform="rotate(-90 65 65)"/><text x="65" y="62" text-anchor="middle" class="rg-n">${fmtN(m.n)}</text><text x="65" y="82" text-anchor="middle" class="rg-t">/ ${fmtN(m.T)}</text></svg>`; }
function paceTxt(m) { if (m.n >= m.T) return `Энэ сарын ${fmtN(m.T)} бодлогын аяллаа дуусгалаа! Цааш нь хүссэнээрээ бодож болно.`; const d = m.n - m.plan; return `${d >= 0 ? `Төлөвлөгөөнөөс <b>${fmtN(d)}</b> бодлогоор түрүүлж байна.` : `Өдөрт <b>${m.pace}</b> бодлого бодвол сар дуустал гүйцэнэ.`} Сар дуусахад ${m.left} хоног.`; }
function studentHome() {
  const p = pr(), r = p.diags[p.diags.length - 1], steps = r ? E.nextSteps(p, 3) : [], due = E.due(p), sig = E.signals(p), m = E.month(p, st.set.month);
  const why = k => { const i = p.interests.find(x => INT[x]); return i ? `<p class="sm">Энэ хаана хэрэгтэй вэ: ${INT[i][1][MP.dOf(k.s)]} (${INT[i][0].toLowerCase()}).</p>` : ''; };
  const first = steps[0];
  const main = p.dg ? `<div class="card hi"><h2>Оношилгоо дуусаагүй байна</h2><p>Зогссон газраасаа үргэлжлүүлнэ.</p><button class="btn" data-a="go" data-h="diag">Үргэлжлүүлэх</button></div>`
    : !r ? `<div class="card hi"><h2>Эхлээд богино оношилгоо</h2><p>${num(p.gr)}-р ангийн хөтөлбөрөөр 9-р сараас өнөөдрийг хүртэл үзсэн сэдэв бүрээс 1–2 бодлого. Энэ бол шалгалт биш: хариу зөв, буруу эсэхийг харуулахгүй, «Мэдэхгүй» гэж хэлж болно.</p><button class="btn" data-a="go" data-h="diag">Оношилгоо эхлэх</button></div>`
    : first ? `<div class="card hi next"><p class="sm mut">Дараагийн жижиг алхам · ${first.gr}-р анги · ${SN[MP.dOf(first.s)]}</p><h2>${first.t}</h2>${p.stack.length ? `<p class="crumb">Суурийг бэхжүүлж байна. Дараа нь «${T(p.stack[p.stack.length - 1])}» руу буцна.</p>` : ''}${why(first)}
      <div class="row"><button class="btn cta big-b" data-a="learn" data-id="${first.id}">Эхлэх</button>${due.length ? `<button class="btn o" data-a="go" data-h="review">Давтлага (${due.length})</button>` : ''}<button class="btn lt" data-a="go" data-h="challenge">Сорилт</button></div>
      ${steps.length > 1 ? `<p class="sm" style="margin:16px 0 6px">Эсвэл өөрөө сонго:</p><div class="row">${steps.slice(1).map(k => `<button class="chip" data-a="learn" data-id="${k.id}">${SHORT[MP.dOf(k.s)]}: ${k.t}</button>`).join('')}</div>` : ''}</div>`
    : `<div class="card g"><h2>Ангийнхаа бүх сэдвийг эзэмшлээ!</h2><p>Давтлага, сорилтын бодлого хийх эсвэл дараагийн ангийн сэдвийг «Хөтөлбөр»-аас сонгоорой.</p><div class="row"><button class="btn" data-a="go" data-h="challenge">Сорилт</button>${due.length ? `<button class="btn o" data-a="go" data-h="review">Давтлага (${due.length})</button>` : ''}</div></div>`;
  const Yp = MP.Year.plan(p.gr), mc = mCount(p, Yp);
  const yc = `<a class="card yr-c" href="#path"><p class="sm mut" style="margin:0">${num(p.gr)}-р ангийн хөтөлбөр · ${Yp.cur >= 0 ? 'ангид одоо: <b>' + Yp.L[Yp.cur].t + '</b>' : 'хичээлийн жил эхлээгүй'}</p>${yearLine(p, Yp)}${mc.html}</a>`;
  const buddy = (p.pet ? (Pet.fix(p.pet), `<a class="card buddy" href="#buddy"><div class="scene">${Pet.scene(p.pet.bg)}<div class="pet-wrap">${Pet.svg(p.pet, { mood: Pet.mood(p.pet, p.last) })}</div></div><div class="row sp"><b>${esc(p.pet.name)}</b><span class="tag l">${Pet.stageName(p.pet)}</span>${PT(p.pts)}<span class="sm">${num(p.pet.food) ? `<b>${num(p.pet.food)}</b> ${/* sink-ok: pet kind table */ Pet.KINDS[p.pet.kind].food} хүлээж байна` : 'Бодлого бодоод амттан цуглуул'}</span></div></a>`)
      : `<a class="card buddy adopt" href="#buddy"><div class="pets sm4">${['robot', 'hiimori', 'botgo', 'irves'].map(k => Pet.svg(k, { stage: 2 })).join('')}</div><h3>Өөрийн тамагочиг сонго!</h3><p class="sm">Робот, хийморийн хүлэг, ботго, унага, хурга, ирвэс. Зөв бодсон бодлого бүр түүнийг өсгөнө.</p></a>`)
    + (!young(p) ? `<a class="card buddy sky" href="#stars"><div class="fig stars-box" id="sbox"></div><div class="row sp"><b>${Stars.title(Object.values(p.sk).filter(s => s.st === 'mast').length)}</b><span class="sm">${Object.values(p.sk).filter(s => s.st === 'mast').length} од асчээ</span></div></a>` : '');
  if (r && !p.dg && E.mixSettle(p)) save(); // a run left open on an earlier day is judged first (see E.mixSettle)
  const mx = r && !p.dg ? E.challengeAvail(p) : null;
  const mixC = mx && mx.ok ? `<div class="card mix-c"><h3>Холимог давтлага</h3><p>${num(mx.size / 2)} сэдвээс тус бүр 2 бодлого, холилдож гарна. Цаг хэмжихгүй, зөвлөгөөгүй, эхний хариу тооцогдоно. Бүгдийг зөв бодсон сэдэв Эзэмшсэн болно.</p><button class="btn o" data-a="go" data-h="mix">${esc(mx.resume ? 'Үргэлжлүүлэх' : 'Эхлэх')}</button></div>` : '';
  app.innerHTML = `<div class="dash"><div class="dash-l"><h1>Сайн уу, ${esc(p.name)}!</h1>
    ${sig.includes('away') ? '<p class="card y">Буцаад ирсэнд баяртай байна! Эхлээд богино давтлагаар сэргээе.</p>' : ''}${main}${mixC}
    <a class="card month-c" href="#month">${monthRing(m)}<div><h3>Сарын аялал</h3><p>${paceTxt(m)}</p><p class="sm mut">Дараагийн буудал: ${STOPS[Math.min(8, Math.floor(m.n / stepOf()) + 1)]} (${fmtN(Math.min(m.T, (Math.floor(m.n / stepOf()) + 1) * stepOf()))})</p></div></a></div>
    <div class="dash-r">${yc}${buddy}${r ? '<p class="sm"><a href="#result">Оношилгооны дүгнэлт</a> · <a href="#path">Хөтөлбөр</a></p>' : ''}</div></div>`;
  act.go = b => go(b.dataset.h);
  act.learn = b => { E.start(p, b.dataset.id); save(); mem.it = null; go('learn'); };
  const sb = $('#sbox'); if (sb) { const draw = () => { sb.innerHTML = Stars.svg(p, sb.clientWidth || 300, sb.clientHeight || 220); }; const ro = new ResizeObserver(draw); ro.observe(sb); (mem.ros = mem.ros || []).push(ro); }
}

/* ---------- бодлого зурах, хариу унших, алхамтай бодолт ---------- */
/* Accessible name of a problem figure; the stub DOM of the tests has no <template>, so fall back to a plain label. */
const figLabel = fig => { try { return (Tu.figText(fig) || 'Бодлогын зураг').replace(/\s*\n+\s*/g, '. '); } catch (e) { return 'Бодлогын зураг'; } };
/* On-screen answer keypad for touch screens (decisions.md C): digits, «−», «,», «/», space, ⌫. The native field stays, so a
   physical keyboard still types into it; inputmode="none" keeps the phone's own keyboard closed while the pad is shown. */
const KP = [['1'], ['2'], ['3'], ['⌫', 'bs', 'Арилгах'], ['4'], ['5'], ['6'], ['/', '/', 'Бутархайн зураас'], ['7'], ['8'], ['9'], [',', ',', 'Аравтын таслал'], ['−', '−', 'Хасах тэмдэг'], ['0'], ['Зай', ' ', 'Зай авах']];
const KP_H = '<div class="kp" role="group" aria-label="Хариу бичих товчлуур">' + KP.map(([g, k, l]) => '<button type="button" class="kp-k' + (k === ' ' ? ' kp-sp' : k === 'bs' ? ' kp-bs' : '') + '" data-kp="' + (k || g) + '" aria-label="' + (l || g) + '">' + g + '</button>').join('') + '</div>';
const padOn = () => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } };
let kpIn = null; // the answer field the pad writes into: the last one that had focus
app.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('input.in')) kpIn = e.target; });
app.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.kp')) e.preventDefault(); }); // keep focus and caret in the field
app.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-kp]'); if (!b) return; e.preventDefault();
  const ins = [...app.querySelectorAll('input.in')], f = ins.includes(kpIn) ? kpIn : ins[0]; if (!f || f.disabled) return;
  const v = f.value, a = f.selectionStart == null ? v.length : f.selectionStart, z = f.selectionEnd == null ? a : f.selectionEnd, k = b.dataset.kp;
  const [nv, c] = k === 'bs' ? (a !== z ? [v.slice(0, a) + v.slice(z), a] : [v.slice(0, Math.max(0, a - 1)) + v.slice(a), Math.max(0, a - 1)]) : [v.slice(0, a) + k + v.slice(z), a + k.length];
  f.value = nv.slice(0, 40); f.focus({ preventScroll: true }); try { f.setSelectionRange(c, c); } catch (er) { /* not every input type keeps a caret */ }
  f.dispatchEvent(new Event('input', { bubbles: true })); });
function itemHTML(p, o) {
  o = o || {}; let a = ''; const pad = !o.noAns && p.type !== 'mc' && padOn();
  if (p.type === 'mc') a = `<div class="opts" role="group" aria-label="Хариултын сонголт">${p.opts.map((x, i) => `<button class="opt" data-a="sel" data-i="${i}" aria-pressed="false"><span class="ol">${'АБВГД'[i]}</span><span>${x.h}</span></button>`).join('')}</div>`;
  else if (p.type === 'fields') a = `<div class="ans">${p.fs.map((f, i) => `<label class="fl"><span>${f.l || ''} =</span><input class="in" data-i="${i}" inputmode="${pad ? 'none' : 'decimal'}" autocomplete="off" aria-label="${MP.strip(f.l || 'хариу')}"></label>`).join('')}${p.unit ? `<span class="u">${/* sink-ok: generated problem markup */ p.unit}</span>` : ''}</div>`;
  else a = `<div class="ans"><input class="in" inputmode="${pad ? 'none' : p.type === 'frac' ? 'text' : 'decimal'}" autocomplete="off" aria-label="Хариу" placeholder="${p.type === 'frac' ? '3/4 эсвэл 1 1/2' : 'Хариу'}">${p.unit ? `<span class="u">${/* sink-ok: generated problem markup */ p.unit}</span>` : ''}</div>${p.type === 'frac' ? '<p class="sm mut hint-in">Бутархайг 3/4, холимог бутархайг 1 1/2 гэж бичнэ.</p>' : ''}`;
  if (pad) a += KP_H;
  return `<div class="q">${/* sink-ok: generated problem markup */ p.q}</div>${p.fig ? `<div class="fig" role="img" aria-label="${esc(figLabel(p.fig))}">${/* sink-ok: generated problem markup */ p.fig}</div>` : ''}${o.noAns ? '' : a}`;
}
function readIn(p) { if (p.type === 'mc') return mem.sel; const ins = [...app.querySelectorAll('input.in')]; return p.type === 'fields' ? ins.map(x => x.value) : (ins[0] ? ins[0].value : ''); }
let svN = 0;
function sv(p, sk, all) {
  const sol = p.sol || [], id = 'sv' + (++svN), n0 = all ? sol.length : Math.min(1, sol.length);
  return `<div class="sv" id="${id}" data-n="${n0}">
    <div class="ph"><span class="pn">1</span><div><b>Ойлгох</b><p>${p.fig ? 'Зураг дээрх тоо, тэмдгийг ажигла. ' : ''}Юу өгөгдсөн, юуг олох вэ? Бодлогыг өөрийнхөөрөө хэлээд үз.</p></div></div>
    <div class="ph"><span class="pn">2</span><div><b>Төлөвлөх</b><p>${sk.tip}</p></div></div>
    <div class="ph"><span class="pn">3</span><div><b>Бодох</b><ol class="steps">${sol.map((s, i) => `<li${i >= n0 ? ' hidden' : ''}>${s}</li>`).join('')}</ol>${n0 < sol.length ? `<div class="row sv-b"><button class="btn o sm" data-a="svn" data-s="${id}">Дараагийн алхам</button><button class="btn lt sm" data-a="sva" data-s="${id}">Бүгдийг харах</button></div>` : ''}</div></div>
    <div class="ph last"${n0 < sol.length ? ' hidden' : ''}><span class="pn">4</span><div><b>Шалгах</b><p>${CHECK[p.type] || CHECK.num}</p><p class="ans-line"><b>Хариу:</b> ${MP.ansText(p)}</p></div></div></div>`;
}
function bindSv() {
  const show = (b, all) => { const d = document.getElementById(b.dataset.s); if (!d) return; const L = [...d.querySelectorAll('.steps li')]; let n = +d.dataset.n; n = all ? L.length : n + 1; d.dataset.n = n; L.forEach((li, i) => { if (i < n) li.hidden = false; }); if (n >= L.length) { d.querySelector('.ph.last').hidden = false; const bb = d.querySelector('.sv-b'); bb && bb.remove(); } };
  act.svn = b => show(b, false); act.sva = b => show(b, true);
}
function selAct() { act.sel = b => { mem.sel = +b.dataset.i; app.querySelectorAll('.opt').forEach(x => x.setAttribute('aria-pressed', x === b)); }; }

/* ================= ОНОШИЛГОО ================= */
V.diag = function () {
  freeRO(); const p = pr(); if (p.dg && !p.dg.q) p.dg = null; // хуучин хэлбэрийн дуусаагүй оношилгоо
  if (!p.dg) {
    const Yp = MP.Year.plan(p.gr), L = Yp.L, n = Yp.cur + 1;
    app.innerHTML = `<div class="dash"><div class="dash-l"><h1>${num(p.gr)}-р ангийн оношилгоо</h1><p class="lead">Энэ бол дүн тавих шалгалт биш. ${n >= 6 ? `9-р сараас өнөөдрийг хүртэл ангидаа үзсэн <b>${n}</b> сэдэв бүрээс 1–2 бодлого гарна.` : n > 0 ? `Ангидаа үзсэн ${n} сэдэв ба ${p.gr > 3 ? (p.gr - 1) + '-р ангийн бүх сэдвээс' : 'эхний сэдвүүдээс'} шалгана.` : `Хичээлийн жил эхлээгүй тул ${p.gr > 3 ? (p.gr - 1) + '-р ангийн' : 'эхний'} сэдвүүдээс шалгана.`} Аль нэгэнд бэрхшээвэл түүний суурь сэдвийг (доод анги) бас шалгаж, хаанаас нөхөхийг олно.</p>
    <div class="card">${yearLine(null, Yp)}</div>
    <ul class="nice"><li>Сэдэв бүрт: эхлээд <b>Дунд</b> түвшний бодлого. Зөв бол баттай. Буруу бол <b>Хялбар</b> бодлого. Тэр нь ч буруу бол суурь сэдвийг шалгана.</li><li>Хариу зөв, буруу эсэхийг энд харуулахгүй. Тайван бод.</li><li>Мэдэхгүй бол «Мэдэхгүй» дар. Энэ нь яг хэрэгтэй мэдээлэл.</li><li>Хүссэн үедээ зогсоож, дараа нь үргэлжлүүлж болно.</li></ul>
    <label class="chk"><input type="checkbox" id="dall"> Бүтэн жилийн бүх ${L.length} сэдвээр шалгах (урагшаа сурсан бол)</label>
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
  const lab = Tt.why === 'pre' ? `Суурь шалгалт · ${sk.gr}-р анги` : `Сэдэв ${main.indexOf(Tt) + 1}/${main.length}${Tt.why === 'prev' ? ' · ' + sk.gr + '-р анги' : ''}`;
  app.innerHTML = `<div class="prac"><div class="row sp"><span class="tag">${lab}</span><span class="sm mut">${d.items + 1}-р бодлого</span></div><p class="sm" style="margin:8px 0 0"><b>${sk.t}</b>${Tt.n ? ' · <span class="mut">Хялбар бодлого</span>' : ''}</p>
  <div class="prog" style="margin:12px 0 20px"><i style="width:${Math.round(E.diagProgress(p) * 100)}%"></i></div>
  <div class="card qcard">${Tu.canSpeak() ? `<button class="btn lt sm say" data-a="say">${ico('speak')} Уншиж өгөх</button>` : ''}${itemHTML(it)}<div class="row act-row"><button class="btn" data-a="submit">Хариулах</button><button class="btn o" data-a="idk">Мэдэхгүй</button></div><div id="fb"></div></div>
  <p class="sm" style="margin-top:14px"><a href="#home">Түр зогсоох</a>: дараа нь үргэлжлүүлнэ.</p></div>`;
  selAct(); const f = app.querySelector('input.in'); f && f.focus({ preventScroll: true });
  act.say = () => Tu.speak(Tu.plain(it.q));
  const next = res => { E.diagAnswer(p, it, res, Date.now() - t0); save(); mem.dItem = null; MP.Snd.pop(); V.diag(); };
  act.submit = () => { const res = MP.check(it, readIn(it)); if (res.bad) { if (res.fmt && E.fmtNote(p, it)) save(); $('#fb').innerHTML = `<p class="fb">${res.msg}</p>`; return; } next(res); };
  act.idk = () => next({ ok: false, idk: true });
};

/* ================= ДҮГНЭЛТ ================= */
V.result = function () {
  freeRO(); const p = pr(); if (!p) return go(HOMEOF[role()]); const r = p.diags[p.diags.length - 1]; if (!r) return role() === 'student' ? go('diag') : go(HOMEOF[role()]);
  if (!r.map) return resultOld(p, r);
  const Yp = MP.Year.plan(p.gr), c = { ok: 0, weak: 0, gap: 0 }; Object.values(r.map).forEach(v => { c[v]++; }); const ks = Object.entries(r.k).sort((a, b) => b[1] - a[1]);
  const LB = { ok: ['m', 'Баттай'], weak: ['l', 'Бэхжүүлэх'], gap: ['gap', 'Нөхөх'] };
  const row = x => { const k = MP.byId[x.id]; if (!k) return ''; const lb = LB[x.res] || ['', '—']; return `<div class="sk${x.why === 'pre' ? ' pre' : ''}"><span class="c">${k.c}</span><span>${x.why === 'pre' ? '↳ Суурь: ' : ''}${k.t} <span class="sm mut">· ${k.gr}-р анги${r.ms && r.ms[x.id] ? ' · ' + secs(r.ms[x.id]) : ''}</span></span><span class="tag ${lb[0]}">${lb[1]}</span></div>`; };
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
  freeRO(); const p = pr(); if (p.pet) Pet.fix(p.pet);
  if (mode === 'learn' && mem.lesson && (!mem.it || mem.it.done)) return lessonView(mode);
  if (mode === 'learn' && !p.diags.length && !p.cur) return go('diag');
  if (mode === 'learn' && !p.cur) { const ns = E.nextSteps(p, 1)[0]; if (!ns) { app.innerHTML = `<div class="card g prac"><h2>Ангийнхаа замыг дуусгасан байна!</h2><p>Сорилтын бодлого эсвэл давтлага хийж болно.</p><div class="row"><a class="btn" href="#challenge">Сорилт</a><a class="btn o" href="#review">Давтлага</a></div></div>`; return; } E.start(p, ns.id); save(); }
  if (!mem.it || mem.it.done || mem.it.mode !== mode) {
    let item = null, settled = null;
    if (mode === 'review') item = (mem.sess.rev || 0) >= 10 ? null : E.item(p, 'review');
    else if (mode === 'challenge') item = E.item(p, 'challenge');
    else if (mode === 'mix') { settled = E.mixSettle(p); // the day rolled over mid-run: show that run's results first
      const its = !settled && E.challengeAvail(p).ok ? E.challengeItems(p) : null; save(); item = its && p.mix && its[p.mix.r.length] || null; }
    else { if (mem.sess.n % 4 === 3 && E.due(p).length) item = E.item(p, 'review'); if (!item) item = E.item(p); }
    if (!item) { app.innerHTML = mode === 'mix' ? mixEnd(p, settled) : `<div class="card g prac"><h2>${mode === 'review' ? 'Өнөөдрийн давтлага дууслаа' : 'Сэдэв алга'}</h2><p>${mode === 'review' ? 'Давтлага мартахаас сэргийлнэ. Дараагийн давтлагын хугацаа болоход энд гарна.' : ''}</p><a class="btn" href="#home">Нүүр рүү</a></div>`; mem.sess.rev = 0; return; }
    mem.it = { p: item, tries: 0, help: 0, t0: Date.now(), done: false, mode, last: '' }; mem.sel = null;
  }
  const it = mem.it, q = it.p, sk = MP.byId[q.id], s = E.S(p, q.id), m = E.month(p, st.set.month);
  const crumb = q.mode === 'review' && mode !== 'review' ? '<p class="crumb">Давтлага: өмнө эзэмшсэн сэдэв. Мартаагүй эсэхийг шалгана.</p>' : p.stack.length && q.mode === 'learn' ? `<p class="crumb">Суурийг бэхжүүлж байна. Эзэмшмэгц «${T(p.stack[p.stack.length - 1])}» руу буцна.</p>` : '';
  // Counter from E.need (the engine's own level-up rule). The BKT % is for parents and teachers only.
  const needH = () => { const nd = E.need(p, q.id); if (!nd.next || !nd.need) return ''; const to = nd.next === 'ok' ? 'Чадварлаг' : MP.LV[nd.next] + ' шат', dots = [0, 1, 2].map(i => (i < 3 - nd.need ? '●' : '○')).join('');
    return `<span class="need" role="status">${young(p) ? `<span aria-hidden="true">${esc(dots)}</span> Дахиад ${num(nd.need)} бодлогыг өөрөө зөв бод → ${esc(to)}` : `${esc(to)} хүртэл: ${num(nd.need)} зөв <span aria-hidden="true">${esc(dots)}</span>`}</span>`; };
  const needP = () => { const h = needH(); return h ? `<p class="lv-rule" id="lvr">${h}</p>` : ''; };
  const lvH = () => q.mode === 'learn' ? `<ol class="lv-step" aria-label="${esc('Түвшин: ' + MP.LV[s.lv] + ', 3-аас ' + num(s.lv))}">${[1, 2, 3].map(i => i < s.lv ? `<li class="done"><span aria-hidden="true">✓</span><span class="vh">${MP.LV[i]}, давсан</span></li>` : i === s.lv ? `<li class="on" aria-current="step">${MP.LV[i]}</li>` : `<li><span class="vh">${MP.LV[i]}</span></li>`).join('')}</ol>${needP()}`
    : q.mode === 'challenge' ? '<span class="tag l">Сорилт · Хүнд</span>' : q.mode === 'mix' ? `<span class="tag l">Холимог давтлага · ${num(q.mi + 1)}/${num(p.mix ? p.mix.q.length : 0)}</span>` : q.mode === 'boost' ? '<span class="tag m">Нөхөх дасгал</span>' : '<span class="tag m">Давтлага</span>';
  const noHelp = q.mode === 'mix'; // mixed review: no hints, no tutor, first attempt only
  // Grades 3-6: after two missed items in a row the worked example opens by itself (free, not counted as help).
  const auto = q.mode === 'learn' && !it.tries && !it.help && E.autoEx(p, q.id) ? E.example(p, q.id, q.lv, q.ix) : null;
  const autoH = auto ? `<b>Төстэй жишээг хамт харъя.</b><div class="ex-box">${itemHTML(auto, { noAns: true })}${sv(auto, sk, false)}</div><p>Дараа нь өөрийнхөө бодлогыг бод.</p>` : '';
  app.innerHTML = `<div class="prac"><div class="prac-top"><h1 class="h2" title="${esc(sk.t)}">${sk.t}</h1><span class="lvrow">${lvH()}</span><button class="mini-pet" data-a="pet" aria-label="Тамагочи руугаа орох (бодлого хадгалагдана)">${p.pet ? Pet.svg(p.pet) : `<span class="mp-i">${ico('buddy')}</span>`}<span class="sm">${p.pet ? esc(p.pet.name) : 'Тамагочи'}</span></button></div>
  ${crumb}
  <div class="card qcard"><div class="row q-tools"><button class="btn lt sm" data-a="exv">Жишээ үзэх</button>${Tu.canSpeak() ? `<button class="btn lt sm say" data-a="say">${ico('speak')} Уншиж өгөх</button>` : ''}</div>${itemHTML(q)}${fadeBox(q)}<div class="row idk-row"><button class="lnk idk" data-a="idk">Мэдэхгүй байна</button></div><p class="sm mut" id="hw" hidden>Зөвлөгөө авбал энэ бодлого шат ахихад тооцогдохгүй.</p><div id="fb" aria-live="polite"></div></div>
  <p class="sm" style="margin-top:14px"><a href="#path" class="nomix">Өөр сэдэв сонгох</a> · <a href="#home">Завсарлах</a> · <button class="lnk nomix" data-a="ai">AI багшаас асуух</button></p>
  <div class="act-row act-bar" id="btns"><button class="btn o" data-a="hint">Зөвлөгөө</button><button class="btn cta" data-a="submit">Шалгах</button></div></div>`;
  selAct(); bindSv(); const f = app.querySelector('input.in'); f && f.focus({ preventScroll: true });
  if (noHelp) app.querySelectorAll('[data-a="hint"], [data-a="exv"], .nomix').forEach(x => x.remove());
  const hw = app.querySelector('#hw'); if (hw) hw.hidden = !(q.mode === 'learn' && !it.help && !it.tries);
  act.say = () => Tu.speak(Tu.plain(q.q)); act.ai = () => { if (!noHelp) Tu.toggle(true); };
  act.pet = () => openPet();
  const fb = (cls, html) => { const f = $('#fb'); if (cls !== 'ex') { const hw = app.querySelector('#hw'); if (hw) hw.hidden = true; } f.innerHTML = `<div class="fb ${cls} pop">${html}</div>`; // scroll-padding keeps it above the action bar
    if (f.scrollIntoView) f.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  if (autoH) fb('ex', autoH);
  const finish = (html, failed, label) => { it.done = true; mem.sess.n++; if (mode === 'review') mem.sess.rev = (mem.sess.rev || 0) + 1; $('#btns').innerHTML = `<button class="btn cta" data-a="next" id="nx">${label || 'Дараагийн бодлого'}</button>`; fb(html[0], html[1] + (failed ? signals() : '')); $('#nx').focus({ preventScroll: true }); app.querySelectorAll('input.in').forEach(x => x.disabled = true); app.querySelectorAll('.kp').forEach(x => x.remove()); Tu.changed(); };
  const signals = () => { if (mem.sess.n - (mem.sigAt || -9) < 5) return ''; const sg = E.signals(p); if (sg.length) mem.sigAt = mem.sess.n; let h = '';
    if (sg.includes('fast')) h += '<p class="fb no">Яарах хэрэггүй. Бодлогоо дахин уншаад, алхам алхмаар бодоорой.</p>';
    if (sg.includes('stuck')) h += '<p class="fb no">Хэд хэдэн бодлого хэцүү байлаа. Түр амрах уу, эсвэл өөр салбарын сэдэв сонгох уу? AI багш, багш, эцэг эхээсээ асуух нь ч зөв алхам. <a href="#path">Сэдэв сонгох</a></p>';
    if (sg.includes('idk')) h += '<p class="fb no">«Мэдэхгүй» гэж үнэнээр хэлсэн нь зөв. Хамгийн их тусалсан нь юу байсныг санаарай.</p>';
    return h; };
  const hop = n => { const mp = app.querySelector('.mini-pet'); if (!mp) return; mp.classList.remove('hop'); void mp.offsetWidth; mp.classList.add('hop'); const f2 = document.createElement('span'); f2.className = 'plus1'; f2.textContent = n ? `+${n}★` : '+1'; mp.append(f2); setTimeout(() => f2.remove(), 1100); const pc = app.querySelector('.pts b'); if (pc) pc.textContent = fmtN(p.pts || 0); };
  act.next = () => { mem.it = null; if (mem.lesson && mode === 'learn') { lessonView(mode); Tu.changed(); return; } practice(mode); Tu.changed(); };
  act.exv = () => { if (it.done || noHelp) return; const ex = E.openExample(p, it); if (!ex) return; const hw = app.querySelector('#hw'); if (hw && it.help) hw.remove(); fb('ex', `<b>Төстэй жишээг хамт харъя.</b><div class="ex-box">${itemHTML(ex, { noAns: true })}${sv(ex, sk, false)}</div><p><b>Дараа нь өөрийнхөө бодлогыг бод.</b></p>`); };
  act.hint = () => { if (it.done || noHelp) return; it.help++; const hw = app.querySelector('#hw'); if (hw) hw.remove(); const ex = it.help > 1; fb('no', `<b>Зөвлөгөө:</b> ${sk.tip}${ex && q.sol && q.sol[0] ? `<p><b>Эхний алхам:</b> ${q.sol[0]}</p>` : ''}<p class="sm">Илүү тусламж хэрэгтэй бол <button class="lnk" data-a="ai">AI багшаас асуу</button>.</p>`); };
  const handle = (a, before) => {
    save(); const lr = app.querySelector('.lvrow'); if (lr && a.act !== 'reset') lr.innerHTML = lvH(); const m2 = E.month(p, st.set.month), mb = app.querySelector('.mbar'); if (mb) { mb.querySelector('.mn').textContent = fmtN(m2.n); mb.querySelector('.prog i').style.width = m2.pct * 100 + '%'; }
    const note = a.note === 'fix' ? ' Алдаагаа өөрөө олж засав. Энэ бол сайн стратеги.' : a.note === 'help' ? (q.mode === 'learn' ? ' Зөвлөгөөтэй бодсон тул шат ахихад тооцогдсонгүй. Дараагийнхыг өөрөө бодоод үз.' : ' Зөвлөгөөг ашиглаж бодлоо. Тусламж хүсэх нь ухаалаг алхам.') : '';
    const FORGOT = '<p>Энэ сэдвээ бага зэрэг мартжээ. Маргааш дахин сэргээе.</p>', DOWN = 'Энэ шат одоохондоо хүнд байна. Нэг шат буцаж бэхжүүлээд дахин ахья.';
    const boostT = a.boostDone ? '<p>Нөхөх дасгал дууслаа. Маргааш давтлагаар дахин шалгана.</p>' : a.boost && a.review ? '<p>Дараагийн давтлагад энэ сэдвээр 3 бодлого бодож сэргээнэ.</p>' : '';
    if (q.type === 'mc' && ['ok', 'levelup', 'proficient', 'reveal', 'reset', 'down'].includes(a.act)) app.querySelectorAll('.opt').forEach((x, i) => { if (q.opts[i].ok) x.classList.add('ok'); x.disabled = true; });
    const SFX = a.solved ? { reset: 'ok', down: 'ok' } : { ok: 'ok', levelup: 'level', proficient: 'mast', hint: 'bad', example: 'bad', reset: 'hint', reveal: 'hint', down: 'hint' }; if (MP.Snd[SFX[a.act]]) MP.Snd[SFX[a.act]]();
    if (['ok', 'levelup', 'proficient'].includes(a.act) || ((a.act === 'down' || a.act === 'reset') && a.solved)) { hop(a.pts); setTimeout(() => milestone(p, before), 700); }
    if (a.act === 'ok') return finish(['ok', `<b>${OKS[Math.floor(Math.random() * OKS.length)]}</b>${note}${a.forgot ? FORGOT + boostT : a.review ? ` Дараагийн давтлага ${E.RULES.gaps[s.box]} хоногийн дараа.` : boostT}${a.challenge ? ' Сорилтын бодлогыг даван туллаа!' : ''}`]);
    if (a.act === 'levelup') return finish(['ok', `<b>Сайн байна! Одоо ${MP.LV[a.lv]} шат.</b>${note} Бодлого жаахан хүндрэнэ.`]);
    if (a.act === 'proficient') return finish(['ok', `<b>«${sk.t}» — Чадварлаг боллоо!</b>${note} Маргааш нэг шалгаад Эзэмшсэн болгоё.${a.back ? ` Одоо «${T(a.back)}» руугаа Хялбар шатнаас нь буцъя: суурь нь бэхжсэн.` : ''}`]);
    const mis = a.err && a.err.mis, kt = a.k && a.k !== 'unk' ? ` <span class="tag">${MP.K[a.k]}</span>` : '';
    const clear = () => { mem.sel = null; app.querySelectorAll('.opt').forEach(x => x.setAttribute('aria-pressed', false)); const g = app.querySelector('input.in'); g && g.select(); };
    if (a.act === 'hint') { fb('no', (it.idk ? '<b>Зүгээр ээ. Хамтдаа харъя.</b> ' + sk.tip : '<b>Энэ удаад таарсангүй.</b> ' + (mis || sk.tip) + kt) + (a.fast ? '<p>Яарах хэрэггүй. Бодлогоо дахин уншаарай.</p>' : '') + '<p>Дахин оролдоод үз.</p>'); clear(); return; }
    if (a.act === 'example') { fb('ex', `<b>Төстэй жишээг хамт харъя.</b>${mis ? `<p>${mis}</p>` : ''}<div class="ex-box">${itemHTML(a.ex, { noAns: true })}${sv(a.ex, sk, false)}</div><p><b>Дараа нь өөрийнхөө бодлогыг дахин бод.</b></p>`); clear(); return; }
    if (a.act === 'down') return finish([a.solved ? 'ok' : 'ex', `${a.solved ? '<b>Зөв!</b>' : `<b>Энэ бодлогын бодолтыг харъя.</b>${sv(q, sk, true)}`}<p><b>${DOWN}</b></p>`], !a.solved);
    if (a.act === 'reset') {
      if (a.lesson) mem.lesson = { id: a.lesson, k: a.k, from: q.id };
      const nxt = a.down ? `<p><b>Дараа нь:</b> суурь сэдэв «${T(a.down)}»-ийн богино онолын хичээл, дараа нь Хялбар шатнаас бэхжүүлнэ. Чадварлаг болмогц «${sk.t}» руу буцна.</p>` : `<p><b>Дараа нь:</b> «${sk.t}» сэдвийн богино онолын хичээл (гол санаа → алхамтай жишээ → хамтдаа бодох), дараа нь Хялбар шатнаас шинэ бодлогоор үргэлжилнэ.</p>`;
      return finish([a.solved ? 'ok' : 'ex', `${a.solved ? '<b>Зөв!</b>' : `<b>Энэ бодлогын бодолтыг харъя.</b>${sv(q, sk, true)}`}<p><b>Энэ шат одоохондоо хүнд байна. Суурийг нь хамт бэхжүүлье.</b></p>${nxt}${a.stuck ? '<p>Багш эсвэл AI багшаас асуух нь сайн санаа.</p>' : ''}<p class="sm mut">${SUPPORT[Math.floor(Math.random() * SUPPORT.length)]}</p>`], !a.solved, a.lesson ? 'Онолын хичээл үзэх' : 'Дараагийн бодлого');
    }
    if (a.act === 'reveal') { const extra = (a.forgot ? FORGOT : '') + boostT + (a.challenge ? '<p>Сорилт хүнд байх ёстой. Бодолтоос нь суралцаад дахин оролдоорой.</p>' : '');
      return finish(['ex', `<b>${esc(it.idk && !a.mix ? 'Зүгээр ээ. Хамтдаа харъя.' : 'Энэ бодлогын бодолтыг харъя.')}</b>${mis ? `<p>Анхаарах: ${mis}</p>` : ''}${sv(q, sk, true)}${extra}<p>Дараагийн бодлогод ашиглаарай.</p>`], !a.mix); }
  };
  act.submit = () => { if (it.done) return; const v = readIn(q); const res = MP.check(q, v); if (res.bad) { if (res.fmt && E.fmtNote(p, q)) save(); fb('', res.msg); return; } it.idk = false; it.last = Array.isArray(v) ? v.join(', ') : q.type === 'mc' && v != null ? MP.strip(q.opts[v].h) : String(v); const before = E.month(p, st.set.month).n; handle(E.answer(p, it, res), before); Tu.changed(); };
  act.idk = () => { if (it.done) return; it.idk = true; it.last = 'Мэдэхгүй'; const before = E.month(p, st.set.month).n; handle(E.answer(p, it, { ok: false, idk: true }), before); Tu.changed(); };
}
/* «Хагас бодсон» жишээ: онолын хичээлийн дараах эхний 2 бодлогод эхний алхмуудыг үзүүлнэ (faded worked examples) */
const fadeBox = q => q.fade && q.sol && q.sol.length > 1 ? `<div class="fade"><b>Хамтдаа эхэлье</b> <span class="sm mut">(онолын хичээлийн дараах дэмжлэг)</span><ol class="steps">${q.sol.slice(0, Math.min(q.fade, q.sol.length - 1)).map(x => `<li>${x}</li>`).join('')}</ol><p class="sm">Үлдсэнийг нь өөрөө бодоорой!</p></div>` : '';
/* ---------- ОНОЛЫН ХИЧЭЭЛ: 3 алдааны дараа (гол санаа → алхамтай жишээ → хамтдаа бодох → өөрөө) ----------
   Тайлбар нь хүүхдийн алдааны төрөл, зарцуулсан хугацаанаас (E.insight) хамаарч өөрчлөгдөнө. */
function lessonView(mode) {
  freeRO(); const p = pr(), L = mem.lesson; if (!L || !MP.byId[L.id]) { mem.lesson = null; return practice(mode); }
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
      <div class="card qcard pop">${body()}</div><p class="sm" style="margin-top:14px"><button class="lnk" data-a="lend">Хичээлийг алгасаад өөрөө бодох</button></p></div>`;
    selAct(); bindSv(); const f = app.querySelector('input.in'); f && f.focus({ preventScroll: true }); scrollTo(0, 0);
  };
  act.ls = b => { step = +b.dataset.n; draw(); }; act.lend = end; act.lsay = () => Tu.speak(Tu.plain(sk.tip));
  act.lai = () => Tu.ask(`«${Tu.plain(sk.t)}» сэдвийн гол санааг 3–4 богино өгүүлбэрээр, ${num(p.gr)}-р ангийн хүүхдэд ойлгомжтой энгийн жишээгээр тайлбарлаад өгөөч. ${k && MP.K[k] ? 'Миний гаргадаг алдаа: ' + MP.K[k] + '.' : ''}`);
  act.gmore = () => { shown = Math.min((ex2.sol || []).length, shown + 1); const keep = readIn(ex2); draw(); const i = app.querySelector('input.in'); if (i && typeof keep === 'string') i.value = keep; };
  act.gsub = () => { const res = MP.check(ex2, readIn(ex2)); const fbx = $('#fb'); if (res.bad) { fbx.innerHTML = `<p class="fb">${res.msg}</p>`; return; }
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
  const av = E.challengeAvail(p), TO = x => (x.part ? 'хэвээр (дуусаагүй)' : x.to === 'mast' && x.from !== 'mast' ? 'Эзэмшсэн боллоо' : x.ok === x.n ? 'Эзэмшсэн хэвээр' : x.ok ? 'хэвээр' : x.to === 'learn' ? 'Хүнд шатаар дахин бэхжүүлнэ' : 'Чадварлаг болж буурлаа');
  const body = res ? `<h2>${settled ? 'Өмнөх холимог давтлагын дүн' : 'Холимог давтлага дууслаа'}</h2><ul>${res.map(x => `<li>${T(x.id)}: <b>${num(x.ok)}/${num(x.n)}</b> · ${TO(x)}</li>`).join('')}</ul><p class="sm mut">${settled ? 'Хариулсан бодлогууд л тооцогдлоо. Өнөөдрийнхийг нүүр хуудаснаас эхлүүлж болно.' : 'Дараагийн холимог давтлага маргааш.'}</p>`
    : av.done ? '<h2>Өнөөдрийн холимог давтлага хийгдсэн</h2><p>Маргааш дахин нээгдэнэ.</p>'
    : `<h2>Холимог давтлага одоохондоо хаалттай</h2><p>Өчигдөр буюу түүнээс өмнө Чадварлаг болсон ${num(av.need)} сэдэв хэрэгтэй. Одоо: ${num(av.have)}.</p>`;
  return `<div class="card g prac">${body}<a class="btn" href="#home">Нүүр рүү</a></div>`;
}
/* сарын буудал бүрт баяр, шагнал, богино эргэцүүлэл */
function milestone(p, before) {
  const m = E.month(p, st.set.month), step = stepOf(), a = Math.floor(before / step), b = Math.floor(m.n / step); if (b <= a || b > 8) return;
  p.mile = (p.mile || 0) + 1; const stop = STOPS[Math.min(8, b)]; let gift = '';
  E.award(p, 100); gift = '<p><b>★ +100 бонус оноо!</b> Тамагочидоо бэлэг аваарай.</p>';
  if (p.pet) { Pet.fix(p.pet); const ac = Pet.ACC[Math.min(p.mile, Pet.ACC.length) - 1]; if (p.mile <= Pet.ACC.length && !p.pet.acc.includes(ac[0])) { p.pet.acc.push(ac[0]); p.pet.wear.push(ac[0]); gift += `<div class="gift">${Pet.svg(p.pet)}</div><p><b>${esc(p.pet.name)}</b> бэлэг авлаа: <b>${ac[1]}</b>.</p>`; } }
  if (!young(p)) { const th = Stars.THEMES[Math.min(p.mile, Stars.THEMES.length - 1)]; gift += `<p>Одон орны шинэ өнгө нээгдлээ: <b>${th[1]}</b>.</p>`; }
  if (m.n >= m.T) { p.badges = p.badges || []; const k = E.mKey(Date.now()); if (!p.badges.includes(k)) p.badges.push(k); gift += '<p><b>Сарын аваргын медаль</b> авлаа! Энэ сарын бүх замаа туулсан.</p>'; }
  save(); const Q = [['Өнөөдөр юу хамгийн их тусалсан бэ?', ['Зөвлөгөө', 'Жишээ', 'Өөрөө шалгасан', 'AI багш', 'Зураг']], ['Дараагийн буудал хүртэл юу хийх вэ?', ['Удаан уншина', 'Зураг зурна', 'Эрт тусламж хүснэ', 'Алдаагаа засна']]]; const ans = [];
  dialog(`<h2>«${stop}» буудалд хүрлээ!</h2><p>Энэ сард ${fmtN(m.n)} бодлого боджээ. Хичээл зүтгэл чинь харагдаж байна.</p>${gift}<p class="sm mut">Хоёр богино асуулт (заавал биш):</p>${Q.map((x, i) => `<p style="margin:10px 0 4px"><b>${x[0]}</b></p><div class="row">${x[1].map(o => `<button class="chip" aria-pressed="false" data-d="c" data-q="${i}" data-v="${o}">${o}</button>`).join('')}</div>`).join('')}
    <div class="row" style="margin-top:16px"><button class="btn" data-d="s">Үргэлжлүүлэх</button></div>`,
    { c: b2 => { ans[+b2.dataset.q] = b2.dataset.v; b2.parentNode.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b2)); return false; }, s: () => { if (ans.some(Boolean)) { p.refl.push({ t: Date.now(), a: ans.slice(), txt: '' }); save(); } } }, 'celebrate');
}

/* ================= МИНИЙ ХӨТӨЛБӨР (Khan Academy-ийн курсийн хуудас шиг) ================= */
V.path = function () {
  freeRO(); const p = pr(), Yp = MP.Year.plan(p.gr), L = Yp.L, el = MP.skills.filter(k => k.el && k.gr <= p.gr), nx = MP.skills.filter(k => !k.el && k.gr === p.gr + 1);
  const units = unitsOf(L), mc = mCount(p, Yp);
  const low = MP.skills.filter(k => k.gr < p.gr && !k.el && (['gap', 'learn'].includes((p.sk[k.id] || {}).st) || p.stack.includes(k.id))).sort((a, b) => a.gr - b.gr || MP.Year.ord(a.id) - MP.Year.ord(b.id));
  const btn = (k, lv) => `<button class="chip" data-a="learn" data-id="${k.id}">${lv >= 3 ? 'Давтах' : lv ? 'Үргэлжлүүлэх' : 'Эхлэх'}</button>`;
  const row = (k, i) => { const lv = E.mlevel(p, k.id); return `<div class="cr${i === Yp.cur ? ' now' : ''}${p.cur === k.id ? ' cur' : ''}">${mi(lv, k.t)}<span class="t">${k.t}<span class="sm mut"> · ${k.c}${i != null ? ' · ' + MP.Year.mon(Yp.when(i)) : ''}</span></span><span class="when">${i == null ? `<span class="tag gap">${k.gr}-р анги</span>` : (p.sk[k.id] || {}).st === 'gap' ? '<span class="tag gap">Нөхөх</span>' : i < Yp.cur ? '' : i === Yp.cur ? '<span class="tag now">Одоо</span>' : '<span class="tag">Удахгүй</span>'}</span><span class="pct sm mut">${esc(E.LVN[lv])}</span>${btn(k, lv)}</div>`; };
  app.innerHTML = `<div class="course"><aside class="units card"><div class="crs-h"><span class="gr-b">${num(p.gr)}</span><div><b>${num(p.gr)}-р анги</b><p class="sm mut" style="margin:0">${units.length} бүлэг · ${L.length} сэдэв</p></div></div>
    <nav>${low.length ? `<button data-a="unit" data-u="low" class="un gap">Нөхөх суурь <span class="sm">${low.length}</span></button>` : ''}${units.map((u, i) => { const ok = u.ks.filter(([k]) => E.mlevel(p, k.id) >= 3).length, cur = u.ks.some(([, j]) => j === Yp.cur); return `<button data-a="unit" data-u="${i}" class="un${cur ? ' now' : ''}"><span class="sm mut">БҮЛЭГ ${i + 1}${cur ? ' <span class="tag now">Одоо</span>' : ''}</span><span>${u.n}</span><span class="mini" role="img" aria-label="${num(ok)} / ${num(u.ks.length)} Чадварлаг+"><i style="width:${ok / u.ks.length * 100}%"></i></span></button>`; }).join('')}</nav></aside>
  <section class="crs"><h1>${num(p.gr)}-р анги · Математик</h1>${mc.html}<p class="lead">${Yp.cur >= 0 ? `Ангидаа одоо «<b>${L[Yp.cur].t}</b>»-ийг үзэж байна.` : 'Хичээлийн жил эхлээгүй байна.'} Аль сэдвээс эхлэхээ өөрөө сонгож болно.</p>
    <div class="card">${yearLine(p, Yp)}${mlegend()}<p class="sm mut">Чадварлаг+ = Чадварлаг эсвэл Эзэмшсэн.</p></div>
    ${low.length ? `<div class="card unit" id="u-low"><h2>Нөхөх суурь <span class="tag gap">доод анги</span></h2><p class="sm mut">Оношилгоо эсвэл дадлагаар илэрсэн сул суурь. Эдгээрийг эзэмшвэл ангийнхаа сэдвүүд илүү амар болно.</p>${low.map(k => row(k, null)).join('')}</div>` : ''}
    ${units.map((u, i) => `<div class="card unit" id="u-${i}"><p class="sm mut" style="margin:0">БҮЛЭГ ${i + 1} · ${u.ch}</p><h2>${u.n} <span class="sm mut">· ${num(u.ks.filter(([k]) => E.mlevel(p, k.id) >= 3).length)} / ${num(u.ks.length)} Чадварлаг+</span></h2>${u.ks.map(([k, j]) => row(k, j)).join('')}</div>`).join('')}
    ${nx.length && mc.ok >= L.length * .8 ? `<div class="card unit"><h2>${p.gr + 1}-р ангийн сэдэв <span class="tag el">урагшлах</span></h2>${nx.map(k => `<div class="cr">${mi(E.mlevel(p, k.id), k.t)}<span class="t">${k.t}</span><span></span><span></span>${btn(k, E.mlevel(p, k.id))}</div>`).join('')}</div>` : ''}
    ${el.length ? `<div class="card unit"><h2>Сонгон судлах сэдэв <span class="tag el">заавал биш</span></h2>${el.map(k => `<div class="cr">${mi(E.mlevel(p, k.id), k.t)}<span class="t">${k.t}</span><span></span><span></span>${btn(k, E.mlevel(p, k.id))}</div>`).join('')}</div>` : ''}</section></div>`;
  act.learn = b => { E.start(p, b.dataset.id); save(); mem.it = null; mem.lesson = null; go('learn'); };
  act.unit = b => { const t = document.getElementById('u-' + b.dataset.u); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
};
/* ================= ТАМАГОЧИ ================= */
const ICONS = { scarf: '🧣', flower: '🌸', glasses: '👓', bell: '🔔', hat: '👒', cape: '🦸', medal: '🏅', deel: '🧥', crown: '👑', head2: '📡', arm2: '💪', body2: '🛡️', shield: '🔰', sword: '⚔️', head3: '⛑️', jet: '🚀', arm3: '⚡', body3: '🥇', car: '🚗', mane: '🌈', saddle: '🐎', wing2: '🪽', fly: '☁️', gobi: '🏜️', nuur: '🏞️', naadam: '🎌', space: '🪐', tal: '⛺' };
const EXCL = [['head2', 'head3'], ['arm2', 'arm3'], ['body2', 'body3']];
function openPet() { const d = dialog('<div id="proom"></div>', {}, 'wide room-dlg'); petRoom(d.querySelector('#proom'), true, () => { d.remove(); const p = pr(), mp = app.querySelector('.mini-pet'); if (mp && p.pet) mp.innerHTML = `${Pet.svg(p.pet)}<span class="sm">${esc(p.pet.name)}</span>`; const pc = app.querySelector('.pts b'); if (pc) pc.textContent = fmtN(p.pts || 0); }); }
function petRoom(host, modal, onClose) {
  const p = pr(); host.innerHTML = '<div class="room-h"></div>'; const H = host.firstChild; let stopG = null;
  const fx = (sym, n) => { const f = H.querySelector('#fx'); if (!f) return; for (let i = 0; i < n; i++) { const e = document.createElement('span'); e.className = 'fxi'; e.textContent = sym; e.style.left = 20 + Math.random() * 60 + '%'; e.style.animationDelay = i * 0.08 + 's'; f.append(e); setTimeout(() => e.remove(), 1600); } };
  const anim = c => { const w = H.querySelector('#pw'); if (!w) return; w.classList.remove('eat', 'dance', 'wash', 'morph', 'love'); void w.offsetWidth; w.classList.add(c); };
  const sayIt = m => { mem.psay = m; const b = H.querySelector('#bub'); if (b) { b.textContent = m; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } };
  function adopt(sw) { let pick = sw ? p.pet.kind : 'robot';
    H.innerHTML = `<h1>${sw ? 'Өөр тамагочи сонгох' : 'Өөрийн тамагочиг сонго'}</h1><p class="lead">${sw ? 'Өсөлт, оноо, худалдаж авсан бүх зүйл хадгалагдана.' : 'Зөв бодсон бодлого бүр 1 амттан, 5–10 оноо болно. Амттнаар хооллох тусам өсөж, оноогоор хувцас, өнгө, эд анги авч, тоглоом тоглоно. Санаа зоволтгүй: хэзээ ч өлсөж үхэхгүй.'}</p>
    <div class="adopt-grid">${Object.entries(Pet.KINDS).map(([k, v]) => `<button class="adopt-c" data-r="kind" data-k="${k}" aria-pressed="${k === pick}">${Pet.svg(k, { stage: 2 })}<b>${v.n}</b><span class="sm mut">${v.d}</span></button>`).join('')}</div>
    <form class="row" style="margin-top:20px" id="af">${sw ? '' : '<label class="f">Нэр өгөх <input id="an" maxlength="20" autocomplete="off" placeholder="жишээ нь Цоохор, Бобо"></label>'}<button class="btn big-b" type="submit">${sw ? 'Солих' : 'Үрчлэх'}</button>${modal || sw ? '<button class="btn lt" type="button" data-r="back">Буцах</button>' : ''}</form>`;
    H.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; if (b.dataset.r === 'kind') { pick = b.dataset.k; H.querySelectorAll('.adopt-c').forEach(x => x.setAttribute('aria-pressed', x === b)); MP.Snd.pop(); } if (b.dataset.r === 'back') { if (p.pet) draw(); else onClose && onClose(); } };
    H.querySelector('#af').onsubmit = e => { e.preventDefault(); if (sw) { p.pet.kind = pick; p.pet.car = false; p.pet.fly = false; if (Object.values(Pet.KINDS).some(v => v.n === p.pet.name)) p.pet.name = Pet.KINDS[pick].n; }
      else { const nm = H.querySelector('#an').value.trim(); p.pet = Pet.newPet(pick, nm || Pet.KINDS[pick].n); p.pet.food = Math.min(5, p.tot || 0); }
      save(); MP.Snd.level(); toast(`${/* sink-ok: toast uses textContent */ p.pet.name} шинэ гэртэй боллоо!`); draw(null, Pet.say('баяр')); }; }
  function tabHTML(tab, pt, night) {
    if (tab === 'shop') return Object.keys(Pet.CATS).filter(c => Pet.forKind(c, pt.kind)).map(c => `<h3>${Pet.CATS[c]}</h3><div class="shop">${Pet.SHOP.filter(x => x[0] === c).map(([cat, id, n, cost]) => { const own = cat === 'bot' && id === 'car' || cat === 'hm' && id === 'fly' ? Pet.has(pt, id) : pt.acc.includes(id);
      return `<button class="si${own ? ' own' : ''}" data-r="${own ? 'equip' : 'buy'}" data-id="${id}" ${!own && ((p.pts || 0) < cost || night) ? 'disabled' : ''}>${cat === 'col' ? `<i class="sw" style="background:${Pet.COLS[id].body}"></i>` : `<span class="em">${ICONS[id] || '🎁'}</span>`}<span>${n}</span><span class="sm">${own ? 'Байгаа ✓' : '★ ' + cost}</span></button>`; }).join('')}</div>`).join('') + '<p class="sm mut">Оноог зөвхөн дасгал хийж цуглуулна. Зөв хариулт 5–10, шат ахих 15, сэдэв эзэмших 40 оноо.</p>';
    if (tab === 'wear') { const mine = pt.acc.filter(id => { const it = Pet.item(id); return it && (it[0] === 'wear' || it[0] === 'bot' || it[0] === 'hm') && id !== 'car' && id !== 'fly' && Pet.forKind(it[0], pt.kind); });
      const cols = ['base'].concat(pt.acc.filter(id => Pet.COLS[id])), bgs = ['tal'].concat(pt.acc.filter(id => ['gobi', 'nuur', 'naadam', 'space'].includes(id)));
      return `<h3>Өмсгөх, зүүх</h3>${mine.length ? `<div class="shop">${mine.map(id => `<button class="si" data-r="wear" data-id="${id}" aria-pressed="${pt.wear.includes(id)}"><span class="em">${ICONS[id] || '🎁'}</span><span>${Pet.item(id)[2]}</span><span class="sm">${pt.wear.includes(id) ? 'Өмссөн' : 'Тайлсан'}</span></button>`).join('')}</div>` : '<p class="sm mut">Одоохондоо юм алга. Дэлгүүрээс оноогоор аваарай.</p>'}
        <h3>Өнгө</h3><div class="row">${cols.map(c => `<button class="chip" data-r="col" data-id="${c}" aria-pressed="${pt.col === c}"><i class="sw" style="background:${c === 'base' ? '#ccc' : Pet.COLS[c].body}"></i> ${c === 'base' ? 'Үндсэн' : Pet.item(c)[2]}</button>`).join('')}</div>
        <h3>Дэвсгэр</h3><div class="row">${bgs.map(c => `<button class="chip" data-r="bg" data-id="${c}" aria-pressed="${pt.bg === c}">${ICONS[c]} ${c === 'tal' ? 'Тал нутаг' : Pet.item(c)[2]}</button>`).join('')}</div>`; }
    if (night) return '<div class="card night-c"><p>Шөнө болсон тул тоглоом өглөө 6 цагаас нээгдэнэ. Сайхан амраарай!</p></div>';
    const can = Math.floor((p.pts || 0) / Pet.GAME);
    return `<p>Нэг тоглоом = <b>★ ${Pet.GAME}</b> оноо. Чамд одоо <b>${can}</b> тоглох эрх байна.${can ? '' : ` Дахиад ${Pet.GAME - (p.pts || 0) % Pet.GAME} оноо цуглуулаарай!`}</p>
      <div class="games">${MP.Games.LIST.map(g => `<div class="card gcard"><h3>${g.n}</h3><p class="sm">${g.d}</p><p class="sm mut">Шилдэг: ${num(pt.best[g.id])}</p><button class="btn" data-r="game" data-g="${g.id}" ${can ? '' : 'disabled'}>Тоглох ★ ${Pet.GAME}</button></div>`).join('')}</div>
      ${can ? '' : `<a class="btn o" href="#learn" data-r="go-learn">Дасгал хийж оноо цуглуулах</a>`}`;
  }
  function draw(tab, msg) {
    if (!p.pet) return adopt(false); const pt = Pet.fix(p.pet), sg = Pet.stage(pt.xp), nx = Pet.next(pt.xp), prev = Pet.STAGES[sg][0], night = Pet.night(), mood = night || pt.nap ? 'sleep' : 'idle', joy = Pet.joy(pt), K = Pet.KINDS[pt.kind];
    tab = tab || mem.ptab || 'shop'; mem.ptab = tab; const say = night ? Pet.say('шөнө') : msg || mem.psay || Pet.sayAny(); mem.psay = say;
    const B = (id, label, dis, cls) => `<button class="pa ${cls || ''}" data-r="${id}"${dis ? ' disabled' : ''}>${label}</button>`;
    const sp = pt.kind === 'robot' ? (Pet.has(pt, 'car') ? B('car', pt.car ? '🤖 Робот болох' : '🚗 Машин болох', false, 'hot') : B('lock', '🔒 Машин болох', false, 'lk')) : pt.kind === 'hiimori' ? (Pet.has(pt, 'fly') ? B('fly', pt.fly ? '🌱 Газардах' : '🪽 Нисэх', false, 'hot') : B('lock', '🔒 Нисэх', false, 'lk')) : '';
    H.innerHTML = `${modal ? '<div class="room-top"><button class="btn sm" data-r="close">← Бодлого руугаа буцах</button></div>' : ''}<div class="room${modal ? ' in-dlg' : ''}"><div class="room-l"><div class="scene big">${Pet.scene(pt.bg, night)}<div class="pet-wrap" id="pw">${Pet.svg(pt, { mood })}</div><div class="bub pop" id="bub" aria-live="polite">${esc(say)}</div><div class="fx" id="fx" aria-hidden="true"></div></div>
      ${night ? `<div class="card night-c"><b>Оройтсон байна</b><p>${esc(pt.name)} унтаж байна. Чи ч бас амраарай. Тоглоом өглөө 6 цагаас нээгдэнэ.</p></div>` : `<div class="pacts">${B('feed', `🍎 ${K.eat} <b>${num(pt.food)}</b>`, !pt.food)}${B('play', '⚽ Тоглох')}${B('wash', '🫧 Угаах')}${B('nap', pt.nap ? '☀️ Сэрээх' : '💤 Унтуулах')}${B('talk', '💬 Ярилцах')}${sp}</div>`}</div>
      <div class="room-r"><div class="row sp"><div><h1 class="h2" style="margin:0">${esc(pt.name)}</h1><p class="sm mut" style="margin:2px 0 0">${K.d} · <b>${Pet.stageName(pt, sg)}</b></p></div>${PT(p.pts)}</div>
      <div class="meters"><div><span class="sm">Баяр ${joy}%</span><div class="prog joy"><i style="width:${joy}%"></i></div></div><div><span class="sm">${nx ? `Өсөлт: «${Pet.stageName(pt, sg + 1)}» хүртэл ${fmtN(nx - pt.xp)} ${/* sink-ok: pet kind table */ K.food}` : 'Хамгийн том болсон!'}</span><div class="prog"><i style="width:${nx ? (pt.xp - prev) / (nx - prev) * 100 : 100}%"></i></div></div></div>
      <div class="tabs" role="tablist">${[['shop', '🛍️ Дэлгүүр'], ['wear', '👕 Шүүгээ'], ['game', '🎮 Тоглоом']].map(([k, t]) => `<button role="tab" aria-selected="${k === tab}" data-r="tab" data-t="${k}">${t}</button>`).join('')}</div>
      <div class="tabc">${tabHTML(tab, pt, night)}</div>
      <p class="sm" style="margin-top:14px">${modal ? '<button class="btn" data-r="close">← Бодлого руугаа буцах</button> ' : '<a class="btn" href="#learn">Дасгал хийж оноо цуглуулах</a> '}<button class="lnk" data-r="rename">Нэр солих</button> · <button class="lnk" data-r="switch">Өөр тамагочи</button>${!young(p) ? ' · <a href="#stars">Мэдлэгийн одон орон</a>' : ''}</p></div></div>`;
    H.onclick = click;
  }
  function click(e) {
    const b = e.target.closest('[data-r]'); if (!b || b.disabled) return; const pt = p.pet, r = b.dataset.r, id = b.dataset.id;
    if (r === 'go-learn') { if (modal) { e.preventDefault(); onClose(); } return; }
    if (r === 'close') return onClose && onClose();
    if (r === 'tab') { MP.Snd.pop(); return draw(b.dataset.t); }
    if (r === 'feed') { const n = pt.food, s0 = Pet.stage(pt.xp); pt.food = 0; pt.xp += n; pt.fed = Date.now(); Pet.addJoy(pt, Math.min(25, n * 2)); save(); anim('eat'); fx(pt.kind === 'robot' ? '⚡' : '🍀', Math.min(8, n)); MP.Snd.ok();
      setTimeout(() => { const s1 = Pet.stage(pt.xp); draw(null, pt.kind === 'robot' ? 'Цэнэг дүүрлээ! Баярлалаа!' : 'Ямар амттай юм бэ! Баярлалаа!'); if (s1 > s0) { MP.Snd.mast(); dialog(`<h2>${esc(pt.name)} өслөө!</h2><div class="gift">${Pet.svg(pt)}</div><p>Одоо <b>${Pet.stageName(pt, s1)}</b> боллоо. Чиний бодсон бодлого бүр түүнд хүч өгсөн.${s1 === 3 && (pt.kind === 'robot' || pt.kind === 'hiimori') ? ` Шинэ чадвар нээгдлээ: <b>${pt.kind === 'robot' ? 'машин болох' : 'нисэх'}</b>!` : ''}</p><button class="btn" data-d="x">Гоё!</button>`, { x: () => { } }, 'celebrate'); } }, 700); return; }
    if (r === 'play') { Pet.addJoy(pt, 8); save(); anim('dance'); fx('❤', 5); MP.Snd.level(); sayIt(Pet.say('баяр')); H.querySelector('.joy i').style.width = Pet.joy(pt) + '%'; return; }
    if (r === 'wash') { Pet.addJoy(pt, 5); save(); anim('wash'); fx('🫧', 7); MP.Snd.pop(); sayIt('Цэвэрхэн боллоо! Чи ч бас хоолныхоо өмнө гараа угаагаарай.'); return; }
    if (r === 'nap') { pt.nap = !pt.nap; save(); return draw(null, pt.nap ? 'Жаахан унтаад сэрье… zzz' : 'Сайхан унтлаа! Хамт бодлого бодох уу?'); }
    if (r === 'talk') { const m = Pet.sayAny(); Pet.addJoy(pt, 2); save(); anim('love'); sayIt(m); if (Tu.canSpeak()) Tu.speak(m); return; }
    if (r === 'car' || r === 'fly') { pt[r] = !pt[r]; save(); MP.Snd.morph(); fx('✨', 8); anim('morph'); setTimeout(() => draw(null, r === 'car' ? (pt.car ? 'Врүүм! Би машин боллоо!' : 'Би буцаад робот боллоо!') : (pt.fly ? 'Хийморь минь сэргэлээ! Би нисч байна!' : 'Газардлаа!')), 450); return; }
    if (r === 'lock') { toast(pt.kind === 'robot' ? 'Дэлгүүрээс ★300 оноогоор эсвэл «Ухаалаг бот» үе хүрэхэд нээгдэнэ' : 'Дэлгүүрээс ★300 оноогоор эсвэл «Өсвөр» үе хүрэхэд нээгдэнэ'); return; }
    if (r === 'buy') { const it = Pet.item(id); if (!it || (p.pts || 0) < it[3]) return; p.pts -= it[3]; pt.acc.push(id);
      if (it[0] === 'col') pt.col = id; else if (it[0] === 'bg') pt.bg = id; else if (id !== 'car' && id !== 'fly') { EXCL.forEach(g => { if (g.includes(id)) pt.wear = pt.wear.filter(w => !g.includes(w)); }); pt.wear.push(id); }
      if (id === 'car') pt.car = true; if (id === 'fly') pt.fly = true; Pet.addJoy(pt, 5); save(); MP.Snd.coin(); fx('★', 6); return draw(null, `Баярлалаа! ${it[2]} надад их таалагдлаа!`); }
    if (r === 'equip') { const it = Pet.item(id); if (it[0] === 'col') pt.col = id; else if (it[0] === 'bg') pt.bg = id; else if (id === 'car' || id === 'fly') pt[id] = !pt[id]; else { const i = pt.wear.indexOf(id); if (i < 0) { EXCL.forEach(g => { if (g.includes(id)) pt.wear = pt.wear.filter(w => !g.includes(w)); }); pt.wear.push(id); } else pt.wear.splice(i, 1); } save(); MP.Snd.pop(); return draw(); }
    if (r === 'wear') { const i = pt.wear.indexOf(id); if (i < 0) { EXCL.forEach(g => { if (g.includes(id)) pt.wear = pt.wear.filter(w => !g.includes(w)); }); pt.wear.push(id); } else pt.wear.splice(i, 1); save(); MP.Snd.pop(); return draw(); }
    if (r === 'col') { pt.col = id; save(); MP.Snd.pop(); return draw(); }
    if (r === 'bg') { pt.bg = id; save(); MP.Snd.pop(); return draw(); }
    if (r === 'rename') return dialog(`<h2>Шинэ нэр</h2><label class="f">Нэр <input id="rn" maxlength="20" value="${esc(pt.name)}"></label><div class="row" style="margin-top:12px"><button class="btn" data-d="s">Хадгалах</button><button class="btn lt" data-d="x">Болих</button></div>`, { s: (bb, d) => { const v = d.querySelector('#rn').value.trim(); if (v) { pt.name = v.slice(0, 20); save(); draw(); } }, x: () => { } });
    if (r === 'switch') return adopt(true);
    if (r === 'game') { if ((p.pts || 0) < Pet.GAME) return; p.pts -= Pet.GAME; save(); const g = MP.Games.LIST.find(x => x.id === b.dataset.g);
      const d = dialog(`<div id="gmh"></div><div class="row" style="margin-top:10px;justify-content:center"><button class="btn lt" data-d="x">Гарах</button></div>`, { x: () => { stopG && stopG(); stopG = null; draw('game'); } }, 'wide gmd');
      stopG = MP.Games.run(g.id, d.querySelector('#gmh'), pt, sc => { stopG = null; const nb = sc > (pt.best[g.id] || 0); if (nb) pt.best[g.id] = sc; Pet.addJoy(pt, 15); save(); MP.Snd.level();
        d.querySelector('#gmh').insertAdjacentHTML('beforeend', `<div class="card g pop" style="text-align:center;margin-top:10px"><h2>${sc} оноо!${nb ? ' Шинэ дээд амжилт!' : ''}</h2><p>${esc(pt.name)}: «${Pet.say('баяр')}»</p></div>`); });
      return; }
  }
  draw();
}
/* ================= ПРОФАЙЛ, ПРОМО КОД ================= */
const PERR = { empty: 'Кодоо бичээрэй.', invalid: 'Ийм код олдсонгүй. Үсэг, тоогоо шалгаад дахин оролдоорой.', used: 'Энэ кодыг чи аль хэдийн ашигласан байна. Код бүрийг нэг л удаа ашиглана.', full: 'Энэ кодыг ашиглах хүний тоо дүүрсэн байна.' };
const perr = r => r.err === 'expired' ? `Энэ код ${esc(r.month)}-ын код байсан, хугацаа нь дууссан.` : r.err === 'early' ? `Энэ код ${esc(r.month)}-д эхэлнэ. Тэр сард ашиглаарай.` : PERR[r.err] || 'Код ашиглаж чадсангүй.';
const ymLabel = m => { const [y, mo] = String(m || '').split('-'); return y && mo ? `${num(+y)} оны ${num(+mo)}-р сар` : '—'; };
V.profile = function () {
  freeRO(); const p = pr(); const ms = E.totalMs(p), mast = Object.keys(p.sk).filter(id => E.mlevel(p, id) >= 4).length, m = E.month(p, st.set.month), used = Object.entries(p.promo || {}).sort((a, b) => b[1].t - a[1].t);
  // n and t are built below from numbers (fmtN/num/hm) and fixed labels; c is a fixed class name.
  const stat = (n, t, c) => `<div class="card ${c || ''} pst"><div class="big">${n}</div><p>${t}</p></div>`;
  app.innerHTML = `<div class="card prof-h"><span class="who-i">${petMini(p)}</span><div><h1>${esc(p.name)}</h1><p class="mut">${num(p.gr)}-р анги${p.pet ? ` · ${esc(p.pet.name)}-ийн найз` : ''}</p></div>${PT(p.pts)}</div>
  <div class="cards3 prof-st">${stat(fmtN(Math.max(p.ptsAll || 0, p.pts || 0)) + '★', 'нийт цуглуулсан оноо', 'y')}${stat(hm(ms), 'нийт суралцсан хугацаа')}${stat(num(mast), 'эзэмшсэн сэдэв', 'g')}${stat(fmtN(m.n), `энэ сард бодсон бодлого (${fmtN(m.T)}-аас)`)}${stat(fmtN(p.tot || 0), 'нийт зөв бодсон бодлого')}${stat(num(p.diags.length), 'оношилгоо өгсөн')}</div>
  <div class="cards2" style="margin-top:20px">
   <div class="card hi"><h2>Промо код</h2><p class="sm">Багш, админаас авсан сарын промо кодоо оруулаад оноо аваарай. Код бүрийг нэг л удаа ашиглана.</p>
    <form id="prf" class="row promo-in"><input id="pcode" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="жишээ нь SHINEJIL" aria-label="Промо код"><button class="btn" type="submit">Ашиглах</button></form>
    <p id="pmsg" class="pmsg" role="status"></p>
    ${used.length ? `<h3>Ашигласан кодууд</h3><ul class="nice">${used.map(([c, u]) => `<li><b>${esc(c)}</b> · +${num(u.pts)}★ <span class="sm mut">${esc(new Date(u.t).toLocaleDateString('mn-MN'))}</span></li>`).join('')}</ul>` : ''}</div>
   <div class="card"><h2>Миний мэдээлэл</h2>
    <form id="nf" class="row" style="align-items:end"><label class="f" style="flex:1">Нэр <input id="nn" maxlength="30"></label><button class="btn lt" type="submit">Хадгалах</button></form>
    <p>Анги: <b>${num(p.gr)}-р анги</b> <span class="sm mut">(ангийг админ өөрчилнө)</span></p>
    <p>Нэвтрэх PIN: <b>${p.pin ? 'тавьсан' : 'тавиагүй'}</b> <button class="chip sm" data-a="pin">${p.pin ? 'Солих' : 'Тавих'}</button>${p.pin ? ' <button class="chip sm" data-a="nopin">Арилгах</button>' : ''}</p>
    <p>Дуу: <button class="chip" data-a="snd" aria-pressed="${p.snd !== false}">${p.snd !== false ? '🔊 Асаалттай' : '🔇 Унтраалттай'}</button></p>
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
  const L = st.promos || [], now = E.monthKey(), d = new Date(), ms = [0, 1, 2].map(k => E.monthKey(new Date(d.getFullYear(), d.getMonth() + k, 1).getTime()));
  return `<h2 class="sec">Промо код</h2><div class="card"><p class="sm">Тухайн сард хүчинтэй код үүсгээд сурагчдад өгнө. Сурагч профайл хэсэгтээ кодыг оруулж оноо авна. Хэрэглэгч бүр код бүрийг нэг л удаа ашиглана. Хэдэн ч код үүсгэж болно. Кодууд энэ төхөөрөмж дээр хадгалагдана.</p>
  <form id="pnf" class="promo-f"><label class="f">Код <input id="pnc" maxlength="20" placeholder="хоосон бол автоматаар" autocomplete="off" spellcheck="false"></label><label class="f">Оноо <input id="pnp" type="number" min="1" max="1000" value="100" required></label>
   <label class="f">Сар <select id="pnm">${ms.map((m, i) => `<option value="${esc(m)}">${esc(ymLabel(m))}${i ? '' : ' (энэ сар)'}</option>`).join('')}</select></label><label class="f">Хүний хязгаар <input id="pnx" type="number" min="0" value="0" title="0 бол хязгааргүй"></label><button class="btn" type="submit">Үүсгэх</button></form>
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
  app.innerHTML = `<div class="sky-page th-${cur}"><div class="sky-head"><div><h1>Мэдлэгийн одон орон</h1><p class="lead">Эзэмшсэн сэдэв бүр тод од болж асна. Одоо: <b>${title}</b> · ${mast} од${ni > 0 ? ` · «${Stars.TITLES[ni][1]}» цол хүртэл ${Stars.TITLES[ni][0] - mast} од` : ''}.</p></div>
    <div class="row">${th.map(([k, n]) => `<button class="chip" data-a="th" data-k="${k}" aria-pressed="${k === cur}">${n}</button>`).join('')}</div></div>
    <div class="fig sky-fig" id="sky"></div></div>
  <div class="cards3"><div class="card"><h3>Сорилтын бодлого</h3><p>Дараагийн ангийн эсвэл эзэмшсэн сэдвийн хамгийн хүнд түвшний бодлого. Заавал биш, гэхдээ тархинд сайн дасгал.</p><a class="btn" href="#challenge">Сорилт эхлэх</a></div>
    <div class="card"><h3>Өөрийн өсөлт</h3><table><tbody><tr><td>Бодсон (энэ / өмнөх 7 хоног)</td><td class="num"><b>${w0.done}</b> / ${w1.done}</td></tr><tr><td>Анхны оролдлогоор зөв</td><td class="num"><b>${w0.acc}%</b> / ${w1.acc}%</td></tr><tr><td>Эзэмшсэн сэдэв</td><td class="num"><b>${w0.mast}</b> / ${w1.mast}</td></tr></tbody></table><p class="sm mut">Зөвхөн өөрийгөө өөртэйгөө харьцуулна.</p></div>
    <div class="card"><h3>Математик хаана хэрэгтэй вэ</h3>${ints.length ? ints.map(i => `<p><b>${INT[i][0]}:</b> ${CAREER[i]}</p>`).join('') : `<p>${Object.values(CAREER).slice(0, 3).join(' ')}</p><p class="sm mut">Профайлд сонирхлоо нэмбэл чамд тохирсон жишээ гарна.</p>`}</div></div>`;
  act.th = b => { p.theme = b.dataset.k; save(); V.stars(); };
  const sky = $('#sky'), draw = () => { sky.innerHTML = Stars.svg(p, sky.clientWidth || 600, sky.clientHeight || 360); }; const ro = new ResizeObserver(draw); ro.observe(sky); (mem.ros = mem.ros || []).push(ro); draw();
}

/* ================= САРЫН АЯЛАЛ ================= */
V.month = function () {
  freeRO(); const p = pr(); if (!p) return go(HOMEOF[role()]); const m = E.month(p, st.set.month), step = stepOf(), now = new Date(), y = now.getFullYear(), mo = now.getMonth();
  const dc = p.dc || {}; const first = (new Date(y, mo, 1).getDay() + 6) % 7; const daily = m.T / m.dim; const days = []; for (let d = 1; d <= m.dim; d++) days.push([d, dc[E.mKey(now) + '-' + String(d).padStart(2, '0')] || 0]);
  const act7 = days.filter(x => x[1] > 0).length, best = Math.max(0, ...days.map(x => x[1]));
  const hist = Object.entries(p.cnt || {}).sort().reverse().slice(0, 6);
  const isP = role() === 'parent';
  app.innerHTML = `<div class="row sp"><div><h1>Сарын аялал${isP ? `: ${esc(p.name)}` : ''}</h1><p class="lead">${MON[mo]}: сард ${fmtN(m.T)} бодлого. Гэрээс Отгонтэнгэр хүртэл ${STOPS.length - 1} буудал. ${paceTxt(m)}</p></div>${monthRing(m)}</div>
  <div class="fig trip" id="trip"></div>
  <div class="cards3"><div class="card"><h3>${MON[mo]}ын өдрүүд</h3><div class="cal"><span>Да</span><span>Мя</span><span>Лх</span><span>Пү</span><span>Ба</span><span>Бя</span><span>Ня</span>${'<i></i>'.repeat(first)}${days.map(([d, n]) => `<b class="${n >= daily ? 'l3' : n >= daily / 2 ? 'l2' : n > 0 ? 'l1' : ''}${d === now.getDate() ? ' today' : ''}" title="${d}: ${n} бодлого">${d}</b>`).join('')}</div>
    <p class="sm mut">Өнгө тод байх тусам тухайн өдөр олон бодсон. Өдрийн дундаж төлөвлөгөө ~${Math.ceil(daily)}.</p></div>
    <div class="card"><h3>Энэ сарын тоо</h3><table><tbody><tr><td>Бодсон бодлого</td><td class="num"><b>${fmtN(m.n)}</b></td></tr><tr><td>Суралцсан өдөр</td><td class="num">${act7}</td></tr><tr><td>Хамгийн их бодсон өдөр</td><td class="num">${best}</td></tr><tr><td>Төлөвлөгөөгөөр өнөөдрийг хүртэл</td><td class="num">${fmtN(m.plan)}</td></tr><tr><td>Үлдсэн хоногт өдөрт дунджаар</td><td class="num">${m.n >= m.T ? '—' : m.pace}</td></tr></tbody></table></div>
    <div class="card"><h3>Шагнал</h3><p>Буудал бүрт (${fmtN(step)} бодлого тутамд): ${young(p) ? 'амьтанд шинэ чимэг' : 'одон оронд шинэ өнгө'}. ${fmtN(m.T)} бүтээвэл <b>Сарын аваргын медаль</b>.</p>${hist.length > 1 ? `<h3 style="margin-top:12px">Өмнөх саруудад</h3><ul class="nice">${hist.map(([k, n]) => `<li>${MON[+k.slice(5) - 1]} ${k.slice(0, 4)}: <b>${fmtN(n)}</b></li>`).join('')}</ul>` : ''}</div></div>
  <div class="card" style="margin-top:18px"><h3>${isP ? 'Эцэг эхэд' : 'Санамж'}</h3><p>${isP ? 'Тоо нь зорилго биш, хүүхдийн хичээл зүтгэлийн толь. Хоцорсон үед загнахын оронд «Өнөөдөр хамтдаа 20 бодлого бодох уу?» гэж санал болгоорой. Зөв бодсон бодлого л тоологдоно.' : 'Зөвхөн зөв бодсон бодлого тоологдоно: таамаглаж яарахаас илүү бодож бодох нь хурдан урагшлуулна. Хоцорсон бол санаа зоволтгүй: өдөр бүр бага багаар.'}</p></div>`;
  const box = $('#trip'), draw = () => { const W = box.clientWidth; if (!W) return; const wide = W >= 640, H = wide ? 250 : 560; box.style.height = H + 'px'; const N = STOPS.length - 1;
    const pt = t => wide ? [40 + t * (W - 80), H / 2 + Math.sin(t * Math.PI * 2.5) * H * 0.24] : [W / 2 + Math.sin(t * Math.PI * 2.5) * W * 0.26, 36 + t * (H - 72)];
    let d = ''; for (let i = 0; i <= 100; i++) { const [x, y2] = pt(i / 100); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y2.toFixed(1); }
    const prog = Math.min(1, m.n / (step * N)); let dd = ''; for (let i = 0; i <= Math.round(prog * 100); i++) { const [x, y2] = pt(i / 100); dd += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y2.toFixed(1); }
    let s = `<path d="${d}" class="road"/><path d="${dd}" class="road-on"/>`;
    STOPS.forEach((n, i) => { const t = i / N, [x, y2] = pt(t), on = m.n >= i * step; const lft = x < W / 2, lx = wide ? x : x + (lft ? 18 : -18), ly = wide ? y2 + (i % 2 ? 32 : -20) : y2 + 5, an = wide ? (i === 0 ? 'start' : i === N ? 'end' : 'middle') : lft ? 'start' : 'end';
      s += `<circle cx="${x}" cy="${y2}" r="${i === N ? 11 : 8}" class="stop${on ? ' on' : ''}"/><text x="${lx}" y="${ly}" text-anchor="${an}" class="sl${on ? ' on' : ''}">${n}</text><text x="${lx}" y="${ly + 16}" text-anchor="${an}" class="sn2">${fmtN(i * step)}</text>`; });
    const [mx, my] = pt(prog); s += `<g transform="translate(${mx} ${my})"><circle r="15" class="me"/><text y="5" text-anchor="middle" class="me-t">${esc(p.name[0])}</text></g>`;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Сарын аяллын зам: ${fmtN(m.n)} бодлого">${s}</svg>`; };
  const ro = new ResizeObserver(draw); ro.observe(box); (mem.ros = mem.ros || []).push(ro); draw();
};

/* ================= ХӨТӨЛБӨР ================= */
function srcOf(k) { if (k.gr <= 5) return `Шинэчилсэн бага боловсролын хөтөлбөр (БШУ-ны сайдын А/46, 2026; 3–5-р ангид 2027–2028 оны хичээлийн жилээс) · код ${k.c}. Одоо мөрдөж буй 2019 хөтөлбөрт: ${k.c19 || k.gr}-р анги.`; return `${k.gr <= 9 ? 'Суурь' : 'Бүрэн дунд'} боловсролын математикийн суралцахуйн удирдамж (2019) · зорилт ${k.c}${k.el ? ' · сонгон судлах' : ''}.`; }
V.map = function () {
  freeRO(); const g = mem.mapG || (pr() && role() === 'student' ? pr().gr : 3); mem.mapG = g; const ks = MP.skills.filter(k => k.gr === g);
  app.innerHTML = `<h1>Хөтөлбөрийн зураглал</h1><p class="lead">Анги бүрийн сэдэв, өмнөх мэдлэг, түгээмэл буруу ойлголт, нөхөх хамгийн жижиг алхам, ахих нотолгоо, эх сурвалж. Cambridge-ийн харгалзаа ойролцоо.</p>
  <div class="tabs" role="group" aria-label="Анги">${MP.GRADES.map(x => `<button class="chip" aria-pressed="${x === g}" data-a="g" data-g="${x}">${x}-р анги</button>`).join('')}</div>
  <div class="cards2">${MP.DKEYS.map(s => { const L = ks.filter(k => MP.dOf(k.s) === s); return L.length ? `<div class="card"><h2>${SN[s]}</h2>${L.map(k => `<details data-id="${k.id}"><summary><span class="sm mut">${k.c}</span> ${k.t} ${k.el ? '<span class="tag el">сонгон</span>' : ''}</summary><div class="body"></div></details>`).join('')}</div>` : ''; }).join('')}</div>`;
  act.g = b => { mem.mapG = +b.dataset.g; V.map(); }; bindSv();
  app.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => { if (!d.open || d.dataset.f) return; d.dataset.f = 1; const k = MP.byId[d.dataset.id]; const ex = E.bank(k.id, 2)[0];
    d.querySelector('.body').innerHTML = `<div class="kv"><b>Эх сурвалж</b><span>${srcOf(k)}</span><b>Cambridge</b><span>${MP.camb(k)} (ойролцоо)</span>
    <b>Өмнөх мэдлэг</b><span>${k.p.length ? k.p.map(q => `${T(q)} <span class="sm mut">(${MP.byId[q] ? MP.byId[q].gr + '-р анги' : ''})</span>`).join('; ') : '—'}</span>
    <b>Түгээмэл буруу ойлголт</b><span>${misOf(k.id).map(esc).join('<br>') || '—'}</span>
    <b>Хамгийн жижиг нөхөх алхам</b><span>${k.p[0] ? `«${T(k.p[0])}»-ийн Хялбар түвшин, дараа нь энэ сэдвийн Хялбар түвшин` : 'Энэ сэдвийн Хялбар түвшин, зурагтай жишээ'}</span>
    <b>Ахих нотолгоо</b><span>Түвшин бүрт тусламжгүй 2 дараалсан зөв (Хялбар → Дунд → Хүнд). 3 алдвал Хялбар түвшин рүү, Хялбар дээр 3 алдвал суурь сэдэв рүү. Давтлага 1, 3, 7, 21 хоногийн дараа.</span>
    <b>Багшид зөвлөгөө</b><span>${k.tip}</span><b>Бодлогын сан</b><span>${MP.PER} × 3 түвшин</span></div>
    <p style="margin:14px 0 6px"><b>Жишээ бодлого</b></p><div class="ex-box">${itemHTML(ex, { noAns: true })}<details><summary>Алхамтай бодолт</summary>${sv(ex, k, false)}</details></div>
    ${role() === 'student' ? `<button class="btn o" style="margin-top:12px" data-a="learn" data-id="${k.id}">Энэ сэдвээр дасгал хийх</button>` : ''}`; }));
  act.learn = b => { E.start(pr(), b.dataset.id); save(); mem.it = null; go('learn'); };
};

/* ================= САН ================= */
V.bank = function () {
  freeRO(); const g = mem.bG || 6, ks = MP.skills.filter(k => k.gr === g), id = ks.some(k => k.id === mem.bId) ? mem.bId : ks[0].id, lv = mem.bLv || 2, pg = mem.bPg || 0; mem.bG = g; mem.bId = id;
  const b = E.bank(id, lv), per = 8, pages = Math.ceil(b.length / per), items = b.slice(pg * per, pg * per + per), k = MP.byId[id];
  app.innerHTML = `<h1>Бодлогын сан</h1><p class="lead">${MP.skills.length} сэдэв × 3 түвшин. Бодлого бүрийг программаар үүсгэж, хариу, бодолт, түгээмэл алдааны тайлбартай нь автомат тестээр шалгасан (давхардалгүй 125 мянга гаруй). <span id="cnt"></span></p>
  <div class="row filt"><label class="f">Анги <select id="bg">${MP.GRADES.map(x => `<option value="${x}"${x === g ? ' selected' : ''}>${x}-р анги</option>`).join('')}</select></label>
  <label class="f grow">Сэдэв <select id="bs">${ks.map(q => `<option value="${q.id}"${q.id === id ? ' selected' : ''}>${q.c} · ${q.t}</option>`).join('')}</select></label>
  <label class="f">Түвшин <select id="bl">${[1, 2, 3].map(x => `<option value="${x}"${x === lv ? ' selected' : ''}>${MP.LV[x]}</option>`).join('')}</select></label></div>
  <p class="sm mut">${b.length} бодлого · ${pg + 1}/${pages}-р хуудас <button class="chip" data-a="pv" ${pg ? '' : 'disabled'}>Өмнөх</button> <button class="chip" data-a="nx" ${pg < pages - 1 ? '' : 'disabled'}>Дараах</button> <button class="chip" data-a="all">Бүх санг тоолох</button></p>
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
    if (away != null && away >= 7) why.push(`${away} хоног ороогүй`); if (!p.diags.length) why.push('оношилгоо өгөөгүй');
    return { p, fl, why, need: fl.length * 2 + (sg.includes('stuck') ? 2 : 0) + (sg.includes('fast') ? 1 : 0) + (away >= 7 ? 3 : 0) + (p.diags.length ? 0 : 1) }; })
    .sort((a, b) => b.need - a.need || a.p.name.localeCompare(b.p.name));
  const groups = {}; ps.forEach(({ p, fl }) => { const id = p.cur || (fl[0] || {}).id; if (id && MP.byId[id]) (groups[id] = groups[id] || []).push(p); });
  const gl = Object.entries(groups).sort((a, b) => b[1].length - a[1].length || MP.byId[a[0]].gr - MP.byId[b[0]].gr);
  const help = ps.filter(x => x.why.length);
  const lg = `<p class="sm mut" style="margin:10px 0 0">${MP.DKEYS.map(k => `<b>${MP.DSTR[k][0]}</b> ${MP.DSTR[k]}`).join(' · ')}. Тоо нь тухайн салбарт баттай эзэмшсэн анги; «&lt;3» нь 3-р ангиас доош.</p>`;
  // One row of facts per student, shared by the wide table and the phone cards (index 0 = name, then HL).
  const HL = ['Анги', 'Баттай түвшин (Т/А/Г/С)', 'Эзэмшсэн', 'Энэ сар', 'Одоо', 'Давтагддаг алдаа', 'Анхаарах', 'Сүүлд', '7 хоногт', 'Хамгийн их цаг'], NUMC = [3, 4, 9];
  const cells = ({ p, fl }) => { const ep = E.errProfile(p).filter(e => e[0] !== 'unk')[0], away = p.last ? Math.floor((now - p.last) / DAY) : 0, mm = E.month(p, st.set.month);
    const fh = f => `${T(f.id)}: ${esc(f.why)} <button class="chip sm" data-a="done" data-p="${esc(p.id)}" data-id="${esc(f.id)}">Тусалсан</button>`, ts = E.timeStats(p).find(y => MP.byId[y.id]);
    return [`<button class="lnk" data-a="open" data-p="${esc(p.id)}"><b>${esc(p.name)}</b></button>`, num(p.gr), MP.DKEYS.map(k => secTxt(p, k)).join(' / '), num(Object.values(p.sk).filter(x => x.st === 'mast').length), `${fmtN(mm.n)} <span class="sm mut">/ ${fmtN(mm.T)}</span>`,
      p.cur ? T(p.cur) : !p.diags.length ? '—' : E.nextSteps(p, 1).length ? 'сонгоогүй' : `<span class="tag m">${num(p.gr)}-р ангийн зам дууссан</span>`, ep ? MP.K[ep[0]] + ' (' + num(ep[1]) + ')' : '—',
      fl.length ? fl.slice(0, 2).map(fh).join('<br>') + (fl.length > 2 ? `<details><summary>Бас ${num(fl.length - 2)}</summary>${fl.slice(2).map(fh).join('<br>')}</details>` : '') : '—',
      (p.last ? day(p.last) : '—') + (away >= 7 ? ` <span class="tag gap">${num(away)} хоног</span>` : ''), hm(E.totalMs(p, E.weekStart(now))), ts ? `${T(ts.id)} <span class="sm mut">${hm(ts.ms)}, ${num(ts.acc)}%</span>` : '—']; };
  const cardH = ({ p, why }, cs) => '<article class="st-card' + (why.length ? ' need' : '') + '"><div class="row sp">' + cs[0] + `<span class="sm mut">${num(p.gr)}-р анги</span></div>` + (why.length ? '<p class="sm"><b>Туслах:</b> ' + why.join('; ') + '</p>' : '')
    + '<dl><dt>Одоо</dt><dd>' + cs[5] + '</dd><dt>7 хоногт</dt><dd>' + cs[9] + '</dd></dl><details><summary>Дэлгэрэнгүй</summary><dl>' + [2, 3, 4, 6, 7, 8, 10].map(i => '<dt>' + HL[i - 1] + '</dt><dd>' + cs[i] + '</dd>').join('') + '</dl></details></article>';
  // Student x topic grid (>= 768 px): one table per grade for the chapter the class is on; a cell opens its details.
  const gridH = (g, rows) => { const Yp = MP.Year.plan(g), us = unitsOf(Yp.L), ui = Math.max(0, us.findIndex(u => u.ks.some(([, j]) => j === Yp.cur))), u = us[ui] || us[0]; if (!u) return '';
    const head = '<th scope="col"><span class="vh">Сурагч</span></th>' + u.ks.map((_, i) => `<th scope="col">${num(i + 1)}</th>`).join('');
    const body = rows.map(x => `<tr class="${x.why.length ? 'need' : ''}"><th scope="row"><button class="lnk" data-a="open" data-p="${esc(x.p.id)}">${esc(x.p.name)}</button></th>` + u.ks.map(([k]) => `<td><button class="mg-c" data-a="cell" data-p="${esc(x.p.id)}" data-id="${esc(k.id)}">` + mi(E.mlevel(x.p, k.id), k.t, x.p.name) + '</button></td>').join('') + '</tr>').join('');
    return `<div class="card mg-card"><h3>Сэдвийн эзэмшил · ${num(g)}-р анги, Бүлэг ${num(ui + 1)}</h3><div class="mg-w"><table class="mgrid"><thead><tr>` + head + '</tr></thead><tbody>' + body + '</tbody></table></div><ol class="mkey">' + u.ks.map(([k]) => '<li>' + T(k.id) + '</li>').join('') + '</ol>' + mlegend() + '<p class="sm mg-det" aria-live="polite"></p></div>'; };
  const gridsH = () => { const by = {}; ps.forEach(x => (by[x.p.gr] = by[x.p.gr] || []).push(x)); return Object.keys(by).sort((a, b) => a - b).map(g => gridH(+g, by[g])).join(''); };
  app.innerHTML = `<h1>Багшийн самбар</h1>${/* sink-ok: constant markup, no stored data */ role() === 'teacher' && canClaimAdmin() ? '<p class="sm"><a href="#in-admin">Энэ төхөөрөмж дээр админ алга: админы PIN үүсгэх</a></p>' : ''}<p class="lead">Энэ төхөөрөмж дээрх ${ps.length} сурагч. Олон нийтэд харуулах жагсаалт, харьцуулалт хийхгүй. Зорилго нь хэнд, юугаар туслахаа олох.</p>
  ${ps.length ? `<div class="card ${help.length ? 'y' : 'g'}"><h2>Өнөөдөр хэнд туслах вэ</h2>${help.length ? `<ul class="nice">${help.map(x => `<li><button class="lnk" data-a="open" data-p="${esc(x.p.id)}"><b>${esc(x.p.name)}</b></button>: ${x.why.join('; ')}</li>`).join('')}</ul><p class="sm mut">Дохио нь таамаглал: шалтгааныг сурагчаас өөрөөс нь асууж тодруулна. Сэдвээ эзэмшмэгц дохио өөрөө хаагдана.</p>` : '<p>Одоогоор тусгай дохио алга.</p>'}</div>
  <h2 class="sec">Сурагч бүрийн явц</h2>${gridsH()}<div class="card scroll t-wide"><table class="stack"><thead><tr>${['Сурагч'].concat(HL).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>
  ${ps.map(x => `<tr>${cells(x).map((h, i) => `<td${NUMC.includes(i) ? ' class="num"' : ''}>${h}</td>`).join('')}</tr>`).join('')}</tbody></table>${lg}</div>
  <div class="st-cards">${ps.map(x => cardH(x, cells(x))).join('')}</div>`
  : '<div class="card"><p>Одоогоор сурагч алга. Доороос сурагч нэмэх эсвэл жишээ анги ачаалж самбарыг туршиж үзнэ үү.</p></div>'}
  ${gl.length ? `<h2 class="sec">Жижиг бүлэг (ижил сэдэв дээр)</h2><div class="cards3">${gl.map(([id, m]) => `<div class="card"><p class="sm mut">${MP.byId[id].gr}-р анги · ${MP.byId[id].c} · ${m.length} сурагч</p><h3>${T(id)}</h3><p class="sm">${m.map(p => esc(p.name)).join(', ')}</p><button class="btn o" data-a="lesson" data-id="${id}">10–15 мин хичээлийн төлөвлөгөө</button></div>`).join('')}</div><div id="lesson"></div>` : ''}
  ${classTime(ps.map(x => x.p))}${schedCard()}
  <h2 class="sec">Хэмжилт</h2><div class="card scroll"><table class="stack"><thead><tr><th>Сурагч</th><th>Оношилгоо: эхний → сүүлийн (Т/А/Г/С)</th><th>Давтлагад санаж байсан</th><th>Тусламж хүссэн</th><th>Эргэцүүлэл</th><th>Хандлага (эхний → сүүлийн)</th></tr></thead><tbody>
  ${ps.map(({ p }) => { const a = p.diags[0], b = p.diags[p.diags.length - 1], rt = E.retention(p), L = E.logTally(p, 'd'), hp = L.help, at = x => x && Array.isArray(x.a) ? x.a.map(v => v == null ? '·' : esc(v)).join('') : '—';
    return `<tr><td>${esc(p.name)}</td><td>${a ? MP.DKEYS.map(k => (a.st[k] ? (a.st[k].secure >= 3 ? a.st[k].secure : '&lt;3') : '—') + (b !== a && b.st[k] ? '→' + (b.st[k].secure >= 3 ? b.st[k].secure : '&lt;3') : '')).join(' / ') : '—'}</td><td>${rt.n ? Math.round(rt.ok / rt.n * 100) + '% (' + rt.n + ')' : 'давтлага хийгээгүй'}</td><td>${L.n ? Math.round(hp / L.n * 100) + '%' : '—'}</td><td>${num(p.refl.length)}</td><td>${at(p.att[0])}${p.att.length > 1 ? ' → ' + at(p.att[p.att.length - 1]) : ''}</td></tr>`; }).join('')}</tbody></table>
  <p class="sm mut">Давтан оношилгоо өөр бодлого ашиглана. Апп дээр зарцуулсан цаг, бодсон тоо нь сурсныг шууд хэмжихгүй. Хандлага: 3 асуулт, 2 = тийм, 1 = заримдаа, 0 = үгүй.</p></div>
  <h2 class="sec">Сурагч нэмэх</h2><div class="card">${addStudentForm()}<p class="sm mut" style="margin-top:10px">PIN, анги солих, устгах нь Админ хэсэгт. ${Object.values(st.profs).some(p => p.demo) ? '<button class="lnk" data-a="undemo">Жишээ сурагчдыг устгах</button>' : '<button class="lnk" data-a="demo">Жишээ анги нэмэх (5 сурагч)</button>'}</p></div>`;
  bindAdd(V.teacher); bindSv(); bindSched(V.teacher);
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
  <h2 class="sec">Сурагчид (${ps.length})</h2><div class="card scroll"><table class="stack"><thead><tr><th>Нэр</th><th>Анги</th><th>Сурагчийн PIN</th><th>Эцэг эхийн PIN</th><th>Энэ сар</th><th></th></tr></thead><tbody>
  ${ps.map(p => `<tr><td><b>${esc(p.name)}</b>${p.g ? ' <span class="tag">Google</span>' : ''}</td><td><select data-gr="${esc(p.id)}" aria-label="Анги">${MP.GRADES.map(g => `<option value="${g}"${g === p.gr ? ' selected' : ''}>${g}</option>`).join('')}</select></td>
    <td>${p.pin ? `<span class="tag m">бий</span> <button class="chip sm" data-a="spin" data-id="${esc(p.id)}">Солих</button> <button class="chip sm" data-a="cpin" data-id="${esc(p.id)}" data-k="pin">Арилгах</button>` : `<button class="chip sm" data-a="spin" data-id="${esc(p.id)}">Тавих</button>`}</td>
    <td>${p.ppin ? `<span class="tag m">бий</span> <button class="chip sm" data-a="cpin" data-id="${esc(p.id)}" data-k="ppin">Шинэчлэх</button>` : '<span class="sm mut">эцэг эх анх нэвтрэхэд үүсгэнэ</span>'}</td>
    <td class="num">${fmtN(E.month(p, st.set.month).n)}</td><td><button class="chip sm" data-a="delp" data-id="${esc(p.id)}">Устгах</button></td></tr>`).join('') || '<tr><td colspan="6">Сурагч алга</td></tr>'}</tbody></table>
  <div style="margin-top:14px">${addStudentForm()}</div></div>
  <div class="cards2" style="margin-top:20px"><div class="card"><h2>Багш нар</h2>${ts.length ? `<ul class="nice">${ts.map(t => `<li><b>${esc(t.name)}</b>${t.gmail ? ` <span class="tag" title="${esc(t.gmail)}">Gmail</span>` : ''} <button class="chip sm" data-a="tpin" data-id="${esc(t.id)}">PIN солих</button> <button class="chip sm" data-a="tdel" data-id="${esc(t.id)}">Устгах</button></li>`).join('')}</ul>` : '<p class="sm mut">Багшийн бүртгэл алга.</p>'}
    <form id="tf" class="row filt"><label class="f grow">Шинэ багш <input id="tn" maxlength="30" required autocomplete="off" placeholder="Нэр"></label><button class="btn o" type="submit">PIN-тэй нэмэх</button></form>
    ${st.sess && st.sess.via === 'g' ? '' : '<p style="margin-top:14px"><button class="btn lt" data-a="apin">Админы PIN солих</button></p>'}</div>
  <div class="card"><h2>Тохиргоо</h2><label class="f">Сарын бодлогын зорилго <span class="row"><input id="mt" type="number" min="300" max="6000" step="100" value="${num(st.set.month)}" style="width:140px"><button class="btn o" data-a="setm">Хадгалах</button></span></label>
    <p class="sm mut">Анхдагч 2400 (өдөрт ~80). Буудал бүр зорилгын 1/8. Зөвхөн зөв бодсон бодлого тоологдоно.</p>
    <h3 style="margin-top:14px">Суралцах дүрэм</h3><ul class="nice sm"><li>Түвшин бүрт эзэмшлийн тооцоо (BKT) ≥ 95%, тусламжгүй дараалсан 2+ зөв, 3+ цэвэр зөв → дараагийн түвшин.</li><li>3 алдааны дараа богино онолын хичээл (гол санаа → алхамтай жишээ → хамтдаа бодох), дараа нь «хагас бодсон» 2 жишээ.</li><li>Нэг төрлийн бодлогод 3 алдаа → тухайн сэдвийн Хялбар түвшин; Хялбар дээр 3 алдаа → суурь сэдэв, эзэмшмэгц буцна.</li><li>Давтлага 1, 3, 7, 21, 60 хоногийн дараа.</li><li>Бүх ангид тамагочи (оноогоор хувцас, эд анги, мини тоглоом); 7–12-р ангид мэдлэгийн одон орон нэмэлтээр. Орой 21 цагаас хойш тамагочи унтахыг сануулна.</li></ul></div></div>
  ${promoCard()}${schedCard()}
  ${ps.length ? `<h2 class="sec">Суралцсан хугацаа</h2><div class="card scroll"><table class="stack"><thead><tr><th>Сурагч</th><th>Анги</th><th>Энэ 7 хоног</th><th>Энэ сар</th><th>Нийт</th><th>Нэг бодлогод</th><th>Хамгийн их цаг зарцуулсан сэдэв</th></tr></thead><tbody>${ps.map(p => { const now = Date.now(), d0 = new Date(now); d0.setDate(1); d0.setHours(0, 0, 0, 0); const n = E.logTally(p, 't').n, all = E.totalMs(p), x = E.timeStats(p).find(y => MP.byId[y.id]); return `<tr><td><b>${esc(p.name)}</b></td><td>${num(p.gr)}</td><td class="num">${hm(E.totalMs(p, E.weekStart(now)))}</td><td class="num">${hm(E.totalMs(p, d0.getTime()))}</td><td class="num">${hm(all)}</td><td class="num">${n ? secs(all / n) : '—'}</td><td>${x ? `${T(x.id)} <span class="sm mut">${hm(x.ms)}, ${x.acc}% зөв</span>` : '—'}</td></tr>`; }).join('')}</tbody></table><p class="sm mut">Сэдэв тус бүрийн дэлгэрэнгүй (алдаа, зөвлөмж) сурагчийн «Тайлан» хэсэгт.</p></div>${classTime(ps)}` : ''}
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
  act.tdel = b => withBackup(() => { st.auth.teachers = ts.filter(x => x.id !== b.dataset.id); save(); V.admin(); });
  // The admin session is sealed to the PIN hash: re-seal it after a change so the admin stays signed in.
  act.apin = () => { if (gOn()) return; newPin('Админы шинэ PIN', h => { st.auth.admin = h; save(); setSess(Object.assign({}, st.sess)); toast('Админы PIN шинэчиллээ'); }); };
  $('#tf').addEventListener('submit', e => { e.preventDefault(); const n = $('#tn').value.trim(); if (!n) return; newPin(`${esc(n)}-ийн PIN`, h => { st.auth.teachers.push({ id: 't' + Date.now().toString(36), name: n.slice(0, 30), pin: h }); save(); V.admin(); }); });
  act.setm = () => { const v = Math.round(+$('#mt').value / 100) * 100; if (!(v >= 300 && v <= 6000)) return toast('300–6000 хооронд'); st.set.month = v; save(); toast(`Сарын зорилго: ${fmtN(v)}`); V.admin(); };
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
  freeRO(); const p = pr(); if (!p) return go(HOMEOF[role()]); const r = p.diags[p.diags.length - 1], w0 = E.week(p, 0), w1 = E.week(p, 1), cur = p.cur ? MP.sk(p.cur) : (r ? E.nextSteps(p, 1)[0] : null), m = E.month(p, st.set.month);
  const mast = Object.values(p.sk).filter(s => s.st === 'mast').length; const strong = r ? MP.DKEYS.filter(k => r.st[k] && r.st[k].secure >= r.st[k].top) : [];
  app.innerHTML = `${role() !== 'parent' ? '<p><a href="#teacher">← Самбар руу</a></p>' : ''}<h1>Явцын тойм: ${esc(p.name)}</h1><p class="lead">${num(p.gr)}-р анги. Бусад хүүхэдтэй харьцуулах шаардлагагүй: өөрийнх нь өсөлт л чухал.</p>
  <div class="dash"><div class="dash-l"><a class="card month-c" href="#month">${monthRing(m)}<div><h3>Сарын аялал</h3><p>${paceTxt(m)}</p></div></a>
  <div class="card"><h3>Товчоор</h3><ul class="nice">
  <li>Эзэмшсэн сэдэв: <b>${mast}</b>. Энэ долоо хоногт: ${w0.mast} (өмнөх: ${w1.mast}).</li><li>Энэ долоо хоногт ${w0.days} өдөр, ${w0.done} бодлого бодсон. Анхны оролдлогоор зөв: ${w0.acc}%.</li>
  ${strong.length ? `<li>Ангийнхаа түвшинд баттай: ${strong.map(k => SN[k]).join(', ')}.</li>` : ''}${cur ? `<li>Одоо суралцаж буй: <b>${cur.t}</b> (${cur.gr}-р анги, ${SN[MP.dOf(cur.s)]}).</li>` : ''}
  ${p.stack.length ? '<li>Одоогоор доод ангийн суурь сэдвийг бэхжүүлж байна. Энэ бол хэвийн, зориуд хийж буй алхам.</li>' : ''}${p.pet && Pet.KINDS[p.pet.kind] ? `<li>Тамагочи: ${esc(p.pet.name)} (${Pet.KINDS[p.pet.kind].n}), ${Pet.stageName(Pet.fix(p.pet)).toLowerCase()}. Оноо: ★ ${fmtN(p.pts || 0)}.</li>` : ''}</ul>${r ? '<p class="sm"><a href="#result">Оношилгооны дүгнэлт</a></p>' : ''}</div>
  <div class="card"><h3>Хүүхдэд хэлж болох үг</h3><ul class="nice"><li>«Өнөөдөр юу шинээр сурсан бэ? Надад заагаад өгөөч.»</li><li>«Хэцүү байсан ч оролдсон чинь чухал.»</li><li>«Алдаагаа хаана гаргаснаа олсон уу?»</li></ul><p class="sm mut">«Чи ухаантай» гэхээсээ илүү хичээл зүтгэл, стратегийг нь онцлоорой.</p></div></div>
  <div class="dash-r"><div class="card y"><h3>Гэрт хийх нэг жижиг зүйл</h3><p>${HOME[cur ? MP.dOf(cur.s) : 'N']}</p><p class="sm mut">5–10 минут, тоглоом шиг. Дүн тавих, загнах хэрэггүй.</p></div>
  ${r ? `<div class="card"><h3>Салбар бүрийн баттай түвшин</h3><table><tbody>${MP.DKEYS.map(k => `<tr><td>${SN[k]}</td><td class="num">${r.st[k] ? (r.st[k].secure >= 3 ? r.st[k].secure + '-р анги' : '3-р ангиас доош') : '—'}</td></tr>`).join('')}</tbody></table><p class="sm mut">Оношилгоо (${day(r.t)}) ба дадлагын явцаар.</p></div>` : '<div class="card"><p>Хүүхэд оношилгоо өгөөгүй байна.</p></div>'}</div></div>
  <h2 class="sec">Цаг ба гацаа</h2><div class="card">${timeHead(p)}${timeTable(p, 15)}</div>`;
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
