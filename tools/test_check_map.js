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
    const node = (id) => page.locator(`[data-node="${id}"]`);
    const dot = (id) => node(id).locator('.am-dot').getAttribute('class');
    const map = () => page.getByRole('button', { name: /Ability map/ }).click();
    await map();
    assert.strictEqual(await page.locator('.am-cell').count(), 48);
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
    // a round adapts: right answers climb, and the result is a level
    await page.getByRole('button', { name: 'Tiger', exact: true }).click();
    await page.getByRole('button', { name: '🏠' }).last().click();
    await page.evaluate(() => localStorage.setItem('chinese-check.v1', JSON.stringify({ begin: 1, voice: 'adult' })));
    await page.reload();
    await page.getByRole('button', { name: /All four skills/ }).click();
    const rightRead = () => page.evaluate(() => {
      const shown = document.querySelector('.stagebox.text').textContent;
      const it = window.ITEMS.read.flat().find((i) => i.text === shown);
      [...document.querySelectorAll('.choices .card')].find((b) => b.textContent === it.c[0]).click();
    });
    for (let i = 0; i < 20 && !(await page.getByRole('button', { name: /Next/ }).count()); i++) {
      await page.evaluate(() => {
        const said = window.ITEMS.listen.flat();
        const words = document.querySelector('details.adult');
        const it = said.find((x) => words && words.lastChild.textContent === x.say);
        const cards = [...document.querySelectorAll('.choices .card')];
        const right = it.c[0];
        const label = right.t || null;
        (cards.find((b) => (label ? b.textContent === label : b.querySelector('.box') ? right.at && b.querySelector('.at-' + right.at) : b.textContent === right.p && (!right.m || b.querySelector('.m-' + right.m))))).click();
      });
    }
    assert(await page.getByText(/L(9|10|11) ·/).count(), 'ten right answers climb to about level 10');
    assert(await page.getByRole('button', { name: /Round 2/ }).count());
    await page.getByRole('button', { name: /Next/ }).click();
    assert(await page.getByText(/第 1 题 \/ 共 10 题/).count(), 'the count is at the bottom');
    for (let i = 0; i < 20 && !(await page.getByRole('button', { name: /Next/ }).count()); i++) await rightRead();
    assert(await page.getByText(/L(9|10|11) ·/).count());
    await page.getByRole('button', { name: /Results/ }).click();
    assert(/Listening: level (9|10|11) of 12/.test(await page.getByRole('textbox', { name: 'Result text' }).inputValue()));
    await page.getByRole('button', { name: '🏠' }).last().click();
    await map();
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
  {
    const page = await browser.newPage();
    const table = new Map();
    const far = { id: '🐯|2026-12-01T00:00:00.000Z|read|6', who: '🐯', skill: 'read', level: 7, score: 1, source: 'check', item: 'x', removed: false };
    table.set(far.id, far);
    await page.route('**/rest/v1/zhbh_answers**', async (route) => {
      const req = route.request();
      if (req.method() === 'POST') {
        const merge = /merge-duplicates/.test(req.headers().prefer);
        for (const r of req.postDataJSON()) if (merge || !table.has(r.id)) table.set(r.id, r);
        return route.fulfill({ status: 201, body: '' });
      }
      return route.fulfill({ json: [...table.values()] });
    });
    await page.route('**/rest/v1/zhbh_notes**', (route) => route.fulfill({ json: [] }));
    await page.goto(url);
    await page.evaluate(() => {
      localStorage.setItem('zhbh.child', '"t"');
      localStorage.setItem('chinese-check.map.v1', JSON.stringify({ kids: { t: [{ t: '2026-12-02T00:00:00.000Z', s: 'listen', g: 2, v: 0.5, by: 'tutor', q: 'lesson' }] } }));
    });
    await page.reload();
    assert(await page.getByText('stay on this device').count(), 'says when results are not saved');
    await page.evaluate(() => { localStorage.setItem('zhbh.session', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: 0, email: 'test' })); });
    await page.reload();
    await page.getByText('☁️ Saved to the family database').waitFor();
    assert.strictEqual(table.size, 2, 'the earlier answer on this device was sent');
    assert([...table.values()].some((r) => r.who === '🐯' && r.level === 3 && r.score === 0.5 && r.source === 'tutor'));
    await page.getByRole('button', { name: /Ability map/ }).click();
    assert(/growing/.test(await page.locator('[data-node="read:6"] .am-dot').getAttribute('class')), 'a row from elsewhere arrives');
    page.on('dialog', (d) => d.accept());
    await page.getByRole('button', { name: /Clear this map/ }).click();
    await page.waitForTimeout(2500);
    assert([...table.values()].every((r) => r.removed), 'clearing marks the rows removed');
    await page.close();
  }
  {
    // the character count and the plan
    const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.getByRole('button', { name: /How many characters/ }).click();
    // knows the first 900: four bands right, then nothing
    for (let i = 0; i < 40 && await page.locator('#probe').count(); i++) {
      const known = await page.evaluate(() => window.CHAR_RANKS.indexOf(document.querySelector('#probe').textContent) < 900);
      await page.getByRole('button', { name: known ? /knows it/ : /not yet/ }).click();
    }
    assert(await page.getByText('认识大约 900 个字').count(), 'counts about 900');
    await page.getByRole('button', { name: /Plan/ }).click();
    assert(/Reads about 900/.test(await page.getByRole('textbox', { name: 'Plan text' }).inputValue()));
    assert(await page.getByText('B 识字 Characters').count());
    assert((await page.locator('.am-chars.next > *').count()) >= 5);
    await page.getByRole('button', { name: '6', exact: true }).click();
    assert(await page.getByText('About 7 new characters a week.').count());
    assert((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'plan fits a phone');
    if (process.env.PLAN) await page.screenshot({ path: process.env.PLAN, fullPage: true });
    await page.getByRole('button', { name: /Ability map/ }).click();
    assert.strictEqual(await page.locator('.am-cell').count(), 48);
    assert.deepStrictEqual(errors, []);
    await page.close();
  }
  {
    // 🚩 and the recorded voice, with a database that has no voice column or flags table yet
    const page = await browser.newPage({ viewport: { width: 390, height: 780 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.getByRole('button', { name: 'Flag a problem' }).click();
    await page.getByRole('button', { name: /Cancel/ }).click();
    await page.locator('.card.k-listen').click();
    await page.getByRole('button', { name: 'Flag a problem' }).click();
    assert(await page.getByRole('button', { name: /Save/ }).isDisabled());
    await page.getByRole('button', { name: /Bad audio/ }).click();
    await page.getByRole('textbox', { name: 'Note' }).fill('test note');
    await page.getByRole('button', { name: /Save/ }).click();
    const flags = await page.evaluate(() => window.Flag.unsent());
    assert.strictEqual(flags.length, 1);
    assert(flags[0].skill === 'listen' && flags[0].level === 1 && flags[0].item && flags[0].tags === 'audio' && flags[0].note === 'test note');
    // a recorded line plays from a file in one of the six takes
    const src = await page.evaluate(() => new Promise((done) => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { done(this.src); HTMLMediaElement.prototype.play = play; return play.call(this); };
      window.ITEMS.listen[0] = window.ITEMS.listen[0].map((it) => Object.assign({}, it, { say: Object.keys(window.VOICE_CLIPS)[0] }));
      document.querySelector('.choices .card').click();
    }));
    assert(/audio\/v\/6[a-f]\/\w+\.mp3$/.test(src), src);
    assert.deepStrictEqual(errors, []);
    await page.close();
  }
  await browser.close();
  console.log('OK: ability map at 360, 390, 820 and 1180');
})().catch((e) => { console.error(e.message); process.exit(1); });
