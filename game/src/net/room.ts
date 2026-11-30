// Peer-to-peer room over WebRTC data channels (PeerJS cloud signalling).
// Host registers peer id `aetherbrawl-v1-<CODE>`; the guest dials it directly.
import Peer, { type DataConnection } from 'peerjs';

export type NetMsg = Record<string, unknown> & { t: string };
type Handler = (m: NetMsg) => void;

const PREFIX = 'aetherbrawl-v1-';
// Extra public STUN servers improve NAT traversal across networks (PeerJS adds
// Google STUN by default; Cloudflare adds a second independent path).
const PEER_OPTS = { debug: 0, config: { iceServers: [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
] } };
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const makeCode = () => Array.from({ length: 5 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

export class Room {
  peer: Peer | null = null;
  conn: DataConnection | null = null;
  code = '';
  role: 'host' | 'guest' = 'host';
  open = false;
  ping = 0;
  onMessage: Handler = () => {};
  onOpen: () => void = () => {};
  onClose: (reason: string) => void = () => {};
  private pingTimer: number | null = null;
  private lastPong = 0;
  private destroyed = false;

  private wire(conn: DataConnection) {
    this.conn = conn;
    conn.on('open', () => {
      if (this.destroyed) return;
      this.open = true; this.lastPong = performance.now();
      this.onOpen();
      this.pingTimer = window.setInterval(() => {
        if (!this.open) return;
        this.send({ t: 'ping', ts: performance.now() });
        if (performance.now() - this.lastPong > 9000) this.close('Connection timed out.');
      }, 2000);
    });
    conn.on('data', (raw) => {
      const m = raw as NetMsg;
      if (!m || typeof m.t !== 'string') return;
      if (m.t === 'ping') { this.send({ t: 'pong', ts: m.ts }); return; }
      if (m.t === 'pong') { this.ping = Math.round(performance.now() - (m.ts as number)); this.lastPong = performance.now(); return; }
      this.onMessage(m);
    });
    conn.on('close', () => this.close('Opponent disconnected.'));
    conn.on('error', () => this.close('Connection error.'));
  }

  host(code: string): Promise<void> {
    this.role = 'host'; this.code = code;
    return new Promise((resolve, reject) => {
      const peer = new Peer(PREFIX + code, PEER_OPTS);
      this.peer = peer;
      const to = window.setTimeout(() => reject(new Error('Signalling server unreachable. Check your connection and try again.')), 12000);
      peer.on('open', () => { window.clearTimeout(to); resolve(); });
      peer.on('connection', (c) => {
        if (this.conn && this.open) { c.close(); return; } // 1v1 rooms only
        this.wire(c);
      });
      peer.on('error', (e) => {
        window.clearTimeout(to);
        const type = (e as { type?: string }).type;
        if (type === 'unavailable-id') reject(new Error('Room code collision — try creating again.'));
        else if (!this.open) reject(new Error('Could not reach the signalling server.'));
        else this.close('Connection lost.');
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch { /* ignore */ } });
    });
  }

  join(code: string): Promise<void> {
    this.role = 'guest'; this.code = code;
    return new Promise((resolve, reject) => {
      const peer = new Peer(PEER_OPTS);
      this.peer = peer;
      let settled = false;
      const to = window.setTimeout(() => { if (!settled) { settled = true; reject(new Error('Room not found or host unreachable.')); this.close(''); } }, 14000);
      peer.on('open', () => {
        const c = peer.connect(PREFIX + code, { reliable: true });
        this.wire(c);
        c.on('open', () => { if (!settled) { settled = true; window.clearTimeout(to); resolve(); } });
      });
      peer.on('error', (e) => {
        const type = (e as { type?: string }).type;
        if (!settled) {
          settled = true; window.clearTimeout(to);
          reject(new Error(type === 'peer-unavailable' ? `Room ${code} not found. Check the code — the host must keep their room open.` : 'Could not reach the signalling server.'));
        }
      });
    });
  }

  send(m: NetMsg) {
    if (this.conn && this.open) {
      try {
        // backpressure: drop non-critical snapshots if the channel is congested
        if (m.t === 'snap' && ((this.conn as unknown as { dataChannel?: RTCDataChannel }).dataChannel?.bufferedAmount ?? 0) > 200000) return;
        this.conn.send(m);
      } catch { /* channel closing */ }
    }
  }

  close(reason: string) {
    if (this.destroyed) return;
    this.destroyed = true; this.open = false;
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    try { this.conn?.close(); } catch { /* ignore */ }
    try { this.peer?.destroy(); } catch { /* ignore */ }
    if (reason) this.onClose(reason);
  }
}
