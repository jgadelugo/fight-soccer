'use strict';
// Chapter 3's test bench: the whole real game plus the chapter, with no screen.
//   const { load, cpu, play, ok, done } = require('./paris-load.js');
//   const w = load({ mem });   w.FS, w.frames(n), w.key('Enter'), w.tap(x, y)
// Not a check itself. Development only.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const CHAPTER = ['cast', 'chem', 'flair', 'track', 'rules', 'hud', 'art', 'view', ''].map((n) => 'js/chapters/paris' + (n && '-' + n) + '.js');
const GAME = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1).split('?')[0]);

// The game's scripts in order, with the chapter's put in before js/touch.js
// (those that are not in index.html yet, and exist).
function scripts() {
  const extra = CHAPTER.filter((f) => !GAME.includes(f) && fs.existsSync(path.join(root, f)));
  const at = GAME.indexOf('js/touch.js');
  return GAME.slice(0, at).concat(extra, GAME.slice(at));
}
const made = {};
const compiled = (f) => (made[f] = made[f] || new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }));

function blank() {
  const kept = {};
  return new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'width' || k === 'height') return k in kept ? kept[k] : 10;
      if (!(k in kept)) kept[k] = blank();
      return kept[k];
    },
    set(t, k, v) {
      kept[k] = v;
      return true;
    },
    apply: () => blank(),
  });
}

// o.mem: what localStorage holds, shared with the next load for a reload.
// o.deaf: it will not save. o.after: more script files to run last.
function load(o) {
  o = o || {};
  const mem = o.mem || {};
  const keys = {};
  const el = () => ({ style: {}, dataset: {}, width: 1280, height: 720, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, getContext: () => blank(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), appendChild() {}, setAttribute() {}, querySelectorAll: () => [], blur() {}, focus() {} });
  let clock = 0;
  const w = {
    console, innerWidth: 1280, innerHeight: 720,
    addEventListener: (e, fn) => (keys[e] = (keys[e] || []).concat(fn)),
    requestAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    performance: { now: () => clock }, navigator: {},
    location: { search: o.search || '', hash: '', href: 'file:///index.html', protocol: 'file:', origin: '', pathname: '' },
    history: { replaceState() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: {
      getItem: (k) => (k in mem ? mem[k] : null),
      setItem: (k, v) => {
        if (o.deaf) throw new Error('no storage');
        mem[k] = String(v);
      },
      removeItem: (k) => delete mem[k],
    },
    document: { getElementById: el, createElement: el, querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: el(), head: el(), documentElement: el() },
    btoa, atob,
  };
  w.window = w;
  vm.createContext(w);
  for (const f of scripts().concat(o.after || [])) compiled(f).runInContext(w);
  w.mem = mem;
  w.frames = (n) => {
    for (let i = 0; i < n; i++) {
      clock += 1000 / 30;
      w.FS.App.tick(1 / 30, clock);
    }
  };
  w.key = (code) => {
    for (const e of ['keydown', 'keyup']) for (const fn of keys[e] || []) fn({ code, key: code, repeat: false, preventDefault() {} });
    w.frames(1);
  };
  w.tap = (x, y) => {
    w.FS.App.tap(x, y);
    w.frames(1);
  };
  return w;
}

// Both sides to the CPU, as tools/careermatchcheck.js does it: the player's side
// plays at `level` (normal), the other at the match's own.
function cpu(FS, m, level) {
  for (const s of m.seats) s.ctrl = null;
  m.seats.length = 0;
  m.teams[0].human = null;
  const mine = FS.DIFF[level || 'normal'];
  for (const name of ['speedOf', 'aiOutfield', 'aiKeeper', 'aiPen']) {
    const real = m[name];
    m[name] = function (p, ...rest) {
      const theirs = m.diff;
      if (p.team === 0) m.diff = mine;
      const out = real.call(this, p, ...rest);
      m.diff = theirs;
      return out;
    };
  }
  const plan = m.duelPlan;
  m.duelPlan = function (s, p) {
    const theirs = m.diff;
    if (p.team === 0) m.diff = mine;
    plan.call(this, s, p);
    m.diff = theirs;
  };
  return m;
}

// Plays to the end. each(m) runs after every step. false when it never finished.
function play(m, each, max) {
  const STEP = 1 / 120;
  for (let i = 0; i < (max || 900) * 120 && !m.done; i++) {
    m.update(STEP);
    if (each) each(m, i);
  }
  return m.done;
}

// ---- a very small test runner
let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 40) console.log('  FAIL ' + what);
  return !!yes;
};
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
const same = (a, b, what) => ok(JSON.stringify(plain(a)) === JSON.stringify(plain(b)), what + ': ' + JSON.stringify(plain(a)) + ' / ' + JSON.stringify(plain(b)));
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};
const done = (what) => {
  console.log(bad ? bad + ' FAILED' : what || 'all good');
  process.exitCode = bad ? 1 : 0;
};

module.exports = { root, GAME, CHAPTER, scripts, load, cpu, play, ok, same, plain, section, done };
