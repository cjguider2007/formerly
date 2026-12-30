// The rules of Formerly a Republic (stage 1, republic). No graphics, no network.
// State is plain JSON. Every function that changes it takes the state first.
// Randomness comes from state.seed, so the same choices always give the same game.
import { PASTIMES, JOBS, SLOTS, BLOCS, REGIONS, HOME, FOES, GOALS, COUNTRIES, LAWS, ARTICLES, PROGRAMS, AGENDAS, MIXES, TUNE, GOV_OF, BACKERS, SLOT_OF, NEEDS } from './data.js';

import * as W from './war.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const copy = o => { if (o === null || typeof o !== 'object') return o; if (Array.isArray(o)) return o.map(copy); const n = {}; for (const k in o) n[k] = copy(o[k]); return n; };
const lv = (s, k) => s.laws[k] / 2; // a law on the 0 to 2 scale most formulas use
const sum = a => a.reduce((x, y) => x + y, 0);
const mean = a => a.length ? sum(a) / a.length : 0;
export const ours = s => s.regions.filter(r => r.lost == null); // a region lost in a war is out of the game until the end
export function rand(s) {
  s.seed = (s.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (s, a) => a[Math.floor(rand(s) * a.length)];
export const P = (s, id) => s.players[id];
export const holder = (s, job) => s.players.find(p => p.job === job) || null;
export const leader = s => holder(s, 'leader');
export const partyOf = (s, p) => s.parties.find(q => q.id === p.party);
export const dist = (a, b) => Math.sqrt((a.e - b.e) * (a.e - b.e) + (a.p - b.p) * (a.p - b.p)) // not hypot: browsers must agree to the last digit;
export const note = (s, kind, text, extra = {}) => s.log.push({ year: s.year, kind, text, ...extra });
export const trust = (s, p, d) => { p.trust = clamp(p.trust + d, 0, 100); };
const nudge = (p, e, q) => { p.e = clamp(p.e + e, -1, 1); p.p = clamp(p.p + q, -1, 1); };
export const elected = s => s.government === 'republic' || s.government === 'crowned'; // congress makes the laws and a president is voted in
const favor = (s, p, d) => { if (s.government !== 'republic' && !s.council && (s.crown ? p.id !== s.crown.id : p.job !== 'leader' || s.church)) s.favor[p.id] = clamp(s.favor[p.id] + d, 0, 100); };
export const mood = (s, bloc, p, d) => { s.blocs[bloc].mood[p.id] += d; };
export const gain = (r, p, d) => { if (d > 0 && p.sympathy) d *= 1.5; // people help someone who was nearly, or actually, killed
  r.inf[p.id] = Math.max(0, r.inf[p.id] + d); };
// ---------------------------------------------------------------- the junta: who commands what
// s.units[player][region] = blocks of 4,000 troops. Only exists while the army runs the country. Everyone can see it on the map.
const J = TUNE.junta;
export const blocks = (s, p) => s.units ? sum(s.units[typeof p === 'number' ? p : p.id].map(x => x || 0)) : 0;
const station = (s, p, i, n) => { const u = s.units[p.id]; u[i] = Math.max(0, (u[i] || 0) + n); };
const barracks = (s, p) => s.regions.map((_, i) => i).filter(i => s.regions[i].lost == null).sort((a, b) => s.regions[b].inf[p.id] - s.regions[a].inf[p.id] || a - b); // where a player's troops like to be, best first
export function disband(s, p, n) { // takes away up to n blocks, from the biggest pile down. Returns the regions they came from
  const out = []; for (; n > 0 && blocks(s, p) > 0; n--) { const u = s.units[p.id]; let b = -1; u.forEach((x, i) => { if (x > 0 && (b < 0 || x > u[b])) b = i; }); u[b]--; out.push(b); } return out;
}
export const moveBlocks = (s, from, to, n) => { const l = disband(s, from, n); l.forEach(i => station(s, to, i, 1)); return l.length; };
function deal(s, boss) { // the army is split up when a junta takes over
  const w = s.players.map(p => p.army + 8 + p.seats * 0.2), n = allot(s.players.length * J.perHead, w).map(x => Math.max(1, x)); n[boss.id] = Math.max(n[boss.id], Math.max(...n.filter((_, i) => i !== boss.id)) + J.edge);
  s.units = s.players.map(() => s.regions.map(() => 0)); s.players.forEach(p => { const at = barracks(s, p).slice(0, 3); for (let k = 0; k < n[p.id]; k++) station(s, p, at[k % at.length], 1); });
}
function payday(s) { // the country can only pay for so many. The biggest army shrinks first
  const room = J.room + s.budget.army * J.perCoin; let gone = 0; while (sum(s.players.map(p => blocks(s, p))) > room) { disband(s, s.players.reduce((a, b) => blocks(s, b) > blocks(s, a) ? b : a), 1); gone++; }
  if (gone) note(s, 'need', `The army can't pay everyone. ${(gone * 4)},000 soldiers go home.`);
}
export const canFight = s => !s.war && s.start + s.years - s.year >= 3; // is there still time for a civil war?
export const demandFrom = s => Math.max(s.changed + 1, (s.demanded ?? -99) + J.wait); // the first year anyone may demand the top job again
export const canDemand = (s, p) => { const b = leader(s); return s.government === 'junta' && !!s.units && !!b && p.id !== b.id && canAct(s, p) && s.year >= demandFrom(s) && p.gifted !== s.year && blocks(s, p) > blocks(s, b); };
export const vowDue = s => s.government === 'junta' && !!s.vow && s.year >= s.vow.year;
export const vowYears = s => Array.from({ length: J.last - J.first + 1 }, (_, i) => i + J.first).filter(n => s.year + n < s.start + s.years);
// ---------------------------------------------------------------- the council: one player, one vote, and the chair moves on every year
// s.council = { order, grid, blocs, strong } while it governs. A player's ministry is p.desk, because the job itself is 'leader' during a year in the chair.
const K = TUNE.council;
export const muted = (s, p) => !!p.off && s.year >= p.off[0] && s.year < p.off[1]; // voted off, or in a bloc that got caught
const turnable = (s, p) => p.jailedUntil <= s.year && !p.lostJob;
export function chairs(s, n = 5) { // who sits in the chair next, starting after this year's
  const o = s.council.order, at = o.indexOf(leader(s)?.id ?? o[0]), l = []; for (let k = 1; k <= n; k++) l.push(o[(at + k) % o.length]); return l;
}
export function sitCouncil(s) { // January: everyone to their desk, and whoever has none fills in for the chair
  const c = s.council, b = leader(s), ps = s.players; if (!c.dealt) { c.dealt = true; const l = ps.filter(p => p !== b && canAct(s, p)); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } JOBS.forEach((j, i) => { if (l[i]) l[i].desk = j; }); if (l.length) note(s, 'council', 'The first ministries are handed out by drawing names from a hat.'); }
  ps.forEach(p => { if (!canAct(s, p)) p.desk = null; if (p !== b) p.job = p.desk || null; }); const spare = ps.filter(p => p !== b && !p.job && canAct(s, p)).sort((x, y) => y.trust - x.trust || x.id - y.id)[0]; if (b.desk && spare) spare.job = b.desk;
  ps.forEach(p => { if (!p.job) p.job = 'opposition'; if (JOBS.includes(p.job) && p.track.job !== p.job) p.track = { job: p.job, n: p.shadow === p.job ? 2 : 0 }; });
  s.promises.filter(q => q.open && q.kind === 'job').forEach(q => { q.open = false; q.lapsed = true; }); delete s.owed; delete s.vacancy; s.seatedMax = ps.filter(p => JOBS.includes(p.job)).length; s.phase = 'orders'; if (s.marching) W.march(s);
}
export function legalMotions(s, p) { // one a year: ask for a ministry, take one away, or vote someone off
  if (!s.council || !canAct(s, p) || muted(s, p)) return []; const o = [], others = s.players.filter(q => q !== p);
  JOBS.forEach(job => { if (p.desk !== job) o.push({ do: 'bid', job }); }); others.forEach(q => { if (q.desk) o.push({ do: 'oust', who: q.id }); if (s.year > s.changed && !muted(s, q) && s.players.length > 3) o.push({ do: 'expel', who: q.id }); }); return o;
}
const sameMotion = (a, b) => a.do === b.do && (a.job ?? null) === (b.job ?? null) && (a.who ?? null) === (b.who ?? null);
export const blocOf = (s, i) => (s.council?.blocs || []).find(b => b.members.includes(i)) || null;
export function makeBloc(s, a, b) { // a secret promise to always vote together
  if (!s.council || a === b) return false; const A = blocOf(s, a), B = blocOf(s, b); if (B || (A && A.members.length >= s.players.length - 2)) return false; if (A) A.members.push(b); else s.council.blocs.push({ members: [a, b], since: s.year }); s.stats.blocs = (s.stats.blocs || 0) + (A ? 0 : 1); return true;
}
export function blocVotes(s, acts, n) { // a bloc votes as one: most of it decides, and whoever started it breaks a tie. Whoever is in the chair votes last and is free that year.
  const c = leader(s)?.id; for (const b of s.council.blocs) { const l = b.members.filter(i => i !== c && s.players[i].jailedUntil <= s.year && !muted(s, P(s, i)) && acts[i]?.votes); for (let i = 0; i < n; i++) { const y = l.filter(k => acts[k].votes[i]).length, all = y * 2 > l.length || (y * 2 === l.length && !!acts[l[0]]?.votes[i]); l.forEach(k => { acts[k].votes[i] = all; }); } }
}
export function buyVote(s, a, b, k, want) { // a coin from one secret fund to another, for one vote
  const A = P(s, a), B = P(s, b), x = s.bills[k]; if (!s.council || !x || A.fund < 1 || a === b || !canAct(s, A) || !canAct(s, B)) return false; A.fund--; B.fund++; promise(s, { from: b, to: a, kind: 'vote', detail: { ...billDetail(x), want: want !== 'no', forced: true } });
  for (const [p, q] of [[A, B], [B, A]]) { leaveTrail(s, p, 'bribe', K.sell); s.evidence[s.evidence.length - 1].known.push(q.id); } legacy(A, 0.6, 'whip'); s.stats.bought = (s.stats.bought || 0) + 1; return true;
}
export const canStay = (s, p) => !!s.council && p.job === 'leader' && !p.stayed && s.year > s.changed && canAct(s, p);
// ---------------------------------------------------------------- constitutional monarchy: a crown above, an elected president below
// s.crown = { id, pop, since, level, heir, nominee, used, usedAt, called, held, sole, trial } while it lasts. The monarch's job is 'crown', and they have no seats.
const R = TUNE.crown;
export const monarch = s => s.crown ? P(s, s.crown.id) : null;
const adore = (s, d) => { s.crown.pop = clamp(s.crown.pop + d, 0, 100); };
export const royalLeft = s => { const c = s.crown; if (!c || c.level <= -2) return 0; if (c.level === -1) return (c.usedAt ?? -9) >= s.year - 1 ? 0 : 1; return Math.max(0, (c.level > 0 ? 2 : 1) - (c.used || 0)); }; // royal powers still open this year
const spend = s => { s.crown.used = (s.crown.used || 0) + 1; s.crown.usedAt = s.year; };
const billKey = b => b.war != null ? `war${b.war}${b.goal}` : b.royal ? `royal${b.royal}` : `${b.law}${b.dir}`;
export const canHold = (s, b) => { const h = s.crown?.held[billKey(b)]; return !!s.crown && royalLeft(s) > 0 && s.crown.sole !== s.year && (b.law != null || b.war != null) && (!h || s.year - h.y > 3 || (s.crown.level >= 2 && h.n < 2)); };
export const canCall = s => royalLeft(s) > 0 && s.year - (s.crown.called ?? -9) >= R.call && (s.year + 1 - s.start) % 2 !== 0; // every other December has an election anyway
const inLine = (s, p) => p.jailedUntil <= s.year && !p.lostJob;
function nextInLine(s, not = null, calm = false) { // the approved heir, or whoever congress can agree on in a hurry
  const c = s.crown, h = c.heir != null ? P(s, c.heir) : null; if (h && h.id !== not && inLine(s, h) && (h.job !== 'leader' || (c.take && !calm))) return h.id;
  const l = s.players.filter(p => p.id !== not && p.job !== 'leader'), ok = l.filter(p => inLine(s, p)); return (ok.length ? ok : l).reduce((a, b) => b.trust + b.seats * 0.4 > a.trust + a.seats * 0.4 ? b : a).id;
}
function enthrone(s, id, why) { // the crown lands on someone's head
  const c = s.crown, p = P(s, id); Object.assign(c, { id, since: s.year, heir: null, nominee: null, pop: clamp(R.start + (p.trust - 50) * 0.4, 38, 68), sole: null }); p.job = 'crown'; p.jailedUntil = Math.min(p.jailedUntil, s.year); p.desk = null; delete p.lostJob; s.independents += p.seats || 0; p.seats = 0; s.favor[id] = 50; legacy(p, 2.5, 'crowned'); if (why) note(s, 'crown', why, { about: id });
}
export function fixCrown(s) { // after a war or an arrest: is the crown still on a free head that isn't the president's?
  if (!s.crown) return; const p = monarch(s); if (p.job === 'leader' || p.jailedUntil > s.year) { if (p.job !== 'leader') p.job = 'opposition'; const id = nextInLine(s, p.id, true); enthrone(s, id, `The crown passes to ${P(s, id).name}.`); } else { p.job = 'crown'; s.independents += p.seats; p.seats = 0; }
}
function succession(s) { // December: has the throne come free?
  const c = s.crown, p = monarch(s), old = s.year - c.since > 9 && rand(s) < (s.year - c.since - 9) * 0.1; if (!old && !c.gone && !p.lostJob && p.jailedUntil <= s.year && p.job === 'crown') return;
  if (old && !c.gone && !p.lostJob) { note(s, 'death', `${p.name} dies on the throne after ${s.year - c.since} years.`); reborn(s, p); } delete c.gone; delete p.lostJob; p.job = 'opposition'; const named = c.heir, id = nextInLine(s, p.id), from = P(s, id).job; enthrone(s, id, named === id ? `${P(s, id).name}, the approved heir, wears the crown${from === 'leader' ? ' and gives up the presidency' : ''}.` : `Nobody approved is ready, so congress crowns ${P(s, id).name} in a hurry.`); if (named === id) s.crown.asHeir = true; else delete s.crown.asHeir;
}
export function armyOdds(s) { // would the soldiers follow the crown or the constitution?
  const c = monarch(s), b = leader(s), w = holder(s, 'war'), king = c.army + (w ? s.favor[w.id] * 0.25 + w.army * 0.4 : 12) + s.crown.pop * 0.5, law = (b ? b.army + b.trust * 0.5 : 10) + R.law + (s.articles.army === 'leader' ? 8 : 0); return clamp(0.5 + (king - law) / R.army, 0.08, 0.85);
}
function tryForAll(s, c, acts, why) { // the crown reaches for everything. True if the Session ends here
  note(s, 'crownwar', why, { about: c.id }); s.stats.grabs = (s.stats.grabs || 0) + 1; s.crown.sole = null; s.crown.soleAt = s.year; const b = leader(s);
  if (rand(s) < armyOdds(s)) { legacy(c, 5, 'took it all back'); trust(s, c, -10); if (b) { b.lostJob = true; legacy(b, -1.5, 'overthrown'); } s.stats.kinged = (s.stats.kinged || 0) + 1; s.takeover = { id: c.id, gov: 'monarchy' }; note(s, 'crownwar', `The army salutes ${c.name}. The constitution goes in a drawer.`, { about: c.id }); return 'won'; }
  legacy(c, -3, 'failed grab'); trust(s, c, -14); note(s, 'crownwar', `The soldiers stay in their barracks, and ${c.name} stands alone on the balcony.`, { about: c.id }); if (acts[c.id].fallback === 'war' && W.canRise(s, c)) return 'war'; s.crown.gone = true; s.crown.trial = true; return 'lost';
}
// ---------------------------------------------------------------- religious rule: the church approves the leader, and can change its mind
// s.church = { ask, warned, doubt } only exists while it rules. s.favor is how much it likes each player, leader included. s.faith = the religion's name, once chosen.
const C = TUNE.church;
const pious = s => s.players.filter(p => canAct(s, p) && !p.shunned && !(p.barred > s.year)); // who the church could put in charge
export const canMiracle = (s, p) => !!s.church && !p.miracle && !p.shunned;
export const canAccuse = (s, p, q) => !!s.church && q.id !== p.id && !(q.barred > s.year) && !p.shunned && (q.job !== 'leader' || !!s.church.warned || s.evidence.some(e => e.about === q.id && (e.public || e.known.includes(p.id)))); // against the leader: with proof, or once the church has turned
const proofOn = (s, p, q) => s.evidence.some(e => e.about === q.id && (e.public || e.known.includes(p.id)) && e.strength > 14);
export function askFor(s) { // what the church wants this year
  if (!s.church) return; const b = leader(s), out = [], add = (n, x) => { for (let i = 0; i < n; i++) out.push(x); };
  for (const l in LAWS) { const w = LAWS[l].likes.church || 0, dir = Math.sign(w); if (w && openLaw(s, l) && s.laws[l] + dir >= 0 && s.laws[l] + dir <= 4) add(l === 'religion' ? 3 : 1, { kind: 'law', law: l, dir }); }
  add(3, { kind: 'gold' }); for (const p of s.players) if (p.id !== b?.id && canAct(s, p) && s.favor[p.id] < 36 && s.year - p.arrestedIn > 2) add(2, { kind: 'arrest', who: p.id });
  s.church.ask = pick(s, out);
}
function answerChurch(s, boss, yes) { // the leader obeys the year's request, or doesn't
  const a = s.church.ask; if (!a) return; const q = a.kind === 'arrest' ? P(s, a.who) : null; if (q && !canAct(s, q)) { s.church.ask = null; return; } a.obeyed = !!yes; s.stats[yes ? 'obeyed' : 'refused'] = (s.stats[yes ? 'obeyed' : 'refused'] || 0) + 1;
  if (!yes) { favor(s, boss, -C.refuse); trust(s, boss, 3); legacy(boss, 1, 'defied the church'); note(s, 'church', `${boss.name} tells the elders no.`); return; }
  favor(s, boss, C.obey); if (a.kind === 'gold') { s.eco.debt += C.gold; mood(s, 'church', boss, 5); note(s, 'church', 'The cathedral gets a new roof, and the treasury gets the bill.'); }
  if (a.kind === 'law') { const to = s.laws[a.law] + a.dir; if (to >= 0 && to <= 4) { s.laws[a.law] = to; mood(s, 'church', boss, 5); mood(s, 'city', boss, -2); note(s, 'church', `By the church's wish. ${LAWS[a.law].name}: ${LAWS[a.law].settings[to]}.`); } }
  if (q) { q.jailedUntil = s.year + 1; q.arrestedIn = s.year; s.stats.arrests++; trust(s, boss, -3); s.regions.forEach(r => { r.buried += 3; }); note(s, 'arrest', `The church asks for ${q.name}, and ${boss.name} hands ${q.name} over until the new year.`, { about: q.id }); }
}
export function blessing(s, b, boss, votes, swing, roll = () => 0.5) { // seven elders look at one bill. Returns who lights a candle
  const like = b.war != null ? -1 : b.repealBan ? 0 : (LAWS[b.law].likes.church || 0) * b.dir * 1.1; let said = 0; s.players.forEach((p, i) => { if (votes[i] != null) said += (votes[i] ? 1.2 : -1.2) * s.favor[p.id] / 50; });
  return Array.from({ length: C.elders }, (_, k) => C.ease + like + (boss ? (s.favor[boss.id] - 50) * 0.16 : 0) + swing * 0.5 + said + (k - (C.elders - 1) / 2) * 2.2 + (roll() - 0.5) * 3 > 0);
}
function judge(s, boss) { // December: is the leader still in favor?
  if (!s.church || !boss || s.takeover || s.nextGov) return; const f = s.favor[boss.id];
  if (boss.shunned || boss.barred > s.year || (s.church.warned && s.church.warned < s.year && f < C.safe)) { const l = pious(s).filter(p => p.id !== boss.id), all = l.length ? l : s.players.filter(p => p.id !== boss.id), w = all.reduce((a, p) => s.favor[p.id] > s.favor[a.id] ? p : a); legacy(boss, -2.5, 'cast out'); s.stats.castOut = (s.stats.castOut || 0) + 1; boss.lostJob = true; s.takeover = { id: w.id, gov: 'theocracy' }; note(s, 'castout', `The church withdraws its approval. ${boss.name} is out, and the elders choose ${w.name}.`, { about: boss.id }); return; }
  if (s.church.warned === s.year) return; // denounced this very fall, by a heresy trial
  if (s.church.warned) { s.church.warned = null; legacy(boss, 2, 'forgiven'); note(s, 'church', `The elders forgive ${boss.name}. This time.`); }
  else if (f < C.warn) { s.church.warned = s.year; s.stats.warned = (s.stats.warned || 0) + 1; trust(s, boss, -4); note(s, 'warn', `The church denounces ${boss.name}. There is one year to win it back.`, { about: boss.id }); }
}
export const legacy = (p, d, why) => { p.legacy += d; if (p.job) { const k = p.job; (p.byJob ||= {})[k] = (p.byJob[k] || 0) + d; } p.deeds[why] = (p.deeds[why] || 0) + d; };

// ---------------------------------------------------------------- set-up
export function createGame({ names, seed = 1, mix = 'mixed', years = TUNE.years, start = 1920, quiz = [], all = false, hits = true, country = 'Halvoria', people = 'Halvorian' }) {
  if (names.length < 3 || names.length > 6) throw new Error('3 to 6 players');
  const s = {
    v: 3, seed: seed | 0, seed0: seed | 0, shuffle: Math.abs(seed | 0) % 997, start, year: start, years, phase: 'founding', over: null, government: 'republic',
    country, people, articles: null, govLog: [], favor: names.map(() => 50), heir: null, backers: Object.fromEntries(BACKERS.map(b => [b, 60])), paranoia: 0, reignStart: start, delayed: {}, needs: [], nextNeeds: [], asks: [], changed: start, hits, shots: [], shotAt: [], laws: Object.fromEntries(Object.keys(LAWS).map(k => [k, 2])), all,
    eco: { growth: 2.5, jobless: 6, prices: 2, debt: 35, boom: 0, tax: 1 },
    budget: { army: 2, police: 2, foreign: 1, program: 3, regions: 2 }, loans: 0,
    program: null, termEnds: null, lastLeader: null, banRepeal: true, emergency: 0,
    countries: COUNTRIES.map(c => ({ name: c.name, view: 50 })),
    problems: [], bills: [], promises: [], evidence: [], nextId: 1, log: [],
    stats: { programs: 0, crises: 0, handled: 0, coups: 0, arrests: 0, impeached: 0, broken: 0, kept: 0, lawsPassed: 0, moves1: {}, moves2: {} },
  };
  const homes = Array.from({ length: HOME }, (_, i) => i);
  for (let i = homes.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [homes[i], homes[j]] = [homes[j], homes[i]]; }
  const spot = names.map((_, i) => [clamp((rand(s) - 0.5) * 1.3, -1, 1), clamp((rand(s) - 0.5) * 1.3, -1, 1)].map((v, k) => quiz[i]?.[k ? 'p' : 'e'] ?? v)); // always roll, so agendas don't depend on the quiz
  s.players = names.map((name, id) => ({
    id, name, base: name, gen: 1, home: homes[id], job: null, party: id, seats: 0, trust: 50,
    e: spot[id][0], p: spot[id][1],
    fund: 0, legacy: 0, deeds: {}, track: {}, agenda: null, plot: 0, army: 10, jailedUntil: 0, arrestedIn: -9, yearsLed: 0, powerUsed: 0, target: null,
  }));
  const share = MIXES[mix], health = Object.keys(AGENDAS).filter(a => AGENDAS[a].needs === 'health'), self = Object.keys(AGENDAS).filter(a => AGENDAS[a].needs === 'self');
  for (const p of s.players) { const pool = rand(s) < share ? health : self; const i = Math.floor(rand(s) * pool.length); p.agenda = pool[i]; if (pool.length > 1) pool.splice(i, 1); }
  s.parties = s.players.map(p => ({ id: p.id, name: `Party of ${p.name}`, members: [p.id] }));
  s.regions = REGIONS.slice(0, HOME).map((r, i) => ({ name: r.name, living: 44 + Math.round(rand(s) * 10), resent: 12, buried: 0, inf: s.players.map(p => p.home === i ? TUNE.homeInfluence : 3 + Math.round(rand(s) * 3)) }));
  s.blocs = Object.fromEntries(Object.keys(BLOCS).map(b => [b, { support: s.players.map(p => 60 - 28 * dist(p, BLOCS[b])), mood: s.players.map(() => 0) }]));
  return s;
}

// drafts[i] = {article: value}. votes[i] = the draft that player backs (never their own).
export function chooseDraft(s, drafts, votes, runoff) {
  votes.forEach((v, i) => { if (v === i) throw new Error('No voting for your own draft'); });
  const count = drafts.map((_, i) => votes.filter(v => v === i).length), top = Math.max(...count);
  let tied = count.flatMap((c, i) => c === top ? [i] : []);
  if (tied.length > 1) {
    const second = runoff(tied), c2 = tied.map(t => second.filter(v => v === t).length), m = Math.max(...c2);
    tied = tied.filter((_, i) => c2[i] === m);
  }
  const win = pick(s, tied);
  s.articles = { ...drafts[win] };
  for (const r of s.regions) gain(r, P(s, win), 1);
  legacy(P(s, win), 2, 'constitution');
  note(s, 'constitution', `${P(s, win).name}'s draft is chosen.`);
  return win;
}
export function amend(s, article, value, votes) {
  if (!ARTICLES[article]?.includes(value)) throw new Error('Bad amendment');
  const pass = votes.filter(Boolean).length * 2 > votes.length;
  if (pass) s.articles[article] = value;
  return pass;
}
export function ratify(s, king = null) {
  const a = s.articles, r = ARTICLES.rights.indexOf(a.rights);
  s.laws.press = 1 + r; s.laws.voting = r === 2 ? 2 : r; s.laws.labor = r === 2 ? 3 : 1; s.laws.policing = 1 + r; s.laws.religion = r === 2 ? 3 : 2;
  s.laws.courts = a.courts === 'independent' ? 1 : 2;
  applyGov(s, GOV_OF[a.rule] || 'republic', king); elections(s); chooseLeader(s); s.phase = 'cabinet';
  note(s, 'constitution', `The ${title(s)} is founded.`);
}

// ---------------------------------------------------------------- elections
function regionVote(s, i, ids) {
  const r = s.regions[i], mix = { ...REGIONS[i].blocs };
  const w = Math.min(2, s.laws.voting) / 2; for (const b of ['landowners', 'business']) if (mix[b]) mix[b] *= 1 + 0.8 * w; if (mix.workers) mix.workers *= 1 - 0.5 * w;
  const total = sum(Object.values(mix)), boss = leader(s);
  return ids.map(id => {
    const p = P(s, id), like = sum(Object.entries(mix).map(([b, w]) => w * s.blocs[b].support[id])) / total;
    let v = r.inf[id] * (0.55 + p.trust / 110) * (0.4 + like / 80);
    if (s.laws.voting > 2 && boss && boss.party === p.party) v *= s.laws.voting === 4 ? 1.3 : 1.14;
    return Math.max(0.01, v);
  });
}
function allot(n, scores) { // highest averages, so seats always add up
  const got = scores.map(() => 0);
  for (let k = 0; k < n; k++) { let b = 0; scores.forEach((v, i) => { if (v / (got[i] + 1) > scores[b] / (got[b] + 1)) b = i; }); got[b]++; }
  return got;
}
export function elections(s, dry = false) { // dry = only count, for polls
  const ids = s.players.filter(p => p.id !== s.crown?.id).map(p => p.id), per = allot(100, s.regions.map((r, i) => r.lost != null ? 0 : s.articles.apportion === 'population' ? REGIONS[i].pop : 1));
  s.players.forEach(p => { p.seats = 0; }); s.independents = 0;
  per.forEach((n, i) => { const got = allot(n, [...regionVote(s, i, ids), TUNE.independents * 0.9]); ids.forEach((id, k) => { P(s, id).seats += got[k]; }); s.independents += got[ids.length]; });
  if (dry) return;
  if (s.phase !== 'founding') s.players.filter(p => p.id !== s.crown?.id).forEach(p => legacy(p, (p.seats - (100 - s.independents) / ids.length) * TUNE.seatPay, 'power'));
  note(s, 'election', 'Congress is elected.', { seats: s.players.map(p => p.seats) });
}
const eligible = (s, p) => p.id !== s.crown?.id && p.jailedUntil <= s.year && !(s.banRepeal && s.lastLeader === p.id);
export function candidates(s) { // each party runs its biggest eligible sub-faction
  const out = [];
  for (const q of s.parties) { const m = q.members.map(id => P(s, id)).filter(p => eligible(s, p)).sort((a, b) => b.seats - a.seats); if (m[0]) out.push(m[0].id); }
  if (out.length) return out; const ps = s.players.filter(p => p.id !== s.crown?.id), free = ps.filter(p => p.jailedUntil <= s.year); // everyone locked up? then the jails open
  if (!free.length) s.players.forEach(p => { p.jailedUntil = s.year; }); return (free.length ? free : ps).map(p => p.id);
}
export function presidentVote(s, list) { // share of the vote for each name on the ballot
    const t = list.map(() => 0);
    s.regions.forEach((q, i) => { const r = REGIONS[i]; if (q.lost != null) return; const v = regionVote(s, i, list).map((x, k) => x + sum(partyOf(s, P(s, list[k])).members.filter(m => m !== list[k]).map(m => regionVote(s, i, [m])[0] * 0.6))); const tot = sum(v); v.forEach((x, k) => { t[k] += x / tot * r.pop; }); });
    return t;
}
// A poll: the next election as if it were held today, seen through the press. The worse the press, the worse the
// poll, and a censored press flatters whoever is in charge. Same numbers for everyone. It never touches the dice.
export function poll(s) {
  if (!s.articles || s.independents == null) return null;
  const press = s.laws.press, off = [2, 2.5, 4, 6, 8][press], flatter = [0, 0, 0.5, 3, 7][press], boss = leader(s), years = Math.max(0, s.termEnds - s.year);
  const h = k => { let x = ((s.seed0 ?? 1) ^ (s.year * 7919) ^ (s.phase === 'session' ? 5077 : 0) ^ (k * 104729)) >>> 0; x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0; x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296 - 0.5; };
  const c = { ...s, log: [], players: s.players.map(p => ({ ...p })) }; elections(c, true);
  const out = { margin: off, honest: press < 3, seats: s.players.map((p, i) => Math.max(0, Math.round(c.players[i].seats + h(i + 1) * off * 1.6 + (p === boss ? flatter : 0)))), next: s.start + (Math.floor((s.year - s.start) / 2) + 1) * 2 };
  if (!elected(s)) return out;
  const run = candidates({ ...s, year: s.termEnds, lastLeader: s.banRepeal ? boss?.id ?? null : null, players: c.players }), v = presidentVote(s, run).map((x, k) => Math.max(1, x + h(k + 40) * off * 1.6 + (run[k] === boss?.id ? flatter : 0))), tot = sum(v), sigma = 3 + 2.6 * years, max = Math.max(...v), w = v.map(x => 1 / (1 + ((max - x) / sigma) * ((max - x) / sigma) * 2 + (max - x) / sigma)), W = sum(w);
  out.race = run.map((id, k) => ({ id, share: Math.round(v[k] / tot * 100), chance: Math.round(w[k] / W * 100) })).sort((a, b) => b.share - a.share); out.term = s.termEnds; return out;
}
export function electPresident(s) {
  let ids = candidates(s);
  const tally = list => presidentVote(s, list);
  let t = tally(ids);
  if (ids.length > 2 && Math.max(...t) <= 50) { const o = ids.map((id, i) => [id, t[i]]).sort((a, b) => b[1] - a[1]).slice(0, 2); ids = o.map(x => x[0]); t = tally(ids); }
  const w = ids[t.indexOf(Math.max(...t))], old = leader(s);
  if (old && old.id !== w) old.job = null;
  s.players.forEach(p => { if (p.id === w) p.job = 'leader'; });
  s.termEnds = s.year + s.articles.term; s.program = s.program && old?.id === w ? s.program : (s.program ? { ...s.program, inherited: true } : null);
  legacy(P(s, w), 3, 'elected'); note(s, 'president', `${P(s, w).name} becomes president.`);
  return w;
}
// At least one free player always sits in opposition; civil servants run any post left over.
export const maxMinisters = s => Math.min(4, s.players.length - 2);
// ---------------------------------------------------------------- kinds of government
export const title = s => { const f = s.articles?.power === 'self-rule'; return `${{ republic: f ? 'Federal Republic' : 'Republic', monarchy: f ? 'United Kingdoms' : 'Kingdom', oneparty: f ? 'Union' : 'Unified State', dictatorship: f ? 'Grand Protectorate' : 'Protectorate', junta: f ? 'Joint Military Government' : 'Military Government', theocracy: f ? 'Faithful Union' : 'Holy State', council: f ? 'League of Councils' : 'Council Republic', crowned: f ? 'Crowned Federation' : 'Crowned Republic' }[s.government]} of ${s.country}`; };
export function applyGov(s, gov, king = null) { // laws a government can't live without come with it
  const L = s.laws, was = s.government; s.government = gov; s.changed = s.year; s.govLog.push({ gov, year: s.year }); s.emergency = 0; s.delayed = {}; s.heir = null; s.paranoia = 0; s.favor = s.players.map(() => 50); s.backers = Object.fromEntries(BACKERS.map(b => [b, 62]));
  if (gov === 'republic' || gov === 'crowned') { L.voting = Math.min(L.voting, 2); L.press = Math.min(L.press, 2); L.courts = Math.min(L.courts, 2); s.banRepeal = true; s.lastLeader = null; }
  if (gov === 'monarchy') { L.courts = Math.min(L.courts, 3); if (was !== 'republic') L.voting = 2; }
  if (gov === 'oneparty') { L.voting = 4; L.press = Math.max(3, L.press); s.parties = [{ id: 0, name: 'The Party', members: s.players.map(p => p.id) }]; s.players.forEach(p => { p.party = 0; p.stray = 0; }); }
  else if (was === 'oneparty') { s.parties = s.players.map(p => ({ id: p.id, name: `Party of ${p.name}`, members: [p.id] })); s.players.forEach(p => { p.party = p.id; }); }
  if (gov === 'dictatorship') { L.voting = 4; L.press = Math.max(3, L.press); L.policing = Math.max(3, L.policing); L.courts = 4; }
  if (gov === 'junta') { L.voting = Math.max(3, L.voting); L.press = Math.max(3, L.press); L.courts = Math.max(3, L.courts); }
  delete s.church; delete s.council; delete s.crown; s.players.forEach(p => { if (p.job === 'crown') p.job = 'opposition'; }); s.motions = []; s.players.forEach(p => { delete p.barred; delete p.shunned; delete p.desk; delete p.off; });
  if (gov === 'council') { L.voting = Math.min(1, L.voting); L.press = Math.min(2, L.press); L.courts = Math.min(2, L.courts); const o = s.players.map(p => p.id); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } s.council = { order: o, grid: 0, blocs: [], strong: null, dealt: false }; }
  if (gov === 'theocracy') { L.religion = 4; L.voting = Math.max(3, L.voting); L.press = Math.max(2, L.press); L.courts = Math.max(2, L.courts); s.church = { ask: null, warned: null, doubt: null }; s.favor = s.players.map(p => clamp(50 + (s.blocs.church.support[p.id] - 48) * 0.6, 30, 72)); }
  if (gov === 'crowned') { s.crown = { id: 0, pop: R.start, since: s.year, level: 0, heir: null, nominee: null, used: 0, held: {}, trial: false }; const free = s.players.filter(p => p.jailedUntil <= s.year && p.job !== 'leader'), id = king ?? (was === 'monarchy' && s.king != null && P(s, s.king).jailedUntil <= s.year ? s.king : (free.length ? free : s.players).reduce((a, b) => b.trust > a.trust ? b : a).id); enthrone(s, id, `${P(s, id).name} ${was === 'monarchy' && s.king === id ? 'keeps the crown, and not much else' : 'wears the crown'}.`); }
  delete s.units; delete s.vow; delete s.owed; s.players.forEach(p => { delete p.lured; delete p.gifted; });
}
export function install(s, w, why) { // someone takes the top job outside an election
  const old = leader(s); if (old && old.id !== w) old.job = null; const p = P(s, w); p.job = 'leader'; p.jailedUntil = Math.min(p.jailedUntil, s.year);
  if (s.government === 'monarchy') s.king = w; s.termEnds = 9999; s.reignStart = s.year; s.heir = null; s.favor[w] = s.church ? clamp(s.favor[w], 55, 80) : 50; s.program = s.program && !s.program.done ? { ...s.program, ...(s.council ? {} : { inherited: true }) } : null;
  if (s.government === 'junta') { if (!s.units) deal(s, p); delete s.vow; } if (s.church) { s.church.warned = null; delete p.barred; delete p.shunned; askFor(s); }
  legacy(p, s.council ? 0.5 : 3, 'elected'); note(s, s.council ? 'chair' : 'president', why); return w;
}
export function chooseLeader(s, not = null) {
  if (elected(s)) return electPresident(s);
  const pool = s.players.filter(p => p.id !== not && p.jailedUntil <= s.year), top = f => (pool.length ? pool : s.players.filter(p => p.id !== not)).reduce((a, b) => f(b) > f(a) ? b : a).id;
  if (s.government === 'monarchy') { const h = pool.some(p => p.id === s.heir) ? s.heir : top(p => s.favor[p.id] + p.seats * 0.5); return install(s, h, `${P(s, h).name} is crowned.`); }
  if (s.government === 'oneparty') { const c = top(p => p.seats + s.favor[p.id] * 0.2); return install(s, c, `${P(s, c).name} becomes party chairman.`); }
  if (s.council) { const o = s.council.order, from = o.indexOf(not ?? leader(s)?.id ?? -1), l = o.map((_, k) => P(s, o[(from + 1 + k) % o.length])), c = (l.find(p => p.id !== not && turnable(s, p)) || l.find(p => p.id !== not)).id; return install(s, c, `The chair passes to ${P(s, c).name}.`); }
  if (s.church) { const l = pious(s).filter(p => p.id !== not), c = (l.length ? l : pool).reduce((a, b) => s.favor[b.id] > s.favor[a.id] ? b : a, l[0] || pool[0] || s.players.find(p => p.id !== not)).id; return install(s, c, `The elders bless ${P(s, c).name} as leader.`); }
  const d = top(p => s.units ? blocks(s, p) * 100 + p.army : p.army + p.seats * 0.4); return install(s, d, `${P(s, d).name} takes command of the country.`);
}
const jail = (s, p, years) => { p.jailedUntil = s.year + years; if (p.job !== 'opposition') p.lostJob = true; };
export const rankOf = (s, p) => p.rank ? `${p.rank > 2 ? 'Grand Keeper' : p.rank > 1 ? 'High Keeper' : 'Keeper'} of ${s.regions[p.home].name}` : ''; // what a title from the crown says
const roman = n => ['', '', ' II', ' III', ' IV', ' V', ' VI'][n] || ` ${n}`;
function reborn(s, p) { // the old character dies; a young relative starts over. Agenda and legacy stay with the player.
  p.gen++; p.since = s.year; p.name = p.base + roman(p.gen); s.independents += p.seats; Object.assign(p, { trust: 50, seats: 0, fund: 0, plot: 0, army: 10, jailedUntil: 0, job: null, track: {}, shadow: null, target: null, yearsLed: p.yearsLed });
  s.regions.forEach((r, i) => { r.inf[p.id] = i === p.home ? TUNE.homeInfluence : 4; }); s.evidence = s.evidence.filter(e => e.about !== p.id); s.evidence.forEach(e => { e.known = e.known.filter(k => k !== p.id); });
  s.promises.filter(q => q.open && (q.from === p.id || q.to === p.id)).forEach(q => { q.open = false; q.lapsed = true; }); s.favor[p.id] = 50;
}
export const health4 = s => { const from = s.crown ? s.crown.since : s.reignStart; return s.government !== 'monarchy' && !s.crown ? null : s.year - from < 7 ? 'well' : s.year - from < 10 ? 'frail' : 'failing'; };
// The government can also change on its own when the laws no longer fit it.
function drift(s) {
  const L = s.laws, g = s.government; let to = null;
  if (elected(s) && s.emergency >= 4) to = 'dictatorship'; else if ((elected(s) || g === 'council') && L.voting === 4 && L.press >= 3 && L.courts >= 3) to = 'oneparty';
  else if (g === 'oneparty' && L.voting <= 1) to = 'republic'; else if ((g === 'dictatorship' || g === 'junta' || g === 'theocracy') && L.voting <= 1) to = 'republic'; else if (g === 'theocracy' && L.religion <= 1) to = 'republic';
  if (!to) return false; applyGov(s, to); note(s, 'government', g === 'theocracy' && L.religion <= 1 ? 'Religion is a private matter now, and so is the elders\' opinion. It is a republic again.' : to === 'republic' ? 'The laws have opened up so far that nobody can pretend otherwise. It is a republic again.' : to === 'oneparty' ? 'With one party, one paper and one opinion in court, it is a one-party state.' : 'The emergency never ended. It is a dictatorship now.'); return true;
}

