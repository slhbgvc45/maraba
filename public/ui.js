export const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in n && k !== 'list' ? (n[k] = v) : n.setAttribute(k, v);
  n.append(...kids.flat(9).filter((k) => k != null && k !== false));
  return n;
};
export const boot = JSON.parse(document.getElementById('boot').textContent);
export async function api(path, body, { method, headers } = {}) {
  let r;
  try {
    r = await fetch(path, { method: method || (body === undefined ? 'GET' : 'POST'), cache: 'no-store', headers: { ...(body !== undefined && !(body instanceof Blob) ? { 'content-type': 'application/json' } : {}), ...headers }, body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body) });
  } catch { throw Object.assign(new Error('You seem to be offline. Check your connection and try again.'), { code: 'offline' }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong. Please try again.'), { code: d.code });
  return d;
}
export async function copy(text, button) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = el('textarea', { value: text });
    document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
  }
  const was = button.textContent;
  button.textContent = 'Copied';
  setTimeout(() => { button.textContent = was; }, 1800);
}
export const field = (id, label, input, hint) => {
  input.id = id;
  const h = hint ? el('p', { className: 'hint', id: id + '-h' }, hint) : null;
  if (h) input.setAttribute('aria-describedby', h.id);
  return el('div', { className: 'field' }, el('label', { htmlFor: id }, label), h, input);
};
