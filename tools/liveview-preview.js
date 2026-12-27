'use strict';
// A gallery of the Play Live screens with made-up crews, to look at them.
//   node tools/liveview-preview.js [port]     then http://127.0.0.1:8931/
//   /?case=lobby-rookies      one screen, live: taps and keys work, the act sent shows in the corner
//   /?case=lobby-rookies&t=3  that moment, standing still (for screenshots), &keys=1 with the focus
//                             ring, &taps=changes to press something first
// The view models are made here, in node, and sent to the page as they are. tools/liveviewcheck.js
// uses the same ones: cases(FS).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { listed } = require('./crewgame.js');

const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

// The game's scripts in index.html's order, with the screens in their place.
function scripts() {
  const list = listed(true).filter((f) => f !== 'js/main.js');
  if (!list.includes('js/liveview.js')) list.splice(list.indexOf('js/touch.js'), 0, 'js/liveview.js');
  return list;
}

// Every screen and state, by name, as [screen, vm]. Each call of one gives new objects.
function cases(FS) {
  const lx = require('./livefixture.js')(FS);
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const M = FS.CrewMatch;
  const teams = new Map();
  const team = (name, format) => {
    const key = name + ':' + format;
    if (!teams.has(key)) teams.set(key, M.team(lx.crew(name), format));
    return copy(teams.get(key));
  };
  const venues = () => FS.VENUE_ORDER.map((id) => ({ id, name: FS.VENUES[id].name }));
  const slots = () => [{ id: 'rookie', name: 'Azotea', captain: 'Ñandúçãõéíóú', on: true }, { id: 'classic', name: 'London', captain: 'Gaffer Jo', on: false }];
  const code = (o) => Object.assign({}, o);

  const start = (name, o) => () => ['start', Object.assign({ you: name ? team(name, 'trained') : null, slots: [] }, code(o))];
  const pick = (name, o, them) => () => ['pick', Object.assign({ you: name ? team(name, 'trained') : null, slots: [], sent: false, them: them ? team(them, 'trained') : null, bad: null, signal: 'ok' }, copy(o || {}))];
  // One table: the two careers of a pair, seen by the host or by the guest.
  function lobby(pair, o, guest) {
    return () => {
      const p = lx.PAIRS[pair];
      o = copy(o || {});
      const format = o.format || p.format;
      const names = guest ? [p.guest, p.host] : [p.host, p.guest];
      const [a, b] = names.map((n) => lx.crew(n));
      const far = M.suggest(a, b);
      const off = M.formats(a, b)[0].off;
      return ['lobby', Object.assign({
        host: !guest, you: team(names[0], format), them: team(names[1], format), formats: M.formats(a, b), suggest: far,
        changes: { you: M.changes(a), them: M.changes(b) }, venue: venues()[0], venues: venues(), ready: { you: false, them: false },
        may: { set: !guest, ready: true }, going: false, cleared: '', trouble: '', matches: 0, signal: 'ok',
      }, o, { format: off ? 'level' : format })];
    };
  }
  function result(pair, o) {
    return () => {
      const p = lx.PAIRS[pair];
      const you = team(p.host, p.format);
      const them = team(p.guest, p.format);
      const duo = (side) => (d) => ({ team: side, name: d.name, icon: d.icon, color: d.color, n: 3 - side * 2 });
      return ['result', Object.assign({
        you, them, format: p.format, venue: venues()[1], score: [3, 2], pens: null, winner: 0,
        highlights: [
          { id: 'winner', icon: '⚽', title: 'WINNING GOAL', text: you.cards[1].n + ' scored the goal that won it!', team: 0, key: 'captain' },
          { id: 'saves', icon: '🧤', title: 'BIG SAVES', text: them.cards[0].n + ' made 5 saves!', team: 1, key: them.cards[0].key },
          { id: 'special', icon: '★', title: 'SPECIAL GOAL', text: you.cards[2].n + ' scored with ' + you.cards[2].special.name + ' switched on!', team: 0, key: you.cards[2].key },
          { id: 'tackles', icon: '🛡️', title: 'BALL WINNER', text: them.cards[3].n + ' won the ball 7 times!', team: 1, key: them.cards[3].key },
        ],
        duos: you.duos.slice(0, 2).map(duo(0)).concat(them.duos.slice(0, 2).map(duo(1))),
        ready: { you: false, them: false }, may: { ready: true }, gone: false, signal: 'ok',
      }, copy(o || {}))];
    };
  }
  const trouble = (kind, acts, o) => () => ['trouble', Object.assign({ kind, acts: acts.slice() }, o)];

  const all = {
    start: start('barcelona'),
    'start-long': start('home', { slots: slots() }),
    'start-slots': start('classic', { slots: slots() }),
    'start-none': start(null),
    pick: pick('barcelona'),
    'pick-long': pick('home', { slots: slots() }),
    'pick-first': pick('barcelona', {}, 'madrid'),
    'pick-first-long': pick('madrid', { slots: slots() }, 'home'),
    'pick-sent': pick('barcelona', { sent: true }),
    'pick-sent-slots': pick('home', { sent: true, slots: slots() }),
    'pick-sent-them': pick('maxed', { sent: true }, 'fresh'),
    'pick-none': pick(null),
    'pick-none-slots': pick(null, { slots: slots() }),
    'pick-quiet': pick('barcelona', { sent: true, signal: 'quiet' }),
    'pick-away': pick('barcelona', { signal: 'away' }, 'madrid'),
  };
  for (const who of ['you', 'them']) {
    for (const why of ['empty', 'big', 'broken', 'old', 'new', 'rules']) {
      all['pick-bad-' + who + '-' + why] = pick('barcelona', { sent: true, bad: { who, why }, slots: slots() });
    }
  }
  for (const n of Object.keys(lx.PAIRS)) {
    all['start-' + n] = start(lx.PAIRS[n].guest);
    all['pick-' + n] = pick(lx.PAIRS[n].host, {}, lx.PAIRS[n].guest);
    all['lobby-' + n] = lobby(n);
    all['lobby-' + n + '-guest'] = lobby(n, {}, true);
    all['result-' + n] = result(n);
  }
  Object.assign(all, {
    'lobby-ready-you': lobby('rookies', { ready: { you: true, them: false } }),
    'lobby-ready-them': lobby('rookies', { ready: { you: false, them: true } }),
    'lobby-ready-guest': lobby('rookies', { ready: { you: true, them: true } }, true),
    'lobby-going': lobby('rookies', { ready: { you: true, them: true }, going: true, may: { set: false, ready: true } }),
    'lobby-going-guest': lobby('rookies', { ready: { you: true, them: true }, going: true, may: { set: false, ready: true } }, true),
    'lobby-wait': lobby('rookies', { may: { set: true, ready: false } }),
    'lobby-wait-guest': lobby('rookies', { may: { set: false, ready: false } }, true),
    'lobby-noset': lobby('rookies', { may: { set: false, ready: true } }),
    'lobby-match': lobby('rookies', { trouble: 'match' }),
    'lobby-rematch': lobby('duos', { matches: 1, cleared: 'match' }),
    'lobby-quiet': lobby('captains', { signal: 'quiet' }),
    'lobby-away': lobby('captains', { signal: 'away' }, true),
    'lobby-level-chosen': lobby('uneven', { format: 'level' }),
    'lobby-paris': lobby('powers', { venue: { id: 'par', name: 'PARIS' } }),
  });
  for (const why of ['format', 'venue', 'you', 'them', 'match']) {
    all['lobby-cleared-' + why] = lobby('mirror', { cleared: why });
    all['lobby-cleared-' + why + '-guest'] = lobby('captains', { cleared: why }, true);
  }
  Object.assign(all, {
    'result-lost': result('rookies', { score: [1, 2], winner: 1 }),
    'result-lost-big': result('rookies', { score: [0, 5], winner: 1 }),
    'result-pens': result('captains', { score: [2, 2], pens: [5, 4] }),
    'result-wait': result('rookies', { ready: { you: true, them: false } }),
    'result-wanted': result('rookies', { ready: { you: false, them: true } }),
    'result-gone': result('rookies', { gone: true, may: { ready: false } }),
    'result-nomay': result('rookies', { may: { ready: false } }),
    'result-quiet': result('mirror', { signal: 'quiet' }),
    'result-away': result('captains', { score: [2, 2], pens: [4, 5], winner: 1, signal: 'away' }),
    'result-empty': result('mixed', { score: [0, 1], winner: 1, highlights: [], duos: [] }),
    'trouble-lost': trouble('lost', ['back', 'again']),
    'trouble-left': trouble('left', ['back', 'again', 'usual']),
    'trouble-old': trouble('old', ['back', 'usual']),
    'trouble-new': trouble('new', ['back', 'usual']),
    'trouble-version': trouble('version', ['back', 'again']),
    'trouble-none': trouble('none', ['back', 'road', 'usual']),
    'trouble-save': trouble('save', ['back', 'road']),
    'trouble-rules': trouble('rules', ['back', 'lineup', 'usual']),
    'trouble-broken': trouble('broken', ['back', 'again']),
    'trouble-match': trouble('match', ['back', 'again', 'usual']),
    'trouble-nocode': trouble('nocode', ['back', 'join', 'host']),
    'trouble-full': trouble('full', ['back', 'host', 'join']),
    'trouble-other': trouble('other', ['back', 'again'], { text: 'The matchmaker is not answering. It may be asleep.' }),
  });
  return all;
}

