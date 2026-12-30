'use strict';
// A sheet of sprites out of the same skeleton and clips the match uses: a transparent PNG and a JSON.
//   node tools/comic/sheet.js <who|all> <clip|all> [--kit rio|bue|...] [--px 4] [--out folder] [--gk] [--stand-in]
//   node tools/comic/sheet.js pipoca shoot --px 6 --out docs/art/round-3/sheets
// who: pipoca, oscar, chipi. kit: the id of a team in js/data.js. px: pixels a unit (he is about 80 units tall).
// The JSON, all in pixels of the PNG:
//   clips[id] = { loop, secs, marks, frames: [{ x, y, w, h, px, py, ms, u, mark?, toeN, toeF, wristN, wristF, head }] }
//   px, py: the middle between his feet on the ground, from the frame's corner. Put that on the pitch.
//   The points are from the same corner. A frame is never mirrored: turn it round when it is drawn.
// The game does not use these files. They are for an artist, another tool or a look. Development only.
const fs = require('fs');
const path = require('path');
const { stage } = require('./shot.js');
const { ready } = require('./framecheck.js');

const args = process.argv.slice(2);
const opt = (name, d) => (args.includes(name) ? args[args.indexOf(name) + 1] : d);
const flat = args.filter((a, i) => !a.startsWith('--') && !['--kit', '--px', '--out'].includes(args[i - 1]));

// Runs in the page. One clip lies in the order it is played; many are packed, the tall ones first.
function draw(id, clip, kit, k, gk) {
  const FS = window.FS;
  const C = FS.Comic;
  const F = C.Frames;
  const a = window.actors().find((q) => q.who.id === id);
  if (!a) throw new Error('nobody called ' + id);
  const def = FS.TEAMS.find((t) => t.id === kit);
  if (!def) throw new Error('no team ' + kit + ': ' + FS.TEAMS.map((t) => t.id).join(' '));
  const dress = gk ? { c1: def.gk, c2: '#18181f', shorts: '#18181f', socks: def.gk } : def; // kitOf in js/render.js
  const pal = C.Cast.palette ? C.Cast.palette(a.who, a.look, dress, gk) : C.Kit.palette(a.look, dress, gk);
  const L = C.Clips.LIST;
  if (clip !== 'all' && !L[clip]) throw new Error('no clip ' + clip + ': ' + Object.keys(L).join(' '));
  const all = [];
  for (const n of clip === 'all' ? Object.keys(L) : [clip]) F.cuts(n).forEach((u, i) => all.push({ n, i, f: F.loose(a.who, pal, n, i, { k, gk }) }));
  const GAP = 2;
  const area = all.reduce((s, q) => s + (q.f.w + GAP) * (q.f.h + GAP), 0);
  const W = Math.min(8192, Math.max(Math.ceil(Math.sqrt(area) * 1.1), ...all.map((q) => q.f.w + 2 * GAP)));
  let x = GAP;
  let y = GAP;
  let row = 0;
  for (const q of clip === 'all' ? all.slice().sort((p, r) => r.f.h - p.f.h) : all) {
    if (x + q.f.w + GAP > W) {
      x = GAP;
      y += row + GAP;
      row = 0;
    }
    q.x = x;
    q.y = y;
    x += q.f.w + GAP;
    row = Math.max(row, q.f.h);
  }
  const page = document.createElement('canvas');
  page.width = W;
  page.height = y + row + GAP;
  if (page.height > 16384) throw new Error('too big for one sheet: fewer clips or a smaller --px');
  const ctx = page.getContext('2d');
  const clips = {};
  const size = a.who.size || 1;
  for (const q of all) {
    const f = q.f;
    ctx.drawImage(f.pic, q.x, q.y);
    const c = L[q.n];
    const cuts = F.cuts(q.n);
    const J = C.Rig.solve(C.Clips.pose(q.n, f.u, a.who), typeof a.who.build === 'string' ? C.Rig.BUILDS[a.who.build] : a.who.build);
    const at = (p) => [+(f.ox + p[0] * k * size).toFixed(1), +(f.oy + p[1] * k * size).toFixed(1)];
    const next = c.loop ? (q.i + 1 < cuts.length ? cuts[q.i + 1] : 1) : q.i + 1 < cuts.length ? cuts[q.i + 1] : f.u;
    const out = { x: q.x, y: q.y, w: f.w, h: f.h, px: f.ox, py: f.oy, ms: Math.round((next - f.u) * c.secs * 1000), u: +f.u.toFixed(4) };
    for (const m in c.marks || {}) if (F.nearest(q.n, c.marks[m]) === q.i) out.mark = out.mark ? out.mark + ' ' + m : m;
    for (const p of ['toeN', 'toeF', 'wristN', 'wristF', 'head']) out[p] = at(J[p]);
    (clips[q.n] = clips[q.n] || { label: c.label, loop: !!c.loop, secs: +c.secs.toFixed(3), marks: c.marks || {}, frames: [] }).frames[q.i] = out;
    f.pic.width = 0;
  }
  return { png: page.toDataURL('image/png').split(',')[1], meta: { who: id, kit, keeper: gk, unit: k, width: W, height: page.height, clips } };
}

if (require.main === module) {
  const [who, clip] = flat;
  if (!who || !clip) {
    console.log('node tools/comic/sheet.js <pipoca|oscar|chipi|all> <clip|all> [--kit rio] [--px 4] [--out folder] [--gk]');
    process.exit(1);
  }
  const kit = opt('--kit', 'rio');
  const px = Number(opt('--px', 4));
  const dir = path.resolve(opt('--out', '.'));
  if (!(px > 0 && px <= 24)) throw new Error('--px is a number up to 24');
  stage(async (b) => {
    const p = await b.page('stage', { w: 400, h: 300 });
    if (!(await ready(p, args.includes('--stand-in')))) console.log('A stand-in figure: the drawings are not here yet.');
    fs.mkdirSync(dir, { recursive: true });
    for (const id of who === 'all' ? await p.run('window.actors().map((a) => a.who.id)') : [who]) {
      const r = await p.run('(' + draw + ')(' + [id, clip, kit, px, args.includes('--gk')].map((v) => JSON.stringify(v)).join() + ')');
      const name = [id, clip, kit].join('-');
      fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(r.png, 'base64'));
      fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(Object.assign({ image: name + '.png' }, r.meta), null, 1) + '\n');
      const n = Object.values(r.meta.clips).reduce((s, c) => s + c.frames.length, 0);
      console.log(path.join(dir, name + '.png') + '  ' + r.meta.width + 'x' + r.meta.height + ', ' + n + ' frames');
    }
    for (const e of p.errors) console.log('ERROR ' + e);
    if (p.errors.length) process.exitCode = 1;
  }).catch((e) => {
    console.error(String((e && e.message) || e));
    process.exit(1);
  });
}
