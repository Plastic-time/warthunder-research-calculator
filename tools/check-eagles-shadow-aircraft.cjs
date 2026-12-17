const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { once } = require('node:events');
const express = require('express');
const { chromium } = require('playwright');
const { launchOptions } = require('./browser-test-runtime.cjs');
const { wikiUnits } = require('./audit-datamine-roster.cjs');
const fixture = require('../config/eagles-shadow-aircraft.json');
const catalog = require('../docs/database/modifications/catalog.json');
async function main() {
  const app = express();
  app.use('/pages', express.static(path.resolve('docs'))); app.use(require('../main'));
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  let browser;
  try {
    browser = await chromium.launch(launchOptions());
    for (const mode of ['local', 'pages']) for (const width of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 940 }, isMobile: width < 720, hasTouch: width < 720 });
      const errors = []; page.on('pageerror', e => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/${mode === 'pages' ? 'pages/' : ''}`);
      await page.waitForFunction(() => typeof state !== 'undefined' && state.units.length && !treeSelectionLoading);
      for (const { id, country } of fixture.units) {
        const unit = wikiUnits(require('../docs/database/' + country + '/' + country + '_aviation.json')).get(id);
        const modification = require('../docs/' + catalog.chunks[catalog.vehicles[id]].path).v[id];
        const c = { id, country, unit, modification };
        await page.evaluate(async country => { els.countrySelect.value = country; els.typeSelect.value = 'aviation'; await loadTree(); }, c.country);
        await page.waitForFunction(id => state.unitMap.has(id) && !treeSelectionLoading && window.ModificationWorkbench?.hasVehicle(id), c.id);
        const actual = await page.evaluate(id => { const u = state.unitMap.get(id); return [u.rp,u.sp,u.required_unit_id]; }, c.id);
        const folder = id === 'firefly_mk1_thailand' ? 'firefly_p1y1_group' : null;
        assert.deepEqual(actual, [unit.rp, unit.sp, folder ? 'd4y3' : unit.required_unit_id]);
        const card = page.locator('.unit-tile[data-unit-id="' + c.id + '"]');
        await card.scrollIntoViewIfNeeded();
        await card.locator('img').first().evaluate(img => img.decode());
        if (!c.unit.is_premium) {
          await page.evaluate(id => { els.clearButton.click(); toggleUnitMode(id, 'target'); }, c.id);
          assert.equal(await card.getAttribute('data-plan-state'), 'target');
        }
        await page.evaluate(id => ModificationWorkbench.open(id), c.id);
        await page.waitForFunction(() => document.getElementById('modificationDialog').dataset.loadState === 'ready');
        const dialog = page.locator('#modificationDialog');
        const grid = await dialog.locator('[data-mod-id]').evaluateAll(nodes => nodes.map(node =>
          [node.dataset.modId, Number(node.style.gridColumn), Number(node.style.gridRow)]));
        assert.deepEqual(grid, c.modification.m.map(m => [m[0],
          c.modification.c.slice(0,m[1]).reduce((n,category) => n+category[2],0)+m[3]+2,
          m[2]+1]), c.id+' rendered grid');
        for (const node of await dialog.locator('[data-mod-id]').all()) {
          await node.scrollIntoViewIfNeeded();
          assert(await node.isVisible(), c.id+' modification must remain reachable');
        }
        await dialog.locator('[data-modification-action="clear"]').click();
        if (c.id === 'f_15ex') {
          await dialog.locator('[data-modification-air-combat]').uncheck();
          await dialog.locator('[data-mod-id="us_ljdam"]').click();
          await dialog.locator('[data-modification-action="calculate"]').click();
          const dependencies = await dialog.locator('.modification-tile.dependency').evaluateAll(
            nodes => nodes.map(node => node.dataset.modId).sort());
          assert.deepEqual(dependencies, ['us_gbu_laser', 'us_sniper_pod']);
          assert.equal(await dialog.locator('#modificationRp').innerText(), '28,600');
          assert.equal(await dialog.locator('#modificationSl').innerText(), '44,000');
          const horizontalLink = await dialog.evaluate(async el => {
            await new Promise(requestAnimationFrame);
            const rect = selector => el.querySelector(selector).getBoundingClientRect();
            const source = rect('[data-mod-id="us_gbu_laser"]');
            const target = rect('[data-mod-id="us_ljdam"]');
            const board = rect('.modification-board');
            return [...el.querySelectorAll('.modification-link.active')].some(path => {
              const start = path.getPointAtLength(0);
              const end = path.getPointAtLength(path.getTotalLength());
              return Math.abs(start.x + board.left - source.right) < 1
                && Math.abs(end.x + board.left - target.left) < 1
                && Math.abs(start.y + board.top - (source.top + source.height / 2)) < 1
                && Math.abs(end.y - start.y) < 1;
            });
          });
          assert(horizontalLink, 'LGBU must point right into LJDAM');
        }
        await dialog.locator('[data-modification-action="all"]').click();
        const totals = await page.evaluate(() => [document.getElementById('modificationRp').textContent,document.getElementById('modificationSl').textContent]);
        assert.deepEqual(totals, c.modification.t.map(n => n.toLocaleString('en-US')), c.id);
        assert.equal(await dialog.locator('.modification-card').count() || await dialog.locator('[data-mod-id]').count(), c.modification.m.length);
        if (c.id === 'f_15ex') {
          fs.mkdirSync('logs/eagles-shadow-browser', { recursive: true });
          await page.screenshot({ path: `logs/eagles-shadow-browser/${mode}-${width}.png` });
        }
        if (width === 1440) {
          // Expand only the capture viewport/container to inspect every column.
          await page.setViewportSize({width:2400,height:1200});
          await dialog.evaluate(async el => {
            el.style.maxWidth='2350px'; el.style.width='2350px';
            window.dispatchEvent(new Event('resize'));
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          });
          await dialog.locator('.modification-board').screenshot({path:`logs/eagles-shadow-browser/${mode}-${c.id}-grid.png`});
          await dialog.evaluate(el => { el.style.maxWidth=''; el.style.width=''; });
          await page.setViewportSize({width,height:940});
        }
        await page.keyboard.press('Escape');
      }
      assert.deepEqual(errors, []); await page.close(); console.log(`${mode} ${width}: all nine aircraft and modification totals passed`);
    }
  } finally { if (browser) await browser.close(); await new Promise(resolve => server.close(resolve)); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
