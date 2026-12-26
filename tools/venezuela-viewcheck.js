'use strict';
// Headless check of the Venezuela screens, HUD and courts (js/chapters/venezuela-view.js,
// -art.js, -hud.js, -courts.js) with the sample data in tools/venezuela-fixture.js.
//   node tools/venezuela-viewcheck.js                     the checks, no screen
//   node tools/venezuela-viewcheck.js --gallery <folder>  real pictures of everything in headless
//        Chrome, several at a time, with words measured on a real canvas and the frame cost
// Development only.
const path = require('path');
const { load, ok, same, section, done } = require('./venezuela-load.js');

// ----------------------------------------------------------------- real pictures
// Runs in the page: every line of words of the screen on show, with its place.
const MEASURE = `(() => {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
  const g = c.getContext('2d');
  const words = [];
  const real = g.fillText.bind(g);
  g.fillText = (s, x, y) => {
    const m = g.measureText(s), t = g.getTransform();
    const size = Number(/([0-9.]+)px/.exec(g.font)[1]);
    const left = x - (g.textAlign === 'center' ? m.width / 2 : g.textAlign === 'right' ? m.width : 0);
    const a = t.transformPoint({ x: left, y }), b = t.transformPoint({ x: left + m.width, y });
    words.push({ s: String(s), l: Math.min(a.x, b.x), r: Math.max(a.x, b.x), y: (a.y + b.y) / 2, size: size * Math.hypot(t.c, t.d), alpha: g.globalAlpha });
    real(s, x, y);
  };
  FS.VenezuelaView.draw(g);
  const bad = [];
  const seen = words.filter((w) => w.alpha > 0.5 && /[A-Za-z]{2}/.test(w.s));
  for (const w of seen) {
    if (w.l < -1 || w.r > 1281 || w.y < 0 || w.y > 720) bad.push('off the screen: ' + w.s);
    if (w.size < 14.5) bad.push('under 15 px: ' + w.s + ' ' + w.size.toFixed(1));
  }
  for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) {
    const a = seen[i], b = seen[j];
    if (a.s === b.s && Math.abs(a.l - b.l) < 3) continue;
    const dx = Math.min(a.r, b.r) - Math.max(a.l, b.l), dy = (a.size + b.size) * 0.42 - Math.abs(a.y - b.y);
    if (dx > 3 && dy > 3) bad.push('words on words: "' + a.s + '" and "' + b.s + '"');
  }
  for (const it of FS.VenezuelaView.items()) {
    for (const w of seen) {
      const mid = (w.l + w.r) / 2;
      if (it.label === w.s && mid > it.x && mid < it.x + it.w && w.y > it.y && w.y < it.y + it.h && (w.l < it.x || w.r > it.x + it.w)) bad.push('label wider than its button: ' + w.s);
    }
  }
  return bad;
})()`;

// Long names and a crew of eighteen letters, on the view model of the page.
const LONG = `(() => {
  const fx = window.VenezuelaHost.fx;
  const vm = fx.vm(NAME, 'mine', {});
  const W = 'Wwwwwwwwwwww', CREW = 'Los Wwwwwwwwwwwwww';
  vm.you.team.forEach((f) => (f.n = W)); vm.you.captain.n = W; vm.rival.captain.n = W; vm.rival.origin.name = CREW;
  vm.you.origin.crew = CREW;
  vm.events.forEach((e) => { e.foe.name = e.foe.name === 'Valeria Rojas' ? e.foe.name : CREW; e.foe.team.forEach((f) => (f.n = W)); });
  if (vm.champion) vm.champion.photo.scorer = W;
  vm.career = { packs: 3, training: 2, challenge: { kind: 'x', title: 'Again' }, next: { id: 'x', place: 'Barcelona' } };
  FS.VenezuelaView.open(SCREEN, vm, SCREEN === 'paper' ? { outcome: fx.outcome('salto', true) } : { e: 'derbi' });
  return 1;
})()`;

// Plays the match on by itself and stops it at the moment asked for.
const FREEZE = `(async () => {
  for (let n = 0; n < 200 && !(FS.App.match && FS.App.match.phase === 'play'); n++) await new Promise((r) => setTimeout(r, 50));
  const m = FS.App.match, u = m.update;
  for (let i = 0; i < 20000 && !m.done; i++) {
    u.call(m, 1 / 60);
    const v = m.ven;
    if (m.phase === 'play' && !m.fight && v && (WHEN)) { m.update = () => {}; return 1; }
  }
  return 0;
})()`;