function page() {
  const tag = (f) => '<script src="/' + f + '"></script>';
  return `<!DOCTYPE html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Play Live screens</title>
<style>html,body{margin:0;background:#000;overflow:hidden;font:14px Arial;color:#fff}canvas{display:block;margin:auto}
  #said{position:fixed;left:4px;bottom:2px;opacity:.6;font:11px Consolas,monospace}a{color:#19e6ff;display:inline-block;width:240px;padding:6px}</style>
<canvas id="game" width="1280" height="720"></canvas>
<div id="said"></div>
<script>window.onerror = (m, f, l) => (document.getElementById('said').textContent += m + ' ' + f + ':' + l + ' ');</script>
${scripts().filter((f) => f !== 'js/touch.js').map(tag).join('\n')}
<script>
  const FS = window.FS;
  FS.App = FS.App || {};
  const V = FS.LiveView;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const IDLE = { up: false, down: false, left: false, right: false, ok: false, back: false };
  function fit() {
    const k = Math.min(innerWidth / 1280, innerHeight / 720);
    canvas.style.width = 1280 * k + 'px';
    canvas.style.height = 720 * k + 'px';
  }
  const step = (sec) => { for (let i = 0; i < sec * 60; i++) V.step(IDLE, 1 / 60); };
  V.on = (a) => (document.getElementById('said').textContent = JSON.stringify(a));
  let still = false;
  addEventListener('resize', () => { fit(); if (still) V.draw(ctx); });
  // Shows one, from the answers of /cases.json. For the pictures: show(name, { t, keys, taps }).
  function show(screen, vm, o) {
    fit();
    V.open(screen, vm);
    if (!o) return;
    still = true;
    step(o.t);
    if (o.keys) V.step(Object.assign({}, IDLE, { right: true }), 1 / 60);
    for (const id of o.taps || []) {
      const b = V.items().find((i) => i.id === id);
      V.tap(b.x + b.w / 2, b.y + b.h / 2);
      step(1);
    }
    V.draw(ctx);
  }
  function live() {
    const at = (e) => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 1280, ((e.clientY - r.top) / r.height) * 720];
    };
    canvas.addEventListener('pointerdown', (e) => V.tap(...at(e)));
    canvas.addEventListener('click', (e) => V.click(...at(e)));
    addEventListener('keydown', (e) => {
      const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'back' }[e.key];
      if (!k) return;
      e.preventDefault();
      V.step(Object.assign({}, IDLE, { [k]: true }), 1 / 60);
    });
    let last = 0;
    const frame = (now) => {
      V.step(IDLE, Math.min(0.05, (now - last) / 1000 || 0));
      last = now;
      V.draw(ctx);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  const q = new URLSearchParams(location.search);
  window.ready = fetch('/cases.json').then((r) => r.json()).then((all) => {
    window.all = all;
    window.show = show;
    const name = q.get('case');
    if (name) {
      const t = q.get('t');
      show(all[name][0], all[name][1], t ? { t: +t, keys: q.get('keys'), taps: (q.get('taps') || '').split(',').filter(Boolean) } : null);
      if (!t) live();
    } else if (!q.has('shots')) {
      canvas.remove();
      document.body.style.overflow = 'auto';
      document.body.innerHTML = Object.keys(all).map((c) => '<a href="?case=' + c + '">' + c + '</a>').join('');
    }
  });
</script>
`;
}

// The view models, made once in a headless game.
let made = null;
function json() {
  if (made) return made;
  const game = require('./headless.js')({ scripts: scripts() });
  const all = cases(game.FS);
  const out = {};
  for (const name of Object.keys(all)) out[name] = all[name]();
  return (made = JSON.stringify(out));
}

function serve(port) {
  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    const say = (type, body) => {
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    };
    if (url === '/') return say(TYPES['.html'], page());
    if (url === '/cases.json') return say('application/json', json());
    const file = path.join(root, path.normalize(decodeURIComponent(url)));
    // Scripts only, and no sw.js: a kept copy of the game would hide what was just edited.
    if (!file.startsWith(root + path.sep) || path.extname(file) !== '.js' || path.basename(file) === 'sw.js') return res.writeHead(404).end();
    fs.readFile(file, (err, data) => (err ? res.writeHead(404).end() : say(TYPES['.js'], data)));
  });
  return new Promise((go, no) => {
    server.once('error', no);
    server.listen(port, '127.0.0.1', () => go(server));
  });
}
module.exports = { cases, scripts, serve };

if (require.main === module) {
  const port = Number(process.argv[2]) || 8931;
  serve(port).then(() => console.log('http://127.0.0.1:' + port + '/'));
}
