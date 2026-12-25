import * as THREE from 'three';
import type { Builder } from './geo';

/** Éléments de rue communs aux minijeux, volontairement très légers. */
export function palm(b: Builder, x: number, y: number, z: number, k = 1) {
  b.cyl(0.13, 0.2, 5.4, '#a5764a', x, y + 2.8, z, [0, 0, k * 0.07], 7); for (let a = 0; a < 7; a++) { const g = (a / 7) * Math.PI * 2; b.add(new THREE.ConeGeometry(0.34, 2.3, 4), a % 2 ? '#2f8f3a' : '#49b857', x - k * 0.2 + Math.cos(g), y + 5.35, z + Math.sin(g), [Math.sin(g) * 1.85, 0, -Math.cos(g) * 1.85], [1, 1, 0.35]); } b.add(new THREE.IcosahedronGeometry(0.22, 0), '#7a4a2a', x - k * 0.2, y + 5.2, z + 0.25);
}
const SKIN = ['#6b4226', '#8a5530', '#5a3520'], CLOTH = ['#e8443a', '#ffc928', '#2f6fde', '#12875a', '#fff', '#ff8a1f', '#0fa3b1'];
/** Un passant immobile, bras levés ou non. */
export function passer(b: Builder, x: number, y: number, z: number, i: number, up: boolean) {
  const p = SKIN[i % 3]; b.cyl(0.17, 0.23, 0.72, CLOTH[i % 7], x, y + 0.98, z, undefined, 6).cyl(0.16, 0.16, 0.5, '#2b3350', x, y + 0.4, z, undefined, 6).add(new THREE.IcosahedronGeometry(0.23, 1), p, x, y + 1.56, z).add(new THREE.IcosahedronGeometry(0.2, 0), '#17171c', x, y + 1.68, z); for (const q of [-1, 1]) b.cyl(0.055, 0.055, 0.55, p, x, y + (up ? 1.55 : 1.05), z + q * 0.3, [q * (up ? 0.5 : -0.25), 0, 0], 5);
}
