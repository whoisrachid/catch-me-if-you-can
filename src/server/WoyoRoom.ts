import { Room, type Client } from '@colyseus/core';
import { randomInt } from 'node:crypto';
import { CFG, DT, SNAP_EVERY } from '../shared/config';
import { CharEncoder, ClientEncoder, unpackInputs } from '../shared/codec';
import { GUIDE_LOOK } from '../shared/looks';
import { Departs, JEUX } from '../shared/gare/gare';
import { GareSim } from '../shared/gare/sim';
import { MAPS } from '../shared/maps';
import { BOT_NAMES, cleanName, cleanText, type JoinOpts, type Lobby, type LobbyPlayer } from '../shared/protocol';
import { VOICE_BYTES, VOICE_SALON, VOICE_SPEAKERS } from '../shared/voice';
import { isMini, newMini, type MiniSim } from '../shared/minis';
import { SKINS, emoOf, encaisse, isSkin, plain, skinOf, type Manche } from '../shared/krikas';
import { idDe, lireCompte, lisCode, modifier, ouvert } from './comptes';
import { LIBRES, type Action, type Me, type Snap } from '../shared/types';
import { Sim, type Seat } from '../shared/sim/sim';

const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const code = () => Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
const okLook = (n: unknown) => (Number.isInteger(n) && (n as number) >= 0 && (n as number) < GUIDE_LOOK ? (n as number) : 0);
/** `own` : skins possédés. `moves` : gestes pendant la manche, pour ne pas payer quelqu'un d'absent. */
type Joueur = LobbyPlayer & { chatAt: number; compte: string; own: string[]; /** emotes possédées, et dernière relecture du compte */ emos: string[]; luAt: number; moves: number };
const bouge = (l: { mx: number; mz: number; jump: boolean }[]) => l.some((i) => i.mx || i.mz || i.jump);

/** Un salon : lobby, puis parties successives. Le serveur est le seul à décider de tout. */
export class WoyoRoom extends Room {
  maxClients = CFG.maxPlayers; maxMessagesPerSecond = 80; patchRate = null; autoBatchMessages = true;
  private players = new Map<string, Joueur>();
  private host = ''; private isPrivate = false; private map = 'musee'; private lieu = 'hasard'; private fill = 8;
  /** Entre deux parties : la gare, ses quatre quais, et ceux qui viendront ensuite. */
  private departs = new Departs(JEUX, (n) => randomInt(n)); private gare: GareSim | null = null; private force = false;
  /** Voix : qui écoute, et quand chacun a parlé pour la dernière fois. Rien n'est conservé. */
  private hears = new Set<string>(); private spoke = new Map<string, { at: number; budget: number; told: number }>();
  private voix = VOICE_SALON; private phase: Lobby['state'] = 'lobby'; private count = 0; private sim: Sim | MiniSim | null = null; private acc = 0; private endIn = 0;
  /** Manches jouées comme policier : chacun son tour, bots compris. */
  private turns = new Map<string, number>(); private chars = new CharEncoder(); private enc = new Map<string, ClientEncoder>();

  async onCreate(o: Partial<JoinOpts>) {
    this.roomId = code(); this.isPrivate = !!o?.isPrivate; if (this.isPrivate) await this.setPrivate(true);
    this.ouvre(); await this.setMetadata({ map: 'Nouveau salon' });
    const on = (t: string, f: (c: Client, p: Joueur, m: any) => void) => this.onMessage(t, (c: Client, m: any) => { const p = this.players.get(c.sessionId); if (p) f(c, p, m); });
    on('la', (c, p, m) => { p.la = !!m; this.place(p); this.enc.delete(c.sessionId); this.sync(); });
    on('look', (_, p, m) => void this.look(p, m));
    on('opts', (c, _, m) => { if (c.sessionId !== this.host || this.phase !== 'lobby') return; if (m?.lieu === 'hasard' || (typeof m?.lieu === 'string' && Object.hasOwn(MAPS, m.lieu))) this.lieu = m.lieu; if (Number.isInteger(m?.fill)) this.fill = Math.max(0, Math.min(CFG.maxPlayers, m.fill)); this.sync(); });
    on('start', (c) => { if (c.sessionId === this.host) this.tryStart(c); });
    on('in', (c, p, m) => { const l = unpackInputs(m); if (bouge(l)) p.moves++; (this.sim ?? this.gare)?.input(c.sessionId, l); });
    on('act', (c, p, m) => { if (m && typeof m === 'object') { if (m.a === 'emote' && m.i >= LIBRES) return void this.emote(p, m); p.moves++; (this.sim ?? this.gare)?.act(c.sessionId, m); } });
    on('chat', (c, p, m) => {
      const text = cleanText(m), now = Date.now(); if (!text || now - p.chatAt < 700) return; p.chatAt = now;
      const role = this.sim && !this.sim.result ? this.sim.byKey.get(c.sessionId)?.p?.role : undefined;
      this.gare?.say(c.sessionId, text);
      for (const o of this.clients) if (!role || this.sim!.byKey.get(o.sessionId)?.p?.role === role) o.send('chat', { from: p.name, text, team: role });
    });
    on('vl', (c, _, m) => { if (m === true) this.hears.add(c.sessionId); else this.hears.delete(c.sessionId); });
    on('v', (c, _, m) => this.voice(c, m));
    this.onMessage('*', () => {});
    let last = performance.now(); // notre propre horloge : celle du salon avance aussi en dehors de cette boucle
    this.setTimestep(() => { const t = performance.now(); this.update((t - last) / 1000); last = t; }, 1000 * DT);
  }

