import { toLatin } from './translit.js';

/* global maplibregl, pmtiles */
const BASEMAP = 'https://tiles.openfreemap.org/styles/positron';
// One street colour (turquoise); the selected street is orange
const COLORS = { street: '#1fb5ad', hover: '#13857f', selected: '#ff8a00' };
const MOBILE_MAX = 700;

const state = {
  cities: [],
  city: null,          // city.json of the active city
  index: null,         // streets_index.json: { bbox, streets: [{ id, name, bbox, old? }] }
  byId: new Map(),     // street id -> index entry
  names: {},
  sources: {},
  wd: {},
  people: new Map(),
  selected: null,
  hovered: null,
  searchIndex: [],
  ready: false,
};

// ---------- helpers ----------
function loadPref(k, fb) { try { return localStorage.getItem('ulichnjak:' + k) || fb; } catch { return fb; } }
function savePref(k, v) { try { localStorage.setItem('ulichnjak:' + k, v); } catch { /* storage unavailable */ } }
// UI strings and data are stored in Cyrillic and always shown in Latin script
// Long dashes are never shown: they are replaced by a plain hyphen
const t = (s) => (s == null ? '' : toLatin(String(s)).replace(/[\u2013\u2014]/g, '-'));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const T = (s) => esc(t(s));
const norm = (s) => toLatin(s || '').toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[̀-ͯ]/g, '');
async function getJson(url, fallback) {
  try { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return await r.json(); }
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
// former: for a former name an open end means "unknown", not "until today"
function years(p, former = false) {
  if (p.from == null && p.to == null) return 'период непознат';
  if (former && p.to == null) return `од ${p.from}`;
  if (p.from == null) return `до ${p.to}`;
  return `${p.from} - ${p.to ?? 'данас'}`;
}

// ---------- URL state: #city=<id>&street=<street_id> ----------
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  return { city: p.get('city'), street: p.get('street') };
}
function writeHash() {
  const p = new URLSearchParams();
  if (state.city) p.set('city', state.city.id);
  if (state.selected) p.set('street', state.selected);
  history.replaceState(null, '', '#' + p.toString());
}

// ---------- data ----------
async function loadCityData(cityId) {
  const base = `data/cities/${cityId}`;
  const [city, index, names, sources, boundary] = await Promise.all([
    getJson(`${base}/city.json`),
    getJson(`${base}/streets_index.json`, { bbox: null, streets: [] }),
    getJson(`${base}/names.json`, {}),
    getJson(`${base}/sources.json`, {}),
    getJson(`${base}/boundary.geojson`, null),
  ]);
  Object.assign(state, { city, index, names, sources, boundary });
  state.byId = new Map(index.streets.map((s) => [s.id, s]));
  buildSearchIndex();
}

async function getPerson(id) {
  if (state.people.has(id)) return state.people.get(id);
  if (!state.peopleIndex) state.peopleIndex = new Set(await getJson('data/people/index.json', []));
  let p = state.peopleIndex.has(id) ? await getJson(`data/people/${encodeURIComponent(id)}.json`, null) : null;
  const w = state.wd[id];
  if (!p && w) {
    p = { id, type: w.gender ? 'osoba' : 'pojam', name: w.label_sr || w.label_en || id, born: w.born, died: w.died,
      short_bio: w.description_sr || w.description_en, wikipedia_sr: w.wikipedia_sr, image: w.image ? { commons_file: w.image } : null, from_wikidata: true };
  } else if (p && w) {
    p = { born: w.born, died: w.died, wikipedia_sr: w.wikipedia_sr, image: w.image ? { commons_file: w.image } : null, ...p };
  }
  if (!p) p = { id, name: id, unknown: true };
  if (!state.extractIndex) state.extractIndex = new Set(await getJson('data/extracts/index.json', []));
  if (state.extractIndex.has(id)) p = { ...p, extract: await getJson(`data/extracts/${encodeURIComponent(id)}.json`, null) };
  state.people.set(id, p);
  return p;
}

// ---------- map ----------
const protocol = new pmtiles.Protocol();
maplibregl.addProtocol('pmtiles', protocol.tile);

