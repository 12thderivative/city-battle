// 물리: 강체 파편, 건물 하중·붕괴, 폭풍파
import * as THREE from 'three';
import { CS, CH, NX, NZ, NY, ORG, GN, GS, DX, DY, DZ, OPP, PITCH, STREET } from './world.js';
import { cellMaterial } from './shaders.js';
const G = 9.81, rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);

function rockGeo(seed, det) { // 각진 콘크리트 덩어리
  const g = (det ? new THREE.IcosahedronGeometry(.62, 1) : new THREE.BoxGeometry(1, 1, 1, 2, 2, 2).toNonIndexed()), p = g.attributes.position;
  const h = (x, y, z) => { const s = Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + seed) * 43758.5; return s - Math.floor(s) - .5; };
  for (let i = 0; i < p.count; i++) { const x = Math.round(p.getX(i) * 100) / 100, y = Math.round(p.getY(i) * 100) / 100, z = Math.round(p.getZ(i) * 100) / 100; p.setXYZ(i, x + h(x, y, z) * .32, y + h(y, z, x) * .32, z + h(z, x, y) * .32); }
  g.computeVertexNormals(); return g;
}
function merge(parts) { // [geo, color, x,y,z, rx]
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [g0, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); g.computeVertexNormals(); c.set(hex); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return o;
}
const B = (x, y, z) => new THREE.BoxGeometry(x, y, z), Cy = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
function carGeo() {
  const cab = B(1.6, .62, 2.2), p = cab.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * .8); p.setZ(i, p.getZ(i) * .72 - .08); }
  const body = B(1.82, .62, 4.4, 1, 1, 2), q = body.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) { q.setZ(i, q.getZ(i) * .95); q.setX(i, q.getX(i) * .95); }
  const w = []; for (const x of [-.82, .82]) for (const z of [-1.38, 1.38]) w.push([Cy(.33, .33, .24, 10), 0x0b0b0b, x, -.38, z, 0, 0, Math.PI / 2], [Cy(.18, .18, .26, 8), 0x777777, x, -.38, z, 0, 0, Math.PI / 2]);
  return merge([[body, 0xffffff, 0, -.08, 0], [cab, 0x0d1114, 0, .5, -.15], [B(1.3, .04, 1.45), 0xffffff, 0, .82, -.2], [B(1.5, .16, .06), 0xfff4d8, 0, .02, 2.17], [B(1.5, .14, .06), 0x7a0a06, 0, .05, -2.17], [B(1.84, .14, 4.44), 0x141414, 0, -.36, 0], ...w]);
}
function treeGeo() {
  const P = [[Cy(.12, .24, 3.4, 6), 0x4a3a2b, 0, -1.7, 0]], cs = [0x5d7d34, 0x6d8c3e, 0x4b6a2b, 0x7c9a48];
  for (let i = 0; i < 26; i++) { const a = i * 2.4, k = i / 26, y = -.7 + k * 3.7, r = 1.75 * Math.sqrt(Math.max(.05, 1 - ((k - .4) / .66) ** 2)), g = rockGeo(i * 3.1, 1), s = .95 + (i % 4) * .16; g.scale(s, s * .8, s); P.push([g, cs[(i * 7) % 4], Math.cos(a) * r, y, Math.sin(a) * r]); } return merge(P);
}
const lampGeo = () => merge([[Cy(.07, .12, 7.6, 7), 0x3a3f42, 0, 0, 0], [B(.09, .09, 2.1), 0x3a3f42, 0, 3.75, .95], [B(.32, .1, .7), 0xfff1cf, 0, 3.7, 1.9], [Cy(.22, .26, .5, 8), 0x303436, 0, -3.55, 0]]);
function rebarGeo() { const P = []; for (let i = 0; i < 7; i++) P.push([Cy(.022, .022, 1.5 + (i % 3) * .4, 3), 0x5a3420, (i - 3) * .42, (i % 2) * .5 - .25, 0, Math.PI / 2 + Math.sin(i * 5) * .45, Math.sin(i * 9) * .5]); return merge(P); }
function panelGeo() { return merge([[B(1, .24, .5), 0xffffff, 0, -.38, 0], [B(1, .2, .5), 0xffffff, 0, .4, 0], [B(.16, .5, .5), 0xffffff, -.42, .05, 0], [B(.14, .5, .5), 0xe8e8e8, .43, .05, 0], [B(.05, .5, .3), 0x222222, .05, .05, 0]]); }
function beamGeo() { return merge([[B(1, .82, 1), 0xffffff], [B(.12, 1.25, .12), 0x5a3420, .3, 0, .3], [B(.12, 1.2, .12), 0x5a3420, -.3, .05, -.25], [B(.12, 1.18, .12), 0x5a3420, -.25, -.04, .3]]); }

//          종류: 형상, 최대 수
export const T = { ROCK: 0, ROCK2: 1, SLAB: 2, BEAM: 3, PANEL: 4, BOX: 5, CAR: 6, TREE: 7, LAMP: 8, REBAR: 9 };
const CAPS = [1500, 1300, 1100, 650, 800, 2400, 330, 330, 240, 900];

