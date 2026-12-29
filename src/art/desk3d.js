// The 3D half of the drawing kit: solid shapes, lathes, printed surfaces, cast shadows and lamplight, for anything that
// sits on a desk. Lifted from the Basis Points renderer, so both games' desks match.
import { W, H, C, mix, BAY, D, hash, vn, begin, end, put, getp, fillPoly, Tex, shade, pj, inv, letters, sub, dot, neg, nz, L, V, smask, emit, clip, setCam, reseed } from './kit.js';
function newell(p){ let x=0,y=0,z=0; for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length]; x+=(a[1]-b[1])*(a[2]+b[2]); y+=(a[2]-b[2])*(a[0]+b[0]); z+=(a[0]-b[0])*(a[1]+b[1]); } return [x,y,z]; }
const cen=p=>{ let x=0,y=0,z=0; for(const q of p){x+=q[0];y+=q[1];z+=q[2];} return [x/p.length,y/p.length,z/p.length]; };
function rot(p,r){ let [x,y,z]=p; if(r.rx){ const c=Math.cos(r.rx), s=Math.sin(r.rx); [y,z]=[y*c-z*s,y*s+z*c]; } if(r.ry){ const c=Math.cos(r.ry), s=Math.sin(r.ry); [x,z]=[x*c+z*s,-x*s+z*c]; } if(r.rz){ const c=Math.cos(r.rz), s=Math.sin(r.rz); [x,y]=[x*c-y*s,x*s+y*c]; } return [x,y,z]; }
function T(faces,r){ const k=r.sc||1, ks=Array.isArray(k)?k:[k,k,k], sc=q=>[q[0]*ks[0],q[1]*ks[1],q[2]*ks[2]], tp=q=>{ const v=rot(sc(q),r); return [v[0]+(r.x||0),v[1]+(r.y||0),v[2]+(r.z||0)]; };
  return faces.map(f=>({...f, p:f.p.map(tp), c:f.c&&tp(f.c), t:f.t&&{tex:f.t.tex, o:tp(f.t.o), u:rot(sc(f.t.u),r), v:rot(sc(f.t.v),r)}})); }
