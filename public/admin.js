import { api, copy, el, field } from '/ui.js';
const app = document.getElementById('app');
const A = (p, b) => api('/api/admin/' + p, b);
const btn = (t, fn, cls = 'btn small') => { const b = el('button', { type: 'button', className: cls }, t); b.onclick = async () => { b.disabled = true; try { await fn(b); } catch (x) { note(x.message, true); } b.disabled = false; }; return b; };
const bar = el('p', { className: 'alert', role: 'status', hidden: true });
const note = (t, bad) => { bar.textContent = t; bar.hidden = !t; bar.classList.toggle('good', !bad); if (t) bar.scrollIntoView({ block: 'center' }); };
const date = (ms) => new Date(ms).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const box = (title, ...kids) => el('section', { className: 'sheet' }, el('h2', {}, title), kids);

function login() {
  const k = el('input', { type: 'password', autocomplete: 'current-password' });
  const f = el('form', { className: 'sheet' }, field('pw', 'Admin password', k), el('button', { className: 'btn' }, 'Sign in'));
  f.onsubmit = async (e) => { e.preventDefault(); try { await A('login', { key: k.value }); note(''); main(); } catch (x) { note(x.message, true); } };
  app.replaceChildren(el('h1', {}, 'Admin'), bar, f);
}
async function main() {
  let s;
  try { s = await A('state'); } catch (x) { login(); if (x.code !== 'login') note(x.message, true); return; }
  const ev = Object.fromEntries(s.events.map((e) => [e.name, e]));
  const names = { home_view: 'Saw the front page', demo_play: 'Watched the demo', buy_click: 'Clicked buy', page_made: 'Made a page', page_opened: 'Page opened', make_one: 'Clicked “Make one”' };
  const stats = el('table', {}, el('tr', {}, ['', 'Today (UTC)', 'All'].map((t) => el('th', {}, t))), Object.entries(names).map(([k, t]) => el('tr', {}, el('td', {}, t), el('td', {}, String(ev[k]?.today || 0)), el('td', {}, String(ev[k]?.n || 0)))));

  const n = el('input', { type: 'number', min: 1, max: 20, value: '1' }), why = el('input', { type: 'text', maxLength: 80 }), out = el('div', { className: 'codes' });
  const codes = box('One-time codes', el('p', { className: 'hint' }, 'A code works like a license key: one code, one page. It is shown once, so copy it now.'), field('n', 'How many', n), field('why', 'Note for yourself', why),
    btn('Create codes', async () => { const r = await A('codes', { n: +n.value, note: why.value }); out.replaceChildren(...r.codes.map((c) => { const b = el('button', { type: 'button', className: 'code' }, c); b.onclick = () => copy(c, b); return b; })); }), out,
    s.codes.length ? el('table', {}, s.codes.map((c) => el('tr', {}, el('td', {}, c.hint), el('td', {}, c.note || 'No note'), el('td', {}, c.used ? 'Used ' + date(c.used) : 'Not used')))) : null);

  const pg = el('input', { type: 'text', autocomplete: 'off' });
  const set = async (page, closed) => { await A('page', { page, closed }); note(closed ? 'Page closed.' : 'Page reopened.'); };
  const pages = box('Close a page', el('p', { className: 'hint' }, `${s.pages.n} pages, ${s.pages.closed || 0} closed.`), field('pg', 'Link of the page', pg), el('div', { className: 'btns' }, btn('Close it', () => set(pg.value, true)), btn('Reopen it', () => set(pg.value, false), 'btn small ghost')));
  const reports = box('Reports', s.reports.length ? s.reports.map((r) => el('div', { className: 'rep' }, el('p', {}, el('b', {}, r.reason), ' ', date(r.at), r.closed ? ' (closed)' : ''), el('p', {}, r.details || 'No details'), el('p', {}, el('code', {}, r.page)),
    el('div', { className: 'btns' }, btn('Close page', () => set(r.page, true)), btn('Done', async () => { await A('report', { id: r.id }); main(); }, 'btn small ghost')))) : el('p', {}, 'No open reports.'));

  const f = {}, S = s.settings;
  const inp = (k, label, hint, ph) => { f[k] = el('input', { type: 'text', value: S[k] || '', placeholder: ph || '', autocomplete: 'off' }); return field(k, label, f[k], hint); };
  f.occasion = el('select', {}, s.occasions.map((o) => el('option', { value: o, selected: o === (S.occasion || s.occasions[0]) }, o)));
  f.custom_occasion = el('textarea', { rows: 6, value: S.custom_occasion || '', spellcheck: false });
  const settings = box('Settings', inp('gumroad_url', 'Gumroad product link'), inp('gumroad_product_id', 'Gumroad product ID', 'On the product’s content page in Gumroad, inside the license key block.'), inp('price', 'Price shown', '', '$9.99'), inp('contact_url', 'Contact page shown on the site', 'For example an Instagram profile. Without a Gumroad link, the buy button opens this.'), inp('contact_email', 'Contact email shown on the site'),
    field('occasion', 'Occasion for new pages', f.occasion), field('custom_occasion', 'Custom occasion (JSON, optional)', f.custom_occasion, 'Only what differs: {"id":"easter","opens":"2027-03-28T00:00","text":{"greeting":"Happy Easter, {name}"}}'),
    btn('Save settings', async () => { if (f.custom_occasion.value !== (S.custom_occasion || '')) await A('settings', { custom_occasion: f.custom_occasion.value }); await A('settings', Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'custom_occasion').map(([k, i]) => [k, i.value]))); await main(); note('Saved.'); }));

  let test = '';
  if (s.testClock) {
    const at = el('input', { type: 'text', value: new Date(s.now).toISOString().slice(0, 19) + 'Z' });
    const jump = async (tz) => { const w = await api('/api/when?tz=' + tz); await A('clock', { to: w.opensAt - 40e3 }); main(); };
    test = box('Test clock', el('p', { className: 'hint' }, `This is the test site. Its clock says ${new Date(s.now).toUTCString()}.`), field('at', 'Set the time (UTC)', at),
      el('div', { className: 'btns' }, btn('Set', async () => { await A('clock', { to: Date.parse(at.value) }); main(); }), btn('Real time', async () => { await A('clock', {}); main(); }, 'btn small ghost'), ['Europe/Istanbul', 'Africa/Cairo', 'America/New_York'].map((z) => btn('40 s before midnight, ' + z.split('/')[1].replace('_', ' '), () => jump(z), 'btn small ghost'))));
  }
  app.replaceChildren(el('h1', {}, 'Admin'), bar, box('Numbers', stats), codes, reports, pages, settings, test);
}
main();
