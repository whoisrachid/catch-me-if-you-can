import { CFG, clueGap, copsFor, maxErrors, quotaFor } from '../config';
import { rayHit, stepBody, type Box } from '../collision';
import { ARCHETYPES, COP_LOOK, GUIDE_LOOK, PLAYABLE, VARIANTS } from '../looks';
import { plain } from '../krikas';
import type { GameMap, Spot } from '../maps/types';
import { Nav } from '../nav';
import { Rng } from '../rng';
import { EMOTES, FLAG, LIBRES, PHRASES, animId, type Action, type GameEvent, type Input, type Me, type Phase, type Result, type Role, type Snap } from '../types';
import { newBrain, type Char, type Check, type Player } from './char';
import { thinkBotCop, thinkBotFaux, thinkNpc } from './ai';
import { Events } from './events';

export interface Seat { key: string; name: string; bot: boolean; look: number; role?: Role; /** manches déjà jouées comme policier : les autres passent d'abord */ turns?: number }
type Outbox = { to: string | null; role?: Role; ev: GameEvent }[];
const navCache = new Map<string, Nav>();

/**
 * La partie, sans aucun affichage ni réseau. Le serveur la fait tourner en ligne ;
 * le mode entraînement fait tourner exactement la même dans le navigateur.
 */
export class Sim {
  now = 0; tickN = 0; phase: Phase = 'mix'; endAt: number; result: Result | null = null;
  rng: Rng; nav: Nav; chars: Char[] = []; byId = new Map<number, Char>(); byKey = new Map<string, Char>();
  occ: number[]; claim: number[]; checks: Check[] = []; out: Outbox = [];
  cellUntil = 0; cellReady = 0; sealed = false; warned = false; darkUntil = 0; darkReady = 0; alarmUntil = 0; alarmReady = 0; keyAt: number; keyBack = 0; danceUntil = 0;
  clues: string[] = []; nextClue = CFG.mixTime + 22; errors = 0; escapes = 0; events: Events; tour = { i: 0, until: 0, guide: -1 };
  private open: Box[]; private shut: Box[]; readonly copRoom: number;

  constructor(public map: GameMap, seats: Seat[], seed: number, public demo = false) {
    this.rng = new Rng(seed); this.copRoom = this.roomOf(map.copSpawn.x, map.copSpawn.z); this.open = map.boxes; this.shut = [...map.boxes, map.prison.door];
    if (!navCache.has(map.id)) navCache.set(map.id, new Nav(map.W, map.D, map.boxes));
    this.nav = navCache.get(map.id)!;
    this.occ = map.spots.map(() => -1); this.claim = map.spots.map(() => -1);
    this.keyAt = this.rng.int(map.keys.length); this.endAt = demo ? 1e9 : CFG.mixTime;
    this.spawn(seats); this.events = new Events(this);
    if (demo) this.phase = 'play';
  }

