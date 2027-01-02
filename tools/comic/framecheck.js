'use strict';
// Checks the ready-made frames (js/comic/frames.js) in a real browser: a frame is the live
// drawing, pixel for pixel; it never clips; its feet stay put; kits do not mix; memory is given back.
//   node tools/comic/framecheck.js [--stand-in]
// Somebody's own design is drawn from parts: every hair of the workshop with everything there is to
// wear, out of the lists of js/legends.js, against the live drawing like everybody with a drawing.
// --stand-in: a plain figure in place of the art and the clips, to try the frames alone. Only when it is
// asked for: art that is missing or broken is a failure, not a reason to check something else.
// Also what bench.js and sheet.js use to find the players: actors(). Development only.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { root, COMIC } = require('./preview.js');
const { stage } = require('./shot.js');
const headless = require('../headless.js');

// Everybody with a drawing of his own, by name: none may be missing, or drawn from parts instead.
const NAMED = ['pipoca', 'oscar', 'chipi', 'magic', 'migue', 'caroloca', 'rainha', 'josedelu', 'juancho', 'bicho', 'dinho', 'pulga', 'rei', 'diez', 'zizou', 'kyky', 'becks', 'capitano', 'bala', 'tarzan', 'arana', 'loco', 'dibu'];
const GROUPS = 3; // the designs are looked at in so many pages

// Runs in the page. The smallest thing that keeps to the contract.
function standIn() {
  const C = window.FS.Comic;
  const R = C.Rig;
  C.standIn = true;
  C.Kit = {
    palette(look, kit, gk) {
      const pal = { ink: '#14110f', skin: window.FS.SKIN[look.skin], hair: look.hc, shirt: kit.c1, trim: kit.c2, shorts: kit.shorts, socks: kit.socks, stripes: !!kit.stripes, gk: !!gk };
      pal.key = Object.values(pal).join();
      return pal;
    },
  };
  const cast = {};
  for (const [n, id] of [['Pipoca', 'pipoca'], ['Oscar Alba', 'oscar'], ['Chipi', 'chipi'], ['Magic Juan', 'magic'], ['Migueldinho', 'migue'], ['Caroloca', 'caroloca'], ['A Rainha', 'rainha'], ['Josedelu', 'josedelu'], ['Juancho', 'juancho'], ['El Bicho', 'bicho'], ['Dinho', 'dinho'], ['La Pulga', 'pulga'], ['O Rei', 'rei'], ['El Diez', 'diez'], ['Zizou', 'zizou'], ['Kyky', 'kyky'], ['Becks', 'becks'], ['Il Capitano', 'capitano'], ['Hombre Bala', 'bala'], ['Tarzán', 'tarzan'], ['Black Spider', 'arana'], ['El Loco', 'loco'], ['Dibu', 'dibu']]) cast[n] = { id, build: id, size: 1, acts: id === 'oscar' ? { idle: 'brace' } : {} };
  C.Cast = { of: (look) => cast[look.n] || null };
  const line = (ctx, w, c, ps) => {
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.beginPath();
    ps.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
  };
  C.Body = {
    box: () => ({ x: -62, y: -112, w: 124, h: 122 }),
    draw(ctx, J, who, pal) {
      const both = (w, c, ps) => (line(ctx, w + 3, pal.ink, ps), line(ctx, w, c, ps));
      for (const n of ['F', 'N']) {
        both(6, pal.skin, [J['hip' + n], J['knee' + n], J['ankle' + n]]);
        both(5, pal.ink, [J['ankle' + n], J['toe' + n]]);
        both(5, pal.skin, [J['sh' + n], J['elbow' + n], J['wrist' + n]]);
      }
      both(14, pal.shirt, [J.hip, J.neck]);
      both(13, pal.skin, [J.head, [J.head[0] + 3, J.head[1] - 6]]);
      both(6, pal.hair, [[J.head[0] - 6, J.head[1] - 14], [J.head[0] + 6, J.head[1] - 18]]);
    },
  };
  const K = R.KEYS;
  const two = (a, b) => (u) => R.lerp(a, b, 0.5 - 0.5 * Math.cos(u * Math.PI * 2));
  const run = (u) => R.pose({ hip: [0, -43], lean: 14, footN: [Math.sin(u * 6.283) * 20, -Math.max(0, Math.cos(u * 6.283)) * 12, 0, 0], footF: [-Math.sin(u * 6.283) * 20, -Math.max(0, -Math.cos(u * 6.283)) * 12, 0, 0] });
  const P = { idle: two(K.idle, R.pose({ hip: [2, -39] })), brace: two(K.idle, R.pose({ hip: [2, -36] })), sprint: run, dribble: run, shoot: (u) => (u < 0.4 ? R.lerp(K.idle, K.plant, u / 0.4) : u < 0.6 ? R.lerp(K.plant, K.strike, (u - 0.4) / 0.2) : R.lerp(K.strike, K.idle, (u - 0.6) / 0.4)), punch: two(K.idle, K.strike) };
  const L = {};
  for (const id in P) L[id] = { id, label: id, action: id === 'brace' ? 'idle' : id, loop: id !== 'shoot' && id !== 'punch', secs: 0.5, frames: 8, marks: id === 'shoot' ? { load: 0.1, plant: 0.4, strike: 0.6, follow: 0.8, reset: 1 } : {} };
  C.Clips = { LIST: L, pose: (id, u) => P[id](u), of: (who, id) => id };
}