function extrude(poly,h,m,o={}){
  let cx=0,cy=0; for(const p of poly){cx+=p[0];cy+=p[1];} cx/=poly.length; cy/=poly.length; const z0=o.z0||0;
  const B=poly.map(p=>[p[0],p[1],z0]), Tp=poly.map(p=>[cx+(p[0]-cx)*(o.tsx??1)+(o.dx||0), cy+(p[1]-cy)*(o.tsy??1)+(o.dy||0), z0+h]), c=[cx,cy,z0+h/2];
  const f=[{p:Tp.slice(),m,c,metal:o.metal}]; for(let i=0;i<poly.length;i++){ const j=(i+1)%poly.length; f.push({p:[B[i],B[j],Tp[j],Tp[i]],m,c,metal:o.metal}); }
  f.push({p:B.slice().reverse(),m,c}); return f;
}
const rectP=(w,d)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
const chamP=(w,d,r)=>[[-w/2+r,-d/2],[w/2-r,-d/2],[w/2,-d/2+r],[w/2,d/2-r],[w/2-r,d/2],[-w/2+r,d/2],[-w/2,d/2-r],[-w/2,-d/2+r]];
const box=(w,d,h,m,o)=>extrude(rectP(w,d),h,m,o);
const texTop=(f,tex)=>{ f.t={tex,o:f.p[3],u:sub(f.p[2],f.p[3]),v:sub(f.p[0],f.p[3])}; return f; };
const texSide=(f,tex)=>{ f.t={tex,o:f.p[3],u:sub(f.p[2],f.p[3]),v:sub(f.p[0],f.p[3])}; return f; };
function lathe(prof,m,o={}){
  const N=o.n||20, faces=[], c=[0,0,(prof[0][1]+prof[prof.length-1][1])/2];
  const R=prof.map(([r,z])=>{ const a=[]; for(let k=0;k<N;k++){ const t=k/N*Math.PI*2; a.push([Math.cos(t)*r,Math.sin(t)*r,z]); } return a; });
  for(let s=0;s+1<prof.length;s++) for(let k=0;k<N;k++){ const k2=(k+1)%N, f={p:[R[s][k],R[s][k2],R[s+1][k2],R[s+1][k]],m:(o.mats&&o.mats[s])||m,c,metal:o.metal,flip:o.inner&&o.inner.includes(s)};
    if(o.side && o.side.seg===s){ const ang=(k+.5)/N*360, {a0,a1,tex}=o.side; if(ang>=a0&&ang<a1){ const i0=Math.round((k/N*360-a0)/(a1-a0)*tex.w), i1=Math.round(((k+1)/N*360-a0)/(a1-a0)*tex.w); if(i1>i0&&i0>=0&&i1<=tex.w) texSide(f,tex.slice(i0,i1)); } }
    faces.push(f); }
  const last=prof[prof.length-1]; if(last[0]>0){ const cap={p:R[R.length-1].slice(),m:o.capM||m,c,metal:o.metal}; if(o.capTex){ const r=last[0]; cap.t={tex:o.capTex,o:[-r,r,last[1]],u:[2*r,0,0],v:[0,-2*r,0]}; } faces.push(cap); }
  return faces;
}
const plane=(pts,m,tex)=>{ const f={p:pts,m,ts:true}; if(tex) f.t={tex,o:pts[3],u:sub(pts[2],pts[3]),v:sub(pts[0],pts[3])}; return f; };
function drawFaces(faces){
  const vis=[];
  for(const f of faces){ let n=newell(f.p); const fc=cen(f.p);
    if(f.ts){ if(dot(n,V)<0) n=neg(n); } else { if(f.c && dot(n,sub(fc,f.c))<0) n=neg(n); if(f.flip) n=neg(n); }
    n=nz(n); if(!f.ts && dot(n,V)<=0.01) continue; vis.push({f,n,fc}); }
  vis.sort((a,b)=>(b.fc[1]-a.fc[1])||(a.fc[2]-b.fc[2]));
  for(const {f,n} of vis){ const b=.42+.58*Math.max(0,dot(n,L)), P=f.p.map(pj);
    if(f.m){ if(f.m[0]==='!') fillPoly(P,C('#'+f.m.slice(1)),1); else fillPoly(P,shade(f.m,b,f.metal)); }
    if(f.t) texQuad(f.t,b,f.metal); }
}
function texQuad(t,b,metal){
  const {tex,o,u,v}=t, w=tex.w, h=tex.h, G=[];
  for(let j=0;j<=h;j++){ const row=[]; for(let i=0;i<=w;i++) row.push(pj([o[0]+u[0]*i/w+v[0]*j/h, o[1]+u[1]*i/w+v[1]*j/h, o[2]+u[2]*i/w+v[2]*j/h])); G.push(row); }
  for(let j=0;j<h;j++) for(let i=0;i<w;i++){ const c=tex.d[j*w+i]; if(!c) continue; const q=[G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i]];
    if(c[0]==='!') fillPoly(q,C('#'+c.slice(1)),1); else fillPoly(q,shade(c,b,metal)); }
  for(const [s,x,y,c,op] of tex.crisp||[]){ const P=(a,e)=>pj([o[0]+u[0]*a/w+v[0]*e/h,o[1]+u[1]*a/w+v[1]*e/h,o[2]+u[2]*a/w+v[2]*e/h]), p=P(x,y), q=P(x+4,y); letters(s,op,shade(c,b,metal),p,(q[1]-p[1])/(q[0]-p[0])); }
}
function hull(pts){ pts=pts.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]); const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]); const lo=[],up=[];
  for(const p of pts){ while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0) lo.pop(); lo.push(p); }
  for(const p of pts.reverse()){ while(up.length>=2&&cr(up[up.length-2],up[up.length-1],p)<=0) up.pop(); up.push(p); }
  return lo.slice(0,-1).concat(up.slice(0,-1)); }