const map = new maplibregl.Map({
  container: 'map',
  style: BASEMAP,
  center: [20.64, 44.87],
  zoom: 12,
  attributionControl: { compact: true, customAttribution: `<a href="#" id="aboutLink">${toLatin('О пројекту и изворима')}</a>` },
});
// Compass: shows the map rotation; a click turns the map back to north-up
map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'top-right');
// Show/hide namesake photos on streets (below the compass)
map.addControl({
  onAdd() {
    const div = document.createElement('div');
    div.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    div.innerHTML = '<button id="pinsToggle" type="button" class="pins-toggle" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="5.5"/><path d="M12 14.5V21"/><circle cx="12" cy="8" r="1.8"/><path d="M8.8 12.2c.7-1.4 1.8-2.1 3.2-2.1s2.5.7 3.2 2.1"/></svg></button>';
    return div;
  },
  onRemove() {},
}, 'top-right');

const baseLabelLayers = [];
function rememberBaseLabels() {
  for (const layer of map.getStyle().layers) {
    if (layer.type !== 'symbol') continue;
    const tf = map.getLayoutProperty(layer.id, 'text-field');
    if (tf && JSON.stringify(tf).includes('"name')) baseLabelLayers.push(layer.id);
  }
}
function applyBaseLabels() {
  const expr = ['coalesce', ['get', 'name:sr-Latn'], ['get', 'name:latin'], ['get', 'name']];
  for (const id of baseLabelLayers) map.setLayoutProperty(id, 'text-field', expr);
}

const isVector = () => state.city?.geometry_format === 'pmtiles';
const featureRef = (id) => (isVector() ? { source: 'streets', sourceLayer: 'streets', id } : { source: 'streets', id });

// Street status ("st") comes from names.json, so it is applied as feature-state for both source types
function applyStatusStates() {
  for (const s of state.index.streets) map.setFeatureState(featureRef(s.id), { st: streetStatus(s.id) });
}

function removeCityLayers() {
  clearPins();
  for (const id of ['streets-hit', 'streets-line', 'boundary']) if (map.getLayer(id)) map.removeLayer(id);
  for (const id of ['streets', 'boundary']) if (map.getSource(id)) map.removeSource(id);
}

function addCityLayers() {
  const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
  if (state.boundary) {
    map.addSource('boundary', { type: 'geojson', data: state.boundary });
    map.addLayer({ id: 'boundary', type: 'line', source: 'boundary',
      paint: { 'line-color': '#2c5a69', 'line-opacity': 0.4, 'line-width': 1.5, 'line-dasharray': [3, 2] } }, firstSymbol);
  }
  if (!state.index.streets.length) return; // streets not fetched yet
  const base = new URL(`data/cities/${state.city.id}/`, location.href).href;
  if (isVector()) {
    map.addSource('streets', { type: 'vector', url: `pmtiles://${base}streets.pmtiles`, promoteId: { streets: 'street_id' } });
  } else {
    map.addSource('streets', { type: 'geojson', data: `${base}streets.geojson`, promoteId: 'street_id' });
  }
  const layerSrc = isVector() ? { source: 'streets', 'source-layer': 'streets' } : { source: 'streets' };
  // Zoom must be the outermost interpolate (MapLibre allows only one), state goes inside
  const mult = ['case',
    ['boolean', ['feature-state', 'selected'], false], 3,
    ['boolean', ['feature-state', 'hover'], false], 2.6,
    1.6];
  map.addLayer({
    id: 'streets-line', type: 'line', ...layerSrc,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['case',
        ['boolean', ['feature-state', 'selected'], false], COLORS.selected,
        ['boolean', ['feature-state', 'hover'], false], COLORS.hover,
        COLORS.street],
      'line-width': ['interpolate', ['linear'], ['zoom'], 12, ['*', mult, 0.6], 14, ['*', mult, 1.2], 16, ['*', mult, 2.6], 18, ['*', mult, 6]],
      'line-opacity': 0.9,
    },
  }, firstSymbol);
  // Wide invisible layer so streets are easy to hit with a finger
  map.addLayer({ id: 'streets-hit', type: 'line', ...layerSrc,
    paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 8, 16, 18, 18, 28] } });
  applyStatusStates();
}

map.on('mousemove', 'streets-hit', (e) => {
  const id = e.features[0]?.properties.street_id;
  if (id === state.hovered) return;
  if (state.hovered) map.setFeatureState(featureRef(state.hovered), { hover: false });
  state.hovered = id;
  if (id) map.setFeatureState(featureRef(id), { hover: true });
  map.getCanvas().style.cursor = 'pointer';
});
map.on('mouseleave', 'streets-hit', () => {
  if (state.hovered) map.setFeatureState(featureRef(state.hovered), { hover: false });
  state.hovered = null;
  map.getCanvas().style.cursor = '';
});
map.on('click', (e) => {
  if (!map.getLayer('streets-hit')) return;
  const f = map.queryRenderedFeatures(e.point, { layers: ['streets-hit'] })[0];
  if (f) selectStreet(f.properties.street_id, { fly: false });
  else closeCard();
});