// Runs in the page. Everybody who has been drawn, in both teams' colours.
function actors() {
  const FS = window.FS;
  const C = FS.Comic;
  const looks = [
    { n: 'Pipoca', skin: 2, hair: 'mohawk', hc: '#f5e642' },
    { n: 'Oscar Alba', skin: 2, hair: 'mane', hc: '#2a1a0e' },
    { n: 'Chipi', skin: 1, hair: 'buns', hc: '#2b1a0e' },
    { n: 'Magic Juan', skin: 2, hair: 'tophat', hc: '#17100a' },
    { n: 'Migueldinho', skin: 2, hair: 'band', hc: '#17100a' },
    { n: 'Caroloca', skin: 1, hair: 'long', hc: '#7a3b1d' },
    { n: 'A Rainha', skin: 3, hair: 'pony', hc: '#17100a' },
    { n: 'Josedelu', skin: 1, hair: 'quiff', hc: '#2a1a0c', beard: '#3a2414' },
    { n: 'Juancho', skin: 2, hair: 'short', hc: '#17100a', beard: '#17100a' },
    { n: 'El Bicho', skin: 1, hair: 'quiff', hc: '#17100a' },
    { n: 'Dinho', skin: 3, hair: 'tail', hc: '#17100a' },
    { n: 'La Pulga', skin: 0, hair: 'short', hc: '#6b3f1d', beard: '#8a5426' },
    { n: 'O Rei', skin: 5, hair: 'short', hc: '#120c06' },
    { n: 'El Diez', skin: 1, hair: 'curls', hc: '#17100a' },
    { n: 'Zizou', skin: 1, hair: 'ring', hc: '#2a1a0c' },
    { n: 'Kyky', skin: 4, hair: 'short', hc: '#0f0b08' },
    { n: 'Becks', skin: 0, hair: 'mohawk', hc: '#d9b45a' },
    { n: 'Il Capitano', skin: 0, hair: 'long', hc: '#2b1a0e' },
    { n: 'Hombre Bala', skin: 3, hair: 'bald', hc: '#111111' },
    { n: 'Tarzán', skin: 1, hair: 'curls', hc: '#4a2c14' },
    { n: 'Black Spider', skin: 0, hair: 'cap', hc: '#15151c' },
    { n: 'El Loco', skin: 3, hair: 'curls', hc: '#17100a', stache: true },
    { n: 'Dibu', skin: 1, hair: 'short', hc: '#2a1a0c', beard: '#3a2414' },
  ];
  const kits = { rio: FS.TEAMS[0], bue: FS.TEAMS[1] };
  return looks.map((look) => {
    const who = C.Cast.of(look);
    const pal = {};
    for (const k in kits) pal[k] = C.Cast.palette && who ? C.Cast.palette(who, look, kits[k], false) : C.Kit.palette(look, kits[k], false);
    return who && { look, who, pal, kits };
  }).filter(Boolean);
}

