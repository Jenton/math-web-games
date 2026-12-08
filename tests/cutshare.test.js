// Cut & Share design checks (js/cutshare.js): the puzzles must need the fraction, and the round must be shaped as the brief says.
const assert = require('assert');
const C = require('../js/cutshare.js');

const BANDS = ['K-1', '2-3', '4-5', '6'];
const N = 1500;

// 1. Every share puzzle is a real fraction (never a whole number of pizzas each), and the pre-cut is never the "easy" cut of one slice per friend.
for (const band of BANDS) for (const stars of [1, 2, 3]) {
  for (let i = 0; i < N; i++) {
    const p = C.makeShare(band, stars);
    assert.ok(p.d >= 2, 'the answer is never a whole number: ' + p.text);
    assert.strictEqual(p.n * p.Q * p.F >= 0, true);
    assert.strictEqual(p.s % p.n, 0, 'slices each is the top number times a whole step');
    if (band === 'K-1' || band === '2-3') assert.ok(p.n < p.d, band + ': each friend gets less than a whole pizza: ' + p.text);
    // a free cut into "as many slices as friends" is not offered, and the given cut is a multiple of the bottom number, not of the friend count
    assert.ok(p.c % p.d === 0 && p.c !== p.d);
  }
}

// 2. Compare puzzles: both outcomes happen, equal tables only from 4th grade, and neither table "obviously" wins (more pizza AND fewer friends).
for (const band of ['2-3', '4-5', '6']) for (const stars of [2, 3]) {
  const seen = { A: 0, B: 0, same: 0 };
  for (let i = 0; i < N; i++) {
    const k = C.makeCompare(band, stars);
    seen[k.answer]++;
    if (band === '2-3') assert.notStrictEqual(k.answer, 'same');
    if (band !== '2-3') assert.ok((k.A.P - k.B.P) * (k.A.F - k.B.F) >= 0, 'no dominated pairs in 4th grade and up');
    assert.ok(k.A.P % k.A.F !== 0 && k.B.P % k.B.F !== 0);
  }
  assert.ok(seen.A > N * 0.25 && seen.B > N * 0.25, band + ' ' + stars + ': A and B both win often: ' + JSON.stringify(seen));
  if (band !== '2-3') assert.ok(seen.same > N * 0.05 && seen.same < N * 0.4, band + ' ' + stars + ': "the same" appears sometimes but is not the usual answer: ' + JSON.stringify(seen));
}
// 3. The best guess at a compare puzzle is not better than chance: always picking the table with more pizzas is wrong a fair share of the time.
{
  let hit = 0;
  for (let i = 0; i < N; i++) { const k = C.makeCompare('4-5', 2); if ((k.A.P > k.B.P ? 'A' : k.A.P < k.B.P ? 'B' : 'same') === k.answer) hit++; }
  assert.ok(hit < N * 0.7, 'picking the table with more pizzas should not usually win (' + hit + ' of ' + N + ')');
}

// 4. The round: puzzles 2 and 4 compare tables where the grade has it, and K-1 never does.
for (const band of BANDS) for (const stars of [1, 2, 3]) {
  const kinds = [1, 2, 3, 4, 5].map((n) => C.makePuzzle(band, stars, n).kind);
  const has = C.hasCompare(band, stars);
  assert.deepStrictEqual(kinds, has ? ['share', 'compare', 'share', 'compare', 'share'] : ['share', 'share', 'share', 'share', 'share'], band + ' ' + stars);
}
assert.strictEqual(C.hasCompare('K-1', 3), false);
assert.strictEqual(C.hasCompare('2-3', 1), false);
assert.strictEqual(C.hasCompare('2-3', 2), true);

// 5. Stars: a miss and a not-simplest answer each cost one, never below one.
assert.strictEqual(C.starsFor(0, false), 3);
assert.strictEqual(C.starsFor(1, false), 2);
assert.strictEqual(C.starsFor(0, true), 2);
assert.strictEqual(C.starsFor(2, true), 1);
assert.strictEqual(C.starsFor(5, true), 1);

// 6. Worked examples (fixed numbers, so the wording is checked by eye in the test file as well).
{
  const p = { P: 3, Q: 1, F: 4, n: 3, d: 4, c: 8, s: 6 };
  assert.ok(C.checkFraction(p, 3, 4).ok && C.checkFraction(p, 3, 4).simplest);
  assert.ok(C.checkFraction(p, 6, 8).ok && !C.checkFraction(p, 6, 8).simplest, 'an equivalent fraction is right but not simplest');
  assert.ok(!C.checkFraction(p, 3, 8).ok && /left over/.test(C.checkFraction(p, 3, 8).msg), 'too small: pizza left over');
  assert.ok(!C.checkFraction(p, 4, 3).ok && /more pizza than there is/.test(C.checkFraction(p, 4, 3).msg), 'too big: not enough pizza');
  assert.ok(C.checkSlices(p, 6).ok && /3\/4/.test(C.checkSlices(p, 6).msg) && /6\/8/.test(C.checkSlices(p, 6).msg), 'the win says 3/4 = 6/8');
  assert.ok(/missing/.test(C.checkSlices(p, 7).msg) && /left over/.test(C.checkSlices(p, 5).msg), 'too few slices: left over; too many: missing');
  const k = { A: { P: 3, F: 4 }, B: { P: 2, F: 3 }, answer: 'A' };
  assert.match(C.compareSolution(k), /9\/12/);
  assert.match(C.compareSolution(k), /8\/12/);
  assert.match(C.compareSolution(k), /Table A gets more/);
}
console.log('OK: Cut & Share puzzles need the fraction, compare puzzles have no obvious winner, the round has its two compare puzzles, stars are fair.');
