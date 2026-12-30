'use strict';
// Fight Soccer — match simulation: players, ball, AI, fights, sin bin, cards, power-ups.
// No drawing in here, so tools/smoke.js can run whole matches headless.
(function () {
  const FS = window.FS;
  const clamp = FS.clamp;
  const lerp = FS.lerp;
  const rand = FS.rand;
  const pick = FS.pick;
  const hyp = Math.hypot;
  let W = 0; // the pitch, always the size of the match at hand
  let H = 0;
  FS.onPitch((w, h) => ((W = w), (H = h)));
  const G = 1500; // gravity on players
  const BG = 1150; // gravity on the ball
  const BIN_TIME = 15; // seconds the fight loser sits out
  const CALL = 2; // seconds a "pass to me" stays up
  const CALL_GAP = 1.5; // and how often the computer answers one
  const RED_TIME = 25; // seconds for a second yellow
  const PUNCH_TIME = 0.36;
  // Skill moves (the SKILL button). 1-3 need the ball and beat slide tackles; 4 is a flip jump.
  const TRICK = { RAINBOW: 1, ROULETTE: 2, ELASTICO: 3, FLIP: 4, SPECIAL: 5 }; // 5: winding up a star shot (js/stars.js)
  const TRICK_TIME = [0, 0.6, 0.5, 0.42, 0.72, 0.55];
  const NO_PERK = {}; // what a drafted star is always good at; empty for everyone else
  const TRICK_NAME = ['', 'RAINBOW!', 'ROULETTE!', 'ELASTICO!', ''];
  const TRICK_COLOR = ['', '#ff7ad9', '#7fe9ff', '#ffe94a', ''];

  // The power bar. It fills in `time` seconds; the rest are fractions of the bar.
  // Under `chip` the ball is lobbed, `lo` to `hi` is the sweet spot (fastest and
  // truest), and past `hi` the shot always goes high or wide. A full bar shoots
  // by itself.
  const SHOT = { time: 1.1, chip: 0.25, lo: 0.7, hi: 0.88, post: 10, slide: 2.8, late: 0.3 };

  // The fight duel, in seconds: three exchanges, each with a faster marker and
  // less time to hit. green/gold are how far either side of the middle still counts.
  const DUEL = {
    intro: 0.7, ready: 0.3, reveal: 0.5, outro: 1.6, late: 0.12, wait: 2.5,
    sweep: [1, 0.83, 0.67], green: [0.09, 0.075, 0.06], gold: [0.03, 0.025, 0.02],
    mid: [0.48, 0.74], // where along the sweep the middle can be
    wide: 1.6, // the easy-zones option
    push: { hit: 0.2, gold: 0.28, closer: 0.08 },
  };
  const MOVES = ['punch', 'block', 'dodge'];
  const BEATS = { punch: 'dodge', block: 'punch', dodge: 'block' };
  const favMove = (p) => MOVES[p.num % 3]; // CPU fighters have a habit you can learn
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(FS.TAU * Math.random());

  const r4 = (v) => Math.round(v * 1e4) / 1e4;
  const moveOf = (inp) => (inp.passP ? 'block' : inp.shootP ? 'dodge' : 'punch');
  // off: seconds from the middle of the zone. 0 miss, 1 hit, 2 gold.
  function duelGrade(f, off) {
    const e = Math.abs(off);
    return e <= f.gold ? 2 : e <= f.green ? 1 : 0;
  }

  // Who wins an exchange. a, d: { grade: 0 miss | 1 hit | 2 gold, off, move }.
  // Returns side (0 = a, 1 = d, -1 = nobody), how far the bar moves, and why.
  function duelJudge(a, d, kind) {
    const S = [a, d];
    const P = DUEL.push;
    const none = { side: -1, push: 0, why: 'miss', ko: false };
    if (!a.grade && !d.grade) return none;
    // Only one landed: it scores whatever the moves were. Gold ends the fight.
    if (!a.grade || !d.grade) {
      const side = a.grade ? 0 : 1;
      return { side, push: P.hit, why: 'open', ko: S[side].grade === 2 };
    }
    if (kind === 'moves' && a.move !== d.move) {
      const side = BEATS[a.move] === d.move ? 0 : 1;
      return { side, push: S[side].grade === 2 ? P.gold : P.hit, why: 'move', ko: false };
    }
    if (a.grade !== d.grade) return { side: a.grade > d.grade ? 0 : 1, push: P.gold, why: 'gold', ko: false };
    const gap = Math.abs(d.off) - Math.abs(a.off);
    if (gap === 0) return Object.assign(none, { why: 'even' });
    return { side: gap > 0 ? 0 : 1, push: P.closer, why: 'closer', ko: false };
  }

  // A keeper with the ball in his hands is left alone: the other team keeps `zone`
  // away from him, and cannot touch his throw until it is out of there (or `cover`
  // seconds have passed). wait: how long a player has to pick a throw.
  const KEEPER = { zone: 150, push: 260, cover: 0.8, wait: 2, cpuWait: 0.75, early: 0.25 };
  // A keeper against somebody running at him with the ball. depth, side: how near the
  // goal line and how far outside the posts a runner may be when he comes out to meet
  // him (pens: the same depth in a shootout). reach: how near he has to get to take the
  // ball. trick: how much of his chance is left against a skill move. set: somebody
  // winding up a shot has to be this near, or he stays where he covers the corners.
  // star: seconds after a switched special is set off in which he cannot take the ball.
  const RUSH = { depth: 130, side: 60, pens: 230, reach: 40, trick: 0.85, set: 75, star: 2.5 };
  // A shot from beside the goal. side: how far from the middle at least. depth: how near
  // the goal line, or wide times as near as he is from the middle if that is more. slip: how often a keeper who did not read a chip misjudges it.
  const TIGHT = { depth: 150, side: 90, wide: 1.3, slip: 0.15 };
  // The fireball. hold: seconds to use it. from: how close to the goal it has to be
  // hit to burn (further out it is an ordinary shot). save: how often a keeper who gets
  // to it beats it away; otherwise it takes him along.
  const FIRE = { hold: 8, from: 430, speed: 1180, save: 0.5 };
  // The beach ball. time: seconds. g: how much of the usual gravity it feels. kick:
  // how hard it can be hit. drag: how the air slows it. reach: easier to get to,
  // unless it is a shot. sway: how a shot wobbles. hold: how often a keeper who would
  // catch a ball can hold on to this one.
  const BEACH = { time: 8, g: 0.45, kick: 0.85, drag: 0.2, bounce: 0.85, reach: 14, sway: 1300, hold: 0.2 };
  // The bubble shield. time: how long it waits for a hit. safe: seconds after the pop.
  const SHIELD = { time: 15, safe: 0.5 };
  // The banana trail. drops: when a peel falls, seconds before it runs out.
  // life: how long a peel lies there. r: how close is a step on it. slip: seconds down.
  const PEEL = { time: 6, drops: [5.7, 3.7, 1.7], life: 8, r: 20, slip: 0.7 };
  // Kenta, the English Labrador. time: how long he stays to look for the ball. run,
  // carry: how fast he is without and with it. turn: how quickly he changes direction.
  // grab, jump: how close and how low the ball has to be. hot: a faster ball gets past
  // him. hand: how close he comes to give it back. patient: after so many seconds with
  // it any team-mate will do, and after `most` he lets go. sit: his moment afterwards.
  // again: how long a skill move keeps him busy.
  const DOG = { time: 12, run: 340, carry: 300, turn: 7, grab: 30, jump: 64, hot: 700, hand: 32, patient: 4, most: 7, sit: 0.9, again: 0.7 };
  // Chocochita, a cat asleep on the pitch. Whoever steps on her gets a hairball, and the
  // other team the ball. r: how close is a step on her. settle: seconds before she can be
  // woken. room: how far from everybody she lies down. up: how long she is awake.
  // roll: seconds the ball takes to the other team. daze: how long he is dizzy.
  // berth: how wide the computer's players go around her.
  const CAT = { r: 26, settle: 0.8, room: 130, up: 1.5, roll: 0.28, daze: 0.8, berth: 62 };
  // A pass on its way. reach: how close the ball has to come to the team-mate it is
  // meant for (anyone else needs 22). steer: how much the stick bends his run to it.
  // time: seconds before it counts as a loose ball. roll: seconds a ball he
  // stretched for takes to reach his feet.
  const PASS = { reach: 34, steer: 0.35, time: 1.6, roll: 0.12 };
  // Instant replay after a goal: how far back it starts, where the slow motion
  // begins and ends around the goal, how slow, and how long the whole thing runs.
  // Half time: how long a shot on its way may hold the whistle up.
  const HALF = { wait: 2.5 };
  const REPLAY = { lead: 2.8, slowLead: 0.7, tail: 0.6, speed: 0.5, len: 5, grace: 0.5 };

  // CPU tuning. react/dive are for the keeper, the rest for outfield players.
  // hold: how badly it times the power bar. read: how often the keeper guesses early.
  // grab: how quickly (a second) a keeper takes the ball off a runner he has reached.
  // aim: how far off its duel taps are, in seconds; habit: how often it goes for
  // its favourite move.
  const DIFF = {
    beginner: { react: [0.45, 0.8], dive: 175, grab: 3, err: 70, hold: 0.3, read: 0.04, dec: 0.85, tackle: 0.2, punch: 0.03, aim: 0.2, habit: 0.85, speed: 0.74, shootR: 250 },
    easy: { react: [0.22, 0.42], dive: 250, grab: 7, err: 38, hold: 0.17, read: 0.15, dec: 0.4, tackle: 0.8, punch: 0.1, aim: 0.11, habit: 0.6, speed: 0.92, shootR: 370 },
    normal: { react: [0.15, 0.36], dive: 290, grab: 9, err: 22, hold: 0.12, read: 0.2, dec: 0.27, tackle: 1.2, punch: 0.2, aim: 0.07, habit: 0.45, speed: 1, shootR: 430 },
    hard: { react: [0.09, 0.25], dive: 325, grab: 11, err: 13, hold: 0.08, read: 0.32, dec: 0.18, tackle: 2.1, punch: 0.3, aim: 0.045, habit: 0.2, speed: 1.05, shootR: 470 },
  };
  const HOME = { gk: [0.03, 0.5], def: [0.25, 0.5], fwdA: [0.41, 0.22], fwdB: [0.41, 0.78] };
  const SLOTS = ['gk', 'def', 'fwdA', 'fwdB'];
  const POW = ['POW!', 'BAM!', 'ZAS!', 'TOMA!', 'PAF!', 'OUCH!', 'BOOM!', 'CRACK!'];

  class Match {
    constructor(o) {
      o = o || {};
      this.venueKey = o.venue || 'rio';
      this.venue = FS.VENUES[this.venueKey];
      this.diffKey = o.difficulty || 'normal';
      this.diff = DIFF[this.diffKey];
      this.attract = !!o.attract;
      this.fightStyle = o.fightStyle === 'moves' ? 'moves' : 'timing';
      this.wideZones = !!o.wideZones;
      const ids = o.teams || [0, 1];
      this.makeSeats(o);
      this.size = o.size || (this.seated ? FS.pitchFor(this.seats.length) : 1); // more people, bigger pitch
      FS.setPitch(this.size);
      const humans = this.seated ? [0, 1].map((t) => (this.seats.some((s) => s.team === t) ? t : null)) : o.humans || [null, null];
      this.teams = [0, 1].map((i) => ({ idx: i, def: FS.TEAMS[ids[i]], human: humans[i], chaser: null, throwAt: -1, callPassAt: -9 }));
      // teams[t].ctrl is short for the team's first seat's player.
      for (const team of this.teams) {
        const first = this.seats.find((s) => s.team === team.idx);
        Object.defineProperty(team, 'ctrl', { enumerable: true, get: () => (first ? first.ctrl : null), set: (p) => first && (first.ctrl = p) });
      }
      this.votes = new Set(); // seats that have pressed to skip the replay or card
      // squads: two lists of drafted stars (indexes into FS.STARS), or nothing for the crews.
      this.stars = !!o.squads;
      if (this.stars) this.teams.forEach((t, i) => (t.def = FS.starTeam(t.def, o.squads[i])));
      this.meter = [0, 0]; // star meter, per team
      this.throws = []; // things a Legend has thrown, rings and his shot: js/powers.js
      this.rings = [];
      this.shotBy = null;
      this.players = [];
      for (let t = 0; t < 2; t++) for (let s = 0; s < 4; s++) this.players.push(this.makePlayer(t, s));
      this.ball = {
        x: W / 2, y: H / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTeam: 0, lastKicker: null, passTo: null, passAt: -9, rollT: 0, rollLen: PASS.roll, rollX: 0, rollY: 0,
        shot: false, fire: false, chicken: 0, beach: 0, chT: 0, squirmT: 1, spin: 0, kickId: 0, lob: -1, tight: -1, special: -1, specialName: '', curve: null, mega: 0, sure: -1, inNet: null,
      };
      this.duration = o.duration || 150;
      this.clock = this.duration;
      this.golden = false;
      // If it is tied: 'extra' (extra time, then a shootout), 'pens', 'golden' or 'draw'.
      this.ending = o.ending || 'golden';
      this.period = 0; // 0 normal time, 1 and 2 extra time, 3 the shootout
      this.half = 1; // normal time is two halves with a break between them
      this.halfTime = o.halfTime !== false && !o.practice && !o.attract;
      this.brk = ''; // which card a break shows
      this.pens = null; // the shootout: js/ending.js
      this.score = [0, 0];
      this.stats = [0, 1].map(() => ({ shots: 0, steals: 0, fights: 0, yellow: 0, red: 0, saves: 0, skills: 0 }));
      this.items = [];
      this.peels = []; // { x, y, team, t }: banana skins on the ground
      this.dog = null; // Kenta, while he is on the pitch: callDog()
      this.itemT = 5;
      // items: which power-ups may drop this match (unless told, all but those that have to be asked for).
      this.itemKeys = Array.isArray(o.items) ? o.items.filter((k) => !!FS.ITEMS[k]) : FS.ITEM_KEYS.filter((k) => !FS.ITEMS[k].ask);
      this.bigGoal = [0, 0]; // per goal side: 0 = left goal, 1 = right goal
      this.parts = [];
      this.texts = [];
      this.banner = null;
      this.time = 0;
      this.shake = 0;
      this.slow = 0;
      this.flash = 0;
      this.excite = 0;
      this.guard = null; // { k, t }: the keeper being left alone, seconds since he threw
      this.fight = null;
      this.magic = null; // Magic Juan's shot, seen through his eyes (js/stars.js)
      this.trip = null; // Chipi and her two copies (js/stars.js)
      this.fightCount = 0;
      this.duelIds = 0;
      this.goalInfo = null;
      this.done = false;
      this.winner = -1;
      this.first = true;
      this.kicks = 0;
      // Practice: no clock, and a set of switches for trying things out. Each
      // switch is a number, an index into the choices the practice menu shows.
      this.prac = o.practice
        ? Object.assign({ opp: 1, keeper: 0, targets: 0, ret: 0, stamina: 0, slow: 0, moon: 0, heads: 0, hits: 0, streak: 0, best: 0, tgt: null, last: null, idle: 0 }, o.practice)
        : null;
      this.replays = !!o.replay && !this.prac && !this.attract; // a replay after every goal
      this.gB = BG; // gravity on the ball and on players: practice can turn it down
      this.gP = G;
      this.kick0 = this.prac ? 0 : Math.random() < 0.5 ? 0 : 1; // the other team kicks off the second half
      this.kickoff(this.kick0, true);
      if (this.prac) this.pracApply();
    }

    makePlayer(t, s) {
      const pd = this.teams[t].def.players[s];
      const dir = t === 0 ? 1 : -1;
      return {
        team: t, slot: SLOTS[s], role: s === 0 ? 'gk' : s === 1 ? 'def' : 'fwd', name: pd.n, num: pd.num || [1, 4, 10, 7][s], perk: pd.perk || NO_PERK, sig: pd.sig || null, cdSig: 0, fooled: 0, scared: 0, hurt: 0, injured: false, homing: null, look: pd, seed: Math.random() * 10,
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dir, faceX: dir, faceY: 0, ix: 0, iy: 0, sprint: false,
        state: 'free', st: 0, anim: 0, moving: false, stamina: 1, tired: false, yellow: 0, binT: 0, binMax: 1,
        cdPunch: 0, cdSlide: 0, noBallT: 0, charging: false, charge: 0, aim: 0, hit: false, frozen: 0, holdT: 0, carryT: 0,
        trick: 0, trT: 0, trX: 0, trY: 0, trS: 1, cdTrick: 0, dizzy: 0,
        eff: { turbo: 0, giant: 0, fuego: 0, fist: 0, star: 0, shield: 0, banana: 0 },
        safe: 0,
        ai: { t: 0, react: 0, seen: 0, shotId: -1, caught: false, hold: 0, aim: 0, fake: 0, lure: -1 },
      };
    }

    // Fills a team's star meter. js/stars.js puts the real one here; the crews have none.
    fill() {}

    // Who did what, for a match that keeps count of its players: js/tally.js gives a
    // career match its own. Everywhere else it does nothing, and nothing reads it.
    credit() {}

    // ------------------------------------------------------------ seats
    // One seat for each person (server/PROTOCOL.md). The old `humans` option
    // makes one for each human, on this device's own controls.
    makeSeats(o) {
      this.seated = !!o.seats;
      const list = o.seats
        ? o.seats.map((s) => ({ team: s.team, name: s.name, col: s.col, own: s.own, inp: s.inp || FS.Input.blank(), remote: !!s.remote }))
        : (o.humans || [null, null]).map((n, t) => (n === null ? null : { team: t, name: 'P' + (n + 1), col: n, inp: FS.Input.p[n], remote: false })).filter(Boolean);
      this.seats = list.map((s, i) => ({ i, team: s.team, name: s.name, col: s.col, ctrl: null, inp: s.inp, remote: s.remote, own: s.own >= 1 && s.own <= 3 ? s.team * 4 + s.own : -1, away: false, callT: 0, idleAt: -1, ctrlAt: -1, swapAt: -9, swapSeen: [] }));
    }

    teamSeats(t) {
      return this.seats.filter((s) => s.team === t);
    }

    // The person at player p, or null when the computer has him.
    seatOf(p) {
      if (p) for (const s of this.seats) if (s.ctrl === p && !s.away) return s;
      return null;
    }

    // The present seat on team t closest to player p. waiting: a seat with no
    // player comes before everyone, longest wait first (true), or after everyone (false).
    nearestSeat(t, p, waiting) {
      let best = null;
      let bd = Infinity;
      for (const s of this.seats) {
        if (s.team !== t || s.away) continue;
        const d = s.ctrl ? hyp(s.ctrl.x - p.x, s.ctrl.y - p.y) : waiting ? -1 - this.waited(s) : 1e9;
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      return best;
    }

    // How long this seat has had nobody to play.
    waited(s) {
      return s.idleAt < 0 ? 0 : this.time - s.idleAt;
    }

    // Do this seat's fight taps arrive through netTap? In the two-player mode
    // (no `seats` option) that is whoever is not on this device's side.
    isRemote(s) {
      const n = this.net;
      if (s.remote) return true;
      if (!n) return false;
      return this.seated ? s.i !== n.seat : s.team !== n.side;
    }

    // The computer takes over for a seat, or gives back.
    setAway(i, on) {
      const s = this.seats[i];
      if (!s || s.away === !!on) return;
      s.away = !!on;
      s.callT = 0;
      s.idleAt = -1;
      this.votes.delete(i);
      if (s.ctrl && s.ctrl.state === 'bin') s.ctrl = null;
      // A half-filled power bar changes hands badly: it would shoot by itself.
      if (s.ctrl) s.ctrl.charging = false;
      if (s.away) {
        // He keeps his player, but anyone who needs one may take him.
        const f = this.fight;
        if (f) f.seats = f.seats.map((k) => (k === i ? null : k)); // the computer taps until he is back
        if (this.magic && this.magic.seat === i) this.magic.seat = null;
      } else {
        if (this.pens) {
          // In a shootout only the runner is played.
          if (s.ctrl !== this.pens.p) s.ctrl = null;
          // The runner stays with whoever's turn it is, even while they are away.
          if (s.team === this.pens.team && !this.seats.some((k) => k.ctrl === this.pens.p)) this.setCtrl(s, this.pens.p);
        }
        s.ctrlAt = this.time;
      }
      this.fixCtrl();
    }

    // ------------------------------------------------------------ helpers
    goal(side) {
      const P = FS.PITCH;
      const big = this.bigGoal[side] > 0;
      const cy = (P.goalY0 + P.goalY1) / 2;
      const hw = ((P.goalY1 - P.goalY0) / 2) * (big ? 1.7 : 1);
      return { x: side === 0 ? 0 : W, y0: cy - hw, y1: cy + hw, h: P.goalH * (big ? 1.3 : 1), cy };
    }

    homePos(p) {
      const h = HOME[p.slot];
      return { x: p.team === 0 ? h[0] * W : (1 - h[0]) * W, y: h[1] * H };
    }

    benchCount(t) {
      let n = 0;
      for (const p of this.players) if (p.team === t && p.state === 'bin') n++;
      return n;
    }

    say(txt, x, y, z, color, size) {
      this.texts.push({ txt, x, y, z: z || 0, t: 0, dur: 1, color: color || '#ffffff', size: size || 30, rot: rand(-0.12, 0.12) });
      if (this.texts.length > 14) this.texts.shift();
    }

    puff(kind, x, y, z, n, color) {
      for (let i = 0; i < n; i++) {
        if (this.parts.length > 500) this.parts.shift();
        const a = rand(FS.TAU);
        const s = rand(0.3, 1);
        const p = { k: kind, x, y, z, vx: Math.cos(a) * 120 * s, vy: Math.sin(a) * 60 * s, vz: rand(40, 220), t: 0, life: rand(0.4, 0.9), c: color || '#ffffff', s: rand(3, 7), g: 500, rot: rand(6) };
        if (kind === 'dust') {
          p.vx *= 0.5; p.vy *= 0.5; p.vz = rand(10, 60); p.g = 0; p.s = rand(6, 12); p.life = rand(0.35, 0.7);
        } else if (kind === 'confetti') {
          p.vx = Math.cos(a) * 320 * s; p.vy = Math.sin(a) * 160 * s; p.vz = rand(250, 620); p.g = 480; p.life = rand(1.4, 2.6); p.s = rand(4, 8);
        } else if (kind === 'fire') {
          p.vx *= 0.3; p.vy *= 0.3; p.vz = rand(30, 110); p.g = -60; p.life = rand(0.25, 0.5); p.s = rand(5, 10);
        } else if (kind === 'star') {
          p.vz = rand(120, 260); p.life = rand(0.5, 0.9); p.s = rand(5, 9);
        } else if (kind === 'rainbow') {
          p.vx = p.vy = p.vz = 0; p.g = 0; p.s = 7; p.life = 0.55;
        } else if (kind === 'spark') {
          p.vx *= 1.8; p.vy *= 1.8; p.s = rand(2, 4); p.life = rand(0.25, 0.5);
        }
        this.parts.push(p);
      }
    }

    // ------------------------------------------------------------ restarts
    kickoff(team, first) {
      const b = this.ball;
      b.x = W / 2; b.y = H / 2; b.z = 0; b.vx = b.vy = b.vz = 0;
      b.owner = null; b.passTo = null; b.shot = false; b.fire = false; b.inNet = null; b.mega = 0;
      if (this.stars && FS.Powers) FS.Powers.reset(this);
      if (this.mvs) FS.Moves.reset(this);
      this.peels = [];
      this.dog = null;
      this.items = this.items.filter((it) => it.type !== 'chocochita'); // or somebody might start on top of her
      this.trip = null;
      for (const p of this.players) {
        if (p.hurt > 0) this.injure(p);
        if (p.state === 'bin') continue;
        const h = this.homePos(p);
        p.x = h.x; p.y = h.y; p.z = 0; p.vx = p.vy = p.vz = 0;
        p.state = 'free'; p.charging = false; p.frozen = 0; p.noBallT = 0;
        p.trick = 0; p.dizzy = 0; p.scared = 0;
        p.dir = p.faceX = p.team === 0 ? 1 : -1; p.faceY = 0;
      }
      for (const s of this.seats) s.callT = 0;
      this.ownCtrl();
      const mine = this.players.filter((p) => p.team === team && p.state !== 'bin');
      // Whoever picked somebody to play as takes the kick, each in turn.
      const picked = mine.filter((p) => this.seats.some((s) => s.own >= 0 && s.ctrl === p && !s.away));
      const k = picked[this.kicks++ % (picked.length || 1)] || mine.find((p) => p.role === 'fwd') || mine.find((p) => p.role === 'def') || mine[0];
      k.x = W / 2 - (team === 0 ? 14 : -14);
      k.y = H / 2;
      this.give(k);
      this.phase = 'kickoff';
      this.first = !!first && !this.prac;
      this.phaseT = this.prac ? 0.7 : first ? 3.3 : 1.3;
      if (this.prac) this.pracPlace();
      this.fixCtrl();
    }

    endMatch() {
      if (this.mvs) FS.Moves.reset(this);
      this.phase = 'fulltime';
      this.phaseT = 3.6;
      const sc = this.pens ? this.pens.n : this.score;
      this.winner = sc[0] === sc[1] ? -1 : sc[0] > sc[1] ? 0 : 1;
      for (const p of this.players) {
        if (p.state === 'bin') continue;
        p.charging = false;
        if (p.team === this.winner && p.state !== 'down') p.state = 'celebrate';
      }
      FS.Audio.sfx('final');
    }

    // ------------------------------------------------------------ main step
    update(dt) {
      FS.setPitch(this.size);
      if (this.prac && this.prac.slow) dt *= 0.5;
      this.time += dt;
      this.stepFx(dt);
      if (this.fight) {
        this.updateFight(dt);
        return;
      }
      if (this.magic) {
        this.updateMagic(dt);
        return;
      }
      if (this.phase === 'replay') {
        this.stepReplay(dt);
        return;
      }
      if (this.slow > 0) {
        this.slow -= dt;
        dt *= 0.35;
      }
      if (this.phase === 'kickoff') {
        const before = Math.ceil(this.phaseT - 0.3);
        this.phaseT -= dt;
        if (this.first && Math.ceil(this.phaseT - 0.3) < before && this.phaseT > 0.3) FS.Audio.sfx('count');
        this.stepBall(dt);
        if (this.phaseT <= 0) {
          this.phase = 'play';
          FS.Audio.sfx('whistle');
        }
        return;
      }
      if (this.phase === 'play') {
        if (this.prac) this.pracStep(dt);
        else if (!this.golden && !this.pens) {
          this.clock -= dt;
          if (this.halfDue()) {
            // A shot on its way is allowed to finish, for a moment.
            const b = this.ball;
            if (!(b.shot && !b.owner) || this.clock <= this.duration / 2 - HALF.wait) {
              this.startBreak('ht');
              return;
            }
          }
          if (this.clock <= 0) {
            this.clock = 0;
            if (this.ending !== 'golden') {
              this.timeUp();
              return;
            }
            if (this.score[0] === this.score[1]) {
              this.golden = true;
              this.banner = { txt: 'GOLDEN GOAL: next goal wins!', color: '#ffd60a', t: 0, dur: 3 };
              FS.Audio.sfx('whistle');
            } else {
              this.endMatch();
              return;
            }
          }
        }
        if (this.stars && !this.pens) this.trickle(dt);
        if (!this.pens) this.stepItems(dt);
        for (let i = 0; i < 2; i++) if (this.bigGoal[i] > 0) this.bigGoal[i] -= dt;
      } else {
        this.phaseT -= dt;
      }
      this.assignChasers();
      const w = this.stars ? this.warper() : null; // somebody has slowed the world down
      for (const p of this.players) this.stepPlayer(p, w && p !== w ? dt * Match.WARP : dt);
      if (this.fight || this.magic) return; // a punch just landed, or a magic shot begins
      this.stepGuard(dt);
      this.collide();
      if (this.dog) this.stepDog(w ? dt * Match.WARP : dt);
      // The ball is in slow motion too, unless it was she who kicked it.
      this.stepBall(w && !this.ball.owner && this.ball.lastKicker !== w ? dt * Match.WARP : dt);
      if (this.trip) this.stepTrip();
      if (this.stars && this.stepPowers) this.stepPowers(w ? dt * Match.WARP : dt);
      if (this.mvs) FS.Moves.step(this, w ? dt * Match.WARP : dt);
      this.fixCtrl();
      if (this.pens && this.phase === 'play') this.penStep(dt);
      else if (this.phase === 'break') this.stepBreak();
      else if (this.phase === 'miss' && this.phaseT <= 0) this.penNext();
      else if (this.phase === 'goal' && this.phaseT <= 0) {
        if (this.prac) this.pracAfterGoal();
        else if (this.pens) this.penNext();
        else if (this.replays) {
          // The match waits while every screen plays the goal back (js/replay.js).
          this.phase = 'replay';
          this.phaseT = REPLAY.len;
          this.votes.clear();
        } else this.afterGoal();
      } else if (this.phase === 'fulltime' && this.phaseT <= 0) {
        this.done = true;
      }
    }

    afterGoal() {
      if (this.golden || this.clock <= 0) this.endMatch();
      else if (this.halfDue()) this.startBreak('ht');
      else this.kickoff(1 - this.goalInfo.team, false);
    }

    // Has the first half of normal time run out?
    halfDue() {
      return this.halfTime && this.period === 0 && this.half === 1 && !this.golden && this.clock <= this.duration / 2;
    }

    // The replay is only pictures: nothing moves here. Any button skips it.
    stepReplay(dt) {
      this.phaseT -= dt;
      if (this.phaseT < REPLAY.len - REPLAY.grace) {
        if (this.skipPressed()) this.phaseT = 0;
      }
      if (this.phaseT <= 0) this.afterGoal();
    }

    // Has enough of the room pressed a button to skip? With one or two people any
    // press does; with more, over half of those present must have pressed.
    skipPressed() {
      let here = 0;
      let pressed = false;
      for (const s of this.seats) {
        if (s.away) continue;
        here++;
        const i = s.inp;
        if (i.shootP || i.passP || i.punchP || i.jumpP) {
          pressed = true;
          this.votes.add(s.i);
        }
      }
      return here <= 2 ? pressed : this.votes.size * 2 > here;
    }

    skipReplay() {
      if (this.phase === 'replay' && this.phaseT < REPLAY.len - REPLAY.grace) this.phaseT = 0;
      if (this.phase === 'break' && this.phaseT < Match.ET.card[this.brk] - Match.ET.grace) this.phaseT = 0;
    }

    // The space around a keeper who has the ball: move the other team out of it.
    stepGuard(dt) {
      const b = this.ball;
      const o = b.owner;
      let g = this.guard;
      if (this.phase === 'play' && o && o.role === 'gk') {
        if (!g || g.k !== o) g = this.guard = { k: o, t: 0 };
        g.t = 0;
      } else if (g) {
        g.t += dt;
        if (this.phase !== 'play' || o || g.k.frozen > 0 || g.t > KEEPER.cover || !this.guarded(b)) g = this.guard = null;
      }
      if (!g) return;
      const k = g.k;
      const out = k.team === 0 ? 1 : -1;
      for (const p of this.players) {
        if (p.team === k.team || p.role === 'gk' || p.state === 'bin' || p.state === 'down' || p.frozen > 0) continue;
        const dx = p.x - k.x;
        const dy = p.y - k.y;
        const d = hyp(dx, dy) || 1;
        if (d >= KEEPER.zone) continue;
        // Away from him and up the pitch; round the side for anyone behind him.
        let nx = dx / d + out * 0.6;
        let ny = dy / d;
        if (dx * out < 0) ny += (dy < 0 ? -1 : 1) * 0.8;
        // Pinned against the cage: slide along it, and out of a corner up the pitch.
        const wallY = (p.y <= 9 && ny < 0) || (p.y >= H - 9 && ny > 0);
        const wallX = (p.x <= 9 && nx < 0) || (p.x >= W - 9 && nx > 0);
        if (wallY) {
          nx = out;
          ny = 0;
        } else if (wallX) {
          nx = 0;
          ny = dy < 0 ? -1 : 1;
        }
        const n = hyp(nx, ny) || 1;
        nx /= n;
        ny /= n;
        const inward = p.vx * nx + p.vy * ny;
        if (inward < 0) {
          p.vx -= inward * nx;
          p.vy -= inward * ny;
        }
        const s = Math.min(KEEPER.zone - d + 1, KEEPER.push * dt);
        p.x = clamp(p.x + nx * s, 8, W - 8);
        p.y = clamp(p.y + ny * s, 8, H - 8);
      }
    }

    guarded(o) {
      return !!this.guard && hyp(o.x - this.guard.k.x, o.y - this.guard.k.y) < KEEPER.zone;
    }

    stepFx(dt) {
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
      if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4);
      if (this.excite > 0) this.excite = Math.max(0, this.excite - dt * 0.4);
      if (this.banner) {
        this.banner.t += dt;
        if (this.banner.t > this.banner.dur) this.banner = null;
      }
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.t += dt;
        t.z += dt * 34;
        if (t.t > t.dur) this.texts.splice(i, 1);
      }
      for (let i = this.rings.length - 1; i >= 0; i--) if ((this.rings[i].t += dt) > this.rings[i].dur) this.rings.splice(i, 1);
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.t += dt;
        if (p.t > p.life) {
          this.parts.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.vz -= p.g * dt;
        if (p.z < 0) {
          p.z = 0;
          p.vz *= -0.35;
          p.vx *= 0.6;
          p.vy *= 0.6;
        }
      }
    }

    // ------------------------------------------------------------ control
    // At every kick-off people go back to the player they picked in the draft.
    ownCtrl() {
      const back = this.seats.filter((s) => s.own >= 0 && !s.away);
      for (const s of back) s.ctrl = null;
      for (const s of back) if (this.players[s.own].state !== 'bin') this.setCtrl(s, this.players[s.own]);
    }

    // The player this seat picked, if nobody has him now.
    ownFree(s) {
      const p = s.own >= 0 ? this.players[s.own] : null;
      return p && p.state !== 'bin' && !this.seatOf(p) ? p : null;
    }

    fixCtrl() {
      if (this.pens) return; // only the runner is controlled
      const o = this.ball.owner;
      if (o) this.takeBall(o, null);
      // Whoever has waited longest gets the first free player.
      const need = this.seats.filter((s) => !s.away && (!s.ctrl || s.ctrl.state === 'bin'));
      need.sort((a, c) => !!this.ownFree(c) - !!this.ownFree(a) || this.waited(c) - this.waited(a));
      for (const s of need) {
        this.pickCtrl(s, null);
        if (!s.ctrl && s.idleAt < 0) s.idleAt = this.time;
      }
    }

    // A computer player got the ball: a person takes him over, `from` (who
    // passed it) if he can. A player someone else has is never taken.
    takeBall(p, from) {
      if (this.pens || p.role === 'gk' || this.seatOf(p)) return;
      const s = from && from.team === p.team && !from.away ? from : this.nearestSeat(p.team, p, true);
      if (s) this.setCtrl(s, p);
    }

    setCtrl(seat, p) {
      if (seat.ctrl === p) return;
      if (seat.ctrl) seat.ctrl.charging = false;
      for (const s of this.seats) if (s.ctrl === p) s.ctrl = null; // only an away seat can have him
      seat.ctrl = p;
      seat.idleAt = -1;
      seat.ctrlAt = this.time; // the new player ignores this step's key presses
    }

    pickCtrl(seat, exclude) {
      const b = this.ball;
      let best = null;
      let bd = 1e9;
      for (const p of this.players) {
        if (p.team !== seat.team || p.role === 'gk' || p.state === 'bin' || p === exclude) continue;
        if (p !== seat.ctrl && this.seatOf(p)) continue;
        const d = hyp(p.x - b.x, p.y - b.y) + (p.state === 'down' ? 200 : 0);
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      const own = this.ownFree(seat);
      if (own && own !== exclude) best = own;
      if (best) this.setCtrl(seat, best);
      else if (seat.ctrl && seat.ctrl.state === 'bin') seat.ctrl = null; // wait for one
    }

    // The switch button: nearest team-mate to the ball first; keep pressing to
    // walk through the rest of the team. With every one of them taken it calls
    // for the ball instead.
    swapCtrl(seat) {
      const t = seat.team;
      const b = this.ball;
      if (this.time - seat.swapAt > 1.2 || !seat.swapSeen.length) {
        // A fresh press: line the team up nearest-first, the current player last.
        const dist = (p) => hyp(p.x - b.x, p.y - b.y) + (p.state === 'down' ? 200 : 0);
        seat.swapSeen = this.players
          .filter((p) => p.team === t && p.role !== 'gk' && p !== seat.ctrl)
          .sort((p, q) => dist(p) - dist(q));
        if (seat.ctrl) seat.swapSeen.push(seat.ctrl);
      }
      seat.swapAt = this.time;
      let best = null;
      for (let i = 0; i < seat.swapSeen.length && !best; i++) {
        const p = seat.swapSeen.shift();
        seat.swapSeen.push(p);
        if (p.state !== 'bin' && p !== seat.ctrl && !this.seatOf(p)) best = p;
      }
      if (!best) {
        if (this.teamSeats(t).length > 1) seat.callT = this.time + CALL;
        return;
      }
      seat.callT = 0;
      this.setCtrl(seat, best);
      this.puff('spark', best.x, best.y, 96, 6, '#ffffff');
      FS.Audio.sfx('menu');
    }

    assignChasers() {
      const b = this.ball;
      for (const team of this.teams) {
        let best = null;
        let bd = 1e9;
        for (const p of this.players) {
          if (p.team !== team.idx || p.role === 'gk' || p.state === 'bin' || p.state === 'down' || p.frozen > 0) continue;
          if (team.human !== null && this.seatOf(p)) continue;
          const d = hyp(p.x - b.x, p.y - b.y);
          if (d < bd) {
            bd = d;
            best = p;
          }
        }
        // A human's teammates only press when the human is out of the play.
        if (team.human !== null && best) {
          // The person nearest the ball who is on his feet.
          let cd = Infinity;
          for (const s of this.seats) {
            const c = s.ctrl;
            if (s.team !== team.idx || s.away || !c || c.state === 'down' || c.frozen > 0) continue;
            cd = Math.min(cd, hyp(c.x - b.x, c.y - b.y));
          }
          const loose = !b.owner;
          if (cd < Infinity && !((loose && bd < cd - 40) || (!loose && cd > 230))) best = null;
        }
        team.chaser = best;
      }
    }

    controlHuman(p, seat, dt) {
      let inp = seat.inp;
      if (this.pens) inp = Object.assign({}, inp, { passP: false, punchP: false }); // nobody to pass to or hit
      const b = this.ball;
      p.ix = inp.mx;
      p.iy = inp.my;
      p.sprint = inp.sprint;
      if (this.passFor(p)) this.meetPass(p, inp.mx, inp.my);
      if (inp.jumpP && !(this.stars && this.signature(p, inp.mx, inp.my))) this.startTrick(p, inp.mx, inp.my);
      if (p.trick && p.trick !== TRICK.FLIP) return; // busy showing off
      if (b.owner === p) {
        if (inp.shootP && !p.charging) {
          this.startCharge(p);
        }
        if (p.charging) {
          p.charge += dt;
          // A thumb or an analog stick points straight at a spot. Keys slide the
          // marker along the goal, and it stays where they leave it.
          if (inp.aim != null) p.aim = clamp(inp.aim, -1, 1);
          else if (inp.shoot && Math.abs(inp.my) > 0.3) p.aim = clamp(p.aim + Math.sign(inp.my) * SHOT.slide * dt, -1, 1);
          // The online joiner sees the bar a moment late, so their shot counts from
          // the bar they saw (inp.seen), and a full bar waits a little for them.
          const far = inp.seen !== undefined;
          if (!inp.shoot) {
            if (far && inp.seen >= 0) p.charge = clamp(inp.seen, p.charge - 0.5, p.charge);
            this.shoot(p, p.charge / SHOT.time, p.aim, 8, false);
          } else if (p.charge >= SHOT.time + (far ? SHOT.late : 0)) {
            this.shoot(p, 1, p.aim, 8, false);
          }
        } else if (inp.passP) {
          const m = this.passTarget(p, inp.mx, inp.my);
          if (m) this.pass(p, m, seat);
        } else if (inp.punchP && p.cdPunch <= 0) {
          this.startPunch(p);
        }
      } else {
        p.charging = false;
        if (inp.shootP) {
          if (this.canStrike(p)) this.shoot(p, 0.85, inp.my, 20, true);
          else if (p.cdSlide <= 0 && p.z <= 0) this.startSlide(p, inp.mx, inp.my);
        } else if (inp.passP) {
          const o = b.owner;
          // Else it is the keeper's throw, or he has just made it for somebody.
          if (!(o && o.team === p.team && o.role === 'gk') && this.teams[p.team].throwAt !== this.time) this.swapCtrl(seat);
        } else if (inp.punchP && p.cdPunch <= 0) {
          this.startPunch(p);
        }
      }
    }

    // ------------------------------------------------------------ skill moves
    // With the ball: a rainbow flick (stick left or right), a roulette (stick up
    // or down) or an elastico (stick released). Each is a short burst that
    // slide tackles cannot stop and that leaves close defenders dizzy (slow, and
    // unable to tackle, but they can still throw a punch).
    // Without the ball: a flip jump.
    startTrick(p, mx, my) {
      if (p.trick || p.z > 0 || p.state !== 'free' || p.dizzy > 0) return false;
      const b = this.ball;
      if (b.owner !== p || p.role === 'gk') {
        p.trick = TRICK.FLIP;
        p.trT = 0;
        p.vz = 540 * (p.perk.leap || 1);
        FS.Audio.sfx('jump');
        return true;
      }
      if (p.cdTrick > 0) return false;
      let dx = mx;
      let dy = my;
      const still = Math.abs(dx) + Math.abs(dy) < 0.25;
      if (still) {
        dx = p.dir;
        dy = 0;
      }
      const l = hyp(dx, dy) || 1;
      dx /= l;
      dy /= l;
      const k = still ? TRICK.ELASTICO : Math.abs(dy) > 0.6 ? TRICK.ROULETTE : TRICK.RAINBOW;
      p.trick = k;
      p.trT = 0;
      p.trX = dx;
      p.trY = dy;
      p.trS = dy < 0 || (dy === 0 && p.y > H / 2) ? -1 : 1;
      p.cdTrick = TRICK_TIME[k] + 0.9 * (p.perk.quick || 1);
      p.charging = false;
      p.stamina = Math.max(0, p.stamina - 0.15);
      this.say(TRICK_NAME[k], p.x, p.y, 104, TRICK_COLOR[k], 30);
      this.puff('spark', p.x, p.y, 20, 10, TRICK_COLOR[k]);
      FS.Audio.sfx('whoosh');
      let beat = false;
      if (this.pens) this.pens.wise = Math.random() < Match.PEN.wise;
      for (const o of this.players) {
        if (o.team === p.team || (o.role === 'gk' && (!this.pens || this.pens.wise)) || o.state !== 'free' || o.frozen > 0 || o.eff.giant > 0) continue;
        if (hyp(o.x - p.x, o.y - p.y) > 64) continue;
        o.dizzy = 0.6;
        this.puff('star', o.x, o.y, 84, 3, '#ffe94a');
        beat = true;
      }
      if (beat) this.ole(p);
      return true;
    }

    ole(p) {
      this.say('OLÉ!', p.x, p.y, 136, '#ffffff', 34);
      this.excite = 1;
      this.stats[p.team].skills++;
      this.credit(p, 'skill');
      this.fill(p.team, 'skill');
    }

    stepTrick(p, dt) {
      if (p.trick === TRICK.SPECIAL) {
        this.stepWindup(p, dt);
        return;
      }
      p.trT += dt;
      if (p.trick === TRICK.FLIP) {
        if (p.state !== 'free' || (p.z <= 0 && p.trT > 0.1)) p.trick = 0;
        return;
      }
      if (p.state !== 'free' || this.ball.owner !== p || p.trT >= TRICK_TIME[p.trick]) {
        p.trick = 0;
        return;
      }
      p.ix = p.trX;
      p.iy = p.trY;
      p.sprint = false;
      const b = this.ball;
      if (p.trick === TRICK.RAINBOW) this.puff('rainbow', b.x, b.y, b.z, 1);
      else if (Math.random() < dt * 60) this.puff('spark', b.x, b.y, b.z + 6, 1, TRICK_COLOR[p.trick]);
    }

    // Where the ball is while its owner does a trick.
    trickBall(o, b) {
      if (o.trick === TRICK.SPECIAL) {
        this.windupBall(o, b);
        return;
      }
      const u = clamp(o.trT / TRICK_TIME[o.trick], 0, 1);
      if (o.trick === TRICK.RAINBOW) {
        // Heel it up behind, over the head, down in front.
        b.x = o.x + o.trX * lerp(-16, 34, u);
        b.y = o.y + o.trY * lerp(-8, 16, u) + 2;
        b.z = o.z + Math.sin(Math.PI * u) * (o.eff.giant > 0 ? 122 : 86);
      } else if (o.trick === TRICK.ROULETTE) {
        const a = u * FS.TAU;
        b.x = o.x + Math.cos(a) * 17 * o.dir;
        b.y = o.y + Math.sin(a) * 9 * o.trS + 2;
        b.z = o.z;
      } else if (o.trick === TRICK.ELASTICO) {
        b.x = o.x + o.trX * 16;
        b.y = o.y + Math.sin(Math.PI * 2 * u) * 20 * o.trS + 2;
        b.z = o.z;
      }
    }

    // ------------------------------------------------------------ actions
    canStrike(p) {
      const b = this.ball;
      if (b.owner || p.noBallT > 0 || this.carried()) return false;
      const zr = b.z - p.z;
      return b.z > 16 && zr > -8 && zr < (p.perk.leap ? 130 : 100) && hyp(b.x - p.x, b.y - p.y) < 40;
    }

    // Where the green starts and ends on this player's power bar.
    zone(p) {
      const w = p.perk.sweet || 0;
      return { lo: SHOT.lo - w, hi: SHOT.hi + w * 0.5 };
    }

    startCharge(p) {
      p.charging = true;
      p.charge = 0;
      p.aim = 0;
    }

    // Where along the goal line an aim of -1 (far post) to 1 (near post) points.
    aimY(p, aim) {
      const g = this.goal(1 - p.team);
      return g.cy + aim * (g.y1 - g.cy - SHOT.post);
    }

    // power: how full the bar is, 0 to 1. Strikes (volleys, bicycle kicks) are
    // instant: no bar, so no chip, sweet spot or overcharge.
    shoot(p, power, aim, err, strike) {
      const b = this.ball;
      const side = 1 - p.team;
      const g = this.goal(side);
      power = clamp(power, 0, 1);
      const zone = this.zone(p);
      const over = strike ? 0 : clamp((power - zone.hi) / (1 - zone.hi), 0, 1);
      const sweet = !strike && power >= zone.lo && !over;
      // Lucky 21: now and then a shot of his let go in the green catches fire by itself.
      const fire = Math.abs(g.x - p.x) < FIRE.from && (p.eff.fuego > 0 || (!!p.perk.lucky && sweet && Math.random() < p.perk.lucky));
      const chip = !strike && !fire && power < SHOT.chip;
      let ty;
      if (strike) {
        ty = g.cy + rand(-30, 30);
        if (aim < -0.3) ty = g.y0 + 14;
        else if (aim > 0.3) ty = g.y1 - 14;
      } else {
        ty = this.aimY(p, aim);
      }
      ty += rand(-1, 1) * err * (p.perk.aim || 1) * (sweet || (strike && p.perk.volley) ? 0.4 : 1);
      if (this.mvs) ty += FS.Moves.aimErr(this, p);
      // Overcharged: over the bar from range, or past the post on the side aimed at.
      const high = over > 0 && Math.abs(g.x - p.x) > 200 && Math.random() < 0.5;
      if (over > 0 && !high) {
        const s = Math.abs(aim) > 0.15 ? Math.sign(aim) : Math.random() < 0.5 ? -1 : 1;
        ty = (s < 0 ? g.y0 : g.y1) + s * (16 + over * 55);
      }
      if (!strike) {
        b.x = clamp(p.x + (g.x > p.x ? 14 : -14), 2, W - 2);
        b.y = p.y;
        b.z = p.z;
      }
      const dx = g.x - b.x;
      const dy = ty - b.y;
      const d = hyp(dx, dy) || 1;
      let sp = strike ? lerp(650, 980, power) * 1.1 : lerp(620, 960, Math.min(1, power / SHOT.lo));
      if (sweet) sp = 1120;
      sp *= (strike ? p.perk.volley : p.perk.power) || 1;
      if (fire) {
        sp = FIRE.speed;
        if (p.eff.fuego <= 0) this.say('LUCKY 21!', p.x, p.y, 110, '#ff7a1f', 30);
        p.eff.fuego = 0;
      }
      if (b.chicken > 0) sp *= 0.8;
      if (fire || p.eff.star > 0) this.burst();
      if (b.beach > 0) sp *= BEACH.kick;
      let t = clamp(d / sp, 0.08, 0.85);
      let hT = fire ? 30 : rand(8, 30 + power * 55);
      if (chip) {
        // Hang time, not speed: it drops in behind a keeper who has come out.
        t = clamp(d / 290, 0.95, 1.4);
        sp = d / t;
        hT = 52;
      } else if (high) {
        hT = g.h + 18 + over * 60;
      }
      b.vx = (dx / d) * sp;
      b.vy = (dy / d) * sp;
      b.vz = clamp((hT - b.z + 0.5 * this.ballG() * t * t) / t, -250, chip || high ? 900 : 640);
      if (this.prac && this.teams[p.team].human !== null) this.prac.last = { power, over: over > 0, sweet, chip, strike: !!strike, fire, speed: Math.round(sp / 10) };
      this.credit(p, 'shot', { sweet, chip, fire, strike: !!strike, air: !!strike && p.z > 18, from: b.lastKicker });
      b.owner = null; b.shot = true; b.fire = fire; b.passTo = null;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      if (chip) b.lob = b.kickId;
      const wide = Math.abs(b.y - g.cy);
      if (wide > TIGHT.side && Math.abs(g.x - b.x) < Math.max(TIGHT.depth, wide * TIGHT.wide)) b.tight = b.kickId;
      if (p.eff.star > 0) {
        // Scored in the middle of a special. An Oscarzilla is no surprise: the
        // keeper sees him coming, and it is only an ordinary shot.
        if (p.sig.k !== 'zilla' && !p.sig.beast) this.markSpecial(p);
        this.starStrike(p);
      }
      p.noBallT = 0.35; p.state = 'kick'; p.st = 0.22; p.charging = false; p.charge = 0;
      p.dir = p.faceX = g.x > p.x ? 1 : -1; p.faceY = 0;
      this.stats[p.team].shots++;
      FS.Audio.sfx(fire ? 'fire' : 'kick');
      if (fire) {
        this.say('FUEGO!', p.x, p.y, 90, '#ff7a1f', 40);
        this.shake = 8;
      } else if (strike) {
        this.say(p.z > 18 ? 'BICICLETA!' : 'VOLLEY!', p.x, p.y, 100, '#ffe94a', 34);
      }
      if (over > 0) this.say('TOO MUCH!', p.x, p.y, 100, '#ff5a3c', 30);
      else if (chip) this.say('CHIP!', p.x, p.y, 100, '#7fe9ff', 28);
      else if (sweet && !fire) this.say('GOLAZO POWER!', p.x, p.y, 100, '#6dfc9a', 28);
      this.puff('dust', p.x, p.y, 0, 3, this.venue.dust);
    }

    passTarget(p, mx, my) {
      let best = null;
      let bs = -1e9;
      const dir = p.team === 0 ? 1 : -1;
      const hasDir = Math.abs(mx) + Math.abs(my) > 0.2;
      for (const m of this.players) {
        if (m === p || m.team !== p.team || m.role === 'gk' || m.state === 'bin' || m.state === 'down') continue;
        const dx = m.x - p.x;
        const dy = m.y - p.y;
        const d = hyp(dx, dy) || 1;
        let s = hasDir ? ((dx * mx + dy * my) / d) * 320 - d * 0.25 : -d * 0.4 + dx * dir * 0.5;
        const q = hasDir ? null : this.seatOf(m);
        if (q && q.callT > this.time) s += 1e6; // somebody is asking for it
        if (s > bs) {
          bs = s;
          best = m;
        }
      }
      return best;
    }

    // by: the seat that pressed PASS, when it is not the one holding p.
    pass(p, m, by) {
      const from = by || this.seatOf(p);
      const b = this.ball;
      const tx = clamp(m.x + m.vx * 0.3, 12, W - 12);
      const ty = clamp(m.y + m.vy * 0.3, 12, H - 12);
      const dx = tx - b.x;
      const dy = ty - b.y;
      const d = hyp(dx, dy) || 1;
      const sp = clamp(430 + d * 0.45, 470, 720) * (p.perk.pass || 1) * (b.beach > 0 ? 0.85 : 1);
      b.vx = (dx / d) * sp;
      b.vy = (dy / d) * sp;
      b.z = Math.max(b.z, 0);
      b.vz = d > 330 ? 0.5 * this.ballG() * (d / sp) : 70;
      b.owner = null; b.shot = false; b.fire = false; b.passTo = m; b.passAt = this.time;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      b.passSeat = from ? from.i : null; b.passKick = b.kickId;
      p.noBallT = 0.3; p.state = 'kick'; p.st = 0.16; p.charging = false;
      this.takeBall(m, from);
      FS.Audio.sfx('pass');
    }

    // Is a pass on its way to this player? Not for ever: a pass that got away is
    // a loose ball like any other.
    passFor(p) {
      const b = this.ball;
      return b.passTo === p && !b.owner && this.time - b.passAt < PASS.time;
    }

    // The player gets control of the receiver as the ball is kicked, often with a
    // thumb still pushing the way he passed. So the receiver goes to meet the ball
    // himself and the stick only bends his run, until the ball is at his feet.
    meetPass(p, mx, my) {
      const b = this.ball;
      const sp = this.speedOf(p, 0);
      let x = b.x;
      let y = b.y;
      // The first place on the ball's way that he can get to in time, low enough to trap.
      for (let t = 0; t <= 1.2; t += 0.05) {
        x = clamp(b.x + b.vx * t, 5, W - 5);
        y = clamp(b.y + b.vy * t, 5, H - 5);
        const z = b.z + b.vz * t - 0.5 * this.ballG() * t * t;
        if (z < 70 && hyp(x - p.x, y - p.y) < sp * t + PASS.reach * 0.5) break;
      }
      const sprint = p.sprint;
      p.ix = p.iy = 0;
      this.moveTo(p, x, y, sprint);
      const ix = p.ix + mx * PASS.steer;
      const iy = p.iy + my * PASS.steer;
      const l = Math.max(1, hyp(ix, iy));
      p.ix = ix / l;
      p.iy = iy / l;
    }

    // Who the keeper would throw to: the team-mate the stick points at, or the one
    // with room around him and nobody standing in the way.
    throwTarget(p, mx, my) {
      const aim = hyp(mx, my);
      const dir = p.team === 0 ? 1 : -1;
      let best = null;
      let bs = -1e9;
      for (const m of this.players) {
        if (m.team !== p.team || m.role === 'gk' || m.state === 'bin' || m.state === 'down') continue;
        const dx = m.x - p.x;
        const dy = m.y - p.y;
        const len = dx * dx + dy * dy || 1;
        if (aim > 0.2) {
          // Pointed at: only the direction counts, however far away he is.
          const s = (dx * mx + dy * my) / aim / Math.sqrt(len);
          if (s > bs) {
            bs = s;
            best = m;
          }
          continue;
        }
        let open = 1e9;
        let lane = 1e9; // how close anyone is to the line of the throw
        for (const o of this.players) {
          if (o.team === p.team || o.state === 'bin') continue;
          open = Math.min(open, hyp(o.x - m.x, o.y - m.y));
          const t = clamp(((o.x - p.x) * dx + (o.y - p.y) * dy) / len, 0, 1);
          lane = Math.min(lane, hyp(p.x + dx * t - o.x, p.y + dy * t - o.y));
        }
        const s = Math.min(open, 250) + dx * dir * 0.15 + Math.min(lane, 70) * 4;
        if (s > bs) {
          bs = s;
          best = m;
        }
      }
      return best;
    }

    keeperThrow(p, mx, my, by) {
      const dir = p.team === 0 ? 1 : -1;
      const best = this.throwTarget(p, mx || 0, my || 0);
      if (best) {
        this.pass(p, best, by);
        // The same key press must not also switch player.
        for (const s of this.teamSeats(p.team)) if (!by || s === by) s.ctrlAt = this.time;
        this.teams[p.team].throwAt = this.time;
        return;
      }
      // Nobody to throw to: punt it upfield.
      const b = this.ball;
      b.vx = dir * 620; b.vy = rand(-150, 150); b.vz = 420;
      b.owner = null; b.shot = false; b.passTo = null; b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      p.noBallT = 0.4; p.state = 'kick'; p.st = 0.2;
      FS.Audio.sfx('kick');
    }

    startSlide(p, mx, my) {
      if (p.dizzy > 0) return;
      let dx = mx;
      let dy = my;
      if (Math.abs(dx) + Math.abs(dy) < 0.2) {
        dx = p.faceX;
        dy = p.faceY;
      }
      const d = hyp(dx, dy) || 1;
      dx /= d;
      dy /= d;
      p.state = 'slide'; p.st = 0.46; p.hit = false; p.cdSlide = 1.1;
      const go = 440 * (p.perk.slide || 1);
      p.vx = dx * go; p.vy = dy * go * 0.82;
      p.faceX = dx; p.faceY = dy;
      if (Math.abs(dx) > 0.15) p.dir = dx > 0 ? 1 : -1;
      FS.Audio.sfx('tackle');
    }

    slideCheck(p) {
      if (p.hit || p.st < 0.08) return;
      if (this.trip && this.popClone(p)) return;
      const b = this.ball;
      const o = b.owner;
      if (!o || o.team === p.team || o.role === 'gk' || o.z > 22) return;
      if (hyp(o.x - p.x, o.y - p.y) > 30 * (o.perk.glue ? 0.85 : 1)) return;
      p.hit = true;
      if (o.mvPose === 'dime') {
        // He stopped dead: the tackler sails past.
        p.dizzy = 0.9;
        this.mvNote(o, 'good');
        this.ole(o);
        return;
      }
      if (this.mvs && FS.Moves.parry(this, p, o)) return; // zizou.counter
      if (o.perk.tough && o.eff.star <= 0 && !o.trick && Math.random() < o.perk.tough) {
        this.say('NOPE!', o.x, o.y, 100, '#ffffff', 28); // rides the tackle
        return;
      }
      // A switched move's wind-up is the moment to take it off him.
      const winding = o.trick === TRICK.SPECIAL && !!o.sig && o.sig.k === 'move';
      if ((o.eff.star > 0 && o.sig.k !== 'triple') || (o.trick && o.trick !== TRICK.FLIP && !winding)) {
        // Skilled past: the tackler slides through thin air.
        p.dizzy = 0.8;
        this.puff('star', p.x, p.y, 60, 3, '#ffe94a');
        this.ole(o);
        return;
      }
      if (o.eff.giant > 0) {
        this.knock(p, 0.8, -p.vx * 0.4, -p.vy * 0.4);
        this.say('BONK!', p.x, p.y, 70, '#7cff6b', 30);
        return;
      }
      if (!this.knock(o, 0.9, p.vx * 0.3, p.vy * 0.3)) return; // his bubble took it
      b.owner = null; b.passTo = null; b.shot = false;
      b.vx = p.vx * 0.6 + rand(-60, 60); b.vy = p.vy * 0.6 + rand(-60, 60); b.vz = 190;
      b.lastTeam = p.team; b.robber = p;
      o.noBallT = 1;
      this.stats[p.team].steals++;
      this.credit(p, 'steal');
      this.fill(p.team, 'steal');
      this.say('ROBO!', o.x, o.y, 80, '#ffffff', 30);
      this.shake = Math.max(this.shake, 4);
    }

    // The bubble shield takes a hit for him. For a moment after that nothing else
    // touches him, or whoever popped it would have him down at once.
    pop(p) {
      if (p.safe > 0) return true;
      if (p.eff.shield <= 0) return false;
      p.eff.shield = 0;
      p.safe = SHIELD.safe;
      this.say('POP!', p.x, p.y, 110, '#7fe9ff', 34);
      this.puff('spark', p.x, p.y, 45, 14, '#7fe9ff');
      FS.Audio.sfx('bounce');
      return true;
    }

    // Down he goes. Returns false when he does not: a bubble takes any hit but one
    // that is sure (a lost fight, a torn knee).
    knock(p, dur, vx, vy, sure) {
      if (p.state === 'bin' || (!sure && this.pop(p))) return false;
      const b = this.ball;
      if (b.owner === p) {
        b.owner = null;
        b.vx = rand(-90, 90); b.vy = rand(-90, 90); b.vz = 170;
      }
      p.eff.fuego = 0; // that puts it out
      p.state = 'down'; p.st = dur; p.vx = vx || 0; p.vy = vy || 0; p.vz = 200; p.z = Math.max(p.z, 1);
      p.trick = 0;
      p.charging = false; p.noBallT = Math.max(p.noBallT, dur);
      this.puff('star', p.x, p.y, 70, 4, '#ffe94a');
      return true;
    }

    startPunch(p) {
      const b = this.ball;
      if (b.owner === p) {
        b.owner = null;
        b.vx = p.vx * 0.5; b.vy = p.vy * 0.5; b.vz = 0;
        p.noBallT = 0.5;
      }
      p.state = 'punch'; p.st = PUNCH_TIME; p.hit = false; p.cdPunch = 0.9; p.charging = false;
      FS.Audio.sfx('whoosh');
    }

    punchCheck(p) {
      const el = PUNCH_TIME - p.st;
      if (p.hit || el < 0.09 || el > 0.24) return;
      if (this.trip && this.popClone(p)) return;
      for (const o of this.players) {
        if (o.team === p.team || o.role === 'gk' || o.frozen > 0) continue;
        if (o.state === 'bin' || o.state === 'down' || o.state === 'celebrate') continue;
        const dx = (o.x - p.x) * p.dir;
        if (dx < -8 || dx > 56 || Math.abs(o.y - p.y) > 28 || Math.abs(o.z - p.z) > 42) continue;
        p.hit = true;
        if (this.mvs && FS.Moves.parry(this, p, o)) return; // zizou.counter
        if (o.eff.giant > 0) {
          this.say('CLANG!', o.x, o.y, 100, '#7cff6b', 32);
          this.knock(p, 0.8, -p.dir * 160, 0);
          FS.Audio.sfx('punch');
          return;
        }
        if (!this.pop(o)) this.startFight(p, o);
        return;
      }
    }

    // ------------------------------------------------------------ players
    speedOf(p, dt) {
      const team = this.teams[p.team];
      const kind = p.look.pos || p.role; // a star is as fast wherever he lines up
      let sp = kind === 'gk' ? 185 : kind === 'def' ? 200 : 212;
      if (team.human === null && !this.attract) sp *= this.diff.speed;
      if (this.prac && this.prac.stamina && team.human !== null) {
        p.stamina = 1;
        p.tired = false;
      }
      if (p.eff.turbo > 0) {
        sp *= 1.45;
      } else if (p.sprint && !p.tired && (p.ix || p.iy)) {
        sp *= 1.33;
        p.stamina = Math.max(0, p.stamina - (dt / 3.2) * (p.perk.lungs || 1));
        if (p.stamina <= 0.02) p.tired = true;
      } else {
        p.stamina = Math.min(1, p.stamina + dt / 4.5);
        if (p.tired && p.stamina > 0.3) p.tired = false;
      }
      if (this.ball.owner === p && !p.perk.glue) sp *= 0.9;
      sp *= p.perk.speed || 1;
      if (p.eff.star > 0) sp *= p.sig.boost || 1;
      if (p.slowT > 0) sp *= 0.6;
      if (p.mvK) sp *= p.mvK;
      if (p.charging) sp *= 0.7;
      if (p.trick && p.trick !== TRICK.FLIP) sp *= 1.6;
      if (p.dizzy > 0) sp *= 0.3;
      return sp;
    }

    stepPlayer(p, dt) {
      if (p.state === 'bin') {
        if (this.phase === 'play') {
          p.binT -= dt;
          if (p.binT <= 0) this.unbin(p);
        }
        return;
      }
      p.cdPunch -= dt; p.cdSlide -= dt; p.noBallT -= dt; p.cdTrick -= dt;
      if (p.dizzy > 0) p.dizzy -= dt;
      const e = p.eff;
      if (e.turbo > 0) e.turbo -= dt;
      if (e.giant > 0) e.giant -= dt;
      if (e.fuego > 0) e.fuego -= dt;
      if (e.fist > 0) e.fist -= dt;
      if (e.shield > 0) e.shield -= dt;
      if (p.safe > 0) p.safe -= dt;
      p.ix = 0; p.iy = 0; p.sprint = false;
      const team = this.teams[p.team];

      if (p.frozen > 0) {
        p.frozen -= dt;
        p.vx = 0; p.vy = 0; p.moving = false;
        this.fall(p, dt);
        if (p.frozen <= 0) this.puff('spark', p.x, p.y, 40, 8, '#bff0ff');
        return;
      }
      if (p.scared > 0) {
        // Too frightened to move.
        p.scared -= dt;
        p.vx = 0; p.vy = 0; p.moving = false;
        this.fall(p, dt);
        return;
      }
      if (this.phase === 'play' && p.state === 'free') {
        const seat = team.human !== null ? this.seatOf(p) : null;
        if (this.mvs && FS.Moves.locked(p)) {
          // A move has him: all his person can still do is switch player.
          if (seat && seat.ctrlAt !== this.time && seat.inp.passP && this.ball.owner !== p) this.swapCtrl(seat);
        } else if (seat) {
          // Skip the step control changed on, or the pass key would instantly switch back.
          if (seat.ctrlAt !== this.time) this.controlHuman(p, seat, dt);
        } else if (p.dummy) {
          // A practice dummy stands there and takes it, then walks back to its spot.
          if (p.spot) this.moveTo(p, p.spot[0], p.spot[1], false);
        } else if (p.role === 'gk') this.aiKeeper(p, dt);
        else if (this.pens) this.aiPen(p, dt);
        else {
          this.aiOutfield(p, dt);
          this.aroundCat(p);
        }
      }
      if (this.stars) {
        if (p.fooled > 0) {
          // Sent the wrong way by a no-look.
          p.ix = -p.ix;
          p.iy = -p.iy;
        }
        this.stepStar(p, dt);
        if (this.fight || p.state === 'bin') return;
      }
      if (this.ball.owner !== p) p.charging = false;
      if (p.trick) this.stepTrick(p, dt);

      let sp = 0;
      let acc = this.venue.grip;
      switch (p.state) {
        case 'free':
          sp = this.speedOf(p, dt);
          if (p.trick && p.trick !== TRICK.FLIP) acc = Math.max(acc, 14); // tricks bite even on wet ground
          break;
        case 'kick':
          p.st -= dt;
          sp = this.speedOf(p, dt) * 0.5;
          if (p.st <= 0) p.state = 'free';
          break;
        case 'punch':
          p.st -= dt;
          acc = 9;
          this.punchCheck(p);
          if (this.fight) return;
          if (p.st <= 0) p.state = 'free';
          break;
        case 'slide': {
          p.st -= dt;
          acc = 0;
          const f = Math.exp(-2.1 * dt);
          p.vx *= f; p.vy *= f;
          this.slideCheck(p);
          if (Math.random() < dt * 30) this.puff('dust', p.x, p.y, 0, 1, this.venue.dust);
          if (p.st <= 0 && p.state === 'slide') p.state = 'free';
          break;
        }
        case 'down':
          p.st -= dt;
          acc = 5;
          if (p.st <= 0 && p.z <= 0) p.state = 'free';
          break;
        case 'dive': {
          p.st -= dt;
          acc = 0;
          if (this.ball.owner === p) p.holdT += dt; // his time with the ball starts at the catch
          const f = Math.exp(-1.4 * dt);
          p.vy *= f;
          if (p.st <= 0 && p.z <= 0) {
            // Whoever is down lets go of the ball. A keeper who caught it holds on.
            p.state = this.ball.owner === p ? 'free' : 'down';
            p.st = 0.3;
          }
          break;
        }
        case 'celebrate':
          acc = 10;
          if (p.z <= 0) p.vz = rand(260, 380);
          break;
      }
      if (acc > 0) {
        const k = 1 - Math.exp(-acc * dt);
        p.vx += (p.ix * sp - p.vx) * k;
        p.vy += (p.iy * sp * 0.82 - p.vy) * k;
      }
      if (p.mvDo) FS.Moves.drive(this, p);
      if ((p.state === 'free' || p.state === 'kick') && Math.abs(p.ix) + Math.abs(p.iy) > 0.2) {
        const l = hyp(p.ix, p.iy);
        p.faceX = p.ix / l;
        p.faceY = p.iy / l;
        if (Math.abs(p.ix) > 0.2) p.dir = p.ix > 0 ? 1 : -1;
      }
      const v = hyp(p.vx, p.vy);
      p.anim += v * dt * 0.075;
      p.moving = v > 28;
      p.x = clamp(p.x + p.vx * dt, 8, W - 8);
      p.y = clamp(p.y + p.vy * dt, 8, H - 8);
      this.fall(p, dt);
      if (e.turbo > 0 && v > 120 && Math.random() < dt * 28) this.puff('spark', p.x, p.y, 30, 1, '#ffe94a');
      if (e.fuego > 0 && Math.random() < dt * 14) this.puff('fire', p.x + rand(-8, 8), p.y, rand(10, 60), 1, '#ff7a1f');
    }

    fall(p, dt) {
      if (p.z > 0 || p.vz > 0) {
        p.z += p.vz * dt;
        p.vz -= this.gP * dt;
        if (p.z <= 0) {
          p.z = 0;
          p.vz = 0;
        }
      }
    }

    collide() {
      const ps = this.players;
      for (let i = 0; i < ps.length; i++) {
        const a = ps[i];
        if (a.state === 'bin' || a.state === 'down' || a.state === 'dive') continue;
        for (let j = i + 1; j < ps.length; j++) {
          const c = ps[j];
          if (c.state === 'bin' || c.state === 'down' || c.state === 'dive') continue;
          const dx = c.x - a.x;
          const dy = c.y - a.y;
          const d = hyp(dx, dy);
          if (d > 30 || d < 0.01 || Math.abs(a.z - c.z) > 40) continue;
          if (a.mvPose === 'turn' || c.mvPose === 'turn') continue; // rolling round him
          if (a.team !== c.team) {
            // A giant flattens whoever he runs into.
            const big = a.eff.giant > 0 ? a : c.eff.giant > 0 ? c : null;
            const small = big === a ? c : a;
            if (big && !big.powRun && small.eff.giant <= 0 && small.role !== 'gk' && small.frozen <= 0 && hyp(big.vx, big.vy) > 80) {
              if (this.knock(small, 1, big.vx * 0.8, big.vy * 0.8)) this.say('SPLAT!', small.x, small.y, 60, '#7cff6b', 28);
              FS.Audio.sfx('tackle');
              continue;
            }
          }
          if (d < 22) {
            const push = (22 - d) / 2;
            const nx = dx / d;
            const ny = dy / d;
            a.x -= nx * push; a.y -= ny * push;
            c.x += nx * push; c.y += ny * push;
          }
        }
      }
    }

    // ------------------------------------------------------------ AI
    moveTo(p, tx, ty, sprint) {
      const dx = tx - p.x;
      const dy = ty - p.y;
      const d = hyp(dx, dy);
      if (d < 5) return d;
      const k = d < 24 ? d / 24 : 1;
      p.ix = (dx / d) * k;
      p.iy = (dy / d) * k;
      p.sprint = !!sprint;
      return d;
    }

    homeTarget(p, teamHas) {
      const b = this.ball;
      const h = HOME[p.slot];
      const t0 = p.team === 0;
      const bn = t0 ? b.x / W : 1 - b.x / W;
      let fx = h[0] + (bn - 0.5) * 0.6 + (teamHas ? 0.14 : -0.04);
      fx = p.role === 'def' ? clamp(fx, 0.14, 0.62) : clamp(fx, 0.3, 0.9);
      const y = h[1] * H + (b.y - H / 2) * (teamHas ? 0.12 : 0.3) + Math.sin(this.time * 0.8 + p.seed) * 22;
      return { x: t0 ? fx * W : (1 - fx) * W, y: clamp(y, 30, H - 30) };
    }

    bestPass(p) {
      const dir = p.team === 0 ? 1 : -1;
      let best = null;
      let bs = 30;
      for (const m of this.players) {
        if (m === p || m.team !== p.team || m.role === 'gk' || m.state !== 'free' || m.frozen > 0) continue;
        if (this.mvs && FS.Moves.covered(this, p, m)) continue;
        let open = 1e9;
        for (const o of this.players) if (o.team !== p.team && o.state !== 'bin') open = Math.min(open, hyp(o.x - m.x, o.y - m.y));
        if (open < 60) continue;
        const d = hyp(m.x - p.x, m.y - p.y);
        let s = Math.min(open, 220) * 0.8 + (m.x - p.x) * dir * 0.5 - (d > 600 ? 200 : 0);
        // With the meter full, the one whose switched move needs the ball wants it.
        if (m.sig && m.sig.mv && m.sig.when === 'ball' && this.meter[p.team] >= 1) s += 160;
        if (s > bs) {
          bs = s;
          best = m;
        }
      }
      return best;
    }

    aiOutfield(p, dt) {
      const b = this.ball;
      const team = this.teams[p.team];
      const cpu = team.human === null;
      const D = cpu && !this.attract ? this.diff : DIFF.normal;
      p.ai.t -= dt;
      if (this.stars && cpu && this.aiSignature(p, dt)) return;
      if (this.mvs && this.mvs.length && FS.Moves.react(this, p, D, dt)) return;
      if (b.owner === p) {
        this.aiCarrier(p, dt, D);
        return;
      }
      const teamHas = b.owner ? b.owner.team === p.team : this.carried(p.team);
      if (b.passTo === p && !b.owner) {
        this.moveTo(p, b.x + b.vx * 0.15, b.y + b.vy * 0.15, true);
        return;
      }
      if (this.guard && this.guard.k.team !== p.team) {
        // Their keeper has it: one waits at the edge of his space, the rest drop off.
        const k = this.guard.k;
        let t = this.homeTarget(p, false);
        const edge = KEEPER.zone + 40;
        let d = hyp(t.x - k.x, t.y - k.y) || 1;
        if (team.chaser === p) {
          t = p;
          d = hyp(p.x - k.x, p.y - k.y) || 1;
        }
        if (team.chaser === p || d < edge) t = { x: k.x + ((t.x - k.x) / d) * edge, y: clamp(k.y + ((t.y - k.y) / d) * edge, 12, H - 12) };
        this.moveTo(p, t.x, t.y, false);
        return;
      }
      if (team.chaser === p && !teamHas) {
        // Chipi's copies draw some of them away.
        const lure = b.owner && this.trip ? this.lure(p) : null;
        const o = lure || b.owner;
        const d = lure ? hyp(o.x - p.x, o.y - p.y) : hyp(b.x - p.x, b.y - p.y);
        if (o) {
          this.moveTo(p, o.x + o.vx * 0.2, o.y + o.vy * 0.2, d > 60);
          if (o.role !== 'gk') {
            if (d < 85 && d > 24 && p.cdSlide <= 0 && p.z <= 0 && Math.random() < D.tackle * dt) {
              this.startSlide(p, (lure || b).x - p.x, (lure || b).y - p.y);
            } else if (cpu && d < 50 && p.cdPunch <= 0 && Math.random() < D.punch * (this.attract ? 2 : 1) * dt) {
              p.dir = o.x > p.x ? 1 : -1;
              this.startPunch(p);
            }
          }
        } else {
          const lead = Math.min(0.35, d / 500);
          this.moveTo(p, b.x + b.vx * lead, b.y + b.vy * lead, true);
          // First-time strike on a dropping ball in the attacking half.
          const attacking = p.team === 0 ? p.x > W * 0.5 : p.x < W * 0.5;
          if (attacking && this.canStrike(p) && Math.random() < 5 * dt) this.shoot(p, 0.8, 0, D.err + 10, true);
          else if (b.z > 70 && d < 50 && p.z <= 0 && b.vz < 0 && Math.random() < 4 * dt) p.vz = 520;
        }
        return;
      }
      // Off the ball: grab a nearby power-up or hold shape.
      for (const it of this.items) {
        if (it.type !== 'chocochita' && it.z < 120 && hyp(it.x - p.x, it.y - p.y) < 210) {
          this.moveTo(p, it.x, it.y, true);
          return;
        }
      }
      const h = this.homeTarget(p, teamHas);
      const d = this.moveTo(p, h.x, h.y, false);
      p.sprint = d > 170;
    }

    aiCarrier(p, dt, D) {
      const dir = p.team === 0 ? 1 : -1;
      const g = this.goal(1 - p.team);
      const dG = hyp(g.x - p.x, g.cy - p.y);
      let nd = 1e9;
      let near = null;
      let vx = g.x - dir * 90 - p.x;
      let vy = g.cy + (p.y - g.cy) * 0.5 - p.y;
      const vl = hyp(vx, vy) || 1;
      vx /= vl;
      vy /= vl;
      for (const o of this.players) {
        if (o.team === p.team || o.state === 'bin' || o.state === 'down' || o.frozen > 0) continue;
        const ox = o.x - p.x;
        const oy = o.y - p.y;
        const d = hyp(ox, oy);
        if (d < nd) {
          nd = d;
          near = o;
        }
        if (o.role !== 'gk' && d < 110 && ox * dir > -10) {
          const w = (110 - d) / 110;
          vy += (oy > 0 ? -1 : 1) * w * 1.6;
        }
      }
      if (p.y < 50) vy += 0.7;
      if (p.y > H - 50) vy -= 0.7;
      const l = hyp(vx, vy) || 1;
      p.ix = vx / l;
      p.iy = vy / l;
      p.sprint = nd > 110;
      if (p.trick) return;
      // Skill past a slide tackle, or a defender who is right on top of you.
      if (near && near.role !== 'gk' && p.z <= 0) {
        const sliding = near.state === 'slide' && nd < 64;
        if (sliding ? Math.random() < 7 * dt : nd < 56 && near.state === 'free' && !p.charging && Math.random() < 0.45 * dt) {
          const feint = Math.random() < 0.3; // no stick: an elastico straight ahead
          this.startTrick(p, feint ? 0 : p.ix, feint ? 0 : p.iy); // not ready yet: he is tackled, like a person
          if (p.trick) return;
        }
      }

      // Winding up a shot: same bar as a human, let go early if someone is on top of it.
      if (p.charging) {
        p.charge += dt;
        const step = SHOT.slide * dt;
        p.aim += clamp(p.ai.aim - p.aim, -step, step);
        const k = p.charge / SHOT.time;
        const rushed = k > 0.4 && k < SHOT.lo && nd < 32 && near.role !== 'gk' && Math.random() < 5 * dt;
        if (k >= p.ai.hold || k >= 1 || rushed) this.shoot(p, k, p.aim, D.err, false);
        return;
      }

      if (p.ai.t > 0) return;
      p.ai.t = D.dec * rand(0.7, 1.3);
      const range = Math.max(D.shootR, p.eff.fuego > 0 ? FIRE.from - 20 : 0);
      if (dG < range && Math.random() < (dG < 230 ? 0.95 : 0.85)) {
        const keeper = this.players.find((k) => k.team !== p.team && k.role === 'gk');
        const kOut = keeper ? Math.abs(keeper.x - g.x) : 0;
        if (kOut > 50 && dG > 170 && p.eff.fuego <= 0 && Math.random() < 0.15) this.aiCharge(p, rand(0.12, 0.22), rand(-0.6, 0.6));
        else this.aiCharge(p, this.aiHold(D, nd), (keeper && keeper.y > g.cy ? -1 : 1) * rand(0.75, 1));
        return;
      }
      if (nd < 75 && Math.random() < 0.6) {
        const m = this.bestPass(p);
        if (m) {
          this.pass(p, m);
          return;
        }
      }
      if (p.carryT > 3 && Math.random() < 0.35) {
        const m = this.bestPass(p);
        if (m) this.pass(p, m);
        else this.aiCharge(p, this.aiHold(D, nd), rand(-0.5, 0.5));
      }
    }

    // A computer player with the ball gives it to a person who is asking, if the
    // way is reasonably clear.
    passToCaller(p) {
      const team = this.teams[p.team];
      if (team.human === null || this.time - team.callPassAt < CALL_GAP) return false;
      let best = null;
      let bs = 40; // no nearer than this to anyone, at him or on the way
      for (const s of this.seats) {
        const m = s.ctrl;
        if (s.team !== p.team || s.away || s.callT <= this.time || !m || m === p || m.state !== 'free' || m.frozen > 0) continue;
        const dx = m.x - p.x;
        const dy = m.y - p.y;
        const len = dx * dx + dy * dy || 1;
        if (len > 700 * 700) continue;
        let room = 1e9;
        for (const o of this.players) {
          if (o.team === p.team || o.state === 'bin' || o.state === 'down') continue;
          const t = clamp(((o.x - p.x) * dx + (o.y - p.y) * dy) / len, 0.15, 1);
          room = Math.min(room, hyp(p.x + dx * t - o.x, p.y + dy * t - o.y));
        }
        if (room > bs) {
          bs = room;
          best = s;
        }
      }
      if (!best) return false;
      team.callPassAt = this.time;
      this.pass(p, best.ctrl);
      best.callT = 0;
      return true;
    }

    // How full the CPU means to fill the bar: the sweet spot with time on the
    // ball, a snap shot under pressure. Bad timing can take it into the red.
    aiHold(D, nd) {
      const want = nd < 48 ? rand(0.42, 0.68) : (SHOT.lo + SHOT.hi) / 2;
      return clamp(want + (rand(-1, 1) + rand(-1, 1)) * D.hold, 0.3, 1);
    }

    aiCharge(p, hold, aim) {
      this.startCharge(p);
      p.ai.hold = hold;
      p.ai.aim = aim;
    }

    aiKeeper(p, dt) {
      const b = this.ball;
      const side = p.team;
      const g = this.goal(side);
      const out = side === 0 ? 1 : -1;
      const kd = this.teams[p.team].human !== null || this.attract ? DIFF.normal : this.diff;
      p.dir = out;
      if (b.owner === p) {
        p.holdT += dt;
        if (p.mvNap > 0) return; // lying on it: js/moves/keepers.js
        const human = this.teams[p.team].human;
        if (human === null) {
          if (p.holdT > KEEPER.cpuWait) this.keeperThrow(p);
          return;
        }
        // A player points the stick and presses pass, first come first served. A
        // press left over from defending does not count.
        let here = false;
        for (const s of this.seats) {
          if (s.team !== p.team || s.away) continue;
          here = true;
          if (s.inp.passP && p.holdT > KEEPER.early) {
            this.keeperThrow(p, s.inp.mx, s.inp.my, s);
            return;
          }
        }
        // Nobody has: after a moment he answers anyone who is calling for it.
        if (p.holdT > KEEPER.cpuWait && this.passToCaller(p)) return;
        if (p.holdT > (here ? KEEPER.wait : KEEPER.cpuWait)) this.keeperThrow(p);
        return;
      }
      // Incoming shot: read it after a short reaction delay, then shuffle or dive.
      const loose = !b.owner && !this.carried();
      const lob = loose && b.lob === b.kickId && b.vx * out < 0 && (b.vz > 0 || b.z > 30);
      const across = lob && b.tight === b.kickId; // a chip from beside the goal flies along the line, not at him
      // A chip that fooled him is still fooling him once it is over his head: without
      // this he turns round and runs it down, as if it were any loose ball.
      if (lob && p.ai.caught && p.ai.shotId === b.kickId) return;
      if (lob || (loose && b.vx * out < -260)) {
        const t = (p.x - b.x) / b.vx;
        if (across || (t > 0 && t < (lob ? 1.6 : 1))) {
          if (p.ai.shotId !== b.kickId) {
            p.ai.shotId = b.kickId;
            const pen = this.pens && !this.stars && kd.read < Match.PEN.good ? Match.PEN : null; // the stars and the hard ones are good enough already
            const read = Math.random() < kd.read + (pen ? pen.read : 0) + (p.perk.read || 0) + (lob ? 0.35 - (b.lastKicker.perk.chip || 0) : 0); // sometimes he guesses right
            p.ai.react = rand(kd.react[0], kd.react[1]) * (read ? 0.15 : 1) * (this.pens ? 1 : p.perk.react || 1) * (pen ? pen.react : 1);
            if (this.mvs) p.ai.react += FS.Moves.fog(this, p);
            p.ai.caught = !read && (across ? Math.random() < TIGHT.slip : Math.abs(p.x - g.x) > 44);
            p.ai.seen = 0;
            p.ai.fake = this.trip ? this.fakeFor(p) : 0; // three balls coming: which one is it?
            if (this.stars && !this.pens) this.keeperSignature(p);
            if (p.eff.star > 0) p.ai.react = 0;
            else if (this.stars && !p.perk.calm && this.isSpecial()) p.ai.react += 0.12; // nobody sees those coming
          }
          p.ai.seen += dt;
          if (p.ai.seen >= p.ai.react) {
            const yC = b.y + b.vy * t + p.ai.fake;
            const zC = Math.max(0, b.z + b.vz * t - 0.5 * this.ballG() * t * t);
            const dy = yC - p.y;
            if (lob && p.ai.caught) {
              // Chipped while off his line: all he can do is watch it drop.
            } else if (across) {
              // Wait for it where it comes down.
              const yG = b.y + (b.vy * (g.x - b.x)) / b.vx + p.ai.fake;
              this.moveTo(p, g.x + out * 10, clamp(yG, g.y0 + 6, g.y1 - 6), true);
            } else if (zC > 102) {
              // Going over his head: scramble back towards the line.
              p.ix = Math.abs(p.x - g.x) > 20 ? -out * 0.7 : 0;
              p.iy = clamp(dy / 24, -1, 1);
            } else if (yC > g.y0 - 45 && yC < g.y1 + 45) {
              if (t < 0.32 && (Math.abs(dy) > 20 || zC > 75) && p.z <= 0) {
                p.state = 'dive'; p.st = 0.5; p.vx = 0;
                const reachV = kd.dive * (this.pens ? 1 : p.perk.dive || 1) * (p.eff.star > 0 ? (p.sig.mv ? p.sig.dive : 1.8) : 1);
                p.vy = clamp(dy / Math.max(t, 0.1), -reachV, reachV);
                p.vz = zC > 50 ? 400 : 170;
                p.faceY = dy > 0 ? 1 : -1;
                FS.Audio.sfx('whoosh');
              } else {
                p.iy = clamp(dy / 24, -1, 1);
              }
            }
          }
          return;
        }
      }
      // Loose ball in the box: come and collect it.
      if (loose && Math.abs(b.x - g.x) < 170 && b.y > g.y0 - 70 && b.y < g.y1 + 70 && hyp(b.vx, b.vy) < 330) {
        const kdist = hyp(b.x - p.x, b.y - p.y);
        let od = 1e9;
        for (const o of this.players) if (o.team !== p.team && o.state !== 'bin') od = Math.min(od, hyp(b.x - o.x, b.y - o.y));
        if (kdist < od + 30) {
          this.moveTo(p, b.x, b.y, true);
          return;
        }
      }
      const o = b.owner;
      const depth = Math.abs(b.x - g.x);
      const beside = Math.abs(b.y - g.cy) - (g.y1 - g.cy); // how far outside the posts
      if (o && o.team !== p.team && o.z < 20 && depth < (this.pens ? RUSH.pens : RUSH.depth) && beside < RUSH.side && o.trick !== TRICK.SPECIAL && (!o.charging || hyp(o.x - p.x, o.y - p.y) < RUSH.set)) {
        // Running straight at him: come and take it off his feet.
        if (!this.pens && this.smother(p, o, kd, dt)) return;
        const x = o.x - out * 14; // goal side of him
        this.moveTo(p, out > 0 ? Math.max(g.x + 8, x) : Math.min(g.x - 8, x), o.y, true);
        return;
      }
      // Come off the line to narrow the angle on a shooter. That covers the
      // corners better and leaves room for a chip. From beside the goal there is no
      // angle to narrow: he stays on his line, and never further out than the ball.
      const near = o && o.team !== p.team ? clamp((490 - Math.abs(o.x - g.x)) / 200, 0, 1) : 0;
      const angle = clamp(depth / (Math.max(0, beside) + 1) - 0.35, 0, 1);
      // In a shootout he comes a lot further, to meet the runner.
      const off = 26 + ((this.pens ? 95 : 36) + (p.perk.out || 0)) * near * angle;
      const tx = g.x + out * Math.min(off, Math.max(8, depth - 14));
      const ty = clamp(g.cy + (b.y - g.cy) * 0.45, g.y0 + 18, g.y1 - 18);
      this.moveTo(p, tx, ty, false);
    }

    // A keeper takes the ball off a runner's feet. A star in the middle of his special
    // and a giant are too much for him; a shootout has its own rule (js/ending.js).
    smother(k, o, kd, dt) {
      if (k.noBallT > 0 || k.dizzy > 0 || o.eff.star > 0 || o.eff.giant > 0 || o.trick === TRICK.SPECIAL) return false;
      if (this.time - o.mvAt < RUSH.star || hyp(k.x - o.x, k.y - o.y) > RUSH.reach) return false;
      if (Math.random() > kd.grab * (o.trick ? RUSH.trick : 1) * dt) return false;
      this.give(k);
      o.noBallT = 0.6;
      this.stats[k.team].steals++;
      this.credit(k, 'steal');
      this.fill(k.team, 'steal');
      this.say('SMOTHERED!', k.x, k.y, 100, '#ffffff', 28);
      FS.Audio.sfx('save');
      return true;
    }

    // ------------------------------------------------------------ ball
    give(p) {
      const b = this.ball;
      if (this.mvs) FS.Moves.given(this, p, b.lastKicker);
      if (b.lastKicker !== p) this.credit(p, 'touch', b.lastKicker);
      if (b.passTo === p && b.lastKicker !== p) this.fill(p.team, 'pass');
      const from = b.passKick === b.kickId && b.passSeat !== null ? this.seats[b.passSeat] : null;
      if (this.carried()) this.dog.mood = 'leave';
      b.special = -1;
      b.sure = -1;
      b.mega = 0;
      b.rollT = 0;
      b.rollLen = PASS.roll;
      b.owner = p; b.shot = false; b.fire = false; b.passTo = null;
      b.lastTeam = p.team; b.lastKicker = p; b.vz = 0;
      b.squirmT = rand(0.8, 1.5);
      p.holdT = 0; p.carryT = 0; p.ai.t = rand(0.1, 0.3);
      this.takeBall(p, from);
      const s = this.seatOf(p);
      if (s) s.callT = 0;
      if (p.eff.star > 0 && p.sig.k === 'onetime' && this.phase === 'play') this.oneTime(p);
    }

    scoreGoal(side) {
      const team = 1 - side;
      const b = this.ball;
      const q = this.pens;
      if (q && team !== q.team) {
        this.penMiss('NO GOAL!'); // rolled all the way into the wrong net
        return;
      }
      if (q) {
        q.n[team]++;
        q.m[team].push(1);
      } else this.score[team]++;
      let k = q ? q.p : b.lastKicker;
      // Straight in from a tackle: the tackler scored it, it is no own goal.
      if (!q && k && k.team !== team && b.lastTeam === team && b.robber) k = b.robber;
      this.goalInfo = { team, name: k ? k.name : '', own: !!k && k.team !== team };
      // Scored with a star's special move: the big show.
      const star = this.stars && !q && k && k.team === team && (this.isSpecial() || (k.eff.star > 0 && (b.owner === k || k.sig.k === 'zilla')) || (!!FS.Powers && FS.Powers.goal(this, k)));
      this.fill(team, 'goal');
      this.fill(side, 'against');
      this.goalInfo.star = star ? k.sig.name : '';
      this.credit(k, 'goal', { team, own: this.goalInfo.own, star: !!star, pens: !!q });
      this.goalInfo.len = star ? 5.4 : this.prac ? 1.5 : q ? 2 : 3.4;
      this.phase = 'goal';
      this.phaseT = this.goalInfo.len;
      this.slow = 0.5;
      this.shake = 14;
      this.excite = 1;
      b.inNet = side;
      b.owner = null; b.fire = false; b.shot = false; b.passTo = null;
      const def = this.teams[team].def;
      this.puff('confetti', b.x, b.y, 40, 40, def.c1);
      this.puff('confetti', b.x, b.y, 40, 30, def.c2);
      this.puff('confetti', W / 2, H / 2, 60, 30, '#ffffff');
      for (const p of this.players) {
        if (p.state === 'bin') continue;
        p.charging = false;
        if (p.state !== 'down' && p.frozen <= 0) p.state = p.team === team ? 'celebrate' : 'free';
      }
      FS.Audio.sfx('goal');
      FS.Audio.sfx('whistle');
      if (this.mvs) FS.Moves.reset(this);
      if (this.prac) this.pracGoal(side);
    }

    // ------------------------------------------------------------ practice
    // Applies the practice switches: who is on the pitch, how hard they play,
    // gravity, the target. Called at the start and whenever a switch changes.
    pracApply() {
      const pr = this.prac;
      if (pr.opp < 3) {
        this.diffKey = ['easy', 'normal', 'hard'][pr.opp];
        this.diff = DIFF[this.diffKey];
      }
      this.gB = BG * (pr.moon ? 0.35 : 1);
      this.gP = G * (pr.moon ? 0.3 : 1);
      for (const p of this.players) {
        if (p.team !== 1) continue;
        const gk = p.role === 'gk';
        const away = gk ? !!pr.keeper : pr.opp === 4;
        if (away && !p.away) {
          p.away = true;
          this.bin(p, 1e9); // off the pitch until the switch brings them back
        } else if (!away && p.away) {
          p.away = false;
          const h = this.homePos(p);
          p.state = 'free'; p.binT = 0;
          p.x = h.x; p.y = h.y; p.z = 0; p.vx = p.vy = p.vz = 0; p.noBallT = 0.3;
          this.puff('dust', p.x, p.y, 0, 6, this.venue.dust);
        }
        p.dummy = !gk && pr.opp === 3;
      }
      this.pracPlace();
      const o = this.ball.owner;
      if (o && o.dummy) this.pracBall();
      if (!pr.targets) pr.tgt = null;
      else if (!pr.tgt) this.pracTarget();
      this.fixCtrl();
    }

    // Dummies stand in a slalom line down the middle of their half.
    pracPlace() {
      const spots = [[0.6, 0.5], [0.71, 0.27], [0.82, 0.66]];
      let n = 0;
      for (const p of this.players) {
        if (!p.dummy) continue;
        const s = spots[n++ % 3];
        p.spot = [s[0] * W, s[1] * H];
        if (p.state === 'bin') continue;
        p.x = p.spot[0]; p.y = p.spot[1]; p.vx = p.vy = 0;
        p.dir = p.faceX = -1; p.faceY = 0;
      }
    }

    // A new gold strip somewhere along their goal line, not where the last one was.
    pracTarget() {
      const pr = this.prac;
      const P = FS.PITCH;
      const old = pr.tgt ? pr.tgt.y : -99;
      let y = old;
      for (let i = 0; i < 20 && Math.abs(y - old) < 32; i++) y = rand(P.goalY0 + 24, P.goalY1 - 24);
      pr.tgt = { y, r: 14, t: this.time };
    }

    pracStep(dt) {
      const pr = this.prac;
      const b = this.ball;
      if (pr.power && this.stars) {
        this.meter[0] = 1; // try a power again and again
        // A keeper's switched move too: ready again a couple of seconds after the last.
        for (const p of this.players) if (p.team === 0 && p.role === 'gk' && p.sig && p.sig.mv) p.cdSig = Math.min(p.cdSig, p.mvAt + 2 || 0);
      }
      if (!pr.ret) return;
      // The ball comes back: soon after their keeper or a defender has it, a
      // little later when it is rolling around loose.
      pr.idle = (b.owner && b.owner.team === 0) || this.carried(0) ? 0 : pr.idle + dt;
      if (pr.idle > (b.owner ? 0.8 : 2.4)) this.pracBall();
    }

    // The ball straight back to the player's feet.
    pracBall() {
      if (!this.prac || this.fight) return false;
      const team = this.teams[0];
      if (this.seats.length && (!team.ctrl || team.ctrl.state === 'bin')) this.pickCtrl(this.teamSeats(0)[0], null);
      const p = team.ctrl;
      if (!p) return false;
      const b = this.ball;
      for (const q of this.players) {
        q.charging = false;
        if (q.state === 'celebrate') q.state = 'free';
      }
      p.state = 'free'; p.st = 0; p.frozen = 0; p.dizzy = 0; p.trick = 0; p.noBallT = 0;
      b.inNet = null; b.mega = 0; b.z = 0; b.vx = b.vy = b.vz = 0;
      this.give(p);
      b.x = p.x; b.y = p.y;
      if (this.phase !== 'play') this.phase = 'play';
      this.prac.idle = 0;
      this.puff('spark', p.x, p.y, 10, 8, '#ffe94a');
      return true;
    }

    // A fight right now, against whoever is closest.
    pracFight() {
      if (!this.prac || this.fight || this.phase === 'goal' || this.phase === 'fulltime') return false;
      this.phase = 'play';
      const a = this.teams[0].ctrl;
      if (!a || a.state === 'bin') return false;
      let d = null;
      let bd = 1e9;
      for (const o of this.players) {
        if (o.team !== 1) continue;
        const far = hyp(o.x - a.x, o.y - a.y) + (o.state === 'bin' ? 9000 : 0) + (o.role === 'gk' ? 3000 : 0);
        if (far < bd) {
          bd = far;
          d = o;
        }
      }
      this.startFight(a, d);
      if (d.away) d.state = 'bin'; // they only came out for the fight
      return true;
    }

    // Any power-up, any time.
    pracItem(type) {
      const p = this.teams[0].ctrl;
      if (!this.prac || this.fight || !p || p.state === 'bin' || !FS.ITEMS[type]) return false;
      this.applyItem(type, p);
      return true;
    }

    // A goal in their net: did it go in through the gold strip?
    pracGoal(side) {
      const pr = this.prac;
      if (side !== 1 || !pr.tgt) return;
      const hit = Math.abs(this.ball.y - pr.tgt.y) <= pr.tgt.r;
      if (hit) {
        pr.hits++;
        pr.streak++;
        pr.best = Math.max(pr.best, pr.streak);
        this.say(pr.streak > 1 ? 'TARGET!  x' + pr.streak : 'TARGET!', W - 70, pr.tgt.y, 130, '#ffd60a', 42);
        this.puff('confetti', W, pr.tgt.y, 50, 36, '#ffd60a');
        FS.Audio.sfx('item');
        this.pracTarget();
      } else {
        if (pr.streak > 1) this.say('STREAK OVER', W - 70, pr.tgt.y, 130, '#ffffff', 26);
        pr.streak = 0;
      }
    }

    pracAfterGoal() {
      if (!this.prac.ret) {
        this.kickoff(0, false);
        return;
      }
      // The ball comes back where the player stands, but not right on the goal line.
      if (!this.pracBall()) {
        this.kickoff(0, false);
        return;
      }
      const p = this.teams[0].ctrl;
      if (p.x > W - 230) {
        p.x = W - 340;
        this.ball.x = p.x;
        this.puff('dust', p.x, p.y, 0, 6, this.venue.dust);
      }
    }

    stepBall(dt) {
      const b = this.ball;
      if (b.chicken > 0) b.chicken -= dt;
      if (b.beach > 0) b.beach -= dt;
      b.spin += hyp(b.vx, b.vy) * dt * 0.02;

      if (b.inNet !== null) {
        // Rattle around inside the net after a goal.
        const g = this.goal(b.inNet);
        const out = b.inNet === 0 ? -1 : 1;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        b.vz -= this.gB * dt;
        if (b.z < 0) {
          b.z = 0;
          b.vz *= -0.3;
        }
        const depth = (b.x - g.x) * out;
        if (depth > 40) {
          b.x = g.x + out * 40;
          b.vx *= -0.15;
          b.vy *= 0.4;
        } else if (depth < 3) {
          b.x = g.x + out * 3;
          b.vx = out * Math.abs(b.vx) * 0.3;
        }
        b.y = clamp(b.y, g.y0 + 6, g.y1 - 6);
        b.z = Math.min(b.z, g.h - 10);
        const f = Math.exp(-3 * dt);
        b.vx *= f;
        b.vy *= f;
        return;
      }

      const o = b.owner;
      if (o) {
        if (o.state === 'down' || o.state === 'bin' || o.frozen > 0) {
          b.owner = null;
          b.vx = rand(-80, 80); b.vy = rand(-80, 80); b.vz = 120;
          return;
        }
        const reach = o.eff.giant > 0 || b.beach > 0 ? 26 : 18;
        b.x = o.x + o.faceX * reach;
        b.y = o.y + o.faceY * 10 + 2;
        b.z = o.z + (o.role === 'gk' ? 36 : 0);
        if (b.rollT > 0) {
          b.rollT -= dt;
          const k = clamp(b.rollT / b.rollLen, 0, 1);
          b.x += (o.x + b.rollX - b.x) * k;
          b.y += (o.y + b.rollY - b.y) * k;
        }
        if (o.trick && o.trick !== TRICK.FLIP) this.trickBall(o, b);
        if (o.mvPose) FS.Moves.held(this, o);
        b.vx = o.vx; b.vy = o.vy; b.vz = 0;
        if (this.phase !== 'play') return;
        o.carryT += dt;
        // Walking it in counts.
        const side = b.x <= 0 ? 0 : b.x >= W ? 1 : -1;
        if (side >= 0 && side !== o.team) {
          const g = this.goal(side);
          if (b.y > g.y0 && b.y < g.y1) {
            b.vx = side === 0 ? -200 : 200;
            this.scoreGoal(side);
            return;
          }
        }
        b.x = clamp(b.x, 0, W);
        if (b.chicken > 0 && o.role !== 'gk') {
          b.squirmT -= dt;
          if (b.squirmT <= 0) {
            const a = rand(FS.TAU);
            b.owner = null;
            b.vx = Math.cos(a) * 300; b.vy = Math.sin(a) * 240; b.vz = 230;
            o.noBallT = 0.6;
            this.say('BAWK!', o.x, o.y, 60, '#ffffff', 28);
            FS.Audio.sfx('cluck');
          }
        }
        return;
      }

      if (this.carried()) {
        const d = this.dog;
        b.x = clamp(d.x + d.dir * 45, 5, W - 5);
        b.y = d.y + 2;
        b.z = 27;
        b.vx = d.vx; b.vy = d.vy; b.vz = 0;
        return;
      }

      // Free flight.
      if (this.mvBall || this.mvs) FS.Moves.ball(this, dt);
      if (b.curve) this.stepCurve(b, dt);
      if (b.mega > 0) this.stepMega(b, dt);
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.z > 0 || b.vz > 0) b.vz -= this.ballG() * dt;
      if (b.beach > 0) {
        const f = Math.exp(-BEACH.drag * dt);
        b.vx *= f;
        b.vy *= f;
        if (b.shot) b.vy += Math.cos(this.time * 9) * BEACH.sway * dt;
      }
      if (b.z <= 0) {
        b.z = 0;
        if (b.vz < -110) {
          b.vz = -b.vz * (b.beach > 0 ? BEACH.bounce : this.venue.bounce);
          FS.Audio.sfx('bounce');
        } else {
          b.vz = 0;
        }
        const f = Math.exp(-this.venue.friction * dt);
        b.vx *= f;
        b.vy *= f;
      }
      let sp = hyp(b.vx, b.vy);
      if (sp < 240) {
        b.shot = false;
        b.fire = false;
      }
      if (b.fire && Math.random() < dt * 70) this.puff('fire', b.x, b.y, b.z, 1, '#ff7a1f');
      if (b.chicken > 0) {
        b.chT -= dt;
        if (b.chT <= 0) {
          b.chT = rand(0.25, 0.5);
          const a = rand(FS.TAU);
          b.vx += Math.cos(a) * 260; b.vy += Math.sin(a) * 220;
          if (b.z <= 0) b.vz = rand(120, 260);
          if (!b.shot) {
            sp = hyp(b.vx, b.vy);
            if (sp > 420) {
              b.vx *= 420 / sp;
              b.vy *= 420 / sp;
            }
          }
          if (Math.random() < 0.3) FS.Audio.sfx('cluck');
        }
      }

      // Walls and goals. It is a cage: nothing ever goes out of play.
      if (b.y < 5) {
        b.y = 5;
        b.vy = Math.abs(b.vy) * 0.7;
      } else if (b.y > H - 5) {
        b.y = H - 5;
        b.vy = -Math.abs(b.vy) * 0.7;
      }
      if (b.x < 0 || b.x > W) {
        const side = b.x < 0 ? 0 : 1;
        const g = this.goal(side);
        if (this.phase === 'play' && b.y > g.y0 && b.y < g.y1 && b.z < g.h) {
          this.scoreGoal(side);
          return;
        }
        b.x = side === 0 ? 0 : W;
        b.vx = (side === 0 ? 1 : -1) * Math.abs(b.vx) * 0.65;
        if (sp > 500) {
          FS.Audio.sfx('bounce');
          if (b.y > g.y0 - 12 && b.y < g.y1 + 12) this.say(b.z >= g.h ? 'CROSSBAR!' : 'POST!', b.x, b.y, b.z, '#ffffff', 28);
        }
      }
      if (this.phase !== 'play') return;

      // Who touches it?
      const sp3 = hyp(sp, b.vz);
      for (const p of this.players) {
        if (p.state === 'bin' || p.state === 'down' || p.state === 'punch' || p.state === 'celebrate') continue;
        if (b.shot && b.sure === b.kickId) break; // nobody can stop this one
        if (p.noBallT > 0 || p.frozen > 0 || p.scared > 0 || p.dummy) continue;
        if (this.guard && p.team !== this.guard.k.team && p.role !== 'gk' && this.guarded(b)) continue;
        const gk = p.role === 'gk';
        if (this.stars && !gk && b.shot && p.team !== b.lastTeam && this.isSpecial() && this.mvSoft !== b.kickId) continue; // only a keeper stops a special (or a slow switched one)
        const dive = p.state === 'dive';
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const mine = !gk && this.passFor(p); // the pass is meant for him: he stretches for it
        const d = hyp(dx, mine ? dy : dy * 1.3);
        const reach = (gk ? (dive ? 36 : 26) : mine ? PASS.reach : 22) * (p.eff.giant > 0 ? 1.4 : 1) * (gk && p.eff.star > 0 ? (p.sig.mv ? p.mvGrip || p.sig.grip : 1.7) : 1) + (b.beach > 0 && !gk && !b.shot ? BEACH.reach : 0);
        const zr = b.z - p.z;
        const top = gk ? (p.eff.star > 0 && p.sig.top ? p.sig.top : dive ? 62 : 98) : 80;
        if (d > reach || zr < -12 || zr > top) continue;

        if (b.fire && p.team !== b.lastTeam) {
          this.knock(p, 1.3, b.vx * 0.25, b.vy * 0.25);
          if ((this.stars && this.isSpecial()) || (gk && Math.random() > FIRE.save)) {
            b.vx *= 0.93; // nothing stops THE KING'S KICK
            b.vy *= 0.93;
          } else {
            // Whoever gets in the way goes flying but puts the flame out. A keeper
            // beats it away, a body only slows it down.
            b.fire = false;
            if (gk) {
              b.vx = (p.team === 0 ? 1 : -1) * Math.abs(b.vx) * 0.4;
              b.vy = b.vy * 0.4 + rand(-220, 220);
              b.vz = rand(180, 320);
              b.shot = false;
              this.stats[p.team].saves++;
              this.credit(p, 'save');
              this.fill(p.team, 'save');
            } else {
              b.vx *= 0.6;
              b.vy *= 0.6;
            }
          }
          this.say('BOOM!', p.x, p.y, 70, '#ff7a1f', 34);
          this.shake = 10;
          FS.Audio.sfx('punch');
          continue;
        }
        if (gk) {
          if (b.lastTeam !== p.team && sp3 > 380) {
            if (b.mega > 0 && this.megaCarry(p)) break;
            this.stats[p.team].saves++;
            this.credit(p, 'save');
            this.fill(p.team, 'save');
            if (this.stars && !this.pens && p.eff.star > 0 && p.sig.mv && FS.Moves.keeperSave(this, p)) {
              FS.Audio.sfx('save');
              break;
            }
            if (this.stars && !this.pens && this.scorpion(p)) {
              FS.Audio.sfx('save');
              break;
            }
            if (Math.random() < clamp(1.22 - sp3 / 1150, 0.2, 0.95) * (b.beach > 0 ? BEACH.hold : 1)) {
              this.give(p);
              this.say('SAVE!', p.x, p.y, 100, '#ffffff', 30);
            } else {
              const away = p.team === 0 ? 1 : -1;
              b.vx = away * Math.abs(b.vx) * 0.45;
              b.vy = b.vy * 0.4 + rand(-220, 220);
              b.vz = rand(180, 320);
              b.shot = false;
              p.noBallT = 0.4;
              this.say('PARRY!', p.x, p.y, 100, '#ffffff', 28);
            }
            FS.Audio.sfx('save');
          } else {
            this.give(p);
          }
          break;
        }
        let trap;
        if (b.passTo === p) trap = true;
        else if (p.team === b.lastTeam) trap = sp3 < 780;
        else trap = sp3 < (p.state === 'slide' ? 700 : 600);
        if (trap) {
          if (b.lastTeam !== p.team && b.lastKicker && sp3 > 300) {
            this.stats[p.team].steals++;
            this.credit(p, 'steal');
            this.fill(p.team, 'steal');
          }
          this.give(p);
          if (mine) {
            // He took it at a stretch: it rolls to his feet instead of jumping there.
            b.rollT = b.owner ? PASS.roll : 0;
            b.rollX = b.x - p.x;
            b.rollY = b.y - p.y;
          }
          break;
        }
        // Too hot to handle: it cannons off the body.
        const nl = hyp(dx, dy) || 1;
        const nx = dx / nl;
        const ny = dy / nl;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.6 * vn * nx;
          b.vy -= 1.6 * vn * ny;
        }
        b.vx *= 0.6;
        b.vy *= 0.6;
        b.vz = Math.max(b.vz, 160);
        b.shot = false;
        b.passAt = -9; // it is anyone's now
        p.noBallT = 0.25;
        this.credit(p, 'block');
        this.say('BLOCK!', p.x, p.y, 80, '#ffffff', 26);
        FS.Audio.sfx('bounce');
        break;
      }
    }

    // ------------------------------------------------------------ power-ups
    stepItems(dt) {
      this.itemT -= dt;
      if (this.itemT <= 0) {
        this.itemT = rand(7, 11);
        if (this.items.length < 2 && this.itemKeys.length) {
          const it = { type: pick(this.itemKeys), x: rand(170, W - 170), y: rand(70, H - 70), z: 430, t: 0 };
          if (it.type === 'chocochita') this.napCat();
          else this.items.push(it);
        }
      }
      this.stepPeels(dt);
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        it.t += dt;
        if (it.type === 'chocochita') {
          if (this.stepCat(it, dt)) this.items.splice(i, 1);
          continue;
        }
        if (it.z > 0) it.z = Math.max(0, it.z - 250 * dt);
        if (it.t > 18) {
          this.puff('dust', it.x, it.y, 10, 6, '#ffffff');
          this.items.splice(i, 1);
          continue;
        }
        if (it.z > 40) continue;
        for (const p of this.players) {
          if (p.role === 'gk' || p.state === 'bin' || p.state === 'down' || p.frozen > 0 || p.z > 40) continue;
          if (hyp(p.x - it.x, p.y - it.y) < 30) {
            this.applyItem(it.type, p);
            this.items.splice(i, 1);
            break;
          }
        }
      }
    }

    // ------------------------------------------------------------ Chocochita
    // She lies among the items: { type, x, y, z: 0, t }, and up (seconds awake) and dir
    // (the way she faces) once somebody has woken her. There is only one of her.
    // Without a place she finds one with nobody near; false if there is none.
    napCat(x, y) {
      if (x === undefined) {
        if (this.items.some((it) => it.type === 'chocochita')) return false;
        for (let n = 0; n < 20 && x === undefined; n++) {
          const tx = rand(170, W - 170);
          const ty = rand(70, H - 70);
          if (this.players.every((p) => p.state === 'bin' || hyp(p.x - tx, p.y - ty) > CAT.room)) [x, y] = [tx, ty];
        }
        if (x === undefined) return false;
      }
      this.items = this.items.filter((it) => it.type !== 'chocochita');
      this.items.push({ type: 'chocochita', x, y, z: 0, t: 0, blind: 1 + Math.floor(rand(3)) });
      this.puff('dust', x, y, 0, 6, this.venue.dust);
      this.say('Zzz', x, y, 50, FS.ITEMS.chocochita.color, 26);
      return true;
    }

    // True when she is gone.
    stepCat(it, dt) {
      if (it.up) it.up += dt;
      if (it.up ? it.up > CAT.up : it.t > 18) {
        this.puff('dust', it.x, it.y, 10, 6, '#ffffff');
        return true;
      }
      if (it.up || it.t < CAT.settle) return false;
      const p = this.players.find((o) => o.role !== 'gk' && o.z <= 4 && o.frozen <= 0 && (o.state === 'free' || o.state === 'kick' || o.state === 'slide') && hyp(o.x - it.x, o.y - it.y) < CAT.r);
      if (p) this.wakeCat(it, p);
      return false;
    }

    // Somebody has stepped on her. While a shot is flying or a star is in the middle of
    // a special she sleeps on: the ball cannot change hands then.
    wakeCat(it, p) {
      const b = this.ball;
      const o = b.owner;
      const them = 1 - p.team;
      const theirs = o ? o.team === them : this.carried(them) || (b.shot && b.lastTeam === them) || (!!b.passTo && b.passTo.team === them && this.passFor(b.passTo));
      let to = null;
      if (!theirs) {
        if (o ? o.eff.star > 0 || o.trick === TRICK.SPECIAL : b.shot || b.fire || b.sure === b.kickId || (this.stars && this.isSpecial())) return false;
        for (const q of this.players) {
          if (q.team !== them || q.role === 'gk' || q.state === 'bin' || q.state === 'down' || q.frozen > 0) continue;
          if (!to || hyp(q.x - b.x, q.y - b.y) < hyp(to.x - b.x, to.y - b.y)) to = q;
        }
        if (!to) return false;
      }
      it.up = 0.001;
      it.dir = p.x < it.x ? -1 : 1;
      p.dizzy = Math.max(p.dizzy, CAT.daze);
      p.charging = false;
      p.noBallT = Math.max(p.noBallT, CAT.daze);
      if (to) {
        const x = clamp(b.x, 5, W - 5);
        const y = clamp(b.y, 5, H - 5);
        if (o) {
          o.charging = false;
          o.trick = 0;
          o.noBallT = Math.max(o.noBallT, 0.6);
        }
        b.curve = null;
        b.lob = -1;
        b.kickId++;
        this.give(to);
        if (b.owner === to) {
          b.rollLen = b.rollT = CAT.roll;
          b.rollX = x - to.x;
          b.rollY = y - to.y;
        }
      }
      const def = FS.ITEMS.chocochita;
      this.banner = { txt: def.icon + ' HAIRBALL! · ' + this.teams[them].def.name + ' GET THE BALL', color: def.color, t: 0, dur: 2.4, team: them };
      this.say('HACK! HACK!', it.x, it.y, 74, def.color, 34);
      this.puff('dust', p.x, p.y, 30, 9, '#7d7a78');
      FS.Audio.sfx('hairball');
      return true;
    }

    // The computer's players let a sleeping cat lie: they go around her. Only one in each
    // team that is all computer has not seen her (blind: his place in the team).
    aroundCat(p) {
      const it = this.items.find((q) => q.type === 'chocochita' && !q.up);
      if (!it || (!p.ix && !p.iy)) return;
      if (this.teams[p.team].human === null && p.slot === SLOTS[it.blind]) return;
      const dx = it.x - p.x;
      const dy = it.y - p.y;
      const d = hyp(dx, dy);
      if (d > CAT.berth || d < 1 || p.ix * dx + p.iy * dy <= 0) return;
      const l = hyp(p.ix, p.iy);
      const side = p.ix * dy - p.iy * dx > 0 ? 1 : -1; // past her on the side he is on already
      p.ix = (l * (dy * side - dx * 0.3)) / (d * 1.044);
      p.iy = (l * (-dx * side - dy * 0.3)) / (d * 1.044);
    }

    // What pulls the ball down right now.
    ballG() {
      return this.ball.beach > 0 ? this.gB * BEACH.g : this.gB;
    }

    // A fireball or a star's special is too much for a beach ball.
    burst() {
      const b = this.ball;
      if (b.beach <= 0) return;
      b.beach = 0;
      this.say('POP!', b.x, b.y, b.z + 40, '#ffd60a', 36);
      this.puff('confetti', b.x, b.y, 30, 16, '#ff5a9d');
      FS.Audio.sfx('bounce');
    }

    // Banana skins: who drops one, and who steps on one.
    stepPeels(dt) {
      for (const p of this.players) {
        if (p.eff.banana <= 0 || p.state === 'bin') continue;
        const was = p.eff.banana;
        p.eff.banana -= dt;
        if (PEEL.drops.some((t) => was > t && p.eff.banana <= t)) this.peels.push({ x: clamp(p.x - p.faceX * 18, 10, W - 10), y: clamp(p.y - p.faceY * 14, 10, H - 10), team: p.team, t: 0 });
      }
      for (let i = this.peels.length - 1; i >= 0; i--) {
        const q = this.peels[i];
        q.t += dt;
        const o = this.players.find((p) => p.team !== q.team && p.role !== 'gk' && p.z <= 4 && p.frozen <= 0 && (p.state === 'free' || p.state === 'kick' || p.state === 'slide') && hyp(p.x - q.x, p.y - q.y) < PEEL.r);
        if (o) {
          if (o.eff.giant <= 0 && this.knock(o, PEEL.slip, o.vx * 0.9, o.vy * 0.9)) this.say('SLIP!', o.x, o.y, 90, '#ffe135', 34);
          FS.Audio.sfx('whoosh');
        }
        if (o || q.t > PEEL.life) this.peels.splice(i, 1);
      }
    }

    // ------------------------------------------------------------ Kenta
    // Does he have the ball in his mouth (for team t)?
    carried(t) {
      const d = this.dog;
      return !!d && d.mood === 'carry' && (t === undefined || d.team === t);
    }

    // There is only one Kenta. Called while he is out, he changes sides, ball and all.
    callDog(p) {
      const b = this.ball;
      if (!this.dog) {
        this.dog = { x: clamp(p.x - p.faceX * 28, 10, W - 10), y: clamp(p.y + 8, 10, H - 10), z: 0, vx: 0, vy: 0, dir: p.dir, team: p.team, by: p, mood: 'fetch', t: 0, wait: 0.2 };
      } else {
        const d = this.dog;
        Object.assign(d, { team: p.team, by: p, t: 0, wait: 0 });
        if (d.mood === 'carry') {
          b.lastTeam = p.team;
          b.lastKicker = p;
        } else d.mood = 'fetch';
      }
      this.say('WOOF!', this.dog.x, this.dog.y, 70, '#f2cf8a', 34);
      FS.Audio.sfx('bark');
    }

    // Who he brings it to: whoever called him, else the nearest team-mate on his feet.
    dogMate(d) {
      const fit = (p) => p.team === d.team && p.role !== 'gk' && p.state !== 'bin' && p.state !== 'down' && p.frozen <= 0;
      if (fit(d.by) && !(d.mood === 'carry' && d.t > DOG.patient)) return d.by;
      let best = null;
      for (const p of this.players) if (fit(p) && (!best || hyp(p.x - d.x, p.y - d.y) < hyp(best.x - d.x, best.y - d.y))) best = p;
      return best;
    }

    // Is the ball his own team's business right now: at their feet, a pass or a shot of theirs?
    dogLeaves(d) {
      const b = this.ball;
      if (b.owner) return b.owner.team === d.team;
      return (b.shot && b.lastTeam === d.team) || (!!b.passTo && b.passTo.team === d.team && this.passFor(b.passTo));
    }

    // Could he take the ball where he is? A keeper's ball he leaves alone, a skill
    // move beats him, and the hardest shots go past.
    dogTakes(d) {
      const b = this.ball;
      const o = b.owner;
      if (d.wait > 0 || hyp(b.x - d.x, b.y - d.y) > DOG.grab || this.dogLeaves(d)) return false;
      if (this.guard && this.guard.k.team !== d.team && this.guarded(b)) return false;
      if (o) {
        if (o.role === 'gk' || o.z > 40) return false;
        if (o.eff.star <= 0 && (!o.trick || o.trick === TRICK.FLIP)) return true;
        d.wait = DOG.again;
        return false;
      }
      return b.z < DOG.jump && !b.fire && b.sure !== b.kickId && !(this.stars && this.isSpecial()) && hyp(b.vx, b.vy) < DOG.hot;
    }

    dogGrab(d) {
      const b = this.ball;
      const o = b.owner;
      this.burst(); // teeth
      if (o) {
        o.noBallT = 0.5;
        o.charging = false;
        this.stats[d.team].steals++;
        this.credit(d.by, 'steal');
      }
      b.owner = null; b.passTo = null; b.passAt = -9; b.shot = false; b.fire = false; b.curve = null;
      b.special = -1; b.sure = -1; b.lob = -1; b.mega = 0; b.rollT = 0; b.kickId++;
      b.lastTeam = d.team; b.lastKicker = d.by;
      d.mood = 'carry';
      d.t = 0;
      this.say('WOOF!', d.x, d.y, 70, '#f2cf8a', 34);
      this.puff('dust', d.x, d.y, 0, 5, this.venue.dust);
      FS.Audio.sfx('bark');
    }

    stepDog(dt) {
      const d = this.dog;
      const b = this.ball;
      const on = this.phase === 'play';
      d.t += dt;
      if (d.wait > 0) d.wait -= dt;
      let tx = d.x;
      let ty = d.y;
      let sp = DOG.run;
      if (on && d.mood === 'fetch') {
        if (d.t > DOG.time) d.mood = 'leave';
        else if (this.dogTakes(d)) this.dogGrab(d);
      }
      if (on && d.mood === 'fetch') {
        const k = this.guard && this.guard.k.team !== d.team ? this.guard.k : null;
        if (this.dogLeaves(d)) {
          // Nothing to fetch: he trots along behind whoever called him.
          const p = this.dogMate(d);
          if (p) {
            tx = p.x - p.dir * 50;
            ty = p.y + 26;
          }
        } else if (k) {
          // Their keeper has it: he waits outside his space.
          const l = hyp(d.x - k.x, d.y - k.y) || 1;
          const far = KEEPER.zone + 30;
          tx = k.x + ((d.x - k.x) / l) * far;
          ty = k.y + ((d.y - k.y) / l) * far;
        } else {
          const lead = Math.min(0.3, hyp(b.x - d.x, b.y - d.y) / 600);
          tx = b.x + b.vx * lead;
          ty = b.y + b.vy * lead;
        }
      } else if (on && d.mood === 'carry') {
        sp = DOG.carry;
        const p = this.dogMate(d);
        if (d.t > DOG.most) {
          // Nobody will take it off him: he puts it down.
          d.mood = 'leave';
          b.vx = b.vy = b.vz = 0;
        } else if (p && p.state === 'free' && p.z < 30 && hyp(p.x - d.x, p.y - d.y) < DOG.hand) {
          d.mood = 'sit';
          d.t = 0;
          this.give(p);
          if (b.owner === p) {
            // From his mouth to the player's feet.
            b.rollT = PASS.roll;
            b.rollX = b.x - p.x;
            b.rollY = b.y - p.y;
          }
          this.say('GOOD DOG!', d.x, d.y, 76, '#ffffff', 30);
        } else if (p) {
          tx = p.x + p.vx * 0.12;
          ty = p.y + p.vy * 0.12;
        }
      } else if (d.mood === 'sit') {
        if (d.t > DOG.sit) d.mood = 'leave';
      } else if (d.mood === 'leave') {
        ty = d.y < H / 2 ? -40 : H + 40;
        tx = d.x + d.dir * 60;
        if (d.y < 6 || d.y > H - 6) {
          this.puff('dust', d.x, d.y, 0, 8, this.venue.dust);
          this.dog = null;
          return;
        }
      }
      const dx = tx - d.x;
      const dy = ty - d.y;
      const l = hyp(dx, dy) || 1;
      sp *= Math.min(1, l / 30);
      const k = 1 - Math.exp(-DOG.turn * dt);
      d.vx += ((dx / l) * sp - d.vx) * k;
      d.vy += ((dy / l) * sp * 0.9 - d.vy) * k;
      d.x = clamp(d.x + d.vx * dt, 10, W - 10);
      d.y = clamp(d.y + d.vy * dt, 5, H - 5);
      if (Math.abs(d.vx) > 30) d.dir = d.vx > 0 ? 1 : -1;
    }

    applyItem(type, p) {
      this.credit(p, 'item', type);
      const def = FS.ITEMS[type];
      const b = this.ball;
      this.banner = { txt: def.icon + ' ' + def.name + ' · ' + p.name, color: def.color, t: 0, dur: 2.4, team: p.team };
      this.puff('spark', p.x, p.y, 40, 14, def.color);
      FS.Audio.sfx('item');
      switch (type) {
        case 'fuego': p.eff.fuego = FIRE.hold; break;
        case 'turbo': p.eff.turbo = 8; break;
        case 'giant': p.eff.giant = 8; break;
        case 'fist': p.eff.fist = 20; break;
        case 'gol': this.bigGoal[1 - p.team] = 10; break;
        case 'shield': p.eff.shield = SHIELD.time; break;
        case 'banana': p.eff.banana = PEEL.time; break;
        case 'kenta': this.callDog(p); break;
        case 'chocochita': { // handed out in practice: she lies down in front of him
          const ahead = (p.x + p.dir * 120 > 60 && p.x + p.dir * 120 < W - 60 ? 120 : -120) * p.dir;
          this.napCat(p.x + ahead, clamp(p.y, 20, H - 20));
          break;
        }
        case 'playa':
          b.beach = BEACH.time;
          b.chicken = 0;
          b.fire = false;
          break;
        case 'gallina':
          b.chicken = 8;
          b.beach = 0;
          FS.Audio.sfx('cluck');
          break;
        case 'hielo':
          for (const o of this.players) {
            if (o.team === p.team || o.state === 'bin') continue;
            o.frozen = o.role === 'gk' ? 2.2 : 3;
            o.charging = false;
            if (o.state !== 'down') o.state = 'free';
            this.puff('spark', o.x, o.y, 40, 6, '#bff0ff');
          }
          FS.Audio.sfx('freeze');
          break;
      }
    }

    // ------------------------------------------------------------ sin bin
    bin(p, secs) {
      if (this.mvs) FS.Moves.drop(this, p);
      const b = this.ball;
      if (b.owner === p) b.owner = null;
      p.state = 'bin'; p.binT = secs; p.binMax = secs; p.hurt = 0; p.injured = false; p.scared = 0;
      p.charging = false; p.frozen = 0; p.vx = p.vy = p.vz = 0; p.z = 0;
      for (const s of this.seats) {
        if (s.ctrl !== p) continue;
        s.callT = 0;
        if (s.away) s.ctrl = null;
        else this.pickCtrl(s, p);
      }
    }

    unbin(p) {
      p.state = 'free';
      p.x = W / 2 + (p.team === 0 ? -70 : 70);
      p.y = H - 14;
      p.z = 60; p.vz = 240; p.vy = -140; p.vx = 0;
      p.noBallT = 0.3;
      this.say(p.name + ' IS BACK!', p.x, p.y, 110, this.teams[p.team].def.c1, 26);
      this.puff('dust', p.x, p.y, 0, 6, this.venue.dust);
      FS.Audio.sfx('jump');
    }

    // ------------------------------------------------------------ fights
    startFight(a, d) {
      if (this.fight) return;
      const b = this.ball;
      if (b.owner === a || b.owner === d) {
        b.owner = null;
        b.vx = rand(-80, 80); b.vy = rand(-80, 80); b.vz = 200;
      }
      let bar = 0.52; // the puncher gets a small head start
      if (a.eff.fist > 0) {
        bar += 0.3;
        a.eff.fist = 0;
      }
      if (d.eff.fist > 0) {
        bar -= 0.3;
        d.eff.fist = 0;
      }
      if (a.eff.giant > 0) bar += 0.15;
      bar += (a.perk.brawn || 0) - (d.perk.brawn || 0);
      for (const p of [a, d]) {
        p.vx = p.vy = 0;
        p.charging = false;
        p.state = 'free';
      }
      a.dir = d.x >= a.x ? 1 : -1;
      d.dir = -a.dir;
      // Who taps for each fighter, settled now: his own person, else the nearest
      // one on the team, else the computer (null).
      const seats = [a, d].map((p) => {
        const s = this.seatOf(p) || this.nearestSeat(p.team, p, false);
        return s ? s.i : null;
      });
      this.fight = { kind: this.fightStyle, a, d, seats, who: seats, t: 0, phase: 'intro', bar: clamp(bar, 0.1, 0.9), winner: null, loser: null, red: false, binned: true, pops: [], redo: 0 };
      this.fightCount++;
      this.flash = 1;
      this.shake = 12;
      this.excite = 1;
      this.say(pick(POW), (a.x + d.x) / 2, (a.y + d.y) / 2, 80, '#ffe94a', 40);
      FS.Audio.sfx('punch');
      FS.Audio.sfx('bell');
    }

    updateFight(dt) {
      const f = this.fight;
      f.t += dt;
      for (let i = f.pops.length - 1; i >= 0; i--) {
        f.pops[i].t += dt;
        if (f.pops[i].t > 0.55) f.pops.splice(i, 1);
      }
      if (f.phase === 'intro') {
        if (f.t > DUEL.intro) {
          f.phase = 'duel';
          f.t = 0;
          this.duelRound(0);
        }
        return;
      }
      if (f.phase === 'duel') {
        this.updateDuel(dt);
        return;
      }
      if (f.t > DUEL.outro) {
        const w = f.winner;
        const l = f.loser;
        if (f.binned) this.bin(l, BIN_TIME);
        else this.knock(l, 2.5, 0, 0, true);
        w.cdPunch = 1.5;
        if (f.red) {
          w.yellow = 0;
          this.bin(w, RED_TIME);
        } else if (w.yellow >= 2) {
          w.yellow = 1;
        }
        this.fight = null;
        this.fixCtrl();
      }
    }

    // The bar has settled it: winner, loser, cards.
    decideFight() {
      const f = this.fight;
      f.winner = f.bar >= 0.5 ? f.a : f.d;
      f.loser = f.winner === f.a ? f.d : f.a;
      const w = f.winner;
      this.stats[w.team].fights++;
      this.credit(w, 'fight', f.loser);
      this.fill(w.team, 'fight');
      // A headbutt special (sly) goes unseen: no card if he wins.
      f.free = !!f.sly && w === f.a;
      if (!f.free) {
        this.stats[w.team].yellow++;
        w.yellow++;
      }
      // The bench holds two a side, so a team always keeps an outfield player.
      f.binned = this.benchCount(f.loser.team) < 2;
      f.red = !f.free && w.yellow >= 2 && this.benchCount(w.team) + (f.binned && f.loser.team === w.team ? 1 : 0) < 2;
      if (this.prac) {
        // Practice: nobody sits out, so the next fight can start straight away.
        f.binned = false;
        f.red = false;
        w.yellow = Math.min(w.yellow, 1);
      }
      if (f.red) this.stats[w.team].red++;
      if (!f.free) this.credit(w, 'card', { red: f.red });
      f.phase = 'outro';
      f.t = 0;
      this.shake = 14;
      FS.Audio.sfx('ko');
      if (!f.free) FS.Audio.sfx('card');
    }

    // ---- the duel: up to three exchanges. A marker sweeps along a bar and each
    // side gets one tap; the closer to the gold, the harder the hit. With the
    // 'moves' style the tap also picks punch, block or dodge.
    duelRound(n) {
      const f = this.fight;
      f.seats = f.who.map((k) => (k === null || this.seats[k].away ? null : k)); // back from a short absence: he fights on
      f.round = n;
      f.id = ++this.duelIds; // online, a tap says which exchange it is for
      f.rt = -DUEL.ready; // seconds into the sweep
      f.sweep = DUEL.sweep[n];
      // Rounded, so both devices online judge with exactly the same numbers.
      f.mid = r4(f.sweep * rand(DUEL.mid[0], DUEL.mid[1])); // never in the same place
      f.green = r4(DUEL.green[n] * (this.wideZones ? DUEL.wide : 1));
      f.gold = r4(DUEL.gold[n] * (this.wideZones ? DUEL.wide : 1));
      f.res = null;
      f.sides = [f.a, f.d].map((p, i) => {
        const s = { at: null, move: null, grade: 0, off: 0, out: false, plan: null, pick: null };
        if (f.seats[i] === null) this.duelPlan(s, p);
        return s;
      });
    }

    // When the computer will tap for this fighter, and with what. It also covers
    // for a person who has gone away, at the normal level.
    duelPlan(s, p) {
      const f = this.fight;
      const D = this.teams[p.team].human === null ? this.diff : DIFF.normal;
      const aim = this.attract ? DIFF.normal.aim : D.aim;
      s.plan = r4(clamp(f.mid + gauss() * aim, 0.04, f.sweep)); // judged as it is sent
      if (f.kind === 'moves') s.pick = Math.random() < D.habit ? favMove(p) : pick(MOVES);
    }

    updateDuel(dt) {
      const f = this.fight;
      if (f.res) {
        f.res.t += dt;
        if (f.res.t < DUEL.reveal) return;
        if (f.round >= DUEL.sweep.length - 1 || f.bar <= 0.03 || f.bar >= 0.97) this.decideFight();
        else this.duelRound(f.round + 1);
        return;
      }
      f.sides.forEach((s, i) => {
        if (s.at !== null || s.out) return;
        const seat = f.seats[i] === null ? null : this.seats[f.seats[i]];
        if (!seat) {
          if (s.plan === null) this.duelPlan(s, i ? f.d : f.a); // he left in the middle of it
          if (f.rt >= s.plan) this.duelTap(s, s.plan, s.pick);
          return;
        }
        if (this.isRemote(seat)) return; // their device says when they tapped: netTap
        if (f.rt > f.sweep + DUEL.late) {
          s.out = true;
          return;
        }
        const inp = seat.inp;
        if (!(inp.shootP || inp.passP || inp.punchP || inp.jumpP)) return;
        const raw = f.rt + (inp.lead || 0);
        if (raw < 0) return; // before the marker moves: no harm done
        const dev = FS.Input.p.indexOf(inp); // the tap timing is learned per local device
        if (dev >= 0) FS.Input.learnTap(dev, raw - f.mid);
        this.duelTap(s, r4(Math.max(0, raw - (dev >= 0 ? FS.Input.tapFix(dev) : 0))), moveOf(inp));
      });
      f.rt += dt;
      const end = f.sweep + DUEL.late;
      if (f.sides.every((s) => s.at !== null || s.out)) this.duelResolve();
      else if (f.rt > end + (this.net ? DUEL.wait : 0.05)) {
        // Online the other device always answers, even with "no tap". If that never
        // comes, play the exchange again once, then let it count as a miss.
        if (this.net && !f.redo++) this.duelRound(f.round);
        else this.duelResolve();
      }
    }

    // Paused or waiting for the connection in the middle of an exchange: that
    // exchange starts over, so nobody gets a long look at the marker.
    duelRestart() {
      const f = this.fight;
      if (f && f.phase === 'duel' && !f.res && f.rt > -DUEL.ready) this.duelRound(f.round);
      if (this.magic) this.magicRestart();
    }

    // Online host: a remote seat's device says when they tapped, on its own
    // clock (null: they never did). Anything old, repeated or odd is ignored.
    netTap(seat, id, at, move) {
      if (this.magic) {
        this.magicNet(seat, id, at);
        return;
      }
      const f = this.fight;
      if (!f || f.phase !== 'duel' || f.res || id !== f.id) return;
      const i = Number.isInteger(seat) ? f.seats.indexOf(seat) : -1;
      if (i < 0 || !this.isRemote(this.seats[seat])) return;
      const s = f.sides[i];
      if (s.at !== null || s.out) return;
      if (typeof at !== 'number' || !(at >= 0 && at <= f.sweep + DUEL.late + 0.15)) s.out = true;
      else this.duelTap(s, at, MOVES.includes(move) ? move : 'punch');
    }

    duelTap(s, at, move) {
      const f = this.fight;
      s.at = at;
      s.off = at - f.mid;
      s.grade = duelGrade(f, s.off);
      if (f.kind === 'moves') s.move = move;
      FS.Audio.sfx('whoosh');
    }

    duelResolve() {
      const f = this.fight;
      const [A, D] = f.sides;
      const w = duelJudge(A, D, f.kind);
      const r = (f.res = { t: 0, side: w.side, why: w.why, ko: w.ko });
      if (r.side < 0) {
        FS.Audio.sfx('whoosh');
        return;
      }
      const sgn = r.side === 0 ? 1 : -1;
      f.bar = r.ko ? (r.side === 0 ? 1 : 0) : clamp(f.bar + sgn * w.push, 0, 1);
      const gold = f.sides[r.side].grade === 2;
      f.pops.push({ x: r.side === 0 ? 740 : 540, y: 300, txt: pick(POW), t: 0, rot: rand(-0.3, 0.3), c: gold ? '#ffe94a' : '#ffffff' });
      this.shake = Math.max(this.shake, gold ? 14 : 7);
      if (gold) this.flash = Math.max(this.flash, 0.4);
      FS.Audio.sfx('punch');
    }
  }

  Match.DUEL = DUEL;
  Match.KEEPER = KEEPER;
  Match.REPLAY = REPLAY;
  Match.HALF = HALF;
  Match.BEATS = BEATS;
  Match.favMove = favMove;
  Match.duelJudge = duelJudge;
  Match.duelGrade = duelGrade;
  Match.moveOf = moveOf;
  Match.BIN_TIME = BIN_TIME;
  Match.RED_TIME = RED_TIME;
  Match.PUNCH_TIME = PUNCH_TIME;
  Match.SHOT = SHOT;
  Match.DOG = DOG;
  Match.TRICK = TRICK;
  Match.TRICK_TIME = TRICK_TIME;
  FS.Match = Match;
  FS.DIFF = DIFF;
})();
