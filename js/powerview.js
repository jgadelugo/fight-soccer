'use strict';
// Fight Soccer — Rookie careers: the POWERS page of one player (SCREENS.powers)
// and the news strip of the full-time screen. docs/legends/powers-interface.md
// It draws the player view it is given. EQUIP and TRY IN PRACTICE go to FS.Road.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const V = FS.CareerView;
  const { S, SCREENS, item, main, backItem, moved, mine, backdrop, title } = V.kit;
  const { SANS, LOUD, MIN, YELLOW, GREEN, PINK, SOFT, box, panel, say, lines, wrap, bar } = C;
  const CYAN = '#19e6ff';
  const GOLD = '#ffd23a';

  const view = () => S.extra.powers || null;
  // The move being looked at, remembered while the same player is on show.
  let looking = { key: '', id: '' };
  function chosen() {
    const v = view();
    const has = (id) => v.moves.find((q) => q.id === id);
    return (looking.key === v.key && has(looking.id)) || has(v.equipped) || v.moves[0];
  }
  function fresh() {
    const v = view();
    // Newly opened (not refreshed): the move asked for, else the one in use.
    if (v && S.t === 0) looking = { key: v.key, id: S.extra.look || v.equipped };
  }
  const road = () => FS.Road || {};
  const look = () => {
    const c = S.extra.card;
    if (!c || !c.star) return undefined;
    const color = c.star.color || (c.star.sig && c.star.sig.color);
    return color ? Object.assign({}, c.star, { color }) : c.star;
  };

  // Words for how a move stands: a sign and a word, never only a colour.
  function status(v, m) {
    if (m.state === 'on') return ['✓ EQUIPPED', YELLOW];
    if (m.state === 'open') return [m.kind === 'legend' ? '★ OWNED' : 'OWNED', GREEN];
    const ch = m.kind === 'legend' && v.challenge;
    if (ch && ch.state === 'banked') return ['✓ WON · AT LEVEL 10', GREEN];
    if (ch && ch.state === 'open') return ['⚔ CHALLENGE OPEN', CYAN];
    return ['🔒 ' + (m.lock || 'LOCKED'), SOFT];
  }

  // ---------------------------------------------------------------- the moves, side by side
  // Four for a star, ten for a captain in two rows. All of them on one page.
  function spot(i, n) {
    if (n <= 4) {
      const w = Math.floor((1248 - 3 * 10) / 4);
      return [16 + i * (w + 10), 82, w, 124];
    }
    const cols = Math.ceil(n / 2);
    const w = Math.floor((1248 - (cols - 1) * 8) / cols);
    return [16 + (i % cols) * (w + 8), 80 + Math.floor(i / cols) * 68, w, 62];
  }
  function moveCard(ctx, v, m, b, hot) {
    const { x, y, w, h } = b;
    const on = chosen().id === m.id;
    const [word, color] = status(v, m);
    box(ctx, x + 4, y + 5, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, m.state === 'on' ? '#4a3d10' : hot || on ? '#2e2a52' : '#1c1a32', hot ? YELLOW : on ? CYAN : m.state === 'on' ? YELLOW : 'rgba(255,255,255,0.22)', hot || on ? 5 : 2, 12);
    const name = m.state === 'locked' ? SOFT : '#ffffff';
    if (h > 80) {
      FS.PowerArt.draw(ctx, m.id, x + 8, y + 9, 104, 80, S.t, look());
      const tx = x + 118;
      const tw = w - 126;
      const l = lines(ctx, m.name, 26, tw, 2, { font: LOUD });
      l.out.forEach((row, i) => say(ctx, row, tx + tw / 2, y + 50 + (i - (l.out.length - 1) / 2) * 30, l.size, name, tw, { italic: true }));
      say(ctx, word, x + w / 2, y + h - 17, 22, color, w - 20);
    } else {
      FS.Render.emoji(ctx, m.icon, x + 24, y + h / 2 + 1, 28);
      say(ctx, m.name, x + 46, y + 20, 22, name, w - 52, { align: 'left', italic: true });
      say(ctx, word, x + 46, y + 45, MIN, color, w - 52, { align: 'left' });
    }
    if (on) {
      // A point under the one being looked at.
      ctx.fillStyle = CYAN;
      ctx.beginPath();
      ctx.moveTo(x + w / 2 - 11, y + h);
      ctx.lineTo(x + w / 2 + 11, y + h);
      ctx.lineTo(x + w / 2, y + h + 9);
      ctx.fill();
    }
  }

  // ---------------------------------------------------------------- the comparison
  const ROWS = [['WHAT', 'tip'], ['WHEN', 'act'], ['WARNING', 'warn'], ['WEAK SPOT', 'weak'], ['BEAT IT BY', 'beat']];
  const ROW = 383;
  const STEP = 48;
  function column(ctx, m, x, w, tag, art) {
    const name = w > 500 ? 34 : 30;
    say(ctx, m.name, x + w / 2, 240, name, '#ffffff', w - 8, { italic: true });
    const aw = Math.min(w, art);
    FS.PowerArt.draw(ctx, m.id, x + (w - aw) / 2, 258, aw, 108, S.t, look());
    box(ctx, x + (w - aw) / 2, 258, aw, 108, null, 'rgba(255,255,255,0.3)', 2, 4);
    ctx.font = MIN + 'px ' + LOUD;
    const tw = Math.min(aw - 8, ctx.measureText(tag).width + 16);
    box(ctx, x + (w - aw) / 2 + 4, 262, tw, 28, 'rgba(8,6,20,0.85)', null, 0, 6);
    say(ctx, tag, x + (w - aw) / 2 + 4 + tw / 2, 277, MIN, '#ffffff', tw - 8);
    ROWS.forEach(([, k], i) => wrap(ctx, m[k] || '', x + 4, ROW + i * STEP, MIN, '#ffffff', w - 8, 2, { align: 'left' }));
  }
  function detail(ctx, v, m) {
    const eq = v.moves.find((q) => q.id === v.equipped);
    panel(ctx, 16, 218, 924, 400);
    // Every other row on a band, so two lines of words are told from the next two.
    for (let i = 0; i < ROWS.length; i += 2) box(ctx, 24, ROW - 13 + i * STEP, 908, STEP - 1, 'rgba(255,255,255,0.07)', null, 0, 8);
    ROWS.forEach(([head], i) => say(ctx, head, 30, ROW + i * STEP, MIN, GREEN, 112, { align: 'left' }));
    if (!eq || eq.id === m.id) return column(ctx, m, 150, 780, 'EQUIPPED NOW', 420);
    column(ctx, m, 150, 388, 'LOOKING AT', 388);
    box(ctx, 543, 232, 2, 374, 'rgba(255,255,255,0.25)', null, 0, 0);
    column(ctx, eq, 550, 382, 'EQUIPPED NOW', 382);
  }

  // ---------------------------------------------------------------- the upgrade and the challenge
  const SX = 952;
  const SW = 312;
  function upgrade(ctx, v, m) {
    const e = v.evo;
    panel(ctx, SX, 218, SW, 188);
    const x = SX + 14;
    const w = SW - 28;
    say(ctx, 'UPGRADE · LEVEL ' + e.level, x, 238, 22, GOLD, w, { align: 'left' });
    if (e.state === 'none') return wrap(ctx, 'You pick an upgrade at level ' + e.level + '. It goes with the first move.', x, 278, 22, '#ffffff', w, 4, { align: 'left' });
    if (e.state === 'pick') return wrap(ctx, '▲ Ready to pick! Choose it in TRAIN.', x, 278, 24, GREEN, w, 4, { align: 'left' });
    say(ctx, e.icon + ' ' + e.name, x, 264, 26, '#ffffff', w, { align: 'left', italic: true });
    const works = e.works || [];
    const on = works.includes(m.id);
    say(ctx, on ? '✓ ON with this move' : '💤 ASLEEP with this move', x, 290, 22, on ? GREEN : PINK, w, { align: 'left' });
    wrap(ctx, e.text, x, 315, MIN, '#ffffff', w, 2, { align: 'left' });
    const names = v.moves.filter((q) => works.includes(q.id)).map((q) => q.name);
    if (names.length) wrap(ctx, 'Works on: ' + names.join(', '), x, 364, MIN, SOFT, w, 2, { align: 'left' });
  }
  function route(ctx, r, y, done) {
    const x = SX + 14;
    wrap(ctx, (done ? '✓ ' : '') + r.text, x, y, MIN, done ? GREEN : '#ffffff', SW - 28, 2, { align: 'left' });
    const k = r.need ? Math.min(1, r.n / r.need) : 0;
    bar(ctx, x, y + 36, SW - 88, 12, done ? 1 : k, done ? GREEN : YELLOW);
    say(ctx, (done ? r.need : Math.min(r.n, r.need)) + ' / ' + r.need, SX + SW - 12, y + 42, MIN, SOFT, 58, { align: 'right' });
  }
  function challenge(ctx, v) {
    const c = v.challenge;
    const legend = v.moves.find((q) => q.kind === 'legend');
    panel(ctx, SX, 412, SW, 206, c.state === 'open' ? CYAN : null);
    const x = SX + 14;
    const w = SW - 28;
    say(ctx, '★ ' + (legend ? legend.name : 'CHALLENGE'), x, 429, 22, GOLD, w, { align: 'left' });
    const word = { locked: 'Opens at level 9. Either one.', open: 'Do EITHER ONE:', banked: '✓ WON! Yours at level 10.', done: '✓ WON! It is yours.' }[c.state] || '';
    say(ctx, word, x, 452, MIN, c.state === 'banked' || c.state === 'done' ? GREEN : '#ffffff', w, { align: 'left', font: SANS });
    route(ctx, c.feat, 474, c.by === 'feat');
    say(ctx, '· OR ·', SX + SW / 2, 536, 22, CYAN, 90);
    route(ctx, c.easy, 556, c.by === 'easy');
  }

  // ---------------------------------------------------------------- the screen
  function equip(v, m) {
    const r = road().equipMove && road().equipMove(v.key, m.id);
    if (r && r.moves) S.extra.powers = r;
    moved('move:' + m.id);
  }
  function items() {
    const v = view();
    if (!v) return [backItem()];
    const m = chosen();
    const out = [backItem()];
    v.moves.forEach((q, i) => {
      const b = spot(i, v.moves.length);
      const pick = () => {
        looking = { key: v.key, id: q.id };
        moved('move:' + q.id, 'menu');
      };
      out.push(item('move:' + q.id, b[0], b[1], b[2], b[3], q.name, pick, { first: q.id === m.id, draw: (ctx, it, hot) => moveCard(ctx, v, q, it, hot) }));
    });
    const can = m.state === 'open';
    out.push(item('try', 16, 628, 330, 80, '▶ TRY IN PRACTICE', () => road().tryMove && road().tryMove(v.key, m.id), { size: 30, fill: '#3d3670' }));
    const label = m.state === 'on' ? '✓ EQUIPPED' : can ? 'EQUIP ▶' : '🔒 LOCKED';
    out.push(main('equip', 934, 628, 330, 80, label, () => equip(v, m), { first: false, off: !can }));
    return out;
  }
  function bg(ctx) {
    const v = view();
    backdrop(ctx);
    if (!v) return say(ctx, 'No powers to show.', 640, 360, 40, SOFT, 900);
    title(ctx, v.n.toUpperCase() + ' · POWERS', 800);
    say(ctx, 'LEVEL ' + v.level, 1264, 44, 32, YELLOW, 220, { align: 'right' });
    const m = chosen();
    detail(ctx, v, m);
    upgrade(ctx, v, m);
    challenge(ctx, v);
    const under = [];
    if (m.note) under.push([m.note, GOLD]);
    if (v.pos === 'gk') under.push(['Keepers do it by themselves. No button to press.', '#ffffff']);
    if (!under.length) under.push([m.state === 'locked' ? 'You can try it before it is yours.' : 'Practice is just for fun: nothing counts.', SOFT]);
    under.slice(0, 2).forEach(([s, color], i, all) => say(ctx, s, 640, 668 + (i - (all.length - 1) / 2) * 30, 22, color, 550, { font: SANS }));
  }
  SCREENS.powers = { items, bg, fresh };

  // ---------------------------------------------------------------- the full-time strip
  // Down the left side: the figures are in the middle, the milestones on the right.
  const HEADS = { challenge: 'CHALLENGE WON', earned: 'NEW MOVE', foil: '✨ FOIL CARD', first: 'FIRST USE', seen: 'NEW DISCOVERY' };
  const ORDER = Object.keys(HEADS);
  function drawNews(ctx, t, news) {
    if (!news || !news.length) return;
    // One card for each move: the biggest thing that happened to it.
    const met = new Set();
    const list = news.slice().sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k)).filter((n) => !n.id || (!met.has(n.id) && met.add(n.id)));
    const calm = FS.PowerArt.silent();
    let y = 180;
    list.slice(0, 3).forEach((n, i) => {
      const k = calm ? 1 : FS.clamp((t - 1.4 - i * 0.35) / 0.25, 0, 1);
      const top = y;
      y += 120;
      if (!k) return;
      ctx.save();
      ctx.globalAlpha = k;
      const x = 12 - (1 - k) * 60;
      box(ctx, x, top, 228, 112, 'rgba(14,12,28,0.95)', n.k === 'seen' || n.k === 'first' ? CYAN : GOLD, 3, 12);
      FS.Render.emoji(ctx, n.icon || '★', x + 24, top + 21, 26);
      say(ctx, HEADS[n.k] || 'NEWS', x + 46, top + 21, MIN, YELLOW, 174, { align: 'left' });
      const l = lines(ctx, n.text || '', MIN, 210, 3);
      l.out.forEach((row, j) => say(ctx, row, x + 10, top + 48 + j * 24, l.size, '#ffffff', 210, { align: 'left', font: SANS }));
      ctx.restore();
    });
    if (list.length > 3 && (calm || t > 2.6)) say(ctx, '+' + (list.length - 3) + ' more in your album', 126, y + 8, MIN, SOFT, 224);
  }

  FS.PowerView = { drawNews };
})();
