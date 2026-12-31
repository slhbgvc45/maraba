// Run against `npm run dev` with test/mock-gumroad.mjs: npm test
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
const B = process.env.BASE || 'http://localhost:8787', RUN = randomBytes(4).toString('hex').toUpperCase();
let cookie = '';
const call = async (method, path, body, headers = {}) => {
  const bin = body instanceof Uint8Array;
  const r = await fetch(B + path, { method, redirect: 'manual', headers: { origin: B, cookie, 'cf-connecting-ip': '10.' + [0, 0, 0].map(() => Math.floor(Math.random() * 250)).join('.'), ...(body && !bin ? { 'content-type': 'application/json' } : {}), ...headers }, body: body ? (bin ? body : JSON.stringify(body)) : undefined });
  const buf = Buffer.from(await r.arrayBuffer());
  let d; try { d = JSON.parse(buf); } catch { d = null; }
  return { s: r.status, d, buf, h: r.headers, text: buf.toString() };
};
const key = (t = 'GOOD0000') => `${t}-${RUN}-${randomBytes(4).toString('hex').toUpperCase()}`;
const tok = () => randomBytes(32).toString('base64url');
// smallest useful JPEG: SOI, EXIF with a marker word, SOF0 8x8, SOS, data, EOI
const jpeg = (secret = 'GPSSECRET') => { const seg = (m, b) => Buffer.concat([Buffer.from([0xff, m, (b.length + 2) >> 8, (b.length + 2) & 255]), b]); return new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe1, Buffer.from('Exif\0\0' + secret)), seg(0xfe, Buffer.from('comment ' + secret)), seg(0xdb, Buffer.alloc(65, 1)), seg(0xc0, Buffer.from([8, 0, 8, 0, 8, 1, 1, 0x11, 0])), seg(0xda, Buffer.from([1, 1, 0, 0, 63, 0])), Buffer.alloc(150, 0x55), Buffer.from([0xff, 0xd9])])); };
const setClock = (to) => call('POST', '/api/admin/clock', to ? { to } : {});
const put = (t, b = jpeg()) => call('PUT', '/api/photo', b, { 'content-type': 'image/jpeg', 'x-token': t });
const MSG = 'SECRETMESSAGE <img src=x onerror=alert(1)> </script>', FROM = 'SECRETSENDER';
async function make(o = {}, k = key()) {
  const st = await call('POST', '/api/start', { key: k });
  assert.equal(st.s, 200, st.text);
  const ph = await put(st.d.draft);
  assert.equal(ph.s, 200, ph.text);
  const body = { key: k, draft: st.d.draft, edit: tok(), name: 'Emma', from: FROM, message: MSG, theme: 'rose', city: 'Istanbul', tz: 'Europe/Istanbul', photos: [ph.d.id], permission: true, confirmTime: true, ...o };
  const r = await call('POST', '/api/publish', body);
  return { r, body, id: r.d?.link?.split('/').pop() };
}
before(async () => {
  const l = await call('POST', '/api/admin/login', { key: 'local-test-password-1' });
  assert.equal(l.s, 200, l.text);
  cookie = l.h.get('set-cookie').split(';')[0];
  assert.equal((await call('POST', '/api/admin/settings', { gumroad_product_id: 'test-product-id==', gumroad_url: 'https://example.gumroad.com/l/test', contact_email: 'hello@example.com' })).s, 200);
  await setClock(Date.parse('2026-12-30T12:00:00Z'));
});

