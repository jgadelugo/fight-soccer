'use strict';
// Road to Legend, chapter 3: the Paris screens. docs/legends/paris.md
// It draws what it is given and turns taps and keys into actions. Nothing else.
(function () {
  const FS = window.FS;
  const PAPER_DONE = 3.4; // the broadcast has finished showing off
  const V = {};
  V.on = () => {};
  V.screen = '';

  // Where each stop sits on the map: the dot on the line, and whether its sign is above or below.
  const STOPS = [[122, 486, 1], [262, 374, -1], [398, 486, 1], [534, 374, -1], [670, 486, 1], [806, 374, -1], [936, 486, 1], [1148, 486, 1]];
  const SIGN_W = 204;
  const SIGN_H = 94;
  const TOWER = { x: 1148, base: 476, h: 300, w: 196 };
  // How to beat each rule, in one breath.
  const HOW = {
    train: 'Do different things. The same move again is worth less each time.',
    critic: 'Set it up, add a trick, then score. He likes a little work.',
    rush: 'When the doors beep, beat a courier with a skill move: they miss the stop.',
    roof: 'Take the ball into the spotlight first. Then show off.',
    guests: 'Mix skills, shots and passes. The crowd goes to whoever surprises it.',
    duo: 'Pass, pass, pass, shoot. Cut out their third pass before it lands.',
    night: 'Win any two. All three are always played.',
    pigeon: 'Leave the circle. With none of yours in it, the flock turns on her. An ovation sends it home.',
  };
  const JUDGES = [['bof', 'MONSIEUR BOF'], ['ourlet', 'MME OURLET'], ['gerard', 'GÉRARD']];
  const LOOK_COLOR = { feet: '#b9a6ff', boot: '#ffd36b', heart: '#ff3d9a' };
  const CLOTH_NAME = { bell: 'THE COWBELL', own: 'YOUR OWN', rival: 'YOUR RIVAL’S' };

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
    page: 0, // champion: the lights, the crew, the other channel
    pageT: 0,
    step: 0, // atelier: cloth, cut, wear
    cloth: '',
    cut: 0,
    heard: {},
  };

  const R = () => FS.Render;
  const A = () => FS.ParisArt;
  const C = () => FS.ParisArt.C;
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
    S.pageT = 0;
    S.step = 0;
    S.cloth = '';
    S.cut = 0;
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
  const you = () => (S.vm && S.vm.you) || {};
  const rival = () => (S.vm && S.vm.rival) || null;
  const myKit = () => (you().origin && you().origin.kit) || FS.TEAMS[0];
  const rivalKit = () => (rival() && rival().origin && rival().origin.kit) || FS.TEAMS[1];
  const upper = (s) => String(s || '').toUpperCase();
  const stars = () => (S.vm && S.vm.stars) || { got: 0, max: 24 };
  const lights = () => FS.clamp(Number(S.vm && (S.vm.lights !== undefined ? S.vm.lights : stars().got)) || 0, 0, 24);
  const scoreOf = (r) => (r && r.score ? r.score[0] + ' - ' + r.score[1] + (r.pens ? '  (PENS ' + r.pens[0] + '-' + r.pens[1] + ')' : '') : '');
  const still = () => A().still();

  // A judge, a friend or anybody in the cast, ready to draw. null when the cast has nobody of that name.
  const people = {};
  function person(id) {
    if (people[id] === undefined) {
      const P = FS.ParisCast && FS.ParisCast.PEOPLE && FS.ParisCast.PEOPLE[id];
      people[id] = null;
      if (P) {
        const star = FS.Legends.star(FS.ParisCast.legend(id));
        people[id] = { face: { star, num: star.num, pos: star.pos, n: P.n }, kit: P.kit, name: P.n };
      }
    }
    return people[id];
  }
  // Who is talking: their face, kit, name and colour.
  function speaker(who) {
    const cap = you().captain;
    if (who === 'you') return { face: cap, kit: myKit(), name: (cap && cap.n) || 'YOU', color: C().teal };
    if (who === 'rival') {
      const f = rival() && rival().captain;
      return { face: f, kit: rivalKit(), name: (f && f.n) || 'YOUR RIVAL', color: '#ff8fc4' };
    }
    if (who === 'gerard') return { face: null, kit: null, name: 'Gérard', color: C().lilac, bird: true };
    const p = person(who);
    return p ? { face: p.face, kit: p.kit, name: p.name, color: C().lamp } : { face: null, kit: null, name: upper(who), color: C().lamp };
  }

  // ---------------------------------------------------------------- buttons
  // o: fill, edge, size, first (where the focus starts), draw(ctx, item) for items that are not plain buttons.
  const item = (id, x, y, w, h, label, act, o) => Object.assign({ id, x, y, w, h, label, act }, o);
  const main = (id, x, y, w, h, label, act, o) => item(id, x, y, w, h, label, act, Object.assign({ first: true, pink: true, size: 32 }, o));
  const toMap = () => item('back', 20, 14, 150, 58, '◀ MAP', () => send({ a: 'map' }), { size: 22 });
  const crewButton = () => item('crew', 1110, 14, 150, 58, 'MY CREW', () => send({ a: 'crew' }), { size: 21 });

  function paint(ctx, b) {
    if (b.draw) return b.draw(ctx, b);
    const a = A();
    const c = C();
    a.box(ctx, b.x + 3, b.y + 5, b.w, b.h, 'rgba(2,1,14,0.55)', null, 0, 16);
    if (b.pink) {
      a.glow(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.66, c.pink, 0.3 + 0.2 * a.pulse(S.t), Math.min(1, (b.h * 1.5) / b.w));
      a.box(ctx, b.x, b.y, b.w, b.h, '#c41f6e', null, 0, 16);
      a.frame(ctx, b.x + 4, b.y + 4, b.w - 8, b.h - 8, c.pink, 3, 1, 13);
    } else {
      a.box(ctx, b.x, b.y, b.w, b.h, b.fill || c.deep, null, 0, 16);
      a.frame(ctx, b.x + 3, b.y + 3, b.w - 6, b.h - 6, b.edge || c.violet, 2.5, 1, 14);
    }
    a.say(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 26, c.cream, b.w - 24);
    if (b.badge) {
      a.box(ctx, b.x + b.w - 50, b.y + b.h - 8, 58, 22, c.lamp, null, 0, 11);
      a.say(ctx, b.badge, b.x + b.w - 21, b.y + b.h + 4, 15, c.ink, 50);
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
    S.focus = '';
    sfx(sound || 'ok');
  }

  // ---------------------------------------------------------------- shared pieces
  // The heading: a neon sign that catches as the screen opens.
  function header(ctx, title, sub, color) {
    const a = A();
    const c = color || C().pink;
    a.panel(ctx, 250, 8, 780, 72, 'rgba(106,60,255,0.6)', 18);
    a.neon(ctx, title, 640, sub ? 34 : 45, sub ? 34 : 40, c, 744, a.flick(S.t, 0.05));
    if (sub) a.say(ctx, sub, 640, 66, 16, C().lilac, 744);
  }
  function starRows(ctx, ev, x, y, w, h, o) {
    const a = A();
    const c = C();
    o = o || {};
    a.panel(ctx, x, y, w, h, 'rgba(255,211,107,0.55)');
    const stars = list(ev.stars).slice(0, 3);
    const top = o.title === false ? 6 : 32;
    if (o.title !== false) a.say(ctx, 'THREE STARS, THREE LIGHTS', x + 18, y + 20, 16, c.lamp, w - 36, { align: 'left' });
    const row = (h - top - 6) / 3;
    stars.forEach((s, i) => {
      const cy = y + top + row * (i + 0.5);
      a.star(ctx, x + 30, cy, Math.min(13, row * 0.44), s.got);
      a.wrap(ctx, s.text, x + 52, cy, row < 36 ? 16 : 18, s.got ? '#ffe9ad' : c.cream, w - 64, row < 36 ? 1 : 2, { align: 'left', mid: true });
    });
  }
  // A face in a round window, for whoever is talking.
  function portrait(ctx, sp, x, y, r) {
    const a = A();
    ctx.save();
    a.dot(ctx, x, y, r, C().dusk);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, FS.TAU);
    ctx.clip();
    if (sp.bird) a.pigeon(ctx, x + 6, y + r * 0.95, r / 58, { judge: true });
    else if (sp.face) a.person(ctx, sp.face, x - 1, y + r * 2.1, r / 30, sp.kit, 'idle', S.t, { noShadow: true, portrait: true });
    else R().emoji(ctx, '💬', x, y, r);
    ctx.restore();
    a.tube(ctx, (g) => {
      g.beginPath();
      g.arc(x, y, r, 0, FS.TAU);
    }, sp.color || C().violet, 2.5);
  }
  const linesOf = (ev) => (ev && ev.state !== 'locked' ? list(ev.scene) : []);
  function talkItem(ev, x, y, w, h) {
    const n = linesOf(ev).length;
    if (!n) return [];
    const next = () => {
      S.line = (S.line + 1) % n;
      sfx('menu');
    };
    return [item('talk', x, y, w, h, 'NEXT LINE', next, { draw: (ctx, b) => talkBar(ctx, b, ev) })];
  }
  function talkBar(ctx, b, ev) {
    const a = A();
    const all = linesOf(ev);
    const l = all[S.line % all.length] || { who: '', text: '' };
    const sp = speaker(l.who);
    a.panel(ctx, b.x, b.y, b.w, b.h, 'rgba(185,166,255,0.6)', 18);
    portrait(ctx, sp, b.x + 48, b.y + b.h / 2, Math.min(34, b.h / 2 - 8));
    a.say(ctx, upper(sp.name), b.x + 98, b.y + 19, 17, sp.color, 340, { align: 'left' });
    a.wrap(ctx, l.text, b.x + 98, b.y + b.h / 2 + 12, 21, C().cream, b.w - 188, 2, { align: 'left', mid: true });
    if (all.length > 1) {
      a.say(ctx, (S.line % all.length) + 1 + ' / ' + all.length, b.x + b.w - 40, b.y + 20, 15, C().lilac, 60);
      a.say(ctx, '▶', b.x + b.w - 40, b.y + b.h / 2 + 10 + (still() ? 0 : Math.sin(S.t * 5) * 2), 22, C().pink, 40);
    }
  }
  function cityRoom(ctx, seed, o) {
    const a = A();
    o = o || {};
    a.sky(ctx, o.horizon || 560, { seed });
    a.roofs(ctx, -20, 1300, 560, seed + 1, 60, 190, { color: '#141138', roof: '#201c52', lit: 0.1 });
    a.roofs(ctx, -40, 1300, 600, seed + 9, 30, 90, { color: '#0d0b27', roof: '#17143c', lit: 0.07 });
    ctx.fillStyle = a.grad(ctx, 0, 598, 0, 720, [[0, '#120f33'], [1, '#05040f']]);
    ctx.fillRect(0, 598, FS.W, 122);
    a.wet(ctx, 60, 604, 180, 110, '#ff3d9a', 0.22, seed + 2);
    a.wet(ctx, 520, 604, 240, 110, '#6a3cff', 0.3, seed + 3);
    a.wet(ctx, 1010, 604, 190, 110, '#ffd36b', 0.18, seed + 4);
  }

  // ---------------------------------------------------------------- map
  const signBox = (i) => {
    const [x, y, side] = STOPS[i] || STOPS[0];
    return [x - SIGN_W / 2, side > 0 ? y + 24 : y - 24 - SIGN_H, SIGN_W, SIGN_H];
  };
  function mapItems() {
    const vm = S.vm;
    const out = [item('back', 16, 12, 124, 58, '◀ BACK', () => send({ a: 'back' }), { size: 20 })];
    const cleared = vm.stage === 'cleared';
    const atelier = vm.atelier && (vm.atelier.open || vm.atelier.sewn);
    if (cleared) out.push(main('champion', 682, 12, 164, 58, 'THE FINALE', () => send({ a: 'champion' }), { size: 21 }));
    if ((vm.at || 0) >= 1 && vm.look) out.push(item('look', 858, 12, 112, 58, 'LOOK', () => send({ a: 'look' }), { size: 21 }));
    if (atelier) out.push(item('atelier', 982, 12, 140, 58, 'ATELIER', () => send({ a: 'atelier' }), { size: 21, edge: C().lamp, badge: vm.atelier.sewn ? '' : 'NEW' }));
    out.push(item('crew', 1134, 12, 130, 58, 'MY CREW', () => send({ a: 'crew' }), { size: 19 }));
    waiting(out);
    events()
      .slice(0, 8)
      .forEach((ev, i) => {
        const [x, y, w, h] = signBox(i);
        out.push(item('stop:' + ev.e, x, y, w, h, ev.title, () => send({ a: 'open', e: ev.e }), { first: !cleared && ev.state === 'next', draw: (ctx, b) => stopSign(ctx, b, ev, i) }));
      });
    return out;
  }
  // What waits in the career, when it tells us (vm.career, update 2.1): packs and
  // training side by side, and the way on once Paris is done.
  function waiting(out) {
    const k = S.vm.career;
    if (!k) return;
    const two = k.packs > 0 && k.training > 0;
    const w = two ? 124 : 256;
    if (k.packs > 0) out.push(item('packs', 530, 82, w, 56, (two ? 'PACKS ' : 'OPEN PACKS  ·  ') + k.packs, () => send({ a: 'packs' }), { size: 18, edge: C().lamp }));
    if (k.training > 0) out.push(item('train', two ? 662 : 530, 82, w, 56, (two ? 'TRAIN ' : 'TRAINING  ·  ') + k.training, () => send({ a: 'train' }), { size: 18, edge: C().teal }));
    if (S.vm.stage === 'cleared' && k.next) out.push(main('travel', 530, k.packs > 0 || k.training > 0 ? 146 : 82, 256, 56, 'NEXT: ' + upper(k.next.place) + ' ▶', () => send({ a: 'travel', id: k.next.id }), { size: 19 }));
  }
  function stopSign(ctx, b, ev, i) {
    const a = A();
    const c = C();
    const { x, y, w, h } = b;
    const next = ev.state === 'next';
    const done = ev.state === 'done';
    const cx = x + w / 2;
    if (next) {
      a.glow(ctx, cx, y + h / 2, w * 0.7, c.pink, 0.35 + 0.3 * a.pulse(S.t), 0.7);
      a.frame(ctx, x - 5, y - 5, w + 10, h + 10, c.pink, 3, 0.6 + 0.4 * a.pulse(S.t), 14);
    } else if (done) a.glow(ctx, cx, y + h / 2, w * 0.6, c.violet, 0.3 * a.flick(S.t, 0.15 + i * 0.12), 0.6);
    const lit = done ? a.flick(S.t, 0.15 + i * 0.12) > 0.5 : next;
    a.enamel(ctx, x, y, w, h, lit);
    a.say(ctx, ev.station || ev.title, cx, y + 23, 23, lit ? '#ffffff' : '#a9a4d6', w - 32, { font: a.SIGN });
    ctx.fillStyle = lit ? 'rgba(255,255,255,0.45)' : 'rgba(169,164,214,0.3)';
    ctx.fillRect(x + 20, y + 39, w - 40, 1.5);
    const got = list(ev.stars);
    for (let k = 0; k < 3; k++) a.star(ctx, cx - 26 + k * 26, y + 55, 10, got[k] && got[k].got);
    const foot = y + 77;
    if (next) a.say(ctx, ev.retry ? 'TRY AGAIN ▶' : 'NEXT STOP ▶', cx, foot, 18, '#ffd9ec', w - 24);
    else if (done) a.say(ctx, (ev.won ? '✓ WON ' : '✕ LOST ') + (ev.best && ev.best.score ? (ev.best.pens ? 'ON PENS' : ev.best.score[0] + '-' + ev.best.score[1]) : ''), cx, foot, 16, ev.won ? c.teal : '#ffc2c8', w - 24);
    else {
      a.padlock(ctx, cx - 40, foot - 6, 0.7);
      a.say(ctx, 'NOT YET', cx + 10, foot, 15, '#a9a4d6', 74);
    }
  }
  // The violet line, kinks and all. `n` stops of it are lit.
  function lineMap(ctx, n) {
    const a = A();
    const pts = [[-30, 486]];
    STOPS.forEach(([x, y], i) => {
      const prev = pts[pts.length - 1];
      if (i && prev[1] !== y) {
        const d = Math.abs(y - prev[1]) / 2;
        const mid = (STOPS[i - 1][0] + x) / 2;
        const up = Math.min(d, 46);
        pts.push([mid - up, prev[1]], [mid + up, y]);
      }
      pts.push([x, y]);
    });
    const path = (upto) => (g) => {
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      let seen = 0;
      for (let i = 1; i < pts.length && seen < upto; i++) {
        g.lineTo(pts[i][0], pts[i][1]);
        if (STOPS.some((s) => s[0] === pts[i][0] && s[1] === pts[i][1])) seen++;
      }
    };
    a.tube(ctx, path(8), '#3a2b86', 8, 0.35);
    if (n > 0) a.tube(ctx, path(n), C().violet, 8, 1);
  }
  // Twenty-four windows and lamps over the roofs, left to right.
  const ROOFLINE = [12, 2, 16, 6, 18, 0, 14, 8];
  const LAMPS = Array.from({ length: 24 }, (_, i) => {
    const house = Math.floor(i / 3);
    return [52 + house * 122 + (i % 3) * 30, 198 + ROOFLINE[house]];
  });
  function cityLights(ctx, n, t, wave) {
    const a = A();
    for (let i = 0; i < 24; i++) {
      const [x, y] = LAMPS[i];
      const on = i < n && a.flick(t, (wave || 0.04) * i) > 0.5;
      if (on) {
        a.glow(ctx, x + 9, y + 12, 30, '#ffd36b', 0.55);
        a.box(ctx, x, y, 18, 26, '#ffe29a', null, 0, 8);
        ctx.fillStyle = '#8a5a10';
        ctx.fillRect(x + 8, y + 3, 2, 23);
        ctx.fillRect(x, y + 13, 18, 2);
      } else a.box(ctx, x, y, 18, 26, '#0a0920', '#6a63ad', 1.5, 8);
    }
  }
  function mapStill(g, at) {
    const a = A();
    a.sky(g, 332, { seed: 11, low: '#4a2a78' });
    a.moon(g, 640, 138, 22);
    a.roofs(g, -20, 1000, 326, 21, 30, 92, { color: '#1a1648', roof: '#2a2466', lit: 0.05 });
    // the block the lamps are on
    g.fillStyle = '#100e30';
    for (let i = 0; i < 8; i++) {
      const x = 40 + i * 122;
      const y = 198 + ROOFLINE[i];
      a.poly(g, [[x - 2, y - 10], [x + 8, y - 24], [x + 92, y - 24], [x + 102, y - 10]], '#2c2570');
      g.fillStyle = '#100e30';
      g.fillRect(x, y - 10, 100, 340 - y + 10);
      g.fillStyle = 'rgba(185,166,255,0.2)';
      g.fillRect(x, y - 10, 100, 2);
    }
    // the river under the line
    g.fillStyle = a.grad(g, 0, 332, 0, 720, [[0, '#181244'], [0.5, '#100c30'], [1, '#070616']]);
    g.fillRect(0, 332, FS.W, 388);
    g.fillStyle = '#2a2466';
    g.fillRect(0, 332, FS.W, 4);
    a.roofs(g, 1040, 1300, 470, 31, 20, 50, { color: '#14113a', roof: '#231d5c' });
    for (let i = 0; i < 8; i++) a.wet(g, 46 + i * 122, 340, 88, 90, i % 3 ? '#6a3cff' : '#ff3d9a', 0.2, 40 + i);
    a.wet(g, 1070, 490, 140, 100, '#ffd36b', 0.14, 9);
    const r = a.seeded(77);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = 'rgba(185,166,255,' + (0.06 + r() * 0.12).toFixed(3) + ')';
      g.fillRect(r() * FS.W, 340 + r() * 270, 10 + r() * 40, 1.5);
    }
    lineMap(g, at);
  }
  // A short train runs the line's lower levels every so often.
  function train(ctx, t) {
    const a = A();
    if (still()) return;
    const x = ((t * 120) % 1900) - 300;
    for (let i = 0; i < 3; i++) {
      const cx = x - i * 66;
      a.box(ctx, cx, 341, 60, 18, '#2c2570', '#b9a6ff', 1.5, 6);
      ctx.fillStyle = '#ffe29a';
      for (let w = 0; w < 3; w++) ctx.fillRect(cx + 8 + w * 17, 345, 11, 7);
      a.wet(ctx, cx, 362, 60, 22, '#ffd36b', 0.3, i + 2);
    }
    a.glow(ctx, x + 62, 350, 26, '#ffd36b', 0.8);
  }
  function dots(ctx) {
    const a = A();
    const c = C();
    events()
      .slice(0, 8)
      .forEach((ev, i) => {
        const [x, y, side] = STOPS[i];
        const next = ev.state === 'next';
        const done = ev.state === 'done';
        ctx.fillStyle = done || next ? '#b9a6ff' : '#4a3f92';
        ctx.fillRect(x - 2, side > 0 ? y : y - 26, 4, 26);
        a.glow(ctx, x, y, next ? 46 : done ? 26 : 0.1, next ? c.pink : c.violet, next ? 0.5 + 0.4 * a.pulse(S.t) : 0.7);
        a.dot(ctx, x, y, 17, next ? c.pink : done ? c.cream : c.dead);
        a.dot(ctx, x, y, 12, next ? '#ffffff' : done ? c.violet : '#0b0a1f');
        a.say(ctx, ev.n, x, y + 1, 15, next ? c.ink : done ? '#ffffff' : '#a9a4d6', 22);
      });
  }
  function ticker(ctx, x, y, w, h) {
    const a = A();
    const c = C();
    const news = (S.vm && S.vm.news) || null;
    a.panel(ctx, x, y, w, h, 'rgba(106,60,255,0.7)');
    a.logo(ctx, x + 38, y + 44, 0.82);
    const tx = x + 76;
    a.say(ctx, 'CANAL MINUIT', tx, y + 16, 16, c.lilac, 140, { align: 'left' });
    a.dot(ctx, tx + 152, y + 16, 5, Math.floor(S.t * 2) % 2 && !still() ? '#7a2440' : '#ff5d6c');
    a.say(ctx, 'ON AIR', tx + 164, y + 16, 15, '#ff9aa4', 70, { align: 'left' });
    a.say(ctx, news ? news.title : 'PLEASE STAND BY', tx, y + 39, 19, c.cream, w - 90, { align: 'left' });
    a.wrap(ctx, news ? news.sub : 'Nobody is watching yet. Nobody admits it.', tx, y + 61, 15, c.soft, w - 90, 2, { align: 'left' });
  }
  function mapBg(ctx, items) {
    const vm = S.vm;
    const a = A();
    const c = C();
    const n = lights();
    const at = FS.clamp((vm.at || 0) + 1, 1, 8);
    a.layer(ctx, 'map', 'map' + at, (g) => mapStill(g, at));
    if (!still()) {
      for (let i = 0; i < 14; i++) a.dot(ctx, (i * 293) % 1270, 82 + ((i * 71) % 110), 1.6, 'rgba(255,246,228,' + (0.2 + 0.7 * a.pulse(S.t + i * 1.7, 2)).toFixed(2) + ')');
    }
    a.tower(ctx, TOWER.x, TOWER.base, TOWER.h, TOWER.w, n / 24, S.t);
    cityLights(ctx, n, S.t);
    train(ctx, S.t);
    dots(ctx);
    // the sign over it all
    a.neon(ctx, vm.name || 'UNDER THE LIGHTS', 414, 33, 34, c.pink, 500, a.flick(S.t, 0.1));
    a.say(ctx, 'PARIS  ·  CHAPTER 3  ·  LIGNE M', 414, 65, 16, c.lilac, 500);
    ticker(ctx, 16, 82, 500, 96);
    // the count of lights, which is the progress
    a.panel(ctx, 800, 82, 236, 96, 'rgba(255,211,107,0.7)');
    a.star(ctx, 834, 116, 18, true);
    a.say(ctx, n + ' / 24', 940, 117, 38, '#ffe29a', 150);
    a.say(ctx, n >= 24 ? 'THE CITY IS LIT' : 'LIGHTS ON', 918, 147, 15, c.cream, 214);
    a.box(ctx, 814, 162, 208, 6, '#231d56', null, 0, 3);
    if (n) a.box(ctx, 814, 162, (208 * n) / 24, 6, '#ffd36b', null, 0, 3);
    infoStrip(ctx, items);
  }
  // What is next, or what the ring is on; and the rival, who has opinions.
  function infoStrip(ctx, items) {
    const a = A();
    const c = C();
    const vm = S.vm;
    const f = S.keys ? items.find((b) => b.id === S.focus && b.id.startsWith('stop:')) : null;
    const ev = f ? eventOf(f.id.slice(5)) : nextEvent();
    const y = 614;
    const w = 800;
    a.panel(ctx, 16, y, w, 98, ev && ev.state === 'next' ? 'rgba(255,61,154,0.8)' : 'rgba(185,166,255,0.45)');
    if (vm.saved === false) {
      a.wrap(ctx, 'This device cannot save: keep the game open to keep your progress.', 416, y + 49, 21, '#ffc2c8', w - 40, 2, { mid: true });
    } else if (ev) {
      const locked = ev.state === 'locked';
      const foe = ev.foe || {};
      portrait(ctx, locked ? { face: null, color: c.violet } : { face: foe.captain, kit: foe.kit, color: ev.state === 'next' ? c.pink : c.violet }, 62, y + 49, 36);
      const tag = ev.state === 'next' ? 'NEXT: STOP ' + ev.n : ev.state === 'done' ? 'PLAYED: STOP ' + ev.n : 'LATER: STOP ' + ev.n;
      a.say(ctx, tag, 112, y + 18, 16, ev.state === 'next' ? '#ff8fc4' : c.lilac, 190, { align: 'left' });
      a.say(ctx, ev.title, 112, y + 45, 26, c.cream, 420, { align: 'left' });
      a.say(ctx, locked ? 'Somebody is waiting down the line.' : 'against ' + (foe.name || 'somebody'), 800, y + 20, 17, c.lamp, 290, { align: 'right' });
      const got = list(ev.stars);
      for (let k = 0; k < 3; k++) a.star(ctx, 742 + k * 26, y + 47, 10, got[k] && got[k].got);
      a.wrap(ctx, ev.blurb || '', 112, y + 75, 17, c.soft, 690, 2, { align: 'left', mid: true });
    } else {
      a.wrap(ctx, vm.stage === 'cleared' ? 'The whole line is yours, and the city knows it. Any stop can be played again.' : 'The line is waiting.', 416, y + 49, 22, c.cream, w - 40, 2, { mid: true });
    }
    const r = rival();
    if (!r) return;
    a.panel(ctx, 828, y, 436, 98, 'rgba(255,143,196,0.55)');
    a.person(ctx, r.captain, 866, y + 92, 1.0, rivalKit(), 'guard', S.t, { flip: false });
    const rec = r.record || { w: 0, l: 0 };
    a.say(ctx, upper(r.captain && r.captain.n), 904, y + 18, 16, '#ff8fc4', 220, { align: 'left' });
    a.say(ctx, 'YOU ' + rec.w + ' - ' + rec.l, 1250, y + 18, 16, c.lilac, 116, { align: 'right' });
    a.wrap(ctx, r.line ? '“' + r.line + '”' : 'Your rival is saying nothing. For once.', 904, y + 62, 16, c.cream, 346, 3, { align: 'left', mid: true });
  }

  // ---------------------------------------------------------------- an event's poster
  const current = () => eventOf(S.extra.e) || nextEvent() || events()[0] || null;
  const BIG = { x: 924, y: 620, w: 336, h: 88 };
  function playButton(ev) {
    const { x, y, w, h } = BIG;
    if (ev.state === 'locked') return [];
    if (ev.e === 'night') return [main('night', x, y, w, h, 'THREE SHOWS ▶', () => send({ a: 'night' }), { size: 30 })];
    return [main('play', x, y, w, h, ev.state === 'done' ? 'PLAY AGAIN ▶' : ev.retry ? 'RUN IT BACK ▶' : 'PLAY ▶', () => send({ a: 'play', e: ev.e, leg: '' }), { size: 36 })];
  }
  function eventItems() {
    const ev = current();
    const out = [toMap()];
    if (!ev) return out;
    out.push(crewButton());
    return out.concat(talkItem(ev, 20, 620, 890, 88), playButton(ev));
  }
  const stopLine = (ev) => ev.station + '  ·  STOP ' + ev.n + ' OF 8' + (ev.state === 'done' && ev.best ? '  ·  BEST ' + (ev.won ? 'WON ' : 'LOST ') + scoreOf(ev.best) : '');

  // The opponent on a lit stage, the crew behind, the name in tubes above.
  function stage(ctx, ev, x, y, w, h) {
    const a = A();
    const c = C();
    const foe = ev.foe || {};
    const locked = ev.state === 'locked';
    const floor = y + h - 74;
    a.panel(ctx, x, y, w, h, 'rgba(106,60,255,0.8)', 18);
    ctx.save();
    a.box(ctx, x + 12, y + 12, w - 24, h - 24, null, null, 0, 12);
    ctx.clip();
    ctx.fillStyle = a.grad(ctx, 0, y, 0, floor, [[0, '#0c0a26'], [1, '#2b1d68']]);
    ctx.fillRect(x, y, w, floor - y);
    ctx.fillStyle = a.grad(ctx, 0, floor, 0, y + h, [[0, '#4a2f8a'], [1, '#120c30']]);
    ctx.fillRect(x, floor - 4, w, y + h - floor + 4);
    ctx.restore();
    const cx = x + w / 2;
    const sway = still() ? 0 : Math.sin(S.t * 0.8) * 26;
    a.beam(ctx, x + 40, y + 100, cx - 30 + sway, floor + 6, 190, locked ? '#6a3cff' : '#fff0c0', 0.22);
    a.beam(ctx, x + w - 40, y + 100, cx + 30 - sway, floor + 6, 190, locked ? '#6a3cff' : '#ff3d9a', 0.2);
    a.neon(ctx, locked ? '? ? ?' : upper(foe.name), cx, y + 50, 44, c.pink, w - 60, a.flick(S.t, 0.2));
    if (foe.nick && !locked) a.say(ctx, foe.nick, cx, y + 88, 18, c.lamp, w - 60);
    const cap = foe.captain;
    const others = list(foe.team).filter((f) => !cap || f.id !== cap.id).slice(0, 3);
    const spots = [x + 76, x + w - 150, x + w - 62];
    others.forEach((f, i) => {
      a.person(ctx, f, spots[i], floor - 14, 1.3, foe.kit, 'idle', S.t + i, { shade: locked, flip: i > 0 });
      a.say(ctx, locked ? '???' : upper(f.n), spots[i], floor + (i === 2 ? 26 : 8), 15, c.soft, [120, 148, 112][i]);
    });
    a.person(ctx, cap, cx - 34, floor + 18, 2.7, foe.kit, 'guard', S.t, { shade: locked, mirror: true });
    a.say(ctx, locked ? 'WHO IS IT?' : upper(cap && cap.n), cx - 34, floor + 50, 22, c.cream, 200);
    a.bulbs(ctx, x + 6, y + 6, w - 12, h - 12, S.t, { gap: 34, r: 3.5, off: locked });
    if (locked) notYet(ctx, cx, y + 190);
  }
  // Whoever makes goals for each other in your crew, by name, when somebody does.
  function pairLine() {
    const d = S.vm && S.vm.duo;
    const call = S.vm && S.vm.call;
    return d && d.a && d.b ? ' You have ' + (d.name ? d.name + ': ' : '') + d.a.n + ' and ' + d.b.n + '.' + (call ? ' ' + call[0].toUpperCase() + call.slice(1) + ' counts too.' : '') : '';
  }
  // The duo your rival brings, and the answer to it. Without one, how to win the crowd.
  function rivalHow() {
    const d = (rival() || {}).duo;
    return d ? 'They have ' + d.name + '. ' + d.counter : HOW.guests;
  }
  function notYet(ctx, x, y) {
    const a = A();
    a.panel(ctx, x - 160, y - 46, 320, 92, C().violet);
    a.padlock(ctx, x - 118, y - 10, 2, '#b9a6ff');
    a.neon(ctx, 'NOT YET', x + 26, y - 8, 36, C().violet, 210, 1);
    a.say(ctx, 'Ride the line this far first.', x + 26, y + 26, 16, C().cream, 230, { font: a.BODY });
  }
  function ruleBox(ctx, x, y, w, h, title, text, color, size) {
    const a = A();
    a.panel(ctx, x, y, w, h, color);
    a.say(ctx, title, x + 18, y + 20, 16, color, w - 36, { align: 'left' });
    a.wrap(ctx, text, x + 18, y + 34 + (h - 34) / 2, size || 21, C().cream, w - 36, h > 90 ? 3 : 2, { align: 'left', mid: true });
  }
  function rewardBox(ctx, ev, x, y, w, h) {
    const a = A();
    const c = C();
    a.panel(ctx, x, y, w, h, 'rgba(255,211,107,0.55)');
    R().emoji(ctx, '🏆', x + 34, y + h / 2, 28);
    a.say(ctx, 'ON THE LINE', x + 66, y + 18, 15, c.lamp, 200, { align: 'left' });
    a.wrap(ctx, ev.reward || 'Three lights for the city.', x + 66, y + h / 2 + 11, 20, c.cream, w - 84, 1, { align: 'left', mid: true });
    if (ev.friend) a.say(ctx, 'All 3 stars: ' + ev.friend + ' joins', x + w - 16, y + 18, 15, c.teal, w - 220, { align: 'right' });
  }
  // The ordinary poster, and the night's with its three acts.
  function eventBg(ctx) {
    const ev = current();
    const a = A();
    const c = C();
    if (!ev) {
      a.layer(ctx, 'room', 'event', (g) => cityRoom(g, 5));
      return;
    }
    if (ev.e === 'pigeon') return pigeonBg(ctx, ev);
    if (ev.e === 'guests') return guestsBg(ctx, ev);
    a.layer(ctx, 'room', 'event', (g) => cityRoom(g, 5));
    const locked = ev.state === 'locked';
    header(ctx, ev.title, stopLine(ev));
    stage(ctx, ev, 20, 90, 532, 516);
    const x = 572;
    const w = 688;
    a.wrap(ctx, locked ? 'The line knows who is waiting here. The line says: wait.' : ev.blurb || '', x + w / 2, 112, 19, c.cream, w - 30, 2, { mid: true, italic: true });
    ruleBox(ctx, x, 140, w, 76, 'THE RULE', ev.twist || 'No rule. Just the match.', c.pink, 23);
    if (ev.legs) {
      // the three acts
      const shows = list(S.vm.night && S.vm.night.shows);
      shows.slice(0, 3).forEach((s, i) => {
        const sx = x + i * ((w + 12) / 3);
        const sw = (w - 24) / 3;
        a.panel(ctx, sx, 228, sw, 138, 'rgba(255,61,154,0.55)');
        a.say(ctx, 'ACT ' + (i + 1), sx + sw / 2, 246, 15, c.lilac, sw - 20);
        R().emoji(ctx, s.icon || '🎭', sx + sw / 2, 276, 30);
        a.wrap(ctx, locked ? '? ? ?' : s.title, sx + sw / 2, 312, 19, c.cream, sw - 16, 2, { mid: true, weight: 'bold', font: a.HEAD });
        const foe = s.foe || {};
        a.say(ctx, s.r ? (s.r.won ? '✓ WON ' : '✕ LOST ') + scoreOf(s.r) : locked ? '' : foe.name, sx + sw / 2, 348, 16, s.r ? (s.r.won ? c.teal : '#ffc2c8') : c.lamp, sw - 16);
      });
      ruleBox(ctx, x, 378, w, 70, 'HOW TO BEAT IT', HOW.night, c.teal, 20);
    } else ruleBox(ctx, x, 228, w, 116, ev.help ? 'LULU SAYS' : 'HOW TO BEAT IT', ev.help || (HOW[ev.e] || 'Play your own game, and vary it.') + (ev.e === 'duo' ? pairLine() : ''), c.teal);
    const top = ev.legs ? 458 : 356;
    starRows(ctx, ev, x, top, w, 530 - top, { title: !ev.legs });
    rewardBox(ctx, ev, x, 540, w, 66);
    if (locked) lockedBar(ctx);
  }
  function lockedBar(ctx) {
    const a = A();
    a.panel(ctx, 20, 620, 890, 88, 'rgba(185,166,255,0.45)', 18);
    a.wrap(ctx, 'This stop is still dark. Play the ones before it and its sign comes on.', 465, 664, 22, C().cream, 850, 2, { mid: true });
  }

  // The guest list: a red carpet and two crews looking at each other.
  function guestsBg(ctx, ev) {
    const a = A();
    const c = C();
    const r = rival() || {};
    const foe = ev.foe || {};
    const locked = ev.state === 'locked';
    a.layer(ctx, 'room', 'guests', (g) => {
      cityRoom(g, 17);
      // the carpet runs away from us, between two ropes
      a.poly(g, [[566, 372], [714, 372], [948, 612], [332, 612]], '#8e1140');
      a.poly(g, [[600, 372], [680, 372], [790, 612], [490, 612]], 'rgba(255,61,154,0.18)');
      for (const side of [-1, 1]) {
        const posts = [0, 1, 2].map((i) => [640 + side * (86 + i * 118), 376 + i * 70, 1 + i * 0.35]);
        for (let i = 0; i < 2; i++) {
          const [x0, y0, s0] = posts[i];
          const [x1, y1, s1] = posts[i + 1];
          g.strokeStyle = '#ff5d8a';
          g.lineWidth = 3 + i * 2;
          g.beginPath();
          g.moveTo(x0, y0 - 34 * s0);
          g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 - 8, x1, y1 - 34 * s1);
          g.stroke();
        }
        for (const [px, py, s] of posts) {
          g.fillStyle = '#c9973a';
          g.fillRect(px - 3 * s, py - 36 * s, 6 * s, 36 * s);
          a.dot(g, px, py - 38 * s, 6 * s, '#ffd36b');
        }
      }
    });
    header(ctx, ev.title, stopLine(ev), c.lamp);
    a.beam(ctx, 40, 90, 250, 470, 280, '#19e6c8', 0.17);
    a.beam(ctx, 1240, 90, 1030, 470, 280, '#ff3d9a', 0.17);
    // both captains and whoever came with them
    const crew = (team, cap, kit, x, dir, shade) => {
      const others = list(team).filter((f) => !cap || f.id !== cap.id).slice(0, 3);
      others.forEach((f, i) => a.person(ctx, f, x + dir * [-116, 92, 156][i], [428, 432, 446][i], 1.45, kit, 'idle', S.t + i, { flip: dir < 0, shade }));
      a.person(ctx, cap, x, 462, 2.7, kit, 'guard', S.t + (dir < 0 ? 1.3 : 0), { flip: dir < 0, shade, mirror: true });
      a.neon(ctx, upper(cap && cap.n), x, 494, 28, dir > 0 ? c.teal : c.pink, 330, a.flick(S.t, dir > 0 ? 0.3 : 0.5));
    };
    crew(you().team, you().captain, myKit(), 220, 1, false);
    crew(foe.team, r.captain || foe.captain, rivalKit(), 1060, -1, locked);
    const rec = r.record || { w: 0, l: 0 };
    a.panel(ctx, 424, 92, 432, 178, 'rgba(255,211,107,0.7)');
    a.say(ctx, 'THE TWO OF YOU', 640, 114, 16, c.lamp, 400);
    a.neon(ctx, rec.w + ' - ' + rec.l, 640, 163, 66, c.lamp, 250, 1);
    a.say(ctx, 'YOU', 470, 163, 18, c.teal, 72);
    a.say(ctx, 'THEM', 810, 163, 18, '#ff8fc4', 72);
    const last = r.last;
    a.say(ctx, last ? 'Last time you ' + (last.won ? 'won ' : 'lost ') + scoreOf(last) : 'No history yet. Make some.', 640, 218, 18, c.cream, 400, { font: a.BODY });
    a.say(ctx, last ? (last.won ? 'You walk in to applause.' : 'They walk in to applause.') : 'The carpet is undecided.', 640, 246, 16, c.lilac, 400, { font: a.BODY });
    a.wrap(ctx, r.line ? '“' + r.line + '”' : '', 640, 298, 17, '#ffd9ec', 400, 2, { mid: true, italic: true });
    if (locked) notYet(ctx, 640, 390);
    ruleBox(ctx, 20, 514, 420, 94, 'THE RULE', ev.twist || '', c.pink, 19);
    ruleBox(ctx, 450, 514, 380, 94, ev.help ? 'LULU SAYS' : 'HOW TO BEAT IT', ev.help || rivalHow(), c.teal, 17);
    starRows(ctx, ev, 840, 514, 420, 94, { title: false });
    if (locked) lockedBar(ctx);
    else if (!linesOf(ev).length) rewardBox(ctx, ev, 20, 620, 890, 88);
  }

  // The finale: the tower, the wings and the flock.
  function pigeonBg(ctx, ev) {
    const a = A();
    const c = C();
    const foe = ev.foe || {};
    const locked = ev.state === 'locked';
    const beaten = ev.state === 'done' && ev.won;
    a.layer(ctx, 'room', 'pigeon', (g) => {
      a.sky(g, 560, { seed: 3, low: '#5a2a86' });
      a.moon(g, 620, 160, 34);
      a.roofs(g, -20, 1300, 596, 44, 30, 110, { color: '#0f0c2c', roof: '#1f1a50', lit: 0.1 });
      g.fillStyle = a.grad(g, 0, 594, 0, 720, [[0, '#17113c'], [1, '#05040f']]);
      g.fillRect(0, 594, FS.W, 126);
      a.wet(g, 200, 600, 260, 110, '#b9a6ff', 0.3, 8);
      a.wet(g, 900, 600, 200, 110, '#ff3d9a', 0.2, 6);
    });
    a.tower(ctx, 330, 590, 470, 400, lights() / 24, S.t, { beam: false, dark: '#3b3282' });
    const beat = still() ? 0 : Math.sin(S.t * 1.7);
    a.beam(ctx, 60, -10, 320, 560, 280, '#b9a6ff', 0.16);
    a.beam(ctx, 600, -10, 340, 560, 280, '#ff3d9a', 0.14);
    for (let i = 0; i < 7; i++) {
      const u = still() ? i * 0.9 : S.t * 0.45 + i * 0.9;
      a.pigeon(ctx, 330 + Math.cos(u) * (280 - (i % 3) * 26), 196 + Math.sin(u) * 46 + (i % 4) * 16, 0.3 + (i % 3) * 0.06, { fly: true, flap: 0.5 + 0.5 * Math.sin(S.t * 9 + i), flip: Math.sin(u) > 0 });
    }
    if (locked) a.glow(ctx, 330, 330, 300, '#6a3cff', 0.5);
    a.wings(ctx, 330, 330, 290, beat, locked);
    const bare = foe.captain && foe.captain.star ? Object.assign({}, foe.captain, { star: Object.assign({}, foe.captain.star, { acc: 'none' }) }) : null;
    a.person(ctx, bare, 326, 530, 3.6, foe.kit, beaten ? 'idle' : 'guard', S.t, { shade: locked, mirror: true });
    // her flock
    const birds = [[62, 556, 0.9, 1], [120, 590, 0.7, 1], [486, 582, 0.8, 0], [556, 550, 0.65, 0], [606, 596, 0.95, 0]];
    birds.forEach(([x, y, s, flip], i) => a.pigeon(ctx, x, y - (still() ? 0 : Math.max(0, Math.sin(S.t * 3 + i * 2)) * 4), s, { flip: !!flip }));
    header(ctx, 'THE LAST STOP', ev.station + '  ·  STOP ' + ev.n + ' OF 8' + (ev.state === 'done' && ev.best ? '  ·  BEST ' + (ev.won ? 'WON ' : 'LOST ') + scoreOf(ev.best) : ''), c.lilac);
    a.neon(ctx, locked ? 'SHE IS WAITING' : upper(foe.name), 330, 128, 50, c.pink, 530, a.flick(S.t, 0.25));
    a.say(ctx, beaten ? 'She would rather talk about tomorrow.' : locked ? 'At the end of the line. Under the lights.' : foe.style, 330, 168, 18, c.cream, 520, { italic: true, font: a.BODY, halo: c.ink });
    const x = 664;
    const w = 596;
    ruleBox(ctx, x, 92, w, 118, 'HER RULE', 'She raises a hand and the flock drops where the ball is. Get caught and you are pecked dizzy; a caught ball turns into the Chicken Ball.', c.pink, 19);
    ruleBox(ctx, x, 220, w, 108, 'HOW TO BEAT IT', HOW.pigeon, c.teal, 19);
    ruleBox(ctx, x, 338, w, 76, 'THE LAST 30 SECONDS', 'One spotlight, on her. The Chicken Ball. Faster flocks.', c.violet, 18);
    starRows(ctx, ev, x, 424, w, 108, { title: false });
    if (ev.help) {
      a.box(ctx, x, 540, w, 66, '#0e5a52', c.teal, 2, 12);
      R().emoji(ctx, '🥐', x + 30, 573, 24);
      a.wrap(ctx, ev.help, x + 58, 573, 19, c.cream, w - 74, 2, { align: 'left', mid: true });
    } else rewardBox(ctx, ev, x, 540, w, 66);
    if (locked) {
      notYet(ctx, 330, 540);
      lockedBar(ctx);
    }
  }

  // ---------------------------------------------------------------- the three theatres
  const night = () => (S.vm && S.vm.night) || { leg: '', wins: 0, shows: [], over: false, won: false };
  const front = (i) => 20 + i * 420;
  function nightItems() {
    const out = [toMap()];
    const ev = eventOf('night');
    out.push(crewButton());
    const n = night();
    if (!ev || ev.state === 'locked') return out;
    list(n.shows)
      .slice(0, 3)
      .forEach((s, i) => {
        const can = ev.state === 'done' ? !!s.r : n.leg === s.id;
        if (!can) return;
        const label = s.r ? 'PLAY IT AGAIN' : 'CURTAIN UP ▶';
        const lost = !n.shows.some((q) => q.r && !q.r.won) ? s.id === 'ourlet' : s === n.shows.find((q) => q.r && !q.r.won);
        out.push(main('play:' + s.id, front(i) + 28, 628, 344, 72, label, () => send({ a: 'play', e: 'night', leg: s.id }), { first: s.r ? lost : true, pink: !s.r || lost, size: s.r ? 23 : 28 }));
      });
    return out;
  }
  function theatre(ctx, s, i, n, locked) {
    const a = A();
    const c = C();
    const x = front(i);
    const w = 400;
    const open = !locked && !s.r && n.leg === s.id;
    const played = !!s.r;
    const color = open ? c.pink : played ? (s.r.won ? c.teal : '#ff8a94') : c.violet;
    // the house front
    a.box(ctx, x, 110, w, 506, '#1a1446', null, 0, 18);
    a.frame(ctx, x + 2, 112, w - 4, 502, color, 3, open ? 0.6 + 0.4 * a.pulse(S.t) : 0.8, 16);
    // the marquee
    a.box(ctx, x + 16, 122, w - 32, 114, '#fff1cf', null, 0, 10);
    a.bulbs(ctx, x + 16, 122, w - 32, 114, S.t + i, { gap: 24, r: 3, off: !open && !played });
    a.say(ctx, 'ACT ' + (i + 1) + (open ? '  ·  TONIGHT' : played ? '' : '  ·  LATER'), x + w / 2, 143, 15, '#7a1c5a', w - 70);
    a.say(ctx, locked ? '? ? ?' : s.title, x + w / 2, 173, 30, c.ink, w - 70);
    a.wrap(ctx, locked ? 'The posters are still rolled up.' : s.rule, x + w / 2, 212, 16, '#2b1d4a', w - 60, 2, { mid: true });
    // the doorway and who is in it
    const dx = x + 36;
    const dw = w - 72;
    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, 244, dw, 262);
    ctx.clip();
    ctx.fillStyle = a.grad(ctx, 0, 244, 0, 506, [[0, '#090720'], [1, open ? '#5a2a6a' : '#241a54']]);
    ctx.fillRect(dx, 244, dw, 262);
    ctx.fillStyle = '#3a2468';
    ctx.fillRect(dx, 468, dw, 38);
    const foe = s.foe || {};
    if (open) a.beam(ctx, x + w / 2, 244, x + w / 2, 484, 210, '#fff0c0', 0.3);
    if (!locked) a.person(ctx, foe.captain, x + w / 2, 486, 2.3, foe.kit, played ? (s.r.won ? 'down' : 'cheer') : 'guard', S.t + i);
    ctx.restore();
    a.curtain(ctx, dx, 244, dw, 262, open ? Math.min(1, S.t * 1.4) : played ? 0.72 : 0.06, S.t + i);
    a.box(ctx, dx, 244, dw, 262, null, '#c9973a', 4, 4);
    if (!open && !played) {
      a.padlock(ctx, x + w / 2, 352, 2.4, '#ffd36b');
      a.say(ctx, locked ? 'DARK' : 'NEXT UP LATER', x + w / 2, 422, 20, '#ffe9ad', dw - 30, { halo: c.ink });
    }
    a.say(ctx, locked ? 'Somebody' : foe.name, x + w / 2, 530, 24, c.cream, w - 40);
    a.say(ctx, locked ? '' : foe.nick, x + w / 2, 556, 15, c.lamp, w - 40);
    if (played) {
      a.box(ctx, x + 36, 570, w - 72, 36, s.r.won ? '#0e5a52' : '#6a1c38', color, 2, 10);
      a.say(ctx, (s.r.won ? '✓ YOURS  ' : '✕ THEIRS  ') + scoreOf(s.r), x + w / 2, 589, 20, '#ffffff', w - 90);
    } else a.say(ctx, open ? 'THE CURTAIN IS UP' : 'CURTAIN DOWN', x + w / 2, 589, 17, open ? '#ff8fc4' : c.lilac, w - 40);
    if (open) a.wet(ctx, x + 60, 620, 280, 8, '#ff3d9a', 0.5, i + 3);
  }
  function nightBg(ctx) {
    const a = A();
    const c = C();
    const n = night();
    const ev = eventOf('night');
    const locked = !!ev && ev.state === 'locked';
    a.layer(ctx, 'room', 'night', (g) => cityRoom(g, 29));
    header(ctx, 'THE SLEEPLESS NIGHT', 'THREE SHOWS, TWO WINS TAKE IT  ·  ALL THREE ARE PLAYED', c.pink);
    // wins so far, as three lamps between the shows and the header
    const shows = list(n.shows).slice(0, 3);
    for (let i = 0; i < 3; i++) {
      const s = shows[i];
      const x = 586 + i * 54;
      a.star(ctx, x, 95, 11, s && s.r && s.r.won);
      if (s && s.r && !s.r.won) a.say(ctx, '✕', x, 96, 15, '#ff8a94', 20);
    }
    const verdict = n.over ? (n.won ? 'THE NIGHT IS YOURS' : 'THE NIGHT GOT AWAY') : 'WINS: ' + (n.wins || 0) + ' OF 2 NEEDED';
    a.say(ctx, verdict, 550, 96, 17, n.over && n.won ? c.teal : c.cream, 290, { align: 'right' });
    a.say(ctx, n.over ? (n.wins || 0) + ' OF 3 SHOWS' : '', 730, 96, 17, c.lilac, 250, { align: 'left' });
    shows.forEach((s, i) => theatre(ctx, s, i, n, locked));
  }

  // ---------------------------------------------------------------- the broadcast
  const outcome = () => S.extra.outcome || null;
  const paperDone = () => S.t >= PAPER_DONE;
  function paperItems() {
    return paperDone() ? [main('next', 1010, 644, 250, 64, 'NEXT ▶', () => send({ a: 'next' }), { size: 32 })] : [];
  }
  const RANKS = ['BOF', 'PAS MAL', 'CHIC', 'OVATION'];
  const rankNames = () => (FS.ParisFlair && FS.ParisFlair.RANKS) || RANKS;
  const rankName = (i) => {
    const r = rankNames()[i];
    return (r && (r.name || (typeof r === 'string' && r))) || RANKS[i] || '';
  };
  function studio(g) {
    const a = A();
    g.fillStyle = a.grad(g, 0, 0, 0, FS.H, [[0, '#0b0a1f'], [0.55, '#1b1450'], [1, '#08061a']]);
    g.fillRect(0, 0, FS.W, FS.H);
    // the old station's tiles
    g.strokeStyle = 'rgba(185,166,255,0.1)';
    g.lineWidth = 1.5;
    for (let y = 176; y < 476; y += 26) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(FS.W, y);
      for (let x = ((y / 26) % 2) * 30; x < FS.W; x += 60) {
        g.moveTo(x, y);
        g.lineTo(x, y + 26);
      }
      g.stroke();
    }
    a.tube(g, (c) => {
      c.beginPath();
      c.moveTo(20, 172);
      c.lineTo(1260, 172);
    }, '#6a3cff', 3, 0.8);
  }
  // One judge behind the desk, and the card when it goes up.
  function judge(ctx, i, o, x) {
    const a = A();
    const c = C();
    const [id, name] = JUDGES[i];
    const show = o.show || {};
    const mark = show.marks ? show.marks[i] : undefined;
    const at = 1.1 + i * 0.55;
    const up = FS.clamp((S.t - at) / 0.25, 0, 1);
    a.beam(ctx, x, 176, x, 404, 170, i === 1 ? '#ff3d9a' : i === 2 ? '#b9a6ff' : '#fff0c0', 0.17);
    // Monsieur Bof leaves the room when he has gone as high as eight
    const gone = i === 0 && mark >= 8 ? FS.clamp((S.t - 2.9) / 0.5, 0, 1) : 0;
    ctx.save();
    if (i === 2) {
      a.box(ctx, x - 44, 366, 88, 24, '#4a2f8a', null, 0, 8);
      a.pigeon(ctx, x - 6, 372, 1.15, { judge: true, flap: 0 });
    } else {
      const p = person(id);
      if (p && gone < 1) {
        ctx.globalAlpha = 1 - gone;
        a.person(ctx, p.face, x - 40 - gone * 76, 452, 2.5, p.kit, gone ? 'run' : up >= 1 ? 'hold' : 'idle', S.t + i, { noShadow: true, flip: gone > 0 });
        ctx.globalAlpha = 1;
      }
      if (gone >= 1) {
        a.say(ctx, 'HAS LEFT', x - 56, 300, 15, c.lilac, 96);
        a.say(ctx, 'THE ROOM', x - 56, 320, 15, c.lilac, 96);
      }
    }
    ctx.restore();
    // the desk
    a.box(ctx, x - 112, 388, 224, 68, '#2b1d68', '#6a3cff', 2, 10);
    a.box(ctx, x - 112, 384, 224, 10, '#8f6ad8', null, 0, 4);
    a.say(ctx, name, x, 432, 18, c.cream, 204);
    // the card
    if (up > 0) {
      const cx = x + 56;
      const cy = 262 + (1 - up) * 80;
      const ten = mark >= 8;
      ctx.fillStyle = '#c9b98a';
      ctx.fillRect(cx - 3, cy + 36, 6, 388 - cy - 36);
      if (ten) a.glow(ctx, cx, cy, 90, '#ffd36b', 0.6);
      a.box(ctx, cx - 42, cy - 44, 84, 84, c.cream, ten ? '#ffd36b' : '#6a3cff', ten ? 5 : 3, 10);
      a.say(ctx, mark === undefined ? '-' : mark, cx, cy, 52, c.ink, 70);
      a.say(ctx, 'OUT OF 10', cx, cy + 30, 15, '#5a4a8a', 76);
    }
  }
  function paperBg(ctx) {
    const a = A();
    const c = C();
    const o = outcome();
    a.layer(ctx, 'room', 'paper', studio);
    if (!o) return;
    const t = S.t;
    const news = o.news || {};
    const show = o.show || {};
    // the strip: who we are, on air, and the score
    a.logo(ctx, 58, 44, 0.95);
    a.neon(ctx, 'CANAL MINUIT', 100, 32, 30, c.violet, 250, a.flick(t, 0.6), { align: 'left' });
    a.say(ctx, o.leg ? 'LIVE: THE SLEEPLESS NIGHT' : o.replay ? 'A REPEAT, BY POPULAR DEMAND' : 'LIVE FROM A CLOSED STATION', 100, 62, 15, c.lilac, 260, { align: 'left' });
    a.box(ctx, 374, 20, 112, 40, '#8e1140', '#ff5d6c', 2, 10);
    a.dot(ctx, 394, 40, 7, Math.floor(t * 2) % 2 && !still() ? '#ffd0d6' : '#ff5d6c');
    a.say(ctx, 'ON AIR', 442, 41, 17, '#ffffff', 70);
    a.panel(ctx, 742, 10, 518, 66, o.won ? c.teal : '#ff8a94');
    a.say(ctx, (o.won ? '✓ WON  ' : '✕ LOST  ') + scoreOf(o), 1001, 44, 30, o.won ? c.teal : '#ffc2c8', 494);
    if (o.night) a.say(ctx, 'NIGHT: ' + (o.night.wins || 0) + ' OF 3', 618, 42, 19, c.lamp, 200);
    // the headline
    a.neon(ctx, news.title || (o.won ? 'YOU WON' : 'YOU LOST'), 640, 114, 56, o.won ? c.pink : c.violet, 1200, a.flick(t, 0.7));
    a.say(ctx, news.sub || '', 640, 154, 21, c.cream, 1200, { font: a.BODY, italic: true, weight: 'normal' });
    // the judges
    [150, 374, 598].forEach((x, i) => judge(ctx, i, o, x));
    // the stars, stamped on one at a time
    const x = 740;
    const w = 520;
    a.panel(ctx, x, 184, w, 140, 'rgba(255,211,107,0.55)');
    list(o.stars)
      .slice(0, 3)
      .forEach((s, i) => {
        const y = 210 + i * 43;
        const at = 2.3 + i * 0.3;
        const isNew = s.got && !s.had;
        const k = FS.clamp((t - at) / 0.22, 0, 1);
        a.star(ctx, x + 30, y, 16, s.got && (!isNew || k >= 1));
        if (isNew && k > 0 && k < 1) a.star(ctx, x + 30, y, 16 * (1 + (1 - k) * 2), true);
        a.wrap(ctx, s.text, x + 58, y, 18, s.got ? '#ffe9ad' : c.soft, isNew || s.had ? 370 : 444, 2, { align: 'left', mid: true });
        if (isNew && k >= 1) {
          a.box(ctx, x + w - 82, y - 14, 68, 28, c.pink, null, 0, 14);
          a.say(ctx, 'NEW!', x + w - 48, y + 1, 17, '#ffffff', 58);
        } else if (s.had) a.say(ctx, 'had it', x + w - 46, y + 1, 15, c.lilac, 66);
      });
    // the rank reached, and the moves of the night
    a.panel(ctx, x, 332, w, 124, 'rgba(185,166,255,0.45)');
    const rank = FS.clamp(o.rank || 0, 0, 3);
    a.say(ctx, 'RANK', x + 16, 353, 15, c.lilac, 50, { align: 'left' });
    for (let i = 0; i < 4; i++) {
      const rx = x + 72 + i * 110;
      const hit = i === rank;
      a.box(ctx, rx, 340, 104, 28, hit ? c.pink : i < rank ? '#4a2f8a' : '#171340', i <= rank ? '#ffd9ec' : '#4a3f92', hit ? 2 : 1, 8);
      a.say(ctx, (hit ? '★ ' : '') + rankName(i), rx + 52, 355, 15, i <= rank ? '#ffffff' : '#9d95cc', 96);
    }
    const moves = list(show.moves).slice(0, 3);
    a.say(ctx, 'BEST MOVES', x + 16, 388, 15, c.lilac, 130, { align: 'left' });
    if (show.best) a.say(ctx, 'BEST GOAL: ' + show.best + ' / 10', x + w - 16, 388, 15, c.lamp, 200, { align: 'right' });
    if (show.up) a.say(ctx, '▲ YOUR BEST YET', x + 250, 388, 15, c.teal, 150);
    if (!moves.length) a.say(ctx, 'Lulu has nothing to show in slow motion.', x + w / 2, 424, 17, c.soft, w - 32, { font: a.BODY, weight: 'normal' });
    moves.forEach((m, i) => {
      const mw = (w - 32 - 16) / 3;
      const mx = x + 16 + i * (mw + 8);
      a.box(ctx, mx, 402, mw, 44, '#231a5c', c.violet, 1.5, 8);
      a.say(ctx, m.name, mx + mw / 2, 415, 17, c.cream, mw - 12);
      a.say(ctx, '× ' + m.n, mx + mw / 2, 435, 15, c.lamp, mw - 12);
    });
    // what was won
    const rewards = list(o.rewards).slice(0, 6);
    if (t > PAPER_DONE - 0.3) {
      const rw = rewards.length ? (1240 - (rewards.length - 1) * 8) / rewards.length : 0;
      rewards.forEach((r, i) => {
        const rx = 20 + i * (rw + 8);
        a.box(ctx, rx, 466, rw, 54, '#3a2a10', c.lamp, 2, 10);
        R().emoji(ctx, r.icon || '★', rx + 26, 493, 24);
        const note = { font: a.BODY, weight: 'normal', align: 'left' };
        if (rewards.length < 3) {
          a.say(ctx, upper(r.name), rx + 50, 493, 19, c.lamp, 200, { align: 'left' });
          a.wrap(ctx, r.text || '', rx + 262, 493, 15, c.cream, rw - 274, 2, Object.assign({ mid: true }, note));
        } else if (rewards.length > 4) a.wrap(ctx, upper(r.name), rx + 50, 493, 16, c.lamp, rw - 58, 2, { align: 'left', mid: true });
        else {
          a.say(ctx, upper(r.name), rx + 50, 483, 19, c.lamp, rw - 58, { align: 'left' });
          a.say(ctx, r.text || '', rx + 50, 506, 15, c.cream, rw - 58, note);
        }
      });
      if (!rewards.length) a.say(ctx, o.replay ? 'Nothing new this time. Lulu filmed it anyway.' : 'No prizes tonight. Only the footage.', 640, 493, 18, c.lilac, 900, { font: a.BODY, italic: true, weight: 'normal' });
    }
    // who says what
    const said = list(o.lines).slice(0, 4);
    a.panel(ctx, 20, 528, 1240, 108, 'rgba(106,60,255,0.6)');
    const row = said.length > 2 ? 26 : 40;
    said.forEach((l, i) => {
      const sp = speaker(l.who);
      const y = 582 - ((said.length - 1) * row) / 2 + i * row;
      a.say(ctx, upper(sp.name), 238, y, 17, sp.color, 204, { align: 'right' });
      a.say(ctx, '“' + l.text + '”', 256, y, said.length > 2 ? 18 : 21, c.cream, 986, { align: 'left', font: a.BODY, weight: 'normal' });
    });
    const next = { look: 'Mme Ourlet has a question.', night: 'The next curtain is going up.', atelier: 'The atelier is open.', champion: 'Look at the city.', map: 'Back down to the line.' }[o.next];
    a.say(ctx, paperDone() ? next || '' : '', 990, 677, 18, c.lilac, 700, { align: 'right', font: a.BODY, italic: true, weight: 'normal' });
    switchOn(ctx, t);
  }
  // An old set warming up: a line, then snow, then the studio.
  function switchOn(ctx, t) {
    const a = A();
    if (t >= 0.8 || still()) return;
    ctx.save();
    if (t < 0.35) {
      const k = t / 0.35;
      ctx.fillStyle = '#020108';
      ctx.fillRect(0, 0, FS.W, FS.H);
      const h = 4 + k * k * 700;
      a.static(ctx, 640 - 640 * Math.min(1, k * 2), 360 - h / 2, 1280 * Math.min(1, k * 2), h, t);
    } else {
      a.static(ctx, 0, 0, FS.W, FS.H, t, 1 - (t - 0.35) / 0.45);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- your look
  const choices = () => list(S.vm && S.vm.look && S.vm.look.choices).slice(0, 3);
  function lookItems() {
    const out = [toMap()];
    const look = (S.vm && S.vm.look) || {};
    choices().forEach((q, i) => {
      out.push(item('look:' + q.id, 40 + i * 408, 176, 384, 440, q.name, () => send({ a: 'dress', id: q.id, to: 'map' }), { first: look.id ? q.on : i === 0, draw: (ctx, b) => lookCard(ctx, b, q) }));
    });
    return out;
  }
  function effect(ctx, id, x, y, t) {
    const a = A();
    const c = C();
    t = still() ? 0.6 : t;
    if (id === 'feet') {
      // two rings of light circling the ankles, and cards of sparks
      for (let k = 0; k < 2; k++) {
        a.tube(ctx, (g) => {
          g.beginPath();
          g.ellipse(x, y - 30 - k * 96, 108 - k * 24, 30 - k * 6, (k ? -1 : 1) * 0.2, t * 1.8 + k * 3, t * 1.8 + k * 3 + 4.6);
        }, k ? c.teal : '#b9a6ff', 4);
      }
      for (let i = 0; i < 10; i++) {
        const u = t * 1.2 + i * 0.66;
        a.star(ctx, x + Math.cos(u) * (100 + (i % 3) * 18), y - 100 + Math.sin(u * 1.3) * 86, 5 + (i % 3) * 2, true);
      }
    } else if (id === 'boot') {
      for (const [dx, k] of [[-112, 0], [96, 1], [-60, 2]]) {
        const top = y - 232 + k * 14;
        const on = still() || Math.sin(t * 7 + k * 2.3) > -0.35;
        a.tube(ctx, (g) => {
          g.beginPath();
          g.moveTo(x + dx + 16, top);
          g.lineTo(x + dx - 8, top + 74);
          g.lineTo(x + dx + 12, top + 74);
          g.lineTo(x + dx - 16, top + 160);
        }, c.lamp, 5, on ? 1 : 0.35);
      }
      a.glow(ctx, x, y - 6, 120, c.lamp, 0.75, 0.25);
    } else {
      a.tube(ctx, (g) => {
        g.beginPath();
        for (let i = 0; i <= 40; i++) {
          const u = i / 40;
          const py = y - 118 + Math.sin(u * 9 + t * 2) * 30 * Math.sin(u * Math.PI) - u * 30;
          if (i) g.lineTo(x - 150 + u * 300, py);
          else g.moveTo(x - 150, py + 0);
        }
      }, c.pink, 4);
      const notes = ['♪', '♫', '♪', '♩', '♫', '♥'];
      notes.forEach((s, i) => {
        const u = (t * 0.3 + i / notes.length) % 1;
        a.say(ctx, s, x + [-122, 104, -86, 130, 66, -138][i], y - 40 - u * 170, 30, i % 2 ? '#ff8fc4' : '#fff6e4', 40);
      });
    }
  }
  function lookCard(ctx, b, q) {
    const a = A();
    const c = C();
    const { x, y, w, h } = b;
    const color = LOOK_COLOR[q.id] || c.violet;
    const floor = y + 282;
    a.panel(ctx, x, y, w, h, color, 18);
    ctx.save();
    a.box(ctx, x + 10, y + 10, w - 20, floor - y + 18, null, null, 0, 12);
    ctx.clip();
    ctx.fillStyle = a.grad(ctx, 0, y, 0, floor + 28, [[0, '#0b0a1f'], [1, '#2b1d68']]);
    ctx.fillRect(x, y, w, h);
    a.beam(ctx, x + w / 2, y + 8, x + w / 2, floor, 250, color, 0.24);
    effect(ctx, q.id, x + w / 2, floor, S.t);
    a.person(ctx, you().captain, x + w / 2, floor, 2.7, myKit(), q.on ? 'cheer' : 'idle', S.t, { mirror: true });
    ctx.restore();
    R().emoji(ctx, q.icon || '★', x + 36, y + 36, 30);
    a.neon(ctx, q.name, x + w / 2, y + 336, 31, color, w - 30, 1);
    a.wrap(ctx, q.text, x + w / 2, y + 376, 18, c.cream, w - 40, 2, { mid: true });
    a.box(ctx, x + 70, y + h - 40, w - 140, 30, q.on ? color : '#231a5c', color, 1.5, 15);
    a.say(ctx, q.on ? '✓ THIS IS YOU' : 'CHOOSE', x + w / 2, y + h - 24, 17, q.on ? c.ink : c.cream, w - 160);
  }
  // What the view can say of this chapter to the cast, for the lines the view model has no room for.
  function infoFor() {
    const vm = S.vm || {};
    const duo = vm.duo;
    return { home: '', cold: !!vm.cold, friends: 0, look: (vm.look && vm.look.id) || '', duo: duo ? { a: duo.a && duo.a.n, b: duo.b && duo.b.n, name: duo.name, bond: duo.bond, n: duo.n } : null, dented: false, nina: false, wins: night().wins || 0, rank: 0, marks: null, best: 0, power: (vm.atelier && vm.atelier.sewn && vm.atelier.sewn.name) || '', wear: !!(vm.atelier && vm.atelier.wear), style: (vm.style && vm.style.total) || 0, lost: 0, help: false };
  }
  function castLine(e, when, fallback) {
    let lines = [];
    try {
      lines = list(FS.ParisCast && FS.ParisCast.scene(e, when, infoFor()));
    } catch (err) {
      lines = [];
    }
    return lines.length ? lines : [fallback];
  }
  // What the state has her say, or else the cast's.
  const herLines = (from, e, when, fallback) => {
    const own = list(from && from.lines).filter((l) => l.text).slice(0, 2);
    return own.length ? own : castLine(e, when, fallback);
  };
  // Somebody saying their piece along the bottom: the latest of a few lines.
  function sayStrip(ctx, lines, x, y, w, h) {
    const a = A();
    const l = lines[Math.min(lines.length - 1, Math.floor(S.t / 3.2))];
    const sp = speaker(l.who);
    a.panel(ctx, x, y, w, h, 'rgba(185,166,255,0.6)', 18);
    portrait(ctx, sp, x + 46, y + h / 2, Math.min(32, h / 2 - 7));
    a.say(ctx, upper(sp.name), x + 92, y + 19, 16, sp.color, 300, { align: 'left' });
    a.wrap(ctx, l.text, x + 92, y + h / 2 + 11, 20, C().cream, w - 112, 2, { align: 'left', mid: true });
  }
  function lookBg(ctx) {
    const a = A();
    a.layer(ctx, 'room', 'look', (g) => cityRoom(g, 41));
    header(ctx, 'HOW DO YOU WANT TO BE REMEMBERED?', 'PICK A LOOK  ·  CHANGE IT ON THE MAP WHENEVER YOU LIKE', C().pink);
    a.say(ctx, 'One kind of move is worth half as much again. Nothing else changes.', 640, 128, 20, C().cream, 1100);
    sayStrip(ctx, herLines(S.vm.look, 'train', 'look', { who: 'ourlet', text: 'Stand still. How do you want to be remembered?' }), 180, 630, 920, 80);
    if (!choices().length) a.say(ctx, 'Nothing to choose yet.', 640, 400, 28, C().cream, 800);
  }

  // ---------------------------------------------------------------- the atelier
  const atelier = () => (S.vm && S.vm.atelier) || null;
  const cloths = () => list(atelier() && atelier().cloths).slice(0, 3);
  const clothNow = () => cloths().find((q) => q.id === S.cloth) || null;
  const atStep = () => (!atelier() || !atelier().open || atelier().sewn ? 0 : clothNow() ? S.step : 0);
  function atelierBack() {
    if (atStep() > 0) return move(() => (S.step = atStep() - 1), 'back');
    send({ a: 'map' });
  }
  function atelierItems() {
    const at = atelier();
    const step = atStep();
    const label = ['◀ MAP', '◀ CLOTHS', '◀ CUTS'][step];
    const out = [item('back', 20, 14, 150, 58, label, atelierBack, { size: 21 })];
    if (!at) return out;
    if (at.sewn) {
      out.push(main('wear', 400, 640, 480, 72, at.wear ? 'PUT IT BACK IN THE BOX' : 'WEAR IT TONIGHT', () => send({ a: 'wear', on: !at.wear, to: 'atelier' }), { size: 28 }));
      return out;
    }
    if (!at.open) return out;
    if (step === 0) {
      cloths().forEach((q, i) => {
        const pick = () => move(() => ((S.cloth = q.id), (S.step = 1)));
        out.push(item('cloth:' + q.id, 40 + i * 408, 212, 384, 402, CLOTH_NAME[q.id] || q.from, pick, { first: i === 0, draw: (ctx, b) => clothCard(ctx, b, q) }));
      });
    } else if (step === 1) {
      list(clothNow().cuts)
        .slice(0, 3)
        .forEach((p, i) => {
          const pick = () => move(() => ((S.cut = i), (S.step = 2)));
          out.push(item('cut:' + i, 40 + i * 408, 288, 384, 334, p.name, pick, { first: i === 0, draw: (ctx, b) => cutCard(ctx, b, p, i) }));
        });
    } else {
      const sew = (wear) => () => send({ a: 'sew', cloth: S.cloth, cut: S.cut, wear, to: 'atelier' });
      out.push(main('tonight', 180, 642, 440, 70, 'WEAR IT TONIGHT', sew(true), { size: 30 }));
      out.push(item('box', 660, 642, 440, 70, 'KEEP IT IN THE BOX', sew(false), { size: 27, edge: C().teal }));
    }
    return out;
  }
  // A power as a swatch of cloth with its badge stitched on.
  function swatch(ctx, p, x, y, r) {
    const a = A();
    const color = (p && p.color) || C().violet;
    a.glow(ctx, x, y, r * 1.9, /^#[0-9a-f]{6}$/i.test(color) ? color : C().violet, 0.45);
    a.dot(ctx, x, y, r, '#1c1548');
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, FS.TAU);
    ctx.stroke();
    ctx.setLineDash([7, 7]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = C().cream;
    ctx.beginPath();
    ctx.arc(x, y, r - 8, 0, FS.TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    R().emoji(ctx, (p && p.icon) || '🧵', x, y + 1, r * 0.9);
  }
  function powText(ctx, p, x, y, w, rows) {
    const a = A();
    a.wrap(ctx, (p && p.text) || '', x, y, 18, C().cream, w, rows || 3, { mid: true });
  }
  // A dearer power leaves less for the captain's ratings while it is worn.
  const dropOf = (p) => Math.max(0, Math.round(Number(p && p.drop) || 0));
  function heavy(ctx, p, x, y, w) {
    const n = dropOf(p);
    if (n) A().say(ctx, 'Heavy: ratings down ' + n + (n === 1 ? ' point' : ' points') + ' in all, tonight only', x, y, 17, C().lamp, w);
  }
  function clothCard(ctx, b, q) {
    const a = A();
    const c = C();
    const { x, y, w, h } = b;
    const p = q.pow || {};
    a.panel(ctx, x, y, w, h, 'rgba(255,211,107,0.65)', 18);
    a.say(ctx, CLOTH_NAME[q.id] || upper(q.id), x + w / 2, y + 30, 22, c.lamp, w - 30);
    a.say(ctx, q.id === 'rival' ? 'from ' + (q.from || 'them') + ' · “Borrowed. Do not ask.”' : 'from ' + (q.from || 'somebody'), x + w / 2, y + 58, 16, c.lilac, w - 30, { font: a.BODY, weight: 'normal' });
    swatch(ctx, p, x + w / 2, y + 140, 58);
    a.say(ctx, p.name, x + w / 2, y + 232, 27, c.cream, w - 30);
    powText(ctx, p, x + w / 2, y + 290, w - 44, 4);
    a.box(ctx, x + 80, y + h - 52, w - 160, 36, '#231a5c', c.lamp, 1.5, 18);
    a.say(ctx, 'SEW THIS ▶', x + w / 2, y + h - 33, 19, c.cream, w - 180);
  }
  function cutCard(ctx, b, p, i) {
    const a = A();
    const c = C();
    const { x, y, w, h } = b;
    a.panel(ctx, x, y, w, h, 'rgba(255,61,154,0.65)', 18);
    a.say(ctx, 'CUT ' + ['ONE', 'TWO', 'THREE'][i], x + w / 2, y + 26, 16, c.lilac, w - 30);
    swatch(ctx, p, x + w / 2, y + 92, 44);
    a.wrap(ctx, p.name, x + w / 2, y + 170, 25, c.cream, w - 30, 2, { mid: true, weight: 'bold', font: a.HEAD });
    powText(ctx, p, x + w / 2, y + 228, w - 44, 3);
    a.say(ctx, p.shout ? '“' + p.shout + '”' : '', x + w / 2, y + (dropOf(p) ? 278 : 286), 18, c.lamp, w - 40);
    if (dropOf(p)) a.say(ctx, 'HEAVY: RATINGS −' + dropOf(p) + ' WHEN WORN', x + w / 2, y + 298, 15, c.cream, w - 40);
    a.say(ctx, 'CHOOSE ▶', x + w / 2, y + h - 18, 17, '#ff8fc4', w - 60);
  }
  // The thread of light from the thread to the cloth.
  function stitch(ctx, x0, y0, x1, y1) {
    ctx.strokeStyle = '#c79bff';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = still() ? 0 : -S.t * 30;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 34, x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }
  function atelierRoom(g) {
    const a = A();
    g.fillStyle = a.grad(g, 0, 0, 0, FS.H, [[0, '#120c30'], [0.7, '#2a1650'], [1, '#0a0718']]);
    g.fillRect(0, 0, FS.W, FS.H);
    // bolts of cloth on the shelves, down both walls
    const colors = ['#8e1140', '#1d3fa8', '#0e5a52', '#6a3cff', '#8a5a10', '#c2185b'];
    const r = a.seeded(12);
    for (const x0 of [0, 1180]) {
      for (let y = 120; y < 660; y += 60) {
        for (let x = x0 + 6; x < x0 + 90; x += 22) a.box(g, x, y + r() * 6, 18, 46, colors[Math.floor(r() * colors.length)], null, 0, 5);
        g.fillStyle = '#4a2f6a';
        g.fillRect(x0, y + 50, 100, 5);
      }
    }
    // a round window on the night
    a.dot(g, 1140, 60, 46, '#0d0b2a');
    a.tower(g, 1140, 102, 70, 46, 0.6, 0, { beam: false, lw: 1 });
    g.strokeStyle = '#c9973a';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(1140, 60, 46, 0, FS.TAU);
    g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = 0; x < FS.W; x += 64) g.fillRect(x, 620, 2, 100);
  }
  function atelierBg(ctx) {
    const a = A();
    const c = C();
    const at = atelier();
    const step = atStep();
    a.layer(ctx, 'room', 'atelier', atelierRoom);
    header(ctx, 'THE ATELIER', 'MADAME OURLET’S SEWING ROOM  ·  YOUR FIRST FUSION', c.lamp);
    if (!at || (!at.open && !at.sewn)) {
      a.wrap(ctx, 'The atelier is closed. Come back after the sleepless night.', 640, 360, 30, c.cream, 800, 3, { mid: true });
      return;
    }
    const thread = at.thread || {};
    if (at.sewn) {
      const p = at.sewn;
      a.panel(ctx, 340, 108, 600, 500, c.lamp, 20);
      a.say(ctx, 'WHAT YOU MADE', 640, 138, 19, c.lamp, 560);
      a.beam(ctx, 640, 156, 640, 340, 300, '#fff0c0', 0.2);
      swatch(ctx, p, 640, 252, 82);
      a.neon(ctx, p.name, 640, 380, 42, c.pink, 560, 1);
      powText(ctx, p, 640, 432, 520, 3);
      const from = cloths().find((q) => q.id === at.cloth);
      a.say(ctx, (thread.name || 'THE THREAD') + '  +  ' + ((from && from.pow && from.pow.name) || 'a cloth of yours'), 640, 492, 18, c.lilac, 560);
      a.say(ctx, 'It is in your forge box. Every power you had, you still have.', 640, 526, 17, c.cream, 560, { font: a.BODY, weight: 'normal' });
      a.box(ctx, 420, 548, 440, 44, at.wear ? '#0e5a52' : '#231a5c', at.wear ? c.teal : c.lilac, 2, 22);
      a.say(ctx, at.wear ? '✓ ON YOUR CAPTAIN FOR THE FINALE' : 'IN THE BOX, NOT WORN', 640, 571, 18, c.cream, 420);
      const p2 = person('ourlet');
      if (p2) a.person(ctx, p2.face, 220, 590, 2.4, p2.kit, 'idle', S.t);
      a.person(ctx, you().captain, 1060, 590, 2.4, myKit(), at.wear ? 'cheer' : 'idle', S.t + 1, { flip: true });
      heavy(ctx, p, 640, 624, 600);
      const said = herLines(at, 'ourlet', 'sewn', { who: 'ourlet', text: 'It fits. Do not thank me. Nobody does.' });
      const l = said[Math.floor(S.t / 3.6) % said.length];
      a.panel(ctx, 108, 170, 220, 180, 'rgba(185,166,255,0.6)', 18);
      const sp = speaker(l.who);
      a.say(ctx, upper(sp.name), 218, 192, 16, sp.color, 196);
      a.wrap(ctx, l.text, 218, 273, 18, c.cream, 192, 6, { mid: true });
      a.poly(ctx, [[204, 350], [232, 350], [214, 374]], 'rgba(185,166,255,0.6)');
      return;
    }
    const names = ['THE CLOTH', 'THE CUT', 'WEAR IT?'];
    names.forEach((n, i) => {
      const x = 420 + i * 150;
      a.box(ctx, x, 90, 140, 30, i === step ? c.pink : i < step ? '#4a2f8a' : '#171340', i <= step ? '#ffd9ec' : '#4a3f92', 1.5, 15);
      a.say(ctx, (i < step ? '✓ ' : i + 1 + '. ') + n, x + 70, 106, 15, i <= step ? '#ffffff' : '#9d95cc', 128);
    });
    const tell = [
      'A fusion sews two powers into a new one. The thread is ' + (thread.name || 'the thread') + '. Choose the cloth to sew it to.',
      'The same two powers, sewn three ways. You keep one of them.',
      'Your new power. Wear it for the finale, or keep it in the box.',
    ][step];
    a.wrap(ctx, tell, 640, 148, 21, c.cream, 1040, 2, { mid: true });
    if (step === 0) {
      a.say(ctx, 'Nothing is used up: the thread and every power you own stay as they are.', 640, 188, 17, c.teal, 940);
      sayStrip(ctx, herLines(at, 'ourlet', 'atelier', { who: 'ourlet', text: 'Three cloths. I can sew anything to anything. Choose.' }), 180, 628, 920, 82);
      return;
    }
    const q = clothNow();
    if (step === 1) {
      a.say(ctx, 'THE THREAD', 424, 186, 15, c.lilac, 120);
      swatch(ctx, thread, 424, 232, 32);
      a.say(ctx, thread.name, 372, 232, 19, c.cream, 250, { align: 'right' });
      stitch(ctx, 458, 232, 822, 232);
      a.say(ctx, '+', 640, 222, 34, c.lamp, 40);
      a.say(ctx, 'THE CLOTH', 856, 186, 15, c.lilac, 120);
      swatch(ctx, q.pow, 856, 232, 32);
      a.say(ctx, q.pow && q.pow.name, 908, 232, 19, c.cream, 250, { align: 'left' });
      a.say(ctx, 'Pick one of the three. Nothing is used up.', 640, 664, 18, c.teal, 900);
      return;
    }
    const p = list(q.cuts)[S.cut] || {};
    a.panel(ctx, 340, 174, 600, 432, c.pink, 20);
    a.beam(ctx, 640, 184, 640, 380, 300, '#fff0c0', 0.22);
    swatch(ctx, p, 640, 282, 74);
    a.neon(ctx, p.name, 640, 404, 40, c.pink, 560, 1);
    powText(ctx, p, 640, 456, 520, 3);
    a.say(ctx, (thread.name || '') + '  +  ' + ((q.pow && q.pow.name) || ''), 640, 516, 18, c.lilac, 560);
    a.say(ctx, p.shout ? '“' + p.shout + '”' : '', 640, 546, 20, c.lamp, 560);
    a.say(ctx, 'It is a copy. Your powers stay yours.', 640, 578, 17, c.teal, 560);
    heavy(ctx, p, 400, 624, 440);
    const p2 = person('ourlet');
    if (p2) a.person(ctx, p2.face, 224, 590, 2.3, p2.kit, 'idle', S.t);
    a.person(ctx, you().captain, 1056, 590, 2.3, myKit(), 'cheer', S.t + 1, { flip: true });
  }

  // ---------------------------------------------------------------- champions
  const champion = () => (S.vm && S.vm.champion) || null;
  function turnPage() {
    S.page++;
    S.pageT = S.t;
    S.since = S.t;
    S.focus = '';
    sfx('ok');
  }
  function championItems() {
    if (!champion()) return [toMap()];
    if (S.page < 2) return [main('more', 1010, 644, 250, 64, 'NEXT ▶', turnPage, { size: 32 })];
    return [main('back', 450, 640, 380, 66, 'BACK TO THE MAP', () => send({ a: 'map' }), { size: 27 })];
  }
  const STATIONS = () => events().slice(0, 8);
  // Page one: the line lights up stop by stop, and the city with it.
  function cityOn(ctx, ch) {
    const a = A();
    const c = C();
    const t = S.t - S.pageT;
    a.layer(ctx, 'room', 'party', (g) => {
      a.sky(g, 470, { seed: 23, low: '#5a2a86' });
      a.moon(g, 180, 190, 30);
      a.roofs(g, -20, 1300, 470, 55, 40, 130, { color: '#141138', roof: '#241e5a', lit: 0.02 });
      g.fillStyle = a.grad(g, 0, 470, 0, 720, [[0, '#1a1248'], [1, '#06050f']]);
      g.fillRect(0, 470, FS.W, 250);
    });
    a.tower(ctx, 640, 468, 300, 230, FS.clamp(t / 3.4, 0, 1) * (stars().got / 24 || 0), t);
    // eight stops, one after another
    STATIONS().forEach((ev, i) => {
      const x = 100 + i * 154;
      const on = a.flick(t, 0.3 + i * 0.36) > 0.5;
      if (on) {
        a.glow(ctx, x, 470, 110, '#ffd36b', 0.3);
        a.wet(ctx, x - 46, 516, 92, 70, i % 2 ? '#ff3d9a' : '#ffd36b', 0.4, i + 2);
      }
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = on ? '#ffe29a' : '#1d1a4a';
        ctx.fillRect(x - 46 + k * 26, 422 + ((i + k) % 3) * 9, 9, 14);
      }
      a.enamel(ctx, x - 72, 476, 144, 34, on);
      a.say(ctx, ev.station, x, 494, 17, on ? '#ffffff' : '#8d86c4', 112, { font: a.SIGN });
    });
    a.neon(ctx, 'THE CITY IS LIT UP', 640, 58, 58, c.pink, 1100, a.flick(t, 0.2));
    const news = ch.news || {};
    a.say(ctx, 'CANAL MINUIT: ' + (news.title || 'THE LIGHTS ARE ON'), 640, 108, 26, c.lamp, 1100);
    a.say(ctx, news.sub || '', 640, 140, 18, c.cream, 1100, { font: a.BODY, weight: 'normal' });
    // she claps, once
    const boss = STATIONS().map((e) => e.foe).find((f) => f && f.id === 'pigeon') || null;
    const face = boss ? { face: boss.captain, kit: boss.kit } : person('pigeon') || {};
    const clap = t > 3.4 && t < 4.2;
    // on her own balcony, above all that
    a.box(ctx, 1092, 400, 118, 12, '#4a3f92', null, 0, 3);
    ctx.fillStyle = '#4a3f92';
    for (let x = 1100; x <= 1200; x += 20) ctx.fillRect(x, 412, 4, 26);
    a.box(ctx, 1096, 436, 110, 7, '#4a3f92', null, 0, 3);
    a.person(ctx, face.face, 1150, 400, 2, face.kit, clap ? 'guard' : 'idle', t, { flip: true, noShadow: true });
    if (t > 3.4) a.neon(ctx, 'CLAP.', 1140, 196, 30, c.lilac, 180, 1);
    a.say(ctx, t > 3.4 ? '(once)' : '', 1140, 224, 15, c.lilac, 100);
    // what was said
    a.panel(ctx, 20, 532, 1240, 104, 'rgba(106,60,255,0.6)');
    const said = list(ch.lines).slice(0, 4);
    const row = said.length > 2 ? 25 : 38;
    said.forEach((l, i) => {
      const sp = speaker(l.who);
      const y = 584 - ((said.length - 1) * row) / 2 + i * row;
      a.say(ctx, upper(sp.name), 238, y, 17, sp.color, 204, { align: 'right' });
      a.say(ctx, '“' + l.text + '”', 256, y, said.length > 2 ? 18 : 21, c.cream, 986, { align: 'left', font: a.BODY, weight: 'normal' });
    });
  }
  // Page two: the crew under the tower, the numbers, the shelf.
  function crewPage(ctx, ch) {
    const a = A();
    const c = C();
    a.layer(ctx, 'room', 'crew', (g) => {
      a.sky(g, 520, { seed: 61, low: '#4a2478' });
      a.roofs(g, -20, 1300, 520, 62, 20, 90, { color: '#141138', roof: '#241e5a', lit: 0.3 });
      g.fillStyle = a.grad(g, 0, 520, 0, 720, [[0, '#2a1a5a'], [1, '#07050f']]);
      g.fillRect(0, 520, FS.W, 200);
    });
    a.tower(ctx, 640, 470, 340, 310, ((ch.stars && ch.stars.got) || 0) / 24, S.t, { beam: false });
    header(ctx, 'YOUR CREW, UNDER THE TOWER', 'PARIS, BY THE NUMBERS', c.lamp);
    const stat = (x, big, small) => {
      a.panel(ctx, x, 92, 220, 92, 'rgba(255,211,107,0.55)');
      a.say(ctx, big, x + 110, 130, 42, '#ffe29a', 196);
      a.say(ctx, small, x + 110, 166, 15, c.cream, 196);
    };
    const st = ch.stars || { got: 0, max: 24 };
    const rec = ch.record || { w: 0, l: 0 };
    stat(20, ch.played || 0, 'MATCHES PLAYED');
    stat(250, ch.won || 0, 'WINS');
    stat(810, rec.w + ' - ' + rec.l, 'AGAINST YOUR RIVAL');
    stat(1040, st.got + ' / ' + st.max, 'LIGHTS ON');
    // the crew
    list(you().team)
      .slice(0, 4)
      .forEach((f, i) => {
        const x = 430 + i * 140;
        const hop = still() ? 0 : Math.abs(Math.sin(S.t * 3.4 + i * 1.4)) * 16;
        a.person(ctx, f, x, 540 - hop, 1.9, myKit(), 'cheer', S.t + i, { mirror: true });
        a.enamel(ctx, x - 66, 556, 132, 34, true);
        a.say(ctx, upper(f.n), x, 574, 18, '#ffffff', 112, { font: a.SIGN });
      });
    // the shelf of trophies
    a.panel(ctx, 20, 200, 330, 420, 'rgba(185,166,255,0.45)');
    a.say(ctx, 'ON THE SHELF', 185, 224, 17, c.lamp, 300);
    const cups = list(S.vm.trophies).slice(0, 4);
    if (!cups.length) a.say(ctx, 'An empty shelf, and pride.', 185, 400, 17, c.soft, 300);
    cups.forEach((q, i) => {
      const y = 246 + i * 92;
      a.box(ctx, 34, y, 302, 82, '#1c1650', null, 0, 10);
      R().emoji(ctx, q.icon || '🏆', 62, y + 41, 28);
      a.say(ctx, upper(q.name), 90, y + 22, 17, '#ffe29a', 236, { align: 'left' });
      a.wrap(ctx, q.text || '', 90, y + 55, 15, c.cream, 236, 2, { align: 'left', mid: true });
    });
    // the player, the pair, the style
    a.panel(ctx, 930, 200, 330, 420, 'rgba(25,230,200,0.5)');
    a.say(ctx, 'PLAYER OF THE NIGHTS', 1095, 224, 17, c.teal, 300);
    if (ch.mvp) {
      a.person(ctx, ch.mvp, 1095, 408, 1.85, myKit(), 'cheer', S.t, { mirror: true });
      a.say(ctx, upper(ch.mvp.n), 1095, 434, 26, c.cream, 300);
      a.say(ctx, ch.mvp.special ? ch.mvp.special.name : '', 1095, 462, 16, c.lamp, 300);
    }
    const duo = ch.duo;
    a.say(ctx, duo && duo.a && duo.b ? 'YOUR PAIR' + (duo.name || duo.bond ? '  ·  ' + (duo.name || duo.bond) : '') : '', 1095, 500, 15, c.lilac, 300);
    a.say(ctx, duo && duo.a && duo.b ? upper(duo.a.n) + ' + ' + upper(duo.b.n) : '', 1095, 524, 19, c.cream, 300);
    const style = ch.style || {};
    a.say(ctx, 'STYLE ' + (style.total || 0) + '  ·  OVATIONS ' + (style.ovations || 0), 1095, 566, 17, '#ff8fc4', 300);
    a.say(ctx, 'BEST IN ONE MATCH: ' + (style.best || 0), 1095, 594, 16, c.cream, 300);
  }
  // Page three: another channel breaks in.
  function scarf(ctx, x, y, c1, c2, swing, len) {
    const a = A();
    const band = (k0, k1, color) => {
      const at = (k) => [x + Math.sin(k * 2.2) * swing * 20 + k * swing * 60, y + k * len];
      const [x0, y0] = at(k0);
      const [x1, y1] = at(k1);
      a.poly(ctx, [[x0 - 26, y0], [x0 + 26, y0], [x1 + 26, y1], [x1 - 26, y1]], color);
    };
    for (let i = 0; i < 10; i++) band(i / 10, (i + 1) / 10, i % 2 ? c2 : c1);
    ctx.strokeStyle = c1;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const ex = x + Math.sin(2.2) * swing * 20 + swing * 60;
    for (let i = -24; i <= 24; i += 8) {
      ctx.moveTo(ex + i, y + len);
      ctx.lineTo(ex + i, y + len + 22);
    }
    ctx.stroke();
  }
  function otherChannel(ctx) {
    const a = A();
    const c = C();
    const t = S.t - S.pageT;
    ctx.fillStyle = '#04030a';
    ctx.fillRect(0, 0, FS.W, FS.H);
    if (t < 1.1 && !still()) return a.static(ctx, 0, 0, FS.W, FS.H, t);
    // a small warm screen with somebody else's wall in it
    a.static(ctx, 190, 60, 900, 540, t, 0.5);
    ctx.fillStyle = 'rgba(40,18,10,0.82)';
    ctx.fillRect(190, 60, 900, 540);
    a.glow(ctx, 640, 190, 340, '#ffd36b', 0.34);
    const sway = still() ? 0 : Math.sin(t * 1.1) * 0.06;
    scarf(ctx, 612, 166, '#e9e2d0', '#2f8f5a', -0.55 - sway, 262);
    scarf(ctx, 650, 168, '#f2a93b', '#20182a', 0.5 + sway, 288);
    // the hook they share
    a.dot(ctx, 630, 112, 14, '#8a7a66');
    ctx.strokeStyle = '#e8e0d0';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(630, 112);
    ctx.lineTo(630, 164);
    ctx.quadraticCurveTo(632, 184, 656, 180);
    ctx.quadraticCurveTo(680, 176, 682, 140);
    ctx.stroke();
    // the tube's own lines over it
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 62; y < 600; y += 5) ctx.fillRect(190, y, 900, 2);
    a.box(ctx, 190, 60, 900, 540, null, '#2b2752', 14, 34);
    const said = 'Two crews. One street. Nobody sleeps.';
    if (t > 2) a.say(ctx, '“' + said + '”', 640, 552, 34, c.cream, 840, { halo: '#04030a', italic: true });
  }
  function championBg(ctx) {
    const ch = champion();
    if (!ch) {
      A().layer(ctx, 'room', 'event', (g) => cityRoom(g, 5));
      A().wrap(ctx, 'No finale yet. Lady Pigeon is still up there.', 640, 360, 30, C().cream, 800, 3, { mid: true });
      return;
    }
    if (S.page === 0) cityOn(ctx, ch);
    else if (S.page === 1) crewPage(ctx, ch);
    else otherChannel(ctx);
  }

  // ---------------------------------------------------------------- the screens
  const SCREENS = {
    map: { items: mapItems, bg: mapBg },
    event: { items: eventItems, bg: eventBg },
    night: { items: nightItems, bg: nightBg },
    paper: { items: paperItems, bg: paperBg },
    look: { items: lookItems, bg: lookBg },
    atelier: { items: atelierItems, bg: atelierBg },
    champion: { items: championItems, bg: championBg },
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
    SCREENS[S.screen].bg(ctx, items);
    for (const b of items) paint(ctx, b);
    if (ring) {
      // two rings and a pointer, so it does not rest on colour
      A().box(ctx, f.x - 7, f.y - 7, f.w + 14, f.h + 14, null, C().ink, 9, 19);
      A().box(ctx, f.x - 7, f.y - 7, f.w + 14, f.h + 14, null, Math.floor(S.t * 4) % 2 && !still() ? C().teal : '#ffffff', 4, 19);
      const mx = f.x + f.w / 2;
      const up = f.y > 40;
      const my = up ? f.y - 10 : f.y + f.h + 10;
      A().poly(ctx, [[mx - 12, my - (up ? 12 : -12)], [mx + 12, my - (up ? 12 : -12)], [mx, my + (up ? 4 : -4)]], '#ffffff', C().ink, 3);
    }
    ctx.restore();
  };

  // The end of the match, over the full-time screen: [250, 344, 780, 262].
  V.drawResult = function (ctx, t, o) {
    if (!o) return;
    const a = A();
    const c = C();
    ctx.save();
    a.box(ctx, 250, 344, 780, 262, c.ink, null, 0, 18); // solid: the match's figures are under it
    a.frame(ctx, 254, 348, 772, 254, o.won ? c.pink : c.violet, 3, a.flick(t, 0.1), 15);
    const news = o.news || {};
    a.neon(ctx, news.title || (o.won ? 'YOU WON' : 'YOU LOST'), 640, 380, 34, o.won ? c.pink : c.violet, 730, a.flick(t, 0.2));
    list(o.stars)
      .slice(0, 3)
      .forEach((s, i) => {
        const x = 390 + i * 250;
        const isNew = s.got && !s.had;
        const k = FS.clamp((t - 0.4 - i * 0.35) / 0.22, 0, 1);
        a.star(ctx, x, 426, 22, s.got && (!isNew || k >= 1));
        if (isNew && k > 0 && k < 1) a.star(ctx, x, 426, 22 * (1 + (1 - k) * 2), true);
        a.wrap(ctx, s.text, x, 473, 16, s.got ? '#ffe9ad' : '#b7b0dd', 232, 2, { mid: true });
      });
    // the judges' cards and the rank
    const marks = o.show && o.show.marks;
    JUDGES.forEach(([, name], i) => {
      const x = 272 + i * 166;
      a.box(ctx, x, 502, 158, 44, '#1c1650', c.violet, 1.5, 8);
      a.say(ctx, name.replace('MONSIEUR ', '').replace('MME ', ''), x + 12, 525, 15, c.lilac, 90, { align: 'left' });
      a.box(ctx, x + 108, 508, 42, 32, c.cream, null, 0, 6);
      a.say(ctx, marks && marks[i] !== undefined ? marks[i] : '-', x + 129, 525, 22, c.ink, 36);
    });
    a.box(ctx, 772, 502, 236, 44, '#6a1c52', c.pink, 1.5, 8);
    a.say(ctx, 'RANK: ' + rankName(FS.clamp(o.rank || 0, 0, 3)), 890, 525, 19, '#ffffff', 216);
    const rewards = list(o.rewards);
    const names = rewards.map((r) => (r.icon ? r.icon + ' ' : '') + upper(r.name)).join('     ');
    a.say(ctx, names || 'No prizes tonight. Lulu has the tape.', 640, 576, rewards.length ? 19 : 17, rewards.length ? '#ffe29a' : c.lilac, 740);
    ctx.restore();
  };

  // ---------------------------------------------------------------- input
  const early = () => S.t - S.since < 0.25;
  const animating = () => S.screen === 'paper' && !paperDone();
  // Straight to the end of the broadcast. The same finger must not also press NEXT.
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
    if (S.screen === 'atelier') return atelierBack();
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
      [0, 1, 2].forEach((i) => beat('card' + i, 1.1 + i * 0.55, 'menu'));
      list(o.stars).forEach((s, i) => s.got && !s.had && beat('star' + i, 2.4 + i * 0.3, 'star'));
    } else if (S.screen === 'champion' && S.page === 0) beat('cup', 0.3, 'full');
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

  FS.ParisView = V;
})();
