'use strict';
// Wave 4A: how strong is every special move, and every player and captain, and why.
// A report, not a check. docs/legends/wave-4a-method.md
//
//   node tools/w4powers.js <part> [n] [--seeds hold] [--json file] [--only a,b] [--level 10]
//
// Two sides of plain players, the same budget, the same level. One of them gets the one
// being measured in place of a plain player. n is seeds: every seed is played twice with
// the sides swapped, and the two matches count as one number. share: his side's wins.
//   stars    the 22 named players, each with his first move
//   versus   each named player against the others in the same place, a new one each seed:
//            both named, both on the same level, both with their first move. 50% is even
//   moves    every other move, beside the first one on the same seeds
//   why      how the computer uses a move: when the meter is his, when he fires, what comes
//            of it, and the same side with the move never used (off), used as soon as
//            the computer likes it (eager) or as soon as it can go off (spam)
//   legends  the five ready builds and the captain's own moves
//   keepers  the keeper moves
//   tackle   the shot moves with the slide tackle allowed or barred during the wind-up
// --team: the captain keeps his own power too, so the meter is shared.
const B = require('./w4kit.js');

const PLAIN = { k: 'none', name: '', tip: '', when: 'auto', time: 0, wait: 1e9 };
const OUTS = ['na', 'nb', 'nc', 'nd'];
const KEEPS = ['ga', 'gb'];

let game = null;
function open() {
  if (game) return game;
  const g = B.open();
  const { FS } = g;
  // Plain players: 75 in everything, no perk and no special.
  const plain = (id, pos) => ({
    id, n: id.toUpperCase(), num: 5, pos, skin: 1, hair: 'short', hc: '#111111', price: 1, perk: {}, perkT: '',
    stats: pos === 'gk' ? { ref: 90, div: 90, thr: 85 } : { spd: 75, sho: 75, pas: 75, skl: 75, str: 75 }, sig: PLAIN,
  });
  FS.STARS.push(plain('na', 'def'), plain('nb', 'fwd'), plain('nc', 'def'), plain('nd', 'fwd'), plain('ga', 'gk'), plain('gb', 'gk'));
  return (game = g);
}

// A captain: one of the five ready builds, or 75 in everything.
function captain(g, preset) {
  const R = g.FS.CareerRules;
  const stats = preset ? Object.assign({}, R.PRESETS[preset].stats) : { spd: 75, sho: 75, pas: 75, skl: 75, str: 75 };
  return Object.assign(g.px.legend(preset || 'Plain', { act: 'blast', fx: 'push', size: 1, cost: 'none' }), { stats, pos: 'fwd' });
}

// job: { key: star id | 'captain', mv, preset, level, policy, seed, swap, team, diag }
function plan(g, job) {
  const { FS } = g;
  const put = (s, id) => {
    const pos = FS.STARS.find((q) => q.id === id).pos;
    if (pos === 'gk') s.gk = id;
    else s.out[pos === 'def' ? 0 : 1] = id;
  };
  const side = (i, mine) => {
    const s = { gk: KEEPS[i], out: [OUTS[i * 2], OUTS[i * 2 + 1]], level: job.level || 10, captain: captain(g, mine && job.preset), mv: {} };
    if (!mine) {
      if (job.foe) put(s, job.foe);
      return s;
    }
    if (job.key !== 'captain') {
      put(s, job.key);
    }
    if (job.mv && job.mv !== FS.MoveList.first(job.key)) s.mv[job.key] = job.mv;
    return s;
  };
  const sides = [side(0, !job.swap), side(1, !!job.swap)];
  return g.px.plan({ sides, difficulty: job.difficulty || 'normal', duration: 90, boss: true });
}