  private spawn(all: Seat[]) {
    const seats = all.map((s) => ({ ...s, look: plain(s.look) })); // un skin trahirait son porteur dans la foule
    const r = this.rng, nCop = seats.length ? copsFor(seats.length) : 0;
    const order = r.shuffle([...seats]).sort((a, b) => (a.turns ?? 0) - (b.turns ?? 0)); const cops = new Set(order.filter((s) => s.role === 'police'));
    for (const s of order) if (cops.size < nCop && s.role !== 'faux') cops.add(s);
    for (const s of order) if (!cops.size) cops.add(s);
    const list: { look: number; seat?: Seat; extra?: number }[] = [];
    const faux = seats.filter((s) => !cops.has(s));
    // Chaque faux PNJ a au moins un sosie dans la foule : son look ne suffit jamais à le trahir.
    const npcLooks: number[] = []; for (const f of faux) npcLooks.push(f.look); for (const f of faux) npcLooks.push(f.look);
    npcLooks.length = Math.min(npcLooks.length, CFG.npcCount - 6);
    while (npcLooks.length < CFG.npcCount - 1) npcLooks.push(r.int(PLAYABLE * VARIANTS));
    for (const look of npcLooks) list.push({ look }); list.push({ look: GUIDE_LOOK });
    this.map.extras.forEach((e, i) => list.push({ look: e.look, extra: i }));
    for (const s of seats) list.push({ look: cops.has(s) ? COP_LOOK + r.int(VARIANTS) : s.look, seat: s });
    // Identifiants mélangés : impossible de deviner qui est un joueur en lisant le réseau.
    const ids = r.shuffle(list.map((_, i) => i + 1)), free = r.shuffle(this.map.spots.filter((s) => s.room !== this.map.prison.room && s.room !== this.copRoom).map((s) => s.id));
    list.forEach((l, i) => {
      const cop = !!l.seat && cops.has(l.seat), s = this.map.spots[free[i % free.length]];
      const c: Char = {
        id: ids[i], look: l.look, b: { x: s.x, y: 0, z: s.z, vy: 0, yaw: s.yaw }, room: s.room, roomAt: 0, prevRoom: -1,
        anim: 'idle', emote: null, emoteUntil: 0, spot: -1, spotAt: 0, from: [s.x, s.z], lastDone: null, lastSpot: -1, moving: false, running: false,
        frozenUntil: 0, frozenAnim: 'idle', alertUntil: 0, checkedUntil: 0, brain: null, p: null,
      };
      if (cop) { const p = this.map.copSpawn, k = [...cops].indexOf(l.seat!); c.b.x = p.x + (k % 4) * 1.1 - 1.6; c.b.z = p.z + Math.floor(k / 4) * 1.1; c.b.yaw = p.yaw ?? 0; }
      if (l.seat) {
        c.p = { key: l.seat.key, name: l.seat.name, bot: l.seat.bot, role: cop ? 'police' : 'faux', queue: [], seq: 0, lastIn: 0, susp: 0, idle: 0, walk: 0, prisoner: false, hasKey: false, graceUntil: 0, cool: 0, stunUntil: 0, camp: 0, campTold: false, outfitAt: 0, job: null, caught: false, arrests: 0, errors: 0, rescues: 0, points: 0, acts: 0, lastChat: -9 };
        this.byKey.set(l.seat.key, c);
      }
      if (!l.seat || l.seat.bot) c.brain = newBrain(cop ? CFG.mixTime : r.range(0, 5), r.range(1.6, 2.05), r.int(this.map.rooms.length));
      if (l.look === GUIDE_LOOK) { this.tour.guide = c.id; }
      this.chars.push(c); this.byId.set(c.id, c);
      if (l.extra != null) { const e = this.map.extras[l.extra]; c.b = { x: e.x, y: e.seat ?? 0, z: e.z, vy: 0, yaw: e.yaw }; c.room = this.roomOf(e.x, e.z); c.lastDone = 'Je travaille ici'; c.brain!.mode = 'still'; c.brain!.fav = -100 - l.extra; return; }
      if (!cop && (!l.seat || l.seat.bot) && l.look !== GUIDE_LOOK && r.chance(0.7)) { this.take(c, s); c.spotAt = -1; c.brain!.mode = 'act'; c.brain!.until = r.range(2, s.dur[1]); }
    });
    const g = this.byId.get(this.tour.guide)!; const t0 = this.map.tour[0]; g.b.x = t0.x + 0.9; g.b.z = t0.z + 0.6; g.brain!.mode = 'tour';
    let k = 0; for (const c of this.chars) if (!c.p && c !== g && k < 4 && c.spot < 0 && c.brain!.mode !== 'still') { c.brain!.mode = 'tour'; c.brain!.fav = -1 - k; k++; }
  }

  // —— Outils ——
  boxes() { return this.now < this.cellUntil ? this.open : this.shut; }
  get dark() { return this.now < this.darkUntil; }
  get faux() { return this.chars.filter((c) => c.p?.role === 'faux'); }
  get cops() { return this.chars.filter((c) => c.p?.role === 'police'); }
  get prisoners() { return this.faux.filter((c) => c.p!.prisoner); }
  roomOf(x: number, z: number) { return this.map.rooms.findIndex((r) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1); }
  dist(a: Char, b: Char) { return Math.hypot(a.b.x - b.b.x, a.b.z - b.b.z); }
  sees(a: Char, b: Char) { return rayHit(a.b.x, a.b.z, b.b.x, b.b.z, this.map.walls, 1.7) >= 1; }
  emit(ev: GameEvent, to: string | null = null, role?: Role) { this.out.push({ to, role, ev }); }
  say(c: Char, text: string) { this.emit({ t: 'say', id: c.id, text }); }
  toast(c: Char, text: string, tone: 'good' | 'bad' | 'info' = 'info') { if (c.p && !c.p.bot) this.emit({ t: 'toast', text, tone }, c.p.key); }
  sfx(s: string, x: number, z: number) { this.emit({ t: 'sfx', s, x, z }); }
  frozen(c: Char) { return this.now < c.frozenUntil || (c.p?.role === 'police' && (this.phase === 'mix' || this.now < c.p.stunUntil)); }

  take(c: Char, s: Spot) {
    if (this.occ[s.id] >= 0 && this.occ[s.id] !== c.id) return false;
    this.leave(c); this.occ[s.id] = c.id; c.spot = s.id; c.spotAt = this.now; c.from = [c.b.x, c.b.z]; c.emote = null; c.b.y = 0; c.b.vy = 0; return true;
  }
  leave(c: Char) {
    if (c.spot < 0) return; const s = this.map.spots[c.spot];
    if (this.now - c.spotAt > 2) { c.lastDone = s.done; c.lastSpot = s.id; if (c.p?.role === 'faux' && this.now - c.spotAt > CFG.activityMin && c.p.acts < CFG.activityMax) { c.p.acts++; c.p.points += 5; } }
    if (s.seat) { c.b.x = s.x; c.b.z = s.z; } c.b.y = 0; this.occ[s.id] = -1; c.spot = -1;
  }