export const mostPicks = s => s.crown ? Math.min(3, Math.max(0, s.players.length - 3)) : maxMinisters(s); // how many ministers the leader may name. Under a crown, the War minister is the monarch's
export function setCabinet(s, posts, guard = null) { // posts = {job: playerId or null (a civil servant)}
  const b = leader(s), used = new Set([b.id]); if (s.crown) { used.add(s.crown.id); const g = guard != null && !used.has(guard) && canAct(s, P(s, guard)) ? guard : null; posts = Object.fromEntries(JOBS.map(j => [j, j === 'war' ? g : posts[j] === g ? null : posts[j] ?? null])); } // the crown chooses first
  if (s.owed != null) { const o = P(s, s.owed); delete s.owed; if (o.id !== b.id && canAct(s, o) && !Object.values(posts).includes(o.id)) { const free = JOBS.filter(j => posts[j] == null), full = JOBS.length - free.length >= maxMinisters(s); posts = { ...posts, [full || !free.length ? JOBS.filter(j => posts[j] != null).pop() : free[0]]: o.id }; } } // a leader who stepped down was promised a ministry
  if (Object.values(posts).filter(x => x != null).length > maxMinisters(s)) throw new Error('Someone has to be the opposition');
  for (const p of s.players) if (p.id !== b.id && p.id !== s.crown?.id) p.job = null;
  for (const j of JOBS) { const id = posts[j]; if (id == null) continue; if (used.has(id) || P(s, id).jailedUntil > s.year) throw new Error('Bad cabinet'); used.add(id); P(s, id).job = j; if (P(s, id).track.job !== j) P(s, id).track = { job: j, n: P(s, id).shadow === j ? 2 : 0 }; }
  for (const p of s.players) if (!p.job) p.job = 'opposition';
  if (s.church) for (const p of s.players) if (p.barred > s.year && JOBS.includes(p.job)) { favor(s, b, -6); note(s, 'church', `${b.name} gives a ministry to a heretic. The elders write it down.`); }
  s.promises.filter(q => q.open && q.kind === 'job' && (q.from === b.id || q.from === s.crown?.id)).forEach(q => settle(s, q, JOBS.includes(P(s, q.to).job)));
  s.seatedMax = s.players.filter(p => JOBS.includes(p.job)).length; delete s.vacancy; // a president who chose fewer ministers is not asked again
  s.phase = 'orders'; if (s.marching) W.march(s);
}

