#!/usr/bin/env node
// Research helper: full-text search on sr.wikipedia for street namesakes that have no Wikidata match.
// Input:  research/<city>/wikipedia_queries.tsv  lines "<osm street name>\t<search text>"
// Output: research/<city>/wikipedia_search.json  { "<osm street name>": { query, results: [{ title, revision, snippet, intro }] } }
// The intro is the article's lead section (CC BY-SA), kept only for reading; never copy it into the data.
// Runs in GitHub Actions. Usage: node scripts/wikipedia-search.mjs <city-id>
import fs from 'node:fs';
import path from 'node:path';

const city = process.argv[2];
if (!city) { console.error('Usage: node scripts/wikipedia-search.mjs <city-id>'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.join(root, 'research', city);
const input = path.join(dir, 'wikipedia_queries.tsv');
if (!fs.existsSync(input)) { console.log(`No ${input}, nothing to do`); process.exit(0); }
const UA = 'ulichnjak/1.0 (https://github.com/stefanftn/ulichnjak)';
const API = 'https://sr.wikipedia.org/w/api.php?format=json&formatversion=2&';
const lines = fs.readFileSync(input, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const outFile = path.join(dir, 'wikipedia_search.json');
const out = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = async (q) => (await fetch(API + q, { headers: { 'User-Agent': UA } })).json();
const strip = (s) => String(s || '').replace(/<[^>]+>/g, '');

for (const line of lines) {
  const [street, query] = line.split('\t');
  if (!query || out[street]?.query === query) continue; // already searched
  try {
    const s = await api(`action=query&list=search&srlimit=4&srprop=snippet&srsearch=${encodeURIComponent(query)}`);
    const hits = s.query?.search || [];
    const results = [];
    if (hits.length) {
      const titles = hits.map((h) => h.title).join('|');
      const d = await api(`action=query&prop=extracts|revisions&exintro=1&explaintext=1&rvprop=ids&redirects=1&titles=${encodeURIComponent(titles)}`);
      const pages = Object.fromEntries((d.query?.pages || []).map((p) => [p.title, p]));
      for (const h of hits) {
        const p = pages[h.title] || {};
        results.push({ title: h.title, revision: p.revisions?.[0]?.revid ?? null, snippet: strip(h.snippet), intro: String(p.extract || '').slice(0, 1200) });
      }
    }
    out[street] = { query, results };
  } catch (e) {
    console.warn(street, e.message);
  }
  await sleep(300);
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n');
console.log(`${Object.keys(out).length} streets searched on sr.wikipedia`);
