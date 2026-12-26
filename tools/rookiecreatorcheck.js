'use strict';
// Headless check of the Rookie creator: no way of making a Legend ends outside the
// rookie limits, old designs and their codes stay byte for byte, a rookie plays
// outside a career on the same budget as everybody, and the screens work by touch
// and by keys.
//   node tools/rookiecreatorcheck.js
//   node tools/rookiecreatorcheck.js --print DIR   the old-design numbers of the game in DIR
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');
const game = require('./headless.js');

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
// The same luck every run.
function dice(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------- old designs, unchanged
// Only js/legends.js and what it needs, from any copy of the game.
function legendsAt(dir, mem) {
  const w = {
    console, btoa, atob,
    localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)) },
    addEventListener() {},
  };
  w.window = w;
  vm.createContext(w);
  for (const f of ['core', 'data', 'game', 'stars', 'careerrules', 'words', 'legends']) {
    const file = path.join(dir, 'js', f + '.js');
    if (f === 'careerrules' && !fs.existsSync(file)) continue; // the old game has none
    vm.runInContext(fs.readFileSync(file, 'utf8'), w, { filename: file });
  }
  return w.FS;
}
// Everything an old design goes through, as one string for each part.
function old(dir) {
  const rnd = dice(20261225);
  const one = (a) => a[Math.floor(rnd() * a.length)];
  const mem = {};
  const FS = legendsAt(dir, mem);
  const L = FS.Legends;
  const junk = () => one([null, -5, 3.5, '', 'x', '__proto__', [], {}, true, 'shot', '#ff0000', 99, 'mane', 1e99]);
  const rating = () => one([rnd() < 0.8 ? 60 + Math.floor(rnd() * 40) : junk(), 99, 80]);
  const design = () => {
    const o = {
      n: one(['Abuela', 'Ñandú é', 'WWWWWWWWWWWWWWWW', '<b>x', junk()]), num: one([7, 99, junk()]), pos: one(['def', 'fwd', junk()]),
      look: one([junk(), { skin: one([0, 3, junk()]), hair: one(['afro', 'cap', junk()]), hc: one(['#111111', junk()]), beard: one(['', '#AABBCC']), stache: one([true, junk()]), acc: one(['cape', 'none', junk()]), ac: one(['#ffd60a', junk()]) }]),
      stats: one([junk(), { spd: rating(), sho: rating(), pas: rating(), skl: rating(), str: rating() }]),
      perk: one(['power', 'tough', junk()]),
      power: one([junk(), { act: one(Object.keys(L.ACTS)), fx: one(Object.keys(L.FX)), size: one([1, 2, 3, 9]), cost: one(Object.keys(L.COSTS)), name: one(['cold soup', junk()]), shout: one(['SLURP!', junk()]), color: one(['#7fe9ff', junk()]), icon: one(['🥣', junk()]), by: one(['Ana', junk()]) }]),
    };
    // What is not exactly a 1 does not make a rookie.
    if (rnd() < 0.2) o.rk = one([0, 2, '1', true, null, 'x']);
    return o;
  };
  const out = { clean: [], code: [], read: [], store: [], merge: [] };
  const all = [];
  for (let i = 0; i < 3000; i++) {
    const l = L.clean(design());
    all.push(l);
    out.clean.push(JSON.stringify(l));
    const code = L.toCode(l);
    out.code.push(code);
    out.read.push(JSON.stringify(L.fromCode(code)));
  }
  out.clean.push(JSON.stringify(L.fresh()));
  for (const b of L.BUILDS) for (const act in L.ACTS) out.clean.push(JSON.stringify(L.build(b, L.cleanPower({ act }))));
  for (let i = 0; i < 100; i++) out.store.push(JSON.stringify(L.cleanStore({ list: all.slice(i * 9, i * 9 + (i % 9)), cur: i % 7, streak: i, powers: all.slice(i, i + 3).map((l) => l.power) })));
  // Two tabs on one shelf.
  for (let i = 0; i < 60; i++) {
    for (const k in mem) delete mem[k];
    const a = legendsAt(dir, mem).Legends;
    a.store.list.push(all[i], all[i + 100]);
    a.save();
    const b = legendsAt(dir, mem).Legends;
    a.store.list.push(all[i + 200], all[i + 300], all[i + 400]);
    a.save();
    if (i % 2) b.store.list.splice(0, 1);
    b.store.list.push(all[i + 500], all[i + 600]);
    b.keepPower(all[i + 700].power);
    b.save();
    out.merge.push(mem['fightsoccer.legends']);
  }
  return out;
}
const hash = (list) => crypto.createHash('sha256').update(list.join('\n')).digest('hex').slice(0, 16);

