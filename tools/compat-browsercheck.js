'use strict';
// Saves in a real browser: headless Chrome with a new, empty profile and a port of its own,
// so no real save is ever near. Made-up devices from old versions are opened, copied, put
// back, undone, interrupted, damaged and squeezed until the browser itself has no room.
//   node tools/compat-browsercheck.js [part] [folder]
//   part: eras, copy, back, start, full, stop, tabs, demo. Left out: all of them, one after another.
//   folder: leaves a picture of every step there. Development only.
const path = require('path');
const K = require('./compatkit.js');
const { browser, wait } = require('./venezuela-shot.js');
const { serve, code } = require('./compat-preview.js');

const [, , only, folder] = process.argv;
let bad = 0;
let count = 0;
function ok(what, yes, more) {
  count++;
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 700)));
  return !!yes;
}
const text = JSON.stringify;
const ROOKIE = 'fightsoccer.career.rookie';
const lost = (a, b) => K.lost(K.ledger(a), K.ledger(b));
// What a copy brings, on top of another device: its career is the one now put aside, and in an
// album that two share, the first time either did something is the one that stays.
const brought = (a, b) => lost(a, b).filter((q) => !/aside/i.test(q) && !/^powers\.entries\..*\.(ch|foe|d|c): .* became /.test(q));
const CROWD = 'fightsoccer.preview.fill'; // what fills the browser up
const READY = "document.readyState === 'complete' && window.FS && FS.App && FS.Save && FS.App.state === 'title'";