  // —— Entrées des joueurs ——
  input(key: string, list: Input[]) {
    const p = this.byKey.get(key)?.p; if (!p || p.bot) return;
    for (const i of list.slice(0, 12)) {
      if (!Number.isFinite(i.mx) || !Number.isFinite(i.mz) || !Number.isInteger(i.seq)) continue;
      if (i.seq > (p.queue.at(-1)?.seq ?? p.seq) && p.queue.length < 14) p.queue.push({ seq: i.seq, mx: i.mx, mz: i.mz, run: !!i.run, jump: !!i.jump });
    }
  }
  act(key: string, a: Action) {
    const c = this.byKey.get(key); if (!c?.p || c.p.bot || this.phase === 'end') return;
    if (a.a === 'answer') { const k = this.checks.find((k) => k.target === c.id); if (k && k.answer < 0 && Number.isInteger(a.i) && a.i >= 0 && a.i < k.opts.length) { k.answer = a.i; k.revealAt = this.now + 0.4; } return; }
    if (a.a === 'phrase') { if (PHRASES[a.i] && this.now - c.p.lastChat > 1.5) { c.p.lastChat = this.now; this.say(c, PHRASES[a.i]); } return; }
    if (this.frozen(c)) return;
    if (a.a === 'emote') { const e = EMOTES[a.i]; if (!e || a.i >= LIBRES) return; /* une emote achetée trahirait le joueur au milieu des visiteurs */ this.leave(c); c.p.job = null; c.emote = e.anim; c.emoteUntil = this.now + e.dur; if (e.anim === 'laugh' || e.anim === 'panic') this.sfx(e.anim, c.b.x, c.b.z); return; }
    if (a.a === 'use') this.use(c); else if (a.a === 'alt') this.alt(c);
  }

  /** Confie un personnage à l'ordinateur (déconnexion), ou le rend au joueur. */
  setBot(key: string, bot: boolean) {
    const c = this.byKey.get(key); if (!c?.p) return; c.p.bot = bot; c.p.queue = [];
    c.brain = bot ? newBrain(this.now, 1.85, this.rng.int(this.map.rooms.length)) : null; if (bot && c.spot >= 0) { c.brain!.mode = 'act'; c.brain!.until = this.now + 8; }
  }

  target(c: Char): Char | null {
    const fixed = (o: Char) => o.brain?.mode === 'still' && !o.p;
    let best: Char | null = null, bs = 1e9;
    for (const o of this.chars) {
      if (o === c || o.p?.role === 'police' || o.p?.prisoner || fixed(o)) continue; const d = this.dist(c, o); if (d > CFG.reach) continue;
      const a = Math.cos(Math.atan2(o.b.x - c.b.x, o.b.z - c.b.z) - c.b.yaw), s = d - a * 1.3; if (a > -0.2 && s < bs && this.sees(c, o)) { bs = s; best = o; }
    }
    return best;
  }