function castShadow(parts,str){ const pts=[]; for(const fs of parts) for(const f of fs) for(const p of f.p) pts.push(pj([p[0]+p[2]*.6,p[1]-p[2]*.38,0]));
  if(pts.length<3) return; fillPoly(hull(pts),(x,y)=>{ const i=y*W+x; if(smask[i]<str) smask[i]=str; }); }
function applyShadow(){ for(let y=clip.y0;y<clip.y1;y++) for(let x=clip.x0;x<clip.x1;x++){ const i=y*W+x; if(smask[i]>0){ const c=getp(x,y), k=1-smask[i]; put(x,y,[c[0]*k,c[1]*k*1.02,c[2]*k*1.08],emit[i]); smask[i]=0; } } }

// ---------------- the scene around the objects
const PAL={ fm:{wood:['#2e1a0f','#583320','#6c4227','#7e512e'], blot:['#2f4a3a','#253d2f','#b8954a'], wall:['#3a2a24','#42302a'], tint:['#2a1a10','#f4d8a4'], ta:.22},
            cb:{marble:['#d2cdc3','#bab4a9','#958e83','#767066'], blot:['#29354b','#212b3d','#a8b4c8'], wall:['#262d38','#2c3441'], tint:['#121a28','#cad6e6'], ta:.26},
            pm:{wood:['#1e0d09','#45201a','#562a20','#683426'], blot:['#26402f','#1e3326','#c9a24a'], wall:['#25302a','#2b372f'], tint:['#0e1c14','#d6e8d0'], ta:.22, edge:['#7a3a28','#5a2a1c']},
            night:{wall:['#141a2c','#161d30'], tint:['#0a1020','#c8d4f0'], ta:.2},
            lobby:{wood:['#1e0f0a','#3e2016','#4c281b','#5a3020'], wall:['#2a2226','#30272b'], tint:['#1a0e0c','#f0dcc0'], ta:.2, edge:['#6a4030','#4a2c20']},
            opp:{wood:['#6a4e30','#9c764a','#ad8656','#bf9864'], blot:null, wall:['#3a2c2a','#41322f'], tint:['#2a1214','#f2cfc6'], ta:.2, edge:['#d0aa78','#a8845a']} };
function deskColor(x,y,o){
  if(o.groundFn) return o.groundFn(x,y);
  const P=PAL[o.seat];
  for(const s of o.stains||[]){ const d=Math.hypot(x-s[0],y-s[1]); if(d>s[2]-1.4&&d<s[2]&&hash(Math.floor(x*3),Math.floor(y*3))>.25) return C(o.seat==='cb'?'#9c9388':o.seat==='opp'?'#6a4a2a':'#3f2414'); }
  const bl=P.blot&&o.blot; if(bl && x>bl[0]&&x<bl[1]&&y>bl[2]&&y<bl[3]){ const e=Math.min(x-bl[0],bl[1]-x,y-bl[2],bl[3]-y); if(e<2) return C(P.blot[1]); if(e>4&&e<5) return C(P.blot[2]); return C(hash(Math.floor(x*2),Math.floor(y*2))<.12?P.blot[1]:P.blot[0]); }
  if(o.seat==='cb'){ const tb=vn(x*.012,y*.012)*2.2+vn(x*.05,y*.05)*.6+vn(x*.2,y*.2)*.15; const v=Math.abs(Math.sin((x*.7+y)*.018+tb*3)); const m=P.marble; if(v<.014) return C(m[3]); if(v<.045) return C(m[2]); return C(vn(x*.06+3,y*.06)<.4?m[1]:m[0]); }
  const w=P.wood; if(((y%44)+44)%44<1) return C(w[0]);
  if(o.seat==='opp'){ const sx=Math.floor(x/9), sy=Math.floor(y/2); if(hash(sx,sy)<.03 && Math.abs(((x+y*1.7)%9))<2) return C(w[1]); }
  const g=Math.sin(y*.5+vn(x*.012,y*.07)*7+vn(x*.004,y*.3)*3)*.5+.5+(vn(x*.25,y*1.4)-.5)*.3;
  return C(w[g<.3?1:g<.72?2:3]);
}
function drawGround(o){ for(let y=Math.max(clip.y0,Math.ceil(o.farY)); y<clip.y1; y++){ for(let x=clip.x0;x<clip.x1;x++){ const g=inv(x+.5,y+.5); put(x,y,deskColor(g[0],g[1],o)); } } }
const place=(parts,r)=>parts.map(fs=>T(fs,r));
function spotsFrom(tags){ const by={}; for(const t of tags){ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const fs of t.parts) for(const f of fs) for(const p of f.p){ const q=pj(p); x0=Math.min(x0,q[0]); x1=Math.max(x1,q[0]); y0=Math.min(y0,q[1]); y1=Math.max(y1,q[1]); } const b=by[t.id]; if(b){ b.x0=Math.min(b.x0,x0); b.y0=Math.min(b.y0,y0); b.x1=Math.max(b.x1,x1); b.y1=Math.max(b.y1,y1); } else by[t.id]={x0,y0,x1,y1}; }
  return Object.entries(by).map(([id,b])=>({id,x:Math.max(0,b.x0),y:Math.max(0,b.y0),w:Math.min(W,b.x1)-Math.max(0,b.x0),h:Math.min(270,b.y1)-Math.max(0,b.y0)})).filter(s=>s.w>2&&s.h>2); }
