'use strict';
// Venezuela's test bench: the whole real game plus the chapter, with no screen.
//   const { load, cpu, play, ok, done } = require('./venezuela-load.js');
//   const w = load({ mem });   w.FS, w.frames(n), w.key('Enter'), w.tap(x, y), w.fx, w.careers
//   load({ register: false })  the game as it was before Venezuela: not on the career's map
// Not a check itself. Development only.
const path = require('path');
const paris = require('./paris-load.js');

const root = path.join(__dirname, '..');
const CHAPTER = ['cast', 'track', 'rules', 'courts', 'hud', 'art', 'view', ''].map((n) => 'js/chapters/venezuela' + (n && '-' + n) + '.js');
const { GAME, cpu, play, ok, same, plain, section, done } = paris;

// o.mem: what localStorage holds, shared with the next load for a reload. o.deaf: it will not save.
// o.register: false takes the chapter off the career's list.
function load(o) {
  o = o || {};
  const w = paris.load({ mem: o.mem, deaf: o.deaf, search: o.search });
  if (o.register === false) w.FS.CareerChapters.drop('ven');
  w.fx = require('./venezuela-fixture.js')(w.FS);
  w.careers = () => require('./venezuela-career.js')(w.FS, { par: require('./paris-fixture.js'), bue: require('./buenosaires-fixture.js') });
  return w;
}

// A match straight from a plan, dressed as the chapter does it. null when the plan is refused.
function match(FS, plan) {
  const m = FS.CareerMatch.start(plan, { fight: 0 });
  if (!m) return null;
  if (FS.VenezuelaTrack) FS.VenezuelaTrack.watch(m, plan);
  if (FS.VenezuelaRules) FS.VenezuelaRules.apply(m, plan);
  if (FS.VenezuelaHud) m.paint = FS.VenezuelaHud;
  return m;
}

module.exports = { root, GAME, CHAPTER, load, match, cpu, play, ok, same, plain, section, done };
