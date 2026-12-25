import { resolve, type Box } from '../collision';
import { CFG, DT } from '../config';
import type { Body } from '../types';

/**
 * Manawa Run. Les manawa sont les aides maçons : ils montent l'attiéké aux chefs maçons, tout en haut du chantier.
 * Une grande montée de sable, puis deux chemins jusqu'au toit, en miroir de part et d'autre de x = 60 :
 * à gauche (x > 60) les brouettes et les planches suspendues, à droite (x < 60) les sacs de ciment et la grue.
 * Les deux finissent par une rampe où roulent des tuyaux, puis le toit et sa poutre tournante.
 */
export const MANAWA = 'manawa';
export const MANAWA_NAME = 'Manawa Run';
export const Y1 = 3, Y2 = 6.8, Y3 = 9.2, MID = 60; // premier palier, second palier, toit
export const M = {
  wait: 4, time: 90, need: 50, // il faut une demi-bassine pour servir un chef
  run: 4.2, sand: 3.6, mud: 2, dash: 5.8, dashTime: 1.3, dashCd: 6, grip: 10, air: 2.6, stunGrip: 2.6,
  stun: 0.75, safe: 0.9, // juste après un choc, on ne peut pas être touché de nouveau
  hit: 20, sack: 22, load: 24, pipe: 18, beam: 20, fall: 30, push: 10, spill: 4, // attiéké renversé, sur 100
  pushCd: 1.6, pushV: 4.4, pushStun: 0.35, reach: 1.5, calm: 3, // pas de bousculade pendant les 3 premières secondes
  refill: 26, full: 85, // Tantie ressert, mais pas jusqu'en haut
};
/** Un sol, plat ou en pente régulière. `k` : vitesse propre (sable, marches). */
export interface Slab { x0: number; x1: number; z0: number; z1: number; a: number; b: number; ax?: 'x' | 'z'; v?: number }
const S = (x0: number, x1: number, z0: number, z1: number, a: number, b = a, ax: 'x' | 'z' = 'z', v?: number): Slab => ({ x0, x1, z0, z1, a, b, ax, v });
/** Le même sol de l'autre côté du chantier. */
const mirror = (s: Slab): Slab => ({ ...s, x0: 120 - s.x1, x1: 120 - s.x0, ...(s.ax === 'x' ? { a: s.b, b: s.a } : {}) });
export const YARD = S(44, 76, 16, 34, 0), SAND = S(52, 68, 34, 44, 0, Y1, 'z', M.sand), FRONT = S(44, 76, 44, 48, Y1);
export const RAMP = S(72, 76, 48, 64, Y1, Y2), LAND = S(72, 76, 64, 66.2, Y2), CORNER = S(72, 76, 82, 84, Y2), POCKET = S(72, 81, 84, 88, Y2), BACK = S(63, 72, 84, 88, Y3, Y2, 'x'), TOP = S(57, 63, 84, 88, Y3), ROOF = S(48, 72, 48, 84, Y3);
const SIDE = [RAMP, LAND, CORNER, POCKET, BACK]; export const DECK = S(44, 48, 66.2, 82, Y2);
export const SLABS = [YARD, SAND, FRONT, ...SIDE, ...SIDE.map(mirror), DECK, TOP, ROOF];
/** Les planches suspendues, à gauche : elles se balancent sur le côté. */
export const PLANKS = [68.5, 72.2, 75.9, 79.6].map((z, i) => ({ z, w: 2.25, d: 2.35, amp: [0.9, 1.15, 1, 1.25][i], per: [4.6, 4.1, 4.8, 4][i], ph: i * 1.9 }));
export const plankX = (i: number, t: number) => { const p = PLANKS[i]; return 74 + p.amp * Math.sin((t / p.per) * Math.PI * 2 + p.ph); };
/** Où attendent les chefs : toujours en miroir, avec un chef au milieu si le nombre est impair. */
const PAIRS: [number, number][] = [[67.6, 73.5], [68.6, 66], [64.8, 60], [68.6, 56.5]];
export const chefSpots = (n: number): [number, number][] => [...(n % 2 ? [[60, 59.5] as [number, number]] : []), ...PAIRS.slice(0, n >> 1).flatMap(([x, z]) => [[x, z], [120 - x, z]] as [number, number][])];
export const TANTIES: [number, number, number][] = [[79, Y2, 86], [41, Y2, 86], [60, Y3, 51]];
/** Points de reprise après une chute, du côté où l'on courait. */
export const point = (cp: number, side: number): [number, number, number] => { const [d, y, z] = [[0, 0, 30], [9, Y1, 46], [14, Y2, 65], [14, Y2, 86], [1.5, Y3, 86]][cp]; return [MID + side * d, y, z]; };

