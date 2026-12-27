'use strict';
// Two devices playing each other with no screen, no browser and no internet. Not a check
// itself. Every device is the whole game (tools/headless.js) with a pretend PeerJS that
// passes text between them, so what one side says is all the other side ever gets.
//   const kit = require('./peerkit.js')();       // one little internet
//   const a = kit.device({ store, seed, source, search });
//   kit.link(a, b);                               // through the real HOST and JOIN buttons
//   kit.frames(30, a, b);                         // a second, on both at once
//   kit.log                                       // every message: { from, to, msg, bytes }
//   kit.delay = 80                                // milliseconds each way
//   kit.late = 200                                // the host hears this much later that the line is open
//   kit.edit = (msg, from) => msg                 // changes a message on its way, null loses it
//   kit.hurry(a, 5)                               // the host's match has 5 seconds to go
//   kit.cut(a) / kit.silence = true               // the line closes / says nothing more
// docs/legends/play-live-interface.md
const vm = require('vm');
const game = require('./headless.js');

const FRAME = 1000 / 30;
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));

module.exports = function () {
  const kit = { log: [], delay: 0, late: 0, silence: false, edit: null, clock: 0 };
  const peers = {};
  let post = []; // [when, what to do]
  let timers = [];
  let made = 0;
  const later = (fn, ms) => post.push([kit.clock + (ms || 0), fn]);

  // o: { store: what it has saved, seed: its random numbers, source: (file, text) => text, for
  //      a game that is a little different, search: what its address ends in, name,
  //      draw: true to run the drawing of the pitch as well, which takes most of the time }
  kit.device = function (o) {
    o = o || {};
    const store = o.store || {};
    const name = o.name || 'device' + ++made;
    const before = JSON.stringify(store);
    const w = game({
      store,
      source: o.source,
      console: o.console,
      now: () => kit.clock,
      browser(q) {
        q.setTimeout = (fn, ms) => (timers.push([kit.clock + (ms || 0), fn]), timers.length);
        if (o.search) q.location = Object.assign({}, q.location, { search: o.search });
        q.history = { replaceState() {} };
        q.Peer = peerFor(name);
      },
    });
    if (o.seed) {
      let s = 1 + ((o.seed * 7919) % 2147483000);
      vm.runInContext('Math', w).random = () => (s = (s * 48271) % 2147483647) / 2147483647;
    }
    if (!o.draw) w.FS.Render.match = () => {};
    w.read = vm.runInContext('JSON.parse', w); // what arrives is made of the receiver's own objects
    w.device = name;
    w.saved = store;
    w.unsaved = () => JSON.stringify(store) === before; // nothing at all was written
    devices[name] = w;
    return w;
  };
  const devices = {};

  function peerFor(name) {
    class Peer {
      constructor(id) {
        this.id = id || 'joiner-' + name + '-' + kit.clock;
        this.fns = {};
        this.conns = [];
        later(() => {
          if (this.destroyed) return;
          if (peers[this.id]) return this.fire('error', { type: 'unavailable-id' });
          peers[this.id] = this;
          this.fire('open');
        });
      }
      on(e, fn) {
        this.fns[e] = fn;
      }
      fire(e, x) {
        if (this.fns[e]) this.fns[e](x);
      }
      connect(id) {
        const here = conn(name);
        this.conns.push(here);
        later(() => {
          const host = peers[id];
          if (!host) return this.fire('error', { type: 'peer-unavailable' });
          const there = conn(host.name);
          host.conns.push(there);
          here.other = there;
          there.other = here;
          here.open = there.open = true;
          host.fire('connection', there);
          later(() => {
            if (kit.late) later(() => there.fire('open'), kit.late);
            else there.fire('open');
            here.fire('open');
          });
        });
        return here;
      }
      reconnect() {}
      destroy() {
        this.destroyed = true;
        delete peers[this.id];
        for (const c of this.conns) c.close();
      }
    }
    Peer.prototype.name = name;
    return Peer;
  }
  function conn(name) {
    return {
      name,
      open: false,
      fns: {},
      other: null,
      on(e, fn) {
        this.fns[e] = fn;
      },
      fire(e, x) {
        if (this.fns[e]) this.fns[e](x);
      },
      send(msg) {
        if (!this.open || kit.silence) return;
        let text = JSON.stringify(msg);
        if (kit.edit) {
          const q = kit.edit(JSON.parse(text), name);
          if (q === null || q === undefined) return;
          text = JSON.stringify(q);
        }
        const to = this.other;
        kit.log.push({ from: name, to: to.name, msg: JSON.parse(text), bytes: Buffer.byteLength(text) });
        later(() => to.open && to.fire('data', devices[to.name].read(text)), kit.delay);
      },
      close() {
        if (!this.open) return;
        this.open = false;
        const to = this.other;
        later(() => {
          if (!to.open) return;
          to.open = false;
          to.fire('close');
        }, kit.delay);
      },
    };
  }

  // Everything that is due arrives, then every device draws a frame.
  kit.frames = function (n, ...devs) {
    for (let i = 0; i < n; i++) {
      kit.clock += FRAME;
      const due = post.filter((q) => q[0] <= kit.clock);
      post = post.filter((q) => q[0] > kit.clock);
      for (const q of due) q[1]();
      const ring = timers.filter((q) => q[0] <= kit.clock);
      timers = timers.filter((q) => q[0] > kit.clock);
      for (const q of ring) q[1]();
      for (const d of devs) d.FS.App.tick(1 / 30, kit.clock);
    }
  };
  // Until it is so, or false when it never is.
  kit.until = function (yes, max, ...devs) {
    for (let i = 0; i < max; i++) {
      if (yes()) return true;
      kit.frames(1, ...devs);
    }
    return !!yes();
  };
  // The line of this device goes, without a goodbye.
  kit.cut = function (d) {
    const c = d.FS.Net.conn;
    if (c) c.close();
  };

  // ---------------------------------------------------------------- the real buttons
  kit.press = function (d, name) {
    const b = d.FS.UI.BTN[name];
    d.FS.App.tap(b[0] + b[2] / 2, b[1] + b[3] / 2);
  };
  // One step to the right on a row of the setup screen.
  kit.row = function (d, name) {
    const r = d.FS.UI.ROW;
    d.FS.App.tap(r.x + r.w - 40, r.y + d.FS.UI.ROWS.indexOf(name) * r.gap + r.h / 2);
  };
  kit.type = function (d, code) {
    const p = d.FS.UI.PAD;
    for (const ch of code) {
      const i = p.keys.indexOf(ch);
      d.FS.App.tap(p.x + (i % 5) * (p.w + p.gap) + 90, p.y + Math.floor(i / 5) * (p.h + p.gap) + 56);
    }
  };
  // Host and join, to the setup screen of both. False: they did not get there.
  kit.link = function (host, guest) {
    kit.press(host, 'online');
    kit.press(host, 'host');
    kit.frames(5, host, guest);
    kit.press(guest, 'online');
    kit.press(guest, 'join');
    kit.type(guest, host.FS.Net.code);
    kit.frames(20, host, guest);
    return host.FS.App.state === 'setup' && guest.FS.App.state === 'setup';
  };
  // Every pick of a draft, by whoever's turn it is. choose(can, device, team) -> a star.
  kit.draft = function (devs, choose) {
    const open = () => devs.some((d) => d.FS.App.state === 'draft');
    for (let i = 0; i < 2400 && open(); i++) {
      kit.frames(1, ...devs);
      for (const d of devs) {
        const A = d.FS.App;
        const D = d.FS.Draft;
        if (A.state !== 'draft' || A.draft.hold > 0 || !A.draftView().mine.includes(D.side(A.draft))) continue;
        const can = d.FS.STARS.map((s, k) => k).filter((k) => D.can(A.draft, k));
        if (!can.length) continue;
        const k = choose ? choose(can, d, D.side(A.draft)) : can[0];
        if (d.FS.Net.role === 'guest') d.FS.Net.send({ t: 'dpick', i: k, n: A.draft.turn });
        else D.pick(A.draft, k);
        kit.frames(3, ...devs);
        break;
      }
    }
    kit.frames(3, ...devs);
    return devs.every((d) => d.FS.App.state === 'match');
  };
  // Only the clock moves on: everything else about the match is as it was.
  kit.hurry = function (host, secs) {
    const m = host.FS.App.match;
    m.clock = Math.min(m.clock, secs);
  };
  // To the result screen on every device. devs[0] is the host. Nobody touches the controls,
  // so end on a draw (App.cfg.end = 3) or give one side a goal, or a shootout waits for ever.
  kit.play = (devs, max) =>
    kit.until(() => {
      const A = devs[0].FS.App;
      if (A.state === 'match') A.match.skipReplay();
      return devs.every((d) => d.FS.App.state === 'result');
    }, max || 30 * 200, ...devs);

  kit.plain = plain;
  return kit;
};