function fitCity({ animate = false } = {}) {
  const b = state.index.bbox;
  if (b) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 40, duration: animate ? 600 : 0 });
  else if (state.city.center) map.jumpTo({ center: state.city.center, zoom: state.city.zoom || 13 });
}

// ---------- street selection and card ----------
function selectStreet(id, { fly = true } = {}) {
  const s = state.byId.get(id);
  if (!s) return;
  if (state.selected) map.setFeatureState(featureRef(state.selected), { selected: false });
  state.selected = id;
  map.setFeatureState(featureRef(id), { selected: true });
  for (const [pid, m] of pins) m.getElement().firstChild.classList.toggle('selected', pid === id);
  setTimeout(schedulePins, 50); // the card may now cover some pins
  if (fly) {
    const mobile = window.innerWidth <= MOBILE_MAX;
    map.fitBounds([[s.bbox[0], s.bbox[1]], [s.bbox[2], s.bbox[3]]], {
      padding: mobile ? { top: 40, bottom: window.innerHeight * 0.55, left: 30, right: 30 } : { top: 60, bottom: 60, left: 440, right: 60 },
      maxZoom: 17, duration: 700,
    });
  }
  writeHash();
  renderCard();
}

function closeCard() {
  if (state.selected) map.setFeatureState(featureRef(state.selected), { selected: false });
  state.selected = null;
  const card = document.getElementById('card');
  card.hidden = true;
  card.classList.remove('expanded');
  document.body.classList.remove('card-open');
  schedulePins();
  writeHash();
}

// Feature properties (highway type, OSM etymology) are taken from a small per-city lookup built from the index
// so the card does not depend on which tiles are currently loaded.
async function renderCard() {
  const id = state.selected;
  if (!id) return;
  const s = state.byId.get(id);
  const props = s;
  const entry = state.names[id];
  const periods = entry?.periods || [];
  const current = periods[0];
  const card = document.getElementById('card');
  const body = document.getElementById('cardBody');

  const hint = { history: 'Познати су и стари називи', current: 'Познато порекло назива', none: 'Још није истражено' }[streetStatus(id)];
  let html = `<div class="card-hero">${state.here === id ? `<div class="here-badge">${T('Овде си сада')}</div>` : ''}<div class="street-plate">${T(current?.name || s.name)}</div>
    <div class="hero-meta"><span>${T(kindOf(props))}</span><span>${T(state.city.name)}</span><span>${T(hint)}</span></div></div>`;

  if (!entry) {
    html += `<section class="section"><h3>${T('Порекло назива')}</h3><div class="empty-state">${T('За ову улицу још немамо истражене податке.')}`;
    const q = props.etym?.split(';')[0];
    if (q && state.wd[q]) {
      html += `<div class="osm-hint">${T('Према OpenStreetMap-у, назив је по:')} <b>${T(state.wd[q].label_sr || state.wd[q].label_en)}</b>${state.wd[q].description_sr ? ', ' + T(state.wd[q].description_sr) : ''}</div>`;
    }
    if (s.old?.length) html += `<div class="osm-hint">${T('Ранији назив према OpenStreetMap-у:')} ${T(s.old.join(', '))}</div>`;
    html += `</div></section>`;
    body.innerHTML = html;
  } else {
    html += `<section class="section"><h3>${T('По коме носи назив')}</h3><div id="namesakes"></div></section>`;
    if (periods.length > 1) {
      html += `<section class="section"><h3>${T('Ранији називи')}</h3><ol class="timeline">`;
      periods.slice(1).forEach((per) => {
        html += `<li>
          <div class="tl-years">${T(years(per, true))}</div>
          <div class="tl-name">${T(per.name)}</div>
          <div class="tl-after" data-after="${esc((per.named_after || []).join(','))}"></div>
          ${per.note ? `<div class="tl-note">${T(per.note)}</div>` : ''}
        </li>`;
      });
      html += `</ol></section>`;
    }
    // Sources and reliability are kept out of the way, in a collapsed section
    const srcOrder = [];
    for (const per of periods) for (const src of per.sources || []) if (!srcOrder.includes(src)) srcOrder.push(src);
    html += `<details class="section details"><summary>${T('Извори и поузданост')}</summary>
      <ul class="reliability">${periods.map((per) => `<li><span>${T(per.name)}</span><span class="${per.status === 'potvrdjeno' ? 'ok' : 'unsure'}">${T(per.status === 'potvrdjeno' ? 'потврђено' : 'непотврђено')}</span></li>`).join('')}</ul>
      <ol class="sources">${srcOrder.map((src) => {
        const x = state.sources[src] || { title: src };
        const meta = [x.author, x.year].filter(Boolean).join(', ');
        const title = x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${T(x.title)}</a>` : T(x.title);
        return `<li>${title}${meta ? ', ' + T(meta) : ''}</li>`;
      }).join('')}</ol></details>`;
    body.innerHTML = html;

    // People behind the current name
    const box = body.querySelector('#namesakes');
    const ids = current.named_after || [];
    if (!ids.length) {
      box.innerHTML = `<div class="descriptive">${T(current.note || 'Описни назив, не носи име особе.')}</div>`;
    } else {
      const persons = await Promise.all(ids.map(getPerson));
      if (state.selected !== id) return;
      box.innerHTML = persons.map((p) => namesakeHtml(p, true)).join('');
    }
    // People behind former names: short line, full paragraph on demand
    for (const el of body.querySelectorAll('.tl-after')) {
      const list = el.dataset.after ? el.dataset.after.split(',') : [];
      if (!list.length) continue;
      const ps = await Promise.all(list.map(getPerson));
      if (state.selected !== id) return;
      // The same person as today's name is not described twice
      const same = (current.named_after || []);
      el.innerHTML = ps.map((p) => (same.includes(p.id) ? `<div class="mini-person same">${T('По истој особи као данашњи назив.')}</div>` : namesakeHtml(p, false))).join('');
    }
  }
  card.hidden = false;
  card.scrollTop = 0;
  document.body.classList.add('card-open');
}

const lifeYears = (p) => (p.born || p.died ? `${p.born ?? '?'} - ${p.died ?? ''}` : '');
function wikiNote(x) {
  const url = `https://sr.wikipedia.org/w/index.php?title=${encodeURIComponent(x.title.replace(/ /g, '_'))}${x.revision ? '&oldid=' + x.revision : ''}`;
  return `<div class="wiki-note">${T('Текст')}: <a href="${esc(url)}" target="_blank" rel="noopener">${T('Википедија')}</a>, CC BY-SA 4.0</div>`;
}
const paragraphs = (text) => text.split('\n').map((p) => `<p>${T(p)}</p>`).join('');

