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
export const MURS: Box[] = [box(-w - 1, front, w + 1, front + 6), box(-w - 1, -d - 1, w + 1, -d), box(-w - 1, -d - 1, -w, front + 6), box(w, -d - 1, w + 1, front + 6)];
/** Quai où se tient quelqu'un, ou -1. */
export const quaiDe = (x: number, z: number) => { for (let i = 0; i < QUAIS; i++) if (Math.hypot(x - quaiX(i), z - quaiZ) < CERCLE) return i; return -1; };

/** Un pas dans la gare. Même code chez le joueur et sur le serveur. */
export function stepGare(b: Body, mx: number, mz: number, jump: boolean): boolean {
  let vx = b.vx ?? 0, vz = b.vz ?? 0; const on = b.y <= 0, l = Math.hypot(mx, mz), v = l > 0.05 ? GARE.walk : 0, k = on ? GARE.grip : GARE.air;
  vx += ((v ? (mx / l) * v : 0) - vx) * k * DT; vz += ((v ? (mz / l) * v : 0) - vz) * k * DT;
  if (v) { const a = Math.atan2(mx, mz), e = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)); b.yaw += Math.max(-13 * DT, Math.min(13 * DT, e)); b.yaw = Math.atan2(Math.sin(b.yaw), Math.cos(b.yaw)); }
  if (jump && on) b.vy = CFG.jump; const x = b.x, z = b.z; b.x += vx * DT; b.z += vz * DT; const wx = b.x, wz = b.z; resolve(b, MURS); if (b.x !== wx) vx = (b.x - x) / DT; if (b.z !== wz) vz = (b.z - z) / DT;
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
