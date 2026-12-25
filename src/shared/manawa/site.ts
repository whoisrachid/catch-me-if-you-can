import { resolve, type Box } from '../collision';
import { CFG, DT } from '../config';
import type { Body } from '../types';

/**
 * Manawa Run. Les manawa sont les aides maçons : ils montent l'attiéké aux chefs maçons, tout en haut du chantier.
 * Le parcours fait le tour de l'immeuble : cour, trois montées, façade, rampe aux brouettes, planches suspendues, rampe de la grue, toit.
 */
export const MANAWA = 'manawa';
export const MANAWA_NAME = 'Manawa Run';
export const Y1 = 3, Y2 = 6.4, Y3 = 9.8; // premier palier, planches, toit
export const M = {
  wait: 4, time: 90, need: 50, // il faut une demi-bassine pour servir un chef
  run: 4.2, sand: 3.5, stairs: 4, dash: 5.8, dashTime: 1.3, dashCd: 6, grip: 10, air: 2.6, stunGrip: 2.6,
  stun: 0.75, safe: 0.9, // juste après un choc, on ne peut pas être touché de nouveau
  hit: 20, sack: 22, load: 22, fall: 28, push: 10, spill: 4, // attiéké renversé, sur 100
  pushCd: 1.6, pushV: 4.4, pushStun: 0.35, reach: 1.5, calm: 3, // pas de bousculade pendant les 3 premières secondes
  refill: 26, full: 85, // Tantie ressert, mais pas jusqu'en haut
};
/** Un sol, plat ou en pente régulière. `k` : vitesse propre (sable, marches). */
export interface Slab { x0: number; x1: number; z0: number; z1: number; a: number; b: number; ax?: 'x' | 'z'; v?: number }
const S = (x0: number, x1: number, z0: number, z1: number, a: number, b = a, ax: 'x' | 'z' = 'z', v?: number): Slab => ({ x0, x1, z0, z1, a, b, ax, v });
export const YARD = S(44, 76, 16, 34, 0), SAND = S(57, 63, 34, 44, 0, Y1, 'z', M.sand), STAIRS = S(46.5, 50.5, 34, 44, 0, Y1, 'z', M.stairs), BOARDS = S(69.5, 73.5, 34, 44, 0, Y1), FRONT = S(46, 76, 44, 48, Y1), EAST = S(72, 76, 48, 72, Y1, Y2), NE = S(69, 76, 72, 76, Y2), NW = S(39, 51, 72, 76, Y2), WEST = S(44, 48, 54, 72, Y3, Y2), TOP = S(44, 48, 48, 54, Y3), ROOF = S(48, 72, 48, 72, Y3);
export const SLABS = [YARD, SAND, STAIRS, BOARDS, FRONT, EAST, NE, NW, WEST, TOP, ROOF];
/** Les planches suspendues : elles se balancent sur le côté. */
export const PLANKS = [66.4, 62.2, 57.9, 53.6].map((x, i) => ({ x, w: 2.9, d: 2.5, amp: [0.7, 1.2, 1, 1.35][i], per: [4.4, 3.7, 4.8, 3.5][i], ph: i * 1.9 }));
export const plankZ = (i: number, t: number) => { const p = PLANKS[i]; return 74 + p.amp * Math.sin((t / p.per) * Math.PI * 2 + p.ph); };
export const CHEFS: [number, number][] = [[56, 51], [61.5, 51.5], [67, 51], [55.5, 58], [62, 59], [68.5, 58.5], [58, 66], [64.5, 67]];
export const TANTIES: [number, number][] = [[41.2, 74], [69.6, 69.4]];
/** Points de reprise après une chute. */
export const POINTS: [number, number, number][] = [[60, 0, 30], [66, Y1, 46], [71.6, Y2, 74], [48.6, Y2, 74], [46, Y3, 51]];

interface Solid extends Box { lo: number; hi: number }
const W = (x0: number, x1: number, z0: number, z1: number, lo: number, hi: number): Solid => ({ x0, x1, z0, z1, h: 1, lo, hi }), E = 0.2;
export const RAILS: Solid[] = [
  W(44 - E, 44, 16, 34, -1, 2), W(76, 76 + E, 16, 34, -1, 2), W(44, 76, 16 - E, 16, -1, 2), W(44, 46.5, 34, 34 + E, -1, 2), W(50.5, 57, 34, 34 + E, -1, 2), W(63, 69.5, 34, 34 + E, -1, 2), W(73.5, 76, 34, 34 + E, -1, 2),
  ...[SAND, STAIRS, BOARDS].flatMap((s) => [W(s.x0 - E, s.x0, 34, 44, -1, 3.9), W(s.x1, s.x1 + E, 34, 44, -1, 3.9)]),
  W(46, 46.5, 44 - E, 44, 2, 4.4), W(50.5, 57, 44 - E, 44, 2, 4.4), W(63, 69.5, 44 - E, 44, 2, 4.4), W(73.5, 76, 44 - E, 44, 2, 4.4), W(46 - E, 46, 44, 48, 2, 4.4),
  W(76, 76 + E, 44, 76, 2, 7.8), W(69, 76, 76, 76 + E, 5.4, 7.8), W(39, 51, 76, 76 + E, 5.4, 7.8), W(39 - E, 39, 72, 76, 5.4, 7.8), W(39, 44, 72 - E, 72, 5.4, 7.8),
  W(44 - E, 44, 60.5, 72, 5.4, 10.4), W(44 - E, 44, 48, 56.5, 8, 11.2), W(44, 48, 48 - E, 48, 9, 11.2),
  W(48, 72, 48 - E, 48, 9.3, 11.2), W(72, 72 + E, 48, 72, 9.3, 11.2), W(48, 72, 72, 72 + E, 9.3, 11.2),
];
export const BUILDING: Solid = W(48, 72, 48, 72, -9, 9.35);
const SOLIDS = [...RAILS, BUILDING];

