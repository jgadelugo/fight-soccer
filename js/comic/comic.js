'use strict';
// Comic players, prototype: the one decision between the old drawing and the new one.
// The preview server makes js/render.js ask Comic.figure first; false means: draw the old figure.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});

  // on: the new drawings. mode: 'cached' sprites or the 'live' skeleton. generic: also whoever has no
  // drawing of his own. sticks: show the joints on top. blend: glide from one action into the next.
  const set = (Comic.set = Object.assign({ on: true, mode: 'cached', generic: false, sticks: false, fx: true, blend: true }, Comic.set));
  // What was drawn how, since the last Comic.count.clear(): for the panel and the measurements.
  const count = (Comic.count = {
    live: 0, cached: 0, blended: 0, old: 0, missing: {},
    clear() {
      count.live = count.cached = count.blended = count.old = 0;
      count.missing = {};
    },
  });

  const pals = new Map();
  function palette(who, look, kit, gk, big) {
    const id = who.id + look.skin + look.hair + look.hc + (look.beard || '') + (look.stache || '') + (look.id || look.n || '') + (look.bootc || '') + kit.c1 + kit.c2 + kit.shorts + kit.socks + !!kit.stripes + !!gk + (look.acc ? look.acc + look.ac : '') + (look.emblem || '') + !!big;
    let p = pals.get(id);
    if (!p) {
      if (pals.size > 200) pals.clear(); // somebody is trying out colours
      pals.set(id, (p = Comic.Cast.palette(who, look, kit, gk, big)));
    }
    return p;
  }
  Comic.paletteOf = palette;

  // Device pixels for one figure unit, whatever the scaling around it.
  Comic.px = function (ctx) {
    const t = ctx.getTransform();
    return Math.sqrt(Math.abs(t.a * t.d - t.b * t.c));
  };
  Comic.lod = (px) => (px < 2.2 ? 0 : 1);

  // One figure at a moment of a clip, on the skeleton.
  Comic.live = function (ctx, who, pal, clip, u, o) {
    return drawn(ctx, who, pal, Comic.Clips.pose(clip, u, who), o);
  };
  function drawn(ctx, who, pal, pose, o) {
    const J = Comic.Rig.solve(pose, who.build);
    if (o && o.face) J.pose = Object.assign({}, J.pose, { face: o.face });
    Comic.Body.draw(ctx, J, who, pal, o || {});
    if (set.sticks) Comic.Rig.sticks(ctx, J, { w: 1 });
    return J;
  }

  // ---- from one action into the next
  // The director says where a player is now and remembers nothing. What was on the screen a moment ago
  // is remembered here, for the drawing alone: the match never sees it. It goes by the match's own
  // time, so a pause holds it, and after a jump (a replay, a new match) it starts afresh.
  const last = new Map(); // by the player's place in the list
  const GLIDE = 0.13; // seconds
  const QUICK = { shoot: 0.045, pass: 0.045, throw: 0.045, punch: 0.05 }; // these have to land on time
  const TURNED = { slide: 1, down: 1, dive: 1, tuck: 1, spin: 1 }; // the renderer lays the figure down by itself
  const FLIP = 0.1;
  const ease = (t) => t * t * (3 - 2 * t);
  const near = (a, b) => a + 360 * Math.round((b - a) / 360); // an arm takes the short way
  function between(a, b, t) {
    const from = Object.assign({}, a, { armN: [near(a.armN[0], b.armN[0]), a.armN[1], a.armN[2]], armF: [near(a.armF[0], b.armF[0]), a.armF[1], a.armF[2]] });
    const p = Object.assign({}, Comic.Rig.lerp(from, b, t));
    for (const k of ['longN', 'longF']) if (a[k] || b[k]) p[k] = (a[k] || 1) + ((b[k] || 1) - (a[k] || 1)) * t;
    return p;
  }
  // The pose to draw instead of the clip's own, or null; and how far he has turned round, 0 to 1.
  // f.src: whom f.p is a copy of (TRIPLE CHIPI). All three are one player here, or the one who turns
  // and glides would be the real one. Whoever is drawn first moves on; the others, at the same moment of
  // the match, get the very same.
  function glide(f, who, st) {
    const i = f.p && f.m && f.m.players ? f.m.players.indexOf(f.src || f.p) : -1;
    if (i < 0 || !Number.isFinite(f.m.time)) return null;
    const t = f.m.time;
    let s = last.get(i);
    if (s && s.t === t && s.m === f.m.players && s.who === who && s.clip === st.clip && s.u === st.u && s.dir === f.p.dir) return s;
    if (!s || s.who !== who || t < s.t || t - s.t > 0.1) last.set(i, (s = { who, clip: st.clip, u: st.u, t, from: null, t0: 0, dur: 0, dir: f.p.dir, t1: -9 }));
    s.m = f.m.players;
    if (s.dir !== f.p.dir) {
      s.dir = f.p.dir;
      s.t1 = s.t;
    }
    if (s.clip !== st.clip) {
      s.from = TURNED[s.clip] || TURNED[st.clip] ? null : s.pose || Comic.Clips.pose(s.clip, s.u, who);
      s.t0 = s.t;
      s.dur = QUICK[st.clip] || GLIDE;
    }
    s.clip = st.clip;
    s.u = st.u;
    s.t = t;
    const k = s.from ? (t - s.t0) / s.dur : 1;
    if (k >= 1) s.from = null;
    s.pose = s.from ? between(s.from, Comic.Clips.pose(st.clip, st.u, who), ease(k)) : null;
    s.flip = Math.min(1, (t - s.t1) / FLIP);
    return s;
  }

  // Nothing is remembered: the graphics are turned off.
  Comic.forget = function () {
    last.clear();
    pals.clear();
    rooms.clear();
    crowns.clear();
    tops.clear();
    drop(ruler);
    drop(spare);
    ruler = null;
    spare = null;
  };
  // Safari keeps the memory of a canvas until it is this small, dropped or not.
  const drop = (c) => {
    if (c) c.width = c.height = 0;
  };
  // Bytes of the canvas somebody seen through is painted on, for whoever counts the memory.
  Comic.spareBytes = () => (spare ? spare.width * spare.height * 4 : 0);

  // ---- the room a head takes
  // His head with its hair and what it wears, over the whole of the pose he waits in: left, top, right
  // and bottom in figure units, feet at 0 and facing +x. The maker frames its small buttons by it
  // (js/workshop.js). Measured off the drawing itself, once: colours and a beard do not change it.
  // wears: measured with each of these on in turn (js/legends.js ACCS), all in one room.
  // null: this is not somebody drawn here.
  const rooms = new Map();
  let ruler = null;
  // The ruler: one pixel a figure unit, feet at (x, y). Four moments of the wait, a unit to spare all
  // round and two more below, where a beard may hang.
  const RULER = { w: 130, h: 160, x: 65, y: 165, times: 4, spare: 1, beard: 2 };
  function drawnHere(look) {
    if (!set.on || !Comic.Cast || !Comic.Body) return null;
    const who = Comic.Cast.of(look);
    return who && (set.generic || !who.generic) ? who : null;
  }
  // The ruler with something on it, handed to read() as pixels. It holds no memory between two of these.
  function measure(w, h, paint, read) {
    if (!ruler) ruler = document.createElement('canvas');
    try {
      ruler.width = w; // also takes back whatever a broken drawing left
      ruler.height = h;
      const g = ruler.getContext('2d', { willReadFrequently: true });
      paint(g);
      return read(g.getImageData(0, 0, w, h).data);
    } finally {
      drop(ruler);
    }
  }
  Comic.room = function (look, kit, wears) {
    wears = wears || [look.acc || ''];
    const bare = Object.assign({}, look, { beard: '', stache: false, acc: '' });
    const who = drawnHere(bare);
    if (!who) return null;
    const id = who.id + '/' + wears.join();
    let room = rooms.get(id);
    if (room) return room;
    const { w, h, x, y, times, spare, beard } = RULER;
    const head = palette(who, bare, kit, false, false);
    const worn = wears.filter((acc) => acc && acc !== 'none').map((acc) => palette(who, Object.assign({}, bare, { acc }), kit, false, false));
    const clip = Comic.Clips.of(who, 'idle');
    const size = who.size || 1;
    let [x0, y0, x1, y1] = [w, h, 0, 0];
    measure(
      w,
      h,
      (g) => {
        for (let i = 0; i < times; i++) {
          const J = Comic.Rig.solve(Comic.Clips.pose(clip, i / times, who), who.build);
          g.setTransform(size, 0, 0, size, x, y);
          Comic.Body.head(g, J, who, head, 0, 'back');
          Comic.Body.head(g, J, who, head, 0, 'front');
          if (!Comic.Wear) continue;
          // What he wears, alone, where his head has it (js/comic/art/body.js).
          g.translate(J.head[0], J.head[1]);
          g.rotate(J.nod);
          g.scale(J.build.head || 1, J.build.head || 1);
          for (const pal of worn) Comic.Wear.head(g, who, pal, J.pose.face, 0);
        }
      },
      (a) => {
        for (let j = 0, i = 3; j < h; j++) {
          for (let c = 0; c < w; c++, i += 4) {
            if (a[i] < 96) continue;
            if (c < x0) x0 = c;
            if (c >= x1) x1 = c + 1;
            if (j < y0) y0 = j;
            y1 = j + 1;
          }
        }
      }
    );
    if (x1 <= x0) return null;
    room = { x0: x0 - x - spare, y0: y0 - y - spare, x1: x1 - x + spare, y1: y1 - y + spare + beard };
    if (rooms.size > 300) rooms.clear();
    rooms.set(id, room);
    return room;
  };

  // ---- how high somebody reaches
  // The top edge of a head with its hair and wear, from the point it turns about, not nodding: column
  // by column, as [x, y] in figure units before his size. Measured once for each head.
  const crowns = new Map();
  function crown(who, look, kit) {
    const id = who.id + '/' + (look.acc || '');
    let edge = crowns.get(id);
    if (edge) return edge;
    const { w, x } = RULER;
    const y = 100; // the turning point: that many units clear above it
    const pal = palette(who, look, kit, false, false);
    edge = [];
    measure(
      w,
      y,
      (g) => {
        // Hair swings: two moments of his waiting and two of his run.
        for (let i = 0; i < 4; i++) {
          const clip = i < 2 ? Comic.Clips.of(who, 'idle') : 'sprint';
          const J = Comic.Rig.solve(Comic.Clips.pose(clip, (i % 2) / 2, who), who.build);
          const still = Object.assign({}, J, { head: [0, 0], nod: 0 });
          g.setTransform(1, 0, 0, 1, x, y);
          Comic.Body.head(g, still, who, pal, 0, 'back');
          Comic.Body.head(g, still, who, pal, 0, 'front');
        }
      },
      (a) => {
        for (let c = 0; c < w; c++) {
          for (let j = 0; j < y; j++) {
            if (a[(j * w + c) * 4 + 3] < 96) continue;
            edge.push([c - x, j - y - RULER.spare]);
            break;
          }
        }
      }
    );
    if (crowns.size > 300) crowns.clear();
    crowns.set(id, edge);
    return edge;
  }
  // The highest anything of him gets in any of these poses (js/render.js names them), in figure units
  // from the feet, so below zero. The head as drawn above, set on the skeleton; hands, feet and wings
  // from the joints. The maker keeps him clear of its words by it. null: not somebody drawn here.
  const tops = new Map();
  Comic.top = function (look, kit, poses) {
    const who = drawnHere(look);
    if (!who) return null;
    const id = who.id + '/' + (look.acc || '') + '/' + poses.join();
    let top = tops.get(id);
    if (top !== undefined) return top;
    const edge = crown(who, look, kit);
    top = 0;
    for (const pose of poses) {
      for (let i = 0; i < 12; i++) {
        const st = Comic.Director.pick({ look, pose, t: 0, a: 0 });
        if (!st) break;
        const J = Comic.Rig.solve(Comic.Clips.pose(st.clip, pose === 'kick' ? st.u : i / 12, who), who.build);
        const sin = Math.sin(J.nod);
        const cos = Math.cos(J.nod);
        for (const [x, y] of edge) top = Math.min(top, J.head[1] + x * sin + y * cos);
        for (const n of ['N', 'F']) top = Math.min(top, J['wrist' + n][1] - 9, J['toe' + n][1] - 6, J['ankle' + n][1] - 6);
        if (look.acc === 'wings') top = Math.min(top, J.neck[1] - WINGS);
      }
    }
    top *= who.size || 1;
    if (tops.size > 300) tops.clear();
    tops.set(id, top);
    return top;
  };
  const WINGS = 38; // how far wings stand above the neck

  // A confirmed punch: short ink slashes off the fist, for as long as the fist is out. Never on a miss.
  function impact(ctx, who, st) {
    const J = Comic.Rig.solve(Comic.Clips.pose(st.clip, st.u, who), who.build);
    const h = J.wristN;
    const k = who.size || 1; // Body and Frames scale themselves
    ctx.save();
    ctx.scale(k, k);
    ctx.translate(h[0] + 9, h[1]);
    for (const [w, c] of [[4.6, '#14100e'], [2, '#fff4c2']]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const a of [-1.15, -0.55, 0, 0.55, 1.15]) {
        const far = Math.abs(a) > 1 ? 8 : a ? 12 : 10;
        ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
        ctx.lineTo(Math.cos(a) * far, Math.sin(a) * far);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- somebody who is seen through
  // Painted straight on at an opacity below 1, every layer of him would show the ones under it. So he
  // is painted whole on a spare canvas and that picture is put down once, as a kept frame is. There is
  // one such canvas for everybody: it grows to the biggest that was wanted, never past the picture he
  // is drawn into, and goes with the graphics.
  let spare = null;
  let painting = false; // the spare canvas is in use
  function together(ctx, who, pal, paint) {
    if (!ctx.globalAlpha) return;
    const t = ctx.getTransform();
    const b = Comic.Body.box(who);
    const more = pal.big ? 80 : 24; // a big head and the slashes of a punch reach further
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const x of [b.x - more, b.x + b.w + more]) {
      for (const y of [b.y - more, b.y + b.h + more]) {
        const px = t.a * x + t.c * y + t.e;
        const py = t.b * x + t.d * y + t.f;
        x0 = Math.min(x0, px);
        y0 = Math.min(y0, py);
        x1 = Math.max(x1, px);
        y1 = Math.max(y1, py);
      }
    }
    // Whole device pixels, or his edges would come out softer than painted straight on.
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    const w = Math.min(ctx.canvas.width, Math.ceil(x1)) - x0;
    const h = Math.min(ctx.canvas.height, Math.ceil(y1)) - y0;
    if (!(w > 0 && h > 0)) return; // all of him is off the picture
    // Somebody seen through who is drawn while another is being painted gets a canvas of his own.
    const own = painting;
    const c = (!own && spare) || document.createElement('canvas');
    if (!own) spare = c;
    if (c.width < w) c.width = w;
    if (c.height < h) c.height = h;
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(t.a, t.b, t.c, t.d, t.e - x0, t.f - y0);
    painting = true;
    try {
      paint(g);
    } catch (e) {
      drop(c); // it is full of saves and clips that were never taken back
      if (!own) spare = null;
      throw e;
    } finally {
      painting = own;
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (c.width) ctx.drawImage(c, 0, 0, w, h, x0, y0, w, h); // 0: everything was let go meanwhile
    ctx.restore();
    if (own) drop(c);
  }

  // How far his head is from where the round figure has it, in the pose he waits in.
  const shifts = new Map();
  function shift(who) {
    let s = shifts.get(who.id);
    if (!s) {
      const J = Comic.Rig.solve(Comic.Clips.pose(Comic.Clips.of(who, 'idle'), 0, who), who.build);
      const h = Comic.Rig.add(J.head, Comic.Rig.turn(3.5, -5, J.nod));
      const k = who.size || 1;
      shifts.set(who.id, (s = [h[0] * k - 1.5, h[1] * k + 71]));
    }
    return s;
  }

  const calm = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  Object.defineProperty(set, 'calm', { enumerable: true, get: () => calm.matches }); // the clips keep still loops still

  Comic.figure = function (ctx, f) {
    if (!set.on || !Comic.Cast || !Comic.Director) return count.old++, false;
    let who = Comic.Cast.of(f.look);
    if (who && who.generic && !set.generic) who = null;
    const st = who && Comic.Director.read(f);
    if (!st) {
      count.old++;
      if (who) count.missing[f.pose] = (count.missing[f.pose] || 0) + 1;
      return false;
    }
    const pal = palette(who, f.look, f.kit, f.gk, f.big);
    ctx.save();
    if (f.portrait) ctx.translate(-shift(who)[0], -shift(who)[1]);
    const o = { lod: Comic.lod(Comic.px(ctx)), gk: !!f.gk, face: st.face === 'set' && who.mood === st.clip ? undefined : st.face, live: !!st.live, mane: f.mane || 0 };
    const g = set.blend ? glide(f, who, st) : null;
    // The three stand at three depths. One size of kept picture and one weight of line for them all:
    // that of the biggest, as it was a picture ago.
    if (g && f.m.trip && f.m.trip.p === (f.src || f.p)) {
      const px = Comic.px(ctx);
      if (g.at !== g.t) {
        g.px = Math.max(px, g.most || 0);
        g.most = 0;
        g.at = g.t;
      }
      g.most = Math.max(g.most, px);
      o.px = g.px;
      o.lod = Comic.lod(g.px);
    }
    if (g && g.flip < 1 && !calm.matches && !TURNED[st.clip]) ctx.scale(0.5 + 0.5 * ease(g.flip), 1);
    const glided = g && g.pose;
    const hit = st.hit && set.fx && !calm.matches;
    const faint = ctx.globalAlpha < 1 && !!ctx.canvas;
    // A kept picture is one picture already, unless slashes have to go over it.
    if (!glided && !o.live && !(faint && hit) && set.mode === 'cached' && !set.sticks && Comic.Frames && Comic.Frames.draw(ctx, who, pal, st.clip, st.u, o)) {
      count.cached++;
      if (hit) impact(ctx, who, st);
    } else {
      const paint = (c) => {
        if (glided) drawn(c, who, pal, g.pose, o);
        else Comic.live(c, who, pal, st.clip, st.u, o);
        if (hit) impact(c, who, st);
      };
      if (faint) together(ctx, who, pal, paint);
      else paint(ctx);
      count.live++;
      if (glided) count.blended++;
    }
    ctx.restore();
    return true;
  };
})();
