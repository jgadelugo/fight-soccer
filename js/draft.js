'use strict';
// Fight Soccer — the star draft: both teams pick from one pool, player 2 (the
// joiner online, the CPU against one player) first. The host owns the draft; a
// joiner sends the pick and draws what the host sends back.
// In a cash draft every star has a price and each team the same money to spend.
// In a Legends draft each team starts with its own Legend (FS.LEGEND + team,
// set with FS.Legends.enter) and picks the other three. No money.
(function () {
  const FS = window.FS;
  const D = (FS.Draft = {});
  // Who picks, in order. Second place gets two in a row, and so on back.
  const ORDER = [1, 0, 0, 1, 1, 0, 0, 1];
  const CLOCK = 15; // seconds a pick
  const REVEAL = 1.1; // the picked card shows off before the next pick
  const FINAL = 2.8; // both squads line up before kick-off
  const CASH = 100; // each team's money in a cash draft
  D.ORDER = ORDER;
  const INTRO = 4.5; // your Legend against theirs, before the first pick
  // Three picks each in a Legends draft, and the snake stays fair.
  const orderOf = (d) => (d.legends ? ORDER.slice(0, 6) : ORDER);

  // One keeper and any three others. A defender lines up at the back if that place
  // is free, a forward only when nothing else is left.
  const SLOTS = { gk: [0], def: [1, 2, 3], fwd: [2, 3, 1] };
  // legends: call FS.Legends.enter with both Legends first.
  D.fresh = function (cash, legends) {
    const squads = [[null, null, null, null], [null, null, null, null]];
    if (legends) squads.forEach((s, t) => (s[SLOTS[FS.starAt(FS.LEGEND + t).pos][0]] = FS.LEGEND + t));
    return { cash: cash && !legends ? CASH : 0, legends: !!legends, turn: 0, squads, own: [[0, 0, 0, 0], [0, 0, 0, 0]], log: [], left: CLOCK, hold: legends ? INTRO : 0, last: null, think: 1.4, sel: 6, t: 0 };
  };
  D.over = (d) => d.turn >= orderOf(d).length;
  D.side = (d) => (D.over(d) ? -1 : orderOf(d)[d.turn]);
  D.intro = (d) => d.legends && d.turn === 0 && d.hold > 0;
  // True for two squads fit to kick off: with legends, each team fields its own
  // Legend; without, there is no Legend at all.
  D.squadsFit = function (q, legends) {
    return FS.squadsOk(q) && q.every((s, t) => (legends ? s.includes(FS.LEGEND + t) : s.every((v) => v < FS.LEGEND)));
  };
  D.owner = (d, i) => (d.squads[0].includes(i) ? 0 : d.squads[1].includes(i) ? 1 : -1);
  const kind = (i) => (FS.STARS[i].pos === 'gk' ? 'gk' : 'out');
  const slotFor = (d, team, i) => {
    const s = SLOTS[FS.STARS[i].pos].find((q) => d.squads[team][q] === null);
    return s === undefined ? -1 : s;
  };
  D.money = (d, t) => d.cash - d.squads[t].reduce((a, i) => a + (i === null ? 0 : FS.starAt(i).price), 0);
  // Can this team buy him and still fill its other places, even if the other team
  // snaps up the cheapest stars first? So nobody can ever get stuck.
  D.afford = function (d, t, i) {
    if (!d.cash) return true;
    let left = D.money(d, t) - FS.STARS[i].price;
    const open = (k, pos) => FS.SQUAD.filter((q, s) => q === pos && d.squads[k][s] === null).length;
    for (const pos of new Set(FS.SQUAD)) {
      const n = open(t, pos) - (kind(i) === pos ? 1 : 0);
      const gone = open(1 - t, pos);
      const prices = FS.STARS.filter((s, k) => kind(k) === pos && k !== i && D.owner(d, k) < 0).map((s) => s.price).sort((a, b) => a - b);
      for (let k = 0; k < n; k++) left -= prices[gone + k];
    }
    return left >= 0;
  };
  D.can = function (d, i) {
    const t = D.side(d);
    // A whole number only: a pick may come from the other device, and FS.STARS['length'] is there too.
    return t >= 0 && d.hold <= 0 && Number.isInteger(i) && !!FS.STARS[i] && D.owner(d, i) < 0 && slotFor(d, t, i) >= 0 && D.afford(d, t, i);
  };
  // who: the id of the person picking, in the family room. The first outfield
  // player somebody picks is the one they play as (d.own).
  D.pick = function (d, i, who) {
    if (!D.can(d, i)) return false;
    const t = D.side(d);
    const s = slotFor(d, t, i);
    d.squads[t][s] = i;
    if (who && s > 0 && !d.own[t].includes(who)) d.own[t][s] = who;
    d.log.push(who || 0);
    d.last = [t, i];
    d.turn++;
    d.left = CLOCK;
    d.hold = D.over(d) ? FINAL : REVEAL;
    d.think = FS.rand(0.9, 2);
    return true;
  };
  D.any = function (d) {
    return FS.pick(FS.STARS.map((s, i) => i).filter((i) => D.can(d, i)));
  };
  // The CPU's pick: anyone it can have, but it likes the big names.
  D.cpu = function (d) {
    const can = FS.STARS.map((s, i) => i).filter((i) => D.can(d, i));
    let r = Math.random() * can.reduce((a, i) => a + FS.STARS[i].price ** 2, 0);
    for (const i of can) if ((r -= FS.STARS[i].price ** 2) <= 0) return i;
    return can[can.length - 1];
  };
  // Which of these people picks next: whoever still has nobody to play as, then
  // whoever has picked least. ids: the team-mates who are here, in order.
  D.next = function (d, ids) {
    const t = D.side(d);
    const n = (id) => (d.own[t].includes(id) ? 100 : 0) + d.log.filter((k) => k === id).length;
    return ids.length ? ids.reduce((a, id) => (n(id) < n(a) ? id : a)) : 0;
  };
  // Runs the clocks. cpu: the team the computer picks for, or -1. who: as in D.pick.
  // Returns true when someone was picked by the clock or the CPU.
  D.step = function (d, dt, cpu, who) {
    d.t += dt;
    if (d.hold > 0) {
      d.hold -= dt;
      return false;
    }
    if (D.over(d)) return false;
    if (D.side(d) === cpu) {
      d.think -= dt;
      return d.think <= 0 && D.pick(d, D.cpu(d));
    }
    d.left -= dt;
    return d.left <= 0 && D.pick(d, D.any(d), who);
  };
  D.ready = (d) => D.over(d) && d.hold <= 0;

  // What the joiner needs, and reading it back safely.
  D.pack = (d) => ({ cash: d.cash ? 1 : 0, lg: d.legends ? 1 : 0, turn: d.turn, sq: d.squads, own: d.own, left: Math.ceil(d.left), hold: Math.round(d.hold * 100) / 100, last: d.last });
  // legends: this device's setup says it is a Legends draft. Only then may a
  // squad hold a Legend, and then each must hold its own, in its own place.
  D.unpack = function (old, o, legends) {
    const fits = (s, t) => {
      if (!Array.isArray(s) || s.length !== 4) return false;
      if (!legends) return s.every((v) => v === null || (Number.isInteger(v) && !!FS.STARS[v]));
      return s.filter((v) => v === FS.LEGEND + t).length === 1 && s.every((v, i) => {
        if (v === null) return true;
        const st = Number.isInteger(v) && (v < FS.LEGEND || v === FS.LEGEND + t) ? FS.starAt(v) : null;
        return !!st && (st.pos === 'gk') === (i === 0);
      });
    };
    const ok = o && Number.isInteger(o.turn) && !o.lg === !legends && Array.isArray(o.sq) && o.sq.length === 2 && o.sq.every(fits);
    if (!ok) return old;
    const d = old || { sel: 6, t: 0, think: 1.4 };
    d.legends = !!legends;
    d.cash = o.cash && !legends ? CASH : 0;
    d.turn = FS.clamp(o.turn, 0, orderOf(d).length);
    d.squads = o.sq;
    if (Array.isArray(o.own) && o.own.length === 2 && o.own.every((s) => Array.isArray(s) && s.length === 4 && s.every(Number.isInteger))) d.own = o.own;
    d.left = +o.left || 0;
    d.hold = +o.hold || 0;
    d.last = Array.isArray(o.last) && (o.last[0] === 0 || o.last[0] === 1) && Number.isInteger(o.last[1]) && FS.STARS[o.last[1]] ? o.last : null;
    return d;
  };

  // ---------------------------------------------------------------- the screen
  const COLS = 8;
  const CARD = { x: 24, y: 98, w: 115, h: 139, gx: 6, gy: 8 };
  const PICK = { x: 1000, y: 446, w: 254, h: 84 };
  const BACK = { x: 318, y: 20, w: 100, h: 54 };
  const TILES = FS.STARS.length + 1; // the last one is the mystery pick
  const POS = { gk: ['KEEPER', '#ffb703'], def: ['DEFENDER', '#5cc8ff'], fwd: ['FORWARD', '#ff6b5a'], out: ['ANYONE', '#c79bff'] };
  // Rating colours: green is elite, orange is a weak spot.
  const heat = (v) => (v >= 90 ? '#6dfc9a' : v >= 80 ? '#ffffff' : '#ff9d5c');
  const box = (i) => [CARD.x + (i % COLS) * (CARD.w + CARD.gx), CARD.y + Math.floor(i / COLS) * (CARD.h + CARD.gy)];
  const inside = (x, y, bx, by, w, h) => x >= bx && x <= bx + w && y >= by && y <= by + h;

  // What a tap means: { back } to leave, { sel } to look at a card, { pick } to take one, or null.
  D.hit = function (d, x, y) {
    if (inside(x, y, BACK.x, BACK.y, BACK.w, BACK.h)) return { back: true };
    if (inside(x, y, PICK.x, PICK.y, PICK.w, PICK.h)) return { pick: d.sel };
    for (let i = 0; i < TILES; i++) {
      const b = box(i);
      if (inside(x, y, b[0], b[1], CARD.w, CARD.h)) return d.sel === i && i < TILES - 1 ? { pick: i } : { sel: i };
    }
    return null;
  };
  D.move = function (d, dx, dy) {
    if (dx) d.sel = (d.sel + dx + TILES) % TILES;
    if (!dy) return;
    // Up and down stay in their column; the last row may be a short one.
    const rows = Math.ceil(TILES / COLS);
    let i = d.sel;
    do i = (i + dy * COLS + rows * COLS) % (rows * COLS);
    while (i >= TILES);
    d.sel = i;
  };
  // The star a tile stands for: the mystery tile is a random free one.
  D.star = (d, i) => (i === TILES - 1 ? D.any(d) : i);

  function person(ctx, star, x, y, sc, def, pose, t) {
    const R = FS.Render;
    const gk = star.pos === 'gk';
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    R.figure(ctx, { look: star, kit: R.kitOf({ role: gk ? 'gk' : '' }, def), pose, t, a: t * 6, seed: star.num, gk });
    ctx.restore();
  }
  function lines(ctx, s, x, y, size, color, max, align) {
    let line = '';
    for (const w of s.split(' ')) {
      if (line && (line + ' ' + w).length > max) {
        FS.Render.txt(ctx, line, x, y, size, color, { stroke: false, align, font: 'Arial, sans-serif' });
        y += size * 1.25;
        line = w;
      } else line = line ? line + ' ' + w : w;
    }
    FS.Render.txt(ctx, line, x, y, size, color, { stroke: false, align, font: 'Arial, sans-serif' });
    return y + size * 1.25;
  }

  const SANS = 'Arial, sans-serif';
  // Text squeezed narrower until it fits w, so it never gets any shorter to read.
  function fit(ctx, s, x, y, size, color, w) {
    ctx.save();
    ctx.translate(x, y);
    ctx.font = size + 'px "Arial Black", Impact, sans-serif';
    const got = ctx.measureText(s).width;
    if (got > w) ctx.scale(w / got, 1);
    FS.Render.txt(ctx, s, 0, 0, size, color, { stroke: false });
    ctx.restore();
  }
  // Two lines of about the same length.
  function halves(s) {
    const w = s.split(' ');
    let best = [s];
    for (let i = 1; i < w.length; i++) {
      const two = [w.slice(0, i).join(' '), w.slice(i).join(' ')];
      if (best.length < 2 || Math.max(two[0].length, two[1].length) < Math.max(best[0].length, best[1].length)) best = two;
    }
    return best;
  }
  // One Legend, large: who he is and what his power does.
  function card(ctx, st, def, title, x, t) {
    const R = FS.Render;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    R.rr(ctx, x - 270, 112, 540, 500, 16);
    ctx.fill();
    ctx.strokeStyle = def.c1;
    ctx.lineWidth = 6;
    ctx.stroke();
    R.txt(ctx, title, x, 142, 24, '#ffd60a', { stroke: false });
    person(ctx, st, x, 374, 2.2, def, 'cheer', t);
    fit(ctx, st.n.toUpperCase(), x, 420, 52, '#ffffff', 500);
    R.txt(ctx, POS[st.pos][0] + '  ·  ' + st.num, x, 458, 18, POS[st.pos][1], { stroke: false });
    fit(ctx, st.sig.w.icon + ' ' + st.sig.name, x, 498, 32, st.sig.w.color, 500);
    lines(ctx, st.sig.tip, x, 540, 20, '#ffffff', 44, 'center');
  }
  // The setup screen's panel: who plays for each side. A null Legend is a surprise.
  D.preview = function (ctx, box, pair, names, defs, t) {
    const R = FS.Render;
    const [x, y, w, h] = box;
    ctx.fillStyle = 'rgba(10,10,18,0.9)';
    R.rr(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 3;
    ctx.stroke();
    R.txt(ctx, 'LEGENDS ARE ON: each Legend plays', x + w / 2, y + 22, 20, '#ffd60a', { stroke: false });
    for (let k = 0; k < 2; k++) {
      const cx = x + w * (k ? 0.75 : 0.25);
      const l = pair[k];
      R.txt(ctx, names[k], cx, y + 46, 16, 'rgba(255,255,255,0.7)', { stroke: false });
      if (!l) {
        R.txt(ctx, '?', cx, y + 108, 70, '#c79bff', { italic: true });
        R.txt(ctx, l === null ? 'A SURPRISE RIVAL' : '...', cx, y + 190, 18, '#ffffff', { stroke: false });
        continue;
      }
      const st = FS.Legends.star(l);
      person(ctx, st, cx, y + 148, 0.95, defs[k], 'idle', t);
      fit(ctx, st.n, cx, y + 170, 24, '#ffffff', w / 2 - 20);
      fit(ctx, st.sig.w.icon + ' ' + st.sig.name, cx, y + 198, 18, st.sig.w.color, w / 2 - 20);
    }
    R.txt(ctx, 'VS', x + w / 2, y + 110, 34, '#ffe600', { italic: true });
  };

  // o: { defs: the two crews, names: what to call the two sides, mine: the side(s)
  // this device picks for, venue, touch }. The family room also says who picks
  // (title), whether that is the computer (noClock), what BACK does, if anything,
  // a line of help (hint) and who plays as whom (tag).
  D.draw = function (ctx, d, o) {
    const R = FS.Render;
    const txt = R.txt;
    const rr = R.rr;
    const t = d.t;
    ctx.drawImage(FS.Venues.get(o.venue), 0, 0, FS.W, FS.H);
    ctx.fillStyle = 'rgba(8,6,20,0.82)';
    ctx.fillRect(0, 0, FS.W, FS.H);
    const side = D.side(d);
    const mine = side >= 0 && o.mine.includes(side);
    if (d.legends) txt(ctx, 'LEGENDS DRAFT', 22, 48, 36, '#ffe600', { italic: true, align: 'left' });
    else txt(ctx, d.cash ? 'CASH DRAFT' : 'STAR DRAFT', 26, 48, 50, '#ffe600', { italic: true, align: 'left' });
    const back = o.back === undefined ? '◀ BACK' : o.back;
    if (back) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      rr(ctx, BACK.x, BACK.y, BACK.w, BACK.h, 10);
      ctx.fill();
      txt(ctx, back, BACK.x + BACK.w / 2, BACK.y + BACK.h / 2 + 1, 19, '#ffffff', { stroke: false });
    }
    if (side >= 0) {
      const def = o.defs[side];
      const c = R.ink(def.c1) === '#ffffff' ? def.c2 : def.c1;
      const who = o.title || o.names[side] + (o.names[side] === 'YOU' ? ' PICK' : ' PICKS');
      txt(ctx, who + '  ·  ' + (d.turn + 1) + ' of ' + orderOf(d).length, 640, 34, 32, c, { italic: true });
      txt(ctx, mine ? o.hint || (o.touch ? 'Tap a star, then DRAFT' : 'Arrows or WASD to look, ENTER to draft') : 'Look around while you wait', 640, 68, 16, 'rgba(255,255,255,0.75)', { stroke: false, font: 'Arial, sans-serif' });
      const left = Math.max(0, Math.ceil(d.left));
      if (o.names[side] !== 'CPU' && !o.noClock) txt(ctx, String(left), 1230, 48, 54, left <= 5 ? '#ff5a3c' : '#ffffff', { italic: true });
    } else {
      txt(ctx, 'THE SQUADS ARE SET', 640, 48, 40, '#ffffff', { italic: true });
    }

    for (let i = 0; i < TILES; i++) {
      const [x, y] = box(i);
      const s = FS.STARS[i];
      const own = s ? D.owner(d, i) : -1;
      const free = s ? own < 0 && (side < 0 || (slotFor(d, side, i) >= 0 && D.afford(d, side, i))) : side >= 0;
      const sel = d.sel === i;
      const col = s ? POS[s.pos][1] : '#c79bff';
      ctx.globalAlpha = free ? 1 : own >= 0 ? 0.75 : 0.35;
      ctx.fillStyle = own >= 0 ? '#15151f' : '#23233a';
      rr(ctx, x, y, CARD.w, CARD.h, 12);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = col;
      ctx.fillRect(x, y, CARD.w, 23);
      const gr = ctx.createRadialGradient(x + CARD.w / 2, y + 74, 5, x + CARD.w / 2, y + 74, 62);
      gr.addColorStop(0, 'rgba(255,255,255,0.22)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x, y + 23, CARD.w, 100);
      ctx.restore();
      if (s) {
        txt(ctx, POS[s.pos][0], x + 8, y + 12, 13, '#111111', { stroke: false, align: 'left' });
        txt(ctx, String(s.ovr), x + CARD.w - 18, y + 12, 20, '#111111', { stroke: false });
      } else txt(ctx, 'MYSTERY', x + CARD.w / 2, y + 12, 16, '#111111', { stroke: false });
      if (s) {
        person(ctx, s, x + CARD.w / 2, y + 116, 0.92, o.defs[own >= 0 ? own : side >= 0 ? side : 0], sel && own < 0 ? 'cheer' : 'idle', t);
        if (d.cash) txt(ctx, '$' + s.price, x + 7, y + 39, 22, side >= 0 && own < 0 && !D.afford(d, side, i) ? '#ff6b5a' : '#6dfc9a', { align: 'left', lw: 4 });
        txt(ctx, s.n.toUpperCase(), x + CARD.w / 2, y + 128, s.n.length > 10 ? 17 : 19, '#ffffff', { stroke: false });
      } else {
        txt(ctx, '?', x + CARD.w / 2, y + 72, 76, '#c79bff', { italic: true });
        txt(ctx, 'ANYONE', x + CARD.w / 2, y + 128, 19, '#ffffff', { stroke: false });
      }
      if (own >= 0) {
        const def = o.defs[own];
        ctx.save();
        ctx.translate(x + CARD.w / 2, y + 76);
        ctx.rotate(-0.22);
        ctx.fillStyle = def.c1;
        rr(ctx, -55, -17, 110, 34, 6);
        ctx.fill();
        txt(ctx, o.names[own] === 'YOU' ? 'YOURS' : o.names[own], 0, 1, 22, R.ink(def.c1), { stroke: false });
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = sel ? 5 : 2;
      ctx.strokeStyle = sel ? (Math.floor(t * 6) % 2 ? '#ffffff' : '#ffe600') : 'rgba(0,0,0,0.6)';
      rr(ctx, x, y, CARD.w, CARD.h, 12);
      ctx.stroke();
    }

    // The card being looked at.
    ctx.fillStyle = 'rgba(10,10,18,0.92)';
    rr(ctx, 1000, 98, 254, 338, 12);
    ctx.fill();
    const s = FS.STARS[d.sel];
    if (s) {
      txt(ctx, s.n.toUpperCase(), 1127, 124, s.n.length > 10 ? 27 : 34, '#ffe600', { italic: true });
      txt(ctx, POS[s.pos][0] + '  ·  ' + s.num + (d.cash ? '  ·  $' + s.price : ''), 1127, 150, 15, POS[s.pos][1], { stroke: false });
      const cells = Object.keys(s.stats).map((k) => [k.toUpperCase(), s.stats[k]]);
      cells.push(['OVERALL', s.ovr]);
      cells.forEach((c, i) => {
        const cx = 1046 + (i % 3) * 81;
        const cy = 182 + Math.floor(i / 3) * 44;
        txt(ctx, String(c[1]), cx, cy, 28, i === cells.length - 1 ? '#ffe600' : heat(c[1]), { stroke: false });
        txt(ctx, c[0], cx, cy + 20, 13, 'rgba(255,255,255,0.7)', { stroke: false });
      });
      lines(ctx, s.perkT, 1016, 270, 17, '#6dfc9a', 27, 'left');
      txt(ctx, '★ ' + s.sig.name, 1016, 318, 23, '#ffe94a', { italic: true, align: 'left', lw: 5 });
      lines(ctx, s.sig.tip, 1016, 344, 17, 'rgba(255,255,255,0.88)', 27, 'left');
    } else {
      txt(ctx, 'MYSTERY', 1127, 126, 34, '#c79bff', { italic: true });
      lines(ctx, 'A surprise star from whoever is left. Feeling lucky?', 1016, 200, 19, '#ffffff', 24, 'left');
    }
    const dear = !!s && side >= 0 && D.owner(d, d.sel) < 0 && slotFor(d, side, d.sel) >= 0 && !D.afford(d, side, d.sel);
    if (dear && mine) txt(ctx, 'You need money left for the rest', 1127, 422, 14, '#ff9d5c', { stroke: false, font: 'Arial, sans-serif' });
    const okay = mine && d.hold <= 0 && (d.sel === TILES - 1 || D.can(d, d.sel));
    ctx.fillStyle = okay ? '#ffe600' : '#34344a';
    rr(ctx, PICK.x, PICK.y, PICK.w, PICK.h, 14);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    ctx.stroke();
    const word = okay ? 'DRAFT!' : side < 0 ? 'READY' : !mine ? 'WAIT...' : d.hold > 0 ? '...' : D.owner(d, d.sel) >= 0 ? 'TAKEN' : s && slotFor(d, side, d.sel) >= 0 ? 'TOO PRICEY' : 'SPOT FILLED';
    txt(ctx, word, PICK.x + PICK.w / 2, PICK.y + PICK.h / 2 + 1, okay ? 44 : 28, okay ? '#111111' : 'rgba(255,255,255,0.55)', { italic: true, stroke: false });

    // Both squads so far.
    for (let k = 0; k < 2; k++) {
      const def = o.defs[k];
      const x = k === 0 ? 26 : 652;
      ctx.fillStyle = side === k ? 'rgba(255,230,0,0.22)' : 'rgba(10,10,18,0.9)';
      rr(ctx, x, 546, 602, 160, 12);
      ctx.fill();
      ctx.strokeStyle = side === k ? '#ffe600' : 'rgba(255,255,255,0.2)';
      ctx.lineWidth = side === k ? 4 : 2;
      ctx.stroke();
      ctx.fillStyle = def.c1;
      rr(ctx, x + 10, 556, 132, 140, 9);
      ctx.fill();
      const up = d.cash ? 22 : 0;
      txt(ctx, o.names[k], x + 76, 606 - up, 30, R.ink(def.c1), { stroke: false });
      txt(ctx, def.name, x + 76, 646 - up * 1.6, 17, R.ink(def.c1), { stroke: false });
      if (d.cash) txt(ctx, '$' + D.money(d, k), x + 76, 664, 42, '#6dfc9a', { lw: 7, stroke: '#111111' });
      for (let q = 0; q < 4; q++) {
        const cx = x + 204 + q * 113;
        const st = FS.starAt(d.squads[k][q]);
        if (st && st.legend) {
          // Your own player: a gold frame, and his power under his name.
          ctx.fillStyle = 'rgba(255,214,10,0.16)';
          rr(ctx, cx - 55, 549, 110, 155, 10);
          ctx.fill();
          ctx.strokeStyle = '#ffd60a';
          ctx.lineWidth = 3;
          ctx.stroke();
          txt(ctx, '★ LEGEND', cx, 561, 15, '#ffd60a', { stroke: false });
          person(ctx, st, cx, 645, 0.78, def, side < 0 ? 'cheer' : 'idle', t);
          fit(ctx, st.n, cx, 660, 17, '#ffffff', 104);
          halves(st.sig.w.icon + ' ' + st.sig.name).forEach((s, i) => fit(ctx, s, cx, 678 + i * 17, 15, st.sig.w.color, 104));
        } else if (st) {
          person(ctx, st, cx, 668, 1.05, def, side < 0 ? 'cheer' : 'idle', t);
          txt(ctx, st.n, cx, 688, 17, '#ffffff', { stroke: false });
          const tag = o.tag && d.own[k][q] ? o.tag(d.own[k][q]) : '';
          if (tag) txt(ctx, tag, cx, 563, tag.length > 9 ? 14 : 17, '#ffe600', { lw: 4 });
        } else {
          ctx.strokeStyle = POS[FS.SQUAD[q]][1];
          ctx.setLineDash([7, 6]);
          ctx.lineWidth = 2.5;
          rr(ctx, cx - 40, 562, 80, 104, 10);
          ctx.stroke();
          ctx.setLineDash([]);
          txt(ctx, POS[FS.SQUAD[q]][0], cx, 688, 14, POS[FS.SQUAD[q]][1], { stroke: false });
        }
      }
    }

    if (D.intro(d)) {
      ctx.fillStyle = 'rgba(8,6,20,0.96)';
      ctx.fillRect(0, 90, FS.W, FS.H - 90);
      const two = [FS.starAt(FS.LEGEND), FS.starAt(FS.LEGEND + 1)];
      const u = FS.easeOutCubic(FS.clamp((INTRO - d.hold) / 0.35, 0, 1));
      two.forEach((st, k) => {
        const x = FS.lerp(k ? 1500 : -220, k ? 960 : 320, u);
        card(ctx, st, o.defs[k], o.names[k] === 'YOU' ? 'YOUR LEGEND' : o.names[k] + "'S LEGEND", x, t);
      });
      txt(ctx, 'VS', 640, 320, 90, '#ffe600', { italic: true, lw: 12 });
      txt(ctx, 'Each side picks 3 stars to play with its Legend', 640, 640, 22, '#ffffff', { stroke: false, font: SANS });
      if (o.canSkip) txt(ctx, o.touch ? 'Tap to start picking' : 'ENTER to start picking', 640, 682, 20, '#6dfc9a', { stroke: false, font: SANS });
    }

    // The reveal: the new signing fills the screen for a moment.
    if (d.last && d.hold > 0 && !D.over(d)) {
      const st = FS.STARS[d.last[1]];
      const def = o.defs[d.last[0]];
      const u = FS.clamp((REVEAL - d.hold) / 0.3, 0, 1);
      const x = FS.lerp(d.last[0] ? 1500 : -300, 0, FS.easeOutCubic(u));
      ctx.save();
      ctx.translate(x, 0);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(-300, 210, 1880, 260);
      ctx.fillStyle = def.c1;
      ctx.fillRect(-300, 218, 1880, 244);
      const ic = R.ink(def.c1);
      person(ctx, st, 330, 446, 2.6, Object.assign({}, def, { c1: ic === '#111111' ? '#1b1b26' : '#ffffff', c2: def.c1 }), 'cheer', t);
      txt(ctx, st.n.toUpperCase(), 780, 312, st.n.length > 9 ? 88 : 112, '#ffffff', { italic: true, lw: 14, stroke: '#111111' });
      txt(ctx, '★ ' + st.sig.name + ' ★', 780, 398, 36, '#ffe94a', { italic: true, lw: 7, stroke: '#111111' });
      ctx.restore();
    }
  };
})();