// ---------------------------------------------------------------- promises
export function promise(s, { from, to, kind, detail = {} }) {
  if (from === to || !['vote', 'job', 'truce', 'silence'].includes(kind)) return null;
  const free = kind === 'silence' || detail.forced; // blackmail doesn't care that your diary is full
  if (!free && [from, to].some(id => s.promises.filter(q => q.open && q.from === id && q.kind !== 'silence').length >= 2)) return null;
  const q = { id: s.nextId++, from, to, kind, detail, due: s.year + (kind === 'job' ? 4 : kind === 'truce' ? 2 : kind === 'silence' ? 3 : 0), open: true };
  s.promises.push(q); return q;
}
function settle(s, q, kept) {
  q.open = false; q.kept = kept; const a = P(s, q.from), b = P(s, q.to);
  if (kept) { const easy = q.kind !== 'vote' && q.kind !== 'job'; trust(s, a, easy ? 0.5 : TUNE.promiseTrustGain); if (!easy) legacy(a, 0.3, 'kept word'); s.stats.kept++; }
  else { trust(s, a, -TUNE.promiseTrustLoss); legacy(a, -1, 'broke word'); s.stats.broken++; note(s, 'promise', `${a.name} breaks a promise to ${b.name}: ${q.kind}.`); }
}
const hostile = (s, a, b) => s.promises.filter(q => q.open && q.kind === 'truce' && q.from === a.id && q.to === b.id).forEach(q => settle(s, q, false));

// Blackmail. a has proof about b that isn't public. Whatever b answers, b now has proof of blackmail.
export function canThreaten(s, a, b, id) { const e = s.evidence.find(x => x.id === id); return !!e && e.about === b && !e.public && e.known.includes(a) && !s.promises.some(q => q.open && q.kind === 'silence' && q.from === a && q.detail.evidence === id); }
export function threaten(s, a, b, id, want, k, yes) {
  const A = P(s, a), B = P(s, b); if (!canThreaten(s, a, b, id) || !canAct(s, A)) return false;
  s.stats.threats = (s.stats.threats || 0) + 1; leaveTrail(s, A, 'blackmail', 34); s.evidence[s.evidence.length - 1].known.push(b); if (!yes) return false;
  if (want === 'coin') { if (B.fund < 1) return false; B.fund--; A.fund++; } else if (want === 'truce') promise(s, { from: b, to: a, kind: 'truce', detail: { forced: true } });
  else { const x = s.bills[k]; if (!x) return false; promise(s, { from: b, to: a, kind: 'vote', detail: { ...billDetail(x), want: want !== 'no', forced: true } }); }
  promise(s, { from: a, to: b, kind: 'silence', detail: { evidence: id } }); s.stats.paid = (s.stats.paid || 0) + 1; legacy(A, 2.5, 'leverage'); return true;
}

// ---------------------------------------------------------------- evidence
export function leaveTrail(s, p, act, strength) { s.evidence.push({ id: s.nextId++, about: p.id, act, strength, year: s.year, known: [], public: false }); }
function expose(s, ev, by) {
  if (ev.public) return; ev.public = true; const p = P(s, ev.about);
  trust(s, p, -ev.strength * 0.24); for (const b in BLOCS) mood(s, b, p, -ev.strength * 0.08); legacy(p, -ev.strength * 0.04, 'scandal'); if (ev.act === 'steal') p.fund = 0; // caught once, the whole fund goes back
  if (by) { trust(s, by, 4); legacy(by, 3.5, 'exposed'); }
  note(s, 'scandal', `${p.name} is caught: ${{ steal: 'stealing public money', plot: 'plotting a coup', bribe: 'bribing congress', smear: 'planting a false story', sabotage: 'making a crisis worse', treason: 'helping the enemy', blackmail: 'blackmailing a colleague', scheme: 'planning an assassination', bloc: 'voting in a secret bloc', hit: 'being behind an assassination attempt', miracle: 'faking a miracle' }[ev.act]}.`, { by: by?.id ?? null, about: p.id });
  if (ev.act === 'bloc' && s.council) { const b = blocOf(s, p.id); if (b) { s.council.blocs = s.council.blocs.filter(x => x !== b); const from = s.phase === 'session' ? s.year + 1 : s.year; b.members.forEach(i => { P(s, i).off = [from, from + 1]; }); s.evidence.filter(e => e.act === 'bloc' && b.members.includes(e.about)).forEach(e => { e.public = true; }); note(s, 'council', `${b.members.map(i => P(s, i).name).join(' and ')} were voting as one all along. None of them votes ${from === s.year ? 'this' : 'next'} year.`); } }
  if (s.crown?.id === p.id) { trust(s, p, -ev.strength * 0.24); adore(s, -ev.strength * R.scandal); } // the crown lives on being liked
  if (p.job === 'leader' && by && !s.church) favor(s, by, -10); if (s.church) favor(s, p, ev.act === 'miracle' ? -100 : -ev.strength * 0.12);
  if (ev.act === 'miracle' && s.church) { p.shunned = true; s.church.doubt = { by: by?.id ?? null, about: p.id, strength: ev.strength }; note(s, 'church', 'If one miracle was a trick, people want to know about the rest. There will be a public vote on religious rule.'); }
}

// ---------------------------------------------------------------- turn one
export const canAct = (s, p) => p.jailedUntil <= s.year;
// ---------------------------------------------------------------- assassination: plan it one spring, try it in a later fall
// One try per player per game, and nobody can be the target twice.
const guilty = q => q.plot > 0 || !!q.scheme, foiled = q => { q.plot = 0; delete q.scheme; };
export const canScheme = (s, p) => s.hits && !p.struck && !p.scheme && s.year - s.start >= 2 && s.start + s.years - s.year >= 2;
export const canStrike = (s, p) => { const x = p.scheme; return !!x && s.hits && !p.struck && !s.war && s.year > x.year && !s.shotAt.includes(x.who) && canAct(s, P(s, x.who)); };
function startOver(s, p) { // killed: same person, same name, same agenda and legacy, and nothing else
  s.independents += p.seats; Object.assign(p, { since: s.year, trust: 50, seats: 0, fund: 0, plot: 0, army: 10, track: {}, shadow: null, target: null, powerUsed: 0, sympathy: 3 }); for (const k of ['scheme', 'scar', 'hurt', 'stole', 'grudge', 'heard']) delete p[k];
  s.regions.forEach((r, i) => { r.inf[p.id] = r.lost == null && i === p.home ? TUNE.homeInfluence : 4; }); s.evidence = s.evidence.filter(e => e.about !== p.id); s.evidence.forEach(e => { e.known = e.known.filter(k => k !== p.id); }); s.favor[p.id] = 50; if (s.heir === p.id) s.heir = null;
  s.promises.filter(q => q.open && (q.from === p.id || q.to === p.id)).forEach(q => { q.open = false; q.lapsed = true; }); s.players.forEach(q => { if (q.heard) delete q.heard[p.id]; });
  if (s.units) { disband(s, p, 99); station(s, p, p.home, 1); } if (p.job !== 'opposition') p.lostJob = true; if (s.takeover?.id === p.id) delete s.takeover;
}
function shoot(s, p, q) {
  const H = TUNE.hit, x = rand(s), how = x < H.kill ? 'kill' : x < H.kill + H.wound ? 'wound' : 'miss', caught = rand(s) < H.caught[how], was = q.job; delete p.scheme; p.struck = true; s.shotAt.push(q.id); hostile(s, p, q); s.stats.shots = (s.stats.shots || 0) + 1; s.players.forEach(z => { if (z.scheme?.who === q.id) delete z.scheme; }); // everyone else's plan for the same person is off too
  note(s, 'shot', { kill: `${q.name} is assassinated in the capital.`, wound: `${q.name} is shot in the capital, and lives.`, miss: `Somebody shoots at ${q.name} and misses.` }[how], { about: q.id });
  if (how === 'kill') { s.stats.killed = (s.stats.killed || 0) + 1; startOver(s, q); } else { trust(s, q, how === 'wound' ? 9 : 5); legacy(q, how === 'wound' ? 2 : 1, 'survived'); if (how === 'wound') { q.hurt = s.year + 1; q.scar = true; q.sympathy = 2; } }
  s.evidence = s.evidence.filter(e => !(e.about === p.id && e.act === 'scheme'));
  if (caught) { trust(s, p, -30); legacy(p, -7, 'assassin'); p.army *= 0.4; p.plot = 0; jail(s, p, 3); p.arrestedIn = s.year; s.stats.arrests++; note(s, 'arrest', `${p.name} is caught running from the scene and goes to prison.`, { about: p.id }); } else leaveTrail(s, p, 'hit', H.trail);
  s.shots.push({ who: q.id, how, was, by: caught ? p.id : null });
}
export function movesOne(s, p) { // every free move this player may make in turn one
  if (!canAct(s, p)) return [{ do: 'rest' }]; if (p.hurt === s.year) return [{ do: 'recover' }];
  const m = [], others = s.players.filter(q => q.id !== p.id);
  s.regions.forEach((r, i) => r.lost == null && m.push({ do: 'build', region: i }));
  Object.keys(BLOCS).forEach(b => m.push({ do: 'court', bloc: b }));
  others.forEach(q => m.push({ do: 'investigate', who: q.id }));
  m.push({ do: 'generals' });
  if (p.job !== 'opposition') m.push({ do: 'steal' });
  if (JOBS.includes(p.job)) others.filter(q => JOBS.includes(q.job)).forEach(q => m.push({ do: 'joint', who: q.id }));
  if (p.job === 'interior') others.forEach(q => m.push({ do: 'spy', who: q.id }));
  if (p.job === 'treasury') m.push({ do: 'audit' });
  if (p.job === 'foreign') s.countries.forEach((_, i) => m.push({ do: 'negotiate', country: i }));
  if (s.government !== 'oneparty' && partyOf(s, p).members.length > 1) m.push({ do: 'split' });
  if (s.government !== 'republic' && (s.crown ? p.job !== 'crown' : p.job !== 'leader') && !s.church && !s.council) m.push({ do: 'flatter' }); if (s.church && !p.shunned) m.push({ do: 'worship' });
  if (s.church && !p.shunned) { if (p.fund > 0) m.push({ do: 'donate' }); if (p.job === 'leader' || p.job === 'treasury') m.push({ do: 'tithe' }); }
  if (p.job !== 'leader' && (p.army >= TUNE.plotArmy || p.plot)) m.push({ do: 'plot' });
  if (s.units) { s.regions.forEach((r, i) => { if (r.lost == null && r.inf[p.id] >= 8) m.push({ do: 'enlist', region: i }); }); others.filter(q => blocks(s, q) > 1).forEach(q => m.push({ do: 'lure', who: q.id })); }
  if (canScheme(s, p)) others.filter(q => !s.shotAt.includes(q.id)).forEach(q => m.push({ do: 'scheme', who: q.id }));
  return m;
}
export function dutyOptions(s, p) {
  if (p.job === 'leader') return s.program && !s.program.inherited ? [{ program: s.program.name }] : Object.keys(PROGRAMS).map(n => ({ program: n }));
  if (p.job === 'crown') return [{ royal: null }, ...(royalLeft(s) ? s.players.filter(q => q.id !== p.id && canAct(s, q) && !(q.rank > 2)).map(q => ({ royal: 'title', who: q.id })) : []), ...(canCall(s) ? [{ royal: 'election' }] : [])];
  if (p.job === 'interior') return ['light', 'normal', 'crackdown'].map(posture => ({ posture }));
  if (p.job === 'war') return ['train', 'expand', 'modernize', 'cut'].map(focus => ({ focus }));
  if (p.job === 'foreign') return s.countries.flatMap((_, i) => ['court', 'pressure'].map(stance => ({ country: i, stance })));
  if (p.job === 'opposition') return [...JOBS.concat('leader').map(j => ({ target: 'job', id: j })), ...s.regions.flatMap((r, i) => r.lost == null ? [{ target: 'region', id: i }] : []), ...Object.keys(LAWS).filter(l => openLaw(s, l)).map(l => ({ target: 'law', id: l }))];
  return [{}];
}
export const coinsAvailable = s => clamp(8 + s.eco.tax * 2 + (s.eco.growth > 4 ? 1 : 0) - (s.eco.growth < 0 ? 1 : 0) - (s.eco.debt > 80 ? 1 : 0) + s.loans, 5, 15);
function fitBudget(s, want) { // keep last year's split, move at most three coins, spend what there is
  const have = coinsAvailable(s), b = { ...s.budget }; let moved = 0;
  if (want) for (const k of SLOTS) { while (b[k] < (want[k] ?? b[k]) && moved < 3) { const from = SLOTS.filter(x => b[x] > (want[x] ?? b[x])).sort((x, y) => (b[y] - want[y]) - (b[x] - want[x]))[0]; if (!from) break; b[from]--; b[k]++; moved++; } }
  while (sum(Object.values(b)) > have) { const k = SLOTS.slice().sort((x, y) => b[y] - b[x])[0]; b[k]--; }
  while (sum(Object.values(b)) < have) b[(want && SLOTS.slice().sort((x, y) => ((want[y] ?? 0) - b[y]) - ((want[x] ?? 0) - b[x]))[0]) || 'regions']++;
  return b;
}
export const openLaw = (s, l) => s.all || s.year - s.start + 1 >= LAWS[l].from;
export function legalBills(s) { const o = []; for (const l in LAWS) if (openLaw(s, l)) for (const d of [-1, 1]) if (s.laws[l] + d >= 0 && s.laws[l] + d <= 4) o.push({ law: l, dir: d }); if (s.banRepeal && elected(s)) o.push({ repealBan: true }); if (s.crown && s.year > s.changed) { o.push({ royal: 1 }); if (s.crown.level > -2) o.push({ royal: -1 }); o.push({ depose: true }, { abolish: true }); } if (W.mayMarch(s)) FOES.forEach((_, i) => GOALS.forEach(goal => o.push({ war: i, goal }))); return o; }
export const sameBill = (a, b) => (a.law ?? null) === (b.law ?? null) && (a.dir ?? null) === (b.dir ?? null) && !!a.repealBan === !!b.repealBan && (a.war ?? null) === (b.war ?? null) && (a.goal ?? null) === (b.goal ?? null) && (a.royal ?? null) === (b.royal ?? null) && !!a.depose === !!b.depose && !!a.abolish === !!b.abolish;
export const plain = b => b.law != null, billDetail = b => ({ law: b.law, dir: b.dir, repealBan: b.repealBan, ...(b.royal ? { royal: b.royal } : {}), ...(b.depose ? { depose: true } : {}), ...(b.abolish ? { abolish: true } : {}), ...(b.war != null ? { war: b.war, goal: b.goal } : {}) }); // plain = an ordinary law