// Every page of these tools starts with this: the real drawings, all of them, or force: the stand-in.
// The files are the ones index.html names; each makes the part of FS.Comic it is called after.
async function ready(p, force) {
  if (force) await p.run('(' + standIn + ')()');
  else {
    const gone = COMIC.filter((f) => !fs.existsSync(path.join(root, f)));
    const empty = await p.run('(' + JSON.stringify(COMIC) + ").filter((f) => { const n = /([a-z]+)[.]js$/.exec(f)[1]; return !(window.FS && FS.Comic && FS.Comic[n === 'comic' ? 'figure' : n[0].toUpperCase() + n.slice(1)]); })");
    const bad = [...new Set(gone.concat(empty))];
    if (!COMIC.length || bad.length) throw new Error('the drawings are not all there: ' + (bad.join(', ') || 'index.html names none') + (p.errors.length ? '\n' + p.errors.join('\n') : ''));
  }
  await p.run('window.actors = ' + actors);
  return !force;
}

// Runs in the page. part: the number of a player for all his pictures against the live drawing, or
// nothing for the rest. One page a player: all of them together do not fit in the memory of one.
function checks(part, names) {
  const C = window.FS.Comic;
  const F = C.Frames;
  const out = [];
  const say = (ok, what, more) => out.push([!!ok, what + (more ? ': ' + more : '')]);
  const page = (w, h) => {
    const c = new OffscreenCanvas(w, h);
    return c.getContext('2d', { willReadFrequently: true });
  };
  const data = (x) => x.getImageData(0, 0, x.canvas.width, x.canvas.height).data;
  // Colours as they show, so an unseen pixel is equal whatever colour it does not have.
  // The browser draws a slanted edge a shade differently near the border of a canvas, so a few
  // pixels in ten thousand may differ: what counts is how many are off by more than 16 of 255.
  const differ = (a, b) => {
    let worst = 0;
    let sum = 0;
    let off = 0;
    let ink = 0;
    for (let i = 0; i < a.length; i += 4) {
      let most = 0;
      for (let j = 0; j < 4; j++) {
        const d = j < 3 ? Math.abs(a[i + j] * a[i + 3] - b[i + j] * b[i + 3]) / 255 : Math.abs(a[i + 3] - b[i + 3]);
        if (d > most) most = d;
        sum += d;
      }
      if (most > worst) worst = most;
      if (most > 16) off++;
      if (a[i + 3]) ink++;
    }
    return { worst, mean: sum / a.length, share: off / Math.max(1, ink) };
  };
  const live = (x, a, kit, clip, u, lod) => C.Body.draw(x, C.Rig.solve(C.Clips.pose(clip, u, a.who), typeof a.who.build === 'string' ? C.Rig.BUILDS[a.who.build] : a.who.build), a.who, a.pal[kit], { lod, gk: false });
  const everybody = window.actors();
  const cast = part === undefined ? everybody : [everybody[part]];
  const clips = Object.keys(C.Clips.LIST);
  F.LIMIT = 400 * 1048576;
  F.clear();

  const k = 2.5;
  const at = F.STEPS.indexOf(k);
  if (part !== undefined) {
    pictures();
    F.clear();
    return out;
  }

  // 1. The same picture as the live one, whole, at two sizes and in both kits.
  function pictures() {
    let same = { worst: 0, share: 0 };
    let shares = 0;
    let where = '';
    let n = 0;
    let edge = [];
    let lost = [];
    const blank = [];
    let feet = {};
    // Packed and unpacked again against the drawing it was made from. A canvas keeps colours
    // multiplied by how solid they are, so a half clear pixel may come back one step off.
    let off = 0;
    let moved = 0;
    let raw = 0;
    const R = { w: 260 * k, h: 220 * k, x: 130 * k, y: 170 * k }; // room for far more than any box
    for (const a of cast) for (const clip of clips) for (const kit of ['rio', 'bue']) {
      const cuts = F.cuts(clip);
      cuts.forEach((u, i) => {
        const f = F.one(a.who, a.pal[kit], clip, i, { at });
        n++;
        const x = page(R.w, R.h);
        x.setTransform(k, 0, 0, k, R.x, R.y);
        live(x, a, kit, clip, u, 1);
        const y = page(R.w, R.h);
        y.setTransform(k, 0, 0, k, R.x, R.y);
        const drawn = F.draw(y, a.who, a.pal[kit], clip, u, {});
        const dx = data(x);
        const d = differ(dx, data(y));
        const z = F.loose(a.who, a.pal[kit], clip, i, { k, lod: 1 });
        off = Math.max(off, differ(data(f.pic.getContext('2d')), data(z.pic.getContext('2d'))).worst);
        if (f.w !== z.w || f.h !== z.h || f.ox !== z.ox || f.oy !== z.oy) moved++;
        raw += f.w * f.h * 4;
        z.pic.width = z.pic.height = 0;
        if (!drawn) lost.push('not drawn ' + a.who.id + ' ' + clip + ' ' + i);
        let ink = 0;
        for (let q = 3; q < dx.length; q += 4) if (dx[q] > 127) ink++;
        if (ink < 500) blank.push(a.who.id + ' ' + clip + ' ' + i + ' ' + ink + ' px');
        shares += d.share;
        if (d.share >= same.share) (same = d), (where = a.who.id + ' ' + clip + ' ' + i);
        // Nothing outside the frame, nothing on its border.
        const own = f.pic.getContext('2d').getImageData(0, 0, f.w, f.h).data;
        let ring = 0;
        let low = -1;
        for (let q = 0; q < f.h; q++) for (let p = 0; p < f.w; p++) {
          const v = own[(q * f.w + p) * 4 + 3];
          if (v && (p === 0 || q === 0 || p === f.w - 1 || q === f.h - 1)) ring++;
          if (v > 127) low = q;
        }
        if (ring) edge.push(a.who.id + ' ' + clip + ' ' + i);
        let out0 = 0;
        for (let q = 0; q < R.h; q++) for (let p = 0; p < R.w; p++) if (dx[(q * R.w + p) * 4 + 3] && (p < R.x - f.ox || p >= R.x - f.ox + f.w || q < R.y - f.oy || q >= R.y - f.oy + f.h)) out0++;
        if (out0) lost.push(a.who.id + ' ' + clip + ' ' + i + ' ' + out0 + ' px');
        if (kit === 'rio') ((feet[a.who.id] = feet[a.who.id] || {})[clip] = feet[a.who.id][clip] || []).push(low - f.oy);
      });
    }
    say(!blank.length && n > 300, cast[0].who.id + ': the live drawing of every one of ' + n + ' frames is there', blank.slice(0, 4).join(', '));
    say(same.share < 0.003 && shares / n < 0.001, cast[0].who.id + ': ' + n + ' frames equal the live drawing', 'pixels that differ: ' + ((shares / n) * 100).toFixed(3) + '% on average, ' + (same.share * 100).toFixed(3) + '% at worst (' + where + ')');
    say(!moved && off <= 1, 'a packed frame comes back as it was drawn', 'most a colour is off: ' + off.toFixed(2) + ' of 255');
    const st = F.stats();
    say(st.packed < raw / 4, 'packed it is small', (st.packed / n / 1024).toFixed(1) + ' KB a frame with the colour tables, ' + (raw / n / 1024).toFixed(1) + ' KB as a canvas');
    say(st.shown <= 6 * 1048576 && st.canvases < st.frames, 'only some are unpacked at a time', st.canvases + ' canvases, ' + (st.shown / 1048576).toFixed(1) + ' MB');
    say(!edge.length, 'the border of every frame is clear', edge.slice(0, 4).join(', '));
    say(!lost.length, 'nothing is cut off', lost.length + ' ' + lost.slice(0, 6).join(', '));

    // 2. Feet. Standing clips keep the sole on one row; the shot's standing boot stays on its place.
    for (const a of cast) say(['idle', 'brace', 'flourish'].some((id) => feet[a.who.id] && feet[a.who.id][id]), 'a standing clip was looked at', a.who.id);
    for (const a of cast) for (const id of ['idle', 'brace', 'flourish']) {
      const row = feet[a.who.id][id];
      if (!row) continue;
      say(Math.max(...row) - Math.min(...row) <= 1, 'the sole stays on its row', a.who.id + ' ' + id + ' ' + Math.min(...row) + ' to ' + Math.max(...row));
    }
  }
  const found = cast.filter((a) => !a.who.generic).map((a) => a.who.id);
  say(cast.length === 23 && new Set(found).size === 23 && names.every((id) => found.includes(id)), 'everybody is there, each with his own drawing', found.join(' '));

  const S = C.Clips.LIST.shoot;
  if (S) {
    const cuts = F.cuts('shoot');
    const marks = Object.values(S.marks || {}).map((m) => (typeof m === 'object' ? m.u : m));
    say(marks.every((m) => cuts[F.nearest('shoot', m)] === m), 'every mark of the shot has a frame of its own', marks.map((m) => m.toFixed(2)).join(' '));
  }

  // 3. Mirrored by the canvas only.
  {
    const a = cast[0];
    const u = F.cuts('sprint')[3];
    const one = page(400, 400);
    one.setTransform(k, 0, 0, k, 200, 300);
    F.draw(one, a.who, a.pal.rio, 'sprint', u, {});
    const two = page(400, 400);
    two.setTransform(-k, 0, 0, k, 200, 300);
    F.draw(two, a.who, a.pal.rio, 'sprint', u, {});
    const back = page(400, 400);
    back.setTransform(-1, 0, 0, 1, 400, 0);
    back.drawImage(two.canvas, 0, 0);
    const d = differ(data(one), data(back));
    say(d.share < 0.003, 'mirrored is the same picture turned round', (d.share * 100).toFixed(3) + '% of the pixels differ');
  }

  // 4. Kits.
  {
    const a = cast[0];
    say(a.pal.rio.key !== a.pal.bue.key, 'a kit has a key of its own');
    const p = F.one(a.who, a.pal.rio, clips[0], 0, { at });
    const q = F.one(a.who, a.pal.bue, clips[0], 0, { at });
    say(p !== q && p.pic !== q.pic, 'two kits, two frames');
    const before = F.stats().frames;
    F.keep([a.pal.bue.key]);
    const left = F.stats();
    say(left.frames < before && p.pic.width === 0 && q.pic.width > 0, 'a kit that plays no more is let go', before + ' to ' + left.frames);
  }

  // 5. A miss draws nothing and asks; pump makes; a bigger one will do.
  {
    F.clear();
    const a = cast[0];
    const x = page(300, 300);
    const put = (s) => x.setTransform(s, 0, 0, s, 150, 250);
    put(2);
    const first = F.draw(x, a.who, a.pal.rio, 'idle', 0, {});
    say(first === false && !data(x).some((v) => v) && F.waiting() === 1, 'a miss draws nothing and is asked for');
    F.pump(0.001);
    say(F.waiting() === 1 && F.draw(x, a.who, a.pal.rio, 'idle', 0, {}) === false, 'drawing a frame and packing it take a turn each');
    while (F.waiting()) F.pump(5);
    say(F.draw(x, a.who, a.pal.rio, 'idle', 0, {}) === true, 'the next time it is there');
    put(1.5);
    say(F.draw(x, a.who, a.pal.rio, 'idle', 0, {}) === true && F.stats().near === 1 && !F.waiting(), 'further away the same frame is made smaller');
    say(F.draw(x, a.who, a.pal.rio, 'idle', 0, { live: true }) === false && !F.waiting(), 'a live one is never kept');
    put(9);
    say(F.draw(x, a.who, a.pal.rio, 'idle', 0, {}) === false && !F.waiting(), 'nor is a close-up');
    say(F.draw(x, a.who, a.pal.rio, 'no such clip', 0, {}) === false, 'an unknown clip is refused');
  }

  // 6. Memory. As in a match: eight players, each in one shirt. A shirt has a table of its colours,
  // which counts too, so every player in both would fill a store this small with tables alone.
  {
    F.clear();
    const a = cast[0];
    F.LIMIT = 1.5 * 1048576;
    const x = page(300, 300);
    let over = 0;
    const seen = [];
    for (let i = 0; i < 300; i++) {
      x.setTransform(2.5, 0, 0, 2.5, 150, 250);
      const clip = clips[i % clips.length];
      const one = i % 8;
      F.draw(x, cast[one].who, cast[one].pal[one < 4 ? 'rio' : 'bue'], clip, (i * 0.037) % 1, {});
      F.pump(20);
      if (F.stats().bytes > F.LIMIT) over++;
    }
    const st = F.stats();
    say(!over && st.peak <= F.LIMIT && st.evictions > 0, 'it stays under its limit', (st.peak / 1048576).toFixed(2) + ' of ' + (F.LIMIT / 1048576).toFixed(2) + ' MB, ' + st.evictions + ' let go');
    F.warm([{ who: a.who, pal: a.pal.rio, k: 5 }]);
    while (F.waiting() && F.pump(50));
    say(F.stats().bytes <= F.LIMIT && !F.waiting(), 'preparing stops when it is full');
    F.LIMIT = 48 * 1048576;
    for (const c of cast) seen.push(F.one(c.who, c.pal.rio, clips[0], 0, { at }));
    F.clear();
    say(seen.every((f) => f.pic.width === 0) && F.stats().bytes === 0 && F.stats().frames === 0, 'clear gives everything back');
  }

  // 7. The same again.
  {
    const a = cast[cast.length - 1];
    const twice = [0, 1].map(() => {
      F.clear();
      const f = F.one(a.who, a.pal.bue, 'sprint', 5, { at });
      return { w: f.w, h: f.h, ox: f.ox, oy: f.oy, d: f.pic.getContext('2d').getImageData(0, 0, f.w, f.h).data };
    });
    say(twice[0].w === twice[1].w && twice[0].ox === twice[1].ox && twice[0].d.every((v, i) => v === twice[1].d[i]), 'made twice, the same twice');
  }

  // 8. What was prepared is what a match asks for: the director names the face, preparing does not.
  {
    F.clear();
    const a = cast[0];
    // His five actions. The side clips (a jog, a pass) are made when they first come up, to save memory.
    const main = ['sprint', 'dribble', 'shoot', 'punch', FS.Comic.Clips.of(a.who, 'idle')];
    F.warm([{ who: a.who, pal: a.pal.rio, k: 1.6 }]);
    while (F.waiting() && F.pump(50));
    const had = F.stats();
    const x = page(300, 300);
    for (const clip of main) {
      for (let i = 0; i < 40; i++) {
        x.setTransform(1.3, 0, 0, 1.3, 150, 250);
        F.draw(x, a.who, a.pal.rio, clip, i / 40, { lod: 0, face: FS.Comic.Clips.pose(clip, i / 40, a.who).face });
      }
    }
    const n = F.stats().misses - had.misses;
    const stood = F.stats().stands - had.stands;
    say(had.frames > 0 && n === 0 && stood === 0, 'a prepared player needs nothing new in a match', n + ' missed, ' + stood + ' stood in for');
  }

  // 9. Eight players, everything they do, at the size of a phone.
  {
    F.clear();
    F.LIMIT = 40 * 1048576;
    // Six stars and two more of them in other shirts, a keeper in each team.
    const list = [];
    for (let i = 0; i < 8; i++) {
      const a = cast[i % cast.length];
      list.push({ who: a.who, pal: a.pal[(i < 4) === (i < 6) ? 'rio' : 'bue'], k: 1.55, gk: i % 4 === 0 });
    }
    F.warm(list);
    while (F.waiting() && F.pump(1000));
    const st = F.stats();
    say(!st.evictions && !st.refused, 'eight players fit in a phone\u2019s 40 MB', st.frames + ' frames, ' + (st.bytes / 1048576).toFixed(1) + ' MB');
  }

  // 10. Until a moment of a run is there, the one before or after it does. Never for the strike.
  {
    F.clear();
    F.LIMIT = 48 * 1048576;
    const a = cast[0];
    const x = page(300, 300);
    x.setTransform(1.5, 0, 0, 1.5, 150, 250);
    const run = F.cuts('sprint');
    const size = { at: F.STEPS.indexOf(1.6) };
    F.one(a.who, a.pal.rio, 'sprint', 4, size);
    const two = F.draw(x, a.who, a.pal.rio, 'sprint', run[6], {});
    say(two === true && F.stats().stands === 1 && F.waiting() === 1, 'two moments on, the one that is there stands in, and the right one is asked for');
    say(F.draw(x, a.who, a.pal.rio, 'sprint', run[20], {}) === false, 'half a stride away nothing does');
    const strike = F.nearest('shoot', C.Clips.LIST.shoot.marks.strike);
    F.one(a.who, a.pal.rio, 'shoot', strike - 1, size);
    say(F.draw(x, a.who, a.pal.rio, 'shoot', F.cuts('shoot')[strike], {}) === false, 'nor for the strike of a shot');
  }
  F.clear();
  return out;
}

