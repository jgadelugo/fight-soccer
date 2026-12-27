'use strict';
// Fight Soccer — Rookie careers: what each special move did in one match. It only
// listens, like js/tally.js, on top of it. docs/legends/powers-interface.md
//
// FOR THE MOVE FILES. Everything a shared piece does (K.release, K.shot, K.knock,
// K.win, mvNote 'good') is heard already. These are the only facts the feats cannot
// see for themselves. Send them with m.mvNote(p, name), p being the star:
//   'feat:skill'  his move counts as a skill move (A Rainha: then score with a chip)
//   'feat:air'    he meets this ball in the air; send it before the shot (El Bicho)
//   'feat:first'  his move strikes a team-mate's pass first time; before the shot
//                 (Josedelu, O Rei)
//   'feat:zap'    one opponent zapped by his lightning shot, once a man, and only
//                 when not knocked with K.knock (Migueldinho: 2 with one shot)
//   'feat:magic'  both timing windows right in one move (Magic Juan)
//   'feat:fight'  his move won him a fight that the match did not count (Zizou)
(function () {
  const FS = window.FS;
  const T = (FS.MoveTrack = {});
  const AFTER = 5; // seconds after a move that still count as its doing

  T.watch = function (m) {
    const all = m.players;
    const at = (p) => all.indexOf(p);
    const lines = all.map((p) => {
      const key = p.look.legend ? 'captain' : p.look.id;
      return { team: p.team, key, id: p.mv ? p.mv.id : FS.MoveList.first(key), evo: p.mv ? p.mv.evo : null, uses: 0, good: 0, goals: 0, assists: 0, saves: 0, wins: 0, target: 0, recoveries: 0, feat: 0, tags: [] };
    });
    // What is not on the lines: when he last used it and what has come of it so far.
    const state = all.map(() => ({ used: -99, until: -99, good: false, feat: false, sent: [], pass: -1, shot: -1, fed: null, got: null, volley: -1, first: -1, air: -1, save: -99, skill: -99, fight: -99, beaten: [], ahead: [], run: false, ran: -1, zaps: 0, zapKick: -1 }));
    let shot = null; // the latest shot: who, and which kick
    let counted = -1; // the kick already counted as on target
    let bounced = -1; // the kick that came off a side wall
    let held = null; // a low save waiting to see if the keeper keeps it
    let armed = -1; // a capitano who has just won it with a tackle
    let owner = null;
    let kicker = null;
    let before = null; // who kicked it before the one who kicked it last
    let vy = 0;
    const over = () => !!m.pens || !!m.done || m.phase === 'fulltime';
    const live = (i) => m.time <= state[i].until;
    const is = (i, key) => lines[i].key === key;
    const late = () => m.golden || m.clock <= 30;

    // The first moves that do their job at once leave no eff.star behind to tell by:
    // THE WALL, JUNGLE ROAR, NIGHTMARE and HEADBUTT. Each is looked for on its own.
    const first = (i, k) => !all[i].sig.mv && all[i].sig.k === k;
    const lately = (i, secs) => m.time - state[i].used <= secs;
    function use(i) {
      const s = state[i];
      lines[i].uses++;
      s.used = m.time;
      s.until = m.time + (all[i].sig.time || 0) + AFTER;
      s.good = s.feat = false;
      s.sent = [];
    }
    function good(i) {
      const s = state[i];
      if (s.good || !lines[i].uses) return;
      s.good = true;
      lines[i].good++;
    }
    const feat = (i) => lines[i].feat++;
    const tag = (i, what) => {
      if (lines[i].tags.includes(what)) return;
      lines[i].tags.push(what);
      feat(i);
    };
    // Once for each time he used his move.
    const once = (i) => {
      if (state[i].feat) return;
      state[i].feat = true;
      feat(i);
    };
    // The ball has come to him from a team-mate: was it the move's doing?
    function received(i, from) {
      const p = all[i];
      if (!from || from === p || from.team !== p.team) return;
      const j = at(from);
      const passed = state[j].pass === m.ball.kickId;
      state[i].fed = { from: j, move: passed || (!from.sig.mv && from.eff.star > 0) };
      state[i].got = { t: m.time };
      if (j === armed) {
        armed = -1;
        feat(j);
      }
    }
    function onTarget() {
      if (!shot || shot.kick !== m.ball.kickId || counted === shot.kick) return;
      counted = shot.kick;
      lines[shot.i].target++;
      if (state[shot.i].shot === shot.kick) good(shot.i); // his move's shot made the keeper work
    }
    // A goal or an assist within five seconds of the captain's special.
    function captain(i) {
      if (is(i, 'captain') && m.time - state[i].used <= AFTER) once(i);
    }
    function sent(i, o) {
      const s = state[i];
      good(i);
      const j = at(o);
      if (!s.sent.includes(j)) s.sent.push(j);
      // Two of them sent flying in one transformation.
      if (is(i, 'oscar') && all[i].eff.giant > 0 && s.sent.length >= 2) once(i);
    }
    // Two men zapped by the one shot.
    function zap(i) {
      const s = state[i];
      if (s.zapKick !== m.ball.kickId) {
        s.zapKick = m.ball.kickId;
        s.zaps = 0;
      }
      if (++s.zaps === 2) feat(i);
    }
    // He has shot: what kind of chance it was, for when it goes in.
    function shooting(i, q) {
      const s = state[i];
      const p = all[i];
      const kick = m.ball.kickId + (q.special ? 0 : 1); // an ordinary shot is told before it leaves
      const from = q.from || (m.ball.lastKicker === p ? before : m.ball.lastKicker);
      const passed = !!from && from !== p && from.team === p.team;
      const firstTime = passed && (q.strike || (s.got && m.time - s.got.t < 0.4) || (!s.got && m.ball.owner !== p));
      shot = { i, kick };
      if (s.first === -2 || firstTime) s.first = kick;
      if (s.first === kick || (passed && (q.strike || q.air))) s.volley = kick;
      if (s.air === -2 || q.air || p.z > 18) s.air = kick;
      s.ran = s.run ? kick : -1;
      s.run = false;
      for (let j = 0; j < all.length; j++) {
        if (all[j].team !== p.team || !is(j, 'zizou') || m.time - state[j].fight > AFTER) continue;
        state[j].fight = -99;
        feat(j);
      }
    }
    function scored(i, info) {
      const s = state[i];
      const p = all[i];
      const kick = m.ball.kickId;
      if (s.shot === kick || (info.star && live(i))) {
        lines[i].goals++;
        good(i);
        if (is(i, 'chipi')) tag(i, lines[i].id);
      }
      captain(i);
      // NIGHTMARE: his side scored while their keeper was still frozen.
      for (let j = 0; j < all.length; j++) {
        if (all[j].team === p.team && first(j, 'spook') && lately(j, 3)) good(j);
      }
      if (is(i, 'bala') && bounced === kick) feat(i);
      if (is(i, 'rei') && s.volley === kick) feat(i);
      if (is(i, 'josedelu') && s.first === kick) feat(i);
      if (is(i, 'bicho') && s.air === kick) feat(i);
      if (is(i, 'kyky') && s.ran === kick) feat(i);
      if (is(i, 'pulga') && s.beaten.length >= 2) feat(i);
      if (is(i, 'rainha') && m.ball.lob === kick && m.time - s.skill <= AFTER) feat(i);
      for (let j = 0; j < all.length; j++) {
        if (j !== i && all[j].team === p.team && is(j, 'juancho') && m.time - state[j].used <= AFTER) once(j);
      }
    }
    function assisted(a, i) {
      const s = state[i];
      captain(a);
      if (is(a, 'dinho')) tag(a, 'to:' + lines[i].key);
      if (!s.fed || s.fed.from !== a || !s.fed.move) return;
      lines[a].assists++;
      good(a);
      if (lines[a].id === 'becks.corner' || lines[a].id === 'diez.switch') feat(a);
      if (is(a, 'chipi')) tag(a, lines[a].id);
    }

    const credit = m.credit;
    m.credit = function (p, what, info) {
      const i = p ? at(p) : -1;
      if (i < 0 || over()) return credit.call(this, p, what, info);
      const line = lines[i];
      const s = state[i];
      const goals = m.tally ? m.tally.goals.length : 0;
      if (what === 'special') use(i);
      else if (what === 'touch') {
        if (m.phase === 'play') received(i, info);
      } else if (what === 'shot') {
        const q = info || {};
        received(i, q.from);
        shooting(i, q);
      } else if (what === 'skill') s.skill = m.time;
      else if (what === 'fight') {
        s.fight = m.time;
        if (first(i, 'headbutt') && lately(i, 8)) good(i);
      }
      else if (what === 'save') {
        onTarget();
        if (p.eff.star > 0) {
          line.saves++;
          good(i);
        }
        if (is(i, 'arana') && m.ball.z < 45) held = { i, kick: m.ball.kickId };
        if (is(i, 'dibu')) {
          if (m.time - s.save <= 6) {
            s.save = -99;
            feat(i);
          } else s.save = m.time;
        }
      } else if (what === 'steal' || what === 'block') {
        line.recoveries++;
        if ((!p.sig.mv && p.eff.star > 0) || (what === 'steal' && first(i, 'wall') && lately(i, 2))) {
          line.wins++;
          good(i);
        }
        if (is(i, 'capitano') && what === 'steal' && (p.state === 'slide' || (m.mvs || []).some((e) => e.k === 'charge' && e.pi === i))) armed = i;
        if (is(i, 'tarzan') && what === 'block' && late() && shot && all[shot.i].team !== p.team && m.ball.kickId === shot.kick) feat(i);
        if (line.id === 'caroloca.rewind' && m.time - s.used <= 6) once(i);
      } else if (what === 'hurt') {
        const j = info ? at(info) : -1;
        if (j >= 0 && live(j)) good(j);
      }
      credit.call(this, p, what, info);
      if (what !== 'goal' || !info || info.own) return;
      onTarget();
      scored(i, info);
      const g = m.tally && m.tally.goals.length > goals ? m.tally.goals[goals] : null;
      if (!g || !g.assist) return;
      const a = lines.findIndex((q) => q.team === info.team && q.key === g.assist);
      if (a >= 0) assisted(a, i);
    };

    m.mvNote = function (p, what, x) {
      const i = at(p);
      if (i < 0 || over()) return;
      const s = state[i];
      if (what === 'pass') s.pass = x.kick;
      else if (what === 'shot') s.shot = x.kick;
      else if (what === 'good') good(i);
      else if (what === 'win') {
        lines[i].wins++;
        good(i);
      } else if (what === 'hit') {
        sent(i, x);
        if (is(i, 'migue') && m.ball.shot && m.ball.lastKicker === p) zap(i);
      } else if (what === 'banked' && is(i, 'loco')) feat(i);
      else if (what === 'feat:skill') s.skill = m.time;
      else if (what === 'feat:air') s.air = -2;
      else if (what === 'feat:first') s.first = -2;
      else if (what === 'feat:zap') zap(i);
      else if (what === 'feat:magic' && is(i, 'magic')) feat(i);
      else if (what === 'feat:fight') s.fight = m.time;
    };

    // What is only seen by watching the ball and the players every step.
    const stepBall = m.stepBall;
    m.stepBall = function (dt) {
      const b = m.ball;
      vy = b.vy;
      stepBall.call(this, dt);
      if (over() || m.phase !== 'play') return;
      if (b.shot && !b.owner && vy * b.vy < 0 && (b.y < 40 || b.y > FS.PITCH.h - 40)) bounced = b.kickId;
      if (b.lastKicker !== kicker) {
        before = kicker;
        kicker = b.lastKicker;
      }
      if (held && (b.kickId !== held.kick || (b.owner && b.owner !== all[held.i]))) held = null;
      if (held && b.owner === all[held.i]) {
        feat(held.i);
        held = null;
      }
      const o = b.owner;
      if (o && o !== owner) {
        if (armed >= 0 && o.team !== all[armed].team) armed = -1;
        const i = at(o);
        const s = state[i];
        const dir = o.team === 0 ? 1 : -1;
        const again = owner === o;
        owner = o;
        if (!again) {
          s.run = (o.x - FS.PITCH.w / 2) * dir < 0;
          s.beaten = [];
          s.ahead = all.filter((q) => q.team !== o.team && q.role !== 'gk' && (q.x - o.x) * dir > 0);
        }
      }
      if (o) {
        const s = state[at(o)];
        const dir = o.team === 0 ? 1 : -1;
        for (const q of s.ahead) if ((o.x - q.x) * dir > 20 && Math.hypot(o.x - q.x, o.y - q.y) < 130 && !s.beaten.includes(q)) s.beaten.push(q);
      }
    };

    // A knock out of the shooter late in the game.
    const knock = m.knock;
    m.knock = function (p, dur, x, y, sure) {
      const shooter = p.charging || p.trick === FS.Match.TRICK.SPECIAL || (m.ball.owner === p && Math.abs(p.x - m.goal(1 - p.team).x) < 420);
      const down = knock.call(this, p, dur, x, y, sure);
      // JUNGLE ROAR knocks them over in the very step he calls it.
      if (down && !over()) {
        const j = all.findIndex((q, i) => q.team !== p.team && first(i, 'roar') && lately(i, 0));
        if (j >= 0) good(j);
      }
      if (down && shooter && !over() && late()) {
        const j = all.findIndex((q, i) => q.team !== p.team && is(i, 'tarzan') && m.time - state[i].used <= 1.5);
        if (j >= 0) once(j);
      }
      return down;
    };
    // Keepers go off by themselves: that is their use.
    const keeper = m.keeperSignature;
    m.keeperSignature = function (p) {
      const was = p.cdSig;
      keeper.call(this, p);
      if (p.cdSig !== was && !over()) use(at(p));
    };
    // OSCARZILLA and TRUENO 21 knock people over without telling anyone.
    const zilla = m.stepZilla;
    m.stepZilla = function (p, dt) {
      const up = all.filter((o) => o.team !== p.team && o.state !== 'down');
      zilla.call(this, p, dt);
      if (!over()) for (const o of up) if (o.state === 'down') sent(at(p), o);
    };
    const mega = m.stepMega;
    m.stepMega = function (b, dt) {
      const by = b.lastKicker;
      const up = by ? all.filter((o) => o.team !== by.team && o.state !== 'down') : [];
      mega.call(this, b, dt);
      if (!over()) for (const o of up) if (o.state === 'down') zap(at(by));
    };
    // HOCUS POCUS with both taps right.
    const magicEnd = m.magicEnd;
    m.magicEnd = function () {
      const q = m.magic;
      magicEnd.call(this);
      if (!q || over()) return;
      // HOCUS POCUS takes longer than the few seconds a move has, so the shot is noted:
      // a goal or a save of it is the trick's.
      if (!q.p.sig.mv) state[at(q.p)].shot = m.ball.kickId;
      if (q.ag && q.pg) feat(at(q.p));
    };

    m.moveLines = lines;
  };

  // One line for each of the eight, the same every time it is asked.
  T.report = function (m) {
    return m && m.moveLines ? m.moveLines.map((q) => Object.assign({}, q, { tags: q.tags.slice().sort() })) : [];
  };
})();
