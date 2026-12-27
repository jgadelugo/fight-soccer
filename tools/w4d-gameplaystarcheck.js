'use strict';
// Venezuela's counted stars (3 beats, 3 saves or blocks of his special, 4 keeper saves):
// the star shown in the match, the one the career gives from the facts and the count that
// was reached must agree, and a star earned before is never taken back. Seeded.
//   node tools/w4d-gameplaystarcheck.js [matches for each traveller and event]
const fs = require('fs');
const path = require('path');
process.env.W3_STEP = '120';
const C = require('./w4campaign.js');
const K = require('./w3kit.js');

const N = Number(process.argv[2]) || 2;
const STYLES = ['easy', 'normal', 'strong'];
const AT = { foto: 'block', derbi: 'beat', pase: 'save' };
const COUNT = { block: (f) => f.photo.saved + f.photo.blocked, beat: (f) => f.tactic_beaten, save: (f) => f.saves };
const quiet = { log() {}, warn() {}, info() {}, error: console.error };

let bad = 0;
const fail = (what) => {
  bad++;
  console.log('FAIL ' + what);
};
const seen = { played: 0, earned: 0, missed: 0 };
for (const i of [0, 1, 2]) {
  for (const stop of C.work({ part: 'trip', i, seed: 100 + i })) {
    const id = AT[stop.e];
    if (!id) continue;
    let after = stop.save;
    // One more than N: the last plays it again with the stars already earned.
    for (let n = 0; n <= N; n++) {
      const old = n === N;
      const g = K.open({ seed: 1000 + n, console: quiet });
      const FS = g.FS;
      let save = stop.save;
      if (old) {
        // What the first match left, with the two stars beside the win earned under the old rule.
        const q = JSON.parse(after);
        const t = q.chapters.ven.state.events[stop.e].stars;
        t[1] = t[2] = true;
        save = JSON.stringify(q);
      }
      g.store[FS.CareerSave.ROOKIE] = save;
      const ch = FS.CareerChapters.get('ven');
      const run = K.career(g, {});
      run.chores();
      const plan = run.c.own.begin('ven', { e: stop.e });
      if (!plan) {
        fail('no match at ' + stop.e);
        continue;
      }
      g.dice(i * 101 + n * 7919 + stop.e.length);
      const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
      ch.dress(m, plan);
      K.drive(FS, m, STYLES[(i + n) % 3]);
      K.play(m);
      const facts = ch.report(m);
      const result = FS.CareerMatch.result(m);
      const shown = !!m.ven.got[id];
      FS.CareerMatch.end();
      const got = run.c.own.finish(result, facts);
      const out = got && (got.outcome || got);
      const where = stop.e + ' ' + (plan.rules.ven.tactic || '') + ' traveller ' + i + ' match ' + n;
      if (!out || !out.stars) {
        fail(where + ': the match did not count');
        continue;
      }
      seen.played++;
      if (n === 0) after = g.store[FS.CareerSave.ROOKIE];
      const k = out.stars.findIndex((s) => s.id === id);
      const count = COUNT[id](facts);
      const need = FS.VenezuelaTrack.NEEDS[id];
      if (old) {
        if (!out.stars[1].got || !out.stars[2].got) fail(where + ': a star earned before was taken back');
        continue;
      }
      const given = !!(out.stars[k] && out.stars[k].got);
      if (shown !== given) fail(where + ': ' + id + ' shown ' + shown + ', given ' + given + ', count ' + count);
      if (given !== count >= need) fail(where + ': ' + id + ' given ' + given + ' at ' + count + ' of ' + need);
      seen[given ? 'earned' : 'missed']++;
    }
  }
}
if (!seen.earned || !seen.missed) fail('both outcomes are needed: earned ' + seen.earned + ', missed ' + seen.missed);
console.log((bad ? bad + ' FAILED' : 'OK') + ': ' + seen.played + ' matches, counted star earned in ' + seen.earned + ' and not in ' + seen.missed);
process.exitCode = bad ? 1 : 0;