const at = process.argv.indexOf('--print');
if (at >= 0) {
  const out = old(path.resolve(process.argv[at + 1]));
  for (const k in out) console.log(k + ": '" + hash(out[k]) + "',");
  process.exit(0);
}

// Taken with --print from the game as it was before rookies (main at e628a54).
const BEFORE = {
  clean: '04e0c567b2c8c1ad',
  code: '0d2dafb67493beb3',
  read: '2e48dad3dd83abe0',
  store: '7c6a8772807a62b4',
  merge: 'd5fbbcd761303398',
};
{
  const out = old(path.join(__dirname, '..'));
  for (const k in BEFORE) ok('old designs, byte for byte as before: ' + k, hash(out[k]) === BEFORE[k], hash(out[k]));
}

// ------------------------------------------------------------ the rules of one
const w = game();
const FS = w.FS;
const L = FS.Legends;
const W = FS.Workshop;
const G = W.logic;
const R = FS.CareerRules;
const fx0 = require('./rookiefixture.js')(FS);
const sum = (s) => L.STATS.reduce((a, k) => a + s[k], 0);
const legal = (l) => !!l && l.rk === 1 && R.legal(l.stats);
const rnd = dice(7);
const one = (a) => a[Math.floor(rnd() * a.length)];
const text = (o) => JSON.stringify(o);

const KEYS = 'n,num,pos,look,stats,perk,power';
const imported = fx0.imported();
const plain = L.clean(imported);
ok('an old design keeps its keys and no more', Object.keys(plain).join() === KEYS && !L.isRookie(plain));
const made = L.toRookie(imported);
ok('its rookie self is legal, with the same power', legal(made) && text(made.power) === text(plain.power) && Object.keys(made).join() === KEYS + ',rk', made);
ok('and the one handed in is not changed', text(imported) === text(fx0.imported()));
ok('the best rating stays the best', G.favourite(made.stats) === G.favourite(plain.stats), made.stats);
ok('making a rookie of a rookie changes nothing', text(L.toRookie(made)) === text(made) && text(L.clean(made)) === text(made));
ok('a rookie has no points left and pays nothing for a power', L.left(made) === 0 && L.powerPts(made.power) > 20);
ok('a basic power is small and has no drawback', ['grow', 'wave', 'shot'].every((act) => { const b = L.basic(L.cleanPower({ act, size: 3, cost: 'dizzy', name: 'soup' })); return b.size === 1 && b.cost === 'none' && b.act !== 'grow' && b.act !== 'wave' && b.name === 'SOUP'; }));

let fair = true;
let same = true;
let budget = true;
for (let i = 0; i < 20000; i++) {
  const rating = () => one([Math.floor(rnd() * 130) - 10, 99, 80, 65, 1e308, -1e308, NaN, null, 'x', 72.5]);
  const o = { rk: 1, stats: one([null, 'x', {}, { spd: rating(), sho: rating(), pas: rating(), skl: rating(), str: rating() }]), power: { act: one(Object.keys(L.ACTS)), fx: one(Object.keys(L.FX)), size: one([1, 2, 3]), cost: one(Object.keys(L.COSTS)) } };
  const l = L.clean(o);
  if (!legal(l)) fair = false;
  if (text(L.clean(l)) !== text(l) || text(L.fromCode(L.toCode(l))) !== text(l)) same = false;
  const f = L.full(l);
  if ('rk' in f || L.left(f) !== 0 || L.STATS.some((s) => !Number.isInteger(f.stats[s]) || f.stats[s] > L.HIGH || f.stats[s] < l.stats[s]) || text(L.full(f)) !== text(f) || text(L.clean(f)) !== text(f) || text(L.full(l)) !== text(f) || text(f.power) !== text(l.power)) budget = false;
  // His shape: nobody overtakes anybody.
  if (L.STATS.some((a) => L.STATS.some((b) => l.stats[a] > l.stats[b] && f.stats[a] < f.stats[b]))) budget = false;
}
ok('20000 rubbish rookies all come out legal', fair);
ok('checking twice and the share code change nothing', same);
ok('outside a career he gets the whole budget, in the same shape', budget);
ok('an old design outside a career is just checked', text(L.full(imported)) === text(plain) && L.full(null) === null);

