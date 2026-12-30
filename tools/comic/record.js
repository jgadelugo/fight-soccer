'use strict';
// Films a match that the computer plays against itself, picture by picture, so nothing is dropped
// however slow this computer is. Needs ffmpeg. Development only.
//   node tools/comic/record.js out.mp4 [--seed 5] [--secs 40] [--from 0] [--slow] [--q "art=old&generic"]
// --from: match seconds to let go by first. --slow: a quarter of the speed while one of the stars
// shoots or punches. What happened and when is written to the screen.
const { spawn } = require('child_process');
const { stage } = require('./shot.js');

const args = process.argv.slice(2);
const opt = (name, d) => (args.includes(name) ? args[args.indexOf(name) + 1] : d);
const FPS = 60;

// Runs in the page.
function film(secs, from, slow) {
  const C = window.ComicClock;
  const canvas = document.getElementById('game');
  const stars = [0, 1, 2, 3, 4, 5, 6, 7]; // the stars
  const R = (window.REC = { pics: [], log: [], done: false, n: 0 });
  const was = {};
  let t = 0;
  let ramp = 0;
  let asked = false;
  let score = '';
  C.speed = 0;
  C.after.push(() => {
    if (R.done) return;
    const m = window.FS.App.match;
    if (asked) {
      asked = false;
      const now = t.toFixed(1);
      for (const i of stars) {
        const p = m.players[i];
        if (p.state !== was[i] && (p.state === 'kick' || p.state === 'punch')) {
          R.log.push(now + ' ' + p.name + ' ' + p.state);
          if (slow) ramp = 0.45;
        }
        was[i] = p.state;
      }
      if (m.score.join('-') !== score) R.log.push(now + ' score ' + (score = m.score.join('-')));
      if (m.phase !== was.phase) R.log.push(now + ' ' + (was.phase = m.phase));
      if (t >= from) {
        R.pics.push(canvas.toDataURL('image/jpeg', 0.92).slice(23));
        if (++R.n >= secs * 60) return void (R.done = true);
      }
    }
    if (R.pics.length > 90) return; // wait until they are fetched
    const s = (ramp > 0 ? 0.25 : 1) / 60;
    ramp -= s;
    t += s;
    C.step = s * 1000;
    asked = true;
  });
}

stage(async (b) => {
  const p = await b.page('?auto&nopanel&seed=' + opt('--seed', 5) + (opt('--q') ? '&' + opt('--q') : ''), { w: 1280, h: 720, scale: 1 });
  await p.until('!FS.Comic.set.on || !FS.Comic.Frames.stats().waiting', 15);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', args[0]], { stdio: ['pipe', 'inherit', 'inherit'] });
  const end = new Promise((go) => ff.on('close', go));
  await p.run('(' + film + ')(' + [Number(opt('--secs', 40)), Number(opt('--from', 0)), args.includes('--slow')].join() + ')');
  for (let done = false; !done; ) {
    const r = JSON.parse(await p.run('JSON.stringify({ done: REC.done, pics: REC.pics.splice(0, 30) })'));
    for (const j of r.pics) if (!ff.stdin.write(Buffer.from(j, 'base64'))) await new Promise((go) => ff.stdin.once('drain', go));
    done = r.done && !r.pics.length;
    if (p.errors.length) throw new Error(p.errors[0]);
    if (!r.pics.length) await new Promise((go) => setTimeout(go, 30));
  }
  ff.stdin.end();
  const code = await end;
  console.log(args[0] + ' ' + (code ? 'ffmpeg failed' : 'ok') + '\n' + (await p.run('REC.log.join("\\n")')));
  for (const e of p.errors) console.log('ERROR ' + e);
  if (code || p.errors.length) process.exitCode = 1;
}).catch((e) => {
  console.error(e);
  process.exit(1);
});
