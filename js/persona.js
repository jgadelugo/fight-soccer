'use strict';
// Fight Soccer — Rookie careers: how everybody talks and moves. The 22 stars each have
// a voice of their own, a captain has one of six (or none). Words and pose names only:
// the pictures are js/personaart.js. docs/legends/wave-3b-interface.md
//   Persona.of(look)                  → { id, voice, name, text, style, sign, cel }
//   Persona.cue(look, moment, seed, o) → { line, pose, style } or null
(function () {
  const FS = window.FS;
  const P = (FS.Persona = {});
  const has = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

  P.MOMENTS = ['join', 'hello', 'goal', 'special', 'assist', 'save', 'stop', 'fight', 'former', 'champ', 'legend', 'promo', 'power', 'title', 'star', 'passed'];
  P.STYLES = ['bouncy', 'snappy', 'smooth', 'calm', 'wild'];
  P.MAX = 40; // letters that fit a bubble

  // In a list of lines: "|" between lines, "~" before what is said when {to} or {foe} is
  // not known, and a "*" in front: that list begins with its first line.

  // ---------------------------------------------------------------- the six captain voices
  const VOICE = {
    showman: {
      name: 'SHOWMAN', icon: '🎤', text: 'Plays to the crowd', style: 'bouncy', sign: 'bow', cel: 'wide', sample: 'Did everybody see that?',
      lines: {
        join: 'Your star act has arrived!|Get your tickets. I am here!',
        hello: 'Good evening, everybody!|Is this crowd ready?',
        goal: 'Did everybody see that?|Louder! I cannot hear you!|That one was for the back row!',
        special: 'And now, my big finish!|You will tell your friends about that!',
        assist: 'I set the stage, {to}!~I set the stage!|A lovely part for {to}!~A lovely pass, if I say so!',
        save: 'What a catch! What a show!|Applause, please!',
        stop: 'Sorry, this stage is taken!|No encore for you!',
        fight: 'And the crowd goes wild!|That was only the warm up!',
        former: 'Miss my show, {foe}?~Did you miss my show?|Front row seats for an old friend!',
        champ: 'The cup loves the spotlight!|Take a bow, everybody!',
        legend: 'A brand new act. The best one!|This move is going on a poster!',
        promo: 'My name in bigger lights!|A bigger stage for me!',
        power: 'It works! Encore! Encore!|I told you it would be good!',
        title: 'A nickname for the posters!|Say it again, louder!',
        star: 'Thank you! Thank you all!|Best show in town today!',
        passed: 'You missed the best ticket in town!|Should have picked me!',
      },
    },
    joker: {
      name: 'JOKER', icon: '🤪', text: 'Always gets a laugh', style: 'wild', sign: 'shrug', cel: 'dance', sample: 'I meant to do that. Probably.',
      lines: {
        join: 'I brought snacks. And me!|Is this the dance team?',
        hello: 'Who left this ball here?|Boots on the right feet? Checked!',
        goal: 'I meant to do that. Probably.|Even my grandma would cheer that!|The net started it!',
        special: 'Ta da! Please do not ask how.|My secret move: luck!',
        assist: 'Here, {to}, hold my ball!~Special delivery!|I only pass to people with nice hair.',
        save: 'Got it! Now what do I do with it?|The ball hugged me first!',
        stop: 'Excuse me, I will borrow that!|Lost something? I found it!',
        fight: 'I won! My knees are surprised!|That was my serious face!',
        former: 'You still owe me a sock, {foe}!~Somebody here owes me a sock!|Wrong team! The fun one is here!',
        champ: 'Can we keep it in my bedroom?|The cup fits me like a hat!',
        legend: 'My new move has its own fan club!|So good I scared myself!',
        promo: 'Promoted! Do I get a bigger hat?|Level up! My mum will be shocked!',
        power: 'It worked?! I mean, of course!|Nobody tell them it was luck!',
        title: 'I wanted Captain Banana. Fine!|New name, same silly me!',
        star: 'Me? Best? Check the maths!|I am framing this one!',
        passed: 'You picked the other card? Ouch!|I even practised my hello for you!',
      },
    },
    warrior: {
      name: 'WARRIOR', icon: '🥊', text: 'Pumps a fist', style: 'snappy', sign: 'pump', cel: 'roar', sample: 'Every ball is ours!',
      lines: {
        join: 'Ready to fight for this shirt!|Point me at the ball!',
        hello: 'We play until the whistle!|Heads up. Here we go!',
        goal: 'YES! Every ball is ours!|That is what hard work does!|Come on! One more!',
        special: 'All my strength in one!|Stand back! It worked!',
        assist: 'Go on, {to}! Finish it!~Go on! Finish it!|I fought for it. You scored it!',
        save: 'Not past me!|I will stop all of them!',
        stop: 'That ball belongs to us!|You shall not pass!',
        fight: 'Still standing!|Never give up!',
        former: 'No easy games, {foe}!~No easy games, old friend!|Friends after. Not now!',
        champ: 'We earned every bit of it!|Champions! Fists up!',
        legend: 'Hard work made this move!|I trained for this every day!',
        promo: 'Stronger than yesterday!|A new rank. Back to training!',
        power: 'It works! Again!|All that practice paid off!',
        title: 'I earned that name!|I will wear it with pride!',
        star: 'I gave it everything!|This one is for the crew!',
        passed: 'I fight for my new crew!|You will remember me now!',
      },
    },
    iceman: {
      name: 'ICE MAN', icon: '🧊', text: 'Says very little', style: 'calm', sign: 'nod', cel: 'one', sample: 'As planned.',
      lines: {
        join: 'Hello.|I will do my job.',
        hello: 'Ready.|Stay calm.',
        goal: 'As planned.|Good.|One.',
        special: 'Timing.|Nice and cool.',
        assist: 'Yours, {to}.~Yours.|You were free.',
        save: 'No.|Easy.',
        stop: 'Not today.|Mine.',
        fight: 'Rest a bit.|Done.',
        former: 'Hello, {foe}.~Hello again.|Nothing personal.',
        champ: 'Very good.|We did it.',
        legend: 'Worth the wait.|It is ready.',
        promo: 'Next one.|Good progress.',
        power: 'It works.|As I practised.',
        title: 'Nice name.|I will keep it.',
        star: 'Team did well.|Thanks.',
        passed: 'No hard feelings.|I was ready.',
      },
    },
    captain: {
      name: 'CAPTAIN', icon: '🤝', text: 'Credits team-mates', style: 'smooth', sign: 'point', cel: 'clap', sample: 'Great work, team! That is ours.',
      lines: {
        join: 'Happy to help this team!|Tell me what the crew needs.',
        hello: 'Together today, everybody!|Look after each other out there!',
        goal: 'That goal belongs to all of us!|Great work, team!|I only finished it off!',
        special: 'You made room for me. Thank you!|We practised that together!',
        assist: 'Lovely finish, {to}!~Lovely finish!|I knew {to} would be ready!~I knew you would be ready!',
        save: 'Good cover, everybody!|I have got your backs!',
        stop: 'Well pressed, team!|We win it together!',
        fight: 'Everybody all right? Play on!|For the crew!',
        former: 'Good to see you, {foe}!~Good to see an old friend!|You taught me plenty!',
        champ: 'Lift it together!|Every one of you won this!',
        legend: 'I learned this from all of you!|This move is for my crew!',
        promo: 'You all helped me get here!|I will pass it on!',
        power: 'It worked! Great running, all!|I couldn’t do it without you!',
        title: 'I share that name with the team!|Thanks for backing me!',
        star: 'The whole team was the best!|Somebody hold this with me!',
        passed: 'Good game! You have a fine crew.|I found a great team too!',
      },
    },
    hothead: {
      name: 'HOTHEAD', icon: '🌶️', text: 'Lets it all out', style: 'snappy', sign: 'stomp', cel: 'shake', sample: 'FINALLY! In it goes!',
      lines: {
        join: 'Finally! Where is the ball?|No more waiting. Play!',
        hello: 'Why are we not playing yet?|Blow the whistle already!',
        goal: 'FINALLY! In it goes!|YES YES YES!|Count it! Count it!',
        special: 'BOOM! I love that one!|Did you feel that?!',
        assist: 'Take it, {to}! GO!~Take it! GO!|Don’t you dare miss! YES!',
        save: 'Stop shooting at me! Ha!|NO way was that going in!',
        stop: 'Oi! Hands off our ball!|I wanted that more than you!',
        fight: 'Phew! I feel better now!|You started it!',
        former: 'Oh, look who it is! {foe}!~Oh, look who it is!|I am still cross about lunch!',
        champ: 'WE DID IT! I might cry!|Champions! Nobody touch my cup!',
        legend: 'Look out! New move!|I have been waiting for this!',
        promo: 'About time!|Higher! Give me the next one!',
        power: 'IT WORKS! I am so happy!|See? SEE?!',
        title: 'That is MY name now!|Print it big!',
        star: 'Best on the pitch! Obviously!|Told you so!',
        passed: 'You did not pick me?! Watch this!|Hmph! Your loss!',
      },
    },
  };
  // Somebody who has not been given a personality.
  const NEUTRAL = {
    name: 'NEUTRAL', icon: '🙂', text: 'Plain and friendly', style: 'smooth', sign: 'thumb', cel: 'cheer', sample: 'Good game, everybody!',
    lines: {
      join: 'Happy to be here!|Ready to play!',
      hello: 'Good luck, everybody!|Let’s play!',
      goal: 'Goal! What a feeling!|That went in nicely!',
      special: 'That one worked!|What a move!',
      assist: 'Nice finish, {to}!~Nice finish!|Good run, {to}!~Good run!',
      save: 'Got it!|Safe hands!',
      stop: 'I’ll take that!|Our ball!',
      fight: 'All done. Play on!|Phew!',
      former: 'Hi again, {foe}!~Hi again!|Long time no see!',
      champ: 'We are the champions!|What a day!',
      legend: 'A legendary move for me!|I can’t wait to try it!',
      promo: 'I’m getting better!|A new rank!',
      power: 'It works!|Did you see that?',
      title: 'I like that nickname!|That’s me!',
      star: 'Thanks, everybody!|What a match!',
      passed: 'Good game!|I found another team!',
    },
  };
  const BY = ['showman', 'joker', 'warrior', 'iceman', 'captain', 'hothead'];
  const card = (id, v) => ({ id, name: v.name, icon: v.icon, text: v.text, style: v.style, sign: v.sign, cel: v.cel, sample: v.sample });
  P.VOICES = BY.map((id) => card(id, VOICE[id]));
  P.NEUTRAL = card(null, NEUTRAL);

  // ---------------------------------------------------------------- the 22 stars
  // voice: whose temper is closest, for what they have no line of their own for.
  const STAR = {
    arana: {
      voice: 'iceman', style: 'calm', sign: 'spider', cel: 'salute',
      lines: {
        join: 'My web covers the whole goal.|Eight arms, all yours.',
        hello: 'Shoot. I will wait.|The web is up.',
        goal: 'Even spiders score.|I came a long way for that.',
        special: 'Caught in my web.|Eight arms. One ball.',
        assist: 'I spun that one for {to}.~I spun that one for you.|Down the thread to you, {to}.~Down the thread to you.',
        save: 'Stuck in the web.|I saw it before you kicked it.|Nothing gets past this spider.',
        stop: 'You walked into my web.|This corner is mine.',
        fight: 'Never poke a spider.|Back to my web.',
        former: 'I know where you shoot, {foe}.~I know where you shoot.|Old friend. Same old shot.',
        champ: 'The cup is caught.|The biggest thing in my web.',
        legend: 'A new web. A giant one.|This one took me all winter.',
        promo: 'The web grows.|One thread higher.',
        power: 'The thread held.|Just as I spun it.',
        title: 'A good name for a spider.|I will stitch it on my cap.',
        star: 'Quiet night in the web.|I only did my job.',
        passed: 'You left a spider outside.|My web found another goal.',
      },
    },
    loco: {
      voice: 'joker', style: 'wild', sign: 'tap', cel: 'scorpion',
      lines: {
        join: 'Keeper? I prefer everywhere!|Your craziest signing is here!',
        hello: 'I may go for a little walk today.|Hello, goal. Do not move.',
        goal: 'A keeper scored! Who is minding me?|I got bored back there!',
        special: 'Scorpion says hello!|Heels are for more than walking!',
        assist: 'Upfield post for {to}!~Upfield post for you!|Keeper to {to}. Easy!~Keeper to attack. Easy!',
        save: 'With my heel! Why not?|Too easy. Shoot harder!|I almost used my nose!',
        stop: 'The keeper is out! Surprise!|I do tackles too!',
        fight: 'My moustache never loses!|Crazy beats strong!',
        former: 'Still shooting there, {foe}?~Still shooting there?|I miss you! My gloves do not.',
        champ: 'I will keep goals IN the cup!|Loco champions!',
        legend: 'The circus is in town!|I practised this on the roof!',
        promo: 'Even crazier now!|More level, more loco!',
        power: '*It actually worked!|The cage and I are a team!',
        title: 'A new name! I had too few!|Call me that all day!',
        star: 'The keeper is the star! Ha!|I only left the goal twice!',
        passed: 'No Loco? How boring for you!|I found a new goal to leave!',
      },
    },
    dibu: {
      voice: 'joker', style: 'bouncy', sign: 'dance', cel: 'wide',
      lines: {
        join: 'Bring me your penalties!|I dance. I save. I join!',
        hello: 'Take your time. I have all day.|Which corner? Are you sure?',
        goal: 'Now I dance at the other end!|Did your keeper blink?',
        special: 'Look at me! Not at the ball!|Wrong way! Ha ha!',
        assist: 'Dance your way in, {to}!~Dance your way in!|I threw it. You grew it!',
        save: 'I saw you thinking!|Nice try. Want another go?|My dance did that!',
        stop: 'Looking for this?|Confused? Good!',
        fight: 'I won and I did not even dance!|Now I dance!',
        former: 'I know your tricks, {foe}!~I know all your tricks!|You still look left first!',
        champ: 'The biggest dance of my life!|The cup dances with me!',
        legend: 'Two of me dancing! Run!|My finest steps yet!',
        promo: 'Smarter and louder!|New rank, new dance!',
        power: 'They fell for it!|Mind games win again!',
        title: 'I shall dance to that name!|Say it before you shoot!',
        star: 'Told you I would be busy!|My gloves want a medal!',
        passed: 'You did not pick me? Think again!|Still thinking about me?',
      },
    },
    capitano: {
      voice: 'captain', style: 'calm', sign: 'wall', cel: 'salute',
      lines: {
        join: 'I will hold the back line.|A wall, reporting for duty.',
        hello: 'Stay close. Cover each other.|Shape first. Then we play.',
        goal: 'For the whole back line!|Defenders can finish too.',
        special: 'The wall does not miss.|Clean tackle. Clean ball.',
        assist: 'I win it, you finish it, {to}.~I win it, you finish it.|Good run, {to}. I saw you.~Good run. I saw you.',
        save: 'Behind you, keeper. Always.|Last one back. That is my job.',
        stop: 'The wall says no.|Not through my line.|Calm. I have it.',
        fight: 'Stand tall. Move on.|A captain holds his ground.',
        former: 'You know this wall, {foe}.~You know this wall.|Good to see you. Not past me.',
        champ: 'A cup for a united team.|We stood together.',
        legend: 'The last wall. The strongest.|No door in this one.',
        promo: 'More to carry. I am ready.|A higher rank, the same job.',
        power: 'The wall held firm.|Just as we drilled it.',
        title: 'I will live up to it.|A name is a promise.',
        star: 'My back line did the work.|Thank the whole team.',
        passed: 'A wall was waiting. You walked by.|I build walls elsewhere now.',
      },
    },
    bala: {
      voice: 'hothead', style: 'snappy', sign: 'rocket', cel: 'pump',
      lines: {
        join: 'Light the fuse!|I brought my cannon boot.',
        hello: 'Keepers, wear two pairs of gloves!|I feel a rocket coming.',
        goal: 'KABOOM!|Did the net survive?|Too fast to see!',
        special: 'Banana! It bends!|It went round the whole street!',
        assist: 'Fired straight to {to}!~Fired straight to you!|A soft pass? For you, yes!',
        save: 'I blocked a rocket with a rocket!|Not while I am here!',
        stop: 'Boom! Gone!|I clear it to the moon!',
        fight: 'Bang! Next!|I have a short fuse!',
        former: 'Duck, {foe}! Ha!~Duck, old friend! Ha!|This rocket is for old times!',
        champ: 'Fireworks for everybody!|A cup! Fill it with confetti!',
        legend: 'My biggest bang yet!|It twists! It turns! It flies!',
        promo: 'More gunpowder!|Bigger boom, coming up!',
        power: 'Bullseye!|It flew just right!',
        title: 'Loud name! I love it!|Shout it from the roofs!',
        star: 'I was on fire today!|A blast from start to end!',
        passed: 'You said no to a cannon?|Hear that boom? That is me!',
      },
    },
    tarzan: {
      voice: 'warrior', style: 'wild', sign: 'roar', cel: 'flex',
      lines: {
        join: 'This is my crew now. All safe!|Tarzán joins the jungle!',
        hello: 'Stay behind me, crew!|The jungle is awake!',
        goal: 'AAAH OOOH! Goal!|The jungle goes wild!|Tree strong! Net weak!',
        special: 'ROOOAR!|Hear that? Run!',
        assist: 'Swing it home, {to}!~Swing it home!|For my friend {to}!~For my friend!',
        save: 'Nothing hurts my keeper!|Tarzán on the line!',
        stop: '*Nobody touches my crew!|This path is closed!|Back to your own jungle!',
        fight: 'I said be gentle. You did not!|Big tree does not fall!',
        former: 'You left my jungle, {foe}!~You left my jungle!|I still save you a banana!',
        champ: 'Kings of every jungle!|My crew! Champions!',
        legend: 'King of the jungle!|The whole forest heard that!',
        promo: 'Taller tree! Bigger roar!|I grow like the jungle!',
        power: 'The jungle answered!|Strong call! It works!',
        title: 'Good jungle name!|I roar it proudly!',
        star: 'All for my crew!|Tarzán did well? Good!',
        passed: 'I guard another crew now.|The jungle remembers!',
      },
    },
    oscar: {
      voice: 'joker', style: 'bouncy', sign: 'sheepish', cel: 'flex',
      lines: {
        join: 'Is there room for me? All of me?|I will try not to break anything.',
        hello: 'I ran here. The long way!|Mind your toes, everybody!',
        goal: 'I ran all the way for that!|A defender scored! My hair too!',
        special: '*Sorry! I forget how big I get.|Oops. Was that your side?',
        assist: 'Ran it down for you, {to}!~Ran it down for you!|A tiny pass from a big friend!',
        save: 'My hair headed it clear!|Phew! I was just passing.',
        stop: 'Oh! Did I bump you? Sorry!|I will just borrow this.',
        fight: 'You okay down there?|I only leaned a little!',
        former: 'Hi {foe}! I still like you!~Hi! I still like you!|Do not worry, I will be careful!',
        champ: 'Group hug! A gentle one!|I want to carry everybody!',
        legend: 'Hot! Big! Sorry in advance!|I grew a volcano!',
        promo: 'Do I get bigger boots?|I grew again! Not on purpose!',
        power: '*Sorry! I forget how big I get.|It worked! Nobody is flat? Good!',
        title: 'Is that really for me? Aww!|I will try to fit in it.',
        star: 'Me? I mostly just ran about!|Thank you! Sorry about the fence.',
        passed: 'No room for me? I understand.|I found a bigger shirt anyway!',
      },
    },
    juancho: {
      voice: 'showman', style: 'smooth', sign: 'boo', cel: 'shush',
      lines: {
        join: 'Sleep well. I am on your side now.|Somebody called for a fright?',
        hello: 'Keeper, did you hear a noise?|It is getting dark already.',
        goal: 'Boo! Goal!|The keeper saw a ghost!|Shhh. Let them shiver.',
        special: 'Sweet dreams, keeper!|BOO!',
        assist: 'A spooky gift for {to}.~A spooky gift for you.|I scared them. You score.',
        save: 'Even the ball was afraid of me.|Not past the night watch.',
        stop: 'Behind you! Too late!|The shadows took your ball.',
        fight: 'Did I frighten you?|Lights out for a moment.',
        former: 'Did you miss my face, {foe}?~Did you miss my face?|I know what scares you!',
        champ: 'A dream come true. A good one!|The cup glows at midnight.',
        legend: 'Midnight has come.|Turn off the lights!',
        promo: 'Scarier by the day.|A darker shade of me.',
        power: 'Frightfully good!|It gave me chills too!',
        title: 'Whisper it when it is dark.|What a haunting name!',
        star: 'A night to remember!|Nobody screamed louder than me!',
        passed: 'I will haunt your team list!|Boo! Remember me?',
      },
    },
    caroloca: {
      voice: 'hothead', style: 'snappy', sign: 'rev', cel: 'plane',
      lines: {
        join: 'Keep up if you can!|I am already warmed up!',
        hello: 'Go go go! Why are we waiting?|I did ten laps already!',
        goal: 'Too quick for you!|Did you blink? Goal!|Zoom zoom zoom!',
        special: 'Everybody is so slow today!|Catch me! You can’t!',
        assist: 'Express delivery, {to}!~Express delivery!|Hurry, {to}! You did it!~Hurry! Oh, you did it!',
        save: 'Got back first. As usual!|Saved it before you saw me!',
        stop: 'Too slow! Mine now!|I was there ages ago!',
        fight: 'Quick hands too!|No time to argue!',
        former: 'Still slow, {foe}? Kidding!~Still slow? Kidding!|Race you, old friend!',
        champ: 'Victory lap! Ten of them!|First place, where I belong!',
        legend: 'Faster than the clock!|I found a shortcut in time!',
        promo: 'A new gear!|Speeding up the ranks!',
        power: 'Fast AND it works!|That was quick practice!',
        title: 'Say it fast!|New name, same speed!',
        star: 'I ran the whole show!|Not even tired!',
        passed: 'You were too slow to pick me!|Missed me? I was too fast!',
      },
    },
    rei: {
      voice: 'showman', style: 'smooth', sign: 'crown', cel: 'wide',
      lines: {
        join: 'Your king has arrived.|A crown for this crew!',
        hello: 'Bow if you like. Or just play.|The royal boots are on.',
        goal: 'A royal goal!|Long live the bicycle kick!|Fit for a king!',
        special: 'Kneel before that kick!|Flames for the royal court!',
        assist: 'A royal gift for {to}.~A royal gift for you.|The king can share, {to}.~The king can share.',
        save: 'The royal goal is closed.|Not in my kingdom!',
        stop: 'I shall take that, thank you.|By order of the king!',
        fight: 'Mind the crown!|The king stands.',
        former: 'You left my court, {foe}?~You left my court?|I still have your seat, friend.',
        champ: 'The throne is ours!|A kingdom and a cup!',
        legend: 'The sun itself bows today.|A kick for the history books!',
        promo: 'Another jewel for the crown.|Higher up the royal stairs.',
        power: 'Splendid. Simply splendid.|The royal practice paid off.',
        title: 'A fine royal name.|Carve it on the throne.',
        star: 'The king had a good day.|I share my crown with the team.',
        passed: 'You turned down a king?|I rule another street now.',
      },
    },
    diez: {
      voice: 'hothead', style: 'bouncy', sign: 'one', cel: 'kneeslide',
      lines: {
        join: 'Give me the ball and some faith.|Number ten is in the house!',
        hello: 'My left foot says hello.|Play with heart today!',
        goal: 'With all my heart!|That one came from the street!|Kiss the sky!',
        special: 'What hand? I see no hand!|Heavenly, was it not?',
        assist: 'A present from my left foot!|Take it, {to}, with love!~Take it, with love!',
        save: 'I defend what I love!|Not in my back yard!',
        stop: 'The ball wants to stay with me!|Hey! That was mine first!',
        fight: 'Small fight, big heart!|Never push an artist!',
        former: 'My heart remembers you, {foe}.~My heart remembers you.|You should have stayed with me!',
        champ: 'The street is singing!|I will sleep with the cup!',
        legend: 'A touch from the clouds!|They will paint this one!',
        promo: 'The whole street is proud!|Higher and higher!',
        power: 'Ha! The ref saw nothing!|Magic from my old street!',
        title: 'I take it with all my heart!|Sing that name!',
        star: 'I played like a kid again!|What a beautiful day!',
        passed: 'You broke my heart. Look now!|I found people who sing for me!',
      },
    },
    pulga: {
      voice: 'captain', style: 'calm', sign: 'sky', cel: 'point',
      lines: {
        join: 'I just want to play. Thank you.|Small boots, happy to help.',
        hello: 'Let’s enjoy it.|Just give me a touch.',
        goal: 'The ball did most of it.|I kept it close.|Good run by everyone.',
        special: 'Past one, past two, and in!|Little steps work.',
        assist: 'You ran so well, {to}.~You ran so well.|I saw you, {to}. Easy.~I saw you. Easy.',
        save: 'Little ones can help too.|I came back for you.',
        stop: 'May I? Thank you.|Quietly does it.',
        fight: 'I did not want that.|Back to the ball, please.',
        former: 'Nice to see you, {foe}.~Nice to see you.|I miss our quick passes.',
        champ: 'This is for my family.|Everybody together. Lovely.',
        legend: 'Like fireflies at night.|I dreamed about this move.',
        promo: 'Small steps.|Still learning.',
        power: 'It felt right.|The ball stayed close.',
        title: 'That is kind. Thank you.|I will try to earn it again.',
        star: 'My team made it easy.|I had fun today.',
        passed: 'No problem. Good luck!|I am happy where I am.',
      },
    },
    bicho: {
      voice: 'warrior', style: 'snappy', sign: 'flex', cel: 'hero',
      lines: {
        join: 'The highest jumper is here!|I train before breakfast.',
        hello: 'Put it in the air for me!|Watch me jump today!',
        goal: 'SIUUUPER!|Higher than everybody!|Practice beats luck!',
        special: 'Head in the clouds!|Did you see that jump?',
        assist: 'On your head, {to}!~On your head!|Even I pass sometimes, {to}!~Even I pass sometimes!',
        save: 'I can jump back there too!|Cleared from the sky!',
        stop: 'I won it in the air!|Too high for you!',
        fight: 'Look at these arms!|I do push ups for this!',
        former: 'Jump with me, {foe}!~Jump with me, if you can!|You never could reach, friend!',
        champ: 'Champions again and again!|The cup, up high!',
        legend: 'Straight from orbit!|Call the space station!',
        promo: 'The next level! Of course!|I keep climbing!',
        power: 'Perfect. Like I practised.|Every single time!',
        title: 'I deserve that one!|Put it under my name!',
        star: 'Best today. Again tomorrow!|I never stop!',
        passed: 'You wanted someone shorter?|Watch what you missed!',
      },
    },
    dinho: {
      voice: 'joker', style: 'bouncy', sign: 'surf', cel: 'samba',
      lines: {
        join: 'Smile! The fun has arrived.|Is there music? There will be!',
        hello: 'Who wants to dance?|Play happy, everybody!',
        goal: 'Big smile, big goal!|I did not even look! Ha!|Dance with me!',
        special: 'Eyes left, ball right!|You all went the wrong way!',
        assist: 'No look, all for {to}!~No look, all for you!|Did you see me see you? No!',
        save: 'I was smiling and it hit me!|Happy feet on the line!',
        stop: 'Thank you for the ball, friend!|Tickle and take!',
        fight: 'Why fight? Fine, I won!|Still smiling!',
        former: '{foe}! Still dancing?~Hey! Still dancing?|I miss our silly tricks!',
        champ: 'Party at my house!|The whole street, dance!',
        legend: 'A carnival in my boots!|So much fun it is silly!',
        promo: 'More tricks to play!|Up we go, dancing!',
        power: 'They never saw it!|That was fun! Again!',
        title: 'Ha! I like how that sounds!|Put it in a song!',
        star: 'Best party of the week!|I just had fun!',
        passed: 'No party for you then!|I took my smile next door.',
      },
    },
    zizou: {
      voice: 'iceman', style: 'calm', sign: 'nod', cel: 'one',
      lines: {
        join: 'Good. Let’s work.|I will keep it simple.',
        hello: 'Quiet. Then play.|One touch at a time.',
        goal: 'Simple.|As it should be.|Voilà.',
        special: 'Head first.|He asked for it.',
        assist: 'There you are, {to}.~There you are.|Soft. For you.',
        save: 'Read it.|No need to shout.',
        stop: 'Turn. Gone.|With respect.',
        fight: 'Do not test me.|Enough.',
        former: '{foe}. We meet again.~We meet again.|You know my turn.',
        champ: 'Magnificent.|A quiet smile. A loud cup.',
        legend: 'Olé.|The bull ring is open.',
        promo: 'Patience.|A little higher.',
        power: 'Clean.|Exactly so.',
        title: 'If you like.|It suits me.',
        star: 'A good game.|Merci.',
        passed: 'As you wish.|Another shirt, same feet.',
      },
    },
    kyky: {
      voice: 'showman', style: 'snappy', sign: 'jet', cel: 'fold',
      lines: {
        join: 'Fastest boots on the street!|I got here before the message!',
        hello: 'Blink and I am gone.|Ready for take off!',
        goal: 'Catch me if you can!|Zoom! Too late!|Arms folded. Job done.',
        special: 'Jet mode!|Passengers, hold on!',
        assist: 'Flew it over to {to}!~Flew it over to you!|I ran, {to}, you scored!~I ran, you scored!',
        save: 'Flew back just in time!|Air patrol clears it!',
        stop: 'Fly past? No, fly away!|Snatched at top speed!',
        fight: 'Quick one!|Gone before you swing!',
        former: 'Remember my back view, {foe}?~Remember my back view?|Old friend, try to keep up!',
        champ: 'Champions of the skies!|World tour with the cup!',
        legend: 'Sound cannot keep up!|BOOM. Did you hear that?',
        promo: 'Higher altitude!|Faster every week!',
        power: 'Smooth flight!|All engines good!',
        title: 'Paint it on my jet!|A name with wings!',
        star: 'A first class day!|Fastest and finest!',
        passed: 'Your loss. I was right there!|I fly for someone else now.',
      },
    },
    rainha: {
      voice: 'captain', style: 'smooth', sign: 'samba', cel: 'kiss',
      lines: {
        join: 'The queen brought the rhythm!|Everybody, let’s samba!',
        hello: 'Feel the beat, team!|Play like music.',
        goal: 'Right over you! So sorry!|Goal on the beat!|With love from the queen!',
        special: 'Is your head spinning?|Round and round you go!',
        assist: 'Dance it in, {to}!~Dance it in!|For {to}, with love!~For you, with love!',
        save: 'Not while the music plays!|I swept it off the floor!',
        stop: 'You missed a step!|My dance floor, my ball.',
        fight: 'Nobody spoils the music!|Graceful, but strong.',
        former: 'Save me a dance, {foe}!~Save me a dance, old friend!|I still know your steps!',
        champ: 'A parade for my whole team!|Queens and kings, we won!',
        legend: 'Here comes the parade!|The drums are for us!',
        promo: 'A new step up!|My crown shines brighter.',
        power: 'Perfect rhythm!|The beat never lies.',
        title: 'What a lovely name. Thank you!|I will dance with it.',
        star: 'My team gave me the music.|What a beautiful dance!',
        passed: 'No ticket to my parade, then?|I dance for another street.',
      },
    },
    becks: {
      voice: 'captain', style: 'smooth', sign: 'point', cel: 'kneeslide',
      lines: {
        join: 'Make a run. I will find you.|Happy to set the table.',
        hello: 'Run and I will pass!|Watch for the curl.',
        goal: 'Bent it just right!|Good build up, everyone!|That one had a nice shape.',
        special: 'Steered it home!|Round and in!',
        assist: '*I knew you’d be there!|What a run, {to}!~What a run!|All I did was pass, {to}!~All I did was pass!',
        save: 'Curled it out of danger!|Back to help, team!',
        stop: 'Thanks, I’ll pass that on.|Ours. Start running!',
        fight: 'Now, where was I?|Not my favourite part.',
        former: 'Still making that run, {foe}?~Still making that run?|I miss finding you, friend.',
        champ: 'Every pass led to this!|Look what we built!',
        legend: 'Round the moon and back!|I trained that for weeks!',
        promo: 'Sharper every match!|Your runs got me here.',
        power: 'Right on the spot!|Just the curve I wanted.',
        title: 'Kind of you, team!|I will keep feeding you passes.',
        star: 'Great runners make me look good.|A lovely day to pass!',
        passed: 'I would have found you.|My passes go elsewhere now.',
      },
    },
    josedelu: {
      voice: 'warrior', style: 'snappy', sign: 'scope', cel: 'pump',
      lines: {
        join: 'Cross it in. I will finish.|Your number nine is ready!',
        hello: 'One touch is all I need.|I am watching the box.',
        goal: 'First time! In!|No second touch needed!|The nine does it again!',
        special: 'One shot, one goal!|Hit it sweet!',
        assist: 'Your turn to finish, {to}!~Your turn to finish!|Nine to {to}. Lovely!~The nine can pass too!',
        save: 'Even strikers head it out!|I came all the way back!',
        stop: 'First to it!|I will have that!',
        fight: 'I lean, you fall.|Still on my feet!',
        former: 'Still crossing well, {foe}?~Still crossing well?|Old friend, watch this finish!',
        champ: 'This one is for the fans!|We never stopped trying!',
        legend: 'Hear the thunder!|The loudest clap of all!',
        promo: 'The work is paying off!|Another step for the nine!',
        power: 'Right off the laces!|Clean as a bell!',
        title: 'A striker needs a good name!|I will score for that name!',
        star: 'Waited and pounced!|Always ready!',
        passed: 'You left a finisher behind!|I score for them now.',
      },
    },
    magic: {
      voice: 'showman', style: 'smooth', sign: 'tiphat', cel: 'wand',
      lines: {
        join: 'Pick a player. Any player!|Ta da! I appear in your crew!',
        hello: 'Watch closely.|Nothing up my sleeves.',
        goal: 'Now you see it, now it’s in!|Abracadabra, goal!|Was that your card?',
        special: '*A magician never explains.|Hocus pocus!',
        assist: 'I made {to} appear!~I made room appear!|A rabbit for you, {to}!~A rabbit from my hat!',
        save: 'I made the shot vanish!|The ball went up my sleeve!',
        stop: 'And the ball disappears!|Is this your ball?',
        fight: 'Did not see that coming?|Vanish!',
        former: 'I still have your card, {foe}.~I still have your card.|Recognise this trick, friend?',
        champ: 'I pulled a cup from my hat!|The greatest trick of all!',
        legend: 'For my grand finale!|Curtains up! Fireworks too!',
        promo: 'A new trick up my sleeve.|The hat grows taller.',
        power: '*A magician never explains.|Exactly as rehearsed!',
        title: 'A fine stage name!|Print it on my hat.',
        star: 'Thank you, you are too kind!|What a show! Hats off!',
        passed: 'You did not pick my card!|I vanished from your pack!',
      },
    },
    chipi: {
      voice: 'joker', style: 'bouncy', sign: 'bow', cel: 'dance',
      lines: {
        join: 'One of me signed. Or all three!|Surprise! Which me did you get?',
        hello: 'Count us carefully!|Hi! Hi! Hi!',
        goal: 'Was that me? I think so!|Me, myself and goal!|Which one of us scored?',
        special: '*Which one of us scored?|All three say thank you!',
        assist: 'One of us passed to {to}!~One of us passed it!|A gift from all of me, {to}!~A gift from all of me!',
        save: 'There were three of me there!|Which one saved it? Me!',
        stop: 'Peekaboo! Mine!|You tackled the wrong me!',
        fight: 'Two against one? Poor you!|The real me did that!',
        former: 'Guess which one is me, {foe}!~Guess which one is me!|We all remember you!',
        champ: 'We need three medals!|Triple champions! Sort of!',
        legend: 'A whole galaxy of me!|So many Chipis!',
        promo: 'Three times as good now!|We all went up a level!',
        power: 'You picked the wrong one!|It fooled even me!',
        title: 'Which of us gets that name?|We love it. All of us!',
        star: 'We all did our best!|Share the star by three!',
        passed: 'You missed out on three of me!|We found a new home!',
      },
    },
    migue: {
      voice: 'warrior', style: 'wild', sign: 'bolt', cel: 'kneeslide',
      lines: {
        join: 'Lucky twenty one is here!|Feel that? Sparks in the air!',
        hello: 'Storm warning!|My boots are buzzing.',
        goal: 'Lightning strikes!|Lucky twenty one!|What a zap!',
        special: 'TRUENO!|Thunder on the street!',
        assist: 'Charged it up for {to}!~Charged it up for you!|A spark to {to}. Boom!~A spark, then boom!',
        save: 'Grounded that one!|The storm blocks it!',
        stop: 'Zapped it off you!|Static shock!',
        fight: 'Shocking, I know!|Do not touch the wire!',
        former: 'Still scared of thunder, {foe}?~Still scared of thunder?|Old friend, feel the storm!',
        champ: 'The whole sky is cheering!|Lightning found the cup!',
        legend: 'The big storm cloud is mine!|Twenty one times louder!',
        promo: 'Voltage up!|More power in the boots!',
        power: 'Full charge!|It crackled just right!',
        title: 'Electric name!|Light it up in big letters!',
        star: 'Charged from start to end!|Twenty one out of twenty one!',
        passed: 'You passed on the lightning!|My storm moved next door.',
      },
    },
  };

  // ---------------------------------------------------------------- what one move makes him say
  const MOVE = {
    'becks.corner': { assist: '*I knew you’d be there!|Round the corner, just for you!' },
    'becks.bend': { assist: '*I knew you’d be there!|Bent it right to you!', goal: '*Steered it in!|I had the remote control!' },
    'becks.backspin': { assist: '*I knew you’d be there!|Stopped right on your toes!' },
    'loco.pinball': {
      save: '*Good pass, wall!|The wall plays for us!', stop: '*Good pass, wall!|Bounce it back to me!',
      special: '*Good pass, wall!|Pinball wizard!', assist: '*Good pass, wall!|Off the cage and yours!',
      power: '*Good pass, wall!|The cage and I are a team!',
    },
    'chipi.triple': { goal: '*Which one of us scored?|All three say thank you!', special: '*Which one of us scored?|All three say thank you!' },
    'oscar.zilla': {
      special: '*Sorry! I forget how big I get.|Oops. Was that your side?', stop: '*Sorry! I forget how big I get.|Did I step on you? Oh dear!',
      goal: '*Sorry! I forget how big I get.|The goal looked so small!', power: '*Sorry! I forget how big I get.|Nobody is flat? Good!',
    },
    'oscar.inferno': { special: '*Sorry! I forget how big I get.|Too hot? So sorry!' },
    'magic.magic': { special: '*A magician never explains.|Hocus pocus!', goal: '*A magician never explains.|Abracadabra, goal!', power: '*A magician never explains.|Exactly as rehearsed!' },
    'magic.finale': { special: '*A magician never explains.|That was the finale!' },
  };

  // ---------------------------------------------------------------- who
  const isStar = (look) => !!look && !look.legend && has(STAR, look.id);
  const voiceOf = (look) => (look && look.legend && look.show && has(VOICE, look.show.voice) ? look.show.voice : null);

  P.of = function (look) {
    if (isStar(look)) {
      const q = STAR[look.id];
      const v = VOICE[q.voice];
      return { id: look.id, voice: q.voice, name: v.name, text: v.text, style: q.style, sign: q.sign, cel: q.cel };
    }
    const id = voiceOf(look);
    const v = id ? VOICE[id] : NEUTRAL;
    const show = (look && look.legend && look.show) || {};
    const cel = has(VOICE, show.cel) ? VOICE[show.cel].cel : v.cel;
    return { id: id || 'neutral', voice: id, name: v.name, text: v.text, style: v.style, sign: v.sign, cel };
  };

  // ---------------------------------------------------------------- what is said
  const made = {};
  function parse(s) {
    if (!has(made, s)) {
      const lead = s[0] === '*';
      made[s] = { lead, list: (lead ? s.slice(1) : s).split('|').map((q) => q.split('~')) };
    }
    return made[s];
  }
  // The list somebody speaks from. move: true when it is one of his moves that says it.
  P.pool = function (look, moment, move) {
    const me = P.of(look);
    const star = isStar(look) ? STAR[look.id] : null;
    if (star && has(MOVE, move) && move.indexOf(look.id + '.') === 0 && has(MOVE[move], moment)) return Object.assign({ move: true }, parse(MOVE[move][moment]));
    if (star && has(star.lines, moment)) return parse(star.lines[moment]);
    const v = me.voice ? VOICE[me.voice] : NEUTRAL;
    return has(v.lines, moment) ? parse(v.lines[moment]) : null;
  };
  P.MOVES = Object.keys(MOVE);

  const word = (v) => (typeof v === 'string' && v.trim() ? v.trim() : '');
  // One line with its names put in, or what it says without them.
  function fill(q, o) {
    let bare = false;
    const s = q[0].replace(/\{(to|foe)\}/g, (all, k) => {
      const v = word(o[k]);
      if (!v) bare = true;
      return v;
    });
    return q.length > 1 && (bare || s.length > P.MAX) ? q[1] : s;
  }
  // A sum over text: the same words, the same number. No dice.
  function sum(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d) >>> 0;
    return (h ^ (h >>> 13)) >>> 0;
  }

  // What has been said on this page: the answer to each request, everybody's last line, and
  // which lists they have already begun.
  const KEPT = 600;
  const answers = new Map();
  const last = new Map();
  const begun = new Set();

  const PARTY = ['goal', 'champ', 'legend', 'title', 'star']; // said while celebrating

  P.cue = function (look, moment, seed, o) {
    if (!look || !P.MOMENTS.includes(moment)) return null;
    o = o || {};
    const me = P.of(look);
    // Who is speaking: a star by his id, a captain by what his design says.
    const who = isStar(look) ? look.id : 'captain:' + me.id + ':' + (look.n || '') + ':' + (look.num || '');
    const move = word(o.move) || word(o.id);
    const q = P.pool(look, moment, move);
    if (!q) return null;
    const ask = [who, me.cel, moment, seed, o.id, o.move, o.to, o.foe].join('§');
    if (!answers.has(ask)) {
      const n = q.list.length;
      const list = who + ':' + moment + ':' + (q.move ? move : '');
      // Some lists start with their best line, the first time.
      let i = q.lead && !begun.has(list) ? 0 : sum(who + ':' + moment + ':' + seed) % n;
      let line = fill(q.list[i], o);
      for (let k = 1; k < n && line === last.get(who); k++) line = fill(q.list[(i = (i + 1) % n)], o);
      begun.add(list);
      last.set(who, line);
      if (answers.size >= KEPT) answers.delete(answers.keys().next().value);
      // A move of his own is always shown with his own gesture.
      answers.set(ask, { line, pose: !q.move && PARTY.includes(moment) ? me.cel : me.sign, style: me.style });
    }
    return Object.assign({}, answers.get(ask));
  };
})();
