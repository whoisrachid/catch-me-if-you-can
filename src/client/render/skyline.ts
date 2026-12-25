import * as THREE from 'three';
import { Builder } from './geo';

const PALE = '#eef3f8', SHADE = '#cfd8e0', CABLE = '#ffffff';
/**
 * Le pont ADO à l'horizon : un pylône blanc en Y renversé, posé à cheval sur la route,
 * et ses haubans en éventail (11 d'un côté, 8 de l'autre, comme le vrai).
 */
function bridge() {
  const b = new Builder().at(0, 0, 0), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), e = new THREE.Euler();
  const bar = (A: THREE.Vector3, B: THREE.Vector3, w: number, d: number, c: string) => { const v = B.clone().sub(A), l = v.length(), m = A.clone().add(B).multiplyScalar(0.5); e.setFromQuaternion(q.setFromUnitVectors(up, v.normalize())); b.box(w, l + 0.12, d, c, m.x, m.y, m.z, [e.x, e.y, e.z]); };
  // jambes courbes qui se rejoignent, puis le mât
  const N = 9, leg = (s: number, t: number) => new THREE.Vector3(s * (0.55 + 6.6 * (1 - t) ** 1.75), -1.5 + t * 16.5, 0);
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) bar(leg(s, i / N), leg(s, (i + 1) / N), 1.25 - i * 0.03, 1.7 - i * 0.05, PALE);
  bar(new THREE.Vector3(0, 14, 0), new THREE.Vector3(0, 23.6, 0), 1.75, 1.35, PALE); for (const z of [-0.7, 0.7]) for (let i = 0; i < 5; i++) b.box(0.55, 0.75, 0.05, '#8fa0a8', 0, 18.6 + i * 1.02, z);
  for (const s of [-1, 1]) b.box(3, 7, 3.6, SHADE, s * 7.15, -3.6, 0).box(3.5, 0.45, 4.1, PALE, s * 7.15, 0, 0); // socles, posés dans la lagune
  // tablier, bordures et piles
  b.box(6.4, 0.75, 74, SHADE, 0, 3.6, 0); for (const s of [-1, 1]) b.box(0.3, 0.6, 74, PALE, s * 3.2, 4.2, 0); for (const z of [-34, -25, 25, 34]) b.box(3, 8, 1.3, SHADE, 0, -0.4, z);
  for (const [n, s] of [[11, 1], [8, -1]]) for (let i = 0; i < n; i++) { const k = i / (n - 1); bar(new THREE.Vector3(0, 15.6 + k * 7.4, 0), new THREE.Vector3(0, 4, s * (5 + k * (n > 8 ? 25 : 19))), 0.13, 0.13, CABLE); }
  return b;
}
/** La lagune Ébrié et la rive d'en face : sans elles, le pont flotterait dans le ciel. Unité : celle du pont. */
function lagoon() {
  const b = new Builder().at(0, 0, 0), R = (n: number) => { const q = Math.sin(n * 91.7) * 43758.5; return q - Math.floor(q); };
  b.box(400, 30, 0.1, '#4fb0d8', 0, -12.6, 0).box(400, 0.5, 0.1, '#7fcbe6', 0, 2.2, 0.1); for (let i = 0; i < 90; i++) b.box(2 + R(i) * 4, 0.14, 0.05, '#a9def0', -90 + i * 2 + R(i + 9), -1.6 + R(i + 40) * 3.2, 0.2);
  for (let i = 0; i < 26; i++) { const h = 2 + R(i + 70) * 5; b.box(2.6 + R(i + 5) * 2, h, 0.1, ['#b9d3e2', '#c9dce6', '#a9c8dc'][i % 3], -104 + i * 8 + R(i + 3) * 4, 2.6 + h / 2, -0.4); }
  for (let i = 0; i < 90; i++) b.add(new THREE.CircleGeometry(1.5 + R(i + 20) * 0.9, 12), i % 2 ? '#5fae7c' : '#6fbb88', -110 + i * 2.45, 2.75 + R(i + 31) * 0.5, -0.2 + (i % 2) * 0.1); return b.box(400, 0.7, 0.1, '#e6d3a6', 0, 2.5, 0.05);
}
function cloud(b: Builder, L: [number, number, number][]) { for (const [x, y, r] of L) b.add(new THREE.IcosahedronGeometry(r, 2), '#ffffff', x, y, 0, undefined, [1, 0.82, 0.6]); for (const [x, y, r] of L) b.add(new THREE.IcosahedronGeometry(r * 0.96, 2), '#dbeefa', x, y - r * 0.2, -0.35, undefined, [1, 0.82, 0.5]); return b; }