// full: the person behind today's name (photo + paragraph); otherwise a compact block for a former name
function namesakeHtml(p, full) {
  const yrs = lifeYears(p);
  const short = p.short_bio ? `<p class="namesake-bio">${T(p.short_bio)}</p>` : '';
  const ex = p.extract;
  if (full) {
    const img = p.image?.commons_file
      ? `<img loading="lazy" alt="" onerror="this.remove()" src="https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(p.image.commons_file)}?width=200">` : '';
    return `<div class="namesake"><div class="namesake-head">${img}<div>
        <div class="namesake-name">${T(p.name)}</div>
        ${yrs ? `<div class="namesake-years">${esc(yrs)}</div>` : ''}
      </div></div>
      ${ex ? `<div class="namesake-text">${paragraphs(ex.text)}</div>${wikiNote(ex)}` : short}
      ${p.wikipedia_sr ? `<a class="btn-link" href="${esc(p.wikipedia_sr)}" target="_blank" rel="noopener">${T('Цео чланак на Википедији')}</a>` : ''}
    </div>`;
  }
  return `<div class="mini-person">
    <div><b>${T(p.name)}</b>${yrs ? ` <span class="mini-years">${esc(yrs)}</span>` : ''}</div>
    ${short || (ex ? `<p class="namesake-bio">${T(ex.text.split('\n')[0].split(/(?<=\.)\s/)[0])}</p>` : '')}
    ${ex ? `<details class="more"><summary>${T('Више')}</summary><div class="namesake-text">${paragraphs(ex.text)}</div>${wikiNote(ex)}</details>` : ''}
  </div>`;
}