function one(job) {
  const g = open();
  const t = job.swap ? 1 : 0;
  const d = { full: 0, ready: 0, on: 0, asks: 0, can: 0, gf5: 0, ga5: 0, shot5: 0, ours2: 0, theirs2: 0, mates: 0, fired: 0 };
  let me = null;
  const uses = []; // { at, checked2 }
  // A wind-up that somebody stops never reaches fire().
  const def = job.diag && job.mv && g.FS.Moves.DEFS[job.mv];
  const fire = def && def.fire;
  if (def) {
    def.fire = function (m, p, q) {
      if (p === me) d.fired++;
      return fire.apply(this, arguments);
    };
  }
  const rec = B.match(g, {
    seed: job.seed,
    plan: plan(g, job),
    setup(m) {
      me = m.players.find((p) => p.team === t && (job.key === 'captain' ? p.look.legend : p.look.id === job.key));
      // Only the one being measured spends the meter, unless the whole team is asked for.
      for (const p of m.players) if (p !== me && p.look.legend && (!job.team || p.team !== t)) p.sig = PLAIN;
      const real = m.aiSignature;
      m.aiSignature = function (p, dt) {
        if (p !== me) return real.call(this, p, dt);
        if (job.policy === 'off') return false;
        if (job.policy === 'spam') return this.canSignature(p) && this.signature(p, 0, 0);
        if (job.diag && this.meter[t] >= 1) d.asks++;
        return real.call(this, p, job.policy === 'eager' ? 1 : dt); // 1: past the gate every time
      };
      if (job.policy === 'off') {
        const keep = m.keeperSignature;
        m.keeperSignature = function (p) {
          return p === me ? undefined : keep.call(this, p);
        };
      }
      // safe: a slide goes past him while he winds up. open: it can take the ball off him.
      if (job.tackle) {
        const slide = m.slideCheck;
        m.slideCheck = function (p) {
          if (this.ball.owner !== me || me.trick !== 5) return slide.call(this, p);
          const was = { star: me.eff.star, sig: me.sig };
          if (job.tackle === 'safe') me.eff.star = 0.01;
          else me.sig = Object.assign({}, me.sig, { k: 'move' });
          const out = slide.call(this, p);
          me.eff.star = was.star;
          me.sig = was.sig;
          return out;
        };
      }
      const credit = m.credit;
      m.credit = function (p, what, info) {
        if (what === 'special' && p.team === t) {
          if (p === me) uses.push({ at: this.time, gf: false, ga: false, shot: false, two: false });
          else d.mates++;
        }
        const u = uses[uses.length - 1];
        if (u && this.time - u.at <= 5) {
          if (what === 'goal' && info && !info.own) u[info.team === t ? 'gf' : 'ga'] = true;
          if (what === 'shot' && p && p.team === t) u.shot = true;
        }
        return credit.call(this, p, what, info);
      };
    },
    each(m) {
      if (!job.diag) return;
      const dt = 1 / 120;
      const u = uses[uses.length - 1];
      if (u && !u.two && m.time - u.at >= 2) {
        u.two = true;
        const o = m.ball.owner;
        if (o) d[o.team === t ? 'ours2' : 'theirs2']++;
      }
      if (m.phase !== 'play' || me.state === 'bin') return;
      d.on += dt;
      if (m.meter[t] >= 1) {
        d.full += dt;
        if (me.role !== 'gk' && me.state === 'free' && !me.trick && !(me.z > 0) && !(me.dizzy > 0) && !(me.frozen > 0)) {
          d.can += dt; // on his feet with a full meter
          if (me.sig.k === 'move') {
            const q = g.FS.Moves.def(me);
            // Asking the hooks can roll a die (a guarded lane), which only this report sees.
            if (!q.can || q.can(m, me) === '') d.ready += dt;
          } else if (m.canSignature(me)) d.ready += dt;
        }
      }
    },
  });
  if (def) def.fire = fire;
  if (!def) d.fired = uses.length; // no hooks to listen to
  for (const u of uses) {
    d.gf5 += u.gf ? 1 : 0;
    d.ga5 += u.ga ? 1 : 0;
    d.shot5 += u.shot ? 1 : 0;
  }
  const line = (rec.moves || []).find((q) => q.team === t && q.key === job.key) || {};
  const shots = rec.shots.filter((s) => s.team === t && s.mv && (s.kind === 'special' || s.kind === 'star'));
  return {
    won: t ? 1 - rec.won : rec.won, gf: rec.score[t], ga: rec.score[1 - t], uses: uses.length, d,
    good: line.good || 0, goals: line.goals || 0, assists: line.assists || 0, saves: line.saves || 0, wins: line.wins || 0, tracked: line.uses || 0,
    shots: shots.length, scored: shots.filter((s) => s.how === 'goal').length, saved: shots.filter((s) => s.how === 'saved').length, blocked: shots.filter((s) => s.how === 'blocked').length,
    stuck: rec.stuck, nan: rec.nan,
  };
}

if (B.serve(one)) return;

// ---------------------------------------------------------------- the report
const args = B.args();
const part = args._[0];
const N = Number(args._[1]) || 4;
const block = typeof args.seeds === 'string' ? args.seeds : 'tune';
const only = typeof args.only === 'string' ? args.only.split(',') : null;
const level = Number(args.level) || 10;

