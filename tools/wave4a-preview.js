'use strict';
// A place to judge Wave 4A: the real game, with made-up careers to start from. Nothing
// leaves this computer. A browser keeps a save for each address and port, so this one has
// its own; if somebody has already played at it, the page touches nothing and says so.
// Development only.
// Two things can be switched between what the game does and what it could do. The other
// version exists only here: the files are changed while they are served, never on disk.
//   node tools/wave4a-preview.js [port]     then open http://localhost:8953/try
//   node tools/wave4a-preview.js check      the switches still fit the game, every scene can be made
const fs = require('fs');
const http = require('http');
const path = require('path');
const root = path.join(__dirname, '..');

const PORT = Number(process.argv[2]) || 8953;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const K = require('./w3kit.js');
const saved = require('./w3careers.js').read();

// The other versions. [file, what is there, what is there instead], each exactly once.
const SWITCH = {
  soft: {
    now: 'KEEPERS: as they are', other: 'KEEPERS: gentler up close',
    edits: [
      ['js/game.js', 'const RUSH = { depth: 130, side: 60, pens: 230, reach: 40, trick: 0.85, set: 75,', 'const RUSH = { depth: 80, side: 60, pens: 230, reach: 28, trick: 0.85, set: 40,'],
      ['js/game.js', 'dive: 250, grab: 7,', 'dive: 250, grab: 3,'],
      ['js/game.js', 'dive: 290, grab: 9,', 'dive: 290, grab: 4,'],
      ['js/game.js', 'dive: 325, grab: 11,', 'dive: 325, grab: 5,'],
      ['js/game.js', '((this.pens ? 95 : 36) + (p.perk.out || 0))', '((this.pens ? 95 : 10) + (p.perk.out || 0))'],
    ],
  },
  firm: {
    now: 'SALSA, COACHED: as he is', other: 'SALSA, COACHED: firmer',
    edits: [['js/chapters/rio.js', "then shoot in the GREEN!', rules: { difficulty: 'beginner' }", "then shoot in the GREEN!', rules: { difficulty: 'easy' }"]],
  },
};
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
function changed(file, on) {
  let text = read(file);
  for (const k of on) {
    for (const [f, from, to] of SWITCH[k].edits) {
      if (f !== file) continue;
      if (text.split(from).length !== 2) throw new Error('the switch "' + k + '" no longer fits ' + file + ': ' + from);
      text = text.replace(from, () => to);
    }
  }
  return text;
}

// A career that has won Paris and travels: the save before each stop of Venezuela.
let trip = null;
function venezuela() {
  if (trip) return trip;
  const KEY = K.open({ seed: 1 }).FS.CareerSave.ROOKIE;
  const g = K.open({ seed: 7 });
  g.store[KEY] = saved.champion.save;
  const run = K.career(g, {});
  run.chores();
  if (!run.c.travel('ven')) throw new Error('the career cannot travel');
  run.chores();
  const at = {};
  for (const e of ['patio', 'cabina', 'viento', 'foto', 'derbi', 'pase', 'salto']) {
    at[e] = g.store[KEY];
    if (e !== 'salto' && !run.match({ e })) throw new Error('no match at ' + e);
    run.chores();
  }
  return (trip = at);
}
// A career that has lost the match in front of it so many times already: 'moo:4', 'final:2'.
const lost = {};
function beaten(l) {
  if (lost[l]) return lost[l];
  const [name, n] = l.split(':');
  const KEY = K.open({ seed: 1 }).FS.CareerSave.ROOKIE;
  const g = K.open({ seed: 7 });
  g.store[KEY] = saved[name].save;
  const run = K.career(g, { play: () => ({ each: (m) => {
    if (m.phase !== 'play') return;
    if (m.score[1] <= m.score[0]) m.score[1] = m.score[0] + 1;
    m.half = 2;
    m.clock = Math.min(m.clock, 0.3);
  } }) });
  for (let i = 0; i < Number(n); i++) {
    run.chores();
    const got = run.match({ e: name });
    if (!got || got.won) throw new Error('that was to be lost: ' + l);
  }
  run.chores();
  return (lost[l] = g.store[KEY]);
}
const made = (l) => (l.startsWith('ven:') ? venezuela()[l.slice(4)] : /^(moo|final):[1-9]$/.test(l) ? beaten(l) : saved[l] && saved[l].save);

