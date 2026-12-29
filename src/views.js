// Front page and legal pages. Their words live in public/text; {{x}} is escaped, {{{x}}} is markup built here.
import { esc, page } from './html.js';

export const LEGAL = { '/privacy': 'Privacy', '/terms': 'Terms', '/refunds': 'Refunds' };
export const foot = (mail, home) => `<footer class="foot site"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/refunds">Refunds</a><a href="/report">Report a page</a>${mail ? `<a href="mailto:${esc(mail)}">Contact</a>` : ''}${home ? '' : '<a href="/">Front page</a>'}</footer>`;
const HOME = {
  homeTitle: 'Send a page that opens at midnight',
  homeLead: 'Write to someone you love, add your photos, and send them a sealed link. It opens when midnight reaches their city.',
  howTitle: 'What they will see',
  step1: 'You send the link now. They see their name, a countdown and an envelope they cannot open.',
  step2: 'Midnight comes in their city, the sky fills with fireworks and the seal breaks.',
  lastTitle: 'Make theirs before midnight',
};
export async function view(env, url, set, occ, theme, path) {
  const home = path === '/', price = set.price || '$9.99', mail = set.contact_email;
  const file = await env.ASSETS.fetch(new URL(`/text/${home ? 'home' : path.slice(1)}.txt`, url));
  if (!file.ok) throw new Error('text file ' + file.status);
  const shot = (n, alt) => occ.shots ? `<img src="/shots/${esc(occ.id)}-${n}.webp" width="390" height="780" alt="${alt}"${n > 1 ? ' loading="lazy"' : ''}>` : '';
  const raw = {
    buy: set.gumroad_url ? `<a class="btn" data-ev="buy_click" href="${esc(set.gumroad_url)}">Get yours, ${esc(price)}</a>` : `<span class="btn soon">On sale soon, ${esc(price)}</span>`,
    contact: mail ? `Write to <a href="mailto:${esc(mail)}">${esc(mail)}</a>.` : 'Our contact address will be here before sales open.',
    shot1: shot(1, 'A sealed envelope under a countdown'), shot2: shot(2, 'Fireworks and a greeting with the name'), shot3: shot(3, 'A photo coming out of the envelope'),
  };
  const words = { ...HOME, payNote: 'You pay on Gumroad and get a license key by email. One key makes one page.', ...occ.text };
  const body = (await file.text()).replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => raw[k] ?? '').replace(/\{\{(\w+)\}\}/g, (_, k) => esc(words[k] ?? ''));
  return page({
    origin: url.origin, theme, css: ['/reveal.css', '/site.css'], title: home ? words.homeTitle : LEGAL[path], description: home ? words.homeLead : '',
    index: env.TEST_CLOCK !== 'on', og: { title: words.homeTitle, description: words.homeLead },
    script: home ? '/home.js' : '', boot: home ? { emblem: occ.emblem } : null, body: body + foot(mail, home),
  });
}
