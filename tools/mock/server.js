// Serves the site plus a pretend Firestore that enforces firestore.rules. Usage: node tools/mock/server.js [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { loadRules } from './rules.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), allow = loadRules(fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8'));
export function makeStore() {
  const D = new Map(); let skew = 0; const now = () => Date.now() + skew, clone = x => x == null ? null : JSON.parse(JSON.stringify(x));
  const ctx = (uid, over = {}) => ({ auth: uid ? { uid } : null, time: now(), get: p => D.get(p), after: p => p in over ? over[p] : D.get(p) });
  const no = p => { throw Object.assign(new Error('permission-denied ' + p), { denied: true }); };
  return { D, stats: { reads: 0, writes: 0 }, skip(ms) { skew += ms; },
    get(uid, p) { const v = D.get(p); if (!allow('get', p, ctx(uid), v || null)) { if (v || !allow('get', p, ctx(uid), {})) no(p); } return clone(v); },
    list(uid, p, w) { const out = [...D].filter(([k]) => k.startsWith(p + '/') && k.split('/').length === p.split('/').length + 1).filter(([, v]) => !w || v[w[0]] === w[1]); // a query must be allowed by its own filter, whatever it finds
      if (!allow('list', p + '/*', ctx(uid), w ? { [w[0]]: w[1] } : {})) no(p); return out.map(([k, v]) => ({ id: k.split('/').pop(), ...clone(v) })); },
    write(uid, l) { const t = now(), next = {}; for (const w of l) { if (w.once && D.has(w.p)) return;
        const old = clone(next[w.p] ?? D.get(w.p)); let v; if (w.v) { v = clone(w.v); for (const k in v) if (v[k]?.__now) v[k] = t; } else { if (!old) no(w.p); v = clone(old); for (const [k, x] of Object.entries(w.f)) { const s = k.split('.'); let o = v; while (s.length > 1) o = o[s.shift()] ??= {}; if (x?.__del) delete o[s[0]]; else o[s[0]] = x?.__now ? t : x; } } next[w.p] = v; }
      for (const p in next) { const old = D.get(p) || null, c = ctx(uid, next); c.time = t; if (!allow(old ? 'update' : 'create', p, c, old, next[p])) no(p); } for (const p in next) D.set(p, next[p]); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const S = makeStore(), T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
  http.createServer((q, r) => { if (q.method === 'POST') { let b = ''; q.on('data', c => b += c).on('end', () => { try { const j = JSON.parse(b), op = q.url.split('/').pop(); let v = null; if (op === 'get') v = S.get(j.uid, j.p); if (op === 'list') v = S.list(j.uid, j.p, j.w); if (op === 'write') S.write(j.uid, j.l); if (op === 'skip') S.skip(j.ms); if (op === 'dump') v = [...S.D]; r.end(JSON.stringify({ v })); } catch (e) { r.statusCode = e.denied ? 403 : 500; r.end(JSON.stringify({ error: e.message })); if (!e.denied) console.error(e); } }); return; }
    const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!p.startsWith(root) || !fs.existsSync(p)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(p)] || 'text/plain'); r.setHeader('cache-control', 'no-store'); r.end(fs.readFileSync(p)); }).listen(+process.argv[2] || 8200, '127.0.0.1');
}