// What to judge, the most important first. [career, scene, switches, button, what to look at]
const PARTS = [
  ['1 · Close to the keeper: which one feels right?', 'The biggest decision. Your three against a keeper, no defenders, and the ball comes back. Run at him, use a skill move, shoot from close, shoot from far, chip him. The purple button swaps the keeper and starts again.', [
    ['', 'keeper', '', 'The keeper as he is', 'Up close he takes the ball off your feet or smothers the shot. Beat him with a cutback, a pass, a chip or a shot from farther out.'],
    ['', 'keeper', 'soft', 'A gentler keeper', 'He waits a little longer. Running at him and shooting from close start to work.'],
    ['', 'match', '', 'A whole match, the keeper as he is', 'Opens the title screen. Start any match you like.'],
    ['', 'match', 'soft', 'A whole match, the gentler keeper', 'The same, with him in both goals.'],
  ]],
  ['2 · Capt. Salsa, after two defeats', 'Press RUN IT BACK and take the coached try. Is it a rescue, or a present?', [
    ['salsa', '', '', 'The coached try as it is', 'He plays like a beginner.'],
    ['salsa', '', 'firm', 'A firmer coached try', 'He plays at EASY instead.'],
  ]],
  ['3 · The Legend Final and Big Moo', 'After two defeats they play at EASY, after four like beginners, as Lady Pigeon does in Paris. In the game since v39. Does a win still feel earned?', [
    ['final', '', '', 'The Final, first try', 'Play it once properly.'],
    ['final:2', '', '', 'The Final, after two defeats', 'The first step of help.'],
    ['final:4', '', '', 'The Final, after four defeats', 'The second step. For a child who is stuck.'],
    ['moo', '', '', 'Big Moo, first try', 'Buenos Aires, the other place to get stuck.'],
    ['moo:2', '', '', 'Big Moo, after two defeats', 'A sock in his bell.'],
    ['moo:4', '', '', 'Big Moo, after four defeats', 'A second sock and a whole cake.'],
  ]],
  ['4 · Venezuela: stars that have to be earned', 'Three stars came by themselves in nearly every match. They now take 3, 3 and 4. The pitch shows the count when that star is the one that matters.', [
    ['ven:foto', '', '', '¡Una foto!', 'Save or block 3 of his specials.'],
    ['ven:derbi', '', '', 'La que falta, the derby', 'Beat their tactic 3 times.'],
    ['ven:pase', '', '', 'Pase de entrada', 'Your keeper makes 4 saves.'],
    ['ven:viento', '', '', 'El Yaque', 'Pick its postcard. The chip: a quick TAP on shoot while their keeper is off his line. Chips now beat a keeper who was fooled.'],
  ]],
  ['5 · New moves against the first ones', 'In the computer’s hands the new moves score far less than the first ones. In yours? His meter is always full here. BACK from the pause menu returns to his card, where every other move has TRY IN PRACTICE.', [
    ['toured', 'move:magic:magic.magic', '', 'Magic: HOCUS POCUS, his first move', ''],
    ['toured', 'move:magic:magic.vanish', '', 'Magic: VANISHING BALL, a new one', ''],
    ['toured', 'move:becks:', '', 'Becks: his card with all his moves', 'MY CREW, Becks, POWERS, then try them.'],
  ]],
];