// Codes.
const code = L.toCode(made);
const parts = (c) => JSON.parse(decodeURIComponent(escape(atob(c.replace(/-/g, '+').replace(/_/g, '/')))));
const pack = (a) => btoa(unescape(encodeURIComponent(JSON.stringify(a)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
ok('a rookie code reads back as the same rookie', text(L.fromCode(code)) === text(made) && parts(code).length === 9);
ok('an old code has no more elements than before', parts(L.toCode(plain)).length === 8);
for (const stats of [[80, 80, 80, 80, 80], [99, 99, 99, 99, 99], [65, 65, 65, 65, 65], [80, 80, 75, 70, 70], ['a', null, {}, 1, 2], []]) {
  const a = parts(code);
  a[5] = stats;
  ok('a rookie code carrying ' + text(stats) + ' comes out legal', legal(L.fromCode(pack(a))));
}
for (const mark of [0, 2, '1', true, null]) {
  const a = parts(code);
  a[8] = mark;
  ok('the mark ' + text(mark) + ' is not a rookie', !L.isRookie(L.fromCode(pack(a))));
}
const theirs = legendsAt(path.join(__dirname, '..'), {}); // a second device
ok('two devices give a rookie the same budget', text(theirs.Legends.full(theirs.Legends.fromCode(code))) === text(L.full(made)));

// ------------------------------------------------------------- every way of making
ok('a new one starts legal, as a Striker', legal(G.starter()) && text(G.starter().stats) === text(R.PRESETS.striker.stats));
ok('five presets, all legal and all different', Object.keys(R.PRESETS).length === 5 && Object.values(R.PRESETS).every((p) => R.legal(p.stats)) && new Set(Object.values(R.PRESETS).map((p) => text(p.stats))).size === 5);
const answers = [];
for (let a = 0; a < 27; a++) answers.push(G.quiz([a % 3, Math.floor(a / 3) % 3, Math.floor(a / 9)]));
ok('every answer to the three questions is legal', answers.every((q) => R.legal(G.shape(q.weights))));
ok('and they are not all the same player', new Set(answers.map((q) => text(G.shape(q.weights)))).size > 8);
let surprises = true;
for (let i = 0; i < 5000; i++) {
  const { d } = G.surprise(i % 2 ? 'def' : null, true);
  if (!legal(d) || !L.hasAcc(d.look.acc) || (i % 2 && d.pos !== 'def')) surprises = false;
}
ok('5000 surprise rookies are legal', surprises);
ok('an old-rules surprise is not a rookie', !L.isRookie(G.surprise(null).d) && !L.isRookie(G.surprise(null, false).d));

let held = true;
let explained = true;
const d = G.starter();
for (let i = 0; i < 40000; i++) {
  const s = one(L.STATS);
  const was = d.stats[s];
  const v = one([was + 1, was - 1, Math.floor(rnd() * 60) + 45, 99, 0]);
  const why = G.setStat(d, s, v);
  if (L.STATS.some((k) => d.stats[k] < R.LOW || d.stats[k] > R.HIGH) || sum(d.stats) > R.POINTS || L.STATS.filter((k) => d.stats[k] === R.HIGH).length > R.TOPS) held = false;
  if (v > was && d.stats[s] <= was && !why) explained = false;
}
ok('40000 rating changes stay inside the rookie limits', held);
ok('a rating that will not go up says why', explained);
const why = (stats, s, v) => G.setStat({ stats: Object.assign({}, stats), rk: 1 }, s, v);
ok('no points left', /No points left/.test(why(R.PRESETS.striker.stats, 'str', 69)));
ok('one 80 only', /Only one/.test(why({ spd: 80, sho: 79, pas: 70, skl: 70, str: 65 }, 'sho', 80)));
ok('80 is the most', /80 is the most/.test(why(R.PRESETS.striker.stats, 'sho', 81)));

// ------------------------------------------------------------------ the screens
// The same pretend canvas as tools/workshopcheck.js: it remembers the words.
function paper() {
  let st = { x: 0, y: 0, sx: 1, sy: 1, font: '10px x', align: 'left' };
  const stack = [];
  const words = [];
  const px = () => Number(/(\d+(\.\d+)?)px/.exec(st.font)[1]);
  const wide = (t) => Array.from(String(t)).length * px() * (st.font.includes('Impact') ? 0.52 : 0.48);
  const gradient = { addColorStop() {} };
  const o = {
    words,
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
    set font(v) {
      st.font = v;
    },
    get font() {
      return st.font;
    },
    set textAlign(v) {
      st.align = v;
    },
    measureText: (t) => ({ width: wide(t) }),
    fillText(t, x, y) {
      const width = wide(t) * st.sx;
      const left = st.x + x * st.sx - (st.align === 'center' ? width / 2 : st.align === 'right' ? width : 0);
      const mid = st.y + y * st.sy;
      const size = px() * st.sy;
      words.push({ s: String(t), left, right: left + width, top: mid - size / 2, bottom: mid + size / 2, size });
    },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  };
  return new Proxy(o, { get: (t, k) => (k in t ? Reflect.get(t, k) : () => {}), set: (t, k, v) => (Reflect.set(t, k, v), true) });
}

// A device with these on the shelf.
function device(list, mem) {
  const v = game({ store: mem || {} });
  const Z = v.FS.Legends;
  if (list) {
    Z.store = Z.cleanStore({ list });
    Z.save();
    Z.load();
  }
  const S = v.FS.Workshop.state;
  v.S = S;
  v.Z = Z;
  v.wait = () => v.FS.Workshop.step({}, 0.3);
  v.items = () => Array.from(v.FS.Workshop.walk.items());
  v.ids = () => v.items().map((b) => b.id);
  v.find = (id) => v.items().find((b) => b.id === id);
  v.tap = (id, x) => {
    v.wait();
    const b = v.find(id);
    if (!b) throw new Error('no ' + id + ' among ' + v.ids().join(' '));
    const tx = x === undefined ? b.x + b.w / 2 : x;
    v.FS.Workshop.tap(tx, b.y + b.h / 2);
    if (b.share) v.FS.Workshop.click(tx, b.y + b.h / 2);
  };
  v.key = (k) => v.FS.Workshop.step({ [k]: true }, 0.3);
  // Arrows to an item, then Enter. Items that use left and right are not crossed that way.
  v.press = (id) => {
    const Wk = v.FS.Workshop.walk;
    if (!S.keys) v.key('down'); // the first arrow only shows where you are
    const list = v.items();
    const start = Wk.focused(list);
    const seen = new Map([[start.id, []]]);
    const queue = [start];
    for (const b of queue) {
      for (const [k, dx, dy] of [['right', 1, 0], ['left', -1, 0], ['down', 0, 1], ['up', 0, -1]]) {
        if (dx && b.adjust) continue;
        const to = Wk.toward(list, b, dx, dy);
        if (to && !seen.has(to.id)) {
          seen.set(to.id, seen.get(b.id).concat(k));
          queue.push(to);
        }
      }
    }
    if (!seen.has(id)) throw new Error('arrows never reach ' + id);
    for (const k of seen.get(id)) v.key(k);
    if (Wk.focused(v.items()).id !== id) throw new Error('arrows did not land on ' + id);
    v.wait();
    v.key('ok');
  };
  v.said = () => {
    const ctx = paper();
    v.FS.Workshop.draw(ctx);
    return ctx.words;
  };
  v.says = (t) => v.said().some((q) => q.s.includes(t));
  return v;
}
const stored = (v) => JSON.parse(v.localStorage.getItem('fightsoccer.legends') || '{"list":[]}').list;
const oldOne = () => L.clean(fx0.imported());

for (const by of ['tap', 'press']) {
  const v = device([]);
  v.FS.Workshop.open();
  v[by]('new');
  ok(by + ': a new Legend is a rookie with the five presets', v.S.view === 'make' && legal(v.S.d) && text(v.S.d.stats) === text(R.PRESETS.striker.stats));
  v[by]('next');
  ok(by + ': presets and HELP ME stand where the ready builds did', ['preset0', 'preset1', 'preset2', 'preset3', 'preset4', 'help'].every((id) => v.ids().includes(id)) && !v.ids().includes('build0'), v.ids());
  Object.keys(R.PRESETS).forEach((id, i) => {
    v[by]('preset' + i);
    ok(by + ': ' + id, legal(v.S.d) && text(v.S.d.stats) === text(R.PRESETS[id].stats) && v.find('preset' + i).sel);
  });
  v[by]('help');
  for (let q = 0; q < 3; q++) v[by]('q' + (q % 3));
  ok(by + ': the three questions', legal(v.S.d) && !v.S.quiz);
  v[by]('lucky');
  ok(by + ': surprise me', legal(v.S.d) && v.S.step === 4);
  v[by]('save');
  ok(by + ': saved as a rookie', stored(v).length === 1 && legal(stored(v)[0]) && v.S.view === 'home', stored(v));
  v[by]('copy');
  ok(by + ': a copy is a rookie too', stored(v).length === 2 && stored(v).every(legal));
  v[by]('edit');
  ok(by + ': editing keeps him a rookie', v.S.d.rk === 1);
}

// Points left over: said, never fixed behind the player's back.
{
  const v = device([]);
  v.FS.Workshop.open();
  v.tap('new');
  v.tap('next');
  v.tap('sho-');
  v.tap('sho-');
  ok('taking points leaves them to spend', sum(v.S.d.stats) === R.POINTS - 2 && v.says('POINTS LEFT'));
  v.tap('step4');
  for (const id of ['save', 'try', 'share']) {
    v.tap(id);
    ok(id + ' with points left asks first', !!v.S.modal && v.S.modal.title === '2 POINTS NOT SPENT' && stored(v).length === 0 && v.FS.App.state === 'legends', v.S.modal);
    v.key('back');
  }
  v.tap('save');
  v.tap('m1');
  ok('"I will do it" goes to the ratings, unchanged', v.S.step === 1 && sum(v.S.d.stats) === R.POINTS - 2);
  v.tap('step4');
  v.tap('save');
  v.tap('m0');
  ok('"spend them" spends them and nothing is saved yet', legal(v.S.d) && stored(v).length === 0);
  v.tap('save');
  ok('then it saves', stored(v).length === 1 && legal(stored(v)[0]));
}

// The rating step on screen: what is left, the limits, what comes next.
{
  const v = device([]);
  v.FS.Workshop.open();
  v.tap('new');
  v.tap('next');
  const top = v.FS.CareerGrowth.under('rookie').preview(v.S.d.stats, 'sho');
  const words = v.said();
  for (const t of ['POINTS LEFT', '65 to 80  ·  only one 80', 'LEVEL 2 BRINGS: TRAINING', 'ALWAYS TRAIN SHOOTING,', 'AND AT LEVEL 10 HE HAS', 'SHOOTING ' + top.stats.sho + '  ·  OVERALL ' + top.ovr]) {
    const q = words.find((p) => p.s === t);
    ok('the ratings step says "' + t + '", big enough and on screen', !!q && q.size >= 19.9 && q.left >= 0 && q.right <= 1280, q || words.map((p) => p.s));
  }
  const seen = [v.FS.Workshop.walk.focused(v.items())];
  const list = v.items();
  for (const b of seen) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const to = v.FS.Workshop.walk.toward(list, b, dx, dy);
    if (to && !seen.includes(to)) seen.push(to);
  }
  ok('arrows reach everything on it', list.every((b) => seen.includes(b)), list.filter((b) => !seen.includes(b)).map((b) => b.id));
  ok('nothing on it overlaps', list.every((a) => list.every((b) => a === b || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)));

  // Fingers anywhere: sliders and buttons.
  let held2 = true;
  const moves = dice(11);
  for (let i = 0; i < 20000; i++) {
    const s = L.STATS[Math.floor(moves() * 5)];
    const id = s + ['', '+', '-'][Math.floor(moves() * 3)];
    v.tap(id, id === s ? 624 + moves() * 496 : undefined);
    const st = v.S.d.stats;
    if (L.STATS.some((k) => !Number.isInteger(st[k]) || st[k] < 65 || st[k] > 80) || sum(st) > 375 || L.STATS.filter((k) => st[k] === 80).length > 1) held2 = false;
  }
  ok('20000 touches of the sliders stay inside the limits', held2, v.S.d.stats);
  v.S.d.stats = Object.assign({}, R.PRESETS.striker.stats);
  v.tap('str+');
  ok('a blocked step says why on screen', v.says('No points left'));
  v.tap('spd-');
  v.tap('spd+');
  v.tap('pas-');
  v.tap('spd+');
  v.tap('spd+');
  ok('and so does the second 80', v.says('Only one rating can be 80'), v.S.toast);
}

// The power step leaves a rookie's points alone.
{
  const v = device([]);
  v.FS.Workshop.open();
  v.tap('new');
  v.tap('next');
  v.tap('preset3');
  v.tap('next');
  const before = text(v.S.d.stats);
  v.tap('act4');
  v.tap('size2');
  v.tap('cost0');
  ok('the biggest power changes no rating and asks nothing', text(v.S.d.stats) === before && !v.S.modal && v.S.d.power.act === 'grow' && v.S.d.power.size === 3, v.S.d);
  ok('and it says the power starts small', v.says('IN A ROOKIE CAREER IT') && v.says('STARTS SMALL AND GROWS'));
  v.Z.store.powers = [v.Z.cleanPower({ act: 'wave', fx: 'freeze', size: 3, name: 'TIDE' })];
  v.tap('tab1');
  v.tap('mine0');
  ok('nor does a power won earlier', text(v.S.d.stats) === before && v.S.d.power.name === 'TIDE');
  v.tap('out');
  v.tap('m1');
  ok('leaving part-way saves nothing and loses nothing', v.S.view === 'home' && stored(v).length === 0);
}

// Looking and leaving straight away asks nothing.
{
  const v = device([]);
  v.FS.Workshop.open();
  v.tap('new');
  v.tap('back');
  ok('out of an untouched new one without a question', v.S.view === 'home' && !v.S.modal);
}

// An old design: still old when edited, and a rookie is a second one.
{
  const v = device([oldOne()]);
  const raw = v.localStorage.getItem('fightsoccer.legends');
  v.FS.Workshop.open();
  v.tap('edit');
  v.tap('next');
  ok('an old design is edited under the old rules', !L.isRookie(v.S.d) && v.ids().includes('build0') && !v.ids().includes('preset0') && text(v.S.d.stats) === text(oldOne().stats));
  v.tap('out');
  ok('opening and closing it writes nothing', v.localStorage.getItem('fightsoccer.legends') === raw);
  for (const by of ['tap', 'press']) {
    v[by]('rookie');
    const r = L.toRookie(oldOne());
    const words = v.said();
    ok(by + ': before and after are both shown first', v.S.view === 'rookie' && stored(v).length === 1 && ['NOW', 'AS A ROOKIE', 'OVERALL ' + v.Z.star(oldOne()).ovr, 'OVERALL ' + v.Z.star(r).ovr].every((t) => words.some((q) => q.s === t)) && [99, 61, r.stats.sho].every((n) => words.some((q) => q.s === String(n))), words.map((q) => q.s));
    const small = words.filter((q) => q.s.trim() && (q.size < 19.9 || q.left < 0 || q.right > 1280 || q.top < 0 || q.bottom > 720));
    ok('its words are big enough and on screen', !small.length, small);
    const clash = words.filter((q, i) => words.slice(i + 1).some((p) => p.s !== q.s && q.left < p.right - 1 && p.left < q.right - 1 && q.top < p.bottom - 1 && p.top < q.bottom - 1));
    ok('and not on top of each other', !clash.length, clash.map((q) => q.s));
    v.key('back');
    ok(by + ': backing out makes nothing', v.S.view === 'home' && v.localStorage.getItem('fightsoccer.legends') === raw);
  }
  v.press('rookie');
  v.press('make');
  const list = stored(v);
  ok('making it adds a second design', list.length === 2 && legal(list[1]) && v.S.view === 'home' && v.Z.store.cur === 1, list);
  ok('and the first is as it was', text(list[0]) === text(oldOne()));
  ok('a rookie has no rookie button, and its card says so', !v.ids().includes('rookie') && v.says('ROOKIE'));
  const home = v.said().filter((q) => q.s === 'ROOKIE');
  ok('the tag is big enough', home.length === 1 && home[0].size >= 19.9, home);
  v.tap('card0');
  ok('the old one still offers it', v.ids().includes('rookie'));
  const boxes = v.items();
  ok('the buttons stay apart and big', boxes.every((a) => a.w >= 60 && a.h >= 60 && boxes.every((b) => a === b || a.x + a.w + 11 < b.x || b.x + b.w + 11 < a.x || a.y + a.h + 11 < b.y || b.y + b.h + 11 < a.y)));
}

// A full shelf: explained, and nothing lost.
{
  const list = Array.from({ length: 6 }, (q, i) => Object.assign(oldOne(), { num: i + 1 }));
  const v = device(list);
  const raw = v.localStorage.getItem('fightsoccer.legends');
  v.FS.Workshop.open();
  v.tap('rookie');
  ok('a full shelf says so before anything', v.says('Your shelf is full'));
  v.tap('make');
  ok('and pressing anyway changes nothing', v.S.view === 'rookie' && v.localStorage.getItem('fightsoccer.legends') === raw);
  v.tap('no');
  ok('back out again', v.S.view === 'home');
  let got;
  v.FS.Workshop.makeFor((l) => (got = l), 'rookie');
  v.tap('step4');
  v.tap('save');
  ok('a captain is still made with a full shelf, for the career only', legal(got) && v.localStorage.getItem('fightsoccer.legends') === raw, got);
}

// makeFor: the career's own rules.
for (const rules of ['rookie', 'classic', undefined]) {
  const v = device([]);
  let got;
  v.FS.Workshop.open();
  v.FS.Workshop.makeFor((l) => (got = l), rules);
  v.tap('next');
  const rookie = rules === 'rookie';
  ok('makeFor ' + rules + ': the right builds', v.ids().includes(rookie ? 'preset0' : 'build0') && !v.ids().includes(rookie ? 'build0' : 'preset0'));
  v.tap('lucky');
  if (rookie) {
    v.tap('try');
    const him = v.FS.legendStars[0];
    ok('a rookie captain is tried as he will start: small, with a small power', !!him && sum(him.stats) === R.POINTS && him.sig.w.size === 1, him);
    v.FS.App.toTitle();
  }
  v.tap('save');
  ok('makeFor ' + rules + ': what the career gets', rookie ? legal(got) : !!got && !L.isRookie(got) && L.left(got) === 0, got);
}

// Outside a career: try-out, quick draft, two players, online.
{
  const rookieOne = Object.assign(G.starter(), { n: 'Pepa' });
  const second = Object.assign(L.toRookie(fx0.imported()), { n: 'Bo' });
  const v = device([rookieOne, second]);
  const full = (l) => text(v.Z.full(l).stats);
  const on = () => v.FS.legendStars.map((s) => s && text(s.stats));
  v.FS.Workshop.open();
  v.tap('try');
  ok('try it: the full budget', on()[0] === full(rookieOne), on());
  v.FS.App.toTitle();
  const App = v.FS.App;
  App.cfg.stars = 3;
  App.cfg.mode = 0;
  App.foe = null;
  App.kick(false);
  ok('quick Legends draft: the full budget', on()[0] === full(rookieOne) && sum(v.FS.legendStars[0].stats) > R.POINTS, on());
  App.cfg.mode = 1;
  App.kick(false);
  ok('two players on one device: both', on()[0] === full(rookieOne) && on()[1] === full(second), on());
  App.toTitle();
  // The boss ladder.
  v.FS.Ladder.fight(v.FS.Ladder.BOSSES[0].id);
  ok('the boss ladder: the full budget', on()[0] === full(rookieOne) && on()[1] === text(v.Z.star(v.FS.Ladder.BOSSES[0].legend).stats), on());
  App.toTitle();
  // Online: what goes out and what comes in.
  const N = v.FS.Net;
  const sent = [];
  N.send = (m) => sent.push(JSON.parse(JSON.stringify(m)));
  N.role = 'host';
  N.status = 'connected';
  App.cfg.mode = 2;
  App.cfg.stars = 3;
  App.state = 'setup';
  N.onEvent('legend', { t: 'legend', c: L.toCode(second) });
  const cfg = sent.filter((m) => m.t === 'cfg').pop();
  ok('online sends both with the full budget and no rookie mark', !!cfg && cfg.l.every((c) => parts(c).length === 8) && text(v.Z.fromCode(cfg.l[0]).stats) === full(rookieOne) && text(v.Z.fromCode(cfg.l[1]).stats) === full(second), cfg && cfg.l.map((c) => parts(c)[5]));
  N.role = 'guest';
  N.onEvent('cfg', { t: 'cfg', c: App.cfg, l: [L.toCode(rookieOne), L.toCode(second)] });
  const heard = App.preview();
  ok('and a rookie code that arrives is filled out too', !!heard && text(heard[0].stats) === full(rookieOne) && text(heard[1].stats) === full(second), heard);
  ok('the saved ones are not changed by any of it', stored(v).every(legal) && stored(v).length === 2);
}

// Links, two tabs, and storage that refuses.
{
  const v = device([oldOne()]);
  v.FS.Workshop.open();
  v.FS.App.state = 'legends';
  v.FS.Workshop.pending = { l: L.fromCode(L.toCode(made)) };
  v.FS.Workshop.poll();
  ok('a rookie by link says he is one', v.S.view === 'offer' && v.says('ROOKIE'));
  v.tap('keep');
  ok('and is kept as one', stored(v).length === 2 && legal(stored(v)[1]) && text(stored(v)[0]) === text(oldOne()));

  const mem = {};
  const a = device([oldOne()], mem);
  const b = device(null, mem);
  b.FS.Workshop.open();
  a.FS.Workshop.open();
  a.tap('new');
  a.tap('step4');
  a.tap('save');
  b.tap('rookie');
  b.tap('make');
  ok('two tabs: a new rookie and a rookie version both survive', stored(b).length === 3 && stored(b).filter(legal).length === 2 && stored(b).some((l) => text(l) === text(oldOne())), stored(b));

  const c = device([oldOne()]);
  const raw = c.localStorage.getItem('fightsoccer.legends');
  c.FS.Workshop.open();
  c.breakStore = true;
  c.tap('rookie');
  c.tap('make');
  ok('storage that refuses: the rookie lasts in memory, and is said to', c.Z.store.list.length === 2 && c.says('until you close the page'));
  ok('and what was saved is untouched', c.localStorage.getItem('fightsoccer.legends') === raw);
  c.tap('new');
  c.tap('step4');
  c.tap('save');
  ok('the same for a new one', c.Z.store.list.length === 3 && c.localStorage.getItem('fightsoccer.legends') === raw);
}

console.log(bad ? 'FAILED' : 'OK');
process.exit(bad ? 1 : 0);
