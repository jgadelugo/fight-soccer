'use strict';
// Fight Soccer — Road to Legend, World Tour: LA VUELTA, in Colombia. Bogotá, Medellín and
// Cartagena, with one tie over two legs. docs/legends/colombia-mexico.md
// Only what is true of this chapter. The pitch rules are in js/chapters/trip-rules.js.
(function () {
  const FS = window.FS;
  const power = (act, fx, size, cost, name, shout, color, icon, by) => ({ act, fx, size, cost, name, shout, color, icon, by });
  const stats = (spd, sho, pas, skl, str) => ({ spd, sho, pas, skl, str });
  const look = (skin, hair, hc, stache, acc, ac) => ({ skin, hair, hc, beard: '', stache, acc, ac });
  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  const xp = (n) => [{ k: 'xp', n }];
  const mechas = (r) => (r.extra && r.extra.tejo ? r.extra.tejo[0] : 0);

  // ---- the arepa war, over two legs
  // The second leg opens with what the first one left: two goals ahead at the most, one
  // behind at the worst, so there is always a match to play. Penalties decide only who
  // smiles on the bus: a leg that was level stays level.
  const lead = (c) => {
    const r = c.result && c.result('ida');
    if (!r || r.pens) return 0;
    return Math.max(-1, Math.min(2, r.score[0] - r.score[1]));
  };
  const carried = (c) => {
    const d = lead(c);
    return d ? { score: [Math.max(0, d), Math.max(0, -d)] } : null;
  };
  const byLead = (up, level, down) => (c) => (lead(c) > 0 ? up(lead(c)) : lead(c) < 0 ? down : level);

  const PATIO = { captain: 'chela', name: 'La Mata', short: 'MAT', gk: 'loco', out: ['juancho', 'josedelu', 'kyky', 'caroloca', 'bicho'], kit: kit('#8fd400', '#ffd23f', '#14421c', '#8fd400', '#ff5d8f') };

  // What the ground does in each match.
  const RULES = {
    tinto: { intro: ['☕ THIN AIR: THE BALL WILL NOT SLOW DOWN', '#ffe08a'] },
    tejo: { tejo: 2, intro: ['🎯 ROLL THE BALL OVER A PINK TRIANGLE', '#ff86c8'] },
    derbi: { tejo: 1, intro: ['🎯 ONE MECHA ON THE GROUND. GET THERE FIRST', '#ff86c8'] },
    rey: { tejo: 3, intro: ['🪗 THREE MECHAS, ONE KING', '#ffe14a'] },
  };

  FS.CareerChapters.add({
    id: 'col',
    order: 6,
    name: 'LA VUELTA',
    place: 'Colombia',
    venue: 'bog',
    unlock: { after: 'ven' },
    intro: (c) => (c.you === 'Colombia' ? 'Home! Three cities, one long party, and Chela brought her arepas.' : 'Three cities, exploding targets, and an arepa argument over two legs.'),
    captains: {
      tinto: { n: 'Doña Tinto', num: 6, pos: 'def', look: look(2, 'bun', '#f2f2f2', false, 'none', '#7a3b1d'), stats: stats(94, 83, 90, 82, 84), perk: 'speed', power: power('dash', 'push', 2, 'none', 'DOBLE TINTO', '¡DESPIERTEN!', '#c98a4b', '☕', 'Doña Tinto') },
      tejo: { n: 'Don Tejo', num: 4, pos: 'def', look: look(1, 'cap', '#2b1a0e', true, 'none', '#f2b92e'), stats: stats(78, 92, 86, 82, 93), perk: 'tough', power: power('throw', 'knock', 2, 'none', 'LA MECHA', '¡PUM!', '#ff5fb3', '🎯', 'Don Tejo') },
      flores: { n: 'Reina Flores', num: 8, pos: 'fwd', look: look(3, 'long', '#111111', false, 'crown', '#ff4f9a'), stats: stats(86, 85, 91, 90, 77), perk: 'sweet', power: power('wave', 'push', 2, 'none', 'LLUVIA DE FLORES', '¡PÉTALOS!', '#ff5f9e', '🌺', 'Reina Flores') },
      tuti: { n: 'Tuti Fruti', num: 11, pos: 'fwd', look: look(4, 'curls', '#111111', false, 'shades', '#ffb52e'), stats: stats(89, 88, 86, 90, 80), perk: 'speed', power: power('throw', 'fool', 2, 'none', 'EL FRUTAZO', '¡FRESQUITA!', '#ff6a5a', '🍉', 'Tuti Fruti') },
      rey: { n: 'Rey Acordeón', num: 10, pos: 'fwd', look: look(3, 'curls', '#2b1a0e', true, 'crown', '#ffd23f'), stats: stats(84, 88, 88, 88, 74), perk: 'sweet', power: power('wave', 'fool', 3, 'none', 'VALLENATO', '¡AY HOMBE!', '#ffd23f', '🪗', 'Rey Acordeón') },
      // The patio's own captain, on holiday with her crew.
      chela: FS.VenezuelaCast.RAW.chela,
    },
    dress: (m, plan) => FS.TripRules.apply(m, RULES[plan.fixture] || {}),
    fixtures: [
      {
        id: 'tinto', kind: 'twist', title: 'COFFEE FIRST', twist: 'Only TURBO drops: it is coffee',
        blurb: 'Bogotá, 2,600 metres up. The ball flies, and Doña Tinto’s coffee flies faster.',
        opponent: { captain: 'tinto', short: 'TIN', gk: 'arana', out: ['kyky', 'bala', 'josedelu', 'oscar', 'chipi'], kit: kit('#7a3b1d', '#fff0d8', '#2f1a12', '#fff0d8', '#5ad1c0'), level: 5 },
        rules: { difficulty: 'easy', items: ['turbo'] },
        scene: { who: 'tinto', lines: ['Up here the ball does not stop, mijo. Neither do I.', 'One small coffee, and we begin.'] },
        talk: { hello: 'You look sleepy. Drink this. Now run.', again: 'Back again? I kept your cup warm.', won: 'Very good! Now you will be awake until Friday.', lost: 'You drank it too slowly. Everybody does.', heads: ['WIDE AWAKE', 'NEEDS MORE COFFEE'] },
        objectives: [{ id: 'three', text: 'Score three goals', test: (r) => r.score[0] >= 3, rewards: xp(15) }],
        rewards: { done: [{ k: 'pack', pack: 'scout' }] },
      },
      {
        id: 'tejo', kind: 'twist', title: 'TEJO', twist: 'Pink triangles go BOOM',
        blurb: 'Roll or shoot the ball over a pink triangle: BOOM, and your star meter jumps.',
        opponent: { captain: 'tejo', short: 'TEJ', gk: 'loco', out: ['capitano', 'juancho', 'tarzan', 'rei', 'oscar'], kit: kit('#f2b92e', '#1f4f5c', '#1f4f5c', '#f2b92e', '#ff5fb3'), level: 5 },
        rules: { difficulty: 'normal' },
        scene: { who: 'tejo', lines: ['See the pink triangle? Gunpowder. A pinch. Perfectly normal game.', 'Send the ball over it. Do not carry it. Send it!'] },
        talk: { hello: 'Forty years I play tejo. My eyebrows grew back twice.', again: 'More gunpowder? With pleasure.', won: 'What an arm! What a leg! What a noise!', lost: 'You heard the bang. It was my bang.', heads: ['¡MECHA!', 'DON TEJO GOES BOOM'] },
        objectives: [
          { id: 'two', text: 'Set off 2 mechas', test: (r) => mechas(r) >= 2, rewards: xp(10) },
          { id: 'four', text: 'Set off 4 mechas', test: (r) => mechas(r) >= 4, rewards: xp(15) },
        ],
        rewards: { win: [{ k: 'pack', pack: 'training' }] },
      },
      {
        id: 'ida', kind: 'local', title: 'AREPA WAR: LEG ONE', twist: 'The score is kept for leg two',
        blurb: (c) => (c.you === 'Venezuela' ? 'Chela came all this way to argue about arepas. With you!' : 'Chela’s patio crew is in Medellín to settle whose arepa is best. Every goal counts twice.'),
        opponent: Object.assign({ level: 6 }, PATIO),
        rules: { venue: 'med', difficulty: 'normal' },
        scene: { who: 'chela', lines: ['¡Épa! I said ONE nice thing about my arepas and now it is a tournament.', 'Two legs. Here, then Cartagena. Loser makes breakfast.'] },
        talk: { hello: 'Leg one! Nobody touch the cheese.', again: 'I am still right about the arepas.', won: 'It is only half time, chamo. Half time takes a week.', lost: 'Remember that score. I will be bringing it with me.', heads: ['ADVANTAGE: BREAKFAST', 'CHELA PACKS A LEAD'] },
        objectives: [{ id: 'two', text: 'Win by two or more', test: (r) => r.score[0] - r.score[1] >= 2, rewards: xp(15) }],
        rewards: { done: [{ k: 'pack', pack: 'victory' }] },
      },
      {
        id: 'flores', kind: 'twist', title: 'THE FLOWER PARADE', twist: 'Only bananas drop',
        blurb: 'The parade went through the court. Something slippery was left behind.',
        opponent: { captain: 'flores', short: 'FLO', gk: 'dibu', out: ['magic', 'zizou', 'rainha', 'chipi', 'becks'], kit: kit('#ff4f9a', '#fff4d8', '#2a7a4a', '#fff4d8', '#ffd23f'), level: 6 },
        rules: { venue: 'med', difficulty: 'normal', items: ['banana'] },
        scene: { who: 'flores', lines: ['I carried sixty kilos of flowers up this hill. In these shoes.', 'You will carry the ball. Try not to slip.'] },
        talk: { hello: 'Mind the petals. And the bananas. The bananas are not mine.', again: 'You came back with flowers? No? Pity.', won: 'A crown for you! It is daisies. It lasts until Tuesday.', lost: 'You slipped beautifully. Nine out of ten.', heads: ['CROWNED WITH DAISIES', 'THE QUEEN STAYS UP'] },
        objectives: [{ id: 'clean', text: 'Keep a clean sheet', test: (r) => r.score[1] === 0, rewards: xp(15) }],
        rewards: { win: [{ k: 'pack', pack: 'poach' }] },
      },
      {
        id: 'vuelta', kind: 'local', title: 'AREPA WAR: LEG TWO', twist: 'Starts with the score of leg one',
        blurb: byLead((n) => 'Cartagena at sunset. You start ' + n + '-0 up from leg one. Hold on to it!', 'Cartagena at sunset. Leg one was level, so it all starts again.', 'Cartagena at sunset. You start 0-1 down from leg one. Turn it round!'),
        opponent: Object.assign({ level: 7 }, PATIO),
        rules: { venue: 'ctg', difficulty: 'normal' },
        start: carried,
        scene: { who: 'chela', lines: [byLead(() => 'You are ahead, fine. I have eaten since then. I am dangerous now.', 'All level! My cheese and my patience are both melting.', 'I am ahead! I had it printed on a T-shirt. On four T-shirts.'), 'Loser makes breakfast. For everybody. I counted: thirty-one people.'] },
        talk: { hello: 'Leg two! May the best arepa win. Mine.', again: 'Seconds? There are always seconds.', won: 'Fine! I cook. You two countries are both right, now eat.', lost: 'Breakfast is at seven. I like mine crispy, chamo.', heads: ['CHELA MAKES BREAKFAST', 'YOU MAKE BREAKFAST'] },
        objectives: [{ id: 'more', text: 'Score two more goals tonight', test: (r) => r.goals.filter((g) => g.team === 0).length >= 2, rewards: xp(15) }],
        rewards: { win: [{ k: 'pack', pack: 'victory' }] },
      },
      {
        id: 'fruta', kind: 'twist', title: 'BEACH BALL HOUR', twist: 'Beach ball. Level? Next goal wins',
        blurb: 'Tuti Fruti sells fruit, shade and advice. Today only the beach ball is free.',
        opponent: { captain: 'tuti', short: 'TUT', gk: 'arana', out: ['dinho', 'bicho', 'migue', 'tarzan', 'caroloca'], kit: kit('#ff6a5a', '#7ae04a', '#1f7a4a', '#ff6a5a', '#5a8bff'), level: 7 },
        rules: { venue: 'ctg', difficulty: 'normal', items: ['playa', 'giant'], ending: 'golden' },
        talk: { hello: 'Watermelon? Mango? A defeat, nicely sliced?', again: 'Same price as last time. One match.', won: 'Take a mango. Take two. Take the shade as well.', lost: 'Sweet! That one was very ripe.', heads: ['FREE FRUIT FOR ALL', 'SLICED AND SERVED'] },
        objectives: [{ id: 'three', text: 'Score three goals', test: (r) => r.score[0] >= 3, rewards: xp(15) }],
        rewards: { done: [{ k: 'pack', pack: 'training' }] },
      },
      {
        id: 'derbi', kind: 'derby', title: 'SUNSET DERBY', opponent: 'rival', twist: 'One mecha on the ground',
        blurb: (c) => c.rival + ' booked the same wall, the same sunset and the same photographer.',
        rules: { venue: 'ctg', difficulty: 'normal' },
        objectives: [
          { id: 'mecha', text: 'Set off 2 mechas', test: (r) => mechas(r) >= 2, rewards: xp(15) },
          { id: 'first', text: 'Win without ever being behind', test: (r) => r.won && r.trailed === 0, rewards: xp(15) },
        ],
        rewards: { win: [{ k: 'pack', pack: 'rivalry' }] },
      },
      {
        id: 'rey', kind: 'boss', title: 'THE ACCORDION KING', twist: 'Three mechas on the ground', must: true,
        blurb: 'Nobody has ever left his party early. Beat him and Colombia sings your name.',
        opponent: { captain: 'rey', short: 'REY', gk: 'loco', out: ['diez', 'dinho', 'rei', 'bala', 'zizou', 'juancho'], kit: kit('#ffd23f', '#c8202f', '#1f2f7a', '#c8202f', '#4be0c0'), level: 8 },
        rules: { venue: 'ctg', difficulty: 'normal', duration: 120 },
        scene: { who: 'rey', lines: ['I have played this song for three days. There are eleven verses left.', 'If you win, I will put you in the chorus. It is a good chorus.'] },
        talk: { hello: '¡Ay hombe! Dance or play. Here it is the same thing.', again: 'You missed four verses. Sit. No, play!', won: 'Listen to them! They are singing YOUR name. In tune, almost.', lost: 'From the top! And a-one, and a-two...', heads: ['THEY SING YOUR NAME', 'ELEVEN MORE VERSES'] },
        objectives: [{ id: 'mechas', text: 'Set off 3 mechas', test: (r) => mechas(r) >= 3, rewards: xp(20) }],
        rewards: { win: [{ k: 'pack', pack: 'boss' }] },
        coach: { after: 2, hint: 'The King is out of breath. Shoot across the mechas, then use your power!', rules: { difficulty: 'beginner' } },
      },
    ],
    done: { headline: 'COLOMBIA SINGS YOUR NAME', line: 'Nice song. Mexico has one too. Bring a mask.' },
    rewards: [{ k: 'badge', id: 'col', name: 'King of La Vuelta', icon: '🪗' }],
  });
})();
