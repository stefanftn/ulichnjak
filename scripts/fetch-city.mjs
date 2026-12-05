#!/usr/bin/env node
// Fetches a city's streets from OpenStreetMap (Overpass) and helper data from Wikidata.
// Usage: node scripts/fetch-city.mjs <city-id> [--only=wikidata]
// Runs in GitHub Actions (Claude's sandbox usually has no access to OSM/Wikidata).
import fs from 'node:fs';
import path from 'node:path';
import { slugify } from '../app/js/translit.js';

const UA = 'ulichnjak/1.0 (https://github.com/stefanftn/ulichnjak)';
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const HIGHWAYS = 'primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|service|road|trunk|primary_link|secondary_link|tertiary_link';

const cityId = process.argv[2];
const onlyWikidata = process.argv.includes('--only=wikidata');
if (!cityId) { console.error('Usage: node scripts/fetch-city.mjs <city-id> [--only=wikidata]'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cityDir = path.join(root, 'data', 'cities', cityId);
const cityFile = path.join(cityDir, 'city.json');
const city = readJson(cityFile);
if (!city) { console.error(`Missing ${cityFile}`); process.exit(1); }

function readJson(p, fallback = null) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; }
}
function writeJson(p, obj, compact = false) {
  fs.writeFileSync(p, compact ? JSON.stringify(obj) : JSON.stringify(obj, null, 2) + '\n');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass(query) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const url of OVERPASS) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(query),
        });
        if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
        return await res.json();
      } catch (e) { lastErr = e; console.warn('Overpass error:', e.message); }
    }
    await sleep(10000);
  }
  throw lastErr;
}

// 1) City boundary
async function resolveRelation() {
  if (city.osm_relation_id) return city.osm_relation_id;
  const q = `[out:json][timeout:60];rel["boundary"="administrative"]["name"="${city.name}"];out tags;`;
  const data = await overpass(q);
  const rels = data.elements.map((e) => ({ id: e.id, admin_level: Number(e.tags.admin_level || 0), tags: e.tags }));
  console.log('Boundary candidates:');
  for (const r of rels) console.log(`  rel ${r.id} admin_level=${r.admin_level} ${r.tags['name:sr-Latn'] || ''} ${r.tags.place || ''}`);
  if (!rels.length) throw new Error('No city boundary found; set osm_relation_id in city.json manually');
  // Highest admin_level = smallest unit (the settlement itself, not the municipality with villages)
  rels.sort((a, b) => b.admin_level - a.admin_level);
  const chosen = rels[0];
  console.log(`Chosen boundary: rel ${chosen.id} (admin_level=${chosen.admin_level})`);
  city.osm_relation_id = chosen.id;
  city.osm_relation_candidates = rels.map((r) => ({ id: r.id, admin_level: r.admin_level }));
  writeJson(cityFile, city);
  return chosen.id;
}

// 2) Streets
async function fetchStreets(relId) {
  const areaId = 3600000000 + Number(relId);
  const q = `[out:json][timeout:180];
area(${areaId})->.a;
(
  way(area.a)["highway"~"^(${HIGHWAYS})$"]["name"];
  way(area.a)["place"="square"]["name"];
);
out tags geom;
rel(${relId});out geom;`;
  return overpass(q);
}

