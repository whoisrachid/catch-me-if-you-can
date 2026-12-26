import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ARCHETYPES } from '../../shared/looks';
import { isSkin, skinOf } from '../../shared/krikas';
import type { Anim } from '../../shared/types';
import { cheap } from './lod';
import { FAB, fabricAtlas } from './textures';
import { accessoires, pose, type Accessoires } from './emotes';

/** Taille générale des personnages par rapport au décor. */
export const SIZE = 0.88;

/* ————— Squelette ————— */
const BONES: [string, string | null, number, number, number][] = [
  ['root', null, 0, 0, 0], ['hips', 'root', 0, 0.62, 0], ['spine', 'hips', 0, 0.1, 0], ['chest', 'spine', 0, 0.18, 0], ['head', 'chest', 0, 0.22, 0],
  ['armL', 'chest', 0.2, 0.13, 0], ['foreL', 'armL', 0, -0.21, 0], ['handL', 'foreL', 0, -0.2, 0], ['armR', 'chest', -0.2, 0.13, 0], ['foreR', 'armR', 0, -0.21, 0], ['handR', 'foreR', 0, -0.2, 0],
  ['legL', 'hips', 0.095, -0.02, 0], ['shinL', 'legL', 0, -0.27, 0], ['footL', 'shinL', 0, -0.25, 0], ['legR', 'hips', -0.095, -0.02, 0], ['shinR', 'legR', 0, -0.27, 0], ['footR', 'shinR', 0, -0.25, 0],
  ['browL', 'head', 0.092, 0.345, 0.2], ['browR', 'head', -0.092, 0.345, 0.2], ['lidL', 'head', 0.092, 0.255, 0.17], ['lidR', 'head', -0.092, 0.255, 0.17], ['mouth', 'head', 0, 0.125, 0],
];
const B: Record<string, number> = {}; BONES.forEach((b, i) => (B[b[0]] = i));
const ABS: THREE.Vector3[] = []; BONES.forEach(([, p, x, y, z]) => ABS.push(new THREE.Vector3(x, y, z).add(p ? ABS[B[p]] : new THREE.Vector3())));
const HY = ABS[B.head].y; // base du crâne

/* ————— Garde-robe ————— */
interface Look { skin: string; top: string; topF?: number; bottom: string; botF?: number; shoes: string; hair: string; hairC?: string; belly?: number; h?: number; w?: number; skirt?: 'long' | 'short'; sleeve?: 'short' | 'long' | 'none'; extras: string[]; ex?: string; smile?: number; brow?: number }
const SK = ['#a8693f', '#855030', '#bd8052', '#6b4128'];
const v = <T,>(i: number, a: T[]) => a[i % a.length];
const WARDROBE: Record<string, (i: number) => Look> = {
  gars: (i) => ({ skin: SK[i % 4], top: v(i, ['#ffffff', '#ff5a4e', '#27c2a0', '#7d5cff']), bottom: '#2b3a67', shoes: '#ffffff', hair: 'afro', extras: ['sunglasses', 'chain'], sleeve: 'short', smile: 1 }),
  commercante: (i) => ({ skin: SK[(i + 1) % 4], top: '#ffffff', topF: v(i, [FAB.waxSun, FAB.waxBird, FAB.waxDots, FAB.waxFan]), bottom: '#ffffff', botF: v(i, [FAB.waxSun, FAB.waxBird, FAB.waxDots, FAB.waxFan]), shoes: '#c0392b', hair: 'wrap', hairC: v(i, ['#f7b718', '#d72f5a', '#14539a', '#0c7a5b']), skirt: 'long', belly: 1.12, w: 1.08, sleeve: 'short', extras: ['basket', 'earrings'], ex: v(i, ['#e2481f', '#ffb703', '#ffd23f', '#f4a261']) }),
  vieux: (i) => ({ skin: SK[(i + 3) % 4], top: '#ffffff', topF: v(i, [FAB.waxLeaf, FAB.pal, FAB.waxZig, FAB.flowers]), bottom: v(i, ['#7a5b3a', '#4a4e69', '#5b4636', '#33415c']), shoes: '#6b4423', hair: 'bald', hairC: '#e9e6e0', belly: 1.28, w: 1.06, h: 0.98, sleeve: 'short', extras: ['beard', 'kufi'], ex: v(i, ['#ffffff', '#c0392b', '#1b7f79', '#f7b718']) }),
  sportif: (i) => ({ skin: SK[i % 4], top: v(i, ['#ffffff', '#ffb347', '#9be8c3', '#a8d1ff']), topF: FAB.jersey, bottom: v(i, ['#128a4e', '#e85d04', '#0b6e4f', '#1d3557']), shoes: v(i, ['#ff7b00', '#ffffff', '#ffd60a', '#ef233c']), hair: 'fade', skirt: 'short', sleeve: 'short', w: 0.97, h: 1.04, extras: ['headband'], ex: v(i, ['#ff7b00', '#128a4e', '#ffd60a', '#ef233c']) }),
  alloco: (i) => ({ skin: SK[(i + 2) % 4], top: '#ffffff', bottom: '#30384d', shoes: '#222222', hair: 'chef', belly: 1.3, w: 1.08, h: 0.97, sleeve: 'long', extras: ['apron', 'moustache'], ex: v(i, ['#e63946', '#f7a823', '#2a9d8f', '#4361ee']), smile: 1 }),
  mecano: (i) => ({ skin: SK[(i + 1) % 4], top: v(i, ['#2f6fbf', '#d9622b', '#3e8e5a', '#6b7280']), topF: FAB.shirt, bottom: v(i, ['#2f6fbf', '#d9622b', '#3e8e5a', '#6b7280']), shoes: '#3a2a1c', hair: 'cap', hairC: v(i, ['#ffcc00', '#2b2d42', '#e63946', '#ff8c1a']), sleeve: 'short', w: 1.05, extras: ['belt', 'rag'] }),
  etudiante: (i) => ({ skin: SK[(i + 2) % 4], top: v(i, ['#ffffff', '#ffd6e0', '#c8e7ff', '#fff0a8']), topF: FAB.stripes, bottom: v(i, ['#4a78b5', '#30384d', '#7b4b94', '#4a78b5']), botF: FAB.denim, shoes: '#ffffff', hair: 'puffs', sleeve: 'short', w: 0.92, h: 0.95, extras: ['roundglasses', 'backpack', 'earrings'], ex: v(i, ['#ff6b6b', '#ffb703', '#2a9d8f', '#8338ec']), smile: 1 }),
  chauffeur: (i) => ({ skin: SK[i % 4], top: v(i, ['#39a96b', '#f4a259', '#5b8bd9', '#d1495b']), topF: FAB.check, bottom: '#c9ae82', shoes: '#5b3a21', hair: 'flatcap', hairC: v(i, ['#7a5b3a', '#2b2d42', '#444444', '#8a1c2c']), belly: 1.1, sleeve: 'short', extras: ['satchel', 'moustache'], ex: '#4a2f1b' }),
  prof: (i) => ({ skin: SK[(i + 3) % 4], top: v(i, ['#6b4f8a', '#385a7c', '#8a3b3b', '#3f6b52']), topF: FAB.shirt, bottom: '#3b3b48', shoes: '#3a2015', hair: 'grey', hairC: '#b9b6b0', w: 0.95, h: 1.05, sleeve: 'long', extras: ['roundglasses', 'tie', 'satchel'], ex: v(i, ['#e63946', '#ffb703', '#f1c453', '#e07a5f']) }),
  tantie: (i) => ({ skin: SK[(i + 1) % 4], top: '#ffffff', topF: v(i, [FAB.flowers, FAB.waxZig, FAB.waxLeaf, FAB.pal]), bottom: '#ffffff', botF: v(i, [FAB.flowers, FAB.waxZig, FAB.waxLeaf, FAB.pal]), shoes: '#ffd166', hair: 'bun', skirt: 'long', belly: 1.2, w: 1.12, sleeve: 'long', extras: ['earrings', 'pearls', 'purse'], ex: v(i, ['#ff5c8a', '#ffd166', '#1b7f79', '#e4572e']), smile: 1 }),
  artiste: (i) => ({ skin: SK[(i + 2) % 4], top: '#ffffff', topF: FAB.splat, bottom: v(i, ['#2b2d42', '#5a3e85', '#264653', '#7a1f3d']), shoes: '#111111', hair: 'locks', w: 0.93, h: 1.03, sleeve: 'long', extras: ['artberet', 'scarf'], ex: v(i, ['#e63946', '#ffb703', '#3a86ff', '#2a9d8f']) }),
  touriste: (i) => ({ skin: v(i, ['#c98d62', '#e8b48c', '#8a5433', '#d9a074']), top: '#ffffff', topF: v(i, [FAB.pal, FAB.flowers, FAB.waxLeaf, FAB.waxFan]), bottom: '#d8c49a', shoes: '#8a5a33', hair: 'straw', hairC: '#e8c878', skirt: 'short', belly: 1.22, sleeve: 'short', extras: ['camera', 'socks'], smile: 1 }),
  guide: () => ({ skin: SK[0], top: '#e4572e', topF: FAB.shirt, bottom: '#2b2d42', shoes: '#111111', hair: 'braids', sleeve: 'long', w: 0.95, extras: ['badge', 'flag', 'earrings'], ex: '#ffd166', smile: 1 }),
  mariee: () => ({ skin: SK[0], top: '#ffffff', bottom: '#ffffff', shoes: '#ffffff', hair: 'bun', skirt: 'long', w: 0.98, belly: 1.05, sleeve: 'short', extras: ['earrings', 'pearls', 'veil'], ex: '#ffd166', smile: 1 }),
  marie: () => ({ skin: SK[1], top: '#26263a', topF: FAB.shirt, bottom: '#26263a', shoes: '#111111', hair: 'fade', sleeve: 'long', w: 1.04, h: 1.06, extras: ['tie', 'boutonniere'], ex: '#e63946', smile: 1 }),
  police: (i) => ({ skin: SK[i % 4], top: '#2c4da0', topF: FAB.shirt, bottom: '#1c2f63', shoes: '#111111', hair: 'beret', hairC: '#1c2f63', w: 1.1, h: 1.05, sleeve: 'long', extras: ['policebelt', 'epaulettes', v(i, ['moustache', 'none', 'none', 'moustache'])], brow: -1 }),
};

