import { rayHit } from '../collision';
import { DT } from '../config';
import { Rng } from '../rng';
import { EMOTES, PHRASES, animId, posee, type Action, type Anim, type Body, type GameEvent, type Input, type Me, type Result, type Snap } from '../types';
import type { Seat } from '../sim/sim';
import { COUNTER, G, GARBA, OIL, PIMENTS, SOLIDS, TABLES, YARD, inOil, plateAt, stepYard, type Plate } from './yard';

interface Eater {
  id: number; key: string; name: string; bot: boolean; look: number; b: Required<Body>; seq: number; queue: Input[]; last: Input | null; p: { role: 'faux' };
  dance: boolean; eat: number; score: number; cd: number; shield: number; noCatch: number; hot: number; steals: number; anim: Anim; animT: number; sayT: number;
  ai: { skill: number; calm: number; side: number; think: number; go: [number, number]; act: number; jumpT: number };
}
const STEAL = ['Donne ça !', 'C’est mon garba !', 'Pardon, j’ai faim !', 'Le thon est à moi !'];
const CORNERS: [number, number][] = [...TABLES, COUNTER].flatMap((b) => [[b.x0 - 0.6, b.z0 - 0.6], [b.x1 + 0.6, b.z0 - 0.6], [b.x0 - 0.6, b.z1 + 0.6], [b.x1 + 0.6, b.z1 + 0.6]] as [number, number][]).filter(([x, z]) => Math.abs(x - YARD.x) < YARD.w - 0.4 && Math.abs(z - YARD.z) < YARD.d - 0.4);
const free = (x: number, z: number): [number, number] => { let X = Math.max(YARD.x - YARD.w + 0.7, Math.min(YARD.x + YARD.w - 0.7, x)), Z = Math.max(YARD.z - YARD.d + 0.7, Math.min(YARD.z + YARD.d - 0.7, z)); for (const b of [...TABLES, COUNTER]) if (X > b.x0 - 0.5 && X < b.x1 + 0.5 && Z > b.z0 - 0.5 && Z < b.z1 + 0.5) Z = Z > YARD.z ? b.z0 - 0.7 : b.z1 + 0.7; if (inOil(X, Z, 1.3)) Z = OIL.z + (Z > OIL.z - 0.3 ? 1 : -1) * OIL.rz * 1.5; /* jamais dans l'huile : le plat reste accessible */ return [X, Z]; };

/** Les règles du Dernier garba. Le serveur (ou l'entraînement) en est le seul juge. */
export class GarbaSim {
  tickN = 0; result: Result | null = null; eaters: Eater[] = []; byKey = new Map<string, Eater>(); readonly cops: { p?: { key: string } }[] = []; left = G.bites; plate: Plate; held = 0; pims = [0, 0];
  private rng: Rng; private out: { ev: GameEvent }[] = []; private lastEater = 0; private told = { started: false, warn: false, last: false };
  constructor(seats: Seat[], seed: number) {
    const r = (this.rng = new Rng(seed)), turn = r.next() * Math.PI * 2, order = r.shuffle(seats.map((_, i) => i));
    seats.forEach((s, i) => { const a = turn + (order[i] / seats.length) * Math.PI * 2, [x, z] = free(YARD.x + Math.sin(a) * 7.2, YARD.z + Math.cos(a) * 5.4), c: Eater = { id: i + 1, key: s.key, name: s.name, bot: s.bot, look: s.look, b: { x, y: 0, z, vy: 0, yaw: Math.atan2(YARD.x - x, YARD.z - z), vx: 0, vz: 0, stun: 0 }, seq: 0, queue: [], last: null, p: { role: 'faux' }, dance: false, eat: 0, score: 0, cd: 0, shield: 0, noCatch: 0, hot: 0, steals: 0, anim: 'idle', animT: 0, sayT: 0, ai: { skill: r.range(0, 0.55), calm: r.range(0.4, 1.8), side: r.chance(0.5) ? 1 : -1, think: 0, go: [x, z], act: 0, jumpT: 0 } }; this.eaters.push(c); this.byKey.set(s.key, c); });
    this.plate = { by: 0, f: [YARD.x, COUNTER.z0], to: [YARD.x, YARD.z], t0: G.wait - 0.9, t1: G.wait + 0.3 };
  }
  get t() { return this.tickN * DT; }
  private emit(ev: GameEvent) { this.out.push({ ev }); }
  private sfx(s: string, b: { x: number; z: number }) { this.emit({ t: 'sfx', s, x: b.x, z: b.z }); }
  private holder() { return this.plate.by ? this.eaters[this.plate.by - 1] : null; }

