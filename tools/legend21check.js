'use strict';
// Road to Legend 2.1 through the game itself: L, the Legends menu, real buttons,
// the real full-time screen and real storage, with a new device for every reload.
// No preview host, and the career's rules are only asked what the save says.
// Match results are forced; what a star needs is put in the match first.
// 1. Rio and Buenos Aires to the title, YOUR CUP and everything after it.
// 2. Back to Rio and on to Buenos Aires again.
// 3. Every reward the save gained is told, once.
// 4. One rivalry record everywhere.
// 5. Packs and training come back to where they were opened.
// 6. Nothing counts twice.
// 7. Careers saved by older versions.
// 8. A made-up third chapter.
// 9. The way in writes nothing.
//   node tools/legend21check.js
// A line marked [ENGINE BUG] is a fault in js/, not in this check.
const K = require('./legend21kit.js');
const { KEY, OLD, errors, plain, device, where, hit, press, send, say, has, opened, read, raw, edit, finish, feats, settle, enter, start, rio, kickBue, bue, STOPS } = K;

let bad = 0;
let marked = '';
const ok = (yes, what) => {
  if (!yes && bad++ < 60) console.log('  FAIL ' + (marked ? '[ENGINE BUG] ' : '') + what);
  return !!yes;
};
// A case that shows a known fault in js/.
const bug = (yes, what) => {
  marked = 'y';
  ok(yes, what);
  marked = '';
};
const same = (a, b, what) => ok(JSON.stringify(plain(a)) === JSON.stringify(plain(b)), what + ': ' + JSON.stringify(plain(a)) + ' / ' + JSON.stringify(plain(b)));
const at = (w, s, what) => ok(where(w) === s, what + ': expected ' + s + ', got ' + where(w));
// One case that throws is one failure, not the end of the run.
function part(what, f) {
  try {
    f();
  } catch (e) {
    ok(false, what + ' threw: ' + String(e.stack || e).split('\n').slice(0, 4).join(' | '));
  }
}
function section(what, f) {
  const was = bad;
  const said = errors.length;
  const t = Date.now();
  part(what, f);
  ok(errors.length === said, what + ': console.error: ' + String(errors[said]).slice(0, 300));
  console.log((bad === was ? 'ok   ' : 'FAIL ') + what + '  (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)');
}

const copy = (mem) => Object.assign({}, mem);
const record = (mem) => read(mem).rival.record;
// What a match may move: the save without its write counters.
const progress = (mem) => {
  const s = raw(mem);
  delete s.rev;
  delete s.seq;
  return JSON.stringify(s);
};
const names = (w, t) => w.FS.App.match.players.filter((p) => p.team === t).map((p) => p.name);
// From the hub to the current chapter's own map. A won chapter's hub has no PLAY
// (see section 1), so then the way is to leave for Rio and come back.
function visit(w) {
  if (has(w, 'play')) return hit(w, 'play');
  const id = w.FS.Career.live.view().chapter.id;
  travel(w, 'rio');
  travel(w, id);
}
// From the title to the current chapter's own map.
function toMap(mem, o) {
  const w = device(mem, o);
  enter(w);
  visit(w);
  if (where(w) !== 'own/map') throw new Error('PLAY on the hub did not open the map: ' + where(w));
  return w;
}
// Is there a button on the hub, or on YOUR CUP, that leads there? Each is tried on
// a fresh device over a copy of the storage, whatever it is called.
function leads(mem, there) {
  const from = (cup) => {
    const w = device(Object.assign({}, mem));
    enter(w);
    if (cup) hit(w, 'summary');
    return w;
  };
  for (const cup of [false, true]) {
    for (const id of K.ids(from(cup)).filter((q) => !['back', 'new', 'map', 'next'].includes(q))) {
      const w = from(cup);
      if (!has(w, id)) continue;
      hit(w, id);
      w.frames(2);
      if (where(w) === there) return true;
    }
  }
  return false;
}
const travel = (w, id) => {
  if (where(w) === 'own/map') hit(w, 'back');
  hit(w, 'map');
  hit(w, 'travel:' + id);
};

// Rio won from the first match to the last, ending on its hub.
function winRio(w, origin, scores) {
  start(w, origin || 'barcelona');
  for (const [a, b] of scores || [[2, 0], [2, 0], [3, 0], [2, 0], [2, 0]]) rio(w, a, b);
}

// ---------------------------------------------------------------- 1. to the title
const snaps = {}; // the storage before each stop, and at the end
let cleared = null;

