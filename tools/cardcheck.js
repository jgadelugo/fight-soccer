'use strict';
// Headless check of how a Rookie career's ranks, cards and celebrations are drawn
// (js/careerrank.js, careercards.js, careerhighlight.js, and the gains in careerview.js and
// careerreport.js): every rank on every size of card, every scene of tools/w3bfixture.js,
// words big enough for a phone and inside their box, the celebration kept off the score,
// the rewards and the buttons, and a Classic career drawn call for call as before.
//   node tools/cardcheck.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const SCRIPTS = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1).split('?')[0]).filter((f) => !/js\/(offline|main)\.js/.test(f));
const PINNED = '55be781'; // the commit Wave 3B branched from
const MIN = 20; // words, in the game's 1280x720

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 600)));
}

// ------------------------------------------------------- a game with no screen
function blank() {
  const made = {};
  return new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'width' || k === 'height') return k in made ? made[k] : 10;
      if (!(k in made)) made[k] = blank();
      return made[k];
    },
    set(t, k, v) {
      made[k] = v;
      return true;
    },
    apply: () => blank(),
  });
}
// calm: somebody who asked for less movement. old: files to take from the pinned commit.
function device(calm, old) {
  const el = () => ({ style: {}, dataset: {}, width: 1280, height: 720, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, getContext: () => blank(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), appendChild() {}, setAttribute() {}, querySelectorAll: () => [], remove() {}, focus() {}, blur() {} });
  const w = {
    console, innerWidth: 1280, innerHeight: 720, addEventListener() {}, requestAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    performance: { now: () => 0 }, navigator: {}, location: { search: '', protocol: 'file:', origin: '', pathname: '' },
    matchMedia: () => ({ matches: !!calm, addEventListener() {} }),
    localStorage: { getItem: () => null, setItem() {} },
    document: { getElementById: el, createElement: el, querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: el(), head: el(), documentElement: el() },
    btoa, atob,
  };
  w.window = w;
  vm.createContext(w);
  for (const f of SCRIPTS) new vm.Script((old && old[f]) || fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }).runInContext(w);
  // Nothing that draws may roll a die.
  vm.runInContext('Math.random = () => { throw new Error("drawing used Math.random"); };', w);
  return w;
}

// A canvas that writes down every call, and where the words and boxes land.
function paper() {
  let st = { x: 0, y: 0, sx: 1, sy: 1, font: '10px x', align: 'left', alpha: 1 };
  const stack = [];
  const words = [];
  const calls = [];
  const odd = []; // numbers that are no numbers
  const px = () => Number(/(\d+(\.\d+)?)px/.exec(st.font)[1]);
  const wide = (s) => Array.from(String(s)).length * px() * (st.font.includes('Impact') ? 0.52 : 0.48);
  const note = (name, args) => {
    for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) odd.push(name);
    calls.push(name + '(' + args.map((a) => (typeof a === 'number' ? Math.round(a * 100) / 100 : typeof a === 'string' ? a : Array.isArray(a) ? a.join(',') : '·')).join(' ') + ')');
  };
  const gradient = (kind, args) => {
    note(kind, args);
    return { addColorStop: (...a) => note('stop', a) };
  };
  const o = {
    save: () => stack.push(Object.assign({}, st)),
    restore: () => (st = stack.pop() || st),
    translate(x, y) {
      st.x += x * st.sx;
      st.y += y * st.sy;
    },
    scale(x, y) {
      st.sx *= x;
      st.sy *= y;
    },
    measureText: (s) => ({ width: wide(s) }),
    fillText(s, x, y) {
      const w = wide(s) * st.sx;
      const left = st.x + x * st.sx - (st.align === 'center' ? w / 2 : st.align === 'right' || st.align === 'end' ? w : 0);
      const mid = st.y + y * st.sy;
      const size = px() * st.sy;
      if (st.alpha > 0.05) words.push({ s: String(s), left, right: left + w, top: mid - size / 2, bottom: mid + size / 2, size });
    },
    createLinearGradient: (...a) => gradient('linear', a),
    createRadialGradient: (...a) => gradient('radial', a),
  };
  const ctx = new Proxy(o, {
    get(t, k) {
      if (k === 'words') return words;
      if (k === 'calls') return calls;
      if (k === 'odd') return odd;
      return (...args) => {
        note(k, args);
        return t[k] ? t[k](...args) : undefined;
      };
    },
    set(t, k, v) {
      note('set ' + String(k), [typeof v === 'object' ? '·' : v]);
      if (k === 'font') st.font = v;
      if (k === 'textAlign') st.align = v;
      if (k === 'globalAlpha') st.alpha = v;
      return true;
    },
  });
  return ctx;
}
const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
function clashes(words) {
  const out = [];
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) if (overlap(words[i], words[j])) out.push(words[i].s + ' / ' + words[j].s);
  return out;
}
const outside = (words, x, y, w, h) => words.filter((q) => q.left < x - 1 || q.right > x + w + 1 || q.top < y - 1 || q.bottom > y + h + 1).map((q) => q.s + ' ' + Math.round(q.left) + ',' + Math.round(q.top) + '-' + Math.round(q.right) + ',' + Math.round(q.bottom));
const small = (words) => words.filter((q) => q.size < MIN - 0.01).map((q) => q.s + ' ' + q.size.toFixed(1));

