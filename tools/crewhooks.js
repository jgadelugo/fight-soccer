'use strict';
// Bring Your Crew: the few lines the shared files need, written down once. While other work
// has those files open they are put in on the way: tools/crew-preview.js serves them that way
// and tools/crewgame.js loads them that way. When the files are free:
//   node tools/crewhooks.js           says what is in and what would change
//   node tools/crewhooks.js --write   puts it into index.html, js/main.js and js/careerview.js
// Every place is looked for by the lines around it and must be there exactly once, so a file
// that has moved on is an error and never a guess. docs/legends/crew-interface.md
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

// In the order they load: after the career's own files, before js/touch.js and js/main.js.
const SCRIPTS = ['js/crewcode.js', 'js/crewcareer.js', 'js/crewmatch.js', 'js/crewart.js', 'js/crewview.js', 'js/crew.js',
  'js/liveagree.js', 'js/livematch.js', 'js/liveview.js', 'js/live.js'];

// { file, name, at: where, put: (match, nl) => what stands there afterwards, done: how to tell it is in }
const HOOKS = [
  {
    file: 'index.html', name: 'the scripts', done: /js\/crew\.js/,
    at: /<script src="js\/touch\.js(\?v=\d+)?"><\/script>/g,
    put: (m, nl) => SCRIPTS.map((f) => '<script src="' + f + (m[1] || '') + '"></script>' + nl).join('') + m[0],
  },
  {
    file: 'js/main.js', name: 'leaving a friendly', done: /if \(m\.crew\) return void FS\.Crew\.quit\(m\);/,
    at: /App\.quitMatch = function \(\) \{\r?\n    const m = App\.match;/g,
    put: (m, nl) => m[0] + nl + '    if (m.crew) return void FS.Crew.quit(m); // a friendly leaves nothing behind',
  },
  {
    file: 'js/main.js', name: 'a crew link is not a room code', done: /\/\^#\(legend\|crew\)=\/\.test\(location\.hash\)/,
    at: /\/\^#legend=\/\.test\(location\.hash\)\) return false; \/\/ [^\r\n]*/g,
    put: () => '/^#(legend|crew)=/.test(location.hash)) return false; // a shared Legend is for js/workshop.js, a shared crew for js/crew.js',
  },
  {
    file: 'js/main.js', name: 'a tap', done: /FS\.Crew\.tap\(x, y\);/,
    at: /      case 'legends':\r?\n        FS\.Workshop\.tap\(x, y\);/g,
    put: (m, nl) => "      case 'crew':" + nl + '        FS.Crew.tap(x, y);' + nl + '        break;' + nl + m[0],
  },
  {
    file: 'js/main.js', name: 'a real click, for sharing', done: /FS\.Crew\.click\(/,
    at: /    if \(App\.state === 'legends'\) FS\.Workshop\.click\(\.\.\.spot\(e\)\);/g,
    put: (m, nl) => m[0] + nl + "    if (App.state === 'crew') FS.Crew.click(...spot(e));",
  },
  {
    file: 'js/main.js', name: 'a link that waits for a good moment', done: /FS\.Crew\.poll\(\);/,
    at: /    FS\.Workshop\.poll\(\);[^\r\n]*/g,
    put: (m, nl) => m[0] + nl + '    FS.Crew.poll(); // and so does a crew',
  },
  {
    file: 'js/main.js', name: 'a step', done: /FS\.Crew\.step\(M, dt\);/,
    at: /      case 'legends':\r?\n        FS\.Workshop\.step\(M, dt\);/g,
    put: (m, nl) => "      case 'crew':" + nl + '        FS.Crew.step(M, dt);' + nl + '        break;' + nl + m[0],
  },
  {
    file: 'js/main.js', name: 'full time', done: /FS\.Crew\.finished\(m\);/,
    at: /          if \(m\.career\) \{\r?\n            FS\.Road\.finished\(m\);/g,
    put: (m, nl) => '          if (m.crew) {' + nl + '            FS.Crew.finished(m);' + nl + '            break;' + nl + '          }' + nl + m[0],
  },
  {
    file: 'js/main.js', name: 'the drawing', done: /FS\.Crew\.draw\(ctx\);/,
    at: /      case 'legends':\r?\n        FS\.Workshop\.draw\(ctx\);/g,
    put: (m, nl) => "      case 'crew':" + nl + '        FS.Crew.draw(ctx);' + nl + '        break;' + nl + m[0],
  },
  {
    file: 'js/main.js', name: 'the duos on the pitch', done: /App\.match\.career \|\| App\.match\.crew/,
    at: /if \(App\.match\.career\) FS\.ChemFx\.draw\(ctx, App\.match\);/g,
    put: () => 'if (App.match.career || App.match.crew) FS.ChemFx.draw(ctx, App.match);',
  },
  {
    file: 'js/main.js', name: 'the start', done: /FS\.Crew\.init\(App\);/,
    at: /  FS\.Workshop\.init\(App\);/g,
    put: (m, nl) => m[0] + nl + '  FS.Crew.init(App);',
  },
  {
    // js/crew.js has its button in that corner, and says the same by the bench.
    file: 'js/careerview.js', name: 'room for the button in My Crew', done: /if \(coming\) say\(ctx, coming\.n \+ ' is coming on/,
    at: /if \(coming \|\| [^\r\n]*? say\(ctx, coming \? (coming\.n \+ ' is coming on[^']*') : t\.bench\.length \? '[^']*' : '[^']*', 1264, 44, 28, coming \? ('#[0-9a-f]+') : '#[0-9a-f]+', 540,/g,
    put: (m) => 'if (coming) say(ctx, ' + m[1] + ', 1264, 44, 28, ' + m[2] + ', 540,',
  },
];
const FILES = [...new Set(HOOKS.map((h) => h.file))];

// A file with every hook in it. One that is there already stays as it is. Throws when a place
// is missing or there are two of it.
function apply(file, text) {
  const nl = /\r\n/.test(text) ? '\r\n' : '\n';
  for (const h of HOOKS.filter((q) => q.file === file)) {
    if (h.done.test(text)) continue;
    const found = [...text.matchAll(h.at)];
    if (found.length !== 1) throw new Error(file + ': "' + h.name + '" fits in ' + found.length + ' places');
    const [m] = found;
    text = text.slice(0, m.index) + h.put(m, nl) + text.slice(m.index + m[0].length);
  }
  return text;
}
const missing = (file, text) => HOOKS.filter((h) => h.file === file && !h.done.test(text)).map((h) => h.name);

module.exports = { SCRIPTS, HOOKS, FILES, apply, missing };

if (require.main === module) {
  const write = process.argv.includes('--write');
  for (const f of FILES) {
    const file = path.join(root, f);
    const text = fs.readFileSync(file, 'utf8');
    const out = missing(f, text);
    const next = apply(f, text);
    console.log(f + ': ' + (out.length ? (write ? 'put in ' : 'would put in ') + out.join(', ') : 'everything is in'));
    if (write && next !== text) fs.writeFileSync(file, next);
  }
}
