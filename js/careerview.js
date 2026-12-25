'use strict';
// Fight Soccer — Road to Legend: the career's screens. docs/legends/career-interface.md
// It draws what it is given and turns taps and keys into actions. Nothing else.
(function () {
  const FS = window.FS;
  const SANS = 'Arial, sans-serif';
  const LOUD = 'Impact, "Arial Black", "Helvetica Neue", sans-serif';
  const MIN = 15; // smaller than this cannot be read on a phone
  const YELLOW = '#ffe600';
  const GREEN = '#6dfc9a';
  const RED = '#ff6b5a';
  const SOFT = 'rgba(255,255,255,0.72)';
  const POS = { gk: ['KEEPER', '#ffb703'], def: ['DEFENDER', '#5cc8ff'], fwd: ['FORWARD', '#ff6b5a'] };
  const RATING = { spd: 'SPD', sho: 'SHO', pas: 'PAS', skl: 'SKL', str: 'STR', ref: 'REF', div: 'DIV', thr: 'THR' };
  const BEST = { spd: 'SPEED', sho: 'SHOOTING', pas: 'PASSING', skl: 'SKILL', str: 'STRENGTH', ref: 'REFLEXES', div: 'DIVING', thr: 'THROWING' };
  const XP_AT = [0, 40, 80];
  // Kits for people who come without one: the locals and the king of the street.
  const LOCALS = { c1: '#d43b2a', c2: '#f2f2f2', shorts: '#22222c', socks: '#f2f2f2', gk: '#ffb703' };
  const KING = { c1: '#20202c', c2: '#ffd60a', shorts: '#20202c', socks: '#ffd60a', gk: '#ffb703' };
  // When the pack does what, in seconds.
  const BURST = 0.9;
  const FLIP = 1.25;
  const GAP = 0.4;
  const TURN = 0.3;
  const REVEAL = FLIP + GAP * 2 + TURN;
  // When the bars on the growth screen start and stop filling.
  const FILL = 0.5;
  const FILLED = 1.7;

  const S = {
    screen: '',
    vm: null,
    extra: {},
    t: 0, // seconds on this screen
    since: 0, // when what is on show came up: presses that early are ignored
    focus: '',
    keys: false,
    sent: false, // an action has gone, and nobody has answered yet
    pick: null, // the origin or card waiting for a second yes
    swap: null, // the bench player waiting for a place
    skip: false,
    heard: {},
  };

  const R = () => FS.Render;
  const sfx = (n) => FS.Audio && FS.Audio.sfx(n);
  const V = {};
  V.on = () => {};
  V.screen = '';

  // ---------------------------------------------------------------- showing
  function fresh() {
    S.since = S.t;
    S.sent = false;
    S.pick = null;
    S.swap = null;
  }
  V.open = function (screen, vm, extra) {
    S.screen = V.screen = screen;
    S.vm = vm || null;
    S.extra = extra || {};
    S.t = 0;
    S.focus = '';
    S.skip = false;
    S.heard = {};
    fresh();
  };
  V.refresh = function (vm, extra) {
    S.vm = vm || S.vm;
    if (extra) S.extra = extra;
    fresh();
  };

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
  const panel = (ctx, x, y, w, h, edge) => box(ctx, x, y, w, h, 'rgba(14,12,28,0.92)', edge || 'rgba(255,255,255,0.16)', edge ? 4 : 2, 16);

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
  // Wrapped words, at most `rows` of them. Returns the y under the last one.
  function wrap(ctx, s, x, y, size, color, max, rows, o) {
    o = Object.assign({ stroke: false, font: SANS }, o);
    let out = breaks(ctx, s, size, max, o);
    while (out.length > rows && size > MIN) out = breaks(ctx, s, --size, max, o);
    if (out.length > rows) out.splice(rows - 1, out.length, out.slice(rows - 1).join(' '));
    for (const l of out) {
      say(ctx, l, x, y, size, color, max, o);
      y += size * 1.28;
    }
    return y;
  }
  // The loud kind of heading: yellow on a red shadow, like the game's logo.
  function shout(ctx, s, x, y, size, max, o) {
    o = Object.assign({ italic: true }, o);
    say(ctx, s, x + 4, y + 5, size, '#d4202a', max, o);
    say(ctx, s, x, y, size, o.color || YELLOW, max, Object.assign(o, { stroke: '#111111' }));
  }

  const kitFor = (card, kit) => {
    const k = kit || FS.TEAMS[0];
    return card.pos === 'gk' ? { c1: k.gk, c2: '#18181f', shorts: '#18181f', socks: k.gk } : k;
  };
  const mine = () => (S.vm && S.vm.origin && S.vm.origin.kit) || FS.TEAMS[0];
  const theirs = () => (S.vm && S.vm.rival && S.vm.rival.origin.kit) || LOCALS;
  const rivalName = () => (S.vm && S.vm.rival ? S.vm.rival.origin.name : 'YOUR RIVAL');
  // The kit of whoever is in a match of this kind.
  const kitOfKind = (kind) => (kind === 'rival' || kind === 'derby' ? theirs() : kind === 'boss' ? KING : LOCALS);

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

  function bar(ctx, x, y, w, h, k, color) {
    box(ctx, x, y, w, h, '#05040c', null, 0, h / 2);
    const f = FS.clamp(k, 0, 1) * (w - 4);
    if (f >= 1) box(ctx, x + 2, y + 2, Math.max(h - 4, f), h - 4, color || YELLOW, null, 0, (h - 4) / 2);
  }
  // Level, XP in numbers and the bar under them.
  function xpBar(ctx, c, x, y, w) {
    say(ctx, 'LEVEL ' + c.level, x, y, 18, '#ffffff', w * 0.45, { align: 'left' });
    say(ctx, c.next ? 'XP ' + c.xp + ' / ' + c.next : 'XP ' + c.xp + ' · MAX', x + w, y, 17, SOFT, w * 0.52, { align: 'right' });
    bar(ctx, x, y + 14, w, 12, c.next ? (c.xp - c.from) / (c.next - c.from) : 1, c.next ? YELLOW : GREEN);
  }

  // A player card. o: kit, hot (cheering, lit edge), edge
  function playerCard(ctx, c, x, y, w, h, o) {
    const pos = POS[c.pos];
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, o.hot ? '#2e2a52' : '#1c1a32');
    ctx.save();
    ctx.clip();
    ctx.fillStyle = pos[1];
    ctx.fillRect(x, y, w, 40);
    const feet = y + h * 0.46;
    const glow = ctx.createRadialGradient(x + w / 2, feet - h * 0.2, 4, x + w / 2, feet - h * 0.2, h * 0.3);
    glow.addColorStop(0, 'rgba(255,255,255,0.3)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y + 40, w, h * 0.5);
    ctx.restore();
    say(ctx, pos[0], x + 12, y + 21, 20, '#111111', w - 70, { align: 'left' });
    say(ctx, c.ovr, x + w - 12, y + 21, 30, '#111111', 46, { align: 'right' });
    person(ctx, c, x + w / 2, feet, h / 232, o.kit, o.hot ? 'cheer' : 'idle', S.t + c.num);
    if (c.boost.plus) {
      // Beside the legs, clear of the face.
      const bx = x + w - 76;
      const by = feet - 76;
      box(ctx, bx, by, 70, 46, GREEN, '#111111', 2, 8);
      say(ctx, '+' + c.boost.plus, bx + 35, by + 16, 24, '#111111', 62);
      say(ctx, c.boost.stat, bx + 35, by + 35, 15, '#111111', 64);
    }
    say(ctx, c.n.toUpperCase(), x + w / 2, y + h * 0.518, 32, '#ffffff', w - 20, { italic: true });
    say(ctx, (c.key === 'captain' ? '★ CAPTAIN  ·  ' : 'NUMBER ') + c.num, x + w / 2, y + h * 0.571, 16, c.key === 'captain' ? YELLOW : SOFT, w - 20);
    special(ctx, c, x + w / 2, y + h * 0.63, 22, YELLOW, w - 16);
    wrap(ctx, c.special.tip, x + w / 2, y + h * 0.683, 16, '#ffffff', w - 22, h < 465 ? 2 : 3);
    const keys = Object.keys(c.stats);
    const step = (w - 20) / keys.length;
    keys.forEach((k, i) => {
      const cx = x + 10 + step * (i + 0.5);
      const v = c.stats[k];
      say(ctx, v, cx, y + h * 0.82, 22, v >= 90 ? GREEN : v >= 80 ? '#ffffff' : '#ff9d5c', step - 3);
      say(ctx, RATING[k] || k.toUpperCase(), cx, y + h * 0.858, 15, SOFT, step - 3);
    });
    xpBar(ctx, c, x + 12, y + h - 40, w - 24);
    box(ctx, x, y, w, h, null, o.edge || (o.hot ? YELLOW : 'rgba(255,255,255,0.22)'), o.hot || o.edge ? 5 : 2);
  }
  // The back of a card, before it flips.
  function cardBack(ctx, x, y, w, h) {
    box(ctx, x, y, w, h, '#2a1c4e', YELLOW, 6);
    box(ctx, x + 16, y + 16, w - 32, h - 32, null, 'rgba(255,230,0,0.4)', 3);
    R().emoji(ctx, '⚽', x + w / 2, y + h / 2 - 20, 90);
    say(ctx, 'RIO SCOUTS', x + w / 2, y + h / 2 + 70, 28, YELLOW, w - 50, { italic: true });
  }

  // A speech bubble; `tail` is the x its point is under.
  function bubble(ctx, s, x, y, w, h, tail, size) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tail - 14, y + h - 2);
    ctx.lineTo(tail - 4, y + h + 20);
    ctx.lineTo(tail + 16, y + h - 2);
    ctx.fill();
    box(ctx, x, y, w, h, '#ffffff', null, 0, 18);
    const rows = Math.max(1, Math.floor((h - 8) / (size * 1.28)));
    const n = Math.min(rows, breaks(ctx, s, size, w - 28, { font: SANS }).length);
    wrap(ctx, s, x + w / 2, y + h / 2 - ((n - 1) * size * 1.28) / 2, size, '#111111', w - 28, rows);
  }

  function rays(ctx, x, y, r, color, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.25);
    ctx.fillStyle = color;
    for (let i = 0; i < 12; i++) {
      ctx.rotate(FS.TAU / 12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r, -r * 0.09);
      ctx.lineTo(r, r * 0.09);
      ctx.fill();
    }
    ctx.restore();
  }
  function confetti(ctx, t) {
    const colors = [YELLOW, '#19e6ff', GREEN, '#ff7ad9', RED];
    for (let i = 0; i < 70; i++) {
      const x = (i * 197) % FS.W;
      const y = ((i * 83 + t * (80 + (i % 7) * 25)) % (FS.H + 40)) - 20;
      ctx.save();
      ctx.translate(x + Math.sin(t * 2 + i) * 14, y);
      ctx.rotate(t * 3 + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-6, -3, 12, 6);
      ctx.restore();
    }
  }

  function backdrop(ctx, glow) {
    ctx.drawImage(FS.Venues.get('rio'), 0, 0, FS.W, FS.H);
    ctx.fillStyle = 'rgba(12,8,28,0.84)';
    ctx.fillRect(0, 0, FS.W, FS.H);
    // Two slanted stripes of the crew's colour.
    ctx.fillStyle = glow || mine().c1;
    ctx.globalAlpha = 0.16;
    for (const x of [820, 1010]) {
      ctx.beginPath();
      ctx.moveTo(x + 260, 0);
      ctx.lineTo(x + 380, 0);
      ctx.lineTo(x + 120, FS.H);
      ctx.lineTo(x, FS.H);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function dim(ctx, a) {
    ctx.fillStyle = 'rgba(4,3,10,' + a + ')';
    ctx.fillRect(0, 0, FS.W, FS.H);
  }

  // ---------------------------------------------------------------- buttons
  // o: fill, fg, size, off (shown but dead), first (where the focus starts),
  // draw(ctx, item, hot) for items that are not plain buttons.
  const item = (id, x, y, w, h, label, act, o) => Object.assign({ id, x, y, w, h, label, act }, o);
  const backItem = (label) => item('back', 20, 14, 150, 58, label || '◀ BACK', back, { size: 24 });

  function paint(ctx, b, hot) {
    if (b.draw) return b.draw(ctx, b, hot);
    box(ctx, b.x + 4, b.y + 6, b.w, b.h, 'rgba(0,0,0,0.5)');
    ctx.globalAlpha = b.off ? 0.4 : 1;
    box(ctx, b.x, b.y, b.w, b.h, b.fill || '#2c2a46', '#111111', 4);
    say(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 28, b.fg || '#ffffff', b.w - 20, { italic: true });
    ctx.globalAlpha = 1;
  }
  // The one big thing to do next, with a slow pulse so the eye finds it.
  const main = (id, x, y, w, h, label, act, o) => item(id, x, y, w, h, label, act, Object.assign({ first: true, fill: YELLOW, fg: '#111111', size: 36 }, o));

  function send(a) {
    S.sent = true;
    sfx(a.a === 'back' ? 'back' : 'ok');
    V.on(a);
  }
  function ask(what) {
    S.pick = what;
    S.since = S.t;
    S.focus = '';
    sfx('ok');
  }
  function cancel() {
    S.pick = null;
    S.swap = null;
    S.since = S.t;
    S.focus = '';
    sfx('back');
  }
  function back() {
    if (S.pick !== null || S.swap !== null) return cancel();
    // News and the XP bars have nowhere to go back to: back means carry on.
    send({ a: S.screen === 'news' || S.screen === 'growth' ? 'next' : 'back' });
  }

  // ---------------------------------------------------------------- origin
  const originBox = (i) => [24 + i * 312, 112, 296, 500];
  function originCard(ctx, o, b, hot) {
    const { x, y, w, h } = b;
    const k = o.origin.kit;
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, hot ? '#2e2a52' : '#1c1a32');
    ctx.save();
    ctx.clip();
    ctx.fillStyle = k.c1;
    ctx.fillRect(x, y, w, 80);
    ctx.fillStyle = k.c2;
    ctx.fillRect(x, y + 80, w, 7);
    rays(ctx, x + w / 2, y + 225, 190, 'rgba(255,255,255,0.05)', hot ? S.t : 0);
    ctx.restore();
    say(ctx, o.origin.name.toUpperCase(), x + w / 2, y + 34, 40, R().ink(k.c1), w - 24, { italic: true });
    say(ctx, o.origin.kind === 'city' ? 'A CITY CREW' : 'A COUNTRY CREW', x + w / 2, y + 64, 16, R().ink(k.c1), w - 24);
    person(ctx, o.captain, x + w / 2, y + 282, 1.95, k, hot ? 'cheer' : 'idle', S.t + o.captain.num);
    say(ctx, o.captain.n.toUpperCase(), x + w / 2, y + 312, 34, '#ffffff', w - 24, { italic: true });
    say(ctx, 'captains ' + o.origin.crew, x + w / 2, y + 344, 18, SOFT, w - 24, { font: SANS });
    box(ctx, x + 10, y + 366, w - 20, 124, 'rgba(255,80,60,0.16)', 'rgba(255,107,90,0.6)', 2);
    person(ctx, o.rivalCaptain, x + 54, y + 478, 1.05, o.rival.kit, 'guard', S.t);
    say(ctx, 'YOU MEET', x + 188, y + 388, 17, RED, 178);
    say(ctx, o.rival.name.toUpperCase(), x + 188, y + 422, 32, '#ffffff', 178, { italic: true });
    say(ctx, o.rivalCaptain.n, x + 188, y + 456, 20, YELLOW, 178);
    box(ctx, x, y, w, h, null, hot ? YELLOW : 'rgba(255,255,255,0.22)', hot ? 5 : 2);
  }
  function originItems() {
    const list = S.extra.origins || [];
    if (S.pick !== null) {
      const replace = !!S.extra.replace;
      return [
        item('no', 220, 586, 360, 72, 'NOT YET', cancel, { first: replace }),
        main('yes', 700, 586, 360, 72, replace ? 'ERASE AND START' : "LET'S GO!", () => send({ a: 'start', origin: list[S.pick].origin.id }), { first: !replace, size: 34 }),
      ];
    }
    return [backItem()].concat(list.map((o, i) => {
      const b = originBox(i);
      return item('origin:' + o.origin.id, b[0], b[1], b[2], b[3], o.origin.name, () => ask(i), { first: i === 0, draw: (ctx, it, hot) => originCard(ctx, o, it, hot) });
    }));
  }
  function originBg(ctx) {
    backdrop(ctx, '#ff7a1a');
    shout(ctx, 'PICK YOUR ROOTS', 196, 46, 52, 560, { align: 'left' });
    say(ctx, 'One cage in Rio. One crew. One rival who will not let it go.', 1256, 46, 20, '#ffffff', 480, { align: 'right', font: SANS });
    const note = S.extra.broken ? 'Your saved career could not be read. A new one replaces it.' : S.extra.replace ? 'You already have a career. A new one erases it.' : 'Tap a crew to meet them.';
    say(ctx, note, 640, 660, 22, S.extra.broken || S.extra.replace ? '#ff9a8a' : SOFT, 1200, { font: SANS });
  }
  function originConfirm(ctx) {
    const o = (S.extra.origins || [])[S.pick];
    dim(ctx, 0.85);
    panel(ctx, 120, 40, 1040, 640, YELLOW);
    shout(ctx, o.origin.name.toUpperCase() + ' v ' + o.rival.name.toUpperCase(), 640, 92, 54, 960);
    say(ctx, o.origin.kind === 'city' ? 'A CITY DERBY' : 'AN INTERNATIONAL GRUDGE MATCH', 640, 136, 20, SOFT, 700);
    [[o.captain, o.origin, 380, 'YOUR CAPTAIN', GREEN, 'cheer'], [o.rivalCaptain, o.rival, 900, 'YOUR RIVAL', RED, 'guard']].forEach((p) => {
      const c = p[0];
      say(ctx, p[3], p[2], 172, 22, p[4], 420);
      person(ctx, c, p[2], 388, 2.3, p[1].kit, p[5], S.t + c.num);
      say(ctx, c.n.toUpperCase(), p[2], 422, 40, '#ffffff', 420, { italic: true });
      special(ctx, c, p[2], 462, 24, YELLOW, 420);
      wrap(ctx, c.special.tip, p[2], 494, 17, '#ffffff', 420, 3);
    });
    say(ctx, 'VS', 640, 300, 72, YELLOW, 120, { italic: true, stroke: '#111111' });
    if (S.extra.replace) say(ctx, 'This erases your current career. There is no getting it back.', 640, 560, 21, '#ff9a8a', 960, { font: SANS });
  }

  // ---------------------------------------------------------------- hub
  function hubItems() {
    const vm = S.vm;
    const go = (to) => () => send({ a: 'go', to });
    const out = [backItem()];
    const unlocked = vm.captain && vm.captain.unlocked && vm.stage === 'match';
    const side = vm.stage === 'cleared' || unlocked;
    out.push(item('new', 440, 626, 196, 70, 'NEW CAREER', go('origin'), { size: 24 }));
    out.push(item('crew', 650, 626, side ? 174 : 220, 70, 'MY CREW', go('lineup'), { size: 26 }));
    if (vm.stage === 'cleared') out.push(item('replay', 838, 626, 200, 70, 'REPLAY THE FINAL', () => send({ a: 'replay' }), { size: 24 }));
    else if (unlocked) out.push(item('captain', 838, 626, 200, 70, 'CAPTAIN', go('captain'), { size: 26 }));
    const x = side ? 1052 : 886;
    const w = 1256 - x;
    if (vm.stage === 'signing') out.push(main('pack', x, 626, w, 70, 'OPEN THE PACK', go('pack'), { size: 34 }));
    else if (vm.stage === 'captain') out.push(main('captain', x, 626, w, 70, 'BRING YOUR LEGEND', go('captain'), { size: 32 }));
    else if (vm.stage === 'cleared') out.push(main('summary', x, 626, w, 70, 'YOUR CUP', go('summary'), { size: 32 }));
    else out.push(main('play', x, 626, w, 70, vm.fixture.retry ? '▶ RUN IT BACK' : '▶ PLAY', () => send({ a: 'play' }), { size: 36 }));
    return out;
  }
  function rivalPanel(ctx, vm) {
    const r = vm.rival;
    const k = r.origin.kit;
    panel(ctx, 24, 86, 400, 620, RED);
    say(ctx, 'YOUR RIVAL', 224, 112, 26, RED, 370, { italic: true });
    bubble(ctx, r.line, 40, 132, 368, 84, 118, 20);
    person(ctx, r.captain, 118, 398, 1.95, k, 'guard', S.t);
    say(ctx, r.captain.n.toUpperCase(), 310, 272, 36, '#ffffff', 204, { italic: true });
    say(ctx, r.origin.name.toUpperCase(), 310, 312, 26, k.c2, 204);
    say(ctx, r.origin.crew, 310, 342, 18, SOFT, 204, { font: SANS });
    special(ctx, r.captain, 310, 376, 18, YELLOW, 204);
    // head to head
    box(ctx, 40, 412, 368, 104, 'rgba(255,255,255,0.07)');
    say(ctx, 'HEAD TO HEAD', 224, 430, 17, SOFT, 340);
    say(ctx, 'YOU', 110, 464, 22, GREEN, 90);
    say(ctx, r.record.w + ' - ' + r.record.l, 224, 464, 44, '#ffffff', 130);
    say(ctx, 'THEM', 338, 464, 22, RED, 90);
    const last = r.last;
    const how = last && (last.pens ? last.score[0] + '-' + last.score[1] + ', pens ' + last.pens[0] + '-' + last.pens[1] : last.score[0] + '-' + last.score[1]);
    say(ctx, last ? 'Last time you ' + (last.won ? 'won ' : 'lost ') + how : 'You have not played them yet.', 224, 499, 18, last ? (last.won ? GREEN : '#ff9a8a') : SOFT, 344, { font: SANS });
    // who they took from under your nose
    const c = r.signed;
    box(ctx, 40, 526, 368, 166, c ? 'rgba(255,80,60,0.18)' : 'rgba(255,255,255,0.05)', c ? RED : null, 2);
    if (!c) {
      say(ctx, 'THEY TOOK', 224, 552, 18, SOFT, 340);
      say(ctx, '?', 224, 612, 66, SOFT, 100, { italic: true });
      wrap(ctx, vm.stage === 'signing' ? 'Open your pack. They are watching.' : 'Nobody yet.', 224, 668, 17, SOFT, 340, 2);
      return;
    }
    say(ctx, 'THEY TOOK', 262, 548, 18, RED, 270);
    person(ctx, c, 90, 672, 1.3, k, 'idle', S.t + c.num);
    say(ctx, c.n.toUpperCase(), 262, 584, 32, '#ffffff', 272, { italic: true });
    say(ctx, POS[c.pos][0] + '  ·  ' + c.ovr, 262, 618, 18, POS[c.pos][1], 272);
    special(ctx, c, 262, 654, 22, YELLOW, 272);
  }
  function road(ctx, vm) {
    vm.fixtures.forEach((f, i) => {
      const x = 440 + i * 165;
      const next = f.state === 'next';
      const done = f.state === 'done';
      const won = done && f.result && f.result.won;
      if (i) {
        ctx.fillStyle = done || next ? YELLOW : 'rgba(255,255,255,0.2)';
        ctx.fillRect(x - 12, 141, 12, 6);
      }
      box(ctx, x, 86, 156, 118, next ? '#4a3d10' : done ? '#1f2740' : 'rgba(14,12,28,0.9)', next ? (Math.floor(S.t * 2) % 2 ? YELLOW : '#ffffff') : done ? (won ? GREEN : RED) : 'rgba(255,255,255,0.16)', next ? 5 : 3);
      ctx.globalAlpha = done || next ? 1 : 0.55;
      say(ctx, 'MATCH ' + f.n, x + 78, 106, 16, next ? YELLOW : SOFT, 140);
      const words = f.title.split(' ');
      // Two short rows read better than one squeezed one.
      const cut = words.length > 1 ? Math.ceil(words.length / 2) : 1;
      const rows = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean);
      rows.forEach((s, j) => say(ctx, s, x + 78, (rows.length > 1 ? 130 : 140) + j * 21, 20, '#ffffff', 144));
      const r = f.result;
      const foot = done && r ? (won ? 'WON ' : 'LOST ') + r.score[0] + '-' + r.score[1] + (r.pens ? ' PENS' : '') : next ? 'UP NEXT' : '🔒';
      say(ctx, foot, x + 78, 183, 19, done ? (won ? GREEN : RED) : next ? YELLOW : SOFT, 144);
      ctx.globalAlpha = 1;
    });
  }
  function nextPanel(ctx, vm) {
    const f = vm.fixture;
    panel(ctx, 440, 218, 816, 394);
    if (vm.stage === 'signing') {
      rays(ctx, 640, 415, 180, 'rgba(255,230,0,0.09)', S.t);
      foil(ctx, 640, 418 + Math.sin(S.t * 3) * 6, 0.68, Math.sin(S.t * 2) * 0.05);
      shout(ctx, 'A SCOUT PACK!', 1010, 318, 52, 440);
      wrap(ctx, 'Sign one player for your crew. ' + rivalName() + ' takes one of the ones you leave behind.', 1010, 388, 24, '#ffffff', 420, 4);
      say(ctx, 'Choose well. They will remind you.', 1010, 528, 20, '#ff9a8a', 440, { font: SANS });
      return;
    }
    if (vm.stage === 'cleared') {
      rays(ctx, 848, 390, 180, 'rgba(255,230,0,0.09)', S.t);
      R().emoji(ctx, '🏆', 848, 372, 130);
      shout(ctx, 'RIO IS YOURS', 848, 496, 62, 760);
      say(ctx, 'Replay the final for fun any time. No new XP, only bragging.', 848, 556, 20, SOFT, 760, { font: SANS });
      return;
    }
    say(ctx, 'MATCH ' + f.n + '  ·  ' + f.title, 462, 248, 32, YELLOW, f.twist ? 420 : 770, { align: 'left', italic: true });
    if (f.twist) {
      box(ctx, 900, 230, 340, 38, '#ff5a3c', '#111111', 3, 10);
      say(ctx, '⚡ ' + f.twist, 1070, 250, 20, '#ffffff', 320);
    }
    wrap(ctx, vm.stage === 'captain' ? 'The final is next. First: captain it with your own Legend, if you like.' : f.blurb, 462, 290, 21, '#ffffff', 772, 2, { align: 'left' });
    const o = f.opponent;
    box(ctx, 454, 334, 788, 264, 'rgba(0,0,0,0.3)');
    say(ctx, 'VS ' + o.name.toUpperCase(), 470, 362, 28, '#ffffff', 300, { align: 'left', italic: true });
    say(ctx, '"' + o.line + '"', 1228, 362, 19, '#ffd7a8', 440, { align: 'right', font: SANS });
    const kit = kitOfKind(f.kind);
    o.team.forEach((c, i) => {
      const x = 552 + i * 197;
      const taken = vm.rival.signed && c.id === vm.rival.signed.id;
      if (taken) box(ctx, x - 92, 380, 184, 212, 'rgba(255,230,0,0.12)', YELLOW, 2);
      person(ctx, c, x, 510, 1.3, kit, 'idle', S.t + i);
      say(ctx, c.n.toUpperCase(), x, 534, 22, c.key === 'captain' ? YELLOW : '#ffffff', 176);
      say(ctx, POS[c.pos][0] + '  ' + c.ovr, x, 557, 17, POS[c.pos][1], 176);
      say(ctx, taken ? 'YOU PASSED ON THIS ONE' : c.key === 'captain' ? 'CAPTAIN' : c.special.name, x, 580, 15, taken ? YELLOW : SOFT, 176);
    });
  }
  function hubBg(ctx) {
    const vm = S.vm;
    backdrop(ctx);
    shout(ctx, 'ROAD TO LEGEND', 196, 46, 48, 440, { align: 'left' });
    say(ctx, vm.origin.name.toUpperCase() + '  ·  ' + vm.origin.crew.toUpperCase(), 1256, 46, 24, vm.origin.kit.c2, 560, { align: 'right' });
    rivalPanel(ctx, vm);
    road(ctx, vm);
    nextPanel(ctx, vm);
    if (vm.saved === false) say(ctx, '⚠ Cannot save here: progress will be lost when you leave this page.', 848, 710, 16, '#ff9a8a', 800, { font: SANS });
  }

  // ---------------------------------------------------------------- lineup
  const wanted = (out) => out.slice().sort().join();
  function lineupItems() {
    const t = S.vm.team;
    const out = [backItem()];
    const card = (id, c, x, y, w, h, act, o) => item(id, x, y, w, h, c.n, act, Object.assign({ draw: (ctx, b, hot) => playerCard(ctx, c, b.x, b.y, b.w, b.h, { kit: mine(), hot, edge: o && o.edge }) }, o));
    const starters = t.out.map((c) => c.id);
    if (S.swap !== null) {
      t.out.forEach((c, i) => {
        const next = starters.slice();
        next[i] = S.swap;
        out.push(card('out:' + c.id, c, 504 + i * 240, 128, 228, 482, () => send({ a: 'lineup', out: next }), { first: i === 0, edge: '#19e6ff' }));
      });
      out.push(item('no', 460, 632, 360, 64, 'CANCEL', cancel));
    } else {
      const n = t.bench.length;
      t.bench.forEach((c, i) => {
        const h = n > 1 ? Math.floor(482 / n) - 8 : 482;
        const pick = () => {
          S.swap = c.id;
          S.focus = '';
          S.since = S.t;
          sfx('ok');
        };
        // Two or more on the bench get short rows instead of whole cards.
        out.push(n > 1 ? item('bench:' + c.id, 1018, 128 + i * (h + 8), 238, h, c.n, pick, { first: i === 0, draw: (ctx, b, hot) => tile(ctx, c, b, hot, mine(), true) }) : card('bench:' + c.id, c, 1018, 128, 238, h, pick, { first: true }));
      });
      const same = wanted(t.suggested) === wanted(starters);
      out.push(item('suggested', 24, 632, 400, 64, same ? '✓ BEST CREW IS ON' : '⚡ SUGGESTED CREW', () => send({ a: 'lineup', out: t.suggested.slice() }), { off: same, fill: '#1f7a4c' }));
    }
    out.push(main('done', 896, 632, 360, 64, 'DONE', () => send({ a: 'back' }), { first: false, size: 32 }));
    return out;
  }
  function lineupBg(ctx, items) {
    const t = S.vm.team;
    backdrop(ctx);
    shout(ctx, 'MY CREW', 196, 46, 50, 300, { align: 'left' });
    const coming = S.swap !== null && t.bench.find((c) => c.id === S.swap);
    say(ctx, coming ? 'Who makes room for ' + coming.n + '?' : t.bench.length ? 'Tap a bench player to bring them on.' : 'Your four. The bench fills up when you sign someone.', 1256, 46, coming ? 30 : 22, coming ? '#19e6ff' : '#ffffff', 700, { align: 'right', font: SANS });
    say(ctx, 'ON THE PITCH', 504, 104, 20, GREEN, 500);
    say(ctx, coming ? 'COMING ON' : 'BENCH', 1137, 104, 20, coming ? '#19e6ff' : SOFT, 230);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(1000, 96, 4, 520);
    // The ones who are not items just now are still drawn.
    const has = (id) => items.some((b) => b.id === id);
    [t.captain, t.gk].forEach((c, i) => playerCard(ctx, c, 24 + i * 240, 128, 228, 482, { kit: mine() }));
    t.out.forEach((c, i) => {
      if (!has('out:' + c.id)) playerCard(ctx, c, 504 + i * 240, 128, 228, 482, { kit: mine() });
    });
    if (coming) playerCard(ctx, coming, 1018, 128, 238, 482, { kit: mine(), edge: '#19e6ff' });
    else if (!t.bench.length) {
      box(ctx, 1018, 128, 238, 482, 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0.2)', 2);
      say(ctx, '?', 1137, 300, 90, SOFT, 200, { italic: true });
      wrap(ctx, 'Nobody on the bench yet.', 1137, 400, 22, SOFT, 200, 3);
    }
  }
  // A short, wide card for lists.
  function tile(ctx, c, b, hot, kit, levels) {
    const { x, y, w, h } = b;
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, hot ? '#2e2a52' : '#1c1a32', hot ? YELLOW : POS[c.pos][1], hot ? 5 : 3);
    const sc = Math.min(1.5, (h - 24) / 92);
    person(ctx, c, x + 44, y + h - 12, sc, kit, hot ? 'cheer' : 'idle', S.t + c.num);
    const tx = x + 86 + (w - 96) / 2;
    const tw = w - 96;
    say(ctx, c.n.toUpperCase(), tx, y + h * 0.2, 26, '#ffffff', tw, { italic: true });
    say(ctx, POS[c.pos][0] + '  ' + c.ovr, tx, y + h * 0.42, 17, POS[c.pos][1], tw);
    special(ctx, c, tx, y + h * 0.63, 18, YELLOW, tw);
    say(ctx, levels ? 'LEVEL ' + c.level + '  ·  XP ' + c.xp : 'NUMBER ' + c.num, tx, y + h * 0.84, 16, SOFT, tw);
  }

  // ---------------------------------------------------------------- pack
  const revealed = () => S.skip || S.t >= REVEAL || !(S.vm.offer && S.vm.offer.length);
  const offerBox = (i, n) => [640 - (n * 340 + (n - 1) * 50) / 2 + i * 390, 100, 340, 530];
  function skip() {
    S.skip = true;
    S.since = S.t;
  }
  function packItems() {
    const offer = S.vm.offer || [];
    if (!revealed()) return [backItem('◀ LATER')];
    if (S.pick !== null) {
      return [
        item('no', 610, 560, 260, 76, 'NOT YET', cancel),
        main('yes', 890, 560, 340, 76, 'SIGN ' + offer[S.pick].n.toUpperCase() + '!', () => send({ a: 'choose', id: offer[S.pick].id }), { size: 36 }),
      ];
    }
    return [backItem('◀ LATER')].concat(offer.map((c, i) => {
      const b = offerBox(i, offer.length);
      return item('card:' + c.id, b[0], b[1], b[2], b[3], c.n, () => ask(i), { first: i === 0, draw: (ctx, it, hot) => playerCard(ctx, c, it.x, it.y - (hot ? 8 : 0), it.w, it.h, { kit: mine(), hot }) });
    }));
  }
  // The wrapper, centred on x, y.
  function foil(ctx, x, y, sc, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(sc, sc);
    const k = mine();
    const teeth = (edge, d) => {
      for (let i = 0; i <= 12; i++) ctx.lineTo(d * (-140 + i * (280 / 12)), edge + (i % 2 ? 0 : d * 16));
    };
    ctx.beginPath();
    teeth(-205, 1);
    teeth(205, -1);
    ctx.closePath();
    const g = ctx.createLinearGradient(-140, -200, 140, 200);
    g.addColorStop(0, k.c1);
    g.addColorStop(0.45, '#fff3b0');
    g.addColorStop(0.55, k.c1);
    g.addColorStop(1, '#2a1c4e');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 6;
    ctx.stroke();
    box(ctx, -118, -92, 236, 184, 'rgba(10,8,24,0.86)', YELLOW, 4);
    say(ctx, 'SCOUT', 0, -46, 58, YELLOW, 210, { italic: true });
    say(ctx, 'PACK', 0, 14, 58, '#ffffff', 210, { italic: true });
    say(ctx, 'RIO STREET', 0, 64, 24, SOFT, 210);
    ctx.restore();
  }
  function packBg(ctx) {
    const offer = S.vm.offer || [];
    backdrop(ctx, '#c79bff');
    const done = revealed();
    if (!done && S.t < BURST) {
      const k = S.t / BURST;
      rays(ctx, 640, 370, 300 + k * 500, 'rgba(255,230,0,' + (0.05 + k * 0.2) + ')', S.t * 4);
      foil(ctx, 640 + Math.sin(S.t * 55) * k * k * 18, 370, 1 + k * 0.18, Math.sin(S.t * 41) * k * 0.09);
    } else {
      rays(ctx, 640, 370, 800, 'rgba(255,230,0,0.06)', S.t);
    }
    shout(ctx, 'SCOUT PACK', 640, 46, 52, 560);
    if (!done) say(ctx, 'Tap to skip', 640, 690, 20, SOFT, 400, { font: SANS });
  }
  // The cards on their way out of the wrapper.
  function packReveal(ctx) {
    const offer = S.vm.offer || [];
    if (revealed() || S.t < BURST) return;
    const fly = FS.clamp((S.t - BURST) / (FLIP - BURST), 0, 1);
    offer.forEach((c, i) => {
      const b = offerBox(i, offer.length);
      const x = FS.lerp(640 - b[2] / 2, b[0], fly);
      const flip = FS.clamp((S.t - FLIP - i * GAP) / TURN, 0, 1);
      const squash = Math.max(0.03, Math.abs(Math.cos(flip * Math.PI)));
      ctx.save();
      ctx.translate(x + b[2] / 2, b[1] + b[3] / 2);
      ctx.scale(squash * (0.6 + fly * 0.4), 0.6 + fly * 0.4);
      ctx.translate(-b[2] / 2, -b[3] / 2);
      if (flip < 0.5) cardBack(ctx, 0, 0, b[2], b[3]);
      else playerCard(ctx, c, 0, 0, b[2], b[3], { kit: mine(), hot: flip < 1 });
      ctx.restore();
    });
    const flash = 1 - (S.t - BURST) / 0.35;
    if (flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + flash * 0.9 + ')';
      ctx.fillRect(0, 0, FS.W, FS.H);
    }
  }
  function packHint(ctx) {
    const n = (S.vm.offer || []).length;
    if (revealed()) say(ctx, !n ? 'This pack is empty.' : n > 1 ? 'Tap the one you want. ' + rivalName() + ' takes one of the others.' : 'Just one left in Rio. Tap to sign.', 640, 680, 24, '#ffffff', 1100, { font: SANS });
  }
  function packConfirm(ctx) {
    const offer = S.vm.offer;
    const c = offer[S.pick];
    dim(ctx, 0.87);
    rays(ctx, 370, 360, 520, 'rgba(255,230,0,0.1)', S.t);
    playerCard(ctx, c, 190, 70, 360, 580, { kit: mine(), hot: true });
    shout(ctx, 'SIGN ' + c.n.toUpperCase() + '?', 920, 150, 68, 640);
    special(ctx, c, 920, 236, 36, YELLOW, 620);
    wrap(ctx, c.special.tip, 920, 292, 25, '#ffffff', 580, 4);
    say(ctx, c.perk, 920, 424, 20, GREEN, 620, { font: SANS });
    wrap(ctx, offer.length > 2 ? rivalName() + ' gets one of the other two.' : offer.length > 1 ? rivalName() + ' gets the other one.' : 'Nobody else is in the pack. ' + rivalName() + ' gets nothing.', 920, 480, 23, '#ff9a8a', 600, 2);
  }

  // ---------------------------------------------------------------- news
  function newsItems() {
    return [main('next', 896, 640, 360, 62, 'CONTINUE ▶', () => send({ a: 'next' }), { size: 32 })];
  }
  function newsBg(ctx) {
    const s = S.extra.signing;
    const them = rivalName().toUpperCase();
    const kit = theirs();
    backdrop(ctx, '#d4202a');
    shout(ctx, 'BREAKING NEWS', 640, 44, 50, 700);
    say(ctx, 'YOU SIGNED', 190, 92, 26, GREEN, 300);
    playerCard(ctx, s.you, 36, 112, 308, 514, { kit: mine(), edge: GREEN });
    say(ctx, s.replaced ? '' : 'Welcome to the crew.', 190, 656, 18, SOFT, 300, { font: SANS });

    // The paper slams down a moment after the screen opens.
    const k = FS.clamp((S.t - 0.45) / 0.22, 0, 1);
    if (!k) return;
    ctx.save();
    ctx.translate(808, 358);
    const sc = 1 + (1 - k) * 0.7;
    ctx.scale(sc, sc);
    ctx.rotate(-0.012 - (1 - k) * 0.2);
    ctx.translate(-808, -358);
    ctx.globalAlpha = k;
    box(ctx, 378, 92, 872, 540, 'rgba(0,0,0,0.5)', null, 0, 6);
    box(ctx, 368, 80, 872, 540, '#f4f1e8', '#111111', 4, 6);
    ctx.fillStyle = '#111111';
    ctx.fillRect(388, 122, 832, 4);
    say(ctx, 'THE RIO STREET GAZETTE  ·  TRANSFER SHOCK', 804, 104, 18, '#111111', 800);
    const c = s.rival;
    if (!c) {
      say(ctx, them + ' SIGNS', 804, 196, 74, '#111111', 820, { italic: true });
      say(ctx, 'NOBODY', 804, 300, 130, '#d4202a', 820, { italic: true });
      wrap(ctx, 'You took the only card in the pack. Their captain was seen kicking a wall.', 804, 420, 30, '#111111', 700, 3);
    } else {
      say(ctx, them + ' SIGNS', 804, 172, 70, '#111111', 820, { italic: true });
      say(ctx, c.n.toUpperCase(), 804, 256, 104, '#d4202a', 826, { italic: true });
      box(ctx, 388, 318, 250, 290, '#22143f', '#111111', 4, 8);
      ctx.save();
      ctx.clip();
      rays(ctx, 513, 450, 220, 'rgba(255,90,60,0.28)', S.t);
      ctx.restore();
      person(ctx, c, 513, 564, 2.3, kit, 'guard', S.t);
      say(ctx, POS[c.pos][0] + '  ·  ' + c.ovr, 513, 590, 20, '#ffffff', 230);
      say(ctx, 'WHY THAT HURTS', 932, 334, 24, '#d4202a', 540);
      special(ctx, c, 932, 376, 40, '#111111', 560, true);
      const y = wrap(ctx, c.special.tip, 932, 418, 21, '#111111', 550, 3);
      let best = null;
      for (const key in c.stats) if (!best || c.stats[key] > c.stats[best]) best = key;
      box(ctx, 748, Math.max(y - 2, 484), 368, 50, '#111111', null, 0, 10);
      say(ctx, (BEST[best] || best.toUpperCase()) + ' ' + c.stats[best], 932, Math.max(y - 2, 484) + 27, 34, YELLOW, 340);
      if (s.replaced) say(ctx, s.replaced.n + ' is dropped to make room.', 932, 566, 19, '#111111', 550, { font: SANS });
      say(ctx, 'See you on the pitch.', 932, 596, 19, '#7a1016', 550, { font: SANS, italic: true });
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (S.vm && S.vm.rival) {
      person(ctx, S.vm.rival.captain, 410, 708, 0.8, kit, 'cheer', S.t);
      say(ctx, S.vm.rival.captain.n + ':  "Still think you picked the right one?"', 450, 672, 22, '#ffd7a8', 426, { align: 'left', font: SANS });
    }
  }

  // ---------------------------------------------------------------- growth
  const fillAt = (t) => FS.clamp((t - FILL) / (FILLED - FILL), 0, 1);
  const levelFor = (xp) => (xp >= XP_AT[2] ? 3 : xp >= XP_AT[1] ? 2 : 1);
  // Where one player's bar is, `k` of the way from before to after.
  function climb(g, k) {
    const xp = Math.round(FS.lerp(g.before.xp, g.after.xp, k));
    const level = k >= 1 ? g.after.level : levelFor(xp);
    const top = level > 2;
    const from = XP_AT[level - 1];
    return { xp, level, next: top ? null : XP_AT[level], f: top ? 1 : (xp - from) / (XP_AT[level] - from) };
  }
  const gives = (g) => 'LEVEL ' + g.after.level + ': +' + 2 * (g.after.level - g.before.level) + ' ' + g.card.boost.stat;
  function scoreLine(o) {
    return (o.won ? 'WON ' : 'LOST ') + o.score[0] + '-' + o.score[1] + (o.pens ? ' (PENS ' + o.pens[0] + '-' + o.pens[1] + ')' : '') + '  v ' + o.opponent.name.toUpperCase();
  }
  function growthItems() {
    return [main('next', 896, 640, 360, 62, 'CONTINUE ▶', () => send({ a: 'next' }), { size: 32 })];
  }
  function growthBg(ctx) {
    const o = S.extra.outcome;
    backdrop(ctx);
    shout(ctx, o.headline, 640, 48, 54, 1180);
    say(ctx, scoreLine(o), 640, 98, 26, o.won ? GREEN : '#ff9a8a', 1100);
    const k = fillAt(S.t);
    o.gains.forEach((g, i) => {
      const y = 126 + i * 126;
      const c = g.card;
      const now = climb(g, k);
      const up = g.up && now.level > g.before.level;
      panel(ctx, 40, y, 880, 116, up ? YELLOW : null);
      person(ctx, c, 100, y + 106, 1.05, mine(), up ? 'cheer' : 'idle', S.t + i);
      say(ctx, c.n.toUpperCase(), 160, y + 36, 30, '#ffffff', 210, { align: 'left', italic: true });
      say(ctx, POS[c.pos][0] + (c.key === 'captain' ? '  ·  CAPTAIN' : ''), 160, y + 72, 17, POS[c.pos][1], 210, { align: 'left' });
      say(ctx, now.next ? 'XP ' + now.xp + ' / ' + now.next : 'XP ' + now.xp + ' · MAX', 390, y + 26, 20, '#ffffff', 280, { align: 'left' });
      say(ctx, o.replay ? 'NO XP' : '+' + g.gained + ' XP', 750, y + 26, 24, o.replay ? SOFT : GREEN, 130, { align: 'right' });
      bar(ctx, 390, y + 44, 360, 26, now.f, now.next ? YELLOW : GREEN);
      box(ctx, 770, y + 18, 130, 80, up ? YELLOW : '#23213c', '#111111', 3, 12);
      say(ctx, 'LEVEL', 835, y + 38, 18, up ? '#111111' : SOFT, 110);
      say(ctx, now.level, 835, y + 72, 44, up ? '#111111' : '#ffffff', 110);
      if (up) {
        // Pops up big and settles.
        const pop = 1 + Math.max(0, 1 - (S.t - FILLED) / 0.3) * 0.25;
        ctx.save();
        ctx.translate(570, y + 94);
        ctx.scale(pop, pop);
        say(ctx, gives(g), 0, 0, 27, YELLOW, 370, { italic: true, stroke: '#111111' });
        ctx.restore();
      }
    });
    const boss = o.opponent.captain;
    bubble(ctx, o.line, 946, 150, 310, 150, 1096, 23);
    person(ctx, boss, 1096, 522, 2.1, kitOfKind(o.kind), o.won ? 'idle' : 'cheer', S.t);
    say(ctx, boss.n.toUpperCase(), 1096, 552, 30, '#ffffff', 300, { italic: true });
    say(ctx, 'RIVAL RECORD  ' + o.record.w + ' - ' + o.record.l, 1096, 592, 20, SOFT, 300);
    if (o.replay) say(ctx, 'A replay is just for fun: no XP.', 40, 670, 22, SOFT, 760, { align: 'left', font: SANS });
  }

  // The middle of the full-time screen: [250, 344, 780, 262].
  V.drawResult = function (ctx, t, o) {
    panel(ctx, 250, 344, 780, 262, o.won ? GREEN : RED);
    say(ctx, o.headline, 270, 372, 30, YELLOW, 500, { align: 'left', italic: true });
    say(ctx, 'RIVAL RECORD ' + o.record.w + ' - ' + o.record.l, 1010, 372, 18, SOFT, 220, { align: 'right' });
    const k = fillAt(t);
    o.gains.forEach((g, i) => {
      const x = 262 + i * 190;
      const c = g.card;
      const now = climb(g, k);
      const up = g.up && now.level > g.before.level;
      box(ctx, x, 394, 184, 140, up ? 'rgba(255,230,0,0.16)' : 'rgba(255,255,255,0.06)', up ? YELLOW : null, 2, 10);
      person(ctx, c, x + 36, 482, 0.82, mine(), up ? 'cheer' : 'idle', t + i);
      say(ctx, c.n.toUpperCase(), x + 122, 414, 20, '#ffffff', 114);
      say(ctx, o.replay ? 'NO XP' : '+' + g.gained + ' XP', x + 122, 442, 22, o.replay ? SOFT : GREEN, 114);
      say(ctx, 'LEVEL ' + now.level, x + 122, 470, 17, up ? YELLOW : SOFT, 114);
      bar(ctx, x + 10, 490, 164, 12, now.f, now.next ? YELLOW : GREEN);
      say(ctx, up ? '+' + 2 * (g.after.level - g.before.level) + ' ' + c.boost.stat + '!' : now.next ? 'XP ' + now.xp + ' / ' + now.next : 'MAX', x + 92, 518, up ? 18 : 16, up ? YELLOW : SOFT, 170);
    });
    person(ctx, o.opponent.captain, 284, 602, 0.66, kitOfKind(o.kind), o.won ? 'idle' : 'cheer', t);
    say(ctx, o.opponent.captain.n + ':', 314, 556, 18, o.won ? GREEN : '#ff9a8a', 690, { align: 'left' });
    wrap(ctx, '"' + o.line + '"', 314, 582, 19, '#ffffff', 700, 1, { align: 'left' });
  };

  // ---------------------------------------------------------------- captain
  const shelfBox = (i) => [352 + (i % 3) * 304, 176 + Math.floor(i / 3) * 214, 292, 200];
  function captainItems() {
    const now = S.vm.team.captain;
    const shelf = S.extra.shelf || [];
    const act = (how, i) => () => send(i === undefined ? { a: 'captain', how } : { a: 'captain', how, i });
    const out = [backItem()];
    shelf.slice(0, 6).forEach((c, i) => {
      const b = shelfBox(i);
      out.push(item('shelf:' + i, b[0], b[1], b[2], b[3], c.n, act('shelf', i), { first: i === 0, draw: (ctx, it, hot) => tile(ctx, c, it, hot, mine(), false) }));
    });
    out.push(item('stay', 24, 632, 310, 66, 'KEEP ' + now.n.toUpperCase(), act('stay'), { size: 26, fill: '#1f7a4c' }));
    out.push(main('create', 352, 632, 904, 66, '✚ MAKE A NEW LEGEND', act('create'), { first: !shelf.length, size: 32 }));
    return out;
  }
  function captainBg(ctx) {
    const now = S.vm.team.captain;
    const shelf = S.extra.shelf || [];
    backdrop(ctx);
    shout(ctx, 'BRING YOUR OWN LEGEND', 196, 46, 48, 760, { align: 'left' });
    say(ctx, "The captain's XP stays with the armband: whoever wears it plays at LEVEL " + now.level + ', with ' + now.xp + ' XP.', 640, 102, 22, '#ffffff', 1220, { font: SANS });
    say(ctx, 'CAPTAIN NOW', 179, 146, 20, GREEN, 300);
    playerCard(ctx, now, 24, 164, 310, 448, { kit: mine(), edge: GREEN });
    say(ctx, shelf.length >= 6 ? 'YOUR SHELF IS FULL: PICK ONE, OR STAY' : 'YOUR SHELF', 804, 146, 20, SOFT, 880);
    if (!shelf.length) {
      panel(ctx, 352, 176, 900, 414);
      say(ctx, '?', 802, 296, 110, SOFT, 200, { italic: true });
      wrap(ctx, 'No Legends on your shelf yet. Make one, or stay with ' + now.n + '.', 802, 430, 28, '#ffffff', 620, 3);
      return;
    }
    for (let i = shelf.length; i < 6; i++) {
      const b = shelfBox(i);
      box(ctx, b[0], b[1], b[2], b[3], 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.16)', 2);
      say(ctx, 'EMPTY', b[0] + b[2] / 2, b[1] + b[3] / 2, 20, 'rgba(255,255,255,0.35)', 200);
    }
  }

  // ---------------------------------------------------------------- summary
  function summaryItems() {
    return [
      item('back', 24, 632, 320, 66, 'DONE', back),
      main('replay', 896, 632, 360, 66, '▶ REPLAY THE FINAL', () => send({ a: 'replay' }), { size: 30 }),
    ];
  }
  function summaryBg(ctx) {
    const s = S.vm.summary;
    backdrop(ctx, YELLOW);
    rays(ctx, 640, 260, 800, 'rgba(255,230,0,0.08)', S.t);
    shout(ctx, 'RIO IS YOURS', 640, 66, 84, 900);
    const fav = s.favorite;
    if (fav) {
      say(ctx, 'FAVORITE SIGNING', 190, 134, 22, GREEN, 310);
      playerCard(ctx, fav, 36, 154, 308, 460, { kit: mine(), edge: YELLOW, hot: true });
    }
    R().emoji(ctx, '🏆', 812, 190 + Math.sin(S.t * 3) * 6, 120);
    const cx = 812;
    say(ctx, 'v ' + rivalName().toUpperCase(), cx, 288, 26, SOFT, 560);
    say(ctx, s.record.w + ' WON  ·  ' + s.record.l + ' LOST', cx, 330, 46, '#ffffff', 700, { italic: true });
    say(ctx, s.played + ' matches, ' + s.won + ' wins on the road', cx, 376, 24, YELLOW, 700, { font: SANS });
    panel(ctx, 372, 404, 884, 210);
    s.team.forEach((c, i) => {
      const x = 482 + i * 222;
      person(ctx, c, x, 536, 1.25, mine(), 'cheer', S.t + i * 0.7);
      say(ctx, c.n.toUpperCase(), x, 562, 24, c.key === 'captain' ? YELLOW : '#ffffff', 204);
      say(ctx, 'LEVEL ' + c.level + '  ·  XP ' + c.xp, x, 592, 18, SOFT, 204);
    });
    confetti(ctx, S.t);
  }

  // ---------------------------------------------------------------- the screens
  const SCREENS = {
    origin: { items: originItems, bg: originBg, over: originConfirm },
    hub: { items: hubItems, bg: hubBg },
    lineup: { items: lineupItems, bg: lineupBg },
    pack: { items: packItems, bg: packBg, top: packReveal, hint: packHint, over: packConfirm },
    news: { items: newsItems, bg: newsBg },
    growth: { items: growthItems, bg: growthBg },
    captain: { items: captainItems, bg: captainBg },
    summary: { items: summaryItems, bg: summaryBg },
  };
  const list = () => (SCREENS[S.screen] ? SCREENS[S.screen].items() : []);

  V.items = () => list().map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, label: b.label, off: !!b.off }));

  function focused(items) {
    const live = items.filter((b) => !b.off);
    return live.find((b) => b.id === S.focus) || live.find((b) => b.first) || live.find((b) => b.id !== 'back') || live[0];
  }

  V.draw = function (ctx) {
    const sc = SCREENS[S.screen];
    if (!sc) return;
    const items = sc.items();
    const f = focused(items);
    const ring = S.keys && !(FS.Touch && FS.Touch.on) && f;
    ctx.save();
    // What is under a second yes is drawn, but not on offer.
    const picking = S.pick !== null;
    const under = picking ? [] : items;
    sc.bg(ctx, items);
    for (const b of under) paint(ctx, b, !!ring && b === f);
    if (sc.top) sc.top(ctx);
    if (sc.hint && !picking) sc.hint(ctx);
    if (picking) {
      sc.over(ctx);
      for (const b of items) paint(ctx, b, !!ring && b === f);
    }
    if (ring) {
      // A card that lifts when focused takes its ring with it.
      const lift = f.id.startsWith('card:') ? 8 : 0;
      box(ctx, f.x - 7, f.y - 7 - lift, f.w + 14, f.h + 14, null, Math.floor(S.t * 5) % 2 ? '#ffffff' : '#19e6ff', 5, 19);
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------- input
  const early = () => S.t - S.since < 0.25;

  V.tap = function (x, y) {
    if (!SCREENS[S.screen] || S.sent || early()) return;
    S.keys = false;
    const items = list();
    for (let i = items.length - 1; i >= 0; i--) {
      const b = items[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.off) return;
        S.focus = b.id;
        return b.act();
      }
    }
    if (S.screen === 'pack' && !revealed()) skip();
    else if (S.screen === 'growth' && S.t < FILLED) S.t = FILLED;
  };

  // The nearest item in that direction, counting sideways distance double.
  function toward(items, from, dx, dy) {
    let best = null;
    let score = 1e9;
    for (const b of items) {
      if (b === from || b.off) continue;
      const ox = b.x + b.w / 2 - (from.x + from.w / 2);
      const oy = b.y + b.h / 2 - (from.y + from.h / 2);
      if (ox * dx + oy * dy <= 4) continue;
      const gx = Math.max(0, b.x - (from.x + from.w), from.x - (b.x + b.w));
      const gy = Math.max(0, b.y - (from.y + from.h), from.y - (b.y + b.h));
      const s = (dx ? gx : gy) + (dx ? gy : gx) * 2 + Math.abs(dx ? oy : ox) * 0.2 + Math.abs(dx ? ox : oy) * 0.05;
      if (s < score) {
        score = s;
        best = b;
      }
    }
    return best;
  }

  // A sound for something that happens by itself, once.
  function beat(name, at, sound) {
    if (S.t >= at && !S.heard[name]) {
      S.heard[name] = true;
      sfx(sound);
    }
  }
  function sounds() {
    if (S.screen === 'pack' && !S.skip) {
      for (let i = 0; i < 3; i++) beat('shake' + i, 0.15 + i * 0.27, 'count');
      beat('burst', BURST, 'boom');
      const n = ((S.vm && S.vm.offer) || []).length;
      for (let i = 0; i < n; i++) beat('flip' + i, FLIP + i * GAP + TURN / 2, 'card');
      beat('done', REVEAL, 'full');
    } else if (S.screen === 'news') beat('slam', 0.6, 'boom');
    else if (S.screen === 'growth') {
      if (S.extra.outcome && S.extra.outcome.gains.some((g) => g.up)) beat('up', FILLED, 'star');
    } else if (S.screen === 'summary') beat('cup', 0.2, 'full');
  }

  V.step = function (M, dt) {
    if (!SCREENS[S.screen]) return;
    S.t += dt;
    sounds();
    if (S.sent) return;
    if (M.back) {
      S.keys = true;
      return back();
    }
    const dx = M.right ? 1 : M.left ? -1 : 0;
    const dy = M.down ? 1 : M.up ? -1 : 0;
    if (!dx && !dy && !M.ok) return;
    const first = !S.keys;
    S.keys = true;
    if (S.screen === 'pack' && !revealed()) {
      if (M.ok && !early()) skip();
      return;
    }
    const items = list();
    const f = focused(items);
    if (!f) return;
    S.focus = f.id;
    if (M.ok) {
      if (!early()) f.act();
      return;
    }
    if (first) return; // the first arrow only shows where you are
    const to = toward(items, f, dx, dy);
    if (to) {
      S.focus = to.id;
      sfx('menu');
    }
  };

  FS.CareerView = V;
})();
