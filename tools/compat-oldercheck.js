'use strict';
// The other way round: the game as it was published before Wave 4B (a phone without internet
// may hold it) on what today's game wrote, and then today's game again.
//   node tools/compat-oldercheck.js [commit]
// It needs the repository's history, and git and tar. docs/legends/wave-4b-compatibility.md
const fs = require('fs');
const K = require('./compatkit.js');
const { checkout, load } = require('./compatmake.js');
const COMMIT = process.argv[2] || '7da63a3';
let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 600)));
}
const boxOf = (mem) => ({ getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] });
const lost = (a, b) => K.lost(K.ledger(a), K.ledger(b));
const copyOf = (o) => JSON.parse(JSON.stringify(o));
const SLOTS = ['classic', 'rookie'];
// Opens both careers and plays the next match where an ordinary one is waiting.
function use(FS, storage) {
  const hows = [];
  for (const slot of SLOTS) {
    const c = FS.Career.create({ slot, storage, random: () => 0.4 });
    hows.push(c.load());
    const q = c.begin();
    if (q) c.finish({ attempt: q.attempt, score: [2, 1], pens: null, winner: 0 });
  }
  return hows.join();
}

const dir = checkout(COMMIT);
try {
  const old = (mem) => load(dir, mem, 5).FS;
  for (const name of K.names()) {
    const mem = copyOf(K.get(name).store);
    // Today's game: a copy put back over it, so that every part is written, and a match.
    const d = K.device(mem);
    const data = d.S.collect(boxOf(mem));
    const wrote = !d.S.describe(data).say.length || d.S.restore(boxOf(mem), data);
    const hows = use(d.FS, boxOf(mem));
    const now = copyOf(mem);
    const was = use(old(mem), boxOf(mem));
    const gone = lost(now, mem);
    const then = copyOf(mem);
    const again = use(K.device(mem).FS, boxOf(mem));
    const after = lost(then, mem);
    ok(name + ': the older game reads it (' + was + '), and today’s after it', wrote && was === hows && again === was && !gone.length && !after.length, { hows, was, again, gone, after });
  }
  {
    // An undo that today's game left is one the older game can use, and the other way.
    const [mine, other] = [K.get('ven/veteran').store, K.get('crew/both').store];
    const mem = copyOf(mine);
    const d = K.device(mem);
    d.S.restore(boxOf(mem), d.S.collect(boxOf(other)));
    ok('the older game undoes today’s restore', old(mem).Save.undo(boxOf(mem)) && !lost(mine, mem).filter((q) => !/^powers/.test(q)).length, lost(mine, mem));
    const two = copyOf(mine);
    const o = old(two);
    o.Save.restore(boxOf(two), o.Save.collect(boxOf(other)));
    ok('today’s game undoes the older one’s restore', K.device(two).S.undo(boxOf(two)) && !lost(mine, two).filter((q) => !/^powers/.test(q)).length, lost(mine, two));
    const code = K.device(copyOf(mine)).S;
    const read = old({}).Save.fromText(code.toCode(code.collect(boxOf(mine))));
    ok('the older game reads today’s code', !!read.data && !!read.data.career && !!read.data.rookie);
  }
} finally {
  fs.rmSync(dir, { recursive: true, force: true }); // the folder checkout made
}
console.log(bad ? bad + ' FAILED' : 'OK');
process.exitCode = bad ? 1 : 0;
