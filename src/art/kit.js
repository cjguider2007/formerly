// The drawing kit behind every full-screen picture: 480 by 270, tone shapes without outlines, 4 by 4 dither, light from
// the upper left. Lifted from the Basis Points renderer, so both games match.
// ---------- color + math ----------
const HX={}; const C=h=>HX[h]||(HX[h]=[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], neg=a=>[-a[0],-a[1],-a[2]];
const nz=a=>{const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l];};
const L=nz([-.55,.45,.7]), V=nz([0,-.55,.83]);
const D=Math.PI/180;
function hash(x,y){ let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263))|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967295; }
function vn(x,y){ const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, s=t=>t*t*(3-2*t); const a=hash(xi,yi),b=hash(xi+1,yi),c=hash(xi,yi+1),d=hash(xi+1,yi+1), u=s(xf), v=s(yf); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; }
let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

// ---------- frame buffer ----------
let W,H,buf,emit,smask,ctx,img,clip,cam;
const snap=()=>buf.slice(), unsnap=s=>buf.set(s);
let OX=0,OY=0; const origin=(x,y)=>{ OX=x;OY=y;clip={x0:-x,y0:-y,x1:W-x,y1:H-y}; }; // slide everything drawn next, for pictures that fit any window
function begin(cv,w,h){ OX=OY=0;W=w;H=h;cv.width=w;cv.height=h;ctx=cv.getContext('2d');img=ctx.createImageData(w,h);buf=img.data;emit=new Uint8Array(w*h);smask=new Float32Array(w*h);clip={x0:0,y0:0,x1:w,y1:h}; for(let i=3;i<buf.length;i+=4) buf[i]=255; }
function end(){ ctx.putImageData(img,0,0); }
function put(x,y,c,e){ if(x<clip.x0||y<clip.y0||x>=clip.x1||y>=clip.y1) return; const i=(y+OY)*W+x+OX; buf[i*4]=c[0];buf[i*4+1]=c[1];buf[i*4+2]=c[2]; emit[i]=e?1:0; }
function getp(x,y){ const i=((y+OY)*W+x+OX)*4; return [buf[i],buf[i+1],buf[i+2]]; }
function fillPoly(P,c,e){
  let y0=1e9,y1=-1e9; for(const p of P){ if(p[1]<y0)y0=p[1]; if(p[1]>y1)y1=p[1]; }
  const ya=Math.max(clip.y0,Math.ceil(y0-.5)), yb=Math.min(clip.y1-1,Math.floor(y1-.5)), n=P.length, fn=typeof c==='function';
  for(let y=ya;y<=yb;y++){ const yc=y+.5, xs=[];
    for(let i=0;i<n;i++){ const a=P[i], b=P[(i+1)%n]; if((a[1]<=yc&&b[1]>yc)||(b[1]<=yc&&a[1]>yc)) xs.push(a[0]+(yc-a[1])/(b[1]-a[1])*(b[0]-a[0])); }
    xs.sort((p,q)=>p-q);
    for(let k=0;k+1<xs.length;k+=2){ const xa=Math.max(clip.x0,Math.ceil(xs[k]-.5)), xb=Math.min(clip.x1-1,Math.floor(xs[k+1]-.5));
      for(let x=xa;x<=xb;x++){ if(fn) c(x,y); else put(x,y,c,e); } } } }
const pj=p=>{ const q=1/(1+p[1]*cam.k); return [cam.ox+p[0]*cam.s*q, cam.oy-(p[1]*cam.gy+p[2]*cam.gz)*cam.s*q]; };
const inv=(X,Y)=>{ const t=cam.oy-Y, y=t/(cam.gy*cam.s-t*cam.k); return [(X-cam.ox)*(1+y*cam.k)/cam.s, y]; };

// ---------- textures ----------
const TINY={A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'110101101101101',O:'010101101101010',P:'110101110100100',Q:'010101101110011',R:'110101110101101',S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',Z:'111001010100111',
 '0':'111101101101111','1':'010110010010111','2':'110001010100111','3':'110001010001110','4':'101101111001001','5':'111100110001110','6':'011100111101111','7':'111001010010010','8':'111101111101111','9':'111101111001110',
 '.':'000000000000010',',':'000000000010100',':':'000010000010000','-':'000000111000000','+':'000010111010000','%':'101001010100101','/':'001001010100100','!':'010010010000010','?':'110001010000010',"'":'010010000000000','·':'000000010000000',' ':'000000000000000','$':'011110010011110','&':'010101010101011'};
