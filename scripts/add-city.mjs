#!/usr/bin/env node
// Scaffolds a new city.
// Usage: node scripts/add-city.mjs <id> "<Cyrillic name>" [--pmtiles] [--relation=<OSM relation id>]
// Example: node scripts/add-city.mjs zrenjanin "Зрењанин"
// After pushing, the "Fetch city data" workflow fetches the streets automatically.
import fs from 'node:fs';
import path from 'node:path';

const [id, name] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const pmtiles = process.argv.includes('--pmtiles');
const relation = process.argv.find((a) => a.startsWith('--relation='))?.split('=')[1];
if (!id || !name || !/^[a-z0-9-]+$/.test(id)) {
  console.error('Usage: node scripts/add-city.mjs <id: lowercase latin, e.g. novi-sad> "<Cyrillic name>" [--pmtiles] [--relation=<id>]');
  process.exit(1);
}
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.join(root, 'data', 'cities', id);
if (fs.existsSync(dir)) { console.error(`${dir} already exists`); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });

const write = (p, obj) => fs.writeFileSync(p, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) + '\n');
write(path.join(dir, 'city.json'), {
  id, name,
  osm_relation_id: relation ? Number(relation) : null,
  center: null,
  zoom: 13,
  geometry_format: pmtiles ? 'pmtiles' : 'geojson',
  scope_note: '',
});
write(path.join(dir, 'names.json'), {});
write(path.join(dir, 'sources.json'), {});
write(path.join(dir, 'street_overrides.json'), { exclude_names: [], merge: {} });

const citiesFile = path.join(root, 'data', 'cities.json');
const cities = JSON.parse(fs.readFileSync(citiesFile, 'utf8'));
cities.push({ id, name });
cities.sort((a, b) => a.name.localeCompare(b.name, 'sr'));
write(citiesFile, cities);

const researchDir = path.join(root, 'research', id);
fs.mkdirSync(researchDir, { recursive: true });
write(path.join(researchDir, 'PROGRESS.md'), `# ${name} — research progress

Status: **batch 0 — not started.** Streets are fetched by the "Fetch city data" workflow after the first push.

## Sources found

| id | Source | What it gives | License / notes |
|---|---|---|---|

## Sources NOT to use

## Batches

| # | Scope | Status | Commit |
|---|---|---|---|
| 1 | current-name origin for all streets (OSM etymology + Wikidata + descriptive names) | todo | |
| 2 | former names from the best public list (e.g. Wikipedia) | todo | |
| 3+ | local personalities and remaining streets, ~20–40 per batch | todo | |

## Open questions
`);
console.log(`Created city "${id}". Next: commit on a branch (city/${id}) and push; the fetch workflow pulls the streets.`);
