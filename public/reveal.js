// The recipient's page: sealed envelope -> countdown -> midnight -> photos -> letter.
// It knows nothing about the message until the server hands it over through getContent().
import { Fireworks } from '/fireworks.js';
import { Sound } from '/music.js';

const el = (tag, cls, ...kids) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...kids.filter((k) => k != null));
  return n;
};
const svg = (cls, markup) => { // fixed artwork only, never user text
  const n = el('div', cls);
  n.setAttribute('aria-hidden', 'true');
  n.innerHTML = markup;
  return n;
};
const btn = (cls, label, fn) => { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; };
const link = (href, label, ev) => { const a = el('a', '', label); a.href = href; if (ev) a.dataset.ev = ev; return a; };
const fill = (t, name) => t.replace('{name}', () => name);
const pad = (n) => String(n).padStart(2, '0');

const scallop = (n, R, r) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = (k, rad) => { const a = (k / n) * Math.PI * 2; return `${(50 + Math.cos(a) * rad).toFixed(1)} ${(50 + Math.sin(a) * rad).toFixed(1)}`; };
    d += (i ? '' : `M${p(0, r)}`) + `Q${p(i + 0.5, R)} ${p(i + 1, r)}`;
  }
  return d + 'Z';
};
const EMBLEM = {
  clock: '<g fill="none" stroke="var(--sealInk)" stroke-linecap="round"><circle cx="50" cy="50" r="26" stroke-width="3.5"/><path d="M50 50V31" stroke-width="5"/><path d="M50 50V36" stroke-width="8"/><path d="M50 28v1M72 50h-1M50 72v-1M28 50h1" stroke-width="4"/></g><circle cx="50" cy="50" r="4.5" fill="var(--sealInk)"/>',
  heart: '<path d="M50 72C20 52 30 30 42 32c5 1 7 5 8 8 1-3 3-7 8-8 12-2 22 20-8 40z" fill="var(--sealInk)"/>',
};
const sealSvg = (emblem, side) => `<svg viewBox="0 0 100 100"><path d="${scallop(16, 51, 43)}" fill="var(--seal)"/><path d="${scallop(16, 51, 43)}" fill="#000" opacity=".13" transform="translate(50 50) scale(.86) translate(-50 -50)"/><circle cx="49" cy="48.5" r="35" fill="var(--seal)"/>${EMBLEM[emblem] || EMBLEM.clock}</svg>`;

const FRUIT = `<svg viewBox="0 0 260 200"><g>
<path d="M96 150C60 96 20 92-8 108c22 40 62 58 104 42z" fill="var(--leafB)"/><path d="M96 150C60 122 28 110-8 108c22 40 62 58 104 42z" fill="#000" opacity=".14"/>
<path d="M150 128c4-52 40-80 84-84-2 50-34 84-84 84z" fill="var(--leafA)"/><path d="M150 128c20-40 48-66 84-84-2 50-34 84-84 84z" fill="#000" opacity=".14"/>
<circle cx="120" cy="150" r="66" fill="var(--fruit)"/><path d="M120 216a66 66 0 0 0 40-118c10 48-24 92-86 86a66 66 0 0 0 46 32z" fill="#000" opacity=".16"/>
<path d="M98 92l-10-30 18 10 13-20 12 20 19-9-11 30c-12 7-28 7-41-1z" fill="var(--fruit)"/><path d="M98 92c13 8 29 8 41 1l4-11c-15 7-34 7-49 0z" fill="#000" opacity=".16"/>
<path d="M72 128c8-18 22-28 36-30" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".45"/></g></svg>`;

