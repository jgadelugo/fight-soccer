'use strict';
// Fight Soccer — Road to Legend: what a career remembers. The matches worth telling,
// who came and went, how each trophy was won. docs/legends/career-passport.md
//   s.past = FS.CareerHistory.read(s)          an old save's past, recovered or repaired
//   FS.CareerHistory.track(before, next, match) one step of the career, called on every save
// It never counts what the career counts already: goals, saves and matches live on the
// people, the record against the rival in the totals. Nothing here is drawn, and
// js/careerstory.js puts it into words. Loads before js/careersave.js, so other parts of
// the career are only read inside functions.
(function () {
  const FS = window.FS;
  const H = (FS.CareerHistory = { V: 1, MATCHES: 40, MILES: 48, CAPTAINS: 8, DEEDS: 72 });

  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const list = (v) => (Array.isArray(v) ? v : []);
  const word = (v) => typeof v === 'string' && v.trim() !== '';
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const count = (v) => (int(v, 0, 1e9) ? v : 0);
  const pair = (a) => Array.isArray(a) && a.length === 2 && int(a[0], 0, 99) && int(a[1], 0, 99);
  const cut = (v, n) => Array.from(String(v)).slice(0, n || 40).join('');
  const star = (id) => FS.STARS.find((q) => q.id === id) || null;
  const isWho = (k) => k === 'captain' || !!star(k);
  const safe = (k) => word(k) && k !== '__proto__' && k.length <= 40;

  // Days since 1970 where the player is. A day is all a scrapbook needs.
  H.today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);

  // ---------------------------------------------------------------- what a career holds
  const members = (s) => [s.team.gk].concat(s.team.out, s.team.bench);
  const theirs = (s) => [s.rival.gk].concat(s.rival.out, s.rival.bench);
  const crewGames = (s) => count(((s.people.captain || {}).st || {}).games);
  const meetings = (s) => s.totals.w + s.totals.l;
  // Added up over everybody who ever played for you, whoever has left among them.
  H.sum = (s, k) => Object.keys(s.people).reduce((n, p) => n + (isWho(p) && s.people[p] && s.people[p].st ? count(s.people[p].st[k]) : 0), 0);
  function captainName(s) {
    try {
      const c = s.captain;
      return cut(c.kind === 'custom' ? c.legend.n : FS.Career.ready(c.id).n, 24);
    } catch (e) {
      return '';
    }
  }

  // from: { n, g } where the remembering began: the match number and how many matches
  // the crew had played by then. old: '' from the first day, 'v2' from a career with
  // full numbers, 'v1' from one whose first matches nobody counted.
  const blank = (s, old) => ({
    v: H.V, from: { n: count(s.seq), g: crewGames(s), old }, last: [], matches: [], miles: [], cups: {}, people: {}, theirs: {}, places: {}, captains: [],
    // Matches that counted since then, replays left out.
    sums: { n: 0, against: 0, comebacks: 0, late: 0, pens: [0, 0], run: 0, best: 0, bosses: 0, ruined: 0, top: null }, // top: the biggest win
  });

  // ---------------------------------------------------------------- a new career
  H.fresh = function (s) {
    const p = blank(s, '');
    const now = { n: count(s.seq), d: H.today() };
    p.captains = [Object.assign({ name: captainName(s) }, now)];
    p.places[s.chapter] = { i: now };
    return p;
  };

  // ---------------------------------------------------------------- an old career
  // Only what the save itself says. No days, and nobody is named who was not written
  // down. It comes out the same every time, so nothing has to be saved for it.
  function recover(s) {
    const Ch = FS.CareerChapters;
    const v1 = word(s.id) && s.id.startsWith('v1-');
    const begun = count(s.seq) > 0 || crewGames(s) > 0 || Object.keys(s.chapters).length > 0;
    const p = blank(s, v1 ? 'v1' : begun ? 'v2' : '');
    p.captains = [{ o: 1, n: 0, name: captainName(s) }];
    const told = [];
    for (const ch of Ch.list()) {
      const at = has(s.chapters, ch.id) ? s.chapters[ch.id] : null;
      if (!obj(at)) continue;
      p.places[ch.id] = { i: { o: 1 } };
      if (at.cleared) p.places[ch.id].c = { o: 1 };
      if (Ch.runsItself(ch)) continue;
      ch.fixtures.forEach((f) => {
        const r = has(at.fx, f.id) ? at.fx[f.id] : null;
        if (!r || !pair(r.score) || f.opponent === 'rival') return;
        const m = { o: 1, n: 0, ch: ch.id, fx: f.id, t: cut(f.title), k: f.kind, w: r.won ? 1 : 0, s: r.score.slice(), q: f.kind === 'boss' && r.won ? 90 : 20 };
        if (pair(r.pens)) m.p = r.pens.slice();
        const cap = Ch.captain(ch, f.opponent.captain);
        m.f = cut(f.opponent.name || (cap && cap.n) || f.title);
        told.push(m);
      });
    }
    // Every meeting the save still lists, with what was memorable about it.
    const all = meetings(s) === list(s.meetings).length; // so the first in the list is the first there was
    list(s.meetings).forEach((q, i) => {
      const m = { o: 1, n: count(q.seq), ch: q.ch, fx: cut(q.fx || ''), t: cut(q.title || (Ch.fixture(q.ch, q.fx) || {}).title || ''), k: q.challenge ? 'challenge' : 'rival', rv: 1, w: q.won ? 1 : 0, s: q.score.slice(), q: 30 + (i || !all ? 0 : 50) + 6 * Math.min(3, list(q.tags).length) };
      if (pair(q.pens)) m.p = q.pens.slice();
      if (list(q.tags).length) m.tg = q.tags.slice(0, 4);
      if (q.hero && isWho(q.hero)) m.mv = q.hero;
      told.push(m);
    });
    p.matches = trim(told, H.MATCHES);
    for (const b of list(s.badges)) if (safe(b.id)) p.cups[b.id] = Object.assign({ o: 1 }, placeOf(s, b.id) && { ch: placeOf(s, b.id) });
    for (const q of list(s.rivalSigned)) if (star(q.id)) p.theirs[q.id] = { i: { o: 1, ch: word(q.ch) ? q.ch : undefined }, how: q.how === 'pack' ? 'pack' : 'own' };
    if (s.signing && s.signing.rival && p.theirs[s.signing.rival]) p.theirs[s.signing.rival].for = s.signing.you;
    // What has happened already is never told as a first.
    const done = (id, yes) => yes && p.miles.push({ id, o: 1 });
    const won = crewGames(s) ? count(s.people.captain.st.wins) > 0 : told.some((m) => m.w);
    done('win', won);
    // A win, or a score the save lists, means goals, whether anybody counted them or not.
    done('goal', H.sum(s, 'goals') > 0 || won || told.some((m) => m.s[0] > 0) || (v1 && told.length > 0));
    done('clean', H.sum(s, 'clean') > 0 || told.some((m) => m.w && !m.s[1]) || (v1 && told.length > 0));
    done('derby', s.totals.w > 0);
    done('trophy', list(s.badges).length > 0);
    done('boss', told.some((m) => m.k === 'boss' && m.w) || Ch.list().some((ch) => Ch.runsItself(ch) && has(s.chapters, ch.id)));
    return p;
  }
  // A trophy goes by its chapter's id, alone or with a dash: rio, bue-cup.
  function placeOf(s, badge) {
    const ch = FS.CareerChapters.list().find((q) => badge === q.id || badge.startsWith(q.id + '-'));
    return ch ? ch.id : null;
  }
  H.placeOf = placeOf;

  // ---------------------------------------------------------------- reading one
  const stamp = (q) => {
    if (!obj(q)) return null;
    const o = {};
    if (q.o === 1) o.o = 1;
    if (int(q.n, 0, 1e9)) o.n = q.n;
    if (int(q.d, 0, 1e6)) o.d = q.d;
    if (safe(q.ch)) o.ch = q.ch;
    if (int(q.g, 0, 1e9)) o.g = q.g;
    return o;
  };
  function readMatch(m) {
    if (!obj(m) || !int(m.n, 0, 1e9) || !pair(m.s) || (m.w !== 0 && m.w !== 1) || !safe(m.ch)) return null;
    if (m.p !== undefined && !pair(m.p)) return null;
    const by = m.p || m.s;
    if (m.w ? by[0] <= by[1] : by[1] <= by[0]) return null; // a score that says otherwise
    const o = { n: m.n, ch: m.ch, w: m.w, s: m.s.slice(), q: count(m.q) };
    if (m.p) o.p = m.p.slice();
    for (const k of ['fx', 't', 'k', 'f', 'cp']) if (word(m[k])) o[k] = cut(m[k]);
    for (const k of ['o', 'rp', 'rv']) if (m[k] === 1) o[k] = 1;
    if (int(m.d, 0, 1e6)) o.d = m.d;
    if (int(m.sv, 0, 999)) o.sv = m.sv;
    for (const k of ['x', 'mv']) if (isWho(m[k])) o[k] = m[k];
    if (word(m.tx)) o.tx = cut(m.tx);
    const u = list(m.u).filter(isWho).slice(0, 4);
    if (u.length) o.u = u;
    const g = list(m.g).filter((q) => Array.isArray(q) && isWho(q[0])).slice(0, 9).map((q) => [q[0]].concat(isWho(q[1]) ? q[1] : []));
    if (g.length) o.g = g;
    const tg = list(m.tg).filter((q) => safe(q)).slice(0, 4);
    if (tg.length) o.tg = tg;
    return o;
  }
  const clean = (o, f) => {
    const out = {};
    if (obj(o)) for (const k of Object.keys(o)) if (safe(k)) { const v = f(o[k], k); if (v) out[k] = v; }
    return out;
  };
  const counts = (q, keys, o) => {
    for (const k of keys) if (count(q[k])) o[k] = q[k];
    return o;
  };

  // The past of a save that is being checked: repaired piece by piece, or drawn from the
  // rest of the save when there is none. One from a newer game is left exactly as it is.
  H.read = function (s) {
    try {
      const raw = s.past;
      if (obj(raw) && int(raw.v, H.V + 1, 1e6)) return raw;
      if (!obj(raw) || raw.v !== H.V || !obj(raw.from)) return recover(s);
      const p = blank(s, ['', 'v1', 'v2'].includes(raw.from.old) ? raw.from.old : 'v2');
      p.from.n = count(raw.from.n);
      p.from.g = count(raw.from.g);
      p.last = list(raw.last).filter((n) => int(n, 0, 1e9)).slice(-8);
      const seen = new Set();
      p.matches = trim(list(raw.matches).map(readMatch).filter((m) => m && (!m.n || (!seen.has(m.n) && seen.add(m.n)))), H.MATCHES);
      const once = new Set();
      p.miles = list(raw.miles).filter((q) => obj(q) && safe(q.id) && !once.has(q.id) && once.add(q.id))
        .map((q) => Object.assign(stamp(q), { id: q.id }, isWho(q.w) && { w: q.w }, int(q.v, 0, 1e9) && { v: q.v })).slice(-H.MILES);
      p.cups = clean(raw.cups, (q) => obj(q) && Object.assign(stamp(q), isWho(q.w) && { w: q.w }, word(q.t) && { t: cut(q.t) }, word(q.k) && { k: cut(q.k, 16) }));
      p.places = clean(raw.places, (q) => obj(q) && Object.assign({}, stamp(q.i) && { i: stamp(q.i) }, stamp(q.c) && { c: stamp(q.c) }));
      p.people = clean(raw.people, (q, k) => {
        if (!obj(q) || !isWho(k)) return null;
        const o = counts(q, ['win', 'boss', 'rg', 'rw', 'rn', 'back'], {});
        for (const f of ['j', 'r', 'l']) if (stamp(q[f])) o[f] = stamp(q[f]);
        return o;
      });
      p.theirs = clean(raw.theirs, (q, k) => {
        if (!obj(q) || !(star(k) || k === 'captain')) return null;
        const o = counts(q, ['p', 'g', 'win'], {});
        if (stamp(q.i)) o.i = stamp(q.i);
        if (stamp(q.b)) o.b = stamp(q.b);
        if (word(q.how)) o.how = cut(q.how, 8);
        if (star(q.for)) o.for = q.for;
        return o;
      });
      p.captains = list(raw.captains).filter((q) => obj(q) && word(q.name)).map((q) => Object.assign(stamp(q), { name: cut(q.name, 24) })).slice(-H.CAPTAINS);
      if (!p.captains.length) p.captains = [{ o: 1, n: 0, name: captainName(s) }];
      const t = obj(raw.sums) ? raw.sums : {};
      for (const k of Object.keys(p.sums)) if (k !== 'pens' && k !== 'top') p.sums[k] = count(t[k]);
      if (obj(t.top) && pair(t.top.s) && t.top.s[0] > t.top.s[1]) p.sums.top = Object.assign(stamp(t.top), { s: t.top.s.slice(), f: cut(t.top.f || '') });
      if (Array.isArray(t.pens)) p.sums.pens = [count(t.pens[0]), count(t.pens[1])];
      const told = new Set();
      const kept = fewer(list(raw.deeds).map(readDeed).filter((q) => q && !told.has(same(q)) && told.add(same(q))));
      if (kept.length) p.deeds = kept;
      // What a newer game keeps beside all this stays.
      extra(raw, p, Object.keys(p).concat('deeds'), 8, 4000);
      return p;
    } catch (e) {
      console.error(e);
      return blank(s, 'v2');
    }
  };

  // ---------------------------------------------------------------- deeds
  // What one person has become: s.past.deeds, [{ k, who, key, id, n, d, to, by, nm, t }].
  // k: an event of js/careershow.js. nm: a captain's name then. t: 1 when no match gave it.
  // Once for each who, kind and id, for good. A Classic career never has the list at all.
  const DEEDS = ['champ', 'legend', 'promo', 'first', 'title'];
  const same = (a) => (a.k === 'champ' ? '' : a.who || '') + ' ' + a.k + ' ' + a.id;
  // What goes first when there are too many: what nobody can put into words, first tries,
  // then ranks below LEGEND, then the rest of the ranks. Titles and legendary moves only
  // after all of those, and a championship never.
  const SPARE = [(q) => !DEEDS.includes(q.k), (q) => q.k === 'first', (q) => q.k === 'promo' && !(q.to >= 10), (q) => q.k === 'promo', (q) => q.k === 'title', (q) => q.k === 'legend'];
  function fewer(deeds) {
    const out = deeds.slice();
    while (out.length > H.DEEDS) {
      let at = -1;
      for (let i = 0; at < 0 && i < SPARE.length; i++) at = out.findIndex(SPARE[i]);
      out.splice(Math.max(0, at), 1);
    }
    return out;
  }
  // What a newer game added is carried along when it is small.
  function extra(from, to, known, left, most) {
    for (const k of Object.keys(from)) {
      if (left <= 0 || known.includes(k) || !safe(k) || k === 'constructor' || k === 'prototype') continue;
      const text = JSON.stringify(from[k]);
      if (text === undefined || text.length > most) continue;
      to[k] = JSON.parse(text);
      left--;
    }
    return to;
  }
  // One deed as it may be kept.
  function readDeed(q) {
    if (!obj(q) || !safe(q.k) || !safe(q.id)) return null;
    const o = { k: q.k, id: q.id };
    for (const k of ['who', 'key', 'by']) if (safe(q[k])) o[k] = q[k];
    for (const k of ['n', 'd', 'to']) if (int(q[k], 0, 1e9)) o[k] = q[k];
    if (word(q.nm)) o.nm = cut(q.nm, 24);
    if (q.t === 1) o.t = 1;
    return extra(q, o, ['k', 'id', 'who', 'key', 'by', 'n', 'd', 'to', 'nm', 't'], 4, 200);
  }
  function deeds(p, next, match, events, now) {
    const had = list(p.deeds);
    const seen = new Set(had.map(same));
    const add = [];
    for (const e of list(events)) {
      if (!obj(e) || !DEEDS.includes(e.k)) continue;
      const q = readDeed({ k: e.k, id: e.id, who: e.who, key: e.key, by: e.by, to: e.to, n: now.n, d: now.d, t: match ? 0 : 1, nm: e.key === 'captain' ? captainName(next) : '' });
      if (!q || seen.has(same(q))) continue;
      seen.add(same(q));
      add.push(q);
    }
    if (add.length) p.deeds = fewer(had.concat(add));
  }

  // Keeps the best told. When there are too many, the least worth telling goes first,
  // and of those the oldest.
  function trim(matches, most) {
    const out = matches.slice();
    while (out.length > most) {
      let at = 0;
      out.forEach((m, i) => m.q < out[at].q && (at = i));
      out.splice(at, 1);
    }
    return out;
  }

  // ---------------------------------------------------------------- milestones
  // Each once in a career. at: the counts worth a word. q: how much it is worth telling.
  const CREW = { games: [10, 25, 50, 100, 200, 365], goals: [25, 50, 100, 250, 500], saves: [50, 150, 400] };
  const MAN = { games: [10, 25, 50, 100, 200], goals: [10, 25, 50, 100], saves: [25, 75, 150] };
  const passed = (steps, was, now) => steps.filter((n) => was < n && now >= n).pop() || 0;
  const statOf = (s, key, k) => count(((s.people[key] || {}).st || {})[k]);

  function milestones(p, before, next, m, facts) {
    const out = [];
    const add = (id, q, o) => !p.miles.some((e) => e.id === id) && out.push(Object.assign({ id, q }, o));
    const won = m.w === 1;
    if (facts.badges.length) add('trophy', 95, { b: facts.badges[0] });
    if (won) add('win', 60);
    if (m.g) add('goal', 70, { w: m.g[0][0] });
    if (!m.rp) {
      if (won && m.k === 'boss') add('boss', 90);
      if (won && m.rv) add('derby', 85, { w: m.x });
      if (won && m.s[1] === 0) add('clean', 40, { w: facts.gk });
      // Two goals down, or the first time from one.
      if (won && facts.trailed >= 2) add('comeback2', 80, { v: facts.trailed });
      else if (won && facts.trailed === 1 && !p.miles.some((e) => e.id === 'comeback2')) add('comeback', 55, { v: 1 });
      if (won && m.p) add('pens', 60, { w: facts.gk });
      if (won && facts.late && m.x) add('late', 65, { w: m.x });
      if (won && m.rv && next.totals.streak.n >= 3) add('streak', 65, { v: next.totals.streak.n });
      if (won && m.rv && before.totals.streak.n >= 2 && !before.totals.streak.you) add('payback', 75, { v: before.totals.streak.n });
      if (p.sums.run === 5) add('run5', 55, { v: 5 });
      if (p.sums.run === 10) add('run10', 75, { v: 10 });
    }
    for (const k of Object.keys(CREW)) {
      const [was, now] = k === 'games' ? [crewGames(before), crewGames(next)] : [H.sum(before, k), H.sum(next, k)];
      const n = passed(CREW[k], was, now);
      if (n) add('crew-' + k + '-' + n, 40 + Math.min(40, n / 5), { v: n });
    }
    for (const key of facts.keys) {
      for (const k of Object.keys(MAN)) {
        if (key === 'captain' && k === 'games') continue; // the crew's own number
        const n = passed(MAN[k], statOf(before, key, k), statOf(next, key, k));
        if (n) add(key + '-' + k + '-' + n, 35 + Math.min(40, n / 3), { w: key, v: n });
      }
    }
    return out.sort((a, b) => b.q - a.q);
  }

  // ---------------------------------------------------------------- one match
  // match: { attempt, r, replay, ch, fx, title, kind, foe, captain, keys, gk }.
  function play(p, before, next, match, now, badges, cleared) {
    const r = match.r;
    const report = obj(r.report) ? r.report : null;
    const won = r.winner === 0;
    const rv = meetings(next) > meetings(before);
    const keys = match.keys.filter(isWho);
    const gk = keys.find((k) => k !== 'captain' && star(k).pos === 'gk') || null;
    const m = { n: now.n, d: now.d, ch: cut(match.ch, 16), fx: cut(match.fx), t: cut(match.title || ''), k: cut(match.kind || '', 16), w: won ? 1 : 0, s: r.score.slice() };
    if (r.pens) m.p = r.pens.slice();
    if (match.replay) m.rp = 1;
    if (rv) m.rv = 1;
    if (match.foe) m.f = cut(match.foe);
    if (match.captain) m.cp = cut(match.captain);
    m.u = (gk ? [gk] : []).concat(keys.filter((k) => k !== gk));

    // Who scored, in order, and the goal that decided it.
    const goals = report ? list(report.goals).filter(obj) : [];
    const line = (k, t) => (report && list(report.players).find((q) => obj(q) && q.key === k && q.team === t)) || null;
    const g = goals.filter((q) => q.team === 0 && !q.own && keys.includes(q.key));
    if (g.length) m.g = g.slice(0, 9).map((q) => [q.key].concat(keys.includes(q.assist) ? q.assist : []));
    if (!r.pens) {
      const side = won ? 0 : 1;
      const d = goals.find((q) => q.team === side && pair(q.score) && q.score[side] === r.score[1 - side] + 1);
      if (d && !d.own && won && keys.includes(d.key)) m.x = d.key;
      if (d && !d.own && !won && rv && word(d.key)) m.tx = cut(d.key);
    }
    if (gk && line(gk, 0)) m.sv = count(line(gk, 0).saves);
    const best = report && report.potm;
    if (best && best.team === 0 && keys.includes(best.key)) m.mv = best.key;
    const R = FS.CareerRival;
    const tags = R && R.tags ? R.tags(report, won, r.pens || null) : [];
    if (tags.length) m.tg = tags.slice(0, 4);

    // ---- counts nothing else keeps. A replay is for fun and moves none of them.
    const t = p.sums;
    const trailed = report ? count(report.trailed) : 0;
    if (!match.replay) {
      t.n++;
      t.against += r.score[1];
      if (won && trailed) t.comebacks++;
      if (won && m.x && report.late) t.late++;
      if (r.pens) t.pens[won ? 0 : 1]++;
      t.run = won ? t.run + 1 : 0;
      t.best = Math.max(t.best, t.run);
      if (won && m.k === 'boss') t.bosses++;
      const by = (q) => (q ? (q[0] - q[1]) * 100 + q[0] : 0);
      if (won && !r.pens && by(m.s) > by(t.top && t.top.s)) t.top = { n: m.n, d: m.d, ch: m.ch, s: m.s.slice(), f: rv ? '' : (m.k === 'boss' && m.cp) || m.f || '' };
      if (!won && rv && (m.k === 'cup' || m.k === 'boss')) t.ruined++;
      for (const k of keys) {
        const q = (p.people[k] = p.people[k] || {});
        const up = (f, n) => n && (q[f] = count(q[f]) + n);
        up('win', m.x === k ? 1 : 0);
        const scored = g.filter((e) => e.key === k).length;
        if (won && m.k === 'boss') up('boss', 1);
        if (rv) {
          up('rn', 1);
          up('rw', won ? 1 : 0);
          up('rg', scored);
        }
      }
      // Theirs, and what each has done to you.
      if (rv && report) {
        for (const q of list(report.players)) {
          if (!obj(q) || q.team !== 1 || !isWho(q.key)) continue;
          const e = (p.theirs[q.key] = p.theirs[q.key] || {});
          e.p = count(e.p) + 1;
          if (count(q.goals)) e.g = count(e.g) + q.goals;
          if (m.tx === q.key) e.win = count(e.win) + 1;
        }
      }
    }

    const facts = { badges, gk, keys, trailed, late: !!report && !!report.late };
    const news = milestones(p, before, next, m, facts);
    for (const e of news) p.miles.push(Object.assign({ id: e.id, n: now.n, d: now.d }, e.w && { w: e.w }, e.v && { v: e.v }));
    trimMiles(p);

    // How much it is worth remembering. Trophies and bosses go last of all.
    let q = news.length ? news[0].q : 0;
    const at = (n) => (q = Math.max(q, n));
    if (badges.length || cleared) at(100);
    if (!match.replay) {
      if (won && m.k === 'boss') at(92);
      if (rv && meetings(next) === 1) at(88);
      if (!won && rv && (m.k === 'cup' || m.k === 'boss')) at(70);
      if (m.k === 'cup' && won) at(58);
      if (rv && r.pens) at(56);
      if (rv && m.tg) at(38 + 4 * m.tg.length);
      if (rv) at(30);
      if (tags.includes('hattrick')) at(48);
      if (won && trailed >= 2) at(54);
      if (won && m.x && facts.late) at(46);
      if (r.pens && won) at(34);
      if (gk && count(m.sv) >= 6) at(44);
      if (m.k === 'boss') at(32);
    }
    // Two things in one match are worth a little more than one.
    if (q) {
      m.q = Math.round(q + Math.min(6, news.length + (m.tg ? m.tg.length : 0)));
      p.matches = trim(p.matches.concat(m), H.MATCHES);
    }
    return news;
  }
  // Two people who have become as close as it gets, where the career keeps chemistry
  // (docs/legends/chemistry.md). Its own screen celebrates it: this only writes the day down.
  function friends(p, before, next, now) {
    const C = FS.Chemistry;
    if (!C || !obj(next.chem) || !obj(next.chem.you) || !obj(before.chem) || !obj(before.chem.you)) return;
    const top = C.TIERS.length - 1;
    const tier = (s, key) => (has(s.chem.you, key) ? C.tierOf(s.chem.you[key].x) : 0);
    for (const key of Object.keys(next.chem.you)) {
      const id = 'bond-' + key;
      if (safe(id) && tier(next, key) === top && tier(before, key) < top && !p.miles.some((e) => e.id === id)) p.miles.push({ id, n: now.n, d: now.d, v: top });
    }
    trimMiles(p);
  }
  // Firsts are kept for good. Of the rest, the smallest of the oldest go.
  const isFirst = (id) => !id.includes('-');
  function trimMiles(p) {
    while (p.miles.length > H.MILES) {
      const at = p.miles.findIndex((e) => !isFirst(e.id));
      p.miles.splice(at < 0 ? 0 : at, 1);
    }
  }

  // ---------------------------------------------------------------- one step
  // before: the career as it was. next: a copy that has moved on and is about to be
  // saved. match: what was played, when a match is what moved it. events: what
  // js/careershow.js saw happen to somebody, kept as deeds. Changes next.past and returns
  // the milestones reached, the biggest first. Called again for a match it has had
  // already, it does nothing with it.
  H.track = function (before, next, match, events) {
    const p = next.past;
    if (!obj(p) || p.v !== H.V) return []; // a newer game's: hands off
    const n = match ? Number(String(match.attempt).replace(/\D/g, '')) || count(next.seq) : count(next.seq);
    const now = { n, d: H.today() };
    const from = { ch: word(next.chapter) ? next.chapter : undefined };
    const at = (o) => Object.assign({}, now, o);

    // Who came and who went.
    const was = members(before);
    const is = members(next);
    const them = theirs(before);
    for (const id of is) {
      if (was.includes(id)) continue;
      const q = (p.people[id] = p.people[id] || {});
      // j: signed, r: came back. The first day is never written over.
      if (q.l || has(before.people, id)) {
        q.back = count(q.back) + 1;
        q.r = at(from);
      } else q.j = at(from);
      delete q.l;
      if (p.theirs[id] && (p.theirs[id].i || them.includes(id))) p.theirs[id].b = at();
    }
    for (const id of was) if (!is.includes(id)) (p.people[id] = p.people[id] || {}).l = at(Object.assign({ g: statOf(before, id, 'games') }, from));
    for (const id of theirs(next)) {
      if (them.includes(id)) continue;
      const signed = list(next.rivalSigned).find((q) => q.id === id);
      if (!signed) continue; // only filling a place
      const q = (p.theirs[id] = p.theirs[id] || {});
      q.i = at(from);
      q.how = signed.how === 'pack' ? 'pack' : 'own';
      delete q.b;
      delete q.for;
      if (q.how === 'pack' && next.signing && next.signing.rival === id && star(next.signing.you)) q.for = next.signing.you;
    }
    const name = captainName(next);
    if (name && name !== captainName(before)) p.captains = p.captains.concat(at({ name })).slice(-H.CAPTAINS);

    // Where the road has been.
    const place = (id) => (p.places[id] = p.places[id] || {});
    if (safe(next.chapter) && !place(next.chapter).i) place(next.chapter).i = now;
    let cleared = false;
    for (const id of Object.keys(next.chapters)) {
      const done = (s) => has(s.chapters, id) && !!s.chapters[id] && s.chapters[id].cleared === true;
      if (!safe(id) || !done(next) || done(before)) continue;
      place(id).c = now;
      cleared = true;
    }
    const had = before.badges.map((b) => b.id);
    const badges = next.badges.map((b) => b.id).filter((id) => safe(id) && !had.includes(id));

    let news = [];
    if (match && !p.last.includes(n)) {
      news = play(p, before, next, match, now, badges, cleared);
      p.last = p.last.concat(n).slice(-8);
    }
    if (match) friends(p, before, next, now);
    deeds(p, next, match, events, now);
    const m = match && p.matches.find((q) => q.n === n && !q.o);
    for (const id of badges) p.cups[id] = Object.assign(at({ ch: match ? cut(match.ch, 16) : from.ch }), m && { t: m.t, k: m.k }, m && m.x && { w: m.x });
    return news;
  };
})();