  /** Ce que feraient E et F ici : sert à l'affichage comme à l'exécution. */
  prompts(c: Char): { use?: string; alt?: string; at?: [number, number, number]; run?: () => void; runAlt?: () => void } {
    const p = c.p!, b = c.b, m = this.map, near = (q: { x: number; z: number }, d = 1.4) => Math.hypot(q.x - b.x, q.z - b.z) < d;
    if (this.frozen(c) || this.phase === 'end' || p.job) return {};
    if (p.role === 'police') {
      const t = this.target(c); if (!t) return {};
      const at: [number, number, number] = [t.b.x, 1.83 + t.b.y, t.b.z], camp = p.camp > CFG.campLimit;
      if (camp) return { use: 'Sors de la réserve d’abord', at };
      const grace = (t.p?.graceUntil ?? 0) > this.now;
      return { use: this.now < p.cool ? `Question dans ${Math.ceil(p.cool - this.now)} s` : t.checkedUntil > this.now ? 'Déjà questionné' : 'Questionner', alt: 'Attraper', at,
        run: this.now < p.cool || t.checkedUntil > this.now ? undefined : () => this.startCheck(c, t), runAlt: grace ? () => this.toast(c, 'Il vient de filer, laisse-lui un peu d’avance !') : () => this.startArrest(c, t) };
    }
    if (p.prisoner) return {};
    const out: ReturnType<Sim['prompts']> = {};
    if (c.spot < 0) { const o = this.nearest(c, 3.2); if (o) { out.alt = 'Imiter le voisin'; out.runAlt = () => this.mimic(c, o); } }
    const job = (kind: NonNullable<Player['job']>['kind'], need: number, label: string, q: { x: number; z: number; yaw?: number }) => () => { this.leave(c); c.emote = null; if (q.yaw != null) b.yaw = q.yaw; p.job = { kind, t: 0, need, label }; if (kind === 'pick') this.sfx('pick', q.x, q.z); };
    if (c.spot < 0) {
      if (near(m.prison.lock, 1.5) && this.prisoners.length && this.now > this.cellUntil) { const at: [number, number, number] = [m.prison.lock.x, 1.4, m.prison.lock.z - 0.6]; if (this.sealed) return { ...out, use: 'Cage scellée : trop tard !', at }; if (this.now < this.cellReady) return { ...out, use: `Serrure bloquée (${Math.ceil(this.cellReady - this.now)} s)`, at }; const n = (p.hasKey ? CFG.keyTime : CFG.pickTime) * (this.dark ? 0.5 : 1); return { ...out, use: p.hasKey ? 'Ouvrir la cage avec la clé' : 'Crocheter la cage (long)', at, run: job('pick', n, p.hasKey ? 'Ouverture…' : 'Crochetage…', m.prison.lock) }; }
      const k = this.keyAt >= 0 ? m.keys[this.keyAt] : null;
      if (k && near(k)) return { ...out, use: 'Prendre la clé de la cage', at: [k.x, 1.1, k.z], run: () => { p.hasKey = true; this.keyAt = -1; this.sfx('key', k.x, k.z); this.toast(c, 'Tu as la clé ! File à la réserve.', 'good'); } };
      if (near(m.fuse, 1.3) && this.now > this.darkReady) return { ...out, use: 'Couper le courant', at: [m.fuse.x + 0.5, 1.6, m.fuse.z], run: job('fuse', 2.5, 'Coupure…', m.fuse) };
      if (near(m.alarm, 1.1) && this.now > this.alarmReady) return { ...out, use: 'Déclencher l’alarme', at: [m.alarm.x, 1.5, m.alarm.z - 0.8], run: job('alarm', 1.4, 'Bricolage…', m.alarm) };
      for (const r of m.racks) if (near(r, 1.3) && this.now > p.outfitAt) return { ...out, use: 'Changer de tenue', at: [r.x, 1.5, r.z], run: job('rack', 2, 'Déguisement…', r) };
    }
    let best: Spot | null = null, bd = 1.35;
    for (const s of m.spots) { if (this.occ[s.id] >= 0) continue; const d = Math.hypot(s.x - b.x, s.z - b.z); if (d < bd) { bd = d; best = s; } }
    if (best && c.spot < 0) { const s = best; out.use = s.verb; out.at = [s.seat?.[0] ?? s.x, 1.2, s.seat?.[2] ?? s.z]; out.run = () => { this.take(c, s); }; }
    return out;
  }
  /** Même action que E, pour les faux PNJ joués par l'ordinateur. */
  act2(c: Char) { this.prompts(c).run?.(); }
  private use(c: Char) { this.prompts(c).run?.(); }
  private alt(c: Char) { this.prompts(c).runAlt?.(); }
  nearest(c: Char, d: number) { let r: Char | null = null; for (const o of this.chars) if (o !== c && o.p?.role !== 'police' && !o.p?.prisoner) { const q = this.dist(c, o); if (q < d && !(o.anim === 'walk' || o.anim === 'run')) { d = q; r = o; } } return r; }
  private mimic(c: Char, o: Char) {
    const same = new Set(['idle', 'look', 'talk', 'dance', 'phone', 'photo', 'read', 'laugh', 'wave', 'angry', 'cheer', 'listen', 'shop']);
    c.emote = same.has(o.anim) ? o.anim : 'talk'; c.emoteUntil = this.now + 10; c.b.yaw = c.emote === 'talk' ? Math.atan2(o.b.x - c.b.x, o.b.z - c.b.z) : o.b.yaw;
  }

