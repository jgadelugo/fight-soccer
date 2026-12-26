'use strict';
// Fight Soccer — Road to Legend: what the rival remembers, says, becomes and wants.
// docs/legends/career-interface.md. Pure functions: nothing is kept here, the only
// dice are the ones handed in, and nothing handed in is changed.
(function () {
  const FS = window.FS;
  const R = (FS.CareerRival = {});
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const list = (a) => (Array.isArray(a) ? a : []);
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const num = (v, d) => (Number.isFinite(v) ? v : d);
  const star = (id) => FS.STARS.find((s) => s.id === id) || null;

  // ---------------------------------------------------------------- heat
  const step = (at, name, icon, text) => ({ at, name, icon, text });
  R.HEAT = [
    step(0, 'COLD', '🧊', 'They barely know your name.'),
    step(15, 'NEEDLE', '🌡', 'Somebody said something about your socks.'),
    step(35, 'HEATED', '🔥', 'The whole street is picking sides.'),
    step(60, 'BOILING', '🌋', 'Mothers have been told to stay indoors.'),
    step(85, 'EPIC', '💥', 'Nobody remembers how it started.'),
  ];
  R.level = function (heat) {
    let n = 0;
    while (n < 4 && num(heat, 0) >= R.HEAT[n + 1].at) n++;
    const s = R.HEAT[n];
    return { n, name: s.name, icon: s.icon, text: s.text };
  };

  // ---------------------------------------------------------------- what was memorable
  const tag = (icon, text, you, hot) => ({ icon, text, you, hot });
  // Strongest first. hot: how much it adds to the heat.
  R.TAGS = {
    robbed: tag('⏱️', 'Robbed at the death', false, 9),
    late: tag('⏱️', 'Last-gasp winner', true, 9),
    collapse: tag('🫠', 'Threw away a lead', false, 9),
    comeback: tag('🔄', 'Came from behind', true, 9),
    crushed: tag('🧹', 'Swept off the pitch', false, 8),
    thrash: tag('🚀', 'A proper thrashing', true, 8),
    spotkick: tag('🥶', 'Lost on penalties', false, 8),
    shootout: tag('🎯', 'Won on penalties', true, 8),
    theirhat: tag('🎩', 'Their hat-trick', false, 7),
    hattrick: tag('🎩', 'Hat-trick', true, 7),
    sentoff: tag('🟥', 'One of yours sent off', false, 7),
    redthem: tag('🟥', 'One of theirs sent off', true, 7),
    bruised: tag('🤕', 'Lost the brawl', false, 6),
    bully: tag('🥊', 'Won the brawl', true, 6),
    blank: tag('🥚', 'Not one goal', false, 4),
    clean: tag('🧤', 'Clean sheet', true, 4),
  };
  const BRAWL = 3; // fights in one match that make it a brawl

  // Ids of R.TAGS. Without a report only what the shootout and a score can say.
  R.tags = function (report, won, pens) {
    const got = new Set();
    const r = obj(report) ? report : {};
    if (pens) got.add(won ? 'shootout' : 'spotkick');
    const score = list(r.score);
    if (score.length === 2 && !pens) {
      const by = score[0] - score[1];
      if (by >= 3) got.add('thrash');
      if (by <= -3) got.add('crushed');
      if (won && score[1] === 0) got.add('clean');
      if (!won && score[0] === 0) got.add('blank');
    }
    if (r.late && !pens) got.add(won ? 'late' : 'robbed');
    if (won && (r.comeback || r.trailed >= 2)) got.add('comeback');
    if (!won && r.led >= 1) got.add('collapse');
    const goals = {};
    for (const g of list(r.goals)) if (obj(g) && !g.own) goals[g.team + ':' + g.key] = (goals[g.team + ':' + g.key] || 0) + 1;
    for (const k of Object.keys(goals)) if (goals[k] >= 3) got.add(k[0] === '0' ? 'hattrick' : 'theirhat');
    for (const c of list(r.cards)) if (obj(c) && c.red) got.add(c.team === 0 ? 'sentoff' : 'redthem');
    const fights = list(r.fights);
    if (fights.length >= BRAWL) {
      const yours = fights.filter((f) => obj(f) && f.team === 0).length;
      if (yours * 2 !== fights.length) got.add(yours * 2 > fights.length ? 'bully' : 'bruised');
    }
    return Object.keys(R.TAGS).filter((id) => got.has(id));
  };

  // A meeting's tags, or what its score says for one from before there were tags.
  function tagsOf(m) {
    const kept = list(m.tags).filter((id) => has(R.TAGS, id));
    return kept.length ? kept : R.tags({ score: m.score }, m.won, m.pens);
  }

  // 0..100. meeting: null for a match against somebody else, which cools things.
  R.heatAfter = function (heat, meeting) {
    heat = Math.max(0, Math.min(100, num(heat, 0)));
    if (!obj(meeting)) return Math.max(0, heat - 2);
    // Enough for an epic after half a dozen matches worth talking about.
    let add = 12;
    for (const id of tagsOf(meeting).slice(0, 2)) add += R.TAGS[id].hot;
    add = Math.round(add / 2);
    if (meeting.challenge) add = Math.round(add / 2);
    return Math.min(100, heat + add);
  };

  // ---------------------------------------------------------------- what they become
  // How each crew plays, which is how it trains: favourite stats, traits, the
  // evolution it takes and what it masters. Keepers follow the same captain.
  const way = (stats, traits, evo, mastery, keeper) => ({ stats, traits, evo, mastery, keeper });
  const WAYS = {
    mareo: way(['skl', 'spd'], ['sweet', 'quick', 'chip', 'lucky'], 0, 'star', ['thr', 'sling', 'diva']),
    chancla: way(['str', 'sho'], ['tough', 'power', 'brawn', 'slide'], 1, 'bully', ['ref', 'ice', 'brick']),
    siesta: way(['pas', 'skl'], ['sweet', 'lungs', 'pass', 'chip'], 0, 'sniper', ['thr', 'sling', 'libero']),
    beto: way(['str', 'spd'], ['tough', 'lungs', 'brawn', 'volley'], 0, 'bully', ['div', 'sweeper', 'brick']),
    iman: way(['sho', 'str'], ['power', 'tough', 'volley', 'brawn'], 1, 'sniper', ['ref', 'ice', 'brick']),
    nonna: way(['sho', 'pas'], ['power', 'sweet', 'volley', 'pass'], 0, 'sniper', ['ref', 'ice', 'diva']),
    brisa: way(['spd', 'sho'], ['speed', 'power', 'lucky', 'volley'], 1, 'star', ['div', 'sweeper', 'libero']),
    farol: way(['str', 'pas'], ['tough', 'quick', 'slide', 'pass'], 0, 'bully', ['ref', 'ice', 'brick']),
    cometa: way(['spd', 'skl'], ['speed', 'quick', 'chip', 'slide'], 0, 'star', ['div', 'sweeper', 'diva']),
    mags: way(['str', 'sho'], ['tough', 'lungs', 'brawn', 'slide'], 1, 'bully', ['div', 'ice', 'brick']),
    trueno: way(['sho', 'spd'], ['power', 'speed', 'volley', 'lucky'], 1, 'sniper', ['ref', 'ice', 'diva']),
    turpi: way(['pas', 'spd'], ['lungs', 'speed', 'pass', 'lucky'], 0, 'star', ['thr', 'sling', 'libero']),
    nebbia: way(['skl', 'pas'], ['sweet', 'quick', 'chip', 'pass'], 1, 'sniper', ['thr', 'sling', 'libero']),
    portico: way(['str', 'pas'], ['tough', 'power', 'slide', 'brawn'], 1, 'bully', ['ref', 'ice', 'brick']),
    gaffer: way(['skl', 'str'], ['quick', 'tough', 'pass', 'slide'], 0, 'star', ['thr', 'sling', 'libero']),
    dynamo: way(['spd', 'str'], ['speed', 'lungs', 'volley', 'brawn'], 0, 'bully', ['div', 'sweeper', 'diva']),
  };
  R.way = (captain) => (has(WAYS, captain) ? WAYS[captain] : WAYS.chancla);

  // Which of a choice's options that crew takes.
  function prefer(w, choice) {
    const open = choice.options.filter((o) => !o.off);
    if (!open.length) return null;
    const keeper = w.keeper;
    if (choice.kind === 'evo') return open[w.evo % open.length];
    // Two favourite stats, turn and turn about.
    const stats = choice.level % 4 === 0 ? [w.stats[1], w.stats[0]] : w.stats;
    const want = choice.kind === 'stat' ? stats.concat(keeper[0]) : choice.kind === 'mastery' ? [w.mastery, keeper[2]] : w.traits.concat(keeper[1]);
    for (const id of want) {
      const o = open.find((q) => q.id === id);
      if (o) return o;
    }
    return open[0];
  }

  // Picks for one of theirs, from their XP: the way that crew trains. key: a star's
  // id, or 'captain' (or the captain's own id). base: that star, or the captain's
  // Legend as a star. rules 'rookie': base is the rookie, and it is trained as one.
  const under = (rules) => (rules === 'rookie' ? FS.CareerGrowth.under('rookie') : FS.CareerGrowth);
  R.up = function (rival, key, base, rules) {
    const G = under(rules);
    if (!obj(rival) || !obj(base)) return [];
    const w = R.way(rival.captain);
    if (key === 'captain') key = rival.captain; // that is where their captain is kept
    let p = G.fresh({ k: 'start' });
    p.xp = Math.max(0, num(obj(rival.people) && has(rival.people, key) && rival.people[key] ? rival.people[key].xp : 0, 0));
    for (let i = 0; i < G.MAX; i++) {
      const c = G.choice(p, base);
      const o = c && prefer(w, c);
      const next = o && G.pick(p, base, o.id);
      if (!next) break;
      p = next;
    }
    return p.picks;
  };

  // ---- between your matches
  const GAIN = 45; // XP each of theirs gets for one of your story matches
  const SIGNS = 0.14; // how often they find somebody by themselves
  const BENCH = 2;

  // A new rival after one of your matches. ev: { story, meeting, yourLevel, free, chapter }
  R.grow = function (rival, ev, random, rules) {
    const G = under(rules);
    const rookie = rules === 'rookie';
    // Who is better than whom is judged by what they would be in this career.
    const ovr = rookie ? (id) => FS.CareerRookie.star(id).ovr : (id) => star(id).ovr;
    if (!obj(rival) || !obj(ev)) return rival;
    const out = JSON.parse(JSON.stringify(rival));
    out.people = obj(out.people) ? out.people : {};
    out.bench = list(out.bench);
    const level = Math.max(1, Math.min(10, Math.round(num(ev.yourLevel, 1))));
    const free = list(ev.free).filter((id) => star(id) && star(id).pos !== 'gk');
    const xpOf = (id) => Math.max(0, num((out.people[id] || {}).xp, 0));
    const set = (id, xp) => (out.people[id] = Object.assign({}, out.people[id], { xp: Math.round(xp) }));

    // Now and then they find somebody. Who starts is settled here and only here:
    // the lineup is otherwise left as it is, with whoever they took off you in it.
    if (ev.story && free.length && random() < SIGNS) {
      const theirs = out.out.concat(out.bench).filter((id) => star(id) && star(id).pos !== 'gk');
      const worst = Math.min(...theirs.map(ovr));
      // Somebody better than their weakest; anybody while the bench has room.
      const want = free.filter((id) => out.bench.length < BENCH || ovr(id) > worst);
      if (want.length) {
        let id = want[Math.floor(random() * want.length)];
        // A rookie comes in a level under their starters, and keeps what he has earned.
        const at1 = rookie ? FS.CareerRookie.recruitLevel([out.captain, out.gk].concat(out.out).map((k) => G.levelOf(xpOf(k)).level)) : Math.max(1, level - 1);
        set(id, Math.max(xpOf(id), G.XP[at1 - 1]));
        // Better than their weaker starter: straight in, and that one waits.
        const at = out.out.reduce((a, b, n) => (ovr(b) < ovr(out.out[a]) ? n : a), 0);
        if (ovr(id) > ovr(out.out[at])) [out.out[at], id] = [id, out.out[at]];
        out.bench.push(id);
        // The bench is full: the weakest goes free.
        while (out.bench.length > BENCH) out.bench.splice(out.bench.reduce((a, b, n) => (ovr(b) < ovr(out.bench[a]) ? n : a), 0), 1);
      }
    }

    // XP for story matches: they never pass your level, and are never two behind.
    // Their picks are a plan and their squad grows, so level is where you keep up.
    const floor = G.XP[Math.max(1, level - 1) - 1];
    const cap = level >= 10 ? Infinity : G.XP[level] - 1;
    if (ev.story) {
      for (const id of [out.captain, out.gk].concat(out.out, out.bench)) {
        const xp = xpOf(id);
        const gain = out.bench.includes(id) ? GAIN / 2 : GAIN;
        set(id, Math.max(xp, floor, Math.min(cap, xp + gain)));
      }
    }

    return out;
  };

  // ---------------------------------------------------------------- what they say
  // Lines are said by their captain. {you}: your side. {rival}: theirs. {sig}:
  // somebody you passed over. won and lost are about you.
  const SAY = {
    hello: [
      'You again. I cancelled lunch for this.', 'Warm up properly. I want no excuses after.', 'We practised. You can tell by our serious faces.',
      'Same cage, same ball, same ending.', 'I brought a camera for the part where you cry about the ball.', 'Kick off. My celebration is getting cold.',
    ],
    needle: [
      'This one is not friendly. None of them were.', 'I wrote your name on the ball. Then I kicked it.', 'The whole street came. Try not to be sick.',
      'No handshake. Maybe after. Probably not.', 'My grandmother has a flag now. Play well or she waves it.',
    ],
    hub: [
      '{you}? Never heard of them. Twice a day.', 'This cage is ours. Ask anybody.', 'We train at dawn. You train when you find your shoes.',
      'Our tactics board has a drawing of you losing.', 'Some crews practise. Some crews are {you}.', 'I can hear you not training from here.',
    ],
    hubWon: [
      'Enjoy it. I am already counting the days.', 'That result is under review. By me. Forever.', 'Do not frame it. It will not age well.',
      'One match. Calm down. Put the trumpet away.',
    ],
    hubLost: [
      'We had your scoreline printed on a shirt.', 'Still sore? Good. Stay sore.', 'I would offer a rematch, but I am busy being ahead.',
      'You left your pride here. We are using it as a goalpost.',
    ],
    won: [
      'Lucky. The ball likes you today.', 'Fine. You were better. Delete this message.', 'My boots were wrong. Both of them.',
      'The wind. You saw the wind.', 'We let you have it. For your morale.', 'Next time we bring the good ball.',
    ],
    lost: [
      'That is how it is done. Take notes.', 'I will sign the ball for you. No charge.', 'Too easy. Bring a second {you}.',
      'You played well. For about four seconds.', 'My celebration lasts longer than your attack did.', 'Tell {you} I said thank you for coming.',
    ],
    robbed: ['In the last seconds! I planned it. All of it.', 'You were already smiling. I watched it fall off.', 'Never leave early. Never celebrate early. Never.'],
    late: ['The last second?! That should be illegal.', 'I had my speech ready. You ate my speech.', 'Who scores that late? Go to bed.'],
    collapse: ['You were winning! That was adorable.', 'Thank you for the head start. We needed the drama.', 'A lead is like ice cream. Yours melted.'],
    comeback: ['We were ahead! I had told my mother!', 'You came back. Like a cold. Like homework.', 'I celebrated too soon. Never mention it.'],
    crushed: ['That was not a match. That was a parade.', 'We stopped counting out of politeness.', 'Next time shall we play with our eyes shut?'],
    thrash: ['Nobody saw that. Promise me nobody saw that.', 'I want a new defence. And a new afternoon.', 'You could have stopped at three. Rude.'],
    spotkick: ['Twelve steps. That is all it was. Twelve.', 'I looked at your taker and knew. I always know.', 'Penalties count. I checked. Twice.'],
    shootout: ['Penalties are a coin with shoes on.', 'My keeper guessed. My keeper guesses badly.', 'That is not winning. That is surviving.'],
    theirhat: ['Three from one of mine. We are ordering a statue.', 'Hat-trick! We are keeping the ball. And the hat.', 'One player, three goals. You had four defenders-ish.'],
    hattrick: ['Three from one player. Is that even allowed?', 'Your scorer is banned from this street. I decided.', 'A hat-trick. I hope the hat does not fit.'],
    sentoff: ['Red card! I would wave, but you already left.', 'Playing three against four was brave. And silly.', 'Your friend enjoyed the bench. Very comfy bench.'],
    redthem: ['One of mine walked. The ref walks funny too.', 'Red card for us. We call it early retirement.', 'You needed them sent off. Admit it.'],
    bruised: ['You bring the ball, we bring the elbows.', 'How are the shins? Asking for my shins.', 'We won the fights and the hugging after.'],
    bully: ['That was wrestling with a ball nearby.', 'My crew needs ice. All of the ice.', 'You fight like you have nothing else to do. Respect.'],
    blank: ['Not one goal. The net misses you.', 'Zero. A very round, very quiet number.', 'My keeper had a nap. Lovely nap.'],
    clean: ['We did not score. We are saving them for later.', 'Your keeper has a secret. I will find it.', 'Nothing went in. Is your goal even real?'],
    youStreak: ['Again? Somebody check the ball. And the goals.', 'Fine. You may have a tiny bit of talent.', 'I am not worried. I am awake at night for fun.', 'This streak is very rude. End it. Please.'],
    themStreak: ['I am running out of places to put these wins.', 'Another one. Shall I sign you an autograph?', 'You keep coming back. We keep a chair for you.', 'At this point we are your coaches.'],
    signed: [
      'New face in my crew. Try not to stare.', 'We went shopping. You were not invited.', 'Fresh legs. Fresh boots. Fresh trouble for you.',
      'Somebody wanted to play for winners.',
    ],
    passed: ['You passed on {sig}. {sig} has not forgotten.', '{sig} says hello. Well, {sig} says something.', 'Thanks for {sig}. Very generous of {you}.', '{sig} trains with us now. {sig} seems thrilled.'],
    revenge: ['Want it back? Come and take it.', 'Revenge? I love it when you try.', 'Still crying about it? Lace up.'],
    dare: ['Beaten, not finished. New rules. Mine.', 'Double or nothing. There is no double. Or nothing.', 'You would not dare. That was the dare.'],
    stake: ['You want one of mine? Win them.', 'Name your prize. You will not get it.', 'Put it on the line. My line. I drew it.'],
  };
  R.LINES = SAY;

  const MAX = 90;
  function streak(meetings) {
    const last = meetings[meetings.length - 1];
    let n = 0;
    while (last && n < meetings.length && meetings[meetings.length - 1 - n].won === last.won) n++;
    return { you: !!last && last.won, n };
  }
  // Which shelf of lines fits this moment.
  function shelf(when, ctx, meetings) {
    const last = meetings[meetings.length - 1] || null;
    const run = streak(meetings);
    const hot = R.level(ctx.heat).n >= 3;
    const name = last && tagsOf(last)[0];
    if (when === 'signed') return ctx.signing && meetings.length % 2 ? 'passed' : 'signed';
    if (when === 'challenge') return last && !last.won ? 'revenge' : ctx.stakes && ctx.stakes.length && meetings.length % 2 ? 'stake' : 'dare';
    if (when === 'won' || when === 'lost') {
      const won = when === 'won';
      if (run.n >= 3 && run.you === won && meetings.length % 2) return won ? 'youStreak' : 'themStreak';
      return last && last.won === won && name ? name : when;
    }
    if (when === 'hello') return !last ? 'hello' : run.n >= 3 && meetings.length % 2 ? (run.you ? 'youStreak' : 'themStreak') : hot && meetings.length % 2 ? 'needle' : 'hello';
    if (!last) return 'hub';
    // Every so often they bring up whoever you passed on and they signed.
    if (ctx.signing && meetings.length % 4 === 1) return 'passed';
    const turn = meetings.length % 3;
    if (run.n >= 2 && turn === 0) return run.you ? 'youStreak' : 'themStreak';
    if (turn === 1 && name) return name;
    return turn === 2 ? 'hub' : last.won ? 'hubWon' : 'hubLost';
  }

  // One line. It turns with your matches against them and with nothing else, so it
  // stays put until there is something new to say: starting a match, or leaving
  // one, never changes what the hub already shows.
  R.talk = function (when, ctx) {
    ctx = obj(ctx) ? ctx : {};
    const meetings = list(ctx.meetings).filter((m) => obj(m) && typeof m.won === 'boolean');
    const key = shelf(when, ctx, meetings);
    const lines = has(SAY, key) ? SAY[key] : SAY.hub;
    // The hub steps by one or two, never by a whole shelf, so that it reaches every
    // line of the shelves it only visits every third time.
    const n = meetings.length;
    const at = when === 'hub' || when === 'signed' ? n + Math.floor(n / 6) : n;
    const word = (v, spare) => (typeof v === 'string' && v ? v : spare);
    const line = lines[Math.abs(Math.floor(at)) % lines.length]
      .replace(/\{you\}/g, word(ctx.you, 'your lot'))
      .replace(/\{rival\}/g, word(ctx.rival, 'us'))
      .replace(/\{sig\}/g, word(ctx.signing, 'that one'));
    return line.length > MAX ? line.slice(0, MAX - 1) + '…' : line;
  };

  // ---------------------------------------------------------------- challenges
  // A dare: a silly rule out of the things the game already has.
  const dare = (id, title, text, rules, start) => ({ id, title, text, rules, start });
  R.DARES = [
    dare('chickens', 'CHICKEN DERBY', 'The only power-up is chickens', { items: ['gallina'] }),
    dare('giants', 'LAND OF THE GIANTS', 'Only the giant power-up drops', { items: ['giant'] }),
    dare('beach', 'BEACH RULES', 'Only the beach ball drops', { items: ['playa'] }),
    dare('bananas', 'FRUIT AND DOGS', 'Only bananas and Kenta drop', { items: ['banana', 'kenta'] }),
    dare('spot', 'SPOT US ONE', 'You start a goal down', {}, { score: [0, 1] }),
    dare('cards', 'BEST BEHAVIOUR', 'All of yours start on a yellow', {}, { yellow: [[0, 1], [0, 2], [0, 3]] }),
    dare('boxing', 'PUT THEM UP', 'Fists and shields, fights by moves', { items: ['fist', 'shield'], fight: 'moves' }),
    dare('ice', 'DEEP FREEZE', 'Only ice drops', { items: ['hielo'] }),
    dare('laces', 'TIE YOUR LACES', 'Your third man starts 20s off', {}, { bin: [[0, 3, 20]] }),
    dare('golden', 'NEXT GOAL, NEARLY', 'A golden goal ending, 60 seconds', { ending: 'golden', duration: 60 }),
    dare('head', 'ALL WOUND UP', 'Their special starts charged', {}, { meter: [0, 1] }),
  ];
  const copy = (o) => JSON.parse(JSON.stringify(o));
  function challenge(kind, title, text, reward, rules, start) {
    const fixture = { id: kind, title, blurb: text, twist: text.length <= 40 ? text : '', rules: Object.assign({ difficulty: 'normal' }, copy(rules)) };
    if (start) fixture.start = copy(start);
    return { id: kind, kind, title, text, reward, star: null, fixture };
  }

  // null before you have ever met. Revenge after a match of theirs; otherwise a
  // stake at least every other time, so a star of theirs can always be had.
  R.challenge = function (ctx) {
    const meetings = list(obj(ctx) ? ctx.meetings : null).filter(obj);
    const last = meetings[meetings.length - 1];
    if (!last) return null;
    const played = meetings.filter((m) => m.challenge);
    const before = played.length ? played[played.length - 1].challenge : null;
    const stakes = list(ctx.stakes).length > 0;
    const revenge = () => challenge('revenge', 'REVENGE', 'You lost the last one. Take it back', 'A rivalry pack', {});
    if (!last.won && !last.challenge) return revenge();
    if (stakes && before !== 'stake') return challenge('stake', 'PLAYER ON THE LINE', 'Win, and one of theirs joins you', 'One of their stars', {});
    if (!last.won) return revenge();
    const d = R.DARES[(meetings.length + num(ctx.seq, 0)) % R.DARES.length];
    return challenge('dare', d.title, d.text, '+30 XP for your four', d.rules, d.start);
  };

  // ---------------------------------------------------------------- the screen's words
  const place = (ch) => {
    const c = FS.CareerChapters && FS.CareerChapters.get(ch);
    return c ? c.place || c.city || '' : '';
  };
  const MOMENTS = 6;
  R.profile = function (ctx) {
    ctx = obj(ctx) ? ctx : {};
    const meetings = list(ctx.meetings).filter((m) => obj(m) && typeof m.won === 'boolean');
    const won = meetings.filter((m) => m.won).length;
    const counts = {};
    for (const m of meetings) for (const id of tagsOf(m)) counts[id] = (counts[id] || 0) + 1;
    const moments = [];
    for (let i = meetings.length - 1; i >= 0 && moments.length < MOMENTS; i--) {
      const id = tagsOf(meetings[i])[0];
      if (id) moments.push({ icon: R.TAGS[id].icon, text: R.TAGS[id].text, when: place(meetings[i].ch) });
      else if (i === 0) moments.push({ icon: '🤝', text: 'The first meeting', when: place(meetings[i].ch) });
    }
    return { level: R.level(ctx.heat), record: { w: won, l: meetings.length - won }, streak: streak(meetings), counts, moments, line: R.talk('hub', ctx) };
  };

  // ---------------------------------------------------------------- what they prepare
  // docs/legends/wave-3a-interface.md, docs/legends/rival-plans.md. Counts from the last
  // two meetings, older first, and one clear answer or none. No dice but the seed.
  // need: how much of it, both games together, is a habit. share: of how much it has to
  // be, so that it is what you do and not just part of a big score. alone: how much when
  // only one of the two games shows it.
  const HABITS = [
    { id: 'receiver', of: 'goals', n: (h) => h.assisted, need: 3, share: 0.6, alone: 4 },
    { id: 'press', of: 'shots', n: (h) => h.long, need: 8, share: 0.35, alone: 9 },
    { id: 'distance', n: (h) => h.fights, need: 6, alone: 6 },
    { id: 'deep', of: 'goals', n: (h) => h.breaks, need: 2, share: 0.4, alone: 3 },
    { id: 'move', n: (h) => h.specials, need: 5, alone: 5 },
    { id: 'lane', of: 'goals', n: (h) => Math.max(0, ...Object.keys(h.by).map((k) => h.by[k])), need: 4, share: 0.65, alone: 4 },
  ];
  R.HABITS = HABITS;
  const CLEAR = 1.2; // the strongest has to beat the next one by this much
  const IDS = HABITS.map((q) => q.id);
  // Moves of theirs that stop yours: ones made for when they are without the ball.
  const DEFEND = ['capitano.lockdown', 'capitano.sweep', 'capitano.rampart', 'tarzan.leap', 'tarzan.call', 'tarzan.king', 'oscar.drawbridge', 'juancho.boo', 'c.lane', 'c.leap'];
  R.DEFEND = DEFEND;

  const hash = (s) => {
    let h = 2166136261;
    for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    return (h ^ (h >>> 13)) >>> 0;
  };
  // One of their three out on the pitch gets one of those moves, or nobody can.
  function swapFor(q) {
    const team = obj(q.team) ? q.team : {};
    const levels = obj(q.levels) ? q.levels : {};
    const keys = ['captain'].concat(list(team.out)).filter((k) => has(levels, k) && Number.isInteger(levels[k]));
    const can = [];
    for (const key of keys) for (const id of DEFEND) if (FS.MoveList.fits(key, id, levels[key])) can.push({ key, id });
    return can.length ? can[hash(q.seed) % can.length] : null;
  }

  // The meetings that can be learned from, and what each sign adds up to over them.
  function read(meetings) {
    const games = list(meetings).slice(-2).map((m) => (obj(m) ? m.habits : null)).filter((h) => FS.RivalTrack.sound(h));
    return HABITS.map((sign) => {
      const each = games.map((h) => sign.n(h));
      let n = each.reduce((a, b) => a + b, 0);
      let target = null;
      if (sign.id === 'lane') {
        const by = {};
        for (const h of games) for (const k of Object.keys(h.by)) by[k] = (by[k] || 0) + h.by[k];
        // The same one in both games, not one star and then another.
        const top = Object.keys(by).sort((a, b) => by[b] - by[a] || (a < b ? -1 : 1));
        target = top.length && by[top[0]] > (by[top[1]] || 0) ? top[0] : null;
        n = target ? by[target] : 0;
        each.length = 0;
        each.push(...games.map((h) => (target && has(h.by, target) ? h.by[target] : 0)));
      }
      const of = sign.of ? games.reduce((a, h) => a + h[sign.of], 0) : 0;
      const both = each.length === 2 && each[0] > 0 && each[1] > 0;
      const enough = n >= (both ? sign.need : sign.alone) && (!sign.of || n >= sign.share * of);
      return { id: sign.id, strength: n / sign.need, enough, both, target, facts: { games: games.length, n, of } };
    });
  }

  R.plan = function (q) {
    try {
      if (!obj(q)) return null;
      const all = read(q.meetings);
      // What both games show comes first.
      const ranked = all.filter((s) => s.enough).sort((a, b) => b.strength * (b.both ? 1.25 : 1) - a.strength * (a.both ? 1.25 : 1));
      const best = ranked[0];
      if (!best) return null;
      const next = ranked[1];
      if (next && best.strength * (best.both ? 1.25 : 1) < next.strength * (next.both ? 1.25 : 1) * CLEAR) return null; // mixed
      const swap = best.id === 'move' ? swapFor(q) : null;
      if (best.id === 'move' && !swap) return null;
      return { v: 1, id: best.id, facts: best.facts, swap, target: best.id === 'lane' ? best.target : null };
    } catch (e) {
      console.error(e);
      return null;
    }
  };

  const whole = (v) => Number.isInteger(v) && v >= 0 && v <= 999;
  const fields = (o, keys) => obj(o) && Object.keys(o).length === keys.length && keys.every((k) => has(o, k));
  const isStar = (k) => k === 'captain' || (typeof k === 'string' && !!star(k) && star(k).pos !== 'gk');
  // From a save: exactly what R.plan makes, and nothing that could not happen.
  R.planOk = function (p) {
    try {
      if (!fields(p, ['v', 'id', 'facts', 'swap', 'target']) || p.v !== 1 || !IDS.includes(p.id)) return false;
      const f = p.facts;
      if (!fields(f, ['games', 'n', 'of']) || !(f.games === 1 || f.games === 2) || !whole(f.n) || !whole(f.of) || f.n < 1) return false;
      if (HABITS.find((s) => s.id === p.id).of ? f.n > f.of : f.of !== 0) return false;
      if (p.id === 'lane' ? !isStar(p.target) : p.target !== null) return false;
      if (p.id !== 'move') return p.swap === null;
      const w = p.swap;
      return fields(w, ['key', 'id']) && DEFEND.includes(w.id) && !!FS.MoveList.get(w.id) && FS.MoveList.get(w.id).star === w.key;
    } catch (e) {
      return false;
    }
  };

  // The words for the screen before the match. n and of are your numbers. They have to
  // hold when the star they speak of is on your bench.
  const TELL = {
    receiver: ['📬', 'COVER THE PASS', (f) => f.n + ' of your ' + f.of + ' goals had an assist.', 'They’re marking your receiver.', 'Carry it yourself, up the middle.'],
    press: ['🚪', 'RUSH THE SHOOTER', (f) => f.n + ' of your ' + f.of + ' shots came from way out.', 'A second one will jump at your long shots.', 'Pass behind whoever rushes out.'],
    distance: ['🧍', 'HANDS OFF', (f) => 'You won ' + f.n + ' fights. Their shins remember.', 'They’ll back off and not punch first.', 'Enjoy the space. Pass and build up.'],
    deep: ['🐢', 'LAST MAN STAYS HOME', (f) => f.n + ' of your ' + f.of + ' goals were fast breaks.', 'Their last man will sit back by the goal.', 'Stop early and shoot from outside.'],
    move: ['🔧', 'NEW DEFENCE TRICK', (f) => 'You fired ' + f.n + ' specials. They took notes.', 'One of theirs has a new defensive move.', 'Change your timing, or your move.'],
    lane: ['👀', 'SHADOW THE STAR', (f, name) => name + ' scored ' + f.n + ' of your ' + f.of + ' goals.', 'They’ll shadow your top scorer.', 'Find the free teammate.'],
  };
  R.tell = function (p) {
    if (!R.planOk(p)) return { id: '', icon: '', title: '', why: '', warn: '', weak: '' };
    const [icon, title, why, warn, weak] = TELL[p.id];
    const name = p.target === 'captain' ? 'Your captain' : p.target ? star(p.target).n : '';
    const when = p.facts.games === 2 ? 'Last two games: ' : 'Last game: ';
    return { id: p.id, icon, title, why: when + why(p.facts, name), warn: p.target && name !== 'Your captain' ? 'They’ll shadow ' + name + ', or your front player.' : warn, weak };
  };
})();
