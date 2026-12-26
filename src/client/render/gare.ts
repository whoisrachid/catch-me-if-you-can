import * as THREE from 'three';
import { APPRENTI, BALLON, CERCLE, ETAL, GARE, QUAIS, TANTIE, nomJeu, quaiX, quaiZ } from '../../shared/gare/gare';
import type { Snap } from '../../shared/types';
import type { Profile } from '../core/quality';
import { atlas } from './boro';
import { CharacterView } from './character';
import { Builder } from './geo';
import { NUAGES, cloud, soleil } from './skyline';
import { palm, passer } from './street';

const SKY = '#8fd3f7', COUL: Record<string, string> = { boro: '#ff8a1f', garba: '#17a062', manawa: '#1c62b8', cache: '#e8443a' }, SUITE = ['#0fa3b1', '#c8243c', '#8a5530', '#e0a100'];
/** Chaque jeu garde sa couleur, sur son panneau, son gbaka et son cercle. */
export const couleurJeu = (j: string) => COUL[j] ?? SUITE[[...j].reduce((a, c) => a + c.charCodeAt(0), 0) % SUITE.length];

/** Le ciel, vu du milieu de la gare : [angle, hauteur, taille, forme]. L'angle 0 est derrière les gbakas. */
const CIEL: [number, number, number, number][] = [[0.06, 19, 1.25, 0], [-0.44, 18, 1.15, 1], [0.86, 27, 1.5, 1], [-0.98, 27, 1.5, 0], [1.5, 28, 1.7, 0], [-1.65, 29, 1.7, 1], [2.3, 25, 1.5, 1], [-2.4, 26, 1.6, 0], [3.1, 23, 1.4, 1]], SOLEIL = [0.4, 17.5, 0.95];
/** Un cornet d'alloco, à tenir en main. */
let cone: THREE.Mesh | null = null;
export function cornet(): THREE.Mesh { if (!cone) { const b = new Builder().at(0, 0, 0); b.cyl(0.12, 0.04, 0.26, '#fff', 0, 0, 0, undefined, 10); for (let k = 0; k < 7; k++) b.add(new THREE.IcosahedronGeometry(0.06, 0), k % 3 ? '#f0a020' : '#d2701a', Math.cos(k * 1.3) * 0.07, 0.16, Math.sin(k * 1.3) * 0.07, undefined, [1.4, 0.8, 1]); cone = b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })) as THREE.Mesh; cone.matrixAutoUpdate = true; cone.position.set(0, -0.04, 0.07); } return cone.clone(); }
/** Ce que crient l'apprenti et la tantie, chacun son tour. */
const CRIS: [number, string][] = [[APPRENTI.id, 'Adjamé ! Adjamé !'], [TANTIE.id, 'Alloco chaud !'], [APPRENTI.id, 'Y’a une place, montez !'], [TANTIE.id, 'Viens goûter, c’est cadeau !'], [APPRENTI.id, 'Yopougon ! On part !'], [TANTIE.id, 'Mon alloco est doux dèh !']];
function cuir() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#17171c'; for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) { g.beginPath(); for (let q = 0; q < 5; q++) g.lineTo(26 + k * 51 + (r % 2) * 25 + Math.cos(q * 1.257 - 1.57) * 12, 22 + r * 42 + Math.sin(q * 1.257 - 1.57) * 12); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/** La gare de gbakas : quatre quais, un panneau par jeu, un cercle au sol pour voter. */
export class GareWorld {
  private group = new THREE.Group(); private bus: { g: THREE.Group; band: THREE.MeshLambertMaterial; board: THREE.MeshBasicMaterial; ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; disc: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; jeu: string; at: number }[] = []; private blobs: THREE.InstancedMesh | null = null; private blobN = 0; private m4 = new THREE.Matrix4(); private t = 0;
  readonly seen = new Set<number>([0]);
  /** L'apprenti et la tantie : du décor vivant, le serveur n'en sait rien. */
  private gens: { id: number; v: CharacterView; x: number; y: number; z: number; top: number }[] = []; private ball!: THREE.Mesh; private rays!: THREE.Object3D; private crie = 4; private cri = 0; private lent: boolean; private n = 0; private salue = -9;
  constructor(scene: THREE.Scene, q: Profile) {
    this.lent = q.low; Builder.low = q.low; const O = this.group; scene.add(O); const mat = q.simple ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), far = new THREE.MeshLambertMaterial({ vertexColors: true }), { x: X, z: Z, w: W, d: D } = GARE, b = new Builder().at(0, 0, 0), o = new Builder().at(0, 0, 0), H = Math.PI / 2;
    // — sol de latérite, bordures, bancs —
    b.box(W * 2 + 8, 0.1, D * 2 + 14, '#e3b478', X, -0.06, Z + 3); for (let i = 0; i < 22; i++) { const r = 0.8 + (i % 3) * 0.45; b.cyl(r, r, 0.012, i % 2 ? '#d8a566' : '#ecc48c', X - W + ((i * 7.3) % (W * 2)), -0.002, Z - D + ((i * 5.1) % 13), undefined, 9); }
    const curb = (x: number, z: number, w: number, d: number) => { const n = Math.round(Math.max(w, d) / 1.2); for (let i = 0; i < n; i++) b.box(w > d ? w / n : w, 0.3, w > d ? d : d / n, i % 2 ? '#fff' : '#e8443a', w > d ? x - w / 2 + (w / n) * (i + 0.5) : x, 0.13, w > d ? z : z - d / 2 + (d / n) * (i + 0.5)); };
    curb(X, Z - D - 0.2, W * 2 + 0.8, 0.4); curb(X - W - 0.2, Z - 1.2, 0.4, D * 2 - 2); curb(X + W + 0.2, Z - 1.2, 0.4, D * 2 - 2);
    // — la gare autour : tables de vendeuses, parasols, immeubles, voyageurs —
    o.box(110, 0.1, 90, '#cf9a63', X, -0.14, Z); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const x = X + s * (W + 3.2), z = Z - 4.5 + i * 5; o.box(2.6, 0.1, 1.2, '#8a5530', x, 0.85, z).cyl(0.05, 0.05, 2.6, '#fff', x, 1.3, z, undefined, 6).add(new THREE.ConeGeometry(1.7, 0.6, 8), (i + (s > 0 ? 1 : 0)) % 2 ? '#e8443a' : '#ffc928', x, 2.75, z); for (const e of [-1.1, 1.1]) o.box(0.08, 0.85, 0.9, '#6b4226', x + e, 0.42, z); for (let k = 0; k < 7; k++) o.ball(0.14, ['#ff8a1f', '#49b857', '#e8443a', '#ffc928'][k % 4], x - 0.95 + k * 0.32, 1.02, z + (k % 2 ? 0.2 : -0.2)); passer(o, x + s * 1.1, 0, z + 0.9, i * 3 + (s > 0 ? 1 : 0), i > 0); }
    const col = ['#e07a4a', '#5f9e8c', '#d9b05a', '#d9694a', '#f2b84b', '#7cc4b2']; for (let i = 0; i < 26; i++) { const c = i % 4, k = Math.floor(i / 4) - 3, side = c < 2, h = side && c ? 3.6 + ((i * 7) % 3) * 1.1 : 4 + ((i * 7) % 4) * 1.8, x = side ? X + k * 7.2 : X + (c === 2 ? 1 : -1) * (W + 11), z = side ? Z + (c ? 27 : -21) : Z + k * 7.2, fx = side ? 0 : c === 2 ? -1 : 1, fz = side ? (c ? -1 : 1) : 0; o.box(6.4, h, 6.4, col[i % 6], x, h / 2, z).box(6.8, 0.25, 6.8, ['#b5452c', '#7a4a2a', '#4c5a6b'][i % 3], x, h + 0.1, z); for (let f = 0; f * 2.2 + 2.4 < h; f++) for (const j of [-1.8, 0, 1.8]) o.box(fx ? 0.1 : 0.95, 1.1, fx ? 0.95 : 0.1, '#0f3a4a', x + fx * 3.22 + (fx ? 0 : j), 1.7 + f * 2.2, z + fz * 3.22 + (fx ? j : 0)); }
    for (const s of [-1, 1]) { palm(o, X + s * 11.8, 0, Z + 9, s); palm(o, X + s * 4.6, 0, Z + 13.5, -s); palm(o, X + s * (W + 6), 0, Z - 9, s); } for (let i = 0; i < 7; i++) passer(o, X - 9 + i * 3, 0, Z + 12.2 + (i % 2), i, i % 3 === 0);
    // — l'étal de la tantie, tourné vers la gare, et la caisse de l'apprenti —
    { const e = new Builder().at(ETAL.x, 0, ETAL.z, -H); e.box(2.5, 0.12, 1.05, '#f4e3bd', 0, 0.98, 0).box(2.4, 0.86, 0.9, '#e8443a', 0, 0.5, 0); for (let i = 0; i < 6; i++) e.box(0.2, 0.87, 0.92, '#ffc928', -1 + i * 0.4, 0.5, 0.005);
      e.cyl(0.4, 0.3, 0.26, '#2b2b30', 0.72, 1.16, 0).cyl(0.36, 0.36, 0.03, '#d98a1a', 0.72, 1.28, 0); for (let i = 0; i < 9; i++) e.add(new THREE.IcosahedronGeometry(0.075, 0), i % 3 ? '#f0a020' : '#c9660f', 0.72 + Math.cos(i * 2.4) * 0.08 * Math.sqrt(i), 1.31, Math.sin(i * 2.4) * 0.08 * Math.sqrt(i), undefined, [1.4, 0.7, 1]);
      for (let i = 0; i < 3; i++) { const x = -0.15 - i * 0.34; e.cyl(0.13, 0.05, 0.26, '#fff', x, 1.17, 0.18, undefined, 10); for (let k = 0; k < 4; k++) e.add(new THREE.IcosahedronGeometry(0.06, 0), '#f0a020', x + Math.cos(k * 1.6) * 0.06, 1.33, 0.18 + Math.sin(k * 1.6) * 0.06, undefined, [1.4, 0.7, 1]); }
      e.cyl(0.05, 0.05, 2.9, '#fff', 0, 1.6, -0.62, undefined, 8).add(new THREE.ConeGeometry(1.95, 0.72, 10), '#17a062', 0, 3.12, -0.3).add(new THREE.ConeGeometry(1, 0.38, 10), '#fff', 0, 3.33, -0.3); e.at(APPRENTI.x, 0, APPRENTI.z, 0.35).box(0.78, 0.5, 0.62, '#b5702f', 0, 0.25, 0).box(0.84, 0.06, 0.68, '#d98f47', 0, 0.14, 0).box(0.84, 0.06, 0.68, '#d98f47', 0, 0.38, 0); O.add(e.mesh(mat));
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.44).rotateY(-H), new THREE.MeshBasicMaterial({ map: atlas([['ALLOCO CHEZ TANTIE', '#0b2a20', '#ffc928']]) })); p.position.set(ETAL.x - 0.53, 0.55, ETAL.z); O.add(p);
      for (const [q, look] of [[APPRENTI, 28], [TANTIE, 38]] as [typeof TANTIE & { y?: number }, number][]) { const v = new CharacterView(look, true); v.group.position.set(q.x, q.y ?? 0, q.z); v.group.rotation.y = q.yaw; O.add(v.group); this.gens.push({ id: q.id, v, x: q.x, y: q.y ?? 0, z: q.z, top: 1.86 }); } }
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALLON.r, q.low ? 16 : 26, q.low ? 10 : 16), q.simple ? new THREE.MeshLambertMaterial({ map: cuir() }) : new THREE.MeshStandardMaterial({ map: cuir(), roughness: 0.5 })); this.ball.castShadow = true; this.ball.position.set(BALLON.x, BALLON.r, BALLON.z); O.add(this.ball);
    // — le ciel : un soleil et des nuages, au-dessus des toits, de tous les côtés —
    { const low = Builder.low, flat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), c = new Builder(); Builder.low = false; for (const [a, h, s, k] of CIEL) cloud(c.at(X + Math.sin(a) * 92, h, Z + Math.cos(a) * 92, a + Math.PI, s), NUAGES[k]); O.add(c.mesh(flat, false)); const S = soleil(flat); S.g.position.set(X + Math.sin(SOLEIL[0]) * 90, SOLEIL[1], Z + Math.cos(SOLEIL[0]) * 90); S.g.rotation.y = SOLEIL[0] + Math.PI; S.g.scale.setScalar(SOLEIL[2]); this.rays = S.rays; O.add(S.g); Builder.low = low; }
    const m = b.mesh(mat) as THREE.Mesh, n = o.mesh(far, false) as THREE.Mesh; n.receiveShadow = false; O.add(m, n);
    // — les gbakas : une seule carrosserie, répétée ; la bande et le panneau changent selon le jeu —
    const g = new Builder().at(0, 0, 0), Y = '#ffd23f', N = '#24364a'; g.box(2.5, 1.15, 5.2, Y, 0, 1.05, 0).box(2.4, 1.05, 4.7, Y, 0, 2.1, 0.2).box(2.1, 0.75, 0.08, N, 0, 2.15, -2.16).box(2.3, 0.12, 4.6, '#fff', 0, 2.68, 0.2).box(2.56, 0.22, 0.2, '#3a3a44', 0, 0.52, -2.62).box(1, 0.26, 0.08, '#17171c', 0, 0.98, -2.66).box(0.8, 0.5, 0.9, '#e8443a', 0.6, 3, 1.2).box(0.7, 0.4, 0.7, '#2f7fd0', -0.4, 2.95, 1).cyl(0.34, 0.34, 0.5, '#49b857', -0.5, 3, 1.9);
    for (const s of [-1, 1]) { g.cyl(0.2, 0.2, 0.08, '#fff7c2', s * 0.88, 1.02, -2.66, [H, 0, 0], 16).box(0.06, 1, 0.06, '#5b3a21', s * 1.1, 3.1, -1.3); for (const w of [1.55, -1.6]) g.cyl(0.42, 0.42, 0.28, '#17171c', s * 1.15, 0.42, w, [0, 0, H], 18).cyl(0.18, 0.18, 0.3, '#c9ced8', s * 1.16, 0.42, w, [0, 0, H], 10); for (let k = 0; k < 4; k++) g.box(0.05, 0.62, 0.8, N, s * 1.2, 2.16, 1.9 - k * 1.1); } g.box(3.5, 0.84, 0.1, '#fff', 0, 3.62, -1.3);
    const body = g.mesh(mat) as THREE.Mesh, bandG = new THREE.BoxGeometry(2.55, 0.3, 5.26), boardG = new THREE.PlaneGeometry(3.36, 0.7).rotateY(Math.PI);
    for (let i = 0; i < QUAIS; i++) {
      const G = new THREE.Group(), band = new THREE.MeshLambertMaterial(), board = new THREE.MeshBasicMaterial(), B = new THREE.Mesh(bandG, band), P = new THREE.Mesh(boardG, board), ring = new THREE.Mesh(new THREE.RingGeometry(CERCLE - 0.16, CERCLE, 40).rotateX(-H), new THREE.MeshBasicMaterial()), disc = new THREE.Mesh(new THREE.CircleGeometry(CERCLE - 0.16, 40).rotateX(-H), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }));
      B.position.y = 0.95; P.position.set(0, 3.62, -1.37); const c = body.clone(); G.add(c, B, P); G.position.set(quaiX(i), 0, GARE.z + 22); G.visible = false; ring.position.set(quaiX(i), 0.03, quaiZ); disc.position.set(quaiX(i), 0.022, quaiZ); ring.visible = disc.visible = false; O.add(G, ring, disc); this.bus.push({ g: G, band, board, ring, disc, jeu: '', at: 0 });
    }
    const hemi = new THREE.HemisphereLight('#fff8ee', '#d9b38c', q.simple ? 2.7 : 2.2), sun = new THREE.DirectionalLight('#fff0d2', 2.2); sun.position.set(X + 8, 17, Z - 11); sun.target.position.set(X, 0, Z + 1); sun.castShadow = q.shadow > 0; sun.shadow.mapSize.set(q.shadow || 1, q.shadow || 1); const c = sun.shadow.camera; c.left = c.bottom = -15; c.right = c.top = 15; c.near = 1; c.far = 48; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; O.add(hemi, sun, sun.target);
    if (!q.shadow) { this.blobs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.32, 12).rotateX(-H), new THREE.MeshBasicMaterial({ color: '#2a1408', transparent: true, opacity: 0.3, depthWrite: false }), 40); this.blobs.frustumCulled = false; O.add(this.blobs); }
    scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 40, 90);
  }
  look() {}
  shows() { return true; }
  blob(x: number, y: number, z: number) { if (!this.blobs || this.blobN >= 40) return; const s = 1 - Math.min(0.5, y * 0.5); this.blobs.setMatrixAt(this.blobN++, this.m4.makeScale(s, 1, s).setPosition(x, 0.035, z)); }
  /** `part` : quai du gbaka qui s'apprête à partir, moteur en marche. */
  /** Où accrocher la bulle d'un habitant de la gare. */
  pnj(id: number) { return this.gens.find((g) => g.id === id) ?? null; }
  /** Une phrase à crier maintenant, ou rien. Toutes les huit secondes environ, jamais les deux à la fois. */
  crier(): [number, string] | null { if (this.t < this.crie) return null; this.crie = this.t + 8; return CRIS[this.cri++ % CRIS.length]; }
  /** La tantie vient de servir : elle fait signe, et laisse passer un tour de cri. */
  servi() { this.salue = this.t; this.crie = Math.max(this.crie, this.t + 6); }
  /** Le ballon roule vraiment : il tourne selon le chemin parcouru. */
  balle(x: number, y: number, z: number) { const o = this.ball, dx = x - o.position.x, dz = z - o.position.z, d = Math.hypot(dx, dz); if (d > 1e-4 && d < 3) o.rotateOnWorldAxis(this.axe.set(dz / d, 0, -dx / d), d / BALLON.r); o.position.set(x, y + BALLON.r, z); this.blob(x, y, z); }
  private axe = new THREE.Vector3();
  drive(dt: number, s: Snap['gare'], part: number) {
    this.n++; this.rays.rotation.z = this.t * 0.12; for (const [i, g] of this.gens.entries()) { this.blob(g.x, g.y, g.z); if (this.lent && (this.n + i) % 2) continue; const c = this.t % 16, a = i ? (this.t - this.salue < 2.4 ? 'wave' : this.crie - this.t > 6 && this.cri % 2 === 0 ? 'wave' : 'idle') : c < 5 ? 'cheer' : c < 9 ? 'wave' : c < 13 ? 'point' : 'dance'; g.v.update(this.lent ? dt * 2 : dt, a, 0); }
    this.t += dt; if (this.blobs) { this.blobs.count = this.blobN; this.blobs.instanceMatrix.needsUpdate = true; this.blobN = 0; }
    this.bus.forEach((b, i) => {
      const jeu = s?.quais[i] ?? ''; if (jeu !== b.jeu) { b.jeu = jeu; b.at = this.t + i * 0.16; b.board.map?.dispose(); if (jeu) { const c = couleurJeu(jeu); b.board.map = atlas([[nomJeu(jeu).toUpperCase(), c, '#fff']]); b.board.needsUpdate = true; for (const m of [b.band, b.ring.material, b.disc.material]) m.color.set(c); } }
      const u = Math.max(0, Math.min(1, (this.t - b.at) / 1.1)), k = 1 - (1 - u) ** 3, on = part === i; b.g.visible = !!jeu; b.ring.visible = b.disc.visible = !!jeu; b.g.position.z = GARE.z + 7.6 + (1 - k) * 13 - (on ? 0.35 : 0); b.g.position.y = on ? Math.abs(Math.sin(this.t * 22)) * 0.035 : 0; b.g.rotation.z = on ? Math.sin(this.t * 17) * 0.008 : 0;
      const p = (s?.votes[i] ?? 0) > 0; b.disc.material.opacity = p ? 0.8 : 0.5; const e = 1 + (p ? Math.sin(this.t * 5) * 0.025 : 0); b.ring.scale.set(e, 1, e);
    });
  }
  dispose() { for (const g of this.gens) g.v.dispose(); this.group.removeFromParent(); this.group.traverse((o) => { if (o instanceof THREE.DirectionalLight) o.shadow.map?.dispose(); if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as any[]) { m.map?.dispose(); m.dispose(); } } }); }
}
