import { api, boot, copy, el, field } from '/ui.js';
import { find } from '/cities.js';
import { mountReveal } from '/reveal.js';

const app = document.getElementById('app'), overlay = document.getElementById('preview');
const MAX = 1000, SIDE = 1600, STORE = 'midnight-draft', DONE = 'midnight-done';
const token = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const load = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } };
const keep = (s, k, v) => { try { v ? s.setItem(k, JSON.stringify(v)) : s.removeItem(k); } catch { /* private mode */ } };
const editToken = boot.edit ? location.hash.slice(1) : '';
const state = { key: '', draft: '', edit: '', name: '', from: '', message: '', city: '', tz: '', theme: Object.keys(boot.themes)[0], photos: [], when: null, ...(boot.edit ? {} : load(sessionStorage, STORE)) };
state.photos = [];
state.when = null;
const save = () => { if (!boot.edit) { const { photos, when, ...rest } = state; keep(sessionStorage, STORE, rest); } };
const size = (s) => [...s.trim()].length;
const say = (box, message) => { box.textContent = message || ''; box.hidden = !message; if (message) box.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
const alertBox = () => el('p', { className: 'alert', role: 'alert', hidden: true });

/* ---------- photos: shrink here, so the original and its location data never leave the phone ---------- */
const isHeic = async (f) => /hei[cf]/i.test(f.type + f.name) || /ftyp(hei|hev|mif1|msf1)/.test(await f.slice(0, 16).text());
async function shrink(file) {
  const heic = await isHeic(file), src = URL.createObjectURL(file), img = new Image();
  try {
    img.src = src;
    await img.decode();
    const k = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = el('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) });
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    let blob;
    for (const q of [0.84, 0.72, 0.58]) { blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (blob && blob.size < 7e5) break; }
    c.width = 0;
    if (!blob) throw new Error();
    return blob;
  } catch {
    throw new Error(heic
      ? `“${file.name}” is an iPhone HEIC photo and this browser cannot read it. Open this page in Safari on the iPhone, or save the photo as JPG first.`
      : `“${file.name}” could not be read. Please use a JPG, PNG or WebP photo.`);
  } finally { URL.revokeObjectURL(src); }
}

/* ---------- step 1: the key ---------- */
function keyStep(note) {
  const err = alertBox();
  const input = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, required: true, maxLength: 80, value: state.key });
  const go = el('button', { className: 'btn', type: 'submit' }, 'Continue');
  const form = el('form', { className: 'sheet', noValidate: true }, field('key', boot.gum ? 'License key' : 'Your code', input, boot.gum ? 'It is on your Gumroad receipt. One key makes one page.' : 'It starts with MID. One code makes one page.'), err, go,
    boot.buy ? el('p', { className: 'hint' }, 'No key yet? ', el('a', { href: boot.buy, rel: 'noopener', 'data-ev': 'buy_click' }, `Get yours, ${boot.price}`)) : null);
  form.onsubmit = async (e) => {
    e.preventDefault();
    say(err);
    go.disabled = true;
    try {
      const { draft } = await api('/api/start', { key: input.value });
      if (state.key !== input.value.trim() || !state.edit) state.edit = token();
      Object.assign(state, { key: input.value.trim(), draft });
      save();
      formStep();
    } catch (x) { say(err, x.message); }
    go.disabled = false;
  };
  const done = load(localStorage, DONE);
  app.replaceChildren(el('h1', {}, 'Make a page that opens at midnight'),
    el('p', { className: 'lead' }, 'Write to someone, add your photos, and send them a sealed link.'), form,
    done?.link ? el('p', { className: 'after' }, `You made a page for ${done.name} on this device. `, el('button', { className: 'text', type: 'button', onclick: () => doneStep(done) }, 'Show its links')) : '');
  if (note) say(err, note);
}

