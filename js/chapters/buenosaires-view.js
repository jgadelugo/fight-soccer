'use strict';
// Road to Legend, chapter 2: the Buenos Aires screens. docs/legends/buenos-aires.md
// It draws what it is given and turns taps and keys into actions. Nothing else.
(function () {
  const FS = window.FS;
  const PAPER_DONE = 2.6; // the front page has finished being dramatic
  const POS = { gk: ['KEEPER', '#ffb703'], def: ['DEFENDER', '#5cc8ff'], fwd: ['FORWARD', '#ff6b5a'] };
  const RATING = { spd: 'SPD', sho: 'SHO', pas: 'PAS', skl: 'SKL', str: 'STR', ref: 'REF', div: 'DIV', thr: 'THR' };
  // The map's shopfronts, in the order of the events. The eighth is Big Moo's.
  const STOPS = [[26, 515], [146, 334], [286, 515], [406, 334], [546, 515], [640, 334], [774, 515]];
  const MOO_BOX = [962, 150, 298, 520];

  const S = {
    screen: '',
    vm: null,
    extra: {},
    t: 0, // seconds on this screen
    since: 0, // when what is on show came up: presses that early are ignored
    focus: '',
    keys: false,
    sent: false, // an action has gone, and nobody has answered yet
    ask: null, // the signing or walking away that waits for a second yes
    line: 0, // which speech bubble
    page: 0, // champion: party, numbers, Paris
    pageT: 0,
    heard: {},
  };

  const R = () => FS.Render;
  const A = () => FS.BueArt;
  const C = () => FS.BueArt.C;
  const sfx = (n) => FS.Audio && FS.Audio.sfx(n);
  const V = {};
  V.on = () => {};
  V.screen = '';

  // ---------------------------------------------------------------- showing
  function fresh() {
    S.since = S.t;
    S.sent = false;
    S.ask = null;
  }
  V.open = function (screen, vm, extra) {
    V.screen = S.screen = screen;
    S.vm = vm || null;
    S.extra = extra || {};
    S.t = 0;
    S.focus = '';
    S.line = 0;
    S.page = 0;
    S.pageT = 0;
    S.heard = {};
    fresh();
  };
  V.refresh = function (vm, extra) {
    S.vm = vm || S.vm;
    if (extra) S.extra = extra;
    fresh();
  };

  // ---------------------------------------------------------------- what the view model says, safely
  const events = () => (S.vm && S.vm.events) || [];
  const eventOf = (e) => events().find((x) => x.e === e) || null;
  const nextEvent = () => events().find((x) => x.state === 'next') || null;
  const you = () => (S.vm && S.vm.you) || {};
  const rival = () => (S.vm && S.vm.rival) || null;
  const myKit = () => (you().origin && you().origin.kit) || FS.TEAMS[0];
  const rivalKit = () => (rival() && rival().origin && rival().origin.kit) || FS.TEAMS[1];
  const upper = (s) => String(s || '').toUpperCase();
  const scoreOf = (r) => (r && r.score ? r.score[0] + ' - ' + r.score[1] + (r.pens ? '  (PENS ' + r.pens[0] + '-' + r.pens[1] + ')' : '') : '');
  // Who is talking: their face, kit and name.
  function speaker(who, foe) {
    const cap = you().captain;
    if (who === 'you') return { face: cap, kit: myKit(), name: (cap && cap.n) || 'YOU', color: C().green };
    if (who === 'rival') {
      const f = rival() && rival().captain;
      return { face: f, kit: rivalKit(), name: (f && f.n) || 'YOUR RIVAL', color: C().red };
    }
    const hit = foe && foe.id === who ? foe : (events().map((x) => x.foe).find((f) => f && f.id === who) || null);
    if (hit) return { face: hit.captain, kit: hit.kit, name: hit.name, color: C().yellow };
    const p = FS.BueCast && FS.BueCast.PEOPLE && FS.BueCast.PEOPLE[who];
    return { face: null, kit: null, name: p ? p.n : upper(who), color: C().yellow };
  }

  // ---------------------------------------------------------------- buttons
  // o: fill, fg, size, first (where the focus starts), draw(ctx, item, hot) for items that are not plain buttons.
  const item = (id, x, y, w, h, label, act, o) => Object.assign({ id, x, y, w, h, label, act }, o);
  const main = (id, x, y, w, h, label, act, o) => item(id, x, y, w, h, label, act, Object.assign({ first: true, fill: '#ffe600', fg: '#1b1024', size: 36 }, o));
  const toMap = (label) => item('back', 20, 14, 150, 58, label || '◀ MAP', () => send({ a: 'map' }), { size: 24 });

  function paint(ctx, b, hot) {
    if (b.draw) return b.draw(ctx, b, hot);
    const a = A();
    a.box(ctx, b.x + 4, b.y + 6, b.w, b.h, 'rgba(20,4,34,0.55)');
    a.box(ctx, b.x, b.y, b.w, b.h, b.fill || '#3b2356', C().ink, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(b.x + 8, b.y + 6, b.w - 16, Math.max(6, b.h * 0.2));
    a.say(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 28, b.fg || '#ffffff', b.w - 20, { italic: true });
  }
  function send(a) {
    S.sent = true;
    sfx(a.a === 'back' || a.a === 'map' ? 'back' : 'ok');
    V.on(a);
  }
  function ask(what) {
    S.ask = what;
    S.since = S.t;
    S.focus = '';
    sfx('ok');
  }
  function cancel() {
    S.ask = null;
    S.since = S.t;
    S.focus = '';
    sfx('back');
  }
  function talk(n) {
    S.line = (S.line + 1) % n;
    sfx('menu');
  }

  // What waits in the career. Missing on a preview host.
  const career = () => (S.vm && S.vm.career) || null;
  const nextPlace = () => (career() && career().next) || null;
  const travel = (id, x, y, w, h, o) => item(id, x, y, w, h, 'GO TO ' + upper(nextPlace().place) + ' ▶', () => send({ a: 'travel', id: nextPlace().id }), o);

  // ---------------------------------------------------------------- map
  const BOARD = [340, 108, 200, 100];
  // Head to head, chalked. With a career behind it, it is the way into the rivalry.
  function grudge(ctx, r, dare) {
    const a = A();
    a.box(ctx, BOARD[0], BOARD[1], BOARD[2], BOARD[3], '#20352f', '#8a5a34', 7, 6);
    a.say(ctx, 'YOU  v  ' + upper(r.captain && r.captain.n), 440, 130, 18, '#e8f4ee', 178);
    const rec = r.record || { w: 0, l: 0 };
    a.say(ctx, rec.w + ' - ' + rec.l, 440, 165, 40, '#ffffff', 170, { italic: true });
    if (!dare) return a.say(ctx, career() ? 'THE GRUDGE BOARD ▸' : 'THE GRUDGE BOARD', 440, 193, 15, '#a9cfc0', 178);
    a.box(ctx, 350, 183, 180, 22, Math.floor(S.t * 2) % 2 ? C().blood : '#7a3ff2', '#ffffff', 2, 6);
    a.say(ctx, '⚔ CHALLENGE!', 440, 195, 16, '#ffffff', 170);
  }
  // A square-ish button with a sign, a count and what it is.
  function counter(ctx, b, fill, sign, n, what) {
    const a = A();
    a.box(ctx, b.x + 3, b.y + 5, b.w, b.h, 'rgba(20,4,34,0.55)');
    a.box(ctx, b.x, b.y, b.w, b.h, fill, C().ink, 4);
    R().emoji(ctx, sign, b.x + 36, b.y + b.h * 0.38, 28);
    a.say(ctx, n, b.x + 82, b.y + b.h * 0.39, 32, '#ffffff', 50, { italic: true });
    a.say(ctx, what, b.x + b.w / 2, b.y + b.h - 16, 17, '#ffffff', b.w - 12);
  }
  // Which stops still have a star in them.
  const starStops = () => events().filter((ev) => (ev.stars || []).some((s) => !s.got)).map((ev) => ev.n);
  function starPlate(ctx, stars) {
    const a = A();
    const left = Math.max(0, stars.max - stars.got);
    const stops = starStops();
    a.box(ctx, 340, 222, 360, 66, C().plate, C().gold, 3, 14);
    a.say(ctx, left ? '★ ' + left + (left === 1 ? ' STAR' : ' STARS') + ' STILL TO GET' : '★ ALL ' + stars.max + ' STARS!', 520, 243, 24, C().yellow, 340, { italic: true });
    a.say(ctx, left && stops.length ? (stops.length === 1 ? 'Play stop ' : 'Play stops ') + stops.join(', ') + ' again' : left ? 'Play any stop again' : 'Not one left on the street.', 520, 271, 17, '#ffffff', 340, { font: a.SANS });
  }
  function mapItems() {
    const vm = S.vm;
    const out = [item('back', 20, 14, 150, 58, '◀ BACK', () => send({ a: 'back' }), { size: 24 })];
    const offer = vm.stage === 'offer';
    const cleared = vm.stage === 'cleared';
    if (offer) out.push(main('offer', 914, 14, 170, 58, 'THE SIGNING', () => send({ a: 'offer' }), { size: 27 }));
    if (cleared) out.push(main('champion', 914, 14, 170, 58, '🏆 THE PARTY', () => send({ a: 'champion' }), { size: 27 }));
    out.push(item('crew', 1094, 14, 166, 58, 'MY CREW', () => send({ a: 'crew' }), { size: 26 }));
    const c = career();
    if (c) {
      const r = rival();
      if (r) out.push(item('rivalry', BOARD[0], BOARD[1], BOARD[2], BOARD[3], 'RIVALRY', () => send({ a: 'rivalry' }), { draw: (ctx) => grudge(ctx, r, c.challenge) }));
      // Down the left side, where no stall or speech bubble goes.
      if (c.packs > 0) out.push(item('packs', 16, 344, 118, 70, 'PACKS', () => send({ a: 'packs' }), { draw: (ctx, b) => counter(ctx, b, '#7a3ff2', '🎁', c.packs, 'OPEN') }));
      if (c.training > 0) out.push(item('train', 16, 426, 118, 78, 'TRAIN', () => send({ a: 'train' }), { draw: (ctx, b) => counter(ctx, b, '#14784a', '💪', c.training, 'TRAIN') }));
      if (cleared && nextPlace()) out.push(travel('next', 712, 224, 228, 62, { size: 26, fill: '#1f7a4c' }));
    }
    events().forEach((ev, i) => {
      const r = i < 7 ? [STOPS[i][0], STOPS[i][1], 172, 150] : MOO_BOX;
      out.push(item('stop:' + ev.e, r[0], r[1], r[2], r[3], ev.title, () => send({ a: 'open', e: ev.e }), {
        first: !offer && !cleared && ev.state === 'next',
        draw: (ctx, b, hot) => (i < 7 ? A().stall(ctx, b, ev, { kit: myKit(), t: S.t, hot }) : A().boss(ctx, b, ev, { t: S.t, at: vm.at })),
      }));
    });
    return out;
  }
  function mapBg(ctx, items) {
    const vm = S.vm;
    const a = A();
    const kit = myKit();
    a.layer(ctx, 'map', [vm.at, kit.c1, kit.c2].join(), (g) => a.map(g, { at: vm.at, kit }));
    a.bulbs(ctx, 340, 96, 950, 96, 26, S.t);
    a.sign(ctx, 190, 10, 540, 64, 'BUENOS AIRES: ' + (vm.name || 'NO RULES'), 'CHAPTER 2  ·  ROAD TO LEGEND');
    const stars = vm.stars || { got: 0, max: 24 };
    a.box(ctx, 744, 16, 156, 54, C().plate, C().ink, 4, 27);
    a.star(ctx, 776, 44, 19, C().yellow);
    a.say(ctx, stars.got + ' / ' + stars.max, 843, 45, 28, '#ffffff', 92, { italic: true });
    // the wall that fills in
    a.mural(ctx, 28, 104, 282, 160, stars.got, stars.max, kit);
    a.box(ctx, 62, 270, 214, 24, C().plate, C().ink, 2, 8);
    a.say(ctx, 'THE WALL  ·  ★ ' + stars.got + ' OF ' + stars.max, 169, 283, 16, '#ffe9b0', 200);
    // the board is a button when there is a career to open
    const r = rival();
    if (r && !career()) grudge(ctx, r, null);
    if (vm.stage === 'cleared') starPlate(ctx, stars);
    // the paper's board
    const news = vm.news;
    if (news) {
      a.paste(ctx, 572, 104, 366, 108, C().paper, 19);
      a.say(ctx, 'EL CHISME', 630, 120, 19, C().blood, 100, { italic: true });
      a.say(ctx, 'the gossip, daily', 920, 121, 15, '#5a4a3a', 180, { align: 'right', font: a.SANS });
      ctx.fillStyle = C().ink;
      ctx.fillRect(584, 132, 342, 2);
      a.say(ctx, news.title, 755, 149, 24, C().ink, 342);
      a.wrap(ctx, news.sub, 755, 184, 15, '#3a2a20', 342, 2, { mid: true });
    }
    // the hint along the bottom: whatever the ring or the next stop is
    const f = items.find((b) => b.id === S.focus && b.id.startsWith('stop:'));
    const ev = f ? eventOf(f.id.slice(5)) : nextEvent();
    const blurb = vm.saved === false ? 'This device cannot save: keep the game open to keep your progress.' : (ev && ev.blurb) || (vm.stage === 'offer' ? 'Somebody wants to join. Go and meet them.' : vm.stage === 'cleared' ? 'The whole street is yours. Any stop can be played again.' : '');
    if (blurb) {
      a.box(ctx, 190, 686, 760, 30, C().plate, C().ink, 2, 15);
      a.say(ctx, blurb, 570, 702, 17, vm.saved === false ? '#ffb0a0' : '#fff2d0', 736, { font: a.SANS });
    }
  }
  // The rival does not wait to be asked.
  function mapTop(ctx) {
    const r = rival();
    const ev = nextEvent();
    if (!r || !ev || (ev.e !== 'uninvited' && ev.e !== 'revenge') || S.vm.stage !== 'match') return;
    const a = A();
    const late = ev.e === 'revenge';
    const x = late ? 908 : 608;
    const y = late ? 516 : 486;
    a.person(ctx, r.captain, x, y, 1.2, rivalKit(), 'guard', S.t, { flip: true });
    if (late) a.bubble(ctx, r.line || '...', 816, 226, 140, 164, x - 4, y - 104, 17, 6);
    else a.bubble(ctx, r.line || '...', 344, 226, 326, 80, x - 6, y - 104, 18, 3);
  }

  // ---------------------------------------------------------------- an event's poster
  const current = () => eventOf(S.extra.e) || nextEvent() || events()[0] || null;
  const lines = (ev) => (ev && ev.state !== 'locked' && ev.scene) || [];
  // The buttons that start a match, if this event can be played at all.
  function playButtons(ev, x, y, w, h) {
    const cup = S.vm.cup;
    const go = (leg) => () => send({ a: 'play', e: ev.e, leg });
    if (ev.state === 'locked') return [];
    if (!ev.legs) return [main('play', x, y, w, h, ev.state === 'done' ? '▶ PLAY AGAIN' : ev.retry ? '▶ RUN IT BACK' : '▶ PLAY', go(''), { size: 40 })];
    if (ev.state === 'done') {
      const half = (w - 12) / 2;
      return [main('play:semi', x, y, half, h, '▶ SEMI', go('semi'), { size: 30 }), main('play:final', x + half + 12, y, half, h, '▶ FINAL', go('final'), { first: false, size: 30 })];
    }
    const leg = cup && cup.leg === 'final' ? 'final' : 'semi';
    return [main('play', x, y, w, h, leg === 'final' ? '▶ PLAY THE FINAL' : '▶ PLAY THE SEMI', go(leg), { size: 34 })];
  }
  function eventItems() {
    const ev = current();
    const out = [toMap()];
    if (!ev) return out;
    out.push(item('crew', 1108, 14, 152, 58, 'MY CREW', () => send({ a: 'crew' }), { size: 25 }));
    if (ev.e === 'cup') out.push(item('bracket', 940, 14, 154, 58, 'BRACKET', () => send({ a: 'bracket' }), { size: 25 }));
    const n = lines(ev).length;
    if (n) out.push(item('talk', 24, 622, 880, 84, 'NEXT LINE', () => talk(n), { draw: (ctx, b) => talkBar(ctx, b, ev) }));
    return out.concat(playButtons(ev, 924, 622, 332, 84));
  }
  function talkBar(ctx, b, ev) {
    const a = A();
    const all = lines(ev);
    const l = all[S.line % all.length] || { who: '', text: '' };
    const sp = speaker(l.who, ev.foe);
    a.box(ctx, b.x + 4, b.y + 6, b.w, b.h, 'rgba(20,4,34,0.55)');
    a.box(ctx, b.x, b.y, b.w, b.h, '#ffffff', C().ink, 4, 18);
    ctx.save();
    a.box(ctx, b.x + 6, b.y + 6, 84, b.h - 12, '#3b2356', null, 0, 12);
    ctx.clip();
    if (sp.face) a.person(ctx, sp.face, b.x + 46, b.y + 122, 1.35, sp.kit, 'idle', S.t, { noShadow: true, portrait: true });
    else a.say(ctx, '💬', b.x + 48, b.y + b.h / 2, 36, '#ffffff', 60);
    ctx.restore();
    a.say(ctx, upper(sp.name), b.x + 104, b.y + 18, 19, sp.color === C().yellow ? '#8a5a00' : sp.color === C().green ? '#10713f' : C().blood, 320, { align: 'left', italic: true });
    a.wrap(ctx, l.text, b.x + 104, b.y + 55, 21, C().ink, b.w - 200, 2, { align: 'left', mid: true });
    if (all.length > 1) {
      a.say(ctx, (S.line % all.length) + 1 + ' / ' + all.length, b.x + b.w - 46, b.y + 24, 17, '#6a5a7a', 70);
      a.say(ctx, '▶', b.x + b.w - 46, b.y + 56 + Math.sin(S.t * 6) * 2, 26, C().ink, 50);
    }
  }
  const header = (ctx, title, sub, color) => A().sign(ctx, 196, 10, 720, 66, title, sub, color);
  function starBox(ctx, ev, x, y, w, h) {
    const a = A();
    a.box(ctx, x, y, w, h, C().plate, C().ink, 4, 14);
    a.say(ctx, 'THREE STARS', x + 18, y + 22, 22, C().yellow, w - 40, { align: 'left', italic: true });
    const row = (h - 42) / 3;
    (ev.stars || []).slice(0, 3).forEach((s, i) => {
      const cy = y + 40 + row * (i + 0.5);
      a.star(ctx, x + 32, cy, Math.min(14, row * 0.42), s.got ? C().yellow : '#453a58', s.got ? C().ink : '#a89cc0');
      a.wrap(ctx, s.text, x + 56, cy, row < 36 ? 16 : 19, s.got ? '#fff2b0' : '#ffffff', w - 72, row < 36 ? 1 : 2, { align: 'left', mid: true });
    });
  }
  function lockedStamp(ctx, x, y) {
    const a = A();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.08);
    a.box(ctx, -170, -44, 340, 88, C().blood, C().ink, 5, 10);
    a.padlock(ctx, -128, -4, 1.4);
    a.say(ctx, 'NOT YET', 34, -10, 42, '#ffffff', 230, { italic: true });
    a.say(ctx, 'Finish the street first.', 34, 24, 17, '#ffe0d8', 230, { font: a.SANS });
    ctx.restore();
  }
  function eventBg(ctx) {
    const ev = current();
    if (!ev) return;
    if (ev.e === 'moo' || ev.e === 'revenge') {
      (ev.e === 'moo' ? mooBg : revengeBg)(ctx, ev);
      // the big ones have no poster to put the teaser on
      if (ev.state === 'locked' && ev.blurb) {
        A().box(ctx, 190, 630, 900, 66, C().plate, C().ink, 4, 16);
        A().wrap(ctx, ev.blurb, 640, 663, 21, '#fff2d0', 868, 2, { mid: true });
      }
      return;
    }
    const a = A();
    a.layer(ctx, 'wall', 'event', (g) => {
      a.wall(g, '#c97a54', 33);
      // blank old posters: words under the new ones only muddle them
      a.scraps(g, [['', 590, 610, -0.12, '#f2b5c4'], ['', 1240, 108, 0.14, '#b8e0d2'], ['', 40, 106, -0.18, '#ffe08a']]);
      a.wire(g, 0, 80, 1280, 76, 9, 'lights', 4);
    });
    const locked = ev.state === 'locked';
    const foe = ev.foe || {};
    header(ctx, ev.title, 'STOP ' + ev.n + ' OF 8' + (ev.state === 'done' ? '  ·  PLAYED' : ''));
    // the poster
    a.paste(ctx, 28, 90, 540, 518, C().paper, ev.n * 7);
    a.tape(ctx, 46, 96, -0.7);
    a.tape(ctx, 550, 96, 0.7);
    a.say(ctx, 'YOU  v', 298, 116, 24, '#5a2a6a', 300, { italic: true });
    a.shout(ctx, locked ? '? ? ?' : upper(foe.name), 298, 152, 52, 500, { color: C().blood, shadow: '#e8b23a' });
    if (!locked && foe.nick) {
      a.box(ctx, 148, 182, 300, 28, C().ink, null, 0, 6);
      a.say(ctx, foe.nick, 298, 197, 18, C().yellow, 284);
    }
    // their four: the captain up front
    ctx.fillStyle = 'rgba(180,120,70,0.28)';
    ctx.beginPath();
    ctx.ellipse(298, 466, 250, 40, 0, 0, FS.TAU);
    ctx.fill();
    const cap = foe.captain;
    const others = (foe.team || []).filter((f) => f && (!cap || f.id !== cap.id)).slice(0, 3);
    const spots = [[104, 448], [424, 448], [508, 448]];
    others.forEach((f, i) => {
      a.person(ctx, f, spots[i][0], spots[i][1], 1.3, foe.kit, 'idle', S.t + i, { shade: locked, flip: i > 0 });
      a.say(ctx, locked ? '???' : upper(f.n), spots[i][0], 472 + (i === 2 ? 18 : 0), 17, C().ink, i ? 88 : 130);
    });
    a.person(ctx, cap, 260, 476, 2.6, foe.kit, 'guard', S.t, { shade: locked });
    a.say(ctx, locked ? 'WHO IS IT?' : upper(cap && cap.n), 260, 500, 23, C().ink, 190, { italic: true });
    if (locked) {
      a.say(ctx, 'Ask around. Nobody is telling.', 298, 556, 19, '#3a2a20', 490);
      lockedStamp(ctx, 298, 320);
    } else {
      ctx.fillStyle = 'rgba(58,20,85,0.4)';
      ctx.fillRect(52, 514, 492, 2);
      a.say(ctx, foe.style || '', 298, 532, 18, '#5a2a6a', 490, { font: a.SANS, italic: true });
      a.wrap(ctx, foe.bio || '', 298, 570, 17, '#3a2a20', 492, 2, { mid: true });
    }
    // the right-hand side
    const x = 590;
    const w = 666;
    a.box(ctx, x, 90, w, 60, 'rgba(30,10,45,0.8)', null, 0, 12);
    a.wrap(ctx, locked ? 'The street knows who is waiting here. The street says: wait.' : ev.blurb || '', x + w / 2, 120, 19, '#fff2d0', w - 30, 2, { mid: true });
    a.box(ctx, x, 160, w, 118, C().plate, C().red, 4, 14);
    a.say(ctx, 'THE TWIST', x + 18, 182, 22, C().red, 200, { align: 'left', italic: true });
    const help = ev.help || '';
    a.wrap(ctx, ev.twist || 'No twist. Just the match.', x + 18, help ? 213 : 232, 24, '#ffffff', w - 36, 2, { align: 'left', mid: true });
    if (help) a.say(ctx, help, x + 18, 258, 18, C().green, w - 36, { align: 'left', font: a.SANS });
    else if (ev.legs) a.say(ctx, 'Two matches: the semifinal, then the final.', x + 18, 262, 17, C().soft, w - 36, { align: 'left', font: a.SANS });
    starBox(ctx, ev, x, 288, w, 214);
    a.box(ctx, x, 512, w, 96, '#5a3d0e', C().gold, 4, 14);
    a.trophy(ctx, x + 50, 562, 0.72);
    a.say(ctx, 'ON THE LINE', x + 108, 533, 19, C().gold, 190, { align: 'left', italic: true });
    if (ev.state === 'done' && ev.best) a.say(ctx, 'BEST: ' + (ev.won ? 'WON ' : 'LOST ') + scoreOf(ev.best), x + w - 16, 533, 18, ev.won ? C().green : C().red, 340, { align: 'right' });
    a.wrap(ctx, ev.reward || 'Respect, and the next stop.', x + 108, 573, 23, '#ffffff', w - 130, 2, { align: 'left', mid: true });
  }

  function split(ctx) {
    const a = A();
    const mine = myKit();
    const theirs = rivalKit();
    const side = (color, pts) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.fill();
    };
    a.wall(ctx, '#2a1440', 57, { patches: 3 });
    ctx.globalAlpha = 0.6;
    side(mine.c1, [[0, 0], [700, 0], [580, 720], [0, 720]]);
    side(theirs.c1, [[700, 0], [1280, 0], [1280, 720], [580, 720]]);
    ctx.globalAlpha = 0.5;
    // lines rushing to the middle
    for (let i = 0; i < 26; i++) {
      const y = 100 + i * 17;
      ctx.fillStyle = i % 2 ? mine.c2 : theirs.c2;
      ctx.globalAlpha = 0.16;
      ctx.fillRect(i % 2 ? 0 : 1280 - 180 - (i % 5) * 40, y, 180 + (i % 5) * 40, 4);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(700, 0);
    ctx.lineTo(580, 720);
    ctx.stroke();
    ctx.strokeStyle = C().ink;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(20,4,34,0.35)';
    ctx.fillRect(0, 440, 1280, 280);
  }
  function revengeBg(ctx, ev) {
    const a = A();
    const r = rival() || {};
    const locked = ev.state === 'locked';
    const cap = you().captain;
    a.layer(ctx, 'wall', ['revenge', myKit().c1, myKit().c2, rivalKit().c1, rivalKit().c2].join(), split);
    header(ctx, ev.title, 'STOP ' + ev.n + ' OF 8  ·  THIS TIME IT IS PERSONAL', C().blood);
    const shake = Math.sin(S.t * 24) * (Math.sin(S.t * 2) > 0.8 ? 2 : 0);
    a.person(ctx, cap, 190 + shake, 440, 3.5, myKit(), 'guard', S.t);
    a.person(ctx, r.captain, 1090 - shake, 440, 3.5, rivalKit(), 'guard', S.t + 1.3, { flip: true, shade: locked });
    a.shout(ctx, upper(cap && cap.n), 190, 470, 40, 340);
    a.shout(ctx, upper(r.captain && r.captain.n), 1090, 470, 40, 340);
    // the history between them
    a.box(ctx, 430, 96, 420, 180, C().plate, C().ink, 5, 16);
    a.say(ctx, 'HEAD TO HEAD', 640, 118, 21, C().yellow, 380, { italic: true });
    const rec = r.record || { w: 0, l: 0 };
    a.shout(ctx, rec.w + ' - ' + rec.l, 640, 172, 76, 280, { color: '#ffffff' });
    a.say(ctx, 'YOU', 478, 172, 24, C().green, 70);
    a.say(ctx, 'THEM', 802, 172, 24, C().red, 70);
    const last = r.last;
    a.say(ctx, last ? 'Last time you ' + (last.won ? 'won ' : 'lost ') + scoreOf(last) : 'No history yet. Make some.', 640, 222, 19, last ? (last.won ? C().green : C().red) : '#ffffff', 390, { font: a.SANS });
    const count = rec.w + rec.l;
    a.say(ctx, count === 1 ? 'One match between you. Neither forgot it.' : count + ' matches between you. Nobody forgot one.', 640, 254, 16, C().soft, 390, { font: a.SANS });
    if (locked) lockedStamp(ctx, 640, 360);
    else {
      // not twice: the bar below may already be saying it
      if (r.line && !lines(ev).some((l) => l.text === r.line)) a.bubble(ctx, r.line, 440, 294, 400, 92, 990, 262, 21, 3);
      a.shout(ctx, 'VS', 640, 434, 84, 200);
    }
    a.box(ctx, 24, 496, 610, 116, C().plate, C().red, 4, 14);
    a.say(ctx, 'THE TWIST', 42, 517, 21, C().red, 200, { align: 'left', italic: true });
    a.wrap(ctx, ev.help || ev.twist || '', 42, 560, 22, '#ffffff', 574, 2, { align: 'left', mid: true });
    a.say(ctx, 'ON THE LINE: ' + (ev.reward || 'Pride'), 42, 598, 17, C().gold, 574, { align: 'left' });
    starBox(ctx, ev, 646, 496, 610, 116);
    if (ev.state === 'done' && ev.best) a.say(ctx, 'BEST ' + scoreOf(ev.best), 1240, 517, 17, ev.won ? C().green : C().red, 280, { align: 'right' });
  }

  function mooRoom(ctx) {
    const a = A();
    ctx.fillStyle = a.grad(ctx, 0, 0, 0, 720, [[0, '#1c0620'], [0.55, '#8a1c2c'], [0.8, '#e0661f'], [1, '#3a1020']]);
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = 'rgba(255,190,90,0.09)';
    for (let i = 0; i < 18; i++) {
      const an = (i / 18) * FS.TAU;
      ctx.beginPath();
      ctx.moveTo(300, 330);
      ctx.lineTo(300 + Math.cos(an) * 1400, 330 + Math.sin(an) * 1400);
      ctx.lineTo(300 + Math.cos(an + 0.13) * 1400, 330 + Math.sin(an + 0.13) * 1400);
      ctx.fill();
    }
    a.street(ctx, -20, 1300, 590, 71, 50, 110);
    ctx.fillStyle = 'rgba(40,4,30,0.66)';
    ctx.fillRect(0, 440, 1280, 160);
    ctx.fillStyle = '#4a1c22';
    ctx.fillRect(0, 590, 1280, 130);
  }
  function mooBg(ctx, ev) {
    const a = A();
    const locked = ev.state === 'locked';
    const beaten = ev.state === 'done' && ev.won;
    a.layer(ctx, 'wall', 'moo', mooRoom);
    // the ground shakes every few steps of him
    const stomp = beaten ? 0 : Math.max(0, Math.sin(S.t * 2.4)) ** 8;
    const q = Math.sin(S.t * 60) * stomp * 5;
    ctx.save();
    ctx.translate(q, q * 0.6);
    a.moo(ctx, 298, 282, 1.55, { shade: locked ? 0.55 : 0, sad: beaten, t: S.t * (1 + stomp) });
    ctx.restore();
    ctx.fillStyle = 'rgba(255,200,150,0.35)';
    for (let i = 0; i < 22; i++) {
      ctx.beginPath();
      ctx.arc(20 + ((i * 137) % 560) + q * 2, 586 - ((i * 29) % 40) * stomp - (i % 3) * 5, 4 + (i % 4) * 3 * (0.4 + stomp), 0, FS.TAU);
      ctx.fill();
    }
    header(ctx, ev.title, 'THE LAST STOP  ·  THE BOSS OF THE STREET', C().blood);
    const x = 590;
    const w = 666;
    a.shout(ctx, 'BIG MOO', x + w / 2, 124, 84, w - 20, { color: '#ffd7a8' });
    a.say(ctx, beaten ? 'He would like to talk about something else.' : (ev.foe && ev.foe.style) || 'Do not mention the bell.', x + w / 2, 176, 19, '#ffffff', w - 20, { font: a.SANS, italic: true, stroke: C().ink });
    a.box(ctx, x, 196, w, 110, C().plate, C().red, 4, 14);
    a.say(ctx, 'HIS RULE: HE SEES RED', x + 18, 217, 22, C().red, w - 36, { align: 'left', italic: true });
    a.wrap(ctx, 'Fights are BLOCK & DODGE. In the second half he stops, paws the dirt, then CHARGES straight at whoever has the ball.', x + 18, 266, 19, '#ffffff', w - 36, 3, { align: 'left', mid: true });
    a.box(ctx, x, 314, w, 110, C().plate, C().green, 4, 14);
    a.say(ctx, 'HOW TO BEAT IT', x + 18, 335, 22, C().green, w - 36, { align: 'left', italic: true });
    a.wrap(ctx, 'Step out of his line, or flip over him: he hits the tin wall and sees stars. Beat him in a fight and he is too embarrassed to charge for a while.', x + 18, 384, 19, '#ffffff', w - 36, 3, { align: 'left', mid: true });
    starBox(ctx, ev, x, 432, w, ev.help ? 138 : 176);
    if (ev.help) {
      a.box(ctx, x, 576, w, 36, '#135c39', C().ink, 3, 10);
      a.say(ctx, '🧦 ' + ev.help, x + w / 2, 595, 18, '#ffffff', w - 24);
    }
    // what is at stake, under his chin
    a.box(ctx, 40, 556, 516, 56, '#5a3d0e', C().gold, 4, 12);
    a.trophy(ctx, 80, 588, 0.55);
    a.say(ctx, 'ON THE LINE', 122, 571, 17, C().gold, 200, { align: 'left', italic: true });
    a.say(ctx, ev.reward || 'The street', 122, 595, 22, '#ffffff', 420, { align: 'left' });
    if (ev.state === 'done' && ev.best) a.say(ctx, 'BEST ' + scoreOf(ev.best), 540, 571, 17, ev.won ? C().green : C().red, 240, { align: 'right' });
    if (locked) lockedStamp(ctx, 298, 450);
  }

  // ---------------------------------------------------------------- the bracket
  const ROUNDS = { semi: [60, 158], other: [60, 410], final: [520, 284] };
  function bracketItems() {
    const out = [toMap()];
    const ev = eventOf('cup');
    if (!ev) return out;
    if (ev.state !== 'done') return out.concat(playButtons(ev, 852, 628, 404, 74));
    // The cup is over: the way on comes first, playing it again is there for whoever wants to.
    const again = playButtons(ev, 436, 628, 396, 74).map((b) => Object.assign(b, { first: false, fill: '#3d3670', fg: '#ffffff' }));
    return out.concat(again, [main('on', 852, 628, 404, 74, 'BACK TO THE STREET ▶', () => send({ a: 'map' }), { size: 30 })]);
  }
  function chalk(ctx, x0, y0, x1, y1, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0 + 3, y0 + 4);
    ctx.lineTo(x1 - 2, y1 + 3);
    ctx.stroke();
  }
  function bracketBg(ctx) {
    const a = A();
    const cup = S.vm.cup;
    a.layer(ctx, 'wall', 'bracket', (g) => {
      a.wall(g, '#2f5f5a', 77, { patches: 6 });
      a.filete(g, 20, 90, 1240, 524, 'rgba(255,230,160,0.75)', 'rgba(150,255,200,0.6)');
    });
    header(ctx, 'THE NEIGHBORHOOD CUP', 'PAINTED ON THE BAKERY WALL', '#1d4f7a');
    if (!cup || !cup.rounds) return;
    const chalkColor = 'rgba(255,255,255,0.8)';
    const by = (id) => cup.rounds.find((q) => q.id === id);
    // the lines from each semifinal to the final
    for (const id of ['semi', 'other']) {
      const [x, y] = ROUNDS[id];
      chalk(ctx, x + 390, y + 76, x + 424, y + 76, chalkColor);
      chalk(ctx, x + 424, y + 76, x + 424, 360, chalkColor);
    }
    chalk(ctx, 484, 360, 516, 360, chalkColor);
    chalk(ctx, 912, 360, 968, 360, chalkColor);
    const nowId = cup.leg === 'final' ? 'final' : cup.leg === 'semi' ? 'semi' : '';
    const playable = eventOf('cup') && eventOf('cup').state !== 'locked';
    for (const id of ['semi', 'other', 'final']) {
      const q = by(id);
      if (!q) continue;
      const [x, y] = ROUNDS[id];
      const next = id === nowId && playable;
      a.say(ctx, id === 'final' ? 'THE FINAL' : id === 'semi' ? 'YOUR SEMIFINAL' : 'THE OTHER SEMIFINAL', x + 195, y - 22, 24, id === 'final' ? C().gold : '#ffffff', 370, { italic: true, stroke: C().ink });
      if (next) {
        ctx.setLineDash([16, 10]);
        a.box(ctx, x - 12, y - 8, 414, 168, null, Math.floor(S.t * 3) % 2 ? C().yellow : '#ffffff', 6, 18);
        ctx.setLineDash([]);
      }
      [q.a, q.b].forEach((side, i) => {
        if (!side) return;
        const ry = y + i * 80;
        const won = q.r && q.r.won === i;
        const lost = q.r && !won;
        a.box(ctx, x, ry, 390, 72, side.you ? '#4a2a6a' : 'rgba(16,34,32,0.9)', won ? C().yellow : side.you ? C().green : 'rgba(255,255,255,0.5)', won ? 5 : 3, 10);
        const k = side.known === false ? { c1: '#54706c', c2: '#2b4440' } : side.kit || FS.TEAMS[1];
        a.box(ctx, x + 10, ry + 12, 34, 48, k.c1, C().ink, 3, 6);
        ctx.fillStyle = k.c2;
        ctx.fillRect(x + 13, ry + 30, 28, 12);
        a.say(ctx, side.known === false ? 'WHO WINS?' : upper(side.name), x + 58, ry + (side.you ? 29 : 37), 29, lost ? '#9ab0ac' : '#ffffff', 238, { align: 'left', italic: true });
        if (side.you) a.say(ctx, 'THAT IS YOU', x + 58, ry + 56, 15, C().green, 180, { align: 'left' });
        if (q.r && q.r.score) {
          a.say(ctx, q.r.score[i], x + 360, ry + 37, 42, won ? C().yellow : '#9ab0ac', 46);
          if (q.r.pens) a.say(ctx, 'P ' + q.r.pens[i], x + 310, ry + 56, 15, '#ffffff', 52);
        }
        if (lost) {
          chalk(ctx, x + 56, ry + 40, x + 250, ry + 34, C().red);
          a.say(ctx, 'OUT', x + 298, ry + 24, 24, C().red, 54, { italic: true, stroke: C().ink });
        }
      });
      if (next) a.say(ctx, 'NEXT UP', x + 195, y + 182, 22, C().yellow, 300, { italic: true, stroke: C().ink });
    }
    a.trophy(ctx, 1096, 350 + (cup.won ? Math.sin(S.t * 3) * 6 : 0), 1.7);
    a.say(ctx, 'THE DENTED CUP', 1096, 452, 30, C().gold, 280, { italic: true, stroke: C().ink });
    a.say(ctx, cup.won ? 'YOURS. DENT AND ALL.' : 'Dropped twice. Once on purpose.', 1096, 486, 18, '#ffffff', 280, { font: a.SANS, stroke: C().ink });
    const over = (eventOf('cup') || {}).state === 'done';
    const final = cup.leg === 'final';
    const note = over
      ? cup.won ? 'It leaks. It is still yours.' : 'So close. Play it again?'
      : cup.bye
      ? 'The cousins fielded a fifth cousin. Thrown out: you go through.'
      : cup.lost ? (cup.lost === 1 ? 'Lost the semifinal once. Lose again and somebody counts the cousins.' : 'Semifinals lost: ' + cup.lost + '.')
        : playable && final ? 'One more win and the cup is yours. Draws go to penalties.'
        : playable ? 'Win the semifinal to reach the final. Draws go to penalties.' : 'Reach this stop to play the cup.';
    const wide = over ? 396 : 808;
    a.box(ctx, 24, 628, wide, 74, C().plate, C().ink, 3, 14);
    a.wrap(ctx, note, 24 + wide / 2, 665, 20, '#fff2d0', wide - 28, 2, { mid: true });
  }

  // ---------------------------------------------------------------- the front page
  const outcome = () => S.extra.outcome || null;
  const paperDone = () => S.t >= PAPER_DONE;
  function paperItems() {
    return paperDone() ? [main('next', 440, 642, 400, 66, 'CONTINUE ▶', () => send({ a: 'next' }), { size: 34 })] : [];
  }
  // line: the outline once it is on, ink on paper and light on the dark box
  function stamp(ctx, x, y, r, got, at, t, line) {
    const k = FS.clamp((t - at) / 0.22, 0, 1);
    A().star(ctx, x, y, r, got && k >= 1 ? C().gold : '#d8ccb0', got && k >= 1 ? line || C().ink : '#8a7c60');
    if (got && k > 0 && k < 1) {
      ctx.save();
      ctx.globalAlpha = k;
      A().star(ctx, x, y, r * (1 + (1 - k) * 2), C().gold, C().ink);
      ctx.restore();
    }
  }
  function prize(ctx, w, x, y, cw, h) {
    const a = A();
    a.box(ctx, x, y, cw, h, '#2b1442', C().gold, 2, 8);
    R().emoji(ctx, w.icon || '★', x + 21, y + h / 2 + 1, Math.min(22, h - 8));
  }
  // The front page's prizes, between the stars and the talk: 576..1172 wide,
  // 410..512 high. One or two get a whole line each, more share it two by two.
  function prizes(ctx, list) {
    const a = A();
    const cols = list.length > 2 ? 2 : 1;
    // An odd one out gets a whole line, so the longest words go there.
    const long = (w) => String(w.text || '').length;
    const all = list.slice();
    const odd = cols > 1 && all.length % 2 === 1;
    if (odd) all.push(all.splice(all.indexOf(all.reduce((x, y) => (long(y) > long(x) ? y : x))), 1)[0]);
    const rows = Math.ceil(all.length / cols);
    const h = Math.min(44, Math.floor((104 - (rows - 1) * 3) / rows));
    all.forEach((w, i) => {
      const wide = cols === 1 || (odd && i === all.length - 1);
      const cw = wide ? 596 : 294;
      const x = 576 + (i % cols) * 302;
      const y = 411 + Math.floor(i / cols) * (h + 3);
      prize(ctx, w, x, y, cw, h);
      const name = upper(w.name);
      if (h >= 32) {
        a.say(ctx, name, x + 42, y + h * 0.28, 17, C().yellow, cw - 52, { align: 'left' });
        a.say(ctx, w.text || '', x + 42, y + h * 0.75, 15, '#ffffff', cw - 52, { align: 'left', font: a.SANS });
      } else a.say(ctx, name, x + 42, y + h / 2 + 1, 16, C().yellow, cw - 52, { align: 'left' });
    });
  }
  function paperBg(ctx) {
    const a = A();
    const o = outcome();
    a.layer(ctx, 'wall', 'paper', (g) => {
      g.drawImage(FS.Venues.get('bue'), 0, 0, FS.W, FS.H);
      g.fillStyle = 'rgba(22,6,38,0.72)';
      g.fillRect(0, 0, FS.W, FS.H);
    });
    if (!o) return;
    const spin = FS.clamp(S.t / 0.7, 0, 1);
    const ease = 1 - (1 - spin) * (1 - spin);
    ctx.save();
    ctx.translate(640, 324);
    ctx.rotate((1 - ease) * FS.TAU * 2);
    const sc = 0.08 + ease * 0.92;
    ctx.scale(sc, sc);
    ctx.translate(-640, -324);
    a.paste(ctx, 80, 18, 1120, 608, C().paper, 41);
    a.say(ctx, 'EL CHISME', 640, 58, 56, C().ink, 500, { italic: true });
    a.say(ctx, 'the gossip, daily', 110, 56, 18, '#5a4a3a', 260, { align: 'left', font: a.SANS, italic: true });
    a.say(ctx, o.replay ? 'SECOND EDITION: A REPLAY' : 'ONE COIN, OR ONE BUS FARE', 1170, 56, 17, o.replay ? C().blood : '#5a4a3a', 310, { align: 'right' });
    ctx.fillStyle = C().ink;
    ctx.fillRect(104, 90, 1072, 4);
    ctx.fillRect(104, 97, 1072, 2);
    const news = o.news || {};
    a.say(ctx, news.title || (o.won ? 'YOU WON' : 'YOU LOST'), 640, 140, 76, C().ink, 1060);
    a.say(ctx, news.sub || '', 640, 191, 22, '#3a2a20', 1050, { font: a.SANS, italic: true });
    ctx.fillRect(104, 210, 1072, 2);
    // the photograph
    const foe = o.foe || {};
    a.box(ctx, 110, 224, 450, 262, '#e8d4ae', C().ink, 3, 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(120, 234, 430, 208);
    ctx.clip();
    ctx.fillStyle = o.won ? '#e8a356' : '#8a7aa8';
    ctx.fillRect(120, 234, 430, 208);
    a.street(ctx, 120, 560, 392, o.n || 3, 50, 90);
    ctx.fillStyle = '#a8643f';
    ctx.fillRect(120, 392, 430, 60);
    a.person(ctx, you().captain, 230, 432, 1.9, myKit(), o.won ? 'cheer' : 'down', S.t);
    a.person(ctx, foe.captain, 440, 432, 1.9, foe.kit, o.won ? 'idle' : 'cheer', S.t + 1, { flip: true });
    a.ball(ctx, 336, 420, 15);
    ctx.restore();
    const cap = you().captain;
    a.say(ctx, upper(cap && cap.n) + ' (LEFT) AND ' + upper(foe.captain && foe.captain.n) + ', PICTURED', 335, 464, 17, C().ink, 424);
    // the score
    a.box(ctx, 576, 224, 596, 62, o.won ? '#135c39' : '#7a1c22', C().ink, 3, 6);
    a.say(ctx, (o.won ? 'WON  ' : 'LOST  ') + scoreOf(o), 874, 256, 38, '#ffffff', 570, { italic: true });
    // stars, stamped one at a time
    (o.stars || []).slice(0, 3).forEach((s, i) => {
      const y = 312 + i * 36;
      const at = 1.0 + i * 0.4;
      const isNew = s.got && !s.had;
      if (isNew) stamp(ctx, 600, y, 18, true, at, S.t);
      else A().star(ctx, 600, y, 18, s.got ? C().gold : '#d8ccb0', s.got ? C().ink : '#8a7c60');
      a.say(ctx, s.text, 630, y + 1, 19, s.got ? C().ink : '#7a6a52', isNew ? 462 : 540, { align: 'left', font: a.SANS });
      if (isNew && S.t > at + 0.2) a.say(ctx, 'NEW!', 1146, y + 1, 21, C().blood, 54, { italic: true });
    });
    // what was won: all of it
    const rewards = o.rewards || [];
    ctx.fillStyle = C().ink;
    ctx.fillRect(576, 405, 596, 2);
    if (S.t > 2.1) {
      if (!rewards.length) a.say(ctx, o.replay ? 'Nothing new this time. The paper still noticed.' : 'No prizes today. Only gossip.', 874, 458, 19, '#7a6a52', 570, { font: a.SANS, italic: true });
      prizes(ctx, rewards);
    }
    // what was said
    ctx.fillStyle = C().ink;
    ctx.fillRect(104, 514, 1072, 2);
    const said = (o.lines || []).slice(0, 4);
    const row = said.length > 2 ? 25 : 36;
    said.forEach((l, i) => {
      const sp = speaker(l.who, foe);
      const y = 534 + i * row;
      a.say(ctx, upper(sp.name) + ':', 262, y, 19, C().blood, 148, { align: 'right' });
      a.say(ctx, '“' + l.text + '”', 276, y, 19, C().ink, 896, { align: 'left', font: a.SANS });
    });
    ctx.restore();
    if (!paperDone()) a.say(ctx, 'TAP TO SKIP', 640, 678, 18, C().soft, 300);
  }

  // ---------------------------------------------------------------- the signing
  const cards = () => ((S.vm && S.vm.offer && S.vm.offer.cards) || []).slice(0, 3);
  function cardBox(i, n) {
    const w = 340;
    const gap = 36;
    return [640 - (n * w + (n - 1) * gap) / 2 + i * (w + gap), 160, w, 452];
  }
  function card(ctx, f, b, hot) {
    const a = A();
    const { x, y, w, h } = b;
    const offer = S.vm.offer || {};
    const pos = POS[f.pos] || POS.fwd;
    const lift = hot ? 8 : 0;
    ctx.save();
    ctx.translate(0, -lift);
    a.box(ctx, x + 6, y + 10 + lift, w, h, 'rgba(20,4,34,0.55)');
    a.box(ctx, x, y, w, h, '#2b1a44', C().ink, 5, 16);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = pos[1];
    ctx.fillRect(x, y, w, 44);
    ctx.fillStyle = 'rgba(255,200,120,0.2)';
    ctx.fillRect(x, y + 44, w, 170);
    ctx.restore();
    a.say(ctx, pos[0], x + 14, y + 24, 22, C().ink, w - 90, { align: 'left' });
    a.say(ctx, f.ovr, x + w - 14, y + 24, 34, C().ink, 56, { align: 'right' });
    a.person(ctx, f, x + w / 2, y + 214, 1.9, myKit(), hot ? 'cheer' : 'idle', S.t + f.num);
    a.say(ctx, upper(f.n), x + w / 2, y + 244, 36, '#ffffff', w - 24, { italic: true });
    a.say(ctx, 'NUMBER ' + f.num, x + w / 2, y + 272, 16, C().soft, w - 30);
    const sp = f.special || { name: '', tip: '', icon: '★' };
    a.say(ctx, (sp.icon || '★') + '  ' + sp.name, x + w / 2, y + 304, 23, C().yellow, w - 24);
    a.wrap(ctx, sp.tip, x + w / 2, y + 336, 16, '#ffffff', w - 30, 2, { mid: false });
    const keys = Object.keys(f.stats || {});
    const step = (w - 24) / Math.max(1, keys.length);
    keys.forEach((k, i) => {
      const cx = x + 12 + step * (i + 0.5);
      const v = f.stats[k];
      a.say(ctx, v, cx, y + 390, 25, v >= 90 ? C().green : v >= 80 ? '#ffffff' : '#ffab6b', step - 4);
      a.say(ctx, RATING[k] || upper(k), cx, y + 414, 15, C().soft, step - 4);
    });
    a.say(ctx, f.perk || '', x + w / 2, y + 436, 15, '#c9b3ef', w - 24, { font: a.SANS });
    a.box(ctx, x, y, w, h, null, hot ? C().yellow : 'rgba(255,255,255,0.25)', hot ? 5 : 2, 16);
    const badge = f.id === offer.target ? 'THEIR STAR' : offer.sharp && cards().length > 1 ? 'FREE AGENT' : '';
    if (badge) {
      a.box(ctx, x + w / 2 - 72, y - 22, 144, 30, f.id === offer.target ? C().blood : C().teal, C().ink, 3, 8);
      a.say(ctx, badge, x + w / 2, y - 6, 19, '#ffffff', 130);
    }
    ctx.restore();
  }
  function offerItems() {
    const list = cards();
    if (S.ask) {
      const yes = S.ask.walk ? () => send({ a: 'walk' }) : () => send({ a: 'sign', id: S.ask.id });
      return [
        item('no', 250, 500, 360, 76, S.ask.walk ? 'STAY A BIT' : 'NOT YET', cancel, { first: !!S.ask.walk, size: 32 }),
        main('yes', 670, 500, 360, 76, S.ask.walk ? 'WALK AWAY' : 'SIGN!', yes, { first: !S.ask.walk }),
      ];
    }
    const out = [toMap()];
    list.forEach((f, i) => {
      const b = cardBox(i, list.length);
      out.push(item('card:' + f.id, b[0], b[1], b[2], b[3], f.n, () => ask({ id: f.id }), { first: i === 0, draw: (ctx, it, hot) => card(ctx, f, it, hot) }));
    });
    out.push(item('walk', 960, 632, 296, 70, 'WALK AWAY', () => ask({ walk: true }), { size: 27, fill: '#7a1c22', first: !list.length }));
    return out;
  }
  function offerBg(ctx) {
    const a = A();
    a.layer(ctx, 'wall', 'offer', (g) => {
      a.wall(g, '#4a2f6e', 63);
      a.scraps(g, [['10%', 90, 560, -0.16, '#ffe08a'], ['SIGN HERE', 1200, 140, 0.12, '#f2b5c4']]);
      a.wire(g, 0, 84, 1280, 80, 12, 'lights', 9);
    });
    header(ctx, 'THE SIGNING', 'ONE NEW FACE FOR THE CREW, OR NONE');
    const offer = S.vm.offer;
    const line = (offer && offer.line) || '';
    if (line) {
      a.box(ctx, 24, 632, 916, 70, '#ffffff', C().ink, 4, 16);
      a.wrap(ctx, '“' + line + '”', 482, 667, 21, C().ink, 884, 2, { mid: true });
    }
    if (!cards().length) a.wrap(ctx, 'Nobody is left to sign. Walk on: the street does not wait.', 640, 360, 30, '#ffffff', 800, 3, { mid: true });
    else a.say(ctx, 'Tap a card to sign them', 640, 110, 19, '#ffe9b0', 600, { font: a.SANS, stroke: C().ink });
  }
  function offerOver(ctx) {
    const a = A();
    ctx.fillStyle = 'rgba(14,3,24,0.86)';
    ctx.fillRect(0, 0, FS.W, FS.H);
    a.box(ctx, 190, 110, 900, 500, '#2b1a44', C().gold, 6, 20);
    a.filete(ctx, 190, 110, 900, 500);
    if (S.ask.walk) {
      a.shout(ctx, 'WALK AWAY?', 640, 200, 70, 800);
      a.wrap(ctx, 'Nobody joins your crew. Whoever you leave behind may turn up somewhere you will not like.', 640, 330, 27, '#ffffff', 720, 4, { mid: true });
      return;
    }
    const f = cards().find((c) => c.id === S.ask.id);
    if (!f) return;
    a.shout(ctx, 'SIGN ' + upper(f.n) + '?', 640, 178, 60, 820);
    a.person(ctx, f, 640, 420, 2.2, myKit(), 'cheer', S.t);
    a.say(ctx, (POS[f.pos] || POS.fwd)[0] + '  ·  ' + f.ovr, 420, 300, 30, (POS[f.pos] || POS.fwd)[1], 300);
    a.say(ctx, f.special ? f.special.name : '', 860, 300, 28, C().yellow, 300);
    a.say(ctx, 'They join for good.', 640, 458, 22, '#ffffff', 700, { font: a.SANS });
  }

  // ---------------------------------------------------------------- champions
  function turnPage() {
    S.page++;
    S.pageT = S.t;
    S.since = S.t;
    S.focus = '';
    sfx('ok');
  }
  function championItems() {
    const home = () => send({ a: 'map' });
    if (!S.vm.champion) return [toMap()];
    if (S.page < 2) return [main('more', 940, 636, 316, 68, 'NEXT ▶', turnPage, { size: 34 })];
    if (!nextPlace()) return [main('back', 450, 640, 380, 66, 'BACK TO THE STREET', home, { size: 30 })];
    return [item('back', 250, 640, 380, 66, 'BACK TO THE STREET', home, { size: 30 }), travel('next', 650, 640, 380, 66, { first: true, fill: '#ffe600', fg: '#1b1024', size: 30 })];
  }
  function confetti(ctx, t) {
    const colors = ['#ffe600', '#19e6ff', '#6dfc9a', '#ff7ad9', '#ff6b5a'];
    for (let i = 0; i < 90; i++) {
      const x = (i * 197) % FS.W;
      const y = ((i * 83 + t * (70 + (i % 7) * 24)) % (FS.H + 40)) - 20;
      ctx.save();
      ctx.translate(x + Math.sin(t * 2 + i) * 14, y);
      ctx.rotate(t * 3 + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-6, -3, 12, 6);
      ctx.restore();
    }
  }
  function party(ctx, ch) {
    const a = A();
    a.layer(ctx, 'wall', 'party', (g) => {
      g.drawImage(FS.Venues.get('bue'), 0, 0, FS.W, FS.H);
      g.fillStyle = 'rgba(40,8,60,0.42)';
      g.fillRect(0, 0, FS.W, FS.H);
      a.wire(g, 0, 118, 1280, 110, 20, 'lights', 2);
    });
    const news = ch.news || {};
    a.shout(ctx, 'THE STREET IS YOURS', 640, 66, 88, 1100);
    a.paste(ctx, 260, 138, 760, 92, C().paper, 5);
    a.say(ctx, 'EL CHISME: ' + (news.title || 'CHAMPIONS'), 640, 168, 36, C().ink, 720, { italic: true });
    a.say(ctx, news.sub || '', 640, 207, 19, '#3a2a20', 720, { font: a.SANS });
    a.trophy(ctx, 430, 330 + Math.sin(S.t * 3) * 8, 1.5);
    (you().team || []).slice(0, 4).forEach((f, i) => {
      const x = 130 + i * 196;
      const hop = Math.abs(Math.sin(S.t * 4 + i * 1.4)) * 22;
      a.person(ctx, f, x, 560 - hop, 2, myKit(), 'cheer', S.t + i);
      a.box(ctx, x - 88, 578, 176, 34, C().plate, C().ink, 3, 10);
      a.say(ctx, upper(f.n), x, 596, 22, '#ffffff', 164);
    });
    // and him, sitting down about it
    ctx.fillStyle = 'rgba(20,4,34,0.4)';
    ctx.fillRect(946, 540, 290, 20);
    a.moo(ctx, 1090, 420, 0.82, { sad: true, t: S.t * 0.3 });
    a.box(ctx, 1052, 328, 60, 26, '#7fd4ff', C().ink, 3, 10); // ice on the sore spot
    a.say(ctx, 'ICE', 1082, 342, 15, C().ink, 50);
    const moo = (ch.lines || []).find((l) => l.who === 'moo');
    a.bubble(ctx, moo ? moo.text : 'Big Moo needs a moment.', 886, 248, 370, 60, 1076, 346, 19, 2);
    confetti(ctx, S.t);
  }
  function numbers(ctx, ch) {
    const a = A();
    a.layer(ctx, 'wall', 'numbers', (g) => a.wall(g, '#5a2a52', 88));
    header(ctx, 'THE RUN', 'BUENOS AIRES, BY THE NUMBERS');
    const stat = (x, big, small) => {
      a.box(ctx, x, 100, 298, 130, C().plate, C().ink, 4, 14);
      a.shout(ctx, big, x + 149, 152, 64, 270, { color: '#ffffff' });
      a.say(ctx, small, x + 149, 207, 19, C().yellow, 276);
    };
    const stars = ch.stars || { got: 0, max: 24 };
    const rec = ch.record || { w: 0, l: 0 };
    stat(24, ch.played || 0, 'MATCHES PLAYED');
    stat(335, ch.won || 0, 'WINS');
    stat(646, rec.w + ' - ' + rec.l, 'AGAINST YOUR RIVAL');
    stat(957, stars.got + '/' + stars.max, '★ STARS');
    // the player of the chapter
    a.box(ctx, 24, 246, 360, 378, '#2b1a44', C().gold, 5, 18);
    a.say(ctx, 'PLAYER OF THE STREET', 204, 272, 22, C().gold, 330, { italic: true });
    if (ch.mvp) {
      a.person(ctx, ch.mvp, 204, 542, 2.6, myKit(), 'cheer', S.t);
      a.say(ctx, upper(ch.mvp.n), 204, 570, 36, '#ffffff', 330, { italic: true });
      a.say(ctx, ch.mvp.special ? ch.mvp.special.name : '', 204, 604, 19, C().yellow, 330);
    }
    a.box(ctx, 400, 246, 432, 378, C().plate, C().ink, 4, 18);
    a.say(ctx, 'ON THE SHELF', 616, 272, 22, C().gold, 400, { italic: true });
    const cups = (S.vm.trophies || []).slice(0, 4);
    if (!cups.length) a.say(ctx, 'An empty shelf, and pride.', 616, 430, 20, C().soft, 390, { font: a.SANS });
    cups.forEach((c, i) => {
      const y = 298 + i * 80;
      a.box(ctx, 414, y, 404, 72, 'rgba(255,255,255,0.08)', null, 0, 10);
      a.say(ctx, c.icon || '🏆', 448, y + 37, 34, '#ffffff', 46);
      a.say(ctx, upper(c.name), 482, y + 24, 21, C().yellow, 326, { align: 'left' });
      a.wrap(ctx, c.text || '', 482, y + 52, 15, '#ffffff', 326, 1, { align: 'left', mid: true });
    });
    a.box(ctx, 848, 246, 408, 378, C().plate, C().ink, 4, 18);
    a.say(ctx, 'LAST WORDS', 1052, 272, 22, C().gold, 370, { italic: true });
    (ch.lines || []).slice(0, 4).forEach((l, i) => {
      const sp = speaker(l.who);
      const y = 300 + i * 80;
      a.say(ctx, upper(sp.name), 866, y + 6, 18, sp.color, 372, { align: 'left' });
      a.wrap(ctx, '“' + l.text + '”', 866, y + 30, 16, '#ffffff', 372, 2, { align: 'left' });
    });
  }
  function night(ctx) {
    const a = A();
    ctx.fillStyle = a.grad(ctx, 0, 0, 0, 720, [[0, '#050920'], [0.65, '#1b2a5c'], [1, '#4a3a6a']]);
    ctx.fillRect(0, 0, 1280, 720);
    const r = a.seeded(4);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 130; i++) {
      ctx.globalAlpha = 0.3 + r() * 0.7;
      ctx.fillRect(r() * 1280, r() * 430, 2, 2);
    }
    ctx.globalAlpha = 1;
    a.glow(ctx, 190, 130, 120, 'rgba(255,240,200,0.5)');
    ctx.fillStyle = '#fff2c8';
    ctx.beginPath();
    ctx.arc(190, 130, 46, 0, FS.TAU);
    ctx.fill();
    // a tower, far off
    a.glow(ctx, 960, 330, 190, 'rgba(255,190,90,0.3)');
    ctx.strokeStyle = '#e8b45a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(906, 480);
    ctx.quadraticCurveTo(950, 380, 956, 200);
    ctx.lineTo(964, 200);
    ctx.quadraticCurveTo(970, 380, 1014, 480);
    ctx.moveTo(960, 200);
    ctx.lineTo(960, 164);
    ctx.moveTo(928, 420);
    ctx.lineTo(992, 420);
    ctx.moveTo(944, 340);
    ctx.lineTo(976, 340);
    ctx.stroke();
    // roofs and lit windows
    ctx.fillStyle = '#0d0b24';
    for (let x = -20; x < 1300; x += 70 + r() * 60) {
      const h = 80 + r() * 90;
      ctx.fillStyle = '#0d0b24';
      ctx.fillRect(x, 560 - h, 66 + r() * 60, h);
      ctx.fillStyle = 'rgba(255,205,110,0.75)';
      for (let i = 0; i < 3; i++) if (r() < 0.6) ctx.fillRect(x + 10 + i * 18, 560 - h + 16, 9, 12);
    }
    ctx.fillStyle = '#1a1230';
    ctx.fillRect(0, 556, 1280, 164);
    ctx.fillStyle = '#2b2048';
    ctx.fillRect(0, 556, 1280, 10);
  }
  function pigeon(ctx, x, y, flap) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = C().ink;
    ctx.lineWidth = 4;
    ctx.fillStyle = '#8d93b8';
    ctx.beginPath();
    ctx.ellipse(0, -34, 46, 30, -0.15, 0, FS.TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath(); // tail
    ctx.moveTo(38, -38);
    ctx.lineTo(80, -52);
    ctx.lineTo(74, -26);
    ctx.lineTo(36, -22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6a7098'; // wing
    ctx.beginPath();
    ctx.ellipse(8, -36 - flap * 22, 30, 14 + flap * 8, -0.2 - flap * 0.8, 0, FS.TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9aa0c4';
    ctx.beginPath();
    ctx.arc(-34, -66, 22, 0, FS.TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5fd0a8';
    ctx.fillRect(-42, -50, 22, 7);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(-54, -70);
    ctx.lineTo(-74, -62);
    ctx.lineTo(-52, -58);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-40, -70, 7, 0, FS.TAU);
    ctx.fill();
    ctx.fillStyle = C().ink;
    ctx.beginPath();
    ctx.arc(-42, -69, 3.5, 0, FS.TAU);
    ctx.fill();
    ctx.strokeStyle = '#ff8a5c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(-12, 10);
    ctx.moveTo(14, -8);
    ctx.lineTo(16, 10);
    ctx.stroke();
    ctx.restore();
  }
  function paris(ctx) {
    const a = A();
    a.layer(ctx, 'wall', 'night', night);
    a.say(ctx, 'MEANWHILE, A VERY LONG WAY FROM HERE...', 640, 56, 26, '#cfd8ff', 900, { italic: true });
    const t = S.t - S.pageT;
    const k = FS.clamp(t / 1.5, 0, 1);
    const ease = 1 - (1 - k) * (1 - k);
    const x = FS.lerp(1340, 500, ease);
    const y = FS.lerp(140, 548, ease) - Math.sin(ease * Math.PI) * 70;
    pigeon(ctx, x, y, k < 1 ? Math.abs(Math.sin(t * 16)) : 0);
    if (t > 1.8) a.bubble(ctx, t > 3.2 ? 'COO. Over here the pitches have no dirt. Bring bread anyway.' : 'COO.', 170, 290, 420, 120, x - 56, 466, t > 3.2 ? 27 : 44, 3);
    if (t > 3.8) {
      a.shout(ctx, 'CHAPTER 3: PARIS', 640, 604, 56, 700, { color: '#ffffff', shadow: '#1f4fbf' });
    }
  }
  function championBg(ctx) {
    const ch = S.vm.champion;
    if (!ch) {
      A().wall(ctx, '#5a2a52', 88);
      A().wrap(ctx, 'No champions yet. Big Moo is still standing.', 640, 360, 34, '#ffffff', 800, 3, { mid: true });
      return;
    }
    if (S.page === 0) party(ctx, ch);
    else if (S.page === 1) numbers(ctx, ch);
    else paris(ctx);
  }

  // ---------------------------------------------------------------- the screens
  const SCREENS = {
    map: { items: mapItems, bg: mapBg, top: mapTop },
    event: { items: eventItems, bg: eventBg },
    bracket: { items: bracketItems, bg: bracketBg },
    paper: { items: paperItems, bg: paperBg },
    offer: { items: offerItems, bg: offerBg, over: offerOver },
    champion: { items: championItems, bg: championBg },
  };
  const ready = () => SCREENS[S.screen] && S.vm;
  const list = () => (ready() ? SCREENS[S.screen].items() : []);
  function focused(items) {
    return items.find((b) => b.id === S.focus) || items.find((b) => b.first) || items.find((b) => b.id !== 'back') || items[0];
  }
  // For the checks. on: Enter presses this one.
  V.items = () => {
    const items = list();
    const f = focused(items);
    return items.map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, label: b.label, off: false, on: b === f }));
  };

  V.draw = function (ctx) {
    if (!ready()) return;
    const sc = SCREENS[S.screen];
    const items = sc.items();
    const f = focused(items);
    const ring = S.keys && !(FS.Touch && FS.Touch.on) && f;
    ctx.save();
    sc.bg(ctx, items);
    // What is under a second yes is drawn, but not on offer.
    if (S.ask) {
      cards().forEach((c, i, all) => {
        const b = cardBox(i, all.length);
        card(ctx, c, { x: b[0], y: b[1], w: b[2], h: b[3] }, false);
      });
      sc.over(ctx);
    }
    for (const b of items) paint(ctx, b, !!ring && b === f);
    if (sc.top) sc.top(ctx);
    if (ring) {
      const lift = f.id.startsWith('card:') ? 8 : 0;
      const tall = f.id.startsWith('stop:') && f.first && f.h < 200 ? f.h + 34 : f.h + 14; // round the UP NEXT plate too
      A().box(ctx, f.x - 7, f.y - 7 - lift, f.w + 14, tall, null, C().ink, 9, 19);
      A().box(ctx, f.x - 7, f.y - 7 - lift, f.w + 14, tall, null, Math.floor(S.t * 5) % 2 ? '#ffffff' : '#19e6ff', 5, 19);
    }
    ctx.restore();
  };

  // The end of the match, over the full-time screen: [250, 344, 780, 262].
  V.drawResult = function (ctx, t, o) {
    if (!o) return;
    const a = A();
    ctx.save();
    a.box(ctx, 250, 344, 780, 262, '#1c0c2e', o.won ? C().green : C().red, 5, 16); // solid: the match's figures are under it
    a.filete(ctx, 250, 344, 780, 262, 'rgba(255,197,49,0.8)');
    const news = o.news || {};
    a.shout(ctx, news.title || (o.won ? 'YOU WON' : 'YOU LOST'), 640, 376, 36, 700);
    const line = news.sub || (o.lines && o.lines[0] && o.lines[0].text) || '';
    a.say(ctx, line, 640, 411, 18, '#fff2d0', 720, { font: a.SANS });
    (o.stars || []).slice(0, 3).forEach((s, i) => {
      const x = 390 + i * 250;
      if (s.got && !s.had) stamp(ctx, x, 448, 24, true, 0.4 + i * 0.35, t, '#fff2b0');
      else a.star(ctx, x, 448, 24, s.got ? C().gold : '#453a58', s.got ? '#fff2b0' : '#a89cc0');
      a.wrap(ctx, s.text, x, 496, 16, s.got ? '#ffffff' : '#a99cc0', 232, 2, { mid: true });
    });
    // every prize, three across
    const won = o.rewards || [];
    if (!won.length) a.say(ctx, o.replay ? 'Nothing new this time.' : 'No prizes today.', 640, 560, 18, C().soft, 700, { font: a.SANS, italic: true });
    const rows = Math.ceil(won.length / 3);
    const h = Math.min(34, Math.floor((76 - (rows - 1) * 4) / Math.max(1, rows)));
    won.forEach((w, i) => {
      // a last row that is not full sits in the middle
      const wide = Math.min(3, won.length - Math.floor(i / 3) * 3);
      const x = 640 - (wide * 252 - 6) / 2 + (i % 3) * 252;
      const y = 522 + Math.floor(i / 3) * (h + 4);
      prize(ctx, w, x, y, 246, h);
      a.say(ctx, upper(w.name), x + 40, y + h / 2 + 1, 17, C().yellow, 198, { align: 'left' });
    });
    ctx.restore();
  };

  // ---------------------------------------------------------------- input
  const early = () => S.t - S.since < 0.25;
  const animating = () => S.screen === 'paper' && !paperDone();

  V.tap = function (x, y) {
    if (!ready() || S.sent || early()) return;
    S.keys = false;
    if (animating()) {
      S.t = PAPER_DONE;
      S.since = S.t - 0.1; // the same finger must not also press CONTINUE
      return;
    }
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
    if (S.ask) return cancel();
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

  // A sound for something that happens by itself, once.
  function beat(name, at, sound) {
    if (S.t >= at && !S.heard[name]) {
      S.heard[name] = true;
      sfx(sound);
    }
  }
  function sounds() {
    if (S.screen === 'paper') {
      beat('slam', 0.6, 'boom');
      const stars = (outcome() && outcome().stars) || [];
      stars.forEach((s, i) => s.got && !s.had && beat('star' + i, 1.1 + i * 0.4, 'star'));
    } else if (S.screen === 'champion' && S.page === 0) beat('cup', 0.2, 'full');
  }

  V.step = function (M, dt) {
    if (!ready()) return;
    S.t += dt;
    sounds();
    if (S.sent) return;
    const dx = M.right ? 1 : M.left ? -1 : 0;
    const dy = M.down ? 1 : M.up ? -1 : 0;
    if (!dx && !dy && !M.ok && !M.back) return;
    const first = !S.keys;
    S.keys = true;
    if (early()) return;
    if (M.back) return back();
    if (animating()) {
      if (M.ok) {
        S.t = PAPER_DONE;
        S.since = S.t - 0.1;
      }
      return;
    }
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

  FS.BueView = V;
})();