section('1. Rio, Buenos Aires, YOUR CUP and after', () => {
  const mem = {};
  let w = device(mem);
  winRio(w);
  at(w, 'career/hub', 'Rio won');
  hit(w, 'next');
  at(w, 'own/map', 'to Buenos Aires');
  for (const [e, leg] of STOPS) {
    snaps[e + (leg ? '-' + leg : '')] = copy(mem);
    bue(w, e, { leg, all: e !== 'dirt' });
    at(w, 'own/map', 'after ' + e + ' ' + (leg || ''));
  }
  let v = read(mem);
  ok(v.chapter.cleared && v.stage === 'cleared', 'Buenos Aires is not cleared: ' + v.stage);
  cleared = copy(mem);

  // Leave, reload, and in through the Legends menu again.
  w = device(mem);
  enter(w);
  at(w, 'career/hub', 'after the reload');
  hit(w, 'summary');
  at(w, 'career/summary', 'YOUR CUP');
  const sum = opened(w, 'summary').vm.summary;
  same([sum.played, sum.won], [9, 9], 'YOUR CUP: played and won');
  const before = progress(mem);
  const was = raw(mem);
  if (ok(has(w, 'replay'), 'YOUR CUP has no replay button')) {
    hit(w, 'replay');
    at(w, 'match', 'the replay');
    ok(names(w, 1).includes(w.FS.BueCast.PEOPLE.moo.n), 'the replay is not against Big Moo: ' + names(w, 1));
    finish(w, 2, 0, feats(true));
    const now = raw(mem);
    same([now.totals, now.meetings.length], [was.totals, was.meetings.length], 'the replay changed the record');
    same([now.claimed, now.packs, now.badges, now.captains], [was.claimed, was.packs, was.badges, was.captains], 'the replay paid again');
    ok(progress(mem) !== before, 'the replay was not counted as played');
    press(w, 'rematch');
    settle(w);
    at(w, 'own/map', 'after the replay');
    hit(w, 'back');
    at(w, 'career/hub', 'back from the map');
    ok(has(w, 'summary'), 'YOUR CUP is gone after the replay');
  }

  part('the ways left once it is all won', () => {
    bug(leads(cleared, 'own/map'), 'no button on the won chapter’s hub or YOUR CUP opens its map: after a reload the other stops and missing stars are only reached by travelling away and back (js/careerview.js hubItems)');
    bug(leads(cleared, 'career/captain'), 'no button on the won chapter’s hub or YOUR CUP opens the captain screen, with ' + read(cleared).captain.offers.length + ' won captains waiting (js/careerview.js hubItems)');
  });
  part('line-up, packs and training once it is all won', () => {
    edit(mem, (s) => {
      const free = w.FS.STARS.filter((q) => ![s.team.gk].concat(s.team.out, s.team.bench, s.rival.gk, s.rival.out, s.rival.bench).includes(q.id)).map((q) => q.id);
      s.packs = [{ id: 't1', kind: 'victory', must: false, offer: free.slice(0, 2) }];
      for (const k of ['captain', s.team.gk].concat(s.team.out)) s.people[k].xp += 300;
      const L = w.FS.Legends;
      if (!L.store.list.length) L.store.list.push(Object.assign(L.fresh(), { n: 'Abuela' }));
      L.save();
    });
    const d = device(mem);
    enter(d);
    hit(d, 'crew');
    const bench = read(mem).team.bench;
    if (ok(bench.length > 0, 'nobody on the bench to bring on')) {
      const one = bench.find((q) => q.pos !== 'gk') || bench[0];
      hit(d, 'bench:' + one.id);
      hit(d, K.ids(d).find((id) => id.indexOf('swap:') === 0 && d.FS.CareerView.items().some((q) => q.id === id && !q.off)));
      ok(!read(mem).team.bench.some((q) => q.id === one.id), 'the line-up did not change');
    }
    hit(d, 'done');
    at(d, 'career/hub', 'after the line-up');
    hit(d, 'packs');
    if (where(d) === 'career/packs') hit(d, 'open:t1');
    settle(d);
    at(d, 'career/hub', 'after the pack');
    ok(!raw(mem).packs.some((p) => p.id === 't1'), 'the pack is still waiting');
    // The hub trains one person a visit.
    for (let n = read(mem).training.length; n > 0; n--) {
      hit(d, 'train');
      settle(d);
      same([where(d), read(mem).training.length], ['career/hub', n - 1], 'training');
    }
  });
});

// ---------------------------------------------------------------- 2. there and back
section('2. back to Rio and on to Buenos Aires again', () => {
  const mem = copy(cleared);
  let w = toMap(mem);
  const bueWas = plain(raw(mem).chapters.bue);
  const rioWas = plain(raw(mem).chapters.rio);
  const rec = record(mem);
  travel(w, 'rio');
  at(w, 'career/hub', 'the road list to Rio');
  same(read(mem).chapter.id, 'rio', 'in Rio');
  hit(w, 'fx:salsa');
  hit(w, 'again');
  at(w, 'match', 'Rio’s final again');
  finish(w, 1, 0);
  press(w, 'rematch');
  settle(w);
  at(w, 'career/hub', 'after the replayed final');
  w = device(mem);
  enter(w);
  travel(w, 'bue');
  at(w, 'own/map', 'on to Buenos Aires again');
  const s = raw(mem);
  same(s.chapters.bue, bueWas, 'Buenos Aires’s progress');
  same([s.chapters.rio.cleared, Object.keys(s.chapters.rio.fx)], [true, Object.keys(rioWas.fx)], 'Rio’s progress');
  same(record(mem), rec, 'the record');
});

// ---------------------------------------------------------------- 3. rewards
// Everything a match may hand out, as the save has it.
const holds = (w) => {
  const s = raw(w.mem);
  return {
    packs: s.packs.map((p) => ({ id: p.id, kind: p.kind })),
    badges: s.badges.map((b) => b.name),
    captains: (s.captains || []).map((c) => c.legend.n),
    open: s.captainOpen,
    powers: Array.from(w.FS.Legends.store.powers, (p) => p.name),
    crew: [s.team.gk].concat(s.team.out, s.team.bench),
    xp: Object.keys(s.people).reduce((o, k) => ((o[k] = s.people[k].xp), o), {}),
    claimed: s.claimed,
  };
};
// Plays one match and holds what was told against what the save gained.
// go: from a hub or a map to the full-time screen. Returns the names told.
function audit(w, label, go) {
  const ch = w.FS.CareerChapters.get('bue');
  const real = ch.finish;
  let grants = [];
  ch.finish = function () {
    const r = real.apply(this, arguments);
    grants = (r && r.grants) || [];
    return r;
  };
  const was = holds(w);
  w.saw.result = null;
  const m = go();
  ch.finish = real;
  const now = holds(w);
  for (let i = 0; i < 3; i++) w.FS.Road.finished(m);
  same(holds(w), now, label + ': full time told again');
  const fresh = now.claimed.filter((k) => !was.claimed.includes(k));
  same(now.claimed.length, new Set(now.claimed).size, label + ': a key claimed twice');

  const added = (a, b) => b.filter((q) => !a.includes(q));
  const given = [];
  const xp = []; // { n, who }
  for (const p of now.packs) if (!was.packs.some((q) => q.id === p.id)) given.push(w.FS.CareerScout.PACKS[p.kind].name);
  given.push(...added(was.badges, now.badges), ...added(was.captains, now.captains), ...added(was.powers, now.powers));
  for (const id of added(was.crew, now.crew)) given.push(w.FS.STARS.find((s) => s.id === id).n);
  for (const g of grants) if (g.kind === 'xp' && fresh.includes(g.key)) xp.push({ n: g.amount, who: g.who });
  for (const fx of w.FS.CareerChapters.rio.fixtures) {
    const lists = (fx.objectives || []).map((g) => ['obj.' + g.id, g.rewards]).concat([['done', (fx.rewards || {}).done], ['win', (fx.rewards || {}).win]]);
    for (const [when, list] of lists) {
      (list || []).forEach((r, i) => {
        if (!fresh.includes(w.FS.CareerSave.rewardKey('rio', fx.id, when, i))) return;
        if (r.k === 'xp') xp.push({ n: r.n, who: 'four' });
        if (r.k === 'captain' && !was.open) given.push('YOUR CAPTAIN');
      });
    }
  }
  for (const q of xp) given.push('+' + q.n + ' XP');

  const out = w.saw.result;
  if (!ok(!!out, label + ': the full-time screen was not handed the outcome')) return [];
  const told = out.rewards.map((r) => r.name);
  const sorted = (a) => a.map((q) => String(q).toUpperCase()).sort();
  same(sorted(told), sorted(given), label + ': told / gained');
  for (const g of out.gains) {
    const key = g.card.key;
    const got = g.gained - g.parts.filter((p) => p.text !== 'Reward').reduce((a, p) => a + p.n, 0);
    same(got, xp.filter((q) => q.who === 'four' || q.who === key).reduce((a, q) => a + q.n, 0), label + ': reward XP of ' + key);
    same(g.gained, now.xp[key] - was.xp[key], label + ': XP told and saved of ' + key);
  }
  press(w, 'rematch');
  if (where(w) === 'own/paper') {
    const paper = opened(w, 'paper').extra.outcome;
    same(paper.rewards, out.rewards, label + ': the paper and the full-time screen');
  }
  return told;
}