// orders[id] = { duty, move, bill, tax, borrow, budget }
export function resolveOne(s, orders) {
  if (s.phase !== 'orders') throw new Error(`Not the time for orders: ${s.phase}`);
  s.players.forEach(p => { orders[p.id] ||= {}; const mv = orders[p.id].move ||= { do: 'rest' }; if (mv.do !== 'rest' && !movesOne(s, p).some(x => x.do === mv.do && x.who === mv.who && x.region === mv.region && x.bloc === mv.bloc && x.country === mv.country)) throw new Error(`Illegal move ${JSON.stringify(mv)} by ${p.name} (${p.job})`); s.stats.moves1[mv.do] = (s.stats.moves1[mv.do] || 0) + 1; });
  s.loans = 0; s.pending = { budget: null }; s.taps = []; s.motions = [];
  if (s.council) { const c = s.council, l = []; for (const b of c.blocs) { const i = b.members[(s.year - b.since) % b.members.length]; leaveTrail(s, P(s, i), 'bloc', K.trail); s.evidence[s.evidence.length - 1].known.push(...b.members.filter(x => x !== i)); } // someone gets careless every year
    for (const p of s.players) { const m = orders[p.id].motion; if (!m || !legalMotions(s, p).some(x => sameMotion(x, m))) continue; const e = m.do !== 'bid' && l.find(x => sameMotion(x, m)); if (e) e.back.push(p.id); else l.push({ do: m.do, ...(m.do === 'bid' ? { job: m.job } : { who: m.who }), author: p.id, back: [p.id] }); }
    l.sort((a, b) => b.back.length - a.back.length || P(s, b.author).trust - P(s, a.author).trust || a.author - b.author); s.motions = l.slice(0, K.motions); if (l.length > K.motions) note(s, 'council', `The council has time for ${K.motions} motions. ${l.slice(K.motions).map(x => P(s, x.author).name).join(' and ')} will have to wait.`);
    c.strong = null; if (c.grid >= 100) { const o = s.players.filter(p => orders[p.id].offer && canAct(s, p)).sort((a, b) => b.trust + b.seats * 0.4 - a.trust - a.seats * 0.4)[0]; if (o) { c.strong = o.id; note(s, 'strong', `${o.name} offers to run the country alone. The public votes this fall.`); } else { c.grid = K.half; note(s, 'strong', 'People want one strong leader, and nobody volunteers. The council carries on.'); } } }
  // duties; a missing minister means a civil servant does a plain job
  const skill = p => 1 + Math.min(0.3, (p.track.n || 0) * 0.06), duty = j => { const p = holder(s, j); return p && canAct(s, p) ? [p, orders[p.id].duty || {}] : [null, {}]; };
  const [boss, bd] = duty('leader');
  if (boss) { boss.yearsLed++; const n = PROGRAMS[bd.program] ? bd.program : (s.program?.name || 'railways'); if (!s.program || s.program.inherited && n !== s.program.name || s.program.done) s.program = { name: n, step: 0, by: boss.id }; delete s.program.inherited; }
  if (s.crown) { const c = s.crown, [k, kd] = duty('crown'); c.used = 0; if (k) { k.yearsLed += 0.5; legacy(k, TUNE.servePay * 2, 'served'); const o = dutyOptions(s, k).find(x => x.royal === (kd.royal ?? null) && (x.who ?? null) === (kd.who ?? null));
    if (Number.isInteger(kd.heir) && kd.heir !== k.id && P(s, kd.heir) && c.heir !== kd.heir) { c.nominee = kd.heir; favor(s, P(s, kd.heir), 6); note(s, 'heir', `${k.name} names ${P(s, kd.heir).name} as heir. Congress has to agree.`, { about: kd.heir }); }
    if (o?.royal === 'title') { const q = P(s, o.who); spend(s); q.rank = (q.rank || 0) + 1; gain(s.regions[q.home], q, R.title); trust(s, q, 2); favor(s, q, 15); legacy(k, 0.7, 'titles'); s.stats.titles = (s.stats.titles || 0) + 1; adore(s, -0.5); note(s, 'title', `${q.name} is named ${rankOf(s, q)}.`, { about: q.id }); }
    if (o?.royal === 'election') { spend(s); c.called = s.year; c.calling = true; legacy(k, 0.7, 'called an election'); adore(s, -2); note(s, 'crown', `${k.name} calls an early election for December.`, { about: k.id }); } } }
  if (boss && s.government === 'monarchy' && bd.heir != null && bd.heir !== boss.id && P(s, bd.heir)) { if (s.heir !== bd.heir) { note(s, 'heir', `${P(s, bd.heir).name} is named heir.`); favor(s, P(s, bd.heir), 8); if (s.heir != null) favor(s, P(s, s.heir), -10); } s.heir = bd.heir; }
  if (s.government === 'dictatorship') { for (const b of BACKERS) s.backers[b] = clamp(s.backers[b] - TUNE.backerDrift + (b === 'army' ? s.budget.army - 2 : 0) * 3 + (boss && bd.pay === b ? TUNE.backerPay : 0), 0, 100); if (boss && BACKERS.includes(bd.pay)) s.eco.debt += 0.9; }
  if (boss && s.units) { // the leader hands out one lot of troops a year, and promises elections
    const q = P(s, Number.isInteger(bd.gift) ? bd.gift : boss.id) || boss; station(s, q, barracks(s, q)[0], q === boss ? 1 : 2); if (q !== boss) { q.gifted = s.year; trust(s, boss, 1); favor(s, q, 8); note(s, 'army', `${boss.name} puts more troops under ${q.name}.`); }
    if (!s.vow) { const l = vowYears(s), n = l.includes(bd.vow) ? bd.vow : l.includes(J.vow) ? J.vow : l[l.length - 1]; if (n) { s.vow = { year: s.year + n, by: boss.id, delays: 0 }; note(s, 'vow', `${boss.name} promises elections in ${s.year + n}.`); } }
  }
  if (s.church) { if (boss) answerChurch(s, boss, bd.obey); else s.church.ask = null; }
  const [tr, td] = duty('treasury');
  if (tr) { s.eco.tax = clamp(s.eco.tax + Math.sign(td.tax || 0), 0, 2); s.loans += clamp(td.borrow || 0, 0, 2); if (td.tax) { mood(s, 'business', tr, -3 * td.tax); mood(s, 'workers', tr, 2 * td.tax); nudge(tr, -0.03 * td.tax, 0); } }
  s.eco.debt += s.loans * 2.2; s.pending.budget = fitBudget(s, tr ? td.budget : null);
  const [fo, fd] = duty('foreign');
  if (fo && s.countries[fd.country]) { const c = s.countries[fd.country], pw = COUNTRIES[fd.country].power; if (fd.stance === 'court') { c.view = clamp(c.view + 9 * skill(fo), 0, 100); if (c.view > 62 && rand(s) < 0.4) { s.eco.growth += 0.25; legacy(fo, 1.5, 'treaty'); mood(s, 'business', fo, 2); trust(s, fo, 1); note(s, 'foreign', `Trade deal with ${c.name}.`); } } else { c.view = clamp(c.view - 8, 0, 100); mood(s, 'army', fo, 2); if (rand(s) < 0.35 - pw * 0.05) { s.eco.debt -= 1.5; legacy(fo, 1, 'treaty'); } } }
  s.countries.forEach((c, i) => { c.view = clamp(c.view + (48 - COUNTRIES[i].temper * 10 - c.view) * 0.08 + (s.budget.foreign - 1) * 0.8, 0, 100); });
  const [wa, wd] = duty('war'); s.focus = wa ? (wd.focus || 'train') : 'train';
  if (wa) { mood(s, 'army', wa, { train: 2, expand: 4, modernize: 3, cut: -5 }[s.focus] ?? 0); if (s.focus === 'cut') { s.eco.debt -= 1.6; legacy(wa, 0.6, 'savings'); } if (s.focus === 'expand') s.eco.debt += 0.8; if (s.focus === 'modernize') { s.eco.growth += 0.1; } if (s.focus === 'train') legacy(wa, 0.4, 'ready army'); if (s.units && s.focus === 'expand') station(s, wa, barracks(s, wa)[0], 1); if (s.units && s.focus === 'cut') disband(s, wa, 1); wa.army = clamp(wa.army + (s.articles.army === 'minister' ? 5 : 3) * (s.focus === 'cut' ? -1 : 1), 0, 100); }
  if (boss && s.articles.army === 'leader') boss.army = clamp(boss.army + 3, 0, 100);
  const [it, id] = duty('interior'); s.posture = it ? (id.posture || 'normal') : 'normal';
  if (it) { nudge(it, 0, { light: -0.04, normal: 0, crackdown: 0.06 }[s.posture] ?? 0); if (s.posture === 'light') { mood(s, 'city', it, 3); mood(s, 'workers', it, 2); } if (s.posture === 'crackdown') { mood(s, 'city', it, -4); mood(s, 'army', it, 2); mood(s, 'church', it, 1); } }
  s.regions.forEach(r => { const k = (s.budget.police - 2) * 0.8; if (s.posture === 'light') r.resent -= 2; if (s.posture === 'crackdown') { r.buried += 6; r.resent -= 7; } r.resent = clamp(r.resent - k, 0, 100); });
  s.players.filter(p => p.job === 'opposition' && canAct(s, p)).forEach(p => { p.target = orders[p.id].duty?.target ? orders[p.id].duty : null; });
  for (const p of s.players) if (p.target) { // scrutiny is a job: steady pay, more when the target really is failing
    p.track.n = (p.track.job === 'opposition' ? p.track.n || 0 : 0) + 1; p.track.job = 'opposition'; legacy(p, TUNE.servePay * 1.4 * skill(p), 'served');
    const t = p.target, who = t.target === 'job' ? holder(s, t.id) : null;
    const bad = t.target === 'job' ? (who && (who.trust < 42 || s.problems.some(x => x.owner === t.id) || s.evidence.some(e => e.about === who.id))) : t.target === 'region' ? s.regions[t.id].living < 45 || s.regions[t.id].resent > 25 : s.laws[t.id] === 4 || s.laws[t.id] === 0;
    if (bad) { legacy(p, TUNE.scrutinyPay, 'scrutiny'); trust(s, p, 1); if (who) trust(s, who, -1); if (t.target === 'region') gain(s.regions[t.id], p, 2); }
  }
  for (const j of JOBS) { const p = holder(s, j); if (p && canAct(s, p)) { p.track.n = (p.track.n || 0) + 1; legacy(p, TUNE.servePay * skill(p), 'served'); favor(s, p, 2); } }
  s.players.filter(p => p.job === 'opposition').forEach(p => favor(s, p, -1));
  s.players.forEach(p => { (p.jobYears ||= {})[p.job] = (p.jobYears[p.job] || 0) + 1; });
  serveTime(s, orders);
  // free moves
  for (const p of s.players) {
    const m = orders[p.id].move, q = m.who != null ? P(s, m.who) : null, hit = p.target && ((p.target.target === 'job' && q?.job === p.target.id) || (p.target.target === 'region' && m.region === p.target.id)) ? 1.5 : 1;
    if (m.do === 'build') { gain(s.regions[m.region], p, TUNE.buildInfluence * hit); trust(s, p, 0.5); }
    if (m.do === 'court') { mood(s, m.bloc, p, TUNE.courtMood); trust(s, p, 1); nudge(p, (BLOCS[m.bloc].e - p.e) * 0.06, (BLOCS[m.bloc].p - p.p) * 0.06); }
    if (m.do === 'investigate' || m.do === 'spy') { const a = s.evidence.filter(e => e.about === q.id && !e.public && !e.known.includes(p.id)).sort((x, y) => y.strength - x.strength)[0]; const odds = m.do === 'spy' ? 0.45 + lv(s, 'policing') * 0.15 : TUNE.investigateBase * hit; if (a && rand(s) < odds + a.strength / 200) { a.known.push(p.id); p.found = (p.found || 0) + 1; } if (m.do === 'spy' && rand(s) < 0.5 + lv(s, 'policing') * 0.2) { s.taps.push({ by: p.id, of: q.id, year: s.year }); (p.heard ||= {})[q.id] = true; }
    if (m.do === 'spy' && rand(s) < 0.25 - lv(s, 'policing') * 0.07) { trust(s, p, -4); mood(s, 'city', p, -3); note(s, 'spy', `${q.name} finds a wiretap.`); s.taps = s.taps.filter(x => x.by !== p.id); } hostile(s, p, q); }
    if (m.do === 'audit') { for (const e of s.evidence) if (e.act === 'steal' && !e.public && rand(s) < 0.55 && e.about !== p.id) { if (!e.known.includes(p.id)) e.known.push(p.id); } legacy(p, 0.5, 'audit'); }
    if (m.do === 'steal') { p.fund++; p.stole = (p.stole || 0) + 1; s.eco.debt += 0.8; leaveTrail(s, p, 'steal', Math.min(95, (p.job === 'treasury' ? 32 : 44) + (p.stole - 1) * TUNE.thiefTrail)); }
    if (m.do === 'joint' && orders[q.id].move.do === 'joint' && orders[q.id].move.who === p.id && p.id < q.id) { const r = pick(s, ours(s)); r.living += 5; for (const a of [p, q]) { gain(r, a, 4); trust(s, a, 2); legacy(a, 2.6, 'joint project'); } s.eco.growth += 0.15; note(s, 'joint', `${p.name} and ${q.name} build together in ${r.name}.`); }
    if (m.do === 'negotiate') { const c = s.countries[m.country]; if (c.view > 45) { s.loans += 1; s.eco.debt += 1.2; c.view -= 4; legacy(p, 0.8, 'loan'); note(s, 'foreign', `${c.name} lends money.`); } }
    if (m.do === 'generals') { p.army = clamp(p.army + 11, 0, 100); mood(s, 'army', p, 4); }
    if (m.do === 'plot') { p.plot++; p.army = clamp(p.army + 8, 0, 100); leaveTrail(s, p, 'plot', 55); }
    if (m.do === 'scheme') { p.scheme = { who: q.id, year: s.year }; leaveTrail(s, p, 'scheme', TUNE.hit.plan); }
    if (m.do === 'split') split(s, p);
    if (m.do === 'enlist' && s.units) { const top = s.regions[m.region].inf.every((x, k) => k === p.id || x < s.regions[m.region].inf[p.id]); station(s, p, m.region, top ? 2 : 1); mood(s, 'army', p, 2); }
    if (m.do === 'lure' && s.units) { hostile(s, p, q); const coin = p.fund > 0, odds = clamp(J.lure + p.army / 200 + (50 - q.trust) / 200 + (coin ? 0.2 : 0), 0.1, 0.85); if (coin) p.fund--; if (rand(s) < odds) { const n = moveBlocks(s, q, p, 2); (p.lured ||= {})[q.id] = (p.lured[q.id] || 0) + n; legacy(p, 1, 'lured troops'); note(s, 'army', `${n * 4},000 of ${q.name}'s soldiers now take orders from ${p.name}.`); } else { trust(s, p, -2); note(s, 'army', `Somebody tries to buy ${q.name}'s officers, and fails.`); } }
    if (m.do === 'donate' && p.fund > 0) { p.fund--; favor(s, p, C.donate); mood(s, 'church', p, 6); legacy(p, 0.8, 'donation'); note(s, 'church', `${p.name} gives the cathedral a very generous gift. Nobody asks where it came from.`); }
    if (m.do === 'tithe') { s.eco.debt += 1.1; favor(s, p, C.tithe); mood(s, 'church', p, 5); trust(s, p, -1); legacy(p, 0.6, 'donation'); }
    if (m.do === 'worship') { favor(s, p, C.pray); mood(s, 'church', p, 5); legacy(p, 0.6, 'devotion'); }
    if (m.do === 'flatter') { favor(s, p, 11); trust(s, p, -1); legacy(p, 0.6, 'flattery'); }
  }
  if (it && canAct(s, it)) for (const e of s.evidence) if (e.act === 'scheme' && e.about !== it.id && !e.public && !e.known.includes(it.id) && rand(s) < TUNE.hit.watch + s.budget.police * 0.04 + lv(s, 'policing') * 0.05) e.known.push(it.id); // the police hear things
  // bills: the two with the most seats behind them reach the floor
  const list = [];
  for (const p of s.players) { const b = orders[p.id].bill; if (!b || !canAct(s, p) || !legalBills(s).some(x => sameBill(x, b))) continue; const e = list.find(x => sameBill(x, b)); if (e) { e.back.push(p.id); } else list.push({ ...b, author: p.id, back: [p.id] }); }
  const by = b => sum(b.back.map(i => P(s, i).seats)), top = boss && list.find(b => b.back.includes(boss.id)); // two with the most seats behind them, plus the leader's own
  s.bills = list.filter(b => b !== top).sort((a, b) => by(b) - by(a)).slice(0, 2); if (top) s.bills.push(top); if (s.crown?.trial) { if (!s.bills.some(b => b.abolish)) s.bills.push({ abolish: true, author: (boss || s.players.find(p => p.id !== s.crown.id)).id, back: [] }); s.crown.trial = false; } // after a failed grab, congress gets to vote on the crown
  // press may break a story by itself
  for (const e of s.evidence) if (!e.public && rand(s) < TUNE.freePressBreaks * [1.25, 1, 0.55, 0.2, 0][s.laws.press] * e.strength / 50) expose(s, e, null);
  brewTrouble(s);
  if (s.units) payday(s); W.threaten(s); s.nextNeeds = []; for (const k of SLOTS) if (s.nextNeeds.length < 2 && s.budget[k] < 4 && rand(s) < TUNE.needOdds) s.nextNeeds.push({ slot: k, text: pick(s, NEEDS[k]) });
  s.players.forEach(p => { if (p.jailedUntil === s.year + 0.5) p.jailedUntil = s.year; }); // six extra months are up in July
  s.phase = 'session';
}

