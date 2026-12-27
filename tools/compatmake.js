'use strict';
// Makes tools/compatsaves.json: devices as older versions of the game really left them.
// Each version is taken out of git into a folder of its own, its own engine is loaded, and
// the computer plays it. Nothing here writes a save by hand, and none is anybody's.
//   node tools/compatmake.js              all of them, side by side (about a minute)
//   node tools/compatmake.js v14 w1       only these versions, the others stay
// The same commits give the same saves: every die is seeded and the clock stands still.
// What the saves are for, and how to read them: tools/compatkit.js.
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { execFileSync, spawn } = require('child_process');
const K = require('./compatkit.js');

const ROOT = path.join(__dirname, '..');
const DAY = 20450; // days since 1970 every one of these careers is played on
const seeded = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// ---------------------------------------------------------------- one old game
// The files of that commit, in a new folder of the system's own. The caller takes it away.
function checkout(commit) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-compat-'));
  const tar = path.join(dir, 'game.tar');
  execFileSync('git', ['archive', '-o', tar, commit, 'index.html', 'js'], { cwd: ROOT });
  // By name and from inside, so that a Windows path is never read as another machine's.
  execFileSync('tar', ['-xf', 'game.tar'], { cwd: dir });
  fs.unlinkSync(tar);
  return dir;
}

// That game on a storage. Today's headless.js with the old files under it.
function load(dir, store, seed) {
  const scripts = fs.readFileSync(path.join(dir, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1).split('?')[0]);
  const w = require('./headless.js')({
    store, scripts: [], console: { log() {}, warn() {}, error() {}, info() {} },
  });
  const M = vm.runInContext('Math', w);
  M.random = seeded(seed);
  vm.runInContext('Date.now = () => ' + (DAY * 864e5 + 432e5), w);
  for (const f of scripts) new vm.Script(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }).runInContext(w);
  if (w.FS.CareerHistory) w.FS.CareerHistory.today = () => DAY;
  return { w, FS: w.FS, store, dice: (n) => (M.random = seeded(n)) };
}

