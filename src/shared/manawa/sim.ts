import { DT } from '../config';
import { Rng } from '../rng';
import { EMOTES, PHRASES, animId, posee, type Action, type Anim, type Body, type GameEvent, type Input, type Me, type Result, type Snap } from '../types';
import type { Seat } from '../sim/sim';
import { BEAM, LOADS, LOAD, M, MANAWA, MID, PLANKS, SACK, TANTIES, Y3, airborne, barrows, beamA, chefSpots, foot, loadH, pipes, plankX, point, progress, sacks, stepSite, zone } from './site';

interface Runner {
  id: number; key: string; name: string; bot: boolean; look: number; b: Required<Body>; seq: number; queue: Input[]; last: Input | null; p: { role: 'faux' };
  att: number; dash: number; dashCd: number; cd: number; cp: number; side: number; ground: number; chef: number; order: number; fed: boolean; anim: Anim; animT: number; sayT: number; falls: number; hits: number;
  ai: { skill: number; lane: number; way: number; jt: number; lag: number; seen: number; ok: boolean; wait: number };
}
const OUCH = ['Mon attiéké !', 'Yêêê !', 'Chef, j’arrive !', 'Pardon, chaud devant !'];

/** Les règles de Manawa Run. Le serveur (ou l'entraînement) en est le seul juge. */
export class ManawaSim {
  tickN = 0; result: Result | null = null; runners: Runner[] = []; byKey = new Map<string, Runner>(); readonly cops: { p?: { key: string } }[] = []; readonly chefs: number[]; readonly spots: [number, number][]; readonly seed: number;
  private rng: Rng; private out: { ev: GameEvent }[] = []; private told = { started: false, warn: false }; private over = 0;
  constructor(seats: Seat[], seed: number) {
    const r = (this.rng = new Rng(seed)), order = r.shuffle(seats.map((_, i) => i)), row = Math.min(8, Math.ceil(seats.length / 2)); this.seed = (seed ^ 0x5bd1e995) | 0; this.spots = chefSpots(Math.max(1, Math.min(8, Math.ceil(seats.length / 2)))); this.chefs = this.spots.map(() => 0);
    seats.forEach((s, i) => { const n = order[i], c: Runner = { id: i + 1, key: s.key, name: s.name, bot: s.bot, look: s.look, b: { x: 60 + ((n % row) - (row - 1) / 2) * 2.4 + (n >= row ? 0.6 : 0), y: 0, z: n >= row ? 20.4 : 21.4, vy: 0, yaw: 0, vx: 0, vz: 0, stun: 0 }, seq: 0, queue: [], last: null, p: { role: 'faux' }, att: 100, dash: 0, dashCd: 0, cd: 0, cp: 0, side: 1, ground: 0, chef: -1, order: 0, fed: false, anim: 'idle', animT: 0, sayT: 0, falls: 0, hits: 0, ai: { skill: r.range(0.1, 0.95), lane: r.range(-1, 1), way: r.chance(0.5) ? 1 : -1, jt: 0, lag: r.range(0.05, 0.5), seen: -1, ok: true, wait: 0 } }; this.runners.push(c); this.byKey.set(s.key, c); });
  }
  get t() { return this.tickN * DT; }
  private emit(ev: GameEvent) { this.out.push({ ev }); }
  private sfx(s: string, b: { x: number; z: number }) { this.emit({ t: 'sfx', s, x: b.x, z: b.z }); }
  private spill(c: Runner, n: number) { c.att = Math.max(0, c.att - n); c.fed = false; if (this.t - c.sayT > 5 && this.rng.chance(0.3)) { c.sayT = this.t; this.emit({ t: 'say', id: c.id, text: this.rng.pick(OUCH) }); } }

