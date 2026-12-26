'use strict';
// Fight Soccer — Rookie careers: the screen where a nickname is chosen (SCREENS.titles). His
// card on the left, every nickname he has or can still get on the right, each with what it
// takes and how far he is. It draws extra.titles (c.titles) and extra.card, never the save,
// and sends { a: 'title', key, id }, id null for none. docs/legends/wave-3b-interface.md
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const { S, SCREENS, item, backItem, send, moved, mine, backdrop, title } = FS.CareerView.kit;
  const { SANS, MIN, YELLOW, GREEN, SOFT, box, panel, say, wrap, bar } = C;
  const GOLD = '#ffd23a';

  const data = () => S.extra.titles || null;
  const worn = (v) => v.list.find((q) => q.id === v.worn) || null;

  const COLS = 2;
  const W = 452;
  const H = 149;
  const spot = (i) => [348 + (i % COLS) * (W + 12), 84 + Math.floor(i / COLS) * (H + 10), W, H];

  // A shut padlock, drawn: it must read without its colour.
  function lock(ctx, x, y) {
    ctx.strokeStyle = SOFT;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y - 4, 7, Math.PI, 0);
    ctx.stroke();
    box(ctx, x - 11, y - 3, 22, 17, SOFT, null, 0, 4);
    box(ctx, x - 2, y + 1, 4, 8, '#15132a', null, 0, 2);
  }
  // A round medal with the nickname's picture. Locked ones are faint and padlocked.
  function medal(ctx, q, x, y, r) {
    const open = q.state !== 'locked';
    ctx.fillStyle = open ? GOLD : '#2a2746';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, FS.TAU);
    ctx.fill();
    ctx.strokeStyle = open ? '#8a5f00' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 3;
    ctx.setLineDash(open ? [] : [6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.globalAlpha = open ? 1 : 0.55;
    FS.Render.emoji(ctx, q.icon, x, y + 1, r * 1.15);
    ctx.restore();
    if (!open) lock(ctx, x + r - 5, y + r - 9);
  }

  // What the chip in the corner says: a sign and a word for each way it can stand.
  const CHIP = { on: ['★ WEARING', GOLD, '#111111'], open: ['WEAR ▶', GREEN, '#06210f'], locked: ['LOCKED', '#2a2746', SOFT] };
  function under(q) {
    if (q.state !== 'locked') return q.got ? '✓ Earned in this career.' : '✓ Earned in another career.';
    return q.since;
  }
  function tile(ctx, q, b, hot) {
    const { x, y, w, h } = b;
    const on = q.state === 'on';
    const locked = q.state === 'locked';
    box(ctx, x + 4, y + 5, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, on ? '#4a3d10' : hot ? '#2e2a52' : locked ? '#15132a' : '#1f2b38', hot ? YELLOW : on ? GOLD : locked ? 'rgba(255,255,255,0.16)' : GREEN, hot || on ? 5 : 2);
    medal(ctx, q, x + 50, y + 46, 34);
    const tx = x + 100;
    say(ctx, q.name, tx, y + 24, 29, locked ? '#d9d4f5' : '#ffffff', w - 112, { align: 'left', italic: true });
    wrap(ctx, q.text, tx, y + 52, MIN, locked ? SOFT : '#ffffff', w - 108, 2, { align: 'left' });
    // How far, in a bar and in numbers.
    const n = Math.min(q.n, q.need);
    bar(ctx, x + 16, y + 100, 186, 16, n / q.need, locked ? YELLOW : GREEN);
    say(ctx, n + ' / ' + q.need, x + 250, y + 109, 24, '#ffffff', 86);
    const [word, fill, fg] = CHIP[q.state];
    box(ctx, x + w - 148, y + 92, 136, 34, fill, locked ? 'rgba(255,255,255,0.3)' : '#111111', 2, 9);
    say(ctx, (locked ? '🔒 ' : '') + word, x + w - 80, y + 110, 22, fg, 128);
    const note = under(q);
    if (note) say(ctx, note, x + 16, y + h - 13, MIN, locked ? SOFT : GREEN, w - 32, { align: 'left', font: SANS });
  }

  function noneTile(ctx, v, b, hot) {
    const on = !v.worn;
    box(ctx, b.x + 4, b.y + 5, b.w, b.h, 'rgba(0,0,0,0.5)');
    box(ctx, b.x, b.y, b.w, b.h, on ? '#4a3d10' : '#2c2a46', hot ? YELLOW : on ? GOLD : '#111111', hot || on ? 5 : 4);
    say(ctx, on ? '✓ NO NICKNAME' : 'NO NICKNAME', b.x + b.w / 2, b.y + b.h / 2 + 1, 30, '#ffffff', b.w - 24, { italic: true });
  }

  function items() {
    const v = data();
    const out = [backItem()];
    if (!v) return out;
    const wear = (id) => {
      S.focus = id ? 'title:' + id : 'none';
      send({ a: 'title', key: v.key, id });
    };
    v.list.forEach((q, i) => {
      const b = spot(i);
      // Locked ones can be looked at with the keys; pressing one only shows which it is.
      const act = q.state === 'locked' ? () => moved('title:' + q.id, 'menu') : () => wear(q.id);
      out.push(item('title:' + q.id, b[0], b[1], b[2], b[3], q.name, act, { first: q.state === 'on' || (!v.worn && q.state === 'open'), draw: (ctx, it, hot) => tile(ctx, q, it, hot) }));
    });
    out.push(item('none', 16, 632, 316, 76, 'NO NICKNAME', () => wear(null), { draw: (ctx, it, hot) => noneTile(ctx, v, it, hot) }));
    return out;
  }

  // The name as it is said: under the card, on a plate.
  function plate(ctx, v) {
    const q = worn(v);
    box(ctx, 16, 528, 316, 92, q ? '#4a3d10' : 'rgba(14,12,28,0.93)', q ? GOLD : 'rgba(255,255,255,0.2)', q ? 4 : 2, 16);
    say(ctx, v.name.toUpperCase(), 174, 552, 24, q ? '#ffffff' : SOFT, 296);
    say(ctx, q ? q.icon + ' ' + q.name : 'Just the name today', 174, 590, q ? 32 : 26, q ? YELLOW : '#ffffff', 296, { italic: true });
  }

  function bg(ctx) {
    const v = data();
    backdrop(ctx);
    title(ctx, 'NICKNAMES', 360);
    if (!v) return say(ctx, 'No nicknames here.', 640, 360, 40, SOFT, 900);
    const c = S.extra.card;
    if (c) C.front(ctx, c, 16, 86, 316, 430, { kit: mine(), quiet: true, t: S.t });
    plate(ctx, v);
    const got = v.list.filter((q) => q.state !== 'locked').length;
    say(ctx, got + ' of ' + v.list.length + ' yours', 1264, 44, 32, got ? YELLOW : SOFT, 300, { align: 'right' });
    say(ctx, got ? 'Tap one to wear it. It is just for show.' : 'Play on and one will be yours.', 880, 44, MIN, '#ffffff', 420, { align: 'right', font: SANS });
    // Fewer than a full page: the space under them says why.
    const rows = Math.ceil(v.list.length / COLS);
    if (rows < 4) {
      const y = 84 + rows * (H + 10);
      panel(ctx, 348, y + 6, 916, 706 - y - 6);
      say(ctx, 'Every nickname is earned on the pitch.', 806, y + 6 + (700 - y) / 2 - 16, 30, '#ffffff', 860, { italic: true });
      say(ctx, 'Only the ones this player can get are shown.', 806, y + 6 + (700 - y) / 2 + 24, 22, SOFT, 860, { font: SANS });
    }
  }
  SCREENS.titles = { items, bg };
})();
