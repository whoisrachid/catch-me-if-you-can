/** Règles et équilibre de Boro d'enjaillement, sur beaucoup de parties entre bots. */
import assert from 'node:assert/strict';
import { DT } from '../src/shared/config';
import { CharEncoder, ClientEncoder, Decoder, quantize } from '../src/shared/codec';
import { BoroSim } from '../src/shared/boro/sim';
import { B, ROOF, makeRoad, stepRoof } from '../src/shared/boro/road';
import { Rng } from '../src/shared/rng';
import type { Seat } from '../src/shared/sim/sim';
import type { Body, Input } from '../src/shared/types';
const seats = (n: number, human = 0): Seat[] => Array.from({ length: n }, (_, i) => ({ key: 'k' + i, name: 'J' + i, bot: i >= human, look: i }));
const N = Number(process.env.N ?? 150);
for (const n of [2, 4, 8, 12, 16]) {
  const len: number[] = [], first: number[] = []; let term = 0, pushed = 0, falls = 0, bestSkill = 0;
  for (let k = 0; k < N; k++) { const s = new BoroSim(seats(n), k * 7919 + n); while (!s.result && s.tickN < 6000) s.tick(); assert(s.result?.mini, 'la partie se termine toujours'); assert.equal(s.result.mini.order.length, n); assert.equal(new Set(s.result.mini.order.map((o) => o.id)).size, n); len.push(s.t - B.wait); if (s.t >= B.wait + B.time) term++; const o = s.riders.filter((c) => c.out).map((c) => c.out - B.wait); if (o.length) first.push(Math.min(...o)); falls += o.length; pushed += s.riders.filter((c) => c.out && c.by && c.out - c.by.t < 2.5).length; const w = s.riders.find((c) => c.id === s.result!.mini!.winner)!; bestSkill += w.ai.skill; }
  const m = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1].toFixed(0); console.log(`${n} joueurs : durée médiane ${m(len)} s, première chute ${m(first)} s, terminus ${((term / N) * 100).toFixed(0)} %, chutes sur poussée ${((pushed / falls) * 100).toFixed(0)} %, adresse du gagnant ${(bestSkill / N).toFixed(2)}`);
}
/** Un joueur qui ne touche à rien doit tomber vite ; un joueur qui suit les consignes doit tenir. */
const lone = (f: (b: Body, t: number, evs: ReturnType<typeof makeRoad>) => [number, number, boolean]) => { const r: number[] = []; for (let k = 0; k < 200; k++) { const evs = makeRoad(new Rng(k)), b: Body = { x: ROOF.x, y: 0, z: ROOF.z, vy: 0, yaw: 0, vx: 0, vz: 0, stun: 0 }; let t = 0; while (t < B.wait + B.time) { t += DT; const [x, z, j] = f(b, t, evs); stepRoof(b, x, z, j, false, t, evs); if (b.y < -0.5 || (b.y <= 0 && (Math.abs(b.x - ROOF.x) > ROOF.w + 0.1 || Math.abs(b.z - ROOF.z) > ROOF.l + 0.1))) break; } r.push(t - B.wait); } return r.sort((a, b) => a - b); };
const idle = lone(() => [0, 0, false]), good = lone((b, t, evs) => { let x = Math.abs(b.x - ROOF.x) > 0.3 ? -Math.sign(b.x - ROOF.x) : 0, z = Math.abs(b.z - ROOF.z) > 0.5 ? -Math.sign(b.z - ROOF.z) : 0, j = false; for (const [, k, t0, d, dir] of evs) { const q = t - t0; if (k === 'virage' && q > -0.2 && q < d) { x = dir * (b.x - ROOF.x) > -1.3 ? -dir : 0; } if (k === 'branche' && q > -1.2 && q < 0.4) x = dir * (b.x - ROOF.x) > -0.8 ? -dir : 0; if (k === 'bosse' && q > -0.2 && q < 0) j = true; } return [x, z, j]; });
console.log(`seul, sans rien faire : tombe à ${idle[100].toFixed(0)} s (médiane) ; en jouant bien : ${good[100].toFixed(0)} s, au bout ${((good.filter((g) => g > B.time - 0.1).length / 200) * 100).toFixed(0)} %`);
assert(idle[100] < 40 && good[100] > 60);
{ // la prédiction du joueur et le serveur tombent d'accord, à travers le format réseau
  const s = new BoroSim(seats(1, 1).concat(seats(3).slice(1)), 5), ce = new CharEncoder(), en = new ClientEncoder(), de = new Decoder(); let seq = 0, worst = 0; s.setBot('k0', false); const loc: Body = { ...s.byKey.get('k0')!.b }; for (const c of s.riders) if (c.key !== 'k0') { c.b.x = -500; c.out = 1; }
  s.riders.forEach((c) => { if (c.key !== 'k0') c.out = 0; }); for (let k = 0; k < 500 && !s.byKey.get('k0')!.hang; k++) { const [mx, mz] = quantize(Math.sin(k / 9), Math.cos(k / 13)), i: Input = { seq: ++seq, mx, mz, run: false, jump: k % 40 === 0 }; s.riders.forEach((c) => { if (c.key !== 'k0') { c.b.x = ROOF.x; c.b.z = ROOF.z + 500; c.hang = 1e9; } }); s.input('k0', [i]); s.tick(); stepRoof(loc, mx, mz, i.jump, false, s.t, s.road); const p = s.publicSnap(); ce.encode(p.e); const g = de.decode(en.encode(p.t, ce, p, s.me('k0'))); if (s.byKey.get('k0')!.hang) break; worst = Math.max(worst, Math.hypot(g.me!.x - loc.x, g.me!.z - loc.z), Math.abs((g.me!.vx ?? 9) - loc.vx!)); }
  assert(worst < 0.001, 'écart ' + worst); console.log('✓ prédiction identique au serveur');
}
{ // on peut remonter une fois, pas deux
  const s = new BoroSim(seats(3, 1), 9), c = s.byKey.get('k0')!; c.b.x = ROOF.x + ROOF.w + 0.5; s.tick(); assert(c.hang > 0); for (let k = 0; k < 4; k++) s.act('k0', { a: 'use' }); assert.equal(c.hang, 0); assert(!c.out); c.b.x = ROOF.x + ROOF.w + 0.5; s.tick(); assert(c.out > 0); assert(s.me('k0')!.boro!.rank === 3); console.log('✓ une seule remontée par manche');
}
