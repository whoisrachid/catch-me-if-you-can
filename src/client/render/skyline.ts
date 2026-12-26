import * as THREE from 'three';
import { Builder } from './geo';

/** Les tours au loin, dans la brume : teintes pâles, fenêtres discrètes, pieds cachés derrière la route. [x, largeur, hauteur, recul, couleur, toit] */
const WALL = ['#a9c9de', '#bfd6e3', '#d9d3c4', '#9dbfd6', '#cfe0e8', '#e2cdb4'], GLASS = ['#7fa9c6', '#93b6cc', '#b3ab98', '#769fbd', '#a3c0d0', '#bfa588'];
const TOWERS: [number, number, number, number, number, 'plat' | 'antenne' | 'marches' | 'biseau'][] = [
  [-46, 7, 9, 3, 1, 'plat'], [-38, 6, 12, 0, 0, 'marches'], [-31, 7, 8, 3, 5, 'plat'], [-24.5, 5.5, 13.5, 0, 3, 'plat'], [-18.5, 6, 9.5, 3, 4, 'biseau'], [-12.5, 5.5, 16, 0, 1, 'antenne'], [-6.5, 6, 11, 4, 2, 'plat'],
  [-0.5, 5.4, 19.5, 0, 0, 'marches'], [5.8, 5.6, 11, 3, 5, 'plat'], [11.6, 5, 13.8, 0, 4, 'biseau'], [17.6, 6.4, 10, 3, 3, 'plat'], [24, 5.6, 14, 0, 1, 'antenne'], [30.5, 6.6, 8.5, 3, 2, 'plat'], [37, 5.6, 11.5, 0, 0, 'marches'], [44, 7, 9, 3, 4, 'plat']];
function city() {
  const b = new Builder();
  for (const [x, w, h, z, c, top] of TOWERS) {
    b.at(x, 0, -z, 0.42); const W = WALL[c], G = GLASS[c], d = w * 0.8; b.box(w, h + 12, d, W, 0, h / 2 - 6, 0);
    for (let y = 1.1; y < h - 0.8; y += 1.5) b.box(w * 0.78, 0.62, 0.06, G, 0, y, d / 2).box(0.06, 0.62, d * 0.74, G, -w / 2, y, 0);
    if (top === 'plat') b.box(w * 0.4, 0.8, d * 0.4, G, 0, h + 0.4, 0); else if (top === 'antenne') b.box(w * 0.55, 1.1, d * 0.55, W, 0, h + 0.55, 0).box(0.24, 4, 0.24, G, 0, h + 3, 0); else if (top === 'marches') b.box(w * 0.7, 1.5, d * 0.7, W, 0, h + 0.75, 0).box(w * 0.4, 1.5, d * 0.4, W, 0, h + 2.2, 0); else b.box(w * 0.86, 2.4, d * 0.86, W, 0, h - 0.1, 0, [0, 0, 0.3]);
  }
  return b;
}
export const NUAGES: [number, number, number][][] = [[[-3.1, 0, 1.5], [-1.2, 0.8, 2.2], [1.3, 0.5, 1.9], [3.2, -0.1, 1.3]], [[-2.2, 0, 1.3], [-0.3, 0.6, 1.9], [1.9, 0.1, 1.5]]];
export function cloud(b: Builder, L: [number, number, number][]) { for (const [x, y, r] of L) b.add(new THREE.IcosahedronGeometry(r, 2), '#ffffff', x, y, 0, undefined, [1, 0.82, 0.6]); for (const [x, y, r] of L) b.add(new THREE.IcosahedronGeometry(r * 0.96, 2), '#dbeefa', x, y - r * 0.2, -0.35, undefined, [1, 0.82, 0.5]); return b; }

