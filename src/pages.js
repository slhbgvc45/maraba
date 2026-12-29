import { Oops, clock, count, isId, json, limit, randomId, readJson, sha } from './util.js';
import { checkKey, hashKey } from './keys.js';
import { cleanJpeg } from './jpeg.js';
import { isZone, localToUtc } from './time.js';

export const DAY = 864e5, KEEP = 30 * DAY;
const get = (env, id) => env.DB.prepare('SELECT * FROM pages WHERE id = ?').bind(id).first();
const byEdit = async (env, token) => isId(token, 43) ? env.DB.prepare('SELECT * FROM pages WHERE edit_hash = ?').bind(await sha(token)).first() : null;
const link = (url, id) => `${url.origin}/p/${id}`;

export async function loadPage(env, id, now) {
  const p = isId(id) ? await get(env, id) : null;
  if (!p || now >= p.delete_at) return { gone: 404 };
  return p.closed ? { gone: 410 } : { page: p, left: p.opens_at - now };
}

/* ---------- the recipient ---------- */
export async function pageApi(env, req, ctx, parts, now) {
  const { gone, page, left } = await loadPage(env, parts[0], now);
  if (gone) throw new Oops(gone, 'gone', 'This page is not available.');
  if (parts[1] === 'time') return json({ remainingMs: Math.max(0, left) });
  if (left > 0) { // sealed: nothing about the content leaves the server
    if (parts[1] === 'content') return json({ open: false, remainingMs: left });
    throw new Oops(403, 'sealed', 'Not yet.');
  }
  const photos = JSON.parse(page.photos);
  if (parts[1] === 'content') {
    if (!page.opened) ctx.waitUntil(env.DB.prepare('UPDATE pages SET opened = 1 WHERE id = ? AND opened = 0').bind(page.id).run().then((r) => r.meta.changes && count(env, 'page_opened')));
    return json({ open: true, message: page.message, from: page.sender, photos: photos.map((id) => `/api/p/${page.id}/photo/${id}`) });
  }
  if (parts[1] === 'photo' && photos.includes(parts[2])) return photo(env, req, parts[2]);
  throw new Oops(404, 'none', 'Not found.');
}
async function photo(env, req, id) {
  // Only the page's own script may ask, so an address pasted elsewhere shows nothing.
  if (req.headers.get('x-midnight') !== '1') throw new Oops(403, 'direct', 'Not available.');
  const body = await env.PHOTOS.get('photo:' + id, 'stream');
  if (!body) throw new Oops(404, 'none', 'Not found.');
  return new Response(body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-disposition': 'inline', 'cross-origin-resource-policy': 'same-origin' } });
}

/* ---------- the sender ---------- */
const text = (v, max, label) => {
  const s = typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim() : '';
  if (!s) throw new Oops(400, 'form', `${label} is missing.`);
  if ([...s].length > max) throw new Oops(400, 'form', `${label} can be up to ${max} characters.`);
  return s;
};
export function when(occ, tz, now) {
  if (!isZone(tz)) throw new Oops(400, 'form', 'Choose their city from the list.');
  const opensAt = localToUtc(occ.opens, tz);
  return { opensAt, remainingMs: opensAt - now, past: opensAt <= now };
}
function readForm(o, occ, now) {
  const f = {
    name: text(o.name, 40, 'Their name').replace(/\n/g, ' '), sender: text(o.from, 40, 'Your name').replace(/\n/g, ' '),
    message: text(o.message, 1000, 'Your message'), city: text(o.city, 60, 'Their city').replace(/\n/g, ' '), tz: o.tz, theme: o.theme, photos: o.photos,
  };
  if (!Object.hasOwn(occ.themes, f.theme)) throw new Oops(400, 'form', 'Choose one of the three looks.');
  if (!Array.isArray(f.photos) || f.photos.length < 1 || f.photos.length > 5 || new Set(f.photos).size !== f.photos.length || !f.photos.every((x) => isId(x))) throw new Oops(400, 'form', 'Add between one and five photos.');
  if (o.permission !== true) throw new Oops(400, 'form', 'Please confirm that you have permission to use these photos.');
  const w = when(occ, f.tz, now);
  if (w.past && o.openNow !== true) throw new Oops(409, 'past', `Midnight has already passed in ${f.city}. You can open the page right away instead.`);
  if (!w.past && o.confirmTime !== true) throw new Oops(400, 'form', 'Please confirm the opening time.');
  f.opensAt = w.past ? now : w.opensAt;
  return f;
}
async function own(env, photos, owner, pageId) {
  const { results } = await env.DB.prepare(`SELECT id FROM photos WHERE id IN (${photos.map(() => '?').join()}) AND (owner = ? OR page_id = ?)`).bind(...photos, owner, pageId || '-').all();
  if (results.length !== photos.length) throw new Oops(400, 'photos', 'A photo did not arrive. Please try again.');
}
const drop = async (env, ids) => { for (const id of ids) await env.PHOTOS.delete('photo:' + id); if (ids.length) await env.DB.batch(ids.map((id) => env.DB.prepare('DELETE FROM photos WHERE id = ?').bind(id))); };

export async function makeApi(env, req, ctx, url, set, occ, occasions, now) {
  const at = `${req.method} ${url.pathname}`;
  if (at === 'GET /api/when') return json(when(occ, url.searchParams.get('tz'), now));

  if (at === 'POST /api/start') {
    await limit(env, req, 'key', 12, 600);
    const { key } = await readJson(req);
    await checkKey(env, set, key);
    const draft = randomId(32);
    await env.DB.prepare('INSERT INTO drafts (token_hash, created_at) VALUES (?, ?)').bind(await sha(draft), Date.now()).run();
    return json({ draft });
  }

  if (at === 'PUT /api/photo') { // allowed with a fresh draft, or with the edit token of a page still sealed
    await limit(env, req, 'photo', 60, 600);
    const token = req.headers.get('x-token') || '';
    if (!isId(token, 43)) throw new Oops(401, 'draft', 'Please enter your key again.');
    const owner = await sha(token);
    const draft = await env.DB.prepare('SELECT 1 AS y FROM drafts WHERE token_hash = ? AND created_at > ?').bind(owner, Date.now() - DAY).first();
    if (!draft) { const p = await byEdit(env, token); if (!p || p.closed || now >= p.opens_at) throw new Oops(401, 'draft', 'Please enter your key again.'); }
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM photos WHERE owner = ?').bind(owner).first();
    if (n >= 30) throw new Oops(429, 'slow', 'Too many photos were uploaded for this page.');
    if ((req.headers.get('content-type') || '') !== 'image/jpeg') throw new Oops(415, 'photo', 'That file is not a photo we can use.');
    if (+(req.headers.get('content-length') || 0) > 1.5e6) throw new Oops(413, 'photo', 'That photo is too large.');
    const raw = await req.arrayBuffer();
    if (raw.byteLength > 1.5e6) throw new Oops(413, 'photo', 'That photo is too large.');
    const clean = cleanJpeg(raw);
    if (!clean) throw new Oops(415, 'photo', 'That file is not a photo we can use.');
    const id = randomId();
    await env.DB.prepare('INSERT INTO photos (id, owner, created_at) VALUES (?, ?, ?)').bind(id, owner, Date.now()).run();
    // KV removes it by itself even if the hourly clean-up never runs.
    const ttl = Math.max(DAY, localToUtc(occ.opens, 'Etc/GMT+12') - Date.now() + KEEP + 2 * DAY) / 1000;
    await env.PHOTOS.put('photo:' + id, clean, { expirationTtl: Math.ceil(ttl) });
    return json({ id });
  }

  if (at === 'POST /api/publish') {
    await limit(env, req, 'publish', 15, 600);
    const o = await readJson(req);
    if (!isId(o.draft, 43) || !isId(o.edit, 43)) throw new Oops(401, 'draft', 'Please enter your key again.');
    const editHash = await sha(o.edit), hash = await hashKey(String(o.key || ''));
    // The first answer may have been lost on a weak connection: give the same page back.
    const again = await env.DB.prepare('SELECT p.id FROM used_keys u JOIN pages p ON p.id = u.page_id WHERE u.key_hash = ? AND p.edit_hash = ?').bind(hash, editHash).first();
    if (again) return json({ link: link(url, again.id) });
    const owner = await sha(o.draft);
    if (!await env.DB.prepare('SELECT 1 AS y FROM drafts WHERE token_hash = ? AND created_at > ?').bind(owner, Date.now() - DAY).first()) throw new Oops(401, 'draft', 'Please enter your key again.');
    const f = readForm(o, occ, now);
    await checkKey(env, set, o.key); // asked again here: it may have been refunded or used meanwhile
    await own(env, f.photos, owner);
    const id = randomId();
    try { // one transaction: the key's primary key makes a second page impossible
      await env.DB.batch([
        env.DB.prepare('INSERT INTO used_keys (key_hash, page_id, at) VALUES (?, ?, ?)').bind(hash, id, Date.now()),
        env.DB.prepare('INSERT INTO pages (id, edit_hash, occasion, theme, name, sender, message, photos, tz, city, opens_at, delete_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
          .bind(id, editHash, occ.id, f.theme, f.name, f.sender, f.message, JSON.stringify(f.photos), f.tz, f.city, f.opensAt, f.opensAt + KEEP, now),
        ...f.photos.map((x) => env.DB.prepare('UPDATE photos SET page_id = ? WHERE id = ?').bind(id, x)),
        env.DB.prepare('DELETE FROM drafts WHERE token_hash = ?').bind(owner),
      ]);
    } catch (e) {
      if (/UNIQUE/i.test(e.message)) throw new Oops(409, 'used', 'This key has already made its page. One key makes one page.');
      throw e;
    }
    ctx.waitUntil(count(env, 'page_made'));
    return json({ link: link(url, id) });
  }

  if (url.pathname.startsWith('/api/edit')) {
    await limit(env, req, 'edit', 90, 600);
    const p = await byEdit(env, req.headers.get('x-token'));
    if (!p || p.closed || now >= p.delete_at) throw new Oops(404, 'gone', 'This edit link does not work. Check that you copied all of it.');
    if (now >= p.opens_at) throw new Oops(403, 'opened', 'This page has already opened, so it can no longer be changed.');
    const mine = occasions[p.occasion] || occ;
    const old = JSON.parse(p.photos);
    if (at === 'GET /api/edit') return json({ name: p.name, from: p.sender, message: p.message, theme: p.theme, tz: p.tz, city: p.city, photos: old, link: link(url, p.id) });
    const m = /^\/api\/edit\/photo\/([\w-]{22})$/.exec(url.pathname);
    if (m && req.method === 'GET' && old.includes(m[1])) return photo(env, req, m[1]);
    if (at === 'POST /api/edit') {
      const f = readForm(await readJson(req), mine, now);
      await own(env, f.photos, p.edit_hash, p.id);
      const r = await env.DB.batch([
        env.DB.prepare('UPDATE pages SET name=?, sender=?, message=?, theme=?, tz=?, city=?, photos=?, opens_at=?, delete_at=? WHERE id=? AND opens_at > ?')
          .bind(f.name, f.sender, f.message, f.theme, f.tz, f.city, JSON.stringify(f.photos), f.opensAt, f.opensAt + KEEP, p.id, now),
        ...f.photos.map((x) => env.DB.prepare('UPDATE photos SET page_id = ? WHERE id = ?').bind(p.id, x)),
      ]);
      if (!r[0].meta.changes) throw new Oops(403, 'opened', 'This page has already opened, so it can no longer be changed.');
      ctx.waitUntil(drop(env, old.filter((x) => !f.photos.includes(x))));
      return json({ link: link(url, p.id) });
    }
  }
  throw new Oops(404, 'none', 'Not found.');
}

/* ---------- hourly clean-up ---------- */
export async function cleanUp(env, now) {
  const real = Date.now();
  const { results } = await env.DB.prepare('SELECT id FROM pages WHERE delete_at <= ? LIMIT 60').bind(now).all();
  for (const p of results) {
    const ph = await env.DB.prepare('SELECT id FROM photos WHERE page_id = ?').bind(p.id).all();
    await drop(env, ph.results.map((x) => x.id));
    await env.DB.prepare('DELETE FROM pages WHERE id = ?').bind(p.id).run();
  }
  const orphan = await env.DB.prepare('SELECT id FROM photos WHERE page_id IS NULL AND created_at < ? LIMIT 200').bind(real - DAY).all();
  await drop(env, orphan.results.map((x) => x.id));
  await env.DB.batch([
    env.DB.prepare('DELETE FROM drafts WHERE created_at < ?').bind(real - DAY),
    env.DB.prepare('DELETE FROM hits WHERE until < ?').bind(real),
    env.DB.prepare('DELETE FROM reports WHERE at < ?').bind(real - 90 * DAY),
  ]);
  return results.length;
}