export function envelope(emblem) {
  const env = el('div', 'env',
    svg('e-back', '<svg viewBox="0 0 360 240"><rect width="360" height="240" rx="10" fill="var(--fold)"/><path d="M10 8h340L180 142z" fill="#000" opacity=".1"/></svg>'),
    el('div', 'e-card', el('i'), el('i'), el('i')),
    svg('e-front', '<svg viewBox="0 0 360 240"><path d="M0 8 150 128 0 238z" fill="var(--paper)"/><path d="M360 8 210 128l150 110z" fill="var(--paper)"/><path d="M0 8 150 128 0 238z M360 8 210 128l150 110z" fill="#7a1b00" opacity=".07"/><path d="M4 240 166 112q14-10 28 0l162 128z" fill="#7a1b00" opacity=".16" transform="translate(0 -4)"/><path d="M0 234q0 6 8 6h344q8 0 8-6L194 116q-14-10-28 0z" fill="var(--paper)"/></svg>'),
    el('div', 'e-flap',
      svg('f-out', '<svg viewBox="0 0 360 160"><path d="M2 12 166 150q14 10 28 0L358 12z" fill="#7a1b00" opacity=".2"/><path d="M0 8q0-8 10-8h340q10 0 10 8L194 141q-14 10-28 0z" fill="var(--paper)"/></svg>'),
      svg('f-in', '<svg viewBox="0 0 360 160"><path d="M0 8q0-8 10-8h340q10 0 10 8L194 141q-14 10-28 0z" fill="var(--paper)"/><path d="M28 8h304L190 126q-10 7-20 0z" fill="var(--liner)"/><path d="M80 8l100 80L280 8h-34l-66 52L114 8z" fill="#fff" opacity=".35"/></svg>')),
    svg('e-seal', `<div class="half l">${sealSvg(emblem)}</div><div class="half r">${sealSvg(emblem)}</div>`));
  return el('div', 'env-box', svg('fruit a', FRUIT), svg('fruit b', FRUIT), env);
}

