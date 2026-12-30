// Portraits: 64 by 80 pixels, built in layers, in the same style as Basis Points. No canvas needed to work one out,
// so tests can check them. png() turns one into an image for the page and remembers it.
import { EXTRA, WARDROBE, EYEWEAR, MARKS, BEARDS, BASE, ADD, OVER, HATS, BACKHAT, WEAR, MARK, grin, CLOSED } from './wardrobe.js';
const HX={}; const C=h=>HX[h]||(HX[h]=[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
function hash(x,y){ let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263))|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967295; }
const shadeCache={};
function shade(hex,b,metal){
  b=Math.round(b*6)/6; const k=hex+b+(metal?'m':''); if(shadeCache[k]) return shadeCache[k];
  const c=C(hex), dk=[c[0]*.22+16,c[1]*.2+12,c[2]*.26+22], lt=mix(c,[255,247,230],.6);
  const r = b<.62 ? mix(c,dk,Math.min(1,(.62-b)/.62*(metal?1.4:1))) : mix(c,lt,Math.min(1,(b-.62)/.38*(metal?1.5:.7)));
  return (shadeCache[k]=r);
}
function mixHex(a,b,t){ const m=mix(C(a),C(b),t); return '#'+m.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''); }
export const PW=64, PH=80;
export const SK=['#f0cda8','#e0b088','#c68a5c','#a06a42','#7a4c30','#573524'];
export const HAIRC={black:'#2b2628',brown:'#5a3a26',light:'#86654a',red:'#a4502c',blond:'#cfa65a',gray:'#9b9890',white:'#e6e2d6'};
class Pic{ constructor(bg){ this.d=new Array(PW*PH).fill(null); if(bg==='none') return; for(let y=0;y<PH;y++) for(let x=0;x<PW;x++){ const v=(x-24)/64+(y-20)/110; const t=Math.floor((v)*5+BAY[(y&3)*4+(x&3)])/5; this.d[y*PW+x]=mix(mix(C(bg),[255,240,210],.12),[14,14,18],Math.max(0,Math.min(.62,t*.7+.05))); } }
  p(x,y,c){ x=Math.round(x);y=Math.round(y); if(x>=0&&y>=0&&x<PW&&y<PH) this.d[y*PW+x]=Array.isArray(c)?c:C(c); }
  m(f,hex,lit){ for(let y=0;y<PH;y++) for(let x=0;x<PW;x++) if(f(x,y)){ const b=lit?lit(x,y):.62; this.p(x,y,shade(hex,Math.max(.12,Math.min(.96,b+(BAY[(y&3)*4+(x&3)]-.5)*.1)))); } }
  poly(P,hex,lit){ const inP=(x,y)=>{ let c=false; for(let i=0,j=P.length-1;i<P.length;j=i++){ const a=P[i],b=P[j]; if((a[1]>y+.5)!==(b[1]>y+.5)&&x+.5<(b[0]-a[0])*(y+.5-a[1])/(b[1]-a[1])+a[0]) c=!c; } return c; }; this.m(inP,hex,lit); }
  ell(cx,cy,rx,ry,hex,lit){ this.m((x,y)=>((x+.5-cx)/rx)**2+((y+.5-cy)/ry)**2<=1,hex,lit||((x,y)=>.66-.3*((x-cx)/rx)*.8-.18*((y-cy)/ry))); }
  r(x,y,w,h,c){ for(let j=0;j<h;j++) for(let i=0;i<w;i++) this.p(x+i,y+j,c); } }
