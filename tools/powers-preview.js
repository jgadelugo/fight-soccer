'use strict';
// A place to try the special moves: the real game, with made-up careers to start from.
// Nothing leaves this computer. A browser keeps a save for each address and port, so this
// one has its own; if somebody has already played at it, the page touches nothing and says
// so. Development only.
//   node tools/powers-preview.js [port]     then open http://localhost:8877/try
const fs = require('fs');
const http = require('http');
const path = require('path');
const root = path.join(__dirname, '..');

const PORT = Number(process.argv[2]) || 8877;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const { FS } = require('./headless.js')();
const fx = require('./rookiefixture.js')(FS);
const M = FS.MoveList;
const XP = FS.CareerGrowth.XP;
const G = FS.CareerGrowth.under('rookie');

// One career. o: { level, gk, a, b, near, by, before }. near: a match away from the next
// level. by: the challenge is done. before: as a career from before the moves looks.
function career(o) {
  const s = fx.rookie();
  s.id = 'try' + o.level + o.gk + o.a + o.b;
  const mine = [o.gk, o.a, o.b];
  const free = FS.STARS.filter((q) => !mine.includes(q.id));
  const gk = free.find((q) => q.pos === 'gk').id;
  const field = free.filter((q) => q.pos !== 'gk').map((q) => q.id);
  s.team = { gk: o.gk, out: [o.a, o.b], bench: [field[0]] };
  s.signing = { you: field[0], rival: null, replaced: null };
  s.rival = { captain: 'chancla', gk, out: [field[1], field[2]], bench: [], people: {} };
  for (const k of ['chancla', gk, field[1], field[2]]) s.rival.people[k] = { xp: XP[Math.max(0, o.level - 1)] };
  s.captain = { kind: 'custom', legend: FS.CareerRookie.captain(Object.assign(fx.imported(), { n: 'Abuela' })) };
  s.captainOpen = s.captainDone = true;
  const was = s.people;
  s.people = {};
  for (const k of ['captain'].concat(mine, field[0])) {
    const base = k === 'captain' ? FS.Legends.star(s.captain.legend) : FS.CareerRookie.star(k);
    const p = JSON.parse(JSON.stringify(was[k] || was.becks));
    p.xp = o.near ? XP[o.level] - 1 : XP[o.level - 1];
    p.picks = FS.CareerRookie.picks(base, o.level);
    s.people[k] = G.reconcile(p, base);
  }
  if (o.before) delete s.powers;
  else s.powers = { eq: {}, ch: o.by ? Object.keys(s.people).reduce((a, k) => ((a[k] = { n: 1, tags: [], easy: 0, by: 'feat' }), a), {}) : {}, seen: [], got: {}, use: {} };
  // What these levels have earned, as if the career had got there by playing.
  if (s.powers) s.powers = FS.CareerMoves.sync(s.powers, Object.keys(s.people).map((key) => ({ key, level: o.level, evo: (s.people[key].picks.find((q) => q.l === M.EVO_LEVEL) || {}).id || null })), null);
  return s;
}
const PILOTS = { gk: 'loco', a: 'oscar', b: 'becks' };
const LEVELS = [
  ['One match from the first new move', { level: 2, near: true }],
  ['Two moves each, one match from the upgrade', { level: 4, near: true }],
  ['Every move but the legendary one', { level: 7 }],
  ['The mastery challenge is open', { level: 9 }],
  ['Mastered: everything, the legendary move too', { level: 10, by: true }],
  ['A career from before there were moves', { level: 7, before: true }],
];
const star = (id) => FS.STARS.find((q) => q.id === id);
function made(q) {
  const pick = (k, gk) => (star(q.get(k)) && (star(q.get(k)).pos === 'gk') === gk ? q.get(k) : PILOTS[k]);
  const o = Object.assign({}, (LEVELS[+q.get('l')] || LEVELS[2])[1], { gk: pick('gk', true), a: pick('a', false), b: pick('b', false) });
  if (o.a === o.b) o.b = FS.STARS.find((s) => s.pos !== 'gk' && s.id !== o.a).id;
  return career(o);
}

const tag = (f) => '<script src="' + f + '"></script>';
// No js/offline.js: a kept copy of the game would hide what was just edited.
const page = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/[?]v=[0-9]+"/g, '"').replace(tag('js/offline.js'), '');
const options = (gk, on) => FS.STARS.filter((q) => (q.pos === 'gk') === gk).map((q) => '<option value="' + q.id + '"' + (q.id === on ? ' selected' : '') + '>' + q.n + '</option>').join('');
const door = () => `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Try the special moves</title>
<style>body{font:20px/1.45 system-ui,sans-serif;background:#1b1530;color:#fff;max-width:760px;margin:0 auto;padding:24px}h1{color:#ffe600;margin:0 0 8px}
button,select{font:inherit;padding:12px 16px;border-radius:10px;border:0}button{display:block;width:100%;margin:10px 0;text-align:left;background:#3d3670;color:#fff;cursor:pointer}button:hover,button:focus{background:#5a50a0}
label{display:inline-block;margin:8px 16px 8px 0}.quiet{background:#2c2a46}</style>
<h1>Try the special moves</h1>
<p id="taken" hidden>Somebody has already played the game at this address, so nothing here will touch it. Start the preview on another port: node tools/powers-preview.js 8878</p>
<div id="doors">
<p>Made-up careers at this address only. Pick who plays, then how far along they are. Your captain is Abuela, a custom Legend.</p>
<label>Keeper <select id="gk">${options(true, PILOTS.gk)}</select></label><label>Player <select id="a">${options(false, PILOTS.a)}</select></label><label>Player <select id="b">${options(false, PILOTS.b)}</select></label>
${LEVELS.map((q, i) => '<button data-l="' + i + '">Level ' + q[1].level + ' · ' + q[0] + '</button>').join('')}
<button class="quiet" id="go">Carry on with the career that is here</button>
<button class="quiet" id="clear">Empty this preview: no career, no albums</button>
<p>In the game: LEGENDS, then the ROOKIE career. A player's card has the POWERS button; the album is in ALBUM.</p>
</div>
<script>
const $ = (id) => document.getElementById(id);
// Only a store this page has marked as its own, or an empty one, is written to.
const MARK = 'fightsoccer.preview.powers';
const free = () => localStorage.getItem(MARK) || !Object.keys(localStorage).some((k) => k.startsWith('fightsoccer'));
if (!free()) { $('taken').hidden = false; $('doors').remove(); }
for (const b of document.querySelectorAll('[data-l]')) b.onclick = async () => {
  const s = await (await fetch('/made?l=' + b.dataset.l + '&gk=' + $('gk').value + '&a=' + $('a').value + '&b=' + $('b').value)).text();
  if (!free()) return location.reload();
  localStorage.setItem(MARK, '1');
  localStorage.setItem(${JSON.stringify(FS.CareerSave.ROOKIE)}, s);
  location.href = '/';
};
if ($('go')) $('go').onclick = () => { location.href = '/'; };
if ($('clear')) $('clear').onclick = () => { if (!free()) return location.reload(); localStorage.clear(); $('clear').textContent = 'Empty now.'; };
</script>`;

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
        if (url === '/made') return send(200, 'application/json', JSON.stringify(made(at.searchParams)));
        const file = path.join(root, url);
        if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
        send(200, TYPE[path.extname(file)], fs.readFileSync(file));
      } catch (e) {
        send(500, 'text/plain', String(e));
      }
    })
    .listen(PORT, '127.0.0.1', () => console.log('Try the special moves: http://localhost:' + PORT + '/try'));
module.exports = { made, LEVELS };
