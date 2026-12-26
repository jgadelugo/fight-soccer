'use strict';
// Fight Soccer — Rookie careers: what is worth showing of what just happened, and which
// one thing comes first. Pure: it compares the career before with the career after, so a
// reload, a restore or a second press can never tell anything twice.
// docs/legends/wave-3b-interface.md
//   Show.diff(before, next, H)   the events of one step, the biggest first
//   Show.tell(events, ctx)       the same with cards and words: { main, rest, list, passed }
(function () {
  const FS = window.FS;
  const Show = (FS.CareerShow = {});
  const has = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

  // The order of the kinds. One highlight is shown, the first of these there is.
  //   champ  a championship won        legend  the move of level 10 earned
  //   promo  a new rank                first   the first time one of his powers comes off
  //   title  a nickname earned         star    your player was the best on the pitch
  Show.KINDS = ['champ', 'legend', 'promo', 'first', 'title', 'star'];
  const kind = (e) => Show.KINDS.indexOf(e.k);

  // H: { G, members, whoOf }, the career's own.
  Show.diff = function (before, next, H) {
    const out = [];
    const crew = H.members(next);
    const level = (s, key) => H.G.levelOf((s.people[key] || {}).xp || 0).level;
    const rank = FS.CareerRules.rank;
    const M = FS.MoveList;
    for (const id of Object.keys(next.chapters)) {
      const done = (s) => has(s.chapters, id) && !!s.chapters[id] && s.chapters[id].cleared === true;
      if (done(next) && !done(before)) out.push({ k: 'champ', key: null, who: null, id });
    }
    const P = (s) => s.powers || { got: {}, use: {} };
    const T = (s) => (s.titles && s.titles.got) || {};
    for (const key of crew) {
      const who = H.whoOf(next, key);
      // Somebody who has only just come in has not grown: that is how he arrived.
      const same = has(before.people, key) && H.whoOf(before, key) === who;
      const [a, b] = [level(before, key), level(next, key)];
      if (same && b > a && rank(b) !== rank(a)) out.push({ k: 'promo', key, who, id: rank(b), from: a, to: b });
      for (const q of M.of(key)) {
        if (q.slot === 10 && same && has(P(next).got, q.id) && !has(P(before).got, q.id)) {
          const ch = (P(next).ch || {})[key];
          out.push({ k: 'legend', key, who, id: q.id, by: (ch && ch.by) || '' });
        }
        const used = (s) => !!(P(s).use[q.id] && P(s).use[q.id].foil);
        if (used(next) && !used(before)) out.push({ k: 'first', key, who, id: q.id, slot: q.slot });
      }
      const mine = T(next)[who] || {};
      const had = T(before)[who] || {};
      for (const id of Object.keys(mine)) if (!has(had, id)) out.push({ k: 'title', key, who, id });
    }
    return Show.sort(out, crew);
  };

  // Ties: the higher level, the later power, then the crew from the captain on, then the id.
  Show.sort = (list, crew) =>
    list.slice().sort((a, b) =>
      kind(a) - kind(b) || (b.to || 0) - (a.to || 0) || (b.slot || 0) - (a.slot || 0) || crew.indexOf(a.key) - crew.indexOf(b.key) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  // ---------------------------------------------------------------- in words
  const up = (v) => String(v || '').toUpperCase();
  const WORDS = {
    champ(e) {
      const q = FS.CareerChapters.get(e.id);
      const i = q ? FS.CareerChapters.info(q) : { name: e.id, place: e.id };
      return { icon: '🏆', head: 'CHAMPIONS!', name: up(e.id === 'tour' ? i.name : i.place), text: e.id === 'tour' ? 'The Legend Tour is yours.' : i.name + ' is yours.' };
    },
    legend(e, c) {
      const q = FS.MoveList.get(e.id);
      const own = e.key === 'captain' && c && c.first;
      const name = own && e.id === 'c.full' ? c.first.name + ' MAX' : q.name;
      return { icon: (own && c.first.icon) || q.icon, head: 'LEGENDARY MOVE', name: up(name), text: e.by === 'easy' ? 'Earned the steady way, match after match.' : 'Earned with the special challenge.' };
    },
    promo: (e, c, r) => ({ icon: (r && r.icon) || '⭐', head: 'NEW RANK', name: up(e.id), text: 'Level ' + e.to + '. Up from ' + FS.CareerRules.rank(e.from).toLowerCase().replace(/(^| )[a-z]/g, (l) => l.toUpperCase()) + '.' }),
    first(e, c) {
      const q = FS.MoveList.get(e.id);
      const own = e.key === 'captain' && (e.id === 'c.basic' || e.id === 'c.full') && c && c.first;
      return { icon: (own && c.first.icon) || q.icon, head: 'IT WORKED!', name: up(own ? c.first.name + (e.id === 'c.full' ? ' MAX' : '') : q.name), text: 'The first time it comes off.' };
    },
    title(e) {
      const q = FS.CareerTitles && FS.CareerTitles.get(e.id);
      return q && { icon: q.icon, head: 'NEW NICKNAME', name: up(q.name), text: q.text };
    },
    star: () => ({ icon: '★', head: 'PLAYER OF THE MATCH', name: '', text: 'The best on the pitch.' }),
  };
  // What a line of his is about, for js/persona.js.
  const MOMENT = { champ: 'champ', legend: 'legend', promo: 'promo', first: 'power', title: 'title', star: 'star' };

  // ctx: { s, card(key), theirs(s, id), match }. match is missing for what grew off the pitch.
  // Each event gets: card, icon, head, name, text, and cue (what he does and says) or null.
  Show.tell = function (events, ctx) {
    const m = ctx.match || {};
    const r = m.r || null;
    const seed = m.attempt || 'c' + ctx.s.seq;
    const report = r && r.report;
    const best = report && report.potm;
    const mine = best && best.team === 0 && (m.keys || []).includes(best.key) ? best.key : null;
    const list = events.slice();
    if (mine && !m.replay) list.push({ k: 'star', key: mine, who: null, id: 'star' });
    const say = (look, moment, o) => (FS.Persona ? FS.Persona.cue(look, moment, seed, o) : null);
    const out = [];
    for (const e of list) {
      // A championship is everybody's: whoever played best holds the cup.
      const key = e.key || mine || 'captain';
      const card = ctx.card(key);
      const words = WORDS[e.k](e, card, FS.CareerRank && e.to ? FS.CareerRank.of(e.to) : null);
      if (!words) continue; // from a newer game
      const line = report && report.players.find((q) => q.team === 0 && q.key === key);
      out.push(Object.assign({}, e, words, { key, card, cue: say(card.star, MOMENT[e.k], { id: e.id, line }) }));
    }
    // Somebody you turned down who then decides the derby has something to say.
    let passed = null;
    const past = ctx.s.past || {};
    const last = r && r.winner === 1 && !m.replay && (past.matches || []).find((q) => 'c' + q.n === m.attempt && q.rv);
    const who = last && last.tx && ((past.theirs || {})[last.tx] || {}).how === 'pack' ? last.tx : null;
    if (who) {
      const card = ctx.theirs(ctx.s, who);
      passed = { key: who, card, cue: say(card.star, 'passed') };
    }
    return { main: out[0] || null, rest: out.slice(1), list: out, passed };
  };
})();
