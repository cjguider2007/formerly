// The country: eight regions, who leads each one, trouble, and the neighbors. 480 by 270.
// d = { title: [line, name], gov, people: [{ name, color }], regions: [{ inf, angry, simmer }], pins: [{ region, text, year }], rail, views, home, pick }
import { W, H, C, mix, BAY, D, vn, begin, end, put, getp, fillPoly, silk, spr, halo, silkAt, rectf, shadowRect, mixHex, snap, unsnap } from './kit.js';
export const REG=[['HIGHMOOR',178,86,'mine','#a9a288',[8,20,10,12,40,10]],['IRONVALE',246,82,'mill','#b09a86',[30,18,14,8,22,8]],['EASTMARCH',318,96,'fort','#a3ab86',[14,10,8,16,44,8]],['GOLDFIELD',170,134,'farm','#c9b874',[16,40,20,6,8,10]],['CROWNHAVEN',243,132,'crown','#cf9f78',[38,14,18,16,6,8]],['MILLBROOK',314,146,'rail','#9db08a',[24,12,28,10,18,8]],['PORT MERRIN',196,178,'port','#8fae9e',[10,42,12,20,6,10]],['SANDREACH',276,182,'oil','#d3bf94',[18,12,38,18,6,8]]];
const NB=[['SELMARK',62,60,8],['SELMARK',58,150,9],['VARKOVY',170,22,8],['VARKOVY',250,14,10],['VARKOVY',330,26,9],['OSTREL',412,84,8],['OSTREL',420,160,9]];
export const NBC={SELMARK:'#b7b093',VARKOVY:'#a79a8c',OSTREL:'#b3a78f',BRANNICA:'#aaa995'};
export function world(x,y){ // returns {k:'sea'|'home'|'for', i}
  const wx=x+(vn(x*.045,y*.045)-.5)*22+(vn(x*.16+9,y*.16)-.5)*7, wy=y+(vn(x*.045+50,y*.045+7)-.5)*22+(vn(x*.16+31,y*.16)-.5)*7;
  const coast=203+10*Math.sin(wx*.026+1)-26*Math.exp(-(((wx-140)/26)**2))-20*Math.exp(-(((wx-238)/13)**2))+(wx>350?(wx-350)*.1:0);
  const south=250-24*Math.exp(-(((wx-262)/78)**4));
  if(wy>south) return {k:'for',n:'BRANNICA',i:wx<262?8:9};
  if(wy>coast) return {k:'sea'};
  if(((wx-300)/13)**2+((wy-120)/7)**2<1) return {k:'sea',lake:1};
  let b=1e9,r=null; for(let i=0;i<REG.length;i++){ const d=(wx-REG[i][1])**2+(wy-REG[i][2])**2; if(d<b){b=d;r={k:'home',i};} }
  for(const n of NB){ const d=(wx-n[1])**2+(wy-n[2])**2-(n[0]==='VARKOVY'?-300:0); if(d<b){b=d;r={k:'for',n:n[0],i:n[3]};} }
  return r;
}
const wid=w=>w.k==='sea'?'s':w.k==='home'?'h'+w.i:'f'+w.n;
export const ICON={
 mine:['......b......','.....bbs.....','....bwbss....','...bwbbsss...','..bbbbkksss..','.bbbbkkkksss.','bbbbbkkkkssss','bbbbbkkkkssss'],
 mill:['.g...........','gg..k..k.....','....k..k..k..','....k..k..k..','.r..rr.rr.rr.','rrrrrrrrrrrrr','rwrwrwrrwwrrr','rrrrrrrrkkrrr'],
 fort:['s.s.s...s.s.s','sssss...sssss','sbbbs.r.sbbbs','sbbbsrrrsbbbs','sssssssssssss','sbbbbbkbbbbbs','sbbbbkkkbbbbs','sbbbbkkkbbbbs'],
 farm:['......r......','.....rrr.....','....rrrrr..y.','...wwwwwww.yy','...wkwwkww.yy','y.ywwwkkwwyyy','yyywwwkkwwygy','gygygygygygyg'],
 crown:['......y......','.y...yyy...y.','.yy.yywyy.yy.','.yyyyyyyyyyy.','.yryyyryyyry.','.ooooooooooo.','.............'],
 rail:['....g........','...gg........','..k......kkk.','..k..kk..kwk.','.rrrrrrrrkwk.','.rrrrrrrrrrr.','kkkrkkkrrkkk.','.k...k....k..'],
 port:['......s......','.....s.s.....','......s......','...sssssss...','......s......','s.....s.....s','ss....s....ss','.sss.sss.sss.','...sssssss...'],
 oil:['......k......','.....kkk.....','.....k.k.....','....k.k.k....','....kk.kk....','...k..k..k...','...kkkkkkk...','..k...k...k..']};