const game = device(false);
const FS = game.FS;
const C = FS.CareerCards;
const R = FS.CareerRank;
const fx = require('./careerfixture.js')(FS);

// ---------------------------------------------------------------- the ranks
console.log('The ranks');
{
  const seen = [];
  for (let l = 1; l <= 10; l++) {
    const q = R.of(l);
    ok('level ' + l + ' is ' + q.name + ', with an icon and a colour', q.name === FS.CareerRules.rank(l) && !!q.icon && /^#/.test(q.color));
    seen.push(q.tier + q.icon + q.color);
  }
  ok('six looks, two levels each up to 8', new Set(seen).size === 6, seen);
  for (let l = 1; l <= 10; l++) {
    const c = paper();
    R.chip(c, l, 100, 100, { level: true });
    R.frame(c, l, 10, 10, 324, 498, 1.3);
    R.face(c, l, 10, 10, 324, 498);
    if (c.odd.length || small(c.words).length) ok('the chip and frame of level ' + l, false, c.odd.concat(small(c.words)));
  }
}

// ---------------------------------------------------------------- the cards
console.log('The cards');
const FRONTS = [[380, 620], [360, 600], [340, 548], [360, 524], [324, 498], [324, 462], [324, 460], [304, 576], [303, 338], [208, 246]];
const TILES = [[303, 210], [300, 220], [292, 210], [292, 176], [203, 178], [203, 152], [199, 178]];
const BACKS = [[360, 524], [340, 548]];
const TITLE = { id: 'rival', name: 'THE RIVAL SLAYER', icon: '⚔️' };
const NAMES = ['Kyky', 'Magdalena Fontaine'];
const CARDS = [fx.card('loco'), fx.card('becks'), fx.card('tarzan')];
ok('there are keepers and outfield players to draw', CARDS.length === 3 && CARDS.some((c) => c.pos === 'gk'));
const rookie = (c, level, more) => Object.assign({}, c, { rookie: true, level, cap: FS.CareerRules.cap(level), rank: FS.CareerRules.rank(level), next: level < 10 ? 880 : null, from: 700, xp: level < 10 ? 750 : 1553, pending: 0, rarity: 'legend' }, more);

for (const calm of [false, true]) {
  const g = calm ? device(true) : game;
  const faults = { small: [], out: [], clash: [], odd: [], missing: [] };
  let drawn = 0;
  const check = (what, c, draw, x, y, w, h) => {
    const p = paper();
    draw(p);
    drawn++;
    const add = (k, list) => list.length && faults[k].push(what + ': ' + list.slice(0, 3).join('; '));
    add('small', small(p.words));
    add('out', outside(p.words, x, y, w, h));
    add('clash', clashes(p.words));
    add('odd', p.odd);
    return p;
  };
  for (let level = 1; level <= 10; level++) {
    for (const [i, one] of CARDS.entries()) {
      for (const n of NAMES) {
        for (const title of [TITLE, undefined]) {
          const c = rookie(one, level, { n, title, pending: i === 1 ? 2 : 0, key: i === 2 ? 'captain' : one.key, star: Object.assign({}, one.star, i === 2 ? { emblem: 'tour' } : {}) });
          const rank = FS.CareerRules.rank(level);
          const tag = 'lv ' + level + ' ' + c.pos + ' ' + n + (title ? ' titled' : '');
          for (const [w, h] of FRONTS) {
            for (const o of [{ t: 1.7 }, { t: 0.2, stats: true, tip: h >= 440, hot: true }]) {
              if (o.stats && h < 440) continue;
              const p = check(tag + ' front ' + w + 'x' + h + (o.stats ? ' stats' : ''), c, (ctx) => g.FS.CareerCards.front(ctx, c, 100, 80, w, h, o), 100, 80, w, h);
              const said = p.words.map((q) => q.s);
              if (!said.includes(rank) || !said.includes('LV ' + level) || (title && !said.includes(title.name)) || !said.includes('LEGEND') || !said.includes(c.n.toUpperCase())) faults.missing.push(tag + ' ' + w + 'x' + h);
            }
          }
          for (const [w, h] of TILES) {
            const p = check(tag + ' tile ' + w + 'x' + h, c, (ctx) => g.FS.CareerCards.tile(ctx, c, 100, 80, w, h, { t: 1 }), 100, 80, w, h);
            const said = p.words.map((q) => q.s);
            if (!said.includes(rank) || (title && !said.includes(title.name))) faults.missing.push(tag + ' tile ' + w + 'x' + h);
          }
          for (const [w, h] of BACKS) {
            const lines = [['HOW THEY JOINED', 'Signed from a scout pack in Rio.'], ['SINCE', '3 May 2026'], ['NOW', 'In your crew.']];
            const p = check(tag + ' back ' + w + 'x' + h, c, (ctx) => g.FS.CareerCards.back(ctx, c, 100, 80, w, h, { lines, t: 1 }), 100, 80, w, h);
            if (!p.words.some((q) => q.s === rank)) faults.missing.push(tag + ' back');
          }
        }
      }
    }
  }
  const how = calm ? 'standing still' : 'moving';
  ok(drawn + ' cards ' + how + ': no word under ' + MIN, !faults.small.length, faults.small.slice(0, 4));
  ok('cards ' + how + ': words stay on the card', !faults.out.length, faults.out.slice(0, 4));
  ok('cards ' + how + ': no words on top of each other', !faults.clash.length, faults.clash.slice(0, 6));
  ok('cards ' + how + ': only real numbers', !faults.odd.length, faults.odd.slice(0, 4));
  ok('cards ' + how + ': name, level, rank, nickname and rarity are all there', !faults.missing.length, faults.missing.slice(0, 4));
}
{
  // Standing still is the same picture at any time.
  const g = device(true);
  const shot = (t) => {
    const p = paper();
    for (let l = 1; l <= 10; l++) g.FS.CareerRank.frame(p, l, 0, 0, 300, 400, t);
    return p.calls.join('|');
  };
  ok('with less movement the frames never change', shot(0.1) === shot(7.3));
}

// ---------------------------------------------------------------- Classic
console.log('A Classic career');
let old = null;
try {
  old = {};
  for (const f of ['js/careercards.js', 'js/careerview.js', 'js/careerreport.js']) old[f] = execFileSync('git', ['show', PINNED + ':' + f], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
} catch (e) {
  old = null;
  console.log('  skip  no git history here: cannot compare with ' + PINNED);
}
function classic(g) {
  const p = paper();
  const data = require('./careerfixture.js')(g.FS);
  const all = [data.card('loco'), data.card('becks', { level: 4, pending: 1 }), data.card('tarzan', { level: 10 }), data.captain('mareo', { level: 7 })].concat(g.FS.STARS.slice(0, 8).map((q) => data.card(q.id)));
  const K = g.FS.CareerCards;
  for (const c of all.slice(0, 12)) {
    for (const [w, h] of [[324, 498], [303, 338], [208, 246]]) K.front(p, c, 10, 10, w, h, { t: 1, stats: h > 400, tip: h > 400, hot: true, edge: '#19e6ff' });
    for (const [w, h] of [[203, 152], [292, 210]]) K.tile(p, c, 10, 10, w, h, { t: 1 });
    K.back(p, c, 10, 10, 360, 524, { lines: [['NOW', 'In your crew.']] });
  }
  return { p, all };
}
if (old) {
  const then = device(false, old);
  const now = device(false);
  const a = classic(then).p.calls;
  const b = classic(now).p.calls;
  const at = a.findIndex((q, i) => q !== b[i]);
  ok('its cards are drawn call for call as before (' + b.length + ' calls)', a.length === b.length && at < 0, [at, a[at], b[at]]);

  const gains = (g) => {
    const cards = classic(g).all.slice(0, 4);
    return cards.map((c, i) => ({ card: c, gained: 30, parts: [{ text: 'Played', n: 30 }], before: { level: c.level, xp: c.xp - 30 }, after: { level: c.level, xp: c.xp }, up: i === 1, marks: [], badges: [] }));
  };
  const result = (g) => {
    const cards = classic(g).all;
    return { won: true, replay: false, headline: 'YOU WON', line: 'Well played.', opponent: { captain: cards[0] }, record: { w: 1, l: 0 }, gains: gains(g), rewards: [{ icon: '🎁', name: 'A PACK' }], goals: [], potm: { name: 'Becks', you: true }, kind: 'local' };
  };
  const screen = (g, show) => {
    const p = paper();
    for (const t of [0, 0.7, 3]) g.FS.CareerView.drawResult(p, t, Object.assign(result(g), show));
    const V = g.FS.CareerView;
    V.kit.S.vm = null;
    V.kit.S.extra = { report: result(g), seen: true };
    V.kit.S.t = 3;
    for (const it of V.kit.SCREENS.report.items()) if (it.draw) it.draw(p, it, false);
    return p.calls;
  };
  for (const [what, show] of [['with no highlight', {}], ['with show: null', { show: null }]]) {
    const x = screen(then, show);
    const y = screen(now, show);
    const i = x.findIndex((q, k) => q !== y[k]);
    ok('its full time and report ' + what + ' are unchanged (' + y.length + ' calls)', x.length === y.length && i < 0, [i, x[i], y[i]]);
  }
}

// ---------------------------------------------------------------- full time
console.log('Full time and training, every scene');
const B = require('./w3bfixture.js');
const LINE = 'We did it! I told you all we would, and I was only a little bit worried.';
const MOVING = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1, 1.15];
// What the highlight may not cover: the heading, the score, the rewards and the buttons.
const KEPT = [[250, 20, 780, 140], [250, 180, 330, 150], [700, 180, 330, 150], [250, 344, 780, 262], [360, 622, 270, 66], [650, 622, 270, 66]].map(([x, y, w, h]) => ({ left: x, top: y, right: x + w, bottom: y + h }));
const scenes = {};
for (const name of B.NAMES) {
  const q = B.make(name);
  if (q.show) for (const e of q.show.list) e.cue = { line: LINE, pose: 'cheer', style: '' };
  scenes[name] = q;
}
// Everything at once, with the longest words there are.
{
  const q = scenes.final;
  const show = JSON.parse(JSON.stringify(q.show));
  const main = show.main;
  main.card.n = 'Magdalena Fontaine';
  main.card.title = TITLE;
  const card = main.card;
  show.rest = [
    { k: 'legend', id: 'becks.satellite', icon: '🛰', head: 'LEGENDARY MOVE', name: 'AROUND THE CORNER', text: '', card },
    { k: 'title', id: 'rival', icon: '⚔️', head: 'NEW NICKNAME', name: 'THE RIVAL SLAYER', text: '', card },
  ].concat([9, 10, 7].map((to) => ({ k: 'promo', id: 'x', to, from: to - 1, icon: '⭐', head: 'NEW RANK', name: 'ELITE', card })), [{ k: 'star', id: 'star', icon: '★', head: 'PLAYER OF THE MATCH', name: '', card }]);
  show.list = [main].concat(show.rest);
  show.passed = { key: 'bala', card, cue: { line: LINE } };
  const milestones = [{ icon: '⚽', title: '50 GOALS FOR MAGDALENA', text: 'The net has filed a complaint about all of this.' }, { icon: '🏆', title: 'FIRST CITY', text: 'Nobody will forget it.' }];
  const news = [{ k: 'challenge', id: 'arana.dome', icon: '🕸', text: 'Challenge done: WEB DOME' }, { k: 'foil', id: 'bicho.hang', icon: '✨', text: 'Foil card: HANG TIME' }];
  scenes.crowded = { got: Object.assign({}, q.got, { milestones, powers: { news } }), show };
}
for (const [name, q] of Object.entries(scenes)) {
  const got = q.got;
  if (!q.show) continue;
  if (!got) continue; // training is below
  const faults = [];
  const o = { won: got.won !== false, replay: !!got.replay, milestones: got.milestones, powers: got.powers, chem: got.chem, own: got.headline === undefined };
  for (const calm of [false, true]) {
    const g = calm ? device(true) : game;
    for (const t of calm ? [0, 3] : MOVING.concat(1.2, 3)) {
      const p = paper();
      g.FS.CareerView.drawShow(p, t, q.show, o);
      const words = p.words.filter((w) => w.bottom < 692); // the chemistry strip has its own check
      const hit = words.filter((w) => KEPT.some((k) => overlap(w, k))).map((w) => w.s);
      const settled = t >= 1.2 || calm;
      const list = [].concat(
        small(p.words).map((s) => 'small ' + s),
        outside(p.words, 0, 0, 1280, 720).map((s) => 'off screen ' + s),
        hit.map((s) => 'covers: ' + s),
        settled ? clashes(words).map((s) => 'clash ' + s) : [],
        outside(words.filter((w) => w.left < 640), 6, 8, 240, 678).concat(settled ? outside(words.filter((w) => w.left > 640), 1034, 8, 240, 678) : []).map((s) => 'out of its column ' + s),
        p.odd.map((s) => 'NaN in ' + s)
      );
      if (list.length) faults.push((calm ? 'calm ' : '') + 't=' + t + ': ' + list.slice(0, 3).join('; '));
    }
  }
  ok(name + ': the highlight keeps to the sides and can be read', !faults.length, faults.slice(0, 3));

  // Settled: the same picture a second later, and every event is told or counted.
  const shot = (t) => {
    const p = paper();
    game.FS.CareerView.drawShow(p, t, q.show, o);
    return p;
  };
  const a = shot(2);
  if (q.show.main) {
    ok(name + ': what stays is still', a.calls.join('|') === shot(9).calls.join('|'));
    const said = a.words.map((w) => w.s).join(' | ');
    const e = q.show.main;
    ok(name + ': the highlight names him and what happened', said.includes(e.card.n.toUpperCase()) && (!e.name || said.includes(e.name)), said);
  }
  if (got.headline === undefined) continue; // a chapter draws its own result
  const p = paper();
  game.FS.CareerView.drawResult(p, 3, Object.assign({}, got, { show: q.show }));
  const list = [].concat(small(p.words), outside(p.words, 250, 344, 780, 262), clashes(p.words), p.odd);
  ok(name + ': the four players and what they gained fit', !list.length, list.slice(0, 4));
  const said = p.words.map((w) => w.s);
  const truths = got.gains.filter((g) => {
    const up = g.after.level - g.before.level;
    return !up || said.includes('+' + up + ' ALL');
  }).length;
  ok(name + ': every new level says what it added', truths === got.gains.length, said);
  const waits = got.gains.filter((g) => g.card.pending > 0).length;
  ok(name + ': training that waits is marked, apart from the gains', said.filter((s) => s === '▲ TRAIN WAITS').length === waits, [waits, said]);

  const V = game.FS.CareerView;
  V.kit.S.vm = null;
  V.kit.S.extra = { report: got, seen: true };
  V.kit.S.t = 3;
  const rep = paper();
  for (const it of V.kit.SCREENS.report.items()) if (it.draw) it.draw(rep, it, false);
  const off = [].concat(small(rep.words), outside(rep.words, 16, 86, 1248, 378), clashes(rep.words), rep.odd);
  ok(name + ': the report screen fits', !off.length, off.slice(0, 4));
}
{
  // A gain at the ceiling says so, and level 10 says it is the top.
  const got = JSON.parse(JSON.stringify(scenes.quiet.got));
  const [a, b] = got.gains;
  a.card.next = null;
  a.card.pending = 0;
  b.card.pending = 0;
  b.card.stats[Object.keys(b.card.stats)[0]] = b.card.cap;
  const p = paper();
  game.FS.CareerView.drawResult(p, 3, got);
  const said = p.words.map((w) => w.s);
  ok('level 10 says MAX LEVEL', said.includes('MAX LEVEL'), said);
  ok('a rating at its ceiling says so', said.some((s) => / AT TOP$/.test(s)), said);
  const passed = { key: 'bala', card: Object.assign({}, a.card, { n: 'Hombre Bala' }), cue: { line: 'Remember me?' } };
  const q = paper();
  game.FS.CareerView.drawResult(q, 3, Object.assign(got, { show: { passed } }));
  ok('somebody you passed over speaks in place of their captain', q.words.some((w) => w.s.startsWith('Hombre Bala: "Remember me?')));
}

console.log('Pressing, sound and training');
{
  const g = device(false);
  const V = g.FS.CareerView;
  const q = scenes.many;
  const heard = [];
  g.FS.Audio.sfx = (n) => heard.push(n);
  const show = JSON.parse(JSON.stringify(q.show));
  const at = (t) => V.drawShow(paper(), t, show, {});
  at(0);
  ok('a press on the first frame ends it', V.skipShow() === true);
  ok('and the next press does not', V.skipShow() === false);
  const a = paper();
  V.drawShow(a, 0.1, show, {});
  const b = paper();
  V.drawShow(b, 3, show, {});
  ok('pressed past, it is all there at once', a.calls.join('|') === b.calls.join('|'));
  const other = JSON.parse(JSON.stringify(q.show));
  V.drawShow(paper(), 2, other, {});
  ok('when it is over there is nothing to end', V.skipShow() === false);
  const calm = device(true);
  calm.FS.CareerView.drawShow(paper(), 0, q.show, {});
  ok('with less movement there is nothing to end either', calm.FS.CareerView.skipShow() === false);
  heard.length = 0;
  const third = JSON.parse(JSON.stringify(q.show));
  for (let t = 0; t < 4; t += 0.05) V.drawShow(paper(), t, third, {});
  ok('one sound for each celebration', heard.length === 1, heard);

  const tr = scenes.training;
  for (const box of [undefined, { x: 16, y: 86, w: 360, h: 524 }]) {
    const b2 = box || { x: 16, y: 24, w: 304, h: 576 };
    const faults = [];
    for (const t of MOVING.concat(3)) {
      const p = paper();
      if (V.drawGrown(p, t, tr.show, box) !== true) faults.push('did not draw');
      const list = [].concat(small(p.words), outside(p.words, b2.x, b2.y, b2.w, b2.h), t >= 1.15 ? clashes(p.words) : [], p.odd);
      if (list.length) faults.push('t=' + t + ': ' + list.slice(0, 3).join('; '));
      if (p.words.some((w) => /FULL TIME|WON|LOST|CHEMISTRY/.test(w.s))) faults.push('there is no match to talk about');
    }
    ok('training is celebrated inside ' + b2.w + 'x' + b2.h, !faults.length, faults.slice(0, 3));
  }
  ok('with nothing new the screen keeps its card', V.drawGrown(paper(), 1, null) === false && V.drawGrown(paper(), 1, { main: null, rest: [] }) === false);
}

console.log(bad ? '\n' + bad + ' FAILED' : '\nall fine');
process.exit(bad ? 1 : 0);
