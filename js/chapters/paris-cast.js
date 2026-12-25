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
  // At most four lines a scene and 90 characters a line.
  const BLANK = {
    leg: '', retry: false, lost: 0, help: false, won: false, score: [0, 0], pens: null, replay: false, you: '', rival: '', captain: '', rivalCaptain: '',
    first: null, last: null, record: { w: 0, l: 0 }, count: 0, signedYou: '', signedRival: '', stars: 0, cold: false, friends: 0, look: '', duo: null, theirs: null, fired: null, foeFired: null,
    dented: false, nina: false, wins: 0, rank: 0, marks: null, best: 0, power: '', wear: false, style: 0,
  };
  const read = (info) => {
    const v = Object.assign({}, BLANK, info);
    v.score = v.score || [0, 0];
    v.record = v.record || BLANK.record;
    return v;
  };
  const say = (who, text) => ({ who, text });
  const lines = (...a) => a.filter(Boolean).slice(0, 4);
  const flip = (s) => s[1] + '-' + s[0]; // the way the rival tells it: theirs first
  const blowout = (s) => Math.abs(s[0] - s[1]) >= 3;

  // The rival is whoever they have been since Rio. hello: never met. beat: you have
  // won every time. top: they have. lastL, lastW: they lost, won, the last one.
  // won, lost: you did, tonight. end: the last thing they say before the next chapter.
  const RIVAL = {
    'DJ Mareo': {
      hello: 'I am the entertainment. Nobody booked it. That is what makes it art.',
      beat: 'You always beat me. It is a loop. I respect loops. I hate this one.',
      top: 'I have won every single time. The crowd calls it a residency.',
      lastL: (s) => s + ' last time. I sampled my own crying. It is number one somewhere.',
      lastW: (s) => s + ' last time. I play it before bed. With echo.',
      signed: (n) => n + ' is on my label now. Terrible singer. Magnificent feet.',
      won: 'Fine. Play yourselves out. Not that song. Any song but that song.',
      lost: 'And the beat drops. On you. It was a very heavy beat.',
      end: 'Next time, no guest list. Just us and one very large speaker.',
    },
    'Tía Chancla': {
      hello: 'You go out dressed like that? In this weather? In front of people?',
      beat: 'Every time you beat your auntie, an angel loses a slipper.',
      top: 'I have beaten you every time and I still packed you a sandwich.',
      lastL: (s) => s + ' last time. I told the family it was raining. Indoors.',
      lastW: (s) => s + ' last time. I did not even take the slipper off.',
      signed: (n) => n + ' lives with us now. Eats soup. Says thank you. Learn from it.',
      won: 'You played well. Do not smile like that. Your face will stay so.',
      lost: 'See? This is what happens without a scarf.',
      end: 'Finish your bread. Then you and I will have a proper talk.',
    },
    'Yeti Beto': {
      hello: 'They asked for my coat at the door. It does not come off.',
      beat: 'You always win. Beto has started a diary. It is a damp diary.',
      top: 'Beto always wins. Beto was told not to mention it. Beto forgot.',
      lastL: (s) => s + ' last time. I slept in a fish counter. For the calm.',
      lastW: (s) => s + ' last time. You looked cold. I felt wonderful.',
      signed: (n) => n + ' has a scarf now. And a hat. I knit when I am winning.',
      won: 'I am not sad. It is the lights. They make my eyes thaw.',
      lost: 'Snow falls, you fall. Nature is simple.',
      end: 'When we meet again there will be frost on the crossbar.',
    },
    'Don Imán': {
      hello: 'I did not come to the party. The party slid towards me.',
      beat: 'You win every time. Even my cutlery has started to doubt me.',
      top: 'I win every time. I would explain it, but you never got physics.',
      lastL: (s) => s + ' last time. Two forks left me that night.',
      lastW: (s) => s + ' last time. It stuck. Things do.',
      signed: (n) => n + ' was drawn to me. Along with a bicycle and some coins.',
      won: 'Enjoy it. Somewhere in this city a fridge is leaning my way.',
      lost: 'Attraction, my friend. You felt it. The ball certainly did.',
      end: 'You cannot leave me alone. Nothing can. It is the magnet.',
    },
    'Capi Brisa': {
      hello: 'I followed the river in. It was closed. I am not good with closed.',
      beat: 'You keep beating me. The tide goes out. I would like it back now.',
      top: 'I have never lost to you. Smooth water, wind behind me, no traffic.',
      lastL: (s) => s + ' last time. I went to sea about it. For an afternoon.',
      lastW: (s) => s + ' last time. I named a boat after it. A fast one.',
      signed: (n) => n + ' is on my deck now. Seasick, but quick about it.',
      won: 'Good wind for you tonight. I will wait for mine. I can wait.',
      lost: 'Man overboard. Do not wave. We saw you.',
      end: 'There is a storm in this somewhere. I will bring the boat.',
    },
    'Paco Farol': {
      hello: 'So many lights in this city and not one of them asked me first.',
      beat: 'You beat me each time. I stand very still so nobody notices.',
      top: 'I beat you each time. I just stood there. It is a gift.',
      lastL: (s) => s + ' last time. I flickered. It happens to the best lamps.',
      lastW: (s) => s + ' last time. I was lit. Everybody said so.',
      signed: (n) => n + ' stands under me now. Good company. Moths like us both.',
      won: 'You left a lamp on the pavement tonight. I hope you are proud.',
      lost: 'Lights out. That was mine, by the way. That phrase.',
      end: 'I will be on the corner. I am always on the corner.',
    },
    'Lupe Cometa': {
      hello: 'I was early. Then I was gone. Now I am back. Did you miss me twice?',
      beat: 'You always win. I come round again. That is what comets are for.',
      top: 'I win every time. You keep looking up at the wrong moment.',
      lastL: (s) => s + ' last time. I burned up a little. Very pretty, I am told.',
      lastW: (s) => s + ' last time. Somebody made a wish. I granted mine.',
      signed: (n) => n + ' is in my tail now. Bring sunglasses.',
      won: 'Nice. You caught one. People wait seventy years for that.',
      lost: 'Blink and you lose. You blinked. I heard it.',
      end: 'I will be round again sooner than you think.',
    },
    'Big Mags': {
      hello: 'They said the roof holds two hundred people. I said, then I am fine.',
      beat: 'You beat me every time. My neck hurts from looking down at you win.',
      top: 'I beat you every time. How is the weather in my shadow?',
      lastL: (s) => s + ' last time. I sat down about it. They felt it downtown.',
      lastW: (s) => s + ' last time. I put it on a building. I had room.',
      signed: (n) => n + ' rides on my shoulders now. Says the view is worth it.',
      won: 'All right, small one. You climbed it. Now get down carefully.',
      lost: 'Timber. No, that was you. That was you falling.',
      end: 'Next time bring a ladder. You will want to see my face.',
    },
    'Nico Trueno': {
      hello: 'You heard me coming. Everybody did. There was a complaint.',
      beat: 'You win each time. I drum louder each time. My hands need a holiday.',
      top: 'I win each time. Boom. That is the whole speech. Boom.',
      lastL: (s) => s + ' last time. I broke two drums and an umbrella.',
      lastW: (s) => s + ' last time. That was the roll. Here comes the crash.',
      signed: (n) => n + ' keeps time for me now. A bit fast. I like fast.',
      won: 'Quiet, please. I would like one minute of quiet. I never ask.',
      lost: 'That noise? Applause. Mostly mine.',
      end: 'Count four seconds after the flash. That is how far away I am.',
    },
    'Maru Turpial': {
      hello: 'I sing at dawn. It is midnight. I am warming up. For all of you.',
      beat: 'You always win. I sang about it. The whole building moved out.',
      top: 'I always win. It has a chorus now. Listen, it goes: I always win.',
      lastL: (s) => s + ' last time. I sang it in a minor key. Very moving.',
      lastW: (s) => s + ' last time. Birds were telling other birds.',
      signed: (n) => n + ' does the harmonies now. Low ones. Very low.',
      won: 'A pretty tune. Yours. I will have it out of my head by morning.',
      lost: 'And that was only the second verse.',
      end: 'When you hear me before sunrise, get up. It is time.',
    },
    'Sara Nebbia': {
      hello: 'You did not see me come in. Nobody did. I have been here an hour.',
      beat: 'You beat me every time. I believe you. I could not see it myself.',
      top: 'I beat you every time. Ask anybody who saw it. Nobody saw it.',
      lastL: (s) => s + ' last time. It is vague. I prefer it vague.',
      lastW: (s) => s + ' last time. Suddenly it was all very clear.',
      signed: (n) => n + ' is with me now. Somewhere. Over there, I think.',
      won: 'Well done. I would shake your hand if I could find it.',
      lost: 'You were looking for the ball. It was in your goal.',
      end: 'You will not see me next time either. That is a promise.',
    },
    'Bruno Arco': {
      hello: 'I have stood in many doorways. This is a good one. You may not pass.',
      beat: 'You get past me every time. An arch should not have a hole. Wait.',
      top: 'Nobody gets past me. You have now confirmed it several times.',
      lastL: (s) => s + ' last time. A crack. Small. We do not talk about the crack.',
      lastW: (s) => s + ' last time. Solid. I was admired by a pensioner.',
      signed: (n) => n + ' stands under me now, out of the rain. Loyal. Dry.',
      won: 'You went under. I will be lower next time. And grumpier.',
      lost: 'Closed. The whole evening. You read the sign.',
      end: 'I will be where the road gets narrow. It always does.',
    },
    'Gaffer Jo': {
      hello: 'Stand with your feet a bit wider, would you? No reason.',
      beat: 'You win every time. Fine. But I went through your legs. Twice.',
      top: 'I win every time. You could try closing your knees. Free advice.',
      lastL: (s) => s + ' last time. The nutmeg count was eleven-nil. I kept it.',
      lastW: (s) => s + ' last time. I am having the ball framed. And your legs.',
      signed: (n) => n + ' is on my team sheet now. Underlined. In crayon.',
      won: 'Fair play. I said fair play. Do not make me say it a third time.',
      lost: 'Right through the middle. You felt the breeze, did you not?',
      end: 'Wear trousers next time. Narrow ones. You will need them.',
    },
    'Dee Dynamo': {
      hello: 'I came by canal. It took nine days. I have had time to get angry.',
      beat: 'You always win. The pressure is building. I can hear it in my ears.',
      top: 'I always win. The gates open, you get wet. It is only plumbing.',
      lastL: (s) => s + ' last time. I kicked a bridge. The bridge started it.',
      lastW: (s) => s + ' last time. You were soaked. I have the towel.',
      signed: (n) => n + ' works my gates now. Heavy job. Never late.',
      won: 'Level drops, level rises. I am going to go and shout at some water.',
      lost: 'Splosh. That is the technical term.',
      end: 'I am filling up again. You will know when it opens.',
    },
  };
  const voice = (v) => RIVAL[v.rivalCaptain] || RIVAL['Don Imán'];
  Cast.VOICES = Object.keys(RIVAL);

  // The rival's first words, from what really happened.
  function opening(v) {
    const Q = voice(v);
    if (!v.last) return Q.hello;
    if (v.record.w >= 2 && !v.record.l) return Q.beat;
    if (v.record.l >= 2 && !v.record.w) return Q.top;
    return (v.last.won ? Q.lastL : Q.lastW)(flip(v.last.pens || v.last.score) + (v.last.pens ? ' on penalties' : ''));
  }

  const LOOK = { feet: 'the magician', boot: 'the thunder', heart: 'the maestro' };
  const pair = (v) => (v.duo ? v.duo.a + ' and ' + v.duo.b : '');
  // Dédé on your pair: a duo with a name, two who make goals, two who get on, nobody.
  function onPair(v) {
    const d = v.duo;
    if (!d) return 'Who is your other half? Nobody yet? Pass three times. One will stay.';
    if (d.name && d.bond === 'RIDE OR DIE') return pair(v) + '. ' + d.name + '. Never let go of that. Never.';
    if (d.name) return pair(v) + '. ' + d.name + '. We had a name too. Both of ours.';
    if (d.n) return pair(v) + ': THAT is a duo. You do not even look. I noticed.';
    return pair(v) + ': you look for each other. That is how it starts.';
  }
  // The rival on theirs, the one you passed up first.
  function theirName(q) {
    const two = q.b ? q.a + ' and ' + q.b + ' are ' : q.a + ' and I are ';
    return two + q.name + ' now. ' + (q.star ? 'You had first pick.' : 'I had it printed.');
  }

  function before(e, v) {
    if (v.cold && !v.replay && e !== 'pigeon' && e !== 'guests') {
      const them = { train: 'lulu', critic: 'bof', rush: 'odile', roof: 'projo', duo: 'dede', chef: 'chef', mime: 'mime', ourlet: 'ourlet' }[e];
      const last = before(e, Object.assign({}, v, { cold: false })).find((q) => q.who === them);
      return lines(last, say('lulu', 'Rough night. I turned the lights up. The crowd is easy to please now.'), say('you', 'Is that allowed?'), say('lulu', 'I run a pirate channel from a dead station. Define allowed.'));
    }
    switch (e) {
      case 'train':
        return lines(
          say('lulu', 'Shh. We are live. This station closed years ago and nobody told the lights.'),
          v.dented ? say('you', 'We won a cup in Buenos Aires. It has a dent.') : say('you', 'We are the champions of Buenos Aires.'),
          say('lulu', 'Lovely. Here nobody asks if you won. They ask how it looked.'),
          say('lulu', 'Try things. Never the same thing twice. The lights run on applause.')
        );
      case 'critic':
        return lines(
          say('bof', 'I have reviewed four thousand goals. I enjoyed a chair once.'),
          say('lulu', 'He marks them out of ten. Nobody has ever seen the ten.'),
          say('bof', 'A trick, then a goal. That, perhaps. A tap-in is a letter from the bank.'),
          say('you', 'And if we get an eight?'));
      case 'rush':
        return lines(
          say('odile', 'Cannot stop talking walk with me croissants forty of them HOT.'),
          say('lulu', 'When the 6:42 goes under the pitch, her whole crew goes with it.'),
          say('odile', 'Nobody dodges me! One person dodged me! They had a skateboard!'),
          say('lulu', 'So do not run. Dance. A courier who misses you misses the stop.')
        );
      case 'roof':
        return lines(
          say('projo', 'One lamp. Mine. If a goal is scored in the dark, was it scored?'),
          say('you', 'Yes?'),
          say('projo', 'No! In my light, everything counts double. Outside it you are weather.'),
          say('lulu', 'He lit his own wedding. Nobody saw the bride.')
        );
      case 'guests':
        return lines(
          say('rival', opening(v)),
          v.theirs ? say('rival', theirName(v.theirs)) : v.signedRival ? say('rival', voice(v).signed(v.signedRival)) : say('rival', 'It says here “plus one”. You are the one. I am the plus.'),
          v.last ? say('lulu', v.last.won ? 'You won last time, so the crowd is warm for you. Do not waste it.' : 'They won last time, so the crowd starts on their side. Take it back.')
            : say('lulu', 'They have been on the carpet for an hour. There is no carpet. It is paint.'),
          v.duo && v.duo.name && (v.theirs || !v.signedYou || [v.duo.a, v.duo.b].includes(v.signedYou))
            ? say('you', v.theirs ? (v.theirs.name === v.duo.name ? 'So are we. We had it first. Ask anybody.' : 'You have a name? So do we: ' + v.duo.name + '.') : 'We are ' + v.duo.name + ' these days. Put that on the list.')
            : v.signedYou ? say('you', v.signedYou + ' wanted to say something. It was not polite.') : say('you', 'Of all the rooftops in this city.')
        );
      case 'duo':
        return lines(
          say('dede', 'We are Dédé Duo! He is on my left. He is always on my left.'),
          say('lulu', 'He left. That is the whole story. We do not bring it up.'),
          say('dede', onPair(v)),
          say('dede', 'To you, to me, to you. The third one always sings.')
        );
      case 'chef':
        return lines(
          say('lulu', 'Three shows, one night, no sleep. Two wins and it is yours.'),
          say('chef', 'I have prepared the pitch. Four kilos. Salted.'),
          say('you', 'You buttered the pitch?'),
          say('chef', 'I butter everything. My grandmother. A trumpet. Mind the corners.')
        );
      case 'mime':
        return lines(
          say('mime', 'HELLO! I AM A MIME! I AM IN A BOX! IT IS A VERY GOOD BOX!'),
          say('lulu', 'They threw him out of mime school on the first day. Twice.'),
          say('mime', 'NOW I BUILD A WALL! YOU CANNOT SEE IT! IT IS LEFT OF MY HAND!'),
          say('lulu', 'It does stop the ball. Nobody knows how. Go over it.')
        );
      case 'ourlet':
        return lines(
          say('ourlet', 'Stand straight. I will show you once. I do not show things twice.'),
          say('ourlet', 'A trick you have done already is a rag. It is worth nothing here.'),
          v.wins >= 2 ? say('lulu', 'The night is already yours. Now do it beautifully.') : v.wins === 1 ? say('lulu', 'One show each. This one is for the night.') : say('lulu', 'The night is gone. Your dignity is on at half past three.'),
          say('you', 'Is she always like this?')
        );
      case 'pigeon':
        return pigeon(v);
    }
    return [];
  }

  // The finale. Who you have become on the way here.
  function pigeon(v) {
    if (v.help) {
      return lines(
        say('gerard', 'Coo.'),
        say('lulu', 'He says they land where the ball is. It cost me a croissant. Almond.'),
        say('pigeon', 'Gérard. I raised you. On a windowsill.'),
        say('lulu', 'Watch the shadow. Walk out of it. Let them be disappointed in her.')
      );
    }
    if (v.lost) {
      return lines(
        say('pigeon', 'Again? How brave. The brave are always so badly dressed.'),
        say('lulu', 'If nobody is under the flock, they blame her. Think about that.'),
        v.wear ? say('ourlet', 'The seams held. Yours did not. Go again.') : say('you', 'So we make them miss.')
      );
    }
    return lines(
      say('pigeon', v.friends >= 3 ? 'My own people came to clap for you. I have written down their names.' : 'So you are what everybody has been looking at. Coo. How small.'),
      v.look ? say('lulu', 'Ladies, gentlemen, pigeons: ' + LOOK[v.look] + '. ' + (v.style >= 900 ? 'They made me buy more tape.' : 'You know what you saw.')) : say('lulu', 'Eleven thousand watching. One asleep. No pressure.'),
      v.wear && v.power ? say('ourlet', v.power + ' fits you. I cried. Tell nobody. It was one tear.') : v.nina ? say('lulu', 'Somebody called Nina rang. She says you owe the metro too.') : say('pigeon', 'I rule every rooftop. I have never once touched the pavement.'),
      say('pigeon', 'That ball looks like bread to me. And my friends are so hungry.')
    );
  }

  function after(e, v) {
    const won = v.won;
    const big = v.best >= 9;
    switch (e) {
      case 'train':
        return won
          ? lines(say('lulu', 'Did you see the sign flicker? That was you. The whole platform saw it.'), say('you', 'There is nobody on the platform.'), say('lulu', 'Eleven people at home, then. One asleep. Come on. Next stop.'))
          : lines(say('lulu', 'You lost. Beautiful light on it, though. I kept the light.'), say('lulu', 'Here losing is allowed. Being dull is not. Get on, the train is leaving.'));
      case 'critic':
        return won
          ? lines(big ? say('bof', 'I... need to sit. Bring me the chair. Yes. THAT chair.') : say('bof', 'You won. It happened in front of me. I shall say no more.'), say('lulu', big ? 'He stood up! Write down the time! He stood UP!' : 'He took his glasses off. That is almost a parade.'))
          : lines(say('bof', 'Bof.'), say('lulu', 'That is the long version.'), big && say('bof', 'There was one goal. I will deny it.'));
      case 'rush':
        return won
          ? lines(say('odile', 'You STOPPED me. What IS this? Is this standing? It is awful.'), say('lulu', 'Take a croissant. Take two. She cannot carry them if she is still.'))
          : lines(say('odile', 'Delivered! Sign here! No time! Bye! Well played! Bye!'), say('you', 'Did she just say well played?'), say('lulu', 'She said it from the next street.'));
      case 'roof':
        return won
          ? lines(say('projo', 'You were lit. I say this to very few people. Mostly to lamps.'), say('lulu', 'He is turning the moon up for you. Do not tell him it is not his.'))
          : lines(say('projo', 'You were in the dark all evening. It suited the result.'), say('lulu', 'Stay in the circle next time. It is the round bright thing.'));
      case 'guests':
        return won
          ? lines(say('rival', voice(v).won), say('rival', v.pens ? flip(v.pens) + ' on penalties. Nobody is filming this part? Good.' : blowout(v.score) ? flip(v.score) + '. In these shoes.' : flip(v.score) + '. I was only here for the food.'), v.fired && say('lulu', v.fired.name + ', live, on my channel. I ran out of tape.'), say('lulu', 'Your name is on the list now. They spelled it wrong. Frame it.'))
          : lines(say('rival', voice(v).lost), say('rival', flip(v.pens || v.score) + (v.pens ? ' on penalties' : '') + '. I will have it embroidered.'), say('you', v.foeFired ? v.foeFired.name + ', was it? We will see that coming next time.' : 'We will see you again.'), say('lulu', v.foeFired ? 'There will be one. They bought a season ticket. For a rooftop.' : 'You will. They bought a season ticket. For a rooftop.'));
      case 'duo':
        return won
          ? lines(say('dede', v.fired ? v.fired.name + ', ' + (v.fired.n > 1 ? v.fired.n + ' times' : 'once') + '. I counted. We used to do that.' : v.duo ? pair(v) + '. I heard it. The third pass. It sang.' : 'You did it with no other half at all. That is somehow worse.'), say('dede', 'He would have liked you. He is on my left. Say hello.'), say('you', 'Hello.'))
          : lines(say('dede', 'We won! We... I won. We did. He says well done.'), say('lulu', 'Just wave at the empty bit. It means a lot to him.'));
      case 'chef':
        return won
          ? lines(say('chef', 'You stood up. On four kilos. I must use five.'), say('lulu', 'One show down. Wipe your boots. Next door is very loud.'))
          : lines(say('chef', 'You slid beautifully. Straight past the ball. Bon appétit.'), say('lulu', 'Two shows left. You need both. Wipe your boots.'));
      case 'mime':
        return won
          ? lines(say('mime', 'I AM SILENT WITH GRIEF! LISTEN TO HOW SILENT! LISTEN!'), say('lulu', v.wins >= 2 ? 'Two out of two. The night is yours. There is still the seamstress.' : 'One each. The seamstress is last. She is always last.'))
          : lines(say('mime', 'THE WALL WON! I WOULD LIKE TO THANK THE WALL!'), say('lulu', v.wins ? 'One each, then. It all goes to the last show.' : 'The night is lost. There is still a show, and she is watching.'));
      case 'ourlet':
        return won
          ? lines(say('ourlet', 'Not one repeat. I looked for one. I am annoyed.'), say('lulu', v.wins >= 2 ? 'The night is yours! Five in the morning! I cannot feel my face!' : 'The night got away, but that was the show of the night.'), say('ourlet', 'An invitation came for you. With a feather in it. Come to the atelier.'))
          : lines(say('ourlet', 'A loose thread. I saw it at once. We will fix you.'), v.wins >= 2 && say('lulu', 'Two shows out of three. The night is still yours!'), say('ourlet', 'An invitation came for you. With a feather in it. Come to the atelier.'));
      case 'pigeon':
        if (won) return lines(say('pigeon', 'They... flew to you. My own birds.'), say('pigeon', 'Take the night. It was getting cold up here anyway.'), say('gerard', 'Coo.'), say('lulu', 'He gave a ten. He has never given anybody a ten!'));
        if (v.lost >= 2) return lines(say('pigeon', 'I am not even breathing hard. I never do. It is common.'), say('lulu', 'Wait here. I need a croissant and a corrupt pigeon.'));
        return lines(say('pigeon', 'You may go. Leave by the stairs. The air is mine.'), say('lulu', 'The shadow comes first. Then the birds. There is time. Not much. Some.'));
    }
    return [];
  }

  Cast.scene = function (e, when, info) {
    const v = read(info);
    if (when === 'after') return after(e, v);
    if (when === 'look') return lines(say('ourlet', 'I dress the whole night. How do you want to be remembered?'), say('ourlet', 'Choose. You may change it. I will sigh, but you may change it.'));
    if (when === 'atelier') return lines(say('ourlet', 'This thread came off the last train. There is no more of it anywhere.'), say('ourlet', 'Choose a cloth. I sew the two together. Nothing is used up. I am not a butcher.'));
    if (when === 'sewn') return lines(say('ourlet', (v.power || 'There') + '. No one else has it. Do not wash it hot.'), say('lulu', 'Was that a smile? Did we get that? Tell me we got that.'));
    if (when === 'champion') {
      return lines(
        say('pigeon', 'You may have the night. I keep the mornings. And the bread.'),
        say('rival', voice(v).end),
        v.stars >= 24 ? say('lulu', 'All of it is lit. The whole city. I have no idea who is paying.') : say('lulu', 'Eleven thousand watching. One still asleep. Best night of my life.'),
        say('gerard', 'Coo.')
      );
    }
    return before(e, v);
  };

  // ---------------------------------------------------------------- the broadcast
  const news = (title, sub) => ({ title, sub });
  // [won, lost]. Titles at most 34 characters, the line under them 80.
  const NEWS = {
    train: [news('GHOST STATION SEEN BLINKING', 'Engineers baffled. Lulu Minuit unavailable, whispering.'), news('NEW ARRIVALS MISS THE TRAIN', 'It was not moving. They missed it anyway.')],
    critic: [news('CRITIC FAILS TO COMPLAIN', 'Monsieur Bof seen looking for something wrong. Search continues.'), news('BOF', 'The full review. He is saving ink.')],
    rush: [news('COURIER STANDS STILL', 'Forty croissants reach the wrong address. Address delighted.'), news('DELIVERED IN UNDER 90 SECONDS', 'The defeat was still hot.')],
    roof: [news('ROOFTOP SEEN FROM SPACE', 'Neighbours ask Jo Projo to please, please use a smaller lamp.'), news('NOTHING SEEN ON ROOFTOP', 'It was dark where our visitors were standing.')],
    duo: [news('THREE PASSES AND A TEAR', 'Dédé Duo thanks the crowd, and the space beside him.'), news('ONE MAN BEATS TEAM, SAYS “WE”', 'His partner could not be reached. By anybody. Since March.')],
    chef: [news('BUTTER NOT ENOUGH', 'Chef Beurre promises more. Dairy workers brace themselves.'), news('EVERYBODY SLID', 'Some of them towards the ball.')],
    mime: [news('LOUD MIME LOST FOR WORDS', 'Neighbours describe four lovely seconds.'), news('INVISIBLE WALL WINS AGAIN', 'Officials looked at it for an hour.')],
    ourlet: [news('NOT A STITCH OUT OF PLACE', 'Madame Ourlet was heard to say “acceptable”. Twice.'), news('TAKEN IN AT THE SEAMS', 'Our visitors will be ready by Thursday, says seamstress.')],
  };
  Cast.news = function (e, info) {
    const v = read(info);
    const i = v.won ? 0 : 1;
    const who = v.rivalCaptain || 'The rival';
    if (e === 'arrive') return news('STRANGERS ON THE NIGHT TRAIN', 'They have a cup with a dent, a cowbell and no reservations.');
    if (e === 'pigeon') {
      return v.won ? news('THE LIGHTS ARE ON', 'Lady Pigeon clapped. Once. Experts are studying it.')
        : v.lost >= 2 ? news('PIGEON ACCEPTS PASTRY', 'Gérard denies everything. There are crumbs.')
          : news('QUEEN KEEPS HER ROOFTOP', 'Visitors asked to brush the feathers off on the way down.');
    }
    if (e === 'guests') {
      if (v.pens) return v.won ? news('RIVAL SENT HOME FROM THE SPOT', who + ' says the spot was badly lit.') : news('LEFT AT THE DOOR ON PENALTIES', who + ' waved. It was not a nice wave.');
      if (blowout(v.score)) return v.won ? news('GUEST ASKED TO LEAVE EARLY', who + ' left by the kitchen.') : news('WHO INVITED THEM?', 'Asked about our visitors, not about ' + who + '.');
      return v.won ? news('NAME ADDED TO THE LIST', 'Misspelled. In gold.') : news('RIVAL OWNS THE RED CARPET', who + ' would like it known that it is paint.');
    }
    return Object.assign({}, (NEWS[e] || NEWS.train)[i]);
  };

  // ---------------------------------------------------------------- the map
  const BLURB = {
    train: 'A dead station, a live camera and a woman whispering at you.',
    critic: 'He has seen everything and liked a chair. Give him a goal worth a pen.',
    rush: 'Forty hot croissants, one scooter and no brakes.',
    roof: 'One lamp on a dark roof. Stay in it and everything shines.',
    duo: 'He passes to somebody who is not there. Bring somebody who is.',
    chef: 'First show. The floor is butter. This is not a figure of speech.',
    mime: 'Second show. There is a wall. He will tell you where. Loudly.',
    ourlet: 'Last show. Nothing you have done before is worth a button.',
  };
  Cast.blurb = function (e, info) {
    const v = read(info);
    const who = v.rivalCaptain || 'Your rival';
    if (e === 'guests') return who + (!v.last ? ' is on the red carpet, waving at nobody.' : v.last.won ? ' has not forgotten last time. The crowd has not either.' : ' won last time, and the whole city has been told.');
    if (e === 'pigeon') return v.help ? 'Somebody has talked. There are crumbs on his beak.' : 'The top of the city. Hers. So is everything that flies.';
    return BLURB[e] || '';
  };
})();