// Runs in the page. Designs of one's own: each of these looks, kept against live, in the moments that
// show most of a head. Nothing of the live drawing may fall outside the frame either.
function designs(looks, want) {
  const C = window.FS.Comic;
  const F = C.Frames;
  C.set.generic = true;
  F.LIMIT = 400 * 1048576;
  const k = 2.5;
  const at = F.STEPS.indexOf(k);
  const kit = window.FS.TEAMS[1];
  const R = { w: 260 * k, h: 220 * k, x: 130 * k, y: 170 * k };
  const page = () => new OffscreenCanvas(R.w, R.h).getContext('2d', { willReadFrequently: true });
  const x = page();
  const y = page();
  const shoot = C.Clips.LIST.shoot;
  const strike = shoot && (typeof shoot.marks.strike === 'object' ? shoot.marks.strike.u : shoot.marks.strike);
  const moments = [['idle', 0], ['sprint', 0.25], ['sprint', 0.7], ['shoot', strike], ['cheer', 0.3], ['down', 0.9], ['dive', 0.6], ['slide', 0.5]];
  const wrong = [];
  let n = 0;
  let worst = [0, ''];
  for (const look of looks) {
    F.clear();
    const who = C.Cast.of(look);
    if (!who || !who.generic) {
      wrong.push(look.hair + ' ' + look.acc + ': not drawn from parts');
      continue;
    }
    const pal = C.Cast.palette(who, look, kit, false, false);
    for (const [clip, u] of moments) {
      const name = look.hair + ' ' + look.acc + ' ' + clip + ' ' + u;
      const i = F.nearest(clip, u);
      const f = F.one(who, pal, clip, i, { at });
      for (const c of [x, y]) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, R.w, R.h);
        c.setTransform(k, 0, 0, k, R.x, R.y);
      }
      const build = typeof who.build === 'string' ? C.Rig.BUILDS[who.build] : who.build;
      C.Body.draw(x, C.Rig.solve(C.Clips.pose(clip, F.cuts(clip)[i], who), build), who, pal, { lod: 1, gk: false });
      const before = F.stats().hits;
      if (!F.draw(y, who, pal, clip, F.cuts(clip)[i], {}) || F.stats().hits !== before + 1) {
        wrong.push(name + ': not out of the store');
        continue;
      }
      const a = x.getImageData(0, 0, R.w, R.h).data;
      const b = y.getImageData(0, 0, R.w, R.h).data;
      let ink = 0;
      let off = 0;
      let out = 0;
      for (let q = 0; q < a.length; q += 4) {
        if (!a[q + 3] && !b[q + 3]) continue;
        if (a[q + 3]) ink++;
        let most = Math.abs(a[q + 3] - b[q + 3]);
        for (let j = 0; j < 3; j++) most = Math.max(most, Math.abs(a[q + j] * a[q + 3] - b[q + j] * b[q + 3]) / 255);
        if (most > 16) off++;
        const px = (q / 4) % R.w;
        const py = Math.floor(q / 4 / R.w);
        if (a[q + 3] && (px < R.x - f.ox || px >= R.x - f.ox + f.w || py < R.y - f.oy || py >= R.y - f.oy + f.h)) out++;
      }
      n++;
      const share = off / Math.max(1, ink);
      if (share > worst[0]) worst = [share, name];
      if (ink < 2000) wrong.push(name + ': blank, ' + ink + ' px');
      if (share >= 0.003) wrong.push(name + ': ' + (share * 100).toFixed(2) + '% of the pixels differ');
      if (out) wrong.push(name + ': ' + out + ' px outside the frame');
    }
  }
  F.clear();
  return [[!wrong.length && n === want * moments.length, 'designs: ' + looks[0].hair + ' to ' + looks[looks.length - 1].hair + ', ' + n + ' kept frames are the live drawing' + (wrong.length ? ': ' + wrong.length + ' wrong, ' + wrong.slice(0, 5).join('; ') : ' (' + (worst[0] * 100).toFixed(3) + '% at worst, ' + worst[1] + ')')]];
}

