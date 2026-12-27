// 셰이더·형상·텍스처 기본 부품
import * as THREE from 'three';
export const NOISE = `
float hh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.58+n3(p*2.13+5.)*.28+n3(p*4.4+9.)*.14;}
`;
export const col = h => new THREE.Color(h);
export const G = { uT: { value: 0 }, uL: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uLC: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uDim: { value: 0 }, uKey: { value: new THREE.Vector3(-.35, .8, .5).normalize() }, uKC: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(.3, .34, .5) }, uWind: { value: 0 } };
export const DU = { tDep: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uIVP: { value: new THREE.Matrix4() } };
let BU = { uB: { value: new THREE.Vector4(0, 0, 0, 1) }, uBD: { value: new THREE.Vector4(1, 0, 1, 1) } }; export const setBU = b => { BU = b; }; export const bu = () => ({ ...BU, ...DU });
export const BEND = `uniform vec4 uB;uniform vec4 uBD;vec3 bend(vec3 w){float q=dot(w.xz-uB.xy,uBD.xy)/uB.w;float s=(q-uBD.z)/uBD.w;w.y+=uB.z*.5*(s+sqrt(s*s+.015));return w;}vec3 bendR(vec3 w,vec3 c){w.y+=bend(c).y-c.y;return w;}
`;
export const DT = 'uniform sampler2D tDep;uniform vec2 uRes;void dtest(){if(gl_FragCoord.z>texture2D(tDep,gl_FragCoord.xy/uRes).x+1e-6)discard;}\n';
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

