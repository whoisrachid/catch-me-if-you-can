import { packInputs } from '../src/shared/codec';
import { quaiX, quaiZ } from '../src/shared/gare/gare';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), seqs = new WeakMap<object, number>();
/** Marche pour de vrai jusqu'au cercle d'un jeu, comme un joueur. */
export async function vers(c: { room: any; snap?: any }, jeu: string | null, max = 9000) {
  for (const t0 = Date.now(); Date.now() - t0 < max; await wait(66)) {
    const s = c.snap, m = s?.me; if (!s?.gare || !m?.gare) continue; const i = jeu ? s.gare.quais.indexOf(jeu) : -1, [x, z] = jeu ? [quaiX(i), quaiZ] : [60, 56], dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz); if (jeu ? m.gare.quai === i && d < 0.9 : m.gare.quai < 0) { const q = (seqs.get(c.room) ?? 0) + 1; seqs.set(c.room, q); c.room.send('in', packInputs([{ seq: q, mx: 0, mz: 0, run: false, jump: false }])); return true; }
    const q = seqs.get(c.room) ?? 0; seqs.set(c.room, q + 2); c.room.send('in', packInputs([{ seq: q + 1, mx: dx / d, mz: dz / d, run: false, jump: false }, { seq: q + 2, mx: dx / d, mz: dz / d, run: false, jump: false }]));
  } return false;
}
