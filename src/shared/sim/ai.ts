import { CFG } from '../config';
import { resolve, turn } from '../collision';
import type { Sim } from './sim';
import type { Char } from './char';

/** Envoie un personnage vers un point ; `done` est appelé à l'arrivée. */
export function goTo(s: Sim, c: Char, x: number, z: number, done?: () => void, run = false): boolean {
  const b = c.brain!; s.leave(c); c.emote = null; const p = s.nav.path(c.b.x, c.b.z, x, z); if (!p) return false;
  b.path = p; b.i = 0; b.run = run; b.done = done; return true;
}

/** Avance le long du chemin. Renvoie vrai tant que le personnage marche. */
export function follow(s: Sim, c: Char, dt: number): boolean {
  const b = c.brain!; if (b.i >= b.path.length) return false;
  const [tx, tz] = b.path[b.i], dx = tx - c.b.x, dz = tz - c.b.z, d = Math.hypot(dx, dz), v = b.run ? (c.p?.role === 'police' ? CFG.copRun * 0.95 : CFG.run) : c.p ? CFG.walk : b.speed;
  if (d < Math.max(0.12, v * dt)) { if (++b.i >= b.path.length) { b.path = []; b.i = 0; const f = b.done; b.done = undefined; f?.(); return false; } return true; }
  let ax = 0, az = 0; // évitement léger des autres marcheurs
  for (const o of s.chars) { if (o === c || o.spot >= 0) continue; const ox = c.b.x - o.b.x, oz = c.b.z - o.b.z, q = Math.hypot(ox, oz); if (q < 0.75 && q > 0.01) { const f = (0.75 - q) * 1.6; ax += (ox / q) * f + (-dz / d) * f * 0.6; az += (oz / q) * f + (dx / d) * f * 0.6; } }
  const mx = dx / d + ax, mz = dz / d + az, l = Math.hypot(mx, mz) || 1;
  c.b.yaw = turn(c.b.yaw, Math.atan2(dx, dz), 7 * dt); c.b.x += (mx / l) * v * dt; c.b.z += (mz / l) * v * dt; resolve(c.b, s.boxes());
  c.moving = true; c.running = b.run; return true;
}

/** Choisit une activité : de préférence proche, dans ses goûts, et jamais deux fois la même. */
function chooseSpot(s: Sim, c: Char, room = -1) {
  let best = -1, bw = 0;
  for (const p of s.map.spots) {
    if (s.occ[p.id] >= 0 || s.claim[p.id] >= 0 || p.id === c.lastSpot || (room >= 0 && p.room !== room)) continue;
    const d = Math.hypot(p.x - c.b.x, p.z - c.b.z); let w = 1 / (4 + d) + 0.01; if (p.room === c.brain!.fav) w *= 2; if (p.room === s.copRoom || p.room === s.map.prison.room) w *= 0.45;
    if (p.kind === 'causerie') { const mate = s.map.spots.some((q) => q.kind === 'causerie' && q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 2 && s.occ[q.id] >= 0); w *= mate ? 3.5 : 0.6; }
    w *= s.rng.next(); if (w > bw) { bw = w; best = p.id; }
  }
  return best;
}
export function goSpot(s: Sim, c: Char, id: number, run = false) {
  const b = c.brain!, sp = s.map.spots[id]; if (b.goal >= 0 && s.claim[b.goal] === c.id) s.claim[b.goal] = -1; b.goal = id; s.claim[id] = c.id; b.mode = 'go';
  const ok = goTo(s, c, sp.x, sp.z, () => { s.claim[id] = -1; b.goal = -1; if (s.take(c, sp)) { b.mode = 'act'; b.until = s.now + s.rng.range(sp.dur[0], sp.dur[1]); } else { b.mode = 'pause'; b.until = s.now + 1; } }, run);
  if (!ok) { s.claim[id] = -1; b.goal = -1; b.mode = 'pause'; b.until = s.now + 2; }
}
export function pause(s: Sim, c: Char, t: number, anim: Char['emote'] = null) { const b = c.brain!; if (b.goal >= 0 && s.claim[b.goal] === c.id) s.claim[b.goal] = -1; b.goal = -1; b.path = []; b.done = undefined; b.mode = 'pause'; b.until = s.now + t; s.leave(c); c.emote = anim; c.emoteUntil = s.now + t; }