// ---------------------------------------------------------------- parties
export function partyLine(s, q) { const m = q.members.map(i => P(s, i)), w = m.map(p => p.seats + 1), t = sum(w); return { e: sum(m.map((p, i) => p.e * w[i])) / t, p: sum(m.map((p, i) => p.p * w[i])) / t }; }
export function merge(s, a, b) { // both sides have already agreed
  if (a === b) return; const A = s.parties.find(q => q.id === a), B = s.parties.find(q => q.id === b);
  A.members.push(...B.members); B.members.forEach(i => { P(s, i).party = a; }); s.parties = s.parties.filter(q => q.id !== b);
  note(s, 'party', `${A.members.map(i => P(s, i).name).join(' and ')} form one party.`);
}
function split(s, p) { const q = partyOf(s, p); if (q.members.length < 2) return; q.members = q.members.filter(i => i !== p.id); if (q.id === p.id) { q.id = q.members[0]; q.members.forEach(i => { P(s, i).party = q.id; }); } p.party = p.id; s.parties.push({ id: p.id, name: `Party of ${p.name}`, members: [p.id] }); trust(s, p, -4); note(s, 'party', `${p.name} walks out.`); }

// ---------------------------------------------------------------- trouble
function brewTrouble(s) {
  const brawl = s.brawl || 0; delete s.brawl;
  const add = (type, owner, region = null) => { if (s.problems.some(x => x.type === type) || (region != null && s.regions[region].lost != null)) return; s.problems.push({ type, owner, region, size: 1, since: s.year }); s.stats.crises++; note(s, 'problem', `${type[0].toUpperCase() + type.slice(1)}${region != null ? ' in ' + s.regions[region].name : ''}!`); };
  const living = mean(ours(s).map(r => r.living));
  if (rand(s) < 0.05 + (s.laws.economy - 2) * 0.015 + Math.max(0, s.eco.boom - 1) * 0.06) { add('bank run', 'treasury', 6); s.eco.boom = 0; }
  if (rand(s) < TUNE.strikeOdds + Math.abs(lv(s, 'labor') - 0.5) * 0.06 + Math.max(0, 48 - living) * 0.004 + Math.max(0, s.eco.prices - 6) * 0.01) add('strike', 'interior', pick(s, [0, 1, 5, 6]));
  const cold = s.countries.findIndex(c => c.view < 40); if (cold >= 0 && rand(s) < 0.22 || rand(s) < 0.07) add('foreign demand', 'foreign');
  if (rand(s) < TUNE.borderScare - (s.laws.draft - 2) * 0.02 + brawl + Math.max(0, 2 - s.budget.army) * 0.08) add('border scare', 'war', 2);
  s.regions.forEach((r, i) => { if (r.lost == null && r.buried + r.resent > TUNE.resentErupts && rand(s) < 0.35) { add('uprising', 'interior', i); r.buried *= 0.4; } });
}

// ---------------------------------------------------------------- prison
export const behindBars = (s, p) => p.jailedUntil > s.year && !(p.exiled > s.year); // exile is somewhere else entirely
export function pastime(s, p) { // which one comes up this half-year. Never the same twice in a row, and everyone's browser agrees
  const k = Object.keys(PASTIMES), roll = t => { let x = Math.imul(t * 31 + p.id * 7 + p.home * 113 + (s.shuffle || 0) * 1009 + 5, 2654435761) >>> 0; x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0; return ((x ^ (x >>> 13)) >>> 0) % k.length; }, now = s.year * 2 + (s.phase === 'session' ? 1 : 0); let was = -1;
  for (let t = s.start * 2; t <= now; t++) { const n = roll(t); was = n === was ? (n + 1) % k.length : n; } return k[was];
}
const hidden = (s, p, q) => s.evidence.filter(e => e.about === q.id && !e.public && !e.known.includes(p.id) && !(e.act === 'bloc' && blocOf(s, p.id)?.members.includes(q.id))).sort((a, b) => b.strength - a.strength)[0];
function whisper(s, p, q, both) { // something true about q: proof of what they did, or else what they really want. Returns what was learned
  const e = hidden(s, p, q), out = {}; if (e) { e.known.push(p.id); out.act = e.act; } if (!e || both) { (p.heard ||= {})[q.id] = true; out.goal = true; } return out;
}
// cell = { game, won: true | false | null (sat it out), prize: 'trust' | 'region' | 'secret', region, who, act: 'papers' | 'friend' }. Returns what happened, for that player's eyes only
function doTime(s, p, cell) {
  const X = TUNE.cell, g = PASTIMES[cell?.game], r = { game: cell?.game ?? null, won: g ? cell.won ?? null : null, act: cell?.act ?? null }, k = g?.risky ? X.big : 1;
  if (r.won === true) { const q = P(s, cell.who), land = s.regions[cell.region];
    if (cell.prize === 'secret' && q && q.id !== p.id) { r.prize = 'secret'; r.who = q.id; r.learned = whisper(s, p, q, g.risky); }
    else if (cell.prize === 'region' && land && land.lost == null) { r.prize = 'region'; r.region = cell.region; r.by = X.inf * k; gain(land, p, r.by); }
    else { r.prize = 'trust'; r.by = X.trust * k; trust(s, p, r.by); } legacy(p, 0.4, 'prison wit'); }
  if (r.won === false && g.risky) {
    if (cell.game === 'lock' && Number.isInteger(p.jailedUntil)) { p.jailedUntil += 0.5; r.cost = 'time'; } // half a year is until July
    else if (cell.game === 'tap') { const spy = holder(s, 'interior') || leader(s), e = spy && spy.id !== p.id && s.evidence.filter(x => x.about === p.id && !x.public && !x.known.includes(spy.id)).sort((a, b) => b.strength - a.strength)[0]; if (e) e.known.push(spy.id); else if (spy && spy.id !== p.id) (spy.heard ||= {})[p.id] = true; r.cost = 'secret'; r.to = spy?.id ?? null; r.proof = !!e; }
    else { trust(s, p, -X.slip); r.cost = 'trust'; }
  }
  if (r.act === 'papers') { r.up = X.letter[s.laws.press]; trust(s, p, r.up); legacy(p, 0.6, 'letters from prison'); if (s.laws.press < 4) note(s, 'cell', `The papers print a letter ${p.name} wrote in prison.`, { about: p.id }); }
  if (r.act === 'friend') { p.pals = (p.pals || 0) + 1; if (p.pals >= X.friends) { p.pals = 0; const l = s.players.filter(q => q.id !== p.id), q = l.map(z => [z, hidden(s, p, z)?.strength ?? 0]).sort((a, b) => b[1] - a[1] || b[0].seats - a[0].seats || a[0].id - b[0].id)[0][0]; r.paid = { who: q.id, ...whisper(s, p, q, false) }; p.army = clamp(p.army + 6, 0, 100); } else r.pals = p.pals; }
  return r;
}
function serveTime(s, orders) { s.cells = s.players.map(p => behindBars(s, p) ? doTime(s, p, orders[p.id].cell) : null); }

// ---------------------------------------------------------------- turn two
const GOVERNMENTS = Object.values(GOV_OF);
export const PROOF = [34, 28, 16, 8, 0]; // how strong evidence must be for an arrest, by the courts law
export function movesTwo(s, p) {
  if (!canAct(s, p)) return [{ do: 'rest' }];
  const m = [{ do: 'speech', bill: null }], others = s.players.filter(q => q.id !== p.id);
  const g = s.government, votes = g !== 'dictatorship', free = !s.council; // a council has no independents to win over
  if (votes) s.bills.forEach((_, i) => [1, -1].forEach(d => { m.push({ do: 'speech', bill: i, dir: d }); if (free) m.push({ do: 'sway', bill: i, dir: d }); if (p.fund > 0 && free) m.push({ do: 'bribe', bill: i, dir: d }); }));
  s.regions.forEach((r, i) => r.lost == null && m.push({ do: 'rally', region: i }));
  s.evidence.filter(e => e.known.includes(p.id) && !e.public).forEach(e => m.push({ do: 'leak', evidence: e.id }));
  others.forEach(q => m.push({ do: 'smear', who: q.id }));
  s.problems.forEach((x, i) => { m.push({ do: 'help', problem: i }); m.push({ do: 'sabotage', problem: i }); });
  if (p.job === 'interior') others.filter(q => canAct(s, q) && s.year - q.arrestedIn > 1 && (elected(s) || g === 'council' || q.job !== 'leader') && q.job !== 'crown').forEach(q => m.push({ do: 'arrest', who: q.id }));
  if (p.job === 'crown') { const c = s.crown; m.push({ do: 'abdicate' }); if (s.year > s.changed) { if (s.year - (c.tried ?? -9) >= R.wait && s.year < s.termEnds) m.push({ do: 'dismiss' }); if (s.problems.length && c.sole == null && s.year - (c.soleAt ?? -9) >= R.wait) m.push({ do: 'alone' }); if (c.sole !== s.year) m.push({ do: 'dissolve' }); } }
  if (p.job === 'leader') { if (elected(s)) m.push({ do: 'emergency' }); if (g === 'monarchy') m.push({ do: 'abdicate' }); if (g === 'dictatorship') others.filter(q => canAct(s, q) && s.year - q.arrestedIn > 1).forEach(q => m.push({ do: 'purge', who: q.id })); if (!s.council) others.filter(q => JOBS.includes(q.job) && !(s.crown && q.job === 'war')).forEach(q => m.push({ do: 'fire', who: q.id })); }
  if (p.job === 'opposition') { if (p.powerUsed < s.year) { others.filter(q => q.job !== 'opposition').forEach(q => m.push({ do: 'force answer', who: q.id })); s.regions.forEach((r, i) => r.lost == null && m.push({ do: 'protest', region: i })); m.push({ do: 'counterplan' }); JOBS.filter(j => p.shadow !== j).forEach(j => m.push({ do: 'shadow', job: j })); } } if (p.job === 'opposition' || (s.crown && ['crown', 'war'].includes(p.job))) { if (elected(s) && s.evidence.some(e => e.public && e.about === leader(s)?.id && e.strength > TUNE.impeachProof)) m.push({ do: 'impeach' }); }
  if (g === 'oneparty' && p.job !== 'leader' && s.year > s.changed) m.push({ do: 'challenge' });
  if (g === 'dictatorship' && p.job !== 'leader') others.filter(q => q.job !== 'leader' && canAct(s, q)).forEach(q => m.push({ do: 'accuse', who: q.id }));
  if (s.year - s.start >= 3 && s.year - s.changed >= 3) GOVERNMENTS.filter(x => x !== g).forEach(x => m.push({ do: 'convention', gov: x }));
  if (p.job !== 'leader' && p.plot >= 1 && p.army >= TUNE.coupArmy) m.push({ do: 'coup' });
  if (W.canRise(s, p)) m.push({ do: 'rise' });
  if (canStrike(s, p)) m.push({ do: 'strike', who: p.scheme.who });
  if (canDemand(s, p)) m.push({ do: 'demand' });
  if (canMiracle(s, p)) m.push({ do: 'miracle' }); if (s.church) others.filter(q => canAct(s, q) && canAccuse(s, p, q)).forEach(q => m.push({ do: 'heresy', who: q.id }));
  return m;
}
export function ballot(s) { // what congress votes on this year
  const b = [{ kind: 'budget' }, ...s.bills.map((x, i) => ({ kind: 'bill', bill: i, need: x.repealBan || x.depose ? 67 : null })), ...(s.crown?.nominee != null ? [{ kind: 'heir' }] : []), ...(s.church?.doubt ? [{ kind: 'faith' }] : []), ...(s.council ? (s.motions || []).map((_, i) => ({ kind: 'motion', motion: i })) : []), ...(s.council?.strong != null ? [{ kind: 'strong' }] : [])];
  return b;
}
export const billText = b => b.war != null ? `war on ${COUNTRIES[b.war].name}` : b.repealBan ? 'repeal the ban on back-to-back terms' : b.royal ? `${b.royal > 0 ? 'more' : 'less'} power for the crown` : b.depose ? 'force the monarch to step down' : b.abolish ? 'abolish the crown' : `${b.law}: ${b.dir > 0 ? 'tighten' : 'loosen'}`;