let NOTEXT=false; const silkCache={}, vtCache={};
function vtMask(str){ if(vtCache[str]) return vtCache[str]; const cv=document.createElement('canvas'); cv.width=str.length*10+8; cv.height=24; const g=cv.getContext('2d'); g.font='16px "VT"'; g.textBaseline='top'; g.fillStyle='#fff'; const safe=str.replace(/M/g,'N'); g.fillText(safe,1,2);
  const adv=g.measureText('N').width, w=Math.ceil(g.measureText(str).width)+2, d=g.getImageData(0,0,cv.width,24).data, bits=[]; for(let y=0;y<24;y++){ const row=[]; for(let x=0;x<w;x++) row.push(d[(y*cv.width+x)*4+3]>110); bits.push(row); }
  for(let i=0;i<str.length;i++){ if(str[i]!=='M') continue; const x0=Math.round(1+i*adv), x1=Math.round(1+(i+1)*adv); let lx=99,rx=-1,ty=99,by=-1; for(let y=0;y<24;y++) for(let x=x0;x<x1&&x<w;x++) if(bits[y][x]){ lx=Math.min(lx,x); rx=Math.max(rx,x); ty=Math.min(ty,y); by=Math.max(by,y); }
    if(rx<0) continue; for(let y=ty;y<=by;y++) for(let x=x0;x<x1&&x<w;x++) bits[y][x]=false;
    const G=['#...#','##.##','#.#.#','#.#.#']; for(let y=ty;y<=by;y++){ const row=G[y-ty]||'#...#'; for(let k=0;k<5;k++) if(row[k]==='#'&&lx+k<w) bits[y][lx+k]=true; } }
  return (vtCache[str]={w,h:24,bits:bits.slice(3,20)}); }
function vtText(str,x,y,col,s=1,align='left'){ const m=vtMask(str); x=Math.round(align==='center'?x-m.w*s/2:align==='right'?x-m.w*s:x); m.bits.forEach((row,j)=>row.forEach((on,i)=>{ if(on) for(let a=0;a<s;a++) for(let b=0;b<s;b++) put(x+i*s+a,y+j*s+b,C(col),1); })); return m.w*s; }
function silk(str){
  if(silkCache[str]) return silkCache[str];
  const cv=document.createElement('canvas'); cv.width=str.length*9+8; cv.height=16; const g=cv.getContext('2d');
  g.font='8px "Silkscreen"'; g.textBaseline='top'; g.fillStyle='#fff'; g.fillText(str,1,2);
  const w=Math.ceil(g.measureText(str).width)+2, d=g.getImageData(0,0,cv.width,16).data; let top=99,bot=-1; const bits=[];
  for(let y=0;y<16;y++){ const row=[]; for(let x=0;x<w;x++){ const on=d[(y*cv.width+x)*4+3]>110; row.push(on); if(on){ top=Math.min(top,y); bot=Math.max(bot,y);} } bits.push(row); }
  const r={w, h:Math.max(0,bot-top+1), bits:bits.slice(top,bot+1)}; return (silkCache[str]=r);
}
// Small print on a tilted paper: each letter stays whole and only its height follows the slope.
function letters(str,o,c,at,slope){ const G=[...str].map(ch=>{ if(o.font==='silk'){ const m=silk(ch); const last=m.bits.reduce((a,r)=>Math.max(a,r.lastIndexOf(true)),1); const top=silk('H').h-m.h; return {w:ch===' '?3:last,on:(i,j)=>m.bits[j-top]?.[i+1],h:7}; } const M=ch==='M', W5=ch==='W', b=M?'1000111011101011000110001':W5?'1000110001101011101110001':TINY[ch]||TINY[' '], w=M||W5?5:3; return {w,on:(i,j)=>b[j*w+i]==='1',h:5}; });
  const w=G.reduce((a,g)=>a+g.w+1,-1); let x=o.align==='center'?-w/2:o.align==='right'?-w:0; const X0=Math.round(at[0]+x); let cx=0; for(const g of G){ const X=X0+cx, Y=Math.round(at[1]+(X+g.w/2-at[0])*slope); for(let j=0;j<g.h;j++) for(let i=0;i<g.w;i++) if(g.on(i,j)) put(X+i,Y+j,c); cx+=g.w+1; } }
