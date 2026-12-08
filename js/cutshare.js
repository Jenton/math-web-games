/* Cut & Share: logic, no DOM.
 *
 * Two kinds of puzzle (docs/scene-briefs.md, "Cut & Share: the pizza party"):
 *
 *  share   Some pizza is shared fairly among F friends. Step 1: say what FRACTION of a pizza each friend gets (n/d). Step 2: the pizzas are
 *          already cut into c slices (c is a multiple of d, and is given, never chosen), so say how many slices each friend gets. The player
 *          has to find the fraction, then see that it is the same amount as s/c (equivalent fractions). There is no free "cut it into any
 *          number" control, because cutting into as many slices as there are friends solved every puzzle without any fraction thinking.
 *  compare Two tables share pizzas. Which table's friends each get more pizza, or is it the same? Needs P1/F1 against P2/F2 (3rd to 6th grade).
 *
 * Amount of pizza is P/Q (Q = 1 for whole pizzas; Q > 1 is "a fraction of a pizza", for 6th grade).
 * Nothing shows the answer while choosing: the sums appear only after the player commits, and a wrong answer explains itself without
 * handing over the answer (it checks the player's number against the pizza that is really there).
 */
(function (root) {
  'use strict';
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const clampStars = (s) => Math.min(3, Math.max(1, s | 0 || 1));
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const lcm = (a, b) => (a / gcd(a, b)) * b;
  const MAX_CUTS = 24; // slices a pizza can be cut into
  const MAX_D = 12; // biggest bottom number of the answer
  const MAX_N = 24; // biggest top number the player can enter
  const MIN_D = 2;
  const ROUND = 5;
  const COMPARE_AT = [2, 4]; // which puzzles of a round (1 to 5) are "which table gets more" ones, where the grade has them

  const reduce = (n, d) => { const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; };
  const frac = (n, d) => (d === 1 ? String(n) : n + '/' + d);
  /** An amount of pizza in words: 3 pizzas, 3/4 of a pizza, 7/4 pizzas (1 3/4). */
  function amount(n, d) {
    const r = reduce(n, d);
    if (r.d === 1) return r.n === 1 ? '1 pizza' : r.n + ' pizzas';
    if (r.n < r.d) return r.n + '/' + r.d + ' of a pizza';
    return r.n + '/' + r.d + ' pizzas (' + Math.floor(r.n / r.d) + ' ' + (r.n % r.d) + '/' + r.d + ')';
  }

  const CONFIG = {
    // [P range, F range, Q options] for stars 1..3
    'K-1': [[[1, 1], [2, 4], [1]], [[1, 2], [2, 6], [1]], [[1, 3], [2, 6], [1]]],
    '2-3': [[[1, 3], [2, 6], [1]], [[2, 4], [3, 8], [1]], [[2, 5], [3, 10], [1]]],
    '4-5': [[[2, 5], [3, 8], [1]], [[3, 8], [3, 10], [1]], [[3, 9], [4, 12], [1]]],
    '6': [[[1, 3], [2, 4], [2, 3, 4]], [[1, 4], [2, 6], [2, 3, 4, 5]], [[1, 6], [2, 6], [3, 4, 5, 6]]],
  };
  const LESS_THAN_ONE = { 'K-1': true, '2-3': true }; // these grades only share so that each friend gets less than a whole pizza

  function describe(P, Q, F) {
    const what = Q === 1 ? (P === 1 ? '1 pizza' : P + ' pizzas') : P + '/' + Q + ' of a pizza';
    return 'Share ' + what + ' fairly among ' + F + ' friends';
  }

  /** A "share" puzzle: P/Q pizzas among F friends. Answer n/d (simplest) of a pizza; pizzas pre-cut into c slices, so s slices each. */
  function makeShare(band, stars) {
    const st = clampStars(stars);
    const [pr, fr, qs] = (CONFIG[band] || CONFIG['2-3'])[st - 1];
    for (let attempt = 0; attempt < 4000; attempt++) {
      const Q = qs[rnd(0, qs.length - 1)];
      let P = rnd(pr[0], pr[1]);
      if (Q > 1) P = rnd(1, Q - 1); // a part of one pizza, like 3/4
      const F = rnd(fr[0], fr[1]);
      if (Q === 1 && P % F === 0) continue; // whole pizzas each: no fraction to find
      if (Q === 1 && LESS_THAN_ONE[band] && P >= F) continue;
      if (Q > 1 && gcd(P, Q) !== 1) continue;
      const e = reduce(P, Q * F);
      if (e.d < MIN_D || e.d > MAX_D || e.n > MAX_N) continue;
      const ks = [];
      for (let k = 2; e.d * k <= MAX_CUTS; k++) ks.push(k);
      if (!ks.length) continue;
      const k = ks[rnd(0, ks.length - 1)];
      const c = e.d * k;
      return { id: 'share', kind: 'share', band, P, Q, F, n: e.n, d: e.d, c, s: e.n * k, text: describe(P, Q, F) };
    }
    throw new Error('could not build share puzzle');
  }

  /** Check the fraction the player gave. {ok, simplest, msg}: a right amount in unsimplified form still counts, but says so and costs a star. */
  function checkFraction(p, n, d) {
    if (n * p.d === d * p.n) {
      const simplest = gcd(n, d) === 1;
      return {
        ok: true,
        simplest,
        msg: simplest ? 'Each friend gets ' + frac(p.n, p.d) + ' of a pizza.' : n + '/' + d + ' is the right amount! In simplest form it is ' + frac(p.n, p.d) + ' of a pizza.',
      };
    }
    // Check the player's number against the pizza that is really there, without saying what the right number is.
    const used = reduce(p.F * n, d);
    const have = reduce(p.P, p.Q);
    const less = used.n * have.d < have.n * used.d;
    return {
      ok: false,
      simplest: false,
      msg: 'If each friend got ' + n + '/' + d + ' of a pizza, ' + p.F + ' friends would need ' + p.F + ' × ' + n + '/' + d + ' = ' + amount(used.n, used.d) + '. There is ' + (p.Q === 1 ? amount(p.P, 1) : amount(p.P, p.Q)) + '. ' + (less ? 'Some pizza would be left over, so each friend can have more.' : 'That is more pizza than there is, so each friend gets less.'),
    };
  }

  /** Check the slices-each answer when the pizzas are cut into p.c slices. */
  function checkSlices(p, s) {
    const total = (p.P * p.c) / p.Q; // a whole number by construction
    const used = p.F * s;
    const slices = p.Q === 1 ? p.P + (p.P === 1 ? ' pizza' : ' pizzas') + ' × ' + p.c + ' slices = ' + total + ' slices' : p.P + '/' + p.Q + ' of a pizza cut into ' + p.c + ' slices is ' + total + ' slices';
    if (used === total) {
      return { ok: true, total, used, msg: frac(p.n, p.d) + ' of a pizza is the same as ' + s + '/' + p.c + ': ' + s + ' of the ' + p.c + ' slices in a pizza.' };
    }
    const diff = used - total;
    return {
      ok: false,
      kind: diff < 0 ? 'left' : 'short',
      total,
      used,
      msg: slices + '. ' + p.F + ' friends × ' + s + ' = ' + used + ' slices. ' + (diff < 0 ? -diff + ' slice' + (diff === -1 ? '' : 's') + ' left over, so everyone can have more.' : diff + ' slice' + (diff === 1 ? ' is' : 's are') + ' missing, there is not enough pizza.'),
    };
  }

  /** Worked solution for the "out of tries" panel (share kind). */
  function solution(p) {
    if (p.kind === 'compare') return compareSolution(p);
    const have = p.Q === 1 ? p.P + ' ÷ ' + p.F : p.P + '/' + p.Q + ' ÷ ' + p.F;
    return have + ' = ' + frac(p.n, p.d) + ', so each friend gets ' + frac(p.n, p.d) + ' of a pizza. Cut into ' + p.c + ' slices, ' + frac(p.n, p.d) + ' = ' + p.s + '/' + p.c + ', so each friend gets ' + p.s + ' slices.';
  }

  /* ---------- compare ---------- */

  const RANGES = { '4-5': { P: [1, 9], F: [2, 12] }, '6': { P: [2, 12], F: [3, 12] } };

  /** A "which table gets more" puzzle. A = {P, F}, B = {P, F}; answer 'A', 'B' or 'same' ('same' only from 4th grade). */
  function makeCompare(band, stars) {
    const st = clampStars(stars);
    const wantSame = band !== '2-3' && Math.random() < 0.2; // decided once, so a strict filter below cannot skew how often "the same" comes up
    for (let attempt = 0; attempt < 20000; attempt++) {
      let A, B;
      if (band === '2-3') {
        // Same number of pizzas, different friends (more friends means smaller shares), or the other way round. Each friend gets less than a pizza.
        if (rnd(0, 1)) {
          const P = rnd(1, 3);
          const F1 = rnd(2, 8);
          const F2 = rnd(2, 8);
          if (F1 === F2 || P >= Math.min(F1, F2)) continue;
          A = { P, F: F1 }; B = { P, F: F2 };
        } else {
          const F = rnd(3, 8);
          const P1 = rnd(1, F - 1);
          const P2 = rnd(1, F - 1);
          if (P1 === P2) continue;
          A = { P: P1, F }; B = { P: P2, F };
        }
      } else {
        const R = RANGES[band] || RANGES['4-5'];
        if (wantSame) {
          // the same share written two ways: 2 pizzas among 4 friends and 3 among 6
          const a = rnd(1, 4);
          const b = rnd(a + 1, 6);
          if (gcd(a, b) !== 1) continue;
          const k1 = rnd(1, 3);
          const k2 = rnd(1, 3);
          if (k1 === k2) continue;
          A = { P: a * k1, F: b * k1 }; B = { P: a * k2, F: b * k2 };
        } else {
          A = { P: rnd(R.P[0], R.P[1]), F: rnd(R.F[0], R.F[1]) };
          B = { P: rnd(R.P[0], R.P[1]), F: rnd(R.F[0], R.F[1]) };
          if ((A.P - B.P) * (A.F - B.F) <= 0) continue; // (this also rules out equal shares here) one table having more pizza AND fewer friends would be obvious: skip those
        }
        if (A.P % A.F === 0 || B.P % B.F === 0) continue; // no whole-pizza shares: keep it about fractions
        if (A.P > 12 || B.P > 12 || A.F > 12 || B.F > 12) continue;
        const gap = Math.abs(A.P / A.F - B.P / B.F);
        if (st === 1 && !(A.F % B.F === 0 || B.F % A.F === 0)) continue; // easiest: one bottom number is a multiple of the other
        if (st === 3 && gap > 0.15 && gap !== 0) continue; // hardest: close calls
      }
      const cross = A.P * B.F - B.P * A.F;
      return { id: 'share', kind: 'compare', band, A, B, answer: cross > 0 ? 'A' : cross < 0 ? 'B' : 'same', allowSame: band !== '2-3', text: 'Which table gets more pizza each?' };
    }
    throw new Error('could not build compare puzzle');
  }

  const tableText = (t) => t.P + (t.P === 1 ? ' pizza' : ' pizzas') + ' for ' + t.F + ' friends';

  /** The shares of both tables, without saying which is bigger: the hint after a first wrong pick. */
  function compareHint(p) {
    const a = reduce(p.A.P, p.A.F);
    const b = reduce(p.B.P, p.B.F);
    return 'Table A: ' + p.A.P + ' ÷ ' + p.A.F + ' = ' + frac(a.n, a.d) + ' of a pizza each. Table B: ' + p.B.P + ' ÷ ' + p.B.F + ' = ' + frac(b.n, b.d) + ' of a pizza each. Now compare those two fractions.';
  }

  /** The full working: put both shares over the same bottom number. */
  function compareSolution(p) {
    const L = lcm(p.A.F, p.B.F);
    const an = p.A.P * (L / p.A.F);
    const bn = p.B.P * (L / p.B.F);
    const a = reduce(p.A.P, p.A.F);
    const b = reduce(p.B.P, p.B.F);
    const verdict = p.answer === 'same' ? 'They are the same amount, so both tables get the same.' : an + '/' + L + ' is ' + (an > bn ? 'more' : 'less') + ' than ' + bn + '/' + L + ', so Table ' + p.answer + ' gets more.';
    return 'Table A: ' + frac(a.n, a.d) + (a.d === L ? '' : ' = ' + an + '/' + L) + '. Table B: ' + frac(b.n, b.d) + (b.d === L ? '' : ' = ' + bn + '/' + L) + '. ' + verdict;
  }

  function checkCompare(p, pick) {
    if (pick === p.answer) return { ok: true, msg: compareSolution(p) };
    return { ok: false, msg: compareHint(p) };
  }

  /* ---------- the round ---------- */

  /** True when this grade has "which table gets more" puzzles. */
  const hasCompare = (band, stars) => band === '4-5' || band === '6' || (band === '2-3' && clampStars(stars) >= 2);

  /** The n-th puzzle (1 to ROUND) of a round: puzzles 2 and 4 compare tables, where the grade has that; the others share pizza. */
  function makePuzzle(band, stars, n) {
    return COMPARE_AT.includes(n) && hasCompare(band, stars) ? makeCompare(band, stars) : makeShare(band, stars);
  }

  /** Stars for a solved puzzle: three, minus a star for each miss and one for an answer that was not in simplest form. */
  function starsFor(misses, loose) {
    return Math.max(1, 3 - misses - (loose ? 1 : 0));
  }

  const api = {
    makeShare, makeCompare, makePuzzle, hasCompare, checkFraction, checkSlices, checkCompare, compareSolution, compareHint, solution, starsFor, amount, tableText,
    MAX_TRIES: 3, MAX_TRIES_COMPARE: 2, MAX_CUTS, MAX_N, MAX_D, MIN_D, ROUND, COMPARE_AT,
    SKILLS: { share: 'Cut & Share: fair fractions' },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MGC = api;
})(typeof window !== 'undefined' ? window : globalThis);
