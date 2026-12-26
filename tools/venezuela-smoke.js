'use strict';
// The trip in a real browser, on the preview page: nothing is faked, the matches are
// played to the end by the computer on both sides, and the screens are worked with real key
// presses and real touches.
//   node tools/venezuela-smoke.js keys [folder]    three of the six routes, with ENTER only
//   node tools/venezuela-smoke.js touch [folder]   the same on a phone, with a finger, and the real match buttons
//   node tools/venezuela-smoke.js saves [folder]   homes, Rookie, a made-up captain, losing, coaching, replay, quitting
//   folder: leaves a picture of every step there. Development only.
const path = require('path');
const { browser, wait } = require('./venezuela-shot.js');

const what = process.argv[2] || 'all';
const folder = process.argv[3];
let bad = 0;
let count = 0;
const ok = (yes, name, more) => {
  count++;
  if (!yes) bad++;
  if (!yes) console.log('  FAIL ' + name + (more === undefined ? '' : ': ' + JSON.stringify(more)));
  return !!yes;
};
const H = 'window.VenezuelaHost';
const PHONE = { w: 844, h: 390, scale: 2, phone: true };

const screen = (p) => p.run(H + '.screen');
const state = (p) => p.run(`(() => { const v = ${H}.view(); const at = (e) => v.events.find((q) => q.e === e); return { stage: v.stage, at: v.at, stars: v.stars.got, status: v.status, posts: v.posts.map((q) => q.e + ':' + q.state).join(' '), open: v.events.filter((q) => q.state === 'open').map((q) => q.e).join(' '), tactic: (at('derbi').tactic || {}).id || '', coach: at('salto').coach, stickers: v.stickers.map((q) => q.id + ':' + q.state).join(' ') }; })()`);
const record = (p) => p.run(`(() => { const r = ${H}.live().view().rivalry || {}; const v = ${H}.view(); return v.rival.record; })()`);
const picture = async (p, name) => folder && p.shot(path.join(folder, name + '.png'));

// Where a button is on the page. The canvas keeps its shape inside the window.
const place = (p, id) =>
  p.run(`(() => {
    const on = ${H}.screen.startsWith('shared/') ? FS.CareerView : FS.VenezuelaView;
    const list = on.items();
    const b = ${JSON.stringify(id)} ? list.find((q) => q.id === ${JSON.stringify(id)}) : list.find((q) => q.on) || list.find((q) => q.first) || list[list.length - 1];
    if (!b) return null;
    const r = document.querySelector('canvas').getBoundingClientRect();
    return { id: b.id, x: r.left + ((b.x + b.w / 2) * r.width) / 1280, y: r.top + ((b.y + b.h / 2) * r.height) / 720, h: (b.h * r.height) / 720 };
  })()`);

// One whole trip. how: 'keys' or 'touch'. Leads on through whatever comes up, and writes down the way.
// route: the two towns to go to, in order. By finger it is the card on offer.
const TOWNS = ['cabina', 'rayo', 'viento'];
async function trip(b, query, how, name, route) {
  const p = await b.page(query, how === 'touch' ? PHONE : {});
  const way = [];
  const seen = {};
  let last = '';
  let still = 0;
  const from = await record(p);
  const end = Date.now() + 300000;
  while (Date.now() < end) {
    const at = await screen(p);
    if (at !== last) {
      way.push(at);
      still = 0;
      const n = (seen[at] = (seen[at] || 0) + 1);
      await wait(0.5);
      await picture(p, name + '-' + String(way.length).padStart(2, '0') + '-' + at.replace('/', '-'));
      if (n === 1 && at === 'match') await wait(0.6);
    } else still++;
    last = at;
    if (at === 'champion') break;
    if (at === 'match') {
      await wait(0.5);
      still = 0;
      continue;
    }
    if (still > 60) break;
    // Up to the middle card, a step to either side if we want another, and it is in hand.
    if (at === 'post' && still === 0 && how === 'keys') {
      const go = [['ArrowUp', 'ArrowLeft'], ['ArrowUp'], ['ArrowUp', 'ArrowRight']][TOWNS.indexOf(route[seen.post - 1])] || [];
      for (const k of go) {
        await p.key(k);
        await wait(0.06);
      }
    }
    if (how === 'keys') await p.key('Enter');
    else if (at === 'result') await p.touch(PHONE.w * 0.36, PHONE.h * 0.9);
    else {
      const q = await place(p, '');
      if (q) await p.touch(q.x, q.y);
    }
    await wait(0.12);
  }
  const s = await state(p);
  ok(last === 'champion', name + ' reaches the photo', { way: way.join(' > '), s });
  ok(p.errors.length === 0, name + ' has a clean console', p.errors.slice(0, 3));
  const to = await record(p);
  ok(to.w + to.l === from.w + from.l + 1, name + ' counts one derby, once', [from, to]);
  ok(s.stage === 'cleared', name + ' is won', s);
  const other = TOWNS.find((e) => !route.includes(e));
  ok(route.every((e) => s.posts.includes(e + ':picked')) && s.open === other, name + ' played two towns, and the third is open now', s);
  ok(s.tactic === other, name + ': they learnt the trick of the third', s.tactic);
  ok(way.filter((q) => q === 'match').length >= 7 && seen.post === 2 && seen.reveal === 1, name + ' plays seven matches, and is shown what the rival took', way.join(' > '));
  return { p, way, s };
}

