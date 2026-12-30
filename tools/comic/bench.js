'use strict';
// What eight comic players cost to draw, against the figures the game has now.
//   node tools/comic/bench.js [--json file] [--frames 240] [--stand-in]
//   node tools/comic/bench.js --match [--seed 21,5,33] [--secs 30] [--limit 48] [--stars] [--noblend] [--comic-only]
// --match: the real match instead, all eight comic (--stars: only the six with a drawing of their own),
//   on the phone setting: the same match played with
//   the original figures and with the ready-made frames, one 1/60 s step a screen frame, the whole
//   screen drawn by the processor. Misses are drawings with no frame ready (drawn live).
// The same eight players (repeats of the three, both kits) run the same course through the depth of
// the pitch and through every action, drawn four ways:
//   original  FS.Render.plain, the shapes of today
//   live      the skeleton, drawn from scratch every time
//   cold      ready-made frames, starting with none: a miss is drawn live, then made within 2 ms a frame
//   warm      ready-made frames, all prepared before the start
// raster: the canvas is kept in ordinary memory and one pixel is read back after every frame, so the
//   number is the whole work of drawing done by the processor. The honest one to compare.
// script: on an ordinary canvas inside requestAnimationFrame, only what our own code takes; the
//   browser paints it on the graphics card afterwards, which this cannot see.
// phone: 844x390 at 3 dots a pixel with the processor slowed down four times. It is still this
//   computer: a real phone has to be measured by hand. Development only.
const fs = require('fs');
const os = require('os');
const { stage } = require('./shot.js');
const { ready } = require('./framecheck.js');

const args = process.argv.slice(2);
const opt = (name, d) => (args.includes(name) ? args[args.indexOf(name) + 1] : d);
const FRAMES = Number(opt('--frames', 240));