/** Le soleil : un disque, et une couronne de rayons qui tourne à part. */
export function soleil(flat: THREE.Material) {
  const r = new Builder().at(0, 0, 0); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; r.add(new THREE.ConeGeometry(0.62, 1.7, 3), '#ffb62e', Math.sin(a) * 4, Math.cos(a) * 4, 0, [0, 0, -a], [1, 1, 0.2]); }
  const d = new Builder().at(0, 0, 0); d.add(new THREE.CircleGeometry(2.8, 36), '#ffd23f', 0, 0, 0.1).add(new THREE.CircleGeometry(2.15, 32), '#ffe680', -0.15, 0.15, 0.2);
  const rays = new THREE.Group(), g = new THREE.Group(); rays.add(r.mesh(flat, false)); g.add(rays, d.mesh(flat, false)); return { g, rays };
}
/** Le fond de l'accueil : tours au loin, nuages et soleil. Trois appels de dessin, rien pendant les parties. */
export class Skyline {
  readonly group = new THREE.Group(); private clouds: THREE.Object3D[] = []; private sun: THREE.Group; private towers = new THREE.Group(); private road = new THREE.Vector3(); private rays: THREE.Object3D; private v = new THREE.Vector3(); private edge = [0, 0, 0, 0]; private asked = 0; private low = 0;
  constructor(parent: THREE.Group, x: number, y: number, z: number) {
    const low = Builder.low; Builder.low = false;
    const m = city().mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#4d5a66', fog: false }), false) as THREE.Mesh, o = this.towers; m.receiveShadow = false; o.add(m); this.road.set(x, y, z); o.rotation.y = 0.2; this.group.add(o);
    const flat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    for (const L of NUAGES) { const c = new THREE.Group(); c.add(cloud(new Builder().at(0, 0, 0), L).mesh(flat, false)); this.clouds.push(c); this.group.add(c); }
    const S = soleil(flat); this.sun = S.g; this.rays = S.rays; this.group.add(this.sun); Builder.low = low; parent.add(this.group);
  }
  /** Nuages et soleil se rangent d'après l'écran : jamais sous le logo ni sous les boutons du haut. */
  place(cam: THREE.PerspectiveCamera, now: number, w: number, h: number, box: () => [logoRight: number, cornerLeft: number, cornerBottom: number, logoBottom: number]) {
    if (now - this.asked > 500) { this.asked = now; this.edge = box(); this.low = this.edge[3]; } cam.updateMatrixWorld(); const t = now / 1000, [L, C, B] = this.edge, D = 122, px = (2 * D * Math.tan((cam.fov * Math.PI) / 360)) / h, tall = h > w;
    const put = (o: THREE.Object3D, x: number, y: number, r: number) => { this.v.set((x - w / 2) * px, (h / 2 - y) * px, -D).applyMatrix4(cam.matrixWorld); o.position.copy(this.v); o.quaternion.copy(cam.quaternion); o.scale.setScalar(r * px); };
    const u = Math.min(w, h * 2) / 1200, k = Math.max(0.55, u); this.v.copy(this.road).project(cam); const rx = (this.v.x * 0.5 + 0.5) * w, ry = (0.5 - this.v.y * 0.5) * h;
    // les tours restent entre le haut de l'écran et la route, et leurs pieds passent derrière
    const narrow = !tall && C - rx < 150 * k, bx = tall ? w * 0.86 : narrow ? C - 34 : rx - 14 * k, top = tall ? B + 12 : 20 * k, P = 108, pp = (px * P) / D; const f = (Math.max(40, Math.min(ry, tall ? this.low + 80 : h) - top) * pp) / 23.6; this.v.set((bx - w / 2) * pp, (h / 2 - ry) * pp - 1.2 * f, -P).applyMatrix4(cam.matrixWorld); this.towers.position.copy(this.v); this.towers.scale.setScalar(f);
    this.clouds[1].visible = true; if (tall) { put(this.clouds[0], w * 0.2 + Math.sin(t * 0.12) * 6, B + 22, 5.4); put(this.clouds[1], w * 0.68 + Math.sin(t * 0.1 + 2) * 6, B + 16, 5); put(this.sun, w * 0.55, B - 22, 5); }
    else { const a = L + 14, e = narrow ? bx - 74 : C - 46 * k, s = e - a; this.clouds[1].visible = s > 260 * k; put(this.clouds[0], a + s * (s > 260 * k ? 0.09 : 0.35) + Math.sin(t * 0.12) * 8, 34 * k, 9.5 * k); put(this.clouds[1], a + s * 0.33 + Math.sin(t * 0.1 + 2) * 8, 40 * k, 9 * k); put(this.sun, e, 36 * k, 7 * k); }
    this.rays.rotation.z = t * 0.12;
  }
}
