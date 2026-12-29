import { OCCASIONS } from './occasions.js';
import { DEMO } from './demo.js';
import { page } from './html.js';
import { isZone, localToUtc, nextMidnight } from './time.js';

const ACTIVE = 'new-year-2027';
const send = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

function demoPage(req, url) {
  const occ = OCCASIONS[ACTIVE];
  const now = Date.now();
  const tz = isZone(req.cf?.timezone) ? req.cf.timezone : 'Europe/Istanbul';
  let opensAt = localToUtc(occ.opens, tz);
  if (opensAt <= now) opensAt = nextMidnight(now, tz); // after the day itself, keep the sample counting
  const theme = occ.themes[url.searchParams.get('theme')] || occ.themes[DEMO.theme];
  return page({
    title: 'Sample: ' + occ.text.preview,
    origin: url.origin,
    og: { title: occ.text.preview, description: occ.text.previewSub },
    theme,
    css: ['/reveal.css'],
    script: '/reveal-page.js',
    boot: {
      demo: true, name: DEMO.name, remainingMs: opensAt - now, text: occ.text,
      art: { emblem: occ.emblem, burst: occ.burst, tune: occ.tune, bursts: theme.bursts },
      contentUrl: '/api/demo',
    },
    body: '<main id="app"></main><noscript><p>Please turn on JavaScript to see this page.</p></noscript>',
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
    if (url.pathname === '/demo') return demoPage(req, url);
    if (url.pathname === '/api/demo') return send({ open: true, message: DEMO.message, from: DEMO.from, photos: DEMO.photos });
    if (url.pathname === '/') return Response.redirect(url.origin + '/demo', 302); // until the front page exists
    return new Response('Not found', { status: 404 });
  },
};