// 셀 스타일 에너지: 노이즈를 문턱값으로 잘라 3단 색으로 칠한다
export function energy(o) {
  const c = o.c.map(col), f = o.fade || [0, 0, 0, 0], S = o.S || [3, 2], v = o.v || [0, 1];
  return new THREE.ShaderMaterial({ ...PRE, side: o.side ?? THREE.DoubleSide, uniforms: { ...bu(),
    T: { value: 0 }, c0: { value: c[0] }, c1: { value: c[1] }, c2: { value: c[2] }, S: { value: new THREE.Vector2(...S) }, vv: { value: new THREE.Vector2(...v) }, fill: { value: .6 }, A: { value: 1 }, fd: { value: new THREE.Vector4(...f) }, tw: { value: o.tw || 0 }, disp: { value: o.disp || 0 }, ds: { value: o.ds || 2 }, fr: { value: o.fr || 0 }, add: { value: o.add ?? .6 }, gain: { value: o.gain ?? 1 }, sd: { value: o.sd || 0 }, rv: { value: 1 }, rb: { value: 0 }, st: { value: o.st || 0 }, dir: { value: o.nf ? 1 : 0 } },
    vertexShader: `${BEND}uniform float T,disp,ds,sd;uniform vec2 vv;varying vec2 u;varying vec3 vN,vV,vL;${NOISE}
void main(){u=uv;vL=position;vec3 p=position;if(disp!=0.)p+=normal*(fb(position*ds+vec3(sd,-T*vv.y*ds*.6,T*.7))-.5)*2.*disp;vec3 w0=(modelMatrix*vec4(p,1.)).xyz;vec4 m=viewMatrix*vec4(${o.rigid ? 'bendR(w0,modelMatrix[3].xyz)' : 'bend(w0)'},1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `${DT}uniform float T,fill,A,tw,fr,add,gain,sd,rv,rb,st;uniform vec3 c0,c1,c2;uniform vec2 S,vv;uniform vec4 fd;varying vec2 u;varying vec3 vN,vV,vL;${NOISE}
void main(){dtest();vec3 p;
${(o.mode || 0) === 0 ? 'float a=(u.x+tw*u.y+vv.x*T)*6.28318;p=vec3(cos(a)*S.x*.32,sin(a)*S.x*.32,u.y*S.y-vv.y*T);' : o.mode === 1 ? 'p=vec3(u.x*S.x-vv.x*T,u.y*S.y-vv.y*T,T*.6);' : 'p=vL*S.x-vec3(vv.x,vv.y,0.)*T;'}
p+=sd;float n=fb(p+(n3(p*.7+3.)-.5)*1.3);if(st>0.)n=mix(n,.86-abs(n*2.-1.)*1.75,st);
float m=1.;if(fd.x>0.)m*=smoothstep(0.,fd.x,u.y);if(fd.y>0.)m*=smoothstep(0.,fd.y,1.-u.y);if(fd.z>0.)m*=smoothstep(0.,fd.z,u.x);if(fd.w>0.)m*=smoothstep(0.,fd.w,1.-u.x);
m*=smoothstep(rv,rv-.12,u.x)*smoothstep(rb-.12,rb,u.x+.001);if(rv>=1.&&rb<=0.)m=max(m,0.);
float f=abs(dot(normalize(vN),normalize(vV)));float e=fr>0.?pow(1.-f,1.6)*fr:fr<0.?(smoothstep(0.,.55,f)-1.)*-fr:0.;
float val=n+fill*1.1-1.+(m-1.)*1.1+e;float w=fwidth(val)+.004;float al=smoothstep(-w,w,val)*A;if(al<.003)discard;
vec3 c=mix(c0*1.1,c1*1.35,smoothstep(.15-w,.15+w,val));c=mix(c,c2*1.75,smoothstep(.40-w,.40+w,val));c=mix(c,c2*3.,smoothstep(.56-w,.56+w,val));c*=gain;
gl_FragColor=vec4(c*al,al*(1.-add));}` });
}

// 셀 셰이딩(캐릭터·무대·결정)
export function toon(o = {}) {
  const m = new THREE.ShaderMaterial({ side: o.side ?? THREE.FrontSide, uniforms: { ...G, ...bu(), em: { value: o.em ? col(o.em) : new THREE.Color(0, 0, 0) }, eg: { value: o.eg ?? 1 }, rim: { value: col(o.rim || '#9fb8ff') }, rg: { value: o.rg ?? .5 }, dis: { value: 0 }, dc: { value: col(o.dc || '#ffffff') }, base: { value: col(o.base || '#ffffff') }, wht: { value: 0 }, wc: { value: col('#ffffff') }, env: { value: o.env ? 1 : 0 }, fl: { value: o.flutter || 0 }, gl: { value: o.glass || 0 } },
    vertexShader: `${o.vc ? 'attribute vec3 color;' : ''}varying vec3 vN,vW,vC,vP;uniform float uT,fl,uWind;${BEND}
void main(){vec3 p=position,n=normal;${o.vc ? 'vC=color;' : 'vC=vec3(1.);'}vP=position;
if(fl>0.){float k=max(0.,1.15-p.y)*fl;p.x-=k*(.12+uWind*.55)*(1.+.35*sin(uT*7.+p.y*5.));p.z+=k*.12*sin(uT*6.+p.x*4.+p.y*3.);}
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#else
mat4 M=modelMatrix;
#endif
vec4 w=vec4(bend((M*vec4(p,1.)).xyz),1.);vW=w.xyz;vN=normalize(mat3(M)*n);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vN,vW,vC,vP;uniform vec3 uL[3],uLC[3],uKey,uKC,uAmb,em,rim,dc,base,wc;uniform float eg,rg,dis,uDim,wht,env,gl;uniform vec4 uB;${NOISE}
void main(){vec3 N=normalize(${o.flat ? 'cross(dFdx(vW),dFdy(vW))' : 'vN'});if(!gl_FrontFacing${o.flat ? '&&false' : ''})N=-N;vec3 V=normalize(cameraPosition-vW);
float dn=fb(vP*${(o.ds || 2.2).toFixed(2)});if(dis>0.&&dn<dis*1.1-.05)discard;
vec3 b=vC*base;float l=dot(N,uKey);float s=smoothstep(-.02,.03,l)*.62+smoothstep(.55,.6,l)*.38;vec3 c=b*(uAmb+uKC*s);c*=1.-uDim*.82*env;
for(int i=0;i<3;i++){vec3 d=uL[i]-vW;float r=length(d);float q=dot(N,d/r)*.6+.4;r/=uB.w;q=smoothstep(.28,.33,q)*.55+smoothstep(.68,.73,q)*.45;c+=b*uLC[i]*q/(1.+r*r*.09);}
float f=1.-max(0.,dot(N,V));c+=rim*rg*smoothstep(.62,.68,f)*(.35+.65*smoothstep(-.2,.4,N.y+N.x*.3))*(1.-uDim*.6*env);
if(gl>0.){float g=smoothstep(.25,.3,fract(dot(vP,vec3(.7,1.9,.4))*1.3));c=mix(c,rim*(.55+.7*g),gl*(.35+.4*f));}
c+=em*eg*b;if(dis>0.&&dn<dis*1.1+.03)c=dc*4.;c=mix(c,wc*2.,wht);gl_FragColor=vec4(c,1.);}` });
  return m;
}
export const outlineMat = (th = .025, c = '#0a0a14', fl = 0) => new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...G, ...bu(), th: { value: th }, c: { value: col(c) }, fl: { value: fl } }, vertexShader: `${BEND}uniform float th,uT,fl,uWind;void main(){vec3 p=position;if(fl>0.){float k=max(0.,1.15-p.y)*fl;p.x-=k*(.12+uWind*.55)*(1.+.35*sin(uT*7.+p.y*5.));p.z+=k*.12*sin(uT*6.+p.x*4.+p.y*3.);}
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#else
mat4 M=modelMatrix;
#endif
vec4 w=vec4(bend((M*vec4(p,1.)).xyz),1.);w.xyz+=normalize(mat3(M)*normal)*th*uB.w;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}' });

export function grid(nu, nv, f) { const p = [], u = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); u.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
export function merge(parts) { const P = [], N = [], C = [], k = new THREE.Color(), e = new THREE.Euler(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(); for (const [g0, hex, p = [0, 0, 0], r = [0, 0, 0], sc = 1] of parts) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); m.compose(v.set(...p), q.setFromEuler(e.set(...r)), s.set(...(Array.isArray(sc) ? sc : [sc, sc, sc]))); g.applyMatrix4(m); k.set(hex); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(k.r, k.g, k.b); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return o; }
const T2 = Math.PI * 2, cyl = (a, b, h, n = 8, y = 0) => new THREE.CylinderGeometry(a, b, h, n).translate(0, y, 0), box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export function rock(seed = 1, d = 1, amp = .3) { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, h = (x, y, z) => { const s = Math.sin(Math.round(x * 50) * 12.9 + Math.round(y * 50) * 78.2 + Math.round(z * 50) * 37.7 + seed) * 43758.5; return s - Math.floor(s) - .5; }; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + h(x, y, z) * amp * 2; p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }
function ext(pts, d, bev = .02) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 1 }).translate(0, 0, -d / 2); }
export const GEO = {}; const mkGeo = {
  cyl: () => grid(64, 24, (u, v) => [Math.cos(u * T2), v, Math.sin(u * T2)]),
  funnel: () => grid(64, 40, (u, v) => { const r = .16 + .84 * Math.pow(v, 1.5); return [Math.cos(u * T2) * r, v, Math.sin(u * T2) * r]; }),
  flare: () => grid(64, 32, (u, v) => { const r = .55 + .45 * Math.exp(-v * 7) + .12 * v * v; return [Math.cos(u * T2) * r, v, Math.sin(u * T2) * r]; }),
  spike: () => grid(48, 32, (u, v) => { const r = Math.pow(1 - v, .7) * (v < .12 ? .6 + v * 3.4 : 1); return [Math.cos(u * T2) * r, v, Math.sin(u * T2) * r]; }),
  sphere: () => new THREE.SphereGeometry(1, 64, 40), hemi: () => new THREE.SphereGeometry(1, 64, 24, 0, T2, 0, Math.PI / 2),
  ring: () => grid(96, 8, (u, v) => { const r = .55 + .45 * v; return [Math.cos(u * T2) * r, 0, Math.sin(u * T2) * r]; }),
  disc: () => grid(96, 12, (u, v) => [Math.cos(u * T2) * v, 0, Math.sin(u * T2) * v]),
  bowl: () => grid(96, 16, (u, v) => { const r = .5 + .5 * v; return [Math.cos(u * T2) * r, Math.pow(v, 1.6) * .6, Math.sin(u * T2) * r]; }),
  slash: () => grid(80, 8, (u, v) => { const a = (u - .5) * 3.7, w = Math.pow(Math.sin(Math.min(1, u * 1.02) * Math.PI), .8) * .42, r = 1 - w * (1 - v); return [Math.cos(a) * r, Math.sin(a) * r, 0]; }),
  quad: () => grid(24, 24, (u, v) => [u - .5, v - .5, 0]), beam: () => grid(48, 24, (u, v) => [v, Math.cos(u * T2), Math.sin(u * T2)]),
  wave: () => grid(80, 30, (u, v) => { const a = -.3 + v * 3.6, r = .55; return v < .55 ? [Math.pow(v / .55, 2.2) * .9 - .9 + 0, v / .55 * 1.15, u - .5] : [-.0 + Math.sin((v - .55) / .45 * 2.6) * .42, 1.15 + (Math.cos((v - .55) / .45 * 2.6) - 1) * .22 + Math.sin((v - .55) / .45 * 1.2) * .06, u - .5]; }),
  ice: () => merge([[cyl(0, .5, 1.5, 6, .95).toNonIndexed(), '#fff'], [cyl(.5, .34, .2, 6, .1).toNonIndexed(), '#fff']]),
  gem: () => merge([[cyl(0, .4, .9, 6, .45), '#fff'], [cyl(.4, 0, .45, 6, -.225), '#fff']]),
  block: () => merge([[cyl(.42, .5, .8, 6, .4), '#fff'], [cyl(.2, .42, .22, 6, .91), '#fff']]),
  rock: () => rock(3, 1, .24), rock2: () => rock(9, 1, .3), stone: () => merge([[(() => { const g = cyl(.12, .62, 2, 6, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) ** 2 * .12); g.computeVertexNormals(); return g; })(), '#fff'], [rock(4), '#ddd', [.3, .1, .3], [0, 0, 0], .4]]),
  shard: () => { const g = new THREE.TetrahedronGeometry(1); g.scale(.4, 1, .2); return g; },
  sword: () => merge([[ext([[-.13, 0], [-.11, 2.3], [0, 2.75], [.11, 2.3], [.13, 0]], .03, .025), '#ffffff'], [ext([[-.03, .1], [-.02, 2.1], [.02, 2.1], [.03, .1]], .1, .003), '#9fb4d8'], [ext([[-.5, -.02], [-.42, .14], [0, .05], [.42, .14], [.5, -.02], [0, -.14]], .1), '#ffc93c'], [cyl(.05, .05, .6, 8, -.4), '#5a3a28'], [new THREE.OctahedronGeometry(.12), '#ffc93c', [0, -.76, 0]]]),
  spear: () => merge([[cyl(.045, .045, 3.2, 8, 0), '#ffffff'], [ext([[-.2, 0], [0, .95], [.2, 0], [0, -.18]], .05), '#ffffff', [0, 1.7, 0]], [ext([[-.42, .1], [-.1, .02], [0, .3], [.1, .02], [.42, .1], [0, -.15]], .05), '#ffffff', [0, 1.55, 0]]]),
  scythe: () => merge([[cyl(.05, .06, 3.6, 8, 0), '#3a2a4a'], [ext((() => { const a = []; for (let i = 0; i <= 14; i++) { const k = i / 14; a.push([k * 2.3, Math.sin(k * 2.2) * .62 - k * .55]); } for (let i = 14; i >= 0; i--) { const k = i / 14; a.push([k * 2.28, Math.sin(k * 2.2) * .62 - k * .55 - .46 * Math.pow(1 - k, .7) * (1 - .25 * Math.sin(k * 3)) - .01]); } return a; })(), .05), '#ffffff', [0, 1.65, 0]], [new THREE.OctahedronGeometry(.18), '#ff5ad0', [0, 1.6, 0]]]),
  link: () => { const g = new THREE.TorusGeometry(.16, .05, 8, 16); g.scale(1.5, 1, 1); return g; },
  fist: () => merge([[box(1.5, 1.2, 1.1), '#fff', [0, .3, 0]], ...[0, 1, 2, 3].map(i => [rock(i, 1, .12), '#eee', [-.58 + i * .39, -.35, .1], [0, 0, 0], [.26, .42, .55]]), [rock(7, 1, .1), '#ddd', [.75, .05, .45], [0, 0, .5], [.25, .5, .28]], [cyl(.75, .55, 1.6, 7, 1.6), '#ccc']]),
  feather: () => ext([[0, -1], [.16, -.4], [.2, .2], [.1, .75], [0, 1], [-.08, .6], [-.12, 0], [-.08, -.5]], .01, .008), crescent: () => { const a = []; for (let i = 0; i <= 24; i++) { const t = -1.35 + i / 24 * 2.7; a.push([Math.cos(t), Math.sin(t)]); } for (let i = 24; i >= 0; i--) { const t = -1.35 + i / 24 * 2.7; a.push([Math.cos(t) * .82 - .28 + .0, Math.sin(t) * .97]); } return ext(a, .05, .015); },
  petal: () => grid(8, 12, (u, v) => { const w = Math.pow(Math.sin(Math.min(.92, v * .9 + .02) * Math.PI), .6) * .36; return [(u - .5) * 2 * w, v * .9 + 0, Math.pow(v, 1.6) * .45 + Math.pow(u - .5, 2) * .5]; }),
  leaf: () => grid(4, 8, (u, v) => { const w = Math.sin(v * Math.PI) * .22; return [(u - .5) * 2 * w, v, Math.abs(u - .5) * .15 + v * v * .2]; }),
  hex: () => cyl(.94, .94, .05, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6 * 0), coin: () => cyl(1, 1, .08, 40).rotateX(Math.PI / 2), ball: () => new THREE.IcosahedronGeometry(1, 4),
  hand: () => grid(1, 1, (u, v) => [u, v, 0]), bell: () => new THREE.LatheGeometry([[0, 1.5], [.25, 1.48], [.42, 1.3], [.5, .9], [.55, .45], [.68, .1], [.9, -.1], [.84, -.14], [.6, .06]].map(p => new THREE.Vector2(...p)), 32),
  cube: () => box(1, 1, 1), trunk: () => grid(18, 30, (u, v) => { const r = (.5 + .8 * Math.exp(-v * 9) + .35 * Math.pow(v, 4)) * (1 + .16 * Math.sin(u * T2 * 5 + v * 5)); return [Math.cos(u * T2) * r + Math.sin(v * 3) * .25, v * 6, Math.sin(u * T2) * r]; }), canopy: () => rock(5, 3, .09),
}; export const geo = n => GEO[n] || (GEO[n] = mkGeo[n]());