/* ---------- step 2: the form ---------- */
function formStep() {
  const err = alertBox();
  const input = (k, o = {}) => el('input', { type: 'text', value: state[k], maxLength: 40, autocomplete: 'off', required: true, oninput: (e) => { state[k] = e.target.value; save(); }, ...o });
  const left = el('span', { className: 'count' });
  const msg = el('textarea', { rows: 9, value: state.message, required: true, dir: 'auto', oninput: () => { state.message = msg.value; paint(); save(); } });
  const paint = () => { const n = size(msg.value); left.textContent = `${n} of ${MAX}`; left.classList.toggle('over', n > MAX); };
  paint();

  // photos
  const grid = el('div', { className: 'photos' }), perr = alertBox();
  const pick = el('input', { type: 'file', id: 'photos', multiple: true, accept: 'image/jpeg,image/png,image/webp', className: 'sr' });
  const add = el('label', { className: 'add', htmlFor: 'photos' });
  function paintPhotos() {
    grid.replaceChildren(...state.photos.map((p, i) => el('figure', {}, el('img', { src: p.url, alt: `Photo ${i + 1}` }),
      el('button', { type: 'button', className: 'x', ariaLabel: `Remove photo ${i + 1}`, onclick: () => { state.photos.splice(i, 1); paintPhotos(); } }, '×'),
      i ? el('button', { type: 'button', className: 'up', ariaLabel: `Show photo ${i + 1} earlier`, onclick: () => { state.photos.splice(i - 1, 0, ...state.photos.splice(i, 1)); paintPhotos(); } }, '←') : null)),
    ...(state.photos.length < 5 ? [add] : []));
    add.replaceChildren(el('b', {}, '+'), state.photos.length ? 'Add another' : 'Add photos');
  }
  pick.onchange = async () => {
    say(perr);
    const files = [...pick.files], bad = [];
    pick.value = '';
    add.classList.add('busy');
    for (const f of files) {
      if (state.photos.length >= 5) { bad.push('Five photos is the most a page can hold.'); break; }
      try { const blob = await shrink(f); state.photos.push({ blob, url: URL.createObjectURL(blob) }); paintPhotos(); } catch (x) { bad.push(x.message); }
    }
    add.classList.remove('busy');
    if (bad.length) say(perr, bad.join(' '));
  };
  paintPhotos();

  // city
  const opts = el('ul', { className: 'cities', hidden: true }), timeBox = el('div', { className: 'time', hidden: true });
  const city = input('city', { maxLength: 60, value: state.city, oninput: () => {
    state.city = city.value; state.tz = ''; state.when = null; timeBox.hidden = true; save();
    const list = find(city.value);
    opts.replaceChildren(...list.map((c) => el('li', {}, el('button', { type: 'button', onclick: () => choose(c.city, c.tz) }, el('b', {}, c.city), ' ' + c.country))),
      ...(city.value.trim().length > 1 && !list.length ? [el('li', { className: 'none' }, 'Not found. Try the largest city near them.')] : []));
    opts.hidden = !opts.children.length;
  } });
  const okTime = el('input', { type: 'checkbox', id: 'okTime' }), okLabel = el('label', { htmlFor: 'okTime' });
  async function choose(name, tz) {
    Object.assign(state, { city: name, tz });
    city.value = name;
    opts.hidden = true;
    okTime.checked = false;
    save();
    try { state.when = await api('/api/when?tz=' + encodeURIComponent(tz)); } catch (x) { timeBox.hidden = false; timeBox.replaceChildren(el('p', {}, x.message), el('button', { type: 'button', className: 'text', onclick: () => choose(name, tz) }, 'Try again')); return; }
    const w = state.when, hour = boot.opens.slice(11);
    timeBox.className = w.past ? 'time past' : 'time';
    if (w.past) {
      timeBox.replaceChildren(el('p', { className: 'big' }, `Midnight has already passed in ${name}`), el('p', {}, 'The page can open right away instead. They will see the envelope and can open it as soon as they get your link.'), el('div', { className: 'check' }, okTime, okLabel));
      okLabel.textContent = 'Open it right away';
    } else {
      const day = (zone) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' }).format(w.opensAt);
      const mine = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', weekday: 'long', day: 'numeric', month: 'long' }).format(w.opensAt);
      timeBox.replaceChildren(el('p', { className: 'big' }, `Opens at ${hour} in ${name}`), el('p', {}, `As ${day(tz)} begins there. For you that is ${mine}.`), el('div', { className: 'check' }, okTime, okLabel));
      okLabel.textContent = 'Yes, that is the right time';
    }
    timeBox.hidden = false;
  }
  if (state.tz) choose(state.city, state.tz);

  // look
  const looks = el('div', { className: 'looks' }, Object.entries(boot.themes).map(([id, t]) => {
    const r = el('input', { type: 'radio', name: 'theme', id: 't-' + id, value: id, checked: state.theme === id, onchange: () => { state.theme = id; save(); } });
    const sw = el('span', { className: 'sw' }, el('i'), el('i'), el('i'));
    [t.before.bg, t.paper, t.after.bg].forEach((c, i) => { sw.children[i].style.background = c; });
    return el('div', {}, r, el('label', { htmlFor: 't-' + id }, sw, t.label));
  }));
  const perm = el('input', { type: 'checkbox', id: 'perm' });

  const form = el('form', { className: 'sheet', noValidate: true },
    field('name', 'Their name', input('name', { dir: 'auto' }), 'They see this before midnight.'),
    field('from', 'Your name', input('from', { dir: 'auto' }), 'Hidden until the page opens.'),
    field('message', el('span', { className: 'row' }, 'Your message', left), msg),
    el('div', { className: 'field' }, el('span', { className: 'label' }, 'One to five photos'), el('p', { className: 'hint' }, 'JPG, PNG or WebP. They appear in this order. Photos are made smaller on your device and location data is removed.'), pick, grid, perr),
    el('div', { className: 'field combo' }, el('label', { htmlFor: 'city' }, 'Which city will they be in at midnight?'), city, opts, timeBox),
    el('fieldset', { className: 'field' }, el('legend', {}, 'The look'), looks),
    el('div', { className: 'check' }, perm, el('label', { htmlFor: 'perm' }, 'I have permission to use these photos')),
    err, el('button', { className: 'btn', type: 'submit' }, 'See the preview'),
    el('p', { className: 'hint' }, 'By making a page you agree to the ', el('a', { href: '/terms', target: '_blank' }, 'terms'), '. Read how we handle your words and photos in ', el('a', { href: '/privacy', target: '_blank' }, 'privacy'), '.'));
  city.id = 'city';
  form.onsubmit = (e) => {
    e.preventDefault();
    const n = size(state.message);
    const bad = !state.name.trim() ? ['Add their name.', 'name'] : !state.from.trim() ? ['Add your name.', 'from'] : !n ? ['Write your message.', 'message'] : n > MAX ? [`Your message is ${n - MAX} characters too long.`, 'message']
      : !state.photos.length ? ['Add at least one photo.', 'photos'] : !state.tz || !state.when ? ['Choose their city from the list.', 'city'] : !okTime.checked ? ['Please confirm the opening time.', 'okTime'] : !perm.checked ? ['Please confirm that you have permission to use these photos.', 'perm'] : null;
    if (bad) { say(err, bad[0]); document.getElementById(bad[1])?.focus({ preventScroll: true }); return; }
    say(err);
    preview();
  };
  form.addEventListener('input', () => { err.hidden = true; });
  app.replaceChildren(el('h1', {}, boot.edit ? `Edit ${state.name}’s page` : 'Write your page'), el('p', { className: 'lead' }, boot.edit ? 'You can change anything until it opens.' : 'Nothing is sent until you have seen the preview.'), form);
  scrollTo(0, 0);
}

