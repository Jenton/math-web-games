/* Cut & Share UI: share pizza fairly (a fraction answer, then slices), or compare two tables. The logic and the reasons are in js/cutshare.js.
 * Stages of a "share" puzzle: 'frac' (what fraction of a pizza does each friend get?), then 'slices' (the pizzas are cut for you: how many
 * slices is that each?). A "compare" puzzle has one stage, 'pick'. The sums only show after the player commits. */
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const ROUND = MGC.ROUND;
  const SVG = 'http://www.w3.org/2000/svg';
  const FRIEND_ART = ['chick', 'cow', 'frog', 'owl', 'panda', 'penguin', 'pig', 'rabbit'];
  let ctx = null;
  let S = null; // { no (puzzle number), stars, p, stage, misses, loose, fn, fd, s, row, touched, typed }
  let bound = false;

  function init() {
    if (bound) return;
    bound = true;
    $('shBack').addEventListener('click', exit);
    $('nMinus').addEventListener('click', () => setN(S.fn - 1));
    $('nPlus').addEventListener('click', () => setN(S.fn + 1));
    $('dMinus').addEventListener('click', () => setD(S.fd - 1));
    $('dPlus').addEventListener('click', () => setD(S.fd + 1));
    $('eachMinus').addEventListener('click', () => setEach(S.s - 1));
    $('eachPlus').addEventListener('click', () => setEach(S.s + 1));
    $('shGo').addEventListener('click', commit);
    document.querySelectorAll('#shPick [data-pick]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.pick)));
    Keys.on('share', onKey);
    Keys.hint($('shGo').parentElement, 'Keyboard: ↑ ↓ choose the top or bottom number, ← → (or − +) change it, or just type a number. Enter checks. Which table: 1, 2 or 3 (or A, B, S).');
  }

  /* ---------- keyboard ---------- */

  function onKey(e) {
    if (!S || !S.p) return false;
    const k = e.key;
    if (S.stage === 'pick') {
      const m = { a: 'A', b: 'B', s: 'same', 1: 'A', 2: 'B', 3: 'same' }[String(k).toLowerCase()];
      if (!m || (m === 'same' && !S.p.allowSame)) return false;
      pick(m);
      return true;
    }
    const frac = S.stage === 'frac';
    const setRow = (v) => (!frac ? setEach(v) : S.row === 0 ? setN(v) : setD(v));
    const cur = () => (!frac ? S.s : S.row === 0 ? S.fn : S.fd);
    if (frac && (k === 'ArrowUp' || k === 'ArrowDown')) { S.row = S.row === 0 ? 1 : 0; S.typed = ''; Sfx.play('flip'); render(); return true; }
    if (k === 'ArrowLeft' || k === '-' || k === '−') { S.typed = ''; setRow(cur() - 1); return true; }
    if (k === 'ArrowRight' || k === '+' || k === '=') { S.typed = ''; setRow(cur() + 1); return true; }
    const d = Keys.digit(e);
    if (d !== null) {
      // two quick digits make one number (1 then 2 = 12); a pause starts over
      const now = Date.now();
      let t = now - (S.typedAt || 0) < 900 ? (S.typed || '') + d : d;
      if (parseInt(t, 10) > MGC.MAX_N) t = d;
      S.typed = t;
      S.typedAt = now;
      if (parseInt(t, 10) >= 1) setRow(parseInt(t, 10));
      return true;
    }
    if (k === 'Backspace') { S.typed = ''; setRow(1); return true; }
    if (k === 'Enter' || k === ' ') { commit(); return true; }
    return false;
  }

  function start(profile, hooks) {
    init();
    ctx = { profile, onSave: hooks.onSave, onExit: hooks.onExit };
    S = { no: 0, stars: 0 };
    nextPuzzle();
  }

  function exit() {
    S = null;
    UI.hide();
    ctx.onSave();
    ctx.onExit();
  }

  function nextPuzzle() {
    const st = Store.cell(ctx.profile, 'share', { first: S.no === 0 }); // the player's grade on the difficulty ladder; sometimes a stretch (bonus) puzzle
    S.no++;
    S.bonus = st.stretch;
    S.p = MGC.makePuzzle(st.band, st.stars, S.no);
    S.stage = S.p.kind === 'compare' ? 'pick' : 'frac';
    S.misses = 0;
    S.loose = false; // a right fraction that was not in simplest form
    resetEntry();
    $('shNo').textContent = 'Puzzle ' + S.no + ' of ' + ROUND + (S.bonus ? ' · Bonus challenge' : '');
    $('shTitle').textContent = S.p.text;
    buildScene();
    render();
  }

  /** A fresh entry for a stage. Nothing counts until the player has touched a control, so a starting value is never a free answer. */
  function resetEntry() {
    S.row = 0;
    S.typed = '';
    S.touched = false;
    S.fn = 1;
    S.fd = 2;
    S.s = 1;
  }

  /* ---------- the scene ---------- */

  const art = (name, cls) => {
    const im = new Image();
    im.alt = '';
    im.draggable = false;
    im.className = cls || '';
    im.src = 'assets/kenney/animals/' + name + '.png';
    return im;
  };

  /* The friends sit at a wooden table, each with a plate. The plate shows the fraction of a pizza that ONE friend would get with the
     current choice: a picture of the player's own answer, never the totals. */
  function buildFriends() {
    const box = $('shFriends');
    box.innerHTML = '';
    box.hidden = false;
    const pool = FRIEND_ART.slice().sort(() => Math.random() - 0.5);
    S.plates = [];
    for (let i = 0; i < S.p.F; i++) {
      const f = document.createElement('div');
      f.className = 'friend';
      const plate = document.createElement('div');
      plate.className = 'plate';
      f.append(art(pool[i % pool.length]), plate);
      box.appendChild(f);
      S.plates.push(plate);
    }
  }

  /** Two tables for a compare puzzle: each its pizzas and its friends. */
  function buildTables() {
    const box = $('shPizzas');
    box.innerHTML = '';
    $('shFriends').hidden = true;
    $('shFriends').innerHTML = '';
    S.plates = [];
    const wrap = document.createElement('div');
    wrap.className = 'cmp-tables';
    ['A', 'B'].forEach((name) => {
      const t = S.p[name];
      const pool = FRIEND_ART.slice().sort(() => Math.random() - 0.5);
      const card = document.createElement('div');
      card.className = 'cmp-table';
      card.dataset.table = name;
      const h = document.createElement('h3');
      h.textContent = 'Table ' + name;
      const pz = document.createElement('div');
      pz.className = 'cmp-pizzas';
      for (let i = 0; i < t.P; i++) pz.appendChild(pie(1, 1, t.P > 6 ? 30 : 40));
      const fr = document.createElement('div');
      fr.className = 'cmp-friends';
      for (let i = 0; i < t.F; i++) fr.appendChild(art(pool[i % pool.length]));
      const cap = document.createElement('p');
      cap.className = 'note';
      cap.textContent = MGC.tableText(t);
      card.append(h, pz, fr, cap);
      wrap.appendChild(card);
    });
    box.appendChild(wrap);
  }

  function buildScene() {
    if (S.p.kind === 'compare') buildTables();
    else buildFriends();
  }

  function pie(slices, filled, size) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '-52 -52 104 104');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('aria-hidden', 'true');
    const slicePath = (i) => {
      const a0 = (i / slices) * 2 * Math.PI - Math.PI / 2;
      const a1 = ((i + 1) / slices) * 2 * Math.PI - Math.PI / 2;
      const [x0, y0, x1, y1] = [Math.cos(a0) * 48, Math.sin(a0) * 48, Math.cos(a1) * 48, Math.sin(a1) * 48];
      return 'M0 0 L' + x0 + ' ' + y0 + ' A48 48 0 0 1 ' + x1 + ' ' + y1 + ' Z';
    };
    for (let i = 0; i < slices; i++) {
      const el = document.createElementNS(SVG, slices === 1 ? 'circle' : 'path');
      if (slices === 1) { el.setAttribute('r', 48); } else { el.setAttribute('d', slicePath(i)); }
      el.setAttribute('class', 'slice' + (i < filled ? '' : ' empty'));
      svg.appendChild(el);
    }
    return svg;
  }


  function render() {
    const { p } = S;
    const stage = S.stage;
    $('shFrac').hidden = stage !== 'frac';
    $('shSlices').hidden = stage !== 'slices';
    $('shPick').hidden = stage !== 'pick';
    $('shGo').hidden = stage === 'pick';
    $('shGo').textContent = stage === 'frac' ? 'Check my fraction' : 'Share it!';
    $('shGo').disabled = stage !== 'pick' && !S.touched;
    $('shPick').querySelector('[data-pick=same]').hidden = !p.allowSame;
    if (stage === 'pick') {
      $('shQ').textContent = 'Everyone at a table gets the same amount. Which table\'s friends get more pizza each' + (p.allowSame ? ', or is it the same?' : '?');
    } else if (stage === 'frac') {
      $('shQ').textContent = (p.Q === 1 ? 'What fraction of a pizza does each friend get?' : 'The shaded part is the pizza there is to share. What fraction of a whole pizza does each friend get?') + ' The bottom number says how many equal slices make one pizza; the top number says how many of them a friend gets.';
    } else {
      $('shQ').textContent = 'Each friend gets ' + p.n + '/' + p.d + ' of a pizza. The pizzas are now cut into ' + p.c + ' equal slices each. How many slices is that for one friend?';
    }
    if (stage !== 'pick') {
      const box = $('shPizzas');
      box.innerHTML = '';
      if (stage === 'slices') {
        const sz = p.Q === 1 && p.P > 5 ? 70 : 96;
        const count = p.Q === 1 ? p.P : 1; // part of one pizza: draw the whole pizza, cut into slices; the title says how much there is
        for (let i = 0; i < count; i++) box.appendChild(pie(p.c, p.c, count === 1 ? 120 : sz));
      } else if (p.Q === 1) {
        for (let i = 0; i < p.P; i++) box.appendChild(pie(1, 1, p.P > 5 ? 70 : 96)); // whole pizzas, not cut yet
      } else {
        box.appendChild(pie(p.Q, p.P, 120)); // part of a pizza: the shaded slices are what there is
      }
      (S.plates || []).forEach((pl) => {
        pl.innerHTML = '';
        if (!S.touched) return; // an empty plate until the player chooses something
        const [parts, whole] = stage === 'frac' ? [S.fn, S.fd] : [S.s, p.c];
        pl.appendChild(pie(whole, Math.min(parts, whole), 36));
        if (parts > whole) pl.appendChild(Object.assign(document.createElement('span'), { className: 'plus', textContent: '+' }));
      });
    }
    if (stage === 'frac') {
      $('nVal').textContent = S.fn;
      $('dVal').textContent = S.fd;
      $('fbN').textContent = S.fn;
      $('fbD').textContent = S.fd;
      $('nMinus').disabled = S.fn <= 1;
      $('nPlus').disabled = S.fn >= MGC.MAX_N;
      $('dMinus').disabled = S.fd <= MGC.MIN_D;
      $('dPlus').disabled = S.fd >= MGC.MAX_CUTS;
      $('nRow').classList.toggle('kb-row', S.row === 0);
      $('dRow').classList.toggle('kb-row', S.row === 1);
    } else if (stage === 'slices') {
      $('eachVal').textContent = S.s + (S.s === 1 ? ' slice' : ' slices');
      $('eachMinus').disabled = S.s <= 1;
      $('eachPlus').disabled = S.s >= MGC.MAX_CUTS;
      $('eachRow').classList.add('kb-row');
    }
    const left = (S.p.kind === 'compare' ? MGC.MAX_TRIES_COMPARE : MGC.MAX_TRIES) - S.misses;
    $('shTries').textContent = left + (left === 1 ? ' try left' : ' tries left');
  }

  function touch() { S.touched = true; Sfx.play('click'); render(); }
  function setN(v) { S.fn = Math.max(1, Math.min(MGC.MAX_N, v)); touch(); }
  function setD(v) { S.fd = Math.max(MGC.MIN_D, Math.min(MGC.MAX_CUTS, v)); touch(); }
  function setEach(v) { S.s = Math.max(1, Math.min(MGC.MAX_CUTS, v)); touch(); }

  /* ---------- checking ---------- */

  function nextOrAgain() {
    const last = S.no >= ROUND;
    return {
      last,
      again: () => { S.no = 0; S.stars = 0; nextPuzzle(); },
    };
  }

  function win(prof, text) {
    const { last, again } = nextOrAgain();
    const raw = MGC.starsFor(S.misses, S.loose);
    const stars = S.bonus ? Math.max(2, raw) : raw;
    S.stars += stars;
    Store.record(prof, 'share', true);
    Store.bump(Store.game(prof, 'share'), 'levels');
    ctx.onSave();
    Sfx.play(stars === 3 ? 'solved' : 'win');
    const lost = [];
    if (S.misses) lost.push(S.misses + (S.misses === 1 ? ' wrong try' : ' wrong tries'));
    if (S.loose) lost.push('a fraction that was not in simplest form');
    UI.panel({
      icon: 'medals/m' + stars,
      title: 'Fair shares! ' + '⭐'.repeat(stars),
      text: text + (stars < 3 ? (S.bonus && raw < 2 ? ' Bonus challenges always earn at least two stars.' : ' A star was lost for ' + lost.join(' and ') + '.') : '') + (last ? ' Round done: ' + S.stars + ' of ' + ROUND * 3 + ' stars.' : ''),
      btn: last ? 'Play another round' : 'Next puzzle',
      onBtn: last ? again : nextPuzzle,
      btn2: last ? 'Back to setup' : null,
      onBtn2: exit,
    });
  }

  function miss(prof, res, maxTries, outText) {
    const { last, again } = nextOrAgain();
    S.misses++;
    Store.record(prof, 'share', false);
    ctx.onSave();
    if (S.misses >= maxTries) {
      Sfx.play('lose');
      UI.panel({
        icon: 'ui/emote_faceSad',
        title: 'Out of tries',
        text: outText,
        btn: last ? 'Play another round' : 'Next puzzle',
        onBtn: last ? again : nextPuzzle,
        btn2: last ? 'Back to setup' : null,
        onBtn2: exit,
        bad: true,
      });
      return;
    }
    Sfx.play('wrong');
    UI.panel({ icon: 'ui/emote_question', title: 'Not quite yet', text: res.msg, btn: 'Try again', onBtn: render, bad: true });
    render();
  }

  /** The "Check" / "Share it!" button: the fraction first, then the slices. */
  function commit() {
    if (!S || !S.p || S.stage === 'pick' || !S.touched) return;
    const prof = ctx.profile;
    const p = S.p;
    if (S.stage === 'frac') {
      const res = MGC.checkFraction(p, S.fn, S.fd);
      if (!res.ok) return miss(prof, res, MGC.MAX_TRIES, MGC.solution(p));
      if (!res.simplest) S.loose = true;
      Sfx.play('correct');
      UI.panel({
        icon: 'ui/emote_faceHappy',
        title: 'That is the amount!',
        text: res.msg + ' Now the pizzas get cut into ' + p.c + ' slices each.',
        btn: 'Cut the pizzas',
        onBtn: () => { S.stage = 'slices'; resetEntry(); render(); },
      });
      return;
    }
    const res = MGC.checkSlices(p, S.s);
    if (!res.ok) return miss(prof, res, MGC.MAX_TRIES, MGC.solution(p));
    win(prof, 'Each friend gets ' + p.n + '/' + p.d + ' of a pizza. ' + res.msg);
  }

  /** A table was picked on a compare puzzle. */
  function pick(choice) {
    if (!S || !S.p || S.stage !== 'pick') return;
    const res = MGC.checkCompare(S.p, choice);
    if (res.ok) return win(ctx.profile, res.msg);
    miss(ctx.profile, res, MGC.MAX_TRIES_COMPARE, MGC.compareSolution(S.p));
  }

  root.Share = { start };
})(window);