const round = (n) => Math.round(n * 1e5) / 1e5;
const mostCommon = (arr) => {
  const c = new Map();
  for (const v of arr) if (v) c.set(v, (c.get(v) || 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
};

function buildStreets(data, previous, overrides) {
  const exclude = new Set(overrides.exclude_names || []);
  const mergeInto = new Map(); // name -> target name
  for (const [target, others] of Object.entries(overrides.merge || {})) for (const o of others) mergeInto.set(o, target);

  const groups = new Map();
  for (const el of data.elements) {
    if (el.type !== 'way' || !el.geometry) continue;
    let name = el.tags.name.trim();
    if (exclude.has(name)) continue;
    if (mergeInto.has(name)) name = mergeInto.get(name);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(el);
  }

  // Stable IDs: first by overlapping OSM ways, then by name, then a new slug
  const prevByWay = new Map();
  const prevByName = new Map();
  for (const f of previous?.features || []) {
    for (const w of f.properties.osm_way_ids) prevByWay.set(w, f.properties.street_id);
    prevByName.set(f.properties.osm_name, f.properties.street_id);
  }
  const used = new Set();
  const features = [];
  const sortedNames = [...groups.keys()].sort((a, b) => a.localeCompare(b, 'sr'));
  for (const name of sortedNames) {
    const ways = groups.get(name);
    const wayIds = ways.map((w) => w.id).sort((a, b) => a - b);
    let id = mostCommon(wayIds.map((w) => prevByWay.get(w))) || prevByName.get(name);
    if (!id || used.has(id)) {
      const base = `${cityId}/${slugify(name)}`;
      id = base; let n = 2;
      while (used.has(id)) id = `${base}-${n++}`;
    }
    used.add(id);
    const tag = (k) => mostCommon(ways.map((w) => w.tags[k]));
    const oldNames = [...new Set(ways.flatMap((w) => [w.tags.old_name, w.tags['old_name:sr']]).filter(Boolean).flatMap((v) => v.split(';')).map((s) => s.trim()))];
    const props = {
      street_id: id,
      osm_name: name,
      osm_name_latn: tag('name:sr-Latn'),
      osm_way_ids: wayIds,
      highway: tag('highway') || (tag('place') === 'square' ? 'square' : null),
      osm_etymology_wikidata: tag('name:etymology:wikidata'),
      osm_etymology: tag('name:etymology'),
      osm_old_names: oldNames.length ? oldNames : undefined,
    };
    for (const k of Object.keys(props)) if (props[k] == null) delete props[k];
    features.push({
      type: 'Feature',
      properties: props,
      geometry: { type: 'MultiLineString', coordinates: ways.map((w) => w.geometry.map((p) => [round(p.lon), round(p.lat)])) },
    });
  }
  return { type: 'FeatureCollection', features };
}

function buildBoundary(data, relId) {
  const rel = data.elements.find((e) => e.type === 'relation' && e.id === Number(relId));
  if (!rel) return null;
  const lines = rel.members.filter((m) => m.type === 'way' && m.geometry && (m.role === 'outer' || m.role === ''))
    .map((m) => m.geometry.map((p) => [round(p.lon), round(p.lat)]));
  return { type: 'Feature', properties: { osm_relation_id: rel.id, name: rel.tags?.name }, geometry: { type: 'MultiLineString', coordinates: lines } };
}

// 3) Wikidata: helper data for every referenced QID (OSM etymology + names.json)
async function fetchWikidata(qids) {
  const cacheFile = path.join(root, 'data', 'wikidata_cache.json');
  const cache = readJson(cacheFile, {});
  const todo = [...qids].filter((q) => /^Q\d+$/.test(q));
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|descriptions|claims|sitelinks&languages=sr|sr-el|en&ids=${batch.join('|')}`;
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!res.ok) { console.warn('Wikidata HTTP', res.status); continue; }
    const json = await res.json();
    for (const [q, e] of Object.entries(json.entities || {})) {
      if (e.missing !== undefined) continue;
      const claim = (p) => e.claims?.[p]?.[0]?.mainsnak?.datavalue?.value;
      const year = (p) => { const t = claim(p)?.time; return t ? Number(t.slice(0, 5)) : null; };
      const gender = claim('P21')?.id;
      const ids = (p) => (e.claims?.[p] || []).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
      // full date only when Wikidata knows the day (precision 11)
      const date = (p) => { const v = claim(p); return v?.time && v.precision >= 11 ? v.time.slice(1, 11) : null; };
      const coord = claim('P625');
      const nick = (e.claims?.P1449 || []).map((c) => c.mainsnak?.datavalue?.value?.text).filter(Boolean);
      cache[q] = {
        label_sr: e.labels?.sr?.value || null,
        label_en: e.labels?.en?.value || null,
        description_sr: e.descriptions?.sr?.value || null,
        description_en: e.descriptions?.en?.value || null,
        instance_of: (e.claims?.P31 || []).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean),
        born: year('P569'), died: year('P570'),
        gender: gender === 'Q6581097' ? 'm' : gender === 'Q6581072' ? 'z' : null,
        image: claim('P18') || null,
        born_date: date('P569'), died_date: date('P570'),
        occupations: ids('P106'), awards: ids('P166'), member_of: ids('P463'),
        birthplace: ids('P19')[0] || null, citizenship: ids('P27'), country: ids('P17')[0] || null,
        coord: coord ? [Math.round(coord.longitude * 1e4) / 1e4, Math.round(coord.latitude * 1e4) / 1e4] : null,
        nicknames: nick,
        wikipedia_sr: e.sitelinks?.srwiki ? `https://sr.wikipedia.org/wiki/${encodeURIComponent(e.sitelinks.srwiki.title.replace(/ /g, '_'))}` : null,
        fetched: new Date().toISOString().slice(0, 10),
      };
    }
    await sleep(500);
  }
  writeJson(cacheFile, Object.fromEntries(Object.entries(cache).sort()));
  console.log(`Wikidata: ${Object.keys(cache).length} items in cache`);
  await fetchLabels(cache);
}

