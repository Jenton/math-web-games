// Browser test for the Spirit Duel animation (js/spiritfx.js). spirit.browser.js skips motion to be quick, so it cannot see an effect that crashes: this one runs with motion ON.
// 1. every effect runs without an error and removes what it added; 2. leaving in the middle of a fight leaves a clean scene;
// 3. with Reduce motion a whole exchange still plays and nothing is animated from script.
// Needs Playwright (not a repo dependency): node tests/browser/spiritfx.browser.js
const { chromium } = require('playwright');
const assert = require('assert');
const { serve } = require('../helpers/static-server.js');

(async () => {
  const server = await serve(), browser = await chromium.launch(), errors = [];
  const open = async (reducedMotion, nth = 4) => {
    const page = await (await browser.newContext({ viewport: { width: 375, height: 800 }, reducedMotion })).newPage();
    page.on('pageerror', (e) => errors.push(e.stack));
    await page.goto(server.url + '?play=spirit'); await page.click('#gaChips button >> nth=' + nth); await page.click('#playNow');
    await page.click('[data-mode=classic]'); await page.click('[data-opp=bold]'); await page.waitForSelector('.sp-moves');
    return page;
  };
  const plan = async (page) => { for (const m of ['hop', 'wind', 'fire']) if (await page.locator(`[data-m=${m}]:not(:disabled)`).count()) await page.click(`[data-m=${m}]`); await page.click('#spLock'); };

  const moving = async () => {
    const page = await open('no-preference');
    await page.evaluate(async () => {
      const F = SpiritFx, nap = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const i of [0, 1]) {
        F.cam('close'); F.hop(i, 2, 3); F.hop(i, 2, 2);
        for (const m of ['fire', 'earth', 'water', 'wind']) { F.windup(i, m); F.windup(i, m, true); F.strike(i, m, 4, true, true); F.strike(i, m, 4, true); F.strike(i, m, 4, false); F.whiff(i, m); F.impact(i, m, true); F.turned(i, m); }
        F.clash(); F.crumble(0, 7); F.topple(i); F.cheer(i); await nap(60); F.plunge(i);
      }
    });
    const w = await page.evaluate(() => { const F = SpiritFx, at = (a) => { F.setWeight(0, a); return F.hopMs(0); }, r = [at('chick'), at('owl'), at('cow')]; F.setWeight(0, 'rabbit'); return r; });
    assert.ok(w[2] > w[1] && w[1] >= w[0] && w[2] < 700, 'a heavy spirit takes longer to hop, but never drags: ' + w);
    // bodies: every pose lands on real numbers, keeps a foot near the ground, and the scene grows with a wide window
    const bodies = await page.evaluate(() => {
      const bad = [], el = document.querySelector('#spF0 .sp-pic');
      Object.keys(SpiritBody.POSES).forEach((p) => { SpiritBody.apply(el, p); el.querySelectorAll('.sp-j').forEach((g) => { if (!g.style.transform || /NaN|undefined/.test(g.style.transform)) bad.push(p + ': ' + g.getAttribute('class')); }); });
      return bad;
    });
    assert.deepStrictEqual(bodies, [], 'poses');
    const size = page.viewportSize(), tall = () => page.evaluate(() => document.querySelector('#spArena .sp-zoom').getBoundingClientRect().height); // the scene, not a spirit: the camera zooms on the spirits, so their size depends on the moment
    const small = await tall(); await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(200);
    assert((await tall()) > small * 2, 'the scene is bigger on a desktop'); await page.setViewportSize(size); await page.waitForTimeout(200);
    // faces: every animal in the game has eyes mapped, every expression draws something, and the drawing lies exactly on the picture
    const faces = await page.evaluate(() => {
      const used = Object.values(SPL.PERSONAS).map((p) => p.art).concat(['rabbit', 'penguin', 'cow', 'pig']), bad = [];
      used.forEach((a) => { if (!SpiritFace.EYES[a]) bad.push(a + ' has no eyes'); ['focus', 'hit', 'happy', 'wide', 'dizzy', 'blink'].forEach((k) => { if (!/<(path|circle)/.test(SpiritFace.draw(a, k)) || /NaN/.test(SpiritFace.draw(a, k))) bad.push(a + ' ' + k); }); });
      used.forEach((a) => { if (!SpiritBody.LOOK[a]) bad.push(a + ' has no body'); });
      if (document.querySelector('#spF0 .sp-face').parentNode !== document.querySelector('#spF0 image').parentNode) bad.push('the face is not on the picture');
      SpiritFace.set(0, 'hit'); if (!document.querySelector('#spF0 .sp-face').innerHTML) bad.push('no face shown');
      SpiritFace.set(0, 'wide');
      return bad;
    });
    assert.deepStrictEqual(faces, [], 'faces');
    assert.strictEqual(await page.locator('.sp-fighter.fall').count(), 2, 'a spirit that went over the edge ends sitting in the clouds');
    await page.waitForTimeout(3300);
    assert.strictEqual(await page.locator('#spFx > *').count(), 0, 'every effect removed itself');
    const seen = await page.evaluate(() => [0, 1].every((i) => { const a = document.querySelector('#spArena').getBoundingClientRect(), b = document.querySelector('#spF' + i + ' .sp-pic image').getBoundingClientRect(); return b.width > 0 && b.right > a.left && b.left < a.right && b.top < a.bottom; }));
    assert.ok(seen, 'both spirits are in view after a fall');
    await page.click('#spModes'); await page.click('[data-mode=classic]'); await page.click('[data-opp=bold]'); await page.waitForSelector('.sp-moves');
    await plan(page); await page.waitForTimeout(4300); // the first beat is being acted out
    await page.click('#spModes'); await page.waitForSelector('.sp-mode'); await page.waitForTimeout(1500);
    const left = await page.evaluate(() => ({ cam: document.getElementById('spCam').style.transform, bits: document.getElementById('spFx').children.length, state: document.querySelectorAll('.sp-fighter.fall, .sp-fighter.dizzy, .sp-fighter.dash').length, modes: document.querySelectorAll('.sp-mode').length }));
    assert.deepStrictEqual(left, { cam: '', bits: 0, state: 0, modes: 4 }, 'leaving mid-fight leaves nothing behind');
  };
  // Pauses: a tap skips one, a double tap does not skip two, and younger grades get longer to read
  const pacing = async (nth, least) => {
    const page = await open('no-preference', nth);
    await plan(page); const said = (re) => page.waitForFunction((r) => new RegExp(r).test(document.getElementById('spSay').textContent), re);
    await said('^Beat 1'); await page.waitForTimeout(250); await page.locator('#spArena').dblclick();
    await said('^Guest plays'); await page.waitForTimeout(300);
    assert.match(await page.textContent('#spSay'), /^Guest plays/, 'a double tap skips one step only');
    await page.click('#spNext'); await said('^Spark the Chick plays'); await page.waitForTimeout(250); await page.keyboard.press('Enter');
    const ms = await page.evaluate(() => new Promise((done) => { const say = document.getElementById('spSay'); let t0 = 0; const o = new MutationObserver(() => { if (/^Beat 2/.test(say.textContent)) { o.disconnect(); done(performance.now() - t0); } else if (!t0) t0 = performance.now(); }); o.observe(say, { childList: true, characterData: true, subtree: true }); }));
    assert.ok(ms > least - 100 && ms < least + 900, `result stays up about ${least} ms, was ${Math.round(ms)}`);
  };
  const still = async () => {
    const page = await open('reduce');
    await page.evaluate(() => { window.__n = 0; const a = Element.prototype.animate; Element.prototype.animate = function (...x) { window.__n++; return a.apply(this, x); }; });
    await plan(page);
    await page.waitForFunction(() => document.querySelector('.sp-moves') || document.querySelector('#spPanel #spOk'), null, { timeout: 30000 });
    assert.strictEqual(await page.evaluate(() => window.__n), 0, 'Reduce motion: no scripted animation');
    assert.strictEqual(await page.evaluate(() => document.getElementById('spCam').style.transform), '', 'Reduce motion: the camera stays still');
  };
  await Promise.all([moving(), still(), pacing(1, 3500), pacing(4, 2000)]);
  await browser.close(); server.close();
  assert.deepStrictEqual(errors, [], 'page errors: ' + errors.join(' | '));
  console.log('OK: Spirit Duel animation: every effect runs and cleans up, leaving mid-fight is clean, and Reduce motion plays an exchange without animation.');
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