  // —— Police ——
  startCheck(cop: Char, t: Char) {
    const r = this.rng, m = this.map; this.leave(cop); if (t.p) t.p.job = null;
    if (this.checks.some((k) => k.target === t.id || k.cop === cop.id)) return;
    cop.p!.cool = this.now + CFG.controlCooldown + 4; t.checkedUntil = this.now + 20;
    let q: string, right: string, pool: string[];
    const roll = r.next();
    if (t.lastDone && roll < 0.5) { q = 'Tu faisais quoi juste avant ?'; right = t.spot >= 0 && this.now - t.spotAt > 2 ? m.spots[t.spot].done : t.lastDone; pool = [...new Set(m.spots.map((s) => s.done))]; }
    else if (t.prevRoom >= 0) { q = 'Tu viens de quelle salle ?'; right = m.rooms[t.prevRoom].name; pool = m.rooms.filter((_, i) => i !== t.room).map((x) => x.name); }
    else { q = 'On est dans quelle salle ici ?'; right = m.rooms[t.room]?.name ?? m.rooms[0].name; pool = m.rooms.map((x) => x.name); }
    const opts = r.shuffle([right, ...r.shuffle(pool.filter((x) => x !== right)).slice(0, 2)]), ri = opts.indexOf(right);
    const human = t.p && !t.p.bot, ok = r.chance(t.p ? 0.68 : 1 - CFG.npcWrongAnswer);
    // Même délai de réponse pour un PNJ et pour un joueur : le temps de réflexion ne dit rien de sûr.
    this.checks.push({ cop: cop.id, target: t.id, until: this.now + CFG.answerTime, q, opts, right: ri, answer: human ? -1 : ok ? ri : (ri + 1) % 3, revealAt: human ? 1e9 : this.now + r.range(1.6, 4.4) });
    const f = this.now + CFG.answerTime + 0.6; cop.frozenUntil = f; cop.frozenAnim = 'control'; t.frozenUntil = f; t.frozenAnim = 'listen'; t.emote = null;
    cop.b.yaw = Math.atan2(t.b.x - cop.b.x, t.b.z - cop.b.z); if (t.spot < 0) t.b.yaw = cop.b.yaw + Math.PI;
    this.say(cop, q); this.sfx('check', t.b.x, t.b.z); this.toast(t, 'Question piège ! Réponds vite et juste.', 'bad');
  }
  private updateChecks() {
    for (const k of [...this.checks]) {
      if (this.now < k.revealAt && this.now < k.until) continue;
      const cop = this.byId.get(k.cop)!, t = this.byId.get(k.target)!; const ok = k.answer === k.right;
      this.say(t, k.answer < 0 ? "Yashhh j'ai raté!" : `« ${k.opts[k.answer]} »`);
      cop.frozenUntil = this.now + 0.3; t.frozenUntil = this.now + 0.7; this.checks.splice(this.checks.indexOf(k), 1);
      if (cop.p && !cop.p.bot) this.emit({ t: 'verdict', id: t.id, q: k.q, answer: k.answer < 0 ? 'Il bafouille…' : k.opts[k.answer], ok }, cop.p.key);
      if (cop.brain) cop.brain.sus.set(t.id, (cop.brain.sus.get(t.id) ?? 0) + (ok ? -25 : 58));
      if (t.p) { t.p.susp = Math.max(0, Math.min(90, t.p.susp + (ok ? -20 : 15))); this.toast(t, ok ? 'Réponse crédible. Reste naturel !' : 'Réponse louche… éloigne-toi !', ok ? 'good' : 'bad'); }
    }
  }
  private arrests: { cop: number; target: number; at: number }[] = [];
  startArrest(cop: Char, t: Char) {
    if (this.arrests.some((a) => a.target === t.id || a.cop === cop.id) || this.checks.some((k) => k.target === t.id || k.cop === cop.id)) return;
    this.leave(cop); if (t.p) { t.p.job = null; } const f = this.now + CFG.arrestTime + 0.2;
    cop.frozenUntil = f; cop.frozenAnim = 'arrest'; if (t.spot >= 0) this.leave(t); t.frozenUntil = f; t.frozenAnim = 'arrested'; t.emote = null;
    cop.b.yaw = Math.atan2(t.b.x - cop.b.x, t.b.z - cop.b.z); this.arrests.push({ cop: cop.id, target: t.id, at: this.now + CFG.arrestTime }); this.sfx('whistle', t.b.x, t.b.z);
  }
  private updateArrests() {
    for (const a of [...this.arrests]) {
      if (this.now < a.at) continue; this.arrests.splice(this.arrests.indexOf(a), 1);
      const cop = this.byId.get(a.cop)!, t = this.byId.get(a.target)!; cop.brain?.sus.delete(t.id);
      if (t.p?.role === 'faux') {
        const c = this.map.prison.inside; t.p.prisoner = true; t.p.caught = true; t.p.susp = 0; cop.p!.arrests++; cop.p!.points += 100;
        if (t.p.hasKey) { t.p.hasKey = false; this.keyBack = this.now + 8; }
        t.b.x = c.x + this.rng.range(-2, 2); t.b.z = c.z + this.rng.range(-0.8, 0.8); t.b.yaw = 0; t.frozenUntil = this.now + 0.4; t.frozenAnim = 'sad'; if (t.brain) { t.brain.mode = 'free'; t.brain.path = []; }
        this.emit({ t: 'news', text: `${t.p.name} est en cage !` }); this.sfx('jail', c.x, c.z); this.toast(cop, 'Bien vu ! C’était un Caméléon.', 'good');
        this.toast(t, 'Tu es en cage. Un complice libre peut venir t’ouvrir.', 'bad'); this.emit({ t: 'toast', text: 'Un complice est tombé. Trouve la clé et ouvre la cage !', tone: 'info' }, null, 'faux');
      } else {
        this.errors++; cop.p!.errors++; cop.p!.points -= 50; cop.p!.stunUntil = this.now + CFG.badArrestStun; this.endAt -= CFG.badArrestTimePenalty; t.checkedUntil = this.now + 30;
        this.say(t, 'Faut pas gâter mon nom !'); t.emote = 'angry'; t.emoteUntil = this.now + 4; this.sfx('boo', t.b.x, t.b.z);
        this.emit({ t: 'news', text: `Gaffe ! Un vrai visiteur a été attrapé (${this.errors}/${maxErrors(this.cops.length)})` }); this.toast(cop, `C’était un vrai visiteur. Tu t’excuses ${CFG.badArrestStun} s.`, 'bad');
      }
    }
  }

