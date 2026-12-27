'use strict';
// Fight Soccer — Bring Your Crew: the challenge screens. docs/legends/crew-interface.md
// It draws the view models it is given and turns taps and keys into acts. It keeps no crew
// and never touches storage, a career, a match or a code.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const A = FS.CrewArt;
  const { SANS, LOUD, YELLOW, GREEN, PINK, SOFT, POS, box, panel, say, lines, wrap, shout } = C;

  const V = (FS.CrewView = {});
  V.screen = '';
  V.on = () => {};
  V.painting = null; // the button being drawn, for the checks

  const S = {
    screen: '',
    vm: null,
    t: 0, // seconds on this screen
    since: 0, // when what is on show came up: presses that early are ignored
    focus: '',
    keys: false,
    sent: false, // an act has gone, and nobody has answered yet
    armed: '', // the share or copy button a press started on
    cool: 0, // share and copy wait until this moment before going again
    sheet: false, // what Level Field changes, over the received screen
    page: 0,
    closed: false, // the code box has been put away
    heard: {},
    text: '', // what is in the paste field
  };

  const R = () => FS.Render;
  const sfx = (n) => FS.Audio && FS.Audio.sfx(n);
  const SCREENS = {};

  // Words for a code that cannot be used: a heading, what to do now, a picture.
  const TROUBLE = {
    empty: ['NO CODE IN THERE', 'Copy the whole message your cousin sent, then paste it here.', '🔍'],
    big: ['THAT IS TOO MUCH TO READ', 'Paste only your cousin’s message, not the whole chat.', '📚'],
    broken: ['PART OF THE CODE IS MISSING', 'It got cut on the way. Copy the whole message again, or ask for a new one.', '✂️'],
    old: ['THAT ONE IS FROM AN OLDER GAME', 'Ask your cousin to reload the game and send a new challenge.', '🕰️'],
    new: ['THIS GAME NEEDS AN UPDATE', 'Their game is newer. Reload with internet on, then open the link again.', '✨'],
    rules: ['THIS CREW CANNOT PLAY', 'No career could build that team. Ask your cousin for a fresh link.', '🧐'],
    save: ['YOUR CAREER WOULD NOT OPEN', 'Nothing was changed. Open Road to Legend to look at it, then come back.', '💾'],
    match: ['THE MATCH WOULD NOT START', 'Not your fault! Try Level Field, or ask your cousin for a new link.', '🛠️'],
    none: ['NO CHALLENGE TO SHOW YET', 'Paste a code from a cousin, or start your own career first.', '📭'],
  };
  V.TROUBLE = TROUBLE;

  // ---------------------------------------------------------------- what is in a team
  // cards come in the order of the Four: keeper, captain, two out.
  const captainOf = (t) => t.cards[1];
  // The power as the captain's design has it: name, shout and who made it go in the code.
  const powerOf = (t) => (t.captain && t.captain.power) || (captainOf(t).star.sig && captainOf(t).star.sig.w) || null;
  const venueId = (v) => (v && v.id) || v || 'rio';
  const venueName = (v) => (v && v.name) || (FS.VENUES[venueId(v)] || FS.VENUES.rio).name;
  const formatName = (id) => (id === 'level' ? 'LEVEL FIELD' : 'AS TRAINED');
  const up = (s) => String(s).toUpperCase();
  const shareOf = () => (S.vm && S.vm.share) || { can: true, state: '' };
  const noShare = () => shareOf().can === false || shareOf().state === 'busy';

  // ---------------------------------------------------------------- buttons
  // o: fill, fg, size, off, first, sel (chosen), share (only from a real click or a key),
  // draw(ctx, item, hot).
  const item = (id, x, y, w, h, label, act, o) => Object.assign({ id, x, y, w, h, label, act }, o);
  const backItem = () => item('back', 14, 10, 132, 64, '◀ BACK', back, { size: 28 });
  const big = (id, x, y, w, h, label, act, o) => item(id, x, y, w, h, label, act, Object.assign({ fill: YELLOW, fg: '#111111', size: 40 }, o));
  // One of a few choices: pressing the one that is on asks for nothing.
  const pick = (id, x, y, w, h, label, sel, act, o) => item(id, x, y, w, h, label, () => (sel ? sfx('menu') : send(act)), Object.assign({ sel }, o));

  function paint(ctx, b, hot) {
    V.painting = b.id;
    if (b.draw) b.draw(ctx, b, hot);
    else {
      ctx.globalAlpha = b.off ? 0.45 : 1;
      box(ctx, b.x + 4, b.y + 5, b.w, b.h, 'rgba(0,0,0,0.55)');
      box(ctx, b.x, b.y, b.w, b.h, b.sel ? '#ffffff' : b.fill || '#2c2a46', b.sel ? YELLOW : '#111111', b.sel ? 6 : 4);
      say(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 26, b.sel ? '#111111' : b.fg || '#ffffff', b.w - 18, { italic: true });
      ctx.globalAlpha = 1;
    }
    V.painting = null;
  }

  function send(a) {
    S.sent = true;
    fields(true); // the typing box goes before anybody else draws
    sfx(a.a === 'back' ? 'back' : 'ok');
    V.on(a);
  }
  // Share and copy may be answered in any way, or not at all, so they never lock the screen.
  function give(a) {
    if (S.t < S.cool) return;
    S.cool = S.t + 0.8;
    S.closed = false;
    sfx('ok');
    V.on(a);
  }
  // Something changed on the screen itself: what is on show is new.
  function moved(focus, sound) {
    S.since = S.t;
    S.focus = focus || '';
    fields();
    sfx(sound || 'ok');
  }
  function back() {
    if (codeSheet()) {
      S.closed = true;
      return moved('', 'back');
    }
    if (S.sheet) {
      S.sheet = false;
      return moved('changes', 'back');
    }
    send({ a: 'back' });
  }

  // ---------------------------------------------------------------- the code by hand
  const codeSheet = () => !!S.vm && S.screen !== 'paste' && shareOf().state === 'failed' && !!shareOf().code && !S.closed;
  const CODEBOX = [230, 250, 820, 250];
  function codeItems() {
    const out = [
      item('select', 230, 534, 260, 84, 'SELECT ALL', select, { first: true, size: 30 }),
      item('close', 790, 534, 260, 84, 'CLOSE', back, { size: 30 }),
      item('code', CODEBOX[0], CODEBOX[1], CODEBOX[2], CODEBOX[3], '', select, { draw: (ctx, b, hot) => box(ctx, b.x, b.y, b.w, b.h, '#ffffff', hot ? YELLOW : '#111111', 4, 8) }),
    ];
    if (shareOf().can !== false) out.push(big('copy', 510, 534, 260, 84, 'TRY COPY', () => give({ a: 'copy' }), { share: true, size: 30 }));
    return out;
  }
  function codeOver(ctx) {
    dim(ctx);
    panel(ctx, 190, 84, 900, 566, YELLOW);
    shout(ctx, 'COPY IT BY HAND', 640, 138, 56, 820);
    wrap(ctx, shareOf().message || 'Press and hold the code, pick Select all, then Copy.', 640, 204, 26, '#ffffff', 820, 2);
  }
  function select() {
    const el = field.el;
    if (!el) return;
    el.focus();
    el.select();
  }

  // ---------------------------------------------------------------- shared drawing
  const dim = (ctx) => {
    ctx.fillStyle = 'rgba(4,3,10,0.9)';
    ctx.fillRect(0, 0, FS.W, FS.H);
  };
  const beat = (name, at, sound) => {
    if (S.t >= at && !S.heard[name]) {
      S.heard[name] = true;
      sfx(sound);
    }
  };
  // What became of SHARE or COPY, in a few words.
  function shareWords() {
    const s = shareOf();
    if (s.state === 'busy') return ['ONE MOMENT…', '#ffffff'];
    if (s.state === 'copied') return [s.message || 'COPIED! Paste it in a message to your cousin.', GREEN];
    if (s.state === 'shared') return [s.message || 'SENT! Now wait for their answer.', GREEN];
    if (s.state === 'failed') return ['Copying did not work. Copy the code by hand.', PINK];
    if (s.can === false) return [s.message || 'Sharing works on the web version of the game.', PINK];
    return s.message ? [s.message, '#ffffff'] : null;
  }
  const showCode = () => {
    S.closed = false;
    moved('select');
  };
  const canShow = () => shareOf().state === 'failed' && !!shareOf().code;

  // Four players side by side, each with everything a cousin should know about them.
  const COLS = [[14, 208], [228, 286], [520, 212], [738, 212]];
  function lineup(ctx, team, o) {
    const feet = o.feet;
    const accent = A.accent(team.kit);
    // The stage they stand on.
    box(ctx, 8, feet - 8, 948, 20, team.kit.c1, '#111111', 3, 6);
    ctx.fillStyle = team.kit.c2;
    ctx.fillRect(14, feet + 1, 936, 5);
    team.cards.forEach((c, i) => {
      const [x, w] = COLS[i];
      const cx = x + w / 2;
      const captain = i === 1;
      const top = c.key === team.top;
      const sc = captain ? o.scale * 1.2 : o.scale;
      // They step in one after another.
      const k = FS.easeOutBack(FS.clamp((S.t - 0.08 * i) / 0.45, 0, 1));
      if (captain) A.glow(ctx, cx, feet - 45 * sc, 64 * sc, accent, 0.5);
      A.man(ctx, c, cx, feet - 4 + (1 - k) * 46, sc, team.kit, { pose: captain ? 'cheer' : i === 0 ? 'guard' : 'idle', t: S.t + i * 1.7, flip: i > 1 });
      const y = feet + 16;
      box(ctx, x + 3, y + 4, w, o.plate, 'rgba(0,0,0,0.5)');
      box(ctx, x, y, w, o.plate, captain ? '#2e2a52' : '#1c1a32', top ? YELLOW : captain ? accent : 'rgba(255,255,255,0.22)', top ? 5 : 3);
      const tag = top ? '★ STRONGEST' : captain ? 'CAPTAIN' : POS[c.pos][0];
      const tagColor = top ? YELLOW : captain ? accent : POS[c.pos][1];
      box(ctx, x + 8, y + 7, w - 16, 28, tagColor, null, 0, 8);
      say(ctx, tag, cx, y + 22, 20, A.ink(tagColor), w - 24);
      say(ctx, up(c.n), cx, y + 58, captain ? 40 : 32, '#ffffff', w - 16, { italic: true });
      say(ctx, c.ovr, x + w - 14, y + 100, 46, YELLOW, 70, { align: 'right', italic: true });
      say(ctx, 'LEVEL ' + c.level, x + 14, y + 89, 22, '#ffffff', w - 96, { align: 'left' });
      say(ctx, captain || top ? POS[c.pos][0] : '#' + c.num, x + 14, y + 114, 20, POS[c.pos][1], w - 96, { align: 'left' });
      const mid = y + 132 + (o.plate - 140) / 2;
      box(ctx, x + 8, y + 132, w - 16, o.plate - 140, 'rgba(0,0,0,0.4)', null, 0, 8);
      R().emoji(ctx, c.special.icon || '★', x + 30, mid, 28);
      const l = lines(ctx, up(c.special.name), 21, w - 66, 2, { font: LOUD });
      l.out.forEach((row, n) => say(ctx, row, x + 52, mid + (n - (l.out.length - 1) / 2) * 23, l.size, '#ffffff', w - 66, { align: 'left' }));
    });
  }

  // ---------------------------------------------------------------- MY CHALLENGE
  const RAIL = 964;
  function posterItems() {
    const vm = S.vm;
    const off = noShare();
    const reply = vm.reply;
    const out = [backItem()];
    if (!reply) {
      (vm.formats || []).forEach((f, i) => {
        out.push(pick('format:' + f.id, RAIL + i * 154, 32, 148, 64, up(f.name), f.id === vm.format, { a: 'format', id: f.id }, { off: !!f.off, size: 24 }));
      });
      const venues = vm.venues || [];
      const w = (308 - venues.length * 6) / venues.length;
      venues.forEach((v, i) => {
        const name = v.id === 'bue' ? 'B. AIRES' : v.id === 'rio' ? 'RIO' : up(v.name);
        out.push(pick('venue:' + v.id, RAIL + i * (w + 6), 128, w, 64, name, v.id === venueId(vm.venue), { a: 'venue', id: v.id }, { size: 22 }));
      });
      (vm.slots || []).forEach((q, i) => {
        out.push(pick('slot:' + q.id, RAIL + i * 154, 224, 148, 64, q.name, q.on, { a: 'slot', id: q.id }, { draw: (ctx, b) => slotButton(ctx, q, b) }));
      });
    }
    if (canShow()) out.push(item('show', RAIL, 296, 302, 64, 'SHOW THE CODE', showCode, { size: 26, fill: '#6b2a34' }));
    out.push(big('share', RAIL, 378, 302, 108, 'SHARE LINK', () => give({ a: 'share' }), { share: true, off, first: !off, draw: shareButton }));
    out.push(big('copy', RAIL, 500, 302, 70, 'COPY CODE', () => give({ a: 'copy' }), { share: true, off, size: 30, fill: '#19e6ff' }));
    if (!reply) {
      out.push(item('lineup', RAIL, 582, 302, 64, 'CHANGE MY LINEUP', () => send({ a: 'lineup' }), { size: 26 }));
      out.push(item('paste', RAIL, 648, 302, 64, 'I HAVE A CODE', () => send({ a: 'paste' }), { size: 26 }));
    }
    return out;
  }
  function slotButton(ctx, q, b) {
    box(ctx, b.x + 4, b.y + 5, b.w, b.h, 'rgba(0,0,0,0.55)');
    box(ctx, b.x, b.y, b.w, b.h, q.on ? '#ffffff' : '#2c2a46', q.on ? YELLOW : '#111111', q.on ? 6 : 4);
    say(ctx, up(q.captain), b.x + b.w / 2, b.y + 21, 22, q.on ? '#111111' : '#ffffff', b.w - 14, { italic: true });
    say(ctx, q.id === 'rookie' ? 'ROOKIE CREW' : 'CLASSIC CREW', b.x + b.w / 2, b.y + 46, 20, q.on ? '#3d3670' : SOFT, b.w - 14);
  }
  function shareButton(ctx, b) {
    const pulse = !b.off && !shareOf().state ? Math.sin(S.t * 4) * 0.5 + 0.5 : 0;
    ctx.globalAlpha = b.off ? 0.45 : 1;
    box(ctx, b.x + 5, b.y + 7, b.w, b.h, 'rgba(0,0,0,0.55)');
    box(ctx, b.x, b.y, b.w, b.h, YELLOW, '#111111', 5);
    box(ctx, b.x + 8, b.y + 8, b.w - 16, b.h - 16, null, 'rgba(255,255,255,' + (0.35 + pulse * 0.65) + ')', 4, 10);
    say(ctx, 'SHARE LINK', b.x + b.w / 2, b.y + 44, 48, '#111111', b.w - 30, { italic: true });
    say(ctx, 'send it to a cousin!', b.x + b.w / 2, b.y + 82, 22, '#5a1020', b.w - 30);
    ctx.globalAlpha = 1;
  }
  function posterBg(ctx) {
    const vm = S.vm;
    const t = vm.you;
    const accent = A.accent(t.kit);
    A.street(ctx, venueId(vm.venue), 0.58);
    A.sash(ctx, t.kit, 70, 190, 180, 0.34);
    A.sash(ctx, t.kit, 640, 120, 180, 0.22);
    A.rays(ctx, 371, 330, 620, accent, S.t, 0.13);

    // Who this is.
    A.badge(ctx, t.kit, t.short, 202, 58, 38);
    shout(ctx, up(t.full), 262, 48, 62, 560, { align: 'left' });
    say(ctx, up(t.name) + (vm.reply ? '  ·  BACK AT ' + up(vm.reply.to) : ''), 264, 100, 30, accent, 560, { align: 'left', italic: true, stroke: '#111111', lw: 6 });
    A.rating(ctx, t.ovr, 896, 66, 56, accent, 'TEAM');
    A.tab(ctx, vm.reply ? 'MY TURN! CAN YOU BEAT MY CREW?' : 'CAN YOU BEAT MY CREW?', 478, 148, YELLOW, 700, 34);

    lineup(ctx, t, { feet: 462, scale: 2.55, plate: 182 });
    powerStrip(ctx, t);

    // The column of things to do.
    box(ctx, 956, -6, 330, FS.H + 12, 'rgba(10,8,24,0.84)', null, 0, 0);
    ctx.fillStyle = accent;
    ctx.fillRect(956, 0, 5, FS.H);
    if (vm.reply) {
      say(ctx, 'SAME RULES, SAME STREET', 1115, 36, 22, SOFT, 290);
      box(ctx, RAIL, 58, 302, 44, '#3d3670', '#111111', 3, 10);
      say(ctx, formatName(vm.format), 1115, 81, 26, '#ffffff', 284);
      box(ctx, RAIL, 112, 302, 44, '#3d3670', '#111111', 3, 10);
      say(ctx, '🏟 ' + venueName(vm.venue), 1115, 135, 24, '#ffffff', 284);
      box(ctx, RAIL, 172, 302, 118, '#ffffff', '#111111', 3, 16);
      const l = lines(ctx, vm.reply.message, 22, 278, 4);
      l.out.forEach((row, i) => say(ctx, row, 1115, 231 + (i - (l.out.length - 1) / 2) * 26, l.size, '#111111', 278, { font: SANS }));
    } else {
      say(ctx, 'HOW TO PLAY IT', 1115, 18, 20, SOFT, 290);
      say(ctx, 'ON WHICH STREET', 1115, 114, 20, SOFT, 290);
      if ((vm.slots || []).length) say(ctx, 'WHICH CAREER', 1115, 210, 20, SOFT, 290);
      else {
        const f = (vm.formats || []).find((q) => q.id === vm.format);
        if (f && f.text) wrap(ctx, f.text, 1115, 228, 22, '#ffffff', 284, 3);
      }
    }
    const words = shareWords();
    if (words && !canShow()) wrap(ctx, words[0], 1115, 324, 22, words[1], 290, 2);
  }
  // The captain's power and the duos, exactly as they will be sent.
  function powerStrip(ctx, t) {
    const w = powerOf(t);
    const y = 664;
    const plays = captainOf(t).special;
    if (w && plays && up(plays.name) !== up(w.name)) {
      // He switched to another special: that is what a cousin will meet.
      box(ctx, 8, y, 566, 52, 'rgba(10,8,24,0.94)', YELLOW, 3, 10);
      R().emoji(ctx, plays.icon || '★', 34, y + 27, 30);
      say(ctx, 'CAPTAIN’S SPECIAL · ' + up(plays.name), 62, y + 14, 20, YELLOW, 500, { align: 'left' });
      const l = lines(ctx, plays.tip || '', 20, 500, 1);
      say(ctx, l.out[0] || '', 62, y + 38, l.size, '#ffffff', 500, { align: 'left', font: SANS });
    } else if (w) {
      box(ctx, 8, y, 566, 52, 'rgba(10,8,24,0.94)', w.color || YELLOW, 3, 10);
      R().emoji(ctx, w.icon || '⭐', 34, y + 27, 30);
      say(ctx, w.by ? 'CAPTAIN’S POWER · MADE BY ' + up(w.by) : 'CAPTAIN’S POWER', 62, y + 14, 20, SOFT, 500, { align: 'left' });
      say(ctx, w.name, 62, y + 38, 24, w.color || YELLOW, w.shout ? 272 : 500, { align: 'left', italic: true });
      if (w.shout) say(ctx, '“' + w.shout + '”', 564, y + 38, 24, '#ffffff', 220, { align: 'right', italic: true });
    }
    box(ctx, 582, y, 374, 52, 'rgba(10,8,24,0.94)', 'rgba(255,255,255,0.22)', 2, 10);
    if (!t.duos.length) return say(ctx, 'NO DUOS SWITCHED ON', 769, y + 27, 22, SOFT, 350);
    // Three at most: then two of them share a line, by name only.
    const three = t.duos.length > 2;
    t.duos.slice(0, 3).forEach((d, i) => {
      const row = three ? (i < 2 ? 0 : 1) : i;
      const x = three && i === 1 ? 184 : 0;
      const at = t.duos.length === 1 ? y + 27 : y + 14 + row * 24;
      R().emoji(ctx, d.icon, 600 + x, at, 20);
      say(ctx, three && !row ? d.name : d.name + ' · ' + d.who.join(' + '), 618 + x, at, 20, d.color, three && !row ? 156 : 330, { align: 'left' });
    });
  }

  // ---------------------------------------------------------------- CHALLENGE RECEIVED
  // The same star on both sides, or two captains who share a name.
  const twins = (a, b) => (a.key === 'captain' ? b.key === 'captain' && a.n === b.n : a.id === b.id);
  // Keeper with keeper, captain with captain, and the two others so that twins meet.
  function pairs(you, them) {
    const a = you.cards;
    const b = them.cards;
    const swap = twins(a[2], b[3]) || twins(a[3], b[2]);
    return [[a[0], b[0], 'KEEPERS'], [a[1], b[1], 'CAPTAINS'], [a[2], b[swap ? 3 : 2], 'PLAYERS'], [a[3], b[swap ? 2 : 3], 'PLAYERS']];
  }
  function receivedItems() {
    const vm = S.vm;
    if (S.sheet) return sheetItems();
    const out = [backItem()];
    if (!vm.you) {
      out.push(big('copy', 214, 628, 340, 82, 'COPY CODE', () => give({ a: 'copy' }), { share: true, off: noShare(), fill: '#19e6ff', size: 34 }));
      out.push(big('road', 574, 628, 492, 82, 'PLAY ROAD TO LEGEND ▶', () => send({ a: 'road' }), { first: true, size: 34 }));
      if (canShow()) out.push(item('show', 1076, 628, 190, 82, 'SHOW CODE', showCode, { size: 24, fill: '#6b2a34' }));
      return out;
    }
    (vm.slots || []).forEach((q, i) => {
      out.push(pick('slot:' + q.id, 962 + i * 154, 10, 148, 64, q.name, q.on, { a: 'slot', id: q.id }, { draw: (ctx, b) => slotButton(ctx, q, b) }));
    });
    out.push(item('lineup', 14, 640, 210, 70, 'MY LINEUP', () => send({ a: 'lineup' }), { size: 28 }));
    (vm.formats || []).forEach((f, i) => {
      out.push(pick('format:' + f.id, 234 + i * 174, 640, 166, 70, up(f.name), f.id === vm.format, { a: 'format', id: f.id }, { off: !!f.off, size: 26 }));
    });
    out.push(big('play', 596, 598, 396, 112, '▶ PLAY', () => send({ a: 'play' }), { first: true, size: 76 }));
    out.push(item('changes', 1006, 640, 260, 70, 'WHAT CHANGES?', () => ((S.sheet = true), (S.page = 0), moved('close')), { size: 26 }));
    return out;
  }
  function side(ctx, team, mirror) {
    const x = (v) => (mirror ? FS.W - v : v);
    const k = FS.easeOutCubic(FS.clamp(S.t / 0.4, 0, 1));
    const slide = (mirror ? 1 : -1) * (1 - k) * 420;
    [[0, 62], [2, 162], [3, 262]].forEach(([i, at], n) => {
      A.man(ctx, team.cards[i], x(at) + slide, 356 - (n % 2) * 16, 1.72, team.kit, { flip: mirror, pose: i ? 'idle' : 'guard', t: S.t + n });
    });
    A.glow(ctx, x(416) + slide, 250, 150, A.accent(team.kit), 0.45);
    A.man(ctx, team.cards[1], x(416) + slide, 362, 2.45, team.kit, { flip: mirror, pose: 'guard', t: S.t });
  }
  function teamName(ctx, team, x, mirror) {
    A.badge(ctx, team.kit, team.short, mirror ? x + 232 : x - 232, 110, 28);
    shout(ctx, up(team.name), x, 100, 50, 380, { color: '#ffffff' });
    say(ctx, up(team.full), x, 140, 22, A.accent(team.kit), 380, { stroke: '#111111', lw: 5 });
  }
  function duoWords(ctx, team, x, align) {
    const d = team.duos.slice(0, 3);
    box(ctx, align === 'left' ? 10 : 646, 564, 624, 30, 'rgba(14,12,28,0.9)', null, 0, 8);
    if (!d.length) return say(ctx, S.vm.format === 'level' ? 'NO DUOS ON LEVEL FIELD' : 'NO DUOS', x, 580, 20, SOFT, 600, { align });
    say(ctx, d.map((q) => q.icon + ' ' + q.name).join('    '), x, 580, d.length > 2 ? 20 : 22, d[0].color, 600, { align });
  }
  function receivedBg(ctx) {
    const vm = S.vm;
    if (!vm.you) return strangerBg(ctx);
    const { you, them } = vm;
    A.street(ctx, venueId(vm.venue), 0.56);
    A.sash(ctx, you.kit, -60, 280, 260, 0.34);
    A.sash(ctx, them.kit, 1060, 280, -260, 0.34);
    A.rays(ctx, 640, 250, 700, A.accent(them.kit), S.t, 0.09);
    // Four stars against the same four.
    const mirror = pairs(you, them).every(([a, b]) => twins(a, b));
    say(ctx, mirror ? 'MIRROR MATCH!' : 'CHALLENGE RECEIVED!', 640, 40, 40, YELLOW, 560, { italic: true, stroke: '#111111', lw: 8 });
    side(ctx, you, false);
    side(ctx, them, true);
    teamName(ctx, you, 330, false);
    teamName(ctx, them, 950, true);
    A.rating(ctx, you.ovr, 552, 184, 42, A.accent(you.kit), 'TEAM');
    A.rating(ctx, them.ovr, 728, 184, 42, A.accent(them.kit), 'TEAM');
    A.versus(ctx, 640, 282, 108, S.t, (S.t - 0.3) / 0.25);

    A.tab(ctx, 'YOU', 100, 378, GREEN, 150, 24);
    A.tab(ctx, 'CPU PLAYS THEM', 1140, 378, PINK, 250, 24);
    if (vm.said) {
      A.poly(ctx, [[876, 366], [912, 340], [896, 374]], '#ffffff');
      box(ctx, 372, 360, 536, 62, '#ffffff', '#111111', 3, 14);
      say(ctx, up(vm.them.name) + ' SAYS', 640, 376, 20, '#a3282f', 500);
      say(ctx, '“' + vm.said + '”', 640, 404, 21, '#111111', 514, { font: SANS });
    }
    table(ctx, you, them, vm.said ? 428 : 402);
    duoWords(ctx, you, 20, 'left');
    duoWords(ctx, them, 1260, 'right');

    // Why one way of playing is off or suggested.
    const off = (vm.formats || []).find((f) => f.off);
    const other = vm.suggest && vm.suggest.id !== vm.format;
    const tip = vm.suggest && vm.suggest.why;
    const f = (vm.formats || []).find((q) => q.id === vm.format);
    const words = off ? up(off.name) + ' IS OFF: ' + off.off : tip && other ? 'TRY ' + formatName(vm.suggest.id) + ': ' + tip : tip || (f && f.text) || '';
    const l = lines(ctx, words, 21, 566, 2);
    l.out.forEach((row, i) => say(ctx, row, 14, 617 + (i - (l.out.length - 1) / 2) * 23, l.size, off || (tip && other) ? '#ffd7a8' : '#ffffff', 566, { align: 'left', font: SANS }));
    say(ctx, '🏟 ' + venueName(vm.venue), 1136, 618, 24, '#ffffff', 260);
  }
  // The two crews, player against player.
  function table(ctx, you, them, top) {
    const step = (562 - top) / 4;
    pairs(you, them).forEach(([a, b, what], i) => {
      const y = top + i * step;
      const mid = y + step / 2;
      const same = twins(a, b);
      box(ctx, 10, y + 2, 1260, step - 4, same ? 'rgba(130,30,100,0.93)' : 'rgba(14,12,28,0.91)', same ? '#ff7ad9' : 'rgba(255,255,255,0.14)', same ? 3 : 2, 8);
      const one = (c, team, m) => {
        const x = (v) => (m ? FS.W - v : v);
        const align = m ? 'right' : 'left';
        ctx.fillStyle = team.kit.c1;
        ctx.fillRect(m ? FS.W - 26 : 16, y + 7, 10, step - 14);
        say(ctx, (c.key === team.top ? '★ ' : '') + up(c.n), x(36), mid + 1, 25, c.key === team.top ? YELLOW : '#ffffff', 188, { align, italic: true });
        say(ctx, (c.special.icon || '★') + ' ' + up(c.special.name), x(234), mid + 1, 20, SOFT, 188, { align });
        say(ctx, 'LV ' + c.level, x(478), mid + 1, 20, '#ffffff', 48, { align: m ? 'left' : 'right' });
      };
      one(a, you, false);
      one(b, them, true);
      say(ctx, a.ovr, 520, mid + 1, 32, a.ovr >= b.ovr ? GREEN : '#ffffff', 56, { italic: true });
      say(ctx, b.ovr, 760, mid + 1, 32, b.ovr >= a.ovr ? GREEN : '#ffffff', 56, { italic: true });
      say(ctx, same ? '👯 TWINS 👯' : what, 640, mid + 1, same ? 24 : 20, same ? '#ffffff' : what === 'CAPTAINS' ? YELLOW : SOFT, 170);
    });
  }
  // No career on this device: their crew, and what to do about it.
  function strangerBg(ctx) {
    const vm = S.vm;
    const t = vm.them;
    const accent = A.accent(t.kit);
    A.street(ctx, venueId(vm.venue), 0.6);
    A.sash(ctx, t.kit, 120, 200, 180, 0.3);
    A.rays(ctx, 371, 300, 620, accent, S.t, 0.13);
    A.badge(ctx, t.kit, t.short, 202, 50, 34);
    shout(ctx, up(t.name) + ' WANTS A MATCH!', 260, 40, 50, 690, { align: 'left' });
    say(ctx, up(t.full), 262, 88, 26, accent, 560, { align: 'left', stroke: '#111111', lw: 5 });
    lineup(ctx, t, { feet: 390, scale: 2, plate: 182 });
    A.rating(ctx, t.ovr, 1118, 82, 58, accent, 'TEAM');
    if (vm.said) {
      box(ctx, 970, 156, 296, 156, '#ffffff', '#111111', 3, 16);
      say(ctx, up(t.name) + ' SAYS', 1118, 180, 20, '#a3282f', 270);
      wrap(ctx, '“' + vm.said + '”', 1118, 212, 22, '#111111', 272, 4);
    }
    panel(ctx, 970, 324, 296, 292, YELLOW);
    say(ctx, 'NO CAREER HERE', 1118, 356, 30, YELLOW, 270, { italic: true });
    wrap(ctx, 'Open the game in the browser or app that has your career, and paste the code in My Crew. New here? Start Road to Legend!', 1118, 394, 22, '#ffffff', 272, 6);
    const words = shareWords();
    if (words) wrap(ctx, words[0], 1118, 570, 20, words[1], 280, 2);
  }

  // ---- what Level Field changes, both crews side by side.
  const PER = 7;
  const changesOf = (k) => (S.vm.changes && S.vm.changes[k]) || [];
  const pages = () => Math.max(1, Math.ceil(Math.max(changesOf('you').length, changesOf('them').length) / PER));
  function sheetItems() {
    const vm = S.vm;
    const level = (vm.formats || []).find((f) => f.id === 'level');
    const out = [item('close', 40, 632, 280, 72, 'CLOSE', back, { first: true, size: 32 })];
    if (pages() > 1) out.push(item('more', 340, 632, 280, 72, 'MORE ' + ((S.page % pages()) + 1) + '/' + pages() + ' ▶', () => (S.page++, moved('more', 'menu')), { size: 30 }));
    if (level && !level.off && vm.format !== 'level') out.push(big('level', 900, 632, 340, 72, 'PLAY LEVEL FIELD', () => ((S.sheet = false), send({ a: 'format', id: 'level' })), { size: 30 }));
    return out;
  }
  function sheetOver(ctx) {
    const vm = S.vm;
    dim(ctx);
    shout(ctx, 'WHAT LEVEL FIELD CHANGES', 640, 46, 50, 1200);
    say(ctx, 'Same players, same looks, same shirts. Everybody starts as a rookie.', 640, 96, 24, '#ffffff', 1200, { font: SANS });
    ['you', 'them'].forEach((k, s) => {
      const t = vm[k];
      const x = 30 + s * 620;
      panel(ctx, x, 120, 600, 496, A.accent(t.kit));
      say(ctx, (s ? 'THEM: ' : 'YOU: ') + up(t.name), x + 300, 148, 30, A.accent(t.kit), 560, { italic: true });
      const list = changesOf(k);
      const from = (S.page % pages()) * PER;
      if (!list.length) wrap(ctx, 'Nothing changes for this crew.', x + 300, 340, 26, GREEN, 520, 2);
      list.slice(from, from + PER).forEach((c, i) => {
        const y = 178 + i * 62;
        box(ctx, x + 12, y, 576, 56, 'rgba(255,255,255,0.07)', null, 0, 10);
        R().emoji(ctx, c.icon || '•', x + 40, y + 28, 28);
        say(ctx, up(c.n), x + 70, y + 16, 21, YELLOW, 500, { align: 'left' });
        say(ctx, c.text, x + 70, y + 41, 20, '#ffffff', 505, { align: 'left', font: SANS });
      });
    });
  }

  // ---------------------------------------------------------------- the paste box
  const FIELD = [190, 262, 900, 180];
  const clipboard = () => (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard : null);
  function pasteItems() {
    const ok = () => {
      if (field.el) S.text = field.el.value;
      send({ a: 'code', text: S.text });
    };
    const out = [
      backItem(),
      item('field', FIELD[0], FIELD[1], FIELD[2], FIELD[3], '', () => field.el && field.el.focus(), { first: true, draw: fieldBox }),
      big('ok', 700, 540, 390, 96, 'OK ▶', ok, { size: 48 }),
    ];
    if (clipboard()) out.push(item('clip', 190, 540, 390, 96, '📋 PASTE', fromClipboard, { share: true, size: 38 }));
    return out;
  }
  function fromClipboard() {
    const c = clipboard();
    if (!c) return;
    sfx('ok');
    const put = (s) => {
      S.text = String(s);
      if (field.el) field.el.value = S.text;
    };
    // Refused: the box still takes a long press or Ctrl V.
    c.readText().then(put, () => field.el && field.el.focus());
  }
  const fieldBox = (ctx, b, hot) => box(ctx, b.x, b.y, b.w, b.h, '#ffffff', hot ? YELLOW : '#19e6ff', 6, 12);
  function pasteBg(ctx) {
    const err = S.vm.error && (TROUBLE[S.vm.error] || TROUBLE.broken);
    A.street(ctx, 'rio', 0.7);
    A.rays(ctx, 640, 120, 800, '#19e6ff', S.t, 0.08);
    R().emoji(ctx, '📩', 260, 112 + Math.sin(S.t * 3) * 5, 80);
    R().emoji(ctx, '⚽', 1020, 112 - Math.sin(S.t * 3) * 5, 80);
    shout(ctx, 'GOT A CHALLENGE?', 640, 112, 72, 620);
    say(ctx, 'Paste the code or the whole message here.', 640, 218, 30, '#ffffff', 900, { font: SANS });
    if (!err) return say(ctx, 'It starts with FS-C1-', 640, 488, 26, SOFT, 800, { font: SANS });
    box(ctx, 190, 454, 900, 74, '#5a1822', PINK, 3, 12);
    say(ctx, err[2] + ' ' + err[0], 640, 477, 26, YELLOW, 870);
    say(ctx, err[1], 640, 509, 21, '#ffffff', 870, { font: SANS });
  }

  // ---------------------------------------------------------------- FULL TIME
  function resultItems() {
    return [
      item('rematch', 14, 624, 290, 86, '↻ REMATCH', () => send({ a: 'rematch' }), { size: 36 }),
      big('return', 322, 624, 636, 86, 'SEND RETURN CHALLENGE ▶', () => send({ a: 'return' }), { first: true, size: 42 }),
      item('done', 976, 624, 290, 86, 'DONE', () => send({ a: 'done' }), { size: 36 }),
    ];
  }
  function resultBg(ctx) {
    const vm = S.vm;
    const { you, them, score, winner } = vm;
    const won = winner === 0;
    const hero = won ? you : them;
    A.street(ctx, venueId(vm.venue), 0.64);
    A.sash(ctx, you.kit, -80, 250, 240, 0.3);
    A.sash(ctx, them.kit, 1110, 250, -240, 0.3);
    A.rays(ctx, won ? 190 : 1090, 280, 560, A.accent(hero.kit), S.t, 0.2);

    // Penalties or one goal: that was close. More: there is a rematch for that.
    const close = !!vm.pens || Math.abs(vm.score[0] - vm.score[1]) < 2;
    shout(ctx, won ? 'YOU WIN!' : close ? 'SO CLOSE!' : 'NEXT TIME!', 640, 62, 92, 600, { color: won ? YELLOW : '#ffffff' });
    [you, them].forEach((t, i) => {
      const x = i ? 1090 : 190;
      const win = winner === i;
      say(ctx, up(t.name), x, 40, 40, '#ffffff', 330, { italic: true, stroke: '#111111', lw: 7 });
      say(ctx, i ? 'CPU CREW' : 'YOUR CREW', x, 78, 22, A.accent(t.kit), 290, { stroke: '#111111', lw: 5 });
      const jump = win ? Math.abs(Math.sin(S.t * 5)) * 22 : 0;
      if (win) A.glow(ctx, x, 280, 190, A.accent(t.kit), 0.5);
      A.man(ctx, captainOf(t), x, 400 - jump, win ? 3.2 : 2.75, t.kit, { flip: !!i, pose: win ? 'cheer' : 'idle', t: S.t });
      if (win) R().emoji(ctx, '🏆', x + (i ? -118 : 118), 160 + Math.sin(S.t * 3) * 6, 60);
      else R().emoji(ctx, '💧', x + (i ? -54 : 54), 190 + ((S.t * 30) % 20), 30);
      A.tab(ctx, up(captainOf(t).n), x, 414, A.accent(t.kit), 300, 26);
    });

    const pop = 1 + Math.max(0, 1 - S.t / 0.45) * 0.6;
    ctx.save();
    ctx.translate(640, 222);
    ctx.scale(pop, pop);
    const o = { italic: true, stroke: '#111111', lw: 18 };
    say(ctx, score[0], -132, 0, 220, won ? YELLOW : '#ffffff', 190, o);
    say(ctx, '-', 0, -6, 130, '#ffffff', 60, o);
    say(ctx, score[1], 132, 0, 220, winner === 1 ? YELLOW : '#ffffff', 190, o);
    ctx.restore();
    if (vm.pens) A.tab(ctx, 'PENALTIES ' + vm.pens[0] + ' - ' + vm.pens[1], 640, 350, YELLOW, 420, 28);
    A.tab(ctx, 'vs CPU', 640, vm.pens ? 388 : 356, PINK, 200, 26);
    say(ctx, formatName(vm.format) + '  ·  ' + venueName(vm.venue), 640, 422, 20, SOFT, 460);

    const list = (vm.highlights || []).slice(0, 4);
    const w = 308;
    const left = 640 - (list.length * (w + 8) - 8) / 2;
    list.forEach((h, i) => {
      const x = left + i * (w + 8);
      const k = FS.easeOutBack(FS.clamp((S.t - 0.5 - i * 0.15) / 0.35, 0, 1));
      const y = 442 + (1 - k) * 40;
      const t = h.team === 1 ? them : you;
      box(ctx, x, y, w, 128, 'rgba(14,12,28,0.94)', A.accent(t.kit), 4, 14);
      R().emoji(ctx, h.icon || '⭐', x + 30, y + 30, 34);
      say(ctx, up(h.title), x + 56, y + 31, 24, A.accent(t.kit), w - 66, { align: 'left', italic: true });
      wrap(ctx, h.text, x + w / 2, y + 68, 20, '#ffffff', w - 20, 3);
    });
    if (!list.length) say(ctx, 'A match to remember. Well, mostly.', 640, 506, 30, '#ffffff', 900, { font: SANS });
    const duos = (vm.duos || []).slice(0, 4);
    const dw = duos.length ? Math.min(400, Math.floor(1240 / duos.length) - 8) : 0;
    duos.forEach((d, i) => {
      const x = 640 - (duos.length * (dw + 8) - 8) / 2 + i * (dw + 8);
      box(ctx, x, 580, dw, 34, 'rgba(14,12,28,0.94)', d.color, 2, 8);
      say(ctx, d.icon + ' ' + d.name + ' ×' + d.n + (d.team === 1 ? ' (THEIRS)' : ''), x + dw / 2, 598, 21, d.color, dw - 16);
    });
  }

  // ---------------------------------------------------------------- trouble
  const ACTS = { paste: 'PASTE A CODE', road: 'ROAD TO LEGEND', copy: 'COPY THE CODE', level: 'TRY LEVEL FIELD', back: '◀ BACK' };
  function troubleItems() {
    const given = (S.vm.acts || []).filter((id) => Object.prototype.hasOwnProperty.call(ACTS, id));
    // The way out goes on the left, the thing to do beside it.
    const acts = (given.length ? given : ['back']).slice().sort((a, b) => (b === 'back') - (a === 'back'));
    if (canShow()) acts.push('show');
    const w = Math.min(400, Math.floor(1240 / acts.length) - 16);
    const left = 640 - (acts.length * (w + 16) - 16) / 2;
    const primary = acts.find((id) => id !== 'back' && id !== 'show');
    return acts.map((id, i) => {
      const x = left + i * (w + 16);
      if (id === 'show') return item('show', x, 614, w, 90, 'SHOW THE CODE', showCode, { size: 28, fill: '#6b2a34' });
      const copy = id === 'copy';
      const o = { first: id === primary || !primary, size: 32, share: copy, off: copy && noShare() };
      if (id === primary && !o.off) Object.assign(o, { fill: YELLOW, fg: '#111111' });
      return item(id, x, 614, w, 90, ACTS[id], () => (copy ? give({ a: 'copy' }) : send({ a: id })), o);
    });
  }
  function troubleBg(ctx) {
    const vm = S.vm;
    const t = vm.them;
    const [head, what, icon] = TROUBLE[vm.kind] || TROUBLE.broken;
    A.street(ctx, 'bue', 0.7);
    A.rays(ctx, 640, 130, 800, t ? A.accent(t.kit) : '#19e6ff', S.t, 0.09);
    const lift = t ? 0 : 70;
    R().emoji(ctx, icon, 640, 98 + lift + Math.sin(S.t * 2.5) * 5, 100);
    shout(ctx, head, 640, 204 + lift, 58, 1180);
    const l = lines(ctx, what, 30, 960, 2);
    l.out.forEach((row, i) => say(ctx, row, 640, 272 + lift + i * 38, l.size, '#ffffff', 960, { font: SANS, stroke: '#111111', lw: 6 }));
    if (t) {
      panel(ctx, 250, 340, 780, 236, A.accent(t.kit));
      say(ctx, up(t.name) + '’S CREW IS WAITING', 640, 366, 28, A.accent(t.kit), 700, { italic: true });
      t.cards.forEach((c, i) => {
        const x = 362 + i * 185;
        A.man(ctx, c, x, 522, 1.45, t.kit, { pose: i === 1 ? 'cheer' : 'idle', t: S.t + i });
        say(ctx, up(c.n), x, 552, 22, i === 1 ? YELLOW : '#ffffff', 175);
      });
    }
    const words = shareWords();
    if (words) say(ctx, words[0], 640, 595, 22, words[1], 1100);
  }

  // ---------------------------------------------------------------- the screens
  Object.assign(SCREENS, {
    poster: { items: posterItems, bg: posterBg, sounds: () => beat('in', 0.1, 'star') },
    received: {
      items: receivedItems, bg: receivedBg, over: () => S.sheet && sheetOver,
      sounds: () => (beat('in', 0.05, 'whoosh'), S.vm.you && beat('vs', 0.45, 'boom')),
    },
    paste: { items: pasteItems, bg: pasteBg },
    result: {
      items: resultItems, bg: resultBg, guard: 0.6,
      top: (ctx) => S.vm.winner === 0 && A.confetti(ctx, S.t, [S.vm.you.kit.c1, S.vm.you.kit.c2]),
      sounds: () => beat('end', 0.1, S.vm.winner === 0 ? 'full' : 'whistle'),
    },
    trouble: { items: troubleItems, bg: troubleBg },
  });
  const list = () => (!SCREENS[S.screen] || !S.vm ? [] : codeSheet() ? codeItems() : SCREENS[S.screen].items());

  function focused(items) {
    const live = items.filter((b) => !b.off);
    return live.find((b) => b.id === S.focus) || live.find((b) => b.first) || live.find((b) => b.id !== 'back') || live[0];
  }
  // For the checks. on: Enter presses this one.
  V.items = () => {
    const items = list();
    const f = focused(items);
    return items.map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, label: b.label, off: !!b.off, on: b === f }));
  };

  V.draw = function (ctx) {
    const sc = SCREENS[S.screen];
    if (!sc || !S.vm) return;
    const items = list();
    const f = focused(items);
    const ring = S.keys && !(FS.Touch && FS.Touch.on) && f;
    const over = codeSheet() ? codeOver : sc.over && sc.over();
    ctx.save();
    sc.bg(ctx);
    if (sc.top) sc.top(ctx);
    if (over) over(ctx);
    for (const b of items) paint(ctx, b, !!ring && b === f);
    if (ring) box(ctx, f.x - 7, f.y - 7, f.w + 14, f.h + 14, null, Math.floor(S.t * 5) % 2 ? '#ffffff' : '#19e6ff', 5, 19);
    ctx.restore();
  };

  // ---------------------------------------------------------------- the DOM box
  // A real text box over the canvas, so that a phone brings up its keyboard and can copy.
  const field = { el: null, kind: '', st: '' };
  function drop() {
    const el = field.el;
    if (!el) return;
    field.el = null;
    field.kind = field.st = '';
    el.blur();
    el.remove();
  }
  function make(kind) {
    const el = document.createElement('textarea');
    el.className = 'lgfield';
    el.spellcheck = false;
    el.autocomplete = 'off';
    el.setAttribute('autocorrect', 'off');
    el.setAttribute('autocapitalize', 'off');
    el.setAttribute('aria-label', kind === 'code' ? 'Your challenge code' : 'Paste the challenge code');
    if (kind === 'code') {
      el.readOnly = true;
      el.value = shareOf().code;
    } else {
      el.setAttribute('enterkeyhint', 'go');
      el.placeholder = 'FS-C1-…';
      el.value = S.text;
      el.addEventListener('input', () => (S.text = el.value));
    }
    el.addEventListener('focus', () => {
      S.focus = kind === 'code' ? 'code' : 'field';
      if (FS.Input && FS.Input.menu) FS.Input.menu.ok = false;
      fields();
    });
    el.addEventListener('blur', () => fields());
    // Typing must not move players, mute the game or leave the screen.
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault();
        el.blur();
      } else if (kind === 'paste' && e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        S.text = el.value;
        if (!S.sent) send({ a: 'code', text: S.text });
      }
    });
    document.body.appendChild(el);
    field.el = el;
    field.kind = kind;
  }
  // Puts the box where its place is on the canvas, or takes it away.
  let fitting = false;
  function fields(gone) {
    if (fitting) return; // removing a focused box blurs it, which comes back here
    fitting = true;
    const kind = gone || !S.vm ? '' : codeSheet() ? 'code' : S.screen === 'paste' && !S.sent ? 'paste' : '';
    if (field.el && (field.kind !== kind || (kind === 'code' && field.el.value !== shareOf().code))) drop();
    if (kind) {
      if (!field.el) make(kind);
      const el = field.el;
      const at = kind === 'code' ? CODEBOX : FIELD;
      const r = document.getElementById('game').getBoundingClientRect();
      const k = r.width / FS.W;
      const active = document.activeElement === el;
      let st = 'position:fixed;box-sizing:border-box;margin:0;padding:8px 10px;border:0;border-radius:6px;outline:none;resize:none;background:#fff;color:#111;font-family:Arial,sans-serif;font-weight:bold;word-break:break-all;-webkit-user-select:text;user-select:text;touch-action:manipulation;';
      if (kind === 'paste' && active && FS.Touch && FS.Touch.on) {
        // On a phone it goes to the top, clear of the keyboard.
        const v = window.visualViewport;
        st += 'left:4%;width:92%;top:' + ((v ? v.offsetTop : 0) + 6) + 'px;height:88px;font-size:18px;z-index:8;box-shadow:0 0 0 4px #ffe600';
      } else {
        st += 'left:' + (r.left + (at[0] + 8) * k) + 'px;top:' + (r.top + (at[1] + 8) * k) + 'px;width:' + (at[2] - 16) * k + 'px;height:' + (at[3] - 16) * k + 'px;font-size:' + Math.max(12, 26 * k) + 'px;z-index:5';
      }
      // The finger that opened this screen must not land in the box.
      if (S.t - S.since < 0.35 && !active) st += ';pointer-events:none';
      if (field.st !== st) el.style.cssText = field.st = st;
    }
    fitting = false;
  }

  // ---------------------------------------------------------------- showing
  function fresh() {
    S.since = S.t;
    S.sent = false;
    S.armed = '';
  }
  V.open = function (screen, vm) {
    fields(true);
    S.screen = V.screen = screen;
    S.vm = vm || {};
    S.t = 0;
    S.cool = 0;
    S.focus = '';
    S.sheet = false;
    S.page = 0;
    S.closed = false;
    S.heard = {};
    S.text = '';
    fresh();
    fields();
  };
  V.refresh = function (vm) {
    S.vm = vm || S.vm;
    fresh();
    if (shareOf().state !== 'failed') S.closed = false;
    fields();
  };
  V.close = function () {
    fields(true);
    S.screen = V.screen = '';
    S.vm = null;
    S.armed = '';
    S.sheet = false;
    S.text = '';
  };

  // ---------------------------------------------------------------- input
  const early = () => S.t - S.since < ((SCREENS[S.screen] && SCREENS[S.screen].guard) || 0.25);
  const under = (x, y) => {
    const items = list();
    for (let i = items.length - 1; i >= 0; i--) {
      const b = items[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  };
  V.tap = function (x, y) {
    S.armed = '';
    if (!SCREENS[S.screen] || S.sent || early()) return;
    S.keys = false;
    const b = under(x, y);
    if (!b || b.off) return;
    S.focus = b.id;
    // Sharing needs a real click: a touch only counts once the finger lifts.
    if (b.share) S.armed = b.id;
    else b.act();
  };
  V.click = function (x, y) {
    const armed = S.armed;
    S.armed = '';
    if (!armed || S.sent) return;
    const b = under(x, y);
    if (b && b.id === armed && !b.off) b.act();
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

  V.step = function (M, dt) {
    const sc = SCREENS[S.screen];
    if (!sc || !S.vm) return;
    S.t += dt;
    if (sc.sounds) sc.sounds();
    fields();
    if (S.sent) return;
    if (M.back) {
      S.keys = true;
      // A full-time screen is not to be left by a late tackle.
      if (sc.guard && early()) return;
      return back();
    }
    const dx = M.right ? 1 : M.left ? -1 : 0;
    const dy = M.down ? 1 : M.up ? -1 : 0;
    if (!dx && !dy && !M.ok) return;
    const first = !S.keys;
    S.keys = true;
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

  // What the Play Live screens (js/liveview.js) draw with, so that the two look like one game.
  // lineup steps in by this screen's own clock: theirs is lent to it for the drawing.
  V.kit = {
    item, big, paint, toward, slotButton, table, twins, powerStrip,
    lineup: (ctx, team, o, t) => {
      const was = S.t;
      S.t = t;
      lineup(ctx, team, o);
      S.t = was;
    },
  };
})();
