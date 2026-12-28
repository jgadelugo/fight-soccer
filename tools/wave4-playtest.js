'use strict';
// The owner's playtest of v39, Wave 4 and Play Live: the real game, one page of scenes to choose from, and
// made-up careers only. Everything the earlier previews had that still waits for a person.
//   node tools/wave4-playtest.js [port]     then open http://localhost:8961/try
//                                           Play Live is two and three ports up: /both on 8963
//   node tools/wave4-playtest.js check      every scene can be made and every switch fits
// A friend's device is one port up. A browser keeps a save for each address and port, so these
// two have their own; if somebody has already played at one, the page touches nothing and says
// so. Nothing leaves this computer: the pages may only talk to this program.
// The game's files are never changed on disk. The purple buttons, and the switches between
// what the game does and what it could do, exist only here. Development only.
// docs/legends/wave-4-release.md
const fs = require('fs');
const http = require('http');
const path = require('path');
const root = path.join(__dirname, '..');

const { SWITCH, changed, made } = require('./wave4a-preview.js');
const Saves = require('./compat-preview.js');
const Peer = require('./peer-preview.js');
const Crew = require('./crew-preview.js');
const Live = require('./live-preview.js');
const B = require('./w3bfixture.js');
const { FS } = require('./headless.js')();
const fx = require('./fairfixture.js')(FS);
const classic = JSON.stringify(require('./rookiefixture.js')(FS).classic());

const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const { ROOKIE, KEY: CLASSIC } = FS.CareerSave;
const SLOT = 'fightsoccer.career.slot';

// ---------------------------------------------------------------- what a device starts with
const rookie = (save) => ({ [ROOKIE]: save, [SLOT]: 'rookie' });
const career = (l) => () => rookie(made(l));
const beside = (l) => () => Object.assign(career(l)(), { [CLASSIC]: classic });
// A career of the highlights, with the training that was due made.
const scene = (name) => () => {
  const q = B.open(B.start(name));
  B.settle(q);
  return rookie(q.text());
};
const nobody = () => ({});