  async onJoin(c: Client, o: Partial<JoinOpts>) {
    // un compte n'est assis qu'une fois par salon ; base muette ou code inconnu : on joue quand même, sans krikas
    const code = lisCode(o?.code), id = code && ouvert() ? idDe(code) : '', k = id ? await Promise.race([lireCompte(id).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 3000))]) : null, mine = k && ![...this.players.values()].some((p) => p.compte === id);
    const p: Joueur = { id: c.sessionId, name: cleanName(o?.name), look: 0, la: false, online: true, v: this.voix++, chatAt: 0, compte: mine ? id : '', own: mine ? k.own : [], emos: mine ? k.emos ?? [] : [], luAt: 0, moves: 0 }; p.look = this.allowed(p, o?.look); this.players.set(c.sessionId, p);
    this.turns.set(c.sessionId, Math.min(...this.turns.values(), 99) % 99); // un nouveau venu ne passe pas devant les autres
    if (!this.host) this.hote(c.sessionId); this.sync();
  }
  /** Un skin ne se porte que si on le possède. */
  private allowed(p: Joueur, n: unknown) { return Number.isInteger(n) && isSkin(n as number) ? (p.own.includes(skinOf(n as number)!.id) ? (n as number) : plain(n as number)) : okLook(n); }
  /** Un skin acheté pendant qu'on est dans le salon : on relit le compte avant de refuser. */
  private async look(p: Joueur, m: unknown) { if (p.compte && Number.isInteger(m) && isSkin(m as number) && !p.own.includes(SKINS[(m as number) - 64].id)) p.own = (await lireCompte(p.compte).catch(() => null))?.own ?? p.own; p.look = this.allowed(p, m); const g = this.gare?.byKey.get(p.id); if (g) g.look = p.look; this.sync(); }
  /** Une emote achetée ne se joue que si on la possède. Achetée à l'instant : on relit le compte, au plus toutes les 3 s. */
  private async emote(p: Joueur, m: Action & { a: 'emote' }) {
    const e = emoOf(m.i); if (!e || !p.compte) return; if (!p.emos.includes(e.id)) { const now = Date.now(); if (now - p.luAt < 3000) return; p.luAt = now; p.emos = (await lireCompte(p.compte).catch(() => null))?.emos ?? p.emos; if (!p.emos.includes(e.id)) return; }
    (this.sim ?? this.gare)?.act(p.id, { a: 'emote', i: m.i });
  }
  /** Coupure réseau : un bot tient la place pendant 40 secondes. */
  async onDrop(c: Client) { const p = this.players.get(c.sessionId); if (p) { p.online = false; this.gare?.fige(p.id); } this.sim?.setBot(c.sessionId, true); this.sync(); try { await this.allowReconnection(c, 40); } catch { /* onLeave prend le relais */ } }
  onReconnect(c: Client) { this.enc.delete(c.sessionId); // il lui faut un état complet
    const p = this.players.get(c.sessionId); if (p) p.online = true; this.sim?.setBot(c.sessionId, false); this.sync(); }
  onLeave(c: Client) {
    const p = this.players.get(c.sessionId); if (p) { p.la = false; this.place(p); }
    this.players.delete(c.sessionId); this.turns.delete(c.sessionId); this.hears.delete(c.sessionId); this.spoke.delete(c.sessionId); this.sim?.setBot(c.sessionId, true);
    if (this.host === c.sessionId) this.hote([...this.players.values()].find((p) => p.online)?.id ?? [...this.players.keys()][0] ?? ''); this.sync();
  }

  /** Relaie un paquet de voix. En partie : à la même équipe seulement. Au salon et une fois la manche finie : à tout le monde. */
  private voice(c: Client, b: unknown) {
    const s = this.sim && !this.sim.result ? this.sim : null, p = this.players.get(c.sessionId), me = s?.byKey.get(c.sessionId); if (!p || (s && !me?.p) || !(b instanceof Uint8Array) || b.length !== VOICE_BYTES) return;
    const now = performance.now(), v = this.spoke.get(c.sessionId) ?? { at: -1e9, budget: 12, told: -1e9 }; this.spoke.set(c.sessionId, v);
    v.budget = Math.min(12, v.budget + ((now - v.at) / 1000) * 20); // 17 paquets par seconde suffisent à une voix
    const role = me?.p?.role, avec = (k: string) => !s || s.byKey.get(k)?.p?.role === role; if (now - v.at > 500) { let n = 0; for (const [k, o] of this.spoke) if (k !== c.sessionId && now - o.at < 500 && avec(k)) n++; if (n >= VOICE_SPEAKERS) { if (now - v.told > 4000) { v.told = now; c.send('note', 'Trois personnes parlent déjà, attends un peu.'); } return; } }
    if (v.budget < 1) return; v.budget -= 1; v.at = now;
    for (const o of this.clients) if (o !== c && this.hears.has(o.sessionId) && avec(o.sessionId) && ((o.ref as { bufferedAmount?: number })?.bufferedAmount ?? 0) < 24000) o.send('v', [me ? me.id : p.v, b]);
  }

  private sync() {
    const l: Lobby = { code: this.roomId, host: this.host, isPrivate: this.isPrivate, map: this.map, fill: this.fill, lieu: this.lieu, force: this.force, state: this.phase, count: Math.ceil(this.count), players: [...this.players.values()].map(({ id, name, look, la, online, v }) => ({ id, name, look, la, online, v })) };
    this.broadcast('lobby', l);
  }
  private hote(id: string) { this.host = id; const n = this.players.get(id)?.name; if (n) void this.setMetadata({ map: `Salon de ${n}` }); }
  /** Quatre gbakas arrivent. Les joueurs y entrent à mesure qu'ils quittent leurs résultats. */
  private ouvre() { this.gare = new GareSim(this.departs.suivants()); for (const p of this.players.values()) this.place(p); this.neuf(); }
  /** Un personnage entre dans la gare ou en sort : on renvoie un état complet, sinon son fantôme resterait affiché. */
  private place(p: Joueur) { const g = this.gare; if (g && (p.la ? g.add(p.id, p.name, p.look) : g.remove(p.id))) this.neuf(); }
  private neuf() { this.chars = new CharEncoder(); this.enc.clear(); }
  /** Tout le monde est devant un gbaka : on part sans que personne n'ait à cliquer. Seul, on attend du monde ou l'on lance soi-même. */
  private get complet() { const L = [...this.players.values()].filter((p) => p.online); return L.length > 1 && L.every((p) => p.la && this.gare!.quai(p.id) >= 0); }
  private decompte(force: boolean) { this.force = force; this.phase = 'count'; this.count = force ? 3 : 5; void this.lock(); this.sync(); }
  private tryStart(c: Client) {
    if (this.phase !== 'lobby') { if (this.phase === 'count' && !this.force) { this.force = true; this.count = Math.min(this.count, 3); this.sync(); } return; }
    if (Math.max(this.players.size, this.fill) < 2) return c.send('note', 'Il faut au moins 2 participants. Invite un ami ou ajoute des bots.'); this.decompte(true);
  }
  /** Le gbaka le plus rempli part. À égalité, ou si personne n'a choisi, le sort décide. */
  private begin() {
    const v = this.gare!.votes(), top = Math.max(...v), ex = this.gare!.quais.filter((_, i) => v[i] === top), jeu = ex[randomInt(ex.length)], L = Object.keys(MAPS); this.map = jeu === 'cache' ? (this.lieu === 'hasard' ? L[randomInt(L.length)] : this.lieu) : jeu; this.gare = null;
    const seats: Seat[] = [...this.players.values()].map((p) => ({ key: p.id, name: p.name, bot: !p.online, look: p.look, turns: this.turns.get(p.id) ?? 0 }));
    const used = new Set(seats.map((s) => s.name)), names = BOT_NAMES.filter((n) => !used.has(n));
    for (let i = 0; seats.length < this.fill; i++) seats.push({ key: 'bot' + i, name: names[i % names.length], bot: true, look: randomInt(GUIDE_LOOK), turns: this.turns.get('bot' + i) ?? 0 });
    for (const p of this.players.values()) p.moves = 0;
    this.sim = isMini(this.map) ? newMini(this.map, seats, randomInt(2 ** 31)) : new Sim(MAPS[this.map], seats, randomInt(2 ** 31)); for (const c of this.sim.cops) this.turns.set(c.p!.key, (this.turns.get(c.p!.key) ?? 0) + 1); this.neuf(); this.phase = 'game'; this.endIn = 0; this.sync();
  }

  /** Fin de manche : chacun touche ses krikas, calculés ici et nulle part ailleurs. */
  private pay(s: Sim | MiniSim) {
    const r = s.result!, L = [...this.players.values()].filter((p) => p.online && p.moves >= 3 && s.byKey.get(p.id)), jeu = r.mini ? (r.mini.kind as Manche['jeu']) : 'cache';
    for (const p of L) {
      if (!p.compte) continue; const c = s.byKey.get(p.id)!, client = this.clients.find((x) => x.sessionId === p.id), O = r.mini?.order ?? [], i = O.findIndex((o) => o.id === c.id), q = s instanceof Sim ? s.byKey.get(p.id)!.p! : null; if (r.mini && i < 0) continue;
      const m: Manche = { jeu, rank: i + 1, n: O.length, win: q ? q.role === r.winner : i === 0, val: q ? +(q.role === 'police' ? q.arrests >= 2 : !q.prisoner) : jeu === 'manawa' && !/^\d/.test(O[i].val) ? -1 : parseInt(O[i].val) || 0, humans: L.length, prive: this.isPrivate };
      modifier(p.compte, (k) => encaisse(k, m)).then((x) => { if (!x) return; p.own = x.c.own; p.emos = x.c.emos ?? []; client?.send('gain', x.r); }).catch((e) => { console.error('Krikas :', e.message); client?.send('note', 'Tes krikas de cette manche n’ont pas pu être enregistrés.'); });
    }
  }

  private montre(c: Client, pub: Omit<Snap, 'me'>, me: Me | null) { let k = this.enc.get(c.sessionId); if (!k) this.enc.set(c.sessionId, (k = new ClientEncoder())); c.send('s', k.encode(pub.t, this.chars, pub, me)); }
  private update(dt: number) {
    const g = this.gare; if (g) {
      this.acc = Math.min(this.acc + dt, 0.25); while (this.acc >= DT) { this.acc -= DT; g.tick(); if (g.tickN % SNAP_EVERY === 0) { const pub = g.publicSnap(), ev = g.eventsFor(); this.chars.encode(pub.e); for (const c of this.clients) { if (!g.byKey.has(c.sessionId)) continue; this.montre(c, pub, g.me(c.sessionId)); if (ev.length) c.send('ev', ev); } g.clearOut(); } }
      if (this.phase === 'lobby') { if (this.complet) this.decompte(false); return; }
      if (!this.force && !this.complet) { this.phase = 'lobby'; void this.unlock(); this.sync(); return; } // quelqu'un est ressorti d'un cercle
      const a = Math.ceil(this.count); this.count -= dt; if (this.count <= 0) this.begin(); else if (Math.ceil(this.count) !== a) this.sync(); return;
    }
    const s = this.sim; if (!s) return; this.acc = Math.min(this.acc + dt, 0.25);
    while (this.acc >= DT) {
      this.acc -= DT; const done = !!s.result; s.tick(DT);
      if (s.result && !done) { for (const c of this.clients) c.send('result', { ...s.result, scores: s.result.scores }); this.endIn = 5; this.pay(s); }
      if (s.tickN % SNAP_EVERY === 0) { const pub = s.publicSnap(); this.chars.encode(pub.e); for (const c of this.clients) { this.montre(c, pub, s.me(c.sessionId)); const ev = s.eventsFor(c.sessionId); if (ev.length) c.send('ev', ev); } s.clearOut(); }
    }
    if (this.endIn > 0 && (this.endIn -= dt) <= 0) { this.sim = null; this.phase = 'lobby'; this.ouvre(); void this.unlock(); this.sync(); }
  }
}
