import * as THREE from 'three';
import type { Anim } from '../../shared/types';
import type { E3, Pose } from './character';
import { Builder } from './geo';

/**
 * Les emotes de la boutique : une pose par instant, et des objets qui n'existent que pendant l'emote.
 * Tout ce qui se répète (billets, plumes, étincelles) tient dans un seul appel de dessin, et les géométries sont partagées entre joueurs.
 */
const { sin, cos, abs, PI } = Math, TAU = PI * 2;
const P = (r: Record<string, E3>, o: Partial<Pose> = {}): Pose => ({ r, y: 0, mouth: 0.6, brow: 0.4, browTilt: 0, lid: 0, ...o });
/** Une pose et son reflet, pour les danses qui changent de côté. */
const miroir = (r: Record<string, E3>): Record<string, E3> => Object.fromEntries(Object.entries(r).map(([k, [x, y, z]]) => [k.endsWith('L') ? k.slice(0, -1) + 'R' : k.endsWith('R') ? k.slice(0, -1) + 'L' : k, [x, -y, -z] as E3]));
const LOGOBI: Record<string, E3>[] = [
  { hips: [0.1, 0.3, 0], chest: [0.08, -0.5, -0.1], head: [0, 0.3, 0.12], legL: [-1.25, 0.1, 0.55], shinL: [1.35, 0, 0], legR: [-0.32, -0.1, -0.16], shinR: [0.55, 0, 0], armL: [-0.5, 0, 1.5], foreL: [0, 0, 1.75], armR: [-1.5, 0.35, -0.15], foreR: [-0.35, 0, 0] },
  { hips: [0.05, 0, 0], chest: [-0.05, 0.1, 0], head: [0.05, 0, 0], legL: [-0.55, 0.1, 0.42], shinL: [0.85, 0, 0], legR: [-0.55, -0.1, -0.42], shinR: [0.85, 0, 0], armL: [-0.15, 0, 1.45], foreL: [0, 0, 1.9], armR: [-0.15, 0, -1.45], foreR: [0, 0, -1.9] },
];

