'use strict';
// Fight Soccer — Road to Legend: the Career Passport, the player's own football passport:
// the photo page, a stamp for every city, the story, the trophy room and everybody who
// ever played. docs/legends/career-passport.md. It draws c.passport(), given as
// extra.passport, and never reads the save. Loads after careerkeepsake.js.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const V = FS.CareerView;
  const K = V.kit;
  const { S, SCREENS, item, backItem, send, moved, backdrop, title } = K;
  const { SANS, MIN, YELLOW, box, say, wrap, shout, person, shape } = C;
  const { INK, PAPER } = K.keep;

  const FADED = '#6e5848';
  const STAMP_RED = '#a8232c';
  const STAMP_GREEN = '#17663f';
  const STAMP_BLUE = '#1f4f8f';
  const LEATHER = '#5a1e26';
  const WOOD = '#3b2318';

  const TABS = [['me', 'ME'], ['cities', 'CITIES'], ['story', 'STORY'], ['trophies', 'TROPHIES'], ['crew', 'CREW']];
  // Where you are. Kept here: a trip to a profile resets everything the view holds.
  const at = { tab: 'me', page: 0, focus: '' };
  const data = () => S.extra.passport;
  const kit = () => data().origin.kit;
  const emoji = (ctx, s, x, y, size) => FS.Render.emoji(ctx, s, x, y, size);
  const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
  const pagesOf = (list, per) => Math.max(1, Math.ceil(list.length / per));
  const slice = (list, per) => list.slice(at.page * per, (at.page + 1) * per);

  // ---------------------------------------------------------------- paper and ink
  const line = (ctx, x1, y1, x2, y2, color, w, dash) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const ring = (ctx, x, y, r, color, w, dash) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, FS.TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  // The booklet: a leather cover, and the paper with its printed waves.
  function booklet(ctx) {
    box(ctx, 6, 82, 1268, 636, LEATHER, '#2b0d12', 3, 20);
    box(ctx, 16, 86, 1248, 624, PAPER, null, 0, 14);
    ctx.strokeStyle = 'rgba(168,110,60,0.13)';
    ctx.lineWidth = 2;
    for (let y = 108; y < 700; y += 26) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      for (let x = 24; x < 1256; x += 88) ctx.quadraticCurveTo(x + 44, y + ((x / 88) % 2 < 1 ? 14 : -14), Math.min(1256, x + 88), y);
      ctx.stroke();
    }
  }
  const fold = (ctx) => {
    box(ctx, 628, 86, 24, 624, 'rgba(90,50,20,0.07)', null, 0, 0);
    box(ctx, 637, 86, 6, 624, 'rgba(90,50,20,0.14)', null, 0, 0);
  };
  const heading = (ctx, s, x, y, w, o) => {
    say(ctx, s, x, y, 28, STAMP_RED, w, Object.assign({ align: 'left' }, o));
    line(ctx, x, y + 20, x + w, y + 20, 'rgba(168,35,44,0.45)', 2);
  };
  // Where ink did not take: the same bites every time, so that a stamp never flickers.
  function worn(ctx, x, y, r, seed) {
    ctx.fillStyle = PAPER;
    for (let i = 0; i < 16; i++) {
      const a = (seed * 1.7 + i * 2.39996) % FS.TAU;
      const d = r + ((i * 7 + seed * 3) % 9) - 4;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.2 + ((i * 5 + seed) % 4) * 0.7, 0, FS.TAU);
      ctx.fill();
    }
  }
  const turned = (ctx, x, y, a, draw) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    draw();
    ctx.restore();
  };
  // A word stamped across something, in a box of its own.
  function mark(ctx, s, x, y, w, color, a) {
    turned(ctx, x, y, a, () => {
      box(ctx, -w / 2, -14, w, 28, 'rgba(244,232,207,0.92)', color, 3, 6);
      say(ctx, s, 0, 1, 22, color, w - 12);
    });
  }
  // A card stuck on the page: what a button on paper looks like.
  function slip(ctx, b, hot, fill) {
    box(ctx, b.x + 3, b.y + 4, b.w, b.h, 'rgba(60,30,10,0.25)', null, 0, 12);
    box(ctx, b.x, b.y, b.w, b.h, fill || (hot ? '#fffdf4' : '#fbf3e0'), hot ? STAMP_RED : 'rgba(42,28,20,0.55)', hot ? 5 : 2, 12);
  }
  const hold = (id, moment) => () => {
    at.focus = id;
    K.keep.open(moment);
  };
  const visit = (id, key) => () => {
    at.focus = id;
    send({ a: 'profile', key });
  };
  const moment = (o) => Object.assign({ text: '', tone: 'gold', day: '', place: '', keys: [], match: null, also: [], old: false }, o);

  // ---------------------------------------------------------------- the photo page
  const highlightMoment = (h, i) => moment({ id: 'hl' + i, icon: h.icon, title: h.label, text: h.value + ' ' + h.text, day: h.match.day, place: h.match.place, match: h.match, old: h.match.old });
  const highlightBox = (i) => [662 + (i % 2) * 296, 370 + Math.floor(i / 2) * 110, 286, 100];
  function highlight(ctx, h, b, hot, can) {
    if (can) slip(ctx, b, hot);
    else box(ctx, b.x, b.y, b.w, b.h, 'rgba(255,255,255,0.3)', 'rgba(42,28,20,0.3)', 2, 12);
    emoji(ctx, h.icon, b.x + 40, b.y + b.h / 2, 40);
    const x = b.x + 76;
    say(ctx, h.label, x, b.y + 20, MIN, STAMP_RED, b.w - (can ? 110 : 84), { align: 'left' });
    say(ctx, h.value, x, b.y + 51, 36, INK, b.w - 86, { align: 'left' });
    say(ctx, h.text, x, b.y + 82, MIN, FADED, b.w - 84, { align: 'left', font: SANS });
    if (can) say(ctx, '▸', b.x + b.w - 18, b.y + 24, 30, hot ? STAMP_RED : INK, 24);
  }
  function meItems() {
    const out = [];
    data().highlights.slice(0, 6).forEach((h, i) => {
      if (!h.match) return;
      const b = highlightBox(i);
      const id = 'hl:' + i;
      out.push(item(id, b[0], b[1], b[2], b[3], h.label, hold(id, highlightMoment(h, i)), { draw: (ctx, it, hot) => highlight(ctx, h, it, hot, true) }));
    });
    return out;
  }
  function photo(ctx, P) {
    const x = 36;
    const y = 184;
    box(ctx, x + 4, y + 5, 204, 244, 'rgba(60,30,10,0.3)', null, 0, 8);
    box(ctx, x, y, 204, 244, '#ffffff', INK, 2, 8);
    ctx.save();
    FS.Render.rr(ctx, x + 9, y + 9, 186, 226, 4);
    ctx.clip();
    box(ctx, x + 9, y + 9, 186, 226, '#9fc4d8', null, 0, 0);
    ring(ctx, x + 102, y + 100, 74, 'rgba(255,255,255,0.45)', 26);
    person(ctx, P.captain, x + 102, y + 262, 2.55, kit(), 'idle', 0);
    ctx.restore();
    // The office that stamped it: a corner of a round seal over the photo.
    turned(ctx, x + 176, y + 228, -0.25, () => {
      ring(ctx, 0, 0, 36, 'rgba(31,79,143,0.8)', 4);
      ring(ctx, 0, 0, 27, 'rgba(31,79,143,0.8)', 2);
      emoji(ctx, '⚽', 0, 0, 28);
    });
  }
  function field(ctx, label, value, y) {
    say(ctx, label, 264, y, MIN, FADED, 340, { align: 'left', font: SANS });
    say(ctx, value, 264, y + 30, 34, INK, 350, { align: 'left' });
  }
  const plain = (s) => String(s).normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/ +/g, '<').toUpperCase();
  function meBg(ctx) {
    const P = data();
    fold(ctx);
    say(ctx, 'FOOTBALL PASSPORT', 36, 114, 24, STAMP_RED, 560, { align: 'left' });
    say(ctx, P.origin.crew.toUpperCase(), 36, 152, 48, INK, 572, { align: 'left', italic: true });
    photo(ctx, P);
    field(ctx, 'HOME', P.origin.name, 192);
    field(ctx, 'CAPTAIN', P.captain.n, 256);
    const nick = P.captain.title;
    if (nick) {
      emoji(ctx, nick.icon, 277, 318, 24);
      say(ctx, nick.name, 296, 319, 24, STAMP_BLUE, 318, { align: 'left', italic: true });
    }
    const down = nick ? 24 : 0;
    field(ctx, 'PLAYING SINCE', P.since || 'Before the Passport', 320 + down);
    // Who wore the armband before, the latest first.
    const before = P.captains.slice(0, -1).map((c) => c.name).reverse();
    if (before.length) wrap(ctx, 'Armband before: ' + before.slice(0, 2).join(', ') + (before.length > 2 ? ' and ' + (before.length - 2) + ' more' : ''), 264, 394 + down, MIN, INK, 350, nick ? 1 : 2, { align: 'left' });

    const r = P.rival;
    box(ctx, 34, 446, 576, 164, 'rgba(168,35,44,0.08)', STAMP_RED, 2, 12);
    say(ctx, 'THE RIVAL', 52, 468, 24, STAMP_RED, 200, { align: 'left' });
    person(ctx, r.captain, 100, 600, 1.2, r.origin.kit, 'guard', S.t);
    say(ctx, r.origin.crew, 166, 506, 32, INK, 236, { align: 'left', italic: true });
    say(ctx, r.origin.name, 166, 540, 22, FADED, 236, { align: 'left', font: SANS });
    say(ctx, 'Captain ' + r.captain.n, 166, 572, 22, INK, 236, { align: 'left', font: SANS });
    say(ctx, r.record.w + ' - ' + r.record.l, 504, 530, 58, INK, 190);
    say(ctx, 'YOU - THEM', 504, 576, MIN, FADED, 190);

    if (P.unknown) wrap(ctx, P.unknown, 36, 632, MIN, STAMP_BLUE, 574, 2, { align: 'left' });
    // The two lines a real one has along the bottom.
    const code = (s) => (s + '<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<').slice(0, 38);
    const mono = { align: 'left', font: '"Courier New", monospace' };
    if (!P.unknown) say(ctx, code('P<' + plain(P.origin.crew) + '<<' + plain(P.captain.n)), 36, 640, 22, FADED, 574, mono);
    say(ctx, code(plain(P.origin.name) + ['games', 'goals'].filter((k) => !P.blank.includes(k)).map((k) => '<<' + P.totals[k] + '<' + k.toUpperCase()).join('')), 36, 678, 22, FADED, 574, mono);

    heading(ctx, 'THE NUMBERS', 662, 112, 582);
    const t = Object.assign({}, P.totals);
    for (const k of P.blank) t[k] = '–'; // never counted, which is not the same as none
    const cells = [['GAMES', t.games], ['WINS', t.wins], ['LOSSES', t.losses], ['GOALS', t.goals], ['ASSISTS', t.assists], ['SAVES', t.saves], ['FIGHTS WON', t.fights], ['CLEAN SHEETS', t.clean], ['SPECIALS', t.specials], ['HAT-TRICKS', t.hats]];
    cells.forEach(([label, n], i) => {
      const x = 662 + (i % 5) * 117.5;
      const y = 142 + Math.floor(i / 5) * 88;
      box(ctx, x, y, 112, 80, 'rgba(255,255,255,0.45)', 'rgba(42,28,20,0.22)', 2, 10);
      say(ctx, n, x + 56, y + 31, 40, INK, 104);
      say(ctx, label, x + 56, y + 64, MIN, FADED, 108);
    });
    heading(ctx, 'HIGHLIGHTS', 662, 336, 582);
    if (!P.highlights.length) {
      box(ctx, 662, 370, 582, 320, null, 'rgba(42,28,20,0.25)', 2, 12);
      emoji(ctx, '📸', 953, 470, 72);
      wrap(ctx, P.unknown ? 'Your glory days came before the Passport. Go make some new ones.' : 'Nothing to brag about yet. Go play, and come back with stories.', 953, 560, 28, INK, 480, 3);
    }
    P.highlights.slice(0, 6).forEach((h, i) => {
      if (h.match) return;
      const b = highlightBox(i);
      highlight(ctx, h, { x: b[0], y: b[1], w: b[2], h: b[3] }, false, false);
    });
  }

  // ---------------------------------------------------------------- the cities
  // Three tall pages side by side while they fit, then six to a spread.
  const cityPer = () => (data().stamps.length > 3 ? 6 : 3);
  function cityBox(i) {
    const n = data().stamps.length;
    if (n <= 3) return [28 + i * 413, 98, 398, 600];
    const h = n > 6 ? 260 : 299;
    return [28 + (i % 3) * 413, 98 + Math.floor(i / 3) * (h + 9), 398, h];
  }
  const INKS = { won: STAMP_GREEN, visited: STAMP_BLUE, ahead: 'rgba(110,88,72,0.75)' };
  // Won is round with a star, visited is square, ahead is an empty dashed place.
  function stamp(ctx, q, x, y, r, seed) {
    const color = INKS[q.state];
    const k = r / 70;
    turned(ctx, x, y, q.state === 'ahead' ? 0 : (seed % 2 ? 0.11 : -0.12), () => {
      if (q.state === 'ahead') {
        ring(ctx, 0, 0, r, color, 3, [10, 9]);
        say(ctx, '?', 0, -14 * k, 44 * k, color, r);
        say(ctx, 'NOT YET', 0, 28 * k, 22, color, r * 1.7);
        return;
      }
      if (q.state === 'won') {
        ring(ctx, 0, 0, r, color, 6 * k);
        ring(ctx, 0, 0, r - 10 * k, color, 2);
        shape(ctx, 0, -38 * k, 11 * k, 5, color);
        say(ctx, 'WON', 0, -4 * k, 40 * k, color, r * 1.6);
        say(ctx, q.won || 'LONG AGO', 0, 30 * k, MIN, color, r * 1.6);
        worn(ctx, 0, 0, r - 2, seed);
      } else {
        const s = r * 0.92;
        box(ctx, -s, -s * 0.78, s * 2, s * 1.56, null, color, 6 * k, 12);
        box(ctx, -s + 8 * k, -s * 0.78 + 8 * k, s * 2 - 16 * k, s * 1.56 - 16 * k, null, color, 2, 8);
        say(ctx, 'VISITED', 0, -14 * k, 30 * k, color, s * 1.7);
        say(ctx, q.first || 'LONG AGO', 0, 22 * k, MIN, color, s * 1.7);
        worn(ctx, -s * 0.5, -s * 0.2, s * 0.62, seed);
      }
    });
  }
  const cityTitle = (q) => q.n + '.  ' + q.place.toUpperCase();
  const stars = (q) => (q.stars && q.stars.max ? '★ ' + q.stars.got + ' of ' + q.stars.max : '');
  const stops = (q) => (q.of ? q.done + ' of ' + q.of + ' stops' : '');
  const firstLine = (q) => (q.first ? 'First visit ' + q.first : q.state === 'ahead' ? 'You have not been yet.' : q.old ? 'Visited before the Passport' : '');
  const wonLine = (q) => (q.state !== 'won' ? '' : q.won ? 'Won ' + q.won : 'Won before the Passport');
  function city(ctx, q, b, hot, can, i) {
    const tall = b.h > 400;
    if (can) slip(ctx, b, hot);
    else box(ctx, b.x, b.y, b.w, b.h, q.state === 'ahead' ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.4)', 'rgba(42,28,20,0.3)', 2, 12);
    const mid = b.x + b.w / 2;
    say(ctx, cityTitle(q), mid, b.y + 28, 34, q.state === 'ahead' ? FADED : INK, b.w - 30, { italic: true });
    say(ctx, q.name, mid, b.y + 61, MIN, FADED, b.w - 30, { font: SANS });
    const facts = [firstLine(q), wonLine(q), [stops(q), stars(q)].filter(Boolean).join('   ·   ')].filter(Boolean);
    if (tall) {
      stamp(ctx, q, mid, b.y + 188, 98, i);
      if (q.now) mark(ctx, 'YOU ARE HERE', mid, b.y + 300, 190, STAMP_RED, -0.04);
      facts.forEach((f, j) => say(ctx, f, mid, b.y + 348 + j * 32, 22, INK, b.w - 30, { font: SANS }));
      q.trophies.slice(0, 3).forEach((t, j) => {
        const y = b.y + 456 + j * 34;
        emoji(ctx, t.icon, b.x + 40, y, 28);
        say(ctx, t.name.toUpperCase(), b.x + 66, y + 1, 22, INK, b.w - 90, { align: 'left' });
      });
    } else {
      const small = b.h < 280;
      const cy = b.y + (small ? 142 : 158);
      stamp(ctx, q, b.x + 80, cy, small ? 62 : 66, i);
      const x = b.x + 166;
      const words = [firstLine(q), wonLine(q), stops(q), stars(q)].filter(Boolean);
      let y = b.y + 96;
      for (const f of words) y = wrap(ctx, f, x, y, MIN, INK, b.w - 178, 2, { align: 'left' }) + 3;
      q.trophies.slice(0, 5).forEach((t, j) => emoji(ctx, t.icon, x + 16 + j * 42, b.y + b.h - 28, 30));
      if (q.now) mark(ctx, 'YOU ARE HERE', b.x + 80, b.y + b.h - 28, 144, STAMP_RED, -0.04);
    }
    if (can) say(ctx, tall ? '▸ SEE THE MATCH' : '▸', tall ? mid : b.x + b.w - 20, tall ? b.y + b.h - 26 : b.y + 28, tall ? 24 : 30, hot ? STAMP_RED : STAMP_BLUE, tall ? b.w - 30 : 24);
  }
  const cityMoment = (q) => moment({ id: 'stamp:' + q.id, icon: '🏆', title: q.name, text: wonLine(q), tone: 'city', day: q.won, place: q.place, match: q.match, also: q.trophies.slice(0, 3).map((t) => ({ icon: t.icon, text: t.name.toUpperCase() })), old: q.old });
  function citiesItems() {
    const per = cityPer();
    const out = [];
    slice(data().stamps, per).forEach((q, i) => {
      if (!q.match) return;
      const b = cityBox(i);
      const id = 'stamp:' + q.id;
      out.push(item(id, b[0], b[1], b[2], b[3], q.place, hold(id, cityMoment(q)), { draw: (ctx, it, hot) => city(ctx, q, it, hot, true, at.page * per + i) }));
    });
    return out;
  }
  function citiesBg(ctx) {
    const P = data();
    const per = cityPer();
    slice(P.stamps, per).forEach((q, i) => {
      if (q.match) return;
      const b = cityBox(i);
      city(ctx, q, { x: b[0], y: b[1], w: b[2], h: b[3] }, false, false, at.page * per + i);
    });
    // The road is longer than what has been built: the rest of the page waits.
    for (let i = P.stamps.length; i < 3; i++) {
      const b = cityBox(i);
      box(ctx, b[0], b[1], b[2], b[3], null, 'rgba(42,28,20,0.22)', 2, 12);
      ring(ctx, b[0] + b[2] / 2, b[1] + 230, 98, 'rgba(110,88,72,0.3)', 3, [10, 9]);
      wrap(ctx, 'This page is waiting for a new stamp.', b[0] + b[2] / 2, b[1] + 400, 26, FADED, b[2] - 60, 3);
    }
    if (pages() > 1) say(ctx, many(P.stamps.length, 'city', 'cities') + ' on the road  ·  ' + P.stamps.filter((q) => q.state === 'won').length + ' won', 36, 674, 26, INK, 700, { align: 'left' });
  }

  // ---------------------------------------------------------------- the story
  // Newest first: what just happened is what you come to look at, and the first day is
  // one press of NEWER away, round the back.
  const STORY = 5;
  const told = () => data().timeline.slice().reverse();
  const SHAPES = { gold: [5, '#d99a00'], rival: [3, '#c0303a'], crew: [0, '#1f8a54'], city: [4, '#1f6fc0'], plain: [8, '#7a4fc0'] };
  const storyBox = (i) => [166, 98 + i * 107, 1084, 99];
  const monthOf = (m) => (m.day ? m.day.split(' ').slice(1) : m.old ? ['LONG', 'AGO'] : ['', '']);
  function storyItems() {
    const out = [];
    slice(told(), STORY).forEach((m, i) => {
      if (!K.keep.can(m)) return;
      const b = storyBox(i);
      const id = 'm:' + m.id;
      out.push(item(id, b[0], b[1], b[2], b[3], m.title, hold(id, m), { draw: (ctx, it, hot) => K.keep.row(ctx, m, it.x, it.y, it.w, it.h, hot) }));
    });
    return out;
  }
  // The city in the margin, on two lines when its name is long.
  function placed(ctx, s, x, y) {
    const l = C.lines(ctx, s, MIN, 96, 2, { font: C.LOUD });
    turned(ctx, x, y, -0.05, () => {
      box(ctx, -52, 0, 104, l.out.length * 24 + 6, null, STAMP_BLUE, 3, 6);
      l.out.forEach((r, i) => say(ctx, r, 0, 15 + i * 24, l.size, STAMP_BLUE, 96));
    });
  }
  function storyBg(ctx) {
    const list = slice(told(), STORY);
    if (!list.length) return void shout(ctx, 'The story starts with your first match.', 640, 380, 44, 1000);
    line(ctx, 132, 98, 132, 98 + (list.length - 1) * 107 + 99, 'rgba(42,28,20,0.5)', 4);
    let month = '';
    let place = '';
    list.forEach((m, i) => {
      const b = storyBox(i);
      const mid = b[1] + b[3] / 2;
      if (!K.keep.can(m)) K.keep.row(ctx, m, b[0], b[1], b[2], b[3], false);
      line(ctx, 132, mid, b[0], mid, 'rgba(42,28,20,0.5)', 4);
      const s = SHAPES[m.tone] || SHAPES.plain;
      if (s[0]) shape(ctx, 132, mid, 15, s[0], s[1]);
      else {
        ctx.fillStyle = s[1];
        ctx.beginPath();
        ctx.arc(132, mid, 12, 0, FS.TAU);
        ctx.fill();
        ring(ctx, 132, mid, 12, '#111111', 2);
      }
      // The margin speaks up only when the month or the city changes.
      const [mon, year] = monthOf(m);
      if (mon + year !== month || m.place !== place) {
        say(ctx, mon, 70, mid - 26, 30, INK, 92);
        say(ctx, year, 70, mid + 1, 22, FADED, 92);
        if (m.place) placed(ctx, m.place, 70, mid + 16);
      }
      month = mon + year;
      place = m.place;
    });
    // A young career leaves most of the page blank: say what it is for.
    if (list.length < 3 && pages() === 1) {
      box(ctx, 166, 340, 1084, 340, null, 'rgba(42,28,20,0.3)', 2, 12);
      emoji(ctx, '✏️', 708, 450, 68);
      say(ctx, 'The next pages are yours to write.', 708, 540, 36, INK, 900, { italic: true });
      say(ctx, 'Wins, derbies, new signings: they all land here.', 708, 586, 24, FADED, 900, { font: SANS });
    }
  }

  // ---------------------------------------------------------------- the trophy room
  const BIG = { title: 'CHAMPIONS', cup: 'CUP' };
  const SMALL = { boss: 'BOSS', trophy: 'TROPHY', feat: 'FEAT' };
  // A page is one shelf of big ones over two of small ones. When either runs out, the
  // other takes its shelves.
  function roomPages() {
    // Championships before cups: with three cities won there are more than one shelf holds.
    const all = data().trophies;
    const big = all.filter((t) => t.kind === 'title').concat(all.filter((t) => BIG[t.kind] && t.kind !== 'title'));
    const small = data().trophies.filter((t) => !BIG[t.kind]);
    const out = [];
    let b = 0;
    let s = 0;
    while (b < big.length || s < small.length) {
      const left = big.length - b;
      const rest = small.length - s;
      const n = !left ? 0 : rest ? Math.min(4, left) : Math.min(8, left);
      const m = !left ? Math.min(18, rest) : rest ? Math.min(12, rest) : 0;
      out.push({ big: big.slice(b, b + n), small: small.slice(s, s + m) });
      b += n;
      s += m;
    }
    return out.length ? out : [{ big: [], small: [] }];
  }
  // Where each one stands. Fewer than a shelf-full stand in the middle of it.
  function shelves(page) {
    const out = [];
    const place = (list, per, w, h, y, step) => {
      for (let row = 0; row * per < list.length; row++) {
        const on = list.slice(row * per, (row + 1) * per);
        const from = 640 - (on.length * (w + 10) - 10) / 2;
        on.forEach((t, i) => out.push({ t, big: !!BIG[t.kind], x: from + i * (w + 10), y: y + row * step, w, h }));
      }
    };
    place(page.big, 4, 298, 238, 96, 252);
    place(page.small, 6, 196, 122, page.big.length ? 352 : 100, 140);
    return out;
  }
  function trophyMoment(t) {
    const hero = t.who ? t.who.name + ' was the hero.' : '';
    // What the ticket's own lines say already is not stuck on twice.
    const lines = t.match ? t.match.lines : [];
    const also = [];
    if (t.text && !lines.includes(t.text)) also.push({ icon: '📜', text: t.text });
    if (hero && !lines.some((l) => l.startsWith(t.who.name + ' '))) also.push({ icon: '⭐', text: hero });
    return moment({
      id: 'cup:' + t.id, icon: t.icon, title: t.name.toUpperCase(), text: [t.text, t.how && t.how.replace(/[.]?$/, '.'), hero].filter(Boolean).join(' '),
      tone: t.kind === 'boss' ? 'rival' : t.kind === 'feat' ? 'plain' : 'gold', day: t.day, place: t.place, match: t.match, also, old: t.old,
    });
  }
  // A brass-edged name plate.
  const plate = (ctx, x, y, w, h, hot) => box(ctx, x, y, w, h, hot ? '#fffdf4' : PAPER, hot ? YELLOW : '#b8862f', hot ? 5 : 3, 8);
  function trophy(ctx, p, b, hot) {
    const t = p.t;
    const mid = b.x + b.w / 2;
    ctx.fillStyle = hot ? 'rgba(255,230,0,0.22)' : 'rgba(255,220,150,0.11)';
    ctx.beginPath();
    ctx.arc(mid, b.y + (p.big ? 66 : 32), p.big ? 62 : 30, 0, FS.TAU);
    ctx.fill();
    if (p.big) {
      emoji(ctx, t.icon, mid, b.y + 62, 82);
      box(ctx, mid - 44, b.y + 109, 88, 12, '#d9a441', '#6b4512', 2, 3);
      plate(ctx, b.x + 4, b.y + 123, b.w - 8, b.h - 123, hot);
      say(ctx, (t.kind === 'title' ? '★ ' : '') + BIG[t.kind] + (t.kind === 'title' ? ' ★' : ''), mid, b.y + 140, MIN, STAMP_RED, b.w - 24);
      const rows = C.lines(ctx, t.name.toUpperCase(), 24, b.w - 24, 2, { font: C.LOUD });
      rows.out.forEach((r, i) => say(ctx, r, mid, b.y + 181 - (rows.out.length - 1) * 14 + i * 28, rows.size, INK, b.w - 24));
      say(ctx, t.day || (t.old ? 'LONG AGO' : t.place), mid, b.y + 223, MIN, FADED, b.w - 24, { font: SANS });
    } else {
      emoji(ctx, t.icon, mid, b.y + 30, 46);
      plate(ctx, b.x + 2, b.y + 58, b.w - 4, b.h - 58, hot);
      const rows = C.lines(ctx, t.name.toUpperCase(), MIN, b.w - 16, 2, { font: C.LOUD }).out;
      rows.forEach((r, i) => say(ctx, r, mid, b.y + 90 - (rows.length - 1) * 12 + i * 24, MIN, t.kind === 'boss' ? STAMP_RED : INK, b.w - 16));
    }
  }
  function trophyItems() {
    const room = roomPages();
    return shelves(room[at.page % room.length]).map((p) => {
      const id = 'cup:' + p.t.id;
      return item(id, p.x, p.y, p.w, p.h, p.t.name, hold(id, trophyMoment(p.t)), { draw: (ctx, it, hot) => trophy(ctx, p, it, hot) });
    });
  }
  const plank = (ctx, y) => {
    box(ctx, 24, y, 1232, 12, '#a9713c', null, 0, 3);
    box(ctx, 24, y + 12, 1232, 6, 'rgba(0,0,0,0.45)', null, 0, 2);
  };
  function cabinet(ctx) {
    box(ctx, 16, 86, 1248, 624, WOOD, '#8a5a2e', 6, 14);
    for (let x = 120; x < 1240; x += 104) line(ctx, x, 92, x, 704, 'rgba(0,0,0,0.22)', 3);
  }
  function trophiesBg(ctx) {
    const P = data();
    const room = roomPages();
    const page = room[at.page % room.length];
    if (!P.trophies.length) {
      plank(ctx, 270);
      plank(ctx, 440);
      // The places where they would stand.
      ctx.save();
      ctx.globalAlpha = 0.16;
      for (let i = 0; i < 6; i++) emoji(ctx, '🏆', 190 + i * 180, i % 2 ? 404 : 398, i % 2 ? 58 : 72);
      ctx.restore();
      say(ctx, 'THE SHELVES ARE VERY, VERY CLEAN', 640, 150, 46, YELLOW, 1100, { italic: true });
      say(ctx, 'Somebody has been dusting them. Give that person a trophy.', 640, 206, 26, '#ffffff', 1100, { font: SANS });
      const goals = P.stamps.filter((q) => q.state !== 'won').slice(0, 3);
      say(ctx, 'WHAT TO GO FOR', 640, 486, 30, YELLOW, 600);
      goals.forEach((q, i) => {
        const y = 528 + i * 56;
        box(ctx, 290, y - 24, 700, 48, PAPER, '#b8862f', 3, 8);
        emoji(ctx, '🏆', 322, y, 30);
        say(ctx, 'Win ' + q.place + ':  ' + q.name, 660, y + 1, 26, INK, 620);
      });
      return;
    }
    if (page.big.length) plank(ctx, 334);
    if (page.big.length > 4) plank(ctx, 586);
    for (let y = page.big.length ? 352 : 100; y < 600 && page.small.length; y += 140) plank(ctx, y + 123);
    say(ctx, many(P.trophies.length, 'trophy', 'trophies') + ' in your room  ·  tap one to remember it', 36, 674, 24, '#ffe9c4', 700, { align: 'left', font: SANS });
  }

  // ---------------------------------------------------------------- the crew
  const CREW = 12;
  // Three rows of records, or four when there are more than nine: then everybody
  // underneath stands a little closer.
  const RECORDS = 12;
  const tight = () => data().records.length > 9;
  const recordBox = (i) => [28 + (i % 3) * 413, (tight() ? 128 : 134) + Math.floor(i / 3) * (tight() ? 68 : 72), 398, tight() ? 60 : 64];
  const personBox = (i) => [28 + (i % 6) * 207, (tight() ? 430 : 392) + Math.floor(i / 6) * (tight() ? 108 : 127), 197, tight() ? 100 : 119];
  function recordTile(ctx, r, b, hot) {
    slip(ctx, b, hot);
    emoji(ctx, r.icon, b.x + 32, b.y + b.h / 2, 34);
    // A pair has two names to fit beside its label.
    const wide = r.id === 'duo' ? 176 : 138;
    say(ctx, r.label, b.x + 60, b.y + b.h * 0.3, MIN, STAMP_RED, 322 - wide, { align: 'left' });
    say(ctx, r.name.toUpperCase(), b.x + b.w - 12, b.y + b.h * 0.31, 26, INK, wide, { align: 'right' });
    say(ctx, r.text + (r.here ? '' : '  ·  moved on'), b.x + 60, b.y + b.h * 0.73, MIN, FADED, b.w - 72, { align: 'left', font: SANS });
  }
  // A player who has left keeps their colours and their numbers, on an older card.
  function personTile(ctx, q, b, hot) {
    slip(ctx, b, hot, q.here ? '' : hot ? '#f0e2c2' : '#e2cfa8');
    if (!q.here) box(ctx, b.x + 6, b.y + 6, b.w - 12, b.h - 12, null, 'rgba(42,28,20,0.45)', 2, 8);
    // A nickname takes a line of its own, and a shorter tile stands them closer still.
    const short = b.h < 110;
    const up = q.nick ? 1 : 0;
    const at = short
      ? { feet: 54, sc: 0.52, games: 14, size: 26, word: 33, mark: 52, name: up ? 71 : 80 }
      : { feet: 80 - up * 8, sc: up ? 0.68 : 0.74, games: 21 - up * 6, size: up ? 26 : 32, word: 44 - up * 8, mark: 71 - up * 9, name: b.h - (up ? 35 : 19) };
    person(ctx, q.card, b.x + 38, b.y + at.feet, at.sc, kit(), 'idle', q.here ? S.t + q.card.num : 0);
    const x = b.x + 70;
    say(ctx, q.games, x + 58, b.y + at.games, at.size, INK, 112);
    say(ctx, q.games === 1 ? 'match' : 'matches', x + 58, b.y + at.word, MIN, FADED, 112, { font: SANS });
    const y = b.y + at.mark;
    if (q.captain) say(ctx, 'CAPTAIN', x + 58, y, MIN, STAMP_BLUE, 112);
    else if (!q.here) mark(ctx, 'MOVED ON', x + 58, y + 1, 112, STAMP_RED, -0.05);
    else q.titles.slice(0, 4).forEach((t, i) => emoji(ctx, t.icon, x + 58 + (i - (Math.min(4, q.titles.length) - 1) / 2) * 28, y, short ? 20 : 22));
    say(ctx, q.name, b.x + b.w / 2, b.y + at.name, short ? 22 : 24, INK, b.w - 14);
    if (q.nick) say(ctx, q.nick.name, b.x + b.w / 2, b.y + b.h - (short ? 11 : 13), MIN, STAMP_BLUE, b.w - 12, { italic: true });
  }
  function crewItems() {
    const P = data();
    const out = P.records.slice(0, RECORDS).map((r, i) => {
      const b = recordBox(i);
      const id = 'rec:' + r.id;
      return item(id, b[0], b[1], b[2], b[3], r.label, visit(id, r.key), { draw: (ctx, it, hot) => recordTile(ctx, r, it, hot) });
    });
    slice(P.people, CREW).forEach((q, i) => {
      const b = personBox(i);
      const id = 'p:' + q.key;
      out.push(item(id, b[0], b[1], b[2], b[3], q.name, visit(id, q.key), { draw: (ctx, it, hot) => personTile(ctx, q, it, hot) }));
    });
    return out;
  }
  function crewBg(ctx) {
    const P = data();
    heading(ctx, 'CREW RECORDS', 28, tight() ? 103 : 106, 1224);
    if (!P.records.length) wrap(ctx, 'No records yet. The first one is one good match away.', 640, 220, 30, INK, 900, 2);
    const gone = P.people.filter((q) => !q.here).length;
    const y = tight() ? 406 : 366;
    heading(ctx, 'EVERYONE WHO PLAYED FOR YOU', 28, y, 1224);
    say(ctx, many(P.people.length - gone, 'player') + ' now' + (gone ? '  ·  ' + gone + ' moved on' : ''), 1252, y, 22, FADED, 500, { align: 'right', font: SANS });
    say(ctx, 'Tap anybody to see their card.', 36, 677, 24, FADED, 600, { align: 'left', font: SANS });
  }

  // ---------------------------------------------------------------- the screen
  const PAGE = {
    me: { items: meItems, bg: meBg, pages: () => 1 },
    cities: { items: citiesItems, bg: citiesBg, pages: () => pagesOf(data().stamps, cityPer()) },
    story: { items: storyItems, bg: storyBg, pages: () => pagesOf(data().timeline, STORY) },
    trophies: { items: trophyItems, bg: trophiesBg, pages: () => roomPages().length },
    crew: { items: crewItems, bg: crewBg, pages: () => pagesOf(data().people, CREW) },
  };
  const pages = () => PAGE[at.tab].pages();

  function go(tab) {
    at.tab = tab;
    at.page = 0;
    at.focus = '';
    moved('tab:' + tab, 'menu');
  }
  function turn(d, id) {
    at.page = (at.page + d + pages()) % pages();
    at.focus = '';
    // Back on page one there is nothing further back: the ring goes to the way on.
    moved(id === 'prev' && !at.page ? 'more' : id, 'menu');
  }
  // An index tab of the booklet. The open one is taller and joins the page.
  function tabTile(ctx, label, b, hot, on) {
    const wood = at.tab === 'trophies';
    const page = wood ? WOOD : PAPER;
    box(ctx, b.x, b.y, b.w, b.h + (on ? 6 : 0), on ? page : LEATHER, hot ? YELLOW : on && !wood ? '#2b0d12' : '#b8862f', hot ? 5 : 3, 12);
    if (on) box(ctx, b.x + 3, b.y + b.h - 4, b.w - 6, 14, page, null, 0, 0);
    say(ctx, label, b.x + b.w / 2, b.y + (on ? 34 : 33), on ? 32 : 28, on && !wood ? INK : '#ffe9c4', b.w - 16, { italic: true });
    if (on) box(ctx, b.x + 26, b.y + 56, b.w - 52, 7, wood ? YELLOW : STAMP_RED, null, 0, 3);
  }
  function items() {
    if (K.keep.on()) return K.keep.items();
    const out = [backItem()];
    if (!data()) return out;
    TABS.forEach(([id, label], i) => {
      const on = at.tab === id;
      out.push(item('tab:' + id, 428 + i * 168, on ? 8 : 10, 160, on ? 72 : 64, label, () => go(id), { draw: (ctx, b, hot) => tabTile(ctx, label, b, hot, on) }));
    });
    const own = PAGE[at.tab].items();
    const n = pages();
    if (n > 1) {
      // On the story, back a page is newer and on a page is older.
      const story = at.tab === 'story';
      const dark = { size: 28, fill: LEATHER, fg: '#ffe9c4' };
      own.push(item('prev', 774, 646, 180, 62, story ? '◀ NEWER' : '◀ PREV', () => turn(-1, 'prev'), Object.assign({ off: !at.page }, dark)));
      own.push(item('more', 1020, 646, 232, 62, (story ? 'OLDER ' : 'MORE ') + (at.page + 1) + '/' + n + ' ▶', () => turn(1, 'more'), dark));
    }
    // Where you were, after a ticket is put down or a card is closed.
    for (const b of own) if (b.id === at.focus) b.first = true;
    return out.concat(own);
  }
  function bg(ctx) {
    const P = data();
    backdrop(ctx, LEATHER);
    title(ctx, 'PASSPORT', 214);
    if (!P) return void say(ctx, 'No passport yet. Start a career first.', 640, 360, 40, '#ffffff', 900);
    if (at.tab === 'trophies') cabinet(ctx);
    else booklet(ctx);
    PAGE[at.tab].bg(ctx);
  }
  // Coming back from a card opens the same page; anything else starts at the photo.
  function fresh() {
    if (S.t === 0 && !S.extra.back) Object.assign(at, { tab: 'me', page: 0, focus: '' });
    if (data()) at.page = Math.min(at.page, pages() - 1);
  }

  SCREENS.passport = { items, bg, over: K.keep.over, fresh };
})();