// Runs in the page. Frames made by the worker are the ones the page would have made.
async function beside() {
  const C = window.FS.Comic;
  const F = C.Frames;
  const out = [];
  const say = (ok, what, more) => out.push([!!ok, what + (more ? ': ' + more : '')]);
  const a = window.actors()[0];
  const at = F.STEPS.indexOf(1.6);
  const clips = ['sprint', 'shoot', C.Clips.of(a.who, 'idle')];
  const read = () => clips.flatMap((id) => F.cuts(id).map((u, i) => {
    const f = F.one(a.who, a.pal.rio, id, i, { at });
    return { w: f.w, h: f.h, ox: f.ox, oy: f.oy, d: f.pic.getContext('2d').getImageData(0, 0, f.w, f.h).data.slice() };
  }));
  F.clear();
  say(F.offThread() === true, 'a worker is started');
  const asked = F.warm([{ who: a.who, pal: a.pal.rio, k: 1.6, clip: clips }]);
  for (let i = 0; i < 400 && F.waiting(); i++) await new Promise((go) => setTimeout(go, 50));
  const st = F.stats();
  say(st.worker && asked > 20 && !F.waiting() && st.frames === asked && st.msMade === 0, 'the worker makes what is asked for', st.frames + ' of ' + asked);
  const there = read();
  F.clear();
  const here = read();
  const same = (p, q) => p.w === q.w && p.h === q.h && p.ox === q.ox && p.oy === q.oy && p.d.every((v, i) => v === q.d[i]);
  const off = there.filter((p, i) => !same(p, here[i])).length;
  say(!off, 'its frames are the page\u2019s own, to the pixel', off + ' of ' + there.length + ' differ');
  F.warm([{ who: a.who, pal: a.pal.bue, k: 1.6, clip: clips }]);
  F.keep([a.pal.rio.key]);
  await new Promise((go) => setTimeout(go, 500));
  say(!F.waiting() && F.stats().frames === there.length, 'what it was drawing for a kit that left is thrown away');
  F.clear();
  return out;
}

