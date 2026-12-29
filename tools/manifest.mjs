// Asset manifest for Cloudflare's direct-upload API.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const m = {};
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f !== '_headers') { const b = fs.readFileSync(p); m['/' + path.relative('public', p)] = { hash: createHash('sha256').update(b.toString('base64') + path.extname(p).slice(1)).digest('hex').slice(0, 32), size: b.length }; } } };
walk('public');
console.log(JSON.stringify(m));