// A scene: { b: button, say: what to look at, dev: () => storage, at: where it opens }, and
//   on: a switch it starts with, about: the switch its purple button swaps, end: whose made-up
//   ending SHOW THE ENDING gives, hash: for the address, saves: a scene of Saves that last.
// at: 'title', 'career', 'keeper' (practice against the keeper alone), 'move:<who>:<move>',
//   'powers:<who>', 'online'.
const PARTS = [
  ['fair', '1 · A new Rookie and a veteran', 'Is a long career an advantage against a friend? It should not be.', [
    { b: 'Side by side, online', say: 'Two devices next to each other: on the left a new Rookie with nothing earned, on the right a veteran with a level 10 career. HOST on one, JOIN on the other with its code, choose the Legends draft, and compare the ratings.', both: true },
    { b: 'A brand-new Rookie career', say: 'As a cousin sees it the first time. LEGENDS, then START.', dev: nobody, at: 'title' },
    { b: 'A veteran’s career, everything won', say: 'The same screens with four cities, the Tour and a full album behind them. A Classic career is next to it.', dev: beside('toured'), at: 'career' },
  ]],
  ['powers', '2 · Switched powers and legendary moves', 'In the computer’s hands the newer moves score less than the first ones. In yours? In practice his meter is always full. BACK in the pause menu returns to his card.', [
    { b: 'Magic: HOCUS POCUS, his first move', dev: career('toured'), at: 'move:magic:magic.magic' },
    { b: 'Magic: VANISHING BALL, a newer one', say: 'The computer used to hide the ball and then not fetch it. Now it does.', dev: career('toured'), at: 'move:magic:magic.vanish' },
    { b: 'Becks: all his moves on his card', say: 'Equip another one, then play a match with it.', dev: career('toured'), at: 'powers:becks' },
    { b: 'A crew at level 10 with legendary moves', say: 'Juancho, Magic and Araña carry theirs. Their cards have TRY IN PRACTICE.', dev: () => Crew.device('maxed'), at: 'powers:juancho' },
    { b: 'A legendary move is earned', say: 'PLAY, then SHOW THE ENDING.', dev: scene('cashed'), at: 'career', end: 'cashed' },
  ]],
  ['rival', '3 · A rival who learns', 'Before the lineup you read what he saw, what he will do and the way through. Do you notice it on the pitch? Does it change how you play?', [
    { b: 'He has seen all your passes', say: 'Buenos Aires. The plan stays the same if you leave and come back.', dev: career('derby'), at: 'career' },
    { b: 'He has seen you fight', say: 'Buenos Aires, the revenge match.', dev: career('revenge'), at: 'career' },
    { b: 'He has seen your long shots', say: 'Paris.', dev: career('guests'), at: 'career' },
    { b: 'The Legend Tour, stop 4: Rival’s Revenge', dev: career('revengetour'), at: 'career' },
  ]],
  ['boss', '4 · Hard bosses, and help', 'After two defeats help comes by itself, and after four there is more of it. Is a win still earned? LOSE NOW gives a defeat at once. SWAP, where there is one, changes to a version that is not in the game.', [
    { b: 'Big Moo, the first try', say: 'Beginners used to stay stuck here: the first of the two places.', dev: career('moo'), at: 'career' },
    { b: 'Big Moo, after two defeats', say: 'The first step of help: he plays at EASY. Two LOSE NOW from here bring the second.', dev: career('moo:2'), at: 'career' },
    { b: 'Big Moo, after four defeats', say: 'New in v39: he plays like a beginner, and the screen says why.', dev: career('moo:4'), at: 'career' },
    { b: 'Capt. Salsa, after two defeats', say: 'RUN IT BACK offers the coached try. A rescue, or a present?', dev: career('salsa'), at: 'career', about: 'firm' },
    { b: 'Lady Pigeon', say: 'Paris. She already has both steps of help.', dev: career('pigeon'), at: 'career' },
    { b: 'Close to the keeper: as he is, or gentler', say: 'Your three against a keeper alone. Run at him, shoot from close, from far, chip him. SWAP changes the keeper.', dev: nobody, at: 'keeper', about: 'soft' },
  ]],
  ['final', '5 · The Legend Tour final', 'The other place where a beginner used to stay stuck.', [
    { b: 'The final, the first try', say: 'Play it once properly.', dev: career('final'), at: 'career' },
    { b: 'The final, after two defeats', say: 'The first step of help: EASY, and your star meter starts half full.', dev: career('final:2'), at: 'career' },
    { b: 'The final, after four defeats', say: 'New in v39: they play like beginners. The prize is the same.', dev: career('final:4'), at: 'career' },
    { b: 'Win it: cup, emblem, ranks and a legendary move at once', say: 'PLAY IT, then WIN NOW. Too much, or just right?', dev: scene('final'), at: 'career' },
  ]],
  ['past', '6 · Nicknames and the Passport', '', [
    { b: 'Becks is about to score his 50th goal', say: 'PLAY, then SHOW THE ENDING. Then his card, NICKNAME, and wear it.', dev: scene('title'), at: 'career', end: 'title' },
    { b: 'A career with everything won', say: 'PASSPORT: memories, records, the rival’s past and the nicknames.', dev: career('toured'), at: 'career' },
    { b: 'A well-travelled crew', say: 'Many cards at different ranks.', dev: career('explorer'), at: 'career' },
  ]],
  ['ven', '7 · Venezuela', 'Three stars used to come by themselves. They now ask for 3, 3 and 4, and the pitch shows the count while that star matters.', [
    { b: 'The journey starts: the patio', dev: career('ven:patio'), at: 'career' },
    { b: 'El Yaque: chip one in', say: 'Tap shoot while their keeper is off his line. A keeper who was fooled no longer runs the ball down.', dev: career('ven:viento'), at: 'career' },
    { b: '¡Una foto!', say: 'Save or block 3 of his specials.', dev: career('ven:foto'), at: 'career' },
    { b: 'La que falta, the derby', say: 'Beat their tactic 3 times.', dev: career('ven:derbi'), at: 'career' },
    { b: 'Pase de entrada', say: 'Your keeper makes 4 saves.', dev: career('ven:pase'), at: 'career' },
    { b: 'La cascada, the last match', dev: career('ven:salto'), at: 'career' },
  ]],
  ['crew', '8 · Challenge a Friend', 'Nothing is won or lost in a career.', [
    { b: 'A challenge has arrived from Madrid', say: 'You are Barcelona. Accept, play, and send one back.', dev: () => Crew.device('barcelona'), at: '', from: 'Madrid, As Trained' },
    { b: 'A new career is challenged on a Level Field', say: 'Everybody plays at level 1, whatever they have trained.', dev: () => Crew.device('fresh'), at: '', from: 'Colombia, Level Field' },
    { b: 'Send one yourself', say: 'MY CREW, then CHALLENGE A FRIEND and COPY CODE. The friend’s device is the page one port up: open it from the list there and use I HAVE A CODE.', dev: () => Crew.device('barcelona'), at: 'career' },
    { b: 'A code that was cut off on the way', say: 'It says so, and nothing breaks.', dev: () => Crew.device('barcelona'), at: '', from: 'Bad: cut off half way' },
  ]],
  ['saves', '9 · Copies, undo and bringing back', 'Each scene says what to do on this page. Come back here afterwards and press the green button: it names anything that went missing.', Object.keys(Saves.SHOW).map((id) => ({ b: Saves.SHOW[id].t, dev: () => Saves.made(id), at: 'title', saves: id }))],
];
const LIST = [].concat(...PARTS.map((p) => p[3]));
const link = (from) => {
  const q = Crew.links().find((l) => l[0] === from);
  if (!q) throw new Error('no such challenge: ' + from);
  return q[1];
};

