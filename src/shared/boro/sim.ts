import { DT } from '../config';
import { Rng } from '../rng';
import { EMOTES, FLAG, PHRASES, animId, posee, type Action, type Anim, type Body, type GameEvent, type Input, type Me, type Result, type Snap } from '../types';
import type { Seat } from '../sim/sim';
import { B, BORO, ROOF, forceAt, makeRoad, obstacleZ, offRoof, stepRoof, type RoadEv } from './road';

interface Rider {
  id: number; key: string; name: string; bot: boolean; human: boolean; look: number; b: Required<Body>; seq: number; queue: Input[]; last: Input | null; p: { role: 'faux' };
  dance: boolean; style: number; total: number; cd: number; hang: number; taps: number; used: boolean; out: number; pushes: number; by: { id: number; t: number } | null; anim: Anim; animT: number; sayT: number;
  ai: { skill: number; plan: 'danse' | 'chasse' | 'calme'; until: number; tx: number; tz: number; jumped: number; tap: number };
}
const FALL = ['est descendu sans ticket !', 'a raté son arrêt !', 'est parti acheter garba !', 'a voulu trop faire !', 'finit à pied !', 'a pris drap devant tout le quartier !'];
const CRIES = { virage: ['Ça tourne, tenez-vous !', 'Virage oh !'], frein: ['Chauffeur, doucement !', 'Il freine !'], gaz: ['Chauffeur, faut chauffer !', 'Il accélère !'], bosse: ['Dos d’âne !', 'Ça va sauter !'], branche: ['Manguier devant !', 'Attention la branche !'] } as const;

/** Les règles du minijeu. Le serveur (ou l'entraînement) en est le seul juge. */
export class BoroSim {
  tickN = 0; result: Result | null = null; riders: Rider[] = []; byKey = new Map<string, Rider>(); readonly cops: { p?: { key: string } }[] = [];
  readonly road: RoadEv[]; private rng: Rng; private out: { ev: GameEvent; to?: string }[] = []; private ended = 0; private rushing = false; private cried = new Set<number>();
  constructor(seats: Seat[], seed: number) {
    this.rng = new Rng(seed); this.road = makeRoad(this.rng); const r = this.rng, mix = r.shuffle(seats.map((_, i) => i)).sort((a, b) => +seats[a].bot - +seats[b].bot) /* les vrais joueurs à l'arrière : rien ne leur cache la vue */, order: number[] = [], rows = Math.ceil(seats.length / 3);
    mix.forEach((i, k) => (order[i] = k));
    seats.forEach((s, i) => {
      const k = order[i], x = ROOF.x + ((k % 3) - 1) * 1.35, z = ROOF.z + (rows > 1 ? (Math.floor(k / 3) / (rows - 1) - 0.5) * Math.min(9, rows * 1.8) : 0);
      const c: Rider = { id: i + 1, key: s.key, name: s.name, bot: s.bot, human: !s.bot, look: s.look, b: { x, y: 0, z, vy: 0, yaw: 0, vx: 0, vz: 0, stun: 0 }, seq: 0, queue: [], last: null, p: { role: 'faux' }, dance: false, style: 0, total: 0, cd: 0, hang: 0, taps: 0, used: false, out: 0, pushes: 0, by: null, anim: 'idle', animT: 0, sayT: 0, ai: { skill: r.range(0.5, 1), plan: 'calme', until: 0, tx: x, tz: z, jumped: -1, tap: 0 } };
      this.riders.push(c); this.byKey.set(s.key, c);
    });
    this.emit({ t: 'sfx', s: 'klaxon', x: ROOF.x, z: ROOF.z + 8 });
  }
  get t() { return this.tickN * DT; }
  private emit(ev: GameEvent, to?: string) { this.out.push({ ev, to }); }
  private get alive() { return this.riders.filter((c) => !c.out); }