  input(key: string, l: Input[]) { const c = this.byKey.get(key); if (!c || c.bot) return; for (const i of l) if (i.seq > c.seq && i.seq > (c.queue.at(-1)?.seq ?? 0)) c.queue.push(i); while (c.queue.length > 6) { const o = c.queue.shift()!; c.queue[0].jump ||= o.jump; } }
  setBot(key: string, bot: boolean) { const c = this.byKey.get(key); if (!c) return; c.bot = bot; c.queue = []; c.last = null; }
  act(key: string, a: Action) {
    const c = this.byKey.get(key); if (!c || c.bot || this.result) return;
    if (a.a === 'phrase' && Number.isInteger(a.i) && PHRASES[a.i]) { if (this.t - c.sayT > 1.2) { c.sayT = this.t; this.emit({ t: 'say', id: c.id, text: PHRASES[a.i] }); } return; }
    if (a.a === 'use') this.main(c); else if (a.a === 'alt') this.second(c);
    else if (a.a === 'emote' && Number.isInteger(a.i) && EMOTES[a.i] && this.plate.by !== c.id) { if (a.i === 0) c.dance = c.b.stun <= this.t; else { c.dance = false; c.anim = EMOTES[a.i].anim; c.animT = EMOTES[a.i].dur; } }
  }
  /** Bouton 1 : manger avec le plat, danser sans. */
  private main(c: Eater) { const T = this.t; if (c.b.stun > T || c.b.y > 0) return; if (this.plate.by !== c.id) { c.dance = true; c.animT = 0; } else if (c.hot <= T && !c.eat) { c.eat = T + G.firstBite; c.shield = 0; /* manger enlève la protection : pas de bouchée gratuite */ c.last = c.last && { ...c.last, mx: 0, mz: 0 }; } }
  /** Bouton 2 : lancer le plat, ou l'arracher, ou pousser. */
  private second(c: Eater) {
    const T = this.t; if (T < G.wait || c.cd > 0 || c.b.stun > T) return; c.cd = G.grabCd; c.dance = false; const fx = Math.sin(c.b.yaw), fz = Math.cos(c.b.yaw);
    if (this.plate.by === c.id) { c.noCatch = T + 0.7; this.drop(c, free(c.b.x + fx * G.throwDist, c.b.z + fz * G.throwDist), G.throwTime); c.anim = 'point'; c.animT = 0.35; this.sfx('cloth', c.b); return; }
    c.anim = 'arrest'; c.animT = 0.35; let best: Eater | null = null, bd = G.reach;
    for (const o of this.eaters) { if (o === c || Math.abs(o.b.y - c.b.y) > 0.7) continue; const dx = o.b.x - c.b.x, dz = o.b.z - c.b.z, d = Math.hypot(dx, dz) || 0.01; if (d > G.reach || (dx * fx + dz * fz) / d < 0.25) continue; const has = o.id === this.plate.by; if (has || d < bd) { best = o; bd = has ? -1 : d; if (has) break; } }
    if (!best) { c.b.stun = T + G.miss; this.sfx('cloth', c.b); return; } const o = best, d = Math.hypot(o.b.x - c.b.x, o.b.z - c.b.z) || 0.01, ux = (o.b.x - c.b.x) / d, uz = (o.b.z - c.b.z) / d;
    if (o.id === this.plate.by) {
      if (o.shield > T) { c.b.stun = T + G.miss; this.sfx('cloth', c.b); return; } o.b.stun = Math.max(o.b.stun, T + G.robbed); o.b.vx += ux * 2.5; o.b.vz += uz * 2.5; o.eat = 0; c.steals++; this.take(c); this.bite(c); /* arracher, c'est déjà une bouchée */ this.sfx('pousse', c.b); if (T - c.sayT > 4 && this.rng.chance(0.5)) { c.sayT = T; this.emit({ t: 'say', id: c.id, text: this.rng.pick(STEAL) }); }
    } else { o.b.vx += ux * G.pushV; o.b.vz += uz * G.pushV; o.b.stun = Math.max(o.b.stun, T + G.pushStun); o.dance = false; this.sfx('pousse', c.b); }
  }
  private bite(c: Eater) { if (this.left <= 0) return; c.score += this.left <= G.double ? 2 : 1; this.left--; this.lastEater = c.id; this.sfx('miam', c.b); if (this.left === G.double) this.emit({ t: 'news', text: 'Dernières bouchées : elles comptent double !' }); }
  private take(c: Eater) { const T = this.t; this.plate = { by: c.id, f: [0, 0], to: [0, 0], t0: 0, t1: 0 }; this.held = T; this.told.warn = false; c.shield = T + G.shield; c.eat = 0; c.dance = false; c.animT = 0; }
  private drop(c: Eater, to: [number, number], d: number) { const T = this.t; c.eat = 0; this.plate = { by: 0, f: [c.b.x, c.b.z], to, t0: T, t1: T + d }; }

