import { mountReveal } from '/reveal.js';
const boot = JSON.parse(document.getElementById('boot').textContent);
mountReveal(document.getElementById('app'), {
  ...boot,
  getContent: async () => {
    const r = await fetch(boot.contentUrl, { headers: { accept: 'application/json' }, cache: 'no-store' });
    if (!r.ok) throw new Error('content ' + r.status);
    return r.json();
  },
});