interface Solid extends Box { lo: number; hi: number }
const W = (x0: number, x1: number, z0: number, z1: number, lo: number, hi: number): Solid => ({ x0, x1, z0, z1, h: 1, lo, hi }), E = 0.2;
const both = (l: Solid[]): Solid[] => l.flatMap((s) => [s, { ...s, x0: 120 - s.x1, x1: 120 - s.x0 }]);
export const RAILS: Solid[] = [W(44, 76, 16 - E, 16, -1, 2), W(48, 72, 48 - E, 48, 8.8, 10.6), W(57, 63, 88, 88 + E, 8.2, 10.6), W(44 - E, 44, 66.2, 82, 5.8, 8.2),
  ...both([W(76, 76 + E, 16, 34, -1, 2), W(68, 76, 34, 34 + E, -1, 2), W(68, 68 + E, 34, 44, -1, 3.9), W(68, 76, 44 - E, 44, 2, 4.4), W(76, 76 + E, 44, 66.2, 2, 8.2), W(76, 76 + E, 82, 84, 5.8, 8.2), W(81, 81 + E, 84, 88, 5.8, 8.2), W(76, 81, 84 - E, 84, 5.8, 8.2), W(63, 81, 88, 88 + E, 5.8, 10.6), W(72, 72 + E, 48, 84, 8.8, 10.6)])];
export const BUILDING: Solid = W(48, 72, 48, 84, -9, 8.76);
const SOLIDS = [...RAILS, BUILDING];

/** Tirage reproductible à l'identique sur tous les appareils. */
export const pick = (seed: number, k: number, n: number) => { let h = (seed ^ Math.imul(k + 1, 0x9e3779b1)) | 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) % n; };
const lin = (s: Slab, x: number, z: number) => { const k = s.ax === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0); return s.a + (s.b - s.a) * Math.max(0, Math.min(1, k)); };
export interface Foot { y: number; v?: number; plank: number }
/** Le sol sous un point, s'il y en a un à portée de pied. */
export function foot(x: number, z: number, y: number, t: number): Foot | null {
  let f: Foot | null = null; for (const s of SLABS) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) { const h = lin(s, x, z); if (h <= y + 0.45 && (!f || h > f.y)) f = { y: h, v: s.v, plank: -1 }; }
  if (!f && x > 70 && z > 66 && z < 82.1 && y > Y2 - 0.45) for (let i = 0; i < PLANKS.length; i++) { const p = PLANKS[i]; if (Math.abs(z - p.z) < p.d / 2 + 0.14 && Math.abs(x - plankX(i, t)) < p.w / 2 + 0.14) return { y: Y2, plank: i }; } return f;
}

