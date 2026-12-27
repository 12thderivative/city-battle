// 화면 효과: 연기·화염 입자(CPU), 유리·불꽃 파편(GPU 탄도)
import * as THREE from 'three';
import { PV, PF } from './shaders.js';
const rnd = Math.random, G = 9.81;

function noiseTex() { // 이어붙는 fbm 256²
  const S = 256, out = new Uint8Array(S * S * 4);
  for (let ch = 0; ch < 3; ch++) {
    const acc = new Float32Array(S * S); let amp = 1, tot = 0;
    for (let f = 4; f <= 64; f *= 2) {
      const g = new Float32Array(f * f).map(() => rnd());
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S * f, v = y / S * f, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const i1 = (i + 1) % f, j1 = (j + 1) % f, q = g[i + j * f] * (1 - a) * (1 - b) + g[i1 + j * f] * a * (1 - b) + g[i + j1 * f] * (1 - a) * b + g[i1 + j1 * f] * a * b;
        acc[x + y * S] += (ch ? q : 1 - Math.abs(q * 2 - 1)) * amp;
      }
      tot += amp; amp *= .55;
    }
    for (let i = 0; i < S * S; i++) out[i * 4 + ch] = Math.min(255, acc[i] / tot * 255 * (ch ? 1 : 1.05));
  }
  for (let i = 0; i < S * S; i++) out[i * 4 + 3] = 255;
  const t = new THREE.DataTexture(out, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export class Smoke {
  constructor(max, world) {
    this.max = max; this.w = world; const f = () => new Float32Array(max);
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'age', 'life', 's0', 's1', 'T', 'cool', 'a', 'r', 'g', 'b', 'rot', 'vr', 'sd', 'buo', 'drag']) this[k] = f();
    this.own = new Int16Array(max).fill(-1); this.alive = new Uint8Array(max); this.free = []; for (let i = max - 1; i >= 0; i--) this.free.push(i);
    const g = this.geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.P = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.C = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.X = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const [n, a] of [['iP', this.P], ['iC', this.C], ['iX', this.X]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    this.u = { tN: { value: noiseTex() }, tD: { value: null }, res: { value: new THREE.Vector2() }, sunV: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, amb: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, fogD: { value: .001 }, near: { value: 1 }, far: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: PF, uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false; this.vort = []; this.key = new Float32Array(max); this.idx = new Int32Array(max); this.bk = new Int32Array(1025);
  }
  // o: 위치, 속도, 크기, 수명, 온도, 색
  add(x, y, z, vx, vy, vz, s0, s1, life, T, cool, a, r, g, b, buo, drag, own = -1) {
    if (!this.free.length) return -1; const i = this.free.pop(); this.alive[i] = 1;
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.s0[i] = s0; this.s1[i] = s1; this.life[i] = life; this.age[i] = 0; this.T[i] = T; this.cool[i] = cool; this.a[i] = a; this.r[i] = r; this.g[i] = g; this.b[i] = b; this.buo[i] = buo; this.drag[i] = drag; this.own[i] = own; this.rot[i] = rnd() * 6.3; this.vr[i] = (rnd() - .5) * .5; this.sd[i] = rnd(); return i;
  }
  dust(x, y, z, v, s, life, a = .5, tone = 1) { const c = (.52 + rnd() * .1) * tone; return this.add(x, y, z, (rnd() - .5) * v, rnd() * v * .4, (rnd() - .5) * v, s * .45, s * (1.3 + rnd() * .7), life * (.7 + rnd() * .6), 0, 1, a, c, c * .94, c * .85, .15, 1.1); }
  get load() { return 1 - this.free.length / this.max; }
  step(dt) {
    const w = this.w, wind = 1.6;
    for (const v of this.vort) { v.t += dt; v.y += v.up * dt; v.up *= Math.exp(-dt * v.dec); v.R += v.gr * dt; v.gr *= Math.exp(-dt * .25); v.on = v.t < v.dur; }
    for (let i = 0; i < this.max; i++) {
      if (!this.alive[i]) continue; const a = this.age[i] += dt; if (a > this.life[i]) { this.alive[i] = 0; this.free.push(i); continue; }
      this.T[i] *= Math.exp(-dt * this.cool[i]); const k = Math.exp(-dt * this.drag[i]);
      this.vx[i] = wind + (this.vx[i] - wind) * k; this.vz[i] = .6 + (this.vz[i] - .6) * k; this.vy[i] = this.vy[i] * k + (this.buo[i] * (1 - a / this.life[i]) + this.T[i] * 9) * dt;
      let vx = this.vx[i], vy = this.vy[i], vz = this.vz[i];
      const o = this.own[i]; if (o >= 0 && this.vort[o] && this.vort[o].on) { // 버섯구름 와류 고리
        const v = this.vort[o], dx = this.x[i] - v.x, dz = this.z[i] - v.z, r = Math.hypot(dx, dz) + .01, dy = this.y[i] - v.y, cr = r - v.R, d2 = cr * cr + dy * dy, c = v.R * .55, s = v.s * c / (d2 / c + c) * (1 - v.t / v.dur);
        const l = Math.sqrt(d2) + .1; vx += dx / r * (dy / l) * s; vz += dz / r * (dy / l) * s; vy += -cr / l * s + v.up * Math.exp(-d2 / (v.R * v.R * 5)) * .9;
        if (dy < -v.R * .8 && r < v.R * 2.5) { vx -= dx * .25; vz -= dz * .25; vy += v.up * .55 * Math.max(0, 1 - r / (v.R * 2.5)); }
      }
      const nx = this.x[i] + vx * dt, ny = this.y[i] + vy * dt, nz = this.z[i] + vz * dt, inn = w.atPos(this.x[i], this.y[i], this.z[i]);
      if (inn || !w.atPos(nx, this.y[i], nz)) { this.x[i] = nx; this.z[i] = nz; } else { if (w.atPos(nx, this.y[i], this.z[i])) this.vx[i] *= -.1; else this.x[i] = nx; if (w.atPos(this.x[i], this.y[i], nz)) this.vz[i] *= -.1; else this.z[i] = nz; }
      const gy = w.ground(this.x[i], this.z[i]) + .8; if (ny < gy) { this.y[i] = gy; if (vy < 0) { const f = -this.vy[i] * .5, h = Math.hypot(vx, vz) + .1; this.vx[i] += vx / h * f; this.vz[i] += vz / h * f; this.vy[i] = 0; } } else this.y[i] = ny;
      this.rot[i] += this.vr[i] * dt;
    }
  }
  sync(cam) { // 뒤→앞 버킷 정렬
    const e = cam.matrixWorldInverse.elements, a = e[2], b = e[6], c = e[10], d = e[14]; let n = 0, mx = 1; const { key, idx, bk } = this;
    for (let i = 0; i < this.max; i++) if (this.alive[i]) { const z = -(a * this.x[i] + b * this.y[i] + c * this.z[i] + d); key[i] = z; if (z > mx) mx = z; }
    bk.fill(0); const q = i => { const z = key[i]; return z < 0 ? 1023 : 1023 - Math.min(1023, z / mx * 1023 | 0); };
    for (let i = 0; i < this.max; i++) if (this.alive[i]) bk[q(i) + 1]++; for (let k = 0; k < 1024; k++) bk[k + 1] += bk[k];
    for (let i = 0; i < this.max; i++) if (this.alive[i]) { idx[bk[q(i)]++] = i; n++; }
    const P = this.P.array, C = this.C.array, X = this.X.array;
    for (let k = 0; k < n; k++) {
      const i = idx[k], j = k * 4, t = this.age[i] / this.life[i], gr = 1 - Math.pow(1 - t, 2.6);
      P[j] = this.x[i]; P[j + 1] = this.y[i]; P[j + 2] = this.z[i]; P[j + 3] = this.s0[i] + (this.s1[i] - this.s0[i]) * gr;
      const fin = Math.min(1, this.age[i] * 14 + .25), fo = t < .35 ? 1 : Math.pow(1 - (t - .35) / .65, 1.4);
      C[j] = this.r[i]; C[j + 1] = this.g[i]; C[j + 2] = this.b[i]; C[j + 3] = this.a[i] * fin * fo; X[j] = this.age[i]; X[j + 1] = this.rot[i]; X[j + 2] = this.sd[i]; X[j + 3] = this.T[i];
    }
    for (const at of [this.P, this.C, this.X]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = n > 0; } this.geo.instanceCount = n; this.n = n;
  }
  clear() { this.free.length = 0; for (let i = this.max - 1; i >= 0; i--) { this.alive[i] = 0; this.free.push(i); } this.vort.length = 0; }
}

// 유리·불꽃·잔조각: 발사 순간만 기록하고 궤적은 정점 셰이더가 푼다
export class Shards {
  constructor(max, world, U) {
    this.max = max; this.w = world; this.n = 0; this.lo = 1e9; this.hi = -1; this.time = { value: 0 };
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.4, 0, .55, -.25, 0, .1, .6, 0], 3));
    const A = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.p = A('p0'); this.v = A('v0'); this.k = A('k0'); g.instanceCount = max;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, t: this.time }, vertexShader: `attribute vec4 p0,v0,k0;uniform float t;varying vec3 n;varying float k,ag,sd;
mat3 rot(vec3 a,float s){float c=cos(s),o=1.-c;s=sin(s);return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.x*a.z-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.x*a.z+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}
void main(){float a=t-p0.w;float life=k0.z;ag=a;k=k0.y;sd=k0.w;if(a<0.||a>life||p0.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
float b=min(a,v0.w);vec3 p=p0.xyz+v0.xyz*b-vec3(0.,4.905*b*b,0.);float s=k0.x*smoothstep(life,life*.75,a);
vec3 q=position*s;if(k>.5&&k<1.5){vec3 vel=v0.xyz-vec3(0.,9.81*b,0.);vec3 dir=normalize(vel);vec3 sd3=normalize(cross(dir,p-cameraPosition));q=(sd3*position.x*.35+dir*position.y*min(8.,1.+length(vel)*.18))*s;n=vec3(0,1,0);}
else{bool land=a>=v0.w;mat3 R=rot(normalize(vec3(sin(sd*40.),cos(sd*70.),sin(sd*90.)+.2)),land?sd*6.:sd*6.+b*(8.+sd*14.));n=R*vec3(0,0,1);q=R*q;if(land){q.y*=.12;p.y+=.05;n=normalize(vec3(n.x*.3,1.,n.z*.3));}}
gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);}`, fragmentShader: `varying vec3 n;varying float k,ag,sd;uniform vec3 uSunDir,uSunCol,uSkyTop,uSkyHor;
void main(){float l=abs(dot(n,uSunDir));vec3 c;if(k<.5){c=mix(uSkyTop,uSkyHor,.6)*.4+uSunCol*pow(l,24.)*2.2;}else if(k<1.5){c=vec3(9.,3.4,.8)*exp(-ag*(.7+sd));}else if(k<2.5){c=vec3(.42,.39,.35)*(uSunCol*l*.3+uSkyHor*.35)*(.6+sd*.6);}else c=vec3(.20,.14,.09)*(uSunCol*l*.3+uSkyHor*.35);gl_FragColor=vec4(c,1.);}` }));
    this.mesh.frustumCulled = false;
  }
  // kind: 0 유리 1 불꽃 2 콘크리트 알갱이 3 흙
  add(x, y, z, vx, vy, vz, size, kind, life) {
    const i = this.n, j = i * 4; this.n = (i + 1) % this.max;
    const T = (vy + Math.sqrt(vy * vy + 2 * G * Math.max(.1, y - this.w.ground(x, z)))) / G, gy = this.w.ground(x + vx * T, z + vz * T);
    let tl = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * Math.max(.1, y - gy)))) / G;
    for (let q = 1; q <= 7; q++) { const s = tl * q / 7; if (this.w.atPos(x + vx * s, y + vy * s - 4.905 * s * s, z + vz * s) && !this.w.atPos(x, y, z)) { tl = tl * (q - .6) / 7; life = Math.min(life, tl + .1); break; } }
    this.p.array.set([x, y, z, this.time.value + 1e-4], j); this.v.array.set([vx, vy, vz, tl], j); this.k.array.set([size, kind, life, rnd()], j);
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
  }
  sync() { if (this.hi < 0) return; for (const a of [this.p, this.v, this.k]) { a.clearUpdateRanges(); a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true; } this.lo = 1e9; this.hi = -1; }
  clear() { this.k.array.fill(0); this.p.array.fill(0); this.lo = 0; this.hi = this.max - 1; }
}