// Somebody playing that game. slot: 'rookie' where there is one.
function player(g, o) {
  const { FS, w } = g;
  const rng = seeded(o.seed * 7919 + 13);
  const c = FS.Career.create({ slot: o.slot, storage: w.localStorage, random: seeded(o.seed * 104729 + 7) });
  c.load();
  const p = { c, FS, g, n: 0 };
  const Ch = FS.CareerChapters;
  // Older games did not say whether a chapter runs itself, nor how far it had come.
  const v = () => {
    const q = c.view();
    if (q && q.chapter && q.chapter.own === undefined && Ch) {
      const ch = Ch.get(q.chapter.id);
      q.chapter.own = typeof ch.plan === 'function';
      if (q.chapter.own) q.chapter.done = ch.summary ? ch.summary(c.own.view && JSON.parse(g.store[K.KEYS.classic]).chapters[q.chapter.id].state || ch.fresh()).done : (c.own.view(q.chapter.id) || {}).at;
    }
    if (q && q.offer && !q.pack) q.pack = { offer: q.offer }; // version 1 had only the cards
    return q;
  };
  p.v = v;
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const need = (what, ok) => {
    if (!ok) throw new Error(o.name + ': ' + what);
    return ok;
  };
  p.start = (home, friend) => need('no start', c.start(home || 'barcelona', friend));

  // One real match, both sides the computer's. Yours is a good one, so the story gets on.
  p.match = function (what) {
    const q = v();
    const own = q.chapter && q.chapter.own && !(what && (what.scout || what.challenge));
    const id = q.chapter && q.chapter.id;
    const plan = own ? c.own.begin(id, what || {}) : c.begin(what);
    if (!plan) return null;
    g.dice(o.seed * 1000003 + ++p.n * 7907);
    const m = need('the match would not start: ' + plan.fixture, FS.CareerMatch.start(plan, { fight: 0, replay: false }));
    const ch = Ch && Ch.get(plan.chapter);
    if (own && ch.dress) ch.dress(m, plan);
    if (m.seats) for (const s of m.seats) s.ctrl = null;
    if (m.seats) m.seats.length = 0;
    m.teams[0].human = null;
    const mine = FS.DIFF[o.base || 'hard'];
    for (const f of ['speedOf', 'aiOutfield', 'aiKeeper', 'aiPen']) {
      const real = m[f];
      if (real) m[f] = function (who, ...rest) {
        const theirs = m.diff;
        if (who.team === 0) m.diff = mine;
        try {
          return real.call(this, who, ...rest);
        } finally {
          m.diff = theirs;
        }
      };
    }
    for (let i = 0; i < 900 * 60 && !m.done; i++) m.update(1 / 60);
    need('never finished: ' + plan.fixture, m.done);
    const r = FS.CareerMatch.result(m);
    const facts = own ? ch.report(m) : null;
    FS.CareerMatch.end();
    return need('did not count: ' + plan.fixture, own ? c.own.finish(r, facts) : c.finish(r));
  };
  // One thing that waits between matches. o.keep: 'packs' or 'training' are left waiting.
  p.chore = function () {
    const q = v();
    const must = q.stage === 'pack' || q.stage === 'signing';
    if (q.pack && (must || o.keep !== 'packs')) {
      if (q.pack.offer === null) return need('no theme', c.theme(q.pack.id, pick(q.pack.themes).id));
      const best = Array.from(q.pack.offer).sort((a, b) => b.ovr - a.ovr)[0];
      const weak = q.team.full && q.team.bench.slice().sort((a, b) => a.ovr - b.ovr)[0];
      return need('no signing', c.choose(best.id, q.pack.id, weak ? weak.id : undefined));
    }
    if (q.stage === 'captain') return need('no captain', c.captain(o.captain ? o.captain(FS) : null));
    if (o.keep !== 'training') for (const k of q.training || []) {
      const got = c.choice(k);
      return need('no training', c.train(k, pick(got.options.filter((x) => !x.off)).id));
    }
    if (!q.chapter || !q.chapter.own) return false;
    const id = q.chapter.id;
    const own = c.own.view(id);
    if (own.offer && own.offer.cards) return c.own.act(id, { a: 'sign', id: own.offer.cards[0].id }) || c.own.act(id, { a: 'walk' });
    if (id === 'par' && own.at >= 1 && !own.look.id) return c.own.act(id, { a: 'dress', id: 'feet' });
    if (id === 'par' && own.at === 7 && own.atelier && !own.atelier.sewn) return c.own.act(id, { a: 'sew', cloth: 'bell', cut: 0, wear: true });
    return false;
  };
  p.chores = () => {
    for (let i = 0; i < 300; i++) if (!p.chore()) return true;
    throw new Error(o.name + ': never done');
  };
  p.next = function () {
    p.chores();
    const q = v();
    if (q.stage === 'cleared') {
      const on = (q.chapters || []).find((x) => x.state === 'open' && !(o.skip || []).includes(x.id));
      return !!on && c.travel(on.id);
    }
    const own = q.chapter && q.chapter.own ? c.own.view(q.chapter.id) : null;
    const fork = own && own.stage === 'post' ? (own.posts || []).filter((x) => x.state === 'open') : [];
    return !!need('nothing to play', p.match(fork.length ? { e: pick(fork).e } : undefined));
  };
  // Plays on until stop(view) is true between two matches, or until the road ends.
  p.until = (stop) => {
    for (let i = 0; i < 120; i++) {
      p.chores();
      if (stop(v())) return p;
      if (!p.next()) return need('the road ended', stop(v())) && p;
    }
    throw new Error(o.name + ': still going');
  };
  p.won = (id) => p.until((q) => (q.chapters ? q.chapters.some((x) => x.id === id && x.state !== 'open' && x.state !== 'locked') && q.chapter.id === id && q.stage === 'cleared' : q.stage === 'cleared'));
  // n matches beside the story: scouting, challenges, replays.
  p.side = function (n) {
    for (let i = 0; i < n; i++) {
      p.chores();
      const q = v();
      const free = c.missions().filter((x) => x.state === 'open');
      if (!q.scouting && free.length) c.target(pick(free).star.id);
      if (i % 3 === 0 && c.rivalry().challenge) {
        const r = c.rivalry();
        if (r.challenge.kind === 'stake' && !r.challenge.star && r.stakes.length) c.stake(r.stakes[0].id);
        if (p.match({ challenge: true })) continue;
      }
      if (v().scouting && i % 3 !== 2 && p.match({ scout: true })) continue;
      const again = v().summary && v().summary.replay;
      if (again) p.match(again.e ? { e: again.e, leg: again.leg } : { fx: again.fx });
    }
    p.chores();
    return p;
  };
  // Switches everybody who can to something that is not his first.
  p.equip = function () {
    const q = v().team;
    let n = 0;
    for (const k of ['captain', q.gk.id].concat(q.out.map((x) => x.id))) {
      const m = c.powers(k).moves.filter((x) => x.state === 'open').pop();
      if (m && c.equip(k, m.id)) n++;
    }
    need('nobody could switch', n);
    return p;
  };
  p.need = need;
  return p;
}