async function gallery(folder) {
  const { browser, wait } = require('./venezuela-shot.js');
  const b = await browser();
  const out = (n) => path.resolve(folder, n + '.png');
  const shots = [];
  const screen = (name, show, o) => shots.push(Object.assign({ name, q: '?show=' + show }, o));
  screen('map-new', 'map:new');
  screen('map-post', 'map:post');
  screen('map-foto', 'map:foto');
  screen('map-derbi', 'map:derbi');
  screen('map-pase', 'map:pase');
  screen('map-salto', 'map:salto');
  screen('map-cleared', 'map:cleared');
  screen('map-half', 'map:half');
  screen('post', 'post:post');
  screen('post-half', 'post:half');
  for (const e of ['viento', 'rayo', 'cabina']) screen('reveal-' + e, 'reveal:derbi&skip=' + e);
  screen('event-patio', 'event:new');
  screen('event-derbi', 'event:derbi');
  screen('event-cabina', 'event:post::cabina');
  screen('event-rayo', 'event:post::rayo');
  screen('event-viento', 'event:post::viento');
  screen('event-viento-taken', 'event:derbi::viento');
  screen('event-foto', 'event:foto::foto');
  screen('event-pase', 'event:pase::pase');
  screen('paper-foto', 'paper:foto::foto', { secs: 3 });
  screen('paper-pase', 'paper:pase::pase', { secs: 3 });
  screen('paper-viento', 'paper:viento::viento', { secs: 3 });
  screen('map-all', 'map:all');
  screen('paper-cabina', 'paper:cabina::cabina', { secs: 3 });
  screen('paper-rayo-lost', 'paper:rayo::rayo&lost', { secs: 3 });
  screen('event-salto-retry', 'event:retry');
  screen('paper-patio', 'paper:patio::patio', { secs: 3 });
  screen('paper-derbi-lost', 'paper:derbi::derbi&lost', { secs: 3 });
  screen('paper-salto', 'paper:salto::salto', { secs: 3 });
  screen('champion-photo', 'champion:cleared');
  screen('champion-back', 'champion:cleared', { js: 'setTimeout(()=>FS.VenezuelaView.tap(640,660),600)' });
  screen('fulltime-box', 'map:derbi', { js: "FS.Road.draw=(c)=>{FS.VenezuelaView.draw(c);FS.VenezuelaView.drawResult(c,3,window.VenezuelaHost.fx.outcome('salto',true))}" });
  for (const [s, n] of [['map', 'derbi'], ['map', 'pase'], ['map', 'cleared'], ['event', 'derbi'], ['paper', 'salto'], ['reveal', 'derbi'], ['champion', 'cleared'], ['post', 'post']]) {
    screen('long-' + s + '-' + n, s + ':' + n, { js: LONG.replace('NAME', "'" + n + "'").replace(/SCREEN/g, "'" + s + "'"), secs: 2.5 });
  }
  for (const s of ['map-derbi:map:derbi', 'post:post:post', 'event-salto:event:salto', 'paper-patio:paper:patio::patio']) {
    const i = s.indexOf(':');
    screen('phone-' + s.slice(0, i), s.slice(i + 1), { phone: true, secs: 3 });
  }
  for (const [name, q] of [['court-ccs', 'patio'], ['court-mer', 'cabina'], ['court-mar', 'rayo'], ['court-yaq', 'viento'], ['court-azo', 'foto'], ['court-can', 'pase'], ['court-ccn', 'derbi:viento'], ['court-sal', 'salto']]) {
    shots.push({ name, q: '?match=' + q + '&auto', secs: 5 });
    shots.push({ name: 'phone-' + name, q: '?match=' + q, secs: 5, phone: true });
  }
  for (const [name, e, when] of [
    ['foto-pose', 'foto', "v.photo && v.photo.phase === 'pose' && v.photo.t > 0.6"],
    ['foto-look', 'foto', "v.photo && v.photo.phase === 'look' && v.photo.show && v.photo.t < 2.6"],
    ['pase-lure', 'pase', "v.mark && v.mark.phase === 'lure' && v.mark.t > 0.25 && v.arrow"],
    ['pase-open', 'pase', "v.mark && v.mark.phase === 'open' && v.mark.t > 0.3"],
  ]) shots.push({ name, q: '?match=' + e + '&auto', js: FREEZE.replace('WHEN', when), secs: 0.5 });
  const problems = [];
  const todo = shots.slice();
  // Chrome does not always answer (a page that closes under its own reply): never wait for ever.
  const within = (secs, what, job) => {
    let timer;
    const late = new Promise((go, no) => (timer = setTimeout(() => no(new Error('no answer: ' + what)), secs * 1000)));
    return Promise.race([job, late]).finally(() => clearTimeout(timer));
  };
  const work = async () => {
    for (let s = todo.shift(); s; s = todo.shift()) {
      try {
        const p = await within(40, 'open', b.page(s.q, s.phone ? { w: 844, h: 390, scale: 2, phone: true } : {}));
        if (s.js && (await within(20, 'script', p.run(s.js))) === 0) problems.push(s.name + ': the moment never came');
        await wait(s.secs || 2);
        await within(20, 'picture', p.shot(out(s.name)));
        if (s.q.startsWith('?show') && !s.name.startsWith('fulltime')) for (const bad of await within(20, 'measure', p.run(MEASURE))) problems.push(s.name + ': ' + bad);
        for (const e of p.errors) problems.push(s.name + ': ' + e);
        await within(2, 'close', p.close()).catch(() => {});
      } catch (e) {
        problems.push(s.name + ': ' + e.message);
      }
    }
  };
  await Promise.all(Array.from({ length: 12 }, work));
  // What a frame of ours costs, drawn for real (a pixel is read back so that it is done).
  const p = await within(40, 'open', b.page('?match=salto'));
  const cost = await within(60, 'cost', p.run(`(async () => {
    const m = FS.App.match, H = FS.VenezuelaHud, C = FS.VenezuelaCourts;
    const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    const g = c.getContext('2d');
    const time = (f) => { f(); g.getImageData(0, 0, 1, 1); const a = performance.now(); for (let i = 0; i < 120; i++) { m.time += 1 / 60; f(); } g.getImageData(0, 0, 1, 1); return +((performance.now() - a) / 120).toFixed(3); };
    const p = m.players, out = {};
    for (const k of ['ccs', 'ccn', 'mer', 'mar', 'yaq', 'azo', 'can', 'sal']) out['live ' + k] = time(() => C.live(g, { venueKey: k, time: m.time }));
    m.ven = { kind: 'salto', stars: [], got: {}, arrow: { p: p[1] }, press: { phase: 'on', marks: 3, t: 0.4, of: 1, on: [p[5], p[6]], r: 115 },
      lane: { side: 'far', x0: 360, x1: 940, y0: 10, y1: 150, t: 1, of: 4, stage: 'wide' }, seq: { n: 2, next: p[6], ring: 0.6, shot: { p: p[5], x0: 560, y0: 330, x1: 20, y1: 290, k: 0.5 }, gap: { x0: 500, x1: 1000, y0: 330, y1: 540, t: 1, of: 3 } },
      photo: { phase: 'pose', p: p[5], t: 0.8, of: 1.6, show: false, x0: 400, y0: 200, x1: 0, y1: 260, half: 24 }, mark: { p: p[2], scored: true, phase: 'lure', by: [p[5], p[6]], t: 1, of: 4 },
      call: { txt: '¡PÁSALA!', sub: 'Find the free one before they arrive', kind: 'warn', t: 1, of: 2.5 }, goal: { id: 'win', text: 'Win the match', got: false } };
    const own = m.venueKey;
    m.venueKey = 'none';
    out['hud, everything at once'] = time(() => { H.under(g, m); H.over(g, m); H.hud(g, m); });
    m.venueKey = own;
    return out;
  })()`)).catch((e) => e.message);
  await b.close();
  console.log(shots.length + ' pictures in ' + path.resolve(folder));
  console.log('milliseconds a frame: ' + JSON.stringify(cost));
  console.log(problems.length ? problems.join('\n') : 'no errors, no words off the screen, under 15 px or on each other');
  if (problems.length) process.exitCode = 1;
}

