// The rooms where each year's Session happens. Each takes the real result and a moment in time, and draws that moment.
// d = { gov, people: [{ name, seats, look, color, vote, jailed, favor, said }], leader, item: { title, y, n, need, result, good }, ind: [yes, all], shown: 0..1, done }
import { W, H, C, mix, BAY, D, hash, vn, begin, end, put, getp, fillPoly, vtText, shade, spr, halo, rectf, shadowRect, mixHex, bubble, snap, unsnap, origin } from './kit.js';
import { portrait, PW, PH, SK, HAIRC } from './face.js';
export const COLORS = ['#c0473f', '#3f78a8', '#d0a03a', '#7a5a94', '#5c8a4c', '#3f8a8a'], IND = '#8d8674';
const up = s => String(s).toUpperCase().replace(/→/g, 'TO').normalize('NFD').replace(/[^A-Z0-9 .,:\-+%/!?'$&]/g, ''), fit = (s, w) => { s = up(s); const long = t => t.length * 4 + 2 * (t.split('M').length - 1); while (long(s) > w && s.length > 3) s = s.slice(0, -1); return s; };
const seen = new Map(), pic = l => { const k = JSON.stringify(l); if (!seen.has(k)) { if (seen.size > 60) seen.clear(); seen.set(k, portrait(l)); } return seen.get(k); };
function cut(l, x, y, dim = 1) { const q = pic({ ...l, bg: 'none' }); for (let j = 0; j < PH; j++) for (let i = 0; i < PW; i++) { const c = q.d[j * PW + i]; if (c) put(x + i, y + j, [c[0] * dim, c[1] * dim, c[2] * dim]); } }
let X0 = 0, X1 = 480, Y0 = 0, Y1 = 270; // the part of the room this window shows. The room itself is always 0 to 480 by 0 to 270
function above() { for (let y = Y0; y < 0; y++) for (let x = X0; x < X1; x++) put(x, y, y > -5 ? C(y === -5 || y === -1 ? '#7a5a24' : '#c9a24a') : mix(C(x % 48 < 3 && x % 48 >= 0 || (y + 480) % 40 < 3 ? '#2a1a14' : '#1a100e'), [8, 6, 10], Math.min(.8, -y / 260))); }
function finish(x0, vig) { for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const nx = (x - x0) / 280, ny = (y - 110) / 190; let L = Math.max(.3, 1.1 - vig * (nx * nx + ny * ny)); L = Math.floor(L / .06 + BAY[(y & 3) * 4 + (x & 3)]) * .06; const c = getp(x, y); put(x, y, [Math.min(255, c[0] * L * 1.02), Math.min(255, c[1] * L), Math.min(255, c[2] * L * .94)]); } }
const plate = (x, y, w, a, b) => { shadowRect(x + 1, y + 2, w, b ? 17 : 10, .5); rectf(x, y, w, b ? 17 : 10, '#b8913e'); rectf(x, y, w, 1, '#f0d58e'); rectf(x, y + (b ? 16 : 9), w, 1, '#7a5a24'); halo(fit(a, w - 2), x + w / 2, y + 2, '#2a1a10'); if (b) halo(fit(b, w - 2), x + w / 2, y + 9, '#5a3a1a'); };
const bill = (d, y, c = '#8f2b27') => { shadowRect(93, y + 3, 300, 17, .5); rectf(90, y, 300, 17, '#efe6cc'); rectf(90, y, 300, 1, '#fffbe8'); rectf(90, y, 4, 17, c); halo(fit(d.item.title, 290), 241, y + 3, '#2a211a'); halo(fit(d.done ? d.item.result : d.item.wait || 'THE COUNT IS ON', 290), 241, y + 10, d.done ? (d.item.good ? '#3f7a3a' : '#8f2b27') : '#7a6a50'); };
let kept = {};
const base = (key, f) => { key += [X0, X1, Y0, Y1]; if (kept.key !== key) { above(); f(); kept = { key, s: snap() }; } else unsnap(kept.s); };

// ---------------------------------------------------------------- republic, and the party hall
function chamber(d) {
  const n = d.people.length;
  const hall = d.gov === 'oneparty' && d.hall;
  base('chamber' + hall, () => { if (hall) return hallBack();
  for(let y=0;y<Y1;y++) for(let x=X0;x<X1;x++){ const d=Math.hypot((x-240)/1.35,(y-52)/.8); let c; if(y<48){ c=C((x+4e3)%40<2?'#2a170f':(x+4e3)%40<4?'#7a4e30':(y%24<1?'#2f1b12':vn(x*.3,y*.05)>.5?'#5a3520':'#523019')); } else { const row=Math.floor((d-54)/15); c=C(d<50?'#6b2024':d<54?'#c9a24a':row<5?(((d-54)%15)<3?'#8a5a38':row%2?'#4a2a1a':'#543120'):'#3a2015'); } put(x,y,c); }
  // flag behind the podium
  rectf(214,4,52,40,'#d9ae44'); rectf(215,5,50,38,'#8f2b27'); rectf(215,17,50,14,'#efe6cc'); for(let a=-7;a<8;a++) for(let b=-7;b<8;b++) if(a*a+b*b<46) put(240+a,24+b,C(a*a+b*b>30?'#d9ae44':'#2c4a68')); spr(['..w..','.www.','wwwww','.www.','.w.w.'],238,22,{w:'#efe6cc'});
  // podium and president
  shadowRect(220,50,46,22,.4); rectf(218,46,44,20,'#7a4a2c'); rectf(216,44,48,3,'#c08a50'); rectf(222,50,36,12,'#64391f');  
  });
  { const l = d.people[d.leader].look, m = ['..hhhh..', '.hhhhhh.', '.hssssh.', '.hssssh.', '..ssss..', '.bbttbb.', 'bbbttbbb'], col = { h: l.hair === 'bald' ? SK[l.skin] : HAIRC[l.hc], s: SK[l.skin], b: l.outfit.c || '#33343e', t: '#c9a24a' }; m.forEach((q, j) => [...q].forEach((ch, a) => { if (col[ch]) rectf(232 + a * 2, 30 + j * 2, 2, 2, col[ch]); })); halo(fit(d.lead, 40), 240, 54, '#e8c868'); }
  const seats = []; [14, 17, 20, 23, 26].forEach((n, r) => { for (let k = 0; k < n; k++) { const a = (172 - 164 * k / (n - 1)) * D, R = 61 + r * 15; seats.push({ x: 240 + Math.cos(a) * R * 1.35, y: 52 + Math.sin(a) * R * .8, a }); } });
  seats.sort((p, q) => q.a - p.a); // yes sits on the left, no on the right, independents in the middle
  const list = [], add = (n, c, v, who = null) => { for (let k = 0; k < n; k++) list.push({ c, v, who }); }, ppl = d.people.map((p, i) => ({ ...p, i }));
  for (const p of ppl.filter(p => p.vote === true)) add(p.seats, p.color, 1, p.i); add(d.ind[0], IND, 1); add(d.ind[1] - d.ind[0], IND, 0); for (const p of ppl.filter(p => p.vote === false)) add(p.seats, p.color, 0, p.i); for (const p of ppl.filter(p => p.vote === null)) add(p.seats, p.color, null, p.i);
  const flips = seats.map((_, i) => hash(i, 11)); let yes = 0, no = 0; seats.forEach((s, i) => { Object.assign(s, list[i] || { c: null }); s.up = d.shown >= 1 || (s.who == null ? d.turn - n > flips[i] : d.turn > d.order.indexOf(s.who) + .35 + flips[i] * .5); if (s.c && s.up) { if (s.v === 1) yes++; else if (s.v === 0) no++; } });
  if (d.shown >= 1) { yes = d.item.y; no = d.item.n; }
  seats.sort((p, q) => p.y - q.y).forEach((s, k) => { if (!s.c) return; const X = Math.round(s.x) - 3, Y = Math.round(s.y) - 5, sk = SK[Math.floor(hash(k, 3) * 6)], hr = ['#2b2628', '#5a3a26', '#8a8474', '#a4502c'][Math.floor(hash(k, 8) * 4)]; if (s.v === null) { rectf(X, Y + 3, 7, 5, '#24140c'); return; }
    shadowRect(X + 1, Y + 4, 8, 6, .4); rectf(X + 1, Y, 5, 2, hr); rectf(X + 1, Y + 2, 5, 3, sk); rectf(X + 5, Y + 2, 1, 3, mixHex(sk, '#1c1410', .35)); rectf(X, Y + 5, 7, 4, s.c); rectf(X, Y + 5, 7, 1, mixHex(s.c, '#fff4d8', .35));
    if (hall) { if (s.up && s.v) { rectf(X + 6, Y - 5, 2, 8, sk); rectf(X + 6, Y - 6, 3, 2, mixHex(sk, '#fff4d8', .3)); } else if (s.up) rectf(X + 1, Y + 7, 5, 2, sk); return; }
    if (s.up) { rectf(X + 6, Y - 3, 4, 5, s.v ? '#f4eedd' : '#8c1f22'); rectf(X + 6, Y - 3, 4, 1, s.v ? '#ffffff' : '#c3343c'); } else rectf(X + 6, Y - 1, 4, 3, '#6a5a44'); });
  const board = (x, l, n, c) => { shadowRect(x + 3, 9, 64, 32, .5); rectf(x, 6, 64, 32, '#c9a24a'); rectf(x + 2, 8, 60, 28, '#14120f'); vtText(l, x + 20, 12, c, 1, 'center'); vtText(String(n), x + 46, 12, '#ffe9a8', 1, 'center'); }; board(40, 'YES', yes, '#b8f5a8'); board(376, 'NO', no, '#f08070');
  bill(d, 165); rectf(X0, 186, X1 - X0, Y1 - 186, '#2a1810'); for (let x = X0; x < X1; x++) { put(x, 186, C('#c08a50')); put(x, 187, C('#7a4a2c')); }
  const w = 480 / d.people.length; d.people.forEach((p, k) => { const x = Math.round(k * w + (w - 86) / 2), q = pic(p.look), at = d.order.indexOf(k), open = d.turn > at + .3, now = !d.wait && !d.done && d.turn >= at && d.turn < at + 1, v = p.vote; if (now) { rectf(x - 4, 188, 92, 79, '#d9ae44'); rectf(x - 3, 189, 90, 77, '#4a2c1a'); } shadowRect(x + 2, 193, 54, 60, .5); rectf(x - 1, 191, 52, 60, p.box === 'VOTED' ? '#d9ae44' : !open || v == null ? '#6a5a44' : v ? '#6fae62' : '#b8403c'); for (let j = 0; j < 58; j++) for (let a = 0; a < 50; a++) put(x + a, 192 + j, q.d[(j + 8) * PW + a + 7]); rectf(x - 1, 251, 52, 2, p.color);
    halo(String(p.seats), x + 69, 195, '#f2e4bc'); halo('SEATS', x + 69, 203, '#b39a74'); rectf(x + 53, 213, 32, 19, '#14120f'); if (v === null) halo('AWAY', x + 69, 220, '#a8906a'); else if (p.box) halo(p.box, x + 69, 220, p.box === 'VOTED' ? '#ffd77a' : '#a8906a'); else if (open) vtText(v ? 'YES' : 'NO', x + 69, 214, v ? '#b8f5a8' : '#f08070', 1, 'center'); if (d.done && d.item.tie && k === d.leader) halo('+ TIE', x + 69, 238, '#ffd77a'); halo(fit(p.name, w - 4), x + 42, 258, '#f2e4bc'); });
  finish(240, .3);
}
function hallBack() { // first draft of the one-party hall: one banner, one color, open hands
  const A = '#4a2a4e', B = '#5c3660'; for (let y = 0; y < Y1; y++) for (let x = X0; x < X1; x++) { const d = Math.hypot((x - 240) / 1.35, (y - 52) / .8); let c; if (y < 48) { const f = Math.sin(x * .3) * .5 + .5; c = mixHex('#2c1830', A, Math.round(f * 4) / 4); } else { const row = Math.floor((d - 54) / 15); c = d < 50 ? '#3a3036' : d < 54 ? '#c9a24a' : row < 5 ? ((d - 54) % 15 < 3 ? '#6a5660' : row % 2 ? '#352830' : '#3e2f38') : '#241a22'; } put(x, y, C(c)); }
  for (const x of [128, 322]) { rectf(x, 0, 30, 46, '#d9ae44'); rectf(x + 2, 0, 26, 44, B); for (let b = -6; b < 7; b++) for (let c = -6; c < 7; c++) if (b * b + c * c < 34) put(x + 15 + b, 16 + c, C('#e8c868')); for (const y of [28, 33, 38]) rectf(x + 6, y, 18, 2, '#b8913e'); }
  rectf(204, 2, 72, 44, '#d9ae44'); rectf(206, 4, 68, 40, B); for (let a = 0; a < 16; a++) { const t = a * Math.PI / 8; fillPoly([[240 + Math.cos(t - .09) * 13, 24 + Math.sin(t - .09) * 13], [240 + Math.cos(t + .09) * 13, 24 + Math.sin(t + .09) * 13], [240 + Math.cos(t) * 19, 24 + Math.sin(t) * 19]], C('#e8c868')); } for (let a = -11; a < 12; a++) for (let b = -11; b < 12; b++) if (a * a + b * b < 118) put(240 + a, 24 + b, C(a * a + b * b > 86 ? '#b8913e' : '#e8c868'));
  shadowRect(200, 50, 86, 22, .4); rectf(196, 46, 88, 20, '#4a3240'); rectf(194, 44, 92, 3, '#c9a24a'); rectf(200, 50, 80, 12, '#38242f');
}

// ---------------------------------------------------------------- monarchy
function throne(d) {
  base('throne', () => {
  for(let y=0;y<Y1;y++) for(let x=X0;x<X1;x++){ const br=(y%14<1)||((x+3400+(Math.floor(y/14)%2)*17)%34<1); let c; if(y<128) c=br?'#4e4a5c':vn(x*.1,y*.1)>.55?'#67627a':'#5f5a70'; else { const t=(y-128)/78, u=(x-240)/(1+t*1.4); c=((Math.floor(u/26)+Math.floor(Math.pow(t,.7)*6))&1)?'#8a7f78':'#6c6260'; } put(x,y,C(c)); }
  // stained windows
  const sw=(wx,cs)=>{ for(let y=2;y<82;y++) for(let x=0;x<34;x++){ const top=y<18?Math.abs(x-16.5)/17>Math.sqrt(Math.max(0,1-((18-y)/17)**2)):0; if(top) continue; const e=Math.min(x,33-x); const lead=e<2||y>79||(x+y)%13===0||(x-y+130)%13===0; put(wx+x,y,C(lead?'#24202c':cs[(Math.floor((x+y)/13)+Math.floor((x-y+130)/13)*2)%cs.length])); } }; const cs=['#d9ae44','#a8323a','#3f6a94','#7a5a94','#e8d4a4']; for(const x of [-98,-42,14,70,376,432,488,544]) sw(x,cs);
  // columns
  for(const x of [118,340]){ for(let y=0;y<150;y++) for(let i=0;i<22;i++) put(x+i,y,shade('#b8ad9c',.8-Math.abs(i-7)/22*.7-(i%5===0?.1:0))); rectf(x-4,146,30,6,'#a89d8a'); rectf(x-6,151,34,5,'#8a7f70'); rectf(x-4,0,30,5,'#c8bca8'); }
  // canopy and steps
  fillPoly([[166,0],[314,0],[298,104],[182,104]],(x,y)=>{ const f=Math.sin((x-240)*.42); put(x,y,shade('#6a1a2a',.55+f*.18)); }); for(let x=166;x<314;x++) for(let k=0;k<5;k++) if(k<3||x%4<2) put(x,8+k+Math.round(Math.sin(x*.21)*2),C(k<2?'#e8c868':'#b8913e'));
  for(let s=0;s<4;s++){ const w=70+s*18,y=112+s*9; rectf(240-w,y,w*2,9,s%2?'#9c9184':'#a89d90'); rectf(240-w,y,w*2,1,'#cfc4b2'); rectf(240-w,y+8,w*2,1,'#5a5148'); }
  fillPoly([[214,112],[266,112],[300,206],[180,206]],(x,y)=>{ const e=Math.abs(x-240)/(26+(y-112)*.36); put(x,y,C(e>.9?'#d9ae44':e>.84?'#6a1420':(y<148&&(y-112)%9===8)?'#5a1018':'#8f2030')); });
  // throne
  rectf(196,12,88,100,'#7a5a24'); rectf(199,14,82,98,'#d9ae44'); rectf(204,20,72,92,'#4a1a4a'); for(let y=26;y<108;y+=10) for(let x=210;x<272;x+=10) put(x+((y/10|0)%2?5:0),y,C('#e8c868')); for(const x of [196,276]) { rectf(x,4,8,12,'#e8c868'); rectf(x+2,1,4,4,'#a8232b'); }
  });
  const king = d.people[d.leader]; cut(king.look, 208, 34);
  rectf(199,109,82,7,'#d9ae44'); rectf(199,109,82,1,'#f4dc92'); rectf(199,115,82,1,'#7a5a24');

  const favor = (x, y, v) => { rectf(x - 1, y - 1, 42, 5, '#1c1512'); rectf(x, y, 40, 3, '#4a4038'); rectf(x, y, Math.round(v * .4), 3, v > 60 ? '#6fae62' : v > 35 ? '#d9ae44' : '#b8403c'); };
  const spots = [[122, 62], [294, 62], [22, 86], [394, 86], [206, 118]], court = d.people.map((p, i) => ({ ...p, i })).filter(p => p.i !== d.leader).sort((a, b) => (b.i === d.heir) - (a.i === d.heir));
  court.forEach((p, k) => { const [x, y] = spots[k]; if (!p.jailed) { shadowRect(x + 6, y + 72, 58, 7, .4); cut(p.look, x, y, .95); } plate(x + 2, y + 72, 60, p.name, p.jailed ? 'IN PRISON' : p.i === d.heir ? 'NAMED HEIR' : p.job); if (p.favor != null) favor(x + 12, y + 91, p.favor); if (p.box && !p.jailed) bubble(x + 18, y - 14 < 2 ? 2 : y - 14, [p.box === 'VOTED' ? 'READY' : '...'], x + 30, y + 8, '#f2ead2', '#3a2a1a'); else if (d.turn > d.order.indexOf(p.i) + .3 && p.vote != null && !p.jailed) bubble(x + 18, y - 14 < 2 ? 2 : y - 14, [p.vote ? 'AYE' : 'NAY'], x + 30, y + 8, p.vote ? '#dff0d0' : '#8f1f24', p.vote ? '#2a5a2a' : '#fff0dc'); });
  rectf(X0, 206, X1 - X0, Y1 - 206, '#241420'); for (let x = X0; x < X1; x++) { put(x, 206, C('#d9ae44')); put(x, 207, C('#7a5a24')); }
  for(let y=Y0;y<206;y++) for(let x=X0;x<X1;x++){ const s=((x-y*.55)%150+150)%150; let L2=Math.max(.3,1.1-.34*Math.hypot((x-240)/260,(y-90)/190))+(s>36&&s<74&&y>30&&BAY[(y&3)*4+(x&3)]<.5?.12:0); L2=Math.floor(L2/.06+BAY[(y&3)*4+(x&3)])*.06; const c=getp(x,y); put(x,y,[Math.min(255,c[0]*L2*1.03),Math.min(255,c[1]*L2),Math.min(255,c[2]*L2*.95)]); }

  bill(d, 222, '#7a1f2a'); halo(fit(d.wait ? 'THE COUNCIL IS THINKING' : d.budget ? 'THE CROWN SETS THE BUDGET' : `THE COUNCIL SAYS: ${Math.round(d.item.y * Math.min(1, d.shown))} YES, ${Math.round(d.item.n * Math.min(1, d.shown))} NO`, 300), 240, 247, '#d9c49a'); halo(fit(`${d.lead} DECIDES`, 300), 240, 257, '#a8906a');
}

// ---------------------------------------------------------------- dictatorship
function table(d) {
  base('table', () => {
  for(let y=0;y<Y1;y++) for(let x=X0;x<X1;x++){ let c=(x+6e3)%60<2?'#120e12':y>84?mixHex('#2c1e20','#171013',Math.min(1,(y-84)/110)):vn(x*.02,y*.3)>.5?'#2b2228':'#271f24'; put(x,y,C(c)); }
  // tall windows with cold light
  for(const wx of [-90,-32,26,84,366,424,482,540]) for(let y=0;y<76;y++) for(let x=0;x<30;x++){ const e=Math.min(x,29-x); put(wx+x,y,C(e<2||x===14||x===15||y%19<1||y>73?'#100c10':'#4a5a70')); if(e>=2&&x!==14&&x!==15&&y%19>=1&&y<=73) put(wx+x,y,mix(C('#33425a'),C('#6f829c'),Math.floor(y/76*5+BAY[(y&3)*4+(x&3)])/5)); }
  // banners
  for(const bx of [134,298]){ rectf(bx,0,48,92,'#24505a'); rectf(bx,0,4,92,'#d9ae44'); rectf(bx+44,0,4,92,'#d9ae44'); for(let y=0;y<92;y++) for(let x=4;x<44;x++) if(Math.sin(x*.45)>.6) put(bx+x,y,C('#1c424c')); for(const sy of [22,58]){ const P=[]; for(let k=0;k<10;k++){ const a=(-90+k*36)*D,R=k%2?5:12; P.push([bx+24+Math.cos(a)*R,sy+Math.sin(a)*R]); } fillPoly(P,C('#d9ae44')); } for(let i=0;i<48;i+=4) rectf(bx+i,92,2,3,'#d9ae44'); }
  shadowRect(198,14,88,92,.35); rectf(196,8,88,96,'#3a1a16'); rectf(198,10,84,92,'#8a6a2a'); rectf(200,12,80,90,'#5a1a1e'); for(let y=16;y<100;y+=9) for(let x=206;x<276;x+=9) put(x+((y/9|0)%2?4:0),y,C('#d9ae44'));
  });
  cut({ ...d.people[d.leader].look, brow: 'angry' }, 208, 18);
  const chair = (x, y) => { shadowRect(x + 3, y + 3, 60, 76, .4); rectf(x, y, 60, 78, '#2a1712'); rectf(x + 3, y + 3, 54, 74, '#4a2a20'); }, spots = [[94, 34], [328, 34], [26, 66], [396, 66]], rest = d.people.map((p, i) => ({ ...p, i })).filter(p => p.i !== d.leader);
  rest.slice(0, 4).forEach((p, k) => { const [x, y] = spots[k]; chair(x, y); if (p.jailed) { halo(fit(p.name, 54), x + 30, y + 26, '#c8a878'); halo('IN PRISON', x + 30, y + 35, '#8f7a60'); } else cut({ ...p.look, brow: p.said === 'object' ? 'angry' : p.said === 'dodge' ? 'worry' : p.look.brow }, x - 2, y + 4, .9); });
  const T0=[[154,100],[326,100],[424,196],[56,196]]; fillPoly(T0.map(p=>[p[0]+3,p[1]+7]),C('#120a08')); fillPoly(T0,(x,y)=>{ const d=Math.hypot((x-240)/150,(y-132)/52); const g=Math.sin(y*.9+vn(x*.03,y*.2)*6)*.5+.5; const c=mix(C(g>.6?'#6a3a22':g>.3?'#5c3019':'#4c2814'),C('#e8b870'),Math.max(0,.42-d*.42)); put(x,y,c); });
  for(let k=0;k<100;k++){ const t=k/100; put(Math.round(154+172*t),100,C('#c08a50')); } fillPoly([[56,196],[424,196],[424,202],[56,202]],C('#2e170d')); 
  const sheet=(x,y,s)=>fillPoly([[x,y],[x+20,y],[x+20+s,y+10],[x+s,y+10]],C('#e8dfc6')); sheet(170,112,-3); sheet(286,114,4); sheet(110,152,-6); sheet(346,154,6); for(const [x,y,s] of [[170,112,-3],[286,114,4],[110,152,-6],[346,154,6]]) for(let r=0;r<3;r++) for(let i=3;i<16;i++) put(x+i+Math.round(s*r/3),y+2+r*3,C('#8f8671'));

  const near = rest[4]; if (near) { rectf(206, 150, 68, 56, '#2a1712'); rectf(210, 154, 60, 52, '#4a2a20'); if (!near.jailed) { const l = near.look; for (let y = -18; y < 18; y++) for (let x = -15; x < 16; x++) if ((x / 15) ** 2 + (y / 18) ** 2 < 1) put(240 + x, 158 + y, shade(l.outfit.hat ? '#4a4a3e' : l.hair === 'bald' ? SK[l.skin] : HAIRC[l.hc], .5 - x / 60)); rectf(218, 176, 44, 30, l.outfit.c || '#4a4a3e'); } }
  for(let y=Y0;y<206;y++) for(let x=X0;x<X1;x++){ const d=Math.hypot((x-240)/250,(y-112)/150); let L2=Math.max(.22,1.2-d*.62); L2=Math.floor(L2/.07+BAY[(y&3)*4+(x&3)])*.07; const c=getp(x,y); put(x,y,[Math.min(255,c[0]*L2*1.04),Math.min(255,c[1]*L2),Math.min(255,c[2]*L2*.92)]); }

  const words = { pledge: ['PLEDGES', '#8fcf80'], dodge: ['DODGES', '#e8c060'], object: ['OBJECTS', '#f08070'] }, at = [[124, 28], [358, 28], [56, 60], [426, 60], [240, 198]];
  rest.forEach((p, k) => { if (p.jailed) return; const [x, y] = at[k], w = words[p.said]; halo(fit(p.name, 60), x, y - (k === 4 ? 0 : 8), '#f2e4bc', '#17100e'); if (p.box) halo(p.box === 'VOTED' ? 'READY' : 'THINKING', x, y + (k === 4 ? 8 : 0), p.box === 'VOTED' ? '#ffd77a' : '#a8906a', '#17100e'); else if (w && d.turn > d.order.indexOf(p.i) + .3) halo(w[0], x, y + (k === 4 ? 8 : 0), w[1], '#17100e'); });
  rectf(X0, 208, X1 - X0, Y1 - 208, '#1a1010'); for (let x = X0; x < X1; x++) { put(x, 208, C('#a8232b')); put(x, 209, C('#5a1418')); }
  bill(d, 224, '#a8232b'); halo(fit(d.item.note || 'NOBODY VOTES HERE', 300), 240, 250, '#a8906a');
}
export function draw(canvas, d, w = 480, h = 270) { const ox = Math.round((w - 480) / 2), oy = Math.round((h - 270) * .6); X0 = -ox; X1 = w - ox; Y0 = -oy; Y1 = h - oy; begin(canvas, w, h); origin(ox, oy); d.order ||= d.people.map((_, i) => i); d.turn ??= d.shown * (d.people.length + 1); (d.gov === 'monarchy' ? throne : d.gov === 'dictatorship' ? table : chamber)(d); end(); }
