// 도시 데이터: 전역 셀 격자(4×3.5×4 m), 건물 배치, 지면 높이맵
export const CS = 4, CH = 3.5, NX = 100, NZ = 100, NY = 46, ORG = -200;
export const GN = 201, GS = 2; // 지면 격자 2m
export const PITCH = 19, STREET = 5, BLOCKS = 5;
// 면 비트: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z
export const DX = [1, -1, 0, 0, 0, 0], DY = [0, 0, 1, -1, 0, 0], DZ = [0, 0, 0, 0, 1, -1], OPP = [1, 0, 3, 2, 5, 4];

export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export class World {
  constructor(seed) { this.build(seed); }
  gi(x, y, z) { return x + NX * (z + NZ * y); }
  at(x, y, z) { return x < 0 || z < 0 || y < 0 || x >= NX || z >= NZ || y >= NY ? 0 : this.grid[x + NX * (z + NZ * y)]; }
  atPos(x, y, z) { return y < 0 ? 0 : this.at(Math.floor((x - ORG) / CS), Math.floor(y / CH), Math.floor((z - ORG) / CS)); }

  build(seed) {
    const R = this.R = rng(seed), C = [], bs = [];
    this.grid = new Int32Array(NX * NY * NZ); // 셀 id + 1
    this.h = new Float32Array(GN * GN); this.rub = new Float32Array(GN * GN); this.scorch = new Float32Array(GN * GN);
    this.parks = new Float32Array(25);
    const add = (x, y, z, b) => { if (y >= NY || this.at(x, y, z)) return; C.push([x, y, z, b.id]); b.cells.push(C.length - 1); this.grid[this.gi(x, y, z)] = C.length; };
    const mk = (x, z, w, d, h, style) => {
      const b = { id: bs.length, x, z, w, d, h, style, cells: [], tone: R(), dirty: false, fallen: false }; bs.push(b);
      return b;
    };
    const box = (b, x, z, w, d, y0, y1, cut) => { for (let y = y0; y < y1; y++) for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) if (!cut || !cut(i, k, y)) add(x + i, y, z + k, b); };
    const towers = new Set([12, 7, 13, 16, 6]), parks = new Set([18, 4, 10]);
    for (let bz = 0; bz < 5; bz++) for (let bx = 0; bx < 5; bx++) {
      const n = bz * 5 + bx, ox = STREET + bx * PITCH + 1, oz = STREET + bz * PITCH + 1;
      if (parks.has(n)) { this.parks[n] = 1; continue; }
      const dist = Math.hypot(bx - 2, bz - 2);
      if (towers.has(n)) {
        const H = n === 12 ? 42 : 24 + Math.floor(R() * 13), st = n === 12 ? 0 : [0, 1, 0, 5][Math.floor(R() * 4)];
        const b = mk(ox, oz, 12, 12, H, st), t = n === 12 ? 9 : 8, o = Math.floor((12 - t) / 2), a = Math.floor(H * .55), c = Math.floor(H * .82);
        box(b, ox, oz, 12, 12, 0, 3);
        const corner = R() < .5 ? (i, k) => (i === 0 || i === t - 1) && (k === 0 || k === t - 1) : null;
        box(b, ox + o, oz + o, t, t, 3, a, corner);
        box(b, ox + o + 1, oz + o + 1, t - 2, t - 2, a, c);
        box(b, ox + o + 2, oz + o + 2, t - 4, t - 4, c, H);
        continue;
      }
      const cuts = [[5, 7], [6, 6], [7, 5], [4, 4, 4], [12]], cx = cuts[Math.floor(R() * 4)], cz = cuts[1 + Math.floor(R() * 2)];
      let px = 0;
      for (const w of cx) {
        let pz = 0;
        for (const d of cz) {
          const base = 15 - dist * 3.6, H = Math.max(3, Math.round(base * (.55 + R() * .85))), st = H > 13 ? [0, 1, 5, 3][Math.floor(R() * 4)] : [1, 2, 3, 4, 2, 3][Math.floor(R() * 6)];
          const gap = R() < .45 ? 1 : 0, W = w > 4 ? w - gap : w, b = mk(ox + px, oz + pz, W, d, H, st);
          const L = R() < .3 && W > 4, sb = R() < .4 ? Math.floor(H * .7) : 99;
          box(b, ox + px, oz + pz, W, d, 0, H, (i, k, y) => (L && y > 1 && i > W - 3 && k > d - 3) || (y >= sb && (i === 0 || k === 0)));
          pz += d;
        }
        px += w;
      }
    }
    const N = this.N = C.length;
    this.cx = new Uint8Array(N); this.cy = new Uint8Array(N); this.cz = new Uint8Array(N); this.cb = new Uint16Array(N);
    this.seed = new Float32Array(N); this.dmg = new Float32Array(N); this.soot = new Float32Array(N); this.str = new Float32Array(N);
    this.ext = new Uint8Array(N); this.brk = new Uint8Array(N);
    this.st = new Uint8Array(N).fill(1); // 1 고정, 2 낙하 덩어리, 0 파괴
    for (let i = 0; i < N; i++) { const c = C[i]; this.cx[i] = c[0]; this.cy[i] = c[1]; this.cz[i] = c[2]; this.cb[i] = c[3]; this.seed[i] = R(); this.str[i] = .13 + R() * .24; }
    for (let i = 0; i < N; i++) { let e = 0; for (let f = 0; f < 6; f++) { const j = this.nb(i, f); if (f === 3 && !this.cy[i]) continue; if (!j || this.cb[j - 1] !== this.cb[i]) e |= 1 << f; } this.ext[i] = e; }
    this.b = bs;
    for (const b of bs) { b.n0 = b.cells.length; b.lv0 = new Int32Array(NY); for (const c of b.cells) b.lv0[this.cy[c]]++; b.ab0 = new Int32Array(NY); let s = 0; for (let y = NY - 1; y >= 0; y--) { b.ab0[y] = s; s += b.lv0[y]; } b.sf = 2.5 + R() * .9; }
    this.lost = 0;
  }
  nb(i, f) { return this.at(this.cx[i] + DX[f], this.cy[i] + DY[f], this.cz[i] + DZ[f]); }
  px(i) { return ORG + (this.cx[i] + .5) * CS; }
  py(i) { return (this.cy[i] + .5) * CH; }
  pz(i) { return ORG + (this.cz[i] + .5) * CS; }
  // 바깥에 보이는 셀인가 (옆 건물에 가려진 면은 제외)
  exposed(i) { for (let f = 0; f < 6; f++) if (!(f === 3 && !this.cy[i]) && !this.nb(i, f)) return true; return false; }

  ground(x, z) {
    const u = (x - ORG) / GS, v = (z - ORG) / GS; if (u < 0 || v < 0 || u >= GN - 1 || v >= GN - 1) return 0;
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = i + j * GN, h = this.h, r = this.rub;
    return (h[k] + r[k]) * (1 - a) * (1 - b) + (h[k + 1] + r[k + 1]) * a * (1 - b) + (h[k + GN] + r[k + GN]) * (1 - a) * b + (h[k + GN + 1] + r[k + GN + 1]) * a * b;
  }
  deposit(x, z, vol) { // 잔해를 쌓고 안식각을 넘으면 옆으로 흘린다
    let i = Math.round((x - ORG) / GS), j = Math.round((z - ORG) / GS); if (i < 1 || j < 1 || i > GN - 2 || j > GN - 2) return;
    let add = vol / 4; const T = (k) => this.h[k] + this.rub[k];
    for (let n = 0; n < 14 && add > .02; n++) {
      const k = i + j * GN; let lo = k, lh = T(k) + add - 1.25;
      for (const d of [1, -1, GN, -GN, GN + 1, GN - 1, -GN + 1, -GN - 1]) { const q = T(k + d) + (Math.abs(d) > 1 && Math.abs(d) !== GN ? .5 : 0); if (q < lh) { lh = q; lo = k + d; } }
      if (lo === k) { this.rub[k] += add; this.gd = true; return; }
      const keep = add * .35; this.rub[k] += keep; add -= keep; i = lo % GN; j = (lo - i) / GN; if (i < 1 || j < 1 || i > GN - 2 || j > GN - 2) return;
    }
    this.rub[i + j * GN] += add; this.gd = true;
  }
  crater(x, z, r, dep) {
    const m = r * 2.2, i0 = Math.max(0, Math.floor((x - m - ORG) / GS)), i1 = Math.min(GN - 1, Math.ceil((x + m - ORG) / GS)), j0 = Math.max(0, Math.floor((z - m - ORG) / GS)), j1 = Math.min(GN - 1, Math.ceil((z + m - ORG) / GS));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const a = Math.atan2(ORG + j * GS - z, ORG + i * GS - x), d = Math.hypot(ORG + i * GS - x, ORG + j * GS - z) / (r * (1 + .12 * Math.sin(a * 3 + x) + .08 * Math.sin(a * 7 + z))), k = i + j * GN;
      if (d < 1) { this.h[k] = Math.max(-dep * 1.6, this.h[k] - dep * (1 - d * d)); this.rub[k] *= d; }
      else if (d < 1.9) this.h[k] += dep * .22 * Math.exp(-((d - 1.18) ** 2) * 14) * (.7 + this.R() * .6);
    }
    this.gd = true;
  }
  burn(x, z, r, amt) {
    const i0 = Math.max(0, Math.floor((x - r - ORG) / GS)), i1 = Math.min(GN - 1, Math.ceil((x + r - ORG) / GS)), j0 = Math.max(0, Math.floor((z - r - ORG) / GS)), j1 = Math.min(GN - 1, Math.ceil((z + r - ORG) / GS));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(ORG + i * GS - x, ORG + j * GS - z) / r; if (d < 1) { const k = i + j * GN; this.scorch[k] = Math.min(1, this.scorch[k] + amt * (1 - d) * (.7 + this.R() * .6)); } }
    this.gd = true;
  }
  ray(o, d, max = 1500) { // 셀·지면과의 교차
    const s = .45; let x = o.x, y = o.y, z = o.z;
    for (let t = 0; t < max; t += s) {
      const nx = o.x + d.x * t, ny = o.y + d.y * t, nz = o.z + d.z * t;
      if (ny <= this.ground(nx, nz)) return { x: nx, y: Math.max(0, this.ground(nx, nz)), z: nz, cell: 0 };
      const c = this.atPos(nx, ny, nz); if (c) return { x, y, z, cell: c };
      x = nx; y = ny; z = nz; if (d.y >= 0 && ny > 260) return null;
    }
    return null;
  }
}
