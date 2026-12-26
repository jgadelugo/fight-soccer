'use strict';
// Careers for the Passport's checks and previews: played through the real career engine
// with made-up matches, the same ones for the same seed. Not a check itself.
//   const kit = require('./passportkit.js');
//   const p = kit.player(mem, { seed: 3 });  // a tab on that storage: { w, FS, c, ... }
//   p.start('brazil'); p.story(9); p.replay(); p.side(20);
//   kit.save('done')                         // the text of a whole career, by name
//   kit.NAMES                                // fresh, first, rio, bue, done, long, old1, old1done, old2, old2done, custom
const game = require('./headless.js');
const kit21 = require('./legend21kit.js');

const KEY = 'fightsoccer.career.v2';
const OLD = 'fightsoccer.career.v1';
const DAY = 864e5;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COUNTS = ['goals', 'assists', 'own', 'shots', 'saves', 'steals', 'blocks', 'fights', 'lost', 'skills', 'specials', 'specialGoals', 'green', 'greenGoals', 'chips', 'volleys', 'items', 'touches', 'yellow', 'red', 'hurt'];
const line = (key, team, place, pos) => COUNTS.reduce((o, k) => ((o[k] = 0), o), { key, team, place, pos, legend: key === 'captain', winner: 0 });

// The report FS.Tally would write for goals scored in this order.
// goals: [[team, key, assist or null, clock, { own, special }]]. o: { saves: {key: n}, fights: {key: n}, duration }
function report(FS, plan, goals, o) {
  o = o || {};
  const pos = (id) => (FS.STARS.find((s) => s.id === id) || { pos: 'fwd' }).pos;
  const players = plan.sides.flatMap((side, t) => [line(side.gk, t, 0, 'gk'), line('captain', t, 1, 'fwd')].concat(side.out.map((id, i) => line(id, t, 2 + i, pos(id)))));
  const of = (team, key) => players.find((q) => q.team === team && q.key === key);
  const score = [0, 0];
  let trailed = 0;
  let led = 0;
  const list = goals.map(([team, key, assist, clock, x]) => {
    x = x || {};
    score[team]++;
    trailed = Math.max(trailed, score[1] - score[0]);
    led = Math.max(led, score[0] - score[1]);
    if (x.own) of(1 - team, key).own++;
    else {
      const p = of(team, key);
      p.goals++;
      p.shots++;
      if (x.special) p.specialGoals++, p.specials++;
      if (assist) of(team, assist).assists++;
    }
    return { team, key, assist: assist || null, own: !!x.own, clock, special: !!x.special, green: false, chip: false, volley: false, score: score.slice() };
  });
  for (const k of ['saves', 'fights', 'skills', 'steals']) for (const key of Object.keys(o[k] || {})) of(0, key)[k] = o[k][key];
  const fights = Object.keys(o.fights || {}).flatMap((key) => Array.from({ length: o.fights[key] }, () => ({ team: 0, key, foe: 'captain', clock: 20 })));
  const winner = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
  let late = false;
  if (winner >= 0) {
    const g = list.filter((q) => q.team === winner)[score[1 - winner]];
    if (g.clock >= (plan.duration || 90) - 10) {
      late = true;
      if (!g.own) of(winner, g.key).winner = 1;
    }
  }
  const points = (q) => q.goals * 7 + q.assists * 5 + q.saves * 4 + q.fights * 2 + (winner === q.team ? 4 : 0);
  const best = players.reduce((a, q) => (points(q) > points(a) ? q : a));
  const team = [0, 1].map((t) => COUNTS.reduce((c, k) => ((c[k] = players.reduce((a, q) => a + (q.team === t ? q[k] : 0), 0)), c), {}));
  return { v: 1, score, pens: o.pens || null, won: o.pens ? o.pens[0] > o.pens[1] : winner === 0, team, players, goals: list, fights, cards: [], trailed, led, comeback: winner === 0 && trailed > 0, late, clean: score[1] === 0, potm: { team: best.team, key: best.key } };
}

