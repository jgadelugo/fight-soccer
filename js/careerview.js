'use strict';
// Fight Soccer — Road to Legend: the career's screens. docs/legends/career-interface.md
// It draws what it is given and turns taps and keys into actions. Nothing else.
// The two screens about one player, profile and train, are in js/careerprofile.js,
// the album and the scouting board in js/careeralbum.js.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const { SANS, LOUD, MIN, YELLOW, GREEN, RED, PINK, SOFT, POS, LONG, box, panel, say, lines, wrap, shout, bar, person, special } = C;

  // When the pack does what, in seconds: shaking, bursting, then one card after another.
  const BURST = 1;
  const OUT = 1.35;
  const FLIP = 1.6;
  const GAP = 0.36;
  const BEAT = 0.45; // the wait before an elite or a legend turns
  const TURN = 0.3;
  // When the full-time bars start and stop filling.
  const FILL = 0.35;
  const FILLED = 1.5;

  const S = {
    screen: '',
    vm: null,
    extra: {},
    t: 0, // seconds on this screen
    since: 0, // when what is on show came up: presses that early are ignored
    focus: '',
    keys: false,
    sent: false, // an action has gone, and nobody has answered yet
    pick: null, // something on top of the screen, waiting for an answer
    offerKey: null, // which cards the reveal is showing
    revealAt: 0,
    shown: false, // the cards are all face up
    looked: null, // the album's close-up that has been closed
    group: '', // the album's page of one rarity, or 'prizes'
    viewing: '', // the scouting board's open file
    sel: null, // the bench player waiting for a place, or the training not yet locked in
    skip: false,
    done: false, // the new signing has had an answer
    noticed: '', // the notice that has been read
    heard: {},
    flip: false, // profile: which side
    tab: 'stats',
    page: 0,
  };

  const R = () => FS.Render;
  const sfx = (n) => FS.Audio && FS.Audio.sfx(n);
  const SCREENS = {};
  const V = {};
  V.on = () => {};
  V.screen = '';
  V.painting = null; // the button being drawn, for the checks

  // ---------------------------------------------------------------- showing
  function fresh() {
    S.since = S.t;
    S.sent = false;
    S.pick = null;
    S.sel = null;
    const note = S.extra.notice;
    if (note && note !== S.noticed) S.pick = 'notice';
    else if (S.screen === 'album' && S.extra.look && S.extra.look !== S.looked) S.pick = 'look';
    // New cards on the table: the reveal starts over.
    const key = S.screen === 'pack' && offer().length ? S.vm.pack.id + ':' + offer().map((c) => c.id) : '';
    if (key !== S.offerKey) {
      S.offerKey = key;
      S.revealAt = S.t;
      S.skip = false;
      S.shown = false;
      S.heard = {};
    }
  }
  V.open = function (screen, vm, extra) {
    // The next player, or the album with a card held up: the same place, still.
    const again = screen === S.screen && (screen === 'profile' || screen === 'album');
    S.screen = V.screen = screen;
    S.vm = vm || null;
    S.extra = extra || {};
    S.t = 0;
    S.focus = again ? S.focus : '';
    S.skip = false;
    S.done = false;
    S.noticed = '';
    S.heard = {};
    S.offerKey = null;
    S.looked = null;
    if (!again) {
      S.flip = false;
      S.tab = 'stats';
      S.page = 0;
      S.group = '';
      S.viewing = '';
    }
    fresh();
  };
  V.refresh = function (vm, extra) {
    S.vm = vm || S.vm;
    if (extra) S.extra = extra;
    fresh();
  };

  // ---------------------------------------------------------------- shared looks
  const mine = () => (S.vm && S.vm.origin && S.vm.origin.kit) || FS.TEAMS[0];
  const theirs = () => (S.vm && S.vm.rival && S.vm.rival.origin.kit) || FS.TEAMS[1];
  const rivalName = () => (S.vm && S.vm.rival ? S.vm.rival.origin.name : 'Your rival');
  // The kit's colour that can be read on a dark screen, picked as the sin bin does it.
  const bright = (k) => (R().ink(k.c1) === '#ffffff' ? k.c2 : k.c1);
  const scoreOf = (r) => r.score[0] + '-' + r.score[1] + (r.pens ? ' PENS ' + r.pens[0] + '-' + r.pens[1] : '');

  // A speech bubble; `tail` is the x its point is under.
  function bubble(ctx, s, x, y, w, h, tail, size) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tail - 14, y + h - 2);
    ctx.lineTo(tail - 4, y + h + 18);
    ctx.lineTo(tail + 16, y + h - 2);
    ctx.fill();
    box(ctx, x, y, w, h, '#ffffff', null, 0, 18);
    const rows = Math.max(1, Math.floor((h - 6) / (size * 1.24)));
    const l = lines(ctx, s, size, w - 28, rows);
    l.out.forEach((row, i) => say(ctx, row, x + w / 2, y + h / 2 + (i - (l.out.length - 1) / 2) * l.size * 1.24, l.size, '#111111', w - 28, { font: SANS }));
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
    const venue = S.vm && S.vm.chapter && FS.VENUES[S.vm.chapter.venue] ? S.vm.chapter.venue : 'rio';
    ctx.drawImage(FS.Venues.get(venue), 0, 0, FS.W, FS.H);
    ctx.fillStyle = 'rgba(12,8,28,0.85)';
    ctx.fillRect(0, 0, FS.W, FS.H);
    // Two slanted stripes of the crew's colour.
    ctx.fillStyle = glow || mine().c1;
    ctx.globalAlpha = 0.14;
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
  // The heading beside the back button.
  const title = (ctx, s, max) => shout(ctx, s, 196, 42, 46, max || 600, { align: 'left' });

  // ---------------------------------------------------------------- buttons
  // o: fill, fg, size, off (shown but dead), first (where the focus starts),
  // lift (how far it rises when focused), draw(ctx, item, hot) for cards and the like.
  const item = (id, x, y, w, h, label, act, o) => Object.assign({ id, x, y, w, h, label, act }, o);
  const backItem = (label) => item('back', 16, 10, 150, 64, label || '◀ BACK', back, { size: 28 });

  function paint(ctx, b, hot) {
    V.painting = b.id;
    if (b.draw) b.draw(ctx, b, hot);
    else {
      box(ctx, b.x + 4, b.y + 5, b.w, b.h, 'rgba(0,0,0,0.5)');
      ctx.globalAlpha = b.off ? 0.4 : 1;
      box(ctx, b.x, b.y, b.w, b.h, b.fill || '#2c2a46', '#111111', 4);
      say(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 28, b.fg || '#ffffff', b.w - 20, { italic: true });
      ctx.globalAlpha = 1;
    }
    V.painting = null;
  }
  // The one big thing to do next.
  const main = (id, x, y, w, h, label, act, o) => item(id, x, y, w, h, label, act, Object.assign({ first: true, fill: YELLOW, fg: '#111111', size: 36 }, o));

  function send(a) {
    S.sent = true;
    sfx(a.a === 'back' ? 'back' : 'ok');
    V.on(a);
  }
  // Something changed on the screen itself: what is on show is new.
  function moved(focus, sound) {
    S.since = S.t;
    S.focus = focus || '';
    sfx(sound || 'ok');
  }
  function ask(what, focus) {
    S.pick = what;
    moved(focus);
  }
  function cancel() {
    if (S.pick === 'notice') S.noticed = S.extra.notice;
    if (S.pick === 'look') S.looked = S.extra.look;
    S.pick = null;
    S.sel = null;
    moved('', 'back');
  }
  function back() {
    if (S.pick !== null) return cancel();
    const sc = SCREENS[S.screen];
    if (sc.back) return sc.back();
    send({ a: 'back' });
  }
  const open = (key) => () => send({ a: 'profile', key });

  // ---------------------------------------------------------------- origin
  const originBox = (i) => [24 + i * 312, 92, 296, 536];
  function originCard(ctx, o, b, hot) {
    const { x, y, w, h } = b;
    const k = o.origin.kit;
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, hot ? '#2e2a52' : '#1c1a32');
    ctx.save();
    ctx.clip();
    ctx.fillStyle = k.c1;
    ctx.fillRect(x, y, w, 76);
    ctx.fillStyle = k.c2;
    ctx.fillRect(x, y + 76, w, 7);
    rays(ctx, x + w / 2, y + 220, 190, 'rgba(255,255,255,0.05)', hot ? S.t : 0);
    ctx.restore();
    say(ctx, o.origin.name.toUpperCase(), x + w / 2, y + 40, 48, R().ink(k.c1), w - 24, { italic: true });
    person(ctx, o.captain, x + w / 2, y + 300, 2.3, k, hot ? 'cheer' : 'idle', S.t + o.captain.num);
    say(ctx, o.captain.n.toUpperCase(), x + w / 2, y + 336, 36, '#ffffff', w - 24, { italic: true });
    say(ctx, o.origin.crew, x + w / 2, y + 372, 24, bright(k), w - 24);
    box(ctx, x + 10, y + 396, w - 20, 130, 'rgba(255,80,60,0.16)', 'rgba(255,107,90,0.6)', 2);
    person(ctx, o.rivalCaptain, x + 50, y + 514, 1.1, o.rival.kit, 'guard', S.t);
    say(ctx, 'RIVAL', x + 188, y + 418, 22, RED, 178);
    say(ctx, o.rival.name.toUpperCase(), x + 188, y + 456, 34, '#ffffff', 178, { italic: true });
    say(ctx, o.rivalCaptain.n, x + 188, y + 496, 24, YELLOW, 178);
    box(ctx, x, y, w, h, null, hot ? YELLOW : 'rgba(255,255,255,0.22)', hot ? 5 : 2);
  }
  const FRIENDS = 10; // on one page
  const friends = () => S.extra.friends || [];
  const friendBox = (i) => [86 + (i % 5) * 224, 168 + Math.floor(i / 5) * 196, 212, 178];
  function originItems() {
    const list = S.extra.origins || [];
    const replace = !!S.extra.replace;
    if (S.pick !== null) {
      const { i, bring } = S.pick;
      const go = replace ? 'ERASE AND START' : "LET'S GO!";
      const start = () => send(Object.assign({ a: 'start', origin: list[i].origin.id }, S.sel && { friend: S.sel }));
      if (!bring) {
        const on = friends().length ? () => ask({ i, bring: true }) : start;
        return [
          item('no', 220, 590, 360, 72, 'NOT YET', cancel, { first: replace }),
          main('yes', 700, 590, 360, 72, friends().length ? 'NEXT ▶' : go, on, { first: !replace, size: 34 }),
        ];
      }
      const out = [];
      const n = Math.ceil(friends().length / FRIENDS);
      friends().slice((S.page % n) * FRIENDS, ((S.page % n) + 1) * FRIENDS).forEach((c, k) => {
        const b = friendBox(k);
        const pick = () => {
          S.sel = S.sel === c.id ? null : c.id;
          moved('friend:' + c.id);
        };
        out.push(item('friend:' + c.id, b[0], b[1], b[2], b[3], c.n, pick, { first: k === 0 && !S.sel, draw: (ctx, it, hot) => C.tile(ctx, c, it.x, it.y, it.w, it.h, { kit: list[i].origin.kit, hot, edge: S.sel === c.id ? GREEN : null, t: S.t }) }));
      });
      out.push(item('no', 86, 590, 260, 76, 'NOT YET', cancel));
      if (n > 1) out.push(item('more', 366, 590, 250, 76, 'MORE ' + ((S.page % n) + 1) + '/' + n + ' ▶', () => ((S.page = (S.page + 1) % n), moved('more', 'menu'))));
      const who = friends().find((c) => c.id === S.sel);
      const label = who ? (replace ? 'ERASE, START WITH ' : 'START WITH ') + who.n.toUpperCase() : replace ? 'ERASE AND START ALONE' : 'START ALONE';
      out.push(main('yes', 636, 590, 558, 76, label, start, { first: !!who, size: 34 }));
      return out;
    }
    return [backItem()].concat(list.map((o, i) => {
      const b = originBox(i);
      return item('origin:' + o.origin.id, b[0], b[1], b[2], b[3], o.origin.name, () => ask({ i }), { first: i === 0, draw: (ctx, it, hot) => originCard(ctx, o, it, hot) });
    }));
  }
  // What a new career takes away, and what it cannot.
  const GOES = 'Starting again erases your crew, their levels and the story.';
  const STAYS = 'Your album, your cups and your Legends stay.';
  function originBg(ctx) {
    backdrop(ctx, '#ff7a1a');
    title(ctx, 'WHERE ARE YOU FROM?', 1060);
    const warn = S.extra.broken ? 'Your saved career could not be read. A new one replaces it.' : S.extra.replace ? GOES + ' ' + STAYS : 'One cage. One crew. One rival who will not let it go.';
    say(ctx, warn, 640, 674, 26, S.extra.broken || S.extra.replace ? PINK : SOFT, 1220, { font: SANS });
  }
  function originConfirm(ctx) {
    const o = (S.extra.origins || [])[S.pick.i];
    dim(ctx, 0.9);
    panel(ctx, 60, 30, 1160, 660, YELLOW);
    if (S.pick.bring) {
      shout(ctx, 'BRING A FRIEND?', 640, 84, 58, 1000);
      say(ctx, 'One star from your album can start with you. Tap one, or go alone.', 640, 136, 24, '#ffffff', 1100, { font: SANS });
      if (S.extra.replace) say(ctx, GOES + ' ' + STAYS, 640, 572, 22, PINK, 1120, { font: SANS });
      return;
    }
    shout(ctx, o.origin.name.toUpperCase() + ' v ' + o.rival.name.toUpperCase(), 640, 82, 56, 1000);
    [[o.captain, o.origin, 370, 'YOUR CAPTAIN', GREEN, 'cheer'], [o.rivalCaptain, o.rival, 910, 'YOUR RIVAL', RED, 'guard']].forEach((p) => {
      const c = p[0];
      say(ctx, p[3], p[2], 134, 28, p[4], 440);
      person(ctx, c, p[2], 348, 2.1, p[1].kit, p[5], S.t + c.num);
      say(ctx, c.n.toUpperCase(), p[2], 386, 44, '#ffffff', 440, { italic: true });
      special(ctx, c, p[2], 428, 28, YELLOW, 440);
      wrap(ctx, c.special.tip, p[2], 464, 22, '#ffffff', 440, 2);
    });
    say(ctx, 'VS', 640, 270, 76, YELLOW, 100, { italic: true, stroke: '#111111' });
    if (S.extra.replace) {
      say(ctx, GOES, 640, 532, 24, PINK, 1100, { font: SANS });
      say(ctx, STAYS, 640, 562, 24, GREEN, 1100, { font: SANS });
    }
  }

  // ---------------------------------------------------------------- hub
  const openOnes = () => (S.vm.chapters || []).filter((c) => c.state === 'open');
  function mapRow(c, i, n) {
    const h = Math.min(92, Math.floor(480 / n) - 8);
    const y = 130 + i * (h + 8);
    const can = c.state === 'open' || c.state === 'done';
    const draw = (ctx, b, hot) => {
      box(ctx, b.x, b.y, b.w, b.h, c.state === 'now' ? '#4a3d10' : can ? '#2c2a46' : 'rgba(255,255,255,0.05)', hot ? YELLOW : 'rgba(255,255,255,0.2)', hot ? 5 : 2);
      const mid = b.y + b.h / 2;
      say(ctx, c.n + '.  ' + c.name, b.x + 24, b.h >= 76 ? mid - 15 : mid, 30, can || c.state === 'now' ? '#ffffff' : SOFT, 460, { align: 'left', italic: true });
      if (b.h >= 76) say(ctx, can || c.state === 'now' ? c.place : 'Win the place before it', b.x + 24, mid + 20, 22, SOFT, 460, { align: 'left', font: SANS });
      const word = { now: 'YOU ARE HERE', open: 'NEW! GO ▶', done: 'VISIT ▶', locked: '🔒 LOCKED' }[c.state];
      say(ctx, word, b.x + b.w - 24, mid, 28, c.state === 'open' ? GREEN : c.state === 'now' ? YELLOW : SOFT, 210, { align: 'right' });
    };
    return { can, id: 'travel:' + c.id, x: 260, y, w: 760, h, label: c.name, draw };
  }
  // One pack is opened; several are looked over first.
  const toPacks = () => send({ a: 'go', to: S.vm.packs > 1 ? 'packs' : 'pack' });
  // A button with a second, smaller line.
  function two(ctx, b, hot, top, under, color) {
    box(ctx, b.x + 4, b.y + 5, b.w, b.h, 'rgba(0,0,0,0.5)');
    box(ctx, b.x, b.y, b.w, b.h, '#2c2a46', hot ? YELLOW : '#111111', 4);
    say(ctx, top, b.x + b.w / 2, b.y + 30, 32, '#ffffff', b.w - 16, { italic: true });
    say(ctx, under, b.x + b.w / 2, b.y + 61, 22, color, b.w - 16);
  }
  function hubItems() {
    const vm = S.vm;
    const go = (to, key) => () => send(key ? { a: 'go', to, key } : { a: 'go', to });
    if (S.pick === 'notice') return [main('ok', 500, 500, 280, 76, 'OK', cancel)];
    if (S.pick === 'map') {
      const rows = vm.chapters.map((c, i) => mapRow(c, i, vm.chapters.length));
      return rows.filter((r) => r.can).map((r) => item(r.id, r.x, r.y, r.w, r.h, r.label, () => send({ a: 'travel', id: r.id.slice(7) }), { draw: r.draw })).concat([item('no', 490, 624, 300, 66, 'CLOSE', cancel, { first: true })]);
    }
    if (S.pick !== null) {
      return [
        item('no', 300, 470, 300, 76, 'CLOSE', cancel, { first: true }),
        main('again', 680, 470, 300, 76, '▶ REPLAY', () => send({ a: 'replay', fx: S.pick.id }), { first: false }),
      ];
    }
    const out = [backItem()];
    if (vm.captain.unlocked && vm.stage === 'match') out.push(item('captain', 712, 10, 164, 64, 'CAPTAIN', go('captain'), { size: 26 }));
    if ((vm.chapters || []).length > 1) out.push(item('map', 884, 10, 164, 64, '🗺 MAP', () => ask('map'), { size: 28 }));
    out.push(item('new', 1056, 10, 208, 64, 'NEW CAREER', go('origin'), { size: 24 }));

    vm.fixtures.forEach((f, i) => {
      if (f.state !== 'done') return;
      const b = chipBox(i, vm.fixtures.length);
      out.push(item('fx:' + f.id, b[0], b[1], b[2], b[3], f.title, () => ask(f), { draw: (ctx, it, hot) => chip(ctx, f, it, hot) }));
    });

    // The bottom row. The gap after SCOUTING is for RIVALRY, later.
    const y = 626;
    out.push(item('crew', 16, y, 172, 80, 'MY CREW', go('lineup'), { size: 30 }));
    if (vm.album) {
      const fresh = vm.album.fresh.length;
      out.push(item('album', 198, y, 172, 80, 'ALBUM', go('album'), { draw: (ctx, b, hot) => two(ctx, b, hot, 'ALBUM', vm.album.got + ' / ' + vm.album.of + (fresh ? '  ·  ' + fresh + ' NEW' : ''), fresh ? GREEN : YELLOW) }));
    }
    if (vm.scouting) out.push(item('scouting', 380, y, 172, 80, 'SCOUTING', go('scouting'), { draw: (ctx, b, hot) => two(ctx, b, hot, 'SCOUTING', vm.scouting.star.n, '#19e6ff') }));
    if (vm.training.length) out.push(item('train', 718, y, 150, 80, '▲ TRAIN ' + vm.training.length, go('train', vm.training[0]), { size: 30, fill: GREEN, fg: '#111111' }));
    if (vm.packs > 0 && vm.stage !== 'pack') out.push(item('packs', 878, y, 136, 80, '🎁 ' + vm.packs, toPacks, { size: 32, fill: '#7a3ff2' }));
    const next = openOnes()[0];
    const big = (id, label, act) => main(id, 1024, y, 240, 80, label, act, { size: 34 });
    if (vm.stage === 'pack') out.push(big('pack', vm.packs > 1 ? 'OPEN ' + vm.packs + ' PACKS' : 'OPEN PACK', toPacks));
    else if (vm.stage === 'captain') out.push(big('captain', 'CAPTAIN ▶', go('captain')));
    else if (vm.stage === 'cleared') {
      out.push(big('summary', '🏆 YOUR CUP', go('summary')));
      if (next) out.push(item('next', 610, 510, 390, 76, 'GO TO ' + next.place.toUpperCase() + ' ▶', () => send({ a: 'travel', id: next.id }), { size: 32, fill: '#1f7a4c' }));
    } else out.push(big('play', vm.fixture.retry ? '▶ RUN IT BACK' : '▶ PLAY', () => send({ a: 'play' })));
    return out;
  }

  function rivalPanel(ctx, vm) {
    const r = vm.rival;
    const k = r.origin.kit;
    panel(ctx, 16, 86, 302, 524, RED);
    say(ctx, 'YOUR RIVAL', 167, 112, 26, RED, 270, { italic: true });
    person(ctx, r.captain, 167, 262, 1.5, k, 'guard', S.t);
    say(ctx, r.captain.n.toUpperCase(), 167, 292, 32, '#ffffff', 282, { italic: true });
    say(ctx, r.origin.name.toUpperCase() + ' · ' + r.origin.crew, 167, 324, 22, bright(k), 282);
    box(ctx, 30, 344, 274, 80, 'rgba(255,255,255,0.08)');
    say(ctx, 'YOU', 70, 372, 24, GREEN, 70);
    say(ctx, r.record.w + ' - ' + r.record.l, 167, 372, 44, '#ffffff', 110);
    say(ctx, 'THEM', 264, 372, 24, RED, 70);
    const last = r.last;
    say(ctx, last ? 'Last: you ' + (last.won ? 'won ' : 'lost ') + scoreOf(last) : 'Never played', 167, 408, MIN, last ? (last.won ? GREEN : PINK) : SOFT, 262, { font: SANS });
    wrap(ctx, '"' + r.line + '"', 167, 450, 22, '#ffd7a8', 280, 3);
    const c = r.signed;
    box(ctx, 30, 530, 274, 72, c ? 'rgba(255,80,60,0.2)' : 'rgba(255,255,255,0.05)', c ? RED : null, 2);
    if (!c) return say(ctx, 'No signings yet', 167, 567, 22, SOFT, 254, { font: SANS });
    person(ctx, c, 60, 598, 0.68, k, 'idle', S.t + c.num);
    say(ctx, 'THEY SIGNED', 195, 550, MIN, RED, 200);
    say(ctx, c.n.toUpperCase(), 195, 580, 28, '#ffffff', 204, { italic: true });
  }

  // One to nine fixtures in a row.
  const chipBox = (i, n) => {
    const w = Math.min(150, Math.floor((932 - (n - 1) * 8) / n));
    return [332 + i * (w + 8), 86, w, 82];
  };
  function chip(ctx, f, b, hot) {
    const { x, y, w, h } = b;
    const next = f.state === 'next';
    const done = f.state === 'done';
    const won = done && f.result && f.result.won;
    const blink = Math.floor(S.t * 2) % 2 ? YELLOW : '#ffffff';
    box(ctx, x, y, w, h, next ? '#4a3d10' : done ? (won ? '#163d2a' : '#451a1c') : 'rgba(14,12,28,0.9)', hot ? YELLOW : next ? blink : done ? (won ? GREEN : RED) : 'rgba(255,255,255,0.18)', hot || next ? 5 : 3);
    const cx = x + w / 2;
    say(ctx, f.kind === 'boss' || f.kind === 'cup' ? f.n + ' 👑' : f.n, cx, y + 24, 28, next ? YELLOW : done ? '#ffffff' : SOFT, w - 8);
    const r = f.result;
    if (done && r) say(ctx, (won ? '✓ ' : '✗ ') + r.score[0] + '-' + r.score[1], cx, y + 60, 24, won ? GREEN : PINK, w - 8);
    else if (next) say(ctx, 'NEXT', cx, y + 60, 24, YELLOW, w - 8);
    else R().emoji(ctx, '🔒', cx, y + 58, 24);
  }
  function fixtureRow(ctx, vm) {
    const n = vm.fixtures.length;
    vm.fixtures.forEach((f, i) => {
      if (f.state === 'done') return; // those are buttons
      const b = chipBox(i, n);
      chip(ctx, f, { x: b[0], y: b[1], w: b[2], h: b[3] }, false);
    });
  }

  function goalList(ctx, goals, x, y, w) {
    say(ctx, 'BONUS GOALS', x, y, 22, SOFT, w, { align: 'left' });
    y += 34;
    for (const g of goals) {
      box(ctx, x, y - 12, 24, 24, g.got ? GREEN : null, g.got ? GREEN : '#ffffff', 2, 5);
      if (g.got) say(ctx, '✓', x + 12, y + 1, 22, '#111111', 22);
      const end = wrap(ctx, g.text, x + 36, y, 22, g.got ? GREEN : '#ffffff', w - 36, 2, { align: 'left' });
      if (g.reward) say(ctx, g.reward, x + 36, end, MIN, YELLOW, w - 36, { align: 'left' });
      y = end + 36;
    }
  }
  function nextPanel(ctx, vm) {
    const f = vm.fixture;
    panel(ctx, 332, 180, 932, 430);
    const mid = 798;
    if (vm.stage === 'pack') {
      rays(ctx, 520, 395, 180, 'rgba(255,230,0,0.09)', S.t);
      C.wrapper(ctx, vm.pack && vm.pack.kind, vm.pack && vm.pack.name, 520, 398 + Math.sin(S.t * 3) * 6, 0.72, Math.sin(S.t * 2) * 0.05);
      shout(ctx, 'A PACK IS HERE!', 960, 300, 56, 540);
      wrap(ctx, hintFor(vm.pack), 960, 390, 30, '#ffffff', 520, 3);
      return;
    }
    if (vm.stage === 'cleared') {
      rays(ctx, mid, 320, 140, 'rgba(255,230,0,0.09)', S.t);
      R().emoji(ctx, '🏆', mid, 285, 100);
      shout(ctx, vm.chapter.place.toUpperCase() + ' IS YOURS', mid, 385, 56, 860);
      wrap(ctx, vm.chapter.line || 'Tap a match above to play it again.', mid, 445, 24, SOFT, 800, 2);
      return;
    }
    say(ctx, 'MATCH ' + f.n + '  ·  ' + f.title, 350, 212, 34, YELLOW, f.twist ? 520 : 896, { align: 'left', italic: true });
    if (f.twist) {
      box(ctx, 894, 192, 356, 42, '#c93a20', '#111111', 3, 10);
      say(ctx, '⚡ ' + f.twist, 1072, 214, 22, '#ffffff', 340);
    }
    if (f.scene) {
      const who = f.scene.who;
      person(ctx, who, 384, 320, 0.9, f.opponent.kit, 'cheer', S.t);
      const l = f.scene.lines.length > 1 ? f.scene.lines.slice(0, 2).join(' ') : f.scene.lines[0];
      box(ctx, 424, 242, 826, 82, '#ffffff', null, 0, 16);
      wrap(ctx, who.n + ': "' + l + '"', 442, lines(ctx, who.n + ': "' + l + '"', 22, 792, 2).out.length > 1 ? 270 : 283, 22, '#111111', 792, 2, { align: 'left' });
    } else {
      const text = vm.stage === 'captain' ? 'The final is next. Captain it with your own Legend, if you like.' : f.blurb;
      wrap(ctx, text, 350, 258, 24, '#ffffff', 896, 2, { align: 'left' });
    }
    const o = f.opponent;
    box(ctx, 344, 338, 540, 262, 'rgba(0,0,0,0.32)');
    say(ctx, 'VS ' + o.name.toUpperCase(), 360, 364, 30, '#ffffff', 508, { align: 'left', italic: true });
    o.team.forEach((c, i) => {
      const x = 412 + i * 134;
      const taken = vm.rival.signed && c.id === vm.rival.signed.id;
      if (taken) box(ctx, x - 64, 386, 128, 208, 'rgba(255,230,0,0.14)', YELLOW, 2);
      person(ctx, c, x, 512, 1.25, o.kit, 'idle', S.t + i);
      say(ctx, c.n.toUpperCase(), x, 540, 24, c.key === 'captain' ? YELLOW : '#ffffff', 126);
      say(ctx, c.pos.toUpperCase() + ' ' + c.ovr, x, 570, MIN, POS[c.pos][1], 126);
    });
    if (f.goals.length) goalList(ctx, f.goals, 900, 362, 350);
    // The rival has already said theirs, on the left.
    else wrap(ctx, o.line === vm.rival.line ? 'No bonus goals here. Just win.' : '"' + o.line + '"', 1074, 420, 24, '#ffd7a8', 330, 5);
  }
  function hubBg(ctx) {
    const vm = S.vm;
    backdrop(ctx);
    const ch = vm.chapter;
    shout(ctx, ch.name, 182, 32, 40, 510, { align: 'left' });
    if (vm.saved === false) say(ctx, '⚠ NOT SAVING: closing the page loses it', 182, 68, 22, PINK, 510, { align: 'left', font: SANS });
    else say(ctx, ch.place.toUpperCase() + '  ·  ' + vm.origin.crew, 182, 68, 22, bright(vm.origin.kit), 510, { align: 'left' });
    rivalPanel(ctx, vm);
    fixtureRow(ctx, vm);
    nextPanel(ctx, vm);
  }
  function hubOver(ctx) {
    const vm = S.vm;
    dim(ctx, 0.9);
    if (S.pick === 'notice') {
      panel(ctx, 240, 150, 800, 450, YELLOW);
      shout(ctx, 'HEADS UP', 640, 212, 56, 700);
      wrap(ctx, S.extra.notice, 640, 300, 30, '#ffffff', 720, 4);
    } else if (S.pick === 'map') {
      panel(ctx, 230, 30, 820, 672, YELLOW);
      shout(ctx, 'THE ROAD', 640, 82, 52, 700);
      const n = vm.chapters.length;
      vm.chapters.forEach((c, i) => {
        const r = mapRow(c, i, n);
        if (!r.can) r.draw(ctx, r, false);
      });
    } else {
      const f = S.pick;
      panel(ctx, 260, 140, 760, 440, YELLOW);
      say(ctx, 'MATCH ' + f.n, 640, 190, 28, SOFT, 600);
      shout(ctx, f.title, 640, 244, 56, 700);
      if (f.result) say(ctx, (f.result.won ? 'WON ' : 'LOST ') + scoreOf(f.result), 640, 318, 40, f.result.won ? GREEN : PINK, 700);
      if (f.goals.of) say(ctx, 'Bonus goals: ' + f.goals.got + ' of ' + f.goals.of, 640, 372, 26, '#ffffff', 700, { font: SANS });
      say(ctx, 'A replay gives no XP. Only bragging.', 640, 420, 24, SOFT, 700, { font: SANS });
    }
  }

  // ---------------------------------------------------------------- lineup
  const wanted = (gk, out) => gk + '|' + out.slice().sort().join();
  // The signing still waiting for an answer: an id, a card, or just "the last one".
  function freshId() {
    const f = S.extra.fresh;
    if (!f || S.done) return null;
    const bench = S.vm.team.bench;
    const want = typeof f === 'string' ? f : f.id;
    const c = bench.find((b) => b.id === want || b.key === want) || (f === true && bench[bench.length - 1]);
    return c ? c.id : null;
  }
  const starterBox = (i) => [16 + i * 315, 86, 303, 338];
  const benchBox = (i) => [16 + i * 209, 456, 203, 152];
  function arrange(gk, out) {
    S.done = true;
    send({ a: 'lineup', gk, out });
  }
  function lineupItems() {
    const t = S.vm.team;
    const fresh = freshId();
    const sel = S.sel || fresh;
    const coming = t.bench.find((c) => c.id === sel);
    const starters = t.out.map((c) => c.id);
    if (S.pick !== null) {
      return [
        item('no', 300, 480, 320, 80, 'KEEP THEM', cancel, { first: true, size: 32 }),
        item('gone', 660, 480, 320, 80, 'LET GO', () => send({ a: 'drop', id: S.pick }), { size: 34, fill: '#a3282f' }),
      ];
    }
    const out = [backItem()];
    const four = [t.gk, t.captain].concat(t.out);
    four.forEach((c, i) => {
      const b = starterBox(i);
      // A keeper only makes room for a keeper, and the captain for nobody.
      const fits = coming && c.key !== 'captain' && (c.pos === 'gk') === (coming.pos === 'gk');
      const act = !coming ? open(c.key) : () => (c.pos === 'gk' ? arrange(coming.id, starters) : arrange(t.gk.id, starters.map((id) => (id === c.id ? coming.id : id))));
      out.push(item((coming ? 'swap:' : 'card:') + c.id, b[0], b[1], b[2], b[3], c.n, act, {
        off: !!coming && !fits,
        first: !!fits && c === four.find((q) => q.key !== 'captain' && (q.pos === 'gk') === (coming.pos === 'gk')),
        draw: (ctx, it, hot) => C.front(ctx, c, it.x, it.y, it.w, it.h, { kit: mine(), hot, off: it.off, edge: fits ? '#19e6ff' : null, t: S.t }),
      }));
    });
    t.bench.forEach((c, i) => {
      const b = benchBox(i);
      const pick = () => {
        S.sel = c.id;
        S.done = true;
        moved('', 'ok');
      };
      out.push(item('bench:' + c.id, b[0], b[1], b[2], b[3], c.n, pick, { draw: (ctx, it, hot) => C.tile(ctx, c, it.x, it.y, it.w, it.h, { kit: mine(), hot, edge: c.id === sel ? '#19e6ff' : null, t: S.t }) }));
    });
    if (coming) {
      out.push(item('look', 16, 628, 340, 80, "SEE " + coming.n.toUpperCase() + "'S CARD", open(coming.key), { size: 30 }));
      if (!fresh) out.push(item('drop', 372, 628, 180, 80, 'LET GO', () => ask(coming.id), { size: 30, fill: '#6b2a34' }));
      if (fresh) out.push(item('keep', 800, 628, 464, 80, 'START ON THE BENCH', () => send({ a: 'back' }), { size: 34, fill: '#1f7a4c' }));
      else out.push(item('no', 944, 628, 320, 80, 'CANCEL', cancel, { size: 32 }));
    } else {
      const same = wanted(t.suggested.gk, t.suggested.out) === wanted(t.gk.id, starters);
      out.push(item('suggested', 16, 628, 340, 80, same ? '✓ BEST CREW ON' : '⚡ SUGGESTED', () => arrange(t.suggested.gk, t.suggested.out.slice()), { off: same, fill: '#1f7a4c', size: 34 }));
      out.push(main('done', 944, 628, 320, 80, 'DONE', back, { first: !t.bench.length }));
    }
    return out;
  }
  function lineupBg(ctx) {
    const t = S.vm.team;
    const fresh = freshId();
    const coming = t.bench.find((c) => c.id === (S.sel || fresh));
    backdrop(ctx);
    title(ctx, coming ? 'WHO MAKES ROOM?' : 'MY CREW', 520);
    say(ctx, coming ? coming.n + ' is coming on. Tap who sits.' : t.bench.length ? 'Tap the bench to swap.' : 'Sign players to fill the bench.', 1264, 44, 28, coming ? '#19e6ff' : '#ffffff', 540, { align: 'right', font: SANS });
    say(ctx, 'BENCH', 18, 442, 22, SOFT, 200, { align: 'left' });
    for (let i = t.bench.length; i < 6; i++) {
      const b = benchBox(i);
      box(ctx, b[0], b[1], b[2], b[3], 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.16)', 2);
      say(ctx, 'EMPTY', b[0] + b[2] / 2, b[1] + b[3] / 2, 22, 'rgba(255,255,255,0.4)', 160);
    }
    if (coming) wrap(ctx, fresh ? 'New signing! The bench is fine too.' : 'Keepers swap with keepers.', fresh ? 578 : 748, fresh ? 655 : 655, 22, SOFT, fresh ? 420 : 360, 2);
    else wrap(ctx, t.suggested.why, 650, lines(ctx, t.suggested.why, 22, 540, 2).out.length > 1 ? 655 : 668, 22, SOFT, 540, 2);
  }

  function lineupOver(ctx) {
    const c = S.vm.team.bench.find((q) => q.id === S.pick);
    dim(ctx, 0.9);
    panel(ctx, 240, 130, 800, 460, RED);
    if (!c) return;
    shout(ctx, 'LET ' + c.n.toUpperCase() + ' GO?', 640, 200, 60, 720);
    wrap(ctx, 'They leave your crew, but keep level ' + c.level + ' and everything they have done.', 640, 300, 30, '#ffffff', 700, 2);
    say(ctx, 'You may sign them again one day.', 640, 410, 28, GREEN, 700, { font: SANS });
  }

  // ---------------------------------------------------------------- pack
  const offer = () => (S.vm && S.vm.pack && S.vm.pack.offer) || [];
  const sealed = () => (S.vm.pack && !S.vm.pack.offer && S.vm.pack.themes) || null;
  const training = () => !!S.vm.pack && S.vm.pack.kind === 'training';
  // The rival signs the best of those left behind from these.
  const contested = (p) => !!p && ['scout', 'boss', 'champion'].includes(p.kind);
  function hintFor(p) {
    if (!p) return '';
    if (p.text) return p.text;
    if (p.kind === 'training') return 'Who trains extra? +30 XP.';
    if (contested(p)) return 'Sign one. ' + rivalName() + ' takes one of the others.';
    return 'Sign one of them.';
  }
  // When each card turns: the best one last, after a breath if it is a rare one.
  function schedule() {
    const list = offer();
    const order = list.map((c, i) => i).sort((a, b) => C.rank(list[a]) - C.rank(list[b]) || a - b);
    const at = [];
    let t = FLIP;
    let beat = null;
    order.forEach((i, k) => {
      if (k === order.length - 1 && !training() && C.rank(list[i]) >= 4) {
        beat = { i, from: t, to: t + BEAT };
        t += BEAT;
      }
      at[i] = t;
      t += GAP;
    });
    return { at, beat, end: list.length ? t - GAP + TURN : 0 };
  }
  const since = () => S.t - S.revealAt;
  const revealed = () => S.skip || !offer().length || since() >= schedule().end;
  const offerBox = (i, n) => [640 - (n * 340 + (n - 1) * 50) / 2 + i * 390, 90, 340, 548];
  function skip() {
    S.skip = true;
    S.shown = true;
    // Longer than usual, so that a second tap of the same hurry does nothing.
    S.since = S.t + 0.25;
  }
  const packCard = (ctx, c, x, y, w, h, hot) => C.front(ctx, c, x, y, w, h, { kit: mine(), hot, stats: true, tip: true, quiet: true, t: S.t });
  const themeBox = (i) => [86 + i * 384, 92, 340, 548];
  function themeCard(ctx, th, b, hot) {
    const { x, y, w, h } = b;
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, hot ? '#2e2a52' : '#1c1a32', hot ? YELLOW : 'rgba(255,255,255,0.24)', hot ? 5 : 2);
    C.wrapper(ctx, S.vm.pack.kind, S.vm.pack.name, x + w / 2, y + 180, 0.74, hot ? Math.sin(S.t * 8) * 0.04 : 0);
    R().emoji(ctx, th.icon, x + w / 2, y + 376, 46);
    say(ctx, th.name.toUpperCase(), x + w / 2, y + 434, 38, YELLOW, w - 24, { italic: true });
    wrap(ctx, th.text, x + w / 2, y + 478, 24, '#ffffff', w - 36, 2);
  }
  const bench = () => S.vm.team.bench;
  const leaveBox = (i) => [178 + (i % 3) * 316, 196 + Math.floor(i / 3) * 188, 292, 176];
  function packItems() {
    const list = offer();
    const themes = sealed();
    if (themes) {
      return [backItem('◀ LATER')].concat(themes.map((th, i) => {
        const b = themeBox(i);
        return item('theme:' + th.id, b[0], b[1], b[2], b[3], th.name, () => send({ a: 'theme', pack: S.vm.pack.id, id: th.id }), { first: i === 0, draw: (ctx, it, hot) => themeCard(ctx, th, it, hot) });
      }));
    }
    if (!revealed()) return [backItem('◀ LATER')];
    if (S.pick !== null) {
      const c = list[S.pick.i];
      const choose = (leaves) => send(Object.assign({ a: 'choose', id: c.id, pack: S.vm.pack.id }, leaves && { leaves }));
      if (S.pick.who) {
        const gone = bench().find((q) => q.id === S.pick.who);
        return [
          item('no', 300, 560, 300, 80, 'NOT YET', cancel, { first: true }),
          main('yes', 660, 560, 320, 80, 'DO IT!', () => choose(gone.id), { first: false }),
        ];
      }
      if (S.pick.leaving) {
        return bench().slice(0, 6).map((q, i) => {
          const b = leaveBox(i);
          return item('leave:' + q.id, b[0], b[1], b[2], b[3], q.n, () => ask({ i: S.pick.i, who: q.id }), { first: i === 0, draw: (ctx, it, hot) => C.tile(ctx, q, it.x, it.y, it.w, it.h, { kit: mine(), hot, t: S.t }) });
        }).concat([item('no', 490, 596, 300, 76, 'NOT YET', cancel)]);
      }
      const full = S.vm.team.full && !training();
      const go = full ? () => ask({ i: S.pick.i, leaving: true }) : () => choose();
      return [
        item('no', 600, 570, 260, 80, 'NOT YET', cancel),
        main('yes', 880, 570, 370, 80, (training() ? 'TRAIN ' : 'SIGN ') + c.n.toUpperCase() + '!', go, { size: 36 }),
      ];
    }
    return [backItem('◀ LATER')].concat(list.map((c, i) => {
      const b = offerBox(i, list.length);
      return item('card:' + c.id, b[0], b[1], b[2], b[3], c.n, () => ask({ i }), { first: i === 0, lift: 8, draw: (ctx, it, hot) => packCard(ctx, c, it.x, it.y - (hot ? 8 : 0), it.w, it.h, hot) });
    }));
  }
  function packBg(ctx) {
    const p = S.vm.pack;
    backdrop(ctx, '#c79bff');
    const done = revealed();
    const t = since();
    if (!sealed() && !done && t < BURST) {
      // The wrapper shakes harder and harder.
      const k = t / BURST;
      rays(ctx, 640, 370, 300 + k * 500, 'rgba(255,230,0,' + (0.05 + k * 0.2) + ')', S.t * 4);
      C.wrapper(ctx, p.kind, p.name, 640 + Math.sin(S.t * 55) * k * k * 20, 380, 0.9 + k * 0.22, Math.sin(S.t * 41) * k * 0.1);
    } else rays(ctx, 640, 370, 800, 'rgba(255,230,0,0.06)', S.t);
    shout(ctx, ((p && p.name) || 'PACK').toUpperCase(), 640, 42, 48, 660);
    if (sealed()) say(ctx, 'Three packs. Open ONE.', 640, 676, 30, '#ffffff', 1100, { font: SANS });
    else if (!done) say(ctx, 'Tap to skip', 640, 692, 26, SOFT, 400, { font: SANS });
  }
  // How good, told by light before there is a face.
  function glow(ctx, c, x, y, r, strength) {
    const color = (C.RARITY[c.rarity] || C.RARITY.common).color;
    const g = ctx.createRadialGradient(x, y, 20, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = strength;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  // The cards on their way out of the wrapper.
  function packReveal(ctx) {
    const list = offer();
    const t = since();
    if (sealed() || revealed() || t < BURST) return;
    const plan = schedule();
    const fly = FS.clamp((t - BURST) / (OUT - BURST), 0, 1);
    const holding = plan.beat && t >= plan.beat.from && t < plan.beat.to ? plan.beat.i : -1;
    list.forEach((c, i) => {
      const b = offerBox(i, list.length);
      const cx = FS.lerp(640, b[0] + b[2] / 2, fly);
      const cy = b[1] + b[3] / 2;
      const flip = FS.clamp((t - plan.at[i]) / TURN, 0, 1);
      const rank = training() ? 1 : C.rank(c);
      if (fly >= 1 && flip < 1) glow(ctx, c, cx, cy, 190 + rank * 34 + (i === holding ? 110 : 0), 0.25 + rank * 0.11 + Math.sin(S.t * 14) * 0.07);
      if (i === holding) {
        ctx.fillStyle = 'rgba(4,3,10,0.45)';
        ctx.fillRect(0, 0, FS.W, FS.H);
        rays(ctx, cx, cy, 620, 'rgba(255,255,255,0.14)', S.t * 6);
        glow(ctx, c, cx, cy, 460, 0.8);
      }
      const squash = Math.max(0.03, Math.abs(Math.cos(flip * Math.PI)));
      const size = 0.6 + fly * 0.4 + (i === holding ? 0.05 : 0);
      ctx.save();
      ctx.translate(cx + (i === holding ? Math.sin(S.t * 50) * 6 : 0), cy);
      ctx.scale(squash * size, size);
      ctx.translate(-b[2] / 2, -b[3] / 2);
      if (flip < 0.5) {
        C.back(ctx, null, 0, 0, b[2], b[3]);
        if (fly >= 1 && !training()) box(ctx, 0, 0, b[2], b[3], null, (C.RARITY[c.rarity] || C.RARITY.common).color, 6 + rank * 2);
      } else packCard(ctx, c, 0, 0, b[2], b[3], flip < 1);
      ctx.restore();
      // A rare one lands with a flash of its own colour.
      const landed = t - plan.at[i] - TURN;
      if (rank >= 4 && landed >= 0 && landed < 0.3) glow(ctx, c, cx, cy, 620, 0.8 * (1 - landed / 0.3));
    });
    const flash = 1 - (t - BURST) / 0.35;
    if (flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + flash * 0.9 + ')';
      ctx.fillRect(0, 0, FS.W, FS.H);
    }
  }
  function packHint(ctx) {
    if (sealed() || !revealed()) return;
    if (!offer().length) return say(ctx, 'No pack to open.', 640, 360, 40, '#ffffff', 1100);
    say(ctx, hintFor(S.vm.pack), 640, 682, 28, '#ffffff', 1200, { font: SANS });
  }
  function packConfirm(ctx) {
    const list = offer();
    const c = list[S.pick.i];
    dim(ctx, 0.92);
    if (S.pick.leaving) {
      shout(ctx, 'YOUR BENCH IS FULL', 640, 80, 62, 900);
      say(ctx, 'Who leaves for ' + c.n + '? They keep their level, and may come back.', 640, 148, 28, '#ffffff', 1180, { font: SANS });
      return;
    }
    if (S.pick.who) {
      const gone = bench().find((q) => q.id === S.pick.who);
      shout(ctx, 'SIGN ' + c.n.toUpperCase() + '?', 640, 100, 66, 900);
      say(ctx, 'COMING IN', 440, 180, 28, GREEN, 340);
      say(ctx, 'LEAVING', 840, 180, 28, RED, 340);
      C.tile(ctx, c, 290, 204, 300, 220, { kit: mine(), edge: GREEN, t: S.t });
      C.tile(ctx, gone, 690, 204, 300, 220, { kit: mine(), edge: RED, t: S.t });
      wrap(ctx, gone.n + ' keeps level ' + gone.level + ' and may be signed again.', 640, 476, 28, '#ffffff', 900, 2);
      return;
    }
    rays(ctx, 370, 360, 520, 'rgba(255,230,0,0.1)', S.t);
    packCard(ctx, c, 190, 60, 360, 600, true);
    shout(ctx, (training() ? 'TRAIN ' : 'SIGN ') + c.n.toUpperCase() + '?', 925, 130, 68, 650);
    special(ctx, c, 925, 222, 40, YELLOW, 640);
    wrap(ctx, c.special.tip, 925, 282, 28, '#ffffff', 620, 4);
    say(ctx, c.perk, 925, 440, 26, GREEN, 640, { font: SANS });
    const after = training() ? '+30 XP, for good.' : contested(S.vm.pack) ? (list.length > 1 ? rivalName() + ' gets one you leave behind.' : rivalName() + ' gets nothing.') : S.vm.team.full ? 'Your bench is full: somebody leaves.' : 'They start on the bench.';
    wrap(ctx, after, 925, 500, 26, PINK, 620, 2);
  }

  // ---------------------------------------------------------------- packs waiting
  const PACKS = 8; // on one page
  const waitBox = (i) => [16 + (i % 4) * 314, 90 + Math.floor(i / 4) * 264, 302, 252];
  function packsItems() {
    const list = S.vm.packList || [];
    const n = Math.max(1, Math.ceil(list.length / PACKS));
    const out = [backItem()];
    list.slice((S.page % n) * PACKS, ((S.page % n) + 1) * PACKS).forEach((p, i) => {
      const b = waitBox(i);
      const draw = (ctx, it, hot) => {
        box(ctx, it.x + 4, it.y + 6, it.w, it.h, 'rgba(0,0,0,0.5)');
        box(ctx, it.x, it.y, it.w, it.h, hot ? '#2e2a52' : '#1c1a32', hot ? YELLOW : 'rgba(255,255,255,0.24)', hot ? 5 : 2);
        C.wrapper(ctx, p.kind, p.name, it.x + it.w / 2, it.y + 108, 0.45, hot ? Math.sin(S.t * 8) * 0.05 : 0);
        say(ctx, p.name.toUpperCase(), it.x + it.w / 2, it.y + 228, 28, '#ffffff', it.w - 20, { italic: true });
      };
      out.push(item('open:' + p.id, b[0], b[1], b[2], b[3], p.name, () => send({ a: 'open', pack: p.id }), { first: i === 0, draw }));
    });
    if (n > 1) out.push(item('more', 515, 628, 250, 80, 'MORE ' + ((S.page % n) + 1) + '/' + n + ' ▶', () => ((S.page = (S.page + 1) % n), moved('more', 'menu'))));
    return out;
  }
  function packsBg(ctx) {
    const list = S.vm.packList || [];
    backdrop(ctx, '#c79bff');
    title(ctx, 'YOUR PACKS', 500);
    say(ctx, list.length ? list.length + ' waiting. Pick one to open.' : 'No packs waiting. Go win one.', 1264, 44, 28, '#ffffff', 560, { align: 'right', font: SANS });
  }

  // ---------------------------------------------------------------- news
  function newsItems() {
    return [main('next', 944, 640, 320, 68, 'CONTINUE ▶', () => send({ a: 'next' }), { size: 32 })];
  }
  function newsBg(ctx) {
    const s = S.extra.signing;
    const them = rivalName().toUpperCase();
    const kit = theirs();
    backdrop(ctx, '#d4202a');
    shout(ctx, 'BREAKING NEWS', 640, 42, 50, 700);
    say(ctx, 'YOU SIGNED', 186, 102, 32, GREEN, 320);
    C.front(ctx, s.you, 24, 126, 324, 498, { kit: mine(), edge: GREEN, stats: true, tip: true, t: S.t });

    // The paper slams down a moment after the screen opens.
    const k = FS.clamp((S.t - 0.45) / 0.22, 0, 1);
    if (!k) return;
    ctx.save();
    ctx.translate(818, 354);
    const sc = 1 + (1 - k) * 0.4;
    ctx.scale(sc, sc);
    ctx.rotate(-0.008 - (1 - k) * 0.2);
    ctx.translate(-818, -354);
    ctx.globalAlpha = k;
    box(ctx, 382, 96, 882, 536, 'rgba(0,0,0,0.5)', null, 0, 6);
    box(ctx, 372, 84, 892, 536, '#f4f1e8', '#111111', 4, 6);
    const c = s.rival;
    if (!c) {
      say(ctx, them + ' SIGN', 818, 172, 84, '#111111', 840, { italic: true });
      say(ctx, 'NOBODY', 818, 310, 150, '#d4202a', 840, { italic: true });
      wrap(ctx, 'You took the only card. Their captain was seen kicking a wall.', 818, 450, 34, '#111111', 720, 3);
    } else {
      say(ctx, them + ' SIGN', 818, 130, 56, '#111111', 840, { italic: true });
      say(ctx, c.n.toUpperCase(), 818, 220, 104, '#d4202a', 850, { italic: true });
      box(ctx, 394, 292, 260, 308, '#22143f', '#111111', 4, 8);
      ctx.save();
      ctx.clip();
      rays(ctx, 524, 440, 220, 'rgba(255,90,60,0.28)', S.t);
      ctx.restore();
      person(ctx, c, 524, 550, 2.4, kit, 'guard', S.t);
      say(ctx, POS[c.pos][0] + '  ·  ' + c.ovr, 524, 580, 26, '#ffffff', 240);
      special(ctx, c, 954, 326, 42, '#111111', 570, true);
      wrap(ctx, c.special.tip, 954, 374, 26, '#111111', 560, 3);
      let best = null;
      for (const key in c.stats) if (!best || c.stats[key] > c.stats[best]) best = key;
      box(ctx, 754, 472, 400, 58, '#111111', null, 0, 10);
      say(ctx, (LONG[best] || best.toUpperCase()) + ' ' + c.stats[best], 954, 502, 38, YELLOW, 380);
      if (s.replaced) say(ctx, s.replaced.n + ' is dropped to make room.', 954, 570, 24, '#7a1016', 570, { font: SANS });
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (S.vm && S.vm.rival) {
      const boss = S.vm.rival.captain;
      person(ctx, boss, 46, 710, 0.85, kit, 'cheer', S.t);
      say(ctx, boss.n + ':  "Sure you picked the right one?"', 92, 676, 26, '#ffd7a8', 830, { align: 'left', font: SANS });
    }
  }

  // ---------------------------------------------------------------- full time
  const fillAt = (t) => FS.clamp((t - FILL) / (FILLED - FILL), 0, 1);
  // Where one player's bar is, `k` of the way from before to after. A new level
  // starts an empty bar, so the fill goes to the end and begins again.
  function climb(g, k) {
    const c = g.card;
    const span = c.next ? c.next - c.from : 0;
    const now = c.next ? (g.after.xp - c.from) / span : 1;
    const was = Math.max(0, c.next ? (g.before.xp - c.from) / span : 1);
    if (!g.up) return { level: g.after.level, f: FS.lerp(c.next ? was : 1, now, k) };
    // What the old level still had to go is not on the card: half a bar stands for it.
    const at = k * (0.5 + now);
    return at < 0.5 ? { level: g.before.level, f: 0.5 + at } : { level: g.after.level, f: at - 0.5 };
  }
  const played = new WeakSet();
  // The middle of the full-time screen: [250, 344, 780, 262].
  V.drawResult = function (ctx, t, o) {
    box(ctx, 250, 344, 780, 262, '#0e0c1c', o.won ? GREEN : RED, 4, 16); // solid: the match's figures are under it
    say(ctx, o.headline, 266, 369, 32, YELLOW, 560, { align: 'left', italic: true });
    const hunt = o.scouting;
    say(ctx, hunt || o.kind === 'side' ? 'SCOUTING' : 'RIVAL ' + o.record.w + ' - ' + o.record.l, 1014, 369, 24, hunt ? '#19e6ff' : SOFT, 170, { align: 'right' });
    // What they said takes a second row only when it needs one.
    const quote = lines(ctx, o.opponent.captain.n + ': "' + o.line + '"', 22, 748, 2);
    quote.out.forEach((row, i) => say(ctx, row, 266, 397 + i * 23, quote.size, o.won ? '#ffffff' : '#ffd7a8', 748, { align: 'left', font: SANS }));
    const top = quote.out.length > 1 ? 434 : 418;
    const k = fillAt(t);
    let ups = false;
    o.gains.forEach((g, i) => {
      const x = 260 + i * 191;
      const c = g.card;
      const now = climb(g, k);
      const up = g.up && now.level > g.before.level;
      if (up) ups = true;
      box(ctx, x, top, 187, 544 - top, up ? 'rgba(255,230,0,0.18)' : 'rgba(255,255,255,0.06)', up ? YELLOW : null, 3, 10);
      say(ctx, c.n.toUpperCase(), x + 93, top + 17, 26, '#ffffff', 175);
      person(ctx, c, x + 30, 522, 0.74, mine(), up ? 'cheer' : 'idle', t + i);
      say(ctx, o.replay ? 'NO XP' : '+' + g.gained + ' XP', x + 121, top + 45, 26, o.replay ? SOFT : GREEN, 122);
      if (up) {
        // Pops up big and settles.
        const pop = 1 + Math.max(0, 1 - (t - FILLED * 0.7) / 0.35) * 0.22;
        ctx.save();
        ctx.translate(x + 121, top < 420 ? 506 : 510);
        ctx.scale(pop, pop);
        box(ctx, -62, -22, 124, 46, YELLOW, '#111111', 3, 8);
        say(ctx, 'LEVEL UP!', 0, -9, 22, '#111111', 116);
        say(ctx, 'LEVEL ' + now.level, 0, 13, MIN, '#111111', 116);
        ctx.restore();
      } else say(ctx, 'LEVEL ' + now.level, x + 121, (top + 582) / 2, 24, '#ffffff', 122);
      bar(ctx, x + 8, 532, 171, 9, now.f, g.card.next ? YELLOW : GREEN);
    });
    if (ups && t > 0 && t < 4 && !played.has(o)) {
      played.add(o);
      sfx('star');
    }
    // Under them: what else was earned, and who was best.
    const got = o.rewards.map((r) => r.icon + ' ' + r.name).concat(o.goals.filter((g) => g.fresh).map((g) => '✓ ' + g.text));
    const more = got.length > 2 ? '  +' + (got.length - 2) + ' more' : '';
    const earned = got.length ? got.slice(0, 2).join('    ') + more : '';
    const potm = o.potm ? '★ PLAYER OF THE MATCH: ' + o.potm.name.toUpperCase() + (o.potm.you ? '' : ' (THEIRS)') : '';
    if (hunt) {
      // What the match was played for comes first.
      const news = hunt.signed ? '✍ ' + hunt.star.n.toUpperCase() + ' SIGNS FOR YOU!' : (hunt.met ? '✓ ' : '✗ ') + hunt.text;
      say(ctx, news, 640, 567, 26, hunt.signed || hunt.met ? GREEN : PINK, 748);
      say(ctx, hunt.signed ? hunt.text : earned || potm, 640, 592, MIN, SOFT, 748, { font: SANS });
      return;
    }
    say(ctx, earned || (o.replay ? 'A replay is for fun: no XP.' : o.won ? 'Nothing extra this time.' : 'Even losing counts: everybody learned something.'), 640, 568, 22, got.length ? GREEN : SOFT, 748, { font: SANS });
    if (potm) say(ctx, potm, 640, 592, 22, o.potm.you ? YELLOW : PINK, 748);
  };

  // ---------------------------------------------------------------- captain
  const shelfBox = (i) => [356 + (i % 3) * 304, 168 + Math.floor(i / 3) * 222, 292, 210];
  function captainItems() {
    const now = S.vm.team.captain;
    const shelf = S.extra.shelf || [];
    const act = (how, i) => () => send(i === undefined ? { a: 'captain', how } : { a: 'captain', how, i });
    const out = [backItem()];
    shelf.slice(0, 6).forEach((c, i) => {
      const b = shelfBox(i);
      out.push(item('shelf:' + i, b[0], b[1], b[2], b[3], c.n, act('shelf', i), { first: i === 0, draw: (ctx, it, hot) => C.tile(ctx, c, it.x, it.y, it.w, it.h, { kit: mine(), hot, t: S.t }) }));
    });
    out.push(item('stay', 16, 628, 324, 80, 'KEEP ' + now.n.toUpperCase(), act('stay'), { size: 30, fill: '#1f7a4c' }));
    out.push(main('create', 356, 628, 908, 80, '✚ MAKE A NEW LEGEND', act('create'), { first: !shelf.length }));
    return out;
  }
  function captainBg(ctx) {
    const now = S.vm.team.captain;
    const shelf = S.extra.shelf || [];
    backdrop(ctx);
    title(ctx, 'PICK YOUR CAPTAIN', 700);
    say(ctx, 'XP stays with the armband: level ' + now.level, 1264, 44, 26, '#ffffff', 440, { align: 'right', font: SANS });
    say(ctx, 'CAPTAIN NOW', 178, 126, 26, GREEN, 300);
    C.front(ctx, now, 16, 148, 324, 462, { kit: mine(), edge: GREEN, stats: true, t: S.t });
    say(ctx, shelf.length >= 6 ? 'SHELF FULL: PICK ONE, OR STAY' : 'YOUR SHELF', 810, 126, 26, SOFT, 880);
    if (!shelf.length) {
      panel(ctx, 356, 168, 908, 432);
      say(ctx, '?', 810, 300, 110, SOFT, 200, { italic: true });
      wrap(ctx, 'No Legends on your shelf yet. Make one, or stay with ' + now.n + '.', 810, 430, 30, '#ffffff', 640, 3);
      return;
    }
    for (let i = shelf.length; i < 6; i++) {
      const b = shelfBox(i);
      box(ctx, b[0], b[1], b[2], b[3], 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.16)', 2);
      say(ctx, 'EMPTY', b[0] + b[2] / 2, b[1] + b[3] / 2, 22, 'rgba(255,255,255,0.4)', 200);
    }
  }

  // ---------------------------------------------------------------- summary
  const lastFixture = () => S.vm.fixtures[S.vm.fixtures.length - 1];
  const teamBox = (i) => [384 + i * 220, 356, 208, 246];
  function summaryItems() {
    const s = S.vm.summary;
    const card = (id, c, b, o) => item(id, b[0], b[1], b[2], b[3], c.n, open(c.key), { draw: (ctx, it, hot) => C.front(ctx, c, it.x, it.y, it.w, it.h, Object.assign({ kit: mine(), hot, t: S.t }, o)) });
    const out = [item('back', 16, 628, 320, 80, 'DONE', back, { size: 32 }), main('replay', 894, 628, 370, 80, '▶ REPLAY THE FINAL', () => send({ a: 'replay', fx: lastFixture().id }), { size: 30 })];
    if (s.favorite) out.push(card('fav', s.favorite, [28, 150, 324, 460], { edge: YELLOW, stats: true }));
    s.team.forEach((c, i) => out.push(card('team:' + i, c, teamBox(i))));
    return out;
  }
  function summaryBg(ctx) {
    const s = S.vm.summary;
    backdrop(ctx, YELLOW);
    rays(ctx, 640, 260, 800, 'rgba(255,230,0,0.08)', S.t);
    shout(ctx, S.vm.chapter.place.toUpperCase() + ' IS YOURS', 640, 62, 80, 1000);
    if (s.favorite) say(ctx, 'FAVORITE SIGNING', 190, 130, 26, GREEN, 310);
    R().emoji(ctx, '🏆', 450, 210 + Math.sin(S.t * 3) * 6, 110);
    say(ctx, s.record.w + ' WON  ·  ' + s.record.l + ' LOST', 872, 172, 54, '#ffffff', 700, { italic: true });
    say(ctx, 'against ' + rivalName(), 872, 224, 30, SOFT, 700);
    say(ctx, s.played + ' matches played, ' + s.won + ' won', 872, 270, 28, YELLOW, 700, { font: SANS });
    say(ctx, 'YOUR CHAMPIONS', 816, 326, 26, SOFT, 700);
  }
  // Over the cards, so it is not in their way.
  const summaryTop = (ctx) => confetti(ctx, S.t);

  // ---------------------------------------------------------------- the screens
  Object.assign(SCREENS, {
    origin: { items: originItems, bg: originBg, over: originConfirm },
    hub: { items: hubItems, bg: hubBg, over: hubOver },
    lineup: {
      items: lineupItems,
      bg: lineupBg,
      over: lineupOver,
      back: () => (S.sel && !freshId() && !S.extra.fresh ? cancel() : send({ a: 'back' })),
    },
    pack: { items: packItems, bg: packBg, top: packReveal, hint: packHint, over: packConfirm },
    packs: { items: packsItems, bg: packsBg },
    // News has nowhere to go back to: back means carry on.
    news: { items: newsItems, bg: newsBg, back: () => send({ a: 'next' }) },
    captain: { items: captainItems, bg: captainBg },
    summary: { items: summaryItems, bg: summaryBg, top: summaryTop },
  });
  const list = () => (SCREENS[S.screen] ? SCREENS[S.screen].items() : []);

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
    if (!sc) return;
    const items = sc.items();
    const f = focused(items);
    const ring = S.keys && !(FS.Touch && FS.Touch.on) && f;
    ctx.save();
    // What is under a second question is drawn, but not on offer.
    const picking = S.pick !== null;
    sc.bg(ctx);
    if (!picking) for (const b of items) paint(ctx, b, !!ring && b === f);
    if (sc.top) sc.top(ctx);
    if (sc.hint && !picking) sc.hint(ctx);
    if (picking) {
      sc.over(ctx);
      for (const b of items) paint(ctx, b, !!ring && b === f);
    }
    if (ring) {
      // A card that lifts when focused takes its ring with it.
      const lift = f.lift || 0;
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
    if (S.screen === 'pack' && !S.skip && offer().length) {
      const at = S.revealAt;
      const plan = schedule();
      for (let i = 0; i < 3; i++) beat('shake' + i, at + 0.15 + i * 0.3, 'count');
      beat('burst', at + BURST, 'boom');
      if (plan.beat) beat('beat', at + plan.beat.from, 'star');
      plan.at.forEach((t, i) => beat('flip' + i, at + t + TURN / 2, 'card'));
      beat('done', at + plan.end, 'full');
    } else if (S.screen === 'news') beat('slam', 0.6, 'boom');
    else if (S.screen === 'train') beat('level', 0.15, S.extra.choice && S.extra.choice.kind === 'mastery' ? 'full' : 'star');
    else if (S.screen === 'summary') beat('cup', 0.2, 'full');
  }

  V.step = function (M, dt) {
    if (!SCREENS[S.screen]) return;
    S.t += dt;
    sounds();
    // The cards have just come up: a press meant to hurry them does nothing.
    if (S.screen === 'pack' && !S.shown && offer().length && revealed()) {
      S.shown = true;
      S.since = S.t;
    }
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

  // What js/careerprofile.js and js/careeralbum.js build their screens from.
  V.kit = { S, SCREENS, item, main, backItem, send, moved, cancel, open, mine, rivalName, rays, confetti, backdrop, dim, title };
  Object.assign(SCREENS, FS.CareerAlbum.screens(V.kit));
  FS.CareerView = V;
})();
