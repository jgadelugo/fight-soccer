'use strict';
// Fight Soccer — Road to Legend, Buenos Aires: who is who and everything anybody
// says. docs/legends/buenos-aires.md. No progress, no matches, no drawing.
(function () {
  const FS = window.FS;
  const L = FS.Legends;
  const Cast = (FS.BueCast = {});

  // ---------------------------------------------------------------- the people
  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  const person = (id, n, nick, role, bio, style, icon, short, crew, k, gk, out) => ({ id, n, nick, role, bio, style, icon, short, crew, kit: k, prefer: { gk, out } });
  Cast.PEOPLE = {
    nina: person('nina', 'Nina Polvo', 'THE DUST DEVIL', 'Pitch bookings, from a crate', 'Keeps a ledger of everybody who owes her a bus fare.', 'Fast, small and never stops talking', '🌪️', 'NIN', 'La Polvareda',
      kit('#a6e22e', '#14233f', '#14233f', '#a6e22e', '#ffffff'), 'loco', ['chipi', 'caroloca', 'kyky', 'dinho', 'rainha', 'becks']),
    perdon: person('perdon', 'Don Perdón', 'THE POLITE ONE', 'Enforcer and baker', 'Apologises before, during and after. Cannot stand a mess.', 'Huge, gentle and hits like a wardrobe', '🤗', 'PER', 'Los Disculpas',
      kit('#9fd8ff', '#ffffff', '#1c3a5e', '#9fd8ff', '#ffd60a'), 'dibu', ['oscar', 'bicho', 'juancho', 'capitano', 'tarzan', 'zizou']),
    tito: person('tito', 'Tito Diez', 'THE AGENT', 'Represents everyone', 'Two phones, neither charged. Ten percent of everything.', 'Slips in, takes the ball, takes a cut', '📱', 'TIT', 'Tito & Co',
      kit('#14141c', '#ffd60a', '#14141c', '#ffd60a', '#ff4b4b'), 'dibu', ['rei', 'diez', 'josedelu', 'becks', 'magic', 'rainha']),
    tarjeta: person('tarjeta', 'Doña Tarjeta', 'THE LAW', 'Self-appointed referee', 'Bought a whistle in 1987. Nobody ever made her a referee.', 'Throws cards. Books people for weather', '🟥', 'TAR', 'La Ley',
      kit('#ffe100', '#111111', '#111111', '#ffe100', '#d4202a'), 'loco', ['bala', 'bicho', 'juancho', 'zizou', 'dinho', 'tarzan']),
    primo: person('primo', 'Primo Nueve', 'COUSIN Nº 9', 'One of many cousins', 'The family ran out of names. Cannot say which cousins play.', 'There is always one more of them', '👪', 'PRI', 'Los Primos',
      kit('#178a46', '#fff3d6', '#fff3d6', '#178a46', '#ff7ad9'), 'loco', ['bicho', 'oscar', 'pulga', 'rainha', 'tarzan', 'becks']),
    chispa: person('chispa', 'Gala Chispa', 'THE ELECTRICIAN', 'Fixes the street lights', 'Turns the lights off when she is losing. Calm. Very calm.', 'Waits, then everything goes dark', '💡', 'CHI', 'Apagón FC',
      kit('#1b2a6b', '#19e6ff', '#0f1633', '#19e6ff', '#ffd60a'), 'loco', ['rainha', 'becks', 'dinho', 'magic', 'caroloca', 'kyky', 'migue']),
    moo: person('moo', 'Big Moo', 'THE BOSS', 'Owns the last pitch', 'Speaks of Big Moo in the third person. Touchy about the bell.', 'Does not go round people. Goes through', '🐮', 'MOO', 'El Corral',
      kit('#9c1c1c', '#f2f2f2', '#1a0c0c', '#9c1c1c', '#ff9a1f'), 'arana', ['capitano', 'juancho', 'tarzan', 'oscar', 'bala', 'bicho']),
  };

  // What they wear against a crew in this kit: their own, or a change of shirt
  // when the two could be mixed up. Any home, any colours the player picks.
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16) || 0);
  const apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  Cast.kit = function (id, against) {
    const k = Cast.PEOPLE[id].kit;
    if (!against || !against.c1) return Object.assign({}, k);
    const change = [k, kit(k.c2, k.c1, k.shorts, k.c2, k.gk), kit(k.shorts, k.c2 === k.shorts ? k.c1 : k.c2, k.shorts, k.socks, k.gk)];
    const far = (q) => apart(q.c1, against.c1);
    return Object.assign({}, change.find((q) => far(q) >= 90) || change.reduce((a, b) => (far(b) > far(a) ? b : a)));
  };

  // ---------------------------------------------------------------- the Legends
  const power = (act, fx, size, cost, name, shout, color, icon, by) => ({ act, fx, size, cost, name, shout, color, icon, by });
  const look = (skin, hair, hc, beard, stache, acc, ac) => ({ skin, hair, hc, beard, stache, acc, ac });
  const stats = (spd, sho, pas, skl, str) => ({ spd, sho, pas, skl, str });
  // Written out whole, so each passes L.clean as it is and spends the budget.
  const LEGENDS = (Cast.RAW = {
    nina: { n: 'Nina Polvo', num: 8, pos: 'fwd', look: look(2, 'cap', '#2b1a0e', '', false, 'chain', '#a6e22e'), stats: stats(96, 80, 90, 95, 70), perk: 'speed', power: power('dash', 'dizzy', 2, 'none', 'DUST DEVIL', '¡POLVO!', '#ffffff', '🌪️', 'Nina Polvo') },
    perdon: { n: 'Don Perdón', num: 4, pos: 'def', look: look(3, 'short', '#2b1a0e', '#2b1a0e', true, 'none', '#ffd60a'), stats: stats(82, 84, 80, 83, 98), perk: 'brawn', power: power('blast', 'freeze', 3, 'tired', 'GROUP HUG', 'SO SORRY!', '#7fe9ff', '🤗', 'Don Perdón') },
    tito: { n: 'Tito Diez', num: 10, pos: 'fwd', look: look(1, 'quiff', '#111111', '', true, 'shades', '#ffd60a'), stats: stats(86, 86, 96, 92, 72), perk: 'quick', power: power('pull', 'dizzy', 2, 'none', 'TEN PERCENT', 'MY CUT!', '#ffe94a', '📱', 'Tito Diez') },
    tarjeta: { n: 'Doña Tarjeta', num: 87, pos: 'def', look: look(1, 'curls', '#c4bfd4', '', false, 'none', '#ffd60a'), stats: stats(84, 90, 86, 82, 89), perk: 'tough', power: power('throw', 'freeze', 3, 'card', 'RED CARD', '¡FUERA!', '#ff4b4b', '🟥', 'Doña Tarjeta') },
    primo: { n: 'Primo Nueve', num: 9, pos: 'fwd', look: look(3, 'afro', '#111111', '', false, 'mask', '#6dfc9a'), stats: stats(89, 89, 84, 86, 84), perk: 'lungs', power: power('blast', 'fool', 2, 'none', 'WHICH COUSIN', '¡PRIMOS!', '#6dfc9a', '👪', 'Primo Nueve') },
    chispa: { n: 'Gala Chispa', num: 22, pos: 'fwd', look: look(4, 'pony', '#19e6ff', '', false, 'patch', '#ffd60a'), stats: stats(88, 91, 86, 89, 76), perk: 'sweet', power: power('wave', 'freeze', 2, 'slow', 'BLACKOUT', 'LIGHTS OUT', '#c79bff', '💡', 'Gala Chispa') },
 });
  Cast.legend = (id) => L.clean(id === 'moo' ? FS.Ladder.BOSSES.find((b) => b.id === 'toro').legend : LEGENDS[id]);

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
    const want = (o && o.want) || '';
    const not = fielded(you);
    const have = owned(you);
    const them = theirs(rival);
    const prefer = Cast.PEOPLE[id].prefer;
    const pick = (keeper, n, first) => {
      const rank = (s) => (s.id === want ? -1000 : (have.includes(s.id) ? 200 : 0) + (them.includes(s.id) ? 100 : 0) + (first.includes(s.id) ? first.indexOf(s.id) : 50));
      return FS.STARS.filter((s) => (s.pos === 'gk') === keeper && !not.includes(s.id))
        .sort((a, b) => rank(a) - rank(b) || a.price - b.price || (a.id < b.id ? -1 : 1))
        .slice(0, n)
        .map((s) => s.id);
    };
    return { gk: pick(true, 1, [prefer.gk])[0], out: pick(false, 2, prefer.out) };
  };

  Cast.free = function (ctx) {
    const gone = owned((ctx && ctx.you) || {}).concat(theirs((ctx && ctx.rival) || {}));
    return FS.STARS.filter((s) => s.pos !== 'gk' && !gone.includes(s.id))
      .sort((a, b) => b.ovr - a.ovr || b.price - a.price || (a.id < b.id ? -1 : 1))
      .map((s) => s.id);
  };

  // ---------------------------------------------------------------- what they say
  const read = (info) => Object.assign(
    { leg: '', retry: false, lost: 0, help: false, won: false, score: [0, 0], pens: null, replay: false, you: '', rival: '', captain: '', rivalCaptain: '', home: '', first: true, last: null, record: { w: 0, l: 0 }, count: 0, signedYou: '', signedRival: '', target: '', stars: 0 },
    info
  );
  const say = (who, text) => ({ who, text });
  const lines = (...a) => a.filter(Boolean).slice(0, 4);
  // A score the way the rival tells it: theirs first.
  const flip = (s) => s[1] + '-' + s[0];
  const blowout = (s) => Math.abs(s[0] - s[1]) >= 3;

  // The rival is who they were in Rio. won/lost are the rival's: beat = you have
  // beaten them every time, top = they have beaten you every time.
  const RIVAL = {
    'DJ Mareo': {
      hello: 'Surprise set! Nobody booked me. Nobody ever does. I play anyway.',
      beat: 'You have beaten me every single time. I made a sad song. It slaps.',
      top: 'I have never lost to you. I made it a ringtone. Listen. Listen again.',
      pensL: 'Penalties are just a drum solo you can lose. I want a rematch track.',
      pensW: 'Remember the penalties? I remix that moment every night.',
      blowL: (s) => s + '. I deleted the footage. Then the camera. Then the cameraman’s number.',
      blowW: (s) => s + '. That was not a match, that was my greatest hit.',
      lastL: (s) => s + ' last time. I have been angry in four-four ever since.',
      lastW: (s) => s + ' last time. I played it back with air horns.',
      even: 'One each, two beats. Somebody has to drop. It is you.',
      home: 'These are my streets. The speakers on every corner owe me.',
      away: 'So this is your hometown? Quiet. I will fix that.',
      signed: (n) => n + ' is on my crew now. I do the music, ' + n + ' does the kicking.',
      won: 'The crowd wants an encore. I want my money back. From who? Unclear.',
      lost: 'And that is the drop. You may dance. Sadly, but you may.',
      rev: 'Fine. This one is the extended mix. Turn it up.',
    },
    'Tía Chancla': {
      hello: 'You did not call. You did not write. So I came. Stand up straight.',
      beat: 'You beat me every time. Have you no respect for your auntie?',
      top: 'I have beaten you every time. Eat something. You look defeated.',
      pensL: 'Penalties. In my house that does not count. This is not my house. Yet.',
      pensW: 'Those penalties. I still tell it at dinner. Twice a night.',
      blowL: (s) => s + '. Nobody in the family hears about this. Nobody. Swear it.',
      blowW: (s) => s + '. I had it stitched on a cushion.',
      lastL: (s) => s + ' last time. The slipper has been stretching since.',
      lastW: (s) => s + ' last time. I was gentle. I will not be again.',
      even: 'One each. Somebody is getting the slipper, and I hold the slipper.',
      home: 'My own street. Wipe your feet before you lose on it.',
      away: 'Your hometown, eh? Your neighbours say you never visit.',
      signed: (n) => n + ' plays for me now. ' + n + ' eats properly. Look at those legs.',
      won: 'Fine. Take your win. Take a sweater too, it gets cold.',
      lost: 'There. Now go to your room and think about your marking.',
      rev: 'Round two. I brought the other slipper.',
    },
    'Yeti Beto': {
      hello: 'I walked here from somewhere cold. It was not a short walk. Play me.',
      beat: 'You beat me every time. My cave is full of tissues.',
      top: 'Beto wins every time. Beto is not even warmed up. Beto never warms up.',
      pensL: 'Penalties melt me. Under all this fur is a very nervous man.',
      pensW: 'I was ice on those penalties. You were soup.',
      blowL: (s) => s + '. I sat in a freezer for a week to forget. Did not work.',
      blowW: (s) => s + '. Avalanche. You were the village.',
      lastL: (s) => s + ' last time. I have been cooling on it. I am not cool.',
      lastW: (s) => s + ' last time. Bring a coat.',
      even: 'One each. The third one is where the frostbite starts.',
      home: 'These are my streets. Yes, the snow man is from here. Deal with it.',
      away: 'Your home is very warm. I hate it. I will take it out on you.',
      signed: (n) => n + ' is with me now. Shivers a lot. Runs very fast because of it.',
      won: 'I blame the weather. There is too much of it and it is all warm.',
      lost: 'Cold. That is how it feels, yes? Good.',
      rev: 'This time I have not shaved. Now you are in trouble.',
    },
    'Don Imán': {
      hello: 'Everything comes to me in the end. Today it was you. How nice.',
      beat: 'You have beaten me every time. It is not natural. I attract wins.',
      top: 'Every time we meet, the win comes to me. I do not even call it.',
      pensL: 'Penalties. The ball pulled away from me. Balls do not do that.',
      pensW: 'Those penalties came to me like pigeons to a gentleman.',
      blowL: (s) => s + '. A gentleman does not remember. This one does. Nightly.',
      blowW: (s) => s + '. So attractive, that scoreline. I framed it.',
      lastL: (s) => s + ' last time. I have been polishing my magnet and my grudge.',
      lastW: (s) => s + ' last time. Do not feel bad. Physics.',
      even: 'One each. Opposites attract, and I am the opposite of losing.',
      home: 'My streets. The manhole covers lean towards me when I pass.',
      away: 'Your hometown is charming. It likes me more already.',
      signed: (n) => n + ' came to me. I did nothing. I simply stood there, handsomely.',
      won: 'Keep it. It will find its way back to me. Everything does.',
      lost: 'As expected. Victory, come here. Good victory.',
      rev: 'Now I turn the magnet all the way up.',
    },
  };
  const voice = (v) => RIVAL[v.rivalCaptain] || RIVAL['Don Imán'];

  // The rival's first words, from what really happened.
  function opening(v) {
    const R = voice(v);
    const { w, l } = v.record;
    const last = v.last;
    if (!last) return R.hello;
    if (w >= 2 && !l) return R.beat;
    if (l >= 2 && !w) return R.top;
    if (last.pens) return last.won ? R.pensL : R.pensW;
    if (blowout(last.score)) return (last.won ? R.blowL : R.blowW)(flip(last.score));
    if (w === l && v.count > 1) return R.even;
    return (last.won ? R.lastL : R.lastW)(flip(last.score));
  }
  const street = (v) => (v.home === 'rival' ? voice(v).home : v.home === 'you' ? voice(v).away : '');
  const stole = (v) => (v.signedRival ? voice(v).signed(v.signedRival) : '');

  const MOO_BEFORE = [
    [say('moo', 'Big Moo does not go round people. Big Moo goes through.'), say('nina', 'Second half he sees red. Step aside or jump. Let the wall meet him.'), say('moo', 'Big Moo has met the wall. Big Moo and the wall are not friends.')],
    [say('moo', 'You came back. Big Moo polished the bell for the occasion.'), say('nina', 'When he paws the dirt, move. Sideways. Not later. Sideways.'), say('you', 'What if we beat him in a fight?'), say('nina', 'Then he sulks, and a sulking man does not charge. Write that down.')],
    [say('nina', 'I stuffed a sock in the bell. He cannot hear himself. He is rattled.'), say('moo', 'Big Moo’s bell sounds... woolly. Big Moo feels small.'), say('nina', 'The sock is a clean one. Mostly. That is one bus fare.')],
    [say('moo', 'Again? Big Moo admires this. Big Moo will still flatten it.'), say('nina', 'The sock is still in. I am charging him rent for the sock.'), say('moo', 'Big Moo has not agreed to the rent.')],
  ];
  const MOO_LOST = [
    [say('moo', 'Big Moo went through. As announced.'), say('nina', 'Nobody goes home. We go again. Ledger says you still owe me.')],
    [say('moo', 'Twice. Big Moo is very pleased with the bell today.'), say('nina', 'Keep him talking. I am going to find a sock.')],
    [say('moo', 'Big Moo won, with a sock. Imagine Big Moo without the sock.'), say('perdon', 'So sorry. I brought a cake for losing. It is the big one.')],
  ];

  function before(e, v) {
    switch (e) {
      case 'dirt':
        return lines(
          say('nina', 'Stop. You walked across my pitch. That is one bus fare.'),
          v.home === 'you' ? say('nina', 'I know that accent. You left. One bus fare, plus all the interest.') : say('you', 'We are the champions of Rio.'),
          v.home === 'you' ? say('you', 'I am home, Nina.') : say('nina', 'Champions pay double. Sand is extra. This is dirt, so it is extra.'),
          say('nina', 'Ball stops quick here. Slides do not. Beat me and I might be nice.')
        );
      case 'enforcers':
        return lines(
          say('perdon', 'I am so sorry. I will be hitting you. There is lemon cake after.'),
          say('nina', 'Do not get crumbs on anything. He hits harder when it is messy.'),
          say('you', 'Is he going to apologise the whole time?'),
          say('perdon', 'Only before, during and after. I am not a monster.')
        );
      case 'scout':
        return lines(
          say('tito', 'Tito Diez. I represent you. You did not know? Neither did I.'),
          v.target ? say('tito', 'See ' + v.target + '? My client. Beat us and we talk business.') : say('tito', 'My client is a surprise. To me also. Both my phones are flat.'),
          say('nina', 'He takes ten percent. Of everything. He once took ten percent of a nap.'),
          say('tito', 'And it was a very good nap.')
        );
      case 'uninvited':
        return lines(
          say('rival', opening(v)),
          stole(v) ? say('rival', stole(v)) : street(v) ? say('rival', street(v)) : say('rival', 'Nobody invited me. I checked. Then I came twice as hard.'),
          say('nina', 'Friend of yours? That is a second bus fare. And a third for the noise.'),
          v.signedYou ? say('you', v.signedYou + ' says hello. We are very happy together.') : say('you', v.home === 'rival' ? 'So this is your street. It shows.' : 'You followed us all the way here?')
        );
      case 'short':
        return lines(
          say('tarjeta', 'Yellow for arriving. One of yours sits for twenty seconds.'),
          say('you', 'We have not even kicked off!'),
          say('tarjeta', 'Yellow for arguing. I bought this whistle in 1987. It gets used.'),
          say('nina', 'She is not a referee. Nobody tell her. I like having kneecaps.')
        );
      case 'cup':
        if (v.leg === 'final') {
          return lines(
            say('chispa', 'Nice lights you have, Nina. It would be a shame if they blinked.'),
            say('nina', 'You fixed them last week. You charged me twice.'),
            say('chispa', 'If I am winning, they stay on. Simple wiring.'),
            say('nina', 'Win the cup and I knock a whole bus fare off. One. Whole.')
          );
        }
        if (v.lost >= 2) return lines(say('primo', 'We brought so many cousins. Some are not cousins. Nobody checked.'), say('nina', 'I check. I count everybody. Everybody owes me.'));
        if (v.lost === 1) return lines(say('primo', 'You again. Which cousin are you? No? Still the other team.'), say('nina', 'They swapped two cousins at half time. Watch the shirt numbers.'));
        return lines(
          say('primo', 'Cousin Nine. Or Eleven. Which cousin are you? None? Enemy.'),
          say('nina', 'My cup, my rules. Entry is one bus fare per leg. Of each player.'),
          say('primo', 'Family rule: if one cousin is fouled, all of us fall over.')
        );
      case 'revenge':
        return lines(
          say('rival', opening(v)),
          (street(v) || stole(v)) && say('rival', street(v) || stole(v)),
          say('rival', voice(v).rev),
          v.last && !v.last.won ? say('you', 'This is the revenge match. Ours.') : say('nina', 'The paper calls this a revenge match. I sold them the headline.')
        );
      case 'moo':
        if (v.help) return MOO_BEFORE[v.lost > 2 ? 3 : 2].slice();
        return MOO_BEFORE[Math.min(Math.max(v.lost, 0), 3)].slice();
    }
    return [];
  }

  function after(e, v) {
    const won = v.won;
    switch (e) {
      case 'dirt':
        return won
          ? lines(say('nina', 'Fine. You may use the pitch. I am your guide now. Guides charge.'), say('you', 'How much?'), say('nina', 'Start a tab. It is already started. You are on page two.'))
          : lines(say('nina', 'You lost to a woman with a ledger. It happens. It is all in here.'), say('nina', 'Good news: I also sell guiding. Come. Mind the chickens.'));
      case 'enforcers':
        return won
          ? lines(say('perdon', 'Oh, well done. Sorry for your shins. Sorry you had to beat me.'), say('perdon', 'Take two slices. No, over the plate. Over the PLATE.'), say('nina', 'He likes you. Now never tell anybody about the plate.'))
          : lines(say('perdon', 'I am so sorry. Ice for the knee, and a muffin for the dignity.'), say('you', 'The muffin is actually great.'), say('perdon', 'I know. I am sorry about that too.'));
      case 'scout':
        return won
          ? lines(say('tito', 'A beautiful defeat. I am proud to have represented both sides.'), say('nina', 'He wants ten percent of your win. Give him the nil.'))
          : lines(say('tito', 'I win! Which means you lose ten percent less than you think.'), say('nina', 'That is not maths.'), say('tito', 'It is agent maths. Very exclusive.'));
      case 'uninvited':
        if (won) return lines(say('rival', voice(v).won), say('rival', v.pens ? flip(v.pens) + ' on penalties. I will be saying that in my sleep.' : blowout(v.score) ? flip(v.score) + '. Do not put it in the paper. It is in the paper, is it not?' : flip(v.score) + '. That is nothing. I have dropped more than that in a sofa.'), say('nina', 'Sore loser fee: one bus fare.'));
        return lines(say('rival', voice(v).lost), say('rival', v.pens ? flip(v.pens) + ' on penalties. Somebody write that on a wall.' : flip(v.score) + '. I will say it slowly, for your newspaper.'), say('you', 'We are not finished.'), say('nina', 'You are a bit finished. Tomorrow you are less finished.'));
      case 'short':
        return won
          ? lines(say('tarjeta', 'I would book you for winning, but my pencil is down to a stub.'), say('nina', 'That is the nicest thing she has said since 1987.'))
          : lines(say('tarjeta', 'Justice. Sweet, unreviewable justice.'), say('tarjeta', 'Yellow for that face. Yes, that one.'), say('you', 'It is my only face.'));
      case 'cup':
        if (v.leg === 'final') {
          return won
            ? lines(say('chispa', 'The lights stayed on. I want that understood.'), say('nina', 'The cup is dented. One dent is free. New dents cost a bus fare.'), say('perdon', 'Sorry. I already polished it. With cake. Sorry.'))
            : lines(say('chispa', 'Lovely match. Goodnight.'), say('you', 'Did she just turn off the moon?'), say('nina', 'A street light. Do not let her hear you. She loves that.'));
        }
        if (won) return lines(say('primo', 'Cousin Four is crying. So is Nine. Wait. I am Nine.'), say('nina', 'Final next. Gala Chispa. Bring your own light.'));
        if (v.lost >= 2) return lines(say('nina', 'Five cousins on the pitch. I counted. Twice. They are thrown out.'), say('primo', 'He is a cousin by marriage!'), say('nina', 'He is a lamp post in a shirt. You are through.'));
        return lines(say('primo', 'The family wins! Which family? All of it!'), say('nina', 'Semis are play until you win. I charge per attempt. Good luck.'));
      case 'revenge':
        return won
          ? lines(say('rival', voice(v).won), v.signedRival ? say('rival', v.signedRival + ' says it was not my fault. I made ' + v.signedRival + ' say it.') : say('rival', 'I am not leaving. I have decided I live here now.'), say('nina', 'Front page. You get the photo. I get the fee.'))
          : lines(say('rival', voice(v).lost), say('rival', flip(v.pens || v.score) + '. Shall I spell it? I brought letters.'), say('nina', 'Paper says you were robbed. I did not pay them to say that. Much.'));
      case 'moo':
        if (won) return lines(say('moo', 'Big Moo... went round. Once. Nobody saw.'), say('moo', 'Take the cowbell. Not THE bell. A bell. Big Moo is not an animal.'), say('nina', 'Buenos Aires is yours. My bill is not.'));
        return MOO_LOST[Math.min(Math.max(v.lost, 1), 3) - 1].slice();
    }
    return [];
  }

  // Tito with the papers out.
  function offer(v) {
    return lines(
      v.won ? say('tito', v.target ? 'You won, so ' + v.target + ' is on the table. So is my ten percent.' : 'You won, so the table is open. So is my ten percent.')
        : say('tito', 'You lost, so I brought a different client. Very similar. Cheaper.'),
      say('tito', 'Sign here, here, and on my other phone. It is off. Sign harder.'),
      say('nina', 'Read the small print. There is no small print. It is a napkin.')
    );
  }

  function champion(v) {
    return lines(
      say('moo', v.lost >= 2 ? 'Big Moo needs a moment. Big Moo is keeping the sock.' : 'Big Moo needs a moment. And a tissue. A big one.'),
      v.record.w > v.record.l ? say('rival', 'Champions, fine. I am only following you to Paris to watch you trip.') : say('rival', 'Keep your city. I still have your number. I will use it in Paris.'),
      say('nina', 'You owe me eleven bus fares. Paris is far. Pay me there.'),
      say('perdon', 'I packed a cake for the plane. Sorry. It is a whole cake.')
    );
  }

  Cast.scene = function (e, when, info) {
    const v = read(info);
    if (when === 'champion') return champion(v);
    if (when === 'offer') return offer(v);
    return (when === 'after' ? after : before)(e, v);
  };

  // ---------------------------------------------------------------- the paper
  const news = (title, sub) => ({ title, sub });
  // [won, lost]
  const NEWS = {
    dirt: [news('NEW CREW LEARNS TO SLIDE', 'Pitch gains two trenches and one complaint.'), news('DIRT 1, CHAMPIONS 0', 'The ground wins again, says the ground’s landlady.')],
    enforcers: [news('POLITE MAN POLITELY BEATEN', 'He apologised for losing. Then for the apology.'), news('“SO SORRY,” SAYS WINNER', 'Victims report bruises and an excellent lemon cake.')],
    scout: [news('AGENT LOSES, BILLS BOTH TEAMS', 'Ten percent of a defeat is still ten percent.'), news('AGENT WINS, CANNOT CALL ANYONE', 'Both phones flat. Neighbours asked for a charger.')],
    short: [news('THREE PLAYERS BEAT THE LAW', 'Law says it will appeal to itself.'), news('LAW UPHELD, MOSTLY BY THE LAW', 'Forty cards shown. One to a passing cloud.')],
    semi: [news('COUSINS OUTNUMBERED AT LAST', 'Family meeting called. Nobody knows who to invite.'), news('TOO MANY COUSINS', 'Challengers lose count, then the match.')],
    final: [news('THE DENTED CUP HAS AN OWNER', 'Street lights remain on. Officials astonished.'), news('LIGHTS OUT FOR THE CHALLENGERS', 'Electrician denies it, one hand on a switch.')],
  };

  Cast.news = function (e, info) {
    const v = read(info);
    const i = v.won ? 0 : 1;
    if (e === 'cup' && v.leg !== 'final' && !v.won && v.lost >= 2) return news('FIFTH COUSIN FOUND ON PITCH', 'Semifinal turned round. He was a lamp post in a shirt.');
    if (e === 'cup') return Object.assign({}, NEWS[v.leg === 'final' ? 'final' : 'semi'][i]);
    if (e === 'moo') {
      return v.won ? news('BIG MOO GOES ROUND', 'For the first time in his life.')
        : v.lost >= 2 ? news('SOCK FOUND IN FAMOUS BELL', 'Nina Polvo denies everything and invoices him.')
          : news('BIG MOO GOES THROUGH', 'As announced. The wall declined to comment.');
    }
    if (e === 'uninvited' || e === 'revenge') {
      const big = e === 'revenge';
      if (v.pens) return v.won ? news('SETTLED FROM THE SPOT', 'Loser seen arguing with the penalty mark.') : news('PENALTY HEARTBREAK', 'The spot was “slightly to the left”, claim fans.');
      if (blowout(v.score)) return v.won ? news(big ? 'REVENGE, WITH EXTRA' : 'PARTY CRASHER FLATTENED', 'Scoreboard operator asks for more numbers.') : news('NOBODY SAW ANYTHING', 'Says the home crew, to a crowd that saw everything.');
      if (v.won) return news(big ? 'REVENGE SERVED IN THE DUST' : 'UNINVITED, UNSUCCESSFUL', (v.rivalCaptain || 'The rival') + ' insists the match was a rehearsal.');
      return news(big ? 'THE RIVAL GETS THE LAST WORD' : 'GATECRASHER TAKES THE CAKE', (v.rivalCaptain || 'The rival') + ' has already had it framed.');
    }
    return Object.assign({}, (NEWS[e] || NEWS.dirt)[i]);
  };

  // ---------------------------------------------------------------- the map
  const BLURB = {
    dirt: 'Nina Polvo books the pitch. You did not book. She noticed.',
    enforcers: 'Don Perdón hits first and apologises the whole way through.',
    scout: 'Tito Diez has a client for you, and ten percent for himself.',
    short: 'Doña Tarjeta has a whistle and no authority. It has not slowed her down.',
    cup: 'Two matches for a cup with a dent in it. Bring your own referee.',
    moo: 'The last pitch. The big man. Please do not mention the bell.',
  };
  Cast.blurb = function (e, info) {
    const v = read(info);
    if (e === 'uninvited') return (v.rivalCaptain || 'Your rival') + (v.home === 'rival' ? ' is on home dirt and did not wait to be asked.' : ' has turned up. Nobody sent a bus fare either.');
    if (e === 'revenge') return !v.last ? 'This one is personal. It was personal before it started.' : v.last.won ? (v.rivalCaptain || 'Your rival') + ' wants it back. All of it. Today.' : (v.rivalCaptain || 'Your rival') + ' beat you last time and will not stop mentioning it.';
    if (e === 'moo' && v.help) return 'There is a sock in his bell. He knows. He is not taking it well.';
    return BLURB[e] || '';
  };
})();