/** Tirage reproductible à l'identique sur tous les appareils. */
export const pick = (seed: number, k: number, n: number) => { let h = (seed ^ Math.imul(k + 1, 0x9e3779b1)) | 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) % n; };
const lin = (s: Slab, x: number, z: number) => { const k = s.ax === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0); return s.a + (s.b - s.a) * Math.max(0, Math.min(1, k)); };
export interface Foot { y: number; v?: number; plank: number }
/** Le sol sous un point, s'il y en a un à portée de pied. */
export function foot(x: number, z: number, y: number, t: number): Foot | null {
  let f: Foot | null = null; for (const s of SLABS) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) { const h = lin(s, x, z); if (h <= y + 0.45 && (!f || h > f.y)) f = { y: h, v: s.v, plank: -1 }; }
  if (!f && x < 69 && x > 51 && y > Y2 - 0.45) for (let i = 0; i < PLANKS.length; i++) { const p = PLANKS[i]; if (Math.abs(x - p.x) < p.w / 2 + 0.14 && Math.abs(z - plankZ(i, t)) < p.d / 2 + 0.14) return { y: Y2, plank: i }; } return f;
}

/** Les brouettes, qui dévalent : sur la rampe est, et plus lentement sur les planches de la cour. */
export interface Barrow { id: number; x: number; y: number; z: number }
const LANES = [-1.2, 0, 1.2];
export function barrows(seed: number, t: number): Barrow[] {
  const out: Barrow[] = [], T = t - M.wait; for (let k = Math.max(0, Math.floor((T - 9) / 2.2)); k * 2.2 <= T; k++) { const z = 74.5 - (T - k * 2.2) * 4.9; if (z > 45.2) out.push({ id: k, x: 74 + LANES[pick(seed, k, 3)], y: z > 72 ? Y2 : z < 48 ? Y1 : lin(EAST, 74, z), z }); }
  for (let k = Math.max(0, Math.floor((T - 6) / 3.1)); k * 3.1 <= T; k++) { const z = 43.8 - (T - k * 3.1) * 3.4; if (z > 34.2) out.push({ id: 1000 + k, x: 71.5 + (pick(seed, k + 500, 2) ? 0.95 : -0.95), y: lin(BOARDS, 71.5, z), z }); } return out;
}
/** Les sacs de ciment : une cible au sol, puis le sac. `left` : secondes avant l'impact. */
export interface Sack { id: number; x: number; y: number; z: number; left: number }
export const SACK = { every: 0.62, warn: 1.25, r: 0.8 };
export function sacks(seed: number, t: number): Sack[] { const out: Sack[] = [], T = t - M.wait; for (let k = Math.max(0, Math.floor((T - 0.6) / SACK.every)); k * SACK.every - SACK.warn <= T; k++) { const left = k * SACK.every - T, z = 55.5 + pick(seed, k + 9000, 31) * 0.5; if (left > -0.6) out.push({ id: k, x: 46 + LANES[pick(seed, k + 7000, 3)] * 0.92, y: lin(WEST, 46, z), z, left }); } return out; }
/** La palette de briques de la grue, qui descend et remonte sur la rampe ouest. */
export const LOAD = { x: 45.35, z: 64, w: 2.3, d: 1.7, per: 3.6 };
export const loadH = (t: number) => { const p = (((t % LOAD.per) + LOAD.per) % LOAD.per) / LOAD.per; return p < 0.26 ? 0 : p < 0.4 ? ((p - 0.26) / 0.14) * 3 : p < 0.86 ? 3 : 3 * (1 - (p - 0.86) / 0.14); };