/** La pose de l'emote `a`, `t` secondes après son début. */
export function pose(a: Anim, t: number): Pose | null {
  switch (a) {
    case 'e_chaise': { const boit = sin(t * 0.9) > 0.55 ? 1 : 0; return P({ chest: [-0.12, 0, 0], head: [boit ? -0.22 : 0, sin(t * 0.5) * 0.35, 0.06], legL: [-1.5, 0.1, 0.12], shinL: [1.45, 0, 0], legR: [-1.75, -0.1, 0.42], shinR: [1.05 + sin(t * 4) * 0.1, 0, 0.75], armL: [-0.3, 0, 0.75], foreL: [-0.5, 0, -0.35], armR: [boit ? -1.25 : -0.85, 0, -0.3 + boit * 0.25], foreR: [boit ? -1.75 : -1.1, 0, 0] }, { y: -0.14, mouth: boit ? 0.15 : 0.85, brow: 0.6 }); }
    case 'e_logobi': { const n = Math.floor(t / 0.62), r = LOGOBI[(n >> 1) % 2]; return P(n % 2 ? miroir(r) : r, { y: -0.05 - abs(sin((t / 0.62) * PI)) * 0.05, mouth: 0.15, brow: -0.6, browTilt: 0.3 }); }
    case 'e_grippe': { const s = sin(t * 15), h = sin(t * 3.75), f = abs(sin(t * 7.5)); return P({ hips: [0.15, h * 0.3, s * 0.14], chest: [0.2 + f * 0.1, -h * 0.25, -s * 0.14], head: [-0.3 + f * 0.35, h * 0.3, s * 0.1], legL: [-0.75, 0.3, 0.32 + s * 0.08], shinL: [1.0, 0, 0], legR: [-0.75, -0.3, -0.32 + s * 0.08], shinR: [1.0, 0, 0], armL: [0.2, 0, 0.85 + f * 0.6], foreL: [-0.3, 0, -2.05], armR: [0.2, 0, -0.85 - f * 0.6], foreR: [-0.3, 0, 2.05] }, { y: -0.1 + f * 0.03, mouth: 1.1, brow: 1.1, vif: 30 }); }
    case 'e_zaouli': { const s = sin(t * 26), L = Math.max(0, s), R = Math.max(0, -s), h = sin(t * 2.6); return P({ hips: [0.12, h * 0.2, 0], chest: [0.14, -h * 0.25, h * 0.05], head: [0.02, h * 0.15, 0], legL: [-0.3 - L * 0.75, 0.3, 0.16 + L * 0.2], shinL: [0.5 + L * 0.9, 0, 0], footL: [L * 0.4, 0, 0], legR: [-0.3 - R * 0.75, -0.3, -0.16 - R * 0.2], shinR: [0.5 + R * 0.9, 0, 0], footR: [R * 0.4, 0, 0], armL: [-0.55, 0, 0.95 + h * 0.25], foreL: [-1.0, 0, 0], armR: [-0.55, 0, -0.95 + h * 0.25], foreR: [-1.0, 0, 0] }, { y: -0.05, mouth: 0.8, brow: 0.5, vif: 60 }); }
    case 'e_travail': { const c = (t * 2.4) % 1, k = c < 0.25 ? 1 - c * 4 : (c - 0.25) / 0.75, h = sin(t * 2.4 * PI); return P({ hips: [0, h * 0.12, h * 0.07], chest: [-0.08, -0.25, -h * 0.06], head: [-0.05, 0.2, 0.1 + h * 0.05], legL: [-0.2 - Math.max(0, h) * 0.25, 0.15, 0.18], shinL: [0.25 + Math.max(0, h) * 0.4, 0, 0], legR: [-Math.max(0, -h) * 0.25, -0.2, -0.14], shinR: [Math.max(0, -h) * 0.45, 0, 0], armR: [-1.2 - (1 - k) * 0.6, 0.35, -0.15], foreR: [-1.5 + (1 - k) * 1.2, 0, 0], armL: [-0.7, -0.35, 0.3], foreL: [-0.95, -0.2, 0] }, { mouth: 1, brow: 0.5, vif: 26 }); }
    case 'e_mots': { const k = abs(sin(t * 5.5)); return P({ chest: [-0.08, sin(t * 2.75) * 0.14, 0.04], head: [-0.12, 0, sin(t * 5.5) * 0.1], legL: [-0.15 - k * 0.2, 0, 0.16], legR: [-0.15 - k * 0.2, 0, -0.16], shinL: [0.2 + k * 0.4, 0, 0], shinR: [0.2 + k * 0.4, 0, 0], armL: [-0.2, 0, 2.4 + k * 0.25], armR: [-0.2, 0, -2.4 - k * 0.25], foreL: [-0.35, 0, 0], foreR: [-0.35, 0, 0] }, { y: k * 0.09, mouth: 1.15, brow: 0.9 }); }
    case 'e_levite': { const b = sin(t * 1.7); return P({ chest: [-0.04 + b * 0.03, 0, 0], head: [-0.05, 0, 0], legL: [-1.42, 0, 0.95], shinL: [0.1, 0, -2.25], legR: [-1.3, 0, -0.95], shinR: [0.02, 0, 2.25], armL: [-0.55, 0, 0.75 + b * 0.05], foreL: [-0.95, 0, -0.35], armR: [-0.55, 0, -0.75 - b * 0.05], foreR: [-0.95, 0, 0.35] }, { y: 0.1, mouth: 0.35, brow: 0.5, lid: 1.05, monte: (0.58 + b * 0.07) * Math.min(1, t / 0.9) }); }
    case 'e_trone': { const salue = t % 6 > 4 ? 1 : 0; return P({ chest: [-0.1, 0, 0], head: [0.02, sin(t * 0.7) * 0.4, 0.05], legL: [-1.5, 0.15, 0.18], shinL: [1.4, 0, 0], legR: [-1.5, -0.15, -0.18], shinR: [1.4, 0, 0], armL: [-0.55, 0, 0.5], foreL: [-1.0, 0, -0.2], armR: salue ? [-0.3, 0, -1.3] : [-0.55, 0, -0.5], foreR: salue ? [0, 0, -1.55 + sin(t * 7) * 0.3] : [-1.0, 0, 0.2] }, { y: 0.1, mouth: 0.75, brow: 0.2, lid: 0.25, avance: 0.27 }); }
    default: return null;
  }
}
/** Ce que l'emote ajoute ou retire à la hauteur du pseudo et des bulles. */
export const hauteur = (a: Anim) => (a === 'e_trone' ? 0.36 : a === 'e_levite' ? 0.42 : a === 'e_chaise' ? -0.08 : a === 'e_mots' ? 0.78 : 0);

