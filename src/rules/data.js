// Fixed facts about the world and every tunable number. Balance changes belong in TUNE.
export const JOBS = ['treasury', 'foreign', 'war', 'interior'];
export const SLOTS = ['army', 'police', 'foreign', 'program', 'regions'];

// Ideology: e = economy (-1 shared, +1 market), p = power (-1 liberty, +1 order).
export const BLOCS = {
  workers:    { e: -0.7, p: -0.2 },
  landowners: { e: 0.5,  p: 0.4 },
  business:   { e: 0.8,  p: 0.0 },
  army:       { e: 0.0,  p: 0.7 },
  church:     { e: -0.1, p: 0.5 },
  city:       { e: 0.1,  p: -0.7 },
};

// pop = share of the people; blocs = who lives there.
export const REGIONS = [
  { name: 'Highmoor',    kind: 'mines',    pop: 10, blocs: { workers: 5, church: 3, landowners: 2 } },
  { name: 'Ironvale',    kind: 'factory',  pop: 17, blocs: { workers: 6, business: 3, city: 1 } },
  { name: 'Eastmarch',   kind: 'border',   pop: 8,  blocs: { army: 6, landowners: 2, church: 2 } },
  { name: 'Goldfield',   kind: 'farms',    pop: 12, blocs: { landowners: 5, workers: 2, church: 3 } },
  { name: 'Crownhaven',  kind: 'capital',  pop: 20, blocs: { city: 6, business: 3, workers: 1 } },
  { name: 'Millbrook',   kind: 'rail',     pop: 11, blocs: { workers: 4, business: 3, church: 3 } },
  { name: 'Port Merrin', kind: 'port',     pop: 13, blocs: { business: 4, workers: 3, city: 3 } },
  { name: 'Sandreach',   kind: 'oil',      pop: 9,  blocs: { business: 5, landowners: 3, army: 2 } },
  { name: 'the new region', kind: 'conquered', pop: 7, blocs: { workers: 4, landowners: 3, church: 3 } }, // only in play after winning land in a war; its real name is in state.regions
];
export const HOME = 8; // how many regions a country starts with
// The four neighbors you can fight. Places are numbered from 8 on; 8 is the border land you could keep. links = who touches whom.
export const FOES = [
  { places: ['the Varkovy Pass', 'the Varkovy plains', 'Varkovy City'], links: [[0, 8], [1, 10], [2, 9], [8, 10], [9, 10]], city: 10, land: 'Upper Varkovy' },
  { places: ['the Selmark hills', 'Selmark City'], links: [[0, 8], [3, 9], [8, 9]], city: 9, land: 'Selmark Hills' },
  { places: ['the Ostrel woods', 'Ostrel City'], links: [[2, 8], [5, 9], [8, 9]], city: 9, land: 'Ostrel Woods' },
  { places: ['the Brannica coast', 'Brannica City'], links: [[6, 8], [7, 9], [8, 9]], city: 9, land: 'Brannica Coast', sea: true },
];
export const GOALS = ['land', 'money', 'friend', 'glory']; // why you say you're going
export const PRIZES = { land: 3, money: 2, friend: 2, trade: 1, glory: 1 }; // what each costs at the peace table

export const COUNTRIES = [
  { name: 'Varkovy',  temper: 0.8, power: 3 },
  { name: 'Selmark',  temper: 0.2, power: 1 },
  { name: 'Ostrel',   temper: 0.3, power: 1 },
  { name: 'Brannica', temper: 0.5, power: 2 },
  { name: 'Kestren',  temper: 0.2, power: 4 },
  { name: 'Orlande',  temper: 0.4, power: 4 },
];

