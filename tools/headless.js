'use strict';
// The whole game with a pretend screen, for the checks. Not a check itself.
//   const game = require('./headless.js');
//   const w = game();                      // w.FS: every script of index.html, in order
//   game({ store: mem, now: () => ms })    // store: what localStorage holds, shared between two "tabs"
//   game({ scripts: ['js/core.js', ...] }) // other files
//   game({ source: (file, text) => text }) // a file as it will be, not as it is on the disk
//   w.breakStore = true                    // from now on every write throws, like a full or private browser
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// FS_ROOT=folder: another checkout of the game, to compare two versions with one tool.
const root = process.env.FS_ROOT ? path.resolve(process.env.FS_ROOT) : path.join(__dirname, '..');
const listed = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1).split('?')[0]);
const code = {};
const script = (f) => (code[f] = code[f] || new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }));
const changed = (f, source) => new vm.Script(source(f, fs.readFileSync(path.join(root, f), 'utf8')), { filename: f });

// Anything at all: a canvas, its context, what a call on it gives back.
function blank() {
  const made = {};
  return new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'width' || k === 'height') return k in made ? made[k] : 10;
      if (!(k in made)) made[k] = blank();
      return made[k];
    },
    set(t, k, v) {
      made[k] = v;
      return true;
    },
    apply: () => blank(),
  });
}

module.exports = function (o) {
  o = o || {};
  const mem = o.store || {};
  const heard = {};
  const el = () => ({ style: {}, dataset: {}, width: 1280, height: 720, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, removeEventListener() {}, getContext: () => blank(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), appendChild() {}, removeChild() {}, remove() {}, select() {}, setAttribute() {}, querySelectorAll: () => [], querySelector: () => null, focus() {}, blur() {}, click() {} });
  const w = {
    console: o.console || console,
    innerWidth: 1280,
    innerHeight: 720,
    breakStore: false,
    addEventListener: (k, f) => (heard[k] = heard[k] || []).push(f),
    removeEventListener() {},
    fire: (k, e) => (heard[k] || []).forEach((f) => f(e || {})),
    requestAnimationFrame() {},
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    performance: { now: o.now || (() => 0) },
    navigator: {},
    location: { search: '', protocol: 'file:', origin: '', pathname: '' },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null),
      setItem(k, v) {
        if (w.breakStore) throw new Error('no room');
        mem[k] = String(v);
      },
      removeItem(k) {
        delete mem[k];
      },
    },
    document: { getElementById: el, createElement: el, querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: el(), head: el(), documentElement: el() },
    btoa,
    atob,
  };
  w.window = w;
  if (o.browser) o.browser(w); // more of a browser, for a check that needs it
  vm.createContext(w);
  for (const f of o.scripts || listed()) (o.source ? changed(f, o.source) : script(f)).runInContext(w);
  return w;
};
module.exports.listed = listed;
module.exports.blank = blank;