/** Les skins de la boutique : une tenue de base, retouchée, et des accessoires dessinés par `costume`. */
const SKIN: Record<string, () => Look> = {
  complet: () => ({ ...WARDROBE.gars(0), top: '#ffffff', topF: FAB.waxFan, bottom: '#ffffff', botF: FAB.waxFan, shoes: '#f4efe6' }),
  bazin: () => ({ ...WARDROBE.vieux(1), top: '#5fb4e8', topF: 0, bottom: '#5fb4e8', skirt: 'long', sleeve: 'long', belly: 1.16, shoes: '#ffffff', ex: '#ffffff', extras: ['beard', 'kufi', 'broderie'] }),
  manawa: () => ({ ...WARDROBE.mecano(1), extras: ['belt', 'rag', 'casque'], ex: '#ffc21f', smile: 1 }),
  poulet: () => ({ ...WARDROBE.alloco(0), extras: ['apron', 'moustache', 'poulet'] }),
  supporter: () => ({ ...WARDROBE.sportif(1), hair: 'bald', extras: ['elephant', 'echarpe'] }),
  dore: () => ({ ...WARDROBE.prof(1), top: '#ffffff', bottom: '#f2b61c', shoes: '#ffcf3a', smile: 1, extras: ['roundglasses', 'casque', 'grossechaine', 'gilet'], ex: '#ffcf3a' }),
  gbaka: () => ({ ...WARDROBE.gars(0), extras: ['sunglasses', 'gbaka'] }),
  roi: () => ({ ...WARDROBE.gars(1), extras: ['sunglasses', 'couronne', 'cape', 'grossechaine'] }),
};
/** Hauteur ajoutée par un couvre-chef : la bassine et le pseudo se posent au-dessus. */
const TOP: Record<string, number> = { manawa: 0.15, dore: 0.15, poulet: 0.46, supporter: 0.13, roi: 0.34 };
export const topOf = (look: number) => TOP[skinOf(look)?.id ?? ''] ?? 0;

/* ————— Construction de la géométrie ————— */
type W = [number, number][];
class Rig {
  constructor(private k = 1) {}
  parts: THREE.BufferGeometry[] = [];
  put(g: THREE.BufferGeometry, color: string, weight: string | ((x: number, y: number, z: number) => W), fab = 0, m?: THREE.Matrix4) {
    if (this.k < 1) g = cheap(g, this.k);
    if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
    if (m) g.applyMatrix4(m); const p = g.attributes.position, n = p.count, c = new THREE.Color(color), C = new Float32Array(n * 3), U = new Float32Array(n * 2), I = new Uint16Array(n * 4), Wt = new Float32Array(n * 4), uv = g.attributes.uv;
    const tx = fab % 4, ty = fab >> 2;
    for (let i = 0; i < n; i++) {
      C.set([c.r, c.g, c.b], i * 3); U[i * 2] = (tx + 0.02 + 0.96 * (uv ? uv.getX(i) : 0.5)) / 4; U[i * 2 + 1] = (ty + 0.02 + 0.96 * (1 - (uv ? uv.getY(i) : 0.5))) / 4;
      const w: W = typeof weight === 'string' ? [[B[weight], 1]] : weight(p.getX(i), p.getY(i), p.getZ(i)); w.slice(0, 4).forEach(([b, k], q) => { I[i * 4 + q] = b; Wt[i * 4 + q] = k; });
    }
    const o = new THREE.BufferGeometry(); o.setIndex(g.index); o.setAttribute('position', p); o.setAttribute('normal', g.attributes.normal); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); o.setAttribute('skinWeight', new THREE.BufferAttribute(Wt, 4)); this.parts.push(o);
  }
  /** Forme de révolution verticale ; `pts` : [y, rayon]. */
  lathe(pts: [number, number][], color: string, w: Parameters<Rig['put']>[2], fab = 0, x = 0, z = 0, sx = 1, sz = 1, seg = 18) { this.put(new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(Math.max(r, 0.0001), y)), seg, Math.PI), color, w, fab, new THREE.Matrix4().makeTranslation(x, 0, z).multiply(new THREE.Matrix4().makeScale(sx, 1, sz))); }
  ball(r: number, color: string, w: Parameters<Rig['put']>[2], x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], rot: [number, number, number] = [0, 0, 0], seg = 14) { this.put(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), color, w, 0, mat(x, y, z, rot, s)); }
  geo(g: THREE.BufferGeometry, color: string, w: Parameters<Rig['put']>[2], x: number, y: number, z: number, rot: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1], fab = 0) { this.put(g, color, w, fab, mat(x, y, z, rot, s)); }
}
const mat = (x: number, y: number, z: number, r: [number, number, number], s: [number, number, number]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
const joint = (a: string, b: string, y: number, r = 0.05) => (_x: number, py: number): W => { const k = THREE.MathUtils.smoothstep(py, y - r, y + r); return [[B[a], k], [B[b], 1 - k]]; };
const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 4, 10);
const HR: [number, number, number] = [0.232, 0.245, 0.222]; // rayons du crâne
/** Plaque une forme plate sur le visage. */
const onFace = (g: THREE.BufferGeometry, y0: number, off: number) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + y0; const q = 1 - (x / HR[0]) ** 2 - ((y - 0.235) / HR[1]) ** 2; p.setXYZ(i, x, HY + y, HR[2] * Math.sqrt(Math.max(0, q)) + off); } g.computeVertexNormals(); return g; };