// Each law has five settings, 0 to 4, and moves one step per vote. The middle is 2. from = the year it opens.
// push = how a vote for a higher setting moves the voter. likes = how each bloc feels about one step up.
// does = what one step up changes, in words, for the screen.
export const LAWS = {
  voting:      { name: 'Voting', from: 1, settings: ['all adults', 'all taxpayers', 'property owners', 'approved voters', 'party members'], push: { e: 0.02, p: 0.07 }, likes: { landowners: 5, business: 3, workers: -7, city: -5 }, does: 'Tighter: the rich and whoever is in charge count for more, and people get angrier.' },
  press:       { name: 'Press', from: 1, settings: ['no limits', 'free', 'licensed', 'censored', 'state-run'], push: { e: 0, p: 0.08 }, likes: { church: 3, army: 3, city: -7, business: -2 }, does: 'Tighter: fewer scandals break, polls get worse, and false stories stick.' },
  labor:       { name: 'Labor', from: 1, settings: ['unions run the factories', 'strong unions', 'limited', 'no strikes', 'banned'], push: { e: 0.08, p: 0.02 }, likes: { business: 7, landowners: 3, workers: -8, city: -1 }, does: 'Tighter: a bit more growth, but angrier workers and more wildcat strikes.' },
  courts:      { name: 'Courts', from: 1, settings: ['elected judges', 'independent', 'appointed', 'loyal', 'controlled'], push: { e: 0, p: 0.08 }, likes: { army: 3, city: -6, business: -4, church: -1 }, does: 'Tighter: arrests need less proof, and investors get nervous.' },
  economy:     { name: 'Economy', from: 1, settings: ['state plans it all', 'state runs big industry', 'mixed', 'light rules', 'hands off'], push: { e: 0.09, p: -0.02 }, likes: { business: 7, landowners: 3, workers: -5, city: 1 }, does: 'Freer: faster growth, bigger booms and busts, more bank runs.' },
  taxes:       { name: 'Who pays taxes', from: 1, settings: ['mostly the rich', 'the rich pay more', 'same rate for all', 'taxes on goods', 'almost nobody'], push: { e: 0.08, p: 0 }, likes: { business: 6, landowners: 6, workers: -7, city: -1 }, does: 'Toward "almost nobody": more growth, more debt, lower living standards.' },
  policing:    { name: 'Policing', from: 2, settings: ['town watch', 'local', 'national', 'national with wiretaps', 'secret police'], push: { e: 0, p: 0.08 }, likes: { army: 4, church: 3, landowners: 2, city: -6, workers: -2 }, does: 'Tighter: spying works better, and people get angrier.' },
  schools:     { name: 'Schools', from: 2, settings: ['free through college', 'free for all', 'basics are free', 'church and private', 'pay your own way'], push: { e: 0.07, p: 0.01 }, likes: { church: 3, landowners: 3, business: 1, city: -5, workers: -4 }, does: 'Toward "pay your own way": less debt now, slower growth and lower living standards.' },
  land:        { name: 'Land', from: 2, settings: ['shared farms', 'land given to farmers', 'limits on size', 'open market', 'big estates protected'], push: { e: 0.08, p: 0.01 }, likes: { landowners: 9, business: 2, workers: -6, church: 1 }, does: 'Toward big estates: better exports, poorer farm country.' },
  religion:    { name: 'Religion', from: 3, settings: ['out of public life', 'separate from the state', 'all treated the same', 'one favored church', 'official church'], push: { e: 0, p: 0.05 }, likes: { church: 9, landowners: 1, city: -5, workers: -1 }, does: 'The further from the middle, either way, the angrier people get.' },
  draft:       { name: 'Military draft', from: 3, settings: ['no army service', 'volunteers', 'draft only in war', 'one year for everyone', 'two years'], push: { e: -0.01, p: 0.07 }, likes: { army: 8, landowners: 1, city: -5, workers: -4 }, does: 'More service: safer borders and fewer jobless, but resented.' },
  immigration: { name: 'Immigration', from: 3, settings: ['open door', 'need a sponsor', 'yearly limit', 'needed workers only', 'closed'], push: { e: -0.01, p: 0.05 }, likes: { business: -5, city: -3, workers: 1, landowners: 1 }, does: 'More open: faster growth but crowded housing. More closed: steadier housing, but short of workers and higher prices.' },
};

// The "who leads" article decides the kind of government.
export const GOV_OF = { elected: 'republic', crown: 'monarchy', party: 'oneparty', strongman: 'dictatorship', officers: 'junta', faith: 'theocracy', council: 'council', charter: 'crowned' };
export const GOVS = ['republic', 'monarchy', 'oneparty', 'dictatorship', 'junta', 'theocracy', 'council', 'crowned'];
export const BACKERS = ['army', 'business', 'landowners'];
export const SLOT_OF = { leader: 'program', war: 'army', interior: 'police', foreign: 'foreign', opposition: 'regions' }; // who speaks for which coins
export const NEEDS = {
  army: ['The army\'s boots are falling apart', 'Border posts are short of men', 'The navy\'s one good ship needs an engine'],
  police: ['Police stations are closing at night', 'Prisons are full', 'A smuggling ring has better cars than the police'],
  foreign: ['Two embassies can\'t pay their rent', 'A neighbor expects a very expensive state visit', 'The translators have quit'],
  program: ['The National Program is over budget', 'Contractors on the National Program want paying', 'Half the National Program\'s cement has gone missing'],
  regions: ['Floods have hit the farms', 'The roads won\'t last another winter', 'Schools are teaching in barns'],
};