/* ————— Matières et formes, construites une seule fois ————— */
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
const mat = once(() => new THREE.MeshLambertMaterial({ vertexColors: true })), vif = once(() => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
const halo = once(() => new THREE.MeshBasicMaterial({ color: '#ffe45c', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })), cone = once(() => new THREE.MeshBasicMaterial({ color: '#fff3a8', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
const geo = (f: (b: Builder) => void) => once(() => { const b = new Builder(); f(b); return (b.mesh(mat()) as THREE.Mesh).geometry; });
const CHAISE = geo((b) => { const c = '#f4f4ee'; b.box(0.62, 0.05, 0.6, c, 0, 0.36, 0); for (const x of [-0.27, 0.27]) for (const z of [-0.25, 0.25]) b.cyl(0.032, 0.025, 0.36, c, x, 0.18, z, undefined, 8); for (let i = 0; i < 5; i++) b.box(0.075, 0.6, 0.035, c, -0.23 + i * 0.115, 0.68, -0.31); b.box(0.62, 0.09, 0.05, c, 0, 1.0, -0.31); for (const x of [-0.33, 0.33]) b.box(0.07, 0.045, 0.55, c, x, 0.62, -0.05).box(0.05, 0.27, 0.05, c, x, 0.49, 0.2); });
const VERRE = geo((b) => { b.cyl(0.055, 0.045, 0.17, '#ff8a1f', 0, 0, 0, undefined, 10).cyl(0.058, 0.058, 0.02, '#fff', 0, 0.095, 0, undefined, 10); });
const PLUME = geo((b) => { b.ball(0.085, '#fff', 0, 0, 0, [0.45, 1.5, 0.2]); });
const RAPHIA = geo((b) => { for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU; b.add(new THREE.ConeGeometry(0.038, 0.22, 5), k % 3 ? '#e9c873' : '#c99b3a', cos(a) * 0.12, -0.13, sin(a) * 0.12, [sin(a) * -0.4, 0, cos(a) * 0.4]); } });
const PLUMEAU = geo((b) => { b.cyl(0.022, 0.022, 0.2, '#7a3f16', 0, 0.02, 0, undefined, 8); for (let k = 0; k < 14; k++) { const a = k * 2.4; b.add(new THREE.ConeGeometry(0.03, 0.36, 5), k % 2 ? '#fff' : '#e8443a', cos(a) * 0.055, 0.27, sin(a) * 0.055, [sin(a) * 0.35, 0, -cos(a) * 0.35]); } });
const POUSSIERE = geo((b) => { b.ball(0.1, '#f0d8a8', 0, 0, 0); });
const ETOILE = geo((b) => { b.add(new THREE.OctahedronGeometry(0.055), '#ffe45c'); });
const ANNEAU = once(() => new THREE.TorusGeometry(0.6, 0.028, 6, 40).rotateX(PI / 2)), FAISCEAU = once(() => new THREE.CylinderGeometry(0.25, 0.6, 0.6, 28, 1, true).translate(0, 0.32, 0)), BILLET = once(() => new THREE.PlaneGeometry(0.34, 0.17));
const TRONE = geo((b) => {
  const o = '#ffc21f', O = '#e59a00', R = '#c5202c'; b.box(1.5, 0.14, 1.3, R, 0, 0.07, 0.05).box(1.56, 0.05, 1.36, o, 0, 0.03, 0.05).box(0.95, 0.42, 0.72, o, 0, 0.35, -0.04).box(0.72, 0.1, 0.62, R, 0, 0.6, 0.02).box(0.95, 1.35, 0.13, o, 0, 1.2, -0.42).box(0.7, 1.05, 0.05, R, 0, 1.2, -0.34);
  for (const x of [-0.46, 0.46]) b.box(0.13, 0.36, 0.6, o, x, 0.74, -0.04).ball(0.1, O, x, 0.95, 0.24).cyl(0.07, 0.07, 1.6, O, x, 1.2, -0.42, undefined, 12).ball(0.12, o, x, 2.05, -0.42);
  b.cyl(0.27, 0.27, 0.1, o, 0, 2.0, -0.42, [PI / 2, 0, 0], 28).cyl(0.19, 0.19, 0.13, R, 0, 2.0, -0.42, [PI / 2, 0, 0], 28).add(new THREE.OctahedronGeometry(0.1), o, 0, 2.0, -0.35); for (const x of [-1, 1]) b.add(new THREE.TorusGeometry(0.3, 0.045, 8, 16, 1.7), '#fff7e2', x * 0.36, 2.0, -0.36, [0, x > 0 ? 0 : PI, -1.25]);
  for (let i = 0; i < 3; i++) b.add(new THREE.OctahedronGeometry(0.06), i % 2 ? '#35a7f2' : '#17a062', -0.25 + i * 0.25, 0.36, 0.34);
});
const billets = once(() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#e9f7dc'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#2fae62'; g.fillRect(9, 9, 238, 110); g.fillStyle = '#bfeec4'; g.beginPath(); g.arc(128, 64, 41, 0, 7); g.fill(); g.strokeStyle = '#0e6b3a'; g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.moveTo(113, 42); g.lineTo(113, 86); g.moveTo(144, 42); g.lineTo(115, 66); g.lineTo(145, 86); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }); });
/** L'écriture, dessinée comme les titres du jeu. La police peut arriver après : on redessine alors. */
const ecriture = once(() => {
  const c = document.createElement('canvas'), T = new THREE.CanvasTexture(c), t = 'C’EST DOUX !'; c.width = 1024; c.height = 300; T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4;
  const dessine = () => { const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1024, 300); g.font = '150px "Lilita One"'; g.textAlign = 'center'; g.lineJoin = 'round'; const E = 13, w = g.measureText(t).width + E * t.length, k = Math.min(1, 900 / w); g.translate(512, 185); g.scale(k, k); let x = -w / 2; [...t].forEach((ch, i, L) => { const q = g.measureText(ch).width + E, u = (i - (L.length - 1) / 2) / L.length; g.save(); g.translate(x + q / 2, u * u * 130 + (i % 2 ? -6 : 6)); g.rotate(u * 0.42); g.strokeStyle = '#0b2a20'; g.lineWidth = 30; g.strokeText(ch, 0, 12); g.strokeText(ch, 0, 0); const G = g.createLinearGradient(0, -115, 0, 16); G.addColorStop(0, '#fff27a'); G.addColorStop(1, '#ffb400'); g.fillStyle = G; g.fillText(ch, 0, 0); g.restore(); x += q; }); T.needsUpdate = true; };
  dessine(); void document.fonts?.load('150px "Lilita One"').then(dessine).catch(() => {}); return new THREE.SpriteMaterial({ map: T, transparent: true, depthWrite: false, toneMapped: false });
});

/* ————— Les objets d'une emote en cours ————— */
interface Corps { group: THREE.Group; os: (n: string) => THREE.Object3D }
export interface Accessoires { tick(t: number): void; fin(): void }
const O = new THREE.Object3D(), frac = (x: number) => x - Math.floor(x), ressort = (t: number) => { const u = Math.min(1, t / 0.32) - 1; return Math.max(0.01, 1 + 2.7 * u * u * u + 1.7 * u * u); };
/** Pose les objets autour du personnage ; `s` : échelle du personnage, pour qu'un siège tombe juste ; `coiffe` : hauteur du couvre-chef. */
export function accessoires(a: Anim, c: Corps, s: number, coiffe = 0): Accessoires | null {
  if (!pose(a, 0)) return null; const base = new THREE.Group(), L: THREE.Object3D[] = [base], I: THREE.InstancedMesh[] = []; base.scale.setScalar(1 / s); c.group.add(base);
  const m = (g: THREE.BufferGeometry, M: THREE.Material, p: THREE.Object3D = base, ombre = true) => { const x = new THREE.Mesh(g, M); x.castShadow = ombre; p.add(x); if (p !== base) L.push(x); return x; };
  const nuee = (g: THREE.BufferGeometry, M: THREE.Material, n: number) => { const x = new THREE.InstancedMesh(g, M, n); x.frustumCulled = false; base.add(x); I.push(x); return x; };
  const place = (x: THREE.InstancedMesh, i: number, k = 1) => { O.scale.setScalar(Math.max(0.001, k)); O.updateMatrix(); x.setMatrixAt(i, O.matrix); if (i === x.count - 1) x.instanceMatrix.needsUpdate = true; };
  let tick: (t: number) => void = () => {};
  if (a === 'e_chaise') { const q = m(CHAISE(), mat()), v = m(VERRE(), mat(), c.os('handR')); v.position.set(0, -0.03, 0.06); v.rotation.x = 1.5; tick = (t) => q.scale.setScalar(ressort(t)); }
  if (a === 'e_trone') { const q = m(TRONE(), mat()); tick = (t) => q.scale.setScalar(ressort(t)); }
  if (a === 'e_grippe') { const N = 7, q = nuee(PLUME(), mat(), N); tick = (t) => { for (let i = 0; i < N; i++) { const u = frac(t * 0.45 + i / N), w = i * 2.4; O.position.set(cos(w) * (0.35 + u * 0.55) + sin(t * 3 + i) * 0.08, 1.95 - u * 1.85, sin(w) * (0.35 + u * 0.5)); O.rotation.set(sin(t * 2.2 + i) * 0.6, 0, t * 1.3 + i); place(q, i, Math.min(1, u * 8, (1 - u) * 6)); } }; }
  if (a === 'e_zaouli') { for (const n of ['shinL', 'shinR']) m(RAPHIA(), mat(), c.os(n), false); for (const n of ['handL', 'handR']) { const q = m(PLUMEAU(), mat(), c.os(n), false); q.position.set(0, -0.02, 0.05); q.rotation.set(0.5, 0, n === 'handL' ? -0.9 : 0.9); } const N = 8, q = nuee(POUSSIERE(), mat(), N); tick = (t) => { for (let i = 0; i < N; i++) { const u = frac(t * 1.7 + i / N), w = i * 2.4; O.position.set(cos(w) * (0.18 + u * 0.5), 0.05 + u * 0.16, sin(w) * (0.18 + u * 0.45)); O.rotation.set(0, 0, 0); place(q, i, sin(u * PI) * 1.15); } }; }
  if (a === 'e_travail') {
    const h = new THREE.Group(); for (let i = 0; i < 4; i++) { const q = m(BILLET(), billets(), h, false); q.rotation.z = 0.5 + i * 0.28; q.position.z = i * 0.008; q.scale.setScalar(0.88); } h.position.set(0, -0.1, 0.08); h.rotation.x = 1.4; c.os('handL').add(h); L.push(h);
    const N = 16, q = nuee(BILLET(), billets(), N); tick = (t) => { for (let i = 0; i < N; i++) { const v = t * 0.42 + i / N, u = frac(v), w = i * 2.4 + Math.floor(v) * 1.1; O.position.set(cos(w) * (0.3 + u * 0.75) + sin(t * 2.4 + i) * 0.1, 0.04 + Math.max(0, 2.15 + sin(u * PI) * 0.25 - u * 2.3), 0.15 + sin(w) * (0.25 + u * 0.7)); O.rotation.set(u > 0.92 ? -PI / 2 : t * 2.6 + i, i, sin(t * 1.9 + i)); place(q, i, v < 1 && u > t * 0.42 + 0.02 ? 0 : Math.min(1, u * 10, (1 - u) * 14)); } };
  }
  if (a === 'e_mots') { const q = new THREE.Sprite(ecriture()); base.add(q); tick = (t) => { const k = ressort(t) * (1 + sin(t * 5.5) * 0.04); q.scale.set(2.6 * k, 2.6 * 0.293 * k, 1); q.position.set(0, 2.02 + coiffe + abs(sin(t * 2.75)) * 0.06, 0); }; }
  if (a === 'e_levite') { const A = [0, 1, 2].map(() => m(ANNEAU(), halo(), base, false)), f = m(FAISCEAU(), cone(), base, false), N = 9, q = nuee(ETOILE(), vif(), N); tick = (t) => { const go = Math.min(1, t / 0.6); f.scale.setScalar(go); A.forEach((r, i) => { const u = frac(t * 0.4 + i / 3); r.position.y = 0.04 + u * 0.5; r.scale.setScalar(Math.max(0.01, (1 - u * 0.62) * go * Math.min(1, (1 - u) * 5))); }); for (let i = 0; i < N; i++) { const u = frac(t * 0.28 + i / N), w = i * 2.2 + t * 0.8; O.position.set(cos(w) * 0.66, 0.1 + u * 1.75, sin(w) * 0.66); O.rotation.set(0, t * 2 + i, 0); place(q, i, sin(u * PI) * go * (0.8 + (i % 3) * 0.25)); } }; }
  tick(0); return { tick, fin: () => { for (const x of L) x.removeFromParent(); for (const x of I) x.dispose(); } };
}
