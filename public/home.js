import { envelope } from '/reveal.js';
const boot = JSON.parse(document.getElementById('boot').textContent);
const track = (e) => navigator.sendBeacon?.('/api/e', new Blob([JSON.stringify({ e })], { type: 'application/json' }));
document.getElementById('art').append(envelope(boot.emblem));
track('home_view');
document.addEventListener('click', (e) => { const n = e.target.closest?.('[data-ev]')?.dataset.ev; if (n) track(n); });
