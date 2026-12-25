import * as THREE from 'three';
import type { GameMap } from '../../shared/maps/types';
import { Builder } from './geo';
import { drawProp } from './props';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ART_COLS, ART_ROWS, artAtlas, floorTexture, signAtlas, SIGN_H, SIGN_W } from './textures';
import type { Profile } from '../core/quality';

/** Construit le décor d'une map à partir de sa description, regroupé en très peu d'objets. */
export class World {
  group = new THREE.Group(); private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private torch: THREE.SpotLight; private glow: THREE.MeshBasicMaterial; private cellDoor: THREE.Object3D; private key: THREE.Object3D; private alarmLight: THREE.PointLight; private artMat: THREE.MeshBasicMaterial | null = null; private dim = 0; private back = '#ffe9c9'; private base = 2.15; private spin = 0; private reach = 0.03;
  private rooms: THREE.Group[] = []; readonly seen = new Set<number>(); private blobs: THREE.InstancedMesh | null = null; private blobN = 0; private m4 = new THREE.Matrix4(); private own: THREE.Object3D[] = [];
  constructor(private map: GameMap, private scene: THREE.Scene, q: Profile) {
    Builder.low = q.low;
    const mat = q.simple ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), glow = (this.glow = new THREE.MeshBasicMaterial({ vertexColors: true })), glass = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false }), signs = new THREE.MeshBasicMaterial({ map: signAtlas(map.rooms.map((r) => r.name)), transparent: true });
    const G = this.group, H = map.H, T = 0.18, DH = 3; scene.add(G);
    for (const _ of map.rooms) { const g = new THREE.Group(); this.rooms.push(g); G.add(g); }
    const at = artAtlas(map.artSet), am = q.simple ? new THREE.MeshBasicMaterial({ map: at }) : new THREE.MeshStandardMaterial({ map: at, roughness: 0.6, emissive: '#ffffff', emissiveMap: at, emissiveIntensity: 0.16 }); this.artMat = q.simple ? (am as THREE.MeshBasicMaterial) : null;
    /** Rectangles texturés réunis en un seul objet. */
    const plane = (w: number, h: number, x: number, y: number, z: number, yaw: number, u0: number, v0: number, du: number, dv: number) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, u0 + uv.getX(k) * du, v0 + uv.getY(k) * dv); return g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z)); };
    // — sols, plafonds, murs, une pièce à la fois
    for (const [ri, r] of map.rooms.entries()) {
      const add = (o: THREE.Object3D) => { o.updateMatrix(); this.rooms[ri].add(o); return o; }, sg: THREE.BufferGeometry[] = [], ag: THREE.BufferGeometry[] = [];
      const w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
      const ft = floorTexture(r.tile, ...r.floor); const s = r.tile === 'wood' ? 3 : 2; ft.repeat.set(w / s, d / s);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), q.simple ? new THREE.MeshLambertMaterial({ map: ft }) : new THREE.MeshStandardMaterial({ map: ft, roughness: r.tile === 'plain' ? 0.35 : 0.6 })); f.rotation.x = -Math.PI / 2; f.position.set(cx, 0, cz); f.receiveShadow = true; add(f);
      const b = new Builder(), g = new Builder(), top = new Builder().at(0, 0, 0); b.at(0, 0, 0); g.at(0, 0, 0); const base = new THREE.Color(r.wall), low = '#' + base.clone().lerp(new THREE.Color('#2a1a14'), 0.32).getHexString(), trim = '#fff3dc';
      if (!r.sky) top.box(w, 0.1, d, '#fff1d9', cx, H + 0.05, cz); if (!r.sky) for (let i = 1; i < 4; i++) top.box(w, 0.22, 0.22, '#d9a066', cx, H - 0.1, r.z0 + (d * i) / 4);
      if (!r.sky) for (const lx of w > 12 ? [cx - w / 4, cx + w / 4] : [cx]) for (const k of [-1, 1]) g.box(w * 0.26, 0.05, d * 0.17, '#fffbea', lx, H - 0.02, cz + (k * d) / 8);
      const panel = (vert: boolean, at: number, a: number, e: number, q: number, y0: number, y1: number) => {
        const L = e - a, m = (a + e) / 2, p = at + q * (T / 2), seg = (h0: number, h1: number, c: string, t: number) => { if (h1 <= h0) return; const o = at + (q * t) / 2; if (vert) b.box(t, h1 - h0, L, c, o, (h0 + h1) / 2, m); else b.box(L, h1 - h0, t, c, m, (h0 + h1) / 2, o); }; void p;
        seg(Math.max(y0, 1), y1, r.wall, T); if (y0 < 1) { seg(0, 1, low, T + 0.015); seg(0, 0.16, trim, T + 0.05); seg(0.97, 1.05, trim, T + 0.05); } seg(H - 0.16, H, trim, T + 0.07);
      };
      for (const wl of map.walls) {
        const vert = wl.x1 - wl.x0 < 0.4 && wl.z1 - wl.z0 > 0.4 || wl.x1 - wl.x0 < wl.z1 - wl.z0, at = vert ? (wl.x0 + wl.x1) / 2 : (wl.z0 + wl.z1) / 2;
        for (const [edge, q] of vert ? [[r.x0, 1], [r.x1, -1]] : [[r.z0, 1], [r.z1, -1]]) { if (Math.abs(edge - at) > 0.01) continue; const a = Math.max(vert ? wl.z0 : wl.x0, vert ? r.z0 : r.x0), e = Math.min(vert ? wl.z1 : wl.x1, vert ? r.z1 : r.x1); if (e - a > 0.01) panel(vert, at, a, e, q, 0, H); }
      }
      for (const o of map.doors) for (const [edge, q] of o.vert ? [[r.x0, 1], [r.x1, -1]] : [[r.z0, 1], [r.z1, -1]]) {
        const c = o.vert ? o.z : o.x, at = o.vert ? o.x : o.z; if (Math.abs(edge - at) > 0.01 || c < (o.vert ? r.z0 : r.x0) || c > (o.vert ? r.z1 : r.x1)) continue; const a = c - o.w / 2, e = c + o.w / 2; panel(o.vert, at, a, e, q, DH, H);
        const t = T + 0.09, fr = (u: number, y: number, l: number, h: number) => (o.vert ? b.box(t, h, l, '#8a4b2a', at + (q * t) / 2, y, u) : b.box(l, h, t, '#8a4b2a', u, y, at + (q * t) / 2)); fr(a + 0.02, DH / 2, 0.16, DH); fr(e - 0.02, DH / 2, 0.16, DH); fr(c, DH, o.w + 0.3, 0.18);
        const other = map.rooms.find((n) => n !== r && (o.vert ? Math.abs(n.x0 - at) < 0.01 || Math.abs(n.x1 - at) < 0.01 : Math.abs(n.z0 - at) < 0.01 || Math.abs(n.z1 - at) < 0.01) && c > (o.vert ? n.z0 : n.x0) && c < (o.vert ? n.z1 : n.x1));
        if (other) { const off = q * (T + 0.1), n = map.rooms.length, k = map.rooms.indexOf(other); sg.push(plane(SIGN_W, SIGN_H, o.vert ? at + off : c, 3.67, o.vert ? c : at + off, o.vert ? (q > 0 ? Math.PI / 2 : -Math.PI / 2) : q > 0 ? 0 : Math.PI, 0, 1 - (k + 1) / n, 1, 1 / n)); }
      }
      const v = new Builder(); for (const p of map.props) if (p.x >= r.x0 && p.x < r.x1 && p.z >= r.z0 && p.z < r.z1) drawProp(p, b, g, v);
      for (const a of map.arts) if (a.x >= r.x0 && a.x < r.x1 && a.z >= r.z0 && a.z < r.z1) { b.at(a.x, a.y, a.z, a.yaw); for (const q of [1, -1]) { b.box(a.w + 0.24, 0.13, 0.1, '#e0a526', 0, (q * (a.h + 0.1)) / 2, 0.02); b.box(0.13, a.h + 0.24, 0.1, '#e0a526', (q * (a.w + 0.1)) / 2, 0, 0.02); } b.box(0.5, 0.2, 0.03, '#fffdf5', a.w / 2 - 0.1, -a.h / 2 - 0.35, 0); b.box(0.6, 0.07, 0.22, '#3a2a1c', 0, a.h / 2 + 0.26, 0.16); g.at(a.x, a.y, a.z, a.yaw).box(0.5, 0.02, 0.14, '#fff2b8', 0, a.h / 2 + 0.22, 0.17); }
      for (const a of map.arts) if (a.x >= r.x0 && a.x < r.x1 && a.z >= r.z0 && a.z < r.z1) { const i = a.i % (ART_COLS * ART_ROWS), l = Math.floor(i / ART_COLS); ag.push(plane(a.w, a.h, a.x + Math.sin(a.yaw) * 0.03, a.y, a.z + Math.cos(a.yaw) * 0.03, a.yaw, (i % ART_COLS) / ART_COLS, 1 - (l + 1) / ART_ROWS, 1 / ART_COLS, 1 / ART_ROWS)); }
      if (sg.length) add(new THREE.Mesh(mergeGeometries(sg)!, signs)); if (ag.length) add(new THREE.Mesh(mergeGeometries(ag)!, am));
      this.dress(r, b, cx, cz);
      add(b.mesh(mat)); if (top.parts.length) add(top.mesh(mat, false)); /* le plafond laisse passer le soleil */ add(g.mesh(glow, false)); if (v.parts.length) add(v.mesh(glass, false));
    }
    // — porte de cellule et clé
    const d = new Builder(), D = map.prison.door, w = D.x1 - D.x0; d.at(0, 0, 0); for (let i = 0; i <= 6; i++) d.cyl(0.035, 0.035, 2.75, '#ffb703', (w * i) / 6, 1.42, 0, undefined, 8); for (const y of [0.1, 1.45, 2.78]) d.box(w, 0.1, 0.09, '#c98612', w / 2, y, 0); d.box(0.24, 0.3, 0.14, '#363c50', w - 0.14, 1.3, 0); this.cellDoor = new THREE.Group(); const dm = d.mesh(mat); dm.updateMatrix(); this.cellDoor.add(dm); this.cellDoor.position.set(D.x0, 0, (D.z0 + D.z1) / 2); this.rooms[map.prison.room].add(this.cellDoor);
    const k = new Builder().at(0, 0, 0).ring(0.1, 0.028, '#ffd23f', 0, 0.12, 0).cyl(0.025, 0.025, 0.28, '#ffd23f', 0, -0.1, 0).box(0.09, 0.035, 0.035, '#ffd23f', 0.05, -0.2, 0).box(0.07, 0.035, 0.035, '#ffd23f', 0.04, -0.13, 0); this.key = new THREE.Group(); const km = k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffb703', emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.4 })); km.updateMatrix(); this.key.add(km); this.key.visible = false; G.add(this.key);
    // — lumière
    this.hemi = new THREE.HemisphereLight('#fff8ee', '#e6c3a4', 2.15); this.sun = new THREE.DirectionalLight('#fff0d2', 2); this.sun.castShadow = q.shadow > 0; this.sun.shadow.mapSize.set(q.shadow || 1, q.shadow || 1); const s = this.sun.shadow.camera; const R = q.shadow === 2048 ? 15 : 11; this.reach = R / (q.shadow || 1024) * 2; s.left = s.bottom = -R; s.right = s.top = R; s.near = 1; s.far = 40; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; scene.add(this.hemi, this.sun, this.sun.target); if (q.simple) { this.hemi.intensity = 2.5; this.base = 2.5; }
    this.torch = new THREE.SpotLight('#fff3c9', 0, 16, 0.5, 0.5, 1.2); scene.add(this.torch, this.torch.target); this.own.push(this.hemi, this.sun, this.sun.target, this.torch, this.torch.target); this.alarmLight = new THREE.PointLight('#ff2a2a', 0, 14, 1.2); this.alarmLight.position.set(map.alarm.x, 3.4, map.alarm.z); scene.add(this.alarmLight); this.own.push(this.alarmLight);
    if (!q.shadow) { // ombres rondes : un seul dessin pour tout le monde
      const g = new THREE.CircleGeometry(0.32, 12).rotateX(-Math.PI / 2); this.blobs = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#2a1408', transparent: true, opacity: 0.3, depthWrite: false }), 64); this.blobs.frustumCulled = false; scene.add(this.blobs); this.own.push(this.blobs);
    }
    this.back = map.rooms.some((r) => r.sky) ? '#8fd3f7' : '#ffe9c9'; scene.background = new THREE.Color(this.back); scene.fog = new THREE.Fog(this.back, 34, 70);
    G.traverse((o) => { if (o instanceof THREE.Mesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } });
  }
  /** Tapis, cordons et banderoles propres à chaque salle. */
  private dress(r: GameMap['rooms'][number], b: Builder, cx: number, cz: number) {
    b.at(0, 0, 0); const rug = (x: number, z: number, w: number, d: number, c: string, e: string) => b.box(w, 0.012, d, e, x, 0.008, z).box(w - 0.35, 0.014, d - 0.35, c, x, 0.011, z).box(w - 0.7, 0.016, d - 0.7, e, x, 0.012, z).box(w - 0.85, 0.018, d - 0.85, c, x, 0.013, z);
    const post = (x: number, z: number) => b.cyl(0.035, 0.035, 0.9, '#f0b429', x, 0.45, z, undefined, 10).cyl(0.14, 0.15, 0.04, '#c98612', x, 0.02, z).ball(0.055, '#f0b429', x, 0.92, z), rope = (x0: number, z0: number, x1: number, z1: number) => { const a = new THREE.Vector3(x0, 0.86, z0), c = new THREE.Vector3((x0 + x1) / 2, 0.42, (z0 + z1) / 2), e = new THREE.Vector3(x1, 0.86, z1); b.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c, e), 14, 0.034, 7), '#c8243c'); };
    if (r.name === 'Salle des Portraits') { rug(8, 5.4, 6, 4.4, '#8c1f2f', '#f0b429'); }
    if (r.name === 'Grand Hall') { const c = [[21.4, 14.9], [26.6, 14.9], [26.6, 19.1], [21.4, 19.1]]; c.forEach(([x, z], i) => { post(x, z); const n = c[(i + 1) % 4]; rope(x, z, n[0], n[1]); }); for (let i = 0; i < 5; i++) if (i !== 2) for (const z of [11.7, 22.3]) b.box(0.9, 1.5, 0.03, ['#e4572e', '#fff', '#1a936f', '#f0b429', '#219ebc'][i], 18 + i * 3, 3.75, z); }
    if (r.name === 'Bibliothèque') { rug(11.4, 27.7, 7, 7, '#1d4a37', '#e9c46a'); b.ball(0.32, '#219ebc', 15, 1.05, 33.1).ring(0.38, 0.02, '#f0b429', 15, 1.05, 33.1).cyl(0.05, 0.2, 0.7, '#8a5530', 15, 0.36, 33.1); }
    if (r.name === 'Café du musée') { for (let i = 0; i < 14; i++) b.ball(0.09, ['#ffd23f', '#ff8a5c', '#7fe0c3', '#fff'][i % 4], 33 + i * 1.06, 4.05 - Math.sin((i / 13) * Math.PI * 3) ** 2 * 0.25, cz); rug(38.4, 17, 3.2, 3.2, '#1f7a78', '#ffcf5c'); }
    if (r.name === 'Accueil et boutique') { for (let i = 0; i < 12; i++) b.box(0.32, 0.4, 0.02, ['#e4572e', '#ffd23f', '#1a936f', '#fff'][i % 4], 18 + i * 1.1, 4.1, cz + 1); }
    if (r.name === 'Salle des Masques') rug(cx, 5.8, 9.6, 6.6, '#0f4f4e', '#e9c46a');
  }
  /**
   * Cherche les salles visibles à travers les portes, depuis la caméra. Tout le reste n'est ni dessiné ni animé.
   */
  look(cam: THREE.PerspectiveCamera) {
    const d = cam.getWorldDirection(new THREE.Vector3()), yaw = Math.atan2(d.x, d.z), cp = Math.hypot(d.x, d.z), sp = Math.abs(d.y), tv = Math.tan((cam.fov * Math.PI) / 360), th = tv * cam.aspect, den = cp - tv * sp, half = den > 0.05 ? Math.atan2(th, den) + 0.06 : Math.PI, { x, z } = cam.position, M = this.map, seen = this.seen; seen.clear();
    const rel = (px: number, pz: number) => { const a = Math.atan2(px - x, pz - z) - yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
    const walk = (r: number, lo: number, hi: number, depth: number, path: number) => {
      seen.add(r); if (depth > 5) return; const R = M.rooms[r];
      M.doors.forEach((o, i) => {
        if (path & (1 << i)) return; const h = o.w / 2, on = o.vert ? (Math.abs(o.x - R.x0) < 0.01 || Math.abs(o.x - R.x1) < 0.01) && o.z > R.z0 && o.z < R.z1 : (Math.abs(o.z - R.z0) < 0.01 || Math.abs(o.z - R.z1) < 0.01) && o.x > R.x0 && o.x < R.x1; if (!on) return;
        const e = 0.25, nx = o.vert ? (Math.abs(o.x - R.x0) < 0.01 ? o.x - e : o.x + e) : o.x, nz = o.vert ? o.z : Math.abs(o.z - R.z0) < 0.01 ? o.z - e : o.z + e, next = M.rooms.findIndex((q) => nx > q.x0 && nx < q.x1 && nz > q.z0 && nz < q.z1); if (next < 0) return;
        const dx = Math.max(0, Math.abs(x - o.x) - (o.vert ? 0 : h)), dz = Math.max(0, Math.abs(z - o.z) - (o.vert ? h : 0)); if (dx * dx + dz * dz < 0.8) { walk(next, lo, hi, depth + 1, path | (1 << i)); return; }
        const a = rel(o.vert ? o.x : o.x - h, o.vert ? o.z - h : o.z), b = rel(o.vert ? o.x : o.x + h, o.vert ? o.z + h : o.z); if (Math.abs(a - b) > Math.PI) { if (half > 2) walk(next, lo, hi, depth + 1, path | (1 << i)); return; }
        const l = Math.max(lo, Math.min(a, b) - 0.02), t = Math.min(hi, Math.max(a, b) + 0.02); if (l < t) walk(next, l, t, depth + 1, path | (1 << i));
      });
    };
    const start = M.rooms.findIndex((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1); if (start < 0) M.rooms.forEach((_, i) => seen.add(i)); else walk(start, -half, half, 0, 0); this.rooms.forEach((g, i) => (g.visible = seen.has(i)));
  }
  /** Un point est-il dans une salle visible ? Marge pour les personnages dans une porte. */
  shows(x: number, z: number) { const m = 0.5; return this.map.rooms.some((r, i) => this.seen.has(i) && x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m); }
  blob(x: number, y: number, z: number) { if (!this.blobs || this.blobN >= 64) return; const s = 1 - Math.min(0.5, y * 0.5); this.blobs.setMatrixAt(this.blobN++, this.m4.makeScale(s, 1, s).setPosition(x, 0.03, z)); }
  dispose() { this.group.removeFromParent(); for (const o of this.own) o.removeFromParent(); this.key.removeFromParent(); this.sun.shadow.map?.dispose(); this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as any[]) { m.map?.dispose(); m.dispose(); } } }); }

  /** `f` : position du personnage suivi, pour concentrer les ombres autour de lui. */
  update(dt: number, f: THREE.Vector3, s: { dark: boolean; cell: boolean; alarm: boolean; dance: boolean; key?: [number, number] }, torchDir: THREE.Vector3 | null) {
    if (this.blobs) { this.blobs.count = this.blobN; this.blobs.instanceMatrix.needsUpdate = true; this.blobN = 0; (this.blobs.material as THREE.MeshBasicMaterial).opacity = 0.3 * (1 - this.dim); }
    this.dim += ((s.dark ? 1 : 0) - this.dim) * (1 - Math.exp(-dt * 7)); this.spin += dt; const l = 1 - this.dim * 0.86;
    this.hemi.intensity = this.base * l; this.artMat?.color.setScalar(1 - this.dim * 0.75); this.sun.intensity = 2 * (1 - this.dim); this.glow.color.setScalar(1 - this.dim * 0.8); (this.scene.background as THREE.Color).set(this.back).multiplyScalar(l); this.scene.fog!.color.copy(this.scene.background as THREE.Color);
    if (s.dance && !s.dark) this.hemi.color.setHSL((this.spin * 0.7) % 1, 0.75, 0.75); else this.hemi.color.set(s.dark ? '#7f9cff' : '#fff6e6');
    const g = this.reach, x = Math.round(f.x / g) * g, z = Math.round(f.z / g) * g; this.sun.target.position.set(x, 0, z); this.sun.position.set(x + 5, 22, z + 6);
    this.torch.intensity = torchDir ? this.dim * 60 : 0; if (torchDir) { this.torch.position.set(f.x, 1.35, f.z); this.torch.target.position.set(f.x + torchDir.x * 5, 1, f.z + torchDir.z * 5); }
    this.alarmLight.intensity = s.alarm ? 30 + Math.sin(this.spin * 14) * 28 : 0; const o = s.cell ? -1.9 : 0; this.cellDoor.rotation.y += (o - this.cellDoor.rotation.y) * (1 - Math.exp(-dt * 8));
    this.key.visible = !!s.key; if (s.key) { this.key.position.set(s.key[0], 1.05 + Math.sin(this.spin * 3) * 0.07, s.key[1]); this.key.rotation.y = this.spin * 2.2; }
  }
}