const cache = new Map<string, THREE.BufferGeometry>();
/** Détail des personnages : proches, puis au-delà de quelques mètres. */
let NEAR = 1, FAR = 0.5, simple = false;
export function setCharacterDetail(low: boolean, flat: boolean) { NEAR = low ? 0.55 : 1; FAR = low ? 0.3 : 0.5; if (flat !== simple) { simple = flat; shared = null; for (const k of Object.keys(props)) delete props[k]; } }
/** Maillages à préparer, un par image au plus : aucune saccade quand un personnage s'approche. */
const queue: [number, number][] = [];
export function buildNext() { const q = queue.shift(); if (q) build(...q); }
export function lookData(look: number) { const s = skinOf(look); if (s) return SKIN[s.id](); const a = ARCHETYPES[look >> 2] ?? ARCHETYPES[0]; return WARDROBE[a.key](look & 3); }
function build(look: number, detail: number): THREE.BufferGeometry {
  const key = look + ':' + detail, hit = cache.get(key); if (hit) return hit;
  const L = lookData(look), r = new Rig(detail), w = L.w ?? 1, belly = L.belly ?? 1, hc = L.hairC ?? '#17110d', ex = L.ex ?? '#ffd166', has = (s: string) => L.extras.includes(s);
  const top = L.top, tf = L.topF ?? 0, bf = L.botF ?? 0, sleeve = L.sleeve ?? 'short';
  // torse
  const torso = (_x: number, y: number): W => { const a = THREE.MathUtils.smoothstep(y, 0.64, 0.78), b = THREE.MathUtils.smoothstep(y, 0.82, 0.98); return [[B.hips, 1 - a], [B.spine, a * (1 - b)], [B.chest, a * b]]; };
  r.lathe([[0.555, 0.12], [0.545, 0.196 * w * Math.max(1, belly * 0.95)], [0.63, 0.19 * w * belly], [0.74, 0.178 * w * belly], [0.86, 0.182 * w * (1 + (belly - 1) * 0.4)], [0.98, 0.178 * w], [1.05, 0.13 * w], [1.095, 0.075], [1.13, 0.065]], top, torso, tf, 0, 0.004, 1.02, 0.84, 24);
  r.lathe([[1.06, 0.066], [1.17, 0.068]], L.skin, 'chest', 0);
  // jambes
  for (const [s, X] of [['L', 0.095 * w], ['R', -0.095 * w]] as [string, number][]) {
    const lw = joint('leg' + s, 'shin' + s, 0.33), bare = L.skirt === 'short';
    if (!bare && L.skirt !== 'long') r.lathe([[0.08, 0.07], [0.09, 0.083], [0.2, 0.079], [0.33, 0.08], [0.5, 0.09 * w], [0.6, 0.088 * w], [0.64, 0.05]], L.bottom, lw, bf, X, 0, 1, 1.05, 12);
    else { r.lathe([[0.07, 0.055], [0.2, 0.06], [0.33, 0.06], [0.5, 0.078], [0.6, 0.085]], L.skin, lw, 0, X, 0, 1, 1, 12); if (bare) r.lathe([[0.32, 0.08], [0.315, 0.104 * w], [0.46, 0.1 * w], [0.6, 0.092 * w], [0.65, 0.05]], L.bottom, 'leg' + s, bf, X, 0, 1, 1.05, 12); if (has('socks')) r.lathe([[0.06, 0.062], [0.19, 0.068]], '#ffffff', 'shin' + s, 0, X, 0, 1, 1, 10); }
    r.ball(0.085, L.shoes, 'foot' + s, X, 0.062, 0.045, [0.92, 0.66, 1.5]); r.geo(new THREE.BoxGeometry(0.13, 0.03, 0.235), L.shoes === '#ffffff' ? '#e2574c' : '#f4efe6', 'foot' + s, X, 0.015, 0.047);
  }
  if (L.skirt === 'long') r.lathe([[0.13, 0.2], [0.125, 0.225 * w], [0.2, 0.22 * w], [0.4, 0.21 * w * belly], [0.58, 0.19 * w * belly], [0.7, 0.18 * w * belly]], L.bottom, (x, y) => { const k = THREE.MathUtils.smoothstep(0.58 - y, 0, 0.42) * 0.62, s = THREE.MathUtils.smoothstep(x, -0.12, 0.12); return [[B.hips, 1 - k], [B.legL, k * s], [B.legR, k * (1 - s)]]; }, bf, 0, 0, 1, 0.92, 24);
  // bras
  for (const [s, q] of [['L', 1], ['R', -1]] as [string, number][]) {
    const X = 0.2 * w * q + q * 0.012, aw = joint('arm' + s, 'fore' + s, 0.82, 0.04);
    r.lathe([[0.62, 0.043], [0.72, 0.05], [0.82, 0.053], [0.95, 0.06], [1.03, 0.066], [1.075, 0.03]], sleeve === 'long' ? top : L.skin, aw, sleeve === 'long' ? tf : 0, X, 0, 1, 1, 10);
    if (sleeve === 'short') r.lathe([[0.865, 0.07], [0.87, 0.08], [0.98, 0.083], [1.045, 0.074], [1.085, 0.03]], top, 'arm' + s, tf === FAB.jersey ? 0 : tf, X, 0, 1, 1, 12);
    r.ball(sleeve === 'short' ? 0.073 : 0.066, sleeve === 'none' ? L.skin : top, 'arm' + s, X - q * 0.008, 1.03, 0); // épaule ronde, sans trou quand le bras bouge
    r.ball(0.062, L.skin, 'hand' + s, X, 0.575, 0.005, [0.82, 1.12, 1]); r.ball(0.026, L.skin, 'hand' + s, X - q * 0.02, 0.595, 0.055, [0.9, 1.5, 0.9], [0.5, 0, 0], 8);
  }
  // tête
  const H = (y: number) => HY + y;
  r.ball(1, L.skin, 'head', 0, H(0.235), 0, HR, [0, 0, 0], 26); r.ball(0.12, L.skin, 'head', 0, H(0.09), 0.075, [1.15, 0.72, 1]);
  for (const q of [1, -1]) {
    r.ball(0.055, L.skin, 'head', q * 0.232, H(0.225), -0.005, [0.5, 1.05, 0.8]);
    r.ball(0.068, '#ffffff', 'head', q * 0.092, H(0.255), 0.17, [0.92, 1.12, 0.72], [0, q * 0.25, 0], 16); r.ball(0.038, '#2b1608', 'head', q * 0.084, H(0.252), 0.208, [0.86, 1.05, 0.5], [0, q * 0.2, 0], 12); r.ball(0.012, '#ffffff', 'head', q * 0.084 + 0.013, H(0.272), 0.226, [1, 1, 0.6], [0, 0, 0], 8);
    r.put(new THREE.SphereGeometry(0.073, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), L.skin, q > 0 ? 'lidL' : 'lidR', 0, mat(q * 0.092, H(0.255), 0.17, [0, q * 0.25, 0], [0.95, 1.14, 0.8]));
    r.geo(cap(0.0125, 0.075), hc === '#17110d' || !['bald', 'grey'].includes(L.hair) ? '#17110d' : hc, q > 0 ? 'browL' : 'browR', q * 0.092, H(0.352), 0.2, [0, q * -0.3, Math.PI / 2 + q * -0.12], [1.1, 1, 1]);
  }
  r.ball(0.042, L.skin, 'head', 0, H(0.185), 0.225, [1.15, 0.8, 0.9]);
  { // bouche : sourire ouvert, dents et langue
    const sh = new THREE.Shape(); sh.moveTo(-0.072, 0.012); sh.quadraticCurveTo(0, -0.012, 0.072, 0.012); sh.quadraticCurveTo(0.05, -0.066, 0, -0.068); sh.quadraticCurveTo(-0.05, -0.066, -0.072, 0.012);
    r.put(onFace(new THREE.ShapeGeometry(sh, 10), 0.118, 0.008), '#5a1410', 'mouth'); const t = new THREE.Shape(); t.moveTo(-0.062, 0.006); t.quadraticCurveTo(0, -0.014, 0.062, 0.006); t.lineTo(0.05, -0.016); t.quadraticCurveTo(0, -0.034, -0.05, -0.016); r.put(onFace(new THREE.ShapeGeometry(t, 10), 0.118, 0.0105), '#ffffff', 'mouth'); r.put(onFace(new THREE.CircleGeometry(0.024, 12), 0.066, 0.0105), '#d4574e', 'mouth');
  }
  // cheveux et couvre-chefs
  const shell = (c: string, y0: number, k = 1.05, th = Math.PI * 0.5, tilt = -0.25) => r.put(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, th), c, 'head', 0, mat(0, H(y0), -0.008, [tilt, 0, 0], [HR[0] * k, HR[1] * k, HR[2] * k]));
  const curls = (n: number, rad: number, k: number, lo = 0.2) => { for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * (1 - lo), a = i * 2.4, q = Math.sqrt(1 - y * y); const z = Math.sin(a) * q; if (z > 0.62 && y < 0.62) continue; r.ball(rad, hc, 'head', Math.cos(a) * q * HR[0] * k, H(0.245) + y * HR[1] * k, z * HR[2] * k - 0.012, [1, 1, 1], [0, 0, 0], 8); } };
  if (L.hair === 'afro') { shell(hc, 0.245, 1.08, 1.5); curls(46, 0.052, 1.1); }
  if (L.hair === 'fade') { shell(hc, 0.24, 1.035, 1.35); curls(20, 0.04, 1.04, 0.6); }
  if (L.hair === 'puffs' || L.hair === 'bun') { shell(hc, 0.24, 1.05, 1.42, -0.32); if (L.hair === 'puffs') for (const q of [1, -1]) { for (let i = 0; i < 9; i++) r.ball(0.058, hc, 'head', q * 0.2 + Math.cos(i * 2.4) * 0.05, H(0.43) + Math.sin(i * 1.7) * 0.05, -0.05 + Math.sin(i * 2.4) * 0.05, [1, 1, 1], [0, 0, 0], 8); r.geo(new THREE.TorusGeometry(0.045, 0.014, 6, 12), ex, 'head', q * 0.155, H(0.385), -0.04, [1.2, q * 0.6, 0]); } else { r.ball(0.12, hc, 'head', 0, H(0.51), -0.06, [1, 0.85, 1]); r.geo(new THREE.TorusGeometry(0.075, 0.02, 6, 16), ex, 'head', 0, H(0.45), -0.05, [Math.PI / 2 - 0.2, 0, 0]); } }
  if (L.hair === 'locks' || L.hair === 'braids') { shell(hc, 0.24, 1.06, 1.45, -0.3); const n = L.hair === 'locks' ? 15 : 12; for (let i = 0; i < n; i++) { const a = Math.PI * (0.98 + (i / (n - 1)) * 1.04), l = L.hair === 'locks' ? 0.2 : 0.27; r.geo(cap(0.024, l), i % 4 === 1 && L.hair === 'braids' ? ex : hc, 'head', Math.cos(a) * 0.215, H(0.2) - l * 0.32, Math.sin(a) * 0.2, [0.06, 0, Math.cos(a) * 0.1]); } }
  if (L.hair === 'grey') { r.put(new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0.9, 0.75), hc, 'head', 0, mat(0, H(0.245), -0.02, [-0.5, 0, 0], [HR[0] * 1.05, HR[1] * 1.05, HR[2] * 1.06])); }
  if (L.hair === 'wrap') { shell(hc, 0.235, 1.12, 1.5, -0.3); for (let k = 0; k < 3; k++) r.geo(new THREE.TorusGeometry(0.215 - k * 0.03, 0.035, 8, 26), k % 2 ? ex : hc, 'head', 0, H(0.36 + k * 0.05), -0.02 - k * 0.012, [Math.PI / 2 - 0.3, 0, 0]); r.ball(0.085, hc, 'head', 0.06, H(0.53), 0.03, [1.4, 0.8, 0.8], [0, 0, 0.5]); r.ball(0.085, ex, 'head', -0.07, H(0.53), 0.03, [1.3, 0.75, 0.8], [0, 0, -0.5]); }
  if (['cap', 'chef', 'straw', 'flatcap', 'beret'].includes(L.hair)) r.put(new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 1.0, 0.72), '#17110d', 'head', 0, mat(0, H(0.24), -0.02, [-0.42, 0, 0], [HR[0] * 1.03, HR[1] * 1.03, HR[2] * 1.03]));
  if (L.hair === 'cap') { shell(hc, 0.27, 1.1, 1.5, -0.12); r.geo(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), hc, 'head', 0, H(0.335), 0.17, [0.18, 0, 0], [1, 1, 1.15]); r.ball(0.02, '#ffffff', 'head', 0, H(0.54), 0); }
  if (L.hair === 'flatcap') { r.ball(1, hc, 'head', 0, H(0.41), 0.01, [0.262, 0.1, 0.275], [0.12, 0, 0], 20); r.geo(new THREE.CylinderGeometry(0.15, 0.15, 0.022, 20, 1, false, -Math.PI / 2, Math.PI), hc, 'head', 0, H(0.36), 0.2, [0.25, 0, 0]); }
  if (L.hair === 'chef') { r.geo(new THREE.CylinderGeometry(0.225, 0.22, 0.12, 22), '#ffffff', 'head', 0, H(0.43), -0.01, [-0.1, 0, 0]); for (let i = 0; i < 7; i++) r.ball(0.105, '#ffffff', 'head', Math.cos(i * 0.9) * 0.13, H(0.56), Math.sin(i * 0.9) * 0.13 - 0.02); r.ball(0.14, '#ffffff', 'head', 0, H(0.6), -0.02); }
  if (L.hair === 'straw') { r.geo(new THREE.CylinderGeometry(0.36, 0.38, 0.022, 28), hc, 'head', 0, H(0.385), 0, [-0.08, 0, 0]); r.geo(new THREE.CylinderGeometry(0.175, 0.225, 0.17, 24), hc, 'head', 0, H(0.475), -0.008, [-0.08, 0, 0]); r.geo(new THREE.CylinderGeometry(0.222, 0.23, 0.04, 24), '#e63946', 'head', 0, H(0.415), 0, [-0.08, 0, 0]); }
  if (L.hair === 'beret') { r.geo(new THREE.CylinderGeometry(0.222, 0.228, 0.06, 24), '#16244d', 'head', 0, H(0.385), 0, [-0.1, 0, 0]); r.ball(1, hc, 'head', 0.03, H(0.45), -0.005, [0.285, 0.085, 0.275], [-0.1, 0, -0.14], 24); r.ball(0.036, '#ffd23f', 'head', 0.07, H(0.415), 0.225, [1, 1.15, 0.4]); }
  // accessoires
  if (has('sunglasses') || has('roundglasses')) { const sun = has('sunglasses'); for (const q of [1, -1]) { if (sun) r.geo(new THREE.CylinderGeometry(0.075, 0.066, 0.02, 18), '#15151b', 'head', q * 0.09, H(0.258), 0.236, [Math.PI / 2, 0, q * -0.22], [1.08, 1, 0.82]); else r.geo(new THREE.TorusGeometry(0.076, 0.009, 8, 22), '#2b1a10', 'head', q * 0.09, H(0.256), 0.232, [0, q * 0.22, 0]); r.geo(new THREE.BoxGeometry(0.012, 0.014, 0.22), '#15151b', 'head', q * 0.222, H(0.265), 0.12, [0, q * -0.18, 0]); } r.geo(new THREE.BoxGeometry(0.05, 0.014, 0.014), '#15151b', 'head', 0, H(0.268), 0.247); if (sun) r.geo(new THREE.BoxGeometry(0.045, 0.01, 0.004), '#8ea0c0', 'head', -0.105, H(0.29), 0.249, [0, -0.2, 0.3]); }
  if (has('beard')) { for (let i = 0; i < 13; i++) { const a = -1.25 + (i / 12) * 2.5; r.ball(0.043, hc, 'head', Math.sin(a) * 0.185, H(0.05 + Math.abs(a) * 0.045), Math.cos(a) * 0.17 + 0.02, [1, 1.1, 1], [0, 0, 0], 8); } r.geo(cap(0.017, 0.05), hc, 'head', 0.035, H(0.15), 0.232, [0, 0.1, Math.PI / 2 - 0.3]); r.geo(cap(0.017, 0.05), hc, 'head', -0.035, H(0.15), 0.232, [0, -0.1, Math.PI / 2 + 0.3]); }
  if (has('moustache')) for (const q of [1, -1]) r.geo(cap(0.018, 0.055), '#17110d', 'head', q * 0.036, H(0.15), 0.234, [0, q * 0.15, Math.PI / 2 - q * 0.28]);
  if (has('kufi')) { r.geo(new THREE.CylinderGeometry(0.198, 0.214, 0.12, 24), ex, 'head', 0, H(0.425), -0.015, [-0.12, 0, 0]); r.geo(new THREE.TorusGeometry(0.206, 0.012, 6, 28), '#ffd166', 'head', 0, H(0.41), -0.013, [Math.PI / 2 - 0.12, 0, 0]); }
  if (has('headband')) r.geo(new THREE.CylinderGeometry(0.226, 0.236, 0.045, 26, 1, true), ex, 'head', 0, H(0.345), 0, [-0.12, 0, 0], [1, 1, 0.97]);
  if (has('artberet')) { r.ball(1, ex, 'head', 0.05, H(0.47), -0.02, [0.27, 0.07, 0.26], [-0.1, 0, -0.22], 22); r.ball(0.018, ex, 'head', 0.07, H(0.545), -0.02); }
  if (has('earrings')) for (const q of [1, -1]) r.ball(0.026, '#ffcf40', 'head', q * 0.25, H(0.15), 0.0, [0.7, 1.25, 0.7], [0, 0, 0], 8);
  if (has('chain')) r.geo(new THREE.TorusGeometry(0.105, 0.012, 8, 28), '#ffcb2e', 'chest', 0, 1.035, 0.042, [Math.PI / 2 - 0.5, 0, 0], [1.0, 1.12, 1]);
  if (has('pearls')) for (let i = 0; i < 12; i++) { const a = -1.5 + i * 0.27; r.ball(0.018, '#fff8ea', 'chest', Math.sin(a) * 0.1, 1.05 - Math.cos(a) * 0.035, Math.cos(a) * 0.1 + 0.02, [1, 1, 1], [0, 0, 0], 6); }
  const front = 0.15 * w;
  if (has('tie')) { r.geo(new THREE.ConeGeometry(0.032, 0.24, 4), ex, 'chest', 0, 0.92, front + 0.012, [Math.PI + 0.05, 0.78, 0]); r.ball(0.024, ex, 'chest', 0, 1.045, front - 0.02, [1, 0.9, 0.7], [0, 0, 0], 8); }
  if (has('scarf')) { r.geo(new THREE.TorusGeometry(0.09, 0.036, 8, 20), ex, 'chest', 0, 1.09, 0.01, [Math.PI / 2, 0, 0]); r.geo(cap(0.03, 0.17), ex, 'chest', 0.06, 0.96, front - 0.005, [0.1, 0, 0.1], [1, 1, 0.6]); }
  if (has('apron')) { r.lathe([[0.42, 0.235 * belly], [0.56, 0.226 * belly], [0.66, 0.214 * belly], [0.8, 0.2 * belly], [0.93, 0.19]], ex, torso, 0, 0, 0.012, 0.98, 0.84, 22); r.geo(new THREE.BoxGeometry(0.13, 0.09, 0.012), '#ffffff', 'hips', 0, 0.6, 0.172 * belly, [0.05, 0, 0]); }
  if (has('belt') || has('policebelt')) { r.lathe([[0.6, 0.18 * w], [0.605, 0.203 * w], [0.655, 0.203 * w], [0.66, 0.18 * w]], has('belt') ? '#5b3a21' : '#0e1428', 'hips', 0, 0, 0.004, 1.02, 0.84, 22); r.geo(new THREE.BoxGeometry(0.06, 0.05, 0.02), '#ffd23f', 'hips', 0, 0.63, 0.175 * w); if (has('policebelt')) { r.geo(new THREE.BoxGeometry(0.05, 0.1, 0.05), '#0e1428', 'hips', 0.19 * w, 0.6, 0.02); r.ball(0.03, '#ffd23f', 'chest', 0.075, 0.97, front, [1, 1.2, 0.4]); r.geo(new THREE.BoxGeometry(0.09, 0.026, 0.01), '#ffffff', 'chest', -0.075, 0.97, front, [0, -0.2, 0]); } }
  if (has('rag')) r.geo(new THREE.BoxGeometry(0.07, 0.16, 0.03), '#e9e2d0', 'hips', -0.12, 0.54, -0.15);
  if (has('epaulettes')) for (const q of [1, -1]) r.geo(new THREE.BoxGeometry(0.09, 0.02, 0.09), '#ffd23f', 'chest', q * 0.165 * w, 1.065, 0, [0, 0, q * -0.42]);
  if (has('badge')) r.geo(new THREE.BoxGeometry(0.07, 0.09, 0.01), '#ffffff', 'chest', 0.07, 0.95, front + 0.006, [0, 0.25, 0]);
  if (has('backpack')) { r.geo(cap(0.115, 0.12), ex, 'chest', 0, 0.9, -0.2, [0, 0, 0], [1.1, 1, 0.75]); r.geo(cap(0.07, 0.07), '#ffffff', 'chest', 0, 0.83, -0.265, [0, 0, Math.PI / 2], [1, 1, 0.6]); for (const q of [1, -1]) r.geo(new THREE.TorusGeometry(0.14, 0.016, 6, 16, Math.PI), ex, 'chest', q * 0.11, 0.93, 0.0, [0, Math.PI / 2, Math.PI / 2], [1, 1, 1.2]); }
  if (has('satchel') || has('purse')) { r.geo(new THREE.BoxGeometry(0.075, 0.16, 0.21), ex, 'hips', -0.235 * w * Math.max(1, belly * 0.93), 0.56, 0.0, [0, 0, 0.06]); r.geo(new THREE.TorusGeometry(0.245, 0.013, 6, 30), ex, torso, 0, 0.83, 0, [0, 0, 0.72], [0.92, 1.18, 1]); }
  if (has('basket')) { r.geo(new THREE.CylinderGeometry(0.13, 0.095, 0.12, 18), '#c98b3c', 'foreL', 0.31 * w, 0.72, 0.06); for (let i = 0; i < 6; i++) r.ball(0.045, ['#e63946', '#ffb703', '#2a9d4f'][i % 3], 'foreL', 0.31 * w + Math.cos(i) * 0.06, 0.79, 0.06 + Math.sin(i) * 0.06, [1, 1, 1], [0, 0, 0], 8); }
  if (has('veil')) { r.put(new THREE.SphereGeometry(1, 18, 10, Math.PI, Math.PI, 0, 1.7), '#ffffff', 'head', 0, mat(0, H(0.26), -0.05, [-0.15, 0, 0], [0.29, 0.3, 0.29])); r.geo(new THREE.CylinderGeometry(0.2, 0.33, 0.55, 16, 1, true, Math.PI / 2, Math.PI), '#ffffff', 'chest', 0, 0.95, -0.03); }
  if (has('boutonniere')) { r.ball(0.03, '#e63946', 'chest', 0.09, 0.98, front); r.ball(0.018, '#2f9e58', 'chest', 0.09, 0.945, front); }
  if (has('camera')) { r.geo(new THREE.BoxGeometry(0.14, 0.09, 0.06), '#22242c', 'chest', 0, 0.88, 0.185 * belly * 0.9); r.geo(new THREE.CylinderGeometry(0.034, 0.034, 0.05, 14), '#6d7486', 'chest', 0, 0.88, 0.225 * belly * 0.9, [Math.PI / 2, 0, 0]); r.geo(new THREE.TorusGeometry(0.125, 0.009, 6, 24), '#e63946', 'chest', 0, 0.99, 0.055, [1.05, 0, 0], [0.9, 1.15, 1]); }
  if (has('flag')) { r.geo(new THREE.CylinderGeometry(0.01, 0.01, 0.55, 8), '#8a5a33', 'handR', -0.21, 0.62, 0.14, [1.35, 0, 0]); r.geo(new THREE.ConeGeometry(0.1, 0.2, 3), '#ffd23f', 'handR', -0.21, 0.7, 0.42, [1.35, 0, 1.57], [1, 1, 0.2]); }
  if (isSkin(look)) costume(r, L);
  const g = mergeGeometries(r.parts)!; cache.set(key, g); return g;
}

