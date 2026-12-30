'use strict';
// The pictures for a review, all taken from the running preview through headless Chrome.
//   node tools/comic/capture.js <folder> [stills|closeups|clips|phone|play]...   (all when none is named)
// clips and play leave numbered frames in <folder>/frames; tools/comic/movie.py makes films of them.
// Development only.
const fs = require('fs');
const path = require('path');
const { stage, wait } = require('./shot.js');

const [out, ...only] = process.argv.slice(2);
const want = (k) => !only.length || only.includes(k);
const at = (f) => path.join(out, f);
const PHONE = { w: 740, h: 340, scale: 2, phone: true };
const DESK = { w: 1280, h: 720, scale: 1.5 };

async function pump(p) { // until every frame that was asked for is there
  await p.until('!FS.Comic.set.on || !FS.Comic.Frames || !FS.Comic.Frames.stats().waiting', 20); // the old art makes none
  await wait(0.3);
}

// Four pages at a time: enough to be quick without starving any of them.
async function pool(jobs, n) {
  const left = jobs.slice();
  await Promise.all(Array.from({ length: n || 4 }, async () => {
    while (left.length) await left.shift()();
  }));
}

async function main(b) {
  const bad = [];
  const page = async (q, o) => {
    const p = await b.page(q, o);
    p.done = async () => {
      bad.push(...p.errors.map((e) => q + ': ' + e));
      await p.close();
    };
    return p;
  };
  if (want('stills')) {
    const jobs = [];
    for (const [name, size] of [['desktop', DESK], ['phone', PHONE]])
      for (const scene of ['rio', 'dribble', 'wall', 'punch'])
        for (const art of ['old', 'new']) jobs.push(async () => {
          const p = await page('?scene=' + scene + '&seed=3&nopanel&art=' + art, size);
          await wait(0.6);
          await pump(p);
          await p.shot(at(scene + '-' + name + '-' + art + '.png'));
          await p.done();
        });
    jobs.push(async () => {
    const p = await page('?scene=rio&seed=3&nopanel&kits=swap', DESK);
    await wait(0.6);
    await pump(p);
    await p.shot(at('rio-desktop-new-kitswap.png'));
    await p.done();
    });
    await pool(jobs);
  }
  if (want('closeups')) {
    for (const [who, clip, u] of [['pipoca', 'idle', 0], ['oscar', 'brace', 0], ['chipi', 'sprint', 0.02]]) {
      const p = await page('inspect?bare&stop&view=both&who=' + who + '&clip=' + clip + '&u=' + u, { w: 1100, h: 860, scale: 1.5 });
      await wait(0.5);
      await p.shot(at('closeup-' + who + '.png'));
      await p.done();
    }
  }
  if (want('clips')) {
    const jobs = [];
    for (const who of ['pipoca', 'oscar', 'chipi'])
      for (const id of ['idle', 'sprint', 'dribble', 'shoot', 'punch']) jobs.push(async () => {
        const p = await page('inspect?bare&stop&view=both&who=' + who + '&clip=' + (who === 'oscar' && id === 'idle' ? 'brace' : id), { w: 640, h: 460, scale: 1 });
        const c = await p.run('(({ secs, loop }) => ({ secs, loop }))(FS.Comic.Clips.LIST[Inspect.clip])');
        const n = Math.round(c.secs * 30 * (c.loop ? 1 : 3)); // a shot and a punch at a third of the speed
        const dir = at('frames/' + who + '-' + id);
        for (let i = 0; i < n; i++) {
          await p.run('Inspect.u = ' + (c.loop ? i / n : i / (n - 1)) + '; Inspect.frame()');
          await p.shot(path.join(dir, String(i).padStart(3, '0') + '.jpg'));
        }
        await p.done();
      });
    await pool(jobs);
  }
  if (want('phone')) {
    const p = await page('?seed=5&auto&noreplay', { w: 844, h: 390, scale: 3, phone: true });
    for (let i = 0; i < 6; i++) {
      await wait(i ? 1.7 : 5);
      await p.shot(at('phone-play-' + (i + 1) + '.png'));
    }
    await p.done();
  }
  for (const e of bad) console.log('ERROR ' + e);
  if (bad.length) process.exitCode = 1;
}
if (!out) console.log('node tools/comic/capture.js <folder> [stills|closeups|clips|phone]...');
else {
  fs.mkdirSync(out, { recursive: true });
  stage(main).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
