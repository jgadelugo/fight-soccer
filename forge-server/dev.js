'use strict';
// Runs the forge server on this computer with a pretend AI: no key, no account,
// no internet, nothing spent. For testing the game against it.
//   node forge-server/dev.js
// Then, in the game's browser console:  FS.Forge.URL = 'http://localhost:8791'
const http = require('http');
const path = require('path');
const { pathToFileURL } = require('url');
const PORT = Number(process.env.PORT) || 8791;

async function main() {
  const { default: worker, Counter } = await import(pathToFileURL(path.join(__dirname, 'worker.mjs')));
  const kept = new Map();
  const storage = {
    get: async (k) => kept.get(k),
    put: async (k, v) => void kept.set(k, v),
    deleteAll: async () => kept.clear(),
  };
  const counter = new Counter({ storage });
  const env = {
    ANTHROPIC_API_KEY: 'pretend',
    // 'null' is what a page opened from a file sends.
    ALLOWED_ORIGINS: 'null,http://localhost:8000,https://jgadelugo.github.io',
    COUNTER: { idFromName: () => 'all', get: () => ({ fetch: (url, init) => counter.fetch(new Request(url, init)) }) },
  };

  // The pretend AI: the same words in every name, so it is plain where they came from.
  globalThis.fetch = async (url, init) => {
    const text = JSON.parse(JSON.parse(init.body).messages[0].content);
    const word = text.split(' ').sort((a, b) => b.length - a.length)[0].slice(0, 8).toUpperCase();
    const make = (act, fx, size, cost, name, icon) => ({ act, fx, size, cost, name: name + ' ' + word, shout: 'PRETEND!', color: '#6dfc9a', icon });
    const answer = { ok: true, closest: make('throw', 'knock', 2, 'none', 'TEST', '🧪'), bigger: make('wave', 'freeze', 3, 'tired', 'MEGA', '🌊'), twist: make('grow', 'push', 2, 'none', 'ODD', '🎈') };
    return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(answer) }] });
  };

  http
    .createServer(async (req, res) => {
      const chunks = [];
      let size = 0;
      for await (const c of req) {
        size += c.length;
        if (size > 4000) break;
        chunks.push(c);
      }
      const headers = Object.assign({}, req.headers, { 'cf-connecting-ip': req.socket.remoteAddress });
      const body = req.method === 'POST' ? Buffer.concat(chunks) : undefined;
      const out = await worker.fetch(new Request('http://localhost' + req.url, { method: req.method, headers, body }), env);
      res.writeHead(out.status, Object.fromEntries(out.headers));
      res.end(Buffer.from(await out.arrayBuffer()));
    })
    .listen(PORT, '127.0.0.1', () => console.log('Pretend forge server on http://localhost:' + PORT + '  (Ctrl+C to stop)'));
}
main();