// Runs in the page.
async function setup(w, h, dots) {
  await new Promise((go, no) => {
    const s = document.createElement('script');
    s.src = 'js/render.js';
    s.onload = go;
    s.onerror = no;
    document.head.appendChild(s);
  });
  const FS = window.FS;
  const C = FS.Comic;
  const F = C.Frames;
  const cast = window.actors();
  const KITS = ['rio', 'bue'];
  const ACTS = ['sprint', 'dribble', 'shoot', 'punch', 'idle'];
  const own = (who, id) => (who.acts && who.acts[id]) || id;
  // App.k of js/main.js: how many real pixels one of the 1280 is.
  const K = Math.max(1, Math.min(2, Math.min(w / FS.W, h / FS.H) * dots));
  const team = [];
  for (let i = 0; i < 8; i++) team.push({ a: cast[i % cast.length], kit: KITS[i % 2], i });

  // Where player i is at second t, and what he does: 1.2 seconds of each action, out of step.
  function course(q, t) {
    const x = 625 + Math.sin(t * 0.55 + q.i * 0.8) * 520;
    const y = 284 + Math.sin(t * 0.9 + q.i * 1.7) * 260;
    const w = t / 1.2 + q.i * 0.7;
    const act = ACTS[Math.floor(w) % ACTS.length];
    const f = w - Math.floor(w);
    const u = act === 'sprint' ? (t * 3.3 + q.i * 0.13) % 1 : act === 'dribble' ? (t * 2.3 + q.i * 0.13) % 1 : act === 'idle' ? (t / 2.1 + q.i * 0.13) % 1 : act === 'punch' ? Math.min(1, f * 3.3) : Math.min(1, f * 1.6);
    return { g: FS.project(x, y, 0), dir: Math.cos(t * 0.55 + q.i * 0.8) < 0 ? -1 : 1, act, u, t };
  }
  const POSE = { sprint: 'run', dribble: 'run', shoot: 'kick', punch: 'punch', idle: 'idle' };
  function scene(ctx, t, mode, W, H) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1f9d55';
    ctx.fillRect(0, 0, W, H);
    for (const q of team) {
      const c = course(q, t);
      const s = c.g.s * 1.08 * K;
      ctx.setTransform(s * c.dir, 0, 0, s, c.g.x * K, c.g.y * K);
      const who = q.a.who;
      if (mode === 'original') {
        FS.Render.plain(ctx, { look: q.a.look, kit: q.a.kits[q.kit], pose: c.act === 'shoot' && c.u < 0.5 ? 'charge' : POSE[c.act], a: c.u * 6.283, t, seed: q.i, ext: c.act === 'punch' && c.u > 0.25 && c.u < 0.7, angry: c.act === 'punch' });
        continue;
      }
      const clip = own(who, c.act);
      if (mode !== 'live' && F.draw(ctx, who, q.a.pal[q.kit], clip, c.u, { gk: false })) continue;
      C.Body.draw(ctx, C.Rig.solve(C.Clips.pose(clip, c.u, who), typeof who.build === 'string' ? C.Rig.BUILDS[who.build] : who.build), who, q.a.pal[q.kit], { lod: 0, gk: false });
    }
  }
  const sum = (a) => {
    const first = a[0];
    const s = a.slice().sort((p, q) => p - q);
    const r = (v) => +v.toFixed(3);
    return { first: r(first), median: r(s[s.length >> 1]), p95: r(s[Math.floor(s.length * 0.95)]), worst: r(s[s.length - 1]) };
  };
  function prepare(mode) {
    F.clear();
    if (mode !== 'warm') return 0;
    const t0 = performance.now();
    const k = FS.project(0, FS.PITCH.h, 0).s * 1.08 * K;
    const seen = new Set();
    const list = [];
    for (const q of team) {
      const id = q.a.who.id + q.kit;
      if (!seen.has(id)) list.push({ who: q.a.who, pal: q.a.pal[q.kit], k, clip: ACTS.map((n) => own(q.a.who, n)) });
      seen.add(id);
    }
    F.warm(list);
    while (F.waiting() && F.pump(1000));
    return performance.now() - t0;
  }
  window.bench = async (mode, n) => {
    const W = Math.round(1280 * K);
    const H = Math.round(720 * K);
    const out = { k: +K.toFixed(3), prepare: +prepare(mode).toFixed(1) };
    // raster
    const soft = document.createElement('canvas');
    soft.width = W;
    soft.height = H;
    const x = soft.getContext('2d', { willReadFrequently: true });
    // The grass alone, to take off.
    const bare = [];
    for (let f = 0; f < 30; f++) {
      const t0 = performance.now();
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = '#1f9d55';
      x.fillRect(0, 0, W, H);
      x.getImageData(0, 0, 1, 1);
      bare.push(performance.now() - t0);
    }
    out.grass = sum(bare).median;
    const cost = [];
    for (let f = 0; f < n; f++) {
      const t0 = performance.now();
      scene(x, f / 60, mode, W, H);
      x.getImageData(0, 0, 1, 1);
      if (mode === 'cold' || mode === 'warm') F.pump(2);
      cost.push(performance.now() - t0);
      if (f % 20 === 19) await new Promise((go) => setTimeout(go, 0));
    }
    out.raster = sum(cost);
    out.each = cost.map((v) => +v.toFixed(2));
    out.cache = F.stats();
    // script, on the page's own canvas
    prepare(mode);
    window.Stage.size(w, h);
    const c = window.Stage.ctx.canvas;
    c.width = W;
    c.height = H;
    const js = [];
    const gap = [];
    let last = 0;
    for (let i = 0; i < 3; i++) await new Promise((go) => requestAnimationFrame(go)); // let the preparing be over
    await new Promise((go) => {
      let f = 0;
      const step = (now) => {
        if (last) gap.push(now - last);
        last = now;
        const t0 = performance.now();
        scene(window.Stage.ctx, f / 60, mode, W, H);
        if (mode === 'cold' || mode === 'warm') F.pump(2);
        js.push(performance.now() - t0);
        if (++f < n) requestAnimationFrame(step);
        else go();
      };
      requestAnimationFrame(step);
    });
    out.script = sum(js);
    out.gap = sum(gap);
    F.clear();
    return out;
  };
  const gl = document.createElement('canvas').getContext('webgl');
  const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return { gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'none', browser: navigator.userAgent.replace(/.*(Chrome\/[\d.]+).*/, '$1'), limit: F.LIMIT };
}

