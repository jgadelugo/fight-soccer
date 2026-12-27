'use strict';
// Fight Soccer — Road to Legend, Venezuela: who is who and everything anybody says.
// docs/legends/venezuela.md. No progress, no matches, no drawing.
(function () {
  const FS = window.FS;
  const L = FS.Legends;
  const Cast = (FS.VenezuelaCast = {});

  // ---------------------------------------------------------------- the people
  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  const look = (skin, hair, hc, beard, stache, acc, ac) => ({ skin, hair, hc, beard, stache, acc, ac });
  const person = (id, n, nick, role, bio, style, icon, short, crew, k, gk, out) => ({ id, n, nick, role, bio, style, icon, short, crew, kit: k, prefer: { gk, out } });
  Cast.PEOPLE = {
    // At the fence. No crew: the face is drawn from `look`.
    kid: {
      id: 'kid', n: 'Wilito', nick: 'BARAJITA', role: 'Swaps stickers at the fence', icon: '🎴',
      bio: 'Has 212 doubles and not one keeper. Drives a very hard bargain.', style: 'Wants the sheet full. Then wants it signed',
      look: look(2, 'curls', '#2b1a0e', '', false, 'none', '#ffd60a'),
    },
    chela: person('chela', 'Chela Mango', 'THE PATIO', 'Captain of the patio', 'Has named every crack in the court. Referees from under a mango tree.', 'Talks, passes, talks, scores, talks', '🥭', 'MAT', 'La Mata de Mango',
      kit('#8fd400', '#ffd23f', '#14421c', '#8fd400', '#ff5d8f'), 'loco', ['juancho', 'josedelu', 'kyky', 'caroloca', 'bicho', 'becks']),
    // Works the last car of the day. Polite, warm, never rushed.
    merida: person('merida', 'Nela Páramo', 'THE LAST CAR', 'Runs the last cable car', 'Has never once left without a passenger. Has waited for some of them until Tuesday.', 'Everybody in the middle, close together, for warmth', '🚡', 'FRA', 'Los Frailejones',
      kit('#968769', '#c23b3b', '#3a3226', '#c23b3b', '#20d0ff'), 'dibu', ['capitano', 'oscar', 'becks', 'zizou', 'juancho', 'magic']),
    // The lightning. Her twin is the thunder, and is always late.
    lago: person('lago', 'Ada Centella', 'THE LIGHTNING', 'One half of the twins', 'Her twin sister Eva is the thunder. Eva has never once been on time.', 'Counts to three, then arrives with company', '⚡', 'PAL', 'Los Palafitos',
      kit('#e12bff', '#ffe14a', '#2a1745', '#ffe14a', '#5af0c8'), 'loco', ['kyky', 'bala', 'rainha', 'migue', 'bicho', 'josedelu']),
    // The island. Everybody there has lost a hat, and nobody is cross about it.
    yaque: person('yaque', 'Lía Papagayo', 'THE KITES', 'Flies the biggest kite on the beach', 'Has lost nineteen hats to the wind. Believes it is wearing them.', 'Goes where the wind goes, and takes everybody along', '🪁', 'PAP', 'Los Papagayos',
      kit('#4bff78', '#ff5a36', '#0d3b4a', '#ff5a36', '#ffd447'), 'dibu', ['dinho', 'chipi', 'josedelu', 'caroloca', 'tarzan', 'becks']),
    // The one from the Weekly Boss ladder, on tour. The match is ninety seconds because the lights are rented.
    selfie: person('selfie', 'Saint Selfie', 'THE PHOTO', 'Has rented the rooftop', 'Has four thousand photos of this sunset. He is in front of it in all of them.', 'Stops, poses, shoots, checks the photo', '📸', 'LUZ', 'La Buena Luz',
      kit('#d2c379', '#ffffff', '#1b1a33', '#ffffff', '#ff7ac8'), 'arana', ['becks', 'bicho', 'magic', 'chipi', 'dinho', 'oscar']),
    // The river crew. They remember every face, and the last scorer's best of all.
    ribera: person('ribera', 'Inés Moriche', 'THE RIVER', 'Drives the river taxi', 'Remembers everyone she has ever rowed across, and what they scored that day.', 'Keeps the last scorer company. All match', '🛶', 'MOR', 'Los Morichales',
      kit('#7896d2', '#ffb347', '#23304f', '#ffb347', '#f04fd0'), 'loco', ['migue', 'tarzan', 'oscar', 'capitano', 'juancho', 'rainha']),
    valeria: person('valeria', 'Valeria Rojas', 'LA CASCADA', 'Number 8, playmaker', 'Writes short letters and signs them with a number. Never in a hurry.', 'Three calm passes, then the water falls', '🌊', 'CAS', 'La Cascada',
      kit('#6ee7ff', '#ffffff', '#0b4f8a', '#ffffff', '#ff8a3d'), 'arana', ['zizou', 'rainha', 'diez', 'pulga', 'magic', 'migue']),
  };

  // ---------------------------------------------------------------- the Legends
  const power = (act, fx, size, cost, name, shout, color, icon, by) => ({ act, fx, size, cost, name, shout, color, icon, by });
  const stats = (spd, sho, pas, skl, str) => ({ spd, sho, pas, skl, str });
  // Written out whole, so each passes L.clean as it is.
  const LEGENDS = (Cast.RAW = {
    chela: { n: 'Chela Mango', num: 10, pos: 'def', look: look(3, 'bun', '#2b1a0e', '', false, 'none', '#ffd23f'), stats: stats(83, 87, 92, 82, 88), perk: 'tough', power: power('throw', 'dizzy', 2, 'none', 'MANGO DROP', '¡CUIDADO!', '#ffe94a', '🥭', 'Chela Mango') },
    merida: { n: 'Nela Páramo', num: 5, pos: 'def', look: look(1, 'long', '#3a2412', '', false, 'none', '#c23b3b'), stats: stats(80, 84, 91, 84, 91), perk: 'lungs', power: power('blast', 'freeze', 2, 'none', 'COLD SNAP', '¡QUÉ FRÍO!', '#bfe3ff', '❄️', 'Nela Páramo') },
    lago: { n: 'Ada Centella', num: 11, pos: 'fwd', look: look(4, 'dreads', '#17100a', '', false, 'none', '#ffd60a'), stats: stats(93, 88, 86, 87, 76), perk: 'speed', power: power('dash', 'knock', 2, 'none', 'CENTELLA', '¡ZAS!', '#ffe14a', '⚡', 'Ada Centella') },
    yaque: { n: 'Lía Papagayo', num: 7, pos: 'fwd', look: look(3, 'pony', '#6b3f1d', '', false, 'none', '#ff5a36'), stats: stats(90, 86, 90, 90, 74), perk: 'sweet', power: power('blast', 'push', 2, 'none', 'RÁFAGA', '¡SOPLA!', '#8ff0d0', '🪁', 'Lía Papagayo') },
    ribera: { n: 'Inés Moriche', num: 6, pos: 'def', look: look(4, 'long', '#17100a', '', false, 'none', '#ffb347'), stats: stats(86, 82, 90, 85, 89), perk: 'lungs', power: power('pull', 'push', 2, 'none', 'LA CORRIENTE', '¡TODOS A BORDO!', '#8fb4ff', '🛶', 'Inés Moriche') },
    // Exactly the one everybody knows from the ladder.
    get selfie() {
      return FS.Ladder.BOSSES.find((b) => b.id === 'angel').legend;
    },
    valeria: { n: 'Valeria', num: 8, pos: 'fwd', look: look(2, 'long', '#111111', '', false, 'none', '#7fe9ff'), stats: stats(87, 90, 94, 92, 70), perk: 'sweet', power: power('shot', 'push', 2, 'slow', 'LA CASCADA', '¡AHORA!', '#7fe9ff', '🌊', 'Valeria') },
  });
  Cast.legend = (id) => (LEGENDS[id] ? L.clean(LEGENDS[id]) : null);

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
    const prefer = (Cast.PEOPLE[id] && Cast.PEOPLE[id].prefer) || Cast.PEOPLE.chela.prefer;
    const pick = (keeper, n, first) => {
      const rank = (s) => (have.includes(s.id) ? 200 : 0) + (them.includes(s.id) ? 100 : 0) + (first.includes(s.id) ? first.indexOf(s.id) : 50);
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
    home: '', you: '', crew: '', rival: '', captain: '', rivalCaptain: '', record: { w: 0, l: 0 }, last: null,
    tactic: '', route: 0, done: [], won: false, score: [0, 0], pens: null, replay: false,
    scorers: [], scorer: '', beaten: 0, turned: false, clean: false, cut: 0, trio: false, cross: false, kept: 0, quick: false, switched: false, chip: false, photos: 0, late: false, relay: false, saves: 0, lost: 0, coach: false, stars: 0, max: 0, cleared: false,
  };
  const read = (info) => {
    const v = Object.assign({}, BLANK, info);
    v.score = v.score || [0, 0];
    v.record = v.record || BLANK.record;
    v.done = list(v.done);
    v.scorers = list(v.scorers);
    return v;
  };
  const say = (who, text) => ({ who, text });
  const lines = (...a) => a.filter(Boolean).slice(0, 4);
  const flip = (s) => s[1] + '-' + s[0]; // the way the other side tells it: theirs first
  const blowout = (s) => Math.abs(s[0] - s[1]) >= 3;
  const spot = (r) => flip(r.pens || r.score) + (r.pens ? ' on penalties' : '');

  // Your rival is whoever they have been since Rio. cover: on the front of the album.
  // bag: the sticker you are missing is on their bag. won, lost: you did, tonight.
  // lastL, lastW: they lost, won, the last one.
  const RIVAL = {
    'DJ Mareo': {
      cover: 'They put me on the cover. I asked for a fold-out. They said no.',
      bag: 'Your missing sticker? Stuck on my speaker bag. It vibrates. It loves it here.',
      won: 'Take it. It has been near the bass. It may hum at night.',
      lost: 'I keep the sticker. I will sample your face when you asked for it.',
      lastL: (s) => 'Last time was ' + s + '. I remixed it. In my version there is a comeback.',
      lastW: (s) => 'Last time was ' + s + '. That is track one on the new record.',
    },
    'Tía Chancla': {
      cover: 'Cover girl, at my age. I had my hair done for it. Twice.',
      bag: 'This sticker on my bag? It was lying around. Nobody in my house lies around.',
      won: 'Take your sticker. Keep it flat. Between two books. Are you listening?',
      lost: 'The sticker stays with auntie. Come back when you have eaten something.',
      lastL: (s) => 'Last time was ' + s + '. I have not spoken of it. I am speaking of it now.',
      lastW: (s) => 'Last time was ' + s + '. I told everybody at the bakery.',
    },
    'Yeti Beto': {
      cover: 'Beto is on the cover. In the coat. Beto was melting for the photograph.',
      bag: 'Beto has your sticker on the cool bag. It stays crisp. Everything stays crisp.',
      won: 'Take it quickly. It is cold. Beto will miss the little rectangle.',
      lost: 'The sticker lives in the cool bag now. It is very happy. So is Beto.',
      lastL: (s) => 'Last time was ' + s + '. Beto ate a whole tray of shaved ice about it.',
      lastW: (s) => 'Last time was ' + s + '. Beto wrote it on the fridge.',
    },
    'Don Imán': {
      cover: 'I did not choose the cover. The cover came to me. They all do.',
      bag: 'Your sticker is on my bag. I did not put it there. It flew. Draw your conclusions.',
      won: 'Pull gently. It does not want to leave. Who could blame it?',
      lost: 'It stays. Attraction cannot be argued with. I have tried.',
      lastL: (s) => 'Last time was ' + s + '. My spoons have been pointing away from me since.',
      lastW: (s) => 'Last time was ' + s + '. It stuck in the memory. Mine and yours.',
    },
    'Capi Brisa': {
      cover: 'On the cover, hair in the wind. There was no wind. I brought a fan.',
      bag: 'That is your sticker on my dry bag. Everything in it stays dry. Including you.',
      won: 'Fair catch. Take the sticker before the breeze does.',
      lost: 'The sticker stays aboard. No refunds at sea.',
      lastL: (s) => 'Last time was ' + s + '. I have changed tack since. Twice.',
      lastW: (s) => 'Last time was ' + s + '. Smooth sailing. I still think about it.',
    },
    'Paco Farol': {
      cover: 'They put me on the cover. Very bright. That was not the printer. That was me.',
      bag: 'Your sticker is on my bag, under the little lamp. So everybody can see it.',
      won: 'Take it. It has had a good light. Do not put it in a drawer.',
      lost: 'It stays under the lamp. You may look. No touching.',
      lastL: (s) => 'Last time was ' + s + '. I went out for a while. Then came back on.',
      lastW: (s) => 'Last time was ' + s + '. I have rarely shone like that.',
    },
    'Lupe Cometa': {
      cover: 'The cover! They caught me standing still. It took four tries.',
      bag: 'Your sticker is on my bag. My bag does not stop much. Catch it if you can.',
      won: 'Caught! All yours. People wait years for a double like that.',
      lost: 'Gone again. The sticker comes round with me. Try the next pass.',
      lastL: (s) => 'Last time was ' + s + '. I left early so I would not have to hear it.',
      lastW: (s) => 'Last time was ' + s + '. Blink twice and you can still see it.',
    },
    'Big Mags': {
      cover: 'They needed two stickers to fit me. I am on the cover and the next page.',
      bag: 'That little square on my bag is yours. I thought it was a stamp.',
      won: 'There you go. Watch it. It is small. So are you. You will get on.',
      lost: 'Stays on the big bag. You may visit it. Bring a stool.',
      lastL: (s) => 'Last time was ' + s + '. I have been practising sulking. It is large work.',
      lastW: (s) => 'Last time was ' + s + '. I carried it around all week. Weighs nothing.',
    },
    'Nico Trueno': {
      cover: 'THE COVER. I made the printer play a drum roll. He did it beautifully.',
      bag: 'Your sticker is on my drum bag! Listen. BUM. It did not even fall off.',
      won: 'Take it, take it. Quietly. No, not quietly. BUM. There. It is yours.',
      lost: 'It stays with the drums. They have grown attached.',
      lastL: (s) => 'Last time was ' + s + '. I have not hit a drum softly since.',
      lastW: (s) => 'Last time was ' + s + '. What a sound. I hear it at breakfast.',
    },
    'Maru Turpial': {
      cover: 'I am on the cover! I sang while they printed it. They printed it faster.',
      bag: 'Your sticker is on my bag, keeping the songbook shut. Very useful sticker.',
      won: 'Take it. I will make up a song about losing it. A long one.',
      lost: 'It stays on the songbook. Second verse tomorrow, same patio.',
      lastL: (s) => 'Last time was ' + s + '. I have written a sad song. It has nine verses.',
      lastW: (s) => 'Last time was ' + s + '. The chorus still goes round the block.',
    },
    'Sara Nebbia': {
      cover: 'I am on the cover. Look closely. Closer. There. That grey part is me.',
      bag: 'Your sticker is on my bag. You did not see it arrive. Nobody did.',
      won: 'You found it. Nobody finds anything of mine. Take it.',
      lost: 'It was right in front of you. It will stay there. Somewhere.',
      lastL: (s) => 'Last time was ' + s + '. I prefer to remember it as unclear.',
      lastW: (s) => 'Last time was ' + s + '. Perfectly clear. For once.',
    },
    'Bruno Arco': {
      cover: 'They put me on the cover, framed. As one should frame an arch.',
      bag: 'Your sticker is on my bag. To reach it you must get past me. Few do.',
      won: 'You got past. Take it. I will be rebuilding my dignity.',
      lost: 'Closed. The sticker is inside. Opening hours: never.',
      lastL: (s) => 'Last time was ' + s + '. I have filled in the crack. You will not find it.',
      lastW: (s) => 'Last time was ' + s + '. Structurally a perfect evening.',
    },
    'Gaffer Jo': {
      cover: 'Cover star. They cropped out my legs. The best part is yours, then.',
      bag: 'Your sticker is on my kit bag. You could grab it. Mind your knees though.',
      won: 'Fair do. Have it. It only went through my legs the once.',
      lost: 'Stays on the bag. That is going on the team sheet.',
      lastL: (s) => 'Last time was ' + s + '. I have dropped myself from the squad. Twice.',
      lastW: (s) => 'Last time was ' + s + '. I pinned the score to the dressing room door.',
    },
    'Dee Dynamo': {
      cover: 'On the cover, and they printed me dry. I have complained in writing.',
      bag: 'Your sticker is on my wet bag. It is waterproof. I checked. Repeatedly.',
      won: 'Take it before I change my mind. It is only a bit damp.',
      lost: 'It stays. Gates shut. Splosh.',
      lastL: (s) => 'Last time was ' + s + '. I let all the water out of something about it.',
      lastW: (s) => 'Last time was ' + s + '. Full to the top. Lovely.',
    },
  };
  const SPARE = {
    cover: 'I am on the cover. You are in the pile of doubles.',
    bag: 'Looking for this? It is on my bag. Come and take it.',
    won: 'Fine. Take the sticker. It was peeling anyway.',
    lost: 'The sticker stays on my bag.',
    lastL: (s) => 'Last time was ' + s + '. I have not forgotten.',
    lastW: (s) => 'Last time was ' + s + '. I remember it fondly.',
  };
  const voice = (v) => (Object.prototype.hasOwnProperty.call(RIVAL, v.rivalCaptain) ? RIVAL[v.rivalCaptain] : SPARE);
  Cast.VOICES = Object.keys(RIVAL);

  // What your rival says on the map.
  function rivalLine(v) {
    const Q = voice(v);
    if (v.tactic && !v.done.includes('derbi')) return Q.bag;
    if (v.done.includes('derbi') && v.last) return (v.last.won ? Q.lastL : Q.lastW)(spot(v.last));
    return Q.cover;
  }
  Cast.rivalLine = (info) => rivalLine(read(info));

  // ---- the patio, before. Home decides who is being welcomed.
  function welcome(v) {
    const ask = say('kid', 'I have two of you. I’ll trade you for a keeper.');
    switch (v.home) {
      case 'venezuela':
        return lines(
          say('chela', '¡Épa! You went all the way to Paris and still owe me a ball.'),
          say('you', 'Chela, it was one ball.'),
          say('chela', 'It was MY ball. Look who came home, everybody! Put the arepas on.'),
          ask
        );
      case 'colombia':
        return lines(
          say('chela', 'La Cuadra! Welcome. Careful with the crack, we call it Uncle Ramón.'),
          ask,
          say('chela', 'And your rival is ' + v.rivalCaptain + '. Everybody here knows ' + v.rivalCaptain + '. Sorry, chamo.'),
          say('you', 'Everybody?')
        );
      case 'barcelona':
        return lines(
          say('chela', 'From Barcelona? Qué fino. Ours in the east, or the far one?'),
          say('you', 'The far one.'),
          say('chela', 'Then you must be tired. Sit. No, play first. Then sit.'),
          ask
        );
      case 'custom':
        return lines(
          say('chela', 'New faces! ' + v.you + ', welcome. Our court is your court, vale.'),
          ask,
          say('you', 'Which of me is worth more?'),
          say('chela', 'Whichever one beats us. Mind the tree.')
        );
      default:
        return lines(
          say('chela', 'Épa, visitors! The court is yours for the afternoon. The tree is mine.'),
          ask,
          say('you', 'You have two of me?'),
          say('chela', 'He has two of everybody. Two of us chase you. One of yours is free.')
        );
    }
  }

  const PLACE = { cabina: 'Mérida', rayo: 'the lake', viento: 'El Yaque' };
  function before(e, v) {
    if (e === 'patio') {
      if (v.replay) return lines(say('chela', 'Again? Qué bueno. The mango tree missed you.'), say('kid', 'I still have two of you. The price went up.'));
      return welcome(v);
    }
    if (e === 'cabina') {
      if (v.replay) return lines(say('merida', 'Back up already? Your seat is still warm. Nothing else here is.'), say('you', 'Out to the wing. I remember.'));
      // After the derby: they came for the sticker they left behind.
      if (v.done.includes('derbi')) return lines(say('merida', v.rivalCaptain + ' was here before you. Sat in the middle. Took notes.'), say('you', 'We saw the notes.'), say('merida', 'Then you know where the space is. Mind the step.'));
      return lines(
        say('merida', 'Good evening. Last car. Hot chocolate is on the left, clouds are on the right.'),
        v.home === 'venezuela' ? say('merida', 'You came home and you came up. Your aunt told the whole station.')
          : v.home === 'colombia' ? say('you', 'We have mountains too.')
            : say('you', 'Is the air always this thin?'),
        v.home === 'colombia' ? say('merida', 'Lovely ones. We wave at them. Shall we begin?') : v.home === 'venezuela' ? say('you', 'Which aunt?') : say('merida', 'Only when you run.'),
        say('merida', 'We stand in the middle, for warmth. The wings are free. Nobody likes the wind.')
      );
    }
    if (e === 'rayo') {
      if (v.replay) return lines(say('lago', 'Again! Count with me. One, two, and Eva is still not here.'), say('you', 'Pass before three. Got it.'));
      if (v.done.includes('derbi')) return lines(say('lago', v.rivalCaptain + ' learned it right there, on that plank. Fell in twice.'), say('you', 'That part they did not mention.'), say('lago', 'They never do. Three lights, then two of us. Ready?'));
      return lines(
        say('lago', 'I am Ada, the lightning. My twin Eva is the thunder. She is on her way.'),
        v.home === 'venezuela' ? say('lago', 'And you are home! ¡Qué molleja! Come in, sit by the fan. The only fan.')
          : say('you', 'When does she get here?'),
        say('lago', v.home === 'venezuela' ? 'She says five minutes. She said that on Monday.' : 'She says five minutes. She has said that since Monday.'),
        say('lago', 'Three lights, then two of us come at once. Do not be there.')
      );
    }
    if (e === 'viento') {
      if (v.replay) return lines(say('yaque', 'Back already? The wind kept your place. It also kept your hat.'), say('you', 'When they lean, go the other way. I remember.'));
      if (v.done.includes('derbi')) return lines(say('yaque', v.rivalCaptain + ' sat right there and wrote down where we run.'), say('you', 'We noticed. All evening.'), say('yaque', 'They forgot to write down how to come back. So do we, mostly. Ready?'));
      return lines(
        say('yaque', 'Welcome to the beach! Hold on to your hat. Ah. Well. It is the sea’s hat now.'),
        v.home === 'colombia' ? say('you', 'We have wind like this at home.') : v.home === 'venezuela' ? say('you', 'I had missed this wind.') : say('you', 'Does it ever stop?'),
        v.home === 'colombia' ? say('yaque', 'It is the same one! It gets to you by Thursday. Say hello from us.') : v.home === 'venezuela' ? say('yaque', 'It missed you too. It has been asking about your hat.') : say('yaque', 'Once, on a Tuesday. We all fell over.'),
        say('yaque', 'The kites lean before we run. I would keep it secret, but look at them.')
      );
    }
    if (e === 'foto') {
      if (v.replay) return lines(say('selfie', 'A reshoot? Fine. I have two good sides and you may stand on neither.'), say('you', 'We know where the camera points.'));
      return lines(
        say('selfie', 'Ninety seconds, one rooftop, one me. Try to look out of focus.'),
        say('kid', 'He always stops to pose before he shoots. So get in the picture.'),
        say('selfie', 'Nobody gets in my picture.'),
        say('you', v.home === 'venezuela' ? 'In this city everybody gets in the picture.' : 'Say cheese.')
      );
    }
    if (e === 'pase') {
      if (v.replay) return lines(say('ribera', 'Back so soon? The boat has not even dried.'), say('you', 'You follow the scorer. We pass. I remember.'));
      return lines(
        say('ribera', 'Welcome to the river! Boats on the left, dinner on the right, football first.'),
        v.home === 'venezuela' ? say('ribera', 'And you are home! Sit in the front of the boat. The front is for family.') : say('ribera', 'Somebody upriver asked us to warm you up. Signed it with a number.'),
        say('ribera', 'Whoever scores, we look after. Everywhere they go. It is only polite.'),
        say('you', 'And everybody else?')
      );
    }
    if (e === 'derbi') {
      const Q = voice(v);
      if (!v.tactic) return lines(say('rival', Q.cover), say('kid', 'Two trips first. The sheet will not fill itself.'));
      if (v.replay) return lines(say('rival', v.last ? (v.last.won ? Q.lastL : Q.lastW)(spot(v.last)) : Q.cover), say('kid', 'Same trick as before. You know this one.'));
      return lines(
        say('rival', Q.bag),
        v.last ? say('rival', (v.last.won ? Q.lastL : Q.lastW)(spot(v.last))) : say('rival', Q.cover),
        v.home === 'venezuela' ? say('chela', v.rivalCaptain + ', a visitor in our patio. Somebody bring the guest a coffee.')
          : v.home === 'colombia' ? say('chela', v.rivalCaptain + ' is family here. Today you are the family that visits.')
            : say('kid', 'That trick came from ' + (PLACE[v.tactic] || 'the road') + '. You did not go.'),
        say('you', 'Then we learn it here.')
      );
    }
    if (e === 'salto') {
      if (v.coach) {
        return lines(
          say('valeria', 'Count with me this time. One, two. On three, look at the ring.'),
          say('valeria', 'You can stop the pass or stop the shot. Either one is fine.'),
          say('you', 'Why are you helping us?'),
          say('valeria', 'A full sheet is better than a sad one.')
        );
      }
      if (v.replay) return lines(say('valeria', 'Back for the view? Three passes, same as ever.'), say('you', 'And the ring.'));
      return lines(
        say('you', 'You are number eight.'),
        say('valeria', 'You read my letters. Good. I was running out of stamps.'),
        say('valeria', 'We pass three times and the water falls. Break it, or run into the gap.'),
        v.home === 'venezuela' ? say('valeria', 'Welcome home. Home teams get no discount here.') : say('valeria', 'Whatever happens, look up once. It is a very good waterfall.')
      );
    }
    return [];
  }

  // ---- after. Only what really happened.
  const scorers = (v) => (v.scorers.length > 1 ? v.scorers[0] + ' and ' + v.scorers[1] : v.scorers[0] || '');
  // The kid, after a town. The road is settled once there is a tactic.
  const SEEN = { cabina: ' was seen on the last cable car. Just saying.', rayo: ' just got on a boat to the lake. Just saying.', viento: ' just bought sun cream. A lot of it. Just saying.' };
  const postcard = (v) => (v.replay || v.done.includes('derbi') ? say('kid', 'That one goes in the right way up.') : say('kid', v.tactic ? v.rivalCaptain + SEEN[v.tactic] : 'One postcard used. One to go.'));
  function after(e, v) {
    const won = v.won;
    if (e === 'patio') {
      return lines(
        won ? say('chela', v.pens ? 'On penalties. My knees cannot take this. Well played, vale.' : blowout(v.score) ? flip(v.score) + '. In my own patio. Nobody tell the neighbours.' : 'Good one. Take an arepa. You earned the one with cheese.')
          : say('chela', v.pens ? 'Penalties. Somebody had to miss. Arepa anyway, vale.' : blowout(v.score) ? flip(v.score) + '. Do not worry, the tree has seen worse. Once.' : 'We got you this time. Losers still eat. House rule.'),
        v.scorers.length > 1 ? say('kid', scorers(v) + ' scored. Both of those go in my good album.')
          : v.scorers.length === 1 ? say('kid', v.scorers[0] + ' scored. That sticker just went up in value.')
            : say('kid', won ? 'I am going to need more glue.' : 'Losing stickers are worth more. That is a rule I just made.'),
        !v.replay && say('kid', 'Also: ' + v.rivalCaptain + ' is on the COVER. You are page two. Just saying.')
      );
    }
    if (e === 'cabina') {
      return lines(
        won ? say('merida', v.pens ? 'Penalties, at this altitude. Somebody find me a chair.' : blowout(v.score) ? flip(v.score) + '. The view was better than the score. For us.' : 'Well played. There is chocolate left. Take the big cup.')
          : say('merida', v.pens ? 'On penalties. The thin air takes the ball a little. Chocolate anyway.' : blowout(v.score) ? flip(v.score) + '. We will not write it on the wall. We wrote it small.' : 'Ours, by a little. Sit down. You are breathing like a kettle.'),
        v.cross ? say('merida', 'That pass across the pitch. I felt the draught from here.') : say('merida', 'Next time, further out. The wind only looks unfriendly.'),
        postcard(v)
      );
    }
    if (e === 'rayo') {
      return lines(
        won ? say('lago', v.pens ? 'Penalties! Eva heard them from the bus. She is nearly here.' : blowout(v.score) ? flip(v.score) + '. You hit like weather. Do not tell the lake.' : 'You were quicker than us. Nobody is quicker than us. Hm.')
          : say('lago', v.pens ? 'Penalties, and still ours. Eva missed the whole thing.' : blowout(v.score) ? flip(v.score) + '. That was a long night in a short match.' : 'Ours! Dry your socks by the fan. Wait your turn, the fan is mine.'),
        v.quick ? say('lago', 'Out of the press and in, before I could say Eva.') : v.kept > 0 ? say('lago', 'You kept it with two of us on you. Rude. Good, but rude.') : say('lago', 'Watch the lights, not my feet. Pass while one is still lit.'),
        postcard(v)
      );
    }
    if (e === 'viento') {
      return lines(
        won ? say('yaque', v.pens ? 'Penalties in this wind! I aimed at the goal and nearly hit the boat.' : blowout(v.score) ? flip(v.score) + '. Blown off our own beach. The kites are laughing.' : 'Well won. Empanada? Hold it with both hands. The gulls are watching.')
          : say('yaque', v.pens ? 'On penalties, and ours. Do not blame the wind. It was cheering for you.' : blowout(v.score) ? flip(v.score) + '. That was mostly weather. Come back on a calm day. There are none.' : 'Ours this time. But look, your hat came back. That never happens.'),
        v.switched ? say('yaque', 'One side, then the other, then in. My kites are still looking the wrong way.') : v.chip ? say('yaque', 'Over the keeper, in this wind! Who does that?') : say('yaque', 'Next time look up. When the kites lean, the other side is yours.'),
        postcard(v)
      );
    }
    if (e === 'foto') {
      return lines(
        won ? say('selfie', v.pens ? 'Penalties are very hard to pose for. I want that noted.' : blowout(v.score) ? flip(v.score) + '. I will crop the score out.' : 'Fine. You won. I looked better.')
          : say('selfie', v.pens ? 'On penalties! Did anybody film that? I filmed that.' : blowout(v.score) ? flip(v.score) + '. That one goes in a frame. A large one.' : 'I win, and in this light. Thank you, everybody.'),
        v.photos > 0 ? say('selfie', 'And your elbow is in my photo. It is a good elbow. I am keeping it.') : say('kid', 'When he stops to pose, stand in front of him. Easy. Rude. Easy.'),
        v.late ? say('kid', 'You scored right at the end! That is the only photo I wanted.') : false,
        !v.replay && !v.done.includes('derbi') && say('kid', v.rivalCaptain + ' is downstairs. With a bag. With a sticker on the bag.')
      );
    }
    if (e === 'pase') {
      return lines(
        won ? say('ribera', v.pens ? 'Penalties, by the water, in the last light. We should charge for this.' : blowout(v.score) ? flip(v.score) + '. The river has carried worse. Not often.' : 'Well played. Dinner is ready, and you sit with us.')
          : say('ribera', v.pens ? 'On penalties, and ours. Even the frogs went quiet.' : blowout(v.score) ? flip(v.score) + '. Eat something. Tomorrow you need your legs.' : 'Ours tonight. It was a warm-up. You look warm.'),
        v.relay ? say('ribera', 'We followed the scorer, and the scorer passed. All of us fell for it.') : v.saves > 0 ? say('ribera', 'Good hands on that keeper. We could use them on the boat.') : say('ribera', 'We go where your scorer goes. Send us somewhere silly next time.'),
        !v.replay && say('kid', 'The river goes up to the falls. Somebody is waiting there with a pen.')
      );
    }
    if (e === 'derbi') {
      const Q = voice(v);
      return lines(
        say('rival', won ? Q.won : Q.lost),
        v.pens ? say('kid', flip(v.pens) + ' on penalties. I did not look. I looked a little.')
          : blowout(v.score) ? say('kid', won ? 'That was not a match. That was a whole album page.' : 'I will trade that score to nobody.')
            : say('kid', won ? 'Scorers on top, keeper in the middle. Perfect page.' : 'Close. Close counts half a sticker.'),
        v.beaten > 0 ? say('chela', 'You got through their trick. I saw ' + v.rivalCaptain + ' see you.')
          : say('chela', won ? 'Trick or no trick, the score says enough.' : 'Next time, beat their trick three times. Pass early.'),
        v.turned ? say('kid', 'Their trick goes in upside down. So they know.') : say('kid', 'Their trick goes in upright. For now.')
      );
    }
    if (e === 'salto') {
      if (won) {
        return lines(
          v.pens ? say('valeria', 'Penalties at sunrise. ' + flip(v.pens) + '. I will not forget that sound.') : say('valeria', blowout(v.score) ? 'That was a lot of water for one morning. Beautiful.' : 'There. That is the one I was waiting for.'),
          v.scorer ? say('kid', v.scorer + ' got the winner. I want that one signed first.') : say('kid', 'Full sheet. Full. Nobody breathe on it.'),
          v.cut > 0 && say('valeria', 'And you stopped my third pass. Nobody stops the third pass.'),
          say('valeria', 'Keep the eights. All of them.')
        );
      }
      return lines(
        say('valeria', v.pens ? flip(v.pens) + ' on penalties. That is nearly yours.' : v.cut > 0 ? 'You stopped the water. Now finish what you started.' : 'One, two, three. You watched the ball. Watch the next one.'),
        say('valeria', v.lost >= 2 ? 'Same prize tomorrow. I do not raise the price.' : 'Come again. I will count slower.'),
        say('kid', 'Last space still empty. I can wait. I cannot wait.')
      );
    }
    return [];
  }

  Cast.scene = function (e, when, info) {
    const v = read(info);
    if (when === 'after') return after(e, v);
    if (when === 'champion') {
      return lines(
        say('kid', 'Full sheet. Now sign here, ' + v.captain + '. And turn it over.'),
        say('you', 'What is on the back?'),
        say('kid', 'Your score. And space for a keeper. Can the keeper sign too?'),
        say('valeria', 'Ask nicely. Keepers are very hard to find.')
      );
    }
    return before(e, v);
  };

  // ---------------------------------------------------------------- the map
  const towns = (v) => ['cabina', 'rayo', 'viento'].filter((e) => v.done.includes(e)).length;
  // The kid, at the fence.
  Cast.talk = function (info) {
    const v = read(info);
    const text = v.cleared && v.tactic && !v.done.includes(v.tactic) ? 'Full sheet. One is upside down. ' + (v.tactic === 'cabina' ? 'The mountain' : v.tactic === 'rayo' ? 'The lake' : 'The beach') + ' is still there, you know.'
      : v.cleared ? 'Full sheet. Do not touch me. Do not touch the sheet.'
      : v.lost ? 'One empty space. It is looking at me. Go again, chamo.'
        : v.done.includes('pase') ? 'One space left. I brought the good glue. I have been saving the good glue.'
        : v.done.includes('derbi') ? 'Another letter with an 8 on it. Who writes an 8 that pretty?'
          : v.tactic && !v.done.includes('foto') ? 'Somebody has rented the rooftop. With lights. Go and stand in front of them.'
          : v.tactic ? 'The bag! Look at the bag! That is the one you are missing.'
            : towns(v) ? 'One more postcard. Whoever you leave out goes on a certain somebody’s bag.'
            : v.done.includes('patio') ? v.rivalCaptain + ' is on the cover. You are page two. Just saying.'
              : 'I have two of you. I’ll trade you for a keeper.';
    return [say('kid', text)];
  };

  // Letters from somebody who signs with a number. Never more than one line.
  Cast.letter = function (info) {
    const v = read(info);
    return v.cleared ? 'I only wanted to see the sheet full. Keep it flat.'
      : v.lost ? 'You counted to two. There were three. Come back in the morning.'
        : v.done.includes('pase') ? 'Tomorrow, before the sun. Follow the noise of the water.'
        : v.done.includes('derbi') ? 'Bring all four to the falls. Come early. The light is kind before seven.'
          : v.tactic ? 'You chose. Somebody else took the other road. Watch the bag.'
            : towns(v) ? 'One card left to play. The last one never stays in the post for long.'
            : v.done.includes('patio') ? 'Three postcards, time for two. Pick the ones you would miss.'
              : 'Start in the patio. They are louder than they are dangerous.';
  };

  const BLURB = {
    patio: 'A court under the cable cars, with a mango tree for a referee.',
    cabina: 'A court above the clouds. The last cable car is leaving.',
    rayo: 'Lightning on the horizon and a crew that runs in pairs.',
    viento: 'Sand, kites and a wind that gives everything away.',
    foto: 'Saint Selfie has the rooftop for ninety seconds. Smile.',
    pase: 'A riverside warm-up. They remember who scored last.',
    salto: 'Dawn, the falls, and the person who has been writing to you.',
  };
  Cast.blurb = function (e, info) {
    const v = read(info);
    if (e === 'derbi') return (v.rivalCaptain || 'Your rival') + (v.tactic ? ' came back with a trick and your sticker.' : ' is on the cover. You want the last word.');
    return BLURB[e] || '';
  };
})();