section('3. every reward the save gained is told, once', () => {
  const mem = {};
  const w = device(mem);
  start(w, 'barcelona');
  let victories = 0;
  const count = (told) => (victories += told.filter((n) => n === 'VICTORY PACK').length);
  const told = (e, o) => {
    const got = audit(w, e + (o.tag || ''), () => {
      kickBue(w, e, o.leg);
      return finish(w, 2, o.against || 0, feats(o.all));
    });
    settle(w);
    at(w, 'own/map', 'after ' + e);
    return got;
  };
  // One loss, so that the sixth win falls on The Enforcers.
  [['first', 2, 0], ['pickup', 0, 1], ['turbo', 3, 1], ['rematch', 2, 0], ['salsa', 2, 0]].forEach(([id, a, b]) => {
    count(audit(w, id, () => (hit(w, 'play'), finish(w, a, b))));
    settle(w);
  });
  hit(w, 'next');
  count(told('dirt', { all: false, against: 1 }));
  const enforcers = told('enforcers', { all: true });
  bug(enforcers.includes('VICTORY PACK'), 'The Enforcers: the sixth win’s Victory Pack is not in the rewards: ' + enforcers);
  for (const [e, leg] of STOPS.slice(2)) told(e, { leg, all: e === 'revenge' });
  // Stars earned later pay once.
  const late = told('dirt', { all: true, tag: ' again' });
  ok(late.length === 1, 'all of dirt’s stars in a replay should pay one captain: ' + late);
  same(told('dirt', { all: true, tag: ' a third time' }), [], 'paid again');
  travel(w, 'rio');
  const chip = () => {
    hit(w, 'fx:pickup');
    hit(w, 'again');
    return finish(w, 2, 0);
  };
  same(audit(w, 'pickup again', chip), ['+10 XP'], 'the clean sheet in a replay');
  settle(w);
  same(audit(w, 'pickup a third time', chip), [], 'paid again');
});

// ---------------------------------------------------------------- 4. the record
section('4. one rivalry record on the hub, the Grudge Board and the champion page', () => {
  const mem = copy(snaps.uninvited);
  let w = toMap(mem);
  const expect = Object.assign({}, record(mem));
  const seen = {};
  const agree = (label) => {
    same(record(mem), expect, label + ': the career’s record');
    same(w.FS.Career.live.view().rival.record, expect, label + ': the live career');
    const map = opened(w, 'map').vm;
    bug(JSON.stringify(plain(map.rival.record)) === JSON.stringify(plain(expect)), label + ': the Grudge Board says ' + JSON.stringify(plain(map.rival.record)) + ', the career ' + JSON.stringify(expect));
    if (!map.champion) return;
    hit(w, 'champion');
    const page = opened(w, 'champion').vm.champion;
    bug(JSON.stringify(plain(page.record)) === JSON.stringify(plain(expect)), label + ': the champion page says ' + JSON.stringify(plain(page.record)) + ', the career ' + JSON.stringify(expect));
    w.frames(20);
    w.key('Escape');
    w.frames(2);
    at(w, 'own/map', 'Escape from the champion page');
  };
  const count = (won) => expect[won ? 'w' : 'l']++;
  const derby = (e, won, leg) => {
    kickBue(w, e, leg);
    const m = finish(w, won ? 2 : 0, won ? 0 : 1, feats(false));
    for (let i = 0; i < 3; i++) w.FS.Road.finished(m);
    press(w, 'rematch');
    settle(w);
  };
  function dare(won) {
    const ch = w.FS.Career.live.view().rivalry.challenge;
    // Through the hub: the way every version of the game has had.
    hit(w, 'back');
    hit(w, 'rivalry');
    at(w, 'career/rivalry', 'a ' + ch.kind);
    const stake = K.ids(w).find((id) => id.indexOf('stake:') === 0);
    if (ch.kind === 'stake' && !ch.star && stake) hit(w, stake);
    hit(w, 'challenge');
    at(w, 'match', 'the ' + ch.kind);
    finish(w, won ? 3 : 0, won ? 0 : 1);
    count(won);
    seen[ch.kind + (won ? ' won' : ' lost')] = true;
    press(w, 'rematch');
    settle(w);
    if (where(w) === 'career/hub') visit(w);
    at(w, 'own/map', 'after the ' + ch.kind);
    agree('a ' + ch.kind + (won ? ' won' : ' lost'));
  }
  const wanted = ['revenge won', 'revenge lost', 'dare won', 'dare lost', 'stake won', 'stake lost'];
  const challenge = () => {
    const ch = w.FS.Career.live.view().rivalry.challenge;
    if (!ch) return false;
    // Whichever way has not been seen yet for this kind.
    dare(!seen[ch.kind + ' won']);
    return true;
  };

  derby('uninvited', false);
  count(false);
  agree('a story match lost');
  challenge();
  for (const [e, leg] of STOPS.slice(4)) {
    const meets = e === 'revenge';
    derby(e, true, leg);
    if (meets) count(true);
    agree(e);
    challenge();
  }
  for (let i = 0; i < 40 && !wanted.every((k) => seen[k]); i++) {
    if (challenge()) continue;
    // A match in between: a replay, which never counts.
    derby(i % 2 ? 'uninvited' : 'dirt', i % 3 > 0);
    agree('a replay');
  }
  ok(wanted.every((k) => seen[k]), 'not every challenge was played both ways: ' + Object.keys(seen));

  // More meetings than the save keeps in full.
  edit(mem, (s) => {
    while (s.meetings.length < 60) s.meetings.unshift(Object.assign({}, s.meetings[0]));
    s.totals.w += 100;
    s.totals.l += 50;
  });
  expect.w += 100;
  expect.l += 50;
  w = toMap(mem);
  agree('a full list');
  let more = 0;
  for (let i = 0; i < 12 && more < 2; i++) {
    if (challenge()) more++;
    else derby('dirt', true);
  }
  ok(more === 2, 'no challenges with a full list');
  agree('past the cap');
  ok(raw(mem).meetings.length === 60, 'the list is ' + raw(mem).meetings.length + ' long');
});

