import { Oops, clock, hmac, json, limit, readJson, same } from './util.js';
import { hashKey, newCode } from './keys.js';
import { cleanUp } from './pages.js';
import { checkOccasion } from './occasions.js';

const COOKIE = '__Host-midnight';
const ready = (env) => typeof env.ADMIN_KEY === 'string' && env.ADMIN_KEY.length >= 12;
export async function signedIn(env, req) {
  if (!ready(env)) return false;
  const c = new RegExp(`(?:^|; )${COOKIE}=(\\d+)\\.([\\w-]+)`).exec(req.headers.get('cookie') || '');
  return !!c && +c[1] > Date.now() && same(c[2], await hmac(env.ADMIN_KEY, 'admin:' + c[1]));
}
const PUBLIC = { gumroad_url: /^https:\/\/([\w-]+\.)?gumroad\.com\/\S+$/, gumroad_product_id: /^[\w=+/-]{6,60}$/, contact_url: /^https:\/\/[^\s<>"]+\.[^\s<>"]+$/, contact_email: /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/, price: /^[^<>]{1,12}$/, occasion: /^[\w-]{1,40}$/ };

export async function adminApi(env, req, url, set, occasions) {
  const at = `${req.method} ${url.pathname.slice(11)}`;
  if (!ready(env)) throw new Oops(503, 'setup', 'The ADMIN_KEY secret is not set in Cloudflare yet (at least 12 characters).');
  if (at === 'POST login') {
    await limit(env, req, 'login', 6, 900);
    const { key } = await readJson(req);
    if (!await same(String(key || ''), env.ADMIN_KEY)) throw new Oops(401, 'login', 'Wrong password.');
    const until = Date.now() + 12 * 36e5;
    return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=${until}.${await hmac(env.ADMIN_KEY, 'admin:' + until)}; Path=/; Max-Age=43200; HttpOnly; Secure; SameSite=Strict` });
  }
  if (!await signedIn(env, req)) throw new Oops(401, 'login', 'Please sign in.');
  if (at === 'GET state') {
    const [codes, reports, events, pages] = await env.DB.batch([
      env.DB.prepare('SELECT c.hint, c.note, c.created_at, u.at AS used FROM codes c LEFT JOIN used_keys u ON u.key_hash = c.hash ORDER BY c.created_at DESC LIMIT 100'),
      env.DB.prepare('SELECT r.*, p.closed FROM reports r LEFT JOIN pages p ON p.id = r.page WHERE r.done = 0 ORDER BY r.at DESC LIMIT 100'),
      env.DB.prepare('SELECT name, SUM(n) AS n, SUM(CASE WHEN day = date() THEN n ELSE 0 END) AS today FROM events GROUP BY name'),
      env.DB.prepare('SELECT COUNT(*) AS n, SUM(closed) AS closed FROM pages'),
    ]);
    return json({ codes: codes.results, reports: reports.results, events: events.results, pages: pages.results[0], occasions: Object.keys(occasions), settings: set, testClock: env.TEST_CLOCK === 'on', now: clock(env, set) });
  }
  const o = req.method === 'POST' ? await readJson(req) : {};
  if (at === 'POST codes') {
    const n = Math.min(20, Math.max(1, Math.floor(+o.n) || 1)), note = String(o.note || '').slice(0, 80), codes = Array.from({ length: n }, newCode);
    await env.DB.batch(await Promise.all(codes.map(async (c) => env.DB.prepare('INSERT INTO codes (hash, hint, note, created_at) VALUES (?,?,?,?)').bind(await hashKey(c), '…' + c.slice(-4), note, Date.now()))));
    return json({ codes });
  }
  if (at === 'POST page') { // close or reopen, by link or code
    const id = /([\w-]{22})\/?$/.exec(String(o.page || '').trim())?.[1];
    const r = id && await env.DB.prepare('UPDATE pages SET closed = ? WHERE id = ?').bind(o.closed ? 1 : 0, id).run();
    if (!r?.meta.changes) throw new Oops(404, 'none', 'No page with that link.');
    return json({ ok: true });
  }
  if (at === 'POST report') { await env.DB.prepare('UPDATE reports SET done = 1 WHERE id = ?').bind(+o.id || 0).run(); return json({ ok: true }); }
  if (at === 'POST settings') {
    const put = [];
    for (const [k, v] of Object.entries(o)) {
      if (typeof v !== 'string') continue;
      const s = v.trim();
      if (k === 'custom_occasion') { if (s) { const bad = checkOccasion(s); if (bad) throw new Oops(400, 'form', 'Occasion: ' + bad); } } else {
        if (!PUBLIC[k]) continue;
        if (s && !PUBLIC[k].test(s)) throw new Oops(400, 'form', `"${k}" does not look right.`);
        if (k === 'occasion' && s && !occasions[s]) throw new Oops(400, 'form', 'Unknown occasion.');
      }
      put.push(env.DB.prepare('INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = ?2').bind(k, s));
    }
    if (put.length) await env.DB.batch(put);
    return json({ ok: true });
  }
  if (env.TEST_CLOCK === 'on') {
    if (at === 'POST clock') { // {to: ms} or {} for real time
      const off = o.to ? Math.round(+o.to - Date.now()) : 0;
      if (!Number.isFinite(off)) throw new Oops(400, 'form', 'Bad time.');
      await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('test_offset', ?1) ON CONFLICT (k) DO UPDATE SET v = ?1").bind(String(off)).run();
      return json({ ok: true, now: Date.now() + off });
    }
    if (at === 'POST clean') return json({ deleted: await cleanUp(env, clock(env, set)) });
  }
  throw new Oops(404, 'none', 'Not found.');
}
