// Phone pictures for the front page, taken from the sample itself. Local dev server with TEST_CLOCK=on.
const { chromium } = require('playwright'); const { execFileSync } = require('child_process');
const B = 'http://localhost:8787';
(async () => {
  const l = await fetch(B + '/api/admin/login', { method: 'POST', headers: { origin: B, 'content-type': 'application/json' }, body: JSON.stringify({ key: process.env.ADMIN_KEY }) });
  const cookie = l.headers.get('set-cookie').split(';')[0];
  const set = (occasion) => fetch(B + '/api/admin/settings', { method: 'POST', headers: { origin: B, cookie, 'content-type': 'application/json' }, body: JSON.stringify({ occasion }) });
  const b = await chromium.launch();
  for (const id of ['valentines-2027', 'new-year-2027']) {
    await set(id);
    const p = await (await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1.5, bypassCSP: true })).newPage();
    await p.goto(B + '/demo');
    await p.addStyleTag({ content: '.bar,.actions,.tag{display:none!important}' });
    const at = async (n) => p.screenshot({ path: `public/shots/${id}-${n}.png` });
    await p.waitForTimeout(500); await at(1);
    await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent === 'Skip to midnight').click());
    await p.waitForSelector('[data-stage=boom]'); await p.waitForTimeout(2300); await at(2);
    await p.waitForSelector('[data-stage=photos]'); await p.waitForTimeout(5200); await at(3);
  }
  await b.close();
})();
