'use strict';
// Fight Soccer — Road to Legend: what is in a pack, what a mission asks, who plays in a
// scouting match. docs/legends/career-interface.md. Pure functions: nothing is kept
// here, and the only dice are the ones handed in.
(function () {
  const FS = window.FS;
  const Sc = (FS.CareerScout = {});
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const ids = (a) => (Array.isArray(a) ? a : []);

  // ---------------------------------------------------------------- packs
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

  // of: who can come out of it. Left out: anybody.
  const theme = (id, name, icon, text, of) => ({ id, name, icon, text, of: of && of.split(' ') });
  Sc.THEMES = {
    wall: theme('wall', 'THE WALL', '🧱', 'Defenders and keepers', 'arana loco dibu capitano bala tarzan oscar juancho'),
    fire: theme('fire', 'THE FINISHERS', '⚽', 'They only know one direction', 'rei bicho kyky josedelu rainha zizou migue'),
    show: theme('show', 'THE SHOWMEN', '🎩', 'Tricks first, football later', 'magic dinho chipi becks loco dibu rainha'),
    fast: theme('fast', 'THE BLURS', '💨', 'You will see them leave', 'kyky caroloca pulga chipi oscar dinho'),
    trouble: theme('trouble', 'THE TROUBLE', '😈', 'The ref knows their names', 'zizou diez tarzan juancho oscar dibu bala'),
    mystery: theme('mystery', 'THE MYSTERY', '❓', 'Could be anybody'),
  };
  const inTheme = (t, pool) => (t.of ? pool.filter((id) => t.of.includes(id)) : pool);

  // ---------------------------------------------------------------- how rare
  const WEIGHT = { common: 10, rising: 7, star: 4.5, elite: 2.5, legend: 1 };
  const RANK = ['common', 'rising', 'star', 'elite', 'legend'];
  // Only for a page without the album.
  const TIER = { loco: 'rising', dibu: 'rising', arana: 'rising', capitano: 'rising', juancho: 'star', caroloca: 'star', josedelu: 'star', kyky: 'star', chipi: 'star', dinho: 'elite', zizou: 'elite', bicho: 'elite', magic: 'elite', migue: 'elite', oscar: 'elite', rei: 'legend', diez: 'legend', pulga: 'legend' };
  function rarity(id) {
    const r = FS.Collection && FS.Collection.rarity && FS.Collection.rarity(id);
    return has(WEIGHT, r) ? r : has(TIER, id) ? TIER[id] : 'common';
  }
  const rank = (id) => RANK.indexOf(rarity(id));

  // One out of the pool, taken out of it. weight: how likely each is.
  function take(pool, weight, random) {
    const all = pool.map(weight);
    let left = random() * all.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < pool.length - 1 && (left -= all[i]) >= 0) i++;
    return pool.splice(i, 1)[0];
  }

  // Three theme ids for a scout pack. Each has somebody in it, and each brings
  // somebody the others do not, as long as there are enough people left for that.
  Sc.themes = function (ctx, random) {
    const free = ids(ctx && ctx.free);
    const left = Object.keys(Sc.THEMES);
    const out = [];
    const seen = new Set();
    const fresh = (k) => inTheme(Sc.THEMES[k], free).filter((id) => !seen.has(id));
    while (out.length < 3 && left.length) {
      // A theme with two or more people makes a better pack, then one, then any.
      const good = [left.filter((k) => inTheme(Sc.THEMES[k], free).length > 1 && fresh(k).length), left.filter((k) => fresh(k).length), left.filter((k) => inTheme(Sc.THEMES[k], free).length), left].find((a) => a.length);
      const k = take(good.slice(), () => 1, random);
      left.splice(left.indexOf(k), 1);
      out.push(k);
      if (Sc.THEMES[k].of) for (const id of fresh(k)) seen.add(id);
    }
    return out;
  };

  Sc.offer = function (kind, ctx, random) {
    if (!has(Sc.PACKS, kind) || !ctx) return [];
    const free = ids(ctx.free);
    let pool = kind === 'training' ? ids(ctx.crew).slice() : kind === 'poach' ? ids(ctx.beaten).filter((id) => free.includes(id)) : free.slice();
    pool = pool.filter((id, i) => pool.indexOf(id) === i);
    if (ctx.from) pool = pool.filter((id) => ctx.from.includes(id));
    // The theme comes first. When it cannot fill the pack, anybody else makes it up:
    // there is always a choice, and a pack is never empty.
    let rest = [];
    if (has(Sc.THEMES, ctx.theme)) {
      const themed = inTheme(Sc.THEMES[ctx.theme], pool);
      rest = pool.filter((id) => !themed.includes(id));
      pool = themed;
    }
    // Training is for your own people, however rare. A rivalry pack leans to stars.
    const weight = kind === 'training' ? () => 1 : (id) => WEIGHT[rarity(id)] * (kind === 'rivalry' && rank(id) >= 2 ? 2.5 : 1);
    const n = Sc.PACKS[kind].n;
    const out = [];
    const least = kind === 'boss' ? 3 : kind === 'champion' ? 4 : 0;
    // The promised card first, out of everybody if the theme has none.
    let sure = least ? pool.filter((id) => rank(id) >= least) : [];
    if (least && !sure.length) sure = free.filter((id) => rank(id) >= least && (!ctx.from || ctx.from.includes(id)));
    if (sure.length) {
      out.push(take(sure.slice(), weight, random));
      pool = pool.filter((id) => id !== out[0]);
    }
    while (out.length < n && pool.length) out.push(take(pool, weight, random));
    rest = rest.filter((id) => !out.includes(id));
    while (out.length < n && rest.length) out.push(take(rest, weight, random));
    // Mixed up, so that the promised one is not always the first card.
    const mixed = [];
    while (out.length) mixed.push(take(out, () => 1, random));
    return mixed;
  };

  // ---------------------------------------------------------------- missions
  Sc.EASY = 3; // after this many tries a win is enough

  // What the report says about your side.
  const goals = (r) => r.goals.filter((g) => g.team === 0);
  const scored = (r, id) => r.goals.some((g) => g.team === 1 && g.key === id && !g.own);
  const sum = (r, k) => r.team[0][k];

  // The street captains, each with a kit for the day.
  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  const CREWS = {
    mareo: { short: 'MRO', kit: kit('#8e44ec', '#31f0c8', '#20103c', '#31f0c8', '#ffd23f') },
    chancla: { short: 'CHA', kit: kit('#e8466a', '#fff1dc', '#5a1626', '#fff1dc', '#7ee081') },
    siesta: { short: 'SIE', kit: kit('#3d6fd6', '#e9f1ff', '#1c2f5e', '#e9f1ff', '#ffb703') },
    beto: { short: 'YTI', kit: kit('#dff4ff', '#2a7fb8', '#2a7fb8', '#dff4ff', '#ff6b35') },
    iman: { short: 'IMN', kit: kit('#c0392b', '#c9d1d9', '#2b2f36', '#c0392b', '#40e0d0') },
    nonna: { short: 'NON', kit: kit('#c8102e', '#fff8e7', '#fff8e7', '#c8102e', '#3ddc97') },
  };
  const KEEPERS = ['arana', 'loco', 'dibu'];
  // Their team-mates, best first. The career skips anyone already in a crew.
  const MATES = ['capitano', 'bala', 'rainha', 'becks', 'tarzan', 'juancho', 'josedelu', 'kyky', 'caroloca', 'chipi'];
  const LEVEL = [1, 1, 2, 2, 3]; // how grown they are, by how rare the star is

  // M[id] = { captain, title, text, met(report), rules, start, twist, hello, won, lost }
  // won and lost are about you. met is asked only after a win.
  const M = {};
  const job = (id, captain, title, text, met, more) => (M[id] = Object.assign({ captain, title, text, met }, more));

  job('arana', 'siesta', 'EIGHT ARMS, TWO GOALS', 'Put two past Black Spider and win', (r) => r.score[0] >= 2, {
    hello: 'Eight arms. You have two feet. Good luck.', won: 'Two? I was counting flies. Fine, I come.', lost: 'Caught it. Caught it. Caught that too.',
  });
  job('loco', 'beto', 'OUT-CRAZY EL LOCO', 'Win with two different goalscorers', (r) => new Set(goals(r).map((g) => g.key)).size >= 2, {
    hello: 'I might be in goal. I might be in attack.', won: 'Two scorers! Beautiful chaos. I am in.', lost: 'I left my goal for that? Worth it.',
  });
  job('dibu', 'chancla', 'DANCE BATTLE', 'Start a goal down and still win', () => true, {
    start: { score: [0, 1] }, twist: 'You start 0-1 down',
    hello: 'I have already scored you a dance.', won: 'You did not watch the dance?! Rude. I join.', lost: 'Dance with me. No? Then lose.',
  });
  job('capitano', 'nonna', 'THROUGH THE WALL', 'Steal the ball three times and win', (r) => sum(r, 'steals') >= 3, {
    hello: 'You want the Capitano? Take the ball first.', won: 'You tackle like family. I accept.', lost: 'My wall. My ball. My lunch.',
  });
  job('bala', 'iman', 'ROCKET CATCHER', 'Make three saves and still win', (r) => sum(r, 'saves') >= 3, {
    hello: 'Hope your keeper signed something.', won: 'Three saves! Your keeper is fire proof.', lost: 'BOOM. Is the keeper still there?',
  });
  job('tarzan', 'beto', 'KING OF THE JUNGLE', 'Win a fight, then win the match', (r) => sum(r, 'fights') >= 1, {
    rules: { fight: 'timing' }, twist: 'Timing fights',
    hello: 'Tarzán only follow who wrestle.', won: 'Strong friend. Tarzán pack vines.', lost: 'Tarzán sorry. Also not sorry.',
  });
  job('oscar', 'iman', 'OSCARZILLA', 'Survive Oscarzilla and win', () => true, {
    start: { meter: [0, 1] }, twist: 'Oscarzilla starts fully charged',
    hello: 'RAAAWR. Sorry. Good afternoon.', won: 'You lived! Nobody lives. I am yours.', lost: 'I blacked out. Did I do that?',
  });
  job('juancho', 'mareo', 'NOTHING GETS IN', 'Keep a clean sheet and win', (r) => r.score[1] === 0, {
    rules: { duration: 60 }, twist: 'A short one: 60 seconds',
    hello: 'Lock your door. I bet you cannot.', won: 'Nothing got in. Respect. Me, I get in.', lost: 'Knock knock. It was a goal.',
  });
  job('caroloca', 'chancla', 'FIRST ONE WINS', 'Score the first goal and win', (r) => goals(r).length > 0 && r.goals[0].team === 0, {
    rules: { items: ['turbo'] }, twist: 'Only TURBO drops',
    hello: 'Blink and I have scored. Twice.', won: 'You beat me to it! Nobody beats me to it.', lost: 'Too slow. I already went home and back.',
  });
  job('rei', 'nonna', 'DETHRONE THE KING', 'Beat O Rei by two goals', (r) => r.score[0] - r.score[1] >= 2, {
    rules: { difficulty: 'easy' },
    hello: 'Kneel, or at least tie your laces.', won: 'By two. The crown needs a holiday. I come.', lost: 'The King is pleased. You may clap.',
  });
  job('diez', 'mareo', 'NO DIVINE HELP', 'Win without El Diez scoring', (r) => !scored(r, 'diez'), {
    hello: 'My hand is innocent. Look how clean.', won: 'You watched the hand. Smart. I sign.', lost: 'What hand? The ref saw nothing.',
  });
  job('pulga', 'siesta', 'SMALL AND QUIET', 'One of yours scores twice, and win', (r) => goals(r).some((a) => !a.own && goals(r).filter((b) => !b.own && b.key === a.key).length >= 2), {
    hello: '...hello.', won: '...nice two goals. ...ok. I come.', lost: '...sorry.',
  });
  job('bicho', 'iman', 'STEAL THE SPOTLIGHT', 'Your captain scores, and you win', (r) => goals(r).some((g) => g.key === 'captain' && !g.own), {
    hello: 'Is there a mirror on this pitch?', won: 'Your captain almost looked as good as me.', lost: 'SIUUU. Frame that one.',
  });
  job('dinho', 'mareo', 'PASS WITH A SMILE', 'Score from a pass and win', (r) => goals(r).some((g) => !!g.assist), {
    hello: 'I look left. You go left. I love you.', won: 'A lovely pass! I want to receive those.', lost: 'You are still looking the wrong way, amigo.',
  });
  job('zizou', 'nonna', 'KEEP YOUR COOL', 'Win without losing a single fight', (r) => r.team[1].fights === 0, {
    rules: { duration: 60 }, twist: 'A short one: 60 seconds',
    hello: 'Très enchanté. Do not speak to my head.', won: 'So calm. So polite. I will play for you.', lost: 'I did warn you about the head.',
  });
  job('kyky', 'beto', 'BEAT HIM TO IT', 'Score in the first 30 seconds and win', (r) => goals(r).some((g) => g.clock <= 30), {
    rules: { items: ['turbo', 'gol'] }, start: { meter: [0.5, 0] }, twist: 'TURBO and GOL, half a meter to you',
    hello: 'Tick tock. Actually, only tick.', won: 'Quick! Nearly as quick as me. Nearly.', lost: 'You were still tying your boots.',
  });
  job('rainha', 'chancla', 'PARTY CRASHERS', 'Grab two power-ups and win', (r) => sum(r, 'items') >= 2, {
    rules: { items: ['banana', 'gallina', 'playa', 'turbo'] }, twist: 'A very silly box of power-ups',
    hello: 'My court, my music, my chickens.', won: 'You know how to party. The Queen joins.', lost: 'Dizzy? That was only the intro.',
  });
  job('becks', 'siesta', 'BEND IT BETTER', 'Score with a special shot and win', (r) => goals(r).some((g) => g.special), {
    start: { meter: [1, 0] }, twist: 'Your special starts charged',
    hello: 'Mind the hair. And the free kicks.', won: 'What a curve. Where do you get your gel?', lost: 'Bent it. Like me. Obviously.',
  });
  job('josedelu', 'iman', 'SUPPLY AND DEMAND', 'Score three goals and win', (r) => r.score[0] >= 3, {
    hello: 'I wait for passes. Show me you have some.', won: 'Three! There is a crew that serves dinner.', lost: 'No service today. I stay here.',
  });
  job('magic', 'mareo', 'THE PENALTY TRICK', 'Draw, then win the penalty shootout', (r) => !!r.pens, {
    rules: { duration: 30, items: [] }, start: { score: [1, 1] }, twist: '30 seconds from 1-1, no power-ups',
    hello: 'Pick a corner. Any corner. I know it.', won: 'You read my mind. That is MY job. I join.', lost: 'And for my next trick: you go home.',
  });
  job('chipi', 'chancla', 'WHICH CHIPI?', 'Stop Triple Chipi and win', (r) => !scored(r, 'chipi'), {
    start: { meter: [0, 1] }, twist: 'Her special starts charged',
    hello: 'Hi! Hi! Hi! One of us means it.', won: 'You found the real me! Take all three.', lost: 'Wrong Chipi! Wrong Chipi again!',
  });
  job('migue', 'beto', 'LUCKY TWENTY ONE', 'Hit three perfect green shots and win', (r) => sum(r, 'green') >= 3, {
    rules: { duration: 120 }, twist: 'Two minutes. Let go in the green',
    hello: 'Lightning likes a clean strike. Got one?', won: 'Green, green, green. That is my colour.', lost: 'No sparks. Come back charged.',
  });

  const plain = { title: 'WIN THEM OVER', text: 'Win the match', met: () => true, captain: 'siesta' };
  const missionOf = (id) => (has(M, id) ? M[id] : plain);

  Sc.mission = (id) => ({ id, title: missionOf(id).title, text: missionOf(id).text });

  // The scouting match: the star plays against you, with a street captain.
  // avoid: captains who are busy, yours and your rival's.
  Sc.fixture = function (id, tries, avoid) {
    const m = missionOf(id);
    const captain = [m.captain].concat(Object.keys(CREWS)).find((k) => !(avoid || []).includes(k)) || m.captain;
    const crew = CREWS[captain];
    const keeper = KEEPERS.includes(id);
    const mates = MATES.filter((k) => k !== id);
    const r = rarity(id);
    const easy = tries >= Sc.EASY;
    const f = {
      id: 'scout' + id,
      kind: 'side',
      title: m.title,
      blurb: easy ? 'No conditions any more. Just win.' : m.text,
      must: true,
      opponent: {
        captain, short: crew.short, kit: Object.assign({}, crew.kit),
        gk: keeper ? id : KEEPERS[id.length % KEEPERS.length], out: keeper ? mates : [id].concat(mates), level: LEVEL[RANK.indexOf(r)],
      },
      rules: Object.assign({ difficulty: r === 'legend' ? 'normal' : 'easy', duration: 90 }, JSON.parse(JSON.stringify(m.rules || {}))),
      talk: { hello: m.hello || 'Show me.', won: m.won || 'Not bad.', lost: m.lost || 'Not today.', heads: ['SCOUTED', 'NOT CONVINCED'] },
    };
    if (m.start) f.start = JSON.parse(JSON.stringify(m.start));
    if (m.twist) f.twist = m.twist;
    return f;
  };

  // Did they do it. Always a win at least; after Sc.EASY tries only that.
  Sc.met = function (id, report, tries) {
    if (!report || report.won !== true) return false;
    if (tries >= Sc.EASY) return true;
    try {
      return !!missionOf(id).met(report);
    } catch (e) {
      console.error(e);
      return false;
    }
  };
})();
