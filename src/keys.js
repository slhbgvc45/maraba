import { Oops, sha } from './util.js';

const canon = (k) => k.toUpperCase().replace(/[^A-Z0-9]/g, '');
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(12));
  return 'MID-' + [0, 4, 8].map((i) => [...r.slice(i, i + 4)].map((b) => ALPHA[b % 32]).join('')).join('-');
}
export const hashKey = (k) => sha('key:' + canon(k));
const used = (env, hash) => env.DB.prepare('SELECT page_id FROM used_keys WHERE key_hash = ?').bind(hash).first();

// Throws a readable Oops unless this key may make a page. Returns its hash.
export async function checkKey(env, set, raw, { skipUsed } = {}) {
  const key = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (!key) throw new Oops(400, 'key', set.gumroad_product_id ? 'Enter the license key from your Gumroad receipt.' : 'Enter the code we sent you.');
  if (!/^[A-Z0-9-]{8,80}$/.test(key)) throw new Oops(400, 'key', set.gumroad_product_id ? 'That does not look like a license key. Copy it exactly as it appears on your Gumroad receipt.' : 'That does not look like a code. Copy all of it, including MID.');
  const hash = await hashKey(key);
  if (!skipUsed && await used(env, hash)) throw new Oops(409, 'used', 'This key has already made its page. One key makes one page. To change that page, use your private edit link.');

  if (canon(key).startsWith('MID')) {
    if (!await env.DB.prepare('SELECT 1 AS y FROM codes WHERE hash = ?').bind(hash).first()) throw new Oops(404, 'key', 'We could not find this code. Check for a missing letter or number.');
    return hash;
  }
  if (!set.gumroad_product_id) throw new Oops(404, 'key', 'We could not find this code. Copy all of it, including MID.');
  let r, d;
  try {
    // Documented at gumroad.com/help/article/76-license-keys: product_id, license_key, increment_uses_count.
    r = await fetch((env.GUMROAD_API || 'https://api.gumroad.com') + '/v2/licenses/verify', {
      method: 'POST',
      body: new URLSearchParams({ product_id: set.gumroad_product_id, license_key: key, increment_uses_count: 'false' }),
      signal: AbortSignal.timeout(9000),
    });
    d = await r.json();
  } catch { throw new Oops(503, 'gumroad', 'Gumroad is not answering right now. Your key is safe. Please try again in a minute.'); }
  if (r.status >= 500 || r.status === 429) throw new Oops(503, 'gumroad', 'Gumroad is not answering right now. Your key is safe. Please try again in a minute.');
  const p = d?.purchase;
  if (d?.success !== true || !p) throw new Oops(404, 'key', 'Gumroad does not know this key for this product. Copy it exactly as it appears on your receipt.');
  if (p.product_id && p.product_id !== set.gumroad_product_id) throw new Oops(404, 'key', 'This key belongs to a different product.');
  if (p.refunded || p.chargebacked || (p.disputed && !p.dispute_won)) throw new Oops(403, 'refunded', 'This purchase was refunded or disputed, so its key can no longer make a page.');
  return hash;
}