function post(o){
  const cx=(clip.x0+clip.x1)/2, cy=(clip.y0+clip.y1)/2, hw=(clip.x1-clip.x0)/2, hh=(clip.y1-clip.y0)/2, P=PAL[o.seat];
  for(let y=clip.y0;y<clip.y1;y++) for(let x=clip.x0;x<clip.x1;x++){ const i=y*W+x; if(emit[i]) continue;
    let Lm=o.base, warm=0;
    if(y>o.farY+1){ const g=inv(x+.5,y+.5);
      if(o.win){ const a=g[0]+(240-g[1])*.55; if(a>-175&&a<-20){ let w=o.win; const e=Math.min(a+175,-20-a); if(e<10) w*=e/10; if(Math.abs(a+97)<3.5) w*=.2; if(Math.abs(g[1]-150)<2.5) w*=.3;
          if(o.rain && hash(Math.floor(a*.8+g[1]*.3),Math.floor(g[1]*.15))<.25) w*=.35; Lm+=w; } }
      for(const lp of (o.lamps||[]).concat(o.lamp?[o.lamp]:[])){ const dx=g[0]-lp[0], dy=(g[1]-lp[1])*1.25, d2=(dx*dx+dy*dy)/(lp[2]*lp[2]); if(d2<1){ const w=(1-d2)*lp[3]; Lm+=w; warm+=w; } }
    } else if(o.lamp){ const d=Math.hypot(x-o.lampScr[0],(y-o.lampScr[1])*1.5); if(d<90){ const w=(1-d/90)*o.lamp[3]*.5; Lm+=w; warm+=w; } }
    const nx=(x-cx)/hw, ny=(y-cy)/hh; Lm-=o.vig*(nx*nx*.65+ny*ny*.45);
    Lm=Math.floor(Lm/.065+BAY[(y&3)*4+(x&3)])*.065;
    let c=getp(x,y); c=[c[0]*Lm*(1+warm*.35),c[1]*Lm*(1+warm*.12),c[2]*Lm*(1-warm*.25)];
    const lum=Math.min(1,(.3*c[0]+.59*c[1]+.11*c[2])/255), tc=mix(C(P.tint[0]),C(P.tint[1]),lum); c=mix(c,tc,P.ta);
    put(x,y,[Math.min(255,c[0]),Math.min(255,c[1]),Math.min(255,c[2])]); }
}
function glow(X,Y,r,col,s){ const c=C(col); for(let y=Math.floor(Y-r);y<=Y+r;y++) for(let x=Math.floor(X-r);x<=X+r;x++){ if(x<clip.x0||y<clip.y0||x>=clip.x1||y>=clip.y1) continue; const d=Math.hypot(x-X,y-Y)/r; if(d>=1) continue; const a=(1-d)*s; if(BAY[(y&3)*4+(x&3)]<a*1.6){ const p=getp(x,y); put(x,y,mix(p,c,Math.min(.7,a+.15)),emit[y*W+x]); } } }
function cord(pts){ let n=0; for(let k=0;k<pts.length-1;k++){ const a=pts[k], b=pts[k+1], L2=Math.hypot(b[0]-a[0],b[1]-a[1]), steps=Math.ceil(L2/1.1), nx=-(b[1]-a[1])/L2, ny=(b[0]-a[0])/L2;
  for(let s=0;s<steps;s++,n++){ const t=s/steps, w=Math.sin(n*1.5)*1.7, q=pj([a[0]+(b[0]-a[0])*t+nx*w, a[1]+(b[1]-a[1])*t+ny*w, 1.2+Math.cos(n*1.5)]); const i=Math.round(q[0]), j=Math.round(q[1]); put(i,j,C('#1a171e')); put(i,j+1,C('#1a171e')); if(n%2) put(i,j-1,C('#4a4652')); } } }