// Everything stored at the address, but for the filling.
const stored = (p) => p.run(`Object.fromEntries(Object.keys(localStorage).filter((k) => k !== '${CROWD}').map((k) => [k, localStorage.getItem(k)]))`);
async function reload(p) {
  await p.run('window.compatOld = 1, location.reload()').catch(() => {});
  if (!(await p.until('!window.compatOld && ' + READY, 40))) throw new Error('the game did not start again');
  await wait(0.5); // the panel does not take the tap that opened it
}
// A device's storage, and the game opened on it.
async function put(p, store) {
  await p.run(`localStorage.clear(), sessionStorage.clear(), Object.entries(${text(store)}).forEach(([k, v]) => localStorage.setItem(k, v))`);
  await reload(p);
}
const shot = async (p, name) => folder && p.shot(path.join(folder, name + '.png'));
const panel = (p) => p.run("(document.querySelector('#saves') || {}).innerText || ''");
const says = (p) => p.run("(document.querySelector('#saves .msg') || {}).textContent || ''");
// A real click in the middle of a button of the panel. true when there was one.
async function press(p, words) {
  await wait(0.5);
  const at = await p.run(`(() => { const b = [...document.querySelectorAll('#saves button')].find((q) => q.textContent.trim() === ${text(words)} && !q.disabled); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  if (!at) return false;
  for (const type of ['mousePressed', 'mouseReleased']) await p.say('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
  await wait(0.2);
  return true;
}
// Presses a button after which the page starts again.
async function pressOver(p, words) {
  await p.run('window.compatOld = 1');
  if (!(await press(p, words))) return false;
  return p.until('!window.compatOld && ' + READY, 40);
}
async function open(p) {
  if (!(await p.run('FS.Save.isOpen'))) await p.key('KeyB');
  return p.until('FS.Save.isOpen', 5);
}
async function paste(p, words) {
  await open(p);
  await p.run("document.querySelector('#saves textarea').focus()");
  await p.say('Input.insertText', { text: words });
  await press(p, 'USE CODE');
}
// Undoes the last restore, answering yes when the game asks first.
async function undo(p) {
  await open(p);
  await p.run('window.compatOld = 1');
  if (!(await press(p, 'UNDO LAST RESTORE')) && !(await press(p, 'PUT THE COPY BACK'))) return false;
  if (await p.until('!window.compatOld && ' + READY, 2)) return true;
  await shot(p, 'undo-asks');
  const yes = await p.run("(document.querySelector('#saves button.yes') || {}).textContent || ''");
  return yes ? pressOver(p, yes) : false;
}

const PARTS = {
  // Every version's veteran and richest player: opened, looked at, opened again.
  async eras(p) {
    for (const name of K.names()) {
      const was = K.get(name).store;
      await put(p, was);
      const how = await p.run("['classic', 'rookie'].map((slot) => FS.Career.create({ slot }).load())");
      for (let i = 0; i < 2; i++) await reload(p);
      const gone = lost(was, await stored(p));
      const want = K.device(was);
      const same = text(how) === text(['classic', 'rookie'].map((slot) => want.open(slot).how));
      ok(name + ': opens (' + how.join(', ') + ') and keeps everything', !gone.length && same && !how.includes('broken'), { how, gone });
    }
  },
  // A copy goes over to an empty device, on top of another one, and back again.
  async copy(p) {
    const [mine, other] = [K.get('ven/veteran').store, K.get('v30/champion').store];
    await put(p, mine);
    await open(p);
    await shot(p, 'saves');
    const words = await p.run("(async () => { let got = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { got = t; } } }); window.compatCode = () => got; return ''; })()");
    ok('COPY AS CODE is there', words === '' && (await press(p, 'COPY AS CODE')));
    const copied = await p.run('window.compatCode()');
    ok('it gives a code, and says so', /^FS1\.\d+\./.test(copied) && /copied/i.test(await says(p)), await says(p));
    await put(p, {});
    await paste(p, copied);
    await shot(p, 'use-this-copy');
    ok('on an empty device it asks first', /USE THIS COPY/.test(await panel(p)));
    await press(p, 'CANCEL');
    ok('CANCEL leaves the keys on the button that asked', (await p.run('document.activeElement.textContent')) === 'USE CODE', await p.run('document.activeElement.outerHTML.slice(0, 80)'));
    await paste(p, copied);
    ok('and puts everything there', await pressOver(p, 'USE IT'));
    const there = await stored(p);
    ok('nothing is missing on the new device', !brought(mine, there).length, brought(mine, there));
    await shot(p, 'done');

    await put(p, mine);
    await paste(p, code('v30/champion'));
    ok('another copy on top', await pressOver(p, 'USE IT'));
    ok('what the copy has is here', !lost(other, await stored(p)).length, lost(other, await stored(p)));
    ok('UNDO is offered', /UNDO LAST RESTORE/.test(await panel(p)));
    ok('and works', await undo(p));
    ok('everything from before is back', !lost(mine, await stored(p)).length, lost(mine, await stored(p)));
    await shot(p, 'undone');
    await reload(p);
    ok('still after a reload', !lost(mine, await stored(p)).length);
    ok('an undo can be undone', await undo(p));
    ok('and the copy is here again', !lost(other, await stored(p)).length, lost(other, await stored(p)));
    ok('and back once more', (await undo(p)) && !lost(mine, await stored(p)).length);

    const still = text(await stored(p));
    for (const [what, words] of [['half a code', copied.slice(0, 900)], ['no code', 'hello'], ['a broken code', copied.slice(0, 40) + '????' + copied.slice(44)]]) {
      await reload(p);
      await paste(p, words);
      ok(what + ' says what is wrong: ' + (await says(p)), (await says(p)).length > 10 && !/USE THIS COPY/.test(await panel(p)));
      ok('and changes nothing', text(await stored(p)) === still);
    }
    await shot(p, 'bad-code');
  },
  // The Rookie career that a new one replaced.
  async back(p) {
    const was = K.get('w1/both').store;
    const keys = await p.run('({ now: FS.CareerSave.ROOKIE, before: FS.CareerSave.ASIDE })');
    const id = (s, k) => JSON.parse(s[k]).id;
    await put(p, was);
    await open(p);
    await shot(p, 'replaced');
    ok('SAVES shows the replaced career', /Kept from before/.test(await panel(p)));
    ok('BRING IT BACK works', await pressOver(p, 'BRING IT BACK'));
    const now = await stored(p);
    ok('the two changed places', id(now, keys.now) === id(was, keys.before) && id(now, keys.before) === id(was, keys.now));
    ok('nothing got lost', !lost(was, now).filter((q) => !/aside|rookie/i.test(q)).length, lost(was, now));
    await open(p);
    ok('and back again', (await pressOver(p, 'BRING IT BACK')) && id(await stored(p), keys.now) === id(was, keys.now) && !lost(was, await stored(p)).length);
  },
  // A new career over a played one, twice: what goes for good is said, on a phone too.
  async start(p, b) {
    const was = K.get('w1/both').store;
    await put(p, was);
    const aside = JSON.parse(was[ROOKIE + '.before']).id;
    ok('the career that would go for good is named', /^the .+ Rookie career \(captain level \d+\)$/.test(await p.run('FS.Save.doomed(localStorage)')), await p.run('FS.Save.doomed(localStorage)'));
    const q = await b.page('', { w: 844, h: 390, scale: 2, phone: true });
    await q.until(READY, 40);
    const extra = "{ origins: FS.compatC.origins(), friends: FS.compatC.friends(), broken: false, replace: 'your Portugal Rookie career, captain level 5', classic: 'ok', gone: FS.Save.doomed(localStorage) }";
    await q.run(`(FS.compatC = FS.Career.create({ slot: 'rookie' })).load(), Object.assign(FS.App, { state: 'career', t: 0 }), FS.CareerView.open('origin', FS.compatC.view(), ${extra}), 1`);
    await wait(1);
    await shot(q, 'start-phone');
    await q.touch(125, 120);
    await wait(0.7);
    await q.touch(300, 200);
    await wait(1);
    await shot(q, 'start-phone-sure');
    ok('the screens draw on a phone', !q.errors.length, q.errors);
    await q.close();
    // Starting for real, through the engine the screen uses.
    const go = () => p.run("(() => { const c = FS.Career.create({ slot: 'rookie' }); c.load(); return c.start('brazil'); })()");
    ok('a new career starts', await go());
    const one = await stored(p);
    ok('the one that was played is kept', JSON.parse(one[ROOKIE + '.before']).id === JSON.parse(was[ROOKIE]).id && aside !== JSON.parse(was[ROOKIE]).id);
    for (let i = 0; i < 3; i++) await go();
    ok('and still is after three more starts', JSON.parse((await stored(p))[ROOKIE + '.before']).id === JSON.parse(was[ROOKIE]).id);
    ok('the Classic career was never touched', (await stored(p))['fightsoccer.career.v2'] === was['fightsoccer.career.v2']);
    await reload(p);
    await open(p);
    ok('SAVES brings it back', await pressOver(p, 'BRING IT BACK'));
    ok('as it was', JSON.parse((await stored(p))[ROOKIE]).id === JSON.parse(was[ROOKIE]).id && !lost(was, await stored(p)).filter((x) => !/aside/i.test(x)).length, lost(was, await stored(p)));
  },
  // The browser's own limit, not a pretend one.
  async full(p) {
    const was = K.get('w3b/rio').store;
    await put(p, was);
    await p.run(`(() => { let t = 'x'.repeat(65536), kept = ''; while (t.length >= 32) { try { localStorage.setItem('${CROWD}', kept + t); kept += t; } catch (e) { t = t.slice(0, t.length >> 1); } } return kept.length; })()`);
    const before = await stored(p);
    await paste(p, code('ven/veteran'));
    await press(p, 'USE IT');
    await wait(0.5);
    await shot(p, 'no-room');
    ok('with no room left it says so: ' + (await says(p)), /store|room|full/i.test(await says(p)));
    ok('and everything is as it was', text(await stored(p)) === text(before), lost(before, await stored(p)));
    // The career goes on in memory, says it is not kept, and is kept once there is room.
    const r = await p.run(`(() => { const c = FS.Career.create({ slot: 'rookie' }); c.load(); const q = c.begin(); const done = q && c.finish({ attempt: q.attempt, score: [3, 1], pens: null, winner: 0 }); return { begun: !!q, done: !!done, kept: JSON.parse(localStorage.getItem(FS.CareerSave.ROOKIE)).rev, unsaved: !!c.unsaved() }; })()`);
    ok('a match played with no room left does no harm', r.begun && r.done && !lost(before, await stored(p)).length, r);
    ok('and the career knows it is not kept, or it is', r.unsaved || r.kept > JSON.parse(before[ROOKIE]).rev, r);
    await p.run(`localStorage.removeItem('${CROWD}')`);
    await reload(p);
    ok('with room again the copy goes in', (await paste(p, code('ven/veteran')), await pressOver(p, 'USE IT')) && !brought(K.get('ven/veteran').store, await stored(p)).length, brought(K.get('ven/veteran').store, await stored(p)));
  },
  // The page dies in the middle of a restore, after every single write.
  async stop(p) {
    const [mine, other] = [K.get('crew/both').store, K.get('ven/veteran').store];
    const words = code('ven/veteran');
    let i = 0;
    for (let died = true; died && i < 40; i++) {
      await put(p, mine);
      died = await p.run(`(() => {
        let left = ${i}, dead = false;
        for (const name of ['setItem', 'removeItem']) {
          const real = Storage.prototype[name];
          // After its last write a dead page does nothing at all, not even tidy up.
          Storage.prototype[name] = function (...a) { if (left-- <= 0) { dead = true; for (const n of ['setItem', 'removeItem']) Storage.prototype[n] = () => {}; throw new Error('gone'); } return real.apply(this, a); };
        }
        try { FS.Save.restore(localStorage, FS.Save.fromText(${text(words)}).data); } catch (e) { dead = true; }
        return dead;
      })()`);
      await reload(p);
      const now = await stored(p);
      if (!lost(mine, now).length || !brought(other, now).length) {
        ok('stopped after ' + i + ' writes: ' + (died ? 'nothing is missing' : 'it was done'), true);
        continue;
      }
      const back = await undo(p);
      const gone = brought(mine, await stored(p));
      ok('stopped after ' + i + ' writes: UNDO brings it all back', back && !gone.length, { back, gone });
    }
    ok('a whole restore was reached', i > 2 && i < 40, i);
  },
  // Two tabs of the same browser.
  async tabs(p, b) {
    const was = K.get('w3b/rio').store;
    await put(p, was);
    const q = await b.page('');
    await q.until(READY, 40);
    const play = (win) => `(() => { const c = window.compatC; const q = c.begin(); if (!q) return null; const o = { attempt: q.attempt, score: ${win ? '[2, 0]' : '[0, 2]'}, pens: null, winner: ${win ? 0 : 1} }; window.compatO = o; return !!c.finish(o); })()`;
    for (const t of [p, q]) await t.run("(window.compatC = FS.Career.create({ slot: 'rookie' })).load()");
    ok('one tab plays a match', await p.run(play(true)));
    const mid = await stored(p);
    await q.run(play(false)).catch(() => null);
    const both = await stored(p);
    ok('the tab that was behind takes nothing away', !lost(mid, both).length, lost(mid, both));
    const twice = await p.run('JSON.stringify(window.compatC.finish(window.compatO))').catch((e) => String(e));
    ok('the same result again counts for nothing', text(K.ledger(await stored(p))) === text(K.ledger(both)), twice);
    // One tab puts a copy back while the other one still has the old career open.
    await paste(p, code('w1/champion'));
    ok('a copy goes in with another tab open', await pressOver(p, 'USE IT'));
    const id = (s) => JSON.parse(s[ROOKIE]).id;
    const now = await stored(p);
    await q.run(play(true)).catch(() => null);
    ok('the old tab does not write over it', id(await stored(p)) === id(now) && !lost(now, await stored(p)).length, lost(now, await stored(p)));
    ok('no errors in the other tab', !q.errors.length, q.errors);
    await q.close();
  },
  // The owner's demonstration does what it says.
  async demo(p, b) {
    const go = async (url, js) => {
      await p.say('Page.navigate', { url: b.base + url });
      return p.until(js, 40);
    };
    const pick = async (id) => {
      await go('try', "document.querySelector('[data-id]')");
      await p.run(`document.querySelector('[data-id="${id}"]').click()`);
      await p.until(`localStorage.getItem('fightsoccer.preview.saves') === '${id}' && !document.getElementById('now').hidden`, 20);
      await wait(1.5);
    };
    const check = async () => {
      await go('try', "document.getElementById('check')");
      await p.run("document.getElementById('check').click()");
      await p.until("document.getElementById('told').textContent", 20);
      return p.run("document.getElementById('told').textContent");
    };
    await p.run('localStorage.clear()');
    for (const id of ['old', 'back', 'undo', 'broken', 'full']) {
      await pick(id);
      await shot(p, 'demo-' + id);
      ok('demo ' + id + ': starts with nothing missing', /Nothing is missing/.test(await check()));
      ok('demo ' + id + ': the game opens on it', await go('', READY));
      await wait(0.5);
      if (id === 'undo') {
        await paste(p, code('v30/champion'));
        await pressOver(p, 'USE IT');
        ok('after the copy it lists what was replaced', /Not here now/.test(await check()));
        await go('', READY);
        await wait(0.5);
        await undo(p);
      }
      if (id === 'full') {
        await paste(p, code('ven/veteran'));
        await press(p, 'USE IT');
        ok('no room: ' + (await says(p)), (await says(p)).length > 10);
      }
      ok('demo ' + id + ': nothing is missing at the end', /Nothing is missing/.test(await check()));
    }
    await p.run("localStorage.clear(), localStorage.setItem('fightsoccer.legends', '{}')");
    await go('try', "document.readyState === 'complete'");
    ok('somebody else’s save is left alone', await p.run("!document.getElementById('doors') && !document.getElementById('taken').hidden && localStorage.length === 1"));
  },
};

(async () => {
  const names = only && only !== 'all' ? only.split(',') : Object.keys(PARTS);
  for (const name of names) {
    if (!PARTS[name]) throw new Error('no such part: ' + name);
    console.log('\n' + name);
    const b = await browser(serve);
    try {
      const p = await b.page('');
      await p.until(READY, 40);
      await PARTS[name](p, b);
      ok('no errors on the page', !p.errors.length, p.errors);
    } finally {
      await b.close();
    }
  }
  console.log('\n' + (bad ? bad + ' of ' + count + ' FAILED' : 'OK: ' + count + ' checks'));
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
