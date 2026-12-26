'use strict';
// The whole game with Bring Your Crew in it, for its checks. Not a check itself. As
// tools/headless.js, with the lines of tools/crewhooks.js put in on the way when the shared
// files do not have them yet.
//   const w = require('./crewgame.js')();          // everything, js/main.js too
//   require('./crewgame.js')({ store, now })       // the same options as headless.js
//   require('./crewgame.js')({ only: true })       // whichever crew files there are, and no js/main.js hooks
const fs = require('fs');
const path = require('path');
const game = require('./headless.js');
const hooks = require('./crewhooks.js');
const root = path.join(__dirname, '..');

const there = (f) => fs.existsSync(path.join(root, f));
// Once js/main.js has the hooks it needs js/crew.js, whatever is asked for.
const wired = () => !hooks.missing('js/main.js', fs.readFileSync(path.join(root, 'js/main.js'), 'utf8')).length;
function listed(only) {
  const part = only && !wired();
  const list = game.listed().filter((f) => !hooks.SCRIPTS.includes(f));
  list.splice(list.indexOf('js/touch.js'), 0, ...hooks.SCRIPTS.filter((f) => !part || (there(f) && f !== 'js/crew.js')));
  return list;
}
module.exports = function (o) {
  o = o || {};
  const source = o.only ? undefined : (f, text) => (hooks.FILES.includes(f) ? hooks.apply(f, text) : text);
  return game(Object.assign({ scripts: listed(o.only), source }, o));
};
module.exports.listed = listed;