const bez=(p0,p1,p2,p3,n=24)=>{ const a=[]; for(let k=0;k<=n;k++){ const t=k/n,u=1-t; a.push([u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0], u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]); } return a; };
PAL.pres={wood:['#241009','#4e2616','#5f301c','#733d24'], blot:['#22344a','#1a283a','#c9a24a'], wall:['#4a4030','#524735'], tint:['#1c120c','#f8e4b8'], ta:.2, edge:['#94603a','#6a4024']};
PAL.tres={wood:['#1c140c','#3e2c18','#4b3720','#5b4429'], blot:['#1f4433','#183628','#b8954a'], wall:['#2f3a30','#364237'], tint:['#10180f','#f0e2a8'], ta:.22, edge:['#86683c','#5c4526']};
PAL.war={wood:['#1d1a10','#3f3a22','#4d4629','#5c5432'], blot:['#5a5436','#4a452c','#8a7f50'], wall:['#3a4032','#41483a'], tint:['#14160c','#ece4b4'], ta:.2, edge:['#8a7a4a','#5a5030']};
PAL.forn={wood:['#2a1c12','#6a4a2c','#7a5836','#8a6640'], blot:['#26405a','#1e3448','#c9a24a'], wall:['#2c3a4a','#334254'], tint:['#121826','#f0e4c8'], ta:.2, edge:['#b8905a','#7a5a36']};
PAL.int={wood:['#17110d','#33241b','#402d21','#4c3728'], blot:['#4a1f22','#38161a','#8a7a4a'], wall:['#262b28','#2d332f'], tint:['#0c1412','#e2e0b4'], ta:.24, edge:['#6a4e38','#48331f']};
function runScene(cv,camO,env,build,postO,after){
  begin(cv,camO.w||480,270); reseed(); setCam(camO); env.farY=env.farY??pj([0,env.horizon||230,0])[1];
  if(env.sky) env.sky(env.farY); 
  drawGround(env);
  const flat=[], tall=[], tags=[]; const F=(parts,r,sh=.18)=>{ const pp=place(parts,r); flat.push({parts:pp,sh}); if(r.id) tags.push({id:r.id,parts:pp}); }, Tl=(parts,r,sh=.34)=>{ const pp=place(parts,r); tall.push({parts:pp,sh,key:r.y+(r.key||0)}); if(r.id) tags.push({id:r.id,parts:pp}); };
  const M=(id,parts,r)=>tags.push({id,parts:place(parts,r)});
  build(F,Tl,flat,M);
  for(const ob of flat) if(ob.parts) castShadow(ob.parts,ob.sh); applyShadow();
  for(const ob of flat){ if(ob.draw) ob.draw(); else for(const fs of ob.parts) drawFaces(fs); }
  for(const ob of tall) if(ob.sh) castShadow(ob.parts,ob.sh); applyShadow();
  tall.sort((a,b)=>b.key-a.key); for(const ob of tall){ if(ob.draw) ob.draw(); else for(const fs of ob.parts) drawFaces(fs); }
  post({farY:env.farY,...postO});
  const sp=spotsFrom(tags);
  if(after) after(sp);
  end(); return sp;
}