// ---------------------------------------------------------------- made-up people
const LOOK = { skin: 2, hair: 'afro', hc: '#1a1410', beard: '', stache: false, acc: '', ac: '#ff2e88' };
const design = (n, num, act, fx, stats) => ({ n, num, pos: num % 2 ? 'fwd' : 'def', look: LOOK, stats, perk: 'speed', power: { act, fx, size: 2, cost: 'tired', name: n.toUpperCase() + ' SPECIAL', shout: '¡ÉPA!', color: '#ffd60a', icon: '🔑' } });
const MADE = [
  design('Tía Turbo', 9, 'dash', 'dizzy', { spd: 90, sho: 78, pas: 76, skl: 80, str: 72 }),
  design('Señor Ñu', 4, 'wall', 'freeze', { spd: 74, sho: 75, pas: 80, skl: 74, str: 92 }),
  design('Zoë', 7, 'shot', 'knock', { spd: 80, sho: 92, pas: 74, skl: 76, str: 73 }),
  design('Big Ben', 2, 'wave', 'slip', { spd: 73, sho: 76, pas: 75, skl: 73, str: 95 }),
  design('Kiki', 11, 'grow', 'dizzy', { spd: 88, sho: 80, pas: 78, skl: 82, str: 72 }),
  design('東京', 10, 'blast', 'freeze', { spd: 79, sho: 81, pas: 84, skl: 88, str: 73 }),
];
const made = (i) => (FS) => FS.Legends.clean(JSON.parse(JSON.stringify(MADE[i])));
// A friend's: only ever seen as a link.
const fromLink = (FS) => FS.Legends.fromCode(FS.Legends.toCode(FS.Legends.clean(JSON.parse(JSON.stringify(MADE[2])))));
// A shelf as full as it gets, a box of powers, bosses beaten, a practice streak.
function shelf(g) {
  const L = g.FS.Legends;
  L.store.list = MADE.map((q, i) => made(i)(g.FS));
  for (const q of L.store.list) L.keepPower(Object.assign({}, q.power, { name: q.power.name.slice(0, 12) + ' 2' }));
  L.save();
  for (const id of Object.keys((g.FS.Ladder || {}).BOSSES || {}).slice(0, 2)) L.result({ won: true, drew: false, diff: 'normal', boss: id });
  g.store[K.KEYS.practice] = JSON.stringify(Object.assign({}, g.FS.App && g.FS.App.prac, { best: 14 }));
}
const HOME = (FS) => ({ custom: { name: 'Los Primos', crew: 'Cousins United', kit: Array.isArray(FS.Career.KITS) ? 0 : Object.keys(FS.Career.KITS)[0], rival: 'Las Primas', rivalCrew: 'The Other Side', rivalKit: Array.isArray(FS.Career.KITS) ? 1 : Object.keys(FS.Career.KITS)[1] } });