// ---------------------------------------------------------------- 5. back to where it was opened
// Three packs waiting and a training choice for each of the four.
function loaded(from) {
  const mem = copy(from);
  const w = device({});
  edit(mem, (s) => {
    const used = [s.team.gk].concat(s.team.out, s.team.bench, s.rival.gk, s.rival.out, s.rival.bench);
    const free = w.FS.STARS.filter((q) => !used.includes(q.id)).map((q) => q.id);
    s.packs = [
      { id: 't1', kind: 'victory', must: false, offer: free.slice(0, 2) },
      { id: 't2', kind: 'training', must: false, offer: [s.team.gk].concat(s.team.out) },
      { id: 't3', kind: 'scout', must: false, themes: Object.keys(w.FS.CareerScout.THEMES).slice(0, 3), offer: null },
    ];
    for (const k of ['captain', s.team.gk].concat(s.team.out)) Object.assign(s.people[k], { xp: 110, picks: [] });
  });
  return mem;
}
// Opens one of the three from wherever we are and sees it through, back to there.
function one(w, id, open, home, o) {
  open();
  at(w, 'career/packs', 'the list of packs from ' + home);
  hit(w, 'open:' + id);
  settle(w, Object.assign({ stop: [home] }, o));
  at(w, home, 'after pack ' + id);
}
// Every way out of the shared screens, from one home. open: to the packs.
function outAndBack(w, home, go) {
  const leave = (label, open) => {
    open();
    hit(w, 'back');
    at(w, home, label + ', BACK');
    open();
    w.frames(10);
    w.key('Escape');
    w.frames(2);
    at(w, home, label + ', Escape');
  };
  leave('the packs', go.packs);
  go.packs();
  hit(w, 'open:t1');
  hit(w, 'back'); // LATER
  at(w, home, 'LATER on a pack');
  if (go.rivalry) leave('the rivalry', go.rivalry);
  go.profile();
  hit(w, 'back');
  if (where(w) !== home) hit(w, 'back'); // the line-up it was opened from
  at(w, home, 'a card');
  one(w, 't1', go.packs, home);
  one(w, 't2', go.packs, home, { later: true });
  // Two were opened, one is left: it is opened straight.
  go.pack();
  if (where(w) === 'career/packs') hit(w, 'open:t3');
  settle(w, { stop: [home], later: true });
  at(w, home, 'after the last pack');
  same(read(w.mem).packs, 0, 'packs left');
}

