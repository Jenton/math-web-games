/* Spirit Duel screens (logic and rules are in js/spiritlogic.js; the design is in docs/scene-briefs.md).
 * One arena and one planner serve all four modes:
 *   classic  the original duel (3-beat secret plans, best of 3 rounds), versus a friend on one phone or the computer
 *   clues    the same duel, but with a hand of 4 moves each exchange and one clue about the other player's hand
 *   puzzle   read the clues to work out an opponent's plan, then pick moves that beat it
 *   boss     a boss opens each exchange by a hidden rule: watch it, then name the rule
 * Nothing here hurts anyone: hits knock "sparks" loose and a fighter who is bumped off the edge floats down onto a cloud. No timers on the player. */
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const wait = (ms) => new Promise((r) => setTimeout(r, root.__spiritFast ? 0 : UI.reduced() ? Math.min(ms, 120) : ms));
  const art = (n) => 'assets/kenney/animals/' + n + '.png';
  const PUZZLES = 5;
  let ctx = null;
  let S = null; // the session: { mode, band, L, names, vs, persona, wins, R, ... }
  let PL = null; // the planner on screen: { pick(m), drop(k), back(), lock(), count }
  let bound = false;
  let token = 0; // bumped on every screen change, so a fight that is still playing stops touching a screen that has moved on

  /* ---------- icons ---------- */
  const ICON = {
    hop: '<path d="M4 12h13M12 6l6 6-6 6"/>',
    back: '<path d="M20 12H7M12 6l-6 6 6 6"/>',
    fire: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    earth: '<path d="M4 18l2-7 5-5 6 3 3 5-3 4z"/><path d="M9 12l3 2 3-3"/>',
    water: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/><path d="M9 14a3 3 0 0 0 3 3"/>',
    wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h8"/>',
  };
  /** side 1 is the spirit on the right, who faces left: moves that travel are mirrored, so the arrow points the way the spirit really goes. */
  const ico = (m, side) => `<svg viewBox="0 0 24 24" class="mv-${m}" aria-hidden="true"><g${side === 1 && ['hop', 'back', 'wind'].includes(m) ? ' transform="matrix(-1 0 0 1 24 0)"' : ''} fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICON[m]}</g></svg>`;
  const mvName = (m) => SPL.MOVES[m].name;

  /* ---------- screen plumbing ---------- */
  const panel = (html, cls) => { token++; PL = null; const p = $('spPanel'); p.className = 'sp-panel' + (cls ? ' ' + cls : ''); p.innerHTML = html; };
  const say = (t) => { const m = $('spSay'); m.textContent = t || ''; m.hidden = !t; };
  const pills = (a, b) => { $('spPill').textContent = a || ''; $('spPill').hidden = !a; $('spPill2').textContent = b || ''; $('spPill2').hidden = !b; };
  const tap = (q, fn) => { const e = document.querySelector(q); if (e) e.onclick = fn; };
  const tapAll = (q, fn) => document.querySelectorAll(q).forEach((b) => { b.onclick = () => fn(b); });

  /* ---------- the arena: 8 tiles over the clouds, two fighters ---------- */
  function buildArena() {
    const tiles = $('spTiles');
    tiles.innerHTML = Array.from({ length: SPL.TILES }, () => '<i class="sp-tile"></i>').join('');
    [0, 1].forEach((i) => { $('spF' + i).innerHTML = `<span class="sp-bod"><span class="sp-dizzy" aria-hidden="true">✦ ✦ ✦</span></span><span class="sp-acts"></span>`; });
  }
  function setFighter(i, a, name) { const f = $('spF' + i); f.setAttribute('aria-label', name); f.classList.toggle('big', a === 'cow'); SpiritFx.setWeight(i, a); SpiritBody.wear(i, a); }
  /** Draw a position at rest. up = false keeps everyone's pose (the edge is crumbling mid-scene). */
  function drawArena(R, up) {
    if (up !== false) SpiritFx.reset();
    [0, 1].forEach((i) => { $('spF' + i).style.setProperty('--x', R.pos[i]); });
    document.querySelectorAll('#spTiles .sp-tile').forEach((t, k) => {
      t.classList.toggle('gone', k < R.lo || k > R.hi);
      t.classList.toggle('crack', R.cracked && k >= R.lo && k <= R.hi && (k === R.lo || k === R.hi) && !R.over);
    });
  }
  function drawHud(R, hp) {
    const h = hp || (R ? R.hp : [SPL.SPARKS, SPL.SPARKS]);
    $('spHud').hidden = !S.names;
    if (!S.names) return;
    const was = S.shownHp || h; S.shownHp = h.slice();
    $('spHud').innerHTML = [0, 1].map((i) => `<div class="s${i}"><b>${esc(S.names[i])}</b><span class="pips" aria-label="${h[i]} of ${SPL.SPARKS} sparks">${Array.from({ length: SPL.SPARKS }, (_, k) => `<i class="${k < h[i] ? 'on' : k < was[i] ? 'lost' : ''}"></i>`).join('')}</span>${S.wins ? `<small>${'★'.repeat(S.wins[i])}${'☆'.repeat(SPL.WINS - S.wins[i])}</small>` : ''}</div>`).join('');
  }
  function sparkFloat(i, n) {
    const f = document.createElement('span');
    f.className = 'sp-float'; f.textContent = '−' + n + ' ✦';
    f.style.setProperty('--x', $('spF' + i).style.getPropertyValue('--x'));
    $('spFx').appendChild(f); setTimeout(() => f.remove(), 1100);
  }
  const clearActs = () => document.querySelectorAll('.sp-acts').forEach((a) => (a.innerHTML = ''));
  function showAct(i, m) { $('spF' + i).querySelector('.sp-acts').innerHTML = `<span class="sp-act ${m}">${ico(m, i)}</span>`; }
  const hideActs = (L) => { for (const i of [0, 1]) $('spF' + i).querySelector('.sp-acts').innerHTML = `<span class="sp-act q">${Array(L).fill('?').join(' ')}</span>`; };

  /* Pauses for reading. They are the same with Reduce motion on (a pause is not animation), and a tap on the arena, the "Next" button or Enter ends the one that is running.
   * The action between them always plays, so nobody can skip past a hit by accident. */
  const READ = { 'K-1': 3500, '2-3': 2500, '4-5': 2000, 6: 2000 }; // ms a result sentence stays up, by the player's own grade
  const readMs = () => READ[Grades.bandOf(Store.grade(ctx.profile))] || 2500;
  let pause = null; // { go, at }
  const linger = (ms) => new Promise((r) => {
    if (root.__spiritFast || ms <= 0) { setTimeout(r, 0); return; }
    const me = { at: Date.now(), go: () => { clearTimeout(timer); if (pause === me) pause = null; r(); } }, timer = setTimeout(me.go, ms);
    pause = me;
  });
  /** Skip the pause that is running. One that has only just begun is left alone, so a double tap skips one step, not two. */
  function skip() { if (!pause || Date.now() - pause.at < 200) return false; pause.go(); return true; }
  /** The row of slots under the arena: "?" until a move is revealed, then the move. */
  function revealPanel(L, names) {
    panel(`<div class="sp-beats">${[0, 1].map((i) => `<div><b class="t${i}">${esc(names[i])}</b>${Array.from({ length: L }, (_, k) => `<span class="b${i} q" id="spR${i}-${k}">?</span>`).join('')}</div>`).join('')}</div><button type="button" class="btn ghost" id="spNext">Next &#9193;</button>`, 'fight');
    tap('#spNext', skip);
  }
  function revealMove(i, k, m) {
    const el = $('spR' + i + '-' + k);
    if (el) { el.className = 'b' + i; el.innerHTML = ico(m, i) + mvName(m); }
    showAct(i, m);
  }
  const markBeat = (k) => document.querySelectorAll('#spPanel .sp-beats span').forEach((el) => el.classList.toggle('now', el.id.endsWith('-' + k)));

  const HOPS = ['hop', 'back'];
  /** Play one beat on the arena: reveal one move, then the other, then act it out (js/spiritfx.js) and say what happened. */
  async function playBeat(from, e, names, k, n) {
    const t = token;
    markBeat(k); clearActs();
    say(`Beat ${k + 1} of ${n}`);
    await linger(700); if (t !== token) return;
    for (const i of [0, 1]) {
      revealMove(i, k, e.m[i]);
      say(`${names[i]} plays ${mvName(e.m[i])}…`);
      Sfx.play('card'); await linger(1300); if (t !== token) return;
    }
    // everything below is the same order the rules resolve in: hops, then flame / earth / splash, then wind
    const F = SpiritFx, T = F.T, acts = [0, 1].filter((i) => !HOPS.includes(e.m[i])), put = (i, x) => $('spF' + i).style.setProperty('--x', x);
    const grand = (i) => (e.landed[i] || e.turned[i]) && e.dmg[e.turned[i] ? i : 1 - i] > 1; // a two-spark hit gets the full show; small hits stay small
    let shown = 0;
    const result = () => { if (shown) return; shown = Date.now(); drawHud(null, e.hp); say(SPL.tell(e, names)); [0, 1].forEach((i) => { if (e.dmg[i] > 0) sparkFloat(i, e.dmg[i]); }); };
    F.cam('close');
    const hops = [0, 1].filter((i) => HOPS.includes(e.m[i]));
    if (hops.length) {
      hops.forEach((i) => { F.hop(i, from[i], e.mid[i]); put(i, e.mid[i]); });
      Sfx.play('hop'); F.cam('close');
      await wait(Math.max(...hops.map(F.hopMs)));
      hops.forEach((i) => $('spF' + i).style.removeProperty('--lag')); if (t !== token) return;
    }
    if (acts.length) {
      clearActs();
      acts.forEach((i) => F.windup(i, e.m[i], grand(i)));
      if (acts.some((i) => e.m[i] === 'water')) Sfx.play('shield');
      // each move has its own sound; flame and wind swell, so they start a little early and peak on the hit
      const LEAD = 200, swell = ['fire', 'wind'].find((m) => acts.some((i) => e.m[i] === m && !e.stopped[i]));
      await wait((acts.some(grand) ? T.windupBig : T.windup) - LEAD); if (t !== token) return;
      if (swell) Sfx.play(swell);
      await wait(LEAD); if (t !== token) return;
    }
    /** One wave of attacks: strike together, then for each that connects a held moment and the consequences. */
    const wave = async (who, travel) => {
      if (!travel && who.some((i) => e.m[i] === 'earth')) Sfx.play('earth');
      if (travel && acts.some((i) => e.m[i] === 'fire' && !e.stopped[i])) Sfx.play('wind'); // the flame had the wind-up sound
      who.forEach((i) => F.strike(i, e.m[i], travel ? e.end[i] : e.mid[1 - i], travel || e.landed[i] || e.turned[i], grand(i)));
      if (travel) who.forEach((i) => { $('spF' + i).classList.add('dash'); put(i, e.end[i]); });
      await wait(travel ? T.dash : T.strike); if (t !== token) return;
      const hits = who.filter((i) => e.landed[i] || e.turned[i]);
      if (!hits.length) {
        if (who.length === 2 && who.every((i) => e.m[i] === 'earth') && e.mid[1] - e.mid[0] === 1) { F.clash(); Sfx.play('thunk'); } else who.forEach((i) => { F.whiff(i, e.m[i]); if (e.m[1 - i] === 'back' && from[1] - from[0] <= (e.m[i] === 'wind' ? 2 : 1)) SpiritFace.set(1 - i, 'happy', 1100); }); // hopped clear of it
        return;
      }
      const big = hits.some((i) => e.dmg[e.turned[i] ? i : 1 - i] > 1);
      hits.forEach((i) => { if (e.turned[i]) F.turned(i, e.m[i]); F.impact(e.turned[i] ? i : 1 - i, e.m[i], big); });
      Sfx.play(hits.some((i) => e.turned[i]) ? 'splash' : hits.some((i) => e.m[i] === 'earth') ? 'thunk' : 'hit');
      result();
      F.slowmo(big ? T.slowBig : T.slow);
      await wait(big ? T.slowBig : T.slow); if (t !== token) return;
      [0, 1].forEach((i) => { if (e.push[i]) { put(i, e.end[i]); if (e.fell[i]) { F.plunge(i); Sfx.play('wind'); } } });
      await wait(e.fell[0] || e.fell[1] ? T.plunge : T.knock);
    };
    const quick = acts.filter((i) => (e.m[i] === 'fire' || e.m[i] === 'earth') && !e.stopped[i]), dash = acts.filter((i) => e.m[i] === 'wind' && !e.stopped[i]);
    if (quick.length) { await wave(quick, false); if (t !== token) return; }
    if (dash.length) { await wave(dash, true); if (t !== token) return; }
    result();
    [0, 1].forEach((i) => { $('spF' + i).classList.remove('dash'); if (!e.fell[i]) put(i, e.end[i]); });
    const out = [0, 1].filter((i) => e.hp[i] <= 0 && !e.fell[i]);
    out.forEach(F.topple);
    await linger(Math.max(700, readMs() - (Date.now() - shown))); if (t !== token) return;
    F.rest();
    clearActs();
  }

  /** The three (or two) beats of an exchange, then the cracking edge. Resolves to { over }. R has already seen none of the beats. */
  async function playPlans(R, plans, names) {
    revealPanel(plans[0].length, names); hideActs(plans[0].length);
    const t = token; // after the panel: drawing a panel starts a new screen
    for (let k = 0; k < plans[0].length; k++) {
      const from = R.pos.slice(), e = R.beat([plans[0][k], plans[1][k]]);
      await playBeat(from, e, names, k, plans[0].length);
      if (t !== token) return { gone: true };
      if (R.over) return ending(R, t);
      SpiritFx.cam(null);
    }
    const f = R.finish();
    if (f.drop) {
      say(f.fell[0] || f.fell[1] ? 'The edge crumbles into the clouds!' : 'The ends of the stones crumble away.');
      Sfx.play('pop');
      drawArena(R, false); SpiritFx.crumble(f.drop[0], f.drop[1]);
      const fell = [0, 1].filter((i) => f.fell[i]);
      fell.forEach(SpiritFx.plunge);
      const at = Date.now();
      await wait(fell.length ? SpiritFx.T.plunge : 700); if (t !== token) return { gone: true };
      await linger(readMs() - (Date.now() - at)); if (t !== token) return { gone: true };
    }
    return R.over ? ending(R, t) : { over: false };
  }

  /** The winner jumps for joy before the result panel. A tie has nobody to cheer. */
  async function ending(R, t) {
    if (R.winner >= 0) { SpiritFx.cheer(R.winner); await wait(SpiritFx.T.cheer); }
    return t === token ? { over: true } : { gone: true };
  }

  /* ---------- the planner: pick moves into slots ---------- */
  /** opts: { L, side, enabled(m), note (html), lockText, onLock(plan), head (html), reasons(m) } */
  function planner(o) {
    const pick = (o.initial || []).slice();
    const side = o.side == null ? 0 : o.side;
    const draw = () => {
      const full = pick.length === o.L;
      panel(`${o.head || ''}<div class="sp-slots">${Array.from({ length: o.L }, (_, k) => `<button type="button" data-k="${k}" class="${pick[k] ? 'b' + side : ''}" ${pick[k] ? '' : 'disabled'} aria-label="Beat ${k + 1}${pick[k] ? ': ' + mvName(pick[k]) + ', tap to remove' : ' (empty)'}">${pick[k] ? ico(pick[k], side) + '<span>' + mvName(pick[k]) + '</span>' : k + 1}</button>`).join('')}</div>
        ${o.note ? `<p class="sp-note">${o.note}</p>` : ''}
        <div class="sp-moves">${SPL.IDS.map((m, n) => { const ok = !o.enabled || o.enabled(m); return `<button type="button" data-m="${m}" ${!ok || pick.includes(m) || full ? 'disabled' : ''} class="mv ${m}${ok ? '' : ' off'}"><span>${ico(m, side)}<b>${mvName(m)}</b>${SPL.MOVES[m].tag ? `<em>${SPL.MOVES[m].tag}</em>` : ''}</span><small>${ok ? SPL.MOVES[m].text : 'Not in your hand'}</small></button>`; }).join('')}</div>
        <button type="button" class="btn big go b${side}" id="spLock" ${full ? '' : 'disabled'}>${full ? esc(o.lockText || 'Lock it in') : `Pick ${o.L - pick.length} more`}</button>`, 'plan');
      tapAll('#spPanel [data-m]', (b) => { Sfx.play('click'); add(b.dataset.m); });
      tapAll('#spPanel [data-k]', (b) => { Sfx.play('click'); pick.splice(+b.dataset.k, 1); draw(); });
      tap('#spLock', lock);
      PL = { add, back: () => { if (pick.length) { pick.pop(); draw(); } }, lock, ok: (m) => !o.enabled || o.enabled(m), pick };
    };
    const add = (m) => { if (pick.length < o.L && !pick.includes(m) && (!o.enabled || o.enabled(m))) { pick.push(m); draw(); } };
    const lock = () => { if (pick.length === o.L) { const p = pick.slice(); o.onLock(p); } };
    draw();
  }

  /* ---------- keyboard ---------- */
  function onKey(e) {
    if (!S) return false;
    const k = e.key, d = Keys.digit(e);
    if (PL) {
      if (d !== null && d >= 1 && d <= SPL.IDS.length) { PL.add(SPL.IDS[d - 1]); return true; }
      if (k === 'Backspace') { PL.back(); return true; }
      if (k === 'Enter' || k === ' ') { PL.lock(); return true; }
      return false;
    }
    if ((k === 'Enter' || k === ' ') && $('spNext')) { skip(); return true; }
    const btns = [...document.querySelectorAll('#spPanel [data-num]')].filter((b) => !b.disabled);
    if (d !== null && d >= 1 && btns.length) { const b = btns.find((x) => +x.dataset.num === d); if (b) { b.click(); return true; } }
    if (k === 'Enter') { const go = document.querySelector('#spPanel .go:not([disabled])'); if (go) { go.click(); return true; } }
    return false;
  }

  /* ---------- the menu and starting a mode ---------- */
  const bandNow = () => Store.cell(ctx.profile, 'spirit', { first: true, stretchShare: 0 }).band;
  const MODES = [
    { id: 'classic', ico: '🔥', name: 'Classic Duel', text: 'Secret plans, three moves each, played at the same time. Best of three rounds.' },
    { id: 'clues', ico: '🔍', name: 'Clue Duel', text: 'The same duel, but you hold only 4 moves and get a clue about theirs.' },
    { id: 'puzzle', ico: '🧩', name: 'Duel Puzzles', text: 'Use the clues to work out their plan. Then beat it.' },
    { id: 'boss', ico: '🐮', name: 'Boss Detective', text: 'The boss has a secret rule. Watch, test, and name it. Great for two to play together.' },
  ];
  function menu() {
    S = { profile: ctx.profile, band: bandNow(), mode: null, names: null, wins: null };
    S.L = SPL.beatsFor(S.band);
    pills('', ''); say(''); $('spModes').hidden = true;
    buildArena();
    const R = new SPL.Round();
    setFighter(0, 'rabbit', 'Rabbit'); setFighter(1, 'penguin', 'Penguin');
    drawArena(R); drawHud(null); clearActs();
    panel(`<h2>Spirit Duel</h2><p class="lead">Plan your moves in secret. Think about what the other side will do.</p>
      <div class="sp-modes">${MODES.map((m, n) => `<button type="button" class="sp-mode" data-mode="${m.id}" data-num="${n + 1}"><span class="ico">${m.ico}</span><b>${m.name}</b><small>${m.text}</small></button>`).join('')}</div>
      <details class="grownups"><summary>How the moves work</summary><ul class="sp-how">${SPL.IDS.map((m) => `<li>${ico(m)}<span><b>${mvName(m)}</b> ${SPL.MOVES[m].text}</span></li>`).join('')}<li><span>You have 5 sparks. Get bumped off the stones and you float down to a cloud. From the third exchange the end stones crumble away.</span></li></ul></details>`, 'menu');
    tapAll('.sp-mode', (b) => startMode(b.dataset.mode));
  }
  function startMode(mode) {
    S.mode = mode; $('spModes').hidden = false;
    if (mode === 'classic' || mode === 'clues') return chooseOpponent();
    if (mode === 'puzzle') return startPuzzles();
    return startBoss();
  }
  /** The crumb with the game's name leaves the game (the portal also opens the setup screen). */
  function exit() {
    token++;
    UI.hide();
    ctx.onSave();
    ctx.onExit();
  }
  /** "← Modes": back to the four choices from inside a mode. */
  function toModes() { token++; UI.hide(); ctx.onSave(); menu(); }

  /* ---------- duels (classic and clue duel) ---------- */
  function chooseOpponent() {
    const who = SPL.OPPONENTS[S.band] || SPL.OPPONENTS['2-3'];
    pills(S.mode === 'clues' ? 'Clue Duel' : 'Classic Duel', '');
    panel(`<h2>Who do you play?</h2><div class="sp-opps">${who.map((id, n) => { const P = SPL.PERSONAS[id]; return `<button type="button" class="sp-opp" data-opp="${id}" data-num="${n + 1}"><img src="${art(P.art)}" alt=""><b>${esc(P.name)}</b><small>${esc(P.blurb)}</small></button>`; }).join('')}
      <button type="button" class="sp-opp friend" data-opp="friend" data-num="${who.length + 1}"><span class="ico">👫</span><b>A friend</b><small>Two players, one phone. Pass it back and forth.</small></button></div>`, 'opps');
    tapAll('.sp-opp', (b) => {
      if (b.dataset.opp === 'friend') return friendName();
      S.vs = 'ai'; S.persona = b.dataset.opp; const P = SPL.PERSONAS[S.persona];
      S.names = [ctx.profile.name || 'You', P.name]; S.arts = ['rabbit', P.art === 'rabbit' ? 'pig' : P.art];
      beginMatch();
    });
  }
  function friendName() {
    panel(`<h2>Two players</h2><p>Pass the phone for the secret planning. Hold it where you can both see for the fight.</p>
      <form id="spNf"><div class="names"><label class="s0">Left<input id="spN0" maxlength="12" autocomplete="off" value="${esc(ctx.profile.name || '')}" placeholder="Player 1"></label><label class="s1">Right<input id="spN1" maxlength="12" autocomplete="off" placeholder="Player 2"></label></div><button class="btn big go">Start</button></form>`, 'names');
    $('spNf').onsubmit = (ev) => {
      ev.preventDefault(); document.activeElement && document.activeElement.blur();
      const a = $('spN0').value.trim() || 'Player 1'; let b = $('spN1').value.trim() || 'Player 2'; if (a === b) b += ' 2';
      S.vs = 'human'; S.names = [a, b]; S.arts = ['rabbit', 'penguin']; beginMatch();
    };
  }
  function beginMatch() {
    S.wins = [0, 0]; S.bout = 1; S.first = 0;
    setFighter(0, S.arts[0], S.names[0]); setFighter(1, S.arts[1], S.names[1]);
    newRound();
  }
  function newRound() {
    S.R = new SPL.Round(); S.first = (S.bout + 1) % 2;
    exchange();
  }
  function exchange() {
    const R = S.R, L = S.L;
    S.plans = [null, null];
    if (S.mode === 'clues') { S.hands = [SPL.dealHand(), SPL.dealHand()]; S.clue = [SPL.handClue(S.hands[1]), SPL.handClue(S.hands[0])]; } else { S.hands = null; S.clue = null; }
    drawArena(R); drawHud(R); clearActs(); hideActs(L); say('');
    pills((S.mode === 'clues' ? 'Clue Duel' : 'Classic Duel') + ' · round ' + (S.wins[0] + S.wins[1] + 1), 'Exchange ' + R.ex);
    if (S.vs === 'ai') return plan(0);
    cover(S.first);
  }
  function cover(i) {
    panel(`<h2>Pass the phone to ${esc(S.names[i])}</h2><p>${esc(S.names[1 - i])}, look away.</p><button type="button" class="btn big go b${i}" id="spOk">I'm ${esc(S.names[i])}</button>`);
    tap('#spOk', () => plan(i));
  }
  function plan(i) {
    const R = S.R, edge = i ? R.hi - R.pos[1] : R.pos[0] - R.lo, g = R.gap;
    const far = g === 1 ? 'You are right next to each other' : `You are ${g} tiles apart`, behind = edge === 0 ? 'no stone behind you' : `${edge} stone${edge > 1 ? 's' : ''} behind you`;
    const onEdge = R.cracked && edge === 0;
    const warn = R.cracked ? `<p class="sp-warn">${onEdge ? 'You are standing on a cracked stone! Move, or float down after this exchange.' : 'The cracked stones crumble after this exchange.'}</p>` : '';
    const hand = S.hands ? S.hands[i] : null;
    const clue = S.clue ? `🔍 ${esc(SPL.handText(S.clue[i], S.names[1 - i] + "'s"))}` : '';
    planner({
      L: S.L, side: i, enabled: hand ? (m) => hand.includes(m) : null,
      head: `<p class="sp-st"><b class="t${i}">${esc(S.names[i])}, on the ${i ? 'right' : 'left'}.</b> ${far}, ${behind}.</p>${warn}`,
      note: clue, lockText: 'Lock it in',
      onLock: (p) => { S.plans[i] = p; Sfx.play('place'); if (S.vs === 'ai') return aiThenFight(); if (i === S.first) cover(1 - i); else ready(); },
    });
  }
  function aiThenFight() {
    const R = S.R, pool = S.clue ? SPL.IDS.filter((m) => m !== S.clue[1]) : null;
    S.plans[1] = SPL.aiPlan(S.persona, R, 1, S.L, S.hands ? S.hands[1] : null, pool);
    fight();
  }
  function ready() {
    panel(`<h2>Both plans are in</h2><p>Hold the phone where you can both see it.</p><button type="button" class="btn big go" id="spOk">Fight!</button>`);
    tap('#spOk', fight);
  }
  async function fight() {
    const R = S.R;
    S.first = 1 - S.first; // the other player plans first next time
    const r = await playPlans(R, S.plans, S.names);
    if (r.gone) return;
    if (r.over || R.over) return endRound();
    exchange();
  }
  async function endRound() {
    const R = S.R, w = R.winner;
    if (w >= 0) S.wins[w]++;
    drawHud(R);
    await wait(600);
    const done = w >= 0 && S.wins[w] >= SPL.WINS;
    const how = w < 0 ? 'Nobody gets the point. Go again!' : R.fell[w] ? `You both floated down, but ${S.names[w]} had more sparks.` : R.fell[1 - w] ? `${S.names[1 - w]} floated down to a cloud.` : R.hp[w] === SPL.SPARKS ? `${S.names[w]} did not lose a single spark!` : `${S.names[1 - w]} ran out of sparks.`;
    if (done) { Store.bump(Store.game(ctx.profile, 'spirit'), 'duels'); ctx.onSave(); Sfx.play(S.vs === 'ai' && w === 1 ? 'lose' : 'win'); }
    else Sfx.play(w < 0 ? 'wrong' : 'correct');
    panel(`<h2>${w < 0 ? 'A tie' : done ? esc(S.names[w]) + ' wins the duel!' : esc(S.names[w]) + ' takes round ' + (S.wins[0] + S.wins[1])}</h2><p>${esc(how)}${done ? ` Final score ${S.wins[w]} to ${S.wins[1 - w]}.` : ''}</p>
      <button type="button" class="btn big go ${w < 0 ? '' : 'b' + w}" id="spOk">${done ? 'Rematch' : 'Next round'}</button>${done ? '<button type="button" class="btn ghost" id="spMenu">Back to the games</button>' : ''}`);
    tap('#spOk', () => { if (done) { S.wins = [0, 0]; S.bout = 1; } else S.bout++; newRound(); });
    if (done) tap('#spMenu', () => { S.mode = null; menu(); });
  }

  /* ---------- duel puzzles ---------- */
  function startPuzzles() {
    S.names = null; S.wins = null; S.no = 0; S.stars = 0;
    nextPuzzle();
  }
  function nextPuzzle() {
    const st = Store.cell(ctx.profile, 'spirit', { first: S.no === 0 });
    S.no++; S.bonus = st.stretch; S.band = st.band; S.L = SPL.beatsFor(st.band);
    S.p = SPL.makePuzzle(st.band, st.stars); S.misses = 0; S.lastRead = null; S.lastBeat = null;
    S.names = ['You', 'Them']; S.wins = null;
    S.R = new SPL.Round({ pos: S.p.pos });
    setFighter(0, 'rabbit', 'You'); setFighter(1, 'owl', 'Them');
    drawArena(S.R); drawHud(S.R); clearActs(); hideActs(S.p.L); say('');
    pills('Puzzle ' + S.no + ' of ' + PUZZLES + (S.bonus ? ' · Bonus challenge' : ''), SPL.MAX_TRIES - S.misses + ' tries left');
    puzzleRead();
  }
  const clueList = (p) => `<ol class="sp-clues">${p.clueTexts.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>`;
  function puzzleRead() {
    const p = S.p;
    planner({
      L: p.L, side: 1, initial: S.lastRead,
      head: `<h2>Who is their plan?</h2><p class="sp-note">These clues are all true. Only one plan fits every clue. Build it.</p>${clueList(p)}`,
      lockText: 'That is their plan', onLock: (guess) => {
        const r = SPL.checkRead(p, guess);
        S.lastRead = guess;
        if (r.ok) { Sfx.play('correct'); Store.record(ctx.profile, 'spirit-clue', true); ctx.onSave(); return UI.panel({ icon: 'ui/emote_faceHappy', title: 'You read them!', text: r.msg + ' Now pick the moves that beat that plan.', btn: 'Beat it', onBtn: puzzleBeat }); }
        miss(r.msg, 'spirit-clue');
      },
    });
  }
  function puzzleBeat() {
    const p = S.p;
    document.querySelectorAll('.sp-acts')[1].innerHTML = `<span class="sp-act q">${p.truth.map((m) => ico(m, 1)).join('')}</span>`;
    planner({
      L: p.L, side: 0, initial: S.lastBeat,
      head: `<h2>Now beat it</h2><p class="sp-note">Their plan: <b>${esc(SPL.planText(p.truth))}</b>. Win the exchange: leave them with fewer sparks than you, or bump them off.</p>`,
      lockText: 'Fight!', onLock: async (you) => {
        const r = SPL.checkBeat(p, you);
        S.lastBeat = you;
        clearActs();
        S.R = new SPL.Round({ pos: p.pos }); drawArena(S.R); drawHud(S.R);
        const fr = await playPlans(S.R, [you, p.truth], ['You', 'They']);
        if (fr.gone) return;
        if (r.ok) return puzzleWin();
        miss(r.msg, 'spirit-clue', 'beat');
      },
    });
  }
  function miss(msg, skill, again) {
    S.misses++; Store.record(ctx.profile, skill, false); ctx.onSave();
    pills(document.getElementById('spPill').textContent, Math.max(0, SPL.MAX_TRIES - S.misses) + ' tries left');
    const last = S.no >= PUZZLES;
    const retry = () => { S.R = new SPL.Round({ pos: S.p.pos }); drawArena(S.R); drawHud(S.R); clearActs(); say(''); if (again === 'beat') puzzleBeat(); else { hideActs(S.p.L); puzzleRead(); } };
    if (S.misses >= SPL.MAX_TRIES) {
      Sfx.play('lose');
      const win = SPL.solvePuzzle(S.p);
      return UI.panel({ icon: 'ui/emote_faceSad', title: 'Out of tries', text: `Their plan was ${SPL.planText(S.p.truth)}. A plan that beats it: ${SPL.planText(win)}.`, btn: last ? 'Play another round' : 'Next puzzle', onBtn: last ? () => { S.no = 0; S.stars = 0; nextPuzzle(); } : nextPuzzle, btn2: last ? 'Back to the games' : null, onBtn2: () => { S.mode = null; menu(); }, bad: true });
    }
    Sfx.play('wrong');
    UI.panel({ icon: 'ui/emote_question', title: 'Not quite yet', text: msg, btn: 'Try again', onBtn: retry, bad: true });
  }
  function puzzleWin() {
    const raw = Math.max(1, 3 - S.misses), stars = S.bonus ? Math.max(2, raw) : raw, last = S.no >= PUZZLES;
    S.stars += stars; Store.record(ctx.profile, 'spirit-clue', true); Store.bump(Store.game(ctx.profile, 'spirit'), 'puzzles'); ctx.onSave();
    Sfx.play(stars === 3 ? 'solved' : 'win');
    UI.panel({
      icon: 'medals/m' + stars, title: 'You beat them! ' + '⭐'.repeat(stars),
      text: `You read the clues and found a plan that wins.${stars < 3 ? (S.bonus && raw < 2 ? ' Bonus challenges always earn at least two stars.' : ` A star was lost for ${S.misses} wrong ${S.misses === 1 ? 'try' : 'tries'}.`) : ''}${last ? ' Round done: ' + S.stars + ' of ' + PUZZLES * 3 + ' stars.' : ''}`,
      btn: last ? 'Play another round' : 'Next puzzle', onBtn: last ? () => { S.no = 0; S.stars = 0; nextPuzzle(); } : nextPuzzle,
      btn2: last ? 'Back to the games' : null, onBtn2: () => { S.mode = null; menu(); },
    });
  }

  /* ---------- boss detective ---------- */
  function startBoss() {
    S.names = [ctx.profile.name ? ctx.profile.name + "'s team" : 'Your team', 'Old Boulder'];
    S.wins = null; S.boss = SPL.makeBoss(S.band); S.L = S.boss.L; S.hist = []; S.misses = 0; S.guesses = 0;
    setFighter(0, 'rabbit', 'Your team'); setFighter(1, 'cow', 'Old Boulder');
    S.R = new SPL.Round(); bossIntro();
  }
  function bossIntro() {
    pills('Boss Detective', '');
    drawArena(S.R); drawHud(S.R); clearActs(); hideActs(S.L); say('');
    panel(`<h2>Old Boulder</h2><p>This boss has a secret rule for the move it starts with each exchange. Play a few exchanges and watch what it does. When you think you know the rule, name it!</p><p class="sp-note">Playing with a friend? Plan together and talk it over.</p><button type="button" class="btn big go" id="spOk">Start</button>`);
    tap('#spOk', bossPlanTurn);
  }
  function bossPlanTurn() {
    const R = S.R;
    pills('Boss Detective', 'Exchange ' + (S.hist.length + 1));
    drawArena(R); drawHud(R); clearActs(); hideActs(S.L);
    planner({
      L: S.L, side: 0,
      head: `<p class="sp-st"><b class="t0">${esc(S.names[0])}</b>. ${R.gap === 1 ? 'You are right next to the boss' : `The boss is ${R.gap} tiles away`}.</p>${bossHistory()}`,
      lockText: 'Lock it in',
      onLock: async (you) => {
        const ctxB = { hist: S.hist, n: S.hist.length, gap: R.gap }, boss = SPL.bossPlan(S.boss.rule, S.boss.habit, ctxB, S.L), gap = R.gap;
        clearActs();
        const r = await playPlans(R, [you, boss], ['Your team', 'The boss']);
        if (r.gone) return;
        S.hist.push({ you, boss, gap });
        if (R.over) return bossFightOver();
        bossAfter();
      },
    });
  }
  const bossHistory = () => (S.hist.length ? `<div class="sp-hist"><b>What the boss did</b>${S.hist.map((h, i) => `<div><span>${i + 1}.</span> You started ${ico(h.you[0])} and finished ${ico(h.you[h.you.length - 1])} · boss started ${ico(h.boss[0], 1)} <small>(${h.gap === 1 ? 'next to you' : h.gap + ' apart'})</small></div>`).join('')}</div>` : '');
  function bossAfter() {
    drawArena(S.R); drawHud(S.R);
    const can = S.hist.length >= 2;
    panel(`<h2>Exchange ${S.hist.length} done</h2>${bossHistory()}<p class="sp-note">${can ? 'Do you know the boss\'s rule?' : 'Play one more exchange to look for a pattern.'}</p>
      <button type="button" class="btn big go" id="spOk">Next exchange</button>${can ? '<button type="button" class="btn big" id="spGuess">I know the rule!</button>' : ''}`);
    tap('#spOk', bossPlanTurn); tap('#spGuess', bossGuess);
  }
  function bossGuess() {
    panel(`<h2>What is the boss's rule?</h2><div class="sp-rules">${S.boss.choices.map((c, n) => `<button type="button" class="sp-rule" data-id="${c.id}" data-num="${n + 1}">${esc(c.text)}</button>`).join('')}</div><button type="button" class="btn ghost" id="spBack2">Not yet</button>`);
    tap('#spBack2', bossAfter);
    tapAll('.sp-rule', (b) => {
      const guess = S.boss.choices.find((c) => c.id === b.dataset.id), r = SPL.checkRule(S.boss, guess, S.hist);
      S.guesses++;
      if (r.ok) {
        const stars = SPL.bossStars(S.hist.length, S.misses);
        Store.record(ctx.profile, 'spirit-rule', true); Store.bump(Store.game(ctx.profile, 'spirit'), 'bosses'); ctx.onSave(); Sfx.play(stars === 3 ? 'solved' : 'win');
        return UI.panel({ icon: 'medals/m' + stars, title: 'You found it! ' + '⭐'.repeat(stars), text: `${r.msg} Old Boulder calms down and shares a snack. You needed ${S.hist.length} exchanges${S.misses ? ' and ' + S.misses + ' wrong ' + (S.misses === 1 ? 'guess' : 'guesses') : ''}.`, btn: 'Meet another boss', onBtn: startBoss, btn2: 'Back to the games', onBtn2: () => { S.mode = null; menu(); } });
      }
      S.misses++; Store.record(ctx.profile, 'spirit-rule', false); ctx.onSave(); Sfx.play('wrong');
      UI.panel({ icon: 'ui/emote_question', title: 'Not that rule', text: r.msg, btn: 'Keep watching', onBtn: bossAfter, bad: true });
    });
  }
  function bossFightOver() {
    const R = S.R, w = R.winner;
    drawHud(R);
    const beaten = w === 0;
    Sfx.play(beaten ? 'win' : 'lose');
    if (beaten) {
      Store.bump(Store.game(ctx.profile, 'spirit'), 'bosses'); ctx.onSave();
      return UI.panel({ icon: 'medals/m1', title: 'You won the fight! ⭐', text: 'Old Boulder is out of sparks. You never named the rule, though. Next time, watch what it does first and try to name it for more stars.', btn: 'Meet another boss', onBtn: startBoss, btn2: 'Back to the games', onBtn2: () => { S.mode = null; menu(); } });
    }
    UI.panel({ icon: 'ui/emote_faceSad', title: w < 0 ? 'A tie' : 'You floated down to a cloud', text: 'Nobody is hurt. Everything you saw the boss do is still in your notes, so try again.', btn: 'Try again', onBtn: () => { S.R = new SPL.Round(); bossPlanTurn(); }, bad: true });
  }

  /* ---------- entry ---------- */
  function init() {
    if (bound) return;
    bound = true;
    $('spBack').addEventListener('click', exit);
    $('spModes').addEventListener('click', toModes);
    $('spArena').addEventListener('click', skip);
    // The scene is drawn for a phone (about 380 px wide) and scaled up as one piece on bigger screens: --k is how much. Capped so a short laptop window still shows all of it.
    const fit = () => { const w = $('spArena').clientWidth; if (w) $('spArena').style.setProperty('--k', Math.max(1, Math.min(w / 380, (window.innerHeight - 120) / 240)).toFixed(3)); };
    if (root.ResizeObserver) new ResizeObserver(fit).observe($('spArena'));
    window.addEventListener('resize', fit); fit();
    SpiritFace.blinking();
    Keys.on('spirit', onKey);
    Keys.hint($('spPanel').parentElement, 'Keyboard: 1 to 6 pick a move, Backspace takes one back, Enter locks it in. On the menus, a number picks a choice and Enter goes on.');
  }
  function start(profile, hooks) {
    init();
    ctx = { profile, onSave: hooks.onSave, onExit: hooks.onExit };
    menu();
  }

  root.Spirit = { start };
})(window);
