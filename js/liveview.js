'use strict';
// Fight Soccer — Play Live: the screens. docs/legends/play-live.md
// It draws the view models it is given and turns taps and keys into acts. It decides
// nothing and never touches storage, a career or the net. The friend can change a screen at
// any moment, so a press only counts on a button that has stood still long enough to be seen.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const A = FS.CrewArt;
  const { SANS, YELLOW, GREEN, PINK, SOFT, box, panel, say, lines, wrap, shout } = C;

  const V = (FS.LiveView = {});
  V.screen = '';
  V.on = () => {};
  V.painting = null; // the button being drawn, for the checks

  const SEEN = 0.25; // a new or moved button takes no press before this
  const RISKY = 0.7; // READY, REMATCH and a button the focus was pushed to
  // Never where the focus goes by itself.
  const AWAY = ['back', 'leave', 'usual', 'done'];

  const S = {
    screen: '',
    vm: null,
    t: 0, // seconds on this screen
    focus: '', // the button the player chose, even while it is not there
    shown: '', // the one that has the ring now
    shownAt: 0, // when the ring was moved by something else than the player
    keys: false,
    sent: false, // an act has gone, and nobody has answered yet
    sheet: false, // what Level Field changes
    page: 0,
    born: {}, // id: what a button was and since when
    stamp: '', // the crew or the settings on show, in one word
    heard: {},
  };

  const R = () => FS.Render;
  const K = () => FS.CrewView.kit;
  const sfx = (n) => FS.Audio && FS.Audio.sfx(n);
  const up = (s) => String(s).toUpperCase();
  const slots = () => (S.vm && S.vm.slots) || [];
  const venueId = (v) => (v && v.id) || v || 'rio';
  const venueName = (v) => (v && v.name) || (FS.VENUES[venueId(v)] || FS.VENUES.rio).name;
  const formatName = (id) => (id === 'level' ? 'LEVEL FIELD' : 'AS TRAINED');
  const dots = () => '.'.repeat(1 + (Math.floor(S.t * 2) % 3));

  // ---------------------------------------------------------------- buttons
  const item = (id, x, y, w, h, label, act, o) => K().item(id, x, y, w, h, label, act, o);
  const big = (id, x, y, w, h, label, act, o) => K().big(id, x, y, w, h, label, act, o);
  function send(a) {
    S.sent = true;
    sfx(a.a === 'back' || a.a === 'leave' ? 'back' : 'ok');
    V.on(a);
  }
  const does = (a) => () => send(a);
  // One of a few choices: pressing the one that is on asks for nothing.
  const choice = (id, x, y, w, h, label, sel, a, o) => item(id, x, y, w, h, label, () => (sel ? sfx('menu') : send(a)), Object.assign({ sel }, o));
  const slotItems = (x, y) =>
    slots().map((q, i) => choice('slot:' + q.id, x + i * 154, y, 148, 64, q.name, q.on, { a: 'slot', id: q.id }, { draw: (ctx, b) => K().slotButton(ctx, q, b) }));

  // A button with a big word and a small line under it.
  const twoRows = (big1, small, size) => (ctx, b) => {
    box(ctx, b.x + 5, b.y + 7, b.w, b.h, 'rgba(0,0,0,0.55)');
    box(ctx, b.x, b.y, b.w, b.h, b.fill, '#111111', 5);
    const cx = b.x + b.w / 2;
    say(ctx, big1, cx, b.y + b.h * 0.4, size, b.fg, b.w - 26, { italic: true });
    say(ctx, small, cx, b.y + b.h * 0.76, 22, b.sub || '#5a1020', b.w - 26);
  };

  // ---------------------------------------------------------------- shared drawing
  // A crew's colours and a slow wheel of light behind everything.
  function backdrop(ctx, venue, shade, a, b) {
    A.street(ctx, venueId(venue), shade);
    if (a) A.sash(ctx, a.kit, -70, 260, 240, 0.3);
    if (b) A.sash(ctx, b.kit, 1090, 260, -240, 0.3);
  }
  // The friend's line, when something is wrong with it.
  const signalWords = () => {
    const s = S.vm.signal;
    if (s === 'quiet') return '📶 WEAK SIGNAL. Hang on' + dots();
    if (s === 'away') return '💤 Your friend looked away. Wait a moment' + dots();
    return '';
  };
  function signalTab(ctx, x, y, max) {
    const words = signalWords();
    if (!words) return false;
    box(ctx, x - max / 2, y - 22, max, 44, '#5a1822', PINK, 3, 10);
    say(ctx, words, x, y + 1, 22, '#ffffff', max - 24);
    return true;
  }
  // Who this is, over their line-up.
  function heading(ctx, t, tab) {
    // No tab: something more urgent goes where it would be.
    const accent = A.accent(t.kit);
    A.badge(ctx, t.kit, t.short, 202, 58, 38);
    shout(ctx, up(t.full), 262, 48, 62, 560, { align: 'left' });
    say(ctx, up(t.name), 264, 100, 30, accent, 560, { align: 'left', italic: true, stroke: '#111111', lw: 6 });
    A.rating(ctx, t.ovr, 896, 66, 56, accent, 'TEAM');
    if (tab) A.tab(ctx, tab, 478, 148, YELLOW, 760, 30);
  }
  function stage(ctx, t) {
    A.rays(ctx, 371, 330, 620, A.accent(t.kit), S.t, 0.13);
    K().lineup(ctx, t, { feet: 462, scale: 2.55, plate: 182 }, S.t);
  }
  // The column of things to do, as on MY CHALLENGE.
  function rail(ctx, t) {
    box(ctx, 956, -6, 330, FS.H + 12, 'rgba(10,8,24,0.86)', null, 0, 0);
    ctx.fillStyle = t ? A.accent(t.kit) : YELLOW;
    ctx.fillRect(956, 0, 5, FS.H);
  }
  function noCrew(ctx) {
    panel(ctx, 150, 220, 660, 250, YELLOW);
    R().emoji(ctx, '📭', 480, 290, 80);
    say(ctx, 'NO CREW HERE', 480, 374, 46, YELLOW, 620, { italic: true });
    wrap(ctx, 'Pick a career, or play the usual way.', 480, 428, 26, '#ffffff', 600, 2);
  }

  // ---------------------------------------------------------------- PLAY LIVE
  const RAIL = 964;
  function startItems() {
    const out = [item('back', 14, 10, 132, 64, '◀ BACK', does({ a: 'back' }), { size: 28 })];
    const two = (id, y, label, small, fill, first) =>
      big(id, RAIL, y, 302, 136, label, does({ a: id }), { fill, first, fg: '#111111', draw: twoRows(label, small, 66) });
    out.push(two('host', 92, 'HOST', 'get a code', YELLOW, true));
    out.push(two('join', 250, 'JOIN', 'type a code', '#19e6ff'));
    out.push(...slotItems(RAIL, 448));
    out.push(item('lineup', RAIL, 582, 302, 64, 'CHANGE MY LINEUP', does({ a: 'lineup' }), { size: 26 }));
    return out;
  }
  function startBg(ctx) {
    const t = S.vm.you;
    backdrop(ctx, 'rio', 0.6, t);
    if (t) {
      stage(ctx, t);
      heading(ctx, t, 'PLAY A FRIEND WITH YOUR CREW!');
    } else noCrew(ctx);
    rail(ctx, t);
    shout(ctx, 'PLAY LIVE', 1115, 46, 54, 290);
    if (slots().length) say(ctx, 'WHICH CAREER', 1115, 424, 22, SOFT, 290);
    else wrap(ctx, 'Two people. Two screens. One match!', 1115, 440, 24, '#ffffff', 270, 2);
    box(ctx, 8, 664, 948, 52, 'rgba(10,8,24,0.94)', YELLOW, 3, 10);
    say(ctx, 'One presses HOST and reads out the code. The other presses JOIN.', 482, 691, 24, '#ffffff', 924, { font: SANS });
  }

  // ---------------------------------------------------------------- picking
  // What is wrong with a crew: whose it is, and what to do.
  function badWords(bad) {
    const mine = bad.who === 'you';
    const head = mine ? 'YOUR CREW CANNOT BE USED' : 'YOUR FRIEND’S CREW CANNOT BE USED';
    // "new" and "old" are about whose game it is that read the other's crew.
    if (bad.why === 'new') return [head, mine ? 'Your game is newer. Ask your friend to reload with internet on.' : 'Their game is newer. Reload yours with internet on.'];
    if (bad.why === 'old') return [head, mine ? 'Your game is older. Reload it with internet on.' : 'Their game is older. Ask your friend to reload with internet on.'];
    return [head, mine ? 'Try your other career, or play the usual way.' : 'Ask your friend to pick another crew, or play the usual way.'];
  }
  function bringButton(ctx, b) {
    box(ctx, b.x + 5, b.y + 7, b.w, b.h, 'rgba(0,0,0,0.55)');
    box(ctx, b.x, b.y, b.w, b.h, YELLOW, '#111111', 5);
    say(ctx, 'BRING THIS', b.x + b.w / 2, b.y + 42, 52, '#111111', b.w - 26, { italic: true });
    say(ctx, 'CREW ▶', b.x + b.w / 2, b.y + 96, 52, '#111111', b.w - 26, { italic: true });
  }
  // Another crew may be brought when none has gone, or the one that went is no good.
  const open2bring = () => !S.vm.sent || !!(S.vm.bad && S.vm.bad.who === 'you');
  function pickItems() {
    const vm = S.vm;
    const out = [];
    if (vm.you && open2bring()) {
      out.push(big('bring', RAIL, 226, 302, 136, 'BRING THIS CREW', does({ a: 'bring' }), { first: true, fg: '#111111', meaning: S.stamp, draw: bringButton }));
    }
    if (open2bring()) out.push(...slotItems(RAIL, 508));
    out.push(item('usual', RAIL, 582, 302, 64, 'PLAY THE USUAL WAY', does({ a: 'usual' }), { size: 26 }));
    out.push(item('leave', RAIL, 652, 302, 64, 'LEAVE', does({ a: 'leave' }), { size: 28 }));
    return out;
  }
  function pickBg(ctx) {
    const vm = S.vm;
    const { you, them, bad } = vm;
    backdrop(ctx, 'rio', 0.62, you);
    if (you) {
      stage(ctx, you);
      heading(ctx, you, bad ? '' : open2bring() ? 'YOUR FRIEND WILL SEE THIS' : 'YOUR CREW IS ON ITS WAY');
      K().powerStrip(ctx, you);
    } else noCrew(ctx);
    if (bad) {
      const [head, what] = badWords(bad);
      box(ctx, 16, 122, 924, 76, '#5a1822', PINK, 4, 12);
      say(ctx, '⚠️ ' + head, 478, 147, 28, YELLOW, 896, { italic: true });
      say(ctx, what, 478, 180, 22, '#ffffff', 896, { font: SANS });
    }
    rail(ctx, you);
    shout(ctx, 'CONNECTED!', 1115, 40, 50, 290);
    if (you && open2bring()) wrap(ctx, 'They see these four: levels, training, moves and duos, the shirt and captain. Nothing else.', 1115, 92, 22, '#ffffff', 284, 5);
    else if (you) {
      say(ctx, 'WAITING FOR', 1115, 250, 38, '#ffffff', 290, { italic: true });
      say(ctx, 'YOUR FRIEND' + dots(), 1115, 296, 38, '#ffffff', 290, { italic: true });
      R().emoji(ctx, '⏳', 1115, 164 + Math.sin(S.t * 3) * 6, 70);
    }
    // Their crew, when it came first.
    if (them) {
      const accent = A.accent(them.kit);
      panel(ctx, RAIL, 368, 302, 134, accent);
      say(ctx, up(them.name) + ' · TEAM ' + them.ovr, 1115, 388, 22, accent, 282);
      them.cards.forEach((c, i) => {
        const y = 415 + i * 23;
        say(ctx, up(c.n), RAIL + 14, y, 20, '#ffffff', 220, { align: 'left' });
        say(ctx, c.ovr, RAIL + 288, y, 22, YELLOW, 50, { align: 'right' });
      });
    } else if (!bad && !signalWords()) wrap(ctx, 'Your friend is picking too.', 1115, 420, 22, SOFT, 284, 2);
    if (signalWords()) signalTab(ctx, 478, you ? 214 : 190, 700);
  }

  // ---------------------------------------------------------------- the lobby
  const FORMAT = {
    trained: ['💪', 'AS TRAINED', 'Your levels, moves and duos come along.'],
    level: ['⚖️', 'LEVEL FIELD', 'All start as level 1 rookies. Same four, same looks.'],
  };
  const changesOf = (k) => (S.vm.changes && S.vm.changes[k]) || [];
  const PER = 7;
  const pages = () => Math.max(1, Math.ceil(Math.max(changesOf('you').length, changesOf('them').length) / PER));
  const formatOf = (id) => (S.vm.formats || []).find((f) => f.id === id);
  const maySet = () => !!(S.vm.host && S.vm.may && S.vm.may.set && !S.vm.going);
  const suggested = () => {
    const s = S.vm.suggest;
    return s && s.id !== S.vm.format && formatOf(s.id) && !formatOf(s.id).off ? s : null;
  };
  const CARD = [10, 420];

  function formatCard(ctx, id, x, on, pressable, tip) {
    const f = formatOf(id);
    const [icon, name, text] = FORMAT[id];
    const off = !!(f && f.off);
    const y = 362;
    if (pressable) box(ctx, x + 5, y + 6, 400, 116, 'rgba(0,0,0,0.55)');
    box(ctx, x, y, 400, 116, off ? 'rgba(14,12,28,0.9)' : on ? '#ffffff' : '#2c2a46', off ? 'rgba(255,255,255,0.3)' : on ? YELLOW : '#111111', on ? 7 : 4);
    R().emoji(ctx, off ? '🔒' : icon, x + 48, y + 58, 56);
    const ink = on && !off ? '#111111' : '#ffffff';
    say(ctx, name + (on ? '  ✔' : ''), x + 92, y + 26, 34, off ? SOFT : ink, 296, { align: 'left', italic: true });
    const l = lines(ctx, off ? 'Not this time. ' + f.off : text, 20, 298, 3);
    l.out.forEach((row, i) => say(ctx, row, x + 92, y + 58 + i * 22, l.size, off ? '#ffd7a8' : ink, 298, { align: 'left', font: SANS }));
    if (tip) A.tab(ctx, 'TRY THIS', x + 346, y + 24, '#ffa23a', 100, 20);
  }

  function lobbyItems() {
    const vm = S.vm;
    if (S.sheet) return sheetItems();
    const out = [];
    if (maySet()) {
      ['trained', 'level'].forEach((id, i) => {
        const f = formatOf(id);
        if (!f || f.off) return;
        out.push(choice('format:' + id, CARD[i], 362, 400, 116, FORMAT[id][1], id === vm.format, { a: 'format', id }, { draw: (ctx) => formatCard(ctx, id, CARD[i], id === vm.format, true, !!suggested() && suggested().id === id) }));
      });
      const venues = vm.venues || [];
      const w = (434 - (venues.length - 1) * 6) / Math.max(1, venues.length);
      venues.forEach((v, i) => {
        const name = v.id === 'bue' ? 'B. AIRES' : v.id === 'rio' ? 'RIO' : up(v.name);
        out.push(choice('venue:' + v.id, 836 + i * (w + 6), 394, w, 84, name, v.id === venueId(vm.venue), { a: 'venue', id: v.id }, { size: 24 }));
      });
    }
    out.push(item('changes', 944, 484, 326, 64, 'WHAT CHANGES?', () => ((S.sheet = true), (S.page = 0), turned()), { size: 28 }));
    const mine = !!(vm.ready && vm.ready.you);
    if (vm.may && vm.may.ready) {
      const small = mine ? (vm.going ? 'press to stop the start' : 'waiting for your friend' + dots()) : vm.ready && vm.ready.them ? 'your friend is ready!' : 'press when you want to play';
      const label = mine ? 'NOT READY YET' : 'READY!';
      out.push(
        big('ready', 616, 558, 654, 154, label, does({ a: 'ready', on: !mine }), {
          first: true,
          guard: RISKY,
          meaning: S.stamp, // what a press would agree to: when that changes, a new button
          fill: mine ? '#3d3670' : YELLOW,
          fg: mine ? '#ffffff' : '#111111',
          sub: mine ? '#ffffff' : '#5a1020',
          draw: twoRows(label, small, mine ? 58 : 80),
        })
      );
    }
    out.push(item('leave', 10, 648, 166, 64, 'LEAVE', does({ a: 'leave' }), { size: 26 }));
    out.push(item('repick', 186, 648, 166, 64, 'MY CREW', does({ a: 'repick' }), { size: 26 }));
    out.push(item('usual', 362, 648, 240, 64, 'USUAL GAME', does({ a: 'usual' }), { size: 26 }));
    return out;
  }

  // Your side is left and green, your friend's right and pink, whatever the shirts.
  function teamHead(ctx, t, mirror) {
    const x = (v) => (mirror ? FS.W - v : v);
    const align = mirror ? 'right' : 'left';
    const accent = A.accent(t.kit);
    A.badge(ctx, t.kit, t.short, x(48), 46, 30);
    A.tab(ctx, mirror ? 'YOUR FRIEND' : 'YOU', x(mirror ? 178 : 136), 22, mirror ? PINK : GREEN, 190, 24);
    shout(ctx, up(t.name), x(92), 60, 40, 370, { align, color: '#ffffff' });
    say(ctx, up(t.full), x(92), 92, 20, accent, 370, { align, stroke: '#111111', lw: 5 });
    A.rating(ctx, t.ovr, x(522), 52, 46, accent, 'TEAM');
  }
  function duoRow(ctx, t, x, align) {
    const d = t.duos.slice(0, 3);
    box(ctx, align === 'left' ? 10 : 646, 324, 624, 32, 'rgba(14,12,28,0.92)', null, 0, 8);
    if (!d.length) return say(ctx, S.vm.format === 'level' ? 'NO DUOS ON LEVEL FIELD' : 'NO DUOS', x, 341, 20, SOFT, 600, { align });
    say(ctx, d.map((q) => q.icon + ' ' + q.name).join('    '), x, 341, d.length > 2 ? 20 : 22, d[0].color, 600, { align });
  }
  // The one thing to say now, the most pressing first: [words, colour, edge].
  function notice() {
    const vm = S.vm;
    if (signalWords()) return [signalWords(), '#ffffff', PINK];
    const waiting = !(vm.ready && vm.ready.you);
    if (vm.trouble === 'match') return ['The match would not start. Try Level Field, or press READY again.', '#ffd7a8', PINK];
    if (vm.going) return ['HERE WE GO' + dots(), GREEN, GREEN];
    const why = {
      format: 'The way to play changed.',
      venue: 'The street changed.',
      you: 'You changed your crew.',
      them: 'Your friend changed their crew.',
      match: 'New match!',
    }[vm.cleared];
    if (why && waiting) return [why + ' You both press READY again.', YELLOW, YELLOW];
    const tip = suggested();
    if (tip) return ['TIP: ' + tip.why + (vm.host ? '' : ' Ask your friend for ' + formatName(tip.id) + '.'), '#ffd7a8', '#ffa23a'];
    if (vm.may && !vm.may.ready) return ['One moment' + dots(), '#ffffff', null];
    return ['When both lamps are green, the match starts.', '#ffffff', null];
  }
  function lamp(ctx, x, who, on) {
    box(ctx, x, 558, 292, 82, on ? '#14452c' : 'rgba(14,12,28,0.94)', on ? GREEN : 'rgba(255,255,255,0.3)', on ? 4 : 2, 14);
    if (on) A.glow(ctx, x + 44, 599, 52, GREEN, 0.7);
    ctx.beginPath();
    ctx.arc(x + 44, 599, 26, 0, FS.TAU);
    ctx.fillStyle = on ? GREEN : '#2c2a46';
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    ctx.stroke();
    if (on) say(ctx, '✔', x + 44, 601, 32, '#111111', 40);
    say(ctx, who, x + 84, 582, 22, SOFT, 196, { align: 'left' });
    say(ctx, on ? 'READY!' : 'NOT YET', x + 84, 614, 32, on ? GREEN : '#ffffff', 196, { align: 'left', italic: true });
  }
  function lobbyBg(ctx) {
    const vm = S.vm;
    const { you, them } = vm;
    backdrop(ctx, vm.venue, 0.62, you, them);
    teamHead(ctx, you, false);
    teamHead(ctx, them, true);
    shout(ctx, 'VS', 640, 44, 60, 90);
    if (vm.matches > 0) say(ctx, 'MATCH ' + (vm.matches + 1), 640, 88, 20, SOFT, 120);
    ctx.save();
    ctx.translate(0, -242);
    K().table(ctx, you, them, 346);
    ctx.restore();
    duoRow(ctx, you, 20, 'left');
    duoRow(ctx, them, 1260, 'right');

    if (maySet()) {
      // A way to play that is off is drawn, but it is no button.
      ['trained', 'level'].forEach((id, i) => {
        const f = formatOf(id);
        if (!f || f.off) formatCard(ctx, id, CARD[i], false, false);
      });
      say(ctx, 'THE STREET', 1053, 376, 22, '#ffffff', 430, { stroke: '#111111', lw: 5 });
    } else settled(ctx);

    const [words, color, edge] = notice();
    box(ctx, 10, 484, 922, 66, 'rgba(10,8,24,0.94)', edge, 3, 12);
    const l = lines(ctx, words, 24, 896, 2);
    l.out.forEach((row, i) => say(ctx, row, 471, 518 + (i - (l.out.length - 1) / 2) * 27, l.size, color, 896, { font: SANS }));

    lamp(ctx, 10, 'YOU', !!(vm.ready && vm.ready.you));
    lamp(ctx, 310, 'YOUR FRIEND', !!(vm.ready && vm.ready.them));
    if (!(vm.may && vm.may.ready)) {
      panel(ctx, 616, 558, 654, 154);
      say(ctx, vm.going ? 'HERE WE GO' + dots() : 'ONE MOMENT' + dots(), 943, 636, 52, '#ffffff', 600, { italic: true });
    }
  }
  // How it will be played, when this player is not the one to change it: words, no buttons.
  function settled(ctx) {
    const vm = S.vm;
    const [icon, name, text] = FORMAT[vm.format] || FORMAT.trained;
    panel(ctx, 10, 362, 1260, 116);
    say(ctx, vm.host ? 'HOW YOU PLAY' : 'YOUR FRIEND PICKS', 24, 382, 20, SOFT, 330, { align: 'left' });
    R().emoji(ctx, icon, 58, 434, 52);
    say(ctx, name, 100, 436, 40, YELLOW, 300, { align: 'left', italic: true });
    wrap(ctx, text, 620, 418, 24, '#ffffff', 400, 3);
    say(ctx, 'THE STREET', 1052, 392, 20, SOFT, 400);
    say(ctx, '🏟 ' + venueName(vm.venue), 1052, 436, 34, '#ffffff', 408, { italic: true });
  }

  // ---- what Level Field changes, both crews side by side.
  function sheetItems() {
    const vm = S.vm;
    const out = [item('close', 40, 632, 280, 72, 'CLOSE', () => shut(), { first: true, size: 32 })];
    if (pages() > 1) out.push(item('more', 340, 632, 280, 72, 'MORE ' + ((S.page % pages()) + 1) + '/' + pages() + ' ▶', () => (S.page++, sfx('menu')), { size: 30 }));
    const level = formatOf('level');
    if (maySet() && level && !level.off && vm.format !== 'level') {
      out.push(big('level', 900, 632, 340, 72, 'PLAY LEVEL FIELD', () => ((S.sheet = false), send({ a: 'format', id: 'level' }), turned(true)), { size: 30, guard: RISKY }));
    }
    return out;
  }
  function sheetOver(ctx) {
    const vm = S.vm;
    ctx.fillStyle = 'rgba(4,3,10,0.93)';
    ctx.fillRect(0, 0, FS.W, FS.H);
    shout(ctx, 'WHAT LEVEL FIELD CHANGES', 640, 46, 50, 1200);
    if (!signalTab(ctx, 640, 96, 700)) say(ctx, 'Same players, same looks, same shirts. Everybody starts as a rookie.', 640, 96, 24, '#ffffff', 1200, { font: SANS });
    ['you', 'them'].forEach((k, s) => {
      const t = vm[k];
      const x = 30 + s * 620;
      panel(ctx, x, 120, 600, 496, A.accent(t.kit));
      say(ctx, (s ? 'YOUR FRIEND: ' : 'YOU: ') + up(t.name), x + 300, 148, 30, s ? PINK : GREEN, 560, { italic: true });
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

  // ---------------------------------------------------------------- FULL TIME
  function resultItems() {
    const vm = S.vm;
    const out = [item('done', 14, 624, 290, 86, 'DONE', does({ a: 'done' }), { size: 36, first: !!vm.gone })];
    if (vm.gone) return out;
    out.push(item('change', 976, 624, 290, 86, 'CHANGE SOMETHING', does({ a: 'change' }), { size: 28 }));
    if (vm.may && vm.may.ready) {
      const mine = !!(vm.ready && vm.ready.you);
      const label = mine ? 'WAIT, NOT YET' : '↻ REMATCH';
      const small = mine ? 'waiting for your friend' + dots() : vm.ready && vm.ready.them ? 'your friend wants one!' : 'same crews, one more game';
      out.push(
        big('rematch', 322, 624, 636, 86, label, does({ a: 'rematch', on: !mine }), {
          first: true,
          guard: RISKY,
          fill: mine ? '#3d3670' : YELLOW,
          fg: mine ? '#ffffff' : '#111111',
          sub: mine ? '#ffffff' : '#5a1020',
          draw: twoRows(label, small, 44),
        })
      );
    }
    return out;
  }
  function resultBg(ctx) {
    const vm = S.vm;
    const { you, them, score, winner } = vm;
    const won = winner === 0;
    backdrop(ctx, vm.venue, 0.64, you, them);
    A.rays(ctx, won ? 190 : 1090, 280, 560, A.accent((won ? you : them).kit), S.t, 0.2);

    const close = !!vm.pens || Math.abs(score[0] - score[1]) < 2;
    shout(ctx, won ? 'YOU WIN!' : close ? 'SO CLOSE!' : 'NEXT TIME!', 640, 62, 92, 600, { color: won ? YELLOW : '#ffffff' });
    [you, them].forEach((t, i) => {
      const x = i ? 1090 : 190;
      const win = winner === i;
      say(ctx, up(t.name), x, 40, 40, '#ffffff', 330, { italic: true, stroke: '#111111', lw: 7 });
      A.tab(ctx, i ? 'YOUR FRIEND' : 'YOU', x, 80, i ? PINK : GREEN, 220, 22);
      const jump = win ? Math.abs(Math.sin(S.t * 5)) * 22 : 0;
      if (win) A.glow(ctx, x, 280, 190, A.accent(t.kit), 0.5);
      A.man(ctx, t.cards[1], x, 400 - jump, win ? 3.1 : 2.7, t.kit, { flip: !!i, pose: win ? 'cheer' : 'idle', t: S.t });
      if (win) R().emoji(ctx, '🏆', x + (i ? -118 : 118), 170 + Math.sin(S.t * 3) * 6, 60);
      A.tab(ctx, up(t.cards[1].n), x, 416, A.accent(t.kit), 300, 26);
    });

    const pop = 1 + Math.max(0, 1 - S.t / 0.45) * 0.6;
    ctx.save();
    ctx.translate(640, 220);
    ctx.scale(pop, pop);
    const o = { italic: true, stroke: '#111111', lw: 18 };
    say(ctx, score[0], -132, 0, 210, won ? YELLOW : '#ffffff', 190, o);
    say(ctx, '-', 0, -6, 130, '#ffffff', 60, o);
    say(ctx, score[1], 132, 0, 210, winner === 1 ? YELLOW : '#ffffff', 190, o);
    ctx.restore();
    if (vm.pens) A.tab(ctx, 'PENALTIES ' + vm.pens[0] + ' - ' + vm.pens[1], 640, 338, YELLOW, 420, 26);

    // Who wants to play again.
    if (vm.gone) {
      box(ctx, 376, 362, 528, 48, '#5a1822', PINK, 3, 12);
      say(ctx, '👋 YOUR FRIEND HAS LEFT', 640, 387, 28, '#ffffff', 500);
    } else {
      [['YOU', vm.ready && vm.ready.you], ['FRIEND', vm.ready && vm.ready.them]].forEach(([who, on], i) => {
        const x = 344 + i * 300;
        box(ctx, x, 362, 292, 48, on ? '#14452c' : 'rgba(14,12,28,0.94)', on ? GREEN : 'rgba(255,255,255,0.3)', on ? 4 : 2, 12);
        say(ctx, who + (on ? ': REMATCH! ✔' : ': NOT YET'), x + 146, 387, 24, on ? GREEN : '#ffffff', 272);
      });
    }
    if (!signalTab(ctx, 640, 432, 592)) say(ctx, formatName(vm.format) + '  ·  ' + venueName(vm.venue), 640, 434, 20, SOFT, 560);

    const list = (vm.highlights || []).slice(0, 4);
    const w = 308;
    const left = 640 - (list.length * (w + 8) - 8) / 2;
    list.forEach((h, i) => {
      const x = left + i * (w + 8);
      const k = FS.easeOutBack(FS.clamp((S.t - 0.5 - i * 0.15) / 0.35, 0, 1));
      const y = 458 + (1 - k) * 30;
      const t = h.team === 1 ? them : you;
      box(ctx, x, y, w, 118, 'rgba(14,12,28,0.94)', A.accent(t.kit), 4, 14);
      R().emoji(ctx, h.icon || '⭐', x + 30, y + 28, 32);
      say(ctx, up(h.title), x + 56, y + 29, 24, A.accent(t.kit), w - 66, { align: 'left', italic: true });
      wrap(ctx, h.text, x + w / 2, y + 64, 20, '#ffffff', w - 20, 3);
    });
    if (!list.length) say(ctx, 'What a match!', 640, 516, 30, '#ffffff', 900, { font: SANS });
    const duos = (vm.duos || []).slice(0, 4);
    const dw = duos.length ? Math.min(400, Math.floor(1240 / duos.length) - 8) : 0;
    duos.forEach((d, i) => {
      const x = 640 - (duos.length * (dw + 8) - 8) / 2 + i * (dw + 8);
      box(ctx, x, 582, dw, 32, 'rgba(14,12,28,0.94)', d.color, 2, 8);
      say(ctx, d.icon + ' ' + d.name + ' ×' + d.n + (d.team === 1 ? ' (FRIEND)' : ''), x + dw / 2, 599, 21, d.color, dw - 16);
    });
    // Where REMATCH would be, without looking like a button.
    if (vm.gone) say(ctx, 'No rematch without your friend.', 640, 668, 28, SOFT, 600, { font: SANS });
    else if (!(vm.may && vm.may.ready)) say(ctx, 'ONE MOMENT' + dots(), 640, 668, 40, '#ffffff', 600, { italic: true });
  }

  // ---------------------------------------------------------------- trouble
  // [picture, heading, what happened, what to do now]
  const TROUBLE = {
    lost: ['📡', 'THE CONNECTION DROPPED', 'The two screens stopped hearing each other. That match does not count.', 'Check the internet, then try again.'],
    left: ['👋', 'YOUR FRIEND LEFT', 'Their game closed or they went back. A match somebody leaves does not count.', 'Ask them to join you again.'],
    old: ['🕰️', 'THEIR GAME IS OLDER', 'Your friend’s game cannot do Play Live with yours yet.', 'Ask them to reload with internet on, or play the usual way.'],
    new: ['✨', 'YOUR GAME IS OLDER', 'Your friend has a newer game than you.', 'Reload yours with internet on, or play the usual way.'],
    version: ['🔀', 'THE GAMES DO NOT MATCH', 'You and your friend have different versions of the game.', 'Both of you: reload with internet on, then try again.'],
    none: ['📭', 'NO CAREER HERE YET', 'Play Live uses a crew you trained, and this screen has none.', 'Start Road to Legend, or play the usual way.'],
    save: ['💾', 'YOUR CAREER WOULD NOT OPEN', 'Nothing was changed.', 'Open Road to Legend to look at it, then come back.'],
    rules: ['🧐', 'THAT CREW CANNOT PLAY', 'One of the crews is not one a career could build.', 'Pick another crew, or play the usual way.'],
    broken: ['🧩', 'A MESSAGE GOT MUDDLED', 'Something arrived that the game could not read.', 'Try again.'],
    match: ['🛠️', 'THE MATCH WOULD NOT START', 'Not your fault!', 'Try again, or play the usual way.'],
    nocode: ['🔍', 'NO GAME WITH THAT CODE', 'Nobody is waiting with that code.', 'Check the numbers with your friend and try again.'],
    full: ['🚪', 'THAT GAME IS FULL', 'Two players are in it already.', 'Ask your friend to host a new one.'],
    other: ['🤔', 'SOMETHING STOPPED IT', '', 'Try again.'],
  };
  V.TROUBLE = TROUBLE;
  const ACTS = { again: 'TRY AGAIN', host: 'HOST', join: 'JOIN', usual: 'PLAY THE USUAL WAY', lineup: 'MY LINEUP', road: 'ROAD TO LEGEND', back: '◀ BACK' };
  function troubleItems() {
    const given = (S.vm.acts || []).filter((id) => Object.prototype.hasOwnProperty.call(ACTS, id));
    // The way out goes on the left.
    const acts = (given.length ? given : ['back']).slice().sort((a, b) => (b === 'back') - (a === 'back'));
    const w = Math.min(400, Math.floor(1256 / acts.length) - 16);
    const left = 640 - (acts.length * (w + 16) - 16) / 2;
    const primary = acts.find((id) => id !== 'back' && id !== 'usual') || acts.find((id) => id !== 'back');
    return acts.map((id, i) => {
      const o = { first: id === primary, size: 34 };
      if (id === primary) Object.assign(o, { fill: YELLOW, fg: '#111111' });
      return item(id, left + i * (w + 16), 606, w, 96, ACTS[id], does({ a: id }), o);
    });
  }
  function troubleBg(ctx) {
    const vm = S.vm;
    const [icon, head, what, now] = TROUBLE[vm.kind] || TROUBLE.other;
    A.street(ctx, 'bue', 0.7);
    A.rays(ctx, 640, 150, 800, '#19e6ff', S.t, 0.09);
    R().emoji(ctx, icon, 640, 130 + Math.sin(S.t * 2.5) * 5, 120);
    shout(ctx, head, 640, 260, 68, 1180);
    const l = lines(ctx, what || vm.text || '', 30, 960, 2);
    l.out.forEach((row, i) => say(ctx, row, 640, 340 + i * 38, l.size, '#ffffff', 960, { font: SANS, stroke: '#111111', lw: 6 }));
    panel(ctx, 180, 440, 920, 122, YELLOW);
    say(ctx, 'WHAT NOW?', 640, 468, 26, YELLOW, 880, { italic: true });
    const n = lines(ctx, now, 30, 880, 2);
    n.out.forEach((row, i) => say(ctx, row, 640, 516 + (i - (n.out.length - 1) / 2) * 34, n.size, '#ffffff', 880, { font: SANS }));
  }

  // ---------------------------------------------------------------- the screens
  // out: the button Escape goes to first, so that one slip leaves nothing.
  const SCREENS = {
    start: { items: startItems, bg: startBg, sounds: () => beat('in', 0.1, 'star') },
    pick: { items: pickItems, bg: pickBg, out: 'leave', sounds: () => beat('in', 0.05, 'whoosh') },
    lobby: { items: lobbyItems, bg: lobbyBg, out: 'leave', over: () => S.sheet && sheetOver, sounds: () => beat('vs', 0.2, 'boom') },
    result: {
      items: resultItems, bg: resultBg, out: 'done', guard: 0.6,
      top: (ctx) => S.vm.winner === 0 && A.confetti(ctx, S.t, [S.vm.you.kit.c1, S.vm.you.kit.c2]),
      sounds: () => beat('end', 0.1, S.vm.winner === 0 ? 'full' : 'whistle'),
    },
    trouble: { items: troubleItems, bg: troubleBg },
  };
  const beat = (name, at, sound) => {
    if (S.t >= at && !S.heard[name]) {
      S.heard[name] = true;
      sfx(sound);
    }
  };
  const list = () => (!SCREENS[S.screen] || !S.vm ? [] : SCREENS[S.screen].items());

  // The chosen button. When it has gone, another that does no harm, or none at all.
  function focused(items) {
    const safe = () => items.find((b) => !AWAY.includes(b.id));
    if (!S.focus) return items.find((b) => b.first) || safe() || null;
    return items.find((b) => b.id === S.focus) || safe() || null;
  }
  // Looks over the buttons after anything changed: which are new, moved or mean something else.
  function sync() {
    const vm = S.vm;
    // What BRING or READY would agree to.
    S.stamp = S.screen === 'lobby' ? [vm.format, venueId(vm.venue), vm.matches, JSON.stringify(vm.you), JSON.stringify(vm.them)].join('|') : S.screen === 'pick' ? JSON.stringify(vm.you) : '';
    const items = list();
    const born = {};
    for (const b of items) {
      const sig = [b.x, b.y, b.w, b.h, b.label, b.sel ? 1 : 0, b.meaning || ''].join(',');
      const was = S.born[b.id];
      born[b.id] = was && was.sig === sig ? was : { sig, at: S.t };
    }
    S.born = born;
    const f = focused(items);
    const id = f ? f.id : '';
    if (id !== S.shown) {
      S.shown = id;
      S.shownAt = S.t;
    }
  }
  const early = () => S.t < ((SCREENS[S.screen] && SCREENS[S.screen].guard) || SEEN);
  // Has it been there long enough to have been seen?
  const seen = (b) => !early() && !!S.born[b.id] && S.t - S.born[b.id].at >= (b.guard || SEEN) - 1e-9;

  // The sheet opened or shut: everything on show is new.
  function turned(quiet) {
    S.born = {};
    S.focus = '';
    sync();
    S.shownAt = -9;
    if (!quiet) sfx('ok');
  }
  function shut() {
    S.sheet = false;
    turned(true);
    S.focus = 'changes';
    S.shown = 'changes';
    sfx('back');
  }

  // For the checks. on: Enter presses this one.
  V.items = () => {
    const items = list();
    const f = focused(items);
    return items.map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, label: b.label, off: !!b.off, on: !!f && b.id === f.id }));
  };

  V.draw = function (ctx) {
    const sc = SCREENS[S.screen];
    if (!sc || !S.vm) return;
    const items = list();
    const f = focused(items);
    const ring = S.keys && !(FS.Touch && FS.Touch.on) && f;
    const over = sc.over && sc.over();
    ctx.save();
    sc.bg(ctx);
    if (sc.top) sc.top(ctx);
    if (over) over(ctx);
    for (const b of items) {
      V.painting = b.id;
      K().paint(ctx, b, !!ring && b === f);
      V.painting = null;
    }
    if (ring) box(ctx, f.x - 7, f.y - 7, f.w + 14, f.h + 14, null, Math.floor(S.t * 5) % 2 ? '#ffffff' : '#19e6ff', 5, 19);
    ctx.restore();
  };

  // ---------------------------------------------------------------- showing
  V.open = function (screen, vm) {
    S.screen = V.screen = screen;
    S.vm = vm || {};
    S.t = 0;
    S.focus = '';
    S.shown = '';
    S.sheet = false;
    S.page = 0;
    S.born = {};
    S.heard = {};
    S.sent = false;
    sync();
    S.shownAt = -9;
    // The one the screen starts on is kept, so that its going does not count as a new start.
    const f = focused(list());
    if (f && f.first) S.focus = f.id;
  };
  V.refresh = function (vm) {
    const was = S.vm;
    S.vm = vm || S.vm;
    S.sent = false;
    if (!SCREENS[S.screen] || !S.vm) return;
    // A match on its way is no time to be reading.
    if (S.screen === 'lobby' && S.sheet && S.vm.going) {
      S.sheet = false;
      S.born = {};
      S.focus = '';
    }
    if (S.screen === 'lobby' && was && was.ready && S.vm.ready && S.vm.ready.them && !was.ready.them) sfx('star');
    sync();
  };
  V.close = function () {
    S.screen = V.screen = '';
    S.vm = null;
    S.sheet = false;
    S.born = {};
  };

  // ---------------------------------------------------------------- input
  const under = (x, y) => {
    const items = list();
    for (let i = items.length - 1; i >= 0; i--) {
      const b = items[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  };
  // A press counts when the finger goes down, on what is there to be seen then.
  V.tap = function (x, y) {
    if (!SCREENS[S.screen] || !S.vm || S.sent || early()) return;
    S.keys = false;
    const b = under(x, y);
    if (!b || !seen(b)) return;
    S.focus = S.shown = b.id;
    b.act();
  };
  // Nothing here has to wait for the click: no sharing, no copying.
  V.click = function () {};

  function back() {
    if (S.sheet) return shut();
    const sc = SCREENS[S.screen];
    const items = list();
    if (!sc.out) {
      const b = items.find((q) => q.id === 'back');
      if (b && seen(b)) b.act();
      return;
    }
    const b = items.find((q) => q.id === sc.out);
    if (!b) return;
    if (S.shown === b.id && S.focus === b.id) {
      if (seen(b)) b.act();
      return;
    }
    S.focus = S.shown = b.id;
    sfx('menu');
  }

  V.step = function (M, dt) {
    const sc = SCREENS[S.screen];
    if (!sc || !S.vm) return;
    S.t += dt;
    if (sc.sounds) sc.sounds();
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
    if (M.ok) {
      // The ring was pushed here just now: the press was meant for what had it before.
      if (f && seen(f) && S.t - S.shownAt >= RISKY) {
        S.focus = S.shown = f.id;
        f.act();
      }
      return;
    }
    if (first && f) {
      S.focus = f.id; // the first arrow only shows where you are
      return;
    }
    // No ring at all: the arrow brings one back.
    const to = f ? K().toward(items, f, dx, dy) : items[dy > 0 || dx > 0 ? 0 : items.length - 1];
    if (to) {
      S.focus = S.shown = to.id;
      sfx('menu');
    }
  };
})();
