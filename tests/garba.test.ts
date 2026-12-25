/** Règles et équilibre du Dernier garba, sur beaucoup de parties entre bots. */
import assert from 'node:assert/strict';
import { CharEncoder, ClientEncoder, Decoder, quantize } from '../src/shared/codec';
import { GarbaSim } from '../src/shared/garba/sim';
import { G, OIL, SOLIDS, YARD, stepYard } from '../src/shared/garba/yard';
import type { Seat } from '../src/shared/sim/sim';
import type { Body } from '../src/shared/types';
const seats = (n: number, human = 0): Seat[] => Array.from({ length: n }, (_, i) => ({ key: 'k' + i, name: 'J' + i, bot: i >= human, look: i })), N = Number(process.env.N ?? 120);
for (const n of [2, 4, 8, 12, 16]) {
  let len = 0, empty = 0, win = 0, second = 0, skill = 0, hands = 0, slips = 0, share = 0, fed = 0, turn = 0;
  for (let k = 0; k < N; k++) { const s = new GarbaSim(seats(n), k * 7919 + n); let was = 0, lead10 = 0; while (!s.result && s.tickN < 5000) { s.tick(); if (s.plate.by && s.plate.by !== was) hands++; was = s.plate.by || was; for (const { ev } of (s as any).out) { if (ev.t === 'sfx' && ev.s === 'glisse') slips++; if (ev.t === 'news' && ev.text.includes('partager')) share++; } s.clearOut(); if (s.left <= G.double && !lead10) lead10 = s.publicSnap().garba!.top[0][0]; for (const c of s.eaters) assert(Math.abs(c.b.x - YARD.x) < YARD.w + 0.1 && Math.abs(c.b.z - YARD.z) < YARD.d + 0.1, 'sorti de la cour'); }
    assert(s.result?.mini); assert.equal(new Set(s.result.mini.order.map((o) => o.id)).size, n); const top = s.publicSnap().garba!.top; len += s.t - G.wait; if (s.left <= 0) empty++; win += top[0][1]; second += top[1][1]; fed += top.filter((x) => x[1] > 0).length; skill += s.eaters[top[0][0] - 1].ai.skill; if (lead10 && lead10 !== top[0][0]) turn++; }
  const f = (x: number, d = 0) => (x / N).toFixed(d); console.log(`${n} joueurs : ${f(len)} s, plat vidé ${((empty / N) * 100).toFixed(0)} %, gagnant ${f(win)} contre ${f(second)}, ${f(fed, 1)} ont mangé, ${f(hands)} changements de mains, ${f(slips, 1)} glissades, ${f(share, 1)} « partager », retournement final ${((turn / N) * 100).toFixed(0)} %, adresse du gagnant ${f(skill, 2)}`);
}
{ const s = new GarbaSim(seats(1, 1).concat(seats(2).slice(1)), 3), o = s.byKey.get('k1')!, ce = new CharEncoder(), en = new ClientEncoder(), de = new Decoder(), c = s.byKey.get('k0')!, loc: Body = { ...c.b }; let seq = 0, w = 0;
  s.setBot('k1', false); o.b.x = YARD.x + 9.6; o.b.z = YARD.z + 7; s.plate.t0 = 1e6; for (let k = 0; k < 100; k++) { const [mx, mz] = quantize(Math.sin(k / 11), Math.cos(k / 17)), jump = k % 35 === 0; s.input('k0', [{ seq: ++seq, mx, mz, run: false, jump }]); s.tick(); stepYard(loc, mx, mz, jump, false, 0, 0, s.t); const p = s.publicSnap(); ce.encode(p.e); const g = de.decode(en.encode(p.t, ce, p, s.me('k0'))); w = Math.max(w, Math.hypot(g.me!.x - loc.x, g.me!.z - loc.z)); assert.deepEqual(g.garba, JSON.parse(JSON.stringify(p.garba))); } assert(w < 0.001, 'écart ' + w); console.log('✓ prédiction identique au serveur');
}
{ // manger à l'arrêt, être volé, protection, lancer
  const s = new GarbaSim(seats(2, 2), 5), a = s.byKey.get('k0')!, b = s.byKey.get('k1')!; while (s.t < G.wait + 0.1) s.tick(); Object.assign(a.b, { x: YARD.x, z: YARD.z, yaw: 0, stun: 0 }); Object.assign(b.b, { x: YARD.x + 6, z: YARD.z, stun: 0 }); while (!s.plate.by) s.tick(); assert.equal(s.plate.by, a.id);
  s.act('k0', { a: 'use' }); for (let k = 0; k < 45; k++) s.tick(); assert(a.score >= 2); const n = a.score; s.input('k0', [{ seq: 1, mx: 1, mz: 0, run: false, jump: false }]); s.tick(); assert(!a.eat, 'bouger arrête de manger');
  Object.assign(b.b, { x: a.b.x, z: a.b.z - 1, yaw: 0 }); s.act('k1', { a: 'alt' }); assert.equal(s.plate.by, b.id); assert(a.b.stun > s.t); a.b.stun = 0; a.cd = 0; a.b.yaw = Math.PI; s.act('k0', { a: 'alt' }); assert.equal(s.plate.by, b.id, 'protégé juste après'); b.cd = 0; s.act('k1', { a: 'alt' }); assert.equal(s.plate.by, 0); assert.equal(a.score, n); console.log('✓ manger, se faire voler, protection, lancer');
  a.b.x = OIL.x; a.b.z = OIL.z; a.b.vx = 4; a.b.stun = 0; a.b.y = 0; s.tick(); assert(a.b.stun > s.t); console.log('✓ l’huile fait glisser');
}
assert(SOLIDS.length === 9);
