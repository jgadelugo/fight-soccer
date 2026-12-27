'use strict';
// Fight Soccer — what happens when a match is tied: extra time in two halves,
// then a shootout. The shootout is the old American kind: one player runs at the
// keeper from far out and has five seconds to score. The keeper always plays
// himself. These methods go onto Match.prototype; js/game.js calls them.
(function () {
  const FS = window.FS;
  const Match = FS.Match;
  const { clamp, rand } = FS;
  let W = 0; // the pitch, always the size of the match at hand
  let H = 0;
  FS.onPitch((w, h) => ((W = w), (H = h)));
  const hyp = Math.hypot;

  // card: how long each break's card stays up. ht is half time in normal time.
  const ET = { part: 0.4, card: { ht: 6, extra: 3.5, half: 4, pens: 4.5 }, grace: 1 };
  // from: how far out the run starts. late: how long a shot already on its way
  // may take after the five seconds. smother: how near the keeper must get to
  // take the ball off the runner's feet, and how quickly he does (a second).
  // wise: how often he does not fall for a skill move. read, react: he is ready
  // for a shot, so he guesses right more often and moves sooner than in a match.
  // good: a keeper who reads this many shots anyway gets neither.
  // calm: how much of its usual bad timing the CPU keeps, with nobody chasing it.
  // spot: how far out the CPU stops to shoot, before the keeper gets to it. skill, chip:
  // how often it tries to go round him, or over him, instead.
  const PEN = { kicks: 5, time: 5, from: 520, late: 1.5, ready: 1.7, miss: 1.5, smother: 40, rate: 9, wise: 0.92, read: 0.1, react: 0.85, good: 0.3, calm: 0.65, spot: [320, 380], skill: 0.05, chip: 0.05 };
  Match.ET = ET;
  Match.PEN = PEN;

  Object.assign(Match.prototype, {
    // The clock ran out in a match that does not end with a golden goal.
    timeUp() {
      const tied = this.score[0] === this.score[1];
      if (this.period === 1) this.startBreak('half');
      else if (!tied || this.ending === 'draw') this.endMatch();
      else if (this.period === 0 && this.ending === 'extra') this.startBreak('extra');
      else this.startBreak('pens');
    },

    // A short stop with a card on the screen saying what comes next.
    startBreak(kind) {
      this.phase = 'break';
      this.brk = kind;
      this.votes.clear();
      this.phaseT = ET.card[kind];
      this.banner = null;
      if (this.stars && FS.Powers) FS.Powers.reset(this);
      for (const p of this.players) p.charging = false;
      FS.Audio.sfx('whistle');
    },

    // Any button skips the card once it has been up for a moment.
    stepBreak() {
      if (this.phaseT < ET.card[this.brk] - ET.grace) {
        if (this.skipPressed()) this.phaseT = 0;
      }
      if (this.phaseT > 0) return;
      const kind = this.brk;
      this.brk = '';
      for (const p of this.players) p.stamina = 1;
      if (kind === 'ht') {
        // Second half: fresh legs, a clear pitch, and the other team kicks off.
        this.half = 2;
        this.items = [];
        for (const p of this.players) p.tired = false;
        this.kickoff(1 - this.kick0, false);
        return;
      }
      if (kind === 'pens') {
        this.startPens();
        return;
      }
      if (kind === 'extra') this.etKick = Math.random() < 0.5 ? 0 : 1;
      this.period = kind === 'extra' ? 1 : 2;
      this.clock = (this.duration * ET.part) / 2;
      this.kickoff(kind === 'extra' ? this.etKick : 1 - this.etKick, false);
    },

    // ------------------------------------------------------------ shootout
    startPens() {
      this.period = 3;
      this.clock = 0;
      // n: goals. m: every kick so far, 1 or 0. res: how the last miss ended.
      this.pens = { team: Math.random() < 0.5 ? 0 : 1, n: [0, 0], m: [[], []], t: PEN.time, p: null, res: '' };
      this.penStats = JSON.parse(JSON.stringify(this.stats)); // the shootout does not count in the match numbers
      this.items = [];
      this.peels = [];
      this.dog = null;
      this.ball.beach = 0;
      this.bigGoal = [0, 0];
      this.guard = null;
      this.ball.chicken = 0;
      // Everyone is out of the bin and back to normal.
      for (const p of this.players) {
        if (p.state === 'bin') {
          p.state = 'free';
          p.binT = 0;
        }
        for (const k of Object.keys(p.eff)) p.eff[k] = 0;
        p.fooled = 0;
        p.scared = 0;
        p.hurt = 0;
        p.homing = null;
      }
      this.penSetup();
    },

    // The next runner at his mark, his keeper's rival in goal, the rest at halfway.
    penSetup() {
      const q = this.pens;
      const t = q.team;
      const dir = t === 0 ? 1 : -1;
      const line = this.players.filter((p) => p.team === t && p.role !== 'gk').reverse(); // forwards first
      const runner = line[q.m[t].length % line.length];
      const b = this.ball;
      b.vx = b.vy = b.vz = 0;
      b.owner = null; b.passTo = null; b.shot = false; b.fire = false; b.inNet = null; b.mega = 0; b.curve = 0; b.special = -1;
      if (this.meter) this.meter = [0, 0]; // no specials here: run, skill, shoot
      let n = 0;
      for (const p of this.players) {
        const keeper = p.team !== t && p.role === 'gk';
        p.dummy = p !== runner && !keeper;
        if (p === runner) {
          p.x = (t === 0 ? W : 0) - dir * PEN.from;
          p.y = H / 2;
        } else if (keeper) {
          p.x = this.goal(1 - t).x - dir * 26;
          p.y = H / 2;
        } else {
          p.spot = [W / 2 - dir * 60, H * [0.08, 0.18, 0.28, 0.72, 0.82, 0.92][n++]];
          p.x = p.spot[0];
          p.y = p.spot[1];
        }
        p.z = 0; p.vx = p.vy = p.vz = 0;
        p.state = 'free'; p.st = 0; p.charging = false; p.charge = 0; p.frozen = 0; p.noBallT = 0;
        p.trick = 0; p.cdTrick = 0; p.dizzy = 0; p.stamina = 1; p.tired = false;
        p.dir = p.faceX = keeper ? -dir : dir;
        p.faceY = 0;
      }
      // Team-mates take turns to run; anyone away is passed over.
      for (const s of this.seats) s.ctrl = null;
      const mine = this.teamSeats(t);
      for (let i = 0; i < mine.length; i++) {
        const s = mine[(q.m[t].length + i) % mine.length];
        if (s.away) continue;
        this.setCtrl(s, runner);
        break;
      }
      q.p = runner;
      q.t = PEN.time;
      q.res = '';
      q.wise = false; // he saw the skill move coming
      q.saves = this.stats[1 - t].saves;
      this.give(runner);
      runner.ai.plan = null;
      this.phase = 'kickoff';
      this.first = false;
      this.phaseT = PEN.ready;
      this.banner = { txt: runner.name + ' to shoot', color: '#ffffff', t: 0, dur: PEN.ready + 0.4 };
    },

    // Runs after the ball has moved, while an attempt is on.
    penStep(dt) {
      const q = this.pens;
      const b = this.ball;
      const p = q.p;
      const before = Math.ceil(q.t);
      q.t -= dt;
      if (q.t > 0 && Math.ceil(q.t) < before) FS.Audio.sfx('count');
      const k = this.players.find((o) => o.team !== q.team && o.role === 'gk');
      if (b.owner === k) this.penMiss('SAVED!');
      else if (b.owner) {
        const near = hyp(k.x - p.x, k.y - p.y) < PEN.smother && p.z < 20;
        if (q.t <= 0) this.penMiss('TIME UP!');
        else if (near && (!p.trick || q.wise) && k.dizzy <= 0 && k.state === 'free' && Math.random() < PEN.rate * dt) {
          this.give(k);
          FS.Audio.sfx('save');
          this.penMiss('SMOTHERED!');
        }
      } else if (q.t <= 0) {
        const coming = b.vx * (q.team === 0 ? 1 : -1) > 120;
        if (!coming || q.t < -PEN.late) this.penMiss(this.stats[k.team].saves > q.saves ? 'SAVED!' : 'NO GOAL!');
      }
    },

    penMiss(res) {
      const q = this.pens;
      q.res = res;
      q.m[q.team].push(0);
      q.p.charging = false;
      this.phase = 'miss';
      this.phaseT = PEN.miss;
      FS.Audio.sfx('whistle');
    },

    // Is it settled? Five each, or as soon as one side cannot be caught; after
    // that, one more each until somebody is ahead.
    penWinner() {
      const { n, m } = this.pens;
      const kicks = Math.max(PEN.kicks, m[0].length, m[1].length);
      for (let t = 0; t < 2; t++) if (n[t] - n[1 - t] > kicks - m[1 - t].length) return t;
      return -1;
    },

    penNext() {
      if (this.penWinner() >= 0) {
        this.stats = this.penStats;
        this.endMatch();
        return;
      }
      this.pens.team = 1 - this.pens.team;
      this.penSetup();
    },

    // The CPU's run: pick a spot to shoot from, or try to go round the keeper.
    aiPen(p, dt) {
      const b = this.ball;
      const q = this.pens;
      const D = this.teams[p.team].human === null && !this.attract ? this.diff : FS.DIFF.normal;
      const g = this.goal(1 - p.team);
      if (b.owner !== p) {
        this.moveTo(p, b.x + b.vx * 0.2, b.y + b.vy * 0.2, true); // after the rebound
        return;
      }
      if (p.trick) return;
      const k = this.players.find((o) => o.team !== p.team && o.role === 'gk');
      const a = p.ai;
      if (!a.plan) a.plan = { skill: Math.random() < PEN.skill, at: rand(PEN.spot[0], PEN.spot[1]), y: g.cy + rand(-60, 60) };
      const dG = Math.abs(g.x - p.x);
      const beaten = Math.abs(k.x - g.x) > dG || k.dizzy > 0;
      if (p.charging) {
        // He stands still for it: every step nearer helps the keeper.
        const close = hyp(k.x - p.x, k.y - p.y);
        p.charge += dt;
        const step = FS.Match.SHOT.slide * dt;
        p.aim += clamp(a.aim - p.aim, -step, step);
        const c = p.charge / FS.Match.SHOT.time;
        if (c >= a.hold || c >= 1 || q.t < 0.1 || (close < 62 && c > 0.3)) this.shoot(p, c, p.aim, D.err, false);
        return;
      }
      if (beaten) {
        this.moveTo(p, g.x + (g.x > p.x ? 30 : -30), clamp(p.y, g.y0 + 20, g.y1 - 20), true); // walk it in
        return;
      }
      if (a.plan.skill && q.t > 1.2) {
        this.moveTo(p, k.x, k.y, true);
        if (hyp(k.x - p.x, k.y - p.y) < 62) {
          this.startTrick(p, 0, p.y < g.cy ? -1 : 1);
          a.plan.skill = false;
        }
        return;
      }
      this.moveTo(p, g.x, a.plan.y, true);
      if (dG < a.plan.at || q.t < 1.4) {
        if (dG > 170 && Math.random() < PEN.chip) this.aiCharge(p, rand(0.12, 0.22), rand(-0.6, 0.6));
        else this.aiCharge(p, this.aiHold({ hold: D.hold * PEN.calm }, 999), (k.y > g.cy ? -1 : 1) * rand(0.7, 1));
      }
    },
  });
})();
