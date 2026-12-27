'use strict';
// Where the parts of Wave 4B meet: what a newer game or a mishap left on the shelf, seen by
// copies, restores and the SAVES screen. docs/legends/wave-4b-compatibility.md
//   node tools/compat-togethercheck.js
const K = require('./compatkit.js');
const LEGENDS = 'fightsoccer.legends';
const ROOKIE = 'fightsoccer.career.rookie';
let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 400)));
}
const boxOf = (mem) => ({ getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] });
const open = (store) => {
  const d = K.device(store);
  return { mem: d.mem, FS: d.FS, S: d.FS.Save, box: boxOf(d.mem) };
};

{
  // A shelf from a newer game: this one reads what it can and never writes it.
  const store = K.get('ven/veteran').store;
  const newer = Object.assign(JSON.parse(store[LEGENDS]), { v: 7, hats: ['fez'] });
  newer.list[0].hat = 'fez';
  store[LEGENDS] = JSON.stringify(newer);
  const was = store[LEGENDS];
  const d = open(store);
  d.FS.Legends.store.streak = 3;
  ok('a newer shelf is not written over', d.FS.Legends.save() === false && d.mem[LEGENDS] === was);
  const copy = d.S.collect(d.box);
  ok('a copy has the newer shelf as it stands, not what this game made of it', JSON.stringify(copy.legends) === was, copy.legends);
  const other = open(K.get('legends/shelf').store);
  other.FS.Legends.store.best = 9;
  other.FS.Legends.save();
  ok('another copy goes over it', d.S.restore(d.box, other.S.collect(other.box)) && d.mem[LEGENDS] !== was);
  const kept = () => Object.keys(d.mem).filter((k) => k.startsWith(LEGENDS + '.bad')).some((k) => d.mem[k] === was);
  ok('and the newer one is put aside first', kept());
  ok('an undo brings it back', d.S.undo(d.box) && d.mem[LEGENDS] === was);
}
for (const [key, name] of [[LEGENDS, 'Legends'], [ROOKIE, 'Rookie career'], ['fightsoccer.career.v2', 'Classic career'], ['fightsoccer.collection.v1', 'Album']]) {
  const store = K.get('ven/veteran').store;
  store[key] = store[key].slice(0, -40);
  const d = open(store);
  ok('torn text is not passed over in silence: ' + name, d.S.unread(d.box).join() === name, d.S.unread(d.box));
}
const called = K.names().filter((name) => {
  const d = open(K.get(name).store);
  return d.S.unread(d.box).length;
});
ok('no old save is called damaged', !called.length, called);
{
  // A torn shelf, then a Legend made: both the text and the Legend are there afterwards.
  const store = K.get('legends/shelf').store;
  store[LEGENDS] = store[LEGENDS].slice(0, -40);
  const torn = store[LEGENDS];
  const d = open(store);
  ok('a torn shelf is put aside at the first save', d.FS.Legends.save() && d.mem[LEGENDS + '.bad'] === torn);
}

console.log(bad ? bad + ' FAILED' : 'OK');
process.exitCode = bad ? 1 : 0;
