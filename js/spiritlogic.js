/* Spirit Duel: logic, no DOM. Screens are in js/spirit.js; the design and the reasons are in docs/scene-briefs.md ("Spirit Duel").
 *
 * The duel rules are adapted from a two-player prototype the owner was shown ("Knife Fight", written by a friend's Claude): two fighters on a row of 8 tiles, each
 * secretly plans a few different moves, and the two plans play out at the same time. Here nobody is hurt: hits knock "sparks" loose, and a fighter who is bumped off the
 * edge (or whose tile crumbles) floats down onto a cloud. This file is written from scratch; tests/spirit.test.js checks it against the original rules.
 *
 * Moves (the old name in brackets): Hop closer (step in), Hop back (step back), Flame puff (slash), Earth bump (shove), Splash shield (parry), Wind dash (lunge).
 * Flame beats Earth, Earth beats Splash, Splash turns Flame (and Wind) back on the attacker, Wind reaches 2 tiles.
 *
 * Four modes share this file:
 *   classic  the duel as it was: 3-beat plans, best of 3 rounds, versus a friend or the computer
 *   clues    the same duel, but each exchange you are dealt a hand of 4 moves and shown one move the other player does NOT have
 *   puzzle   clues describe a plan: work out THE plan, then pick moves that beat it (always exactly one plan fits the clues)
 *   boss     a boss follows a hidden rule for its first move each exchange: watch, test, name the rule
 */
