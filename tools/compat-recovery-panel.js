'use strict';
// Headless check of the SAVES panel of js/save.js: what it says, what it asks first, and
// that a second press does nothing. A pretend screen that knows the panel's buttons only.
//   node tools/compat-recovery-panel.js
const game = require('./headless.js');
const K = require('./compatkit.js');
let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 400)));
}
const KEY = K.KEYS;

// The game with a panel that can be read and pressed.
function screen(mem, o) {
  o = o || {};
  let clock = 1000;
  let reloads = 0;
  let panel = null;
  const says = { text: '', bad: false };
  const made = (tag, attrs, cls) => {
    const heard = [];
    return {
      cls, dataset: { i: /data-i="(\d+)"/.test(attrs) ? RegExp.$1 : undefined }, value: '', files: [],
      addEventListener: (k, f) => heard.push([k, f]), focus() {}, select() {}, click() {},
      press: () => heard.filter((h) => h[0] === 'click').forEach((h) => h[1]({})),
      classList: { toggle: (n, on) => (says.bad = on) },
    };
  };
  const div = () => {
    let html = '';
    let parts = [];
    const msg = {
      classList: { toggle: (n, on) => (says.bad = on) },
      set textContent(t) { says.text = t; },
      get textContent() { return says.text; },
    };
    return {
      style: {}, addEventListener() {}, remove() {},
      set innerHTML(t) {
        html = t;
        says.text = '';
        parts = [...t.matchAll(/<(button|textarea|input)([^>]*)>/g)].map((m) => made(m[1], m[2], ((/class="([^"]*)"/.exec(m[2]) || [])[1] || m[1]).split(' ')));
      },
      get innerHTML() { return html; },
      querySelector: (q) => (q === '.msg' ? msg : parts.find((p) => p.cls.includes(q.replace('.', ''))) || null),
      querySelectorAll: (q) => parts.filter((p) => p.cls.includes(q.replace('.', ''))),
    };
  };
  const w = game({
    store: mem,
    now: () => clock,
    browser(w) {
      const plain = w.document.createElement;
      w.document.createElement = (tag) => (tag === 'div' ? (panel = div()) : plain(tag));
      w.location.reload = () => reloads++;
      w.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
      if (o.browser) o.browser(w);
    },
  });
  w.FS.Save.open();
  return {
    w,
    says,
    reloads: () => reloads,
    text: () => panel.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '),
    has: (q) => !!panel.querySelector(q),
    type: (t) => (panel.querySelector('textarea').value = t),
    // A press, long enough after the last page came up.
    press(q, i) {
      clock += 1000;
      const b = panel.querySelectorAll(q)[i || 0];
      if (b) b.press();
      return !!b;
    },
  };
}
const held = (mem) => JSON.stringify([KEY.legends, KEY.practice, KEY.classic, KEY.rookie].map((k) => mem[k] || null));
const codeOf = (name) => {
  const d = K.device(K.get(name).store);
  return d.S.toCode(d.S.collect(d.w.localStorage));
};

{
  const mem = K.get('ven/veteran').store;
  const was = held(mem);
  let p = screen(mem);
  p.type(codeOf('w3b/veteran'));
  p.press('.use');
  ok('a code is shown before it is used', /USE THIS COPY\?/.test(p.text()) && held(mem) === was);
  p.press('.yes');
  const restored = held(mem);
  p.press('.yes');
  p.press('.yes');
  ok('pressing USE IT again and again restores once', p.reloads() === 1 && restored !== was);
  p = screen(mem);
  ok('after a reload there is an undo', /UNDO LAST RESTORE/.test(p.text()));
  p.press('.undo');
  ok('nothing earned since: it just undoes', p.reloads() === 1 && held(mem) === was);
  p.press('.undo');
  ok('a double press does not undo the undo', p.reloads() === 1 && held(mem) === was);
  p = screen(mem);
  ok('after an undo the button says what it would do', /PUT THE COPY BACK/.test(p.text()));
  p.press('.undo');
  ok('and does it', held(mem) === restored);
  // Earned since: it asks, and CANCEL changes nothing.
  const d = K.device(mem);
  const c = d.open('classic');
  const l = JSON.parse(mem[KEY.legends]);
  mem[KEY.legends] = JSON.stringify(Object.assign(l, { best: l.best + 9 }));
  const now = held(mem);
  p = screen(mem);
  p.press('.undo');
  ok('something earned since: it asks first', c.how === 'ok' && /UNDO THE RESTORE\?/.test(p.text()) && /Legends:/.test(p.text()) && held(mem) === now && !p.reloads(), p.text());
  p.press('.no');
  ok('CANCEL changes nothing', /SAVES/.test(p.text()) && held(mem) === now);
  p.press('.undo');
  p.press('.yes');
  ok('and yes undoes', p.reloads() === 1 && held(mem) === was);
}
{
  const mem = K.get('w1/both').store;
  const current = mem[KEY.rookie];
  const aside = mem[KEY.aside];
  mem[KEY.rookie + '.bad'] = '{"v":9,"rules":"rookie"}';
  let p = screen(mem);
  ok('what is kept aside is on show, the unreadable one too', /Kept from before:/.test(p.text()) && /cannot read/.test(p.text()) && /BRING IT BACK/.test(p.text()) && /PUT IT BACK/.test(p.text()), p.text());
  p.press('.swap');
  p.press('.swap');
  ok('a double press on BRING IT BACK brings it back once', mem[KEY.rookie] === aside && mem[KEY.aside] === current && p.reloads() === 1);
  p = screen(mem);
  p.press('.swap', 1);
  ok('PUT IT BACK puts the unreadable one back, and keeps the other', mem[KEY.rookie] === '{"v":9,"rules":"rookie"}' && Object.values(mem).includes(aside));
}
{
  const mem = K.get('ven/veteran').store;
  const p = screen(mem);
  p.type(codeOf('w3b/veteran'));
  p.press('.use');
  const was = JSON.stringify(mem);
  p.w.breakStore = true;
  p.press('.yes');
  ok('no room: it says so, and it is true', /Nothing was changed/.test(p.says.text) && p.says.bad && JSON.stringify(mem) === was && !p.reloads(), p.says.text);
}
{
  const mem = K.get('ven/veteran').store;
  const was = held(mem);
  let writes = 99;
  const p = screen(mem, {
    browser(w) {
      const set = w.localStorage.setItem;
      w.localStorage.setItem = (k, v) => {
        if (writes-- <= 0) throw new Error('stopped');
        set(k, v);
      };
    },
  });
  p.type(codeOf('w3b/veteran'));
  p.press('.use');
  writes = 2;
  p.press('.yes');
  ok('stopped part way: it does not say nothing changed', /part way/.test(p.says.text) && /UNDO LAST RESTORE/.test(p.says.text) && p.has('.undo'), p.says.text);
  const q = screen(mem);
  q.press('.undo');
  if (q.has('.yes')) q.press('.yes');
  ok('and UNDO gets the saves back', held(mem) === was);
}
{
  const no = () => {
    throw new Error('blocked');
  };
  const p = screen({}, { browser: (w) => (w.localStorage = { getItem: no, setItem: no, removeItem: no }) });
  ok('blocked storage is not called an empty device', /will not let the game read your saves/.test(p.text()) && !/nothing yet/.test(p.text()), p.text());
}
{
  const p = screen({});
  p.w.FS.App.prac.pad = 'x'.repeat(1600000);
  p.w.FS.App.prac.best = 3;
  p.press('.code');
  ok('a copy too big to read back is not made, and it says so', /too big/.test(p.says.text) && p.says.bad, p.says.text);
}

console.log(bad ? bad + ' FAILED' : 'OK');
process.exitCode = bad ? 1 : 0;