// ---------------- things every desk has
const dialTex=()=>{ const t=new Tex(22,22,null), cx=11, cy=11; t.disc(cx,cy,10.6,'#25222a'); t.ring(cx,cy,9.6,10.6,'#3c3844',200,320);
  for(let k=0;k<10;k++){ const a=(-50+k*27)*D; t.disc(cx+Math.cos(a)*6.8,cy+Math.sin(a)*6.8,1.5,'#e4dccb'); }
  t.disc(cx,cy,3.2,'#e9e3d3'); t.px(cx,cy,'#b23a3a'); t.line(cx+6,cy+5,cx+9,cy+8,'#c9ced3',1); return t; };
function plateTex(name,title,k=1.15){ const t=new Tex(76,16,'#4a2c1a',k,k); t.crisp=[]; for(let y=2;y<14;y++){ const c=y<5?'#f0d58e':y<10?'#d9b35f':'#b2843a'; t.rect(3,y,70,1,c); } for(let x=4;x<t.w-4;x+=4) t.px(x,3+(x%9),'#f7e6b4');
  t.text(name,38,3.4,'#2a2016',{align:'center'}); t.text(title,38,9.4,'#3c2c1c',{align:'center'}); return t; }
const coffeeTex=r=>{ const s=Math.ceil(r*2), t=new Tex(s,s,null); t.disc(s/2,s/2,r-1.6,'#3a2214'); t.disc(s/2-2,s/2-2,1.6,'#6a4630'); return t; };
function mugTex(col,text,dark,k=1.33){ const t=new Tex(34,26,null,k,k*.6); const words=String(text||'').toUpperCase().split(' ').filter(Boolean); const lines=[]; let cur='';
  for(const w of words){ if((cur+' '+w).trim().length<=8) cur=(cur+' '+w).trim(); else { if(cur) lines.push(cur); cur=w; } } if(cur) lines.push(cur);
  const sp=6.2*t.ts/(k*.6), y0=13-lines.length*sp/2+.5; lines.slice(0,3).forEach((l,i)=>t.text(l,17,y0+i*sp,dark?'#2c241a':'#f0e6c8',{align:'center'})); return t; }
const MUGC={white:'#e9e5da',black:'#2a272d',red:'#a8232b',navy:'#253760',green:'#2f5a3c',mustard:'#c9a23a'};
function phoneParts(o){
  const base=extrude(chamP(52,46,7),17,'#38343f',{tsx:.64,tsy:.6,dy:4,z0:2});
  const plinth=extrude(chamP(56,50,8),2,'#1b1920');
  const dial=T(lathe([[10.5,0],[10.5,1.6]],'#1f1d23',{capTex:dialTex(),n:22}),{rx:52*D,y:-17,z:11});
  const prong=x=>T(box(4,5,4,'#1c1a20',{z0:19}),{x});
  const btn=T(lathe([[2.6,0],[2.6,1.4]], o.lit?'!ff3b3b':'#d9dde2',{n:10}),{x:-11,y:-7,z:19});
  const parts=[plinth,base,dial,prong(-12),prong(12),btn];
  if(!o.off) parts.push(...handsetParts(21));
  return parts;
}
function handsetParts(z){ const bar=box(40,8,5,'#4a4553',{z0:z}); const hl=new Tex(40,8,null); hl.rect(2,2,30,1,'#8a8496'); texTop(bar[0],hl); return [bar, T(extrude(chamP(13,15,3),8,'#4a4553',{tsx:.85,tsy:.85}),{x:-23,z:z-1.5}), T(extrude(chamP(13,15,3),8,'#4a4553',{tsx:.85,tsy:.85}),{x:23,z:z-1.5})]; }
function mugParts(col,text,k){ const m=MUGC[col]||col, dark=col==='white'||col==='mustard';
  const body=lathe([[12,0],[13,1.5],[13,27]],m,{n:24,capTex:coffeeTex(13),side:{seg:1,a0:205,a1:335,tex:mugTex(m,text,dark,k)}});
  const hp=[]; for(let k=0;k<=8;k++){ const a=(-90+k*22.5)*D; hp.push([12+Math.cos(a)*8,14+Math.sin(a)*8]); } for(let k=8;k>=0;k--){ const a=(-90+k*22.5)*D; hp.push([12+Math.cos(a)*4.6,14+Math.sin(a)*4.6]); }
  const handle=T(extrude(hp,3.4,m),{rx:90*D,y:1.7}); return [handle,body]; }
