'use strict';
// Fight Soccer — Road to Legend: the chemistry screens, part of FS.CareerView, and
// what they add to the crew, profile and rivalry screens. docs/legends/chemistry.md
// The shared screens are decorated from outside: their own files know nothing of this.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const V = FS.CareerView;
  const K = V.kit;
  const { SANS, MIN, YELLOW, GREEN, RED, PINK, SOFT, box, panel, say, lines, wrap, shout, bar, person } = C;
  const { S, SCREENS, item, main, backItem, send, moved, mine, rivalName, rays, confetti, backdrop, title } = K;
  const R = () => FS.Render;

  const chem = () => (S.vm && S.vm.chem) || null;
  // A pair by its two cards, whichever way round they come.
  const keyOf = (a, b) => [a.key, b.key].sort().join('|');
  const has = (p, key) => p.who.some((c) => c.key === key);
  const names = (p) => p.who[0].n.toUpperCase() + ' + ' + p.who[1].n.toUpperCase();
  const four = () => [S.vm.team.captain, S.vm.team.out[0], S.vm.team.out[1], S.vm.team.gk];
  const theirKit = () => (S.vm.rival && S.vm.rival.origin.kit) || FS.TEAMS[1];

  // ---------------------------------------------------------------- the picture
  // A diamond: captain on top, the two out at the sides, the keeper at the back.
  const NODE = [[293, 84], [20, 312], [566, 312], [293, 548]];
  const NW = 150;
  const NH = 160;
  // Which two, and the middle of their button. The two lines that cross are pulled apart.
  const LINKS = [[0, 1, 231, 277], [0, 2, 505, 277], [1, 2, 368, 390], [0, 3, 368, 302], [1, 3, 231, 510], [2, 3, 505, 510]];
  const centre = (i) => [NODE[i][0] + NW / 2, NODE[i][1] + NH / 2 - 6];
  const WIDE = [4, 9, 14, 19];

  function linksOf(team, pairs) {
    return LINKS.map(([i, j, x, y]) => {
      const key = keyOf(team[i], team[j]);
      return { i, j, x, y, key, pair: pairs.find((p) => p.key === key) || null };
    });
  }
  function strands(ctx, links, duos, picked) {
    const tiers = chem().tiers;
    ctx.save();
    ctx.lineCap = 'round';
    for (const l of links) {
      const a = centre(l.i);
      const b = centre(l.j);
      const t = l.pair ? l.pair.tier.n : 0;
      const draw = (color, w) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      };
      if (l.key === picked) draw('#ffffff', WIDE[t] + 8);
      ctx.globalAlpha = l.pair && l.pair.x ? 1 : 0.35;
      draw(tiers[t].color, WIDE[t]);
      ctx.globalAlpha = 1;
      const duo = duos.find((d) => d.key === l.key);
      if (!duo) continue;
      // Sparks running both ways: the duo is on.
      for (let n = 0; n < 6; n++) {
        const k = (S.t * 0.35 + n / 6) % 1;
        const u = n % 2 ? k : 1 - k;
        ctx.fillStyle = n % 2 ? '#ffffff' : duo.color;
        ctx.beginPath();
        ctx.arc(FS.lerp(a[0], b[0], u), FS.lerp(a[1], b[1], u), 4 + (n % 3), 0, FS.TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  // The middle of a line: the duo that plays on it, or the tier and the number.
  function knot(ctx, l, b, hot, duo, picked) {
    const tier = l.pair ? l.pair.tier : chem().tiers[0];
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    if (duo) {
      ctx.globalAlpha = 0.25 + Math.sin(S.t * 4) * 0.12;
      box(ctx, b.x - 6, b.y - 6, b.w + 12, b.h + 12, duo.color, null, 0, 22);
      ctx.globalAlpha = 1;
    }
    box(ctx, b.x, b.y, b.w, b.h, picked ? '#4a3d10' : '#14112a', hot ? YELLOW : picked ? '#ffffff' : duo ? duo.color : tier.color, hot || picked ? 5 : 3, 18);
    const bounce = duo ? Math.sin(S.t * 5) * 2 : 0;
    R().emoji(ctx, duo ? duo.icon : tier.icon, cx, cy - 11 + bounce, duo ? 34 : 26);
    say(ctx, l.pair ? l.pair.x : 0, cx, cy + 19, 24, duo ? duo.color : tier.color, b.w - 12);
  }
  function stand(ctx, c, i, kit, hot, lit) {
    const [x, y] = NODE[i];
    const cx = x + NW / 2;
    if (hot || lit) box(ctx, x + 8, y + 4, NW - 16, NH - 4, 'rgba(255,255,255,0.1)', hot ? YELLOW : 'rgba(255,255,255,0.45)', hot ? 4 : 2);
    person(ctx, c, cx, y + 120, 1.15, kit, hot ? 'cheer' : c.pos === 'gk' ? 'guard' : 'idle', S.t + c.num);
    box(ctx, x, y + 126, NW, 34, 'rgba(8,6,20,0.92)', null, 0, 8);
    say(ctx, c.n.toUpperCase(), cx, y + 144, 24, c.key === 'captain' ? YELLOW : '#ffffff', NW - 8);
  }

  // ---------------------------------------------------------------- bonds
  const PER = 6;
  const B = { tab: 'four', key: '', page: 0 };
  const six = () => linksOf(four(), chem().pairs).map((l) => l.pair).filter(Boolean);
  // Everybody who is not one of the starting six.
  const others = () => {
    const on = linksOf(four(), chem().pairs).map((l) => l.key);
    return chem().pairs.filter((p) => !on.includes(p.key));
  };
  const picked = () => {
    const list = B.tab === 'crew' ? others() : six();
    const best = () => list.reduce((a, p) => (!a || p.x > a.x ? p : a), null); // nobody asked: the strongest
    return list.find((p) => p.key === B.key) || best();
  };
  // A new visit: on the pair asked for, or the strongest of the player asked about.
  function visit() {
    B.tab = 'four';
    B.key = '';
    B.page = 0;
    if (!chem()) return;
    const q = S.extra;
    const want = chem().pairs.find((p) => p.key === q.key) || (q.who && (six().find((p) => has(p, q.who)) || chem().pairs.find((p) => has(p, q.who))));
    if (!want) return;
    B.key = want.key;
    const at = others().findIndex((p) => p.key === want.key);
    if (at >= 0) {
      B.tab = 'crew';
      B.page = Math.floor(at / PER);
    }
  }
  function choose(key, focus) {
    B.key = key;
    moved(focus, 'menu');
  }
  // A player: their strongest bond, and the next one each time again.
  function take(c) {
    const list = six().filter((p) => has(p, c.key));
    if (!list.length) return;
    const at = list.findIndex((p) => picked() && p.key === picked().key);
    choose(list[(at + 1) % list.length].key, 'who:' + c.key);
  }

  // bond.on: both start. Whether their duo is the one that plays is another matter.
  const plays = (p, id) => !!chem() && chem().duos.some((d) => d.key === p.key && d.id === id);
  // Why an open duo is not playing just now.
  function why(p) {
    if (!p.duo || plays(p, p.duo)) return '';
    const team = four();
    const out = p.who.filter((c) => !team.some((q) => q.key === c.key));
    if (out.length) return 'Not playing: ' + out.map((c) => c.n).join(' and ') + (out.length > 1 ? ' are' : ' is') + ' not in the line-up.';
    for (const c of p.who) {
      const d = chem().duos.find((q) => q.id !== 'friends' && q.key !== p.key && has(q, c.key));
      if (d) return 'Not playing: ' + c.n + ' is already in ' + d.name + ' with ' + d.who.find((q) => q.key !== c.key).n + '.';
    }
    return '';
  }
  const canLead = (p) => !!p.duo && !plays(p, p.duo) && chem().lead !== p.key && p.who.every((c) => four().some((q) => q.key === c.key));
  const openCount = (p) => p.story.filter((s) => s.open && s.id !== 'friends').length;

  // Where each of the pair's duos goes in the close-up.
  function storyRows(p) {
    let y = 244;
    return p.story.map((s) => {
      const h = s.id === 'friends' ? 36 : 86;
      const at = { s, x: 752, y, w: 496, h };
      y += h + 4;
      return at;
    });
  }
  const canPick = (p, s) => s.open && s.id !== 'friends' && p.duo !== s.id && openCount(p) > 1;
  function duoRow(ctx, p, s, b, hot, button) {
    const small = s.id === 'friends';
    if (button) box(ctx, b.x + 3, b.y + 4, b.w, b.h, 'rgba(0,0,0,0.5)', null, 0, 12);
    box(ctx, b.x, b.y, b.w, b.h, button ? '#2c2a46' : p.duo === s.id ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.05)', hot ? YELLOW : button ? GREEN : p.duo === s.id ? s.color : null, hot ? 5 : 3, 12);
    const y = b.y + (small ? b.h / 2 + 1 : 19);
    R().emoji(ctx, s.icon, b.x + 24, y, small ? 24 : 30);
    say(ctx, s.name, b.x + 48, y, small ? 22 : 26, s.open ? s.color : SOFT, 270, { align: 'left' });
    let word = s.have >= s.need && !s.open ? 'NEEDS ' + chem().tiers[1].icon : s.have + ' / ' + s.need;
    if (small && !s.open) word = 'NOT YET';
    if (s.open) word = p.duo === s.id ? (plays(p, s.id) ? '✓ PLAYING' : '✓ PICKED') : small && plays(p, s.id) ? '✓ ON' : 'OPEN';
    if (button) word = 'PLAY THIS DUO ▶';
    say(ctx, word, b.x + b.w - 12, y, 22, s.open || button ? GREEN : '#ffffff', 170, { align: 'right' });
    if (small) return;
    say(ctx, s.text, b.x + 14, b.y + 48, MIN, s.open ? '#ffffff' : SOFT, b.w - 24, { align: 'left', font: SANS });
    say(ctx, '✋ ' + s.counter, b.x + 14, b.y + 72, MIN, s.open ? PINK : 'rgba(255,154,138,0.75)', b.w - 24, { align: 'left', font: SANS });
  }
  function closeUp(ctx, p) {
    panel(ctx, 736, 86, 528, 624, p ? p.tier.color : undefined);
    if (!p) {
      R().emoji(ctx, '🤝', 1000, 290, 90);
      wrap(ctx, 'Nobody else has a history yet. Put people on the pitch together.', 1000, 400, 28, '#ffffff', 440, 3);
      return;
    }
    say(ctx, names(p), 1000, 112, 32, '#ffffff', 500, { italic: true });
    say(ctx, p.tier.icon + ' ' + p.tier.name, 752, 148, 28, p.tier.color, 380, { align: 'left' });
    say(ctx, p.next ? p.x + ' / ' + p.next.at : p.x, 1248, 148, 28, '#ffffff', 110, { align: 'right' });
    bar(ctx, 752, 168, 496, 14, p.along, p.tier.color);
    say(ctx, p.next ? p.next.left + ' to go: ' + p.next.name : 'As close as two people get.', 752, 200, 22, p.next ? '#ffffff' : YELLOW, 496, { align: 'left' });
    const fired = p.fired ? '  ·  duo used ' + p.fired + (p.fired > 1 ? ' times' : ' time') : '';
    say(ctx, p.games ? p.games + (p.games > 1 ? ' games' : ' game') + ' together, ' + p.wins + ' won' + fired : 'No games together yet.', 752, 226, MIN, SOFT, 496, { align: 'left', font: SANS });

    const rows = storyRows(p);
    for (const r of rows) if (!canPick(p, r.s)) duoRow(ctx, p, r.s, r, false, false);
    // Under them: what is in the way, then how to go on.
    const end = rows.length ? rows[rows.length - 1] : { y: 240, h: 0 };
    let y = end.y + end.h + 20;
    const limit = canLead(p) ? 616 : 700;
    const room = () => Math.floor((limit - y) / 24.8) + 1;
    const block = why(p);
    if (block && room() > 0) y = wrap(ctx, block, 752, y, MIN, YELLOW, 496, Math.min(2, room()), { align: 'left' }) + 4;
    for (const tip of p.tips) {
      if (room() < lines(ctx, tip, MIN, 496, 3).out.length) break;
      y = wrap(ctx, tip, 752, y, MIN, '#ffffff', 496, 3, { align: 'left' }) + 4;
    }
  }

  const rowBox = (i) => [16, 92 + i * 90, 704, 82];
  function bondRow(ctx, p, b, hot, on) {
    box(ctx, b.x, b.y, b.w, b.h, on ? '#3a3052' : '#1c1a32', hot ? YELLOW : on ? '#ffffff' : 'rgba(255,255,255,0.18)', hot || on ? 4 : 2, 12);
    box(ctx, b.x + 8, b.y + 10, 8, b.h - 20, p.tier.color, null, 0, 4);
    R().emoji(ctx, p.tier.icon, b.x + 48, b.y + b.h / 2, 36);
    say(ctx, names(p), b.x + 82, b.y + 26, 28, '#ffffff', 500, { align: 'left', italic: true });
    say(ctx, p.tier.name, b.x + 82, b.y + 60, 22, p.tier.color, 230, { align: 'left' });
    bar(ctx, b.x + 326, b.y + 53, 250, 14, p.along, p.tier.color);
    say(ctx, p.next ? p.x + ' / ' + p.next.at : 'MAX', b.x + b.w - 14, b.y + 60, 22, p.next ? SOFT : YELLOW, 110, { align: 'right' });
    const s = p.story.find((q) => q.id === p.duo);
    if (s) R().emoji(ctx, s.icon, b.x + b.w - 40, b.y + 28, 32);
  }

  function bondsItems() {
    const out = [backItem()];
    if (!chem()) return out;
    [['four', 'YOUR FOUR'], ['crew', 'THE CREW'], ['rival', 'THE RIVAL']].forEach(([id, label], i) => {
      const go = () => {
        B.tab = id;
        B.key = '';
        B.page = 0;
        moved('tab:' + id, 'menu');
      };
      out.push(item('tab:' + id, 580 + i * 228, 10, 224, 64, label, go, { size: 28, fill: B.tab === id ? '#4a3d10' : '#2c2a46', fg: B.tab === id ? YELLOW : '#ffffff' }));
    });
    if (B.tab === 'rival') return out;
    const p = picked();
    if (B.tab === 'four') {
      const team = four();
      for (const l of linksOf(team, chem().pairs)) {
        if (!l.pair) continue;
        const on = !!p && p.key === l.key;
        const duo = chem().duos.find((d) => d.key === l.key);
        out.push(item('bond:' + l.key, l.x - 46, l.y - 33, 92, 66, names(l.pair), () => choose(l.key, 'bond:' + l.key), { first: on, draw: (ctx, it, hot) => knot(ctx, l, it, hot, duo, on) }));
      }
      team.forEach((c, i) => {
        const [x, y] = NODE[i];
        out.push(item('who:' + c.key, x, y, NW, NH, c.n, () => take(c), { draw: (ctx, it, hot) => stand(ctx, c, i, mine(), hot, !!p && has(p, c.key)) }));
      });
    } else {
      const list = others();
      const n = Math.max(1, Math.ceil(list.length / PER));
      list.slice((B.page % n) * PER, ((B.page % n) + 1) * PER).forEach((q, i) => {
        const b = rowBox(i);
        const on = !!p && p.key === q.key;
        out.push(item('bond:' + q.key, b[0], b[1], b[2], b[3], names(q), () => choose(q.key, 'bond:' + q.key), { first: on, draw: (ctx, it, hot) => bondRow(ctx, q, it, hot, on) }));
      });
      if (n > 1) {
        const more = () => {
          B.page = (B.page + 1) % n;
          B.key = list[B.page * PER].key;
          moved('more', 'menu');
        };
        out.push(item('more', 16, 636, 260, 74, 'MORE ' + ((B.page % n) + 1) + '/' + n + ' ▶', more, { size: 30 }));
      }
    }
    if (p) {
      for (const r of storyRows(p)) {
        if (!canPick(p, r.s)) continue;
        out.push(item('duo:' + r.s.id, r.x, r.y, r.w, r.h, r.s.name, () => send({ a: 'duo', key: p.key, id: r.s.id }), { draw: (ctx, it, hot) => duoRow(ctx, p, r.s, it, hot, true) }));
      }
      if (canLead(p)) out.push(item('lead', 752, 634, 496, 68, 'LEAD WITH THIS ONE', () => send({ a: 'duo', key: p.key, id: p.duo }), { fill: '#1f7a4c', size: 32 }));
    }
    return out;
  }

  // What the tiers are, in the corner nobody stands in.
  function ladder(ctx) {
    chem().tiers.forEach((t, i) => {
      const y = 584 + i * 32;
      R().emoji(ctx, t.icon, 32, y, 22);
      say(ctx, t.name, 52, y, MIN, t.color, 190, { align: 'left' });
      say(ctx, t.at, 270, y, MIN, SOFT, 40, { align: 'right' });
    });
  }
  function playing(ctx) {
    say(ctx, 'PLAYING NOW', 590, 584, MIN, SOFT, 240);
    const duos = chem().duos;
    if (!duos.length) return wrap(ctx, 'No duos yet.', 590, 620, 22, '#ffffff', 240, 2);
    duos.forEach((d, i) => say(ctx, d.icon + ' ' + d.name, 590, 616 + i * 32, 22, d.color, 250));
  }
  function rivalSide(ctx) {
    const them = chem().rival;
    const team = S.vm.rival.team;
    // In the same places as yours: captain, two out, keeper.
    const gk = team.find((c) => c.pos === 'gk') || team[0];
    const cap = team.find((c) => c.key === 'captain' && c !== gk) || team.find((c) => c !== gk);
    const order = [cap].concat(team.filter((c) => c !== cap && c !== gk), gk);
    const links = linksOf(order, them.pairs);
    strands(ctx, links, them.duos, '');
    for (const l of links) {
      const duo = them.duos.find((d) => d.key === l.key);
      if (l.pair && (l.pair.x || duo)) knot(ctx, l, { x: l.x - 46, y: l.y - 33, w: 92, h: 66 }, false, duo, false);
    }
    order.forEach((c, i) => stand(ctx, c, i, theirKit(), false, false));
    say(ctx, rivalName().toUpperCase(), 24, 110, 34, RED, 250, { align: 'left', italic: true });
    say(ctx, 'and their four', 24, 144, MIN, SOFT, 250, { align: 'left', font: SANS });

    panel(ctx, 736, 86, 528, 624, RED);
    say(ctx, 'THEIR DUOS', 1000, 116, 32, '#ffffff', 500, { italic: true });
    if (!them.duos.length) {
      R().emoji(ctx, '🤷', 1000, 300, 90);
      wrap(ctx, 'None yet. They are working on it, the same way you are.', 1000, 410, 28, '#ffffff', 440, 3);
      return;
    }
    them.duos.slice(0, 2).forEach((d, i) => {
      const y = 140 + i * 272;
      box(ctx, 748, y, 504, 262, 'rgba(255,255,255,0.06)', d.color, 3, 12);
      R().emoji(ctx, d.icon, 790, y + 40, 46);
      say(ctx, d.name, 826, y + 28, 32, d.color, 410, { align: 'left', italic: true });
      say(ctx, names(d), 826, y + 64, 24, '#ffffff', 410, { align: 'left' });
      wrap(ctx, d.text, 764, y + 108, 22, '#ffffff', 472, 2, { align: 'left' });
      say(ctx, d.counter ? 'HOW TO STOP IT' : 'ONLY FOR SHOW', 764, y + 180, 22, GREEN, 472, { align: 'left' });
      if (d.counter) wrap(ctx, d.counter, 764, y + 214, 22, PINK, 472, 2, { align: 'left' });
    });
  }
  function bondsBg(ctx) {
    backdrop(ctx);
    title(ctx, 'TEAM CHEMISTRY', 350);
    if (!chem()) return say(ctx, 'Nothing here yet. Play a match together.', 640, 360, 34, SOFT, 900);
    if (B.tab === 'rival') return rivalSide(ctx);
    const p = picked();
    if (B.tab === 'four') {
      strands(ctx, linksOf(four(), chem().pairs), chem().duos, p ? p.key : '');
      say(ctx, 'Tap a line', 24, 112, 22, '#ffffff', 250, { align: 'left', font: SANS });
      say(ctx, 'or a player.', 24, 140, 22, '#ffffff', 250, { align: 'left', font: SANS });
      ladder(ctx);
      playing(ctx);
    } else if (!others().length) {
      wrap(ctx, 'Everybody with a history is already on the pitch.', 368, 340, 30, '#ffffff', 600, 3);
    }
    closeUp(ctx, p);
  }
  SCREENS.bonds = { items: bondsItems, bg: bondsBg, fresh: () => !S.t && visit() };

  // ---------------------------------------------------------------- the news
  const READY = 1.3; // seconds until the button is there; a tap brings it sooner
  const N = { i: 0, from: 0 };
  const newsList = () => S.extra.news || [];
  const current = () => newsList()[N.i] || null;
  const age = () => S.t - N.from;
  function onward() {
    if (N.i + 1 >= newsList().length) return send({ a: 'bonded' });
    N.i++;
    N.from = S.t;
    moved('', 'ok');
  }
  function newsItems() {
    if (age() < READY) return [];
    const more = N.i + 1 < newsList().length;
    return [main('next', 440, 622, 400, 80, more ? 'NEXT ▶' : 'CONTINUE ▶', onward, { size: 36 })];
  }
  // What it means from now on, in one sentence.
  function meaning(n) {
    if (n.k === 'duo') return n.duo.text + (n.duo.id === 'friends' ? '' : plays(n.pair, n.duo.id) ? ' It is on now.' : ' Find it in TEAM CHEMISTRY.');
    const duo = n.pair.story.find((s) => s.id === n.pair.duo);
    if (duo && n.tier.n === 2) return duo.name + ' hits harder from now on.';
    if (duo && n.tier.n === 3) return duo.name + ' comes round sooner from now on.';
    return n.tier.text;
  }
  function chemnewsBg(ctx) {
    const n = current();
    backdrop(ctx, n ? (n.duo || n.tier).color : YELLOW);
    if (!n) return;
    const big = n.duo || n.tier;
    const t = age();
    const inward = FS.clamp(t / 0.45, 0, 1);
    const slam = FS.clamp((t - 0.35) / 0.25, 0, 1);
    rays(ctx, 640, 290, 620, 'rgba(255,255,255,' + 0.07 * slam + ')', S.t);
    shout(ctx, n.duo ? 'NEW SIGNATURE DUO' : n.tier.n === 1 ? 'A NEW BOND' : 'CLOSER THAN EVER', 640, 58, 58, 900);
    if (newsList().length > 1) say(ctx, N.i + 1 + ' / ' + newsList().length, 1256, 48, 30, '#ffffff', 120, { align: 'right' });
    // The two of them walk in from the sides.
    n.pair.who.forEach((c, i) => {
      const x = 640 + (i ? 1 : -1) * (320 + (1 - inward) * 260);
      person(ctx, c, x, 396, 2.7, mine(), slam >= 1 ? 'cheer' : 'idle', S.t + i);
      say(ctx, c.n.toUpperCase(), x, 432, 38, '#ffffff', 420, { italic: true });
    });
    if (!slam) return;
    const pop = 1 + (1 - slam) * 0.8;
    ctx.save();
    ctx.globalAlpha = slam;
    ctx.translate(640, 256);
    ctx.scale(pop, pop);
    R().emoji(ctx, big.icon, 0, Math.sin(S.t * 3) * 6, 150);
    ctx.restore();
    ctx.globalAlpha = slam;
    shout(ctx, big.name, 640, 500, 82, 1100, { color: big.color });
    wrap(ctx, meaning(n), 640, 562, 28, '#ffffff', 1000, 2);
    ctx.globalAlpha = 1;
  }
  const chemnewsTop = (ctx) => current() && age() > 0.35 && confetti(ctx, S.t);
  SCREENS.chemnews = {
    items: newsItems,
    bg: chemnewsBg,
    top: chemnewsTop,
    back: onward,
    busy: () => age() < READY,
    skip: () => {
      N.from = S.t - READY;
      S.since = S.t; // the same finger must not also press the button
    },
    sounds: (beat) => beat('bond' + N.i, N.from + 0.35, current() && current().duo ? 'full' : 'star'),
    fresh: () => {
      if (S.t) return;
      N.i = 0;
      N.from = 0;
    },
  };

  // ---------------------------------------------------------------- the crew
  const wrapScreen = (name, how) => {
    const sc = SCREENS[name];
    const was = Object.assign({}, sc);
    for (const k of Object.keys(how)) sc[k] = how[k](was[k]);
  };
  // The bench player being held up, as the crew screen works it out.
  function coming() {
    const bench = S.vm.team.bench;
    let id = S.sel;
    const f = S.extra.fresh;
    if (!id && f && !S.done) {
      const want = typeof f === 'string' ? f : f.id;
      const c = bench.find((b) => b.id === want || b.key === want) || (f === true && bench[bench.length - 1]);
      id = c && c.id;
    }
    return bench.find((c) => c.id === id) || null;
  }
  function bondsButton() {
    const go = () => send({ a: 'bonds' });
    if (coming()) return item('bonds', 576, 10, 134, 64, 'BONDS', go, { size: 28 });
    const draw = (ctx, b, hot) => {
      box(ctx, b.x + 4, b.y + 5, b.w, b.h, 'rgba(0,0,0,0.5)');
      box(ctx, b.x, b.y, b.w, b.h, '#2c2a46', hot ? YELLOW : '#111111', 4);
      const duos = chem().duos;
      say(ctx, 'TEAM CHEMISTRY ▸', b.x + b.w / 2, b.y + 21, 26, '#ffffff', b.w - 16, { italic: true });
      const on = duos.map((d) => (d.id === 'friends' && duos.length > 1 ? d.icon : d.icon + ' ' + d.name)).join('   ');
      say(ctx, on || 'No duos yet', b.x + b.w / 2, b.y + 48, MIN, on ? YELLOW : SOFT, b.w - 16);
    };
    return item('bonds', 430, 10, 396, 64, 'TEAM CHEMISTRY', go, { draw });
  }
  // What one swap does, in as many words as fit under a card.
  function swapChip(ctx, q, x, w) {
    const parts = (short) => {
      const out = [];
      for (const d of q.gain) out.push(['+' + d.icon + (short > 1 ? '' : ' ' + d.name), GREEN]);
      for (const d of q.lose) out.push(['-' + d.icon + (short > 0 ? '' : ' ' + d.name), PINK]);
      if (q.bond) out.push([(q.bond > 0 ? '▲' : '▼') + Math.abs(q.bond), q.bond > 0 ? GREEN : PINK]);
      return out.length ? out : [['SAME BONDS', SOFT]];
    };
    ctx.font = MIN + 'px ' + C.LOUD;
    const wide = (l) => l.reduce((a, p) => a + ctx.measureText(p[0]).width + 12, -12);
    let short = 0;
    while (short < 2 && wide(parts(short)) > w - 12) short++;
    const l = parts(short);
    const k = Math.min(1, (w - 12) / wide(l));
    box(ctx, x, 429, w, 26, 'rgba(8,6,20,0.94)', 'rgba(255,255,255,0.22)', 1.5, 8);
    let at = x + w / 2 - (wide(l) * k) / 2;
    for (const [s, color] of l) {
      const sw = ctx.measureText(s).width * k;
      say(ctx, s, at, 443, MIN, color, sw + 1, { align: 'left' });
      at += sw + 12 * k;
      ctx.font = MIN + 'px ' + C.LOUD;
    }
  }
  function swaps(ctx) {
    const c = coming();
    const all = c && chem().swaps[c.id];
    if (!all) return;
    const t = S.vm.team;
    [t.gk, t.captain].concat(t.out).forEach((s, i) => {
      if (s.key === 'captain' || (s.pos === 'gk') !== (c.pos === 'gk') || !all[s.id]) return;
      // The first column shares its strip with the word BENCH.
      swapChip(ctx, all[s.id], i ? 16 + i * 315 + 2 : 92, i ? 299 : 225);
    });
  }
  wrapScreen('lineup', {
    items: (was) => () => (chem() && S.pick === null ? was().concat(bondsButton()) : was()),
    bg: (was) => (ctx) => {
      was(ctx);
      if (chem()) swaps(ctx);
    },
  });

  // ---------------------------------------------------------------- the card
  wrapScreen('profile', {
    items: (was) => () => {
      const out = was();
      const c = S.extra.profile && S.extra.profile.card;
      const p = !S.flip && chem() && c && chem().pairs.find((q) => has(q, c.key));
      if (!p) return out;
      const other = p.who.find((q) => q.key !== c.key);
      const draw = (ctx, b, hot) => {
        box(ctx, b.x + 4, b.y + 5, b.w, b.h, 'rgba(0,0,0,0.5)');
        box(ctx, b.x, b.y, b.w, b.h, '#2c2a46', hot ? YELLOW : p.tier.color, 4);
        say(ctx, 'BEST BOND: ' + other.n.toUpperCase(), b.x + b.w / 2, b.y + 27, 24, '#ffffff', b.w - 20, { italic: true });
        say(ctx, p.tier.icon + ' ' + p.tier.name + ' ▸', b.x + b.w / 2, b.y + 57, 26, p.tier.color, b.w - 20);
      };
      return out.concat(item('bonds', 636, 628, 354, 80, 'BEST BOND', () => send({ a: 'bonds', who: c.key }), { draw }));
    },
  });

  // ---------------------------------------------------------------- the rivalry
  function theirDuos(ctx) {
    const duos = chem().rival.duos;
    panel(ctx, 16, 628, 1004, 80, RED);
    say(ctx, 'THEIR DUOS', 34, 669, 28, RED, 170, { align: 'left', italic: true });
    if (!duos.length) return say(ctx, 'None yet.', 230, 669, 24, SOFT, 700, { align: 'left', font: SANS });
    duos.slice(0, 2).forEach((d, i) => {
      const x = 226 + i * 396;
      R().emoji(ctx, d.icon, x + 18, 668, 34);
      say(ctx, d.name, x + 46, 654, 26, d.color, 340, { align: 'left' });
      say(ctx, names(d), x + 46, 686, MIN, '#ffffff', 340, { align: 'left' });
    });
  }
  wrapScreen('rivalry', {
    bg: (was) => (ctx) => {
      was(ctx);
      if (chem() && S.rtab === 'crew') theirDuos(ctx);
    },
  });

  // ---------------------------------------------------------------- full time
  // One quiet strip under the buttons, where neither career's box nor its buttons are.
  function drawResult(ctx, t, done) {
    if (!done) return;
    const gains = done.gains.filter((g) => g.gained > 0).sort((a, b) => b.gained - a.gained).slice(0, 2);
    const used = (you) => done.fired.filter((f) => f.you === you && f.n > 0);
    const list = (l) => l.map((f) => f.icon + ' x' + f.n).join('  ');
    const yours = used(true);
    const theirs = used(false);
    if (!gains.length && !yours.length && !theirs.length) return;
    const tiers = FS.Chemistry.TIERS;
    const k = FS.clamp((t - 0.35) / 1.15, 0, 1);
    ctx.save();
    box(ctx, 8, 694, 1264, 25, 'rgba(10,8,24,0.95)', 'rgba(255,255,255,0.2)', 1.5, 8);
    say(ctx, 'CHEMISTRY', 20, 707, MIN, YELLOW, 108, { align: 'left' });
    gains.forEach((g, i) => {
      const x = 140 + i * 376;
      const up = g.after.tier > g.before.tier;
      const tier = tiers[g.after.tier];
      const words = names(g) + '  +' + g.gained + (up ? ' ' + tier.icon : '');
      say(ctx, words, x, 707, MIN, up ? tier.color : '#ffffff', 260, { align: 'left' });
      ctx.font = MIN + 'px ' + C.LOUD;
      const at = x + Math.min(260, ctx.measureText(words).width) + 10; // the bar stays by its words
      const next = tiers[g.after.tier + 1];
      const along = (v) => (next ? FS.clamp((v - tier.at) / (next.at - tier.at), 0, 1) : 1);
      bar(ctx, at, 701, 90, 11, FS.lerp(up ? 0 : along(g.before.x), along(g.after.x), k), tier.color);
    });
    const words = [yours.length ? 'DUOS ' + list(yours) : '', theirs.length ? 'THEIRS ' + list(theirs) : ''].filter(Boolean).join('   ·   ');
    if (words) say(ctx, words, 1258, 707, MIN, '#ffffff', 360, { align: 'right' });
    ctx.restore();
  }

  FS.ChemView = { drawResult };
})();
