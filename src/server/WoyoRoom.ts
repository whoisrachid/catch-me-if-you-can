import { Room, type Client } from '@colyseus/core';
import { randomInt } from 'node:crypto';
import { CFG, DT, SNAP_EVERY } from '../shared/config';
import { CharEncoder, ClientEncoder, unpackInputs } from '../shared/codec';
import { GUIDE_LOOK } from '../shared/looks';
import { MAPS } from '../shared/maps';
import { BOT_NAMES, cleanName, cleanText, type JoinOpts, type Lobby, type LobbyPlayer } from '../shared/protocol';
import { VOICE_BYTES, VOICE_SPEAKERS } from '../shared/voice';
import { BORO, BORO_NAME } from '../shared/boro/road';
import { BoroSim } from '../shared/boro/sim';
import { Sim, type Seat } from '../shared/sim/sim';

const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const code = () => Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
const okLook = (n: unknown) => (Number.isInteger(n) && (n as number) >= 0 && (n as number) < GUIDE_LOOK ? (n as number) : 0);

/** Un salon : lobby, puis parties successives. Le serveur est le seul à décider de tout. */
export class WoyoRoom extends Room {
  maxClients = CFG.maxPlayers; maxMessagesPerSecond = 80; patchRate = null; autoBatchMessages = true;
  private players = new Map<string, LobbyPlayer & { chatAt: number }>();
  private host = ''; private isPrivate = false; private map = 'musee'; private fill = 8;
  /** Voix : qui écoute, et quand chacun a parlé pour la dernière fois. Rien n'est conservé. */
  private hears = new Set<string>(); private spoke = new Map<string, { at: number; budget: number; told: number }>();
  private phase: Lobby['state'] = 'lobby'; private count = 0; private sim: Sim | BoroSim | null = null; private acc = 0; private endIn = 0;
  /** Manches jouées comme policier : chacun son tour, bots compris. */
  private turns = new Map<string, number>(); private chars = new CharEncoder(); private enc = new Map<string, ClientEncoder>();

  async onCreate(o: Partial<JoinOpts>) {
    this.roomId = code(); this.isPrivate = !!o?.isPrivate; if (this.isPrivate) await this.setPrivate(true);
    await this.setMetadata({ map: MAPS[this.map].name });
    const on = (t: string, f: (c: Client, p: LobbyPlayer & { chatAt: number }, m: any) => void) => this.onMessage(t, (c: Client, m: any) => { const p = this.players.get(c.sessionId); if (p) f(c, p, m); });
    on('ready', (_, p, m) => { if (this.phase === 'lobby') { p.ready = !!m; this.sync(); } });
    on('look', (_, p, m) => { p.look = okLook(m); this.sync(); });
    on('opts', (c, _, m) => { if (c.sessionId !== this.host || this.phase !== 'lobby') return; if (typeof m?.map === 'string' && (m.map === BORO || Object.hasOwn(MAPS, m.map))) { this.map = m.map; void this.setMetadata({ map: m.map === BORO ? BORO_NAME : MAPS[m.map].name }); } if (Number.isInteger(m?.fill)) this.fill = Math.max(0, Math.min(CFG.maxPlayers, m.fill)); this.sync(); });
    on('start', (c) => { if (c.sessionId === this.host) this.tryStart(c); });
    on('in', (c, _, m) => { this.sim?.input(c.sessionId, unpackInputs(m)); });
    on('act', (c, _, m) => { if (m && typeof m === 'object') this.sim?.act(c.sessionId, m); });
    on('chat', (c, p, m) => {
      const text = cleanText(m), now = Date.now(); if (!text || now - p.chatAt < 700) return; p.chatAt = now;
      const role = this.sim && !this.sim.result ? this.sim.byKey.get(c.sessionId)?.p?.role : undefined;
      for (const o of this.clients) if (!role || this.sim!.byKey.get(o.sessionId)?.p?.role === role) o.send('chat', { from: p.name, text, team: role });
    });
    on('vl', (c, _, m) => { if (m === true) this.hears.add(c.sessionId); else this.hears.delete(c.sessionId); });
    on('v', (c, _, m) => this.voice(c, m));
    this.onMessage('*', () => {});
    let last = performance.now(); // notre propre horloge : celle du salon avance aussi en dehors de cette boucle
    this.setTimestep(() => { const t = performance.now(); this.update((t - last) / 1000); last = t; }, 1000 * DT);
  }

  onJoin(c: Client, o: Partial<JoinOpts>) {
    this.players.set(c.sessionId, { id: c.sessionId, name: cleanName(o?.name), look: okLook(o?.look), ready: false, online: true, chatAt: 0 });
    this.turns.set(c.sessionId, Math.min(...this.turns.values(), 99) % 99); // un nouveau venu ne passe pas devant les autres
    if (!this.host) this.host = c.sessionId; this.sync();
  }
  /** Coupure réseau : un bot tient la place pendant 40 secondes. */
  async onDrop(c: Client) { const p = this.players.get(c.sessionId); if (p) p.online = false; this.sim?.setBot(c.sessionId, true); this.sync(); try { await this.allowReconnection(c, 40); } catch { /* onLeave prend le relais */ } }
  onReconnect(c: Client) { this.enc.delete(c.sessionId); // il lui faut un état complet
    const p = this.players.get(c.sessionId); if (p) p.online = true; this.sim?.setBot(c.sessionId, false); this.sync(); }
  onLeave(c: Client) {
    this.players.delete(c.sessionId); this.turns.delete(c.sessionId); this.hears.delete(c.sessionId); this.spoke.delete(c.sessionId); this.sim?.setBot(c.sessionId, true);
    if (this.host === c.sessionId) this.host = [...this.players.values()].find((p) => p.online)?.id ?? [...this.players.keys()][0] ?? ''; this.sync();
  }

