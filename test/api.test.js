// /api/auth-ийн шалгалт: Google-ийн хариуг дуурайж (сүлжээгүй) зөв/буруу token-ийг шалгана.
const assert = require('assert');
const auth = require('../api/auth.js');
const call = async (body, info, status = 200, method = 'POST') => {
  global.fetch = async () => ({ ok: status === 200, json: async () => info });
  let code = 0, out = null; const res = { setHeader() { }, status(c) { code = c; return this; }, json(j) { out = j; return this; } };
  await auth({ method, body }, res); return [code, out];
};
const T = (o = {}) => Object.assign({ aud: 'CID', iss: 'https://accounts.google.com', email_verified: 'true', exp: String(Math.floor(Date.now() / 1000) + 600), sub: '123', email: 'Boss@Example.com', name: 'Бат' }, o);
(async () => {
  process.env.GOOGLE_CLIENT_ID = 'CID'; process.env.ADMIN_EMAILS = 'boss@example.com, other@example.com';
  let [c, j] = await call({ credential: 'x' }, T()); assert.strictEqual(c, 200); assert.strictEqual(j.admin, true); assert.strictEqual(j.email, 'boss@example.com');
  [c, j] = await call({ credential: 'x' }, T({ email: 'kid@example.com' })); assert.strictEqual(c, 200); assert.strictEqual(j.admin, false);
  [c] = await call({ credential: 'x' }, T({ aud: 'OTHER' })); assert.strictEqual(c, 401);
  [c] = await call({ credential: 'x' }, T({ email_verified: 'false' })); assert.strictEqual(c, 401);
  [c] = await call({ credential: 'x' }, T({ exp: '1' })); assert.strictEqual(c, 401);
  [c] = await call({ credential: 'x' }, T({ iss: 'evil.com' })); assert.strictEqual(c, 401);
  [c] = await call({ credential: 'x' }, {}, 400); assert.strictEqual(c, 401);
  [c] = await call({}, T()); assert.strictEqual(c, 400);
  [c] = await call({ credential: 'x' }, T(), 200, 'GET'); assert.strictEqual(c, 405);
  [c, j] = await call(JSON.stringify({ credential: 'x' }), T()); assert.strictEqual(c, 200);
  delete process.env.GOOGLE_CLIENT_ID; [c] = await call({ credential: 'x' }, T()); assert.strictEqual(c, 503);
  console.log('API БҮГД ЗӨВ');
})().catch(e => { console.error(e); process.exit(1); });