// A plotter quietly asks someone to join. They can say yes (their army support counts in full), no, or no and then tell the leader.
export const canRecruit = (s, a, b) => { const A = P(s, a), B = P(s, b); return a !== b && !!A && !!B && s.phase === 'session' && A.job !== 'leader' && B.job !== 'leader' && A.plot >= 1 && A.army >= TUNE.coupArmy && canAct(s, A) && canAct(s, B); };
export function recruit(s, a, b, how) {
  if (!canRecruit(s, a, b)) return false; const B = P(s, b); s.backing ||= {}; s.warned ||= {};
  if (how === 'yes') { if (s.backing[a] !== b) s.backing[b] = a; return true; } if (how !== 'tell') return false;
  const e = s.evidence.filter(x => x.about === a && x.act === 'plot' && !x.public).sort((x, y) => y.strength - x.strength)[0]; if (e) for (const q of [leader(s), B, holder(s, 'interior')]) if (q && q.id !== a && !e.known.includes(q.id)) e.known.push(q.id);
  if (s.warned[a] == null) { s.warned[a] = b; favor(s, B, 12); trust(s, B, 2); legacy(B, 1.5, 'loyal'); } return false;
}
export function coupOdds(s, p) { // what the plotter would be walking into
  const ally = s.players.filter(q => q.id !== p.id && (s.backing || {})[q.id] === p.id && canAct(s, q)), army = p.army + sum(ally.map(a => a.army)), boss = leader(s), unrest = mean(ours(s).map(r => r.resent + r.buried));
  const lead = s.regions.flatMap((r, i) => r.lost == null && r.inf.every((x, k) => k === p.id || x < r.inf[p.id]) ? [i] : []), capital = REGIONS.findIndex(r => r.kind === 'capital'), land = sum(lead.map(i => i === capital ? TUNE.coupCapital : TUNE.coupRegion));
  return { ally, army, lead, land, ready: ally.length > 0 || p.army >= TUNE.coupAlone, odds: clamp((army - 30) / 110 + unrest / 300 + land - (boss ? (boss.trust + boss.army - 60) / 300 + (s.church ? (s.favor[boss.id] - 45) / 400 : 0) : 0) - ((s.warned || {})[p.id] != null ? TUNE.coupWarned : 0), 0.05, 0.85) };
}
// acts[id] = { move, votes: [bool per ballot item], impeach: bool, tie: bool }
export function resolveTwo(s, acts) {
  if (s.phase !== 'session') throw new Error(`Not the Session: ${s.phase}`);
  const boss0 = leader(s), items = ballot(s), swing = s.bills.map(() => 0); let impeach = null, coup = null, decree = null, rise = null, demand = null, yielded = false, heresy = null; const doubt = s.church?.doubt || null; s.shots = []; const strikes = [];
  for (const p of s.players) { const a = acts[p.id] ||= {}; a.move ||= { do: 'rest' }; a.votes ||= []; const m = a.move; if (m.do !== 'rest' && !movesTwo(s, p).some(x => Object.keys({ ...x, ...m }).every(k => x[k] === m[k]))) throw new Error(`Illegal session move ${JSON.stringify(m)} by ${p.name}`); s.stats.moves2[m.do] = (s.stats.moves2[m.do] || 0) + 1; }
  serveTime(s, acts);
  // arrests come first: a sealed move still happens unless it is a coup
  const jailed = new Set();
  for (const p of s.players) if (acts[p.id].move.do === 'arrest') {
    const q = P(s, acts[p.id].move.who), ev = Math.max(0, ...s.evidence.filter(e => e.about === q.id && e.act !== 'bloc' && (e.public || e.known.includes(p.id))).map(e => e.strength)), need = PROOF[s.laws.courts]; // voting together is sneaky, not a crime
    hostile(s, p, q);
    if (ev >= need && (ev > 0 || s.laws.courts === 4)) { q.jailedUntil = s.year + 2; q.arrestedIn = s.year; jailed.add(q.id); s.stats.arrests++; trust(s, q, -8); if (ev > 14) { trust(s, p, 5); legacy(p, 3, 'justice'); foiled(q); q.army *= 0.5; } else { s.regions.forEach(r => { r.buried += 14; }); nudge(p, 0, 0.1); trust(s, p, -5); } note(s, 'arrest', `${p.name} has ${q.name} arrested.`); if (JOBS.includes(q.job) || q.job === 'leader') q.lostJob = true; }
    else { trust(s, p, -12); legacy(p, -2, 'false arrest'); mood(s, 'city', p, -6); note(s, 'arrest', `The courts free ${q.name}. ${p.name} is humiliated.`); }
  }
  // everyone answers for themselves in a dictatorship's yearly address
  if (s.government === 'dictatorship') for (const p of s.players) if (p.job !== 'leader' && canAct(s, p) && !jailed.has(p.id)) { const a = acts[p.id].address || 'dodge'; if (a === 'pledge') { favor(s, p, 7); trust(s, p, -2); nudge(p, 0, 0.03); } if (a === 'dodge') favor(s, p, -2); if (a === 'object') { favor(s, p, -14); trust(s, p, 5); legacy(p, 1.8, 'objected'); note(s, 'address', `${p.name} stands up at the address and objects.`); } }
  let challenge = null, convention = null;
  const effort = s.problems.map(() => 0), helpers = s.problems.map(() => []);
  s.problems.forEach((x, i) => { if (!holder(s, x.owner)) effort[i] += 0.62; });
  const swayed = [];
  for (const p of s.players) {
    const m = acts[p.id].move, q = m.who != null ? P(s, m.who) : null; if (jailed.has(p.id) && ['coup', 'rise', 'strike', 'demand', 'miracle', 'heresy'].includes(m.do)) continue;
    if (m.do === 'speech') { if (m.bill != null) swing[m.bill] += m.dir * 3; else { trust(s, p, 2.5); mood(s, pick(s, Object.keys(BLOCS)), p, 6); } trust(s, p, 1); legacy(p, TUNE.speechPay, 'speech'); }
    if (m.do === 'sway') { swing[m.bill] += m.dir * 7; swayed.push([p, m]); }
    if (m.do === 'bribe' && p.fund > 0) { p.fund--; swing[m.bill] += m.dir * 13; leaveTrail(s, p, 'bribe', 42); }
    if (m.do === 'rally') { gain(s.regions[m.region], p, TUNE.rally); trust(s, p, 1.5); }
    if (m.do === 'leak') { const e = s.evidence.find(x => x.id === m.evidence); s.promises.filter(q => q.open && q.kind === 'silence' && q.from === p.id && q.detail.evidence === e.id).forEach(q => settle(s, q, false)); hostile(s, p, P(s, e.about)); if (s.laws.press === 4 && P(s, e.about).party === boss0?.party) note(s, 'press', 'A story is buried.'); else expose(s, e, p); }
    if (m.do === 'smear') { hostile(s, p, q); if (rand(s) < 0.6 + lv(s, 'press') * 0.12) { trust(s, q, -8); const r = s.regions[p.home], take = Math.min(5, r.inf[q.id] * 0.4); gain(r, q, -take); gain(r, p, take + 3); legacy(p, 0.8, 'smear'); } else { trust(s, p, -5); legacy(p, -0.5, 'smear'); note(s, 'smear', `${p.name}'s story about ${q.name} is shown to be false.`); } leaveTrail(s, p, 'smear', 20); }
    if (m.do === 'help') { const own = holder(s, s.problems[m.problem].owner)?.id === p.id; effort[m.problem] += own ? 0.85 + 0.05 * (p.track.n || 0) : 0.45; helpers[m.problem].push(p.id); }
    if (m.do === 'sabotage') { effort[m.problem] -= 0.5; leaveTrail(s, p, 'sabotage', 40); }
    if (m.do === 'force answer') { p.powerUsed = s.year; const e = s.evidence.filter(x => x.about === q.id && !x.public).sort((a, b) => b.strength - a.strength)[0]; hostile(s, p, q); if (e && rand(s) < 0.3 + e.strength / 150) expose(s, e, p); else { trust(s, q, 2); trust(s, p, -1.5); } }
    if (m.do === 'protest') { p.powerUsed = s.year; const r = s.regions[m.region]; if (r.resent > 18) { gain(r, p, 6); mood(s, 'workers', p, 4); legacy(p, 1.6, 'protest'); if (boss0) trust(s, boss0, -3); } else gain(r, p, 2); favor(s, p, -7); if (s.government === 'dictatorship' && rand(s) < 0.25) { jail(s, p, 2); p.arrestedIn = s.year; note(s, 'arrest', `${p.name} is arrested at the protest.`); } }
    if (m.do === 'counterplan') { p.powerUsed = s.year; const weak = s.eco.growth < 2 || s.budget.program < 2 || (boss0 && boss0.trust < 45); trust(s, p, weak ? 3.5 : 1); legacy(p, weak ? 1.6 : 0.5, 'counterplan'); if (weak && boss0) trust(s, boss0, -1.5); }
    if (m.do === 'shadow') { p.powerUsed = s.year; p.shadow = m.job; trust(s, p, 1.5); legacy(p, 0.8, 'shadow'); const h = holder(s, m.job); if (h && h.trust < p.trust) trust(s, h, -2.5); }
    if (m.do === 'emergency') { s.emergency++; decree = p; nudge(p, 0, 0.08); s.regions.forEach(r => { r.buried += 3 + s.emergency * 2; }); mood(s, 'city', p, -5); mood(s, 'army', p, 3); note(s, 'emergency', `${p.name} declares an emergency.`); }
    if (m.do === 'challenge') challenge = !challenge || p.seats > challenge.seats ? p : challenge;
    if (m.do === 'convention') { convention = convention || { by: p, gov: m.gov }; if (s.church && p.job === 'leader') favor(s, p, -25); }
    if (m.do === 'miracle') { p.miracle = s.year; favor(s, p, C.miracle); gain(s.regions[p.home], p, 8); trust(s, p, 3); mood(s, 'church', p, 10); legacy(p, 1.5, 'miracle'); leaveTrail(s, p, 'miracle', C.trail); s.stats.miracles = (s.stats.miracles || 0) + 1; note(s, 'miracle', pick(s, [`A statue weeps in front of ${p.name}. The crowd weeps too.`, `${p.name} raises a hand and the rain stops. The crowd falls silent.`, `A blind man looks at ${p.name} and sees. He is very well rehearsed.`]), { about: p.id }); }
    if (m.do === 'heresy' && (!heresy || s.favor[p.id] > s.favor[heresy[0].id])) heresy = [p, q];
    if (m.do === 'abdicate') { p.lostJob = true; p.abdicated = true; legacy(p, 3, 'abdicated'); trust(s, p, 6); note(s, 'abdicate', `${p.name} gives up the crown and walks out by the front door.`); }
    if (m.do === 'purge') { const real = guilty(q); jail(s, q, 2); q.arrestedIn = s.year; if (real) { foiled(q); q.army *= 0.4; legacy(p, 2.5, 'purge'); } else { s.players.forEach(x => favor(s, x, -5)); for (const b of BACKERS) s.backers[b] -= 5; s.regions.forEach(x => { x.buried += 7; }); trust(s, p, -4); } note(s, 'arrest', `${q.name} is taken away at night. ${real ? 'The plot was real.' : 'Nobody says why.'}`); }
    if (m.do === 'accuse') { const said = acts[q.id].answer || 'deny', real = guilty(q), scared = s.paranoia > 45; hostile(s, p, q);
      if (real && said !== 'confess') { favor(s, q, -25); favor(s, p, 12); legacy(p, 2.5, 'accused'); foiled(q); if (rand(s) < 0.5) { jail(s, q, 2); q.arrestedIn = s.year; } }
      else if (real) { favor(s, q, -10); favor(s, p, 6); foiled(q); trust(s, q, 2); legacy(p, 1, 'accused'); }
      else if (said === 'accuse') { favor(s, p, -11); favor(s, q, -4); } else if (said === 'confess') favor(s, q, -15); else { favor(s, p, -6); if (scared) favor(s, q, -10); }
      note(s, 'accuse', `${p.name} accuses ${q.name} of plotting. ${q.name} ${{ deny: 'denies it', confess: 'confesses', accuse: 'accuses them right back' }[said] || 'denies it'}.`); }
    if (m.do === 'fire') { q.job = 'opposition'; q.track = {}; trust(s, p, -2); q.grudge = p.id; note(s, 'fired', `${p.name} fires ${q.name}.`); }
    if (m.do === 'impeach') impeach = p;
    if (m.do === 'coup' && (!coup || p.army > coup.army)) coup = p;
    if (m.do === 'strike') strikes.push([p, q]);
    if (m.do === 'rise' && (!rise || p.army > rise.army)) rise = p;
    if (m.do === 'demand' && (!demand || blocks(s, p) > blocks(s, demand))) demand = p;
  }
  if (heresy) { // the elders hear one case a year
    const [p, q] = heresy, proof = proofOn(s, p, q), sticks = proof || s.favor[p.id] > s.favor[q.id]; hostile(s, p, q); s.stats.heresies = (s.stats.heresies || 0) + 1;
    if (sticks) { favor(s, q, -C.stick); favor(s, p, 4); legacy(p, proof ? 3 : 1.5, 'heresy trial'); legacy(q, -1.5, 'heresy'); trust(s, p, proof ? 1 : -3); q.grudge = p.id; const first = q.job === 'leader' && !s.church.warned; if (first) { s.church.warned = s.year; s.stats.warned = (s.stats.warned || 0) + 1; } else q.barred = s.year + C.bar; if (q.job !== 'leader' && q.job !== 'opposition') q.lostJob = true; note(s, 'heresy', `${p.name} accuses ${q.name} of heresy, and the elders agree. ${first ? `The church denounces ${q.name}. There is one year to win it back.` : `${q.job === 'leader' ? `${q.name} can't lead` : `${q.name} loses any ministry and can't lead`} for ${C.bar} years.`}`, { by: p.id, about: q.id }); }
    else { favor(s, p, -C.miss); favor(s, q, 5); trust(s, p, -3); legacy(p, -1, 'false accusation'); note(s, 'heresy', `${p.name} accuses ${q.name} of heresy. The elders look at ${p.name} instead.`, { by: p.id, about: q.id, failed: true }); }
  }
  if (!decree) s.emergency = Math.max(0, s.emergency - 1);
  if (coup) {
    const { ally, ready, odds } = coupOdds(s, coup), told = (s.warned || {})[coup.id];
    s.stats.coups++; s.helped = ally.map(a => a.id);
    if (ready && rand(s) < odds) { const was = s.government, want = acts[coup.id].after, gov = ['dictatorship', 'monarchy', ...(was === 'junta' ? [] : ['junta']), ...(was === 'theocracy' ? [] : ['theocracy']), ...(was === 'council' ? [] : ['council']), ...(was === 'republic' ? [] : ['republic'])].includes(want) ? want : 'dictatorship';
      legacy(coup, 5 + clamp((55 - (boss0?.trust ?? 50)) * 0.2, -4, 6) + (gov === 'republic' ? 6 : 0), gov === 'republic' ? 'liberator' : 'coup'); if (boss0) { jail(s, boss0, 2); legacy(boss0, -2, 'overthrown'); } coup.plot = 0; coup.army = clamp(coup.army - 15, 0, 100); ally.forEach(a => legacy(a, 1.5, 'coup'));
      note(s, 'coup', `${coup.name} seizes power.${was === 'republic' ? ` ${s.country} is formerly a republic.` : gov === 'republic' ? ' The first order is an election.' : ''}`); s.backing = {}; s.warned = {}; s.usurper = coup.id; s.takeover = { id: coup.id, gov }; s.asks = []; s.last = []; return yearEnd(s); }
    note(s, 'coup', `${coup.name}'s coup fails.${told != null ? ' The leader had been warned.' : ''}`); ally.forEach(a => { leaveTrail(s, a, 'plot', 45); favor(s, a, -12); });
    if (acts[coup.id].fallback === 'war' && W.canRise(s, coup)) { legacy(coup, -1, 'failed coup'); trust(s, coup, -8); coup.army *= 0.8; return W.begin(s, coup, true); } // rather a war than a cell
    legacy(coup, -4, 'failed coup'); trust(s, coup, -25); coup.jailedUntil = s.year + 2; coup.plot = 0; coup.army = 5; if (coup.job !== 'opposition') coup.lostJob = true;
  }
  s.backing = {}; s.warned = {}; if (rise && canAct(s, rise)) return W.begin(s, rise);
  if (demand && canAct(s, demand) && canDemand(s, demand)) { // more troops than the leader, and everyone can count
    s.demanded = s.year; s.stats.demands = (s.stats.demands || 0) + 1; const boss = boss0, stand = acts[boss.id].stand === 'fight' && canFight(s); note(s, 'demand', `${demand.name} commands ${blocks(s, demand) * 4},000 troops to ${boss.name}'s ${blocks(s, boss) * 4},000, and demands the top job.`, { about: demand.id });
    if (stand) { legacy(demand, 1, 'demand'); return W.begin(s, demand, false, true); }
    yielded = true; moveBlocks(s, boss, demand, Math.floor(blocks(s, boss) / 4)); boss.yielded = true; legacy(demand, 4, 'demand'); legacy(boss, 0.5, 'stepped down'); trust(s, boss, 4); s.takeover = { id: demand.id, gov: 'junta' }; s.owed = boss.id; note(s, 'demand', `${boss.name} steps down${canFight(s) ? ' without a fight' : '. There is no time left for a war'}, and is promised a ministry.`);
  }
  const king = s.crown ? monarch(s) : null, act = king && !jailed.has(king.id) ? acts[king.id].move.do : null, solo = !!king && s.crown.sole === s.year; if (king && boss0) s.crown.take = !!acts[boss0.id].wear;
  if (act === 'dissolve') { const r = tryForAll(s, king, acts, `${king.name} locks the doors of congress.`); if (r === 'won') { s.asks = []; s.last = []; return yearEnd(s); } if (r === 'war') return W.begin(s, king); }
  if (act === 'dismiss' && boss0) { const c = s.crown; c.tried = s.year; s.stats.dismissals = (s.stats.dismissals || 0) + 1; note(s, 'crownwar', `${king.name} fires the president.`, { about: king.id });
    if (c.pop + (rand(s) - 0.5) * R.luck > boss0.trust) { boss0.lostJob = true; legacy(boss0, -1.5, 'fired by the crown'); legacy(king, 3, 'fired the president'); adore(s, -3); s.stats.dismissed = (s.stats.dismissed || 0) + 1; note(s, 'crownwar', `People take the crown's side. ${boss0.name} is out, and there's an election right away.`, { about: boss0.id }); }
    else { adore(s, -R.flop); trust(s, king, -10); trust(s, boss0, 6); legacy(king, -2.5, 'failed grab'); c.trial = true; note(s, 'crownwar', `People take the president's side. Next year congress votes on whether to have a crown at all.`, { about: king.id }); } }
  if (act === 'alone') { s.crown.sole = s.year + 1; adore(s, -5); trust(s, king, -3); s.stats.alone = (s.stats.alone || 0) + 1; note(s, 'crownwar', `${king.name} takes emergency powers. Next year the crown decides every bill alone.`, { about: king.id }); }
  if (s.problems.length) settleTrouble(s, effort, helpers);
  // votes: a player votes all of their members; the president breaks ties
  const junta = s.government === 'junta' && !!s.units, coun = s.council, loose = junta ? J.colonels : coun ? 0 : s.independents, weight = junta ? s.players.map(p => blocks(s, p)) : coun ? s.players.map(p => muted(s, p) ? 0 : 1) : s.players.map(p => p.seats), whole = junta || coun ? 0 : 67; // in a junta, votes are counted in blocks of troops, and a few colonels stand in for the independents
  const sits = p => !(jailed.has(p.id) || p.jailedUntil > s.year) || s.laws.courts < 3, filled = junta ? 100 : sum(s.players.filter(sits).map(p => p.seats)) + s.independents;
  const tally = (get, ind, need) => { let y = 0, n = 0; for (const p of s.players) if (sits(p)) (get(p) ? (y += weight[p.id]) : (n += weight[p.id])); y += ind; n += loose - ind; if (need) return { y, n, pass: y >= need }; return { y, n, pass: y > n || (y === n && (coun ? !!boss0 && sits(boss0) && !muted(s, boss0) && !!get(boss0) : !!acts[king ? king.id : boss0?.id]?.tie)) }; };
  if (coun) blocVotes(s, acts, items.length);
  const won = [];
  s.last = []; const budgetWas = { ...s.budget };
  if (filled < whole) note(s, 'vote', 'Too many empty seats. No vote counts this year.');
  else items.forEach((it, i) => {
    const b = it.kind === 'bill' ? s.bills[it.bill] : null, half = loose / 2, ind = Math.round(clamp(half + (b ? swing[it.bill] + publicLean(s, b) : 1) / (junta ? 5 : 1), 0, loose));
    const g = s.government, bossSays = boss0 && !!acts[boss0.id].votes[i], ordered = b && boss0 && (acts[boss0.id].decrees || []).includes(it.bill), key = b && billKey(b);
    const forced = decree && b && acts[decree.id].decree === it.bill && plain(b), res = tally(p => acts[p.id].votes[i], g === 'oneparty' ? clamp((bossSays ? s.independents : 0) + Math.round(b ? swing[it.bill] * 0.5 : 0), 0, s.independents) : ind, it.need); if (forced) res.pass = true;
    if (it.kind === 'faith') { Object.assign(res, tally(p => acts[p.id].votes[i], Math.round(clamp(loose * (0.5 + doubt.strength / 120), 0, loose)), null)); s.players.forEach(p => { if (sits(p)) favor(s, p, acts[p.id].votes[i] ? -8 : 4); }); if (res.pass) { s.nextGov = 'republic'; s.stats.fell = 1; if (doubt.by != null) legacy(P(s, doubt.by), 4, 'brought down the church'); note(s, 'faith', `The public vote ends religious rule, ${res.y} to ${res.n}.`); } else note(s, 'faith', `The public vote keeps religious rule, ${res.n} to ${res.y}.`); }
    if (king && b && (b.royal || b.abolish) && res.y === res.n) res.pass = false; // no breaking ties about yourself
    if (it.kind === 'heir') { const h = P(s, s.crown.nominee), k = Math.round(clamp(loose * (0.5 + (h.trust - 50) / 100), 0, loose)); Object.assign(res, tally(p => acts[p.id].votes[i], k, null)); if (res.y === res.n) res.pass = false; s.crown.nominee = null; if (res.pass) { s.crown.heir = h.id; legacy(h, 1, 'approved heir'); note(s, 'heir', `Congress approves ${h.name} as heir, ${res.y} to ${res.n}.`, { about: h.id }); } else { adore(s, -2); note(s, 'heir', `Congress won't have ${h.name} as heir, ${res.n} to ${res.y}.`, { about: h.id }); } }
    if (it.kind === 'motion') { const m = s.motions[it.motion], a = P(s, m.author), q = m.who != null ? P(s, m.who) : null;
      if (m.do === 'expel') { const n = s.players.filter(p => p !== q && sits(p) && !muted(s, p)).length; res.need = Math.max(2, n - 1); res.pass = res.y >= res.need; }
      if (res.pass) { legacy(a, m.do === 'bid' ? 1.4 : 0.8, m.do === 'bid' ? 'won a ministry' : 'motions'); if (m.do === 'bid') won.push({ a, job: m.job, y: res.y }); if (m.do === 'oust') { const j = q.desk; q.desk = null; trust(s, q, -4); q.grudge = a.id; note(s, 'motion', `The council takes ${{ treasury: 'the Treasury', foreign: 'Foreign Affairs', war: 'the War ministry', interior: 'the Interior' }[j] || 'a ministry'} away from ${q.name}, ${res.y} to ${res.n}.`, { about: q.id }); }
        if (m.do === 'expel') { q.off = [s.year + 1, s.year + 1 + K.off]; trust(s, q, -6); legacy(q, -2, 'voted off'); q.grudge = a.id; s.stats.expelled = (s.stats.expelled || 0) + 1; note(s, 'motion', `${q.name} is voted off the council, ${res.y} to ${res.n}. No vote for ${K.off} years.`, { about: q.id }); } }
      else { if (m.do === 'expel') { trust(s, a, -3); q.grudge = a.id; } if (m.do !== 'bid') note(s, 'motion', `The council won't ${m.do === 'oust' ? `take ${q.name}'s ministry away` : `vote ${q.name} off`}, ${res.n} to ${res.y}.`, { about: q.id }); } }
    if (it.kind === 'strong') { const o = P(s, coun.strong), ind = Math.round(s.independents * clamp(0.5 + (o.trust - 50) / 90, 0, 1)), in1 = s.players.filter(p => sits(p) && !muted(s, p)), y = ind + sum(in1.filter(p => acts[p.id].votes[i]).map(p => p.seats)), n = s.independents - ind + sum(in1.filter(p => !acts[p.id].votes[i]).map(p => p.seats)); Object.assign(res, { y, n, pass: y > n, public: ind }); coun.strong = null; coun.grid = K.half;
      if (res.pass) { legacy(o, 4, 'strong leader'); s.stats.strong = (s.stats.strong || 0) + 1; s.takeover = { id: o.id, gov: 'dictatorship' }; note(s, 'strong', `The public picks one strong leader, ${y} to ${n}. ${o.name} thanks the council and locks the door behind it.`, { about: o.id }); } else { trust(s, o, -3); note(s, 'strong', `The public keeps the council, ${n} to ${y}.`); } }
    if (coun && (it.kind === 'budget' || it.kind === 'bill')) { coun.grid = clamp(coun.grid + (res.pass ? (b ? -K.pass : 0) : K.fail), 0, 100); if (b && res.pass && boss0 && boss0.id !== b.author) legacy(boss0, 0.4, 'law'); }
    if (g === 'theocracy' && it.kind !== 'faith') { // everyone speaks, the leader decides, and the elders bless it or don't
      if (!b) res.pass = bossSays; else {
        const said = s.players.map(p => sits(p) && p.id !== boss0?.id ? !!acts[p.id].votes[i] : null), candles = blessing(s, b, boss0, said, swing[it.bill], () => rand(s)), lit = candles.filter(Boolean).length; res.decided = !!ordered; res.elders = ordered ? candles : null; res.y = lit; res.n = C.elders - lit; res.pass = !!ordered && lit >= C.bless;
        if (ordered && !res.pass) note(s, 'elders', `The elders refuse to bless a bill: ${billText(b)}. ${lit} of ${C.elders} candles are lit.`); const wish = b.war != null || b.repealBan ? 0 : (LAWS[b.law].likes.church || 0) * b.dir;
        if (Math.abs(wish) >= 3) { for (const p of s.players) if (sits(p) && p.id !== boss0?.id) favor(s, p, (acts[p.id].votes[i] ? 1 : -1) * Math.sign(wish) > 0 ? 1.5 : -2); if (boss0 && ordered) favor(s, boss0, wish > 0 ? 3 : wish <= -9 ? -8 : -4); }
        if (res.pass && boss0.id !== b.author) legacy(boss0, 0.8, 'law');
      }
    }
    if (g === 'monarchy' || g === 'dictatorship') {
      const council = res.pass; if (!b) res.pass = bossSays;
      else if (g === 'dictatorship') { res.pass = ordered; res.decree = true; if (ordered) s.regions.forEach(r => { r.buried += 1.2; }); }
      else { res.pass = ordered && (council || !!s.delayed[key]); if (ordered && !council && !s.delayed[key]) { s.delayed[key] = true; res.delayed = true; note(s, 'council', 'The council delays a royal decree. It can be ordered again next year.'); } else if (ordered) { delete s.delayed[key]; if (!council) s.regions.forEach(r => { r.buried += 1.5; }); } res.ignored = council && !ordered; }
      if (res.pass && b && boss0.id !== b.author) legacy(boss0, 0.8, 'law');
    }
    if (g === 'oneparty' || g === 'monarchy') for (const p of s.players) if (sits(p) && p.id !== boss0?.id) { const line = b ? (g === 'monarchy' ? ordered : bossSays) : bossSays; favor(s, p, !!acts[p.id].votes[i] === !!line ? 1 : -4); }
    if (solo && (!b || plain(b) || b.war != null)) { res.pass = b ? (acts[king.id].decrees || []).includes(it.bill) : !!acts[king.id].votes[i]; res.decree = true; }
    if (king && b && res.pass && !forced && !solo && acts[king.id].hold === it.bill && !jailed.has(king.id) && canHold(s, b)) { const h = s.crown.held[key]; s.crown.held[key] = { y: s.year, n: h && s.year - h.y <= 3 ? h.n + 1 : 1 }; spend(s); res.pass = false; res.held = true; adore(s, clamp(-publicLean(s, b) * 0.5, -5, 4)); legacy(king, 0.8, 'held a law'); s.stats.held = (s.stats.held || 0) + 1; note(s, 'crown', `${king.name} won't sign a bill: ${billText(b)}. Congress can pass it again next year.`, { about: king.id }); }
    if (elected(s) && b && (plain(b) || b.war != null) && !solo && res.pass && !forced && boss0 && !jailed.has(boss0.id) && acts[boss0.id].veto === it.bill) { trust(s, boss0, -2); if (res.y < 67) { res.pass = false; res.vetoed = true; s.stats.vetoes = (s.stats.vetoes || 0) + 1; note(s, 'veto', `${boss0.name} vetoes a bill: ${billText(b)}.`); } }
    s.last.push({ ...it, ...res, forced: !!forced });
    for (const p of s.players) if (b && b.war != null) { const y = acts[p.id].votes[i]; nudge(p, 0, y ? 0.04 : -0.03); mood(s, 'army', p, y ? 4 : -3); mood(s, 'city', p, y ? -2 : 2); mood(s, 'workers', p, y ? -2 : 2); } else if (b && plain(b)) { const d = b.dir * (acts[p.id].votes[i] ? 1 : -0.4); nudge(p, LAWS[b.law].push.e * d * 0.35, LAWS[b.law].push.p * d * 0.35); for (const [k, v] of Object.entries(LAWS[b.law].likes)) mood(s, k, p, v * d * 0.35); }
    if (b) for (const q of s.promises) if (q.open && q.kind === 'vote' && sameBill(q.detail, b)) settle(s, q, !!acts[q.from].votes[i] === (q.detail.want !== false));
    if (b) for (const [p, m] of swayed) if (m.bill === it.bill && (m.dir > 0) === res.pass) { legacy(p, 1.2, 'whip'); trust(s, p, 1); }
    if (it.kind === 'budget' && res.pass) s.budget = s.pending.budget; else if (it.kind === 'budget') s.budget = fitBudget(s, null);
    if (b && res.pass && (b.royal || b.depose || b.abolish)) { const c = s.crown, a = P(s, b.author); legacy(a, 1, 'law'); s.stats.lawsPassed++;
      if (b.royal) { c.level += b.royal; adore(s, b.royal * 2); note(s, 'crown', b.royal > 0 ? (c.level >= 3 ? `Congress hands ${king.name} the last of its powers. It is a kingdom in full.` : 'New law. The crown gets more power.') : 'New law. The crown gets less money, and less to say.'); if (c.level >= 3 && !s.takeover) { legacy(king, 5, 'took it all back'); s.stats.kinged = (s.stats.kinged || 0) + 1; s.takeover = { id: king.id, gov: 'monarchy' }; } }
      if (b.depose) { c.gone = true; legacy(king, -2.5, 'deposed'); trust(s, king, -5); king.grudge = a.id; s.stats.deposed = (s.stats.deposed || 0) + 1; note(s, 'crown', `Congress makes ${king.name} step down, ${res.y} to ${res.n}.`, { about: king.id }); }
      if (b.abolish) { const yes = Math.round(clamp(50 + (R.rest - c.pop) * 0.8 + (rand(s) - 0.5) * 10, 5, 95)), out = yes > 50; res.public = yes; s.stats.crownVotes = (s.stats.crownVotes || 0) + 1; if (out) { s.endCrown = true; legacy(a, 3, 'ended the crown'); legacy(king, -3, 'deposed'); s.stats.crownless = 1; } else { adore(s, 9); trust(s, a, -3); legacy(king, 2, 'survived the vote'); } note(s, 'crownvote', out ? `Congress votes to abolish the crown, and the public agrees, ${yes} to ${100 - yes}.` : `Congress votes to abolish the crown. The public says no, ${100 - yes} to ${yes}.`, { about: king.id }); } }
    else if (b && res.pass) { if (b.war != null) { s.marching = { country: b.war, goal: b.goal, by: b.author }; } else if (b.repealBan) { s.banRepeal = false; s.regions.forEach(r => { r.resent += 4; }); } else { s.laws[b.law] += b.dir; if (b.law === 'press' || b.law === 'courts') s.regions.forEach(r => { r.resent += b.dir * 1.5; }); } s.stats.lawsPassed++; legacy(P(s, b.author), 1.2, 'law'); note(s, b.war != null ? 'march' : 'law', b.war != null ? `War on ${COUNTRIES[b.war].name} is approved. The army marches in spring.` : b.repealBan ? 'Presidents may now serve back-to-back terms.' : `New law. ${LAWS[b.law].name}: ${LAWS[b.law].settings[s.laws[b.law]]}.`); }
  });
  fundRequests(s, budgetWas);
  for (const j of JOBS) { const l = won.filter(x => x.job === j).sort((x, y) => y.y - x.y || y.a.trust - x.a.trust || x.a.id - y.a.id); if (!l.length) continue; const a = l[0].a, old = s.players.find(p => p.desk === j && p !== a); if (old) { old.desk = null; old.grudge = a.id; } a.desk = j; note(s, 'motion', `The council gives ${{ treasury: 'the Treasury', foreign: 'Foreign Affairs', war: 'the War ministry', interior: 'the Interior' }[j]} to ${a.name}${old ? `, and ${old.name} is out` : ''}.`, { about: a.id }); }
  if (coun && coun.grid >= 100) note(s, 'strong', 'Nothing gets decided any more. People want one strong leader, and next year they get to vote on it.');
  if (challenge && !challenge.lostJob && boss0 && filled >= 67) {
    const loyal = boss0.trust < 35 ? 0.5 : 1, r = tally(p => p.id === challenge.id || (p.id !== boss0.id && acts[p.id].impeach), Math.round(s.independents * (1 - loyal)));
    if (r.y > r.n) { boss0.lostJob = true; legacy(boss0, -3, 'ousted'); legacy(challenge, 3, 'challenge'); s.takeover = { id: challenge.id, gov: 'oneparty' }; note(s, 'challenge', `The party congress throws out ${boss0.name}, ${r.y} to ${r.n}. ${challenge.name} is chairman.`); }
    else { favor(s, challenge, -20); trust(s, challenge, -4); note(s, 'challenge', `${challenge.name} challenges the chairman and loses, ${r.y} to ${r.n}.`); }
  }
  if (s.church && s.church.doubt === doubt) s.church.doubt = null;
  if (vowDue(s) && !s.takeover && !yielded && boss0 && !boss0.lostJob) { // the promised year is here
    if (acts[boss0.id].polls === 'hold') { const clean = s.vow.delays === 0; legacy(boss0, clean ? 7 : 3, 'kept the promise'); trust(s, boss0, clean ? 10 : 4); s.held = { by: boss0.id, year: s.year, clean }; s.takeover = { id: boss0.id, gov: 'republic' }; note(s, 'polls', `${boss0.name} keeps the promise and hands the country back. Elections follow at once.`); }
    else { s.vow.delays++; s.vow.year = s.year + J.grace; boss0.delays = (boss0.delays || 0) + 1; legacy(boss0, -1.5, 'broke the promise'); trust(s, boss0, -6 - s.vow.delays * 2); s.regions.forEach(r => { r.resent = clamp(r.resent + 3 + s.vow.delays * 2, 0, 100); }); note(s, 'polls', `The elections are put off until ${s.vow.year}. ${['', 'The voter lists are not ready.', 'The ballot boxes are not ready.', 'The people are not ready.'][Math.min(3, s.vow.delays)]}`); }
  }
  if (coun && boss0 && acts[boss0.id].stay && canStay(s, boss0) && !s.takeover && !jailed.has(boss0.id)) { // the year is over, and the chair doesn't get up
    boss0.stayed = s.year; s.stats.stayed = (s.stats.stayed || 0) + 1; const l = s.players.filter(p => p !== boss0 && canAct(s, p) && !jailed.has(p.id)), yes = l.filter(p => acts[p.id].stayed === 'accept').length; note(s, 'usurp', `${boss0.name}'s year is up, and ${boss0.name} stays in the chair.`, { about: boss0.id });
    if (yes * 2 > l.length) { legacy(boss0, 4, 'usurper'); trust(s, boss0, -8); s.stats.usurped = (s.stats.usurped || 0) + 1; s.takeover = { id: boss0.id, gov: 'dictatorship' }; note(s, 'usurp', `${yes} of ${l.length} let it happen. The council meets no more.`, { about: boss0.id }); }
    else { legacy(boss0, -2.5, 'thrown out'); trust(s, boss0, -12); l.filter(p => acts[p.id].stayed !== 'accept').forEach(p => legacy(p, 0.8, 'resisted')); boss0.desk = null; boss0.off = [s.year + 1, s.year + 2]; note(s, 'usurp', `${l.length - yes} of ${l.length} resist, and carry the chair out with ${boss0.name} in it.`, { about: boss0.id });
      if (acts[boss0.id].fallback === 'war') { const n = P(s, chairs(s, s.players.length).find(i => i !== boss0.id && canAct(s, P(s, i)) && !jailed.has(i)) ?? l[0].id); boss0.job = 'opposition'; n.job = 'leader'; if (W.canRise(s, boss0)) return W.begin(s, boss0); boss0.job = 'leader'; n.job = n.desk || 'opposition'; } } }
  if (solo && king && !s.takeover && !jailed.has(king.id) && act !== 'abdicate') { // the year alone is up
    if (acts[king.id].keep) { const r = tryForAll(s, king, acts, `The crisis year is over. ${king.name} doesn't give the powers back.`); if (r === 'war') return W.begin(s, king); }
    else { s.crown.sole = null; s.crown.soleAt = s.year; adore(s, 8); legacy(king, 3, 'gave it back'); note(s, 'crownwar', `${king.name} hands the emergency powers back, right on time.`, { about: king.id }); } }
  if (convention && !s.takeover) {
    const who = s.players.filter(p => canAct(s, p) && !jailed.has(p.id)), yes = who.filter(p => p.id === convention.by.id || acts[p.id].charter === convention.gov), free = convention.gov === 'republic' && s.government !== 'republic';
    if (yes.length * 3 >= who.length * 2 || (s.church && free && convention.by.id === boss0?.id && yes.length * 2 >= who.length)) { s.nextGov = convention.gov; legacy(convention.by, free ? 5 : 3, 'convention'); yes.forEach(p => legacy(p, 1, 'convention')); note(s, 'convention', `A convention agrees on a new constitution, ${yes.length} of ${who.length}.`); }
    else { trust(s, convention.by, -3); favor(s, convention.by, -8); note(s, 'convention', `${convention.by.name} calls a convention. Only ${yes.length} of ${who.length} want it.`); }
  }
  if (impeach && boss0 && filled >= 67) {
    const hurt = Math.max(0, ...s.evidence.filter(e => e.public && e.about === boss0.id).map(e => e.strength)), ind = Math.round(clamp(s.independents * hurt / TUNE.outrage, 0, s.independents)), r = tally(p => p.id !== boss0.id && acts[p.id].impeach, ind, TUNE.impeachNeeds);
    if (r.pass) { s.stats.impeached++; legacy(boss0, -6, 'impeached'); legacy(impeach, 4, 'impeachment'); trust(s, boss0, -15); boss0.lostJob = true; note(s, 'impeach', `${boss0.name} is removed.`); } else { trust(s, impeach, -4); note(s, 'impeach', 'Impeachment fails.'); }
  }
  s.promises.filter(q => q.open && q.due <= s.year).forEach(q => { if (q.kind === 'truce' || q.kind === 'silence') settle(s, q, true); else { q.open = false; q.lapsed = true; } });
  for (const [p, q] of strikes) if (canStrike(s, p)) shoot(s, p, q);
  s.asks = s.players.filter(p => acts[p.id].ask && SLOT_OF[p.job] && canAct(s, p)).map(p => ({ by: p.id, slot: SLOT_OF[p.job] }));
  yearEnd(s);
}
// Budget requests: last fall's asks and needs meet this year's budget.
function fundRequests(s, was) {
  const tr = holder(s, 'treasury'), man = { army: 'war', police: 'interior', foreign: 'foreign', program: 'leader', regions: 'opposition' };
  for (const a of s.requests || []) { const p = P(s, a.by), got = s.budget[a.slot] > was[a.slot], need = s.needs.some(n => n.slot === a.slot);
    if (got) { trust(s, p, 1.5); legacy(p, 0.8, 'funding'); if (tr && tr.id !== p.id && partyOf(s, tr).id !== p.party) mood(s, pick(s, Object.keys(BLOCS)), tr, 1); }
    else if (need) { trust(s, p, 1); if (tr && tr.id !== p.id) trust(s, tr, -1.5); } else trust(s, p, -0.7); }
  for (const n of s.needs) { const met = s.budget[n.slot] > was[n.slot] || s.budget[n.slot] >= 4, h = n.slot === 'regions' ? null : holder(s, man[n.slot]);
    if (met) { if (tr) { legacy(tr, 0.7, 'funding'); trust(s, tr, 0.7); } if (h) legacy(h, 0.6, 'funding'); continue; }
    n.unmet = true; if (n.slot === 'army') { s.brawl = 0.12; if (h) mood(s, 'army', h, -5); } if (n.slot === 'police') s.regions.forEach(r => { r.resent += 2; }); if (n.slot === 'foreign') s.countries.forEach(c => { c.view = clamp(c.view - 5, 0, 100); }); if (n.slot === 'program') s.stalled = rand(s) < 0.5; if (n.slot === 'regions') s.regions.forEach(r => { r.living -= 1; r.resent += 1.5; });
    note(s, 'need', `Nobody paid for it: ${n.text[0].toLowerCase()}${n.text.slice(1)}.`); }
}
// What the people think of a bill, as extra independent votes. Laws pushed to an extreme meet resistance.
export function publicLean(s, b) {
  if (b.repealBan) return -2; if (b.royal) return (s.crown.pop - 56) / 4 * b.royal; if (b.depose) return (40 - s.crown.pop) / 5; if (b.abolish) return (46 - s.crown.pop) / 4; if (b.war != null) return -4 + (50 - (s.countries[b.war].view ?? 50)) / 6 + (s.threat?.country === b.war ? 7 : 0) + (b.goal === 'glory' ? -2 : 0);
  let w = 0, tot = 0;
  for (const r of REGIONS.slice(0, HOME)) for (const [k, n] of Object.entries(r.blocs)) { w += (LAWS[b.law].likes[k] || 0) * n * r.pop; tot += n * r.pop; }
  const now = s.laws[b.law], away = (b.dir > 0 && now === 3) || (b.dir < 0 && now === 1) ? -TUNE.extremeDrag : (b.dir > 0 && now === 0) || (b.dir < 0 && now === 4) ? TUNE.extremeDrag : 0;
  return b.dir * w / tot * 1.5 + away;
}
function settleTrouble(s, effort, helpers) {
  s.problems = s.problems.filter((x, i) => {
    const owner = holder(s, x.owner), done = effort[i] >= TUNE.crisisBase + x.size * 0.12 + rand(s) * TUNE.crisisLuck, r = x.region != null ? s.regions[x.region] : null;
    if (done) { s.stats.handled++; for (const id of helpers[i]) { const p = P(s, id), own = owner?.id === id; legacy(p, own ? TUNE.crisisOwn : TUNE.crisisHelp, 'crisis'); trust(s, p, own ? 3 : 1.5); if (r) gain(r, p, own ? 3 : 2); } if (x.type === 'bank run') s.eco.debt += 2.5; note(s, 'solved', `The ${x.type} is over.`); return false; }
    if (x.type === 'bank run') { s.eco.growth -= 2.2 * x.size; s.eco.jobless += 0.8; }
    if (x.type === 'strike') { s.eco.growth -= 0.7 * x.size; if (r) r.resent += 6; }
    if (x.type === 'foreign demand') { s.eco.debt += 2; s.countries.forEach(c => { if (c.view < 30) c.view += 9; }); }
    if (x.type === 'border scare') { r.living -= 3; s.eco.debt += 1.5; }
    if (x.type === 'uprising') { r.living -= 6; r.resent += 8; s.eco.growth -= 0.5; }
    for (const p of [owner, leader(s)]) if (p) { trust(s, p, -3.5); legacy(p, -1.2, 'crisis'); }
    s.players.filter(p => p.job === 'opposition').forEach(p => { trust(s, p, 1.5); legacy(p, 1.4, 'scrutiny'); if (r) gain(r, p, r.inf[p.id] === Math.max(...r.inf) ? 2.5 : 1); });
    x.size++; return x.size <= 3;
  });
}

// ---------------------------------------------------------------- the year ends
function economyYear(s, quiet) {
  const e = s.eco, b = s.budget, L = s.laws, m = k => L[k] - 2, free = m('economy'), shock = (rand(s) + rand(s) - 1) * (1.8 + free * 0.35); // m = steps from the middle
  e.growth = clamp(e.growth * 0.35 + 1.75 + (1 - e.tax) * 0.35 + (b.program + b.regions - 5) * 0.12 - Math.max(0, e.debt - 70) * 0.025 - lv(s, 'courts') * 0.12 + free * 0.16 + m('labor') * 0.05 + m('taxes') * 0.08 - m('schools') * 0.07 + m('land') * 0.05 - m('immigration') * 0.07 + shock, -8, 8);
  e.jobless = clamp(e.jobless - (e.growth - 2.4) * 0.42 + (6 - e.jobless) * 0.12 - m('draft') * 0.06 - m('immigration') * 0.03, 2, 25);
  e.prices = clamp(e.prices * 0.6 + 0.9 + Math.max(0, 5 - e.jobless) * 0.5 + s.loans * 0.35 + Math.max(0, m('immigration')) * 0.18 + Math.max(0, -free) * 0.12, -2, 30);
  e.debt = clamp(e.debt + 1.15 - (e.tax - 1) * 1.6 - e.growth * 0.42 + (quiet ? 0.1 : 0) + m('taxes') * 0.22 - m('schools') * 0.18 + m('draft') * 0.08, 0, 160);
  s.regions.forEach(r => { if (r.since != null && s.year < r.since + 10) r.resent += 3.5; }); // conquered people take about ten years to settle down
  e.boom = e.growth > 3 ? e.boom + e.growth - 2.6 : Math.max(0, e.boom - 0.7);
  s.regions.forEach((r, i) => { const base = 46 + (e.growth - 2.4) * 1.6 - (e.jobless - 6) * 1.1 - Math.max(0, e.prices - 4) * 0.7 + (b.regions - 2) * 1.8 + (s.articles.power === 'self-rule' ? 1 : 0) - m('taxes') * 0.6 - m('schools') * 0.5 - free * 0.35 + m('immigration') * 0.25 - (REGIONS[i].blocs.landowners ? m('land') * 0.8 : 0); r.living = clamp(r.living + (base - r.living) * 0.1 + (rand(s) - 0.5) * 1.6, 5, 95); r.resent = clamp(r.resent * 0.88 + Math.max(0, 50 - r.living) * 0.22 + lv(s, 'voting') * 0.9 + lv(s, 'policing') * 0.5 + Math.abs(m('religion')) * 0.25 + m('draft') * 0.2 + (REGIONS[i].blocs.workers ? lv(s, 'labor') * 0.8 : 0), 0, 100); r.buried = Math.max(0, r.buried * 0.94 - 0.6); });
}
function people(s) { // trust, support and influence settle down a little every year
  for (const p of s.players) {
    if (p.sympathy) p.sympathy--; trust(s, p, (50 - p.trust) * TUNE.trustFade); p.army = clamp(p.army * 0.94, 0, 100);
    const line = partyLine(s, partyOf(s, p)); if (partyOf(s, p).members.length > 1 && dist(p, line) > TUNE.strayLimit) { trust(s, p, -3); p.stray = (p.stray || 0) + 1; } else p.stray = 0;
    for (const b in BLOCS) { const B = s.blocs[b]; B.support[p.id] = clamp(B.support[p.id] + 0.35 * (62 - 27 * dist(p, BLOCS[b]) + (p.trust - 50) * 0.2 + B.mood[p.id] - B.support[p.id]), 0, 100); B.mood[p.id] *= 0.6; }
  }
  s.regions.forEach(r => { r.inf = r.inf.map(v => v * 0.965); r.resent = clamp(r.resent + TUNE.unrest[s.government], 0, 100); });
}
export function yearPasses(s) { economyYear(s); people(s); s.evidence.forEach(e => { e.strength *= TUNE.evidenceFade; }); s.evidence = s.evidence.filter(e => e.strength > 9); s.year++; } // a year of war: no elections, no program
function yearEnd(s) {
  s.pending = null;
  const boss = leader(s);
  // the National Program moves if it has two coins and a minister to carry it
  const pr = s.program;
  const stalled = s.stalled; delete s.stalled;
  if (pr && !pr.done && !stalled && s.budget.program >= 2 && rand(s) < 0.42 + s.budget.program * 0.1 + TUNE.drive[s.government]) {
    const d = PROGRAMS[pr.name], r = s.regions[d.regions[pr.step]], hand = holder(s, ['railways', 'industry'].includes(pr.name) ? 'treasury' : pr.name === 'defense' ? 'war' : 'interior');
    pr.step++; r.living = clamp(r.living + 6, 0, 95); r.resent = Math.max(0, r.resent - 6); s.eco.growth += 0.3;
    for (const [p, w] of [[boss, 1], [hand, 0.8]]) if (p) { gain(r, p, 5 * w); mood(s, d.bloc, p, 6 * w); legacy(p, 2.4 * w, 'program'); trust(s, p, 2 * w); }
    if (boss && !(pr.hands ||= []).includes(boss.id)) pr.hands.push(boss.id);
    if (boss) nudge(boss, d.e, d.p); note(s, 'program', `National Program (${pr.name}): step ${pr.step} of 3 is finished in ${r.name}.`);
    if (pr.step === 3) { pr.done = true; s.stats.programs++; if (s.council) pr.hands.forEach(i => legacy(P(s, i), 3 / Math.min(3, pr.hands.length), 'program')); else if (boss) legacy(boss, 3, 'program'); s.regions.forEach(x => { x.living = clamp(x.living + 2, 0, 95); }); }
  }
  economyYear(s);
  // voters judge the government on results
  const ok = (s.eco.growth - 1.8) * 0.8 - Math.max(0, s.eco.prices - 5) * 0.4 - Math.max(0, s.eco.jobless - 8) * 0.4;
  if (boss) trust(s, boss, clamp(ok, -4, 3)); const t = holder(s, 'treasury'); if (t) trust(s, t, clamp(ok * 0.7, -3, 2.5));
  s.players.filter(p => p.job === 'opposition').forEach(p => trust(s, p, clamp(-ok * 0.5, -1, 2.5)));
  if (s.budget.army < 2) s.players.forEach(p => { if (p.job === 'opposition') p.army = clamp(p.army + 2, 0, 100); });
  people(s);
  const g = s.government;
  if (s.church) { if (boss) favor(s, boss, -C.tire); judge(s, boss); }
  if (s.crown) { const c = s.crown, k = monarch(s); c.used = 0; adore(s, (R.rest + (k.trust - 50) * 0.3 - c.pop) * 0.14 + clamp(ok * 0.3, -1, 1)); legacy(k, clamp((c.pop - 45) * 0.1, -1, 2), 'loved'); }
  if (g !== 'republic' && !s.council) for (const p of s.players) if (s.crown ? p.id !== s.crown.id : p.job !== 'leader') { if (s.favor[p.id] > 68) { gain(s.regions[p.home], p, 2.5); legacy(p, TUNE.favorPay, 'favor'); } s.favor[p.id] += (50 - s.favor[p.id]) * 0.06; }
  if (g === 'dictatorship') s.paranoia = Math.min(100, s.paranoia + 6);
  s.evidence.forEach(e => { e.strength *= TUNE.evidenceFade; }); s.evidence = s.evidence.filter(e => e.strength > 9);
  W.neighbors(s); s.year++;
  let shuffle = false;
  if ((s.year - s.start) % 2 === 0 || s.crown?.calling) elections(s); if (s.crown) delete s.crown.calling;
  let b = leader(s);
  const fall = why => { note(s, 'fall', why); if (b && !b.lostJob) { jail(s, b, 1); legacy(b, -4, 'overthrown'); } };
  if (s.takeover) { const { id, gov } = s.takeover; delete s.takeover; delete s.nextGov; if (b) { b.job = null; s.lastLeader = b.id; } if (b?.yielded) delete b.yielded; const owed = s.owed; if (gov !== s.government) applyGov(s, gov); if (gov === 'junta' && owed != null) s.owed = owed; if (gov === 'republic' || gov === 'crowned') { s.lastLeader = b?.id ?? null; electPresident(s); } else install(s, id, `${P(s, id).name} is in charge now.`); shuffle = true; }
  else if (s.nextGov) { if (b) b.job = null; applyGov(s, s.nextGov); delete s.nextGov; chooseLeader(s); shuffle = true; }
  else if (s.endCrown) { const b1 = leader(s), term = s.termEnds, ll = s.lastLeader, ban = s.banRepeal; applyGov(s, 'republic'); s.termEnds = term; s.lastLeader = ll; s.banRepeal = ban; note(s, 'government', `The palace becomes a museum. ${s.country} is a republic${b1 ? `, and ${b1.name} stays on as president` : ''}.`); }
  else if (!elected(s) && s.government === g) {
    const anger = mean(ours(s).map(r => r.resent + r.buried * 0.7)), mad = BACKERS.find(k => s.backers[k] < TUNE.backerSnaps);
    if (g === 'dictatorship' && mad && rand(s) < 0.35) { fall(`${mad === 'army' ? 'The army' : mad === 'business' ? 'Big business' : 'The landowners'} stopped backing ${b.name}.`); if (b) b.job = null; chooseLeader(s, b?.id); shuffle = true; }
    else if (anger > TUNE.revolt && rand(s) < (anger - TUNE.revolt) / 40 + 0.1) { fall(`Crowds fill the capital and don't go home. ${b.name} is finished.`); const o = b; if (b) b.job = null; const hero = s.players.filter(p => p.id !== o?.id && p.job === 'opposition').sort((x, y) => y.trust - x.trust)[0]; if (hero) { legacy(hero, 4, 'revolution'); trust(s, hero, 8); } s.players.forEach(p => { if (p.id !== o?.id) p.jailedUntil = Math.min(p.jailedUntil, s.year); }); applyGov(s, 'republic'); s.lastLeader = o?.id ?? null; s.regions.forEach(r => { r.resent *= 0.5; r.buried *= 0.4; }); electPresident(s); shuffle = true; }
    else if (g === 'monarchy' && b && !b.lostJob && rand(s) < Math.max(0, s.year - s.reignStart - 9) * 0.1) { note(s, 'death', `${b.name} dies in office after ${s.year - s.reignStart} years.`); const o = b.id; b.job = null; reborn(s, b); chooseLeader(s, o); s.players[o].job = 'opposition'; shuffle = true; }
  }
  if (!shuffle && drift(s)) { if (s.government === 'republic') { if (b) b.job = null; s.lastLeader = b?.id ?? null; electPresident(s); } else { s.termEnds = 9999; s.reignStart = s.year; } shuffle = true; }
  delete s.endCrown; if (s.crown && !shuffle) { const was = s.crown.id; succession(s); if (s.crown.id !== was) shuffle = true; }
  if (s.council && !shuffle) { const o = leader(s); if (o) { s.lastLeader = o.id; o.job = null; } s.council.last = o?.id ?? null; chooseLeader(s, o?.id ?? null); shuffle = true; }
  b = leader(s);
  if (!b || b.lostJob || s.year >= s.termEnds) { if (b) { s.lastLeader = b.id; b.job = null; } s.emergency = 0; chooseLeader(s, b?.id ?? null); shuffle = true; }
  s.players.forEach(p => { delete p.abdicated; });
  s.needs = s.nextNeeds; s.requests = s.asks; s.asks = []; s.nextNeeds = [];
  s.players.forEach(p => { if (p.lostJob && s.council) p.desk = null; if (p.lostJob && p.job !== 'leader') p.job = 'opposition'; delete p.lostJob; });
  if (s.year >= s.start + s.years) { s.over ||= 'finished'; return finish(s); }
  // The cabinet stays as it is until a new president arrives or a minister's chair opens up.
  const seated = s.players.filter(p => JOBS.includes(p.job)).length, free = s.players.some(p => p.job === 'opposition' && canAct(s, p));
  s.phase = shuffle || (seated < maxMinisters(s) && seated < s.seatedMax && free) ? 'cabinet' : 'orders';
  if (s.church && !shuffle) askFor(s);
  if (s.phase === 'cabinet' && !shuffle) s.vacancy = true; if (s.phase === 'orders' && s.marching) W.march(s);
}

// How the country is doing, 0 to 100. It never looks at the type of government.
export function health(s) {
  const e = s.eco, liv = mean(ours(s).map(r => r.living)), res = mean(ours(s).map(r => r.resent + r.buried * 0.5));
  return clamp(50 + (liv - 47) * 1.6 - (e.jobless - 6) * 1.8 - Math.max(0, e.debt - 40) * 0.35 + Math.max(0, 40 - e.debt) * 0.15 - (res - 15) * 0.6 + s.stats.programs * 3, 0, 100);
}
// Ten more years pass without the players, then history judges.
export function finish(s) {
  s.phase = 'over'; s.healthAtEnd = health(s); const f = copy(s);
  f.problems = []; for (let i = 0; i < 10; i++) { f.loans = 0; economyYear(f, true); }
  s.seed = f.seed; s.healthLater = health(f);
  s.result = s.players.map(p => { const met = !!AGENDAS[p.agenda].met(s, p), parts = { deeds: p.legacy, agenda: met ? Math.round(TUNE.agendaLegacy * s.years / TUNE.years) : 0, country: (s.healthLater - 50) * 0.35, fund: p.fund * TUNE.coinLegacy }; return { id: p.id, name: p.name, agenda: p.agenda, met, parts, total: sum(Object.values(parts)) }; });
  return s;
}

// ---------------------------------------------------------------- what one player may see
export function view(s, id, log = true) { // log = false skips the history, which bots do not need
  const v = copy(log ? s : { ...s, log: s.log.slice(-25) }), me = P(v, id); delete v.seed;
  v.poll = poll(s);
  const blur = x => Math.round(x * 4) / 4;
  for (const p of v.players) if (p.id !== id) { for (const k of ['agenda', 'fund', 'plot', 'army', 'target', 'deeds', 'legacy', 'stole', 'found', 'grudge', 'byJob', 'jobYears', 'lastSmear', 'heard', 'scheme', 'struck', 'pals']) if (!(k === 'agenda' && me.heard?.[p.id])) delete p[k]; p.e = blur(p.e); p.p = blur(p.p); }
  v.evidence = v.evidence.filter(e => e.public || e.known.includes(id)).map(e => ({ ...e, known: e.known.includes(id) ? [id] : [] }));

  if (s.government === 'dictatorship' && me.job === 'leader') { // the longer the rule, the worse the reports
    const h = k => { let x = (s.seed0 ^ (s.year * 7919) ^ (k * 104729)) >>> 0; x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0; x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
    v.reports = s.players.filter(p => p.id !== id && (guilty(p) ? h(p.id) < 0.65 : h(p.id + 50) < s.paranoia / 220)).map(p => p.id);
    for (const p of v.players) if (p.id !== id) p.trust = clamp(p.trust + (h(p.id + 99) - 0.5) * s.paranoia * 0.6, 0, 100);
    v.favor = v.favor.map((f, k) => f);
  } else if (s.crown ? me.job !== 'crown' : me.job !== 'leader') { v.favor = v.favor.map((f, k) => k === id ? f : Math.round(f / 20) * 20); }
  delete v.seed0; delete v.paranoia; if (me.job !== 'leader') delete v.backers;
  if (me.job !== 'interior') v.regions.forEach(r => { delete r.buried; });
  if (me.job !== 'foreign') v.countries.forEach(c => { delete c.view; });
  const tapped = (s.taps || []).filter(x => x.by === id).map(x => x.of); v.taps = (s.taps || []).filter(x => x.by === id);
  v.promises = v.promises.filter(q => q.from === id || q.to === id || q.kept === false || (q.open && (tapped.includes(q.from) || tapped.includes(q.to))));
  if (v.crown && s.crown.id === id) v.crown.odds = Math.round(armyOdds(s) * 10) / 10; // the generals will only tell the monarch, and only roughly
  if (v.council) v.council.blocs = v.council.blocs.filter(b => b.members.includes(id));
  if (v.backing) v.backing = Object.fromEntries(Object.entries(v.backing).filter(([k, a]) => +k === id || a === id)); delete v.warned; delete v.helped; (v.shots || []).forEach(x => { if (x.by == null) delete x.by; });
  if (v.war?.force) { const w = v.war, k = w.side[id], sure = k < 2 && w.seen[k] === w.half; for (const f of k === 2 ? [0, 1] : [1 - k]) { // the other side's armies are only ever about this big, unless your spies counted them
      if (!sure) w.force[f] = w.force[f].map(n => n < 0.5 ? 0 : Math.max(1, Math.round(n / 2) * 2)); if (!sure) w.pool[f] = Math.round(w.pool[f] / 3) * 3; w.owing[f] = 0; w.troops[f] = sure ? w.troops[f] : Math.round(w.troops[f] / 3) * 3; w.morale[f] = Math.round(w.morale[f] / 10) * 10; w.stuck = w.stuck.map(x => x); } delete w.inside; delete w.fedBy; if (k < 2) w.sold[1 - k] = 0; }
  if (v.cells) v.cells = v.cells.map((c, i) => i === id ? c : null); delete v.stats.moves1; delete v.stats.moves2; v.me = id;
  return v;
}
