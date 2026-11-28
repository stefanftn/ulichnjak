import { toLatin } from './translit.js';

/* global maplibregl */
const BASEMAP = 'https://tiles.openfreemap.org/styles/positron';
const COLORS = { history: '#1d5fbf', current: '#d08a12', none: '#a3a9b1', selected: '#e4472b' };

const state = {
  script: loadPref('script', 'lat'),
  city: null,
  streets: null,
  byId: new Map(),
  names: {},
  sources: {},
  wd: {},
  people: new Map(),
  selected: null,
  searchIndex: [],
};

// ---------- pomoćne ----------
function loadPref(k, fb) { try { return localStorage.getItem('ulichnjak:' + k) || fb; } catch { return fb; } }
function savePref(k, v) { try { localStorage.setItem('ulichnjak:' + k, v); } catch { /* nema skladišta */ } }
const t = (s) => (s == null ? '' : state.script === 'lat' ? toLatin(String(s)) : String(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const T = (s) => esc(t(s));
const norm = (s) => toLatin(s || '').toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[̀-ͯ]/g, '');
async function getJson(url, fallback) {
  try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return await r.json(); }
  catch (e) { if (fallback !== undefined) return fallback; throw e; }
}

function streetStatus(id) {
  const e = state.names[id];
  if (!e?.periods?.length) return 'none';
  return e.periods.length > 1 ? 'history' : 'current';
}
function kindOf(props) {
  if (props.highway === 'square') return 'Трг';
  if (props.highway === 'pedestrian') return 'Пешачка зона';
  return 'Улица';
}
function years(p) {
  if (p.from == null && p.to == null) return 'период непознат';
  return `${p.from ?? '?'} – ${p.to ?? 'данас'}`;
}

// ---------- podaci ----------
async function loadCity(cityId) {
  const base = `data/cities/${cityId}`;
  const [city, streets, names, sources, wd, boundary] = await Promise.all([
    getJson(`${base}/city.json`),
    getJson(`${base}/streets.geojson`, { type: 'FeatureCollection', features: [] }),
    getJson(`${base}/names.json`, {}),
    getJson(`${base}/sources.json`, {}),
    getJson('data/wikidata_cache.json', {}),
    getJson(`${base}/boundary.geojson`, null),
  ]);
  Object.assign(state, { city, streets, names, sources, wd, boundary });
  state.byId.clear();
  for (const f of streets.features) {
    f.properties.st = streetStatus(f.properties.street_id);
    state.byId.set(f.properties.street_id, f);
  }
  buildSearchIndex();
}

async function getPerson(id) {
  if (state.people.has(id)) return state.people.get(id);
  let p = await getJson(`data/people/${encodeURIComponent(id)}.json`, null);
  const w = state.wd[id];
  if (!p && w) {
    p = { id, type: w.gender ? 'osoba' : 'pojam', name: w.label_sr || w.label_en || id, born: w.born, died: w.died,
      short_bio: w.description_sr || w.description_en, wikipedia_sr: w.wikipedia_sr, image: w.image ? { commons_file: w.image } : null, from_wikidata: true };
  } else if (p && w) {
    p = { born: w.born, died: w.died, wikipedia_sr: w.wikipedia_sr, image: w.image ? { commons_file: w.image } : null, ...p };
  }
  if (!p) p = { id, name: id, unknown: true };
  state.people.set(id, p);
  return p;
}

// ---------- mapa ----------
const map = new maplibregl.Map({
  container: 'map',
  style: BASEMAP,
  center: [20.6403, 44.8708],
  zoom: 13,
  attributionControl: { compact: true },
  hash: false,
});
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.addControl(new maplibregl.GeolocateControl({ trackUserLocation: false }), 'top-right');

const baseLabelLayers = [];
function rememberBaseLabels() {
  for (const layer of map.getStyle().layers) {
    if (layer.type !== 'symbol') continue;
    const tf = map.getLayoutProperty(layer.id, 'text-field');
    if (tf && JSON.stringify(tf).includes('"name')) baseLabelLayers.push(layer.id);
  }
}
function applyBaseLabels() {
  const expr = state.script === 'lat'
    ? ['coalesce', ['get', 'name:sr-Latn'], ['get', 'name:latin'], ['get', 'name']]
    : ['coalesce', ['get', 'name:sr'], ['get', 'name'], ['get', 'name:latin']];
  for (const id of baseLabelLayers) map.setLayoutProperty(id, 'text-field', expr);
}

