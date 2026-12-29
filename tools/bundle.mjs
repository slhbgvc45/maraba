// Bundles the Worker as one function expression that sets globalThis.__w (for the direct-upload API)
// and prints its SHA-256 so an upload can be checked. Usage: node tools/bundle.mjs out.js
import { build } from 'esbuild'; import fs from 'node:fs'; import { createHash } from 'node:crypto';
const r = await build({ stdin: { contents: 'import w from "./src/index.js";globalThis.__w=w;', resolveDir: '.' }, bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8' });
const s = r.outputFiles[0].text.trim().replace(/^\(/, '').replace(/\)\(\);$/, '');
fs.writeFileSync(process.argv[2], s);
console.log(s.length, createHash('sha256').update(s).digest('hex'));