/** Le fond de l'accueil : pont, nuages et soleil. Cinq appels de dessin, rien pendant les parties. */
export class Skyline {
  readonly group = new THREE.Group(); private clouds: THREE.Object3D[] = []; private sun = new THREE.Group(); private pont = new THREE.Group(); private bay = new THREE.Group(); private road = new THREE.Vector3(); private rays: THREE.Object3D; private v = new THREE.Vector3(); private edge = [0, 0, 0, 0]; private asked = 0; private low = 0;
  constructor(parent: THREE.Group, x: number, y: number, z: number) {
    const low = Builder.low; Builder.low = false;
    const m = bridge().mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#6d7680', fog: false }), false) as THREE.Mesh, o = this.pont; m.receiveShadow = false; o.add(m); this.road.set(x, y, z); o.rotation.y = 0.62; this.group.add(o);
    const flat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    this.bay.add(lagoon().mesh(flat, false)); this.group.add(this.bay);
    for (const L of [[[-3.1, 0, 1.5], [-1.2, 0.8, 2.2], [1.3, 0.5, 1.9], [3.2, -0.1, 1.3]], [[-2.2, 0, 1.3], [-0.3, 0.6, 1.9], [1.9, 0.1, 1.5]]] as [number, number, number][][]) { const c = new THREE.Group(); c.add(cloud(new Builder().at(0, 0, 0), L).mesh(flat, false)); this.clouds.push(c); this.group.add(c); }
    const r = new Builder().at(0, 0, 0); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; r.add(new THREE.ConeGeometry(0.62, 1.7, 3), '#ffb62e', Math.sin(a) * 4, Math.cos(a) * 4, 0, [0, 0, -a], [1, 1, 0.2]); }
    const d = new Builder().at(0, 0, 0); d.add(new THREE.CircleGeometry(2.8, 36), '#ffd23f', 0, 0, 0.1).add(new THREE.CircleGeometry(2.15, 32), '#ffe680', -0.15, 0.15, 0.2);
    this.rays = new THREE.Group(); this.rays.add(r.mesh(flat, false)); this.sun.add(this.rays, d.mesh(flat, false)); this.group.add(this.sun); Builder.low = low; parent.add(this.group);
  }
  /** Nuages et soleil se rangent d'après l'écran : jamais sous le logo ni sous les boutons du haut. */
  place(cam: THREE.PerspectiveCamera, now: number, w: number, h: number, box: () => [logoRight: number, cornerLeft: number, cornerBottom: number, logoBottom: number]) {
    if (now - this.asked > 500) { this.asked = now; this.edge = box(); this.low = this.edge[3]; } cam.updateMatrixWorld(); const t = now / 1000, [L, C, B] = this.edge, D = 122, px = (2 * D * Math.tan((cam.fov * Math.PI) / 360)) / h, tall = h > w;
    const put = (o: THREE.Object3D, x: number, y: number, r: number) => { this.v.set((x - w / 2) * px, (h / 2 - y) * px, -D).applyMatrix4(cam.matrixWorld); o.position.copy(this.v); o.quaternion.copy(cam.quaternion); o.scale.setScalar(r * px); };
    const u = Math.min(w, h * 2) / 1200, k = Math.max(0.55, u); this.v.copy(this.road).project(cam); const rx = (this.v.x * 0.5 + 0.5) * w, ry = (0.5 - this.v.y * 0.5) * h;
    // le pont tient tout entier entre le haut de l'écran et la route, pylône compris, et se décale s'il passerait sous les boutons
    const narrow = !tall && C - rx < 150 * k, bx = tall ? w * 0.93 : narrow ? C - 34 : rx - 14 * k, top = tall ? B + 12 : 20 * k, P = 108, pp = (px * P) / D; this.v.set((bx - w / 2) * pp, (h / 2 - ry) * pp, -P).applyMatrix4(cam.matrixWorld); this.pont.position.copy(this.v); const f = (Math.max(40, Math.min(ry, tall ? this.low + 80 : h) - top) * pp) / 23.6; this.pont.scale.setScalar(f); const q = 124 / P; this.v.set((bx - w / 2) * pp * q, (h / 2 - ry) * pp * q, -124).applyMatrix4(cam.matrixWorld); this.bay.position.copy(this.v); this.bay.quaternion.copy(cam.quaternion); this.bay.scale.setScalar(Math.min(1.1, f) * q);
    this.clouds[1].visible = true; if (tall) { put(this.clouds[0], w * 0.2 + Math.sin(t * 0.12) * 6, B + 22, 5.4); put(this.clouds[1], w * 0.68 + Math.sin(t * 0.1 + 2) * 6, B + 16, 5); put(this.sun, w * 0.55, B - 22, 5); }
    else { const a = L + 14, e = narrow ? bx - 74 : C - 46 * k, s = e - a; this.clouds[1].visible = s > 260 * k; put(this.clouds[0], a + s * (s > 260 * k ? 0.09 : 0.35) + Math.sin(t * 0.12) * 8, 34 * k, 9.5 * k); put(this.clouds[1], a + s * 0.33 + Math.sin(t * 0.1 + 2) * 8, 40 * k, 9 * k); put(this.sun, e, 36 * k, 7 * k); }
    this.rays.rotation.z = t * 0.12;
  }
}