const MODES = ['original', 'live', 'cold', 'warm'];
const VIEWS = [
  { name: 'desktop 1920x1080', o: { w: 1920, h: 1080 }, slow: 1 },
  { name: 'phone 844x390@3, processor / 4', o: { w: 844, h: 390, scale: 3, phone: true }, slow: 4 },
];
// ---- the real match. Runs in the page.
async function play(secs, on, limit, slow) {
  const FS = window.FS;
  const C = FS.Comic;
  const F = C.Frames;
  const Clock = window.ComicClock;
  C.set.on = on;
  if (limit) F.LIMIT = limit * 1048576;
  F.SLOW = slow; // a worker is not slowed by the browser's own setting
  F.clear();
  window.ComicHost.start(); // the same seed: the same match, from an empty store
  const ctx = document.querySelector('canvas').getContext('2d');
  const inner = FS.Render.match;
  const pumped = [];
  const pump = F.pump;
  F.pump = (ms) => {
    const t = performance.now();
    const n = pump(ms);
    if (n) pumped.push(performance.now() - t);
    return n;
  };
  const got = { draws: 0, misses: 0, stands: 0, lateDraws: 0, late: 0 };
  const draw = F.draw;
  let n = 0;
  F.draw = function () {
    const ok = draw.apply(F, arguments);
    got.draws++;
    if (!ok) got.misses++;
    if (n >= 300) {
      got.lateDraws++;
      if (!ok) got.late++;
    }
    return ok;
  };
  const cost = [];
  let blended = 0;
  let figures = 0;
  let peak = 0;
  let early = null;
  let full = null; // real seconds until nothing was waiting
  const began = performance.now();
  await new Promise((done) => {
    FS.Render.match = (x, m, o) => {
      const t = performance.now();
      inner(x, m, o);
      ctx.getImageData(0, 0, 1, 1);
      cost.push(performance.now() - t);
      blended += C.count.blended;
      figures += C.count.live + C.count.cached + C.count.old;
      const s = F.stats();
      if (s.bytes > peak) peak = s.bytes;
      if (n === 300) early = s;
      if (full === null && n && !s.waiting) full = +((performance.now() - began) / 1000).toFixed(1);
      if (++n >= secs * 60) {
        FS.Render.match = inner;
        done();
      }
    };
    Clock.speed = 0;
    Clock.after.push(() => (Clock.step = 1000 / 60));
  });
  Clock.after.length = 0;
  F.pump = pump;
  F.draw = draw;
  const sorted = (a) => a.slice().sort((p, q) => p - q);
  const at = (a, q) => (a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * q))].toFixed(2) : 0);
  const f = sorted(cost.slice(300));
  const p = sorted(pumped);
  return Object.assign(got, { median: at(f, 0.5), p95: at(f, 0.95), worst: at(f, 1), pumps: p.length, pump95: at(p, 0.95), pumpWorst: at(p, 1), full, blended, figures, peak, atFive: early, end: F.stats() });
}
// Everything in ordinary memory, so that the processor does all of the drawing, as above.
function soft() {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, o) {
    return get.call(this, kind, kind === '2d' ? Object.assign({}, o, { willReadFrequently: true }) : o);
  };
}
async function match(b) {
  const seeds = String(opt('--seed', '21,5,33')).split(',');
  const secs = Number(opt('--secs', 30));
  const limit = Number(opt('--limit', 48));
  const all = [];
  for (const seed of seeds) {
    const q = '?auto&nopanel&noreplay&speed=0&seed=' + seed + (args.includes('--stars') ? '' : '&generic') + (args.includes('--noblend') ? '&noblend' : '');
    const out = { seed };
    for (const on of args.includes('--comic-only') ? [true] : [false, true]) {
      const p = await b.page(q, VIEWS[1].o);
      await p.say('Page.addScriptToEvaluateOnNewDocument', { source: '(' + soft + ')()' });
      await p.say('Page.reload');
      await p.wait(1);
      await p.until('window.ComicHost && window.FS.App.match', 30);
      await p.say('Emulation.setCPUThrottlingRate', { rate: VIEWS[1].slow });
      out[on ? 'comic' : 'original'] = await p.run('(' + play + ')(' + [secs, on, limit, VIEWS[1].slow] + ')');
      if (p.errors.length) throw new Error(p.errors.join('\n'));
      await p.close();
    }
    all.push(out);
    const o = out.original || {};
    const c = out.comic;
    const mb = (v) => (v / 1048576).toFixed(1);
    const pct = (a, q) => ((100 * a) / Math.max(1, q)).toFixed(2) + '%';
    console.log('seed ' + seed + (args.includes('--stars') ? ', six stars' : ', all eight comic') + ', ' + secs + ' s, limit ' + limit + ' MB');
    console.log('  ms a frame, median / p95 / worst: original ' + [o.median, o.p95, o.worst].join(' / ') + ', comic ' + [c.median, c.p95, c.worst].join(' / '));
    console.log('  no frame ready after 5 s: ' + c.late + ' of ' + c.lateDraws + ' (' + pct(c.late, c.lateDraws) + '), whole match ' + c.misses + ' of ' + c.draws);
    console.log('  making: ' + c.end.made + ' frames, ' + (c.end.worker ? 'in a worker (slowed to match), ' + (c.end.msThere / Math.max(1, c.end.made)).toFixed(1) + ' ms each, worst ' + c.end.worstThere + ' ms, ' + c.full + ' s until all were there' : c.pumps + ' turns on the page, p95 ' + c.pump95 + ' worst ' + c.pumpWorst + ' ms') + (c.end.stands === undefined ? '' : ', a neighbour stood in ' + c.end.stands + ' times (' + (c.end.stands - c.atFive.stands) + ' after 5 s)'));
    console.log('  memory: ' + mb(c.peak) + ' MB at most, ' + c.end.frames + ' frames at the end, ' + c.end.evictions + ' let go');
    console.log('  drawn live to glide between actions: ' + c.blended + ' of ' + c.figures + ' figures (' + pct(c.blended, c.figures) + ')');
  }
  const file = opt('--json');
  if (file) fs.writeFileSync(file, JSON.stringify(all, null, 1) + '\n');
}

