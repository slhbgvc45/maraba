export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
const vars = (o) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';');

export const themeCss = (t) => `:root{${vars(t.before)};--flood:${t.after.bg};--paper:${t.paper};--fold:${t.fold};--liner:${t.liner};--seal:${t.seal};--sealInk:${t.sealInk}}` +
  `:root.lit{${vars(t.after)}}`;

export function page({ title, theme, css = [], script, boot, body = '', og, origin, description, index }) {
  const nonce = crypto.randomUUID().replaceAll('-', '');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
${index ? '' : '<meta name="robots" content="noindex,nofollow,noarchive">'}${description ? `<meta name="description" content="${esc(description)}">` : ''}
<meta name="theme-color" content="${theme.before.bg}">
${og ? `<meta property="og:title" content="${esc(og.title)}">
<meta property="og:description" content="${esc(og.description)}">
<meta property="og:type" content="website">
<meta property="og:image" content="${origin}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">` : ''}
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/caprasimo-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<style nonce="${nonce}">${themeCss(theme)}</style>
${css.map((c) => `<link rel="stylesheet" href="${c}">`).join('\n')}
</head>
<body>
${body}
${boot ? `<script type="application/json" id="boot" nonce="${nonce}">${json(boot)}</script>` : ''}
${script ? `<script type="module" src="${script}"></script>` : ''}
</body>
</html>`;
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      ...(index ? {} : { 'x-robots-tag': 'noindex, nofollow, noarchive' }),
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'content-security-policy': `default-src 'none'; script-src 'self'; style-src 'self' 'nonce-${nonce}'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
    },
  });
}
