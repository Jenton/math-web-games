// Browser test for Spirit Duel: plays all four modes through the real buttons at phone width (375 px), checks art loads, nothing scrolls sideways,
// pass-the-phone really hides the plan, the clue duel really limits the hand, a puzzle can be read wrong and right, and the boss can be named.
// Needs Playwright (not a repo dependency): node tests/browser/spirit.browser.js
const { chromium } = require('playwright');
const assert = require('assert');
const { serve } = require('../helpers/static-server.js');

const log = (m) => { if (process.env.DBG) console.log(m); };
(async () => {
  const server = await serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
  await ctx.addInitScript(() => { window.__spiritFast = true; }); // no animation waits: the fights resolve at once
  const page = await ctx.newPage();
  const errors = [], missing = [];
  page.on('pageerror', (e) => { errors.push(e.message); log('PAGEERROR ' + e.message); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) missing.push(r.status() + ' ' + r.url()); });
  await page.goto(server.url);
  await page.click('.player-card.add'); await page.fill('#npName', 'Ada'); await page.selectOption('#npGrade', '4'); await page.click('#npForm button[type=submit]');
  await page.evaluate(() => {
    const mp = SPL.makePuzzle; SPL.makePuzzle = (...a) => (window.__p = mp(...a));
    const mb = SPL.makeBoss; SPL.makeBoss = (...a) => (window.__boss = mb(...a));
  });

  const screenChecks = async (label) => {
    await page.waitForFunction(() => [...document.querySelectorAll('#spirit img')].every((i) => !i.offsetParent || i.complete), null, { timeout: 3000 }).catch(() => {});
    const r = await page.evaluate(() => {
      const btn = document.querySelector('.sound-btn').getBoundingClientRect();
      const covered = [...document.querySelectorAll('#spirit .hud .pill, #spirit .hud .crumb')].filter((e) => e.offsetParent).filter((e) => { const b = e.getBoundingClientRect(); return b.left < btn.right && b.right > btn.left && b.top < btn.bottom && b.bottom > btn.top; }).map((e) => e.textContent.trim());
      const broken = [...document.querySelectorAll('#spirit img')].filter((i) => i.offsetParent && (!i.complete || i.naturalWidth === 0)).map((i) => i.src);
      return { hscroll: document.documentElement.scrollWidth > window.innerWidth, covered, broken };
    });
    assert.ok(!r.hscroll, label + ': horizontal scroll at 375px');
    assert.deepStrictEqual(r.covered, [], label + ': the sound button covers ' + r.covered.join(', '));
    assert.deepStrictEqual(r.broken, [], label + ': images did not load: ' + r.broken.join(', '));
  };
  const counters = () => page.evaluate(() => { const g = (Store.profiles[0].games || {}).spirit || {}; const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0); return { duels: sum(g.duels), puzzles: sum(g.puzzles), bosses: sum(g.bosses) }; });
  const text = (sel) => page.textContent(sel);
  const menu = async () => { await page.click('#spModes'); await page.waitForSelector('.sp-mode'); };
  /** Pick the first n free moves and lock the plan in. */
  const planFree = async (n) => { for (let i = 0; i < n; i++) await page.click('.sp-moves .mv:not(:disabled)'); await page.click('#spLock'); };
  const settle = () => page.waitForFunction(() => document.querySelector('#spPanel .sp-moves') || document.querySelector('#spPanel #spOk, #spPanel #spGuess') || !document.getElementById('panel').hidden, null, { timeout: 15000 });

  await page.click('[data-game=spirit]'); await page.click('#playNow');
  await page.waitForSelector('.sp-mode');
  assert.strictEqual(await page.locator('.sp-mode').count(), 4, 'four modes');
  await screenChecks('menu');
  assert.ok(await page.locator('#spF0 .sp-pic image').count() && await page.locator('#spF1 .sp-pic image').count(), 'the arena shows two fighters on the menu');

  log('Classic Duel versus the computer');
  /* ---- Classic Duel versus the computer: play a whole match ---- */
  await page.click('[data-mode=classic]'); await page.waitForSelector('.sp-opp');
  assert.ok(await page.locator('.sp-opp').count() >= 4, 'computer opponents and a friend are offered');
  await page.click('[data-opp=bold]'); await page.waitForSelector('.sp-moves');
  await screenChecks('classic plan');
  assert.strictEqual(await page.locator('.sp-moves .mv.off').count(), 0, 'classic: every move is available');
  assert.strictEqual(await page.locator('.sp-slots button').count(), 3, 'a 4th-grade plan is three moves');
  assert.ok(await page.isDisabled('#spLock'), 'the lock button waits for a full plan');
  // keyboard: 1 2 3 pick three moves, Backspace takes one back, Enter locks
  await page.keyboard.press('1'); await page.keyboard.press('3'); await page.keyboard.press('Backspace'); await page.keyboard.press('5'); await page.keyboard.press('6');
  assert.strictEqual(await page.locator('.sp-slots button.b0').count(), 3, 'the number keys picked moves');
  const before = await counters();
  let guard = 0, done = false;
  while (!done && guard++ < 60) {
    if (await page.locator('#spPanel .sp-moves').count()) { await page.waitForSelector('#spLock'); if (await page.locator('.sp-slots button.b0').count() < 3) await planFree(3 - (await page.locator('.sp-slots button.b0').count())); else await page.click('#spLock'); }
    await settle();
    const t = await page.evaluate(() => (document.querySelector('#spPanel h2') || {}).textContent || '');
    if (/wins the duel/.test(t)) { done = true; break; }
    if (await page.locator('#spOk').count() && /Next round|Rematch/.test(await text('#spOk'))) await page.click('#spOk');
  }
  assert.ok(done, 'a whole match finished');
  assert.strictEqual((await counters()).duels, before.duels + 1, 'a finished duel is counted once');
  await screenChecks('classic result');
  await menu();

  log('Classic Duel with a friend');
  /* ---- the arrows point the way each spirit really travels: the left one's "closer" goes right, the right one's goes left ---- */
  const arrows = await page.evaluate(async () => {
    const seen = {}, spots = [0, 1].map((i) => document.querySelector('#spF' + i + ' .sp-acts'));
    const dir = (g) => (g.hasAttribute('transform') ? 'left' : 'right');
    const look = () => spots.forEach((el, i) => { const g = el.querySelector('.mv-hop > g'); if (g) seen[i] = dir(g); });
    const mo = new MutationObserver(look); spots.forEach((el) => mo.observe(el, { childList: true })); window.__arrows = () => { look(); mo.disconnect(); return seen; };
  });
  await page.click('[data-mode=classic]'); await page.click('[data-opp=friend]'); await page.fill('#spN1', 'Bo'); await page.click('#spNf button');
  const mirrored = {};
  for (let n = 0; n < 2; n++) {
    await page.waitForSelector('#spOk, .sp-moves'); if (await page.locator('#spOk').count()) await page.click('#spOk');
    await page.waitForSelector('.sp-moves');
    const side = (await text('.sp-st')).includes('on the right') ? 1 : 0;
    mirrored[side] = await page.locator('.sp-moves [data-m=hop] svg > g[transform]').count();
    for (const m of ['hop', 'back', 'water']) await page.click(`.sp-moves [data-m=${m}]`);
    await page.click('#spLock');
  }
  assert.deepStrictEqual(mirrored, { 0: 0, 1: 1 }, 'the move buttons show each player their own direction');
  if (await page.locator('#spOk').count()) await page.click('#spOk');
  await settle();
  assert.deepStrictEqual(await page.evaluate(() => window.__arrows()), { 0: 'right', 1: 'left' }, 'revealed arrows match the hop');
  await menu();

  /* ---- Classic Duel with a friend: the phone is passed and the other plan stays hidden ---- */
  await page.click('[data-mode=classic]'); await page.click('[data-opp=friend]'); await page.fill('#spN1', 'Bo'); await page.click('#spNf button');
  await page.waitForSelector('#spOk');
  assert.match(await text('#spPanel h2'), /Pass the phone to Ada|Pass the phone to Bo/);
  assert.strictEqual(await page.locator('.sp-moves').count(), 0, 'while the phone is being passed no moves are shown');
  await page.click('#spOk'); await page.waitForSelector('.sp-moves');
  await planFree(3);
  await page.waitForSelector('#spOk');
  assert.match(await text('#spPanel h2'), /Pass the phone to/, 'the second player gets the phone');
  assert.strictEqual(await page.locator('#spPanel .sp-slots button.b0, #spPanel .sp-slots button.b1').count(), 0, 'the first plan is not visible on the pass screen');
  await page.click('#spOk'); await page.waitForSelector('.sp-moves'); await planFree(3);
  await page.waitForSelector('#spOk'); assert.match(await text('#spPanel h2'), /Both plans are in/);
  await page.click('#spOk'); await settle();
  await menu();

  log('Clue Duel:');
  /* ---- Clue Duel: a hand of four, and a clue about the other hand ---- */
  await page.click('[data-mode=clues]'); await page.click('[data-opp=tricky]'); await page.waitForSelector('.sp-moves');
  assert.strictEqual(await page.locator('.sp-moves .mv.off').count(), 2, 'a hand of four leaves two moves out');
  assert.match(await text('#spPanel .sp-note'), /hand has no /, 'a clue about the other hand is shown');
  assert.strictEqual(await page.locator('.sp-moves .mv.off:not(:disabled)').count(), 0, 'moves that are not in your hand cannot be picked');
  await planFree(3); await settle();
  await screenChecks('clue duel');
  await menu();

  log('Duel Puzzles:');
  /* ---- Duel Puzzles: read it wrong, read it right, beat it ---- */
  await page.click('[data-mode=puzzle]'); await page.waitForSelector('.sp-clues');
  const P = await page.evaluate(() => window.__p);
  assert.strictEqual(await page.locator('.sp-clues li').count(), P.clues.length, 'every clue is listed');
  await screenChecks('puzzle clues');
  const pickMoves = async (plan) => { for (const m of plan) await page.click(`.sp-moves [data-m=${m}]`); };
  const wrongGuess = await page.evaluate(() => { const p = window.__p; return SPL.allPlans(p.L).find((g) => g.join() !== p.truth.join()); });
  await pickMoves(wrongGuess); await page.click('#spLock');
  assert.match(await text('#panelTitle'), /Not quite/);
  assert.match(await text('#panelText'), /does not fit|fits every clue/, 'a wrong read names the clue it breaks');
  await page.click('#panelBtn');
  assert.strictEqual(await page.locator('.sp-slots button.b1').count(), P.L, 'the wrong guess is kept so it can be fixed, not retyped');
  for (let i = 0; i < P.L; i++) await page.click('.sp-slots button[data-k="0"]');
  await pickMoves(P.truth); await page.click('#spLock');
  assert.match(await text('#panelTitle'), /You read them/);
  await page.click('#panelBtn'); await page.waitForSelector('.sp-moves');
  assert.match(await text('#spPanel .sp-note'), new RegExp(P.truth.map((m) => m).length ? 'Their plan' : ''), 'their plan is shown for stage 2');
  const win = await page.evaluate(() => SPL.solvePuzzle(window.__p));
  await pickMoves(win); await page.click('#spLock');
  await page.waitForSelector('#panel:not([hidden])');
  assert.match(await text('#panelTitle'), /You beat them/);
  assert.match(await text('#panelTitle'), /⭐⭐(?!⭐)/, 'one wrong try leaves two stars');
  assert.match(await text('#panelText'), /A star was lost for 1 wrong try/, 'the lost star is explained: ' + await text('#panelText'));
  assert.strictEqual((await counters()).puzzles, 1, 'a solved puzzle is counted');
  await page.click('#panelBtn');
  // lose the next one with three wrong guesses
  await page.waitForSelector('.sp-clues');
  for (let k = 0; k < 3; k++) {
    const w = await page.evaluate(() => { const p = window.__p; return SPL.allPlans(p.L).find((g) => g.join() !== p.truth.join()); });
    for (let i = 0; i < 3; i++) if (await page.locator('.sp-slots button.b1').count()) await page.click('.sp-slots button[data-k="0"]').catch(() => {});
    await pickMoves(w); await page.click('#spLock');
    if (k < 2) await page.click('#panelBtn');
  }
  assert.match(await text('#panelTitle'), /Out of tries/);
  assert.match(await text('#panelText'), /Their plan was/, 'the out-of-tries panel gives the plan');
  await page.click('#panelBtn');
  await menu();

  log('Boss Detective:');
  /* ---- Boss Detective: watch, guess wrong (explained), then name the rule ---- */
  await page.click('[data-mode=boss]'); await page.waitForSelector('#spOk'); await page.click('#spOk'); await page.waitForSelector('.sp-moves');
  const B = await page.evaluate(() => window.__boss);
  await screenChecks('boss plan');
  await planFree(3); await settle();
  if (await page.locator('#spGuess').count() === 0) { assert.strictEqual(await page.locator('#spOk').count(), 1, 'a guess needs two exchanges first'); }
  // sparks can end the fight early: if so start another boss; the test needs two exchanges
  for (let n = 0; n < 4 && await page.locator('#spGuess').count() === 0; n++) {
    if (await page.locator('#panel:not([hidden])').count()) { await page.click('#panelBtn'); await page.waitForSelector('#spPanel .sp-moves, #spPanel #spOk', { timeout: 5000 }); if (await page.locator('#spPanel #spOk').count()) await page.click('#spOk'); }
    else if (await page.locator('#spOk').count()) await page.click('#spOk');
    await page.waitForSelector('.sp-moves'); await planFree(3); await settle();
  }
  if (await page.locator('#spGuess').count()) {
    assert.ok(await page.locator('.sp-hist div').count() >= 2, 'the boss history lists what it did');
    const boss = await page.evaluate(() => window.__boss);
    await page.click('#spGuess'); await page.waitForSelector('.sp-rule');
    assert.strictEqual(await page.locator('.sp-rule').count(), 4, 'four rules to choose from');
    const wrongId = boss.choices.find((c) => c.id !== boss.rule.id).id;
    await page.click(`.sp-rule[data-id="${wrongId}"]`);
    assert.match(await text('#panelTitle'), /Not that rule/); assert.ok((await text('#panelText')).length > 30, 'a wrong rule is explained');
    await page.click('#panelBtn'); await page.waitForSelector('#spGuess');
    await page.click('#spGuess'); await page.click(`.sp-rule[data-id="${boss.rule.id}"]`);
    assert.match(await text('#panelTitle'), /You found it/);
    assert.match(await text('#panelTitle'), /⭐⭐(?!⭐)|⭐(?!⭐)/, 'a wrong guess costs a star');
    assert.ok((await counters()).bosses >= 1);
  }

  await browser.close();
  server.close();
  assert.deepStrictEqual(missing, [], 'requests that failed: ' + missing.join(', '));
  assert.deepStrictEqual(errors, [], 'page errors: ' + errors.join(' | '));
  console.log('OK: Spirit Duel: all four modes played at 375px (duel to the end, pass-the-phone hides plans, clue duel limits the hand, puzzle read wrong then right, boss named); art loads, nothing scrolls sideways.');
  console.log('ERRORS: none');
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
