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
  // Step 4: the trust model rests on these checks (admin = verified ADMIN_EMAILS account only).
  [c, j] = await call({ credential: 'x' }, T({ aud: 'OTHER-APP' })); assert.strictEqual(c, 401, 'admin e-mail with a token for another app'); assert.ok(!j.admin);
  [c, j] = await call({ credential: 'x' }, T({ email_verified: false })); assert.strictEqual(c, 401, 'admin e-mail not verified (boolean false)'); assert.ok(!j.admin);
  [c] = await call({ credential: 'x' }, T({ email_verified: undefined })); assert.strictEqual(c, 401, 'email_verified missing');
  [c, j] = await call({ credential: 'x' }, T({ email_verified: true })); assert.strictEqual(c, 200); assert.strictEqual(j.admin, true, 'boolean true is accepted');
  [c, j] = await call({ credential: 'x' }, T({ email: 'xboss@example.com' })); assert.strictEqual(c, 200); assert.strictEqual(j.admin, false, 'non-admin e-mail (no substring match)');
  [c, j] = await call({ credential: 'x' }, T({ email: 'boss@example.com.evil.io' })); assert.strictEqual(j.admin, false, 'non-admin e-mail (suffix)');
  [c] = await call({ credential: 'x' }, T({ sub: undefined })); assert.strictEqual(c, 401, 'missing sub');
  [c] = await call({ credential: 'x' }, T({ exp: undefined })); assert.strictEqual(c, 401, 'missing exp');
  [c] = await call({ credential: 'x' }, T({ iss: 'https://accounts.google.com.evil.io' })); assert.strictEqual(c, 401, 'look-alike issuer');
  [c] = await call({ credential: 'x'.repeat(4097) }, T()); assert.strictEqual(c, 400, 'oversized credential');
  [c] = await call('{not json', T()); assert.strictEqual(c, 400, 'invalid JSON string body');
  global.fetch = async () => { throw new Error('network'); }; { let code = 0; const res = { setHeader() { }, status(x) { code = x; return this; }, json() { return this; } }; await auth({ method: 'POST', body: { credential: 'x' } }, res); assert.strictEqual(code, 502, 'Google unreachable'); }
  process.env.ADMIN_EMAILS = ''; [c, j] = await call({ credential: 'x' }, T()); assert.strictEqual(j.admin, false, 'no ADMIN_EMAILS -> nobody is admin');
  delete process.env.ADMIN_EMAILS; [c, j] = await call({ credential: 'x' }, T()); assert.strictEqual(j.admin, false, 'ADMIN_EMAILS unset -> nobody is admin');
  delete process.env.GOOGLE_CLIENT_ID; [c] = await call({ credential: 'x' }, T()); assert.strictEqual(c, 503);
  // /api/config: `adm` says whether ADMIN_EMAILS names anyone, never the list itself (Step 4: Google mode needs both).
  const cfg = require('../api/config.js'), C = () => { let out = null; cfg({}, { setHeader() { }, status() { return this; }, json(j) { out = j; return this; } }); return out; };
  process.env.GOOGLE_CLIENT_ID = 'CID'; process.env.ADMIN_EMAILS = 'boss@example.com';
  j = C(); assert.strictEqual(j.gid, 'CID'); assert.strictEqual(j.adm, true); assert.ok(!JSON.stringify(j).includes('boss'), 'config never reveals admin e-mails');
  process.env.ADMIN_EMAILS = ' , ;'; assert.strictEqual(C().adm, false, 'only separators -> no admin list');
  delete process.env.ADMIN_EMAILS; assert.strictEqual(C().adm, false, 'unset -> adm false');
  delete process.env.GOOGLE_CLIENT_ID; assert.strictEqual(C().gid, null);
  console.log('API БҮГД ЗӨВ');
})().catch(e => { console.error(e); process.exit(1); });
