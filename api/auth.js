// Mathlab — Google ID token-ийг сервер талд шалгана. Админ имэйлүүд кодонд биш, зөвхөн Vercel-ийн
// ADMIN_EMAILS орчны хувьсагчид (таслалаар тусгаарлана) хадгалагдана. Token, имэйлийг лог хийхгүй.
const ISS = ['accounts.google.com', 'https://accounts.google.com'];
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const cid = process.env.GOOGLE_CLIENT_ID;
  if (!cid) return res.status(503).json({ error: 'config' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  const cred = body && typeof body.credential === 'string' ? body.credential : '';
  if (!cred || cred.length > 4096) return res.status(400).json({ error: 'bad' });
  let t;
  try {
    const r = await fetch('https://oauth2.googleapis.com/tokeninfo', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ id_token: cred }).toString() });
    if (!r.ok) return res.status(401).json({ error: 'token' });
    t = await r.json();
  } catch (e) { return res.status(502).json({ error: 'google' }); }
  if (!t || t.aud !== cid || !ISS.includes(t.iss) || String(t.email_verified) !== 'true' || !(Number(t.exp) * 1000 > Date.now()) || !t.sub || !t.email)
    return res.status(401).json({ error: 'token' });
  const email = String(t.email).toLowerCase();
  const admins = String(process.env.ADMIN_EMAILS || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
  res.status(200).json({ sub: String(t.sub), email, name: String(t.name || t.given_name || '').slice(0, 40), admin: admins.includes(email) });
};