section('5. packs and training come back to where they were opened', () => {
  part('from the map', () => {
    const w = toMap(loaded(snaps.scout));
    const crew = () => {
      send(w, { a: 'crew' });
      hit(w, K.ids(w).find((id) => id.indexOf('card:') === 0));
    };
    outAndBack(w, 'own/map', { packs: () => send(w, { a: 'packs' }), pack: () => send(w, { a: 'packs' }), rivalry: () => send(w, { a: 'rivalry' }), profile: crew });
  });
  part('from the hub', () => {
    const w = device(loaded(snaps.scout));
    enter(w);
    outAndBack(w, 'career/hub', {
      packs: () => hit(w, 'packs'), pack: () => hit(w, 'packs'), rivalry: () => hit(w, 'rivalry'),
      profile: () => (hit(w, 'crew'), hit(w, K.ids(w).find((id) => id.indexOf('card:') === 0))),
    });
  });
  part('training from the map', () => {
    for (const how of ['lock', 'back', 'Escape']) {
      const w = toMap(loaded(snaps.scout));
      send(w, { a: 'train' });
      at(w, 'career/train', 'training from the map');
      if (how === 'lock') settle(w, { stop: ['own/map'] });
      else {
        for (let i = 0; i < 8 && where(w) === 'career/train'; i++) {
          w.frames(10);
          if (how === 'back') hit(w, 'back');
          else w.key('Escape');
          w.frames(2);
        }
      }
      at(w, 'own/map', 'training, ' + how);
    }
  });
  for (const [e, leg, then] of [['scout', '', 'own/offer'], ['cup', 'semi', 'own/bracket'], ['moo', '', 'own/champion']]) {
    part('from the report after ' + e, () => {
      const w = toMap(loaded(snaps[e + (leg ? '-' + leg : '')]));
      kickBue(w, e, leg);
      finish(w, 2, 0, feats(false));
      press(w, 'rematch');
      at(w, 'own/paper', e);
      hit(w, 'next');
      at(w, 'career/report', 'after the paper');
      const go = (to) => () => say(w, { a: 'go', to });
      // Somebody may have won a new pack in this match: three of ours and theirs.
      const extra = read(w.mem).packs - 3;
      ok(extra >= 0, 'packs went missing');
      edit(w.mem, (s) => (s.packs = s.packs.filter((p) => p.id[0] === 't')));
      w.FS.Career.live.sync();
      outAndBack(w, 'career/report', { packs: go('packs'), pack: go('pack'), rivalry: go('rivalry'), profile: () => say(w, { a: 'profile', key: 'captain' }) });
      hit(w, 'next');
      settle(w, { stop: [then] });
      at(w, then, 'on from the report');
    });
    part('the report, training, then ' + then, () => {
      const w = toMap(loaded(snaps[e + (leg ? '-' + leg : '')]));
      kickBue(w, e, leg);
      finish(w, 2, 0, feats(false));
      press(w, 'rematch');
      hit(w, 'next');
      hit(w, 'next');
      at(w, 'career/train', 'the report, then training');
      settle(w, { stop: [then] });
      at(w, then, 'training, then the chapter’s next screen');
    });
  }
  part('walking away from an offer: your rival’s news, then the map', () => {
    const w = toMap(copy(snaps.scout));
    kickBue(w, 'scout');
    finish(w, 2, 0, feats(true));
    press(w, 'rematch');
    const trail = settle(w, { walk: true });
    at(w, 'own/map', 'after walking away');
    ok(trail.includes('career/news'), 'no news of who the rival took: ' + trail);
  });
  part('a challenge accepted from the report', () => {
    const mem = loaded(snaps.short);
    edit(mem, (s) => (s.challenge = { kind: 'dare', id: 'dare', title: 'A DARE', text: 'Do it.', reward: '+30 XP' }));
    const w = toMap(mem);
    kickBue(w, 'short', '');
    finish(w, 2, 0, feats(false));
    press(w, 'rematch');
    hit(w, 'next');
    at(w, 'career/report', 'after the paper');
    say(w, { a: 'go', to: 'rivalry' });
    hit(w, 'challenge');
    at(w, 'match', 'the dare');
    finish(w, 2, 0);
    press(w, 'rematch');
    settle(w, { stop: ['career/report'] });
    bug(where(w) === 'own/map', 'a challenge accepted from the report ends on ' + where(w) + ', the report of the match before it, not the chapter’s map (js/road.js: start() keeps camp)');
  });
});

// ---------------------------------------------------------------- 6. nothing twice
section('6. nothing counts twice', () => {
  part('full time told again', () => {
    for (const [from, go] of [[snaps.dirt, (w) => kickBue(w, 'dirt')], [{}, null]]) {
      const mem = copy(from);
      const w = go ? toMap(mem) : device(mem);
      if (go) go(w);
      else {
        start(w, 'madrid');
        hit(w, 'play');
      }
      const m = finish(w, 2, 0);
      const was = mem[KEY];
      for (let i = 0; i < 4; i++) w.FS.Road.finished(m);
      w.FS.App.quitMatch();
      w.frames(2);
      same(mem[KEY] === was, true, (go ? 'bue' : 'rio') + ': the save moved');
    }
  });
  part('quitting a match, and quitting at full time', () => {
    const mem = copy(snaps.dirt);
    const w = toMap(mem);
    // A look at a stop is noted in the chapter's state, a match not played is not.
    const moved = () => {
      const s = raw(mem);
      return JSON.stringify([s.totals, s.people, s.claimed, s.packs, (((s.chapters.bue || {}).state || {}).played) || 0]);
    };
    const was = moved();
    kickBue(w, 'dirt');
    w.FS.App.match.score = [0, 4];
    w.FS.App.togglePause();
    press(w, 'quit');
    at(w, 'own/map', 'quitting');
    ok(moved() === was, 'a match quit half way counted');
    kickBue(w, 'dirt');
    const m = w.FS.App.match;
    m.score = [2, 0];
    m.winner = 0;
    m.phase = 'fulltime';
    w.FS.App.togglePause();
    press(w, 'quit');
    at(w, 'result', 'quitting at full time');
    same(raw(mem).chapters.bue.state.played, 1, 'quitting at full time');
    press(w, 'rematch');
    settle(w);
    at(w, 'own/map', 'and on');
    same(raw(mem).chapters.bue.state.played, 1, 'counted again');
  });
  part('a reload on the full-time screen', () => {
    const mem = copy(snaps.scout);
    let w = toMap(mem);
    kickBue(w, 'scout');
    finish(w, 2, 0, feats(true));
    const was = progress(mem);
    w = toMap(mem);
    ok(progress(mem) === was, 'the reload changed the save');
    hit(w, 'offer');
    at(w, 'own/offer', 'the offer waits');
    settle(w);
    ok(!!raw(mem).chapters.bue.state.signed, 'nobody signed after the reload');
  });
  part('a second tab that went further', () => {
    for (const chapter of ['bue', 'rio']) {
      const mem = chapter === 'bue' ? copy(snaps.enforcers) : {};
      const a = chapter === 'bue' ? toMap(mem) : device(mem);
      if (chapter === 'rio') start(a, 'madrid');
      // The second tab may first be told that the other one saved, and asked again.
      const play = (w) => {
        const go = () => (chapter === 'bue' ? kickBue(w, 'enforcers') : hit(w, 'play'));
        go();
        if (where(w) === 'match') return;
        hit(w, 'ok');
        if (chapter === 'bue') visit(w);
        go();
      };
      const b = chapter === 'bue' ? toMap(mem, { seed: 2 }) : device(mem, { seed: 2 });
      if (chapter === 'rio') enter(b);
      play(a);
      play(b);
      finish(b, 2, 0);
      press(b, 'rematch');
      settle(b);
      const was = mem[KEY];
      finish(a, 0, 3);
      ok(mem[KEY] === was, chapter + ': the older tab wrote over the newer');
      press(a, 'rematch');
      if (has(a, 'ok')) hit(a, 'ok');
      settle(a);
      ok(where(a) === 'career/hub' || where(a) === 'own/map', chapter + ': the older tab ends on ' + where(a));
      ok(mem[KEY] === was, chapter + ': the older tab wrote afterwards');
    }
  });
  part('every button twice', () => {
    const run = (double) => {
      const mem = {};
      const w = device(mem, { double });
      winRio(w);
      hit(w, 'next');
      for (const [e, leg] of STOPS) {
        const seq = raw(mem).seq;
        kickBue(w, e, leg);
        same(raw(mem).seq, seq + 1, e + ': one press, one match');
        finish(w, 2, 0, feats(true));
        press(w, 'rematch');
        settle(w);
      }
      // Whatever still waits, and the rival's next challenge.
      send(w, { a: 'packs' });
      for (let i = 0; i < 12 && read(mem).packs > 0; i++) {
        if (where(w) === 'own/map') send(w, { a: 'packs' });
        if (where(w) === 'career/packs') hit(w, K.ids(w).find((id) => id.indexOf('open:') === 0));
        settle(w, { stop: ['career/packs'] });
      }
      if (where(w) !== 'own/map') hit(w, 'back');
      kickBue(w, 'dirt');
      finish(w, 2, 0);
      press(w, 'rematch');
      settle(w);
      const ch = read(mem).rivalry.challenge;
      if (ok(!!ch, 'no challenge after it all')) {
        send(w, { a: 'rivalry' });
        const stake = K.ids(w).find((id) => id.indexOf('stake:') === 0);
        if (ch.kind === 'stake' && stake) hit(w, stake);
        hit(w, 'challenge');
        finish(w, 3, 0);
        press(w, 'rematch');
        settle(w);
      }
      return mem[KEY];
    };
    const once = run(false);
    const twice = run(true);
    ok(once === twice, 'pressing twice changed the career: ' + once.length + ' / ' + twice.length);
  });
  part('a device that cannot save', () => {
    const mem = {};
    const w = device(mem, { deaf: true });
    winRio(w);
    hit(w, 'next');
    for (const [e, leg] of STOPS) bue(w, e, { leg, all: true });
    at(w, 'own/map', 'unsaved');
    ok(!(KEY in mem), 'something was stored');
    let v = w.FS.Career.live.view();
    ok(v.chapter.cleared && v.summary.played === 9, 'unsaved progress: ' + JSON.stringify(plain(v.chapter)));
    w.FS.App.toTitle();
    enter(w);
    hit(w, 'summary');
    hit(w, 'replay');
    at(w, 'match', 'unsaved replay');
    finish(w, 1, 0);
    press(w, 'rematch');
    settle(w);
    v = w.FS.Career.live.view();
    ok(v.chapter.cleared && w.FS.Road.preview().state === 'ok', 'unsaved progress was lost');
  });
});

