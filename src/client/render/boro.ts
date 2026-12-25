import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { B, ROOF, forceAt, obstacleZ, type RoadEv } from '../../shared/boro/road';
import type { Profile } from '../core/quality';
import { CharacterView } from './character';
import { Builder } from './geo';

const ROAD = -2.9, LEN = 48, COUNT = 5, SKY = '#8fd3f7';
/** Enseignes inventées : aucune vraie marque. */
const SIGNS = ['MAQUIS ON DIT QUOI', 'GARBADROME', 'ALLOCO 24H/24', 'COIFFURE LA CLASSE', 'CHEZ TANTIE', 'KIOSQUE À CAFÉ', 'PNEUS ET SOURIRES', 'BOUTIQUE ON EST LÀ'];
const SW = 512, SH = 96;
function atlas(rows: [text: string, bg: string, fg: string][]) {
  const c = document.createElement('canvas'); c.width = SW; c.height = SH * rows.length; const g = c.getContext('2d')!;
  rows.forEach(([t, bg, fg], i) => { g.fillStyle = bg; g.fillRect(0, i * SH, SW, SH); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 66; do g.font = `${s}px "Lilita One", sans-serif`; while (g.measureText(t).width > SW - 36 && (s -= 3) > 20); g.fillText(t, SW / 2, i * SH + SH / 2 + 3); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** La rue se courbe dans les virages et plonge à l'horizon. Tout se passe sur la carte graphique. */
const bend = { value: 0 }, origin = { value: new THREE.Vector2(ROOF.x, ROOF.z) };
function curve<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (s) => { s.uniforms.uBend = bend; s.uniforms.uO = origin; s.vertexShader = 'uniform float uBend; uniform vec2 uO;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 wp = modelMatrix * vec4(transformed, 1.0); float bd = wp.z - uO.y; wp.x += uBend * bd * bd; wp.y -= 0.0005 * bd * bd; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;'); };
  return m;
}

/** Le bus, la rue qui défile et les obstacles. Même forme que `World` pour la boucle du jeu. */
export class BoroWorld {
  private group = new THREE.Group(); private chunks: THREE.Group[] = []; private bumps: THREE.Object3D[] = []; private trees: THREE.Object3D[] = []; private wheels: THREE.Object3D[] = []; private boy: CharacterView; private blobs: THREE.InstancedMesh | null = null; private blobN = 0; private m4 = new THREE.Matrix4(); private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private odo = 0; private last = 0;
  readonly seen = new Set<number>([0]);
  constructor(scene: THREE.Scene, q: Profile) {
    Builder.low = q.low; const G = this.group; scene.add(G); bend.value = 0;
    const flat = () => new THREE.MeshLambertMaterial({ vertexColors: true }), env = curve(flat()), solid = q.simple ? flat() : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
    const colors = ['#e4572e', '#1a936f', '#2f6fde', '#8a3ffc', '#c8243c', '#ff8a1f', '#17171c', '#0f7c8a'], signs = curve(new THREE.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: atlas(SIGNS.map((t, i) => [t, colors[i], '#fff'])) }));
    for (let v = 0; v < 3; v++) { const p = this.street(v), a = p.b.mesh(env, false) as THREE.Mesh, s = new THREE.Mesh(mergeGeometries(p.s)!, signs); a.receiveShadow = false; a.frustumCulled = s.frustumCulled = false; for (let i = v; i < COUNT; i += 3) { const g = new THREE.Group(); g.add(i === v ? a : a.clone(), i === v ? s : s.clone()); this.chunks[i] = g; G.add(g); } }
    // — obstacles, réutilisés
    const bb = new Builder().at(0, 0, 0); for (let i = 0; i < 14; i++) bb.add(new THREE.CylinderGeometry(0.55, 0.55, 1, 10, 1, false, -Math.PI / 2, Math.PI), i % 2 ? '#17171c' : '#ffc928', -6.5 + i, -0.22, 0, [Math.PI / 2, 0, Math.PI / 2]); const bm = bb.mesh(env, false) as THREE.Mesh; bm.frustumCulled = false;
    const tb = new Builder().at(0, 0, 0), wood = '#7a4a2a'; tb.cyl(0.28, 0.42, 4.6, wood, 7.6, ROAD + 2.3, 0, undefined, 9).cyl(0.14, 0.24, 7.9, wood, 3.75, 0.85, 0, [0, 0, Math.PI / 2 - 0.06], 8);
    for (const [x, y, z, r, c] of [[7.6, 2.4, 0, 1.9, '#2f8f3a'], [6.3, 2.2, 0.7, 1.4, '#3aa548'], [5, 1.9, -0.2, 1.1, '#2f8f3a'], [3.4, 1.55, 0.2, 0.85, '#3aa548'], [2.1, 1.3, -0.1, 0.75, '#49b857'], [0.75, 1.15, 0.1, 0.72, '#3aa548'], [1.3, 0.75, 0.25, 0.5, '#2f8f3a']] as [number, number, number, number, string][]) tb.add(new THREE.IcosahedronGeometry(r, 1), c, x, y, z); for (const [x, y] of [[0.5, 0.45], [1.7, 0.4], [2.6, 0.6], [1, 0.3], [3.4, 0.6]]) tb.ball(0.17, '#ffb02e', x, y, 0.2, [0.85, 1.15, 0.85]);
    const tm = tb.mesh(env, false) as THREE.Mesh; tm.frustumCulled = false;
    for (let i = 0; i < 4; i++) { for (const [m, L] of [[bm, this.bumps], [tm, this.trees]] as [THREE.Mesh, THREE.Object3D[]][]) { const o = new THREE.Group(); o.add(i ? m.clone() : m); o.visible = false; G.add(o); L.push(o); } }
    this.bus(solid, G); this.boy = new CharacterView(7 * 4 + 1); this.boy.group.position.set(ROOF.x - ROOF.w - 0.42, ROAD + 0.62, ROOF.z + 3.3); this.boy.group.rotation.y = -Math.PI / 2; G.add(this.boy.group);
    this.hemi = new THREE.HemisphereLight('#fff8ee', '#d9b38c', q.simple ? 2.7 : 2.2); this.sun = new THREE.DirectionalLight('#fff0d2', 2.2); this.sun.position.set(ROOF.x + 6, 16, ROOF.z + 7); this.sun.target.position.set(ROOF.x, 0, ROOF.z); this.sun.castShadow = q.shadow > 0; this.sun.shadow.mapSize.set(q.shadow || 1, q.shadow || 1); const s = this.sun.shadow.camera; s.left = s.bottom = -9; s.right = s.top = 9; s.near = 1; s.far = 40; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; G.add(this.hemi, this.sun, this.sun.target);
    if (!q.shadow) { this.blobs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.32, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a1408', transparent: true, opacity: 0.3, depthWrite: false }), 40); this.blobs.frustumCulled = false; G.add(this.blobs); }
    scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 55, 125);
  }

  private bus(mat: THREE.Material, G: THREE.Group) {
    const b = new Builder().at(ROOF.x, 0, ROOF.z), W = ROOF.w, L = ROOF.l, H = 2.45, y = -0.12 - H / 2, white = '#fff6e2', or = '#ff8a1f', gr = '#12875a';
    b.box(W * 2, H, L * 2, or, 0, y, 0).box(W * 2 + 0.03, 0.34, L * 2 + 0.03, white, 0, -1.72, 0).box(W * 2 + 0.04, 0.5, L * 2 + 0.04, gr, 0, -2.3, 0);
    // toit clair, nervures et bordure rouge et blanche : on voit toujours où ça s'arrête
    b.box(W * 2, 0.12, L * 2, '#f7e7c6', 0, -0.062, 0); for (let i = -5; i <= 5; i++) b.box(W * 2 - 0.5, 0.02, 0.07, '#dcc596', 0, 0.002, i * 1.1);
    const seg = (a: number, len: number, side: boolean) => { const n = Math.round(len / 0.8), d = len / n; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const c = i % 2 ? '#fff' : '#e8443a', p = -len / 2 + d * (i + 0.5); if (side) b.box(0.24, 0.03, d, c, s * (a - 0.12), 0.006, p); else b.box(d, 0.03, 0.24, c, p, 0.007, s * (a - 0.12)); } }; seg(W, L * 2, true); seg(L, W * 2, false);
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) b.box(0.05, 0.86, 1.6, '#24364a', s * W, -0.86, -L + 1.25 + i * 1.95); b.box(0.06, 0.86, 0.08, white, s * W, -0.86, 0); }
    b.box(0.08, 1.95, 1.15, '#1b2a3a', -W, -1.42, 3.3).box(0.5, 0.1, 1.2, '#3a3a44', -W - 0.24, ROAD + 0.55, 3.3); // porte et marchepied
    b.box(W * 2 - 0.4, 1.05, 0.06, '#24364a', 0, -0.98, L).box(W * 2 - 0.6, 0.8, 0.06, '#24364a', 0, -0.95, -L).box(W * 2 + 0.1, 0.28, 0.22, '#3a3a44', 0, -2.48, L).box(W * 2 + 0.1, 0.28, 0.22, '#3a3a44', 0, -2.48, -L);
    for (const s of [-1, 1]) { b.cyl(0.2, 0.2, 0.08, '#fff7c2', s * 1.85, -2.02, L + 0.03, [Math.PI / 2, 0, 0], 12).box(0.3, 0.3, 0.06, '#ff3b30', s * 1.95, -2.0, -L - 0.01).box(0.1, 0.5, 0.3, '#17171c', s * (W + 0.28), -0.75, L - 0.1); }
    const m = b.mesh(mat) as THREE.Mesh; m.receiveShadow = true; G.add(m);
    const tx = atlas([['BORO D’ENJAILLEMENT', '#fff6e2', '#e4572e'], ['225 TERMINUS ENJAILLEMENT', '#17171c', '#ffc928'], ['LAISSE-LES PARLER', '#ff8a1f', '#17171c']]), T = new THREE.MeshBasicMaterial({ map: tx }), P: THREE.BufferGeometry[] = [];
    const lab = (r: number, w: number, h: number, x: number, yy: number, z: number, yaw: number) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setY(k, 1 - (r + 1 - uv.getY(k)) / 3); P.push(g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(ROOF.x + x, yy, ROOF.z + z))); };
    lab(0, 6.4, 0.62, W + 0.06, -1.72, 0, Math.PI / 2); lab(0, 6.4, 0.62, -W - 0.06, -1.72, -1.2, -Math.PI / 2); lab(1, 3.4, 0.36, 0, -0.31, L + 0.05, 0); lab(2, 3.6, 0.5, 0, -1.72, -L - 0.05, Math.PI); G.add(new THREE.Mesh(mergeGeometries(P)!, T));
    const w = new Builder().at(0, 0, 0); w.cyl(0.48, 0.48, 0.3, '#17171c', 0, 0, 0, [0, 0, Math.PI / 2], 14).cyl(0.24, 0.24, 0.32, '#c9ced8', 0, 0, 0, [0, 0, Math.PI / 2], 6).box(0.34, 0.5, 0.09, '#ff8a1f', 0, 0, 0); const wm = w.mesh(mat, false); for (const x of [-1, 1]) for (const z of [-4.1, 4.3]) { const o = new THREE.Group(); o.add(wm.clone()); o.position.set(ROOF.x + x * (W - 0.08), ROAD + 0.48, ROOF.z + z); G.add(o); this.wheels.push(o); }
  }

  /** Un tronçon de rue : maquis, boutiques, cocotiers, gbakas garés et public qui encourage. */
  private street(v: number) {
    const b = new Builder().at(0, 0, 0), s: THREE.BufferGeometry[] = [], X = ROOF.x, R = (n: number) => { const q = Math.sin((v + 1) * 91.7 + n * 47.3) * 43758.5; return q - Math.floor(q); }, y = ROAD;
    const strip = (w: number, h: number, c: string, x: number, top: number) => { for (let i = 0; i < 8; i++) b.box(w, h, LEN / 8 + 0.02, c, X + x, top - h / 2, -LEN / 2 + (LEN / 8) * (i + 0.5)); }; // découpé pour bien se courber
    strip(14, 0.2, '#5b5d68', 0, y); for (const k of [-1, 1]) { strip(4.4, 0.4, '#d8c3a0', k * 9.2, y + 0.16); strip(0.25, 0.44, '#f4ead2', k * 7.1, y + 0.2); strip(30, 0.2, '#c98a55', k * 26, y - 0.02); } for (let i = 0; i < 8; i++) for (const k of [-3.3, 3.3]) b.box(0.18, 0.02, 2.6, '#fff', X + k, y + 0.012, -LEN / 2 + i * 6 + 3);
    const wall = ['#f2b84b', '#e98a6b', '#7cc4b2', '#f3e2bd', '#8fb4e3', '#e5a5b8', '#c9d47e', '#f0934e'], roofs = ['#b5452c', '#7a4a2a', '#4c5a6b'];
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) {
      const n = i + (k > 0 ? 5 : 0), h = 3.6 + Math.floor(R(n) * 3) * 2.5, d = 7 + R(n + 20) * 3, w = LEN / 5 - 0.7, z = -LEN / 2 + (LEN / 5) * (i + 0.5), x = X + k * (11.8 + d / 2), face = x - (k * d) / 2, c = wall[Math.floor(R(n + 40) * 8)];
      b.box(d, h, w, c, x, y + h / 2, z).box(d + 0.4, 0.28, w + 0.3, roofs[n % 3], x, y + h + 0.1, z); for (let f = 1; f * 2.5 + 1.6 < h; f++) for (let j = -1; j <= 1; j++) b.box(0.1, 1.15, 1.25, '#31506b', face, y + 1.5 + f * 2.5, z + j * 2.7).box(0.3, 0.1, 1.5, '#fff3dc', face, y + 0.86 + f * 2.5, z + j * 2.7);
      b.box(0.1, 2, 1.5, '#6a3b20', face, y + 1.15, z - 2.4).box(0.1, 1.5, 3, '#24364a', face, y + 1.5, z + 1.1).box(1.5, 0.1, w - 0.6, ['#e8443a', '#12875a', '#ffc928'][n % 3], face - k * 0.75, y + 2.4, z, [0, 0, k * 0.16]);
      const g = new THREE.PlaneGeometry(5.6, 0.95), uv = g.attributes.uv, r = (n * 3 + v * 2) % SIGNS.length; for (let q = 0; q < 4; q++) uv.setY(q, 1 - (r + 1 - uv.getY(q)) / SIGNS.length); s.push(g.applyMatrix4(new THREE.Matrix4().makeRotationY((-k * Math.PI) / 2).setPosition(face - k * 0.12, y + 3.14, z)));
    }
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) {
      const z = -LEN / 2 + 5 + i * 16 + R(i + 60 + k) * 3, x = X + k * 8.1, t = Math.floor(R(i * 7 + 80 + k * 3) * 3);
      if (t === 0) { b.cyl(0.13, 0.2, 5.4, '#a5764a', x, y + 2.8, z, [0, 0, k * 0.07], 7); for (let a = 0; a < 7; a++) { const g = (a / 7) * Math.PI * 2; b.add(new THREE.ConeGeometry(0.34, 2.3, 4), a % 2 ? '#2f8f3a' : '#49b857', x - k * 0.2 + Math.cos(g) * 1, y + 5.35, z + Math.sin(g) * 1, [Math.sin(g) * 1.85, 0, -Math.cos(g) * 1.85], [1, 1, 0.35]); } b.add(new THREE.IcosahedronGeometry(0.22, 0), '#7a4a2a', x - k * 0.2, y + 5.2, z + 0.25); }
      else if (t === 1) { b.cyl(0.05, 0.05, 2.3, '#fff', x, y + 1.2, z, undefined, 6).add(new THREE.ConeGeometry(1.25, 0.6, 8), ['#e8443a', '#ff8a1f', '#12875a'][i], x, y + 2.5, z).cyl(0.5, 0.5, 0.07, '#fff6e2', x, y + 0.9, z, undefined, 10); for (const q of [-0.85, 0.85]) b.box(0.42, 0.08, 0.42, '#2f6fde', x, y + 0.62, z + q).box(0.42, 0.5, 0.07, '#2f6fde', x, y + 0.88, z + q * 1.2); }
      else { const gx = X + k * 5.9; b.box(1.9, 1.75, 4.4, '#ffd23f', gx, y + 1.35, z).box(1.94, 0.3, 4.44, '#1a936f', gx, y + 0.95, z).box(1.96, 0.62, 3.5, '#24364a', gx, y + 1.72, z - 0.1).box(1.6, 0.35, 2.4, '#8a5530', gx, y + 2.42, z); for (const a of [-0.9, 0.9]) for (const e of [-1.4, 1.4]) b.cyl(0.36, 0.36, 0.2, '#17171c', gx + a, y + 0.36, z + e, [0, 0, Math.PI / 2], 9); }
    }
    const skin = ['#6b4226', '#8a5530', '#5a3520'], cloth = ['#e8443a', '#ffc928', '#2f6fde', '#12875a', '#fff', '#ff8a1f', '#8a3ffc'];
    for (let i = 0; i < 16; i++) { const k = i % 2 ? 1 : -1, x = X + k * (7.7 + R(i + 100) * 2.6), z = -LEN / 2 + (i + R(i + 120)) * (LEN / 16), c = cloth[i % 7], p = skin[i % 3], up = R(i + 140) < 0.6; b.cyl(0.17, 0.23, 0.72, c, x, y + 0.98, z, undefined, 6).cyl(0.16, 0.16, 0.5, '#2b3350', x, y + 0.4, z, undefined, 6).add(new THREE.IcosahedronGeometry(0.23, 1), p, x, y + 1.56, z).add(new THREE.IcosahedronGeometry(0.2, 0), '#17171c', x, y + 1.68, z); for (const q of [-1, 1]) b.cyl(0.055, 0.055, 0.55, p, x, y + (up ? 1.55 : 1.05), z + q * 0.3, [q * (up ? 0.5 : -0.25), 0, 0], 5); }
    return { b, s };
  }

  look() {}
  shows() { return true; }
  blob(x: number, y: number, z: number) { if (!this.blobs || this.blobN >= 40 || y < -0.1) return; const s = 1 - Math.min(0.5, y * 0.5); this.blobs.setMatrixAt(this.blobN++, this.m4.makeScale(s, 1, s).setPosition(x, 0.035, z)); }
  /** `t` : heure de la partie, qui place exactement les obstacles là où les règles les comptent. */
  drive(dt: number, t: number, evs: RoadEv[]) {
    if (this.blobs) { this.blobs.count = this.blobN; this.blobs.instanceMatrix.needsUpdate = true; this.blobN = 0; }
    this.odo = Math.abs(t - this.last) < 1 ? this.odo + Math.max(0, t - this.last) * B.speed : t * B.speed; this.last = t; const total = LEN * COUNT;
    this.chunks.forEach((c, i) => { const z = ((((i * LEN - this.odo) % total) + total) % total) - LEN * 1.1; c.position.z = ROOF.z + z; }); for (const w of this.wheels) w.rotation.x = this.odo / 0.48;
    const f = forceAt(evs, t + 0.55)[0]; bend.value += (-f * 0.00008 - bend.value) * (1 - Math.exp(-dt * 3));
    let bi = 0, ti = 0; for (const o of [...this.bumps, ...this.trees]) o.visible = false;
    for (const [, k, t0, , dir] of evs) { const z = obstacleZ(t0, t); if (z < ROOF.z - 45 || z > ROOF.z + 110) continue; if (k === 'bosse' && bi < 4) { const o = this.bumps[bi++]; o.visible = true; o.position.set(ROOF.x, ROAD, z); } else if (k === 'branche' && ti < 4) { const o = this.trees[ti++]; o.visible = true; o.position.set(ROOF.x, 0, z); o.rotation.y = dir > 0 ? 0 : Math.PI; } }
    const danger = evs.some((e) => e[2] - t < 1.4 && e[2] + e[3] > t); this.boy.update(dt, danger ? 'point' : Math.floor(t / 4) % 2 ? 'wave' : 'laugh', 0);
  }
  dispose() { this.boy.dispose(); this.group.removeFromParent(); this.sun.shadow.map?.dispose(); this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as any[]) { m.map?.dispose(); m.dispose(); } } }); }
}
