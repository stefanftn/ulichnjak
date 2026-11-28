#!/usr/bin/env node
// Data validation: node scripts/validate.mjs  (exit code 1 on errors)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (p, fb) => {
  try { return JSON.parse(fs.readFileSync(path.join(root, p), 'utf8')); }
  catch (e) { if (fb !== undefined) return fb; throw new Error(`${p}: ${e.message}`); }
};
const errors = [], warnings = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m);

const STATUSES = ['potvrdjeno', 'nepotvrdjeno'];
const HISTORY_STATUSES = ['todo', 'partial', 'complete', 'none_found'];
const PERSON_TYPES = ['osoba', 'mesto', 'dogadjaj', 'pojam'];

const categories = new Set(read('data/categories.json').map((c) => c.id));
const wd = read('data/wikidata_cache.json', {});
const people = new Map();
for (const f of fs.readdirSync(path.join(root, 'data/people')).filter((f) => f.endsWith('.json'))) {
  const p = read(`data/people/${f}`);
  if (`${p.id}.json` !== f) err(`people/${f}: id "${p.id}" does not match the file name`);
  if (!PERSON_TYPES.includes(p.type)) err(`people/${f}: unknown type "${p.type}"`);
  if (!p.name) err(`people/${f}: missing name`);
  for (const c of p.categories || []) if (!categories.has(c)) err(`people/${f}: unknown category "${c}"`);
  if (p.type === 'osoba' && !['m', 'z'].includes(p.gender)) warn(`people/${f}: person without gender`);
  people.set(p.id, p);
}

const cities = read('data/cities.json');
const cityIds = new Set();
for (const c of cities) {
  if (cityIds.has(c.id)) err(`cities.json: duplicate id ${c.id}`);
  cityIds.add(c.id);
  const dir = `data/cities/${c.id}`;
  const city = read(`${dir}/city.json`);
  if (city.id !== c.id) err(`${dir}/city.json: id does not match cities.json`);
  if (!['geojson', 'pmtiles'].includes(city.geometry_format)) err(`${dir}/city.json: geometry_format must be geojson or pmtiles`);
  const streets = read(`${dir}/streets.geojson`, null);
  const ids = new Set(streets?.features.map((f) => f.properties.street_id) || []);
  if (!streets) warn(`${c.id}: no streets.geojson yet (run "Fetch city data")`);
  const names = read(`${dir}/names.json`, {});
  const sources = read(`${dir}/sources.json`, {});
  for (const [sid, src] of Object.entries(sources)) if (!src.title) err(`${c.id} sources.json: "${sid}" has no title`);
  for (const [sid, entry] of Object.entries(names)) {
    const where = `${c.id} ${sid}`;
    if (streets && !ids.has(sid)) err(`${where}: street_id does not exist in streets.geojson`);
    if (entry.history_status && !HISTORY_STATUSES.includes(entry.history_status)) err(`${where}: history_status "${entry.history_status}"`);
    const periods = entry.periods || [];
    if (!periods.length) err(`${where}: no periods`);
    if (periods[0] && periods[0].to !== null) warn(`${where}: first (newest) period should have to: null`);
    periods.forEach((p, i) => {
      if (!p.name) err(`${where}: period ${i} has no name`);
      if (!STATUSES.includes(p.status)) err(`${where}: period ${i} has status "${p.status}"`);
      if (!p.sources?.length) err(`${where}: period ${i} has no source`);
      for (const s of p.sources || []) if (!sources[s]) err(`${where}: source "${s}" missing from sources.json`);
      for (const q of p.named_after || []) {
        if (!people.has(q) && !wd[q]) warn(`${where}: "${q}" has neither people/${q}.json nor a wikidata_cache entry`);
        if (!people.has(q) && q.startsWith('L-')) err(`${where}: local id "${q}" needs people/${q}.json`);
      }
      if (p.from != null && p.to != null && p.from > p.to) err(`${where}: period ${i} from > to`);
      const older = periods[i + 1];
      if (older && p.from != null && older.from != null && older.from > p.from) err(`${where}: periods are not ordered newest to oldest`);
      if (older && older.to != null && p.from != null && older.to > p.from) err(`${where}: period ${i + 1} overlaps period ${i}`);
    });
  }
  const covered = Object.keys(names).length;
  const withHistory = Object.values(names).filter((e) => (e.periods || []).length > 1).length;
  console.log(`${c.id}: ${ids.size} streets, ${covered} researched (${ids.size ? Math.round((covered / ids.size) * 100) : 0}%), ${withHistory} with former names, ${Object.keys(sources).length} sources`);
}
for (const w of warnings) console.warn('WARNING:', w);
for (const e of errors) console.error('ERROR:', e);
console.log(`${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
