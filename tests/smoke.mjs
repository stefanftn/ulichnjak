#!/usr/bin/env node
// Browser smoke test for a built site.
// Usage: node tests/smoke.mjs <siteDir>
//
// For every city it checks that the map loads, streets are rendered, clicking (selecting) a street opens the card,
// search results stay on top, no Cyrillic or long dashes reach the screen and nothing is logged to the console as an error.
// The external basemap is replaced by an empty style so the test does not depend on third-party servers.
// Env: CHROME_PATH to use an installed Chrome instead of Playwright's Chromium.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const siteDir = path.resolve(process.argv[2] || '_site');
const outDir = path.resolve('test-results');
fs.mkdirSync(outDir, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.geojson': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.pmtiles': 'application/octet-stream', '.txt': 'text/plain' };

// Minimal static server with Range support (pmtiles needs it)
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(siteDir, urlPath);
  if (!file.startsWith(siteDir)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404).end(); return; }
  const size = fs.statSync(file).size;
  const type = TYPES[path.extname(file)] || 'application/octet-stream';
  const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? Number(range[1]) : size - Number(range[2]);
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes' });
    fs.createReadStream(file, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' });
    fs.createReadStream(file).pipe(res);
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const EMPTY_STYLE = { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#f4f1ea' } }] };
const cities = JSON.parse(fs.readFileSync(path.join(siteDir, 'data/cities.json'), 'utf8')).map((c) => c.id);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let failures = 0;
const fail = (msg) => { failures++; console.error('FAIL:', msg); };

for (const viewport of [{ width: 1280, height: 800, name: 'desktop' }, { width: 390, height: 844, name: 'mobile' }]) {
  for (const city of cities) {
    const label = `${city} (${viewport.name})`;
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('https://tiles.openfreemap.org/**', (route) => route.fulfill({ json: EMPTY_STYLE }));
    // Wikimedia images are not needed for the test
    await page.route('https://commons.wikimedia.org/**', (route) => route.fulfill({ status: 204 }));
    try {
      await page.goto(`${base}#city=${city}`);
      await page.waitForFunction(() => window.__ulichnjak?.ready === true && window.__ulichnjak.city, null, { timeout: 30000 });
      const count = await page.evaluate(() => window.__ulichnjak.streetCount);
      if (!count) fail(`${label}: no streets in index`);
      await page.waitForFunction(() => window.__ulichnjak.renderedStreetCount() > 0, null, { timeout: 30000 })
        .catch(() => fail(`${label}: streets are not rendered on the map`));

      const first = await page.evaluate(() => window.__ulichnjak.firstStreetId());
      await page.evaluate((id) => window.__ulichnjak.select(id), first);
      await page.waitForSelector('#card:not([hidden]) .street-plate', { timeout: 10000 });
      const plate = (await page.textContent('#card .street-plate')).trim();
      if (!plate) fail(`${label}: empty street plate`);
      if (!page.url().includes('street=')) fail(`${label}: URL does not contain the selected street`);

      // The app is Latin-only: no Cyrillic letters may reach the visible UI
      const CYRILLIC = /[Ѐ-ӿ]/;
      const visible = await page.evaluate(() => document.body.innerText);
      if (CYRILLIC.test(visible)) fail(`${label}: Cyrillic text in the UI near "${visible.match(/\S*[Ѐ-ӿ]\S*/)[0]}"`);
      if (/[\u2013\u2014]/.test(visible)) fail(`${label}: long dash in the UI near "${visible.match(/.{0,20}[\u2013\u2014].{0,20}/)[0]}"`);
      const plate2 = plate;

      // Search results must be drawn above the open card
      await page.fill('#search', plate2.slice(0, 4));
      await page.waitForSelector('#searchResults li[data-id]', { timeout: 5000 });
      const onTop = await page.evaluate(() => {
        const r = document.querySelector('#searchResults li[data-id]').getBoundingClientRect();
        return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#searchResults');
      });
      if (!onTop) fail(`${label}: search results are covered by another element`);
      await page.fill('#search', '');

      // Search finds the selected street
      await page.click('#card .card-close');
      await page.fill('#search', plate2.slice(0, 4));
      await page.waitForSelector('#searchResults li[data-id]', { timeout: 5000 }).catch(() => fail(`${label}: search returned nothing for "${plate2.slice(0, 4)}"`));

      // Pins: zoomed in on a street with a known namesake, pins appear and a click opens the street card
      await page.fill('#search', '');
      await page.keyboard.press('Escape');
      const named = await page.evaluate(() => window.__ulichnjak.namedStreetPoint());
      if (named) {
        await page.evaluate(({ pt }) => window.__ulichnjak.zoomTo(pt, 15), named);
        await page.waitForFunction(() => window.__ulichnjak.pinCount() > 0, null, { timeout: 8000 })
          .catch(() => fail(`${label}: no pins at zoom 17`));
        // the pin closest to the middle of the screen (others may sit under the search bar)
        const pinId = await page.evaluate(() => {
          const cx = innerWidth / 2, cy = innerHeight / 2;
          const all = [...document.querySelectorAll('.street-pin')].map((e) => { const r = e.getBoundingClientRect(); return [Math.hypot(r.x - cx, r.y - cy), e.dataset.id]; });
          return all.sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
        });
        if (pinId) {
          await page.click(`.street-pin[data-id="${pinId}"]`);
          await page.waitForSelector('#card:not([hidden]) .street-plate', { timeout: 5000 }).catch(() => fail(`${label}: clicking a pin did not open the card`));
          await page.screenshot({ path: path.join(outDir, `${city}-${viewport.name}-pins.png`) });
          await page.click('#card .card-close');
        }
        // the pins button hides and shows them
        await page.click('#pinsToggle');
        await page.waitForFunction(() => window.__ulichnjak.pinCount() === 0, null, { timeout: 3000 }).catch(() => fail(`${label}: pins button did not hide the pins`));
        await page.click('#pinsToggle');
        await page.waitForFunction(() => window.__ulichnjak.pinCount() > 0, null, { timeout: 5000 }).catch(() => fail(`${label}: pins button did not show the pins again`));
      }

      // "Oko mene": a GPS position on a street opens that street's card with the "you are here" badge
      await page.fill('#search', '');
      const pt = await page.evaluate((id) => { window.__ulichnjak.select(id); return null; }, first)
        .then(() => page.waitForTimeout(1200))
        .then(() => page.evaluate((id) => window.__ulichnjak.pointOnStreet(id), first));
      if (!pt) fail(`${label}: could not find a point on "${first}" for the location test`);
      else {
        await page.click('#card .card-close');
        await context.grantPermissions(['geolocation']);
        await context.setGeolocation({ longitude: pt[0], latitude: pt[1], accuracy: 10 });
        await page.click('#nearMe');
        await page.waitForSelector('#card:not([hidden]) .here-badge', { timeout: 10000 })
          .catch(() => fail(`${label}: "Oko mene" did not open the card of the street at the user's position`));
        await page.screenshot({ path: path.join(outDir, `${city}-${viewport.name}-near-me.png`) });
        await page.click('#card .card-close');
        if (await page.isVisible('#nearMe')) await page.click('#nearMe');
      }

      // Statistics page: quiz answer, then "show on map" applies a filter
      await page.click('#statsBtn');
      await page.waitForSelector('#statsView:not([hidden]) .stat-block', { timeout: 10000 }).catch(() => fail(`${label}: statistics page did not open`));
      const statsText = await page.innerText('#statsView');
      if (/[\u0400-\u04FF]/.test(statsText)) fail(`${label}: Cyrillic on the statistics page near "${statsText.match(/.{0,20}[\u0400-\u04FF].{0,20}/)[0]}"`);
      if (/[\u2013\u2014]/.test(statsText)) fail(`${label}: long dash on the statistics page`);
      // statistics tab: search narrows the blocks, a block's filter opens on demand
      await page.fill('#statSearch', 'zene');
      if (await page.locator('.stat-block:visible').count() < 1) fail(`${label}: statistics search found nothing for "zene"`);
      await page.fill('#statSearch', '');
      // a section can be closed and every street link in the statistics opens the map
      await page.click('.stat-section > summary');
      if (await page.evaluate(() => document.querySelector('.stat-section').open)) fail(`${label}: statistics section did not close`);
      await page.click('.stat-section > summary');
      await page.click('.tab[data-tab="kviz"]');
      const quizText = await page.innerText('.tab-panel[data-panel="kviz"]');
      if (/[\u0400-\u04FF]/.test(quizText)) fail(`${label}: Cyrillic in the quiz near "${quizText.match(/.{0,20}[\u0400-\u04FF].{0,20}/)[0]}"`);
      const nQuiz = await page.locator('.quiz').count();
      if (nQuiz < 10) fail(`${label}: only ${nQuiz} quiz questions (expected at least 10)`);
      // answer every question: choices by clicking the first option, sliders with "Proveri"
      for (let k = 0; k < nQuiz; k++) {
        const c = page.locator(`.quiz[data-i="${k}"]`);
        if (await c.locator('.btn-check').count()) await c.locator('.btn-check').click(); else await c.locator('.choice').first().click();
        if (!(await c.locator('.reveal:not([hidden])').count())) fail(`${label}: quiz question ${k + 1} did not reveal the answer`);
      }
      await page.waitForSelector('.quiz[data-i="0"] .reveal:not([hidden]) .btn-map', { timeout: 3000 }).catch(() => fail(`${label}: quiz answer was not revealed`));
      await page.screenshot({ path: path.join(outDir, `${city}-${viewport.name}-stats.png`), fullPage: true });
      await page.click('.quiz[data-i="0"] .btn-map');
      await page.waitForFunction(() => window.__ulichnjak.filter?.count >= 0, null, { timeout: 5000 }).catch(() => fail(`${label}: filter from the quiz was not applied`));
      if (!(await page.isVisible('#filterChip'))) fail(`${label}: filter chip not shown on the map`);
      await page.screenshot({ path: path.join(outDir, `${city}-${viewport.name}-filter.png`) });
      await page.click('#filterChip button');
      if (await page.evaluate(() => window.__ulichnjak.filter)) fail(`${label}: filter was not removed`);

      await page.screenshot({ path: path.join(outDir, `${city}-${viewport.name}.png`) });
      const relevant = errors.filter((e) => !/favicon|Failed to load resource.*(204|commons)/i.test(e));
      if (relevant.length) fail(`${label}: console errors:\n  ${relevant.join('\n  ')}`);
      console.log(`ok  ${label}: ${count} streets, first "${plate}"`);
    } catch (e) {
      fail(`${label}: ${e.message}`);
      await page.screenshot({ path: path.join(outDir, `${city}-${viewport.name}-error.png`) }).catch(() => {});
      if (errors.length) console.error('  console:', errors.join('\n  '));
    }
    await context.close();
  }
}

await browser.close();
server.close();
console.log(failures ? `${failures} failure(s)` : 'All smoke tests passed');
process.exit(failures ? 1 : 0);
