// The title screen. Every launch picks what the republic turned into. land = the last country played, or Halvoria.
import { origin, C, mix, BAY, D, hash, vn, begin, end, put, getp, fillPoly, silk, Tex, shade, spr, halo, rectf, shadowRect, mixHex } from './kit.js';
import { SK } from './face.js';
export const KINDS=[
  {sky:['#2c2a52','#a85a5e','#f2b56a'],stone:'#d8c4a4',dark:1,stamp:['NOW A','KINGDOM'],word:'KINGDOM',ban:'#7a1f3a',date:'EST. 1920. RENAMED THIS MORNING',mark:'crown',coat:'#a8232b',hat:'crown'},
  {sky:['#0e1420','#26303e','#4a4a52'],stone:'#7c8290',dark:.62,stamp:['NOW A','DICTATORSHIP'],word:'STATE',ban:'#24505a',rain:1,date:'EST. 1920. UNTIL FURTHER NOTICE',mark:'star',coat:'#5a5a46',hat:'cap'},
  {sky:['#5a86a0','#a8bcb4','#ecd9a8'],stone:'#d2c8b0',dark:1,stamp:['NOW A','ONE-PARTY STATE'],word:'PARTY',ban:'#6a6a2c',date:'EST. 1920. EVERYONE AGREED',mark:'sun',coat:'#7a7a6e',hat:''},
];
const star=(x,y,R,c)=>{ const P=[]; for(let k=0;k<10;k++){ const a=(-90+k*36)*D,q=k%2?R*.4:R; P.push([x+.5+Math.cos(a)*q,y+.5+Math.sin(a)*q]); } fillPoly(P,C(c)); };
const emblem=(o,x,y,big)=>{ const c=big?'#f2d890':'#d9ae44'; if(o.mark==='star') star(x,y,big?6:5,c); else if(o.mark==='sun'){ const r=big?3:2; for(let a=-r;a<=r;a++) for(let b=-r;b<=r;b++) if(a*a+b*b<=r*r+1) put(x+a,y+b,C(c)); for(let k=0;k<8;k++) put(Math.round(x+Math.cos(k*45*D)*(r+2.4)),Math.round(y+Math.sin(k*45*D)*(r+2.4)),C(c)); } else if(big) spr(['y.y.y.y','yyyyyyy','yyyyyyy','.yyyyy.'],x-3,y-2,{y:c}); else spr(['y.y.y','yyyyy','yyyyy'],x-2,y-2,{y:c}); };
function bigText(str,cx,y,s,face,edge,sh){ const m=silk(str), x0=Math.round(cx-m.w*s/2), on=(i,j)=>j>=0&&j<m.bits.length&&i>=0&&i<m.w&&m.bits[j][i];
  m.bits.forEach((r,j)=>r.forEach((v,i)=>{ if(v) rectf(x0+i*s+sh,y+j*s+sh,s+1,s+1,'#120c10'); })); m.bits.forEach((r,j)=>r.forEach((v,i)=>{ if(v) rectf(x0+i*s-1,y+j*s-1,s+2,s+2,'#1c1216'); }));
  m.bits.forEach((r,j)=>r.forEach((v,i)=>{ if(!v) return; for(let b=0;b<s;b++) for(let a=0;a<s;a++){ const Y=j*s+b,t=Y/(m.bits.length*s); let c=mix(C(face[0]),C(face[1]),Math.min(1,Math.floor(t*4+BAY[((y+Y)&3)*4+((x0+i*s+a)&3)])/4)); if(b===0&&!on(i,j-1)) c=C(edge); if(b===s-1&&!on(i,j+1)) c=mix(c,[40,20,20],.45); put(x0+i*s+a,y+Y,c); } })); return {x0,w:m.w*s,h:m.bits.length*s}; }
