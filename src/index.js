import { activeOccasion, allOccasions } from './occasions.js';
import { DEMO } from './demo.js';
import { page } from './html.js';
import { isZone, localToUtc, nextMidnight } from './time.js';
import { Oops, clock, count, isId, json, limit, readJson, settings } from './util.js';
import { cleanUp, loadPage, makeApi, pageApi } from './pages.js';
import { adminApi } from './admin.js';
import { LEGAL, foot, sale, view } from './views.js';

const NOJS = '<noscript><p class="noscript">Please turn on JavaScript to see this page.</p></noscript>';
const art = (occ, theme) => ({ emblem: occ.emblem, burst: occ.burst, tune: occ.tune, bursts: theme.bursts });
const first = (occ) => Object.values(occ.themes)[0];
const EVENTS = new Set(['home_view', 'demo_play', 'buy_click', 'make_one']);

function shell(url, occ, theme, o) { // countdown and envelope, for the sample and for real pages
  return page({
    origin: url.origin, theme, css: ['/reveal.css'], script: '/reveal-page.js', body: '<main id="app"></main>' + NOJS,
    title: o.title || occ.text.preview, og: { title: occ.text.preview, description: occ.text.previewSub },
    boot: { text: occ.text, art: art(occ, theme), ...o.boot },
  });
}
const site = (url, occ, o) => page({ origin: url.origin, theme: first(occ), css: ['/reveal.css', '/site.css'], og: { title: occ.text.preview, description: occ.text.previewSub }, ...o });
const sorry = (url, occ, status, h, p) => {
  const r = site(url, occ, { title: h, body: `<main class="wrap narrow"><h1>${h}</h1><p class="lead">${p}</p></main>` });
  return new Response(r.body, { status, headers: r.headers });
};

function demo(req, url, occ, now) {
  const tz = isZone(req.cf?.timezone) ? req.cf.timezone : 'Europe/Istanbul';
  let opensAt = localToUtc(occ.opens, tz);
  if (opensAt <= now) opensAt = nextMidnight(now, tz); // after the day itself, keep the sample counting
  const theme = occ.themes[url.searchParams.get('theme')] || first(occ);
  return shell(url, occ, theme, {
    title: 'Sample: ' + occ.text.preview,
    boot: { demo: true, name: DEMO.name, remainingMs: opensAt - now, contentUrl: '/api/demo', links: { make: '/', report: '/report' } },
  });
}

async function route(req, env, ctx) {
  const url = new URL(req.url), path = url.pathname, get = req.method === 'GET' || req.method === 'HEAD';
  if (!get) {
    const from = req.headers.get('origin');
    if (from !== url.origin) throw new Oops(403, 'origin', 'Unexpected request.');
  }
  if (path === '/api/demo' && get) return json({ open: true, message: DEMO.message, from: DEMO.from, photos: DEMO.photos });
  if (path === '/api/e' && req.method === 'POST') {
    const { e } = await readJson(req, 200);
    if (EVENTS.has(e)) { await limit(env, req, 'e', 60, 600); ctx.waitUntil(count(env, e)); }
    return json({});
  }

  const set = await settings(env), occasions = allOccasions(set), occ = activeOccasion(set, occasions), now = clock(env, set);

  if (path.startsWith('/api/admin/')) return adminApi(env, req, url, set, occasions);
  if (path.startsWith('/api/p/') && get) return pageApi(env, req, ctx, path.slice(7).split('/'), now);
  if (path === '/api/report' && req.method === 'POST') {
    await limit(env, req, 'report', 5, 3600);
    const o = await readJson(req, 4000);
    const id = /([\w-]{22})\/?$/.exec(String(o.page || '').trim())?.[1];
    if (!id) throw new Oops(400, 'form', 'Paste the full link of the page.');
    if (!['photo', 'harass', 'illegal', 'other'].includes(o.reason)) throw new Oops(400, 'form', 'Choose a reason.');
    await env.DB.prepare('INSERT INTO reports (page, reason, details, at) VALUES (?,?,?,?)').bind(id, o.reason, String(o.details || '').slice(0, 500), Date.now()).run();
    return json({ ok: true });
  }
  if (path.startsWith('/api/')) return makeApi(env, req, ctx, url, set, occ, occasions, now);
  if (!get) throw new Oops(405, 'method', 'Unexpected request.');

  if (path === '/demo') return demo(req, url, occ, now);
  if (path === '/' || Object.hasOwn(LEGAL, path)) return view(env, url, set, occ, first(occ), path);
  if (path.startsWith('/p/')) {
    const id = path.slice(3).replace(/\/$/, '');
    const { gone, page: p, left } = await loadPage(env, id, now);
    if (gone === 410) return sorry(url, occ, 410, 'This page is closed', 'It is no longer available.');
    if (gone) return sorry(url, occ, 404, 'Nothing here', 'The link may be missing a letter, or the page has been deleted. Pages are removed 30 days after they open.');
    const o = occasions[p.occasion] || occ, theme = o.themes[p.theme] || first(o);
    // The name and the time are all a sealed page ever carries.
    return shell(url, o, theme, { boot: { name: p.name, open: left <= 0, remainingMs: Math.max(0, left), contentUrl: `/api/p/${p.id}/content`, timeUrl: `/api/p/${p.id}/time`, links: { make: '/', report: '/report?page=' + p.id } } });
  }
  const themes = Object.fromEntries(Object.entries(occ.themes).map(([k, t]) => [k, t]));
  const make = { themes, text: occ.text, art: { emblem: occ.emblem, burst: occ.burst, tune: occ.tune }, opens: occ.opens, buy: sale(set).buy, gum: !!set.gumroad_url, price: set.price || '$9.99' };
  if (path === '/create' || path === '/edit') return site(url, occ, { title: path === '/edit' ? 'Edit your page' : 'Make a page', script: '/create.js', body: '<main id="app" class="wrap"></main><div id="preview" hidden></div>' + foot(sale(set).to) + NOJS, boot: { ...make, edit: path === '/edit' } });
  if (path === '/report') return site(url, occ, { title: 'Report a page', script: '/report.js', body: '<main id="app" class="wrap narrow"></main>' + foot(sale(set).to) + NOJS, boot: { page: isId(url.searchParams.get('page')) ? `${url.origin}/p/${url.searchParams.get('page')}` : '' } });
  if (path === '/admin') return site(url, occ, { title: 'Admin', script: '/admin.js', body: '<main id="app" class="wrap"></main>', boot: {} });
  return sorry(url, occ, 404, 'Nothing here', 'Check the link and try again.');
}

export default {
  async fetch(req, env, ctx) {
    try { return await route(req, env, ctx); } catch (e) {
      if (e instanceof Oops) return json({ error: e.message, code: e.code }, e.status);
      console.error('unexpected', e?.message); // never the request: it may hold a key or a message
      return json({ error: 'Something went wrong on our side. Please try again.', code: 'server' }, 500);
    }
  },
  async scheduled(_, env) { await cleanUp(env, clock(env, await settings(env))); },
};
