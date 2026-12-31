/* Spirit Duel bodies: the animal heads (Kenney pictures) on a drawn body with real joints, so a move is acted out with arms and legs.
 * One SVG per fighter, drawn facing right (the right-hand fighter is mirrored in css). A pose is a set of joint angles; changing pose only sets
 * transforms, and css transitions (off with Reduce motion) carry the limbs there. So a pose is a state: with motion off the body simply steps between them.
 * Angles are degrees: 0 hangs straight down, plus is forward. a = near side, b = far side; s shoulder, e elbow, t thigh, k knee. lean and head tip forward. */
(function (root) {
  'use strict';
  const POSES = {
    idle: { lean: 5, head: 0, sa: -8, ea: 118, sb: 34, eb: 100, ta: -20, ka: -12, tb: 26, kb: -24 },
    crouch: { lean: 20, head: -8, sa: -55, ea: 25, sb: -35, eb: 30, ta: 38, ka: -88, tb: 62, kb: -92 },
    air: { lean: 6, head: 4, sa: -125, ea: -10, sb: 128, eb: 10, ta: -18, ka: -60, tb: 68, kb: -78 },
    teeter: { lean: -16, head: -10, sa: -120, ea: -15, sb: 115, eb: 20, ta: -8, ka: -4, tb: 42, kb: -20 },
    fire0: { lean: -14, head: 6, sa: -65, ea: 115, sb: 88, eb: 12, ta: -26, ka: -30, tb: 34, kb: -44 },
    fire: { lean: 15, head: -6, sa: 92, ea: 0, sb: -45, eb: 100, ta: -44, ka: -4, tb: 48, kb: -52 },
    earth0: { lean: -9, head: 4, sa: -138, ea: -12, sb: 138, eb: 12, ta: -4, ka: -4, tb: 98, kb: -96 },
    earth: { lean: 20, head: -10, sa: 48, ea: 12, sb: 66, eb: 8, ta: -42, ka: -26, tb: 58, kb: -72 },
    water: { lean: -5, head: 4, sa: 58, ea: 62, sb: 80, eb: 50, ta: -24, ka: -26, tb: 38, kb: -52 },
    push: { lean: 14, head: -4, sa: 90, ea: 4, sb: 102, eb: 2, ta: -42, ka: -8, tb: 46, kb: -50 },
    wind0: { lean: 40, head: -26, sa: -78, ea: 18, sb: -52, eb: 24, ta: 6, ka: -84, tb: 88, kb: -116 },
    wind: { lean: 42, head: -28, sa: -72, ea: 12, sb: 118, eb: 0, ta: -66, ka: -10, tb: 58, kb: -62 },
    hit: { lean: -24, head: -16, sa: 52, ea: 20, sb: 80, eb: 16, ta: -2, ka: -26, tb: 40, kb: -14 },
    fall: { lean: -8, head: -10, sa: -128, ea: 20, sb: 126, eb: -24, ta: 48, ka: -70, tb: -24, kb: -42 },
    sit: { lean: -8, head: 8, sa: -22, ea: 8, sb: 26, eb: 12, ta: 80, ka: 4, tb: 92, kb: -10 },
    cheer: { lean: 0, head: -4, sa: -140, ea: -18, sb: 140, eb: 18, ta: -14, ka: -6, tb: 16, kb: -8 },
  };
  // limb and foot colours, the head's width in drawing units, and how broad the body is
  const LOOK = {
    chick: { limb: '#f2bd00', foot: '#f08a00', head: 63, broad: 0.92 }, rabbit: { limb: '#bdb9b9', foot: '#a39e9e', head: 60, broad: 0.95 },
    frog: { limb: '#2ecc71', foot: '#25a85c', head: 62, broad: 1 }, owl: { limb: '#8f5a32', foot: '#ef8e00', head: 65, broad: 1.02 },
    penguin: { limb: '#2b464f', foot: '#f08a00', head: 65, broad: 1.02 }, pig: { limb: '#e08ae0', foot: '#b866b8', head: 67, broad: 1.15 },
    panda: { limb: '#3f3f3f', foot: '#2e2e2e', head: 74, broad: 1.2 }, cow: { limb: '#4a4a4a', foot: '#7b5a50', head: 72, broad: 1.3 },
  };
  const OUTFIT = [['#2e9d4f', '#227a3b'], ['#2979c9', '#1d5b9b']]; // the same green and blue as the names above the arena
  const UP = 14, LOW = 14, GROUND = 146; // leg lengths and where the feet stand
  const j = (name, x, y, inner) => `<g transform="translate(${x} ${y})"><g class="sp-j sp-j-${name}">${inner}</g></g>`;
  const limb = (len, w, col) => `<path d="M0 0V${len}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;

  /** The drawing of an animal for side 0 (green) or 1 (blue). */
  function svg(animal, side) {
    const L = LOOK[animal] || LOOK.rabbit, E = SpiritFace.EYES[animal], [cloth, dark] = OUTFIT[side], b = L.broad, w = 13 * b, s = L.head / E.w;
    const arm = (n, x, sleeve) => j('s' + n, x, -28, limb(17, 10, L.limb) + `<path d="M0 0V5" stroke="${sleeve}" stroke-width="13" stroke-linecap="round"/>` + j('e' + n, 0, 17, limb(13, 9, L.limb) + `<circle cy="15" r="7.4" fill="${L.limb}"/>`));
    const leg = (n, x, shorts) => j('t' + n, x, 0, limb(UP, 11, L.limb) + `<path d="M0 0V5" stroke="${shorts}" stroke-width="14" stroke-linecap="round"/>` + j('k' + n, 0, UP, limb(LOW - 3, 9.5, L.limb) + j('f' + n, 0, LOW, `<path d="M-6 2.5Q-6 -5 1 -5Q12 -5 13 2.5Z" fill="${L.foot}"/>`)));
    return `<svg class="sp-pic" viewBox="0 0 120 150" aria-hidden="true"><g class="sp-j sp-j-hip" fill="none">
      <g class="sp-j sp-j-lean">${arm('b', 8 * b, dark)}</g>${leg('b', 5 * b, dark)}${leg('a', -5 * b, dark)}
      <g class="sp-j sp-j-lean">
        ${j('sash', -w * 0.9, -4, '<path d="M0 0Q-10 0 -17 6L-14 10Q-7 5 0 4Z" fill="#ffca28"/><path d="M0 1Q-7 6 -9 15L-5 16Q-3 9 2 4Z" fill="#ffb300"/>')}
        <path d="M${-w * 0.86} -34Q0 -39 ${w * 0.86} -34L${w} 1Q0 8 ${-w} 1Z" fill="${cloth}"/>
        <path d="M-3 -37L${w * 0.35} -21L${w * 0.65} -36Z" fill="#fff"/>
        <path d="M${-w * 1.02} -7Q0 -1 ${w * 1.02} -7L${w * 1.02} -1.5Q0 5 ${-w * 1.02} -1.5Z" fill="#ffca28"/>
        ${j('head', 1, -33, `<g transform="translate(${-L.head / 2} ${6 - E.h * s}) scale(${s})"><image href="assets/kenney/animals/${animal}.png" width="${E.w}" height="${E.h}"/><g class="sp-face"></g></g>`)}
        ${arm('a', -8 * b, dark)}
      </g></g></svg>`;
  }

  /** Put the joints of a drawing into a pose. */
  function apply(el, name) {
    const p = POSES[name], rad = Math.PI / 180, set = (n, v) => el.querySelectorAll('.sp-j-' + n).forEach((g) => { g.style.transform = v; }), rot = (n, a) => set(n, `rotate(${a}deg)`);
    const reach = (t, k) => UP * Math.cos(t * rad) + LOW * Math.cos((t + k) * rad);
    set('hip', `translate(60px, ${(GROUND - Math.max(9, reach(p.ta, p.ka), reach(p.tb, p.kb))).toFixed(1)}px)`); // the lower foot stands on the ground
    rot('lean', p.lean); rot('head', p.head - p.lean * 0.55); // the head stays more level than the body
    rot('sash', name === 'wind' || name === 'air' ? 38 : name === 'hit' || name === 'fall' ? -50 : -p.lean * 0.6);
    for (const n of ['a', 'b']) { rot('s' + n, -p['s' + n]); rot('e' + n, -p['e' + n]); rot('t' + n, -p['t' + n]); rot('k' + n, -p['k' + n]); rot('f' + n, (p['t' + n] + p['k' + n]) * (name === 'sit' || name === 'air' || name === 'fall' ? 0.25 : 1)); }
    el.dataset.pose = name;
  }

  const seq = [0, 0];
  const pic = (i) => document.querySelector('#spF' + i + ' .sp-pic');
  /** Fighter i takes a pose, getting there in ms. A later pose always wins over one that is still waiting (see then). */
  function pose(i, name, ms, easing) {
    const el = pic(i); if (!el) return; seq[i]++;
    el.style.setProperty('--pt', (ms == null ? 200 : ms) + 'ms'); el.style.setProperty('--pe', easing || 'cubic-bezier(.2,.8,.2,1)');
    apply(el, name);
  }
  /** Take a pose after delay ms, unless something else has posed this fighter by then. */
  function then(i, delay, name, ms, easing) { const s = seq[i]; setTimeout(() => { if (s === seq[i]) pose(i, name, ms, easing); }, delay); }
  /** A new animal steps in. */
  function wear(i, animal) {
    const old = pic(i), box = document.querySelector('#spF' + i + ' .sp-bod');
    if (old) old.remove();
    box.insertAdjacentHTML('afterbegin', svg(animal, i)); pose(i, 'idle', 0);
    SpiritFace.wear(i, animal);
  }
  root.SpiritBody = { POSES, LOOK, svg, apply, pose, then, wear };
})(window);
