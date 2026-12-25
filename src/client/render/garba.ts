import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COUNTER, G, OIL, PIMENTS, TABLES, YARD, plateAt } from '../../shared/garba/yard';
import type { Snap } from '../../shared/types';
import type { Profile } from '../core/quality';
import { atlas } from './boro';
import { CharacterView } from './character';
import { Builder } from './geo';
import { palm, passer } from './street';

const SKY = '#8fd3f7', SIGN = ['GARBADROME CHEZ TANTIE', 'ICI ON MANGE BIEN', 'CRÉDIT EST MORT', 'ATTIÉKÉ THON PIMENT'];

/** La cour du garbadrome, à ciel ouvert. */
export class GarbaWorld {
  private group = new THREE.Group(); private plate = new THREE.Group(); private awning = new THREE.Group(); private food!: THREE.Object3D; private beam!: THREE.Mesh; private pims: THREE.Object3D[] = []; private tantie: CharacterView; private spot!: THREE.Mesh; private blobs: THREE.InstancedMesh | null = null; private blobN = 0; private m4 = new THREE.Matrix4(); private spin = 0; private at = new THREE.Vector3(YARD.x, 0, YARD.z);
  readonly seen = new Set<number>([0]);
  constructor(scene: THREE.Scene, q: Profile) {
    Builder.low = q.low; const O = this.group; scene.add(O); const mat = q.simple ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), far = new THREE.MeshLambertMaterial({ vertexColors: true });
    const { x: X, z: Z, w: W, d: D } = YARD, b = new Builder().at(0, 0, 0), o = new Builder().at(0, 0, 0), top = new Builder().at(0, 0, 0);
    // — sol en carreaux cassés, muret peint —
    b.box(W * 2, 0.1, D * 2, '#e9c98f', X, -0.05, Z); for (let i = 0; i < 14; i++) for (let j = 0; j < 10; j++) if ((i + j) % 2) b.box(W / 7 - 0.03, 0.012, D / 5 - 0.03, (i * 7 + j * 3) % 5 ? '#dfb877' : '#d9a868', X - W + (W / 7) * (i + 0.5), 0.002, Z - D + (D / 5) * (j + 0.5));
    const wall = (x: number, z: number, w: number, d: number) => b.box(w, 1.15, d, '#1a936f', x, 0.57, z).box(w + 0.02, 0.4, d + 0.02, '#0f6b50', x, 0.2, z).box(w + 0.14, 0.12, d + 0.14, '#fff3dc', x, 1.2, z); wall(X, Z + D + 0.15, W * 2 + 0.6, 0.3); wall(X, Z - D - 0.15, W * 2 + 0.6, 0.3); wall(X + W + 0.15, Z, 0.3, D * 2); wall(X - W - 0.15, Z, 0.3, D * 2);
    // — tables, bancs et assiettes vides —
    TABLES.forEach((t, i) => { const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, w = t.x1 - t.x0, d = t.z1 - t.z0, c = ['#e8443a', '#2f6fde', '#ff8a1f', '#0fa3b1'][i]; b.box(w, 0.08, d, c, x, 0.8, z).box(w - 0.1, 0.02, d - 0.5, '#fff6e2', x, 0.845, z); for (const a of [-1, 1]) for (const e of [-1, 1]) b.cyl(0.05, 0.05, 0.78, '#8a5530', x + a * (w / 2 - 0.15), 0.39, z + e * (d / 2 - 0.15), undefined, 6); for (const a of [-0.7, 0.7]) b.cyl(0.2, 0.14, 0.05, '#fff', x + a, 0.88, z + 0.1, undefined, 10).cyl(0.07, 0.06, 0.2, '#7fd6ff', x + a + 0.32, 0.95, z - 0.15, undefined, 8); b.cyl(0.06, 0.07, 0.24, '#c8243c', x, 0.97, z, undefined, 8); });
    // — comptoir —
    { const c = COUNTER, x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2, w = c.x1 - c.x0, d = c.z1 - c.z0; b.box(w, 1.02, d, '#ffc928', x, 0.51, z).box(w + 0.02, 0.3, d + 0.02, '#e8443a', x, 0.3, z).box(w + 0.2, 0.1, d + 0.2, '#8a4b2a', x, 1.06, z); b.cyl(0.5, 0.4, 0.3, '#9aa3b2', x - 1.5, 1.26, z, undefined, 12).ball(0.42, '#ffeeb0', x - 1.5, 1.38, z, [1, 0.5, 1]).cyl(0.42, 0.34, 0.24, '#3a3a44', x + 1.5, 1.23, z, undefined, 12); for (let i = 0; i < 5; i++) b.box(0.24, 0.12, 0.16, '#d98a4a', x + 1.3 + (i % 3) * 0.2, 1.38, z - 0.12 + (i % 2) * 0.24, [0, i, 0.2]);
      for (const a of [-1, 1]) top.cyl(0.08, 0.08, 3.4, '#8a4b2a', x + a * 2.9, 1.7, z + 1.5, undefined, 7); for (let i = 0; i < 9; i++) top.box(0.72, 0.08, 2.3, i % 2 ? '#fff' : '#e8443a', x - 2.88 + i * 0.72, 3.25, z + 1.1, [0.18, 0, 0]); }
    // — flaque d'huile et marmite renversée —
    b.add(new THREE.CylinderGeometry(0.42, 0.32, 0.5, 12), '#3a3a44', OIL.x + 2.1, 0.32, OIL.z - 1.5, [0, 0, 1.3]);
    const oil = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), q.simple ? new THREE.MeshLambertMaterial({ color: '#c98a12', transparent: true, opacity: 0.85 }) : new THREE.MeshStandardMaterial({ color: '#d59a17', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.88 })); oil.scale.set(OIL.rx, 1, OIL.rz); oil.position.set(OIL.x, 0.022, OIL.z); O.add(oil); const shine = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 24, 1, 0.6, 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.8 })); shine.scale.set(OIL.rx, 1, OIL.rz); shine.position.set(OIL.x, 0.03, OIL.z); O.add(shine);
    // — casiers de boissons, guirlandes —
    for (const [x, z, n] of [[X - W + 0.55, Z + D - 0.5, 3], [X + W - 0.55, Z + D - 0.5, 2], [X + W - 0.55, Z - D + 0.5, 3]]) for (let i = 0; i < n; i++) b.box(0.62, 0.34, 0.5, ['#e8443a', '#2f6fde', '#ffc928'][i], x, 0.18 + i * 0.36, z);
    for (const s of [-1, 1]) for (let i = 0; i <= 20; i++) o.box(0.3, 0.32, 0.02, ['#ff8a1f', '#fff', '#12875a'][i % 3], X - W + (W / 10) * i, 5 - Math.sin((i / 20) * Math.PI) * 0.8, Z + s * (D + 6.2)); for (const a of [-1, 1]) for (const s of [-1, 1]) o.cyl(0.06, 0.06, 5.2, '#8a5530', X + a * W, 2.6, Z + s * (D + 6.2), undefined, 6);
    // — le quartier autour —
    o.box(90, 0.1, 80, '#c98a55', X, -0.12, Z); const col = ['#f2b84b', '#e98a6b', '#7cc4b2', '#8fb4e3', '#e5a5b8', '#c9d47e'], R = (n: number) => { const k = Math.sin(n * 78.23) * 43758.5; return k - Math.floor(k); };
    for (let i = 0; i < 26; i++) { const side = i % 4, k = Math.floor(i / 4) - 3, h = 3.4 + Math.floor(R(i) * 3) * 2.2, w = 6.2, dist = side < 2 ? D + 11 : W + 11, x = side < 2 ? X + k * 7 : X + (side === 2 ? 1 : -1) * dist, z = side < 2 ? Z + (side ? 1 : -1) * dist : Z + k * 7, fx = side < 2 ? 0 : side === 2 ? -1 : 1, fz = side < 2 ? (side ? -1 : 1) : 0; o.box(w, h, w, col[i % 6], x, h / 2, z).box(w + 0.4, 0.25, w + 0.4, ['#b5452c', '#7a4a2a', '#4c5a6b'][i % 3], x, h + 0.1, z); for (let f = 0; f * 2.2 + 2.2 < h; f++) for (const j of [-1.7, 1.7]) o.box(fx ? 0.1 : 1.2, 1.1, fx ? 1.2 : 0.1, '#31506b', x + fx * (w / 2 + 0.02) + (fx ? 0 : j), 1.5 + f * 2.2, z + fz * (w / 2 + 0.02) + (fx ? j : 0)); }
    for (const [x, z] of [[-14, -9], [14, -10], [-15, 4], [15, 6], [-7, 13], [8, 13]]) palm(o, X + x, 0, Z + z, x > 0 ? 1 : -1);
    for (let i = 0; i < 34; i++) { const s = i % 4, u = (R(i + 50) * 2 - 1) * 0.94, off = 1.1 + R(i + 90) * 1.5; const x = s < 2 ? X + u * W : X + (s === 2 ? 1 : -1) * (W + off), z = s < 2 ? Z + (s ? 1 : -1) * (D + off) : Z + u * D; if (z > Z + D && Math.abs(x - X) < 3.6) continue; passer(o, x, 0, z, i, R(i + 130) < 0.55); }
    const m = b.mesh(mat) as THREE.Mesh, n = o.mesh(far, false) as THREE.Mesh; n.receiveShadow = false; O.add(m, n); this.awning.add(top.mesh(mat)); O.add(this.awning);
    // — textes peints —
    const S: THREE.BufferGeometry[] = [], lab = (r: number, w: number, h: number, x: number, y: number, z: number, yaw: number) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setY(k, 1 - (r + 1 - uv.getY(k)) / SIGN.length); S.push(g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z))); }; lab(0, 6, 0.95, X, 3.95, Z + D + 0.5, Math.PI); const front = S.pop()!; lab(1, 4.6, 0.62, X - W + 0.02, 0.76, Z, Math.PI / 2); lab(2, 4.2, 0.62, X + W - 0.02, 0.76, Z, -Math.PI / 2); lab(3, 5.2, 0.62, X, 0.76, Z - D + 0.02, 0); const words = new THREE.MeshBasicMaterial({ map: atlas([[SIGN[0], '#e8443a', '#fff'], [SIGN[1], '#1a936f', '#ffc928'], [SIGN[2], '#1a936f', '#fff'], [SIGN[3], '#1a936f', '#ffc928']]) }); O.add(new THREE.Mesh(mergeGeometries(S)!, words)); this.awning.add(new THREE.Mesh(front, words));
    // — le plat : attiéké, thon, oignon, tomate et piment —
    const p = new Builder().at(0, 0, 0); p.cyl(0.36, 0.24, 0.08, '#fff', 0, 0, 0, undefined, 18).cyl(0.37, 0.37, 0.02, '#2f6fde', 0, 0.045, 0, undefined, 18); const f = new Builder().at(0, 0, 0); f.ball(0.28, '#ffe9a0', 0, 0, 0, [1, 0.62, 1]); for (let i = 0; i < 4; i++) f.box(0.16, 0.08, 0.1, i % 2 ? '#c9743a' : '#d98a4a', Math.cos(i * 1.7) * 0.12, 0.15, Math.sin(i * 1.7) * 0.12, [0.2, i, 0.2]); for (let i = 0; i < 4; i++) f.ball(0.045, i % 2 ? '#e8443a' : '#49b857', Math.cos(i * 1.6 + 0.7) * 0.2, 0.13, Math.sin(i * 1.6 + 0.7) * 0.2); f.ring(0.06, 0.014, '#f7eaff', 0, 0.22, 0.02, [1.2, 0, 0]);
    const lit = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5a4310' }), pm = p.mesh(lit); this.food = new THREE.Group(); this.food.add(f.mesh(lit)); this.food.position.y = 0.05; this.plate.add(pm, this.food); this.plate.scale.setScalar(1.25); O.add(this.plate);
    this.beam = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffc928' })); O.add(this.beam);
    this.spot = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffc928', transparent: true, opacity: 0.9 })); O.add(this.spot);
    const h = new Builder().at(0, 0, 0); h.add(new THREE.ConeGeometry(0.14, 0.6, 9), '#ff3b1f', 0, 0, 0, [2.6, 0, 0.3]).ball(0.14, '#ff3b1f', 0.05, 0.24, 0.13).cyl(0.03, 0.04, 0.18, '#2f8f3a', 0.08, 0.38, 0.2, [0.5, 0, -0.3], 6); const hm = h.mesh(lit); PIMENTS.forEach(([x, z], i) => { const g = new THREE.Group(); g.add(i ? hm.clone() : hm); g.position.set(x, 0.7, z); O.add(g); this.pims.push(g); });
    this.tantie = new CharacterView(9 * 4 + 1); this.tantie.group.position.set(X + 0.2, 0.72, COUNTER.z1 + 0.6); this.tantie.group.rotation.y = Math.PI; O.add(this.tantie.group);
    const hemi = new THREE.HemisphereLight('#fff8ee', '#d9b38c', q.simple ? 2.7 : 2.2), sun = new THREE.DirectionalLight('#fff0d2', 2.2); sun.position.set(X + 7, 18, Z - 8); sun.target.position.set(X, 0, Z); sun.castShadow = q.shadow > 0; sun.shadow.mapSize.set(q.shadow || 1, q.shadow || 1); const c = sun.shadow.camera; c.left = c.bottom = -13; c.right = c.top = 13; c.near = 1; c.far = 45; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; O.add(hemi, sun, sun.target);
    if (!q.shadow) { this.blobs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.32, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a1408', transparent: true, opacity: 0.3, depthWrite: false }), 40); this.blobs.frustumCulled = false; O.add(this.blobs); }
    scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 45, 95);
  }
  /** L'auvent s'efface quand la caméra passe derrière le comptoir : il ne bouche jamais la vue. */
  look(c: THREE.PerspectiveCamera) { this.awning.visible = !(c.position.z > YARD.z + YARD.d - 1.5 && Math.abs(c.position.x - YARD.x) < 6); }
  shows() { return true; }
  blob(x: number, y: number, z: number) { if (!this.blobs || this.blobN >= 40) return; const s = 1 - Math.min(0.5, y * 0.5); this.blobs.setMatrixAt(this.blobN++, this.m4.makeScale(s, 1, s).setPosition(x, 0.035, z)); }
  /** `by` : le personnage qui tient le plat, tel qu'il est affiché. */
  drive(dt: number, t: number, s: Snap['garba'], by: THREE.Object3D | null, eating: boolean) {
    this.spin += dt; if (this.blobs) { this.blobs.count = this.blobN; this.blobs.instanceMatrix.needsUpdate = true; this.blobN = 0; } const P = this.plate; P.visible = this.beam.visible = !!s; this.spot.visible = false; this.tantie.update(dt, s && s.plate.by && s.left > 0 ? (Math.floor(this.spin / 3) % 3 ? 'angry' : 'point') : 'cheer', 0); if (!s) return;
    if (by) { const a = by.rotation.y; P.position.set(by.position.x + Math.sin(a) * 0.5, by.position.y + (eating ? 0.8 : 0.72), by.position.z + Math.cos(a) * 0.5); P.rotation.set(0, a, 0); }
    else if (!s.plate.by) { const [x, y, z] = plateAt(s.plate, t); P.position.set(x, y, z); P.rotation.y += dt * (y > 0.1 ? 9 : 1.2); this.spot.visible = true; this.spot.position.set(s.plate.to[0], 0.04, s.plate.to[1]); this.spot.scale.setScalar(1 + Math.sin(this.spin * 7) * 0.12); }
    this.at.copy(P.position); const k = 0.35 + 0.65 * (s.left / G.bites); this.food.scale.set(k, k, k); this.food.visible = s.left > 0; this.beam.position.set(P.position.x, (by ? by.position.y + 2.15 : P.position.y + 0.95) + Math.sin(this.spin * 5) * 0.09, P.position.z); this.beam.rotation.y = this.spin * 3;
    this.pims.forEach((g, i) => { g.visible = !!s.pims[i]; g.rotation.y = this.spin * 2; g.position.y = 0.7 + Math.sin(this.spin * 3 + i) * 0.09; });
  }
  dispose() { this.tantie.dispose(); this.group.removeFromParent(); this.group.traverse((o) => { if (o instanceof THREE.DirectionalLight) o.shadow.map?.dispose(); if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as any[]) { m.map?.dispose(); m.dispose(); } } }); }
}