/** Accessoires des skins, posés sur la tête ou sur le buste. Coordonnées prises depuis l'os. */
function costume(r: Rig, L: Look) {
  const has = (s: string) => L.extras.includes(s), O = '#ffc21f', T3 = Math.PI / 2, on = (b: 'head' | 'chest') => { const y0 = ABS[B[b]].y; const o = {
    ball: (q: number, c: string, x: number, y: number, z: number, s?: E3, rot?: E3) => { r.ball(q, c, b, x, y0 + y, z, s, rot, q < 0.1 ? 8 : 16); return o; }, cyl: (a: number, d: number, h: number, c: string, x: number, y: number, z: number, rot?: E3, seg = 16) => { r.geo(new THREE.CylinderGeometry(a, d, h, seg), c, b, x, y0 + y, z, rot); return o; },
    box: (w: number, h: number, d: number, c: string, x: number, y: number, z: number, rot?: E3) => { r.geo(new THREE.BoxGeometry(w, h, d), c, b, x, y0 + y, z, rot); return o; }, geo: (g: THREE.BufferGeometry, c: string, x: number, y: number, z: number, rot?: E3) => { r.geo(g, c, b, x, y0 + y, z, rot); return o; } }; return o; }, H = on('head'), C = on('chest');
  if (has('casque')) { const c = L.ex ?? O; H.geo(new THREE.SphereGeometry(0.33, 28, 14, 0, Math.PI * 2, 0, T3), c, 0, 0.38, 0).cyl(0.39, 0.39, 0.035, c, 0, 0.39, 0, undefined, 30).box(0.07, 0.05, 0.6, '#ffe9a0', 0, 0.69, 0); if (has('gilet')) H.box(0.13, 0.11, 0.03, '#fff1b0', 0, 0.53, 0.29, [-0.35, 0, 0]); }
  if (has('gilet')) { C.box(0.42, 0.05, 0.03, O, 0, -0.12, 0.185); for (const q of [-1, 1]) C.box(0.05, 0.3, 0.03, O, q * 0.13, 0, 0.175); }
  if (has('grossechaine')) { for (let i = 0; i < 15; i++) { const a = -1.15 + (i / 14) * 2.3; C.ball(0.027, O, Math.sin(a) * 0.17, 0.14 - Math.cos(a) * 0.16, 0.17 + Math.cos(a) * 0.05); } C.cyl(0.075, 0.075, 0.03, O, 0, -0.07, 0.235, [T3, 0, 0], 22); }
  if (has('broderie')) { C.geo(new THREE.TorusGeometry(0.1, 0.014, 6, 24), '#ffd166', 0, 0.115, 0.045, [T3 - 0.5, 0, 0]); for (let i = 0; i < 5; i++) C.ball(0.018, '#ffd166', 0, 0.03 - i * 0.055, 0.165 + i * 0.006); }
  if (has('poulet')) { const P = '#d9822b', Q = '#b5611a'; H.cyl(0.42, 0.36, 0.05, '#ffffff', 0, 0.7, 0, undefined, 28).ball(0.29, P, 0, 0.88, 0, [1.15, 0.85, 1]).ball(0.17, Q, 0, 0.84, 0.24, [1.1, 0.8, 0.8]); for (const q of [-1, 1]) H.ball(0.13, Q, q * 0.26, 0.86, 0.1, [0.8, 1.1, 1.3]).cyl(0.035, 0.05, 0.24, '#fff3dc', q * 0.22, 1.02, -0.16, [-0.7, 0, -q * 0.4], 8).ball(0.05, '#fff3dc', q * 0.27, 1.12, -0.24); for (let i = 0; i < 9; i++) H.ball(0.05, i % 2 ? '#49b857' : '#e8443a', Math.cos(i * 0.7) * 0.35, 0.74, Math.sin(i * 0.7) * 0.33); }
  if (has('elephant')) { const E = '#ff8a1f', D = '#e56f0c'; H.geo(new THREE.SphereGeometry(0.31, 26, 14, 0, Math.PI * 2, 0, 1.7), E, 0, 0.36, -0.02); for (const q of [-1, 1]) H.ball(0.24, E, q * 0.42, 0.42, -0.06, [0.95, 1.1, 0.25], [0, q * 0.35, 0]).ball(0.17, '#ffd1a1', q * 0.43, 0.41, -0.015, [0.95, 1.1, 0.2], [0, q * 0.35, 0]).ball(0.045, '#ffffff', q * 0.13, 0.54, 0.24).ball(0.024, '#17171c', q * 0.13, 0.54, 0.28).cyl(0.012, 0.03, 0.18, '#ffffff', q * 0.11, 0.4, 0.34, [1.1, 0, 0], 8); for (let i = 0; i < 11; i++) H.ball(0.068 - i * 0.003, i % 2 ? E : D, 0, 0.45 - Math.sin(i * 0.22) * 0.27, 0.27 + i * 0.026); }
  if (has('echarpe')) { const N = ['#ff8a1f', '#ffffff', '#12875a']; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; C.ball(0.055, N[(i >> 1) % 3], Math.sin(a) * 0.17, 0.15, Math.cos(a) * 0.15); } for (let i = 0; i < 6; i++) C.box(0.12, 0.055, 0.03, N[i % 3], 0.1, 0.09 - i * 0.055, 0.19); }
  if (has('gbaka')) { const Y = '#ffd23f', V = '#1a936f', y = -0.18, w = 0.78, d = 0.92; for (const q of [-1, 1]) { C.box(0.05, 0.46, d, Y, q * w / 2, y, 0).box(0.055, 0.09, d, V, q * w / 2, y - 0.1, 0); for (const z of [-0.25, 0.27]) C.box(0.056, 0.15, 0.2, '#24364a', q * w / 2, y + 0.11, z); for (const z of [-0.28, 0.28]) C.cyl(0.12, 0.12, 0.09, '#17171c', q * (w / 2 + 0.02), y - 0.25, z, [0, 0, T3], 18).cyl(0.055, 0.055, 0.1, '#c9ced8', q * (w / 2 + 0.02), y - 0.25, z, [0, 0, T3], 10); C.cyl(0.055, 0.055, 0.03, '#fff7c2', q * 0.27, y - 0.02, d / 2 + 0.03, [T3, 0, 0], 16).box(0.05, 0.5, 0.03, '#8a5530', q * 0.17, 0.1, 0.21).box(0.05, 0.03, 0.42, '#8a5530', q * 0.17, 0.24, 0); } C.box(w, 0.46, 0.05, Y, 0, y, d / 2).box(w, 0.46, 0.05, Y, 0, y, -d / 2).box(w + 0.01, 0.09, 0.056, V, 0, y - 0.1, d / 2).box(w * 0.8, 0.15, 0.056, '#24364a', 0, y + 0.12, d / 2).box(0.34, 0.07, 0.06, '#17171c', 0, y - 0.03, d / 2 + 0.01).box(w + 0.06, 0.07, 0.09, '#3a3a44', 0, y - 0.22, d / 2 + 0.02); }
  if (has('couronne')) { H.cyl(0.27, 0.25, 0.14, O, 0, 0.6, 0, undefined, 24); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; H.geo(new THREE.ConeGeometry(0.075, 0.2, 5), O, Math.sin(a) * 0.255, 0.75, Math.cos(a) * 0.255).ball(0.035, i % 2 ? '#e8443a' : '#12a06a', Math.sin(a) * 0.265, 0.87, Math.cos(a) * 0.265); } }
  if (has('cape')) { C.box(0.62, 0.95, 0.04, '#e8443a', 0, -0.28, -0.24, [0.12, 0, 0]).box(0.66, 0.07, 0.05, '#ffffff', 0, -0.75, -0.295, [0.12, 0, 0]); for (let i = 0; i < 13; i++) { const a = -2.2 + (i / 12) * 4.4 + Math.PI; C.ball(0.07, '#ffffff', Math.sin(a) * 0.22, 0.17, Math.cos(a) * 0.18); } }
}


