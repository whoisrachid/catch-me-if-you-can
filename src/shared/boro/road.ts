import { CFG, DT } from '../config';
import type { Rng } from '../rng';
import type { Body } from '../types';

/**
 * Boro d'enjaillement : tout le monde est sur le toit du bus.
 * Le repère est celui du bus : le toit ne bouge pas, c'est la rue qui défile et les forces qui secouent.
 * Avant du bus = +z. À droite quand on regarde devant = -x.
 */
export const BORO = 'boro';
export const BORO_NAME = 'Boro d’enjaillement';
export const ROOF = { x: 40, z: 40, w: 2.4, l: 6.4 }; // centre, demi-largeur, demi-longueur
export const B = {
  wait: 4, // compte à rebours avant le départ
  time: 90, // au terminus, l'ambiance départage ceux qui restent
  speed: 11, // vitesse de la rue, m/s
  walk: 3.5, grip: 8, danceGrip: 4.4, stunGrip: 2.4, air: 1.2, airForce: 0.3,
  pushCd: 2.4, pushReach: 1.45, pushV: 5.6, pushStun: 0.35,
  megaR: 2.7, megaV: 7.5,
  styleRate: 9, // ambiance gagnée par seconde de danse, doublée quand le bus secoue
  hang: 3.2, hangNeed: 4,
  ahead: 5, // les joueurs reçoivent ce qui arrive dans les 5 prochaines secondes
};
export type EvKind = 'virage' | 'frein' | 'gaz' | 'bosse' | 'branche';
/** `dir` : pour un virage, côté vers lequel on est projeté ; pour une branche, côté bloqué (+1 = +x = gauche). */
export type RoadEv = [id: number, kind: EvKind, t: number, dur: number, dir: number, power: number];

/** Tout le trajet est tiré d'avance, de plus en plus violent. */
export function makeRoad(rng: Rng): RoadEv[] {
  const out: RoadEv[] = []; let t = B.wait + 3, id = 0, last: EvKind | '' = ''; const end = B.wait + B.time - 3;
  while (t < end) {
    const lv = (t - B.wait) / B.time; let k: EvKind; do k = rng.pick(['virage', 'virage', 'virage', 'frein', 'gaz', 'bosse', 'bosse', 'branche', 'branche'] as const); while (k === last && k !== 'virage'); last = k;
    const dir = rng.chance(0.5) ? 1 : -1, p = 17 + lv * 20.5 + rng.range(0, 2);
    if (k === 'virage') { const d = rng.range(1.9, 2.6); out.push([id++, k, t, d, dir, p]); if (lv > 0.45 && rng.chance(0.45)) out.push([id++, 'bosse', t + d * 0.6, 0, dir, 1]); t += d; }
    else if (k === 'frein' || k === 'gaz') { out.push([id++, k, t, 1.1, 1, p * 1.15]); t += 1.1; }
    else { out.push([id++, k, t, 0, dir, 1]); t += 0.5; if (k === 'branche' && lv > 0.3 && rng.chance(0.4)) { t += 0.75; out.push([id++, k, t, 0, -dir, 1]); t += 0.4; } }
    t += 2.2 - lv * 1.45 + rng.range(0, 0.6);
  }
  return out.sort((a, b) => a[2] - b[2]);
}

/** Force ressentie sur le toit à l'instant t. */
export function forceAt(evs: RoadEv[], t: number): [number, number] {
  let x = 0, z = 0;
  for (const [, k, t0, d, dir, p] of evs) { if (!d || t <= t0 || t >= t0 + d) continue; const f = p * Math.min(1, Math.sin((Math.PI * (t - t0)) / d) * 1.6); if (k === 'virage') x += dir * f; else z += k === 'frein' ? f : -f; }
  return [x, z];
}
/** Position d'un obstacle le long du bus : il passe au centre à l'instant `t0`. */
export const obstacleZ = (t0: number, t: number) => ROOF.z + (t0 - t) * B.speed;
export const offRoof = (b: Body, m = 0.1) => Math.abs(b.x - ROOF.x) > ROOF.w + m || Math.abs(b.z - ROOF.z) > ROOF.l + m;

/**
 * Un pas sur le toit, de t - DT à t. Même code chez le joueur et sur le serveur.
 * Rend l'événement qui vient de toucher ce joueur, pour le son.
 */
export function stepRoof(b: Body, mx: number, mz: number, jump: boolean, dancing: boolean, t: number, evs: RoadEv[]): '' | 'bosse' | 'branche' {
  let vx = b.vx ?? 0, vz = b.vz ?? 0, hit: '' | 'bosse' | 'branche' = ''; const z0 = b.z, stun = (b.stun ?? 0) > t, l = stun ? 0 : Math.hypot(mx, mz), on = b.y <= 0 && !offRoof(b);
  const k = on ? (stun ? B.stunGrip : dancing && l < 0.05 ? B.danceGrip : B.grip) : B.air, [fx, fz] = forceAt(evs, t), g = on ? 1 : B.airForce;
  const tx = l > 0.05 ? (mx / l) * B.walk : 0, tz = l > 0.05 ? (mz / l) * B.walk : 0;
  vx += (tx - vx) * k * DT + fx * g * DT; vz += (tz - vz) * k * DT + fz * g * DT;
  if (l > 0.05) { const a = Math.atan2(mx, mz), d = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)); b.yaw += Math.max(-12 * DT, Math.min(12 * DT, d)); b.yaw = Math.atan2(Math.sin(b.yaw), Math.cos(b.yaw)); }
  if (jump && on && !stun) b.vy = CFG.jump;
  b.x += vx * DT; b.z += vz * DT;
  for (const [, kind, t0, , dir] of evs) {
    if (kind === 'bosse') { if (t0 > t - DT && t0 <= t && on && b.vy <= 0) { b.vy = 3.7; vx += dir * 1.3; b.stun = t + 0.95; hit = 'bosse'; } }
    else if (kind === 'branche' && obstacleZ(t0, t - DT) > z0 && obstacleZ(t0, t) <= b.z && dir * (b.x - ROOF.x) > -0.2) { vz = -6; vx = -dir * 3; b.vy = 2.4; b.stun = t + 1; hit = 'branche'; }
  }
  b.vy -= CFG.gravity * DT; b.y += b.vy * DT; if (b.y <= 0 && !offRoof(b)) { b.y = 0; b.vy = 0; }
  b.vx = vx; b.vz = vz; return hit;
}
