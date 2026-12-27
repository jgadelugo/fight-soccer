'use strict';
// Fight Soccer — Legends: players people make themselves. This file is only the
// facts: what a Legend is made of, what it may cost, how one is checked, saved
// and turned into a code. No drawing and no match rules in here.
//   js/powers.js    what a power does in a match
//   js/workshop.js  the screen where a Legend is made
//   js/forge.js     typed words into a power
//   js/ladder.js    the bosses, and fusing two powers
(function () {
  const FS = window.FS;
  const L = (FS.Legends = {});
  const clamp = FS.clamp;

  // ---------------------------------------------------------------- the choices
  L.HAIRS = ['bald', 'short', 'afro', 'mohawk', 'band', 'long', 'dreads', 'bun', 'curls', 'tail', 'pony', 'mane', 'quiff', 'ring', 'cap'];
  // Things to wear. boss: won on the ladder, so not there from the start.
  L.ACCS = {
    none: { name: 'NOTHING' },
    shades: { name: 'SHADES' },
    chain: { name: 'GOLD CHAIN' },
    cape: { name: 'CAPE' },
    mask: { name: 'WRESTLING MASK' },
    crown: { name: 'CROWN', boss: true },
    horns: { name: 'HORNS', boss: true },
    halo: { name: 'HALO', boss: true },
    patch: { name: 'EYE PATCH', boss: true },
    wings: { name: 'WINGS', boss: true },
  };
  L.STATS = ['spd', 'sho', 'pas', 'skl', 'str'];
  L.LOW = 60; // the least and most a rating can be
  L.HIGH = 99;
  // What he is always good at. p: the perk numbers game.js reads, see js/stars.js.
  L.PERKS = {
    speed: { name: 'QUICK FEET', tip: 'A little faster than his rating', p: { speed: 1.02 } },
    lungs: { name: 'BIG LUNGS', tip: 'Sprints for much longer', p: { lungs: 0.45 } },
    power: { name: 'HAMMER', tip: 'Harder shots', p: { power: 1.04 } },
    sweet: { name: 'SWEET SPOT', tip: 'Bigger green zone on the power bar', p: { sweet: 0.08 } },
    volley: { name: 'ACROBAT', tip: 'Better volleys and bicycle kicks', p: { volley: 1.1 } },
    quick: { name: 'SHOWBOAT', tip: 'Skill moves recharge faster', p: { quick: 0.8 } },
    tough: { name: 'ROCK', tip: 'Rides some slide tackles', p: { tough: 0.18 } },
    brawn: { name: 'BRAWLER', tip: 'Starts every fight ahead', p: { brawn: 0.07 } },
  };

  // A power is one word from each list, so any mix works and none can break a
  // match. pts: what it takes out of the Legend's budget. tools/powercheck.js says
  // if the points are fair.
  // when: 'ball' he needs the ball, 'def' an opponent has it nearby, 'any' whenever he likes.
  L.ACTS = {
    shot: { name: 'SUPER SHOT', when: 'ball', pts: 14 },
    throw: { name: 'THROW', when: 'any', pts: 9 },
    blast: { name: 'BLAST', when: 'any', pts: 10 },
    dash: { name: 'DASH', when: 'ball', pts: 10 },
    grow: { name: 'GROW', when: 'any', pts: 14 },
    wave: { name: 'WHOLE TEAM', when: 'any', pts: 14 },
    pull: { name: 'BALL MAGNET', when: 'def', pts: 9 },
  };
  L.FX = {
    knock: { name: 'KNOCK DOWN', pts: 6 },
    freeze: { name: 'FREEZE', pts: 6 },
    dizzy: { name: 'DIZZY', pts: 5 },
    fool: { name: 'WRONG WAY', pts: 4 },
    push: { name: 'PUSH AWAY', pts: 3 },
  };
  L.SIZES = [null, { name: 'SMALL', k: 0.75 }, { name: 'MEDIUM', k: 1 }, { name: 'HUGE', k: 1.35 }];
  // The price he pays himself. shot: only makes sense for a shot.
  L.COSTS = {
    none: { name: 'NO DRAWBACK', pts: 0 },
    tired: { name: 'OUT OF BREATH', pts: 3 },
    slow: { name: 'SLOW AFTER', pts: 4 },
    dizzy: { name: 'DIZZY AFTER', pts: 6 },
    card: { name: 'YELLOW CARD RISK', pts: 5 },
    miss: { name: 'DIZZY IF HE MISSES', pts: 3, shot: true },
  };
  L.COLORS = ['#ffe94a', '#ff6a1f', '#ff4b4b', '#ff7ad9', '#c79bff', '#7fe9ff', '#6dfc9a', '#ffffff'];
  L.HAIR_COLORS = ['#111111', '#2b1a0e', '#6b3f1d', '#d9b45a', '#d43b2a', '#ff2bd6', '#19e6ff', '#6dfc9a', '#f2f2f2'];
  L.BUDGET = 446; // ratings plus the power's points
  L.MAX_POWER = 34; // no single power may take more than this

  // ------------------------------------------------------------------- the maths
  L.powerPts = function (w) {
    const raw = (L.ACTS[w.act].pts + L.FX[w.fx].pts) * L.SIZES[w.size].k - L.COSTS[w.cost].pts;
    return Math.max(4, Math.round(raw));
  };
  L.statPts = (stats) => L.STATS.reduce((a, k) => a + stats[k], 0);
  // Points not spent yet. Never below zero for a checked Legend. A rookie's power
  // costs him nothing.
  L.left = (l) => (L.isRookie(l) ? FS.CareerRules.POINTS - L.statPts(l.stats) : L.BUDGET - L.statPts(l.stats) - L.powerPts(l.power));

  // The power in one plain sentence. Always written here, never by the AI, so
  // what a player reads is what the match does.
  // [the verb, what follows whoever it is done to]
  const DOES = { knock: ['knock', ' down', 'knocks'], freeze: ['freeze', '', 'freezes'], dizzy: ['make', ' dizzy', 'makes'], fool: ['send', ' the wrong way', 'sends'], push: ['shove', ' away', 'shoves'] };
  const to = (f, who, many) => DOES[f][many ? 0 : 2] + ' ' + who + DOES[f][1];
  const ACT_T = {
    shot: (f, s) => ['A strong shot', 'A super shot', 'A monster shot'][s - 1] + ' that ' + to(f, 'anyone in its path'),
    throw: (f, s) => (s === 3 ? 'Throws three things that ' + to(f, 'whoever they hit', true) : 'Throws ' + ['something', 'something fast'][s - 1] + ' that ' + to(f, 'whoever it hits')),
    blast: (f, s) => 'A ' + ['small', 'big', 'giant'][s - 1] + ' blast that ' + to(f, 'everyone near him'),
    dash: (f, s) => ['A quick', 'A long', 'An endless'][s - 1] + ' burst of speed that ' + to(f, 'anyone he touches'),
    grow: (f, s) => 'Grows ' + ['big', 'huge', 'gigantic'][s - 1] + ' and ' + to(f, 'anyone he touches'),
    wave: (f, s) => to(f, 'the whole other team') + (f === 'push' ? ['', ', hard', ', right across the pitch'][s - 1] : ' for ' + ['a blink', 'a moment', 'a good while'][s - 1]),
    pull: (f, s) => 'Pulls the ball to him from ' + ['nearby', 'far off', 'very far off'][s - 1] + ' and ' + to(f, 'whoever had it'),
  };
  const COST_T = {
    none: '', tired: 'Leaves him out of breath.', slow: 'He is slow for a while after.', dizzy: 'Leaves him dizzy.',
    card: 'The ref may show him a yellow.', miss: 'If it does not go in, he is dizzy.',
  };
  L.describe = (w) => {
    const t = ACT_T[w.act](w.fx, w.size);
    return (t[0].toUpperCase() + t.slice(1) + '. ' + COST_T[w.cost]).trim();
  };

  // ---------------------------------------------------------------- checking one
  // Text only: an array would pass the test as its own words and then have no toLowerCase.
  const HEX = { test: (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) };
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
  // Names and shouts reach other people's screens: letters, digits and simple
  // marks only, short, and nothing js/words.js objects to.
  L.text = function (s, max, d) {
    if (typeof s !== 'string') return d;
    // NFC again: what is taken out may leave a letter and its accent side by side.
    const t = s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} !?¡¿.,'’&+-]/gu, '').normalize('NFC').replace(/\s+/g, ' ').trim();
    const cut = Array.from(t).slice(0, max).join('').trim();
    return cut && !(FS.Words && FS.Words.bad(cut)) ? cut : d;
  };
  function icon(s) {
    if (typeof s !== 'string' || s.length > 8) return '⭐';
    return /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{M}\u200d\ufe0f\u{1f3fb}-\u{1f3ff}]*$/u.test(s) ? s : '⭐';
  }

  // Capitals before the check, not after: ß turns into SS, which is longer and may spell
  // something, so the next check would give another name.
  const shouted = (s) => (typeof s === 'string' ? s.toUpperCase() : s);

  // Any object in, a power that is allowed out.
  L.cleanPower = function (o) {
    o = o && typeof o === 'object' ? o : {};
    const w = {
      act: has(L.ACTS, o.act) ? o.act : 'blast',
      fx: has(L.FX, o.fx) ? o.fx : 'push',
      size: int(o.size, 1, 3, 1),
      cost: has(L.COSTS, o.cost) ? o.cost : 'none',
      name: L.text(shouted(o.name), 18, 'MYSTERY MOVE'),
      shout: L.text(shouted(o.shout), 16, ''),
      color: HEX.test(o.color) ? o.color.toLowerCase() : L.COLORS[0],
      icon: icon(o.icon),
      by: L.text(o.by, 12, ''), // who invented it
    };
    if (L.COSTS[w.cost].shot && w.act !== 'shot') w.cost = 'none';
    while (w.size > 1 && L.powerPts(w) > L.MAX_POWER) w.size--;
    return w;
  };

  // How a captain behaves. Looks and words only: a match never reads any of it.
  //   voice  his personality. A design without one is as it always was
  //   cel    how he celebrates, by one of the same names, when it is not his voice's own
  //   lid    who he is on this device, so that a nickname stays with him. Never in a link
  // docs/legends/wave-3b-interface.md
  L.VOICES = ['showman', 'joker', 'warrior', 'iceman', 'captain', 'hothead'];
  L.LID = /^[a-z0-9-]{4,24}$/;
  const MANNERS = ['voice', 'cel', 'lid'];
  function manners(from, to) {
    for (const k of ['voice', 'cel']) if (L.VOICES.includes(from[k])) to[k] = from[k];
    if (typeof from.lid === 'string' && L.LID.test(from.lid)) to.lid = from.lid;
    return to;
  }
  // Only the design, without how he behaves or who he is.
  L.bare = (l) => {
    const out = Object.assign({}, l);
    for (const k of MANNERS) delete out[k];
    return out;
  };
  // Who a design from before there were numbers is: worked out from the design, so that the
  // one on the shelf and the one in a career are the same person.
  L.lidOf = function (l) {
    if (l.lid) return l.lid;
    let h = 2166136261;
    for (const c of JSON.stringify(L.bare(l))) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
    return 'k' + h.toString(36).padStart(7, '0');
  };
  L.newLid = () => 'l' + Math.floor(Math.random() * 2176782336).toString(36) + Math.floor(Math.random() * 2176782336).toString(36);

  // Any object in, a Legend that is allowed out, or null if it is not one at all.
  // Used on everything that comes from storage, a link, a friend or the AI.
  L.clean = function (o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    const k = o.look && typeof o.look === 'object' ? o.look : {};
    const l = {
      n: L.text(o.n, 12, 'Legend'),
      num: int(o.num, 1, 99, 10),
      pos: o.pos === 'def' ? 'def' : 'fwd',
      look: {
        skin: int(k.skin, 0, FS.SKIN.length - 1, 2),
        hair: L.HAIRS.includes(k.hair) ? k.hair : 'short',
        hc: HEX.test(k.hc) ? k.hc.toLowerCase() : L.HAIR_COLORS[0],
        beard: HEX.test(k.beard) ? k.beard.toLowerCase() : '',
        stache: k.stache === true,
        acc: has(L.ACCS, k.acc) ? k.acc : 'none',
        ac: HEX.test(k.ac) ? k.ac.toLowerCase() : '#ffd60a',
      },
      stats: {},
      perk: has(L.PERKS, o.perk) ? o.perk : 'speed',
      power: L.cleanPower(o.power),
    };
    const st = o.stats && typeof o.stats === 'object' ? o.stats : {};
    manners(o, l);
    if (o.rk === 1) return rookie(l, st); // the Rookie rules: see below
    for (const s of L.STATS) l.stats[s] = int(st[s], L.LOW, L.HIGH, 78);
    // Over budget: shave the best rating until he fits.
    while (L.left(l) < 0) {
      let top = L.STATS[0];
      for (const s of L.STATS) if (l.stats[s] > l.stats[top]) top = s;
      l.stats[top]--;
    }
    return l;
  };
  // Legal ratings stay as they are, anything else becomes the rookie most like it.
  // Wild numbers are held first, so the sums in fit cannot overflow.
  function rookie(l, st) {
    const raw = {};
    for (const s of L.STATS) raw[s] = Number.isFinite(st[s]) ? clamp(st[s], 0, 200) : 75;
    l.stats = FS.CareerRules.fit(raw);
    l.rk = 1;
    return l;
  }

  // Three ready builds, for people who do not want to do sums. Each spends the
  // whole budget whatever the power costs.
  const BUILDS = {
    striker: { spd: 3, sho: 5, pas: 1, skl: 4, str: 1 },
    engine: { spd: 4, sho: 2, pas: 4, skl: 3, str: 2 },
    bruiser: { spd: 2, sho: 3, pas: 1, skl: 1, str: 5 },
  };
  L.BUILDS = Object.keys(BUILDS);
  L.build = function (kind, power) {
    const w = BUILDS[kind] || BUILDS.engine;
    const stats = {};
    for (const s of L.STATS) stats[s] = 72;
    let left = L.BUDGET - L.powerPts(power) - 72 * 5;
    const sum = L.STATS.reduce((a, s) => a + w[s], 0);
    for (let n = 0; left > 0 && n < 400; n++) {
      // The rating furthest behind its share gets the next point.
      let best = null;
      for (const s of L.STATS) if (stats[s] < L.HIGH - 1 && (!best || (stats[s] - 72) / w[s] < (stats[best] - 72) / w[best])) best = s;
      if (!best || !sum) break;
      stats[best]++;
      left--;
    }
    return stats;
  };

  L.fresh = function () {
    const power = L.cleanPower({ act: 'shot', fx: 'knock', size: 1, cost: 'none', name: 'THUNDER BOOT', shout: 'BOOM!', color: '#ffe94a', icon: '⚡' });
    return L.clean({ n: 'Rookie', num: 10, pos: 'fwd', look: {}, stats: L.build('striker', power), perk: 'speed', power });
  };

  // -------------------------------------------------------------- into the match
  // A drafted player made from a Legend: the same shape as an entry in FS.STARS.
  L.star = function (l) {
    const w = l.power;
    const act = L.ACTS[w.act];
    const s = Object.assign({}, l.look, {
      id: 'legend', legend: true, n: l.n, num: l.num, pos: l.pos, stats: Object.assign({}, l.stats),
      perk: Object.assign({}, L.PERKS[l.perk].p), perkT: L.PERKS[l.perk].tip,
      sig: Object.assign({ k: 'legend', w, name: w.name, tip: L.describe(w), when: act.when, time: 0 }, FS.Powers ? FS.Powers.sig(w) : null),
    });
    FS.rateStar(s);
    return s;
  };

  // A squad holds numbers. 0 and up is a star in FS.STARS; LEGEND + team is that
  // team's own Legend, kept here for the match being drafted or played.
  FS.LEGEND = 100;
  FS.legendStars = [null, null];
  FS.starAt = (i) => (i >= FS.LEGEND ? FS.legendStars[i - FS.LEGEND] || null : FS.STARS[i] || null);
  // Sets both teams' Legends (raw objects are fine), or clears them with nothing.
  L.enter = function (a, b) {
    FS.legendStars = [a, b].map((o) => {
      const l = L.clean(o);
      return l && L.star(l);
    });
  };

  // ------------------------------------------------------------------ share code
  const enc = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  L.toCode = function (l) {
    const k = l.look;
    const w = l.power;
    const a = [1, l.n, l.num, l.pos, [k.skin, k.hair, k.hc, k.beard, k.stache ? 1 : 0, k.acc, k.ac], L.STATS.map((s) => l.stats[s]), l.perk, [w.act, w.fx, w.size, w.cost, w.name, w.shout, w.color, w.icon, w.by]];
    // An older game reads past these. Who he is stays here: a link carries no achievements.
    if (L.isRookie(l) || l.voice || l.cel) a.push(L.isRookie(l) ? 1 : 0);
    if (l.voice || l.cel) a.push([l.voice || '', l.cel || '']);
    return enc(JSON.stringify(a));
  };
  // A Legend, or null when the code is broken.
  L.fromCode = function (code) {
    if (typeof code !== 'string' || code.length > 1500) return null;
    try {
      const a = JSON.parse(dec(code.trim()));
      if (!Array.isArray(a) || a[0] !== 1 || !Array.isArray(a[4]) || !Array.isArray(a[5]) || !Array.isArray(a[7])) return null;
      const [skin, hair, hc, beard, stache, acc, ac] = a[4];
      const [act, fx, size, cost, name, shout, color, ic, by] = a[7];
      const stats = {};
      L.STATS.forEach((s, i) => (stats[s] = a[5][i]));
      return L.clean({ n: a[1], num: a[2], pos: a[3], look: { skin, hair, hc, beard, stache: !!stache, acc, ac }, stats, perk: a[6], power: { act, fx, size, cost, name, shout, color, icon: ic, by }, rk: a[8], voice: (a[9] || [])[0], cel: (a[9] || [])[1] });
    } catch (e) {
      return null;
    }
  };

  // ---------------------------------------------------------------- rookies
  // A design made under the Rookie rules says so with rk: 1. docs/legends/rookie-interface.md
  L.isRookie = (l) => !!l && l.rk === 1;
  L.basic = (w) => L.cleanPower(Object.assign({}, w, { act: { grow: 'dash', wave: 'blast' }[w.act] || w.act, size: 1, cost: 'none' }));
  L.toRookie = (o) => {
    const l = L.clean(o);
    return l && Object.assign(l, { stats: FS.CareerRules.fit(l.stats), rk: 1 });
  };
  // A design on the old budget, for every match outside a Rookie career. The points a
  // rookie's power leaves go evenly on his ratings, the odd ones to his best, so his
  // shape stays. Whole numbers only: two devices online must agree.
  L.full = (o) => {
    const l = L.clean(o);
    if (!l || !l.rk) return l;
    delete l.rk;
    const spare = L.BUDGET - L.powerPts(l.power) - L.statPts(l.stats);
    const best = L.STATS.slice().sort((a, b) => l.stats[b] - l.stats[a]);
    best.forEach((s, i) => (l.stats[s] += Math.floor(spare / 5) + (i < spare % 5 ? 1 : 0)));
    return l;
  };

  // ---------------------------------------------------------------- saved things
  // Everything is on this device only.
  const KEY = 'fightsoccer.legends';
  L.MAX = 6; // Legends kept
  const SPARES = 24; // more than that only wait: two tabs can fill the same last place
  L.MAX_POWERS = 40;
  L.WON_POWERS = 20; // room on top of that for powers won in a career, so none pushes an older one out
  L.NEED = 5; // wins in a row that open the power forge
  const count = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
  const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  // Whether everything in `was`, as parsed text, is still in `now`, in any order. The
  // album asks this too: what reading would lose is put aside before it is written over.
  L.covers = function (was, now) {
    if (Array.isArray(was)) {
      if (!Array.isArray(now)) return false;
      const rest = now.slice();
      return was.every((q) => {
        const i = rest.findIndex((x) => L.covers(q, x));
        if (i >= 0) rest.splice(i, 1);
        return i >= 0;
      });
    }
    if (!plain(was)) return was === now;
    return plain(now) && Object.keys(was).every((k) => has(now, k) && L.covers(was[k], now[k]));
  };
  L.cleanStore = function (o) {
    o = o && typeof o === 'object' ? o : {};
    const all = [].concat(Array.isArray(o.list) ? o.list : [], Array.isArray(o.spare) ? o.spare : []).map(L.clean).filter(Boolean);
    const list = all.slice(0, L.MAX);
    const out = {
      list,
      cur: int(o.cur, 0, Math.max(0, list.length - 1), 0),
      streak: count(o.streak),
      best: count(o.best),
      beaten: (Array.isArray(o.beaten) ? o.beaten : []).filter((s, i, a) => typeof s === 'string' && s.length < 20 && a.indexOf(s) === i).slice(0, 30),
      forge: o.forge === true, // typed powers are open
      accs: (Array.isArray(o.accs) ? o.accs : []).filter((s, i, a) => has(L.ACCS, s) && a.indexOf(s) === i),
      powers: (Array.isArray(o.powers) ? o.powers : []).filter((w) => w && typeof w === 'object').map(L.cleanPower).slice(0, L.MAX_POWERS + L.WON_POWERS),
    };
    if (all.length > L.MAX) out.spare = all.slice(L.MAX, L.MAX + SPARES);
    return plain(o) ? Object.assign(out, extras(o)) : out;
  };
  // What a newer game keeps beside the shelf goes on being kept.
  const OURS = ['list', 'spare', 'cur', 'streak', 'best', 'beaten', 'forge', 'accs', 'powers'];
  function extras(o) {
    return Object.keys(o).reduce((q, k) => {
      if (!OURS.includes(k) && k !== '__proto__') q[k] = o[k];
      return q;
    }, {});
  }
  // Another tab may have saved since this page read the shelf. base is what this page
  // held when it last read or wrote, so what was changed here since then can be told
  // from what was changed there.
  let base = '';
  // { text, o, store }: what is stored, the same parsed, and as this game reads it.
  // store is null when there is nothing this game can read.
  function read() {
    const got = { text: null, o: undefined, store: null };
    try {
      got.text = localStorage.getItem(KEY);
      got.o = JSON.parse(got.text);
      if (plain(got.o)) got.store = L.cleanStore(got.o);
    } catch (e) {
      // nothing saved, broken, or private browsing
    }
    return got;
  }
  // A shelf from a newer game is used where it can be read, and never written over.
  const later = (o) => plain(o) && o.v > 1;
  // Text that would not survive being written again: damaged, or with more in it than
  // this game keeps. Where the shelf points is not worth keeping a copy for.
  const smaller = (got) => !got.store || !L.covers(Object.assign({}, got.o, { cur: 0 }), Object.assign({}, got.store, { cur: 0 }));
  // a without b, one for one: the same Legend may be on a shelf twice.
  function minus(a, b) {
    const rest = b.slice();
    return a.filter((q) => {
      const i = rest.indexOf(q);
      if (i >= 0) rest.splice(i, 1);
      return i < 0;
    });
  }
  // The Legends have no ids, so one changed is one gone and one new. What was
  // deleted on either side stays deleted, and nothing new is dropped.
  function shelf(was, mine, theirs) {
    const out = theirs.slice();
    const extra = minus(mine, was);
    for (const q of minus(was, mine)) {
      const at = out.indexOf(q);
      if (at < 0) continue;
      const k = extra.indexOf(mine[was.indexOf(q)]); // edited: it keeps its place
      if (k >= 0) out[at] = extra.splice(k, 1)[0];
      else out.splice(at, 1);
    }
    return out.concat(minus(extra, minus(theirs, was)));
  }
  const everyone = (o) => o.list.concat(o.spare || []).map((l) => JSON.stringify(l));
  const union = (a, b) => a.concat(b.filter((q) => !a.includes(q)));
  const samePower = (a, b) => a.name === b.name && a.act === b.act && a.fx === b.fx && a.size === b.size && a.cost === b.cost;
  const once = (powers) => powers.filter((w, i) => powers.findIndex((q) => samePower(q, w)) === i);
  // What to write when the stored shelf has moved on. Returns it, and whether this
  // page changed the shelf itself.
  function merge(was, mine, theirs) {
    const [w, m, t] = [was, mine, theirs].map(everyone);
    const current = (o, all) => all[o.cur];
    const changed = JSON.stringify(m) !== JSON.stringify(w) || mine.cur !== was.cur;
    const all = JSON.stringify(t) === JSON.stringify(w) ? m : shelf(w, m, t);
    const cur = Math.max(0, all.indexOf(changed ? current(mine, m) : current(theirs, t)));
    const added = mine.powers.filter((p) => !was.powers.some((q) => samePower(p, q)));
    return {
      changed,
      store: L.cleanStore(Object.assign(extras(theirs), {
        list: all.map((q) => JSON.parse(q)),
        cur,
        streak: mine.streak !== was.streak ? mine.streak : theirs.streak,
        best: Math.max(mine.best, theirs.best),
        beaten: union(theirs.beaten, mine.beaten),
        forge: mine.forge || theirs.forge,
        accs: union(theirs.accs, mine.accs),
        powers: once(added.concat(theirs.powers, mine.powers)),
      })),
    };
  }
  // Takes the merged shelf into memory, in place: screens hold on to L.store. The
  // Legends only move when this page changed them itself: the creator remembers the
  // place of the one it is editing, and may save a power half way.
  function adopt(got) {
    const s = L.store;
    for (const k of ['streak', 'best', 'beaten', 'forge', 'accs', 'powers']) s[k] = got.store[k];
    if (!got.changed) return;
    s.list.splice(0, s.list.length, ...got.store.list);
    s.cur = got.store.cur;
    if (got.store.spare) s.spare = got.store.spare;
    else delete s.spare;
  }
  L.load = function () {
    const stored = read();
    L.newer = later(stored.o); // true: the stored shelf is a newer game's
    L.store = stored.store || L.cleanStore({});
    base = JSON.stringify(L.store);
  };
  L.save = function () {
    const stored = read();
    L.newer = later(stored.o);
    if (L.newer) return false; // it stays as it is: what changes here lasts until the page closes
    const theirs = stored.store;
    let got = null;
    if (theirs && JSON.stringify(theirs) !== base) got = merge(JSON.parse(base), L.cleanStore(L.store), theirs);
    else if (L.store.spare) got = { changed: true, store: L.cleanStore(L.store) }; // room may have opened
    try {
      // Put aside first: if that does not fit, nothing is written over it.
      if (stored.text !== null && smaller(stored)) localStorage.setItem(KEY + '.bad', stored.text);
      localStorage.setItem(KEY, JSON.stringify(got ? got.store : L.store));
    } catch (e) {
      return false; // private browsing or full: he lasts until the page closes
    }
    if (got) adopt(got);
    base = JSON.stringify(L.store);
    return true;
  };
  L.current = () => L.store.list[L.store.cur] || null;
  L.hasAcc = (k) => !L.ACCS[k].boss || L.store.accs.includes(k);
  // Keeps a power for later (fusing, or giving it to another Legend). The newest is
  // first; the same one twice is kept once.
  L.keepPower = function (w, won) {
    const c = L.cleanPower(w);
    const room = won ? L.MAX_POWERS + L.WON_POWERS : Math.max(L.MAX_POWERS, L.store.powers.length);
    L.store.powers = [c].concat(L.store.powers.filter((q) => !samePower(q, c))).slice(0, room);
  };

  // After a match against the CPU. r: { won, drew, diff: a key of UI.DIFFS, boss: id or '' }
  // Returns what just opened: 'forge', or nothing. Beginner and easy do not count, and a
  // draw leaves the run alone.
  L.soft = (diff) => diff === 'easy' || diff === 'beginner';
  L.result = function (r) {
    const s = L.store;
    const news = [];
    if (L.soft(r.diff) && !r.boss) return news;
    if (r.won) {
      s.streak++;
      s.best = Math.max(s.best, s.streak);
      if (r.boss && !s.beaten.includes(r.boss)) s.beaten.push(r.boss);
    } else if (!r.drew) s.streak = 0;
    if (!s.forge && (s.streak >= L.NEED || s.beaten.length)) {
      s.forge = true;
      news.push('forge');
    }
    L.save();
    return news;
  };
  L.load();
})();