// ---------------------------------------------------------------- 7. old saves
section('7. careers saved by older versions, and damaged ones', () => {
  // Opens a stored career through the menu, looks, plays on and holds that nothing went.
  function moved(name, stored, key) {
    const mem = { [key]: stored };
    const was = JSON.parse(stored);
    const w = device(mem);
    enter(w);
    at(w, 'career/hub', name);
    ok(mem[key] === stored && (key === KEY || !(KEY in mem)), name + ': looking wrote the save');
    const v = read(mem);
    const own = v.chapter.own;
    hit(w, 'crew');
    const bench = v.team.bench.find((q) => q.pos !== 'gk');
    const out = v.team.out;
    if (bench) {
      hit(w, 'bench:' + bench.id);
      hit(w, 'swap:' + out[0].id);
    } else say(w, { a: 'lineup', gk: v.team.gk.id, out: [out[1].id, out[0].id] });
    hit(w, 'done');
    ok(mem[KEY] && raw(mem).v === 2, name + ': nothing was written');
    const s = raw(mem);
    const crew = (q) => [q.team.gk].concat(q.team.out, q.team.bench).sort();
    same(crew(s), crew(was), name + ': the crew');
    if (was.v === 2) {
      same([s.totals.w, s.totals.l], [was.totals.w, was.totals.l], name + ': the record');
      ok(Object.keys(was.people).every((k) => s.people[k] && s.people[k].xp >= was.people[k].xp), name + ': XP lost');
      ok(was.claimed.every((k) => s.claimed.includes(k)) && was.badges.every((b) => s.badges.some((q) => q.id === b.id)), name + ': rewards lost');
      ok(was.packs.every((p) => s.packs.some((q) => q.id === p.id)), name + ': a waiting pack is gone');
      same(s.meetings.length, was.meetings.length, name + ': meetings');
      for (const id of Object.keys(was.chapters)) {
        same(s.chapters[id].state, was.chapters[id].state, name + ': ' + id + '’s own progress');
        same(s.chapters[id].cleared, was.chapters[id].cleared, name + ': ' + id + ' cleared');
        same(Object.keys(s.chapters[id].fx), Object.keys(was.chapters[id].fx), name + ': ' + id + '’s matches');
      }
    } else {
      same(s.totals.w + s.totals.l, was.results.filter((r) => r.n === 1 || r.n === 4).length, name + ': the record');
      same(Object.keys(s.chapters.rio.fx).length, was.results.length, name + ': matches');
    }
    const rec = record(mem);
    // And it plays on.
    const must = read(mem).stage;
    if (must === 'pack') hit(w, 'pack'), settle(w);
    if (own) {
      const d = read(mem).chapter;
      visit(w);
      at(w, 'own/map', name + ': the map');
      const stars = opened(w, 'map').vm.stars.got;
      same(stars, d.stars.got, name + ': stars');
    } else if (read(mem).stage === 'cleared') {
      hit(w, 'summary');
      at(w, 'career/summary', name);
    } else if (read(mem).stage === 'match') {
      hit(w, 'play');
      at(w, 'match', name + ': the next match');
      w.FS.App.togglePause();
      press(w, 'quit');
    }
    same(record(mem), rec, name + ': the record after playing on');
    return { w, mem };
  }
  part('version 1', () => {
    for (const name of Object.keys(K.V1)) moved('v1 ' + name, K.V1[name], OLD);
  });
  part('1.4, mid Rio', () => moved('mid Rio', K.V2.rio, KEY));
  part('1.4, mid Buenos Aires', () => {
    const { w, mem } = moved('mid Buenos Aires', K.V2.bue, KEY);
    hit(w, 'stop:short');
    hit(w, 'play');
    finish(w, 2, 0, feats(false));
    press(w, 'rematch');
    settle(w);
    same([where(w), raw(mem).chapters.bue.state.at], ['own/map', 5], 'the next stop');
  });
  part('1.4, Buenos Aires won', () => {
    const { mem } = moved('Buenos Aires won', K.V2.done, KEY);
    const w = device(mem);
    enter(w);
    hit(w, 'summary');
    const s = opened(w, 'summary').vm.summary;
    same([s.played, s.won], [9, 9], 'YOUR CUP of an old career');
    hit(w, 'replay');
    at(w, 'match', 'its replay');
  });
  part('a damaged save with a good backup', () => {
    const mem = copy(cleared);
    const good = device(mem);
    const backup = plain(good.FS.Save.collect(good.localStorage));
    const rec = record(mem);
    mem[KEY] = mem[KEY].slice(0, 200);
    const w = device(mem);
    enter(w);
    at(w, 'career/origin', 'damaged');
    const torn = mem[KEY];
    hit(w, 'back');
    at(w, 'legends', 'BACK from a damaged save');
    ok(mem[KEY] === torn, 'looking at a damaged save wrote over it');
    ok(w.FS.Save.restore(w.localStorage, backup), 'the backup would not go back');
    hit(w, 'road');
    at(w, 'career/hub', 'restored');
    same([record(mem), read(mem).chapter.cleared], [rec, true], 'what came back');
  });
  part('a damaged chapter', () => {
    for (const [name, from] of [['half way', snaps.short], ['won', cleared]]) {
      const mem = copy(from);
      edit(mem, (s) => (s.chapters.bue.state = { v: 1, at: 'what' }));
      const broken = plain(raw(mem).chapters.bue.state);
      const rec = record(mem);
      const w = device(mem);
      enter(w);
      at(w, 'career/hub', 'a damaged chapter, ' + name);
      same(record(mem), rec, 'the record');
      const big = name === 'won' ? 'summary' : 'play';
      hit(w, big);
      if (name === 'won') hit(w, K.ids(w).includes('replay') ? 'replay' : 'visit');
      const stuck = where(w);
      // Silently back on the hub: the button did nothing and nothing says why.
      const told = stuck === 'career/hub' && w.FS.App.state === 'career' && !!(opened(w, 'hub') || { extra: {} }).extra.notice;
      bug(stuck === 'own/map' || stuck === 'match' || told, 'a chapter whose state cannot be read (' + name + '): ' + big.toUpperCase() + ' ends on ' + stuck + ' with no word why');
      if (where(w) !== 'career/hub') continue;
      if (has(w, 'ok')) hit(w, 'ok'); // having read it
      travel(w, 'rio');
      same(read(mem).chapter.id, 'rio', 'the way out');
      same(raw(mem).chapters.bue.state, broken, 'the damaged state was thrown away');
    }
  });
});

