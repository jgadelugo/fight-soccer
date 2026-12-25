'use strict';
// Fight Soccer — Road to Legend: chemistry in one career, yours and the rival's.
// docs/legends/chemistry.md. js/career.js calls this once and hands over the helpers it
// needs, so saving and awarding stay in one place. The rules are js/chemistry.js.
(function () {
  const FS = window.FS;

  const TOLD = 3; // the most news there is after one match: the rest is in the bonds
  const SIDE_MATCHES = 2; // scouting and challenge matches between two story matches that count
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
  const num = (n) => NUM[n] || String(n);

  FS.CareerChem = function (career) {
    const { copy, star, mine, theirCard, foeCards, rivalSide, current, squadOf, rivalsOf, playing } = career;
    const C = FS.Chemistry;

    const isKeeper = (id) => !!star(id) && star(id).pos === 'gk';
    const known = (id) => id === 'captain' || !!star(id);
    const chemOf = (s) => s.chem || C.read(undefined, s);
    const members = (s) => ['captain'].concat(squadOf(s));
    const theirFour = (s) => [s.rival.gk, 'captain'].concat(s.rival.out);
    // The one you passed up, and their captain.
    const keen = (s) => (s.passed && star(s.passed) ? C.key('captain', s.passed) : null);

    // Those who were there from the beginning.
    function friends(s) {
      const first = FS.CareerChapters.list()[0];
      return squadOf(s).filter((id) => {
        const how = has(s.people, id) && obj(s.people[id]) && s.people[id].how;
        return !!how && (how.k === 'start' || how.k === 'gift' || (!!first && how.ch === first.id));
      });
    }
    const activeFor = (s, four) => C.active(chemOf(s).you, four, { lead: chemOf(s).lead, friends: friends(s), down: false });
    const activeTheirs = (s, four, down) => C.active(chemOf(s).them, four, { lead: keen(s), friends: [], down: !!down });
    const bare = (list) => list.map((q) => ({ id: q.id, a: q.a, b: q.b, tier: q.tier }));
    const yours = (s) => bare(activeFor(s, playing(s)));
    const theirs = (s, down) => bare(activeTheirs(s, theirFour(s), down));

    // A chapter that runs itself makes its own plan.
    function dress(s, plan) {
      const sides = plan && Array.isArray(plan.sides) ? plan.sides : [];
      const fourOf = (side) => [side.gk, 'captain'].concat(side.out || []);
      const [you, other] = sides;
      if (you && !you.duos) you.duos = bare(activeFor(s, fourOf(you).filter((id) => members(s).includes(id))));
      if (!other || other.duos) return;
      const captain = FS.Career.ready(s.rival.captain);
      const crew = rivalsOf(s);
      if (JSON.stringify(other.captain) === JSON.stringify(captain) && [other.gk].concat(other.out || []).every((id) => crew.includes(id))) {
        other.duos = bare(activeTheirs(s, fourOf(other), false));
      }
    }

    // ---------------------------------------------------------------- the suggested four
    const playsWith = (s, gk, out) => activeFor(s, [gk, 'captain'].concat(out)).filter((q) => C.DUOS[q.id].play);
    const worth = (s, gk, out) => Math.min(6, 3 * playsWith(s, gk, out).length);
    function why(s, gk, out) {
      const d = playsWith(s, gk, out).find((q) => out.includes(q.a) || out.includes(q.b));
      return d ? 'Keeps ' + C.DUOS[d.id].name + ' together: ' + mine(s, d.a).n + ' and ' + mine(s, d.b).n + '.' : '';
    }

    // ---------------------------------------------------------------- what a screen shows
    const lite = (id) => {
      const d = C.DUOS[id];
      return { id, name: d.name, icon: d.icon, color: d.color, text: d.text, counter: d.counter };
    };
    // Each card is made once for each view.
    const cardsOf = (s) => {
      const made = {};
      return (id) => made[id] || (made[id] = mine(s, id));
    };
    const theirCards = (s) => {
      const made = {};
      for (const q of foeCards(current(s), rivalSide(s.rival))) made[q.key] = q;
      return (id) => made[id] || (made[id] = theirCard(s, id));
    };

    // What it takes to add to each story.
    const ASK = {
      g: (n) => 'Make ' + num(n) + ' more goal' + (n > 1 ? 's' : '') + ' for each other',
      t: (n) => 'Both beat somebody with a skill move ' + num(n) + ' more time' + (n > 1 ? 's' : ''),
      d: (n) => 'Get ' + num(n) + ' more stop' + (n > 1 ? 's' : '') + ' each, in goal and in front',
      f: (n) => 'Win ' + num(n) + ' more fight' + (n > 1 ? 's' : '') + ' between them',
    };
    const START = 'Start both of them: +' + C.POINTS.played + ' a match, +' + C.POINTS.won + ' more for a win.';
    // How to go on, best first. blocked: they both start and their duo still sits out.
    function tips(rec, a, b, on, blocked) {
      const tier = C.tierOf(rec.x);
      const open = C.opened(rec, a, b);
      const next = tier < 3 ? C.TIERS[tier + 1] : null;
      const out = [];
      if (!on) out.push(START);
      else if (blocked) out.push('Put them first to switch their duo on.');
      // The duo closest to opening, of those that are not.
      const share = (id) => Math.min(1, rec[C.DUOS[id].story] / C.DUOS[id].need);
      const d = C.kinds(a, b).filter((id) => !open.includes(id)).sort((p, q) => share(q) - share(p)).map((id) => C.DUOS[id])[0];
      const left = d ? d.need - rec[d.story] : 0;
      const points = next ? next.at - rec.x : 0;
      const more = points + ' more point' + (points > 1 ? 's' : '') + ' of bond';
      if (d && !open.length) {
        if (left > 0) out.push(ASK[d.story](left) + (tier ? ' to open ' : ' and reach ' + C.TIERS[1].name + ' to open ') + d.name + '.');
        else out.push(more + ' and ' + d.name + ' opens.');
      }
      if (next) {
        const gets = next.n === 1 ? '.' : next.n === 2 ? ': their duo hits harder.' : ': their duo comes round sooner.';
        out.push(more + ' and they are ' + next.name + gets);
      }
      if (d && open.length && left > 0) out.push(ASK[d.story](left) + ' to open ' + d.name + '.');
      if (next && on) {
        const back = [a, b].some(isKeeper);
        out.push(back ? 'Stops at both ends and a clean sheet are the quickest way up.' : 'Goals for each other, ' + C.POINTS.goal + ' a time, are the quickest way up.');
      }
      if (!next && !out.length) out.push('As far as it goes. Start them and let it show.');
      return out.slice(0, 3);
    }

    const BLANK = { x: 0, n: 0, w: 0, g: 0, t: 0, d: 0, f: 0, u: 0, k: null };
    function bondOf(book, key, card, on, say) {
      const rec = has(book, key) ? book[key] : BLANK;
      const [a, b] = C.ids(key);
      const n = C.tierOf(rec.x);
      const at = C.TIERS[n];
      const next = n < 3 ? C.TIERS[n + 1] : null;
      const open = C.opened(rec, a, b);
      return {
        key, who: [card(a), card(b)], x: rec.x, tier: Object.assign({}, at),
        next: next && { name: next.name, at: next.at, left: next.at - rec.x },
        along: next ? Math.min(1, Math.max(0, (rec.x - at.at) / (next.at - at.at))) : 1,
        games: rec.n, wins: rec.w, fired: rec.u,
        story: C.kinds(a, b).map((id) => {
          const d = C.DUOS[id];
          return Object.assign(lite(id), { how: d.how, have: Math.min(rec[d.story], d.need), need: d.need, open: open.includes(id) });
        }),
        duo: open.includes(rec.k) ? rec.k : open[0] || null, on, tips: say(rec, a, b),
      };
    }
    // One of your pairs. duos: what plays with this four.
    function yourBond(s, key, card, four, duos) {
      const [a, b] = C.ids(key);
      const on = four.includes(a) && four.includes(b);
      const playsNow = duos.some((q) => q.key === key && C.DUOS[q.id].play);
      const bond = bondOf(chemOf(s).you, key, card, on, (rec) => tips(rec, a, b, on, on && !playsNow && C.opened(rec, a, b).length > 0));
      const mate = a === 'captain' ? b : b === 'captain' ? a : null;
      if (mate && friends(s).includes(mate)) bond.story.push(Object.assign(lite('friends'), { how: C.DUOS.friends.how, have: 0, need: 0, open: bond.tier.n >= 1 }));
      return bond;
    }
    const duoView = (card) => (q) => Object.assign({ key: q.key, who: C.ids(q.key).map(card), tier: q.tier }, lite(q.id));
    const byStrength = (p, q) => q.x - p.x || q.on - p.on || (p.key < q.key ? -1 : 1);
    function keysOf(ids) {
      const out = [];
      ids.forEach((a, i) => {
        for (const b of ids.slice(i + 1)) if (C.kinds(a, b).length) out.push(C.key(a, b));
      });
      return out;
    }
    const sumOf = (book, four) => keysOf(four).reduce((n, k) => n + (has(book, k) ? book[k].x : 0), 0);
    // What changes from the line-up as it is to another four.
    function change(s, four, now) {
      const then = activeFor(s, four);
      // The picture of old friends is for show: which two are in it changes nothing.
      const differs = (list) => (q) => !list.some((o) => o.id === q.id && (o.key === q.key || q.id === 'friends'));
      const book = chemOf(s).you;
      return {
        duos: then,
        gain: then.filter(differs(now)).map((q) => Object.assign(lite(q.id), { key: q.key })),
        lose: now.filter(differs(then)).map((q) => Object.assign(lite(q.id), { key: q.key })),
        bond: sumOf(book, four) - sumOf(book, playing(s)),
      };
    }

    function view(s) {
      const chem = chemOf(s);
      const four = playing(s);
      const card = cardsOf(s);
      const now = activeFor(s, four);
      const pairs = keysOf(members(s))
        .filter((k) => has(chem.you, k) || C.ids(k).every((id) => four.includes(id)))
        .map((k) => yourBond(s, k, card, four, now))
        .sort(byStrength);
      const swaps = {};
      for (const b of s.team.bench) {
        swaps[b] = {};
        for (const out of isKeeper(b) ? [s.team.gk] : s.team.out) {
          const c = change(s, four.map((id) => (id === out ? b : id)), now);
          swaps[b][out] = { gain: c.gain, lose: c.lose, bond: c.bond };
        }
      }

      const other = theirCards(s);
      const them = theirFour(s);
      const duos = activeTheirs(s, them, false);
      const watch = (rec, a, b) => {
        const d = duos.find((q) => q.key === C.key(a, b));
        return [d ? C.DUOS[d.id].counter : 'Nothing between them to worry about yet.'];
      };
      return {
        tiers: C.TIERS.map((t) => Object.assign({}, t)),
        pairs, duos: now.map(duoView(card)), lead: chem.lead, swaps,
        rival: { pairs: keysOf(them).map((k) => bondOf(chem.them, k, other, true, watch)).sort(byStrength), duos: duos.map(duoView(other)) },
      };
    }

    // A line-up that is not chosen yet. want: { gk, out: [id, id] }
    function preview(s, want) {
      if (!obj(want)) return null;
      const gk = want.gk || s.team.gk;
      const out = want.out || s.team.out;
      const have = squadOf(s);
      if (!Array.isArray(out) || out.length !== 2 || out[0] === out[1]) return null;
      if (!isKeeper(gk) || !have.includes(gk) || !out.every((id) => have.includes(id) && !isKeeper(id))) return null;
      const four = [gk, 'captain'].concat(out);
      const card = cardsOf(s);
      const c = change(s, four, activeFor(s, playing(s)));
      return {
        duos: c.duos.map(duoView(card)), gain: c.gain, lose: c.lose, bond: c.bond,
        pairs: keysOf(four).map((k) => yourBond(s, k, card, four, c.duos)).sort(byStrength),
      };
    }

    // ---------------------------------------------------------------- full time
    // The story that suits two of theirs, from what they are best at.
    function suits(card, a, b) {
      if (isKeeper(a) || isKeeper(b)) return 'd';
      const [p, q] = [card(a).stats, card(b).stats];
      const best = [['g', (p.spd + p.pas + q.spd + q.pas) / 2], ['t', p.skl + q.skl], ['f', p.str + q.str]];
      return best.reduce((x, y) => (y[1] > x[1] ? y : x))[0];
    }
    // What the duos did, as the match counted it. Theirs only when it was them.
    function fired(r, books, pairs, meeting) {
      const list = obj(r.chem) && Array.isArray(r.chem.duos) ? r.chem.duos : [];
      const out = [];
      for (const q of list) {
        if (!obj(q) || (q.team !== 0 && q.team !== 1) || !has(C.DUOS, q.id) || !Number.isInteger(q.fired) || q.fired <= 0) continue;
        const n = Math.min(q.fired, 99);
        const book = books[q.team];
        if ((q.team === 0 || meeting) && has(book, q.key) && pairs[q.team].includes(q.key)) book[q.key].u = Math.min(9999, book[q.key].u + n);
        out.push({ id: q.id, name: C.DUOS[q.id].name, icon: C.DUOS[q.id].icon, n, you: q.team === 0 });
      }
      return out;
    }

    // Puts one result onto n, both books. was: the career before it.
    function finish(n, was, open, r, replay) {
      if (replay) return null;
      const chem = n.chem || C.read(undefined, was);
      n.chem = chem;
      if (chem.last === open.id || n.scouted > SIDE_MATCHES) return null;
      const meeting = n.totals.w + n.totals.l === was.totals.w + was.totals.l + 1;
      const report = r.report || null;
      const four = open.keys.filter(known);
      const got = C.earn(chem.you, four, { report, side: 0, won: r.winner === 0, rival: meeting });

      let them = { book: chem.them, gains: [] };
      if (meeting) {
        const side = open.own ? [open.plan.sides[1].gk].concat(open.plan.sides[1].out) : open.them;
        them = C.earn(chem.them, [side[0], 'captain'].concat(side.slice(1)).filter(known), { report, side: 1, won: r.winner === 1, rival: true, keen: keen(was) });
      } else if (!open.scout && !open.challenge) {
        // They play one of their own, and never get further with each other than you have.
        const crew = theirFour(was);
        const card = theirCards(was);
        const story = {};
        for (const k of keysOf(crew)) story[k] = suits(card, ...C.ids(k));
        const cap = Object.keys(got.book).reduce((a, k) => Math.max(a, got.book[k].x), 0);
        them = C.away(chem.them, crew, { story, keen: keen(was), cap });
      }

      const books = [got.book, them.book];
      const goes = fired(r, books, [got.gains.map((g) => g.key), them.gains.map((g) => g.key)], meeting);
      n.chem = { v: 1, last: open.id, lead: chem.lead, you: books[0], them: books[1] };

      const card = cardsOf(n);
      const now = activeFor(n, playing(n));
      const told = (k, key, tier, duo) => ({ k, pair: yourBond(n, key, card, playing(n), now), tier: Object.assign({}, C.TIERS[tier]), duo });
      const news = got.news.map((q) => told(q.k, q.key, q.tier, q.duo && lite(q.duo)));
      const early = friends(n);
      for (const g of got.gains) {
        const [a, b] = C.ids(g.key);
        const old = (a === 'captain' && early.includes(b)) || (b === 'captain' && early.includes(a));
        if (old && g.before.tier < 1 && g.after.tier >= 1) news.push(told('duo', g.key, g.after.tier, lite('friends')));
      }
      // Four who always play together get there together, and nobody wants six parties in
      // a row: what matters most comes first, and of the first small step only one is told.
      const rank = (q) => (q.k === 'tier' ? [0, 1, 7, 9][q.tier.n] : q.duo.id === 'friends' ? 8 : 10);
      const small = news.filter((q) => rank(q) === 1 && !news.some((o) => o.k === 'duo' && o.pair.key === q.pair.key))[0];
      const parties = news
        .filter((q) => rank(q) > 1 || q === small)
        .sort((p, q) => rank(q) - rank(p))
        .slice(0, TOLD);
      const gains = got.gains
        .map((g) => Object.assign({ key: g.key, who: C.ids(g.key).map(card) }, g))
        .sort((p, q) => q.gained - p.gained || (p.key < q.key ? -1 : 1));
      return { gains, news: parties, fired: goes };
    }

    // ---------------------------------------------------------------- for chapters and others
    function sideFacts(book, duos) {
      return {
        duos,
        pairs: Object.keys(book).sort().map((key) => {
          const r = book[key];
          const [a, b] = C.ids(key);
          const open = C.opened(r, a, b);
          return { key, a, b, x: r.x, tier: C.tierOf(r.x), games: r.n, wins: r.w, fired: r.u, duo: open.includes(r.k) ? r.k : open[0] || null, open };
        }),
      };
    }
    function facts(s) {
      const chem = chemOf(s);
      return { v: 1, you: sideFacts(chem.you, yours(s)), rival: sideFacts(chem.them, theirs(s, false)) };
    }

    // c.chem. get(): the career as it is. choose(f): js/career.js's change, saved.
    function api(get, choose) {
      let waiting = []; // news not celebrated yet, and whose it is
      return {
        view: () => (get() ? view(get()) : null),
        pair(a, b) {
          const s = get();
          if (!s || !known(a) || !known(b) || !C.kinds(a, b).length) return null;
          const key = C.key(a, b);
          const crew = members(s);
          if (!has(chemOf(s).you, key) && !(crew.includes(a) && crew.includes(b))) return null;
          return yourBond(s, key, cardsOf(s), playing(s), activeFor(s, playing(s)));
        },
        preview: (want) => (get() ? preview(get(), want) : null),
        lead: (key, duoId) =>
          !!choose((n) => {
            const chem = (n.chem = chemOf(n));
            if (key === null) {
              chem.lead = null;
              return true;
            }
            if (!has(chem.you, key)) return null;
            const [a, b] = C.ids(key);
            const rec = chem.you[key];
            const picked = duoId === undefined || duoId === null ? (C.opened(rec, a, b).length ? rec : null) : C.pick(rec, a, b, duoId);
            if (!picked) return null;
            chem.you[key] = picked;
            chem.lead = key;
            return true;
          }),
        tell(done) {
          const s = get();
          if (s && done) for (const q of done.news) waiting.push({ career: s.id, news: copy(q) });
        },
        news() {
          const s = get();
          const out = waiting.filter((q) => !!s && q.career === s.id).map((q) => q.news);
          waiting = [];
          return out;
        },
        facts: () => (get() ? facts(get()) : null),
      };
    }

    return { yours, theirs, dress, worth, why, finish, view, facts, api };
  };
})();
