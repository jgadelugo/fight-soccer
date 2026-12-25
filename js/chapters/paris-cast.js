'use strict';
// Fight Soccer — Road to Legend, Paris: who is who and everything anybody says.
// docs/legends/paris.md. No progress, no matches, no drawing.
(function () {
  const FS = window.FS;
  const L = FS.Legends;
  const Cast = (FS.ParisCast = {});

  // ---------------------------------------------------------------- the people
  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  const person = (id, n, nick, role, bio, style, icon, short, crew, k, gk, out) => ({ id, n, nick, role, bio, style, icon, short, crew, kit: k, prefer: { gk, out } });
  Cast.PEOPLE = {
    lulu: person('lulu', 'Lulu Minuit', 'THE VOICE', 'Runs Canal Minuit', 'Broadcasts from a dead metro station. Pays for nothing.', 'Films you while she beats you', '🎥', 'LUL', 'Canal Minuit',
      kit('#6a3cff', '#ffd36b', '#171233', '#6a3cff', '#19e6c8'), 'loco', ['chipi', 'caroloca', 'dinho', 'rainha', 'becks', 'josedelu']),
    bof: person('bof', 'Monsieur Bof', 'THE CRITIC', 'Reviews everything', 'Has given one good review. It was to a chair. He regrets it.', 'Tidy, tiny, bored of you already', '🧐', 'BOF', 'Les Blasés',
      kit('#d8d3c4', '#23202e', '#23202e', '#d8d3c4', '#ff3d9a'), 'dibu', ['zizou', 'becks', 'josedelu', 'magic', 'rainha', 'diez']),
    odile: person('odile', 'Odile Vroum', 'THE COURIER', 'Delivers croissants, hot', 'Has not stopped since spring. Talks like she is passing by.', 'Faster than the 6:42 and twice as loud', '🛵', 'ODI', 'Express Vroum',
      kit('#ff7a1a', '#111118', '#111118', '#ff7a1a', '#ffffff'), 'loco', ['kyky', 'caroloca', 'chipi', 'oscar', 'rei', 'bicho', 'pulga']),
    projo: person('projo', 'Jo Projo', 'THE LIGHTING MAN', 'Owns one very big lamp', 'Believes nothing happens unless it is lit. Eats in spotlight.', 'Moves the light. Then moves you', '🔦', 'PRO', 'Les Projecteurs',
      kit('#ffe04a', '#2a1a5e', '#2a1a5e', '#ffe04a', '#ff4b4b'), 'arana', ['rainha', 'magic', 'migue', 'dinho', 'zizou', 'becks']),
    dede: person('dede', 'Dédé Duo', 'HALF OF A DUET', 'Used to be two people', 'His partner left. He still passes to him. Sometimes it works.', 'Always looks left first', '🎭', 'DED', 'Le Duo',
      kit('#19b8a6', '#fff6e4', '#fff6e4', '#19b8a6', '#ffb000'), 'dibu', ['pulga', 'dinho', 'magic', 'josedelu', 'zizou', 'rainha']),
    chef: person('chef', 'Chef Beurre', 'THE BUTTER KING', 'Cooks for the night shift', 'The recipe is butter. The secret is also butter.', 'Slippery. Smells wonderful', '🧈', 'CHE', 'La Brigade',
      kit('#fff2b8', '#c8452d', '#c8452d', '#fff2b8', '#2f6fff'), 'loco', ['juancho', 'capitano', 'tarzan', 'bicho', 'bala', 'becks']),
    mime: person('mime', 'Mime Boum', 'THE LOUD MIME', 'Thrown out of mime school', 'Builds walls you cannot see and cannot stop explaining them.', 'Walls. Invisible ones. He will tell you', '🤍', 'MIM', 'Les Bruyants',
      kit('#f4f4f8', '#16161f', '#16161f', '#f4f4f8', '#ff3d9a'), 'arana', ['bala', 'capitano', 'magic', 'migue', 'juancho', 'dinho']),
    ourlet: person('ourlet', 'Mme Ourlet', 'THE SEAMSTRESS', 'Dresses the whole night', 'Can sew anything to anything. Has never once been thanked.', 'Precise. Hates seeing anything twice', '🪡', 'OUR', 'Maison Ourlet',
      kit('#c2185b', '#ffd36b', '#1b1026', '#c2185b', '#19e6c8'), 'dibu', ['diez', 'rei', 'migue', 'pulga', 'zizou', 'rainha']),
    pigeon: person('pigeon', 'Lady Pigeon', 'THE QUEEN OF THE NIGHT', 'Decides who has style', 'Rules every rooftop in the city. Will not discuss the bread.', 'Elegant, winged, never alone', '🕊️', 'PIG', 'La Volière',
      kit('#8f5bd6', '#f2f2f2', '#2a1746', '#8f5bd6', '#ffd36b'), 'arana', ['migue', 'rei', 'pulga', 'diez', 'zizou', 'kyky']),
  };

  // ---------------------------------------------------------------- the Legends
  const power = (act, fx, size, cost, name, shout, color, icon, by) => ({ act, fx, size, cost, name, shout, color, icon, by });
  const look = (skin, hair, hc, beard, stache, acc, ac) => ({ skin, hair, hc, beard, stache, acc, ac });
  const stats = (spd, sho, pas, skl, str) => ({ spd, sho, pas, skl, str });
  // Written out whole, so each passes L.clean as it is and spends the budget.
  const LEGENDS = (Cast.RAW = {
    lulu: { n: 'Lulu Minuit', num: 13, pos: 'fwd', look: look(3, 'quiff', '#ff2bd6', '', false, 'cape', '#6a3cff'), stats: stats(92, 85, 90, 94, 70), perk: 'quick', power: power('blast', 'dizzy', 2, 'none', 'ON AIR', 'WE ARE LIVE!', '#ff7ad9', '🎥', 'Lulu Minuit') },
    bof: { n: 'Monsieur Bof', num: 2, pos: 'def', look: look(1, 'short', '#f2f2f2', '#f2f2f2', true, 'none', '#ffd60a'), stats: stats(80, 88, 95, 91, 78), perk: 'sweet', power: power('wave', 'fool', 2, 'slow', 'BAD REVIEW', 'BOF.', '#ffffff', '🧐', 'Monsieur Bof') },
    odile: { n: 'Odile Vroum', num: 42, pos: 'fwd', look: look(2, 'pony', '#d43b2a', '', false, 'mask', '#ff7a1a'), stats: stats(98, 85, 80, 87, 80), perk: 'speed', power: power('dash', 'knock', 2, 'none', 'HOT DELIVERY', 'SIGN HERE!', '#ff6a1f', '🛵', 'Odile Vroum') },
    projo: { n: 'Jo Projo', num: 60, pos: 'fwd', look: look(4, 'bald', '#111111', '#111111', false, 'shades', '#ffd60a'), stats: stats(84, 91, 84, 87, 84), perk: 'power', power: power('blast', 'freeze', 2, 'none', 'FULL BEAM', 'LIGHTS!', '#ffe94a', '🔦', 'Jo Projo') },
    dede: { n: 'Dédé Duo', num: 11, pos: 'fwd', look: look(2, 'curls', '#6b3f1d', '', true, 'chain', '#19b8a6'), stats: stats(87, 85, 97, 92, 72), perk: 'lungs', power: power('pull', 'fool', 2, 'none', 'TABLE FOR TWO', 'TO YOU! TO ME!', '#6dfc9a', '🎭', 'Dédé Duo') },
    chef: { n: 'Chef Beurre', num: 82, pos: 'def', look: look(1, 'cap', '#d9b45a', '#d9b45a', true, 'none', '#ffd60a'), stats: stats(80, 88, 84, 80, 97), perk: 'brawn', power: power('wave', 'knock', 2, 'tired', 'EXTRA BUTTER', 'BON APPÉTIT!', '#ffe94a', '🧈', 'Chef Beurre') },
    mime: { n: 'Mime Boum', num: 99, pos: 'def', look: look(0, 'band', '#111111', '', false, 'none', '#d43b2a'), stats: stats(86, 83, 84, 91, 84), perk: 'tough', power: power('blast', 'push', 3, 'none', 'INVISIBLE WALL', 'IT IS A WALL!', '#ffffff', '🤍', 'Mime Boum') },
    ourlet: { n: 'Mme Ourlet', num: 38, pos: 'fwd', look: look(3, 'bun', '#f2f2f2', '', false, 'chain', '#ffd36b'), stats: stats(84, 90, 91, 91, 70), perk: 'sweet', power: power('throw', 'freeze', 3, 'none', 'PINS AND NEEDLES', 'STAND STILL!', '#ff7ad9', '🪡', 'Mme Ourlet') },
  });
  Cast.legend = (id) => L.clean(id === 'pigeon' ? FS.Ladder.BOSSES.find((b) => b.id === 'pigeon').legend : LEGENDS[id]);

  // What Madame Ourlet sews with. THREAD is won here; CLOTH came from Buenos Aires.
  Cast.THREAD = power('dash', 'dizzy', 2, 'tired', 'THE LAST TRAIN', 'MIND THE GAP!', '#c79bff', '🚇', 'Canal Minuit');
  Cast.BELL = power('wave', 'dizzy', 2, 'tired', 'COWBELL', 'CLONG!', '#ffd60a', '🔔', 'Big Moo');

  // ---------------------------------------------------------------- the squads
  const list = (a) => (Array.isArray(a) ? a : []);
  const fielded = (you) => [you.gk].concat(list(you.out));
  const owned = (you) => fielded(you).concat(list(you.bench), list(you.owned));
  const theirs = (rival) => [rival.gk].concat(list(rival.out), list(rival.signings));

  // Never one of your four. Past that: somebody you have not got, then somebody
  // the rival has not, then this crew's own sort. No dice, so a reload agrees.
  Cast.squad = function (id, o) {
    const you = (o && o.you) || {};
    const rival = (o && o.rival) || {};
    const not = fielded(you);
    const have = owned(you);
    const them = theirs(rival);
    const prefer = Cast.PEOPLE[id].prefer;
    // The couriers are chosen for their legs, whoever has signed them.
    const legs = id === 'odile' ? (s) => (s.stats.spd >= 90 ? -400 : 0) : () => 0;
    const pick = (keeper, n, first) => {
      const rank = (s) => legs(s) + (have.includes(s.id) ? 200 : 0) + (them.includes(s.id) ? 100 : 0) + (first.includes(s.id) ? first.indexOf(s.id) : 50);
      return FS.STARS.filter((s) => (s.pos === 'gk') === keeper && !not.includes(s.id))
        .sort((a, b) => rank(a) - rank(b) || a.price - b.price || (a.id < b.id ? -1 : 1))
        .slice(0, n)
        .map((s) => s.id);
    };
    return { gk: pick(true, 1, [prefer.gk])[0], out: pick(false, 2, prefer.out) };
  };

  // ---------------------------------------------------------------- what they say
  // The words are being written: until then everybody says something short.
  Cast.scene = (e, when) => [{ who: 'lulu', text: 'Canal Minuit. ' + String(e).toUpperCase() + ', ' + when + '.' }];
  Cast.news = (e, info) => ({ title: info && info.won ? 'THE CITY IS TALKING' : 'BOF, SAYS EVERYBODY', sub: 'More after this short power cut.' });
  Cast.blurb = () => 'One stop down the line.';
})();