// ---------------------------------------------------------------- the devices
// era: { name: [about, (new device) => {...}] }. d.play(o): a career on this device. d.game: the game itself.
const at = (ch, n) => (q) => q.chapter.id === ch && q.stage === 'match' && (q.chapter.own ? q.chapter.done === n : q.fixture.id === n);
const R = 'rookie';
const RECIPES = {
  legends: {
    shelf: ['six Legends, a box of powers, two bosses beaten, a practice streak', (d) => shelf(d.game)],
  },
  v1: {
    pack: ['Rio, the first pack waiting', (d) => d.play({ seed: 2, keep: 'packs' }).start('barcelona') && d.p.match()],
    custom: ['Rio, a Legend of their own as captain, the final next', (d) => { shelf(d.game); d.play({ seed: 3, captain: made(0) }).start('brazil'); d.p.until((q) => q.stage === 'match' && q.fixture.n === 5 && q.captain && q.captain.custom !== false); }],
    cleared: ['Rio won', (d) => d.play({ seed: 4 }).start('madrid') && d.p.won('rio')],
  },
  v14: {
    packs: ['Rio won, every pack that can wait is waiting', (d) => d.play({ seed: 5, keep: 'packs' }).start('milan') && d.p.won('rio')],
    training: ['Buenos Aires half way, nobody has chosen any training', (d) => d.play({ seed: 6, keep: 'training' }).start('mexico') && d.p.until(at('bue', 4))],
    home: ['a home of their own, a friend’s Legend as captain, Buenos Aires won, a lot of scouting', (d) => { d.play({ seed: 7, captain: fromLink }).start(HOME(d.game.FS)); d.p.won('bue').side(24); }],
  },
  v30: {
    paris: ['Paris half way, their own captain, a full shelf', (d) => { shelf(d.game); d.play({ seed: 8, captain: made(1) }).start('argentina'); d.p.until(at('par', 5)); }],
    champion: ['Paris won and years of side matches', (d) => d.play({ seed: 9 }).start('barcelona') && d.p.won('par').side(45)],
    open: ['a match was begun and the page closed', (d) => { d.play({ seed: 10 }).start('turin'); d.p.until(at('rio', 'rematch')); d.p.need('no plan', d.p.c.begin()); }],
  },
  w1: {
    rio: ['Rookie, Rio won, packs waiting', (d) => d.play({ slot: R, seed: 11, keep: 'packs' }).start('usa') && d.p.won('rio')],
    both: ['a Classic career, a Rookie one with a friend’s Legend as captain, and one Rookie career that was replaced', (d) => {
      shelf(d.game);
      d.play({ seed: 12 }).start('barcelona');
      d.p.until(at('bue', 3));
      d.play({ slot: R, seed: 13 }).start('spain');
      d.p.until(at('rio', 'turbo'));
      d.play({ slot: R, seed: 14, captain: fromLink }).start('portugal');
      d.p.until(at('bue', 2));
    }],
    champion: ['Rookie, Paris won, training redone', (d) => { d.play({ slot: R, seed: 15 }).start('london'); d.p.won('par').side(9); d.p.need('no retrain', d.p.c.retrain('captain')); d.p.chores(); }],
  },
  w2: {
    switched: ['Rookie, Paris half way, switched moves on', (d) => { d.play({ slot: R, seed: 16, captain: made(0) }).start('brazil'); d.p.until(at('par', 3)).equip(); }],
    champion: ['Rookie, Paris won, challenges done, a full bench', (d) => { d.play({ slot: R, seed: 17 }).start('colombia'); d.p.won('par').side(36).equip(); }],
    training: ['Rookie, Buenos Aires, training never chosen', (d) => d.play({ slot: R, seed: 18, keep: 'training' }).start('venezuela') && d.p.until(at('bue', 5))],
  },
  w3a: {
    tour: ['Rookie, the Legend Tour half way', (d) => d.play({ slot: R, seed: 19 }).start('manchester') && d.p.until(at('tour', 2)).equip()],
    toured: ['Rookie, the Tour won, its emblem on', (d) => { d.play({ slot: R, seed: 20 }).start('madrid'); d.p.won('tour'); d.p.need('no emblem', d.p.c.wear('tour')); }],
  },
  w3b: {
    named: ['Rookie, the Tour won, a nickname worn, a captain with a style, a full shelf', (d) => {
      shelf(d.game);
      d.play({ slot: R, seed: 21, captain: (FS) => Object.assign(made(4)(FS), { voice: 'joker', cel: 'showman' }) }).start('barcelona');
      d.p.won('tour').side(20).equip();
      const c = d.p.c;
      let worn = 0;
      for (const k of ['captain'].concat(d.p.v().team.out.map((q) => q.id), d.p.v().team.gk.id)) {
        const t = c.titles(k).list.find((q) => q.state === 'open');
        if (t && c.title(k, t.id)) worn++;
      }
      d.p.need('no nickname', worn);
    }],
    rio: ['Rookie, still in Rio', (d) => d.play({ slot: R, seed: 22 }).start('milan') && d.p.until(at('rio', 'salsa'))],
  },
  crew: {
    both: ['Classic and Rookie, Paris won in both', (d) => { d.play({ seed: 23 }).start('argentina'); d.p.won('par'); d.play({ slot: R, seed: 24, captain: made(5), skip: ['tour'] }).start('mexico'); d.p.won('par'); }],
  },
  ven: {
    trip: ['Rookie, Venezuela half way', (d) => d.play({ slot: R, seed: 25, skip: ['tour'] }).start('venezuela') && d.p.until(at('ven', 4))],
    champion: ['Classic, Venezuela won', (d) => d.play({ seed: 26 }).start('colombia') && d.p.won('ven')],
  },
};
// One family's tablet: the same storage through every version, a little played in each.
const VETERAN = {
  legends: (d) => shelf(d.game),
  v1: (d) => d.play({ seed: 31, captain: made(0) }).start('barcelona') && d.p.won('rio'),
  v14: (d) => d.play({ seed: 32 }).until(at('bue', 5)),
  v30: (d) => d.play({ seed: 33 }).until(at('par', 4)),
  w1: (d) => { d.play({ slot: R, seed: 34 }).start('brazil'); d.p.until(at('bue', 1)); },
  w2: (d) => d.play({ slot: R, seed: 35 }).until(at('par', 2)).equip(),
  w3a: (d) => d.play({ slot: R, seed: 36 }).until(at('tour', 3)),
  w3b: (d) => { d.play({ slot: R, seed: 37 }).won('tour'); d.play({ seed: 38 }).won('par'); },
  crew: (d) => d.play({ slot: R, seed: 39 }).side(6),
  ven: (d) => d.play({ slot: R, seed: 40 }).until(at('ven', 3)),
};

