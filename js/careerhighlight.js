'use strict';
// Fight Soccer — Rookie careers: the one highlight on the full-time screen, and what grew in
// training. docs/legends/wave-3b-interface.md
//   V.drawShow(ctx, t, show, o)     the highlight down the left side, everything else down the
//                                   right. o: { won, replay, milestones, powers, chem, kit?, own? }
//                                   own: a chapter with results of its own, which has nowhere
//                                   else to let the one you passed over speak
//   V.skipShow()                    true when it ended a celebration that was still going
//   V.drawGrown(ctx, t, show, box)  the same highlight for training, in a box of its own
// It is all over after DUR seconds and what stays stands still. It keeps to the sides, so the
// score, the players, the rewards and the buttons are never under it. Looks only: nothing here
// is random, and it asks for no press.
(function () {
  const FS = window.FS;
  const V = FS.CareerView;
  const C = FS.CareerCards;
  const { SANS, MIN, YELLOW, GREEN, SOFT, box, say, lines, person } = C;
  const TAU = Math.PI * 2;

  const DUR = 1.2;
  const LEFT = [6, 8, 240, 678];
  const RIGHT = [1034, 8, 240, 678];
  const GOLD = '#ffd23a';
  const PAPER = '#f4e8cf';
  const INK = '#2a1c14';

  const clamp = (v) => FS.clamp(v, 0, 1);
  // 0 to 1 while T goes from a to b.
  const step = (T, a, b) => clamp((T - a) / (b - a));
  // Comes in too big and settles.
  const slam = (k) => 1 + (1 - k) * (1 - k) * 0.9;
  const still = () => !!(FS.PowerArt && FS.PowerArt.silent());
  const Rank = () => FS.CareerRank;

  // ---------------------------------------------------------------- the clock
  const over = new WeakSet(); // celebrations somebody pressed past
  const sounded = new WeakSet();
  let last = null; // what was drawn last, and when
  // Where the celebration has got to, never past its end.
  function clock(show, t) {
    last = { show, t };
    return still() || over.has(show) ? DUR : Math.min(Math.max(0, t || 0), DUR);
  }
  V.skipShow = () => {
    if (!last || still() || over.has(last.show) || last.t >= DUR) return false;
    over.add(last.show);
    return true;
  };
  const SOUND = { champ: 'full', legend: 'full', promo: 'star', first: 'card', title: 'card', star: 'star' };
  function sound(show, t) {
    if (!show.main || sounded.has(show) || t < 0.3 || t > DUR) return;
    sounded.add(show);
    if (FS.Audio) FS.Audio.sfx(SOUND[show.main.k] || 'star');
  }

  // ---------------------------------------------------------------- shapes
  function star(ctx, x, y, r, inner, points, color, turn) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = (turn || 0) - Math.PI / 2 + (i * Math.PI) / points;
      const d = i % 2 ? r * inner : r;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function rays(ctx, x, y, r, n, color, turn) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = (turn || 0) + (i * TAU) / n;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a + 2.6 / n) * r, y + Math.sin(a + 2.6 / n) * r);
    }
    ctx.fill();
  }
  function disc(ctx, x, y, r, fill, edge, lw) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  // Glints thrown out from a point, gone by the end.
  function burst(ctx, x, y, k, reach, color) {
    if (k <= 0 || k >= 1) return;
    ctx.save();
    ctx.globalAlpha = 1 - k * k;
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996;
      const d = (0.25 + 0.75 * k) * reach * (0.6 + 0.1 * ((i * 7) % 5));
      Rank().glint(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, 5 + ((i * 3) % 4) * 3, i % 3 ? color : '#ffffff');
    }
    ctx.restore();
  }
  const CONFETTI = ['#ffe600', '#19e6ff', '#6dfc9a', '#ff7ad9', '#ff6b5a'];
  // Falls, and comes to rest where it is to stay.
  function confetti(ctx, x, y, w, h, T) {
    const k = step(T, 0.1, DUR);
    const fall = 1 - (1 - k) * (1 - k);
    for (let i = 0; i < 40; i++) {
      const cx = x + 8 + ((i * 97) % (w - 16));
      const end = y + 14 + ((i * 61) % (h - 28));
      ctx.save();
      ctx.translate(cx + Math.sin(i + k * 6) * 8 * (1 - k), end - (1 - fall) * (h * 0.8 + (i % 5) * 20));
      ctx.rotate(i + k * 7);
      ctx.fillStyle = CONFETTI[i % CONFETTI.length];
      ctx.fillRect(-5, -3, 10, 5);
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------- him
  // feet at x, y. The pose is the one that goes with what he says.
  function him(ctx, e, x, y, sc, kit, T, pose) {
    person(ctx, e.card, x, y, sc, kit, pose || (e.cue && e.cue.pose) || 'cheer', T);
  }
  const scaleFor = (h) => FS.clamp((h - 44) / 100, 0.8, 2.4);
  // What a stage is painted on.
  function floor(ctx, x, y, w, h, top, bottom) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    box(ctx, x, y, w, h, g, null, 0, 14);
  }
  function clipped(ctx, x, y, w, h, draw) {
    ctx.save();
    FS.Render.rr(ctx, x, y, w, h, 14);
    ctx.clip();
    draw();
    ctx.restore();
  }

  // ---------------------------------------------------------------- the six stages
  // Each draws its own picture in x, y, w, h. T: 0 to DUR, where it stops.
  const STAGE = {
    champ(ctx, e, x, y, w, h, T, kit) {
      const cx = x + w / 2;
      floor(ctx, x, y, w, h, '#5a3d05', '#1c1230');
      clipped(ctx, x, y, w, h, () => {
        rays(ctx, cx, y + 70, h, 12, 'rgba(255,214,60,0.2)', T * 0.7);
        him(ctx, e, cx, y + h - 12, scaleFor(h - 90), kit, T);
        confetti(ctx, x, y, w, h, T);
        const k = step(T, 0.15, 0.55);
        const drop = (1 - k) * -90 - Math.sin(step(T, 0.55, 0.85) * Math.PI) * 14;
        ctx.save();
        ctx.translate(cx, y + 58 + drop);
        ctx.scale(slam(k), slam(k));
        FS.Render.emoji(ctx, '🏆', 0, 0, 92);
        ctx.restore();
        burst(ctx, cx, y + 62, step(T, 0.5, 1.15), 120, GOLD);
      });
      box(ctx, x, y, w, h, null, GOLD, 4, 14);
    },
    legend(ctx, e, x, y, w, h, T, kit) {
      const cx = x + w / 2;
      const color = C.accent(e.card);
      const icon = y + 62;
      floor(ctx, x, y, w, h, '#2a0f4e', '#07040f');
      clipped(ctx, x, y, w, h, () => {
        rays(ctx, cx, icon, h, 14, color + '30', -T * 0.8);
        him(ctx, e, cx, y + h - 12, scaleFor(h - 92), kit, T);
        const k = step(T, 0.2, 0.6);
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        for (const turn of [0.35, -0.35]) {
          ctx.beginPath();
          ctx.ellipse(cx, icon, 84 * k, 24 * k, turn, 0, TAU);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(cx, icon);
        ctx.scale(slam(k), slam(k));
        ctx.globalAlpha = k;
        disc(ctx, 0, 0, 44, '#120a24', color, 6);
        FS.Render.emoji(ctx, e.icon, 0, 2, 50);
        ctx.restore();
        for (let i = 0; i < 6; i++) {
          const a = i * 1.047 + T * 3;
          Rank().glint(ctx, cx + Math.cos(a) * 80 * k, icon + Math.sin(a) * 40 * k, 8, '#ffffff');
        }
        burst(ctx, cx, icon, step(T, 0.45, 1.15), 130, color);
        // One flash as it lands.
        const flash = still() ? 0 : Math.sin(step(T, 0.4, 0.7) * Math.PI);
        if (flash > 0.01) box(ctx, x, y, w, h, 'rgba(255,255,255,' + (flash * 0.45).toFixed(3) + ')', null, 0, 14);
      });
      box(ctx, x, y, w, h, null, color, 4, 14);
    },
    promo(ctx, e, x, y, w, h, T, kit) {
      const R = Rank();
      const cx = x + w / 2;
      // The old card turns round and comes back as the new one.
      const turn = step(T, 0.3, 0.7);
      const fresh = turn >= 0.5;
      const level = fresh ? e.to : e.from;
      const q = R.of(level);
      const left = x + 10;
      const top = y + 16;
      const cw = w - 20;
      const ch = h - 18;
      ctx.save();
      ctx.translate(cx, 0);
      ctx.scale(Math.max(0.04, Math.abs(Math.cos(turn * Math.PI))), 1);
      ctx.translate(-cx, 0);
      R.face(ctx, level, left, top, cw, ch);
      clipped(ctx, left, top, cw, ch, () => {
        rays(ctx, cx, top + ch * 0.45, ch, 12, q.color + '2a', 0.3);
        him(ctx, e, cx, top + ch - 56, scaleFor(ch - 76), kit, fresh ? T : 0, fresh ? null : 'idle');
      });
      R.chip(ctx, level, cx, top + ch - 30, { w: cw - 22, h: 34, r: 9, size: 22, level: true });
      R.frame(ctx, level, left, top, cw, ch, T);
      if (q.id === 'legend') R.crown(ctx, cx, top + 10, 62);
      ctx.restore();
      burst(ctx, cx, y + h * 0.45, step(T, 0.5, 1.18), 140, R.of(e.to).color);
    },
    first(ctx, e, x, y, w, h, T, kit) {
      const cx = x + w / 2;
      const icon = y + 70;
      floor(ctx, x, y, w, h, '#0a4a63', '#100c26');
      clipped(ctx, x, y, w, h, () => {
        rays(ctx, cx, icon, h, 16, 'rgba(120,235,255,0.14)', 0.2);
        him(ctx, e, cx, y + h - 12, scaleFor(h - 110), kit, T);
        const k = step(T, 0.15, 0.5);
        ctx.save();
        ctx.translate(cx, icon);
        ctx.scale(slam(k), slam(k));
        ctx.globalAlpha = k;
        star(ctx, 0, 0, 68, 0.66, 11, '#ffffff', 0.1);
        star(ctx, 0, 0, 56, 0.66, 11, YELLOW, 0.38);
        FS.Render.emoji(ctx, e.icon, 0, 2, 50);
        ctx.restore();
        // The wave that goes out from it.
        const wave = step(T, 0.45, 1.05);
        if (wave > 0 && wave < 1) {
          ctx.strokeStyle = 'rgba(255,255,255,' + (1 - wave).toFixed(3) + ')';
          ctx.lineWidth = 7 * (1 - wave) + 1;
          ctx.beginPath();
          ctx.arc(cx, icon, 60 + wave * 120, 0, TAU);
          ctx.stroke();
        }
      });
      box(ctx, x, y, w, h, null, '#4fe0ff', 4, 14);
    },
    title(ctx, e, x, y, w, h, T, kit) {
      const cx = x + w / 2;
      floor(ctx, x, y, w, h, '#4a2c06', '#130d22');
      clipped(ctx, x, y, w, h, () => {
        rays(ctx, cx, y + h * 0.5, h, 10, 'rgba(255,210,58,0.12)', 0.4);
        him(ctx, e, cx, y + h - 66, scaleFor(h - 70), kit, T);
        // His new name is stamped under him.
        const k = step(T, 0.3, 0.6);
        ctx.save();
        ctx.translate(cx, y + h - 36);
        ctx.rotate(-0.04 * k);
        ctx.scale(slam(k), slam(k));
        ctx.globalAlpha = k;
        box(ctx, -w / 2 + 8, -26, w - 16, 52, PAPER, '#d4202a', 4, 9);
        FS.Render.emoji(ctx, e.icon, -w / 2 + 32, 1, 28);
        say(ctx, 'EARNED!', 16, 2, 34, '#d4202a', w - 74, { italic: true });
        ctx.restore();
        burst(ctx, cx, y + h - 36, step(T, 0.55, 1.15), 130, GOLD);
      });
      box(ctx, x, y, w, h, null, GOLD, 4, 14);
    },
    star(ctx, e, x, y, w, h, T, kit) {
      const cx = x + w / 2;
      floor(ctx, x, y, w, h, '#26215c', '#0c0a1c');
      clipped(ctx, x, y, w, h, () => {
        // Two spotlights swing in on him.
        const k = step(T, 0, 0.6);
        ctx.fillStyle = 'rgba(255,246,190,0.13)';
        for (const side of [-1, 1]) {
          const at = cx + side * (1 - k) * w * 0.6;
          ctx.beginPath();
          ctx.moveTo(cx + side * w * 0.55, y);
          ctx.lineTo(at - 56, y + h - 8);
          ctx.lineTo(at + 56, y + h - 8);
          ctx.fill();
        }
        const pop = step(T, 0.2, 0.6);
        const sc = scaleFor(h - 36);
        if (pop > 0) star(ctx, cx, y + h - 12 - 52 * sc, w * 0.46 * pop * slam(pop), 0.46, 5, 'rgba(255,230,0,0.34)', 0);
        him(ctx, e, cx, y + h - 12, sc, kit, T);
        burst(ctx, cx, y + h * 0.4, step(T, 0.5, 1.15), 120, GOLD);
      });
      box(ctx, x, y, w, h, null, YELLOW, 4, 14);
    },
  };

  // ---------------------------------------------------------------- the highlight
  const COLOR = { champ: GOLD, legend: '#c58bff', first: '#4fe0ff', title: GOLD, star: YELLOW };
  const colorOf = (e) => (e.k === 'promo' ? Rank().of(e.to).color : COLOR[e.k] || GOLD);
  // The kind in words over the thing itself. A kind with no thing is told in two rows.
  function headWords(e) {
    if (e.name) return [e.head, e.name];
    const words = e.head.split(' ');
    const cut = Math.ceil(words.length / 2);
    return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
  }
  // What he says, in a bubble as tall as the words need. Returns where it ends.
  function bubble(ctx, text, x, y, w, k) {
    const l = lines(ctx, text, MIN, w - 20, 4);
    const h = Math.max(56, l.out.length * 24 + 18);
    if (k <= 0) return y + h;
    ctx.save();
    ctx.translate(0, (1 - k) * 12); // up into place, never smaller than it can be read
    ctx.globalAlpha = k;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 14, y + h - 2);
    ctx.lineTo(x + w / 2 + 2, y + h + 14);
    ctx.lineTo(x + w / 2 + 16, y + h - 2);
    ctx.fill();
    box(ctx, x, y, w, h, '#ffffff', null, 0, 16);
    l.out.forEach((row, i) => say(ctx, row, x + w / 2, y + h / 2 + (i - (l.out.length - 1) / 2) * 24, l.size, '#111111', w - 20, { font: SANS }));
    ctx.restore();
    return y + h;
  }
  // foot: how much of the bottom of the box is left for something else.
  function highlight(ctx, T, e, x, y, w, h, kit, foot) {
    const cx = x + w / 2;
    const color = colorOf(e);
    ctx.save();
    box(ctx, x, y, w, h, '#100c22', color, 3, 18);
    const [head, name] = headWords(e);
    box(ctx, x + 8, y + 8, w - 16, 34, color, '#111111', 2, 9);
    say(ctx, head, cx, y + 26, 24, '#111111', w - 30);
    // Only a little bigger on the way in: it must stay inside its own box.
    const k = step(T, 0, 0.25);
    ctx.save();
    ctx.translate(cx, y + 68);
    ctx.scale(1 + (1 - k) * 0.1, 1 + (1 - k) * 0.1);
    say(ctx, name, 0, 0, 40, '#ffffff', w - 30, { italic: true, stroke: '#111111' });
    ctx.restore();

    // Under him: his name, his nickname, his rank and what happened. A promotion
    // has the rank on the card already.
    const nick = e.card.title;
    const ranked = e.card.rookie && e.k !== 'promo';
    const words = lines(ctx, e.text || '', MIN, w - 20, 2);
    const under = 42 + (nick ? 28 : 0) + (ranked ? 38 : 0) + words.out.length * 25 + 8;
    const bottom = y + h - under - (foot || 0);
    const said = e.cue && e.cue.line;
    const top = said ? bubble(ctx, e.cue.line, x + 8, y + 94, w - 16, step(T, 0.35, 0.55)) + 20 : y + 96;
    (STAGE[e.k] || STAGE.star)(ctx, e, x + 8, top, w - 16, bottom - top - 6, T, kit);

    say(ctx, e.card.n.toUpperCase(), cx, bottom + 18, 30, '#ffffff', w - 18, { italic: true });
    let at = bottom + 48;
    if (nick) {
      say(ctx, (nick.icon || '★') + ' ' + String(nick.name).toUpperCase(), cx, at, MIN, GOLD, w - 16, { italic: true });
      at += 28;
    }
    if (ranked) {
      Rank().chip(ctx, e.card.level, cx, at + 2, { level: true, max: w - 20, size: MIN, h: 30 });
      at += 38;
    }
    words.out.forEach((row, i) => say(ctx, row, cx, at + i * 25, words.size, SOFT, w - 20, { font: SANS }));
    ctx.restore();
  }

  // ---------------------------------------------------------------- everything else
  // What js/powerview.js calls its news, one card for each move: the biggest first.
  const NEWS = { challenge: 'CHALLENGE WON', earned: 'NEW MOVE', foil: '✨ FOIL CARD', first: 'FIRST USE', seen: 'NEW DISCOVERY' };
  const ORDER = Object.keys(NEWS);
  const BIG = ['legend', 'first'];
  function rowsOf(ctx, show, o) {
    const rows = [];
    const add = (icon, head, text, more) => rows.push(Object.assign({ icon, head, text }, more));
    for (const e of show.rest) {
      if (e.k === 'star') continue;
      if (e.k === 'promo') add(e.icon, e.card.n.toUpperCase(), '', { rank: e.to });
      else add(e.icon, e.head, e.card.n + (e.name ? ': ' + e.name : ''));
    }
    for (const m of o.milestones || []) add(m.icon, m.title, m.text, { paper: true });
    // A move the highlight or the list has already told is not told twice.
    const told = new Set((show.list || []).filter((e) => BIG.includes(e.k)).map((e) => e.id));
    const news = ((o.powers && o.powers.news) || []).slice().sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
    for (const n of news) {
      if (n.id && told.has(n.id)) continue;
      if (n.id) told.add(n.id);
      // Its own words start with what the heading says already.
      add(n.icon || '★', NEWS[n.k] || 'NEWS', String(n.text || '').replace(/^[^:]{3,24}: /, ''));
    }
    const p = show.passed;
    if (o.own && p && p.cue) add('💬', p.card.n.toUpperCase(), '"' + p.cue.line + '"');
    for (const e of show.rest) if (e.k === 'star') add(e.icon, 'BEST PLAYER', e.card.n);
    for (const r of rows) {
      r.body = r.rank ? null : lines(ctx, r.text || '', MIN, RIGHT[2] - 30, 3);
      r.h = r.rank ? 74 : 40 + r.body.out.length * 23;
    }
    return rows;
  }
  function row(ctx, r, x, y, w) {
    box(ctx, x, y, w, r.h - 6, r.paper ? PAPER : '#2b2747', r.paper ? '#d4202a' : null, 2, 10);
    FS.Render.emoji(ctx, r.icon, x + 20, y + 18, 24);
    say(ctx, r.head, x + 38, y + 19, 22, r.paper ? INK : YELLOW, w - 46, { align: 'left', italic: true });
    if (r.rank) return Rank().chip(ctx, r.rank, x + 8, y + 48, { align: 'left', level: true, max: w - 16, size: MIN, h: 30 });
    r.body.out.forEach((s, i) => say(ctx, s, x + 9, y + 44 + i * 23, r.body.size, r.paper ? INK : '#ffffff', w - 18, { align: 'left', font: SANS }));
  }
  function others(ctx, T, show, o) {
    const rows = rowsOf(ctx, show, o);
    if (!rows.length) return;
    const [x, y, w, h] = RIGHT;
    const room = h - 52;
    const spare = rows.reduce((a, r) => a + r.h, 0) > room ? 30 : 0;
    let shown = 0;
    let used = 0;
    while (shown < rows.length && used + rows[shown].h <= room - spare) used += rows[shown++].h;
    ctx.save();
    ctx.globalAlpha = step(T, 0.3, 0.5); // no empty box before the first of them
    box(ctx, x, y, w, 48 + used + spare, 'rgba(14,10,30,0.95)', 'rgba(255,255,255,0.25)', 2, 16);
    say(ctx, show.main ? 'ALSO TODAY' : 'TODAY', x + w / 2, y + 24, 26, '#ffffff', w - 20, { italic: true });
    let at = y + 46;
    rows.slice(0, shown).forEach((r, i) => {
      // One after another, and all in before it is over.
      const k = step(T, 0.45 + Math.min(i, 5) * 0.1, 0.65 + Math.min(i, 5) * 0.1);
      if (k > 0) {
        ctx.save();
        ctx.globalAlpha = k;
        row(ctx, r, x + 6 + (1 - k) * 24, at, w - 12);
        ctx.restore();
      }
      at += r.h;
    });
    if (spare) say(ctx, '+' + (rows.length - shown) + ' more in the Passport', x + w / 2, at + 13, MIN, SOFT, w - 16);
    ctx.restore();
  }

  V.drawShow = function (ctx, t, show, o) {
    if (!show) return;
    o = o || {};
    const T = clock(show, t);
    if (FS.ChemView) FS.ChemView.drawResult(ctx, over.has(show) ? Math.max(DUR + 1, t) : t, o.chem);
    if (show.main) highlight(ctx, T, show.main, ...LEFT, o.kit || V.kit.mine());
    others(ctx, T, show, o);
    sound(show, t);
  };

  // Training: the card on the training screen's left is where it goes. box: any other place.
  const CARD = { x: 16, y: 24, w: 304, h: 576 };
  // true when there was something to celebrate, so the screen need not draw its card.
  V.drawGrown = function (ctx, t, show, b) {
    if (!show || !show.main) return false;
    const q = b || CARD;
    const T = clock(show, t);
    const more = show.rest.filter((e) => e.k !== 'star').length;
    highlight(ctx, T, show.main, q.x, q.y, q.w, q.h, V.kit.mine(), more ? 26 : 0);
    if (more) say(ctx, '+' + more + ' more in the Passport', q.x + q.w / 2, q.y + q.h - 17, MIN, GREEN, q.w - 16);
    sound(show, t);
    return true;
  };
})();