/* ---------- step 3: preview and publish ---------- */
function preview() {
  const t = boot.themes[state.theme], root = el('div'), err = alertBox();
  const paint = (v) => { for (const [k, c] of Object.entries(v)) overlay.style.setProperty('--' + k, c); };
  paint({ ...t.before, flood: t.after.bg, paper: t.paper, fold: t.fold, liner: t.liner, seal: t.seal, sealInk: t.sealInk });
  const back = el('button', { type: 'button', className: 'ghost' }, 'Back');
  const ok = el('button', { type: 'button', className: 'solid' }, boot.edit ? 'Save changes' : 'Looks good, make it');
  overlay.replaceChildren(el('div', { className: 'pbar' }, err, el('div', {}, back, ok)), root);
  overlay.hidden = false;
  document.body.classList.add('locked');
  const show = mountReveal(root, {
    demo: true, tag: 'Preview', name: state.name.trim(), remainingMs: Math.max(3600e3, state.when.remainingMs), text: boot.text, art: { ...boot.art, bursts: t.bursts },
    scroller: overlay, onLit: (on) => paint(on ? t.after : t.before),
    getContent: async () => ({ open: true, message: state.message.trim(), from: state.from.trim(), photos: state.photos.map((p) => p.url) }),
  });
  const close = () => { show.destroy(); overlay.hidden = true; overlay.replaceChildren(); document.body.classList.remove('locked'); };
  back.onclick = close;
  ok.onclick = async () => {
    say(err);
    ok.disabled = back.disabled = true;
    const label = ok.textContent;
    try {
      const todo = state.photos.filter((p) => !p.id);
      for (const [i, p] of todo.entries()) {
        ok.textContent = `Sending photo ${i + 1} of ${todo.length}`;
        for (let n = 0; ; n++) {
          try { p.id = (await api('/api/photo', p.blob, { method: 'PUT', headers: { 'content-type': 'image/jpeg', 'x-token': boot.edit ? editToken : state.draft } })).id; break; } catch (x) { if (n > 1 || (x.code !== 'offline' && x.code !== 'server')) throw x; await new Promise((r) => setTimeout(r, 1200)); }
        }
      }
      ok.textContent = 'Sealing the envelope';
      const body = { name: state.name, from: state.from, message: state.message, theme: state.theme, city: state.city, tz: state.tz, photos: state.photos.map((p) => p.id), permission: true, confirmTime: !state.when.past, openNow: state.when.past };
      const { link } = boot.edit ? await api('/api/edit', body, { headers: { 'x-token': editToken } }) : await api('/api/publish', { ...body, key: state.key, draft: state.draft, edit: state.edit });
      const done = { link, edit: `${location.origin}/edit#${boot.edit ? editToken : state.edit}`, name: state.name.trim(), city: state.city, past: state.when.past };
      if (!boot.edit) { keep(localStorage, DONE, done); keep(sessionStorage, STORE, null); }
      close();
      doneStep(done);
    } catch (x) {
      ok.disabled = back.disabled = false;
      ok.textContent = label;
      if (x.code === 'draft') { state.photos.forEach((p) => { delete p.id; }); close(); boot.edit ? app.prepend(el('p', { className: 'alert' }, x.message)) : keyStepKeeping(x.message); return; }
      if (x.code === 'past') { close(); formStep(); return; }
      say(err, x.message);
    }
  };
}
function keyStepKeeping(note) { keyStep(note); }