function inNode() {
  const w = { console };
  w.window = w;
  vm.createContext(w);
  for (const f of ['js/comic/rig.js', 'js/comic/frames.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), w, { filename: f });
  return !!w.FS.Comic.Frames && w.FS.Comic.Frames.stats().frames === 0;
}

module.exports = { ready, standIn, actors };
if (require.main === module) {
  stage(async (b) => {
    const force = process.argv.includes('--stand-in');
    const first = await b.page('stage', { w: 800, h: 600 });
    const real = await ready(first, force);
    console.log(real ? 'With the real drawings.' : 'With a stand-in figure, as asked: this says nothing about the drawings.');
    const list = [[inNode(), 'loads without a browser']];
    const errors = [];
    const parts = [...Array(await first.run('window.actors().length')).keys()]; // a page a player
    const found = parts.map(() => []);
    // Every hair with everything to wear, from the lists the workshop offers.
    const L = headless().FS.Legends;
    const HAIRS = [...L.HAIRS];
    const ACCS = Object.keys(L.ACCS);
    const looks = [];
    for (const hair of HAIRS) for (const acc of ACCS) looks.push({ n: 'Nobody', skin: 3, hair, hc: '#19e6ff', beard: acc === 'none' ? '' : '#d43b2a', acc, ac: '#ff2bd6' });
    list.push([HAIRS.length >= 15 && ACCS.length >= 10, 'the workshop offers ' + HAIRS.length + ' hairs and ' + ACCS.length + ' things to wear']);
    // The stand-in knows nothing of designs.
    const groups = force ? [] : [...Array(GROUPS).keys()].map((i) => looks.slice(Math.round((i * looks.length) / GROUPS), Math.round(((i + 1) * looks.length) / GROUPS)));
    const drawn = groups.map(() => null);
    const some = async () => {
      while (parts.length) {
        const i = parts.shift();
        const p = await b.page('stage', { w: 800, h: 600 });
        await ready(p, force);
        found[i] = await p.run('(' + checks + ')(' + i + ')');
        errors.push(...p.errors);
        await p.close();
      }
      for (let i = groups.findIndex((g, j) => drawn[j] === null); i >= 0; i = groups.findIndex((g, j) => drawn[j] === null)) {
        drawn[i] = []; // taken
        const p = await b.page('stage', { w: 800, h: 600 });
        await ready(p, force);
        drawn[i] = await p.run('(' + designs + ')(' + JSON.stringify(groups[i]) + ', ' + groups[i].length + ')');
        errors.push(...p.errors);
        await p.close();
      }
    };
    // Four at a time, more on a computer with processors to spare.
    const lanes = Math.max(3, Math.min(9, Math.floor(require('os').cpus().length / 3)));
    const [rest] = await Promise.all([first.run('(' + checks + ')(undefined, ' + JSON.stringify(NAMED) + ')'), ...Array.from({ length: lanes }, some)]);
    // The worker loads the files of the page, so it knows nothing of a stand-in.
    if (found.some((f) => !f.length) || drawn.some((d) => !d || !d.length)) errors.push('a part of the check said nothing');
    list.push(...found.flat(), ...drawn.flat(), ...rest, ...(force ? [] : await first.run('(' + beside + ')()')));
    errors.push(...first.errors);
    for (const [ok, what] of list) console.log((ok ? 'ok    ' : 'FAIL  ') + what);
    for (const e of errors) console.log('ERROR ' + e);
    const bad = list.filter((l) => !l[0]).length + errors.length;
    console.log(bad ? bad + ' wrong' : 'All ' + list.length + ' fine.');
    if (bad) process.exitCode = 1;
  }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