/** Un danger qui roule. Les tirages viennent de la graine de la partie : tout le monde voit la même chose. */
export interface Roller { id: number; x: number; y: number; z: number }
const LANES = [-1.2, 0, 1.2], SANDS = [54, 57.4, 62.6, 66];
/** Les brouettes : sur la rampe de gauche (id < 1000), et plus lentes sur le sable. */
export function barrows(seed: number, t: number): Roller[] {
  const out: Roller[] = [], T = t - M.wait, P = 1.7, Q = 1.35;
  for (let k = Math.max(0, Math.floor((T - 4) / P)); k * P <= T; k++) { const z = 63.6 - (T - k * P) * 5.6; if (z > 46.5) out.push({ id: k, x: 74 + LANES[pick(seed, k, 3)], y: z < 48 ? Y1 : lin(RAMP, 74, z), z }); }
  for (let k = Math.max(0, Math.floor((T - 3) / Q)); k * Q <= T; k++) { const z = 43.8 - (T - k * Q) * 3.7; if (z > 34.2) out.push({ id: 1000 + k, x: SANDS[pick(seed, k + 500, 4)], y: lin(SAND, 60, z), z }); } return out;
}
/** Les tuyaux : ils barrent toute la rampe du fond, des deux côtés. Il faut sauter. `id` pair à gauche, impair à droite. */
export const PIPE = { per: 2.7, v: 3.5, r: 0.3 };
export function pipes(t: number): Roller[] { const out: Roller[] = [], T = t - M.wait; for (const s of [0, 1]) { const u = T + s * PIPE.per / 2; for (let k = Math.max(0, Math.floor((u - 4) / PIPE.per)); k * PIPE.per <= u; k++) { const d = 3.4 + (u - k * PIPE.per) * PIPE.v; if (d < 15.4) out.push({ id: k * 2 + s, x: s ? MID - d : MID + d, y: d > 12 ? Y2 : lin(BACK, MID + d, 86), z: 86 }); } } return out; }
/** Les sacs de ciment, sur la rampe de droite : une cible au sol, puis le sac. `left` : secondes avant l'impact. */
export interface Sack extends Roller { left: number }
export const SACK = { every: 0.24, warn: 1.05, r: 0.85 };
export function sacks(seed: number, t: number): Sack[] { const out: Sack[] = [], T = t - M.wait; for (let k = Math.max(0, Math.floor((T - 0.6) / SACK.every)); k * SACK.every - SACK.warn <= T; k++) { const left = k * SACK.every - T, z = 49.5 + pick(seed, k + 9000, 28) * 0.5; if (left > -0.6) out.push({ id: k, x: 46 + LANES[pick(seed, k + 7000, 3)] * 0.96, y: lin(RAMP, 74, z), z, left }); } return out; }
/** Les palettes de la grue descendent chacune leur tour ; du béton frais ralentit du côté libre. */
export const LOADS = [{ x: 45.25, z: 69.6 }, { x: 46.75, z: 74 }, { x: 45.25, z: 78.4 }], LOAD = { w: 2.3, d: 1.7, per: 3.3 };
export const loadH = (i: number, t: number) => { const p = ((((t + i * LOAD.per * 0.37) % LOAD.per) + LOAD.per) % LOAD.per) / LOAD.per; return p < 0.4 ? 0 : p < 0.52 ? ((p - 0.4) / 0.12) * 3 : p < 0.88 ? 3 : 3 * (1 - (p - 0.88) / 0.12); };
export const MUD = [{ x: 47.05, z: 69.6 }, { x: 44.95, z: 74 }, { x: 47.05, z: 78.4 }]; export const inMud = (x: number, z: number) => x < 48 && z > 68 && z < 80 && MUD.some((m) => ((x - m.x) / 0.95) ** 2 + ((z - m.z) / 1.25) ** 2 < 1);
/** La poutre qui balaie le toit : à sauter, ou à contourner. */
export const BEAM = { x: 60, z: 70, r: 6.2, w: 1.2, h: 0.42 }; export const beamA = (t: number) => (t - M.wait) * BEAM.w;

