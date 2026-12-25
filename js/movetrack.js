'use strict';
// Fight Soccer — Rookie careers: what each special move did in one match. It only
// listens, like js/tally.js, on top of it. docs/legends/powers-interface.md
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
    const state = all.map(() => ({ used: -99, until: -99, good: false, feat: false, sent: [], pass: -1, shot: -1, fed: null }));
    let shot = null; // the latest shot: who, and which kick
    let counted = -1; // the kick already counted as on target
    const over = () => !!m.pens || !!m.done || m.phase === 'fulltime';
    const live = (i) => m.time <= state[i].until;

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
    // The ball has come to him from a team-mate: was it the move's doing?
    function received(i, from) {
      const p = all[i];
      if (!from || from === p || from.team !== p.team) return;
      const j = at(from);
      const passed = state[j].pass === m.ball.kickId;
      state[i].fed = { from: j, move: passed || (!from.sig.mv && from.eff.star > 0) };
    }
    function onTarget() {
      if (!shot || shot.kick !== m.ball.kickId || counted === shot.kick) return;
      counted = shot.kick;
      lines[shot.i].target++;
    }
    // A goal or an assist within five seconds of the captain's special.
    function captain(i) {
      const s = state[i];
      if (lines[i].key !== 'captain' || s.feat || m.time - s.used > AFTER) return;
      s.feat = true;
      feat(i);
    }
    function sent(i, o) {
      const s = state[i];
      good(i);
      const j = at(o);
      if (!s.sent.includes(j)) s.sent.push(j);
      const p = all[i];
      // Two of them sent flying in one transformation.
      if (lines[i].key === 'oscar' && p.eff.giant > 0 && s.sent.length >= 2 && !s.feat) {
        s.feat = true;
        feat(i);
      }
    }

    const credit = m.credit;
    m.credit = function (p, what, info) {
      const i = p ? at(p) : -1;
      if (i < 0 || over()) return credit.call(this, p, what, info);
      const line = lines[i];
      const goals = m.tally ? m.tally.goals.length : 0;
      if (what === 'special') use(i);
      else if (what === 'touch') {
        if (m.phase === 'play') received(i, info);
      } else if (what === 'shot') {
        const q = info || {};
        received(i, q.from);
        shot = { i, kick: m.ball.kickId + (q.special ? 0 : 1) };
      } else if (what === 'save') {
        onTarget();
        if (p.eff.star > 0) {
          line.saves++;
          good(i);
        }
      } else if (what === 'steal' || what === 'block') {
        line.recoveries++;
        if (!p.sig.mv && p.eff.star > 0) {
          line.wins++;
          good(i);
        }
      } else if (what === 'hurt') {
        const j = info ? at(info) : -1;
        if (j >= 0 && live(j)) good(j);
      }
      credit.call(this, p, what, info);
      if (what !== 'goal' || !info || info.own) return;
      onTarget();
      const s = state[i];
      if (s.shot === m.ball.kickId || (info.star && live(i))) {
        line.goals++;
        good(i);
      }
      captain(i);
      const g = m.tally && m.tally.goals.length > goals ? m.tally.goals[goals] : null;
      if (!g || !g.assist) return;
      const a = lines.findIndex((q) => q.team === info.team && q.key === g.assist);
      if (a < 0) return;
      captain(a);
      if (!s.fed || s.fed.from !== a || !s.fed.move) return;
      lines[a].assists++;
      good(a);
      if (lines[a].id === 'becks.corner') feat(a);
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
      } else if (what === 'hit') sent(i, x);
      else if (what === 'banked' && lines[i].key === 'loco') feat(i);
    };

    // Keepers go off by themselves: that is their use.
    const keeper = m.keeperSignature;
    m.keeperSignature = function (p) {
      const was = p.cdSig;
      keeper.call(this, p);
      if (p.cdSig !== was && !over()) use(at(p));
    };
    // OSCARZILLA knocks people over without telling anyone.
    const zilla = m.stepZilla;
    m.stepZilla = function (p, dt) {
      const up = all.filter((o) => o.team !== p.team && o.state !== 'down');
      zilla.call(this, p, dt);
      if (!over()) for (const o of up) if (o.state === 'down') sent(at(p), o);
    };

    m.moveLines = lines;
  };

  // One line for each of the eight, the same every time it is asked.
  T.report = function (m) {
    return m && m.moveLines ? m.moveLines.map((q) => Object.assign({}, q, { tags: q.tags.slice().sort() })) : [];
  };
})();
