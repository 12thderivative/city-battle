import * as THREE from 'three';
const NOISE = `
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.17;}
`;
export const U = { uSunDir: { value: new THREE.Vector3(1, .5, .3) }, uSunCol: { value: new THREE.Color() }, uSkyTop: { value: new THREE.Color() }, uSkyHor: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: { value: 0 }, uParks: { value: new Float32Array(25) } };
const SKY = `uniform vec3 uSunDir,uSunCol,uSkyTop,uSkyHor;uniform float uNight,uTime;
vec3 skyCol(vec3 d){float y=max(d.y,0.);vec3 c=mix(uSkyHor,uSkyTop,1.-exp(-y*4.5));float s=max(dot(d,uSunDir),0.);c+=uSunCol*(pow(s,6.)*.10+pow(s,60.)*.35);return c;}`;

// 건물 셀: 외벽·유리·실내 단면을 한 셰이더에서 계산
export function cellMaterial(backdrop) {
  const m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aA,aB;out vec3 vP;flat out vec3 vLN,vCam,vWN;flat out vec4 vA,vB;out vec3 vWP;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vA=aA;vB=aB;vLN=normal;
mat3 iMx=mat3(instanceMatrix);vec3 sc=vec3(length(iMx[0]),length(iMx[1]),length(iMx[2]));
vP=position*sc;vec3 rel=cameraPosition-instanceMatrix[3].xyz;
vCam=vec3(dot(iMx[0],rel)/sc.x,dot(iMx[1],rel)/sc.y,dot(iMx[2],rel)/sc.z);
vWN=normalize(iMx*(normal/(sc*sc)));vWP=(instanceMatrix*vec4(position,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
in vec3 vP,vWP;flat in vec3 vLN,vCam,vWN;flat in vec4 vA,vB;${NOISE}${SKY}
bool bit(float m,float b){return mod(floor(m/exp2(b)),2.)>.5;}
vec3 gGlow;float gRough;
vec3 room(vec3 p,vec3 v,float sd,float lit){
  vec3 b=vec3(1.96,1.72,1.96);vec3 t=(sign(v)*b-p)/(v+1e-4*sign(v)+1e-6);float m=min(t.x,min(t.y,t.z));m=max(m,0.);vec3 q=p+v*m;
  vec3 wall=mix(vec3(.62,.57,.50),vec3(.45,.52,.55),h1(sd*7.3));if(h1(sd*3.7)>.8)wall=vec3(.55,.36,.28);
  vec3 c;if(m==t.y){c=v.y<0.?mix(vec3(.27,.22,.18),vec3(.30,.32,.34),h1(sd*5.1)):vec3(.6);if(v.y>0.&&abs(fract(q.x*.5+.5)-.5)<.12&&abs(q.z)<1.4)gGlow+=vec3(1.,.85,.6)*lit*1.5;}
  else{float a=m==t.x?q.z:q.x;c=wall*(.85+.15*step(-1.45,q.y));if(abs(a-(h1(sd*9.)-.5)*2.)<.5&&q.y<.6)c*=.45;if(q.y<-.75&&h1(sd*4.4)>.4&&abs(a)<1.2)c=mix(vec3(.18,.12,.08),vec3(.7),step(.7,h1(floor(a*2.)+sd)));}
  c*=.86+.14*vn(q.xz*3.+q.y);float sh=exp(-m*.42);gGlow+=c*lit*.55;return c*(.12+.75*sh);
}
void facade(float st,vec2 f,float sd,float tone,float floorN,float top,vec3 p,vec3 v,float dm,out vec3 col){
  // f: 면 안쪽 좌표(가로 0~4, 세로 0~3.5)
  float vn0=abs(dot(v,vLN))+.12;vec3 rp=v*(.28/vn0);vec2 g=vec2(abs(vLN.x)>.5?rp.z:rp.x,rp.y);
  vec2 q=f+g;vec3 wall;float win=0.;float mul=0.;float id=0.;float n=fb(vWP.xz*.35+vWP.y*.3)*.5+fb(f*vec2(6.,.9)+sd*20.)*.12;
  bool shop=floorN<.5;
  if(shop){wall=mix(vec3(.20,.21,.22),vec3(.42,.38,.33),tone);win=step(.18,q.x)*step(q.x,3.82)*step(.35,q.y)*step(q.y,2.6);mul=step(abs(q.x-2.),.05);
    if(f.y>2.75&&f.y<3.3){float k=h1(sd*31.);vec3 sg=k<.25?vec3(.72,.10,.09):k<.45?vec3(.08,.28,.50):k<.6?vec3(.85,.80,.70):k<.72?vec3(.08,.36,.26):vec3(.16);float tx=step(.45,vn(vec2(f.x*7.,floor(f.y*6.)+sd*9.)))*step(2.88,f.y)*step(f.y,3.14)*step(.6,f.x)*step(f.x,3.2);wall=mix(sg,vec3(.95),tx);gGlow+=wall*uNight*(.5+tx);}}
  else if(st<.5){wall=mix(vec3(.13,.15,.17),vec3(.34,.36,.37),tone);win=step(.55,q.y);float mx=min(fract(f.x/1.333),1.-fract(f.x/1.333))*1.333;mul=step(mx,.05);id=floor(f.x/1.333);if(f.y<.55){wall=mix(vec3(.10,.15,.19),wall,.55);}}
  else if(st<1.5){wall=mix(vec3(.56,.54,.50),vec3(.40,.40,.41),tone);win=step(1.05,q.y)*step(q.y,2.85);mul=step(min(fract(f.x/2.),1.-fract(f.x/2.))*2.,.06);id=floor(f.x/2.);}
  else if(st<2.5){vec2 bk=vec2(f.x/.26,f.y/.09);bk.x+=.5*mod(floor(bk.y),2.);vec2 bf=fract(bk);float mo=step(bf.x,.07)+step(bf.y,.16);float far=smoothstep(60.,170.,length(vCam));wall=mix(vec3(.40,.17,.12),vec3(.48,.30,.21),tone)*(.8+.4*mix(h2(floor(bk)),.5,far));wall=mix(wall,vec3(.45,.42,.38),clamp(mo,0.,1.)*.55*(1.-far));vec2 w=vec2(mod(q.x,2.),q.y);id=floor(f.x/2.);win=step(.5,w.x)*step(w.x,1.5)*step(.95,w.y)*step(w.y,2.75);mul=step(abs(w.x-1.),.04)+step(abs(w.y-1.9),.035);vec2 l=vec2(mod(f.x,2.),f.y);if(l.x>.4&&l.x<1.6&&((l.y>.78&&l.y<.95)||(l.y>2.75&&l.y<2.95)))wall=vec3(.60,.57,.51);}
  else if(st<3.5){wall=mix(vec3(.74,.72,.67),vec3(.62,.50,.40),tone);win=step(.35,q.x)*step(q.x,2.6)*step(.15,q.y)*step(q.y,2.7);mul=step(abs(q.x-1.45),.05);float w2=step(3.,q.x)*step(q.x,3.65)*step(1.1,q.y)*step(q.y,2.5);win=max(win,w2);id=w2;if(f.y>.05&&f.y<1.05&&f.x>.2&&f.x<2.8){float rail=step(.55,fract(f.x*7.))+step(.97,f.y);if(rail>.5){wall=vec3(.16);win=0.;}}if(f.y>3.2)wall*=.82;}
  else if(st<4.5){wall=mix(vec3(.60,.53,.42),vec3(.52,.50,.46),tone);float bl=step(fract(f.y/.58),.05)+step(fract(f.x/1.+.5*mod(floor(f.y/.58),2.)),.03);wall*=1.-.25*clamp(bl,0.,1.);vec2 w=vec2(mod(q.x,2.)-1.,q.y);float ar=step(length(vec2(w.x,max(w.y-2.3,0.))),.48);win=ar*step(.8,w.y);id=floor(f.x/2.);mul=step(abs(w.x),.035)+step(abs(w.y-1.7),.035);if(f.y>3.2)wall*=1.12;}
  else{wall=mix(vec3(.66,.66,.65),vec3(.24,.25,.27),step(.5,tone));win=step(.3,mod(q.x,1.))*step(.25,q.y)*step(q.y,3.3);id=floor(f.x);}
  float k=h1(sd*17.+id*3.1+1.);float lit=step(1.-uNight*.42,k);
  float brokeG=step(k*.62+.04,dm);
  wall*=.80+.36*n;wall*=1.-.22*smoothstep(1.6,0.,f.y)*step(floorN,.5);
  gRough=.92;
  if(win>.5){
    float shard=fb(q*3.+sd*40.);
    if(brokeG>.5&&!(shard>.66&&mul<.5)){col=mul>.5?vec3(.12):room(p,v,sd+id,lit*.4)*.9;return;}
    if(mul>.5){col=wall*.5+.04;gRough=.6;return;}
    vec3 R=reflect(normalize(vWP-cameraPosition),normalize(vWN+.012*(vec3(h1(sd*3.+id),h1(sd*5.+id),h1(sd*8.+id))-.5)));
    vec3 sk=skyCol(R);if(R.y<.32){float sil=vn(vec2(atan(R.z,R.x)*22.,1.))*.3;sk=mix(sk,sk*.28+.02,smoothstep(sil+.03,sil-.03,R.y));}
    float fr=mix(st<.5?.32:.12,1.,pow(1.-min(1.,abs(dot(normalize(vCam-p),vLN))),4.));
    vec3 rm=room(p,v,sd+id,lit);float bl=step(h1(sd*11.+id),.35)*step(1.7+h1(sd+id)*1.2,q.y);rm=mix(rm,vec3(.55,.53,.48)*(.35+lit*.5),bl);
    vec3 tint=st<.5?mix(vec3(.45,.62,.70),vec3(.62,.66,.62),tone):vec3(.75,.82,.82);
    gGlow+=sk*fr;gGlow*=mix(tint,vec3(1.),.3);col=rm*tint*(1.-fr)*.8;gRough=.12;if(dm>.03&&shard>.52&&shard<.53)gGlow+=.25*sk;return;}
  col=wall;
}`)
      .replace('#include <map_fragment>', `
gGlow=vec3(0.);gRough=.92;
vec3 N=vLN;vec3 V=normalize(vP-vCam);float st=floor(vA.x),tone=fract(vA.x)*1.0101,sd=vA.y,dm=vA.z,soot=vA.w;
float brk=vB.x,ext=vB.y,flr=vB.z;vec3 p=vP;
${backdrop ? `
vec3 hs=vec3(vB.x,vB.w,vB.y);vec3 g0=vP+hs;vec3 ci=floor((g0-N*.01)/vec3(4.,3.5,4.));p=g0-ci*vec3(4.,3.5,4.)-vec3(2.,1.75,2.);sd=fract(sd+h1(dot(ci,vec3(1.3,7.1,3.7)))*.97);flr=ci.y;brk=0.;ext=63.;dm=0.;soot=0.;` : ''}
float fi=N.x>.5?0.:N.x<-.5?1.:N.y>.5?2.:N.y<-.5?3.:N.z>.5?4.:5.;
bool isX=abs(N.x)>.5,isY=abs(N.y)>.5;
vec2 f=isX?vec2(p.z+2.,p.y+1.75):isY?p.xz+2.:vec2(p.x+2.,p.y+1.75);
float nz=fb(p.xz*1.1+p.yy*.9+sd*31.);
${backdrop ? '' : `
if(brk>.5){float e=9.;
 if(!isX){if(bit(brk,0.))e=min(e,2.-p.x);if(bit(brk,1.))e=min(e,2.+p.x);}
 if(!isY){if(bit(brk,2.))e=min(e,1.75-p.y);if(bit(brk,3.))e=min(e,1.75+p.y);}
 if(abs(N.z)<.5){if(bit(brk,4.))e=min(e,2.-p.z);if(bit(brk,5.))e=min(e,2.+p.z);}
 if(e<(nz-.32)*3.1)discard;}`}
vec3 col;vec3 conc=mix(vec3(.46,.44,.41),vec3(.58,.56,.53),nz)*(.85+.3*vn(p.xz*9.+p.y*7.));
if(isY){
  if(N.y>0.&&bit(ext,2.)){vec2 w=vWP.xz;col=mix(vec3(.30,.30,.29),vec3(.42,.40,.37),tone)*(.75+.45*fb(w*.6));col*=.9+.2*h2(floor(w*9.));if(fract(w.x*.25)<.012||fract(w.y*.25)<.012)col*=.75;}
  else if(N.y>0.){col=mix(vec3(.30,.25,.20),conc,smoothstep(.35,.6,nz));col*=.8;}
  else col=conc*.7;
}else if(bit(ext,fi)){
  float hole=smoothstep(.30,.95,dm);
  if(hole>.0&&nz>1.02-hole*.62){col=room(p,V,sd,0.);float gr=min(abs(fract(f.x*2.5)-.5),abs(fract(f.y*2.5)-.5));if(gr<.03&&nz<1.1-hole*.6)col=vec3(.24,.13,.08);}
  else{facade(st,f,sd,tone,flr,0.,p,V,dm,col);if(hole>0.&&nz>.96-hole*.62)col=conc;float cr=abs(fb(f*1.4+sd*50.)-.5);if(dm>.12&&cr<.012*dm*2.)col*=.35;}
}else{ // 부서져 드러난 단면
  if(f.y<.34||f.y>3.22){col=conc;vec2 rb=vec2(fract(f.x*3.)-.5,(f.y<1.?f.y-.17:f.y-3.36)*3.);if(length(rb)<.075)col=vec3(.22,.12,.08);}
  else if(f.x<.42||f.x>3.58)col=conc*.92;
  else col=room(p,V,sd,0.);
}
float fz=clamp(-soot*1.35-(1.-nz)*.5,0.,1.);if(fz>0.){float cr=smoothstep(.06,.0,abs(fb(p.xz*2.3+p.yy*1.7+sd*9.)-.5));col=mix(col,mix(vec3(.42,.66,.86),vec3(.86,.95,1.),nz+cr),fz*.9);gGlow=mix(gGlow,vec3(.05,.12,.2)+cr*.25,fz*.85);gRough=mix(gRough,.25,fz);}float sm=clamp(soot*1.25-(1.-nz)*.45,0.,1.);col=mix(col,vec3(.022,.02,.019),sm*.92);gGlow*=1.-sm;
float ds=clamp(dm*1.1-.12,0.,.55);col=mix(col,vec3(.50,.47,.43)*(.6+.5*nz),ds*(1.-sm)*.6);
diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gGlow;');
  };
  m.customProgramCacheKey = () => 'cell' + !!backdrop;
  return m;
}

// 지면: 도로·차선·횡단보도·보도·공원 + 잔해·그을음
export function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .95 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aG;varying vec3 vG,vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=aG;vWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vG,vWP;uniform float uParks[25];uniform float uNight;${NOISE}
float ln(float x,float c,float w){return smoothstep(w,w*.6,abs(x-c));}`)
      .replace('#include <map_fragment>', `
vec2 w=vWP.xz+200.;vec2 c=mod(w,76.);bool sx=c.x<20.,sz=c.y<20.;float n=fb(w*.35),nf=vn(w*7.);float dist=length(vWP-cameraPosition);float nr=smoothstep(140.,30.,dist);
vec3 asp=vec3(.105,.107,.112)*(.8+.5*n)*(1.+(nf-.5)*.35*nr);float pt=step(.80,vn(floor(w/vec2(5.,9.))*3.7));asp*=1.-pt*.18;float ck=abs(fb(w*.22+9.)-.5);asp*=1.-.4*smoothstep(.008,.0,ck)*nr;
vec3 col=asp;vec3 pa=vec3(.62)*(.6+.5*n);
if(sx&&sz){vec2 q=mod(w,vec2(38.));if(length(mod(c,10.)-5.)<.42)col=vec3(.07);}
else if(sx||sz){float a=sx?c.x:c.y,b=sx?c.y:c.x;float bb=b-20.;float L=0.;
 float e=min(bb,56.-bb);
 if(e>6.){L=max(ln(a,9.82,.07),ln(a,10.18,.07));col=mix(col,vec3(.62,.45,.10)*(.6+.5*n),L*.85);float da=step(fract(b/8.),.45);L=max(ln(a,6.2,.08),ln(a,13.8,.08))*da;L=max(L,max(ln(a,2.6,.06),ln(a,17.4,.06)));if(a<2.6||a>17.4)L=max(L,step(fract((bb-6.)/5.5),.025));col=mix(col,pa,L*.8);}
 else if(e>1.2&&e<4.6)col=mix(col,pa,step(.5,fract(a/1.25))*step(.6,a)*step(a,19.4)*.85*smoothstep(.15,.4,n));
 else if(e>5.3&&e<5.8)col=mix(col,pa,.8);
}else{vec2 bi=floor(w/76.);vec2 q=c-20.;float e=min(min(q.x,56.-q.x),min(q.y,56.-q.y));
 float park=0.;if(bi.x>=0.&&bi.y>=0.&&bi.x<5.&&bi.y<5.)park=uParks[int(bi.x+bi.y*5.)];
 vec2 tl=fract(q/1.0);float jt=step(min(tl.x,tl.y),.035)*nr;col=mix(vec3(.40,.385,.36),vec3(.33,.33,.33),h2(floor(q)))*(.72+.45*n)*(1.-.3*jt);
 if(e<.35)col=vec3(.50,.49,.47)*(.8+.3*n);
 if(park>.5&&e>4.){vec2 h=q-28.;float path=min(abs(abs(h.x)-abs(h.y)),abs(length(h)-11.));vec3 gr=mix(vec3(.075,.13,.035),vec3(.14,.17,.05),fb(w*.5))*(.8+.4*nf);col=path<1.3?vec3(.42,.36,.28)*(.8+.4*n):gr;if(length(h)<4.5)col=vec3(.10,.17,.19);}
}
float rb=clamp(vG.x*1.4,0.,1.);float rn=fb(w*1.7)+.35*(vn(w*5.)-.5);vec3 rc=mix(vec3(.24,.22,.20),vec3(.50,.47,.43),rn);rc=mix(rc,vec3(.36,.19,.14),step(.72,vn(w*2.3+4.))*.6);
col=mix(col,rc*(.7+.6*vn(w*11.)),smoothstep(.15,.55,rb+rn*.35-.15)*step(.01,vG.x));
float dt=smoothstep(.05,.5,-vG.z+ (rn-.5)*.3);col=mix(col,mix(vec3(.16,.11,.07),vec3(.28,.21,.14),rn),dt);
float du=smoothstep(.1,.5,vG.z);col=mix(col,vec3(.24,.18,.12)*(.6+rn),du);
float fz=clamp(-vG.y*1.4-(1.-rn)*.5,0.,1.);col=mix(col,mix(vec3(.45,.68,.86),vec3(.9,.97,1.),rn),fz*.88);
col=mix(col,vec3(.018,.016,.015),clamp(vG.y*1.35-(1.-rn)*.5,0.,1.)*.92);
diffuseColor.rgb=col;`);
  };
  return m;
}

export function skyMaterial() {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;${NOISE}${SKY}
void main(){vec3 v=normalize(d);vec3 c=skyCol(v);float s=dot(v,uSunDir);
if(v.y>.0){vec2 q=v.xz/(v.y+.12);float n=fb(q*1.1+uTime*.004)*.7+fb(q*3.+5.)*.3;float m=smoothstep(.48,.78,n)*smoothstep(0.,.18,v.y);float l=smoothstep(.4,.9,fb(q*1.1+uSunDir.xz*.25+uTime*.004));vec3 cc=mix(uSkyHor*1.25+uSunCol*.10,uSkyTop*.8+uSkyHor*.35,l);c=mix(c,cc,m*.75);
 if(uNight>.5){vec2 g=floor(v.xz/(v.y+.3)*170.);c+=step(.9965,h2(g))*(1.-m)*.5*h2(g+3.);}}
c+=uSunCol*smoothstep(.99955,.9998,s)*(uNight>.5?1.5:14.);gl_FragColor=vec4(c,1.);}` });
}