export type Knock = 0 | 1 | 2 | 3;
/** Un pas sur le chantier. Même code chez le joueur et sur le serveur. Rend ce qui vient de cogner : brouette, sac ou palette. */
export function stepSite(b: Body, mx: number, mz: number, jump: boolean, dashUntil: number, seed: number, t: number): Knock {
  let vx = b.vx ?? 0, vz = b.vz ?? 0, hit: Knock = 0; const f = foot(b.x, b.z, b.y, t), on = !!f && b.vy <= 0 && b.y <= f.y + 0.06, stun = (b.stun ?? 0) > t, l = stun ? 0 : Math.hypot(mx, mz);
  const v = l > 0.05 ? (dashUntil > t ? M.dash : (on && f!.v) || M.run) : 0, k = stun ? M.stunGrip : on ? M.grip : M.air; vx += ((v ? (mx / l) * v : 0) - vx) * k * DT; vz += ((v ? (mz / l) * v : 0) - vz) * k * DT;
  if (l > 0.05) { const a = Math.atan2(mx, mz), d = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)); b.yaw += Math.max(-13 * DT, Math.min(13 * DT, d)); b.yaw = Math.atan2(Math.sin(b.yaw), Math.cos(b.yaw)); }
  if (on && f!.plank >= 0) b.z += plankZ(f!.plank, t) - plankZ(f!.plank, t - DT);
  const x = b.x, z = b.z; b.x += vx * DT; b.z += vz * DT; if (t < M.wait) b.z = Math.min(b.z, 22); const wx = b.x, wz = b.z; for (const s of SOLIDS) if (b.y > s.lo - 0.5 && b.y < s.hi) resolve(b, [s]); if (b.x !== wx) vx = (b.x - x) / DT; if (b.z !== wz) vz = (b.z - z) / DT;
  if (on && jump && !stun) { b.vy = CFG.jump; b.y += b.vy * DT; }
  else { const g = foot(b.x, b.z, b.y + 0.05, t); if (on && g && Math.abs(g.y - b.y) < 0.4) { b.y = g.y; b.vy = 0; } else { b.vy -= CFG.gravity * DT; b.y += b.vy * DT; if (g && b.vy <= 0 && b.y <= g.y) { b.y = g.y; b.vy = 0; } } }
  if (t > (b.stun ?? 0) + M.safe) {
    if (b.x > 69 && b.z < 75.5 && b.z > 34) for (const o of barrows(seed, t)) { const dx = b.x - o.x, dz = b.z - o.z; if (Math.abs(dx) < 0.72 && Math.abs(dz) < 0.95 && b.y - o.y < 0.5) { hit = 1; vx = Math.sign(dx || 1) * 2.6; vz = -4.2; break; } }
    else if (b.x < 48.4 && b.z < 72 && b.z > 53) {
      for (const s of sacks(seed, t)) if (s.left <= 0 && s.left > -0.12 && Math.hypot(b.x - s.x, b.z - s.z) < SACK.r) { hit = 2; const d = Math.hypot(b.x - s.x, b.z - s.z) || 1; vx = ((b.x - s.x) / d) * 2.6; vz = ((b.z - s.z) / d) * 2.6 + 1.2; break; }
      if (!hit && Math.abs(b.x - LOAD.x) < LOAD.w / 2 + 0.24 && Math.abs(b.z - LOAD.z) < LOAD.d / 2 + 0.24 && loadH(t) < 1.45) { hit = 3; vz = b.z > LOAD.z ? 4 : -4; vx = 0; }
    }
    if (hit) { b.stun = t + M.stun; if (b.vy <= 0) b.vy = 0; }
  }
  b.vx = vx; b.vz = vz; return hit;
}
/** En l'air ? Sert aux animations. */
export const airborne = (b: Body, t: number) => { const f = foot(b.x, b.z, b.y, t); return !f || b.y > f.y + 0.09; };
/** Où en est-on : 0 la cour, 1 les montées, 2 la façade, 3 les brouettes, 4 l'angle, 5 les planches, 6 chez Tantie, 7 la grue, 8 le toit. */
export function zone(x: number, z: number, y: number) { if (z < 34) return 0; if (y > 9.4 && z < 72.3) return 8; if (z < 44) return 1; if (z < 48 && y < 5) return 2; if (x > 71.9 && z < 72) return 3; if (z >= 71.9) return x >= 69 ? 4 : x > 51 ? 5 : 6; return x < 48.5 ? 7 : 8; }
/** Avancement, pour classer ceux qui n'ont pas servi. */
export function progress(x: number, z: number, y: number) { const s = zone(x, z, y); return s + Math.max(0, Math.min(0.99, [(z - 16) / 18, (z - 34) / 10, (x - 46) / 28, (z - 48) / 24, (76 - x) / 7, (69 - x) / 18, (51 - x) / 5, (72 - z) / 18, (x - 44) / 28][s])); }
/** Direction de la course, pour que la caméra tourne toute seule aux angles. */
export function heading(x: number, z: number, y: number) { const s = zone(x, z, y), H = Math.PI / 2; if (s === 2) return x > 71.5 ? 0 : H; if (s === 3) return z > 71 ? -H : 0; if (s === 4 || s === 5) return -H; if (s === 6) return x < 48.5 && x > 43.6 ? Math.PI : -H; if (s === 7) return z < 55.5 ? H : Math.PI; return s === 8 ? H : 0; }