// Labels (and for places: coordinates and country) of the items the cache points to:
// occupations, awards, memberships, birthplaces, citizenships, countries -> data/wikidata_labels.json (GENERATED)
async function fetchLabels(cache) {
  const file = path.join(root, 'data', 'wikidata_labels.json');
  const labels = readJson(file, {});
  const want = new Set();
  for (const e of Object.values(cache)) {
    for (const k of ['occupations', 'awards', 'member_of', 'citizenship']) for (const q of e[k] || []) want.add(q);
    for (const k of ['birthplace', 'country']) if (e[k]) want.add(e[k]);
  }
  const todo = [...want].filter((q) => !labels[q]);
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|claims&languages=sr|en&ids=${batch.join('|')}`;
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!res.ok) { console.warn('Wikidata labels HTTP', res.status); continue; }
    const json = await res.json();
    for (const [q, e] of Object.entries(json.entities || {})) {
      if (e.missing !== undefined) continue;
      const c = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
      labels[q] = {
        sr: e.labels?.sr?.value || null, en: e.labels?.en?.value || null,
        coord: c ? [Math.round(c.longitude * 1e4) / 1e4, Math.round(c.latitude * 1e4) / 1e4] : null,
        country: e.claims?.P17?.[0]?.mainsnak?.datavalue?.value?.id || null,
      };
    }
    await sleep(500);
  }
  // countries of birthplaces need labels too
  const more = [...new Set(Object.values(labels).map((x) => x.country).filter((q) => q && !labels[q]))];
  for (let i = 0; i < more.length; i += 50) {
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels&languages=sr|en&ids=${more.slice(i, i + 50).join('|')}`;
    const json = await (await fetch(url, { headers: { 'User-Agent': UA } })).json();
    for (const [q, e] of Object.entries(json.entities || {})) labels[q] = { sr: e.labels?.sr?.value || null, en: e.labels?.en?.value || null, coord: null, country: q };
    await sleep(500);
  }
  writeJson(file, Object.fromEntries(Object.entries(labels).sort()));
  console.log(`Wikidata labels: ${Object.keys(labels).length}`);
}

const names = readJson(path.join(cityDir, 'names.json'), {});
const streetsFile = path.join(cityDir, 'streets.geojson');
let streets = readJson(streetsFile);

if (!onlyWikidata) {
  const relId = await resolveRelation();
  const data = await fetchStreets(relId);
  const overrides = readJson(path.join(cityDir, 'street_overrides.json'), {});
  streets = buildStreets(data, streets, overrides);
  writeJson(streetsFile, streets, true);
  const boundary = buildBoundary(data, relId);
  if (boundary) writeJson(path.join(cityDir, 'boundary.geojson'), boundary, true);
  // Human-readable list for research (generated)
  const list = streets.features.map((f) => [f.properties.street_id, f.properties.osm_name, f.properties.osm_etymology_wikidata || '', (f.properties.osm_old_names || []).join(' / ')].join('\t'));
  fs.writeFileSync(path.join(cityDir, 'streets_list.tsv'), 'street_id\tosm_name\tetymology_wikidata\told_names\n' + list.join('\n') + '\n');
  console.log(`Streets: ${streets.features.length}`);
}

const qids = new Set((streets?.features || []).map((f) => f.properties.osm_etymology_wikidata).filter(Boolean).flatMap((v) => v.split(';')));
for (const s of Object.values(names)) for (const p of s.periods || []) for (const q of p.named_after || []) qids.add(q);
await fetchWikidata(qids);
// 4) Lead paragraphs from sr.wikipedia for the people/terms in the cache
await import('./wikipedia-extracts.mjs');
