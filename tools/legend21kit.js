'use strict';
// What tools/legend21check.js drives the game with: a pretend device that is only
// ever tapped and typed at, and careers written by the game as it was before 2.1.
// Not a check itself.
const vm = require('vm');
const zlib = require('zlib');
const game = require('./headless.js');

const KEY = 'fightsoccer.career.v2';
const OLD = 'fightsoccer.career.v1';
const errors = []; // every console.error any device has made

const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));

// The same numbers every run, so a run can be repeated.
const SEEDED = `(function () {
  let a = SEED;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})()`;

// o: { deaf, seed, install(w), double }
function device(mem, o) {
  o = o || {};
  let clock = 0;
  const say = (...a) => errors.push(a.map((q) => (q && q.stack) || String(q)).join(' '));
  const w = game({ store: mem, now: () => clock, console: { log: console.log, info() {}, warn() {}, debug() {}, error: say } });
  vm.runInContext(SEEDED.replace('SEED', String(o.seed === undefined ? 1 : o.seed)), w);
  w.breakStore = !!o.deaf;
  w.mem = mem;
  w.double = !!o.double; // every button is pressed twice, quickly
  if (o.install) o.install(w);
  w.frames = (n) => {
    for (let i = 0; i < n; i++) {
      clock += 1000 / 30;
      w.FS.App.tick(1 / 30, clock);
    }
  };
  w.key = (code) => {
    for (const e of ['keydown', 'keyup']) w.fire(e, { code, key: code, repeat: false, preventDefault() {} });
    w.frames(1);
  };
  spy(w);
  return w;
}

// Notes what production code hands to the screens, and changes nothing.
function spy(w) {
  w.saw = { open: [], result: null, draws: [] };
  for (const name of ['CareerView', 'BueView']) {
    const V = w.FS[name];
    if (!V) continue;
    const open = V.open;
    V.open = function (screen, model, extra) {
      w.saw.open.push({ view: name, screen, vm: model, extra: extra || {} });
      if (w.saw.open.length > 80) w.saw.open.shift();
      return open.apply(this, arguments);
    };
    const draw = V.drawResult;
    V.drawResult = function (ctx, t, outcome) {
      w.saw.result = outcome;
      return draw.apply(this, arguments);
    };
  }
}
// The last time this screen was opened, or undefined.
const opened = (w, screen) => w.saw.open.filter((q) => q.screen === screen).pop();

const chapterUi = (w) => w.FS.CareerChapters.get(w.FS.Career.live.view().chapter.id).ui();
function where(w) {
  const s = w.FS.App.state;
  if (s !== 'career') return s;
  return w.FS.RoadChapter.on ? 'own/' + chapterUi(w).screen : 'career/' + w.FS.CareerView.screen;
}
function items(w) {
  const s = w.FS.App.state;
  if (s === 'legends') return Array.from(w.FS.Workshop.walk.items());
  if (s !== 'career') return [];
  return Array.from(w.FS.RoadChapter.on ? chapterUi(w).items() : w.FS.CareerView.items());
}
const button = (w, id) => items(w).find((q) => q.id === id && !q.off);

// Waits for a button to be on show, then taps the middle of it.
function hit(w, id) {
  let b = null;
  for (let i = 0; i < 80 && !(b = button(w, id)); i++) w.frames(i < 20 ? 1 : 4);
  if (!b) throw new Error('no button ' + id + ' on ' + where(w) + ': ' + items(w).map((q) => q.id).join(' '));
  w.frames(10);
  b = button(w, id) || b;
  const at = [b.x + b.w / 2, b.y + b.h / 2];
  w.FS.App.tap(at[0], at[1]);
  if (w.double) {
    w.FS.App.tap(at[0], at[1]);
    w.frames(3);
    w.FS.App.tap(at[0], at[1]);
  }
  w.frames(1);
}
const has = (w, id) => !!button(w, id);
const ids = (w) => items(w).map((q) => q.id);