// One tab. o: { seed, day (days since 1970 the career starts on), wins (how often it wins), add }
function player(mem, o) {
  o = Object.assign({ seed: 1, day: 20440, wins: 0.68 }, o);
  const w = game({ store: mem });
  const FS = w.FS;
  if (o.add) o.add(FS); // a chapter of one's own, before the career is read
  const random = seeded(o.seed);
  const c = FS.Career.create({ random });
  let today = o.day;
  if (FS.CareerHistory) FS.CareerHistory.today = () => Math.floor(today);
  c.load();
  const pick = (a) => a[Math.floor(random() * a.length)];
  const p = { w, FS, c, mem, random, moments: [], played: 0, last: null };
  p.day = (n) => (today += n);
  p.start = (origin, friend) => c.start(origin || 'brazil', friend);
  p.raw = () => JSON.parse(mem[KEY]);

  // A result for this plan. want: { won, goals, saves, fights, pens } or a coin.
  p.result = function (plan, want) {
    want = want || {};
    if (!want.goals) {
      const won = want.won === undefined ? random() < o.wins : want.won;
      const pens = want.pens === undefined ? random() < 0.12 : want.pens;
      const lose = Math.floor(random() * 3);
      const n = pens ? [lose, lose] : won ? [lose + 1 + Math.floor(random() * 2.4), lose] : [lose, lose + 1 + Math.floor(random() * 2)];
      const order = [].concat(Array(n[0]).fill(0), Array(n[1]).fill(1)).map((t) => [random(), t]).sort((a, b) => a[0] - b[0]);
      want = Object.assign({}, want, {
        goals: order.map(([, t], i) => {
          const side = plan.sides[t];
          const all = ['captain'].concat(side.out);
          const key = pick(all);
          return [t, key, random() < 0.6 ? pick(all.filter((k) => k !== key)) : null, 8 + ((plan.duration || 90) - 9) * ((i + random()) / order.length)];
        }),
        pens: pens ? (won ? [3, 2] : [1, 3]) : null,
        saves: { [plan.sides[0].gk]: Math.floor(random() * 6) }, fights: random() < 0.5 ? { captain: 1 + Math.floor(random() * 2) } : {},
      });
    }
    const rep = report(FS, plan, want.goals, want);
    const by = want.pens || rep.score;
    return { attempt: plan.attempt, score: rep.score.slice(), pens: want.pens ? want.pens.slice() : null, winner: by[0] > by[1] ? 0 : 1, report: rep };
  };
  // What Buenos Aires's own watcher would say about it.
  p.facts = (plan, r) => ({
    attempt: plan.attempt, slides: 2, reds: 0, punches: 0, conceded: r.score[1], trailed: r.report.trailed, wall: 1,
    goals: r.report.goals.map((g) => ({ team: g.team, own: g.own, by: g.key, special: g.special, strike: '', green: false, short: false, start: false, clock: g.clock })),
    fights: [],
  });
  // Plays it. Returns what the career said about it, or null.
  p.finish = function (plan, want) {
    const r = p.result(plan, want);
    p.last = { plan, r };
    const ch = FS.CareerChapters.get(plan.chapter);
    const own = plan.kind !== 'challenge' && plan.kind !== 'side' && ch && FS.CareerChapters.runsItself(ch);
    const out = own ? c.own.finish(r, p.facts(plan, r)) : c.finish(r);
    p.played++;
    today += 0.4 + random();
    if (out) p.moments.push(out.milestones || []);
    return out;
  };
  // Everything that waits before the next match: packs, training, the captain.
  p.tidy = function (o2) {
    o2 = o2 || {};
    for (let i = 0; i < 60; i++) {
      const v = c.view();
      if (v.pack && (v.pack.must || !o2.keepPacks)) {
        if (!v.pack.offer) {
          c.theme(v.pack.id, v.pack.themes[0].id);
          continue;
        }
        const leaves = v.team.bench.length ? v.team.bench.reduce((a, b) => (b.xp < a.xp ? b : a)).id : undefined;
        if (!c.choose(v.pack.offer[0].id, v.pack.id, leaves)) break;
      } else if (v.stage === 'captain') c.captain(o2.captain === undefined ? null : o2.captain);
      else break;
    }
    for (let i = 0; i < 80 && c.view().training.length; i++) {
      const key = c.view().training[0];
      c.train(key, c.choice(key).options.find((q) => !q.off).id);
    }
    // A chapter that runs itself may have something to say between two matches.
    const v = c.view();
    if (v.chapter.own) {
      const vm = c.own.view(v.chapter.id);
      if (vm && vm.offer) c.own.act(v.chapter.id, { a: 'sign', id: vm.offer.cards[0].id });
      if (vm && vm.offer && c.own.view(v.chapter.id).offer) c.own.act(v.chapter.id, { a: 'walk' });
    }
  };
  // The next match of the story, wherever that is. false when there is none left.
  p.next = function (want, o2) {
    p.tidy(o2);
    const v = c.view();
    if (v.stage === 'cleared') {
      const to = v.chapters.find((q) => q.state === 'open' && q.id !== v.chapter.id);
      if (!to || !c.travel(to.id)) return null;
      return p.next(want, o2);
    }
    // Where the road forks (Venezuela's postcards) somebody has to choose.
    const fork = v.chapter.own && ((c.own.view(v.chapter.id) || {}).posts || []).filter((q) => q.state === 'open');
    const plan = v.chapter.own ? c.own.begin(v.chapter.id, fork && fork.length && c.own.view(v.chapter.id).stage === 'post' ? { e: pick(fork).e } : {}) : c.begin();
    return plan && p.finish(plan, want);
  };
  p.story = (n, want) => {
    for (let i = 0; i < n; i++) if (!p.next(want)) return false;
    return true;
  };
  // The whole of what there is, however many tries it takes.
  p.all = () => {
    for (let i = 0; i < 80 && p.next(); i++);
    p.tidy();
  };
  p.replay = function (want) {
    p.tidy();
    const v = c.view();
    const again = v.summary && v.summary.replay;
    const plan = v.chapter.own ? c.own.begin(v.chapter.id, { e: (again && again.e) || 'dirt', leg: (again && again.leg) || undefined }) : c.begin({ fx: (again && again.fx) || 'pickup' });
    return plan && p.finish(plan, want);
  };
  p.scout = function (want) {
    p.tidy();
    if (!c.view().scouting) {
      const m = c.missions().find((q) => q.state === 'open');
      if (!m || !c.target(m.star.id)) return null;
    }
    const plan = c.begin({ scout: true });
    return plan && p.finish(plan, want);
  };
  p.challenge = function (want) {
    p.tidy();
    const r = c.rivalry();
    if (!r.challenge) return null;
    if (r.challenge.kind === 'stake' && !r.challenge.star && r.stakes.length) c.stake(r.stakes[0].id);
    const plan = c.begin({ challenge: true });
    return plan && p.finish(plan, want);
  };
  // Life after the story: side matches of every kind, as they come.
  p.side = function (n) {
    for (let i = 0; i < n; i++) {
      const dice = random();
      if (dice < 0.4) p.scout();
      else if (dice < 0.75) p.challenge() || p.replay();
      else p.replay();
      // Now and then the crew is turned over, so that people come and go.
      const v = c.view();
      if (random() < 0.12 && v.team.bench.length > 2) c.drop(pick(v.team.bench).id);
      if (random() < 0.3 && v.team.bench.length) {
        const outs = v.team.out.concat(v.team.bench.filter((q) => q.pos !== 'gk')).map((q) => q.id);
        const a = pick(outs);
        c.lineup([a, pick(outs.filter((k) => k !== a))]);
      }
    }
    p.tidy();
  };
  return p;
}

