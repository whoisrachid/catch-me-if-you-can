import type { Box } from '../collision';
import type { Anim } from '../types';
import type { Art, GameMap, Prop, Room, Spot } from './types';

export const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2; // directions du regard
export const T = 0.18, H = 4.6;
export type DoorSpec = [x: number, z: number, width: number, vertical: boolean];

/** Boîte à outils commune à toutes les maps : murs déduits des salles, objets, activités. */
export function kit(rooms: Room[], doorSpecs: DoorSpec[]) {
  const walls: Box[] = [], doors: GameMap['doors'] = doorSpecs.map(([x, z, w, vert]) => ({ x, z, w, vert }));
  for (const vert of [true, false]) {
    const lines = new Map<number, [number, number][]>();
    for (const r of rooms) for (const at of vert ? [r.x0, r.x1] : [r.z0, r.z1]) { if (!lines.has(at)) lines.set(at, []); lines.get(at)!.push(vert ? [r.z0, r.z1] : [r.x0, r.x1]); }
    for (const [at, seg] of lines) {
      seg.sort((a, b) => a[0] - b[0]); const join: [number, number][] = []; for (const [a, b] of seg) { const l = join[join.length - 1]; if (l && a <= l[1] + 0.001) l[1] = Math.max(l[1], b); else join.push([a, b]); }
      const gaps = doors.filter((d) => d.vert === vert && Math.abs((vert ? d.x : d.z) - at) < 0.01).map((d) => { const c = vert ? d.z : d.x; return [c - d.w / 2, c + d.w / 2]; }).sort((a, b) => a[0] - b[0]);
      for (const [a, b] of join) { let p = a; for (const [g0, g1] of [...gaps.filter((g) => g[0] >= a && g[1] <= b), [b, b]]) { if (g0 > p) walls.push(vert ? { x0: at - T, x1: at + T, z0: p, z1: g0, h: H } : { x0: p, x1: g0, z0: at - T, z1: at + T, h: H }); p = g1; } }
    }
  }
  const boxes: Box[] = [...walls], props: Prop[] = [], arts: Art[] = [], spots: Spot[] = [], roomAt = (x: number, z: number) => rooms.findIndex((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1); let artN = 0;
  const box = (x: number, z: number, w: number, d: number, h: number) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h });
  const prop = (type: string, x: number, z: number, w = 0, d = 0, h = 1, extra: Record<string, any> = {}) => { props.push({ type, x, z, w, d, h, ...extra }); if (w) box(x, z, w, d, h); };
  const deco = (type: string, x: number, z: number, extra: Record<string, any> = {}) => props.push({ type, x, z, ...extra });
  const spot = (kind: string, anim: Anim, x: number, z: number, yaw: number, verb: string, done: string, dur: [number, number], seat?: [number, number, number]) => spots.push({ id: spots.length, room: roomAt(x, z), kind, anim, x, z, yaw, verb, done, dur, seat });
  /** Une image au mur, avec deux places pour la regarder. */
  const art = (side: 'n' | 's' | 'e' | 'w', wallAt: number, along: number, w = 2, h = 1.6, y = 2.05, verb = 'Regarder la toile', done = 'Je regardais une toile', photo = 'Photographier la toile') => {
    const yaw = { n: S, s: N, w: E, e: W }[side], off = T + 0.05, dx = Math.sin(yaw), dz = Math.cos(yaw), ns = side === 'n' || side === 's', ax = ns ? along : wallAt + dx * off, az = ns ? wallAt + dz * off : along;
    arts.push({ x: ax, y, z: az, yaw, w, h, i: artN++ });
    for (const k of [-0.6, 0.6]) { const p = k > 0 && artN % 3 === 0; spot('toile', p ? 'photo' : 'look', ax + dx * 1.75 + dz * k, az + dz * 1.75 - dx * k, yaw + Math.PI, p ? photo : verb, done, [6, 15]); }
  };
  const look = (x: number, z: number, tx: number, tz: number, verb: string, done: string, anim: Anim = 'look', dur: [number, number] = [5, 12]) => spot('oeuvre', anim, x, z, Math.atan2(tx - x, tz - z), verb, done, dur);
  const bench = (x: number, z: number, yaw: number, done = 'Je me reposais sur un banc') => {
    const along = Math.abs(Math.sin(yaw)) > 0.5; prop('bench', x, z, along ? 0.6 : 2.2, along ? 2.2 : 0.6, 0.5, { yaw });
    for (const k of [-0.55, 0.55]) { const sx = x + (along ? 0 : k), sz = z + (along ? k : 0); spot('banc', 'sit', sx + Math.sin(yaw) * 0.8, sz + Math.cos(yaw) * 0.8, yaw, "S'asseoir", done, [8, 20], [sx, 0.36, sz]); }
  };
  const chat = (x: number, z: number, n = 3, r = 0.75, a0 = 0.4) => { for (let k = 0; k < n; k++) { const a = a0 + (k * Math.PI * 2) / n; spot('causerie', 'talk', x + Math.sin(a) * r, z + Math.cos(a) * r, a + Math.PI, 'Se joindre à la causerie', 'Je causais avec des gens', [8, 20]); } };
  const chair = (x: number, z: number, yaw: number, anim: Anim, verb: string, done: string, dur: [number, number], side: number, color?: string) => { props.push({ type: 'chair', x, z, yaw, color }); box(x, z, 0.5, 0.5, 0.9); spot(anim === 'eat' ? 'repas' : 'lecture', anim, x + Math.cos(yaw) * 0.75 * side, z - Math.sin(yaw) * 0.75 * side, yaw, verb, done, dur, [x, 0.36, z]); };
  const cafe = (x: number, z: number, done = 'Je mangeais au café', color?: string) => { prop('table', x, z, 1, 1, 0.8, { food: 1 }); chair(x - 0.95, z, E, 'eat', "S'asseoir et manger", done, [10, 22], 1, color); chair(x + 0.95, z, W, 'eat', "S'asseoir et manger", done, [10, 22], 1, color); };
  const desk = (x: number, z: number) => { prop('table', x, z, 2.4, 1, 0.8, { books: 1 }); for (const k of [-0.6, 0.6]) { chair(x + k, z - 0.95, S, 'sitread', "S'asseoir et lire", 'Je lisais à une table', [12, 26], k < 0 ? -1 : 1); chair(x + k, z + 0.95, N, 'sitread', "S'asseoir et lire", 'Je lisais à une table', [12, 26], k < 0 ? 1 : -1); } };
  const plant = (x: number, z: number) => prop('plant', x, z, 0.7, 0.7, 1.6);
  /** La cage, toujours contre le mur du fond (nord) d'une salle de service. */
  const cage = (cx: number): GameMap['prison'] => {
    const h = 3; boxes.push({ x0: cx - 3, x1: cx - 0.8, z0: 3.72, z1: 3.88, h, see: true }, { x0: cx + 0.8, x1: cx + 3, z0: 3.72, z1: 3.88, h, see: true }, { x0: cx - 3.08, x1: cx - 2.92, z0: 0, z1: 3.88, h, see: true }, { x0: cx + 2.92, x1: cx + 3.08, z0: 0, z1: 3.88, h, see: true });
    deco('cell', cx, 2); return { room: roomAt(cx, 2), cell: { x0: cx - 3, z0: 0.18, x1: cx + 3, z1: 3.8, h }, door: { x0: cx - 0.8, x1: cx + 0.8, z0: 3.72, z1: 3.88, h, see: true }, lock: { x: cx, z: 4.5, yaw: N }, inside: { x: cx, z: 1.9, yaw: S } };
  };
  return { walls, doors, boxes, props, arts, spots, prop, deco, spot, art, look, bench, chat, chair, cafe, desk, plant, cage, roomAt };
}