// 입자 스프라이트 4×4
export let ATLAS; export function makeAtlas() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S * 4; const x = c.getContext('2d'); const cell = (i, f) => { x.save(); x.translate((i % 4 + .5) * S, ((i / 4 | 0) + .5) * S); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; f(); x.restore(); };
  const rg = (r, st) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); st.forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(-S / 2, -S / 2, S, S); }, poly = p => { x.beginPath(); p.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...q)); x.closePath(); x.fill(); };
  cell(0, () => rg(120, [[0, 1], [.25, .85], [.5, .28], [1, 0]]));
  cell(1, () => { rg(60, [[0, 1], [.3, .6], [1, 0]]); x.fillStyle = '#fff'; const p = []; for (let i = 0; i < 8; i++) { const r = i % 2 ? 9 : 118, a = i * Math.PI / 4; p.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(p); });
  cell(2, () => { poly([[0, -115], [26, 0], [0, 115], [-26, 0]]); });
  cell(3, () => { x.beginPath(); x.moveTo(0, 95); x.bezierCurveTo(95, 40, 75, -70, 14, -92); x.lineTo(0, -72); x.lineTo(-14, -92); x.bezierCurveTo(-75, -70, -95, 40, 0, 95); x.fill(); x.globalAlpha = .55; x.globalCompositeOperation = 'destination-out'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 70); x.lineTo(0, -40); x.stroke(); });
  cell(4, () => { x.rotate(.12); x.beginPath(); x.moveTo(0, 115); x.bezierCurveTo(55, 60, 50, -60, 8, -115); x.bezierCurveTo(-45, -70, -45, 50, 0, 115); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 4; for (const [a, b] of [[30, 20], [-20, -34], [50, 46]]) { x.beginPath(); x.moveTo(4, a); x.lineTo(60, b - 30); x.stroke(); } x.beginPath(); x.moveTo(0, 110); x.quadraticCurveTo(12, 0, 6, -100); x.stroke(); });
  cell(5, () => { x.beginPath(); x.moveTo(0, 110); x.quadraticCurveTo(85, 10, 0, -110); x.quadraticCurveTo(-85, 10, 0, 110); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 100); x.lineTo(0, -80); x.stroke(); });
  cell(6, () => { x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 100, 0, T2); x.stroke(); x.globalAlpha = .18; x.fill(); x.globalAlpha = 1; x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 76, -2.5, -1.7); x.stroke(); });
  cell(7, () => x.fillRect(-80, -80, 160, 160));
  cell(8, () => { x.lineWidth = 11; for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -108); for (const [y, l] of [[-46, 26], [-76, 24]]) { x.moveTo(-l, y - l * .8); x.lineTo(0, y); x.lineTo(l, y - l * .8); } x.stroke(); } });
  for (let k = 0; k < 2; k++) cell(9 + k, () => { x.lineWidth = 15; x.scale(1.5, 1.5); glyph(x, 40, k * 5 + 3); });
  cell(11, () => { const g = x.createLinearGradient(0, -120, 0, 120); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.75, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -120); x.quadraticCurveTo(26, 70, 14, 108); x.arc(0, 106, 14, 0, Math.PI); x.quadraticCurveTo(-26, 70, 0, -120); x.fill(); });
  cell(12, () => { for (const [a, b, r] of [[0, 0, 62], [-46, 20, 46], [48, 14, 50], [-20, -44, 44], [32, -36, 40], [0, 44, 50]]) { x.beginPath(); x.arc(a, b, r, 0, T2); x.fill(); } });
  cell(13, () => { x.beginPath(); x.moveTo(0, -110); x.bezierCurveTo(20, -40, 70, 0, 70, 45); x.arc(0, 45, 70, 0, Math.PI); x.bezierCurveTo(-70, 0, -20, -40, 0, -110); x.fill(); });
  cell(14, () => { x.beginPath(); x.ellipse(-28, 72, 44, 32, -.4, 0, T2); x.fill(); x.lineWidth = 14; x.beginPath(); x.moveTo(10, 62); x.lineTo(10, -100); x.quadraticCurveTo(70, -70, 58, -10); x.stroke(); });
  cell(15, () => { x.lineWidth = 12; x.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 100, Math.sin(a) * 100); } x.closePath(); x.stroke(); x.globalAlpha = .3; x.fill(); });
  ATLAS = new THREE.CanvasTexture(c); ATLAS.flipY = false; ATLAS.generateMipmaps = true; ATLAS.minFilter = THREE.LinearMipmapLinearFilter; return ATLAS;
}
export function glyph(x, h, s) { // 창작 룬 문자
  let r = s * 7919 % 2147483647 + 17; const R = () => (r = r * 48271 % 2147483647) / 2147483647, w = h * .62, P = [[-w / 2, -h / 2], [0, -h / 2], [w / 2, -h / 2], [-w / 2, 0], [0, 0], [w / 2, 0], [-w / 2, h / 2], [0, h / 2], [w / 2, h / 2]];
  x.beginPath(); const st = R() < .5 ? 0 : 1; x.moveTo(...P[st ? 1 : 0]); x.lineTo(...P[st ? 7 : 6]); let q = P[[0, 1, 3, 6][R() * 4 | 0]]; for (let i = 0; i < 2 + R() * 2; i++) { const n = P[R() * 9 | 0]; if (n === q) continue; x.moveTo(...q); x.lineTo(...n); q = n; } x.stroke(); if (R() < .4) { x.beginPath(); x.arc(R() < .5 ? w / 2 : 0, (R() - .5) * h * .6, h * .09, 0, T2); x.stroke(); }
}
const EMB = {
  fire: x => { x.beginPath(); x.moveTo(0, 60); x.bezierCurveTo(60, 50, 60, -5, 22, -34); x.bezierCurveTo(24, -10, 8, -8, 4, -22); x.bezierCurveTo(0, -46, 8, -60, -8, -80); x.bezierCurveTo(-12, -40, -58, -18, -50, 22); x.bezierCurveTo(-46, 48, -26, 58, 0, 60); x.stroke(); x.beginPath(); x.arc(0, 26, 15, 0, T2); x.stroke(); },
  ice: x => { for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -76); x.moveTo(-18, -62); x.lineTo(0, -44); x.lineTo(18, -62); x.stroke(); } }, bolt: x => { x.beginPath(); x.moveTo(18, -78); x.lineTo(-30, 8); x.lineTo(2, 8); x.lineTo(-16, 78); x.lineTo(34, -12); x.lineTo(2, -12); x.closePath(); x.stroke(); },
  water: x => { x.beginPath(); x.moveTo(0, -76); x.bezierCurveTo(12, -28, 50, -4, 50, 28); x.arc(0, 28, 50, 0, Math.PI); x.bezierCurveTo(-50, -4, -12, -28, 0, -76); x.stroke(); x.beginPath(); x.arc(0, 28, 28, .3, 1.7); x.stroke(); }, wind: x => { for (let k = 0; k < 3; k++) { x.rotate(T2 / 3); x.beginPath(); for (let i = 0; i <= 20; i++) { const a = i / 20 * 3.4, r = 8 + i * 3.4; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); } },
  earth: x => { x.beginPath(); x.moveTo(-74, 50); x.lineTo(-22, -40); x.lineTo(6, 6); x.lineTo(26, -20); x.lineTo(74, 50); x.closePath(); x.stroke(); x.strokeRect(-20, 58, 40, 8); }, sun: x => { x.beginPath(); x.arc(0, 0, 30, 0, T2); x.stroke(); for (let i = 0; i < 12; i++) { x.rotate(T2 / 12); x.beginPath(); x.moveTo(-7, -40); x.lineTo(0, i % 2 ? -62 : -80); x.lineTo(7, -40); x.stroke(); } },
  dark: x => { x.beginPath(); x.ellipse(0, 0, 76, 36, 0, 0, T2); x.stroke(); x.beginPath(); x.ellipse(0, 0, 13, 34, 0, 0, T2); x.stroke(); x.beginPath(); x.arc(0, 0, 35, 0, T2); x.stroke(); }, leaf: x => { for (let i = 0; i < 5; i++) { x.rotate(T2 / 5); x.beginPath(); x.moveTo(0, -8); x.quadraticCurveTo(34, -40, 0, -78); x.quadraticCurveTo(-34, -40, 0, -8); x.stroke(); } },
  time: x => { x.beginPath(); x.moveTo(-40, -66); x.lineTo(40, -66); x.lineTo(-40, 66); x.lineTo(40, 66); x.closePath(); x.stroke(); }, moon: x => { x.beginPath(); x.arc(0, 0, 66, .9, 5.4); x.arc(28, 0, 52, 5.0, 1.28, true); x.closePath(); x.stroke(); }, star: x => { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 30 : 76, a = i * Math.PI / 5 - Math.PI / 2; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.stroke(); },
  sword: x => { for (const s of [1, -1]) { x.save(); x.rotate(s * .7); x.beginPath(); x.moveTo(-6, 34); x.lineTo(-6, -64); x.lineTo(0, -78); x.lineTo(6, -64); x.lineTo(6, 34); x.closePath(); x.moveTo(-22, 34); x.lineTo(22, 34); x.moveTo(0, 34); x.lineTo(0, 66); x.stroke(); x.restore(); } }, eye: x => EMB.dark(x), hand: x => EMB.star(x),
};
// 마법진: R=바깥 룬 고리, G=도형, B=중심 문양
const CC = {}; export function circleTex(n, k, emb, seed = 1, clock = 0) {
  const key = [n, k, emb, seed, clock].join(); if (CC[key]) return CC[key]; const S = 1024, L = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.translate(S / 2, S / 2); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; return x; }), arc = (x, r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, T2); x.stroke(); };
  let x = L[0]; arc(x, 490, 7); arc(x, 472, 2.5); arc(x, 392, 4); const N = 36 + seed % 3 * 6; for (let i = 0; i < N; i++) { x.save(); x.rotate(i / N * T2); x.translate(0, -432); x.lineWidth = 5; glyph(x, 46, seed * 13 + i * 7 % 23); x.restore(); } x.lineWidth = 3; for (let i = 0; i < 120; i++) { x.save(); x.rotate(i / 120 * T2); x.beginPath(); x.moveTo(0, -472); x.lineTo(0, i % 10 ? -478 : -490); x.stroke(); x.restore(); }
  x = L[1]; if (clock) { arc(x, 380, 5); arc(x, 300, 2.5); for (let i = 0; i < 60; i++) { x.save(); x.rotate(i / 60 * T2); x.lineWidth = i % 5 ? 3 : 9; x.beginPath(); x.moveTo(0, -376); x.lineTo(0, i % 5 ? -356 : -330); x.stroke(); x.restore(); } for (let i = 0; i < 12; i++) { x.save(); x.rotate(i / 12 * T2); x.translate(0, -268); x.lineWidth = 6; const s = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i]; x.font = '700 52px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 0, 0); x.restore(); } }
  else { const R = 384; arc(x, R, 3); const pt = i => { const a = i / n * T2 - Math.PI / 2; return [Math.cos(a) * R, Math.sin(a) * R]; }; x.lineWidth = 6; const g = (a, b) => b ? g(b, a % b) : a, q = g(n, k); for (let s = 0; s < q; s++) { x.beginPath(); for (let i = 0; i <= n / q; i++) x[i ? 'lineTo' : 'moveTo'](...pt(s + i * k)); x.stroke(); } x.lineWidth = 2; for (let s = 0; s < q; s++) { x.save(); x.scale(.93, .93); x.beginPath(); for (let i = 0; i <= n / q; i++) x[i ? 'lineTo' : 'moveTo'](...pt(s + i * k)); x.stroke(); x.restore(); } for (let i = 0; i < n; i++) { const [a, b] = pt(i); x.save(); x.translate(a * .985, b * .985); x.fillStyle = '#000'; x.beginPath(); x.arc(0, 0, 36, 0, T2); x.fill(); x.lineWidth = 5; x.stroke(); x.rotate(i / n * T2); x.lineWidth = 4.5; glyph(x, 36, seed + i * 3 + 40); x.restore(); } }
  x = L[2]; if (!clock) { x.fillStyle = '#000'; arc(x, 168, 6); arc(x, 152, 2); for (let i = 0; i < 24; i++) { x.save(); x.rotate(i / 24 * T2); x.translate(0, -190); x.lineWidth = 3; x.beginPath(); x.moveTo(-9, 10); x.lineTo(0, -10); x.lineTo(9, 10); x.stroke(); x.restore(); } x.lineWidth = 6; x.scale(1.45, 1.45); (EMB[emb] || EMB.star)(x); }
  const d = L.map(q => q.getImageData(0, 0, S, S).data), o = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { const q = ((S - 1 - (i / S | 0)) * S + i % S) * 4; o[i * 4] = d[0][q]; o[i * 4 + 1] = d[1][q]; o[i * 4 + 2] = d[2][q]; o[i * 4 + 3] = 255; } const t = new THREE.DataTexture(o, S, S); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return CC[key] = t;
}
export const DECAL = 'vec2 su=gl_FragCoord.xy/uRes;float sd=texture2D(tDep,su).x;if(sd>=.99999)discard;vec4 wp=uIVP*vec4(su*2.-1.,sd*2.-1.,1.);vec3 lp=(uInv*vec4(wp.xyz/wp.w,1.)).xyz;vec3 wq=wp.xyz/wp.w;vec3 wn=cross(dFdx(wq),dFdy(wq));float up=smoothstep(.35,.75,abs(wn.y)/(length(wn)+1e-9));if(lp.z<-.4||lp.z>9.||up<.02||wq.y>uB.w*5.)discard;vec2 u=lp.xy;';
export const circleMat = (tex, c, decal) => new THREE.ShaderMaterial({ ...PRE, side: decal ? THREE.BackSide : THREE.DoubleSide, uniforms: { ...bu(), uInv: { value: new THREE.Matrix4() }, t: { value: tex }, c0: { value: col(c[0]) }, c1: { value: col(c[1]) }, c2: { value: col(c[2]) }, rv: { value: 1 }, ds: { value: 0 }, rot: { value: new THREE.Vector3() }, g: { value: 1 }, hand: { value: new THREE.Vector3(0, 0, 0) } }, vertexShader: decal ? 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}' : BEND + 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*vec4(bendR((modelMatrix*vec4(position,1.)).xyz,modelMatrix[3].xyz),1.);}',
  fragmentShader: `${DT}${decal ? 'uniform mat4 uInv,uIVP;uniform vec4 uB;' : 'varying vec2 u;'}uniform sampler2D t;uniform vec3 c0,c1,c2,rot,hand;uniform float rv,ds,g;${NOISE}
vec2 ro(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
float sg(vec2 p,float a,float l,float w){vec2 d=vec2(sin(a),cos(a));float h=clamp(dot(p,d),-.06,l);return smoothstep(w,w*.5,length(p-d*h));}
void main(){${decal ? DECAL : 'dtest();'}float r=length(u);if(r>1.)discard;float a=fract(atan(u.x,u.y)/6.28318+.5);
vec2 a0=ro(u,rot.x)*.5+.5,a1=ro(u,rot.y)*.5+.5,a2=ro(u/max(.001,smoothstep(.35,.8,rv)),rot.z)*.5+.5;
float m0=smoothstep(a-.03,a,rv*1.7-.0),m1=smoothstep(1.-a-.03,1.-a,rv*1.7-.45),m2=smoothstep(.35,.6,rv);
vec3 s=vec3(texture2D(t,a0).r*m0,texture2D(t,a1).g*m1,texture2D(t,a2).b*m2);vec3 q=vec3(textureLod(t,a0,4.5).r*m0,textureLod(t,a1,4.5).g*m1,textureLod(t,a2,4.5).b*m2);
float l=max(s.x,max(s.y,s.z)),b=q.x+q.y+q.z;if(hand.z>0.)l=max(l,max(sg(u,hand.x,.42,.022),sg(u,hand.y,.62,.014))*hand.z);
float n=fb(vec3(u*7.,1.));float k=smoothstep(ds-.05,ds,n*.75+.12);float hot=ds>0.?smoothstep(ds+.12,ds,n*.75+.12):0.;
float al=smoothstep(.25,.6,l);vec3 c=mix(c1*2.,c2*3.2,smoothstep(.55,.95,l))*al+c1*b*1.3+c0*.35*smoothstep(1.,.2,r)*m2*.5;c+=c2*hot*al*4.;${decal ? 'k*=up;' : ''}gl_FragColor=vec4(c*k*g,al*.35*k);}` });