// ---------- search ----------
function buildSearchIndex() {
  state.searchIndex = state.index.streets.map((s) => {
    const periods = state.names[s.id]?.periods || [];
    const current = periods[0]?.name || s.name;
    const older = periods.slice(1).map((p) => p.name).concat(s.old || []);
    return { id: s.id, current, older, key: norm(current), keyOld: older.map(norm) };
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

// ---------- city picker ----------
const cityPicker = document.getElementById('cityPicker');
function renderCityPicker() {
  cityPicker.innerHTML = state.cities.map((c) => `<option value="${esc(c.id)}">${T(c.name)}</option>`).join('');
  cityPicker.value = state.city?.id || '';
  cityPicker.hidden = state.cities.length < 2;
  document.getElementById('cityName').hidden = state.cities.length >= 2;
}
cityPicker.addEventListener('change', () => switchCity(cityPicker.value, { animate: true }));

async function switchCity(cityId, { animate = false, street = null } = {}) {
  if (state.selected) closeCard();
  state.ready = false;
  await loadCityData(cityId);
  savePref('city', cityId);
  removeCityLayers();
  addCityLayers();
  fitCity({ animate });
  applyScript();
  writeHash();
  if (street && state.byId.has(street)) selectStreet(street);
  state.ready = true;
}

// ---------- static texts (transliterated to Latin) ----------
function applyScript() {
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-tp]')) el.placeholder = t(el.dataset.tp);
  translitTree(document.getElementById('about'));
  if (state.city) {
    document.getElementById('cityName').textContent = t(state.city.name);
    document.title = `${t('Уличњак')} - ${t(state.city.name)}`;
  }
  renderCityPicker();
  if (map.isStyleLoaded() && baseLabelLayers.length) applyBaseLabels();
  if (state.selected) renderCard();
  if (!resultsEl.hidden) runSearch();
}
document.getElementById('cardClose').addEventListener('click', closeCard);

// Phone bottom sheet: drag the header up to expand, down to collapse or close
(() => {
  const card = document.getElementById('card');
  let startY = null;
  let dy = 0;
  const isSheet = () => window.matchMedia('(max-width: 700px)').matches;
  card.addEventListener('pointerdown', (e) => {
    if (!isSheet() || !e.target.closest('.card-hero, .card-handle') || e.target.closest('button, a')) return;
    startY = e.clientY;
    dy = 0;
    card.classList.add('dragging');
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener('pointermove', (e) => {
    if (startY == null) return;
    dy = e.clientY - startY;
    card.style.transform = dy > 0 ? `translateY(${dy}px)` : '';
  });
  const end = () => {
    if (startY == null) return;
    startY = null;
    card.classList.remove('dragging');
    card.style.transform = '';
    if (dy < -40) card.classList.add('expanded');
    else if (dy > 120 && !card.classList.contains('expanded')) closeCard();
    else if (dy > 40) card.classList.remove('expanded');
    else if (Math.abs(dy) < 5) card.classList.toggle('expanded');
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
})();
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.activeElement !== searchEl) closeCard(); });


// Transliterates every text node under el, remembering the Cyrillic original
function translitTree(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.__orig === undefined) n.__orig = n.nodeValue;
    n.nodeValue = t(n.__orig);
  }
}

// ---------- about dialog ----------
document.addEventListener('click', (e) => {
  if (e.target.id !== 'aboutLink') return;
  e.preventDefault();
  document.getElementById('about').showModal();
  fetch('version.txt').then((r) => (r.ok ? r.text() : '')).then((v) => {
    document.getElementById('aboutVersion').textContent = v ? 'v ' + v.trim() : '';
  }).catch(() => {});
});
document.getElementById('aboutClose').addEventListener('click', () => document.getElementById('about').close());

// ---------- start ----------
(async function start() {
  applyScript();
  state.cities = await getJson('data/cities.json');
  const fromHash = readHash();
  const wanted = [fromHash.city, loadPref('city', null)].find((id) => id && state.cities.some((c) => c.id === id)) || state.cities[0].id;
  state.wd = await getJson('data/wikidata_cache.json', {});
  if (!map.loaded()) await new Promise((r) => map.once('load', r));
  rememberBaseLabels();
  await switchCity(wanted, { street: fromHash.street });
  document.getElementById('loading').hidden = true;
})().catch((e) => {
  console.error(e);
  document.getElementById('loading').textContent = 'Greška pri učitavanju: ' + e.message;
});

// Hooks for automated tests (tests/smoke.mjs)
// ---------- Pins: when zoomed in, streets in view show a photo of their namesake ----------
const PIN_MIN_ZOOM = 14.5;
const PIN_MAX = 30;
const PIN_GAP = 74; // px between pins (photo + name)
const pins = new Map(); // street_id -> maplibregl.Marker

function pinInfo(id) {
  const cur = state.names[id]?.periods?.[0];
  const q = cur?.named_after?.[0];
  if (!q) return null;
  const w = state.wd[q];
  const name = w?.label_sr || w?.label_en || cur.name;
  const initials = t(name).replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  return { image: w?.image || null, name, initials, street: cur.name, person: !!w?.gender || q.startsWith('L-') };
}

