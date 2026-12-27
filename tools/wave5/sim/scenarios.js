'use strict';
// Wave 5B: what the simulation plays. Only codes the game defines. Both sides are the computer at the
// same difficulty, so swapping sides swaps teams and squads and leaves the difficulty as it is.
// q(FS, seed, sides) -> what the bench's match() takes.

// The bench plays team 0 by a style and team 1 by the match's difficulty.
const STYLE = { beginner: 'beginner', easy: 'easy', normal: 'normal', hard: 'strong' };

// Keeper first. All of them have their special.
const SQUADS = [['dibu', 'bala', 'pulga', 'kyky'], ['loco', 'oscar', 'bicho', 'rainha']];

function make({ teams, squads, venue, difficulty, duration, ending }) {
  return (FS, seed, sides) => {
    const turn = (two) => (sides === 'swapped' ? [two[1], two[0]] : two.slice());
    const options = { venue, difficulty, duration, ending, teams: turn(teams) };
    if (squads) {
      options.squads = turn(squads).map((ids) => ids.map((id) => {
        const i = FS.STARS.findIndex((s) => s.id === id);
        if (i < 0) throw new Error('this build has no star ' + id);
        return i;
      }));
      if (!FS.squadsOk(options.squads)) throw new Error('this build does not take these squads');
    }
    return { seed, you: STYLE[difficulty], foe: difficulty, options };
  };
}

const list = {
  crews: { teams: [0, 1], venue: 'rio', difficulty: 'normal', duration: 90, ending: 'pens' },
  squads: { teams: [2, 3], squads: SQUADS, venue: 'bue', difficulty: 'normal', duration: 90, ending: 'pens' },
  // Short, so it is often level: extra time and then penalties.
  tight: { teams: [4, 5], venue: 'par', difficulty: 'normal', duration: 30, ending: 'extra' },
};

module.exports = Object.fromEntries(Object.entries(list).map(([id, s]) => [id, Object.assign({ q: make(s) }, s)]));