// rows: [{ name, job, base }] base: the name of the row it is compared with, seed by seed.
async function run(rows) {
  const list = B.seeds(block, N);
  const jobs = [];
  for (const row of rows) {
    list.forEach((seed, i) => {
      const foe = row.field && row.field[i % row.field.length];
      for (const swap of [0, 1]) jobs.push(Object.assign({ level, team: !!args.team }, row.job, { seed, swap, foe }));
    });
  }
  const got = await B.pool(__filename, jobs);
  const out = {};
  rows.forEach((row, r) => {
    const mine = got.slice(r * N * 2, (r + 1) * N * 2);
    const bad = mine.filter((q) => q.stuck || q.nan).length;
    const pair = (f) => list.map((_, i) => (f(mine[2 * i]) + f(mine[2 * i + 1])) / 2);
    const sum = (f) => mine.reduce((a, q) => a + f(q), 0);
    const share = pair((q) => q.won);
    out[row.name] = {
      name: row.name, n: mine.length, bad, list: share, share: B.mean(share), goals: B.mean(pair((q) => q.gf - q.ga)), goalList: pair((q) => q.gf - q.ga),
      uses: sum((q) => q.uses) / mine.length, good: sum((q) => q.good), tracked: sum((q) => q.tracked), made: sum((q) => q.goals), assists: sum((q) => q.assists), saves: sum((q) => q.saves), wins: sum((q) => q.wins),
      shots: sum((q) => q.shots), scored: sum((q) => q.scored), saved: sum((q) => q.saved), blocked: sum((q) => q.blocked),
      d: Object.keys(mine[0].d).reduce((a, k) => ((a[k] = sum((q) => q.d[k]) / mine.length), a), {}),
      against: sum((q) => q.ga) / mine.length, base: row.base,
    };
  });
  return out;
}

const per = (x, n) => (n ? Math.round((100 * x) / n) + '%' : '-');
function table(out) {
  console.log('row                   n  share [95%]        vs base (pts)          goals +-  uses  good  goal  ast  save  win  shots in/kept/blocked');
  for (const r of Object.values(out)) {
    const d = r.base && out[r.base] ? B.diff(r.list, out[r.base].list) : null;
    console.log(r.name.padEnd(20) + String(r.n).padStart(4) + '  ' + B.pct({ v: r.share.v, lo: Math.max(0, r.share.lo), hi: Math.min(1, r.share.hi), n: r.n }).padEnd(18) +
      (d ? B.pts(d) : '-').padEnd(24) + r.goals.v.toFixed(2).padStart(7) + r.uses.toFixed(2).padStart(6) + per(r.good, r.tracked).padStart(6) +
      (r.made / r.n).toFixed(2).padStart(6) + (r.assists / r.n).toFixed(2).padStart(5) + (r.saves / r.n).toFixed(2).padStart(6) + (r.wins / r.n).toFixed(2).padStart(5) +
      (r.shots ? '  ' + [per(r.scored, r.shots), per(r.saved, r.shots), per(r.blocked, r.shots)].join('/') + ' of ' + r.shots : '') + (r.bad ? '  BROKEN ' + r.bad : ''));
  }
}
function whyTable(out) {
  console.log('row                   share  uses  meter full  on feet  ready  asks/use  good  our ball 2s  goal for/against 5s  shot 5s  stopped');
  for (const r of Object.values(out)) {
    const d = r.d;
    const u = r.uses;
    console.log(r.name.padEnd(20) + String(Math.round(r.share.v * 100)).padStart(5) + '%' + u.toFixed(2).padStart(6) + (d.full.toFixed(1) + 's').padStart(10) + (d.can.toFixed(1) + 's').padStart(9) + (d.ready.toFixed(1) + 's').padStart(7) +
      (u ? (d.asks / u).toFixed(0) : '-').padStart(9) + per(r.good, r.tracked).padStart(6) + per(d.ours2, d.ours2 + d.theirs2).padStart(11) + (per(d.gf5, u) + ' / ' + per(d.ga5, u)).padStart(18) + per(d.shot5, u).padStart(9) + per(u - d.fired, u).padStart(9));
  }
}

