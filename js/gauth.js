/* Mathlab — Gmail (Google)-ээр нэвтрэх. Google Identity Services товчийг зурж, авсан ID token-ийг
   /api/auth руу илгээж сервер талд шалгуулна. Сервер/Client ID байхгүй үед (жишээ нь Claude artifact,
   локал сервер) товч харагдахгүй, PIN нэвтрэлт хэвээр ажиллана. */
(function () {
'use strict';
const GA = globalThis.MP.GA = {};
let cfg = null, lib = null, onCred = null, inited = false;
GA.cfg = () => cfg || (cfg = fetch('api/config', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => j && j.gid ? j : null).catch(() => null));
const load = () => lib || (lib = new Promise((ok, no) => {
  if (globalThis.google && google.accounts && google.accounts.id) return ok();
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => ok(); s.onerror = () => { lib = null; no(new Error('gsi')); }; document.head.append(s);
}));
async function verify(credential) {
  const r = await fetch('api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ credential }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'auth');
  return j; // { sub, email, name, admin }
}
/* el дотор Google товч зурна. cb(err, {sub,email,name,admin}). Амжилттай зурвал true. */
GA.mount = async (el, cb, text) => {
  const c = await GA.cfg(); if (!c || !el || !el.isConnected) return false;
  try { await load(); } catch (e) { return false; }
  onCred = cb;
  if (!inited) {
    google.accounts.id.initialize({ client_id: c.gid, ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true,
      callback: async r => { const f = onCred; try { f && f(null, await verify(r.credential)); } catch (e) { f && f(e); } } });
    inited = true;
  }
  google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill', text: text || 'continue_with', locale: 'mn', width: Math.max(200, Math.min(360, el.clientWidth || 300)) });
  return true;
};
GA.out = () => { try { globalThis.google && google.accounts && google.accounts.id.disableAutoSelect(); } catch (e) { } };
})();
