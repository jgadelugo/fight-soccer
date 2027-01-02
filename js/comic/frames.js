'use strict';
// Comic players, prototype: ready-made frames. The live skeleton is the only source of a drawing:
// a frame is one sampled pose of it, drawn once, packed small and used again.
//   Frames.draw(ctx, who, pal, clip, u, o)  true when a frame was drawn. false: nothing was drawn, draw it live.
//   Frames.pump(ms)    once a drawn frame, after the picture: makes frames that are waiting
//   Frames.warm(list)  [{ who, pal, clip?, face?, gk?, k }] before play: puts likely frames in the queue
//   Frames.quit()      the graphics are turned off: nothing is kept, and the worker ends
// Eight players have some two thousand frames: as canvases over 100 MB, far more than a phone gives a
// page. So every frame is kept packed (a seventh of the size) and only the ones on the
// screen a moment ago are unpacked into canvases, which takes a fraction of a millisecond.
// Drawing one takes 6 ms on a slow processor, too long to fit beside a match two thousand times. After
// Frames.offThread() this same file runs a second time, in a worker, and draws and packs them there:
// another processor does the work and the screen never waits. Without a worker it is done here.
// Works with contract.md of docs/art/round-3. Owner: sprites.
(function () {
  const inWorker = typeof document === 'undefined' && typeof importScripts === 'function';
  if (inWorker) self.window = self;
  const FS = (window.FS = window.FS || {});
  if (inWorker) FS.now = () => performance.now();
  const HERE = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : '';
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

  // Eight players at the size of a phone, everything prepared, are about 25 MB.
  const MB = 1048576;
  function room0() {
    const n = typeof navigator === 'undefined' ? {} : navigator;
    if (n.deviceMemory && n.deviceMemory <= 2) return 24 * MB;
    return (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 40 : 64) * MB;
  }
  const PICS = 6 * MB; // of that, unpacked canvases: some 80 at the size of a phone
  const REST = 90; // drawn frames a picture has to go unused before another may take its place
  const ENTRY = 24; // bytes a colour costs in the table that finds it again, roughly

  let frames = new Map(); // key -> packed frame. A Map keeps its order: the first is the one used longest ago
  let pics = new Map(); // key -> unpacked frame on a canvas, the same order
  let books = new Map(); // pal.key -> the colours his packed frames are written in
  let queue = new Map(); // key -> what to make. Wanted now goes before prepared
  let local = new Map(); // the same, for what could not be sent to the worker: made here
  let drawn = null; // drawn and not packed yet: a frame is made in two turns
  let warmed = new Map(); // pal.key -> the size he was prepared at
  let cuts = {}; // clip -> the moments it is cut at
  const faces = new Map(); // the face of each of those moments
  let packed = 0; // bytes of the packed frames and their colour tables
  let shown = 0; // bytes of the canvases
  let turn = 0; // drawn frames so far, counted by pump
  let pad = null; // the canvas frames are drawn on
  const age = () => (FS.Stills ? FS.Stills.age : 0); // goes up when canvases may have been emptied. Not in the worker
  let words = new Uint32Array(1 << 16); // one unpacked picture, on its way to a canvas
  const zero = () => ({ hits: 0, near: 0, stands: 0, misses: 0, made: 0, unpacked: 0, evictions: 0, refused: 0, peak: packed + shown, msMade: 0, worstMake: 0, msUnpack: 0, msThere: 0, worstThere: 0 });
  let count = zero();
  const total = () => packed + shown;

  // One small canvas an unpacked frame, kept in ordinary memory (willReadFrequently). Measured in
  // Chrome with 300 frames: on a graphics card this, bitmaps and 2048 px atlas pages draw equally
  // fast, but canvases on the card stall when first used, and wherever the page is drawn without the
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
    let marked = [];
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
      marked = marks;
      at.sort((a, b) => a - b);
    }
    return (cuts[id] = { of: L, loop: !!L.loop, at, marks: new Set(marked) });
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

  // ---- packing
  // Flat drawings repeat themselves. A frame is a row of 16 bit words: below 32768, the next pixel is
  // that colour of the book; above, so many pixels are the same as the ones to the left, above, above
  // left or above right. Packing loses nothing. Before it, each of red, green, blue and alpha is
  // rounded to every fourth step, which no eye can see: soft edges then use 4,000 colours a player
  // instead of 30,000, and the books that list them stay small.
  const ROUND = new Uint8Array(256).map((v, c) => Math.min(255, (c + 2) & ~3));
  const COPY = 0x8000;
  const LONG = 0x1fff;
  let out = new Uint16Array(1 << 16);
  // A book belongs to the frames written in it (refs: how many) and is paid for while there are any.
  // paid: what of it is in the sum. t: whose it is, when the worker writes it.
  function newBook() {
    return { list: new Uint32Array(1024), index: new Map(), used: 0, refs: 0, paid: 0, key: '', t: null };
  }
  function ink(book, v) {
    let n = book.index.get(v);
    if (n === undefined) {
      n = book.used;
      if (n >= COPY) return -1;
      if (n >= book.list.length) {
        const more = new Uint32Array(n * 2);
        more.set(book.list);
        book.list = more;
      }
      book.list[n] = v;
      book.index.set(v, n);
      book.used++;
    }
    return n;
  }
  const weigh = (book) => book.list.byteLength + book.used * ENTRY;
  // The sum follows the book: call it whenever one has grown, or is let go.
  function pay(book, gone) {
    const now = gone ? 0 : weigh(book);
    packed += now - book.paid;
    book.paid = now;
  }
  function letGo(book) {
    book.refs--;
    if (book.t) return tidy(book.t);
    if (book.refs > 0) return;
    pay(book, true);
    if (books.get(book.key) === book) books.delete(book.key);
  }
  // null when the book has no room for his colours.
  function encode(px, w, book) {
    const n = px.length;
    if (out.length < n) out = new Uint16Array(n);
    const d1 = w + 1;
    const d2 = w - 1;
    let m = 0;
    for (let i = 0; i < n; ) {
      const v = px[i];
      let best = 0;
      let way = 0;
      const max = Math.min(LONG, n - i);
      if (i >= 1 && px[i - 1] === v) {
        let l = 1;
        while (l < max && px[i + l - 1] === px[i + l]) l++;
        best = l;
      }
      if (i >= w && px[i - w] === v) {
        let l = 1;
        while (l < max && px[i + l - w] === px[i + l]) l++;
        if (l > best) (best = l), (way = 1);
      }
      if (i >= d1 && px[i - d1] === v) {
        let l = 1;
        while (l < max && px[i + l - d1] === px[i + l]) l++;
        if (l > best) (best = l), (way = 2);
      }
      if (d2 > 0 && i >= d2 && px[i - d2] === v) {
        let l = 1;
        while (l < max && px[i + l - d2] === px[i + l]) l++;
        if (l > best) (best = l), (way = 3);
      }
      if (best) {
        out[m++] = COPY | (way << 13) | best;
        i += best;
      } else {
        const c = ink(book, v);
        if (c < 0) return null;
        out[m++] = c;
        i++;
      }
    }
    return out.slice(0, m);
  }
  function decode(f, to) {
    const src = f.data;
    const list = f.book.list;
    const w = f.w;
    const far = [1, w, w + 1, w - 1];
    let i = 0;
    for (let s = 0; s < src.length; s++) {
      const t = src[s];
      if (t < COPY) {
        to[i++] = list[t];
        continue;
      }
      const len = t & LONG;
      const d = far[(t >> 13) & 3];
      if (len > 24 && d === 1) to.fill(to[i - 1], i, i + len);
      else if (len > 24 && d >= len) to.copyWithin(i, i - d, i - d + len);
      else for (let j = i, end = i + len; j < end; j++) to[j] = to[j - d];
      i += len;
    }
  }

  // ---- making
  function drop(key, f) {
    frames.delete(key);
    packed -= f.bytes;
    hide(key);
    letGo(f.book);
  }
  function hide(key) {
    const p = pics.get(key);
    if (!p) return;
    pics.delete(key);
    shown -= p.bytes;
    free(p.pic);
  }
  // What the unpacked canvases may take; the packed frames leave that much free.
  const most = () => Math.min(PICS, Frames.LIMIT / 4);
  // Room for more: what was used longest ago goes first, but not what was on the screen a moment ago.
  // Without that rest a full store would throw out each step of a run just before it comes round
  // again, and making pictures all the time costs more than drawing live. A frame that is only
  // prepared pushes nothing out.
  function room(more, now) {
    const fits = () => packed + more <= Frames.LIMIT - most();
    if (!now) return fits();
    for (const [key, f] of frames) {
      if (fits()) return true;
      if (f.turn >= turn - Frames.REST) return false;
      drop(key, f);
      count.evictions++;
    }
    return fits();
  }

  // The colours of a frame that found no room stay in the worker's book, so the book may have grown past
  // the limit without it. Then the oldest frames go, whoever they are: the limit is the limit.
  function trim() {
    for (const [key, f] of frames) {
      if (packed <= Frames.LIMIT - most()) return;
      drop(key, f);
      count.evictions++;
    }
  }

  // Draws one frame where there is room for far more than it needs and cuts it down to what is on
  // it. The pivot falls on a whole pixel, the same in every frame: a planted sole cannot shiver.
  // Body.box is where to look first. A drawing that reaches the edge is made again with more room, so
  // a new clip that reaches further than anybody thought is not cut off.
  function raster(q) {
    const B = Comic.Body.box(q.who);
    const k = q.k;
    let twice = false;
    for (let more = 0; ; more += 40) {
      const ox = Math.ceil((more - B.x) * k) + PAD;
      const oy = Math.ceil((more - B.y) * k) + PAD;
      const w = ox + Math.ceil((B.x + B.w + more) * k) + PAD;
      const h = oy + Math.ceil((B.y + B.h + more) * k) + PAD;
      if (!pad || pad.c.width < w || pad.c.height < h) {
        const old = pad ? pad.c : { width: 0, height: 0 };
        const next = sheet(Math.max(w, old.width), Math.max(h, old.height));
        if (pad) free(old);
        pad = next;
      }
      const x = pad.ctx;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, pad.c.width, pad.c.height);
      x.setTransform(k, 0, 0, k, ox, oy);
      x.save();
      paint(x, q);
      x.restore();
      // Reading it back is also what makes the browser paint now, not in the middle of play.
      const d = x.getImageData(0, 0, w, h).data;
      const all = new Uint32Array(d.buffer);
      let x0 = w;
      let y0 = -1;
      let x1 = -1;
      let y1 = -1;
      for (let j = 0, p = 0; j < h; j++, p += w) {
        let a = 0;
        while (a < w && !all[p + a]) a++;
        if (a === w) continue;
        let b = w - 1;
        while (!all[p + b]) b--;
        if (a < x0) x0 = a;
        if (b > x1) x1 = b;
        if (y0 < 0) y0 = j;
        y1 = j;
      }
      // Nothing at all: the phone took the canvas while the game was away. Once more, on a new one, or
      // he would be kept as nobody.
      if (y1 < 0 && !twice) {
        twice = true;
        more -= 40;
        free(pad.c);
        pad = null;
        continue;
      }
      if (y1 < 0) x0 = y0 = x1 = y1 = PAD;
      else if (more < 120 && (x0 === 0 || y0 === 0 || x1 === w - 1 || y1 === h - 1)) continue;
      return { all, row: w, x: x0 - PAD, y: y0 - PAD, w: x1 - x0 + 1 + 2 * PAD, h: y1 - y0 + 1 + 2 * PAD, ox: ox - x0 + PAD, oy: oy - y0 + PAD };
    }
  }
  // The part of a drawn sheet that the frame is, on its own.
  function crop(r) {
    const px = new Uint32Array(r.w * r.h);
    const rows = r.all.length / r.row;
    for (let j = 0; j < r.h; j++) {
      const from = r.y + j;
      if (from < 0 || from >= rows) continue;
      const a = Math.max(0, r.x);
      const b = Math.min(r.row, r.x + r.w);
      px.set(r.all.subarray(from * r.row + a, from * r.row + b), j * r.w + a - r.x);
    }
    const c = new Uint8Array(px.buffer);
    for (let i = 0; i < c.length; i += 4) {
      if (!c[i + 3]) continue;
      c[i] = ROUND[c[i]];
      c[i + 1] = ROUND[c[i + 1]];
      c[i + 2] = ROUND[c[i + 2]];
      c[i + 3] = ROUND[c[i + 3]];
    }
    return px;
  }
  const bytesOf = (px) => new Uint8ClampedArray(px.buffer, 0, px.length * 4);

  // Second half of making one: cut out, packed and put away.
  function pack(q, r) {
    const { data, book, back } = write(crop(r), r.w, books.get(q.pal.key) || newBook());
    book.key = q.pal.key;
    const f = store(q, frame(q, data, book, r));
    if (f) books.set(q.pal.key, book);
    else {
      back(); // without the frame nobody needs its colours
      if (book.refs) pay(book);
    }
    return f;
  }
  function make(q) {
    const t0 = FS.now();
    const f = pack(q, raster(q));
    const ms = FS.now() - t0;
    count.msMade += ms;
    if (ms > count.worstMake) count.worstMake = ms;
    return f;
  }

  // Puts a new packed frame into the store, unless there is no room for it and its colours.
  function store(q, f) {
    f.book.refs++; // first: making room must not take the very book it is written in
    pay(f.book);
    if (!room(f.bytes, q.now)) {
      count.refused++;
      letGo(f.book);
      return null;
    }
    frames.set(q.key, f);
    packed += f.bytes;
    count.made++;
    if (total() > count.peak) count.peak = total();
    return f;
  }
  const frame = (q, data, book, r) => ({ data, book, w: r.w, h: r.h, ox: r.ox, oy: r.oy, k: q.k, clip: q.clip, i: q.i, u: q.u, who: q.who.id, team: q.pal.key, bytes: data.byteLength + 200, turn: turn - Frames.REST - 1 });
  // Full: the old book stays with the frames written in it, a new one takes over. back() takes out of the
  // book what this picture has put in.
  function write(px, w, book) {
    const { list, used } = book;
    const back = () => {
      for (let n = used; n < book.used; n++) book.index.delete(book.list[n]);
      book.list = list;
      book.used = used;
    };
    const data = encode(px, w, book);
    if (data) return { data, book, back };
    back();
    if (!used) throw new Error('more colours than a book holds');
    return write(px, w, newBook());
  }

  // ---- the worker, seen from the page
  const inflight = new Map(); // key -> what it is drawing
  const AHEAD = 6; // jobs it may have waiting: enough to stay busy, few enough that a miss is not last
  let helper = null; // the worker
  // pal.key -> { key, epoch, books, open, gone }: the colours of the frames it has packed, and how many
  // jobs with them are under way. The worker sends only colours it has not sent before, so a book here
  // lives as long as the worker may still write in it.
  let theirs = new Map();
  let epoch = 0; // a new one whenever books are thrown away, so that what was under way is ignored
  let strikes = 0; // jobs in a row that could not be sent
  // Lets go of the books nobody needs: the full ones without frames, and all when no job is open either.
  function tidy(t) {
    const end = t.books.length - 1;
    if (!t.gone && !t.open && !(t.books[end] && t.books[end].refs)) {
      t.gone = true;
      if (theirs.get(t.key) === t) theirs.delete(t.key);
      send({ forget: [t.epoch] });
    }
    t.books.forEach((book, i) => {
      if (!book || book.refs || !(t.gone || i < end)) return;
      pay(book, true);
      t.books[i] = null;
    });
  }
  // A job that is under way no more, whatever came of it.
  function closed(q) {
    if (inflight.get(q.key) !== q) return; // the worker has just been dismissed: done already
    inflight.delete(q.key);
    q.t.open--;
    tidy(q.t);
  }
  // false when the worker did not get it. The page never hears of it: this also runs inside its
  // messages, where nobody would catch it but the game's own guard.
  function send(m) {
    if (!helper) return false;
    try {
      helper.postMessage(m);
      return true;
    } catch (e) {
      if (!m.job) stop((e && e.message) || 'it takes no messages');
      return false;
    }
  }
  function dispatch() {
    while (helper && inflight.size < AHEAD && queue.size) {
      const q = next(queue);
      if (frames.has(q.key)) continue;
      let t = theirs.get(q.pal.key);
      if (!t) theirs.set(q.pal.key, (t = { key: q.pal.key, epoch: ++epoch, books: [], open: 0, gone: false }));
      q.t = t;
      t.open++;
      inflight.set(q.key, q);
      if (send({ job: { key: q.key, epoch: t.epoch, who: q.who, build: build(q.who), pal: q.pal, clip: q.clip, u: q.u, face: q.face, gk: q.gk, lod: q.lod, k: q.k, slow: Frames.SLOW } })) {
        strikes = 0;
        continue;
      }
      // Something in it cannot travel: the page makes this one. If none can, the worker is no use.
      closed(q);
      local.set(q.key, q);
      if (++strikes >= 3) stop('it takes no jobs');
    }
  }
  function hear(m) {
    if (m.failed) return stop(m.failed);
    const q = inflight.get(m.key);
    if (!q || q.t.epoch !== m.epoch) return;
    const t = q.t;
    const book = t.books[m.no] || Object.assign(newBook(), { index: null, t });
    const used = book.used + m.fresh.length;
    if (used > book.list.length) {
      const more = new Uint32Array(Math.max(used, book.list.length * 2));
      more.set(book.list);
      book.list = more;
    }
    const f = frame(q, m.data, book, m);
    // From here on nothing can go wrong halfway.
    book.list.set(m.fresh, book.used);
    book.used = used;
    t.books[m.no] = book;
    pay(book);
    if (!frames.has(q.key) && !store(q, f) && !q.now) queue.clear();
    closed(q);
    trim();
    count.msThere += m.ms;
    if (m.ms > count.worstThere) count.worstThere = m.ms;
    dispatch();
  }
  // Ends the worker. What it was drawing waits again; the frames it has made stay.
  function dismiss() {
    if (!helper) return;
    const w = helper;
    helper = null;
    w.onmessage = w.onmessageerror = null;
    w.onerror = (e) => e.preventDefault(); // errors already on their way are still its own
    w.terminate();
    for (const q of [...inflight.values()]) {
      queue.set(q.key, q);
      closed(q);
    }
    for (const t of [...theirs.values()]) {
      t.gone = true; // nobody writes in them any more
      theirs.delete(t.key);
      tidy(t);
    }
    for (const [key, q] of local) queue.set(key, q);
    local.clear();
    strikes = 0;
  }
  // No worker after all: everything is made here, as before.
  function stop(why) {
    if (!helper) return;
    dismiss();
    console.warn('comic frames are made on the page: ' + why);
  }
  function next(from) {
    let q = null;
    for (const [, w] of from) {
      if (w.now) {
        q = w;
        break;
      }
    }
    if (!q) q = from.values().next().value;
    from.delete(q.key);
    return q;
  }

  // The canvas drawn on has grown to the biggest drawing there was; the next one makes its own.
  function unpad() {
    if (pad) free(pad.c);
    pad = null;
  }

  // ---- the worker itself: the same drawing and packing, one job a message
  function serve() {
    const mine = new Map(); // epoch -> { book, no, sent }
    self.onmessage = (e) => {
      const m = e.data;
      try {
        if (m.load) return importScripts(...m.load);
        if (m.forget) return m.forget.forEach((n) => mine.delete(n));
        if (m.unpad) return unpad();
        const q = m.job;
        const t0 = FS.now();
        if (typeof q.who.build === 'string' && !Comic.Rig.BUILDS[q.who.build]) Comic.Rig.BUILDS[q.who.build] = q.build;
        const r = raster(q);
        let t = mine.get(q.epoch);
        if (!t) mine.set(q.epoch, (t = { book: newBook(), no: 0, sent: 0 }));
        const got = write(crop(r), r.w, t.book);
        if (got.book !== t.book) (t.book = got.book), t.no++, (t.sent = 0);
        for (const end = t0 + (FS.now() - t0) * q.slow; FS.now() < end; ); // see SLOW
        const fresh = t.book.list.slice(t.sent, t.book.used);
        t.sent = t.book.used;
        self.postMessage({ key: q.key, epoch: q.epoch, no: t.no, fresh, data: got.data, w: r.w, h: r.h, ox: r.ox, oy: r.oy, ms: FS.now() - t0 }, [fresh.buffer, got.data.buffer]);
      } catch (err) {
        self.postMessage({ failed: String((err && err.stack) || err) });
      }
    };
  }

  // A packed frame on a canvas: the one already there, or unpacked now.
  function unpack(key, f) {
    let p = pics.get(key);
    if (p && p.age !== age()) {
      // It may be empty by now (js/stills.js). To unpack it again is quicker than to look.
      pics.delete(key);
      shown -= p.bytes;
      free(p.pic);
      p = null;
    }
    if (p) {
      if (p.turn !== turn) {
        p.turn = turn;
        pics.delete(key); // to the back of the row
        pics.set(key, p);
      }
      return p;
    }
    const t0 = FS.now();
    const n = f.w * f.h;
    if (words.length < n) words = new Uint32Array(n);
    decode(f, words);
    // The canvases used longest ago are let go, or taken over when they are the right size.
    const max = most();
    let s = null;
    for (const [old, q] of pics) {
      if (shown + n * 4 <= max) break;
      pics.delete(old);
      shown -= q.bytes;
      if (!s && q.pic.width === f.w && q.pic.height === f.h) s = q.sheet;
      else free(q.pic);
    }
    s = s || sheet(f.w, f.h);
    s.ctx.putImageData(new ImageData(bytesOf(words).subarray(0, n * 4), f.w, f.h), 0, 0);
    p = { pic: s.c, sheet: s, w: f.w, h: f.h, ox: f.ox, oy: f.oy, k: f.k, clip: f.clip, i: f.i, u: f.u, who: f.who, team: f.team, bytes: n * 4, turn, age: age() };
    pics.set(key, p);
    shown += p.bytes;
    if (total() > count.peak) count.peak = total();
    count.unpacked++;
    count.msUnpack += FS.now() - t0;
    return p;
  }

  function ask(who, pal, clip, i, u, o, at) {
    const face = o.face && o.face !== ownFace(who, clip, i, u) ? o.face : ''; // asked for by name or not, it is one picture
    const lod = lodFor(o, at);
    const art = shape(who, clip, i, face, o.gk, lod);
    return { key: art + '|' + pal.key + '|' + at, shape: art, who, pal, clip, i, u, face, gk: !!o.gk, lod, k: STEPS[at], at };
  }
  // The frame for q, or the next size up: that will do, and no second set is made for the far side of
  // the pitch.
  function held(q, o) {
    let f = frames.get(q.key);
    if (f) return { key: q.key, f };
    for (let j = q.at + 1; j < STEPS.length && j <= q.at + 2; j++) {
      if (lodFor(o, j) !== q.lod) break;
      const key = q.shape + '|' + q.pal.key + '|' + j;
      f = frames.get(key);
      if (f) return { key, f, up: true };
    }
    return null;
  }
  // A frame that is not there yet: the moment just before or after it does until it is. Not for a
  // mark of a kick or a punch, which has to be seen.
  function beside(q, c, o) {
    const n = c.at.length;
    const far = c.loop ? (n >= 24 ? 2 : 1) : 1;
    if (n < 6 || (!c.loop && c.marks.has(c.at[q.i]))) return null;
    for (let d = 1; d <= far; d++) {
      for (const s of [-1, 1]) {
        let i = q.i + s * d;
        if (c.loop) i = (i + n) % n;
        else if (i < 0 || i >= n) continue;
        const got = held(ask(q.who, q.pal, q.clip, i, c.at[i], o, q.at), o);
        if (got) return got;
      }
    }
    return null;
  }

  // Is this clip the one he uses for its action? Oscar braces where others idle.
  function does(who, id) {
    const action = Comic.Clips.LIST[id].action || id;
    const own = who.acts && who.acts[action];
    return own ? own === id : action === id || !Comic.Clips.LIST[action];
  }

  // What a match shows most is prepared first.
  const RANK = { sprint: 1, idle: 2, down: 3, slide: 4, jog: 5, dribble: 6, shoot: 7, punch: 8, windup: 9, pass: 10, charged: 11, jump: 12, cheer: 13, rest: 14 };
  const KEEPERS = ['throw', 'dive', 'hold'];

  const Frames = (Comic.Frames = {
    REV: 1, // the art's edition: Frames.clear() raises it
    SAMPLES,
    STEPS,
    LIMIT: room0(),
    REST,
    on: true,
    SLOW: 1, // for measuring: the worker takes this many times as long, as on a slower processor

    // o: { face, gk, lod, live }. live: something about him changes all the time (a swelling mane),
    // so there is nothing to keep. The transform of ctx mirrors, scales and lifts; nothing here does.
    draw(ctx, who, pal, clip, u, o) {
      o = o || {};
      if (!Frames.on || o.live || !Comic.Clips || !Comic.Body) return false;
      const c = cut(clip);
      if (!c || !Number.isFinite(u)) return false;
      const t = ctx.getTransform();
      const at = step(o.px || Math.hypot(t.a, t.b)); // px: whoever has to look like somebody else, at his size
      if (at < 0) return false;
      const i = pick(c, u);
      const q = ask(who, pal, clip, i, c.at[i], o, at);
      let got = held(q, o);
      if (got) {
        count.hits++;
        if (got.up) count.near++;
      } else {
        // Make it at the size he was prepared at, not a second set for where he happens to stand.
        const up = warmed.get(pal.key);
        const want = up > at && up <= at + 2 && lodFor(o, up) === q.lod ? ask(who, pal, clip, i, c.at[i], o, up) : q;
        const had = queue.get(want.key);
        if ((!had || !had.now) && !inflight.has(want.key) && !local.has(want.key)) {
          queue.delete(want.key);
          want.now = true;
          if (!drawn || drawn.q.key !== want.key) queue.set(want.key, want);
          dispatch();
        }
        got = beside(q, c, o);
        if (!got) {
          count.misses++;
          return false;
        }
        count.stands++;
      }
      const { key, f } = got;
      if (f.turn !== turn) {
        f.turn = turn;
        frames.delete(key); // to the back of the row
        frames.set(key, f);
      }
      const p = unpack(key, f);
      ctx.drawImage(p.pic, -p.ox / p.k, -p.oy / p.k, p.w / p.k, p.h / p.k);
      return true;
    },

    // Makes waiting frames for about ms milliseconds, what was missed on the screen first. A frame
    // takes two turns, drawing it and packing it, so that no one call holds the screen for long. At
    // least one turn a call, so that a slow phone gets there too; 0 or less does nothing. Returns
    // the turns taken. With a worker only what could not be sent to it is made here.
    pump(ms) {
      turn++;
      if (helper) dispatch();
      if (!(ms > 0)) return 0;
      const end = FS.now() + ms;
      let n = 0;
      let last = 0;
      // With a worker only what it could not be given, and what was begun before it came.
      const mine = () => (helper ? local : queue);
      while (drawn || mine().size) {
        const t0 = FS.now();
        if (n && t0 + last > end) break; // the next turn would run over
        if (drawn) {
          const { q, r } = drawn;
          drawn = null;
          if (!frames.has(q.key) && !pack(q, r) && !q.now) queue.clear(); // full: preparing more would only push out what is in use
        } else {
          const q = next(mine());
          if (frames.has(q.key)) continue;
          drawn = { q, r: raster(q) };
        }
        n++;
        last = FS.now() - t0;
        count.msMade += last;
        if (last > count.worstMake) count.worstMake = last;
      }
      return n;
    },

    // No clip: every clip there is, except the ones he has under another name, and a keeper's for
    // nobody else. What a match shows most comes first, for everybody, a few moments of a run before
    // the ones between. k: device pixels a unit where he is drawn biggest.
    warm(list) {
      const todo = [];
      for (const w of list) {
        const at = step(w.k || 1.6);
        if (at < 0) continue;
        warmed.set(w.pal.key, at);
        const all = w.clip ? [].concat(w.clip) : Object.keys(Comic.Clips.LIST);
        for (const id of all) {
          const c = cut(id);
          if (!c || (!w.clip && (!does(w.who, id) || (!w.gk && KEEPERS.includes(id))))) continue;
          const action = Comic.Clips.LIST[id].action || id;
          const rank = RANK[action === 'idle' ? 'idle' : id] || RANK.rest;
          c.at.forEach((u, i) => {
            const fine = c.loop && c.at.length >= 24 ? (i % 4 === 0 ? 0 : i % 4 === 2 ? 1 : 2) : c.at.length > 8 && i % 2 ? 1 : 0;
            todo.push({ order: (fine ? 100 + fine * 10 : 0) + rank, w, id, i, u, at });
          });
        }
      }
      todo.sort((a, b) => a.order - b.order);
      let n = 0;
      for (const t of todo) {
        const q = ask(t.w.who, t.w.pal, t.id, t.i, t.u, t.w, t.at);
        if (frames.has(q.key) || queue.has(q.key) || inflight.has(q.key) || local.has(q.key)) continue;
        queue.set(q.key, q);
        n++;
      }
      dispatch();
      return n;
    },
    // Only these palettes play on (pal.key): the rest is let go.
    keep(keys) {
      const on = new Set(keys);
      for (const [key, f] of frames) if (!on.has(f.team)) drop(key, f);
      for (const list of [queue, local]) for (const [key, q] of list) if (!on.has(q.pal.key)) list.delete(key);
      if (drawn && !on.has(drawn.q.pal.key)) drawn = null;
      for (const q of [...inflight.values()]) if (!on.has(q.pal.key)) closed(q); // with the last frame and the last job their books go too
      for (const key of [...warmed.keys()]) if (!on.has(key)) warmed.delete(key);
      unpad(); // and on the worker's side
      send({ unpad: true });
      if (faces.size > 5000) faces.clear();
    },
    // Everything goes: the art has changed, or the match is over.
    clear() {
      for (const p of pics.values()) free(p.pic);
      const gone = [...theirs.values()].map((t) => t.epoch);
      theirs = new Map();
      inflight.clear();
      local = new Map();
      frames = new Map();
      pics = new Map();
      books = new Map();
      queue = new Map();
      warmed = new Map();
      drawn = null;
      cuts = {};
      faces.clear();
      packed = shown = 0;
      if (pad) free(pad.c);
      pad = null;
      Frames.REV++;
      count = zero();
      if (gone.length) send({ forget: gone });
    },
    // The graphics are turned off: nothing is kept, and no worker waits for anything.
    quit() {
      dismiss();
      Frames.clear();
    },
    waiting: () => queue.size + local.size + (drawn ? 1 : 0) + inflight.size,

    // From here on frames are made in a worker. false where that cannot be: then as before.
    offThread() {
      if (helper) return true;
      if (!HERE || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return false;
      // What the page has loaded to draw with. The order is the page's own.
      const load = Array.from(document.scripts, (e) => e.src).filter((u) => /js[/](personaart|comic[/](rig|art[/][a-z]+|clips|gestures))[.]js([?]|$)/.test(u));
      let w;
      try {
        w = new Worker(HERE);
      } catch (e) {
        return false;
      }
      helper = w;
      // An old worker's last words, or a mistake in here, must not reach the page.
      w.onmessage = (e) => {
        if (helper !== w) return;
        try {
          hear(e.data);
        } catch (err) {
          stop((err && err.message) || 'its answer made no sense');
        }
      };
      w.onmessageerror = () => helper === w && stop('its answer could not be read');
      w.onerror = (e) => {
        e.preventDefault(); // or the browser hands it on to the page as an error of the page's own
        if (helper === w) stop(e.message || 'the worker would not start');
      };
      send({ load });
      dispatch();
      return !!helper;
    },
    // The sums, and the same counted again from what there is: for the checks. people: the palettes
    // something is still kept or under way for. pad: bytes of the canvas frames are drawn on.
    audit() {
      const list = new Set();
      let p = 0;
      let s = 0;
      for (const f of frames.values()) (p += f.bytes), list.add(f.book);
      for (const t of theirs.values()) for (const book of t.books) if (book) list.add(book);
      for (const book of books.values()) list.add(book);
      for (const book of list) p += weigh(book);
      for (const q of pics.values()) s += q.pic.width * q.pic.height * 4;
      const people = new Set();
      for (const f of frames.values()) people.add(f.team);
      for (const q of pics.values()) people.add(q.team);
      for (const from of [queue, local, inflight]) for (const q of from.values()) people.add(q.pal.key);
      if (drawn) people.add(drawn.q.pal.key);
      return { packed, packedNow: p, shown, shownNow: s, books: list.size, people: [...people], pad: pad ? pad.c.width * pad.c.height * 4 : 0 };
    },
    stats: () => Object.assign({ worker: !!helper, frames: frames.size, canvases: pics.size, bytes: total(), packed, shown, waiting: Frames.waiting(), limit: Frames.LIMIT }, count, { msMade: +count.msMade.toFixed(2), worstMake: +count.worstMake.toFixed(2), msUnpack: +count.msUnpack.toFixed(2), msThere: +count.msThere.toFixed(2), worstThere: +count.worstThere.toFixed(2) }),

    // For the inspector, the sheets and the checks: one frame as it is kept, made now.
    // { pic, w, h, ox, oy, k, u, i }: ox, oy is where his feet are. The canvas is the caller's to look
    // at now: it is let go, or used again, when others are wanted.
    one(who, pal, clip, i, o) {
      o = o || {};
      const c = cut(clip);
      const at = o.at === undefined ? step(o.k || 1.6) : o.at;
      const q = ask(who, pal, clip, i, c.at[i], o, at);
      q.now = true;
      const f = frames.get(q.key) || make(q);
      return f && unpack(q.key, f);
    },
    // The same at any size (o.k pixels a unit), not packed and not kept: whoever asks has it.
    loose(who, pal, clip, i, o) {
      const q = ask(who, pal, clip, i, cut(clip).at[i], Object.assign({ lod: o.k < 2.2 ? 0 : 1 }, o), 0);
      q.k = o.k;
      const r = raster(q);
      const s = sheet(r.w, r.h);
      s.ctx.putImageData(new ImageData(bytesOf(crop(r)), r.w, r.h), 0, 0);
      return { pic: s.c, w: r.w, h: r.h, ox: r.ox, oy: r.oy, k: q.k, clip, i, u: q.u, who: who.id };
    },
    cuts: (clip) => cut(clip).at.slice(),
    nearest: (clip, u) => pick(cut(clip), u),
  });
  if (inWorker) serve();
})();