  input(key: string, l: Input[]) { const c = this.byKey.get(key); if (!c || c.bot) return; for (const i of l) if (i.seq > c.seq && i.seq > (c.queue.at(-1)?.seq ?? 0)) c.queue.push(i); while (c.queue.length > 6) { const o = c.queue.shift()!; c.queue[0].jump ||= o.jump; } }
  setBot(key: string, bot: boolean) { const c = this.byKey.get(key); if (!c) return; c.bot = bot; c.queue = []; c.last = null; }
  act(key: string, a: Action) {
    const c = this.byKey.get(key); if (!c || c.bot || this.result) return;
    if (a.a === 'phrase' && Number.isInteger(a.i) && PHRASES[a.i]) { if (this.t - c.sayT > 1.2) { c.sayT = this.t; this.emit({ t: 'say', id: c.id, text: PHRASES[a.i] }); } return; }
    if (c.out) return;
    if (c.hang) { if (a.a === 'use' || a.a === 'alt') this.tap(c); return; }
    if (a.a === 'use') this.setDance(c); else if (a.a === 'alt') this.push(c);
    else if (a.a === 'emote' && Number.isInteger(a.i) && EMOTES[a.i]) { if (a.i === 0) this.setDance(c); else { c.dance = false; c.anim = EMOTES[a.i].anim; c.animT = EMOTES[a.i].dur; } }
  }
  private setDance(c: Rider) { if (c.b.stun > this.t || c.b.y > 0) return; c.dance = true; c.animT = 0; }
  private tap(c: Rider) { if (++c.taps < B.hangNeed) return; c.hang = 0; const b = c.b; b.x = ROOF.x + Math.max(-ROOF.w + 0.55, Math.min(ROOF.w - 0.55, b.x - ROOF.x)); b.z = ROOF.z + Math.max(-ROOF.l + 0.55, Math.min(ROOF.l - 0.55, b.z - ROOF.z)); b.y = b.vy = b.vx = b.vz = 0; this.emit({ t: 'sfx', s: 'unlock', x: b.x, z: b.z }); }

  private push(c: Rider) {
    const T = this.t; if (T < B.wait || c.cd > 0 || c.b.stun > T) return; const mega = c.style >= 100, fx = Math.sin(c.b.yaw), fz = Math.cos(c.b.yaw); let n = 0;
    c.cd = B.pushCd; c.dance = false; c.anim = mega ? 'cheer' : 'arrest'; c.animT = mega ? 0.8 : 0.4; if (mega) c.style = 0;
    for (const o of this.riders) {
      if (o === c || o.out || o.hang) continue; const dx = o.b.x - c.b.x, dz = o.b.z - c.b.z, d = Math.hypot(dx, dz) || 0.01; if (d > (mega ? B.megaR : B.pushReach) || Math.abs(o.b.y - c.b.y) > 0.7) continue; if (!mega && (dx * fx + dz * fz) / d < 0.3) continue;
      const v = mega ? B.megaV : B.pushV, ux = mega ? dx / d : fx * 0.6 + (dx / d) * 0.4, uz = mega ? dz / d : fz * 0.6 + (dz / d) * 0.4; o.b.vx += ux * v; o.b.vz += uz * v; o.b.stun = Math.max(o.b.stun, T + B.pushStun); if (mega) o.b.vy = Math.max(o.b.vy, 1.8); o.dance = false; o.by = { id: c.id, t: T }; n++;
    }
    if (n) c.pushes += n; this.emit({ t: 'sfx', s: mega ? 'mega' : n ? 'pousse' : 'cloth', x: c.b.x, z: c.b.z }); if (mega) this.emit({ t: 'say', id: c.id, text: 'C’est l’enjaillement !' });
  }

