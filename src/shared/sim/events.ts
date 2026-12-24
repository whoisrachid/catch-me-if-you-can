import { CFG } from '../config';
import type { Sim } from './sim';
import type { Char } from './char';
import { goSpot, goTo, pause } from './ai';

/** Petits événements qui animent le musée et créent des diversions. */
export class Events {
  next: number; nextFalse: number; last = '';
  constructor(private s: Sim) { this.next = s.demo ? 12 : CFG.mixTime + s.rng.range(18, 28); this.nextFalse = CFG.mixTime + 40; }
  private npcs() { return this.s.chars.filter((c) => !c.p && c.brain!.mode !== 'tour'); }

  /** Les visiteurs proches s'enfuient en courant : de quoi courir sans se faire remarquer. */
  scare(x: number, z: number, d: number) {
    const s = this.s; for (const c of s.chars) if (c.brain && c.p?.role !== 'police' && !c.p?.prisoner && c.brain.mode !== 'tour' && c.brain.mode !== 'job' && Math.hypot(c.b.x - x, c.b.z - z) < d && s.rng.chance(0.8)) {
      const far = s.map.spots.filter((p) => s.occ[p.id] < 0 && s.claim[p.id] < 0 && p.room !== c.room && p.room !== s.map.prison.room); if (far.length) goSpot(s, c, s.rng.pick(far).id, true);
    }
  }

  update(dt: number) {
    const s = this.s, r = s.rng; if (s.phase !== 'play') return;
    if (s.now > this.nextFalse) { this.nextFalse = s.now + r.range(45, 75); const c = r.pick(this.npcs()); if (c && !s.demo) s.accuse(c); }
    if (s.now < s.danceUntil) for (const c of this.npcs()) if (c.emote !== 'dance' && r.chance(1.5 * dt)) { pause(s, c, Math.max(1, s.danceUntil - s.now + r.range(-0.5, 1)), 'dance'); }
    if (s.now < this.next) return; this.next = s.now + r.range(...CFG.eventEvery);
    let e = r.pick(s.map.events); if (e === this.last) e = r.pick(s.map.events); this.last = e; if (s.demo && e === 'panne') e = 'photo'; this.start(e);
  }

  start(e: string) {
    const s = this.s, r = s.rng, near = (x: number, z: number, n: number) => this.npcs().sort((a, b) => Math.hypot(a.b.x - x, a.b.z - z) - Math.hypot(b.b.x - x, b.b.z - z)).slice(0, n);
    const gather = (x: number, z: number, n: number, act: (c: Char, k: number) => void, rad = 1.6, run = 0) => near(x, z, n).forEach((c, k) => {
      const a = (k / n) * Math.PI * 2, gx = x + Math.sin(a) * (rad + (k % 2) * 0.7), gz = z + Math.cos(a) * (rad + (k % 2) * 0.7); pause(s, c, 0.01); c.brain!.mode = 'event'; c.brain!.until = s.now + 25;
      if (!goTo(s, c, gx, gz, () => { c.b.yaw = Math.atan2(x - c.b.x, z - c.b.z); act(c, k); }, r.chance(run))) pause(s, c, 1);
    });
    if (e === 'danse') { s.danceUntil = s.now + 11; s.emit({ t: 'news', text: 'Le DJ du musée : « Tout le monde danse ! »' }); s.sfx('dance', 24, 17); }
    else if (e === 'gateau') { s.emit({ t: 'news', text: 'Dégustation d’alloco gratuite au café !' }); s.sfx('ding', 40, 17); gather(38.4, 17, 8, (c) => pause(s, c, r.range(7, 12), r.pick(['cheer', 'talk', 'laugh'] as const)), 1.6, 0.5); }
    else if (e === 'photo') { s.emit({ t: 'news', text: 'Photo de groupe devant l’éléphant !' }); s.sfx('camera', 24, 20); gather(24, 21, 7, (c, k) => { c.b.yaw = k % 3 ? 0 : Math.PI; pause(s, c, r.range(6, 9), k % 3 ? 'cheer' : 'photo'); }, 1.3); }
    else if (e === 'dispute') { s.emit({ t: 'news', text: 'Ça chauffe dans la salle Moderne : art ou pas art ?' }); gather(11.4, 20.6, 6, (c, k) => { pause(s, c, r.range(9, 13), k < 2 ? 'angry' : k === 3 ? 'laugh' : 'talk'); if (k < 2) s.say(c, k ? 'C’est de l’alloco, c’est tout !' : 'Mais c’est de l’ART !'); }, 0.9); }
    else if (e === 'panne') s.blackout();
    else if (e === 'pigeon') { const m = r.pick(s.map.rooms.filter((_, i) => i !== s.map.prison.room && i !== 8)); const x = (m.x0 + m.x1) / 2, z = (m.z0 + m.z1) / 2; s.emit({ t: 'news', text: `Un pigeon s’est invité : ${m.name} !` }); s.sfx('pigeon', x, z); this.scare(x, z, 7); }
  }
}