export const ARTICLES = {
  rule:      ['elected', 'crown', 'party', 'strongman', 'officers', 'faith', 'council', 'charter'],
  term:      [4, 6],
  apportion: ['population', 'equal'],
  army:      ['leader', 'minister', 'regions'],
  power:     ['central', 'self-rule'],
  rights:    ['free', 'limited', 'few'],
  courts:    ['independent', 'appointed'],
};

export const PROGRAMS = {
  railways:  { bloc: 'business',   e: 0.02,  p: 0.0,   regions: [5, 1, 6] },
  schools:   { bloc: 'city',       e: -0.03, p: -0.02, regions: [4, 3, 0] },
  land:      { bloc: 'workers',    e: -0.05, p: 0.0,   regions: [3, 0, 7] },
  industry:  { bloc: 'business',   e: 0.04,  p: 0.01,  regions: [1, 7, 6] },
  defense:   { bloc: 'army',       e: 0.0,   p: 0.04,  regions: [2, 0, 6] },
  hospitals: { bloc: 'workers',    e: -0.03, p: 0.0,   regions: [1, 6, 5] },
  unity:     { bloc: 'church',     e: 0.0,   p: 0.03,  regions: [0, 2, 3] },
};

// needs = 'health' agendas want a working country; 'self' agendas do not.
// Goals that count things grow with the length of the game. n = the number needed.
export const goal = (n, years) => years === 25 ? { 2: 3, 4: 6, 5: 5, 6: 8 }[n] ?? n : n;
export const agendaText = (a, years = 17) => AGENDAS[a].text.replace('#', { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 8: 'eight' }[goal(AGENDAS[a].n, years)]);
export const AGENDAS = {
  solvent:  { needs: 'health', text: 'Leave the country with little debt.',               met: s => s.eco.debt < 44 },
  uplift:   { needs: 'health', text: 'Raise living standards in every region.',           met: s => s.regions.every(r => r.lost != null || r.living >= 50) },
  jobs:     { needs: 'health', text: 'Leave the country with nearly everyone in work.',    met: s => s.eco.jobless < 5.2 },
  calm:     { needs: 'health', text: 'Leave no region resentful.',                         met: s => s.regions.every(r => r.lost != null || r.resent < 9) },
  liberty:  { needs: 'health', text: 'Leave voting, press, labor, policing and courts no harsher than the middle.', met: s => ['voting', 'press', 'labor', 'policing', 'courts'].every(k => s.laws[k] <= 2) },
  builder:  { needs: 'health', n: 4, text: 'See # National Programs finished.',                met: s => s.stats.programs >= goal(4, s.years) },
  fortune:  { needs: 'self',   n: 2, text: 'Retire with # coins in your secret fund.',        met: (s, p) => p.fund >= goal(2, s.years) },
  ruler:    { needs: 'self',   n: 6, text: 'Hold the top job for # years or more.',              met: (s, p) => p.yearsLed >= goal(6, s.years) },
  order:    { needs: 'self',   text: 'Leave behind national wiretaps and a censored press, or worse.', met: s => s.laws.policing >= 3 && s.laws.press >= 3 },
  machine:  { needs: 'self',   text: 'End with the most seats in congress.',               met: (s, p) => s.players.every(q => q.id === p.id || q.seats < p.seats) },
};

export const MIXES = { statesmen: 0.8, mixed: 0.6, cutthroat: 0.3 };