class Tex{
  constructor(w,h,bg=null,sx=1,sy=sx){ this.sx=sx; this.sy=sy; this.ts=Math.max(1,Math.round(sx/1.3)); this.w=Math.max(1,Math.round(w*sx)); this.h=Math.max(1,Math.round(h*sy)); this.d=new Array(this.w*this.h).fill(bg); }
  px(x,y,c){ x=Math.floor(x); y=Math.floor(y); if(x>=0&&y>=0&&x<this.w&&y<this.h) this.d[y*this.w+x]=c; }
  get(x,y){ return this.d[y*this.w+x]; }
  rect(x,y,w,h,c){ const x0=Math.round(x*this.sx), y0=Math.round(y*this.sy), x1=Math.max(x0+1,Math.round((x+w)*this.sx)), y1=Math.max(y0+1,Math.round((y+h)*this.sy)); for(let j=y0;j<y1;j++) for(let i=x0;i<x1;i++) this.px(i,j,c); }
  ring(cx,cy,r0,r1,c,a0=-1e9,a1=1e9){ const X=cx*this.sx, Y=cy*this.sy; for(let y=Math.floor(Y-r1*this.sy-1);y<=Y+r1*this.sy+1;y++) for(let x=Math.floor(X-r1*this.sx-1);x<=X+r1*this.sx+1;x++){ const u=(x+.5-X)/this.sx, v=(y+.5-Y)/this.sy, d=Math.hypot(u,v); if(d>=r0&&d<=r1){ let a=Math.atan2(v,u)/D; if(a<a0) a+=360; if(a>=a0&&a<=a1) this.px(x,y,c); } } }
  disc(cx,cy,r,c){ this.ring(cx,cy,0,r,c); }
  line(x0,y0,x1,y1,c,w=1){ x0*=this.sx; x1*=this.sx; y0*=this.sy; y1*=this.sy; const n=Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*2)+1; for(let k=0;k<=n;k++){ const t=k/n; for(let a=0;a<w;a++) for(let b=0;b<w;b++) this.px(x0+(x1-x0)*t+a-(w>>1),y0+(y1-y0)*t+b-(w>>1),c); } }
  noise(cs,amt,sc=1,sd=1){ for(let y=0;y<this.h;y++) for(let x=0;x<this.w;x++){ if(this.get(x,y)===null) continue; const v=hash(x*sc+sd*31,y*sc+sd*17); if(v<amt) this.px(x,y,cs[0]); else if(v>1-amt&&cs[1]) this.px(x,y,cs[1]); } }
  text(str,x,y,c,o={}){
    str=String(str); if(this.crisp){ this.crisp.push([str.toUpperCase(),x*this.sx,y*this.sy,c,o]); return; } const s=o.s||this.ts; x=Math.round(x*this.sx); y=Math.round(y*this.sy);
    if(NOTEXT&&!o.force){ const silkW=o.font==='silk'?silk(str).w*s:(str.length*4-1)*s, x0=o.align==='center'?Math.round(x-silkW/2):o.align==='right'?x-silkW:x, th=o.font==='silk'?2*s:1*s, ty=y+(o.font==='silk'?2*s:2*s); let cx=x0; const per=silkW/Math.max(1,str.length); for(const wd of str.split(' ')){ const ww=Math.round(wd.length*per); for(let a=0;a<ww-1;a++) for(let b=0;b<th;b++) this.px(cx+a,ty+b,c); cx+=ww+Math.round(per); } return silkW; }
    if(o.font==='silk'){ const m=silk(str); let x0=o.align==='center'?Math.round(x-m.w*s/2):o.align==='right'?x-m.w*s:x;
      m.bits.forEach((row,j)=>row.forEach((on,i)=>{ if(on) for(let a=0;a<s;a++) for(let b=0;b<s;b++) this.px(x0+i*s+a,y+j*s+b,c); })); return m.w*s; }
    str=str.toUpperCase(); const w=str.length*4-1; let x0=o.align==='center'?Math.round(x-w*s/2):o.align==='right'?x-w*s:x;
    for(const ch of str){ const g=TINY[ch]||TINY[' ']; for(let j=0;j<5;j++) for(let i=0;i<3;i++) if(g[j*3+i]==='1') for(let a=0;a<s;a++) for(let b=0;b<s;b++) this.px(x0+i*s+a,y+j*s+b,c); x0+=4*s; }
    return w*s;
  }
  blit(t,x,y,s=1){ x=Math.round(x*this.sx); y=Math.round(y*this.sy); for(let j=0;j<t.h;j++) for(let i=0;i<t.w;i++){ const c=t.get(i,j); if(c) for(let a=0;a<s;a++) for(let b=0;b<s;b++) this.px(x+i*s+a,y+j*s+b,c); } }
  slice(i0,i1){ const t=new Tex(i1-i0,this.h); for(let j=0;j<this.h;j++) for(let i=i0;i<i1;i++) t.d[j*t.w+(i-i0)]=this.d[j*this.w+i]; return t; }
}

