'use strict';
// Comic players, prototype: ready-made frames. The live skeleton is the only source of a drawing:
// a frame is one sampled pose of it, drawn once into a small transparent picture and used again.
//   Frames.draw(ctx, who, pal, clip, u, o)  true when a frame was drawn. false: nothing was drawn, draw it live.
//   Frames.pump(ms)    once a drawn frame, after the picture: makes frames that were missed
//   Frames.warm(list)  [{ who, pal, clip?, face?, gk?, k }] before play: puts likely frames in the queue
// Works with contract.md of docs/art/round-3. Owner: sprites.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});

  // How finely a clip is cut. Between two cuts the planted foot goes along with the body, so a run
  // needs many: a cycle is 113 world units, and with 36 cuts the foot strays 3.1 at most (30: 3.8).
  // Everything else is cut as often as its clip says: Clips.LIST[id].frames.
  const SAMPLES = { sprint: 36, dribble: 36, jog: 30, windup: 30, punch: 22 };
  const USUAL = 12;
  // Device pixels a unit. A step is at most a quarter, and a frame is only ever made smaller: a
  // player who runs from the near line to the far one needs one or two sets, not one a row.
  const STEPS = [0.75, 1, 1.25, 1.6, 2, 2.5, 3.2, 4, 5];
  const PAD = 2; // clear pixels round a frame, so that its edge stays soft when it is scaled
  const LOOK = 1; // pixels a unit when the size of a drawing is measured

  // One player's five actions are about 100 frames and 5 to 6 MB at the size of a phone or a full HD
  // screen: eight different players fit, a very small phone gets half of them.
  const MB = 1048576;
  function room0() {
    const n = typeof navigator === 'undefined' ? {} : navigator;
    if (n.deviceMemory && n.deviceMemory <= 2) return 24 * MB;
    return (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 48 : 64) * MB;
  }
  const REST = 90; // drawn frames a picture has to go unused before another may take its place

  let frames = new Map(); // key -> frame. A Map keeps its order: the first is the one used longest ago
  let queue = new Map(); // key -> what to make. Wanted now goes before prepared
  let boxes = new Map(); // how big a drawing is, whatever its colours and size
  let cuts = {}; // clip -> the moments it is cut at
  const faces = new Map(); // the face of each of those moments
  let bytes = 0;
  let turn = 0; // drawn frames so far, counted by pump
  let spare = null; // the canvas a drawing is measured on
  const zero = () => ({ hits: 0, near: 0, misses: 0, made: 0, evictions: 0, refused: 0, peak: bytes, msMade: 0, worstMake: 0, msMeasure: 0 });
  let count = zero();

  // One small canvas a frame, kept in ordinary memory (willReadFrequently). Measured in Chrome with
  // 300 frames: on a graphics card this, bitmaps and 2048 px atlas pages draw equally fast, but 300
  // canvases on the card stall for 185 ms when first used, and wherever the page is drawn without the
  // card an atlas costs 9 ms a player against 0.03. It is also the simplest one to let go of.
  function sheet(w, h) {
    let c;
    if (typeof OffscreenCanvas !== 'undefined') c = new OffscreenCanvas(w, h);
    else {
      c = document.createElement('canvas');
      c.width = w;
      c.height = h;
    }
    return { c, ctx: c.getContext('2d', { willReadFrequently: true }) };
  }
  const free = (pic) => {
    pic.width = pic.height = 0; // Safari keeps the memory of a canvas until it is this small
  };

  // The moments a clip is cut at. A clip that ends is cut evenly, except that its marks (the
  // strike!) get a moment of their own and take the place of an even one that is almost there.
  function cut(id) {
    const L = Comic.Clips.LIST[id];
    if (!L) return null;
    const kept = cuts[id];
    if (kept && kept.of === L) return kept;
    const n = Math.max(1, Frames.SAMPLES[id] || L.frames || USUAL);
    const at = [];
    if (L.loop) for (let i = 0; i < n; i++) at.push(i / n);
    else {
      const raw = L.marks ? (Array.isArray(L.marks) ? L.marks : Object.values(L.marks)) : [];
      const marks = raw.map((m) => (m && typeof m === 'object' ? m.u : m)).filter((m) => typeof m === 'number' && m >= 0 && m <= 1);
      const near = 0.45 / Math.max(1, n - 1);
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : i / (n - 1);
        if (!marks.some((m) => Math.abs(m - u) < near)) at.push(u);
      }
      for (const m of marks) if (!at.includes(m)) at.push(m);
      at.sort((a, b) => a - b);
    }
    return (cuts[id] = { of: L, loop: !!L.loop, at });
  }
  // Which of them is nearest to u.
  function pick(c, u) {
    const at = c.at;
    if (c.loop) return Math.round((u - Math.floor(u)) * at.length) % at.length;
    let lo = 0;
    let hi = at.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (at[mid] <= u) lo = mid;
      else hi = mid;
    }
    return u - at[lo] <= at[hi] - u ? lo : hi;
  }

  function step(k) {
    for (let i = 0; i < STEPS.length; i++) if (STEPS[i] >= k * 0.995) return i;
    return -1; // a close-up: draw it live
  }
  // The face a clip has by itself at one of its moments.
  function ownFace(who, clip, i, u) {
    const k = who.id + '|' + clip + '|' + i;
    let f = faces.get(k);
    if (f === undefined) faces.set(k, (f = Comic.Clips.pose(clip, u, who).face || 'set'));
    return f;
  }
  const lodFor = (o, i) => (o.lod === undefined ? (STEPS[i] < 2.2 ? 0 : 1) : o.lod);

  const person = (who) => who.id + '/' + (typeof who.build === 'string' ? who.build : who.build.id) + '/' + (who.size || 1);
  const shape = (who, clip, i, face, gk, lod) => Frames.REV + '|' + person(who) + '|' + clip + '|' + i + '|' + face + '|' + (gk ? 1 : 0) + '|' + lod;

  function build(who) {
    return typeof who.build === 'string' ? Comic.Rig.BUILDS[who.build] : who.build;
  }
  function paint(ctx, q) {
    let pose = Comic.Clips.pose(q.clip, q.u, q.who);
    if (q.face && pose.face !== q.face) pose = Object.assign({}, pose, { face: q.face });
    Comic.Body.draw(ctx, Comic.Rig.solve(pose, build(q.who)), q.who, q.pal, { lod: q.lod, gk: q.gk });
  }

  // How far one drawing reaches, in units. Seen once, at a small size: a kit does not change it.
  // Body.box is where to look first. A drawing that touches the edge of that is looked at again with
  // more room, so a new clip that reaches further than anybody thought is not cut off.
  function reach(q) {
    const kept = boxes.get(q.shape);
    if (kept) return kept;
    const t0 = FS.now();
    const B = Comic.Body.box(q.who);
    let box = null;
    for (let more = 0; !box; more += 40) box = look(q, B.x - more, B.y - more, B.w + 2 * more, B.h + 2 * more, more >= 120);
    boxes.set(q.shape, box);
    count.msMeasure += FS.now() - t0;
    return box;
  }
  function look(q, bx, by, bw, bh, last) {
    const w = Math.ceil(bw * LOOK);
    const h = Math.ceil(bh * LOOK);
    if (!spare || spare.c.width < w || spare.c.height < h) {
      const old = spare ? spare.c : { width: 0, height: 0 };
      const next = sheet(Math.max(w, old.width), Math.max(h, old.height));
      if (spare) free(old);
      spare = next;
    }
    const x = spare.ctx;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, spare.c.width, spare.c.height);
    x.setTransform(LOOK, 0, 0, LOOK, -bx * LOOK, -by * LOOK);
    x.save();
    paint(x, q);
    x.restore();
    const d = x.getImageData(0, 0, w, h).data;
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let j = 0, p = 3; j < h; j++) {
      for (let i = 0; i < w; i++, p += 4) {
        if (!d[p]) continue;
        if (i < x0) x0 = i;
        if (i > x1) x1 = i;
        if (j < y0) y0 = j;
        if (j > y1) y1 = j;
      }
    }
    if (x1 < 0) x0 = y0 = x1 = y1 = 0;
    else if (!last && (x0 === 0 || y0 === 0 || x1 === w - 1 || y1 === h - 1)) return null;
    const m = 0.5; // half a pixel of ink can be too thin to see at this size
    return { x: x0 / LOOK + bx - m, y: y0 / LOOK + by - m, w: (x1 - x0 + 1) / LOOK + 2 * m, h: (y1 - y0 + 1) / LOOK + 2 * m };
  }

  function drop(key, f) {
    frames.delete(key);
    bytes -= f.bytes;
    free(f.pic);
  }
  // Room for more: what was used longest ago goes first, but not what was on the screen a moment ago.
  // Without that rest a full cache would throw out each step of a run just before it comes round
  // again, and making pictures all the time costs more than drawing live. A frame that is only
  // prepared pushes nothing out.
  function room(more, now) {
    if (!now) return bytes + more <= Frames.LIMIT;
    for (const [key, f] of frames) {
      if (bytes + more <= Frames.LIMIT) return true;
      if (f.turn >= turn - Frames.REST) return false;
      drop(key, f);
      count.evictions++;
    }
    return bytes + more <= Frames.LIMIT;
  }

  // Where the feet are in the picture, and how big it is. The pivot falls on a whole pixel, the same
  // in every frame: a planted sole cannot shiver.
  function plan(q) {
    const r = reach(q);
    const k = q.k;
    const ox = Math.ceil(-r.x * k) + PAD;
    const oy = Math.ceil(-r.y * k) + PAD;
    return { k, ox, oy, w: Math.max(1, ox + Math.ceil((r.x + r.w) * k) + PAD), h: Math.max(1, oy + Math.ceil((r.y + r.h) * k) + PAD) };
  }
  function render(q, f) {
    const s = sheet(f.w, f.h);
    s.ctx.setTransform(f.k, 0, 0, f.k, f.ox, f.oy);
    paint(s.ctx, q);
    s.ctx.getImageData(0, 0, 1, 1); // browsers put the painting off until it is needed: that would be in the middle of play
    return Object.assign(f, { pic: s.c, clip: q.clip, i: q.i, u: q.u, who: q.who.id });
  }
  function make(q) {
    const t0 = FS.now();
    const f = plan(q);
    f.bytes = f.w * f.h * 4;
    if (!room(f.bytes, q.now)) {
      count.refused++;
      return null;
    }
    render(q, f);
    f.team = q.pal.key;
    f.turn = turn - Frames.REST - 1;
    frames.set(q.key, f);
    bytes += f.bytes;
    const ms = FS.now() - t0;
    count.made++;
    count.msMade += ms;
    if (ms > count.worstMake) count.worstMake = ms;
    if (bytes > count.peak) count.peak = bytes;
    return f;
  }

  function ask(who, pal, clip, i, u, o, at) {
    const face = o.face && o.face !== ownFace(who, clip, i, u) ? o.face : ''; // asked for by name or not, it is one picture
    const lod = lodFor(o, at);
    const art = shape(who, clip, i, face, o.gk, lod);
    return { key: art + '|' + pal.key + '|' + at, shape: art, who, pal, clip, i, u, face, gk: !!o.gk, lod, k: STEPS[at], at };
  }

  // Is this clip the one he uses for its action? Oscar braces where others idle.
  function does(who, id) {
    const action = Comic.Clips.LIST[id].action || id;
    const own = who.acts && who.acts[action];
    return own ? own === id : action === id || !Comic.Clips.LIST[action];
  }

  const Frames = (Comic.Frames = {
    REV: 1, // the art's edition: Frames.clear() raises it
    SAMPLES,
    STEPS,
    LIMIT: room0(),
    REST,
    on: true,

    // o: { face, gk, lod, live }. live: something about him changes all the time (a swelling mane),
    // so there is nothing to keep. The transform of ctx mirrors, scales and lifts; nothing here does.
    draw(ctx, who, pal, clip, u, o) {
      o = o || {};
      if (!Frames.on || o.live || !Comic.Clips || !Comic.Body) return false;
      const c = cut(clip);
      if (!c || !Number.isFinite(u)) return false;
      const t = ctx.getTransform();
      const at = step(Math.hypot(t.a, t.b));
      if (at < 0) return false;
      const i = pick(c, u);
      const q = ask(who, pal, clip, i, c.at[i], o, at);
      let key = q.key;
      let f = frames.get(key);
      if (!f) {
        // The next size up will do, and no second set is made for the far side of the pitch.
        for (let j = at + 1; j < STEPS.length && j <= at + 2 && !f; j++) {
          if (lodFor(o, j) !== q.lod) break;
          key = q.shape + '|' + pal.key + '|' + j;
          f = frames.get(key);
        }
        if (f) count.near++;
      }
      if (!f) {
        count.misses++;
        const had = queue.get(q.key);
        if (!had || !had.now) {
          queue.delete(q.key);
          q.now = true;
          queue.set(q.key, q);
        }
        return false;
      }
      count.hits++;
      if (f.turn !== turn) {
        f.turn = turn;
        frames.delete(key); // to the back of the row
        frames.set(key, f);
      }
      ctx.drawImage(f.pic, -f.ox / f.k, -f.oy / f.k, f.w / f.k, f.h / f.k);
      return true;
    },

    // Makes waiting frames for about ms milliseconds, what was missed on the screen first. At least
    // one a call, so that a slow phone gets there too; 0 or less makes none.
    pump(ms) {
      turn++;
      if (!(ms > 0) || !queue.size) return 0;
      const end = FS.now() + ms;
      let n = 0;
      for (const now of [true, false]) {
        for (const [key, q] of queue) {
          if (!!q.now !== now) continue;
          queue.delete(key);
          if (!frames.has(key)) {
            if (!make(q) && !now) {
              queue.clear(); // full: preparing more would only push out what is in use
              return n;
            }
            n++;
          }
          if (FS.now() >= end) return n;
        }
      }
      return n;
    },

    // No clip: every clip there is, except the ones he has under another name. k: device pixels a
    // unit where he is drawn biggest.
    warm(list) {
      let n = 0;
      for (const w of list) {
        const at = step(w.k || 1.6);
        if (at < 0) continue;
        const all = w.clip ? [].concat(w.clip) : Object.keys(Comic.Clips.LIST);
        for (const id of all) {
          const c = cut(id);
          if (!c || (!w.clip && !does(w.who, id))) continue;
          c.at.forEach((u, i) => {
            const q = ask(w.who, w.pal, id, i, u, w, at);
            if (frames.has(q.key) || queue.has(q.key)) return;
            queue.set(q.key, q);
            n++;
          });
        }
      }
      return n;
    },
    // Only these palettes play on (pal.key): the rest is let go.
    keep(keys) {
      const on = new Set(keys);
      for (const [key, f] of frames) if (!on.has(f.team)) drop(key, f);
      for (const [key, q] of queue) if (!on.has(q.pal.key)) queue.delete(key);
    },
    // Everything goes: the art has changed, or the match is over.
    clear() {
      for (const f of frames.values()) free(f.pic);
      frames = new Map();
      queue = new Map();
      boxes = new Map();
      cuts = {};
      faces.clear();
      bytes = 0;
      if (spare) free(spare.c);
      spare = null;
      Frames.REV++;
      count = zero();
    },
    waiting: () => queue.size,
    stats: () => Object.assign({ frames: frames.size, bytes, waiting: queue.size, limit: Frames.LIMIT }, count, { msMade: +count.msMade.toFixed(2), worstMake: +count.worstMake.toFixed(2), msMeasure: +count.msMeasure.toFixed(2) }),

    // For the inspector, the sheets and the checks: one frame as it is kept, made now.
    // { pic, w, h, ox, oy, k, u, i }: ox, oy is where his feet are.
    one(who, pal, clip, i, o) {
      o = o || {};
      const c = cut(clip);
      const at = o.at === undefined ? step(o.k || 1.6) : o.at;
      const q = ask(who, pal, clip, i, c.at[i], o, at);
      q.now = true;
      return frames.get(q.key) || make(q);
    },
    // The same at any size (o.k pixels a unit) and not kept: whoever asks has it, for a sheet.
    loose(who, pal, clip, i, o) {
      const q = ask(who, pal, clip, i, cut(clip).at[i], Object.assign({ lod: o.k < 2.2 ? 0 : 1 }, o), 0);
      q.k = o.k;
      return render(q, plan(q));
    },
    cuts: (clip) => cut(clip).at.slice(),
    nearest: (clip, u) => pick(cut(clip), u),
  });
})();
