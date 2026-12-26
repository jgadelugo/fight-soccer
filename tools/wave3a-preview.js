'use strict';
// A place to try Wave 3A: the real game, with made-up careers to start from. Nothing
// leaves this computer. A browser keeps a save for each address and port, so this one has
// its own; if somebody has already played at it, the page touches nothing and says so.
// Development only.
//   node tools/wave3a-preview.js [port]     then open http://localhost:8931/try
const fs = require('fs');
const http = require('http');
const path = require('path');
const root = path.join(__dirname, '..');

const PORT = Number(process.argv[2]) || 8931;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const { FS } = require('./headless.js')();
const classic = JSON.stringify(require('./rookiefixture.js')(FS).classic());
const careers = () => require('./w3careers.js').read();

// What to try, in the order of the playtest. [save, button, what to look at]
const PARTS = [
  ['1 · Your rival has a plan', [
    ['derby', 'Buenos Aires: they have seen all your passes', 'PLAY the next event, THE UNINVITED. Read the plan, change the crew if you like, use the way through. Leave the match or reload, or play it again from the map: the plan is the same. After two lost derbies in a row they stop planning, on purpose.'],
    ['revenge', 'Buenos Aires: they have seen you fight', 'THE REVENGE MATCH. Another habit, another plan.'],
    ['guests', 'Paris: they have seen your long shots', 'THE GUEST LIST.'],
  ]],
  ['2 · Three cities, three skills', [
    ['salsa', 'Rio: Capt. Salsa has beaten you twice', 'Press RUN IT BACK: the hub offers a coached try. Take it or not. The prize is the same.'],
    ['short', 'Buenos Aires: a player down', 'SHORT-HANDED. Spread out and counterattack.'],
    ['moo', 'Buenos Aires: Big Moo', 'Dodge the charge, then pass around him.'],
    ['paris', 'Paris: the first night', 'Try to win with passing, or with defending. Saves and steals count too.'],
    ['night', 'Paris: the three shows', 'Three short matches, three rules.'],
    ['pigeon', 'Paris: Lady Pigeon', 'The finale. Win it and the Legend Tour opens.'],
  ]],
  ['3 · The Legend Tour', [
    ['champion', 'Paris is won: start the Tour', 'GO TO THE TOUR. Before each match it says what the first time gives.'],
    ['struggler', 'Paris won the hard way: start the Tour', 'The same with a crew that lost a lot.'],
    ['latecomer', 'In the middle of the Tour, with somebody new on the bench', 'Put the new signing in the crew: about one level below the others, and chemistry grows from here.'],
    ['revengetour', 'Tour, stop 4: your rival', 'One announced plan.'],
    ['final', 'Tour, stop 5: the final', 'Win it for the cup and the emblem. Reload: both are still there.'],
    ['toured', 'The Tour is won', 'MY CREW has the EMBLEM button. Replays give half XP and no prizes.'],
  ]],
];
const tag = (f) => '<script src="' + f + '"></script>';
// Two buttons of this preview only: they end the match that is on, won or lost.
const HELP = `<style>#w3{position:fixed;left:4px;top:4px;z-index:99;display:none;flex-direction:column;gap:4px}#w3 button{font:12px system-ui;padding:5px 8px;border:0;border-radius:8px;background:#7a3ff2;color:#fff;opacity:.8}</style>
<div id="w3"><button data-w="0">preview: win now</button><button data-w="1">preview: lose now</button></div>
<script>(() => {
  const box = document.getElementById('w3');
  setInterval(() => { const m = FS.App && FS.App.match; box.style.display = m && m.career && FS.App.state === 'match' && m.phase === 'play' ? 'flex' : 'none'; }, 300);
  for (const b of box.querySelectorAll('button')) b.onclick = (e) => {
    e.stopPropagation(); b.blur();
    const m = FS.App.match, w = +b.dataset.w;
    if (!m || m.phase !== 'play') return;
    if (m.score[w] <= m.score[1 - w]) m.score[w] = m.score[1 - w] + 1;
    m.clock = Math.min(m.clock, 0.3);
  };
})();</script>`;
// No js/offline.js: a kept copy of the game would hide what was just edited.
const page = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/[?]v=[0-9]+"/g, '"').replace(tag('js/offline.js'), '').replace('</body>', HELP + '</body>');
const door = () => {
  const have = careers();
  return `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Try Wave 3A</title>
<style>body{font:18px/1.45 system-ui,sans-serif;background:#1b1530;color:#fff;max-width:820px;margin:0 auto;padding:24px}h1{color:#ffe600;margin:0 0 8px}h2{font-size:20px;margin:26px 0 6px;color:#19e6ff}
button{font:inherit;display:block;width:100%;margin:8px 0;padding:10px 16px;border:0;border-radius:10px;text-align:left;background:#3d3670;color:#fff;cursor:pointer}button:hover,button:focus{background:#5a50a0}button small{display:block;color:#cfc8f0}.quiet{background:#2c2a46}
label{display:block;margin:12px 0}table{border-collapse:collapse;margin:6px 0}td{padding:2px 14px 2px 0}</style>
<h1>Try Wave 3A</h1>
<p id="taken" hidden>Somebody has already played the game at this address, so nothing here will touch it. Start the preview on another port: node tools/wave3a-preview.js 8932</p>
<div id="doors">
<p>Made-up careers at this address only. Each button replaces the Rookie career that is here and opens the game. In the game: LEGENDS, then the ROOKIE career. During a match two small purple buttons in the corner end it, won or lost. They are not in the real game.</p>
<h2>What is here now</h2><div id="now"></div>
<button class="quiet" id="go">Carry on with it</button>
<label><input type="checkbox" id="both" checked> Put a made-up Classic career next to it (part 4: switch between the two and compare)</label>
${PARTS.map(([head, list]) => '<h2>' + head + '</h2>' + list.filter((q) => have[q[0]]).map((q) => '<button data-l="' + q[0] + '">' + q[1] + '<small>' + q[2] + '</small></button>').join('')).join('')}
<button class="quiet" id="clear">Empty this preview: no careers, no albums</button>
</div>
<script>
const $ = (id) => document.getElementById(id);
// Only a store this page has marked as its own, or an empty one, is written to.
const MARK = 'fightsoccer.preview.wave3a';
const ROOKIE = ${JSON.stringify(FS.CareerSave.ROOKIE)};
const CLASSIC = ${JSON.stringify(FS.CareerSave.KEY)};
const XP = ${JSON.stringify(FS.CareerGrowth.XP)};
const free = () => localStorage.getItem(MARK) || !Object.keys(localStorage).some((k) => k.startsWith('fightsoccer'));
if (!free()) { $('taken').hidden = false; $('doors').remove(); }
else {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(ROOKIE)); } catch (e) {}
  if (!s) $('now').textContent = 'No Rookie career.';
  else {
    const level = (xp) => XP.filter((n) => xp >= n).length;
    const row = (k) => '<tr><td>' + k + '</td><td>level ' + level(s.people[k].xp) + '</td><td>' + s.people[k].xp + ' XP</td></tr>';
    const keys = ['captain', s.team.gk].concat(s.team.out, s.team.bench).filter((k) => s.people[k]);
    const last = s.past && s.past.matches && s.past.matches[s.past.matches.length - 1];
    const plans = Object.keys(s.tactics || {}).map((k) => k + ' → ' + (s.tactics[k] ? s.tactics[k].id : 'no plan'));
    $('now').innerHTML = '<table>' + keys.map(row).join('') + '</table>';
    for (const t of ['Chapter: ' + s.chapter, last ? 'Last match kept: ' + (last.t || '') + ' against ' + (last.f || 'your rival') + ', ' + last.s.join('-') : '', 'Plans of your rival: ' + (plans.join(', ') || 'none yet'), 'Tour prizes given: ' + (s.claimed.filter((k) => k.startsWith('tour:')).join(', ') || 'none'), 'Trophies: ' + (s.badges.map((b) => b.name).join(', ') || 'none') + (s.emblem ? '. Emblem on' : '')]) {
      if (t) { const p = document.createElement('div'); p.textContent = t; $('now').append(p); }
    }
  }
  for (const b of document.querySelectorAll('[data-l]')) b.onclick = async () => {
    const got = await (await fetch('/made?l=' + b.dataset.l)).json();
    if (!free()) return location.reload();
    localStorage.setItem(MARK, '1');
    localStorage.setItem(ROOKIE, got.save);
    if ($('both').checked && !localStorage.getItem(CLASSIC)) localStorage.setItem(CLASSIC, got.classic);
    localStorage.setItem('fightsoccer.career.slot', 'rookie');
    location.href = '/';
  };
  $('go').onclick = () => { location.href = '/'; };
  $('clear').onclick = () => { if (!free()) return location.reload(); localStorage.clear(); location.reload(); };
}
</script>`;
};

if (require.main === module)
  http
    .createServer((req, res) => {
      const at = new URL(req.url, 'http://x');
      const url = decodeURIComponent(at.pathname);
      const send = (code, type, body) => {
        res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
        res.end(body);
      };
      try {
        if (url === '/' || url === '/index.html') return send(200, TYPE['.html'], page());
        if (url === '/try') return send(200, TYPE['.html'], door());
        if (url === '/made') {
          const q = careers()[at.searchParams.get('l')];
          return q ? send(200, 'application/json', JSON.stringify({ save: q.save, classic })) : send(404, 'text/plain', 'no such career');
        }
        const file = path.join(root, url);
        if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
        send(200, TYPE[path.extname(file)], fs.readFileSync(file));
      } catch (e) {
        send(500, 'text/plain', String(e));
      }
    })
    .listen(PORT, '127.0.0.1', () => console.log('Try Wave 3A: http://localhost:' + PORT + '/try'));
module.exports = { PARTS };
