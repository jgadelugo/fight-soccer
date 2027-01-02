'use strict';
// Fight Soccer — Road to Legend: draws a player card, front and back. docs/legends/career-interface.md
// It also holds the few drawing tools every career screen shares.
//   C.front(ctx, card, x, y, w, h, o)   the card: figure, name, position, rating, level, special
//   C.tile(ctx, card, x, y, w, h, o)    a small card for lists
//   C.back(ctx, card, x, y, w, h, o)    the other side. No card: a sealed one, as in a pack
// o: kit, t (seconds, for the figure), hot, edge, off, stats (ratings row), tip (the special
// in words), quiet (no TRAIN badge), lines (back: [[heading, text]]). card.rarity, when there is one, gets a frame.
// A card with `rookie` shows its rank instead of the rarity's frame, and its rarity as a label.
(function () {
  const FS = window.FS;
  const C = (FS.CareerCards = {});

  const SANS = 'Arial, sans-serif';
  const LOUD = 'Impact, "Arial Black", "Helvetica Neue", sans-serif';
  // The screen is about 13 cm wide on a phone: nothing to be read is smaller.
  const MIN = 20;
  const YELLOW = '#ffe600';
  const GREEN = '#6dfc9a';
  const RED = '#ff6b5a';
  const PINK = '#ff9a8a';
  const SOFT = 'rgba(255,255,255,0.74)';
  const POS = { gk: ['KEEPER', '#ffb703'], def: ['DEFENDER', '#5cc8ff'], fwd: ['FORWARD', '#ff6b5a'] };
  const SHORT = { spd: 'SPD', sho: 'SHO', pas: 'PAS', skl: 'SKL', str: 'STR', ref: 'REF', div: 'DIV', thr: 'THR' };
  const LONG = { spd: 'SPEED', sho: 'SHOOTING', pas: 'PASSING', skl: 'SKILL', str: 'STRENGTH', ref: 'REFLEXES', div: 'DIVING', thr: 'THROWING' };
  Object.assign(C, { SANS, LOUD, MIN, YELLOW, GREEN, RED, PINK, SOFT, POS, SHORT, LONG });

  const R = () => FS.Render;

  // ---------------------------------------------------------------- drawing bits
  function box(ctx, x, y, w, h, fill, stroke, lw, r) {
    R().rr(ctx, x, y, w, h, r === undefined ? 14 : r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 3;
      ctx.stroke();
    }
  }
  const panel = (ctx, x, y, w, h, edge) => box(ctx, x, y, w, h, 'rgba(14,12,28,0.93)', edge || 'rgba(255,255,255,0.16)', edge ? 4 : 2, 16);

  const fontOf = (size, o) => (o.italic ? 'italic ' : '') + size + 'px ' + (o.font || LOUD);
  // One line. It shrinks to fit, and is squeezed once it cannot shrink any more.
  function say(ctx, s, x, y, size, color, max, o) {
    o = Object.assign({ stroke: false }, o);
    s = String(s);
    ctx.font = fontOf(size, o);
    let w = ctx.measureText(s).width;
    if (max && w > max) {
      size = Math.max(MIN, Math.floor((size * max) / w));
      ctx.font = fontOf(size, o);
      w = ctx.measureText(s).width;
    }
    if (max && w > max) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(max / w, 1);
      R().txt(ctx, s, 0, 0, size, color, o);
      ctx.restore();
    } else R().txt(ctx, s, x, y, size, color, o);
  }
  function breaks(ctx, s, size, max, o) {
    ctx.font = fontOf(size, o);
    const out = [''];
    for (const word of String(s).split(' ')) {
      const last = out[out.length - 1];
      const t = last ? last + ' ' + word : word;
      if (last && ctx.measureText(t).width > max) out.push(word);
      else out[out.length - 1] = t;
    }
    return out;
  }
  // The rows some words take, never more than `rows`: what does not fit ends in "…".
  function lines(ctx, s, size, max, rows, o) {
    o = Object.assign({ font: SANS }, o);
    let out = breaks(ctx, s, size, max, o);
    while (out.length > rows && size > MIN) out = breaks(ctx, s, --size, max, o);
    if (out.length > rows) {
      out = out.slice(0, rows);
      let last = out[rows - 1];
      while (last && ctx.measureText(last + '…').width > max) last = last.slice(0, -1);
      out[rows - 1] = last.replace(/[ ,.:;]+$/, '') + '…';
    }
    return { out, size };
  }
  // Wrapped words. Returns the y under the last row.
  function wrap(ctx, s, x, y, size, color, max, rows, o) {
    o = Object.assign({ stroke: false, font: SANS }, o);
    const l = lines(ctx, s, size, max, rows, o);
    for (const row of l.out) {
      say(ctx, row, x, y, l.size, color, max, o);
      y += l.size * 1.24;
    }
    return y;
  }
  // The loud kind of heading: yellow on a red shadow, like the game's logo.
  function shout(ctx, s, x, y, size, max, o) {
    o = Object.assign({ italic: true }, o);
    say(ctx, s, x + 4, y + 5, size, '#d4202a', max, o);
    say(ctx, s, x, y, size, o.color || YELLOW, max, Object.assign(o, { stroke: '#111111' }));
  }
  function bar(ctx, x, y, w, h, k, color) {
    box(ctx, x, y, w, h, '#05040c', 'rgba(255,255,255,0.18)', 1, h / 2);
    const f = FS.clamp(k, 0, 1) * (w - 4);
    if (f >= 1) box(ctx, x + 2, y + 2, Math.max(h - 4, f), h - 4, color || YELLOW, null, 0, (h - 4) / 2);
  }
  // How far along the level a card is, 0 to 1.
  const along = (c) => (c.next ? (c.xp - c.from) / (c.next - c.from) : 1);

  const kitFor = (card, kit) => {
    const k = kit || FS.TEAMS[0];
    return card.pos === 'gk' ? { c1: k.gk, c2: '#18181f', shorts: '#18181f', socks: k.gk } : k;
  };
  // A player standing with their feet at x, y. About 90 * sc high.
  function person(ctx, card, x, y, sc, kit, pose, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 19 * sc, 6 * sc, 0, 0, FS.TAU);
    ctx.fill();
    ctx.scale(sc, sc);
    R().figure(ctx, { look: card.star, kit: kitFor(card, kit), pose: pose || 'idle', t: t || 0, a: (t || 0) * 6, seed: card.num, gk: card.pos === 'gk' });
    ctx.restore();
  }
  // The special move: its icon and name, centred on x.
  function special(ctx, card, x, y, size, color, max, chip) {
    const icon = card.special.icon || '★';
    ctx.font = size + 'px ' + LOUD;
    const w = Math.min(ctx.measureText(card.special.name).width, max - size * 1.5);
    // On paper a white star needs something dark behind it.
    if (chip) box(ctx, x - w / 2 - size * 0.88, y - size * 0.68, size * 1.36, size * 1.36, '#22143f', null, 0, 8);
    R().emoji(ctx, icon, x - w / 2 - size * 0.2, y, size);
    say(ctx, card.special.name, x + size * 0.7, y, size, color || YELLOW, max - size * 1.5);
  }
  Object.assign(C, { box, panel, say, lines, wrap, shout, bar, along, person, special, kitFor });

  // ---------------------------------------------------------------- heat
  // The five steps of a rivalry. The words are js/careerrival.js's when it has them.
  const HOT = [['COLD', '🧊', '#8ec5ff'], ['NEEDLE', '🌡', '#ffe08a'], ['HEATED', '🔥', '#ffa23a'], ['BOILING', '🌋', '#ff6a3d'], ['EPIC', '💥', '#ff4d94']];
  C.HEAT = () => HOT.map(([name, icon, color], i) => {
    const step = (FS.CareerRival && FS.CareerRival.HEAT && FS.CareerRival.HEAT[i]) || {};
    return { name: step.name || name, icon: step.icon || icon, color };
  });

  // ---------------------------------------------------------------- rarity
  // Told apart by the shape in the corners and the word, not only the colour.
  const RARITY = {
    common: { name: 'COMMON', color: '#c9c9d6', lw: 3, rings: 0, corner: 0 },
    rising: { name: 'RISING', color: '#6dfc9a', lw: 4, rings: 1, corner: 3 },
    star: { name: 'STAR', color: '#5cc8ff', lw: 4, rings: 1, corner: 5 },
    elite: { name: 'ELITE', color: '#d59bff', lw: 6, rings: 1, corner: 4 },
    legend: { name: 'LEGEND', color: '#ffd23a', lw: 7, rings: 2, corner: 8 },
  };
  C.RARITY = RARITY;
  C.rank = (card) => Object.keys(RARITY).indexOf(card.rarity) + 1 || 1;
  const rarity = (card) => (card && Object.prototype.hasOwnProperty.call(RARITY, card.rarity) ? RARITY[card.rarity] : null);
  // A shape with that many points: 3 a triangle, 4 a diamond, 5 and 8 stars.
  function shape(ctx, x, y, r, points, color) {
    const star = points >= 5;
    const n = star ? points * 2 : points;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i * FS.TAU) / n;
      const rad = star && i % 2 ? r * 0.48 : r;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  C.shape = shape;
  C.ribbon = ribbon;
  C.frame = frame;
  function frame(ctx, r, x, y, w, h) {
    box(ctx, x, y, w, h, null, r.color, r.lw);
    for (let i = 1; i <= r.rings; i++) {
      const d = r.lw / 2 + i * 4;
      box(ctx, x + d, y + d, w - d * 2, h - d * 2, null, r.color, 1.5, 10);
    }
    if (!r.corner) return;
    for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) shape(ctx, cx, cy, 6 + r.lw, r.corner, r.color);
  }
  function ribbon(ctx, r, x, y) {
    ctx.font = MIN + 'px ' + LOUD;
    const w = ctx.measureText(r.name).width + 44;
    box(ctx, x, y, w, 30, '#111111', r.color, 2, 6);
    shape(ctx, x + 16, y + 15, 9, r.corner || 12, r.color);
    say(ctx, r.name, x + 30, y + 16, MIN, r.color, w - 34, { align: 'left' });
  }

  // ---------------------------------------------------------------- the front
  const skin = (ctx, x, y, w, h, fill) => {
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, fill);
  };
  function edgeOf(ctx, card, x, y, w, h, o) {
    const r = rarity(card);
    if (r) frame(ctx, r, x, y, w, h);
    else if (!o.hot && !o.edge) box(ctx, x, y, w, h, null, 'rgba(255,255,255,0.24)', 2);
    if (o.hot || o.edge) box(ctx, x, y, w, h, null, o.edge || YELLOW, 5);
  }
  C.front = function (ctx, c, x, y, w, h, o) {
    o = o || {};
    if (c.rookie) return ranked(ctx, c, x, y, w, h, o);
    const pos = POS[c.pos];
    const big = h >= 440;
    const head = big ? 50 : 42;
    const cx = x + w / 2;
    ctx.save();
    if (o.off) ctx.globalAlpha = 0.45;
    skin(ctx, x, y, w, h, o.hot ? '#2e2a52' : '#1c1a32');
    ctx.save();
    ctx.clip();
    ctx.fillStyle = pos[1];
    ctx.fillRect(x, y, w, head);
    ctx.restore();
    say(ctx, pos[0], x + 14, y + head / 2 + 1, big ? 26 : 22, '#111111', w - 92, { align: 'left' });
    say(ctx, c.ovr, x + w - 14, y + head / 2 + 2, big ? 40 : 34, '#111111', 60, { align: 'right' });

    // From the bottom up; the figure gets whatever is left.
    let b = y + h - 12;
    const c2 = x + 14;
    say(ctx, 'LEVEL ' + c.level, c2, b - 24, big ? 22 : MIN, '#ffffff', w * 0.45, { align: 'left' });
    say(ctx, c.next ? 'XP ' + c.xp + '/' + c.next : 'MAX', x + w - 14, b - 24, MIN, c.next ? SOFT : GREEN, w * 0.45, { align: 'right' });
    bar(ctx, c2, b - 10, w - 28, 10, along(c), c.next ? YELLOW : GREEN);
    b -= 40;
    if (o.stats) {
      const keys = Object.keys(c.stats);
      const step = (w - 16) / keys.length;
      keys.forEach((k, i) => {
        const sx = x + 8 + step * (i + 0.5);
        const v = c.stats[k];
        say(ctx, v, sx, b - 36, big ? 30 : 26, v >= 90 ? GREEN : v >= 80 ? '#ffffff' : '#ff9d5c', step - 4);
        say(ctx, SHORT[k] || k.toUpperCase(), sx, b - 11, MIN, SOFT, step - 4);
      });
      b -= 56;
    }
    if (o.tip) {
      const l = lines(ctx, c.special.tip, MIN, w - 24, 3);
      l.out.forEach((row, i) => say(ctx, row, cx, b - 12 - (l.out.length - 1 - i) * 25, l.size, '#ffffff', w - 24, { font: SANS }));
      b -= l.out.length * 25 + 4;
    }
    special(ctx, c, cx, b - 16, big ? 24 : 22, YELLOW, w - 18);
    b -= 32;
    say(ctx, c.n.toUpperCase(), cx, b - 18, big ? 36 : 30, '#ffffff', w - 22, { italic: true });
    b -= 36;

    const room = b - (y + head);
    const sc = FS.clamp((room - 8) / 104, 0.5, 2.7);
    const glow = ctx.createRadialGradient(cx, b - room / 2, 4, cx, b - room / 2, room * 0.62);
    glow.addColorStop(0, 'rgba(255,255,255,0.3)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x + 4, y + head, w - 8, room);
    person(ctx, c, cx, b - 6 * sc - 1, sc, o.kit, o.hot ? 'cheer' : 'idle', (o.t || 0) + c.num);
    say(ctx, '#' + c.num, x + w - 14, y + head + 20, 24, SOFT, 56, { align: 'right' });
    if (c.star.emblem && room > 100) FS.CareerEmblem.draw(ctx, c.star.emblem, x + w - 32, y + head + 98, 20);
    if (c.key === 'captain') {
      box(ctx, x + w - 46, y + head + 40, 32, 32, YELLOW, '#111111', 2, 8);
      say(ctx, 'C', x + w - 30, y + head + 57, 24, '#111111', 24);
    }
    if (c.pending > 0 && !o.quiet) {
      box(ctx, x + 10, b - 44, 104, 36, GREEN, '#111111', 2, 8);
      say(ctx, '▲ TRAIN', x + 62, b - 25, MIN, '#111111', 96);
    }
    const r = rarity(c);
    if (r) ribbon(ctx, r, x + 10, y + head + 8);
    edgeOf(ctx, c, x, y, w, h, o);
    ctx.restore();
  };

  // ---------------------------------------------------------------- the small one
  C.tile = function (ctx, c, x, y, w, h, o) {
    o = o || {};
    if (c.rookie) return rankedTile(ctx, c, x, y, w, h, o);
    const pos = POS[c.pos];
    ctx.save();
    if (o.off) ctx.globalAlpha = 0.45;
    skin(ctx, x, y, w, h, o.hot ? '#2e2a52' : '#1c1a32');
    ctx.save();
    ctx.clip();
    ctx.fillStyle = pos[1];
    ctx.fillRect(x, y, w, 8);
    ctx.restore();
    say(ctx, c.n.toUpperCase(), x + w / 2, y + 30, 26, '#ffffff', w - 16, { italic: true });
    const sc = FS.clamp((h - 62) / 90, 0.5, 1.6);
    const left = Math.min(80, w * 0.34);
    person(ctx, c, x + left / 2 + 6, y + h - 8, sc, o.kit, o.hot ? 'cheer' : 'idle', (o.t || 0) + c.num);
    const tx = x + left + 8 + (w - left - 16) / 2;
    const tw = w - left - 18;
    const room = h - 46;
    say(ctx, c.ovr, tx, y + 46 + room * 0.2, 34, '#ffffff', tw);
    say(ctx, pos[0], tx, y + 46 + room * 0.52, MIN, pos[1], tw);
    if (h >= 180) special(ctx, c, tx, y + 46 + room * 0.71, MIN, YELLOW, tw);
    if (c.level) say(ctx, 'LEVEL ' + c.level, tx, y + 46 + room * (h >= 180 ? 0.9 : 0.82), MIN, c.pending > 0 ? GREEN : SOFT, tw);
    const r = rarity(c);
    if (r && r.corner) shape(ctx, x + w - 16, y + 30, 11, r.corner, r.color);
    edgeOf(ctx, c, x, y, w, h, o);
    ctx.restore();
  };

  // ---------------------------------------------------------------- Rookie careers
  // A card of a Rookie career wears its rank: js/careerrank.js has the paper and the frame.
  // Rank and rarity are two labels, his nickname goes under his name and the colour
  // behind him is his special's own.
  const TINT = {
    arms: '#b58bff', scorpion: '#ffb13a', mind: '#ff6fc0', wall: '#7fb8ff', banana: '#ffe14a', rei: '#ff8a2a',
    hand: '#ffd23a', bend: '#4fe0ff', header: '#9be8ff', trueno: '#8fd0ff', roar: '#ffa23a', zilla: '#6dfc9a',
    spook: '#c58bff', warp: '#4fffd0', slalom: '#7dff6a', nolook: '#ff8ad0', headbutt: '#ff5a4d', jet: '#5cc8ff',
    samba: '#ff4d94', onetime: '#ffcf5a', magic: '#d59bff', triple: '#ff9a5a',
  };
  const bursts = new WeakMap(); // per canvas: the light behind a player, made once
  // The colour of his power: a Legend's is the one he was made with.
  C.accent = function (card) {
    const sig = (card.star && card.star.sig) || {};
    if (sig.w && /^#[0-9a-f]{6}$/i.test(sig.w.color)) return sig.w.color;
    return (Object.prototype.hasOwnProperty.call(TINT, sig.k) && TINT[sig.k]) || '#ffd23a';
  };
  // Light bursting out from behind him, fading as it goes, and a ring under his feet.
  function power(ctx, color, x, y, r, feet, sc) {
    ctx.save();
    ctx.translate(x, y);
    const id = Math.round(r);
    let all = bursts.get(ctx);
    if (!all) bursts.set(ctx, (all = new Map()));
    let g = all.get(color + id);
    if (!g) {
      g = ctx.createRadialGradient(0, 0, 0, 0, 0, id);
      g.addColorStop(0, color + '70');
      g.addColorStop(1, color + '00');
      if (all.size > 200) all.clear();
      all.set(color + id, g);
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * FS.TAU) / 10 - 0.2;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + 0.3) * r, Math.sin(a + 0.3) * r);
    }
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, 2.5 * sc);
    ctx.beginPath();
    ctx.ellipse(x, feet, 27 * sc, 8 * sc, 0, 0, FS.TAU);
    ctx.stroke();
  }
  // How rare the card is: its shape and word, on a tag of its own.
  function tag(ctx, r, x, y) {
    box(ctx, x, y, 100, 48, 'rgba(10,8,22,0.92)', r.color, 2, 8);
    shape(ctx, x + 17, y + 24, 10, r.corner || 12, r.color);
    say(ctx, r.name, x + 64, y + 15, MIN, r.color, 62);
    say(ctx, 'CARD', x + 64, y + 35, MIN, r.color, 62);
  }
  // His nickname, centred on x.
  function nickname(ctx, t, x, y, max) {
    const text = String(t.name || '').toUpperCase();
    ctx.font = 'italic ' + MIN + 'px ' + LOUD;
    const w = Math.min(ctx.measureText(text).width, max - 28);
    R().emoji(ctx, t.icon || '★', x - w / 2 - 6, y, MIN);
    say(ctx, text, x + 14, y, MIN, '#ffd23a', max - 28, { italic: true });
  }
  // The ring round the one in hand, outside the frame so that the rank still shows.
  const ringed = (ctx, x, y, w, h, o) => (o.hot || o.edge) && box(ctx, x - 3, y - 3, w + 6, h + 6, null, o.edge || YELLOW, 4, 17);

  function ranked(ctx, c, x, y, w, h, o) {
    const K = FS.CareerRank;
    const pos = POS[c.pos];
    const big = h >= 440;
    const small = h < 300;
    const head = big ? 50 : small ? 34 : 42;
    const cx = x + w / 2;
    const rank = K.of(c.level);
    ctx.save();
    if (o.off) ctx.globalAlpha = 0.45;
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    K.face(ctx, c.level, x, y, w, h);
    if (o.hot) box(ctx, x, y, w, h, 'rgba(255,255,255,0.07)');
    ctx.save();
    R().rr(ctx, x, y, w, h, 14);
    ctx.clip();
    ctx.fillStyle = pos[1];
    ctx.fillRect(x, y, w, head);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x, y + head, w, 3);
    ctx.restore();
    const low = y + head / 2 + (small ? 6 : 4);
    say(ctx, pos[0], x + 24, low, big ? 26 : 22, '#111111', w - 104, { align: 'left' });
    say(ctx, c.ovr, x + w - 24, low, big ? 40 : small ? 28 : 34, '#111111', 60, { align: 'right' });

    // From the bottom up; the figure gets whatever is left.
    const bandH = big ? 40 : 32;
    let b = y + h - 10 - bandH;
    K.chip(ctx, c.level, x + 11, b + bandH / 2, { w: w - 22, h: bandH, r: 8, size: big ? 24 : MIN, level: true, align: 'left' });
    b -= small ? 9 : 14;
    bar(ctx, x + 14, b, w - 28, small ? 7 : 9, along(c), c.next ? rank.color : GREEN);
    if (big) {
      say(ctx, c.next ? 'XP ' + c.xp + ' / ' + c.next : 'XP ' + c.xp + '  ·  MAX LEVEL', cx, b - 14, MIN, c.next ? SOFT : GREEN, w - 30);
      b -= 26;
    }
    if (o.stats) {
      const keys = Object.keys(c.stats);
      const step = (w - 22) / keys.length;
      keys.forEach((k, i) => {
        const sx = x + 11 + step * (i + 0.5);
        const v = c.stats[k];
        say(ctx, v, sx, b - 36, big ? 30 : 26, v >= 90 ? GREEN : v >= 80 ? '#ffffff' : '#ff9d5c', step - 4);
        say(ctx, SHORT[k] || k.toUpperCase(), sx, b - 12, MIN, SOFT, step - 4);
      });
      b -= 54;
    }
    if (o.tip) {
      const l = lines(ctx, c.special.tip, MIN, w - 30, 3);
      l.out.forEach((row, i) => say(ctx, row, cx, b - 13 - (l.out.length - 1 - i) * 24, l.size, '#ffffff', w - 30, { font: SANS }));
      b -= l.out.length * 24 + 4;
    }
    special(ctx, c, cx, b - (small ? 13 : 15), big ? 24 : MIN, YELLOW, w - 24);
    b -= small ? 26 : 30;
    if (c.title) {
      nickname(ctx, c.title, cx, b - (small ? 11 : 12), w - 24);
      b -= small ? 22 : 24;
    }
    say(ctx, c.n.toUpperCase(), cx, b - (small ? 14 : 17), big ? 36 : small ? 28 : 30, '#ffffff', w - 28, { italic: true, stroke: '#111111' });
    b -= small ? 28 : 36;

    // Him, and what surrounds him. A narrow card puts him right of the rarity tag.
    const top = y + head + 3;
    const room = b - top;
    const r = rarity(c);
    const fx = w < 260 && r ? x + w * 0.69 : cx;
    const sc = FS.clamp((room - 6) / 100, 0.5, 2.7);
    const feet = b - 6 * sc;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 9, top, w - 18, room + 4);
    ctx.clip();
    power(ctx, C.accent(c), fx, feet - 45 * sc, Math.max(room * 0.8, w * 0.42), feet, sc);
    person(ctx, c, fx, feet, sc, o.kit, o.hot ? 'cheer' : 'idle', (o.t || 0) + c.num);
    ctx.restore();
    say(ctx, '#' + c.num, x + w - 18, top + 18, small ? MIN : 24, SOFT, 56, { align: 'right' });
    let side = top + 34;
    if (c.key === 'captain') {
      box(ctx, x + w - 48, side, 32, 32, YELLOW, '#111111', 2, 8);
      say(ctx, 'C', x + w - 32, side + 17, 24, '#111111', 24);
      side += 38;
    }
    if (c.star.emblem && side + 40 < b) FS.CareerEmblem.draw(ctx, c.star.emblem, x + w - 32, side + 20, 20);
    if (r) tag(ctx, r, x + 13, top + 4);
    if (c.pending > 0 && !o.quiet) {
      // Under the rarity tag, or beside it where there is no room for both.
      const tx = r && room < 88 ? x + w - 113 : x + 13;
      box(ctx, tx, b - 32, 100, 30, GREEN, '#111111', 2, 8);
      say(ctx, '▲ TRAIN', tx + 50, b - 16, MIN, '#111111', 92);
    }
    K.frame(ctx, c.level, x, y, w, h, o.t || 0);
    if (rank.id === 'legend') K.crown(ctx, cx, y + 9, big ? 56 : 42);
    ringed(ctx, x, y, w, h, o);
    ctx.restore();
  }

  function rankedTile(ctx, c, x, y, w, h, o) {
    const K = FS.CareerRank;
    const pos = POS[c.pos];
    const r = rarity(c);
    ctx.save();
    if (o.off) ctx.globalAlpha = 0.45;
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    K.face(ctx, c.level, x, y, w, h);
    if (o.hot) box(ctx, x, y, w, h, 'rgba(255,255,255,0.07)');
    const corner = r && r.corner ? 22 : 0;
    say(ctx, c.n.toUpperCase(), x + (w - corner) / 2, y + 28, 26, '#ffffff', w - 24 - corner, { italic: true, stroke: '#111111' });
    let top = y + 43;
    if (c.title) {
      nickname(ctx, c.title, x + w / 2, y + 52, w - 22);
      top += 21;
    }
    const band = 30;
    const feet = y + h - band - 12;
    const room = feet - top;
    const left = Math.min(80, w * 0.34);
    const sc = FS.clamp(room / 90, 0.45, 1.6);
    power(ctx, C.accent(c), x + left / 2 + 10, feet - 40 * sc, Math.min(56 * sc, left / 2 + 8), feet, sc);
    person(ctx, c, x + left / 2 + 10, feet, sc, o.kit, o.hot ? 'cheer' : 'idle', (o.t || 0) + c.num);
    const tx = x + left + 12 + (w - left - 22) / 2;
    const tw = w - left - 26;
    const rows = h >= 200 ? 3 : 2;
    const gap = room / rows;
    say(ctx, c.ovr, tx, top + gap * 0.5 + 1, Math.min(34, Math.max(26, gap)), '#ffffff', tw);
    say(ctx, pos[0], tx, top + gap * 1.5, MIN, pos[1], tw);
    if (rows === 3) special(ctx, c, tx, top + gap * 2.5, MIN, YELLOW, tw);
    const wait = c.pending > 0 ? 34 : 0; // a choice still to make, beside his rank
    K.chip(ctx, c.level, x + 10, y + h - 10 - band / 2, { w: w - 20 - wait, h: band, r: 8, size: MIN, level: true, align: 'left' });
    if (wait) {
      box(ctx, x + w - 10 - 30, y + h - 10 - band, 30, band, GREEN, '#111111', 2, 8);
      say(ctx, '▲', x + w - 25, y + h - 9 - band / 2, MIN, '#111111', 24);
    }
    if (corner) shape(ctx, x + w - 22, y + 28, 10, r.corner, r.color);
    K.frame(ctx, c.level, x, y, w, h, o.t || 0);
    if (K.of(c.level).id === 'legend') K.crown(ctx, x + w / 2, y + 7, 32);
    ringed(ctx, x, y, w, h, o);
    ctx.restore();
  }

  function rankedBack(ctx, c, x, y, w, h, o) {
    const K = FS.CareerRank;
    const cx = x + w / 2;
    ctx.save();
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    K.face(ctx, c.level, x, y, w, h);
    say(ctx, c.n.toUpperCase(), cx, y + 46, 36, YELLOW, w - 40, { italic: true });
    let down = 0;
    if (c.title) {
      nickname(ctx, c.title, cx, y + 76, w - 36);
      down = 24;
    }
    say(ctx, POS[c.pos][0] + '  ·  NUMBER ' + c.num, cx, y + 80 + down, 22, POS[c.pos][1], w - 40);
    power(ctx, C.accent(c), cx, y + 156 + down, 96, y + 196 + down, 1.1);
    person(ctx, c, cx, y + 196 + down, 1.05, o.kit, 'idle', (o.t || 0) + c.num);
    K.chip(ctx, c.level, cx, y + 222 + down, { level: true, size: 22, max: w - 30 });
    const r = rarity(c);
    let at = y + 256 + down;
    if (r) {
      say(ctx, r.name + ' CARD', cx, at, MIN, r.color, w - 40);
      at += 28;
    }
    for (const [head, text] of o.lines || []) {
      if (at > y + h - 60) break;
      say(ctx, head, cx, at, MIN, GREEN, w - 40);
      at = wrap(ctx, text, cx, at + 26, MIN, '#ffffff', w - 40, at > y + h - 90 ? 1 : 2) + 8;
    }
    K.frame(ctx, c.level, x, y, w, h, o.t || 0);
    if (K.of(c.level).id === 'legend') K.crown(ctx, cx, y + 9, 52);
    ringed(ctx, x, y, w, h, o);
    ctx.restore();
  }

  // ---------------------------------------------------------------- a pack's wrapping
  // Each kind has its own colours, mark and pattern, so they are told apart sealed.
  const WRAPS = {
    scout: ['#12b5a6', '#1d2a5e', '🔭', 'rays'],
    victory: ['#ffb300', '#7a3d00', '🏆', 'sun'],
    training: ['#3ccf6a', '#0d4a22', '💪', 'stripes'],
    rivalry: ['#e5303a', '#14060a', '🔥', 'split'],
    poach: ['#8b52ff', '#14081f', '🕶', 'bands'],
    boss: ['#55556a', '#050507', '👑', 'spikes'],
    champion: ['#fff0a0', '#a87408', '🌟', 'stars'],
  };
  C.WRAPS = WRAPS;
  function pattern(ctx, kind, color) {
    ctx.fillStyle = color;
    const tri = (ax, ay, bx, by, cx, cy) => {
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(cx, cy);
      ctx.fill();
    };
    if (kind === 'rays' || kind === 'sun') {
      const n = kind === 'sun' ? 18 : 9;
      for (let i = 0; i < n; i++) {
        const a = (i * FS.TAU) / n;
        tri(0, 0, Math.cos(a) * 320, Math.sin(a) * 320, Math.cos(a + 2 / n) * 320, Math.sin(a + 2 / n) * 320);
      }
    } else if (kind === 'stripes') for (let y = -200; y < 220; y += 46) ctx.fillRect(-150, y, 300, 20);
    else if (kind === 'split') tri(-150, 220, 150, -220, 150, 220);
    else if (kind === 'bands') for (let x = -360; x < 160; x += 70) tri(x, 220, x + 200, -220, x + 232, -220);
    else if (kind === 'spikes') for (let x = -140; x < 140; x += 56) tri(x, -88, x + 28, -185, x + 56, -88);
    else for (const [x, y, r] of [[-95, -150, 26], [88, -128, 18], [-72, 138, 18], [84, 152, 30], [6, -118, 14]]) shape(ctx, x, y, r, 5, color);
  }
  // Centred on x, y, 280 by 420 at sc 1.
  C.wrapper = function (ctx, kind, name, x, y, sc, tilt) {
    const [a, b, icon, mark] = WRAPS[kind] || WRAPS.scout;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt || 0);
    ctx.scale(sc, sc);
    const teeth = (edge, d) => {
      for (let i = 0; i <= 12; i++) ctx.lineTo(d * (-140 + i * (280 / 12)), edge + (i % 2 ? 0 : d * 16));
    };
    const outline = () => {
      ctx.beginPath();
      teeth(-205, 1);
      teeth(205, -1);
      ctx.closePath();
    };
    outline();
    const g = ctx.createLinearGradient(-140, -200, 140, 200);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.globalAlpha *= 0.28;
    pattern(ctx, mark, '#ffffff');
    ctx.restore();
    outline(); // the pattern has drawn paths of its own since
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 6;
    ctx.stroke();
    R().emoji(ctx, icon, 0, -128, 68);
    box(ctx, -122, -66, 244, 150, 'rgba(10,8,24,0.9)', a, 4);
    const words = String(name || 'PACK').toUpperCase().split(' ');
    const last = words.pop();
    say(ctx, words.join(' ') || last, 0, words.length ? -24 : 10, 46, YELLOW, 220, { italic: true });
    if (words.length) say(ctx, last, 0, 40, 46, '#ffffff', 220, { italic: true });
    ctx.restore();
  };

  // ---------------------------------------------------------------- someone not met yet
  const shadows = {};
  // Their shape and nothing else, feet at x, y, about 90 * sc high.
  C.silhouette = function (ctx, card, x, y, sc) {
    const id = card.id + (R().artist ? ' new' : ''); // js/graphics.js has other shapes
    let img = shadows[id];
    if (!img || !FS.Stills.ok(img)) {
      img = shadows[id] = document.createElement('canvas');
      img.width = 180;
      img.height = 230;
      const g = img.getContext('2d');
      g.translate(90, 222);
      g.scale(2, 2);
      R().figure(g, { look: card.star, kit: FS.TEAMS[0], pose: 'idle', t: 0, seed: card.num, gk: card.pos === 'gk' });
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#6d6894';
      g.fillRect(-90, -222, 180, 230);
      FS.Stills.mark(img);
    }
    ctx.drawImage(img, x - 45 * sc, y - 111 * sc, 90 * sc, 115 * sc);
  };

  // ---------------------------------------------------------------- the other side
  C.back = function (ctx, c, x, y, w, h, o) {
    o = o || {};
    if (c && c.rookie) return rankedBack(ctx, c, x, y, w, h, o);
    skin(ctx, x, y, w, h, '#2a1c4e');
    box(ctx, x + 12, y + 12, w - 24, h - 24, null, 'rgba(255,230,0,0.4)', 3);
    const cx = x + w / 2;
    if (!c) {
      R().emoji(ctx, '⚽', cx, y + h / 2 - 30, Math.min(90, w * 0.3));
      say(ctx, o.label || 'WHO IS IT?', cx, y + h / 2 + 60, 30, YELLOW, w - 40, { italic: true });
      box(ctx, x, y, w, h, null, YELLOW, 6);
      return;
    }
    say(ctx, c.n.toUpperCase(), cx, y + 50, 36, YELLOW, w - 40, { italic: true });
    say(ctx, POS[c.pos][0] + '  ·  NUMBER ' + c.num, cx, y + 86, 22, POS[c.pos][1], w - 40);
    person(ctx, c, cx, y + 200, 1.15, o.kit, 'idle', (o.t || 0) + c.num);
    let at = y + 232;
    for (const [head, text] of o.lines || []) {
      if (at > y + h - 60) break;
      say(ctx, head, cx, at, MIN, GREEN, w - 40);
      at = wrap(ctx, text, cx, at + 27, 22, '#ffffff', w - 40, at > y + h - 90 ? 1 : 3) + 10;
    }
    edgeOf(ctx, c, x, y, w, h, o);
  };
})();