export const IP={k:'#2e2824',b:'#6e6a62',s:'#4a4a4c',w:'#efe6cc',r:'#9c3a30',g:'#7a7a6a',y:'#d9ae44',o:'#a87828'};
const OTHER='#8d8674', BAN={republic:['#6b1d1c','#8f2b27'],monarchy:['#4a1a38','#6a2450'],oneparty:['#4a4a1e','#6a6a2c'],dictatorship:['#143a42','#24505a'],junta:['#30351f','#4a5230'],theocracy:['#1f3f46','#2c5a60'],council:['#5a2c1c','#7a3a24'],crowned:['#4a1a4a','#6a2a6e']};
let id=null, wm=null; const ground={}; // the shape of the land never changes, so it is worked out once
const SPOTS=[[['VARKOVY PASS',168,30,'mine'],['VARKOVY PLAINS',320,34,'farm'],['VARKOVY CITY',250,32,'crown']],[['SELMARK HILLS',72,92,'mine'],['SELMARK CITY',62,150,'crown']],[['OSTREL WOODS',414,92,'farm'],['OSTREL CITY',420,152,'crown']],[['BRANNICA COAST',212,244,'port'],['BRANNICA CITY',312,244,'crown']]]; // the neighbors' own places, for a war or for land won in one
export const spots=(c,all)=>c==null?REG:REG.concat(SPOTS[c].slice(0,all?9:1).map(q=>[q[0],q[1],q[2],q[3],NBC[NAMES[c]]])), NAMES=['VARKOVY','SELMARK','OSTREL','BRANNICA'];
export const turn=(w,c,all)=>c!=null&&w.k==='for'&&w.n===NAMES[c]&&(all||w.i===8)?{k:'home',i:w.i}:w; // that country's land counts as part of the map
let had=null;
function land(c=null){ if(wm&&had===c) return; had=c; id=new Array(480*270); wm=new Array(480*270); for(let y=0;y<270;y++) for(let x=0;x<480;x++){ const w=turn(world(x,y),c); wm[y*480+x]=w; id[y*480+x]=wid(w); } }
export function regionAt(x,y){ if(!wm) land(); const w=wm[Math.max(0,Math.min(269,y|0))*480+Math.max(0,Math.min(479,x|0))]; return w.k==='home'?w.i:null; }
export const lead=r=>{ const t=Math.max(...r.inf), l=r.inf.map((v,i)=>[v,i]).filter(q=>t-q[0]<.5); return l.length===1&&t>0?l[0][1]:null; };
export const POWERS=[['Kestren',16,202,'LENDS MONEY','#2f4a6a',['......w......','.....www.....','w...wwwww...w','ww.wwwwwww.ww','.wwwwwwwwwww.','..wwwwwwwww..','....wwwww....','...w.www.w...','..w..www..w..']],['Orlande',382,202,'SELLS ARMS','#6a2f2f',['......y......','..y...y...y..','...y.www.y...','....wwwww....','yyywwwwwwwyyy','....wwwww....','...y.www.y...','..y...y...y..','......y......']]];
export function draw(cv,d){
  begin(cv,480,270); land(d.annex??null); const all=spots(d.annex), top=d.regions.map(r=>r.lost!=null?null:lead(r)), key=(d.annex??'')+d.regions.map(r=>r.lost??'').join()+top.map(t=>t==null?'-':d.people[t].color).join();
  const at=(x,y)=>id[Math.max(0,Math.min(H-1,y))*W+Math.max(0,Math.min(W-1,x))];
  if(ground.key===key) unsnap(ground.px); else {
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const w=wm[y*W+x]; let c; const n=vn(x*.5,y*.5);
    if(w.k==='sea'){ let near=9; for(let r=1;r<8&&near===9;r++) for(const [a,b] of [[r,0],[-r,0],[0,r],[0,-r]]) if(at(x+a,y+b)!=='s'){near=r;break;} c=C(near<=2?'#9db4b6':near===5?'#8aa5ad':'#6f8f9e'); if(near>7&&((y%9===0&&vn(x*.12,y)>.62))) c=C('#83a0aa'); }
    else if(w.k==='home'&&d.regions[w.i].lost!=null){ c=C(NBC[NAMES[d.regions[w.i].lost]]); if((x+y)%6===0) c=mix(c,[70,58,44],.2); if((x-y+600)%9<2) c=mix(c,[143,43,39],.35); }
    else if(w.k==='home'){ c=C(all[w.i][4]); if(top[w.i]!=null) c=mix(c,C(d.people[top[w.i]].color),.46); if(n>.72) c=mix(c,[255,245,215],.16); else if(n<.24) c=mix(c,[60,44,30],.12); }
    else { c=C(NBC[w.n]); if((x+y)%6===0) c=mix(c,[70,58,44],.2); }
    const me=at(x,y); let bord=0; for(const [a,b] of [[1,0],[0,1]]){ const o=at(x+a,y+b); if(o!==me){ const ho=o[0]==='h', hm=me[0]==='h'; if(o==='s'||me==='s') bord=Math.max(bord,3); else if(ho!==hm) bord=Math.max(bord,4); else if(ho&&hm) bord=Math.max(bord,1); else bord=Math.max(bord,2); } }
    if(bord===1) c=((x+y)%4<3)?C('#6d5a44'):c; if(bord===2) c=C('#6f624f'); if(bord===3) c=C('#3f3a34'); if(bord===4) c=C('#6b1d1c'); put(x,y,c); }
  for(let y=1;y<H-1;y++) for(let x=1;x<W-1;x++){ const me=at(x,y); if(me[0]==='h'){ let e=0; for(let r=1;r<=2;r++) for(const [a,b] of [[r,0],[-r,0],[0,r],[0,-r]]) if(at(x+a,y+b)[0]==='f') e=e||r; if(e===1) put(x,y,C('#8f2b27')); else if(e===2) put(x,y,mix(getp(x,y),[160,50,44],.45)); } }
  // mountains, woods, fields as light decoration
  const peak=(x,y)=>spr(['...s...','..ssb..','.sswbb.','ssssbbb'],x,y,{s:'#e4dcc4',b:'#7d7466',w:'#efe8d4'}); for(const [x,y] of [[150,60],[161,64],[206,62],[154,98],[205,102],[285,60],[296,64],[112,40],[122,46],[102,48],[186,30],[196,34],[300,26]]) peak(x,y);
  const tree=(x,y)=>spr(['.g.','ggg','.k.'],x,y,{g:'#5d7a52',k:'#4a3a28'}); for(const [x,y] of [[340,130],[345,135],[338,162],[344,168],[350,158],[288,146],[292,152],[372,120],[380,128],[374,136],[430,120],[438,126],[84,110],[92,116],[80,120]]) tree(x,y);
  ground.key=key; ground.px=snap(); }
  if(d.pick!=null) for(let y=2;y<H-2;y++) for(let x=2;x<W-2;x++) if(at(x,y)==='h'+d.pick&&[[2,0],[-2,0],[0,2],[0,-2],[1,1],[-1,-1]].some(([a,b])=>at(x+a,y+b)!==at(x,y))) put(x,y,C('#fff4d8'));
  const rail=(p)=>{ let n=0; for(let k=0;k<p.length-1;k++){ const a=p[k],b=p[k+1],L2=Math.hypot(b[0]-a[0],b[1]-a[1]); for(let s=0;s<L2;s++,n++){ const x=Math.round(a[0]+(b[0]-a[0])*s/L2), y=Math.round(a[1]+(b[1]-a[1])*s/L2); put(x,y,C('#2e2824')); if(n%4===0){ const nx=Math.abs(b[0]-a[0])>Math.abs(b[1]-a[1]); put(x+(nx?0:1),y+(nx?1:0),C('#2e2824')); put(x-(nx?0:1),y-(nx?1:0),C('#2e2824')); } } } };
  if(d.rail){ rail([[238,128],[226,112],[240,98],[246,86]]); rail([[230,134],[214,150],[206,166]]); rail([[268,137],[282,140],[302,140]]); }
  const say=(n,x,y,word)=>{ const vw=d.views?.[n]; halo(vw||word,x,y,vw==='hostile'?'#8f1f1f':vw==='friendly'?'#2f5a34':'#5e5242'); };
  silkAt('SELMARK',62,112,'#4a4034','#b7b093'); silkAt('VARKOVY',250,19,'#4a3a34','#a79a8c'); silkAt('OSTREL',416,122,'#4a4034','#b3a78f'); silkAt('BRANNICA',262,240,'#44443a','#aaa995');
  say('Selmark',62,122,'RICH TRADERS'); say('Varkovy',250,29,'LARGE AND AGGRESSIVE'); say('Ostrel',416,132,'NEAR COLLAPSE'); say('Brannica',262,250,'SHARES YOUR CULTURE');
  spr(['...k....','..wkw...','.wwkww..','...k....','rrrrrrr.','.rrrrr..'],222,214,{k:'#3a2e24',w:'#efe6cc',r:'#7a3a2a'},true); spr(['...k....','..wkw...','.wwkww..','...k....','rrrrrrr.','.rrrrr..'],346,225,{k:'#3a2e24',w:'#efe6cc',r:'#7a3a2a'},true);
  { const cx=112,cy=222; for(let a=0;a<360;a+=3){ put(Math.round(cx+Math.cos(a*D)*11),Math.round(cy+Math.sin(a*D)*11),C('#d9cfb2')); } fillPoly([[cx,cy-14],[cx+3,cy],[cx-3,cy]],C('#c3343c')); fillPoly([[cx,cy+14],[cx+3,cy],[cx-3,cy]],C('#efe6cc')); fillPoly([[cx-14,cy],[cx,cy-3],[cx,cy+3]],C('#d9cfb2')); fillPoly([[cx+14,cy],[cx,cy-3],[cx,cy+3]],C('#d9cfb2')); halo('N',cx,cy-21,'#efe6cc'); }

  all.forEach(([n0,x,y,ic,c],i)=>{ const r=d.regions[i], n=i>7?r.name.toUpperCase():n0; if(r.lost!=null){ halo(n,x,y+2,'#4a3a34',mixHex(NBC[NAMES[r.lost]],'#fff4d8',.4)); halo('LOST '+(r.lostIn||''),x,y+10,'#8f1f1f'); return; } const rows=ICON[ic], iw=rows[0].length, tint=top[i]==null?c:mixHex(c,d.people[top[i]].color,.46); spr(rows,Math.round(x-iw/2),y-10,IP,true); halo(n,x,y+2,'#1c1410',mixHex(tint,'#fff4d8',.5));
    if(d.home===i) spr(['..k..','.krk.','krrrk','kwkwk','kwkwk'],x+11,y-7,{k:'#2a211a',r:'#c3343c',w:'#efe6cc'});
    if(r.angry||r.simmer) spr(['..r..','.rr..','.ryr.','ryyrr','ryyyr','.rrr.'],x-17,y-8,r.angry?{r:'#c3242c',y:'#ffcf5a'}:{r:'#a86a2c',y:'#e8b860'},true);
    const bw=40, bx=Math.round(x-bw/2), by=y+9, sum=Math.max(100,r.inf.reduce((a,b)=>a+b,0)); shadowRect(bx,by+1,bw+2,6,.35); rectf(bx-1,by-1,bw+2,6,'#2a211a'); rectf(bx,by,bw,4,OTHER); let t=0; r.inf.forEach((q,k)=>{ const a=Math.round(t/sum*bw); t+=q; const b=Math.round(t/sum*bw); if(b>a){ rectf(bx+a,by,b-a,4,d.people[k].color); rectf(bx+a,by,b-a,1,mixHex(d.people[k].color,'#fff4d8',.3)); } }); });
  const used={}; d.pins.forEach((p,k)=>{ const [,rx,ry]=REG[p.region??4], j=used[p.region]=(used[p.region]||0)+1, w=Math.max(p.text.length,(p.year+'').length+6)*4+9, x=Math.max(14,Math.min(466-w,rx-(w>>1))), y=ry-13-j*17; shadowRect(x+2,y+2,w,15,.4); rectf(x,y,w,15,'#f2d45c'); rectf(x,y,w,1,'#fbe99a'); halo(p.text,x+w/2,y+2,'#7a1f1f'); halo('SINCE '+p.year,x+w/2,y+8,'#5a4a20'); for(let a=-2;a<3;a++) for(let b=-2;b<3;b++) if(a*a+b*b<6) put(x+w-3+a,y+b,C(a+b<-1?'#f08070':'#c3343c')); });
  const power=(n,x,y,l1,col,emb)=>{ const vw=d.views?.[n]; shadowRect(x+3,y+4,82,40,.5); rectf(x,y,82,40,'#e6dcc0'); rectf(x,y,82,1,'#f6eed8'); rectf(x,y+39,82,1,'#b8ab8a'); rectf(x+3,y+3,22,34,col); rectf(x+3,y+3,22,1,mixHex(col,'#fff4d8',.4)); spr(emb,x+7,y+11,{w:'#efe6cc',y:'#d9ae44'}); halo(n,x+54,y+6,'#2a211a'); halo('GREAT POWER',x+54,y+17,'#6a5a44'); halo(vw||l1,x+54,y+26,vw==='friendly'?'#2f5a34':'#8f2b27'); for(let a=-2;a<3;a++) for(let b=-2;b<3;b++) if(a*a+b*b<6) put(x+41+a,y+1+b,C(a+b<-1?'#f2d890':'#b8913e')); };
  POWERS.forEach(q => power(...q));
  const [b0,b1]=BAN[d.gov]||BAN.republic, name=d.title[1].toUpperCase(), cw=Math.max(112,Math.min(180,silk(name).w+16)); shadowRect(17,18,cw,33,.5); rectf(14,14,cw,33,b0); rectf(14,14,cw,1,mixHex(b1,'#ffffff',.25)); rectf(16,16,cw-4,29,b1); for(let x=18;x<10+cw;x++){ put(x,18,C('#d9ae44')); put(x,42,C('#d9ae44')); } halo(d.title[0],14+cw/2,22,'#f2e4bc'); silkAt(name,14+cw/2,31,'#fff4d8');
  const L=[...d.people,{name:'Other',color:OTHER}], rows=Math.ceil(L.length/2), lh=13+rows*9; shadowRect(369,18,98,lh,.5); rectf(366,14,98,lh,'#e6dcc0'); rectf(366,14,98,1,'#f6eed8'); halo('WHO LEADS',415,17,'#2a211a'); L.forEach((p,i)=>{ const x=371+(i%2)*47, y=26+Math.floor(i/2)*9, s=p.name.replace(/[^\x20-\x7e]/g,'').slice(0,9)||'?', w=s.length*4-1+2*(s.toUpperCase().split('M').length-1); rectf(x,y,5,5,p.color); halo(s,x+8+w/2,y,'#2a211a'); });
  // paper folds, vignette, wood frame
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ let c=getp(x,y); if(x===160||x===320||y===135) c=mix(c,[70,54,38],.18); if(x===161||x===321||y===136) c=mix(c,[255,248,225],.14); const nx=(x-240)/240, ny=(y-135)/135; let Lm=1.04-.2*(nx*nx*.6+ny*ny*.5); Lm=Math.floor(Lm/.05+BAY[(y&3)*4+(x&3)])*.05; c=[Math.min(255,c[0]*Lm*1.01),Math.min(255,c[1]*Lm),Math.min(255,c[2]*Lm*.96)];
    const e=Math.min(x,W-1-x,y,H-1-y); if(e<8){ const g=vn(x*.05,y*.4)+vn(x*.4,y*.05); c=C(e===7?'#1c120c':e===6?'#8a5a36':e===0?'#8a5a36':g>1.05?'#6c4227':'#583320'); } else if(e<11) c=mix(c,[30,20,14],.35); put(x,y,c); }
  end();
}
