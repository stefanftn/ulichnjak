#!/usr/bin/env node
// Provera podataka: node scripts/validate.mjs  (izlazni kod 1 ako ima grešaka)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (p, fb) => { try { return JSON.parse(fs.readFileSync(path.join(root, p), 'utf8')); } catch (e) { if (fb !== undefined) return fb; throw new Error(`${p}: ${e.message}`); } };
const errors = [], warnings = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m);

const categories = new Set(read('data/categories.json').map((c) => c.id));
const wd = read('data/wikidata_cache.json', {});
const people = new Map();
for (const f of fs.readdirSync(path.join(root, 'data/people')).filter((f) => f.endsWith('.json'))) {
  const p = read(`data/people/${f}`);
  if (`${p.id}.json` !== f) err(`people/${f}: id "${p.id}" ne odgovara imenu fajla`);
  if (!['osoba', 'mesto', 'dogadjaj', 'pojam'].includes(p.type)) err(`people/${f}: nepoznat type "${p.type}"`);
  if (!p.name) err(`people/${f}: nema name`);
  for (const c of p.categories || []) if (!categories.has(c)) err(`people/${f}: nepoznata kategorija "${c}"`);
  if (p.type === 'osoba' && !['m', 'z'].includes(p.gender)) warn(`people/${f}: osoba bez gender`);
  people.set(p.id, p);
}

const cities = read('data/cities.json');
for (const c of cities) {
  const dir = `data/cities/${c.id}`;
  const city = read(`${dir}/city.json`);
  if (city.id !== c.id) err(`${dir}/city.json: id se ne poklapa`);
  const streets = read(`${dir}/streets.geojson`, null);
  const ids = new Set(streets?.features.map((f) => f.properties.street_id) || []);
  if (!streets) warn(`${c.id}: još nema streets.geojson (pokreni Fetch city data)`);
  const names = read(`${dir}/names.json`, {});
  const sources = read(`${dir}/sources.json`, {});
  const usedPeople = new Set();
  for (const [sid, entry] of Object.entries(names)) {
    const where = `${c.id} ${sid}`;
    if (streets && !ids.has(sid)) err(`${where}: street_id ne postoji u streets.geojson`);
    const periods = entry.periods || [];
    if (!periods.length) err(`${where}: nema periods`);
    if (periods[0] && periods[0].to !== null) warn(`${where}: prvi (najnoviji) period nema to: null`);
    periods.forEach((p, i) => {
      if (!p.name) err(`${where}: period ${i} nema name`);
      if (!['potvrdjeno', 'nepotvrdjeno'].includes(p.status)) err(`${where}: period ${i} ima status "${p.status}"`);
      if (!p.sources?.length) err(`${where}: period ${i} nema izvor`);
      for (const s of p.sources || []) if (!sources[s]) err(`${where}: izvor "${s}" ne postoji u sources.json`);
      for (const q of p.named_after || []) {
        usedPeople.add(q);
        if (!people.has(q) && !wd[q]) warn(`${where}: "${q}" nema ni people/${q}.json ni wikidata_cache`);
        if (!people.has(q) && q.startsWith('L-')) err(`${where}: lokalni ID "${q}" mora imati people/${q}.json`);
      }
      if (p.from != null && p.to != null && p.from > p.to) err(`${where}: period ${i} from > to`);
      const older = periods[i + 1];
      if (older && p.from != null && older.from != null && older.from > p.from) err(`${where}: periodi nisu od najnovijeg ka najstarijem`);
      if (older && older.to != null && p.from != null && older.to > p.from) err(`${where}: period ${i + 1} se preklapa sa ${i}`);
    });
  }
  const covered = Object.keys(names).length;
  console.log(`${c.id}: ${ids.size} ulica, ${covered} istraženo (${ids.size ? Math.round((covered / ids.size) * 100) : 0}%), ${Object.keys(sources).length} izvora`);
}
for (const w of warnings) console.warn('UPOZORENJE:', w);
for (const e of errors) console.error('GREŠKA:', e);
console.log(`${errors.length} grešaka, ${warnings.length} upozorenja`);
process.exit(errors.length ? 1 : 0);
