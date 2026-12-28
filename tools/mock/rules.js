// A small reader for firestore.rules, so tests check the real file. It covers only what that file uses.
export class RList extends Array { hasAll(o) { return [...o].every(x => this.includes(x)); } hasOnly(o) { return [...this].every(x => [...o].includes(x)); } hasAny(o) { return [...o].some(x => this.includes(x)); } size() { return this.length; } removeAll(o) { return RList.from([...this].filter(x => ![...o].includes(x))); } }
const eq = (a, b) => JSON.stringify(sortd(a)) === JSON.stringify(sortd(b)), sortd = x => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sortd(x[k])])) : x;
class Stop extends Error {}
const tokens = src => src.replace(/\/\/.*$/gm, '').match(/\/databases(?:\/(?:\$\((?:[^()]|\([^()]*\))*\)|[A-Za-z]+))+|'[^']*'|[A-Za-z_]\w*|\d+|==|!=|<=|>=|&&|\|\||[-+*<>!()[\]{}.,;:=/$]/g);
function exprParser(t) {
  let i = 0; const peek = () => t[i], eat = x => { if (t[i] !== x) throw new Error(`expected ${x}, got ${t[i]} near ${t.slice(i - 5, i + 5).join(' ')}`); i++; };
  const bin = (next, ops) => () => { let a = next(); while (ops.includes(peek())) { const o = t[i++], b = next(); a = ['bin', o, a, b]; } return a; };
  const args = end => { const l = []; while (peek() !== end) { l.push(or()); if (peek() === ',') i++; } eat(end); return l; };
  const prim = () => { const x = t[i++]; let a; if (x === '(') { a = or(); eat(')'); } else if (x === '[') a = ['list', args(']')]; else if (x === '{') { eat('}'); a = ['map']; } else if (x === '!') return ['not', prim()]; else if (x === '-') return ['bin', '-', ['lit', 0], prim()]; else if (x[0] === "'") a = ['lit', x.slice(1, -1)]; else if (/^\d/.test(x)) a = ['lit', +x]; else if (x.startsWith('/databases')) a = ['path', x.split(/\/(?![^(]*\))/).filter(Boolean).slice(3).map(p => p.startsWith('$(') ? exprParser(tokens(p.slice(2, -1))) : ['lit', p])]; else if (x === 'true' || x === 'false' || x === 'null') a = ['lit', JSON.parse(x)]; else a = ['var', x];
    for (;;) { if (peek() === '.') { i++; const k = t[i++]; if (peek() === '(') { i++; a = ['call', a, k, args(')')]; } else a = ['get', a, ['lit', k]]; } else if (peek() === '[') { i++; const k = or(); eat(']'); a = ['get', a, k]; } else if (peek() === '(' && a[0] === 'var') { i++; a = ['fn', a[1], args(')')]; } else return a; } };
  const mul = bin(prim, ['*']), add = bin(mul, ['+', '-']), rel = bin(add, ['<', '>', '<=', '>=', 'in', 'is']), eql = bin(rel, ['==', '!=']), and = bin(eql, ['&&']), or = bin(and, ['||']);
  const e = or(); if (i !== t.length) throw new Error('left over: ' + t.slice(i, i + 8).join(' ')); return e;
}
export function loadRules(src) {
  const t = tokens(src), fns = {}, blocks = []; let i = 0; const until = x => { const o = []; let d = 0; while (!(t[i] === x && d === 0)) { if ('([{'.includes(t[i])) d++; if (')]}'.includes(t[i])) d--; o.push(t[i++]); } i++; return o; };
  const body = path => { while (t[i] !== '}') {
    if (t[i] === 'function') { const name = t[i + 1]; i += 3; const ps = until(')').filter(x => x !== ','); i++; i++; fns[name] = [ps, exprParser(until(';'))]; i++; }
    else if (t[i] === 'match') { i++; const p = []; while (!(t[i] === '{' && t[i - 1] !== '/')) { if (t[i] === '/') i++; else if (t[i] === '{') { p.push('{' + t[i + 1]); i += 3; } else p.push(t[i++]); if (t[i] === '{' && t[i - 1] !== '/') break; } i++; body([...path, ...p]); i++; }
    else if (t[i] === 'allow') { i++; const ops = until(':').filter(x => x !== ','); i++; blocks.push({ path: path.slice(3), ops: ops.flatMap(o => o === 'read' ? ['get', 'list'] : o === 'write' ? ['create', 'update', 'delete'] : [o]), e: exprParser(until(';')) }); }
    else throw new Error('rules: ' + t.slice(i, i + 6).join(' ')); } };
  // skip "rules_version = '2'; service cloud.firestore {" and start at the root match, written without quotes
  i = t.indexOf('{') + 1; if (t[i] === 'match') { i++; while (t[i] !== '{' || t[i + 1] === 'database') i++; i++; if (t[i - 2] === undefined) i++; }
  body(['databases', '{database', 'documents']);
  // ctx: {auth, time, get(path), after(path)}. op: get|list|create|update|delete
  return function allow(op, path, ctx, old, neu) {
    const seg = path.split('/');
    for (const b of blocks) { if (!b.ops.includes(op) || b.path.length !== seg.length) continue; const vars = {}; if (!b.path.every((p, k) => p[0] === '{' ? ((vars[p.slice(1)] = seg[k]), true) : p === seg[k])) continue;
      const base = { request: { auth: ctx.auth, time: ctx.time, resource: neu ? { data: neu } : null }, resource: old ? { data: old } : null };
      const ev = (e, v) => { const [k, a, x, y] = e; switch (k) {
        case 'lit': return a; case 'list': return RList.from(a.map(z => ev(z, v))); case 'map': return {}; case 'not': return !ev(a, v); case 'path': return a.map(z => String(ev(z, v))).join('/');
        case 'var': if (a in v) return v[a]; if (a in base) return base[a]; if (a === 'string' || a === 'duration' || a === 'map') return a; throw new Stop('var ' + a);
        case 'get': { const o = ev(a, v), f = ev(x, v); if (o == null || !(f in Object(o))) throw new Stop('no field ' + f); return o[f]; }
        case 'fn': { const z = x.map(q => ev(q, v)); if (a === 'get') { const d = ctx.get(z[0]); if (!d) throw new Stop('get'); return { data: d }; } if (a === 'existsAfter') return !!ctx.after(z[0]); if (a === 'string') return String(z[0]); if (a === 'int') return parseInt(z[0]); const f = fns[a]; if (!f) throw new Error('unknown function ' + a); return ev(f[1], Object.fromEntries(f[0].map((p, q) => [p, z[q]]))); }
        case 'call': { const z = y.map(q => ev(q, v)); if (a[1] === 'duration') return z[0] * 1000; const o = ev(a, v); if (o == null) throw new Stop('null call'); if (o instanceof RList) return o[x](...z); if (typeof o === 'string') { if (x === 'size') return o.length; } if (Array.isArray(o)) return RList.from(o)[x](...z);
          if (x === 'get') return z[0] in o ? o[z[0]] : z[1]; if (x === 'size') return Object.keys(o).length; if (x === 'keys') return RList.from(Object.keys(o)); if (x === 'diff') { const q = z[0]; return { affectedKeys: 1, _k: RList.from([...new Set([...Object.keys(o), ...Object.keys(q)])].filter(f => !eq(o[f], q[f]))) }; } if (x === 'affectedKeys') return o._k; throw new Error('unknown method ' + x); }
        case 'bin': { if (a === '&&') return ev(x, v) && ev(y, v); if (a === '||') { let l; try { l = ev(x, v); } catch (er) { if (!(er instanceof Stop)) throw er; return ev(y, v); } return l || ev(y, v); }
          if (a === 'is') return typeof ev(x, v) === y[1]; const l = ev(x, v), r = ev(y, v); if ('<>+-'.includes(a[0]) && (l == null || r == null)) throw new Stop('null maths'); switch (a) { case '==': return eq(l, r); case '!=': return !eq(l, r); case '<': return l < r; case '>': return l > r; case '<=': return l <= r; case '>=': return l >= r; case '+': return l + r; case '-': return l - r; case '*': return l * r; case 'in': return Array.isArray(r) ? r.includes(l) : l in r; } } } throw new Error('expr ' + k); };
      try { if (ev(b.e, vars) === true) return true; } catch (er) { if (!(er instanceof Stop)) throw er; } }
    return false; };
}