const CUSTOM = { custom: { name: 'Los Primos', crew: 'Cousins United', kit: 0, rival: 'Las Primas', rivalCrew: 'The Other Side', rivalKit: 1 } };
const LEGEND = { n: 'Tía Turbo', num: 9, stats: { spd: 80, sho: 80, pas: 70, skl: 70, str: 60 }, power: { act: 'dash', fx: 'dizzy', size: 1, cost: 'tired', name: 'SPARE KEYS', shout: 'BYE!', color: '#ffd60a', icon: '🔑' }, look: {} };
const MAKE = {
  fresh: (mem) => player(mem).start('brazil'),
  first(mem) {
    const p = player(mem, { seed: 5 });
    p.start('brazil');
    p.next({ goals: [[1, 'bala', null, 12], [0, 'tarzan', 'captain', 40], [0, 'becks', null, 85]], saves: { loco: 5 } });
  },
  rio(mem) {
    const p = player(mem, { seed: 8 });
    p.start('barcelona');
    p.story(5, { won: true });
    p.tidy();
  },
  bue(mem) {
    const p = player(mem, { seed: 12 });
    p.start('brazil');
    p.story(9);
    p.tidy();
  },
  done(mem) {
    const p = player(mem, { seed: 21 });
    p.start('argentina');
    p.all();
  },
  long(mem) {
    const p = player(mem, { seed: 33, wins: 0.6 });
    p.start('brazil');
    p.all();
    p.side(160);
  },
  custom(mem) {
    const p = player(mem, { seed: 4 });
    const kits = p.FS.Career.KITS ? Object.keys(p.FS.Career.KITS) : [0, 1];
    const home = { custom: Object.assign({}, CUSTOM.custom, { kit: Array.isArray(p.FS.Career.KITS) ? 0 : kits[0], rivalKit: Array.isArray(p.FS.Career.KITS) ? 1 : kits[1] }) };
    if (!p.start(home)) throw new Error('no custom career');
    const legend = p.FS.Legends.clean(LEGEND);
    for (let i = 0; i < 12; i++) {
      p.tidy({ captain: legend });
      if (!p.next()) break;
    }
    p.tidy({ captain: legend });
  },
};
const OLDS = { old1: ['V1', 'offer'], old1done: ['V1', 'cleared'], old2: ['V2', 'bue'], old2done: ['V2', 'done'], old2rio: ['V2', 'rio'] };
const made = {};
// The save's text, always the same for a name. An old one is as its own game left it.
function save(name) {
  if (OLDS[name]) return kit21[OLDS[name][0]][OLDS[name][1]];
  if (!made[name]) {
    const mem = {};
    MAKE[name](mem);
    made[name] = mem[KEY];
  }
  return made[name];
}
// A device with that career on it.
const store = (name) => ({ [name.startsWith('old1') ? OLD : KEY]: save(name) });

module.exports = { KEY, OLD, DAY, NAMES: Object.keys(MAKE).concat(Object.keys(OLDS)), LEGEND, seeded, report, player, save, store };
