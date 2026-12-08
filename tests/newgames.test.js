// Run with: node tests/newgames.test.js
const assert = require('assert');
const MG = require('../js/engine.js');
const P = require('../js/puzzles.js');
const S = require('../js/sortrule.js');
const C = require('../js/cutshare.js');
let n = 0;
for (const band of MG.BANDS) {
  for (let stars = 1; stars <= 3; stars++) {
    for (let i = 0; i < 300; i++) {
      // ---- Balance worked solution is consistent ----
      const b = P.makeBalance(band, stars);
      const steps = P.balanceSteps(b);
      assert.ok(steps.length >= 2 && steps[steps.length - 1] === 'So one ? weighs ' + b.x + '.', 'steps end: ' + b.text);
      assert.ok(!/NaN|undefined|-\d/.test(steps.join(' ')), 'bad steps ' + steps.join(' | '));

      // ---- Sort & Rule: exactly one option fits the whole tray ----
      const s = S.makeSort(band, stars);
      assert.strictEqual(s.options.length, 4);
      assert.strictEqual(new Set(s.options.map((o) => o.text)).size, 4, 'duplicate option text');
      const truthVec = s.tray.map((x) => S.gate(s, x)).join();
      const fits = s.options.filter((o) => s.tray.map((x) => !!o.f(x)).join() === truthVec);
      assert.strictEqual(fits.length, 1, 'ambiguous: ' + s.options.map((o) => o.text).join(' / '));
      assert.strictEqual(s.options[s.correct], fits[0]);
      const pass = s.tray.filter((x) => S.gate(s, x)).length;
      assert.ok(pass >= 4 && s.tray.length - pass >= 4, 'unbalanced tray');
      assert.strictEqual(new Set(s.tray).size, s.tray.length);
      s.options.forEach((o, k) => {
        if (k === s.correct) return;
        const msg = S.explainWrong(s, k, s.tray.slice(0, 3));
        assert.ok(msg.length > 10 && !/undefined|NaN/.test(msg), msg);
      });

      // ---- Cut & Share: the fraction is the answer, the cut is given, wrong answers are really wrong ----
      const c = C.makeShare(band, stars);
      assert.ok(c.d >= C.MIN_D && c.d <= C.MAX_D, 'bottom number in range: ' + c.text);
      assert.strictEqual(c.c % c.d, 0, 'the pre-cut slices are a multiple of the bottom number');
      assert.ok(c.c > c.d && c.c <= C.MAX_CUTS, 'cut into more slices than the bottom number, so there is an equivalent fraction to find');
      assert.strictEqual(c.s * c.d, c.c * c.n, 's/c equals n/d');
      for (let nn = 1; nn <= C.MAX_N; nn++) {
        for (let dd = C.MIN_D; dd <= C.MAX_CUTS; dd++) {
          const r = C.checkFraction(c, nn, dd);
          assert.ok(!/NaN|undefined/.test(r.msg), r.msg);
          // right exactly when the player's fraction is worth the same as P/(Q*F)
          assert.strictEqual(r.ok, nn * c.Q * c.F === dd * c.P, `fraction ok mismatch ${c.text} ${nn}/${dd}`);
          if (r.ok) assert.strictEqual(r.simplest, nn === c.n && dd === c.d, 'simplest only for the reduced form');
          if (!r.ok) assert.ok(!/gets? (\d+\/\d+|a )/.test(r.msg), 'a wrong try must not hand over the answer: ' + r.msg);
        }
      }
      for (let sl = 1; sl <= 40; sl++) {
        const r = C.checkSlices(c, sl);
        assert.ok(!/NaN|undefined/.test(r.msg), r.msg);
        assert.strictEqual(r.ok, sl === c.s, `slices ok mismatch ${c.text} c=${c.c} s=${sl}`);
      }
      // the shortcut that used to solve every puzzle (cut into as many slices as friends, give each friend as many slices as pizzas) is no longer a way in:
      // the fraction asked for is P/F of a pizza, and "F slices per pizza" is not an answer anyone can type in.
      assert.ok(!/NaN|undefined/.test(C.solution(c)));
      // compare puzzles: the answer matches the cross-multiplication, and the explanation never contains NaN
      if (C.hasCompare(band, stars)) {
        const k = C.makeCompare(band, stars);
        const cross = k.A.P * k.B.F - k.B.P * k.A.F;
        assert.strictEqual(k.answer, cross > 0 ? 'A' : cross < 0 ? 'B' : 'same');
        if (band === '2-3') assert.notStrictEqual(k.answer, 'same', 'no equal tables in grade 3');
        ['A', 'B', 'same'].forEach((pick) => {
          const r = C.checkCompare(k, pick);
          assert.strictEqual(r.ok, pick === k.answer);
          assert.ok(!/NaN|undefined/.test(r.msg), r.msg);
        });
        assert.ok(!/more than|less than|gets more/.test(C.compareHint(k)), 'the first hint must not give the verdict');
      }
      n++;
    }
  }
}
console.log('OK: ' + n + ' rounds of Balance steps, Sort & Rule (one fitting rule) and Cut & Share (the fraction answer, the pre-cut slices, the table comparison) verified.');
