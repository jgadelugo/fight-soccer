'use strict';
// Headless check of js/save.js: a copy brings everything back, survives being pasted
// about, never half-replaces what is on the device, and can be undone. Also that
// sw.js would keep every script the page loads.
//   node tools/savecheck.js
const fs = require('fs');
const path = require('path');
const game = require('./headless.js');
const shelf = (start) => {
  const mem = Object.assign({}, start);
  return { mem, getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
};
const root = path.join(__dirname, '..');
const FS = game().FS;
const L = FS.Legends;
const S = FS.Save;
const K = { l: 'fightsoccer.legends', c: 'fightsoccer.career.v2', p: 'fightsoccer.practice', u: 'fightsoccer.before-restore' };
let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const snap = (s) => JSON.stringify(Object.keys(s.mem).filter((k) => k !== K.u).sort().map((k) => [k, s.mem[k]]));

// A full shelf, with names that are not plain letters.
const legend = (n) => Object.assign(L.fresh(), { n });
const store = L.cleanStore({
  list: ['Ñoño', 'Abuela 🩴', 'C', 'D', 'E', 'F'].map(legend), cur: 1, streak: 3, best: 7, beaten: ['salsa'], forge: true,
  powers: Array.from({ length: L.MAX_POWERS }, (x, i) => ({ name: 'POWER ' + i, shout: '¡TOMA!', act: 'throw', fx: 'knock' })),
});
const full = shelf({ [K.l]: JSON.stringify(store), [K.p]: JSON.stringify({ best: 12, moon: 1 }) });
{
  const c = FS.Career.create({ storage: full });
  c.start('barcelona');
  const p = c.begin();
  c.finish({ attempt: p.attempt, score: [2, 1], pens: null, winner: 0 });
}

L.store = L.cleanStore(null);
const data = S.collect(full, Date.UTC(2026, 11, 25));
const code = S.toCode(data);
ok('a copy of a full shelf is under 40,000 characters', code.length < 40000, code.length);
ok('the code reads back the same', same(S.fromText(code).data, data));
ok('also inside a message, broken over lines', same(S.fromText('Fight Soccer save, 2026-12-25.\n' + code.replace(/(.{70})/g, '$1\r\n  ') + '\n\nSent from my phone').data, data));
ok('a cut code says so', S.fromText(code.slice(0, -5)).why === 'short' && S.fromText(code.slice(0, 300)).why === 'short');
ok('anything else is refused', S.fromText('').why === 'none' && S.fromText(null).why === 'none' && S.fromText('hello').why === 'none' && S.fromText('FS1.4.!!!!').why === 'bad' && S.fromText('FS1.4.bnVs').why === 'bad' && S.fromText('x'.repeat(2100000)).why === 'bad');
const d = S.describe(data);
ok('it says what is in it', d.bad.length === 0 && d.say[0] === '6 Legends, 40 powers, 1 boss beaten' && d.say.includes('best target streak 12'), d);
ok('the career too', d.say.includes('Barcelona career, 1 of 5 matches'), d);
ok('an empty device has nothing', S.describe(S.collect(shelf())).say.length === 0 && S.describe(S.collect(null)).say.length === 0);

// Onto a new device.
const fresh = shelf();
ok('it goes onto a new device', S.restore(fresh, S.fromText(code).data) && snap(fresh) === snap(full), snap(fresh).slice(0, 200));
ok('and can be undone, but the album stays', S.canUndo(fresh) && S.undo(fresh) && Object.keys(fresh.mem).filter((k) => k !== K.u).join() === FS.Collection.KEY, Object.keys(fresh.mem));
ok('and the undo can be undone', S.canUndo(fresh) && S.undo(fresh) && snap(fresh) === snap(full));

// Over something else. Only what the copy has is replaced.
const other = shelf({ [K.l]: JSON.stringify(L.cleanStore({ list: [legend('Old')] })), [K.c]: full.mem[K.c], 'fightsoccer.setup': '{"v":3}' });
const before = snap(other);
S.restore(other, { v: 1, legends: store });
ok('a copy without a career leaves the career alone', other.mem[K.c] === full.mem[K.c] && JSON.parse(other.mem[K.l]).list.length === 6 && other.mem['fightsoccer.setup'] === '{"v":3}');
ok('undo brings the old Legends back', S.undo(other) && snap(other) === before);

// Hostile and damaged copies.
S.restore(other, { legends: { list: [{ n: '<img src=x>', stats: { spd: 9999 } }, 5], cur: -3, powers: 'x' } });
const l = JSON.parse(other.mem[K.l]);
ok('a made-up Legend is cleaned like any other', same(l, L.cleanStore(l)) && l.list.every((x) => L.STATS.every((s) => x.stats[s] <= L.HIGH)));
S.undo(other);
const kept = other.mem[K.u];
ok('nothing usable changes nothing', !S.restore(other, { v: 1 }) && !S.restore(other, { legends: 'x', practice: [] }) && snap(other) === before && other.mem[K.u] === kept);
for (const v of [1, 2, 9]) {
  ok('a broken career (v ' + v + ') is left out and named', S.describe({ career: { v, origin: 'atlantis' } }).bad[0] === 'career' && !S.restore(other, { career: { v, origin: 'atlantis' } }) && snap(other) === before);
}

// A browser that runs out of room part of the way.
for (let room = 0; room < 4; room++) {
  const tight = shelf(JSON.parse(JSON.stringify(other.mem)));
  const set = tight.setItem;
  let n = 0;
  tight.setItem = (k, v) => {
    if (n++ === room) throw new Error('full');
    set(k, v);
  };
  ok('full after ' + room + ' writes: all or nothing', !S.restore(tight, data) && snap(tight) === before && tight.mem[K.u] === kept);
}
const shut = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
ok('blocked storage never throws', !S.restore(shut, data) && !S.canUndo(shut) && !S.undo(shut) && S.describe(S.collect(shut)).say.length === 0);

// The offline copy reads its list from the page: the pattern must find every script.
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const pattern = /matchAll\((\/.*\/g)\)/.exec(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'))[1];
const found = [...html.matchAll(new RegExp(pattern.slice(1, -2), 'g'))].map((m) => m[1]);
// Also the ones js/graphics.js loads later, for whoever wants them.
const scripts = html.split('<script src=').length - 1 + html.split('<link rel="later" href=').length - 1;
ok('the offline copy has every script, and they exist', found.filter((f) => /\.js(\?|$)/.test(f)).length === scripts && scripts > 20 && found.every((f) => fs.existsSync(path.join(root, f.split('?')[0]))), found);
// One version on every script, or a browser can mix the new page with files it kept from the old one. The
// ones that are loaded later too: those would be old for whoever has the new graphics on.
const versions = (page) => [...page.matchAll(/<(?:script src|link rel="later" href)="([^"?]+)([^"]*)"/g)];
const oneVersion = (page) => {
  const l = versions(page);
  return l.length === scripts && /^\?v=\d+$/.test(l[0][2]) && l.every((m) => m[2] === l[0][2]);
};
ok('every script has the same ?v= number, now or later', oneVersion(html), [...new Set(versions(html).map((m) => m[2]))]);
for (const [what, tag] of [['of the page', '<script src="'], ['loaded later', '<link rel="later" href="']]) {
  const at = html.lastIndexOf(tag);
  const odd = (v) => html.slice(0, at) + html.slice(at).replace(/\?v=\d+/, v);
  ok('and one script ' + what + ' with another number, or none, is noticed', at > 0 && !oneVersion(odd('?v=999')) && !oneVersion(odd('')));
}

console.log(bad ? 'FAILED' : 'OK');
process.exit(bad ? 1 : 0);