const FSV = 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const fs = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: 'varying vec2 uv0;' + frag, uniforms, depthTest: false, depthWrite: false, ...extra });
export const LINZ = 'uniform float near,far;float lz(float d){return near*far/(far-d*(far-near));}';

export const AO = LINZ + `uniform sampler2D tD;uniform vec2 px,proj;
vec3 vp(vec2 u){float z=lz(texture2D(tD,u).x);return vec3((u*2.-1.)*proj*z,-z);}
void main(){float d0=texture2D(tD,uv0).x;if(d0>=.99999){gl_FragColor=vec4(1.);return;}
vec3 p=vp(uv0);vec3 dx1=vp(uv0+vec2(px.x,0.))-p,dx2=p-vp(uv0-vec2(px.x,0.)),dy1=vp(uv0+vec2(0.,px.y))-p,dy2=p-vp(uv0-vec2(0.,px.y));
vec3 n=normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2,abs(dy1.z)<abs(dy2.z)?dy1:dy2));
float R=3.2,rr=min(R/(-p.z)/proj.y*.5,.12);float a=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float o=0.;
for(int i=0;i<10;i++){float k=(float(i)+.5)/10.;float t=a+float(i)*2.4;vec2 u=uv0+vec2(cos(t)*proj.y/proj.x,sin(t))*rr*k;vec3 q=vp(u)-p;float l=length(q)+1e-4;o+=max(0.,dot(q,n)/l-.06)*smoothstep(R*1.4,0.,l);}
gl_FragColor=vec4(vec3(clamp(1.-o*.26,0.,1.)),1.);}`;

