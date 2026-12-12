/* Mathlab - Google sign-in. Renders the Google Identity Services button and sends the ID token to /api/auth, which
   checks it with Google (audience, issuer, expiry, verified e-mail) and says whether the e-mail is in ADMIN_EMAILS.
   That check is the only thing the server does: roles and all data stay on this device (see E.sessRole in engine.js).
   Without a server or client id (Claude artifact, local server) the button is hidden and PIN sign-in is used. */
(function () {
'use strict';
const GA = globalThis.MP.GA = {};
let cfg = null, lib = null, onCred = null, inited = false;
/* GA.on: null until /api/config answered, then true = Google mode (admin only through a verified ADMIN_EMAILS account;
   needs a client id AND a non-empty admin list, `adm`) or false = PIN rules. Google mode is sticky on this device: once
   seen, a failed config fetch (offline) keeps it on instead of bringing the PIN-admin path back; only an answered config
   without client id or admin list turns it off. GKEY is a separate, additive localStorage key ('1' or absent). */
GA.on = null;
const GKEY = 'mathchin.v1.gmode';
const sticky = v => { try { if (v === undefined) return localStorage.getItem(GKEY) === '1'; if (v) localStorage.setItem(GKEY, '1'); else localStorage.removeItem(GKEY); } catch (e) { } return false; };
GA.cfg = () => cfg || (cfg = fetch('api/config', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(new Error('config'))).then(j => {
  const ok = !!(j && typeof j.gid === 'string' && j.gid); GA.on = ok && j.adm === true; sticky(GA.on); return ok ? j : null;
}, () => { GA.on = sticky(); return null; }));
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
/* Draws a Google button in el. cb(err, {sub,email,name,admin}); the caller decides what to keep (students: sub only). Returns true when drawn. */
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
