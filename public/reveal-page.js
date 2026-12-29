import { mountReveal } from '/reveal.js';
const boot = JSON.parse(document.getElementById('boot').textContent);
const track = (e) => navigator.sendBeacon?.('/api/e', new Blob([JSON.stringify({ e })], { type: 'application/json' }));
const get = async (u) => {
  const r = await fetch(u, { cache: 'no-store', headers: { 'x-midnight': '1' } });
  if (!r.ok) throw new Error(r.status);
  return r;
};
mountReveal(document.getElementById('app'), {
  ...boot,
  sync: boot.timeUrl && (async () => (await (await get(boot.timeUrl)).json()).remainingMs),
  onPlay: () => track('demo_play'),
  getContent: async () => {
    const c = await (await get(boot.contentUrl)).json();
    if (c.open && !boot.demo) c.photos = await Promise.all(c.photos.map(async (u) => {
      for (let i = 0; ; i++) {
        try { return URL.createObjectURL(await (await get(u)).blob()); } catch (e) { if (i > 3) throw e; await new Promise((r) => setTimeout(r, 500 * (i + 1))); }
      }
    }));
    return c;
  },
});
document.addEventListener('click', (e) => { const n = e.target.closest?.('[data-ev]')?.dataset.ev; if (n) track(n); });