export function portrait(s){ const q=new Pic(s.bg||'#4a5a52'), skin=SK[s.skin], fw=s.face==='round'?13.6:s.face==='long'?11:12.4, chin=s.face==='long'?57:s.face==='round'?53:55, cx=32, my=35;
  const hw=y=>{ if(y<my) return fw*Math.sqrt(Math.max(0,1-((my-y)/18)**2)); const t=(y-my)/(chin-my); if(t>1) return 0; return s.face==='square'?fw*(1-.1*t-.32*t**5):s.face==='heart'?(fw+.6)*(1-.24*t-.52*t**2.4):s.face==='jaw'?(fw+.4)*(1+.05*Math.sin(t*3.1)-.3*t**7):s.face==='round'?fw*Math.sqrt(Math.max(0,1-(t*.93)**3)):fw*(1-.14*t-.5*t**3); };
  const inHead=(x,y,g=0,up=0)=>{ const yy=y<my?my-(my-y)*(18/(18+up)):y; const w=hw(yy); return w>0&&Math.abs(x+.5-cx)<=w+g; };
  const faceLit=(x,y)=>{ const n=(x-cx)/fw, m=(y-my)/20; return .74-.3*Math.max(0,n)-.06*Math.abs(n)-.1*m-(n>.62?.16:0); };
  let hc=HAIRC[s.hc||'brown']; const age=s.age||0; // 0 young, 1 mid, 2 old
  const gray=(x,y)=>{ if(!age||s.hc==='white') return null; const side=Math.abs(x-cx)/14; if(s.hc==='gray') return age>1||hash(x,y)<.5?'#e6e2d6':null; const lim=age===1?(side>.72?.45:.05):(side>.6?.72:.36); return hash(x*3+1,(y>>1)+x)<lim?'#a9a49a':null; };
  const lid=CLOSED.includes(s.outfit?.hat)?({snapbrim:23,deerstalker:23,steel:25,kepi:24,pot:25,crushed:22,spike:22,redcap:20,dunce:23,boater:24,hugecap:23,galea:26,slouch:25,busby:26,cocked:23,bearskin:26,pointed:24,ringhat:23,woolhat:26,graybowler:22,chimney:23,garrison:24,stovepipe:20,straw:21,top:20}[s.outfit.hat]||17):0; const hair=(f,k=.55)=>{ for(let y=lid;y<PH;y++) for(let x=0;x<PW;x++) if(f(x,y)){ const n=(x-cx)/15, b=k+.12-.26*n+.13*Math.sin(x*1.1+y*.55)-.1*(y-20)/20; const g=gray(x,y); q.p(x,y,shade(g||hc,Math.max(.15,Math.min(.9,b+(BAY[(y&3)*4+(x&3)]-.5)*.1)))); } };
  const st=['greatwig','powdered','curled','franklin'].includes(s.outfit?.hat)?'bald':s.hair||'side'; // your own hair stays tucked under a wig
  BACKHAT[s.outfit?.hat]?.(q,fw);
  if(st==='long') hair((x,y)=>y>18&&((x+.5-cx)/16)**2+((Math.min(y,33)-33)/17)**2<1&&y<66&&Math.abs(x+.5-cx)<15.5+Math.sin(y*.35)*1.2-(y>58?(y-58)*.5:0),.36);
  if(st==='bob') hair((x,y)=>y>16&&((x+.5-cx)/16.4)**2+((Math.min(y,33)-33)/18)**2<1&&y<51&&Math.abs(x+.5-cx)<16.2-(y>46?(y-46)*.9:0),.38);
  if(st==='afro') hair((x,y)=>((x-cx)/(20.5+Math.sin(Math.atan2(y-28,x-cx)*11)*.9))**2+((y-28)/19)**2<1,.45);
  if(st==='bun') { if(!lid) q.ell(32,12,7.5,6.5,hc); hair((x,y)=>((x+.5-32)/7.5)**2+((y-12)/6.5)**2<1,.5); }
  const rope=(X,y0,y1,w)=>(x,y)=>y>=y0&&y<y1&&Math.abs(x+.5-X)<w+Math.sin(y*1.05)*.9-(y>y1-4?(y-y1+4)*.5:0);
  if(st==='ponytail') hair((x,y)=>{ const c=45+Math.sin((y-22)*.09)*5; return y>20&&y<62&&Math.abs(x+.5-c)<4.6-(y>50?(y-50)*.35:0); },.42);
  if(st==='waves') hair((x,y)=>y>16&&y<49+Math.sin(x*.8)*1.5&&((x+.5-cx)/16.6)**2+((Math.min(y,33)-33)/18)**2<1,.4);
  if(st==='locs') hair((x,y)=>y>18&&y<62+hash(x>>2,3)*5&&((x+.5-cx)/16.4)**2+((Math.min(y,33)-33)/17)**2<1&&x%4!==1,.36);
  if(st==='rolls') hair((x,y)=>y>22&&y<60&&Math.abs(x+.5-cx)<15+Math.sin(y*.4)-(y>52?(y-52)*.6:0),.38);
  if(st==='mane') hair((x,y)=>y>12&&y<70&&((x+.5-cx)/(19+Math.sin(y*.5)*1.3))**2+((Math.min(y,34)-34)/21)**2<1&&!(y>62&&hash(x>>1,1)<(y-62)/8),.36);
  // shoulders / clothes base
  const o=s.outfit||{t:'suit'}; const body=(top,wd)=>(x,y)=>{ if(y<top) return false; const t=Math.min(1,(y-top)/9); return Math.abs(x+.5-cx)<8+(wd-8)*Math.sqrt(t); };
  const clothLit=(x,y)=>.6-.24*Math.max(0,(x-cx)/30)-.05*((y-60)/20)+(x<18?-.08:0)+(Math.abs(x-20)<3?.06:0);
  const bw=o.t==='robe'||o.t==='greatcoat'?33:29; 
  q.m((x,y)=>y>47&&y<67&&Math.abs(x+.5-cx)<6.4+(y>60?(y-60)*.8:0),skin,(x,y)=>.42-.2*(x-cx)/8-(y<58?.12:0));
  const extra=clothes(q,o,body,bw,clothLit,cx,skin,fw);
  // ears, head
  q.ell(cx-fw-.4,38,2.6,4.2,skin,()=>.6); q.ell(cx+fw+.4,38,2.6,4.2,skin,()=>.34); q.p(cx-fw-1,38,shade(skin,.35));
  q.m((x,y)=>inHead(x,y),skin,faceLit);
  // cheeks, sockets, nose, mouth
  const dk=shade(skin,.32), md=shade(skin,.46), hl=shade(skin,.88);
  if(s.skin<3) for(const a of [-1,1]) for(let y=43;y<47;y++) for(let x=0;x<5;x++) if((x+y)%2) q.p(cx+a*7-2+x,y,mix(shade(skin,.6),[196,92,74],.4));
  const ey=37, ex=5.6; for(const a of [-1,1]){ const X=Math.round(cx+a*ex-(a<0?2:1)); q.r(X-1,ey-2,5,1,md); q.r(X-1,ey-1,5,1,'#2a2024'); q.r(X,ey,4,2,'#efe9da'); q.r(X+(s.look==='side'?2:1),ey,2,2,s.eye||'#3a2c28'); q.p(X+(s.look==='side'?2:1),ey,'#efe9da'); q.r(X,ey+2,4,1,md); if(s.lash){ q.p(X+(a<0?-2:4),ey-2,'#2a2024'); q.p(X+(a<0?-1:3),ey-1,'#2a2024'); }
    const bc=shade(gray(X*7,ey)&&age>1?'#a9a49a':hc,.4), by=ey-5; if(!o.brows) for(let i=0;i<6;i++){ const xx=X-1+i, up=s.brow==='angry'?(a<0?i:5-i)*.42:s.brow==='worry'?(a<0?5-i:i)*.4:Math.abs(i-2.5)*.3; q.p(xx,by+Math.round(up),bc); if(s.brow!=='thin') q.p(xx,by+1+Math.round(up),bc); } }
  if(o.brows) for(const a of [-1,1]) q.m((x,y)=>{ const d=(x+.5-cx)*a, m=31.6-Math.sin(Math.max(0,Math.min(1,(d-1.6)/9.6))*3.14)*1.7+(d>8?(d-8)*.5:0); return d>1.4&&d<11.4&&y+.5>m-2+(hash(x,3)<.3?-.8:0)&&y+.5<m+2; },hc,(x,y)=>.34+(hash(x,y)-.5)*.2+(x<cx?.06:0));
  q.r(31,38,1,6,hl); q.r(33,38,1,6,md); q.r(30,44,5,1,md); q.p(29,43,md); q.p(35,43,dk); q.r(31,45,3,1,dk); if(s.nose==='small'){ q.r(31,38,3,4,shade(skin,.7)); } if(s.nose==='big'){ q.r(29,42,2,3,shade(skin,.66)); q.r(34,41,2,4,md); q.r(29,45,7,1,dk); }
  const lip=s.lip||mixHex('#'+shade(skin,.4).map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''),'#8a3a34',.45); const L0=s.mouth||'flat'; q.r(28,49,9,1,lip); if(L0==='smirk'){ q.p(37,48,lip); q.p(38,47,lip); } if(L0==='smile'){ q.p(27,48,lip); q.p(37,48,lip); q.r(29,50,7,1,lip); } if(L0==='frown'){ q.p(27,50,lip); q.p(37,50,lip); } if(s.lip) q.r(29,50,7,1,lip); q.r(30,52,5,1,md);
  if(o.grin||s.mark==='tooth') grin(q,{S:shade,skin},s.mark==='tooth');
  // age lines
  if(age>0){ for(const a of [-1,1]){ q.p(cx+a*6,41,md); q.p(cx+a*7,41,md); q.p(cx+a*8-(a<0?0:0),46,md); } }
  if(age>1){ for(const y of [27,30]) for(let x=27;x<38;x++) if((x+y)%5) q.p(x,y,md); for(const a of [-1,1]){ q.p(cx+a*9,42,md); q.p(cx+a*5,42,dk); q.p(cx+a*7,47,md); q.p(cx+a*7,48,md); q.p(cx+a*11,36,md); } }
  if(s.scar){ for(let i=0;i<9;i++){ q.p(41-(i>>2),40+i,mix(shade(skin,.8),[190,90,80],.45)); if(i%3===1) q.p(42-(i>>2),40+i,shade(skin,.9)); } }
  // front hair
  const dx=(x)=>x+.5-cx; const cap=(line,g=1.6,up=3,sb=37)=>(x,y)=>inHead(x,y,g,up)&&(y<line(dx(x),y)||(Math.abs(dx(x))>fw-1.6&&y<sb));
  if(st==='side') hair(cap(d=>26-(d+6)*.2+(d>6?2:0)-(d<-6?-3:0)));
  if(st==='slick') hair(cap(d=>22+Math.abs(d)*.12+(Math.abs(d)>9?4:0),1.2,1.5,35));
  if(st==='widow') hair(cap(d=>23+(Math.abs(d)<3?3-Math.abs(d):-1)+(Math.abs(d)>9?5:0),1.2,2,36));
  if(st==='fringe') hair((x,y)=>inHead(x,y,1.8,0)&&Math.abs(dx(x))>fw-2.6&&y>27&&y<41);
  if(st==='curly') hair((x,y)=>inHead(x,y,2.6+Math.sin(y*1.3+x)*1.2,5+Math.sin(x*1.5)*1.6)&&(y<26+Math.sin(x*1.3)*1.8||(Math.abs(dx(x))>fw-2&&y<40)));
  if(st==='afro') hair((x,y)=>inHead(x,y,2,4)&&y<25+Math.abs(dx(x))*.14+hash(x,1));
  if(st==='bob') hair((x,y)=>inHead(x,y,3,3.5)&&(y<27+Math.sin((dx(x)+4)*.35)*2.2||(Math.abs(dx(x))>fw-2.2&&y<47)),.56);
  if(st==='long') hair((x,y)=>inHead(x,y,2.4,3.5)&&(y<21+Math.abs(dx(x)+2)*.62||(Math.abs(dx(x))>fw-1.6&&y<50)));
  if(st==='bun') hair(cap(d=>22+Math.abs(d)*.3,1.6,2,36));
  const sideOn=(x,y,g,to)=>inHead(x,y,g,0)&&Math.abs(dx(x))>fw-2&&y>24&&y<to;
  if(st==='buzz') hair((x,y)=>inHead(x,y,.5,.8)&&(y<24+Math.abs(dx(x))*.1||(Math.abs(dx(x))>fw-1.6&&y<35))&&((x+y)%2===0||y<21),.42);
  if(st==='pomp') { hair((x,y)=>sideOn(x,y,1,38)); hair((x,y)=>((x+.5-31)/(14.5))**2+((y-17.5)/8.6)**2<1&&(!['top','stovepipe','pot','kepi','steel','snapbrim','deerstalker'].includes(s.outfit?.hat)||(dx(x)>-12&&dx(x)<9)),.62); } // tucked under a tall hat
  if(st==='center') hair((x,y)=>inHead(x,y,2.2,3)&&y<18+Math.abs(dx(x))*.95+(Math.abs(dx(x))>fw-3?16:0)&&!(Math.abs(dx(x))<.8&&y>17));
  if(st==='waves') hair((x,y)=>inHead(x,y,3.2,3.6)&&(y<25+Math.sin((dx(x)+2)*.62)*2.6||(Math.abs(dx(x))>Math.max(y>33&&y<43?9.6:0,fw-2.6+Math.sin(y*.8))&&y<46)),.6);
  if(st==='pixie') hair((x,y)=>inHead(x,y,1.8,3.4)&&(y<26+dx(x)*.28+hash(x>>1,4)*3||(Math.abs(dx(x))>fw-2&&y<41-hash(x,2)*3)));
  if(st==='rolls') { hair((x,y)=>inHead(x,y,2,2)&&y<22+Math.abs(dx(x))*.34); for(const a of [-1,1]) hair((x,y)=>{ const d=Math.hypot(x+.5-(cx+a*7),y-18.5); return d<7.2&&!(d>3.2&&d<4.2)&&d>1; },.6); }
  if(st==='cornrows') hair((x,y)=>inHead(x,y,.8,1)&&(y<23+Math.abs(dx(x))*.22||(Math.abs(dx(x))>fw-1.8&&y<37))&&(x+Math.round((y-18)*dx(x)*-.03)+60)%3!==0,.5);
  if(st==='braids') { hair((x,y)=>inHead(x,y,1.8,2.4)&&y<20+Math.abs(dx(x))*.7+(Math.abs(dx(x))>fw-2?12:0)); for(const a of [-1,1]){ hair(rope(cx+a*14.5,38,70,2.8),.56); for(let y=41;y<68;y+=4) for(let i=-2;i<3;i++) q.p(cx+a*14.5+i,y+(i*a>0?1:0),shade(hc,.22)); q.r(Math.round(cx+a*14.5)-2,68,4,2,'#b8323a'); } }
  if(st==='locs') hair((x,y)=>inHead(x,y,2.4,3.6)&&(y<23+Math.abs(dx(x))*.3+(x%4===2?2:0)||(Math.abs(dx(x))>fw-2.4&&y<58))&&(y<21||x%4!==1));
  if(st==='topknot') { hair((x,y)=>inHead(x,y,.4,.5)&&Math.abs(dx(x))>7&&y<35&&(x+y)%2===0&&(y<25||Math.abs(dx(x))>fw-1.6),.4); hair((x,y)=>inHead(x,y,.8,1.6)&&Math.abs(dx(x))<8.4&&y<23+Math.abs(dx(x))*.1); hair((x,y)=>((x+.5-32)/5)**2+((y-13)/4.4)**2<1,.58); }
  if(st==='bowl') hair((x,y)=>inHead(x,y,3,4)&&(y<30-Math.abs(dx(x))*.08||(Math.abs(dx(x))>fw-2.4&&y<41)));
  if(st==='coils') hair((x,y)=>inHead(x,y,1.8+hash(x>>1,y>>1)*1.2,3+hash(x>>1,7)*1.6)&&(y<24+hash(x>>1,9)*2.4||(Math.abs(dx(x))>fw-1.6&&y<37))&&hash(x>>1,y>>1)>.07,.52);
  if(st==='ponytail') { hair(cap(d=>22+Math.abs(d)*.26,1.6,2,35)); q.r(42,22,3,4,'#b8323a'); }
  if(st==='mane') hair((x,y)=>inHead(x,y,4+Math.sin(y*.9),6)&&(y<22+Math.abs(dx(x)-3)*.5||(Math.abs(dx(x))>fw-1.4&&y<54)));
  if(st==='swept') { // full side sweep: lifted at the front, combed across, longer over the ears
    const flow=(f,k)=>{ for(let y=lid;y<PH;y++) for(let x=0;x<PW;x++) if(f(x,y)){ const d=dx(x), v=y-d*.5+.03*(d+3)**2, b=k-.014*d+.13*Math.sin(v*1.05+hash(x>>2,2)*1.6)+(hash(x>>1,(y+(x>>1))>>2)-.5)*.13-.016*(y-16)-(y>22&&y<27&&d<6?.08:0); q.p(x,y,shade(gray(x,y)||hc,Math.max(.16,Math.min(.92,b+(BAY[(y&3)*4+(x&3)]-.5)*.1)))); } };
    flow((x,y)=>{ const d=dx(x); return inHead(x,y,1.5+(d<0?hash(1,y>>1)*1.5:.3),0)&&Math.abs(d)>fw-2.6+(y>33?(y-33)*.25:0)&&y>23&&y<40-(d<0?hash(x,5)*2:0); },.5);
    flow((x,y)=>{ const d=dx(x), top=14.6+.021*(d-1)**2+(d<-4?hash(x>>1,3)*2-.6:hash(x>>1,3)*.9)+(d>7?(d-7)**2*.11:0), line=25.2+(d>-3&&d<8?(d+3)*.36:d>=8?3.96-(d-8)*.5:0)+(d<-9?3:0)+hash(x>>1,6)*1.1; return Math.abs(d)<fw+2&&y>=top&&y<line; },.66); for(const [x0,y0,n] of [[18,23,2],[17,27,2],[20,18,2]]) for(let i=0;i<n;i++) q.p(x0-i*(y0>16?1:.5),y0-i*(y0>16?.5:1),shade(hc,.72)); }
  // facial hair
  const chopIn=y=>y<42?Math.max(9.4,fw-1.8):Math.max(5.6,Math.max(9.4,fw-1.8)-(y-41)*.95); // narrow beside the eyes, wide on the cheek
  const UNDER={pencil:null,chevron:null,handlebar:null,horseshoe:null,walrus:null,toothbrush:null,goatee:'soul',imperial:'soul',friendly:'chops'}, B=o.over?.includes('fakeface')&&s.beard in UNDER?UNDER[s.beard]:s.beard, fh=(f,k)=>hair(f,k||.45);
  if(B==='toothbrush') fh((x,y)=>x>=29&&x<=35&&y>=46&&y<=48,.3);
  if(B==='walrus') fh((x,y)=>{ const d=Math.abs(dx(x)); return y>=45+(d>3?(d-3)*.18:0)&&y<=49.4+(d>4?Math.min(3.6,(d-4)*.8):0)&&d<9.4; },.5);
  if(B==='handlebar') fh((x,y)=>{ const d=Math.abs(dx(x)); return d<11&&Math.abs(y-(47.4-(d>5?(d-5)**2*.11:0)))<(d<7?1.4:.9); });
  if(B==='pencil') fh((x,y)=>{ const d=Math.abs(dx(x)); return y===47&&d<5.5&&d>.8; },.25);
  if(B==='full') fh((x,y)=>{ const d=Math.abs(dx(x)); return inHead(x,y>chin-2?chin-2:y,1.2)&&y>44&&y<chin+5-(d*d)*.07&&(y>50.5||d>5.6||(y<48.4&&y>45.4))&&!(y<47&&d>5&&d<fw-3.6); });
  if(B==='goatee') fh((x,y)=>{ const d=Math.abs(dx(x)); return (y>51&&y<chin+4&&d<5.6-(y-51)*.45)||(y>=46&&y<=47&&d<6); });
  if(B==='chops') fh((x,y)=>{ const d=Math.abs(dx(x)); return inHead(x,y,1.4)&&d>chopIn(y)&&y>34&&y<51.5; });
  const D2=(x)=>Math.abs(dx(x)), stache=(x,y,w,h)=>y>=45&&y<=h-(D2(x)>w-2?1:0)&&D2(x)<w;
  if(B==='stubble') for(let y=40;y<chin+1;y++) for(let x=16;x<48;x++) if(inHead(x,y)&&(y>46||D2(x)>fw-4)&&!(y>47.5&&y<51&&D2(x)<5.5)&&(x+y)%2===0&&hash(x,y)<.85) q.p(x,y,mix(shade(skin,.5),C(hc),.42));
  if(B==='chevron') fh((x,y)=>y>=44.8+D2(x)*.1&&y<=48+D2(x)*.12&&D2(x)<7.4);
  if(B==='horseshoe') fh((x,y)=>(y>=45&&y<=47.6&&D2(x)<8.6)||(D2(x)>6.2&&D2(x)<8.8&&y>=45&&y<chin+1));
  if(B==='imperial') fh((x,y)=>{ const d=D2(x); return (d<11.4&&Math.abs(y-(47.2-(d>4.5?(d-4.5)**2*.16:0)))<(d<7?1.5:.9))||(d<2.6-(y-51)*.2&&y>50.6&&y<chin+6); });
  if(B==='strap') fh((x,y)=>inHead(x,y,.8)&&y>35&&(D2(x)>hw(y)-2.6||y>chin-3));
  if(B==='soul') fh((x,y)=>D2(x)<2.2-(y-51)*.35&&y>=51&&y<55,.3);
  const fullB=(x,y)=>inHead(x,y>chin-2?chin-2:y,1.6)&&y>43&&(y>50.6||D2(x)>5.6||(y<48.6&&y>45.2))&&!(y<47&&D2(x)>5&&D2(x)<fw-3.6);
  if(B==='long') fh((x,y)=>(fullB(x,y)&&y<chin)||(y>=chin-6&&y<76&&D2(x)<11-(y-chin)*.36+Math.sin(y*.9)*.7&&y>50.6),.48);
  if(B==='forked') fh((x,y)=>(fullB(x,y)&&y<chin+1)||(y>=chin-3&&y<chin+13-Math.abs(D2(x)-5.4)*2.7&&D2(x)>.9));
  if(B==='friendly') fh((x,y)=>(inHead(x,y,1.6)&&D2(x)>chopIn(y)&&y>34&&y<52)||(y>=45&&y<=48.4&&D2(x)<fw-1));
  const fh2={S:shade,skin,hex:skin,mixHex,fw}; MARK[s.mark]?.(q,fh2); WEAR[s.wear]?.(q,fh2);
  if(s.glasses&&!s.wear){ const g=s.glasses==='dark'?'#1a1a20':'#b8913e'; for(const a of [-1,1]){ const X=cx+a*5.8; for(let y=33;y<43;y++) for(let x=20;x<46;x++){ const d=Math.hypot(x+.5-X,(y+.5-38)); if(s.glasses==='dark'?d<4.7:(d<4.8&&d>3.7)) q.p(x,y,s.glasses==='dark'&&x-X<-.5&&y<37?'#5a5a6a':g); } } q.r(31,37,3,1,g); q.r(19,37,3,1,g); q.r(43,37,3,1,g); }
  if(HATS[o.hat]) HATS[o.hat](q,o,{...extra,own:s.glasses||s.wear}); else hat(q,o,cx,fw); for(const k of o.over||[]) OVER[k](q,o,extra); return q; }