// A button of the full-time screen: 'rematch' is the first one, 'menu' the second.
function press(w, name) {
  w.frames(24);
  const b = w.FS.UI.BTN[name];
  const at = [b[0] + b[2] / 2, b[1] + b[3] / 2];
  w.FS.App.tap(at[0], at[1]);
  if (w.double) w.FS.App.tap(at[0], at[1]);
  w.frames(1);
}

// What a chapter's screen sends to js/roadchapter.js, for the things its buttons
// are being redrawn for (packs, train, rivalry, travel).
function send(w, action) {
  if (!w.FS.RoadChapter.on) throw new Error('not on a chapter screen: ' + where(w));
  w.frames(10);
  chapterUi(w).on(action);
  w.frames(2);
}
// The same for the shared screens.
function say(w, action) {
  if (where(w).indexOf('career/') !== 0) throw new Error('not on a shared screen: ' + where(w));
  w.frames(10);
  w.FS.CareerView.on(action);
  w.frames(2);
}

// The career as the save has it, by the career's own reading. Writes nothing.
function read(mem) {
  const w = mem.reader || reader;
  const c = w.FS.Career.create({ storage: { getItem: (k) => (k in mem ? mem[k] : null), setItem() {} } });
  return c.load() === 'ok' ? plain(c.view()) : null;
}
let reader = null;
const raw = (mem) => JSON.parse(mem[KEY]);
// Changes a stored save, to set something up that would take long to play.
function edit(mem, change) {
  const s = raw(mem);
  change(s);
  s.rev++;
  mem[KEY] = JSON.stringify(s);
}

// ---------------------------------------------------------------- matches
// Ends the match now. did: puts what happened into the match first, so the
// chapter's own report sees it.
function finish(w, a, b, did) {
  const m = w.FS.App.match;
  if (!m || w.FS.App.state !== 'match') throw new Error('no match on: ' + where(w));
  if (did) did(m);
  m.score = [a, b];
  if (a === b) m.pens = { team: 0, n: [3, 2], m: [[1, 1, 0, 1, 0], [1, 0, 1, 0, 0]], t: 0, p: null, res: '' };
  m.winner = a >= b ? 0 : 1;
  m.done = true;
  w.frames(2);
  if (w.FS.App.state !== 'result') throw new Error('no full time: ' + where(w));
  w.frames(20);
  return m;
}
// For Buenos Aires's watcher. all: everything any of its stars asks for. plain:
// a match with nothing to write home about.
const feats = (all) => (m) => {
  const seen = m.bueSeen;
  if (!seen) return;
  const goal = { team: 0, own: false, by: 'captain', special: true, strike: 'volley', green: true, short: true, start: false, clock: 5 };
  seen.goals = all ? [goal] : [];
  seen.fights = all ? [{ won: true, you: 'captain', foe: 'captain', byYou: true }] : [];
  seen.punches = all ? 0 : 3;
  seen.slides = all ? 3 : 0;
  seen.trailed = all ? 1 : 0;
  m.stats[0].red = all ? 0 : 1;
  if (all) (m.bue = m.bue || {}).wall = 1;
};

// Presses on until a hub, a chapter's map, a match or a full-time screen.
// o: { later: training is put off, walk: nobody is signed from an offer, stop: [where] }
function settle(w, o) {
  o = o || {};
  const trail = [];
  for (let i = 0; i < 80; i++) {
    const at = where(w);
    trail.push(at);
    if ((o.stop || []).includes(at)) return trail;
    const list = ids(w);
    const first = (head) => list.find((id) => id.indexOf(head) === 0);
    const press1 = (id) => hit(w, id);
    if (at === 'career/train') {
      if (o.later) press1('back');
      else {
        press1(items(w).find((q) => q.id.indexOf('opt:') === 0 && !q.off).id);
        press1('lock');
      }
    } else if (at === 'career/pack') {
      if (first('theme:')) press1(first('theme:'));
      else if (first('card:')) {
        press1(first('card:'));
        press1('yes');
        if (where(w) === 'career/pack' && ids(w).some((id) => id.indexOf('leave:') === 0)) {
          press1(ids(w).find((id) => id.indexOf('leave:') === 0));
          press1('yes');
        }
      } else if (first('leave:')) press1(first('leave:'));
      else if (list.includes('yes')) press1('yes');
      else w.frames(15); // the wrapper is still shaking
    } else if (at === 'career/news' || at === 'career/chemnews') press1('next');
    else if (at === 'career/lineup') press1(list.includes('keep') ? 'keep' : list.includes('done') ? 'done' : 'back');
    else if (at === 'career/captain') press1('stay');
    else if (at === 'career/summary') press1('back');
    else if (at === 'career/report') press1('next');
    else if (at === 'own/paper') press1('next');
    else if (at === 'own/offer') {
      if (o.walk) press1('walk');
      else press1(first('card:') || 'walk');
      press1('yes');
    } else if (at === 'own/champion') press1(list.includes('more') ? 'more' : 'back');
    else if (at === 'own/bracket' || at === 'own/event') press1('back');
    else return trail;
  }
  throw new Error('stuck: ' + trail.slice(-8).join(' > '));
}