if (process.argv[2] === '--gallery') {
  gallery(process.argv[3] || '.').catch((e) => {
    console.error(e);
    process.exit(1);
  });
} else checks();

// ----------------------------------------------------------------- the checks
function checks() {
  const w = load({ register: false });
  const FS = w.FS;
  const V = FS.VenezuelaView;
  const H = FS.VenezuelaHud;
  const Courts = FS.VenezuelaCourts;
  const fx = w.fx;
  const SAMPLES = ['new', 'post', 'half', 'foto', 'derbi', 'pase', 'retry', 'salto', 'cleared', 'all'];
  const HOMES = fx.HOMES.concat('mine');
  const clone = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));

  // A canvas that takes notes.
  function paper() {
    let st = { x: 0, y: 0, sx: 1, sy: 1, font: '10px x', align: 'left' };
    const stack = [];
    const nan = [];
    const words = [];
    const px = () => Number(/(\d+(\.\d+)?)px/.exec(st.font)[1]);
    const gradient = { addColorStop() {} };
    const o = {
      nan,
      words,
      save: () => stack.push(Object.assign({}, st)),
      restore: () => (st = stack.pop() || st),
      set font(v) {
        st.font = v;
      },
      get font() {
        return st.font;
      },
      measureText: (s) => ({ width: Array.from(String(s)).length * px() * 0.55 }),
      fillText: (s, x, y) => {
        if (!Number.isFinite(x + y)) nan.push('text ' + s);
        words.push(String(s));
      },
      createLinearGradient: () => gradient,
      createRadialGradient: () => gradient,
      getTransform: () => null,
    };
    const fns = {};
    return new Proxy(o, {
      get: (t, k) => {
        if (k in t) return Reflect.get(t, k);
        return (fns[k] =
          fns[k] ||
          ((...a) => {
            if (a.some((n) => typeof n === 'number' && !Number.isFinite(n))) nan.push(String(k));
          }));
      },
      set: (t, k, v) => {
        Reflect.set(t, k, v);
        return true;
      },
    });
  }

  let sent = [];
  V.on = (a) => sent.push(clone(a));
  const said = () => {
    const a = sent;
    sent = [];
    return a;
  };
  const IDLE = { up: false, down: false, left: false, right: false, ok: false, back: false };
  const press = (k) => V.step(Object.assign({}, IDLE, { [k]: true }), 1 / 120);
  const wait = (sec) => V.step(IDLE, sec === undefined ? 2 : sec);
  const at = (id) => V.items().find((b) => b.id === id);
  const focus = () => V.items().find((b) => b.on);
  const tap = (id) => {
    const b = at(id);
    if (ok(b, V.screen + ': no item ' + id + ' among ' + V.items().map((i) => i.id).join(' '))) V.tap(b.x + b.w / 2, b.y + b.h / 2);
  };
  function open(screen, vm, extra) {
    V.open(screen, vm, extra);
    wait();
    said();
  }

  const ACTIONS = ['play', 'map', 'open', 'next', 'crew', 'packs', 'train', 'rivalry', 'back', 'travel', 'post', 'champion'];
  const waiting = { packs: 2, training: 1, challenge: { kind: 'x', title: 'Again' }, next: { id: 'bue', place: 'Buenos Aires' } };

  // Every item on the screen, big enough, apart, reachable, and saying something known.
  function screenOk(label, screen, vm, extra) {
    const setup = () => {
      open(screen, vm, extra);
    };
    setup();
    const c = paper();
    let threw = null;
    try {
      V.draw(c);
    } catch (e) {
      threw = e;
    }
    if (!ok(!threw, label + ': draws ' + (threw && threw.stack))) return;
    ok(!c.nan.length, label + ': no NaN ' + c.nan.slice(0, 3));
    ok(!c.words.some((s) => /undefined|NaN|\[object|null/.test(s)), label + ': no broken words ' + c.words.filter((s) => /undefined|NaN|\[object|null/.test(s)));
    const items = V.items();
    ok(items.length > 0, label + ': something to press');
    ok(items.filter((b) => b.on).length === 1, label + ': one item in focus');
    for (const b of items) {
      ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1280 && b.y + b.h <= 720, label + ': ' + b.id + ' on the screen');
      ok((b.h * 390) / 720 >= 44, label + ': ' + b.id + ' is 44 px on a phone (' + b.h + ')');
    }
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, label + ': ' + a.id + ' and ' + b.id + ' apart');
      }
    }
    // arrows reach all of them
    const seen = {};
    const queue = [[]];
    while (queue.length) {
      const keys = queue.shift();
      setup();
      V.tap(-9, -9);
      press('right');
      keys.forEach(press);
      const f = focus();
      if (!f || seen[f.id]) continue;
      seen[f.id] = true;
      for (const k of ['up', 'down', 'left', 'right']) queue.push(keys.concat(k));
    }
    const missed = items.filter((b) => !seen[b.id]).map((b) => b.id);
    ok(!missed.length, label + ': arrows reach everything, not ' + missed);
    for (const b of items) {
      setup();
      tap(b.id);
      const got = said();
      ok(got.length <= 1, label + ': ' + b.id + ' says one thing at most');
      for (const a of got) ok(ACTIONS.includes(a.a), label + ': ' + b.id + ' says something known ' + JSON.stringify(a));
      if (got.length) {
        tap(b.id);
        press('ok');
        ok(!said().length, label + ': ' + b.id + ' is not said twice');
      }
    }
  }

  section('every screen, sample and home');
  for (const home of HOMES) {
    for (const name of SAMPLES) {
      for (const skip of fx.TOWNS) {
        const vm = fx.vm(name, home, { skip });
        const label = name + '/' + home + '/' + skip;
        screenOk(label + ' map', 'map', vm);
        if (['post', 'half', 'foto', 'derbi'].includes(name)) screenOk(label + ' post', 'post', vm);
        if (name === 'derbi') screenOk(label + ' reveal', 'reveal', vm);
        for (const e of fx.IDS) screenOk(label + ' event ' + e, 'event', vm, { e });
        if (name === 'cleared' || name === 'all') screenOk(label + ' champion', 'champion', vm);
      }
    }
    for (const e of fx.IDS) {
      for (const won of [true, false]) screenOk(home + ' paper ' + e + (won ? ' won' : ' lost'), 'paper', fx.vm('cleared', home), { outcome: fx.outcome(e, won, home) });
    }
  }

  section('what waits in the career, long names, thin data');
  for (const name of SAMPLES) {
    const vm = fx.vm(name, 'mine', { custom: true });
    vm.career = clone(waiting);
    screenOk(name + ' map, all waiting', 'map', vm);
    const long = fx.vm(name, 'mine');
    const W = 'Wwwwwwwwwwww';
    long.you.captain.n = long.rival.captain.n = W;
    long.you.team.forEach((f) => (f.n = W));
    long.rival.origin.name = 'Los Wwwwwwwwwwwwww';
    for (const s of ['map', 'event']) screenOk(name + ' ' + s + ' long names', s, long);
    const thin = fx.vm(name, 'barcelona');
    thin.talk = thin.posts = thin.stickers = thin.trophies = [];
    thin.letter = thin.champion = null;
    for (const s of ['map', 'post', 'reveal', 'event', 'champion']) screenOk(name + ' ' + s + ' thin', s, thin);
  }
  screenOk('paper with nothing in it', 'paper', fx.vm('new'), {});
  const full = fx.outcome('salto', true);
  full.rewards = Array.from({ length: 7 }, (q, i) => ({ icon: '🎁', name: 'Prize number ' + i }));
  screenOk('paper with seven prizes', 'paper', fx.vm('cleared'), { outcome: full });
  {
    open('paper', fx.vm('cleared'), { outcome: full });
    const c = paper();
    V.draw(c);
    ok(full.rewards.every((r) => c.words.includes(r.name.toUpperCase())), 'every prize is on the paper');
  }
  for (const e of fx.IDS) {
    for (const won of [true, false]) {
      for (const t of [0, 0.5, 5]) {
        const c = paper();
        V.drawResult(c, t, fx.outcome(e, won));
        ok(!c.nan.length && c.words.length > 3, 'full-time box ' + e + ' ' + won + ' at ' + t);
      }
    }
  }

  section('ENTER alone goes to the end, ESC goes back');
  const enter = (screen, vm, extra) => {
    open(screen, vm, extra);
    press('ok');
    return said();
  };
  same(enter('map', fx.vm('new')), [{ a: 'open', e: 'patio' }], 'map: ENTER opens the next match');
  same(enter('event', fx.vm('new'), { e: 'patio' }), [{ a: 'play', e: 'patio', leg: '' }], 'event: ENTER plays it');
  same(enter('paper', fx.vm('post'), { outcome: fx.outcome('patio', true) }), [{ a: 'next' }], 'paper: ENTER goes on');
  same(enter('map', fx.vm('post')), [{ a: 'post' }], 'map: ENTER goes to the postcards');
  same(enter('post', fx.vm('post')), [{ a: 'open', e: 'cabina' }], 'post: ENTER goes where the card in hand says');
  open('post', fx.vm('post'));
  tap('card:rayo');
  ok(!said().length, 'post: a card is only taken in hand');
  wait();
  ok(focus().id === 'take', 'post: then the button leads on');
  press('ok');
  same(said(), [{ a: 'open', e: 'rayo' }], 'post: and goes there');
  open('post', fx.vm('half'));
  tap('card:cabina');
  wait();
  ok(!said().length && focus().id !== 'take', 'post: a town you have been to is not picked up again');
  same(enter('post', fx.vm('half')), [{ a: 'open', e: 'rayo' }], 'post: the second trip starts from the first card left');
  same(enter('post', fx.vm('foto')), [{ a: 'map' }], 'post: once chosen it only leads back');
  same(enter('map', fx.vm('foto')), [{ a: 'open', e: 'foto' }], 'map: ENTER opens the rooftop');
  same(enter('event', fx.vm('foto'), { e: 'foto' }), [{ a: 'play', e: 'foto', leg: '' }], 'event: ENTER plays the rooftop');
  same(enter('map', fx.vm('pase')), [{ a: 'open', e: 'pase' }], 'map: ENTER opens the river');
  same(enter('event', fx.vm('pase'), { e: 'pase' }), [{ a: 'play', e: 'pase', leg: '' }], 'event: ENTER plays the river');
  same(enter('reveal', fx.vm('derbi')), [{ a: 'open', e: 'derbi' }], 'reveal: ENTER leads to the derby');
  same(enter('map', fx.vm('derbi')), [{ a: 'open', e: 'derbi' }], 'map: ENTER opens the derby');
  same(enter('event', fx.vm('salto'), { e: 'salto' }), [{ a: 'play', e: 'salto', leg: '' }], 'event: ENTER plays the final');
  same(enter('event', fx.vm('salto'), { e: 'patio' }), [{ a: 'map' }], 'a settled match: ENTER goes back, not into it');
  same(enter('map', fx.vm('cleared')), [{ a: 'champion' }], 'cleared map: ENTER to the photo');
  open('champion', fx.vm('cleared'));
  press('ok');
  ok(!said().length, 'champion: ENTER turns the sticker over first');
  wait();
  press('ok');
  same(said(), [{ a: 'map' }], 'champion: then back to the sheet');
  for (const [s, name, extra] of [['post', 'post'], ['reveal', 'derbi'], ['event', 'new'], ['champion', 'cleared']]) {
    open(s, fx.vm(name), extra);
    press('back');
    same(said(), [{ a: 'map' }], s + ': ESC to the sheet');
  }
  open('map', fx.vm('new'));
  press('back');
  same(said(), [{ a: 'back' }], 'map: ESC to the career');
  open('paper', fx.vm('new'), { outcome: fx.outcome('patio', true) });
  press('back');
  same(said(), [{ a: 'next' }], 'paper: ESC goes on as CONTINUE does');
  V.open('paper', fx.vm('new'), { outcome: fx.outcome('patio', true) });
  wait(0.4);
  press('ok');
  ok(!said().length, 'paper: the first press only finishes the pasting');

  section('the HUD');
  const match = () => ({
    time: 3,
    phase: 'play',
    venueKey: 'sal',
    ball: { x: 500, y: 300, z: 0 },
    players: [0, 1].flatMap((t) => [0, 1, 2, 3].map((i) => ({ team: t, role: i ? 'out' : 'gk', x: 300 + i * 150 + t * 300, y: 150 + i * 90 }))),
  });
  const draws = (m, label) => {
    const c = paper();
    let threw = null;
    try {
      H.under(c, m);
      H.over(c, m);
      H.hud(c, m);
    } catch (e) {
      threw = e;
    }
    ok(!threw, label + ' ' + (threw && threw.stack));
    ok(!c.nan.length, label + ': no NaN ' + c.nan.slice(0, 3));
    return c.words;
  };
  const stars = fx.plan('salto').rules.ven.stars;
  const none = { kind: 'salto', tactic: null, coach: false, stars, arrow: null, press: null, lane: null, seq: null, call: null, goal: null, got: {} };
  draws(match(), 'no m.ven');
  draws(Object.assign(match(), { ven: none }), 'every part null');
  const m = match();
  const p = m.players;
  m.ball.owner = p[1];
  m.ven = Object.assign({}, none, {
    arrow: { p: p[2] },
    press: { phase: 'count', marks: 2, t: 0.4, of: 1, on: [p[5], p[6]], r: 110 },
    lane: { side: 'near', x0: 360, x1: 940, y0: 420, y1: 560, t: 1, of: 4, stage: 'cross' },
    seq: { n: 3, next: p[6], ring: 0.5, shot: { p: p[5], x0: 560, y0: 330, x1: 20, y1: 290, k: 0.5 }, gap: { x0: 500, x1: 1000, y0: 330, y1: 540, t: 1, of: 3 } },
    call: { txt: '¡PÁSALA!', sub: 'Find the free one', kind: 'warn', t: 1, of: 2.5 },
    goal: { id: 'trio', text: stars[2].text, got: false },
    got: { cut: true },
  });
  let words = draws(m, 'every part full');
  ok(words.includes('¡PÁSALA!') && words.includes(stars[2].text) && words.includes('SHOT!'), 'the call, the goal and the third step are on the HUD');
  for (const phase of ['on', 'gap']) {
    m.ven.press.phase = phase;
    for (const kind of ['tip', 'good']) {
      m.ven.call.kind = kind;
      draws(m, 'press ' + phase + ', call ' + kind);
    }
  }
  m.ven.press.on = [null, null];
  m.ven.seq = { n: 0, next: null, ring: 0, shot: null, gap: null };
  draws(m, 'nobody chasing, nothing next');
  for (const phase of ['pose', 'flash', 'look']) {
    for (const t of [0, 0.5, 3.4]) {
      m.ven.photo = { phase, p: p[5], t, of: 1.6, show: t > 0, x0: 400, y0: 200, x1: 0, y1: 260, half: 24 };
      draws(m, 'photo ' + phase + ' at ' + t);
    }
  }
  for (const phase of ['watch', 'lure', 'open']) {
    for (const by of [[], [p[5]], [p[5], p[6]]]) {
      m.ven.mark = { p: p[2], scored: by.length > 1, phase, by, t: 1, of: 4 };
      draws(m, 'mark ' + phase + ' with ' + by.length);
    }
  }
  m.ven.photo = m.ven.mark = null;
  m.stars = true;
  m.banner = { txt: 'GOAL' };
  ok(!draws(m, 'with a banner').includes(stars[2].text), 'the goal chip leaves the banner its place');
  FS.App.paused = true;
  words = draws(m, 'paused');
  FS.App.paused = false;
  ok(['Win', 'Break', 'Score'].every((s) => words.some((t) => t.startsWith(s))), 'paused: all three stars of the match');
  m.pens = { t: 3 };
  ok(!draws(m, 'penalties').includes('¡PÁSALA!'), 'nothing of ours over the shootout');

  section('the courts');
  // The storm is a light that swells and goes. Never a blink, however long you watch.
  const lit = [];
  for (let i = 0; i < 60 * 60; i++) lit.push(Courts.stormAt(i / 60).a);
  const ups = lit.filter((a, i) => i && a > 0.02 && lit[i - 1] <= 0.02).length;
  ok(ups <= 60 / 4 + 1 && Math.max(...lit) <= 0.5 && lit.every((a, i) => !i || Math.abs(a - lit[i - 1]) < 0.035), 'mar: at most one light every four seconds, slowly', ups);
  for (const key of ['ccs', 'ccn', 'mer', 'mar', 'yaq', 'azo', 'can', 'sal']) {
    const v = Courts.VENUES[key];
    ok(v && v.name && v.sub && v.blurb && v.surface, key + ': named');
    ok(v.friction >= 0.8 && v.friction <= 1.2 && v.bounce >= 0.5 && v.bounce <= 0.62 && v.grip >= 11 && v.grip <= 12, key + ': the ball stays familiar');
    for (const t of [null, 0, 7.3, 33, 400]) {
      const c = paper();
      let threw = null;
      try {
        if (t === null) Courts.draw(key, c, FS.rng(58));
        else Courts.live(c, { venueKey: key, time: t });
      } catch (e) {
        threw = e;
      }
      ok(!threw && !c.nan.length, key + (t === null ? ' draws' : ' moves at ' + t) + ' ' + (threw ? threw.stack : c.nan.slice(0, 3)));
    }
  }

  done();
}