  // —— Actions longues (évasion, diversions) ——
  private updateJob(c: Char, dt: number) {
    const p = c.p!, j = p.job; if (!j) return; j.t += dt; if (j.t < j.need) return; p.job = null;
    if (j.kind === 'pick') {
      if (!this.prisoners.length || this.now < this.cellReady || this.sealed) return;
      const n = this.prisoners.length; this.cellUntil = this.now + CFG.cellOpenTime; this.cellReady = this.cellUntil + CFG.cellCooldown; p.rescues += n; p.points += 80 * n; if (p.hasKey) { p.hasKey = false; this.keyBack = this.now + 25; }
      this.sfx('unlock', c.b.x, c.b.z); this.emit({ t: 'news', text: 'La cage est ouverte ! Évasion !' }); for (const q of this.prisoners) this.toast(q, 'La porte est ouverte : cours !', 'good');
    } else if (j.kind === 'fuse') { this.blackout(); p.points += 20; } else if (j.kind === 'alarm') {
      this.alarmUntil = this.now + CFG.alarmTime; this.alarmReady = this.now + CFG.alarmCooldown; p.points += 20; const a = this.map.alarm; this.sfx('alarm', a.x, a.z); const room = this.map.rooms[this.roomOf(a.x, a.z)];
      this.emit({ t: 'news', text: `Alarme : ${room.name} !` }); this.events.scare(a.x, a.z, 9);
    } else { p.outfitAt = this.now + CFG.outfitCooldown; let l = c.look; while (l === c.look) l = this.rng.pick(this.chars.filter((o) => !o.p && o.look < GUIDE_LOOK && o.brain?.mode !== 'still')).look; c.look = l; p.susp = Math.max(0, p.susp - 40); for (const k of this.cops) k.brain?.sus.delete(c.id); this.toast(c, 'Nouveau look ! Personne ne te reconnaît.', 'good'); this.sfx('cloth', c.b.x, c.b.z); }
  }
  blackout(news = 'Panne de courant !') { this.darkUntil = this.now + CFG.blackoutTime; this.darkReady = this.now + CFG.blackoutCooldown; this.sfx('dark', this.map.W / 2, this.map.D / 2); this.emit({ t: 'news', text: news }); }

  // —— Suspicion : ce que la foule remarque ——
  private updateSuspicion(c: Char, dt: number) {
    const p = c.p!; if (p.prisoner) return; let d = 0; const excited = this.dark || this.now < this.alarmUntil;
    const near = this.byId.get(this.tour.guide)!, touring = this.dist(c, near) < 3.2 && !c.moving;
    if (c.spot >= 0) { const t = this.now - c.spotAt; d = t < 24 ? -8 : t < 32 ? 0 : 3.5; p.idle = 0; p.walk = 0; }
    else if (p.job) d = 2;
    else if (c.moving) { p.idle = 0; p.walk += dt; d = c.running ? (excited ? 1 : 9) : p.walk > 28 ? 2.5 : -1; }
    else { p.idle += dt; p.walk = Math.max(0, p.walk - dt); d = touring ? -4 : c.emote ? (this.nearest(c, 2.6) ? -2 : 2) : p.idle > 3.5 ? 4.5 : 0; }
    if (c.b.y > 0.05) d += 14;
    if (this.now < this.danceUntil && this.now > this.danceUntil - 8) d = c.anim === 'dance' ? -6 : 15;
    if (this.phase === 'mix') d = Math.min(d, 0);
    p.susp = Math.max(0, p.susp + d * dt);
    if (p.susp >= 100) { p.susp = 45; this.accuse(c); this.toast(c, 'Y a drap ! Les visiteurs t’ont remarqué, change de coin.', 'bad'); }
  }
  /** Un visiteur montre quelqu'un du doigt. Cela arrive aussi, plus rarement, à de vrais PNJ. */
  accuse(c: Char) {
    c.alertUntil = this.now + 5; let w: Char | null = null, d = 9; for (const o of this.chars) if (o !== c && !o.p && o.brain?.mode !== 'still') { const q = this.dist(o, c); if (q < d) { d = q; w = o; } }
    this.sfx('huh', c.b.x, c.b.z); if (!w) return; this.say(w, this.rng.pick(['Hé ! Il est bizarre, lui !', 'Tu es suspect hein !', 'Y a drap ici !', 'Mais il fait quoi, lui ?']));
    if (w.spot < 0) { w.emote = 'point'; w.emoteUntil = this.now + 2.4; w.b.yaw = Math.atan2(c.b.x - w.b.x, c.b.z - w.b.z); }
  }