function nameplateParts(name,title,k){ const F=[-8,0],Tp=[1,13],B=[6,0], X=38, P=(x,q)=>[x,q[0],q[1]], c=[0,0,4], m='#5a3520';
  const front={p:[P(-X,F),P(X,F),P(X,Tp),P(-X,Tp)],m,c}; texSide(front,plateTex(name,title,k));
  return [[front,{p:[P(X,B),P(-X,B),P(-X,Tp),P(X,Tp)],m,c},{p:[P(-X,F),P(-X,B),P(-X,Tp)],m,c},{p:[P(X,F),P(X,Tp),P(X,B)],m,c}]]; }
function lampParts(on){ const base=lathe([[11,0],[11,2.5],[8,4],[3,4.6]],'#b8913e',{metal:1}); const stem=lathe([[1.6,4.6],[1.6,34]],'#c9a24a',{metal:1,n:8});
  const sp=[]; for(let k=0;k<=10;k++){ const t=k/10*Math.PI; sp.push([-9*Math.sin(t),9*Math.cos(t)]); }
  const shade=T(T(extrude(sp,38,'#2f6b45'),{ry:90*D}),{x:-19,z:35}); const arm=box(4,4,4,'#b8913e',{z0:33,metal:1});
  const parts=[base,stem,arm,shade]; if(on) parts.push([plane([[-18,-9.2,35],[18,-9.2,35],[18,-9.2,36.5],[-18,-9.2,36.5]],'!fff0b8')]); return parts; }
function pencilParts(col){ return [box(40,3.4,3.4,col), T(box(6,3.4,3.4,'#e6c79c'),{x:-23}), T(box(2,1.6,1.6,'#2a2a2e',{z0:.9}),{x:-27}), T(box(3,3.8,3.8,'#b8bcc0',{metal:1,z0:-.2}),{x:21.5}), T(box(4,3.4,3.4,'#d98a8a'),{x:25})]; }
function cigarParts(rz,len,x,y){ const c=box(len,3.6,3.6,'#5e3519',{z0:4.6}); const ct=new Tex(len,3.6,'#5e3519'); ct.noise(['#4a2812','#74431f'],.2,1,5); texTop(c[0],ct);
  const ash=T(box(3.4,3.8,3.8,'#8f8c86',{z0:4.5}),{x:-len/2-1.5}); const glowE=T(box(.8,3.2,3.2,'#c8431e',{z0:4.8}),{x:-len/2+.2}); const band=T(box(1.8,4,4,'#c9a24a',{z0:4.4,metal:1}),{x:len/2-4});
  return [c,ash,glowE,band].map(f=>T(f,{rz,x,y})); }
