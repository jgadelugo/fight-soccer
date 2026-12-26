'use strict';
// A place to try Wave 3B: the real game, with made-up careers to start from. Nothing
// leaves this computer. A browser keeps a save for each address and port, so this one has
// its own; if somebody has already played at it, the page touches nothing and says so.
// Development only.
// Every scene starts one step before something worth showing (tools/w3bfixture.js). SHOW THE
// ENDING puts that scene's made-up result in place of the match that is on: from there on it
// is the real game, the save included.
//   node tools/wave3b-preview.js [port]     then open http://localhost:8977/try
const fs = require('fs');
const http = require('http');
const path = require('path');
const root = path.join(__dirname, '..');

const PORT = Number(process.argv[2]) || 8977;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const { FS } = require('./headless.js')();
const classic = JSON.stringify(require('./rookiefixture.js')(FS).classic());
const B = require('./w3bfixture.js');
let scenes = null; // each with the training that was due made, so that nothing old gets in the way
const careers = () => Object.assign({}, require('./w3careers.js').read(), scenes || (scenes = B.NAMES.reduce((o, n) => {
  const q = B.open(B.start(n));
  B.settle(q);
  return Object.assign(o, { [n]: { save: q.text() } });
}, {})));

// What to try. [scene or career, button, what to look at]
const PARTS = [
  ['1 · Full time: one highlight, then the rest', [
    ['quiet', 'A plain win', 'PLAY, then SHOW THE ENDING. The best player gets the moment.'],
    ['promo3', 'A new rank: Prospect', 'The old frame turns into the new one. Then look at him on his card: MY CREW.'],
    ['promo5', 'A new rank: Rising Star', 'The same, one rank up.'],
    ['promo7', 'A new rank: Superstar', 'Gold.'],
    ['promo9', 'A new rank: Elite', 'Red energy.'],
    ['promo10', 'Level 10, with the special challenge still open', 'The rank of Legend. The legendary move is not his yet.'],
    ['many', 'Four new ranks at once', 'One is the highlight. The others are listed.'],
    ['banked', 'The challenge done one level early', 'It waits for level 10.'],
    ['cashed', 'Level 10 with the challenge done before', 'The legendary move comes first, the rank after it.'],
    ['easy', 'The legendary move the steady way', 'It says how it was earned.'],
    ['first', 'The first time a power comes off', ''],
    ['title', 'Becks scores his 50th goal', 'A nickname. Then open his card: NICKNAME, and wear it.'],
    ['loss', 'A loss', 'No party, and nothing hidden.'],
    ['final', 'The final of the Legend Tour', 'PLAY IT and press WIN NOW: championship, legendary move, two ranks, cup and emblem.'],
    ['training', 'A training pack makes a Superstar', 'Open the pack and give it to Becks. No match, no score.'],
  ]],
  ['2 · Everybody has a character', [
    ['derby', 'A derby in Buenos Aires', 'Watch the names before kick-off, then play: short bubbles, and everybody celebrates in their own way.'],
    ['latecomer', 'The Legend Tour', 'Other faces, other lines.'],
  ]],
  ['3 · Your captain', [
    ['rematch', 'A ready captain', 'MY CREW, your captain, STYLE: six ways to be, or none. Then play a match. Or LEGENDS, make one of your own: the fourth step is STYLE.'],
  ]],
  ['4 · A long career', [
    ['toured', 'Everything won', 'PASSPORT, nicknames and MEMORIES of a career from before this update. Nothing is made up about its past.'],
    ['explorer', 'A well-travelled crew', 'Many cards at different ranks.'],
  ]],
];
const tag = (f) => '<script src="' + f + '"></script>';
// Buttons of this preview only: they end the match that is on, won, lost or as the scene has it.
const HELP = `<style>#w3{position:fixed;left:4px;top:4px;z-index:99;display:none;flex-direction:column;gap:4px}#w3 button{font:12px system-ui;padding:5px 8px;border:0;border-radius:8px;background:#7a3ff2;color:#fff;opacity:.8}</style>
<div id="w3"><button data-w="0">preview: win now</button><button data-w="1">preview: lose now</button><button id="w3e" hidden>preview: SHOW THE ENDING</button></div>
<script>(() => {
  const box = document.getElementById('w3');
  setInterval(() => { const m = FS.App && FS.App.match; box.style.display = m && m.career && FS.App.state === 'match' && m.phase === 'play' ? 'flex' : 'none'; }, 300);
  // The made-up ending of a scene: only the result is made up, the career does the rest.
  const end = document.getElementById('w3e');
  const scene = sessionStorage.getItem('w3b.scene') || '';
  let plan = null, made = null;
  const M = FS.CareerMatch, start = M.start, result = M.result;
  M.start = function (p) { plan = p; made = null; end.hidden = !scene || FS.CareerChapters.runsItself(FS.CareerChapters.get(p.chapter)); return start.apply(this, arguments); };
  M.result = function (m) { const r = result.apply(this, arguments); return r && made && made.attempt === r.attempt ? made : r; };
  end.onclick = async (e) => {
    e.stopPropagation(); end.blur();
    const m = FS.App.match, p = plan;
    const r = await (await fetch('/ending?s=' + scene, { method: 'POST', body: JSON.stringify(p) })).json();
    if (FS.App.match !== m || m.phase !== 'play') return;
    made = r;
    m.score[0] = r.score[0]; m.score[1] = r.score[1];
    m.half = 2; m.clock = Math.min(m.clock, 0.05);
  };
  for (const b of box.querySelectorAll('[data-w]')) b.onclick = (e) => {
    e.stopPropagation(); b.blur();
    const m = FS.App.match, w = +b.dataset.w;
    if (!m || m.phase !== 'play') return;
    if (m.score[w] <= m.score[1 - w]) m.score[w] = m.score[1 - w] + 1;
    m.half = 2; m.clock = Math.min(m.clock, 0.3);
  };
})();</script>`;
// No js/offline.js: a kept copy of the game would hide what was just edited.
const page = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/[?]v=[0-9]+"/g, '"').replace(tag('js/offline.js'), '').replace('</body>', HELP + '</body>');
const door = () => {
  const have = careers();
  return `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Try Wave 3B</title>
<style>body{font:18px/1.45 system-ui,sans-serif;background:#1b1530;color:#fff;max-width:820px;margin:0 auto;padding:24px}h1{color:#ffe600;margin:0 0 8px}h2{font-size:20px;margin:26px 0 6px;color:#19e6ff}
button{font:inherit;display:block;width:100%;margin:8px 0;padding:10px 16px;border:0;border-radius:10px;text-align:left;background:#3d3670;color:#fff;cursor:pointer}button:hover,button:focus{background:#5a50a0}button small{display:block;color:#cfc8f0}.quiet{background:#2c2a46}
label{display:block;margin:12px 0}table{border-collapse:collapse;margin:6px 0}td{padding:2px 14px 2px 0}</style>
<h1>Try Wave 3B</h1>
<p id="taken" hidden>Somebody has already played the game at this address, so nothing here will touch it. Start the preview on another port: node tools/wave3b-preview.js 8978</p>
<div id="doors">
<p>Made-up careers at this address only. Each button replaces the Rookie career that is here and opens the game. In the game: LEGENDS, then the ROOKIE career. During a match small purple buttons in the corner end it: won, lost, or with the ending of the scene. They are not in the real game.</p>
<h2>What is here now</h2><div id="now"></div>
<button class="quiet" id="go">Carry on with it</button>
<label><input type="checkbox" id="both" checked> Put a made-up Classic career next to it (it must look exactly as before)</label>
${PARTS.map(([head, list]) => '<h2>' + head + '</h2>' + list.filter((q) => have[q[0]]).map((q) => '<button data-l="' + q[0] + '">' + q[1] + '<small>' + q[2] + '</small></button>').join('')).join('')}
<button class="quiet" id="clear">Empty this preview: no careers, no albums</button>
</div>
<script>
const $ = (id) => document.getElementById(id);
// Only a store this page has marked as its own, or an empty one, is written to.
const MARK = 'fightsoccer.preview.wave3b';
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
    sessionStorage.setItem('w3b.scene', got.scene || '');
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
        if (url === '/ending') {
          const scene = B.SCENES[at.searchParams.get('s')];
          if (!scene || req.method !== 'POST') return send(404, 'text/plain', 'no such scene');
          let text = '';
          req.on('data', (d) => (text += d)).on('end', () => {
            try {
              send(200, 'application/json', JSON.stringify(B.result(FS, JSON.parse(text), Object.assign({}, scene.want, { replay: undefined }))));
            } catch (e) {
              send(400, 'text/plain', String(e));
            }
          });
          return;
        }
        if (url === '/made') {
          const q = careers()[at.searchParams.get('l')];
          return q ? send(200, 'application/json', JSON.stringify({ save: q.save, classic, scene: B.SCENES[at.searchParams.get('l')] ? at.searchParams.get('l') : '' })) : send(404, 'text/plain', 'no such career');
        }
        const file = path.join(root, url);
        if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
        send(200, TYPE[path.extname(file)], fs.readFileSync(file));
      } catch (e) {
        send(500, 'text/plain', String(e));
      }
    })
    .listen(PORT, '127.0.0.1', () => console.log('Try Wave 3B: http://localhost:' + PORT + '/try'));
module.exports = { PARTS };
