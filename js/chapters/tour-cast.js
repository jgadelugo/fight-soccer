'use strict';
// Fight Soccer — the Legend Tour: who is at each stop, who plays for them and what
// gets said. docs/legends/legend-tour.md. No progress, no matches, no drawing.
(function () {
  const FS = window.FS;
  const L = FS.Legends;
  const Cast = (FS.TourCast = {});
  const list = (a) => (Array.isArray(a) ? a : []);
  const found = (id) => (typeof id === 'string' && FS.STARS.find((s) => s.id === id)) || null;

  // ---------------------------------------------------------------- the crews
  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  const person = (id, n, nick, short, crew, k, gk, out) => ({ id, n, nick, short, crew, kit: k, prefer: { gk, out } });
  Cast.PEOPLE = {
    salsa: person('salsa', 'Capt. Salsa', 'KING OF THE QUADRA', 'SAL', 'Salsa’s Crew',
      kit('#d43b2a', '#ffd60a', '#18181f', '#d43b2a', '#ffb703'), 'arana', ['juancho', 'kyky', 'rei', 'capitano', 'oscar']),
    kilo: person('kilo', 'King Kilo', 'CROWN MADE OF TIN', 'KIL', 'Los Reyes',
      kit('#5b2a86', '#ffb703', '#2a1040', '#ffb703', '#6dfc9a'), 'loco', ['oscar', 'tarzan', 'capitano', 'juancho', 'bala', 'bicho']),
    ourlet: person('ourlet', 'Mme Ourlet', 'THE SEAMSTRESS', 'OUR', 'Maison Ourlet',
      kit('#8f5bd6', '#f2f2f2', '#2a1746', '#8f5bd6', '#ffd36b'), 'arana', ['migue', 'rei', 'pulga', 'diez', 'zizou', 'kyky']),
    coco: person('coco', 'Coco Corona', 'THE CHAMPION', 'COR', 'Golden Boots',
      kit('#f2b705', '#111111', '#111111', '#f2b705', '#19e6ff'), 'dibu', ['pulga', 'rei', 'diez', 'zizou', 'bicho', 'magic']),
  };

  // Written out whole, so each passes L.clean as it is and spends the budget.
  const RAW = (Cast.RAW = {
    kilo: {
      n: 'King Kilo', num: 1, pos: 'def', look: { skin: 3, hair: 'bald', hc: '#111111', beard: '#2b1a0e', stache: true, acc: 'chain', ac: '#ffd60a' },
      stats: { spd: 80, sho: 88, pas: 80, skl: 86, str: 99 }, perk: 'brawn',
      power: { act: 'blast', fx: 'knock', size: 2, cost: 'tired', name: 'ROYAL STOMP', shout: 'BOW DOWN!', color: '#c79bff', icon: '👑', by: 'King Kilo' },
    },
    coco: {
      n: 'Coco Corona', num: 10, pos: 'fwd', look: { skin: 2, hair: 'quiff', hc: '#d9b45a', beard: '', stache: false, acc: 'shades', ac: '#ffd60a' },
      stats: { spd: 86, sho: 92, pas: 84, skl: 90, str: 75 }, perk: 'sweet',
      power: { act: 'shot', fx: 'dizzy', size: 2, cost: 'none', name: 'GOLDEN BOOT', shout: 'SHINE!', color: '#ffe94a', icon: '🏅', by: 'Coco Corona' },
    },
  });
  // Salsa and Madame Ourlet are the ones you already know.
  Cast.legend = (id) => {
    if (id === 'salsa') return L.clean(FS.Ladder.BOSSES.find((b) => b.id === 'salsa').legend);
    if (id === 'ourlet') return FS.ParisCast.legend('ourlet');
    return L.clean(RAW[id]);
  };

  // A keeper and two outfielders who are not among your four. Past that: somebody
  // you have not got, then somebody your rival has not. No dice, so a reload agrees.
  Cast.squad = function (id, ctx) {
    const you = (ctx && ctx.you) || {};
    const rival = (ctx && ctx.rival) || {};
    const not = [you.gk].concat(list(you.out));
    const have = not.concat(list(you.bench), list(you.owned));
    const theirs = [rival.gk].concat(list(rival.out));
    const prefer = Cast.PEOPLE[id].prefer;
    const pick = (keeper, n, first) => {
      const rank = (s) => (have.includes(s.id) ? 200 : 0) + (theirs.includes(s.id) ? 100 : 0) + (first.includes(s.id) ? first.indexOf(s.id) : 50);
      return FS.STARS.filter((s) => (s.pos === 'gk') === keeper && !not.includes(s.id))
        .sort((a, b) => rank(a) - rank(b) || a.price - b.price || (a.id < b.id ? -1 : 1))
        .slice(0, n)
        .map((s) => s.id);
    };
    return { gk: pick(true, 1, [prefer.gk])[0], out: pick(false, 2, prefer.out) };
  };
  // Their own four for the rival's stop. Anybody who could not line up is swapped out.
  Cast.legal = function (ctx, gk, out) {
    const mine = [ctx.you.gk].concat(ctx.you.out);
    const keeper = found(gk) && found(gk).pos === 'gk' && !mine.includes(gk) ? gk : FS.STARS.find((s) => s.pos === 'gk' && !mine.includes(s.id)).id;
    const pick = [];
    for (const id of list(out).concat(FS.STARS.map((s) => s.id))) {
      if (pick.length < 2 && found(id) && found(id).pos !== 'gk' && !mine.includes(id) && !pick.includes(id)) pick.push(id);
    }
    return { gk: keeper, out: pick };
  };

  // ---------------------------------------------------------------- what is said
  // trick: what they do. beat: how to get past it. won and lost: as in "you won" and
  // "you lost". up and down: the headline and the line under it.
  const stop = (blurb, trick, beat, hello, won, lost, up, down) => ({ blurb, trick, beat, hello, won, lost, up, down });
  const STOPS = {
    rio: stop(
      'Back where it all began. Salsa’s crew learned one new thing: waiting.',
      'THE WALL: they sit back in front of their goal.',
      'A long pass to the other side leaves them standing!',
      'You again? I saved you a seat. Behind my wall.',
      'You went around my wall! Who taught you that? Was it me?',
      'The wall wins. The wall is very proud. The wall is me.',
      ['THE WALL HAS A DOOR', 'Salsa asks who left it open.'],
      ['THE WALL STANDS', 'Salsa sells tickets to look at it.']
    ),
    kings: stop(
      'Los Reyes own this street. They say so. Loudly. Often.',
      'TWO AT ONCE: two of them chase whoever has the ball.',
      'Pass as they rush in. They run right past!',
      'Kneel! No? Fine. Then we take the ball. Both of us.',
      'My crown fell off. Nobody saw. YOU saw. Forget it.',
      'Long live me! Somebody write that down.',
      ['KINGS BEATEN BY PASSING', 'Tin crown found in a puddle.'],
      ['LONG LIVE THE KINGS', 'They wrote this headline themselves. In crayon.']
    ),
    encore: stop(
      'Paris wants one more show. Bring something new every time.',
      'A LIVE CROWD: new moves, passes and defending get cheers.',
      'Mix it up! A full meter gives turbo and star power.',
      'Darling! Never wear the same trick twice. It is tacky.',
      'Magnifique! I shall copy it. In purple.',
      'A lovely show. Mostly mine. Do come again.',
      ['ENCORE! ENCORE!', 'Crowd refuses to go home. Has school tomorrow.'],
      ['SEAMSTRESS SEWS IT UP', 'Crowd goes home humming her tune.']
    ),
    revenge: stop(
      '{rival} has been practicing. In secret. A badly hidden secret.',
      'No secret plan this time. Just the two of you.',
      'Play your own game.',
      'I practiced. A lot. My legs have asked me to stop.',
      'All that practice! I want my afternoons back.',
      'Practice wins! I am as shocked as you are.',
      ['SECRET PRACTICE WAS NOT ENOUGH', '{rival} says it was only a warm-up.'],
      ['{rival} GETS THE LAST WORD', 'And then a few more words.']
    ),
    final: stop(
      'The champions of everywhere. Their boots are gold. Their defense is not.',
      'ALL FORWARD: when they have the ball, everybody attacks.',
      'Win the ball and pass it long. Nobody is home!',
      'We attack. All of us. Defending is for people without gold boots.',
      'Who was minding our goal? ...Was it anybody?',
      'Gold boots, gold medals, gold everything. Try again!',
      ['LEGENDS! IT IS OFFICIAL!', 'Champions left their goal open. You walked in.'],
      ['CHAMPIONS STAY SHINY', 'But somebody noticed their empty half.']
    ),
  };
  // about: { rival: the name of your rival's captain }
  Cast.words = function (e, about) {
    const q = STOPS[e] || STOPS.rio;
    const name = (about && about.rival) || 'Your rival';
    const fill = (s) => s.split('{rival}').join(name);
    return {
      blurb: fill(q.blurb), trick: q.trick, beat: q.beat, hello: q.hello, won: q.won, lost: q.lost,
      news: (won) => {
        const [title, sub] = won ? q.up : q.down;
        return { title: fill(title).toUpperCase(), sub: fill(sub) };
      },
    };
  };
})();
