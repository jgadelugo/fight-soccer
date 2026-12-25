'use strict';
// Fight Soccer — Road to Legend: the two screens about one player, the card up
// close (profile) and the choice of a new level (train). Loads after careerview.js.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const V = FS.CareerView;
  const { S, SCREENS, item, main, backItem, send, moved, cancel, mine, rays, confetti, backdrop, title } = V.kit;
  const { SANS, MIN, YELLOW, GREEN, RED, PINK, SOFT, LONG, box, panel, say, lines, wrap, shout, bar, along, special } = C;

  // ---------------------------------------------------------------- profile
  // Everybody of your own, in the order the arrows go through them.
  const squad = () => (S.vm && S.vm.team ? [S.vm.team.gk, S.vm.team.captain].concat(S.vm.team.out, S.vm.team.bench) : []);
  const TABS = [['stats', 'NUMBERS'], ['picks', 'UPGRADES'], ['marks', 'MEMORIES'], ['cups', 'TROPHIES']];
  const PER = { stats: 15, picks: 5, marks: 5, cups: 5 };

  function entries(p, tab) {
    if (tab === 'stats') return p.st;
    if (tab === 'picks') return p.picks.map((q) => ({ icon: q.icon, name: 'LEVEL ' + q.level + '  ·  ' + q.name, text: q.text }));
    if (tab === 'marks') return p.marks.map((q) => ({ icon: q.icon, name: q.text, text: q.when }));
    return p.cups.map((c) => ({ icon: c.icon, name: c.name, text: 'Championship' })).concat(p.badges);
  }
  const pages = () => Math.max(1, Math.ceil(entries(S.extra.profile, S.tab).length / PER[S.tab]));

  function flip() {
    S.flip = !S.flip;
    S.page = 0;
    moved('flip', 'card');
  }
  function cardSide(ctx, p, b, hot) {
    const c = p.card;
    if (!S.flip) return C.front(ctx, c, b.x, b.y, b.w, b.h, { kit: mine(), hot, t: S.t });
    const info = [['HOW THEY JOINED', p.how]];
    if (p.since) info.push(['SINCE', p.since]);
    info.push(['NOW', p.active ? 'In your crew.' : 'Not in your crew any more.']);
    C.back(ctx, c, b.x, b.y, b.w, b.h, { kit: mine(), hot, lines: info, t: S.t });
    if (hot) box(ctx, b.x, b.y, b.w, b.h, null, YELLOW, 5);
  }
  function profileItems() {
    const p = S.extra.profile;
    const all = squad();
    const at = all.findIndex((c) => c.key === p.card.key);
    const out = [backItem()];
    out.push(item('card', 16, 86, 360, 524, p.card.n, flip, { draw: (ctx, b, hot) => cardSide(ctx, p, b, hot) }));
    const y = 628;
    const turn = (d) => () => send({ a: 'profile', key: all[(at + d + all.length) % all.length].key });
    if (at >= 0 && all.length > 1) out.push(item('prev', 16, y, 180, 80, '◀ PREV', turn(-1), { size: 32 }), item('nextp', 440, y, 180, 80, 'NEXT ▶', turn(1), { size: 32 }));
    out.push(item('flip', 210, y, 216, 80, '⟲ FLIP', flip, { size: 34, first: true, fill: '#3d3670' }));
    if (S.flip) {
      TABS.forEach(([id, label], i) => {
        const on = S.tab === id;
        const pick = () => {
          S.tab = id;
          S.page = 0;
          moved('tab:' + id, 'menu');
        };
        out.push(item('tab:' + id, 392 + i * 220, 86, 212, 66, label, pick, { size: 28, fill: on ? YELLOW : '#2c2a46', fg: on ? '#111111' : '#ffffff' }));
      });
      const n = pages();
      if (n > 1) {
        const more = () => {
          S.page = (S.page + 1) % n;
          moved('more', 'menu');
        };
        out.push(item('more', 720, y, 250, 80, 'MORE ' + ((S.page % n) + 1) + '/' + n + ' ▶', more, { size: 30 }));
      }
    }
    if (p.card.pending > 0) out.push(main('train', 1004, y, 260, 80, '▲ TRAIN', () => send({ a: 'go', to: 'train', key: p.card.key }), { first: false, fill: GREEN }));
    return out;
  }

  // Every rating: what it is now, and how much of it was trained.
  function ratings(ctx, c) {
    panel(ctx, 392, 86, 380, 524);
    const keys = Object.keys(c.stats);
    const step = keys.length > 3 ? 62 : 82;
    keys.forEach((k, i) => {
      const y = 120 + i * step;
      const v = c.stats[k];
      const was = c.base.stats[k];
      say(ctx, LONG[k] || k.toUpperCase(), 408, y, 26, '#ffffff', 170, { align: 'left' });
      say(ctx, v, 632, y, 40, v >= 90 ? GREEN : v >= 80 ? '#ffffff' : '#ff9d5c', 70, { align: 'right' });
      if (v > was) say(ctx, '+' + (v - was), 638, y, 28, GREEN, 40, { align: 'left' });
      say(ctx, v >= 99 ? 'MAX' : 'base ' + was, 758, y, MIN, v >= 99 ? YELLOW : SOFT, 74, { align: 'right', font: SANS });
      box(ctx, 408, y + 24, 348, 8, '#05040c', null, 0, 4);
      box(ctx, 408, y + 24, (348 * v) / 99, 8, GREEN, null, 0, 4);
      box(ctx, 408, y + 24, (348 * Math.min(was, v)) / 99, 8, '#c9c9d6', null, 0, 4);
    });
    const up = c.ovr - c.base.ovr;
    say(ctx, 'OVERALL ' + c.ovr + (up > 0 ? '  (+' + up + ')' : ''), 582, 466, 36, YELLOW, 350);
    say(ctx, 'LEVEL ' + c.level, 408, 520, 34, '#ffffff', 160, { align: 'left' });
    say(ctx, c.next ? 'XP ' + c.xp + ' / ' + c.next : 'XP ' + c.xp + ' · TOP', 756, 520, 24, c.next ? SOFT : GREEN, 180, { align: 'right' });
    bar(ctx, 408, 548, 348, 20, along(c), c.next ? YELLOW : GREEN);
    if (c.pending > 0) say(ctx, '▲ ' + c.pending + (c.pending > 1 ? ' CHOICES' : ' CHOICE') + ' WAITING', 582, 588, 24, GREEN, 340);
  }
  // What they can do, in words.
  function abilities(ctx, c) {
    panel(ctx, 786, 86, 478, 524);
    const x = 802;
    const w = 446;
    const head = (s, y, color, size) => say(ctx, s, x, y, size || 26, color, w, { align: 'left' });
    const text = (s, y, size, rows, color) => wrap(ctx, s, x, y, size, color || '#ffffff', w, rows, { align: 'left' });
    special(ctx, c, 1025, 116, 30, YELLOW, w);
    let y = text(c.special.tip, 150, 22, 3) + 6;
    if (c.evo.length) {
      head('⚡ EVOLVED: ' + c.evo[0].name, y + 4, GREEN, 24);
      y = text(c.evo[0].tip, y + 32, MIN, 2) + 8;
    } else {
      head('Evolves at level 5', y + 4, SOFT, 22);
      y += 40;
    }
    head('PERK', y + 4, '#5cc8ff', 22);
    y = text(c.perk, y + 30, 22, 2) + 8;
    for (const t of c.traits.slice(0, 3)) {
      head(t.icon + ' ' + t.name, y + 4, '#ffb703', 24);
      y = text(t.tip, y + 32, MIN, 2) + 6;
    }
    if (!c.traits.length) head('First trait at level 3', y + 6, SOFT, 22);
    else if (c.traits.length < 2 && c.level < 7) head('Second trait at level 7', y + 6, SOFT, 22);
  }
  // The other side: what they have done.
  function story(ctx, p) {
    panel(ctx, 392, 164, 872, 446);
    const all = entries(p, S.tab);
    const n = pages();
    const page = all.slice((S.page % n) * PER[S.tab], ((S.page % n) + 1) * PER[S.tab]);
    if (!all.length) {
      const none = { stats: 'No matches yet. Give it time.', picks: 'No upgrades yet. Level 2 is the first.', marks: 'No big moments yet. Go make one.', cups: 'No trophies yet. The road is long.' };
      return wrap(ctx, none[S.tab], 828, 370, 34, SOFT, 700, 3);
    }
    if (S.tab === 'stats') {
      page.forEach((q, i) => {
        const x = 410 + (i % 3) * 284;
        const y = 210 + Math.floor(i / 3) * 86;
        box(ctx, x, y - 34, 268, 76, 'rgba(255,255,255,0.06)', null, 0, 10);
        say(ctx, q.n, x + 134, y - 8, 40, q.n ? '#ffffff' : SOFT, 250);
        say(ctx, q.name.toUpperCase(), x + 134, y + 25, MIN, SOFT, 254);
      });
      return;
    }
    page.forEach((q, i) => {
      const y = 208 + i * 84;
      box(ctx, 406, y - 34, 844, 76, 'rgba(255,255,255,0.06)', null, 0, 10);
      FS.Render.emoji(ctx, q.icon, 444, y + 4, 40);
      say(ctx, q.name, 480, y - 10, 28, '#ffffff', 754, { align: 'left' });
      say(ctx, q.text, 480, y + 22, 22, SOFT, 754, { align: 'left', font: SANS });
    });
  }
  function profileBg(ctx) {
    const p = S.extra.profile;
    backdrop(ctx);
    title(ctx, S.flip ? 'THE STORY SO FAR' : 'PLAYER CARD', 700);
    const all = squad();
    const at = all.findIndex((c) => c.key === p.card.key);
    if (at >= 0) say(ctx, at + 1 + ' / ' + all.length, 1264, 44, 28, SOFT, 200, { align: 'right' });
    if (S.flip) return story(ctx, p);
    ratings(ctx, p.card);
    abilities(ctx, p.card);
  }

  // ---------------------------------------------------------------- train
  const optionBoxes = (n) => {
    const cols = n > 3 ? 2 : 1;
    const rows = Math.ceil(n / cols);
    const h = Math.min(150, Math.floor((456 - (rows - 1) * 14) / rows));
    const w = cols === 2 ? 455 : 924;
    const top = 150 + Math.floor((456 - rows * h - (rows - 1) * 14) / 2);
    return Array.from({ length: n }, (_, i) => [340 + (i % cols) * (w + 14), top + Math.floor(i / cols) * (h + 14), w, h]);
  };
  function option(ctx, o, b, hot) {
    const { x, y, w, h } = b;
    const on = S.sel === o.id;
    const ink = on ? '#111111' : '#ffffff';
    ctx.save();
    box(ctx, x + 4, y + 5, w, h, 'rgba(0,0,0,0.5)');
    if (o.off) ctx.globalAlpha = 0.45;
    box(ctx, x, y, w, h, on ? YELLOW : hot ? '#2e2a52' : '#1c1a32', hot || on ? (on ? '#ffffff' : YELLOW) : 'rgba(255,255,255,0.28)', hot || on ? 6 : 3);
    const nums = o.was !== null && o.was !== undefined;
    const change = o.off && nums ? 'MAX' : nums ? o.was + ' → ' + o.now : '';
    const good = on ? '#111111' : o.off ? YELLOW : GREEN;
    const wide = w > 600;
    FS.Render.emoji(ctx, o.icon, x + 46, y + (wide ? h / 2 : 34), wide ? 52 : 34);
    if (wide) {
      const tx = x + 92;
      const tw = w - 108 - (change ? 260 : 0);
      const rows = o.text ? lines(ctx, o.text, 24, tw, h > 120 ? 3 : 2).out.length : 0;
      const top = y + h / 2 - (36 + rows * 29) / 2 + 16;
      say(ctx, o.name, tx, top, 36, ink, tw, { align: 'left', italic: true });
      if (o.text) wrap(ctx, o.text, tx, top + 34, 24, ink, tw, h > 120 ? 3 : 2, { align: 'left' });
      if (change) say(ctx, change, x + w - 24, y + h / 2 + 2, 56, good, 250, { align: 'right' });
    } else {
      say(ctx, o.name, x + 82, y + 32, 32, ink, w - 96, { align: 'left', italic: true });
      let ty = y + 62;
      if (change) {
        say(ctx, change, x + w / 2, y + 72, 44, good, w - 30);
        ty = y + 110;
      }
      if (o.text) wrap(ctx, o.text, x + w / 2, ty, MIN, ink, w - 24, change ? (h >= 146 ? 2 : 1) : 3);
    }
    ctx.restore();
  }
  function trainItems() {
    const c = S.extra.choice;
    const out = [item('back', 16, 628, 300, 80, 'LATER', () => send({ a: 'later' }), { size: 34, first: !c })];
    if (!c) return out;
    const boxes = optionBoxes(c.options.length);
    c.options.forEach((o, i) => {
      const b = boxes[i];
      const pick = () => {
        S.sel = o.id;
        moved('lock');
      };
      out.push(item('opt:' + o.id, b[0], b[1], b[2], b[3], o.name, pick, { off: !!o.off, first: !S.sel && i === c.options.findIndex((q) => !q.off), draw: (ctx, it, hot) => option(ctx, o, it, hot) }));
    });
    const sel = c.options.find((o) => o.id === S.sel);
    out.push(main('lock', 884, 628, 380, 80, sel ? 'LOCK IT IN ▶' : 'PICK ONE', () => send({ a: 'train', key: S.extra.key, id: S.sel }), { off: !sel, first: !!sel }));
    return out;
  }
  function trainBg(ctx) {
    const c = S.extra.choice;
    const card = S.extra.card;
    const master = !!c && c.kind === 'mastery';
    backdrop(ctx, master ? YELLOW : GREEN);
    rays(ctx, 802, 370, 760, master ? 'rgba(255,210,58,0.13)' : 'rgba(109,252,154,0.07)', S.t);
    C.front(ctx, card, 16, 24, 304, 576, { kit: mine(), hot: true, stats: true, tip: true, quiet: true, edge: master ? YELLOW : GREEN, t: S.t });
    if (!c) return wrap(ctx, 'Nothing to train right now. Play another match.', 802, 340, 34, '#ffffff', 700, 3);
    // Pops in.
    const pop = 1 + Math.max(0, 1 - S.t / 0.4) * 0.35;
    ctx.save();
    ctx.translate(802, 56);
    ctx.scale(pop, pop);
    shout(ctx, master ? 'MASTERY! LEVEL ' + c.level : 'LEVEL ' + c.level + '!', 0, 0, 68, 700);
    ctx.restore();
    say(ctx, c.title, 802, 118, 30, master ? YELLOW : '#ffffff', 900);
    const sel = c.options.find((o) => o.id === S.sel);
    const more = c.left > 0 ? c.left + (c.left > 1 ? ' more choices' : ' more choice') + ' after this' : '';
    say(ctx, sel ? (sel.name + ': sure? It is for good.') : more || 'Tap one. It is for good.', 600, 668, 26, sel ? YELLOW : SOFT, 520, { font: SANS });
    if (master) confetti(ctx, S.t);
  }

  SCREENS.profile = { items: profileItems, bg: profileBg };
  // Back first drops what was picked, then leaves it waiting.
  SCREENS.train = { items: trainItems, bg: trainBg, back: () => (S.sel ? cancel() : send({ a: 'later' })) };
})();
