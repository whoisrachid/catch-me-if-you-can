import { resolve, type Box } from '../collision';
import { CFG, DT } from '../config';
import type { Body } from '../types';

/** Le dernier garba : une cour fermée, un seul plat, soixante bouchées pour tout le monde. */
export const GARBA = 'garba';
export const GARBA_NAME = 'Le dernier garba';
export const YARD = { x: 40, z: 40, w: 10.5, d: 7.5 }; // centre et demi-dimensions
export const G = {
  wait: 4, time: 120,
  bites: 60, double: 10, // les dernières bouchées comptent double
  walk: 4.2, carry: 3.9, dash: 5.4, /* élan de celui qui vient de prendre le plat */ hot: 5.7, oilWalk: 2, grip: 9, oilGrip: 0.9, stunGrip: 3.2, air: 1.5,
  firstBite: 0.4, bite: 0.4,
  grabCd: 1.1, reach: 1.5, robbed: 1, shield: 1.3, miss: 0.35, // rater son coup fait trébucher
  pushV: 4.6, pushStun: 0.3,
  throwDist: 6, throwTime: 1.05, slip: 0.95,
  hold: 9, warn: 3.2, // la tantie fait lâcher le plat au bout de 9 secondes
  hotTime: 3, pimBack: 12,
};
const box = (x: number, z: number, w: number, d: number, h = 0.9): Box => ({ x0: YARD.x + x - w / 2, x1: YARD.x + x + w / 2, z0: YARD.z + z - d / 2, z1: YARD.z + z + d / 2, h });
export const TABLES = [box(-5.6, 3.3, 2.6, 1.3), box(5.6, 3.3, 2.6, 1.3), box(-5.6, -3, 2.6, 1.3), box(5.6, -3, 2.6, 1.3)];
export const COUNTER = box(0, 6.7, 5, 1.6, 1.1);
const T = 1;
export const SOLIDS: Box[] = [...TABLES, COUNTER, box(0, YARD.d + T / 2, YARD.w * 2 + 2, T, 1.3), box(0, -YARD.d - T / 2, YARD.w * 2 + 2, T, 1.3), box(YARD.w + T / 2, 0, T, YARD.d * 2 + 2, 1.3), box(-YARD.w - T / 2, 0, T, YARD.d * 2 + 2, 1.3)];
export const OIL = { x: YARD.x, z: YARD.z - 3.4, rx: 1.75, rz: 1.15 };
export const PIMENTS: [number, number][] = [[YARD.x - 8.6, YARD.z], [YARD.x + 8.6, YARD.z]];
export const inOil = (x: number, z: number, k = 1) => ((x - OIL.x) / (OIL.rx * k)) ** 2 + ((z - OIL.z) / (OIL.rz * k)) ** 2 < 1;

/** Le plat : dans les mains de `by`, ou en l'air de `f` vers `to`, ou posé au sol en `to`. */
export interface Plate { by: number; f: [number, number]; to: [number, number]; t0: number; t1: number }
export const plateAt = (p: Plate, t: number): [number, number, number] => { const k = Math.max(0, Math.min(1, (t - p.t0) / Math.max(0.01, p.t1 - p.t0))); return [p.f[0] + (p.to[0] - p.f[0]) * k, 0.95 * (1 - k) + Math.sin(Math.PI * k) * 2.3 + 0.06, p.f[1] + (p.to[1] - p.f[1]) * k]; };

/** Un pas dans la cour. Même code chez le joueur et sur le serveur. Rend vrai si l'on vient de glisser. */
export function stepYard(b: Body, mx: number, mz: number, jump: boolean, carrying: boolean, dashUntil: number, hotUntil: number, t: number): boolean {
  let vx = b.vx ?? 0, vz = b.vz ?? 0, slip = false; const stun = (b.stun ?? 0) > t, on = b.y <= 0, l = stun ? 0 : Math.hypot(mx, mz), oil = on && inOil(b.x, b.z);
  if (oil && !stun && Math.hypot(vx, vz) > 2.5) { b.stun = t + G.slip; slip = true; }
  const v = l > 0.05 ? (oil ? G.oilWalk : hotUntil > t ? G.hot : carrying ? (dashUntil > t ? G.dash : G.carry) : G.walk) : 0, k = !on ? G.air : oil ? (stun || slip ? G.oilGrip : 4) : stun ? G.stunGrip : G.grip;
  vx += ((v ? (mx / l) * v : 0) - vx) * k * DT; vz += ((v ? (mz / l) * v : 0) - vz) * k * DT;
  if (l > 0.05) { const a = Math.atan2(mx, mz), d = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)); b.yaw += Math.max(-13 * DT, Math.min(13 * DT, d)); b.yaw = Math.atan2(Math.sin(b.yaw), Math.cos(b.yaw)); }
  if (jump && on && !stun && !slip) b.vy = CFG.jump;
  const x = b.x, z = b.z; b.x += vx * DT; b.z += vz * DT; const wx = b.x, wz = b.z; resolve(b, SOLIDS); if (b.x !== wx) vx = (b.x - x) / DT; if (b.z !== wz) vz = (b.z - z) / DT;
  b.vy -= CFG.gravity * DT; b.y += b.vy * DT; if (b.y <= 0) { b.y = 0; b.vy = 0; }
  b.vx = vx; b.vz = vz; return slip;
}