  input(key: string, l: Input[]) { const c = this.byKey.get(key); if (!c || c.bot) return; for (const i of l) if (i.seq > c.seq && i.seq > (c.queue.at(-1)?.seq ?? 0)) c.queue.push(i); while (c.queue.length > 6) { const o = c.queue.shift()!; c.queue[0].jump ||= o.jump; } }
  setBot(key: string, bot: boolean) { const c = this.byKey.get(key); if (!c) return; c.bot = bot; c.queue = []; c.last = null; }
  act(key: string, a: Action) {
    const c = this.byKey.get(key); if (!c || c.bot || this.result) return;
    if (a.a === 'phrase' && Number.isInteger(a.i) && PHRASES[a.i]) { if (this.t - c.sayT > 1.2) { c.sayT = this.t; this.emit({ t: 'say', id: c.id, text: PHRASES[a.i] }); } return; }
    if (a.a === 'use') this.sprint(c); else if (a.a === 'alt') this.shove(c); else if (a.a === 'emote' && Number.isInteger(a.i) && EMOTES[a.i]) { c.anim = EMOTES[a.i].anim; c.animT = EMOTES[a.i].dur; }
  }
  /** Bouton 1 : foncer. Plus rapide, mais un peu d'attiéké s'envole, et un choc renverse davantage. */
  private sprint(c: Runner) { const T = this.t; if (T < M.wait || c.chef >= 0 || c.dashCd > 0 || c.b.stun > T) return; c.dash = T + M.dashTime; c.dashCd = M.dashCd; this.spill(c, M.spill); this.sfx('cloth', c.b); }
  /** Bouton 2 : bousculer celui de devant. */
  private shove(c: Runner) {
    const T = this.t; if (T < M.wait + M.calm || c.chef >= 0 || c.cd > 0 || c.b.stun > T) return; c.cd = M.pushCd; c.anim = 'arrest'; c.animT = 0.3; const fx = Math.sin(c.b.yaw), fz = Math.cos(c.b.yaw); let o: Runner | null = null, bd = M.reach;
    for (const q of this.runners) { if (q === c || q.chef >= 0 || Math.abs(q.b.y - c.b.y) > 0.9) continue; const dx = q.b.x - c.b.x, dz = q.b.z - c.b.z, d = Math.hypot(dx, dz) || 0.01; if (d < bd && (dx * fx + dz * fz) / d > 0.3) { bd = d; o = q; } }
    this.sfx(o ? 'pousse' : 'cloth', c.b); if (!o || T < o.b.stun + M.safe) return; const d = Math.hypot(o.b.x - c.b.x, o.b.z - c.b.z) || 0.01; o.b.vx += ((o.b.x - c.b.x) / d) * M.pushV; o.b.vz += ((o.b.z - c.b.z) / d) * M.pushV; o.b.stun = T + M.pushStun; o.hits++; this.spill(o, M.push);
  }

