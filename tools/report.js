// Plays many bot games and prints what is fair and what is not. Usage: node tools/report.js [games] [players]
import { playGame } from '../src/rules/bots.js';
import { AGENDAS } from '../src/rules/data.js';
const N = +process.argv[2] || 2000, K = +process.argv[3] || 5, T = ['honest', 'mixed', 'schemer'];
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN, sd = a => { const m = avg(a); return Math.sqrt(avg(a.map(x => (x - m) ** 2))); };
const run = (name, stylesFor, rule = 'elected') => {
  const govs = {}, endGov = {}, bossPay = {};
  const by = {}, won = {}, parts = {}, ag = {}, st = {}, m1 = {}, m2 = {}, ends = {}, laws = {}, H = [], L = [], pres = [], years = [], debt = [], seat = {}, homes = {};
  for (let g = 0; g < N; g++) {
    const styles = stylesFor(g), s = playGame({ seed: g + 1, styles, rule: rule === 'any' ? null : rule }); const top = Math.max(...s.result.map(r => r.total));
    ends[s.over] = (ends[s.over] || 0) + 1; H.push(s.healthAtEnd); L.push(s.healthLater); years.push(s.year - s.start); debt.push(s.eco.debt); pres.push(new Set(s.log.filter(l => l.kind === 'president').map(l => l.text)).size);
    s.result.forEach(r => { const t = styles[r.id]; (by[t] ||= []).push(r.total); (won[t] ||= []).push(r.total === top ? 1 : 0); for (const k in r.parts) ((parts[t] ||= {})[k] ||= []).push(r.parts[k]); (ag[r.agenda] ||= []).push(r.met ? 1 : 0); });
    for (const k of ['crises', 'handled', 'programs', 'arrests', 'impeached', 'coups', 'broken', 'kept', 'lawsPassed', 'vetoes', 'threats', 'paid']) (st[k] ||= []).push(s.stats[k] || 0);
    for (const [o, m] of [[m1, s.stats.moves1], [m2, s.stats.moves2]]) for (const k in m) o[k] = (o[k] || 0) + m[k];
    s.players.forEach(p => { (homes[s.regions[p.home].name] ||= []).push(s.result[p.id].total); for (const j in p.jobYears) { const o = seat[j] ||= [0, 0]; o[0] += p.byJob?.[j] || 0; o[1] += p.jobYears[j]; } });
    for (const l of s.govLog) govs[l.gov] = (govs[l.gov] || 0) + 1; endGov[s.government] = (endGov[s.government] || 0) + 1;
    for (const k in s.laws) (laws[k] ||= [0, 0, 0, 0, 0])[s.laws[k]]++;
  }
  const f = x => x.toFixed(1), pc = x => (x * 100).toFixed(0) + '%', share = o => { const t = Object.values(o).reduce((a, b) => a + b, 0); return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v / t)}`).join(', '); };
  console.log(`\n== ${name} (${N} games, ${K} players)`);
  for (const t of T) if (by[t]) console.log(`${t.padEnd(8)} legacy ${f(avg(by[t]))} (spread ${f(sd(by[t]))})  top score ${pc(avg(won[t]))}   ` + Object.entries(parts[t]).map(([k, v]) => `${k} ${f(avg(v))}`).join('  '));
  console.log('ends', share(ends), '| years', f(avg(years)), '| presidents', f(avg(pres)), '| health', f(avg(H)), '-> ten years on', f(avg(L)), '| debt', f(avg(debt)));
  console.log('governments seen per game', Object.entries(govs).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join('  '), '| at the end', share(endGov));
  console.log('per game', Object.entries(st).map(([k, v]) => `${k} ${avg(v).toFixed(2)}`).join('  '));
  console.log('agendas met', Object.keys(AGENDAS).map(a => `${a} ${ag[a] ? pc(avg(ag[a])) : '-'}`).join('  '));
  console.log('legacy per year by seat', Object.entries(seat).map(([j, [a, n]]) => `${j} ${(a / n).toFixed(2)}`).join('  ')); console.log('legacy by home', Object.entries(homes).map(([k, v]) => `${k} ${f(avg(v))}`).join('  '));
  console.log('turn one:', share(m1)); console.log('turn two:', share(m2));
  console.log('final laws', Object.entries(laws).map(([k, v]) => `${k} ${v.map(x => pc(x / N)).join('/')}`).join('  '));
};
const mixd = g => Array.from({ length: K }, (_, i) => T[(i + g) % 3]);
if (process.argv.includes('--govs')) for (const r of ['elected', 'crown', 'party', 'strongman', 'any']) run('starts as ' + r, mixd, r); else run('mixed table', mixd);
if (!process.argv.includes('--quick') && !process.argv.includes('--govs')) { run('all honest', () => Array(K).fill('honest')); run('all schemers', () => Array(K).fill('schemer')); }

