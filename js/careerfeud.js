'use strict';
// Fight Soccer — Road to Legend: you and your rival. What they say, the heat,
// meetings, their own signings, challenges and the rivalry screen's numbers. The
// words and tags come from FS.CareerRival. js/career.js calls this once and hands
// over the helpers it needs, so saving and awarding stay in one place.
(function () {
  const FS = window.FS;
  const G = FS.CareerGrowth;
  const Save = FS.CareerSave;
  const Ch = FS.CareerChapters;
  const Rv = () => FS.CareerRival || {};

  FS.CareerFeud = function (career) {
    const C = FS.Career;
    const { EXTRA_XP, SCOUT_XP, has, obj, copy, star, isKeeper, me, them, starCard, readyCard, mine, training, squadOf, rivalsOf, freeStars, current,
      record, passedOn, words, foeCards, theirPicks, rivalSide, theirCard, addXp, offTheTable, join, givePack, wonAlready, stageOf, gainsFrom, earn,
      potmOf, victory, weakest, rules } = career;

    // ---------------------------------------------------------------- what they say
    // Meetings are matches against the rival. Scores are [you, them]; the rival tells
    // them their own way round.
    function smallTalk(meetings) {
      const last = meetings[meetings.length - 1];
      if (!last) return 'This cage is ours. Ask anybody.';
      const theirs = last.score[1] + '-' + last.score[0];
      if (last.pens) return last.won ? 'Penalties are a coin with shoes on.' : 'Penalties count. I checked. Twice.';
      if (Math.abs(last.score[0] - last.score[1]) >= 3) return last.won ? 'Nobody saw that. Promise me nobody saw that.' : theirs + '. That was not a match. That was a parade.';
      if (meetings.length > 1) {
        const wins = meetings.filter((r) => r.won).length;
        if (wins === meetings.length) return wins === 2 ? 'Two wins. Fine. You may have a tiny bit of talent.' : 'Again? Somebody check the ball. And the goals.';
        if (!wins) return meetings.length === 2 ? 'Two out of two. Shall I sign you an autograph?' : 'I am running out of places to put these wins.';
        return wins * 2 === meetings.length ? 'All square. Somebody has to break the tie, and it is me.' : 'You remember your wins. I remember mine.';
      }
      return last.won ? 'Enjoy it. I am already counting the days.' : theirs + '. I had it printed on a shirt.';
    }
    // ---------------------------------------------------------------- the rivalry
    // What FS.CareerRival says, or the fallback when it is missing or fails.
    function ask(name, fallback, ...args) {
      const f = Rv()[name];
      if (typeof f !== 'function') return fallback;
      try {
        const got = f.apply(Rv(), args);
        return got === undefined ? fallback : got;
      } catch (e) {
        console.error(e);
        return fallback;
      }
    }
    const text = (v) => typeof v === 'string' && v.trim() !== '';
    const HEAT = [['QUIET', '😐', 'Nothing personal. Yet.'], ['NEEDLE', '😏', 'Somebody said something.'], ['HEATED', '😤', 'Nobody shakes hands now.'], ['FEUD', '🔥', 'The whole street knows.'], ['EPIC', '🌋', 'Hide the furniture.']];
    function heatLevel(heat) {
      const n = Math.min(4, Math.floor(heat / 20));
      const got = ask('level', null, heat);
      return got && Number.isInteger(got.n) && got.n >= 0 && got.n <= 4 && text(got.name) && text(got.icon) && text(got.text)
        ? { n: got.n, name: got.name, icon: got.icon, text: got.text }
        : { n, name: HEAT[n][0], icon: HEAT[n][1], text: HEAT[n][2] };
    }
    const tagOf = (id) => {
      const tags = Rv().TAGS;
      const t = tags && has(tags, id) ? tags[id] : null;
      return t && text(t.icon) && text(t.text) ? t : null;
    };
    const tagsOf = (ids) => ids.map(tagOf).filter(Boolean).map((t) => ({ icon: t.icon, text: t.text }));

    // What they know when they speak or think of a challenge. All copies.
    function rivalCtx(s) {
      const wanted = s.challenge && s.challenge.star;
      return copy({
        you: me(s).name, rival: them(s).name, captain: C.ready(s.rival.captain).n, meetings: s.meetings, last: s.meetings[s.meetings.length - 1] || null,
        heat: s.heat, signing: passedOn(s), tries: (wanted && s.stakeTries[wanted]) || 0, chapter: current(s).id, seq: s.seq, record: record(s), totals: s.totals,
        stakes: stakesOf(s), team: { captain: s.rival.captain, gk: s.rival.gk, out: s.rival.out, bench: s.rival.bench },
      });
    }
    // A line of theirs. when: 'hub' | 'hello' | 'won' | 'lost' | 'signed' | 'challenge'.
    function says(s, when) {
      const got = ask('talk', null, when, rivalCtx(s));
      return text(got) ? got : smallTalk(s.meetings);
    }

    // A meeting as the save keeps it. Its tags are filled in when it is counted.
    function meetingOf(s, r, keys, about) {
      const report = r.report || null;
      const sum = (list) => [0, 1].map((t) => (report && Array.isArray(report[list]) ? report[list].filter((q) => q && q.team === t && (list !== 'cards' || q.red)).length : 0));
      const best = report && report.potm;
      return Object.assign({}, about, {
        seq: s.seq, won: r.winner === 0, score: r.score.slice(), pens: r.pens ? r.pens.slice() : null, tags: [],
        hero: best && best.team === 0 && keys.includes(best.key) ? best.key : null, fights: sum('fights'), cards: sum('cards'), challenge: about.challenge || null,
      }, r.habits ? { habits: copy(r.habits) } : null);
    }

    function theySigned(s, id, how) {
      s.rivalSigned = s.rivalSigned.filter((q) => q.id !== id).concat({ id, how, ch: current(s).id }).slice(-Save.SIGNINGS);
    }
    // Their turn to grow. What comes back is only taken if it is a crew that can play.
    // Returns a star they signed by themselves, or null.
    function grown(s, ev, random) {
      const was = rivalsOf(s);
      const got = ask('grow', null, copy(s.rival), ev, random, rules);
      if (!obj(got) || !obj(got.people) || !Array.isArray(got.out)) return null;
      const next = Object.assign({}, s.rival, got, { bench: Array.isArray(got.bench) ? got.bench.slice() : [] });
      // Whoever you passed up last keeps the shirt: you are meant to meet them again.
      const passed = s.signing && s.signing.rival;
      if (passed && s.rival.out.includes(passed) && !next.out.includes(passed)) {
        const at = next.out.findIndex((id) => !s.rival.out.includes(id));
        if (at < 0) return null;
        next.out = next.out.slice();
        next.bench = next.bench.filter((id) => id !== passed).concat(next.out[at]);
        next.out[at] = passed;
      }
      while (next.bench.length > Save.THEIR_BENCH && next.bench.every(star)) next.bench.splice(next.bench.indexOf(weakest(next.bench)), 1);
      const all = [next.gk].concat(next.out, next.bench);
      const mine = squadOf(s);
      const fine = C.ready(next.captain) && isKeeper(next.gk) && next.out.length === 2 && next.out.every((id) => !!star(id) && !isKeeper(id)) &&
        all.every((id) => !!star(id) && !mine.includes(id)) && new Set(all).size === all.length && !all.includes(s.target) && !all.some((id) => wonAlready(s, id));
      if (!fine) return null;
      // Nobody of theirs forgets what he was.
      next.people = Object.assign({}, s.rival.people, next.people);
      for (const k of Object.keys(next.people)) if (!obj(next.people[k]) || !Number.isInteger(next.people[k].xp)) next.people[k] = { xp: (s.rival.people[k] || {}).xp || 0 };
      for (const id of [next.captain].concat(all)) next.people[id] = next.people[id] || { xp: 0 };
      s.rival = next;
      // Whoever you passed up may be gone from their crew by now.
      if (s.signing && s.signing.rival && !all.includes(s.signing.rival)) s.signing = Object.assign({}, s.signing, { rival: null });
      const fresh = all.filter((id) => !was.includes(id));
      for (const id of fresh) {
        offTheTable(s, id);
        theySigned(s, id, 'own');
      }
      return fresh[0] || null;
    }

    // ---- challenges
    const KINDS = ['revenge', 'dare', 'stake'];
    // Whom you may ask for: anybody of theirs they can do without.
    const spareFor = (s, id) => {
      const keeper = isKeeper(id);
      const bench = s.rival.bench.filter((k) => k !== id && isKeeper(k) === keeper);
      const free = freeStars(s).filter((k) => isKeeper(k) === keeper && k !== s.target && !wonAlready(s, k));
      if (bench.length) return bench.reduce((a, b) => (star(b).ovr > star(a).ovr ? b : a));
      return free.length ? weakest(free) : null;
    };
    const stakesOf = (s) => rivalsOf(s).filter((id) => s.rival.bench.includes(id) || spareFor(s, id) !== null);
    function offerChallenge(s) {
      const got = ask('challenge', null, rivalCtx(s));
      if (!obj(got) || !KINDS.includes(got.kind) || !text(got.title) || !text(got.text) || !text(got.reward)) return null;
      const c = copy(got);
      c.id = text(c.id) ? c.id : c.kind;
      c.star = c.kind === 'stake' && stakesOf(s).includes(c.star) ? c.star : null;
      return c;
    }
    function challengeView(s) {
      const c = s.challenge;
      return c ? { kind: c.kind, title: c.title, text: c.text, reward: c.reward, star: c.star && rivalsOf(s).includes(c.star) ? theirCard(s, c.star) : null } : null;
    }

    // A replay moves nothing, but it is a match in between: after the story it is what
    // brings the next challenge.
    function between(s) {
      if (!s.challenge && s.totals.w + s.totals.l > 0) s.challenge = offerChallenge(s);
      return null;
    }

    // Everything between you and them that one match moves: once for each match, and
    // nothing for a replay. e: { r, chapter, keys, story, meeting, played: kind }.
    // Returns outcome.rivalry, or null when they were not part of it.
    function afterMatch(s, e, random) {
      const before = s.heat;
      const meeting = e.meeting || null;
      if (meeting) {
        const ids = ask('tags', [], e.r.report || null, meeting.won, meeting.pens);
        meeting.tags = (Array.isArray(ids) ? ids : []).filter(tagOf).slice(0, 6);
        Save.meet(s, meeting);
      }
      const heat = ask('heatAfter', s.heat, s.heat, meeting);
      if (Number.isFinite(heat)) s.heat = Math.round(Math.min(100, Math.max(0, heat)));
      const levels = e.keys.map((k) => G.levelOf(s.people[k].xp).level);
      const signed = grown(s, {
        story: !!e.story, meeting: !!meeting, chapter: e.chapter, yourLevel: Math.round(levels.reduce((a, b) => a + b, 0) / levels.length),
        free: freeStars(s).filter((id) => id !== s.target && !wonAlready(s, id)),
      }, random);
      for (const k of [s.rival.captain].concat(rivalsOf(s))) {
        const p = s.rival.people[k] || { xp: 0 };
        s.rival.people[k] = Object.assign({}, p, { picks: theirPicks(s.rival, k === s.rival.captain ? 'captain' : k) });
      }
      // A match between you settles an old score. A stake you have named stays.
      if (e.played || (meeting && s.challenge && !(s.challenge.kind === 'stake' && s.challenge.star))) s.challenge = null;
      if (s.challenge && s.challenge.star && !rivalsOf(s).includes(s.challenge.star)) s.challenge.star = null;
      // Never two challenges in a row: the one just played needs another match first.
      if (!s.challenge && !e.played) s.challenge = offerChallenge(s);
      if (!meeting && !signed) return null;
      return { before, after: s.heat, level: heatLevel(s.heat), tags: meeting ? tagsOf(meeting.tags) : [], signed: null, theirs: signed ? theirCard(s, signed) : null };
    }

    // The star you won leaves their crew, somebody takes the place, and you sign.
    function takeFromThem(s, id, how) {
      const spare = spareFor(s, id);
      if (!rivalsOf(s).includes(id) || (!s.rival.bench.includes(id) && !spare)) return false;
      if (s.rival.gk === id) s.rival.gk = spare;
      else if (s.rival.out.includes(id)) s.rival.out[s.rival.out.indexOf(id)] = spare;
      s.rival.bench = s.rival.bench.filter((k) => k !== id && k !== spare);
      if (spare) {
        offTheTable(s, spare);
        s.rival.people[spare] = s.rival.people[spare] || { xp: (s.rival.people[id] || {}).xp || 0 };
      }
      if (s.passed === id) s.passed = null;
      s.rivalSigned = s.rivalSigned.filter((q) => q.id !== id);
      join(s, id, how);
      return true;
    }

    // A challenge match, put onto s.
    function settleChallenge(s, open, r, random) {
      const ch = current(s);
      const c = s.challenge;
      const fx = open.fixture;
      const won = r.winner === 0;
      const pens = r.pens === undefined ? null : r.pens;
      const speaker = readyCard(s.rival.captain, ch);
      const names = [{}, { captain: speaker.n }];
      for (const k of open.keys) names[0][k] = mine(s, k).n;
      for (const k of open.them) if (star(k)) names[1][k] = star(k).n;
      const other = them(s);

      const teaches = s.scouted < SCOUT_XP;
      s.scouted++;
      const got = earn(s, open.keys, r, { replay: false, chapter: ch.id, fixture: fx.id, title: fx.title, xp: teaches });
      const rewards = [];
      let signed = null;
      if (c.kind === 'stake') {
        s.stakeTries[c.star] = (s.stakeTries[c.star] || 0) + 1;
        if (won && takeFromThem(s, c.star, { k: 'rival', ch: ch.id })) {
          signed = c.star;
          rewards.push({ icon: '🤝', name: star(signed).n, text: s.team.bench.includes(signed) ? 'Joined your crew' : 'Waiting for a place' });
        }
      } else if (won && c.kind === 'revenge') rewards.push(givePack(s, 'rivalry', {}, random));
      else if (won) {
        addXp(s, open.keys, EXTRA_XP);
        rewards.push({ icon: '⭐', name: '+' + EXTRA_XP + ' XP', text: 'For everyone who played' });
      }
      if (won) victory(s, random, rewards);
      const meeting = meetingOf(s, r, open.keys, { ch: ch.id, fx: fx.id, n: 1, title: fx.title, challenge: c.kind });
      const feud = afterMatch(s, { r, chapter: ch.id, keys: open.keys, meeting, played: c.kind }, random);
      if (signed) feud.signed = starCard(signed, s.people[signed]);
      const t = fx.talk || {};
      const ctx = words(s, ch, fx);
      return {
        attempt: open.id, chapter: ch.id, fixture: fx.id, n: 1, kind: 'challenge', title: fx.title, replay: false, won,
        score: r.score.slice(), pens: pens && pens.slice(),
        headline: (won ? me(s).name : other.name).toUpperCase() + ' WIN THE CHALLENGE', line: Ch.say(t[won ? 'won' : 'lost'], ctx) || says(s, won ? 'won' : 'lost'),
        opponent: { name: other.name, kit: Object.assign({}, other.kit), captain: speaker }, record: record(s),
        gains: gainsFrom(s, open.keys, got), goals: [], rewards, potm: potmOf(r, names), cleared: false,
        next: stageOf(s), training: training(s), scouting: null, rivalry: feud,
      };
    }

    // Everything the rivalry screen shows. The words may come from FS.CareerRival, the
    // numbers from the totals.
    function rivalryView(s) {
      const ch = current(s);
      const theirs = foeCards(ch, rivalSide(s.rival));
      const t = s.totals;
      const place = (id) => (Ch.get(id) ? Ch.info(Ch.get(id)).place : id || '—');
      const spot = (q) => (q ? { score: q.score.slice(), place: place(q.ch) } : null);
      const name = (k) => (k && has(s.people, k) && (k === 'captain' || star(k)) ? mine(s, k).n : '');
      const newest = s.meetings.slice().reverse();
      const matches = newest.map((m) => ({
        place: place(m.ch), title: m.title || 'A MEETING', won: m.won, score: m.score.slice(), pens: m.pens && m.pens.slice(), tags: tagsOf(m.tags || []), hero: name(m.hero),
      }));
      const told = ask('profile', null, rivalCtx(s));
      let moments = told && Array.isArray(told.moments) ? told.moments.filter((q) => obj(q) && text(q.icon) && text(q.text)).map((q) => ({ icon: q.icon, text: q.text, when: String(q.when || '') })) : null;
      if (!moments) moments = newest.flatMap((m) => tagsOf(m.tags || []).slice(0, 1).map((q) => ({ icon: q.icon, text: q.text, when: place(m.ch) })));
      const HOW = { pack: 'Took them after you said no', own: 'Signed them on their own' };
      return {
        origin: me(s), rival: them(s), captains: [mine(s, 'captain'), theirs[1]], heat: s.heat, level: heatLevel(s.heat), record: record(s),
        goals: t.goals.slice(), fights: t.fights.slice(), pens: Object.assign({}, t.pens), streak: Object.assign({}, t.streak), best: spot(t.best), worst: spot(t.worst),
        matches, moments, team: theirs, bench: s.rival.bench.map((id) => theirCard(s, id)),
        signings: s.rivalSigned.filter((q) => star(q.id) && rivalsOf(s).includes(q.id)).map((q) => ({ card: theirCard(s, q.id), text: HOW[q.how] || HOW.own })),
        challenge: challengeView(s), stakes: stakesOf(s).map((id) => theirCard(s, id)),
      };
    }

    return { ask, heatLevel, says, tagsOf, meetingOf, theySigned, stakesOf, challengeView, between, afterMatch, settleChallenge, rivalryView };
  };
})();
