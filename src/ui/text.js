// Every word the plain version shows for moves, laws, agendas and party names.
import { COUNTRIES, REGIONS, FOES, PROGRAMS, LAWS } from '../rules/data.js';
export const JOB = { leader: 'President', treasury: 'Treasury', foreign: 'Foreign Affairs', war: 'War', interior: 'Interior', opposition: 'Opposition', crown: 'The crown' };
export const BLOC = { workers: 'Workers', landowners: 'Landowners', business: 'Business', army: 'The army', church: 'The church', city: 'City middle class' };
export const jobName = (j, g) => j === 'crown' ? 'Monarch' : j === 'leader' ? { republic: 'President', monarchy: 'Monarch', oneparty: 'Party chairman', dictatorship: 'Dictator', junta: 'Junta leader', theocracy: 'Religious ruler', council: 'Council chair', crowned: 'President' }[g] || 'Leader' : j === 'opposition' ? { republic: 'Opposition', monarchy: 'Out of office', oneparty: 'Sidelined wing', dictatorship: 'Banned opposition', junta: 'Out of the cabinet', theocracy: 'Out of office', council: 'Council member' }[g] || 'Opposition' : JOB[j];
export const GOV = { republic: 'Republic', monarchy: 'Monarchy', oneparty: 'One-party state', dictatorship: 'Dictatorship', junta: 'Junta', theocracy: 'Religious rule', council: 'Council republic', crowned: 'Constitutional monarchy' };
export const HOW = {
  republic: 'Congress votes on everything. The president breaks ties, can veto, and can\'t serve two terms in a row.',
  monarchy: 'The crown decides which bills become law. The council can delay a decree by one year. Favor gets you influence, and maybe the throne.',
  oneparty: 'Everyone is a wing of one party. The party congress votes, and party regulars follow the chairman. The wings can throw the chairman out.',
  dictatorship: 'The dictator rules by decree. Everyone else answers at the yearly address. The dictator has to keep three backers happy.',
  junta: 'The army runs the country, and votes are counted in troops. Whoever has more troops than the leader can demand the job. The leader steps down, or it is civil war. Elections are promised for a certain year.',
  crowned: 'Two people at the top. The president is elected and runs the government. The monarch has no seats, breaks ties, picks the War minister, and gets one royal power a year: a title, an early election, or holding a law back. Each can try to get rid of the other.',
  council: 'One player, one vote. The chair moves to the next person every year, votes last, and breaks ties. The council votes on who gets each ministry. Failed votes fill the gridlock meter, and when it\'s full, the public decides between the council and one strong leader.',
  theocracy: 'The church approves the leader. Everyone speaks for or against a bill, the leader decides, and seven elders bless it or refuse. Lose the church\'s favor and you get one year to win it back. After that, the job goes to whoever the church likes most.',
};
export const ARTICLE = {
  rule: ['Who leads', { elected: 'An elected president', crown: 'A crowned monarch', party: 'The chairman of the only party', strongman: 'Whoever holds the army', officers: 'A council of officers', faith: 'Whoever the church approves', council: 'Everyone, taking turns', charter: 'A president, under a crown' }],
  term: ['President\'s term', { 4: '4 years', 6: '6 years' }],
  apportion: ['Seats in congress', { population: 'By population', equal: 'Equal per region' }],
  army: ['The army answers to', { leader: 'The president', minister: 'The War minister', regions: 'The regions' }],
  power: ['Power sits with', { central: 'The capital', 'self-rule': 'The regions' }],
  rights: ['Rights', { free: 'Free press, free votes', limited: 'Some limits', few: 'Few rights' }],
  courts: ['Courts', { independent: 'Independent', appointed: 'Picked by the government' }],
};
// verb: [label, what it does, year it unlocks]
export const MOVE = {
  build: ['Build influence', 'Gain influence in one region. More influence means more seats.', 1],
  court: ['Win over a group', 'One voting group warms to you.', 1],
  investigate: ['Investigate someone', 'Look for proof of what a rival really did.', 1],
  joint: ['Joint project', 'Pays both of you well, but only if you both choose it.', 1],
  steal: ['Steal public money', 'One coin for your secret fund. Each theft leaves more evidence than the last, and getting caught costs you every coin.', 1],
  negotiate: ['Negotiate a loan', 'Borrow from a friendly country. One more coin to spend, more debt.', 1],
  audit: ['Audit the books', 'Look for thieves in every ministry at once.', 1],
  spy: ['Tap a phone', 'Hear what they really want, read their private messages this year, and maybe find proof. You can be caught.', 2],
  generals: ['Court the generals', 'Gain support in the army.', 2],
  split: ['Leave your party', 'Walk out and lead your own party again.', 1],
  plot: ['Plot a coup', 'Needs army support. In the fall you can ask people to join you. Leaves strong evidence.', 3],
  enlist: ['Raise troops', 'About 4,000 more soldiers in a region where people listen to you, or 8,000 where you lead.', 1],
  lure: ['Lure someone\'s troops', 'Win over up to 8,000 of their soldiers. Army support helps, and so does a stolen coin.', 1],
  scheme: ['Plan an assassination', 'It takes a year to prepare, and Interior may hear about it. One try a game, and nobody can be targeted twice.', 3],
  recover: ['Recover', 'You were shot. No free move until July.', 1],
  speech: ['Give a speech', 'Raise trust, or nudge a vote.', 1],
  rally: ['Hold a rally', 'Gain influence in one region.', 1],
  sway: ['Work the hallways', 'Bring about 7 independents to your side of a bill.', 1],
  help: ['Tackle the crisis', 'Best done by the minister in charge. Anyone can help.', 1],
  'force answer': ['Demand an answer', 'Make someone in government explain themselves in public.', 1],
  protest: ['Lead a protest', 'Works best where people are angry.', 1],
  counterplan: ['Present your own plan', 'Pays most when the government is struggling.', 1],
  shadow: ['Name yourself shadow minister', 'Head start if you ever get that job.', 1],
  leak: ['Leak evidence', 'Give what you found to the papers.', 1],
  fire: ['Fire a minister', 'They join the opposition, and remember it.', 1],
  smear: ['Spread a false story', 'Hurts a rival if believed. Hurts you if not.', 2],
  arrest: ['Arrest someone', 'Independent courts want strong evidence.', 2],
  bribe: ['Bribe independents', 'Costs a stolen coin. About 13 votes.', 2],
  sabotage: ['Make the crisis worse', 'Quietly. Leaves evidence.', 2],
  emergency: ['Declare an emergency', 'Pass one bill by decree. People resent it.', 2],
  flatter: ['Flatter the leader', 'Win favor. Costs a little public trust.', 1],
  worship: ['Be seen in church', 'Win some favor with the church. Free, and good for the soul.', 1],
  donate: ['Give the church a coin', 'From your secret fund. A lot of favor, and nobody asks where it came from.', 1],
  tithe: ['Send the church public money', 'Some favor for you, more debt for the country, a little less trust.', 1],
  miracle: ['Fake a miracle', 'A big jump in favor, and a crowd. Once a game. It leaves evidence, and if that comes out you\'re finished with the church.', 1],
  heresy: ['Accuse someone of heresy', 'It sticks if you have proof of something, or if the church likes you more than them. If it doesn\'t, you lose favor. The elders hear one case a year. A leader gets a year\'s warning first.', 1],
  challenge: ['Challenge the chairman', 'Win a majority of the party congress and take the job.', 1],
  accuse: ['Accuse someone of plotting', 'Pays if they are. Costs you favor if they aren\'t.', 1],
  purge: ['Have someone taken away', 'Prison, no evidence needed. If they were innocent, people notice.', 1],
  abdicate: ['Give up the throne', 'Keep everything but the crown. Die on the throne and you start over.', 1],
  dismiss: ['Fire the president', 'Works if the crown is more popular than they are, give or take. If it fails, congress votes on whether to have a crown.', 1],
  alone: ['Take emergency powers', 'Next year you decide every bill and the budget alone. Then you give the powers back, or you don\'t.', 1],
  dissolve: ['Shut down congress', 'The army picks: the crown or the constitution. Win and you rule for real. Lose and you\'re off the throne.', 1],
  convention: ['Call a convention', 'Two-thirds of players can agree on a new kind of government.', 1],
  impeach: ['Move to impeach', 'Needs 60 votes and a public scandal. The worse the scandal, the more independents join in.', 1],
  coup: ['Launch the coup', 'You need army support, and friends help. Win and you decide what kind of country this is. Fail and you go to prison.', 3],
  demand: ['Demand the top job', 'You have more troops than the leader. They step down, or it is civil war.', 1],
  strike: ['Go through with it', 'About half miss, 4 in 10 wound, 1 in 10 kill. You may be caught on the spot, and it leaves strong evidence either way.', 3],
  rise: ['Start a civil war', 'Your regions take up arms. Everyone picks a side, and nothing else happens until one side wins. Once a game.', 3],
  rest: ['Sit in a cell', 'You are in prison this year.', 1],
};
const cap = x => x[0].toUpperCase() + x.slice(1);