  tick(_dt = DT) {
    this.tickN++; const T = this.t; if (this.result) return; if (!this.told.started && T >= M.wait) { this.told.started = true; this.sfx('start', { x: 60, z: 24 }); this.emit({ t: 'news', text: 'Midi pile : gauche ou droite, choisis ton côté !' }); }
    for (const c of this.runners) {
      c.cd = Math.max(0, c.cd - DT); c.dashCd = Math.max(0, c.dashCd - DT); c.animT = Math.max(0, c.animT - DT); if (c.chef >= 0) { if (!c.bot) { const i = c.queue.at(-1); if (i) c.seq = i.seq; c.queue = []; } continue; }
      const i = c.bot ? this.think(c, T) : c.queue.shift() ?? null; if (i && !c.bot) { c.seq = i.seq; c.last = i; } const m = i ?? (c.last ? { ...c.last, jump: false } : null), b = c.b; if ((m && (Math.hypot(m.mx, m.mz) > 0.05 || m.jump)) || b.stun > T) { if (posee(c.anim)) c.animT = 0; else if (b.stun <= T) c.animT = Math.min(c.animT, 0.3); }
      const fast = c.dash > T, hit = stepSite(b, m?.mx ?? 0, m?.mz ?? 0, !!m?.jump, c.dash, this.seed, T); if (hit) { c.hits++; c.dash = 0; this.spill(c, [0, M.hit, M.sack, M.load, M.pipe, M.beam][hit] * (fast ? 1.5 : 1)); this.sfx(hit === 1 ? 'pousse' : 'glisse', b); }
      const f = foot(b.x, b.z, b.y, T); if (f && b.y <= f.y + 0.06) { c.ground = f.y; const s = zone(b.x, b.z, b.y); if (s >= 2 && s < 8 && Math.abs(b.x - MID) > 1) c.side = b.x > MID ? 1 : -1; c.cp = Math.max(c.cp, s >= 8 ? 4 : s >= 6 ? 3 : s >= 4 && f.plank < 0 ? 2 : s >= 2 ? 1 : 0); }
      else if (b.y < c.ground - 2.4 || b.y < -1) { const [x, y, z] = point(c.cp, c.side); c.falls++; this.spill(c, M.fall); this.sfx('glisse', b); Object.assign(b, { x: x + this.rng.range(-0.8, 0.8), y, z: z + this.rng.range(-0.6, 0.6), vx: 0, vz: 0, vy: 0, stun: T + 0.55, yaw: [0, (c.side * Math.PI) / 2, 0, (-c.side * Math.PI) / 2, Math.PI][c.cp] }); c.ground = y; c.dash = 0; }
      c.fed = false; if (c.att < M.full && b.stun <= T) for (const [x, y, z] of TANTIES) if (Math.hypot(b.x - x, b.z - z) < 1.55 && Math.abs(b.y - y) < 0.6) { c.fed = true; const p = c.att; c.att = Math.min(M.full, c.att + M.refill * DT); if (Math.floor(p / 20) !== Math.floor(c.att / 20)) this.sfx('miam', b); }
      if (c.cp === 4 && c.att >= M.need && b.stun <= T) for (let k = 0; k < this.chefs.length; k++) if (!this.chefs[k] && Math.hypot(b.x - this.spots[k][0], b.z - this.spots[k][1]) < 1.25 && Math.abs(b.y - Y3) < 1) { this.serve(c, k); break; }
    }
    for (let i = 0; i < this.runners.length; i++) for (let j = 0; j < i; j++) { const p = this.runners[i], q = this.runners[j]; if (p.chef >= 0 || q.chef >= 0) continue; const a = p.b, b = q.b, dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d > 0.56 || Math.abs(a.y - b.y) > 0.8) continue; const k = (0.56 - d) * 0.25, ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0; a.x += ux * k; a.z += uz * k; b.x -= ux * k; b.z -= uz * k; }
    const free = this.chefs.filter((x) => !x).length; if (!this.told.warn && free === 1 && this.chefs.length > 1) { this.told.warn = true; this.emit({ t: 'news', text: 'Plus qu’un seul chef à servir !' }); this.sfx('huh', { x: 60, z: 60 }); }
    if (!this.over && (!free || this.runners.every((c) => c.chef >= 0))) this.over = T + 1.6; if ((this.over && T >= this.over) || T >= M.wait + M.time) this.finish();
  }
  private serve(c: Runner, k: number) { this.chefs[k] = c.id; c.chef = k; c.order = this.chefs.filter((x) => x).length; c.dash = 0; c.fed = false; Object.assign(c.b, { x: this.spots[k][0] + (this.spots[k][0] > MID ? -1 : 1) * 0.35, z: this.spots[k][1] + 1.15, y: Y3, vx: 0, vz: 0, vy: 0, yaw: 0 }); this.sfx('miam', c.b); this.emit({ t: 'news', text: `${c.name} a servi un chef maçon, bassine à ${Math.round(c.att)} % !` }); }
  /** D'abord ceux qui ont servi, de la bassine la plus pleine à la plus vide ; puis les autres, du plus haut au plus bas. */
  private ranked() { return [...this.runners].sort((a, b) => +(b.chef >= 0) - +(a.chef >= 0) || (a.chef >= 0 ? Math.round(b.att) - Math.round(a.att) || a.order - b.order : progress(b.b.x, b.b.z, b.b.y) - progress(a.b.x, a.b.z, a.b.y))); }
  private finish() {
    const L = this.ranked(), w = L[0], ok = w.chef >= 0;
    this.result = { winner: 'faux', reason: ok ? `${w.name} est le meilleur manawa du chantier !` : 'Aucun chef n’a mangé à midi !', survivors: 0, faux: this.runners.length, arrests: 0, escapes: 0, scores: [], mini: { kind: MANAWA, winner: w.id, order: L.map((c) => ({ id: c.id, name: c.name, val: c.chef >= 0 ? `${Math.round(c.att)} %` : 'pas servi' })) } };
  }

  /** Un manawa dirigé par l'ordinateur : il voit les mêmes dangers que toi, et se trompe selon son adresse. */
  private think(c: Runner, T: number): Input {
    const { ai, b } = c, r = this.rng; if (T < M.wait + ai.lag || b.stun > T) return { seq: 0, mx: 0, mz: 0, run: false, jump: false }; const s = zone(b.x, b.z, b.y), air = airborne(b, T), D = s >= 3 && s < 8 ? (b.x > MID ? 1 : -1) : ai.way, X = D * (b.x - MID); let gx = b.x, gz = b.z, jump = false, hold = false;
    /** Décide une seule fois, par danger, s'il réagit à temps. */ const sees = (id: number, p: number) => { if (ai.seen !== id) { ai.seen = id; ai.ok = r.chance(p); } return ai.ok; }, lane = MID + D * 14 + ai.lane * 1.25;
    if (s === 0) { gx = MID + D * 4 + ai.lane * 3; gz = 36; } else if (s === 1) { gx = MID + D * 5 + ai.lane * 2; gz = 46; } else if (s === 2) { gx = lane; gz = X > 12.3 ? 50 : 46 + ai.lane * 1.2; } else if (s === 3 || s === 4) { gx = lane; gz = 67; }
    if (s === 1 || (D > 0 && (s === 3 || (s === 2 && X > 11)))) for (const o of barrows(this.seed, T)) { const d = o.z - b.z; if (d < -0.3 || d > 4.4 || Math.abs(o.x - b.x) > 0.95) continue; if (!sees(o.id, 0.4 + ai.skill * 0.55)) continue; const eta = (d - 0.9) / (o.id >= 1000 ? 7.5 : 9.8); if (eta < 0.17) jump = !air; else if (eta > 0.25 && ai.skill > 0.4) gx = b.x + (o.x > (o.id >= 1000 ? MID : 74) - 0.1 ? -2 : 2); break; }
    if (D < 0 && s === 3) for (const k of sacks(this.seed, T)) { if (k.left < 0 || k.left > 0.95) continue; const fz = b.z + 4.2 * k.left; if (Math.hypot(b.x - k.x, fz - k.z) > SACK.r + 0.15) continue; if (sees(5000 + k.id, 0.35 + ai.skill * 0.6)) { if (fz < k.z && ai.skill > 0.5) hold = true; else gx = k.x > 46 ? 44.7 : 47.3; } break; }
    if (D > 0 && (s === 4 || s === 5)) { // les planches : attendre qu'elles s'alignent, puis sauter
      const on = foot(b.x, b.z, b.y, T), i = PLANKS.findIndex((p) => p.z - p.d / 2 > (on && on.plank >= 0 ? PLANKS[on.plank].z + 0.1 : b.z - 0.2)), next = i >= 0 ? plankX(i, T + 0.55) : 74, edge = on && on.plank >= 0 ? PLANKS[on.plank].z + PLANKS[on.plank].d / 2 : 66.2;
      if (!air) { gx = next + ai.lane * 0.2; if (b.z < edge - 0.35) gz = edge; else if (Math.abs(next - b.x) < 0.85 + (1 - ai.skill) * 0.5 || (ai.wait > 0 && T > ai.wait)) { jump = true; gz = b.z + 3; ai.wait = 0; } else { if (!ai.wait) ai.wait = T + 1.4 + ai.skill * 2; gz = b.z; } } else { gz = b.z + 3; gx = i >= 0 && b.z < PLANKS[i].z ? plankX(i, T + 0.2) : i < 0 ? 74 : gx; }
    } else if (s === 5) { gx = 46 + ai.lane * 0.6; gz = 84; LOADS.forEach((o, i) => { const d = o.z - b.z; if (d > 2.6 || d < -1) return; const under = Math.abs(b.x - o.x) < 1.42, h = Math.min(loadH(i, T + Math.max(0, d - 0.9) / 4.2), loadH(i, T + (d + 1.1) / 4.2)); gx = b.x; if (d > 0.95 && under && h < 1.7 && sees(4000 + i * 50 + Math.floor(T / LOAD.per), 0.45 + ai.skill * 0.52)) hold = true; }); }
    if (s === 6) { const low = c.att < M.need + ai.skill * 18 || (c.fed && c.att < 74); if (b.z < 84.6) { gx = lane; gz = 86; } else if (low) { gx = MID + D * 18.6; gz = 86 + ai.lane * 0.8; hold = Math.hypot(gx - b.x, gz - b.z) < 0.5; } else { gx = MID; gz = 86 + ai.lane * 1.1; } }
    if (s === 7) { gx = MID; gz = 86 + ai.lane * 1.1; } if ((s === 6 && !c.fed && X < 15.5) || s === 7) for (const o of pipes(T)) { const d = D * (b.x - o.x); if (d < 0 || d > 3) continue; if (d < 2.3 && d > 1.3 && sees(6000 + o.id, 0.5 + ai.skill * 0.48)) jump = !air; }
    if (s === 8) { if (c.att < M.need || (c.fed && c.att < M.need + 6)) { [gx, , gz] = TANTIES[2]; hold = Math.hypot(gx - b.x, gz - b.z) < 1; if (b.z > 58) { gx = MID + D * 9; gz = Math.min(b.z - 2, 57); } } else { let bd = 1e9; this.chefs.forEach((x, k) => { const d = Math.hypot(this.spots[k][0] - b.x, this.spots[k][1] - b.z) + ((k * c.id) % 3) * 1.4; if (!x && d < bd) { bd = d; [gx, gz] = this.spots[k]; } }); } if (b.z > 83.6 && Math.abs(b.x - MID) > 2.4) { gx = MID; gz = 84.5; }
      const dx = b.x - BEAM.x, dz = b.z - BEAM.z, d = Math.hypot(dx, dz); if (d < BEAM.r + 0.6 && !air) { const a = beamA(T), q = Math.atan2(dx, dz); let w = (((q - a) % Math.PI) + Math.PI) % Math.PI; w /= BEAM.w; if (w < 0.24 && sees(8000 + Math.floor(T / 1.3), 0.45 + ai.skill * 0.5)) jump = true; } }
    if ((s === 0 || s === 2 || s === 8) && c.dashCd <= 0 && ai.skill > 0.55 && c.att > 70 && r.chance(0.01)) this.sprint(c); if (c.cd <= 0 && T > M.wait + M.calm + 2 && r.chance(0.0035)) this.shove(c);
    const dx = gx - b.x, dz = gz - b.z, l = Math.hypot(dx, dz); return { seq: 0, mx: hold || l < 0.12 ? 0 : dx / l, mz: hold || l < 0.12 ? 0 : dz / l, run: false, jump };
  }

  private animOf(c: Runner): Anim { const b = c.b, T = this.t, m = c.bot ? null : c.last, go = m ? Math.hypot(m.mx, m.mz) > 0.05 : Math.hypot(b.vx, b.vz) > 1.1; if (c.chef >= 0) return T % 6 < 3.4 ? 'dance' : 'cheer'; if (b.stun > T) return 'surprise'; if (c.animT > 0) return c.anim; if (airborne(b, T)) return b.y < c.ground - 0.5 ? 'panic' : 'jump'; return go ? 'run' : 'idle'; }
  publicSnap(): Omit<Snap, 'me'> {
    const T = this.t, e: number[] = []; for (const c of this.runners) e.push(c.id, c.look, c.b.x, Math.max(0, c.b.y), c.b.z, c.b.yaw, animId(this.animOf(c)), 0);
    return { t: this.tickN, ph: this.result ? 'end' : T < M.wait ? 'mix' : 'play', left: T < M.wait ? M.wait - T : Math.max(0, M.wait + M.time - T), e, dark: false, cell: false, alarm: false, dance: false, alive: this.runners.length, quota: 1, sealed: false, pris: [], total: this.runners.length, errs: 0, maxErrs: 0, cops: [], manawa: { seed: this.seed, chefs: [...this.chefs], top: this.ranked().map((c) => [c.id, Math.round(c.att), c.chef >= 0 ? 1 : 0]) } };
  }
  me(key: string): Me | null {
    const c = this.byKey.get(key); if (!c) return null; const T = this.t, L = this.ranked();
    return { ...c.b, id: c.id, role: 'faux', seq: c.seq, lock: c.chef >= 0, prisoner: false, susp: 0, key: false, mates: this.runners.filter((o) => o !== c).map((o) => [o.id, o.name]), cool: c.cd, camp: 0, clues: [], frozen: false, manawa: { att: Math.round(c.att), dash: c.dash > T ? c.dash : 0, cd: Math.ceil(c.dashCd), zone: zone(c.b.x, c.b.z, c.b.y), fed: c.fed, done: c.chef >= 0, rank: L.indexOf(c) + 1 } };
  }
  eventsFor(_key: string) { return this.out.map((o) => o.ev); }
  clearOut() { this.out = []; }
}