(function (root) {
  'use strict';
  const TILES = 8, SPARKS = 5, WINS = 2, CRACK_FROM = 3, MAX_BEATS = 3;
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (a, rng) => a[Math.floor((rng || Math.random)() * a.length)];
  const shuffle = (a, rng) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor((rng || Math.random)() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };

  const MOVES = {
    hop: { name: 'Hop closer', cat: 'hop', text: 'Hop 1 tile closer.' },
    back: { name: 'Hop back', cat: 'hop', text: 'Hop 1 tile away. Dodges a flame puff and an earth bump.' },
    fire: { name: 'Flame puff', cat: 'attack', tag: 'reach 1', text: '1 spark. Beats earth bump, and a wind dash up close.' },
    earth: { name: 'Earth bump', cat: 'attack', tag: 'reach 1', text: '1 spark and bumps them back 1. Beats splash shield.' },
    water: { name: 'Splash shield', cat: 'guard', text: 'Turns a flame puff or a wind dash back on them.' },
    wind: { name: 'Wind dash', cat: 'attack', tag: 'reach 2', text: '2 sparks. Catches a hop back up close.' },
  };
  const IDS = Object.keys(MOVES);
  const CAT_WORD = { hop: 'a hop', attack: 'an attack', guard: 'a guard' };
  const CATS = ['hop', 'attack', 'guard'];
  const name = (m) => MOVES[m].name;

  /* ---------- the rules: one exchange is `beats` pairs of moves ---------- */
  class Round {
    constructor(s) { Object.assign(this, { hp: [SPARKS, SPARKS], pos: [2, 5], lo: 0, hi: TILES - 1, ex: 1 }, s); this.hp = this.hp.slice(); this.pos = this.pos.slice(); this.fell = [false, false]; }
    clone() { const r = new Round({ hp: this.hp, pos: this.pos, lo: this.lo, hi: this.hi, ex: this.ex }); r.fell = this.fell.slice(); return r; }
    get gap() { return this.pos[1] - this.pos[0]; }
    get cracked() { return this.ex >= CRACK_FROM; } // the two end tiles drop when this exchange is over
    out(i) { return this.hp[i] <= 0 || this.fell[i]; }
    get over() { return this.out(0) || this.out(1); }
    /** 0 or 1 for the winner, -1 for a draw. If the edge takes both, the one with more sparks wins. */
    get winner() { const a = this.out(0), b = this.out(1); if (a && b) return this.fell[0] && this.fell[1] && this.hp[0] !== this.hp[1] ? (this.hp[0] > this.hp[1] ? 0 : 1) : -1; return a ? 1 : 0; }

    /** One pair of moves, m = [left, right]. Order: hops, then flame and earth, then wind. Returns what happened, for drawing and for tell(). */
    beat(m) {
      const dir = [1, -1], p = this.pos;
      const e = { m, dmg: [0, 0], stopped: [false, false], landed: [false, false], turned: [false, false], push: [false, false], fell: [false, false], bump: false, wall: [false, false] };
      const hurt = (i, n) => { e.dmg[i] += n; this.hp[i] = Math.max(0, this.hp[i] - n); };
      for (const i of [0, 1]) if (m[i] === 'back') { const q = p[i] - dir[i]; if (q >= this.lo && q <= this.hi) p[i] = q; else e.wall[i] = true; }
      if (m[0] === 'hop' && m[1] === 'hop') { if (this.gap >= 3) { p[0]++; p[1]--; } else e.bump = true; }
      else for (const i of [0, 1]) if (m[i] === 'hop') { if (this.gap > 1) p[i] += dir[i]; else e.bump = true; }
      e.mid = [...p];
      if (this.gap === 1) {
        for (const i of [0, 1]) {
          const o = 1 - i;
          if (m[i] === 'fire') {
            if (m[o] === 'water') { e.turned[i] = true; hurt(i, 1); }
            else { e.landed[i] = true; hurt(o, 1); if (m[o] === 'earth' || m[o] === 'wind') e.stopped[o] = true; }
          }
          if (m[i] === 'earth' && m[o] !== 'fire' && m[o] !== 'earth') { e.landed[i] = true; e.push[o] = true; hurt(o, 1); if (m[o] === 'wind') e.stopped[o] = true; }
        }
      }
      for (const i of [0, 1]) if (e.push[i]) { p[i] -= dir[i]; if (p[i] < this.lo || p[i] > this.hi) e.fell[i] = this.fell[i] = true; }
      const W = [0, 1].map((i) => m[i] === 'wind' && !e.stopped[i]), g = this.gap;
      if (W[0] && W[1]) {
        if (g >= 3) { p[0]++; p[1]--; }
        if (g <= 3) for (const i of [0, 1]) { e.landed[i] = true; hurt(1 - i, 2); }
      } else {
        for (const i of [0, 1]) {
          if (!W[i]) continue;
          const o = 1 - i;
          if (g > 1) p[i] += dir[i];
          if (g <= 2) { if (m[o] === 'water') { e.turned[i] = true; hurt(i, 2); } else { e.landed[i] = true; hurt(o, 2); } }
        }
      }
      e.end = [...p]; e.hp = [...this.hp];
      return e;
    }
    /** After the exchange: the end tiles that are cracked drop, and so does anyone standing on one. */
    finish() {
      const e = { drop: null, fell: [false, false] };
      if (this.cracked) { e.drop = [this.lo, this.hi]; this.lo++; this.hi--; for (const i of [0, 1]) if (this.pos[i] < this.lo || this.pos[i] > this.hi) e.fell[i] = this.fell[i] = true; }
      this.ex++;
      return e;
    }
  }

  /** Play a whole exchange (all the beats of two plans) from a state without touching it. Returns { round, events, over }. */
  function playExchange(state, a, b) {
    const r = state.clone(), events = [];
    for (let k = 0; k < a.length; k++) { events.push(r.beat([a[k], b[k]])); if (r.over) return { round: r, events, over: true }; }
    r.finish();
    return { round: r, events, over: r.over };
  }
  /** How the exchange went for the LEFT fighter: +6 / -6 if it ends the round, otherwise the difference in sparks. */
  function score(state, a, b) {
    const { round, over } = playExchange(state, a, b);
    if (over) return round.winner < 0 ? 0 : round.winner === 0 ? 6 : -6;
    return round.hp[0] - round.hp[1];
  }
  /** Did the plan `you` (on the left) win this exchange against `opp`? Ends the round in your favour, or leaves you with more sparks. */
  function youWin(state, you, opp) {
    const { round, over } = playExchange(state, you, opp);
    return over ? round.winner === 0 : round.hp[0] > round.hp[1];
  }

  /** One line saying why it went the way it did. n = the two names. */
  function tell(e, n) {
    const [a, b] = e.m;
    for (const i of [0, 1]) if (e.fell[i]) return `${n[1 - i]}'s bump sends ${n[i]} floating down to a cloud!`;
    if (e.landed[0] && e.landed[1]) return a === 'wind' ? 'Both dash! Both lose sparks.' : 'Both flames meet! Both lose a spark.';
    for (const i of [0, 1]) {
      const o = 1 - i, me = n[i], you = n[o], y = e.m[o];
      if (e.turned[i]) return `${you}'s splash turns ${me}'s ${e.m[i] === 'wind' ? 'wind dash' : 'flame puff'} right back!`;
      if (e.landed[i]) {
        if (e.stopped[o]) return `${name(e.m[i])} stops ${you}'s ${name(y).toLowerCase()}!`;
        if (e.m[i] === 'earth') return y === 'water' ? 'A splash cannot stop an earth bump!' : `${me} bumps ${you} back!`;
        if (e.m[i] === 'wind') return y === 'back' ? `${you} hops back, but the wind reaches!` : `${me}'s wind dash lands!`;
        return e.wall[o] ? `${you} has no tile to hop back to!` : `${me}'s flame puff warms ${you}!`;
      }
    }
    if (a === 'earth' && b === 'earth' && e.mid[1] - e.mid[0] === 1) return 'Earth meets earth. Nobody budges.';
    for (const i of [0, 1]) {
      const o = 1 - i;
      if (['fire', 'earth', 'wind'].includes(e.m[i])) return e.m[o] === 'back' && !e.wall[o] ? `${n[o]} hops out of reach!` : ['fire', 'earth', 'wind'].includes(e.m[o]) ? 'Both miss. Too far apart.' : `${n[i]} only hits air.`;
    }
    if (a === 'water' && b === 'water') return 'Both splash. Nothing to turn back!';
    for (const i of [0, 1]) if (e.m[i] === 'water') return `${n[i]} splashes, but nobody attacks.`;
    if (e.bump) return 'Nose to nose!';
    return a === 'hop' && b === 'hop' ? 'They hop closer.' : a === 'back' && b === 'back' ? 'Both hop back.' : 'They dance around.';
  }

  /* ---------- plans ---------- */
  function perms(pool, L) {
    const out = [];
    const go = (cur) => { if (cur.length === L) { out.push(cur.slice()); return; } for (const m of pool) if (!cur.includes(m)) { cur.push(m); go(cur); cur.pop(); } };
    go([]);
    return out;
  }
  const allPlans = (L, pool) => perms(pool || IDS, L);
  const planText = (p) => p.map(name).join(', then ');

  /* ---------- grade settings ---------- */
  /** Beats per plan by band: the youngest plan 2 moves, everyone else 3. */
  const beatsFor = (band) => (band === 'K-1' ? 2 : MAX_BEATS);

  /* ---------- clues ---------- */
  /** Every clue we can write about a plan of L moves. kinds: which families a grade has. Each clue: { key, kind, test(plan), text(who) }. */
  function allClues(L, kinds) {
    const has = (k) => kinds.includes(k), out = [];
    const C = (key, kind, test, text, nonvac) => out.push({ key, kind, test, text, nonvac: nonvac || null });
    if (has('has')) for (const m of IDS) {
      C('has:' + m, 'has', (q) => q.includes(m), (w) => `${w} plan has ${name(m)}.`);
      C('no:' + m, 'has', (q) => !q.includes(m), (w) => `${w} plan has no ${name(m)}.`);
    }
    if (has('beat')) for (let k = 0; k < L; k++) for (const c of CATS) {
      C(`beat${k}:${c}`, 'beat', (q) => MOVES[q[k]].cat === c, (w) => `${w} beat ${k + 1} is ${CAT_WORD[c]}.`);
      C(`beat${k}:not${c}`, 'beat', (q) => MOVES[q[k]].cat !== c, (w) => `${w} beat ${k + 1} is not ${CAT_WORD[c]}.`);
    }
    if (has('count')) for (let n = 0; n <= L; n++) C('attacks:' + n, 'count', (q) => q.filter((m) => MOVES[m].cat === 'attack').length === n, (w) => (n === 0 ? `${w} plan has no attacks.` : `${w} plan has ${['', 'one attack', 'two attacks', 'three attacks'][n]}.`));
    if (has('order')) for (const x of IDS) for (const y of IDS) if (x !== y) C(`before:${x}:${y}`, 'order', (q) => q.includes(x) && q.includes(y) && q.indexOf(x) < q.indexOf(y), (w) => `In ${w.toLowerCase()} plan, ${name(x)} comes before ${name(y)}.`);
    if (has('cond')) for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) if (i !== j) for (const c1 of CATS) for (const c2 of CATS) {
      const ante = (q) => MOVES[q[i]].cat === c1;
      C(`if${i}${c1}:${j}${c2}`, 'cond', (q) => !ante(q) || MOVES[q[j]].cat === c2, (w) => `If ${w.toLowerCase()} beat ${i + 1} is ${CAT_WORD[c1]}, then beat ${j + 1} is ${CAT_WORD[c2]}.`, ante);
    }
    return out;
  }
  const subject = (w) => w; // 'Their'
  const clueText = (c, who) => c.text(who || 'Their');

  /** The clue kinds each band has. */
  const KINDS = { 'K-1': ['has', 'beat'], '2-3': ['has', 'beat', 'count'], '4-5': ['has', 'beat', 'count', 'order'], '6': ['has', 'beat', 'count', 'order', 'cond'] };

  /** A set of true clues about `plan` that together leave exactly that plan (among every plan of that length) and nothing is redundant. */
  function clueSet(plan, kinds, rng, extra) {
    const L = plan.length, plans = allPlans(L), cl = allClues(L, kinds);
    const truths = shuffle(cl.filter((c) => c.test(plan) && (!c.nonvac || c.nonvac(plan))), rng);
    let left = plans, chosen = [];
    for (const c of truths) { const nl = left.filter(c.test); if (nl.length < left.length) { chosen.push(c); left = nl; if (left.length === 1) break; } }
    if (left.length !== 1) return null;
    for (const c of chosen.slice()) { // drop any clue that the others make redundant
      const rest = chosen.filter((x) => x !== c);
      if (plans.filter((q) => rest.every((x) => x.test(q))).length === 1) chosen = rest;
    }
    const spare = truths.filter((c) => !chosen.includes(c));
    for (let i = 0; i < (extra || 0) && i < spare.length; i++) chosen.push(spare[i]);
    return chosen;
  }

  /** The plans that every clue allows. */
  const consistent = (clues, L) => allPlans(L).filter((q) => clues.every((c) => c.test(q)));
  /** The first clue a guessed plan breaks, or null. */
  const brokenBy = (guess, clues) => clues.find((c) => !c.test(guess)) || null;

  /* ---------- puzzle mode ---------- */
  const START_POS = [[2, 5], [3, 5], [3, 4], [1, 4], [2, 4]];
  /** A duel puzzle: the clues leave one possible opponent plan (stage 1: work it out), and you win by picking a plan that beats it (stage 2). */
  function makePuzzle(band, stars, rng) {
    const L = beatsFor(band), kinds = KINDS[band] || KINDS['2-3'], st = Math.min(3, Math.max(1, stars | 0 || 1));
    const plans = allPlans(L);
    for (let attempt = 0; attempt < 400; attempt++) {
      const truth = pick(plans, rng), pos = pick(START_POS, rng);
      const clues = clueSet(truth, kinds, rng, st === 1 ? 1 : 0);
      if (!clues || clues.length < (L === 2 ? 2 : 3)) continue;
      const start = new Round({ pos });
      const winners = plans.filter((p) => youWin(start, p, truth));
      if (!winners.length || winners.length / plans.length > 0.25) continue;
      return { id: 'spirit', kind: 'puzzle', band, L, pos, truth, clues, clueTexts: clues.map((c) => clueText(c)), winners: winners.length, total: plans.length };
    }
    throw new Error('could not build a spirit puzzle');
  }
  /** Stage 1: is the guess the opponent's plan? Wrong guesses name the clue they break. */
  function checkRead(p, guess) {
    if (guess.length === p.truth.length && guess.every((m, i) => m === p.truth[i])) return { ok: true, msg: 'Yes! Only that plan fits every clue: ' + planText(p.truth) + '.' };
    const bad = brokenBy(guess, p.clues);
    return { ok: false, msg: bad ? `${planText(guess)}? But: "${clueText(bad)}" That does not fit.` : 'That fits every clue so far, but another clue must rule it out. Read the clues again.' };
  }
  /** Stage 2: does your plan win? The message shows the exchange so a wrong answer explains itself. */
  function checkBeat(p, you) {
    const start = new Round({ pos: p.pos }), { round, events, over } = playExchange(start, you, p.truth);
    const ok = over ? round.winner === 0 : round.hp[0] > round.hp[1];
    const lines = events.map((e, k) => `Beat ${k + 1}: ${tell(e, ['You', 'They'])}`).join(' ');
    const tail = over ? (round.winner === 0 ? ' They float down to a cloud!' : round.winner === 1 ? ' You float down to a cloud!' : ' Nobody wins.') : ` Sparks: you ${round.hp[0]}, them ${round.hp[1]}.`;
    return { ok, msg: lines + tail, round, events };
  }
  /** A plan that wins, for the "out of tries" panel. */
  function solvePuzzle(p) {
    const start = new Round({ pos: p.pos }), win = allPlans(p.L).filter((q) => youWin(start, q, p.truth));
    return win.sort((a, b) => score(start, b, p.truth) - score(start, a, p.truth))[0];
  }

  /* ---------- clue duel: hands ---------- */
  const HAND = 4;
  const dealHand = (rng) => shuffle(IDS, rng).slice(0, HAND);
  /** One true clue about a hand: a move it does NOT have. */
  const handClue = (hand, rng) => pick(IDS.filter((m) => !hand.includes(m)), rng);
  const handText = (m, who) => `${who || 'Their'} hand has no ${name(m)}.`;

  /* ---------- the computer ---------- */
  const PERSONAS = {
    bold: { name: 'Spark the Chick', art: 'chick', blurb: 'Loves flames and dashes. Not much for hiding.', w: { fire: 3, earth: 2, wind: 3, hop: 1.4, back: 0.6, water: 0.5 } },
    careful: { name: 'Mossy the Frog', art: 'frog', blurb: 'Loves splash shields and hopping back.', w: { fire: 0.7, earth: 0.7, wind: 0.7, hop: 1, back: 3, water: 3 } },
    tricky: { name: 'Professor Owl', art: 'owl', blurb: 'Hard to read. Mixes everything up.', w: { fire: 1, earth: 1, wind: 1, hop: 1, back: 1, water: 1 }, blend: 0.5 }, // half the time it plays like the champion, half the time at random
    smart: { name: 'Master Panda', art: 'panda', blurb: 'Plays like a champion. Think carefully!', w: null },
  };
  const OPPONENTS = { 'K-1': ['bold', 'careful'], '2-3': ['bold', 'careful', 'tricky'], '4-5': ['bold', 'careful', 'tricky', 'smart'], '6': ['bold', 'careful', 'tricky', 'smart'] };

  /** Regret matching on a zero-sum matrix A[i][j] (payoff to the row player). Returns the row player's average mix. */
  function mix(A, iters) {
    const n = A.length, m = A[0].length, R = new Float64Array(n), Q = new Float64Array(m), S = new Float64Array(n);
    const strat = (r) => { let t = 0; for (const x of r) t += Math.max(0, x); return Array.from(r, (x) => (t > 0 ? Math.max(0, x) / t : 1 / r.length)); };
    for (let t = 0; t < (iters || 200); t++) {
      const p = strat(R), q = strat(Q), u = new Float64Array(n), w = new Float64Array(m);
      let v = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = A[i][j]; u[i] += a * q[j]; w[j] -= a * p[i]; }
      for (let i = 0; i < n; i++) v += u[i] * p[i];
      for (let i = 0; i < n; i++) { R[i] += u[i] - v; S[i] += p[i]; }
      for (let j = 0; j < m; j++) Q[j] += w[j] + v;
    }
    const tot = S.reduce((a, b) => a + b, 0);
    return Array.from(S, (x) => x / tot);
  }
  const sample = (items, probs, rng) => { let r = (rng || Math.random)(); for (let i = 0; i < items.length; i++) if ((r -= probs[i]) <= 0) return items[i]; return items[items.length - 1]; };

  /**
   * The computer's plan. persona: a key of PERSONAS. state: the Round. side: 0 or 1 (which fighter it is). L: beats. hand: the moves it may use.
   * theirPool: the moves the other fighter might have (everything, or what a clue leaves). The computer never sees the other player's plan.
   */
  function aiPlan(persona, state, side, L, hand, theirPool, rng) {
    const mine = allPlans(L, hand || IDS);
    const P = PERSONAS[persona] || PERSONAS.tricky;
    if (P.w && !(P.blend && (rng || Math.random)() < P.blend)) {
      const wt = mine.map((p) => p.reduce((a, m) => a * P.w[m], 1));
      const t = wt.reduce((a, b) => a + b, 0);
      return sample(mine, wt.map((x) => x / t), rng);
    }
    const theirs = allPlans(L, theirPool || IDS);
    const A = mine.map((p) => theirs.map((q) => (side === 0 ? score(state, p, q) : -score(state, q, p))));
    return sample(mine, mix(A, 120), rng);
  }

  /* ---------- boss mode ---------- */
  /** Which move beats a given move (used by one boss rule). */
  const COUNTER = { fire: 'water', earth: 'fire', water: 'earth', wind: 'fire', hop: 'wind', back: 'wind' };
  /* ctx: { hist: [{ you, boss, gap }], n: exchanges so far, gap: tiles between the two now }. first(ctx) is the boss's opening move. */
  const last = (ctx, i) => (ctx.hist.length ? ctx.hist[ctx.hist.length - 1].you[i < 0 ? ctx.hist[ctx.hist.length - 1].you.length - 1 : i] : null);
  const BOSS_RULES = [
    { id: 'always-fire', band: 0, text: 'It always starts with a Flame puff.', first: () => 'fire' },
    { id: 'always-wind', band: 0, text: 'It always starts with a Wind dash.', first: () => 'wind' },
    { id: 'always-water', band: 0, text: 'It always starts with a Splash shield.', first: () => 'water' },
    { id: 'alt-wind-water', band: 1, text: 'It switches between Wind dash and Splash shield every time.', first: (c) => (c.n % 2 === 0 ? 'wind' : 'water') },
    { id: 'alt-fire-hop', band: 1, text: 'It switches between Flame puff and Hop closer every time.', first: (c) => (c.n % 2 === 0 ? 'fire' : 'hop') },
    { id: 'cycle', band: 1, text: 'It goes Flame puff, Earth bump, Splash shield, and then starts again.', first: (c) => ['fire', 'earth', 'water'][c.n % 3] },
    { id: 'copy-first', band: 1, text: 'It starts with the move you started with last time.', first: (c) => last(c, 0) || 'hop' },
    { id: 'close-far', band: 2, text: 'It hops closer when you are far away, and puffs a flame when you are next to it.', first: (c) => (c.gap > 1 ? 'hop' : 'fire') },
    { id: 'copy-last', band: 2, text: 'It starts with the move you finished with last time.', first: (c) => last(c, -1) || 'hop' },
    { id: 'counter-first', band: 3, text: 'It starts with the move that beats the move you started with last time.', first: (c) => (last(c, 0) ? COUNTER[last(c, 0)] : 'water') },
    { id: 'counter-last', band: 3, text: 'It starts with the move that beats the move you finished with last time.', first: (c) => (last(c, -1) ? COUNTER[last(c, -1)] : 'fire') },
  ];
  const BAND_INDEX = { 'K-1': 0, '2-3': 1, '4-5': 2, '6': 3 };
  const rulesFor = (band) => BOSS_RULES.filter((r) => r.band <= (BAND_INDEX[band] == null ? 1 : BAND_INDEX[band]) && r.band >= Math.max(0, (BAND_INDEX[band] || 0) - 1));
  /** The boss's habit: after its opening move it plays these in order, skipping any it already used. */
  const makeHabit = (rng) => shuffle(IDS, rng);
  function bossPlan(rule, habit, ctx, L) {
    const f = rule.first(ctx);
    return [f, ...habit.filter((m) => m !== f)].slice(0, L);
  }
  /** A boss: a rule for this band, a habit, and three other rules to mix in as choices. */
  function makeBoss(band, rng) {
    const pool = rulesFor(band), rule = pick(pool, rng);
    const decoys = shuffle(BOSS_RULES.filter((r) => r.id !== rule.id && Math.abs(r.band - (BAND_INDEX[band] || 0)) <= 2), rng).slice(0, 3);
    return { id: 'spirit', kind: 'boss', band, L: beatsFor(band), rule, habit: makeHabit(rng), choices: shuffle([rule, ...decoys], rng) };
  }
  /** A guess at the boss's rule: right, wrong with the exchange that proves it wrong, or "fits so far". hist entries: { you, boss, gap }. */
  function checkRule(boss, guess, hist) {
    if (guess.id === boss.rule.id) return { ok: true, msg: 'That is the rule! ' + boss.rule.text };
    for (let t = 0; t < hist.length; t++) {
      const ctx = { hist: hist.slice(0, t), n: t, gap: hist[t].gap }, say = guess.first(ctx);
      if (say !== hist[t].boss[0]) return { ok: false, proof: t, msg: `Not that one. In exchange ${t + 1} the boss started with ${name(hist[t].boss[0])}, but that rule says ${name(say)}.` };
    }
    return { ok: false, proof: -1, msg: 'That rule fits everything you have seen so far, but it is not the boss\'s rule. Watch another exchange to tell them apart.' };
  }
  /** Stars for naming the rule: faster is better. */
  const bossStars = (exchanges, misses) => Math.max(1, (exchanges <= 3 ? 3 : exchanges <= 5 ? 2 : 1) - misses);

  const api = {
    TILES, SPARKS, WINS, CRACK_FROM, MAX_BEATS, HAND, MOVES, IDS, CATS, PERSONAS, OPPONENTS, BOSS_RULES, KINDS, START_POS, COUNTER,
    Round, playExchange, score, youWin, tell, perms, allPlans, planText, beatsFor, allClues, clueText, clueSet, consistent, brokenBy,
    makePuzzle, checkRead, checkBeat, solvePuzzle, dealHand, handClue, handText, aiPlan, mix, makeBoss, bossPlan, checkRule, bossStars, rulesFor,
    MAX_TRIES: 3,
    SKILLS: { 'spirit-clue': 'Spirit Duel: reading clues', 'spirit-rule': 'Spirit Duel: finding the rule', spirit: 'Spirit Duel: planning moves' },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SPL = api;
})(typeof window !== 'undefined' ? window : globalThis);
