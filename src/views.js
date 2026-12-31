// Front page and legal pages. Their words live in public/text; {{x}} is escaped, {{{x}}} is markup built here.
import { esc, page } from './html.js';

export const LEGAL = { '/privacy': 'Privacy', '/terms': 'Terms', '/refunds': 'Refunds' };
// Gumroad when its link is set. Otherwise a sale is a message to the seller, who answers with a one-time code.
export function sale(set) {
  const mail = set.contact_email, url = set.contact_url;
  const insta = /^https:\/\/(?:www\.)?instagram\.com\/([\w.]+)/.exec(url || '');
  const to = url ? { href: url, label: insta ? `@${insta[1]} on Instagram` : new URL(url).hostname.replace(/^www\./, '') + new URL(url).pathname.replace(/\/$/, '') } : mail ? { href: 'mailto:' + mail, label: mail } : null;
  return { mode: set.gumroad_url ? 'gumroad' : to ? 'manual' : 'closed', buy: set.gumroad_url || to?.href || '', to };
}
export const foot = (to, home) => `<footer class="foot site"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/refunds">Refunds</a><a href="/report">Report a page</a>${to ? `<a href="${esc(to.href)}">Contact</a>` : ''}${home ? '' : '<a href="/">Front page</a>'}</footer>`;
const HOME = {
  homeTitle: 'Send a page that opens at midnight',
  homeLead: 'Write to someone you love, add your photos, and send them a sealed link. It opens when midnight reaches their city.',
  howTitle: 'What they will see',
  step1: 'You send the link now. They see their name, a countdown and an envelope they cannot open.',
  step2: 'Midnight comes in their city, the sky fills with fireworks and the seal breaks.',
  lastTitle: 'Make theirs before midnight',
};
const GUMROAD = {
  key: 'license key',
  payNote: 'You pay on Gumroad and get a license key by email. One key makes one page.',
  privacyPay: 'Gumroad sells the license keys and handles your payment. We never see your card. We send your key to Gumroad to check that it is valid, and we store a scrambled form of it so that it cannot be used twice.',
  privacySale: 'Gumroad handles sales.',
  refundAsk: 'Write to us with the email address you used on Gumroad.',
  refundWay: 'Refunds go back through Gumroad to the way you paid. A refunded key can no longer make a page.',
};
const MANUAL = {
  key: 'code',
  payNote: 'Send us a message. We tell you how to pay, then send you a code. One code makes one page.',
  privacyPay: 'You pay us directly, outside this site, and we send you a code. This site never asks for your card. We store a scrambled form of the code so that it cannot be used twice.',
  privacySale: 'If you message us through another service, that service handles those messages.',
  refundAsk: 'Write to us in the same conversation where you got your code.',
  refundWay: 'Refunds go back the way you paid. A refunded code can no longer make a page.',
};
export async function view(env, url, set, occ, theme, path) {
  const home = path === '/', price = set.price || '$9.99', { mode, buy, to } = sale(set), gum = mode === 'gumroad';
  const file = await env.ASSETS.fetch(new URL(`/text/${home ? 'home' : path.slice(1)}.txt`, url));
  if (!file.ok) throw new Error('text file ' + file.status);
  const shot = (n, alt) => occ.shots ? `<img src="/shots/${esc(occ.id)}-${n}.webp" width="390" height="780" alt="${alt}"${n > 1 ? ' loading="lazy"' : ''}>` : '';
  const raw = {
    buy: buy ? `<a class="btn" data-ev="buy_click" href="${esc(buy)}">Get yours, ${esc(price)}</a>` : `<span class="btn soon">On sale soon, ${esc(price)}</span>`,
    contact: to ? `Write to <a href="${esc(to.href)}">${esc(to.label)}</a>.` : 'Our contact address will be here before sales open.',
    shot1: shot(1, 'A sealed envelope under a countdown'), shot2: shot(2, 'Fireworks and a greeting with the name'), shot3: shot(3, 'A photo coming out of the envelope'),
  };
  const words = { ...HOME, ...(gum ? GUMROAD : MANUAL), ...occ.text };
  const body = (await file.text()).replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => raw[k] ?? '').replace(/\{\{(\w+)\}\}/g, (_, k) => esc(words[k] ?? ''));
  return page({
    origin: url.origin, theme, css: ['/reveal.css', '/site.css'], title: home ? words.homeTitle : LEGAL[path], description: home ? words.homeLead : '',
    index: env.TEST_CLOCK !== 'on', og: { title: words.homeTitle, description: words.homeLead },
    script: home ? '/home.js' : '', boot: home ? { emblem: occ.emblem } : null, body: body + foot(to, home),
  });
}
