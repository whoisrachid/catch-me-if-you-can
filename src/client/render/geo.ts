import * as THREE from 'three';
import { cheap } from './lod';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const col = new THREE.Color();
/** Assemble beaucoup de petites formes colorées en un seul maillage (un seul appel de dessin). */
export class Builder {
  parts: THREE.BufferGeometry[] = [];
  /** Vrai : toutes les formes sont construites avec moins de facettes. */
  static low = false;
  private m = new THREE.Matrix4(); stack: THREE.Matrix4[] = [];
  at(x: number, y: number, z: number, yaw = 0, s = 1) { this.m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(s, s, s)); return this; }
  add(g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, r: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1]) {
    if (Builder.low) g = cheap(g, 0.5); if (g.index) g = g.toNonIndexed(); else g = g.clone(); g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s))); g.applyMatrix4(this.m);
    const n = g.attributes.position.count, c = new Float32Array(n * 3); col.set(color); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.parts.push(g); return this;
  }
  box(w: number, h: number, d: number, color: string, x: number, y: number, z: number, r?: [number, number, number]) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, r); }
  cyl(r0: number, r1: number, h: number, color: string, x: number, y: number, z: number, r?: [number, number, number], seg = 16) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), color, x, y, z, r); }
  ball(r: number, color: string, x: number, y: number, z: number, s?: [number, number, number], rot?: [number, number, number]) { const small = r < 0.13, a = Builder.low ? (small ? 10 : r < 0.3 ? 13 : 18) : small ? 10 : 18, b = Builder.low ? (small ? 8 : 10) : small ? 7 : 13; return this.add(new THREE.SphereGeometry(r, a, b), color, x, y, z, rot, s); }
  ring(r: number, t: number, color: string, x: number, y: number, z: number, rot?: [number, number, number], arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, t, 8, 24, arc), color, x, y, z, rot); }
  mesh(mat: THREE.Material, shadow = true) { if (!this.parts.length) return new THREE.Group(); const m = new THREE.Mesh(mergeGeometries(this.parts), mat); m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
}
