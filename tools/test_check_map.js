// Browser test of the check and its ability map: node tools/test_check_map.js (needs Playwright)
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const url = 'file://' + path.join(__dirname, '..', 'check.html');
  for (const width of [360, 390, 820, 1180]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url);
    // results saved by 0.19 move to child a
    await page.evaluate(() => localStorage.setItem('chinese-check.v1', JSON.stringify({ start: 1, voice: 'adult', done: { read: { level: 2, missed: [], date: '2026-12-31', start: 1 } } })));
    await page.reload();
    assert(await page.getByText('看结果').count(), 'old results are kept');
    const node = (id) => page.locator(`[data-node="${id}"]`);
    const dot = (id) => node(id).locator('.am-dot').getAttribute('class');
    const map = () => page.getByRole('button', { name: /Ability map/ }).click();
    await map();
    assert.strictEqual(await page.locator('.am-cell').count(), 20);
    assert(/fog/.test(await dot('speak:0')));
    // three tutor marks make "can do"; undo takes one back
    await node('speak:0').click();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '✓ 会' }).click();
    assert(/secure/.test(await dot('speak:0')));
    await page.getByRole('button', { name: /Undo mark/ }).click();
    assert(/growing/.test(await dot('speak:0')));
    // ask one circle's three questions; undo inside the run removes its entry
    await node('speak:1').click();
    await page.getByRole('button', { name: /Ask these three/ }).click();
    await page.getByRole('button', { name: '○ 还不会' }).click();
    await page.getByRole('button', { name: '↩︎' }).click();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '✓ 会' }).click();
    assert(/secure/.test(await dot('speak:1')), 'the three answers colour the circle');
    // child b has a separate map, and it survives a reload
    await page.getByRole('button', { name: 'Puppy', exact: true }).click();
    assert(/fog/.test(await dot('speak:1')));
    await page.getByRole('button', { name: 'Calf', exact: true }).click();
    await page.reload(); await map();
    assert(/secure/.test(await dot('speak:1')));
    // the toggle is upper right, shares the review page's choice and is locked during a question
    const box = await page.locator('#kidToggle').boundingBox();
    assert(box.x + box.width > width - 20 && box.y < 20, 'toggle is upper right');
    const gear = await page.locator('.site-gear').boundingBox(), back = await page.locator('a.back').boundingBox();
    assert(back.x + back.width < gear.x && gear.x + gear.width < box.x, 'header buttons do not overlap');
    await page.getByRole('button', { name: 'Puppy', exact: true }).click();
    assert.strictEqual(await page.evaluate(() => localStorage.getItem('zhbh.child')), '"b"');
    await page.getByRole('button', { name: 'Calf', exact: true }).click();
    await node('speak:1').click();
    await page.getByRole('button', { name: /Ask these three/ }).click();
    assert(await page.getByRole('button', { name: 'Puppy', exact: true }).isDisabled());
    await page.getByRole('button', { name: '↩︎' }).click();
    // every face has its own map and drawing
    for (const who of ['Ribbon cow', 'Tiger']) {
      await page.getByRole('button', { name: who, exact: true }).click();
      assert(/fog/.test(await dot('speak:1')));
      assert(await page.locator('.am-cell .art-head').count());
    }
    await page.reload(); await map();
    assert.strictEqual(await page.getByRole('button', { name: 'Tiger', exact: true }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'Calf', exact: true }).click();
    // old answers fade
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('chinese-check.map.v1'));
      d.kids.a.forEach((e) => { e.t = '2020-01-01T00:00:00.000Z'; });
      localStorage.setItem('chinese-check.map.v1', JSON.stringify(d));
    });
    await page.reload(); await map();
    assert(/stale/.test(await dot('speak:1')));
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(wide <= 0, `page scrolls sideways by ${wide}px at ${width}`);
    if (process.env.SHOT && width === 1180) await page.screenshot({ path: process.env.SHOT, fullPage: true });
    assert.deepStrictEqual(errors, []);
    await page.close();
  }
  await browser.close();
  console.log('OK: ability map at 360, 390, 820 and 1180');
})().catch((e) => { console.error(e.message); process.exit(1); });