// ---------------------------------------------------------------- ways in
// From the title screen, the way a player goes: L, then ROAD TO LEGEND.
function enter(w) {
  if (w.FS.App.state !== 'title') w.FS.App.toTitle();
  w.frames(2);
  w.key('KeyL');
  hit(w, 'road');
}
function start(w, origin) {
  enter(w);
  const o = w.FS.Career.ORIGINS[origin];
  const pair = ids(w).find((id) => id === 'pair:' + origin || id === 'pair:' + o.rivalOrigin);
  hit(w, pair);
  hit(w, 'origin:' + origin);
  hit(w, 'yes');
}
// The next Rio match, from the hub and back to it.
function rio(w, a, b, o) {
  hit(w, 'play');
  finish(w, a, b);
  press(w, 'rematch');
  return settle(w, o);
}
// One stop of Buenos Aires, from its map up to the full-time screen.
function kickBue(w, e, leg) {
  hit(w, 'stop:' + e);
  if (leg && has(w, 'play:' + leg)) hit(w, 'play:' + leg);
  else hit(w, 'play');
}
// ... and through it, back to the map. o: { score, all, leg, walk, later, stop }
function bue(w, e, o) {
  o = o || {};
  kickBue(w, e, o.leg);
  const s = o.score || [2, 0];
  finish(w, s[0], s[1], feats(!!o.all));
  press(w, 'rematch');
  return settle(w, o);
}
// Buenos Aires in order: event, leg.
const STOPS = [['dirt'], ['enforcers'], ['scout'], ['uninvited'], ['short'], ['cup', 'semi'], ['cup', 'final'], ['revenge'], ['moo']];