import { NOISE as NOISE3 } from './m/lib.js';
export const COMP = LINZ + `uniform sampler2D tM,tS,tP,tB1,tB2,tB3,tAO,tD;uniform vec2 px,proj;uniform vec4 uW[3];uniform float uWS[3];uniform float exposure,flash,aoOn,time;uniform mat4 camW;uniform vec3 camP;uniform vec4 fl2,ln,rg[3];uniform vec3 imp,lnC;uniform float rw[3],asp,fr,gray,ca,dim,ink;${NOISE3}
float spd(vec2 q,float s,float n){float a=atan(q.y,q.x)/6.28318+.5;float c=floor(a*n);float h=hh(vec3(c,s,1.)),h2=hh(vec3(c,s,7.));float w=abs(fract(a*n)-.5);float r=length(q);float st=.34+h*.5;return step(.52,h2)*smoothstep(.5*clamp((r-st)*1.8,0.,1.),.5*clamp((r-st)*1.8,0.,1.)-.09,w)*step(st,r);}
vec3 tone(vec3 x){vec3 y=x/(1.+max(vec3(0.),x-.75)*.62);return clamp(mix(y,vec3(1.),smoothstep(1.6,4.5,max(x.r,max(x.g,x.b)))*.45),0.,1.);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=uv0;for(int i=0;i<3;i++){if(rg[i].w==0.)continue;vec2 d=(u-rg[i].xy)*vec2(asp,1.);float r=length(d);float k=(r-rg[i].z)/rw[i];float g=rg[i].w>0.?exp(-k*k):-exp(-pow((r-rg[i].z)/(rg[i].z*.42),2.));u-=d/max(r,.001)*g*abs(rg[i].w)*.035/vec2(asp,1.);}vec2 um=u;vec3 rd=normalize(mat3(camW)*vec3((u*2.-1.)*proj,-1.));float depth=texture2D(tD,u).x;float dist=lz(depth);float rim=0.;
for(int i=0;i<3;i++){if(uWS[i]<=0.)continue;vec3 oc=uW[i].xyz-camP;float t=dot(oc,rd);float d=length(oc-rd*max(t,0.));float w=uW[i].w*.05+1.5;float k=(d-uW[i].w)/w;float nearT=t-sqrt(max(0.,uW[i].w*uW[i].w-d*d));if(k<1.&&k>-4.&&t>0.&&nearT<dist){float g=exp(-k*k*2.5)-.35*exp(-(k+1.3)*(k+1.3));vec2 ce=(inverse(mat3(camW))*oc).xy;vec2 dir=normalize((u*2.-1.)*proj*max(t,1.)-ce+1e-4);u-=dir*g*uWS[i]*.022;rim+=max(g,0.)*uWS[i];}}
vec3 c;if(ln.z>0.){vec2 rd=u-ln.xy;rd*=min(1.,ln.z)*.05*smoothstep(.12,.7,length(rd*vec2(asp,1.)));float jt=hh(vec3(gl_FragCoord.xy,fr));c=vec3(0.);for(int i=0;i<8;i++)c+=texture2D(tS,u-rd*(float(i)+jt)/8.).rgb;c/=8.;}else c=texture2D(tS,u).rgb;if(ca>0.){vec2 o=(u-.5)*ca*.010;c.r=texture2D(tS,u+o).r;c.b=texture2D(tS,u-o).b;}if(aoOn>.5){float ao=0.;for(int i=0;i<4;i++)ao+=texture2D(tAO,u+(vec2(float(i-i/2*2),float(i/2))*2.-1.)*px*1.2).x;ao*=.25;c*=mix(1.,ao,smoothstep(500.,250.,dist));}
vec4 p=texture2D(tP,u);c=c*(1.-p.a)+p.rgb;c+=rim*.07*(c+.25);
if(ink>0.){vec2 e=1./vec2(textureSize(tD,0));float dl=lz(texture2D(tD,u-vec2(e.x,0.)).x),dr=lz(texture2D(tD,u+vec2(e.x,0.)).x),dt=lz(texture2D(tD,u+vec2(0.,e.y)).x),db=lz(texture2D(tD,u-vec2(0.,e.y)).x);float q=(abs(dl+dr-2.*dist)+abs(dt+db-2.*dist))/dist;c*=1.-ink*(1.-.9*p.a)*smoothstep(.012,.05,q)*smoothstep(520.,110.,dist)*.85;}
c*=1.-dim*.72;vec3 B=texture2D(tB1,u).rgb*.12+texture2D(tB2,u).rgb*.14+texture2D(tB3,u).rgb*.2;c+=flash*vec3(1.,.82,.6);c=aces((c+B*.35)*exposure);
if(ink>0.){float l=dot(c,vec3(.3,.55,.15));c=mix(vec3(l),c,1.+ink*.32);float b=floor(pow(max(l,0.),.5)*9.+.5)/9.;c=mix(c,c*(b*b+.004)/(l+.004),ink*.42);}
c=pow(max(c,0.),vec3(2.05/2.2));vec4 m=texture2D(tM,um);c=c*(1.-clamp(m.a,0.,1.))+m.rgb+B*.8;float g0=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(g0)*vec3(.82,1.,1.04),gray*(1.-smoothstep(.9,1.6,max(c.r,max(c.g,c.b)))));
c=tone(c);c=pow(c,vec3(1./2.05));if(ln.z>0.){float l=spd((uv0-ln.xy)*vec2(asp,1.),fr,150.)*min(1.,ln.z);c=mix(c,pow(lnC,vec3(.45)),l*.75);}c=1.-(1.-c)*(1.-fl2.rgb*fl2.a);
if(imp.x>0.){float l=dot(c,vec3(.3,.55,.15));vec2 iq=(uv0-imp.yz)*vec2(asp,1.);l+=(n3(vec3(atan(iq.y,iq.x)*14.,length(iq)*3.,fr))-.5)*.5;float e=spd(iq,fr+3.,90.);bool iv=imp.x>1.5;float b=step(.46,l);if(iv)b=1.-b;b=mix(b,iv?0.:1.,e*(iv?.0:1.));if(iv)b=max(b,e*.999);vec3 ic=mix(vec3(.02,.015,.04),vec3(1.,.995,.98),b);float md=smoothstep(.36,.40,l)*smoothstep(.55,.51,l);ic=mix(ic,vec3(.75,.08,.12),md*(1.-e)*.85);c=ic;}
vec2 q=uv0-.5;c*=1.-dot(q,q)*.42;c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.98,78.23)))*43758.5)-.5)*.014;gl_FragColor=vec4(c,1.);}`;

