/** Lance le vrai serveur et y connecte 16 vrais clients réseau. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { Client } from '@colyseus/sdk';
import type { Lobby } from '../src/shared/protocol';
import { Decoder, packInputs, type Wire } from '../src/shared/codec';
import { VOICE_BYTES, VOICE_SAMPLES, VoiceEncoder, decodeVoice } from '../src/shared/voice';
import type { Snap } from '../src/shared/types';
const PORT = 2599, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const srv = spawn('npx', ['tsx', 'src/server/index.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'], detached: true });
const kill = () => { try { process.kill(-srv.pid!); } catch { /* déjà arrêté */ } }; process.on('exit', kill);
await new Promise<void>((r) => srv.stdout.on('data', (d) => { if (String(d).includes('prêt')) r(); }));
type C = { room: any; lobby?: Lobby; snap?: Snap; snaps: number; bytes: number; notes: string[]; voice: [number, Uint8Array][] };
const wire = (room: any): C => { const c: C = { room, snaps: 0, bytes: 0, notes: [], voice: [] }; room.onMessage('v', (m: [number, Uint8Array]) => c.voice.push(m)); room.onMessage('lobby', (m: Lobby) => (c.lobby = m)); const dec = new Decoder(); room.onMessage('s', (m: Wire) => { c.bytes += m[2].length; c.snap = dec.decode(m); c.snaps++; }); room.onMessage('ev', () => {}); room.onMessage('chat', () => {}); room.onMessage('result', () => {}); room.onMessage('note', (m: string) => c.notes.push(m)); return c; };
const cli = () => new Client(`http://localhost:${PORT}`);
try {
  const host = wire(await cli().create('woyo', { name: 'Sarah', look: 4, isPrivate: true })); await wait(200);
  assert.match(host.lobby!.code, /^[A-Z]{5}$/); console.log('✓ salon privé créé, code', host.lobby!.code);
  assert.deepEqual(await (await fetch(`http://localhost:${PORT}/api/rooms`)).json(), []); console.log('✓ salon privé absent de la liste publique');
  const all = [host]; for (let i = 1; i < 16; i++) all.push(wire(await cli().joinById(host.lobby!.code, { name: 'Joueur' + i, look: i })));
  await wait(200); assert.equal(host.lobby!.players.length, 16); await assert.rejects(cli().joinById(host.lobby!.code, { name: 'De trop' })); console.log('✓ 16 joueurs dans le salon, le 17e est refusé');
  host.room.send('start'); await wait(200); assert.match(host.notes[0], /On attend/); all[3].room.send('start'); for (const c of all.slice(1)) c.room.send('ready', true); await wait(200); assert.equal(host.lobby!.state, 'lobby');
  host.room.send('start'); await wait(3800); assert.equal(host.lobby!.state, 'game'); assert(all.every((c) => c.snap?.me)); const cops = all.filter((c) => c.snap!.me!.role === 'police'); assert.equal(cops.length, 4); console.log('✓ prêt, décompte, équipes : 4 policiers et 12 faux PNJ');
  for (const c of cops) { assert.equal(c.snap!.me!.mates.length, 0); assert.equal(c.snap!.me!.keyAt, undefined); } console.log('✓ les policiers ne reçoivent aucune information sur les faux PNJ');
  let seq = 0; const t0 = Date.now(), n0 = all.map((c) => c.snaps); while (Date.now() - t0 < 6000) { for (const c of all) c.room.send('in', packInputs([{ seq: ++seq, mx: Math.sin(seq), mz: 1, run: false, jump: false }, { seq: ++seq, mx: 1, mz: 0, run: false, jump: false }])); await wait(66); }
  const rate = all.map((c, i) => (c.snaps - n0[i]) / 6); console.log(`✓ 16 joueurs actifs : ${Math.min(...rate).toFixed(1)} à ${Math.max(...rate).toFixed(1)} instantanés par seconde`); assert(Math.min(...rate) > 12);
  for (const bad of [null, 'x', 42, { a: 'emote', i: 1e9 }, { a: '__proto__' }]) all[1].room.send('act', bad); all[1].room.send('in', [null, { seq: NaN }]); all[1].room.send('in', new Uint8Array(3)); all[1].room.send('in', new Uint8Array(900)); all[1].room.send('nimporte', {}); await wait(300); assert(all[1].room.connection.isOpen !== false); console.log('✓ messages invalides ignorés');
  for (const c of all) { const m = c.snap!.me!, i = c.snap!.e.findIndex((v, k) => k % 8 === 0 && v === m.id); assert(Math.abs(c.snap!.e[i + 2] - m.x) < 0.02 && c.snap!.e.length === (28 + 16) * 8, 'instantané mal reconstitué'); } console.log('✓ format compact : chaque client reconstitue les 44 personnages');
  // voix : qualité du codage, puis séparation des équipes
  { const x = Float32Array.from({ length: VOICE_SAMPLES }, (_, i) => 0.4 * Math.sin(i * 0.12) + 0.2 * Math.sin(i * 0.31)), en = new VoiceEncoder(); en.encode(x); const b = en.encode(x), y = decodeVoice(b); let s = 0, e = 0; x.forEach((v, i) => { s += v * v; e += (v - y[i]) ** 2; }); const db = 10 * Math.log10(s / e); assert.equal(b.length, VOICE_BYTES); assert(db > 18, `voix trop dégradée : ${db}`); console.log(`✓ voix compressée 4 fois, ${db.toFixed(0)} dB de fidélité`); }
  { const faux = all.filter((c) => !cops.includes(c)), pk = () => new Uint8Array(VOICE_BYTES), clear = () => all.forEach((c) => { c.voice = []; });
    faux[0].room.send('v', pk()); await wait(200); assert(all.every((c) => !c.voice.length)); for (const c of all) c.room.send('vl', true); await wait(150);
    faux[0].room.send('v', pk()); await wait(250); assert(faux.slice(1).every((c) => c.voice.length === 1 && c.voice[0][0] === faux[0].snap!.me!.id)); assert(cops.every((c) => !c.voice.length), 'un Limier a entendu un Caméléon !'); assert(!faux[0].voice.length);
    clear(); cops[0].room.send('v', pk()); await wait(250); assert(cops.slice(1).every((c) => c.voice.length === 1)); assert(faux.every((c) => !c.voice.length), 'un Caméléon a entendu un Limier !'); console.log('✓ voix : chaque équipe n’entend qu’elle-même');
    await wait(600); clear(); for (const c of faux.slice(0, 5)) c.room.send('v', pk()); await wait(250); assert.equal(new Set(faux[8].voice.map((v) => v[0])).size, 3); await wait(700); clear(); for (let i = 0; i < 60; i++) faux[0].room.send('v', pk()); for (const bad of [new Uint8Array(10), 'x', null, new Uint8Array(4000)]) faux[0].room.send('v', bad); await wait(400); assert(faux[1].voice.length <= 13); faux[1].room.send('vl', false); await wait(700); clear(); faux[0].room.send('v', pk()); await wait(250); assert(!faux[1].voice.length && faux[2].voice.length); console.log('✓ voix : 3 personnes à la fois, débit limité, écoute coupée respectée'); }
  // coupure réseau brutale, puis retour
  const d = all[2], n = d.snaps; d.room.connection.close(4010); await wait(400); const off = host.lobby!.players.find((p) => p.id === d.room.sessionId)!; console.log('  pendant la coupure, en ligne :', off?.online); await wait(5000); assert(host.lobby!.players.find((p) => p.id === d.room.sessionId)?.online, 'pas reconnecté'); assert(d.snaps > n); console.log('✓ reconnexion automatique, même personnage');
  await host.room.leave(); await wait(400); assert.notEqual(all[1].lobby!.host, host.room.sessionId); assert.equal(all[1].lobby!.players.length, 15); console.log('✓ l’hôte part : un autre joueur prend le relais, un bot garde son personnage');
  const p1 = wire(await cli().joinOrCreate('woyo', { name: 'Pub' })); const p2 = wire(await cli().joinOrCreate('woyo', { name: 'Lic' })); await wait(200); assert.equal(p1.room.roomId, p2.room.roomId); assert.equal((await (await fetch(`http://localhost:${PORT}/api/rooms`)).json()).length, 1); console.log('✓ partie rapide : les joueurs se retrouvent dans le même salon public');
  { // Boro d'enjaillement en ligne : départ, positions, tricheries refusées, fin de manche et retour au salon
    const h = wire(await cli().create('woyo', { name: 'Awa', look: 1, isPrivate: true })); await wait(150); const g = wire(await cli().joinById(h.lobby!.code, { name: 'Yao', look: 5 })); let res: any = null; h.room.onMessage('result', (r: any) => (res = r));
    g.room.send('opts', { map: 'boro' }); await wait(120); assert.equal(h.lobby!.map, 'musee'); h.room.send('opts', { map: 'constructor' }); h.room.send('opts', { map: 'boro', fill: 8 }); g.room.send('ready', true); await wait(150); assert.equal(g.lobby!.map, 'boro'); h.room.send('start'); await wait(4200);
    const s0 = h.snap!; assert(s0.boro && s0.me?.boro && s0.total === 8 && s0.e.length === 64); assert(s0.me!.vx !== undefined); for (const c of [h, g]) { const m = c.snap!.me!, i = c.snap!.e.findIndex((v, k) => k % 8 === 0 && v === m.id); assert(Math.abs(c.snap!.e[i + 2] - m.x) < 0.02); }
    let q = 0; const x0 = h.snap!.me!.x; for (let k = 0; k < 10; k++) { h.room.send('in', packInputs([{ seq: ++q, mx: 1, mz: 0, run: false, jump: false }, { seq: ++q, mx: 1, mz: 0, run: false, jump: false }])); await wait(66); } assert(h.snap!.me!.x > x0 + 0.5 || h.snap!.me!.boro!.used); assert(h.snap!.me!.seq > 10); for (const bad of [null, { a: 'push' }, { a: 'emote', i: -1 }, { a: 'phrase', i: 99 }]) h.room.send('act', bad); h.room.send('in', new Uint8Array(5));
    const t1 = Date.now(); while (!res && Date.now() - t1 < 60000) await wait(200); assert(res?.mini, 'la manche se termine'); assert.equal(res.mini.order.length, 8); await wait(5600); assert.equal(h.lobby!.state, 'lobby'); console.log('✓ Boro d’enjaillement en ligne : 2 joueurs et 6 bots, manche complète et retour au salon. ' + res.reason);
  }
  { // Le dernier garba en ligne
    const h = wire(await cli().create('woyo', { name: 'Awa', look: 1, isPrivate: true })); await wait(150); const g = wire(await cli().joinById(h.lobby!.code, { name: 'Yao', look: 5 })); let res: any = null; h.room.onMessage('result', (r: any) => (res = r));
    h.room.send('opts', { map: 'garba', fill: 8 }); g.room.send('ready', true); await wait(150); assert.equal(g.lobby!.map, 'garba'); h.room.send('start'); await wait(4300);
    assert(h.snap!.garba && h.snap!.me!.garba && h.snap!.e.length === 64 && h.snap!.garba.top.length === 8); let q = 0; const x0 = [h.snap!.me!.x, h.snap!.me!.z], s = Math.sign(40 - x0[0]) || 1; for (let k = 0; k < 8; k++) { h.room.send('in', packInputs([{ seq: ++q, mx: s, mz: 0, run: false, jump: false }, { seq: ++q, mx: s, mz: 0, run: false, jump: false }])); await wait(66); } assert(h.snap!.me!.seq > 8); assert(Math.hypot(h.snap!.me!.x - x0[0], h.snap!.me!.z - x0[1]) > 0.4);
    const t1 = Date.now(); while (!res && Date.now() - t1 < 125000) { h.room.send('act', { a: 'alt' }); await wait(200); } assert.equal(res?.mini.kind, 'garba'); assert.equal(res.mini.order.length, 8); assert.deepEqual(g.snap!.garba!.top.map((x) => x[1]), res.mini.order.map((o: any) => +o.val)); await wait(5600); assert.equal(h.lobby!.state, 'lobby'); console.log('✓ Le dernier garba en ligne : manche complète, même classement chez tout le monde, retour au salon. ' + res.reason);
  }
  console.log('Tout est bon.'); kill(); process.exit(0);
} catch (e) { console.error(e); kill(); process.exit(1); }
