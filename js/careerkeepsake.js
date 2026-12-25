'use strict';
// Fight Soccer — Road to Legend: how a memory looks, wherever one is shown: as a row in a
// list, as a match ticket held up close, and as a sticker at full time.
// docs/legends/career-passport.md. The words come from js/careerstory.js.
//   K.keep.row(ctx, moment, x, y, w, h, hot)   one memory in a list
//   K.keep.can(moment)      there is something to hold up: its match
//   K.keep.open(moment)     holds it up. The screen's `items` and `over` then come from here:
//   K.keep.on()             one is being held up
//   K.keep.items(self)      its buttons. self: whose profile this is already
//   K.keep.over(ctx)
//   V.drawMilestones(ctx, t, list)   the stickers beside the full-time figures
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const V = FS.CareerView;
  const K = V.kit;
  const { S, item, send, ask, cancel, mine, dim, rivalName } = K;
  const { SANS, LOUD, MIN, YELLOW, GREEN, RED, PINK, SOFT, box, say, wrap, shout, person } = C;

  const TONES = { gold: '#ffd23a', rival: '#ff6b5a', crew: '#6dfc9a', city: '#5cc8ff', plain: '#d59bff' };
  const INK = '#2a1c14';
  const PAPER = '#f4e8cf';
  const tone = (m) => TONES[m.tone] || TONES.plain;
  const when = (m) => [m.day || (m.old ? 'LONG AGO' : ''), m.place].filter(Boolean).join('  ·  ');
  const can = (m) => !!(m && m.match);

  // The card behind a key, when this screen has it.
  function face(key) {
    const team = S.vm && S.vm.team ? [S.vm.team.gk, S.vm.team.captain].concat(S.vm.team.out, S.vm.team.bench) : [];
    const own = team.find((c) => c.key === key);
    if (own) return own;
    const p = S.extra.passport && S.extra.passport.people.find((q) => q.key === key);
    const shown = S.extra.profile && S.extra.profile.card;
    return p ? p.card : shown && shown.key === key ? shown : null;
  }

  // What they did in it comes first; a wide row has space for who decided the match.
  const words = (m, w) => (m.role ? m.role + '. ' : '') + m.text + (can(m) && !m.role && w > 1000 && m.match.lines[0] ? ' ' + m.match.lines[0] : '');
  function row(ctx, m, x, y, w, h, hot) {
    const color = tone(m);
    box(ctx, x, y, w, h, hot ? '#34305a' : '#1c1a32', hot ? YELLOW : 'rgba(255,255,255,0.14)', hot ? 4 : 2, 12);
    box(ctx, x, y, 10, h, color, null, 0, 5);
    const mid = y + h / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(x + 54, mid, Math.min(34, h / 2 - 6), 0, FS.TAU);
    ctx.fill();
    FS.Render.emoji(ctx, m.icon, x + 54, mid, Math.min(40, h - 26));
    const right = can(m) ? 44 : 16;
    const side = Math.min(270, w * 0.3);
    const wide = w - 104 - side - right - 14;
    say(ctx, m.title, x + 102, mid - h * 0.2, Math.min(30, h * 0.36), color, wide, { align: 'left', italic: true });
    say(ctx, words(m, w), x + 102, mid + h * 0.21, Math.max(MIN, Math.min(24, h * 0.27)), '#ffffff', wide, { align: 'left', font: SANS });
    say(ctx, m.day || (m.old ? 'LONG AGO' : ''), x + w - right, mid - h * 0.2, 22, SOFT, side, { align: 'right' });
    say(ctx, m.place, x + w - right, mid + h * 0.21, MIN, SOFT, side, { align: 'right', font: SANS });
    if (can(m)) say(ctx, '▸', x + w - 22, mid, 30, hot ? YELLOW : '#ffffff', 30);
  }

  // ---------------------------------------------------------------- the ticket
  const held = () => (S.pick && S.pick.keep) || null;
  const X = 170;
  const Y = 44;
  const W = 940;
  const H = 632;
  function chip(ctx, b, who, hot, off) {
    const c = face(who.key);
    box(ctx, b.x, b.y, b.w, b.h, off ? 'rgba(42,28,20,0.1)' : '#ffffff', hot ? '#d4202a' : INK, hot ? 5 : 2, 12);
    if (c) person(ctx, c, b.x + 38, b.y + b.h - 8, 0.72, mine(), 'idle', S.t + c.num);
    say(ctx, who.name.toUpperCase(), b.x + (c ? 74 : 16), b.y + b.h / 2 + 1, 26, INK, b.w - (c ? 86 : 32), { align: 'left' });
  }
  function items(self) {
    const m = held();
    if (!m) return [];
    const cast = m.match ? m.match.cast.slice(0, 4) : [];
    const w = 214;
    const from = 640 - (cast.length * (w + 10) - 10) / 2;
    const out = cast.map((who, i) => item('who:' + who.key, from + i * (w + 10), 492, w, 82, who.name, () => send({ a: 'profile', key: who.key }), { off: who.key === self, draw: (ctx, b, hot) => chip(ctx, b, who, hot, b.off) }));
    out.push(item('close', 520, 592, 240, 68, 'CLOSE', cancel, { first: true, size: 30 }));
    return out;
  }
  // Holes punched out of both ends, and the line you tear along.
  function paper(ctx, color) {
    box(ctx, X + 8, Y + 10, W, H, 'rgba(0,0,0,0.5)', null, 0, 18);
    box(ctx, X, Y, W, H, PAPER, INK, 4, 18);
    box(ctx, X + 4, Y + 4, W - 8, 78, color, null, 0, 14);
    ctx.fillStyle = '#0a0814';
    for (const x of [X, X + W]) {
      ctx.beginPath();
      ctx.arc(x, 478, 15, 0, FS.TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(42,28,20,0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(X + 24, 478);
    ctx.lineTo(X + W - 24, 478);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function over(ctx) {
    const m = held();
    if (!m) return;
    dim(ctx, 0.82);
    paper(ctx, tone(m));
    FS.Render.emoji(ctx, m.icon, X + 52, Y + 44, 48);
    say(ctx, m.title, X + 96, Y + 45, 42, '#111111', 500, { align: 'left', italic: true });
    say(ctx, when(m), X + W - 24, Y + 45, 24, '#111111', 310, { align: 'right' });
    const q = m.match;
    const mid = X + W / 2;
    if (!q) return void wrap(ctx, m.text, mid, 300, 32, INK, W - 120, 4);
    const [us, them] = [mine(), (q.foe || 'THEM').toUpperCase()];
    const name = (S.vm && S.vm.origin ? S.vm.origin.name : 'YOU').toUpperCase();
    say(ctx, name, mid - 130, 190, 40, INK, 300, { align: 'right', italic: true });
    say(ctx, them, mid + 130, 190, 40, INK, 300, { align: 'left', italic: true });
    box(ctx, mid - 108, 144, 216, 88, q.won ? '#1f7a4c' : '#a3282f', INK, 4, 12);
    say(ctx, q.score.join(' - '), mid, 190, 62, '#ffffff', 196);
    say(ctx, [q.title.toUpperCase() === them ? '' : q.title, q.pens ? 'PENALTIES ' + q.pens.join('-') : '', q.replay ? 'A REPLAY' : ''].filter(Boolean).join('  ·  '), mid, 256, 24, INK, W - 80);
    // What happened on the left, who scored on the right.
    const goals = q.goals.slice(0, 5);
    const has = goals.length > 0;
    const wide = has ? 470 : W - 80;
    const at = has ? X + 40 : mid;
    const side = { align: has ? 'left' : 'center' };
    let y = 304;
    if (!has && !q.lines.length) y = wrap(ctx, 'Nobody wrote down who scored. It was before the Passport.', at, y + 40, 28, INK, wide, 2, side) + 10;
    for (const l of q.lines.slice(0, 3)) y = wrap(ctx, l, at, y, 25, INK, wide, 2, side) + 5;
    const extra = m.also.concat(q.tags).filter((a, i, all) => all.findIndex((b) => b.text.toUpperCase() === a.text.toUpperCase()) === i && a.text.toUpperCase() !== m.title);
    for (const a of extra.slice(0, Math.max(0, Math.floor((470 - y) / 30)))) {
      say(ctx, a.icon + ' ' + a.text, at, y, 22, '#8a1c22', wide, side);
      y += 30;
    }
    if (has) {
      say(ctx, 'YOUR GOALS', X + 560, 302, 22, '#8a1c22', 340, { align: 'left' });
      goals.forEach((g, i) => say(ctx, '⚽ ' + g.name + (g.assist ? '  (from ' + g.assist + ')' : ''), X + 560, 334 + i * 29, 22, INK, 346, { align: 'left', font: SANS }));
      if (q.goals.length > 5) say(ctx, 'and ' + (q.goals.length - 5) + ' more', X + W - 34, 302, MIN, INK, 130, { align: 'right', font: SANS });
    }
    if (us) box(ctx, X + 24, 270, W - 48, 3, 'rgba(42,28,20,0.25)', null, 0, 1);
  }

  K.keep = { TONES, INK, PAPER, tone, when, can, face, row, items, over, on: () => !!held(), open: (m) => ask({ keep: m }) };

  // ---------------------------------------------------------------- full time
  // Stickers in the empty strip right of the figures: they never cover a button or a
  // number, and there are two at most. t: the seconds since full time.
  const slapped = new WeakSet();
  V.drawMilestones = function (ctx, t, list) {
    (list || []).slice(0, 2).forEach((m, i) => {
      const at = 0.9 + i * 0.7;
      if (t < at) return;
      if (t < at + 1 && !slapped.has(m)) {
        slapped.add(m);
        if (FS.Audio) FS.Audio.sfx(i ? 'card' : 'star');
      }
      const k = FS.clamp((t - at) / 0.22, 0, 1);
      ctx.save();
      ctx.translate(1157, 262 + i * 204);
      ctx.rotate(i ? 0.035 : -0.035);
      ctx.scale(1.6 - 0.6 * k, 1.6 - 0.6 * k);
      ctx.globalAlpha = k;
      box(ctx, -109, -90, 226, 190, 'rgba(0,0,0,0.5)', null, 0, 16);
      box(ctx, -113, -94, 226, 190, PAPER, '#ffffff', 5, 16);
      box(ctx, -106, -87, 212, 176, null, i ? '#7a3ff2' : '#d4202a', 3, 12);
      FS.Render.emoji(ctx, m.icon, 0, -61, 40);
      const rows = wrap(ctx, m.title, 0, -20, 27, INK, 196, 2, { font: LOUD });
      wrap(ctx, m.text, 0, Math.max(rows, 16) + 1, MIN, INK, 196, 2);
      ctx.restore();
    });
  };
})();
