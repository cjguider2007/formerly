// The plain one-screen version: one person (player 0) against bots.
import * as G from '../rules/engine.js';
import * as B from '../rules/bots.js';
import { ARTICLES, REGIONS, LAWS, JOBS, SLOTS, BLOCS, COUNTRIES, AGENDAS, TUNE } from '../rules/data.js';
import { JOB, BLOC, ARTICLE, MOVE, ACT, DUTY, QUIZ, NAMES, target, dutyLabel, billName, namesFor } from './text.js';

const app = document.getElementById('app'), KEY = 'formerly-save-1', FRIENDS = ['Ada', 'Cole', 'Dee', 'Eli', 'Fay'];
const esc = x => String(x).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), cap = x => x[0].toUpperCase() + x.slice(1);
let s = null, bots = [], ui = null, acts = {}, n = 0;
const fresh = () => ({ stage: 'setup', name: 'Chris', count: 5, foes: 'mixture', mix: 'mixed', all: false, quiz: [null, null, null, null], pick: {}, seen: 0 });
const me = () => s.players[0], nm = i => i === 0 ? 'You' : esc(s.players[i].name);
const on = f => { const k = 'a' + n++; acts[k] = f; return `data-a="${k}"`; };
const btn = (label, f, cls = '', dis = false) => `<button class="${cls}" ${on(f)} ${dis ? 'disabled' : ''}>${label}</button>`;
const choose = (opts, cur, set) => `<div class="row">${opts.map(([v, l]) => btn(l, () => set(v), v === cur ? 'on' : '')).join('')}</div>`;
const drop = (opts, cur, set, label) => `<select aria-label="${label}" ${on(v => set(+v))}>${opts.map((o, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${o}</option>`).join('')}</select>`;

function save() { try { localStorage.setItem(KEY, JSON.stringify({ s, ui, styles: bots.map(b => b && b.style), grudges: bots.map(b => b && b.grudges) })); } catch { /* playing without a save is fine */ } }
function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (!d?.ui) return false; s = d.s; ui = d.ui; bots = d.styles.map((t, i) => { if (!t) return null; const b = B.makeBot(t, Date.now() % 1e6 + i); b.grudges = d.grudges[i] || {}; return b; }); return true; } catch { return false; } }

// ------------------------------------------------------------ flow
function begin() {
  const pools = { mixture: ['honest', 'schemer', 'mixed', 'honest', 'mixed'], honest: ['honest'], schemers: ['schemer'] }[ui.foes], q = { e: 0, p: 0 };
  QUIZ.forEach(([, axis, a], i) => { q[axis] += a[ui.quiz[i]][1] / 2; });
  const seed = Math.floor(Math.random() * 1e9);
  s = G.createGame({ names: [ui.name.trim() || 'You', ...FRIENDS.slice(0, ui.count - 1)], seed, mix: ui.mix, quiz: [q] });
  bots = s.players.map((_, i) => i ? B.makeBot(pools[(i + seed) % pools.length], seed + i * 97) : null);
  const used = []; s.parties.forEach((p, i) => { if (i) { p.name = namesFor(s.players[i], used)[0]; used.push(p.name); } });
  ui.names = namesFor(me(), used); ui.stage = 'name';
}
function toDraft() { ui.stage = 'draft'; ui.draft = Object.fromEntries(Object.entries(ARTICLES).map(([k, v]) => [k, v[0]])); }
function toVote() { ui.drafts = bots.map((b, i) => b ? b.draft(G.view(s, i)) : ui.draft); ui.stage = 'vote'; }
function voteFor(k) {
  ui.votes = bots.map((b, i) => b ? b.voteDraft(G.view(s, i), ui.drafts, ui.drafts[i]) : k);
  const c = ui.drafts.map((_, i) => ui.votes.filter(v => v === i).length), t = c.flatMap((x, i) => x === Math.max(...c) ? [i] : []);
  if (t.length > 1) { ui.tied = t; ui.stage = 'runoff'; } else settleDraft(null);
}
function settleDraft(mine) {
  ui.winner = G.chooseDraft(s, ui.drafts, ui.votes, tied => bots.map((b, i) => b ? b.runoff(G.view(s, i), ui.drafts, ui.drafts[i], tied) : mine));
  const seen = new Set(); ui.amend = []; bots.forEach((b, i) => { const k = b && Object.keys(ARTICLES).find(a => ui.drafts[i][a] !== s.articles[a] && !seen.has(a)); if (k) { seen.add(k); ui.amend.push({ by: i, k, v: ui.drafts[i][k], yes: ui.draft[k] === ui.drafts[i][k] }); } });
  ui.mineK = null; ui.stage = 'amend';
}
function ratify() {
  const all = [...ui.amend]; if (ui.mineK) all.push({ by: 0, k: ui.mineK, v: ui.mineV, yes: true });
  ui.amended = all.map(a => ({ ...a, pass: G.amend(s, a.k, a.v, ui.drafts.map((d, i) => i === 0 ? a.yes : i === a.by || String(d[a.k]) === String(a.v))) }));
  G.ratify(s); ui.seen = 0; next();
}
function next() { // go to whatever the rules want next
  if (s.over) { ui.stage = 'over'; return; }
  if (s.phase === 'cabinet') { if (G.leader(s).id === 0) { ui.stage = 'cabinet'; ui.posts = Object.fromEntries(JOBS.map(j => [j, s.players.find(p => p.job === j)?.id ?? null])); return; } G.setCabinet(s, bots[G.leader(s).id].cabinet(G.view(s, G.leader(s).id))); }
  const { waiting, pact } = B.springTalks(s, bots); nameParties();
  Object.assign(ui, { stage: 'spring', offers: waiting, pact, asked: {}, duty: 0, move: null, tgt: 0, bill: -1, tax: 0, borrow: 0, budget: { ...s.budget }, before: snap() });
}
const snap = () => ({ trust: me().trust, seats: me().seats, inf: s.regions.reduce((a, r) => a + r.inf[0], 0), legacy: me().legacy, fund: me().fund, army: me().army, known: s.evidence.filter(e => e.known.includes(0)).map(e => e.id), log: s.log.length });
function nameParties() { const used = s.parties.map(p => p.name); for (const p of s.parties) { if (p.members.length > 1 && !NAMES.merge.includes(p.name)) p.name = NAMES.merge.find(x => !used.includes(x)); if (p.members.length === 1 && (p.name.startsWith('Party of ') || NAMES.merge.includes(p.name))) p.name = NAMES.split.find(x => !used.includes(x)) || p.name; used.push(p.name); } }
function endSpring() {
  const mv = movesNow(1), o = B.botOrders(s, bots, ui.pact), duty = { ...(G.dutyOptions(s, me())[ui.duty] || {}) };
  if (me().job === 'treasury') Object.assign(duty, { tax: ui.tax, borrow: ui.borrow, budget: ui.budget });
  o[0] = { duty, move: mv, bill: G.legalBills(s)[ui.bill] || null }; ui.did = say(mv);
  G.resolveOne(s, o); nameParties();
  ui.found = s.evidence.filter(e => e.known.includes(0) && !ui.before.known.includes(e.id)).map(e => e.id); ui.lookedFor = ['investigate', 'spy', 'audit'].includes(mv.do);
  ui.after = snap(); ui.stage = 'july';
}
function toSession() { ui.offers = B.voteTrades(s, bots); Object.assign(ui, { stage: 'session', asked: {}, move: null, tgt: 0, votes2: G.ballot(s).map((_, i) => i === 0), tie: true, veto: null, impeach: false, backs: null, decree: 0, before: snap() }); }
function endSession() {
  const mv = movesNow(2), a = B.botActs(s, bots); a[0] = { move: mv, votes: ui.votes2, tie: ui.tie, veto: ui.veto, impeach: ui.impeach, backs: ui.backs, decree: ui.decree };
  const hidden = ['smear', 'bribe', 'sabotage']; ui.reveal = s.players.map((p, i) => [i, i && hidden.includes(a[i].move.do) ? 'Says they spent the fall on paperwork' : say(a[i].move) + (!i && hidden.includes(a[i].move.do) ? ' (only you know)' : '')]);
  ui.rumors = a.flatMap((x, i) => i && x.move.do === 'smear' ? [x.move.who] : []); ui.boss = G.leader(s).id; ui.bills = s.bills.map(b => billName(s, b)); ui.rolls = G.ballot(s).map((_, k) => s.players.map((p, i) => !!a[i].votes[k])); ui.seatsThen = s.players.map(p => p.seats); s.last = [];
  G.resolveTwo(s, a); if (!s.over) B.botsLearn(s, bots); nameParties(); ui.after = snap(); ui.stage = 'december';
}
const say = m => m.do === 'rest' ? MOVE.rest[0] : MOVE[m.do][0] + (target(s, m) ? `: ${target(s, m)}` : '');
const unlocked = () => ui.all ? 9 : s.year - s.start + 1;
const groups = t => { const o = {}; for (const m of (t === 1 ? G.movesOne : G.movesTwo)(s, me())) if (MOVE[m.do][2] <= unlocked()) (o[m.do] ||= []).push(m); return o; };
const movesNow = t => { const g = groups(t), k = g[ui.move] ? ui.move : Object.keys(g)[0]; return g[k][Math.min(ui.tgt, g[k].length - 1)]; };

// ------------------------------------------------------------ pieces
const news = from => { const l = s.log.slice(from).filter(x => !(x.kind === 'election')); const e = s.log.slice(from).some(x => x.kind === 'election'); return `<div class="news">${l.map(x => `<p>${esc(x.text)}</p>`).join('') || (e ? '' : '<p class="soft">A quiet stretch. The papers ran a story about a large pumpkin.</p>')}${e ? '<p>Congress was elected.</p>' : ''}</div>`; };
const d = (l, a, b, dp = 0) => { const x = +(b - a).toFixed(dp); return x ? `<span class="${x > 0 ? 'up' : 'down'}">${l} ${x > 0 ? '+' : ''}${x}</span>` : ''; };
const change = () => { const a = ui.before, b = ui.after, l = [d('Trust', a.trust, b.trust), d('Influence', a.inf, b.inf), d('Seats', a.seats, b.seats), d('Legacy', a.legacy, b.legacy, 1), d('Secret fund', a.fund, b.fund), d('Army support', a.army, b.army)].filter(Boolean); return `<p><b>What changed for you:</b> ${l.join(', ') || 'nothing you can measure'}</p>`; };
function compass() {
  const taken = [];
  const x = v => 100 + v * 88, dot = (p, i) => { const f = i ? v => Math.round(v * 4) / 4 : v => v; const X = x(f(p.e)) + 9; let Y = x(f(p.p)) + 4; while (taken.some(([a, b]) => Math.abs(a - X) < 30 && Math.abs(b - Y) < 11)) Y += 11; taken.push([X, Y]); return `<circle cx="${x(f(p.e))}" cy="${x(f(p.p))}" r="${i ? 5 : 7}" fill="${i ? 'currentColor' : 'var(--red)'}" opacity="${i ? .6 : 1}"/><text x="${X}" y="${Y}" font-size="11" fill="currentColor">${nm(i)}</text>`; };
  return `<svg class="compass" viewBox="0 0 235 205" role="img" aria-label="Where everyone stands"><path d="M100 10V190M10 100H190" stroke="currentColor" opacity=".35"/><g font-size="11" fill="currentColor"><text x="104" y="16">liberty</text><text x="104" y="200">order</text><text x="0" y="96">shared</text><text x="172" y="96">market</text></g>${s.players.map(dot).slice().reverse().join('')}</svg>`;
}
function side() {
  const p = me(), q = G.partyOf(s, p), pr = s.promises.filter(x => x.open && (x.from === 0 || x.to === 0)), ev = s.evidence.filter(e => e.known.includes(0) || e.public);
  return `<aside><section><h3>You: ${JOB[p.job] || 'Founder'}</h3><p>${esc(q.name)}</p><table><tr><td>Voter trust</td><td>${p.trust.toFixed(0)} of 100</td></tr><tr><td>Seats</td><td>${p.seats} of 100</td></tr><tr><td>Legacy so far</td><td>${p.legacy.toFixed(1)}</td></tr><tr><td>Army support</td><td>${p.army.toFixed(0)}</td></tr><tr><td>Secret fund</td><td>${p.fund} coins</td></tr></table><p><b>Secret agenda:</b> ${AGENDAS[p.agenda].text} <span class="${AGENDAS[p.agenda].met(s, p) ? 'up' : 'soft'}">${AGENDAS[p.agenda].met(s, p) ? 'True right now.' : 'Not yet.'}</span></p></section>
  <section><h3>Everyone</h3><table><tr><th>Who</th><th>Job</th><th>Seats</th><th>Trust</th></tr>${s.players.map((x, i) => `<tr><td>${nm(i)}<br><small>${esc(G.partyOf(s, x).name)}</small></td><td>${JOB[x.job] || ''}${x.jailedUntil > s.year ? ' <span class="red">(prison)</span>' : ''}</td><td>${x.seats}</td><td>${x.trust.toFixed(0)}</td></tr>`).join('')}<tr><td>Independents</td><td></td><td>${s.independents ?? ''}</td><td></td></tr></table><p><small>The next president is chosen in ${s.termEnds}. ${s.banRepeal ? 'Nobody can serve two terms in a row.' : 'Presidents can now serve back to back.'}</small></p></section>
  <section><h3>Budget</h3><p>Taxes are ${TAX[s.eco.tax]}.${s.pending ? ' This is the split in force until the vote.' : ''}</p>${budgetTable(s.budget)}</section>
  <section><h3>Laws</h3><table>${Object.entries(LAWS).map(([k, l]) => `<tr><td>${cap(k)}</td><td>${l.settings[s.laws[k]]}</td></tr>`).join('')}</table></section>
  <section><h3>Regions</h3><table><tr><th>Region</th><th>Living standard</th><th>Your influence</th></tr>${s.regions.map((r, i) => { const t = r.inf.indexOf(Math.max(...r.inf)); return `<tr><td>${r.name}${p.home === i ? ' (home)' : ''}</td><td>${r.living.toFixed(0)}${r.resent > 25 ? ' <span class="red">angry</span>' : ''}${p.job === 'interior' && r.buried > 12 ? ' <span class="red">simmering</span>' : ''}</td><td>${r.inf[0].toFixed(0)} <small>${t ? `${nm(t)} leads, ${r.inf[t].toFixed(0)}` : 'you lead'}</small></td></tr>`; }).join('')}</table></section>
  <section><h3>Who likes you</h3><table>${Object.keys(BLOCS).map(b => `<tr><td>${BLOC[b]}</td><td style="width:45%"><div class="bar"><i style="width:${s.blocs[b].support[0]}%"></i></div></td></tr>`).join('')}</table></section>
  <section><h3>Where everyone stands</h3>${compass()}</section>
  ${pr.length ? `<section><h3>Open promises</h3>${pr.map(x => `<p>${nm(x.from)} to ${nm(x.to)}: ${promiseText(x)}</p>`).join('')}</section>` : ''}
  ${ev.length ? `<section><h3>Evidence</h3>${ev.map(e => `<p>${nm(e.about)}: ${ACT[e.act]} (${e.year}, ${e.strength > 35 ? 'strong' : e.strength > 18 ? 'fair' : 'fading'})${e.public ? ' <small>public</small>' : ' <small>only you know</small>'}</p>`).join('')}</section>` : ''}
  ${p.job === 'foreign' ? `<section><h3>Foreign opinion</h3><table>${s.countries.map(c => `<tr><td>${c.name}</td><td>${c.view > 62 ? 'friendly' : c.view < 35 ? 'hostile' : 'wary'} (${c.view.toFixed(0)})</td></tr>`).join('')}</table></section>` : ''}</aside>`;
}
const SLOT = { army: ['Army', 'Under 2, border scares get likelier'], police: ['Police', 'Keeps regions calmer'], foreign: ['Foreign Affairs', 'Warms up other countries'], program: ['National Program', 'Needs 2 to move. More is faster'], regions: ['The regions', 'Raises living standards'] };
const total = b => SLOTS.reduce((a, k) => a + b[k], 0);
function budgetTable(b, old) { // old = last year's split, to show what moved
  return `<table><tr><th>Coins for</th>${old ? '<th>Last year</th><th>Proposed</th>' : '<th>Coins</th>'}</tr>${SLOTS.map(k => { const x = old ? b[k] - old[k] : 0; return `<tr><td>${SLOT[k][0]}<br><small>${SLOT[k][1]}</small></td>${old ? `<td>${old[k]}</td>` : ''}<td>${b[k]}${x ? ` <b>(${x > 0 ? '+' : ''}${x})</b>` : ''}</td></tr>`; }).join('')}<tr><td><b>Total</b></td>${old ? `<td>${total(old)}</td>` : ''}<td><b>${total(b)}</b></td></tr></table>`;
}
const TAX = ['low', 'normal', 'high'];
const proposal = () => { const h = s.players.find(p => p.job === 'treasury'); return `<h3>The proposed budget</h3><p>From ${h ? nm(h.id) : 'a civil servant'}. Taxes are ${TAX[s.eco.tax]}${s.loans ? `, with ${s.loans} ${s.loans === 1 ? 'coin' : 'coins'} borrowed` : ''}.</p>${budgetTable(s.pending.budget, s.budget)}<p><small>If congress says no, last year's split stays, trimmed or topped up to fit this year's money.</small></p>`; };
const promiseText = x => x.kind === 'truce' ? `no moves against each other through ${x.due}` : x.kind === 'job' ? `a cabinet job by ${x.due}` : `a yes vote on "${s.bills.find(b => b.law === x.detail.law && b.dir === x.detail.dir) ? billName(s, x.detail) : 'a bill'}"`;
function head() { const e = s.eco, h = ui.stage === 'session' ? 'the Session' : ui.stage === 'july' ? 'July' : ui.stage === 'december' ? 'December' : ''; return `<header><div><b class="t">${s.articles?.power === 'self-rule' ? 'Federal ' : ''}Republic of ${s.country}, ${ui.stage === 'december' ? ui.year : s.year}${h ? ', ' + h : ''}</b><span>Growth ${e.growth.toFixed(1)}%</span><span>Jobless ${e.jobless.toFixed(1)}%</span><span>Prices ${e.prices > 0 ? '+' : ''}${e.prices.toFixed(1)}%</span><span>Debt ${e.debt.toFixed(0)}%</span><span>Living ${(s.regions.reduce((a, r) => a + r.living, 0) / 8).toFixed(0)}</span></div></header>`; }
function movePicker(t) {
  const g = groups(t), ks = Object.keys(g); if (!g[ui.move]) { ui.move = ks[0]; ui.tgt = 0; }
  const l = g[ui.move], later = Object.keys(MOVE).filter(k => MOVE[k][2] > unlocked()).length;
  return `<div class="moves">${ks.map(k => btn(`<b>${MOVE[k][0]}</b><small>${MOVE[k][1]}</small>`, () => { ui.move = k; ui.tgt = 0; }, k === ui.move ? 'on' : '')).join('')}</div>${l.length > 1 || target(s, l[0]) ? `<div class="row"><b>Which one?</b> ${drop(l.map(m => esc(target(s, m))), Math.min(ui.tgt, l.length - 1), v => { ui.tgt = v; }, 'Target')}</div>` : ''}${later ? `<p><small>More moves open up over the first three years.</small></p>` : ''}`;
}
const legacyDist = i => G.dist(me(), s.players[i]);
function offerCards() {
  return ui.offers.map((o, k) => {
    const done = f => () => { if (f) f(); ui.offers.splice(k, 1); }, who = nm(o.from); let t, yes;
    if (o.kind === 'truce') { t = `${who} offers a truce: no spying, smears, arrests or leaks against each other through ${s.year + 2}.`; yes = () => B.pair(s, o.from, 0, 'truce'); }
    if (o.kind === 'merge') { t = `${who} wants to join your party. You would share a party line and run one candidate for president.`; yes = () => { G.merge(s, o.party, o.from); nameParties(); }; }
    if (o.kind === 'joint') { t = `${who} suggests a joint project this spring. It only works if you both choose it.`; yes = () => { ui.pact[o.from] = 0; ui.move = 'joint'; ui.tgt = Math.max(0, (groups(1).joint || []).findIndex(m => m.who === o.from)); }; }
    if (o.kind === 'trade') { t = `${who} offers a swap: you vote yes on "${billName(s, s.bills[o.mine])}", they vote yes on "${billName(s, s.bills[o.theirs])}".`; yes = () => { if (B.pair(s, 0, o.from, 'vote', B.billOf(s, o.mine), B.billOf(s, o.theirs))) ui.votes2[o.mine + 1] = true; }; }
    return `<div class="card"><p>${t}</p><div class="row">${btn('Accept', done(yes))}${btn('Decline', done())}</div></div>`;
  }).join('');
}
function askRow() { // deals you start
  if (me().jailedUntil > s.year) return '';
  const others = s.players.slice(1), can = i => !ui.asked[i], ask = (i, ok, yes) => () => { ui.asked[i] = ok ? 'yes' : 'no'; if (ok) yes(); };
  const answer = i => ui.asked[i] === 'yes' ? '<span class="up">Agreed</span>' : ui.asked[i] === 'no' ? '<span class="red">Said no</span>' : '';
  const rows = others.map(p => {
    const b = bots[p.id], v = () => G.view(s, p.id); let o = '';
    if (can(p.id) && p.jailedUntil <= s.year) {
      const open = s.promises.some(x => x.open && x.kind === 'truce' && x.from === p.id && x.to === 0);
      if (!open) o += btn('Offer a truce', () => ask(p.id, b.accept(v(), { from: 0 }), () => B.pair(s, 0, p.id, 'truce'))());
      if (ui.stage === 'spring' && JOBS.includes(p.job) && JOBS.includes(me().job) && ui.pact[p.id] == null) o += btn('Suggest a joint project', () => ask(p.id, legacyDist(p.id) < 0.8 && !(b.grudges[0] > 0.8), () => { ui.pact[p.id] = 0; ui.move = 'joint'; ui.tgt = groups(1).joint.findIndex(m => m.who === p.id); })());
      if (ui.stage === 'spring' && G.partyOf(s, p).id !== me().party && G.partyOf(s, me()).members.length + G.partyOf(s, p).members.length < s.players.length) o += btn('Offer to merge parties', () => ask(p.id, G.partyOf(s, p).members.every(m => bots[m].takeMerge(G.view(s, m), 0)), () => { G.merge(s, p.party, me().party); nameParties(); })());
      if (ui.stage === 'session') s.bills.forEach((bl, k) => { const other = s.bills.length > 1 ? 1 - k : null; if (other !== null) o += btn(`Swap votes: they back bill ${k + 1}, you back bill ${other + 1}`, () => ask(p.id, b.takeTrade(v(), 0, k, other), () => { if (B.pair(s, p.id, 0, 'vote', B.billOf(s, k), B.billOf(s, other))) ui.votes2[other + 1] = true; })()); });
    }
    return o || ui.asked[p.id] ? `<div class="row"><b style="min-width:3em">${esc(p.name)}</b>${o}${answer(p.id)}</div>` : '';
  }).join('');
  return `<details ${Object.keys(ui.asked).length ? 'open' : ''}><summary><b>Make a deal</b> <small>One ask per person each half year. Breaking a promise is public.</small></summary>${rows}</details>`;
}

// ------------------------------------------------------------ screens
const S = {
  setup: () => `<main class="one"><div><h1>Formerly a <s>Republic</s></h1><p>Found a country with your friends. Run it for 17 years. Argue about who ruined it.</p><p class="soft">Plain test version: the republic only, you against bots, no art yet.</p>
    <h3>Your name</h3><input id="nm" maxlength="14" value="${esc(ui.name)}" ${on(v => { ui.name = v; })}>
    <h3>Players at the table</h3>${choose([3, 4, 5, 6].map(x => [x, x]), ui.count, v => { ui.count = v; })}
    <h3>The bots play</h3>${choose([['mixture', 'A mixture'], ['honest', 'All honest'], ['schemers', 'All dirty']], ui.foes, v => { ui.foes = v; })}
    <h3>Secret agendas</h3>${choose([['statesmen', 'Statesmen'], ['mixed', 'Mixed'], ['cutthroat', 'Cutthroat']], ui.mix, v => { ui.mix = v; })}
    <h3>Moves</h3>${choose([[false, 'Open up over three years'], [true, 'All from the start']], ui.all, v => { ui.all = v; })}
    <h3>Four questions</h3>${QUIZ.map(([q, , a], i) => `<p>${q}</p>${choose(a.map((x, k) => [k, x[0]]), ui.quiz[i], v => { ui.quiz[i] = v; })}`).join('')}
    ${btn('Found a country', begin, 'go', ui.quiz.includes(null))}${ui.quiz.includes(null) ? '<p><small>Answer all four questions first. They place you on the political map.</small></p>' : ''}</div></main>`,
  name: () => `<main class="one"><div><h2>Based on your answers, your party could be</h2><div class="moves">${ui.names.map(x => btn(`<b>${esc(x)}</b>`, () => { s.parties[0].name = x; toDraft(); })).join('')}</div><h3>The others at the table</h3>${s.players.slice(1).map((p, i) => `<p><b>${esc(p.name)}</b> leads ${esc(s.parties[i + 1].name)}, from ${REGIONS[p.home].name}</p>`).join('')}<p>You come from <b>${REGIONS[me().home].name}</b>.</p><p><b>Your secret agenda:</b> ${AGENDAS[me().agenda].text}</p></div></main>`,
  draft: () => `<main class="one"><div><h2>Write a constitution</h2><p>Everyone drafts one. Then everyone votes for a draft that isn't their own.</p>${Object.entries(ARTICLE).map(([k, [t, o]]) => `<h3>${t}</h3>${choose(ARTICLES[k].map(v => [v, o[v]]), ui.draft[k], v => { ui.draft[k] = v; })}`).join('')}${btn('Submit my draft', toVote, 'go')}</div></main>`,
  vote: () => `<main class="one"><div><h2>Vote for a draft that isn't yours</h2>${draftCards(ui.drafts.map((_, i) => i).filter(i => i), voteFor)}</div></main>`,
  runoff: () => `<main class="one"><div><h2>It's a tie. Vote again</h2>${draftCards(ui.tied, settleDraft)}</div></main>`,
  amend: () => `<main class="one"><div><h2>${ui.winner ? esc(s.players[ui.winner].name) + '\'s' : 'Your'} draft wins</h2><table>${Object.entries(ARTICLE).map(([k, [t, o]]) => `<tr><td>${t}</td><td>${o[s.articles[k]]}</td></tr>`).join('')}</table><h3>Proposed changes</h3>${ui.amend.map(a => `<div class="card"><p>${esc(s.players[a.by].name)}: ${ARTICLE[a.k][0].toLowerCase()} becomes "${ARTICLE[a.k][1][a.v]}"</p>${choose([[true, 'Vote yes'], [false, 'Vote no']], a.yes, v => { a.yes = v; })}</div>`).join('') || '<p>Nobody else wants changes.</p>'}
    <h3>Your own change</h3>${(l => drop(['None', ...l.map(([k, v]) => `${ARTICLE[k][0]}: ${ARTICLE[k][1][v]}`)], Math.max(0, l.findIndex(([k, v]) => k === ui.mineK && v === ui.mineV) + 1), i => { [ui.mineK, ui.mineV] = i ? l[i - 1] : [null, null]; }, 'Your amendment'))(Object.entries(ARTICLES).flatMap(([k, v]) => v.filter(x => x !== s.articles[k]).map(x => [k, x])).filter(([k]) => !ui.amend.some(a => a.k === k)))}<br>${btn('Vote and ratify', ratify, 'go')}</div></main>`,
  cabinet: () => { const used = Object.values(ui.posts).filter(x => x != null), max = G.maxMinisters(s); return wrap(`<h2>${s.vacancy ? 'A cabinet chair is open' : 'You are the president. Pick your cabinet'}</h2>${s.vacancy ? '<p>Your other ministers stay unless you move them.</p>' : ''}<p>${max} ${max === 1 ? 'post' : 'posts'} at most can go to players, because someone has to be the opposition. Civil servants run the rest, less well.</p>${JOBS.map(j => { const o = [null, ...s.players.slice(1).filter(p => p.jailedUntil <= s.year).map(p => p.id)]; return `<h3>${JOB[j]}</h3>${choose(o.map(i => [i, i == null ? 'Civil servant' : esc(s.players[i].name)]), ui.posts[j], v => { if (v != null) for (const k of JOBS) if (ui.posts[k] === v) ui.posts[k] = null; ui.posts[j] = v; })}`; }).join('')}${used.length > max ? '<p class="red">Too many players in government. Leave one out.</p>' : ''}${btn('Swear them in', () => { G.setCabinet(s, ui.posts); next(); }, 'go', used.length > max)}`); },
  spring: () => {
    const p = me(), jail = p.jailedUntil > s.year, opts = G.dutyOptions(s, p), bills = G.legalBills(s);
    return wrap(`<h2>January to June</h2>${ui.amended ? `<div class="news">${ui.amended.map(a => `<p>Amendment ${a.pass ? 'passed' : 'failed'}: ${ARTICLE[a.k][0].toLowerCase()}, "${ARTICLE[a.k][1][a.v]}".</p>`).join('')}<p>${nm(G.leader(s).id)} ${G.leader(s).id ? 'is' : 'are'} the first president.</p></div>` : ''}${offerCards()}
    ${jail ? '<p class="red">You are in prison this year. You can still make deals through the mail, but no moves.</p>' : `<h3>Your job: ${DUTY[p.job][0]}</h3><p>${DUTY[p.job][1]}</p>${p.job === 'treasury' ? treasury() : `<div class="row">${drop(opts.map(o => esc(dutyLabel(s, o))), ui.duty, v => { ui.duty = v; }, 'Duty')}</div>`}`}
    <h3>Your move</h3>${jail ? '' : movePicker(1)}${jail ? '' : `<h3>Put a bill forward</h3><div class="row">${drop(['No bill', ...bills.map(b => billName(s, b))], ui.bill + 1, v => { ui.bill = v - 1; }, 'Bill')}</div><p><small>The two bills with the most seats behind them reach a vote.</small></p>`}${askRow()}${btn('Seal your orders', endSpring, 'go')}`);
  },
  july: () => wrap(`<h2>What happened by July</h2><p>${me().jailedUntil > s.year ? 'You spent it in prison.' : `You: ${esc(ui.did)}.`}</p>${news(ui.before.log)}${ui.found.length ? ui.found.map(i => s.evidence.find(e => e.id === i)).filter(Boolean).map(e => `<div class="card"><p><b>You found something.</b> ${nm(e.about)}: ${ACT[e.act]}. ${e.public ? 'The papers have it too.' : 'Nobody else knows yet.'}</p></div>`).join('') : ui.lookedFor ? '<p>You looked and found nothing. Either they\'re clean or they\'re careful.</p>' : ''}${change()}${s.problems.length ? `<h3>Trouble</h3>${s.problems.map(x => `<p><span class="red">${cap(x.type)}</span>${x.region != null ? ` in ${REGIONS[x.region].name}` : ''}. ${JOB[x.owner]} is responsible${x.size > 1 ? ', and it has grown' : ''}.</p>`).join('')}` : ''}${proposal()}<h3>Bills reaching the floor</h3>${s.bills.map((b, i) => `<p>${i + 1}. ${billName(s, b)} <small>from ${nm(b.author)}</small></p>`).join('') || '<p>None this year. Only the budget.</p>'}${btn('Go to the Session', toSession, 'go')}`),
  session: () => {
    const p = me(), jail = p.jailedUntil > s.year, sits = !jail || s.laws.courts < 2, yn = i => choose([[true, 'Yes'], [false, 'No']], ui.votes2[i], v => { ui.votes2[i] = v; });
    return wrap(`<h2>The Session, July to December</h2>${offerCards()}${s.problems.length ? `<p class="red">Still unsolved: ${s.problems.map(x => `${x.type} (${JOB[x.owner]})`).join(', ')}</p>` : ''}<h3>Your move</h3>${jail ? '<p class="red">You are in prison. No move this half.</p>' : movePicker(2)}${ui.move === 'emergency' && s.bills.length ? `<div class="row">By decree: ${drop(s.bills.map(b => billName(s, b)), ui.decree, v => { ui.decree = v; }, 'Decree')}</div>` : ''}
    <h3>Your ${p.seats} votes</h3>${sits ? '' : '<p class="red">The courts belong to the government, so your seats are empty.</p>'}${proposal()}${yn(0)}${s.bills.map((b, i) => `<p>${i + 1}. ${billName(s, b)}${b.repealBan ? ' (needs 67)' : ''} <small>from ${nm(b.author)}</small></p>${yn(i + 1)}`).join('')}
    ${p.job === 'leader' ? `<h3>As president</h3><p>If a vote ties, you say</p>${choose([[true, 'Yes'], [false, 'No']], ui.tie, v => { ui.tie = v; })}${s.bills.some(b => !b.repealBan) ? `<p>Veto a bill? Two-thirds of congress can override you.</p>${choose([[null, 'No veto'], ...s.bills.flatMap((b, i) => b.repealBan ? [] : [[i, `Bill ${i + 1}`]])], ui.veto, v => { ui.veto = v; })}` : ''}` : `<h3>Just in case</h3><p>If someone moves to impeach the president, you vote</p>${choose([[true, 'Remove them'], [false, 'Keep them']], ui.impeach, v => { ui.impeach = v; })}<p>If someone launches a coup, you back</p>${choose([[null, 'The republic'], ...s.players.slice(1).filter(q => q.job !== 'leader').map(q => [q.id, esc(q.name)])], ui.backs, v => { ui.backs = v; })}`}
    ${askRow()}${btn('Seal and reveal', () => { ui.year = s.year; endSession(); }, 'go')}`);
  },
  december: () => wrap(`<h2>The Session of ${ui.year}</h2><h3>The moves, all at once</h3><table>${ui.reveal.map(([i, t]) => `<tr><td>${nm(i)}</td><td>${esc(t)}</td></tr>`).join('')}</table>${(s.last || []).length ? `<h3>The votes</h3>${s.last.map((r, k) => `<p><b>${k ? ui.bills[k - 1] : 'The budget'}</b>: ${r.vetoed ? '<span class="red">vetoed</span>' : r.forced ? 'passed by decree' : r.pass ? '<span class="up">passed</span>' : '<span class="red">failed</span>'}, ${r.y} to ${r.n}${r.y === r.n && !r.vetoed && !r.forced ? `. ${nm(ui.boss)} broke the tie` : ''}<br><small>Yes: ${ui.rolls[k].flatMap((y, i) => y && ui.seatsThen[i] ? [`${nm(i)} (${ui.seatsThen[i]})`] : []).join(', ') || 'no players'}</small></p>`).join('')}` : ''}<h3>In the papers</h3>${ui.rumors.map(i => `<p>An ugly story is going around about ${i ? nm(i) : 'you'}. Nobody will say who started it.</p>`).join('')}${news(ui.before.log)}${change()}${btn(s.over ? 'Read the history book' : `On to ${s.year}`, () => { ui.amended = null; next(); }, 'go')}`),
  over: () => { const r = s.result.slice().sort((a, b) => b.total - a.total); return `<main class="one"><div><h1>${s.over === 'coup' ? 'Formerly a <s>Republic</s>' : `The Republic of ${s.country}`}</h1><p>${s.start} to ${s.year}. ${s.over === 'coup' ? `${nm(s.usurper)} ended it by force.` : 'It outlasted all of you.'} Country's health when you left: ${s.healthAtEnd.toFixed(0)}. Ten years later: ${s.healthLater.toFixed(0)}.</p>
    <h3>What history says</h3>${r.map(x => `<div class="card"><p><b>${nm(x.id)}, legacy ${x.total.toFixed(0)}</b><br>${verdict(x)}</p><p><small>Agenda: ${AGENDAS[x.agenda].text} ${x.met ? 'Done.' : 'Not done.'} Deeds ${x.parts.deeds.toFixed(0)}, agenda ${x.parts.agenda}, country ${x.parts.country.toFixed(0)}, hidden money ${x.parts.fund.toFixed(0)}.${bots[x.id] ? ` This bot was playing ${{ honest: 'honest', mixed: 'a bit of both', schemer: 'dirty' }[bots[x.id].style]}.` : ''}</small></p></div>`).join('')}
    <details><summary><b>The whole story, year by year</b></summary>${[...new Set(s.log.map(l => l.year))].map(y => `<p><b>${y}</b> ${s.log.filter(l => l.year === y && l.kind !== 'election').map(l => esc(l.text)).join(' ') || 'Nothing worth printing.'}</p>`).join('')}</details>${btn('Found another country', () => { ui = { ...fresh(), name: ui.name }; s = null; bots = []; }, 'go')}</div></main>`; },
};
function verdict(x) { const p = s.players[x.id], z = Object.entries(p.deeds).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).filter(([k]) => k !== 'served').slice(0, 2).map(([k, v]) => ({ program: 'the great public works', crisis: v > 0 ? 'keeping calm in a crisis' : 'crises left to burn', 'joint project': 'building with rivals', law: 'laws that lasted', whip: 'counting votes', elected: 'winning elections', scrutiny: 'never letting the government rest', power: v > 0 ? 'a big party' : 'a shrinking party', smear: 'stories that weren\'t true', scandal: 'getting caught', 'broke word': 'broken promises', coup: 'one very long night', 'failed coup': 'a coup that lasted an afternoon', 'kept word': 'keeping promises', treaty: 'trade deals', exposed: 'exposing crooks' }[k] || k)); return `Remembered for ${z.join(' and ') || 'very little'}.`; }
const draftCards = (l, f) => `<div class="moves">${l.map(i => btn(`<b>${i ? esc(s.players[i].name) : 'You'}</b><small>${Object.entries(ARTICLE).map(([k, [t, o]]) => `${t}: ${o[ui.drafts[i][k]]}`).join('<br>')}</small>`, () => f(i))).join('')}</div>`;
const wrap = x => `${head()}<main><div>${x}</div>${side()}</main>`;
function treasury() {
  const moved = SLOTS.reduce((a, k) => a + Math.max(0, ui.budget[k] - s.budget[k]), 0);
  return `<p>Taxes</p>${choose([[-1, 'Lower'], [0, 'Leave'], [1, 'Raise']], ui.tax, v => { ui.tax = v; })}<p>Borrow</p>${choose([[0, 'Nothing'], [1, '1 coin'], [2, '2 coins']], ui.borrow, v => { ui.borrow = v; })}<table>${SLOTS.map(k => `<tr><td>${SLOT[k][0]}<br><small>${SLOT[k][1]}</small></td><td>${btn('−', () => { ui.budget[k]--; }, '', ui.budget[k] < 1)} <b>${ui.budget[k]}</b> ${btn('+', () => { ui.budget[k]++; }, '', moved >= 3 && ui.budget[k] >= s.budget[k])}</td></tr>`).join('')}</table><p><small>About ${G.coinsAvailable(s)} coins this year, before new taxes and loans. You asked for ${SLOTS.reduce((a, k) => a + ui.budget[k], 0)}. If it doesn't match, the biggest slots get trimmed or topped up. The National Program needs at least 2.</small></p>`;
}
let shown = '';
function draw() {
  acts = {}; n = 0; const open = document.activeElement?.id; app.innerHTML = S[ui.stage](); if (open) document.getElementById(open)?.focus();
  const at = ui.stage + (s?.year ?? ''); if (at !== shown) { shown = at; scrollTo(0, 0); } save();
}
app.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (b) { acts[b.dataset.a](); draw(); } });
app.addEventListener('input', e => { if (e.target.matches('input[data-a]')) { acts[e.target.dataset.a](e.target.value); save(); } });
app.addEventListener('change', e => { const a = e.target.matches('select') && e.target.dataset.a; if (a) { acts[a](e.target.value); draw(); } });
if (!load() || !S[ui.stage]) { s = null; bots = []; ui = fresh(); }
draw();
window.game = { state: () => s, ui: () => ui }; // for tests