// 입자: 궤적을 정점 셰이더에서 시간의 함수로 계산 → 어느 프레임이든 똑같이 재현
export const partMat = o => new THREE.ShaderMaterial({ ...PRE, side: THREE.DoubleSide, depthTest: o.dt ?? true, uniforms: { ...bu(), T: { value: 0 }, at: { value: ATLAS }, c0: { value: col(o.c[0]) }, c1: { value: col(o.c[1]) }, c2: { value: col(o.c[2]) }, g: { value: new THREE.Vector3(...(o.g || [0, 0, 0])) }, drag: { value: o.drag || 0 }, conv: { value: o.to ? new THREE.Vector4(...o.to, 1) : new THREE.Vector4() }, ctr: { value: new THREE.Vector3(...(o.ctr || [0, 0, 0])) }, sw: { value: new THREE.Vector2(o.sw || 0, o.swr || 0) }, str: { value: o.str || 0 }, flip: { value: o.flip || 0 }, sz: { value: o.sz || 0 }, add: { value: o.add ?? .8 }, gain: { value: o.gain ?? 1 }, wob: { value: o.wob || 0 }, A: { value: 1 }, fly: { value: o.floor ?? -99 } },
  vertexShader: `${BEND}attribute vec4 iP,iV,iA,iB;uniform float T,drag,str,flip,sz,wob,fly;uniform vec3 g,ctr;uniform vec4 conv;uniform vec2 sw;varying vec2 u;varying float k,mx;
vec3 at(float a,float L){float d=drag>0.?(1.-exp(-drag*a))/drag:a;vec3 p=iP.xyz+iV.xyz*d+.5*g*a*a;if(conv.w>0.){float q=clamp(a/L,0.,1.);q=q*q*(3.-q)*.5;p=mix(p,conv.xyz,q);}
if(sw.x!=0.||sw.y!=0.){vec3 r=p-ctr;float w=sw.x*a*iB.z;float c=cos(w),s=sin(w);r.xz=mat2(c,s,-s,c)*r.xz*(1.+sw.y*a);p=ctr+r;}
if(wob>0.)p+=wob*vec3(sin(a*2.3+iB.w*40.),sin(a*1.7+iB.w*70.)*.4,cos(a*2.+iB.w*20.));if(p.y<fly)p.y=fly;return p;}
void main(){float a=T-iP.w,L=iV.w;k=a/L;mx=iB.x;if(a<0.||a>L){gl_Position=vec4(3.,3.,3.,1.);return;}
vec3 p=at(a,L);float s=iA.x;s*=sz<.5?min(1.,a*14.)*(1.-k*k):sz<1.5?smoothstep(0.,.25,k)*smoothstep(1.,.6,k):sz<2.5?smoothstep(0.,.08,k)*(.4+1.1*sqrt(k)):min(1.,a*10.)*smoothstep(1.,.8,k);
vec4 m=viewMatrix*vec4(bend((modelMatrix*vec4(p,1.)).xyz),1.);vec2 q=position.xy*s*uB.w;float r=iA.y+iA.z*a;
if(str>0.){vec4 m2=viewMatrix*vec4(bend((modelMatrix*vec4(at(a+.02,L),1.)).xyz),1.);vec2 v=(m2.xy-m.xy)/.02/uB.w;float l=length(v);q.y*=1.+l*str;r=l>.001?atan(-v.x,v.y):0.;q=vec2(q.x,-q.y);}
if(flip>0.)q.x*=cos(a*flip*(1.+iB.w)+iB.w*30.);float c=cos(r),n=sin(r);m.xy+=mat2(c,n,-n,c)*q;
vec2 cl=vec2(mod(iA.w,4.),floor(iA.w/4.));u=(cl+(position.xy+.5)*.98+.01)/4.;gl_Position=projectionMatrix*m;}`,
  fragmentShader: `${DT}uniform sampler2D at;uniform vec3 c0,c1,c2;uniform float add,gain,A;varying vec2 u;varying float k,mx;void main(){dtest();float a=texture2D(at,u).a;if(a<.02)discard;float h=clamp(1.15-k*1.25+(mx-.5)*.7,0.,1.);vec3 c=mix(c0*1.1,c1*1.6,smoothstep(.12,.3,h));c=mix(c,c2*2.3,smoothstep(.55,.75,h)*smoothstep(.3,.8,a));a*=A;gl_FragColor=vec4(c*a*gain,a*(1.-add));}` });

