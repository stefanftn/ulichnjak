#!/usr/bin/env node
// Research helper: searches Wikidata for the namesake candidates of streets.
// Input:  research/<city>/queries.tsv   lines "<osm street name>\t<search text>[\t<language, default sr>]"
// Output: research/<city>/wikidata_search.json  { "<osm street name>": [{ id, label, description }] }
// Runs in GitHub Actions (Claude's sandbox has no access to Wikidata). Usage: node scripts/wikidata-search.mjs <city-id>
import fs from 'node:fs';
import path from 'node:path';

const city = process.argv[2];
if (!city) { console.error('Usage: node scripts/wikidata-search.mjs <city-id>'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.join(root, 'research', city);
const input = path.join(dir, 'queries.tsv');
if (!fs.existsSync(input)) { console.log(`No ${input}, nothing to do`); process.exit(0); }
const UA = 'ulichnjak/1.0 (https://github.com/stefanftn/ulichnjak)';
const lines = fs.readFileSync(input, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const outFile = path.join(dir, 'wikidata_search.json');
const out = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const line of lines) {
  const [street, query, lang = 'sr'] = line.split('\t');
  if (!query || out[street]?.query === query) continue; // already searched
  const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&type=item&limit=5&language=${lang}&uselang=sr&search=${encodeURIComponent(query)}`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    const json = await res.json();
    out[street] = { query, results: (json.search || []).map((s) => ({ id: s.id, label: s.label, description: s.description })) };
  } catch (e) {
    console.warn(street, e.message);
  }
  await sleep(200);
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n');
console.log(`${Object.keys(out).length} streets searched`);
