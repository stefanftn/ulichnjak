#!/usr/bin/env node
// Sastavlja statički sajt u _site/ (za GitHub Pages).
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(root, '_site');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const item of ['index.html', 'manifest.webmanifest', 'app', 'data']) {
  fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true });
}
let version = Date.now().toString(36);
try { version = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch {}
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').replace('__VERSION__', version);
fs.writeFileSync(path.join(out, 'sw.js'), sw);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('Sajt sastavljen u _site, verzija', version);