const shadeCache={};
function shade(hex,b,metal){
  b=Math.round(b*6)/6; const k=hex+b+(metal?'m':''); if(shadeCache[k]) return shadeCache[k];
  const c=C(hex), dk=[c[0]*.22+16,c[1]*.2+12,c[2]*.26+22], lt=mix(c,[255,247,230],.6);
  const r = b<.62 ? mix(c,dk,Math.min(1,(.62-b)/.62*(metal?1.4:1))) : mix(c,lt,Math.min(1,(b-.62)/.38*(metal?1.5:.7)));
  return (shadeCache[k]=r);
}
function spr(rows,x,y,pal,sh){ rows.forEach((r,j)=>[...r].forEach((ch,i)=>{ if(ch==='.'||!pal[ch]) return; if(sh) { const X=x+i+1,Y=y+j+1; const p=getp(X,Y); put(X,Y,mix(p,[30,24,20],.45)); } })); rows.forEach((r,j)=>[...r].forEach((ch,i)=>{ if(pal[ch]) put(x+i,y+j,C(pal[ch])); })); }
function halo(str,x,y,col,hl){ str=str.toUpperCase(); const MW='1000111011101011000110001', w=str.length*4-1+2*(str.split('M').length-1), x0=Math.round(x-w/2); const cell=(f)=>{ let cx=x0; for(const ch of str){ const wd=ch==='M'?5:3, g=ch==='M'?MW:(TINY[ch]||TINY[' ']); for(let j=0;j<5;j++) for(let i=0;i<wd;i++) if(g[j*wd+i]==='1') f(cx+i,y+j); cx+=wd+1; } }; if(hl) cell((X,Y)=>{ for(let a=-1;a<2;a++) for(let b=-1;b<2;b++) put(X+a,Y+b,C(hl)); }); cell((X,Y)=>put(X,Y,C(col))); return w; }
function silkAt(str,x,y,col,hl){ const m=silk(str), x0=Math.round(x-m.w/2); if(hl) m.bits.forEach((r,j)=>r.forEach((on,i)=>{ if(on) for(let a=-1;a<2;a++) for(let b=-1;b<2;b++) put(x0+i+a,y+j+b,C(hl)); })); m.bits.forEach((r,j)=>r.forEach((on,i)=>{ if(on) put(x0+i,y+j,C(col)); })); return m.w; }
function rectf(x,y,w,h,c){ for(let j=0;j<h;j++) for(let i=0;i<w;i++) put(x+i,y+j,C(c)); }
function shadowRect(x,y,w,h,s){ for(let j=0;j<h;j++) for(let i=0;i<w;i++){ const X=x+i,Y=y+j; if(X<clip.x0||Y<clip.y0||X>=clip.x1||Y>=clip.y1) continue; put(X,Y,mix(getp(X,Y),[20,14,12],s)); } }
function mixHex(a,b,t){ const m=mix(C(a),C(b),t); return '#'+m.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''); }
function bubble(x,y,ls,tx,ty,c='#efe6cc',ink='#2a211a'){ const w=Math.max(...ls.map(l=>l.length*4+2*(l.split('M').length-1)))+9,h=ls.length*8+5; shadowRect(x+2,y+3,w,h,.45); rectf(x+1,y,w-2,h,c); rectf(x,y+1,w,h-2,c); const bx=Math.max(x+5,Math.min(x+w-6,tx)), dn=ty>y; fillPoly([[bx-4,dn?y+h-1:y+1],[bx+4,dn?y+h-1:y+1],[tx,ty]],C(c)); ls.forEach((l,i)=>halo(l,x+w/2,y+4+i*8,ink)); }
export { W, H, C, mix, BAY, D, hash, vn, begin, end, put, getp, fillPoly, vtText, silk, Tex, shade, spr, halo, silkAt, rectf, shadowRect, mixHex, bubble, snap, unsnap, pj, inv, letters, sub, dot, neg, nz, L, V, smask, origin, emit, clip, rnd };
export const setCam = c => { cam = c; }, reseed = (n = 7) => { seed = n; };
export const fonts = () => Promise.all([document.fonts.load('8px Silkscreen'), document.fonts.load('16px VT')]);