// ---------------------------------------------------------------- 8. a third chapter
// A chapter that runs itself and is in nobody's code, with screens of its own.
// kind: 'full', 'nosum' (no summary) or 'throws' (summary and stars do).
function third(kind, shown) {
  return (w) => {
    const ui = {
      screen: '',
      open(screen, model, extra) {
        ui.screen = screen;
        ui.career = model.career;
        ui.extra = extra;
        shown.push(screen);
      },
      refresh() {}, step() {}, draw() {}, drawResult() {},
      items() {
        const b = (id, x, a) => ({ id, x, y: 600, w: 200, h: 80, a });
        if (ui.screen === 'map') return [b('back', 40, { a: 'back' }), b('play', 400, { a: 'play', e: 'only' })];
        return [b('next', 400, { a: 'next' })];
      },
      tap(x, y) {
        const b = ui.items().find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
        if (b) ui.on(b.a);
      },
    };
    const boom = () => {
      throw new Error('a chapter that throws');
    };
    const def = {
      id: 'zed', v: 1, n: 3, name: 'THIRD', city: 'Zed Town', venue: 'par', after: 'bue', ui: () => ui,
      fresh: () => ({ v: 1, n: 0 }),
      read: (s) => (s && s.v === 1 ? { v: 1, n: s.n } : null),
      view: (s) => ({ n: s.n }),
      plan(s, x, attempt, o) {
        const rival = w.FS.Career.origins()[0];
        return {
          v: 2, attempt, chapter: 'zed', fixture: 'only', n: 1, kind: 'local', title: 'ONLY', replay: !!(o && o.e && s.n > 0), venue: 'par', difficulty: 'easy', duration: 60, items: null, ending: 'pens', fight: null, start: null,
          sides: [
            { name: x.origin.name, short: x.origin.short, full: x.origin.crew, kit: x.origin.kit, captain: x.you.captain, gk: x.you.gk, out: x.you.out },
            { name: 'Them', short: 'THM', full: 'Them', kit: rival.rival.kit, captain: w.FS.Legends.clean(Array.from(w.FS.Rivals).find((r) => r.n === 'Profe Siesta')), gk: x.you.gk === 'arana' ? 'dibu' : 'arana', out: w.FS.STARS.filter((q) => q.pos !== 'gk' && !x.you.owned.includes(q.id)).slice(0, 2).map((q) => q.id) },
          ],
        };
      },
      report: () => ({}),
      finish: (s, x, plan, r) => ({
        state: { v: 1, n: s.n + 1 }, outcome: { attempt: plan.attempt, won: r.winner === 0, replay: plan.replay, next: 'map' },
        grants: [{ key: 'zed:cup', kind: 'trophy', id: 'zedcup', name: 'THE THIRD CUP', icon: '🏆', text: 'Yours.' }],
      }),
      act: () => null,
      stars: kind === 'throws' ? boom : (s) => ({ got: Math.min(1, s.n), max: 1 }),
      cleared: (s) => s.n > 0,
    };
    if (kind === 'full') def.summary = (s) => ({ played: s.n, won: s.n, done: s.n ? 1 : 0, of: 1, next: s.n ? '' : 'ONLY', finale: s.n ? { label: 'REPLAY ONLY', e: 'only', leg: '' } : null });
    if (kind === 'throws') def.summary = boom;
    // It comes right after Buenos Aires here, so the real chapters that do step aside.
    for (const q of Array.from(w.FS.CareerChapters.list())) if (q.after === 'bue') w.FS.CareerChapters.drop(q.id);
    if (!w.FS.CareerChapters.add(def)) throw new Error('the chapter was refused');
    w.zed = ui;
  };
}