export type Knock = 0 | 1 | 2 | 3 | 4 | 5;
/** Un pas sur le chantier. Même code chez le joueur et sur le serveur. Rend ce qui vient de cogner : brouette, sac, palette, tuyau ou poutre. */
export function stepSite(b: Body, mx: number, mz: number, jump: boolean, dashUntil: number, seed: number, t: number): Knock {
  let vx = b.vx ?? 0, vz = b.vz ?? 0, hit: Knock = 0; const f = foot(b.x, b.z, b.y, t), on = !!f && b.vy <= 0 && b.y <= f.y + 0.06, stun = (b.stun ?? 0) > t, l = stun ? 0 : Math.hypot(mx, mz);
  const v = l > 0.05 ? (dashUntil > t ? M.dash : (on && (inMud(b.x, b.z) ? M.mud : f!.v)) || M.run) : 0, k = stun ? M.stunGrip : on ? M.grip : M.air; vx += ((v ? (mx / l) * v : 0) - vx) * k * DT; vz += ((v ? (mz / l) * v : 0) - vz) * k * DT;
  if (l > 0.05) { const a = Math.atan2(mx, mz), d = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)); b.yaw += Math.max(-13 * DT, Math.min(13 * DT, d)); b.yaw = Math.atan2(Math.sin(b.yaw), Math.cos(b.yaw)); }
  if (on && f!.plank >= 0) b.x += plankX(f!.plank, t) - plankX(f!.plank, t - DT);
  const x = b.x, z = b.z; b.x += vx * DT; b.z += vz * DT; if (t < M.wait) b.z = Math.min(b.z, 22); const wx = b.x, wz = b.z; for (const s of SOLIDS) if (b.y > s.lo - 0.5 && b.y < s.hi) resolve(b, [s]); if (b.x !== wx) vx = (b.x - x) / DT; if (b.z !== wz) vz = (b.z - z) / DT;
  if (on && jump && !stun) { b.vy = CFG.jump; b.y += b.vy * DT; }
  else { const g = foot(b.x, b.z, b.y + 0.05, t); if (on && g && Math.abs(g.y - b.y) < 0.4) { b.y = g.y; b.vy = 0; } else { b.vy -= CFG.gravity * DT; b.y += b.vy * DT; if (g && b.vy <= 0 && b.y <= g.y) { b.y = g.y; b.vy = 0; } } }
  if (t > (b.stun ?? 0) + M.safe) {
    if ((b.x > 71 && b.z < 66.5 && b.z > 46) || (b.z > 34 && b.z < 44)) { for (const o of barrows(seed, t)) { const dx = b.x - o.x, dz = b.z - o.z; if (Math.abs(dx) < 0.72 && Math.abs(dz) < 0.95 && b.y - o.y < 0.5) { hit = 1; vx = Math.sign(dx || 1) * 2.6; vz = -4.2; break; } } }
    else if (b.z > 83.9 && Math.abs(b.x - MID) > 2.6) { for (const o of pipes(t)) if (Math.abs(b.x - o.x) < 0.5 && b.y - o.y < 0.4) { hit = 4; vx = Math.sign(b.x - MID) * 4.6; vz = 0; break; } }
    else if (b.x < 48.4 && b.z < 82) {
      for (const s of sacks(seed, t)) if (s.left <= 0 && s.left > -0.12 && Math.hypot(b.x - s.x, b.z - s.z) < SACK.r) { hit = 2; const d = Math.hypot(b.x - s.x, b.z - s.z) || 1; vx = ((b.x - s.x) / d) * 2.6; vz = ((b.z - s.z) / d) * 2.6 - 1.2; break; }
      if (!hit) LOADS.forEach((o, i) => { if (Math.abs(b.x - o.x) < LOAD.w / 2 + 0.24 && Math.abs(b.z - o.z) < LOAD.d / 2 + 0.24 && loadH(i, t) < 1.45) { hit = 3; vz = b.z > o.z ? 4 : -4; vx = 0; } });
    } else if (b.y > Y3 - 0.1 && b.y < Y3 + BEAM.h) { const dx = b.x - BEAM.x, dz = b.z - BEAM.z, a = beamA(t), l = dx * Math.sin(a) + dz * Math.cos(a), o = dx * Math.cos(a) - dz * Math.sin(a); if (Math.abs(l) < BEAM.r + 0.1 && Math.abs(o) < 0.46) { hit = 5; const k = Math.sign(l || 1) * 4.4; vx = Math.cos(a) * k; vz = -Math.sin(a) * k; } }
    if (hit) { b.stun = t + M.stun; if (b.vy <= 0) b.vy = 0; }
  }
  b.vx = vx; b.vz = vz; return hit;
}
/** En l'air ? Sert aux animations. */
export const airborne = (b: Body, t: number) => { const f = foot(b.x, b.z, b.y, t); return !f || b.y > f.y + 0.09; };
/** Où en est-on : 0 la cour, 1 le sable, 2 la façade, 3 la première rampe, 4 le palier, 5 planches ou grue, 6 l'angle et Tantie, 7 les tuyaux, 8 le toit. */
export function zone(x: number, z: number, y: number) { const X = Math.abs(x - MID); if (z < 34) return 0; if (y > Y3 - 0.45 && X < 12.1) return 8; if (z < 44) return 1; if (z < 48) return 2; if (z >= 82) return X > 11.9 ? 6 : 7; return z < 64 ? 3 : z < 66.2 ? 4 : 5; }
/** Avancement, pour classer ceux qui n'ont pas servi. */
export function progress(x: number, z: number, y: number) { const s = zone(x, z, y), X = Math.abs(x - MID); return s + Math.max(0, Math.min(0.99, [(z - 16) / 18, (z - 34) / 10, X / 14, (z - 48) / 16, (z - 64) / 2.2, (z - 66.2) / 15.8, (z - 82) / 6, (12 - X) / 9, (88 - z) / 40][s])); }
/** Direction de la course, pour que la caméra tourne toute seule aux angles. Devant la façade, elle attend que tu choisisses ton côté. */
export function heading(x: number, z: number, y: number) { const s = zone(x, z, y), d = x > MID ? 1 : -1, X = Math.abs(x - MID), H = Math.PI / 2; if (s === 2) return X < 2.5 || X > 12.6 ? 0 : d * H; if (s === 6) return z < 84.4 ? 0 : -d * H; if (s === 7) return -d * H; return s === 8 ? Math.PI : 0; }