for (const [city, tz, utc] of [['Istanbul', 'Europe/Istanbul', '2026-12-31T21:00:00Z'], ['Cairo', 'Africa/Cairo', '2026-12-31T22:00:00Z'], ['New York', 'America/New_York', '2027-01-01T05:00:00Z']]) {
  test(`midnight in ${city} is ${utc}; sealed before, open after`, async () => {
    await setClock(Date.parse('2026-12-30T12:00:00Z'));
    const { r, id, body } = await make({ city, tz });
    assert.equal(r.s, 200, r.text);
    const T = Date.parse(utc);
    await setClock(T - 4000);
    for (const p of [`/p/${id}`, `/api/p/${id}/content`, `/api/p/${id}/time`, `/api/p/${id}/photo/${body.photos[0]}`]) {
      const x = await call('GET', p, null, { 'x-midnight': '1' });
      for (const w of ['SECRETMESSAGE', FROM, body.photos[0], '/photo/']) assert.ok(!x.text.includes(w), `${p} leaks ${w}`);
      if (p.includes('/photo/')) assert.equal(x.s, 403);
      if (p.startsWith('/p/')) { assert.match(x.h.get('x-robots-tag'), /noindex/); assert.ok(!/og:[^>]*Emma/.test(x.text)); }
    }
    const c = await call('GET', `/api/p/${id}/content`);
    assert.equal(c.d.open, false);
    assert.ok(c.d.remainingMs > 0 && c.d.remainingMs <= 4000, String(c.d.remainingMs));
    // a phone that claims another time changes nothing
    assert.equal((await call('GET', `/api/p/${id}/content?now=1999999999999`, null, { date: 'Fri, 01 Jan 2028 00:00:00 GMT' })).d.open, false);
    await setClock(T + 200);
    const o = await call('GET', `/api/p/${id}/content`);
    assert.equal(o.d.open, true);
    assert.equal(o.d.message, MSG);
    const ph = await call('GET', o.d.photos[0], null, { 'x-midnight': '1' });
    assert.equal(ph.s, 200);
    assert.ok(!ph.text.includes('GPSSECRET'), 'metadata survived');
    assert.equal((await call('GET', o.d.photos[0])).s, 403, 'bare photo address');
    const html = (await call('GET', `/p/${id}`)).text;
    assert.ok(!html.includes('SECRETMESSAGE'));
  });
}
test('keys: wrong, refunded, disputed, down, reused, raced', async () => {
  await setClock(Date.parse('2026-12-30T12:00:00Z'));
  const start = (k) => call('POST', '/api/start', { key: k });
  for (const [k, s] of [[key('WRONG000'), 404], ['', 400], ['!!', 400], [key('REFUNDED'), 403], [key('CHARGEBK'), 403], [key('DISPUTED'), 403], [key('DOWN0000'), 503], ['MID-AAAA-AAAA-AAAA', 404]]) { const r = await start(k); assert.equal(r.s, s, k + r.text); assert.ok(r.d.error.length > 20); }
  const k = key(), a = await make({}, k);
  assert.equal(a.r.s, 200);
  const again = await call('POST', '/api/publish', a.body); // same browser retrying after a lost answer
  assert.equal(again.d.link, a.r.d.link);
  for (const v of [k, k.toLowerCase(), ` ${k} `, k.replaceAll('-', '')]) assert.equal((await start(v)).s, 409, v);
  assert.equal((await call('POST', '/api/publish', { ...a.body, edit: tok() })).s, 401);
});
test('two publishes at the same moment make one page', async () => {
  const k = key();
  const d = [], ids = [];
  for (let i = 0; i < 2; i++) { d.push((await call('POST', '/api/start', { key: k })).d.draft); ids.push((await put(d[i])).d.id); }
  const rs = await Promise.all([0, 1].map((i) => call('POST', '/api/publish', { key: k, draft: d[i], edit: tok(), name: 'A', from: 'B', message: 'C', theme: 'rose', city: 'Cairo', tz: 'Africa/Cairo', photos: [ids[i]], permission: true, confirmTime: true })));
  assert.deepEqual(rs.map((r) => r.s).sort(), [200, 409]);
});
test('one-time code from admin works once; admin is closed to others', async () => {
  const { d } = await call('POST', '/api/admin/codes', { n: 1, note: 't' });
  assert.equal((await make({}, d.codes[0])).r.s, 200);
  assert.equal((await call('POST', '/api/start', { key: d.codes[0] })).s, 409);
  const c = cookie; cookie = '';
  assert.equal((await call('GET', '/api/admin/state')).s, 401);
  assert.equal((await call('POST', '/api/admin/codes', { n: 1 })).s, 401);
  cookie = '__Host-midnight=9999999999999.forged';
  assert.equal((await call('GET', '/api/admin/state')).s, 401);
  cookie = c;
  assert.equal((await call('POST', '/api/admin/codes', { n: 1 }, { origin: 'https://evil.example' })).s, 403);
});
test('form rules', async () => {
  const st = (await call('POST', '/api/start', { key: key() })).d.draft;
  assert.equal((await put(st, new Uint8Array(Buffer.from('<svg onload=alert(1)>'.repeat(20))))).s, 415);
  assert.equal((await put(st, new Uint8Array(1.6e6))).s, 413);
  assert.equal((await put(tok())).s, 401);
  for (const o of [{ message: 'x'.repeat(1001) }, { message: ' ' }, { tz: 'Mars/Base' }, { permission: false }, { confirmTime: false }, { photos: [] }, { theme: '__proto__' }, { photos: [randomBytes(16).toString('base64url')] }]) assert.equal((await make(o)).r.s, 400, JSON.stringify(o).slice(0, 50));
  assert.equal((await make({ message: '🎉'.repeat(1000) })).r.s, 200);
});
test('midnight already passed: warned, then opens at once', async () => {
  await setClock(Date.parse('2026-12-31T21:30:00Z'));
  assert.equal((await make()).r.d.code, 'past');
  const { r, id } = await make({ openNow: true });
  assert.equal(r.s, 200);
  assert.equal((await call('GET', `/api/p/${id}/content`)).d.open, true);
  await setClock(Date.parse('2026-12-30T12:00:00Z'));
});
test('edit link: works until opening, then not; other tokens never', async () => {
  const { body, id } = await make(), h = { 'x-token': body.edit, 'x-midnight': '1' };
  const g = await call('GET', '/api/edit', null, h);
  assert.equal(g.d.message, MSG);
  assert.equal((await call('GET', '/api/edit/photo/' + body.photos[0], null, h)).s, 200);
  assert.equal((await call('GET', '/api/edit', null, { 'x-token': tok() })).s, 404);
  const p2 = (await put(body.edit)).d.id;
  assert.equal((await call('POST', '/api/edit', { ...body, name: 'Mia', photos: [p2], city: 'New York', tz: 'America/New_York' }, h)).s, 200);
  await setClock(Date.parse('2026-12-31T22:00:00Z')); // Istanbul has passed, New York has not
  assert.equal((await call('GET', `/api/p/${id}/content`)).d.open, false);
  await setClock(Date.parse('2027-01-01T05:00:01Z'));
  assert.equal((await call('GET', '/api/edit', null, h)).s, 403);
  assert.equal((await call('POST', '/api/edit', body, h)).s, 403);
  assert.equal((await put(body.edit)).s, 401);
  await setClock(Date.parse('2026-12-30T12:00:00Z'));
});
test('report, close, reopen, delete after 30 days', async () => {
  const { r, id, body } = await make();
  assert.equal((await call('POST', '/api/report', { page: r.d.link, reason: 'photo', details: '<b>x</b>' })).s, 200);
  await call('POST', '/api/admin/page', { page: r.d.link, closed: true });
  assert.equal((await call('GET', `/p/${id}`)).s, 410);
  await setClock(Date.parse('2027-01-02T00:00:00Z'));
  assert.equal((await call('GET', `/api/p/${id}/content`)).s, 410);
  await call('POST', '/api/admin/page', { page: r.d.link, closed: false });
  const ph = `/api/p/${id}/photo/${body.photos[0]}`;
  assert.equal((await call('GET', ph, null, { 'x-midnight': '1' })).s, 200);
  await setClock(Date.parse('2027-01-31T22:00:00Z'));
  assert.equal((await call('GET', `/p/${id}`)).s, 404, 'gone even before the clean-up runs');
  assert.ok((await call('POST', '/api/admin/clean', {})).d.deleted > 0);
  await setClock(Date.parse('2027-01-02T00:00:00Z'));
  assert.equal((await call('GET', ph, null, { 'x-midnight': '1' })).s, 404);
  await setClock(Date.parse('2026-12-30T12:00:00Z'));
  assert.equal((await call('POST', '/api/start', { key: body.key })).s, 409, 'the key stays used');
});
test('occasion can be switched from admin without code', async () => {
  await call('POST', '/api/admin/settings', { occasion: 'valentines-2027' });
  const { id, r } = await make();
  assert.equal(r.s, 200, r.text);
  await setClock(Date.parse('2027-02-13T20:59:58Z'));
  assert.equal((await call('GET', `/api/p/${id}/content`)).d.open, false);
  await setClock(Date.parse('2027-02-13T21:00:00Z'));
  assert.equal((await call('GET', `/api/p/${id}/content`)).d.open, true);
  assert.match((await call('GET', `/p/${id}`)).text, /Valentine/);
  await call('POST', '/api/admin/settings', { occasion: 'new-year-2027' });
  assert.equal((await call('POST', '/api/admin/settings', { custom_occasion: '{"id":"x","opens":"soon"}' })).s, 400);
  await setClock();
});
test('front and legal pages: settings show up, escaped; no buy link until there is a product', async () => {
  const h = await call('GET', '/');
  assert.equal(h.s, 200);
  assert.match(h.text, /data-ev="buy_click" href="https:\/\/example\.gumroad\.com\/l\/test"/);
  assert.ok(!/\{\{/.test(h.text));
  for (const p of ['/privacy', '/terms', '/refunds']) { const r = await call('GET', p); assert.equal(r.s, 200); assert.match(r.text, /mailto:hello@example\.com/); assert.ok(!/\{\{/.test(r.text)); }
  await call('POST', '/api/admin/settings', { gumroad_url: '', contact_email: '', occasion: 'valentines-2027' });
  const v = (await call('GET', '/')).text;
  assert.match(v, /On sale soon/); assert.ok(!v.includes('buy_click')); assert.match(v, /shots\/valentines-2027-1/);
  assert.equal((await call('POST', '/api/admin/settings', { gumroad_url: 'javascript:alert(1)' })).s, 400);
  await call('POST', '/api/admin/settings', { gumroad_url: 'https://example.gumroad.com/l/test', contact_email: 'hello@example.com', occasion: 'new-year-2027' });
  const before = (await call('GET', '/api/admin/state')).d.events.find((e) => e.name === 'buy_click')?.n || 0;
  await call('POST', '/api/e', { e: 'buy_click' }); await call('POST', '/api/e', { e: 'made_up' });
  await new Promise((r) => setTimeout(r, 200));
  const ev = (await call('GET', '/api/admin/state')).d.events;
  assert.equal(ev.find((e) => e.name === 'buy_click').n, before + 1); assert.ok(!ev.some((e) => e.name === 'made_up'));
});
test('selling by hand: the buy button opens the contact page and no page mentions Gumroad', async () => {
  await call('POST', '/api/admin/settings', { gumroad_url: '', gumroad_product_id: '', contact_url: 'https://www.instagram.com/example.shop/' });
  try {
    for (const p of ['/', '/privacy', '/terms', '/refunds', '/create']) { const r = await call('GET', p); assert.equal(r.s, 200); assert.ok(!/gumroad/i.test(r.text), p); assert.ok(!/\{\{/.test(r.text), p); assert.match(r.text, /href="https:\/\/www\.instagram\.com\/example\.shop\/"/, p); }
    assert.match((await call('GET', '/refunds')).text, /@example\.shop on Instagram/);
    const k = await call('POST', '/api/start', { key: 'AAAA-BBBB-CCCC' });
    assert.equal(k.s, 404); assert.match(k.d.error, /code/); assert.ok(!/gumroad/i.test(k.d.error));
    assert.equal((await call('POST', '/api/admin/settings', { contact_url: 'javascript:alert(1)' })).s, 400);
    const { codes } = (await call('POST', '/api/admin/codes', { n: 1, note: 'by hand' })).d;
    assert.equal((await call('POST', '/api/start', { key: codes[0] })).s, 200);
  } finally { await call('POST', '/api/admin/settings', { gumroad_url: 'https://example.gumroad.com/l/test', gumroad_product_id: 'test-product-id==', contact_url: '' }); }
});
