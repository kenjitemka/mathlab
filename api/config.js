// Mathlab — нийтийн тохиргоо: Google нэвтрэлтийн Client ID (нууц биш). Vercel-ийн GOOGLE_CLIENT_ID орчны хувьсагчаас уншина.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json({ gid: process.env.GOOGLE_CLIENT_ID || null });
};
