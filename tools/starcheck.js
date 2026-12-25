'use strict';
// Headless check of the star draft: CPU matches between random squads, in several
// processes at once. Prints how often each star is on the winning side, how often
// the star meter is used and how often each special scores. Fails if a match
// breaks, a special is never used, or a star is far too strong or weak.
// Every second match is a cash draft. Prices are fair when every star wins about
// half of those. Also drafts thousands of greedy and mean teams on paper, to be
// sure nobody runs out of money.
//   node tools/starcheck.js [matches]
const path = require('path');
const { fork } = require('child_process');
const os = require('os');

globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
require(js('game.js'));
require(js('stars.js'));
require(js('legends.js'));
require(js('ending.js'));
require(js('draft.js'));
const FS = window.FS;

function squads() {
  const of = (pos) => FS.STARS.map((s, i) => i).filter((i) => FS.STARS[i].pos === pos).sort(() => Math.random() - 0.5);
  const g = of('gk');
  const o = of('def').concat(of('fwd')).sort(() => Math.random() - 0.5); // any three
  return [[g[0], ...o.slice(0, 3)], [g[1], ...o.slice(3, 6)]];
}

const D = FS.Draft;
// A cash draft with a way of choosing for each side.
function buy(how) {
  const d = D.fresh(true);
  while (!D.over(d)) {
    d.hold = 0;
    const can = FS.STARS.map((s, i) => i).filter((i) => D.can(d, i));
    if (!can.length) throw new Error('stuck with $' + D.money(d, D.side(d)));
    can.sort((a, b) => FS.STARS[a].price - FS.STARS[b].price);
    const h = how[D.side(d)];
    D.pick(d, h === 'cheap' ? can[0] : h === 'dear' ? can[can.length - 1] : h === 'cpu' ? D.cpu(d) : FS.pick(can));
  }
  if (D.money(d, 0) < 0 || D.money(d, 1) < 0) throw new Error('overspent');
  return d;
}

function play(n) {
  const out = { bad: [], goals: 0, shots: 0, fights: 0, star: FS.STARS.map(() => ({ cg: 0, cp: 0, cd: 0, games: 0, points: 0, diff: 0, used: 0, scored: 0 })) };
  for (let i = 0; i < n; i++) {
    const cash = i % 2 === 1;
    const q = cash ? buy(['cpu', 'cpu']).squads : squads();
    if (!FS.squadsOk(q)) out.bad.push('squadsOk refused a good draft');
    const m = new FS.Match({ venue: FS.VENUE_ORDER[i % 3], teams: [i % 6, (i + 1) % 6], attract: true, squads: q, duration: 150 });
    const idx = (p) => FS.STARS.indexOf(p.look);
    const sig = m.signature;
    m.signature = function (p, x, y) {
      const ok = sig.call(m, p, x, y);
      if (ok) out.star[idx(p)].used++;
      return ok;
    };
    const ks = m.keeperSignature;
    m.keeperSignature = function (p) {
      const was = p.cdSig;
      ks.call(m, p);
      if (p.cdSig !== was) out.star[idx(p)].used++;
    };
    const sg = m.scoreGoal;
    m.scoreGoal = function (side) {
      const k = m.ball.lastKicker;
      sg.call(m, side);
      if (m.goalInfo.star) out.star[idx(k)].scored++;
    };
    let steps = 0;
    while (!m.done && steps++ < 120 * 900) {
      m.update(1 / 120);
      if (steps % 60 === 0 && !Number.isFinite(m.ball.x + m.ball.y + m.ball.z + m.meter[0] + m.meter[1] + m.players.reduce((a, p) => a + p.x + p.y + p.z, 0))) {
        out.bad.push('NaN');
        break;
      }
    }
    if (!m.done) out.bad.push('a match never finished');
    out.goals += m.score[0] + m.score[1];
    out.shots += m.stats[0].shots + m.stats[1].shots;
    out.fights += m.fightCount;
    q.forEach((s, t) => s.forEach((k) => {
      const r = out.star[k];
      const d = m.score[t] - m.score[1 - t];
      if (cash) {
        r.cg++;
        r.cd += d;
        r.cp += d > 0 ? 1 : d < 0 ? 0 : 0.5;
        return;
      }
      r.games++;
      r.diff += d;
      r.points += d > 0 ? 1 : d < 0 ? 0 : 0.5;
    }));
  }
  return out;
}

if (process.argv[2] === 'worker') {
  process.send(play(Number(process.argv[3])), () => process.exit(0));
} else {
  const N = Number(process.argv[2]) || 200;
  const jobs = Math.max(1, Math.min(4, os.cpus().length - 1));
  const each = Math.ceil(N / jobs);
  const all = [];
  const ways = ['cheap', 'dear', 'any', 'cpu'];
  const spent = [0, 0];
  for (let i = 0; i < 8000; i++) {
    const d = buy([ways[i % 4], ways[(i >> 2) % 4]]);
    if (i % 4 === 3) spent[0] += 100 - D.money(d, 0), spent[1]++;
  }
  console.log('8000 cash drafts on paper: nobody stuck, the CPU spends $' + Math.round(spent[0] / spent[1]));
  let died = 0;
  let left = jobs;
  const finish = () => {
    if (--left) return;
    const total = each * jobs;
    const sum = (f) => all.reduce((a, o) => a + f(o), 0);
    const bad = all.flatMap((o) => o.bad);
    if (died) bad.push(died + ' worker(s) crashed');
    console.log(total + ' matches: goals ' + (sum((o) => o.goals) / total).toFixed(1) + '  shots ' + (sum((o) => o.shots) / total).toFixed(1) + '  fights ' + (sum((o) => o.fights) / total).toFixed(1));
    let used = 0;
    FS.STARS.forEach((s, i) => {
      const r = { cg: 0, cp: 0, cd: 0, games: 0, points: 0, diff: 0, used: 0, scored: 0 };
      for (const o of all) for (const k in r) r[k] += o.star[i][k];
      const win = r.points / r.games;
      if (s.pos !== 'gk') used += r.used;
      console.log('  ' + s.n.padEnd(13) + s.pos + '  wins ' + String(Math.round(win * 100)).padStart(3) + '%  goal difference ' + (r.diff / r.games).toFixed(2).padStart(5) + '  ' + s.sig.name.padEnd(16) + ' used ' + (r.used / (r.games + r.cg)).toFixed(2) + ' a match, ' + (r.used ? Math.round((r.scored / r.used) * 100) : 0) + '% score  |  $' + s.price + ' cash: wins ' + Math.round((r.cp / r.cg) * 100) + '%  ' + (r.cd / r.cg).toFixed(2));
      if (!r.used) bad.push(s.n + ' never used ' + s.sig.name);
      if (total >= 1000 && (win < 0.33 || win > 0.67)) bad.push(s.n + ' wins ' + Math.round(win * 100) + '%');
      if (total >= 1000 && Math.abs(r.cp / r.cg - 0.5) > 0.1) bad.push(s.n + ' is not worth $' + s.price);
    });
    console.log('star meter used ' + (used / total / 2).toFixed(1) + ' times per team per match');
    for (const b of new Set(bad)) console.log('  FAIL ' + b);
    console.log(bad.length ? 'FAILED' : 'OK');
    process.exit(bad.length ? 1 : 0);
  };
  for (let i = 0; i < jobs; i++) {
    const w = fork(__filename, ['worker', String(each)]);
    let got = false;
    w.on('message', (o) => {
      got = true;
      all.push(o);
    });
    w.on('exit', () => {
      if (!got) died++;
      finish();
    });
  }
}