/* ————— Matériau commun à tous les personnages ————— */
let shared: THREE.Material | null = null;
const material = () => (shared ??= (() => { if (simple) return new THREE.MeshLambertMaterial({ map: fabricAtlas(), vertexColors: true }); const m = new THREE.MeshStandardMaterial({ map: fabricAtlas(), vertexColors: true, roughness: 0.72 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0); outgoingLight += rim * vec3(0.32, 0.26, 0.2) * diffuseColor.rgb * 1.6;\n#include <opaque_fragment>'); }; return m; })());

/* ————— Accessoires tenus en main ————— */
const props: Record<string, THREE.Mesh> = {};
function prop(kind: string) {
  if (!props[kind]) {
    const r = new Rig(); const b = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, rot: [number, number, number] = [0, 0, 0]) => r.geo(new THREE.BoxGeometry(w, h, d), c, 'root', x, y, z, rot);
    if (kind === 'book') { b(0.13, 0.015, 0.18, '#c8443c', -0.066, 0, 0, [0, 0, -0.25]); b(0.13, 0.015, 0.18, '#c8443c', 0.066, 0, 0, [0, 0, 0.25]); b(0.12, 0.02, 0.165, '#fff8e8', -0.064, 0.014, 0, [0, 0, -0.25]); b(0.12, 0.02, 0.165, '#fff8e8', 0.064, 0.014, 0, [0, 0, 0.25]); }
    if (kind === 'phone') { b(0.055, 0.115, 0.014, '#1b1d26', 0, 0, 0); b(0.046, 0.095, 0.004, '#7fd6ff', 0, 0, 0.008); }
    if (kind === 'camera') { b(0.14, 0.09, 0.06, '#22242c', 0, 0, 0); r.geo(new THREE.CylinderGeometry(0.034, 0.034, 0.06, 12), '#8a92a6', 'root', 0, 0, 0.05, [Math.PI / 2, 0, 0]); }
    if (kind === 'food') { r.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 6), '#dfe3ea', 'root', 0, 0, 0); r.ball(0.026, '#e99a24', 'root', 0, 0.07, 0, [1.3, 0.8, 1]); }
    const g = mergeGeometries(r.parts)!; g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); props[kind] = new THREE.Mesh(g, material()); props[kind].castShadow = true;
  }
  return props[kind].clone();
}