/** La routine d'un visiteur ordinaire, avec ses petites hésitations. */
export function thinkNpc(s: Sim, c: Char, dt: number) {
  const b = c.brain!, r = s.rng;
  if (b.mode === 'still') { const a = s.map.extras[-b.fav - 100].anims; if (!c.emote) { c.emote = r.pick(a); c.emoteUntil = s.now + r.range(4, 9); } return; }
  if (b.mode === 'tour') return thinkTour(s, c, dt);
  if (follow(s, c, dt)) {
    if (b.mode === 'go' && !b.run) {
      if (r.chance(0.016 * dt)) pause(s, c, r.range(1.5, 4), r.pick([null, 'phone', 'look'] as const)); // s'arrête net
      else if (r.chance(0.01 * dt)) goSpot(s, c, chooseSpot(s, c)); // change d'avis
      else if (r.chance(0.006 * dt)) { b.run = true; } // court après un ami
      else if (r.chance(0.02 * dt)) s.say(c, r.pick(s.map.lines.npc));
    }
    return;
  }
  if (s.now < b.until) { if (b.mode === 'act' && r.chance(0.012 * dt)) s.say(c, r.pick(s.map.lines.npc)); return; }
  if (b.mode === 'go') { b.mode = 'pause'; b.until = s.now + 0.5; return; }
  b.run = false; const id = chooseSpot(s, c); if (id >= 0) goSpot(s, c, id); else pause(s, c, 2);
}

/** La visite guidée : la guide avance d'œuvre en œuvre et quatre visiteurs la suivent. */
function thinkTour(s: Sim, c: Char, dt: number) {
  const T = s.tour, b = c.brain!, stop = s.map.tour[T.i], guide = c.id === T.guide;
  if (follow(s, c, dt)) return;
  if (guide) {
    const gx = stop.x + Math.cos(stop.yaw) * 1.1, gz = stop.z - Math.sin(stop.yaw) * 1.1;
    if (Math.hypot(gx - c.b.x, gz - c.b.z) > 0.6) { c.emote = null; goTo(s, c, gx, gz, () => { T.until = s.now + 13; }); return; }
    c.b.yaw = turn(c.b.yaw, stop.yaw + Math.PI + 0.5, 5 * dt); c.emote = 'talk'; c.emoteUntil = s.now + 1;
    if (s.now > T.until) { T.i = (T.i + 1) % s.map.tour.length; T.until = s.now + 60; s.say(c, s.rng.pick(s.map.lines.tourGo)); }
    else if (s.rng.chance(0.1 * dt)) s.say(c, s.rng.pick(s.map.lines.tourTalk));
  } else {
    const k = -b.fav - 1, a = stop.yaw + Math.PI + (k - 1.5) * 0.55, d = 1.7, gx = stop.x + Math.sin(a) * d, gz = stop.z + Math.cos(a) * d;
    if (Math.hypot(gx - c.b.x, gz - c.b.z) > 0.7) { if (s.now < b.until) return; b.until = s.now + 1; c.emote = null; if (!goTo(s, c, gx, gz, () => { b.until = s.now + s.rng.range(0.3, 1.8); })) b.until = s.now + 3; return; }
    c.b.yaw = turn(c.b.yaw, stop.yaw, 5 * dt); if (!c.emote) { c.emote = s.rng.pick(['look', 'look', 'listen', 'photo'] as const); c.emoteUntil = s.now + s.rng.range(4, 8); }
  }
}