if (require.main === module && args.includes('--match')) {
  stage(match).catch((e) => {
    console.error(e);
    process.exit(1);
  });
} else if (require.main === module) {
  stage(async (b) => {
    const all = { when: new Date().toISOString(), cpu: os.cpus()[0].model.trim(), frames: FRAMES, views: [] };
    for (const v of VIEWS) {
      const p = await b.page('stage', v.o);
      all.real = await ready(p, args.includes('--stand-in'));
      const about = await p.run('(' + setup + ')(' + [v.o.w, v.o.h, v.o.scale || 1] + ')');
      await p.say('Emulation.setCPUThrottlingRate', { rate: v.slow });
      await p.run('bench("live", 30)'); // the browser learns the code first
      const view = Object.assign({ name: v.name, slow: v.slow }, about, { modes: {} });
      for (const mode of MODES) view.modes[mode] = await p.run('bench(' + JSON.stringify(mode) + ',' + FRAMES + ')');
      all.views.push(view);
      if (p.errors.length) throw new Error(p.errors.join('\n'));
      await p.close();
    }
    console.log(all.cpu + ' · ' + all.views[0].browser + ' · ' + all.views[0].gpu + (all.real ? '' : ' · STAND-IN FIGURE, NOT THE ART'));
    for (const v of all.views) {
      console.log('\n' + v.name + ', ' + v.modes.live.k + ' pixels to one of the 1280. Eight players, ' + FRAMES + ' frames, milliseconds a frame');
      console.log('            raster: first  median     p95   worst   |  script: median    p95   worst   |  screen: median   worst');
      const f = (n, w) => n.toFixed(2).padStart(w);
      for (const m of MODES) {
        const r = v.modes[m];
        console.log(m.padEnd(12) + f(r.raster.first, 13) + f(r.raster.median, 8) + f(r.raster.p95, 8) + f(r.raster.worst, 8) + '   |' + f(r.script.median, 16) + f(r.script.p95, 7) + f(r.script.worst, 8) + '   |' + f(r.gap.median, 16) + f(r.gap.worst, 8));
      }
      for (const m of ['cold', 'warm']) {
        const s = v.modes[m].cache;
        console.log(m + ': ' + s.frames + ' frames, ' + (s.peak / 1048576).toFixed(1) + ' MB at most of ' + (s.limit / 1048576).toFixed(0) + ', ' + s.hits + ' hits, ' + s.misses + ' misses, ' + s.evictions + ' let go, ' + (s.msMade / Math.max(1, s.made)).toFixed(2) + ' ms to make one (worst ' + s.worstMake.toFixed(1) + ')' + (m === 'warm' ? ', prepared in ' + v.modes[m].prepare.toFixed(0) + ' ms' : ''));
      }
      console.log('grass alone ' + v.modes.live.grass.toFixed(2) + ' ms of every raster number');
    }
    const file = opt('--json');
    if (file) fs.writeFileSync(file, JSON.stringify(all, null, 1) + '\n');
  }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