// Prison. One pastime comes up each half-year; no two in a row are the same. risky = losing costs something, winning pays more.
export const PASTIMES = { cards: { risky: false }, soap: { risky: false }, tap: { risky: true }, lock: { risky: true }, letter: { risky: true } };
export const TUNE = {
  impeachNeeds: 60, impeachProof: 18, outrage: 32, // votes to remove a president, how fresh the scandal must be, and how easily independents turn
  years: 17,
  independents: 9,          // influence independents hold in every region
  homeInfluence: 20,
  buildInfluence: 5,
  investigateBase: 0.4,
  freePressBreaks: 0.16,
  evidenceFade: 0.75,
  agendaLegacy: 14,
  coinLegacy: 5,          // legacy per stolen coin still held at the end
  strayLimit: 0.45,
  resentErupts: 62,
  promiseTrustLoss: 9,
  promiseTrustGain: 3,
  servePay: 1.2,
  scrutinyPay: 1.0,
  seatPay: 0.12,
  borderScare: 0.1,
  needOdds: 0.2,
  favorPay: 0.8,
  backerDrift: 7,
  backerPay: 19,
  backerSnaps: 24,
  unrest: { republic: 0, monarchy: 0.6, oneparty: 0.8, dictatorship: 1.3, junta: 1.0, theocracy: 0.5, council: 0, crowned: 0 },   // anger added to every region each year
  drive: { republic: 0, monarchy: 0.05, oneparty: 0.1, dictatorship: 0.14, junta: 0.08, theocracy: 0.05, council: 0, crowned: 0.02 },  // how much easier the National Program is
  revolt: 34,               // average anger where a revolution becomes possible
  strikeOdds: 0.06,
  crisisBase: 0.9,
  crisisOwn: 2.4,
  crisisHelp: 1.5,
  rally: 5.5,
  trustFade: 0.13,
  speechPay: 0.9,
  crisisLuck: 0.55,
  extremeDrag: 5,
  courtMood: 16,
  plotArmy: 24,
  coupArmy: 40,
  coupAlone: 65,          // army support at which generals move without anyone else on board
  coupRegion: 0.02, coupCapital: 0.08, coupWarned: 0.15, // odds for each region you lead, for the capital, and lost if someone talks
  war: { riseArmy: 26, base: [9, 9.5], armyPer: 9, perBlock: 0.45, popPer: 9, nerve: 1.2, raise: 3.4, raiseAbroad: 3, dig: 1.18, walls: 2, clear: 1.12, luck: 0.15, fed: 1.25, hungry: 0.82, visit: 1.2, leak: 1.14, trench: 1.14, wagons: 2, draft: 4, traitor: 46, weary: 3, serve: 1.3, win: 3, winLead: 6, us: 8.5, them: 18.5, threat: 0.045, attack: 0.55, eager: 3.4, treason: 0.8 }, // riseArmy = army support needed to start one, raise = soldiers a whole country sends per half-year, dig = how much holding helps, walls = how much more the capital holds in the first half-year of a civil war, clear = how lopsided a fight must be to end, luck = how far a battle can swing, wagons = armies the Money job can feed for free
  hit: { kill: 0.1, wound: 0.4, caught: { kill: 0.3, wound: 0.4, miss: 0.5 }, plan: 50, trail: 85, watch: 0.14, nerve: 0.4 }, // assassination: odds of each result, of being caught on the spot, how much proof the plan and the shot leave, and how sharp Interior is
  // the junta. Troops come in blocks of 4,000. perHead = blocks per player when it starts, room = how many the country can pay for,
  // wait = years between demands, colonels = blocks that belong to nobody and lean with public opinion
  junta: { perHead: 4, edge: 1, room: 18, perCoin: 2, wait: 3, colonels: 3, lure: 0.34, first: 2, last: 6, vow: 4, grace: 2, nerve: 0.9 },
  // religious rule. Favor (0 to 100) is how much the church likes you. warn = below this the leader is denounced, safe = where a denounced leader has
  // to be a year later, tire = favor a leader loses every year, bless = how many of the seven elders a law needs, bar = years a heretic can't lead
  church: { warn: 35, safe: 40, tire: 5, obey: 11, refuse: 15, gold: 1.3, donate: 15, tithe: 8, pray: 9, miracle: 24, trail: 58, stick: 25, miss: 18, bar: 3, elders: 7, bless: 4, ease: 2.5 },
  // the council. fail and pass = what a vote does to the gridlock meter (0 to 100), half = where it drops to if the council survives, motions = how many it hears a year,
  // off = years without a vote when voted off, trail = proof a secret bloc leaves behind every year
  council: { fail: 20, pass: 10, half: 50, motions: 3, off: 2, trail: 24, sell: 38, nerve: 3.1 },
  // the crown in a constitutional monarchy. pop = how popular it is, 0 to 100. Levels of royal power run from -2 (ceremonial) to 3 (a full monarchy again)
  crown: { start: 57, rest: 52, title: 9, luck: 24, flop: 25, scandal: 0.45, wait: 4, call: 4, law: 29, army: 90 },
  // prison. trust and inf = what a won pastime is worth, big = how much more the risky ones pay, letter = trust from the papers under each press law,
  // friends = visits before a guard or cellmate pays you back, slip = trust lost when a smuggled letter is found
  cell: { trust: 3, inf: 4, big: 1.6, letter: [3, 2.6, 1.5, 0.7, 0.2], friends: 2, slip: 4 },
  thiefTrail: 9,          // how much louder each theft is than the one before
};
