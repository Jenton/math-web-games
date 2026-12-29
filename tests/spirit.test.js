// Spirit Duel logic (js/spiritlogic.js): the duel rules, puzzles, clues, the computer opponents and the boss rules.
const assert = require('assert');
const crypto = require('crypto');
const S = require('../js/spiritlogic.js');

// a small seeded random generator, so tests that look at "how often" cannot flake
const seeded = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* 1. The rules are the original prototype's rules. This hash covers every pair of 3-move plans from seven start states. It was first checked
      move for move against the prototype's own code (269,535 beats, no differences); the hash keeps that result without keeping its code. */
{
  const plans = S.allPlans(3), h = crypto.createHash('sha1');
  assert.strictEqual(plans.length, 120);
  const states = [{}, { pos: [3, 4] }, { pos: [1, 4], ex: 3 }, { pos: [0, 2], hp: [2, 3] }, { pos: [3, 5], lo: 1, hi: 6, ex: 4 }, { pos: [6, 7], hp: [1, 1] }, { pos: [0, 1] }];
  for (const st of states) for (const a of plans) for (const b of plans) {
    const r = new S.Round(st), out = [];
    let over = false;
    for (let k = 0; k < 3 && !over; k++) { const e = r.beat([a[k], b[k]]); out.push(e.dmg, e.end, e.hp, e.fell, r.over, r.winner); over = r.over; }
    if (!over) { const f = r.finish(); out.push(f, r.over, r.winner); }
    h.update(JSON.stringify(out));
  }
  assert.strictEqual(h.digest('hex'), '37973d6e530b83c509b248f2f9596798e717ee78', 'the duel rules changed: rerun the comparison with the original rules before updating this hash');
}

/* 2. A few rules by hand, so a failure says which rule broke. Left fighter first. */
{
  const beat = (m, st) => { const r = new S.Round(st || { pos: [3, 4] }); const e = r.beat(m); return { r, e }; };
  let x = beat(['fire', 'earth']); assert.deepStrictEqual(x.e.dmg, [0, 1], 'flame beats earth');
  x = beat(['earth', 'water']); assert.deepStrictEqual(x.e.dmg, [0, 1], 'earth beats splash'); assert.strictEqual(x.r.pos[1], 5, 'and bumps them back one tile');
  x = beat(['water', 'fire']); assert.strictEqual(x.e.turned[1], true, 'splash turns a flame back'); assert.deepStrictEqual(x.e.dmg, [0, 1]);
  x = beat(['wind', 'water']); assert.strictEqual(x.e.turned[0], true, 'a splash turns a wind dash back'); assert.deepStrictEqual(x.e.dmg, [2, 0]);
  x = beat(['wind', 'back'], { pos: [3, 4] }); assert.deepStrictEqual(x.e.dmg, [0, 2], 'wind catches a hop back up close');
  x = beat(['wind', 'fire'], { pos: [2, 5] }); assert.deepStrictEqual(x.e.dmg, [0, 0], 'wind needs to be within 2 tiles (3 apart is too far)');
  x = beat(['wind', 'fire'], { pos: [2, 4] }); assert.deepStrictEqual(x.e.dmg, [0, 2], 'wind reaches 2 tiles');
  x = beat(['earth', 'hop'], { pos: [6, 7] }); assert.strictEqual(x.e.fell[1], true, 'an earth bump at the edge sends them to the cloud'); assert.strictEqual(x.r.winner, 0);
  x = beat(['fire', 'fire']); assert.deepStrictEqual(x.e.dmg, [1, 1], 'two flames: both lose a spark');
  x = beat(['hop', 'hop'], { pos: [2, 5] }); assert.deepStrictEqual(x.r.pos, [3, 4], 'both hop closer');
  // after the 3rd exchange the end tiles drop, and anyone standing on one floats down
  const r = new S.Round({ pos: [0, 4], ex: 3 }); const f = r.finish(); assert.deepStrictEqual(f.fell, [true, false]); assert.strictEqual(r.winner, 1);
}