function clothes(q,o,body,bw,lit,cx,skin,fw){ if(o.t==='prison'){ q.m(body(59,bw),'#d8d0b8',lit); q.m((x,y)=>body(59,bw)(x,y)&&Math.floor((y-59+Math.abs(x-32)*.25)/4)%2===0,'#4a4a50',lit); q.r(22,70,9,5,'#efe9da'); q.r(23,72,7,1,'#2a2024'); return {S:shade,mixHex,hash,skin,fw}; } const V2=(col,w=7,d=80)=>q.m((x,y)=>y>=60&&y<d&&Math.abs(x+.5-cx)<w-(y-60)*w/22,col,(x,y)=>.72-.1*(x-cx)/7); const tie=(col)=>{ q.r(30,62,5,3,shade(col,.5)); q.m((x,y)=>y>=65&&y<80&&Math.abs(x+.5-32.5)<1.6+(y-65)*.12,col,(x)=>x<32?.66:.46); };
  const lap=(col)=>{ for(const a of [-1,1]) q.poly([[cx+a*7,58],[cx+a*14,63],[cx+a*11,68],[cx+a*13,70],[cx+a*1,80],[cx+a*3,74]],col,()=>a<0?.72:.42); }; const collar=()=>{ for(const a of [-1,1]) q.poly([[cx+a*6.5,57],[cx+a*9,61],[cx+a*4,66],[cx+a*1,62]],'#ece5d2',()=>a<0?.76:.56); };
  const btn=(c,ys,xs)=>{ for(const y of ys) for(const x of xs){ q.r(x,y,2,2,shade(c,.75)); q.p(x+1,y+1,shade(c,.35)); } };
  const medals=(x,y,n)=>{ const c=['#a8323a','#3f6a94','#d0a03a','#4e7a4a']; for(let i=0;i<n;i++){ const X=x+(i%4)*4, Y=y+Math.floor(i/4)*7; q.r(X,Y,3,2,c[i%4]); q.r(X,Y+2,3,3,'#d9ae44'); q.p(X+1,Y+3,'#fff0c0'); } };
  const ep=(c)=>{ for(const a of [-1,1]) q.poly([[cx+a*13,61.5],[cx+a*27,65.5],[cx+a*29,69],[cx+a*14,65]],c,()=>a<0?.72:.46); };
  const t=o.t, c=o.c, h={body,bw,lit,V2,tie,lap,collar,btn,medals,ep,S:shade,mixHex,hash,skin,fw,hl:(x,y)=>.66-.32*(x-cx)/18}; if(BASE[t]) BASE[t](q,o,h);
  if(t==='suit'||t==='civil'){ q.m(body(59,bw),c||'#3a3f4a',lit); V2('#ece5d2'); tie(o.tie||'#8f2b27'); lap(c||'#3a3f4a'); collar(); if(o.pin) q.r(18,69,3,3,'#d9ae44'); }
  if(t==='tails'){ q.m(body(59,bw),'#24232a',lit); V2('#f2ede0',9); lap('#2e2d36'); collar(); q.poly([[27,62],[31,64],[27,67]],'#f4efe2',()=>.78); q.poly([[38,62],[34,64],[38,67]],'#f4efe2',()=>.56); q.r(31,63,3,3,shade('#f4efe2',.6)); q.r(16,68,4,2,'#ece5d2'); btn('#d9ae44',[71,76],[32]); }
  if(t==='field'||t==='tunic'||t==='dress'){ const k=c||'#6a6a48'; q.m(body(58,bw),k,lit); q.m((x,y)=>y>56&&y<62&&Math.abs(x+.5-cx)<8.6,k,(x)=>x<cx?.66:.4); q.r(32,60,1,20,shade(k,.3)); for(const a of [-1,1]) q.r(cx+a*5-1,58,3,2,shade(o.tab||'#8f2b27',.6)); btn(t==='dress'?'#e0b94e':'#8a7a4a',[65,70,75],[33]); if(t!=='tunic') ep(t==='dress'?'#e0b94e':mixHex(k,'#1a1a14',.25)); if(t==='dress') medals(39,67,o.medals||8); else if(o.medals) medals(40,67,o.medals); if(o.strap) for(let i=0;i<26;i++) q.r(12+i,62+Math.round(i*.75),1,3,shade('#5a3a22',.55)); }
  if(t==='overcoat'||t==='greatcoat'){ const k=c||'#33343a'; q.m(body(58,bw),k,lit); if(!o.shut) { V2('#d8cfb6',5); tie(o.tie||'#3a3a40'); } for(const a of [-1,1]) q.poly([[cx+a*5,54],[cx+a*12,55],[cx+a*17,66],[cx+a*8,76],[cx+a*3,70]],mixHex(k,'#ffffff',.06),()=>a<0?.7:.4); btn(o.b||'#1c1a1a',[73],[24,40]); }
  if(t==='robe'){ q.m(body(58,33),c||'#7a1f2a',lit); q.m((x,y)=>y>=56&&y<72&&Math.abs(x+.5-cx)<9+(y-56)*1.35&&Math.abs(x+.5-cx)>2+(y-56)*.35,'#efe8d8',(x,y)=>.74-.2*(x-cx)/26); for(const [x,y] of [[20,64],[25,69],[15,68],[43,64],[39,69],[48,68],[23,61],[41,60]]) q.r(x,y,1,3,'#2a2024'); q.r(28,69,8,2,'#d9ae44'); q.r(30,71,4,5,'#e0b94e'); q.r(31,72,2,2,'#3f78a8'); }
  if(t==='bath'){ const k='#8a5a7a'; q.m(body(59,bw),k,lit); V2('#d9cdb4',6); for(const a of [-1,1]) q.poly([[cx+a*5,57],[cx+a*12,60],[cx+a*14,70],[cx+a*3,80],[cx+a*1,78],[cx+a*7,66]],'#c79ab4',()=>a<0?.74:.5); medals(43,66,4); medals(11,66,4); }
  if(t==='cape'){ q.m(body(56,33),'#1c1c22',lit); q.m((x,y)=>y>57&&Math.abs(x+.5-cx)<9+(y-57)*.5,'#6a6a4a',(x)=>x<cx?.62:.4); for(const a of [-1,1]) q.poly([[cx+a*7,55],[cx+a*13,55],[cx+a*22,80],[cx+a*18,80]],'#7a1f2a',()=>a<0?.66:.42); btn('#d9ae44',[64,69,74],[32]); q.r(23,61,18,1,'#d9ae44'); }
  if(t==='cardi'){ q.m(body(59,bw),c||'#6f7a4a',lit); V2('#ece5d2',7); q.r(32,64,1,16,shade('#ece5d2',.45)); collar(); for(let y=62;y<80;y++) for(let x=4;x<60;x++) if((x+y)%4===0&&Math.abs(x-32)>10&&body(60,bw)(x,y)) q.p(x,y,shade(c||'#6f7a4a',.4)); if(o.scarf) q.m((x,y)=>y>54&&y<63&&Math.abs(x+.5-cx)<10,o.scarf,(x,y)=>.65-.2*(x-cx)/10-(y%3===0?.15:0)); }
  for(const k of o.add||[]) ADD[k](q,o,h); return h;
}
function hat(q,o,cx,fw){ const h=o.hat; if(!h) return; const lit=(x,y)=>.66-.32*(x-cx)/18;
  if(h==='peaked'){ const k=o.hc||'#5a5a3e'; q.poly([[12,14],[22,6],[42,6],[53,14],[48,21],[16,21]],k,(x,y)=>.7-.3*(x-cx)/20-(y<9?-.06:0)); q.m((x,y)=>y>=19&&y<24&&Math.abs(x+.5-cx)<fw+3,mixHex(k,'#14120e',.5),lit); q.m((x,y)=>y>=23&&y<28&&((x+.5-cx)/16)**2+((y-22)/6)**2<1,'#1c1a1c',(x,y)=>.5-.3*(x-cx)/16+(y===24?.25:0)); q.r(29,13,6,5,'#d9ae44'); q.r(31,12,2,7,'#e8c868'); q.r(31,15,2,2,'#8f2b27'); }
  if(h==='crown'||h==='crownbig'){ const d=h==='crownbig'?6:0, W2=fw+3+(d?3.5:0), y0=10+d; q.m((x,y)=>{ const e=Math.abs(x+.5-cx); if(e>W2) return false; if(y>=y0+9&&y<y0+15) return true; const w=((x+.5-cx+W2)/(W2*2)*5)%1; return y>=y0+1+Math.abs(w-.5)*16&&y<y0+15; },'#d9ae44',(x,y)=>.72-.34*(x-cx)/18+(y===y0+9?.18:0)-(y>y0+13?.2:0)); for(let i=0;i<5;i++) q.r(Math.round(cx-W2+2+i*(W2*2-5)/4),y0+11,2,2,['#a8232b','#3f78a8','#4e8a4a','#3f78a8','#a8232b'][i]); }
  if(h==='top'){ q.m((x,y)=>y>=-2&&y<20&&Math.abs(x+.5-cx)<12.5-(y>8?0:0)+(y<4?1:0),'#24232a',lit); q.r(20,15,25,3,'#5a2a2a'); q.m((x,y)=>y>=19&&y<23&&Math.abs(x+.5-cx)<20-(y===22?2:0),'#2a2930',(x,y)=>.62-.3*(x-cx)/20+(y===19?.12:0)); }
  if(h==='fedora'){ const k=o.hc||'#3a352e'; q.poly([[19,20],[21,8],[28,6],[32,8],[37,6],[44,8],[46,20]],k,lit); q.m((x,y)=>y>=15&&y<19&&Math.abs(x+.5-cx)<13.6,'#1a1716',lit); q.m((x,y)=>((x+.5-cx)/22)**2+((y-21.5)/3.6)**2<1,k,(x,y)=>.66-.3*(x-cx)/22-(y>22?.22:0)); }
  if(h==='flat'){ q.m((x,y)=>y>9&&((x+.5-31)/18)**2+((y-19)/8.5)**2<1&&y<22,'#6a5a44',(x,y)=>.66-.3*(x-cx)/18+((x+y)%4===0?-.12:0)); q.m((x,y)=>y>=21&&y<25&&Math.abs(x+.5-28)<15-(y-21),'#54463a',lit); }
}

