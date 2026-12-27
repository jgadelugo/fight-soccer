'use strict';
// Wave 5B: which game was measured. The number on index.html's scripts names a build, but two
// checkouts can carry the same number, so run.js also notes a digest of the code beside its file.
// An analytics file cannot hold it: the importer refuses any key of its own.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// The recording scripts are no part of the game that is played.
const NOT_THE_GAME = ['js/playlog.js', 'js/playstore.js', 'js/playtest.js'];

function read(root) {
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const version = page.match(/<script src="[^"?]+\?v=(\d+)"/);
  const hash = crypto.createHash('sha256');
  for (const tag of page.match(/<script src="[^"]+"/g) || []) {
    const file = tag.slice(13, -1).split('?')[0];
    if (NOT_THE_GAME.includes(file)) continue;
    // Line endings differ between checkouts of the same commit.
    hash.update(file + '\n' + fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n') + '\n');
  }
  return { id: version ? 'v' + version[1] : null, game: hash.digest('hex').slice(0, 16) };
}

// Beside FILE.json: FILE.build.json, { build id: { game, bench, step } }.
const noteFile = (file) => file.replace(/\.json$/i, '') + '.build.json';
function note(file) {
  try {
    return JSON.parse(fs.readFileSync(noteFile(file), 'utf8'));
  } catch (e) {
    return {};
  }
}

// A bare name goes to tools/wave5/exports/, which git ignores. A path is taken as written.
const target = (out) => (path.basename(out) === out ? path.join(__dirname, '..', 'exports', out) : path.resolve(out));
function write(file, matches, notes) {
  const C = require('../contract.js');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ format: C.FORMAT, schemaVersion: C.SCHEMA_VERSION, matches }) + '\n');
  fs.writeFileSync(noteFile(file), JSON.stringify(notes, null, 1) + '\n');
}

module.exports = { read, note, noteFile, target, write };
