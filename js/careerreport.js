'use strict';
// Fight Soccer — Road to Legend: what a chapter's match did for the career: XP, levels,
// achievements, the rivalry and what is waiting. Loads after careerrivalry.js.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const V = FS.CareerView;
  const K = V.kit;
  const { SANS, YELLOW, GREEN, RED, PINK, SOFT, box, panel, say, lines, wrap, shout, bar, person } = C;
  const { S, SCREENS, item, main, send, moved, mine, rivalName, rays, confetti, backdrop, scoreOf, FILLED, fillAt, climb } = K;
  const R = () => FS.Render;

  const next = () => send({ a: 'next' });
  const data = () => S.extra.report || { gains: [] };
  // Somebody who has been here before gets the end of it at once.
  const still = () => !!S.extra.seen || S.skip;
  const time = () => (still() ? 99 : S.t);
  const flourish = (o) => !!o.cleared && !o.replay;
  const place = () => (S.vm && S.vm.chapter ? S.vm.chapter.place.toUpperCase() : 'THE CHAPTER');

  // ---------------------------------------------------------------- the four who played
  const boxAt = (i) => [16 + i * 315, 86, 303, 378];
  // What the card lists under the bar: new achievements first, then the small feats.
  // With neither, where the XP came from.
  function feats(g) {
    const out = (g.badges || []).map((b) => ({ icon: b.icon, text: b.name, color: YELLOW, big: true }));
    for (const m of g.marks || []) out.push({ icon: m.icon, text: m.text, color: '#ffffff' });
    return out;
  }
  function player(ctx, g, b, hot, i) {
    const { x, y, w, h } = b;
    const c = g.card;
    const t = time();
    const now = climb(g, fillAt(t));
    const up = g.up && now.level > g.before.level;
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, up ? '#3a3110' : '#1c1a32', hot ? YELLOW : up ? YELLOW : 'rgba(255,255,255,0.22)', hot ? 5 : up ? 3 : 2);
    say(ctx, c.n.toUpperCase(), x + w / 2, y + 28, 32, '#ffffff', w - 20, { italic: true });
    person(ctx, c, x + 68, y + 166, 1.2, mine(), up ? 'cheer' : 'idle', S.t + i);
    const rx = x + 208;
    say(ctx, data().replay ? 'NO XP' : '+' + g.gained + ' XP', rx, y + 80, 40, data().replay ? SOFT : GREEN, 164, { italic: true });
    if (up) {
      // Pops up big and settles.
      const pop = 1 + Math.max(0, 1 - (t - FILLED * 0.7) / 0.35) * 0.18;
      ctx.save();
      ctx.translate(rx, y + 138);
      ctx.scale(pop, pop);
      box(ctx, -78, -30, 156, 62, YELLOW, '#111111', 3, 10);
      say(ctx, 'LEVEL UP!', 0, -13, 24, '#111111', 148);
      say(ctx, 'LEVEL ' + now.level, 0, 14, 28, '#111111', 148);
      ctx.restore();
    } else if (!c.rookie) say(ctx, 'LEVEL ' + now.level, rx, y + 138, 30, '#ffffff', 164);
    bar(ctx, x + 14, y + 180, w - 28, 16, now.f, c.next ? YELLOW : GREEN);
    // A Rookie's rank, under the bar, and what the match really added.
    if (c.rookie) {
      FS.CareerRank.chip(ctx, now.level, x + 14, y + 216, { w: w - 28, h: 30, r: 8, size: 22, level: true, align: 'left' });
      K.row(ctx, K.grown(g), x + w / 2, y + 248, 22, w - 24);
    }

    const badges = (g.badges || []).length;
    const list = feats(g);
    let top = y + (c.rookie ? 280 : 224);
    if (badges) {
      say(ctx, badges > 1 ? 'NEW ACHIEVEMENTS!' : 'NEW ACHIEVEMENT!', x + w / 2, top - 4, 22, '#19e6ff', w - 20);
      top += 34;
    }
    if (!list.length) {
      // How far the next level is, so that a quiet match still says something.
      const to = c.next ? Math.max(0, c.next - c.xp) + ' XP TO LEVEL ' + (c.level + 1) : 'TOP LEVEL!';
      say(ctx, to, x + w / 2, y + h - 28, 26, c.next ? '#19e6ff' : YELLOW, w - 24);
      (g.parts || []).slice(0, 3).forEach((p, k) => {
        say(ctx, p.text, x + 20, top + k * 34, 22, SOFT, w - 100, { align: 'left', font: SANS });
        say(ctx, '+' + p.n, x + w - 20, top + k * 34, 24, GREEN, 60, { align: 'right' });
      });
      return;
    }
    // A long feat takes two lines. What does not fit is counted at the end.
    const rows = list.map((f) => (f.big ? null : lines(ctx, f.text, 22, w - 62, 2)));
    const tall = rows.map((l) => (l && l.out.length > 1 ? 52 : 36));
    const end = y + h - 12;
    let shown = 0;
    for (let cy = top; shown < list.length && cy + tall[shown] - 18 <= end - (shown < list.length - 1 ? 34 : 0); shown++) cy += tall[shown];
    let cy = top;
    list.slice(0, shown).forEach((f, k) => {
      const mid = cy + (tall[k] - 36) / 2;
      R().emoji(ctx, f.icon, x + 28, mid, 26);
      if (f.big) say(ctx, f.text, x + 50, mid, 26, f.color, w - 62, { align: 'left' });
      else rows[k].out.forEach((row, n) => say(ctx, row, x + 50, cy + n * 22, rows[k].size, f.color, w - 62, { align: 'left', font: SANS }));
      cy += tall[k];
    });
    if (list.length > shown) say(ctx, '+ ' + (list.length - shown) + ' more', x + w / 2, cy, 22, SOFT, w - 20);
    // One achievement alone has room to say what it was for.
    else if (badges === 1 && list.length === 1) wrap(ctx, g.badges[0].text, x + w / 2, top + 42, 22, SOFT, w - 28, 2);
  }

  // ---------------------------------------------------------------- the rival
  function rivalSide(ctx, o) {
    const f = o.rivalry;
    const rec = o.record || { w: 0, l: 0 };
    const tally = 'YOU ' + rec.w + ' - ' + rec.l + ' THEM';
    panel(ctx, 16, 478, 792, 138, f ? RED : undefined);
    if (!f) {
      const rival = S.vm && S.vm.rival;
      if (rival) person(ctx, rival.captain, 72, 604, 1.05, rival.origin.kit, 'idle', S.t);
      say(ctx, 'AGAINST ' + rivalName().toUpperCase(), 138, 506, 28, RED, 360, { align: 'left', italic: true });
      say(ctx, tally, 786, 510, 36, '#ffffff', 280, { align: 'right' });
      wrap(ctx, o.replay ? 'A replay is for fun. It does not count against them.' : 'Nothing new between you two this time.', 138, 556, 22, SOFT, 640, 2, { align: 'left' });
      return;
    }
    const step = C.HEAT()[f.level.n];
    const d = f.after - f.before;
    say(ctx, step.icon + ' ' + step.name, 34, 504, 30, step.color, 230, { align: 'left', italic: true });
    say(ctx, 'HEAT ' + f.before + ' → ' + f.after + (d ? (d > 0 ? '  ▲' : '  ▼') : ''), 410, 504, 28, d > 0 ? '#ffa23a' : '#8ec5ff', 250);
    say(ctx, tally, 790, 504, 30, '#ffffff', 240, { align: 'right' });
    // The bar runs from where it was to where it is, with a notch at where it was.
    const k = fillAt(time());
    bar(ctx, 34, 524, 756, 14, FS.lerp(f.before, f.after, k) / 100, step.color);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(36 + FS.clamp(f.before / 100, 0, 1) * 750, 521, 3, 20);
    const tags = (f.tags || []).slice(0, 3).map((q) => q.icon + ' ' + q.text).join('     ');
    say(ctx, tags || f.level.text, 410, 560, 24, tags ? '#ffd7a8' : SOFT, 752, { font: SANS });
    const news = [];
    if (f.signed) news.push(['✍ ' + f.signed.n.toUpperCase() + ' JOINS YOU!', GREEN]);
    if (f.theirs) news.push(['THEY SIGNED ' + f.theirs.n.toUpperCase() + '!', PINK]);
    if (!news.length && o.tactic) news.push(o.won ? ['🧠 YOU BEAT THEIR PLAN!', GREEN] : ['🧠 THIS TIME THEIR PLAN WORKED', PINK]);
    if (!news.length) news.push(o.challenge ? ['⚔ ' + o.challenge.title, '#ffa23a'] : ['Win or lose, they will remember it.', SOFT]);
    news.forEach((n, i) => say(ctx, n[0], 34 + (756 / news.length) * (i + 0.5), 595, 28, n[1], 756 / news.length - 20, { italic: true }));
  }

  // ---------------------------------------------------------------- where you stand
  function roadSide(ctx) {
    const ch = (S.vm && S.vm.chapter) || {};
    panel(ctx, 820, 478, 444, 138);
    const mid = 1042;
    say(ctx, place() + (ch.of > 0 ? '  ·  ' + ch.done + ' OF ' + ch.of : ''), mid, 504, 26, '#ffffff', 420, { italic: true });
    const left = ch.stars ? ch.stars.max - ch.stars.got : 0;
    if (ch.stars) say(ctx, '★ ' + ch.stars.got + ' / ' + ch.stars.max + ' STARS', mid, 546, 38, YELLOW, 420);
    const under = ch.next ? 'NEXT: ' + ch.next : left > 0 ? left + (left === 1 ? ' STAR' : ' STARS') + ' STILL TO GET' : ch.stars ? 'YOU GOT EVERY STAR!' : 'ON WE GO.';
    say(ctx, under, mid, 590, 24, ch.next ? SOFT : GREEN, 420);
  }

  // ---------------------------------------------------------------- the screen
  function items() {
    const o = data();
    const out = (o.gains || []).slice(0, 4).map((g, i) => {
      const b = boxAt(i);
      return item('player:' + g.card.key, b[0], b[1], b[2], b[3], g.card.n, () => send({ a: 'profile', key: g.card.key }), { draw: (ctx, it, hot) => player(ctx, g, it, hot, i) });
    });
    const y = 628;
    const packs = (S.vm && S.vm.packs) || 0;
    if (packs) out.push(item('packs', 16, y, 300, 80, packs > 1 ? '🎁 OPEN ' + packs + ' PACKS' : '🎁 OPEN PACK', () => send({ a: 'go', to: packs > 1 ? 'packs' : 'pack' }), { size: 34, fill: '#7a3ff2' }));
    if (o.challenge) out.push(item('rivalry', packs ? 328 : 16, y, 330, 80, '⚔ NEW CHALLENGE ▶', () => send({ a: 'go', to: 'rivalry' }), { size: 32, fill: '#a3282f' }));
    out.push(main('next', 944, y, 320, 80, 'CONTINUE ▶', next));
    return out;
  }
  function bg(ctx) {
    const o = data();
    const big = flourish(o);
    backdrop(ctx, big ? YELLOW : undefined);
    if (big) {
      rays(ctx, 640, 270, 760, 'rgba(255,230,0,0.11)', S.t);
      R().emoji(ctx, '🏆', 150, 42, 56);
      R().emoji(ctx, '🏆', 1130, 42, 56);
      shout(ctx, place() + ' IS YOURS!', 640, 42, 56, 880);
    } else {
      shout(ctx, 'AFTER THE MATCH', 24, 42, 46, 600, { align: 'left' });
      const word = o.replay ? 'A REPLAY' : (o.won ? 'YOU WON' : 'YOU LOST') + (o.score ? '  ' + scoreOf(o) : '');
      say(ctx, word, 1256, 44, 40, o.replay ? SOFT : o.won ? GREEN : PINK, 520, { align: 'right', italic: true });
    }
    rivalSide(ctx, o);
    roadSide(ctx);
    if (S.vm && S.vm.training && S.vm.training.length) {
      say(ctx, '▲ TRAINING IS NEXT!', 800, 652, 28, GREEN, 270, { italic: true });
      say(ctx, 'Press CONTINUE.', 800, 686, 22, '#ffffff', 270, { font: SANS });
    }
  }
  const top = (ctx) => flourish(data()) && confetti(ctx, S.t);

  SCREENS.report = {
    items,
    bg,
    top,
    back: next,
    busy: () => !still() && S.t < FILLED,
    skip() {
      S.skip = true;
      moved('', 'menu');
    },
    sounds(beat) {
      if (still()) return;
      const o = data();
      if ((o.gains || []).some((g) => g.up)) beat('up', FILLED * 0.7, 'star');
      if (flourish(o)) beat('cup', 0.2, 'full');
    },
  };
})();