/** Faux PNJ joué par l'ordinateur : une routine de visiteur, des gaffes, et des tentatives d'évasion. */
export function thinkBotFaux(s: Sim, c: Char, dt: number) {
  const b = c.brain!, p = c.p!, r = s.rng, m = s.map;
  if (p.prisoner) { if (s.now < s.cellUntil && b.mode !== 'job') { b.mode = 'job'; const rack = r.pick(m.racks); goTo(s, c, rack.x, rack.z, () => { p.job = { kind: 'rack', t: 0, need: 2, label: '' }; b.mode = 'pause'; b.until = s.now + 2.2; }, true); } if (b.mode === 'job') { follow(s, c, dt); if (s.now > s.cellUntil) { b.mode = 'free'; b.path = []; } } return; }
  if (p.job) return;
  if (b.mode === 'job') { if (!follow(s, c, dt) && !p.job) b.mode = 'free'; return; }
  if (s.now < s.danceUntil && s.phase === 'play') { if (!b.danceAt) b.danceAt = s.now + r.range(0.6, r.chance(0.2) ? 7 : 2.6); if (s.now > b.danceAt) { if (c.emote !== 'dance') pause(s, c, s.danceUntil - s.now + 0.3, 'dance'); return; } } else b.danceAt = 0;
  if (s.phase === 'play' && s.prisoners.length && !s.sealed && s.now > s.cellReady && s.now > b.nextHelp) {
    b.nextHelp = s.now + 12;
    if (r.chance(0.2)) { const lock = () => { b.mode = 'job'; goTo(s, c, m.prison.lock.x, m.prison.lock.z, () => { s.act2(c); }); }; b.mode = 'job'; const k = s.keyAt >= 0 && r.chance(0.65) ? m.keys[s.keyAt] : null; if (k) goTo(s, c, k.x, k.z, () => { s.act2(c); lock(); }); else lock(); return; }
  }
  if (s.phase === 'play' && s.now > b.nextSlip) { b.nextSlip = s.now + r.range(14, 34); const g = r.next(); if (g < 0.3) { if (b.path.length) b.run = true; } else if (g < 0.55) { pause(s, c, r.range(4, 9)); return; } else if (g < 0.7) { c.b.vy = CFG.jump; } }
  if (c.b.y > 0 || c.b.vy > 0) { c.b.vy -= CFG.gravity * dt; c.b.y = Math.max(0, c.b.y + c.b.vy * dt); if (!c.b.y) c.b.vy = 0; if (c.spot < 0) return; }
  thinkNpc(s, c, dt);
}

/** Policier joué par l'ordinateur : il ne juge que sur ce qu'il voit, comme un humain. */
export function thinkBotCop(s: Sim, c: Char, dt: number) {
  const b = c.brain!, p = c.p!, r = s.rng, m = s.map;
  for (const o of s.chars) {
    if (o.p?.role === 'police' || o.p?.prisoner || (!o.p && o.brain?.mode === 'still')) { b.sus.delete(o.id); continue; }
    let v = b.sus.get(o.id) ?? 0; const d = s.dist(c, o);
    if (d < (s.dark ? 4 : 13) && Math.cos(Math.atan2(o.b.x - c.b.x, o.b.z - c.b.z) - c.b.yaw) > 0.2 && s.sees(c, o)) {
      if (o.running && s.now > s.alarmUntil && !s.dark) v += 15 * dt; if (o.b.y > 0.1 && o.spot < 0) v += 40 * dt; if (s.now < o.alertUntil) v += 13 * dt;
      if (s.now < s.danceUntil && s.now > s.danceUntil - 7 && o.anim !== 'dance') v += 7 * dt; if (o.anim === 'idle') v += 4.5 * dt; if (o.anim === 'pick') v += 120 * dt;
    }
    v -= 0.5 * dt; if (v > 0 || v < -1) b.sus.set(o.id, v < 0 ? Math.min(0, v + 2 * dt) : v); else b.sus.delete(o.id);
  }
  let top = -1, tv = 0; for (const [id, v] of b.sus) if (v > tv) { tv = v; top = id; }
  const t = top >= 0 ? s.byId.get(top)! : null, camp = p.camp > CFG.campLimit * 0.8;
  if (t && tv > 24 && !camp) {
    if (b.target !== top) { b.target = top; b.path = []; b.nextCheck = Math.min(b.nextCheck, s.now); }
    const d = s.dist(c, t);
    if (d < CFG.reach * 0.8 && s.sees(c, t)) { b.path = []; if ((t.p?.graceUntil ?? 0) > s.now) return; if (tv > 66) { s.startArrest(c, t); b.sus.delete(top); return; } if (s.now > p.cool && t.checkedUntil < s.now) { s.startCheck(c, t); return; } b.sus.set(top, tv - 12 * dt); return; }
    if (!b.path.length || s.now > b.until) { b.until = s.now + 0.7; goTo(s, c, t.b.x, t.b.z, undefined, tv > 60); } follow(s, c, dt); return;
  }
  b.target = -1;
  if (follow(s, c, dt)) { if (s.now > b.nextCheck && s.now > p.cool && !camp) { const q = s.target(c); if (q && q.checkedUntil < s.now) { b.nextCheck = s.now + r.range(4, 9); b.path = []; s.startCheck(c, q); } } return; }
  if (s.now < b.until) { c.b.yaw += Math.sin(s.now * 1.3 + c.id) * dt * 1.2; return; }
  b.until = s.now + r.range(0.5, 2.5);
  if (!camp && s.prisoners.length && r.chance(0.3)) goTo(s, c, m.prison.lock.x + r.range(-3, 3), m.prison.lock.z + 2); else { const q = r.pick(m.spots); goTo(s, c, q.x, q.z); }
}