  tick(_dt = DT) {
    this.tickN++; const T = this.t; if (this.result) return; const [fx, fz] = forceAt(this.road, T), rough = Math.hypot(fx, fz) > 4;
    for (const e of this.road) if (!this.cried.has(e[0]) && e[2] - T < 1.6) { this.cried.add(e[0]); if (e[1] === 'frein' || e[1] === 'virage') this.emit({ t: 'sfx', s: 'crisse', x: ROOF.x, z: ROOF.z }); const s = this.rng.chance(0.4) ? this.rng.pick(this.alive.filter((c) => c.bot).concat(this.alive.slice(0, 1))) : null; if (s && T - s.sayT > 5) { s.sayT = T; this.emit({ t: 'say', id: s.id, text: this.rng.pick(CRIES[e[1]]) }); } }
    for (const c of this.riders) {
      if (c.out) { c.seq = c.queue.at(-1)?.seq ?? c.seq; c.queue = []; continue; }
      c.cd = Math.max(0, c.cd - DT); c.animT = Math.max(0, c.animT - DT);
      const i = c.bot ? this.think(c, T) : c.queue.shift() ?? null; if (i && !c.bot) { c.seq = i.seq; c.last = i; } const m = i ?? (c.last ? { ...c.last, jump: false } : null), b = c.b;
      if (c.hang) { if (i?.jump) this.tap(c); if (c.hang && T >= c.hang) this.fall(c); continue; }
      const go = !!m && Math.hypot(m.mx, m.mz) > 0.05; if (go || m?.jump || b.stun > T) { c.dance = false; if (posee(c.anim)) c.animT = 0; else if (go) c.animT = Math.min(c.animT, 0.4); }
      const hit = stepRoof(b, m?.mx ?? 0, m?.mz ?? 0, !!m?.jump, c.dance, T, this.road); if (hit) { c.dance = false; this.emit({ t: 'sfx', s: hit === 'bosse' ? 'boum' : 'pousse', x: b.x, z: b.z }); }
      if (c.dance && T > B.wait) { const g = B.styleRate * (rough ? 2 : 1) * DT; c.style = Math.min(100, c.style + g); c.total += g; }
      if (offRoof(b) && b.y <= 0) this.edge(c, T);
    }
    // on ne se traverse pas
    const L = this.riders.filter((c) => !c.out && !c.hang); for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const a = L[i].b, b = L[j].b, dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d > 0.56 || Math.abs(a.y - b.y) > 0.8) continue; const k = (0.56 - d) * 0.3, ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0; a.x += ux * k; a.z += uz * k; b.x -= ux * k; b.z -= uz * k; }
    this.finish(T);
  }
  private edge(c: Rider, T: number) {
    const b = c.b; b.y = b.vy = b.vx = b.vz = 0; c.dance = false; if (c.used) return this.fall(c); c.used = true; c.hang = T + B.hang; c.taps = 0; c.ai.tap = T + 0.6;
    const ox = Math.abs(b.x - ROOF.x) - ROOF.w, oz = Math.abs(b.z - ROOF.z) - ROOF.l; if (ox > oz) { b.x = ROOF.x + Math.sign(b.x - ROOF.x) * (ROOF.w + 0.22); b.yaw = b.x > ROOF.x ? -Math.PI / 2 : Math.PI / 2; } else { b.z = ROOF.z + Math.sign(b.z - ROOF.z) * (ROOF.l + 0.22); b.yaw = b.z > ROOF.z ? Math.PI : 0; }
    this.emit({ t: 'sfx', s: 'panic', x: b.x, z: b.z });
  }
  private fall(c: Rider) {
    c.out = this.t; c.hang = 0; c.dance = false; const by = c.by && this.t - c.by.t < 2.5 ? this.riders.find((o) => o.id === c.by!.id) : null;
    this.emit({ t: 'news', text: by ? `${by.name} a fait descendre ${c.name} !` : `${c.name} ${this.rng.pick(FALL)}` }); this.emit({ t: 'sfx', s: 'boo', x: c.b.x, z: c.b.z });
  }
  private ranked() { return [...this.riders].sort((a, b) => (b.out || 1e9) - (a.out || 1e9) || b.total - a.total); }
  private finish(T: number) {
    const n = this.alive.length, humans = this.riders.some((c) => c.human && !c.bot && !c.out), had = this.riders.some((c) => c.human && !c.bot); let why = '';
    if (n <= 1 && this.riders.length > 1) why = 'est le dernier sur le toit !'; else if (T >= B.wait + B.time) why = 'a mis la meilleure ambiance jusqu’au terminus !'; else if (had && !humans) { this.ended ||= T; if (T - this.ended > 4 && !this.rushing) { /* plus aucun vrai joueur : les bots finissent la course d'un coup, le gagnant est le vrai */ this.rushing = true; for (let k = 0; k < 6000 && !this.result; k++) this.tick(); this.tickN += this.tickN % 2; this.out = []; return; } }
    if (!why) return; const L = this.ranked(), w = L[0];
    this.result = { winner: 'faux', reason: `${w.name} ${why}`, survivors: n, faux: this.riders.length, arrests: 0, escapes: 0, mini: { kind: BORO, winner: w.id, order: L.map((c) => ({ id: c.id, name: c.name, val: `${Math.max(0, Math.round((c.out || T) - B.wait))} s` })), star: [...L].sort((a, b) => b.total - a.total).find((c) => c.total > 0)?.name }, scores: [] };
  }

  /** Les bots voient la même route que les joueurs, avec un temps de réaction et des erreurs. */
  private think(c: Rider, T: number): Input {
    const { ai, b } = c, r = this.rng, X = b.x - ROOF.x, Z = b.z - ROOF.z, late = 0.16 + (1 - ai.skill) * 0.95; let mx = 0, mz = 0, jump = false;
    if (c.hang) { if (T >= ai.tap) { ai.tap = T + 0.62 - ai.skill * 0.22 + r.range(0, 0.4); return { seq: 0, mx: 0, mz: 0, run: false, jump: true }; } return { seq: 0, mx: 0, mz: 0, run: false, jump: false }; }
    let urgent = false;
    for (const [id, k, t0, d, dir] of this.road) {
      const dt = t0 - T; if (dt > 2 || dt + d < -0.6) continue;
      if (k === 'branche') { const near = (obstacleZ(t0, T) - b.z) / B.speed; if (near > 0 && near < 1.7 - late && dir * X > -0.75) { mx = -dir; urgent = true; } }
      else if (k === 'bosse') { if (ai.jumped !== id && dt < 0.22 - 0.05 * ai.skill) { ai.jumped = id; if (r.chance(0.3 + ai.skill * 0.6)) jump = true; } }
      else if (k === 'virage') { if (-dt > late && -dt < d && dir * X > -1.1) { mx = -dir; urgent = true; } }
      else if (-dt > late && -dt < d) { const q = k === 'frein' ? 1 : -1; if (q * Z > -3) { mz = -q; urgent = true; } }
    }
    if (!urgent && (Math.abs(X) > ROOF.w * 0.62 || Math.abs(Z) > ROOF.l * 0.78)) { mx = Math.abs(X) > ROOF.w * 0.62 ? -Math.sign(X) : 0; mz = Math.abs(Z) > ROOF.l * 0.78 ? -Math.sign(Z) : 0; urgent = true; }
    if (!urgent && T > B.wait - 1) {
      if (T > ai.until) { ai.until = T + r.range(1.4, 3.6); ai.plan = r.chance(0.42) ? 'danse' : r.chance(0.55) ? 'chasse' : 'calme'; ai.tx = ROOF.x + r.range(-1.1, 1.1); ai.tz = ROOF.z + r.range(-4, 4); }
      if (ai.plan === 'danse') { if (!c.dance) this.setDance(c); }
      else if (ai.plan === 'chasse') { let o: Rider | null = null, best = 4; for (const q of this.riders) { if (q === c || q.out || q.hang) continue; const d = Math.hypot(q.b.x - b.x, q.b.z - b.z); if (d < best) { best = d; o = q; } } if (o) { mx = o.b.x - b.x; mz = o.b.z - b.z; if (best < 0.85) { mx = mz = 0; } } }
      else if (Math.hypot(ai.tx - b.x, ai.tz - b.z) > 0.4) { mx = ai.tx - b.x; mz = ai.tz - b.z; }
    }
    // pousser quand la poussée envoie quelqu'un vers le bord
    if (c.cd <= 0 && T > B.wait + 2 && r.chance(0.038 + ai.skill * 0.04)) { const f = c.style >= 100, k = this.riders.find((q) => { if (q === c || q.out || q.hang) return false; const dx = q.b.x - b.x, dz = q.b.z - b.z, d = Math.hypot(dx, dz); if (d > (f ? 2.2 : 1.3)) return false; return f || (dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) / d > 0.5 && dx * (q.b.x - ROOF.x) > -0.1; }); if (k) this.push(c); }
    const l = Math.hypot(mx, mz); return { seq: 0, mx: l > 0.05 ? mx / l : 0, mz: l > 0.05 ? mz / l : 0, run: false, jump };
  }

  private animOf(c: Rider): Anim { const b = c.b; if (c.out) return 'surprise'; if (c.hang) return 'panic'; if (b.stun > this.t && c.animT <= 0) return 'surprise'; if (c.animT > 0) return c.anim; if (b.y > 0.05) return 'jump'; const m = c.bot ? null : c.last; const go = m ? Math.hypot(m.mx, m.mz) > 0.05 : Math.hypot(b.vx, b.vz) > 1.6; return c.dance ? 'dance' : go ? 'run' : 'idle'; }
  publicSnap(): Omit<Snap, 'me'> {
    const T = this.t, e: number[] = []; for (const c of this.riders) e.push(c.id, c.look, c.b.x, Math.max(0, c.b.y), c.b.z, c.b.yaw, animId(this.animOf(c)), (c.out ? FLAG.out : 0) | (c.hang ? FLAG.hang : 0));
    const n = this.alive.length; return { t: this.tickN, ph: this.result ? 'end' : T < B.wait ? 'mix' : 'play', left: T < B.wait ? B.wait - T : Math.max(0, B.wait + B.time - T), e, dark: false, cell: false, alarm: false, dance: false, alive: n, quota: 1, sealed: false, pris: [], total: this.riders.length, errs: 0, maxErrs: 0, cops: [], boro: { ev: this.road.filter((q) => q[2] - T < B.ahead && q[2] + q[3] > T - 4) } };
  }
  me(key: string): Me | null {
    const c = this.byKey.get(key); if (!c) return null;
    return { ...c.b, id: c.id, role: 'faux', seq: c.seq, lock: !!c.hang || !!c.out, prisoner: false, susp: Math.round(c.style), key: false, mates: this.riders.filter((o) => o !== c && !o.out).map((o) => [o.id, o.name]), cool: c.cd, stun: 0, camp: 0, clues: [], frozen: false, boro: { dance: c.dance, hang: c.hang ? c.taps / B.hangNeed : -1, used: c.used, rank: c.out ? 1 + this.riders.filter((o) => !o.out || o.out > c.out).length : 0 } };
  }
  eventsFor(key: string) { return this.out.filter((o) => !o.to || o.to === key).map((o) => o.ev); }
  clearOut() { this.out = []; }
}
