import { resolve, type Box } from '../collision';
import { CFG, DT } from '../config';
import { MINIS } from '../minis';
import type { Body } from '../types';

/** La gare de gbakas : le lobby. On s'y promène en attendant, et l'on vote en se plaçant devant un gbaka. */
export const GARE = { x: 60, z: 60, w: 12, d: 7.5, front: 5, walk: 4.4, grip: 10, air: 1.6 };
/** Toujours quatre quais, quel que soit le nombre de jeux. La caméra regarde vers les z croissants : le premier quai est à gauche. */
export const QUAIS = 4;
export const CERCLE = 1.65;
export const quaiX = (i: number) => GARE.x + 6.9 - i * 4.6;
export const quaiZ = GARE.z + 1.6;
export type Jeu = keyof typeof MINIS | 'cache';
export const JEUX: Jeu[] = [...(Object.keys(MINIS) as (keyof typeof MINIS)[]), 'cache'];
export const nomJeu = (j: string) => (j === 'cache' ? 'Cache-cache' : MINIS[j as keyof typeof MINIS] ?? '');

const box = (x0: number, z0: number, x1: number, z1: number): Box => ({ x0: GARE.x + x0, x1: GARE.x + x1, z0: GARE.z + z0, z1: GARE.z + z1, h: 1 }), { w, d, front } = GARE;
export const MURS: Box[] = [box(-w - 9, front, w + 9, front + 9), box(-w - 9, -d - 9, w + 9, -d), box(-w - 9, -d - 9, -w, front + 9), box(w, -d - 9, w + 9, front + 9)];
/** Ceux qui vivent à la gare, contre les bordures et loin des cercles : la tantie derrière son étal à gauche, l'apprenti sur sa caisse à droite. */
export const TANTIE = { id: 201, x: GARE.x + 11.35, z: GARE.z - 3.4, yaw: -Math.PI / 2 }, ETAL = { x: GARE.x + 10.3, z: GARE.z - 3.4 }, APPRENTI = { id: 200, x: GARE.x - 10.9, z: GARE.z - 0.7, yaw: 2.1, y: 0.5 };
const OBJETS: Box[] = [box(9.75, -4.7, w + 8, -2.1), box(-w - 8, -1.1, -10.45, -0.3)], SOLIDES = [...MURS, ...OBJETS];
/** Assez près de l'étal pour prendre un cornet. */
export const presEtal = (x: number, z: number) => Math.abs(z - ETAL.z) < 2.1 && x > ETAL.x - 2.1;
/** Le ballon. Il reste dans la moitié avant : une limite l'empêche d'entrer dans les cercles. */
export const BALLON = { r: 0.42, x: GARE.x + 1.8, z: GARE.z - 1.7, zmax: quaiZ - CERCLE - 0.75 };
export interface Balle { x: number; y: number; z: number; vx: number; vy: number; vz: number }
export const balle = (): Balle => ({ x: BALLON.x, y: 0, z: BALLON.z, vx: 0, vy: 0, vz: 0 });
/** Un pas du ballon : tirs des joueurs, rebonds, roulement. Rend la force du tir s'il vient d'être tapé fort. */
export function stepBalle(o: Balle, L: Body[]): number {
  let tir = 0; const R = BALLON.r;
  for (const b of L) {
    const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), m = R + 0.27; if (d > m || o.y > b.y + 1.5 || b.y > o.y + 2 * R) continue; const ux = d > 0.01 ? dx / d : Math.sin(b.yaw), uz = d > 0.01 ? dz / d : Math.cos(b.yaw), v = (b.vx ?? 0) * ux + (b.vz ?? 0) * uz, k = o.vx * ux + o.vz * uz;
    o.x = b.x + ux * m; o.z = b.z + uz * m; const f = Math.max(0, v) * 1.75 + (v > 1 ? 1.6 : 0.3); if (k < f) { o.vx += ux * (f - k); o.vz += uz * (f - k); if (v > 1.5) { o.vy = Math.max(o.vy, b.y > 0.1 ? 5.2 : 2.6); tir = Math.max(tir, f); } }
  }
  const l = Math.hypot(o.vx, o.vz); if (l > 11) { o.vx *= 11 / l; o.vz *= 11 / l; } o.vy -= 15 * DT; o.x += o.vx * DT; o.y += o.vy * DT; o.z += o.vz * DT;
  if (o.y <= 0) { o.y = 0; o.vy = o.vy < -1.2 ? -o.vy * 0.55 : 0; const k = Math.exp(-1.1 * DT); o.vx *= k; o.vz *= k; if (Math.hypot(o.vx, o.vz) < 0.08) o.vx = o.vz = 0; }
  const x = o.x, z = o.z; resolve(o, SOLIDES, R); if (Math.abs(o.x - x) > 1e-6 && (o.x - x) * o.vx < 0) o.vx *= -0.68; if (Math.abs(o.z - z) > 1e-6 && (o.z - z) * o.vz < 0) o.vz *= -0.68; if (o.z > BALLON.zmax) { o.z = BALLON.zmax; if (o.vz > 0) o.vz *= -0.68; } return tir;
}
/** Quai où se tient quelqu'un, ou -1. */
export const quaiDe = (x: number, z: number) => { for (let i = 0; i < QUAIS; i++) if (Math.hypot(x - quaiX(i), z - quaiZ) < CERCLE) return i; return -1; };

/** Un pas dans la gare. Même code chez le joueur et sur le serveur. */
export function stepGare(b: Body, mx: number, mz: number, jump: boolean): boolean {
  let vx = b.vx ?? 0, vz = b.vz ?? 0; const on = b.y <= 0, l = Math.hypot(mx, mz), v = l > 0.05 ? GARE.walk : 0, k = on ? GARE.grip : GARE.air;
  vx += ((v ? (mx / l) * v : 0) - vx) * k * DT; vz += ((v ? (mz / l) * v : 0) - vz) * k * DT;
  if (v) { const a = Math.atan2(mx, mz), e = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)); b.yaw += Math.max(-13 * DT, Math.min(13 * DT, e)); b.yaw = Math.atan2(Math.sin(b.yaw), Math.cos(b.yaw)); }
  if (jump && on) b.vy = CFG.jump; const x = b.x, z = b.z; b.x += vx * DT; b.z += vz * DT; const wx = b.x, wz = b.z; resolve(b, SOLIDES); if (b.x !== wx) vx = (b.x - x) / DT; if (b.z !== wz) vz = (b.z - z) / DT;
  b.vy -= CFG.gravity * DT; b.y += b.vy * DT; if (b.y <= 0) { b.y = 0; b.vy = 0; } b.vx = vx; b.vz = vz; return false;
}

/**
 * Le tableau des départs : quels jeux arrivent aux quatre quais. Jusqu'à quatre jeux, ils sont tous là, à leur place.
 * Au-delà, on pioche dans un sac : un jeu ne revient pas tant que tous les autres ne sont pas passés.
 */
export class Departs {
  private sac: string[] = [];
  constructor(private tous: string[], private hasard: (n: number) => number) {}
  suivants(): string[] {
    if (this.tous.length <= QUAIS) return [...this.tous]; const out: string[] = [];
    while (out.length < QUAIS) { if (!this.sac.length) { this.sac = [...this.tous]; for (let i = this.sac.length - 1; i > 0; i--) { const j = this.hasard(i + 1); [this.sac[i], this.sac[j]] = [this.sac[j], this.sac[i]]; } } const i = this.sac.findIndex((j) => !out.includes(j)); out.push(this.sac.splice(i, 1)[0]); }
    return out;
  }
}
