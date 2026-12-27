// 연결: Claude 안에서는 room, 다른 곳에 올리면 PeerJS로 직접 연결. 둘 다 '내 상태를 자주 보내기'만 쓴다
const num = (v, l = 1e6) => (v = Number(v), Number.isFinite(v) ? Math.max(-l, Math.min(l, v)) : 0); export { num };
class RoomNet {
  constructor(r, ns) { this.r = r; this.room = ns; this.kind = 'room'; }
  get id() { return this._id; }
  peers() { let L; try { L = this.r.peers(); } catch { return []; } const o = []; for (const p of L) { if (p.sameTab) this._id = p.peer; if (p.kind === 'viewer' && p.presence?.v === 3) o.push({ id: p.peer, me: p.sameTab, s: p.presence }); } return o; }
  send(s) { this.r.presence(s).catch(() => { }); }
  leave() { try { this.r.presence({ v: 0 }).catch(() => { }); this.r.leave?.(); } catch { } }
}
const loadScript = u => new Promise((r, j) => { const s = document.createElement('script'); s.src = u; s.onload = r; s.onerror = () => j(new Error('연결 도구를 받지 못했습니다')); document.head.append(s); });
class PeerNet {
  constructor() { this.kind = 'p2p'; this.m = new Map(); this.c = new Map(); }
  async open(code) {
    if (!window.Peer) await loadScript('https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'); const hid = 'cityduel-' + code;
    const tryId = id => new Promise((r, j) => { const p = new window.Peer(id, window.__test?.peer); p.on('open', () => r(p)); p.on('error', e => j(e)); setTimeout(() => j(new Error('연결 서버가 응답하지 않습니다')), 12000); });
    try { this.p = await tryId(hid); this.id = '0'; this.p.on('connection', c => { c.on('open', () => this.c.set(c.peer, c)); c.on('data', d => { if (d?.t === 's') { const f = { t: 's', id: c.peer, s: d.s }; this.got(f); for (const [k, q] of this.c) if (k !== c.peer) q.send(f); } else if (d?.t === 'av') { const f = { t: 'av', id: c.peer, buf: d.buf }; this.onAv?.(c.peer, d.buf); for (const [k, q] of this.c) if (k !== c.peer) q.send(f); } }); const x = () => { this.c.delete(c.peer); this.m.delete(c.peer); for (const q of this.c.values()) q.send({ t: 'x', id: c.peer }); }; c.on('close', x); c.on('error', x); }); }
    catch (e) { if (e.type !== 'unavailable-id') throw e; this.p = await tryId(undefined); this.id = this.p.id; await new Promise((r, j) => { const c = this.p.connect(hid, { reliable: true }); this.h = c; c.on('open', r); c.on('data', d => { if (d?.t === 's') this.got(d); else if (d?.t === 'x') this.m.delete(d.id); else if (d?.t === 'av') this.onAv?.(d.id, d.buf); }); c.on('close', () => { this.m.clear(); this.onLost?.(); }); setTimeout(() => j(new Error('방장과 연결하지 못했습니다')), 12000); }); }
  }
  got(d) { this.m.set(d.id, { s: d.s, t: performance.now() }); }
  peers() { const o = [{ id: this.id, me: true, s: this.last }]; const n = performance.now(); for (const [k, v] of this.m) if (n - v.t < 6000) o.push({ id: k, s: v.s }); return o.filter(p => p.s?.v === 3); }
  send(s) { this.last = s; const f = { t: 's', id: this.id, s }; if (this.h) this.h.open && this.h.send(f); else for (const c of this.c.values()) if ((c.dataChannel?.bufferedAmount || 0) < 2e5) c.send(f); }
  sendAv(buf) { if (this.h) this.h.send({ t: 'av', buf }); else for (const c of this.c.values()) c.send({ t: 'av', id: this.id, buf }); }
  leave() { try { this.p?.destroy(); } catch { } }
}
class TabNet { // 같은 브라우저의 창끼리(시험용)
  constructor() { this.kind = 'tab'; this.id = Math.random().toString(36).slice(2); this.m = new Map(); }
  async open(code) { this.b = new BroadcastChannel('cd-' + code); this.b.onmessage = e => { if (e.data.x) this.m.delete(e.data.id); else this.m.set(e.data.id, { s: e.data.s, t: performance.now() }); }; }
  peers() { const n = performance.now(), o = [{ id: this.id, me: true, s: this.last }]; for (const [k, v] of this.m) if (n - v.t < 2e4) o.push({ id: k, s: v.s }); return o.filter(p => p.s?.v === 3); }
  send(s) { this.last = s; this.b.postMessage({ id: this.id, s }); } leave() { this.b.postMessage({ id: this.id, x: 1 }); this.b.close(); }
}
export async function join(mode, code) {
  if (window.__test?.tab) { const n = new TabNet(); await n.open(mode + code); return n; }
  if (window.claude?.use) { const r = await Promise.race([window.claude.use('room'), new Promise(r => setTimeout(() => r(null), 15000))]); if (!r) throw new Error('이 화면에서는 온라인에 연결할 수 없습니다. Claude에 로그인한 상태로 초대받은 링크를 열어 주세요.'); return new RoomNet(await r.join(mode + '-' + code), r); }
  const n = new PeerNet(); await n.open(mode + code); return n;
}
