'use strict';
// Fight Soccer — Road to Legend: who gets on with whom. docs/legends/chemistry.md
// Pure functions on plain JSON: no storage, no drawing, no match, no randomness. The
// career's side of it (cards, line-ups, the rival) is js/careerchem.js, what a duo does
// on the pitch is js/chemmatch.js, and the screens are js/chemview.js.
(function () {
  const FS = window.FS;
  const C = (FS.Chemistry = {});

  // at: the bond it takes. The last one is as far as a bond goes.
  C.TIERS = [
    { n: 0, id: 'new', name: 'NEW FACES', icon: '👋', color: '#a9a6c4', at: 0, text: 'Still learning each other’s names.' },
    { n: 1, id: 'mates', name: 'CAGE MATES', icon: '🤝', color: '#19e6ff', at: 20, text: 'Ready for a signature duo.' },
    { n: 2, id: 'grime', name: 'PARTNERS IN GRIME', icon: '🔥', color: '#ffa23a', at: 60, text: 'Their duo hits harder.' },
    { n: 3, id: 'ride', name: 'RIDE OR DIE', icon: '💛', color: '#ffe600', at: 120, text: 'Their duo comes round sooner.' },
  ];
  C.MAX = C.TIERS[3].at;

  // What one match is worth to two people who played it together.
  C.POINTS = {
    played: 4, won: 3, comeback: 2, rival: 3,
    goal: 3, goals: 2, // each goal one made for the other, and how many count
    stop: 1, stops: 4, // saves, steals and blocks: what both of them did
    skill: 1, skills: 2, clean: 2, // clean: a pair with a keeper or a defender in it
    fight: 1, fights: 1,
    did: 6, // the most that all of what they did can add, whatever their jobs
  };

  // The signature duos. story: which count opens it, need: how many. keeper: one of the
  // two is a keeper (true), or neither (false). play: false when it is only for show.
  C.DUOS = {
    engines: {
      id: 'engines', name: 'TWIN ENGINES', icon: '⚡', color: '#ffe94a', keeper: false, play: true, story: 'g', need: 2,
      how: 'Make goals for each other', text: 'Pass and get it straight back: both take off.', counter: 'Cut out the return pass, or knock one of them down.',
    },
    magic: {
      id: 'magic', name: 'THE MAGICIANS', icon: '🎩', color: '#ff7ad9', keeper: false, play: true, story: 't', need: 5,
      how: 'Both beat somebody with a skill move', text: 'One skill move after the other fills the star meter.', counter: 'Win the ball before the second trick.',
    },
    wall: {
      id: 'wall', name: 'BRICK WALL', icon: '🧱', color: '#ff9d5c', keeper: true, play: true, story: 'd', need: 6,
      how: 'Saves at the back, tackles in front', text: 'A won ball in front readies the keeper for the next shot.', counter: 'Take your time: it fades. Specials go through it.',
    },
    force: {
      id: 'force', name: 'THE ENFORCERS', icon: '🥊', color: '#ff5a3c', keeper: false, play: true, story: 'f', need: 3,
      how: 'Win fights side by side', text: 'One wins a fight, the other gets a second wind.', counter: 'Do not swing back. The winner still gets a card.',
    },
    friends: {
      id: 'friends', name: 'CHILDHOOD FRIENDS', icon: '📸', color: '#6dfc9a', keeper: null, play: false, story: null, need: 0,
      how: 'Your captain and somebody from the first chapter', text: 'When one makes a goal for the other, the whole street gets the picture.', counter: '',
    },
  };
  C.SLOTS = 2; // duos that play in one crew at once, nobody in two of them

  // ---- to be written: docs/legends/chemistry.md, The contract
  C.fresh = () => ({ v: 1, last: '', lead: null, you: {}, them: {} });
  C.read = (raw) => raw || C.fresh();
})();
