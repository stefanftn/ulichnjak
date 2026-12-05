#!/usr/bin/env node
// Assembles the static site.
// Usage: node scripts/build.mjs [outDir] [--base=/ulichnjak/preview/x/]
//
// Besides copying files it generates derived data that is never committed:
//   data/cities/<id>/streets_index.json  - names + bounding boxes for search and zooming
//   data/cities/<id>/streets.pmtiles     - vector tiles, only for cities with geometry_format "pmtiles"
//                                          (needs `tippecanoe` on PATH; the CI and deploy workflows install it)
// FORCE_PMTILES=<id,id> forces the pmtiles path for the given cities (used by tests).
import fs from 'node:fs';
import path from 'node:path';
import { execSync, execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.join(root, '_site'));
const forcePmtiles = new Set((process.env.FORCE_PMTILES || '').split(',').filter(Boolean));

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const round = (n) => Math.round(n * 1e5) / 1e5;

function bboxOf(lines) {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const line of lines) for (const [x, y] of line) { w = Math.min(w, x); s = Math.min(s, y); e = Math.max(e, x); n = Math.max(n, y); }
  return [w, s, e, n].map(round);
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const item of ['index.html', 'manifest.webmanifest', 'app', 'data']) {
  fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true });
}

// List of people files, so the app never requests a file that does not exist (a 404 is logged as a console error)
const peopleDir = path.join(out, 'data', 'people');
const peopleIds = fs.existsSync(peopleDir) ? fs.readdirSync(peopleDir).filter((f) => f.endsWith('.json') && f !== 'index.json').map((f) => f.slice(0, -5)) : [];
fs.writeFileSync(path.join(peopleDir, 'index.json'), JSON.stringify(peopleIds));
// Same for the Wikipedia lead paragraphs (data/extracts/<id>.json)
const extractsDir = path.join(out, 'data', 'extracts');
fs.mkdirSync(extractsDir, { recursive: true });
fs.writeFileSync(path.join(extractsDir, 'index.json'), JSON.stringify(fs.readdirSync(extractsDir).filter((f) => f.endsWith('.json') && f !== 'index.json').map((f) => f.slice(0, -5))));

// Derived per-city data
const cities = readJson(path.join(root, 'data', 'cities.json'));

// Street length in meters (sum of all segments)
function lineLength(g) {
  const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
  let m = 0;
  for (const l of lines) for (let i = 1; i < l.length; i++) {
    const [x1, y1] = l[i - 1], [x2, y2] = l[i];
    const k = Math.cos(((y1 + y2) / 2) * Math.PI / 180);
    m += Math.hypot((x2 - x1) * k, y2 - y1) * 111320;
  }
  return m;
}
// Pairs of streets that share a point (OSM ways meet in shared nodes)
function crossings(fc) {
  const at = new Map();
  for (const f of fc.features) {
    const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const l of lines) for (const c of l) {
      const k = c[0].toFixed(6) + ',' + c[1].toFixed(6);
      if (!at.has(k)) at.set(k, new Set());
      at.get(k).add(f.properties.street_id);
    }
  }
  const pairs = new Set();
  for (const ids of at.values()) {
    if (ids.size < 2) continue;
    const a = [...ids].sort();
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) pairs.add(a[i] + '|' + a[j]);
  }
  return [...pairs].map((p) => p.split('|'));
}
const cityBbox = {}; // written into the built cities.json, used by "Oko mene" to find the user's city
for (const { id } of cities) {
  const dir = path.join(out, 'data', 'cities', id);
  const geojsonFile = path.join(dir, 'streets.geojson');
  if (!fs.existsSync(geojsonFile)) { console.warn(`${id}: no streets.geojson yet, skipping derived data`); continue; }
  const streets = readJson(geojsonFile);
  const list = streets.features.map((f) => ({
    id: f.properties.street_id,
    name: f.properties.osm_name,
    bbox: bboxOf(f.geometry.coordinates),
    len: Math.round(lineLength(f.geometry)),
    ...(f.properties.highway ? { highway: f.properties.highway } : {}),
    ...(f.properties.osm_etymology_wikidata ? { etym: f.properties.osm_etymology_wikidata } : {}),
    ...(f.properties.osm_old_names ? { old: f.properties.osm_old_names } : {}),
  }));
  const all = bboxOf(list.map((s) => [[s.bbox[0], s.bbox[1]], [s.bbox[2], s.bbox[3]]]));
  fs.writeFileSync(path.join(dir, 'streets_index.json'), JSON.stringify({ bbox: all, streets: list, crossings: crossings(streets) }));
  cityBbox[id] = all;

  const city = readJson(path.join(dir, 'city.json'));
  const wantPmtiles = city.geometry_format === 'pmtiles' || forcePmtiles.has(id);
  let hasTippecanoe = true;
  try { execFileSync('tippecanoe', ['--version'], { stdio: 'ignore' }); } catch { hasTippecanoe = false; }
  if (wantPmtiles && !hasTippecanoe) {
    // Local development without tippecanoe: serve the city as geojson instead
    console.warn(`${id}: tippecanoe not found, building as geojson`);
    fs.writeFileSync(path.join(dir, 'city.json'), JSON.stringify({ ...city, geometry_format: 'geojson' }, null, 2));
  } else if (wantPmtiles) {
    execFileSync('tippecanoe', ['-o', path.join(dir, 'streets.pmtiles'), '-l', 'streets', '-zg', '-Z10',
      '--drop-densest-as-needed', '--no-tile-size-limit', '--force', '--quiet', geojsonFile], { stdio: 'inherit' });
    fs.rmSync(geojsonFile); // the app only needs the tiles for this city
    if (forcePmtiles.has(id)) {
      // Tell the app (served from this build only) to use pmtiles for this city
      fs.writeFileSync(path.join(dir, 'city.json'), JSON.stringify({ ...city, geometry_format: 'pmtiles' }, null, 2));
    }
    console.log(`${id}: built streets.pmtiles`);
  }
}

fs.writeFileSync(path.join(out, 'data', 'cities.json'), JSON.stringify(cities.map((c) => (cityBbox[c.id] ? { ...c, bbox: cityBbox[c.id] } : c)), null, 2));

// Optional generated data the app reads: make sure it exists (avoids 404s before the first fetch)
for (const f of ['wikidata_labels.json']) if (!fs.existsSync(path.join(out, 'data', f))) fs.writeFileSync(path.join(out, 'data', f), '{}');

let version = Date.now().toString(36);
try { version = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch { /* not a git checkout */ }
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').replace('__VERSION__', version);
fs.writeFileSync(path.join(out, 'sw.js'), sw);
fs.writeFileSync(path.join(out, 'version.txt'), version + '\n');
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('Site built in', out, 'version', version);
