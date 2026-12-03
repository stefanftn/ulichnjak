#!/usr/bin/env node
// Downloads the lead section of the sr.wikipedia article for every person/term the app can show,
// so the card can show a full paragraph instead of a one-line description.
// Sources: wikidata_cache.json (wikipedia_sr) and data/people/*.json (wikipedia_sr).
// Output: data/extracts/<id>.json { text, title, revision, fetched } (GENERATED, CC BY-SA 4.0, shown with attribution).
// Runs in GitHub Actions (called by fetch-city.mjs). Usage: node scripts/wikipedia-extracts.mjs [--refresh]
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const outDir = path.join(root, 'data', 'extracts');
fs.mkdirSync(outDir, { recursive: true });
const UA = 'ulichnjak/1.0 (https://github.com/stefanftn/ulichnjak)';
const refresh = process.argv.includes('--refresh');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX = 1100; // characters; cut at a sentence end

const wanted = new Map(); // id -> article title
const titleOf = (url) => decodeURIComponent(url.split('/wiki/')[1] || '').replace(/_/g, ' ');
const cache = JSON.parse(fs.readFileSync(path.join(root, 'data', 'wikidata_cache.json'), 'utf8'));
for (const [q, e] of Object.entries(cache)) if (e.wikipedia_sr) wanted.set(q, titleOf(e.wikipedia_sr));
const peopleDir = path.join(root, 'data', 'people');
for (const f of fs.existsSync(peopleDir) ? fs.readdirSync(peopleDir) : []) {
  if (!f.endsWith('.json') || f === 'index.json') continue;
  const p = JSON.parse(fs.readFileSync(path.join(peopleDir, f), 'utf8'));
  if (p.wikipedia_sr) wanted.set(p.id, titleOf(p.wikipedia_sr));
}
const todo = [...wanted].filter(([id]) => refresh || !fs.existsSync(path.join(outDir, `${id}.json`)));

function trim(text) {
  const paras = text.split('\n').map((s) => s.trim()).filter(Boolean);
  let out = '';
  for (const p of paras) {
    if (out && out.length + p.length > MAX) break;
    out += (out ? '\n' : '') + p;
  }
  if (out.length <= MAX) return out;
  const cut = out.slice(0, MAX);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'));
  return end > 200 ? cut.slice(0, end + 1) : cut + '…';
}

let saved = 0;
for (let i = 0; i < todo.length; i += 20) {
  const batch = todo.slice(i, i + 20);
  const titles = batch.map(([, t]) => t).join('|');
  const url = `https://sr.wikipedia.org/w/api.php?format=json&formatversion=2&action=query&prop=extracts|revisions&exintro=1&explaintext=1&exlimit=20&rvprop=ids&redirects=1&titles=${encodeURIComponent(titles)}`;
  try {
    const json = await (await fetch(url, { headers: { 'User-Agent': UA } })).json();
    const redirect = Object.fromEntries([...(json.query?.normalized || []), ...(json.query?.redirects || [])].map((r) => [r.from, r.to]));
    const pages = Object.fromEntries((json.query?.pages || []).map((p) => [p.title, p]));
    for (const [id, t] of batch) {
      let title = t;
      for (let k = 0; k < 3 && redirect[title]; k++) title = redirect[title];
      const p = pages[title];
      if (!p?.extract) continue;
      const text = trim(p.extract);
      if (text.length < 40) continue;
      fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify({ text, title: p.title, revision: p.revisions?.[0]?.revid ?? null, fetched: new Date().toISOString().slice(0, 10) }) + '\n');
      saved++;
    }
  } catch (e) {
    console.warn('extracts batch failed:', e.message);
  }
  await sleep(400);
}
console.log(`Wikipedia extracts: ${saved} new, ${fs.readdirSync(outDir).length} total`);