/* ---------- step 4: the links ---------- */
function doneStep(d) {
  const box = (label, value) => { const i = el('input', { type: 'text', readOnly: true, value, ariaLabel: label, onfocus: () => i.select() }); return i; };
  const c1 = el('button', { type: 'button', className: 'btn ghost', onclick: () => copy(d.link, c1) }, 'Copy link');
  const c2 = el('button', { type: 'button', className: 'btn ghost', onclick: () => copy(d.edit, c2) }, 'Copy edit link');
  const words = `${boot.text.preview}. ${d.past ? 'Open it when you are ready:' : boot.text.previewSub} ${d.link}`.replace('..', '.');
  app.replaceChildren(el('h1', {}, d.past ? `${d.name}’s page is ready` : `${d.name}’s page is sealed`),
    el('p', { className: 'lead' }, d.past ? 'It is open now. Send the link.' : `It opens at ${boot.opens.slice(11)} in ${d.city}. Send the link now, they will see a countdown.`),
    el('section', { className: 'sheet' }, el('h2', {}, `Send this to ${d.name}`), box('Link for them', d.link),
      el('div', { className: 'btns' }, el('a', { className: 'btn', href: 'https://wa.me/?text=' + encodeURIComponent(words), target: '_blank', rel: 'noopener noreferrer' }, 'Send on WhatsApp'), c1),
      el('p', {}, el('a', { href: d.link, target: '_blank', rel: 'noopener' }, 'See what they see'))),
    d.past ? '' : el('section', { className: 'sheet' }, el('h2', {}, 'Keep this one for yourself'), el('p', {}, 'Your private edit link. You can change the page until it opens. Anyone with this link can read and change it, and we cannot recover it for you.'), box('Private edit link', d.edit), el('div', { className: 'btns' }, c2)),
    el('p', { className: 'after' }, 'The page and its photos are deleted 30 days after it opens.'));
  scrollTo(0, 0);
}

/* ---------- start ---------- */
if (boot.edit) {
  (async () => {
    app.replaceChildren(el('h1', {}, 'Opening your page'));
    try {
      if (!editToken) throw new Error('This edit link does not work. Check that you copied all of it.');
      const h = { 'x-token': editToken, 'x-midnight': '1' };
      const d = await api('/api/edit', undefined, { headers: h });
      Object.assign(state, d);
      state.photos = await Promise.all(d.photos.map(async (id) => { const r = await fetch('/api/edit/photo/' + id, { headers: h }); if (!r.ok) throw new Error('A photo could not be loaded. Please reload the page.'); return { id, url: URL.createObjectURL(await r.blob()) }; }));
      formStep();
    } catch (x) { app.replaceChildren(el('h1', {}, 'This page cannot be edited'), el('p', { className: 'lead' }, x.message)); }
  })();
} else keyStep(); // a saved draft refills the key and the words after a reload
document.addEventListener('click', (e) => { const n = e.target.closest?.('[data-ev]')?.dataset.ev; if (n) navigator.sendBeacon('/api/e', new Blob([JSON.stringify({ e: n })], { type: 'application/json' })); });
