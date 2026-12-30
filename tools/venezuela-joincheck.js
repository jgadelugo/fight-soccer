'use strict';
// Venezuela in the real game: index.html as it goes live, in a real browser, with careers
// from before Venezuela in the browser's own storage. No preview page, no sandbox; the
// browser has a profile of its own, so nobody's save is touched.
//   node tools/venezuela-joincheck.js [folder]     folder: leaves pictures there
// 1. Every script has the same version, and the family server hands all of them out.
// 2. An old Classic and an old Rookie career find it, play it by finger, and keep it over a reload.
// 3. A career that has not won Paris sees it locked.
// 4. The installed app has it with no internet.
// Development only.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { browser, wait } = require('./venezuela-shot.js');
const { load, root, CHAPTER } = require('./venezuela-load.js');
const { handler } = require('../server/http.js');

const folder = process.argv[2];
let bad = 0;
const ok = (yes, name, more) => {
  if (!yes) bad++;
  console.log((yes ? 'ok   ' : 'FAIL ') + name + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
  return !!yes;
};
const PHONE = { w: 844, h: 390, scale: 2, phone: true };

// The files as GitHub Pages hands them out: as they are, with a mark for each version.
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let down = false; // the internet is gone
function pages(port) {
  const server = http.createServer((req, res) => {
    if (down) return req.socket.destroy();
    let url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/') url = '/index.html';
    const file = path.join(root, url);
    if (!file.startsWith(root + path.sep) || !TYPE[path.extname(file)] || !fs.existsSync(file)) return res.writeHead(404).end();
    const at = fs.statSync(file);
    res.writeHead(200, { 'content-type': TYPE[path.extname(file)], etag: '"' + at.size + '-' + at.mtimeMs + '"' });
    res.end(fs.readFileSync(file));
  });
  return new Promise((go) => server.listen(port, '127.0.0.1', () => go(server)));
}

// A career that has won Paris in a game that had no Venezuela: what its storage holds.
function old(slot) {
  const mem = {};
  load({ mem, register: false }).careers().cleared({ slot, home: 'barcelona' });
  return mem;
}
// One that has only just begun.
function young() {
  const mem = {};
  const c = load({ mem, register: false }).FS.Career.create({ slot: 'classic' });
  c.load();
  c.start('barcelona');
  return mem;
}

const VIEW = "(FS.RoadChapter.on ? FS.VenezuelaView : FS.CareerView)";
const at = (p) => p.run("FS.App.state !== 'career' ? FS.App.state : (FS.RoadChapter.on ? 'ven/' + FS.VenezuelaView.screen : FS.CareerView.screen)");
async function tap(p, id) {
  const b = await p.run(`(() => {
    const list = ${VIEW}.items();
    const q = ${JSON.stringify(id)} ? list.find((i) => i.id === ${JSON.stringify(id)}) : list.find((i) => i.on) || list.find((i) => i.first) || list[list.length - 1];
    if (!q) return null;
    const r = document.querySelector('canvas').getBoundingClientRect();
    return { x: r.left + ((q.x + q.w / 2) * r.width) / 1280, y: r.top + ((q.y + q.h / 2) * r.height) / 720 };
  })()`);
  if (!b) return false;
  await p.touch(b.x, b.y);
  await wait(0.4);
  return true;
}
const put = async (p, mem) => {
  await p.run('localStorage.clear();' + Object.keys(mem).map((k) => 'localStorage.setItem(' + JSON.stringify(k) + ',' + JSON.stringify(mem[k]) + ')').join(';'));
  await again(p);
};
const again = async (p) => {
  await p.run('window.goingAway = 1');
  await p.say('Page.reload');
  await p.until("!window.goingAway && document.readyState === 'complete' && window.FS && FS.App", 30);
  await wait(0.5);
};
const saved = (p, slot) => p.run(`JSON.parse(localStorage.getItem(FS.CareerSave.keyOf('${slot}')))`);
const picture = (p, name) => folder && p.shot(path.join(folder, name + '.png'));

async function career(b, slot) {
  const mem = old(slot);
  const p = await b.page('', PHONE);
  await put(p, mem);
  const before = await saved(p, slot);
  await p.run(`FS.Road.open('${slot}')`);
  // Whatever still waits from Paris: packs and training are not what is looked at here.
  ok(before.chapters.par.cleared && !before.chapters.ven, slot + ': a save from before Venezuela');
  await wait(0.5);
  await picture(p, slot + '-1-hub');
  ok(await tap(p, 'map'), slot + ': the map opens', await at(p));
  await picture(p, slot + '-2-map');
  const list = await p.run("FS.Career.live.view().chapters.map((c) => c.n + ' ' + c.id + ' ' + c.state)");
  const want = slot === 'classic' ? ['1 rio done', '2 bue done', '3 par now', '4 ven open', '5 col locked', '6 mex locked'] : ['1 rio done', '2 bue done', '3 par now', '4 tour open', '5 ven open', '6 col locked', '7 mex locked'];
  ok(JSON.stringify(list) === JSON.stringify(want), slot + ': Caracas is open after Paris', list);
  ok(await tap(p, 'travel:ven'), slot + ': it can be tapped');
  for (let i = 0; i < 6 && !(await at(p)).startsWith('ven/'); i++) await tap(p, (await p.run("FS.CareerView.items().some((i) => i.id === 'play')")) ? 'play' : '');
  ok((await at(p)) === 'ven/map', slot + ': the sticker sheet', await at(p));
  await wait(0.6);
  await picture(p, slot + '-3-sheet');
  for (let i = 0; i < 8 && (await at(p)) !== 'match'; i++) await tap(p, '');
  ok(await p.until("FS.App.match && FS.App.match.phase === 'play'", 15), slot + ': the patio kicks off', await at(p));
  await wait(1);
  await picture(p, slot + '-4-patio');
  const m = await p.run('({ venue: FS.App.match.venueKey, kind: (FS.App.match.ven || {}).kind, painted: !!FS.App.match.paint, song: !!FS.Audio.song, career: !!FS.App.match.career })');
  ok(m.venue === 'ccs' && m.kind === 'patio' && m.painted && m.song && m.career, slot + ': on its own court, with its rules and music', m);
  await p.run('(() => { const m = FS.App.match; m.score = [2, 0]; m.fight = m.magic = m.pens = null; m.endMatch(); m.phaseT = 0.2; })()');
  ok(await p.until("FS.App.state === 'result'", 15), slot + ': full time');
  await wait(1.5);
  await picture(p, slot + '-5-full-time');
  const after = await saved(p, slot);
  ok(after.chapters.ven && after.chapters.ven.state && after.chapters.ven.state.events.patio.won === 1, slot + ': it is in the save', after.chapters.ven);
  ok(['rio', 'bue', 'par'].every((k) => JSON.stringify(after.chapters[k]) === JSON.stringify(before.chapters[k])), slot + ': the other cities are as they were');
  await again(p);
  await p.run(`FS.Road.open('${slot}')`);
  await wait(0.4);
  const now = await p.run("(() => { const v = FS.Career.live.view(); const w = FS.Career.live.own.view('ven'); return [v.chapter.id, w.at, w.stage]; })()");
  ok(JSON.stringify(now) === JSON.stringify(['ven', 1, 'post']), slot + ': there after a reload, with the postcards next', now);
  ok(p.errors.length === 0, slot + ': no errors', p.errors.slice(0, 3));
  await p.close();
}

(async () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const tags = html.match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1));
  const versions = new Set(tags.map((s) => s.split('?v=')[1]));
  ok(versions.size === 1 && !versions.has(undefined), 'one version for every script: v' + [...versions]);
  ok(CHAPTER.every((f) => tags.some((s) => s.split('?')[0] === f)), 'all eight Venezuela files are in the page');

  const b = await browser(pages);
  let c = null;
  try {
    await career(b, 'classic'); // one after the other: they share the browser's storage
    await career(b, 'rookie');

    const p = await b.page('', PHONE);
    await put(p, young());
    await p.run("FS.Road.open('classic')");
    const q = await p.run("(() => { const c = FS.Career.live; return [c.view().chapters.find((q) => q.id === 'ven').state, c.travel('ven')]; })()");
    ok(q[0] === 'locked' && !q[1], 'a career in Rio sees it locked', q);

    // The installed app: once with internet, then without.
    ok(await p.until("(async () => { for (const n of await caches.keys()) { const c = await caches.open(n); if (await c.match(location.origin + '/')) return true; } return false; })()", 40), 'the app has kept a copy');
    down = true;
    await again(p);
    const got = await p.run("[!!(window.FS && FS.App), !!(window.FS && FS.CareerChapters.get('ven')), Object.keys(FS.VENUES).length]").catch((e) => String(e));
    ok(JSON.stringify(got) === '[true,true,18]', 'with no internet the whole game opens, Venezuela too', got);
    await p.close();
    down = false;
  } finally {
    await b.close();
  }

  // The family server's own way of handing out files.
  try {
    c = await browser((port) => new Promise((go) => {
      const s = http.createServer(handler(root));
      s.listen(port, '127.0.0.1', () => go(s));
    }));
    const p = await c.page('');
    const got = await p.run("[document.body.dataset.room, !!FS.CareerChapters.get('ven'), FS.VENUE_ORDER.length]");
    ok(JSON.stringify(got) === '["1",true,3]' && !p.errors.length, 'the family server hands it all out', [got, p.errors.slice(0, 2)]);
  } finally {
    if (c) await c.close();
  }
  console.log(bad ? bad + ' FAILED' : 'Venezuela is in the game');
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
