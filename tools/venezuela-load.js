'use strict';
// Venezuela's test bench: the whole real game plus the chapter, with no screen.
//   const { load, cpu, play, ok, done } = require('./venezuela-load.js');
//   const w = load({ mem });   w.FS, w.frames(n), w.key('Enter'), w.tap(x, y), w.fx, w.careers
//   load({ court: false })     the game as it ships: no chapter and no courts at all
// Not a check itself. Development only.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const paris = require('./paris-load.js');

const root = path.join(__dirname, '..');
const CHAPTER = ['cast', 'track', 'rules', 'courts', 'hud', 'art', 'view', ''].map((n) => 'js/chapters/venezuela' + (n && '-' + n) + '.js');
const PREVIEW = ['tools/venezuela-adapter.js', 'tools/venezuela-short.js'];
const { GAME, cpu, play, ok, same, plain, section, done } = paris;
const there = (f) => fs.existsSync(path.join(root, f));

// What the preview adds to the game, in order, those that exist.
const extra = () => CHAPTER.concat(PREVIEW).filter((f) => !GAME.includes(f) && there(f));

// Adds the short trip to the list of chapters of this page. false when it is not written yet.
function register(FS) {
  if (!FS.VenezuelaShort) return false;
  return FS.CareerChapters.add(FS.VenezuelaShort.chapter());
}

const made = {};
const compiled = (f) => (made[f] = made[f] || new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }));

// o.mem: what localStorage holds, shared with the next load for a reload. o.deaf: it will not save.
// o.register: false leaves the chapter out of the career's list.
function load(o) {
  o = o || {};
  const w = paris.load({ mem: o.mem, deaf: o.deaf, search: o.search });
  if (o.court === false) return w;
  for (const f of extra()) compiled(f).runInContext(w);
  if (o.register !== false) w.added = register(w.FS);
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

module.exports = { root, GAME, CHAPTER, PREVIEW, extra, register, load, match, cpu, play, ok, same, plain, section, done };