function cigarAshtrayParts(pressure){ const tray=lathe([[16,0],[18.4,6.4],[15.6,7.2],[12.6,3.4]],'#9cb6c2',{n:24,inner:[2.4],capM:'#7a8a8c'});
  const ashT=new Tex(24,24,null); ashT.disc(12,12,11,'#6f7270'); for(let k=0;k<40;k++) ashT.px(2+hash(k,3)*20,2+hash(k,8)*20,hash(k,1)<.5?'#8a8d8a':'#535654');
  const ashP=plane([[-11,-11,3.6],[11,-11,3.6],[11,11,3.6],[-11,11,3.6]],null,ashT);
  const n=Math.max(1,Math.round(pressure/16)); const parts=[tray,[ashP]];
  const spots=[[-30,4,-1],[22,-3,3],[140,-2,-5],[70,5,6],[-75,-6,-6],[200,0,8]];
  for(let i=0;i<n;i++){ const [a,dx,dy]=spots[i%spots.length]; parts.push(...cigarParts(a*D,i===n-1?22:9+((i*5)%6),dx,dy)); }
  return parts; }
function phoneColored(o,col,hcol){ const parts=phoneParts(o); const rec=(fs,a,b)=>fs.map(f=>({...f,m:f.m===a?b:f.m})); return parts.map(fs=>rec(rec(fs,'#38343f',col),'#4a4553',hcol)); }
function penStandParts(){ const b=box(26,18,5,'#d6d1c6'); const mt=new Tex(26,18,'#d6d1c6'); mt.line(2,3,14,15,'#a8a196'); mt.line(10,2,24,12,'#bcb5aa'); texTop(b[0],mt);
  const holder=T(lathe([[3,0],[2.4,7]],'#c9a24a',{metal:1,n:10}),{rx:-28*D,x:4,y:1,z:5}); const pen=T(lathe([[1.5,0],[1.5,24],[1.6,26],[1.5,30],[.4,34]],'#17161a',{n:8,mats:['#17161a','#d6b45c','#17161a','#d6b45c']}),{rx:-28*D,x:4,y:2,z:6});
  return [b,holder,pen]; }
function vetoStampParts(){ const pad=box(16,10,4,'#2a2a2a'); const pt=new Tex(16,10,'#a8232b'); pt.text('VETO',8,2.5,'#f2ecdc',{align:'center'}); const handle=T(lathe([[3,4],[2.2,6],[2.2,12],[4,14],[4,17],[0,18]],'#4a2c1a',{n:12}),{}); return [pad,handle]; }
function cupParts(){ return [lathe([[8,0],[10.5,24]],'#f2ede2',{n:20,capTex:coffeeTex(10.5),mats:['#f2ede2']}), lathe([[9.1,8],[10,16]],'#b0864f',{n:20})]; }
function clippingParts(k,head){ const b=box(20,13,.4,'#e9e2cf'); const t=new Tex(20,13,'#e9e2cf',k,k*.9); t.rect(1,1.5,18,2.4,'#2a2622'); for(let r=0;r<3;r++) t.rect(1,6+r*2.3,16,.6,'#8e877a'); texTop(b[0],t); return [b]; }
function pizzaParts(k){ const base=box(46,46,3,'#c8a774'); const inside=new Tex(46,46,'#b8955e',k,k*.9); inside.disc(23,23,19,'#e0b45a'); inside.disc(23,23,16.5,'#d8533a'); for(const [x,y] of [[16,18],[28,15],[22,28],[31,27],[14,29]]) inside.disc(x,y,2.2,'#8a2a20'); for(let a=0;a<3;a++){ const t0=(200+a*40)*D; for(let r=0;r<20;r++) for(let w=-1;w<=1;w++) inside.px((23+Math.cos(t0)*r)*inside.sx+w,(23+Math.sin(t0)*r)*inside.sy,'#b8955e'); } inside.ring(23,23,0,20,'#b8955e',200,290); texTop(base[0],inside);
  const lid=T(T(box(46,46,1.6,'#d4b483'),{y:-23}),{rx:-58*D,y:23,z:3}); return [base,lid]; }
export { deskColor, T, box, texTop, texSide, lathe, plane, extrude, rectP, chamP, runScene, PAL, cord, bez, glow, phoneParts, mugParts, nameplateParts, lampParts, pencilParts, cigarAshtrayParts, phoneColored, penStandParts, vetoStampParts, cupParts, clippingParts, pizzaParts };