// "Јован Јовановић Змај" -> "Jovan Jovanović Zmaj"; long names keep the last two words
function shortName(name) {
  const clean = name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  if (clean.length <= 22) return clean;
  const w = clean.split(/\s+/);
  return w.length > 2 ? w.slice(-2).join(' ') : clean.slice(0, 21) + '…';
}

function makePin(id, info) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'street-pin';
  el.dataset.id = id;
  el.title = `${t(info.street)}: ${t(info.name)}`;
  el.setAttribute('aria-label', el.title);
  const short = shortName(t(info.street)); // label under the pin: the street's name
  el.innerHTML = info.image
    ? `<img alt="" loading="lazy" src="https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(info.image)}?width=96" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'${esc(info.initials)}'}))">`
    : info.person ? `<span>${esc(info.initials)}</span>`
      : '<span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg></span>';
  // name label under the photo
  const label = document.createElement('div');
  label.className = 'pin-label';
  label.textContent = short;
  label.addEventListener('click', (e) => { e.stopPropagation(); selectStreet(id, { fly: false }); });
  el.addEventListener('click', (e) => { e.stopPropagation(); selectStreet(id, { fly: false }); });
  // MapLibre positions the wrapper with a CSS transform, so the pin itself can scale freely
  const wrap = document.createElement('div');
  wrap.className = 'pin-wrap';
  wrap.appendChild(el);
  wrap.appendChild(label);
  // the pin's tip (bottom of the photo) sits on the street; the label hangs below it
  return new maplibregl.Marker({ element: wrap, anchor: 'top', offset: [0, -53] });
}

function clearPins() {
  for (const m of pins.values()) m.remove();
  pins.clear();
}

// Screen areas covered by the search bar and the card (no pins there)
function underPanels(p) {
  for (const sel of ['.topbar .bar', '#card:not([hidden])', '.maplibregl-ctrl-top-right', '#nearMe']) {
    const r = document.querySelector(sel)?.getBoundingClientRect();
    if (r && p.x > r.left - 24 && p.x < r.right + 24 && p.y > r.top && p.y < r.bottom + 50) return true;
  }
  return false;
}

const pinsBtn = document.getElementById('pinsToggle');
let pinsOn = loadPref('pins') !== 'off';
function renderPinsBtn() {
  pinsBtn.setAttribute('aria-pressed', String(pinsOn));
  pinsBtn.title = t(pinsOn ? 'Сакриј слике на улицама' : 'Прикажи слике на улицама');
  pinsBtn.setAttribute('aria-label', pinsBtn.title);
}
pinsBtn.addEventListener('click', () => {
  pinsOn = !pinsOn;
  savePref('pins', pinsOn ? 'on' : 'off');
  renderPinsBtn();
  if (pinsOn && map.getZoom() < PIN_MIN_ZOOM) toast('Слике се виде када увеличаш мапу.', 2500);
  updatePins();
});
renderPinsBtn();

function updatePins() {
  if (!pinsOn || !map.getLayer('streets-line') || map.getZoom() < PIN_MIN_ZOOM) { clearPins(); return; }
  const c = map.getCanvas();
  const center = { x: c.clientWidth / 2, y: c.clientHeight / 2 };
  // One candidate point per street: the middle of its longest piece on screen
  const best = new Map();
  for (const f of map.queryRenderedFeatures({ layers: ['streets-line'] })) {
    const id = f.properties.street_id;
    if (!state.names[id]?.periods?.[0]?.named_after?.length) continue;
    const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const line of lines) {
      const pts = line.map((x) => map.project(x));
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (len < 40 || (best.get(id)?.len ?? 0) >= len) continue;
      let half = len / 2, i = 1;
      for (; i < pts.length; i++) {
        const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        if (half <= d) break;
        half -= d;
      }
      i = Math.min(i, pts.length - 1);
      const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const p = { x: a.x + ((b.x - a.x) * half) / d, y: a.y + ((b.y - a.y) * half) / d };
      if (p.x < 20 || p.y < 60 || p.x > c.clientWidth - 20 || p.y > c.clientHeight - 10) continue;
      if (underPanels(p)) continue;
      best.set(id, { id, len, p });
    }
  }
  // Pins with a photo first, then the ones closer to the middle of the screen; no two pins too close
  const cand = [...best.values()].map((x) => ({ ...x, info: pinInfo(x.id) })).filter((x) => x.info);
  cand.sort((a, b) => (!!b.info.image - !!a.info.image) || (b.id === state.selected) - (a.id === state.selected)
    || Math.hypot(a.p.x - center.x, a.p.y - center.y) - Math.hypot(b.p.x - center.x, b.p.y - center.y));
  const chosen = [];
  for (const x of cand) {
    if (chosen.length >= PIN_MAX) break;
    if (chosen.some((y) => Math.hypot(x.p.x - y.p.x, x.p.y - y.p.y) < PIN_GAP)) continue;
    chosen.push(x);
  }
  const keep = new Set(chosen.map((x) => x.id));
  for (const [id, m] of pins) if (!keep.has(id)) { m.remove(); pins.delete(id); }
  for (const x of chosen) {
    const lngLat = map.unproject([x.p.x, x.p.y]);
    let m = pins.get(x.id);
    if (!m) { m = makePin(x.id, x.info).setLngLat(lngLat).addTo(map); pins.set(x.id, m); } else m.setLngLat(lngLat);
    m.getElement().firstChild.classList.toggle('selected', x.id === state.selected);
  }
}
let pinTimer = null;
const schedulePins = () => { clearTimeout(pinTimer); pinTimer = setTimeout(updatePins, 120); };
map.on('moveend', schedulePins);
map.on('idle', () => { if (!pins.size && map.getZoom() >= PIN_MIN_ZOOM) schedulePins(); });

