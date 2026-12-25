'use strict';
// Fight Soccer — Road to Legend: what is in a pack, what a mission asks, who plays in a
// scouting match. docs/legends/career-interface.md. Pure functions: nothing is kept here.
(function () {
  const FS = window.FS;
  const Sc = (FS.CareerScout = {});
  const pack = (id, name, icon, text, n, rival) => ({ id, name, icon, text, n, rival });
  // n: how many cards. rival: they sign the best of those passed over.
  Sc.PACKS = {
    scout: pack('scout', 'SCOUT PACK', '🔭', 'Choose one of three', 3, true),
    victory: pack('victory', 'VICTORY PACK', '🎉', 'Three wins, one more friend', 2, false),
    training: pack('training', 'TRAINING PACK', '🏋️', '+30 XP for one of your crew', 3, false),
    rivalry: pack('rivalry', 'RIVALRY PACK', '🔥', 'They hate this one', 2, false),
    poach: pack('poach', 'POACHER’S PACK', '🕶️', 'One of them would rather play for you', 2, false),
    boss: pack('boss', 'BOSS PACK', '👑', 'At least one elite', 3, true),
    champion: pack('champion', 'CHAMPION’S PACK', '🏆', 'At least one legend', 3, true),
  };
  Sc.THEMES = {
    wall: { id: 'wall', name: 'THE WALL', icon: '🧱', text: 'Defenders and keepers' },
    fire: { id: 'fire', name: 'THE FINISHERS', icon: '⚽', text: 'Forwards' },
    mystery: { id: 'mystery', name: 'THE MYSTERY', icon: '❓', text: 'Could be anybody' },
  };
  Sc.EASY = 3;
  Sc.themes = () => ['wall', 'fire', 'mystery'];
  Sc.offer = function (kind, ctx, random) {
    const pool = (kind === 'training' ? ctx.crew : kind === 'poach' ? ctx.beaten.filter((id) => ctx.free.includes(id)) : ctx.free).slice();
    const out = [];
    while (out.length < Sc.PACKS[kind].n && pool.length) out.push(pool.splice(Math.min(pool.length - 1, Math.floor(random() * pool.length)), 1)[0]);
    return out;
  };
  Sc.mission = (id) => ({ id, title: 'WIN HIM OVER', text: 'Win the match' });
  Sc.fixture = (id) => ({
    id: 'scout' + id, kind: 'side', title: 'SCOUTING', blurb: 'Win the match', must: true,
    opponent: { captain: 'siesta', short: 'SCT', kit: { c1: '#3d6fd6', c2: '#e9f1ff', shorts: '#1c2f5e', socks: '#e9f1ff', gk: '#ffb703' }, gk: 'arana', out: [id, 'capitano', 'diez', 'zizou'].filter((k, i, a) => a.indexOf(k) === i) },
    rules: { difficulty: 'easy' }, talk: { hello: 'Show me.', won: 'Not bad.', lost: 'Not today.', heads: ['A GOOD LOOK', 'NOT YET'] },
  });
  Sc.met = () => true;
})();
