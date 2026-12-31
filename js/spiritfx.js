/* Spirit Duel: how a beat LOOKS. js/spirit.js decides what happens and when; this file only draws it (rules: docs/animation-guide.md).
 * A beat is choreographed like a small cartoon: hop with a stretch and a squash, wind up, strike with the element, slow motion when it lands,
 * then knockback, sparks and a light shake, while a "camera" leans in on the two spirits. Everything is 2D: transforms and opacity only.
 *   - Final positions and states are always set with plain styles and classes, so with motion off (or a very old browser) the scene is still correct.
 *   - Nothing here is waited on through animation events. Times that spirit.js waits for are in T.
 *   - Particles remove themselves; at most 12 per burst. */
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const T = { hop: 420, windup: 480, windupBig: 660, strike: 170, slow: 520, slowBig: 680, dash: 190, knock: 520, plunge: 1500, topple: 600, cheer: 1300 };
  const OUT = 'cubic-bezier(.2,.8,.2,1)', IN = 'cubic-bezier(.4,0,1,1)', POP = 'cubic-bezier(.3,1.4,.5,1)';
  const COLORS = {
    fire: ['#ffd54f', '#ff9800', '#f4511e'], earth: ['#bcaaa4', '#8d6e63', '#6d4c41'], water: ['#e1f5fe', '#4fc3f7', '#1e88e5'],
    wind: ['#ffffff', '#b2dfdb', '#26a69a'], spark: ['#fff59d', '#ffca28', '#ffb300'], dust: ['#ffffff', '#efe6d5', '#d7ccc8'],
  };
  const off = () => root.__spiritFast || UI.reduced() || !Element.prototype.animate;
  const bod = (i) => $('spF' + i).querySelector('.sp-bod');
  const facing = (i) => (i ? -1 : 1);
  const tile = () => $('spCam').clientWidth / SPL.TILES; // px per stone, before the camera zoom
  const xOf = (i) => parseFloat($('spF' + i).style.getPropertyValue('--x')) || 0;

  /** Animate, then fall back to the element's own style. The newest animation on an element wins. */
  function anim(el, frames, ms, easing, more) { if (el && !off()) return el.animate(frames, Object.assign({ duration: ms, easing: easing || OUT }, more)); }
  /** Pose a spirit's body: drop what it was doing first. */
  function pose(i, frames, ms, easing, more) { const b = bod(i); if (b && b.getAnimations) b.getAnimations().forEach((a) => a.cancel()); return anim(b, frames.map(soften), ms, easing, more); }
  /** The joints (js/spiritbody.js) do most of the acting, so squash and tilt of the whole body are kept at about half of what is written here. */
  const soften = (f) => (f.transform ? Object.assign({}, f, { transform: f.transform.replace(/scale\(([^,()]+),([^()]+)\)/g, (m, a, b) => `scale(${1 + (a - 1) * 0.5},${1 + (b - 1) * 0.5})`).replace(/rotate\((-?[\d.]+)deg\)/g, (m, a) => `rotate(${Math.abs(a) > 100 ? a : a * 0.5}deg)`) }) : f);
  /** Limbs: take a pose now; go back to standing (or on to another pose) after a while, unless something else has moved this spirit since. */
  const act = (i, name, ms, easing) => SpiritBody.pose(i, name, ms, easing);
  const next = (i, delay, name, ms, easing) => { if (!off()) SpiritBody.then(i, delay, name, ms, easing); };
  /** The beat is over: whoever is still in a fight pose stands easy. */
  function rest() { [0, 1].forEach((i) => { if (!$('spF' + i).classList.contains('fall') && !$('spF' + i).classList.contains('dizzy')) act(i, 'idle', 260); }); }

  /* ---------- the camera ---------- */
  /** Lean in on both spirits (close), on one of them (0 or 1), or back out to the whole arena (null). */
  function cam(mode) {
    const c = $('spCam'); if (!c) return;
    if (mode == null || off()) { c.style.transform = ''; return; }
    const a = xOf(0), b = xOf(1), mid = typeof mode === 'number' ? xOf(mode) : (a + b) / 2;
    const cap = document.querySelector('#spArena .sp-fighter.big') ? 1.14 : 1.36; // the boss is tall: do not push it into the names
    const z = mode === 'out' ? 0.78 : Math.max(1, Math.min(cap, mode === 'close' ? SPL.TILES / (Math.abs(b - a) + 3.4) : cap));
    const shift = mode === 'out' ? 0 : Math.max(-1, Math.min(1, (0.5 - (mid + 0.5) / SPL.TILES) * z / ((z - 1) / 2 + 0.06))) * ((z - 1) / 2 + 0.06);
    c.style.transform = `translateX(${(shift * 100).toFixed(2)}%) scale(${z.toFixed(3)})`;
  }
  function shake(big) {
    const n = big ? 5 : 3;
    anim($('spShake'), [{ transform: 'none' }, { transform: `translate(${-n}px,${n / 2}px)` }, { transform: `translate(${n}px,${-n / 2}px)` }, { transform: `translate(${-n / 2}px,1px)` }, { transform: 'none' }], big ? 320 : 220, 'linear');
  }

  /* ---------- small pieces that fly ---------- */
  /** An effect element centred on stone x, y px above the ground. It is removed after ms. */
  function piece(cls, x, y, ms) {
    const el = document.createElement('i');
    el.className = cls; el.style.left = ((x + 0.5) / SPL.TILES) * 100 + '%'; el.style.bottom = 46 + y + 'px';
    $('spFx').appendChild(el); setTimeout(() => el.remove(), ms + 700); // the extra time covers slow motion; every effect ends invisible
    return el;
  }
  /** n bits burst from a point. dir pushes them one way (-1, 0, 1); power is roughly how many px they travel. */
  function burst(kind, x, y, n, dir, power) {
    if (off()) return;
    const c = COLORS[kind];
    for (let k = 0; k < Math.min(12, n); k++) {
      const ms = 420 + Math.random() * 320, s = 4 + Math.random() * 6, p = power || 34;
      const el = piece('sp-bit ' + kind, x, y, ms), dx = ((Math.random() - 0.5) * 1.6 + (dir || 0) * 0.9) * p, up = (0.25 + Math.random() * 0.75) * p;
      el.style.width = el.style.height = s + 'px'; el.style.background = c[k % c.length];
      anim(el, [{ transform: 'translate(0,0) scale(1)', opacity: 1, easing: OUT }, { transform: `translate(${dx * 0.7}px,${-up}px) rotate(160deg) scale(1)`, opacity: 1, offset: 0.45, easing: IN }, { transform: `translate(${dx}px,${up * 0.5}px) rotate(320deg) scale(.3)`, opacity: 0 }], ms, 'linear', { fill: 'forwards' });
    }
  }
  function ring(kind, x, y) { if (!off()) anim(piece('sp-ring ' + kind, x, y, 420), [{ transform: 'translate(-50%,50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,50%) scale(1.5)', opacity: 0 }], 400, OUT, { fill: 'forwards' }); }
  function star(x, y, big) { if (!off()) anim(piece('sp-star' + (big ? ' big' : ''), x, y, 300), [{ transform: 'translate(-50%,50%) scale(.3) rotate(0)', opacity: 1 }, { transform: 'translate(-50%,50%) scale(1.15) rotate(20deg)', opacity: 1, offset: 0.35 }, { transform: 'translate(-50%,50%) scale(.9) rotate(35deg)', opacity: 0 }], 290, OUT, { fill: 'forwards' }); }

  /* ---------- weight ---------- */
  // How heavy each animal feels (1 = ordinary). Heavy ones gather longer, jump lower and land with a thud; light ones spring up high and bounce.
  // It only changes how a move looks: the rules treat every spirit the same.
  const WEIGHT = { chick: 0.7, rabbit: 0.85, frog: 0.85, owl: 1, penguin: 1.1, pig: 1.2, panda: 1.4, cow: 1.7 };
  function setWeight(i, animal) { const f = $('spF' + i), w = WEIGHT[animal] || 1; f.dataset.w = w; f.style.setProperty('--w', w); }
  const weight = (i) => parseFloat($('spF' + i).dataset.w) || 1;
  const heavy = (i) => weight(i) >= 1.3;
  const hopMs = (i) => Math.round(T.hop * (0.7 + 0.3 * Math.max(1, weight(i)) * (heavy(i) ? 1.25 : 1)));

  /** A stone gives way under a landing and springs back, carrying whoever stands on it. Heavy landings travel to the stones next to it.
   *  Uses the separate `translate` property, so it adds to the transforms that place, tip and wobble things. */
  function dip(x, w, delay) {
    if (off()) return;
    const at = Math.round(x), stones = $('spTiles').children, reach = w >= 1.3 ? 2 : w >= 1 ? 1 : 0;
    for (let k = -reach; k <= reach; k++) {
      const n = at + k, d = 5.5 * w * [1, 0.45, 0.2][Math.abs(k)];
      if (!stones[n] || stones[n].classList.contains('gone')) continue;
      const frames = [{ translate: '0 0' }, { translate: `0 ${d}px`, offset: 0.25 }, { translate: `0 ${-d * 0.3}px`, offset: 0.6 }, { translate: '0 0' }];
      const ride = [stones[n]].concat([0, 1].filter((i) => Math.round(xOf(i)) === n && !$('spF' + i).classList.contains('fall')).map((i) => $('spF' + i)));
      ride.forEach((el) => anim(el, frames, 260 + 90 * w, 'ease-out', { delay: (delay || 0) + Math.abs(k) * 45 }));
    }
  }
  /** Touching down: dust and a dip, and for a heavy spirit a thud that shakes the arena. */
  function land(i, x, w) {
    dip(x, w); burst('dust', x, 2, w >= 1.3 ? 10 : w < 0.8 ? 3 : 5, 0, 12 + 10 * w);
    if (w >= 1.3) { shake(false); Sfx.play('thunk'); }
  }
  /** Do fn after ms, unless the scene was reset in between (the player left, or a new exchange began). */
  let scene = 0;
  function later(ms, fn) { if (off()) return; const s = scene; setTimeout(() => { if (s === scene) fn(); }, ms); }

  /* ---------- hops ---------- */
  function hop(i, from, to) {
    const back = (to - from) * facing(i) < 0, still = to === from, w = weight(i), ms = hopMs(i), d = facing(i);
    if (still) { // no room: teeter
      act(i, 'teeter', 140); next(i, T.hop * 0.75, 'idle', 180);
      pose(i, [{ transform: 'none' }, { transform: `translateX(${-d * 5}px) rotate(${-d * 10}deg)`, offset: 0.35 }, { transform: `translateX(${d * 3}px) rotate(${d * 7}deg)`, offset: 0.7 }, { transform: 'none' }], T.hop);
      return;
    }
    if (off()) act(i, 'idle'); else { act(i, 'crouch', ms * (heavy(i) ? 0.3 : 0.14)); next(i, ms * (heavy(i) ? 0.34 : 0.14), 'air', 120); }
    const up = (back ? 24 : 17) / w, push = heavy(i) ? 0.34 : 0.14, down = heavy(i) ? 0.72 : 0.7, sq = 0.12 + 0.08 * w; // sq: how deep the crouch and the landing squash
    const tilt = d * (back ? -9 : 7) / w;
    const frames = [
      { transform: 'none', offset: 0, easing: OUT },
      { transform: `scale(${1 + sq * 0.8},${1 - sq})`, offset: push, easing: OUT },
      { transform: `translateY(${-up}px) scale(${1 - 0.07 / w},${1 + 0.1 / w}) rotate(${tilt}deg)`, offset: (push + down) / 2, easing: IN },
      { transform: `translateY(0) scale(${1 + sq},${1 - sq * 1.05})`, offset: down, easing: OUT },
    ];
    if (w < 0.9) frames.push({ transform: `translateY(${-5 / w}px) scale(.97,1.04)`, offset: 0.86, easing: IN }); // light: a second little bounce
    frames.push({ transform: 'none', offset: 1 });
    pose(i, frames, ms, 'linear');
    $('spF' + i).style.setProperty('--lag', off() ? '0ms' : Math.round(ms * push * 0.8) + 'ms'); // the slide waits for the push-off
    burst('dust', from, 2, 4, -Math.sign(to - from), 16);
    later(ms * down - 70, () => { act(i, 'crouch', 80); next(i, 70 + 90 * w, 'idle', 220, POP); });
    later(ms * down, () => land(i, to, w));
  }

  /* ---------- wind-up: the spirit gathers its element ---------- */
  /** big: this one is about to land for two sparks, so it gathers deeper and longer. */
  function windup(i, m, big) {
    const d = facing(i), x = xOf(i), ms = big ? T.windupBig : T.windup;
    SpiritFace.set(i, 'focus', ms + 700);
    act(i, m === 'water' ? 'water' : m + '0', big ? 340 : 240);
    const hold = { fire: `translateX(${-d * 6}px) rotate(${-d * 10}deg) scale(1.04,.95)`, earth: 'translateY(-15px) scale(.95,1.1)', water: `translateX(${-d * 3}px) scale(1.06,.93)`, wind: big ? `translateX(${-d * 17}px) scale(1.34,.62) rotate(${-d * 9}deg)` : `translateX(${-d * 9}px) scale(1.18,.78) rotate(${-d * 5}deg)` }[m];
    const all = ms + (m === 'wind' ? 400 : 60); // wind strikes last, so it stays coiled while flame and earth go first (the next pose replaces this one)
    pose(i, [{ transform: 'none' }, { transform: hold, offset: 0.6 * ms / all }, { transform: hold }], all, OUT);
    if (off()) return;
    if (m === 'water') { // the bubble stays up until the beat ends
      const s = piece('sp-bubble', x + d * 0.12, 42, T.windup + 1500); s.dataset.i = i;
      anim(s, [{ transform: 'translate(-50%,50%) scale(.1)', opacity: 0 }, { transform: 'translate(-50%,50%) scale(1.12)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,50%) scale(1)', opacity: 1, offset: 0.26 }, { transform: 'translate(-50%,50%) scale(1.03)', opacity: 1, offset: 0.85 }, { transform: 'translate(-50%,50%) scale(1.25)', opacity: 0 }], T.windup + 1450, 'linear', { fill: 'forwards' });
      return;
    }
    // bits are drawn in toward the spirit
    const c = COLORS[m];
    const n = big ? 12 : 8;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, r = big ? 44 : 30, el = piece('sp-bit ' + m, x, m === 'earth' ? 4 : 38, ms);
      el.style.width = el.style.height = 5 + (k % 3) * 2 + 'px'; el.style.background = c[k % 3];
      anim(el, [{ transform: `translate(${Math.cos(a) * r}px,${m === 'earth' ? 0 : Math.sin(a) * r}px) scale(.4)`, opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 1, offset: 0.9 }, { transform: `translate(${d * 6}px,0) scale(1.2)`, opacity: 0 }], ms - 20 - (k % 4) * 40, IN, { fill: 'both', delay: (k % 4) * 40 });
    }
  }

  /* ---------- strikes ---------- */
  /** The attack itself, toward stone tx. reach = false: it fizzles short of the other spirit. */
  function strike(i, m, tx, reach, big) {
    const d = facing(i), x = xOf(i), u = tile();
    act(i, m, m === 'wind' ? 110 : 80, OUT); next(i, reach ? (big ? T.slowBig : T.slow) + 420 : 430, 'idle', 280);
    if (m === 'fire') {
      pose(i, [{ transform: `translateX(${-d * 6}px) rotate(${-d * 10}deg)` }, { transform: `translateX(${d * u * 0.28}px) rotate(${d * 9}deg) scale(1.12,.92)`, offset: 0.3 }, { transform: `translateX(${d * u * 0.22}px) rotate(${d * 6}deg)`, offset: 0.6 }, { transform: 'none' }], 520);
      if (off()) return;
      const far = (reach ? Math.abs(tx - x) : 1) * u;
      for (let k = 0; k < 9; k++) {
        const el = piece('sp-flame', x + d * 0.5, 34 + (k % 3) * 5, 420), s = 10 + (k % 4) * 5;
        el.style.width = el.style.height = s + 'px';
        anim(el, [{ transform: 'translate(-50%,50%) scale(.4)', opacity: 1 }, { transform: `translate(calc(-50% + ${d * far * 0.6}px),calc(50% + ${(k % 3 - 1) * 7}px)) scale(1.25)`, opacity: 1, offset: 0.6 }, { transform: `translate(calc(-50% + ${d * far * (reach ? 0.85 : 0.75)}px),calc(50% + ${(k % 3 - 1) * 10 - 12}px)) scale(.3)`, opacity: 0 }], 300, OUT, { fill: 'both', delay: k * 13 });
      }
    } else if (m === 'earth') {
      pose(i, [{ transform: 'translateY(-15px) scale(.95,1.1)' }, { transform: 'translateY(0) scale(1.25,.72)', offset: 0.28 }, { transform: 'translateY(0) scale(1.1,.9)', offset: 0.6 }, { transform: 'none' }], 480, OUT);
      if (off()) return;
      later(T.strike * 0.8, () => land(i, x, weight(i) + 0.35)); // the stomp is always a firm one
      burst('earth', x, 2, 5, d, 18);
      const rock = piece('sp-rock', x + d * (reach ? Math.abs(tx - x) * 0.75 : 0.8), -4, 620);
      anim(rock, [{ transform: 'translateX(-50%) scaleY(0)' }, { transform: `translateX(-50%) scaleY(${reach ? 1.1 : 0.55})`, offset: 0.22 }, { transform: `translateX(-50%) scaleY(${reach ? 1 : 0.5})`, offset: 0.65 }, { transform: 'translateX(-50%) scaleY(0)' }], 600, OUT, { fill: 'forwards' });
    } else if (m === 'wind') {
      const lean = `translateX(${d * u * 0.3}px) rotate(${d * 14}deg) scale(1.2,.84)`;
      const from = big ? `translateX(${-d * 17}px) scale(1.34,.62)` : `translateX(${-d * 9}px) scale(1.18,.78)`;
      const smear = big ? `translateX(${d * u * 0.1}px) scale(1.8,.56)` : `translateX(${d * u * 0.1}px) scale(1.35,.76)`; // one long stretched moment in mid-dash
      pose(i, [{ transform: from }, { transform: smear, offset: 0.12 }, { transform: lean, offset: 0.27 }, { transform: lean, offset: 0.5 }, { transform: 'none' }], 640);
      if (off()) return;
      const body = $('spF' + i).querySelector('.sp-pic'), tall = $('spF' + i).classList.contains('big');
      const n = big ? 5 : 3;
      for (let k = 0; k < n; k++) { // after-images along the dash
        const g = piece('sp-ghost f' + i + (tall ? ' big' : ''), x + (tx - x) * k * 0.9 / n, 0, 420), copy = body.cloneNode(true); SpiritBody.apply(copy, 'wind'); g.appendChild(copy);
        anim(g, [{ opacity: 0.55, transform: 'translateX(-50%) scale(1.15,.88)' }, { opacity: 0, transform: `translateX(calc(-50% - ${d * 10}px)) scale(1.3,.8)` }], 260, OUT, { fill: 'both', delay: k * 50 });
        const w = piece('sp-gust', x, 12 + k * (54 / n), 480);
        anim(w, [{ transform: `translateX(-50%) scaleX(${d * 0.2})`, opacity: 0 }, { transform: `translateX(calc(-50% + ${d * u * 0.7}px)) scaleX(${d})`, opacity: 0.95, offset: 0.4 }, { transform: `translateX(calc(-50% + ${d * u * 1.8}px)) scaleX(${d * 0.5})`, opacity: 0 }], 400, OUT, { fill: 'both', delay: k * 35 });
      }
    }
  }
  function whiff(i, m) { burst(m === 'earth' ? 'dust' : m, xOf(i) + facing(i) * 0.9, 24, 4, facing(i), 14); }

  /* ---------- what a strike does to the one it lands on ---------- */
  /** Slow motion: everything moving in the arena runs at a quarter speed for ms, so the contact can be seen. The shake stays quick. */
  function slowmo(ms) {
    if (off() || !Element.prototype.getAnimations) return;
    const all = $('spArena').getAnimations({ subtree: true }).filter((a) => a.effect && a.effect.target !== $('spShake'));
    all.forEach((a) => { a.playbackRate = 0.25; });
    setTimeout(() => all.forEach((a) => { a.playbackRate = 1; }), ms);
  }
  /** The instant of contact. spirit.js then starts slowmo and waits T.slow. */
  function impact(victim, m, big) {
    const x = xOf(victim), d = facing(victim);
    act(victim, 'hit', 60); next(victim, (big ? T.slowBig : T.slow) + 380, 'idle', 260, POP);
    popBubble(victim); SpiritFace.set(victim, 'hit', (big ? T.slowBig : T.slow) + T.knock + 250);
    const w = weight(victim), held = `translateX(${-d * 4}px) rotate(${-d * 8}deg) scale(${big ? '.72,1.2' : '.86,1.1'})`, ms = big ? 700 : 650, far = (big ? 32 : 13) / w, sq = 0.08 + 0.06 * w + (big ? 0.06 : 0);
    star(x + d * 0.2, 38, big); ring(m, x + d * 0.2, 38);
    // the flinch: held through the slow motion, then thrown back (light ones further and higher) and settled
    pose(victim, [{ transform: held, filter: 'brightness(1.35)' }, { transform: held, filter: 'brightness(1.35)', offset: 0.16 }, { transform: `translate(${-d * far}px,${-(big ? 20 : 9) / w}px) rotate(${-d * (big ? 30 : 16) / w}deg) scale(1.06,.96)`, filter: 'brightness(1.1)', offset: 0.42 }, { transform: `translate(0,0) scale(${1 + sq},${1 - sq})`, filter: 'none', offset: 0.72 }, { transform: 'none', filter: 'none' }], ms, 'ease-out');
    const slow = big ? T.slowBig : T.slow; // during slow motion only a quarter of the time passes for the animation
    later(slow + ms * 0.72 - slow * 0.25, () => { if (!$('spF' + victim).classList.contains('fall')) land(victim, xOf(victim), w); });
    burst(m, x + d * 0.2, 38, big ? 12 : 8, -d, big ? 56 : 36); burst('spark', x, 34, big ? 8 : 3, 0, big ? 56 : 42);
    if (big) { ring('spark', x + d * 0.2, 38); anim($('spCam'), [{ scale: '1' }, { scale: '1.1', offset: 0.4 }, { scale: '1' }], 420, OUT); } // the camera punches in
    shake(big);
  }
  /** A shield whose owner is hit bursts (earth beats splash). */
  function popBubble(i) { document.querySelectorAll(`#spFx .sp-bubble[data-i="${i}"]`).forEach((b) => { b.remove(); burst('water', xOf(i), 34, 10, 0, 46); }); }
  /** Splash shield turns an attack around: the bubble ripples and throws it back at the attacker. */
  function turned(attacker, m) {
    const s = 1 - attacker, x = xOf(s) + facing(s) * 0.45;
    act(s, 'push', 80); next(s, T.slow + 300, 'water', 260);
    SpiritFace.set(s, 'happy', 1500);
    ring('water', x, 40); burst('water', x, 40, 10, facing(s), 44); burst(m, x, 34, 6, facing(s), 50);
    pose(s, [{ transform: 'scale(1.06,.93)' }, { transform: `translateX(${facing(s) * 7}px) scale(1.12,.94)`, offset: 0.3 }, { transform: 'none' }], 480, POP);
  }
  function clash() { const x = (xOf(0) + xOf(1)) / 2; star(x, 26); burst('earth', x, 20, 10, 0, 34); shake(false); [0, 1].forEach((i) => { SpiritFace.set(i, 'hit', 600); act(i, 'hit', 70); next(i, 380, 'idle', 240, POP); }); [0, 1].forEach((i) => pose(i, [{ transform: 'scale(1.1,.9)' }, { transform: `translateX(${-facing(i) * 10}px) rotate(${-facing(i) * 8}deg)`, offset: 0.4 }, { transform: 'none' }], 460)); }

  /* ---------- endings ---------- */
  /** Over the edge: a tumble behind the clouds, then up again sitting safely on one (css .fall is that last pose). */
  function plunge(i) {
    const f = $('spF' + i), x = Math.max(-0.8, Math.min(SPL.TILES - 0.2, xOf(i))), d = facing(i);
    f.style.setProperty('--x', x); f.classList.add('fall'); SpiritFace.set(i, 'wide', T.plunge + 900);
    if (off()) act(i, 'sit'); else { act(i, 'fall', 120); next(i, T.plunge * 0.55, 'sit', 60); }
    cam('out');
    pose(i, [{ transform: 'none', easing: OUT }, { transform: `translateY(-22px) rotate(${-d * 40}deg)`, offset: 0.16, easing: IN }, { transform: `translateY(130px) rotate(${-d * 300}deg)`, offset: 0.52 }, { transform: 'translateY(130px)', offset: 0.6, easing: POP }, { transform: 'translateY(22px) scale(.95,1.06)', offset: 0.86 }, { transform: 'translateY(34px)' }], T.plunge, 'linear');
    if (!off()) setTimeout(() => burst('dust', x, -34, 12, 0, 40), T.plunge * 0.5);
  }
  /** Out of sparks: sits down dizzy with stars going round. */
  function topple(i) {
    const f = $('spF' + i); f.classList.add('dizzy'); SpiritFace.set(i, 'dizzy');
    if (off()) act(i, 'sit'); else { act(i, 'hit', 120); next(i, T.topple * 0.5, 'sit', 140); }
    pose(i, [{ transform: 'none' }, { transform: `translateY(-10px) rotate(${-facing(i) * 14}deg)`, offset: 0.35 }, { transform: 'translateY(0) scale(1.2,.72)', offset: 0.7 }, { transform: 'none' }], T.topple, 'ease-in-out');
    later(T.topple * 0.7, () => land(i, xOf(i), weight(i)));
  }
  function cheer(i) {
    SpiritFace.set(i, 'happy');
    if ($('spF' + i).classList.contains('fall')) return;
    cam(i);
    const w = weight(i), n = w < 0.9 ? 4 : heavy(i) ? 2 : 3, ms = T.cheer / n; // light: quick high hops; heavy: two big thumps
    pose(i, [{ transform: 'scale(1.15,.8)', easing: OUT }, { transform: `translateY(${-24 / w}px) scale(.92,1.12) rotate(-7deg)`, offset: 0.5, easing: IN }, { transform: 'scale(1.15,.82)' }], ms, 'linear', { iterations: n });
    act(i, 'cheer', 140);
    for (let k = 1; k <= n; k++) later(ms * k - 20, () => { land(i, xOf(i), w); act(i, 'crouch', 60); next(i, 90, 'cheer', 130); });
    burst('spark', xOf(i), 84, 12, 0, 52);
  }
  function crumble(lo, hi) { [lo, hi].forEach((x) => burst('earth', x, -12, 8, 0, 26)); shake(false); }
  /** Everyone back on their feet, camera out, nothing in the air. */
  function reset() {
    scene++;
    cam(null); $('spFx').innerHTML = '';
    [0, 1].forEach((i) => { SpiritFace.set(i, 'normal'); act(i, 'idle', 0); $('spF' + i).classList.remove('fall', 'dizzy', 'dash'); $('spF' + i).style.removeProperty('--lag'); const b = bod(i); if (b && b.getAnimations) b.getAnimations().forEach((a) => a.cancel()); });
  }

  root.SpiritFx = { T, setWeight, hopMs, cam, hop, windup, strike, whiff, impact, slowmo, turned, clash, plunge, topple, cheer, crumble, rest, reset };
})(window);