async function main() {
  const g = open();
  const M = g.FS.MoveList;
  const want = (name) => !only || only.some((w) => name === w || name.indexOf(w) >= 0);
  const stars = M.STARS.filter((id) => !['na', 'nb'].includes(id));
  const rows = [];
  const star = (id) => g.FS.STARS.find((q) => q.id === id);
  if (part === 'stars') {
    for (const id of stars.filter(want)) rows.push({ name: id, job: { key: id } });
  } else if (part === 'versus') {
    for (const id of stars.filter(want)) rows.push({ name: id, job: { key: id }, field: stars.filter((k) => k !== id && star(k).pos === star(id).pos) });
  } else if (part === 'moves' || part === 'keepers') {
    for (const id of stars) {
      if (part === 'keepers' && star(id).pos !== 'gk') continue;
      const all = M.of(id).filter((q) => want(q.id));
      if (!all.length) continue;
      const base = M.first(id);
      rows.push({ name: base, job: { key: id } });
      for (const q of all) if (q.id !== base) rows.push({ name: q.id, job: { key: id, mv: q.id }, base });
    }
  } else if (part === 'why') {
    const policies = typeof args.policy === 'string' ? args.policy.split(',') : ['cpu', 'off', 'eager', 'spam'];
    const all = stars.reduce((a, id) => a.concat(M.of(id).map((q) => q.id)), []);
    for (const id of all.filter((x) => !only || only.includes(x))) {
      const q = M.get(id);
      // Never using it plays the same whichever move he has: asked once, with the first.
      for (const policy of policies) {
        if (policy === 'off' && !only && q.slot !== 1) continue;
        rows.push({ name: id + ' ' + policy, job: { key: q.star, mv: id, policy, diag: true }, base: policy === 'cpu' ? null : id + ' cpu' });
      }
    }
    for (const r of rows) if (r.base && !rows.some((x) => x.name === r.base)) r.base = null;
  } else if (part === 'tackle') {
    // How much of a move is the slide tackle that can or cannot stop its wind-up: every
    // shot move as it is, and the other way round (js/game.js slideCheck).
    for (const id of M.STARS.concat('captain').reduce((a, k) => a.concat(M.of(k).map((q) => q.id)), [])) {
      const q = M.get(id);
      const d = g.FS.Moves.DEFS[id];
      const s0 = star(q.star);
      const first = q.slot === 1 && s0 && s0.sig.shot;
      if (!first && !(d && d.wind)) continue;
      if (only && !only.includes(id)) continue;
      const job = { key: q.star, mv: id };
      if (q.star === 'captain') job.preset = 'striker';
      rows.push({ name: id, job });
      rows.push({ name: id + (first ? ' open' : ' safe'), job: Object.assign({ tackle: first ? 'open' : 'safe' }, job), base: id });
    }
  } else if (part === 'legends') {
    const presets = Object.keys(g.FS.CareerRules.PRESETS);
    for (const p of presets) if (want(p)) rows.push({ name: p + ' (no move)', job: { key: 'captain', preset: p, policy: 'off' } });
    for (const q of M.of('captain')) if (want(q.id) && level >= q.slot) rows.push({ name: q.id, job: { key: 'captain', mv: q.id }, base: 'striker (no move)' });
    for (const r of rows) if (r.base && !rows.some((x) => x.name === r.base)) r.base = null;
    for (const r of rows) if (r.job.mv) r.job.preset = 'striker';
  } else {
    console.log('parts: stars, versus, moves, why (with --only ids), tackle, legends, keepers');
    return;
  }
  const t0 = Date.now();
  const out = await run(rows);
  console.log('w4powers ' + part + ': level ' + level + ', ' + N + ' ' + block + ' seeds, both sides, 90 s, normal against normal' + (args.team ? ', the captain keeps his power' : ''));
  (part === 'why' ? whyTable : table)(out);
  if (part === 'why') table(out);
  if (part === 'tackle') {
    for (const way of ['open', 'safe']) {
      const names = Object.keys(out).filter((n) => n.endsWith(' ' + way));
      if (!names.length) continue;
      const list = (f) => names.reduce((a, n) => a.concat(f(out[n], out[out[n].base])), []);
      console.log((way === 'open' ? 'first moves that can be tackled' : 'wind-up moves that cannot be tackled') + ' (' + names.length + '): share ' +
        B.pct(B.mean(list((r, q) => q.list))) + ' -> ' + B.pct(B.mean(list((r) => r.list))) + ', change ' + B.pts(B.diff(list((r) => r.list), list((r, q) => q.list))) +
        ', goals +- ' + B.mean(list((r, q) => q.goalList)).v.toFixed(2) + ' -> ' + B.mean(list((r) => r.goalList)).v.toFixed(2));
    }
  }
  console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
  B.done('w4powers ' + part, { level, seeds: block, n: N, rows: Object.values(out).map((r) => Object.assign({}, r, { goalList: undefined })) }, args);
}
main().catch((e) => {
  console.error(e.stack || e);
  process.exit(1);
});