// ---------------------------------------------------------------- the game's page
const tag = (f) => '<script src="' + f + '"></script>';
const HELP = `<style>#w4{position:fixed;left:0;top:0;z-index:99;display:flex;flex-direction:column;align-items:flex-start;gap:3px}#w4 button{font:12px/1 system-ui;padding:4px 8px;border:0;border-radius:0 8px 8px 0;background:#7a3ff2;color:#fff;opacity:.9}#w4 [hidden]{display:none}</style>
<div id="w4"><button id="w4list">preview: the list</button><button id="w4v" hidden></button><button data-w="0" hidden>preview: win now</button><button data-w="1" hidden>preview: lose now</button><button id="w4e" hidden>preview: SHOW THE ENDING</button></div>
<script>(() => {
  const NAMES = ${JSON.stringify(Object.fromEntries(Object.keys(SWITCH).map((k) => [k, [SWITCH[k].now, SWITCH[k].other]])))};
  const App = FS.App, $ = (id) => document.getElementById(id);
  let q = {};
  try { q = JSON.parse(sessionStorage.getItem('w4d.scene')) || {}; } catch (e) {}
  const on = (new URLSearchParams(location.search).get('v') || '').split(',').filter(Boolean);
  $('w4list').onclick = () => { top.location.href = '/try'; };
  if (NAMES[q.about]) {
    const b = $('w4v');
    b.hidden = false;
    b.textContent = 'preview: ' + NAMES[q.about][on.includes(q.about) ? 1 : 0] + ' · SWAP';
    b.onclick = () => { location.href = on.includes(q.about) ? '/' : '/?v=' + q.about; };
  }
  const ends = [...document.querySelectorAll('#w4 [data-w]')], end = $('w4e');
  // The made-up ending of a scene: only the result is made up, the career does the rest.
  let plan = null, fake = null;
  const M = FS.CareerMatch, start = M.start, result = M.result;
  M.start = function (p) { plan = p; fake = null; return start.apply(this, arguments); };
  M.result = function (m) { const r = result.apply(this, arguments); return r && fake && fake.attempt === r.attempt ? fake : r; };
  setInterval(() => {
    const m = App.match, live = m && m.career && !m.trying && App.state === 'match' && m.phase === 'play';
    for (const b of ends) b.hidden = !live;
    end.hidden = !live || !q.end || !plan || FS.CareerChapters.runsItself(FS.CareerChapters.get(plan.chapter));
  }, 300);
  for (const b of ends) b.onclick = (e) => {
    e.stopPropagation(); b.blur();
    const m = App.match, w = +b.dataset.w;
    if (!m || m.phase !== 'play') return;
    if (m.score[w] <= m.score[1 - w]) m.score[w] = m.score[1 - w] + 1;
    m.half = 2; m.clock = Math.min(m.clock, 0.3);
  };
  end.onclick = async (e) => {
    e.stopPropagation(); end.blur();
    const m = App.match;
    const r = await (await fetch('/ending?s=' + q.end, { method: 'POST', body: JSON.stringify(plan) })).json();
    if (App.match !== m || m.phase !== 'play') return;
    fake = r;
    m.score[0] = r.score[0]; m.score[1] = r.score[1];
    m.half = 2; m.clock = Math.min(m.clock, 0.05);
  };
  const go = {
    career: () => FS.Road.open('rookie'),
    move: (who, id) => { go.career(); FS.Road.tryMove(who, id); },
    powers: (who) => { go.career(); FS.Road.openPowers(who); },
    keeper: () => {
      Object.assign(App.prac, { opp: 1, keeper: 0, ret: 1, targets: 0, stamina: 1, slow: 0, moon: 0, heads: 0, fight: 0 });
      App.startPractice();
      App.match.prac.opp = App.prac.opp = 4; // nobody but the keeper, who stays at NORMAL
      App.match.pracApply();
      App.match.pracBall();
      App.paused = false;
    },
  };
  // Sound may only start after a touch, so the scene waits for the game to be up.
  const wait = setInterval(() => {
    if (App.state !== 'title') return;
    clearInterval(wait);
    const [where, who, id] = (q.at || '').split(':');
    if (go[where]) go[where](who, id);
  }, 100);
})();</script>`;
// No js/offline.js: a kept copy of the game would hide what was just edited.
function page(on) {
  const text = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  let html = text.replace(/[?]v=[0-9]+"/g, '"').replace(tag('js/offline.js'), '').replace('</body>', () => HELP + '</body>');
  for (const k of on) for (const f of new Set(SWITCH[k].edits.map((e) => e[0]))) html = html.replace(tag(f), tag(f + '?with=' + on.join(',')));
  return html;
}

// ---------------------------------------------------------------- the page of scenes
const text = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// What a new design and an old one are worth in any match outside a career, from the game itself.
function table() {
  const d = fx.designs();
  const NAMES = { spd: 'Speed', sho: 'Shooting', pas: 'Passing', skl: 'Skill', str: 'Strength' };
  const keys = Object.keys(NAMES);
  const worth = (q) => keys.reduce((n, k) => n + q.stats[k], 0) + FS.Legends.powerPts(q.power);
  const row = (name, q) => '<tr><td>' + name + '</td>' + keys.map((k) => '<td>' + q.stats[k] + '</td>').join('') + '<td><b>' + worth(q) + '</b></td></tr>';
  return '<table><tr><td></td>' + keys.map((k) => '<td>' + NAMES[k] + '</td>').join('') + '<td>With the power</td></tr>' + row('New Rookie, as saved', d.rookie) + row('Veteran, as saved', d.spiky) + row('New Rookie, against a friend', FS.Legends.full(d.rookie)) + row('Veteran, against a friend', FS.Legends.full(d.spiky)) + '</table>';
}
function door(me, port) {
  const other = 'http://localhost:' + (me === 'A' ? port + 1 : port) + '/try';
  return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>v39 playtest${me === 'B' ? ' · the friend' : ''}</title>
<style>body{font:18px/1.45 system-ui,sans-serif;background:${me === 'A' ? '#1b1530' : '#0d3b4c'};color:#fff;max-width:860px;margin:0 auto;padding:24px}h1{color:#ffe600;margin:0 0 8px}h2{font-size:20px;margin:30px 0 2px;color:#19e6ff}h2+p{margin:0 0 8px;color:#e6e1ff}a{color:#9fe8ff}
button{font:inherit;display:block;width:100%;margin:8px 0;padding:10px 16px;border:0;border-radius:10px;text-align:left;background:#3d3670;color:#fff;cursor:pointer}button:hover,button:focus{background:#5a50a0}button small{display:block;color:#cfc8f0}.quiet{background:#2c2a46}.go{background:#ffe600;color:#111}.go:hover,.go:focus{background:#fff27a}.check{background:#1d7a45}
nav a{display:inline-block;margin:0 14px 4px 0}#now{border:2px solid #ffe600;border-radius:12px;padding:14px 18px;margin:16px 0}#now h2{margin:0}textarea{width:100%;height:60px;box-sizing:border-box;font:13px Consolas,monospace}pre{white-space:pre-wrap;font:15px/1.4 Consolas,monospace}.wide{overflow-x:auto}table{border-collapse:collapse;font-size:16px;margin:8px 0}td{padding:3px 12px 3px 0;border-bottom:1px solid #ffffff22}[hidden]{display:none!important}</style>
<h1>${me === 'A' ? 'Fight Soccer v39 playtest' : 'The friend’s device'}</h1>
<p id="taken" hidden>Somebody has already played the game at this address, so nothing here will touch it. Start the playtest on another port: node tools/wave4-playtest.js 8971</p>
<div id="doors">
<p>Made-up careers, at this address only. Each button takes the place of what was here before and opens the real game. The purple buttons in the corner are not in the real game. ${me === 'A' ? 'A friend’s device, with a save of its own, is <a href="' + other + '" target="_blank">here</a>.' : 'The first device is <a href="' + other + '" target="_blank">here</a>.'}</p>
<div id="now" hidden><h2 id="t"></h2><ol id="say"></ol><div id="copy" hidden><p>The code to use:</p><textarea readonly id="code" aria-label="The code to use"></textarea></div>
<button class="go" id="play">Open the game</button><button class="check" id="check">Is anything missing now?</button><pre id="told"></pre></div>
<button class="quiet" id="go" hidden>Carry on with what is here</button>
${me === 'A' ? '<p><b>Play Live</b>, two trained crews on two devices, has a page of its own: <a href="http://localhost:' + (port + 2) + '/both" target="_blank">both friends side by side</a>. For two real phones: node tools/live-preview.js --house</p>' : ''}
<nav>${PARTS.map((p) => '<a href="#' + p[0] + '">' + text(p[1]) + '</a>').join('')}</nav>
${PARTS.map(([id, head, why, list]) => '<h2 id="' + id + '">' + text(head) + '</h2><p>' + text(why) + '</p>' + (id === 'fair' ? '<div class="wide">' + table() + '</div>' : '') + list.map((q) => '<button data-n="' + LIST.indexOf(q) + '">' + text(q.b) + (q.say ? '<small>' + text(q.say) + '</small>' : '') + '</button>').join('')).join('')}
<button class="quiet" id="clear">Empty this preview</button>
</div>
<script>
const $ = (id) => document.getElementById(id);
// Only a store this page has marked as its own, or an empty one, is written to.
const MARK = 'fightsoccer.preview.wave4d';
const FILL = 'fightsoccer.preview.fill';
const SAVES = ${JSON.stringify(Object.fromEntries(Object.entries(Saves.SHOW).map(([id, q]) => [id, { t: q.t, say: q.say.map((s) => s.replace(' (/try after the address)', ' with the purple button')), copy: !!q.copy }]))).replace(/</g, '\\u003c')};
const mark = () => localStorage.getItem(MARK);
const free = () => mark() !== null || !Object.keys(localStorage).some((k) => /^fight-?soccer/i.test(k));
// Fills what is left of the storage, but for a little.
function fill() {
  let text = 'x'.repeat(4096), kept = '';
  while (text.length >= 64) {
    try { localStorage.setItem(FILL, kept + text); kept += text; text += text; } catch (e) { text = text.slice(0, text.length >> 1); }
  }
  localStorage.setItem(FILL, kept.slice(0, -6000));
}
async function show() {
  const q = SAVES[mark()];
  $('now').hidden = !q;
  $('go').hidden = mark() === null;
  if (!q) return;
  $('t').textContent = q.t;
  $('say').replaceChildren(...q.say.map((s) => Object.assign(document.createElement('li'), { textContent: s })));
  $('copy').hidden = !q.copy;
  if (q.copy) $('code').value = await (await fetch('/code?id=' + mark())).text();
}
async function begin(n) {
  const got = await (await fetch('/scene?n=' + n)).json();
  if (!free()) return location.reload();
  if (got.both) return (location.href = '/both');
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(MARK, got.saves || '-');
  for (const k in got.store) localStorage.setItem(k, got.store[k]);
  sessionStorage.setItem('w4d.scene', JSON.stringify(got.scene));
  if (got.full) fill();
  if (got.saves) { $('told').textContent = ''; await show(); return scrollTo(0, 0); }
  location.href = got.to;
}
if (!free()) { $('taken').hidden = false; $('doors').remove(); }
else {
  show();
  for (const b of document.querySelectorAll('[data-n]')) b.onclick = () => {
    b.style.opacity = .5;
    begin(b.dataset.n).then(() => { b.style.opacity = 1; });
  };
  $('play').onclick = $('go').onclick = () => { location.href = '/'; };
  $('check').onclick = async () => {
    const s = {};
    for (const k of Object.keys(localStorage)) if (k !== FILL) s[k] = localStorage.getItem(k);
    $('told').textContent = await (await fetch('/check?id=' + mark(), { method: 'POST', body: JSON.stringify(s) })).text();
  };
  $('clear').onclick = () => { if (!free()) return location.reload(); localStorage.clear(); sessionStorage.clear(); location.reload(); };
}
</script></html>`;
}

// The two devices next to each other: a page behind another tab goes to sleep.
const both = (port) => `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>A new Rookie and a veteran</title><style>body{margin:0;background:#000;color:#fff;font:16px system-ui;display:flex;flex-direction:column;height:100vh}p{margin:0;padding:8px 12px}a{color:#9fe8ff}div{flex:1;display:flex}iframe{flex:1;border:0;border-right:2px solid #ffe600}</style>
<p>Left: a new Rookie. Right: a veteran. On both: PLAY A FRIEND ONLINE. HOST on one, JOIN on the other. Then STARS: LEGENDS DRAFT. <a href="/try">Back to the list</a></p>
<div><iframe title="A new Rookie" src="http://localhost:${port}/device?d=fresh" allow="autoplay"></iframe><iframe title="A veteran" src="http://localhost:${port + 1}/device?d=veteran" allow="autoplay"></iframe></div></html>`;
const DEVICES = { fresh: () => fx.shelf(['rookie']), veteran: () => fx.device('maxed', ['spiky']) };
// Gives this address one of those two, and opens the game.
const put = (d) => `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>…</title><style>body{background:#1b1530;color:#fff;font:18px system-ui;padding:24px}</style><p id="p">One moment.</p><script>
const free = localStorage.getItem('fightsoccer.preview.wave4d') !== null || !Object.keys(localStorage).some((k) => /^fight-?soccer/i.test(k));
if (!free) document.getElementById('p').textContent = 'Somebody has already played the game at this address, so nothing here will touch it. Start the playtest on another port.';
else {
  const all = ${JSON.stringify(DEVICES[d]()).replace(/</g, '\\u003c')};
  localStorage.clear(); sessionStorage.clear();
  localStorage.setItem('fightsoccer.preview.wave4d', '-');
  for (const k in all) localStorage.setItem(k, all[k]);
  location.replace('/');
}</script></html>`;

function serve(me, port) {
  const app = http.createServer((req, res) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (t) => (body += t));
    req.on('end', () => {
      const at = new URL(req.url, 'http://x');
      const p = port || app.address().port;
      const send = (code, type, out) => {
        // Nothing here may talk to anybody but this program and its other address.
        const ws = 'http://localhost:* ws://localhost:*';
        res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'content-security-policy': "default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self' " + ws + '; frame-src http://localhost:*' });
        res.end(out);
      };
      const json = (o) => send(200, 'application/json', JSON.stringify(o));
      const which = (k) => (at.searchParams.get(k) || '').split(',').filter((x) => Object.hasOwn(SWITCH, x));
      const id = at.searchParams.get('id') || '';
      try {
        const url = decodeURIComponent(at.pathname);
        if (url === '/' || url === '/index.html') return send(200, TYPE['.html'], page(which('v')));
        if (url === '/try') return send(200, TYPE['.html'], door(me, p));
        if (url === '/both') return send(200, TYPE['.html'], both(p));
        if (url === '/device' && Object.hasOwn(DEVICES, at.searchParams.get('d') || '')) return send(200, TYPE['.html'], put(at.searchParams.get('d')));
        if (url === '/scene') {
          const q = LIST[at.searchParams.get('n')];
          return q ? json(give(q)) : send(404, 'text/plain', 'no such scene');
        }
        if (url === '/ending' && req.method === 'POST' && Object.hasOwn(B.SCENES, at.searchParams.get('s') || '')) return json(B.result(FS, JSON.parse(body), Object.assign({}, B.SCENES[at.searchParams.get('s')].want, { replay: undefined })));
        if (url === '/code' && Object.hasOwn(Saves.SHOW, id) && Saves.SHOW[id].copy) return send(200, 'text/plain; charset=utf-8', Saves.code(Saves.SHOW[id].copy));
        if (url === '/check' && Object.hasOwn(Saves.SHOW, id)) return send(200, 'text/plain; charset=utf-8', Saves.told(id, JSON.parse(body)));
        // Instead of the public matchmaker: one that lives in this program.
        if (url === '/js/vendor/peerjs.min.js') return send(200, TYPE['.js'], '(' + Peer.shim + ')();');
        const file = path.join(root, url);
        if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
        const on = which('with');
        send(200, TYPE[path.extname(file)], on.length ? changed(url.slice(1), on) : fs.readFileSync(file));
      } catch (e) {
        send(500, 'text/plain', String((e && e.stack) || e));
      }
    });
  });
  return Peer.wire(app);
}
// What the page of scenes needs to begin one.
function give(q) {
  if (q.both) return { both: true };
  return {
    store: q.dev(), saves: q.saves || '', full: !!(q.saves && Saves.SHOW[q.saves].full),
    scene: { at: q.at, about: q.about || '', end: q.end || '' },
    to: '/' + (q.on ? '?v=' + q.on : '') + (q.from ? '#crew=' + link(q.from) : ''),
  };
}
const listen = (me, port) => {
  const app = serve(me, port);
  return new Promise((go, no) => app.on('error', no).listen(port, '127.0.0.1', () => go(app)));
};
// Play Live's own preview: its two devices, on this port and the next.
const live = (i, port) => new Promise((go, no) => {
  const app = Live.serve(i, [port, port + 1]);
  app.on('error', no).listen(port + i, '127.0.0.1', () => go(app));
});

function check() {
  for (const q of LIST) {
    const got = give(q);
    if (q.both) continue;
    const s = got.store[ROOKIE] && !q.saves ? JSON.parse(got.store[ROOKIE]) : null;
    const [where, who, move] = q.at.split(':');
    if (!['', 'title', 'keeper'].includes(where) && !s) throw new Error('no career for: ' + q.b);
    if (who && !s.people[who]) throw new Error('he is not in that career: ' + q.b);
    if (move && (FS.MoveList.get(move) || {}).star !== who) throw new Error('no such move: ' + q.b);
    for (const k of [q.on, q.about]) if (k && !SWITCH[k]) throw new Error('no such switch: ' + q.b);
    if (q.end && !B.SCENES[q.end]) throw new Error('no such ending: ' + q.b);
    if (s) {
      const c = FS.Career.create({ slot: 'rookie', storage: { getItem: (k) => (k in got.store ? got.store[k] : null), setItem() {}, removeItem() {} } });
      if (c.load() !== 'ok') throw new Error('that career cannot be read: ' + q.b);
    }
  }
  for (const k of Object.keys(SWITCH)) if (!page([k]).includes('?with=' + k)) throw new Error('index.html does not load what "' + k + '" changes');
  for (const d of Object.keys(DEVICES)) put(d);
  door('A', 1);
  console.log('wave 4 playtest: ' + LIST.length + ' scenes in ' + PARTS.length + ' parts, all good');
}
module.exports = { PARTS, LIST, serve, listen, give };
if (require.main === module) {
  const PORT = Number(process.argv[2]) || 8961;
  if (process.argv[2] === 'check') check();
  else if ([PORT, PORT + 1, PORT + 2, PORT + 3].some((p) => [8786, 8787, 8795, 8796, 4746, 4747].includes(p))) throw new Error('real games are kept at that port');
  else
    Promise.all([listen('A', PORT), listen('B', PORT + 1), live(0, PORT + 2), live(1, PORT + 2)]).then(
      () => console.log('v39 playtest: http://localhost:' + PORT + '/try\nPlay Live:    http://localhost:' + (PORT + 2) + '/both\n(Ctrl+C stops both)'),
      (e) => {
        console.error(e.code === 'EADDRINUSE' ? 'Port ' + e.port + ' is taken. Try: node tools/wave4-playtest.js ' + (PORT + 10) : e);
        process.exit(1);
      }
    );
}
