'use strict';
// Wave 5B.5 report: the parts of "Shared by players" that need no page. Reading what the server sent, loading
// it page by page, the sums about what was shared, and splitting shots and fights by who played.
// Checked by tools/wave5/central/check.js. Pure: the page hands in the function that asks.
(function (root) {
  const W5 = (root.W5 = root.W5 || {});
  if (typeof module !== 'undefined' && !W5.contract) require('../contract.js');
  const C = W5.contract;
  const P = (W5.shared = {});

  P.CAP = 5000; // matches held at once
  P.PAGE = 100;
  P.FILE_CHARS = 8000000; // what is loaded goes to the importer in pieces well under its limit
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const SESSION = /^s-[0-9a-f]{32}$/;
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const whole = (v) => Number.isSafeInteger(v) && v >= 0;

  // ---------- Days (UTC) ----------
  const dayOf = (date) => date.toISOString().slice(0, 10);
  P.isDay = (d) => typeof d === 'string' && DAY.test(d) && !Number.isNaN(Date.parse(d + 'T00:00:00Z')) && dayOf(new Date(d + 'T00:00:00Z')) === d;
  P.addDays = (d, n) => dayOf(new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000));
  P.today = (date) => dayOf(date);
  // The last n days, today included.
  P.lastDays = (n, today) => ({ from: P.addDays(today, 1 - n), to: today });
  P.days = function (from, to) {
    const out = [];
    for (let d = from; d <= to && out.length < 400; d = P.addDays(d, 1)) out.push(d);
    return out;
  };
  P.rangeProblem = (from, to) => (!P.isDay(from) || !P.isDay(to) ? 'Choose both days.'
    : from > to ? 'The first day is after the last one.' : null);

  // ---------- What the server says ----------
  const fail = (message) => { throw Object.assign(new Error(message), { said: true }); };
  const NONSENSE = 'The server answered something that makes no sense.';

  P.readSummary = function (j) {
    if (!isObject(j) || j.ok !== true || !whole(j.total)) fail(NONSENSE);
    return { total: j.total, retainDays: whole(j.retainDays) ? j.retainDays : null, accepting: typeof j.accepting === 'boolean' ? j.accepting : null };
  };
  // Each item is { n, day, session, match }. n: a smaller one arrived earlier. The match is not judged here: the importer does that.
  P.readPage = function (j) {
    if (!isObject(j) || j.ok !== true || !Array.isArray(j.matches) || j.matches.length > P.PAGE) fail(NONSENSE);
    if (!(j.next === null || (typeof j.next === 'string' && j.next.length > 0 && j.next.length <= 200))) fail(NONSENSE);
    const items = j.matches.map((x) => {
      if (!isObject(x) || !P.isDay(x.day) || typeof x.session !== 'string' || !SESSION.test(x.session) || !isObject(x.match)) fail(NONSENSE);
      return { n: whole(x.n) ? x.n : null, day: x.day, session: x.session, match: x.match };
    });
    return { items, next: j.next };
  };

  // Everything in the range, or up to the cap. get(path) gives the parsed answer of /central/<path>.
  // Gives null when stale() says nobody waits for it any more.
  P.load = async function ({ get, from, to, cap, onProgress, stale }) {
    const most = cap || P.CAP;
    const range = 'from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to);
    const old = () => stale && stale();
    const summary = P.readSummary(await get('summary?' + range));
    if (old()) return null;
    const items = [];
    const seen = new Set();
    let next = null;
    let capped = false;
    for (;;) {
      if (onProgress) onProgress(items.length, summary.total);
      const page = P.readPage(await get('matches?' + range + '&limit=' + P.PAGE + (next === null ? '' : '&after=' + encodeURIComponent(next))));
      if (old()) return null;
      items.push(...page.items);
      next = page.next;
      if (items.length > most || (items.length === most && next !== null)) {
        items.length = most;
        capped = true;
        break;
      }
      if (next === null) break;
      // A server that goes round in a circle must not keep the page busy for ever.
      if (!page.items.length || seen.has(next)) fail(NONSENSE);
      seen.add(next);
    }
    return { from, to, items, total: summary.total, capped, retainDays: summary.retainDays, accepting: summary.accepting };
  };

  // Files for the importer, and day and session by match ID, beside the records.
  P.toFiles = function (items, name) {
    const info = new Map();
    const files = [];
    let part = [];
    let chars = 0;
    const flush = () => {
      if (!part.length) return;
      files.push({ name: name + (files.length ? ' (' + (files.length + 1) + ')' : ''), text: '{"format":' + JSON.stringify('fight-soccer-analytics') + ',"schemaVersion":' + C.SCHEMA_VERSION + ',"matches":[' + part.join(',') + ']}' });
      part = [];
      chars = 0;
    };
    for (const x of items) {
      const text = JSON.stringify(x.match);
      if (chars + text.length > P.FILE_CHARS || part.length >= C.LIMITS.matches) flush();
      part.push(text);
      chars += text.length;
      const id = x.match.matchId;
      if (typeof id === 'string' && !info.has(id)) info.set(id, { n: whole(x.n) ? x.n : null, day: x.day, session: x.session });
    }
    flush();
    return { files, info };
  };

  // ---------- Who played ----------
  P.WHO = { person: 'a person’s side', cpu: 'the computer’s side' };
  P.who = (match, side) => (match.setup.sides[side].control === 'cpu' ? 'cpu' : 'person');
  // Is there anything to tell apart?
  P.hasBoth = (matches) => ['person', 'cpu'].every((w) => matches.some((m) => [0, 1].some((s) => P.who(m, s) === w)));
  // "Blue: a person (touch) · Red: the computer"
  P.sidesLine = (match) => match.setup.sides.map((s, i) => ['Blue', 'Red'][i] + ': '
    + (s.control === 'cpu' ? 'the computer' : 'a person' + (s.control === 'unknown' ? '' : ' (' + s.control + ')'))).join(' · ');
  // The same matches with only the shots of one kind of side, for W5.metrics to add up.
  P.onlyShotsBy = (matches, who) => matches.map((m) => Object.assign({}, m, { events: m.events.filter((e) => e.type !== 'shot' || P.who(m, e.side) === who) }));

  // The fights of one kind of starter, added up as metrics.js does. Its windows stay as they were: every
  // fight still ends the window before it, whoever started it.
  const count = (list, test) => list.reduce((n, x) => n + (test(x) ? 1 : 0), 0);
  const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
  const starterWins = (list) => {
    const known = list.filter((f) => f.winnerSide !== null);
    return C.measure('share', count(known, (f) => f.winnerSide === f.side), known.length);
  };
  P.fightsBy = function (base, matches, who) {
    const byId = new Map(matches.map((m) => [m.matchId, m]));
    const list = base.list.filter((f) => P.who(byId.get(f.matchId), f.side) === who);
    const cards = list.flatMap((f) => (f.cards || []).map((c) => ({ color: c.color, initiator: c.side === f.side })));
    const judged = list.filter((f) => f.departures !== null && f.winnerSide !== null);
    const situation = (part) => {
      const out = { fights: part.length, initiatorWins: starterWins(part), windowMs: sum(part, (f) => f.windowEndMs - f.t) };
      for (const k of ['goalsFor', 'goalsAgainst', 'shotsFor', 'shotsAgainst']) {
        const seen = part.filter((f) => f.after[k] !== null);
        out[k] = C.measure('perMinute', sum(seen, (f) => f.after[k]), sum(seen, (f) => f.windowEndMs - f.t));
      }
      return out;
    };
    return {
      eligible: base.eligible,
      excluded: base.excluded,
      total: list.length,
      unknownWinner: count(list, (f) => f.winnerSide === null),
      initiatorWins: starterWins(list),
      cards: {
        eligible: base.cards.eligible,
        yellow: count(cards, (c) => c.color === 'yellow'),
        red: count(cards, (c) => c.color === 'red'),
        initiator: count(cards, (c) => c.initiator),
        foe: count(cards, (c) => !c.initiator),
      },
      dismissals: {
        eligible: base.dismissals.eligible,
        fights: judged.length,
        loserOut: count(judged, (f) => f.departures.some((d) => d.side !== f.winnerSide)),
        winnerOut: count(judged, (f) => f.departures.some((d) => d.side === f.winnerSide)),
        nobodyOut: count(judged, (f) => !f.departures.length),
      },
      bySituation: Object.fromEntries(Object.keys(base.bySituation).map((k) => [k, situation(list.filter((f) => f.situation === k))])),
      list,
    };
  };

  // ---------- What was shared ----------
  const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  // One row of the completion table: how many of each status, and each as a share of all.
  function statuses(matches) {
    const total = matches.length;
    const share = (k) => C.measure('share', count(matches, (m) => m.result.status === k), total);
    const row = { total, completed: share('completed'), quit: share('quit'), interrupted: share('interrupted') };
    row.other = C.measure('share', total - row.completed.num - row.quit.num - row.interrupted.num, total);
    return row;
  }
  P.BUCKETS = [['1', 1, 1], ['2', 2, 2], ['3', 3, 3], ['4–5', 4, 5], ['6–10', 6, 10], ['11 or more', 11, Infinity]];

  // matches: the ones being shown. info: day and session by match ID. The range is the one that was loaded.
  P.activity = function (matches, info, from, to) {
    const perDay = new Map(P.days(from, to).map((d) => [d, { day: d, matches: 0, sessions: new Set() }]));
    const sessions = new Map();
    for (const m of matches) {
      const x = info.get(m.matchId);
      if (!x) continue;
      if (!perDay.has(x.day)) perDay.set(x.day, { day: x.day, matches: 0, sessions: new Set() });
      const d = perDay.get(x.day);
      d.matches++;
      d.sessions.add(x.session);
      sessions.set(x.session, (sessions.get(x.session) || 0) + 1);
    }
    const sizes = [...sessions.values()].sort((a, b) => a - b);
    const mid = sizes.length >> 1;
    const median = !sizes.length ? null : sizes.length % 2 ? sizes[mid] : (sizes[mid - 1] + sizes[mid]) / 2;
    const groups = (of) => {
      const keys = [...new Set(matches.map(of))].sort(byText);
      return keys.map((k) => [k, statuses(matches.filter((m) => of(m) === k))]);
    };
    // Only matches with a person on one side and the computer on the other say who beat whom.
    const versus = { people: 0, computer: 0, drawn: 0, unfinished: 0, total: 0 };
    for (const m of matches) {
      const a = P.who(m, 0);
      if (a === P.who(m, 1)) continue;
      versus.total++;
      if (m.result.status !== 'completed') versus.unfinished++;
      else if (m.result.winner === null) versus.drawn++;
      else versus[P.who(m, m.result.winner) === 'person' ? 'people' : 'computer']++;
    }
    const days = [...perDay.values()].sort((a, b) => byText(a.day, b.day)).map((d) => ({ day: d.day, matches: d.matches, sessions: d.sessions.size }));
    return {
      matches: matches.length,
      sessions: sessions.size,
      days,
      daysWith: count(days, (d) => d.matches > 0),
      perSession: { median, mean: C.measure('perMatch', sum(sizes, (n) => n), sizes.length).value,
        buckets: P.BUCKETS.map(([label, lo, hi]) => [label, count(sizes, (n) => n >= lo && n <= hi)]) },
      all: statuses(matches),
      byMode: groups((m) => m.setup.mode),
      byBuild: groups((m) => m.build),
      versus,
    };
  };

  // The matches of the same visit, in the order they arrived. The game sends the oldest first.
  P.session = function (matches, info, matchId) {
    const mine = info.get(matchId);
    if (!mine) return null;
    const list = matches.map((m) => m.matchId).filter((id) => info.has(id) && info.get(id).session === mine.session)
      .sort((a, b) => byText(info.get(a).day, info.get(b).day) || info.get(a).n - info.get(b).n || byText(a, b));
    const known = list.every((id) => Number.isInteger(info.get(id).n));
    return { session: mine.session, ids: list, at: list.indexOf(matchId), known };
  };

  if (typeof module !== 'undefined') module.exports = P;
})(typeof globalThis !== 'undefined' ? globalThis : window);
