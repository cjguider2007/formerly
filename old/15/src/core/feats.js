// Achievements. This watches the game from outside: it compares the country before and after each turn and never
// changes anything, so it can't make two browsers disagree. Every id is the outfit, face item or beard it unlocks.
import { JOBS } from '../rules/data.js';
const boss = s => s.players.find(p => p.job === 'leader')?.id ?? null, free = (s, i) => s.players[i].jailedUntil <= s.year;
export const picture = s => structuredClone({ ...s, log: null }); // the country as it stood
const PEACE = 6; // years in a row as War minister with no war
export class Feats {
  constructor(n) { this.won = Array.from({ length: n }, () => new Map()); this.mem = this.won.map(() => ({ run: 0, job: null, crack: 0, calm: 0, peace: 0, reign: 0, hidden: 0, prison: 0, taps: 0, bills: 0, protests: 0, solved: 0, scandals: 0, lost: 0, seats: null })); }
  win(i, id, n) { if (!this.won[i].has(id)) this.won[i].set(id, n); } // n = the turn it happened, so the results page can show it
  // January to June. a = the country before, s = after, L = what the papers wrote
  spring(a, s, moves, L, n) {
    const b = boss(a), lead = a.players[b];
    s.players.forEach((p, i) => {
      const m = this.mem[i], was = a.players[i], act = moves[i] || {}, job = was.job, win = id => this.win(i, id, n), learned = s.evidence.filter(e => e.known.includes(i) && e.about !== i && !a.evidence.find(x => x.id === e.id)?.known.includes(i));
      if (job === 'foreign' && learned.length) win('redcape'); if (job === 'interior' && learned.some(e => e.act === 'plot')) win('deerstalker');
      if (job === 'foreign' && s.countries.filter(c => c.view > 62).length >= 3) win('spike');
      if (act.do === 'spy') { if (L.some(x => x.kind === 'spy')) { m.caught = true; win('plant'); } else if ((s.taps || []).some(x => x.by === i) && ++m.taps >= 3 && !m.caught) win('tinted'); }
      if (act.do === 'steal' && job === 'treasury') m.till = true;
      if (m.till && a.evidence.some(e => e.about === i && e.act === 'steal' && !e.public && !e.known.length && moves.some((x, k) => k !== i && x && (x.do === 'audit' || (['investigate', 'spy'].includes(x.do) && x.who === i))) && !(now => now?.public || now?.known.length)(s.evidence.find(x => x.id === e.id)))) m.slipped = true;
      if (act.do === 'split' && was.party !== undefined) m.walked = true;
      if (job === 'interior' && free(a, i)) { m.crack = s.posture === 'crackdown' ? m.crack + 1 : 0; if (m.crack >= 3) win('gman'); } else m.crack = 0;
      this.always(i, s, L, n);
    });
    if (lead && ['republic', 'crowned'].includes(a.government)) { const rivals = a.players.filter(p => JOBS.includes(p.job) && p.party !== lead.party && a.players.every(q => q.party !== p.party || q.seats <= p.seats)); if (rivals.length >= 2) this.mem[b].rivals = true; }
  }
  // July to December, elections and all
  december(a, s, acts, L, n) {
    const b = boss(a), now = boss(s), g = a.government, has = (kind, re) => L.some(x => x.kind === kind && re.test(x.text)), over = type => has('solved', new RegExp(`^The ${type} is over`)), trouble = a.problems.some(x => x.type === 'strike' || x.type === 'uprising');
    const seized = has('coup', /seizes power/), failed = has('coup', /'s coup fails/), removed = has('impeach', /is removed/), voted = has('challenge', /throws out/), fell = L.some(x => x.kind === 'fall'), died = L.some(x => x.kind === 'death'), quit = L.some(x => x.kind === 'abdicate'), built = s.stats.programs > a.stats.programs, cast = L.some(x => x.kind === 'castout'), thrown = seized || removed || voted || fell || cast, vote = L.find(x => x.kind === 'election');
    s.players.forEach((p, i) => {
      const m = this.mem[i], was = a.players[i], job = was.job, act = acts[i]?.move || {}, win = id => this.win(i, id, n), out = !free(a, i), top = i === b;
      if (out) { if (++m.prison >= 3) win('long'); }
      m.run = !out && job === m.job ? m.run + 1 : out ? 0 : 1; m.job = job; if (m.run >= 12 && job !== 'opposition') win('walrus'); if (job === 'treasury' && m.run >= 5) win('cravat');
      if (JOBS.includes(job) && !out) this.win(i, `did-${job}`, n);
      a.problems.forEach((x, k) => { if (over(x.type) && act.do === 'help' && act.problem === k) { if (++m.solved >= 5) win('pipe'); if (x.type === 'foreign demand' && job === 'foreign') win('paper'); }
        if (!over(x.type) && !seized) { if (x.type === 'bank run' && job === 'treasury') win('barrel'); if (x.type === 'foreign demand' && job === 'foreign' && !(act.do === 'help' && act.problem === k)) win('kick'); } });
      if (top) {
        if (g === 'republic' || g === 'crowned') { if (failed) win('bandage'); if (built && !seized) win('vest'); if (removed) win('signs'); if (m.rivals && s.year >= a.termEnds && !thrown && s.government === g && free(s, i)) win('stovepipe'); }
        if (g === 'monarchy') { m.reign = trouble ? 0 : m.reign + 1; if (m.reign >= 5) win('garden'); if (now !== i && !died && !quit) win('ermine'); if (now === i && s.government === 'monarchy') { if (s.year - s.reignStart >= 8) win('imperial'); if (s.year - s.reignStart >= 10) win('sunking'); } }
        if (g === 'oneparty') { if (voted) win('grinning'); if (has('challenge', /challenges the chairman and loses/) || failed || has('convention', /Only/)) win('hugecap'); if (built && !seized) win('medals'); }
        if (g === 'dictatorship') { if (seized || fell) win('bath'); if (failed) win('bicorne'); if (built && !seized) win('train'); if (now === i && s.government === g && s.year - s.reignStart >= 5) win('tassel'); if (s.government === 'republic' && !thrown && (acts[i]?.charter === 'republic' || (act.do === 'convention' && act.gov === 'republic') || a.laws.voting > s.laws.voting)) win('roman'); }
        if (g === 'junta') { const asked = L.some(x => x.kind === 'demand'), gone = asked && now !== i; if (has('polls', /keeps the promise/) && a.vow?.delays === 0) win('centurion'); if ((p.delays || 0) >= 3) win('toomany'); if (seized || fell || gone) win('buttons'); m.steady = asked || now !== i ? 0 : (m.steady || 0) + 1; if (m.steady >= 5) win('parade'); }
        if (g === 'theocracy') { if (L.some(x => (x.kind === 'warn' || (x.kind === 'heresy' && !x.failed)) && x.about === i)) win('torn'); m.blest = now === i && s.church && !s.church.warned ? (m.blest || 0) + 1 : 0; if (m.blest >= 5) win('vestments'); if (s.government === 'republic' && !thrown && !died && (has('convention', /agrees/) || (has('faith', /ends/) && acts[i]?.votes?.at(-1)) || has('government', /republic again/))) win('reformer'); } else m.blest = 0;
        if (g === 'council') { const l = (s.last || []).filter(q => ['budget', 'bill', 'motion'].includes(q.kind)), mine = acts[i]?.votes || [];
          if (has('usurp', /carry the chair out/)) { win('frill'); m.refused = s.war ? 1 : 0; } if (has('usurp', /let it happen/)) win('armor'); if (l.length >= 2 && l.every(q => !q.pass)) win('ink'); const own = l.filter((q, k) => (q.kind !== 'motion' || a.motions?.[q.motion]?.do !== 'expel') && Math.abs(q.y - q.n - (mine[k] ? 1 : -1)) < 2).length; if (l.length && own >= 2 && l.some(q => q.kind === 'bill' && a.bills[q.bill]?.author === i) && l.some(q => q.kind === 'motion' && a.motions?.[q.motion]?.author === i) && l.every((q, k) => q.pass === !!mine[k])) win('zipjacket'); // own = votes the others left close enough for the chair to settle
          if (l.some(q => q.kind !== 'motion' && q.y === q.n) && has('solved', /^The .* is over/)) win('pajamas'); if (built && !seized && new Set([...(a.program?.hands || []), i]).size >= 3) win('builder'); }
        if (thrown) win('toothbrush'); if (now !== i) { m.toppled = true; m.rivals = false; } else if (s.year >= a.termEnds) m.rivals = false;
      } else if (a.crown?.id === i) { // wearing the crown over an elected government counts as being the monarch
        const still = s.crown?.id === i; m.reign = trouble ? 0 : m.reign + 1; if (m.reign >= 5) win('garden'); if (!still && !died && !quit && !s.players[i].abdicated && s.government !== 'monarchy') win('ermine');
        if (still) { if (s.year - s.crown.since >= 8) win('imperial'); if (s.year - s.crown.since >= 10) win('sunking'); }
      } else m.reign = 0;
      if (a.crown && s.crown?.id === i && a.crown.id !== i && s.crown.asHeir) win('tudor');
      if (now === i && !top) { if (g === 'junta' && s.government === 'junta' && was.lured?.[b] && L.some(x => x.kind === 'demand' && x.about === i)) win('turncoat'); if (g === 'monarchy' && s.government === 'monarchy' && a.heir === i && !seized) win('tudor'); if (m.bungled) win('patch'); if (m.walked) win('earring'); }
      if (g === 'council' && s.council?.blocs.some(x => x.members[0] === i && x.since <= a.year - 2)) win('tammany');
      if (act.do === 'coup' && failed && s.players[i].jailedUntil > a.year) m.bungled = true;
      if (job === 'treasury' && s.eco.debt <= 25) win('redlining');
      if (job === 'foreign' && s.countries.filter(c => c.view > 62).length >= 3) win('spike');
      if (job === 'war') { if (built && !seized) win('buffblue'); if (a.needs.some(x => x.slot === 'army' && L.some(l => l.kind === 'need' && l.text.includes(x.text.slice(1)))) || (!seized && s.budget.army === 0)) win('pot'); }
      if (job === 'war' && !out && !a.war && !s.war) { if (++m.peace >= PEACE) win('photo'); } else m.peace = 0;
      if (job === 'interior' && !out && !trouble && s.posture !== 'crackdown') { if (++m.calm >= 5) win('chalk'); } else m.calm = 0;
      if (job === 'interior' && act.do === 'arrest' && a.players[act.who].plot > 0 && !free(s, act.who)) win('deerstalker');
      if (job === 'opposition' && act.do === 'protest' && ++m.protests >= 5) win('march');
      if (job === 'opposition' && g === 'dictatorship') {
        if (!out && ++m.hidden >= 3) win('printer'); if (!out && !free(s, i) && L.some(x => x.kind === 'arrest')) win('trash');
        if ((seized && (s.usurper === i || (s.helped || []).includes(i))) || (fell && (p.deeds.revolution || 0) > (was.deeds.revolution || 0))) win('rebel');
      } else m.hidden = 0;
      if (g === 'dictatorship' && job !== 'leader' && acts.some(x => x?.move?.do === 'accuse' && x.move.who === i) && p.jailedUntil === was.jailedUntil) win('disguise');
      (s.last || []).forEach(q => { if (q.kind === 'bill' && q.pass && a.bills[q.bill]?.author === i && ++m.bills >= 6) win('half'); });
      if (vote?.seats) { m.lost = m.seats != null && vote.seats[i] < m.seats ? m.lost + 1 : 0; m.seats = vote.seats[i]; if (m.lost >= 3) win('egg'); }
      this.always(i, s, L, n);
    });
    if (s.over) this.end(s, n);
  }
  // one half-year of civil war. r = what war.js said happened
  war(a, s, r, n) {
    s.players.forEach((p, i) => { const m = this.mem[i], was = a.players[i]; m.peace = 0; if (r.roles[i] === 'war' && p.longshot) this.win(i, 'steel', n); if (r.roles[i] === 'war' && r.sides[i] < 2) m.general = r.now[i];
      if ((p.stole || 0) > (was.stole || 0) && p.job === 'treasury') m.till = true; if (p.fund >= 3) this.win(i, 'monocle', n); });
  }
  home(s, w, n) { s.players.forEach((p, i) => { this.mem[i].general = null; if (w.won === 0 && i === w.gen) { this.win(i, 'crushed', n); if (w.got.includes('land')) this.win(i, 'furhat', n); } if (w.won === 1 && i === w.by) this.win(i, 'flag', n); }); } // back from a foreign war
  peace(s, w, n) { if (w.boss === w.began && this.mem[w.boss].refused) this.win(w.boss, 'armor', n); this.mem.forEach(m => { m.refused = 0; }); if (w.demand) { this.win(w.boss, w.boss === w.began ? 'slouch' : 'collar', n); if (w.boss === w.began) { this.win(w.old, 'buttons', n); if (w.lured) this.win(w.boss, 'turncoat', n); } } s.players.forEach((p, i) => { if (w.side[i] === w.won && this.mem[i].general === w.won) this.win(i, 'crushed', n); this.mem[i].general = null; if (i === w.began && w.won === 0) this.win(i, 'flag', n); if (i === w.boss && s.government === 'monarchy') this.win(i, 'tricorne', n); }); }
  always(i, s, L, n) {
    const m = this.mem[i]; if (s.players[i].fund >= 3) this.win(i, 'monocle', n);
    for (const x of L) if (x.kind === 'scandal' && x.about === i) { if (/stealing/.test(x.text)) m.robber = true; if (/faking a miracle/.test(x.text)) { m.fraud = true; this.win(i, 'showman', n); } if (++m.scandals >= 2) this.win(i, 'plaster', n); }
    if (s.promises.filter(q => q.from === i && q.kept === false).length >= 3) this.win(i, 'forked', n);
    if (s.promises.filter(q => q.kind === 'silence' && q.to === i).length >= 2) this.win(i, 'cracked', n);
  }
  end(s, n) { // secrets come out when the game is over
    const t = s.result.map(r => r.total), hi = Math.max(...t), lo = Math.min(...t);
    s.players.forEach((p, i) => { const m = this.mem[i], win = id => this.win(i, id, n);
      if ((p.stole || 0) >= 2 && !m.robber) win('tooth'); if (m.slipped) win('cash'); if (p.miracle && !m.fraud) win('healer'); if (m.toppled && t[i] === lo) win('shiner');
      if (t[i] === hi && s.promises.some(q => q.kind === 'truce' && q.from === i && q.kept === false)) win('scar'); });
  }
}