export const GOAL = { land: ['Take land', 'Hold their border land for a full year. It becomes a region of yours, and it will hate you for ten years.'], money: ['Make them pay', 'Take any one of their regions, then send the bill.'], friend: ['Change their government', 'Take their capital. The next government will be very friendly.'], glory: ['Teach them a lesson', 'Take any one of their regions and come home to a parade.'], defend: ['Throw them out', 'Get every region back and break their nerve.'] };
export const CROWN = { up: 'Give the crown more power', down: 'Cut the crown\'s money and power', depose: 'Make the monarch step down', abolish: 'Abolish the crown' }, crownBill = b => b.royal ? CROWN[b.royal > 0 ? 'up' : 'down'] : b.depose ? CROWN.depose : b.abolish ? CROWN.abolish : null;
export const ROYAL = ['Ceremonial only: no royal powers', 'Short of money: one royal power every other year', 'One royal power a year', 'Two royal powers a year', 'Two a year, and a law can be held back twice', 'A kingdom in full']; // levels -2 to 3
export const billShort = b => crownBill(b) ? 'The crown' : b.war != null ? 'War' : b.repealBan ? 'Terms' : LAWS[b.law].name;
export const billName = (s, b) => { if (b.war != null) return `War on ${COUNTRIES[b.war].name}: ${GOAL[b.goal][0].toLowerCase()}`; if (b.repealBan) return 'Let presidents serve back-to-back terms'; if (crownBill(b)) return crownBill(b); const now = b.now ?? s.laws[b.law]; return `${LAWS[b.law].name}: ${LAWS[b.law].settings[now]} → ${LAWS[b.law].settings[now + b.dir] ?? 'done'}`; };
export function target(s, m) { // the "who or where" of a move, in words
  const n = i => s.players[i].name;
  if (m.do === 'sway' || m.do === 'bribe' || (m.do === 'speech' && m.bill != null)) return `${m.dir > 0 ? 'For' : 'Against'} "${s.bills[m.bill] ? billName(s, s.bills[m.bill]) : 'a bill'}"`;
  if (m.do === 'speech') return 'To the whole country';
  if (m.gov) return GOV[m.gov];
  if (m.who != null) return n(m.who); if (m.region != null) return `${s.regions[m.region].name} (${REGIONS[m.region].kind}, ${REGIONS[m.region].pop}% of people)`;
  if (m.bloc) return BLOC[m.bloc]; if (m.country != null) return COUNTRIES[m.country].name; if (m.job) return JOB[m.job];
  if (m.problem != null) return cap(s.problems[m.problem]?.type || 'crisis');
  if (m.evidence != null) { const e = s.evidence.find(x => x.id === m.evidence); return e ? `${n(e.about)}: ${ACT[e.act]}` : 'A story'; }
  return '';
}
export const ACT = { steal: 'stealing public money', plot: 'plotting a coup', bribe: 'dealing in votes', smear: 'planting false stories', sabotage: 'sabotaging a crisis', treason: 'helping the enemy', blackmail: 'blackmail', scheme: 'planning an assassination', hit: 'an assassination attempt', miracle: 'faking a miracle', bloc: 'voting in a secret bloc' };
export const DUTY = {
  crown: ['Royal powers', 'One a year, unless congress changes that. If you use it now, you can\'t hold a law back in the fall.'],
  leader: ['National Program', 'Pick the big project the government works on. Three steps to finish.'],
  treasury: ['The budget', 'Set taxes, borrow if you must, and move up to three coins.'],
  foreign: ['Foreign policy', 'Pick one country to court or pressure.'],
  war: ['The army', 'Pick this year\'s focus.'],
  interior: ['Police posture', 'Crackdowns quiet things now and build anger for later.'],
  opposition: ['Who to watch', 'You earn more if they really are failing.'],
};
export function dutyLabel(s, d) {
  if (d.royal !== undefined) return d.royal === 'title' ? `Give ${s.players[d.who].name} a title` : d.royal === 'election' ? 'Call an early election' : 'Save it for the fall';
  if (d.program) { const p = PROGRAMS[d.program]; return `${cap(d.program)}: ${p.regions.map(i => REGIONS[i].name).join(', ')}. Pleases ${BLOC[p.bloc].toLowerCase()}`; }
  if (d.posture) return { light: 'Light touch', normal: 'Normal', crackdown: 'Crackdown' }[d.posture];
  if (d.focus) return { train: 'Train', expand: 'Expand (costs money)', modernize: 'Modernize (helps growth)', cut: 'Cut back (saves money, angers the army)' }[d.focus];
  if (d.stance) return `${cap(d.stance)} ${COUNTRIES[d.country].name}`;
  if (d.target === 'job') return `${jobName(d.id, s.government)}${(h => h ? ` (${h.name})` : '')(s.players.find(p => p.job === d.id))}`;
  if (d.target === 'region') return s.regions[d.id].name; if (d.target === 'law') return `The law on ${LAWS[d.id].name.toLowerCase()}`;
  return '';
}
export const QUIZ = [
  ['A factory owner is getting rich. You:', 'e', [['Congratulate him', 0.6], ['Tax him', -0.2], ['Take the factory', -0.7]]],
  ['A newspaper prints a rude cartoon of you. You:', 'p', [['Frame it', -0.6], ['Sue, politely', 0.2], ['Visit the editor at night', 0.7]]],
  ['The harvest fails. Who fixes it?', 'e', [['The market', 0.6], ['The town', -0.2], ['The state granary', -0.7]]],
  ['Someone wants to vote. You ask:', 'p', [['Nothing', -0.6], ['What they own', 0.2], ['Who they\'ll vote for', 0.7]]],
];
// First 80 names. Still to be checked against real parties before a public release.
export const NAMES = {
  sl: [['The Committee for More Committees', 'Everyone Gets a Turn', 'The Potluck Party', 'Neighbors Against Fences', 'The Strongly Worded Letter League', 'Friends of the Suggestion Box'], ['The Meeting Will Continue Until Consensus', 'No Bosses (See Our Boss for Details)', 'The Union of Unions of Unions', 'What\'s Yours Is Ours', 'The Front for Fewer Fronts', 'The Spontaneous Uprising (Tuesdays at Six)']],
  so: [['The Fair Shares Bureau', 'The Party of the Long Queue', 'The Ministry of Nice Things', 'Forms in Triplicate', 'The Five-Year Plan (Year Nine)', 'Everything Is Handled'], ['The Voluntary Obedience League', 'The People\'s Party (People Not Consulted)', 'The Glorious Shortage', 'The Boot Appreciation Society', 'The Unanimous Vote', 'Smile, Comrade, We Can See You']],
  ml: [['The Leave Me Alone Party', 'The Toll Road Alliance', 'Free Lunch (Terms Apply)', 'Friends of the Loophole', 'The Invisible Hand Society', 'Buyer Beware'], ['The Party of No Party', 'Privatize the Sidewalk', 'Taxes Are Rude', 'The Every Man for Himself Coalition', 'The Moon Is for Sale', 'My Land, My Navy']],
  mo: [['Law, Order and Dividends', 'The Firm Handshake Party', 'Respectable People Only', 'The Quarterly Report', 'The Sensible Hat Society', 'Business as Usual'], ['The Shareholders\' Militia', 'Curfew and Commerce', 'The Company Town Party', 'Peace Through Invoices', 'Trespassers Will Be Governed', 'The Golden Fence']],
  c: ['The Party of Further Study', 'Both Sides United', 'The Firm Maybe', 'Moderates, Within Reason', 'The Party of Reasonable Concern', 'Let\'s Not Get Carried Away', 'The Middle of the Road (Under Construction)', 'We\'ll Circle Back'],
  merge: ['The Coalition of Temporary Friends', 'The Marriage of Convenience', 'Enemies of Our Enemies', 'The Awkward Alliance', 'The Two-Headed Party', 'Agree to Disagree', 'Strange Bedfellows United', 'The Party We Swore We\'d Never Join'],
  split: ['The Injured Party', 'We Quit First', 'The Principled Exit', 'The Party of One (or More)'],
};
// A made-up faith about the sun, so the jokes land on politicians and never on anybody's religion.
export const CREEDS = ['The Church of the Noonday Sun', 'The Order of the Long Candle', 'The Assembly of the Bright Morning', 'The Fellowship of Good Weather', 'The Temple of the Warm Side', 'The Society of the Second Sunrise', 'The Keepers of the Last Match', 'The Congregation of the Open Window'];
export function namesFor(p, used, n = 3, rnd = Math.random) {
  const far = Math.hypot(p.e, p.p), pool = far < 0.25 ? NAMES.c : NAMES[(p.e < 0 ? 's' : 'm') + (p.p < 0 ? 'l' : 'o')][far > 0.65 ? 1 : 0];
  const near = pool.filter(x => !used.includes(x)), rest = NAMES.c.filter(x => !used.includes(x) && !near.includes(x)), out = [];
  while (out.length < n && near.length + rest.length) { const l = near.length ? near : rest; out.push(l.splice(Math.floor(rnd() * l.length), 1)[0]); }
  return out;
}

