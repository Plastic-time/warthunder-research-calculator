const assert = require('node:assert/strict');
const path = require('node:path');
const { once } = require('node:events');
const express = require('express');
const { chromium } = require('playwright');
const { launchOptions } = require('./browser-test-runtime.cjs');

// Inspect the stroke between its endpoint tiles. Any third tile hides the link.
function inspectLinks(board) {
  const origin = board.getBoundingClientRect();
  const tiles = [...board.querySelectorAll('[data-mod-id]')].map(el => ({
    id: el.dataset.modId, rect: el.getBoundingClientRect()
  }));
  function tileAt(point) {
    const x = origin.left + point.x, y = origin.top + point.y;
    return tiles.find(({ rect }) => x >= rect.left - 0.1 && x <= rect.right + 0.1
      && y >= rect.top - 0.1 && y <= rect.bottom + 0.1)?.id;
  }
  return [...board.querySelectorAll('.modification-link')].map(link => {
    const length = link.getTotalLength();
    const from = tileAt(link.getPointAtLength(0)), to = tileAt(link.getPointAtLength(length));
    const blocked = new Set();
    for (let distance = 1; distance < length; distance += 2) {
      const tile = tileAt(link.getPointAtLength(distance));
      if (tile && tile !== from && tile !== to) blocked.add(tile);
    }
    return { from, to, blocked: [...blocked] };
  });
}

async function checkSpiceProgress(page) {
  const key = 'wt-research:modifications:f_35i_adir';
  const oldId = 'il_spice_1000_2000', id = 'il_spice_1000';
  const open = vehicle => page.evaluate(vehicle => ModificationWorkbench.open(vehicle), vehicle);
  const edit = async () => {
    await open('f_35i_adir');
    await page.locator('[data-modification-mode="progress"]').click();
    await page.locator('[data-mod-id="il_spice_1000"]').click();
    return page.locator('#researchProgressInput');
  };
  for (const [progressRp, expected] of [[{ [oldId]: 3000 }, '9000'], [{ [oldId]: 3000, [id]: 2000 }, '10000']]) {
    await open('j_35');
    await page.keyboard.press('Escape');
    await page.evaluate(({ key, oldId, progressRp }) => {
      PlanStorage.write(key, { selected: [oldId], progressRp });
    }, { key, oldId, progressRp });
    const input = await edit();
    assert.equal(await input.inputValue(), expected);
    await input.fill('12000');
    await input.press('Enter');
    await page.keyboard.press('Escape');
    await open('j_35');
    await page.keyboard.press('Escape');
    assert.equal(await (await edit()).inputValue(), '12000');
    const saved = await page.evaluate(key => PlanStorage.read(key), key);
    assert.deepEqual(saved.selected, [id]);
    assert.deepEqual(saved.progressRp, {});
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  }
}

async function main() {
  const app = express();
  app.use('/pages', express.static(path.resolve('docs')));
  app.use(require('../main'));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    browser = await chromium.launch(launchOptions());
    const catalog = require('../public/database/modifications/catalog.json');
    const failures = [];
    for (const entry of ['/', '/pages/']) for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.goto(`http://127.0.0.1:${server.address().port}${entry}`);
      for (const id of ['pbm_1', 'f-86f-35', 'ka_29', ...catalog.aircraftReview.ids, 'su_22m4_iriaf', 'r_38_belgium']) {
        await page.waitForFunction(id => window.ModificationWorkbench?.hasVehicle(id), id);
        await page.evaluate(id => ModificationWorkbench.open(id), id);
        const board = page.locator('#modificationDialog .modification-board');
        await board.locator('.modification-link').first().waitFor({ state: 'attached' });
        const links = await board.evaluate(inspectLinks);
        const { path: chunk } = catalog.chunks[catalog.vehicles[id]];
        const { m } = require('../public/' + chunk).v[id];
        assert.deepEqual(links.map(l => [l.from, l.to]).sort(),
          m.flatMap(mod => mod[10].map(from => [from, mod[0]])).sort(), id);
        failures.push(...links.filter(l => l.blocked.length).map(l => ({ entry, width, id, ...l })));
        await page.keyboard.press('Escape');
      }
      await checkSpiceProgress(page);
      await page.close();
    }
    assert.deepEqual(failures, []);
    console.log('All prerequisite links clear other tiles at both widths and entrypoints.');
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
