#!/usr/bin/env node
// Research helper: downloads plain-text extracts of all sr.wikipedia articles in a category
// (and its direct subcategories) so they can be read offline while researching street history.
// Input:  research/<city>/wikipedia_category.txt  (one category title per line, without the "Категорија:" prefix)
// Output: research/<city>/wikipedia/<article title>.txt  (CC BY-SA 4.0, source URL + revision on the first lines)
// Runs in GitHub Actions. Usage: node scripts/wikipedia-category.mjs <city-id>
import fs from 'node:fs';
import path from 'node:path';

const city = process.argv[2];
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.join(root, 'research', city);
const input = path.join(dir, 'wikipedia_category.txt');
if (!fs.existsSync(input)) { console.log('Nothing to do'); process.exit(0); }
const API = 'https://sr.wikipedia.org/w/api.php';
const UA = 'ulichnjak/1.0 (https://github.com/stefanftn/ulichnjak)';
const get = async (params) => {
  const url = API + '?' + new URLSearchParams({ format: 'json', ...params });
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  return res.json();
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function members(cat, type) {
  const out = [];
  let cont;
  do {
    const j = await get({ action: 'query', list: 'categorymembers', cmtitle: 'Категорија:' + cat, cmtype: type, cmlimit: '500', ...(cont ? { cmcontinue: cont } : {}) });
    out.push(...(j.query?.categorymembers || []).map((m) => m.title));
    cont = j.continue?.cmcontinue;
  } while (cont);
  return out;
}

const cats = fs.readFileSync(input, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
const titles = new Set();
for (const c of cats) {
  for (const t of await members(c, 'page')) titles.add(t);
  for (const sub of await members(c, 'subcat')) for (const t of await members(sub.replace(/^Категорија:/, ''), 'page')) titles.add(t);
}
const outDir = path.join(dir, 'wikipedia');
fs.mkdirSync(outDir, { recursive: true });
const index = [];
for (const title of [...titles].sort()) {
  const j = await get({ action: 'query', prop: 'extracts|revisions', explaintext: '1', rvprop: 'ids', titles: title });
  const page = Object.values(j.query?.pages || {})[0];
  if (!page?.extract) continue;
  const rev = page.revisions?.[0]?.revid;
  const url = 'https://sr.wikipedia.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_'));
  const file = title.replace(/[\\/:*?"<>|]/g, '_') + '.txt';
  fs.writeFileSync(path.join(outDir, file), `${title}\n${url}\nrevision: ${rev}\nlicense: CC BY-SA 4.0 (Wikipedia)\n\n${page.extract}\n`);
  index.push({ title, file, url, revision: rev });
  await sleep(150);
}
fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index, null, 1) + '\n');
console.log(`${index.length} articles saved`);
