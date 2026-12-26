'use strict';
// Fight Soccer — Road to Legend, chapter 1: The Neighborhood, in Rio.
// Only what is true of this chapter. What the fields mean: docs/legends/chapter-interface.md
(function () {
  const FS = window.FS;
  const boss = (id) => FS.Ladder.BOSSES.find((b) => b.id === id);
  // A line of its own for a Rookie career, once ctx says it is one. Classic keeps its own.
  const lesson = (rookie, usual) => (c) => (c.rookie ? rookie : typeof usual === 'function' ? usual(c) : usual);

  FS.CareerChapters.add({
    id: 'rio',
    order: 1,
    name: 'THE NEIGHBORHOOD',
    place: 'Rio',
    venue: 'rio',
    unlock: null,
    intro: 'One cage in Rio. One crew. One rival who will not let it go.',
    fixtures: [
      {
        id: 'first', kind: 'rival', title: 'FIRST MEETING', opponent: 'rival',
        blurb: lesson('Two crews, one cage. Pass to a friend, then shoot in the GREEN.', (c) => 'Rio, one cage, two crews. ' + c.rival + ' got here first.'),
        rules: { difficulty: 'easy' },
        rewards: { done: [{ k: 'pack', pack: 'scout', must: true }] },
      },
      {
        id: 'pickup', kind: 'local', title: 'THE PICKUP GAME',
        blurb: lesson('Profe Siesta’s class: pass to whoever stands alone.', 'Profe Siesta runs the morning game. Bring your new signing.'),
        opponent: { captain: 'siesta', short: 'SIE', gk: 'arana', out: ['capitano', 'diez', 'zizou'], kit: { c1: '#3d6fd6', c2: '#e9f1ff', shorts: '#1c2f5e', socks: '#e9f1ff', gk: '#ffb703' } },
        rules: { difficulty: 'easy' },
        talk: { hello: 'Shoes on? Good. Let us play.', won: 'Not bad. Class dismissed.', lost: 'Homework: losing less. Due tomorrow.', heads: ['CLASS DISMISSED', 'SCHOOL IS IN SESSION'] },
        objectives: [{ id: 'clean', text: 'Keep a clean sheet', test: (r) => r.score[1] === 0, rewards: [{ k: 'xp', n: 10 }] }],
        rewards: { win: [{ k: 'pack', pack: 'poach' }] },
      },
      {
        id: 'turbo', kind: 'twist', title: 'TURBO STREET', twist: 'Only TURBO drops',
        blurb: lesson('Only TURBO drops. Train your crew, then grab it and run.', 'Nonna’s rules: only TURBO drops.'),
        opponent: { captain: 'nonna', short: 'NON', gk: 'arana', out: ['caroloca', 'zizou', 'kyky'], kit: { c1: '#c8102e', c2: '#fff8e7', shorts: '#fff8e7', socks: '#c8102e', gk: '#3ddc97' } },
        rules: { difficulty: 'easy', items: ['turbo'] },
        talk: { hello: 'Eat first. Then we play. Fast!', won: 'So quick! Sit, you earned a meatball.', lost: 'Too slow! Go home, eat, come back faster.', heads: ['NONNA IS IMPRESSED', 'NONNA WINS THE DASH'] },
        objectives: [{ id: 'three', text: 'Score three goals', test: (r) => r.score[0] >= 3, rewards: [{ k: 'xp', n: 10 }] }],
        rewards: { done: [{ k: 'pack', pack: 'training' }] },
      },
      {
        id: 'rematch', kind: 'derby', title: 'THE REMATCH', opponent: 'rival',
        blurb: lesson('Fill the star meter, then use your captain’s power!', (c) => c.rival + ' again, and this time they have ' + (c.signed || 'a score to settle') + '.'),
        rules: { difficulty: 'normal' },
        rewards: { done: [{ k: 'captain' }], win: [{ k: 'pack', pack: 'rivalry' }] },
      },
      {
        id: 'salsa', kind: 'boss', title: 'CAPT. SALSA', twist: 'Only FUEGO and TURBO drop', must: true,
        blurb: lesson('The king of Rio! Pass, grab FUEGO and use your power.', 'The king of the neighborhood. Beat him and Rio is yours.'),
        opponent: { captain: 'salsa', short: 'SAL', gk: 'arana', out: ['juancho', 'kyky', 'rei'], kit: { c1: '#d43b2a', c2: '#ffd60a', shorts: '#18181f', socks: '#d43b2a', gk: '#ffb703' } },
        rules: { difficulty: 'normal', items: ['fuego', 'turbo'] },
        talk: { hello: () => boss('salsa').taunt, again: 'Back already? I saved you some sauce.', won: 'Too hot for me! Rio is yours.', lost: 'Ha! Extra spicy. Come back thirsty.', heads: ['RIO IS YOURS', 'SALSA STAYS ON TOP'] },
        rewards: { win: [{ k: 'pack', pack: 'boss' }] },
        // Rookie only: after two losses, a kinder try at the same prize.
        coach: { after: 2, hint: 'Salsa will go easy. Pass before they reach you, then shoot in the GREEN!', rules: { difficulty: 'beginner' } },
      },
    ],
    done: { headline: 'RIO IS YOURS', line: 'King of Rio? Fine. Next time, on our streets.' },
    rewards: [{ k: 'badge', id: 'rio', name: 'King of Rio', icon: '🏆' }],
  });
})();
