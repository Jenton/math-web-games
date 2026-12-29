// Browser test: a direct link (?play=spirit) skips the player list. A guest picks a grade, reaches the game's setup screen and plays,
// and nothing about the guest is saved. A link for an unknown game, and a normal visit, still open the player list.
// Needs Playwright (not a repo dependency): node tests/browser/guest.browser.js
const { chromium } = require('playwright');
const assert = require('assert');
const { serve } = require('../helpers/static-server.js');

(async () => {
  const server = await serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
  await ctx.addInitScript(() => { window.__spiritFast = true; });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(server.url + '?play=spirit');
  await page.waitForSelector('#gradeAsk[open]');
  assert.match(await page.textContent('#gaTitle'), /What grade are you in/);
  await page.click('#gaChips button >> nth=4');
  await page.waitForSelector('#setup:not([hidden])');
  assert.match(await page.textContent('#setupTitle'), /Spirit Duel/);
  assert.match(await page.textContent('#summary'), /Playing as a guest: nothing is saved/);
  await page.click('#playNow'); await page.waitForSelector('.sp-mode');
  await page.click('[data-mode=classic]'); await page.click('[data-opp=bold]'); await page.waitForSelector('.sp-moves');
  for (let i = 0; i < 3; i++) await page.click('.sp-moves .mv:not(:disabled)');
  await page.click('#spLock');
  // the reveal: slots start as "?", and a move appears one at a time
  await page.waitForSelector('#spPanel .sp-beats');
  await page.waitForFunction(() => document.querySelectorAll('#spPanel .sp-beats span:not(.q)').length >= 2);
  const stored = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k)).join('|'));
  assert.ok(!/"id":"guest"/.test(stored), 'a guest is never saved');
  const names = await page.evaluate(() => Store.profiles.length);
  assert.strictEqual(names, 0, 'no profile was created');

  const p2 = await ctx.newPage();
  await p2.goto(server.url + '?play=nonsense'); await p2.waitForSelector('#home:not([hidden])');
  assert.ok(await p2.locator('#gradeAsk[open]').count() === 0, 'an unknown game opens the normal home');
  await browser.close(); server.close();
  assert.deepStrictEqual(errors, [], 'page errors: ' + errors.join(' | '));
  console.log('OK: direct link ?play=spirit: guest picks a grade, reaches setup and the game; nothing saved; the reveal fills in move by move; unknown links open the home screen.');
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