for (const kind of ['full', 'nosum', 'throws']) {
  const run = () => {
    const mem = copy(cleared);
    const shown = [];
    const o = { install: third(kind, shown) };
    let w = device(mem, o);
    enter(w);
    at(w, 'career/hub', 'with a third chapter');
    visit(w);
    at(w, 'own/map', 'Buenos Aires’s map');
    same((opened(w, 'map').vm.career || {}).next, { id: 'zed', place: 'Zed Town' }, 'vm.career.next');
    send(w, { a: 'travel', id: 'zed' });
    at(w, 'own/map', 'the third chapter’s map');
    same(w.FS.Career.live.view().chapter.id, 'zed', 'travelled');
    hit(w, 'play');
    at(w, 'match', 'its match');
    finish(w, 2, 0);
    press(w, 'rematch');
    at(w, 'own/paper', 'its paper');
    settle(w);
    at(w, 'own/map', 'back on its map');
    let v = w.FS.Career.live.view();
    ok(v.chapter.cleared && v.badges.filter((b) => b.name === 'THE THIRD CUP').length === 1, 'cleared, with its trophy');
    ok(!w.zed.career.next, 'nowhere left to go, but vm.career.next says ' + JSON.stringify(plain(w.zed.career.next)));

    w = device(mem, o);
    enter(w);
    at(w, 'career/hub', 'reopened');
    hit(w, 'summary');
    at(w, 'career/summary', 'YOUR CUP');
    const sum = opened(w, 'summary').vm.summary;
    same([sum.played, !!sum.replay], kind === 'full' ? [1, true] : [null, false], 'YOUR CUP of the third chapter');
    if (kind === 'full') {
      hit(w, 'replay');
      at(w, 'match', 'its replay');
      finish(w, 2, 0);
      press(w, 'rematch');
      settle(w);
      at(w, 'own/map', 'after its replay');
      hit(w, 'back');
    } else {
      hit(w, 'visit');
      at(w, 'own/map', 'the way in');
      hit(w, 'back');
    }
    at(w, 'career/hub', 'out again');
    for (const id of ['rio', 'bue', 'zed', 'rio', 'zed']) {
      travel(w, id);
      at(w, id === 'rio' ? 'career/hub' : 'own/map', 'travel to ' + id);
      same(w.FS.Career.live.view().chapter.id, id, 'travel');
    }
    same([raw(mem).chapters.rio.cleared, raw(mem).chapters.bue.cleared, raw(mem).chapters.zed.state.n], [true, true, kind === 'full' ? 2 : 1], 'all three kept');
  };
  // What a chapter throws is logged by the career, and that is all it may do.
  const quiet = () => {
    const from = errors.length;
    part(kind, run);
    if (kind !== 'throws') return;
    const mine = errors.splice(from);
    ok(mine.length > 0, 'the throwing chapter was never asked');
    errors.push(...mine.filter((e) => !e.includes('a chapter that throws')));
  };
  section('8. a third chapter, ' + { full: 'with a summary', nosum: 'without one', throws: 'whose summary and stars throw' }[kind], quiet);
}

// ---------------------------------------------------------------- 9. the way in
section('9. Road.preview writes nothing', () => {
  const look = (name, mem, o) => {
    const before = JSON.stringify(mem);
    const w = device(mem, o);
    const p = w.FS.Road.preview();
    w.FS.Road.preview();
    w.FS.Workshop.open();
    w.frames(5);
    ok(JSON.stringify(mem) === before, name + ': the way in wrote ' + Object.keys(mem).filter((k) => !before.includes(JSON.stringify(mem[k]).slice(1, -1))).join(' '));
    return p;
  };
  same(look('nothing', {}).state, 'none', 'no career');
  same(look('broken', { [KEY]: '{{{' }).state, 'broken', 'a broken one');
  for (const name of Object.keys(snaps)) same(look(name, copy(snaps[name])).state, 'ok', name);
  look('all won', copy(cleared));
  look('packs waiting', loaded(snaps.scout));
  look('a full store that will not save', copy(cleared), { deaf: true });
  const damaged = copy(cleared);
  edit(damaged, (s) => (s.chapters.bue.state = 7));
  look('a damaged chapter', damaged);
  // A career with no album beside it, as after a restore of the career alone.
  const alone = { [KEY]: cleared[KEY] };
  // Where the album lags behind the career, looking writes it.
  marked = 'y';
  look('no album yet (js/career.js c.load → collect)', alone);
  for (const name of Object.keys(K.V2)) look('1.4 ' + name, { [KEY]: K.V2[name] });
  for (const name of Object.keys(K.V1)) look('v1 ' + name, { [OLD]: K.V1[name] });
  marked = '';
});

console.log(bad ? bad + ' PROBLEMS' : 'legend21: all good');
process.exit(bad ? 1 : 0);
