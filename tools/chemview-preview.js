'use strict';
// Serves the game's folder, to look at tools/chempreview.html with sample data.
//   node tools/chemview-preview.js      then http://localhost:8796/tools/chempreview.html?case=bonds
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' };

http
  .createServer((req, res) => {
    const file = path.join(root, path.normalize(decodeURIComponent(req.url.split('?')[0])));
    // No sw.js: a kept copy of the game would hide what was just edited.
    if (!file.startsWith(root + path.sep) || path.basename(file) === 'sw.js') return res.writeHead(404).end();
    fs.readFile(file, (err, data) => {
      if (err) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(data);
    });
  })
  .listen(8796, '127.0.0.1', () => console.log('http://localhost:8796/tools/chempreview.html'));
