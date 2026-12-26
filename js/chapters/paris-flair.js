'use strict';
// Fight Soccer — Road to Legend, Paris: Le Flair, the meter one match has for
// style. docs/legends/paris.md. Everything is wrapped onto that one match and
// every wrapper calls through: only what the engine reports counts.
(function () {
  const FS = window.FS;
  const F = (FS.ParisFlair = {});
  const hyp = Math.hypot;

  const WISH_FIRST = 4; // seconds of play before the first wish
  const WISH_TIME = 25;
  const WISH_GAP = 5;
  const OVATION = 10; // seconds
  const TURBO = 4;
  const STAR = 0.35; // of the star meter
  const AFTER = 25; // flair when an ovation is over
  const METER = 0.5; // what a point of style is on the meter (the judges count points)
  const SHORT = 0.75; // and in a show of a minute or less, so it can still end on its feet
  const KEEP = 5; // moves remembered for freshness
  const OLE = 6; // seconds an OLÉ still counts for a goal
  const CHAIN = 5; // and a combo
  const LOOK = 1.5;
  const PAIR = 1.25;
  const ARRIVE = 3.5; // a pass that takes longer than this got away
  F.TIMES = { WISH_FIRST, WISH_TIME, WISH_GAP, OVATION, TURBO, STAR, AFTER };
  F.METER = METER;
  F.SHORT = SHORT;

  F.RANKS = [{ name: 'BOF', at: 0 }, { name: 'PAS MAL', at: 25 }, { name: 'CHIC', at: 55 }, { name: 'OVATION', at: 100 }];
  const move = (name, family, pts) => ({ name, family, pts });
  F.MOVES = {
    roulette: move('ROULETTE', 'feet', 12), rainbow: move('RAINBOW', 'feet', 12), elastico: move('ELASTICO', 'feet', 12), flip: move('FLIP', 'feet', 12),
    olay: move('OLÉ', 'feet', 12),
    green: move('GREEN SHOT', 'boot', 6), chip: move('CHIP', 'boot', 8), volley: move('VOLLEY', 'boot', 10), bicycle: move('BICYCLE', 'boot', 16), special: move('SPECIAL', 'boot', 12),
    combo: move('THREE PASSES', 'heart', 9), duo: move('DUO', 'heart', 10),
    goal: move('GOAL', '', 15), 'goal:assist': move('TEAM GOAL', 'heart', 10), 'goal:trick': move('TRICK GOAL', 'feet', 15),
    'goal:chip': move('CHIPPED GOAL', 'boot', 10), 'goal:volley': move('VOLLEY GOAL', 'boot', 15), 'goal:bicycle': move('BICYCLE GOAL', 'boot', 25), 'goal:special': move('SPECIAL GOAL', 'boot', 10),
    // Rookie only, and only yours: defending is style too. No look makes these dearer.
    save: move('SAVE', 'guard', 9), block: move('BLOCK', 'guard', 8), steal: move('CLEAN TACKLE', 'guard', 7),
  };
  const ROOKIE = { fresh: 4, assist: 1.5 }; // the first of each move in a match, and a team goal
  F.ROOKIE = ROOKIE;
  const FEET = ['roulette', 'rainbow', 'elastico', 'flip', 'olay'];
  // level: the lowest `rules.flair.wants` that asks for it.
  F.WANTS = {
    skill: { text: 'A SKILL MOVE', level: 1, ids: FEET },
    combo: { text: 'THREE PASSES', level: 1, ids: ['combo'] },
    green: { text: 'A GREEN SHOT', level: 1, ids: ['green'] },
    chip: { text: 'A CHIP', level: 2, ids: ['chip'] },
    special: { text: 'A SPECIAL MOVE', level: 2, ids: ['special'] },
    volley: { text: 'A VOLLEY', level: 3, ids: ['volley', 'bicycle'] },
    assist: { text: 'A TEAM GOAL', level: 3, ids: ['goal:assist'] },
    // Only asked of a duo of yours that is on the pitch and could go off now.
    onetwo: { text: 'A ONE-TWO', level: 2, ids: ['duo'], duo: 'engines' },
    tricks: { text: 'TWO TRICKS RUNNING', level: 2, ids: ['duo'], duo: 'magic' },
  };
  F.LOOKS = {
    feet: { name: 'THE MAGICIAN', family: 'feet', icon: '🎩', text: 'Skill moves are worth half as much again' },
    boot: { name: 'THE THUNDER', family: 'boot', icon: '⚡', text: 'Shots, chips, volleys and specials are worth half as much again' },
    heart: { name: 'THE MAESTRO', family: 'heart', icon: '🎼', text: 'Passes and assists are worth half as much again' },
  };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // Calls what was there first, then the addition.
  function after(m, name, fn) {
    const real = m[name];
    m[name] = function (...a) {
      const out = real.apply(this, a);
      fn.apply(this, a);
      return out;
    };
  }
  function before(m, name, fn) {
    const real = m[name];
    m[name] = function (...a) {
      fn.apply(this, a);
      return real.apply(this, a);
    };
  }

  const idOf = (p) => (!p ? '' : p.look.legend ? 'captain' : p.look.id);
  F.idOf = idOf;
  const rankOf = (v) => F.RANKS.reduce((n, r, i) => (v >= r.at ? i : n), 0);

  // What the rest of the chapter wants to hear about: 'combo', 'goal', 'ovation',
  // 'stale', 'rank', 'want', 'merci', 'move', 'duo' (one played with the ball).
  F.on = (m, name, fn) => (m.par.on[name] = m.par.on[name] || []).push(fn);
  const emit = (m, name, a, b, c) => (m.par.on[name] || []).forEach((fn) => fn(a, b, c));

  const inSpot = (m, p) => {
    const s = m.par.rule.spot && m.par.spot;
    return !!(s && p && hyp(p.x - s.x, p.y - s.y) <= s.r);
  };
  F.inSpot = inSpot;

  const side = (start) => {
    const v = Math.max(0, Math.min(99, start || 0));
    return { v, rank: rankOf(v), total: 0, ovation: 0, recent: [], pop: null, moves: {}, ovations: 0, wants: 0, turbo: false };
  };

  // How much of its points a move is worth now.
  function fresh(m, S, id) {
    const stale = m.par.rule.stale;
    const n = S.recent.filter((q) => q === id).length;
    return n < stale.length ? stale[n] : 0;
  }

  // One of your pairs, when both of them had a hand in it.
  const isPair = (m, a, b) => a !== b && m.par.rule.pairs.some((q) => q.includes(a) && q.includes(b));

  // A move happened. p: who. o: { lit, pair, duo: which one it was }. Gives back its points with
  // freshness only, which is what a goal is marked on.
  F.add = function (m, team, id, p, o) {
    const s = m.par;
    const S = s && s.flair[team];
    const def = has(F.MOVES, id) && F.MOVES[id];
    if (!S || !def || m.pens) return 0;
    const rule = s.rule;
    const own = team === 0;
    const plain = id === 'goal'; // the base of a goal is whole and forgotten
    const want = own && !plain && s.want ? F.WANTS[s.want.id] : null;
    const wished = !!want && want.ids.includes(id) && (!want.duo || (!!o && o.duo === want.duo));
    const f = plain || wished ? 1 : fresh(m, S, id);
    const base = def.pts * f;
    let mult = wished ? 2 : 1;
    if (own) {
      mult *= rule.gain;
      const look = F.LOOKS[rule.look];
      if (look && def.family === look.family) mult *= LOOK;
      if (o && o.pair) mult *= PAIR;
    }
    if (o && o.lit !== undefined ? o.lit : inSpot(m, p)) mult *= 2;
    if (rule.duo && (id === 'combo' || id === 'goal:assist')) mult *= 2;
    let val = base * mult;
    // Rookie: something new tonight is worth a bit more, and so is finishing a pass.
    if (rule.rookie && own && !plain) {
      if (id === 'goal:assist') val *= ROOKIE.assist;
      if (!has(S.moves, id)) val += ROOKIE.fresh;
    }
    S.total += val;
    if (!plain) {
      S.recent.push(id);
      if (S.recent.length > KEEP) S.recent.shift();
      if (val > 0) {
        const q = (S.moves[id] = S.moves[id] || { n: 0, pts: 0 });
        q.n++;
        q.pts += val;
      }
    }
    const shown = Math.round(val);
    S.pop = { txt: val > 0 ? def.name : 'DÉJÀ VU', pts: shown, t: 1.8 };
    if (p && !plain && s.shown !== m.time + ':' + id) {
      s.shown = m.time + ':' + id;
      // The game has already called out a trick or a shot by name: only the points.
      const called = def.family !== 'heart' && def.family !== 'guard' && !id.startsWith('goal:');
      if (val > 0) m.say((called ? '' : def.name + ' ') + '+' + shown, p.x, p.y, 172, f < 1 ? '#c9bfe8' : '#ff3d9a', called ? 28 : 24);
      else if (own) m.say('DÉJÀ VU', p.x, p.y, 172, '#9a93b8', 26);
    }
    if (own && f === 0) emit(m, 'stale', id, p);
    if (wished) {
      S.wants++;
      s.want = null;
      s.wishIn = WISH_GAP;
      if (p) m.say('MERCI!', p.x, p.y, 210, '#ffd36b', 44);
      FS.Audio.sfx('item');
      m.excite = 1;
      emit(m, 'merci', id, p);
    }
    emit(m, 'move', team, id, p);
    if (!S.ovation) {
      S.v = Math.min(100, S.v + val * (m.duration <= 60 ? SHORT : METER));
      const r = rankOf(S.v);
      if (r > S.rank) {
        S.rank = r;
        if (r < 3) {
          if (own) {
            m.say(F.RANKS[r].name + '!', p ? p.x : FS.PITCH.w / 2, p ? p.y : FS.PITCH.h / 2, 240, '#19e6c8', 36);
            FS.Audio.sfx('ok');
          }
          emit(m, 'rank', team, r);
        }
      }
      if (S.v >= 100) ovation(m, team, p);
    }
    return base;
  };

  // The city stands up.
  function ovation(m, team, p) {
    const S = m.par.flair[team];
    S.v = 100;
    S.rank = 3;
    S.ovation = OVATION;
    S.ovations++;
    S.turbo = true;
    if (m.stars) {
      const was = m.meter[team];
      m.meter[team] = Math.min(1, was + STAR);
      if (was < 1 && m.meter[team] >= 1) FS.Audio.sfx('full');
    }
    const kit = m.teams[team].def;
    m.banner = { txt: team ? '👏 OVATION FOR ' + kit.name : '✨ OVATION! THE CITY STANDS UP ✨', color: team ? '#c9bfe8' : '#ffd36b', t: 0, dur: 3, team };
    m.excite = 1;
    m.flash = Math.max(m.flash, team ? 0.25 : 0.55);
    m.shake = Math.max(m.shake, 8);
    FS.Audio.crowd(1);
    FS.Audio.sfx('star');
    FS.Audio.sfx('final');
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    const cols = ['#ff3d9a', '#ffd36b', '#19e6c8', '#6a3cff', '#fff6e4'];
    for (let i = 0; i < 10; i++) m.puff('confetti', W * (0.05 + i * 0.1), H * (i % 2 ? 0.2 : 0.75), 20, 12, cols[i % cols.length]);
    if (p) m.say('BRAVO!', p.x, p.y, 250, '#fff6e4', 40);
    emit(m, 'ovation', team, p);
  }

  function endOvation(m, team) {
    const S = m.par.flair[team];
    if (!S || !S.ovation) return;
    S.ovation = 0;
    S.turbo = false;
    S.v = AFTER;
    FS.Audio.crowd(0.6);
  }

  // ---------------------------------------------------------------- the wishes
  function wish(m, dt) {
    const s = m.par;
    if (!s.flair[0]) return;
    if (s.want) {
      s.want.t -= dt;
      if (s.want.t <= 0) {
        s.want = null;
        s.wishIn = WISH_GAP;
      }
      return;
    }
    s.wishIn -= dt;
    if (s.wishIn > 0) return;
    const level = s.rule.wants;
    // Nothing is asked twice running, nor a special nobody could pay for.
    const list = Object.keys(F.WANTS).filter((k) => F.WANTS[k].level <= level && k !== s.lastWant && (k !== 'special' || (m.stars && m.meter[0] >= 0.6)) && (!F.WANTS[k].duo || FS.ParisChem.ready(m, F.WANTS[k].duo)));
    const id = list[Math.floor(Math.random() * list.length)];
    if (!id) return;
    s.lastWant = id;
    s.want = { id, text: F.WANTS[id].text, t: WISH_TIME, of: WISH_TIME };
    FS.Audio.sfx('menu');
    emit(m, 'want', id);
  }

  // ---------------------------------------------------------------- the passes
  // A chain is the passes in a row that arrived, one team at a time.
  const unchain = (m) => (m.par.chain = [[], []]);
  function passed(m, from, to) {
    const t = to.team;
    const chain = m.par.chain[t];
    m.par.chain[1 - t] = [];
    chain.push([idOf(from), idOf(to)]);
    if (chain.length < 3) return;
    if (new Set(chain.map((q) => q[1])).size < 2) {
      chain.shift();
      return;
    }
    const pair = chain.some((q) => isPair(m, q[0], q[1]));
    m.par.chain[t] = [];
    m.par.comboAt[t] = m.time;
    F.add(m, t, 'combo', to, { pair });
    emit(m, 'combo', t, to);
  }

  // ---------------------------------------------------------------- the goals
  function goal(m, p, info) {
    const s = m.par;
    const team = info.team;
    const rec = { team, time: m.time, mark: 0, trick: false, chain: false, lit: false, ovation: false, chicken: false };
    s.goal = rec;
    unchain(m);
    if (info.own || !p) return emit(m, 'goal', rec, p, info);
    const b = m.ball;
    const at = m.players.indexOf(p);
    const last = m.tally && m.tally.goals[m.tally.goals.length - 1];
    const maker = last && last.assist ? m.players.find((q) => q.team === team && idOf(q) === last.assist) || null : null;
    const shot = s.shot && s.shot.p === p && s.shot.kick === b.kickId ? s.shot : null;
    const oled = (q) => !!q && m.time - s.ole[m.players.indexOf(q)] <= OLE;
    const S = s.flair[team];
    rec.trick = m.time - s.ole[at] <= OLE || oled(maker);
    rec.chain = m.time - s.comboAt[team] <= CHAIN;
    rec.lit = shot ? shot.lit : inSpot(m, p);
    rec.ovation = !!S && S.ovation > 0;
    rec.chicken = b.chicken > 0 || (!!shot && shot.chicken);
    if (!S) return emit(m, 'goal', rec, p, info);
    const lit = { lit: rec.lit };
    F.add(m, team, 'goal', p, lit);
    let extra = 0;
    const plus = (id, o) => (extra += F.add(m, team, id, p, o || lit));
    if (maker) plus('goal:assist', { lit: rec.lit, pair: isPair(m, last.assist, idOf(p)) });
    if (rec.trick) plus('goal:trick');
    if (shot && shot.chip) plus('goal:chip');
    if (shot && shot.strike) plus(shot.air ? 'goal:bicycle' : 'goal:volley');
    if (info.star) plus('goal:special');
    if (team === 0) rec.mark = FS.clamp(Math.round(3 + (7 * extra) / 35), 1, 10);
    emit(m, 'goal', rec, p, info);
  }

  // What the match says happened (js/tally.js is already listening).
  function heard(m, p, what, info) {
    const s = m.par;
    if (!p || m.pens) return;
    const t = p.team;
    if (what === 'skill') {
      s.ole[m.players.indexOf(p)] = m.time;
      // One trick is one move, however many it beats.
      const trick = p.trick >= 1 && p.trick <= 3;
      if (trick && p.parDone) return;
      if (trick) p.parDone = true;
      F.add(m, t, trick ? ['', 'rainbow', 'roulette', 'elastico'][p.trick] : 'olay', p);
    } else if (what === 'shot') {
      const q = info || {};
      unchain(m);
      s.shot = { p, kick: m.ball.kickId + (q.special ? 0 : 1), chip: !!q.chip, strike: !!q.strike, air: !!q.air, lit: inSpot(m, p), chicken: m.ball.chicken > 0 };
      // Style from your own half is a clearance, not a shot.
      const forward = t === 0 ? p.x > FS.PITCH.w / 2 : p.x < FS.PITCH.w / 2;
      if (q.special || !forward) return;
      if (q.strike) F.add(m, t, q.air ? 'bicycle' : 'volley', p);
      else if (q.chip) F.add(m, t, 'chip', p);
      else if (q.sweet) F.add(m, t, 'green', p);
    } else if (what === 'special') F.add(m, t, 'special', p);
    else if (what === 'goal') goal(m, p, info || {});
    else if (what === 'steal' || what === 'fight') unchain(m);
    if (s.rule.rookie && t === 0 && (what === 'save' || what === 'block' || what === 'steal')) F.add(m, t, what, p);
  }

  // A flip that sails over a slide or a punch meant for him.
  function flips(m) {
    for (const p of m.players) {
      if (p.trick !== 4 || p.parDone || p.z < 40 || p.state !== 'free') continue;
      const o = m.players.find((q) => q.team !== p.team && q.role !== 'gk' && (q.state === 'slide' || q.state === 'punch') && hyp(q.x - p.x, q.y - p.y) < 40);
      if (!o) continue;
      p.parDone = true;
      m.par.ole[m.players.indexOf(p)] = m.time;
      F.add(m, p.team, 'flip', p);
      emit(m, 'flip', p, o);
    }
  }

  function step(m, dt) {
    const s = m.par;
    for (const S of s.flair) if (S && S.pop && (S.pop.t -= dt) <= 0) S.pop = null;
    if (m.pens) {
      endOvation(m, 0);
      endOvation(m, 1);
      s.want = null;
      return;
    }
    if (m.fight || m.magic) return;
    for (const d of FS.ParisChem.news(m, s.duos)) {
      // Your rival may have a duo before you do. Theirs is style only once you have one.
      if (d.team !== 0 && !FS.ParisChem.yours(m)) continue;
      const p = m.ball.owner && m.ball.owner.team === d.team ? m.ball.owner : null;
      F.add(m, d.team, 'duo', p, { duo: d.id, pair: isPair(m, d.pair[0], d.pair[1]) });
      // Those two do with the ball what others need three passes for.
      if (has(FS.ParisChem.CALLS, d.id)) {
        s.comboAt[d.team] = m.time;
        emit(m, 'duo', d.team, p, d.id);
      }
    }
    if (m.phase !== 'play') return;
    flips(m);
    s.flair.forEach((S, t) => {
      if (!S || !S.ovation) return;
      m.excite = Math.max(m.excite, 0.8);
      if (S.turbo) {
        S.turbo = false;
        for (const p of m.players) if (p.team === t && p.role !== 'gk' && p.state !== 'bin') p.eff.turbo = Math.max(p.eff.turbo, TURBO);
      }
      if (S.ovation - dt <= 0) endOvation(m, t);
      else S.ovation -= dt;
    });
    wish(m, dt);
  }

  // rule: plan.rules.flair. Every part of it may be missing.
  F.start = function (m, rule) {
    if (m.par) return m.par;
    const r = rule || {};
    const start = r.start || [0, 0];
    const own = {
      gain: r.gain > 0 ? r.gain : 1,
      start: [start[0] || 0, start[1] || 0],
      both: !!r.both,
      look: has(F.LOOKS, r.look || '') ? r.look : '',
      wants: r.wants || 1,
      stale: Array.isArray(r.stale) && r.stale.length ? r.stale.slice() : [1, 0.5, 0.25, 0],
      pairs: (Array.isArray(r.pairs) ? r.pairs : []).map((q) => q.slice()),
      rookie: !!r.rookie,
      spot: null, // put in by the rules of the event
      duo: false,
    };
    const s = (m.par = {
      flair: [side(own.start[0]), own.both ? side(own.start[1]) : null],
      want: null, wishIn: WISH_FIRST, lastWant: '',
      rush: null, spot: null, wall: null, flocks: [], boss: null, act: null, dark: 0, tips: [], told: {}, tipAt: 0,
      goal: null, dodges: 0, mobbed: 0, pecked: 0, duos: {},
      rule: own, on: {}, shot: null, shown: '',
      had: -1, ole: m.players.map(() => -99), comboAt: [-99, -99], chain: [[], []],
    });
    after(m, 'credit', (p, what, info) => heard(m, p, what, info));
    before(m, 'startTrick', (p) => {
      if (!p.trick) p.parDone = false;
    });
    // A pass that arrives. Anything else that changes hands breaks the chain.
    before(m, 'give', (p) => {
      const b = m.ball;
      const from = b.lastKicker;
      s.shot = null;
      // A kick is over once somebody has had the ball.
      const fresh = s.had !== b.kickId;
      s.had = b.kickId;
      if (m.phase !== 'play' || m.pens) return unchain(m);
      if (from === p) return;
      if (from && from.team === p.team && fresh && b.passKick === b.kickId && !b.shot && b.passAt !== -9 && m.time - b.passAt < ARRIVE) passed(m, from, p);
      else unchain(m);
    });
    after(m, 'kickoff', () => {
      s.shot = null;
      unchain(m);
    });
    after(m, 'startFight', () => unchain(m));
    // In your ovation the Chicken Ball sits still at your feet.
    before(m, 'stepBall', () => {
      const b = m.ball;
      const o = b.owner;
      if (b.chicken > 0 && o && s.flair[o.team] && s.flair[o.team].ovation > 0) b.squirmT = Math.max(b.squirmT, 1);
    });
    after(m, 'update', (dt) => step(m, dt));
    return s;
  };
})();