function stampTex(ls,col){ const ws=ls.map(l=>silk(l).w), w=Math.max(...ws)+12, h=ls.length*9+9, t=new Tex(w,h,null); t.rect(0,0,w,2,col); t.rect(0,h-2,w,2,col); t.rect(0,0,2,h,col); t.rect(w-2,0,2,h,col); t.rect(3,3,w-6,h-6,'#f2e8d0'); t.rect(3,3,w-6,1,col); t.rect(3,h-4,w-6,1,col); ls.forEach((l,i)=>t.text(l,w/2,6+i*9,col,{font:'silk',align:'center',s:1})); for(let i=0;i<t.d.length;i++) if(t.d[i]===col&&(i%w<4||i%w>w-5||(i/w|0)<4||(i/w|0)>h-5)&&hash(i%w,i/w|0)<.14) t.d[i]='#f2e8d0'; return t; }
function tilt(t,x,y,k){ for(let q=0;q<2;q++) for(let j=0;j<t.h;j++) for(let i=0;i<t.w;i++){ const c=t.get(i,j); if(!c) continue; const Y=y+j-Math.round((i-t.w/2)*k); if(q===0){ if(j===t.h-1||i===t.w-1) for(let a=1;a<3;a++) put(x+i+a,Y+a,mix(getp(x+i+a,Y+a),[16,10,14],.5)); } else put(x+i,Y,C(c)); } }
// w by h dots, whatever shape the window is. The building stands on G; the lettering keeps to the top.
export function draw(cv,o,land='HALVORIA',w=480,h=270){ if(silk('REPUBLIC OF '+land).w>226) land='HALVORIA';
  begin(cv,w,h); const G=212, OX=Math.round((w-480)/2), OY=Math.max(212,Math.min(h-58,Math.round(h*.6)))-G, LY=Math.min(40,Math.max(0,Math.round((h-300)*.14))), X0=-OX, X1=w-OX, Y0=-OY, H=h-OY, tight=w<440&&h>330; origin(OX,OY);
  for(let y=Y0;y<G;y++) for(let x=X0;x<X1;x++){ const t=Math.floor((y-Y0)/(G-Y0)*9+BAY[(y&3)*4+(x&3)])/9; put(x,y,t<.5?mix(C(o.sky[0]),C(o.sky[1]),t*2):mix(C(o.sky[1]),C(o.sky[2]),Math.min(1,(t-.5)*2))); }
  if(!o.rain){ for(let y=120;y<G;y++) for(let x=X0;x<X1;x++){ const d=Math.hypot(x-392,(y-196)*1.1); if(d<22) put(x,y,C('#ffe6a8')); else if(d<70&&BAY[(y&3)*4+(x&3)]<(1-d/70)*.7) put(x,y,mix(getp(x,y),[255,214,140],.5)); } }
  const cloud=(cx,cy,r,c)=>{ for(let y=-r;y<r*.5;y++) for(let x=-r*3;x<r*3;x++){ const n=vn((x+cx)*.09,(y+cy)*.2); if((x/(r*3))**2+(y/r)**2+n*.7<.95) { const X=cx+x|0, Y=cy+y|0; if(X>=X0&&X<X1&&Y>=Y0) put(X,Y,mix(getp(X,Y),C(c),.55)); }; } }; (o.rain?[[90,40,20],[260,26,22],[410,52,22],[180,84,16],[330,92,18]]:[[70,92,12],[420,84,13],[330,126,9],[120,138,8]]).concat(OY>40?[[150,40,13],[340,14,11],[210,-24,9]].filter(q=>q[1]>Y0+LY+110):[],w>520?[[-20,60,12],[510,120,11]]:[]).forEach(q=>cloud(...q,o.rain?'#1a202c':o.mark==='sun'?'#fbf2dc':'#e89a78'));
  // skyline
  for(let x=X0;x<X1;x++){ const b=Math.floor(x/19), h=20+hash(b,o.rain?4:4)*34; for(let y=G-h|0;y<G;y++) put(x,y,C(o.rain?'#1c2430':(((x%19)+19)%19<1?'#5a3a4c':'#6e4656'))); if(((x%5)+5)%5===2&&hash(x,1)<.5) for(let q=0;q<3;q++) if(hash(x,q)<.5) put(x,(G-h+5+q*7)|0,C('#ffd77a'),1); }
  const st=(b,x,y)=>shade(o.stone,Math.max(.1,(b+(vn(x*.2,y*.2)-.5)*.06))*o.dark);
  // wings
  for(const [a,b] of [[52,132],[348,428]]){ for(let y=134;y<G;y++) for(let x=a;x<b;x++) put(x,y,st(a<200?.56:.44,x,y)); for(let x=a-3;x<b+3;x++) for(let y=130;y<136;y++) put(x,y,st(y<132?.8:y>134?.3:.6,x,y)); for(let k=0;k<5;k++){ const wx=a+8+k*14; for(const wy of [144,176]) for(let y=0;y<22;y++) for(let x=0;x<8;x++){ const lit=hash(k+a,wy)<.55; const top=y<3&&(x===0||x===7); if(!top) put(wx+x,wy+y,lit?C(y%8<1||x===4?'#8a5a2a':'#ffd98a'):C(y%8<1||x===4?'#1c1c26':'#3a3c4c'),lit); } } }
  // steps
  for(let s=0;s<6;s++){ const y=184+s*5, w=126+s*7; for(let x=240-w;x<240+w;x++) for(let k=0;k<5;k++) put(x,y+k,st(k<2?.82:.42,x,y)); }
  // portico: dark interior, door, columns
  rectf(128,120,224,65,o.rain?'#1a1c24':'#4a3038'); for(let y=138;y<184;y++) for(let x=224;x<256;x++){ const a=y<146&&Math.hypot((x-239.5)/16,(y-146)/8)>1; if(!a) put(x,y,C(x===239||x===240?'#2a1a10':(x-224)%8<1||y%15<1?'#7a4a20':'#ffcf7a'),1); }
  for(let i=0;i<8;i++){ const cx=136+i*29.6|0; for(let y=126;y<182;y++) for(let x=-6;x<6;x++) put(cx+x,y,st(.86-(x+6)/12*.6-(x%3===0?.12:0),cx+x,y)); for(const [yy,h,w] of [[120,4,9],[124,3,8],[180,4,9]]) for(let y=0;y<h;y++) for(let x=-w;x<w;x++) put(cx+x,yy+y,st(y===0?.88:.6-x*.012,cx+x,yy)); }
  // entablature + pediment
  for(let y=104;y<121;y++) for(let x=122;x<358;x++) put(x,y,st(y<106?.92:y>118?.3:.68,x,y)); fillPoly([[116,104],[240,72],[364,104]],(x,y)=>put(x,y,st(.74,x,y))); fillPoly([[134,101],[240,76],[346,101]],(x,y)=>put(x,y,st(.44,x,y))); for(let t=0;t<=124;t++) for(let k=0;k<3;k++){ put(116+t,Math.round(103-t*.258)+k,st(.94-k*.12,t,k)); put(364-t,Math.round(103-t*.258)+k,st(.72-k*.12,t,k)); }
  for(let a=-8;a<9;a++) for(let b=-8;b<9;b++){ const d=a*a+b*b; if(d<66) put(240+a,92+b,C(d>44?'#d9ae44':'#5a3a2a')); } emblem(o,240,92,1);
  // frieze: carved words
  const full='REPUBLIC OF '+land, m=silk(full), fx=Math.round(240-m.w/2), wW=silk('REPUBLIC').w; m.bits.forEach((r,j)=>r.forEach((q,i)=>{ if(q){ put(fx+i,109+j,C(o.rain?'#22242c':'#5a4634')); put(fx+i,110+j,mix(getp(fx+i,110+j),C(o.stone),.0)); } }));
  // ladder, worker, crooked new sign
  const lx=fx-9; for(let y=112;y<186;y++){ const d=Math.round((186-y)*.05); put(lx+d,y,C('#8a5a2a')); put(lx+1+d,y,C('#5a3a1a')); put(lx+8+d,y,C('#8a5a2a')); put(lx+9+d,y,C('#5a3a1a')); if(y%5===0) for(let x=1;x<9;x++) put(lx+x+d,y,C('#a8743c')); }
  { const w=wW+6,t=new Tex(w,12,'#a8743c'); t.rect(0,0,w,1,'#d0a060'); t.rect(0,11,w,1,'#6a4420'); for(let i=0;i<w;i++) if(hash(i,3)<.2) t.rect(i,1+hash(i,4)*9|0,3,1,'#94632f'); t.text(o.word,w/2,3,'#fff0c8',{font:'silk',align:'center',s:1}); shadowRect(fx-1,110,w,10,.35); tilt(t,fx-3,109,.09); put(fx+wW-1,109,C('#e8e4d8')); }
  spr(['..yy..','.yyyy.','..ss..','..ss.s','.bbbbs','.bbbb.','.bbbb.','..bb..','.b..b.','.b..b.'],lx+3,122,{y:'#d9ae44',s:'#c68a5c',b:'#3f6a94'});
  // side banners on the building
  for(const x of [140,326]){ rectf(x,128,14,44,o.ban); rectf(x,128,14,1,'#d9ae44'); rectf(x,128,1,44,'#d9ae44'); rectf(x+13,128,1,44,'#d9ae44'); fillPoly([[x,172],[x+14,172],[x+7,180]],C(o.ban)); emblem(o,x+7,146,0); }
  // plaza
  for(let y=G;y<H;y++) for(let x=X0;x<X1;x++){ const t=(y-G)/58, u=(x-240)/(1+t*1.6), sg=(Math.floor(u/11)+Math.floor(Math.pow(t,.6)*9))&1; let c=mix(C(o.rain?'#2c323c':'#8a6660'),C(o.rain?'#14181f':'#4a343c'),Math.min(1,t)); if(sg) c=mix(c,[0,0,0],.14); if(o.rain&&hash(x>>2,y)<.12) c=mix(c,[150,170,190],.3); if(Math.abs(x-240)<26+t*40&&t<.7) c=mix(c,o.rain?[255,200,120]:[255,190,130],.18*(1-t)); put(x,y,c); }
  // founders on the steps
  const man=(x,y,c,sk,hr,ex)=>{ shadowRect(x-1,y+15,8,2,.4); rectf(x+1,y,4,2,hr); rectf(x+1,y+2,4,3,sk); rectf(x,y+5,6,6,c); rectf(x,y+5,6,1,mixHex(c,'#fff4d8',.3)); rectf(x+1,y+11,2,5,'#1c1a20'); rectf(x+4,y+11,2,5,'#1c1a20'); if(ex==='crown'){ rectf(x,y-1,6,2,'#f0c850'); put(x,y-2,C('#f0c850')); put(x+2,y-2,C('#f0c850')); put(x+5,y-2,C('#f0c850')); rectf(x-1,y+5,8,9,'#a8232b'); rectf(x-1,y+5,8,2,'#f2ead8'); } if(ex==='cap'){ rectf(x-1,y-1,8,2,'#4a4e3a'); rectf(x,y+1,6,1,'#1c1c18'); } if(ex==='top') rectf(x+1,y-4,4,5,'#1c1a20'); if(ex==='hat'){ rectf(x-1,y,8,1,'#2a2622'); rectf(x+1,y-2,4,2,'#2a2622'); } };
  man(237,178,o.coat,SK[1],'#5a3a26',o.hat); man(212,190,'#24232a',SK[0],'#9b9890','top'); man(262,190,'#3a3b42',SK[4],'#2b2628','hat'); man(192,198,'#4c5a44',SK[3],'#2b2628'); man(286,198,'#7a6a48',SK[0],'#a4502c');
  // plinth with only the boots left. On a tall screen the pieces lie further out on the square
  if(tight) origin(OX+60,OY+Math.min(44,Math.round((H-270)*.35)));
  shadowRect(30,236,52,8,.45); for(let y=196;y<240;y++) for(let x=28;x<76;x++){ const cap=y<201||y>234; if(!cap&&(x<32||x>71)) continue; put(x,y,st(cap?.8-(x-28)*.004:.66-(x-28)*.007,x,y)); } rectf(32,210,40,15,'#b8913e'); rectf(32,210,40,1,'#f0d58e'); halo('OUR FIRST',52,212,'#3a2410'); halo('LEADER',52,218,'#3a2410'); for(const x of [43,54]){ rectf(x,186,6,8,'#5a7a6a'); rectf(x-1,193,9,3,'#4a6a5a'); rectf(x,186,2,8,'#7a9a88'); put(x+1,185,C('#5a7a6a')); put(x+4,185,C('#5a7a6a')); put(x+4,184,C('#7a9a88')); }
  // the rest of him
  if(tight) origin(OX-68,OY+Math.min(66,Math.round((H-270)*.5)));
  { const br=(b)=>(x,y)=>put(x,y,shade('#5a7a6a',b-(y-214)*.018)); shadowRect(384,236,80,6,.45);
    fillPoly([[384,222],[412,219],[412,226],[384,227]],br(.8)); fillPoly([[384,230],[412,228],[412,235],[384,236]],br(.7)); for(const y of [222,230]) for(let k=0;k<6;k++) put(383-(hash(k,y)*2|0),y+k,C('#9ab8a8')); // broken ankles
    fillPoly([[410,217],[440,215],[445,220],[445,232],[440,237],[410,238]],br(.84)); for(let x=414;x<440;x+=6) rectf(x,226,2,2,'#d9ae44'); fillPoly([[411,217],[415,217],[415,238],[411,238]],C('#3e564a')); fillPoly([[436,216],[443,221],[443,231],[436,236],[439,226]],C('#7a9a88'));
    fillPoly([[430,218],[424,200],[428,198],[437,216]],br(.95)); fillPoly([[423,201],[420,192],[423,190],[429,198]],br(1)); rectf(419,187,2,5,'#8aaa98'); // arm still pointing
    for(let a=-8;a<9;a++) for(let b=-8;b<9;b++) if(a*a/62+b*b/52<1) put(454+a,227+b,shade('#5a7a6a',.74-(a+b)*.028)); rectf(459,220,4,14,'#46604f'); rectf(454,221,2,3,'#2c4036'); rectf(454,230,2,3,'#2c4036'); rectf(449,223,2,9,'#e0d8c0'); rectf(451,226,2,3,'#8aaa98');
    spr(['.ww..','wwwww','.wwww'],417,184,{w:'#e4e4e8'}); put(422,185,C('#d9ae44')); }
  origin(OX,OY);
  if(o.rain){ for(let k=0;k<w*h/308;k++){ const x=X0+Math.floor(hash(k,9)*w),y=Y0+Math.floor(hash(k,4)*h); for(let t=0;t<6;t++) if(x-(t>>1)>=X0&&y+t<H) put(x-(t>>1),y+t,mix(getp(x-(t>>1),y+t),[170,190,215],.4)); } }
  // grade scenery before the lettering
  for(let y=Y0;y<H;y++) for(let x=X0;x<X1;x++){ const nx=(x-240)/Math.max(270,w*.56),ny=(y-Y0-h*.52)/(h*.63); let q=1.1-.3*(nx*nx+ny*ny); q=Math.floor(q/.06+BAY[(y&3)*4+(x&3)])*.06; const c=getp(x,y); put(x,y,[Math.min(255,c[0]*q),Math.min(255,c[1]*q),Math.min(255,c[2]*q)]); }
  // lettering
  origin(OX,LY);
  bigText('FORMERLY A',240,9,2,['#fff0cc','#f0d08c'],'#ffffff',2); const T=bigText('REPUBLIC',240,26,6,['#fff2d0','#e8b860'],'#ffffff',3);
  const sy=26+T.h/2; for(let x=T.x0-14;x<T.x0+T.w+12;x++){ const t=(x-T.x0+14)/(T.w+26), th=2.1+Math.sin(t*9)*.5-(t>.92?(t-.92)*24:0), yc=sy+7-t*13+Math.sin(t*5)*1.2; for(let y=-6;y<7;y++) if(Math.abs(y)<th&&!(t>.6&&hash(x>>2,y+9)<(t-.6)*.8)) put(x,Math.round(yc+y),mix(C('#c3242c'),C(y<-1?'#e8504a':'#8f161e'),y<-1?.5:y>1?.45:0)); }
  const stp=stampTex(o.stamp,'#b8232b'); tilt(stp,Math.min(406-stp.w,T.x0+T.w-22),26+T.h+13,.13);
  halo(o.date,152,65,o.rain?'#c8ccd8':'#ffe6c0',o.rain?'#1a202c':o.mark==='sun'?'#2c4654':'#5a3440');
  end(); }
