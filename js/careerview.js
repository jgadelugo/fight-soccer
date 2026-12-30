'use strict';
// Fight Soccer — Road to Legend: the career's screens. docs/legends/career-interface.md
// It draws what it is given and turns taps and keys into actions. Nothing else.
// The two screens about one player, profile and train, are in js/careerprofile.js,
// the album and the scouting board in js/careeralbum.js, the packs in
// js/careerpack.js, and choosing a rivalry and looking at it in
// js/careerrivalry.js.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const { SANS, LOUD, MIN, YELLOW, GREEN, RED, PINK, SOFT, POS, LONG, box, panel, say, lines, wrap, shout, bar, person, special } = C;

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
    rtab: '', // the rivalry's open page
    pair: -1, // origin: the rivalry whose sides are on show
    making: null, // origin: the home being made up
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
    else if (S.screen === 'hub' && S.extra.coach && S.vm.fixture.coach && !S.helped) S.pick = 'coach';
    else if (S.screen === 'album' && S.extra.look && S.extra.look !== S.looked) S.pick = 'look';
    const sc = SCREENS[S.screen];
    if (sc && sc.fresh) sc.fresh();
  }
  V.open = function (screen, vm, extra) {
    // The next player, or the album with a card held up: the same place, still.
    const again = screen === S.screen && (screen === 'profile' || screen === 'album' || screen === 'rivalry' || screen === 'passport');
    S.screen = V.screen = screen;
    S.vm = vm || null;
    S.extra = extra || {};
    S.t = 0;
    S.focus = again ? S.focus : '';
    S.skip = false;
    S.done = false;
    S.noticed = '';
    S.helped = false;
    S.heard = {};
    S.offerKey = null;
    S.looked = null;
    S.pair = -1;
    S.making = null;
    if (!again) {
      S.rtab = '';
      S.flip = false;
      S.tab = 'stats';
      S.page = 0;
      S.group = '';
      S.viewing = '';
    }
    fresh();
    K.fit();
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
  const dark = (c) => {
    const n = parseInt(c.slice(1), 16);
    return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) < 80;
  };
  const bright = (k) => {
    const c = R().ink(k.c1) === '#ffffff' ? k.c2 : k.c1;
    return dark(c) ? '#ffffff' : c;
  };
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
    K.fit(); // the typing boxes go before anybody else draws
    sfx(a.a === 'back' ? 'back' : 'ok');
    V.on(a);
  }
  // Something changed on the screen itself: what is on show is new.
  function moved(focus, sound) {
    S.since = S.t;
    S.focus = focus || '';
    K.fit();
    sfx(sound || 'ok');
  }
  function ask(what, focus) {
    S.pick = what;
    moved(focus);
  }
  function cancel() {
    if (S.pick === 'notice') S.noticed = S.extra.notice;
    if (S.pick === 'coach') S.helped = true;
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

  // ---------------------------------------------------------------- what a pack is for
  // The rival signs the best of those left behind from these.
  const contested = (p) => !!p && ['scout', 'boss', 'champion'].includes(p.kind);
  function hintFor(p) {
    if (!p) return '';
    if (p.text) return p.text;
    if (p.kind === 'training') return 'Who trains extra? +30 XP.';
    if (contested(p)) return 'Sign one. ' + rivalName() + ' takes one of the others.';
    return 'Sign one of them.';
  }
  // ---------------------------------------------------------------- hub
  const openOnes = () => (S.vm.chapters || []).filter((c) => c.state === 'open');
  // How many stars are still out there. 0 when there are none to get, or none are left.
  const starsLeft = (c) => (c && c.stars ? Math.max(0, c.stars.max - c.stars.got) : 0);
  const toGet = (n) => n + (n === 1 ? ' STAR TO GET' : ' STARS TO GET');
  // What a row of the road says on its right: what tapping it does, and what is left there.
  function rowWords(c) {
    const left = starsLeft(c);
    const stars = c.stars ? (left ? toGet(left) : 'ALL STARS ★') : '';
    if (c.state === 'locked') return ['🔒 LOCKED', '', SOFT];
    if (c.state === 'open') {
      const next = openOnes()[0].id === c.id;
      return c.done ? ['GO ON ▶', stars, GREEN] : [next ? 'NEXT STOP ▶' : 'GO ▶', 'NEW!', GREEN];
    }
    const cleared = c.state === 'done' || S.vm.chapter.cleared;
    if (c.state === 'done') return [left || !c.stars ? 'REPLAY ▶' : 'VISIT ▶', stars, '#ffffff'];
    if (c.own) return cleared ? ['REPLAY ▶', stars, YELLOW] : ['PLAY ON ▶', 'YOU ARE HERE', YELLOW];
    return ['YOU ARE HERE', cleared ? stars : '', YELLOW];
  }
  function mapRow(c, i, n) {
    const h = Math.min(92, Math.floor(480 / n) - 8);
    const y = 130 + i * (h + 8);
    // The one you are in opens from here only when it has a place of its own to go to.
    const here = c.state === 'now' && c.own;
    const can = c.state === 'open' || c.state === 'done' || here;
    const draw = (ctx, b, hot) => {
      box(ctx, b.x, b.y, b.w, b.h, c.state === 'now' ? '#4a3d10' : can ? '#2c2a46' : 'rgba(255,255,255,0.05)', hot ? YELLOW : 'rgba(255,255,255,0.2)', hot ? 5 : 2);
      const mid = b.y + b.h / 2;
      const lit = can || c.state === 'now';
      const two = b.h >= 56;
      const [up, down, big, small] = b.h >= 72 ? [15, 20, 30, 22] : [12, 16, 27, 20]; // six cities or more
      say(ctx, c.n + '.  ' + c.name, b.x + 24, two ? mid - up : mid, two ? big : 30, lit ? '#ffffff' : SOFT, 430, { align: 'left', italic: true });
      const at = lit ? (c.of ? '  ·  ' + c.done + ' OF ' + c.of : '') + (c.stars ? '  ·  ★ ' + c.stars.got + '/' + c.stars.max : '') : '';
      if (two) say(ctx, lit ? c.place + at : 'Win the place before it', b.x + 24, mid + down, small, SOFT, 430, { align: 'left', font: SANS });
      const [word, more, color] = rowWords(c);
      const both = two && more;
      say(ctx, word, b.x + b.w - 24, both ? mid - up : mid, two ? big - 2 : 28, color, 260, { align: 'right' });
      if (both) say(ctx, more, b.x + b.w - 24, mid + down, small + 2, starsLeft(c) ? YELLOW : SOFT, 260, { align: 'right' });
    };
    return { can, here, id: 'travel:' + c.id, x: 260, y, w: 760, h, label: c.name, draw };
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
    if (S.pick === 'coach') {
      return [
        main('coached', 320, 430, 640, 76, '🧢 COACHED TRY ▶', () => send({ a: 'play', coached: true }), { size: 36 }),
        item('alone', 320, 520, 440, 66, 'NO THANKS, SAME AS BEFORE ▶', () => send({ a: 'play' }), { size: 28 }),
        item('no', 776, 520, 184, 66, 'NOT NOW', cancel, { size: 28 }),
      ];
    }
    if (S.pick === 'map') {
      const rows = vm.chapters.map((c, i) => mapRow(c, i, vm.chapters.length));
      return rows.filter((r) => r.can).map((r) => item(r.id, r.x, r.y, r.w, r.h, r.label, () => send(r.here ? { a: 'play' } : { a: 'travel', id: r.id.slice(7) }), { draw: r.draw })).concat([item('no', 490, 624, 300, 66, 'CLOSE', cancel, { first: true })]);
    }
    if (S.pick !== null) {
      return [
        item('no', 300, 470, 300, 76, 'CLOSE', cancel, { first: true }),
        main('again', 680, 470, 300, 76, '▶ REPLAY', () => send({ a: 'replay', fx: S.pick.id }), { first: false }),
      ];
    }
    const out = [backItem()];
    if (vm.rivalry) out.push(item('rivalry', 16, 86, 302, 524, 'RIVALRY', go('rivalry'), { draw: (ctx, b, hot) => rivalPanel(ctx, vm, hot) }));
    if (vm.captain.unlocked && (vm.stage === 'match' || vm.stage === 'cleared')) out.push(item('captain', 712, 10, 164, 64, 'CAPTAIN', go('captain'), { size: 26 }));
    if ((vm.chapters || []).length > 1) out.push(item('map', 884, 10, 164, 64, '🗺 MAP', () => ask('map'), { size: 28 }));
    out.push(item('new', 1056, 10, 208, 64, 'NEW CAREER', go('origin'), { size: 24 }));

    vm.fixtures.forEach((f, i) => {
      if (f.state !== 'done') return;
      const b = chipBox(i, vm.fixtures.length);
      out.push(item('fx:' + f.id, b[0], b[1], b[2], b[3], f.title, () => ask(f), { draw: (ctx, it, hot) => chip(ctx, f, it, hot) }));
    });

    // The bottom row.
    const y = 626;
    out.push(item('crew', 16, y, 172, 80, 'MY CREW', go('lineup'), { size: 30 }));
    if (vm.album) {
      const fresh = vm.album.fresh.length;
      out.push(item('album', 198, y, 172, 80, 'ALBUM', go('album'), { draw: (ctx, b, hot) => two(ctx, b, hot, 'ALBUM', vm.album.got + ' / ' + vm.album.of + (fresh ? '  ·  ' + fresh + ' NEW' : ''), fresh ? GREEN : YELLOW) }));
    }
    if (vm.scouting) out.push(item('scouting', 380, y, 172, 80, 'SCOUTING', go('scouting'), { draw: (ctx, b, hot) => two(ctx, b, hot, 'SCOUTING', vm.scouting.star.n, '#19e6ff') }));
    out.push(item('passport', vm.scouting ? 562 : 380, y, vm.scouting ? 146 : 172, 80, 'PASSPORT', go('passport'), { draw: (ctx, b, hot) => two(ctx, b, hot, 'PASSPORT', 'YOUR STORY', YELLOW) }));
    if (vm.training.length) out.push(item('train', 718, y, 150, 80, '▲ TRAIN ' + vm.training.length, go('train', vm.training[0]), { size: 30, fill: GREEN, fg: '#111111' }));
    if (vm.packs > 0 && vm.stage !== 'pack') out.push(item('packs', 878, y, 136, 80, '🎁 ' + vm.packs, toPacks, { size: 32, fill: '#7a3ff2' }));
    const next = openOnes()[0];
    const big = (id, label, act) => main(id, 1024, y, 240, 80, label, act, { size: 34 });
    if (vm.stage === 'pack') out.push(big('pack', vm.packs > 1 ? 'OPEN ' + vm.packs + ' PACKS' : 'OPEN PACK', toPacks));
    else if (vm.stage === 'captain') out.push(big('captain', 'CAPTAIN ▶', go('captain')));
    else if (vm.stage === 'cleared') {
      out.push(big('summary', '🏆 YOUR CUP', go('summary')));
      const on = next && (() => send({ a: 'travel', id: next.id }));
      const to = next && 'GO TO ' + next.place.toUpperCase() + ' ▶';
      if (vm.chapter.own) {
        const visit = () => send({ a: 'play' });
        out.push(item('play', next ? 360 : 583, 506, 430, 88, '▶ VISIT THE STREET', visit, { size: 34, fill: '#3d3670' }));
        if (next) out.push(item('next', 806, 506, 430, 88, to, on, { size: 34, fill: '#1f7a4c' }));
      } else if (next) out.push(item('next', 610, 510, 390, 76, to, on, { size: 32, fill: '#1f7a4c' }));
    } else if (vm.chapter.own) out.push(main('play', 518, 506, 560, 88, '▶ BACK TO THE STREET', () => send({ a: 'play' }), { size: 40 }));
    else if (derbyDay(vm)) out.push(main('play', 1024, y, 240, 80, vm.fixture.retry ? '▶ RUN IT BACK' : '⚔ FACE THEM', () => send({ a: 'play' }), { size: 32, fill: '#d4202a', fg: '#ffffff' }));
    else out.push(big('play', vm.fixture.retry ? '▶ RUN IT BACK' : '▶ PLAY', () => (vm.fixture.coach ? ask('coach') : send({ a: 'play' }))));
    return out;
  }

  // The panel is the way into the rivalry, once there is one to look at.
  function rivalPanel(ctx, vm, hot) {
    const r = vm.rival;
    const k = r.origin.kit;
    const feud = vm.rivalry;
    const call = feud && feud.challenge;
    panel(ctx, 16, 86, 302, 524, hot ? YELLOW : RED);
    if (call) box(ctx, 24, 94, 286, 36, Math.floor(S.t * 2) % 2 ? '#a3282f' : '#7a3ff2', '#ffffff', 2, 8);
    say(ctx, call ? '⚔ CHALLENGE! ▸' : feud ? 'YOUR RIVAL ▸' : 'YOUR RIVAL', 167, 112, 26, call ? '#ffffff' : RED, 270, { italic: true });
    person(ctx, r.captain, 167, 244, 1.3, k, 'guard', S.t);
    say(ctx, r.captain.n.toUpperCase(), 167, 270, 32, '#ffffff', 282, { italic: true });
    say(ctx, r.origin.name.toUpperCase() + ' · ' + r.origin.crew, 167, 300, 22, bright(k), 282);
    box(ctx, 30, 320, 274, 76, 'rgba(255,255,255,0.08)');
    say(ctx, 'YOU', 70, 346, 24, GREEN, 70);
    say(ctx, r.record.w + ' - ' + r.record.l, 167, 346, 44, '#ffffff', 110);
    say(ctx, 'THEM', 264, 346, 24, RED, 70);
    const last = r.last;
    say(ctx, last ? 'Last: you ' + (last.won ? 'won ' : 'lost ') + scoreOf(last) : 'Never played', 167, 381, MIN, last ? (last.won ? GREEN : PINK) : SOFT, 262, { font: SANS });
    if (feud) {
      const n = feud.level.n;
      const step = C.HEAT()[n];
      say(ctx, step.icon + ' ' + step.name, 167, 420, 28, step.color, 274);
      for (let i = 0; i < 5; i++) box(ctx, 32 + i * 55, 440, 50, 12, i <= n ? C.HEAT()[i].color : 'rgba(255,255,255,0.14)', null, 0, 5);
    }
    wrap(ctx, '"' + r.line + '"', 167, feud ? 476 : 440, 22, '#ffd7a8', 280, 2);
    const c = r.signed;
    box(ctx, 30, 530, 274, 72, c ? 'rgba(255,80,60,0.2)' : 'rgba(255,255,255,0.05)', c ? RED : null, 2);
    if (!c) return say(ctx, 'No signings yet', 167, 567, 22, SOFT, 254, { font: SANS });
    person(ctx, c, 60, 598, 0.68, k, 'idle', S.t + c.num);
    say(ctx, 'THEY SIGNED', 195, 550, MIN, RED, 200);
    say(ctx, c.n.toUpperCase(), 195, 580, 28, '#ffffff', 204, { italic: true });
  }
  // The next match is the one against them.
  const derbyDay = (vm) => vm.stage === 'match' && !vm.chapter.own && !!vm.fixture && ['rival', 'derby'].includes(vm.fixture.kind);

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
    if (done && f.goals.got < f.goals.of) say(ctx, '☆', x + w - 15, y + 18, 26, YELLOW, 24);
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
  // A chapter that runs itself: how far you are, and the way back into it.
  function ownPanel(ctx, vm) {
    const ch = vm.chapter;
    const cleared = vm.stage === 'cleared';
    const mid = 798;
    const left = starsLeft(ch);
    panel(ctx, 332, 86, 932, 524, cleared ? YELLOW : undefined);
    if (cleared) {
      rays(ctx, mid, 150, 120, 'rgba(255,230,0,0.09)', S.t);
      R().emoji(ctx, '🏆', 392, 146, 66);
      R().emoji(ctx, '🏆', 1204, 146, 66);
    }
    shout(ctx, ch.place.toUpperCase() + (cleared ? ' IS YOURS' : ''), mid, 146, 60, 700);
    if (ch.of > 0) {
      const gap = Math.min(64, 760 / ch.of);
      for (let i = 0; i < ch.of; i++) {
        const x = mid + (i - (ch.of - 1) / 2) * gap;
        const done = i < ch.done;
        ctx.beginPath();
        ctx.arc(x, 214, Math.min(20, gap * 0.34), 0, FS.TAU);
        ctx.fillStyle = done ? GREEN : i === ch.done ? YELLOW : 'rgba(255,255,255,0.14)';
        ctx.fill();
        if (done) say(ctx, '✓', x, 215, 22, '#111111', 24);
      }
      say(ctx, ch.done + ' OF ' + ch.of + ' STOPS DONE', mid, 260, 28, '#ffffff', 700);
    }
    if (ch.stars) {
      say(ctx, '★ ' + ch.stars.got + ' / ' + ch.stars.max + ' STARS', mid, 324, 56, YELLOW, 700, { italic: true });
      say(ctx, left ? left + (left === 1 ? ' star is' : ' stars are') + ' still hiding out there.' : 'You found every single one.', mid, 372, 26, left ? '#ffffff' : GREEN, 860, { font: SANS });
    }
    if (cleared) wrap(ctx, 'Every stop can be played again.', mid, 436, 26, SOFT, 860, 2);
    else if (ch.next) {
      say(ctx, 'NEXT STOP', mid, 424, 24, SOFT, 400);
      say(ctx, ch.next, mid, 464, 44, '#ffffff', 860, { italic: true });
    } else wrap(ctx, 'It is all waiting for you on the street.', mid, 440, 28, SOFT, 860, 2);
  }
  function nextPanel(ctx, vm) {
    const f = vm.fixture;
    const derby = derbyDay(vm);
    panel(ctx, 332, 180, 932, 430, derby ? RED : undefined);
    const mid = 798;
    if (vm.stage === 'pack') {
      rays(ctx, 520, 395, 180, 'rgba(255,230,0,0.09)', S.t);
      C.wrapper(ctx, vm.pack && vm.pack.kind, vm.pack && vm.pack.name, 520, 398 + Math.sin(S.t * 3) * 6, 0.72, Math.sin(S.t * 2) * 0.05);
      shout(ctx, 'A PACK IS HERE!', 960, 300, 56, 540);
      wrap(ctx, hintFor(vm.pack), 960, 390, 30, '#ffffff', 520, 3);
      return;
    }
    if (vm.stage === 'cleared') {
      rays(ctx, mid, 300, 130, 'rgba(255,230,0,0.09)', S.t);
      R().emoji(ctx, '🏆', mid, 268, 90);
      shout(ctx, vm.chapter.place.toUpperCase() + ' IS YOURS', mid, 366, 56, 860);
      wrap(ctx, vm.chapter.line || 'Tap a match above to play it again.', mid, 434, 24, SOFT, 800, 2);
      const left = starsLeft(vm.chapter);
      if (left) say(ctx, '☆ ' + toGet(left) + ': tap a match with ☆', mid, 488, 24, YELLOW, 880);
      return;
    }
    if (vm.chapter.own || !f) {
      rays(ctx, mid, 320, 140, 'rgba(255,230,0,0.09)', S.t);
      shout(ctx, 'PICK YOUR CAPTAIN', mid, 320, 56, 860);
      wrap(ctx, 'Lead your crew with a Legend of your own, if you like.', mid, 410, 28, '#ffffff', 800, 2);
      return;
    }
    say(ctx, (derby ? '⚔ DERBY DAY' : 'MATCH ' + f.n) + '  ·  ' + f.title, 350, 212, 34, derby ? '#ff6b5a' : YELLOW, f.twist ? 520 : 896, { align: 'left', italic: true });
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
    if (derbyDay(vm)) {
      // The night turns red.
      ctx.fillStyle = 'rgba(212,32,42,' + (0.16 + Math.sin(S.t * 2.4) * 0.05) + ')';
      ctx.fillRect(0, 0, FS.W, FS.H);
    }
    shout(ctx, ch.name, 182, 32, 40, 510, { align: 'left' });
    if (vm.saved === false) say(ctx, '⚠ NOT SAVING: closing the page loses it', 182, 68, 22, PINK, 510, { align: 'left', font: SANS });
    else say(ctx, ch.place.toUpperCase() + '  ·  ' + vm.origin.crew + (vm.rules ? '  ·  ' + vm.rules.toUpperCase() + ' CAREER' : ''), 182, 68, 22, bright(vm.origin.kit), 510, { align: 'left' });
    if (!vm.rivalry) rivalPanel(ctx, vm);
    fixtureRow(ctx, vm);
    // A pack or the captain comes first, whatever the chapter.
    if (vm.chapter.own && (vm.stage === 'match' || vm.stage === 'cleared')) ownPanel(ctx, vm);
    else nextPanel(ctx, vm);
  }
  function hubOver(ctx) {
    const vm = S.vm;
    dim(ctx, 0.9);
    if (S.pick === 'notice') {
      panel(ctx, 240, 150, 800, 450, YELLOW);
      shout(ctx, 'HEADS UP', 640, 212, 56, 700);
      wrap(ctx, S.extra.notice, 640, 300, 30, '#ffffff', 720, 4);
    } else if (S.pick === 'coach') {
      panel(ctx, 240, 110, 800, 510, YELLOW);
      shout(ctx, 'WANT A HAND?', 640, 172, 60, 700);
      R().emoji(ctx, '🧢', 330, 300, 84);
      wrap(ctx, vm.fixture.coach.hint, 400, 254, 28, '#ffffff', 600, 4, { align: 'left' });
      say(ctx, 'Same match, same prize. They just press a little less.', 640, 396, 24, GREEN, 740, { font: SANS });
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
      say(ctx, f.goals.got < f.goals.of ? 'Play it again to win the missing ☆' : 'A replay gives no XP. Only bragging.', 640, 420, 24, SOFT, 700, { font: SANS });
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
  // PLAY LIVE (js/crew.js) stands in the bottom row too, left of the coach's word. The two
  // buttons at the ends give it the room.
  const liveHere = () => !!FS.Live && FS.Live.offered();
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
      if (fresh) {
        const same = wanted(t.suggested.gk, t.suggested.out) === wanted(t.gk.id, starters);
        out.push(item('suggested', 372, 628, 412, 80, same ? '✓ BEST CREW ON' : '⚡ SUGGESTED CREW', () => arrange(t.suggested.gk, t.suggested.out.slice()), { off: same, fill: '#1f7a4c', size: 32 }));
      }
      if (!fresh) out.push(item('drop', 372, 628, 180, 80, 'LET GO', () => ask(coming.id), { size: 30, fill: '#6b2a34' }));
      if (fresh) out.push(item('keep', 800, 628, 464, 80, 'START ON THE BENCH', () => send({ a: 'back' }), { size: 34, fill: '#1f7a4c' }));
      else out.push(item('no', 944, 628, 320, 80, 'CANCEL', cancel, { size: 32 }));
    } else {
      const same = wanted(t.suggested.gk, t.suggested.out) === wanted(t.gk.id, starters);
      const live = liveHere();
      out.push(item('suggested', 16, 628, live ? 240 : 340, 80, same ? '✓ BEST CREW ON' : '⚡ SUGGESTED', () => arrange(t.suggested.gk, t.suggested.out.slice()), { off: same, fill: '#1f7a4c', size: live ? 28 : 34 }));
      out.push(main('done', live ? 1030 : 944, 628, live ? 234 : 320, 80, 'DONE', back, { first: !t.bench.length }));
      // What they have won and may wear: one more tap takes it off again.
      (S.vm.emblems || []).slice(0, 1).forEach((q) => {
        out.push(item('emblem', 994, 10, 270, 64, q.name, () => send({ a: 'wear', id: q.worn ? null : q.id }), {
          draw: (ctx, b, hot) => {
            box(ctx, b.x, b.y, b.w, b.h, q.worn ? '#4a3d10' : '#2c2a46', hot ? YELLOW : '#111111', 4);
            FS.CareerEmblem.draw(ctx, q.id, b.x + 38, b.y + 32, 24);
            say(ctx, 'EMBLEM ' + (q.worn ? 'ON ✓' : 'OFF'), b.x + 72, b.y + 33, 28, q.worn ? YELLOW : '#ffffff', b.w - 84, { align: 'left', italic: true });
          },
        }));
      });
    }
    return out;
  }
  function lineupBg(ctx) {
    const t = S.vm.team;
    const fresh = freshId();
    const coming = t.bench.find((c) => c.id === (S.sel || fresh));
    const mid = liveHere() ? 750 : 650; // of the coach's word
    backdrop(ctx);
    title(ctx, coming ? 'WHO MAKES ROOM?' : 'MY CREW', 520);
    if (coming) say(ctx, coming.n + ' is coming on. Tap who sits.', 1264, 44, 28, '#19e6ff', 540, { align: 'right', font: SANS });
    say(ctx, 'BENCH', 18, 442, 22, SOFT, 200, { align: 'left' });
    for (let i = t.bench.length; i < 6; i++) {
      const b = benchBox(i);
      box(ctx, b[0], b[1], b[2], b[3], 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.16)', 2);
      say(ctx, 'EMPTY', b[0] + b[2] / 2, b[1] + b[3] / 2, 22, 'rgba(255,255,255,0.4)', 160);
    }
    if (coming && !fresh) wrap(ctx, 'Keepers swap with keepers.', 748, 655, 22, SOFT, 360, 2);
    else if (!coming && S.vm.tactic) wrap(ctx, S.vm.tactic.icon + ' ' + S.vm.tactic.warn + ' ' + S.vm.tactic.weak, mid, 655, 22, '#ffd7a8', 540, 2);
    else if (!coming) wrap(ctx, t.suggested.why, mid, lines(ctx, t.suggested.why, 22, 540, 2).out.length > 1 ? 655 : 668, 22, SOFT, 540, 2);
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
    // With nothing of yours to show, they went shopping on their own.
    if (s.you) {
      say(ctx, 'YOU SIGNED', 186, 102, 32, GREEN, 320);
      C.front(ctx, s.you, 24, 126, 324, 498, { kit: mine(), edge: GREEN, stats: true, tip: true, t: S.t });
    } else {
      say(ctx, 'WHILE YOU PLAYED', 186, 250, 30, PINK, 320);
      wrap(ctx, rivalName() + ' have been busy. Look out for this one.', 186, 310, 28, '#ffffff', 300, 4);
    }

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
      const jab = s.you ? '"Sure you picked the right one?"' : '"Say hello. You will be seeing a lot of each other."';
      say(ctx, boss.n + ':  ' + jab, 92, 676, 26, '#ffd7a8', 830, { align: 'left', font: SANS });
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
  // Rookie careers: what a match really did for somebody, in short words and their colours.
  // Every level adds a point to every rating by itself. A choice still to make is apart:
  // nothing of it has been gained yet.
  function grown(g) {
    const c = g.card;
    const out = [];
    const up = g.after.level - g.before.level;
    if (up > 0) out.push(['+' + up + ' ALL', GREEN]);
    if (c.pending > 0) out.push(['▲ TRAIN WAITS', '#19e6ff']);
    if (!out.length) {
      const top = Object.keys(c.stats).filter((k) => c.stats[k] >= c.cap);
      if (!c.next) out.push(['MAX LEVEL', YELLOW]);
      else if (top.length) out.push([(C.SHORT[top[0]] || top[0].toUpperCase()) + ' AT TOP', YELLOW]);
      else out.push([c.next - c.xp + ' XP TO GO', SOFT]);
    }
    return out;
  }
  // Those words side by side, centred on x.
  function row(ctx, parts, x, y, size, max) {
    ctx.font = size + 'px ' + LOUD;
    const wide = parts.map((p) => ctx.measureText(p[0]).width);
    const all = wide.reduce((a, b) => a + b, 0) + (parts.length - 1) * 10;
    const k = Math.min(1, max / all);
    let at = x - (all * k) / 2;
    parts.forEach((p, i) => {
      say(ctx, p[0], at, y, size, p[1], wide[i] * k, { align: 'left' });
      at += (wide[i] + 10) * k;
    });
  }
  // One of the four on the full-time screen of a Rookie career: its rank in place of a plain
  // level, and under it what was gained. From top to 544.
  function rookieGain(ctx, o, g, x, top, k, t, i) {
    const K = FS.CareerRank;
    const c = g.card;
    const now = climb(g, k);
    const up = g.up && now.level > g.before.level;
    const tone = K.of(now.level).color;
    box(ctx, x, top, 187, 544 - top, up ? 'rgba(255,230,0,0.18)' : 'rgba(255,255,255,0.06)', up ? YELLOW : tone, up ? 3 : 1.5, 10);
    say(ctx, c.n.toUpperCase(), x + 116, top + 13, 22, '#ffffff', 132);
    person(ctx, c, x + 26, top + 60, 0.54, mine(), up ? 'cheer' : 'idle', t + i);
    say(ctx, o.replay ? 'NO XP' : '+' + g.gained + ' XP', x + 116, top + 39, 26, o.replay ? SOFT : GREEN, 132);
    // A new level pops up big and settles.
    const pop = up ? 1 + Math.max(0, 1 - (t - FILLED * 0.7) / 0.35) * 0.14 : 1;
    ctx.save();
    ctx.translate(x + 93.5, top + 70);
    ctx.scale(pop, pop);
    K.chip(ctx, now.level, 0, 0, { w: 179, h: 24, r: 7, level: true, align: 'center' });
    ctx.restore();
    row(ctx, grown(g), x + 93.5, top + 93, MIN, 177);
    bar(ctx, x + 8, 537, 171, 6, now.f, c.next ? YELLOW : GREEN);
    return up;
  }
  // The middle of the full-time screen: [250, 344, 780, 262].
  V.drawResult = function (ctx, t, o) {
    box(ctx, 250, 344, 780, 262, '#0e0c1c', o.won ? GREEN : RED, 4, 16); // solid: the match's figures are under it
    const feud = o.rivalry;
    say(ctx, o.headline, 266, 369, 32, YELLOW, feud ? 400 : 560, { align: 'left', italic: true });
    if (feud) {
      const step = C.HEAT()[feud.level.n];
      const d = feud.after - feud.before;
      say(ctx, step.icon + ' ' + step.name + (d ? (d > 0 ? ' ▲' : ' ▼') + Math.abs(d) : ''), 790, 369, 24, step.color, 210);
    }
    const hunt = o.scouting;
    const where = hunt || o.kind === 'side' ? 'SCOUTING' : o.kind === 'challenge' ? 'CHALLENGE' : 'RIVAL ' + o.record.w + ' - ' + o.record.l;
    say(ctx, where, 1014, 369, 24, hunt ? '#19e6ff' : SOFT, feud ? 110 : 170, { align: 'right' });
    // What they said takes a second row only when it needs one. Somebody you passed over
    // who has just decided it speaks in place of their captain.
    const passed = o.show && o.show.passed;
    const spoke = passed && passed.cue && passed.cue.line ? passed.card.n + ': "' + passed.cue.line + '"' : '';
    const quote = lines(ctx, spoke || (o.scouting ? o.scouting.star : o.opponent.captain).n + ': "' + o.line + '"', 22, 748, 2);
    quote.out.forEach((row, i) => say(ctx, row, 266, 397 + i * 23, quote.size, o.won ? '#ffffff' : '#ffd7a8', 748, { align: 'left', font: SANS }));
    const top = quote.out.length > 1 ? 434 : 418;
    const k = fillAt(t);
    let ups = false;
    o.gains.forEach((g, i) => {
      const x = 260 + i * 191;
      const c = g.card;
      if (c.rookie) {
        // Somebody who asked for less movement sees where the bars end up at once.
        if (rookieGain(ctx, o, g, x, top, FS.PowerArt.silent() ? 1 : k, t, i)) ups = true;
        return;
      }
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
    const star = feud && feud.signed ? ['✍ ' + feud.signed.n.toUpperCase() + ' JOINS YOU!'] : [];
    const got = star.concat(o.rewards.map((r) => r.icon + ' ' + r.name), o.goals.filter((g) => g.fresh).map((g) => '✓ ' + g.text));
    const more = got.length > 2 ? '  +' + (got.length - 2) + ' more' : '';
    const earned = got.length ? got.slice(0, 2).join('    ') + more : '';
    const potm = o.potm ? '★ PLAYER OF THE MATCH: ' + o.potm.name.toUpperCase() + (o.potm.you ? '' : ' (THEIRS)') : '';
    // They signed somebody of their own while you played.
    const theirs = feud && feud.theirs ? 'YOUR RIVAL SIGNED ' + feud.theirs.n.toUpperCase() + '!' : '';
    if (hunt) {
      // What the match was played for comes first.
      const news = hunt.signed ? '✍ ' + hunt.star.n.toUpperCase() + ' SIGNS FOR YOU!' : (hunt.met ? '✓ ' : '✗ ') + hunt.text;
      say(ctx, news, 640, 567, 26, hunt.signed || hunt.met ? GREEN : PINK, 748);
      say(ctx, theirs || (hunt.signed ? hunt.text : earned || potm), 640, 592, MIN, theirs ? PINK : SOFT, 748, { font: SANS });
      return;
    }
    say(ctx, earned || (o.replay ? 'A replay is for fun: no XP.' : o.won ? 'Nothing extra this time.' : 'Even losing counts: everybody learned something.'), 640, 568, 22, got.length ? GREEN : SOFT, 748, { font: SANS });
    // What the two of you will remember goes before who played best.
    const tags = feud ? feud.tags.slice(0, 3).map((q) => q.icon + ' ' + q.text).join('    ') : '';
    if (theirs) say(ctx, theirs, 640, 592, 22, PINK, 748);
    else if (tags) say(ctx, tags, 640, 592, 22, '#ffa23a', 748);
    else if (potm) say(ctx, potm, 640, 592, 22, o.potm.you ? YELLOW : PINK, 748);
  };

  // ---------------------------------------------------------------- captain
  const shelfBox = (i) => [356 + (i % 3) * 304, 168 + Math.floor(i / 3) * 222, 292, 210];
  // Legends won in chapters come first on the shelf, then the player's own six.
  const wonCount = () => ((S.vm.captain && S.vm.captain.offers) || []).length;
  const shelfPages = () => Math.max(1, Math.ceil((S.extra.shelf || []).length / 6));
  const shelfPage = () => S.page % shelfPages();
  function shelfTile(ctx, c, it, hot, won) {
    C.tile(ctx, c, it.x, it.y, it.w, it.h, { kit: mine(), hot, t: S.t });
    if (!won) return;
    box(ctx, it.x + it.w - 74, it.y + 48, 66, 32, YELLOW, '#111111', 2, 8);
    say(ctx, 'WON', it.x + it.w - 41, it.y + 65, MIN, '#111111', 60);
  }
  function captainItems() {
    const now = S.vm.team.captain;
    const shelf = S.extra.shelf || [];
    const act = (how, i) => () => send(i === undefined ? { a: 'captain', how } : { a: 'captain', how, i });
    const out = [backItem()];
    const from = shelfPage() * 6;
    shelf.slice(from, from + 6).forEach((c, k) => {
      const b = shelfBox(k);
      const i = from + k; // the place in the whole list
      out.push(item('shelf:' + i, b[0], b[1], b[2], b[3], c.n, act('shelf', i), { first: k === 0, draw: (ctx, it, hot) => shelfTile(ctx, c, it, hot, i < wonCount()) }));
    });
    const n = shelfPages();
    if (n > 1) out.push(item('more', 1034, 628, 230, 80, 'MORE ' + (shelfPage() + 1) + '/' + n + ' ▶', () => ((S.page = (shelfPage() + 1) % n), moved('more', 'menu'))));
    out.push(item('stay', 16, 628, 324, 80, 'KEEP ' + now.n.toUpperCase(), act('stay'), { size: 30, fill: '#1f7a4c' }));
    out.push(main('create', 356, 628, n > 1 ? 662 : 908, 80, '✚ MAKE A NEW LEGEND', act('create'), { first: !shelf.length }));
    return out;
  }
  function captainBg(ctx) {
    const now = S.vm.team.captain;
    const shelf = S.extra.shelf || [];
    backdrop(ctx);
    title(ctx, 'PICK YOUR CAPTAIN', 700);
    say(ctx, 'Your new captain keeps level ' + now.level, 1264, 44, 26, '#ffffff', 440, { align: 'right', font: SANS });
    say(ctx, 'CAPTAIN NOW', 178, 126, 26, GREEN, 300);
    C.front(ctx, now, 16, 148, 324, 462, { kit: mine(), edge: GREEN, stats: true, t: S.t });
    say(ctx, shelf.length - wonCount() >= 6 ? 'SHELF FULL: PICK ONE, OR STAY' : wonCount() ? 'WON ON THE ROAD, AND YOUR SHELF' : 'YOUR SHELF', 810, 126, 26, SOFT, 880);
    if (!shelf.length) {
      panel(ctx, 356, 168, 908, 432);
      say(ctx, '?', 810, 300, 110, SOFT, 200, { italic: true });
      wrap(ctx, 'No Legends on your shelf yet. Make one, or stay with ' + now.n + '.', 810, 430, 30, '#ffffff', 640, 3);
      return;
    }
    for (let i = shelf.length; i < 6 && shelfPages() === 1; i++) {
      const b = shelfBox(i);
      box(ctx, b[0], b[1], b[2], b[3], 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.16)', 2);
      say(ctx, 'EMPTY', b[0] + b[2] / 2, b[1] + b[3] / 2, 22, 'rgba(255,255,255,0.4)', 200);
    }
  }

  // ---------------------------------------------------------------- summary
    const teamBox = (i) => [384 + i * 220, 356, 208, 246];
  function summaryItems() {
    const s = S.vm.summary;
    const card = (id, c, b, o) => item(id, b[0], b[1], b[2], b[3], c.n, open(c.key), { draw: (ctx, it, hot) => C.front(ctx, c, it.x, it.y, it.w, it.h, Object.assign({ kit: mine(), hot, t: S.t }, o)) });
    const out = [item('back', 16, 628, 320, 80, 'DONE', back, { size: 32 }), s.replay
      ? main('replay', 894, 628, 370, 80, '▶ ' + s.replay.label, () => send(s.replay.fx ? { a: 'replay', fx: s.replay.fx } : { a: 'replay', e: s.replay.e, leg: s.replay.leg }), { size: 30 })
      : main('visit', 894, 628, 370, 80, '▶ VISIT ' + S.vm.chapter.place.toUpperCase(), () => send({ a: 'play' }), { size: 30 })];
    const left = starsLeft(s);
    if (left) {
      // A chapter with a place of its own goes back to it, a told one to its matches.
      const more = () => send({ a: S.vm.chapter.own ? 'play' : 'back' });
      out.push(item('stars', 352, 628, 526, 80, toGet(left), more, { draw: (ctx, b, hot) => two(ctx, b, hot, '★ ' + s.stars.got + ' / ' + s.stars.max + ' STARS', 'Go and get the last ' + (left === 1 ? 'one' : left) + '! ▶', YELLOW) }));
    }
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
    if (s.played !== null) say(ctx, s.played + ' matches played, ' + s.won + ' won', 872, 270, 28, YELLOW, 700, { font: SANS });
    say(ctx, 'YOUR CHAMPIONS', 816, 326, 26, SOFT, 700);
    if (s.stars && !starsLeft(s)) say(ctx, '★ ALL ' + s.stars.max + ' STARS! ★', 615, 668, 36, YELLOW, 500, { italic: true });
  }
  // Over the cards, so it is not in their way.
  const summaryTop = (ctx) => confetti(ctx, S.t);

  // ---------------------------------------------------------------- the screens
  Object.assign(SCREENS, {
    hub: { items: hubItems, bg: hubBg, over: hubOver },
    lineup: {
      items: lineupItems,
      bg: lineupBg,
      over: lineupOver,
      back: () => (S.sel && !freshId() && !S.extra.fresh ? cancel() : send({ a: 'back' })),
    },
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
    K.fit();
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
    const sc = SCREENS[S.screen];
    if (sc.busy && sc.busy()) sc.skip();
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
    const sc = SCREENS[S.screen];
    if (sc.sounds) sc.sounds(beat);
    else if (S.screen === 'news') beat('slam', 0.6, 'boom');
    else if (S.screen === 'train') beat('level', 0.15, S.extra.choice && S.extra.choice.kind === 'mastery' ? 'full' : 'star');
    else if (S.screen === 'summary') beat('cup', 0.2, 'full');
  }

  V.step = function (M, dt) {
    if (!SCREENS[S.screen]) return;
    S.t += dt;
    sounds();
    if (SCREENS[S.screen].tick) SCREENS[S.screen].tick();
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
    const sc = SCREENS[S.screen];
    if (sc.busy && sc.busy()) {
      if (M.ok && !early()) sc.skip();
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
  // fit: js/careerrivalry.js keeps its typing boxes over the canvas with it.
  // FILLED, climb, grown and row: js/careerreport.js fills the same bars, in the same words.
  const K = (V.kit = { fit() {}, FILL, FILLED, fillAt, climb, grown, row, S, SCREENS, item, main, backItem, send, moved, cancel, ask, open, mine, rivalName, rays, confetti, backdrop, dim, title, bright, scoreOf, contested, hintFor });
  Object.assign(SCREENS, FS.CareerAlbum.screens(V.kit));
  FS.CareerView = V;
})();