// 연기·화염·먼지 입자(소프트 파티클, 반해상도)
export const PV = `attribute vec4 iP,iC,iX;varying vec2 q;varying vec4 vC,vX;varying float vz,vF;uniform float fogD;
void main(){vec4 m=viewMatrix*vec4(iP.xyz,1.);q=position.xy*2.;float s=sin(iX.y),c=cos(iX.y);m.xy+=mat2(c,s,-s,c)*position.xy*iP.w*2.;vz=-m.z;vC=iC;vX=iX;vF=1.-exp(-vz*vz*fogD*fogD);gl_Position=projectionMatrix*m;}`;
export const PF = LINZ + `varying vec2 q;varying vec4 vC,vX;varying float vz,vF;uniform sampler2D tN,tD;uniform vec2 res;uniform vec3 sunV,sunC,amb,fogC;
void main(){float r=length(q);if(r>1.)discard;float zd=lz(texture2D(tD,gl_FragCoord.xy/res).x);float soft=clamp((zd-vz)/(1.+vC.w*0.+2.),0.,1.)*clamp((vz-1.)/6.,0.,1.);if(soft<=0.)discard;
vec2 o=vec2(vX.z*7.3,vX.z*3.1);vec4 n=texture2D(tN,q*.21+o+vec2(0.,-vX.x*.012));vec4 n2=texture2D(tN,q*.47-o*1.7+(n.xy-.5)*.16+vX.x*.02);float d=n.x*.62+n2.x*.38;
float body=smoothstep(1.,.15,r+(.5-d)*1.15);float a=clamp(body*1.45,0.,1.)*vC.w*soft;if(a<.004)discard;
vec3 nn=normalize(vec3(q*.75+(vec2(n2.y,n2.z)-.5)*1.5+(vec2(n.y,n.z)-.5)*1.2,.75));float cs=cos(vX.y),sn=sin(vX.y);nn.xy=mat2(cs,sn,-sn,cs)*nn.xy;
float l=clamp(dot(nn,sunV)*.62+.42,0.,1.);float self=mix(.55,1.1,d);vec3 col=vC.rgb*(sunC*l*.42*self+amb*(.55+.45*nn.y)*self);
float T=vX.w*(1.25-r*.55)-(1.-d)*.72;if(vX.w>0.){float t=clamp(T*1.5,0.,1.);vec3 f=vec3(5.2,1.55,.24)*pow(t,1.6)+vec3(5.,3.7,1.9)*pow(t,5.5);col=col*(1.-t)+f*1.35;}
col=mix(col,fogC,vF*.9*(1.-clamp(vX.w,0.,1.)));gl_FragColor=vec4(col*a,a);}`;
