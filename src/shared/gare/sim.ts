import { DT } from '../config';
import { EMOTES, FLAG, PHRASES, animId, type Action, type Anim, type Body, type GameEvent, type Input, type Me, type Snap } from '../types';
import { GARE, TANTIE, balle, presEtal, quaiDe, stepBalle, stepGare } from './gare';

/** Un cornet se garde douze secondes en main. */
const CORNET = 12, SERVI = ['Voilà, bien chaud !', 'Mange bien hein !', 'C’est cadeau !', 'Reviens me voir !'];

const r2 = (v: number) => Math.round(v * 100) / 100;
interface Gars { id: number; key: string; name: string; look: number; b: Required<Body>; seq: number; queue: Input[]; last: Input | null; dance: boolean; anim: Anim; animT: number; sayT: number; /** le cornet est fini à cette heure-là */ cornet: number }
/** La vie de la gare. Tourne sur le serveur entre deux parties ; on y entre et on en sort à tout moment. */
export class GareSim {
  tickN = 0; readonly balle = balle(); private tapeT = 0; private servis = 0; byKey = new Map<string, Gars>(); private out: GameEvent[] = [];
  constructor(readonly quais: string[]) {}
  /** Rend vrai si le joueur vient d'arriver. */
  add(key: string, name: string, look: number) {
    if (this.byKey.has(key)) return false; const pris = new Set([...this.byKey.values()].map((c) => c.id)); let id = 1; while (pris.has(id)) id++;
    const n = id - 1, k = n % 8, x = GARE.x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.15, z = GARE.z - 3.4 - Math.floor(n / 8) * 1.2;
    this.byKey.set(key, { id, key, name, look, b: { x, y: 0, z, vy: 0, yaw: 0, vx: 0, vz: 0, stun: 0 }, seq: 0, queue: [], last: null, dance: false, anim: 'wave', animT: 1.4, sayT: 0, cornet: 0 }); return true;
  }
  /** Coupure réseau : il reste à sa place, immobile, jusqu'à son retour. */
  fige(key: string) { const c = this.byKey.get(key); if (c) { c.queue = []; c.last = null; } }
  remove(key: string) { return this.byKey.delete(key); }
  input(key: string, l: Input[]) { const c = this.byKey.get(key); if (!c) return; for (const i of l) if (i.seq > c.seq && i.seq > (c.queue.at(-1)?.seq ?? 0)) c.queue.push(i); while (c.queue.length > 6) { const o = c.queue.shift()!; c.queue[0].jump ||= o.jump; } }
  act(key: string, a: Action) {
    const c = this.byKey.get(key), T = this.tickN * DT; if (!c) return;
    if (a.a === 'phrase' && Number.isInteger(a.i) && PHRASES[a.i]) { if (T - c.sayT > 1.2) { c.sayT = T; this.say(key, PHRASES[a.i]); } } else if (a.a === 'use') { if (presEtal(c.b.x, c.b.z) && T > c.cornet) { c.cornet = T + CORNET; c.dance = true; c.animT = 0; this.out.push({ t: 'say', id: TANTIE.id, text: SERVI[this.servis++ % SERVI.length] }, { t: 'sfx', s: 'miam', x: TANTIE.x, z: TANTIE.z }); } else { c.dance = !c.dance; c.animT = 0; } }
    else if (a.a === 'emote' && Number.isInteger(a.i) && EMOTES[a.i]) { c.dance = a.i === 0; if (a.i) { c.anim = EMOTES[a.i].anim; c.animT = EMOTES[a.i].dur; } }
  }
  /** Une phrase ou un message écrit, en bulle au-dessus de la tête. */
  say(key: string, text: string) { const c = this.byKey.get(key); if (c) this.out.push({ t: 'say', id: c.id, text }); }
  quai(key: string) { const c = this.byKey.get(key); return c ? quaiDe(c.b.x, c.b.z) : -1; }
  votes() { const v = this.quais.map(() => 0); for (const k of this.byKey.keys()) { const q = this.quai(k); if (q >= 0) v[q]++; } return v; }
  tick() {
    this.tickN++; const L = [...this.byKey.values()];
    for (const c of L) { c.animT = Math.max(0, c.animT - DT); const i = c.queue.shift() ?? null; if (i) { c.seq = i.seq; c.last = i; } const m = i ?? (c.last ? { ...c.last, jump: false } : null); if (m && (Math.hypot(m.mx, m.mz) > 0.05 || m.jump)) { c.dance = false; c.animT = 0; } stepGare(c.b, m?.mx ?? 0, m?.mz ?? 0, !!m?.jump); }
    for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const a = L[i].b, b = L[j].b, dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d > 0.5 || Math.abs(a.y - b.y) > 0.8) continue; const k = (0.5 - d) * 0.25, ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0; a.x += ux * k; a.z += uz * k; b.x -= ux * k; b.z -= uz * k; }
    if (stepBalle(this.balle, L.map((c) => c.b)) > 3 && this.tickN - this.tapeT > 8) { this.tapeT = this.tickN; this.out.push({ t: 'sfx', s: 'balle', x: this.balle.x, z: this.balle.z }); }
  }
  private animOf(c: Gars): Anim { const m = c.last; if (c.b.y > 0.05) return 'jump'; if (m && Math.hypot(m.mx, m.mz) > 0.05) return 'run'; return c.animT > 0 ? c.anim : c.dance ? 'dance' : 'idle'; }
  publicSnap(): Omit<Snap, 'me'> {
    const e: number[] = [], votes = this.votes(), n = this.byKey.size; for (const c of this.byKey.values()) e.push(c.id, c.look, c.b.x, c.b.y, c.b.z, c.b.yaw, animId(this.animOf(c)), c.cornet > this.tickN * DT ? FLAG.cornet : 0);
    return { t: this.tickN, ph: 'play', left: 0, e, dark: false, cell: false, alarm: false, dance: false, alive: n, quota: 1, sealed: false, pris: [], total: n, errs: 0, maxErrs: 0, cops: [], gare: { quais: this.quais, votes, balle: [r2(this.balle.x), r2(this.balle.y), r2(this.balle.z)] } };
  }
  me(key: string): Me | null { const c = this.byKey.get(key); if (!c) return null; return { ...c.b, id: c.id, role: 'faux', seq: c.seq, lock: false, prisoner: false, susp: 0, key: false, mates: [...this.byKey.values()].filter((o) => o !== c).map((o) => [o.id, o.name]), cool: 0, camp: 0, clues: [], frozen: false, gare: { dance: c.dance, quai: this.quai(key), etal: presEtal(c.b.x, c.b.z) && this.tickN * DT > c.cornet } }; }
  eventsFor() { return this.out; }
  clearOut() { this.out = []; }
}
