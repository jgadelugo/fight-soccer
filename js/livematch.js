'use strict';
// Fight Soccer — Play Live: the same match of two crews on two devices. docs/legends/play-live.md
// The host runs it and the guest draws it, so both build it the same way, the host's crew
// first. Two players may be the same star with the same name: they are told apart by their
// place on the pitch and their team, never by id. No career, no storage, no net in here.
(function () {
  const FS = window.FS;
  const M = (FS.LiveMatch = {});
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const HOW = { humans: [0, 1], fight: 0, replay: true };
  const DUOS_MAX = 6; // three a side

  const build = (setup) => FS.CrewMatch.start({ you: setup.host, them: setup.guest, format: setup.format, venue: setup.venue, attempt: 'live' }, HOW);
  const keyOf = (p) => (p.look.legend ? 'captain' : p.look.id);

  // ---------------------------------------------------------------- one word for what is built
  // The same data in another order of keys is the same word.
  function canon(v) {
    if (!v || typeof v !== 'object') return JSON.stringify(v) || 'null';
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    const keys = Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== 'function');
    return '{' + keys.sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  }
  function fnv(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
    return h.toString(36);
  }
  // Everything this device works out from the two crews, as it would stand on the pitch.
  // The duos in their order: the snapshots name a duo by its place in the list.
  function onPitch(m) {
    return {
      teams: m.teams.map((t) => Object.assign({}, t.def, { players: null })),
      names: m.crewNames,
      players: m.players.map((p) => ({ team: p.team, role: p.role, name: p.name, num: p.num, perk: p.perk, sig: p.sig, mv: p.mv || null, look: p.look })),
      duos: m.chem ? m.chem.duos.map((d) => ({ team: d.team, id: d.id, key: d.key, tier: d.tier, a: m.players.indexOf(d.a), b: m.players.indexOf(d.b) })) : [],
    };
  }

  // The match is built and thrown away, so that a changed rule anywhere shows. Building
  // one rolls dice and touches three things everybody shares: all four are put back.
  M.print = function (setup) {
    if (!obj(setup)) return '';
    const random = Math.random;
    const legends = FS.legendStars;
    const solo = FS.Input.solo;
    const size = FS.PITCH.size;
    try {
      Math.random = () => 0.5;
      const m = build(setup);
      return m ? fnv(canon(onPitch(m))) : '';
    } catch (e) {
      return '';
    } finally {
      Math.random = random;
      FS.legendStars = legends;
      FS.Input.solo = solo;
      FS.setPitch(size);
    }
  };

  // ---------------------------------------------------------------- the match
  const seedsOk = (s) => Array.isArray(s) && s.length === 8 && s.every(Number.isFinite);

  // side: 0 the host, 1 the guest. The guest takes the host's seeds, so that both draw the
  // same idle poses.
  M.start = function (setup, side, seeds) {
    if (!obj(setup) || (side !== 0 && side !== 1) || (side === 1 && !seedsOk(seeds))) return null;
    const m = build(setup);
    if (!m) return null;
    m.live = true;
    m.net = { side, seat: side };
    FS.Input.solo = true; // one person at this screen, whichever keys they use
    if (side === 1) m.players.forEach((p, i) => (p.seed = seeds[i]));
    return m;
  };

  M.seeds = (m) => m.players.map((p) => p.seed);

  M.end = () => FS.CrewMatch.end();

  // ---------------------------------------------------------------- the result
  // Only the host's counters saw the match, so only the host can say what happened in it.
  M.pack = function (m) {
    if (!m || !m.live || !m.net || m.net.side !== 0) return null;
    const r = FS.CrewMatch.result(m);
    if (!r) return null;
    return copy({
      score: r.score,
      pens: r.pens,
      winner: r.winner,
      highlights: r.highlights,
      duos: ((r.chem && r.chem.duos) || []).filter((d) => d.fired > 0).map((d) => ({ team: d.team, id: d.id, n: d.fired })),
    });
  };

  // The kinds of line js/crewmatch.js writes, besides one for each duo.
  const LINES = ['pens', 'winner', 'hattrick', 'brace', 'special', 'saves', 'assists', 'tackles', 'clean'];
  const lineId = (id) => typeof id === 'string' && (LINES.includes(id) || (id.startsWith('duo-') && has(FS.Chemistry.DUOS, id.slice(4))));
  // Cut to what fits, never between the two halves of a character.
  const cut = (s, max) => Array.from(s.slice(0, max * 4)).slice(0, max).join('');
  const pair = (v) => (Array.isArray(v) && v.length === 2 && v.every((n) => int(n, 0, 999)) ? [v[0], v[1]] : null);
  const same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];

  function line(m, q) {
    if (!obj(q) || !lineId(q.id) || (q.team !== 0 && q.team !== 1) || typeof q.key !== 'string') return null;
    if (![q.icon, q.title, q.text].every((s) => typeof s === 'string')) return null;
    if (q.key && !m.players.some((p) => p.team === q.team && keyOf(p) === q.key)) return null;
    return { id: q.id, icon: cut(q.icon, 8), title: cut(q.title, 32), text: cut(q.text, 120), team: q.team, key: q.key };
  }

  // Guest: what the host says happened, against the last picture it sent. A checked copy,
  // or null when it is not a result of this match.
  M.read = function (body, m) {
    try {
      if (!obj(body) || !m || !m.done || (m.winner !== 0 && m.winner !== 1) || body.winner !== m.winner) return null;
      const score = pair(body.score);
      if (!same(score, m.score)) return null;
      const pens = body.pens === null ? null : pair(body.pens);
      if (m.pens ? !same(pens, m.pens.n) : body.pens !== null) return null;
      if (!Array.isArray(body.highlights) || body.highlights.length > 4 || !Array.isArray(body.duos) || body.duos.length > DUOS_MAX) return null;
      const highlights = body.highlights.map((q) => line(m, q));
      if (highlights.includes(null)) return null;
      // Each duo of this match once at the most. Two of one kind on a side are two.
      const left = m.chem ? m.chem.duos.slice() : [];
      const duos = body.duos.map((q) => {
        if (!obj(q) || !int(q.n, 1, 999)) return null;
        const at = left.findIndex((d) => d.team === q.team && d.id === q.id);
        if (at < 0) return null;
        const d = left.splice(at, 1)[0];
        return { team: d.team, id: d.id, n: q.n };
      });
      if (duos.includes(null)) return null;
      return { score, pens, winner: body.winner, highlights, duos };
    } catch (e) {
      return null;
    }
  };

  // The same seen from one side: you are always first, and team 0.
  M.mine = function (result, side) {
    const turn = side === 1;
    const two = (v) => (turn ? [v[1], v[0]] : [v[0], v[1]]);
    const team = (q) => Object.assign({}, q, { team: turn ? 1 - q.team : q.team });
    return {
      score: two(result.score),
      pens: result.pens ? two(result.pens) : null,
      winner: turn ? 1 - result.winner : result.winner,
      highlights: result.highlights.map(team),
      duos: result.duos.map(team),
    };
  };
})();