// ---------- "Oko mene": where am I and why is this street called like that ----------
const nearMeBtn = document.getElementById('nearMe');
const toastEl = document.getElementById('toast');
const near = { watch: null, follow: true, pos: null, lastCheck: null };
let toastTimer = null;

function toast(msg, ms = 4000) {
  toastEl.textContent = t(msg);
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
}

function meters(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

function setMeOnMap(lngLat, accuracy) {
  const data = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { acc: accuracy || 0 }, geometry: { type: 'Point', coordinates: lngLat } }] };
  if (map.getSource('me')) { map.getSource('me').setData(data); return; }
  map.addSource('me', { type: 'geojson', data });
  // accuracy halo: radius in pixels from meters at the current zoom and latitude
  const k = 40075016.686 * Math.cos((lngLat[1] * Math.PI) / 180); // meters per pixel = k / 2^(zoom + 9)
  const px = (z) => ['max', 12, ['*', ['get', 'acc'], 2 ** (z + 9) / k]];
  map.addLayer({ id: 'me-halo', type: 'circle', source: 'me', paint: {
    'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 10, px(10), 22, px(22)], 'circle-color': '#2f7df6', 'circle-opacity': 0.12 } });
  map.addLayer({ id: 'me-dot', type: 'circle', source: 'me', paint: { 'circle-radius': 7, 'circle-color': '#2f7df6', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
}
function removeMe() {
  for (const id of ['me-dot', 'me-halo']) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource('me')) map.removeSource('me');
}

// Nearest rendered street to a point, in meters (works for geojson and pmtiles cities)
function nearestStreet(lngLat) {
  const p = map.project(lngLat);
  const r = 80;
  const feats = map.queryRenderedFeatures([[p.x - r, p.y - r], [p.x + r, p.y + r]], { layers: ['streets-hit'] });
  const mpp = (40075016.686 * Math.cos((lngLat[1] * Math.PI) / 180)) / 2 ** (map.getZoom() + 9);
  let best = null;
  const segDist = (a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const k = dx || dy ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))) : 0;
    return Math.hypot(a.x + k * dx - p.x, a.y + k * dy - p.y);
  };
  for (const f of feats) {
    const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const line of lines) {
      const pts = line.map((c) => map.project(c));
      for (let i = 1; i < pts.length; i++) {
        const d = segDist(pts[i - 1], pts[i]) * mpp;
        if (!best || d < best.d) best = { id: f.properties.street_id, d };
      }
    }
  }
  return best;
}

function cityAt(lngLat) {
  return state.cities.find((c) => c.bbox && lngLat[0] >= c.bbox[0] && lngLat[0] <= c.bbox[2] && lngLat[1] >= c.bbox[1] && lngLat[1] <= c.bbox[3]);
}

async function locate(lngLat) {
  const here = cityAt(lngLat);
  if (!here) {
    toast('Ван си градова које Уличњак покрива.');
    map.easeTo({ center: lngLat, zoom: Math.max(map.getZoom(), 14), duration: 600 });
    return;
  }
  if (here.id !== state.city.id) {
    toast(`Прелазим на град ${here.name}.`, 2500);
    await switchCity(here.id);
    for (const id of ['me-halo', 'me-dot']) if (map.getLayer(id)) map.moveLayer(id);
  }
  const mobile = window.innerWidth <= MOBILE_MAX;
  map.jumpTo({ center: lngLat, zoom: 17, padding: mobile ? { top: 0, bottom: window.innerHeight * 0.45, left: 0, right: 0 } : { top: 0, bottom: 0, left: 420, right: 0 } });
  await new Promise((res) => (map.loaded() && !map.isMoving() ? res() : map.once('idle', res)));
  checkStreet(lngLat);
}

