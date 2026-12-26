'use strict';
// World Tour, Venezuela: the screens. An album of barajitas on a table in the patio.
// docs/legends/venezuela-interface.md. It draws what it is given and turns taps and
// keys into actions. Nothing else.
(function () {
  const FS = window.FS;
  const PAPER_DONE = 1.7; // the sticker is in and the stars are on
  const TAU = Math.PI * 2;
  const V = {};
  V.on = () => {};
  V.screen = '';

  const S = {
    screen: '',
    vm: null,
    extra: {},
    t: 0, // seconds on this screen
    since: 0, // when what is on show came up: presses that early are ignored
    focus: '',
    keys: false,
    sent: false, // an action has gone, and nobody has answered yet
    line: 0, // which speech bubble
    page: 0, // champion: the photo, then its back
    pick: '', // post: which card is in hand
    heard: {},
  };

  const R = () => FS.Render;
  const A = () => FS.VenezuelaArt;
  const C = () => FS.VenezuelaArt.C;
  const sfx = (n) => FS.Audio && FS.Audio.sfx(n);

  // ---------------------------------------------------------------- showing
  function fresh() {
    S.since = S.t;
    S.sent = false;
  }
  V.open = function (screen, vm, extra) {
    V.screen = S.screen = screen;
    S.vm = vm || null;
    S.extra = extra || {};
    S.t = 0;
    S.focus = '';
    S.line = 0;
    S.page = 0;
    S.pick = '';
    S.heard = {};
    fresh();
  };
  V.refresh = function (vm, extra) {
    S.vm = vm || S.vm;
    if (extra) S.extra = extra;
    fresh();
  };

  // ---------------------------------------------------------------- what the view model says, safely
  const list = (a) => (Array.isArray(a) ? a.filter(Boolean) : []);
  const events = () => list(S.vm && S.vm.events);
  const eventOf = (e) => events().find((x) => x.e === e) || null;
  const nextEvent = () => events().find((x) => x.state === 'next') || null;
  const posts = () => list(S.vm && S.vm.posts).slice(0, 3);
  const stickerOf = (id) => list(S.vm && S.vm.stickers).find((s) => s.id === id) || { id, state: 'empty', title: '', text: '' };
  const you = () => (S.vm && S.vm.you) || {};
  const rival = () => (S.vm && S.vm.rival) || null;
  const myKit = () => (you().origin && you().origin.kit) || FS.TEAMS[0];
  const rivalKit = () => (rival() && rival().origin && rival().origin.kit) || FS.TEAMS[1];
  const upper = (s) => String(s || '').toUpperCase();
  const stars = () => (S.vm && S.vm.stars) || { got: 0, max: 9 };
  const career = () => (S.vm && S.vm.career) || null;
  const champ = () => (S.vm && S.vm.champion) || null;
  const outcome = () => S.extra.outcome || null;
  const current = () => eventOf(S.extra.e) || nextEvent() || events()[0] || null;
  const scoreOf = (r) => (r && r.score ? r.score[0] + ' - ' + r.score[1] + (r.pens ? '  (PENS ' + r.pens[0] + '-' + r.pens[1] + ')' : '') : '');
  const still = () => A().still();

  // The stickers of the sheet, in the order of the trip.
  const NAMES = { patio: 'LA REPETIDA', cabina: 'ÚLTIMA CABINA', rayo: 'RELÁMPAGO', viento: 'A FAVOR DEL VIENTO', derbi: 'LA QUE FALTA', salto: 'LA CASCADA' };
  const NUMS = { patio: '1', cabina: '2', rayo: '3', viento: '4', derbi: '6', salto: '8' };
  const PLACES = { patio: 'CARACAS', cabina: 'MÉRIDA', rayo: 'LAKE MARACAIBO', viento: 'EL YAQUE', derbi: 'CARACAS, BY NIGHT', salto: 'CANAIMA' };

  const isPost = (id) => ['cabina', 'rayo', 'viento'].includes(id);

  // Who is talking: their face, kit, name and colour.
  function speaker(who) {
    const c = C();
    if (who === 'kid') return { kid: true, name: 'THE KID AT THE FENCE', color: '#a8551a' };
    if (who === 'you') {
      const f = you().captain;
      return { face: f, kit: myKit(), name: (f && f.n) || 'YOU', color: c.teal };
    }
    if (who === 'rival') {
      const f = rival() && rival().captain;
      return { face: f, kit: rivalKit(), name: (f && f.n) || 'YOUR RIVAL', color: c.wine };
    }
    const ev = events().find((x) => x.foe && x.foe.id === who);
    if (ev) return { face: ev.foe.captain, kit: ev.foe.kit, name: ev.foe.name, color: c.plum };
    const P = FS.VenezuelaCast && FS.VenezuelaCast.PEOPLE && FS.VenezuelaCast.PEOPLE[who];
    return { face: null, kit: null, name: (P && P.n) || upper(who), color: c.plum };
  }

  // ---------------------------------------------------------------- buttons
  // Nothing to press is shorter than this: 44 px on a phone held sideways.
  const TALL = 82;
  // o: kind ('main' | 'plain'), size, first (where the focus starts), draw(ctx, item)
  const item = (id, x, y, w, h, label, act, o) => Object.assign({ id, x, y, w, h, label, act }, o);
  const main = (id, x, y, w, h, label, act, o) => item(id, x, y, w, h, label, act, Object.assign({ first: true, kind: 'main', size: 30 }, o));
  const toSheet = (y) => item('back', 20, y === undefined ? 10 : y, 164, TALL, '◀ SHEET', () => send({ a: 'map' }), { size: 22 });

  function paint(ctx, b) {
    if (b.draw) return b.draw(ctx, b);
    const a = A();
    const c = C();
    const big = b.kind === 'main';
    const beat = big && !still() ? Math.sin(S.t * 4) : 0;
    a.box(ctx, b.x + 4, b.y + 7, b.w, b.h, 'rgba(36,10,16,0.4)', 14);
    if (big) {
      a.box(ctx, b.x, b.y, b.w, b.h, c.wine, 14);
      a.box(ctx, b.x + 5, b.y + 5, b.w - 10, b.h - 10, null, 10, '#ffd98a', 2.5 + beat * 0.8);
      a.say(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 30, c.white, b.w - 30);
    } else {
      a.box(ctx, b.x, b.y, b.w, b.h, b.fill || c.paper, 12, '#6a4434', 2.5);
      a.say(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 24, c.ink, b.w - 20);
    }
    if (b.badge) {
      a.ell(ctx, b.x + b.w - 8, b.y + 6, 17, 17, c.red);
      a.say(ctx, b.badge, b.x + b.w - 8, b.y + 7, 18, c.white, 28);
    }
  }
  function send(a) {
    S.sent = true;
    sfx(a.a === 'back' || a.a === 'map' ? 'back' : 'ok');
    V.on(a);
  }
  // Something changes on this screen: give the finger a moment to lift.
  function move(change, sound) {
    change();
    S.since = S.t;
    sfx(sound || 'ok');
  }

  // ---------------------------------------------------------------- shared pieces
  // A paper banner with the heading of the screen.
  function banner(ctx, title, sub, x, w) {
    const a = A();
    const c = C();
    x = x === undefined ? 250 : x;
    w = w || 780;
    a.paper(ctx, x, 10, w, sub ? 76 : 64, { fill: c.paper });
    a.tape(ctx, x + 8, 20, 70, -0.6);
    a.tape(ctx, x + w - 8, 20, 70, 0.6);
    a.say(ctx, title, x + w / 2, sub ? 38 : 43, sub ? 34 : 38, c.ink, w - 90);
    if (sub) a.say(ctx, sub, x + w / 2, 68, 18, c.red, w - 60, { font: a.BODY });
  }
  function portrait(ctx, sp, x, y, r) {
    const a = A();
    ctx.save();
    a.ell(ctx, x, y, r, r, '#f2c98a');
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    if (sp.kid) a.kid(ctx, x, y + r * 2, r / 25, S.t);
    else if (sp.face) a.person(ctx, sp.face, x - 1, y + r * 2.1, r / 29, sp.kit, 'idle', S.t, { noShadow: true });
    else R().emoji(ctx, '💬', x, y, r);
    ctx.restore();
    ctx.strokeStyle = sp.color || C().ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
  }
  const linesOf = (ev) => (ev && ev.state !== 'locked' ? list(ev.scene) : []);
  // One line of talk at a time; tap for the next.
  function talk(all, x, y, w, h) {
    if (!all.length) return [];
    const next = () => {
      S.line = (S.line + 1) % all.length;
      sfx('menu');
    };
    return [item('talk', x, y, w, h, 'NEXT LINE', next, { draw: (ctx, b) => talkBar(ctx, b, all) })];
  }
  function talkBar(ctx, b, all) {
    const a = A();
    const c = C();
    const l = all[S.line % all.length] || { who: '', text: '' };
    const sp = speaker(l.who);
    a.paper(ctx, b.x, b.y, b.w, b.h, { fill: c.white, r: 18 });
    const r = Math.min(46, b.h / 2 - 14);
    portrait(ctx, sp, b.x + 18 + r, b.y + b.h / 2, r);
    const tx = b.x + 32 + r * 2;
    a.say(ctx, upper(sp.name), tx, b.y + 24, 18, sp.color, b.x + b.w - tx - 70, { align: 'left' });
    a.wrap(ctx, l.text, tx, b.y + b.h / 2 + 14, 22, c.ink, b.x + b.w - tx - 20, 3, { align: 'left', mid: true });
    if (all.length > 1) a.say(ctx, (S.line % all.length) + 1 + '/' + all.length + ' ▶', b.x + b.w - 38, b.y + 24, 18, c.soft, 60);
  }
  function starRow(ctx, got, x, y, r) {
    for (let i = 0; i < 3; i++) A().star(ctx, x + (i - 1) * r * 2.4, y, r, got[i] && got[i].got);
  }
  // Three stars and what each one asks.
  function starList(ctx, stars3, x, y, w, row, size) {
    const a = A();
    const c = C();
    list(stars3)
      .slice(0, 3)
      .forEach((s, i) => {
        const cy = y + row * (i + 0.5);
        a.star(ctx, x + 18, cy, 14, s.got);
        a.wrap(ctx, s.text, x + 42, cy, size || 19, s.got ? '#7a5408' : c.ink, w - 48, 2, { align: 'left', mid: true });
      });
  }

  // ---------------------------------------------------------------- map: the sheet
  const SLOT = { patio: [44, 170, 168, 232], cabina: [236, 184, 150, 206], rayo: [398, 184, 150, 206], viento: [560, 184, 150, 206], derbi: [734, 170, 168, 232], salto: [926, 172, 312, 228] };
  const HOME = ['patio', 'cabina', 'rayo', 'viento', 'derbi', 'salto'];
  const stageNow = () => (S.vm && S.vm.stage) || 'match';
  function slotItem(id) {
    const [x, y, w, h] = SLOT[id];
    const ev = eventOf(id);
    const act = () => send({ a: 'open', e: id });
    return item('slot:' + id, x, y, w, h, NAMES[id], act, { draw: (ctx, b) => slot(ctx, b, id) });
  }
  function mapItems() {
    const out = [item('back', 20, 10, 130, TALL, '◀ BACK', () => send({ a: 'back' }), { size: 22 }), item('crew', 1130, 10, 130, TALL, 'MY CREW', () => send({ a: 'crew' }), { size: 21 })];
    const k = career();
    if (k && k.packs > 0) out.push(item('packs', 166, 10, 150, TALL, 'PACKS', () => send({ a: 'packs' }), { size: 21, badge: String(k.packs) }));
    if (k && k.training > 0) out.push(item('train', 964, 10, 150, TALL, 'TRAIN', () => send({ a: 'train' }), { size: 21, badge: String(k.training) }));
    for (const id of HOME) if (eventOf(id)) out.push(slotItem(id));
    out.push(...talk(list(S.vm.talk), 30, 552, 600, 150));
    const cleared = stageNow() === 'cleared';
    const ev = nextEvent();
    const two = (cleared && k && k.next) || (k && k.challenge);
    const h = two ? TALL : 112;
    const y = two ? 546 : 570;
    if (cleared) out.push(main('champion', 1004, y, 256, h, 'THE PHOTO ▶', () => send({ a: 'champion' })));
    else if (stageNow() === 'post') out.push(main('post', 1004, y, 256, h, 'POSTCARDS ▶', () => send({ a: 'post' }), { size: 27 }));
    else if (ev) out.push(main('next', 1004, y, 256, h, 'NEXT MATCH ▶', () => send({ a: 'open', e: ev.e }), { size: 27 }));
    if (cleared && k && k.next) out.push(item('travel', 1004, 634, 256, TALL, 'ON TO ' + upper(k.next.place) + ' ▶', () => send({ a: 'travel', id: k.next.id }), { size: 21 }));
    else if (k && k.challenge) out.push(item('rivalry', 1004, 634, 256, TALL, 'RIVAL CALLS ▶', () => send({ a: 'rivalry' }), { size: 21 }));
    return out;
  }
  function slot(ctx, b, id) {
    const a = A();
    const c = C();
    const { x, y, w, h } = b;
    const s = stickerOf(id);
    const ev = eventOf(id);
    const free = !!ev && ev.state === 'open'; // a town to choose, or the one you left
    const choosing = free && stageNow() === 'post';
    const next = !!ev && ev.state === 'next';
    if (next || choosing) {
      const pulse = still() ? 0.6 : 0.5 + 0.5 * Math.sin(S.t * 4);
      a.box(ctx, x - 9, y - 9, w + 18, h + 18, 'rgba(240,165,44,' + (0.3 + 0.3 * pulse).toFixed(2) + ')', 14);
    }
    const tilt = { patio: -0.035, cabina: -0.025, rayo: 0.03, viento: -0.02, derbi: 0.02, salto: -0.012 }[id];
    const o = { name: s.title || NAMES[id], num: NUMS[id], rot: tilt, kits: [myKit(), rivalKit()] };
    if (s.state === 'got') a.sticker(ctx, id, x, y, w, h, o);
    else if (s.state === 'flipped') {
      // Beaten: the kid has put it in upside down.
      a.sticker(ctx, id, x, y, w, h, Object.assign(o, { flipped: true }));
      a.stamp(ctx, '✔ BEATEN', x + w / 2, y + h * 0.4, 21, c.green, -0.14, w - 20);
    } else if (s.state === 'taken') {
      a.slot(ctx, x, y, w, h);
      a.bag(ctx, x + w / 2, y + h * 0.62, w / 270, rivalKit());
      a.sticker(ctx, id, x + w * 0.24, y + h * 0.3, w * 0.52, h * 0.5, { rot: 0.12 });
      a.say(ctx, 'ON THEIR BAG', x + w / 2, y + h - 22, 18, c.wine, w - 14);
      a.say(ctx, NAMES[id], x + w / 2, y + 26, 19, c.soft, w - 14);
    } else {
      a.slot(ctx, x, y, w, h);
      a.say(ctx, NUMS[id], x + w / 2, y + h * 0.42, Math.min(76, h * 0.3), 'rgba(122,84,60,0.42)', w - 16);
      a.say(ctx, NAMES[id], x + w / 2, y + h * 0.68, 19, c.soft, w - 18);
      if (choosing) a.say(ctx, 'in the post', x + w / 2, y + h * 0.8, 17, c.red, w - 18, { font: a.BODY, italic: true });
    }
    if (next || free) a.stamp(ctx, next ? 'NEXT' : choosing ? 'PICK ONE' : 'STILL OPEN', x + w / 2, y - 6, 18, c.red, -0.06, w - 30);
  }
  function mapBg(ctx) {
    const a = A();
    const c = C();
    const vm = S.vm;
    a.table(ctx);
    banner(ctx, upper(vm.name || 'FALTA UNA'), vm.short ? 'SHORT PREVIEW · six of the eight stops' : '', 340, 600);
    // the foldout sheet
    a.paper(ctx, 24, 98, 1232, 438, { folds: [392, 722] });
    a.tape(ctx, 34, 106, 96, -0.7);
    a.tape(ctx, 1246, 106, 96, 0.7);
    a.tape(ctx, 34, 528, 96, 0.7);
    a.tape(ctx, 1246, 528, 96, -0.7);
    a.say(ctx, 'THE ROAD TO THE LAST STICKER', 52, 124, 23, c.wine, 500, { align: 'left' });
    a.say(ctx, vm.status || '', 1228, 124, 21, c.ink, 600, { align: 'right', font: a.BODY });
    // the route: a dotted line from stop to stop
    ctx.setLineDash([3, 11]);
    a.line(ctx, [[212, 288], [236, 288]], c.red, 5);
    a.line(ctx, [[710, 288], [734, 288]], c.red, 5);
    a.line(ctx, [[902, 288], [926, 288]], c.red, 5);
    ctx.setLineDash([]);
    if (stageNow() !== 'post' && !events().some((q) => q.state === 'open')) a.say(ctx, 'THE POSTCARDS', 473, 160, 18, c.soft, 320);
    for (const id of HOME) {
      const [x, y, w, h] = SLOT[id];
      const mid = x + w / 2;
      const ev = eventOf(id);
      if (!ev) slot(ctx, { x, y, w, h }, id);
      a.say(ctx, PLACES[id], mid, 438, 19, c.ink, w + 8);
      if (ev) {
        starRow(ctx, list(ev.stars), mid, 468, 12);
        const word = ev.state === 'done' && ev.best ? (ev.won ? 'WON ' : 'LOST ') + scoreOf(ev.best) : ev.state === 'next' ? 'your next match' : ev.state === 'open' ? (stageNow() === 'post' ? 'this one?' : 'go, if you like') : stickerOf(id).state === 'taken' ? 'they went here' : 'not yet';
        a.say(ctx, word, mid, 501, 18, ev.state === 'next' || ev.state === 'open' ? c.red : c.soft, w + 6, { font: a.BODY });
      }
    }
    // what is left to win once it is over, or the latest letter
    if (stageNow() === 'cleared') {
      const left = events()
        .map((e) => [3 - list(e.stars).filter((s) => s.got).length, NAMES[e.e] || e.title])
        .filter((q) => q[0] > 0)
        .map((q) => q[0] + ' at ' + q[1]);
      a.say(ctx, left.length ? 'Stars still missing: ' + left.join(' · ') : 'Every star is in. The sheet is perfect.', 640, 524, 18, c.wine, 1150, { font: a.BODY });
    }
    letter(ctx, 652, 552, 328, 150);
  }
  // The postcards come with letters, signed with a number and nothing else.
  function letter(ctx, x, y, w, h) {
    const a = A();
    const c = C();
    const l = S.vm.letter;
    if (!l) return;
    a.paper(ctx, x, y, w, h, { fill: c.paper2, tilt: 0.012 });
    a.box(ctx, x + w - 52, y + 10, 40, 46, c.white, 3, '#9a7a5a', 2);
    a.say(ctx, l.from, x + w - 32, y + 34, 28, c.wine, 30);
    a.say(ctx, 'A LETTER', x + 18, y + 26, 18, c.soft, 180, { align: 'left' });
    a.wrap(ctx, l.text, x + 18, y + h / 2 + 8, 19, c.ink, w - 40, 3, { align: 'left', mid: true, italic: true, font: a.HEAD, weight: 'normal' });
    a.say(ctx, '— ' + l.from, x + w - 22, y + h - 18, 22, c.ink, 60, { align: 'right', italic: true });
  }

  // ---------------------------------------------------------------- post: three postcards, two trips
  const openPick = () => posts().some((p) => p.state === 'open');
  const openCards = () => posts().filter((p) => p.state === 'open');
  const picked = () => (openCards().find((p) => p.e === S.pick) || openCards()[0] || { e: '' }).e;
  function postItems() {
    const out = [toSheet(624)];
    const open = openPick();
    posts().forEach((p, i) => {
      const choose = () => {
        if (p.state !== 'open') return;
        move(() => (S.pick = p.e), 'menu');
        S.focus = 'take';
      };
      out.push(item('card:' + p.e, 28 + i * 412, 104, 400, 504, p.place, choose, { draw: (ctx, b) => postcard(ctx, b, p, i) }));
    });
    const p = posts().find((q) => q.e === picked());
    if (open && p) out.push(main('take', 370, 624, 540, TALL, 'GO TO ' + p.place + ' ▶', () => send({ a: 'open', e: p.e }), { size: 29 }));
    else out.push(main('done', 370, 624, 540, TALL, 'BACK TO THE SHEET ▶', () => send({ a: 'map' })));
    return out;
  }
  function postcard(ctx, b, p, i) {
    const a = A();
    const c = C();
    const { x, y, w, h } = b;
    const mine = openPick() ? p.e === picked() : p.state === 'picked';
    const tilt = mine ? 0 : i % 2 ? 0.01 : -0.01;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(tilt);
    ctx.translate(-x - w / 2, -y - h / 2);
    if (mine) a.box(ctx, x - 9, y - 9, w + 18, h + 18, c.mango, 12);
    a.paper(ctx, x, y, w, h, { fill: c.white });
    a.scene(ctx, p.e, x + 14, y + 14, w - 28, 280);
    // the stamp and its postmark
    a.box(ctx, x + w - 86, y + 24, 60, 70, c.paper, 3, '#c9a878', 2);
    a.icon(ctx, p.e, x + w - 56, y + 59, 1);
    ctx.strokeStyle = 'rgba(43,27,46,0.6)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(x + w - 100, y + 76, 24 + k * 5, 0.5, 2.3);
      ctx.stroke();
    }
    a.say(ctx, 'Saludos desde', x + 30, y + 36, 21, c.white, 220, { align: 'left', italic: true, halo: c.ink });
    a.say(ctx, p.place, x + 30, y + 68, 34, c.white, w - 150, { align: 'left', halo: c.ink, lw: 6 });
    a.say(ctx, p.title, x + w / 2, y + 320, 27, c.wine, w - 40);
    a.wrap(ctx, p.line, x + w / 2, y + 355, 18, c.ink, w - 50, 2, { mid: true });
    a.box(ctx, x + 18, y + 382, w - 36, 80, c.paper2, 8);
    a.say(ctx, 'YOU WOULD LEARN', x + 32, y + 398, 16, c.teal, 260, { align: 'left' });
    a.wrap(ctx, p.learn, x + 32, y + 434, 19, c.ink, w - 64, 2, { align: 'left', mid: true });
    const word = p.state === 'picked' ? '✔ YOU WENT' : openPick() && mine ? '✔ IN YOUR HAND' : openCards().length > 2 ? 'IN THE POST' : openPick() ? 'YOUR RIVAL WOULD TAKE THIS ONE' : 'YOUR RIVAL TOOK THIS ONE';
    a.say(ctx, word, x + w / 2, y + 480, 19, mine ? c.green : c.wine, w - 40);
    ctx.restore();
  }
  function postBg(ctx) {
    const a = A();
    a.table(ctx);
    const left = openCards().length;
    banner(ctx, left === 2 ? 'ONE TRIP LEFT' : 'THREE POSTCARDS, TWO TRIPS', 'Your rival brings home the trick of the one you leave', 260, 760);
  }

  // ---------------------------------------------------------------- reveal: what the rival took
  const stolen = () => posts().find((p) => p.state === 'taken') || null;
  const derbyTactic = () => {
    const ev = eventOf('derbi');
    const p = stolen();
    return (ev && ev.tactic) || (p && p.tactic) || null;
  };
  function revealItems() {
    return [toSheet(), main('derbi', 760, 614, 440, 82, 'ON TO THE DERBY ▶', () => send({ a: 'open', e: 'derbi' }))];
  }
  function revealBg(ctx) {
    const a = A();
    const c = C();
    const tactic = derbyTactic();
    const id = (stolen() && stolen().e) || (tactic && tactic.id) || 'rayo';
    a.table(ctx);
    banner(ctx, 'YOUR RIVAL TOOK THE LAST ONE', '', 250, 780);
    // the bag, and the sticker that turns over on it
    a.glow(ctx, 340, 320, 330, '255,214,140', 0.4);
    a.bag(ctx, 340, 398, 2.15, rivalKit());
    const k = still() ? 1 : FS.clamp((S.t - 0.35) / 0.55, 0, 1);
    const flip = Math.cos(k * Math.PI); // 1: its back, -1: its face
    ctx.save();
    ctx.translate(340, 312 - Math.sin(k * Math.PI) * 60);
    ctx.scale(Math.max(0.04, Math.abs(flip)), 1);
    if (flip > 0) {
      a.box(ctx, -108, -140, 216, 280, c.paper2, 10, '#9a7a5a', 3);
      a.say(ctx, '?', 0, 0, 110, 'rgba(122,84,60,0.5)', 180);
    } else a.sticker(ctx, id, -108, -140, 216, 280, { name: NAMES[id], num: NUMS[id], rot: 0.04, shine: still() ? 0.3 : (S.t - 0.9) * 0.9 });
    ctx.restore();
    // what they say about it
    const f = rival() && rival().captain;
    const sp = speaker('rival');
    a.paper(ctx, 40, 540, 620, 150, { fill: c.white, r: 18 });
    portrait(ctx, sp, 98, 615, 44);
    a.say(ctx, upper((f && f.n) || 'YOUR RIVAL'), 160, 566, 19, c.wine, 470, { align: 'left' });
    a.wrap(ctx, tactic ? tactic.line : '', 160, 628, 22, c.ink, 480, 3, { align: 'left', mid: true });
    // the trick, and the way through it
    a.paper(ctx, 690, 100, 550, 490);
    a.tape(ctx, 965, 102, 130, 0.03);
    if (tactic) {
      a.icon(ctx, tactic.id, 746, 162, 1.5);
      a.say(ctx, 'THEIR NEW TRICK', 796, 143, 18, c.soft, 420, { align: 'left' });
      a.say(ctx, tactic.name, 796, 180, 34, c.ink, 420, { align: 'left' });
      a.box(ctx, 718, 224, 494, 146, '#f6d9a0', 12, '#9a6a1e', 2.5);
      a.say(ctx, '⚠  WHAT THEY DO', 742, 252, 19, '#7a3d08', 440, { align: 'left' });
      a.wrap(ctx, tactic.warn, 742, 318, 27, c.ink, 450, 3, { align: 'left', mid: true });
      a.box(ctx, 718, 392, 494, 164, '#cfe8d2', 12, c.green, 2.5);
      a.say(ctx, '✔  THE WAY THROUGH', 742, 420, 19, '#14542c', 440, { align: 'left' });
      a.wrap(ctx, tactic.weak, 742, 492, 27, c.ink, 450, 3, { align: 'left', mid: true });
    } else a.say(ctx, 'They are keeping it to themselves.', 965, 340, 22, c.soft, 480);
  }

  // ---------------------------------------------------------------- event: the briefing
  function eventItems() {
    const ev = current();
    const out = [toSheet()];
    if (!ev) return out;
    out.push(...talk(linesOf(ev), 40, 450, 610, 142));
    if (ev.state === 'next' || ev.state === 'open') out.push(main('play', 420, 612, 440, 90, 'PLAY ▶', () => send({ a: 'play', e: ev.e, leg: '' }), { size: 40 }));
    else if (ev.state === 'done') {
      // A match already settled: ENTER goes back, not into it again.
      out.find((b) => b.id === 'back').first = true;
      out.push(item('play', 440, 616, 400, TALL, 'PLAY AGAIN', () => send({ a: 'play', e: ev.e, leg: '' }), { size: 28 }));
    }
    return out;
  }
  function eventBg(ctx) {
    const a = A();
    const c = C();
    const ev = current();
    a.table(ctx);
    if (!ev) return banner(ctx, 'NOTHING HERE YET', '');
    banner(ctx, ev.title, ev.place + '  ·  STOP ' + ev.n + ' OF ' + Math.max(events().length, ev.n) + (ev.state === 'done' && ev.best ? '  ·  ' + (ev.won ? 'WON ' : 'LOST ') + scoreOf(ev.best) : ''), 260, 760);
    // a photo of the court, taped up
    a.paper(ctx, 40, 102, 610, 332, { fill: c.white, tilt: -0.008 });
    a.court(ctx, ev.court, 52, 114, 586, 308, 0, 0, 1280, 672);
    a.tape(ctx, 60, 112, 100, -0.7);
    a.tape(ctx, 630, 112, 100, 0.7);
    // the other crew
    const foe = ev.foe;
    a.paper(ctx, 680, 100, 560, 224);
    if (foe) {
      a.say(ctx, foe.name, 704, 128, 28, c.ink, 340, { align: 'left' });
      a.say(ctx, foe.nick, 1218, 128, 19, c.wine, 200, { align: 'right' });
      const team = list(foe.team).slice(0, 4);
      team.forEach((f, i) => {
        const x = 746 + i * 134;
        a.person(ctx, f, x, 252, 1.12, foe.kit, i === 1 ? 'cheer' : 'idle', S.t + i);
        a.say(ctx, f.n, x, 268, 16, c.ink, 128, { font: a.BODY });
      });
      a.wrap(ctx, ev.blurb || foe.bio, 960, 300, 17, c.soft, 520, 2, { mid: true });
    }
    // the stars
    a.paper(ctx, 680, 336, 560, 156);
    starList(ctx, ev.stars, 700, 340, 530, 48, 20);
    // the trick to beat, or what the next try does for you, or the idea of the match
    const t = ev.tactic;
    const coach = ev.coach || ev.retry;
    a.paper(ctx, 680, 504, 560, 96, { fill: t ? '#f6d9a0' : coach ? '#cfe8d2' : c.paper2 });
    if (t) {
      a.icon(ctx, t.id, 720, 552, 1.15);
      a.say(ctx, 'THEY PLAY ' + t.name, 756, 524, 19, c.wine, 460, { align: 'left' });
      a.wrap(ctx, t.warn, 756, 552, 17, c.ink, 466, 1, { align: 'left' });
      a.wrap(ctx, '✔ ' + t.weak, 756, 580, 17, '#14542c', 466, 1, { align: 'left' });
    } else {
      a.say(ctx, coach ? 'A SECOND LOOK, SLOWER' : 'THE IDEA', 700, 526, 18, coach ? '#14542c' : c.wine, 500, { align: 'left' });
      a.wrap(ctx, (coach && ev.help) || ev.twist || '', 700, 566, 21, c.ink, 520, 2, { align: 'left', mid: true });
    }
    if (ev.state === 'locked') {
      a.paper(ctx, 380, 616, 520, 80);
      a.say(ctx, isPost(ev.e) && stickerOf(ev.e).state === 'taken' ? 'Your rival went here. It opens after the derby.' : 'Not yet. Finish the matches before it.', 640, 657, 22, c.ink, 490);
    } else if (ev.reward) a.stamp(ctx, 'PRIZE: ' + upper(ev.reward), 1060, 656, 20, c.wine, -0.04, 300);
  }

  // ---------------------------------------------------------------- paper: the sticker goes in
  const paperDone = () => still() || S.t >= PAPER_DONE;
  const NEXT = { post: 'TO THE POSTCARDS ▶', reveal: 'WHAT THEY TOOK ▶', champion: 'THE LAST PHOTO ▶', map: 'BACK TO THE SHEET ▶' };
  function paperItems() {
    const o = outcome();
    return [main('next', 850, 620, 390, TALL, NEXT[o && o.next] || NEXT.map, () => send({ a: 'next' }), { size: 27 })];
  }
  // The sticker of an outcome, big, with its page round it. k: 0..1 as it is pressed in.
  function pasted(ctx, o, x, y, w, h, k) {
    const a = A();
    const c = C();
    const s = o.sticker || { id: o.e, state: 'got' };
    const id = s.id || o.e;
    a.slot(ctx, x, y, w, h, NUMS[id]);
    if (s.state === 'empty') {
      a.say(ctx, 'STILL EMPTY', x + w / 2, y + h * 0.74, 24, c.wine, w - 20);
      return;
    }
    if (k <= 0) return;
    const big = 1 + (1 - FS.easeOutCubic(k)) * 0.55;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2.5);
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(big, big);
    a.sticker(ctx, id, -w / 2, -h / 2, w, h, { name: s.title || NAMES[id], num: NUMS[id], rot: -0.03, kits: [myKit(), rivalKit()], shine: still() ? 0.3 : (S.t - 0.8) * 1.1 });
    ctx.restore();
    if (k >= 1) {
      a.tape(ctx, x + w / 2, y - 2, 110, 0.05);
      a.tape(ctx, x + w / 2 + 6, y + h + 2, 90, -0.04);
    }
  }
  function paperBg(ctx) {
    const a = A();
    const c = C();
    const o = outcome();
    a.table(ctx);
    if (!o) return banner(ctx, 'NO RESULT', '');
    banner(ctx, (o.won ? 'YOU WON ' : 'YOU LOST ') + scoreOf(o), (NAMES[o.e] || '') + (o.replay ? '  ·  REPLAY' : ''), 260, 760);
    a.paper(ctx, 40, 102, 420, 598);
    const k = still() ? 1 : FS.clamp((S.t - 0.25) / 0.4, 0, 1);
    pasted(ctx, o, 100, 130, 300, 400, k);
    a.wrap(ctx, o.memory || (o.sticker && o.sticker.text) || '', 250, 582, 22, c.ink, 370, 3, { mid: true, italic: true, font: a.HEAD, weight: 'normal' });
    if (o.tactic && o.tactic.beaten) {
      // Their trick, upside down in the album.
      a.sticker(ctx, o.tactic.id, 66, 612, 62, 76, { flipped: true });
      a.say(ctx, o.tactic.name + ': BEATEN', 140, 650, 19, c.green, 300, { align: 'left' });
    } else if (o.tactic) a.say(ctx, o.tactic.name + ' is still theirs', 250, 660, 19, c.wine, 370);
    // the stars, one by one
    a.paper(ctx, 480, 102, 760, 184);
    list(o.stars)
      .slice(0, 3)
      .forEach((s, i) => {
        const x = 608 + i * 253;
        const isNew = s.got && !s.had;
        const up = still() ? 1 : FS.clamp((S.t - 0.6 - i * 0.3) / 0.25, 0, 1);
        const on = s.had || (s.got && up >= 1);
        a.star(ctx, x, 150, 30 * (isNew && up > 0 && up < 1 ? 1 + (1 - up) * 0.9 : 1), on);
        if (isNew && on) a.stamp(ctx, 'NEW', x + 46, 128, 16, c.red, 0.2, 60);
        a.wrap(ctx, s.text, x, 228, 19, on ? '#7a5408' : c.soft, 228, 3, { mid: true });
      });
    // what people say
    a.paper(ctx, 480, 298, 760, 168, { fill: c.white });
    list(o.lines)
      .slice(0, 2)
      .forEach((l, i) => {
        const y = 340 + i * 82;
        const sp = speaker(l.who);
        portrait(ctx, sp, 524, y, 32);
        a.say(ctx, upper(sp.name), 570, y - 17, 17, sp.color, 640, { align: 'left' });
        a.wrap(ctx, l.text, 570, y + 12, 20, c.ink, 650, 2, { align: 'left', mid: true });
      });
    // everything the match earned
    const got = list(o.rewards);
    a.paper(ctx, 480, 478, 760, 126, { fill: c.paper2 });
    if (got.length) a.say(ctx, 'IN THE KIT BAG', 504, 492, 16, c.soft, 300, { align: 'left' });
    if (!got.length) a.say(ctx, o.coach ? 'Coached try: the same sticker, the same stars.' : o.moved === false ? 'The last one has to be won. It will wait.' : 'Glued in. No extra prizes this time.', 860, 541, 21, c.soft, 720);
    else {
      const cols = got.length > 3 ? 2 : 1;
      const rows = Math.ceil(got.length / cols);
      const row = Math.min(34, 110 / rows);
      got.forEach((r, i) => {
        const x = 504 + Math.floor(i / rows) * 368;
        const y = 551 - ((rows - 1) * row) / 2 + (i % rows) * row;
        R().emoji(ctx, r.icon || '🎁', x + 10, y, 20);
        a.say(ctx, upper(r.name), x + 30, y, 19, c.ink, cols > 1 ? 320 : 690, { align: 'left' });
      });
    }
  }

  // ---------------------------------------------------------------- champion: the last sticker
  function championItems() {
    const k = career();
    if (!champ()) return [main('map', 420, 612, 440, 84, 'BACK TO THE SHEET ▶', () => send({ a: 'map' }))];
    if (S.page === 0) {
      const turn = () => move(() => ((S.page = 1), (S.focus = '')), 'menu');
      return [toSheet(624), main('turn', 420, 622, 440, TALL, 'TURN IT OVER ▶', turn)];
    }
    const out = [item('photo', 20, 624, 200, TALL, '◀ THE PHOTO', () => move(() => ((S.page = 0), (S.focus = '')), 'back'), { size: 21 }), main('map', 400, 622, 480, TALL, 'BACK TO THE SHEET ▶', () => send({ a: 'map' }))];
    if (k && k.next) out.push(item('travel', 960, 624, 300, TALL, 'ON TO ' + upper(k.next.place) + ' ▶', () => send({ a: 'travel', id: k.next.id }), { size: 21 }));
    return out;
  }
  // The whole crew in front of the falls.
  function photo(ctx, ch) {
    const a = A();
    const c = C();
    const p = ch.photo || {};
    a.paper(ctx, 70, 24, 1140, 578, { fill: c.white, r: 16 });
    a.court(ctx, 'sal', 90, 44, 1100, 468, 0, 0, 1280, 545);
    const team = list(p.team).slice(0, 4);
    // the captain in the middle, the keeper at the end with his gloves on
    const order = [team[2], team[1], team[3], team[0]].filter(Boolean);
    order.forEach((f, i) => {
      const cap = f === team[1];
      const x = 640 + (i - (order.length - 1) / 2) * 176;
      // shoulder to shoulder, looking into the middle
      a.person(ctx, f, x, 472, cap ? 2.55 : 2.2, p.kit || myKit(), 'idle', 0, { flip: x > 640 });
      a.box(ctx, x - 82, 478, 164, 28, 'rgba(255,250,240,0.92)', 6);
      a.say(ctx, f.n, x + (cap ? 12 : 0), 493, 18, c.ink, cap ? 126 : 152);
      if (cap) {
        // the captain's armband
        a.box(ctx, x - 78, 482, 22, 20, c.gold, 4, c.ink, 1.5);
        a.say(ctx, 'C', x - 67, 493, 15, c.ink, 18);
      }
    });
    a.say(ctx, 'LA QUE FALTABA', 640, 544, 40, c.wine, 700);
    a.say(ctx, ((p.origin && (p.origin.crew || p.origin.name)) || '') + '  ·  Canaima, at dawn', 640, 578, 20, c.soft, 900, { font: a.BODY });
    a.tape(ctx, 90, 40, 130, -0.7);
    a.tape(ctx, 1190, 40, 130, 0.7);
    a.say(ctx, 'Nº 8', 1150, 558, 30, c.ink, 90, { italic: true });
  }
  // The back of it, where the truth is written.
  function back1(ctx, ch) {
    const a = A();
    const c = C();
    const p = ch.photo || {};
    a.paper(ctx, 100, 30, 1080, 572, { fill: c.paper2, r: 16 });
    // glue
    for (const q of [[150, 80], [1130, 80], [150, 552], [1130, 552]]) a.ell(ctx, q[0], q[1], 26, 20, 'rgba(255,255,255,0.45)', 0.5);
    a.say(ctx, 'THE BACK OF THE STICKER', 640, 68, 24, c.soft, 700);
    // the result, only what is known
    a.paper(ctx, 130, 100, 500, 366, { fill: c.white, tilt: -0.01 });
    if (p.score) {
      a.say(ctx, 'THE FINAL', 380, 134, 20, c.wine, 440);
      a.say(ctx, p.score[0] + ' - ' + p.score[1], 380, 208, 92, c.ink, 440);
      if (p.pens) a.say(ctx, 'Penalties ' + p.pens[0] + ' - ' + p.pens[1], 380, 276, 28, c.wine, 440);
      a.say(ctx, p.foe ? 'against ' + p.foe : '', 380, 314, 21, c.soft, 440, { font: a.BODY });
      if (p.scorer) {
        a.say(ctx, 'DECIDED BY', 380, 362, 18, c.soft, 440);
        a.say(ctx, upper(p.scorer), 380, 398, 32, c.teal, 440);
      }
    }
    const rec = ch.record;
    a.say(ctx, (ch.played || 0) + ' played · ' + (ch.won || 0) + ' won' + (ch.stars ? ' · ' + ch.stars.got + '/' + ch.stars.max + ' stars' : ''), 380, 440, 19, c.ink, 460, { font: a.BODY });
    // what they said at the fence
    const said = list(ch.lines).slice(0, 4);
    const row = 366 / Math.max(3, said.length);
    said.forEach((l, i) => {
      const y = 100 + row * (i + 0.5);
      const sp = speaker(l.who);
      portrait(ctx, sp, 690, y, 34);
      a.say(ctx, upper(sp.name), 738, y - 30, 17, sp.color, 420, { align: 'left' });
      a.wrap(ctx, l.text, 738, y + 10, 21, c.ink, 420, 2, { align: 'left', mid: true });
    });
    if (rec) a.say(ctx, 'YOU AND ' + upper(rivalName()) + ':  ' + rec.w + ' - ' + rec.l, 640, 500, 24, c.wine, 940);
    const cups = list(S.vm.trophies);
    const cup = cups.find((t) => /^ven-/.test(t.id || '')) || cups[cups.length - 1];
    if (cup) {
      R().emoji(ctx, cup.icon || '🏆', 420, 556, 36);
      a.say(ctx, upper(cup.name), 446, 544, 22, c.ink, 500, { align: 'left' });
      a.say(ctx, cup.text || '', 446, 572, 18, c.soft, 520, { align: 'left', font: a.BODY });
    }
  }
  const rivalName = () => (rival() && rival().origin && rival().origin.name) || 'your rival';
  function championBg(ctx) {
    const a = A();
    const ch = champ();
    a.table(ctx);
    if (!ch) return banner(ctx, 'THE PHOTO IS NOT TAKEN YET', '');
    if (S.page === 0) photo(ctx, ch);
    else back1(ctx, ch);
  }

  // ---------------------------------------------------------------- the full-time box
  V.drawResult = function (ctx, t, o) {
    if (!o) return;
    const a = A();
    const c = C();
    ctx.save();
    a.box(ctx, 250, 344, 780, 262, c.paper, 16); // solid: the match's figures are under it
    a.box(ctx, 256, 350, 768, 250, null, 12, o.won ? c.wine : c.soft, 3);
    const s = o.sticker || { id: o.e, state: 'got' };
    if (s.state === 'empty') a.slot(ctx, 276, 366, 160, 218, NUMS[s.id || o.e]);
    else a.sticker(ctx, s.id || o.e, 276, 366, 160, 218, { name: s.title || NAMES[s.id], rot: -0.04, kits: [myKit(), rivalKit()], shine: (t - 0.6) * 1.2 });
    a.say(ctx, o.won ? (s.state === 'empty' ? 'YOU WON' : 'STICKER WON!') : s.state === 'empty' ? 'NOT YET' : 'PASTED IN ANYWAY', 730, 378, 30, o.won ? c.wine : c.ink, 540);
    list(o.stars)
      .slice(0, 3)
      .forEach((q, i) => {
        const y = 426 + i * 46;
        const isNew = q.got && !q.had;
        const k = FS.clamp((t - 0.3 - i * 0.3) / 0.22, 0, 1);
        const on = q.had || (q.got && k >= 1);
        a.star(ctx, 474, y, 17 * (isNew && k > 0 && k < 1 ? 1 + (1 - k) : 1), on);
        a.wrap(ctx, q.text, 502, y, 20, on ? '#7a5408' : c.soft, 420, 2, { align: 'left', mid: true });
        if (isNew && on) a.say(ctx, 'NEW', 990, y, 18, c.red, 48);
      });
    a.say(ctx, o.memory || '', 730, 578, 18, c.ink, 540, { font: a.BODY, italic: true });
    ctx.restore();
  };

  // ---------------------------------------------------------------- the screens
  const SCREENS = {
    map: { items: mapItems, bg: mapBg },
    post: { items: postItems, bg: postBg },
    reveal: { items: revealItems, bg: revealBg },
    event: { items: eventItems, bg: eventBg },
    paper: { items: paperItems, bg: paperBg },
    champion: { items: championItems, bg: championBg },
  };

  // ---------------------------------------------------------------- input
  const early = () => S.t - S.since < 0.25;
  const animating = () => S.screen === 'paper' && !!outcome() && !paperDone();
  // Straight to the end of the pasting. The same finger must not also press NEXT.
  function skip() {
    S.t = PAPER_DONE;
    S.since = S.t - 0.1;
  }

  V.tap = function (x, y) {
    if (!ready() || S.sent || early()) return;
    S.keys = false;
    if (animating()) return skip();
    const items = itemsNow();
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
    if (S.screen === 'champion' && S.page) return move(() => ((S.page = 0), (S.focus = '')), 'back');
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
      const o = outcome() || {};
      beat('glue', 0.6, 'menu');
      list(o.stars).forEach((s, i) => s.got && !s.had && beat('star' + i, 0.85 + i * 0.3, 'star'));
    } else if (S.screen === 'reveal') beat('turn', 0.6, 'menu');
    else if (S.screen === 'champion' && S.page === 0) beat('cup', 0.3, 'full');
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
      if (M.ok) skip();
      return;
    }
    const items = itemsNow();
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

  const ready = () => !!(SCREENS[S.screen] && S.vm);
  const itemsNow = () => (ready() ? SCREENS[S.screen].items() : []);
  function focused(items) {
    return items.find((b) => b.id === S.focus) || items.find((b) => b.first) || items.find((b) => b.id !== 'back') || items[0];
  }
  // For the checks. on: Enter presses this one.
  V.items = () => {
    const items = itemsNow();
    const f = focused(items);
    return items.map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, label: b.label, off: false, on: b === f }));
  };

  V.draw = function (ctx) {
    if (!ready()) return;
    const items = itemsNow();
    const f = focused(items);
    const ring = S.keys && !(FS.Touch && FS.Touch.on) && f;
    ctx.save();
    ctx.lineJoin = 'round';
    SCREENS[S.screen].bg(ctx);
    for (const b of items) paint(ctx, b);
    if (ring) {
      // two rings and a pointer, so it does not rest on colour
      const a = A();
      a.box(ctx, f.x - 8, f.y - 8, f.w + 16, f.h + 16, null, 18, C().ink, 10);
      a.box(ctx, f.x - 8, f.y - 8, f.w + 16, f.h + 16, null, 18, Math.floor(S.t * 4) % 2 && !still() ? C().gold : '#ffffff', 4.5);
      const mx = f.x + f.w / 2;
      const up = f.y > 40;
      const my = up ? f.y - 11 : f.y + f.h + 11;
      a.poly(ctx, [[mx - 14, my + (up ? -14 : 14)], [mx + 14, my + (up ? -14 : 14)], [mx, my + (up ? 2 : -2)]], C().ink);
      a.poly(ctx, [[mx - 8, my + (up ? -11 : 11)], [mx + 8, my + (up ? -11 : 11)], [mx, my + (up ? -1 : 1)]], '#ffffff');
    }
    ctx.restore();
  };

  FS.VenezuelaView = V;
})();
