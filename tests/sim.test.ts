/** Vérifie les règles en faisant jouer des parties complètes par l'ordinateur. */
import assert from 'node:assert/strict';
import { CFG, DT } from '../src/shared/config';
import { MAPS } from '../src/shared/maps';
import { Nav } from '../src/shared/nav';
import { Sim, type Seat } from '../src/shared/sim/sim';

const map = MAPS.musee;
// 1. Sur chaque map, tout est accessible, dans une salle, et rien n'est coincé dans un meuble.
for (const m of Object.values(MAPS)) {
  const nav = new Nav(m.W, m.D, m.boxes), c = m.copSpawn;
  for (const p of [...m.spots, ...m.keys, m.fuse, m.alarm, ...m.racks, m.prison.lock, ...m.tour, ...m.events.flatMap((e) => ('x' in e ? [e] : []))]) {
    assert(nav.path(c.x, c.z, p.x, p.z), `${m.id} : inaccessible ${JSON.stringify(p)}`); assert(m.rooms.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1), `${m.id} : hors salle ${JSON.stringify(p)}`);
    assert(!m.boxes.some((b) => p.x > b.x0 - 0.15 && p.x < b.x1 + 0.15 && p.z > b.z0 - 0.15 && p.z < b.z1 + 0.15), `${m.id} : dans un meuble ${JSON.stringify(p)}`);
  }
  console.log(`✓ ${m.name} : ${m.spots.length} activités accessibles, ${m.rooms.length} salles`);
}

const seats = (n: number): Seat[] => Array.from({ length: n }, (_, i) => ({ key: 'b' + i, name: 'Bot ' + i, bot: true, look: (i * 5) % 48 }));
const play = (n: number, seed: number, m = map) => { const s = new Sim(m, seats(n), seed); while (!s.result && s.now < 400) { s.tick(DT); s.clearOut(); } return s; };

// 2. Des parties complètes se terminent toujours, et les deux équipes peuvent gagner.
for (const m of Object.values(MAPS)) for (const n of m === map ? [2, 3, 4, 5, 6, 8, 10, 12, 16] : [4, 8, 16]) {
  let pol = 0, arr = 0, esc = 0, err = 0, dur = 0; const G = 40, t0 = performance.now(); let ticks = 0;
  for (let g = 0; g < G; g++) { const s = play(n, g * 77 + n, m); assert(s.result, 'partie sans fin'); if (s.result.winner === 'police') pol++; arr += s.result.arrests; esc += s.escapes; err += s.errors; dur += s.now; ticks += s.tickN; }
  assert(pol / G >= 0.22 && pol / G <= 0.72, `${m.name} : déséquilibre à ${n} joueurs : police ${pol}/${G}`);
  console.log(`✓ ${m.name}, ${n} joueurs : police gagne ${pol}/${G}, arrestations ${(arr / G).toFixed(1)}, évadés ${(esc / G).toFixed(1)}, bavures ${(err / G).toFixed(1)}, durée ${(dur / G).toFixed(0)} s, ${((performance.now() - t0) / ticks).toFixed(3)} ms par pas`);
}

// Chacun son tour dans la police.
{ const t = new Map<string, number>(); for (let g = 0; g < 8; g++) { const s = new Sim(map, seats(8).map((x) => ({ ...x, turns: t.get(x.key) ?? 0 })), g); for (const c of s.cops) t.set(c.p!.key, (t.get(c.p!.key) ?? 0) + 1); } assert.deepEqual([...t.values()], Array(8).fill(2)); console.log('✓ en 8 manches à 8, chacun est policier exactement 2 fois'); }

// 3. Joueurs humains : arrestation, prison, impossibilité de se libérer seul, évasion par un complice.
{
  const hs: Seat[] = [{ key: 'cop', name: 'Flic', bot: false, look: 0, role: 'police' }, { key: 'a', name: 'Awa', bot: false, look: 4, role: 'faux' }, { key: 'b', name: 'Ben', bot: false, look: 8, role: 'faux' }];
  const s = new Sim(map, hs, 5), run = (t: number) => { for (let i = 0; i < t / DT; i++) s.tick(DT); };
  const C = s.byKey.get('cop')!, A = s.byKey.get('a')!, B = s.byKey.get('b')!; let seq = 0;
  const at = (c: typeof C, x: number, z: number) => { s.leave(c); c.b.x = x; c.b.z = z; };
  assert.equal(s.me('cop')!.mates.length, 0); assert.equal(s.me('a')!.mates.length, 1); assert(!JSON.stringify(s.publicSnap()).includes('Awa'), 'un nom de faux PNJ a fuité');
  at(C, 40, 28); s.input('cop', [{ seq: ++seq, mx: 1, mz: 0, run: true, jump: false }]); const x0 = C.b.x; run(0.1); assert.equal(C.b.x, x0, 'le policier doit attendre'); console.log('✓ policiers bloqués pendant la mise en place');
  run(CFG.mixTime + 0.2); assert.equal(s.phase, 'play');
  // triche : un flot d'entrées ne fait pas avancer plus vite que le jeu
  at(C, 20, 21.5); for (let k = 0; k < 40; k++) s.input('cop', Array.from({ length: 12 }, () => ({ seq: ++seq, mx: 1, mz: 0, run: true, jump: false }))); const x1 = C.b.x; run(1); assert(C.b.x - x1 < CFG.copRun * 1.6, 'triche de vitesse'); console.log(`✓ triche de vitesse contenue (${(C.b.x - x1).toFixed(1)} m en 1 s)`);
  C.p!.queue = []; at(A, 24, 21.8); at(C, 24, 20.6); C.b.yaw = 0; for (const o of s.chars) if (o !== A && o !== C && o !== B && s.dist(o, C) < 5) at(o, 3, 21.5);
  s.act('cop', { a: 'use' }); assert.equal(s.checks.length, 1); assert(s.me('a')!.q); s.act('a', { a: 'answer', i: s.checks[0].right }); run(1.6); assert.equal(s.checks.length, 0); console.log('✓ contrôle et réponse');
  at(C, 24, 20.6); at(A, 24, 21.8); C.b.yaw = 0; for (const o of s.chars) if (o !== A && o !== C && o !== B && s.dist(o, C) < 5) at(o, 3, 21.5);
  s.act('cop', { a: 'alt' }); run(2.2); assert(A.p!.prisoner); console.log('✓ arrestation et prison');
  s.act('a', { a: 'use' }); for (let k = 0; k < 200; k++) { s.input('a', [{ seq: ++seq, mx: 0, mz: 1, run: true, jump: true }]); s.tick(DT); } assert(A.p!.prisoner && A.b.z < 3.9); console.log('✓ le prisonnier ne peut pas sortir seul');
  at(C, 3, 30); at(B, map.prison.lock.x, map.prison.lock.z); s.act('b', { a: 'use' }); assert(B.p!.job); run(CFG.pickTime + 0.3); assert(s.now < s.cellUntil); A.b.x = 40; for (let k = 0; k < 90; k++) { s.input('a', [{ seq: ++seq, mx: 0, mz: 1, run: true, jump: false }]); s.tick(DT); } assert(!A.p!.prisoner); assert.equal(B.p!.rescues, 1); console.log('✓ évasion par un complice');
  s.setBot('b', true); run(3); s.setBot('b', false); assert(!B.p!.bot); console.log('✓ relais par un bot puis retour du joueur');
}