function checkStreet(lngLat) {
  near.lastCheck = lngLat;
  const best = nearestStreet(lngLat);
  if (!best || best.d > 60) {
    if (state.here) { state.here = null; if (state.selected) renderCard(); }
    toast('Не налазиш се у некој од улица на мапи.');
    return;
  }
  if (best.id === state.here && state.selected === best.id) return;
  state.here = best.id;
  selectStreet(best.id, { fly: false });
}

function onPosition(pos) {
  const lngLat = [pos.coords.longitude, pos.coords.latitude];
  const first = !near.pos;
  near.pos = lngLat;
  nearMeBtn.classList.remove('busy');
  setMeOnMap(lngLat, pos.coords.accuracy);
  if (first) { locate(lngLat); return; }
  if (near.follow) map.easeTo({ center: lngLat, duration: 500 });
  // While walking: re-check the street every ~15 m
  if (!near.lastCheck || meters(near.lastCheck, lngLat) > 15) {
    if (cityAt(lngLat)?.id === state.city.id) {
      map.once('idle', () => {
        // only when the position is on screen (the user may have moved the map away)
        const p = map.project(lngLat), c = map.getCanvas();
        if (p.x >= 0 && p.y >= 0 && p.x <= c.clientWidth && p.y <= c.clientHeight) checkStreet(lngLat);
      });
    }
  }
}

function onPositionError(err) {
  stopNearMe();
  toast(err.code === 1 ? 'Дозволи приступ локацији у подешавањима прегледача.' : 'Локација тренутно није доступна.');
}

function startNearMe() {
  if (!('geolocation' in navigator)) { toast('Овај уређај не подржава локацију.'); return; }
  near.follow = true;
  near.pos = null;
  near.lastCheck = null;
  nearMeBtn.setAttribute('aria-pressed', 'true');
  nearMeBtn.classList.add('busy');
  near.watch = navigator.geolocation.watchPosition(onPosition, onPositionError, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
}
function stopNearMe() {
  if (near.watch != null) navigator.geolocation.clearWatch(near.watch);
  near.watch = null;
  near.pos = null;
  nearMeBtn.setAttribute('aria-pressed', 'false');
  nearMeBtn.classList.remove('busy');
  removeMe();
  if (state.here) { state.here = null; if (state.selected) renderCard(); }
}
nearMeBtn.addEventListener('click', () => (near.watch != null ? stopNearMe() : startNearMe()));
// Moving the map by hand stops following (the dot stays)
map.on('dragstart', () => { near.follow = false; });

window.__ulichnjak = {
  pinCount: () => pins.size,
  // a point on a rendered street that has a known namesake (for the pin test)
  namedStreetPoint() {
    const f = map.queryRenderedFeatures({ layers: ['streets-line'] })
      .find((x) => state.names[x.properties.street_id]?.periods?.[0]?.named_after?.length);
    if (!f) return null;
    const line = f.geometry.type === 'LineString' ? f.geometry.coordinates : f.geometry.coordinates[0];
    return { pt: line[Math.floor(line.length / 2)] };
  },
  zoomTo: (lngLat, zoom) => map.jumpTo({ center: lngLat, zoom }),
  // a point in the middle of a rendered segment of the street (for the "Oko mene" test)
  pointOnStreet(id) {
    const f = map.queryRenderedFeatures({ layers: ['streets-line'] }).find((x) => x.properties.street_id === id);
    if (!f) return null;
    const line = f.geometry.type === 'LineString' ? f.geometry.coordinates : f.geometry.coordinates[0];
    const i = Math.max(1, Math.floor(line.length / 2));
    return [(line[i - 1][0] + line[i][0]) / 2, (line[i - 1][1] + line[i][1]) / 2];
  },
  get ready() { return state.ready; },
  get city() { return state.city?.id; },
  get cities() { return state.cities.map((c) => c.id); },
  get streetCount() { return state.index?.streets.length || 0; },
  renderedStreetCount: () => new Set(map.queryRenderedFeatures({ layers: ['streets-line'] }).map((f) => f.properties.street_id)).size,
  select: (id) => selectStreet(id),
  switchCity: (id) => switchCity(id),
  firstStreetId: () => state.index?.streets[0]?.id,
};

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
