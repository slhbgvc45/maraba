// Stand-in for Gumroad's license endpoint, for tests only.
import http from 'node:http';
const P = 'test-product-id==';
const extra = { REFUNDED: { refunded: true }, CHARGEBK: { chargebacked: true }, DISPUTED: { disputed: true }, WONDISPT: { disputed: true, dispute_won: true } };
http.createServer((q, r) => {
  let b = '';
  q.on('data', (d) => { b += d; }).on('end', () => {
    const f = new URLSearchParams(b), k = f.get('license_key') || '', tag = k.split('-')[0];
    const say = (s, o) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
    if (tag === 'DOWN0000') return say(500, {});
    if (f.get('product_id') !== P || f.get('increment_uses_count') !== 'false' || !(tag.startsWith('GOOD') || extra[tag])) return say(404, { success: false, message: 'That license does not exist for the provided product.' });
    say(200, { success: true, uses: 0, purchase: { product_id: P, license_key: k, refunded: false, disputed: false, dispute_won: false, chargebacked: false, ...extra[tag] } });
  });
}).listen(8799);