// ---------------------------------------------------------------- old saves
// Version 1, written by the version 1 game (as in tools/careersavecheck.js).
const V1 = {
  offer: '{"v":1,"origin":"barcelona","seq":1,"captain":{"kind":"ready","id":"mareo"},"captainDone":false,"team":{"gk":"loco","out":["tarzan","becks"],"bench":[]},"rival":{"captain":"chancla","gk":"dibu","out":["bala","rainha"]},"xp":{"captain":20,"loco":20,"tarzan":20,"becks":20},"results":[{"n":1,"won":false,"score":[1,2],"pens":null}],"finalLosses":0,"offer":["diez","josedelu","oscar"],"signing":null}',
  cleared: '{"v":1,"origin":"barcelona","seq":6,"captain":{"kind":"ready","id":"mareo"},"captainDone":true,"team":{"gk":"loco","out":["diez","becks"],"bench":["tarzan"]},"rival":{"captain":"chancla","gk":"dibu","out":["bala","oscar"]},"xp":{"captain":160,"loco":160,"tarzan":20,"becks":160,"diez":140},"results":[{"n":1,"won":false,"score":[1,2],"pens":null},{"n":2,"won":true,"score":[2,1],"pens":null},{"n":3,"won":true,"score":[2,1],"pens":null},{"n":4,"won":true,"score":[2,1],"pens":null},{"n":5,"won":true,"score":[2,1],"pens":null}],"finalLosses":1,"offer":null,"signing":{"you":"diez","rival":"oscar","replaced":"rainha"}}',
};
// Version 2, written by the game at commit 851a279 (career 1.4 with Buenos Aires),
// deflated. rio: three matches in, two packs waiting. bue: four stops in. done:
// Buenos Aires won.
const PACKED = {
  rio:
    '7VZLbxs3EP4riznzsJaRIuYtaFXHaGIbiYuiEHQY7VK7jChyS3ItO8L+92L42JWc2NalaAvkJHF2ODP85pvHHu6BzxjIGjisfzpvNTCw4h74BQMn/gJ+zsBY2UgNHLZYW1kDgwo7jyTaw0ZqumsF1o+QDFUt6koh' +
    'DKPmTSc08DUqJ0bZL0aLUeYFbslcswEOylQGGJjeA1+AR/sVKa6VqDYOlvRHVy19QosaYTkw6ITplCALB7E9dMDflgw6SRf5YsnA+eAFt8KFt+2kdgGBxqBywEsG6Jx0Pv53eC/SPy+ywkqZYK9ksJZNm1U3UiUF' +
    '14lK4vHhcrRfKYEa+BmDzvhtELXogZcDg9bsAqgEYnrHwGCLNsQfP9Ri1XtgoKO1ltCXhNf6gZIoraOvHjj8evXp813xcT6/u7q+hIElw8H/c/cJq75LBu7ez4vbq59/+/22uHz3cQ7DkkHVdwHLgcU8/d9xdh6t' +
    '/y+jnPj/A+d/GOfYXn7AfAzzMUax4SaMXoCozBCV/wJE5SsQdVhtgMUfDq4yAZnvY3IA5CESAwMr71EdDRzSFHQ/DLFarvppiK1QIZ1chfZohFmUukUSTSMsXE0gX1xMKO9BTdPatxaGwFsy/Zq226ionfxlmr95' +
    'TT++6WTz8YFZvXxZnWCsWuy8sCP26RwKkSR8H9KxT/nge+gUPrpQCMqQhLhmNHBve8EonVYAX8zYWcCUSKh7pQaWm8HJJs5Z+dSE7+3KvGQhrTPZxBmbHZsYxnoIfFICrainax69mDS3QnipmwjfczUbe4KXnrjz' +
    'pHrTDnd2EkI0aZoUWCusydJciYsy4FGhrQ9OLSoldJOjXsa6iiGHXG9mwPKW2BmsWmCw7QmzvA4+27NbEZpJCo5O+WDWa+LMAmopvsaFVHrUhnbB7Pd88uuJ9VI3r7mO6T3Nc1pSn26noWEqlFtK64KM85ApXhst' +
    'eEnrtTQ8vpHvpB5FwXfWon4qmxAy38Oj6YGn3js2nlRqtK53CisRtvBY3KEp1I3ILIsNKp0oPdfHQyy0QDJQhvc0wo9Pt5Ks7Kl60LngJPv1xgci72EXC+Gw2yd2PeFOJFu4UMYLYe7Guj7m5ZiagcgbSj+G5LwV' +
    'uBlhiZymIqCKaQX1+9kRLxMfnMeNmCiRj7lwbj+8+3P+qbi5LmhN+HB1PaeP4oFG4h9SswJ1XRgtCrMufCukdcUXI7UrKApKwg4t2b05UCloGDsIdW2ncnrwvf02rhcDWanerk6LxO+kOzXoXoXsQi3Xa1n1yj8C' +
    'B23sFhWE7hyCu5tIELj3WTY6sDu9IBMijNg8Xaf8LYe/AQ==',
  bue:
    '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',
  done:
    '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',
};
const V2 = {};
for (const k of Object.keys(PACKED)) V2[k] = zlib.inflateRawSync(Buffer.from(PACKED[k], 'base64')).toString('utf8');

reader = device({});

module.exports = {
  KEY, OLD, V1, V2, STOPS, errors, plain, device, where, items, ids, has, hit, press, send, say, opened, read, raw, edit,
  finish, feats, settle, enter, start, rio, kickBue, bue,
};