  /** Relaie un paquet de voix aux seuls joueurs de la même équipe. Hors partie, rien ne passe. */
  private voice(c: Client, b: unknown) {
    const s = this.sim, me = s?.byKey.get(c.sessionId); if (!s || s.result || !me?.p || !(b instanceof Uint8Array) || b.length !== VOICE_BYTES) return;
    const now = performance.now(), v = this.spoke.get(c.sessionId) ?? { at: -1e9, budget: 12, told: -1e9 }; this.spoke.set(c.sessionId, v);
    v.budget = Math.min(12, v.budget + ((now - v.at) / 1000) * 20); // 17 paquets par seconde suffisent à une voix
    const role = me.p.role; if (now - v.at > 500) { let n = 0; for (const [k, o] of this.spoke) if (k !== c.sessionId && now - o.at < 500 && s.byKey.get(k)?.p?.role === role) n++; if (n >= VOICE_SPEAKERS) { if (now - v.told > 4000) { v.told = now; c.send('note', 'Trois personnes parlent déjà, attends un peu.'); } return; } }
    if (v.budget < 1) return; v.budget -= 1; v.at = now;
    for (const o of this.clients) if (o !== c && this.hears.has(o.sessionId) && s.byKey.get(o.sessionId)?.p?.role === role && ((o.ref as { bufferedAmount?: number })?.bufferedAmount ?? 0) < 24000) o.send('v', [me.id, b]);
  }

  private sync() {
    const l: Lobby = { code: this.roomId, host: this.host, isPrivate: this.isPrivate, map: this.map, fill: this.fill, state: this.phase, count: Math.ceil(this.count), players: [...this.players.values()].map(({ chatAt: _, ...p }) => p) };
    this.broadcast('lobby', l);
  }
  private tryStart(c: Client) {
    if (this.phase !== 'lobby') return; const wait = [...this.players.values()].filter((p) => p.online && !p.ready && p.id !== this.host);
    if (wait.length) return c.send('note', `On attend encore : ${wait.map((p) => p.name).join(', ')}`);
    if (Math.max(this.players.size, this.fill) < 2) return c.send('note', 'Il faut au moins 2 participants. Invite un ami ou ajoute des bots.');
    this.phase = 'count'; this.count = 3; void this.lock(); this.sync();
  }
  private begin() {
    const seats: Seat[] = [...this.players.values()].map((p) => ({ key: p.id, name: p.name, bot: !p.online, look: p.look, turns: this.turns.get(p.id) ?? 0 }));
    const used = new Set(seats.map((s) => s.name)), names = BOT_NAMES.filter((n) => !used.has(n));
    for (let i = 0; seats.length < this.fill; i++) seats.push({ key: 'bot' + i, name: names[i % names.length], bot: true, look: randomInt(GUIDE_LOOK), turns: this.turns.get('bot' + i) ?? 0 });
    this.sim = this.map === BORO ? new BoroSim(seats, randomInt(2 ** 31)) : new Sim(MAPS[this.map], seats, randomInt(2 ** 31)); for (const c of this.sim.cops) this.turns.set(c.p!.key, (this.turns.get(c.p!.key) ?? 0) + 1); this.chars = new CharEncoder(); this.enc.clear(); this.phase = 'game'; this.endIn = 0; this.sync();
  }

  private update(dt: number) {
    if (this.phase === 'count') { const a = Math.ceil(this.count); this.count -= dt; if (this.count <= 0) this.begin(); else if (Math.ceil(this.count) !== a) this.sync(); return; }
    const s = this.sim; if (!s) return; this.acc = Math.min(this.acc + dt, 0.25);
    while (this.acc >= DT) {
      this.acc -= DT; const done = !!s.result; s.tick(DT);
      if (s.result && !done) { for (const c of this.clients) c.send('result', { ...s.result, scores: s.result.scores }); this.endIn = 5; }
      if (s.tickN % SNAP_EVERY === 0) { const pub = s.publicSnap(); this.chars.encode(pub.e); for (const c of this.clients) { let k = this.enc.get(c.sessionId); if (!k) this.enc.set(c.sessionId, (k = new ClientEncoder())); c.send('s', k.encode(pub.t, this.chars, pub, s.me(c.sessionId))); const ev = s.eventsFor(c.sessionId); if (ev.length) c.send('ev', ev); } s.clearOut(); }
    }
    if (this.endIn > 0 && (this.endIn -= dt) <= 0) { this.sim = null; this.phase = 'lobby'; for (const p of this.players.values()) p.ready = false; void this.unlock(); this.sync(); }
  }
}
