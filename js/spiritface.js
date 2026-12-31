/* Spirit Duel faces: expressions drawn over the animals' own eyes (each animal is one picture, so there are no separate parts to swap).
 * An SVG with the same box as the picture covers the painted eyes with the colour around them and draws new ones. "normal" draws nothing: the picture shows through.
 * An expression is a state, not motion, so it also shows with Reduce motion on (only the idle blink is motion).
 *   focus: winding up    hit: squeezed shut    happy: dodged, turned an attack round, or won    wide: falling    dizzy: out of sparks    blink: idle */
(function (root) {
  'use strict';
  // size of the picture, the two eye centres and their radius in picture pixels, the colour around the eyes, and the ink to draw with
  const EYES = {
    chick: { w: 128, h: 127, y: 66.5, x: [27.3, 101.3], r: 14, skin: '#ffcc00' },
    rabbit: { w: 128, h: 175, y: 96.3, x: [35.7, 92], r: 12.3, skin: '#d2d0d0' },
    frog: { w: 128, h: 142, y: 20.4, x: [36.6, 91.2], r: 12.5, skin: '#2ecc71' },
    owl: { w: 128, h: 128, y: 65, x: [35.7, 92.3], r: 11.2, skin: '#eccfb9' },
    penguin: { w: 128, h: 117, y: 61, x: [41, 90], r: 11, skin: '#d6eef8' },
    pig: { w: 128, h: 114, y: 59.4, x: [31.8, 96], r: 11.5, skin: '#eea0ee' },
    panda: { w: 128, h: 94, y: 45, x: [37.5, 89.5], r: 8, skin: '#5d5d5d', ink: '#fff' },
    cow: { w: 128, h: 113, y: 35, x: [36.6, 91.2], r: 9.6, skin: '#404040', ink: '#fff' },
  };
  const n = (v) => v.toFixed(1);

  /** One eye, drawn around 0,0 as the left eye (inner side to the right); the right eye is its mirror image. */
  function eye(kind, r, skin, ink) {
    const line = (d, k) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${n(r * (k || 0.36))}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const cover = `<circle r="${n(r + 1.6)}" fill="${skin}"/>`, R = r + 1.6;
    if (kind === 'hit') return cover + line(`M${n(-r * 0.8)} ${n(-r * 0.75)}L${n(r * 0.7)} 0L${n(-r * 0.8)} ${n(r * 0.75)}`);
    if (kind === 'happy') return cover + line(`M${n(-r)} ${n(r * 0.45)}Q0 ${n(-r * 1.5)} ${n(r)} ${n(r * 0.45)}`);
    if (kind === 'blink') return cover + line(`M${n(-r * 0.85)} 0Q0 ${n(r * 0.6)} ${n(r * 0.85)} 0`, 0.28);
    if (kind === 'wide') return `<circle r="${n(r * 1.2)}" fill="#fff" stroke="#555" stroke-width="${n(r * 0.14)}"/><circle r="${n(r * 0.36)}" fill="#444"/>`;
    if (kind === 'dizzy') {
      let d = 'M0 0'; for (let k = 1; k <= 22; k++) { const a = k * 0.6, q = r * 0.86 * k / 22; d += `L${n(Math.cos(a) * q)} ${n(Math.sin(a) * q)}`; }
      return `<circle r="${n(r * 1.12)}" fill="#fff"/><path d="${d}" fill="none" stroke="#555" stroke-width="${n(r * 0.2)}" stroke-linecap="round"/>`;
    }
    if (kind === 'focus') { // a lid slanting down toward the middle, over the painted eye
      const a = [-R * 0.92, -R * 0.4], b = [R * 0.99, R * 0.12];
      return `<path d="M${n(a[0])} ${n(a[1])}A${n(R)} ${n(R)} 0 0 1 ${n(b[0])} ${n(b[1])}Z" fill="${skin}"/>` + line(`M${n(a[0] * 1.08)} ${n(a[1] * 1.2)}L${n(b[0] * 1.05)} ${n(b[1])}`, 0.3);
    }
    return '';
  }
  /** The inside of the SVG for an animal and an expression. */
  function draw(animal, kind) {
    const e = EYES[animal]; if (!e || !kind || kind === 'normal') return '';
    const one = eye(kind, e.r, e.skin, e.ink || '#4a4a4a');
    return `<g transform="translate(${e.x[0]} ${e.y})">${one}</g><g transform="translate(${e.x[1]} ${e.y}) scale(-1 1)">${one}</g>`;
  }

  const timers = [0, 0];
  const svg = (i) => document.querySelector('#spF' + i + ' .sp-face');
  /** Give fighter i an expression. ms: go back to normal after this long; leave it out to keep the face until the next one. */
  function set(i, kind, ms) {
    const el = svg(i); if (!el) return;
    clearTimeout(timers[i]);
    el.dataset.face = kind; el.innerHTML = draw(el.dataset.animal, kind);
    if (ms) timers[i] = setTimeout(() => set(i, 'normal'), ms);
  }
  /** A new animal steps in. */
  function wear(i, animal) {
    const el = svg(i), e = EYES[animal]; if (!el) return;
    el.dataset.animal = animal; if (e) el.setAttribute('viewBox', `0 0 ${e.w} ${e.h}`);
    set(i, 'normal');
  }
  /** Idle life: now and then a spirit with nothing else on its face blinks. */
  function blinking() {
    setTimeout(() => {
      const el = svg(Math.random() < 0.5 ? 0 : 1);
      if (el && el.dataset.face === 'normal' && !document.hidden && !document.getElementById('spirit').hidden && !UI.reduced()) set(+el.closest('.sp-fighter').id.slice(-1), 'blink', 130);
      blinking();
    }, 1500 + Math.random() * 2000);
  }

  root.SpiritFace = { EYES, draw, set, wear, blinking };
})(window);