export function mountReveal(root, o) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = o.text;
  const lit = o.onLit || ((on) => document.documentElement.classList.toggle('lit', on));
  const top = () => (o.scroller || window).scrollTo(0, 0);
  let sound = null, wantMusic = !!o.demo, touched = false, run = 0, content = null, skipWait = null, ticker = 0;
  let deadline = performance.now() + o.remainingMs, lastLeft = null, opening = false;

  /* ---------- build ---------- */
  const canvas = el('canvas', 'fx');
  canvas.setAttribute('aria-hidden', 'true');
  const rays = el('div', 'rays'), flood = el('div', 'flood');
  const unit = (label) => { const b = el('b', '', '00'); return { b, box: el('div', 'unit', b, el('span', '', label)) }; };
  const u = ['days', 'hours', 'minutes', 'seconds'].map(unit);
  const clock = el('div', 'clock', ...u.map((x) => x.box));
  clock.setAttribute('role', 'timer');
  const when = el('p', 'when', T.when);
  const h1 = el('h1', '', fill(T.waiting, o.name));
  h1.dir = 'auto';
  const actions = el('div', 'actions');
  const wait = el('section', 'wait', o.demo ? el('p', 'tag', o.tag || 'Sample') : null, h1, clock, when);

  const emblem = o.art.emblem;
  const envBox = envelope(emblem);
  const ten = el('div', 'ten');
  ten.setAttribute('aria-hidden', 'true');
  const shout = el('div', 'shout');
  const show = el('div', 'show');
  const dots = el('div', 'dots');
  const letter = el('article', 'letter');
  const live = el('p', 'sr');
  live.setAttribute('aria-live', 'polite');

  const music = btn('music', '', () => { touched = true; setMusic(!wantMusic); });
  function paintMusic() {
    const on = wantMusic && (touched || o.demo);
    music.textContent = root.dataset.stage === 'wait' && !o.demo && !on ? 'Turn on music for midnight' : on ? 'Music on' : 'Music off';
    music.setAttribute('aria-pressed', on);
  }
  function setMusic(on) {
    wantMusic = on;
    if (on) {
      wake();
      sound?.mute(false);
      if (!sound?.playing && ['boom', 'open', 'photos', 'letter'].includes(root.dataset.stage)) startMusic();
    } else sound?.mute(true);
    paintMusic();
  }
  // Audio is only ever created inside a tap.
  function wake() { try { sound ||= new Sound(); sound.resume(); } catch { sound = null; } }
  function startMusic() { if (sound && wantMusic) { sound.play(o.art.tune); sound.playing = true; } }

  const skip = btn('skip', 'Skip to the letter', () => { toLetter(++run); });
  const foot = el('footer', 'foot');
  if (o.links?.make) foot.append(link(o.links.make, 'Make one for someone', 'make_one'));
  if (o.links?.report) foot.append(link(o.links.report, 'Report'));
  const stage = el('div', 'stage', wait, envBox, actions, ten, shout, show, dots);
  root.className = 'rv';
  root.append(el('div', 'sky', rays, flood), canvas, stage, letter, foot, el('div', 'bar', music, skip), live);

  const fx = new Fireworks(canvas, { colors: o.art.bursts, shape: o.art.burst, onPop: (s) => { if (wantMusic) sound?.pop(s); } });
  const setStage = (s) => { root.dataset.stage = s; paintMusic(); };

  /* ---------- waiting ---------- */
  const say = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
  function draw(left) {
    const s = Math.max(0, Math.ceil(left / 1000));
    if (s === lastLeft) return s;
    lastLeft = s;
    const v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
    v.forEach((n, i) => { u[i].b.textContent = pad(n); });
    clock.setAttribute('aria-label', `${say(v[0], 'day')}, ${say(v[1], 'hour')} and ${say(v[2], 'minute')} left`);
    if (s <= 10 && s > 0) {
      if (root.dataset.stage !== 'count') setStage('count');
      ten.replaceChildren(el('b', '', String(s)));
      if (wantMusic) sound?.tick(s);
    }
    return s;
  }
  function tick() {
    clearTimeout(ticker);
    const left = deadline - performance.now();
    if (draw(left) <= 0) return arrive();
    ticker = setTimeout(tick, (left % 1000) + 8);
  }
  // The server's clock is the only one that counts; the phone's is never read.
  async function resync() {
    if (!o.sync || opening || !['wait', 'count'].includes(root.dataset.stage)) return;
    try {
      const left = await o.sync();
      if (typeof left === 'number') { deadline = performance.now() + left; if (left > 10500 && root.dataset.stage === 'count') setStage('wait'); tick(); }
    } catch { /* keep counting, the server still decides at the end */ }
  }
  let beat = 0;
  if (o.sync) {
    beat = setInterval(resync, 5 * 60e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) resync(); });
  }
  async function arrive() {
    if (opening) return;
    opening = true;
    ten.replaceChildren(el('b', 'zero', '00:00'));
    setStage('count');
    for (let n = 0; ; n++) {
      try {
        const c = await o.getContent();
        if (c.open) { content = c; opening = false; return begin(); }
        if (c.remainingMs > 2500) { opening = false; deadline = performance.now() + c.remainingMs; setStage('wait'); return tick(); }
        await new Promise((r) => setTimeout(r, Math.max(120, c.remainingMs || 0)));
      } catch {
        live.textContent = 'Still connecting. Your page will open as soon as you are back online.';
        await new Promise((r) => setTimeout(r, Math.min(8000, 700 * (n + 1)) + Math.random() * 500));
      }
    }
  }

  /* ---------- midnight ---------- */
  const pause = (ms) => new Promise((r) => { const t = setTimeout(r, ms); skipWait = () => { clearTimeout(t); r(); }; });
  function preload() {
    content.imgs ||= content.photos.map((src, i) => {
      const img = new Image();
      img.alt = `Photo ${i + 1} of ${content.photos.length}`;
      img.src = src;
      return img;
    });
  }
  async function begin() {
    const me = ++run, alive = () => me === run;
    preload();
    live.textContent = fill(T.greeting, o.name);
    if (still) return calm(me);
    top();
    setStage('boom');
    fx.clear();
    flood.className = 'flood go';
    if (wantMusic) { sound?.chime(); startMusic(); }
    const W = fx.w, H = fx.h, S = fx.size();
    fx.burst(W * 0.2, H * 0.17, S * 0.32, 0);
    fx.burst(W * 0.83, H * 0.12, S * 0.28, 0.18);
    fx.burst(W * 0.88, H * 0.55, S * 0.26, 0.5);
    fx.burst(W * 0.1, H * 0.6, S * 0.28, 0.75);
    fx.confetti(46);
    const words = [...T.shout, o.name];
    const long = Math.max(...words.map((w) => [...w].length));
    shout.style.setProperty('--fit', Math.min(1, 6.4 / long).toFixed(3));
    shout.replaceChildren(...words.map((w, i) => {
      const s = el('span', i === words.length - 1 ? 'who' : '', w);
      s.dir = 'auto';
      s.style.animationDelay = 0.42 + i * 0.27 + 's';
      return s;
    }));
    await pause(620); if (!alive()) return;
    lit(true);
    flood.className = 'flood';
    fx.auto(1.9, [0.04, 0.96, 0.05, 0.95]);
    await pause(3700); if (!alive()) return;
    setStage('open');
    fx.auto(0.8, [0.05, 0.95, 0.04, 0.4]);
    await pause(2500); if (!alive()) return;
    setStage('photos');
    show.replaceChildren();
    dots.replaceChildren(...content.photos.map(() => el('i')));
    const tilt = [-4, 3.5, -2.5, 5, -3];
    for (const [i, img] of content.imgs.entries()) {
      await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 6000))]);
      if (!alive()) return;
      const fig = el('figure', 'print', img);
      fig.style.setProperty('--tilt', tilt[i % 5] + 'deg');
      for (const f of show.children) f.classList.add('past');
      show.append(fig);
      dots.children[i].className = 'on';
      if (wantMusic) sound?.pop(0.5);
      await pause(i === content.imgs.length - 1 ? 4000 : 3500); if (!alive()) return;
    }
    toLetter(me);
  }
  function calm(me) { // reduced motion: same story, no movement
    lit(true);
    if (wantMusic) startMusic();
    fx.drawStill();
    toLetter(me);
  }
  function toLetter(me) {
    if (me !== run) return;
    const L = content;
    const greet = el('h2', '', fill(T.greeting, o.name));
    greet.dir = 'auto';
    const body = el('div', 'msg');
    body.dir = 'auto';
    let k = 0;
    for (const part of L.message.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part) || still) { body.append(part); continue; }
      const w = el('span', 'w', part);
      w.style.animationDelay = Math.min(0.9 + k++ * 0.055, 14) + 's';
      body.append(w);
    }
    const from = el('p', 'from', L.from);
    from.dir = 'auto';
    from.style.animationDelay = Math.min(1.1 + k * 0.055, 14.2) + 's';
    const wall = el('div', 'wall n' + L.imgs.length);
    L.imgs.forEach((img, i) => {
      const f = el('figure', 'print', img);
      f.style.setProperty('--tilt', [-3, 2.5, 1.8, -2.2, 2][i] + 'deg');
      wall.append(f);
    });
    const again = btn('btn', 'Play it again', () => { touched = true; if (wantMusic) wake(); reset(); begin(); });
    letter.replaceChildren(greet, el('div', 'sheet', body, from), wall, again);
    show.replaceChildren();
    setStage('letter');
    top();
    if (!still) { fx.auto(0.55, [0.02, 0.98, 0.02, 0.25]); setTimeout(() => { if (me === run) fx.auto(0); }, 7000); }
    o.onOpened?.();
  }
  function reset() { lit(false); fx.clear(); void root.offsetWidth; }

  stage.addEventListener('click', (e) => { if (root.dataset.stage === 'photos' && !e.target.closest('button')) skipWait?.(); });

  /* ---------- start ---------- */
  if (o.demo) {
    actions.append(btn('btn', 'Skip to midnight', () => {
      touched = true;
      if (wantMusic) wake();
      o.onPlay?.();
      actions.replaceChildren();
      deadline = performance.now() + (still ? 0 : 3000);
      tick();
    }));
  }
  if (o.open) { // midnight already passed: the envelope waits for a tap
    clock.remove();
    when.textContent = 'Midnight came. It is yours to open.';
    const go = async (m) => {
      touched = true;
      wantMusic = m;
      if (m) wake();
      actions.replaceChildren();
      paintMusic();
      arrive();
    };
    actions.append(btn('btn', 'Open with music', () => go(true)), btn('btn ghost', 'Open quietly', () => go(false)));
    root.classList.add('ready');
    setStage('wait');
  } else { setStage('wait'); tick(); }
  return { destroy() { run++; clearTimeout(ticker); clearInterval(beat); sound?.stop(); skipWait?.(); fx.destroy(); lit(false); root.replaceChildren(); } };
}