export class Sim {
  constructor(scene, world, smoke, shards, hooks) {
    this.scene = scene; this.w = world; this.sm = smoke; this.sh = shards; this.hk = hooks; this.t = 0;
    const N = 34000, geo = B(CS, CH, CS); this.cellMat = cellMaterial();
    const mk = cap => { const g = geo.clone(), m = new THREE.InstancedMesh(g, this.cellMat, cap); m.A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); m.Bt = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); g.setAttribute('aA', m.A); g.setAttribute('aB', m.Bt); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
    this.stat = mk(24000); this.mov = mk(7000);
    const geos = [rockGeo(1), rockGeo(5, 1), rockGeo(9), beamGeo(), panelGeo(), B(1, 1, 1), carGeo(), treeGeo(), lampGeo(), rebarGeo()];
    this.off = []; let o = 0; for (const c of CAPS) { this.off.push(o); o += c; } const M = this.M = o;
    this.meshes = geos.map((g, i) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: i === 6 ? .35 : .95, metalness: i === 6 ? .25 : 0, vertexColors: !!g.attributes.color }), CAPS[i]); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAPS[i] * 3).fill(1), 3); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; });
    const f = () => new Float32Array(M); for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'wx', 'wy', 'wz', 'qx', 'qy', 'qz', 'hx', 'hy', 'hz', 'vol', 'still', 'trail', 'fuse']) this[k] = f(); this.qw = f().fill(1);
    this.bs = new Uint8Array(M); // 0 빈칸 1 활성 2 정지 3 셀에 부착
    this.bt = new Uint8Array(M); CAPS.forEach((c, i) => this.bt.fill(i, this.off[i], this.off[i] + c)); this.cur = CAPS.map(() => 0);
    this.reset();
  }
  reset() {
    const w = this.w; this.slot = new Int32Array(w.N).fill(-1); this.stat.count = 0; this.stat.ids = []; this.mov.count = 0; this.bs.fill(0); this.att = new Map(); this.clusters = []; this.blasts = []; this.fires = []; this.lights = []; this.guards = []; this.slide = null; this.jobs = [];
    this.active = 0; this.deadB = 0; this.dirty = new Set(); this.evalT = 0; this.shake = 0; this.flash = 0; this.rumble = 0; this.settled = false; this.dtyp = new Uint8Array(10).fill(1);
    for (const m of this.meshes) { m.instanceMatrix.array.fill(0); m.count = 0; }
    for (let i = 0; i < w.N; i++) this.sync(i); this.furnish();
  }
  sync(i) { // 셀의 화면 표시 갱신
    const w = this.w, m = this.stat; let s = this.slot[i]; const show = w.st[i] === 1 && w.exposed(i);
    if (!show) { if (s >= 0) { const l = --m.count, j = m.ids[l]; if (l !== s) { m.instanceMatrix.array.copyWithin(s * 16, l * 16, l * 16 + 16); m.A.array.copyWithin(s * 4, l * 4, l * 4 + 4); m.Bt.array.copyWithin(s * 4, l * 4, l * 4 + 4); m.ids[s] = j; this.slot[j] = s; } this.slot[i] = -1; m.dirty = true; } return; }
    if (s < 0) { if (m.count >= 24000) return; s = this.slot[i] = m.count++; m.ids[s] = i; M4.makeTranslation(w.px(i), w.py(i), w.pz(i)); M4.toArray(m.instanceMatrix.array, s * 16); }
    this.attrs(m, s, i); m.dirty = true;
  }
  attrs(m, s, i) { const w = this.w, b = w.b[w.cb[i]]; m.A.array.set([b.style + b.tone * .98, w.seed[i], w.dmg[i], w.soot[i]], s * 4); m.Bt.array.set([w.brk[i], w.ext[i], w.cy[i], 0], s * 4); }

  // ── 강체 ──
  body(t, x, y, z, hx, hy, hz, color, state = 1) {
    const o = this.off[t], cap = CAPS[t]; let i = -1; const m = this.meshes[t];
    if (m.count < cap) i = o + m.count++; else { for (let k = 0; k < 60; k++) { const q = o + this.cur[t]; this.cur[t] = (this.cur[t] + 1) % cap; if (this.bs[q] === 0) { i = q; break; } if (this.bs[q] === 2 && t !== T.CAR && t !== T.TREE && t !== T.LAMP) { i = q; break; } } if (i < 0) return -1; }
    this.bs[i] = state; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.hx[i] = hx; this.hy[i] = hy; this.hz[i] = hz; this.vx[i] = this.vy[i] = this.vz[i] = this.wx[i] = this.wy[i] = this.wz[i] = this.still[i] = this.trail[i] = this.fuse[i] = 0; this.vol[i] = 0; this.qx[i] = this.qy[i] = this.qz[i] = 0; this.qw[i] = 1;
    m.instanceColor.array.set(color, (i - o) * 3); m.cd = true; this.put(i); return i;
  }
  yaw(i, a) { this.qy[i] = Math.sin(a / 2); this.qw[i] = Math.cos(a / 2); this.put(i); }
  randQ(i) { Q.set(rnd() - .5, rnd() - .5, rnd() - .5, rnd() - .5).normalize(); this.qx[i] = Q.x; this.qy[i] = Q.y; this.qz[i] = Q.z; this.qw[i] = Q.w; }
  put(i) {
    const t = this.bt[i], m = this.meshes[t], a = m.instanceMatrix.array, o = (i - this.off[t]) * 16; m.dirty = true;
    let sx = 1, sy = 1, sz = 1; if (t < 6) { sx = this.hx[i] * 2; sy = this.hy[i] * 2; sz = this.hz[i] * 2; }
    const x = this.qx[i], y = this.qy[i], z = this.qz[i], w = this.qw[i];
    a[o] = (1 - 2 * (y * y + z * z)) * sx; a[o + 1] = 2 * (x * y + z * w) * sx; a[o + 2] = 2 * (x * z - y * w) * sx; a[o + 3] = 0; a[o + 4] = 2 * (x * y - z * w) * sy; a[o + 5] = (1 - 2 * (x * x + z * z)) * sy; a[o + 6] = 2 * (y * z + x * w) * sy; a[o + 7] = 0; a[o + 8] = 2 * (x * z + y * w) * sz; a[o + 9] = 2 * (y * z - x * w) * sz; a[o + 10] = (1 - 2 * (x * x + y * y)) * sz; a[o + 11] = 0; a[o + 12] = this.x[i]; a[o + 13] = this.y[i]; a[o + 14] = this.z[i]; a[o + 15] = 1;
  }
  attach(cell, i) { if (i < 0) return; this.bs[i] = 3; let l = this.att.get(cell); if (!l) this.att.set(cell, l = []); l.push(i); }
  release(cell, vx, vy, vz, j = 1) { const l = this.att.get(cell); if (!l) return; this.att.delete(cell); for (const i of l) if (this.bs[i] === 3) { this.bs[i] = 1; this.vx[i] = vx + rr(-2, 2) * j; this.vy[i] = vy + rr(0, 2) * j; this.vz[i] = vz + rr(-2, 2) * j; this.wx[i] = rr(-3, 3) * j; this.wz[i] = rr(-3, 3) * j; this.still[i] = 0; } }

  furnish() { // 옥상 설비, 난간, 자동차, 가로수, 가로등
    const w = this.w, R = w.R, g = (a) => [a, a * .98, a * .95];
    for (const b of w.b) {
      const top = b.cells.filter(c => w.ext[c] & 4), tone = b.style === 2 ? [.40, .24, .18] : g(.42 + b.tone * .15);
      for (const c of top) {
        const x = w.px(c), y = (w.cy[c] + 1) * CH, z = w.pz(c);
        for (const f of [0, 1, 4, 5]) if ((w.ext[c] >> f & 1) && !w.nb(c, f)) this.attach(c, this.body(T.BOX, x + DX[f] * 1.86, y + .42, z + DZ[f] * 1.86, DX[f] ? .14 : 2, .42, DZ[f] ? .14 : 2, tone));
        if (w.cy[c] < 3) continue; const q = R();
        if (q < .16) { const h = rr(.5, 1.1); this.attach(c, this.body(T.BOX, x + rr(-.7, .7), y + h, z + rr(-.7, .7), rr(.6, 1.3), h, rr(.6, 1.2), g(.55 + rnd() * .15))); }
        else if (q < .22) this.attach(c, this.body(T.BOX, x, y + 1.5, z, 1.7, 1.5, 1.6, g(.45)));
        else if (q < .30) { this.attach(c, this.body(T.BOX, x, y + .35, z, 1.9, .16, .16, g(.6))); }
      }
      if (b.h > 23 && top.length) { const c = top.reduce((a, c) => w.cy[c] > w.cy[a] ? c : a); for (let k = 0; k < 3; k++) this.attach(c, this.body(T.BOX, w.px(c), (w.cy[c] + 1) * CH + 3 + k * 5.5, w.pz(c), .28 - k * .08, 3, .28 - k * .08, k % 2 ? [.7, .7, .7] : [.6, .1, .08])); }
    }
    const cc = [[.75, .75, .74], [.05, .05, .055], [.32, .33, .35], [.45, .05, .04], [.05, .12, .28], [.85, .84, .80], [.75, .45, .04], [.10, .16, .13], [.5, .5, .52]];
    for (let r = 0; r <= 5; r++) for (let bk = 0; bk < 5; bk++) for (const ax of [0, 1]) {
      const base = ORG + r * PITCH * CS, s0 = ORG + (bk * PITCH + STREET) * CS;
      const P = (a, s) => ax ? [s0 + s, base + a] : [base + a, s0 + s];
      for (const side of [0, 1]) for (let k = 0; k < 8; k++) { if (R() > .48) continue; const [x, z] = P(side ? 18.7 : 1.3, 8.8 + k * 5.5), i = this.body(T.CAR, x, .73, z, .92, .73, 2.2, cc[Math.floor(R() * cc.length)], 2); if (i >= 0) this.yaw(i, (ax ? Math.PI / 2 : 0) + (side ? 0 : Math.PI) + rr(-.03, .03)); }
      for (let k = 0; k < 2; k++) if (R() < .45) { const ln = Math.floor(R() * 4), [x, z] = P([4.4, 8, 12, 15.6][ln], rr(8, 48)), i = this.body(T.CAR, x, .73, z, .92, .73, 2.2, cc[Math.floor(R() * cc.length)], 2); if (i >= 0) this.yaw(i, (ax ? Math.PI / 2 : 0) + (ln < 2 ? Math.PI : 0)); }
      for (const side of [0, 1]) { if ((r === 0 && !side) || (r === 5 && side)) continue; for (let k = 0; k < 3; k++) { const [x, z] = P(side ? 21 : -1, 8 + k * 19), i = this.body(T.LAMP, x, 3.8, z, .16, 3.8, 1, [1, 1, 1], 2); if (i >= 0) this.yaw(i, (ax ? 0 : -Math.PI / 2) + (side ? Math.PI : 0)); }
        for (let k = 0; k < 4; k++) if (R() < .6) { const s = rr(.75, 1.05), [x, z] = P(side ? 21.6 : -1.6, 13 + k * 11.5), i = this.body(T.TREE, x, 3.35, z, 1.6, 3.35, 1.7, [s, s, s * .9], 2); if (i >= 0) this.yaw(i, R() * 6); } }
    }
    for (let n = 0; n < 25; n++) if (w.parks[n]) { const x0 = ORG + ((n % 5) * PITCH + STREET) * CS, z0 = ORG + (Math.floor(n / 5) * PITCH + STREET) * CS; for (let k = 0; k < 34; k++) { const a = rr(6, 50), b = rr(6, 50); if (Math.abs(Math.abs(a - 28) - Math.abs(b - 28)) < 3 || Math.abs(Math.hypot(a - 28, b - 28) - 11) < 3 || Math.hypot(a - 28, b - 28) < 8) continue; const s = rr(.7, 1.1), i = this.body(T.TREE, x0 + a, 3.35, z0 + b, 1.6, 3.35, 1.7, [s, s, s * .85], 2); if (i >= 0) this.yaw(i, rnd() * 6); } }
    this.dyn0 = this.meshes.map(m => m.count);
  }

  // ── 셀 파괴 ──
  detachNb(i) { const w = this.w; for (let f = 0; f < 6; f++) { const j = w.nb(i, f); if (!j) continue; const n = j - 1; if (w.cb[n] === w.cb[i]) w.brk[n] |= 1 << OPP[f]; this.sync(n); } }
  color(b) { const t = b.tone, k = rnd(); if (k < .45) { const g = rr(.24, .44); return [g, g * .97, g * .92]; } return b.style === 2 ? [rr(.32, .46), .17, .12] : b.style === 0 ? [.16 + t * .15, .18 + t * .15, .20 + t * .14] : b.style === 4 ? [.55, .48, .38] : [rr(.34, .5), .42, .37]; }
  debris(x, y, z, vx, vy, vz, b, amt, spread) { // 셀 하나 → 슬래브·기둥·외벽·덩어리
    const n = this.active > 4600 ? .16 : this.active > 3400 ? .3 : this.active > 2300 ? .55 : 1, P = (t, hx, hy, hz, vol, px, py, pz) => {
      const i = this.body(t, x + px, y + py, z + pz, hx, hy, hz, this.color(b)); if (i < 0) { this.w.deposit(x + rr(-4, 4), z + rr(-4, 4), vol * .5); return; }
      const m = rr(.55, 1.25); this.vx[i] = vx * m + rr(-spread, spread); this.vy[i] = vy * m + rr(-spread * .4, spread); this.vz[i] = vz * m + rr(-spread, spread); const s = Math.min(9, 1.5 + spread * .5 + Math.hypot(vx, vy, vz) * .15); this.wx[i] = rr(-s, s); this.wy[i] = rr(-s, s); this.wz[i] = rr(-s, s); this.randQ(i); this.vol[i] = vol * 1.5 / n; return i;
    };
    const q = amt * n;
    if (rnd() < q) P(T.SLAB, rr(.7, 1.7), rr(.1, .17), rr(.6, 1.5), 1.5, rr(-1, 1), -1.4, rr(-1, 1));
    if (rnd() < q * .7) P(T.SLAB, rr(.5, 1.2), rr(.1, .16), rr(.4, 1.1), 1, rr(-1, 1), -1.2, rr(-1, 1));
    if (rnd() < q * .5) P(T.BEAM, rr(.2, .3), rr(.8, 1.7), rr(.2, .3), .8, rr(-1.6, 1.6), 0, rr(-1.6, 1.6));
    if (rnd() < q * .7) P(T.PANEL, rr(.7, 1.6), rr(.7, 1.4), .2, 1, rr(-1.5, 1.5), 0, rr(-1.5, 1.5));
    for (let k = 0; k < 3; k++) if (rnd() < q * .8) { const s = rr(.18, .62) * (rnd() < .15 ? 1.6 : 1); P(rnd() < .5 ? T.ROCK : T.ROCK2, s * rr(.7, 1.3), s * rr(.5, 1), s * rr(.7, 1.3), .7, rr(-1.7, 1.7), rr(-1.5, 1.5), rr(-1.7, 1.7)); }
  }
  kill(i, vx = 0, vy = 0, vz = 0, spread = 2.5, amt = 1) {
    const w = this.w; if (w.st[i] !== 1) return; if (this.guards?.length && this.guarded(w.px(i), w.py(i), w.pz(i))) return; const x = w.px(i), y = w.py(i), z = w.pz(i), b = w.b[w.cb[i]];
    w.st[i] = 0; w.grid[w.gi(w.cx[i], w.cy[i], w.cz[i])] = 0; w.lost++; this.sync(i); this.release(i, vx * .7, vy * .7 + 1, vz * .7); this.detachNb(i); this.dirty.add(b); this.settled = false;
    const sp = Math.hypot(vx, vy, vz); this.debris(x, y, z, vx, vy, vz, b, amt, spread);
    for (let f = 0; f < 6; f++) { const j = w.nb(i, f); if (!j) continue; const n = j - 1; w.dmg[n] = Math.min(1, w.dmg[n] + rr(.08, .3)); this.sync(n); if (f !== 2 && f !== 3 && rnd() < .3 && w.cb[n] === w.cb[i]) { const k = this.body(T.REBAR, w.px(n) - DX[f] * 2.3, w.py(n) + rr(-1.7, 1.2), w.pz(n) - DZ[f] * 2.3, .9, .3, .9, [1, 1, 1], 3); if (k >= 0) { this.yaw(k, DX[f] ? Math.PI / 2 : 0); this.attach(n, k); } } }
    const L = this.sm.load; if (rnd() < (L > .7 ? .12 : L > .4 ? .3 : .6)) { const p = this.sm.dust(x, y, z, 5, rr(5, 9), rr(7, 14), .42); if (p >= 0) { this.sm.vx[p] += vx * .5; this.sm.vy[p] += vy * .3; this.sm.vz[p] += vz * .5; } }
    for (let k = 0; k < 5; k++) this.sh.add(x + rr(-2, 2), y + rr(-1.5, 1.5), z + rr(-2, 2), vx * rr(.4, 1.6) + rr(-6, 6), vy * rr(.4, 1.5) + rr(-2, 7), vz * rr(.4, 1.6) + rr(-6, 6), rr(.08, .3), 2, rr(9, 16));
    this.rumble = Math.min(1, this.rumble + .012 + sp * .0002);
  }
  glass(i, vx, vz, n) { const w = this.w; for (let f = 0; f < 6; f++) if (f !== 2 && f !== 3 && (w.ext[i] >> f & 1) && !w.nb(i, f)) for (let k = 0; k < n; k++) this.sh.add(w.px(i) + DX[f] * 2.1 + (DX[f] ? 0 : rr(-1.9, 1.9)), w.py(i) + rr(-1.2, 1.2), w.pz(i) + DZ[f] * 2.1 + (DZ[f] ? 0 : rr(-1.9, 1.9)), DX[f] * rr(1, 7) + vx * rr(0, .5), rr(-1, 3), DZ[f] * rr(1, 7) + vz * rr(0, .5), rr(.09, .34), 0, rr(12, 22)); }

  // ── 하중 계산: 받쳐줄 것이 없는 부분은 무너진다 ──
  solve(b) {
    const w = this.w, alive = b.cells.filter(c => w.st[c] === 1); if (!alive.length) { this.fell(b); return; }
    const d = new Map(), q = [[], [], [], [], []]; for (const c of alive) if (!w.cy[c]) { d.set(c, 0); q[0].push(c); }
    for (let L = 0; L < 4; L++) for (let k = 0; k < q[L].length; k++) { const c = q[L][k]; if (d.get(c) !== L) continue; for (let f = 0; f < 6; f++) { const j = w.nb(c, f); if (!j || w.cb[j - 1] !== b.id) continue; const n = j - 1, nd = f === 2 ? L : L + 1; if (nd > 3) continue; if (!d.has(n) || d.get(n) > nd) { d.set(n, nd); q[nd].push(n); } } }
    let loose = alive.filter(c => !d.has(c));
    // 층별 응력 = 위쪽 무게 ÷ 남은 기둥, 편심이면 한쪽으로 몰린다
    const n = new Int32Array(NY), sx = new Float64Array(NY), sz = new Float64Array(NY); for (const c of alive) if (d.has(c)) { const y = w.cy[c]; n[y]++; sx[y] += w.cx[c]; sz[y] += w.cz[c]; }
    let ab = 0, ax = 0, az = 0, fail = -1, dir = null; const W = Math.min(b.w, b.d);
    for (let y = NY - 1; y >= 0; y--) { if (ab > 0 && n[y] < b.lv0[y]) { const ex = ax / ab - sx[y] / n[y], ez = az / ab - sz[y] / n[y], e = Math.hypot(ex, ez), u = (ab / Math.max(1, b.ab0[y])) * (b.lv0[y] / n[y]) * (1 + 5 * e / W); if (!n[y] || u > b.sf) { fail = y; dir = [ex, ez, e]; } } ab += n[y]; ax += sx[y]; az += sz[y]; }
    if (fail >= 0) {
      const lv = alive.filter(c => w.cy[c] === fail && d.has(c)).sort((p, r) => (w.cx[r] - w.cx[p]) * dir[0] + (w.cz[r] - w.cz[p]) * dir[1]), cut = dir[2] > .25 ? .55 : 1;
      for (let k = 0; k < lv.length * cut; k++) this.kill(lv[k], 0, -2, 0, 4, .7);
      loose = alive.filter(c => w.st[c] === 1 && (w.cy[c] > fail || !d.has(c)));
    }
    if (loose.length) this.drop(loose, b, dir); if (b.cells.length > 10 && alive.length - loose.length < b.n0 * .45) this.fell(b);
  }
  fell(b) { if (!b.fallen) { b.fallen = true; this.deadB++; } }
  drop(cells, b, dir) {
    const w = this.w, set = new Set(cells);
    while (set.size) {
      const s0 = set.values().next().value, comp = [s0]; set.delete(s0); for (let k = 0; k < comp.length; k++) for (let f = 0; f < 6; f++) { const j = w.nb(comp[k], f); if (j && set.has(j - 1)) { set.delete(j - 1); comp.push(j - 1); } }
      if (this.guards?.length && this.guarded(w.px(s0), w.py(s0), w.pz(s0))) continue; if (comp.length < 4 || this.clusters.length > 45 || this.mov.count + comp.length > 6500) { for (const c of comp) this.kill(c, 0, -1, 0, 1.5); continue; }
      const pos = comp.map(c => [w.px(c), w.py(c), w.pz(c)]);
      for (const c of comp) { w.st[c] = 2; w.grid[w.gi(w.cx[c], w.cy[c], w.cz[c])] = 0; w.lost++; }
      for (const c of comp) { w.dmg[c] = Math.min(1, w.dmg[c] + rr(.05, .5)); this.sync(c); this.release(c, 0, 0, 0, .15); this.detachNb(c); }
      const C = this.cluster(comp, pos, b); if (dir && dir[2] > .1) { const e = 1 / dir[2], s = Math.min(.09, .03 + dir[2] * .03); C.w.set(dir[1] * e * s, 0, -dir[0] * e * s); } else C.w.set(rr(-.02, .02), rr(-.01, .01), rr(-.02, .02));
      if (this.slide) { C.v.add(this.slide.v); C.w.add(this.slide.w); } this.rumble = Math.min(1, this.rumble + comp.length * .001); this.hk.onCollapse?.(C, comp.length);
    }
    this.settled = false;
  }
  cluster(ids, pos, b) {
    const n = ids.length, c = new THREE.Vector3(); for (const p of pos) c.add(V.fromArray(p)); c.multiplyScalar(1 / n);
    const C = { ids, b, p: c, q: new THREE.Quaternion(), v: new THREE.Vector3(), w: new THREE.Vector3(), rest: 0, sleep: false, lo: new Float32Array(n * 3), I: new THREE.Vector3(), t: 0, tilt: 0, sp: 0 };
    pos.forEach((p, i) => { C.lo[i * 3] = p[0] - c.x; C.lo[i * 3 + 1] = p[1] - c.y; C.lo[i * 3 + 2] = p[2] - c.z; }); this.inertia(C); this.clusters.push(C); return C;
  }
  inertia(C) { let a = 0, b = 0, c = 0; const n = C.ids.length, l = C.lo; for (let i = 0; i < n; i++) { const x = l[i * 3] ** 2, y = l[i * 3 + 1] ** 2, z = l[i * 3 + 2] ** 2; a += y + z; b += x + z; c += x + y; } C.I.set(a + n * 3, b + n * 3, c + n * 3); C.m = n; }
  iinv(C, v) { const q = C.q; v.applyQuaternion(Q.copy(q).conjugate()); v.set(v.x / C.I.x, v.y / C.I.y, v.z / C.I.z); return v.applyQuaternion(q); }
  recenter(C) { // 셀이 떨어져 나간 뒤 무게중심 갱신
    const n = C.ids.length, l = C.lo; let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { x += l[i * 3]; y += l[i * 3 + 1]; z += l[i * 3 + 2]; } x /= n; y /= n; z /= n; if (Math.abs(x) + Math.abs(y) + Math.abs(z) < .4) { C.m = n; return; }
    for (let i = 0; i < n; i++) { l[i * 3] -= x; l[i * 3 + 1] -= y; l[i * 3 + 2] -= z; } const r = new THREE.Vector3(x, y, z).applyQuaternion(C.q); C.p.add(r); C.v.add(V.crossVectors(C.w, r)); this.inertia(C);
  }
  take(C, dead) { let k = 0; const l = C.lo; for (let i = 0; i < C.ids.length; i++) if (!dead.has(i)) { C.ids[k] = C.ids[i]; l[k * 3] = l[i * 3]; l[k * 3 + 1] = l[i * 3 + 1]; l[k * 3 + 2] = l[i * 3 + 2]; k++; } C.ids.length = k; }
  crumble(C, i, vx, vy, vz, sp) { // 덩어리에서 셀 하나 부서짐
    const id = C.ids[i]; this.w.st[id] = 0; V2.set(C.lo[i * 3], C.lo[i * 3 + 1], C.lo[i * 3 + 2]).applyQuaternion(C.q).add(C.p); this.debris(V2.x, V2.y, V2.z, vx, vy, vz, C.b, .85, sp);
    if (rnd() < (this.sm.load > .75 ? .15 : this.sm.load > .5 ? .5 : 1)) { const p = this.sm.dust(V2.x, Math.max(2, V2.y), V2.z, 10 + sp, rr(8, 17), rr(11, 26), .62); if (p >= 0) { const a = rnd() * 6.283, q = rr(5, 24); this.sm.vx[p] += vx * .4 + Math.cos(a) * q; this.sm.vz[p] += vz * .4 + Math.sin(a) * q; } }
    for (let k = 0; k < 3; k++) this.sh.add(V2.x + rr(-2, 2), V2.y, V2.z + rr(-2, 2), vx * .4 + rr(-9, 9), rr(1, 10), vz * .4 + rr(-9, 9), rr(.08, .3), rnd() < .4 ? 0 : 2, rr(8, 15)); this.rumble = Math.min(1, this.rumble + .01);
  }
  split(C) { // 충격으로 덩어리가 두 동강
    const n = C.ids.length; let ax = 1, best = 0; for (let a = 0; a < 3; a++) { let mn = 1e9, mx = -1e9; for (let i = 0; i < n; i++) { const v = C.lo[i * 3 + a]; mn = Math.min(mn, v); mx = Math.max(mx, v); } if (mx - mn > best) { best = mx - mn; ax = a; C.cut = rr(mn + (mx - mn) * .35, mn + (mx - mn) * .65); } }
    if (best < 16) return; const A = [], P = [], dead = new Set(); for (let i = 0; i < n; i++) if (C.lo[i * 3 + ax] + rr(-1.5, 1.5) > C.cut) { dead.add(i); A.push(C.ids[i]); P.push(new THREE.Vector3(C.lo[i * 3], C.lo[i * 3 + 1], C.lo[i * 3 + 2])); } if (A.length < 8 || n - A.length < 8) return;
    for (const c of A) this.w.brk[c] |= 1 << rnd() * 6 | 0; const m = new THREE.Vector3(); P.forEach(p => m.add(p)); m.multiplyScalar(1 / P.length);
    const D = { ids: A, b: C.b, p: m.clone().applyQuaternion(C.q).add(C.p), q: C.q.clone(), v: new THREE.Vector3(), w: C.w.clone().multiplyScalar(rr(.7, 1.3)), rest: 0, sleep: false, lo: new Float32Array(A.length * 3), I: new THREE.Vector3(), t: .5, sp: .6 };
    D.v.crossVectors(C.w, D.p.clone().sub(C.p)).add(C.v); P.forEach((p, i) => { p.sub(m); D.lo[i * 3] = p.x; D.lo[i * 3 + 1] = p.y; D.lo[i * 3 + 2] = p.z; }); this.inertia(D); this.clusters.push(D); this.take(C, dead); this.recenter(C); C.sp = .5;
  }
  stepClusters(dt) {
    const w = this.w, r = new THREE.Vector3(), vp = new THREE.Vector3(), n = new THREE.Vector3(), rn = new THREE.Vector3(), J = new THREE.Vector3(); let moving = false;
    for (let ci = this.clusters.length - 1; ci >= 0; ci--) {
      const C = this.clusters[ci]; if (C.sleep) continue; moving = true; C.t += dt; C.sp = Math.max(0, (C.sp || 0) - dt);
      C.v.y -= G * dt; C.v.multiplyScalar(1 - .01 * dt); C.p.addScaledVector(C.v, dt); const wl = C.w.length(); if (wl > 1e-5) { if (wl > 2.2) C.w.multiplyScalar(2.2 / wl); Q.setFromAxisAngle(V.copy(C.w).multiplyScalar(1 / wl), Math.min(wl, 2.2) * dt); C.q.premultiply(Q).normalize(); }
      const N = C.ids.length, l = C.lo, dead = new Set(); let ct = 0, hit = 0, lift = 0;
      for (let i = 0; i < N; i++) {
        r.set(l[i * 3], l[i * 3 + 1], l[i * 3 + 2]).applyQuaternion(C.q); const x = C.p.x + r.x, y = C.p.y + r.y, z = C.p.z + r.z, gh = y < 40 ? w.ground(x, z) : 0; let stat = 0, pen = 0;
        if (y - 1.75 < gh) { n.set(0, 1, 0); pen = gh - y + 1.75; r.y -= 1.7; } else { const c = w.atPos(x, y - 1.78, z); if (c) { stat = c; n.set(0, 1, 0); pen = 0; r.y -= 1.7; if (w.st[c - 1] === 1) { const top = (w.cy[c - 1] + 1) * CH; pen = top - y + 1.75; if (pen > 1.9) { n.set(x - w.px(c - 1), .4, z - w.pz(c - 1)).normalize(); pen = .2; } } } else { const s = w.atPos(x + C.v.x * .05 + Math.sign(C.v.x) * 1.8, y, z + C.v.z * .05 + Math.sign(C.v.z) * 1.8); if (s && C.t > .4) { stat = s; n.set(-C.v.x, 0, -C.v.z).normalize(); if (n.lengthSq() < .5) continue; pen = .1; } else continue; } }
        vp.crossVectors(C.w, r).add(C.v); const vn = vp.dot(n); ct++;
        if (vn < -3.2 - w.str[C.ids[i]] * 5) { // 강한 충돌 → 양쪽 다 부서질 수 있다
          hit++; dead.add(i); this.crumble(C, i, vp.x * .35, Math.max(-6, vp.y * .15), vp.z * .35, Math.min(9, 2 - vn * .22)); if (stat) { w.dmg[stat - 1] = 1; if (rnd() < Math.min(.95, -vn * .05)) this.kill(stat - 1, vp.x * .45, vp.y * .25, vp.z * .45, 4, .8); }
          J.copy(n).multiplyScalar(Math.min(5.5, -vn * .6)); C.v.addScaledVector(J, 1 / N); C.w.add(this.iinv(C, V.crossVectors(r, J)));
        } else if (vn < 0) {
          rn.crossVectors(r, n); const k = 1 / N + this.iinv(C, V.copy(rn)).dot(rn), j = -vn / k; J.copy(n).multiplyScalar(j); vp.addScaledVector(n, -vn); const vt = vp.length(); if (vt > .01) J.addScaledVector(vp, -Math.min(.5 * j, vt / k * .5) / vt); C.v.addScaledVector(J, 1 / N); C.w.add(this.iinv(C, V.crossVectors(r, J)));
          if (stat && rnd() < dt * Math.min(9, 1.3 * N / Math.max(3, ct))) this.kill(stat - 1, rr(-3, 3), 0, rr(-3, 3), 4, .8); else if (rnd() < dt * Math.min(5, .5 * Math.max(0, N / Math.max(3, ct) - 2.2))) { dead.add(i); this.crumble(C, i, 0, 0, 0, 3); }
        }
        if (n.y > .9 && pen > lift) lift = pen;
      }
      if (lift > .06) C.p.y += Math.min(lift * .25, 3 * dt);
      if (hit) { const s = C.v.length(); this.shake = Math.max(this.shake, Math.min(1.2, hit * .012 * s * .2)); }
      if (dead.size) { this.take(C, dead); if (C.ids.length) this.recenter(C); }
      if (C.ids.length < 8 && C.ids.length) { if (ct || C.t > 6) { for (let i = 0; i < C.ids.length; i++) this.crumble(C, i, C.v.x * .4, C.v.y * .2, C.v.z * .4, 4); C.ids.length = 0; } }
      if (!C.ids.length || C.p.y < -40) { this.clusters.splice(ci, 1); continue; }
      if (hit > 3 && C.sp <= 0 && C.ids.length > 50 && this.clusters.length < 45 && C.w.length() > .12) this.split(C);
      // 기울며 떨어지는 동안 휨 응력으로 끊어진다
      if (C.sp <= 0 && C.ids.length > 90 && this.clusters.length < 40 && C.w.length() > .09 && V.set(0, 1, 0).applyQuaternion(C.q).y < .86 && rnd() < dt * 1.6) { this.split(C); this.rumble = 1; }
      C.rest = ct && C.v.length() < (C.t > 14 ? 3 : 1.3) && C.w.length() < (C.t > 14 ? .6 : .2) ? C.rest + dt : 0;
      if (C.rest > .8) { C.sleep = true; if (C.ids.length < 40) { for (let i = 0; i < C.ids.length; i++) this.crumble(C, i, 0, 0, 0, 2); this.clusters.splice(ci, 1); } }
      if (C.t > .3 && this.sm.load < .75 && rnd() < dt * 9) { const i = rnd() * C.ids.length | 0; if (i < C.ids.length) { r.set(C.lo[i * 3], C.lo[i * 3 + 1], C.lo[i * 3 + 2]).applyQuaternion(C.q).add(C.p); this.sm.dust(r.x, r.y, r.z, 4, rr(5, 9), 7, .28); for (let k = 0; k < 6; k++) this.sh.add(r.x + rr(-2, 2), r.y, r.z + rr(-2, 2), C.v.x + rr(-3, 3), C.v.y + rr(-2, 2), C.v.z + rr(-3, 3), rr(.1, .35), rnd() < .5 ? 0 : 2, 9); } }
    }
    if (moving || this.movN !== this.clusters.length) this.syncMov(); this.movN = this.clusters.length; return moving;
  }
  syncMov() { const m = this.mov, r = new THREE.Vector3(); let k = 0; for (const C of this.clusters) { M4.compose(V.set(0, 0, 0), C.q, S1); for (let i = 0; i < C.ids.length && k < 7000; i++, k++) { r.set(C.lo[i * 3], C.lo[i * 3 + 1], C.lo[i * 3 + 2]).applyQuaternion(C.q); M4.elements[12] = C.p.x + r.x; M4.elements[13] = C.p.y + r.y; M4.elements[14] = C.p.z + r.z; M4.toArray(m.instanceMatrix.array, k * 16); this.attrs(m, k, C.ids[i]); } } m.count = k; m.dirty = true; }

  stepBodies(dt) {
    const w = this.w; let act = 0; const { x, y, z, vx, vy, vz, wx, wy, wz, qx, qy, qz, qw, hx, hy, hz, bs } = this;
    for (let t = 0; t < 10; t++) for (let i = this.off[t], e = i + this.meshes[t].count; i < e; i++) {
      if (bs[i] !== 1) continue; act++;
      const drag = t === T.PANEL ? .12 : t === T.TREE ? .25 : .04, k = 1 - drag * dt; vx[i] *= k; vz[i] *= k; vy[i] = vy[i] * k - G * dt;
      const X = qx[i], Y = qy[i], Z = qz[i], W = qw[i], a0 = 1 - 2 * (Y * Y + Z * Z), a1 = 2 * (X * Y + Z * W), a2 = 2 * (X * Z - Y * W), b0 = 2 * (X * Y - Z * W), b1 = 1 - 2 * (X * X + Z * Z), b2 = 2 * (Y * Z + X * W), c0 = 2 * (X * Z + Y * W), c1 = 2 * (Y * Z - X * W), c2 = 1 - 2 * (X * X + Y * Y);
      let nx = x[i] + vx[i] * dt, ny = y[i] + vy[i] * dt, nz = z[i] + vz[i] * dt; const ho = (hx[i] + hy[i] + hz[i]) / 3; let con = false, NX_ = 0, NY_ = 1, NZ_ = 0;
      const c = w.atPos(nx, ny, nz);
      if (c && w.st[c - 1] === 1) { // 건물에 부딪힘
        const id = c - 1, sp = Math.hypot(vx[i], vy[i], vz[i]), was = w.atPos(x[i], y[i], z[i]);
        if (sp > 17 && hx[i] * hy[i] * hz[i] > .05 && rnd() < (sp - 14) * .02 * (t === T.CAR ? 3 : 1)) { const cw = w.dmg[id] += .55; if (cw > 1) this.kill(id, vx[i] * .4, vy[i] * .3, vz[i] * .4, 3); else { this.sync(id); this.glass(id, vx[i] * .3, vz[i] * .3, 3); } }
        if (!was) { const cyT = (w.cy[id] + 1) * CH; if (y[i] >= cyT - .05) { ny = cyT + .02; con = true; } else { if (!w.atPos(nx, y[i], z[i])) { vz[i] *= -.25; nz = z[i]; NZ_ = 1; } else { vx[i] *= -.25; nx = x[i]; if (w.atPos(x[i], y[i], nz)) { vz[i] *= -.25; nz = z[i]; } } vy[i] *= .8; wx[i] += rr(-3, 3); wz[i] += rr(-3, 3); } }
        else { const bx = nx - w.px(id), bz = nz - w.pz(id); if (Math.abs(bx) > Math.abs(bz)) nx += Math.sign(bx) * dt * 6; else nz += Math.sign(bz) * dt * 6; ny += dt * 1; vy[i] *= .8; }
      }
      const gh = w.ground(nx, nz); const e = 1.2, sX = (w.ground(nx + e, nz) - w.ground(nx - e, nz)), sZ = (w.ground(nx, nz + e) - w.ground(nx, nz - e)); let ln = 1 / Math.sqrt(sX * sX + sZ * sZ + 4 * e * e); if (ny < gh + 5) { NX_ = -sX * ln; NZ_ = -sZ * ln; NY_ = 2 * e * ln; }
      const da = a0 * NX_ + a1 * NY_ + a2 * NZ_, db = b0 * NX_ + b1 * NY_ + b2 * NZ_, dc = c0 * NX_ + c1 * NY_ + c2 * NZ_, sup = hx[i] * Math.abs(da) + hy[i] * Math.abs(db) + hz[i] * Math.abs(dc);
      let fl = gh; if (!con && ny - sup < fl) con = true; else if (!con) { const u = w.atPos(nx, ny - sup, nz); if (u && w.st[u - 1] === 1 && !c) { fl = w.cy[u - 1] * CH + CH; if (y[i] > fl - .3) { con = true; NX_ = NZ_ = 0; NY_ = 1; } } } else fl = ny;
      if (con) {
        if (ny < fl + sup) ny = Math.min(fl + sup, Math.max(ny, y[i]) + 6 * dt + Math.max(0, y[i] < fl ? .2 : fl + sup - ny));
        const vn = vx[i] * NX_ + vy[i] * NY_ + vz[i] * NZ_;
        if (vn < 0) { const im = -vn; const re = im > 2.5 ? (t === T.CAR ? .22 : .30) : 0, j = im * (1 + re); vx[i] += NX_ * j; vy[i] += NY_ * j; vz[i] += NZ_ * j; const tx = vx[i], tz = vz[i], fr = Math.min(1, (.32 * j) / (Math.hypot(tx, tz) + .01)); vx[i] -= tx * fr; vz[i] -= tz * fr; const ir = 1 / (ho + .3); wx[i] += (tz * ir - wx[i]) * .35 + (im > 5 ? rr(-1, 1) * im * .12 : 0); wz[i] += (-tx * ir - wz[i]) * .35 + (im > 5 ? rr(-1, 1) * im * .12 : 0);
          if (im > 9 && ho > .45) { if (this.sm.load < .6) this.sm.dust(nx, fl + .5, nz, 4, 2 + ho * 2.5, 4, .35); for (let q = 0; q < 3; q++) this.sh.add(nx, fl + .3, nz, tx * .4 + rr(-4, 4), rr(2, 7), tz * .4 + rr(-4, 4), rr(.05, .18), t === T.CAR ? 1 : 2, 6); this.rumble = Math.min(1, this.rumble + .008); }
          if (t === T.CAR && im > 13 && !this.fuse[i]) this.fuse[i] = rr(.2, 2.5); }
        // 가장 얇은 면이 바닥에 닿도록 눕힌다
        const ax = hx[i] <= hy[i] && hx[i] <= hz[i] ? 0 : hy[i] <= hz[i] ? 1 : 2, tx = ax === 0 ? a0 : ax === 1 ? b0 : c0, ty = ax === 0 ? a1 : ax === 1 ? b1 : c1, tz = ax === 0 ? a2 : ax === 1 ? b2 : c2, s = (ax === 0 ? da : ax === 1 ? db : dc) < 0 ? -1 : 1, K = 16 * dt * s; const flat = t > 1 || hy[i] < hx[i] * .6;
        if (flat) { wx[i] += (ty * NZ_ - tz * NY_) * K; wy[i] += (tz * NX_ - tx * NZ_) * K; wz[i] += (tx * NY_ - ty * NX_) * K; }
        const fr = Math.exp(-dt * 4.5); vx[i] *= fr; vz[i] *= fr; wx[i] *= fr; wy[i] *= fr; wz[i] *= fr;
        const e2 = vx[i] ** 2 + vy[i] ** 2 + vz[i] ** 2 + (wx[i] ** 2 + wy[i] ** 2 + wz[i] ** 2) * ho * ho; this.still[i] = e2 < .35 ? this.still[i] + dt : 0;
        if (this.still[i] > .45) { const u = w.atPos(nx, ny - sup - .3, nz); if (u && w.st[u - 1] === 1) { this.attach(u - 1, i); } else { bs[i] = 2; if (this.vol[i]) { w.deposit(nx, nz, this.vol[i]); this.vol[i] = 0; } } }
      }
      const W2 = wx[i] ** 2 + wy[i] ** 2 + wz[i] ** 2; if (W2 > 200) { const s = 14.1 / Math.sqrt(W2); wx[i] *= s; wy[i] *= s; wz[i] *= s; }
      const h = dt * .5, p = X + h * (wx[i] * W + wy[i] * Z - wz[i] * Y), q = Y + h * (wy[i] * W + wz[i] * X - wx[i] * Z), r = Z + h * (wz[i] * W + wx[i] * Y - wy[i] * X), s = W - h * (wx[i] * X + wy[i] * Y + wz[i] * Z), L = 1 / Math.sqrt(p * p + q * q + r * r + s * s); qx[i] = p * L; qy[i] = q * L; qz[i] = r * L; qw[i] = s * L;
      x[i] = nx; y[i] = ny; z[i] = nz;
      if (this.trail[i] > 0) { this.trail[i] -= dt; if (rnd() < dt * 26 && this.sm.load < .85) this.sm.add(nx, ny, nz, vx[i] * .12, vy[i] * .12, vz[i] * .12, ho * .8, ho * 3 + 1.4, rr(1.5, 3.5), this.trail[i] > 1.2 ? .8 : 0, 3, .42, .2, .19, .18, .5, 2); }
      if (this.fuse[i] > 0 && (this.fuse[i] -= dt) <= 0) this.boomCar(i);
      if (ny < -30 || Math.abs(nx) > 900 || Math.abs(nz) > 900) { bs[i] = 0; ny = y[i] = -100; }
      this.put(i);
    }
    this.active = act; return act;
  }
  boomCar(i) { const o = (i - this.off[6]) * 3; this.meshes[6].instanceColor.array.set([.03, .03, .03], o); this.meshes[6].cd = true; this.fuse[i] = -1; this.explode({ x: this.x[i], y: this.y[i] + .4, z: this.z[i], W: 7, fire: 2.2, small: true }); if (this.bs[i] === 2) this.bs[i] = 1; this.vy[i] += rr(4, 9); this.wx[i] += rr(-5, 5); this.wz[i] += rr(-5, 5); this.still[i] = 0; this.fires.push({ b: i, t: rr(25, 60), s: 1.1 }); }

  // ── 폭발 ──  W: TNT 환산 kg
  P(W3, r) { const Z = Math.max(.35, r / W3); return .084 / Z + .27 / (Z * Z) + .7 / (Z * Z * Z); }
  radius(W, p) { const c = Math.cbrt(W); let a = .3 * c, b = 90 * c; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (this.P(c, m) > p) a = m; else b = m; } return a; }
  shield(ax, ay, az, bx, by, bz) { let n = 0; const d = Math.hypot(bx - ax, by - ay, bz - az), s = Math.max(1, Math.floor(d / 3)); let last = -1; for (let k = 1; k < s; k++) { const f = k / s, c = this.w.atPos(ax + (bx - ax) * f, ay + (by - ay) * f, az + (bz - az) * f); if (c && c !== last) { n++; last = c; } if (n > 14) break; } return n; }
  explode(o) {
    const w = this.w, W = o.W, W3 = Math.cbrt(W), gy = w.ground(o.x, o.z), hob = o.y - gy, pf = o.pf ?? 1, fire = o.fire ?? 1, list = []; this.settled = false;
    const Rb = this.radius(W * pf, .1), Rg = Math.min(o.small ? 25 : 620, this.radius(W * pf, .0042)), R0 = 1.75 * W3 * Math.sqrt(fire);
    for (let i = 0; i < w.N; i++) { if (w.st[i] !== 1) continue; const dx = w.px(i) - o.x, dy = w.py(i) - o.y, dz = w.pz(i) - o.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < Rb || (d < Rg && this.slot[i] >= 0)) list.push([d, i]); }
    list.sort((a, b) => a[0] - b[0]);
    this.blasts.push({ ...o, W3: Math.cbrt(W * pf), R0, list, k: 0, r: .5, prev: 0, t: 0, Rg, Rb, seen: false, vis: Math.min(1.6, .35 + W3 * .05) });
    if (o.magic) this.kick(o, W3, R0, hob); else this.fireball(o, W3, R0, hob);
    if (hob < W3 * .9 && !o.small && pf > .3) { const s = Math.min(1, 1 - hob / (W3 * .95)), r = Math.max(1.6, W3 * .8 * s * (o.meteor ? 1.6 : 1)); w.crater(o.x, o.z, r, r * .42); this.ejecta(o.x, gy, o.z, r, W3); }
    if (hob < R0 * 1.6 && (o.soot ?? 1)) w.burn(o.x, o.z, R0 * (fire > 2 ? 2.2 : 1.7), 1.5 * (o.soot ?? 1));
    if (!o.magic) this.lights.push({ x: o.x, y: o.y + R0 * .4, z: o.z, I: W3 * W3 * 70 * fire, r: R0, t: 0, d: .25 + W3 * .035 });
    this.hk.onBlast?.(o, W3, R0);
  }
  kick(o, W3, R0, hob) { // 마법 타격: 화구 대신 지면 먼지와 파편만
    if (o.small) return; const s = this.sm; if (hob < W3 * 5) for (let k = 0; k < Math.min(60, 12 + W3 * 1.6); k++) { const a = rnd() * 6.283, v = rr(1.2, 3.2) * R0, c = rr(.36, .5); s.add(o.x + Math.cos(a) * R0 * .3, 1.5 + w0(this.w, o), o.z + Math.sin(a) * R0 * .3, Math.cos(a) * v, rr(0, 3), Math.sin(a) * v, R0 * .13, R0 * rr(.3, .6), rr(6, 13), 0, 1, .42, c, c * .92, c * .82, .2, 1.3); }
  }
  fireball(o, W3, R0, hob) {
    const s = this.sm, fire = o.fire ?? 1, tS = Math.sqrt(W3 / 10), big = W3 > 22, n = o.small ? 12 : Math.min(300, 36 + W3 * 7) * (s.load > .6 ? .4 : 1); let own = -1;
    if (W3 > 6) { own = s.vort.length; s.vort.push({ x: o.x, y: o.y + R0 * .35, z: o.z, R: R0 * .55, up: 3.2 * Math.sqrt(R0), dec: big ? .07 : .16, gr: R0 * .12, s: 1.7 * Math.sqrt(R0), t: 0, dur: big ? 26 : 9 + W3 * .3 }); }
    for (let k = 0; k < n; k++) {
      const u = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - u * u), dy = hob < R0 ? Math.abs(u) * 1.1 - .12 : u, r = Math.cbrt(rnd()), v = R0 * rr(2.2, 5.2) * r / tS, g = rr(.05, .16), core = r < .55;
      s.add(o.x + q * Math.cos(a) * R0 * .18, o.y + dy * R0 * .18 + .5, o.z + q * Math.sin(a) * R0 * .18, q * Math.cos(a) * v, dy * v + R0 * .3, q * Math.sin(a) * v, R0 * rr(.14, .26), R0 * rr(.42, .85), (rr(4, 9) + W3 * .22) * (o.small ? .6 : 1), rr(1.15, 1.6) * (core ? 1.1 : 1), rr(1.1, 2) / tS / Math.sqrt(fire) * (o.pf && o.pf < .3 ? .65 : 1), rr(.7, 1), g, g * .94, g * .88, 1.1, 2.9 / tS, own);
    }
    if (o.small) { for (let k = 0; k < 14; k++) this.sh.add(o.x, o.y, o.z, rr(-13, 13), rr(3, 18), rr(-13, 13), rr(.05, .13), 1, rr(1, 3)); return; }
    const m = Math.min(320, 40 + W3 * 8); for (let k = 0; k < m; k++) { const a = rnd() * 6.283, v = rr(15, 38 + W3 * 1.6), e = rr(.05, 1.2); this.sh.add(o.x, o.y + 1, o.z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, rr(.08, .24), 1, rr(1.5, 5)); }
    for (let k = 0; k < 9 + W3 * .5; k++) { const a = rnd() * 6.283, z = rr(.12, .4), i = this.body(T.ROCK, o.x + rr(-2, 2), o.y + 2, o.z + rr(-2, 2), z, z * .8, z, [.12, .1, .09]); if (i < 0) break; const v = rr(22, 40 + W3), e = rr(.4, 1.3); this.vx[i] = Math.cos(a) * Math.cos(e) * v; this.vy[i] = Math.sin(e) * v; this.vz[i] = Math.sin(a) * Math.cos(e) * v; this.trail[i] = rr(1.5, 3.8); }
    if (hob < W3 * 4) for (let k = 0; k < Math.min(90, 22 + W3 * 2); k++) { const a = rnd() * 6.283, v = rr(1.2, 3.4) * R0; const c = rr(.36, .5); s.add(o.x + Math.cos(a) * R0 * .3, 1.5 + w0(this.w, o), o.z + Math.sin(a) * R0 * .3, Math.cos(a) * v, rr(0, 3), Math.sin(a) * v, R0 * .14, R0 * rr(.35, .7), rr(8, 17), 0, 1, .5, c, c * .9, c * .78, .2, 1.25); }
  }
  ejecta(x, y, z, r, W3) {
    for (let k = 0; k < Math.min(70, 14 + r * 2.4); k++) { const a = rnd() * 6.283, e = rr(.7, 1.35), v = rr(8, 17 + W3 * 1.1), s = rr(.15, .3 + r * .05), i = this.body(rnd() < .4 ? T.SLAB : T.ROCK2, x + Math.cos(a) * r * .5, y + 1, z + Math.sin(a) * r * .5, s * 1.4, s * .6, s * 1.2, rnd() < .5 ? [.10, .10, .105] : [.26, .20, .14]); if (i < 0) break; this.vx[i] = Math.cos(a) * Math.cos(e) * v; this.vy[i] = Math.sin(e) * v; this.vz[i] = Math.sin(a) * Math.cos(e) * v; this.wx[i] = rr(-9, 9); this.wz[i] = rr(-9, 9); if (rnd() < .3) this.trail[i] = 1.1; }
    for (let k = 0; k < Math.min(600, 80 + r * 26); k++) { const a = rnd() * 6.283, e = rr(.8, 1.5), v = rr(6, 20 + W3); this.sh.add(x + Math.cos(a) * r * rnd(), y + .5, z + Math.sin(a) * r * rnd(), Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, rr(.08, .38), 3, rr(8, 14)); }
  }
  stepBlasts(dt) {
    const w = this.w; let glassN = 0;
    for (let bi = this.blasts.length - 1; bi >= 0; bi--) {
      const o = this.blasts[bi]; o.prev = o.r; o.t += dt; const Ps = Math.min(8, this.P(o.W3, o.r)); o.r += 340 * Math.sqrt(1 + 8.4 * Ps) * dt; const r = o.r; if (!o.small) for (let k = 0; k < 3 && r < o.R0 * 9; k++) if (this.sm.load < .8 && rnd() < dt * 60) { const a = rnd() * 6.283, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r; if (!w.atPos(x, 1.5, z)) { const p = this.sm.dust(x, 1 + w.ground(x, z), z, 3, 4 + o.W3 * .15, 5, .3); if (p >= 0) { this.sm.vx[p] = Math.cos(a) * 26; this.sm.vz[p] = Math.sin(a) * 26; } } }
      while (o.k < o.list.length && o.list[o.k][0] < r) {
        const [d, i] = o.list[o.k++]; if (w.st[i] !== 1) continue; const cx = w.px(i), cy = w.py(i), cz = w.pz(i); let p = this.P(o.W3, Math.max(.5, d - 1.5)); const sh = d < o.Rb ? this.shield(o.x, o.y, o.z, cx, cy, cz) : 0; p *= Math.pow(.86, sh);
        const inv = 1 / Math.max(1, d), ux = (cx - o.x) * inv, uy = (cy - o.y) * inv, uz = (cz - o.z) * inv, st = w.str[i] * (1 - w.dmg[i] * .45);
        if (p > st) { const v = Math.min(62, 9 + 13 * Math.pow(p / st, .62)) * rr(.6, 1.15); this.kill(i, ux * v, uy * v * .8 + v * .22, uz * v, 3 + v * .16); if (rnd() < .05 * (o.ign ?? 1) && this.fires.length < 34 && d < o.R0 * 1.6) this.fires.push({ x: cx, y: cy, z: cz, t: rr(18, 55), s: rr(1, 2) }); }
        else { const q = p / st, od = w.dmg[i]; if (sh < 3 || q > .3) { w.dmg[i] = Math.min(1, Math.max(od, p > .0042 ? rr(.1, .3) * Math.min(1, p / .02 + .3) : 0) + (q > .12 ? q * .75 : 0)); if (d < o.R0 * 1.9 && sh < 2) { w.soot[i] = Math.max(-1, Math.min(1, w.soot[i] + (1.2 - d / (o.R0 * 1.9)) * rr(.7, 1.2) * (o.soot ?? 1))); if (rnd() < (o.fire > 2 ? .16 : .035) * (o.ign ?? 1) && this.fires.length < 38 && this.slot[i] >= 0) this.fires.push({ x: cx, y: cy, z: cz, c: i, t: rr(25, 70), s: rr(.9, 1.7) }); } if (od < .1 && this.slot[i] >= 0 && glassN < 900) { glassN += 5; this.glass(i, ux * 9, uz * 9, d < o.Rg * .4 ? 5 : 3); } if (w.dmg[i] !== od) this.sync(i); } }
      }
      for (let i = 0; i < this.M; i++) { const s = this.bs[i]; if (!s || s === 3) continue; const dx = this.x[i] - o.x, dy = this.y[i] - o.y, dz = this.z[i] - o.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d >= r || d < o.prev || d > o.Rb * 3) continue; const t = this.bt[i], p = this.P(o.W3, d + 1), th = t === T.CAR ? .035 : t === T.TREE || t === T.LAMP ? .045 : .02; if (s === 2 && p < th) continue; const wall = this.shield(o.x, Math.max(o.y, 2), o.z, this.x[i], this.y[i] + 1, this.z[i]), v = Math.min(55, (t === T.CAR ? 34 : t < 6 ? 40 : 26) * Math.pow(p, .75)) * Math.pow(.7, wall); if (v < 1) continue; const q = 1 / (d + .5); if (s === 2) { this.bs[i] = 1; this.still[i] = 0; } this.vx[i] += dx * q * v; this.vy[i] += Math.abs(dy) * q * v * .5 + v * rr(.25, .6); this.vz[i] += dz * q * v; const a = Math.min(10, v * .3); this.wx[i] += rr(-a, a); this.wy[i] += rr(-a, a) * .5; this.wz[i] += rr(-a, a); if (t === T.CAR && p > .13 && !this.fuse[i]) this.fuse[i] = rr(.15, 2.2); if (t === T.CAR) { this.meshes[6].instanceColor.array[(i - this.off[6]) * 3] *= .7; this.meshes[6].cd = true; } }
      for (const C of this.clusters) { const d = Math.hypot(C.p.x - o.x, C.p.y - o.y, C.p.z - o.z); if (d > o.Rb * 2 + 60) continue; const dead = new Set(), e = new THREE.Vector3(); for (let i = 0; i < C.ids.length; i++) { V.set(C.lo[i * 3], C.lo[i * 3 + 1], C.lo[i * 3 + 2]).applyQuaternion(C.q).add(C.p); e.set(V.x - o.x, V.y - o.y, V.z - o.z); const d2 = e.length(); if (d2 >= r || d2 < o.prev) continue; const p = this.P(o.W3, d2); if (p > w.str[C.ids[i]]) { dead.add(i); const v = Math.min(45, 10 + 12 * p); e.multiplyScalar(v / d2); this.crumble(C, i, e.x, e.y, e.z, 5); } } if (dead.size) { C.sleep = false; C.rest = 0; this.take(C, dead); if (C.ids.length) this.recenter(C); } }
      if (r > o.Rg * 1.1 && r > 60) this.blasts.splice(bi, 1);
    }
  }
  stepFires(dt) {
    for (let k = this.fires.length - 1; k >= 0; k--) {
      const f = this.fires[k]; f.t -= dt; if (f.t < 0) { this.fires.splice(k, 1); continue; } if (f.b != null) { f.x = this.x[f.b]; f.y = this.y[f.b] + .6; f.z = this.z[f.b]; } else if (f.c != null && this.w.st[f.c] !== 1) { f.y = Math.max(this.w.ground(f.x, f.z) + 1, f.y - 12 * dt); }
      const L = this.sm.load, g = rr(.03, .09), d = Math.min(1, f.t / 8); if (L < .85 && rnd() < dt * 9 * d) this.sm.add(f.x + rr(-1.5, 1.5), f.y, f.z + rr(-1.5, 1.5), rr(-1, 1), rr(2, 4), rr(-1, 1), 1.1 * f.s, 2.4 * f.s, rr(.7, 1.3), rr(.95, 1.25), 1.2, .9, .05, .04, .04, 5, 1); if (L < .7 && rnd() < dt * 2.6 * d) this.sm.add(f.x + rr(-1, 1), f.y + 2, f.z + rr(-1, 1), 0, rr(3, 6), 0, 2 * f.s, rr(7, 13) * f.s, rr(9, 17), .18, 2, .55, g, g, g, 1.7, .5);
      if (rnd() < dt * 2) this.sh.add(f.x, f.y + 1, f.z, rr(-3, 4), rr(3, 9), rr(-3, 3), .07, 1, rr(1, 2));
    }
  }
  guarded(x, y, z) { for (const g of this.guards) if ((x - g.x) ** 2 + (y - g.y) ** 2 + (z - g.z) ** 2 < g.r * g.r) return true; return false; }
  after(t, fn) { this.jobs.push({ t: this.t + t, fn }); }
  // 해체 발파: 저층 기둥을 순서대로 끊어 원하는 방향으로 넘긴다
  demolish(bid, az, o = {}) {
    const w = this.w, b = w.b[bid], ux = Math.cos(az), uz = Math.sin(az), cx = b.x + b.w / 2 - .5, cz = b.z + b.d / 2 - .5, half = (b.w * Math.abs(ux) + b.d * Math.abs(uz)) / 2, H = b.h, lv = H > 18 ? [0, 1, 2, 3, 4, Math.floor(H * .5)] : H > 8 ? [0, 1, 2] : [0, 1];
    for (const c of b.cells) { const y = w.cy[c]; if (!lv.includes(y) || w.st[c] !== 1) continue; const s = ((w.cx[c] - cx) * ux + (w.cz[c] - cz) * uz) / half; if (s < -.42 + (y > 4 ? .6 : y * .16)) continue; const t = (1 - s) * .9 + (y > 4 ? .6 : y * .08) + rnd() * .07; this.after(t, () => { if (w.st[c] !== 1) return; const f = w.ext[c], X = w.px(c), Y = w.py(c), Z = w.pz(c); let nx = ux, nz = uz; for (const k of [0, 1, 4, 5]) if (f >> k & 1) { nx = DX[k]; nz = DZ[k]; } this.kill(c, nx * 13, 2, nz * 13, 5, .9); if (rnd() < .5) { for (let q = 0; q < 2; q++) this.sm.add(X, Y, Z, nx * rr(5, 16), rr(0, 4), nz * rr(5, 16), 1, 4, .8, 1.3, 5, .9, .3, .28, .25, 1, 3); this.lights.push({ x: X + nx * 3, y: Y, z: Z + nz * 3, I: 350, r: 4, t: 0, d: .07 }); this.hk.onCrack?.(X, Y, Z); } }); }
  }
  step(dt) {
    this.t += dt; this.sh.time.value = this.t; for (let k = this.jobs.length - 1; k >= 0; k--) if (this.jobs[k].t <= this.t) { const j = this.jobs[k]; this.jobs.splice(k, 1); j.fn(); }
    if (this.blasts.length) this.stepBlasts(dt); if ((this.evalT -= dt) <= 0 && this.dirty.size) { this.evalT = .11; const l = [...this.dirty]; this.dirty.clear(); for (const b of l) this.solve(b); }
    const m = this.stepClusters(dt), a = this.stepBodies(dt); this.stepFires(dt); this.sm.step(dt); this.shake *= Math.exp(-dt * 2.6); this.flash *= Math.exp(-dt * 9); this.rumble *= Math.exp(-dt * 1.6);
    for (let k = this.lights.length - 1; k >= 0; k--) { const L = this.lights[k]; L.t += dt; if (L.t > L.d * 6) this.lights.splice(k, 1); } this.busy = m || a > 0 || this.blasts.length > 0;
  }
  upload() { for (const m of [this.stat, this.mov, ...this.meshes]) { if (m.dirty) { m.dirty = false; const l = [[m.instanceMatrix, 16]]; if (m.A) l.push([m.A, 4], [m.Bt, 4]); for (const [a, k] of l) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * k); a.needsUpdate = true; } } if (m.cd) { m.cd = false; m.instanceColor.needsUpdate = true; } } this.sh.sync(); }
}
const w0 = (w, o) => w.ground(o.x, o.z);
