'use strict';
// Fight Soccer — Road to Legend: the career told back to the player. It reads the save,
// with what js/careerhistory.js remembers in it, and makes what the Passport, the
// profiles and the rivalry screen show. docs/legends/career-passport.md
// Nothing is counted, kept or drawn here, and what the save does not know is left out
// or said to be unknown. js/career.js calls this once and hands over its helpers.
(function () {
  const FS = window.FS;
  const H = FS.CareerHistory;
  const Ch = FS.CareerChapters;
  const MONTH = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  FS.CareerStory = function (career) {
    const { has, obj, star, isKeeper, me, them, mine, starCard, theirCard, readyCard, squadOf, rivalsOf, standing, current, record, tagsOf, wordsOf } = career;
    const list = (v) => (Array.isArray(v) ? v : []);
    const count = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
    const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
    const title = (t) => String(t || '').toUpperCase();
    // One from a newer game reads as if nothing were remembered.
    const past = (s) => (s.past && s.past.v === H.V ? s.past : H.read(Object.assign({}, s, { past: undefined })));
    const isWho = (s, k) => (k === 'captain' || !!star(k)) && has(s.people, k);
    const st = (s, k) => (s.people[k] && s.people[k].st) || {};

    // '4 DEC 2026', or '' when nobody wrote it down.
    function day(d) {
      if (!Number.isInteger(d) || d <= 0) return '';
      const t = new Date(d * 864e5);
      return t.getUTCDate() + ' ' + MONTH[t.getUTCMonth()] + ' ' + t.getUTCFullYear();
    }
    const infoOf = (id) => (Ch.get(id) ? Ch.info(Ch.get(id)) : null);
    const placeOf = (id) => (infoOf(id) ? infoOf(id).place : '');
    // Whoever wore the armband then: the captain's place outlives the captain.
    function captainAt(s, n) {
      const all = past(s).captains;
      let name = '';
      for (const q of all) if (!name || count(q.n) < n) name = q.name;
      return name || mine(s, 'captain').n;
    }
    const nameOf = (s, k, n) => (k === 'captain' ? (n === undefined ? mine(s, 'captain').n : captainAt(s, n)) : star(k) ? star(k).n : '');
    const who = (s, k, n) => (k && (k === 'captain' || star(k)) ? { key: k, name: nameOf(s, k, n) } : null);
    const theirName = (s, k) => (k === 'captain' ? readyCard(s.rival.captain).n : star(k) ? star(k).n : '');

    // ---------------------------------------------------------------- one match
    function matchView(s, m) {
      const n = m.o ? 0 : m.n;
      const at = (k) => (m.o && k === 'captain' ? { key: k, name: 'Your captain' } : who(s, k, n));
      const keeper = list(m.u).find((k) => k !== 'captain' && isKeeper(k)) || null;
      const goals = list(m.g).map((q) => Object.assign(at(q[0]), { assist: q[1] ? at(q[1]).name : '' }));
      const foe = m.rv ? them(s).name : m.k === 'boss' && m.cp ? m.cp : m.f || m.cp || '';
      const v = {
        id: 'm' + (m.o ? 'o' + m.ch + m.fx + m.n : m.n), day: day(m.d), old: !!m.o, chapter: m.ch, place: placeOf(m.ch), title: m.t || 'A MATCH', kind: m.k || '', foe, rival: !!m.rv, replay: !!m.rp,
        won: m.w === 1, score: m.s.slice(), pens: m.p ? m.p.slice() : null, cast: list(m.u).map(at),
        keeper: keeper ? Object.assign(at(keeper), { saves: count(m.sv) }) : null, goals, winner: m.x ? at(m.x) : null, theirs: m.tx ? theirName(s, m.tx) : '',
        best: m.mv ? at(m.mv) : null, tags: tagsOf(list(m.tg)), lines: [],
      };
      const say = (t) => v.lines.length < 3 && v.lines.push(t);
      const three = goals.find((g) => goals.filter((q) => q.key === g.key).length >= 3);
      const late = list(m.tg).includes('late');
      const n3 = three ? goals.filter((q) => q.key === three.key).length : 0;
      if (three && v.winner && v.winner.key === three.key) say(three.name + ' scored ' + n3 + ', the winner among them.');
      else if (v.winner) say(v.winner.name + (late ? ' won it at the death.' : ' scored the winner.'));
      else if (v.theirs) say(v.theirs + ' scored the one that hurt.');
      if (v.pens && v.keeper) say(v.keeper.name + ' was in goal for the penalties.');
      if (three && !(v.winner && v.winner.key === three.key)) say(three.name + ' scored ' + n3 + '.');
      if (v.keeper && v.keeper.saves >= 3) say(v.keeper.name + ' made ' + v.keeper.saves + ' saves.');
      if (!v.lines.length && v.best) say(v.best.name + ' was the best on the pitch.');
      if (!v.lines.length && goals.length) say(goals.map((g) => g.name).filter((q, i, a) => a.indexOf(q) === i).join(' and ') + ' scored.');
      return v;
    }

    // ---------------------------------------------------------------- milestones in words
    const MILE = {
      trophy: ['🏆', 'FIRST TROPHY', (q) => q.badge + ' goes on the shelf.'],
      win: ['🎉', 'FIRST WIN', () => 'Frame the ball. Then give it back.'],
      goal: ['⚽', 'FIRST GOAL OF THE CAREER', (q) => q.who + ' scored it. Remember the name.'],
      boss: ['👑', 'FIRST BOSS BEATEN', (q) => (q.foe || 'The boss') + ' needs a minute.'],
      derby: ['🔥', 'FIRST DERBY WIN', (q) => q.rival + ' want a recount.'],
      clean: ['🧤', 'FIRST CLEAN SHEET', (q) => 'Nothing got past ' + (q.who || 'your crew') + '.'],
      comeback2: ['🔄', 'THE GREAT COMEBACK', (q) => 'From ' + q.v + ' goals down to winners.'],
      comeback: ['🔄', 'COMEBACK WIN', () => 'Behind. Then very much not behind.'],
      pens: ['🎯', 'SHOOTOUT WINNERS', (q) => (q.who ? q.who + ' stood in goal. ' : '') + 'Everybody else hid.'],
      late: ['⏰', 'WON AT THE DEATH', (q) => (q.who || 'Somebody') + ' waited for the last seconds.'],
      streak: ['📈', 'DERBY STREAK', (q) => q.v + ' wins in a row against ' + q.rival + '.'],
      payback: ['😤', 'PAYBACK', (q) => 'After ' + q.v + ' defeats in a row by ' + q.rival + '.'],
      run5: ['🔥', 'FIVE WINS IN A ROW', () => 'People cross the street to say hello.'],
      run10: ['🚀', 'TEN WINS IN A ROW', () => 'People cross the street to hide.'],
    };
    const COUNTED = {
      games: ['📅', 'MATCHES', ['Still laughing at the same jokes.', 'Has a favorite seat on the bus.', 'Same socks since the first one.'], ['The bus driver knows all your names.', 'The cage has kept your shoe prints.']],
      goals: ['⚽', 'GOALS', ['The net has filed a complaint.', 'Keepers have started a support group.', 'Runs out of celebrations soon.'], ['Somebody owes the neighbours a window.', 'The scoreboard wants a day off.']],
      saves: ['🧤', 'SAVES', ['The gloves smell terrible. Worth it.', 'The ball is starting to take it personally.', 'Strikers wave politely now.'], ['Goalkeepers of the world salute you.', 'The goal feels very well looked after.']],
    };
    function mileView(s, e) {
      const m = e.n ? past(s).matches.find((q) => q.n === e.n && !q.o) : null;
      const badge = m && s.badges.find((b) => past(s).cups[b.id] && past(s).cups[b.id].n === e.n);
      const q = { v: count(e.v), who: e.w ? nameOf(s, e.w, e.n) : '', rival: them(s).name, foe: m && (m.cp || m.f), badge: badge ? badge.name : 'It' };
      const out = (icon, name, text) => ({ id: e.id, icon, title: name, text, key: e.w && isWho(s, e.w) ? e.w : null });
      if (has(MILE, e.id)) return out(MILE[e.id][0], MILE[e.id][1], MILE[e.id][2](q));
      const [a, k] = e.id.split('-');
      if (!has(COUNTED, k)) return null; // from a newer game
      const c = COUNTED[k];
      // The same words for the same milestone every time, and not for everybody.
      const line = (all) => all[Array.from(e.id).reduce((n, l) => n + l.charCodeAt(0), 0) % all.length];
      return a === 'crew' ? out(c[0], q.v + (k === 'games' ? ' MATCHES TOGETHER' : ' ' + c[1] + ' FOR THE CREW'), line(c[3])) : out(c[0], q.v + ' ' + c[1] + ' FOR ' + title(q.who), line(c[2]));
    }
    // What the full-time screen may celebrate: two at the most, the biggest first.
    // The rest is in the Passport.
    function celebrate(s, news) {
      const about = (e) => (has(COUNTED, e.id.split('-')[1]) ? e.id.split('-')[1] : e.id);
      // Ten matches for the crew are ten for everybody in it: said once.
      const once = list(news).filter((e, i, a) => a.findIndex((q) => about(q) === about(e)) === i);
      return once.map((e) => mileView(s, Object.assign({ n: s.past.last[s.past.last.length - 1] }, e))).filter(Boolean).slice(0, 2);
    }

    // ---------------------------------------------------------------- who came, and how
    const HOW = {
      start: () => 'In your crew from the start', captain: () => 'Your captain', rival: () => 'Won from your rival',
      pack: (p) => 'Signed from a pack' + (p ? ' in ' + p : ''), mission: (p) => 'Joined you' + (p ? ' in ' + p : ''), gift: () => 'A gift to your crew',
    };
    const howText = (how, place) => (has(HOW, how.k) ? HOW[how.k] : HOW.start)(place);
    function howOf(s, key) {
      const how = (s.people[key] && s.people[key].how) || { k: 'start' };
      return { k: how.k, place: placeOf(how.ch), text: howText(how, placeOf(how.ch)) };
    }
    const order = (id) => (infoOf(id) ? infoOf(id).order : 99);
    // Which match of a told chapter it was, for things nobody dated.
    const fixtureAt = (ch, fx) => {
      const i = Ch.get(ch) && !Ch.runsItself(Ch.get(ch)) ? Ch.get(ch).fixtures.findIndex((f) => f.id === fx) : -1;
      return i < 0 ? 50 : i;
    };

    // ---------------------------------------------------------------- the moments
    // One thing that happened, whatever it was. at: only for putting them in order.
    // q: how much it is worth telling, 0 to 100.
    const moment = (at, id, icon, name, text, tone, o) => Object.assign({ at, id, icon, title: name, text, tone, day: '', place: '', keys: [], match: null, also: [], old: false, q: 50 }, o);
    const when = (q, step) => [1, count(q.n), step];

    function matchMoment(s, m) {
      const p = past(s);
      const v = matchView(s, m);
      const miles = m.o ? [] : p.miles.filter((e) => e.n === m.n && !e.o).map((e) => mileView(s, e)).filter(Boolean);
      const won = m.o ? [] : s.badges.filter((b) => p.cups[b.id] && p.cups[b.id].n === m.n && !p.cups[b.id].o);
      const over = !m.o && p.places[m.ch] && p.places[m.ch].c && p.places[m.ch].c.n === m.n;
      const also = [];
      let head = null;
      const put = (icon, name, tone) => (head ? also.push({ icon, text: name }) : (head = { icon, name, tone }));
      if (over) put('🏆', title(v.place || v.title) + ' IS YOURS', 'gold');
      for (const b of won) put(b.icon, title(b.name), 'gold');
      if (v.won && m.k === 'boss') put('👑', title(v.foe) + ' BEATEN', 'gold');
      for (const q of miles) if (q.id !== 'trophy' && q.id !== 'boss') put(q.icon, q.title, m.rv ? 'rival' : 'plain');
      if (!v.won && m.rv && (m.k === 'cup' || m.k === 'boss')) put('💔', title(v.foe) + ' RUINED IT', 'rival');
      // What a milestone has said already is not said again.
      const SAID = { late: ['late'], clean: ['clean'], comeback: ['comeback', 'comeback2'], shootout: ['pens'] };
      const tag = list(m.tg).find((t) => !(SAID[t] || []).some((id) => miles.some((q) => q.id === id)));
      const [seen] = tag ? tagsOf([tag]) : [];
      if (seen) put(seen.icon, title(seen.text), m.rv ? 'rival' : 'plain');
      if (!head) put(m.rv ? '⚔️' : v.won ? '⚽' : '🌧️', title(v.title), m.rv ? 'rival' : 'plain');
      const text = (v.won ? 'Beat ' : 'Lost to ') + (v.foe || 'the other lot') + ' ' + v.score.join('-') + (v.pens ? ' (' + v.pens.join('-') + ' on penalties)' : '') + '.';
      const at = m.o ? [0, order(m.ch), m.k === 'challenge' ? 60 : fixtureAt(m.ch, m.fx), count(m.n)] : when(m, 1);
      return moment(at, v.id, head.icon, head.name, text, head.tone, { day: v.day, place: v.place, keys: v.cast.map((q) => q.key), match: v, also: also.slice(0, 3), old: v.old, q: m.q });
    }

    function comings(s) {
      const p = past(s);
      const out = [];
      for (const k of Object.keys(s.people)) {
        if (k === 'captain' || !star(k)) continue;
        const q = p.people[k] || {};
        const n = star(k).n;
        const how = howOf(s, k);
        const o = { keys: [k], q: 45 };
        const games = count(st(s, k).games);
        if (!games && !squadOf(s).includes(k)) continue; // came and went without a match
        if (q.r) out.push(moment(when(q.r, 2), 'back:' + k, '🔁', title(n) + ' IS BACK', 'Went away. Came back. Nobody asked.', 'crew', Object.assign({ day: day(q.r.d), place: placeOf(q.r.ch) }, o)));
        if (q.j) out.push(moment(when(q.j, 2), 'in:' + k, '✍️', title(n) + ' SIGNS', how.text + '.', 'crew', Object.assign({ day: day(q.j.d), place: placeOf(q.j.ch) }, o)));
        else if (how.k !== 'start' && s.people[k].how.ch) out.push(moment([0, order(s.people[k].how.ch), fixtureAt(s.people[k].how.ch, s.people[k].how.fx), 1e6], 'in:' + k, '✍️', title(n) + ' SIGNS', how.text + '.', 'crew', Object.assign({ place: how.place, old: true }, o)));
        if (q.l) out.push(moment(when(q.l, 3), 'out:' + k, '👋', title(n) + ' LEAVES', (count(q.l.g) ? 'After ' + many(q.l.g, 'match', 'matches') + ' for you.' : 'Never got to play. Kept the shirt.'), 'crew', Object.assign({ day: day(q.l.d), place: placeOf(q.l.ch) }, o)));
      }
      return out;
    }
    function signings(s) {
      const p = past(s);
      return Object.keys(p.theirs).filter((k) => star(k) && p.theirs[k].i).map((k) => {
        const q = p.theirs[k];
        const text = q.how === 'pack' ? (q.for && star(q.for) ? 'You picked ' + star(q.for).n + '. ' + them(s).name + ' picked up the phone.' : 'You said no. ' + them(s).name + ' said yes.') : them(s).name + ' found them without your help.';
        const at = q.i.o ? [0, order(q.i.ch), 55, 1e6] : when(q.i, 4);
        return moment(at, 'theirs:' + k, '🕵️', title(star(k).n) + ' JOINS THEM', text, 'rival', { day: day(q.i.d), place: placeOf(q.i.ch), old: !!q.i.o, q: 45, keys: isWho(s, k) ? [k] : [] });
      });
    }
    function travels(s) {
      const p = past(s);
      const out = [];
      for (const ch of Ch.list(FS.CareerRules.of(s))) {
        const q = p.places[ch.id];
        if (!q) continue;
        const i = Ch.info(ch);
        if (q.i) out.push(moment(q.i.o ? [0, i.order, -1, 0] : when(q.i, 6), 'at:' + ch.id, '🧳', 'WELCOME TO ' + title(i.place), i.name + '.', 'city', { day: day(q.i.d), place: i.place, old: !!q.i.o, q: 50 }));
        // Won before the Passport, in a match nobody wrote down.
        const known = p.matches.some((m) => m.ch === ch.id && m.k === 'boss' && m.w && m.o);
        if (q.c && q.c.o && !known) out.push(moment([0, i.order, 90, 0], 'won:' + ch.id, '🏆', title(i.place) + ' IS YOURS', 'Won before the Passport was printed.', 'gold', { place: i.place, old: true, q: 95 }));
      }
      p.captains.forEach((q, i) => {
        if (i && !q.o) out.push(moment(when(q, 5), 'cap:' + q.n, '🧢', title(q.name) + ' TAKES THE ARMBAND', 'A new captain. The armband still itches.', 'crew', { day: day(q.d), keys: ['captain'], q: 60 }));
      });
      return out;
    }
    // Pairs who became as close as it gets. The words are chemistry's own.
    function friends(s) {
      const C = FS.Chemistry;
      if (!C) return [];
      return past(s).miles.filter((e) => e.id.startsWith('bond-') && C.TIERS[e.v]).map((e) => {
        const keys = e.id.slice(5).split('|').filter((k) => isWho(s, k));
        if (keys.length < 2) return null;
        const t = C.TIERS[e.v];
        return moment(when(e, 1.5), e.id, t.icon, title(t.name), keys.map((k) => nameOf(s, k, e.n)).join(' and ') + '. No closer pair in any cage.', 'crew', { day: day(e.d), keys, q: 55 });
      }).filter(Boolean);
    }
    // ---------------------------------------------------------------- deeds
    // Ranks, moves, first tries and nicknames: what js/careershow.js saw. Those of one
    // match are one moment, the biggest named first, and it opens that match's ticket
    // when it is kept. What grew in training stands on its own, with no match.
    const captainWho = (s) => (s.captain.kind === 'custom' ? 'l:' + ((s.captain.legend || {}).lid || '') : 'r:' + s.captain.id);
    const titleOf = (id) => (FS.CareerTitles && FS.CareerTitles.get ? FS.CareerTitles.get(id) : null);
    const moveName = (q) => (q.id === 'c.full' ? 'FULL POWER' : q.id === 'c.basic' ? 'THEIR OWN SPECIAL' : q.name);
    const RANKS = [1, 3, 5, 7, 9, 10].map((l) => FS.CareerRules.rank(l));
    // Each says [icon, title, text], or nothing for what this game does not know.
    const DEED = {
      legend: { q: 70, say(e, name) {
        const q = FS.MoveList.get(e.id);
        return q && [q.icon, name + ' LEARNS ' + moveName(q), e.by === 'easy' ? 'Earned the steady way.' : 'Earned with the special challenge.'];
      } },
      title: { q: 65, say(e, name) {
        const q = titleOf(e.id);
        return q && [q.icon, name + ' IS ' + title(q.name), 'A new nickname.'];
      } },
      promo: { q: 50, say: (e, name) => RANKS.includes(e.id) && ['⭐', name + ' IS ' + (e.id === 'ELITE' ? '' : 'A ') + e.id, 'Reached level ' + e.to + '.'] },
      first: { q: 40, say(e, name) {
        const q = FS.MoveList.get(e.id);
        return q && [q.icon, name + ': ' + moveName(q) + ' WORKS', 'It came off for the first time.'];
      } },
    };
    function deedSaid(s, e) {
      if (!has(DEED, e.k) || !isWho(s, e.key)) return null;
      const said = DEED[e.k].say(e, title(e.key === 'captain' ? e.nm || mine(s, 'captain').n : star(e.key).n));
      return said ? { e, q: DEED[e.k].q, icon: said[0], title: said[1], text: said[2] } : null;
    }
    // keep: which deeds, or all of them.
    function deeds(s, keep) {
      const p = past(s);
      const groups = new Map();
      for (const e of list(p.deeds)) {
        // A championship has its own moment already.
        const t = (!keep || keep(e)) && deedSaid(s, e);
        if (!t) continue;
        const key = count(e.n) + (e.t ? 't' : 'm');
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(t);
      }
      return [...groups].map(([key, all]) => {
        all.sort((a, b) => b.q - a.q || count(b.e.to) - count(a.e.to));
        const [head, ...rest] = all;
        const { n, d, t } = head.e;
        const m = t ? null : p.matches.find((q) => q.n === n && !q.o);
        const v = m ? matchView(s, m) : null;
        const text = head.text + (t ? ' In training.' : '') + (rest.length ? ' And ' + rest.length + ' more.' : '');
        return moment([1, count(n), t ? 7 : 1.2], 'news:' + key, head.icon, head.title, text, 'crew', {
          day: day(d), place: v ? v.place : '', keys: [...new Set(all.map((q) => q.e.key))].slice(0, 4), match: v,
          also: rest.slice(0, 3).map((q) => ({ icon: q.icon, text: q.title })), q: head.q, news: true,
        });
      });
    }
    // news: only for telling deeds apart in here.
    const plain = (m) => (delete m.news, m);
    const inOrder = (all) => all.sort((a, b) => { for (let i = 0; i < 4; i++) { const d = (a.at[i] || 0) - (b.at[i] || 0); if (d) return d; } return 0; }).map((m) => (delete m.at, m));
    // Everything there is to tell, oldest first.
    const momentsOf = (s) => past(s).matches.map((m) => matchMoment(s, m)).concat(comings(s), signings(s), travels(s), friends(s), deeds(s));
    const timeline = (s) => inOrder(momentsOf(s).filter((m) => m.q >= 40 || m.old)).map(plain);

    // ---------------------------------------------------------------- the trophy room
    // kind: 'cup' a tournament, 'title' a whole chapter, 'boss', 'trophy', 'feat'.
    function trophies(s) {
      const p = past(s);
      const out = [];
      const words = {};
      for (const ch of Ch.list(FS.CareerRules.of(s))) Object.assign(words, wordsOf(s, ch));
      const matchOf = (n) => (n ? p.matches.find((m) => m.n === n && !m.o) : null);
      const trophy = (id, icon, name, kind, text, o) => Object.assign({ id, icon, name, kind, text, how: '', chapter: '', place: '', day: '', old: false, who: null, match: null }, o);
      for (const b of s.badges) {
        const q = p.cups[b.id] || { o: 1 };
        const ch = q.ch || H.placeOf(s, b.id) || '';
        const place = placeOf(ch);
        // A told chapter's own badge comes with its last match, which the save may know.
        const told = q.o && b.id === ch && p.matches.filter((m) => m.o && m.ch === ch && m.k === 'boss' && m.w).pop();
        const m = matchOf(q.n) || told || null;
        const over = p.places[ch] && p.places[ch].c && !q.o && p.places[ch].c.n === q.n;
        const v = m && matchView(s, m);
        const how = v ? 'Won ' + v.score.join('-') + (v.pens ? ' on penalties' : '') + ' against ' + (v.foe || 'the other lot') : q.t ? 'Won in ' + title(q.t) : place ? 'Won in ' + place : 'Won before the Passport was printed';
        out.push(trophy(b.id, b.icon, b.name, over || b.id === ch ? 'title' : (q.k || (m && m.k)) === 'cup' ? 'cup' : 'trophy', words[b.id] || '', {
          how, chapter: ch, place, day: day(q.d), old: !!q.o, who: v && v.winner ? v.winner : q.w ? who(s, q.w, q.n) : null, match: v,
        }));
      }
      // A chapter that gives no trophy of its own still counts as won.
      for (const ch of Ch.list(FS.CareerRules.of(s))) {
        const c = p.places[ch.id] && p.places[ch.id].c;
        if (!c || s.badges.some((b) => (p.cups[b.id] && p.cups[b.id].ch === ch.id) || H.placeOf(s, b.id) === ch.id)) continue;
        const i = Ch.info(ch);
        const m = matchOf(c.n);
        out.push(trophy('won:' + ch.id, '🏆', 'CHAMPIONS OF ' + title(i.place), 'title', i.name, { how: m ? 'Won in ' + title(m.t) : 'Won in ' + i.place, chapter: ch.id, place: i.place, day: day(c.d), old: !!c.o, match: m ? matchView(s, m) : null }));
      }
      const bosses = new Set();
      for (const m of p.matches) {
        if (m.k !== 'boss' || !m.w || m.rp || bosses.has(m.ch + ':' + m.fx)) continue;
        bosses.add(m.ch + ':' + m.fx);
        const v = matchView(s, m);
        out.push(trophy('boss:' + m.ch + ':' + m.fx, '👑', title(v.foe || v.title), 'boss', v.lines[0] || '', { how: 'Beaten ' + v.score.join('-') + (v.pens ? ' on penalties' : ''), chapter: m.ch, place: v.place, day: v.day, old: v.old, who: v.winner, match: v }));
      }
      for (const e of p.miles) {
        if (e.o || !(has(MILE, e.id) || e.id.startsWith('crew-')) || e.id === 'trophy' || e.id === 'boss') continue;
        const q = mileView(s, e);
        const m = matchOf(e.n);
        if (q) out.push(trophy('feat:' + e.id, q.icon, q.title, 'feat', q.text, { how: m ? 'In ' + title(m.t || 'a match') : '', chapter: m ? m.ch : '', place: m ? placeOf(m.ch) : '', day: day(e.d), who: e.w ? who(s, e.w, e.n) : null, match: m ? matchView(s, m) : null }));
      }
      return out;
    }

    // ---------------------------------------------------------------- the people
    const here = (s, k) => k === 'captain' || squadOf(s).includes(k);
    const everybody = (s) => Object.keys(s.people).filter((k) => isWho(s, k) && obj(s.people[k].st));
    // The two who get on best, out of what chemistry has counted. docs/legends/chemistry.md
    function partners(s) {
      const C = FS.Chemistry;
      const you = s.chem && s.chem.you;
      if (!C || !obj(you)) return null;
      const top = Object.keys(you)
        .map((pair) => ({ keys: pair.split('|'), x: count((you[pair] || {}).x), games: count((you[pair] || {}).n) }))
        .filter((q) => q.keys.length === 2 && q.keys.every((k) => isWho(s, k)) && q.games && C.tierOf(q.x) > 0)
        .sort((a, b) => b.x - a.x || b.games - a.games)[0];
      if (!top) return null;
      // Its card opens on the one who is not the captain.
      const keys = top.keys.sort((a, b) => (a === 'captain') - (b === 'captain'));
      return { id: 'duo', icon: '🤝', label: 'BEST PARTNERSHIP', key: keys[0], name: keys.map((k) => nameOf(s, k)).join(' & '), n: top.games, here: keys.every((k) => here(s, k)), text: C.TIERS[C.tierOf(top.x)].name + ', ' + many(top.games, 'match', 'matches') };
    }
    // The nickname somebody wears in this career, or null.
    function nick(s, key) {
      const t = s.titles;
      const q = t && t.v === 1 && t.on ? titleOf(t.on[key === 'captain' ? captainWho(s) : key]) : null;
      return q ? { icon: q.icon, name: q.name } : null;
    }

    // Who holds each of the crew's records. Nobody with nothing holds one, and the captain,
    // who plays every match, is nobody's favorite teammate but his own.
    function records(s) {
      const p = past(s);
      const all = everybody(s);
      const out = [];
      const best = (id, icon, label, f, text, from) => {
        const top = (from || all).map((k) => [k, count(f(k))]).filter((q) => q[1] > 0).sort((a, b) => b[1] - a[1] || here(s, b[0]) - here(s, a[0]) || count(st(s, b[0]).games) - count(st(s, a[0]).games))[0];
        if (top) out.push({ id, icon, label, key: top[0], name: nameOf(s, top[0]), n: top[1], here: here(s, top[0]), text: text(top[1]) });
      };
      const others = all.filter((k) => k !== 'captain');
      best('favorite', '💛', 'FAVORITE TEAMMATE', (k) => st(s, k).games, (n) => many(n, 'match', 'matches') + ' with your captain', others);
      // Longest here: from the start before anybody who came later. Nobody is guessed at.
      const came = (k) => (p.people[k] ? p.people[k].r || p.people[k].j : null);
      const since = (k) => (came(k) ? count(came(k).n) + 2 : howOf(s, k).k === 'start' ? 1 : null);
      const known = others.filter((k) => here(s, k) && since(k) !== null && count(st(s, k).games));
      const first = known.sort((a, b) => since(a) - since(b) || count(st(s, b).games) - count(st(s, a).games))[0];
      const unsure = others.some((k) => here(s, k) && since(k) === null) && !(first && since(first) === 1);
      if (first && !unsure) out.push({ id: 'longest', icon: '🕰️', label: 'LONGEST-SERVING', key: first, name: nameOf(s, first), n: count(st(s, first).games), here: true, text: since(first) === 1 ? 'Here since the first day' : 'Here since ' + (day(came(first).d) || 'long ago') });
      best('goals', '⚽', 'TOP SCORER', (k) => st(s, k).goals, (n) => many(n, 'goal'));
      best('assists', '🎁', 'MOST ASSISTS', (k) => st(s, k).assists, (n) => many(n, 'assist'));
      best('saves', '🧤', 'SAFEST HANDS', (k) => st(s, k).saves, (n) => many(n, 'save'));
      best('win', '⏰', 'MATCH WINNER', (k) => (p.people[k] || {}).win, (n) => many(n, 'winning goal'));
      best('derby', '🔥', 'DERBY HERO', (k) => (p.people[k] || {}).rg, (n) => many(n, 'goal') + ' against ' + them(s).name);
      best('fights', '🥊', 'HARDEST HEAD', (k) => st(s, k).fights, (n) => many(n, 'fight') + ' won');
      best('potm', '🏅', 'STAR MAN', (k) => st(s, k).potm, (n) => 'Best on the pitch ' + many(n, 'time'));
      best('rivalwins', '⚔️', 'RIVAL BEATER', (k) => (p.people[k] || {}).rw, (n) => many(n, 'win') + ' over ' + them(s).name);
      const duo = partners(s);
      if (duo) out.push(duo);
      return out;
    }
    const cardOf = (s, k) => (k === 'captain' ? mine(s, k) : starCard(k, s.people[k]));
    function people(s, held) {
      const p = past(s);
      return everybody(s).map((k) => {
        const q = p.people[k] || {};
        const t = st(s, k);
        return {
          key: k, name: nameOf(s, k), card: cardOf(s, k), here: here(s, k), captain: k === 'captain', how: howOf(s, k).text,
          games: count(t.games), goals: count(t.goals), assists: count(t.assists), saves: count(t.saves), cups: list(s.people[k].cups).length,
          joined: q.j ? day(q.j.d) : '', left: q.l ? day(q.l.d) : '', titles: held.filter((r) => r.key === k).map((r) => ({ icon: r.icon, label: r.label })), nick: nick(s, k),
        };
      }).sort((a, b) => b.here - a.here || b.captain - a.captain || b.games - a.games || (a.name < b.name ? -1 : 1));
    }

    // Who they get on with, when the career keeps chemistry. docs/legends/chemistry.md
    // f: what c.chem.facts() says, or null.
    function bonds(s, key, f) {
      const out = [];
      try {
        const C = FS.Chemistry;
        if (!C || !f || f.v !== 1 || !f.you) return out;
        for (const q of list(f.you.pairs)) {
          if (!q || (q.a !== key && q.b !== key) || !(q.tier > 0) || !C.TIERS[q.tier]) continue;
          const other = q.a === key ? q.b : q.a;
          if (!isWho(s, other)) continue;
          const t = C.TIERS[q.tier];
          const duo = q.duo && C.DUOS && C.DUOS[q.duo];
          out.push({ pair: q.key, key: other, name: nameOf(s, other), tier: q.tier, icon: t.icon, title: t.name, duo: duo ? duo.name : '', text: many(count(q.games), 'match', 'matches') + ' together', games: count(q.games) });
        }
      } catch (e) {
        console.error(e);
        return [];
      }
      return out.sort((a, b) => b.tier - a.tier || b.games - a.games).slice(0, 3);
    }

    // What one player leaves behind, for his profile. Works for anybody who ever played.
    function legacy(s, key, facts) {
      const p = past(s);
      const q = p.people[key] || {};
      const how = howOf(s, key);
      // A captain's own deeds go with the captain who did them.
      const own = deeds(s, (e) => e.key === key && (key !== 'captain' || e.who === captainWho(s)));
      const all = inOrder(momentsOf(s).filter((m) => {
        if (m.news) return false;
        if (m.id === 'in:' + key || m.id === 'back:' + key || m.id === 'out:' + key || m.id === 'theirs:' + key) return true;
        if (key === 'captain' && m.id.startsWith('cap:')) return true;
        const v = m.match;
        if (!v || v.old) return !!v && !!v.best && v.best.key === key;
        // His own matches: he won it, starred in it, or was there on a great day.
        const big = m.tone === 'gold' || p.miles.some((e) => 'm' + e.n === v.id && e.w === key);
        return v.cast.some((c) => c.key === key) && (big || (v.winner && v.winner.key === key) || (v.best && v.best.key === key) || (v.keeper && v.keeper.key === key && v.keeper.saves >= 4) || v.goals.filter((g) => g.key === key).length >= 2);
      }).concat(own));
      // What the match was to him, in a few words.
      const role = (v) => {
        const g = v.goals.filter((c) => c.key === key).length;
        if (v.winner && v.winner.key === key) return g > 1 ? 'Scored ' + g + ', the winner among them' : 'Scored the winner';
        if (g) return 'Scored ' + (g === 1 ? 'a goal' : g);
        if (v.keeper && v.keeper.key === key && v.keeper.saves) return 'Made ' + many(v.keeper.saves, 'save');
        return v.best && v.best.key === key ? 'Best on the pitch' : 'Played in it';
      };
      const held = records(s).filter((r) => r.key === key);
      return {
        here: here(s, key), joined: { text: how.text, day: q.j ? day(q.j.d) : '', place: q.j ? placeOf(q.j.ch) : how.place, back: q.r ? day(q.r.d) || 'YES' : '' },
        left: here(s, key) ? null : { text: q.l ? (count(q.l.g) ? 'Left after ' + many(q.l.g, 'match', 'matches') : 'Left before playing a match') : 'No longer in the crew', day: q.l ? day(q.l.d) : '' },
        titles: held.map((r) => ({ icon: r.icon, label: r.label, text: r.text })),
        derby: count(q.rn) ? { games: q.rn, wins: count(q.rw), goals: count(q.rg) } : null, winners: count(q.win), bosses: count(q.boss),
        moments: all.map((m) => plain(Object.assign(m, m.match && !m.match.old && !m.news ? { role: role(m.match) } : { role: '' }))).reverse(), bonds: bonds(s, key, facts),
        // Counted since the Passport began, when the career is older than it.
        partly: p.from.old !== '',
      };
    }

    // ---------------------------------------------------------------- you and them
    function rivalry(s) {
      const p = past(s);
      const O = them(s);
      // What the save lists of the meetings nobody remembered in full.
      const known = p.matches.filter((m) => m.rv);
      const listed = s.meetings.filter((q) => list(q.tags).length && !known.some((m) => m.n === q.seq && m.s.join() === q.score.join()));
      const more = listed.map((q) => matchMoment(s, Object.assign({ o: 1, n: q.seq, ch: q.ch, fx: q.fx || '', t: q.title || '', k: q.challenge ? 'challenge' : 'rival', rv: 1, w: q.won ? 1 : 0, s: q.score, q: 40, tg: q.tags }, q.pens && { p: q.pens }, q.hero && { mv: q.hero })))
        .map((m, i) => Object.assign(m, count(listed[i].seq) > p.from.n && { at: when({ n: listed[i].seq }, 1), old: false }));
      const back = Object.keys(p.theirs).filter((k) => star(k) && p.theirs[k].b).map((k) => moment(when(p.theirs[k].b, 3), 'won:' + k, '🤝', title(star(k).n) + ' CHANGES SHIRTS', 'From ' + O.name + ' to you.', 'rival', { day: day(p.theirs[k].b.d), keys: isWho(s, k) ? [k] : [], q: 60 }));
      const all = inOrder(known.map((m) => matchMoment(s, m)).concat(more, signings(s), back));
      const over = Object.keys(p.theirs).filter((k) => star(k) && p.theirs[k].i && p.theirs[k].how === 'pack').map((k) => {
        const q = p.theirs[k];
        const now = rivalsOf(s).includes(k) ? 'theirs' : squadOf(s).includes(k) ? 'yours' : 'gone';
        const did = count(q.g) ? many(q.g, 'goal') + ' against you' : count(q.p) ? many(q.p, 'match', 'matches') + ' against you, no goals' : 'Has not hurt you yet';
        return { key: k, card: now === 'theirs' ? theirCard(s, k) : cardOf(s, k), instead: q.for && star(q.for) ? star(q.for).n : '', day: day(q.i.d), now, games: count(q.p), goals: count(q.g), winners: count(q.win), text: did + (count(q.win) ? ', ' + many(q.win, 'winner') : '') };
      }).sort((a, b) => b.goals - a.goals || b.games - a.games);
      const worst = Object.keys(p.theirs).filter((k) => count(p.theirs[k].g)).sort((a, b) => p.theirs[b].g - p.theirs[a].g)[0];
      return {
        timeline: all.reverse(), passed: over, ruined: count(p.sums.ruined), partly: p.from.old !== '',
        tormentor: worst ? { name: theirName(s, worst), goals: p.theirs[worst].g, winners: count(p.theirs[worst].win), games: count(p.theirs[worst].p) } : null,
      };
    }

    // ---------------------------------------------------------------- the Passport
    function stamps(s, shelf) {
      const p = past(s);
      return Ch.list(FS.CareerRules.of(s)).map((ch) => {
        const i = Ch.info(ch);
        const q = p.places[ch.id] || {};
        const at = standing(s, ch);
        const c = q.c || null;
        const m = c && c.n ? p.matches.find((e) => e.n === c.n && !e.o) : null;
        return {
          id: i.id, n: i.order, name: i.name, place: i.place, venue: i.venue, state: c ? 'won' : q.i ? 'visited' : 'ahead', now: current(s).id === i.id,
          first: q.i ? day(q.i.d) : '', won: c ? day(c.d) : '', old: !!((c || q.i || {}).o), done: at.done, of: at.of, stars: at.stars,
          trophies: shelf.filter((t) => t.chapter === i.id && (t.kind === 'cup' || t.kind === 'title' || t.kind === 'trophy')).map((t) => ({ icon: t.icon, name: t.name })), match: m ? matchView(s, m) : null,
        };
      });
    }
    function highlights(s) {
      const p = past(s);
      const t = p.sums;
      const out = [];
      const add = (icon, label, value, text, match) => out.push({ icon, label, value: String(value), text, match: match || null });
      // The biggest since the Passport began, or an older one the save still knows.
      const by = (q) => (q.s[0] - q.s[1]) * 100 + q.s[0];
      const top = p.matches.filter((m) => m.o && m.w && !m.p).map((m) => ({ o: m, s: m.s, f: matchView(s, m).foe })).concat(t.top ? { n: t.top.n, s: t.top.s, f: t.top.f || them(s).name } : []).sort((a, b) => by(b) - by(a))[0];
      const topMatch = top && (top.o || p.matches.find((m) => m.n === top.n && !m.o));
      if (top && top.s[0] - top.s[1] >= 2) add('🚀', p.from.old ? 'BIGGEST KNOWN WIN' : 'BIGGEST WIN', top.s.join('-'), 'against ' + (top.f || 'the other lot'), topMatch ? matchView(s, topMatch) : null);
      if (t.best >= 2) add('📈', 'BEST RUN', t.best, 'wins in a row');
      if (t.bosses) add('👑', 'BOSSES BEATEN', t.bosses, t.bosses === 1 ? 'and counting' : 'and none of them happy');
      if (t.comebacks) add('🔄', 'COMEBACKS', t.comebacks, 'won from behind');
      if (t.late) add('⏰', 'LATE WINNERS', t.late, 'in the last seconds');
      if (t.pens[0] + t.pens[1]) add('🎯', 'SHOOTOUTS', t.pens[0] + '-' + t.pens[1], 'won and lost');
      return out;
    }
    // The totals an older save never counted: a nought there would be a claim, so the
    // screen shows a dash until the first one is counted.
    const FEATS = ['goals', 'assists', 'saves', 'fights', 'specials', 'hats'];
    function blank(p, t) {
      if (!p.from.old || !(t.wins || Object.keys(p.places).some((k) => p.places[k].c))) return [];
      const none = (keys) => (keys.some((k) => t[k]) ? [] : keys);
      return none(FEATS).concat(t.games ? [] : ['games', 'wins', 'losses', 'clean']);
    }
    const UNKNOWN = { '': '', v2: 'Older memories have no dates, and some are gone for good.', v1: 'Your first matches were played before anybody kept count. Their numbers are not in here.' };
    function passport(s) {
      const p = past(s);
      const captain = st(s, 'captain');
      const games = count(captain.games);
      const wins = Math.min(games, count(captain.wins));
      const held = records(s);
      const shelf = trophies(s);
      const sum = (k) => H.sum(s, k);
      const totals = { games, wins, losses: games - wins, goals: sum('goals'), assists: sum('assists'), saves: sum('saves'), fights: sum('fights'), clean: count(captain.clean), specials: sum('specials'), hats: sum('hat') };
      return {
        origin: me(s), captain: mine(s, 'captain'), rival: { origin: them(s), captain: theirCaptain(s), record: record(s) },
        captains: p.captains.map((q) => ({ name: q.name, day: day(q.d) })), since: day((p.captains[0] || {}).d), old: p.from.old, unknown: UNKNOWN[p.from.old] || '', counted: count(p.sums.n),
        totals, blank: blank(p, totals),
        highlights: highlights(s), stamps: stamps(s, shelf), timeline: timeline(s), trophies: shelf, records: held, people: people(s, held),
      };
    }
    const theirCaptain = (s) => readyCard(s.rival.captain);

    return { celebrate, passport, legacy, rivalry, howText: (s, key) => howOf(s, key) };
  };
})();
