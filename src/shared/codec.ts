import { STRIDE, type Input, type Me, type Snap } from './types';

/**
 * Format réseau compact. On n'envoie que ce qui a changé depuis le message précédent :
 * un visiteur assis ne coûte rien. Le canal est fiable et ordonné, rien ne peut se perdre.
 */
export type Wire = [tick: number, full: 0 | 1, chars: Uint8Array, hud: object | 0, me: object | 0, body: Uint8Array | 0];
const REC = 11;
type Hud = Omit<Snap, 'e' | 'me' | 't'>;

/** Différence de premier niveau entre deux objets ; null signale un champ disparu. */
function diff(prev: Map<string, string>, next: Record<string, any>): object | 0 {
  const out: Record<string, any> = {}; let any = false;
  for (const k in next) { const v = next[k]; if (v === undefined) continue; const j = JSON.stringify(v); if (prev.get(k) !== j) { prev.set(k, j); out[k] = v; any = true; } }
  for (const k of [...prev.keys()]) if (next[k] === undefined) { prev.delete(k); out[k] = null; any = true; }
  return any ? out : 0;
}

/** Côté serveur : les personnages, communs à tout le salon. */
export class CharEncoder {
  private last = new Map<number, string>(); full = new Uint8Array(0); delta = new Uint8Array(0);
  encode(e: number[]) {
    const n = e.length / STRIDE, all = new Uint8Array(n * REC), ch: number[] = [];
    for (let i = 0; i < n; i++) {
      const o = i * STRIDE, p = i * REC, x = Math.round(e[o + 2] * 100), z = Math.round(e[o + 4] * 100), y = Math.round(Math.max(0, e[o + 3]) * 100);
      all[p] = e[o]; all[p + 1] = e[o + 1]; all[p + 2] = x & 255; all[p + 3] = x >> 8; all[p + 4] = z & 255; all[p + 5] = z >> 8; all[p + 6] = y & 255; all[p + 10] = y >> 8; all[p + 7] = Math.round((e[o + 5] / (Math.PI * 2)) * 256) & 255; all[p + 8] = e[o + 6]; all[p + 9] = e[o + 7];
      const s = String.fromCharCode(...all.subarray(p, p + REC)); if (this.last.get(e[o]) !== s) { this.last.set(e[o], s); ch.push(i); }
    }
    this.full = all; this.delta = new Uint8Array(ch.length * REC); ch.forEach((i, k) => this.delta.set(all.subarray(i * REC, i * REC + REC), k * REC));
  }
}
/** Côté serveur : ce qui est propre à un joueur. */
export class ClientEncoder {
  private hud = new Map<string, string>(); private me = new Map<string, string>(); private b = ''; private fresh = true;
  encode(tick: number, c: CharEncoder, s: Omit<Snap, 'me'>, m: Me | null): Wire {
    const { e: _e, t: _t, ...h } = s, full = this.fresh; this.fresh = false; void _e; void _t;
    const hud = diff(this.hud, { ...h, left: Math.ceil(h.left) } satisfies Hud); let me: object | 0 = 0, body: Uint8Array | 0 = 0;
    if (m) { const { x, y, z, vy, yaw, seq, vx, vz, stun, ...r } = m, roof = vx !== undefined; me = diff(this.me, { ...r, cool: Math.ceil(r.cool), stun: roof ? undefined : Math.ceil(stun ?? 0), camp: Math.round(r.camp * 10) / 10, useAt: r.useAt?.map((v) => Math.round(v * 10) / 10), prog: r.prog && { ...r.prog, p: Math.round(r.prog.p * 30) / 30 }, q: r.q && { ...r.q, left: Math.round(r.q.left * 5) / 5 } }); const f = new Float32Array(roof ? [x, y, z, vy, yaw, vx, vz!, stun!] : [x, y, z, vy, yaw]), d = new DataView(new ArrayBuffer(f.length * 4 + 4)); f.forEach((v, i) => d.setFloat32(i * 4, v, true)); d.setUint32(f.length * 4, seq, true); body = new Uint8Array(d.buffer); const k = String.fromCharCode(...body); if (k === this.b) body = 0; else this.b = k; }
    return [tick, full ? 1 : 0, full ? c.full : c.delta, hud, me, body];
  }
}
/** Côté client : reconstitue un instantané complet. */
export class Decoder {
  private chars = new Map<number, number[]>(); private hud: Record<string, any> = {}; private me: Record<string, any> | null = null; private body: Record<string, number> = {};
  decode([t, full, ch, hud, me, body]: Wire): Snap {
    if (full) { this.chars.clear(); this.hud = {}; this.me = null; }
    for (let p = 0; p + REC <= ch.length; p += REC) this.chars.set(ch[p], [ch[p], ch[p + 1], (ch[p + 2] | (ch[p + 3] << 8)) / 100, (ch[p + 6] | (ch[p + 10] << 8)) / 100, (ch[p + 4] | (ch[p + 5] << 8)) / 100, (ch[p + 7] / 256) * Math.PI * 2, ch[p + 8], ch[p + 9]]);
    const merge = (o: Record<string, any>, d: object) => { const r = { ...o }; for (const [k, v] of Object.entries(d)) if (v === null) delete r[k]; else r[k] = v; return r; };
    if (hud) this.hud = merge(this.hud, hud); if (me) this.me = merge(this.me ?? {}, me);
    if (body) { const d = new DataView(body.buffer, body.byteOffset, body.byteLength), f = (i: number) => d.getFloat32(i * 4, true); this.body = { x: f(0), y: f(1), z: f(2), vy: f(3), yaw: f(4), seq: d.getUint32(body.byteLength - 4, true) }; if (body.byteLength > 24) Object.assign(this.body, { vx: f(5), vz: f(6), stun: f(7) }); }
    const e: number[] = []; for (const c of this.chars.values()) for (const v of c) e.push(v);
    return { ...(this.hud as Hud), t, e, me: this.me ? ({ ...this.me, ...this.body } as unknown as Me) : null };
  }
}

/** Direction sur un octet : le client prédit avec la même valeur arrondie que celle reçue par le serveur. */
export const quantize = (mx: number, mz: number): [number, number] => { if (Math.hypot(mx, mz) < 0.05) return [0, 0]; const a = ((Math.round((Math.atan2(mx, mz) / (Math.PI * 2)) * 256) & 255) / 256) * Math.PI * 2; return [Math.sin(a), Math.cos(a)]; };
/** 2 octets par pas de jeu, contre une trentaine auparavant. Les numéros de séquence se suivent. */
export function packInputs(l: Input[]): Uint8Array { const b = new Uint8Array(4 + l.length * 2); new DataView(b.buffer).setUint32(0, l[0].seq, true); l.forEach((i, k) => { const go = Math.hypot(i.mx, i.mz) > 0.05; b[4 + k * 2] = go ? Math.round((Math.atan2(i.mx, i.mz) / (Math.PI * 2)) * 256) & 255 : 0; b[5 + k * 2] = (go ? 1 : 0) | (i.run ? 2 : 0) | (i.jump ? 4 : 0); }); return b; }
export function unpackInputs(b: unknown): Input[] { if (!(b instanceof Uint8Array) || b.length < 6 || b.length > 28 || b.length % 2) return []; const s = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(0, true), out: Input[] = []; for (let k = 4; k < b.length; k += 2) { const a = (b[k] / 256) * Math.PI * 2, f = b[k + 1], go = f & 1; out.push({ seq: s + (k - 4) / 2, mx: go ? Math.sin(a) : 0, mz: go ? Math.cos(a) : 0, run: !!(f & 2), jump: !!(f & 4) }); } return out; }
