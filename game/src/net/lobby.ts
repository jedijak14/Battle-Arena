// Public room directory over MQTT (retained messages on a public broker).
// Hosts announce their open room; browsers searching the network subscribe to
// the wildcard topic and instantly receive every retained room listing.
// If the broker is unreachable, discovery degrades gracefully — room codes
// still work because they use a separate WebRTC signalling path.
import mqtt, { type MqttClient } from 'mqtt';

export interface RoomListing { code: string; host: string; mode: string; stage: string; players: number; state: 'waiting' | 'playing'; ts: number }

const TOPIC = 'aetherbrawl/v1/rooms/';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const FRESH_MS = 1000 * 75; // listings older than this are hidden (host heartbeat is 25s)

export class Lobby {
  client: MqttClient | null = null;
  available = false;
  rooms = new Map<string, RoomListing>();
  onChange: () => void = () => {};
  onStatus: (available: boolean) => void = () => {};
  private brokerIdx = 0;
  private heartbeat: number | null = null;
  private myListing: RoomListing | null = null;
  private closed = false;
  private pending: Promise<boolean> | null = null;

  connect(): Promise<boolean> {
    if (this.client && this.available) return Promise.resolve(true);
    if (this.pending) return this.pending;
    this.closed = false;
    this.pending = this.doConnect().finally(() => { this.pending = null; });
    return this.pending;
  }

  private doConnect(): Promise<boolean> {
    return new Promise((resolve) => {
      const url = BROKERS[this.brokerIdx % BROKERS.length];
      let settled = false;
      const done = (ok: boolean) => { if (!settled) { settled = true; resolve(ok); } };
      try {
        const client = mqtt.connect(url, {
          clientId: 'ab_' + Math.random().toString(16).slice(2, 10),
          clean: true, connectTimeout: 6000, reconnectPeriod: 0, keepalive: 30,
        });
        this.client = client;
        const to = window.setTimeout(() => { if (!settled) { try { client.end(true); } catch { /* ignore */ } this.tryNext(resolve, done); } }, 7000);
        client.on('connect', () => {
          window.clearTimeout(to);
          this.available = true; this.onStatus(true);
          client.subscribe(TOPIC + '#', { qos: 0 }, () => done(true));
        });
        client.on('message', (topic, payload) => {
          if (!topic.startsWith(TOPIC)) return;
          const code = topic.slice(TOPIC.length);
          if (!payload.length) { this.rooms.delete(code); this.onChange(); return; } // retained delete
          try {
            const l = JSON.parse(payload.toString()) as RoomListing;
            if (!l.code || l.code !== code) return;
            this.rooms.set(code, l); this.onChange();
          } catch { /* malformed listing */ }
        });
        client.on('error', () => { window.clearTimeout(to); if (!settled) this.tryNext(resolve, done); });
        client.on('close', () => {
          if (this.closed) return;
          if (this.available) { this.available = false; this.onStatus(false); }
        });
      } catch { this.tryNext(resolve, done); }
    });
  }

  private tryNext(resolve: (ok: boolean) => void, done: (ok: boolean) => void) {
    this.brokerIdx++;
    if (this.brokerIdx < BROKERS.length) { this.doConnect().then(resolve); }
    else { this.available = false; this.onStatus(false); done(false); }
  }

  /** Host: publish (and keep alive) this room's listing. */
  announce(listing: Omit<RoomListing, 'ts'>) {
    this.myListing = { ...listing, ts: Date.now() };
    this.publish();
    if (this.heartbeat === null) this.heartbeat = window.setInterval(() => this.publish(), 25000);
  }
  update(patch: Partial<RoomListing>) { if (this.myListing) this.announce({ ...this.myListing, ...patch }); }
  private publish() {
    if (!this.client || !this.available || !this.myListing) return;
    this.myListing.ts = Date.now();
    try { this.client.publish(TOPIC + this.myListing.code, JSON.stringify(this.myListing), { qos: 0, retain: true }); } catch { /* ignore */ }
  }
  /** Host: remove the listing (room closed / match started). */
  retract() {
    if (this.heartbeat !== null) { window.clearInterval(this.heartbeat); this.heartbeat = null; }
    if (this.client && this.available && this.myListing) {
      try { this.client.publish(TOPIC + this.myListing.code, '', { qos: 0, retain: true }); } catch { /* ignore */ }
    }
    this.myListing = null;
  }

  freshRooms(): RoomListing[] {
    const now = Date.now();
    return [...this.rooms.values()].filter((r) => now - r.ts < FRESH_MS && r.state === 'waiting').sort((a, b) => b.ts - a.ts);
  }

  close() {
    this.closed = true;
    this.retract();
    if (this.heartbeat !== null) window.clearInterval(this.heartbeat);
    try { this.client?.end(true); } catch { /* ignore */ }
    this.client = null; this.available = false; this.rooms.clear();
  }
}
