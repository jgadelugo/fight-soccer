'use strict';
// Fight Soccer — the Legend Tour screens: map, event, paper and champion.
// docs/legends/legend-tour.md. It draws what it is given and turns taps and keys
// into actions. Nothing else.
(function () {
  const FS = window.FS;

  const S = {
    screen: '',
    vm: null,
    extra: {},
    t: 0,
    since: 0, // when what is on show came up: presses that early are ignored
    focus: '',
    keys: false,
    sent: false, // an action has gone, and nobody has answered yet
  };
  const V = {};
  V.on = () => {};
  V.screen = '';

  const A = () => FS.TourArt;
  const C = () => FS.TourArt.C;
  const sfx = (n) => FS.Audio && FS.Audio.sfx(n);

  V.open = function (screen, vm, extra) {
    V.screen = S.screen = screen;
    S.vm = vm || null;
    S.extra = extra || {};
    S.t = 0;
    S.since = 0;
    S.focus = '';
    S.sent = false;
  };
  V.refresh = function (vm, extra) {
    S.vm = vm || S.vm;
    if (extra) S.extra = extra;
    S.since = S.t;
    S.sent = false;
  };

  // ---------------------------------------------------------------- the view model, safely
  const events = () => (S.vm && S.vm.events) || [];
  const you = () => (S.vm && S.vm.you) || {};
  const myKit = () => (you().origin && you().origin.kit) || FS.TEAMS[0];
  const current = () => events().find((x) => x.e === S.extra.e) || events().find((x) => x.state === 'next') || events()[0] || null;
  const outcome = () => S.extra.outcome || null;
  const career = () => (S.vm && S.vm.career) || null;
  const upper = (s) => String(s || '').toUpperCase();
  const scoreOf = (r) => (r && r.score ? r.score[0] + ' - ' + r.score[1] + (r.pens ? '  (PENS ' + r.pens[0] + '-' + r.pens[1] + ')' : '') : '');

  // ---------------------------------------------------------------- buttons
  const item = (id, x, y, w, h, label, act, o) => Object.assign({ id, x, y, w, h, label, act }, o);
  const main = (id, x, y, w, h, label, act, o) => item(id, x, y, w, h, label, act, Object.assign({ first: true, fill: '#ffe600', fg: '#140a24', size: 36 }, o));
  const toMap = () => item('back', 20, 14, 160, 62, '◀ MAP', () => send({ a: 'map' }), { size: 26 });
  const crewButton = () => item('crew', 1094, 14, 166, 62, 'MY CREW', () => send({ a: 'crew' }), { size: 28 });
  function send(a) {
    S.sent = true;
    sfx(a.a === 'back' || a.a === 'map' ? 'back' : 'ok');
    V.on(a);
  }
  function paint(ctx, b) {
    if (b.draw) return b.draw(ctx, b);
    const a = A();
    a.box(ctx, b.x + 4, b.y + 5, b.w, b.h, 'rgba(8,2,18,0.55)');
    a.box(ctx, b.x, b.y, b.w, b.h, b.fill || '#3d2a66', C().ink, 4);
    a.say(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 28, b.fg || '#ffffff', b.w - 20, { italic: true });
  }

  // ---------------------------------------------------------------- map
  const CARD = { y: 180, w: 236, h: 372, x: (i) => 26 + i * 248 };
  function stopCard(ctx, b, ev) {
    const a = A();
    const next = ev.state === 'next';
    const locked = ev.state === 'locked';
    const cx = b.x + b.w / 2;
    a.box(ctx, b.x + 5, b.y + 8, b.w, b.h, 'rgba(8,2,18,0.55)');
    a.box(ctx, b.x, b.y, b.w, b.h, next ? '#4a2f86' : locked ? '#241a3d' : '#2f2455', next ? C().yellow : C().ink, next ? 6 : 4);
    a.say(ctx, 'STOP ' + ev.n, cx, b.y + 24, 22, C().soft, b.w - 20);
    a.wrap(ctx, ev.title, cx, b.y + 66, 28, '#ffffff', b.w - 18, 2, { font: undefined, italic: true, mid: true });
    a.person(ctx, ev.foe && ev.foe.captain, cx, b.y + 214, 1.35, ev.foe && ev.foe.kit, next ? 'guard' : 'idle', S.t + ev.n, { shade: locked });
    a.say(ctx, locked ? '???' : upper(ev.foe && ev.foe.name), cx, b.y + 238, 22, C().cream, b.w - 16);
    (ev.stars || []).forEach((s, i) => a.star(ctx, cx - 40 + i * 40, b.y + 272, 15, s.got));
    // the one-time bonus
    const got = ev.bonus && ev.bonus.got;
    a.box(ctx, b.x + 10, b.y + 296, b.w - 20, 30, got ? '#175c3c' : '#5a3d0e', null, 0, 8);
    a.say(ctx, got ? '✓ BONUS IS YOURS' : 'BONUS WAITS', cx, b.y + 312, 20, got ? C().green : C().gold, b.w - 30);
    const state = next ? (ev.retry ? '▶ TRY AGAIN' : '▶ UP NEXT') : locked ? '🔒 LATER' : (ev.won ? 'WON ' : 'LOST ') + scoreOf(ev.best);
    a.say(ctx, state, cx, b.y + 348, 24, next ? C().yellow : locked ? '#a99cc8' : ev.won ? C().green : C().red, b.w - 18, { italic: true });
  }
  // The prize, shown from the very first day.
  function prizes(ctx) {
    const a = A();
    const have = S.vm.stage === 'cleared';
    a.box(ctx, 26, 572, 1228, 130, C().plate, C().gold, 4);
    a.emblem(ctx, 92, 636, 1.05, !have);
    a.cup(ctx, 196, 688, 1.05, !have);
    a.say(ctx, have ? 'THE TOUR CUP AND THE EMBLEM ARE YOURS' : 'WIN THE FINAL: THE TOUR CUP AND AN EMBLEM TO WEAR', 262, 606, 32, have ? C().green : C().gold, 660, { align: 'left', italic: true });
    a.say(ctx, have ? 'Play any stop again for the stars you missed.' : 'Lose a stop and you still move on. Only the final must be won.', 262, 646, 22, C().cream, 660, { align: 'left', font: a.SANS });
    a.say(ctx, 'Five stops, five crews, five one-time bonuses.', 262, 678, 20, C().soft, 660, { align: 'left', font: a.SANS });
    const stars = S.vm.stars || { got: 0, max: 15 };
    a.say(ctx, S.vm.at + ' OF ' + events().length + ' STOPS', 1100, 614, 36, '#ffffff', 280, { italic: true });
    a.star(ctx, 1046, 664, 20, true);
    a.say(ctx, stars.got + ' / ' + stars.max, 1116, 665, 32, '#ffffff', 130, { italic: true });
  }
  function mapItems() {
    const vm = S.vm;
    const out = [item('back', 20, 14, 160, 62, '◀ BACK', () => send({ a: 'back' }), { size: 26 }), crewButton()];
    const cleared = vm.stage === 'cleared';
    const c = career();
    if (cleared) out.push(main('champion', 954, 96, 306, 64, '🏆 CHAMPIONS', () => send({ a: 'champion' }), { size: 30 }));
    if (c) {
      const rec = (vm.rival && vm.rival.record) || { w: 0, l: 0 };
      out.push(item('rivalry', 26, 96, 320, 64, (c.challenge ? '⚔ CHALLENGE  ' : 'RIVALRY  ') + rec.w + ' - ' + rec.l, () => send({ a: 'rivalry' }), { size: 28, fill: c.challenge ? '#7a1c32' : '#20453c' }));
      if (c.packs > 0) out.push(item('packs', 360, 96, 190, 64, '🎁 PACKS ' + c.packs, () => send({ a: 'packs' }), { size: 28, fill: '#7a3ff2' }));
      if (c.training > 0) out.push(item('train', 564, 96, 190, 64, '💪 TRAIN ' + c.training, () => send({ a: 'train' }), { size: 28, fill: '#14784a' }));
      if (cleared && c.next) out.push(item('next', 768, 96, 172, 64, upper(c.next.place) + ' ▶', () => send({ a: 'travel', id: c.next.id }), { size: 24, fill: '#1f7a4c' }));
    }
    events().forEach((ev, i) => {
      out.push(item('stop:' + ev.e, CARD.x(i), CARD.y, CARD.w, CARD.h, ev.title, () => send({ a: 'open', e: ev.e }), { first: !cleared && ev.state === 'next', draw: (ctx, b) => stopCard(ctx, b, ev) }));
    });
    return out;
  }
  function mapBg(ctx) {
    const a = A();
    const ev = current();
    a.backdrop(ctx, ev ? ev.venue : 'rio', 0.7);
    a.lights(ctx, S.t);
    a.box(ctx, 340, 12, 600, 66, C().plate, C().gold, 4);
    a.say(ctx, 'THE LEGEND TOUR', 640, 46, 44, C().yellow, 560, { italic: true });
    if (!career()) a.say(ctx, 'Five stops. One cup.', 640, 128, 26, C().cream, 500, { font: a.SANS });
    // the road between the stops
    ctx.fillStyle = C().gold;
    for (let x = 40; x < 1240; x += 24) ctx.fillRect(x, 558, 12, 5);
    prizes(ctx);
    if (S.vm.saved === false) a.say(ctx, 'This device cannot save: keep the game open.', 640, 168, 20, '#ffb0a0', 1000, { font: a.SANS });
  }

  // ---------------------------------------------------------------- one stop
  function eventItems() {
    const ev = current();
    const out = [toMap()];
    if (!ev) return out;
    out.push(crewButton());
    if (ev.state !== 'locked') {
      const label = ev.state === 'done' ? '▶ PLAY AGAIN' : ev.retry ? '▶ TRY AGAIN' : '▶ PLAY';
      out.push(main('play', 924, 620, 332, 86, label, () => send({ a: 'play', e: ev.e }), { size: 40 }));
    }
    return out;
  }
  function eventBg(ctx) {
    const a = A();
    const ev = current();
    if (!ev) return;
    const locked = ev.state === 'locked';
    const foe = ev.foe || {};
    a.backdrop(ctx, ev.venue, 0.72);
    a.box(ctx, 196, 12, 882, 66, C().plate, C().gold, 4);
    a.say(ctx, ev.title, 637, 36, 34, C().yellow, 840, { italic: true });
    a.say(ctx, 'STOP ' + ev.n + ' OF ' + events().length + '  ·  ' + ev.twist, 637, 64, 20, C().cream, 840, { font: a.SANS });
    // their four
    a.box(ctx, 24, 90, 420, 516, C().plate, C().ink, 4);
    a.say(ctx, locked ? '? ? ?' : upper(foe.name), 234, 122, 40, C().red, 396, { italic: true });
    a.say(ctx, locked ? 'Finish the stops before this one.' : foe.nick, 234, 160, 22, C().soft, 396);
    const cap = foe.captain;
    const others = (foe.team || []).filter((f) => f && cap && f.id !== cap.id).slice(0, 3);
    others.forEach((f, i) => {
      const x = 96 + i * 138;
      a.person(ctx, f, x, 326, 1.2, foe.kit, 'idle', S.t + i, { shade: locked, flip: i > 1 });
      a.say(ctx, locked ? '???' : upper(f.n), x, 348, 20, C().cream, 130);
    });
    a.person(ctx, cap, 234, 546, 1.85, foe.kit, 'guard', S.t, { shade: locked });
    a.say(ctx, locked ? 'WHO IS IT?' : upper(cap && cap.n), 234, 578, 26, '#ffffff', 396, { italic: true });
    // the trick and the way through
    a.box(ctx, 464, 90, 792, 154, C().plate, C().red, 4);
    a.say(ctx, ev.plan ? 'THEY HAVE A PLAN' : 'THEIR TRICK', 486, 114, 24, C().red, 740, { align: 'left', italic: true });
    a.wrap(ctx, ev.trick, 486, 146, 26, '#ffffff', 748, 1, { align: 'left' });
    a.say(ctx, 'HOW TO BEAT IT', 486, 186, 24, C().green, 740, { align: 'left', italic: true });
    a.wrap(ctx, ev.beat, 486, 218, 26, '#ffffff', 748, 1, { align: 'left' });
    // the stars
    a.box(ctx, 464, 256, 792, 150, C().plate, C().ink, 4);
    a.say(ctx, 'THREE STARS', 486, 280, 24, C().yellow, 300, { align: 'left', italic: true });
    if (ev.best) a.say(ctx, 'BEST: ' + (ev.won ? 'WON ' : 'LOST ') + scoreOf(ev.best), 1236, 280, 22, ev.won ? C().green : C().red, 420, { align: 'right' });
    (ev.stars || []).slice(0, 3).forEach((s, i) => {
      const y = 316 + i * 32;
      a.star(ctx, 500, y, 13, s.got);
      a.say(ctx, s.text, 524, y + 1, 22, s.got ? '#fff2b0' : '#ffffff', 700, { align: 'left', font: a.SANS });
    });
    // the one-time bonus, told before anybody kicks off
    const got = ev.bonus.got;
    a.box(ctx, 464, 418, 792, 112, got ? '#163f2e' : '#4a320c', got ? C().green : C().gold, 4);
    a.say(ctx, got ? '✓ FIRST TIME BONUS: ALREADY YOURS' : ev.n === events().length ? 'BONUS FOR WINNING, GIVEN ONCE' : 'BONUS FOR FINISHING, GIVEN ONCE. WIN OR LOSE!', 486, 442, 22, got ? C().green : C().gold, 748, { align: 'left', italic: true });
    a.wrap(ctx, ev.bonus.text, 486, 474, 26, '#ffffff', 748, 1, { align: 'left' });
    a.say(ctx, got ? 'A replay still gives some match XP, but no bonus.' : 'Your match XP comes on top, the same as always.', 486, 508, 20, C().soft, 748, { align: 'left', font: a.SANS });
    // what this is about, or the help
    if (ev.help) {
      a.box(ctx, 464, 540, 792, 68, '#163f2e', C().green, 4);
      a.wrap(ctx, ev.help, 860, 574, 22, C().green, 760, 2, { mid: true });
    } else a.wrap(ctx, ev.blurb, 860, 574, 22, C().cream, 780, 2, { mid: true });
    a.box(ctx, 24, 620, 884, 86, '#ffffff', C().ink, 4, 18);
    if (locked) a.say(ctx, 'Nobody is telling yet.', 466, 664, 24, C().ink, 850, { font: a.SANS });
    else {
      a.say(ctx, upper(cap && cap.n) + ':', 46, 642, 22, '#a01c2c', 400, { align: 'left', italic: true });
      a.wrap(ctx, ev.line, 46, 678, 24, C().ink, 840, 1, { align: 'left' });
    }
  }

  // ---------------------------------------------------------------- after the match
  const paperItems = () => [main('next', 440, 636, 400, 70, 'CONTINUE ▶', () => send({ a: 'next' }), { size: 36 })];
  // The match's own XP, and the Tour bonus on top, for each who played.
  const split = (g) => {
    const bonus = (g.parts || []).filter((p) => p.text === 'Reward').reduce((n, p) => n + p.n, 0);
    return { match: g.gained - bonus, bonus };
  };
  function paperBg(ctx) {
    const a = A();
    const o = outcome();
    a.backdrop(ctx, o ? o.venue : 'rio', 0.8);
    if (!o) return;
    const news = o.news || {};
    a.say(ctx, news.title || (o.won ? 'YOU WON' : 'YOU LOST'), 640, 52, 52, C().yellow, 1220, { italic: true });
    a.say(ctx, news.sub || '', 640, 98, 24, C().cream, 1200, { font: a.SANS });
    a.box(ctx, 340, 118, 600, 56, o.won ? '#175c3c' : '#7a1c32', C().ink, 4);
    a.say(ctx, (o.won ? 'WON  ' : 'LOST  ') + scoreOf(o) + (o.replay ? '  · REPLAY' : ''), 640, 147, 34, '#ffffff', 570, { italic: true });
    // XP
    a.box(ctx, 24, 188, 612, 256, C().plate, C().ink, 4);
    a.say(ctx, 'XP', 46, 214, 26, C().yellow, 200, { align: 'left', italic: true });
    a.say(ctx, 'MATCH', 420, 214, 22, C().soft, 110, { align: 'right' });
    a.say(ctx, 'BONUS', 516, 214, 22, C().gold, 90, { align: 'right' });
    a.say(ctx, 'RANK', 614, 214, 22, C().soft, 90, { align: 'right' });
    (o.gains || []).slice(0, 4).forEach((g, i) => {
      const y = 258 + i * 48;
      const q = split(g);
      a.say(ctx, upper(g.card && g.card.n), 46, y, 26, '#ffffff', 280, { align: 'left' });
      a.say(ctx, '+' + q.match, 420, y, 26, '#ffffff', 100, { align: 'right' });
      a.say(ctx, q.bonus ? '+' + q.bonus : '-', 516, y, 26, q.bonus ? C().gold : '#a99cc8', 90, { align: 'right' });
      a.say(ctx, String((g.after && g.after.level) || '') + (g.up ? ' ▲' : ''), 614, y, 26, g.up ? C().green : C().soft, 80, { align: 'right' });
    });
    // the stars
    a.box(ctx, 652, 188, 604, 112, C().plate, C().ink, 4);
    (o.stars || []).slice(0, 3).forEach((s, i) => {
      const y = 212 + i * 32;
      a.star(ctx, 684, y, 13, s.got);
      a.say(ctx, s.text, 708, y + 1, 22, s.got ? '#fff2b0' : '#ffffff', 440, { align: 'left', font: a.SANS });
      if (s.got && !s.had) a.say(ctx, 'NEW!', 1236, y + 1, 22, C().green, 70, { align: 'right', italic: true });
    });
    // what was won: all of it
    const won = o.rewards || [];
    a.box(ctx, 652, 312, 604, 132, C().plate, C().gold, 4);
    if (!won.length) a.say(ctx, o.replay ? 'A replay: no bonus this time.' : 'No prize today.', 954, 378, 22, C().soft, 560, { font: a.SANS });
    won.slice(0, 4).forEach((w, i) => {
      const two = won.length > 2;
      const x = 670 + (two ? (i % 2) * 292 : 0);
      const y = two ? 344 + Math.floor(i / 2) * 62 : 344 + i * 62;
      const wide = two ? 280 : 570;
      a.say(ctx, (w.icon || '★') + ' ' + upper(w.name), x, y, 24, C().gold, wide, { align: 'left' });
      a.say(ctx, w.text || '', x, y + 28, 20, '#ffffff', wide, { align: 'left', font: a.SANS });
    });
    // you, what was said, and them
    const foe = o.foe || {};
    a.person(ctx, you().captain, 110, 604, 1.45, myKit(), o.won ? 'cheer' : 'down', S.t);
    a.person(ctx, foe.captain, 1170, 604, 1.45, foe.kit, o.won ? 'idle' : 'cheer', S.t + 1, { flip: true });
    a.box(ctx, 200, 472, 880, 130, '#ffffff', C().ink, 4, 18);
    a.say(ctx, upper(foe.captain && foe.captain.n) + ':', 640, 506, 24, '#a01c2c', 840, { italic: true });
    a.wrap(ctx, o.line, 640, 556, 28, C().ink, 840, 2, { mid: true });
  }

  // ---------------------------------------------------------------- champions
  const championItems = () => [main('map', 440, 628, 400, 74, 'TO THE MAP ▶', () => send({ a: 'map' }), { size: 36 })];
  function championBg(ctx) {
    const a = A();
    const ch = S.vm.champion;
    a.backdrop(ctx, 'par', 0.65);
    a.lights(ctx, S.t);
    if (!ch) {
      a.cup(ctx, 640, 420, 2.4, true);
      a.wrap(ctx, 'No champions yet. Win the Legend Final!', 640, 500, 34, '#ffffff', 900, 2, { mid: true });
      return;
    }
    // confetti
    const cols = [C().gold, C().green, '#ff7ad9', '#7fe9ff', C().cream];
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect((i * 197) % FS.W, ((i * 83 + S.t * (60 + (i % 7) * 20)) % (FS.H + 40)) - 20, 9, 14);
    }
    a.say(ctx, 'LEGENDS OF THE TOUR!', 640, 62, 64, C().yellow, 1200, { italic: true });
    a.say(ctx, ch.news && ch.news.sub, 640, 116, 24, C().cream, 1100, { font: a.SANS });
    a.cup(ctx, 640, 396, 2.4);
    a.emblem(ctx, 1110, 260, 1.7);
    a.say(ctx, 'YOUR NEW EMBLEM', 1110, 380, 26, C().gold, 300, { italic: true });
    (you().team || []).slice(0, 4).forEach((f, i) => a.person(ctx, f, [130, 280, 430, 860][i], 400, 1.7, myKit(), 'cheer', S.t + i, { flip: i === 3 }));
    a.box(ctx, 240, 430, 800, 180, C().plate, C().gold, 4);
    const rec = ch.record || { w: 0, l: 0 };
    a.say(ctx, 'MATCHES ' + ch.played + '   ·   WON ' + ch.won, 640, 468, 34, '#ffffff', 760, { italic: true });
    a.say(ctx, 'STARS ' + ch.stars.got + ' OF ' + ch.stars.max, 640, 520, 34, C().gold, 760, { italic: true });
    a.say(ctx, 'RIVALRY ' + rec.w + ' - ' + rec.l, 640, 572, 30, C().cream, 760, { italic: true });
  }

  // ---------------------------------------------------------------- the screens
  const SCREENS = {
    map: { items: mapItems, bg: mapBg },
    event: { items: eventItems, bg: eventBg },
    paper: { items: paperItems, bg: paperBg },
    champion: { items: championItems, bg: championBg },
  };
  const ready = () => SCREENS[S.screen] && S.vm;
  const list = () => (ready() ? SCREENS[S.screen].items() : []);
  const focused = (items) => items.find((b) => b.id === S.focus) || items.find((b) => b.first) || items.find((b) => b.id !== 'back') || items[0];
  // For the checks. on: Enter presses this one.
  V.items = () => {
    const items = list();
    const f = focused(items);
    return items.map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, label: b.label, off: false, on: b === f }));
  };

  V.draw = function (ctx) {
    if (!ready()) return;
    const items = list();
    const f = focused(items);
    ctx.save();
    SCREENS[S.screen].bg(ctx);
    for (const b of items) paint(ctx, b);
    if (S.keys && !(FS.Touch && FS.Touch.on) && f) {
      A().box(ctx, f.x - 7, f.y - 7, f.w + 14, f.h + 14, null, C().ink, 9, 19);
      A().box(ctx, f.x - 7, f.y - 7, f.w + 14, f.h + 14, null, Math.floor(S.t * 5) % 2 ? '#ffffff' : '#19e6ff', 5, 19);
    }
    ctx.restore();
  };

  // The end of the match, over the full-time screen: [250, 344, 780, 262].
  V.drawResult = function (ctx, t, o) {
    if (!o) return;
    const a = A();
    ctx.save();
    a.box(ctx, 250, 344, 780, 262, '#1c0c34', o.won ? C().green : C().red, 5, 16);
    const news = o.news || {};
    a.say(ctx, news.title || (o.won ? 'YOU WON' : 'YOU LOST'), 640, 374, 36, C().yellow, 740, { italic: true });
    a.say(ctx, news.sub || '', 640, 412, 20, C().cream, 750, { font: a.SANS });
    (o.stars || []).slice(0, 3).forEach((s, i) => {
      const x = 390 + i * 250;
      a.star(ctx, x, 450, 22, s.got);
      a.wrap(ctx, s.text, x, 496, 20, s.got ? '#ffffff' : '#b0a4cc', 236, 2, { mid: true });
    });
    const won = o.rewards || [];
    a.say(ctx, won.length ? 'YOU GOT: ' + won.map((w) => w.name).join('  ·  ') : o.replay ? 'A replay: no bonus.' : 'No prize today.', 640, 570, 24, won.length ? C().gold : C().soft, 740, { italic: true });
    ctx.restore();
  };

  // ---------------------------------------------------------------- input
  const early = () => S.t - S.since < 0.25;
  V.tap = function (x, y) {
    if (!ready() || S.sent || early()) return;
    S.keys = false;
    const items = list();
    for (let i = items.length - 1; i >= 0; i--) {
      const b = items[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        S.focus = b.id;
        return b.act();
      }
    }
  };
  function back() {
    if (S.screen === 'paper') return send({ a: 'next' });
    send({ a: S.screen === 'map' ? 'back' : 'map' });
  }
  // The nearest item in that direction, counting sideways distance double.
  function toward(items, from, dx, dy) {
    let best = null;
    let score = 1e9;
    for (const b of items) {
      if (b === from) continue;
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
    if (!ready()) return;
    S.t += dt;
    if (S.sent) return;
    const dx = M.right ? 1 : M.left ? -1 : 0;
    const dy = M.down ? 1 : M.up ? -1 : 0;
    if (!dx && !dy && !M.ok && !M.back) return;
    const first = !S.keys;
    S.keys = true;
    if (early()) return;
    if (M.back) return back();
    const items = list();
    const f = focused(items);
    if (!f) return;
    S.focus = f.id;
    if (M.ok) return f.act();
    if (first) return; // the first arrow only shows where you are
    const to = toward(items, f, dx, dy);
    if (to) {
      S.focus = to.id;
      sfx('menu');
    }
  };

  FS.TourView = V;
})();
