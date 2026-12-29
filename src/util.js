export class Oops extends Error {
  constructor(status, code, message, extra) { super(message); Object.assign(this, { status, code, extra }); }
}
export const json = (o, status = 200, headers = {}) =>
  Response.json(o, { status, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff', ...headers } });
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
export const randomId = (bytes = 16) => b64(crypto.getRandomValues(new Uint8Array(bytes)));
export const isId = (s, len = 22) => typeof s === 'string' && s.length === len && /^[\w-]+$/.test(s);
const te = new TextEncoder();
export const sha = async (s) => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s))));
export async function hmac(secret, s) {
  const k = await crypto.subtle.importKey('raw', te.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(new Uint8Array(await crypto.subtle.sign('HMAC', k, te.encode(s))));
}
export async function same(a, b) { // constant time, whatever the lengths
  const [x, y] = await Promise.all([sha('cmp' + a), sha('cmp' + b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
export async function readJson(req, max = 24000) {
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) throw new Oops(415, 'type', 'Unexpected request.');
  if (+(req.headers.get('content-length') || 0) > max) throw new Oops(413, 'size', 'That is too much text.');
  const t = await req.text();
  if (t.length > max) throw new Oops(413, 'size', 'That is too much text.');
  let o;
  try { o = JSON.parse(t); } catch { /* below */ }
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Oops(400, 'json', 'Unexpected request.');
  return o;
}
// Counts per visitor for a short window. The address is hashed with a changing salt and removed hourly.
export async function limit(env, req, what, max, seconds) {
  const now = Date.now(), slot = Math.floor(now / 864e5);
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const k = what + ':' + (await hmac(`${env.ADMIN_KEY || 'dev'}:${slot}`, ip)).slice(0, 20);
  const r = await env.DB.prepare(`INSERT INTO hits (k, n, until) VALUES (?1, 1, ?2)
    ON CONFLICT (k) DO UPDATE SET n = CASE WHEN until < ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until < ?3 THEN ?2 ELSE until END RETURNING n`)
    .bind(k, now + seconds * 1000, now).first();
  if (r.n > max) throw new Oops(429, 'slow', 'Too many tries. Please wait a few minutes and try again.');
}
export async function count(env, name) {
  const day = new Date().toISOString().slice(0, 10);
  await env.DB.prepare('INSERT INTO events (day, name, n) VALUES (?1, ?2, 1) ON CONFLICT (day, name) DO UPDATE SET n = n + 1').bind(day, name).run();
}
export async function settings(env) {
  const { results } = await env.DB.prepare('SELECT k, v FROM settings').all();
  return Object.fromEntries(results.map((r) => [r.k, r.v]));
}
// Real time everywhere. Only an environment with TEST_CLOCK=on can shift it, from the admin page.
export const clock = (env, set) => Date.now() + (env.TEST_CLOCK === 'on' ? Number(set.test_offset) || 0 : 0);
