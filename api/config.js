// Mathlab — нийтийн тохиргоо: Google нэвтрэлтийн Client ID (нууц биш). Vercel-ийн GOOGLE_CLIENT_ID орчны хувьсагчаас уншина.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  // adm: whether ADMIN_EMAILS names anyone (never the list itself). Without it Google cannot make an admin, so the app
  // keeps the PIN rules for admin while Google sign-in still works for students and teachers.
  const adm = String(process.env.ADMIN_EMAILS || '').split(/[\s,;]+/).some(x => x.includes('@'));
  res.status(200).json({ gid: process.env.GOOGLE_CLIENT_ID || null, adm });
};
