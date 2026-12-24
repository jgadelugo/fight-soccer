'use strict';
// Fight Soccer — words we do not put on other people's screens: slurs, sexual
// words and strong swearing in English and Spanish, and the names of real famous
// people. FS.Words.bad(text) is true for any of those. A filter like this cannot
// catch everything; it is here to stop the easy tries without scolding anyone for
// an ordinary word.
(function () {
  const FS = (window.FS = window.FS || {});
  const W = (FS.Words = {});

  // The lists are stored rotated by 13 letters so this file is not a page of
  // swear words to whoever opens it.
  const un = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
  const WHOLE = un('nff nffrf nefr phz phzf gvg gvgf gvggl gvggvrf obbo obbof obbovrf pbpx pbpxf qvpx qvpxf qvpxurnq phag phagf gjng jnax jnaxre cevpx onfgneq ovgpu ovgpurf ovgpul fyhg fyhgf fyhggl juber juberf fxnax chffl chffvrf frkgvat cvff cvffrq cvffvat fuvg fuvgf fuvggl fuvggvat fuvgsnpr fug shx shxf spx spxf shk shd cuhx sipx frk frkb frkl frkhny cravf intvan nany nahf qvyqb ubeal ahqr ahqrf anmv anmvf encr encrq encrf encvat encvfg snt sntf qlxr genaal fcvp puvax tbbx pbba jrgonpx ornare ergneq ergneqrq ergneqnqb ergneqnqn artengn fhqnpn avttre avttref avttn avttnf wvmm frzra obare uragnv kkk fgsh tgsb jgs xlf chgn chgnf chgb chgbf chgvgn chgvyyn chgnmb phyb phybf phyvgb phyreb cbyyn cbyynf cvwn cvwnf iretn iretnf zvreqn zvreqnf zvreqvgn crar grgnf pnoeba pnoeban pnoebarf wbqre wbqvqb wbqvqn pbwbarf pbwba pbwbahqb pnenwb sbyyne sbyynaqb sbyynqn sbyyn znevpn znevpnf mbeen mbeenf pbñb pbñbf pbñnmb znznqn znzba znzban puhcnyn puhcnzryn cnwreb cnwren pntnqn pntne pntba pntban cvatn bwrgr uhriba jrba crybghqb crybghqn obyhqb uqc uc pgz cgz'); // only as a word of its own
  const PART = un('shpx cuhpx zbgures shpp ohyyfuvg qvcfuvg ubefrfuvg fuvgurnq nffubyr nefrubyr snttbg avtyrg cbea znfgheo betnfz oybjwbo unaqwbo evzwbo qhzonff wnpxnff craqrw tvyvcbyy znevpba znevpbarf uvwhrchg uvwbqrchg uvwnchgn uvwbchgn puvatn puvatb pbapungh pbapurfh znznthri znycnevq tbabeern pbzrzvreqn chgnznqer iretnpvba rapnoeba phyvnq phyvnb'); // also inside a longer word
  const PHRASES = un('fba bs n ovgpu,uvwb qr chgn,uvwn qr chgn,uvwb qr creen,uvwn qr creen,pbapun gh znqer,pbapun qr gh znqer,pbapun fh znqer,zr yn fhqn,irgr n yn zvreqn,xvyy lbhefrys,xvyy lbhe frys');

  // Famous footballers and very well-known people. The game's own nicknames
  // (js/data.js, js/stars.js) are made up and must pass.
  const ONE = 'messi leomessi ronaldo cristianoronaldo cr7 neymar mbappe kylian haaland maradona pele zidane beckham ronaldinho yamal bellingham lewandowski modric benzema zlatan ibrahimovic iniesta buffon neuer cruyff puskas rooney dybala griezmann courtois debruyne mourinho guardiola ancelotti pogba rodrygo mbape neimar trump biden obama putin hitler stalin osama epstein beyonce shakira rihanna eminem bieber kanye mrbeast kardashian zuckerberg milei bukele sheinbaum amlo lebron';
  const FULL = 'lionel messi,leo messi,cristiano ronaldo,luis suarez,mo salah,mohamed salah,harry kane,kevin de bruyne,de bruyne,sergio ramos,dibu martinez,emiliano martinez,julian alvarez,james rodriguez,di maria,di stefano,eden hazard,iker casillas,memo ochoa,hugo sanchez,vini jr,vinicius jr,vinicius junior,van dijk,heung min son,son heung min,usain bolt,tom brady,donald trump,elon musk,taylor swift,michael jackson,michael jordan,lebron james,kim jong un,bin laden,pope francis,papa francisco,kamala harris,nicolas maduro,hugo chavez,lula da silva,lopez obrador,xi jinping,queen elizabeth,king charles,justin bieber,bad bunny,bill gates,steve jobs,johnny depp,tom cruise,will smith,dwayne johnson';

  const VOWEL = 'aeiou';
  // A list word as a pattern that also takes stretched spellings. loose: any
  // letter may be repeated. Otherwise a single consonant must stay single or be
  // really stretched, so a double one still makes a different word (pene, penne).
  function pattern(word, loose) {
    return word.replace(/(.)\1*/g, (run, c) => {
      const n = run.length;
      if (n > 1) return c + '{' + n + ',}';
      return loose || VOWEL.includes(c) ? c + '+' : '(?:' + c + '|' + c + '{3,})';
    });
  }
  const all = (list, loose) => list.map((w) => pattern(w, loose)).join('|');
  const names = ONE.split(' ').concat(FULL.split(',').map((n) => n.replace(/ /g, '')));
  const whole = new RegExp('^(?:' + all(WHOLE.split(' '), false) + '|' + all(names, false) + ')$');
  const part = new RegExp(all(PART.split(' '), true));
  const phrase = new RegExp('(?:^| )(?:' + PHRASES.split(',').concat(FULL.split(',')).map((p) => p.split(' ').map((w) => pattern(w, false)).join(' ')).join('|') + ')(?: |$)');

  // Lower case, no accents (ñ stays: it makes a different word).
  W.plain = (s) =>
    String(s)
      .normalize('NFC')
      .toLowerCase()
      .replace(/ñ/g, '\u0001')
      .normalize('NFD')
      .replace(/[\p{M}\u200b-\u200f\ufeff]/gu, '')
      .replace(/\u0001/g, 'ñ');

  // Digits and signs that stand in for letters, only inside something that has
  // letters, so a shirt number stays a number.
  const LOOKS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's' };
  const unlook = (s) => s.replace(/\S+/g, (w) => (/[a-zñ]/.test(w) ? w.replace(/[0134578@$]/g, (c) => LOOKS[c] || c).replace(/([a-zñ])[!|](?=[a-zñ])/g, '$1i') : w));

  function check(text) {
    const tokens = text.replace(/\*/g, '').split(/[^a-zñ0-9]+/).filter(Boolean);
    if (tokens.some((t) => whole.test(t) || part.test(t))) return true;
    if (phrase.test(tokens.join(' '))) return true;
    // Spread out letters: "a b c", or a word cut in two with a very short piece.
    let spelt = '';
    for (let i = 0; i <= tokens.length; i++) {
      if (i < tokens.length && tokens[i].length === 1) spelt += tokens[i];
      else {
        if (spelt.length > 2 && (whole.test(spelt) || part.test(spelt))) return true;
        spelt = '';
      }
    }
    for (let i = 0; i + 1 < tokens.length; i++) {
      const a = tokens[i];
      const b = tokens[i + 1];
      const short = Math.min(a.length, b.length);
      if (short > 2 || a.length + b.length < 4) continue;
      // With one long piece only the strong words count, so "Ana L" stays a name.
      if (part.test(a + b) || (Math.max(a.length, b.length) <= 2 && whole.test(a + b))) return true;
    }
    return false;
  }

  W.bad = function (s) {
    if (typeof s !== 'string' || !s) return false;
    const t = W.plain(s);
    return check(t) || check(unlook(t));
  };
})();
