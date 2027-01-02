'use strict';
// Fight Soccer — the Legends screens: your Legends, the creator, the power forge,
// a Legend that arrived in a link, and the run of wins on the full-time screen.
//
// Every screen is a list of items (a box, how to draw it, what it does). A tap
// takes the item under the finger; the arrow keys walk between the same items.
(function () {
  const FS = window.FS;
  const L = FS.Legends;
  const W = (FS.Workshop = {});

  // ---------------------------------------------------------------- the choices
  const STAT = { spd: 'SPEED', sho: 'SHOOTING', pas: 'PASSING', skl: 'SKILL', str: 'STRENGTH' };
  const ACC_COLORS = ['#ffd60a', '#ff4b4b', '#ff7ad9', '#c79bff', '#7fe9ff', '#6dfc9a', '#ffffff', '#22222c'];
  const HAIR_NAMES = {
    bald: 'BALD', short: 'SHORT', afro: 'AFRO', mohawk: 'MOHAWK', band: 'HEADBAND', long: 'LONG', dreads: 'DREADS', bun: 'BUN',
    curls: 'CURLS', tail: 'TAIL', pony: 'PONYTAIL', mane: 'BIG MANE', quiff: 'QUIFF', ring: 'THIN ON TOP', cap: 'CAP',
  };
  const NAMES = [
    ['THUNDER BOOT', 'BOOM!'], ['LA CHANCLA', '¡TOMA!'], ['BIG FREEZE', 'BRRR!'], ['EARTHQUAKE', 'SHAKE IT!'], ['ROCKET RUSH', 'ZOOM!'],
    ['GIANT MODE', 'MOVE!'], ['THE MAGNET', 'MINE!'], ['TORNADO', 'SPIN!'], ['DRAGON KICK', 'HYAAA!'], ['BRAIN SCRAMBLE', 'HUH?'],
    ['SUPER SLAM', 'SLAM!'], ['PIGEON STORM', 'COO COO!'], ['NAP TIME', 'SLEEP!'], ['MEGA SNEEZE', 'ACHOO!'], ['BANANA PEEL', 'OOPS!'], ['GHOST STEP', 'BOO!'],
  ];
  const ICONS = ['⚡', '🔥', '🩴', '👟', '💥', '🌪️', '❄️', '🐔', '🧲', '👊', '🌈', '🐂', '👻', '🍌'];
  const PEOPLE = ['Rocket', 'Turbo', 'Abuela', 'Mango', 'Zigzag', 'Captain', 'Noodle', 'Pepper', 'Comet', 'Bigfoot', 'Tiny', 'Volcano', 'Pickle', 'Disco'];
  const IDEAS = ['my grandma’s slipper', 'a freezing sneeze', 'an army of pigeons'];
  // Three questions for people who do not want to do sums. w: added to the rating weights.
  const QUIZ = [
    { q: 'The ball lands at your feet. You...', a: [['SMASH IT AT GOAL', { sho: 3, str: 1 }], ['FIND A FRIEND', { pas: 3, spd: 1 }], ['DANCE PAST THEM', { skl: 3, spd: 1 }]] },
    { q: 'Somebody big is in your way. You...', a: [['RUN ROUND THEM', { spd: 3 }], ['WALK THROUGH THEM', { str: 3 }], ['TRICK THEM', { skl: 2, pas: 1 }]] },
    { q: 'Pick your best moment.', a: [['A BICYCLE KICK', { sho: 2, skl: 1 }, 'volley'], ['STILL RUNNING AT THE END', { spd: 2, pas: 1 }, 'lungs'], ['WINNING EVERY FIGHT', { str: 3 }, 'brawn']] },
  ];
  const POS = { def: ['DEFENDER', '#5cc8ff'], fwd: ['FORWARD', '#ff6b5a'] };
  const STEPS = ['LOOK', 'RATINGS', 'POWER', 'STYLE', 'DONE'];
  const [STYLE, DONE] = [3, 4];

  // ---------------------------------------------------------------- the maths
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const left = (l) => L.left(l);

  // Spends the whole budget on ratings in the shares given, like L.build does.
  function spread(weights, power) {
    const stats = {};
    for (const s of L.STATS) stats[s] = 72;
    let n = L.BUDGET - L.powerPts(power) - 72 * L.STATS.length;
    while (n-- > 0) {
      let best = null;
      for (const s of L.STATS) if (stats[s] < L.HIGH - 1 && (!best || (stats[s] - 72) / weights[s] < (stats[best] - 72) / weights[best])) best = s;
      if (!best) break;
      stats[best]++;
    }
    return stats;
  }
  const BUILD_WEIGHTS = {
    striker: { spd: 3, sho: 5, pas: 1, skl: 4, str: 1 },
    engine: { spd: 4, sho: 2, pas: 4, skl: 3, str: 2 },
    bruiser: { spd: 2, sho: 3, pas: 1, skl: 1, str: 5 },
  };
  // One rating moved: never under 60, over 99, or past the points left. A rookie has
  // his own limits, and when they stop him this says which one did.
  function setStat(d, s, v) {
    if (L.isRookie(d)) return setRookie(d, s, v);
    const most = Math.min(L.HIGH, d.stats[s] + Math.max(0, left(d)));
    d.stats[s] = FS.clamp(Math.round(v), L.LOW, Math.max(L.LOW, most));
    return '';
  }
  function setRookie(d, s, v) {
    const C = FS.CareerRules;
    const was = d.stats[s];
    const taken = L.STATS.filter((k) => k !== s && d.stats[k] === C.HIGH).length >= C.TOPS;
    const top = taken ? C.HIGH - 1 : C.HIGH;
    const want = FS.clamp(Math.round(v), C.LOW, C.HIGH);
    d.stats[s] = Math.max(C.LOW, Math.min(want, top, was + Math.max(0, left(d))));
    if (Math.round(v) > C.HIGH && d.stats[s] === C.HIGH) return C.HIGH + ' is the most for a rookie.';
    if (d.stats[s] >= want) return '';
    return d.stats[s] === top ? 'Only one rating can be ' + C.HIGH + '.' : 'No points left. Take some from another rating.';
  }
  // Rookie ratings that lean the way the weights do.
  function shape(weights) {
    const mean = L.STATS.reduce((a, k) => a + weights[k], 0) / L.STATS.length;
    const want = {};
    for (const s of L.STATS) want[s] = 75 + (weights[s] - mean) * 3;
    return FS.CareerRules.fit(want);
  }
  // The rating he is best at, the first of them if two are level.
  const favourite = (stats) => L.STATS.reduce((a, k) => (stats[k] > stats[a] ? k : a));
  // The Legend a new one starts as under the Rookie rules.
  const starter = () => L.clean(Object.assign(L.fresh(), { stats: FS.CareerRules.PRESETS.striker.stats, rk: 1 }));
  function quiz(answers) {
    const weights = { spd: 1, sho: 1, pas: 1, skl: 1, str: 1 };
    let perk = 'speed';
    answers.forEach((a, i) => {
      const o = QUIZ[i].a[a];
      for (const s in o[1]) weights[s] += o[1][s];
      if (o[2]) perk = o[2];
    });
    return { weights, perk };
  }
  // A whole Legend by luck: only things he is allowed to wear.
  function surprise(pos, rookie) {
    const accs = Object.keys(L.ACCS).filter((k) => L.hasAcc(k));
    const name = pick(NAMES);
    const act = pick(Object.keys(L.ACTS));
    const costs = Object.keys(L.COSTS).filter((k) => act === 'shot' || !L.COSTS[k].shot);
    const power = L.cleanPower({ act, fx: pick(Object.keys(L.FX)), size: pick([1, 2, 2, 3]), cost: pick(costs), name: name[0], shout: name[1], color: pick(L.COLORS), icon: pick(ICONS) });
    const hc = pick(L.HAIR_COLORS);
    const face = pick(['', '', 'stache', 'beard']);
    const weights = { spd: 1 + FS.rand(4), sho: 1 + FS.rand(4), pas: 1 + FS.rand(4), skl: 1 + FS.rand(4), str: 1 + FS.rand(4) };
    const d = L.clean({
      n: pick(PEOPLE), num: 1 + Math.floor(FS.rand(99)), pos: pos || pick(['fwd', 'fwd', 'def']), perk: pick(Object.keys(L.PERKS)), power,
      look: { skin: Math.floor(FS.rand(FS.SKIN.length)), hair: pick(L.HAIRS), hc, beard: face === 'beard' ? hc : '', stache: face === 'stache', acc: pick(accs), ac: pick(ACC_COLORS) },
      stats: rookie ? shape(weights) : spread(weights, power), rk: rookie ? 1 : 0,
    });
    return { d, weights };
  }
  const codeIn = (hash) => {
    const m = /#legend=([^&]*)/.exec(hash || '');
    return m ? m[1] : null;
  };

  // Counts a match against the CPU for the run of wins, once. Quitting one you
  // are losing is a loss; quitting level or ahead counts for nothing. The ladder
  // uses this too: boss is its boss's id. Returns null if it did not count.
  W.count = function (m, boss, quit) {
    if (!m || m.counted || m.prac || m.net || m.attract || m.career || m.teams[0].human === null || m.teams[1].human !== null) return null;
    const sc = m.pens ? m.pens.n : m.score;
    if (quit && !(m.done || m.phase === 'fulltime') && !(sc[0] < sc[1])) return null;
    m.counted = true;
    const r = { won: sc[0] > sc[1], drew: sc[0] === sc[1], diff: m.diffKey, boss: boss || '' };
    const news = L.result(r);
    W.note = { news, won: r.won, diff: r.diff, boss: r.boss, streak: L.store.streak, forge: L.store.forge, seen: false };
    return W.note;
  };
  W.logic = { spread, setStat, shape, favourite, starter, quiz, surprise, codeIn, left, NAMES, ICONS, QUIZ, BUILD_WEIGHTS };

  if (typeof document === 'undefined') return; // the checks stop here
  // ================================================================ the screens
  let App = null;
  const S = {
    view: 'home', // home | make | rookie | offer | broken
    rules: '', // of the career he is being made for: 'rookie', or the old ones
    from: 0, // the saved one a rookie version is being made of
    step: 0, // LOOK, RATINGS, POWER, STYLE, DONE
    tab: 'lists', // the power step: lists | mine | forge
    page: 0, // of your own powers
    d: null, // the Legend being made
    was: '', // as he was when opened, to know if anything changed
    idx: -1, // which saved one he is, -1 a new one
    weights: null, // shares of the ratings when a ready build is on, null once done by hand
    modal: null,
    quiz: null,
    offer: null,
    guest: null, // making a captain for the career: who to tell when he is done
    back: null, // where to return after an offered Legend
    forge: { text: '', wait: false, list: null, sel: 0, n: 0 },
    say: { text: '', wait: false, n: 0 },
    focus: '',
    keys: false, // the keyboard is being used, so show where it is
    toast: '',
    toastAt: -9,
    t: 0,
    openedAt: 0,
  };
  W.state = S;
  W.trying = false;
  W.pending = null; // a Legend from a link, waiting for a good moment

  const R = () => FS.Render;
  const touch = () => !!(FS.Touch && FS.Touch.on);
  const sfx = (n) => FS.Audio.sfx(n);
  const SANS = 'Arial, "Helvetica Neue", sans-serif';
  function toast(s) {
    S.toast = s;
    S.toastAt = S.t;
  }

  // ---------------------------------------------------------------- drawing bits
  function box(ctx, x, y, w, h, fill, stroke, lw, r) {
    R().rr(ctx, x, y, w, h, r === undefined ? 12 : r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 3;
      ctx.stroke();
    }
  }
  // One line that shrinks until it fits.
  function line(ctx, s, x, y, size, color, max, o) {
    o = Object.assign({ stroke: false }, o);
    ctx.font = (o.italic ? 'italic ' : '') + size + 'px ' + (o.font || R().FONT);
    const w = ctx.measureText(s).width;
    if (max && w > max) size = Math.max(11, Math.floor((size * max) / w));
    R().txt(ctx, s, x, y, size, color, o);
  }
  // Wrapped text in a plain font. Returns the y under the last line.
  function para(ctx, s, x, y, size, color, max, align) {
    ctx.font = size + 'px ' + SANS;
    const out = [''];
    for (const word of s.split(' ')) {
      const t = out[out.length - 1] ? out[out.length - 1] + ' ' + word : word;
      if (out[out.length - 1] && ctx.measureText(t).width > max) out.push(word);
      else out[out.length - 1] = t;
    }
    for (const l of out) {
      R().txt(ctx, l, x, y, size, color, { stroke: false, font: SANS, align });
      y += size * 1.3;
    }
    return y;
  }
  // The new drawings (js/graphics.js) are not the shape of the original figure: where a head is to be
  // seen, it is framed by the room it takes with its hair and what it wears, over the whole of the pose
  // (FS.Comic.room). wears: one room for it with any of these on. null: the original figures.
  function room(look, wears) {
    if (!R().artist) return null;
    try {
      return FS.Comic.room(look, FS.TEAMS[App.cfg.t1], wears);
    } catch (e) {
      return null; // the button is never worth the game
    }
  }
  const within = (v, low, high) => Math.max(low, Math.min(high, v));
  const EDGE = 3; // inside a button's border
  // The size to draw him whole at: sc, or less where the new drawings would take him, hair and hat and
  // all, above the line `under` in one of these poses. His feet stay where they are.
  function clear(look, feet, sc, poses, under) {
    if (!R().artist) return sc;
    try {
      const top = FS.Comic.top(look, FS.TEAMS[App.cfg.t1], poses);
      return top < 0 ? Math.min(sc, (feet - under) / -top) : sc;
    } catch (e) {
      return sc;
    }
  }

  function person(ctx, l, x, y, sc, pose, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 19 * sc, 6 * sc, 0, 0, FS.TAU);
    ctx.fill();
    ctx.scale(sc, sc);
    R().figure(ctx, { look: l.look, kit: FS.TEAMS[App.cfg.t1], pose, t, a: t * 8, seed: 1, gk: false });
    ctx.restore();
  }
  // Just the head, for the hair and wear buttons. r: its room, with the new drawings. It then stands
  // in the middle with its chin near the foot of the button, and moves, or is drawn smaller, only as far
  // as it takes to have all of it inside.
  function head(ctx, look, x, y, w, h, sc, r) {
    let fx;
    let fy;
    if (r) {
      sc = Math.min(sc, (w - 2 * EDGE) / (r.x1 - r.x0), (h - 2 * EDGE) / (r.y1 - r.y0));
      fx = within(x + w / 2 - 12 * sc, x + EDGE - r.x0 * sc, x + w - EDGE - r.x1 * sc); // 12: the middle of a head
      fy = within(y + h - 8 + 54 * sc, y + EDGE - r.y0 * sc, y + h - EDGE - r.y1 * sc); // -54: the chin
    } else {
      fx = x + w / 2 - 1.5 * sc;
      fy = y + h / 2 + 68 * sc;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 2, y + 2, w - 4, h - 4);
    ctx.clip();
    ctx.translate(fx, fy);
    ctx.scale(sc, sc);
    R().figure(ctx, { look, kit: FS.TEAMS[App.cfg.t1], pose: 'idle', t: S.t, seed: 0, gk: false });
    ctx.restore();
  }

  // ---------------------------------------------------------------- items
  // o: fill, fg, size, sel, off (shown but dead), adjust(dir), share, field, draw(ctx, item)
  const item = (id, x, y, w, h, label, act, o) => Object.assign({ id, x, y, w, h, label, act }, o);

  function paint(ctx, b) {
    if (b.field) return box(ctx, b.x, b.y, b.w, b.h, '#f4f1e8', '#111111', 3, 10); // the real input sits on top
    if (b.draw) return b.draw(ctx, b);
    if (b.hidden) return;
    box(ctx, b.x + 3, b.y + 4, b.w, b.h, 'rgba(0,0,0,0.45)');
    const fill = b.sel ? '#ffe600' : b.fill || '#2c2c44';
    box(ctx, b.x, b.y, b.w, b.h, fill, b.sel ? '#ffffff' : '#111111', 3);
    ctx.globalAlpha = b.off ? 0.35 : 1;
    line(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 22, b.sel ? '#111111' : b.fg || '#ffffff', b.w - 12, { italic: true });
    ctx.globalAlpha = 1;
  }
  const swatch = (id, x, y, w, h, color, sel, act) =>
    item(id, x, y, w, h, '', act, {
      sel,
      draw: (ctx, b) => {
        box(ctx, b.x, b.y, b.w, b.h, color, sel ? '#ffffff' : '#111111', sel ? 6 : 3);
        if (sel) R().txt(ctx, '✓', b.x + b.w / 2, b.y + b.h / 2 + 1, 28, R().ink(color), { stroke: false });
      },
    });

  function backdrop(ctx) {
    ctx.drawImage(FS.Venues.get('par'), 0, 0, FS.W, FS.H);
    ctx.fillStyle = 'rgba(10,8,24,0.86)';
    ctx.fillRect(0, 0, FS.W, FS.H);
  }
  const panel = (ctx, x, y, w, h) => box(ctx, x, y, w, h, 'rgba(14,14,28,0.92)', 'rgba(255,255,255,0.14)', 2, 14);

  // The run of wins towards the forge.
  function progress(ctx, x, y, w, h) {
    const s = L.store;
    box(ctx, x, y, w, h, s.forge ? '#3a2410' : '#1b1b30', s.forge ? '#ffb703' : 'rgba(255,255,255,0.25)', 2);
    if (s.forge) {
      line(ctx, '⚒ POWER FORGE IS OPEN', x + w / 2, y + 24, 22, '#ffb703', w - 20, { italic: true });
      line(ctx, 'Wins in a row: ' + s.streak + '  ·  best ' + s.best, x + w / 2, y + 52, 16, '#ffffff', w - 20, { font: SANS });
      return;
    }
    line(ctx, 'WINS IN A ROW  ' + Math.min(s.streak, L.NEED) + ' / ' + L.NEED, x + w / 2, y + 18, 19, '#ffffff', w - 16);
    for (let i = 0; i < L.NEED; i++) {
      ctx.fillStyle = i < s.streak ? '#ffb703' : 'rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.arc(x + w / 2 + (i - 2) * 26, y + 40, 8, 0, FS.TAU);
      ctx.fill();
    }
    line(ctx, 'or beat a boss, to open the forge', x + w / 2, y + 60, 15, 'rgba(255,255,255,0.75)', w - 12, { font: SANS });
  }

  // ---------------------------------------------------------------- moving about
  function go(view, step) {
    blur();
    if (view === 'home') {
      S.guest = null;
      S.road = peek();
    }
    S.view = view;
    if (step !== undefined) S.step = step;
    S.focus = '';
    S.modal = null;
    S.quiz = null;
    S.openedAt = S.t;
  }
  W.open = function () {
    App.state = 'legends';
    App.t = 0;
    sfx('ok');
    go('home');
    const n = (L.store.spare || []).length; // two tabs filled the same last place
    if (n) toast(n + (n > 1 ? ' more Legends are' : ' more Legend is') + ' waiting. Delete one to make room.');
  };
  // What the career is up to, read when the screen opens. Nothing is written.
  function peek() {
    if (!FS.Road) return null;
    try {
      return FS.Road.preview();
    } catch (e) {
      return { state: 'broken', news: '', vm: null };
    }
  }
  // The creator for a new career captain. done gets the Legend, or null when the
  // player backs out. A full shelf is no trouble: then only the career has him.
  // rules: 'rookie' or 'classic', the career's own.
  W.makeFor = function (done, rules) {
    App.state = 'legends';
    App.t = 0;
    edit(-1, null, 0, rules === 'rookie');
    S.rules = rules;
    S.guest = done;
  };
  // Called by App.toTitle: a try-out goes back where it came from.
  W.left = function () {
    W.note = null;
    if (!W.trying) return;
    W.trying = false;
    L.enter(null, null);
    App.state = 'legends';
    S.openedAt = S.t;
    S.focus = 'try';
  };

  // rookie: what a new one is made as. A saved one stays what it is.
  function edit(idx, d, step, rookie) {
    S.idx = idx;
    S.d = copy(d || (idx >= 0 ? L.store.list[idx] : rookie ? starter() : L.fresh()));
    S.was = JSON.stringify(S.d);
    S.weights = idx >= 0 || L.isRookie(S.d) ? null : BUILD_WEIGHTS.striker;
    S.rules = '';
    S.forge = { text: '', wait: false, list: null, sel: 0, n: S.forge.n + 1 };
    S.say = { text: '', wait: false, n: S.say.n + 1 };
    S.tab = 'lists';
    go('make', step || 0);
  }
  function fresh(step) {
    if (L.store.list.length >= L.MAX) return toast('Your shelf is full. Delete one first.');
    sfx('ok');
    edit(-1, null, step, true);
  }
  const changed = () => S.idx < 0 || JSON.stringify(S.d) !== S.was;

  // Out of the creator, keeping or not keeping the work.
  function leaveMake() {
    const out = () => {
      S.forge.n++; // an answer still on its way is for nobody
      S.say.n++;
      const guest = S.guest;
      go('home');
      if (guest) guest(null);
    };
    if (S.idx >= 0 && !changed()) return out();
    if (S.idx < 0 && S.step === 0 && JSON.stringify(S.d) === S.was) return out();
    ask('LEAVE WITHOUT SAVING?', 'Your changes to ' + S.d.n + ' will be gone.', [
      ['KEEP GOING', '#ffe600', () => {}],
      ['LEAVE', '#7a1016', out],
    ]);
  }
  function ask(title, text, buttons) {
    blur();
    S.modal = { title, text, buttons, at: S.t };
    S.focus = 'm0';
  }

  function save() {
    const l = L.clean(S.d);
    const s = L.store;
    const guest = S.guest;
    // Who he is, for good: an edited one is still the same Legend.
    if (!l.lid) l.lid = S.idx >= 0 && s.list[S.idx] ? L.lidOf(s.list[S.idx]) : L.newLid();
    if (guest && S.idx < 0 && s.list.length >= L.MAX) {
      sfx('full');
      go('home');
      return guest(l);
    }
    if (S.idx >= 0) s.list[S.idx] = l;
    else {
      if (s.list.length >= L.MAX) return toast('Your shelf is full. Delete one first.');
      S.idx = s.list.length;
      s.list.push(l);
    }
    s.cur = S.idx;
    const kept = L.save();
    sfx('full');
    go('home');
    if (guest) return guest(l);
    toast(kept ? l.n.toUpperCase() + ' IS SAVED' : 'Saved until you close the page');
  }
  function remove() {
    const s = L.store;
    const l = L.current();
    ask('DELETE ' + l.n.toUpperCase() + '?', 'There is no getting him back.', [
      ['KEEP HIM', '#ffe600', () => {}],
      ['DELETE', '#7a1016', () => {
        s.list.splice(s.cur, 1);
        s.cur = Math.max(0, Math.min(s.cur, s.list.length - 1));
        L.save();
        sfx('back');
        go('home');
      }],
    ]);
  }
  function duplicate() {
    const s = L.store;
    if (s.list.length >= L.MAX) return toast('Your shelf is full. Delete one first.');
    s.list.splice(s.cur + 1, 0, Object.assign(copy(L.current()), { lid: L.newLid() }));
    s.cur++;
    L.save();
    sfx('draft');
    toast('COPIED. Now change the copy.');
  }
  // A rookie may not leave points unspent: say so, and offer to spend them.
  function owing(then) {
    const d = S.d;
    const n = L.isRookie(d) ? left(d) : 0;
    if (!n) return then();
    ask(n + (n > 1 ? ' POINTS' : ' POINT') + ' NOT SPENT', 'A rookie uses all ' + FS.CareerRules.POINTS + '. Spend the rest for you?', [
      ['SPEND THEM', '#ffe600', () => {
        d.stats = FS.CareerRules.fit(d.stats);
        toast('Done. Have a look, then tap again.');
      }],
      ['I WILL DO IT', '#2a2a3a', () => step(1)],
    ]);
  }

  // A second design: the saved one as a rookie. The first is only read.
  function rookieOf(i) {
    sfx('ok');
    S.from = i;
    go('rookie');
  }
  function makeRookie() {
    const s = L.store;
    const l = s.list[S.from];
    if (!l) return go('home');
    if (s.list.length >= L.MAX) {
      sfx('back');
      return toast('Your shelf is full. Delete one first.');
    }
    s.list.splice(S.from + 1, 0, Object.assign(L.toRookie(l), { lid: L.newLid() }));
    s.cur = S.from + 1;
    const kept = L.save();
    sfx('full');
    go('home');
    toast(kept ? 'ROOKIE ' + l.n.toUpperCase() + ' IS SAVED' : 'Saved until you close the page');
  }

  // Off to the setup screen for a Legends draft against the CPU.
  function play() {
    const c = App.cfg;
    c.mode = 0;
    c.stars = 3; // the LEGENDS DRAFT row value
    App.row = 0;
    App.state = 'setup';
    App.t = 0;
    sfx('ok');
  }

  // Practice with him in your team, and random stars for everyone else.
  function tryOut(raw) {
    // A captain for a Rookie career is tried as he will start. Anybody else plays
    // as in any quick match.
    const l = S.guest && S.rules === 'rookie' && FS.CareerRookie ? FS.CareerRookie.captain(raw) : L.full(raw);
    L.enter(l, null);
    const used = new Set();
    const squad = () => ['gk', 'def', 'fwd', 'fwd'].map((pos) => {
      const free = FS.STARS.map((s, i) => i).filter((i) => FS.STARS[i].pos === pos && !used.has(i));
      const i = pick(free);
      used.add(i);
      return i;
    });
    const squads = [squad(), squad()];
    const slot = l.pos === 'def' ? 1 : 2;
    squads[0][slot] = FS.LEGEND;
    blur();
    W.trying = true;
    App.startPractice({ squads, slot });
  }

  // ---------------------------------------------------------------- sharing
  W.link = (l) => location.href.split('#')[0].split('?')[0] + '#legend=' + L.toCode(L.clean(l));
  function share(l) {
    if (!FS.UI.canShare()) return toast('Sharing works on the web version of the game');
    const url = W.link(l);
    const clip = () => {
      if (!navigator.clipboard) return toast('Could not share from here');
      navigator.clipboard.writeText(url).then(() => toast('LINK COPIED. Send it to a friend.'), () => toast('Could not copy the link'));
    };
    if (navigator.share) navigator.share({ title: 'Fight Soccer', text: 'Meet ' + l.n + ', my Fight Soccer Legend!', url }).catch((e) => e && e.name !== 'AbortError' && clip());
    else clip();
  }
  // A link: held until the player is somewhere it can be shown.
  function readHash() {
    const code = codeIn(location.hash);
    if (code === null) return;
    W.pending = { l: L.fromCode(code) };
    try {
      history.replaceState(null, '', location.href.split('#')[0]);
    } catch (e) {
      location.hash = '';
    }
  }
  W.poll = function () {
    if (!W.pending || W.trying || (FS.Room && FS.Room.on) || !['title', 'legends', 'result'].includes(App.state) || S.view === 'offer') return;
    S.back = App.state === 'legends' && S.view === 'make' ? { view: 'make', step: S.step } : null;
    const l = W.pending.l;
    W.pending = null;
    App.state = 'legends';
    S.offer = l;
    go(l ? 'offer' : 'broken');
    sfx(l ? 'item' : 'back');
  };
  function answer(keep) {
    const l = S.offer;
    const s = L.store;
    if (keep) {
      if (s.list.length >= L.MAX) {
        // Hold on to him while they make room.
        go('home');
        S.back = null; // deleting one moves the others, so not back into the creator
        S.offer = l;
        S.waiting = true;
        return toast('Shelf full. Delete one and he moves in.');
      }
      s.list.push(Object.assign(l, { lid: L.newLid() })); // a friend's Legend is somebody new here
      s.cur = s.list.length - 1;
      L.save();
      sfx('full');
    } else sfx('back');
    S.offer = null;
    if (S.back && S.d) go(S.back.view, S.back.step);
    else go('home');
    S.back = null;
    if (keep) toast(l.n.toUpperCase() + ' JOINED YOUR LEGENDS');
  }

  // ---------------------------------------------------------------- the power
  // Swaps parts of the power. With a ready build on, the ratings follow by
  // themselves; ratings made by hand are only touched if the player says so.
  function setPower(patch, done) {
    const d = S.d;
    const w = L.cleanPower(Object.assign({}, d.power, patch));
    const apply = () => {
      d.power = w;
      if (done) done();
    };
    if (L.isRookie(d)) return apply(); // costs a rookie nothing
    if (S.weights) {
      const before = L.statPts(d.stats);
      apply();
      d.stats = spread(S.weights, w);
      const diff = L.statPts(d.stats) - before;
      if (diff) toast(diff < 0 ? 'Ratings gave up ' + -diff + ' points for it' : 'Ratings got ' + diff + ' points back');
      return;
    }
    const need = L.statPts(d.stats) + L.powerPts(w) - L.BUDGET;
    if (need <= 0) return apply();
    ask('THAT ONE IS STRONGER', 'It needs ' + need + ' more point' + (need === 1 ? '' : 's') + '. Take ' + (need === 1 ? 'it' : 'them') + ' from your best ratings?', [
      ['YES, TAKE ' + (need === 1 ? 'IT' : 'THEM'), '#ffe600', () => {
        d.stats = L.clean(Object.assign({}, d, { power: w })).stats;
        apply();
      }],
      ['NO THANKS', '#2a2a3a', () => {}],
    ]);
  }

  // ---------------------------------------------------------------- the forge
  function forgeNow(text) {
    const f = S.forge;
    text = (text === undefined ? f.text : text).trim();
    if (!text) return toast('Type a power first');
    f.text = text;
    f.wait = true;
    f.list = null;
    const n = ++f.n;
    const d = S.d;
    blur();
    sfx('star');
    const done = (r) => {
      // The player may have gone: another Legend, the title, a newer question.
      if (S.forge !== f || f.n !== n || S.d !== d) return;
      f.wait = false;
      const list = r && Array.isArray(r.list) ? r.list.slice(0, 3).map(L.cleanPower) : [];
      if (!list.length) return toast('The forge fizzled. Try other words.');
      f.list = list;
      f.sel = 0;
      f.from = r.from;
      sfx('item');
    };
    Promise.resolve(FS.Forge.ideas(text, d.n)).then(done, () => done(null));
  }
  function sayNow() {
    const a = S.say;
    const text = a.text.trim();
    if (!text) return toast('Try: bald, pink hair, beard, cape');
    a.wait = true;
    const n = ++a.n;
    const d = S.d;
    blur();
    const done = (look) => {
      if (S.say !== a || a.n !== n || S.d !== d) return;
      a.wait = false;
      const k = Object.assign({}, look);
      if (k.acc && (!has(L.ACCS, k.acc) || !L.hasAcc(k.acc))) delete k.acc;
      if (!Object.keys(k).length) return toast('Try words like: bald, pink hair, beard, cape');
      d.look = L.clean(Object.assign({}, d, { look: Object.assign({}, d.look, k) })).look;
      sfx('draft');
      toast('Ta-da!');
    };
    Promise.resolve(FS.Forge.look(text)).then(done, () => done(null));
  }

  // ---------------------------------------------------------------- home
  // The road on top, then the shelf, what to do with the chosen one, and who that is.
  function homeItems() {
    const s = L.store;
    const list = s.list;
    const out = [item('back', 24, 18, 140, 62, '◀ BACK', () => {
      sfx('back');
      App.toTitle();
    })];
    out.push(...roads());
    if (!list.length) {
      out.push(item('new', 240, 648, 488, 62, 'MAKE YOUR FIRST LEGEND', () => fresh(), { fill: '#ffe600', fg: '#111111', size: 31 }));
      out.push(item('lucky', 744, 648, 296, 62, '🎲 SURPRISE ME', () => lucky(true), {}));
    }
    list.forEach((l, i) => {
      out.push(item('card' + i, 24 + i * 207, 402, 195, 136, '', () => {
        s.cur = i;
        L.save();
        sfx('menu');
      }, { draw: (ctx, b) => card(ctx, b, l, i === s.cur) }));
    });
    if (list.length && list.length < L.MAX) {
      out.push(item('new', 24 + list.length * 207, 402, 195, 136, '', () => fresh(), {
        draw: (ctx, b) => {
          box(ctx, b.x, b.y, b.w, b.h, '#1f1f38', '#ffe600', 3);
          R().txt(ctx, '+', b.x + b.w / 2, b.y + 54, 80, '#ffe600', { italic: true });
          R().txt(ctx, 'NEW LEGEND', b.x + b.w / 2, b.y + 112, 24, '#ffffff', { stroke: false });
        },
      }));
    }
    const l = L.current();
    if (!l) return out;
    const acts = [
      ['edit', 'EDIT', () => {
        sfx('ok');
        edit(s.cur);
      }],
      ['copy', 'COPY', duplicate, { off: list.length >= L.MAX }],
      ['del', 'DELETE', remove],
      ['share', 'SHARE', () => share(l), { share: true }],
      ['try', 'TRY IT', () => tryOut(l), { fill: '#1f6b46' }],
    ];
    if (FS.Ladder) acts.push(['ladder', '🏆 LADDER', () => W.ladder(), { fill: '#6b2f8a' }]);
    if (!L.isRookie(l)) acts.splice(3, 0, ['rookie', '🌱 ROOKIE', () => rookieOf(s.cur)]); // an old design
    const w = (940 - (acts.length - 1) * 12) / acts.length;
    acts.forEach((a, i) => out.push(item(a[0], 24 + i * (w + 12), 552, w, 60, a[1], a[2], a[3])));
    out.push(item('play', 976, 552, 280, 60, '▶  PLAY', play, { fill: '#2456c8', size: 34 }));
    return out;
  }
  // The career lives in js/road.js; this is its only door. The panel is drawn by js/workshophome.js.
  // One door, or one each for a Classic and a Rookie career. The lead owns this part.
  const roads = () =>
    W.roadDoors(S.road).map((d, i) =>
      item(d.id, d.x, d.y, d.w, d.h, '', () => {
        if (!FS.Road) return toast('The road is closed');
        blur();
        sfx('ok');
        FS.Road.open(d.slot);
      }, { first: i === 0, draw: (ctx, b) => d.draw(ctx, b, S.t) })
    );
  // The boss ladder lives in js/ladder.js; this is its only door.
  W.ladder = function () {
    sfx('ok');
    blur();
    FS.Ladder.open(() => W.open());
  };

  function card(ctx, b, l, mine) {
    const st = L.star(l);
    const col = POS[l.pos][1];
    box(ctx, b.x, b.y, b.w, b.h, mine ? '#2b2b4a' : '#1d1d30');
    ctx.save();
    ctx.clip();
    ctx.fillStyle = col;
    ctx.fillRect(b.x, b.y, b.w, 30);
    const g = ctx.createRadialGradient(b.x + b.w / 2, b.y + 70, 5, b.x + b.w / 2, b.y + 70, 80);
    g.addColorStop(0, l.power.color + '66');
    g.addColorStop(1, l.power.color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y + 30, b.w, 78);
    ctx.restore();
    R().txt(ctx, POS[l.pos][0], b.x + 10, b.y + 16, 20, '#111111', { stroke: false, align: 'left' });
    R().txt(ctx, String(st.ovr), b.x + b.w - 24, b.y + 16, 26, '#111111', { stroke: false });
    person(ctx, l, b.x + b.w / 2, b.y + 105, 0.82, mine ? 'cheer' : 'idle', S.t);
    R().emoji(ctx, l.power.icon, b.x + 30, b.y + 66, 30);
    if (L.isRookie(l)) {
      box(ctx, b.x + 6, b.y + 85, 76, 22, '#1f6b46', '#6dfc9a', 2, 8);
      R().txt(ctx, 'ROOKIE', b.x + 44, b.y + 96, 20, '#ffffff', { stroke: false });
    }
    W.fit(ctx, l.n.toUpperCase(), b.x + b.w / 2, b.y + 121, 26, '#ffffff', b.w - 16);
    ctx.lineWidth = mine ? 5 : 2;
    ctx.strokeStyle = mine ? '#ffe600' : 'rgba(255,255,255,0.2)';
    R().rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.stroke();
    if (mine) {
      box(ctx, b.x + b.w - 46, b.y + 50, 34, 34, '#ffe600', '#111111', 3, 17);
      R().txt(ctx, '✓', b.x + b.w - 29, b.y + 68, 24, '#111111', { stroke: false });
    }
  }

  // Ratings as five numbers in a row, centred on x.
  function ratings(ctx, l, x, y, gap) {
    L.STATS.forEach((s, i) => {
      const cx = x + (i - 2) * gap;
      const v = l.stats[s];
      R().txt(ctx, String(v), cx, y, 36, v >= 90 ? '#6dfc9a' : v >= 75 ? '#ffffff' : '#ff9d5c', { stroke: false });
      R().txt(ctx, STAT[s], cx, y + 28, 15, 'rgba(255,255,255,0.7)', { stroke: false });
    });
  }

  // The run of wins towards the forge, in words a phone can show.
  function forgeRun(ctx, x, y, w, h) {
    const s = L.store;
    box(ctx, x, y, w, h, s.forge ? '#3a2410' : '#1b1b30', s.forge ? '#ffb703' : 'rgba(255,255,255,0.25)', 2);
    if (s.forge) {
      line(ctx, '⚒ POWER FORGE IS OPEN', x + w / 2, y + 23, 26, '#ffb703', w - 20, { italic: true });
      line(ctx, 'Wins in a row: ' + s.streak + '  ·  best ' + s.best, x + w / 2, y + 52, 20, '#ffffff', w - 20, { font: SANS });
      return;
    }
    line(ctx, 'WINS IN A ROW  ' + Math.min(s.streak, L.NEED) + ' / ' + L.NEED, x + 14, y + 22, 24, '#ffffff', w - 180, { align: 'left' });
    for (let i = 0; i < L.NEED; i++) {
      ctx.fillStyle = i < s.streak ? '#ffb703' : 'rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.arc(x + w - 138 + i * 29, y + 22, 9, 0, FS.TAU);
      ctx.fill();
    }
    line(ctx, 'or beat a boss, to open the forge', x + w / 2, y + 52, 20, 'rgba(255,255,255,0.8)', w - 24, { font: SANS });
  }

  function homeBg(ctx) {
    R().txt(ctx, 'YOUR LEGENDS', 470, 50, 52, '#ffe600', { italic: true });
    forgeRun(ctx, 788, 12, 468, 70);
    const l = L.current();
    if (!l) {
      panel(ctx, 24, 402, 1232, 232);
      // Three of the sort of thing you can make.
      const demo = [
        { look: { skin: 2, hair: 'bun', hc: '#f2f2f2', acc: 'shades', ac: '#ffd60a' } },
        { look: { skin: 4, hair: 'mohawk', hc: '#ff2bd6', acc: 'cape', ac: '#ff4b4b' } },
        { look: { skin: 0, hair: 'bald', hc: '#111111', stache: true, acc: 'chain', ac: '#ffd60a' } },
      ];
      demo.forEach((p, i) => person(ctx, p, 120 + i * 130, 618, 1.8, ['idle', 'cheer', 'guard'][i], S.t + i));
      line(ctx, 'Make your own player: his look, his ratings, his super power.', 850, 488, 26, '#ffffff', 760, { font: SANS });
      line(ctx, 'He plays in Legends Draft, the boss ladder and practice.', 850, 540, 22, 'rgba(255,255,255,0.8)', 760, { font: SANS });
      return;
    }
    panel(ctx, 24, 622, 1232, 92);
    const w = l.power;
    const C = FS.CareerCards;
    R().emoji(ctx, w.icon, 66, 668, 46);
    line(ctx, w.name, 104, 644, 28, w.color, 620, { align: 'left', italic: true });
    const text = C.lines(ctx, L.describe(w), 20, 630, 2);
    text.out.forEach((row, i) => C.say(ctx, row, 104, 675 + i * 25, text.size, '#ffffff', 630, { align: 'left', font: SANS }));
    L.STATS.forEach((s, i) => {
      const cx = 800 + i * 102;
      const v = l.stats[s];
      R().txt(ctx, String(v), cx, 642, 28, v >= 90 ? '#6dfc9a' : v >= 75 ? '#ffffff' : '#ff9d5c', { stroke: false });
      R().txt(ctx, STAT[s], cx, 671, 20, 'rgba(255,255,255,0.75)', { stroke: false });
    });
    C.say(ctx, 'ALWAYS: ' + L.PERKS[l.perk].name + '  ·  ' + L.PERKS[l.perk].tip, 1004, 700, 20, '#6dfc9a', 490, { font: SANS });
  }

  // ---------------------------------------------------------------- the creator
  function lucky(fromHome) {
    if (fromHome) edit(-1, null, DONE, true);
    const rookie = L.isRookie(S.d);
    const r = surprise(fromHome ? null : S.d.pos, rookie);
    for (const k of ['lid', 'voice', 'cel']) if (S.d[k]) r.d[k] = S.d[k];
    S.d = r.d;
    S.weights = rookie ? null : r.weights;
    S.step = DONE;
    S.focus = 'lucky';
    sfx('draft');
    toast('Say hello to ' + r.d.n + '!');
  }

  // Only a Rookie career shows how somebody behaves, so a captain for the other kind is not asked.
  const steps = () => [0, 1, 2, STYLE, DONE].filter((n) => n !== STYLE || S.rules !== 'classic');
  const beside = (d) => steps()[steps().indexOf(S.step) + d];
  function step(n) {
    S.step = steps().includes(n) ? n : 0;
    blur();
    S.focus = '';
    S.quiz = null;
    sfx('menu');
  }

  function makeItems() {
    const d = S.d;
    const out = [item('back', 24, 18, 140, 62, S.step ? '◀ BACK' : '◀ OUT', () => {
      sfx('back');
      if (S.step) step(beside(-1));
      else leaveMake();
    })];
    if (S.step) out.push(item('out', 180, 18, 130, 62, '✕ CLOSE', () => {
      sfx('back');
      leaveMake();
    }, { size: 19 }));
    const w = 852 / steps().length;
    steps().forEach((n, i) => out.push(item('step' + n, 404 + i * w, 18, w - 4, 62, i + 1 + '  ' + STEPS[n], () => step(n), { sel: S.step === n, size: 24 })));
    out.push(item('lucky', 40, 636, 328, 60, '🎲 SURPRISE ME', () => lucky(false), { fill: '#4a2f6e' }));
    [lookItems, ratingItems, powerItems, styleItems, doneItems][S.step](out, d);
    if (S.step < DONE) out.push(item('next', 1036, 642, 220, 62, 'NEXT ▶', () => step(beside(1)), { fill: '#ffe600', fg: '#111111', size: 30, first: true }));
    return out;
  }

  function lookItems(out, d) {
    const k = d.look;
    const set = (patch) => {
      Object.assign(k, patch);
      sfx('menu');
    };
    const num = (v) => ((v - 1 + 99) % 99) + 1;
    out.push(item('name', 512, 100, 290, 54, '', null, {
      field: { key: 'name', max: 12, hint: 'His name', get: () => d.n, set: (v) => (d.n = L.text(v, 12, 'Legend')), check: (v) => v.trim() && L.text(v, 12, '') === '' && toast('Pick another name') },
    }));
    out.push(item('num-', 888, 100, 54, 54, '−', () => set({}) || (d.num = num(d.num - 1)), { size: 34 }));
    out.push(item('num', 950, 100, 76, 54, '', null, {
      field: { key: 'num', max: 2, numeric: true, get: () => String(d.num), set: (v) => +v >= 1 && (d.num = Math.min(99, Math.floor(+v) || d.num)) },
    }));
    out.push(item('num+', 1034, 100, 54, 54, '+', () => set({}) || (d.num = num(d.num + 1)), { size: 34 }));
    out.push(item('pos', 1100, 100, 156, 54, POS[d.pos][0], () => set({}) || (d.pos = d.pos === 'def' ? 'fwd' : 'def'), { fill: POS[d.pos][1], fg: '#111111', adjust: () => set({}) || (d.pos = d.pos === 'def' ? 'fwd' : 'def') }));
    FS.SKIN.forEach((c, i) => out.push(swatch('skin' + i, 512 + i * 60, 166, 52, 52, c, k.skin === i, () => set({ skin: i }))));
    const face = k.beard ? 'beard' : k.stache ? 'stache' : 'none';
    [['none', 'CLEAN'], ['stache', 'MOUSTACHE'], ['beard', 'BEARD']].forEach((f, i) => {
      out.push(item('face' + i, 896 + i * 122, 166, 116, 52, f[1], () => set({ stache: f[0] === 'stache', beard: f[0] === 'beard' ? k.hc : '' }), { sel: face === f[0], size: 19 }));
    });
    L.HAIRS.forEach((h, i) => {
      out.push(item('hair' + i, 512 + (i % 8) * 93, 230 + Math.floor(i / 8) * 64, 86, 58, '', () => set({ hair: h }), {
        draw: (ctx, b) => {
          box(ctx, b.x, b.y, b.w, b.h, k.hair === h ? '#ffe600' : '#8a8fae', k.hair === h ? '#ffffff' : '#111111', k.hair === h ? 5 : 2);
          const look = Object.assign({}, k, { hair: h, acc: 'none' });
          head(ctx, look, b.x, b.y, b.w, b.h, 1.3, room(look));
        },
      }));
    });
    L.HAIR_COLORS.forEach((c, i) => out.push(swatch('hc' + i, 512 + i * 62, 362, 54, 52, c, k.hc === c, () => set({ hc: c, beard: k.beard === k.hc ? c : k.beard }))));
    // One frame for the whole WEAR row, whatever is chosen in it: the room of the head with anything on
    // it. Worked out once a picture, by the first button that asks.
    let worn;
    const wearRoom = () => (worn === undefined ? (worn = room(k, Object.keys(L.ACCS))) : worn);
    Object.keys(L.ACCS).forEach((a, i) => {
      const open = L.hasAcc(a);
      out.push(item('acc' + i, 512 + i * 74.5, 428, 70, 74, '', () => {
        if (!open) return sfx('back') || toast(L.ACCS[a].name + ': win it on the boss ladder');
        set({ acc: a });
      }, {
        draw: (ctx, b) => {
          const on = k.acc === a;
          box(ctx, b.x, b.y, b.w, b.h, on ? '#ffe600' : open ? '#8a8fae' : '#34344a', on ? '#ffffff' : '#111111', on ? 5 : 2);
          ctx.globalAlpha = open ? 1 : 0.35;
          const r = wearRoom();
          if (a === 'cape' || a === 'wings' || a === 'chain') {
            let sc = 0.86;
            let fx = b.x + b.w / 2 + 6;
            let fy = b.y + b.h + 4;
            if (r) {
              // The head stays whole, and him down to the knees at least.
              sc = Math.min(sc, (b.h - 2 * EDGE) / (-24 - r.y0));
              fx = Math.min(fx, b.x + b.w - EDGE - r.x1 * sc);
              fy = Math.max(fy, b.y + EDGE - r.y0 * sc);
            }
            ctx.save();
            ctx.beginPath();
            ctx.rect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
            ctx.clip();
            person(ctx, { look: Object.assign({}, k, { acc: a }) }, fx, fy, sc, 'idle', S.t);
            ctx.restore();
          } else head(ctx, Object.assign({}, k, { acc: a }), b.x, r ? b.y : b.y + 4, b.w, b.h, 1.45, r);
          ctx.globalAlpha = 1;
          // Framed by its room, what he would wear is all over the button: the lock goes in the corner
          // behind him, where it hides none of it.
          if (!open && r) R().emoji(ctx, '🔒', b.x + 15, b.y + b.h - 16, 22);
          else if (!open) R().emoji(ctx, '🔒', b.x + b.w / 2, b.y + b.h / 2, 30);
        },
      }));
    });
    ACC_COLORS.forEach((c, i) => out.push(swatch('ac' + i, 512 + i * 62, 514, 54, 50, c, k.ac === c, () => set({ ac: c }))));
    if (FS.Forge && FS.Forge.look) {
      out.push(item('say', 512, 578, 560, 54, '', null, {
        field: { key: 'say', max: 80, hint: 'bald, huge beard, red cape...', get: () => S.say.text, set: (v) => (S.say.text = v), enter: sayNow },
      }));
      out.push(item('sayGo', 1086, 578, 170, 54, S.say.wait ? '...' : 'MAKE IT SO', () => !S.say.wait && sayNow(), { fill: '#6b2f8a', size: 20 }));
    }
  }

  // The ends of a rating, for the design in hand.
  const ends = (d) => (L.isRookie(d) ? [FS.CareerRules.LOW, FS.CareerRules.HIGH] : [L.LOW, L.HIGH]);
  function ratingItems(out, d) {
    const rookie = L.isRookie(d);
    const [low, high] = ends(d);
    const hand = () => (S.weights = null);
    const bump = (s, v) => {
      const was = d.stats[s];
      hand();
      const why = setStat(d, s, was + v);
      if (d.stats[s] === was) {
        sfx('back');
        if (rookie) toast(why || low + ' is the least for a rating.');
        else if (v > 0 && was < L.HIGH) toast('No points left. Take some from another rating.');
      } else sfx('menu');
    };
    L.STATS.forEach((s, i) => {
      const y = 140 + i * 56;
      out.push(item(s + '-', 546, y, 66, 50, '−', () => bump(s, -1), { size: 36, adjust: (v) => bump(s, v) }));
      out.push(item(s, 624, y, 496, 50, '', (x) => {
        if (x === undefined) return;
        hand();
        const why = setStat(d, s, low + ((x - 636) / 472) * (high - low));
        if (why) toast(why);
        sfx('menu');
      }, {
        adjust: (v) => bump(s, v),
        draw: (ctx, b) => {
          const v = d.stats[s];
          box(ctx, 636, b.y + 12, 472, 26, '#1d1d30', 'rgba(255,255,255,0.25)', 2, 8);
          const w = ((v - low) / (high - low)) * 472;
          if (w > 0) box(ctx, 636, b.y + 12, w, 26, v >= (rookie ? high : 90) ? '#6dfc9a' : v >= 75 ? '#ffe600' : '#ff9d5c', null, 0, 8);
          box(ctx, 636 + w - 6, b.y + 6, 12, 38, '#ffffff', '#111111', 2, 5);
        },
      }));
      out.push(item(s + '+', 1188, y, 68, 50, '+', () => bump(s, 1), { size: 36, adjust: (v) => bump(s, v) }));
    });
    const names = { striker: 'STRIKER', engine: 'ENGINE', bruiser: 'BRUISER' };
    if (rookie) {
      Object.values(FS.CareerRules.PRESETS).forEach((p, i) => out.push(item('preset' + i, 404 + i * 143, 430, 137, 52, p.name, () => {
        d.stats = copy(p.stats);
        sfx('draft');
      }, { sel: L.STATS.every((k) => d.stats[k] === p.stats[k]) })));
    } else L.BUILDS.forEach((b, i) => out.push(item('build' + i, 404 + i * 214, 430, 206, 52, names[b] || b.toUpperCase(), () => {
      S.weights = BUILD_WEIGHTS[b];
      d.stats = L.build(b, d.power);
      sfx('draft');
    }, { sel: S.weights === BUILD_WEIGHTS[b] })));
    out.push(item('help', rookie ? 404 + 5 * 143 : 404 + 3 * 214, 430, rookie ? 137 : 210, 52, '🤔 HELP ME', () => {
      S.quiz = [];
      S.focus = 'q0';
      sfx('ok');
    }, { fill: '#6b2f8a' }));
    Object.keys(L.PERKS).forEach((p, i) => {
      out.push(item('perk' + i, 404 + (i % 4) * 214, 520 + Math.floor(i / 4) * 58, i % 4 === 3 ? 210 : 206, 50, L.PERKS[p].name, () => {
        d.perk = p;
        sfx('menu');
      }, { sel: d.perk === p, size: 21 }));
    });
  }

  function powerItems(out, d) {
    const w = d.power;
    [['lists', 'PICK FROM LISTS'], ['mine', 'MY POWERS'], ['forge', (L.store.forge ? '⚒ ' : '🔒 ') + 'TYPE YOUR OWN']].forEach((t, i) => {
      out.push(item('tab' + i, 404 + i * 287, 96, 278, 52, t[1], () => {
        S.tab = t[0];
        blur();
        sfx('menu');
      }, { sel: S.tab === t[0] }));
    });
    if (S.tab === 'forge') return forgeItems(out, d);
    if (S.tab === 'mine') return mineItems(out, d);
    const chips = (id, keys, table, cur, patch, per, width, y, off) => {
      keys.forEach((k, i) => {
        const no = off && off(k);
        out.push(item(id + i, 512 + (i % per) * (width + 8), y + Math.floor(i / per) * 52, width, 48, table[k].name, () => {
          if (no) return sfx('back') || toast('That one is only for a SUPER SHOT');
          sfx('menu');
          setPower(patch(k));
        }, { sel: cur === k, off: no, size: 19 }));
      });
    };
    chips('act', Object.keys(L.ACTS), L.ACTS, w.act, (act) => ({ act }), 4, 180, 156);
    chips('fx', Object.keys(L.FX), L.FX, w.fx, (fx) => ({ fx }), 5, 142, 264);
    [1, 2, 3].forEach((n, i) => out.push(item('size' + i, 512 + i * 188, 320, 180, 48, L.SIZES[n].name, () => {
      sfx('menu');
      setPower({ size: n });
    }, { sel: w.size === n, size: 19 })));
    chips('cost', Object.keys(L.COSTS), L.COSTS, w.cost, (cost) => ({ cost }), 4, 180, 376, (k) => L.COSTS[k].shot && w.act !== 'shot');
    const at = NAMES.findIndex((n) => n[0] === w.name);
    const rename = (v) => {
      const n = NAMES[(Math.max(at, v > 0 ? -1 : 0) + v + NAMES.length) % NAMES.length];
      sfx('menu');
      setPower({ name: n[0], shout: n[1] });
    };
    out.push(item('name-', 512, 484, 62, 52, '◀', () => rename(-1), { adjust: rename }));
    out.push(item('pname', 582, 484, 440, 52, w.name + (w.shout ? '  “' + w.shout + '”' : ''), () => rename(1), { adjust: rename, fill: '#14142a', fg: w.color }));
    out.push(item('name+', 1030, 484, 62, 52, '▶', () => rename(1), { adjust: rename }));
    ICONS.forEach((c, i) => out.push(item('icon' + i, 512 + i * 53, 542, 50, 50, c, () => {
      sfx('menu');
      setPower({ icon: c });
    }, { sel: w.icon === c, size: 28 })));
    L.COLORS.forEach((c, i) => out.push(swatch('col' + i, 512 + i * 58, 598, 52, 48, c, w.color === c, () => {
      sfx('menu');
      setPower({ color: c });
    })));
  }

  // Powers won from bosses, forged or fused: any Legend can have them.
  const PER = 15;
  const same = (a, b) => ['name', 'act', 'fx', 'size', 'cost'].every((k) => a[k] === b[k]);
  function mineItems(out, d) {
    const all = L.store.powers;
    const pages = Math.max(1, Math.ceil(all.length / PER));
    S.page = Math.min(S.page, pages - 1);
    all.slice(S.page * PER, (S.page + 1) * PER).forEach((w, i) => {
      out.push(item('mine' + i, 404 + (i % 3) * 288, 160 + Math.floor(i / 3) * 95, 276, 86, '', () => {
        sfx('menu');
        setPower(w);
      }, { draw: (ctx, b) => mineCard(ctx, b, w, same(w, d.power)) }));
    });
    if (pages > 1) {
      const turn = (v) => {
        S.page = (S.page + v + pages) % pages;
        sfx('menu');
      };
      out.push(item('page-', 404, 642, 62, 62, '◀', () => turn(-1)));
      out.push(item('page+', 536, 642, 62, 62, '▶', () => turn(1)));
    }
    out.push(item('fuse', 612, 642, 412, 62, '⚡ FUSE TWO POWERS', () => {
      blur();
      FS.Ladder.fuse((w) => {
        App.state = 'legends';
        S.openedAt = S.t;
        S.page = 0; // the new one is first
        if (w) setPower(w, () => toast(w.name + ' is his power now'));
      });
    }, { fill: '#6b2f8a', size: 27 }));
  }
  function mineCard(ctx, b, w, on) {
    box(ctx, b.x, b.y, b.w, b.h, on ? '#33335a' : '#1d1d30', on ? '#ffe600' : 'rgba(255,255,255,0.25)', on ? 5 : 2);
    R().emoji(ctx, w.icon, b.x + 40, b.y + 44, 40);
    line(ctx, w.name, b.x + 76, b.y + 24, 20, w.color, b.w - 86, { align: 'left', italic: true });
    line(ctx, L.ACTS[w.act].name + ' · ' + L.FX[w.fx].name, b.x + 76, b.y + 47, 15, '#ffffff', b.w - 86, { align: 'left', font: SANS });
    line(ctx, (L.isRookie(S.d) ? 'free for a rookie' : L.powerPts(w) + ' points') + (w.by ? ' · from ' + w.by : ''), b.x + 76, b.y + 68, 15, 'rgba(255,255,255,0.7)', b.w - 86, { align: 'left', font: SANS });
  }
  function mineBg(ctx) {
    const n = L.store.powers.length;
    const pages = Math.ceil(n / PER);
    if (pages > 1) line(ctx, S.page + 1 + '/' + pages, 501, 674, 22, '#ffffff', 60);
    if (n) return;
    panel(ctx, 404, 162, 852, 466);
    R().emoji(ctx, '🎁', 830, 270, 90);
    line(ctx, 'NO POWERS KEPT YET', 830, 372, 40, '#ffe600', 800, { italic: true });
    line(ctx, 'Beat a boss and you get his. Ones you forge or fuse are kept here too.', 830, 424, 21, '#ffffff', 800, { font: SANS });
  }

  function forgeItems(out, d) {
    const f = S.forge;
    if (!L.store.forge) return;
    out.push(item('words', 404, 190, 650, 60, '', null, {
      field: { key: 'forge', max: 80, hint: 'Type any power you like...', get: () => f.text, set: (v) => (f.text = v), enter: () => forgeNow() },
    }));
    out.push(item('forge', 1066, 190, 190, 60, '⚒ FORGE!', () => !f.wait && forgeNow(), { fill: '#ffb703', fg: '#111111', size: 28 }));
    if (f.wait) return;
    if (!f.list) {
      IDEAS.forEach((t, i) => out.push(item('idea' + i, 404 + i * 288, 312, 276, 56, t, () => forgeNow(t), { size: 19 })));
      return;
    }
    f.list.forEach((w, i) => {
      out.push(item('res' + i, 404 + i * 288, 268, 276, 362, '', () => {
        f.sel = i;
        sfx('menu');
      }, { draw: (ctx, b) => ideaCard(ctx, b, w, f.sel === i) }));
    });
    const w = f.list[f.sel];
    out.push(item('tryIdea', 404, 642, 196, 62, 'TRY IT', () => tryOut(Object.assign(copy(d), { power: w })), { fill: '#1f6b46', size: 27 }));
    out.push(item('keep', 612, 642, 210, 62, '✓ KEEP IT', () => setPower(w, () => {
      L.keepPower(w);
      L.save();
      sfx('full');
      toast(w.name + ' is his power now');
    }), { fill: '#ffb703', fg: '#111111', size: 27 }));
    out.push(item('again', 834, 642, 190, 62, 'ASK AGAIN', () => forgeNow(), { size: 23 }));
  }
  function ideaCard(ctx, b, w, on) {
    box(ctx, b.x, b.y, b.w, b.h, on ? '#33335a' : '#1d1d30', on ? '#ffe600' : 'rgba(255,255,255,0.25)', on ? 6 : 2);
    const cx = b.x + b.w / 2;
    R().emoji(ctx, w.icon, cx, b.y + 62, 72);
    line(ctx, w.name, cx, b.y + 134, 30, w.color, b.w - 24, { italic: true });
    if (w.shout) line(ctx, '“' + w.shout + '”', cx, b.y + 168, 18, '#ffffff', b.w - 24, { font: SANS });
    para(ctx, L.describe(w), cx, b.y + 208, 19, '#ffffff', b.w - 32);
    line(ctx, L.isRookie(S.d) ? 'NO POINTS COST' : L.powerPts(w) + ' POINTS', cx, b.y + b.h - 26, 24, '#ffb703', b.w - 24);
  }

  // How he talks and celebrates. Looks and words only: js/personapick.js
  const STYLE_AREA = { x: 404, y: 96, w: 852, h: 530 };
  const styleAt = (d) => ({ voice: d.voice || null, cel: d.cel || null, look: d.look, kit: FS.TEAMS[App.cfg.t1], name: d.n, t: S.t, focus: S.keys ? S.focus : '' });
  function styleItems(out, d) {
    const set = (patch) => {
      for (const k of ['voice', 'cel']) {
        if (patch[k]) d[k] = patch[k];
        else if (patch[k] === null) delete d[k];
      }
      sfx('menu');
    };
    for (const b of FS.PersonaPick.items(STYLE_AREA, styleAt(d), set)) {
      const draw = b.draw;
      out.push(draw ? Object.assign(b, { draw: (ctx, it) => draw(ctx, it, S.keys && S.focus === it.id) }) : b);
    }
  }
  function doneItems(out, d) {
    out.push(item('save', 404, 476, 852, 86, S.guest ? '✓  ' + d.n.toUpperCase() + ' IS MY CAPTAIN' : '✓  SAVE ' + d.n.toUpperCase(), () => owing(save), { fill: '#ffe600', fg: '#111111', size: 40, first: true }));
    out.push(item('try', 404, 578, 420, 58, 'TRY IT IN PRACTICE', () => owing(() => tryOut(d)), { fill: '#1f6b46' }));
    out.push(item('share', 836, 578, 420, 58, 'SHARE WITH A FRIEND', () => owing(() => share(d)), { share: true }));
  }

  // The left side of the creator: him, alive, and what is left to spend.
  function preview(ctx, d) {
    panel(ctx, 24, 96, 360, 608);
    const w = d.power;
    const small = S.step === 2;
    const g = ctx.createRadialGradient(204, small ? 270 : 330, 10, 204, small ? 270 : 330, 190);
    g.addColorStop(0, w.color + '40');
    g.addColorStop(1, w.color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(26, 100, 356, small ? 290 : 420);
    line(ctx, d.n.toUpperCase(), 204, 128, 40, '#ffffff', 320, { italic: true });
    const rookie = L.isRookie(d);
    // A rookie half way through his sums is shown as he is, not as the check would put him.
    line(ctx, POS[d.pos][0] + '  ·  No. ' + d.num + '  ·  OVERALL ' + L.star(rookie ? d : L.clean(d)).ovr, 204, 160, 18, POS[d.pos][1], 320);
    const his = (S.step === STYLE || S.step === DONE) && (d.voice || d.cel) ? FS.Persona.of({ legend: true, show: d }) : null;
    const poses = his ? ['idle', his.sign, 'run', his.cel] : ['idle', 'run', 'idle', 'cheer', 'kick'];
    const pose = poses[Math.floor(S.t / 1.8) % poses.length];
    const feet = small ? 370 : 520;
    person(ctx, d, 204, feet, clear(d.look, feet, small ? 2.1 : 3.3, poses, 172), pose, S.t);
    const n = left(d);
    const pts = n + (n === 1 ? ' POINT LEFT' : ' POINTS LEFT');
    if (rookie && S.step === 1) return ahead(ctx, d);
    if (!small) {
      line(ctx, w.icon + ' ' + w.name, 204, 560, 24, w.color, 320);
      box(ctx, 64, 582, 280, 40, n ? '#3a2410' : '#1b1b30', n ? '#ffb703' : 'rgba(255,255,255,0.2)', 2, 10);
      line(ctx, pts, 204, 603, 24, n ? '#ffb703' : '#ffffff', 260);
      return;
    }
    box(ctx, 40, 386, 328, 236, '#1b1b30', w.color, 3);
    R().emoji(ctx, w.icon, 204, 418, 40);
    line(ctx, w.name, 204, 454, 27, w.color, 308, { italic: true });
    para(ctx, L.describe(w), 204, 484, 18, '#ffffff', 296);
    if (rookie) {
      line(ctx, 'IN A ROOKIE CAREER IT', 204, 578, 20, '#6dfc9a', 308);
      line(ctx, 'STARTS SMALL AND GROWS', 204, 604, 20, '#6dfc9a', 308);
      return;
    }
    line(ctx, 'COSTS ' + L.powerPts(w) + ' POINTS', 204, 580, 21, '#ffb703', 300);
    line(ctx, pts, 204, 606, 17, n ? '#ffb703' : 'rgba(255,255,255,0.7)', 300);
  }
  // What is coming for a rookie: the next level, and the top one if he always
  // trains what he is best at. The sums are the career's own.
  function ahead(ctx, d) {
    line(ctx, 'LEVEL 2 BRINGS: ' + FS.CareerRules.next(1).toUpperCase(), 204, 548, 22, '#6dfc9a', 320);
    const G2 = FS.CareerGrowth;
    if (!G2 || !G2.under) return;
    const key = favourite(d.stats);
    const top = G2.under('rookie').preview(d.stats, key);
    line(ctx, 'ALWAYS TRAIN ' + STAT[key] + ',', 204, 576, 20, '#ffffff', 320);
    line(ctx, 'AND AT LEVEL 10 HE HAS', 204, 600, 20, '#ffffff', 320);
    line(ctx, STAT[key] + ' ' + top.stats[key] + '  ·  OVERALL ' + top.ovr, 204, 624, 22, '#ffe600', 320);
  }

  function makeBg(ctx) {
    const d = S.d;
    preview(ctx, d);
    const label = (s, y) => line(ctx, s, 404, y, 18, 'rgba(255,255,255,0.7)', 100, { align: 'left' });
    if (S.step === 0) {
      [['NAME', 127], ['SKIN', 192], ['HAIR', 290], ['COLOUR', 388], ['WEAR', 465], ['COLOUR', 539]].forEach((r) => label(r[0], r[1]));
      line(ctx, 'No.', 850, 127, 20, '#ffffff', 60);
      line(ctx, HAIR_NAMES[d.look.hair], 404, 318, 15, '#ffe600', 100, { align: 'left' });
      line(ctx, L.ACCS[d.look.acc].name, 1136, 539, 19, '#ffe600', 236);
      if (FS.Forge && FS.Forge.look) label('SAY IT', 605);
    } else if (S.step === 1) {
      const n = left(d);
      line(ctx, 'POINTS LEFT', 690, 112, 24, '#ffffff', 220);
      line(ctx, String(n), 836, 112, 44, n ? '#ffb703' : '#6dfc9a', 90, { italic: true });
      if (L.isRookie(d)) line(ctx, FS.CareerRules.LOW + ' to ' + FS.CareerRules.HIGH + '  ·  only one ' + FS.CareerRules.HIGH, 1256, 112, 22, '#ffffff', 340, { align: 'right', font: SANS });
      else line(ctx, 'Power uses ' + L.powerPts(d.power), 1256, 112, 17, 'rgba(255,255,255,0.65)', 300, { align: 'right', font: SANS });
      L.STATS.forEach((s, i) => {
        line(ctx, STAT[s], 404, 166 + i * 56, 24, '#ffffff', 132, { align: 'left' });
        line(ctx, String(d.stats[s]), 1152, 166 + i * 56, 34, '#ffffff', 60);
      });
      line(ctx, 'ALWAYS GOOD AT:  ' + L.PERKS[d.perk].tip, 404, 502, 18, '#6dfc9a', 850, { align: 'left', font: SANS });
    } else if (S.step === 2) {
      if (S.tab === 'forge') forgeBg(ctx);
      else if (S.tab === 'mine') mineBg(ctx);
      else [['MOVE', 206], ['IT DOES', 288], ['SIZE', 344], ['THE CATCH', 426], ['NAME', 510], ['ICON', 567], ['COLOUR', 622]].forEach((r) => label(r[0], r[1]));
    } else if (S.step === STYLE) {
      FS.PersonaPick.draw(ctx, STYLE_AREA, styleAt(d));
    } else {
      const w = d.power;
      panel(ctx, 404, 96, 852, 204);
      R().emoji(ctx, w.icon, 478, 186, 84);
      line(ctx, w.name, 548, 134, 38, w.color, 680, { align: 'left', italic: true });
      para(ctx, L.describe(w), 548, 180, 22, '#ffffff', 660, 'left');
      const cost = L.isRookie(d) ? 'starts small in a Rookie career' : L.powerPts(w) + ' points';
      line(ctx, (w.shout ? 'He shouts “' + w.shout + '”  ·  ' : '') + cost + (w.by ? '  ·  invented by ' + w.by : ''), 548, 272, L.isRookie(d) ? 20 : 17, '#ffb703', 680, { align: 'left', font: SANS });
      panel(ctx, 404, 312, 852, 148);
      ratings(ctx, d, 830, 350, 160);
      line(ctx, 'ALWAYS: ' + L.PERKS[d.perk].name + '  ·  ' + L.PERKS[d.perk].tip, 830, 432, 19, '#6dfc9a', 800, { font: SANS });
      const where = L.isRookie(d) ? 'In quick matches and on the ladder, everybody gets the same points.' : 'Plays in Legends Draft, the boss ladder and practice.';
      line(ctx, !S.guest ? where : L.store.list.length < L.MAX ? 'He leads your career team, and goes on your shelf too.' : 'Your shelf is full, so he lives in your career team only.', 830, 672, L.isRookie(d) ? 20 : 19, 'rgba(255,255,255,0.7)', 800, { font: SANS });
    }
  }

  function forgeBg(ctx) {
    if (!L.store.forge) {
      panel(ctx, 404, 162, 852, 466);
      R().emoji(ctx, '🔒', 830, 236, 82);
      line(ctx, 'THE POWER FORGE IS CLOSED', 830, 322, 40, '#ffb703', 800, { italic: true });
      line(ctx, 'Open it and type any power you can dream up.', 830, 368, 22, '#ffffff', 800, { font: SANS });
      line(ctx, 'Win ' + L.NEED + ' in a row against the CPU (normal or hard),', 830, 428, 21, '#ffffff', 800, { font: SANS });
      line(ctx, 'or beat a boss.', 830, 458, 21, '#ffffff', 800, { font: SANS });
      progress(ctx, 650, 500, 360, 76);
      return;
    }
    const f = S.forge;
    line(ctx, 'Say it in your own words. Three versions come back.', 830, 170, 19, 'rgba(255,255,255,0.8)', 840, { font: SANS });
    if (f.wait) {
      ctx.save();
      ctx.translate(830, 400);
      ctx.rotate(Math.sin(S.t * 9) * 0.5);
      R().emoji(ctx, '⚒️', 0, 0, 120);
      ctx.restore();
      line(ctx, 'HAMMERING' + '.'.repeat(1 + (Math.floor(S.t * 3) % 3)), 830, 520, 40, '#ffb703', 500, { italic: true });
    } else if (!f.list) line(ctx, 'Or tap one of these:', 830, 290, 18, 'rgba(255,255,255,0.7)', 500, { font: SANS });
  }

  // ---------------------------------------------------------------- the others
  function rookieItems() {
    const full = L.store.list.length >= L.MAX;
    return [
      item('make', 340, 624, 360, 76, '✓ MAKE A ROOKIE', makeRookie, { fill: '#ffe600', fg: '#111111', size: 34, off: full, first: !full }),
      item('no', 730, 624, 210, 76, '◀ BACK', () => {
        sfx('back');
        go('home');
      }, { size: 30 }),
    ];
  }
  // Before and after, side by side. Nothing is made yet.
  function rookieBg(ctx) {
    const l = L.store.list[S.from];
    if (!l) return;
    const r = L.toRookie(l);
    line(ctx, l.n.toUpperCase() + ' AS A ROOKIE', 640, 50, 46, '#ffe600', 900, { italic: true });
    panel(ctx, 140, 90, 1000, 516);
    [[l, 'NOW', 280, 540], [r, 'AS A ROOKIE', 1000, 740]].forEach(([q, title, x, num]) => {
      line(ctx, title, x, 132, 32, '#ffffff', 260, { italic: true });
      line(ctx, 'OVERALL ' + L.star(q).ovr, x, 174, 26, '#ffb703', 260);
      person(ctx, q, x, 400, clear(q.look, 400, 2.5, ['idle'], 190), 'idle', S.t);
      L.STATS.forEach((s, i) => line(ctx, String(q.stats[s]), num, 140 + i * 46, 36, '#ffffff', 60));
    });
    L.STATS.forEach((s, i) => line(ctx, STAT[s], 640, 140 + i * 46, 22, 'rgba(255,255,255,0.75)', 140));
    line(ctx, 'A second Legend. The one you have stays exactly as he is.', 640, 440, 24, '#ffffff', 960, { font: SANS });
    line(ctx, 'Same looks and power. He starts small and grows in a Rookie career.', 640, 482, 24, '#ffffff', 960, { font: SANS });
    line(ctx, 'In quick matches and on the ladder, everybody gets the same points.', 640, 524, 22, 'rgba(255,255,255,0.8)', 960, { font: SANS });
    if (L.store.list.length >= L.MAX) line(ctx, 'Your shelf is full. Delete a Legend first, then come back.', 640, 574, 24, '#ffb703', 960, { font: SANS });
  }

  function offerItems() {
    if (S.view === 'broken') return [item('ok', 510, 500, 260, 70, 'OKAY', () => {
      sfx('ok');
      go('home');
    }, { fill: '#ffe600', fg: '#111111', size: 30 })];
    return [
      item('keep', 350, 628, 280, 76, '✓ KEEP', () => answer(true), { fill: '#ffe600', fg: '#111111', size: 36 }),
      item('no', 650, 628, 280, 76, 'NO THANKS', () => answer(false), { size: 28 }),
    ];
  }
  function offerBg(ctx) {
    if (S.view === 'broken') {
      panel(ctx, 290, 180, 700, 420);
      R().emoji(ctx, '🤕', 640, 270, 90);
      line(ctx, 'THAT LINK IS BROKEN', 640, 366, 44, '#ffe600', 640, { italic: true });
      line(ctx, 'Part of it may have been cut off. Ask your friend to send it again.', 640, 430, 20, '#ffffff', 640, { font: SANS });
      return;
    }
    const l = S.offer;
    const w = l.power;
    line(ctx, 'A LEGEND HAS ARRIVED!', 640, 50, 48, '#ffe600', 900, { italic: true });
    panel(ctx, 190, 90, 900, 520);
    line(ctx, l.n.toUpperCase(), 420, 134, 44, '#ffffff', 400, { italic: true });
    line(ctx, POS[l.pos][0] + '  ·  No. ' + l.num + '  ·  OVERALL ' + L.star(l).ovr + (L.isRookie(l) ? '  ·  ROOKIE' : ''), 420, 172, L.isRookie(l) ? 22 : 19, POS[l.pos][1], 440);
    person(ctx, l, 420, 570, clear(l.look, 570, 3.8, ['idle', 'cheer'], 188), Math.floor(S.t / 1.5) % 2 ? 'cheer' : 'idle', S.t);
    R().emoji(ctx, w.icon, 840, 170, 80);
    line(ctx, w.name, 840, 250, 36, w.color, 440, { italic: true });
    para(ctx, L.describe(w), 840, 296, 21, '#ffffff', 420);
    L.STATS.forEach((s, i) => {
      line(ctx, STAT[s], 690, 410 + i * 30, 19, 'rgba(255,255,255,0.7)', 200, { align: 'left' });
      line(ctx, String(l.stats[s]), 990, 410 + i * 30, 24, '#ffffff', 60, { align: 'right' });
    });
    line(ctx, 'ALWAYS: ' + L.PERKS[l.perk].name, 840, 574, 19, '#6dfc9a', 440, { font: SANS });
  }

  function quizItems() {
    const q = QUIZ[S.quiz.length];
    const out = q.a.map((a, i) => item('q' + i, 500, 250 + i * 92, 660, 76, a[0], () => {
      S.quiz.push(i);
      sfx('menu');
      S.focus = 'q0';
      if (S.quiz.length < QUIZ.length) return;
      const r = quiz(S.quiz);
      S.quiz = null;
      const rookie = L.isRookie(S.d);
      S.weights = rookie ? null : r.weights;
      S.d.perk = r.perk;
      S.d.stats = rookie ? shape(r.weights) : spread(r.weights, S.d.power);
      sfx('full');
      toast('Done! Fiddle with it if you like.');
    }, { size: 28, fill: '#3b3b60' }));
    out.push(item('qx', 690, 548, 280, 56, 'NEVER MIND', () => {
      S.quiz = null;
      sfx('back');
    }, { size: 20 }));
    return out;
  }
  function modalItems() {
    const m = S.modal;
    return m.buttons.map((b, i) => item('m' + i, 370 + i * 280, 420, 260, 74, b[0], () => {
      S.modal = null;
      S.focus = '';
      sfx('menu');
      b[2]();
    }, { fill: b[1], fg: b[1] === '#ffe600' ? '#111111' : '#ffffff', size: 28 }));
  }

  // What can be touched right now.
  function items() {
    if (S.modal) return modalItems();
    if (S.view === 'home') return homeItems();
    if (S.view === 'make') return S.quiz ? quizItems() : makeItems();
    if (S.view === 'rookie') return rookieItems();
    return offerItems();
  }

  W.draw = function (ctx) {
    backdrop(ctx);
    const modal = S.modal;
    const quizOn = S.quiz;
    // What is under a box that has come up is drawn, but dead.
    S.modal = null;
    S.quiz = null;
    if (S.view === 'home') homeBg(ctx);
    else if (S.view === 'make') makeBg(ctx);
    else if (S.view === 'rookie') rookieBg(ctx);
    else offerBg(ctx);
    let list = items();
    for (const b of list) paint(ctx, b);
    S.modal = modal;
    S.quiz = quizOn;
    if (quizOn && !modal) {
      box(ctx, 404, 96, 852, 608, '#10101f', 'rgba(255,255,255,0.14)', 2, 14); // hides the ratings
      line(ctx, 'QUESTION ' + (quizOn.length + 1) + ' OF ' + QUIZ.length, 830, 146, 22, '#c79bff', 600);
      line(ctx, QUIZ[quizOn.length].q, 830, 200, 36, '#ffffff', 800, { italic: true });
    }
    if (modal) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(0, 0, FS.W, FS.H);
      box(ctx, 320, 190, 640, 340, '#1b1b30', '#ffe600', 4, 18);
      line(ctx, modal.title, 640, 260, 40, '#ffe600', 590, { italic: true });
      para(ctx, modal.text, 640, 320, 22, '#ffffff', 540);
    }
    if (modal || quizOn) {
      list = items();
      for (const b of list) paint(ctx, b);
    }
    if (S.keys && !touch()) {
      const f = focused(list);
      if (f) {
        R().rr(ctx, f.x - 5, f.y - 5, f.w + 10, f.h + 10, 15);
        ctx.strokeStyle = Math.floor(S.t * 5) % 2 ? '#ffffff' : '#19e6ff';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    }
    const age = S.t - S.toastAt;
    if (age < 2.6) {
      ctx.globalAlpha = Math.min(1, (2.6 - age) * 2.5);
      ctx.font = '20px ' + SANS;
      // In the creator: along the bottom beside NEXT, or over the step buttons on the forge.
      const make = S.view === 'make';
      const w = Math.min(make ? 624 : 820, ctx.measureText(S.toast).width + 60);
      const x = make ? 716 : 640;
      const y = make ? (S.step === 2 && S.tab === 'forge' ? 26 : 652) : S.view === 'home' && L.store.list.length ? 640 : 570;
      box(ctx, x - w / 2, y, w, 46, '#ffffff', '#111111', 3, 23);
      line(ctx, S.toast, x, y + 24, 20, '#111111', w - 30, { font: SANS });
      ctx.globalAlpha = 1;
    }
  };

  // ---------------------------------------------------------------- input
  function focused(list) {
    return list.find((b) => b.id === S.focus) || list.find((b) => b.first) || list.find((b) => b.id !== 'back' && b.id !== 'out') || list[0];
  }
  const under = (x, y) => {
    const list = items();
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  };
  let armed = ''; // the share button a press started on
  W.tap = function (x, y) {
    S.keys = false;
    blur();
    const b = under(x, y);
    armed = b && b.share ? b.id : '';
    if (!b || b.field || b.share || !b.act) return;
    if (S.modal && S.t - S.modal.at < 0.25) return;
    S.focus = b.id;
    b.act(x);
  };
  // Sharing needs a real click: a touch only counts once the finger lifts.
  W.click = function (x, y) {
    const b = under(x, y);
    if (b && b.share && b.id === armed) b.act();
    armed = '';
  };

  // The nearest item in that direction, counting sideways distance double.
  function toward(list, from, dx, dy) {
    let best = null;
    let score = 1e9;
    for (const b of list) {
      if (b === from) continue;
      // Gaps between the boxes, so long buttons are as near as their edge.
      const ox = b.x + b.w / 2 - (from.x + from.w / 2);
      const oy = b.y + b.h / 2 - (from.y + from.h / 2);
      if (ox * dx + oy * dy <= 4) continue;
      const gx = Math.max(0, b.x - (from.x + from.w), from.x - (b.x + b.w));
      const gy = Math.max(0, b.y - (from.y + from.h), from.y - (b.y + b.h));
      const along = dx ? gx : gy;
      const off = dx ? gy : gx;
      if (dx ? gy > 0 && along < off : false) continue;
      const s = along + off * 2 + Math.abs(dx ? oy : ox) * 0.2 + Math.abs(dx ? ox : oy) * 0.05;
      if (s < score) {
        score = s;
        best = b;
      }
    }
    return best;
  }

  W.walk = { items, toward, focused }; // for the screen checks
  W.step = function (M, dt) {
    S.t += dt;
    if (S.waiting && S.offer && L.store.list.length < L.MAX) {
      S.waiting = false;
      answer(true);
    }
    if (M.back) {
      S.keys = true;
      if (S.modal) {
        S.modal = null;
        S.focus = '';
        sfx('back');
      } else if (S.quiz) {
        S.quiz = null;
        sfx('back');
      } else if (S.view === 'home') {
        sfx('back');
        App.toTitle();
      } else if (S.view === 'rookie') {
        sfx('back');
        go('home');
      } else if (S.view === 'offer') answer(false);
      else if (S.view === 'broken') go('home');
      else if (S.step) {
        sfx('back');
        step(beside(-1));
      } else leaveMake();
      return;
    }
    const dx = M.right ? 1 : M.left ? -1 : 0;
    const dy = M.down ? 1 : M.up ? -1 : 0;
    if (!dx && !dy && !M.ok) return;
    const list = items();
    let f = focused(list);
    const first = !S.keys;
    S.keys = true;
    if (!f) return;
    S.focus = f.id;
    if (M.ok) {
      if (S.t - S.openedAt < 0.25) return;
      if (f.field) return focus(f.field.key);
      if (f.act) f.act();
      return;
    }
    if (first) return; // the first arrow only shows where you are
    if (dx && f.adjust) return f.adjust(dx);
    const to = toward(list, f, dx, dy);
    if (to) {
      S.focus = to.id;
      sfx('menu');
    }
  };

  // ---------------------------------------------------------------- typing
  // Real inputs laid over the canvas, so a phone brings up its own keyboard.
  const inputs = {};
  let canvas = null;
  function input(key) {
    if (inputs[key]) return inputs[key];
    const el = document.createElement('input');
    el.className = 'lgfield';
    el.type = 'text';
    el.autocomplete = 'off';
    el.spellcheck = false;
    el.setAttribute('autocorrect', 'off');
    el.setAttribute('enterkeyhint', key === 'name' || key === 'num' ? 'done' : 'go');
    el.style.display = 'none';
    const o = (inputs[key] = { el, f: null, before: '' });
    el.addEventListener('focus', () => {
      o.before = el.value;
      S.focus = key === 'forge' ? 'words' : key;
      FS.Input.menu.ok = false;
      place(); // on a phone it jumps to the top, clear of the keyboard
    });
    el.addEventListener('input', () => {
      if (o.f.numeric) el.value = el.value.replace(/\D/g, '').slice(0, 2);
      o.f.set(el.value);
    });
    el.addEventListener('blur', () => {
      if (o.f && o.f.check) o.f.check(el.value);
      if (o.f) el.value = o.f.get();
      place();
    });
    // Typing must not move players, mute the game or leave the screen.
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        el.value = o.before;
        o.f.set(o.before);
        el.blur();
      } else if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        const go2 = o.f.enter;
        o.f.set(el.value);
        el.blur();
        if (go2) go2();
      }
    });
    document.body.appendChild(el);
    return o;
  }
  function focus(key) {
    if (inputs[key]) inputs[key].el.focus();
  }
  function blur() {
    const a = typeof document !== 'undefined' && document.activeElement;
    if (a && a.classList && a.classList.contains('lgfield')) a.blur();
  }
  // Puts every input where its box is on the canvas, and hides the rest.
  // The end of a tap on the canvas must not land in a typing box that has just
  // appeared under the finger, so the boxes ignore it until a moment after.
  let held = false;
  let freeAt = 0;
  window.addEventListener('pointerdown', (e) => {
    if (e.target === canvas) held = true;
  }, true);
  for (const k of ['pointerup', 'pointercancel']) {
    window.addEventListener(k, () => {
      if (held) freeAt = performance.now() + 300;
      held = false;
    }, true);
  }
  function place() {
    const list = App.state === 'legends' && !S.modal && !S.quiz ? items() : [];
    const r = canvas.getBoundingClientRect();
    const k = r.width / FS.W;
    const seen = {};
    for (const b of list) {
      if (!b.field) continue;
      const f = b.field;
      const o = input(f.key);
      const el = o.el;
      o.f = f;
      seen[f.key] = true;
      el.maxLength = f.max;
      el.placeholder = f.hint || '';
      el.inputMode = f.numeric ? 'numeric' : 'text';
      const on = document.activeElement === el;
      if (!on && el.value !== f.get()) el.value = f.get();
      let st;
      if (on && touch()) {
        const v = window.visualViewport;
        st = 'left:4%;width:92%;top:' + ((v ? v.offsetTop : 0) + 6) + 'px;height:48px;font-size:20px;z-index:8';
      } else {
        st = 'left:' + (r.left + (b.x + 4) * k) + 'px;top:' + (r.top + (b.y + 4) * k) + 'px;width:' + (b.w - 8) * k + 'px;height:' + (b.h - 8) * k + 'px;font-size:' + Math.max(12, 26 * k) + 'px';
      }
      if (!on && (held || performance.now() < freeAt)) st += ';pointer-events:none';
      if (on && touch()) el.classList.add('up');
      else el.classList.remove('up');
      if (o.st !== st) el.style.cssText = o.st = st;
    }
    for (const key in inputs) {
      const o = inputs[key];
      if (seen[key] || !o.st) continue;
      if (document.activeElement === o.el) o.el.blur();
      o.el.style.cssText = 'display:none';
      o.st = '';
    }
  }
  W.sync = () => place();

  // ---------------------------------------------------------------- full time
  const RES = { show: [360, 560, 280, 74], later: [660, 560, 260, 74] };
  let choice = 0;
  const celebrating = () => !!W.note && !W.note.seen && W.note.news.includes('forge');
  function closeNews(show) {
    W.note.seen = true;
    sfx('ok');
    if (!show) return;
    const l = L.current();
    App.toTitle();
    App.state = 'legends';
    edit(l ? L.store.cur : -1, null, 2);
    S.tab = 'forge';
  }
  W.drawResult = function (ctx) {
    const n = W.note;
    if (!n) return;
    const rr = (b) => ({ x: b[0], y: b[1], w: b[2], h: b[3] });
    if (celebrating()) {
      const t = App.t;
      ctx.fillStyle = 'rgba(12,6,4,0.97)';
      ctx.fillRect(0, 0, FS.W, FS.H);
      for (let i = 0; i < 90; i++) {
        const x = (i * 137.5) % FS.W;
        const y = ((i * 89 + t * (90 + (i % 7) * 30)) % 800) - 40;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 3 + i);
        ctx.fillStyle = L.COLORS[i % L.COLORS.length];
        ctx.fillRect(-7, -3.5, 14, 7);
        ctx.restore();
      }
      const pop = FS.easeOutBack(Math.min(1, t / 0.6));
      ctx.save();
      ctx.translate(640, 190);
      ctx.scale(pop, pop);
      R().emoji(ctx, '⚒️', 0, 0, 170);
      ctx.restore();
      line(ctx, 'THE POWER FORGE IS OPEN!', 640, 356, 68, '#ffb703', 1100, { italic: true, stroke: '#111111', lw: 10 });
      line(ctx, 'Type any power you like and give it to your Legend.', 640, 432, 27, '#ffffff', 900, { font: SANS });
      line(ctx, n.boss ? 'You beat a boss.' : L.NEED + ' wins in a row. Unstoppable.', 640, 478, 22, 'rgba(255,255,255,0.75)', 900, { font: SANS });
      paint(ctx, item('show', 0, 0, 0, 0, 'SHOW ME', null, Object.assign(rr(RES.show), { sel: !touch() && choice === 0, fill: '#ffe600', fg: '#111111', size: 32 })));
      paint(ctx, item('later', 0, 0, 0, 0, n.boss ? 'MY PRIZES' : 'LATER', null, Object.assign(rr(RES.later), { sel: !touch() && choice === 1, size: 30 })));
      return;
    }
    if (n.forge) {
      if (n.streak < 2) return;
    } else if (L.soft(n.diff) && !n.boss) {
      if (!n.won) return;
    }
    const easy = !n.forge && L.soft(n.diff) && !n.boss;
    box(ctx, 1040, 28, 224, 122, '#2a1a0c', '#ffb703', 3, 14);
    if (easy) {
      line(ctx, n.diff.toUpperCase() + ' WIN', 1152, 66, 28, '#ffffff', 200);
      para(ctx, 'Runs only count on normal and hard', 1152, 100, 15, '#ffffff', 190);
      return;
    }
    line(ctx, n.streak ? '🔥 ' + n.streak + ' IN A ROW' : 'RUN OVER', 1152, 68, 32, '#ffb703', 204, { italic: true });
    const more = L.NEED - n.streak;
    if (!n.forge) para(ctx, n.streak ? more + ' more win' + (more === 1 ? '' : 's') + ' opens the forge' : L.NEED + ' wins in a row opens the forge', 1152, 104, 16, '#ffffff', 190);
    else line(ctx, 'Keep it going!', 1152, 112, 18, '#ffffff', 200, { font: SANS });
  };
  // True when the celebration took the tap or the keys.
  W.tapResult = function (x, y) {
    if (!celebrating()) return false;
    const hit = (b) => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3];
    if (App.t > 1 && hit(RES.show)) closeNews(true);
    else if (App.t > 1 && hit(RES.later)) closeNews(false);
    return true;
  };
  W.stepResult = function (M) {
    if (!celebrating()) return false;
    if (M.left || M.right) {
      choice = 1 - choice;
      sfx('menu');
    }
    if (App.t > 1 && (M.ok || M.back)) closeNews(M.ok && choice === 0);
    return true;
  };

  W.init = function (app) {
    App = app;
    canvas = document.getElementById('game');
    const css = document.createElement('style');
    css.textContent =
      '.lgfield{position:fixed;left:0;top:0;box-sizing:border-box;margin:0;padding:0 10px;border:0;border-radius:6px;outline:none;background:transparent;color:#111;' +
      'font-family:Arial,sans-serif;font-weight:bold;-webkit-user-select:text;user-select:text;touch-action:manipulation;z-index:5}' +
      '.lgfield:focus{background:#fff;box-shadow:0 0 0 3px #19e6ff}' +
      '.lgfield.up{box-shadow:0 0 0 4px #ffe600,0 8px 30px rgba(0,0,0,.7)}';
    document.head.appendChild(css);
    window.addEventListener('hashchange', readHash);
    readHash();
  };
})();
