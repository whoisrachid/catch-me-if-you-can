import type { Box } from './collision';

/** Recherche de chemin A* sur une grille, puis lissage en ligne droite. */
export class Nav {
  readonly s = 0.5; readonly w: number; readonly h: number; private blocked: Uint8Array;
  constructor(W: number, D: number, boxes: Box[]) {
    this.w = Math.round(W / this.s); this.h = Math.round(D / this.s); this.blocked = new Uint8Array(this.w * this.h);
    const r = 0.36;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const x = (i + 0.5) * this.s, z = (j + 0.5) * this.s;
      for (const b of boxes) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) { this.blocked[j * this.w + i] = 1; break; }
    }
  }
  private cell(x: number, z: number) {
    const ci = Math.max(0, Math.min(this.w - 1, Math.floor(x / this.s))), cj = Math.max(0, Math.min(this.h - 1, Math.floor(z / this.s)));
    let best = -1, bd = 1e9;
    for (let rad = 0; rad < 6 && best < 0; rad++)
      for (let j = cj - rad; j <= cj + rad; j++) for (let i = ci - rad; i <= ci + rad; i++) {
        if (i < 0 || j < 0 || i >= this.w || j >= this.h || this.blocked[j * this.w + i]) continue;
        const d = ((i + 0.5) * this.s - x) ** 2 + ((j + 0.5) * this.s - z) ** 2; if (d < bd) { bd = d; best = j * this.w + i; }
      }
    return best;
  }
  free(x: number, z: number) { const i = Math.floor(x / this.s), j = Math.floor(z / this.s); return i >= 0 && j >= 0 && i < this.w && j < this.h && !this.blocked[j * this.w + i]; }
  private clear(ax: number, az: number, bx: number, bz: number) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2);
    for (let k = 1; k < n; k++) if (!this.free(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n)) return false;
    return true;
  }
  path(ax: number, az: number, bx: number, bz: number): [number, number][] | null {
    const S = this.cell(ax, az), T = this.cell(bx, bz); if (S < 0 || T < 0) return null;
    const N = this.w * this.h, g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const tx = T % this.w, tz = (T / this.w) | 0;
    const heap: number[] = [], key: number[] = [];
    const push = (c: number, k: number) => { let i = heap.length; heap.push(c); key.push(k); while (i) { const p = (i - 1) >> 1; if (key[p] <= key[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [key[p], key[i]] = [key[i], key[p]]; i = p; } };
    const pop = () => { const c = heap[0], lc = heap.pop()!, lk = key.pop()!; if (heap.length) { heap[0] = lc; key[0] = lk; let i = 0; for (;;) { let m = i; const l = 2 * i + 1, r = l + 1; if (l < heap.length && key[l] < key[m]) m = l; if (r < heap.length && key[r] < key[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [key[m], key[i]] = [key[i], key[m]]; i = m; } } return c; };
    g[S] = 0; push(S, 0);
    while (heap.length) {
      const c = pop(); if (done[c]) continue; done[c] = 1; if (c === T) break;
      const ci = c % this.w, cj = (c / this.w) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
        const n = j * this.w + i; if (this.blocked[n] || done[n]) continue;
        if (di && dj && (this.blocked[cj * this.w + i] || this.blocked[j * this.w + ci])) continue;
        const ng = g[c] + (di && dj ? 1.414 : 1); if (ng < g[n]) { g[n] = ng; from[n] = c; push(n, ng + Math.hypot(i - tx, j - tz)); }
      }
    }
    if (S !== T && from[T] < 0) return null;
    const pts: [number, number][] = [[bx, bz]];
    for (let c = from[T]; c >= 0 && c !== S; c = from[c]) pts.push([((c % this.w) + 0.5) * this.s, (((c / this.w) | 0) + 0.5) * this.s]);
    pts.reverse();
    const out: [number, number][] = []; let cx = ax, cz = az, i = 0;
    while (i < pts.length) { let j = pts.length - 1; while (j > i && !this.clear(cx, cz, pts[j][0], pts[j][1])) j--; out.push(pts[j]); [cx, cz] = pts[j]; i = j + 1; }
    return out;
  }
}