  tick(_dt = DT) {
    this.tickN++; const T = this.t; if (this.result) return; if (!this.told.started && T >= G.wait - 0.9) { this.told.started = true; this.emit({ t: 'news', text: 'Tantie lance le dernier plat !' }); this.sfx('start', { x: YARD.x, z: YARD.z }); }
    for (const c of this.eaters) {
      c.cd = Math.max(0, c.cd - DT); c.animT = Math.max(0, c.animT - DT); const i = c.bot ? this.think(c, T) : c.queue.shift() ?? null; if (i && !c.bot) { c.seq = i.seq; c.last = i; } const m = i ?? (c.last ? { ...c.last, jump: false } : null), b = c.b, go = !!m && Math.hypot(m.mx, m.mz) > 0.05, has = this.plate.by === c.id;
      if (go || m?.jump || b.stun > T) { c.dance = false; c.eat = 0; if (posee(c.anim)) c.animT = 0; else if (go) c.animT = Math.min(c.animT, 0.35); }
      if (stepYard(b, m?.mx ?? 0, m?.mz ?? 0, !!m?.jump, has, c.shield, c.hot, T)) { this.sfx('glisse', b); c.eat = 0; c.dance = false; if (has) { const a = Math.atan2(b.vx, b.vz) + this.rng.range(-0.5, 0.5); this.drop(c, free(b.x + Math.sin(a) * 4.5, b.z + Math.cos(a) * 4.5), 0.8); this.emit({ t: 'news', text: `${c.name} a glissé dans l’huile !` }); } }
      if (T > G.wait) for (let k = 0; k < 2; k++) if (this.pims[k] <= T && b.stun <= T && Math.hypot(b.x - PIMENTS[k][0], b.z - PIMENTS[k][1]) < 0.7) { this.pims[k] = T + G.pimBack; c.hot = T + G.hotTime; c.eat = 0; this.sfx('panic', b); }
      if (c.eat && T >= c.eat) { c.eat = T + G.bite; this.bite(c); if (this.left <= 0) break; }
    }
    for (let i = 0; i < this.eaters.length; i++) for (let j = 0; j < i; j++) { const a = this.eaters[i].b, b = this.eaters[j].b, dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d > 0.56 || Math.abs(a.y - b.y) > 0.8) continue; const k = (0.56 - d) * 0.3, ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0; a.x += ux * k; a.z += uz * k; b.x -= ux * k; b.z -= uz * k; }
    const h = this.holder();
    if (h) { const age = T - this.held; if (age > G.hold - G.warn && !this.told.warn) { this.told.warn = true; this.emit({ t: 'sfx', s: 'huh', x: h.b.x, z: h.b.z }); } if (age > G.hold) { h.noCatch = T + 1.6; const a = this.rng.next() * 6.28; this.drop(h, free(h.b.x + Math.sin(a) * 6, h.b.z + Math.cos(a) * 6), 1.1); this.emit({ t: 'news', text: 'Tantie crie : « Faut partager ! »' }); this.sfx('whistle', h.b); } }
    else if (T >= G.wait) { const [x, y, z] = plateAt(this.plate, T); if (T - this.plate.t0 > 0.35 && y < 1.75) { let w: Eater | null = null, bd = 0.85; for (const c of this.eaters) { if (c.b.stun > T || c.noCatch > T) continue; const d = Math.hypot(c.b.x - x, c.b.z - z); if (d < bd) { bd = d; w = c; } } if (w) { this.take(w); this.sfx('key', w.b); } } }
    if (this.left <= 0 || T >= G.wait + G.time) this.finish();
  }
  private ranked() { return [...this.eaters].sort((a, b) => b.score - a.score || +(b.id === this.lastEater) - +(a.id === this.lastEater) || b.steals - a.steals); }
  private finish() {
    const L = this.ranked(), w = L[0]; this.eaters.forEach((c) => { c.eat = 0; c.dance = c === w; c.animT = 0; });
    this.result = { winner: 'faux', reason: w.score ? `${w.name} a le ventre plein !${this.left <= 0 ? ' Le plat est vide.' : ' Le garbadrome ferme.'}` : 'Personne n’a mangé !', survivors: 0, faux: this.eaters.length, arrests: 0, escapes: 0, scores: [], mini: { kind: GARBA, winner: w.id, order: L.map((c) => ({ id: c.id, name: c.name, val: `${c.score}` })) } };
  }

  /** Avance vers un point en contournant les tables. */
  private path(b: Body, x: number, z: number): [number, number] {
    const clear = (ax: number, az: number, bx: number, bz: number) => rayHit(ax, az, bx, bz, SOLIDS, 0.5, 0.36) >= 1; if (clear(b.x, b.z, x, z)) return [x - b.x, z - b.z];
    let best: [number, number] | null = null, bd = 1e9; for (const [cx, cz] of CORNERS) { if (!clear(b.x, b.z, cx, cz)) continue; const a = Math.hypot(cx - b.x, cz - b.z); if (a < 0.35) continue; const d = a + Math.hypot(cx - x, cz - z) + (clear(cx, cz, x, z) ? 0 : 4); if (d < bd) { bd = d; best = [cx - b.x, cz - b.z]; } } return best ?? [x - b.x, z - b.z];
  }
  private think(c: Eater, T: number): Input {
    const { ai, b } = c, r = this.rng, still: Input = { seq: 0, mx: 0, mz: 0, run: false, jump: false }; if (T < G.wait - 0.5 + (1 - ai.skill) * 0.8 || b.stun > T) return still; const h = this.holder(); let v: [number, number] = [0, 0], jump = false;
    if (h === c) {
      let near = 99, ax = 0, az = 0; for (const o of this.eaters) { if (o === c) continue; const dx = b.x - o.b.x, dz = b.z - o.b.z, d = Math.hypot(dx, dz) + (o.b.stun > T ? 1.6 : 0); near = Math.min(near, d); const w = 1 / Math.max(0.3, d) ** 2; ax += dx * w; az += dz * w; }
      if (T > ai.think) { ai.think = T + 0.18 + (1 - ai.skill) * 0.3; ai.act = c.hot <= T && (near > 1.45 + ai.calm * 0.55 || this.left <= 3) ? 1 : 0; if (near < 1.25 && c.shield <= T && r.chance(0.1 + ai.skill * 0.22)) ai.act = 2; const l = Math.hypot(ax, az) || 1; let bs = -1e9; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, x = b.x + Math.sin(a) * 2.6, z = b.z + Math.cos(a) * 2.6, hit = rayHit(b.x, b.z, x, z, SOLIDS, 0.5, 0.36); let m = 99; for (const o of this.eaters) if (o !== c) m = Math.min(m, Math.hypot(o.b.x - x, o.b.z - z)); const s = Math.min(m, 6) + ((Math.sin(a) * ax + Math.cos(a) * az) / l) * 1.2 + hit * 3.5 - Math.hypot(x - YARD.x, z - YARD.z) * 0.18 - (inOil(x, z, 1.3) || inOil(b.x + Math.sin(a) * 1.3, b.z + Math.cos(a) * 1.3, 1.2) ? 4 : 0); if (s > bs) { bs = s; ai.go = [Math.sin(a), Math.cos(a)]; } } }
      if (ai.act === 1) { if (!c.eat) this.main(c); return still; } v = ai.go; if (ai.act === 2) { ai.act = 0; b.yaw = Math.atan2(v[0], v[1]); this.second(c); }
    } else {
      if (c.dance && T < ai.act) return still; if (h && T - this.held < 0.25 + (1 - ai.skill) * 0.9) return { ...still, mx: Math.sin(b.yaw) * +(Math.hypot(b.vx, b.vz) > 1), mz: Math.cos(b.yaw) * +(Math.hypot(b.vx, b.vz) > 1) }; /* le temps de comprendre qui a le plat */ let tx: number, tz: number;
      if (h) { const d = Math.hypot(h.b.x - b.x, h.b.z - b.z), lead = Math.min(0.6, d / 8) * ai.skill; tx = h.b.x + h.b.vx * lead; tz = h.b.z + h.b.vz * lead; if (d > 3.2) { const a = Math.atan2(tz - b.z, tx - b.x) + Math.PI / 2; tx += Math.cos(a) * ai.side * ai.calm; tz += Math.sin(a) * ai.side * ai.calm; [tx, tz] = free(tx, tz); }
        // deux ou trois chasseurs au plus : les autres se placent autour pour couper la route
        const ahead = this.eaters.filter((q) => q !== c && q !== h && q.b.stun <= T && Math.hypot(q.b.x - h.b.x, q.b.z - h.b.z) < d).length; if (ahead >= (this.eaters.length > 10 ? 3 : 2) && d > 1.8) { const a = (c.id / this.eaters.length) * Math.PI * 2 + T * 0.12 * ai.side, R = 3.6 + ai.calm * 0.5; [tx, tz] = free(h.b.x + Math.sin(a) * R, h.b.z + Math.cos(a) * R); if (Math.hypot(tx - b.x, tz - b.z) < 0.8) { if (r.chance(0.01)) { this.main(c); ai.act = T + r.range(0.8, 1.8); } return still; } }
        const face = ((h.b.x - b.x) * Math.sin(b.yaw) + (h.b.z - b.z) * Math.cos(b.yaw)) / (d || 1); if (d < G.reach * 0.92 && face > 0.4 && h.shield <= T && c.cd <= 0 && T - this.held > G.shield + 0.15 + (1 - ai.skill) * 0.5 && r.chance(0.02 + ai.skill * 0.07)) this.second(c);
      } else { [tx, tz] = this.plate.to; const o = this.eaters.find((q) => q !== c && q.b.stun <= T && Math.hypot(q.b.x - b.x, q.b.z - b.z) < 1.1); if (o && c.cd <= 0 && r.chance(0.015 * ai.skill)) this.second(c); }
      for (let k = 0; k < 2; k++) if (this.pims[k] <= T && Math.hypot(PIMENTS[k][0] - b.x, PIMENTS[k][1] - b.z) < 2.4 + ai.skill) [tx, tz] = PIMENTS[k];
      v = this.path(b, tx, tz); if (Math.hypot(...v) < 0.45 && !h) v = [0, 0];
    }
    const l = Math.hypot(...v); if (l > 0.05) { v = [v[0] / l, v[1] / l]; const ox = b.x + v[0] * 0.75, oz = b.z + v[1] * 0.75; if (b.y <= 0 && !inOil(b.x, b.z) && inOil(ox, oz, 1.1) && T > ai.jumpT) { ai.jumpT = T + 0.5; if (r.chance(0.25 + ai.skill * 0.65)) { const s = (b.x - OIL.x) * -v[1] + (b.z - OIL.z) * v[0] > 0 ? 1 : -1; if (Math.abs(v[0]) > 0.7) jump = false; ai.side = s; ai.act = 0; ai.jumpT = T + 0.5; } } if (T < ai.jumpT && ai.jumpT - T < 0.51 && inOil(b.x + v[0] * 1.2, b.z + v[1] * 1.2, 1.25) && ai.skill > 0.45) { const away: [number, number] = [b.x - OIL.x, (b.z - OIL.z) * 1.5], q = Math.hypot(...away) || 1; v = [v[0] * 0.35 + (away[0] / q) * 0.6 - (away[1] / q) * ai.side * 0.8, v[1] * 0.35 + (away[1] / q) * 0.6 + (away[0] / q) * ai.side * 0.8]; const n = Math.hypot(...v) || 1; v = [v[0] / n, v[1] / n]; } }
    return { seq: 0, mx: l > 0.05 ? v[0] : 0, mz: l > 0.05 ? v[1] : 0, run: false, jump };
  }

  private animOf(c: Eater): Anim { const b = c.b, T = this.t, m = c.bot ? null : c.last, go = m ? Math.hypot(m.mx, m.mz) > 0.05 : Math.hypot(b.vx, b.vz) > 1.2, has = this.plate.by === c.id; if (b.stun > T) return 'surprise'; if (c.eat) return 'gobble'; if (c.animT > 0) return c.anim; if (b.y > 0.05) return has ? 'carry' : 'jump'; if (has) return go ? 'carryrun' : 'carry'; return c.dance ? 'dance' : go ? 'run' : 'idle'; }
  publicSnap(): Omit<Snap, 'me'> {
    const T = this.t, e: number[] = []; for (const c of this.eaters) e.push(c.id, c.look, c.b.x, c.b.y, c.b.z, c.b.yaw, animId(this.animOf(c)), 0);
    return { t: this.tickN, ph: this.result ? 'end' : T < G.wait ? 'mix' : 'play', left: T < G.wait ? G.wait - T : Math.max(0, G.wait + G.time - T), e, dark: false, cell: false, alarm: false, dance: false, alive: this.eaters.length, quota: 1, sealed: false, pris: [], total: this.eaters.length, errs: 0, maxErrs: 0, cops: [], garba: { left: this.left, plate: this.plate, pims: this.pims.map((t) => t <= T), top: this.ranked().map((c) => [c.id, c.score]) } };
  }
  me(key: string): Me | null {
    const c = this.byKey.get(key); if (!c) return null; const T = this.t, has = this.plate.by === c.id, L = this.ranked();
    return { ...c.b, id: c.id, role: 'faux', seq: c.seq, lock: false, prisoner: false, susp: 0, key: false, mates: this.eaters.filter((o) => o !== c).map((o) => [o.id, o.name]), cool: c.cd, camp: 0, clues: [], frozen: false, garba: { has, dash: has && c.shield > T ? c.shield : 0, eat: !!c.eat, dance: c.dance, hot: c.hot > T ? c.hot : 0, score: c.score, rank: L.indexOf(c) + 1, share: has ? Math.max(0, Math.ceil(G.hold - (T - this.held))) : 0 } };
  }
  eventsFor(_key: string) { return this.out.map((o) => o.ev); }
  clearOut() { this.out = []; }
}
