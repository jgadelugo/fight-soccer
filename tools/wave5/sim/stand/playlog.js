'use strict';
// A stand-in for js/playlog.js, for check.js and for trying run.js without the real recorder. It keeps
// the counts, the result and the goals, and claims nothing else. A page script, like the real one.
(function () {
  const FS = window.FS;
  const T = (FS.PlayLog = {});
  T.watch = (m, meta) => {
    const zero = () => ({ shots: [0, 0], saves: [0, 0], goals: [0, 0], own: [0, 0], fights: [0, 0], yellow: [0, 0], red: [0, 0] });
    const counts = { credited: zero() };
    const c = counts.credited;
    const events = [];
    const part = () => Math.round((m.duration * 1000 * FS.Match.ET.part) / 2);
    const reg = () => Math.round(m.duration * 1000);
    const now = () => {
      if (!m.period) return Math.min(reg(), Math.max(0, Math.round((m.duration - m.clock) * 1000)));
      const before = reg() + (m.period - 1) * part();
      return before + Math.min(part(), Math.max(0, Math.round(part() - m.clock * 1000)));
    };
    const real = m.credit;
    m.credit = function (p, what, info) {
      if (p && !m.pens) {
        const s = p.team;
        if (what === 'shot') c.shots[s]++;
        else if (what === 'save') c.saves[s]++;
        else if (what === 'fight') c.fights[s]++;
        else if (what === 'card') {
          c.yellow[s]++;
          if (info && info.red) c.red[s]++;
        } else if (what === 'goal') c[info && info.own ? 'own' : 'goals'][s]++;
      }
      if (what === 'goal' && !m.pens) {
        const n = events.length;
        events.push({ id: 'g' + n, seq: n, type: 'goal', period: ['reg', 'et1', 'et2'][m.period], t: now(), side: info.team, slot: p ? p.slot : null, ownGoal: !!info.own, shotId: null });
      }
      return real.apply(this, arguments);
    };
    const record = (status) => {
      const over = !!m.done;
      const extra = m.ending === 'extra' && (m.period > 0);
      const periods = [{ period: 'reg', fromMs: 0, toMs: m.golden || extra || over || m.pens ? reg() : now() }];
      if (extra) {
        for (let i = 1; i <= Math.min(m.period, 2); i++) {
          const from = periods[i - 1].toMs;
          periods.push({ period: 'et' + i, fromMs: from, toMs: from + part() });
        }
      }
      if (m.golden) periods.push({ period: 'golden', fromMs: reg(), toMs: reg() + 1000 });
      const pens = m.pens ? m.pens.n.slice() : null;
      const ending = !over ? null : pens ? 'pens' : m.golden ? 'golden' : extra ? 'extra' : m.score[0] === m.score[1] ? 'draw' : 'regulation';
      const side = () => ({ control: 'cpu', humans: 0, cpus: 4, activeSlots: null });
      return {
        matchId: meta.matchId, build: meta.build, source: meta.source, authority: meta.authority, pairing: meta.pairing,
        setup: { mode: meta.mode, ruleset: m.ending, venue: m.venueKey, difficulty: m.diffKey, durationMs: reg(), sides: [side(), side()] },
        periods,
        result: { status: over ? 'completed' : status, ending, startScore: [0, 0], finalScore: m.score.slice(), winner: over && m.winner >= 0 ? m.winner : null, pens, liveMs: periods[periods.length - 1].toMs },
        coverage: { goals: m.golden ? 'partial' : 'complete', shots: 'absent', fights: 'absent', cards: 'absent', presence: 'absent', kicks: 'absent' },
        events: m.golden ? [] : events,
      };
    };
    return { counts, record, trouble: [], stop() {}, get over() { return !!m.done; } };
  };
})();
