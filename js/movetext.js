'use strict';
// Fight Soccer — Rookie careers: the words of every move, its evolutions and its
// challenge. Data only, added to js/movelist.js. docs/legends/powers-interface.md
(function () {
  const M = window.FS.MoveList;
  // tip, act, warn, weak, beat, clue
  const WORDS = {
    'becks.bend': ['Shoots, then you steer the ball up or down in the air.', 'With the ball', 'A spinning glow on the ball', 'You must keep steering it', 'Keeper, move late', 'Remote control, but for a football.'],
    'becks.corner': ['Curls a pass around one defender.', 'With the ball', 'A curved line on the ground', 'The receiver stands still a moment', 'Stand next to the receiver', 'Straight lines are for buses.'],
    'becks.backspin': ['Chips a short ball that stops for a runner.', 'With the ball', 'A small high arc', 'A keeper can rush out and grab it', 'Keeper, come out fast', 'It lands and thinks about going back.'],
    'becks.satellite': ['A long windup for a very deep curling strike.', 'With the ball', 'A long windup and a wide arc', 'Slow to start', 'Tackle him during the windup', 'Goes to space, comes back to goal.'],
    'loco.scorpion': ['Now and then he heels a shot away and starts a counter attack.', 'By himself, when a shot comes', 'He turns his back and grins', 'A long rest, and a risky pose', 'Hang back and catch his pass', 'A keeper who saves with the wrong end.'],
    'loco.nap': ['Lies on the shot and hugs it. No rebound at all.', 'By himself, when a shot comes', 'He yawns and curls up', 'He is slow to pass it out', 'Get back while he dozes', 'Pillow, ball, same thing.'],
    'loco.pinball': ['Bangs the clearance off the cage. Anyone can chase it.', 'By himself, when a shot comes', 'He lines up with the side wall', 'The other team can win it too', 'Run to where it will bounce', 'The walls are on his team. Sometimes.'],
    'loco.circus': ['A huge tumbling save that sends the ball high and far.', 'By himself, when a shot comes', 'He cartwheels before the dive', 'A much longer rest after', 'Wait under the high ball', 'Acrobats do not use gloves like this.'],
    'oscar.zilla': ['Huge for 5 seconds. Anyone he touches goes flying. Then dizzy.', 'Any time', 'He roars and grows', 'Dizzy after, and drops the ball', 'Run away until he shrinks', 'Big lizard. Small brain after.'],
    'oscar.drawbridge': ['Grows very wide and plants his feet to block the way.', 'Without the ball', 'He spreads his arms wide', 'He cannot move at all', 'Chip it over him', 'Castle doors, but made of player.'],
    'oscar.freight': ['Lowers his head and charges straight through.', 'Any time', 'Steam puffs and a straight track', 'No turning, and slow to stop', 'Step off the track', 'All aboard. Nobody gets off early.'],
    'oscar.inferno': ['A shorter monster mode that leaves hot lava footsteps.', 'Any time', 'The ground glows orange', 'Needs longer to recover after', 'Do not walk in his footsteps', 'Hot feet. Very hot feet.'],
    'c.basic': ['Your own special move.', 'When your move says', 'Your colour and your shout', 'A small version of your power', 'Keep your distance', 'The one you made yourself.'],
    'c.cross': ['A bending pass that curls round one defender.', 'With the ball', 'A curved line on the ground', 'The receiver stands still a moment', 'Stand next to the receiver', 'Somebody famous for hair does it.'],
    'c.lane': ['Stands guard on a passing lane.', 'Without the ball', 'A bar lights up across the lane', 'Cannot move while guarding', 'Dribble round', 'Woof. No passing.'],
    'c.bank': ['Fires the ball off a marked wall.', 'With the ball', 'A spot lights up on the wall', 'It only bounces once', 'Cover the spot on the wall', 'The wall gets an assist.'],
    'c.leap': ['Jumps to a marked circle.', 'Without the ball', 'A circle appears on the ground', 'Leaves the old spot empty', 'Step out of the circle', 'Boing, all the way over there.'],
    'c.turn': ['Rolls round a close marker with the ball.', 'Close to an opponent', 'One shoulder drops', 'The ball is open behind', 'Keep a second man near', 'Spin like a top past them.'],
    'c.charge': ['Puts the head down and charges straight.', 'Any time', 'A straight track and steam', 'No turning, and slow to stop', 'Step off the track', 'Heavy machines coming through.'],
    'c.dink': ['A late little chip over the keeper.', 'With the ball', 'A short pause on one foot', 'The wait lets a defender close', 'Close in during the pause', 'Tiny kick, big cheek.'],
    'c.spring': ['The next pass received gives a burst of speed.', 'Any time, before a pass', 'A band stretches behind', 'Gone if marked out', 'Mark tightly', 'Pull back and twang.'],
    'c.full': ['Your own special at full strength.', 'When your move says', 'Your colour, very bright', 'Comes with the full price of the power', 'Get out of the way', 'What you made, with nothing held back.'],
  };
  const PARTS = ['tip', 'act', 'warn', 'weak', 'beat', 'clue'];
  for (const id of Object.keys(WORDS)) WORDS[id].forEach((s, i) => (M.get(id)[PARTS[i]] = s));

  // What earns the legendary one: the feat [text, need, by], or else [text, need, what].
  const FEATS = {
    becks: [['Set up a goal with AROUND THE CORNER', 1, 'count'], ['Hit 6 shots on target', 6, 'target']],
    loco: [['Use PINBALL and get the bounced ball for your team', 1, 'count'], ['Make 8 saves', 8, 'saves']],
    oscar: [['Send 2 players flying in one OSCARZILLA', 1, 'count'], ['Win or block the ball 8 times', 8, 'recoveries']],
    captain: [['Use your special, then score or set up a goal fast', 1, 'count'], ['Win or block the ball 8 times', 8, 'recoveries']],
  };
  M.FEATS = {};
  for (const k of Object.keys(FEATS)) {
    const [[text, need, by], [more, much, what]] = FEATS[k];
    M.FEATS[k] = { feat: { text, need, by }, easy: { text: more, need: much, k: what } };
  }

  M.EVO_CLUES = {
    becks: 'Level 5: a little extra whip.',
    loco: 'Level 5: he finds a second way to show off.',
    oscar: 'Level 5: the sequel is bigger.',
  };
})();