function addStreetLayers() {
  const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
  if (state.boundary) {
    map.addSource('boundary', { type: 'geojson', data: state.boundary });
    map.addLayer({ id: 'boundary', type: 'line', source: 'boundary',
      paint: { 'line-color': '#1d3f72', 'line-opacity': 0.35, 'line-width': 1.5, 'line-dasharray': [3, 2] } }, firstSymbol);
  }
  map.addSource('streets', { type: 'geojson', data: state.streets, promoteId: 'street_id' });
  // Zum mora biti spolja (MapLibre dozvoljava samo jedan "interpolate" po zumu), a stanje ulice unutra
  const mult = ['case',
    ['boolean', ['feature-state', 'selected'], false], 3,
    ['boolean', ['feature-state', 'hover'], false], 2.6,
    ['match', ['get', 'st'], 'history', 2, 'current', 1.7, 1.2]];
  map.addLayer({
    id: 'streets-line', type: 'line', source: 'streets',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['case',
        ['boolean', ['feature-state', 'selected'], false], COLORS.selected,
        ['match', ['get', 'st'], 'history', COLORS.history, 'current', COLORS.current, COLORS.none]],
      'line-width': ['interpolate', ['linear'], ['zoom'], 12, ['*', mult, 0.6], 14, ['*', mult, 1.2], 16, ['*', mult, 2.6], 18, ['*', mult, 6]],
      'line-opacity': ['match', ['get', 'st'], 'none', 0.75, 0.95],
    },
  }, firstSymbol);
  // Široki nevidljivi sloj da se lakše pogodi ulica prstom
  map.addLayer({ id: 'streets-hit', type: 'line', source: 'streets',
    paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 8, 16, 18, 18, 28] } });

  let hovered = null;
  map.on('mousemove', 'streets-hit', (e) => {
    const id = e.features[0]?.properties.street_id;
    if (id === hovered) return;
    if (hovered) map.setFeatureState({ source: 'streets', id: hovered }, { hover: false });
    hovered = id;
    if (id) map.setFeatureState({ source: 'streets', id }, { hover: true });
    map.getCanvas().style.cursor = 'pointer';
  });
  map.on('mouseleave', 'streets-hit', () => {
    if (hovered) map.setFeatureState({ source: 'streets', id: hovered }, { hover: false });
    hovered = null;
    map.getCanvas().style.cursor = '';
  });
  map.on('click', (e) => {
    const f = map.queryRenderedFeatures(e.point, { layers: ['streets-hit'] })[0];
    if (f) selectStreet(f.properties.street_id, { fly: false });
    else closeCard();
  });
}

function fitCity() {
  const b = new maplibregl.LngLatBounds();
  for (const f of state.streets.features) for (const line of f.geometry.coordinates) for (const c of line) b.extend(c);
  if (!b.isEmpty()) map.fitBounds(b, { padding: 40, duration: 0 });
  else map.jumpTo({ center: state.city.center, zoom: state.city.zoom });
}

function streetBounds(f) {
  const b = new maplibregl.LngLatBounds();
  for (const line of f.geometry.coordinates) for (const c of line) b.extend(c);
  return b;
}

// ---------- izbor ulice i kartica ----------
function selectStreet(id, { fly = true } = {}) {
  const f = state.byId.get(id);
  if (!f) return;
  if (state.selected) map.setFeatureState({ source: 'streets', id: state.selected }, { selected: false });
  state.selected = id;
  map.setFeatureState({ source: 'streets', id }, { selected: true });
  if (fly) {
    const mobile = window.innerWidth <= 700;
    map.fitBounds(streetBounds(f), {
      padding: mobile ? { top: 40, bottom: window.innerHeight * 0.55, left: 30, right: 30 } : { top: 60, bottom: 60, left: 60, right: 440 },
      maxZoom: 17, duration: 700,
    });
  }
  history.replaceState(null, '', '#u=' + encodeURIComponent(id));
  renderCard();
}

function closeCard() {
  if (state.selected) map.setFeatureState({ source: 'streets', id: state.selected }, { selected: false });
  state.selected = null;
  document.getElementById('card').hidden = true;
  document.body.classList.remove('card-open');
  history.replaceState(null, '', location.pathname + location.search);
}