  // —— Boucle principale ——
  tick(dt: number) {
    this.now += dt; this.tickN++; const boxes = this.boxes();
    if (this.phase === 'end') { this.animate(); return; }
    if (this.keyBack && this.now > this.keyBack) { this.keyBack = 0; this.keyAt = this.rng.int(this.map.keys.length); }
    for (const c of this.chars) {
      c.moving = false; c.running = false; const p = c.p, fz = this.frozen(c);
      if (p && !p.bot) {
        const n = p.queue.length > 5 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const i = p.queue.shift(); if (!i) { if (!fz && (c.b.y > 0 || c.b.vy) && c.spot < 0 && this.now - p.lastIn > 0.3) stepBody(c.b, 0, 0, false, false, false, dt, boxes); break; } p.seq = i.seq; p.lastIn = this.now; const go = Math.hypot(i.mx, i.mz) > 0.05;
          if (fz) continue; if (go || i.jump) { p.job = null; if (c.spot >= 0) { if (this.now - c.spotAt > 0.35) this.leave(c); continue; } c.emote = null; } if (c.spot >= 0 || p.job) continue;
          stepBody(c.b, i.mx, i.mz, i.run, i.jump, p.role === 'police', 1 / 30, boxes); c.moving = go; c.running = go && i.run;
        }
      } else if (!fz) { if (p?.role === 'police') thinkBotCop(this, c, dt); else if (p) thinkBotFaux(this, c, dt); else thinkNpc(this, c, dt); }
      if (c.spot >= 0) { const s = this.map.spots[c.spot], k = Math.min(1, (this.now - c.spotAt) / 0.35), [tx, ty, tz] = s.seat ?? [s.x, 0, s.z]; c.b.x = c.from[0] + (tx - c.from[0]) * k; c.b.z = c.from[1] + (tz - c.from[1]) * k; c.b.y = ty * k; c.b.yaw = s.yaw; }
      const rm = this.roomOf(c.b.x, c.b.z); if (rm !== c.room && rm >= 0) { if (this.now - c.roomAt > 1.5) c.prevRoom = c.room; c.room = rm; c.roomAt = this.now; }
      if (c.emote && this.now > c.emoteUntil) c.emote = null;
      if (!p) continue;
      if (p.role === 'faux') {
        if (!fz) this.updateJob(c, dt); this.updateSuspicion(c, dt);
        const e = this.map.prison.cell, inside = c.b.x > e.x0 && c.b.x < e.x1 && c.b.z < e.z1;
        if (p.prisoner && !inside && this.now < this.cellUntil + 0.5) { p.prisoner = false; p.graceUntil = this.now + CFG.freedGrace; this.escapes++; this.toast(c, 'Libre ! Change de tenue au plus vite.', 'good'); }
        else if (!p.prisoner && inside && this.now > this.cellUntil) { c.b.x = this.map.prison.lock.x; c.b.z = this.map.prison.lock.z; }
      } else {
        p.camp = c.room === this.map.prison.room ? p.camp + dt : Math.max(0, p.camp - dt * 1.5);
        if (p.camp > CFG.campLimit && !p.campTold) { p.campTold = true; this.toast(c, this.map.lines.curator, 'bad'); } if (p.camp < 5) p.campTold = false;
        const e = this.map.prison.cell; if (c.b.x > e.x0 && c.b.x < e.x1 && c.b.z < e.z1 && this.now > this.cellUntil) { c.b.x = this.map.prison.lock.x; c.b.z = this.map.prison.lock.z; }
      }
    }
    this.updateChecks(); this.updateArrests(); this.events.update(dt); this.animate(); if (!this.demo) this.round();
  }

  private animate() {
    for (const c of this.chars) {
      const end = this.result; if (end && c.p) { c.anim = c.p.role === end.winner ? 'cheer' : 'sad'; continue; }
      if (this.now < c.frozenUntil) { c.anim = c.spot >= 0 && c.frozenAnim === 'listen' && this.map.spots[c.spot].seat ? 'sit' : c.frozenAnim; continue; }
      if (c.p && this.now < c.p.stunUntil) { c.anim = 'sad'; continue; }
      c.anim = c.p?.job ? 'pick' : c.spot >= 0 ? this.map.spots[c.spot].anim : c.brain?.mode === 'still' && !c.p ? (c.emote ?? 'idle') : c.b.y > 0.05 ? 'jump' : c.moving ? (c.running ? 'run' : 'walk') : c.emote ?? (c.p?.prisoner ? 'sad' : 'idle');
    }
  }

  /** Un témoin aide la police : une salle ou une allure, jamais un nom. Chaque look a des sosies dans la foule. */
  private updateClues() {
    if (this.now < this.nextClue) return; const free = this.faux.filter((c) => !c.p!.prisoner);
    this.nextClue = this.now + (this.sealed ? CFG.clueEveryLast : CFG.clueEvery) * clueGap(this.faux.length, this.cops.length) / this.map.help;  if (!free.length) return; const c = this.rng.pick(free), crowd = this.chars.filter((o) => o.room === c.room).length, both = crowd > 12, byRoom = both || (this.rng.chance(0.5) && crowd <= 7), byLook = both || !byRoom; // salle bondée : le témoin précise aussi l'allure
    const at = this.map.rooms[c.room].at, who = ARCHETYPES[c.look >> 2].name.toLowerCase(), text = both ? `Un Caméléon était ${at}, allure : ${who}` : byRoom ? `Un Caméléon était ${at}` : `Un Caméléon a l’allure : ${who}`;
    this.clues = [text, ...this.clues].slice(0, 3); this.emit({ t: 'toast', text: `Kpakpato : ${text[0].toLowerCase() + text.slice(1)}.`, tone: 'info' }, null, 'police');
    for (const k of this.cops) if (k.brain) for (const o of this.chars) if (!o.p?.prisoner && o.p?.role !== 'police' && (o.p || o.brain?.mode !== 'still') && (!byRoom || o.room === c.room) && (!byLook || o.look >> 2 === c.look >> 2)) k.brain.sus.set(o.id, (k.brain.sus.get(o.id) ?? 0) + 20);
  }

  private round() {
    if (this.phase === 'mix') { if (this.now >= this.endAt) { this.phase = 'play'; this.endAt = this.now + CFG.roundTime; this.emit({ t: 'news', text: `Les Limiers entrent ${this.map.into} !` }); this.sfx('start', this.map.W / 2, this.map.D / 2); } return; }
    if (!this.warned && this.endAt - this.now < CFG.lastCall + CFG.sealWarning) { this.warned = true; this.emit({ t: 'news', text: `Dans ${CFG.sealWarning} s, la cage sera scellée : dernière chance de s’évader !` }); this.sfx('ding', this.map.prison.lock.x, 4); }
    if (!this.sealed && this.endAt - this.now < CFG.lastCall) { this.sealed = true; this.emit({ t: 'news', text: 'Dernière ligne droite : la cage est scellée, plus d’évasion !' }); this.sfx('start', this.map.prison.lock.x, 4); }
    this.updateClues(); const f = this.faux, freeN = f.filter((c) => !c.p!.prisoner).length, n = this.cops.length;
    const quota = quotaFor(f.length);
    if (!freeN && this.now > this.cellUntil) this.finish('police', 'Tous les Caméléons sont en cage.');
    else if (this.sealed && freeN < quota && this.now > this.cellUntil) this.finish('police', `Moins de la moitié des Caméléons sont libres (${freeN} sur ${f.length}).`);
    else if (this.errors >= maxErrors(n)) this.finish('faux', `Trop de gaffes : les Limiers sont renvoyés ${this.map.from}.`);
    else if (this.now >= this.endAt) this.finish('faux', freeN > 1 ? `${freeN} Caméléons courent toujours.` : 'Un Caméléon court toujours.');
  }
  private finish(winner: Role, reason: string) {
    this.phase = 'end'; this.endAt = this.now; const f = this.faux; this.checks = [];
    for (const c of f) if (!c.p!.prisoner) c.p!.points += 150; for (const c of [...f, ...this.cops]) if (c.p!.role === winner) c.p!.points += 100;
    this.result = { winner, reason, survivors: f.filter((c) => !c.p!.prisoner).length, faux: f.length, arrests: this.cops.reduce((a, c) => a + c.p!.arrests, 0), escapes: this.escapes,
      scores: [...f, ...this.cops].map((c) => ({ name: c.p!.name, role: c.p!.role, bot: c.p!.bot, caught: c.p!.prisoner, arrests: c.p!.arrests, errors: c.p!.errors, rescues: c.p!.rescues, points: Math.max(0, c.p!.points) })).sort((a, b) => b.points - a.points) };
  }

  // —— Sorties ——
  /** Partie publique de l'instantané, identique pour tout le monde. */
  publicSnap(): Omit<Snap, 'me'> {
    const e: number[] = [], q = (v: number) => Math.round(v * 100) / 100;
    for (const c of this.chars) e.push(c.id, c.look, q(c.b.x), q(c.b.y), q(c.b.z), q(c.b.yaw), animId(c.anim), (c.p?.prisoner ? FLAG.prisoner : 0) | (c.p?.role === 'police' ? FLAG.cop : 0) | (this.now < c.alertUntil ? FLAG.alert : 0) | (c.p && this.now < c.p.stunUntil ? FLAG.stunned : 0));
    const pr = this.prisoners, n = this.faux.length;
    return { t: this.tickN, ph: this.phase, left: Math.max(0, this.endAt - this.now), e, dark: this.dark, cell: this.now < this.cellUntil, alarm: this.now < this.alarmUntil, dance: this.now < this.danceUntil, alive: n - pr.length, quota: quotaFor(n), sealed: this.sealed, total: n, pris: pr.map((c) => c.p!.name), errs: this.errors, maxErrs: maxErrors(this.cops.length), cops: this.cops.map((c) => [c.id, c.p!.name]) };
  }
  /** Partie privée : rôle, complices, jauge. Envoyée au seul joueur concerné. */
  me(key: string): Me | null {
    const c = this.byKey.get(key); if (!c?.p) return null; const p = c.p, pr = this.prompts(c), k = this.checks.find((k) => k.target === c.id && k.answer < 0), key0 = this.keyAt >= 0 ? this.map.keys[this.keyAt] : null;
    return { id: c.id, role: p.role, seq: p.seq, ...c.b, lock: this.frozen(c) || c.spot >= 0 || !!p.job, frozen: this.frozen(c), prisoner: p.prisoner, susp: Math.round(p.susp), key: p.hasKey,
      keyAt: p.role === 'faux' && key0 ? [key0.x, key0.z] : undefined, use: pr.use, alt: pr.alt, useAt: pr.at, q: k ? { text: k.q, opts: k.opts, left: k.until - this.now } : undefined,
      prog: p.job ? { label: p.job.label, p: p.job.t / p.job.need } : undefined, mates: p.role === 'faux' ? this.faux.filter((o) => o !== c).map((o) => [o.id, o.p!.name]) : [],
      cool: Math.max(0, p.cool - this.now), stun: Math.max(0, p.stunUntil - this.now), camp: p.camp / CFG.campLimit, clues: p.role === 'police' ? this.clues : [] };
  }
  /** Vide les événements destinés à ce joueur. À appeler une fois par envoi, puis clearOut(). */
  eventsFor(key: string): GameEvent[] { const r = this.byKey.get(key)?.p?.role; return this.out.filter((o) => (!o.to || o.to === key) && (!o.role || o.role === r)).map((o) => o.ev); }
  clearOut() { this.out = []; }
}