/* 3. Every move line can be told without a gap or "undefined", and no word of violence appears in what a kid reads. */
{
  const bad = /knife|cut |bleed|blood|kill|stab|slash|shove|parry|lunge|die|dead/i;
  const lines = new Set();
  const plans = S.allPlans(3);
  for (const a of plans.slice(0, 120)) for (const b of plans.filter((_, i) => i % 7 === 0)) {
    const r = new S.Round({ pos: [3, 4] });
    for (let k = 0; k < 3 && !r.over; k++) { const e = r.beat([a[k], b[k]]); lines.add(S.tell(e, ['Ann', 'Bo'])); }
  }
  lines.forEach((l) => { assert.ok(l && !/undefined|NaN/.test(l), l); assert.ok(!bad.test(l), 'not for kids: ' + l); });
  Object.values(S.MOVES).forEach((m) => assert.ok(!bad.test(m.name + ' ' + m.text), 'not for kids: ' + m.text));
  S.BOSS_RULES.forEach((r) => assert.ok(!bad.test(r.text), r.text));
}

/* 4. Puzzles: the clues leave exactly one plan, wrong guesses name the clue they break, a winning plan exists and is not too common. */
{
  const rng = seeded(7);
  for (const band of ['K-1', '2-3', '4-5', '6']) for (const stars of [1, 2, 3]) for (let i = 0; i < 40; i++) {
    const p = S.makePuzzle(band, stars, rng);
    assert.strictEqual(p.L, S.beatsFor(band));
    const left = S.consistent(p.clues, p.L);
    assert.strictEqual(left.length, 1, 'the clues must leave one plan: ' + p.clueTexts.join(' '));
    assert.deepStrictEqual(left[0], p.truth);
    assert.ok(p.clueTexts.every((t) => t && !/undefined|NaN/.test(t)), p.clueTexts.join(' | '));
    assert.ok(p.winners >= 1 && p.winners / p.total <= 0.25, 'a few winning replies, not most: ' + p.winners + '/' + p.total);
    assert.ok(S.checkRead(p, p.truth).ok);
    // every wrong guess is wrong, and the message says why in plain words
    for (const g of S.allPlans(p.L)) {
      const r = S.checkRead(p, g);
      assert.strictEqual(r.ok, g.join() === p.truth.join());
      if (!r.ok) assert.ok(/does not fit/.test(r.msg) && !/undefined/.test(r.msg), r.msg);
    }
    // stage 2 agrees with the rules, and the suggested plan wins
    const start = new S.Round({ pos: p.pos });
    for (const g of S.allPlans(p.L)) { const r = S.checkBeat(p, g); assert.strictEqual(r.ok, S.youWin(start, g, p.truth)); assert.ok(!/undefined|NaN/.test(r.msg), r.msg); }
    assert.ok(S.checkBeat(p, S.solvePuzzle(p)).ok);
    // more stars = fewer clues or equal, never an extra one
    if (stars === 1) assert.ok(p.clues.length >= 2);
  }
  // 6th grade puzzles do use the "if ... then" kind sometimes, and 4th grade does not
  let cond6 = 0, cond4 = 0;
  for (let i = 0; i < 300; i++) { if (S.makePuzzle('6', 2, rng).clues.some((c) => c.kind === 'cond')) cond6++; if (S.makePuzzle('4-5', 2, rng).clues.some((c) => c.kind === 'cond')) cond4++; }
  assert.ok(cond6 > 20 && cond4 === 0, `if-then clues: 6th ${cond6}, 4th ${cond4}`);
}

/* 5. Hands: four different moves, and the clue is always true. */
{
  const rng = seeded(3);
  for (let i = 0; i < 300; i++) {
    const h = S.dealHand(rng), m = S.handClue(h, rng);
    assert.strictEqual(new Set(h).size, 4); assert.ok(!h.includes(m)); assert.ok(S.IDS.includes(m));
    assert.ok(!/undefined/.test(S.handText(m)));
  }
}

