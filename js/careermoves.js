'use strict';
// Fight Soccer — Rookie careers: who may use which move, and how a legendary one is
// earned. Pure: nothing is kept or drawn, and nothing given is changed.
// docs/legends/powers-interface.md
(function () {
  const FS = window.FS;
  const M = FS.MoveList;
  const C = (FS.CareerMoves = {});

  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const has = (o, k) => obj(o) && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const own = (o, k) => (has(o, k) ? o[k] : undefined);
  const list = (v) => (Array.isArray(v) ? v : []);
  const MOST = 1e9;
  const num = (v) => (Number.isFinite(v) && v > 0 ? Math.min(MOST, Math.floor(v)) : 0);
  const STATS = ['uses', 'good', 'goals', 'assists', 'saves', 'wins'];
  const KEYS = M.STARS.concat('captain');
  // Everything a career may hold: the moves, and the upgrades of the stars.
  const IDS = M.STARS.reduce((a, s) => a.concat(M.of(s).map((q) => q.id), M.evo(s)), M.of('captain').map((q) => q.id));
  const TAGS = 8; // the different things a feat may remember

  C.STATS = STATS;
  C.IDS = IDS;

  // ---------------------------------------------------------------- where it was
  const chapter = (s) => typeof s === 'string' && /^[\w-]{1,24}$/.test(s) && s !== '__proto__';
  // { ch, foe }, foe '' when only the city is known. null: nothing is known.
  C.at = (v) => (obj(v) && chapter(v.ch) ? { ch: v.ch, foe: typeof v.foe === 'string' ? v.foe.slice(0, 40) : '' } : null);
  const rec = (v) => C.at(v) || {};

  // ---------------------------------------------------------------- the data
  C.fresh = () => ({ eq: {}, ch: {}, seen: [], got: {}, use: {} });

  // A newer game's keys are kept, when they are small plain data.
  function extra(from, to, known) {
    let left = 20;
    for (const k of Object.keys(from)) {
      if (known.includes(k) || k === '__proto__' || k === 'constructor' || k === 'prototype' || left <= 0) continue;
      let text;
      try {
        text = JSON.stringify(from[k]);
      } catch (e) {
        continue;
      }
      if (text === undefined || text.length > 4000) continue;
      to[k] = JSON.parse(text);
      left--;
    }
    return to;
  }
  const word = (s) => typeof s === 'string' && s !== '' && s.length <= 40;
  const tagsOf = (a) => [...new Set(list(a).filter(word))].sort().slice(0, TAGS);
  const BY = ['', 'feat', 'easy'];
  const challenge = (q) =>
    extra(q, { n: num(own(q, 'n')), tags: tagsOf(own(q, 'tags')), easy: num(own(q, 'easy')), by: BY.includes(own(q, 'by')) ? q.by : '' }, ['n', 'tags', 'easy', 'by']);
  function record(q) {
    const out = {};
    for (const k of STATS) out[k] = num(own(q, k));
    for (const k of ['first', 'foil']) if (obj(own(q, k))) out[k] = rec(q[k]);
    return out;
  }
  const mine = (key, id) => !!M.get(id) && M.get(id).star === key;

  // Never null. What it does not know it leaves out.
  C.read = function (raw) {
    const P = C.fresh();
    if (!obj(raw)) return P;
    for (const key of KEYS) {
      const id = own(own(raw, 'eq'), key);
      if (mine(key, id)) P.eq[key] = id;
      const q = own(own(raw, 'ch'), key);
      if (obj(q)) P.ch[key] = challenge(q);
    }
    const seen = new Set(list(own(raw, 'seen')));
    P.seen = IDS.filter((id) => seen.has(id)).sort();
    for (const id of IDS) {
      const g = own(own(raw, 'got'), id);
      if (obj(g)) P.got[id] = rec(g);
      const u = own(own(raw, 'use'), id);
      if (obj(u)) P.use[id] = record(u);
    }
    return extra(raw, P, ['eq', 'ch', 'seen', 'got', 'use']);
  };

  // ---------------------------------------------------------------- what may be used
  const by = (P, key) => {
    const q = own(own(P, 'ch'), key);
    return q && (q.by === 'feat' || q.by === 'easy') ? q.by : '';
  };
  // A captain's copy of somebody's move needs that somebody in the album.
  const known = (q, ctx) => !q.from || q.free || list(ctx && ctx.stars).includes(q.from.split('.')[0]);
  const usable = (P, q, level, ctx) => level >= q.slot && known(q, ctx) && (q.slot !== 10 || !!by(P, q.star));

  C.open = (P, key, level, ctx) => M.of(key).filter((q, i) => i === 0 || usable(P, q, level, ctx)).map((q) => q.id);
  C.equipped = function (P, key, level, ctx) {
    const wish = own(own(P, 'eq'), key);
    return C.open(P, key, level, ctx).includes(wish) ? wish : M.first(key);
  };
  C.equip = function (P, key, id, level, ctx) {
    if (!C.open(P, key, level, ctx).includes(id)) return null;
    const out = C.read(P);
    out.eq[key] = id;
    return out;
  };

  // The move somebody with nobody to choose for them plays with.
  C.foe = function (key, level, seed, ctx) {
    // Whoever chooses for them has no challenge to finish: level 10 is enough.
    const open = M.of(key).filter((q, i) => i === 0 || (level >= q.slot && known(q, ctx)));
    if (!open.length) return null;
    let h = 2166136261;
    for (const c of String(key) + ':' + String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    return open[((h ^ (h >>> 13)) >>> 0) % open.length].id;
  };

  // ---------------------------------------------------------------- the upgrade
  // Does this pick do anything on this move? It belongs to the original; a switched
  // move says what still works on it (js/moves.js).
  C.awake = function (star, id, pick) {
    const q = M.get(id);
    if (!q || !pick) return false;
    if (q.slot === 1) return true;
    if (!star || !FS.Moves || !FS.Moves.arm) return false;
    const a = FS.Moves.arm(star, id);
    const s = a && a.sig;
    return !!(s && s.evoOf && list(s.evoOk).includes(pick));
  };
  const rookie = (key) => (key !== 'captain' && FS.CareerRookie ? FS.CareerRookie.star(key) : null);

  // ---------------------------------------------------------------- earning
  const nameOf = (id) => {
    const q = M.get(id);
    if (q) return q.name;
    const s = FS.STARS.find((o) => M.evo(o.id) === id);
    return s ? s.n + ' upgrade' : id;
  };
  const iconOf = (id) => (M.get(id) ? M.get(id).icon : '⬆️');
  const TEXT = {
    seen: (n) => 'New move spotted: ' + n,
    first: (n) => 'First time: ' + n,
    foil: (n) => 'Foil card: ' + n,
    earned: (n) => 'New card: ' + n,
    challenge: (n) => 'Challenge done: ' + n,
  };
  const tell = (news, k, key, id) => news && news.push({ k, key, id, text: TEXT[k](nameOf(id)), icon: iconOf(id) });
  const lineKey = (q) => (obj(q) && KEYS.includes(q.key) ? q.key : null);

  function earn(P, key, id, at, news) {
    if (has(P.got, id)) return;
    P.got[id] = rec(at);
    tell(news, 'earned', key, id);
  }
  // What a level or a pick has earned, put into P.got once.
  function grant(P, crew, at, news) {
    for (const c of list(crew)) {
      const key = lineKey(c);
      if (!key) continue;
      const level = num(c.level);
      // A captain's copy of somebody's move waits for that star: nothing is known of the album here.
      for (const q of M.of(key)) if (level >= q.slot && (!q.from || q.free) && (q.slot !== 10 || by(P, key))) earn(P, key, q.id, at, news);
      if (key !== 'captain' && c.evo && level >= M.EVO_LEVEL) earn(P, key, M.evo(key), at, news);
    }
    return P;
  }
  C.sync = (P, crew, at) => grant(C.read(P), crew, at, null);

  // ---------------------------------------------------------------- one match
  function progress(P, c, lines, tally, news) {
    const key = c.key;
    const F = M.FEATS && M.FEATS[key];
    if (!F || num(c.level) < 9 || by(P, key)) return;
    const q = P.ch[key] || (P.ch[key] = challenge({}));
    const most = (k) => lines.reduce((a, l) => Math.max(a, num(l[k])), 0);
    if (F.feat.by === 'tag') {
      q.tags = tagsOf(q.tags.concat(...lines.map((l) => list(l.tags))));
      q.n = Math.min(F.feat.need, q.tags.length);
    } else q.n = Math.min(F.feat.need, q.n + most('feat'));
    // `saves` in a line is by the move only: every save of his is in the tally.
    const t = obj(tally) ? tally : {};
    const did =
      F.easy.k === 'saves' ? (tally ? num(t.saves) : most('saves'))
      : F.easy.k === 'recoveries' ? (lines.length ? most('recoveries') : num(t.steals) + num(t.blocks))
      : most('target');
    q.easy = Math.min(F.easy.need, q.easy + did);
    q.by = q.n >= F.feat.need ? 'feat' : q.easy >= F.easy.need ? 'easy' : '';
    if (q.by) tell(news, 'challenge', key, M.of(key).find((o) => o.slot === 10).id);
  }

  // One finished match. crew: yours, with the levels after it. lines: js/movetrack.js,
  // both sides. tallies: { key: Tally line } of yours.
  C.after = function (P, crew, lines, tallies, at) {
    const out = C.read(P);
    const news = [];
    const all = list(lines).filter((l) => lineKey(l) && mine(l.key, l.id));
    const see = (key, id) => {
      if (out.seen.includes(id)) return;
      out.seen = out.seen.concat(id).sort();
      tell(news, 'seen', key, id);
    };
    for (const l of all) {
      if (!num(l.uses)) continue;
      see(l.key, l.id);
      if (l.key !== 'captain' && l.evo && C.awake(rookie(l.key), l.id, l.evo)) see(l.key, M.evo(l.key));
    }
    const yours = all.filter((l) => l.team === 0);
    for (const c of list(crew)) {
      if (lineKey(c)) progress(out, c, yours.filter((l) => l.key === c.key), own(tallies, c.key), news);
    }
    grant(out, crew, at, news);
    for (const l of yours) {
      if (!num(l.uses)) continue;
      // It went off, so it was open to him.
      if (l.key === 'captain') earn(out, l.key, l.id, at, news);
      const good = ['good', 'goals', 'assists', 'saves', 'wins'].some((k) => num(l[k]));
      const note = (id) => {
        const u = out.use[id] || (out.use[id] = record({}));
        for (const k of STATS) u[k] = Math.min(MOST, u[k] + num(l[k]));
        if (!u.first) {
          u.first = rec(at);
          tell(news, 'first', l.key, id);
        }
        // A foil is a card he has, made to shine by a play that came off.
        if (good && !u.foil && has(out.got, id)) {
          u.foil = rec(at);
          tell(news, 'foil', l.key, id);
        }
      };
      note(l.id);
      if (l.key !== 'captain' && l.evo && C.awake(rookie(l.key), l.id, l.evo)) note(M.evo(l.key));
    }
    return { P: out, news };
  };

  // ---------------------------------------------------------------- the screen
  // The permanent album by move id, however it is given: its text, its data or its view.
  function collected(album) {
    let a = album;
    if (typeof a === 'string') {
      try {
        a = JSON.parse(a);
      } catch (e) {
        a = null;
      }
    }
    const out = {};
    if (!obj(a)) return out;
    if (Array.isArray(a.stars)) {
      for (const s of a.stars) for (const e of list(s && s.entries)) {
        out[e.id] = { seen: e.state !== 'hidden', got: e.state === 'got' || e.state === 'foil', foil: e.state === 'foil', uses: num(e.facts && e.facts.uses) };
      }
    } else if (FS.PowerAlbum && FS.PowerAlbum.card) {
      const data = FS.PowerAlbum.read(a);
      for (const id of M.ENTRIES) {
        const c = FS.PowerAlbum.card(data, id);
        if (c) out[id] = c;
      }
    }
    return out;
  }

  const kindOf = (q) => (q.slot === 10 ? 'legend' : q.from ? 'own' : 'core');
  const WORDS = ['tip', 'act', 'warn', 'weak', 'beat', 'clue'];

  // who: { key, star, level, evo: pickId | null, evoCard, special: { name, tip, icon } }
  C.view = function (P, who, ctx, album) {
    if (!obj(who) || !KEYS.includes(who.key)) return null;
    const data = C.read(P);
    const key = who.key;
    const level = num(who.level) || 1;
    const star = who.star || rookie(key) || {};
    const special = obj(who.special) ? who.special : null;
    const equipped = C.equipped(data, key, level, ctx);
    const open = C.open(data, key, level, ctx);
    const cards = collected(album);
    const done = by(data, key);
    const moves = M.of(key).map((q) => {
      const card = cards[q.id] || {};
      const use = data.use[q.id];
      const isOpen = open.includes(q.id);
      let lock = '';
      if (!isOpen) {
        if (level < q.slot) lock = 'Reach level ' + q.slot;
        else if (!known(q, ctx)) {
          const s = FS.STARS.find((o) => o.id === q.from.split('.')[0]);
          lock = 'Sign ' + (s ? s.n : 'its star') + ' first';
        } else lock = 'Finish the challenge';
      }
      const got = has(data.got, q.id) || !!card.got;
      const o = { id: q.id, slot: q.slot, kind: kindOf(q), name: q.name, icon: q.icon };
      for (const k of WORDS) o[k] = q[k] || '';
      if (special && (q.id === 'c.basic' || q.id === 'c.full')) {
        o.name = q.id === 'c.full' ? special.name + ' MAX' : special.name;
        o.icon = special.icon || q.icon;
        if (q.id === 'c.basic' && special.tip) o.tip = special.tip;
      }
      return Object.assign(o, {
        state: q.id === equipped ? 'on' : isOpen ? 'open' : 'locked',
        lock,
        note: !isOpen && card.got ? 'Collected · ' + lock + ' this career' : '',
        seen: got || data.seen.includes(q.id) || !!card.seen,
        got,
        foil: !!(use && use.foil) || !!card.foil,
        uses: Math.max(use ? use.uses : 0, num(card.uses)),
      });
    });

    const pick = level >= M.EVO_LEVEL ? who.evo || null : null;
    const evoCard = (pick && obj(who.evoCard) && who.evoCard) || {};
    const works = pick ? M.of(key).filter((q) => C.awake(star, q.id, pick)).map((q) => q.id) : [];
    const evo = {
      level: M.EVO_LEVEL,
      state: level < M.EVO_LEVEL ? 'none' : !pick ? 'pick' : works.includes(equipped) ? 'on' : 'asleep',
      name: evoCard.name || '',
      icon: evoCard.icon || '⬆️',
      text: evoCard.text || '',
      works,
    };

    const F = (M.FEATS && M.FEATS[key]) || { feat: { text: '', need: 1 }, easy: { text: '', need: 1 } };
    const q = data.ch[key] || challenge({});
    const bar = (o, n) => ({ text: o.text, n: Math.min(o.need, n), need: o.need });
    return {
      key,
      n: star.n || '',
      pos: star.pos || '',
      level,
      equipped,
      moves,
      evo,
      challenge: { state: done ? (level >= 10 ? 'done' : 'banked') : level >= 9 ? 'open' : 'locked', by: done, feat: bar(F.feat, q.n), easy: bar(F.easy, q.easy) },
    };
  };
})();
