'use strict';
// Fight Soccer — Road to Legend: how a player grows. Levels, XP, training.
// docs/legends/career-interface.md. Pure functions: nothing here is kept or drawn.
(function () {
  const FS = window.FS;
  const G = (FS.CareerGrowth = {});
  G.MAX = 10;
  G.XP = [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080];
  // What the training at each level is about.
  const KIND = { 2: 'stat', 3: 'trait', 4: 'stat', 5: 'evo', 6: 'stat', 7: 'trait', 8: 'stat', 9: 'stat', 10: 'mastery' };
  const STEP = 3;
  const TOP = 99;
  const OLD_STEP = 2; // what each version 1 level gave
  const MARKS = 12;
  const ST = ['games', 'wins', 'goals', 'assists', 'saves', 'steals', 'blocks', 'fights', 'skills', 'specials', 'specialGoals', 'clean', 'potm', 'hat'];
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const count = (v) => (Number.isInteger(v) && v > 0 ? v : 0);

  // ---------------------------------------------------------------- the person
  G.levelOf = function (xp) {
    let l = 1;
    while (l < G.MAX && xp >= G.XP[l]) l++;
    return { level: l, from: G.XP[l - 1], next: l < G.MAX ? G.XP[l] : null };
  };
  G.fresh = (how) => ({ xp: 0, picks: [], st: ST.reduce((o, k) => ((o[k] = 0), o), {}), how: Object.assign({ k: 'start' }, how), marks: [], cups: [] });

  G.read = function (p) {
    if (!obj(p) || !Number.isInteger(p.xp) || p.xp < 0) return null;
    const how = G.fresh().how;
    if (obj(p.how)) for (const k of ['k', 'pack', 'ch', 'fx']) if (typeof p.how[k] === 'string') how[k] = p.how[k];
    const n = G.fresh(how);
    n.xp = p.xp;
    let old = 0;
    const taken = new Set();
    for (const q of Array.isArray(p.picks) ? p.picks : []) {
      if (!obj(q) || !IDS.has(q.id)) continue;
      if (q.l === 0 ? q.id !== 'pas' || old++ >= 2 : !has(KIND, String(q.l)) || taken.has(q.l)) continue;
      if (q.l) taken.add(q.l);
      n.picks.push({ l: q.l, id: q.id });
    }
    for (const k of ST) if (obj(p.st)) n.st[k] = count(p.st[k]);
    for (const q of Array.isArray(p.marks) ? p.marks : []) {
      if (!obj(q) || !has(MARK, q.k) || n.marks.length >= MARKS) continue;
      const m = { k: q.k, n: count(q.n) };
      for (const k of ['ch', 'fx', 't']) if (typeof q[k] === 'string') m[k] = q[k].slice(0, 40);
      n.marks.push(m);
    }
    n.cups = (Array.isArray(p.cups) ? p.cups : []).filter((c) => typeof c === 'string');
    return n;
  };

  // Version 1 had levels at 0, 40 and 80 XP, with +2 passing at the last two.
  G.fromV1 = function (xp) {
    const p = G.fresh();
    xp = count(Math.floor(xp));
    p.xp = xp < 80 ? xp : 100 + (xp - 80);
    for (let i = xp >= 80 ? 2 : xp >= 40 ? 1 : 0; i > 0; i--) p.picks.push({ l: 0, id: 'pas' });
    return p;
  };

  // ---------------------------------------------------------------- the choices
  const STATS = {
    spd: ['SPEED', '👟', 'Runs faster'],
    sho: ['SHOOTING', '🎯', 'Harder shots that stray less'],
    pas: ['PASSING', '📬', 'Faster passes'],
    skl: ['SKILL', '✨', 'Skill moves come back sooner'],
    str: ['STRENGTH', '💪', 'Better in fights and tackles'],
    ref: ['REFLEXES', '⚡', 'Moves for a shot sooner'],
    div: ['DIVING', '🤸', 'Dives further in time'],
    thr: ['THROWING', '🤾', 'Faster throws'],
  };
  const KEYS = { gk: ['ref', 'div', 'thr'], out: ['spd', 'sho', 'pas', 'skl', 'str'] };

  // Perk numbers a trait changes. mul: times. add: plus. low: at most. set: exactly.
  // mine: true when the player has as good as this already, from the start. p is
  // his perk, own the part of it that is not his ratings' doing.
  const trait = (name, icon, tip, ops, mine) => Object.assign({ name, icon, tip, mine }, ops);
  const TRAITS = {
    speed: trait('QUICK FEET', '👟', 'Runs 2% faster', { mul: { speed: 1.02 } }, (p, own) => own.speed >= 1.015),
    power: trait('HAMMER', '🔨', 'Shots 4% harder', { mul: { power: 1.04 } }, (p, own) => own.power >= 1.03),
    sweet: trait('SWEET SPOT', '🟢', 'Bigger green zone on the power bar', { add: { sweet: 0.08 } }, (p) => p.sweet >= 0.06),
    quick: trait('SHOWBOAT', '🪩', 'Skill moves come back 20% sooner', { mul: { quick: 0.8 } }, (p, own) => own.quick <= 0.85),
    lungs: trait('BIG LUNGS', '🫁', 'Sprints twice as long', { low: { lungs: 0.45 } }, (p) => p.lungs <= 0.6),
    tough: trait('ROCK', '🪨', 'Rides more slide tackles', { add: { tough: 0.18 } }, (p, own) => own.tough >= 0.15),
    brawn: trait('BRAWLER', '🥊', 'Starts every fight further ahead', { add: { brawn: 0.07 } }, (p, own) => own.brawn >= 0.05),
    volley: trait('ACROBAT', '🚲', 'Volleys 10% harder and straighter', { mul: { volley: 1.1 } }, (p) => p.volley >= 1.05),
    slide: trait('LONG LEGS', '🦵', 'Slide tackles go 20% further', { mul: { slide: 1.2 } }, (p) => p.slide >= 1.15),
    pass: trait('THREADER', '🧵', 'Passes 4% faster', { mul: { pass: 1.04 } }, (p, own) => own.pass >= 1.02),
    chip: trait('CHEEKY CHIP', '🥄', 'Chips fool keepers more often', { add: { chip: 0.2 } }, (p) => p.chip >= 0.15),
    lucky: trait('LUCKY SOCKS', '🧦', 'One green shot in eight catches fire', { add: { lucky: 0.12 } }, (p) => p.lucky > 0),
    read: trait('MIND READER', '🔮', 'Guesses shots right more often', { add: { read: 0.07 } }, (p) => p.read >= 0.08),
    react: trait('CAT NAPPER', '🐈', 'Moves for a shot 7% sooner', { mul: { react: 0.93 } }, () => false),
    dive: trait('RUBBER ARMS', '🐙', 'Dives 6% quicker', { mul: { dive: 1.06 } }, () => false),
    sweeper: trait('SWEEPER', '🧹', 'Comes further off the line', { add: { out: 14 } }, (p) => p.out >= 10),
    ice: trait('ICE BLOCK', '🧊', 'Special shots are never a surprise', { set: { calm: 1 } }, (p) => !!p.calm),
    sling: trait('SLINGSHOT', '🏹', 'Throws 6% faster', { mul: { pass: 1.06 } }, () => false),
  };
  // Level 3 offers the first list, level 7 the second: what is left of the first
  // fills a short one.
  const POOL = {
    gk: { 3: ['read', 'react', 'dive'], 7: ['sweeper', 'ice', 'sling'] },
    out: { 3: ['speed', 'power', 'sweet', 'quick', 'lungs', 'tough'], 7: ['brawn', 'volley', 'slide', 'pass', 'chip', 'lucky'] },
  };

  // ------------------------------------------------------- special move evolutions
  // Each changes only numbers the match reads: time, boost, wait and reach, and
  // keep (star meter left over), speed (of the shot), wide (any distance), long
  // (how long they are out of it) and safe (no drawback).
  const evo = (id, name, icon, text, f) => ({ id, name, icon, text, f });
  const keep = (name) => evo('keep', name, '🔋', 'Keeps 30% of the star meter', (s) => (s.keep = (s.keep || 0) + 0.3));
  const faster = (name, text, k) => evo('speed', name, '🚀', text, (s) => (s.speed = k));
  const wider = (name, text, k) => evo('wide', name, '📏', text, (s) => (s.wide = k));
  const longer = (name, text, k) => evo('long', name, '⏳', text, (s) => (s.long = k));
  const safe = (name, text) => evo('safe', name, '🧯', text, (s) => (s.safe = true));
  const time = (name, text, k) => evo('time', name, '⏱️', text, (s) => (s.time *= k));
  const boost = (name, text, v) => evo('boost', name, '💨', text, (s) => (s.boost = (s.boost || 1) + v));
  const wait = (name) => evo('wait', name, '🔁', 'Ready again 15 seconds sooner', (s) => (s.wait -= 15));
  const run = (name, text, t, v) => evo('run', name, '🏃', text, (s) => Object.assign(s, { time: t, boost: v }));

  const EVOS = {
    arms: () => [wait('BUSY SPIDER'), time('OCTOPUS', 'The giant reach lasts twice as long', 2)],
    scorpion: () => [wait('ENCORE'), time('STILL STINGING', 'Stays ready to strike twice as long', 2)],
    mind: () => [wait('DAILY SHOW'), longer('LONG DANCE', 'They run the wrong way 80% longer', 1.8)],
    wall: () => [wider('LONG ARM OF THE LAW', 'Works from 40% further away', 1.4), run('BREAKAWAY', 'Then 2 seconds of running 30% faster', 2, 1.3), keep('REPEAT OFFENDER')],
    banana: () => [faster('HOT ROCKET', 'Shot 10% faster', 1.1), wider('SILLY BANANA', 'Bends 50% more', 1.5), keep('WHOLE BUNCH')],
    rei: () => [faster('ROYAL DECREE', 'Shot 10% faster', 1.1), wider('LONG LIVE THE KING', 'Stays on fire from 50% further out', 1.5), keep('HEIR TO THE THRONE')],
    hand: () => [faster('FIRM HANDSHAKE', 'Shot 15% faster', 1.15), safe('NOBODY SAW THAT', 'The ref never sees the hand'), keep('OTHER HAND')],
    bend: () => [faster('WHIP IT', 'Shot 15% faster', 1.15), keep('FREE KICK CLUB')],
    header: () => [faster('BIG FOREHEAD', 'Shot 10% faster', 1.1), keep('FRESH HAIRCUT')],
    trueno: () => [faster('FAST STORM', 'Shot 8% faster', 1.08), wider('BIG STORM', 'Zaps people 40% further away', 1.4), keep('SECOND THUNDER')],
    roar: () => [wider('LOUDER', 'The roar reaches 40% further', 1.4), longer('EARS STILL RINGING', 'They stay down 60% longer', 1.6), keep('DEEP BREATH')],
    zilla: () => [time('SEQUEL', 'Stays huge for 2 more seconds', 1.4), boost('BABY ZILLA LEGS', 'Runs much faster while huge', 0.2), safe('IRON STOMACH', 'No dizzy spell after, and keeps the ball')],
    spook: () => [longer('BAD DREAMS', 'The keeper stays frozen 40% longer', 1.4), run('SLEEPWALK', 'Then 3 seconds of running 25% faster', 3, 1.25), keep('RECURRING DREAM')],
    warp: () => [time('SLOW SUNDAY', 'Slow motion lasts 1 more second', 1.34), boost('DOUBLE ESPRESSO', 'Runs even faster during it', 0.2), keep('SPARE BATTERY')],
    slalom: () => [time('LONG SLALOM', 'Lasts 1 more second', 1.36), boost('DOWNHILL', 'Runs faster during it', 0.14), evo('reach', 'OLÉ FACTORY', '🌀', 'Dizzies anyone from 50% further away', (s) => (s.reach *= 1.5))],
    nolook: () => [time('EYES CLOSED', 'They run the wrong way 1 second longer', 1.4), boost('NO LOOK BACK', 'Runs faster during it', 0.25), keep('WINK')],
    headbutt: () => [wider('LONG NECK', 'Starts from 70% further away', 1.7), keep('HARD HEAD')],
    jet: () => [time('LONG HAUL', 'Lasts 1 more second', 1.4), boost('AFTERBURNER', 'Even faster', 0.25), keep('FREQUENT FLYER')],
    samba: () => [time('ENCORE DANCE', 'Everybody stays dizzy 1 second longer', 1.4), wider('BIG CARNIVAL', 'Dizzies people 40% further away', 1.4), keep('NEXT PARADE')],
    onetime: () => [time('PATIENT', 'Waits 3 more seconds for the ball', 1.6), safe('TITANIUM KNEES', 'The knee never tears'), keep('SECOND TOUCH')],
    triple: () => [time('CLONE OVERTIME', 'The copies stay 2 more seconds', 1.4), boost('TRIPLE ESPRESSO', 'Runs faster during it', 0.2), keep('MORE CHIPIS')],
    magic: () => [wider('WIDE SLEEVES', 'Both taps are easier to get right', 1.35), run('VANISHING ACT', 'Then 3 seconds of running 30% faster', 3, 1.3), keep('SECOND RABBIT')],
  };

  // A Legend's power, by what it does. LAST is how long each effect lasts.
  function legendEvos(w) {
    const P = FS.Powers;
    const base = P && P.LAST[w.fx] ? P.LAST[w.fx][w.size - 1] : 0;
    const full = P && P.full(w.fx); // as long as anyone may be out of it
    const speed = faster('EXTRA MUSTARD', w.act === 'throw' ? 'Throws 20% faster' : 'Shot 10% faster', w.act === 'throw' ? 1.2 : 1.1);
    const reach = wider('SUPERSIZE', { blast: 'The blast is 35% bigger', pull: 'Pulls from 35% further away', shot: 'The shot knocks aside a wider path' }[w.act] || 'Reaches people 35% further away', 1.35);
    const lasts = base && base * 1.1 < full ? longer('STICKY', 'The effect lasts longer', 1.3) : null;
    const more = time('EXTENDED CUT', 'Lasts 35% longer', 1.35);
    const nitro = boost('NITRO', 'Runs even faster during it', 0.2);
    const meter = keep('LEFTOVERS');
    const lap = run('VICTORY LAP', 'Then 3 seconds of running 30% faster', 3, 1.3);
    const list = { shot: [speed, reach, meter], throw: [speed, lasts, meter], blast: [reach, lasts, meter], dash: [more, nitro, reach], grow: [more, nitro, reach], wave: [lasts || lap, meter], pull: [w.size < 3 ? reach : lap, lasts, meter] }[w.act].filter(Boolean);
    if (w.cost !== 'none') list.splice(Math.min(2, list.length), 1, safe('NO SIDE EFFECTS', 'Using it costs nothing'));
    return list;
  }
  const evosFor = (star) => {
    const s = star.sig;
    if (!s) return [];
    // A switched move is no longer the one that was upgraded. What still works on it says so.
    if (s.mv) return s.evoOf ? evosFor({ sig: s.evoOf }).filter((o) => (s.evoOk || []).includes(o.id)) : [];
    if (s.k === 'legend') return legendEvos(s.w);
    return has(EVOS, s.k) ? EVOS[s.k]() : [];
  };

  // ------------------------------------------------------------------- mastery
  const master = (id, name, icon, tip, f) => ({ id, name, icon, tip, f });
  const MASTERY = {
    gk: [
      master('brick', 'BRICK WALL', '🧱', 'Moves 8% sooner and dives 5% quicker', (p) => Object.assign(p, { react: p.react * 0.92, dive: p.dive * 1.05 })),
      master('libero', 'SWEEPER KING', '👑', 'Guesses shots better and throws 6% faster', (p) => Object.assign(p, { read: (p.read || 0) + 0.05, pass: p.pass * 1.06 })),
      master('diva', 'PRIMA DONNA', '💅', 'The special is ready 15 seconds sooner', (p, s) => (s.wait -= 15)),
    ],
    out: [
      master('star', 'MAIN CHARACTER', '⭐', 'Keeps 20% of the star meter after a special', (p, s) => (s.keep = (s.keep || 0) + 0.2)),
      master('sniper', 'ICE COLD', '🎯', 'Shots stray less and the green zone grows', (p) => Object.assign(p, { aim: Math.max(0.3, p.aim - 0.2), sweet: (p.sweet || 0) + 0.06 })),
      master('bully', 'KING OF THE CAGE', '🦁', 'Starts fights ahead and rides more tackles', (p) => Object.assign(p, { brawn: (p.brawn || 0) + 0.08, tough: (p.tough || 0) + 0.1 })),
    ],
  };

  const IDS = new Set(
    Object.keys(STATS).concat(Object.keys(TRAITS), ['keep', 'speed', 'wide', 'long', 'safe', 'time', 'boost', 'wait', 'reach', 'run', 'brick', 'libero', 'diva', 'star', 'sniper', 'bully'])
  );

  IDS.add('rest').add('nap'); // the day off, when there is nothing to choose

  // ------------------------------------------------------------------- growing
  const role = (star) => (star.pos === 'gk' ? 'gk' : 'out');
  // What his ratings alone are worth in perk numbers: rate() on a blank copy.
  // rate: how these rules turn ratings into numbers.
  function rated(pos, stats, rate) {
    const c = { pos, stats, perk: {} };
    rate(c);
    return c;
  }
  // The part of his perk that is not his ratings' doing.
  function ownPerk(star, rate) {
    const r = rated(star.pos, star.stats, rate).perk;
    const own = {};
    for (const k of ['speed', 'power', 'pass', 'quick']) own[k] = (star.perk[k] || 1) / (r[k] || 1);
    for (const k of ['tough', 'brawn']) own[k] = (star.perk[k] || 0) - (r[k] || 0) + 1e-9;
    return own;
  }
  // Moves his perk numbers from the old ratings to the new ones.
  function rerate(g, stats, rate) {
    const was = rated(g.pos, g.stats, rate).perk;
    const now = rated(g.pos, stats, rate);
    for (const k of Object.keys(now.perk)) {
      if (now.perk[k] === was[k]) continue; // untrained: not even a rounding error
      if (k === 'tough' || k === 'brawn' || k === 'aim') g.perk[k] = (g.perk[k] || 0) - was[k] + now.perk[k];
      else g.perk[k] = ((g.perk[k] === undefined ? was[k] : g.perk[k]) / was[k]) * now.perk[k];
    }
    g.stats = stats;
    g.ovr = now.ovr;
  }
  function addTrait(perk, t) {
    for (const k in t.mul || {}) perk[k] = (perk[k] === undefined ? 1 : perk[k]) * t.mul[k];
    for (const k in t.add || {}) perk[k] = (perk[k] || 0) + t.add[k];
    for (const k in t.low || {}) perk[k] = Math.min(perk[k] === undefined ? 1 : perk[k], t.low[k]);
    Object.assign(perk, t.set);
  }
  const named = (id, o) => ({ id, name: o.name, tip: o.tip || o.text, icon: o.icon });
  const canTake = (g, own, id) => !g.traits.some((q) => q.id === id) && !TRAITS[id].mine(g.perk, own);
  const inPool = (star, id) => POOL[role(star)][3].includes(id) || POOL[role(star)][7].includes(id);

  // One pick into the copy. Anything unknown or not allowed is left out.
  // by: rate, as above, and raise, what training does to one rating.
  function train(g, own, l, id, by) {
    const keys = KEYS[role(g)];
    if (l === 0) {
      const k = g.pos === 'gk' ? 'thr' : 'pas';
      if (id === 'pas') rerate(g, Object.assign({}, g.stats, { [k]: Math.min(TOP, g.stats[k] + OLD_STEP) }), by.rate);
      return;
    }
    if (KIND[l] === 'stat' && keys.includes(id)) rerate(g, Object.assign({}, g.stats, { [id]: by.raise(g.stats[id]) }), by.rate);
    else if (KIND[l] === 'trait' && inPool(g, id) && canTake(g, own, id)) {
      addTrait(g.perk, TRAITS[id]);
      g.traits.push(named(id, TRAITS[id]));
    } else if (KIND[l] === 'evo' || KIND[l] === 'mastery') {
      const list = KIND[l] === 'evo' ? evosFor(g) : MASTERY[role(g)];
      const o = list.find((q) => q.id === id);
      if (!o) return;
      if (KIND[l] === 'evo') {
        o.f(g.sig);
        g.evo.push(named(id, o));
        if (id === 'safe' && g.sig.w) g.sig.w = Object.assign({}, g.sig.w, { cost: 'none' });
      } else {
        o.f(g.perk, g.sig);
        g.mastery = named(id, o);
      }
    }
  }

  const untrained = (star) => Object.assign({}, star, { stats: Object.assign({}, star.stats), perk: Object.assign({}, star.perk), sig: star.sig ? Object.assign({}, star.sig) : star.sig, traits: [], evo: [], mastery: null });
  // A card has no place of its own for a mastery, so it is listed with the traits.
  function finish(g) {
    if (g.mastery) g.traits.push(g.mastery);
    return g;
  }
  const CLASSIC = { rate: (c) => FS.rateStar(c), raise: (v) => Math.min(TOP, v + STEP) };

  // The only place training becomes numbers. star is a rated star and is never
  // changed: rating it again would multiply its perks twice.
  G.grow = function (star, picks) {
    const g = untrained(star);
    const own = ownPerk(star, CLASSIC.rate);
    const done = new Set();
    let old = 0;
    const list = (Array.isArray(picks) ? picks : []).filter(obj);
    for (const l of [0, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      for (const q of list) {
        if (q.l !== l || (l ? done.has(l) : old >= 2)) continue;
        if (l) done.add(l);
        else old++;
        train(g, own, l, q.id, CLASSIC);
      }
    }
    return finish(g);
  };

  // ---------------------------------------------------------------- what waits
  // The levels reached with nothing picked. standIn: a version 1 player's passing
  // stands in for the first one.
  function waiting(p, standIn) {
    const taken = new Set(p.picks.map((q) => q.l));
    if (standIn && taken.has(0)) taken.add(2);
    const out = [];
    for (let l = 2; l <= G.levelOf(p.xp).level; l++) if (!taken.has(l)) out.push(l);
    return out;
  }
  G.pending = (p) => waiting(p, true).length;

  const option = (id, name, icon, text, was, now, off) => ({ id, name, icon, text, was, now, off: !!off });
  // stat(k): the rating before and after training it. skip: traits not to offer.
  function options(g, own, level, stat, skip) {
    const kind = KIND[level];
    if (kind === 'stat') {
      const list = KEYS[role(g)].map((k) => {
        const [was, now] = stat(k);
        return option(k, STATS[k][0], STATS[k][1], was === now ? 'Already as good as it gets' : STATS[k][2], was, now, was === now);
      });
      // Nothing left to train: the level still has to be spent on something.
      if (list.every((o) => o.off)) list.push(option('rest', 'DAY OFF', '🏖️', 'Nothing left to learn here', null, null, false));
      return list.slice(-6);
    }
    let list;
    if (kind === 'trait') {
      const pool = POOL[role(g)];
      const open = (ids) => ids.filter((id) => canTake(g, own, id) && !(skip && skip.has(id)));
      list = open(pool[level]);
      for (const id of open(pool[level === 3 ? 7 : 3])) if (list.length < 2) list.push(id);
      list = list.map((id) => option(id, TRAITS[id].name, TRAITS[id].icon, TRAITS[id].tip, null, null));
    } else if (kind === 'evo') list = evosFor(g).map((o) => option(o.id, o.name, o.icon, o.text, null, null));
    else list = MASTERY[role(g)].map((o) => option(o.id, o.name, o.icon, o.tip, null, null));
    while (list.length < 2) list.push(option(list.length ? 'rest' : 'nap', 'DAY OFF', '🏖️', 'Skip this one', null, null));
    return list.slice(0, 6);
  }
  const TITLE = { stat: 'TRAINING DAY', trait: 'NEW HABIT', evo: 'UPGRADE THE SPECIAL', mastery: 'MASTERY' };

  const choiceAt = (levels, list) => ({ level: levels[0], kind: KIND[levels[0]], title: TITLE[KIND[levels[0]]], left: levels.length - 1, options: list });
  G.choice = function (p, star) {
    const levels = waiting(p, true);
    if (!levels.length) return null;
    const g = G.grow(star, p.picks);
    const stat = (k) => [g.stats[k], CLASSIC.raise(g.stats[k])];
    return choiceAt(levels, options(g, ownPerk(star, CLASSIC.rate), levels[0], stat));
  };
  // The person with one choice made, or null when it was not on offer.
  function picked(p, c, id) {
    if (!c || !c.options.some((o) => o.id === id && !o.off)) return null;
    const n = copy(p);
    n.picks.push({ l: c.level, id });
    return n;
  }
  G.pick = (p, star, id) => picked(p, G.choice(p, star), id);

  // ---------------------------------------------------------------- one match
  // What he did, by where he plays: [count, points each, how many count, words].
  // Each place can fill the 20 by doing its own job.
  const WORTH = {
    gk: [['saves', 4, 5, 'Saves'], ['clean', 8, 1, 'Clean sheet'], ['assists', 6, 1, 'Set up a goal'], ['goals', 8, 1, 'Scored'], ['fights', 2, 2, 'Fights won'], ['touches', 1, 3, 'Kept it busy']],
    def: [['goals', 7, 2, 'Goals'], ['assists', 5, 2, 'Assists'], ['clean', 5, 1, 'Clean sheet'], ['steals', 1, 5, 'Balls won'], ['blocks', 1, 3, 'Blocks'], ['fights', 2, 2, 'Fights won'], ['shots', 1, 2, 'Had a go'], ['skills', 1, 3, 'Skill moves'], ['specials', 2, 1, 'Special move'], ['touches', 1, 2, 'On the ball']],
    fwd: [['goals', 7, 2, 'Goals'], ['assists', 5, 2, 'Assists'], ['steals', 1, 5, 'Balls won'], ['blocks', 1, 2, 'Blocks'], ['fights', 2, 2, 'Fights won'], ['shots', 1, 3, 'Had a go'], ['skills', 1, 3, 'Skill moves'], ['specials', 2, 1, 'Special move'], ['touches', 1, 2, 'On the ball']],
  };
  const MOST = 20;
  // [{ text, n }] for a Tally at pos, not yet held to the most.
  G.worth = function (tally, pos, clean) {
    const out = [];
    if (!tally) return out;
    for (const [k, each, most, text] of WORTH[has(WORTH, pos) ? pos : 'fwd']) {
      const n = Math.min(most, k === 'clean' ? (clean ? 1 : 0) : count(tally[k]));
      if (n) out.push({ text, n: n * each });
    }
    return out;
  };
  function contribution(tally, pos, clean) {
    const out = [];
    let left = MOST;
    for (const q of G.worth(tally, pos, clean)) {
      if (left <= 0) break;
      out.push({ text: q.text, n: Math.min(left, q.n) });
      left -= q.n;
    }
    return out;
  }

  // ------------------------------------------------------------------- moments
  // best: a second one is kept too, when a later match beats the first.
  const MARK = {
    debut: ['👋', 'First match'],
    goal: ['⚽', 'First goal'],
    assist: ['🤝', 'First assist'],
    hat: ['🎩', 'Hat-trick', true],
    saves: ['🧤', 'Saved everything', true],
    clean: ['🚫', 'First clean sheet'],
    late: ['⏰', 'Won it at the death'],
    special: ['🌟', 'First special goal'],
    potm: ['🏅', 'Player of the match'],
    lv5: ['🖐️', 'Reached level 5'],
    lv10: ['🔟', 'Reached level 10'],
  };
  const markText = (m) => MARK[m.k][1] + (m.k === 'hat' ? ': ' + m.n + ' goals' : m.k === 'saves' ? ': ' + m.n + ' saves' : '');
  // Puts one moment in and says whether it is news.
  function remember(p, m) {
    const same = p.marks.filter((q) => q.k === m.k);
    if (same.length && !(MARK[m.k][2] && same.every((q) => q.n < m.n))) return false;
    if (same.length > 1) p.marks.splice(p.marks.indexOf(same[1]), 1);
    if (p.marks.length >= MARKS) {
      // Full: a best-of goes before a first.
      const at = p.marks.findIndex((q, i) => p.marks.findIndex((r) => r.k === q.k) !== i);
      if (at < 0) return false;
      p.marks.splice(at, 1);
    }
    p.marks.push(m);
    return true;
  }

  // replay: what a match played again pays, from what it would have paid.
  function earn(p, ev, replay) {
    const n = copy(p);
    const t = ev.tally || null;
    const at = () => ({ level: G.levelOf(n.xp).level, xp: n.xp });
    const before = at();
    const parts = [];
    if (ev.xp !== false && (!ev.replay || replay)) {
      parts.push({ text: 'Played the match', n: 20 });
      if (ev.won) parts.push({ text: 'Won', n: 10 });
      parts.push(...contribution(t, ev.pos, ev.clean));
      if (ev.potm) parts.push({ text: 'Player of the match', n: 5 });
    }
    let gained = parts.reduce((a, q) => a + q.n, 0);
    if (ev.replay && gained) {
      gained = replay(gained);
      parts.splice(0, parts.length, { text: 'Replay: half XP', n: gained });
    }
    n.xp += gained;
    const st = n.st;
    st.games++;
    if (ev.won) st.wins++;
    if (ev.potm) st.potm++;
    if (ev.clean) st.clean++;
    if (t) {
      for (const k of ['goals', 'assists', 'saves', 'steals', 'blocks', 'fights', 'skills', 'specials', 'specialGoals']) st[k] += count(t[k]);
      if (t.goals >= 3) st.hat++;
    }
    const after = at();
    const got = (k, yes, v) => yes && { k, n: v || 0 };
    const news = [
      got('debut', true),
      t && got('goal', t.goals > 0),
      t && got('assist', t.assists > 0),
      t && got('hat', t.goals >= 3, t.goals),
      t && got('saves', ev.pos === 'gk' && t.saves >= 4, t.saves),
      got('clean', ev.clean && ev.pos !== 'fwd'),
      t && got('late', t.winner > 0),
      t && got('special', t.specialGoals > 0),
      got('potm', ev.potm),
      got('lv5', after.level >= 5),
      got('lv10', after.level >= 10),
    ].filter(Boolean);
    const marks = [];
    for (const m of news) {
      if (ev.chapter) m.ch = ev.chapter;
      if (ev.fixture) m.fx = ev.fixture;
      if (ev.title) m.t = ev.title;
      if (remember(n, m)) marks.push({ icon: MARK[m.k][0], text: markText(m) });
    }
    return { person: n, gained, parts, before, after, up: after.level > before.level, marks };
  }
  G.earn = (p, ev) => earn(p, ev, null);

  // -------------------------------------------------------------- achievements
  const badge = (id, icon, name, text, k, at) => ({ id, icon, name, text, k, at });
  const BADGES = [
    badge('furniture', '🪑', 'PART OF THE FURNITURE', 'Played 10 matches', 'games', 10),
    badge('winner', '😎', 'USED TO IT', 'Won 8 matches', 'wins', 8),
    badge('machine', '🤖', 'GOAL VENDING MACHINE', 'Scored 10 goals', 'goals', 10),
    badge('hat', '🎩', 'NEEDS A BIGGER HAT', 'Scored a hat-trick', 'hat', 1),
    badge('butler', '🤵', 'THE BUTLER', 'Set up 6 goals', 'assists', 6),
    badge('wall', '🧱', 'HUMAN DOORMAT', 'Made 20 saves', 'saves', 20),
    badge('pick', '🕵️', 'PICKPOCKET', 'Won the ball 20 times', 'steals', 20),
    badge('ouch', '🤕', 'FACE FIRST', 'Blocked 8 shots or passes', 'blocks', 8),
    badge('knuckles', '🥊', 'KNUCKLE SANDWICH', 'Won 10 fights', 'fights', 10),
    badge('show', '🦚', 'SHOW-OFF', 'Beat players with 15 skill moves', 'skills', 15),
    badge('drama', '🎭', 'DRAMA QUEEN', 'Used 10 special moves', 'specials', 10),
    badge('fireworks', '🎆', 'FIREWORKS', 'Scored 5 special goals', 'specialGoals', 5),
    badge('door', '🔒', 'CLOSED FOR LUNCH', 'Kept 3 clean sheets', 'clean', 3),
    badge('fans', '📣', 'MUM IS SO PROUD', 'Player of the match 4 times', 'potm', 4),
  ];
  G.badges = (p) => BADGES.filter((b) => p.st[b.k] >= b.at).map((b) => ({ id: b.id, icon: b.icon, name: b.name, text: b.text }));

  const NAMES = { games: 'Matches', wins: 'Wins', goals: 'Goals', assists: 'Assists', saves: 'Saves', steals: 'Balls won', blocks: 'Blocks', fights: 'Fights won', skills: 'Skill moves', specials: 'Specials used', specialGoals: 'Special goals', clean: 'Clean sheets', potm: 'Best on the pitch', hat: 'Hat-tricks' };
  // g: the player as grown. list: the picks that count.
  function profile(p, star, g, list) {
    const told = (q) => {
      if (q.l === 0) return { name: 'OLD LESSONS', icon: '📼', text: (star.pos === 'gk' ? 'Throwing +' : 'Passing +') + OLD_STEP };
      const kind = KIND[q.l];
      if (kind === 'stat' && STATS[q.id] && KEYS[role(star)].includes(q.id)) return { name: STATS[q.id][0], icon: STATS[q.id][1], text: STATS[q.id][0][0] + STATS[q.id][0].slice(1).toLowerCase() + ' training' };
      const o = kind === 'trait' ? g.traits.find((x) => x.id === q.id) && named(q.id, TRAITS[q.id]) : kind === 'evo' ? g.evo.find((x) => x.id === q.id) : kind === 'mastery' && g.mastery && g.mastery.id === q.id ? g.mastery : null;
      return o ? { name: o.name, icon: o.icon, text: o.tip } : null;
    };
    const picks = list
      .slice()
      .sort((a, b) => a.l - b.l)
      .map((q) => {
        const o = told(q);
        return o && { level: q.l, name: o.name, icon: o.icon, text: o.text };
      })
      .filter(Boolean);
    // A keeper's list leads with saves, and nobody is shown a row of noughts.
    const first = star.pos === 'gk' ? ['games', 'wins', 'saves', 'clean'] : ['games', 'wins', 'goals', 'assists'];
    const st = first.concat(ST.filter((k) => !first.includes(k) && p.st[k] > 0)).map((k) => ({ name: NAMES[k], n: p.st[k] }));
    const marks = p.marks.map((m) => ({ icon: MARK[m.k][0], text: markText(m), when: m.t || m.ch || 'Once' }));
    return { picks, st, marks, badges: G.badges(p).map((b) => ({ icon: b.icon, name: b.name, text: b.text })) };
  }
  G.profile = (p, star) => profile(p, star, G.grow(star, p.picks), p.picks);

  // ---------------------------------------------------------------- whose rules
  // The same functions for a career's rules. docs/legends/rookie-interface.md
  // Classic: every pick it has stands, so there is nothing to choose again.
  G.reconcile = (p) => p;
  G.retrain = (p) => Object.assign(copy(p), { picks: [] });

  // Rookie: +1 to every rating at each level, then that level's pick, and no step
  // goes past its level's ceiling. FS.CareerRules has the numbers.
  const rookie = Object.assign({}, G);
  const levelOf = (p) => G.levelOf(p.xp).level;
  // A ceiling stops a rating rising. It never takes anything away.
  const raise = (v, n, cap) => Math.max(v, Math.min(cap, v + n));
  const training = (l) => ({ rate: (c) => FS.CareerRules.rate(c), raise: (v) => raise(v, FS.CareerRules.FOCUS, FS.CareerRules.cap(l)) });

  // Always from the level 1 star, so nothing ever adds up twice.
  rookie.grow = function (star, picks, level) {
    const R = FS.CareerRules;
    const top = Math.max(1, Math.min(G.MAX, Math.floor(level) || 1));
    const g = untrained(star);
    const own = ownPerk(star, R.rate);
    const list = (Array.isArray(picks) ? picks : []).filter(obj);
    for (let l = 2; l <= top; l++) {
      const stats = {};
      for (const k of Object.keys(g.stats)) stats[k] = raise(g.stats[k], R.EACH, R.cap(l));
      rerate(g, stats, R.rate);
      const q = list.find((x) => x.l === l);
      if (q) train(g, own, l, q.id, training(l));
    }
    return Object.assign(finish(g), { level: top, cap: R.cap(top) });
  };

  // What one step would do to a rating of g, who has just arrived at level l.
  const step = (g, l) => (k) => [g.stats[k], training(l).raise(g.stats[k])];

  rookie.pending = (p) => waiting(p).length;
  // Levels may be chosen late. The ratings shown are the ones the player has now
  // and would have now; traits and moves are judged as they were at that level.
  rookie.choice = function (p, star) {
    const levels = waiting(p);
    if (!levels.length) return null;
    const l = levels[0];
    const level = levelOf(p);
    const then = rookie.grow(star, p.picks.filter((q) => q.l < l), l);
    const now = rookie.grow(star, p.picks, level);
    const stat = (k) => [now.stats[k], rookie.grow(star, p.picks.concat({ l, id: k }), level).stats[k]];
    // A trait already chosen for a later level is not offered again.
    const skip = new Set(p.picks.map((q) => q.id));
    return choiceAt(levels, options(then, ownPerk(star, FS.CareerRules.rate), l, stat, skip));
  };
  rookie.pick = (p, star, id) => picked(p, rookie.choice(p, star), id);
  rookie.profile = function (p, star) {
    const level = levelOf(p);
    return profile(p, star, rookie.grow(star, p.picks, level), p.picks.filter((q) => q.l > 0 && q.l <= level));
  };
  rookie.earn = (p, ev) => earn(p, ev, (n) => Math.floor(n / 2));

  // For a player who is somebody else now, or was saved by hand: every pick is
  // tried again, lowest level first, and the impossible ones wait to be chosen.
  rookie.reconcile = function (p, star) {
    const own = ownPerk(star, FS.CareerRules.rate);
    const kept = [];
    for (let l = 2; l <= levelOf(p); l++) {
      const q = p.picks.find((x) => x.l === l);
      if (!q) continue;
      const then = rookie.grow(star, kept, l);
      const skip = new Set(p.picks.filter((x) => x.id !== q.id).map((x) => x.id));
      if (options(then, own, l, step(then, l), skip).some((o) => o.id === q.id && !o.off)) kept.push(q);
    }
    if (kept.length === p.picks.length) return p;
    const left = p.picks.filter((q) => kept.includes(q)).map((q) => ({ l: q.l, id: q.id }));
    // Once more: with a pick gone, another may no longer be allowed.
    return rookie.reconcile(Object.assign(copy(p), { picks: left }), star);
  };

  // Five outfield ratings and the one always trained: what they come to.
  rookie.preview = function (stats, key, level) {
    const R = FS.CareerRules;
    const c = { pos: 'fwd', stats: Object.assign({}, stats), perk: {} };
    R.rate(c);
    const g = rookie.grow(c, R.FOCUS_AT.map((l) => ({ l, id: key })), level === undefined ? G.MAX : level);
    return { stats: g.stats, ovr: g.ovr };
  };

  G.under = rookie.under = (rules) => (rules === 'rookie' ? rookie : G);
})();
