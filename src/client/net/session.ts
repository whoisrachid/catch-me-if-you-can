import type { ChatMsg, Lobby, RoomInfo } from '../../shared/protocol';
import { BOT_NAMES } from '../../shared/protocol';
import { DT, SNAP_EVERY } from '../../shared/config';
import { GUIDE_LOOK } from '../../shared/looks';
import { MAPS } from '../../shared/maps';
import { Decoder, packInputs, type Wire } from '../../shared/codec';
import type { Gain } from '../../shared/krikas';
import { isMini, newMini, type MiniSim } from '../../shared/minis';
import { Sim, type Seat } from '../../shared/sim/sim';
import type { Action, GameEvent, Input, Result, Role, Snap } from '../../shared/types';

export interface Handlers { lobby(l: Lobby, me: string): void; snap(s: Snap): void; events(e: GameEvent[]): void; result(r: Result): void; chat(m: ChatMsg): void; voice(id: number, b: Uint8Array): void; note(t: string): void; gain(g: Gain): void; status(s: 'lost' | 'back' | 'closed'): void }
/** Le jeu parle toujours à une « session », qu'elle soit en ligne ou locale. */
export interface Session { input(l: Input[]): void; act(a: Action): void; tick(dt: number): void; leave(): void; send(type: string, data?: unknown): void }

/** Partie sur cet appareil : la même simulation que le serveur, avec des bots. */
export class LocalSession implements Session {
  private sim: Sim | MiniSim; private acc = 0; paused = false;
  constructor(private h: Pick<Handlers, 'snap' | 'events' | 'result'>, opt: { name: string; look: number; role: Role | null; players: number; map: string } | null) {
    const seats: Seat[] = opt ? [{ key: 'moi', name: opt.name, bot: false, look: opt.look, role: opt.role ?? undefined }] : [];
    if (opt) BOT_NAMES.filter((n) => n !== opt.name).slice(0, opt.players - 1).forEach((name, i) => seats.push({ key: 'bot' + i, name, bot: true, look: Math.floor(Math.random() * GUIDE_LOOK) }));
    const seed = Math.floor(Math.random() * 2 ** 31); this.sim = isMini(opt?.map) ? newMini(opt.map, seats, seed) : new Sim(MAPS[opt?.map ?? 'musee'], seats, seed, !opt);
  }
  input(l: Input[]) { this.sim.input('moi', l); }
  act(a: Action) { this.sim.act('moi', a); }
  send() {}
  leave() {}
  tick(dt: number) {
    if (this.paused) return; this.acc = Math.min(this.acc + dt, 0.2); const s = this.sim;
    while (this.acc >= DT) {
      this.acc -= DT; const had = !!s.result; s.tick(DT); if (s.result && !had) this.h.result(s.result);
      if (s.tickN % SNAP_EVERY === 0) { this.h.snap({ ...s.publicSnap(), me: s.me('moi') }); const e = s.eventsFor('moi'); if (e.length) this.h.events(e); s.clearOut(); }
    }
  }
}

export const base = () => (import.meta.env.DEV ? `http://${location.hostname}:2567` : location.origin);
export const listRooms = async (): Promise<RoomInfo[]> => (await fetch(`${base()}/api/rooms`)).json();

export class OnlineSession implements Session {
  private constructor(private room: import('@colyseus/sdk').Room) {}
  static async open(how: 'quick' | 'create' | 'join', opt: { name: string; look: number; isPrivate?: boolean; code?: string; compte?: string }, h: Handlers) {
    if (__SOLO__) throw new Error('version sans serveur');
    const { Client } = await import('@colyseus/sdk'); const c = new Client(base()), o = { name: opt.name, look: opt.look, isPrivate: opt.isPrivate, code: opt.compte || undefined };
    const r = how === 'quick' ? await c.joinOrCreate('woyo', o) : how === 'create' ? await c.create('woyo', o) : await c.joinById(opt.code!, o);
    r.onMessage('lobby', (l: Lobby) => h.lobby(l, r.sessionId)); const dec = new Decoder(); r.onMessage('s', (w: Wire) => h.snap(dec.decode(w))); r.onMessage('ev', (e: GameEvent[]) => h.events(e)); r.onMessage('result', (x: Result) => h.result(x)); r.onMessage('chat', (m: ChatMsg) => h.chat(m)); r.onMessage('v', ([id, b]: [number, Uint8Array]) => h.voice(id, b)); r.onMessage('note', (t: string) => h.note(t));
    r.onMessage('gain', (g: Gain) => h.gain(g)); r.onDrop(() => h.status('lost')); r.onReconnect(() => h.status('back')); r.onLeave(() => h.status('closed'));
    return new OnlineSession(r);
  }
  input(l: Input[]) { this.room.send('in', packInputs(l)); }
  act(a: Action) { this.room.send('act', a); }
  /** Sur une connexion saturée, on sacrifie la voix plutôt que le jeu. */
  send(t: string, d?: unknown) { if (t === 'v' && ((this.room.connection.transport as any)?.ws?.bufferedAmount ?? 0) > 12000) return; this.room.send(t, d); }
  tick() {}
  leave() { this.room.removeAllListeners(); void this.room.leave(); }
}