const tag = (f) => '<script src="' + f + '"></script>';
const HELP = `<style>#w4{position:fixed;left:4px;top:4px;z-index:99;display:flex;flex-direction:column;align-items:flex-start;gap:4px}#w4 button{font:12px system-ui;padding:5px 8px;border:0;border-radius:8px;background:#7a3ff2;color:#fff;opacity:.85}#w4 [hidden]{display:none}</style>
<div id="w4"><button id="w4list">preview: back to the list</button><span id="w4v"></span><button data-w="0" hidden>preview: win now</button><button data-w="1" hidden>preview: lose now</button></div>
<script>(() => {
  const S = ${JSON.stringify(Object.keys(SWITCH).reduce((o, k) => Object.assign(o, { [k]: [SWITCH[k].now, SWITCH[k].other] }), {}))};
  const App = FS.App, box = document.getElementById('w4');
  const scene = sessionStorage.getItem('w4a.scene') || '';
  const about = sessionStorage.getItem('w4a.about') || '';
  const on = (new URLSearchParams(location.search).get('v') || '').split(',').filter(Boolean);
  document.getElementById('w4list').onclick = () => { location.href = '/try'; };
  // The switch this scene is about: what is on, and one press for the other.
  if (S[about]) {
    const b = document.createElement('button');
    b.textContent = 'preview: ' + S[about][on.includes(about) ? 1 : 0] + ' · SWAP';
    b.onclick = () => { location.href = on.includes(about) ? '/' : '/?v=' + about; };
    document.getElementById('w4v').append(b);
  }
  const ends = [...box.querySelectorAll('[data-w]')];
  setInterval(() => { const m = App.match; const show = m && m.career && !m.trying && App.state === 'match' && m.phase === 'play'; for (const b of ends) b.hidden = !show; }, 300);
  for (const b of ends) b.onclick = (e) => {
    e.stopPropagation(); b.blur();
    const m = App.match, w = +b.dataset.w;
    if (!m || m.phase !== 'play') return;
    if (m.score[w] <= m.score[1 - w]) m.score[w] = m.score[1 - w] + 1;
    m.half = 2; m.clock = Math.min(m.clock, 0.3);
  };
  // Sound may only start after a touch, so the scene waits for the game to be up.
  const start = () => {
    if (scene === 'keeper') {
      Object.assign(App.prac, { opp: 1, keeper: 0, ret: 1, targets: 0, stamina: 1, slow: 0, moon: 0, heads: 0, fight: 0 });
      App.startPractice();
      App.match.prac.opp = App.prac.opp = 4; // nobody but the keeper, who stays at NORMAL
      App.match.pracApply();
      App.match.pracBall();
      App.paused = false;
    } else if (scene.startsWith('move:')) {
      const [, who, move] = scene.split(':');
      FS.Road.open('rookie');
      if (move) FS.Road.tryMove(who, move);
    }
  };
  const wait = setInterval(() => { if (App.state !== 'title') return; clearInterval(wait); start(); }, 100);
})();</script>`;
// No js/offline.js: a kept copy of the game would hide what was just edited.
function page(on) {
  let html = read('index.html').replace(/[?]v=[0-9]+"/g, '"').replace(tag('js/offline.js'), '').replace('</body>', () => HELP + '</body>');
  for (const k of on) for (const [f] of SWITCH[k].edits) html = html.replace(tag(f), tag(f + '?with=' + on.join(',')));
  return html;
}
const text = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const door = (ids) => `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Judge Wave 4A</title>
<style>body{font:18px/1.45 system-ui,sans-serif;background:#1b1530;color:#fff;max-width:820px;margin:0 auto;padding:24px}h1{color:#ffe600;margin:0 0 8px}h2{font-size:20px;margin:28px 0 2px;color:#19e6ff}h2+p{margin:0 0 8px;color:#e6e1ff}
button{font:inherit;display:block;width:100%;margin:8px 0;padding:10px 16px;border:0;border-radius:10px;text-align:left;background:#3d3670;color:#fff;cursor:pointer}button:hover,button:focus{background:#5a50a0}button small{display:block;color:#cfc8f0}.quiet{background:#2c2a46}</style>
<h1>Judge Wave 4A</h1>
<p id="taken" hidden>Somebody has already played the game at this address, so nothing here will touch it. Start the preview on another port: node tools/wave4a-preview.js 8954</p>
<div id="doors">
<p>Made-up careers, at this address only. Each button starts one thing to judge. The small purple buttons in the corner are not in the real game.</p>
${PARTS.map(([head, why, list]) => '<h2>' + text(head) + '</h2><p>' + text(why) + '</p>' + list.map((q) => '<button data-n="' + ids.indexOf(q) + '">' + text(q[3]) + (q[4] ? '<small>' + text(q[4]) + '</small>' : '') + '</button>').join('')).join('')}
<button class="quiet" id="clear">Empty this preview</button>
</div>
<script>
const $ = (id) => document.getElementById(id);
// Only a store this page has marked as its own, or an empty one, is written to.
const MARK = 'fightsoccer.preview.wave4a';
const LIST = ${JSON.stringify(ids.map((q) => ({ l: q[0], scene: q[1], v: q[2], about: q[1] === 'keeper' || q[1] === 'match' ? 'soft' : q[0] === 'salsa' ? 'firm' : '' })))};
const free = () => localStorage.getItem(MARK) || !Object.keys(localStorage).some((k) => k.startsWith('fightsoccer'));
if (!free()) { $('taken').hidden = false; $('doors').remove(); }
else {
  for (const b of document.querySelectorAll('[data-n]')) b.onclick = async () => {
    const q = LIST[b.dataset.n];
    b.style.opacity = .5;
    b.append(' · getting it ready…');
    const save = q.l && await (await fetch('/made?l=' + q.l)).json();
    if (!free()) return location.reload();
    localStorage.setItem(MARK, '1');
    if (save) {
      localStorage.setItem(${JSON.stringify(K.open({ seed: 1 }).FS.CareerSave.ROOKIE)}, save.save);
      localStorage.setItem('fightsoccer.career.slot', 'rookie');
    }
    // A career to play opens on its own screen, so nobody has to look for it.
    sessionStorage.setItem('w4a.scene', q.scene || (q.l ? 'move::' : ''));
    sessionStorage.setItem('w4a.about', q.about);
    location.href = '/' + (q.v ? '?v=' + q.v : '');
  };
  $('clear').onclick = () => { if (!free()) return location.reload(); localStorage.clear(); sessionStorage.clear(); location.reload(); };
}
</script></html>`;
const LIST = [].concat(...PARTS.map((p) => p[2]));

function serve(port) {
  const server = http.createServer((req, res) => {
    const at = new URL(req.url, 'http://x');
    const send = (code, type, body) => {
      res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    };
    const which = (k) => (at.searchParams.get(k) || '').split(',').filter((x) => SWITCH[x]);
    try {
      const url = decodeURIComponent(at.pathname);
      if (url === '/' || url === '/index.html') return send(200, TYPE['.html'], page(which('v')));
      if (url === '/try') return send(200, TYPE['.html'], door(LIST));
      if (url === '/made') {
        const save = made(at.searchParams.get('l') || '');
        return save ? send(200, 'application/json', JSON.stringify({ save })) : send(404, 'text/plain', 'no such career');
      }
      const file = path.join(root, url);
      if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || /[\\/]\./.test(file.slice(root.length)) || url === '/sw.js' || !fs.existsSync(file)) return send(404, 'text/plain', 'not here');
      const on = which('with');
      send(200, TYPE[path.extname(file)], on.length ? changed(url.slice(1), on) : fs.readFileSync(file));
    } catch (e) {
      send(500, 'text/plain', String(e));
    }
  });
  return new Promise((go, no) => server.on('error', no).listen(port, '127.0.0.1', () => go(server)));
}