async function keys(b) {
  const routes = [['cabina', 'rayo', 'barcelona'], ['rayo', 'viento', 'venezuela'], ['viento', 'cabina', 'colombia']];
  const got = await Promise.all(routes.map(([one, two, home]) => trip(b, '?new&auto&fast=10&home=' + home, 'keys', 'keys-' + one, [one, two])));
  got.forEach((g) => console.log('ok   by keyboard: ' + g.way.join(' > ') + '\n     ' + g.s.status + ' · ' + g.s.posts + ' · their tactic: ' + g.s.tactic));
}

async function touch(b) {
  const [g, buttons] = await Promise.all([trip(b, '?new&auto&fast=10&home=colombia', 'touch', 'touch', ['cabina', 'rayo']), hands(b)]);
  console.log('ok   by finger: ' + g.way.join(' > ') + '\n     ' + g.s.status);
  return buttons;
}

// Playing by hand: the stick, a pass and a shot do what they do in any match.
async function hands(b) {
  const p = await b.page('?match=patio', PHONE);
  ok(await p.until("FS.App.match && FS.App.match.phase === 'play'", 10), 'the match kicks off on a phone');
  const x0 = await p.run('FS.App.match.teams[0].ctrl.x');
  await p.say('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: 250 }] });
  for (let i = 1; i <= 6; i++) await p.say('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150 - i * 9, y: 250 }] });
  await wait(0.5);
  const x1 = await p.run('FS.App.match.teams[0].ctrl.x');
  await p.say('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  ok(x1 < x0 - 10, 'the stick moves your player', [x0, x1]);
  await picture(p, 'phone-patio');
  const pass = await p.run("(() => { const r = document.querySelector('#touch [data-k=pass]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()");
  // You have the ball, a free moment, and press PASS.
  await p.run("(() => { const m = FS.App.match; const q = m.players[2]; m.give(q); m.teams[0].ctrl = q; window.kick0 = m.ball.kickId; })()");
  await p.touch(pass[0], pass[1]);
  await wait(0.1);
  ok(await p.run('FS.App.match.ball.kickId > window.kick0'), 'the PASS button passes');
  ok(p.errors.length === 0, 'a clean console by hand', p.errors.slice(0, 3));
  await p.close();
}

async function saves(b) {
  const jobs = [
    // Losing the first six still leads to the final. Losing that brings the coached try, and the same prize.
    async () => {
      const p = await b.page('?new&losing');
      const before = await record(p);
      const lose = async (key, e) => {
        await p.run(H + ".go({ a: 'play', e: " + (e ? "'" + e + "'" : H + ".view().events.find((q) => q.state === 'next').e") + ' })');
        await p.until("FS.App.state === 'match' && FS.App.match.phase === 'play'", 10);
        await p.run(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: 'Bracket' }))`);
        await p.until("FS.App.state !== 'match'", 12);
        for (let i = 0; i < 40 && !['map', 'post', 'champion', 'reveal'].includes(await screen(p)); i++) {
          await p.key('Enter');
          await wait(0.15);
        }
      };
      await lose('[');
      ok((await state(p)).stage === 'post', 'losing the patio still brings the postcards', await state(p));
      await lose('[', 'rayo');
      ok((await screen(p)) === 'post' && (await state(p)).at === 2, 'one town lost, one trip left', await state(p));
      await lose('[', 'viento');
      ok((await screen(p)) === 'map' && (await state(p)).at === 3, 'two towns lost, and home', await state(p));
      await lose('[');
      ok((await screen(p)) === 'reveal' && (await state(p)).at === 4, 'the rooftop lost: the other sticker is turned over', await screen(p));
      ok((await state(p)).tactic === 'cabina', 'their tactic is the one you left', await state(p));
      await lose('[');
      ok((await state(p)).at === 5, 'losing the derby still opens Canaima', await state(p));
      await lose('[');
      ok((await state(p)).at === 6, 'and losing at the river, the falls', await state(p));
      await lose('[');
      let s = await state(p);
      ok(s.at === 6 && s.coach === true, 'losing the final: again, with help', s);
      await picture(p, 'saves-coached-map');
      await lose(']');
      s = await state(p);
      ok(s.stage === 'cleared' && (await p.run(H + '.view().trophies.length')) === 1, 'the coached win counts in full', s);
      const mid = await record(p);
      ok(mid.w + mid.l === before.w + before.l + 1, 'one derby counted', [before, mid]);
      await p.run(H + ".go({ a: 'map' })");
      await p.run(H + ".go({ a: 'play', e: 'derbi' })");
      await p.until("FS.App.state === 'match' && FS.App.match.phase === 'play'", 10);
      await p.run("window.dispatchEvent(new KeyboardEvent('keydown', { key: ']', code: 'Bracket' }))");
      await p.until("FS.App.state !== 'match'", 12);
      const after = await record(p);
      ok(after.w + after.l === mid.w + mid.l, 'a replayed derby is not counted again', [mid, after]);
      // The town that was left, after the final.
      await p.run(H + ".go({ a: 'map' })");
      await lose(']', 'cabina');
      s = await state(p);
      ok(s.at === 8 && s.stickers.includes('cabina:got') && s.stage === 'cleared' && s.tactic === 'cabina', 'the town you left, at last: eight stickers', s);
      ok(p.errors.length === 0, 'losing: a clean console', p.errors.slice(0, 3));
      await p.close();
    },
    // Walking out commits nothing.
    async () => {
      const p = await b.page('?new&home=mine&custom');
      await p.run(H + ".go({ a: 'play', e: 'patio' })");
      await p.until("FS.App.match && FS.App.match.phase === 'play'", 10);
      await p.run('FS.App.quitMatch()');
      const s = await state(p);
      ok(s.at === 0 && s.stars === 0, 'walking out leaves the patio to play', s);
      const q = await b.page('?new&at=1');
      await q.run(H + ".go({ a: 'play', e: 'cabina' })");
      ok(await q.until("FS.App.match && FS.App.match.phase === 'play' && FS.App.match.venueKey === 'mer'", 10), 'Mérida starts, on its own court');
      await q.run('FS.App.quitMatch()');
      const t = await state(q);
      ok(t.at === 1 && t.stage === 'post' && t.open === 'cabina rayo viento', 'walking out of Mérida leaves all three towns open', t);
      ok(q.errors.length === 0, 'walking out: a clean console', q.errors.slice(0, 3));
      await q.close();
      ok(p.errors.length === 0, 'a made-up home and captain: a clean console', p.errors.slice(0, 3));
      await p.close();
    },
    // A Rookie career.
    async () => {
      const p = await b.page('?rookie&at=6&home=colombia');
      ok(await p.until(H + ' && ' + H + ".screen === 'map'", 40), 'a Rookie career opens the sheet', await screen(p).catch(() => ''));
      await p.run(H + ".go({ a: 'play', e: 'salto' })");
      ok(await p.until("FS.App.match && FS.App.match.phase === 'play' && FS.App.match.ven", 10), 'the final starts under Rookie rules');
      await picture(p, 'saves-rookie-salto');
      ok(p.errors.length === 0, 'Rookie: a clean console', p.errors.slice(0, 3));
      await p.close();
    },
    // The browser's own storage is never reached, and nothing leaves this computer.
    async () => {
      const p = await b.page('?new');
      ok(await p.run('window.VenezuelaSandbox.memory && window.VenezuelaSandbox.keys().length > 0'), 'the career is in memory');
      await p.say('Page.navigate', { url: b.base + 'icons/' }).catch(() => {});
      await wait(0.5);
      await p.say('Page.navigate', { url: b.base + 'manifest.webmanifest' });
      await wait(0.5);
      const n = await p.run('window.localStorage.length').catch(() => 0);
      ok(n === 0, 'the browser kept nothing', n);
      await p.close();
    },
  ];
  await Promise.all(jobs.map((j) => j()));
  console.log('ok   losing, coaching, replay, quitting, Rookie, a made-up home, storage');
}

(async () => {
  const b = await browser();
  try {
    const all = { keys, touch, saves };
    await Promise.all(Object.keys(all).filter((k) => what === 'all' || what === k).map((k) => all[k](b)));
  } finally {
    await b.close();
  }
  console.log(bad ? bad + ' FAILED of ' + count : 'all good (' + count + ')');
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