// Civil war: what each job can order. [label, what it does]
export const SIDE = ['the government', 'the rebels', 'nobody'];
export const WARJOB = { leader: 'Leader', war: 'War', treasury: 'Money', foreign: 'Weapons', interior: 'Home front', neutral: 'Neutral' };
export const WAROLE = { leader: 'You lead {side}', war: 'You run the army of {side}', treasury: 'You pay for the war', foreign: 'You find the weapons', interior: 'You keep the home front together', neutral: 'You stay out of it' };
export const ORDER = {
  plans: ['Run the fronts', 'Place new soldiers, move armies, attack.'],
  inspire: ['Speak to the troops', 'Morale goes up everywhere.'], visit: ['Visit the front', 'Your army in {where} fights a fifth harder this half-year. If it loses, you might get hurt.'], draft: ['Call a draft', '4,000 new soldiers next half-year. Morale and trust drop, and your regions get angrier.'], amnesty: ['Offer amnesty', 'Their morale drops as people think about going home.'], yield: ['Give up', 'The war ends and the other side wins.'],
  save: ['Make do', 'Costs nothing. Feeds two armies.'], bonds: ['Sell war bonds', 'Feeds three armies. More debt.'], print: ['Print money', 'Feeds four. Prices jump and morale slips.'], seize: ['Seize property', 'Feeds four. Your own regions and every business owner resent it.'], steal: ['Skim from the war chest', 'One coin for you, and only one army eats. Morale drops, and it leaves evidence.'],
  arms: ['Bargain with {who}', 'If they say yes, you get volunteers and rifles next half-year.'], block: ['Cut off their suppliers', 'The other side has a much harder time getting foreign help this half-year.'],
  calm: ['Keep your regions calm', 'Morale goes up and anger goes down behind your lines.'], spy: ['Count their soldiers', 'Next half-year your side sees exactly how big their armies are.'], hunt: ['Hunt for spies', 'Catches about half of anyone working against you, and protects your bridges.'], bridge: ['Blow the bridges out of {where}', 'Works about two times in three. Their army there can\'t move or attack this half-year.'], stir: ['Stir up {where}', 'It might come over to you without a fight. Best where people already like your side and few soldiers are watching.'],
  support: ['Back the war', 'Morale goes up. People like you a little more.'], oppose: ['Lead the peace movement', 'Morale drops and pressure for peace goes up. At 100, both sides have to stop. People love you for it if the war is going badly.'], betray: ['Secretly help the enemy', 'Three coins if you get away with it. You get caught 80% of the time: prison, every coin gone, and nobody trusts you.'], terms: ['Ask for peace', 'If they hold none of our land, it\'s a truce. If they do, we lose.'], rest: ['Sit in a cell', 'You are in prison.'],
  switch: ['Change sides', 'You take some troops with you. You can only do it once, and you can be caught.'],
  shelter: ['Shelter refugees', 'Gain influence at home, and trust.'], sell: ['Sell supplies to {side}', 'More soldiers for them, and maybe a coin for you. Sell to both and you earn more, but people find out more often.'], calls: ['March for peace', 'Both sides lose heart, and pressure for peace goes up. At 100, they have to talk.'], join: ['Join {side}', 'You bring your army support with you.'],
  report: ['Report from {where}', 'If there\'s a battle there, everyone reads about it. Tell the truth and people trust you more. Pick a side and its morale goes up, but you can get caught lying.'],
};
export const DEAL = { debt: ['A loan', 'You pay them back after the war.'], trade: ['A region\'s trade', 'They say yes more often. After the war, one of your biggest regions gets poorer.'] };
export const FATE = { pardon: ['Pardon', 'Anger cools and history likes you for it. They keep most of what they had.'], weaken: ['Break their power', 'They lose much of their influence and their army. Their regions resent it.'], exile: ['Exile for three years', 'They lose over half their influence and can\'t act. Their regions are furious.'] };
export const FWAROLE = { leader: 'You lead a country at war', war: 'You run the army', treasury: 'You pay for the war', foreign: 'You find the weapons', interior: 'You keep the home front together', watcher: 'You aren\'t in the war cabinet', prison: 'You are in prison' };
export const PRIZE = { land: ['Their border land', 'A ninth region. It sends people to congress and resents you for about ten years.'], money: ['Money', 'A big chunk of the national debt disappears.'], friend: ['A friendly government', 'They like you for good, and trade grows.'], trade: ['Trade rights', 'Growth jumps and more people find work.'], glory: ['A parade', 'Voters trust you and your ministers more.'] };
export const deedWord = (k, q = 1) => ({ program: 'the great public works', crisis: q > 0 ? 'keeping calm in a crisis' : 'crises left to burn', 'joint project': 'building with rivals', law: 'laws that lasted', whip: 'counting votes', elected: 'taking the top job', scrutiny: 'never letting the government rest', power: q > 0 ? 'a big party' : 'a shrinking party', smear: q > 0 ? 'false stories that stuck' : 'stories that weren\'t true', audit: 'checking the books', 'prison wit': 'keeping busy in prison', 'war reports': 'telling people about the war', 'sabotage behind the lines': 'blowing up bridges', 'the inside job': 'working for the other side all along', 'letters from prison': 'letters from prison', challenge: 'taking over the party', counterplan: 'having a better plan', 'false arrest': 'arresting the wrong person', impeached: 'being impeached', impeachment: 'removing a president', justice: 'locking up crooks', loan: 'getting loans', protest: 'leading protests', 'ready army': 'an army that was ready', savings: 'saving money', shadow: 'knowing the job before they had it', speech: 'good speeches', constitution: 'writing the constitution', republic: 'standing up for the republic', loyal: 'staying loyal', wound: 'taking a bullet', scandal: 'getting caught', 'broke word': 'broken promises', coup: 'one very long night', liberator: 'giving the country back', 'failed coup': 'a coup that lasted an afternoon', 'kept word': 'keeping promises', treaty: 'trade deals', exposed: 'exposing crooks', funding: 'finding the money', leverage: 'knowing where the bodies are buried', favor: 'staying in the right people\'s good graces', flattery: 'saying the right things', objected: 'standing up at the address', overthrown: 'being shown the door', ousted: 'losing the party', purge: 'knocks on doors at night', accused: 'pointing fingers', convention: 'a new constitution', revolution: 'the crowd in the square', abdicated: 'knowing when to leave', war: 'doing their part in the war', 'won war': 'winning the civil war', 'lost war': 'losing the civil war', victories: 'winning battles', weapons: 'knowing who sells rifles', uprising: 'raising a town without a shot', shelter: 'taking people in', 'kept the promise': 'giving the country back when they said they would', 'broke the promise': 'elections that never came', demand: 'having more troops than the boss', 'stepped down': 'stepping aside without a shot', 'lured troops': 'other people\'s soldiers', 'war trade': 'selling boots to anyone', 'peace talk': 'asking everyone to stop', turncoat: 'changing coats', mercy: 'forgiving their enemies', rising: 'starting it', caught: 'a suitcase at the front line', 'stayed out': 'staying out of it', 'won abroad': 'winning a war abroad', 'lost abroad': 'losing a war abroad', treason: 'selling out the army', 'against the war': 'speaking out against the war', peace: 'keeping the neighbors home', survived: 'being hard to kill', 'cast out': 'losing the church', 'defied the church': 'telling the elders no', forgiven: 'a very good apology', donation: 'a new cathedral roof', devotion: 'sitting in the front row', miracle: 'a miracle', 'heresy trial': 'finding heretics', heresy: 'being called a heretic', 'false accusation': 'accusing the wrong person', 'brought down the church': 'ending religious rule', assassin: 'one bad shot', 'won a ministry': 'being voted into the cabinet', motions: 'getting motions passed', 'voted off': 'being voted off the council', resisted: 'carrying a chair out with someone in it', usurper: 'not getting up when their year was over', 'thrown out': 'being carried out in a chair', 'strong leader': 'one very good offer to the public', crowned: 'wearing the crown', titles: 'handing out titles', 'called an election': 'calling elections nobody asked for', 'held a law': 'not signing things', 'fired the president': 'firing a president', 'fired by the crown': 'being fired by a monarch', 'failed grab': 'a speech from an empty balcony', 'took it all back': 'being a real monarch again', 'gave it back': 'giving the powers back on time', loved: 'waving from balconies', deposed: 'losing the crown', 'ended the crown': 'turning a palace into a museum', 'survived the vote': 'being too popular to abolish', 'approved heir': 'being next in line' })[k] || k; // what history remembers you for
