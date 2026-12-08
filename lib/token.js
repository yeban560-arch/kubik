/* Подписанный токен задания (HMAC-SHA256). Клиент не может его подделать или поменять в нём счётчики. */
'use strict';
const crypto = require('crypto');

function secret(){
  const s = process.env.TOKEN_SECRET;
  if (s) return s;
  if (process.env.VERCEL_ENV === 'production') throw new Error('TOKEN_SECRET не задан');
  return 'dev-only-secret';
}
const b64 = b => Buffer.from(b).toString('base64url');
const sig = body => crypto.createHmac('sha256', secret()).update(body).digest('base64url');

function sign(payload){
  const body = b64(JSON.stringify(payload));
  return body + '.' + sig(body);
}
function verify(token, maxAgeMs){
  if (typeof token !== 'string' || token.length > 2000) return null;
  const [body, s] = token.split('.');
  if (!body || !s) return null;
  const want = sig(body);
  const a = Buffer.from(s), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let p; try { p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch (e) { return null; }
  if (!p || typeof p.t !== 'number' || Date.now() - p.t > (maxAgeMs || 6 * 3600e3)) return null;
  return p;
}
module.exports = {sign, verify};
