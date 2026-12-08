// Browser test for Sort & Rule and Cut & Share: plays each through the real buttons (win and lose), and checks what the new-game checklist asks of
// a screen: its art loads (no 404s, which would silently fall back to emoji), no horizontal scroll at phone width, the floating sound button never
// covers the top-row pills, and the scene reacts to what the player does. Needs Playwright: node tests/browser/newgames.browser.js
const { chromium } = require('playwright');
const assert = require('assert');
const { serve } = require('../helpers/static-server.js');

(async () => {
  const server = await serve();
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 375, height: 800 } })).newPage();
  const errors = [];
  const missing = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400 && /\.(png|svg|jpg|webp)(\?|$)/.test(r.url())) missing.push(r.status() + ' ' + r.url()); });
  await page.goto(server.url);
  await page.click('.player-card.add');
  await page.fill('#npName', 'Kid');
  await page.click('#npForm button[type=submit]');
  await page.evaluate(() => {
    const s = MGR.makeSort; MGR.makeSort = (...a) => (window.__sort = s(...a));
    const mk = MGC.makePuzzle; // remember the puzzle on screen; puzzle 2 is forced to be a "which table" one so that kind is always played
    MGC.makePuzzle = (b, st, n) => (window.__share = n === 2 ? MGC.makeCompare('4-5', 2) : mk(b, st, n));
  });

  const screenChecks = async (label) => {
    // an image whose src was just swapped is briefly "not complete"; give it a moment before calling it broken
    await page.waitForFunction(() => [...document.querySelectorAll('main .screen:not([hidden]) img')].every((i) => !i.offsetParent || i.complete), null, { timeout: 3000 }).catch(() => {});
    const r = await page.evaluate(() => {
      const scr = [...document.querySelectorAll('main .screen')].find((s) => !s.hidden);
      const btn = document.querySelector('.sound-btn').getBoundingClientRect();
      const covered = [...scr.querySelectorAll('.hud .pill, .hud button, .hud .crumb, .hud .hearts')].filter((e) => e.offsetParent).filter((e) => {
        const b = e.getBoundingClientRect();
        return b.left < btn.right && b.right > btn.left && b.top < btn.bottom && b.bottom > btn.top;
      }).map((e) => e.id || e.textContent.trim());
      const broken = [...scr.querySelectorAll('img')].filter((i) => i.offsetParent && (!i.complete || i.naturalWidth === 0)).map((i) => i.src);
      return { hscroll: document.documentElement.scrollWidth > window.innerWidth, covered, broken, imgs: scr.querySelectorAll('img').length };
    });
    assert.ok(!r.hscroll, label + ': horizontal scroll at 375px');
    assert.deepStrictEqual(r.covered, [], label + ': the sound button covers ' + r.covered.join(', '));
    assert.deepStrictEqual(r.broken, [], label + ': images that did not load: ' + r.broken.join(', '));
    return r;
  };

  /* ================= Sort & Rule ================= */
  await page.click('[data-game=sort]');
  await page.click('#playNow');
  const scene = await screenChecks('sort idle');
  assert.ok(scene.imgs >= 3, 'the gate scene has art (door, guard, emote), not emoji');
  assert.ok((await page.getAttribute('#sortGate', 'src')).endsWith('t46.png'), 'the door starts closed');
  assert.ok(await page.isHidden('#sortEmote'), 'no emote before anything is tested');
  const info = await page.evaluate(() => {
    const p = window.__sort;
    return { pass: p.tray.filter((v) => MGR.gate(p, v)), stop: p.tray.filter((v) => !MGR.gate(p, v)), correct: p.correct, n: p.options.length };
  });
  const tile = async (v) => page.locator('#sortTray .num-card', { hasText: new RegExp('^' + v + '$') }).first();
  assert.ok(info.pass.length && info.stop.length, 'the puzzle has numbers that pass and numbers that stop');
  await (await tile(info.pass[0])).click();
  assert.ok((await page.getAttribute('#sortGate', 'src')).endsWith('t10.png'), 'the door opens when a number goes through');
  assert.ok(await page.locator('#sortPass .sort-chip.pass').count() === 1, 'the number lands in the Let through lane as a tile');
  await (await tile(info.stop[0])).click();
  assert.ok((await page.getAttribute('#sortGate', 'src')).endsWith('t46.png'), 'the door stays shut for a number that is stopped');
  assert.ok(await page.isVisible('#sortEmote'), 'the guard reacts');
  assert.ok(await page.locator('#sortStop .sort-chip.stop').count() === 1, 'the stopped number lands in the Stopped lane');
  await screenChecks('sort mid');
  while (await page.isDisabled('#sortKnow')) { const t = await page.$$('#sortTray .num-card:not(:disabled)'); await t[0].click(); }
  // right answer
  await page.click('#sortKnow');
  await (await page.$$('#sortOpts .opt-card'))[info.correct].click();
  assert.match(await page.textContent('#panelTitle'), /cracked it/);
  assert.ok(await page.isVisible('#panelIcon'), 'the win panel has a medal');
  await screenChecks('sort win panel');
  await page.click('#panelBtn');
  // lose: every wrong option in turn
  while (await page.isDisabled('#sortKnow')) { const t = await page.$$('#sortTray .num-card:not(:disabled)'); await t[0].click(); }
  const info2 = await page.evaluate(() => ({ correct: window.__sort.correct, n: window.__sort.options.length }));
  const wrong = [...Array(info2.n).keys()].filter((i) => i !== info2.correct);
  for (const w of wrong) {
    await page.click('#sortKnow');
    await (await page.$$('#sortOpts .opt-card'))[w].click();
    if (/Not quite/.test(await page.textContent('#panelTitle'))) break;
    const hint = await page.textContent('#panelText');
    assert.ok(!/Test \d+ to tell/.test(hint), 'the hint says which number to test: "' + hint + '"');
    await page.click('#panelBtn');
  }
  assert.match(await page.textContent('#panelTitle'), /Not quite/, 'too many wrong rules ends the puzzle');
  await page.click('#panelBtn'); // dismiss the lose panel (Next puzzle), then leave
  await page.click('#sortBack');
  await page.click('#setupBack');

  /* ================= Cut & Share ================= */
  await page.click('[data-game=share]');
  await page.click('#playNow');
  const sc = await screenChecks('share idle');
  const P1 = await page.evaluate(() => window.__share);
  assert.strictEqual(P1.kind, 'share', 'the first puzzle is a share puzzle');
  assert.strictEqual(await page.locator('#shFriends .friend').count(), P1.F, 'one friend (an animal) per friend in the puzzle');
  assert.ok(sc.imgs >= P1.F, 'the friends are art, not emoji');
  assert.strictEqual(await page.locator('#shFriends .plate svg').count(), 0, 'plates are empty until the player chooses something');
  assert.ok(await page.isDisabled('#shGo'), 'the check button waits until the player has chosen (a starting value is never a free answer)');
  assert.ok(await page.isVisible('#shFrac') && !(await page.isVisible('#shPick')), 'step 1 asks for the fraction');
  const before = await page.locator('#shFriends').innerHTML();
  await page.click('#nPlus'); await page.click('#dPlus');
  assert.strictEqual(await page.locator('#shFriends .plate svg').count(), P1.F, 'every friend has a plate showing the fraction chosen');
  assert.notStrictEqual(await page.locator('#shFriends').innerHTML(), before, 'the plates change as you choose');
  await screenChecks('share mid');
  const setNum = async (valId, minus, plus, v) => {
    for (let i = 0; i < 30; i++) { const cur = +(await page.textContent(valId)).split(' ')[0]; if (cur > v) await page.click(minus); else if (cur < v) await page.click(plus); else break; }
  };
  const setFrac = async (n, d) => {
    await setNum('#nVal', '#nMinus', '#nPlus', n); await setNum('#dVal', '#dMinus', '#dPlus', d);
    if (await page.isDisabled('#shGo')) { await page.click('#nPlus'); await page.click('#nMinus'); } // 1/2 is where the controls start: choosing it still takes a touch
  };
  const wrongFrac = await page.evaluate(() => { const p = window.__share; return [[1, 2], [1, 3], [2, 3], [3, 4]].find(([n, d]) => !MGC.checkFraction(p, n, d).ok); });
  await setFrac(wrongFrac[0], wrongFrac[1]);
  await page.click('#shGo');
  assert.match(await page.textContent('#panelTitle'), /Not quite/);
  assert.ok(await page.isVisible('#panelIcon'), 'the wrong-try panel has an icon');
  const wrongText = await page.textContent('#panelText');
  assert.ok(!new RegExp('each friend gets ' + P1.n + '/' + P1.d, 'i').test(wrongText), 'a wrong try must not give the answer away: ' + wrongText);
  await page.click('#panelBtn');
  // an equivalent but not simplest fraction is right but costs a star
  await setFrac(P1.n, P1.d);
  await page.click('#shGo');
  assert.match(await page.textContent('#panelTitle'), /That is the amount/);
  await page.click('#panelBtn');
  assert.ok(await page.isVisible('#shSlices') && !(await page.isVisible('#shFrac')), 'step 2 asks for slices once the fraction is right');
  assert.match(await page.textContent('#shQ'), new RegExp('cut into ' + P1.c + ' equal slices'));
  assert.ok(await page.isDisabled('#shGo'), 'step 2 also waits for a choice');
  await page.click('#eachPlus');
  assert.strictEqual(await page.locator('#shFriends .plate svg').count(), P1.F, 'plates now show slices of the cut pizza');
  await setNum('#eachVal', '#eachMinus', '#eachPlus', P1.s);
  await page.click('#shGo');
  assert.match(await page.textContent('#panelTitle'), /Fair shares/);
  const win = await page.textContent('#panelText');
  assert.ok(win.includes(P1.n + '/' + P1.d) && win.includes(P1.s + '/' + P1.c), 'the win shows the equivalent fractions: "' + win + '"');
  assert.match(win, /A star was lost for 1 wrong try/, 'the lost star is explained honestly: "' + win + '"');
  assert.match(await page.textContent('#panelTitle'), /⭐⭐(?!⭐)/, 'one wrong try leaves two stars');
  await screenChecks('share win panel');
  await page.click('#panelBtn');

  // puzzle 2 is a "which table gets more" puzzle
  const P2 = await page.evaluate(() => window.__share);
  assert.strictEqual(P2.kind, 'compare');
  assert.strictEqual(await page.locator('.cmp-table').count(), 2, 'two tables are drawn');
  assert.strictEqual(await page.locator('.cmp-table[data-table=A] .cmp-friends img').count(), P2.A.F, 'Table A has its friends');
  assert.strictEqual(await page.locator('.cmp-table[data-table=B] .cmp-pizzas svg').count(), P2.B.P, 'Table B has its pizzas');
  assert.ok(await page.isVisible('#shPick') && !(await page.isVisible('#shGo')) && !(await page.isVisible('#shFrac')), 'the picker replaces the number steppers');
  await screenChecks('share compare');
  const badPick = ['A', 'B', 'same'].find((x) => x !== P2.answer);
  await page.click('#shPick [data-pick=' + badPick + ']');
  assert.match(await page.textContent('#panelTitle'), /Not quite/);
  const hint = await page.textContent('#panelText');
  assert.ok(/Table A:/.test(hint) && /Table B:/.test(hint) && !/gets more|is more|is less/.test(hint), 'the first hint shows both shares but not the verdict: "' + hint + '"');
  await page.click('#panelBtn');
  await page.click('#shPick [data-pick=' + P2.answer + ']');
  assert.match(await page.textContent('#panelTitle'), /Fair shares/);
  assert.match(await page.textContent('#panelText'), /\d+\/\d+/, 'the win shows the fractions compared');
  await page.click('#panelBtn');

  // puzzle 3: lose with three wrong fractions
  const P3 = await page.evaluate(() => window.__share);
  assert.strictEqual(P3.kind, 'share');
  for (let k = 0; k < 3; k++) {
    const w = await page.evaluate(() => { const p = window.__share; return [[1, 2], [1, 3], [2, 3], [3, 4]].find(([n, d]) => !MGC.checkFraction(p, n, d).ok); });
    await setFrac(w[0], w[1]);
    await page.click('#shGo');
    if (k < 2) await page.click('#panelBtn');
  }
  assert.match(await page.textContent('#panelTitle'), /Out of tries/);
  assert.ok(/÷/.test(await page.textContent('#panelText')), 'the out-of-tries panel shows the working');

  await browser.close();
  server.close();
  assert.deepStrictEqual(missing, [], 'images that returned an error: ' + missing.join(', '));
  assert.deepStrictEqual(errors, [], 'page errors: ' + errors.join(' | '));
  console.log('OK: Sort & Rule and Cut & Share (fraction, slices, which-table, lose) played through at 375px: art loads, the gate and plates react, the sound button covers nothing, and the win text is honest.');
  console.log('ERRORS: none');
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
