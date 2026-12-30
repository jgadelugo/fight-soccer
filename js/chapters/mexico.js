'use strict';
// Fight Soccer — Road to Legend, World Tour: LA MÁSCARA, in Mexico. Guadalajara, Puebla,
// Xochimilco and the arena, and somebody in a very bad mask. docs/legends/colombia-mexico.md
// Only what is true of this chapter. The pitch rules are in js/chapters/trip-rules.js.
(function () {
  const FS = window.FS;
  const power = (act, fx, size, cost, name, shout, color, icon, by) => ({ act, fx, size, cost, name, shout, color, icon, by });
  const stats = (spd, sho, pas, skl, str) => ({ spd, sho, pas, skl, str });
  const look = (skin, hair, hc, stache, acc, ac) => ({ skin, hair, hc, beard: '', stache, acc, ac });
  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  const xp = (n) => [{ k: 'xp', n }];
  const burst = (r) => (r.extra && r.extra.pinata ? r.extra.pinata[0] : 0);
  const knockouts = (r) => r.fights.filter((f) => f.team === 0).length;

  // What the ground does in each match.
  const HIT = 'BALL, BOOT OR FIST: 3 HITS OPEN THE PIÑATA';
  const RULES = {
    gallo: { pinata: true, intro: ['🪅 ' + HIT, '#ff86c8'] },
    relevos: { relevo: true, intro: ['🤝 TAG TEAM: SOMEBODY ALWAYS RESTS', '#19e6ff'] },
    volcan: { intro: ['🌋 THE VOLCANO ONLY SELLS FUEGO', '#ff8a3a'] },
    canal: { pinata: true, intro: ['🪅 ' + HIT, '#ff86c8'] },
    abuela: { intro: ['🤼 LUCHA RULES: EVERY FIGHT IS A REAL ONE', '#ffe14a'] },
    axolote: { pinata: true, regrow: 0.5, intro: ['🪅 HIS CREW GROWS BACK TWICE AS FAST', '#ff9ad5'] },
  };

  FS.CareerChapters.add({
    id: 'mex',
    order: 7,
    name: 'LA MÁSCARA',
    place: 'Mexico',
    venue: 'gdl',
    unlock: { after: 'col' },
    intro: (c) => (c.you === 'Mexico' ? 'Home! Piñatas, a volcano, the arena, and a stranger with a sock on their head.' : 'Piñatas, a volcano, a wrestling arena, and a stranger with a sock on their head.'),
    captains: {
      gallo: { n: 'Don Gallo', num: 9, pos: 'fwd', look: look(2, 'quiff', '#111111', true, 'chain', '#ffd23f'), stats: stats(84, 91, 87, 87, 82), perk: 'power', power: power('blast', 'dizzy', 2, 'none', 'TROMPETAZO', '¡AJÚA!', '#ffc438', '🎺', 'Don Gallo') },
      primo: { n: 'Primo Uno', num: 2, pos: 'def', look: look(3, 'bald', '#111111', false, 'mask', '#19c8e6'), stats: stats(85, 82, 90, 81, 93), perk: 'tough', power: power('pull', 'knock', 2, 'none', 'RELEVO', '¡TE TOCA!', '#19e6ff', '🤝', 'Primo Uno') },
      // Whoever that is.
      calcetin: { n: 'El Calcetín', num: 13, pos: 'fwd', look: look(2, 'bald', '#111111', false, 'mask', '#d9d4cc'), stats: stats(88, 88, 86, 88, 83), perk: 'speed', power: power('dash', 'push', 2, 'none', 'PIE DERECHO', '¿QUIÉN, YO?', '#d9d4cc', '🧦', 'El Calcetín') },
      popo: { n: 'Doña Popo', num: 5, pos: 'fwd', look: look(3, 'mane', '#d43b2a', false, 'none', '#ff7a2f'), stats: stats(77, 94, 83, 82, 90), perk: 'power', power: power('shot', 'knock', 2, 'none', 'ERUPCIÓN', '¡FUMAROLA!', '#ff7a2f', '🌋', 'Doña Popo') },
      chalupa: { n: 'Capi Chalupa', num: 7, pos: 'def', look: look(4, 'pony', '#111111', false, 'none', '#ff8a1f'), stats: stats(84, 83, 93, 87, 87), perk: 'lungs', power: power('pull', 'push', 2, 'none', 'TRAJINERAZO', '¡A REMAR!', '#5ad1a0', '🛶', 'Capi Chalupa') },
      abuela: { n: 'Abuela Lucha', num: 78, pos: 'def', look: look(1, 'bun', '#f2f2f2', false, 'cape', '#e0356f'), stats: stats(74, 85, 86, 84, 97), perk: 'tough', power: power('grow', 'knock', 2, 'none', 'TERCERA CUERDA', '¡AY, MIJO!', '#ff4f9a', '👵', 'Abuela Lucha') },
      axolote: { n: 'El Axolote', num: 1, pos: 'fwd', look: look(0, 'mohawk', '#ff2bd6', false, 'mask', '#ff9ad5'), stats: stats(84, 87, 83, 87, 82), perk: 'lungs', power: power('grow', 'push', 3, 'none', 'VUELVE A CRECER', '¡OTRA VEZ!', '#ff9ad5', '🦎', 'El Axolote') },
    },
    dress: (m, plan) => FS.TripRules.apply(m, RULES[plan.fixture] || {}),
    fixtures: [
      {
        id: 'gallo', kind: 'twist', title: 'SERENADE', twist: 'A piñata hangs over the pitch',
        blurb: 'Hit the piñata three times and three items fall out. Ball, slide or punch!',
        opponent: { captain: 'gallo', short: 'GAL', gk: 'arana', out: ['rei', 'josedelu', 'becks', 'capitano', 'migue'], kit: kit('#2a2430', '#ffd23f', '#2a2430', '#ffd23f', '#e0356f'), level: 6 },
        rules: { difficulty: 'easy' },
        scene: { who: 'gallo', lines: ['Welcome! The song is free. The piñata is stubborn.', 'Three good hits and it opens. Whoever is nearest gets the sweets.'] },
        talk: { hello: 'I sing, I shoot, I sing about shooting. ¡Ajúa!', again: 'An encore! I had one ready. I always have one ready.', won: 'I shall write a sad song about this. It will be a hit.', lost: 'That goes in the second verse. With trumpets.', heads: ['¡AJÚA!', 'THE ROOSTER CROWS'] },
        objectives: [{ id: 'pinata', text: 'Break a piñata', test: (r) => burst(r) >= 1, rewards: xp(15) }],
        rewards: { done: [{ k: 'pack', pack: 'scout' }] },
      },
      {
        id: 'relevos', kind: 'twist', title: 'TAG TEAM', twist: 'Two on two. Somebody always rests',
        blurb: 'The cousins only play in turns. So will you: one of your three always sits out.',
        opponent: { captain: 'primo', short: 'PRI', gk: 'dibu', out: ['juancho', 'capitano', 'oscar', 'tarzan', 'bala'], kit: kit('#19c8e6', '#ffffff', '#1f2f7a', '#19c8e6', '#ffb52e'), level: 6 },
        rules: { difficulty: 'normal' },
        scene: { who: 'primo', lines: ['We are nine cousins and we own one pair of boots.', 'So we take turns. Tag! Now you take turns too.'] },
        talk: { hello: 'I am Primo Uno. Primo Dos is parking the car.', again: 'Primo Cuatro wanted to see you again.', won: 'Good! Now you must tell the other eight.', lost: 'That goal was Primo Siete. He is very shy.', heads: ['TAG! YOU WIN', 'NINE COUSINS CELEBRATE'] },
        objectives: [{ id: 'two', text: 'Win by two or more', test: (r) => r.score[0] - r.score[1] >= 2, rewards: xp(15) }],
        rewards: { win: [{ k: 'pack', pack: 'training' }] },
      },
      {
        id: 'calcetin', kind: 'local', title: 'WHO IS THAT?',
        blurb: 'A masked stranger wants a match. The mask is a sock. Nobody has said anything.',
        opponent: { captain: 'calcetin', name: 'Misteriosos', short: '???', gk: 'loco', out: ['kyky', 'chipi', 'magic', 'caroloca', 'josedelu'], kit: kit('#8d86b4', '#f2efe6', '#3a3452', '#f2efe6', '#7ae04a'), level: 7 },
        rules: { venue: 'pue', difficulty: 'normal' },
        scene: { who: 'calcetin', lines: ['We have never met. Not in Rio. Not anywhere.', 'It is NOT a sock. It is a mystery. With a heel.'] },
        talk: { hello: 'I am a stranger. Hello, person I do not know.', again: 'We still have not met. Again.', won: (c) => 'You always do that! I mean... nice to meet you, ' + c.you + '.', lost: (c) => 'Ha! Wait until I tell ' + c.rival + '! I mean. Some people I do not know.', heads: ['THE SOCK IS SWEATING', 'A VERY FAMILIAR LAUGH'] },
        objectives: [{ id: 'clean', text: 'Keep a clean sheet', test: (r) => r.score[1] === 0, rewards: xp(15) }],
        rewards: { win: [{ k: 'pack', pack: 'poach' }] },
      },
      {
        id: 'volcan', kind: 'twist', title: 'LUNCH ON THE VOLCANO', twist: 'Only FUEGO drops',
        blurb: 'Doña Popo cooks with the volcano. Everything comes out a little spicy.',
        opponent: { captain: 'popo', short: 'POP', gk: 'dibu', out: ['bicho', 'diez', 'tarzan', 'rainha', 'oscar'], kit: kit('#ff7a2f', '#2a2030', '#2a2030', '#ff7a2f', '#7ae0ff'), level: 7 },
        rules: { venue: 'pue', difficulty: 'normal', items: ['fuego'] },
        talk: { hello: 'That smoke is only my soup. Mostly.', again: 'You came for more? Bring milk.', won: 'You did not even cry! Have the recipe.', lost: 'Drink some water. It will not help, but drink.', heads: ['CAN TAKE THE HEAT', 'TOO SPICY FOR YOU'] },
        objectives: [{ id: 'three', text: 'Score three goals', test: (r) => r.score[0] >= 3, rewards: xp(15) }],
        rewards: { done: [{ k: 'pack', pack: 'training' }] },
      },
      {
        id: 'canal', kind: 'twist', title: 'THE FLOATING PARTY', twist: 'A piñata, and next goal wins if level',
        blurb: 'Xochimilco: gardens, painted boats, and a birthday nobody will admit to.',
        opponent: { captain: 'chalupa', short: 'CHA', gk: 'arana', out: ['migue', 'zizou', 'dinho', 'bala', 'becks'], kit: kit('#ff8a1f', '#8b3fd0', '#8b3fd0', '#ff8a1f', '#4be0c0'), level: 7 },
        rules: { venue: 'xoc', difficulty: 'normal', ending: 'golden' },
        scene: { who: 'chalupa', lines: ['Everybody aboard! There is cake, music, and a football match.', 'That one in the corner with the sock? No idea. They ate all the crisps.'] },
        talk: { hello: 'My boat does two speeds: slow and party.', again: 'The party never left. Neither did we.', won: 'Three cheers! The boat is yours. Bring it back.', lost: 'You are in the water, friend. Wave to the birthday!', heads: ['PARTY ON YOUR BOAT', 'MAN OVERBOARD'] },
        objectives: [{ id: 'pinata', text: 'Break 2 piñatas', test: (r) => burst(r) >= 2, rewards: xp(20) }],
        rewards: { win: [{ k: 'pack', pack: 'victory' }] },
      },
      {
        id: 'derbi', kind: 'derby', title: 'THE SOCK COMES OFF', opponent: 'rival',
        blurb: (c) => 'The stranger fell in the canal. The sock came off. It was ' + c.rival + ' all along!',
        rules: { venue: 'xoc', difficulty: 'normal' },
        scene: { who: 'rival', lines: ['All right! It was me. It was a sock. It was MY sock.', 'I only wanted one match where you did not know it was me. Happy?'] },
        objectives: [
          { id: 'first', text: 'Win without ever being behind', test: (r) => r.won && r.trailed === 0, rewards: xp(15) },
          { id: 'four', text: 'Score four goals', test: (r) => r.score[0] >= 4, rewards: xp(15) },
        ],
        rewards: { win: [{ k: 'pack', pack: 'rivalry' }] },
      },
      {
        id: 'abuela', kind: 'twist', title: 'LUCHA NIGHT', twist: 'Fights with real moves',
        blurb: 'The arena! Abuela Lucha is 78 and has never lost on a Friday. It is Friday.',
        opponent: { captain: 'abuela', short: 'ABU', gk: 'dibu', out: ['capitano', 'tarzan', 'rei', 'juancho', 'caroloca'], kit: kit('#e0356f', '#ffe14a', '#4a1a5a', '#ffe14a', '#19c8e6'), level: 8 },
        rules: { venue: 'are', difficulty: 'normal', items: ['fist', 'shield', 'turbo'], fight: 'moves' },
        scene: { who: 'abuela', lines: ['In this ring we respect each other. Then we jump on each other.', 'Did you eat? Good. Now guard your left.'] },
        talk: { hello: 'Come here, let me look at you. Too thin. Defend yourself!', again: 'You forgot your jacket last time. And your dignity.', won: 'So strong! Come on Sunday. There will be soup.', lost: 'Up, up, mijo. A bit of cream and it is as good as new.', heads: ['GRANDMA APPROVES', 'PINNED BY GRANDMA'] },
        objectives: [{ id: 'fight', text: 'Win a fight', test: (r) => knockouts(r) >= 1, rewards: xp(15) }],
        rewards: { win: [{ k: 'pack', pack: 'victory' }] },
      },
      {
        id: 'axolote', kind: 'boss', title: 'EL AXOLOTE', twist: 'His crew grows back twice as fast', must: true,
        blurb: 'Pink, cheerful and impossible to keep down. The champion of the arena.',
        opponent: { captain: 'axolote', short: 'AXO', gk: 'loco', out: ['dinho', 'kyky', 'diez', 'bala', 'rainha', 'capitano'], kit: kit('#ff9ad5', '#6a2a8a', '#6a2a8a', '#ff9ad5', '#ffe14a'), level: 9 },
        rules: { venue: 'are', difficulty: 'normal', duration: 120 },
        scene: { who: 'axolote', lines: ['Knock me down! Go on! I grow back. I grew back twice at lunch.', (c) => 'And look who is cheering for you. ' + c.rival + '! With both socks on.'] },
        talk: { hello: 'I smile because my face only does this one.', again: 'Oh good, you grew back too!', won: 'You win! My belt is yours. I will simply grow another one.', lost: 'Still smiling! Always smiling! Next!', heads: ['CHAMPION OF THE ARENA', 'HE GREW BACK'] },
        objectives: [{ id: 'pinata', text: 'Break a piñata', test: (r) => burst(r) >= 1, rewards: xp(20) }],
        rewards: { win: [{ k: 'pack', pack: 'boss' }] },
        coach: { after: 2, hint: 'He is growing slowly today. Open the piñata, then use your power!', rules: { difficulty: 'beginner' } },
      },
    ],
    done: { headline: 'THE MASK IS YOURS', line: 'Keep the mask. I am keeping the sock. See you on the road.' },
    rewards: [{ k: 'badge', id: 'mex', name: 'Champion of the Arena', icon: '🎭' }],
  });
})();
