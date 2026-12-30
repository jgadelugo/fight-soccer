'use strict';
// Fight Soccer — Road to Legend: the list of chapters. Each one is a plain object in
// js/chapters/, and docs/legends/chapter-interface.md says what goes in it. Nothing
// about any one chapter is in here or in js/career.js.
//   FS.CareerChapters.add({ id: 'rio', ... })
// Two kinds. A told one is data (Rio): the career plays its fixtures. One that runs
// itself has a plan() and keeps its own state, its own matches and its own screens;
// js/roadchapter.js goes between it and the career. Both end up at FS.CareerChapters[id].
(function () {
  const FS = window.FS;
  const Ch = (FS.CareerChapters = {});
  const all = [];

  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const word = (s) => typeof s === 'string' && s.trim() !== '';
  const text = (s) => word(s) || typeof s === 'function' || (Array.isArray(s) && s.length > 0 && s.every((q) => word(q) || typeof q === 'function'));
  const ID = /^[a-z][a-z0-9]{0,15}$/;
  const HEX = /^#[0-9a-f]{6}$/i;
  const KIT = ['c1', 'c2', 'shorts', 'socks', 'gk'];
  Ch.KINDS = ['rival', 'local', 'twist', 'derby', 'boss', 'side', 'challenge'];
  Ch.PACKS = ['scout', 'victory', 'training', 'rivalry', 'poach', 'boss', 'champion'];
  Ch.ENDINGS = ['pens', 'extra', 'golden'];
  // A chapter for one kind of career only names it: ruleset: 'rookie'. side: true is one that
  // is not part of the road: nobody has to play it, and it is no championship.
  Ch.fits = (ch, rules) => !rules || !ch.ruleset || ch.ruleset === rules;

  // The captain an id stands for: this chapter's own, a street captain or a ladder
  // boss. Raw, so clean it. null when nobody has that id. The bosses load late.
  Ch.captain = function (ch, id) {
    if (ch && obj(ch.captains) && has(ch.captains, id)) return ch.captains[id];
    const names = (FS.Career && FS.Career.CAPTAINS) || {};
    if (has(names, id)) return Array.from(FS.Rivals).find((r) => r.n === names[id]) || null;
    const boss = FS.Ladder && FS.Ladder.BOSSES.find((b) => b.id === id);
    return boss ? boss.legend : null;
  };

  // Everything a chapter says may be a string, a list to pick from, or a function of
  // ctx. pick: which one of a list, so the same moment always reads the same.
  Ch.say = function (s, ctx, pick) {
    if (Array.isArray(s)) s = s[(pick || 0) % s.length];
    if (typeof s !== 'function') return s || '';
    try {
      const t = s(ctx || {});
      return typeof t === 'string' ? t : '';
    } catch (e) {
      console.error(e);
      return '';
    }
  };

  // What is wrong with a chapter, in words. late: everything has loaded, so captains
  // can be looked up too (tools/chaptercheck.js).
  Ch.problems = function (ch, late) {
    const bad = [];
    const need = (yes, what) => yes || bad.push(what);
    if (!obj(ch)) return ['not an object'];
    need(ch.ruleset === undefined || ch.ruleset === 'classic' || ch.ruleset === 'rookie', "ruleset: 'classic', 'rookie' or left out");
    need(ch.side === undefined || typeof ch.side === 'boolean', 'side: true or false');
    if (Ch.runsItself(ch)) return own(ch, need, late), bad;
    need(ID.test(ch.id), 'id: a short lower-case word');
    need(Number.isInteger(ch.order) && ch.order > 0, 'order: 1, 2, 3...');
    for (const k of ['name', 'place']) need(word(ch[k]), k + ': some words');
    need(has(FS.VENUES, ch.venue), 'venue: one of ' + Object.keys(FS.VENUES));
    need(ch.unlock === null || (obj(ch.unlock) && ID.test(ch.unlock.after) && ch.unlock.after !== ch.id), "unlock: null or { after: 'rio' }");
    need(ch.intro === undefined || text(ch.intro), 'intro: words');
    if (ch.captains !== undefined) {
      need(obj(ch.captains), 'captains: { id: Legend }');
      for (const id of Object.keys(ch.captains || {})) {
        const raw = ch.captains[id];
        const l = FS.Legends && FS.Legends.clean(raw);
        need(ID.test(id) && obj(raw), 'captain ' + id + ': a Legend under a short id');
        need(!l || sameAs(l, raw), 'captain ' + id + ': the creator would change him (budget, name, or a wrong word). See FS.Legends.clean');
      }
    }
    need(ch.dress === undefined || typeof ch.dress === 'function', 'dress: a function');
    rewards(ch.rewards, 'rewards', need);
    need(obj(ch.done) && word(ch.done.headline) && text(ch.done.line), 'done: { headline, line }');
    need(Array.isArray(ch.fixtures) && ch.fixtures.length > 0 && ch.fixtures.length <= 9, 'fixtures: one to nine');
    const seen = new Set();
    (Array.isArray(ch.fixtures) ? ch.fixtures : []).forEach((f, i) => {
      const at = 'fixture ' + ((f && f.id) || i + 1) + ': ';
      if (!obj(f)) return bad.push(at + 'not an object');
      const say = (yes, what) => need(yes, at + what);
      say(ID.test(f.id), 'id: a short lower-case word');
      say(!seen.has(f.id), 'the id is there twice');
      seen.add(f.id);
      say(Ch.KINDS.includes(f.kind), 'kind: one of ' + Ch.KINDS);
      say(word(f.title) && f.title.length <= 22, 'title: up to 22 characters');
      say(text(f.blurb), 'blurb: words');
      say(f.twist === undefined || (typeof f.twist === 'string' && f.twist.length <= 40), 'twist: up to 40 characters');
      say(f.must === undefined || typeof f.must === 'boolean', 'must: true or false');
      foe(f.opponent, ch, say, late);
      rules(f.rules || {}, say);
      coach(f, say);
      start(f.start, say);
      talk(f.talk, say);
      const s = f.scene;
      say(s === undefined || (obj(s) && word(s.who) && text(s.lines) && Array.isArray(s.lines) && s.lines.length <= 4), "scene: { who: 'rival', lines: [1 to 4] }");
      if (late && obj(s) && s.who !== 'rival') say(!!Ch.captain(ch, s.who), 'scene: nobody is called ' + s.who);
      const goals = f.objectives === undefined ? [] : f.objectives;
      say(Array.isArray(goals) && goals.length <= 3, 'objectives: up to three');
      const ids = new Set();
      (Array.isArray(goals) ? goals : []).forEach((g) => {
        say(obj(g) && ID.test(g.id) && !ids.has(g.id) && word(g.text) && g.text.length <= 48 && typeof g.test === 'function', 'objective: { id, text (up to 48), test(report), rewards }');
        if (obj(g)) {
          ids.add(g.id);
          rewards(g.rewards, at + 'objective ' + g.id, need);
        }
      });
      const w = f.rewards;
      say(w === undefined || obj(w), 'rewards: { done: [], win: [] }');
      if (obj(w)) {
        say(Object.keys(w).every((k) => k === 'done' || k === 'win'), 'rewards: only done and win');
        rewards(w.done, at + 'rewards.done', need);
        rewards(w.win, at + 'rewards.win', need);
      }
    });
    return bad;
  };
  const JOBS = ['fresh', 'read', 'view', 'plan', 'report', 'finish', 'act', 'stars', 'cleared'];
  Ch.runsItself = (ch) => obj(ch) && typeof ch.plan === 'function';
  function own(ch, need, late) {
    need(ID.test(ch.id), 'id: a short lower-case word');
    need(Number.isInteger(ch.n) && ch.n > 0, 'n: 1, 2, 3...');
    for (const k of ['name', 'city']) need(word(ch[k]), k + ': some words');
    need(has(FS.VENUES, ch.venue), 'venue: one of ' + Object.keys(FS.VENUES));
    need(ch.after === null || (ID.test(ch.after) && ch.after !== ch.id), "after: null or the id of the chapter before, like 'rio'");
    for (const k of JOBS) need(typeof ch[k] === 'function', k + ': a function');
    for (const k of ['dress', 'summary', 'level']) need(ch[k] === undefined || typeof ch[k] === 'function', k + ': a function');
    need(typeof ch.ui === 'function', 'ui: () => the object that draws its screens');
    if (!late || lacks(ch)) return;
    const ui = ch.ui();
    need(obj(ui) && ['open', 'refresh', 'step', 'tap', 'draw', 'drawResult', 'items'].every((k) => typeof ui[k] === 'function'), 'ui(): needs open, refresh, step, tap, draw, drawResult, items');
    const s = ch.fresh();
    need(obj(s) && sameAs(JSON.parse(JSON.stringify(s)), s), 'fresh(): plain JSON');
    need(obj(ch.read(JSON.parse(JSON.stringify(s)))), 'read(): turned down its own fresh()');
    need(ch.read({ v: 'no' }) === null, 'read(): null for nonsense');
    need(ch.cleared(s) === false, 'cleared(fresh()): false');
    if (!ch.summary) return;
    const q = ch.summary(s);
    need(obj(q) && ['played', 'won', 'done', 'of'].every((k) => Number.isInteger(q[k]) && q[k] >= 0) && typeof q.next === 'string' && q.finale === null, "summary(fresh()): { played, won, done, of, next: 'title', finale: null }");
  }
  const lacks = (ch) => typeof ch.ui !== 'function' || JOBS.some((k) => typeof ch[k] !== 'function');
  function sameAs(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const k = Object.keys(a);
    return k.length === Object.keys(b).length && k.every((i) => sameAs(a[i], b[i]));
  }
  function foe(o, ch, say, late) {
    if (o === 'rival') return;
    if (!obj(o)) return say(false, "opponent: 'rival' or an object");
    say(word(o.captain), 'opponent.captain: an id');
    if (late && word(o.captain)) say(!!Ch.captain(ch, o.captain), 'opponent.captain: nobody is called ' + o.captain);
    say(o.name === undefined || word(o.name), 'opponent.name: words');
    say(word(o.short) && o.short.length === 3, 'opponent.short: three letters');
    say(obj(o.kit) && KIT.every((k) => HEX.test(o.kit[k])), 'opponent.kit: { ' + KIT.join(', ') + ' } as #rrggbb');
    const pos = (id) => (FS.STARS.find((s) => s.id === id) || {}).pos;
    say(pos(o.gk) === 'gk', 'opponent.gk: a keeper');
    say(Array.isArray(o.out) && o.out.length >= 2 && new Set(o.out).size === o.out.length && o.out.every((id) => pos(id) && pos(id) !== 'gk'), 'opponent.out: at least two outfield stars, best first');
    say(o.level === undefined || (Number.isInteger(o.level) && o.level >= 1 && o.level <= 10), 'opponent.level: 1 to 10');
  }
  function rules(r, say) {
    say(obj(r), 'rules: an object');
    say(Object.keys(r).every((k) => ['venue', 'difficulty', 'duration', 'items', 'ending', 'fight'].includes(k)), 'rules: only venue, difficulty, duration, items, ending, fight');
    say(r.venue === undefined || has(FS.VENUES, r.venue), 'rules.venue');
    say(r.difficulty === undefined || has(FS.DIFF, r.difficulty), 'rules.difficulty: one of ' + Object.keys(FS.DIFF));
    say(r.duration === undefined || (Number.isFinite(r.duration) && r.duration >= 30 && r.duration <= 240), 'rules.duration: 30 to 240 seconds');
    say(r.items === undefined || r.items === null || (Array.isArray(r.items) && r.items.every((k) => has(FS.ITEMS, k))), 'rules.items: null or a list out of ' + Object.keys(FS.ITEMS));
    say(r.ending === undefined || Ch.ENDINGS.includes(r.ending), 'rules.ending: one of ' + Ch.ENDINGS);
    say(r.fight === undefined || r.fight === null || r.fight === 'timing' || r.fight === 'moves', "rules.fight: null, 'timing' or 'moves'");
  }
  // A must-win fixture may offer an easier try after some losses, in a Rookie career:
  // { after, hint, rules }. The rules go on top of the fixture's own. The prize is the same.
  function coach(f, say) {
    const q = f.coach;
    if (q === undefined) return;
    if (!obj(q)) return say(false, 'coach: an object');
    say(f.must === true, 'coach: only for a match that has to be won');
    say(Object.keys(q).every((k) => ['after', 'hint', 'rules'].includes(k)), 'coach: only after, hint, rules');
    say(Number.isInteger(q.after) && q.after > 0, 'coach.after: how many losses');
    say(text(q.hint), 'coach.hint: words');
    rules(q.rules || {}, say);
  }
  const BEFORE = [null, { won: true, score: [9, 0], pens: null }, { won: false, score: [0, 9], pens: null }, { won: true, score: [1, 1], pens: [3, 2] }];
  const opening = (s, ctx) => (typeof s === 'function' ? s(ctx) : s) || null;
  // How a fixture begins: start, or what it says for this career. See words in js/career.js.
  Ch.start = opening;
  function start(s, say) {
    // One that depends on an earlier match: tried here with every way that could have gone.
    if (typeof s === 'function') return BEFORE.forEach((r) => start(opening(s, { result: () => r }), say));
    if (s === undefined || s === null) return;
    if (!obj(s)) return say(false, 'start: an object');
    const two = (a, lo, hi) => Array.isArray(a) && a.length === 2 && a.every((v) => Number.isFinite(v) && v >= lo && v <= hi);
    say(Object.keys(s).every((k) => ['score', 'meter', 'bin', 'yellow'].includes(k)), 'start: only score, meter, bin, yellow');
    say(s.score === undefined || (two(s.score, 0, 5) && s.score.every(Number.isInteger)), 'start.score: [you, them], up to 5');
    say(s.meter === undefined || two(s.meter, 0, 1), 'start.meter: [you, them], 0 to 1');
    const spot = (q) => Array.isArray(q) && (q[0] === 0 || q[0] === 1) && [1, 2, 3].includes(q[1]);
    say(s.bin === undefined || (Array.isArray(s.bin) && s.bin.every((q) => spot(q) && q[2] > 0 && q[2] <= 60) && [0, 1].every((t) => s.bin.filter((q) => q[0] === t).length <= 2)), 'start.bin: [[side, place 1 to 3, seconds]], two a side at most');
    say(s.yellow === undefined || (Array.isArray(s.yellow) && s.yellow.every(spot)), 'start.yellow: [[side, place 1 to 3]]');
  }
  function talk(t, say) {
    if (t === undefined) return;
    if (!obj(t)) return say(false, 'talk: an object');
    say(Object.keys(t).every((k) => ['hello', 'again', 'won', 'lost', 'heads'].includes(k)), 'talk: only hello, again, won, lost, heads');
    for (const k of ['hello', 'again', 'won', 'lost']) say(t[k] === undefined || text(t[k]), 'talk.' + k + ': words');
    say(t.heads === undefined || (Array.isArray(t.heads) && t.heads.length === 2 && t.heads.every(word)), 'talk.heads: [when you win, when you lose]');
  }
  function rewards(list, at, need) {
    if (list === undefined) return;
    if (!Array.isArray(list)) return need(false, at + ': a list');
    for (const r of list) {
      const k = obj(r) && r.k;
      if (k === 'pack') need(Ch.PACKS.includes(r.pack) && (r.must === undefined || typeof r.must === 'boolean') && (r.from === undefined || (Array.isArray(r.from) && r.from.length > 0 && r.from.every((id) => FS.STARS.some((s) => s.id === id)))), at + ': a pack is one of ' + Ch.PACKS);
      else if (k === 'xp') need(Number.isInteger(r.n) && r.n > 0 && r.n <= 60, at + ': xp n is 1 to 60');
      else if (k === 'star') need(FS.STARS.some((s) => s.id === r.id), at + ': no star called ' + r.id);
      else if (k === 'badge') need(ID.test(r.id) && word(r.name) && word(r.icon), at + ': a badge has id, name and icon');
      else need(k === 'captain', at + ": k is 'pack', 'xp', 'star', 'badge' or 'captain'");
    }
  }

  // The few things the career needs to know about either kind.
  Ch.info = (ch) =>
    Ch.runsItself(ch)
      ? { id: ch.id, order: ch.n, name: ch.name, place: ch.city, venue: ch.venue, after: ch.after, own: true, side: ch.side === true }
      : { id: ch.id, order: ch.order, name: ch.name, place: ch.place, venue: ch.venue, after: ch.unlock ? ch.unlock.after : null, own: false, side: ch.side === true };

  // Adds a chapter. false, and why on the console, when it cannot be used: the game
  // then goes on without it.
  Ch.add = function (ch) {
    const wrong = Ch.problems(ch, false);
    if (!wrong.length && has(Ch, ch.id)) wrong.push('there is something called ' + ch.id + ' already');
    if (wrong.length) {
      console.error('Career chapter ' + ((ch && ch.id) || '?') + ' left out: ' + wrong.join('; '));
      return false;
    }
    Ch[ch.id] = ch;
    all.push(ch);
    all.sort((a, b) => Ch.info(a).order - Ch.info(b).order);
    return true;
  };
  // How different two shirts look, and the kit they wear against you: when the two are
  // too alike, theirs inside out, or the custom kit furthest from yours.
  const APART = 150;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16) || 0);
  Ch.apart = function (a, b) {
    const [x, y] = [rgb(a), rgb(b)];
    const r = (x[0] + y[0]) / 2 / 256;
    return Math.sqrt((2 + r) * (x[0] - y[0]) ** 2 + 4 * (x[1] - y[1]) ** 2 + (3 - r) * (x[2] - y[2]) ** 2);
  };
  Ch.kit = function (theirs, yours) {
    const far = (k) => Ch.apart(k.c1, yours.c1);
    if (far(theirs) >= APART) return theirs;
    const away = Object.assign({}, theirs, { c1: theirs.c2, c2: theirs.c1, shorts: theirs.c1, socks: theirs.c2 });
    if (far(away) >= APART) return away;
    return Object.assign({}, ((FS.Career && FS.Career.KITS) || [theirs]).reduce((a, b) => (far(b) > far(a) ? b : a)));
  };
  // rules: only those a career of that kind has. Without it, every one there is.
  Ch.list = (rules) => all.filter((ch) => Ch.fits(ch, rules));
  Ch.get = (id) => all.find((c) => c.id === id) || null;
  Ch.fixture = (id, fx) => ((Ch.get(id) || {}).fixtures || []).find((f) => f.id === fx) || null;
  // Takes one out again. Only for the checks.
  Ch.drop = function (id) {
    const i = all.findIndex((c) => c.id === id);
    if (i < 0) return;
    all.splice(i, 1);
    delete Ch[id];
  };
})();