// ---------------------------------------------------------------- choices
export const FACES = [['oval', 'Oval'], ['square', 'Square'], ['round', 'Round'], ['long', 'Long'], ['heart', 'Heart'], ['jaw', 'Wide jaw']];
export const HAIR = [['bald', 'Bald'], ['side', 'Side part'], ['swept', 'Swept'], ['slick', 'Slicked back'], ['widow', 'Widow\'s peak'], ['pomp', 'Pompadour'], ['buzz', 'Buzz cut'], ['fringe', 'Bald on top'], ['center', 'Center part'], ['bowl', 'Bowl cut'], ['curly', 'Curly'], ['coils', 'Coils'], ['afro', 'Afro'], ['cornrows', 'Cornrows'], ['locs', 'Locs'], ['topknot', 'Topknot'], ['braids', 'Braids'], ['pixie', 'Pixie'], ['bob', 'Bob'], ['waves', 'Waves'], ['rolls', 'Rolls'], ['bun', 'Bun'], ['ponytail', 'Ponytail'], ['long', 'Long'], ['mane', 'Mane']];
export const HAIR_COLOR = [['black', 'Black'], ['brown', 'Brown'], ['light', 'Light brown'], ['red', 'Red'], ['blond', 'Blond'], ['gray', 'Gray'], ['white', 'White']];
export const BEARD = [[null, 'None'], ['stubble', 'Stubble'], ['pencil', 'Pencil'], ['chevron', 'Chevron'], ['handlebar', 'Handlebar'], ['horseshoe', 'Horseshoe'], ['goatee', 'Goatee'], ['soul', 'Soul patch'], ['full', 'Full beard'], ['strap', 'Chin strap'], ['chops', 'Chops'], ['friendly', 'Friendly chops']];
export const EARNED = ['walrus', 'toothbrush', 'imperial', 'forked', 'long'];
export const BROW = [['flat', 'Plain'], ['thin', 'Thin'], ['angry', 'Stern'], ['worry', 'Worried']], NOSE = [[null, 'Medium'], ['small', 'Small'], ['big', 'Big']], MOUTH = [['flat', 'Flat'], ['smile', 'Smile'], ['smirk', 'Smirk'], ['frown', 'Frown']];
export const EYE = [['#3a2c28', 'Brown'], ['#7a5a34', 'Hazel'], ['#3a6a4a', 'Green'], ['#3f6a94', 'Blue'], ['#6a7078', 'Gray']], LIP = [[null, 'Natural'], ['#a8323a', 'Red'], ['#8f3a4a', 'Plum'], ['#b8605a', 'Coral']], GLASSES = [[null, 'None'], ['gold', 'Round glasses']];
export const START = { masculine: { face: 'square', hair: 'side', hc: 'brown', beard: null, brow: 'flat', nose: null, mouth: 'flat', lash: 0, lip: null }, feminine: { face: 'oval', hair: 'waves', hc: 'brown', beard: null, brow: 'thin', nose: 'small', mouth: 'smile', lash: 1, lip: '#a8323a' }, between: { face: 'heart', hair: 'pixie', hc: 'black', beard: null, brow: 'flat', nose: 'small', mouth: 'smirk', lash: 0, lip: null } };
export const PLAIN = { skin: 1, eye: '#3a2c28', glasses: null, scar: 0, call: 'monarch', wear: null, mark: null, fits: {}, ...START.between };
// Which wardrobe a player dresses from: the job, and for leaders and the opposition, the kind of government.
export const closet = (job, gov) => job === 'crown' ? 'monarch' : gov === 'junta' && job && job !== 'leader' ? 'war' : job === 'leader' ? { monarchy: 'monarch', oneparty: 'chairman', dictatorship: 'dictator', junta: 'junta', theocracy: 'cleric', council: 'chair' }[gov] || 'president' : job === 'opposition' ? (gov === 'dictatorship' ? 'underground' : 'opposition') : WARDROBE[job] ? job : null;
const keys = { face: FACES, hair: HAIR, hc: HAIR_COLOR, beard: BEARD, brow: BROW, nose: NOSE, mouth: MOUTH, eye: EYE, lip: LIP, glasses: GLASSES };
export function tidyFace(f) { // anything odd that arrives from another browser becomes a plain default
  const o = { ...PLAIN }; if (!f || typeof f !== 'object') return o;
  for (const k in keys) if (keys[k].some(x => x[0] === (f[k] ?? null)) || (k === 'beard' && EARNED.includes(f[k]))) o[k] = f[k] ?? null;
  if (Number.isInteger(f.skin) && f.skin >= 0 && f.skin < SK.length) o.skin = f.skin; o.lash = f.lash ? 1 : 0; if (['king', 'queen', 'monarch'].includes(f.call)) o.call = f.call;
  if (EYEWEAR.some(x => x.id === f.wear)) o.wear = f.wear; if (MARKS.some(x => x.id === f.mark)) o.mark = f.mark; o.fits = {}; for (const j in WARDROBE) if (WARDROBE[j].some(w => w.id === f.fits?.[j] && !w.later && w.how)) o.fits[j] = f.fits[j]; return o;
}
export function randomFace(r = Math.random) { const pick = a => a[Math.floor(r() * a.length)], base = pick(Object.values(START)), f = { ...PLAIN, ...base }; for (const k of ['face', 'hair', 'brow', 'nose', 'mouth', 'eye']) f[k] = pick(keys[k])[0]; f.hc = pick(HAIR_COLOR.slice(0, 6))[0]; f.skin = Math.floor(r() * SK.length); f.beard = !base.lash && r() < 0.5 ? pick(BEARD)[0] : null; f.glasses = r() < 0.15 ? 'gold' : null; f.call = base.lash ? 'queen' : r() < 0.7 ? 'king' : 'monarch'; return f; }
// The bots always look like themselves.
export const CAST = {
  Ada: { skin: 1, face: 'oval', hair: 'bob', hc: 'brown', lash: 1, brow: 'thin', lip: '#a8323a', mouth: 'smirk', eye: '#3a6a4a', call: 'queen' },
  Cole: { skin: 0, face: 'round', hair: 'fringe', hc: 'gray', glasses: 'gold', beard: 'walrus', nose: 'big', call: 'king' },
  Dee: { skin: 4, face: 'long', hair: 'slick', hc: 'black', brow: 'angry', lash: 1, call: 'queen' },
  Eli: { skin: 3, face: 'square', hair: 'side', hc: 'black', beard: 'pencil', mouth: 'smile', call: 'king' },
  Fay: { skin: 5, face: 'heart', hair: 'coils', hc: 'black', lash: 1, brow: 'thin', mouth: 'smile', lip: '#8f3a4a', call: 'queen' },
  Gus: { skin: 2, face: 'jaw', hair: 'pomp', hc: 'red', beard: 'handlebar', nose: 'big', call: 'king' },
};
// The one free outfit for each job.
export function outfit(job, gov, prison) {
  if (prison) return prison === 'exile' ? EXTRA.find(x => x.id === 'exile').o : { t: 'prison' };
  if (job === 'crown') return outfit('leader', 'monarchy');
  if (job === 'leader') return { republic: { t: 'suit', c: '#33343e', tie: '#8f2b27', pin: 1 }, monarchy: { t: 'suit', c: '#4a2434', tie: '#d9ae44', hat: 'crown' }, oneparty: { t: 'tunic', c: '#7a7a6e' }, dictatorship: { t: 'tunic', c: '#b5ad92', hc: '#a39b80', strap: 1, hat: 'peaked' }, junta: { t: 'dress', c: '#4a5668', tab: '#d9ae44', medals: 1, hat: 'peaked', hc: '#4a5668' }, theocracy: { t: 'cassock', c: '#4c4238', add: ['sun'] }, council: { t: 'cardi', c: '#6f7a4a', over: ['gavel'] } }[gov] || { t: 'suit' };
  if (gov === 'junta' && job) return { t: 'field', c: '#97887a' }; // everyone is in uniform
  if (job === 'opposition') return gov === 'dictatorship' ? { t: 'cardi', c: '#4a4a3e', scarf: '#5a6a7a', hat: 'flat' } : { t: 'cardi', c: '#7a6a48' };
  return { treasury: { t: 'suit', c: '#6e7076', tie: '#3f5a44' }, foreign: { t: 'overcoat', c: '#6a5a44', tie: '#3f6a94' }, war: { t: 'field', c: '#97887a' }, interior: { t: 'overcoat', c: '#33343a' } }[job] || { t: 'suit', c: '#5a4a3a', tie: '#3f6a94' };
}
export const BACK = ['#4f5f58', '#5a5040', '#42505e', '#50583e', '#5a4450', '#4a4a5e'];
const kept = new Map();
// look: { job, gov, prison, age, seat }
export const dressed = (f, look = {}) => { const { fits, ...s } = f, k = closet(look.job, look.gov), w = !look.prison && k && fits?.[k] && WARDROBE[k].find(x => x.id === fits[k]);
  return { ...s, beard: k === 'dictator' && f.beard === 'toothbrush' ? 'chevron' : f.beard, age: look.age || 0, outfit: w ? w.o : outfit(look.job, look.gov, look.prison), bg: BACK[(look.seat || 0) % 6] }; };
export function png(f, look = {}) {
  const s = dressed(f, look), k = JSON.stringify(s) + !!look.head; if (kept.has(k)) return kept.get(k);
  const [X, Y, w, h] = look.head ? [8, 6, 48, 52] : [0, 0, PW, PH]; // small pictures show just the head
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), d = portrait(s).d; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = d[(j + Y) * PW + i + X]; im.data.set([p[0], p[1], p[2], 255], (j * w + i) * 4); } x.putImageData(im, 0, 0); const u = c.toDataURL(); kept.set(k, u); return u;
}