/* ————— Poses et animations ————— */
export type E3 = [number, number, number];
export interface Pose { r: Record<string, E3>; y: number; mouth: number; brow: number; browTilt: number; lid: number; prop?: string; /** emotes : vivacité du geste, hauteur au-dessus du sol, pas en avant */ vif?: number; monte?: number; avance?: number }
const P = (r: Record<string, E3> = {}, o: Partial<Pose> = {}): Pose => ({ r, y: 0, mouth: 0.25, brow: 0, browTilt: 0, lid: 0, ...o });
const { sin, cos, abs } = Math;
const sit = (y = -0.5): Record<string, E3> => ({ legL: [-1.5, 0.12, 0], legR: [-1.5, -0.12, 0], shinL: [1.45, 0, 0], shinR: [1.45, 0, 0], _y: [y, 0, 0] });

function poseFor(a: Anim, t: number, stride: number, slow: boolean): Pose {
  const br = sin(t * 2.1) * 0.02;
  switch (a) {
    case 'walk': { const s = sin(stride), c = cos(stride), k = slow ? 0.8 : 1; return P({ hips: [0.02, s * 0.1, c * 0.05 * k], chest: [0.02, -s * 0.16, -c * 0.05], head: [0, s * 0.07, c * 0.03], legL: [-s * 0.62 * k, 0, 0], legR: [s * 0.62 * k, 0, 0], shinL: [Math.max(0, c) * 0.85 * k + 0.08, 0, 0], shinR: [Math.max(0, -c) * 0.85 * k + 0.08, 0, 0], footL: [-0.1 + s * 0.15, 0, 0], footR: [-0.1 - s * 0.15, 0, 0], armL: [s * 0.55, 0, 0.12], armR: [-s * 0.55, 0, -0.12], foreL: [-0.35 - Math.max(0, -s) * 0.3, 0, 0], foreR: [-0.35 - Math.max(0, s) * 0.3, 0, 0] }, { y: abs(c) * 0.03 - 0.015 }); }
    case 'run': { const s = sin(stride), c = cos(stride); return P({ hips: [0.12, s * 0.16, 0], chest: [0.14, -s * 0.3, 0], head: [-0.18, s * 0.1, 0], legL: [-s * 1.05 - 0.15, 0, 0], legR: [s * 1.05 - 0.15, 0, 0], shinL: [Math.max(0, c) * 1.6 + 0.25, 0, 0], shinR: [Math.max(0, -c) * 1.6 + 0.25, 0, 0], armL: [s * 1.05, 0, 0.22], armR: [-s * 1.05, 0, -0.22], foreL: [-1.5, 0, 0], foreR: [-1.5, 0, 0] }, { y: abs(c) * 0.09 - 0.02, mouth: 0.75, brow: 0.6 }); }
    case 'carry': return P({ chest: [0.02 + br, 0, 0], head: [0.05, sin(t * 1.3) * 0.25, 0], armL: [-0.75, -0.25, 0.1], armR: [-0.75, 0.25, -0.1], foreL: [-0.85, -0.2, 0], foreR: [-0.85, 0.2, 0], legL: [0, 0, 0.04], legR: [0, 0, -0.04] }, { mouth: 0.6, brow: 0.6 });
    case 'carryrun': { const q = poseFor('run', t, stride, slow); return { ...q, r: { ...q.r, chest: [0.04, 0, 0], armL: [-0.75, -0.25, 0.1], armR: [-0.75, 0.25, -0.1], foreL: [-0.85, -0.2, 0], foreR: [-0.85, 0.2, 0] }, brow: 1.1 }; }
    case 'gobble': { const k = Math.max(0, sin(t * 12.5)); return P({ hips: [0.05, 0, 0], chest: [0.2 - k * 0.05, 0, 0], head: [0.32 - k * 0.2, 0, sin(t * 6) * 0.05], armL: [-0.75, -0.25, 0.1], foreL: [-0.85, -0.2, 0], armR: [-0.8 - k * 0.4, 0.3, -0.05], foreR: [-0.9 - k * 1.25, 0.25, 0], legL: [0, 0, 0.08], legR: [0, 0, -0.08] }, { mouth: 0.2 + k, brow: 0.5, lid: 0.35 }); }
    case 'jump': return P({ legL: [-0.8, 0, 0], legR: [-0.3, 0, 0], shinL: [1.1, 0, 0], shinR: [0.8, 0, 0], armL: [-0.5, 0, 1.9], armR: [-0.5, 0, -1.9], foreL: [-0.4, 0, 0], foreR: [-0.4, 0, 0] }, { mouth: 0.9, brow: 1 });
    case 'look': { const k = sin(t * 0.5); return P({ chest: [0.03 + br, k * 0.06, 0], head: [-0.1 + k * 0.05, sin(t * 0.37) * 0.2, sin(t * 0.8) * 0.09], armL: [0.35, 0, 0.12], foreL: [-0.5, -0.8, 0], armR: k > -0.2 ? [-0.75, -0.35, -0.1] : [0.35, 0, -0.12], foreR: k > -0.2 ? [-2.15, 0, 0] : [-0.5, 0.8, 0], legL: [0, 0, 0.05], legR: [0, 0, -0.05] }, { mouth: 0.05, brow: 0.5 + k * 0.3 }); }
    case 'listen': return P({ chest: [br, 0, 0], head: [sin(t * 2.6) * 0.09, sin(t * 0.7) * 0.16, 0.06], armL: [0.05, 0, 0.14], armR: [0.05, 0, -0.14], foreL: [-0.25, 0, 0], foreR: [-0.25, 0, 0] }, { mouth: 0.1, brow: 0.3 });
    case 'read': return P({ chest: [0.05 + br, 0, 0], head: [0.34, sin(t * 0.9) * 0.1, 0], armL: [-0.55, -0.35, 0.05], armR: [-0.55, 0.35, -0.05], foreL: [-1.25, -0.25, 0], foreR: [-1.25, 0.25, 0] }, { mouth: 0.05, lid: 0.35, prop: 'book' });
    case 'sitread': return P({ ...sit(), chest: [0.12 + br, 0, 0], head: [0.38, sin(t * 0.8) * 0.1, 0], armL: [-0.75, -0.35, 0.05], armR: [-0.75, 0.35, -0.05], foreL: [-1.05, -0.25, 0], foreR: [-1.05, 0.25, 0] }, { mouth: 0.05, lid: 0.35, prop: 'book' });
    case 'sit': return P({ ...sit(), chest: [-0.04 + br, 0, 0], head: [0.02, sin(t * 0.45) * 0.5, sin(t * 0.3) * 0.06], armL: [-0.45, 0, 0.1], armR: [-0.45, 0, -0.1], foreL: [-0.55, 0, 0], foreR: [-0.55, 0, 0] }, { mouth: 0.15 });
    case 'eat': { const k = Math.max(0, sin(t * 1.7)); return P({ ...sit(), chest: [0.1, 0, 0], head: [0.12 + k * 0.08, sin(t * 0.5) * 0.12, 0], armL: [-0.8, 0, 0.12], foreL: [-0.9, 0, 0], armR: [-0.75 - k * 0.35, 0.1, -0.12], foreR: [-0.95 - k * 1.15, 0.2, 0] }, { mouth: k > 0.7 ? 0.9 : abs(sin(t * 7)) * 0.35, prop: 'food' }); }
    case 'talk': { const k = sin(t * 2.3), m = sin(t * 3.7); return P({ hips: [0, sin(t * 0.8) * 0.06, sin(t * 1.1) * 0.03], chest: [br, k * 0.09, 0], head: [m * 0.06, k * 0.13, sin(t * 1.3) * 0.08], armL: [-0.4 - m * 0.2, 0, 0.22 + k * 0.08], foreL: [-1.1 - k * 0.45, 0, 0], armR: [-0.4 + k * 0.25, 0, -0.22 + m * 0.08], foreR: [-1.1 + m * 0.5, 0, 0] }, { mouth: 0.25 + abs(sin(t * 9)) * 0.6, brow: 0.3 + m * 0.4 }); }
    case 'dance': { const b = t * 7.2, s = sin(b), h = sin(b / 2); return P({ hips: [0, h * 0.35, s * 0.17], spine: [0, 0, -s * 0.12], chest: [0.05, -h * 0.3, -s * 0.12], head: [abs(s) * 0.12, h * 0.15, s * 0.14], legL: [-0.25 - Math.max(0, h) * 0.5, 0.2, 0.1], shinL: [0.45 + Math.max(0, h) * 0.6, 0, 0], legR: [-0.25 - Math.max(0, -h) * 0.5, -0.2, -0.1], shinR: [0.45 + Math.max(0, -h) * 0.6, 0, 0], armL: [-0.9 + s * 0.35, 0, 0.75 + h * 0.5], armR: [-0.9 - s * 0.35, 0, -0.75 + h * 0.5], foreL: [-1.5, 0, 0], foreR: [-1.5, 0, 0] }, { y: -0.05 + abs(s) * 0.045, mouth: 0.95, brow: 0.6 }); }
    case 'wave': return P({ chest: [0, 0, 0.06], head: [0, 0, 0.1], armR: [0, 0, -2.7 + sin(t * 11) * 0.12], foreR: [0, 0, sin(t * 11) * 0.45], armL: [0, 0, 0.14], foreL: [-0.2, 0, 0] }, { mouth: 0.9, brow: 0.7 });
    case 'laugh': { const k = abs(sin(t * 9)); return P({ hips: [0.05, 0, 0], chest: [-0.12 + k * 0.1, 0, 0], head: [-0.32 + k * 0.12, 0, 0], armL: [-0.45, -0.4, 0.1], armR: [-0.45, 0.4, -0.1], foreL: [-1.45, -0.7, 0], foreR: [-1.45, 0.7, 0] }, { y: k * 0.02, mouth: 1.15, lid: 0.8, brow: 0.7 }); }
    case 'phone': return P({ hips: [0, sin(t * 0.6) * 0.12, 0], head: [0.02, sin(t * 0.8) * 0.12, -0.16], armR: [-0.5, 0, -0.35], foreR: [-2.35, 0.25, 0], armL: [-0.1 + sin(t * 1.9) * 0.2, 0, 0.18], foreL: [-0.9 + sin(t * 2.4) * 0.4, 0, 0] }, { mouth: 0.2 + abs(sin(t * 7.5)) * 0.5 * (sin(t * 0.7) > -0.3 ? 1 : 0), prop: 'phone' });
    case 'panic': { const k = sin(t * 17); return P({ chest: [0.05, k * 0.08, 0], head: [-0.1, k * 0.25, 0], armL: [-0.3, 0, 2.6 + k * 0.25], armR: [-0.3, 0, -2.6 + k * 0.25], foreL: [-0.6, 0, 0], foreR: [-0.6, 0, 0], legL: [-Math.max(0, k) * 0.5, 0, 0], legR: [-Math.max(0, -k) * 0.5, 0, 0], shinL: [Math.max(0, k) * 0.8, 0, 0], shinR: [Math.max(0, -k) * 0.8, 0, 0] }, { mouth: 1.2, brow: 1.4, browTilt: -0.4 }); }
    case 'angry': { const k = sin(t * 8); return P({ chest: [0.14, 0, 0], head: [0.06, sin(t * 3) * 0.12, 0], armL: [-0.1, 0, 0.75], foreL: [-0.2, 0, -1.7], armR: [-1.15 + k * 0.2, 0, -0.1], foreR: [-1.1 + k * 0.3, 0, 0] }, { mouth: 0.35 + abs(k) * 0.5, brow: -0.7, browTilt: 0.5 }); }
    case 'point': return P({ chest: [0, 0.2, 0], head: [0, -0.1, 0], armR: [-1.5, 0.06, 0], foreR: [-0.05, 0, 0], armL: [0.05, 0, 0.7], foreL: [-0.2, 0, -1.6] }, { mouth: 0.8, brow: 0.9 });
    case 'surprise': return P({ chest: [-0.12, 0, 0], head: [-0.12, 0, 0], armL: [-0.6, -0.2, 0.3], armR: [-0.6, 0.2, -0.3], foreL: [-1.95, 0, 0], foreR: [-1.95, 0, 0] }, { mouth: 1.2, brow: 1.6 });
    case 'sleep': return P({ ...sit(), chest: [0.1 + br * 2, 0, 0.1], head: [0.42, 0, 0.25], armL: [-0.3, 0, 0.1], armR: [-0.3, 0, -0.1], foreL: [-0.6, 0, 0], foreR: [-0.6, 0, 0] }, { mouth: 0.2, lid: 1 });
    case 'arrest': return P({ hips: [0.1, 0, 0], chest: [0.16, 0, 0], legL: [-0.5, 0, 0.05], shinL: [0.5, 0, 0], legR: [0.35, 0, -0.05], armL: [-1.35, -0.15, 0], armR: [-1.35, 0.15, 0], foreL: [-0.3, 0, 0], foreR: [-0.3, 0, 0] }, { mouth: 0.7, brow: -0.8, browTilt: 0.5 });
    case 'arrested': return P({ chest: [-0.05, 0, 0], head: [0.12, sin(t * 6) * 0.12, 0], armL: [-0.5, 0, 2.35], armR: [-0.5, 0, -2.35], foreL: [0, 0, 2.0], foreR: [0, 0, -2.0] }, { mouth: 0.8, brow: 1.3, browTilt: -0.45 });
    case 'control': return P({ chest: [0.08, 0, 0], head: [0.1 + sin(t * 2) * 0.05, 0, 0.1], armL: [-0.75, -0.3, 0.1], foreL: [-1.25, 0, 0], armR: [-0.9, 0.35, -0.1], foreR: [-1.2 + sin(t * 12) * 0.08, 0, 0] }, { mouth: 0.3, brow: -0.4, browTilt: 0.35, prop: 'phone' });
    case 'cheer': { const k = abs(sin(t * 6)); return P({ legL: [-k * 0.3, 0, 0.1], legR: [-k * 0.3, 0, -0.1], shinL: [k * 0.5, 0, 0], shinR: [k * 0.5, 0, 0], chest: [-0.08, sin(t * 3) * 0.15, 0], head: [-0.15, 0, sin(t * 6) * 0.1], armL: [-0.2, 0, 2.5 + k * 0.3], armR: [-0.2, 0, -2.5 - k * 0.3], foreL: [-0.4, 0, 0], foreR: [-0.4, 0, 0] }, { y: k * 0.12, mouth: 1.1, brow: 0.9 }); }
    case 'photo': return P({ hips: [0.05, 0, 0], chest: [0.1, 0, sin(t * 0.8) * 0.06], head: [0.04, 0, 0.05], legL: [-0.25, 0, 0.1], shinL: [0.35, 0, 0], armL: [-1.05, -0.45, 0.1], armR: [-1.05, 0.45, -0.1], foreL: [-1.35, -0.2, 0], foreR: [-1.35, 0.2, 0] }, { mouth: 0.1, prop: 'camera' });
    case 'shop': { const k = sin(t * 1.4); return P({ chest: [0.14, k * 0.1, 0], head: [0.2, k * 0.25, 0], armR: [-1.0 - k * 0.25, 0, -0.05 - k * 0.2], foreR: [-0.55, 0, 0], armL: [-0.3, 0, 0.12], foreL: [-1.1, 0, 0] }, { mouth: 0.2, brow: 0.4 }); }
    case 'sad': return P({ hips: [0.08, 0, 0], chest: [0.28 + br, 0, 0], head: [0.4, sin(t * 0.9) * 0.18, 0], armL: [-0.1, 0, 0.05], armR: [-0.1, 0, -0.05] }, { mouth: 0.02, brow: 0.8, browTilt: -0.55, lid: 0.4 });
    case 'pick': { const k = sin(t * 13); return P({ hips: [0.2, 0, 0], chest: [0.35, 0, 0], head: [-0.1, sin(t * 1.8) * 0.5, 0], legL: [-0.7, 0, 0], shinL: [0.9, 0, 0], legR: [-0.3, 0, 0], shinR: [0.8, 0, 0], armL: [-1.0, -0.25, 0], armR: [-1.0 + k * 0.08, 0.25, 0], foreL: [-0.7, 0, 0], foreR: [-0.7 - k * 0.12, 0, 0] }, { y: -0.08, mouth: 0.05, brow: -0.3, browTilt: 0.2 }); }
    default: return P({ hips: [0, 0, sin(t * 0.7) * 0.02], chest: [br, sin(t * 0.4) * 0.05, 0], head: [0, sin(t * 0.55) * 0.16, 0], armL: [0.02, 0, 0.12], armR: [0.02, 0, -0.12], foreL: [-0.18, 0, 0], foreR: [-0.18, 0, 0], legL: [0, 0, 0.03], legR: [0, 0, -0.03] });
  }
}

