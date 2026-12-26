'use strict';
// Fight Soccer — the star draft's players: who they are, what they are always
// good at (perk) and the special move they cash a full star meter in for (sig).
// The match hooks in game.js call the methods added to Match at the bottom.
(function () {
  const FS = window.FS;
  const Match = FS.Match;
  const clamp = FS.clamp;
  const rand = FS.rand;
  const hyp = Math.hypot;
  let W = 0; // the pitch, always the size of the match at hand
  FS.onPitch((w) => (W = w));
  const BG = 1150; // gravity on the ball, as in game.js

  // stats: the ratings on the card, out of 99. rate() below turns them into perk
  // numbers, so they really change how he plays.
  // price: what he costs in a cash draft. tools/starcheck.js says if it is fair.
  // perk numbers are read all over game.js; a missing one means "like anyone else".
  // sig.when: 'ball' he needs the ball, 'def' an opponent has it nearby,
  // 'near' an opponent is in reach, 'any' whenever they like, 'auto' a keeper
  // does it by himself.
  // sig.time: how long the effect lasts. sig.boost: running speed while it does.
  // Trained players (js/careergrowth.js) may also have, and nobody else does:
  // sig.keep: star meter left after using it. speed: how much faster the shot.
  // wide: how much further it reaches. long: how much longer they are out of it.
  // safe: no drawback.
  FS.STARS = [
    {
      id: 'arana', n: 'Black Spider', num: 1, pos: 'gk', skin: 0, hair: 'cap', hc: '#15151c',
      stats: { ref: 95, div: 91, thr: 82 }, price: 18,
      perk: { read: 0.11 }, perkT: 'Reads shots early',
      sig: { k: 'arms', name: 'EIGHT ARMS', tip: 'Now and then he grows a giant reach and saves everything near him', when: 'auto', time: 2, wait: 55 },
    },
    {
      id: 'loco', n: 'El Loco', num: 22, pos: 'gk', skin: 3, hair: 'curls', hc: '#17100a', stache: true,
      stats: { ref: 92, div: 90, thr: 95 }, price: 18,
      perk: { out: 16, read: 0.09 }, perkT: 'Comes further off his line',
      sig: { k: 'scorpion', name: 'SCORPION!', tip: 'Now and then he heels a shot away and launches a counter-attack', when: 'auto', time: 1.6, wait: 55 },
    },
    {
      id: 'dibu', n: 'Dibu', num: 23, pos: 'gk', skin: 1, hair: 'short', hc: '#2a1a0c', beard: '#3a2414',
      stats: { ref: 92, div: 90, thr: 84 }, price: 18,
      perk: { calm: 1, read: 0.04 }, perkT: 'Special shots never surprise him',
      sig: { k: 'mind', name: 'MIND GAMES', tip: 'Now and then he dances on his line and the other team runs the wrong way', when: 'auto', time: 1.2, wait: 55 },
    },
    {
      id: 'capitano', n: 'Il Capitano', num: 3, pos: 'def', skin: 0, hair: 'long', hc: '#2b1a0e',
      stats: { spd: 86, sho: 74, pas: 88, skl: 78, str: 95 }, price: 24,
      perk: { slide: 1.25 }, perkT: 'Longer slide tackles',
      sig: { k: 'wall', name: 'THE WALL', tip: 'Without the ball: a homing tackle that cannot miss, and he keeps the ball', when: 'def', time: 0 },
    },
    {
      id: 'bala', n: 'Hombre Bala', num: 6, pos: 'def', skin: 3, hair: 'bald', hc: '#111111',
      stats: { spd: 87, sho: 95, pas: 78, skl: 74, str: 86 }, price: 20,
      perk: { power: 1.05 }, perkT: 'The hardest shot in the draft',
      sig: { k: 'banana', name: 'BANANA ROCKET', tip: 'A wild shot that starts wide and bends into the corner', when: 'ball', time: 0, shot: true },
    },
    {
      id: 'tarzan', n: 'Tarzán', num: 5, pos: 'def', skin: 1, hair: 'curls', hc: '#4a2c14',
      stats: { spd: 82, sho: 66, pas: 76, skl: 66, str: 97 }, price: 14,
      perk: { brawn: 0.08 }, perkT: 'Starts every fight well ahead',
      sig: { k: 'roar', name: 'JUNGLE ROAR', tip: 'Without the ball: a roar that knocks over everyone near him', when: 'def', time: 0 },
    },
    // Oscar Alba and Migueldinho cost the same, so that one team can buy both in a
    // cash draft and still fill its other two places.
    {
      id: 'oscar', n: 'Oscar Alba', num: 3, pos: 'def', skin: 2, hair: 'mane', hc: '#2a1a0e',
      stats: { spd: 93, sho: 78, pas: 90, skl: 86, str: 90 }, price: 28,
      perk: { lungs: 0.3 }, perkT: 'Runs all day: sprints three times as long',
      sig: { k: 'zilla', name: 'OSCARZILLA', tip: 'Huge for 5 seconds: anyone he touches goes flying. Then he shrinks, dizzy, and drops the ball', when: 'any', time: 5, boost: 1.12 },
    },
    {
      id: 'juancho', n: 'Juancho', num: 4, pos: 'def', skin: 2, hair: 'short', hc: '#17100a', beard: '#17100a',
      stats: { spd: 90, sho: 85, pas: 84, skl: 80, str: 97 }, price: 28,
      perk: { tough: 0.2 }, perkT: 'Rides slide tackles',
      sig: { k: 'spook', name: 'NIGHTMARE', tip: 'Terrifies the other keeper, who freezes with fear for 2.5 seconds. Shoot!', when: 'any', time: 0 },
    },
    {
      id: 'caroloca', n: 'Caroloca', num: 11, pos: 'def', skin: 1, hair: 'long', hc: '#7a3b1d',
      stats: { spd: 94, sho: 80, pas: 85, skl: 88, str: 74 }, price: 28,
      perk: { lungs: 0.5 }, perkT: 'Sprints twice as long',
      sig: { k: 'warp', name: 'ENERGY RUSH', tip: 'She speeds up, everybody else is in slow motion for 3 seconds. Her shot ends it', when: 'any', time: 3, boost: 1.35 },
    },
    {
      id: 'rei', n: 'O Rei', num: 10, pos: 'fwd', skin: 5, hair: 'short', hc: '#120c06',
      stats: { spd: 92, sho: 95, pas: 88, skl: 94, str: 82 }, price: 36,
      perk: { volley: 1.12 }, perkT: 'Deadly volleys and bicycle kicks',
      sig: { k: 'rei', name: "THE KING'S KICK", tip: 'Flicks it up and hits a flaming bicycle kick', when: 'ball', time: 0, shot: true, air: true },
    },
    {
      id: 'diez', n: 'El Diez', num: 10, pos: 'fwd', skin: 1, hair: 'curls', hc: '#17100a',
      stats: { spd: 88, sho: 92, pas: 91, skl: 97, str: 82 }, price: 34,
      perk: { tough: 0.25 }, perkT: 'Rides slide tackles',
      sig: { k: 'hand', name: 'HAND OF GOD', tip: 'Punches it in over the keeper. Sometimes the ref sees it: yellow card', when: 'ball', time: 0, shot: true, air: true },
    },
    {
      id: 'pulga', n: 'La Pulga', num: 10, pos: 'fwd', skin: 0, hair: 'short', hc: '#6b3f1d', beard: '#8a5426',
      stats: { spd: 90, sho: 94, pas: 95, skl: 98, str: 76 }, price: 34,
      perk: { glue: 1 }, perkT: 'The ball is glued to his feet',
      sig: { k: 'slalom', name: 'SLALOM', tip: 'Glides past everyone for 2.8 seconds. Slide tackles miss him', when: 'ball', time: 2.8, boost: 1.32, reach: 74 },
    },
    {
      id: 'bicho', n: 'El Bicho', num: 7, pos: 'fwd', skin: 1, hair: 'quiff', hc: '#17100a',
      stats: { spd: 92, sho: 95, pas: 80, skl: 87, str: 88 }, price: 30,
      perk: { leap: 1.2 }, perkT: 'Jumps higher, reaches higher balls',
      sig: { k: 'header', name: 'SKY HEADER', tip: 'A huge leap and a bullet header', when: 'ball', time: 0, shot: true, air: true },
    },
    {
      id: 'dinho', n: 'Dinho', num: 80, pos: 'fwd', skin: 3, hair: 'tail', hc: '#17100a',
      stats: { spd: 85, sho: 84, pas: 89, skl: 98, str: 73 }, price: 26,
      perk: { quick: 0.7 }, perkT: 'Skill moves recharge fast',
      sig: { k: 'nolook', name: 'NO-LOOK', tip: 'The whole other team runs the wrong way for 2.5 seconds', when: 'ball', time: 2.5, boost: 1.1 },
    },
    {
      id: 'zizou', n: 'Zizou', num: 5, pos: 'fwd', skin: 1, hair: 'ring', hc: '#2a1a0c',
      stats: { spd: 87, sho: 91, pas: 92, skl: 94, str: 90 }, price: 26,
      perk: { sweet: 0.1 }, perkT: 'Bigger green zone on the power bar',
      sig: { k: 'headbutt', name: 'HEADBUTT', tip: 'Close to someone: starts a fight he has nearly won, and the ref never sees it', when: 'near', time: 0 },
    },
    {
      id: 'kyky', n: 'Kyky', num: 9, pos: 'fwd', skin: 4, hair: 'short', hc: '#0f0b08',
      stats: { spd: 99, sho: 91, pas: 79, skl: 89, str: 74 }, price: 28,
      perk: { speed: 1.03 }, perkT: 'The fastest man on the street',
      sig: { k: 'jet', name: 'JET MODE', tip: '2.5 seconds nobody can catch him', when: 'ball', time: 2.5, boost: 1.75 },
    },
    {
      id: 'rainha', n: 'A Rainha', num: 14, pos: 'fwd', skin: 3, hair: 'pony', hc: '#17100a',
      stats: { spd: 85, sho: 86, pas: 83, skl: 90, str: 72 }, price: 20,
      perk: { chip: 0.25 }, perkT: 'Her chips fool keepers',
      sig: { k: 'samba', name: 'SAMBA STORM', tip: 'Everyone near her gets dizzy, for a long time', when: 'ball', time: 2.6, boost: 1.12 },
    },
    {
      id: 'becks', n: 'Becks', num: 23, pos: 'fwd', skin: 0, hair: 'mohawk', hc: '#d9b45a',
      stats: { spd: 75, sho: 86, pas: 97, skl: 76, str: 76 }, price: 16,
      perk: { pass: 1.03 }, perkT: 'The sharpest passes in the draft',
      sig: { k: 'bend', name: 'BEND IT', tip: 'Shoots, then you steer the ball up or down in the air', when: 'ball', time: 0, shot: true },
    },
    {
      id: 'josedelu', n: 'Josedelu', num: 9, pos: 'fwd', skin: 1, hair: 'quiff', hc: '#2a1a0c', beard: '#3a2414',
      stats: { spd: 82, sho: 94, pas: 78, skl: 80, str: 88 }, price: 28,
      perk: { volley: 1.12 }, perkT: 'Deadly volleys and bicycle kicks',
      sig: { k: 'onetime', name: 'ONE-TIMER', tip: 'Hits the next ball first time. Best from a pass, close in and unmarked. It can tear his ACL: 15 seconds out', when: 'any', time: 5, boost: 1.15 },
    },
    {
      id: 'magic', n: 'Magic Juan', num: 8, pos: 'fwd', skin: 2, hair: 'tophat', hc: '#17100a',
      stats: { spd: 83, sho: 90, pas: 90, skl: 95, str: 72 }, price: 28,
      perk: { sweet: 0.1 }, perkT: 'Bigger green zone on the power bar',
      sig: { k: 'magic', name: 'HOCUS POCUS', tip: 'First person: tap to aim, tap for power. Get both right and it is a goal', when: 'ball', time: 0 },
    },
    {
      id: 'chipi', n: 'Chipi', num: 12, pos: 'fwd', skin: 1, hair: 'buns', hc: '#2b1a0e',
      stats: { spd: 93, sho: 83, pas: 84, skl: 93, str: 66 }, price: 28,
      perk: { quick: 0.75 }, perkT: 'Skill moves recharge fast',
      sig: { k: 'triple', name: 'TRIPLE CHIPI', tip: 'Two copies of her run out, each with a ball. Which one is real? When she shoots, all three do', when: 'ball', time: 5, boost: 1.15 },
    },
    {
      id: 'migue', n: 'Migueldinho', num: 21, pos: 'fwd', skin: 2, hair: 'band', hc: '#17100a',
      stats: { spd: 90, sho: 97, pas: 86, skl: 92, str: 84 }, price: 28,
      perk: { lucky: 0.21 }, perkT: 'Lucky 21: one green shot in five catches fire',
      sig: { k: 'trueno', name: 'TRUENO 21', tip: 'A growing lightning ball. It zaps everyone near it and can carry the keeper into the net', when: 'ball', time: 0, shot: true },
    },
  ];
  // How many times its normal size a TRUENO 21 ball is, t seconds after the kick.
  FS.megaSize = (t) => (t > 0 ? 1 + 2.1 * FS.easeOutCubic(clamp(t / 0.3, 0, 1)) : 1);
  // Ratings into numbers. 80 plays like a crew player (88 for a keeper).
  function rate(s) {
    const r = s.stats;
    const k = s.perk;
    const all = Object.values(r);
    s.ovr = Math.round(all.reduce((a, v) => a + v, 0) / all.length);
    if (s.pos === 'gk') {
      s.ovr = Math.round(r.ref * 0.6 + r.div * 0.3 + r.thr * 0.1); // saving is the job
      k.react = 1 - (r.ref - 88) * 0.02; // how long before he moves
      k.dive = 1 + (r.div - 88) * 0.012;
      k.pass = 1 + (r.thr - 80) * 0.008;
      return;
    }
    k.speed = (k.speed || 1) * (1 + (r.spd - 80) * 0.004);
    k.power = (k.power || 1) * (1 + (r.sho - 80) * 0.005);
    k.aim = 1 - (r.sho - 80) * 0.02; // how far shots stray
    k.pass = (k.pass || 1) * (1 + (r.pas - 80) * 0.008);
    k.quick = (k.quick || 1) * (1 - (r.skl - 80) * 0.025); // rest between skill moves
    k.tough = (k.tough || 0) + Math.max(0, r.str - 70) * 0.01; // chance to ride a tackle
    k.brawn = (k.brawn || 0) + (r.str - 80) * 0.005; // head start in a fight
  }
  FS.rateStar = rate; // js/legends.js rates its players with it too
  FS.STARS.forEach(rate);
  // Squad slots, in the order game.js lines a team up.
  FS.SQUAD = ['gk', 'out', 'out', 'out']; // a keeper and any three others
  // What fills the star meter (1 is full).
  const FILL = { pass: 0.03, skill: 0.08, steal: 0.025, save: 0.03, fight: 0.14, goal: 0.06, against: 0.12, time: 0.0025 };
  // OSCARZILLA: how long he is dizzy once he has shrunk back.
  const HANGOVER = 2.2;
  // NIGHTMARE: how long the keeper is frozen with fear.
  const SPOOK = 2.5;
  // ENERGY RUSH: how fast time runs for everybody else.
  Match.WARP = 0.35;
  // ONE-TIMER. near/far: how often it goes in from close and from long range, hit
  // from a pass. own: less when he had the ball already. mark: less with a rival on him.
  // tear: how often the knee goes. fall: seconds on the floor before leaving. out: seconds out.
  const ONE = { near: 0.84, far: 0.3, own: 0.12, mark: 0.22, tear: 0.15, fall: 1, out: 15 };
  // TRIPLE CHIPI. gap: how far apart the three run. fooled: how often a keeper goes
  // for the wrong ball, and calm for one who is hard to surprise.
  const TRIPLE = { gap: 105, fooled: 0.6, calm: 0.25 };
  // HOCUS POCUS, in seconds. Two taps: a sight that swings across the goal, then a
  // bar that fills and empties. limit: time for each. tol, green: how close counts,
  // from near the goal to far out. cpu: how often the computer gets a tap right.
  const MAGIC = (Match.MAGIC = {
    intro: 1, ready: 0.35, show: 0.5, outro: 0.9, late: 0.12, wait: 2.5,
    limit: { aim: 4.4, power: 3.4 }, swing: 2.2, fill: [0.95, 0.75], tol: [0.2, 0.12], green: [0.2, 0.13], mid: 0.8, wide: 1.5,
    cpu: { beginner: 0.3, easy: 0.5, normal: 0.7, hard: 0.85 },
  });
  // Where the sight is (-1 left post, 1 right post) and how full the bar is, t
  // seconds in. Both ends of an online match work these out for themselves.
  FS.magicAim = (q, t) => -Math.sign(q.tu) * Math.sin((FS.TAU * Math.max(0, t)) / MAGIC.swing);
  FS.magicBar = (q, t) => {
    const k = (Math.max(0, t) / q.fill) % 2;
    return k > 1 ? 2 - k : k;
  };
  const r4 = (v) => Math.round(v * 1e4) / 1e4;
  const WINDUP = 0.55; // same as TRICK_TIME for a special in game.js

  // The player a squad number stands for. js/legends.js puts in one that knows the
  // two Legends too (FS.LEGEND and up). The family server does without: no Legends there.
  FS.LEGEND = 100;
  FS.starAt = (i) => FS.STARS[i] || null;
  // A crew's shirts with drafted players in them. ids: see FS.starAt.
  FS.starTeam = function (def, ids) {
    return Object.assign({}, def, { players: ids.map((i) => FS.starAt(i)) });
  };
  // True for two full squads with a keeper in goal, none elsewhere, and nobody twice.
  FS.squadsOk = function (q) {
    if (!Array.isArray(q) || q.length !== 2) return false;
    const seen = new Set();
    for (const s of q) {
      if (!Array.isArray(s) || s.length !== 4) return false;
      for (let i = 0; i < 4; i++) {
        const st = Number.isInteger(s[i]) ? FS.starAt(s[i]) : null;
        if (!st || (st.pos === 'gk') !== (i === 0) || seen.has(s[i]) || (s[i] >= FS.LEGEND && s[i] !== FS.LEGEND + q.indexOf(s))) return false;
        seen.add(s[i]);
      }
    }
    return true;
  };

  Object.assign(Match.prototype, {
    fill(t, what) {
      if (!this.stars || this.phase !== 'play' || this.meter[t] >= 1) return;
      this.meter[t] = Math.min(1, this.meter[t] + FILL[what]);
      if (this.meter[t] >= 1) {
        FS.Audio.sfx('full');
        const s = this.seats.find((q) => q.team === t && !q.away && q.ctrl);
        const c = s && s.ctrl;
        if (c) this.say('★ STAR POWER!', c.x, c.y, 140, '#ffe94a', 32);
      }
    },

    // The meter creeps up on its own too, so nobody waits for ever.
    trickle(dt) {
      for (let t = 0; t < 2; t++) {
        if (this.meter[t] >= 1) continue;
        this.meter[t] = Math.min(0.999, this.meter[t] + FILL.time * dt);
      }
    },

    // The nearest opponent a signature could use, or null.
    sigTarget(p) {
      if (p.sig.k === 'legend') return FS.Powers.target(this, p);
      const b = this.ball;
      if (p.sig.when === 'def') {
        const o = b.owner;
        return o && o.team !== p.team && o.role !== 'gk' && o.state !== 'down' && hyp(o.x - p.x, o.y - p.y) < 320 * (p.sig.wide || 1) ? o : null;
      }
      let best = null;
      let bd = 130 * (p.sig.wide || 1);
      for (const o of this.players) {
        if (o.team === p.team || o.role === 'gk' || o.state === 'bin' || o.state === 'down' || o.frozen > 0 || o.eff.giant > 0) continue;
        const d = hyp(o.x - p.x, o.y - p.y);
        if (d < bd) {
          bd = d;
          best = o;
        }
      }
      return best;
    },

    // Could this player use the star meter right now? (Also asked by the screen.)
    canSignature(p) {
      if (!this.stars || !p || !p.sig || this.phase !== 'play' || this.fight || this.magic || this.meter[p.team] < 1) return false;
      if (p.state !== 'free' || p.trick || p.z > 0 || p.dizzy > 0 || p.frozen > 0) return false;
      // A Legend's power: not in a shootout, and not on top of itself.
      if (p.sig.k === 'legend' && (this.pens || p.eff.star > 0)) return false;
      if (p.sig.k === 'move') return FS.Moves.can(this, p) === ''; // a switched move: js/moves.js
      if (p.sig.when === 'any') return true;
      if (p.sig.when === 'ball') return this.ball.owner === p;
      return p.sig.when !== 'auto' && !!this.sigTarget(p);
    },

    signature(p, mx, my) {
      if (!this.canSignature(p)) return false;
      const s = p.sig;
      this.meter[p.team] = s.keep || 0;
      this.credit(p, 'special');
      this.banner = { txt: '★ ' + p.name.toUpperCase() + ': ' + s.name + ' ★', color: '#ffe94a', t: 0, dur: 2.2, team: p.team };
      this.puff('star', p.x, p.y, 70, 10, '#ffe94a');
      this.puff('spark', p.x, p.y, 40, 16, this.teams[p.team].def.c1);
      this.shake = Math.max(this.shake, 7);
      this.slow = 0.25;
      this.excite = 1;
      p.charging = false;
      p.stamina = 1;
      p.tired = false;
      FS.Audio.sfx('star');
      if (s.k === 'legend') {
        this.banner.txt = s.w.icon + ' ' + p.name.toUpperCase() + ': ' + s.name + ' ' + s.w.icon;
        this.banner.color = s.w.color;
        FS.Powers.shout(this, p);
      }
      if (s.k === 'move') {
        this.banner.txt = s.icon + ' ' + p.name.toUpperCase() + ': ' + s.name + ' ' + s.icon;
        if (s.color) this.banner.color = s.color;
        FS.Moves.use(this, p, mx, my);
        return true;
      }
      if (s.shot || (s.k === 'onetime' && this.ball.owner === p)) {
        // Wind up first; stepWindup takes the shot.
        p.trick = Match.TRICK.SPECIAL;
        p.trT = 0;
        p.trX = 0;
        p.trY = my;
        if (s.air) p.vz = 560;
        return true;
      }
      p.eff.star = s.time;
      if (s.k === 'legend') {
        FS.Powers.use(this, p);
      } else if (s.k === 'nolook') {
        for (const o of this.players) if (o.team !== p.team && o.state !== 'bin') o.fooled = s.time;
      } else if (s.k === 'samba') {
        for (const o of this.players) {
          if (o.team === p.team || o.state === 'bin' || hyp(o.x - p.x, o.y - p.y) > 230 * (s.wide || 1)) continue;
          o.dizzy = s.time;
          this.puff('star', o.x, o.y, 84, 4, '#ff7ad9');
        }
      } else if (s.k === 'headbutt') {
        const o = this.sigTarget(p);
        p.x = clamp(o.x + (p.x < o.x ? -30 : 30), 8, W - 8);
        p.y = o.y;
        this.startFight(p, o);
        this.fight.bar = 0.9;
        this.fight.sly = true;
      } else if (s.k === 'roar') {
        for (const o of this.players) {
          if (o.team === p.team || o.role === 'gk' || o.state === 'bin' || o.eff.giant > 0) continue;
          const d = hyp(o.x - p.x, o.y - p.y) || 1;
          if (d > 330 * (s.wide || 1)) continue;
          this.knock(o, Math.min(2.5, 1.3 * (s.long || 1)), ((o.x - p.x) / d) * 160, ((o.y - p.y) / d) * 160);
        }
        this.shake = 16;
        FS.Audio.sfx('boom');
      } else if (s.k === 'zilla') {
        p.eff.giant = s.time; // the size, and everything a giant shrugs off
        this.say('RAAAAH!', p.x, p.y, 150, '#7cff6b', 40);
        this.puff('dust', p.x, p.y, 0, 14, '#d8d2c4');
        this.shake = 16;
        FS.Audio.sfx('boom');
      } else if (s.k === 'spook') this.spook(p);
      else if (s.k === 'warp') this.say('ZOOOOM!', p.x, p.y, 120, '#7fe9ff', 38);
      else if (s.k === 'onetime') this.callOneTime(p);
      else if (s.k === 'triple') this.startTriple(p);
      else if (s.k === 'magic') this.startMagic(p);
      else if (s.k === 'wall') {
        p.state = 'slide';
        p.st = 0.7;
        p.hit = true; // the homing below does the tackling
        p.homing = this.sigTarget(p);
      }
      return true;
    },

    // Every step for a drafted player.
    stepStar(p, dt) {
      if (p.hurt > 0) {
        p.hurt -= dt;
        if (p.hurt <= 0) this.injure(p);
        if (p.state === 'bin') return;
      }
      if (p.eff.star > 0) {
        p.eff.star -= dt;
        if (p.eff.star <= 0 && p.sig.k === 'zilla') this.shrink(p);
        if (Math.random() < dt * 30) this.puff('spark', p.x, p.y, rand(10, 70), 1, p.sig.w ? p.sig.w.color : '#ffe94a');
        if (p.sig.reach && this.ball.owner === p) {
          for (const o of this.players) {
            if (o.team === p.team || o.role === 'gk' || o.state !== 'free' || o.dizzy > 0 || hyp(o.x - p.x, o.y - p.y) > p.sig.reach) continue;
            o.dizzy = 0.9;
            this.puff('star', o.x, o.y, 84, 3, '#ffe94a');
            this.say('OLÉ!', o.x, o.y, 120, '#ffffff', 28);
          }
        }
      }
      if (p.sig.k === 'zilla' && p.eff.star > 0) this.stepZilla(p, dt);
      if (p.sig.mv === 'caroloca.rewind') FS.Moves.trail(this, p, dt);
      if (p.sig.k === 'legend' && p.powRun && p.eff.star > 0) FS.Powers.run(this, p); // only a DASH or a GROW
      if (p.shoveT > 0) FS.Powers.shove(p, dt);
      if (p.fooled > 0) p.fooled -= dt;
      const o = p.homing;
      if (!o) return;
      if (p.state !== 'slide' || o.state === 'bin' || this.ball.owner !== o) {
        p.homing = null;
        return;
      }
      const dx = o.x - p.x;
      const dy = o.y - p.y;
      const d = hyp(dx, dy) || 1;
      if (d < 34) {
        p.homing = null;
        p.state = 'free';
        if (!this.knock(o, 1.2, p.vx * 0.3, p.vy * 0.3)) return; // his bubble took it
        o.noBallT = 1.2;
        this.give(p);
        this.stats[p.team].steals++;
        this.credit(p, 'steal');
        this.say('NOT TODAY!', p.x, p.y, 90, '#ffffff', 34);
        this.shake = 9;
        FS.Audio.sfx('tackle');
        return;
      }
      p.vx = (dx / d) * 820;
      p.vy = (dy / d) * 820;
      p.faceX = dx / d;
      p.faceY = dy / d;
      p.dir = dx > 0 ? 1 : -1;
    },

    // The price of being that big: he comes back dizzy and lets go of the ball.
    shrink(p) {
      const b = this.ball;
      p.eff.giant = 0;
      if (this.phase !== 'play' || p.sig.safe) return;
      p.dizzy = HANGOVER;
      p.charging = false;
      if (b.owner === p) {
        b.owner = null;
        b.vx = p.vx * 0.5;
        b.vy = p.vy * 0.5;
        p.noBallT = 0.8;
      }
      this.say('SO DIZZY...', p.x, p.y, 110, '#ffffff', 30);
      FS.Audio.sfx('whoosh');
    },

    // Oscarzilla on the loose: whoever he reaches goes flying, and if that one
    // had the ball, it is his now.
    stepZilla(p, dt) {
      const b = this.ball;
      const team = this.teams[p.team];
      if (p.state !== 'free') return;
      for (const o of this.players) {
        if (o.team === p.team || o.role === 'gk' || o.state === 'bin' || o.state === 'down' || o.frozen > 0) continue;
        const dx = o.x - p.x;
        const dy = o.y - p.y;
        const d = hyp(dx, dy) || 1;
        if (d > 46 || Math.abs(o.z - p.z) > 70) continue;
        const had = b.owner === o;
        this.knock(o, 1.2, (dx / d) * 260, (dy / d) * 200);
        o.noBallT = 1.2;
        this.shake = Math.max(this.shake, 8);
        FS.Audio.sfx('tackle');
        if (had && p.noBallT <= 0) {
          this.give(p);
          this.stats[p.team].steals++;
          this.credit(p, 'steal');
          this.say('MINE!', p.x, p.y, 150, '#ffffff', 36);
        } else {
          this.say(FS.pick(['BOING!', 'HAIR FLIP!', 'OUT OF THE WAY!']), o.x, o.y, 90, '#7cff6b', 28);
        }
      }
      if (Math.random() < dt * 8 && (p.vx || p.vy)) this.puff('dust', p.x, p.y, 0, 2, '#d8d2c4'); // the ground shakes under him
      // Left to himself he goes straight for whoever has the ball.
      if (this.phase !== 'play' || (team.human !== null && this.seatOf(p)) || p.dummy) return;
      const o = b.owner;
      if (o === p || (o && (o.team === p.team || o.role === 'gk'))) return;
      const tx = o ? o.x + o.vx * 0.15 : b.x;
      const ty = o ? o.y + o.vy * 0.15 : b.y;
      const d = hyp(tx - p.x, ty - p.y) || 1;
      p.ix = (tx - p.x) / d;
      p.iy = (ty - p.y) / d;
      p.sprint = true;
    },

    // A TRUENO 21 in flight: it grows, and the lightning round it knocks over
    // every outfield player of the other team that it passes.
    stepMega(b, dt) {
      if (b.inNet !== null) return; // it stays huge in the net
      if (!this.isSpecial() || !b.shot || hyp(b.vx, b.vy) < 250) {
        b.mega = 0;
        return;
      }
      b.mega += dt;
      const by = b.lastKicker && b.lastKicker.sig;
      const reach = (22 + 12 * FS.megaSize(b.mega)) * ((by && by.wide) || 1);
      this.puff('spark', b.x, b.y, b.z + 10, 2, Math.random() < 0.5 ? '#7fe9ff' : '#ffffff');
      if (this.phase !== 'play') return;
      for (const o of this.players) {
        if (o.team === b.lastTeam || o.role === 'gk' || o.state === 'bin' || o.state === 'down' || o.frozen > 0) continue;
        if (hyp(o.x - b.x, o.y - b.y) > reach || b.z - o.z > 110) continue;
        this.knock(o, 1.3, b.vx * 0.15, (o.y >= b.y ? 1 : -1) * 220);
        this.say('ZAP!', o.x, o.y, 90, '#7fe9ff', 32);
        this.puff('spark', o.x, o.y, 50, 10, '#7fe9ff');
        this.shake = Math.max(this.shake, 9);
        FS.Audio.sfx('freeze');
      }
    },

    // A keeper got to a TRUENO 21. Half the time it is too much for him and he
    // goes into the net with it. A keeper in the middle of his own special holds on.
    megaCarry(p) {
      const b = this.ball;
      if (b.mega <= 0 || p.eff.star > 0 || Math.random() > 0.5) return false;
      this.knock(p, 1.5, b.vx * 0.5, b.vy * 0.3);
      p.noBallT = 1.5;
      b.vx *= 0.9;
      this.say('TAKES THE KEEPER WITH IT!', p.x, p.y, 130, '#7fe9ff', 30);
      this.puff('spark', p.x, p.y, 50, 16, '#7fe9ff');
      this.shake = 18;
      FS.Audio.sfx('boom');
      return true;
    },

    stepWindup(p, dt) {
      if (p.sig.k === 'move') {
        FS.Moves.windup(this, p, dt);
        return;
      }
      if (p.state !== 'free' || this.ball.owner !== p) {
        p.trick = 0;
        return;
      }
      p.trT += dt;
      p.ix = p.iy = 0;
      p.dir = p.team === 0 ? 1 : -1;
      if (p.sig.k === 'trueno') this.puff('spark', this.ball.x + rand(-40, 40), this.ball.y + rand(-20, 20), this.ball.z + rand(0, 60), 1, '#7fe9ff');
      else if (p.sig.w) this.puff('spark', this.ball.x + rand(-20, 20), this.ball.y, this.ball.z + rand(0, 40), 2, p.sig.w.color);
      else this.puff('fire', this.ball.x, this.ball.y, this.ball.z, 1, '#ffd24a');
      if (p.trT >= WINDUP) {
        p.trick = 0;
        this.starShot(p);
      }
    },

    // Where the ball is during the wind-up.
    windupBall(p, b) {
      if (p.sig.k === 'move') {
        b.x = p.x + p.dir * 16;
        b.y = p.y + 2;
        b.z = 0;
        return;
      }
      const u = clamp(p.trT / WINDUP, 0, 1);
      b.x = p.x + p.dir * 16;
      b.y = p.y + 2;
      b.z = p.sig.air ? p.z + 78 * Math.sqrt(u) : p.sig.k === 'onetime' ? 60 * Math.sin(Math.PI * Math.min(1, u * 1.1)) : 0;
    },

    markSpecial(p) {
      this.ball.special = this.ball.kickId;
      this.ball.specialName = p.sig.name;
    },
    isSpecial() {
      return this.ball.special === this.ball.kickId;
    },

    starShot(p) {
      if (p.sig.k === 'onetime') {
        this.oneTime(p, true);
        return;
      }
      this.burst(); // the ball flies the way it was meant to
      const b = this.ball;
      const s = p.sig;
      const g = this.goal(1 - p.team);
      const k = this.players.find((q) => q.team !== p.team && q.role === 'gk');
      // The stick picks the side; left alone, it goes away from the keeper.
      const side = Math.abs(p.trY) > 0.3 ? Math.sign(p.trY) : k && k.state !== 'bin' && k.y > g.cy ? -1 : 1;
      const hw = g.y1 - g.cy;
      let ty = g.cy + side * (hw - rand(12, 24));
      let sp = 1150;
      let hT = rand(14, 50);
      if (s.k === 'rei') sp = 1300;
      else if (s.k === 'hand') {
        sp = 930;
        hT = 78;
      } else if (s.k === 'bend') {
        sp = 840;
        ty = g.cy + side * hw * 0.65;
        hT = 34;
      } else if (s.k === 'banana') sp = 1250;
      else if (s.k === 'legend') {
        sp = FS.Powers.shotSpeed(p);
        ty = g.cy + side * hw * rand(0.25, 0.85); // not always tight in the corner
        hT = rand(14, 40);
      }
      else if (s.k === 'header') sp = 1280;
      else if (s.k === 'trueno') {
        sp = 1200;
        hT = 26; // low, so it goes through people
      }
      sp *= s.speed || 1;
      const dx = g.x - b.x;
      const d = hyp(dx, ty - b.y) || 1;
      const t = clamp(d / sp, 0.12, 1);
      b.vx = dx / t;
      b.vy = (ty - b.y) / t;
      b.vz = clamp((hT - b.z + 0.5 * BG * t * t) / t, -600, 640);
      b.owner = null; b.shot = true; b.passTo = null;
      b.fire = s.k === 'rei' && Math.abs(dx) < 430 * (s.wide || 1); // too far out, it is only a hard shot
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      b.curve = null;
      b.mega = s.k === 'trueno' ? 0.001 : 0;
      if (s.k === 'banana') {
        // Sets off wide of the post, then bends back to land on the same spot.
        const bow = side * 620 * (s.wide || 1);
        b.vy += bow;
        b.curve = { id: b.kickId, a: (-2 * bow) / t, steer: false };
      } else if (s.k === 'bend') {
        // Whoever kicked it steers it, wherever their control goes next.
        const mine = this.teamSeats(p.team);
        const by = this.seatOf(p) || (mine.length === 1 ? mine[0] : null);
        b.curve = { id: b.kickId, a: 0, steer: true, side, o: side * 0.7, seat: by ? by.i : null };
      }
      this.markSpecial(p);
      p.noBallT = 0.5; p.state = 'kick'; p.st = 0.3; p.faceX = p.dir; p.faceY = 0;
      if (s.k === 'legend') FS.Powers.shot(this, p); // may send him off, so after his state is set
      this.stats[p.team].shots++;
      this.credit(p, 'shot', { special: true });
      this.shake = 10;
      this.puff('spark', b.x, b.y, b.z, 14, s.k === 'trueno' ? '#7fe9ff' : '#ffe94a');
      FS.Audio.sfx(s.k === 'trueno' ? 'boom' : 'fire');
      if (s.k === 'trueno') {
        this.say('⚡ 21 ⚡', p.x, p.y, 130, '#7fe9ff', 40);
        this.slow = Math.max(this.slow, 0.3); // a moment to watch it grow
      }
      if (s.k === 'hand' && Math.random() < 0.25 && !s.safe) this.sawHand(p);
    },

    // The ref saw that hand: a yellow, and the bin for a second one.
    sawHand(p) {
      p.yellow++;
      this.stats[p.team].yellow++;
      this.credit(p, 'card', { red: p.yellow >= 2 && this.benchCount(p.team) < 2 });
      this.say('HANDBALL? YELLOW!', p.x, p.y, 120, '#ffe100', 30);
      FS.Audio.sfx('card');
      if (p.yellow < 2) return;
      if (this.benchCount(p.team) < 2) {
        p.yellow = 0;
        this.stats[p.team].red++;
        this.bin(p, Match.RED_TIME);
      } else {
        p.yellow = 1;
      }
    },

    // A bending or steered shot, every step of its flight.
    stepCurve(b, dt) {
      const c = b.curve;
      if (c.id !== b.kickId || b.owner || !b.shot || Math.abs(b.vx) < 60) {
        b.curve = null;
        return;
      }
      if (!c.steer) {
        b.vy += c.a * dt;
        return;
      }
      // The stick slides the landing spot along the goal and the ball bends after it,
      // so a late change of mind leaves the keeper behind.
      const by = c.seat === null ? null : this.seats[c.seat];
      const g = this.goal(1 - b.lastTeam);
      const my = by && !by.away ? by.inp.my : c.side;
      c.o = clamp(c.o + my * 5 * dt, -1, 1);
      const t = Math.max(0.06, (g.x - b.x) / b.vx);
      const want = (g.cy + c.o * (g.y1 - g.cy - 14) - b.y) / t;
      b.vy += clamp(want - b.vy, -2600 * dt, 2600 * dt);
    },

    // Keepers use theirs by themselves when a shot comes in, but not to spoil a
    // special: that cost the other team a whole star meter.
    keeperSignature(p) {
      if (this.isSpecial() || this.time < p.cdSig || this.phase !== 'play') return;
      p.cdSig = this.time + p.sig.wait;
      p.eff.star = p.sig.time;
      if (p.sig.k === 'mind') for (const o of this.players) if (o.team !== p.team && o.role !== 'gk') o.fooled = 0.9 * (p.sig.long || 1);
      if (p.sig.k !== 'move') this.say(p.sig.name, p.x, p.y, 130, '#7fe9ff', 32); // a switched move has its own word
      this.puff('star', p.x, p.y, 70, 6, '#7fe9ff');
      FS.Audio.sfx('star');
      if (p.sig.k === 'move') FS.Moves.keeperArm(this, p);
    },

    // El Loco heels the save upfield to his most advanced team-mate.
    scorpion(p) {
      if (p.sig.k !== 'scorpion' || p.eff.star <= 0) return false;
      const b = this.ball;
      const out = p.team === 0 ? 1 : -1;
      let best = null;
      for (const m of this.players) {
        if (m.team !== p.team || m.role === 'gk' || m.state === 'bin' || m.state === 'down') continue;
        if (!best || (m.x - best.x) * out > 0) best = m;
      }
      if (!best) return false;
      p.eff.star = 0;
      this.burst();
      const d = hyp(best.x - b.x, best.y - b.y) || 1;
      const t = clamp(d / 720, 0.35, 1.1);
      b.z = Math.max(b.z, 30);
      b.vx = (best.x - b.x) / t;
      b.vy = (best.y - b.y) / t;
      b.vz = (0.5 * BG * t * t - b.z) / t;
      b.shot = false; b.fire = false; b.owner = null; b.passTo = best; b.passAt = this.time;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      p.noBallT = 0.6; p.state = 'dive'; p.st = 0.4; p.vz = 260;
      this.say('OLÉ!', p.x, p.y, 110, '#ffffff', 34);
      return true;
    },

    // ---------------------------------------------------------- NIGHTMARE
    spook(p) {
      const k = this.players.find((o) => o.team !== p.team && o.role === 'gk');
      if (!k || k.state === 'bin') return;
      if (this.ball.owner === k) this.knock(k, 0.1, 0, 0, true); // drops it
      k.scared = SPOOK * (p.sig.long || 1) * (k.perk.calm ? 0.5 : 1);
      k.state = 'free';
      k.trick = 0;
      k.eff.star = 0;
      this.say('BUUUU!', k.x, k.y, 150, '#c79bff', 44);
      this.puff('dust', k.x, k.y, 20, 12, '#5b3a8a');
      this.shake = 14;
      FS.Audio.sfx('boom');
    },

    // -------------------------------------------------------- ENERGY RUSH
    // Whoever has slowed the world down, or null.
    warper() {
      if (this.phase !== 'play') return null;
      for (const p of this.players) if (p.eff.star > 0 && p.sig && p.sig.k === 'warp') return p;
      return null;
    },
    // How fast time runs for a player.
    warpRate(p) {
      const w = this.stars ? this.warper() : null;
      return w && w !== p ? Match.WARP : 1;
    },

    // A shot taken in the middle of a special.
    starStrike(p) {
      if (p.sig.k === 'warp') p.eff.star = 0; // time starts again
      if (p.sig.k === 'triple' && this.trip && this.trip.p === p) this.tripleShot(p);
    },

    // A shot at a spot on the goal line: ty along it, hT high, at sp a second.
    launch(p, ty, hT, sp) {
      this.burst(); // a beach ball could not take it
      const b = this.ball;
      const g = this.goal(1 - p.team);
      const dx = g.x - b.x;
      const t = clamp(hyp(dx, ty - b.y) / sp, 0.12, 1);
      b.vx = dx / t;
      b.vy = (ty - b.y) / t;
      b.vz = clamp((hT - b.z + 0.5 * BG * t * t) / t, -600, 640);
      b.owner = null; b.shot = true; b.passTo = null; b.fire = false; b.curve = null; b.mega = 0;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      p.noBallT = 0.5; p.state = 'kick'; p.st = 0.3; p.dir = p.faceX = p.team === 0 ? 1 : -1; p.faceY = 0;
      this.markSpecial(p);
      this.stats[p.team].shots++;
      this.credit(p, 'shot', { special: true });
      this.shake = 10;
      this.puff('spark', b.x, b.y, b.z, 14, '#ffe94a');
      FS.Audio.sfx('fire');
    },

    // ---------------------------------------------------------- ONE-TIMER
    // Without the ball: a computer team-mate who has it sends it over at once.
    // Otherwise the next ball to arrive is hit, whoever it comes from.
    callOneTime(p) {
      const o = this.ball.owner;
      this.say('FIRST TIME!', p.x, p.y, 120, '#ffffff', 30);
      if (o && o.team === p.team && o !== p && !this.seatOf(o) && !o.trick) this.pass(o, p, this.seatOf(p));
    },

    // own: he had the ball at his feet, nobody passed it to him.
    oneTime(p, own) {
      const g = this.goal(1 - p.team);
      const k = this.players.find((q) => q.team !== p.team && q.role === 'gk');
      const s = this.seatOf(p);
      const my = s ? s.inp.my : 0;
      const side = Math.abs(my) > 0.3 ? Math.sign(my) : k && k.y > g.cy ? -1 : 1;
      const far = clamp((hyp(g.x - p.x, g.cy - p.y) - 300) / 500, 0, 1);
      const marked = this.players.some((o) => o.team !== p.team && o.role !== 'gk' && o.state !== 'bin' && o.state !== 'down' && o.frozen <= 0 && hyp(o.x - p.x, o.y - p.y) < 62);
      p.eff.star = 0;
      if (Math.random() < FS.lerp(ONE.near, ONE.far, far) - (own ? ONE.own : 0) - (marked ? ONE.mark : 0)) {
        this.launch(p, g.cy + side * (g.y1 - g.cy - rand(14, 30)), rand(24, 70), 1250);
        this.ball.sure = this.ball.kickId;
      } else if (k && Math.random() < 0.5) this.launch(p, k.y, 40, 900); // straight at the keeper
      else this.launch(p, g.cy + side * rand(0, 60), g.h + rand(25, 60), 1250); // into the crowd
      this.say('BOOOM!', p.x, p.y, 120, '#ffe94a', 44);
      this.slow = Math.max(this.slow, 0.3);
      if (this.pens || Math.random() >= ONE.tear || p.sig.safe) return;
      this.knock(p, 2, 0, 0, true);
      p.hurt = ONE.fall;
      this.say('AY, MY KNEE!', p.x, p.y, 90, '#ff5a3c', 36);
    },

    // The knee has gone: off to the bench, if there is room on it.
    injure(p) {
      p.hurt = 0;
      if (p.state === 'bin') return;
      this.banner = { txt: '🩼 TORN ACL! ' + p.name + ' is out for ' + ONE.out + ' seconds', color: '#ff8a7a', t: 0, dur: 3, team: p.team };
      if (this.benchCount(p.team) < 2) {
        this.bin(p, ONE.out);
        p.injured = true;
      } else this.knock(p, 4, 0, 0, true);
    },

    // ------------------------------------------------------- TRIPLE CHIPI
    // r: which of the three places she takes herself (0 far side, 1 middle, 2 near
    // side). gone: a bit for each copy that has been popped. shot: three balls on
    // their way, { id, x0, d: [[place, how far off the real one, where it ends up]] }.
    startTriple(p) {
      const y = clamp(p.y, 8, FS.PITCH.h - 8); // a bump can leave her a hair outside
      const r = FS.pick([0, 1, 2].filter((j) => y - j * TRIPLE.gap >= 8 && y + (2 - j) * TRIPLE.gap <= FS.PITCH.h - 8)); // room for all three
      this.trip = { p, r, gone: 0, shot: null };
      const copies = [0, 1, 2].filter((j) => j !== r);
      for (const o of this.players) o.ai.lure = Math.random() < 0.67 ? FS.pick(copies) : -1;
      this.puff('confetti', p.x, p.y, 40, 24, '#ff7ad9');
      this.say('CHIPI! CHIPI! CHIPI!', p.x, p.y, 130, '#ff7ad9', 34);
    },
    // The copies still on the pitch: [{ j, x, y }]. Worked out from where she is.
    clones() {
      const q = this.trip;
      if (!q || q.shot || q.p.eff.star <= 0) return [];
      const p = q.p;
      const k = FS.easeOutCubic(clamp((p.sig.time - p.eff.star) / 0.45, 0, 1));
      const out = [];
      for (let j = 0; j < 3; j++) {
        if (j === q.r || q.gone & (1 << j)) continue;
        const ahead = ((j === 1 ? 22 : 0) - (q.r === 1 ? 22 : 0)) * (p.team === 0 ? 1 : -1);
        out.push({ j, x: clamp(p.x + ahead * k, 8, W - 8), y: clamp(p.y + (j - q.r) * TRIPLE.gap * k, 8, FS.PITCH.h - 8) });
      }
      return out;
    },
    // The copy this opponent is running after, if any.
    lure(o) {
      const q = this.trip;
      if (this.ball.owner !== q.p || o.team === q.p.team || o.ai.lure < 0) return null;
      const c = this.clones().find((v) => v.j === o.ai.lure);
      return c ? { x: c.x, y: c.y, vx: q.p.vx, vy: q.p.vy, role: q.p.role } : null;
    },
    // A tackle or a punch that finds a copy: pop, and an embarrassed tackler.
    popClone(o) {
      const q = this.trip;
      if (o.team === q.p.team) return false;
      const c = this.clones().find((v) => hyp(v.x - o.x, v.y - o.y) < 32);
      if (!c) return false;
      q.gone |= 1 << c.j;
      o.hit = true;
      o.dizzy = 1;
      this.puff('confetti', c.x, c.y, 40, 26, '#ff7ad9');
      this.say('POP! WRONG ONE!', c.x, c.y, 110, '#ff7ad9', 34);
      FS.Audio.sfx('item');
      return true;
    },
    // She shoots, and so do they.
    tripleShot(p) {
      const q = this.trip;
      const b = this.ball;
      const live = this.clones();
      p.eff.star = 0;
      if (!live.length) {
        this.trip = null;
        return;
      }
      const g = this.goal(1 - p.team);
      const ty = b.y + b.vy * Math.max(0, (g.x - b.x) / (b.vx || 1));
      const spots = [-0.7, 0, 0.7].map((v) => g.cy + v * (g.y1 - g.cy)).sort((a, c) => Math.abs(c - ty) - Math.abs(a - ty)); // furthest from hers first
      q.shot = { id: b.kickId, x0: b.x, d: live.map((c, i) => [c.j, c.y - p.y, spots[i] - ty]) };
    },
    // Which ball the keeper goes for: how far that is from the real one.
    fakeFor(k) {
      const s = this.trip.shot;
      if (!s || s.id !== this.ball.kickId || Math.random() > (k.perk.calm ? TRIPLE.calm : TRIPLE.fooled)) return 0;
      return FS.pick(s.d)[2];
    },
    // Where the other balls are: [{ x, y, z }].
    fakeBalls() {
      const q = this.trip;
      const b = this.ball;
      if (!q) return [];
      if (!q.shot) return b.owner === q.p ? this.clones().map((c) => ({ x: c.x + b.x - q.p.x, y: c.y + b.y - q.p.y, z: b.z })) : [];
      const gx = q.p.team === 0 ? W : 0;
      const u = clamp((b.x - q.shot.x0) / (gx - q.shot.x0 || 1), 0, 1);
      return q.shot.d.map((d) => ({ x: b.x, y: b.y + FS.lerp(d[1], d[2], u), z: b.z }));
    },
    stepTrip() {
      const q = this.trip;
      const b = this.ball;
      if (q.shot ? b.shot && b.kickId === q.shot.id && !b.owner && this.phase === 'play' : q.p.eff.star > 0 && b.owner === q.p) return;
      // Over: the ball is gone, or the shot has arrived.
      for (const f of q.shot ? this.fakeBalls() : this.clones()) this.puff('confetti', f.x, f.y, 30, 12, '#ff7ad9');
      q.p.eff.star = 0;
      this.trip = null;
    },

    // -------------------------------------------------------- HOCUS POCUS
    // The match stops, as it does for a fight, and the shot is taken through the
    // kicker's eyes. phase: intro, aim, power, outro. rt: seconds into this tap.
    // tu: where the target is, -1 to 1 along the goal. u, bar: what was tapped,
    // null for no tap. ag, pg: was it right? -1 not known yet, then 0 or 1.
    startMagic(p) {
      const g = this.goal(1 - p.team);
      const d = clamp((hyp(g.x - p.x, g.cy - p.y) - 150) / 750, 0, 1);
      const easy = (this.wideZones ? MAGIC.wide : 1) * (p.sig.wide || 1);
      const w = (FS.lerp(MAGIC.green[0], MAGIC.green[1], d) * easy) / 2;
      const s = this.seatOf(p);
      p.vx = p.vy = 0;
      this.magic = {
        p, seat: s ? s.i : null, phase: 'intro', t: 0, id: 0, rt: 0, tu: (Math.random() < 0.5 ? -1 : 1) * r4(rand(0.6, 0.8)),
        tol: r4(FS.lerp(MAGIC.tol[0], MAGIC.tol[1], d) * easy), lo: r4(MAGIC.mid - w), hi: r4(MAGIC.mid + w), fill: r4(FS.lerp(MAGIC.fill[0], MAGIC.fill[1], d)),
        u: null, ag: -1, bar: null, pg: -1, hold: 0, plan: null,
      };
    },
    magicStage(phase) {
      const q = this.magic;
      q.phase = phase;
      q.t = 0;
      q.id = ++this.duelIds;
      q.rt = -MAGIC.ready;
      q.hold = 0;
      q.plan = null;
    },
    // Paused, or the line went: that tap starts over.
    magicRestart() {
      const q = this.magic;
      if ((q.phase === 'aim' || q.phase === 'power') && q.hold <= 0 && q.rt > -MAGIC.ready) this.magicStage(q.phase);
    },
    // The computer's tap: right as often as its level says, at a moment that is.
    magicPlan() {
      const q = this.magic;
      const cpu = this.teams[q.p.team].human === null && !this.attract;
      const right = Math.random() < MAGIC.cpu[cpu ? this.diffKey : 'normal'] + ((q.p.sig.wide || 1) - 1) * 0.5;
      const from = rand(0.4, 1.4);
      for (let t = from; t < MAGIC.limit[q.phase]; t += 0.01) {
        const off = q.phase === 'aim' ? Math.abs(FS.magicAim(q, t) - q.tu) / q.tol : Math.abs(FS.magicBar(q, t) - MAGIC.mid) / (q.hi - MAGIC.mid);
        if (right ? off < 0.6 : off > 1.2 && off < 2.6) return t;
      }
      return from;
    },
    updateMagic(dt) {
      const q = this.magic;
      q.t += dt;
      if (q.phase === 'intro') {
        if (q.t > MAGIC.intro) this.magicStage('aim');
        return;
      }
      if (q.phase === 'outro') {
        if (q.t > MAGIC.outro) this.magicEnd();
        return;
      }
      if (q.hold > 0) {
        q.hold -= dt;
        if (q.hold > 0) return;
        if (q.phase === 'aim') this.magicStage('power');
        else {
          q.phase = 'outro';
          q.t = 0;
          FS.Audio.sfx(q.ag && q.pg ? 'full' : 'whoosh');
        }
        return;
      }
      const limit = MAGIC.limit[q.phase];
      const seat = q.seat === null || this.seats[q.seat].away ? null : this.seats[q.seat];
      const far = !!seat && this.isRemote(seat);
      if (!seat) {
        if (q.plan === null) q.plan = Math.max(q.rt, 0) + this.magicPlan();
        if (q.rt >= Math.min(q.plan, limit)) this.magicTap(r4(q.rt));
      } else if (!far) {
        const inp = seat.inp;
        const raw = q.rt + (inp.lead || 0);
        const dev = FS.Input.p.indexOf(inp);
        if (raw >= 0 && (inp.shootP || inp.passP || inp.punchP || inp.jumpP)) this.magicTap(r4(Math.max(0, raw - (dev >= 0 ? FS.Input.tapFix(dev) : 0))));
      }
      q.rt += dt;
      if (q.hold <= 0 && q.rt > limit + (far ? MAGIC.wait : MAGIC.late)) this.magicTap(null);
    },
    // at: seconds into the swing or the filling. null: never tapped.
    magicTap(at) {
      const q = this.magic;
      if (q.phase === 'aim') {
        q.u = at === null ? null : r4(FS.magicAim(q, at));
        q.ag = at !== null && Math.abs(q.u - q.tu) <= q.tol ? 1 : 0;
      } else {
        q.bar = at === null ? null : r4(FS.magicBar(q, at));
        q.pg = at !== null && q.bar >= q.lo && q.bar <= q.hi ? 1 : 0;
      }
      q.hold = MAGIC.show;
      FS.Audio.sfx((q.phase === 'aim' ? q.ag : q.pg) ? 'item' : 'whoosh');
    },
    // A tap from the kicker's own device, like netTap for a fight.
    magicNet(seat, id, at) {
      const q = this.magic;
      if ((q.phase !== 'aim' && q.phase !== 'power') || q.hold > 0 || id !== q.id || q.seat !== seat || seat === null || !this.isRemote(this.seats[seat])) return;
      const ok = typeof at === 'number' && at >= 0 && at <= MAGIC.limit[q.phase] + MAGIC.late + 0.15;
      this.magicTap(ok ? at : null);
    },
    // Back to the pitch with the ball on its way. Both right: nobody can stop it.
    // One right: a good shot that a keeper may save. None: into the crowd.
    magicEnd() {
      const q = this.magic;
      const p = q.p;
      const b = this.ball;
      const g = this.goal(1 - p.team);
      const hw = g.y1 - g.cy;
      const face = p.team === 0 ? 1 : -1; // left through his eyes
      this.magic = null;
      p.trick = 0;
      b.x = clamp(p.x + face * 14, 2, W - 2);
      b.y = p.y;
      b.z = 0;
      if (q.ag && q.pg) {
        this.launch(p, g.cy + face * q.tu * (hw - 10), 66, 1200);
        if (!p.sig.mv) b.sure = b.kickId; // magic.finale can be saved
        this.say('ABRACADABRA!', p.x, p.y, 130, '#c79bff', 44);
        this.puff('star', p.x, p.y, 60, 14, '#c79bff');
      } else if (q.ag || q.pg) {
        this.launch(p, g.cy + face * (q.ag ? q.tu : clamp(q.u || 0, -0.8, 0.8)) * (hw - 12), rand(20, 60), q.pg ? 1100 : 800);
        this.say('ALMOST MAGIC!', p.x, p.y, 120, '#ffffff', 32);
      } else {
        this.launch(p, g.cy + face * Math.sign(q.u || q.tu) * (hw + rand(30, 80)), g.h + 40, 900);
        this.say('THE TRICK WENT WRONG!', p.x, p.y, 120, '#ff8a7a', 30);
      }
      if (p.sig.mv) FS.Moves.def(p).trick(this, p, q);
    },

    // The CPU spends its meter when the moment suits the move.
    aiSignature(p, dt) {
      // A switched move wants its exact moment, so he looks for it more often.
      if (this.meter[p.team] < 1 || Math.random() > (p.sig.k === 'move' ? 20 : 2.5) * dt || !this.canSignature(p)) return false;
      if (p.sig.k === 'move') return FS.Moves.ai(this, p);
      // Somebody's chosen move comes first: the rest mostly leave him the meter.
      if (this.players.some((q) => q.team === p.team && q.role !== 'gk' && q.sig && q.sig.k === 'move' && q.state !== 'bin') && Math.random() > 0.1) return false;
      if (p.sig.k === 'legend') return FS.Powers.ai(this, p) && this.signature(p, 0, 0);
      const g = this.goal(1 - p.team);
      const dG = hyp(g.x - p.x, g.cy - p.y);
      if (p.sig.shot ? dG > 430 || dG < 90 : p.sig.when === 'ball' && dG > 620) return false;
      if (p.sig.when === 'near' && this.ball.owner === p) return false; // no sense starting a fight on the ball
      const o = this.ball.owner;
      const ours = !!o && o.team === p.team && o.role !== 'gk';
      if (p.sig.k === 'spook') {
        // When somebody of ours is about to shoot.
        if (!ours || hyp(g.x - o.x, g.cy - o.y) > 400) return false;
      } else if (p.sig.k === 'warp') {
        if (o !== p || dG > 620) return false;
      } else if (p.sig.k === 'onetime') {
        if (!ours || dG > 430 || dG < 90 || (o !== p && this.seatOf(o))) return false;
      } else if (p.sig.when === 'any') {
        // Worth it when they are coming at him with the ball.
        if (!o || o.team === p.team || o.role === 'gk' || hyp(o.x - p.x, o.y - p.y) > 380) return false;
      }
      return this.signature(p, 0, 0);
    },
  });
})();