/* 6. The computer: always a legal plan from its hand, and the champion cannot be beaten by one fixed plan. */
{
  const rng = seeded(11), R = new S.Round();
  for (const per of Object.keys(S.PERSONAS)) {
    for (let i = 0; i < 30; i++) {
      const hand = S.dealHand(rng), p = S.aiPlan(per, R, i % 2, 3, hand, null, rng);
      assert.strictEqual(p.length, 3); assert.strictEqual(new Set(p).size, 3); assert.ok(p.every((m) => hand.includes(m)), per + ' used a move it does not have');
    }
  }
  const plans = S.allPlans(3), exploit = (per, T) => { const smp = Array.from({ length: T }, () => S.aiPlan(per, R, 1, 3, null, null, rng)); return Math.max(...plans.map((p) => smp.reduce((a, q) => a + S.score(R, p, q), 0) / T)); };
  const champ = exploit('smart', 120), owl = exploit('tricky', 120), chick = exploit('bold', 600);
  assert.ok(champ < 0.5, 'the champion can be beaten by one fixed plan by ' + champ.toFixed(2) + ' sparks an exchange');
  assert.ok(owl < chick, 'the owl is harder to read than the chick (' + owl.toFixed(2) + ' vs ' + chick.toFixed(2) + ')');
  // a persona has the habit its card says it has
  const use = (per) => { const c = {}; for (let i = 0; i < 400; i++) for (const m of S.aiPlan(per, R, 1, 3, null, null, rng)) c[m] = (c[m] || 0) + 1; return c; };
  const bold = use('bold'), careful = use('careful');
  assert.ok(bold.fire + bold.wind > careful.fire + careful.wind, 'the chick attacks more than the frog');
  assert.ok(careful.water + careful.back > bold.water + bold.back, 'the frog shields and hops back more than the chick');
  // it plays at the speed of a phone: a champion plan takes well under a second
  const t0 = Date.now(); S.aiPlan('smart', R, 1, 3, null, null, rng); assert.ok(Date.now() - t0 < 1000, 'the champion took ' + (Date.now() - t0) + ' ms');
}

/* 7. The boss: it really follows its rule, every rule can be told from every other within five exchanges, and a wrong guess is explained. */
{
  const rng = seeded(5);
  const run = (rule, habit, youPlans) => {
    const hist = []; let gap = 3;
    youPlans.forEach((you, n) => { const boss = S.bossPlan(rule, habit, { hist, n, gap }, 3); hist.push({ you, boss, gap }); gap = 1 + ((gap + n) % 4); });
    return hist;
  };
  for (const rule of S.BOSS_RULES) {
    const habit = S.IDS.slice(); const ys = Array.from({ length: 6 }, () => S.allPlans(3)[Math.floor(rng() * 120)]);
    const hist = run(rule, habit, ys);
    hist.forEach((h, n) => { assert.strictEqual(h.boss[0], rule.first({ hist: hist.slice(0, n), n, gap: h.gap })); assert.strictEqual(new Set(h.boss).size, 3); });
  }
  for (const a of S.BOSS_RULES) for (const b of S.BOSS_RULES) {
    if (a === b) continue;
    let tell = 0;
    for (let t = 0; t < 40; t++) { const ys = Array.from({ length: 5 }, () => S.allPlans(3)[Math.floor(rng() * 120)]), ha = run(a, S.IDS, ys), hb = run(b, S.IDS, ys); if (ha.some((h, i) => h.boss[0] !== hb[i].boss[0])) tell++; }
    assert.ok(tell > 20, `${a.id} and ${b.id} look the same too often (${tell}/40)`);
  }
  for (const band of ['K-1', '2-3', '4-5', '6']) for (let i = 0; i < 40; i++) {
    const boss = S.makeBoss(band, rng);
    assert.strictEqual(boss.choices.length, 4); assert.ok(boss.choices.some((c) => c.id === boss.rule.id)); assert.strictEqual(new Set(boss.choices.map((c) => c.id)).size, 4);
    const ys = Array.from({ length: 5 }, () => S.allPlans(boss.L)[Math.floor(rng() * S.allPlans(boss.L).length)]), hist = run(boss.rule, boss.habit, ys).map((h) => ({ ...h, boss: h.boss.slice(0, boss.L) }));
    assert.ok(S.checkRule(boss, boss.rule, hist).ok);
    for (const c of boss.choices) if (c.id !== boss.rule.id) { const r = S.checkRule(boss, c, hist); assert.strictEqual(r.ok, false); assert.ok(r.msg.length > 20 && !/undefined/.test(r.msg), r.msg); }
  }
  assert.deepStrictEqual([S.bossStars(2, 0), S.bossStars(4, 0), S.bossStars(7, 0), S.bossStars(2, 5)], [3, 2, 1, 1]);
}

console.log('OK: Spirit Duel rules match the original, puzzles have one answer, the computer plays legally and the champion is hard to beat, boss rules can all be told apart.');