/** Un personnage affiché : un seul maillage animé, donc un seul appel de dessin. */
export class CharacterView {
  group = new THREE.Group(); private bones: THREE.Bone[] = []; private mesh!: THREE.SkinnedMesh; look = -1; anim: Anim = 'idle';
  private t = Math.random() * 50; private stride = Math.random() * 6; private y = 0; private face = { mouth: 0.25, brow: 0, browTilt: 0, lid: 0 }; private blink = 2; private held: THREE.Mesh | null = null; private heldKind = ''; private far = false; private acc: Accessoires | null = null; private depuis = 0;
  constructor(look: number, near = false) { this.far = !near; BONES.forEach(([, p, x, y, z]) => { const b = new THREE.Bone(); b.position.set(x, y, z); this.bones.push(b); if (p) this.bones[B[p]].add(b); }); this.group.add(this.bones[0]); this.setLook(look); }
  /** L'os de la tête : c'est là que se pose une bassine ou un casque. */
  get head(): THREE.Object3D { return this.bones[B.head]; }
  /** La main droite, pour y mettre un cornet. */
  get hand(): THREE.Object3D { return this.bones[B.handR]; }
  setLook(look: number) {
    if (look === this.look) return; this.look = look; this.rebuild(); }
  /** Refait le maillage (changement de tenue ou de qualité). */
  rebuild() {
    const look = this.look; if (this.mesh) { this.group.remove(this.mesh); this.mesh.skeleton.dispose(); }
    const D = lookData(look); this.mesh = new THREE.SkinnedMesh(build(look, this.far ? FAR : NEAR), material()); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5);
    const inv = ABS.map((a) => new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z)); this.mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4()); this.group.add(this.mesh); this.group.scale.setScalar((D.h ?? 1) * SIZE);
  }
  /** `speed` en m/s sert à caler le pas sur la distance parcourue : les pieds ne glissent pas. */
  update(dt: number, anim: Anim, speed: number) {
    this.t += dt; if (anim !== this.anim) { this.acc?.fin(); this.acc = null; this.depuis = 0; } this.anim = anim; const E = pose(anim, (this.depuis += dt)); if (E) (this.acc ??= accessoires(anim, { group: this.group, os: (n) => this.bones[B[n]] }, SIZE, topOf(this.look)))?.tick(this.depuis); const D = lookData(this.look), slow = this.look >> 2 === 2;
    if (anim === 'walk') this.stride += dt * Math.max(1, speed) * (4.4 / SIZE); else if (anim === 'run' || anim === 'carryrun') this.stride += dt * Math.max(2, speed) * (2.9 / SIZE);
    const p = E ?? poseFor(anim, this.t, this.stride, slow), k = 1 - Math.exp(-dt * (p.vif ?? 0 ? p.vif! : anim === 'run' || anim === 'carryrun' || anim === 'gobble' || anim === 'dance' ? 26 : 14)); const seat = p.r._y?.[0] ?? 0;
    for (let i = 1; i < 17; i++) { const r = p.r[BONES[i][0]], b = this.bones[i].rotation; b.x += ((r?.[0] ?? 0) - b.x) * k; b.y += ((r?.[1] ?? 0) - b.y) * k; b.z += ((r?.[2] ?? 0) - b.z) * k; }
    this.y += (p.y + seat - this.y) * k; this.bones[1].position.y = 0.62 + this.y;
    { // danse des légendaires : tour complet sur soi-même, et un saut pour le roi
      const s = skinOf(this.look), go = s?.tier === 2 && anim === 'dance', c = this.t % 1.9, u = Math.min(1, c / 0.95), e = u * u * (3 - 2 * u), root = this.bones[0]; if (go) { root.rotation.y = e * Math.PI * 2; root.position.y = s!.id === 'roi' ? Math.sin(u * Math.PI) * 0.34 : 0; } else { root.rotation.y = 0; root.position.y += ((p.monte ?? 0) - root.position.y) * k; } root.position.z += ((p.avance ?? 0) - root.position.z) * k; }
    const f = this.face, q = 1 - Math.exp(-dt * 18); f.mouth += (Math.max(p.mouth, D.smile && p.mouth > 0.1 ? 0.5 : 0) - f.mouth) * q; f.brow += (p.brow + (D.brow ?? 0) * 0.35 - f.brow) * q; f.browTilt += (p.browTilt - (D.brow ?? 0) * 0.28 - f.browTilt) * q; f.lid += (p.lid - f.lid) * q;
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 4; const lid = this.blink < 0 ? 1 : f.lid;
    for (const [n, s] of [['L', 1], ['R', -1]] as [string, number][]) { const b = this.bones[B['brow' + n]]; b.position.y = 0.345 + f.brow * 0.022; b.rotation.z = s * f.browTilt; this.bones[B['lid' + n]].rotation.x = -1.35 + lid * 1.75; }
    const m = this.bones[B.mouth]; m.scale.set(0.8 + Math.min(1, f.mouth) * 0.3, 0.22 + f.mouth * 0.95, 1); m.position.y = 0.125;
    if ((p.prop ?? '') !== this.heldKind) { this.heldKind = p.prop ?? ''; this.held?.removeFromParent(); this.held = null; if (p.prop) { this.held = prop(p.prop); const at: Record<string, [string, E3, E3]> = { book: ['chest', [0, -0.06, 0.36], [0.55, 0, 0]], phone: ['handR', [-0.0, -0.06, 0.05], [0.2, 0, 0]], camera: ['head', [0, 0.23, 0.33], [0, 0, 0]], food: ['handR', [0, -0.08, 0.05], [1.9, 0, 0]] }; const [b, o, r] = at[p.prop]; this.held.position.set(...o); this.held.rotation.set(...r); this.bones[B[b]].add(this.held); } }
  }
  /** Au loin, une version plus légère du même personnage. */
  distance(d: number) { const f = this.far ? d > 6.5 : d > 7.5; if (f === this.far) return; const k = f ? FAR : NEAR; if (!cache.has(this.look + ':' + k)) { if (!queue.some((q) => q[0] === this.look && q[1] === k)) queue.push([this.look, k]); return; } this.far = f; this.mesh.geometry = build(this.look, k); }
  /** Les silhouettes lointaines ne projettent pas d'ombre. */
  shadow(on: boolean) { this.mesh.castShadow = on; }
  dispose() { this.acc?.fin(); this.acc = null; this.mesh.skeleton.dispose(); this.group.removeFromParent(); }
}
