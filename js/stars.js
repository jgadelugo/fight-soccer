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
  const W = FS.PITCH.w;
  const BG = 1150; // gravity on the ball, as in game.js

  // stats: the ratings on the card, out of 99. rate() below turns them into perk
  // numbers, so they really change how he plays.
  // price: what he costs in a cash draft. tools/starcheck.js says if it is fair.
  // perk numbers are read all over game.js; a missing one means "like anyone else".
  // sig.when: 'ball' he needs the ball, 'def' an opponent has it nearby,
  // 'near' an opponent is in reach, 'any' whenever he likes, 'auto' a keeper
  // does it by himself.
  // sig.time: how long the effect lasts. sig.boost: running speed while it does.
  FS.STARS = [
    {
      id: 'arana', n: 'Black Spider', num: 1, pos: 'gk', skin: 0, hair: 'cap', hc: '#15151c',
      stats: { ref: 96, div: 93, thr: 82 }, price: 24,
      perk: { read: 0.18 }, perkT: 'Reads shots early',
      sig: { k: 'arms', name: 'EIGHT ARMS', tip: 'Now and then he grows a giant reach and saves everything near him', when: 'auto', time: 2, wait: 60 },
    },
    {
      id: 'loco', n: 'El Loco', num: 22, pos: 'gk', skin: 3, hair: 'curls', hc: '#17100a', stache: true,
      stats: { ref: 91, div: 89, thr: 95 }, price: 18,
      perk: { out: 16, read: 0.06 }, perkT: 'Comes further off his line',
      sig: { k: 'scorpion', name: 'SCORPION!', tip: 'Now and then he heels a shot away and launches a counter-attack', when: 'auto', time: 1.6, wait: 45 },
    },
    {
      id: 'dibu', n: 'Dibu', num: 23, pos: 'gk', skin: 1, hair: 'short', hc: '#2a1a0c', beard: '#3a2414',
      stats: { ref: 87, div: 86, thr: 84 }, price: 16,
      perk: { calm: 1 }, perkT: 'Special shots never surprise him',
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
    // Oscar Alba and Migueldinho are priced so that one team can buy both in a
    // cash draft and still fill its other two places.
    {
      id: 'oscar', n: 'Oscar Alba', num: 3, pos: 'def', skin: 2, hair: 'mane', hc: '#2a1a0e',
      stats: { spd: 93, sho: 78, pas: 90, skl: 86, str: 90 }, price: 28,
      perk: { lungs: 0.3 }, perkT: 'Runs all day: sprints three times as long',
      sig: { k: 'zilla', name: 'OSCARZILLA', tip: 'He and his hair grow huge for 6 seconds. Anyone he touches goes flying and loses the ball', when: 'any', time: 6, boost: 1.22 },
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
      id: 'migue', n: 'Migueldinho', num: 21, pos: 'fwd', skin: 2, hair: 'band', hc: '#17100a',
      stats: { spd: 90, sho: 97, pas: 86, skl: 92, str: 84 }, price: 34,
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
  FS.SQUAD = ['gk', 'def', 'fwd', 'fwd'];
  // What fills the star meter (1 is full).
  const FILL = { pass: 0.03, skill: 0.08, steal: 0.025, save: 0.03, fight: 0.14, goal: 0.06, against: 0.12, time: 0.0025 };
  const WINDUP = 0.55; // same as TRICK_TIME for a special in game.js

  // A crew's shirts with drafted players in them. ids: see FS.starAt in js/legends.js.
  FS.starTeam = function (def, ids) {
    return Object.assign({}, def, { players: ids.map((i) => FS.starAt(i)) });
  };
  // True for two full squads with everyone in his place and nobody twice.
  FS.squadsOk = function (q) {
    if (!Array.isArray(q) || q.length !== 2) return false;
    const seen = new Set();
    for (const s of q) {
      if (!Array.isArray(s) || s.length !== 4) return false;
      for (let i = 0; i < 4; i++) {
        const st = Number.isInteger(s[i]) ? FS.starAt(s[i]) : null;
        if (!st || st.pos !== FS.SQUAD[i] || seen.has(s[i]) || (s[i] >= FS.LEGEND && s[i] !== FS.LEGEND + q.indexOf(s))) return false;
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
        const c = this.teams[t].ctrl;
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
        return o && o.team !== p.team && o.role !== 'gk' && o.state !== 'down' && hyp(o.x - p.x, o.y - p.y) < 320 ? o : null;
      }
      let best = null;
      let bd = 130;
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
      if (!this.stars || !p || !p.sig || this.phase !== 'play' || this.fight || this.meter[p.team] < 1) return false;
      if (p.state !== 'free' || p.trick || p.z > 0 || p.dizzy > 0 || p.frozen > 0) return false;
      // A Legend's power: not in a shootout, and not on top of itself.
      if (p.sig.k === 'legend' && (this.pens || p.eff.star > 0)) return false;
      if (p.sig.when === 'any') return true;
      if (p.sig.when === 'ball') return this.ball.owner === p;
      return p.sig.when !== 'auto' && !!this.sigTarget(p);
    },

    signature(p, mx, my) {
      if (!this.canSignature(p)) return false;
      const s = p.sig;
      this.meter[p.team] = 0;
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
      if (s.shot) {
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
          if (o.team === p.team || o.state === 'bin' || hyp(o.x - p.x, o.y - p.y) > 230) continue;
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
          if (d > 330) continue;
          this.knock(o, 1.3, ((o.x - p.x) / d) * 160, ((o.y - p.y) / d) * 160);
        }
        this.shake = 16;
        FS.Audio.sfx('boom');
      } else if (s.k === 'zilla') {
        p.eff.giant = s.time; // the size, and everything a giant shrugs off
        this.say('RAAAAH!', p.x, p.y, 150, '#7cff6b', 40);
        this.puff('dust', p.x, p.y, 0, 14, '#d8d2c4');
        this.shake = 16;
        FS.Audio.sfx('boom');
      } else if (s.k === 'wall') {
        p.state = 'slide';
        p.st = 0.7;
        p.hit = true; // the homing below does the tackling
        p.homing = this.sigTarget(p);
      }
      return true;
    },

    // Every step for a drafted player.
    stepStar(p, dt) {
      if (p.eff.star > 0) {
        p.eff.star -= dt;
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
      if (p.sig.k === 'legend' && p.eff.star > 0) FS.Powers.run(this, p);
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
        this.knock(o, 1.2, p.vx * 0.3, p.vy * 0.3);
        o.noBallT = 1.2;
        p.state = 'free';
        this.give(p);
        this.stats[p.team].steals++;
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
          this.say('MINE!', p.x, p.y, 150, '#ffffff', 36);
        } else {
          this.say(FS.pick(['BOING!', 'HAIR FLIP!', 'OUT OF THE WAY!']), o.x, o.y, 90, '#7cff6b', 28);
        }
      }
      if (Math.random() < dt * 8 && (p.vx || p.vy)) this.puff('dust', p.x, p.y, 0, 2, '#d8d2c4'); // the ground shakes under him
      // Left to himself he goes straight for whoever has the ball.
      if (this.phase !== 'play' || (team.human !== null && team.ctrl === p) || p.dummy) return;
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
      const reach = 22 + 12 * FS.megaSize(b.mega);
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
      const u = clamp(p.trT / WINDUP, 0, 1);
      b.x = p.x + p.dir * 16;
      b.y = p.y + 2;
      b.z = p.sig.air ? p.z + 78 * Math.sqrt(u) : 0;
    },

    markSpecial(p) {
      this.ball.special = this.ball.kickId;
      this.ball.specialName = p.sig.name;
    },
    isSpecial() {
      return this.ball.special === this.ball.kickId;
    },

    starShot(p) {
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
      const dx = g.x - b.x;
      const d = hyp(dx, ty - b.y) || 1;
      const t = clamp(d / sp, 0.12, 1);
      b.vx = dx / t;
      b.vy = (ty - b.y) / t;
      b.vz = clamp((hT - b.z + 0.5 * BG * t * t) / t, -600, 640);
      b.owner = null; b.shot = true; b.passTo = null;
      b.fire = s.k === 'rei' && Math.abs(dx) < 430; // too far out, it is only a hard shot
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      b.curve = null;
      b.mega = s.k === 'trueno' ? 0.001 : 0;
      if (s.k === 'banana') {
        // Sets off wide of the post, then bends back to land on the same spot.
        const bow = side * 620;
        b.vy += bow;
        b.curve = { id: b.kickId, a: (-2 * bow) / t, steer: false };
      } else if (s.k === 'bend') {
        b.curve = { id: b.kickId, a: 0, steer: true, side, o: side * 0.7 };
      }
      this.markSpecial(p);
      if (s.k === 'legend') FS.Powers.shot(this, p);
      p.noBallT = 0.5; p.state = 'kick'; p.st = 0.3; p.faceX = p.dir; p.faceY = 0;
      this.stats[p.team].shots++;
      this.shake = 10;
      this.puff('spark', b.x, b.y, b.z, 14, s.k === 'trueno' ? '#7fe9ff' : '#ffe94a');
      FS.Audio.sfx(s.k === 'trueno' ? 'boom' : 'fire');
      if (s.k === 'trueno') {
        this.say('⚡ 21 ⚡', p.x, p.y, 130, '#7fe9ff', 40);
        this.slow = Math.max(this.slow, 0.3); // a moment to watch it grow
      }
      if (s.k === 'hand' && Math.random() < 0.25) this.sawHand(p);
    },

    // The ref saw that hand: a yellow, and the bin for a second one.
    sawHand(p) {
      p.yellow++;
      this.stats[p.team].yellow++;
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
      const human = this.teams[b.lastTeam].human;
      const g = this.goal(1 - b.lastTeam);
      const my = human !== null ? FS.Input.p[human].my : c.side;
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
      if (p.sig.k === 'mind') for (const o of this.players) if (o.team !== p.team && o.role !== 'gk') o.fooled = 0.9;
      this.say(p.sig.name, p.x, p.y, 130, '#7fe9ff', 32);
      this.puff('star', p.x, p.y, 70, 6, '#7fe9ff');
      FS.Audio.sfx('star');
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
      const d = hyp(best.x - b.x, best.y - b.y) || 1;
      const t = clamp(d / 720, 0.35, 1.1);
      b.z = Math.max(b.z, 30);
      b.vx = (best.x - b.x) / t;
      b.vy = (best.y - b.y) / t;
      b.vz = (0.5 * BG * t * t - b.z) / t;
      b.shot = false; b.fire = false; b.owner = null; b.passTo = best;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      p.noBallT = 0.6; p.state = 'dive'; p.st = 0.4; p.vz = 260;
      this.say('OLÉ!', p.x, p.y, 110, '#ffffff', 34);
      return true;
    },

    // The CPU spends its meter when the moment suits the move.
    aiSignature(p, dt) {
      if (this.meter[p.team] < 1 || Math.random() > 2.5 * dt || !this.canSignature(p)) return false;
      if (p.sig.k === 'legend') return FS.Powers.ai(this, p) && this.signature(p, 0, 0);
      const g = this.goal(1 - p.team);
      const dG = hyp(g.x - p.x, g.cy - p.y);
      if (p.sig.shot ? dG > 430 || dG < 90 : p.sig.when === 'ball' && dG > 620) return false;
      if (p.sig.when === 'near' && this.ball.owner === p) return false; // no sense starting a fight on the ball
      if (p.sig.when === 'any') {
        // Worth it when they are coming at him with the ball.
        const o = this.ball.owner;
        if (!o || o.team === p.team || o.role === 'gk' || hyp(o.x - p.x, o.y - p.y) > 380) return false;
      }
      return this.signature(p, 0, 0);
    },
  });
})();
