import type { Body } from './types';
import { CFG } from './config';

/** Boîte vue du dessus. `see` : on voit au travers (barreaux). `h` : hauteur. */
export interface Box { x0: number; z0: number; x1: number; z1: number; h: number; see?: boolean }

/** Repousse un cercle hors des boîtes. */
export function resolve(p: { x: number; z: number }, boxes: Box[], r = CFG.radius) {
  for (let k = 0; k < 2; k++)
    for (const b of boxes) {
      if (p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
      const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 > r * r) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
      else {
        const l = p.x - b.x0, ri = b.x1 - p.x, t = p.z - b.z0, bo = b.z1 - p.z, m = Math.min(l, ri, t, bo);
        if (m === l) p.x = b.x0 - r; else if (m === ri) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r;
      }
    }
}

/** Distance (0 à 1) du premier impact d'un segment, 1 si rien n'est touché. */
export function rayHit(x0: number, z0: number, x1: number, z1: number, boxes: Box[], minH = 1.7, pad = 0): number {
  let best = 1; const dx = x1 - x0, dz = z1 - z0;
  for (const b of boxes) {
    if (b.see || b.h < minH) continue;
    let t0 = 0, t1 = best, ok = true;
    for (const [o, d, lo, hi] of [[x0, dx, b.x0 - pad, b.x1 + pad], [z0, dz, b.z0 - pad, b.z1 + pad]]) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { ok = false; break; } continue; }
      let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) { ok = false; break; }
    }
    if (ok) best = Math.min(best, t0);
  }
  return best;
}

export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (yaw: number, to: number, max: number) => { const d = wrap(to - yaw); return wrap(yaw + Math.max(-max, Math.min(max, d))); };

/**
 * Un pas de déplacement. Le même code tourne chez le client (prédiction)
 * et sur le serveur (autorité) : c'est ce qui rend le mouvement immédiat sans permettre la triche.
 */
export function stepBody(b: Body, mx: number, mz: number, run: boolean, jump: boolean, cop: boolean, dt: number, boxes: Box[]) {
  const l = Math.hypot(mx, mz);
  if (l > 0.05) {
    const v = run ? (cop ? CFG.copRun : CFG.run) : CFG.walk;
    b.x += (mx / l) * v * dt; b.z += (mz / l) * v * dt;
    b.yaw = turn(b.yaw, Math.atan2(mx, mz), 11 * dt);
  }
  if (jump && b.y <= 0) b.vy = CFG.jump;
  b.vy -= CFG.gravity * dt; b.y += b.vy * dt;
  if (b.y <= 0) { b.y = 0; b.vy = 0; }
  resolve(b, boxes);
}
