'use strict';
// Made-up Rookie careers for Wave 3A, each stopped where something is to be tried.
// The computer played every match of them: nobody's real save is in here.
//   const all = require('./w3careers.js').read();   // { name: { about, save } }, save as the browser keeps it
//   node tools/w3careers.js                         // plays them all again and writes tools/w3careers.json
//   node tools/w3careers.js derby moo               // only these
const fs = require('fs');
const path = require('path');
const K = require('./w3kit.js');
const FILE = path.join(__dirname, 'w3careers.json');

const next = (v) => (v.chapter.own ? v.chapter.done : v.fixture.id);
const at = (ch, n) => (v) => v.chapter.id === ch && v.stage === 'match' && next(v) === n;
const cleared = (ch) => (v) => v.chapter.id === ch && v.stage === 'cleared';
// He has a plan for the match that is next, and with some of them a certain one.
const planned = (...ids) => (run) => {
  const t = run.c.own.tactic(run.view().chapter.id);
  return !!t && (!ids.length || ids.includes(t.id));
};
// Somebody new on the bench, a level or so below the others, who has not played yet.
const latecomer = (run) => {
  run.c.wear(null);
  const g = run.g;
  const s = run.state();
  s.packs.push({ id: 'k' + ++s.packN, kind: 'scout', must: false, ch: s.chapter, fx: null, themes: null, theme: null, offer: null });
  g.store[g.FS.CareerSave.ROOKIE] = JSON.stringify(s);
  const again = K.career(g, run.opts);
  again.chores();
  return again.view().signing ? again : null;
};
// Finds the free one and finishes: a crew that wins with its passes.
const TEAMWORK = Object.assign({}, K.STYLES.combine, { base: 'hard' });
// want: what has to be true of the career where it stops; with another seed until it is.
const RECIPES = {
  rematch: { about: 'Rio, the rematch next', seed: 3, style: 'normal', stop: at('rio', 'rematch') },
  salsa: { about: 'Rio, Capt. Salsa has beaten them twice', seed: 5, style: 'beginner', help: false, stop: (v, run) => at('rio', 'salsa')(v) && ((run.state().chapters.rio.fx.salsa || {}).lost || 0) >= 2 },
  dirt: { about: 'Buenos Aires, first stop', seed: 4, style: 'normal', stop: at('bue', 0) },
  derby: { about: 'Buenos Aires, the first derby next, after two meetings full of passes', seed: 11, style: TEAMWORK, stop: at('bue', 3), want: planned('receiver') },
  short: { about: 'Buenos Aires, short-handed next', seed: 6, style: 'brawling', stop: at('bue', 4) },
  revenge: { about: 'Buenos Aires, the revenge match next, for a crew that fights', seed: 8, style: 'brawling', stop: at('bue', 6), want: planned('distance') },
  moo: { about: 'Buenos Aires, Big Moo next', seed: 9, style: 'defensive', stop: at('bue', 7) },
  paris: { about: 'Paris, first stop', seed: 10, style: 'normal', stop: at('par', 0) },
  guests: { about: 'Paris, the derby next, for a crew that shoots from far away', seed: 12, style: 'long', stop: at('par', 4), want: planned('press') },
  night: { about: 'Paris, the three shows next', seed: 13, style: 'strong', stop: at('par', 6) },
  pigeon: { about: 'Paris, Lady Pigeon next: not finished', seed: 14, style: 'normal', stop: at('par', 7) },
  champion: { about: 'Paris won, story matches only', seed: 15, style: 'normal', stop: cleared('par') },
  struggler: { about: 'Paris won the hard way: few wins', seed: 16, style: 'easy', stop: cleared('par') },
  explorer: { about: 'Paris won, with a lot of scouting and dares', seed: 17, style: 'normal', scouting: 0.5, dares: true, stop: cleared('par') },
  latecomer: { about: 'The Tour, stop 3 next, with somebody new on the bench', seed: 18, style: 'strong', stop: at('tour', 2), after: latecomer },
  revengetour: { about: 'The Tour, the rival next', seed: 19, style: 'strong', stop: at('tour', 3), want: planned() },
  final: { about: 'The Tour, the final next', seed: 20, style: 'strong', stop: at('tour', 4) },
  toured: { about: 'The Tour is won', seed: 21, style: 'strong', stop: cleared('tour') },
};

function make(name) {
  const q = RECIPES[name];
  for (let i = 0; i < 12; i++) {
    const g = K.open({ seed: q.seed + i * 100 });
    let run = K.career(g, { style: q.style, help: q.help, scouting: q.scouting, dares: q.dares });
    if (!run.until(q.stop)) throw new Error(name + ': the road ended first');
    if (q.want && !q.want(run)) continue;
    const log = run.log;
    if (q.after && !(run = q.after(run))) continue;
    return { name, about: q.about, seed: g.seed, matches: log.length, won: log.filter((l) => l.won).length, save: g.store[g.FS.CareerSave.ROOKIE] };
  }
  throw new Error(name + ': no seed gives what is wanted');
}

module.exports = { FILE, RECIPES, make, read: () => JSON.parse(fs.readFileSync(FILE, 'utf8')) };

if (!K.serve(make) && require.main === module) {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(RECIPES);
  K.pool(__filename, names).then((all) => {
    const out = fs.existsSync(FILE) ? module.exports.read() : {};
    for (const q of all) {
      out[q.name] = { about: q.about, save: q.save };
      console.log(q.name.padEnd(10) + String(q.matches).padStart(3) + ' matches, ' + q.won + ' won, ' + Math.round(q.save.length / 1024) + ' KB, seed ' + q.seed);
    }
    fs.writeFileSync(FILE, JSON.stringify(out, null, 1) + '\n');
  }, (e) => { console.error(e); process.exitCode = 1; });
}
