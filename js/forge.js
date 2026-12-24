'use strict';
// Fight Soccer — the power forge: typed words into powers and looks, and two
// powers into a new one. It works on the device with word lists in English and
// Spanish. When FS.Forge.URL points at the small server in forge-server/, that AI
// is asked first and the device is the fallback. Whatever answers, everything goes
// through L.cleanPower, so no words can make a power stronger than the lists allow.
(function () {
  const FS = window.FS;
  const L = FS.Legends;
  const F = (FS.Forge = {});

  F.URL = ''; // the AI server's address, or '' for on the device only
  F.TIMEOUT = 12000; // ms
  F.MAX_TEXT = 120;

  const bad = (s) => !!(FS.Words && FS.Words.bad(s));
  const lower = (s) => (FS.Words ? FS.Words.plain(s) : String(s).toLowerCase());
  // A moño (bun) is not a mono (monkey), so it is swapped before the ñ goes.
  const flat = (s) => lower(s).replace(/moños?/g, 'chongo').replace(/ñ/g, 'n').replace(/['’]/g, '');

  // FNV-1a, so the same words always give the same answer.
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  const at = (list, n) => list[n % list.length];

  // ------------------------------------------------------------- word matching
  // A list is words separated by spaces. 'abc*' is any word starting with abc,
  // 'abc' is that word or its plural, and 'a_b' is two words in a row.
  function matcher(list) {
    const parts = list.split(' ').map((w) => (w.endsWith('*') ? w.slice(0, -1).replace(/_/g, ' ') + '[a-z]*' : w.replace(/_/g, ' ') + '(?:s|es)?'));
    return new RegExp('(?<![a-z])(?:' + parts.join('|') + ')(?![a-z])', 'g');
  }
  const rules = (rows) => rows.map(([key, weight, list]) => ({ key, weight, re: matcher(list) }));
  const count = (re, s) => (s.match(re) || []).length;
  function score(table, s) {
    const out = {};
    for (const r of table) if (count(r.re, s)) out[r.key] = (out[r.key] || 0) + r.weight;
    return out;
  }
  const best = (scores) => Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0] || '';

  const ACT_WORDS = rules([
    ['shot', 3.2, 'shoot* shot kick* strike volley* golazo gol goal score* disparo* dispar* tiro patad* patear pateo remat* chut* canonazo chilena penalty penalti free_kick tiro_libre into_the_net header cabezazo tijera* overhead'],
    ['throw', 4, 'laser* from_the_sky del_cielo army ejercito a_hundred a_thousand a_million cien mil_*'],
    ['throw', 3, 'throw* toss* hurl* launch* fling* chuck* lanz* tiro_mi tira tiran tirar arroj* avient* avent* rain_down drop* spray* squirt* paint* pinto'],
    ['blast', 3, 'explo* boom* blast* burst* bomb nuke* fart* burp* sneez* scream* shout* roar* yell* stomp* cry cries crying breath* clap* slam land lands landing sing sings singing sang whistl* snor* hug hugs hugging says said curse* spell flop* bounce* pedo* eructo* estornud* grit* rugid* rug* bomba* llor* aplaus* canto canta* silb* ronc* escup* abraz* maldicion hechiz* dice'],
    ['blast', 3.6, 'near_me around_me cerca_de_mi all_around hypnoti* hipnoti* dance* dancing baila* bailo mirada stare* glare* under_their under_them a_sus_pies'],
    ['dash', 3, 'run running runs sprint* dash* race* racing zoom* fly flying flies teleport* skate* surf* ride riding rush* charge* dribbl* slide* sliding jump* leap* bike bicycle wheelchair scooter cart car motorcycle moto patinete bici bicicleta carro coche between_their_legs entre_sus_piernas corro corre* correr rapid* veloz velocidad vuelo volar teletransport* patin* esquiv* regate* gambet* desliz* salto salta* spin spinning giro i_spin'],
    ['dash', 1.8, 'fast quick speed lightning turbo nitro invisible'],
    ['grow', 3, 'grow* titan huge_me monster_mode transform* hulk crec* crezco'],
    ['grow', 1.6, 'giant gigant*'],
    ['grow', 4.5, 'turn_into turns_into i_turn become* becoming convierto convierte converti* me_vuelvo me_hago_grande me_hago_gigante transformo as_tall_as tan_alto'],
    ['wave', 4.5, 'whole_team other_team entire_team all_of_them them_all puts_them_all el_otro_equipo todo_el_equipo equipo_rival a_todos_ellos stop_time time_stop* freeze_time slow_time slow_motion camara_lenta tiempo_congelado congelar_el_tiempo paro_el_tiempo detengo_el_tiempo so_does_everyone'],
    ['wave', 2.4, 'everyone everybody every_one todos todo_el_mundo'],
    ['wave', 3.2, 'tsunami wave tornado* hurricane* storm sandstorm blizzard earthquake* quake stampede* flood avalanche rain raining the_floor the_ground the_whole_pitch el_piso el_suelo toda_la_cancha tembl* tiembl* lluvia tormenta terremoto* ola huracan* estampida* avalancha diluvio time tiempo'],
    ['pull', 3.8, 'steal* stole magnet* vacuum* suck* snatch* grab* lasso* lazo rope cuerda rob robs robbing roba* robo quita* quito atrae* atraig* jala* iman imanes aspirador* yoyo comes_back come_to_me comes_to_me to_me to_my_foot a_mi_pie flies_to fetch* reach* take_the_ball takes_the_ball agarr* atrap*'],
    ['pull', 1.5, 'pull*'],
  ]);

  const FX_WORDS = rules([
    ['knock', 3, 'knock* hit hits hitting smash* slam* punch* bonk* flatten* tackle* crush* whack* bowl* trip trips tripping slip slips slipping fall falls falling down bite* scratch* kick_them shake* shaking crash* into_them pulls_their_hair pull_their_hair golpe* pega* aplast* derrib* tumb* caen caer cachetad* punetaz* chanclaz* muerd* aranar aranan arana_a les_arana resbal* choca* tembl* tiembl* elbow codazo*'],
    ['freeze', 3.2, 'freez* frozen froze ice icy snow* statue* stone petrif* paraly* stuck stick sticky glue* gum web asleep sleep* snor* trap trapped stop stops cannot_move cant_move not_move no_move slow_motion congel* hielo helad* nieve estatua* piedra* paraliz* pegad* pegamento chicle dormid* dormir duerm* ronc* quieto* inmovil* atrapad* no_los_deja no_se_mueven camara_lenta'],
    ['dizzy', 3.2, 'dizzy dizzi* stink* stinky smell* apest* peste huele* fart* pedo* laugh* tickle* cosquill* risa reir* mareo marea* mareo_a woozy sick vomit* spin spinning swirl* dazed wobbl* jelly_legs garlic onion sing_so covers_their_ears ajo cebolla aturd* atont*'],
    ['fool', 3.2, 'fool* trick* wrong_way wrong_direction confus* distract* invisible illusion* clone* hypnoti* fake* decoy* disguise* ghost* scare* teleport* bend curve* swerve* between_their_legs engan* confund* distra* hipnoti* disfraz* truco* asust* fantasma* equivocad* efecto entre_sus_piernas'],
    ['push', 3.2, 'push* shove* slap_them slaps_them them_away blow blows blowing blew wind windy away repel* rebot* splash* water sneez* empuj* sopl* viento* lejos agua aparta*'],
  ]);

  // Things people type about. Each nudges the act and effect, and gives the power
  // its picture, colour and name. rank: which one the name is about when there are
  // several (a chancla beats the grandma holding it).
  const C = { yellow: '#ffe94a', orange: '#ff6a1f', red: '#ff4b4b', pink: '#ff7ad9', purple: '#c79bff', blue: '#7fe9ff', green: '#6dfc9a', white: '#ffffff' };
  const T = (rank, icon, color, act, fx, list) => ({ rank, icon, color: C[color], act, fx, re: matcher(list) });
  const THINGS = [
    T(9, '🩴', 'pink', 'throw', 'knock', 'chancla* chanclaz* slipper* flip_flop* flipflop* sandal*'),
    T(9, '👟', 'white', 'throw', 'knock', 'shoe* sneaker* boot zapato* zapatilla* bota'),
    T(9, '🍌', 'yellow', 'throw', 'knock', 'banana* platano*'),
    T(9, '🌮', 'orange', 'throw', 'knock', 'taco burrito nacho*'),
    T(9, '🍕', 'orange', 'throw', 'knock', 'pizza*'),
    T(9, '🥑', 'green', 'throw', 'knock', 'avocado* aguacate* guacamole'),
    T(9, '🎂', 'pink', 'throw', 'knock', 'cake pie pastel torta tarta'),
    T(9, '🧀', 'yellow', 'throw', 'dizzy', 'cheese queso'),
    T(9, '🍝', 'yellow', 'throw', 'freeze', 'spaghetti pasta noodle* espagueti* fideo*'),
    T(9, '🌶️', 'red', 'blast', 'knock', 'chili pepper jalapeno* picante spicy salsa'),
    T(9, '🧦', 'green', 'throw', 'dizzy', 'sock calcetin* media_apestosa medias'),
    T(8, '💩', 'green', 'blast', 'dizzy', 'diaper* panal* poop* caca popo'),
    T(9, '💨', 'green', 'blast', 'dizzy', 'fart* pedo*'),
    T(8, '😤', 'green', 'blast', 'dizzy', 'burp* eructo*'),
    T(8, '🤧', 'blue', 'blast', 'push', 'sneez* estornud*'),
    T(9, '🐝', 'yellow', 'throw', 'dizzy', 'bee wasp abeja* avispa* mosquito* swarm enjambre'),
    T(8, '🐔', 'white', 'grow', 'knock', 'chicken hen rooster pollo gallina gallo'),
    T(8, '🐕', 'orange', 'pull', 'push', 'dog doggy puppy perro* perrito* cachorro*'),
    T(8, '🐈', 'orange', 'throw', 'knock', 'cat kitty kitten gato* gatito*'),
    T(8, '🐉', 'red', 'blast', 'knock', 'dragon*'),
    T(8, '🦖', 'green', 'grow', 'knock', 'dinosaur* dinosaurio* trex t_rex raptor*'),
    T(8, '🦍', 'purple', 'grow', 'knock', 'gorilla gorila monkey mono chango'),
    T(8, '🐘', 'purple', 'wave', 'knock', 'elephant* elefante*'),
    T(8, '🐂', 'red', 'dash', 'knock', 'bull toro rhino* rinoceronte*'),
    T(8, '🦈', 'blue', 'dash', 'knock', 'shark* tiburon*'),
    T(8, '🐻', 'orange', 'grow', 'knock', 'bear oso'),
    T(8, '🐸', 'green', 'dash', 'push', 'frog toad rana sapo'),
    T(8, '🐙', 'pink', 'pull', 'push', 'octopus pulpo*'),
    T(8, '🐢', 'green', 'dash', 'knock', 'turtle tortuga*'),
    T(8, '🕷️', 'white', 'throw', 'freeze', 'spider* web arana* telarana*'),
    T(8, '👻', 'white', 'blast', 'fool', 'ghost* fantasma* zombie* monstruo_fantasma'),
    T(7, '🤖', 'blue', 'grow', 'knock', 'robot* mecha'),
    T(6, '👹', 'purple', 'grow', 'knock', 'monster monstruo*'),
    T(9, '🔫', 'red', 'throw', 'knock', 'laser* rayo_laser'),
    T(9, '🌈', 'pink', 'shot', 'fool', 'rainbow* arcoiris'),
    T(8, '🔥', 'orange', 'shot', 'knock', 'fire flame* lava fuego llama* volcan* volcano*'),
    T(7, '🧊', 'blue', 'throw', 'freeze', 'ice snowball* snow hielo helad* nieve'),
    T(7, '⚡', 'yellow', 'dash', 'push', 'lightning thunder* electric* trueno* relampago* electricidad'),
    T(7, '🌪️', 'blue', 'wave', 'dizzy', 'tornado* hurricane* huracan* torbellino*'),
    T(7, '🌊', 'blue', 'wave', 'push', 'tsunami wave ola ocean mar'),
    T(7, '🌋', 'orange', 'wave', 'knock', 'earthquake* quake terremoto* temblor*'),
    T(6, '💨', 'white', 'blast', 'push', 'wind viento* air aire'),
    T(8, '💧', 'blue', 'throw', 'push', 'water balloon agua globo*'),
    T(8, '🫧', 'blue', 'throw', 'freeze', 'bubble* burbuja*'),
    T(8, '🚀', 'red', 'shot', 'knock', 'rocket* cohete* missile* misil*'),
    T(8, '💣', 'red', 'blast', 'knock', 'bomb bomba*'),
    T(8, '💥', 'orange', 'shot', 'knock', 'cannon* canon canonazo'),
    T(8, '🧲', 'red', 'pull', 'push', 'magnet* iman imanes'),
    T(8, '🌀', 'purple', 'pull', 'push', 'vacuum* aspirador* black_hole agujero_negro'),
    T(8, '🤠', 'orange', 'pull', 'push', 'lasso* lazo* cowboy* vaquero*'),
    T(8, '🪀', 'pink', 'pull', 'push', 'yoyo yo_yo'),
    T(8, '🦯', 'orange', 'throw', 'knock', 'cane baston* walking_stick'),
    T(8, '🎳', 'purple', 'dash', 'knock', 'bowling_ball bowling boliche'),
    T(8, '🛹', 'pink', 'dash', 'push', 'skateboard* patineta* patin* skates'),
    T(8, '🤸', 'pink', 'blast', 'push', 'trampoline* trampolin* belly panza barriga'),
    T(8, '🍭', 'pink', 'dash', 'push', 'candy sugar dulce* azucar'),
    T(8, '💤', 'purple', 'wave', 'freeze', 'sleep* asleep lullaby sueno siesta dormid* duerm*'),
    T(7, '⏱️', 'blue', 'wave', 'freeze', 'time clock tiempo reloj*'),
    T(6, '🔮', 'purple', 'blast', 'fool', 'magic magia wizard mago bruja witch spell hechizo* hypnoti* hipnoti*'),
    T(6, '🫥', 'white', 'dash', 'fool', 'invisible invisibility ninja*'),
    T(6, '🤣', 'yellow', 'dash', 'dizzy', 'tickle* cosquill*'),
    T(6, '🕺', 'pink', 'blast', 'freeze', 'dance* dancing baile* baila* bailo'),
    T(6, '👀', 'yellow', 'blast', 'freeze', 'eye stare* glare* look mirada ojo*'),
    T(5, '📣', 'yellow', 'blast', 'knock', 'scream* shout* yell* roar* grit* rugid*'),
    T(4, '👶', 'blue', 'blast', 'dizzy', 'baby bebe*'),
    T(3, '👵', 'pink', 'throw', 'knock', 'grandma granny grandmother nana abuela* abuelita*'),
    T(3, '👴', 'white', 'throw', 'knock', 'grandpa grandad grandfather abuelo* abuelito*'),
    T(3, '👩', 'red', 'blast', 'freeze', 'mom mum mommy mama'),
    T(3, '👨', 'blue', 'blast', 'knock', 'dad daddy papa'),
    T(3, '🧒', 'green', 'dash', 'knock', 'brother sister hermano* hermana* kid nino* nina*'),
  ];

  const SIZE_SMALL = matcher('small tiny little mini baby_size pequen* chiquit* chiquito poquito');
  const SIZE_HUGE = matcher('huge giant gigantic mega massive enormous biggest super_big really_big big colossal enorme* gigante* grande* tremend* muy_fuerte so_loud really_loud so_hard');
  const CHEAT = matcher('always instantly every_time never_miss unstoppable automatic* infinite siempre al_instante nunca_fallo automatico infinito million millon*');
  const SCORING = matcher('score* scoring goal gol golazo win wins winning gano gana ganar meto mete');
  const WIN = matcher('i_win yo_gano always_win instant_win win_instantly');
  const BUT = /\b(?:but|pero|aunque|although)\b/;
  const SELF = /\b(?:then i|and i get|i get|i am|leaves me|i end up|me quedo|me canso|me mareo|luego me|despues me)\b/;
  const COSTS = rules([
    ['tired', 3, 'tired exhaust* out_of_breath breathless cansad* canso agotad* sin_aire'],
    ['slow', 3, 'slow slower lento lenta despacio'],
    ['dizzy', 3, 'dizzy mareo maread* fall falls fall_down me_caigo'],
    ['card', 3, 'card yellow ref referee cheat* tarjeta amarilla arbitro trampa*'],
    ['miss', 3, 'miss misses fail fails fallo falla'],
  ]);

  const COLOR_WORDS = [
    ['red', 'red roj*'], ['blue', 'blue azul*'], ['green', 'green verde*'], ['yellow', 'yellow amarill* golden dorad*'],
    ['pink', 'pink rosa rosad*'], ['purple', 'purple violet morad* violeta'], ['orange', 'orange naranja* anaranjad*'], ['white', 'white blanc*'],
  ].map(([k, l]) => ({ color: C[k], re: matcher(l) }));

  const SPANISH = matcher('el la los las mi mis un una unos unas y que con de del al se yo su lo le me en para como muy todos todo tan hago soy tiro corro robo');

  // Words that are no good as a name: small words, and the verbs already used.
  const SKIP = new Set(
    ('a an the and or but so to of in on at into onto from with for by my mi i im me you your his her their them they he she it its is are am be do does can cant cannot will would like make makes made making when then than that this these those there here who whoever what very really super so too just everyone everybody everything all whole team other one some any more most big huge giant small tiny little mega fast quick loud hard ' +
      'el la los las un una unos unas y o pero de del al a en con para por que se me te lo le les mi mis su sus tu tus yo el ella ellos es son soy muy tan todo toda todos todas mas como cuando hago hace puedo puede gigante grande rapido fuerte equipo ' +
      'throw throws shoot shoots kick kicks run runs turn turns become becomes grow grows steal steals take takes push pushes knock knocks freeze freezes scream screams yell yells explode always win score instantly over down out away back up near ball balon pelota goal keeper defenders players people others gets get got go goes going way ' +
      'siempre nunca meto gol golazo gano canso tiro disparo patada lanzo corro robo pero dizzy tired skin hair piel pelo long short black dark brown white red blue green yellow pink purple orange rojo azul verde negro blanco guy girl boy old new thing stuff power move super').split(' '),
  );

  // ------------------------------------------------------------------ the names
  const EN = {
    shot: ['%s ROCKET', '%s CANNON', 'THE %s STRIKE'], throw: ['%s TOSS', '%s BARRAGE', 'FLYING %s'], blast: ['%s BOMB', '%s BOOM', '%s BLAST'],
    dash: ['%s RUSH', '%s EXPRESS', 'TURBO %s'], grow: ['MEGA %s', 'GIANT %s', '%s TITAN'], wave: ['%s STORM', '%s TSUNAMI', '%s PARTY'], pull: ['%s MAGNET', '%s SNATCH', '%s VACUUM'],
  };
  const ES = {
    shot: ['TIRO %s', 'COHETE %s', '%s CAÑONAZO'], throw: ['LLUVIA DE %s', '%s VOLADOR', '%s TURBO'], blast: ['BOMBA %s', '%s BOOM', 'PUM DE %s'],
    dash: ['%s TURBO', '%s EXPRÉS', 'TURBO %s'], grow: ['MEGA %s', 'SÚPER %s', '%s GIGANTE'], wave: ['TORMENTA %s', 'OLA DE %s', 'FIESTA DE %s'], pull: ['IMÁN %s', 'ATRAPA %s', '%s IMÁN'],
  };
  // When the words give nothing to name it after.
  const PLAIN = {
    en: { shot: 'GOAL MACHINE', throw: 'WILD TOSS', blast: 'BIG BOOM', dash: 'ROCKET FEET', grow: 'MEGA ME', wave: 'PITCH STORM', pull: 'MINE NOW' },
    es: { shot: 'GOLAZO TOTAL', throw: 'LANZA LOCA', blast: 'GRAN BOOM', dash: 'PIES COHETE', grow: 'SÚPER YO', wave: 'GRAN TORMENTA', pull: 'ES MÍO' },
  };
  const SHOUT_EN = ['%s!', 'EAT %s!', '%s TIME!'];
  const SHOUT_ES = ['¡%s!', '¡TOMA %s!', '¡%s YA!'];
  const fill = (t, w) => t.replace('%s', w);

  function nameFor(word, act, es, n) {
    const list = (es ? ES : EN)[act];
    for (let i = 0; i < list.length; i++) {
      const t = at(list, n + i);
      if (t.replace('%s', '').includes(word.slice(0, 5))) continue; // no "ROCKET ROCKET"
      const out = fill(t, word);
      if (out.length <= 18 && !bad(out)) return out;
    }
    return word.slice(0, 18);
  }
  function shoutFor(word, es, n) {
    const list = es ? SHOUT_ES : SHOUT_EN;
    for (let i = 0; i < list.length; i++) {
      const out = fill(at(list, n + i), word);
      if (out.length <= 16 && !bad(out)) return out;
    }
    return es ? '¡TOMA!' : 'BOOM!';
  }

  // ------------------------------------------------------------ on the device
  const DEF_FX = { shot: 'knock', throw: 'knock', blast: 'knock', dash: 'push', grow: 'knock', wave: 'push', pull: 'push' };
  const TWIST_ACT = { shot: 'throw', throw: 'blast', blast: 'wave', dash: 'grow', grow: 'dash', wave: 'throw', pull: 'dash' };
  const TWIST_FX = { knock: 'dizzy', freeze: 'fool', dizzy: 'freeze', fool: 'dizzy', push: 'knock' };
  const FX_ICON = { knock: '💥', freeze: '🧊', dizzy: '💫', fool: '🎭', push: '💨' };
  const ACT_ICON = { shot: '🚀', throw: '🎯', blast: '💥', dash: '⚡', grow: '💪', wave: '🌊', pull: '🧲' };
  const FX_COLOR = { knock: C.orange, freeze: C.blue, dizzy: C.purple, fool: C.pink, push: C.white };

  // For words that mean nothing to the forge, and for no words at all.
  const BANK = [
    ['throw', 'knock', 'RUBBER CHICKEN', 'BAWK!', '🐔', C.yellow],
    ['blast', 'dizzy', 'GIGGLE BOMB', 'HEE HEE!', '🤣', C.pink],
    ['grow', 'knock', 'BIG PANCAKE', 'FLIP!', '🥞', C.orange],
    ['dash', 'push', 'SOAPY SOCKS', 'WHEEE!', '🧼', C.blue],
    ['shot', 'fool', 'WOBBLY MELON', 'SPLAT!', '🍉', C.green],
    ['wave', 'freeze', 'BRAIN FREEZE', 'BRRR!', '🍧', C.blue],
    ['pull', 'push', 'STICKY FINGERS', 'MINE!', '🍯', C.yellow],
    ['blast', 'push', 'CONFETTI SNEEZE', 'ACHOO!', '🎉', C.purple],
    ['throw', 'freeze', 'JELLY RAIN', 'BLOOP!', '🍮', C.red],
    ['dash', 'fool', 'SNEAKY PICKLE', 'PSST!', '🥒', C.green],
    ['grow', 'push', 'BALLOON BELLY', 'BOING!', '🎈', C.red],
    ['shot', 'knock', 'TURNIP TORPEDO', 'FWOOSH!', '🥕', C.orange],
  ];

  function playful(text, by, word, es) {
    const h = hash(text);
    const used = [];
    return [0, 1, 2].map((i) => {
      const [act, fx, name, shout, icon, color] = at(BANK, h + i * 5); // 5 and 12 share no factor: three different ones
      const w = { act, fx, size: i === 1 ? 3 : 2, cost: i === 1 ? 'tired' : 'none', name, shout, icon, color, by };
      // Not understood, but still about what was typed.
      if (word) {
        for (let k = 0; k < 4 && (!k || used.includes(w.name)); k++) w.name = nameFor(word, act, es, h + i + k);
        if (used.includes(w.name)) w.name = name;
        used.push(w.name);
        w.shout = shoutFor(word, es, h + i);
      }
      return L.cleanPower(w);
    });
  }

  // The words of the text as typed, to be used in a name (accents and ñ kept).
  const typed = (text) =>
    String(text)
      .normalize('NFC')
      .split(/[^\p{L}\p{M}]+/u)
      .filter(Boolean)
      .map((w) => ({ show: w.toUpperCase(), low: flat(w) }));
  const usable = (w) => w.low.length >= 2 && w.show.length <= 14 && !bad(w.low);

  F.device = function (text, by) {
    text = (typeof text === 'string' ? text : '').slice(0, F.MAX_TEXT);
    const s = flat(text).replace(/[^a-z]+/g, ' ').trim();
    const words = typed(text);
    const es = /[ñ¿¡áéíóú]/i.test(text) || count(SPANISH, s) > 0;
    const h = hash(s);

    // Drawbacks come after "but", or are said about oneself.
    let main = s;
    let drawback = '';
    for (const re of [BUT, SELF]) {
      const m = main.match(re);
      if (!m || m.index === 0) continue;
      const rest = main.slice(m.index);
      const c = best(score(COSTS, rest));
      if (c) {
        drawback = c;
        main = main.slice(0, m.index);
      }
    }

    const things = THINGS.filter((t) => count(t.re, main)).sort((a, b) => b.rank - a.rank);
    // Turning invisible is a trick, not turning into something.
    const acting = main.replace(/\b(?:turn|turns|become|becomes|me vuelvo|me hago) invisible\b/, 'invisible');
    const acts = score(ACT_WORDS, acting);
    // Pulling and reaching mean stealing when the ball is in it.
    if (acts.pull && /\b(?:ball|balon|pelota)\b/.test(main)) acts.pull += 2;
    const fxs = score(FX_WORDS, main);
    for (const t of things) {
      const k = 0.4 + t.rank / 10;
      acts[t.act] = (acts[t.act] || 0) + k * 1.3;
      fxs[t.fx] = (fxs[t.fx] || 0) + k * 1.3;
    }
    const cheat = (count(CHEAT, s) > 0 && count(SCORING, s) > 0) || count(WIN, s) > 0;

    // The word the name is about: the thing, or else the longest real word.
    let word = null;
    for (const t of things) {
      word = words.find((w) => usable(w) && count(t.re, w.low));
      if (word) break;
    }
    if (!word) word = words.filter((w) => usable(w) && w.low.length > 2 && !SKIP.has(w.low) && /[aeiouy]/.test(w.low) && !/[^aeiouy]{5}/.test(w.low)).reverse().sort((a, b) => b.low.length - a.low.length)[0]; // a tie goes to the later word, usually the thing

    if (!cheat && !best(acts) && !best(fxs) && !things.length) return playful(s, by, word && word.show, es);

    const fx = cheat ? best(fxs) || 'knock' : best(fxs) || DEF_FX[best(acts) || 'blast'];
    // An effect with no act: a freeze or a trick goes off round him.
    const act = cheat ? 'shot' : best(acts) || (fx === 'fool' ? 'dash' : 'blast');
    const thing = things[0];
    const painted = COLOR_WORDS.find((c) => count(c.re, s));
    const size = cheat ? 3 : count(SIZE_SMALL, main) ? 1 : count(SIZE_HUGE, main) ? 3 : 2;
    const DRAW = ['tired', 'slow', 'dizzy', 'card'].concat(act === 'shot' ? ['miss'] : []);
    const cost = drawback || (cheat ? 'miss' : 'none');
    const price = cost !== 'none' && (cost !== 'miss' || act === 'shot') ? cost : at(DRAW, h >>> 3);

    // Another effect the words also point to, or a neighbour of the first one.
    const second = Object.keys(fxs).filter((k) => k !== fx).sort((a, b) => fxs[b] - fxs[a])[0] || TWIST_FX[fx];

    const plans = [
      { act, fx, size, cost },
      // Bigger, and he pays for it. Already huge: a harsher effect instead.
      { act, fx: size === 3 ? (fx === 'knock' ? 'freeze' : 'knock') : fx, size: 3, cost: price },
      { act: TWIST_ACT[act], fx: second, size: size === 2 ? 1 : 2, cost: cheat ? 'tired' : 'none' },
    ];
    const used = [];
    return plans.map((p, i) => {
      const w = word ? word.show : '';
      // The second one takes the next template, so two close powers do not share a name.
      const plain = PLAIN[es ? 'es' : 'en'][p.act];
      // The second shares the first one's act: it gets a MEGA so the two differ.
      let name = w ? nameFor(w, p.act, es, h) : i === 1 ? ('MEGA ' + plain).slice(0, 18) : plain;
      for (let k = 1; w && used.includes(name) && k < 3; k++) name = nameFor(w, p.act, es, h + k);
      if (used.includes(name)) name = ('MEGA ' + w).slice(0, 18);
      used.push(name);
      return L.cleanPower(
        Object.assign(p, {
          name,
          shout: w ? shoutFor(w, es, h + i) : es ? at(['¡TOMA!', '¡BOOM!', '¡VAMOS!'], h + i) : at(['BOOM!', 'KAPOW!', 'LET\'S GO!'], h + i),
          color: painted ? painted.color : thing ? thing.color : FX_COLOR[p.fx],
          icon: i === 2 ? ACT_ICON[p.act] : thing ? thing.icon : FX_ICON[p.fx],
          by,
        }),
      );
    });
  };

  // ----------------------------------------------------------------- the server
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

  // Three powers from the server's answer, or an error: a wrong word anywhere
  // means the answer is not trusted at all.
  function read(body, by) {
    const list = body && body.list;
    if (!Array.isArray(list) || list.length < 3) throw new Error('short');
    return list.slice(0, 3).map((o) => {
      if (!o || !own(L.ACTS, o.act) || !own(L.FX, o.fx) || !own(L.COSTS, o.cost) || !Number.isInteger(o.size) || o.size < 1 || o.size > 3) throw new Error('wrong');
      if (typeof o.name !== 'string' || !o.name.trim() || bad(o.name)) throw new Error('name');
      const w = L.cleanPower({ act: o.act, fx: o.fx, size: o.size, cost: o.cost, name: o.name, shout: o.shout, color: o.color, icon: o.icon, by });
      if (w.name === 'MYSTERY MOVE') throw new Error('name');
      return w;
    });
  }

  // Only the typed words are sent: no names, no ids, no cookies, no page address.
  function ask(text, by) {
    const stop = typeof AbortController === 'function' ? new AbortController() : null;
    let timer = 0;
    const late = new Promise((_, no) => {
      timer = setTimeout(() => {
        if (stop) stop.abort();
        no(new Error('slow'));
      }, F.TIMEOUT);
    });
    // Inside a then, so a fetch that throws at once still ends the timer.
    const call = Promise.resolve().then(() => fetch(F.URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: stop ? stop.signal : undefined,
    })).then((r) => {
      if (!r.ok) throw new Error('status');
      return r.json();
    });
    return Promise.race([call, late])
      .then((body) => read(body, by))
      .finally(() => clearTimeout(timer));
  }

  F.ideas = function (text, by) {
    const t = (typeof text === 'string' ? text : '').slice(0, F.MAX_TEXT).trim();
    const local = () => ({ list: F.device(t, by), from: 'device' });
    if (!F.URL || !t || bad(t)) return Promise.resolve().then(local);
    return Promise.resolve()
      .then(() => ask(t, by))
      .then((list) => ({ list, from: 'ai' }), local);
  };

  // ------------------------------------------------------------------ the looks
  // Hair colours are from L.HAIR_COLORS. Each row: hair colour, thing colour, words.
  const PAINT = [
    ['#111111', '#111111', 'black negr*'],
    ['#6b3f1d', '#6b3f1d', 'brown brunette castano* cafe marron'],
    ['#d9b45a', '#ffd60a', 'blond blonde yellow golden gold rubio* rubia* amarill* dorad* guero* guera*'],
    ['#d43b2a', '#ff4b4b', 'red ginger redhead roj* pelirroj*'],
    ['#d43b2a', '#ff6a1f', 'orange naranja* anaranjad*'],
    ['#ff2bd6', '#ff7ad9', 'pink rosa rosad*'],
    ['#ff2bd6', '#c79bff', 'purple violet morad* violeta'],
    ['#19e6ff', '#7fe9ff', 'blue azul*'],
    ['#6dfc9a', '#6dfc9a', 'green verde*'],
    ['#f2f2f2', '#ffffff', 'white grey gray silver blanc* gris canos* plateado*'],
  ].map(([hair, thing, l]) => ({ hair, thing, re: matcher(l) }));

  const HAIR = [
    ['ring', 'bald_spot balding monk coronilla calvicie'],
    ['bald', 'bald calvo calva pelon* shaved_head rapad*'],
    ['mohawk', 'mohawk mohican mohicano cresta punk*'],
    ['afro', 'afro'],
    ['dreads', 'dreads dreadlock* rasta*'],
    ['pony', 'ponytail* pony_tail* coleta* cola_de_caballo pigtail* trenza* braid*'],
    ['bun', 'bun chongo*'],
    ['curls', 'curl curls curly rizad* rizos pelo_chino crespo*'],
    ['mane', 'mane melena* big_hair crazy_hair wild_hair messy_hair despeinad*'],
    ['quiff', 'quiff pompadour elvis copete tupe'],
    ['band', 'headband* diadema* cinta* bandana* vincha*'],
    ['cap', 'cap hat gorra* gorro* sombrero*'],
    ['long', 'long_hair long_*_hair pelo_largo cabello_largo'],
    ['short', 'short_hair short_*_hair pelo_corto cabello_corto crew_cut buzz_cut'],
  ].map(([k, l]) => ({ k, re: matcher(l.replace(/_\*_/g, '_[a-z]+_')) }));

  const ACCESSORY = [
    ['shades', 2, 'shades sunglasses glasses goggles gafas lentes anteojos'],
    ['chain', 2, 'chain cadena* bling collar'],
    ['cape', 2, 'cape cloak capa superhero superheroe'],
    ['mask', 2, 'mask mascara* careta* antifaz luchador*'],
    ['crown', 2, 'crown corona*'],
    ['crown', 1, 'king queen rey reina princess prince princesa principe'],
    ['horns', 2, 'horn horns cuerno*'],
    ['horns', 1, 'devil demon diablo* demonio*'],
    ['halo', 2, 'halo aureola*'],
    ['halo', 1, 'angel'],
    ['patch', 2, 'eye_patch eyepatch parche*'],
    ['patch', 1, 'pirate* pirata*'],
    ['wings', 2, 'wing wings alas'],
    ['wings', 1, 'fairy hada*'],
  ].map(([k, weight, l]) => ({ k, weight, re: matcher(l) }));

  const BEARD = matcher('beard beards bearded barba barbas barbud* barbon*');
  const NO_BEARD = matcher('no_beard without_a_beard without_beard sin_barba beardless');
  const STACHE = matcher('mustache* moustache* stache bigote* bigotud* mostacho*');
  const HAIRNOUN = matcher('hair hairdo pelo cabello');
  const SKINNOUN = matcher('skin skinned piel');
  const SKINS = [
    [0, 'pale palid* very_white'],
    [1, 'light fair white clar* blanc*'],
    [2, 'medium peach'],
    [3, 'tan tanned olive canela trigue* bronc* bronz*'],
    [4, 'brown moreno morena cafe'],
    [5, 'dark black negr* oscur*'],
  ].map(([v, l]) => ({ v, re: matcher(l) }));
  const OLD = matcher('old elderly grandma grandpa granny grandad viejo vieja anciano* abuel*');

  F.lookWords = function (text) {
    const s = flat((typeof text === 'string' ? text : '').slice(0, F.MAX_TEXT)).replace(/[^a-z]+/g, ' ').trim();
    const words = s.split(' ');
    const out = {};
    const es = count(SPANISH, s) > 0 || count(HAIRNOUN, s.replace(/hair(?:do)?/g, '')) > 0;

    // Where each thing is said: the word numbers a match covers.
    const spots = (re) => {
      const found = [];
      for (const m of s.matchAll(re)) {
        const a = s.slice(0, m.index).split(' ').length - 1;
        found.push([a, a + m[0].split(' ').length - 1]);
      }
      return found;
    };
    const paints = [];
    words.forEach((w, i) => {
      const p = PAINT.find((c) => count(c.re, w));
      if (p) paints.push({ i, p });
    });
    const skins = [];
    words.forEach((w, i) => {
      const k = SKINS.find((c) => count(c.re, w));
      if (k) skins.push({ i, v: k.v });
    });
    const used = new Set();
    // How far a colour is from a thing: next to it, on the side the language puts it.
    const far = (c, span) => {
      const before = span[0] - c.i;
      const after = c.i - span[1];
      return c.i >= span[0] && c.i <= span[1] ? 0 : before > 0 ? before + (es ? 0.5 : 0) : after + (es ? 0 : 0.5);
    };
    // Hands each colour to the nearest thing, closest pairs first.
    const share = (list, spans) => {
      const pairs = [];
      for (const key in spans) for (const c of list) if (spans[key] && far(c, spans[key]) <= 3) pairs.push({ key, c, d: far(c, spans[key]) });
      const got = {};
      for (const p of pairs.sort((x, y) => x.d - y.d)) {
        if (got[p.key] || used.has(p.c.i)) continue;
        got[p.key] = p.c;
        used.add(p.c.i);
      }
      return got;
    };

    // Skin first, so its word is not also read as a hair colour.
    const skinAt = spots(SKINNOUN)[0];
    if (skinAt) {
      const k = share(skins, { skin: skinAt }).skin;
      if (k) out.skin = k.v;
    } else {
      const k = skins.find((c) => /^(?:pale|palid|tanned|moren|bronc|bronz)/.test(words[c.i]));
      if (k) {
        out.skin = k.v;
        used.add(k.i);
      }
    }

    let hairAt = null;
    for (const h of HAIR) {
      const found = spots(h.re)[0];
      if (!found) continue;
      out.hair = h.k;
      hairAt = found;
      break;
    }
    const noBeard = count(NO_BEARD, s) > 0;
    const beard = noBeard ? null : spots(BEARD)[0];
    if (spots(STACHE)[0]) out.stache = true;
    let acc = null;
    for (const a of ACCESSORY) {
      const found = spots(a.re)[0];
      if (found && (!acc || a.weight > acc.weight)) acc = { k: a.k, weight: a.weight, at: found };
    }
    const got = share(paints, { beard, acc: acc && acc.at, hair: spots(HAIRNOUN)[0] || hairAt });
    if (acc) {
      out.acc = acc.k;
      if (got.acc) out.ac = got.acc.p.thing;
    }
    if (got.hair) out.hc = got.hair.p.hair;
    else {
      // "a blonde", "a redhead": words that are only ever about hair.
      const own = paints.find((c) => !used.has(c.i) && /^(?:blond|rubi|guer|ginger|redhead|pelirroj|brunette|canos)/.test(words[c.i]));
      if (own) out.hc = own.p.hair;
      else if (count(OLD, s)) out.hc = '#f2f2f2';
    }
    if (noBeard) out.beard = '';
    else if (beard) out.beard = got.beard ? got.beard.p.hair : out.hc || '#2b1a0e';
    return out;
  };
  F.look = (text) =>
    Promise.resolve()
      .then(() => F.lookWords(text))
      .catch(() => ({}));

  // --------------------------------------------------------------------- fusing
  function blend(x, y) {
    const a = x.split(' ');
    const b = y.split(' ');
    const names = [];
    if (a.length > 1 || b.length > 1) names.push(a[0] + ' ' + b[b.length - 1]);
    else names.push(x + ' ' + y);
    // Front of one and back of the other.
    const p = Array.from(a[0]);
    const q = Array.from(b[b.length - 1]);
    const mash = p.slice(0, Math.max(2, Math.ceil(p.length / 2))).join('') + q.slice(Math.floor(q.length / 2)).join('');
    names.push(mash + ' ' + (b.length > 1 ? b[0] : a[a.length - 1]), mash);
    return names.map((n) => n.trim()).find((n) => Array.from(n).length <= 18 && n !== x && n !== y && !bad(n)) || 'DOUBLE TROUBLE';
  }
  function mix(a, b) {
    const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
    return '#' + [0, 1, 2].map((i) => Math.round((n(a, i) + n(b, i)) / 2).toString(16).padStart(2, '0')).join('');
  }
  const kind = (w) => [w.act, w.fx, w.size, w.cost].join();

  F.fuse = function (one, two, by) {
    const a = L.cleanPower(one);
    const b = L.cleanPower(two);
    const h = hash(JSON.stringify([kind(a), a.name, kind(b), b.name]));
    const size = Math.max(a.size, b.size);
    const shout = (x, y) => blend(x.shout || x.name, y.shout || y.name).slice(0, 16);
    const make = (p, q, extra) => L.cleanPower(Object.assign({ act: p.act, fx: q.fx, size, cost: p.cost, name: blend(p.name, q.name), shout: shout(p, q), color: p.color, icon: q.icon, by }, extra));
    const out = [make(a, b), make(b, a)];
    if (kind(out[1]) === kind(out[0])) out[1] = make(b, a, { size: out[0].size > 1 ? out[0].size - 1 : 2 });

    const [p, q] = h & 1 ? [a, b] : [b, a];
    const draw = [p.cost, q.cost, 'tired', 'dizzy', 'slow', 'card'].filter((c) => c !== 'none');
    let third;
    for (let i = 0; i < draw.length; i++) {
      third = make(p, q, {
        size: 3,
        cost: draw[(i + (p.cost === 'none' && q.cost === 'none' ? h >>> 1 : 0)) % draw.length],
        name: blend('MEGA ' + p.name.split(' ')[0], q.name),
        color: mix(a.color, b.color),
        icon: h & 2 ? a.icon : b.icon,
      });
      if (out.every((o) => kind(o) !== kind(third))) break;
    }
    out.push(third);
    return out;
  };
})();
