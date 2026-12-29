// Test back end: talks to tools/mock/server.js, which enforces the real firestore.rules. Opened with ?fake=name.
// It also copies Firestore's awkward habits: writes show up locally before the server accepts them (?lag=ms),
// and the computer's clock may be wrong (?skew=ms).
const q = new URLSearchParams(location.search), me = q.get('fake'), lag = +q.get('lag') || 0, skew = +q.get('skew') || 0;
if (skew) { const real = Date.now.bind(Date); Date.now = () => real() + skew; }
export const DELETE = { __del: 1 }, NOW = { __now: 1 };
const wait = ms => new Promise(r => setTimeout(r, ms)), pending = new Set();
const call = async (op, b) => { const r = await fetch('/api/' + op, { method: 'POST', body: JSON.stringify({ ...b, uid: me }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j.v; };
const put = (o, f) => { o = structuredClone(o); for (const [k, x] of Object.entries(f)) { const s = k.split('.'); let t = o; while (s.length > 1) t = t[s.shift()] ??= {}; if (x?.__del) delete t[s[0]]; else t[s[0]] = x; } return o; };
const local = (p, v) => { for (const l of pending) for (const w of l) if (w.p === p) v = w.v ? { ...w.v } : v && put(v, w.f); return v; };
const write = async l => { pending.add(l); try { if (lag) await wait(lag); return await call('write', { l }); } finally { pending.delete(l); } };
const get = async p => { if (lag) await wait(lag / 2); return local(p, await call('get', { p })); };
const list = async (p, w) => { if (lag) await wait(lag / 2); const out = new Map((await call('list', { p, w })).map(x => [x.id, x])); for (const l of pending) for (const x of l) if (x.v && x.p.startsWith(p + '/') && x.p.split('/').length === p.split('/').length + 1 && (!w || x.v[w[0]] === w[1])) out.set(x.p.split('/').pop(), { id: x.p.split('/').pop(), ...x.v }); return [...out.values()]; };
const poll = (f, cb, bad) => { let on = true, last; (async () => { while (on) { try { const v = await f(), s = JSON.stringify(v); if (on && s !== last) { last = s; cb(v); } } catch (e) { on = false; bad?.(e); } await wait(120); } })(); return () => { on = false; }; };
export default {
  kind: 'fake', DELETE, NOW, onUser(cb) { setTimeout(() => cb({ uid: me, name: me }), 0); }, async signIn() {}, async signOut() {},
  get, list, async findLobby(code) { return (await list('games', ['code', code]))[0] || null; },
  watch: (p, cb, bad) => poll(() => get(p), cb, bad), watchList: (p, w, cb, bad) => poll(() => list(p, w), cb, bad),
  set: (p, v) => write([{ p, v }]), patch: (p, f) => write([{ p, f }]),
  startTurn: (g, n, v) => write([{ p: `games/${g}/turns/${n}`, v: { ...v, start: { __now: 1 } }, once: 1 }]),
  seal: (g, n, uid, v) => write([{ p: `games/${g}/turns/${n}/sealed/${uid}`, v }, { p: `games/${g}/turns/${n}`, f: { [`done.${uid}`]: true } }]),
  say: (g, id, v) => write([{ p: `games/${g}/wire/${id}`, v: { ...v, at: { __now: 1 } } }]),
};