async function renderCard() {
  const id = state.selected;
  if (!id) return;
  const f = state.byId.get(id);
  const p = f.properties;
  const entry = state.names[id];
  const periods = entry?.periods || [];
  const current = periods[0];
  const card = document.getElementById('card');
  const body = document.getElementById('cardBody');

  // izvori: redni brojevi po redosledu pojavljivanja
  const srcOrder = [];
  for (const per of periods) for (const s of per.sources || []) if (!srcOrder.includes(s)) srcOrder.push(s);
  const refs = (list) => (list || []).map((s) => {
    const n = srcOrder.indexOf(s) + 1;
    return `<a href="#izvor-${n}" title="${esc(t(state.sources[s]?.title || s))}">[${n}]</a>`;
  }).join('');
  const badge = (per) => per.status === 'potvrdjeno'
    ? `<span class="badge ok">${T('потврђено')}</span>`
    : `<span class="badge unsure">${T('непотврђено')}</span>`;

  let html = `<div class="street-plate">${T(current?.name || p.osm_name)}</div>
    <p class="street-kind">${T(kindOf(p))} · ${T(state.city.name)}</p>`;

  if (!entry) {
    html += `<h3>${T('Порекло назива')}</h3><div class="empty-state">${T('За ову улицу још немамо истражене податке.')}`;
    const q = p.osm_etymology_wikidata?.split(';')[0];
    if (q && state.wd[q]) {
      html += `<div class="osm-hint">${T('Према OpenStreetMap-у, назив је по:')} <b>${T(state.wd[q].label_sr || state.wd[q].label_en)}</b>${state.wd[q].description_sr ? ' — ' + T(state.wd[q].description_sr) : ''} <span class="badge unsure">${T('непотврђено')}</span></div>`;
    } else if (p.osm_etymology) {
      html += `<div class="osm-hint">${T('Према OpenStreetMap-у:')} ${T(p.osm_etymology)} <span class="badge unsure">${T('непотврђено')}</span></div>`;
    }
    if (p.osm_old_names?.length) html += `<div class="osm-hint">${T('Ранији назив према OpenStreetMap-у:')} ${T(p.osm_old_names.join(', '))}</div>`;
    html += `</div>`;
    body.innerHTML = html;
  } else {
    html += `<h3>${T('По коме носи назив')} ${badge(current)}</h3><div id="namesakes"></div>`;
    html += `<h3>${T('Историја назива')}</h3><ol class="timeline">`;
    periods.forEach((per, i) => {
      html += `<li class="${per.to == null ? 'now' : ''}">
        <div class="tl-years">${T(years(per))}</div>
        <div class="tl-name">${T(per.name)} ${i > 0 ? badge(per) : ''}</div>
        <div class="tl-after" data-after="${i > 0 ? esc((per.named_after || []).join(',')) : ''}"></div>
        ${per.note ? `<div class="tl-note">${T(per.note)}</div>` : ''}
        <div class="src-refs">${refs(per.sources)}</div>
      </li>`;
    });
    html += `</ol>`;
    if (srcOrder.length) {
      html += `<h3>${T('Извори')}</h3><ol class="sources">` + srcOrder.map((s, i) => {
        const src = state.sources[s] || { title: s };
        const meta = [src.author, src.year].filter(Boolean).join(', ');
        const title = src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${T(src.title)}</a>` : T(src.title);
        return `<li id="izvor-${i + 1}">${title}${meta ? ' — ' + T(meta) : ''}</li>`;
      }).join('') + `</ol>`;
    }
    body.innerHTML = html;

    // osobe za trenutni naziv
    const box = body.querySelector('#namesakes');
    const ids = current.named_after || [];
    if (!ids.length) {
      box.innerHTML = `<div class="descriptive">${T(current.note || 'Описни назив, не носи име особе.')}</div>`;
    } else {
      const persons = await Promise.all(ids.map(getPerson));
      if (state.selected !== id) return;
      box.innerHTML = persons.map(namesakeHtml).join('');
    }
    // imena osoba u vremenskoj liniji
    for (const el of body.querySelectorAll('.tl-after')) {
      const list = el.dataset.after ? el.dataset.after.split(',') : [];
      if (!list.length) continue;
      const ps = await Promise.all(list.map(getPerson));
      if (state.selected !== id) return;
      el.innerHTML = T('По: ') + ps.map((x) => `<b>${T(x.name)}</b>${x.born || x.died ? ` (${x.born ?? '?'}–${x.died ?? ''})` : ''}`).join(', ');
    }
  }
  card.hidden = false;
  card.scrollTop = 0;
  document.body.classList.add('card-open');
}

function namesakeHtml(p) {
  const img = p.image?.commons_file
    ? `<img loading="lazy" alt="" src="https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(p.image.commons_file)}?width=160">` : '';
  const yrs = p.born || p.died ? `${p.born ?? '?'} – ${p.died ?? ''}` : '';
  return `<div class="namesake">${img}<div>
    <div class="namesake-name">${T(p.name)}</div>
    ${yrs ? `<div class="namesake-years">${esc(yrs)}</div>` : ''}
    ${p.short_bio ? `<p class="namesake-bio">${T(p.short_bio)}</p>` : ''}
    ${p.wikipedia_sr ? `<a href="${esc(p.wikipedia_sr)}" target="_blank" rel="noopener">${T('Википедија')} →</a>` : ''}
  </div></div>`;
}

// ---------- pretraga ----------
function buildSearchIndex() {
  state.searchIndex = state.streets.features.map((f) => {
    const id = f.properties.street_id;
    const periods = state.names[id]?.periods || [];
    const current = periods[0]?.name || f.properties.osm_name;
    const older = periods.slice(1).map((p) => p.name).concat(f.properties.osm_old_names || []);
    return { id, current, older, key: norm(current), keyOld: older.map(norm), st: f.properties.st };
  }).sort((a, b) => a.current.localeCompare(b.current, 'sr'));
}

const searchEl = document.getElementById('search');
const resultsEl = document.getElementById('searchResults');
let activeIdx = -1;
function runSearch() {
  const q = norm(searchEl.value.trim());
  if (!q) { resultsEl.hidden = true; return; }
  const hits = [];
  for (const it of state.searchIndex) {
    if (it.key.includes(q)) hits.push({ it, old: null, score: it.key.startsWith(q) ? 0 : 1 });
    else {
      const i = it.keyOld.findIndex((k) => k.includes(q));
      if (i >= 0) hits.push({ it, old: it.older[i], score: 2 });
    }
  }
  hits.sort((a, b) => a.score - b.score);
  const top = hits.slice(0, 12);
  activeIdx = top.length ? 0 : -1;
  resultsEl.innerHTML = top.length
    ? top.map((h, i) => `<li role="option" data-id="${esc(h.it.id)}" aria-selected="${i === 0}">
        <span class="dot" style="background:${COLORS[h.it.st]}"></span>
        <span>${T(h.it.current)}${h.old ? ` <small style="color:var(--muted)">(${T('раније')}: ${T(h.old)})</small>` : ''}</span></li>`).join('')
    : `<li class="empty">${T('Нема резултата')}</li>`;
  resultsEl.hidden = false;
}
function pickResult(id) {
  resultsEl.hidden = true;
  searchEl.value = '';
  searchEl.blur();
  selectStreet(id);
}
searchEl.addEventListener('input', runSearch);
searchEl.addEventListener('keydown', (e) => {
  const items = [...resultsEl.querySelectorAll('li[data-id]')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!items.length) return;
    activeIdx = (activeIdx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((li, i) => li.setAttribute('aria-selected', i === activeIdx));
  } else if (e.key === 'Enter' && items[activeIdx]) {
    pickResult(items[activeIdx].dataset.id);
  } else if (e.key === 'Escape') { resultsEl.hidden = true; }
});
resultsEl.addEventListener('click', (e) => { const li = e.target.closest('li[data-id]'); if (li) pickResult(li.dataset.id); });
document.addEventListener('click', (e) => { if (!e.target.closest('.search')) resultsEl.hidden = true; });

// ---------- pismo ----------
function applyScript() {
  document.body.dataset.script = state.script;
  document.documentElement.lang = state.script === 'lat' ? 'sr-Latn' : 'sr-Cyrl';
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-tp]')) el.placeholder = t(el.dataset.tp);
  if (state.city) document.getElementById('cityName').textContent = t(state.city.name);
  if (map.isStyleLoaded() && baseLabelLayers.length) applyBaseLabels();
  updateStats();
  if (state.selected) renderCard();
  if (!resultsEl.hidden) runSearch();
}
document.getElementById('scriptToggle').addEventListener('click', () => {
  state.script = state.script === 'lat' ? 'cyr' : 'lat';
  savePref('script', state.script);
  applyScript();
});
document.getElementById('cardClose').addEventListener('click', closeCard);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.activeElement !== searchEl) closeCard(); });

function updateStats() {
  if (!state.streets) return;
  const total = state.streets.features.length;
  const done = state.streets.features.filter((f) => f.properties.st !== 'none').length;
  document.getElementById('stats').textContent = t(`${done} од ${total} улица истражено`);
}

// ---------- pokretanje ----------
(async function start() {
  applyScript();
  const cities = await getJson('data/cities.json');
  const cityId = cities[0].id; // za sada jedan grad; izbor grada dolazi kad ih bude više
  await loadCity(cityId);
  document.title = `${t('Уличњак')} — ${t(state.city.name)}`;
  if (!map.loaded()) await new Promise((r) => map.once('load', r));
  rememberBaseLabels();
  addStreetLayers();
  applyScript();
  fitCity();
  document.getElementById('loading').hidden = true;
  const m = location.hash.match(/^#u=(.+)$/);
  if (m) selectStreet(decodeURIComponent(m[1]));
})().catch((e) => {
  console.error(e);
  document.getElementById('loading').textContent = 'Greška pri učitavanju: ' + e.message;
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