function run(dir, store, name, f) {
  const d = {
    game: load(dir, store, 1),
    play(o) {
      return (d.p = player(d.game, Object.assign({ name }, o)));
    },
  };
  f(d);
  if (d.p && d.p.c.saved === false) throw new Error(name + ' was not saved');
  return store;
}

module.exports = { RECIPES, VETERAN, MADE, checkout, load, player, run, shelf, made, fromLink, seeded };

// ---------------------------------------------------------------- running it
// One era in a process of its own: { saves, codes }. veteran: the store so far, or null.
function era(id, what, store) {
  const e = K.ERAS.find((q) => q.id === id);
  const dir = checkout(e.commit);
  try {
    if (what === 'veteran') return run(dir, store, id + '/veteran', VETERAN[id]);
    if (what === 'codes') {
      const g = load(dir, {}, 1);
      const L = g.FS.Legends;
      const rk = L.toRookie ? MADE.slice(3, 5).map((q, i) => Object.assign(L.toRookie(made(i + 3)(g.FS)), L.VOICES ? { voice: 'iceman', cel: 'joker' } : {})) : [];
      return MADE.slice(0, 3).map((q, i) => made(i)(g.FS)).concat(rk).map((l) => ({ era: id, code: L.toCode(l), legend: l }));
    }
    return run(dir, {}, id + '/' + what, RECIPES[id][what][1]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const child = (args, input) => new Promise((done, fail) => {
  const p = spawn(process.execPath, [__filename, '--one'].concat(args), { cwd: ROOT, stdio: ['pipe', 'pipe', 'inherit'] });
  let out = '';
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', (t) => (out += t));
  p.on('error', fail);
  p.on('close', (code) => (code ? fail(new Error(args.join(' ') + ' failed')) : done(JSON.parse(out))));
  p.stdin.end(JSON.stringify(input || null));
});
async function all(ids) {
  const old = fs.existsSync(K.FILE) ? JSON.parse(fs.readFileSync(K.FILE, 'utf8')) : { saves: {}, codes: [] };
  const jobs = ids.flatMap((id) => Object.keys(RECIPES[id]).concat('codes').map((what) => [id, what]));
  const got = {};
  const work = async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) got[j.join('/')] = await child(j);
  };
  // The veteran goes through every version in turn, whichever were asked for.
  const veteran = async () => {
    let store = {};
    for (const e of K.ERAS) got[e.id + '/veteran'] = store = await child([e.id, 'veteran'], store);
  };
  await Promise.all([veteran()].concat(Array.from({ length: Math.max(1, Math.min(8, os.cpus().length - 2)) }, work)));
  const out = { about: 'Made by tools/compatmake.js. The computer played all of it: no real save is in here.', saves: {}, codes: [] };
  for (const e of K.ERAS) {
    for (const name of Object.keys(RECIPES[e.id]).concat('veteran')) {
      const key = e.id + '/' + name;
      const about = name === 'veteran' ? 'the same device since the first version' : RECIPES[e.id][name][0];
      out.saves[key] = got[key] ? { about, store: got[key] } : old.saves[key];
      console.log(key.padEnd(18) + String(Math.round(JSON.stringify(out.saves[key].store).length / 1024)).padStart(4) + ' KB  ' + about);
    }
    out.codes.push(...(got[e.id + '/codes'] || old.codes.filter((q) => q.era === e.id)));
  }
  fs.writeFileSync(K.FILE, JSON.stringify(out, null, 1) + '\n');
}

module.exports = { checkout, load }; // for tools/compat-oldercheck.js
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === '--one') {
    let input = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (t) => (input += t));
    process.stdin.on('end', () => {
      const got = JSON.stringify(era(args[1], args[2], JSON.parse(input || 'null') || {}));
      process.stdout.write(got);
    });
  } else {
    const bad = args.filter((id) => !RECIPES[id]);
    if (bad.length) throw new Error('no version called ' + bad.join(', '));
    all(args.length ? args : K.ERAS.map((e) => e.id)).catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    });
  }
}
