'use strict';
// What a phone may say. Every message is checked field by field and copied into
// a new object, so nothing a phone sends is ever merged into the game.
const { FS, TOP } = require('./sim');
const BY = ['unknown', 'keyboard', 'pad', 'touch', 'mixed'];

const NAME_MAX = 12; // characters you can see
const SEG = new Intl.Segmenter('en', { granularity: 'grapheme' });
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const str = (v, max) => typeof v === 'string' && v.length <= max;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const MOVES = ['punch', 'block', 'dodge'];

// A name safe to draw: no control, direction-changing or invisible characters,
// no stacks of accents, at most 12 characters.
function cleanName(s) {
  const plain = s
    .slice(0, 200)
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cs}\p{Cn}\u00ad\u061c\u115f\u1160\u180e\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff\uffa0\ufff9-\ufffb]|[\u{e0000}-\u{e007f}]/gu, '')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  let out = '';
  let n = 0;
  for (const g of SEG.segment(plain)) {
    if (n++ >= NAME_MAX || out.length + g.segment.length > 48) break;
    out += g.segment;
  }
  out = out.trim();
  // Only joiners and accents would draw as nothing.
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(out) ? out : '';
}

const READ = {
  join: (o) => int(o.v, 0, 1e9) && str(o.code, 16) && str(o.name, 200) && str(o.key, 64)
    && { v: o.v, code: o.code, name: cleanName(o.name), key: /^[A-Za-z0-9_-]{32}$/.test(o.key) ? o.key : '', back: o.back === true },
  new: (o) => int(o.v, 0, 1e9) && str(o.name, 200) && { v: o.v, name: cleanName(o.name), key: '' },
  name: (o) => str(o.name, 200) && { name: cleanName(o.name) },
  team: (o) => int(o.team, -1, 1) && { team: o.team },
  set: (o) => typeof o.k === 'string' && Object.hasOwn(TOP, o.k) && int(o.v, 0, TOP[o.k]) && { k: o.k, v: o.v },
  crew: (o) => (o.d === 1 || o.d === -1) && { d: o.d },
  go: () => ({}),
  lobby: () => ({}),
  pause: () => ({}),
  away: () => ({}),
  bye: () => ({}),
  dpick: (o) => int(o.i, 0, FS.STARS.length - 1) && int(o.n, 0, 64) && { i: o.i, n: o.n },
  i: (o) => {
    const d = o.d;
    if (!Array.isArray(d) || d.length < 5 || d.length > 6) return null;
    const bar = d.length === 6 ? d[5] : -1;
    if (!num(d[0]) || !num(d[1]) || !int(d[2], 0, 31) || !int(d[3], 0, 31) || !(d[4] === null || num(d[4])) || !num(bar)) return null;
    if (o.a !== undefined && !int(o.a, 0, Number.MAX_SAFE_INTEGER)) return null;
    let mx = clamp(d[0], -1, 1);
    let my = clamp(d[1], -1, 1);
    // A stick goes one unit far in any direction (js/core.js): more would be a faster diagonal.
    const far = Math.hypot(mx, my);
    if (far > 1.02) { // past what rounding to two places can make of a full stick
      mx /= far;
      my /= far;
    }
    return { d: [mx, my, d[2], d[3], d[4] === null ? null : clamp(d[4], -1, 1), clamp(bar, -1, 10)] };
  },
  rec: (o) => typeof o.on === 'boolean' && BY.includes(o.by) && { on: o.on, by: o.by },
  h: (o) => {
    const mv = o.mv === undefined ? null : o.mv;
    return int(o.x, 0, Number.MAX_SAFE_INTEGER) && (o.at === null || num(o.at)) && (mv === null || MOVES.includes(mv)) && { x: o.x, at: o.at, mv };
  },
  k: (o) => (o.a === undefined || int(o.a, 0, Number.MAX_SAFE_INTEGER)) && (o.p === undefined || int(o.p, 0, 1e9)) && { p: o.p },
};

// The checked message, or null for anything not valid.
function parse(text) {
  let o;
  try {
    o = JSON.parse(text);
  } catch (err) {
    return null;
  }
  if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.t !== 'string' || !Object.hasOwn(READ, o.t)) return null;
  const msg = READ[o.t](o);
  if (!msg) return null;
  msg.t = o.t;
  return msg;
}

module.exports = { parse, cleanName };
