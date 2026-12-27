'use strict';
// Fight Soccer — Wave 4B, history: careers that are cut off, mistyped, missing a part or
// hostile. Each one either loads, with everything outside the damaged part kept, or says
// 'broken' and leaves the stored text exactly as it was. Never a crash.
//   node tools/compat-history-damage.js     (about a minute, three devices side by side)
const K = require('./compatkit.js');
const game = require('./headless.js');

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 600)));
}
const J = JSON.stringify;
const DEVICES = [['v30/open', 'classic'], ['w3b/rio', 'rookie'], ['v1/custom', 'v1']];
// node compat-history-damage.js --device 0: only that one, for the run that starts them all.
const only = process.argv[2] === '--device' ? DEVICES[+process.argv[3]] : null;

// One game for them all: only the storage changes under it.
let store = {};
const w = game({ console: { log() {}, warn() {}, info() {}, error() {} } });
w.localStorage.getItem = (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null);
w.localStorage.setItem = (k, v) => (store[k] = String(v));
w.localStorage.removeItem = (k) => delete store[k];
const FS = w.FS;

// What load said, or what was thrown. 'ok' ones are shown and written.
function open(key, slot, text) {
  store = { [K.KEYS[key]]: text };
  try {
    const c = FS.Career.create({ slot, storage: w.localStorage, random: () => 0.37 });
    const how = c.load();
    if (how !== 'ok') return { how, kept: store[K.KEYS[key]] === text && Object.keys(store).length === 1 };
    const v = c.view();
    c.passport();
    c.rivalry();
    c.profile('captain');
    c.lineup({ gk: v.team.gk.id, out: v.team.out.map((q) => q.id) });
    c.begin();
    return { how };
  } catch (e) {
    return { how: 'threw', why: String(e.stack || e).split('\n').slice(0, 3).join(' | ') };
  }
}

// The fields of a career, each top-level one and the important ones inside.
function fields(o) {
  const out = Object.keys(o).map((k) => [k]);
  const into = (path) => {
    const q = path.reduce((a, k) => (a === null || a === undefined ? a : a[k]), o);
    if (q && typeof q === 'object') for (const k of Object.keys(q).slice(0, 3)) out.push(path.concat(k));
  };
  for (const p of [['captain'], ['captain', 'legend'], ['team'], ['team', 'out'], ['rival'], ['rival', 'people'], ['people'], ['people', 'captain'], ['chapters'], ['chapters', 'rio'], ['chapters', 'rio', 'fx'], ['meetings'], ['meetings', '0'], ['packs'], ['packs', '0'], ['totals'], ['past'], ['past', 'matches', '0'], ['chem'], ['powers'], ['titles'], ['results'], ['xp']]) into(p);
  return out;
}
const VALUES = [undefined, null, -1, 1e308, 'x', '__proto__', [], [null], JSON.parse('{"__proto__":{"v":9},"constructor":1}')];

for (const [name, key] of only ? [only] : []) {
  const slot = key === 'rookie' ? 'rookie' : 'classic';
  const text = K.get(name).store[K.KEYS[key]];
  // Cut off anywhere.
  const cuts = [];
  for (let i = 0; i < 40; i++) {
    const got = open(key, slot, text.slice(0, Math.floor((text.length * i) / 40)));
    if (got.how !== 'broken' || !got.kept) cuts.push([i, got]);
  }
  ok(name + ': cut off at forty places, it is broken and untouched', cuts.length === 0, cuts.slice(0, 3));
  // One field missing or of the wrong kind.
  const threw = [];
  const touched = [];
  let n = 0;
  for (const path of fields(JSON.parse(text))) {
    for (const v of VALUES) {
      const o = JSON.parse(text);
      const at = path.slice(0, -1).reduce((a, k) => a[k], o);
      const last = path[path.length - 1];
      if (v !== undefined) Object.defineProperty(at, last, { value: v, enumerable: true, writable: true, configurable: true });
      else if (Array.isArray(at)) at.splice(+last, 1);
      else delete at[last];
      const got = open(key, slot, J(o));
      n++;
      if (got.how === 'threw') threw.push([path.join('.'), v === undefined ? 'missing' : v, got.why]);
      else if (got.how !== 'ok' && !got.kept) touched.push([path.join('.'), v]);
    }
  }
  ok(name + ': ' + n + ' damaged fields, none of them crashes', threw.length === 0, [threw.length].concat(threw.slice(0, 4)));
  ok(name + ': what reads as broken is left as it was', touched.length === 0, touched.slice(0, 4));
}
if (only) ok(only[0] + ': nothing hostile reached every object', require('vm').runInContext('({}).v === undefined && ({}).a === undefined', w));

// Damage in one part costs that part and nothing else.
if (!only) {
  const text = K.get('v30/veteran').store[K.KEYS.classic];
  const was = K.career(JSON.parse(text));
  const lost = [];
  // [the field made a text, what may go with it]
  const PARTS = { packs: /^packs/, meetings: /^record/, totals: /^$/, tries: /^tries/, claimed: /^claimed/, badges: /^badges/, past: /^(memories|miles|deeds)/, chem: /^bonds/, captains: /^captains/, rivalSigned: /^$/, chapters: /^(cleared|goals|won|states)/ };
  for (const [field, may] of Object.entries(PARTS)) {
    const o = JSON.parse(text);
    o[field] = 'damaged';
    store = { [K.KEYS.classic]: J(o) };
    const c = FS.Career.create({ slot: 'classic', storage: w.localStorage });
    if (c.load() !== 'ok') continue;
    const t = c.view().team;
    c.lineup({ gk: t.gk.id, out: t.out.map((q) => q.id) });
    const gone = K.lost(was, K.career(JSON.parse(store[K.KEYS.classic])), may);
    if (gone.length) lost.push([field, gone.slice(0, 3)]);
  }
  ok('a damaged part takes nothing else with it', lost.length === 0, lost);
}

// Versions and rules this game does not have.
if (!only) {
  const out = [];
  const text = K.get('w3b/named').store[K.KEYS.rookie];
  for (const change of [{ v: 3 }, { v: '2' }, { v: 0 }, { v: 1 }, { rules: 'legend' }, { rules: null }, { rules: 7 }, { rules: 'classic' }]) {
    const got = open('rookie', 'rookie', J(Object.assign(JSON.parse(text), change)));
    if (got.how !== 'broken' || !got.kept) out.push([change, got]);
  }
  ok('another version or other rules read as broken and stay', out.length === 0, out);
}

if (bad) process.exitCode = 1;
if (!only) {
  const { spawn } = require('child_process');
  const run = (i) => new Promise((done) => {
    const p = spawn(process.execPath, [__filename, '--device', String(i)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (s) => (out += s));
    p.on('close', (code) => done({ code, out }));
  });
  Promise.all(DEVICES.map((q, i) => run(i))).then((got) => {
    for (const q of got) {
      process.stdout.write(q.out);
      if (q.code) process.exitCode = 1;
    }
    console.log(process.exitCode ? '\nfailed' : '\nall ok');
  });
}