// 셀 폭연
export const puffMat = c => new THREE.ShaderMaterial({ uniforms: { ...G, ...bu(), T: { value: 0 }, c0: { value: col(c[0]) }, c1: { value: col(c[1]) }, c2: { value: col(c[2]) }, sm: { value: col(c[3] || '#453a4a') }, dr: { value: 2.6 }, up: { value: .8 }, ctr: { value: new THREE.Vector3() }, hs: { value: 1 } },
  vertexShader: `${BEND}attribute vec4 iP,iV;attribute vec2 iS;uniform float T,dr,up;varying vec3 vN,vW,vP;varying float k,sd,vb;${NOISE}vec4 wl(vec3 p){vec3 i=floor(p);vec4 r=vec4(0.,0.,0.,9.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 c=i+vec3(x,y,z);vec3 d=p-c-.15-.7*vec3(hh(c),hh(c+7.1),hh(c+13.7));float q=dot(d,d);if(q<r.w)r=vec4(d,q);}return r;}
void main(){float a=T-iP.w,L=iV.w;k=a/L;sd=iS.y;if(a<0.||a>L){gl_Position=vec4(3.,3.,3.,1.);return;}vec3 o=iP.xyz+iV.xyz*(1.-exp(-dr*a))/dr+vec3(0.,up*a*a*.5,0.);float s=iS.x*(1.-pow(1.-min(1.,k*1.6),4.))*(1.+k*.35);vec3 n=normalize(position);float b=1.-min(1.,wl(n*1.55+sd*40.+a*.18).w*1.15);vP=n;vb=a;vec3 w=bend((modelMatrix*vec4(o+n*s*(.72+.42*b),1.)).xyz);vW=w;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader: `uniform vec3 c0,c1,c2,sm,uKey,uKC,uL[3],uLC[3];uniform float hs,uDim;uniform vec4 uB;varying vec3 vN,vW,vP;varying float k,sd,vb;${NOISE}
vec4 wl(vec3 p){vec3 i=floor(p);vec4 r=vec4(0.,0.,0.,9.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 c=i+vec3(x,y,z);vec3 d=p-c-.15-.7*vec3(hh(c),hh(c+7.1),hh(c+13.7));float q=dot(d,d);if(q<r.w)r=vec4(d,q);}return r;}
void main(){vec3 q=normalize(vP);vec4 wc=wl(q*1.55+sd*40.+vb*.18);float b0=1.-min(1.,wc.w*1.15);vec3 N=normalize(q*.5+wc.xyz*1.15);float n=fb(vP*2.6+sd*30.+vec3(0.,-k*1.4,0.));if(k>.42&&n<(k-.42)*1.35)discard;vec3 V=normalize(cameraPosition-vW);
float h=(1.2-k*2.05*hs)+(n-.5)*1.0+(b0-.6)*.5+dot(N,V)*.22-.1;float l=dot(N,uKey)*.5+.5;vec3 smk=sm*(l>.62?1.9:l>.36?1.15:.65);for(int i=0;i<3;i++){vec3 d=uL[i]-vW;float r=length(d)/uB.w;d/=uB.w;smk+=sm*uLC[i]*smoothstep(.1,.16,dot(N,d/r))*.9/(1.+r*r*.09);}
smk*=mix(.62,1.,smoothstep(.22,.3,b0));vec3 c=h>1.05?c2*2.4:h>.80?mix(c1,c2,.55)*1.7:h>.52?c1*1.45:h>.25?c0*1.25:smk;gl_FragColor=vec4(c,1.);}` });
export { PRE };
