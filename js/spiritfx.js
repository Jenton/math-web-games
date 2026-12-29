/* Spirit Duel: how a beat LOOKS. js/spirit.js decides what happens and when; this file only draws it (rules: docs/animation-guide.md).
 * A beat is choreographed like a small cartoon: hop with a stretch and a squash, wind up, strike with the element, slow motion when it lands,
 * then knockback, sparks and a light shake, while a "camera" leans in on the two spirits. Everything is 2D: transforms and opacity only.
 *   - Final positions and states are always set with plain styles and classes, so with motion off (or a very old browser) the scene is still correct.
 *   - Nothing here is waited on through animation events. Times that spirit.js waits for are in T.
 *   - Particles remove themselves; at most 12 per burst. */
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const T = { hop: 420, windup: 480, strike: 170, slow: 520, slowBig: 680, dash: 190, knock: 520, plunge: 1500, topple: 600, cheer: 1300 };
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
  function pose(i, frames, ms, easing, more) { const b = bod(i); if (b && b.getAnimations) b.getAnimations().forEach((a) => a.cancel()); return anim(b, frames, ms, easing, more); }

  /* ---------- the camera ---------- */
  /** Lean in on both spirits (close), on one of them (0 or 1), or back out to the whole arena (null). */
  function cam(mode) {
    const c = $('spCam'); if (!c) return;
    if (mode == null || off()) { c.style.transform = ''; return; }
    const a = xOf(0), b = xOf(1), mid = typeof mode === 'number' ? xOf(mode) : (a + b) / 2;
    const cap = document.querySelector('#spArena .sp-fighter.big') ? 1.22 : 1.5; // the boss is tall: do not push it into the names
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
  function star(x, y) { if (!off()) anim(piece('sp-star', x, y, 300), [{ transform: 'translate(-50%,50%) scale(.3) rotate(0)', opacity: 1 }, { transform: 'translate(-50%,50%) scale(1.15) rotate(20deg)', opacity: 1, offset: 0.35 }, { transform: 'translate(-50%,50%) scale(.9) rotate(35deg)', opacity: 0 }], 290, OUT, { fill: 'forwards' }); }

  /* ---------- hops ---------- */
  function hop(i, from, to) {
    const back = (to - from) * facing(i) < 0, still = to === from;
    pose(i, still
      ? [{ transform: 'none' }, { transform: `translateX(${-facing(i) * 5}px) rotate(${-facing(i) * 10}deg)`, offset: 0.35 }, { transform: `translateX(${facing(i) * 3}px) rotate(${facing(i) * 7}deg)`, offset: 0.7 }, { transform: 'none' }] // no room: teeter
      : [{ transform: 'scale(1.14,.82)', offset: 0 }, { transform: `translateY(${back ? -24 : -17}px) scale(.92,1.12) rotate(${facing(i) * (back ? -9 : 7)}deg)`, offset: 0.45 }, { transform: 'translateY(0) scale(1.16,.82)', offset: 0.82 }, { transform: 'none' }], T.hop, still ? OUT : 'ease-in-out');
    if (!still) { burst('dust', from, 2, 4, -Math.sign(to - from), 16); setTimeout(() => burst('dust', to, 2, 5, 0, 18), off() ? 0 : T.hop * 0.8); }
  }

  /* ---------- wind-up: the spirit gathers its element ---------- */
  function windup(i, m) {
    const d = facing(i), x = xOf(i);
    const hold = { fire: `translateX(${-d * 6}px) rotate(${-d * 10}deg) scale(1.04,.95)`, earth: 'translateY(-15px) scale(.95,1.1)', water: `translateX(${-d * 3}px) scale(1.06,.93)`, wind: `translateX(${-d * 9}px) scale(1.18,.78) rotate(${-d * 5}deg)` }[m];
    pose(i, [{ transform: 'none' }, { transform: hold, offset: 0.6 }, { transform: hold }], T.windup + 60, OUT);
    if (off()) return;
    if (m === 'water') { // the bubble stays up until the beat ends
      const s = piece('sp-bubble', x + d * 0.12, 32, T.windup + 1500); s.dataset.i = i;
      anim(s, [{ transform: 'translate(-50%,50%) scale(.1)', opacity: 0 }, { transform: 'translate(-50%,50%) scale(1.12)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,50%) scale(1)', opacity: 1, offset: 0.26 }, { transform: 'translate(-50%,50%) scale(1.03)', opacity: 1, offset: 0.85 }, { transform: 'translate(-50%,50%) scale(1.25)', opacity: 0 }], T.windup + 1450, 'linear', { fill: 'forwards' });
      return;
    }
    // bits are drawn in toward the spirit
    const c = COLORS[m];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, r = 30, el = piece('sp-bit ' + m, x, m === 'earth' ? 4 : 28, T.windup);
      el.style.width = el.style.height = 5 + (k % 3) * 2 + 'px'; el.style.background = c[k % 3];
      anim(el, [{ transform: `translate(${Math.cos(a) * r}px,${m === 'earth' ? 0 : Math.sin(a) * r}px) scale(.4)`, opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: `translate(${d * 6}px,0) scale(1.2)`, opacity: 1 }], T.windup - 20 - (k % 4) * 40, IN, { fill: 'both', delay: (k % 4) * 40 });
    }
  }

  /* ---------- strikes ---------- */
  /** The attack itself, toward stone tx. reach = false: it fizzles short of the other spirit. */
  function strike(i, m, tx, reach) {
    const d = facing(i), x = xOf(i), u = tile();
    if (m === 'fire') {
      pose(i, [{ transform: `translateX(${-d * 6}px) rotate(${-d * 10}deg)` }, { transform: `translateX(${d * u * 0.28}px) rotate(${d * 9}deg) scale(1.12,.92)`, offset: 0.3 }, { transform: `translateX(${d * u * 0.22}px) rotate(${d * 6}deg)`, offset: 0.6 }, { transform: 'none' }], 520);
      if (off()) return;
      const far = (reach ? Math.abs(tx - x) : 1) * u;
      for (let k = 0; k < 9; k++) {
        const el = piece('sp-flame', x + d * 0.35, 26 + (k % 3) * 5, 420), s = 10 + (k % 4) * 5;
        el.style.width = el.style.height = s + 'px';
        anim(el, [{ transform: 'translate(-50%,50%) scale(.4)', opacity: 1 }, { transform: `translate(calc(-50% + ${d * far * 0.6}px),calc(50% + ${(k % 3 - 1) * 7}px)) scale(1.25)`, opacity: 1, offset: 0.6 }, { transform: `translate(calc(-50% + ${d * far * (reach ? 0.85 : 0.75)}px),calc(50% + ${(k % 3 - 1) * 10 - 12}px)) scale(.3)`, opacity: 0 }], 300, OUT, { fill: 'both', delay: k * 13 });
      }
    } else if (m === 'earth') {
      pose(i, [{ transform: 'translateY(-15px) scale(.95,1.1)' }, { transform: 'translateY(0) scale(1.25,.72)', offset: 0.28 }, { transform: 'translateY(0) scale(1.1,.9)', offset: 0.6 }, { transform: 'none' }], 480, OUT);
      if (off()) return;
      burst('earth', x, 2, 5, d, 18);
      const rock = piece('sp-rock', x + d * (reach ? Math.abs(tx - x) * 0.75 : 0.8), -4, 620);
      anim(rock, [{ transform: 'translateX(-50%) scaleY(0)' }, { transform: `translateX(-50%) scaleY(${reach ? 1.1 : 0.55})`, offset: 0.22 }, { transform: `translateX(-50%) scaleY(${reach ? 1 : 0.5})`, offset: 0.65 }, { transform: 'translateX(-50%) scaleY(0)' }], 600, OUT, { fill: 'forwards' });
    } else if (m === 'wind') {
      const lean = `translateX(${d * u * 0.3}px) rotate(${d * 14}deg) scale(1.2,.84)`;
      pose(i, [{ transform: `translateX(${-d * 9}px) scale(1.18,.78)` }, { transform: lean, offset: 0.25 }, { transform: lean, offset: 0.5 }, { transform: 'none' }], 640);
      if (off()) return;
      const src = $('spF' + i).querySelector('img').src, big = $('spF' + i).classList.contains('big');
      for (let k = 0; k < 3; k++) { // after-images along the dash
        const g = piece('sp-ghost' + (big ? ' big' : ''), x + (tx - x) * k * 0.3, 0, 420); g.style.backgroundImage = `url("${src}")`;
        anim(g, [{ opacity: 0.55, transform: 'translateX(-50%) scale(1.15,.88)' }, { opacity: 0, transform: `translateX(calc(-50% - ${d * 10}px)) scale(1.3,.8)` }], 260, OUT, { fill: 'both', delay: k * 50 });
        const w = piece('sp-gust', x, 12 + k * 18, 480);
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
    popBubble(victim);
    star(x + d * 0.2, 30); ring(m, x + d * 0.2, 30);
    // the flinch: held through the slow motion, then thrown back and settled
    pose(victim, [{ transform: `translateX(${-d * 4}px) rotate(${-d * 8}deg) scale(.86,1.1)`, filter: 'brightness(1.35)' }, { transform: `translateX(${-d * 4}px) rotate(${-d * 8}deg) scale(.86,1.1)`, filter: 'brightness(1.35)', offset: 0.16 }, { transform: `translate(${-d * (big ? 20 : 13)}px,-9px) rotate(${-d * (big ? 24 : 16)}deg)`, filter: 'brightness(1.1)', offset: 0.42 }, { transform: 'translate(0,0) scale(1.12,.86)', filter: 'none', offset: 0.72 }, { transform: 'none', filter: 'none' }], big ? 700 : 650, 'ease-out');
    burst(m, x + d * 0.2, 30, big ? 12 : 8, -d, big ? 48 : 36); burst('spark', x, 34, 3 * (big ? 2 : 1), 0, 42);
    shake(big);
  }
  /** A shield whose owner is hit bursts (earth beats splash). */
  function popBubble(i) { document.querySelectorAll(`#spFx .sp-bubble[data-i="${i}"]`).forEach((b) => { b.remove(); burst('water', xOf(i), 34, 10, 0, 46); }); }
  /** Splash shield turns an attack around: the bubble ripples and throws it back at the attacker. */
  function turned(attacker, m) {
    const s = 1 - attacker, x = xOf(s) + facing(s) * 0.45;
    ring('water', x, 30); burst('water', x, 30, 10, facing(s), 44); burst(m, x, 34, 6, facing(s), 50);
    pose(s, [{ transform: 'scale(1.06,.93)' }, { transform: `translateX(${facing(s) * 7}px) scale(1.12,.94)`, offset: 0.3 }, { transform: 'none' }], 480, POP);
  }
  function clash() { const x = (xOf(0) + xOf(1)) / 2; star(x, 26); burst('earth', x, 20, 10, 0, 34); shake(false); [0, 1].forEach((i) => pose(i, [{ transform: 'scale(1.1,.9)' }, { transform: `translateX(${-facing(i) * 10}px) rotate(${-facing(i) * 8}deg)`, offset: 0.4 }, { transform: 'none' }], 460)); }

  /* ---------- endings ---------- */
  /** Over the edge: a tumble behind the clouds, then up again sitting safely on one (css .fall is that last pose). */
  function plunge(i) {
    const f = $('spF' + i), x = Math.max(-0.8, Math.min(SPL.TILES - 0.2, xOf(i))), d = facing(i);
    f.style.setProperty('--x', x); f.classList.add('fall');
    cam('out');
    pose(i, [{ transform: 'none', easing: OUT }, { transform: `translateY(-22px) rotate(${-d * 40}deg)`, offset: 0.16, easing: IN }, { transform: `translateY(130px) rotate(${-d * 300}deg)`, offset: 0.52 }, { transform: 'translateY(130px)', offset: 0.6, easing: POP }, { transform: 'translateY(22px) scale(.95,1.06)', offset: 0.86 }, { transform: 'translateY(34px)' }], T.plunge, 'linear');
    if (!off()) setTimeout(() => burst('dust', x, -34, 12, 0, 40), T.plunge * 0.5);
  }
  /** Out of sparks: sits down dizzy with stars going round. */
  function topple(i) {
    const f = $('spF' + i); f.classList.add('dizzy');
    pose(i, [{ transform: 'none' }, { transform: `translateY(-10px) rotate(${-facing(i) * 14}deg)`, offset: 0.35 }, { transform: 'translateY(0) scale(1.2,.72)', offset: 0.7 }, { transform: 'scale(1.06,.88)' }], T.topple, 'ease-in-out');
  }
  function cheer(i) {
    if ($('spF' + i).classList.contains('fall')) return;
    cam(i);
    pose(i, [{ transform: 'scale(1.15,.8)' }, { transform: 'translateY(-26px) scale(.92,1.12) rotate(-7deg)', offset: 0.5 }, { transform: 'scale(1.15,.82)' }], T.cheer / 3, 'ease-in-out', { iterations: 3 });
    burst('spark', xOf(i), 60, 12, 0, 52);
  }
  function crumble(lo, hi) { [lo, hi].forEach((x) => burst('earth', x, -12, 8, 0, 26)); shake(false); }
  /** Everyone back on their feet, camera out, nothing in the air. */
  function reset() {
    cam(null); $('spFx').innerHTML = '';
    [0, 1].forEach((i) => { $('spF' + i).classList.remove('fall', 'dizzy', 'dash'); const b = bod(i); if (b && b.getAnimations) b.getAnimations().forEach((a) => a.cancel()); });
  }

  root.SpiritFx = { T, cam, hop, windup, strike, whiff, impact, slowmo, turned, clash, plunge, topple, cheer, crumble, reset };
})(window);