function check() {
  for (const k of Object.keys(SWITCH)) {
    for (const f of new Set(SWITCH[k].edits.map((e) => e[0]))) new (require('vm').Script)(changed(f, [k]), { filename: f });
    if (page([k]).split('?with=' + k).length !== 1 + new Set(SWITCH[k].edits.map((e) => e[0])).size) throw new Error('index.html does not load what "' + k + '" changes');
  }
  for (const q of LIST) {
    if (!q[0]) continue;
    const s = JSON.parse(made(q[0]));
    if (!s.people.captain) throw new Error('no career for ' + q[3]);
    const [, who, move] = q[1].split(':');
    const all = K.open({ seed: 1 }).FS.MoveList;
    if (who && (!s.people[who] || (move && (all.get(move) || {}).star !== who))) throw new Error('no such move for ' + q[3]);
  }
  // The careers that have lost already meet the help they are there to show.
  for (const [l, want] of [['moo', 'normal'], ['moo:2', 'easy'], ['moo:4', 'beginner'], ['final', 'normal'], ['final:2', 'easy'], ['final:4', 'beginner']]) {
    const g = K.open({ seed: 1 });
    g.store[g.FS.CareerSave.ROOKIE] = made(l);
    const run = K.career(g, {});
    run.chores();
    const got = run.c.own.begin(run.view().chapter.id, { e: l.split(':')[0] });
    if (!got || got.difficulty !== want) throw new Error(l + ' plays at ' + (got && got.difficulty) + ', not ' + want);
  }
  console.log('wave4a preview: ' + LIST.length + ' scenes, ' + Object.keys(SWITCH).length + ' switches, all good');
}
module.exports = { PARTS, SWITCH, changed, made, serve };
if (require.main === module) {
  if (process.argv[2] === 'check') check();
  else
    serve(PORT).then(
      () => console.log('Judge Wave 4A: http://localhost:' + PORT + '/try'),
      (e) => {
        console.error(e.code === 'EADDRINUSE' ? 'Port ' + PORT + ' is taken. Try: node tools/wave4a-preview.js ' + (PORT + 1) : e);
        process.exitCode = 1;
      }
    );
}
