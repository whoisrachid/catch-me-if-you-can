import * as THREE from 'three';
import { CFG, DT } from '../shared/config';
import { rayHit, stepBody, wrap, type Box } from '../shared/collision';
import type { GameMap } from '../shared/maps/types';
import { quantize } from '../shared/codec';
import { MAPS } from '../shared/maps';
import { ANIMS, EMOTES, FLAG, posee, STRIDE, type Anim, type Body, type GameEvent, type Input, type Me, type Snap } from '../shared/types';
import { audio } from './core/audio';
import { Controls } from './core/input';
import { profile, stepDown, type Profile } from './core/quality';
import { get, set, toast } from './core/store';
import { onView, view } from './core/view';
import type { Session } from './net/session';
import { hauteur } from './render/emotes';
import { CharacterView, buildNext, setCharacterDetail, topOf } from './render/character';
import { setTextureScale } from './render/textures';
import { World } from './render/world';
import { BoroWorld } from './render/boro';
import { GarbaWorld } from './render/garba';
import { B, ROOF, forceAt, stepRoof } from '../shared/boro/road';
import { GareWorld, cornet } from './render/gare';
import { GARE, quaiX, stepGare } from '../shared/gare/gare';
import { ManawaWorld, type Carrier } from './render/manawa';
import { stepYard } from '../shared/garba/yard';
import { BUILDING, airborne, heading, stepSite } from '../shared/manawa/site';
import { SKINS, skinLook } from '../shared/krikas';
import { isMini, type MiniId } from '../shared/minis';

/** La bande de l'accueil, qui danse sur le toit du bus : position, orientation, danse. Le premier, c'est le joueur. */
const CREW = [0, 9 * 4 + 1, 2 * 4, 3 * 4 + 2, 6 * 4 + 1], PLACE: [number, number, number, Anim[]][] = [[0.9, 5.1, 0.35, ['wave', 'dance', 'cheer']], [-0.9, 5.3, 0.5, ['dance', 'laugh', 'dance']], [0.2, 3.5, 0.3, ['dance', 'dance', 'wave']], [-1.6, 3.3, 0.5, ['cheer', 'dance', 'laugh']], [1.7, 2.9, 0.2, ['dance', 'cheer', 'dance']]];
const GBAKA = skinLook(SKINS[6].id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

interface Frame { t: number; e: Map<number, number[]>; b?: [number, number, number] }
interface Actor { v: CharacterView; x: number; z: number; speed: number; seen: number; lastStep: number; cornet?: THREE.Object3D }
interface Bubble { el: HTMLDivElement; until: number }

/** Assemble tout : session, prédiction, interpolation, caméra et affichage. */
export class Game {
  ctl: Controls; session: Session | null = null; private map: GameMap = MAPS.musee; private world!: World | BoroWorld | GarbaWorld | ManawaWorld | GareWorld; /** heure de la partie telle que la vit le joueur */ boroTime = 0; private mini: MiniId | 'gare' | null = 'boro'; private get boro() { return this.mini === 'boro'; } private lean = 0; private road = 0; private roadAt = 0; private jolt = 0; /** à la gare, la caméra passe devant pendant une emote achetée ; les commandes, elles, ne tournent pas */ private tour = 0; private falls = new Map<number, { x: number; y: number; z: number; vy: number; vx: number }>(); private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(58, 1, 0.08, 135); private gl: THREE.WebGLRenderer;
  /** retard d'affichage des autres : 0,12 s, jusqu'à 0,32 s quand le wifi hoquette */ private retard = 0.12; private jit = 0; private recu = 0; private frames: Frame[] = []; private offset = 0; private actors = new Map<number, Actor>(); private snap: Snap | null = null; private me: Me | null = null;
  private body: Body = { x: 24, y: 0, z: 20, vy: 0, yaw: 0 }; private prev: Body = { ...this.body }; private fix = new THREE.Vector3(); private pending: Input[] = []; private outbox: Input[] = []; private seq = 0; private acc = 0; private wasLock = false;
  private camD = 3.3; private focus = new THREE.Vector3(24, 1.4, 20); private last = performance.now(); private heroes: CharacterView[] = []; private bubbles = new Map<number, Bubble>(); private tags = new Map<number, HTMLDivElement>(); private marker: HTMLDivElement; private open: Box[]; private shut: Box[]; private fpsT = 0; private fpsN = 0; private slow = 0; private ratio = 1; private q: Profile = profile(); private built = ''; private fast = 0; private due = 0; private flick = 0; private moving: Input | null = null; private hudAt = 0; private pouet = 0; private votes: HTMLDivElement[] = [];

  constructor(canvas: HTMLCanvasElement, private layer: HTMLElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: this.q.aa, powerPreference: this.q.aa ? 'high-performance' : 'default' }); this.gl.toneMapping = THREE.NeutralToneMapping; this.gl.toneMappingExposure = 1; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFSoftShadowMap;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toast('L’appareil manque de mémoire. Ferme d’autres applis puis recharge la page.', 'bad', 9000); });
    this.build(); this.ctl = new Controls(canvas); this.ctl.act = (a) => this.session?.act(a); this.open = this.map.boxes; this.shut = [...this.open, this.map.prison.door];
    this.heroes = CREW.map((l, i) => new CharacterView(i ? l : get().look, true)); for (const h of this.heroes) this.scene.add(h.group);
    this.marker = document.createElement('div'); this.marker.className = 'marker'; layer.append(this.marker); this.quality(); onView(() => this.resize()); document.addEventListener('visibilitychange', () => { audio.sleep(document.hidden); if (document.hidden && get().screen === 'game' && get().solo && !get().result) set({ paused: true }); }); this.gl.setAnimationLoop(() => this.frame());
  }
  /** Change de décor. Rien n'est refait si c'est déjà la bonne map. */
  setMap(id: string) { const m = MAPS[id] ?? MAPS.musee, mini = id === 'gare' ? id : isMini(id) ? id : null; audio.mood = mini ? 'fete' : m.mood; if (m === this.map && mini === this.mini) return; this.map = m; this.mini = mini; this.cam.far = mini ? 135 : 90; this.open = m.boxes; this.shut = [...m.boxes, m.prison.door]; this.clear(); this.build(); }
  /** Construit le décor au niveau de détail voulu. */
  private build() {
    const q = this.q, k = `${this.mini ?? this.map.id}${q.low}${q.simple}${q.shadow}${q.tex}`; if (k === this.built) return; this.built = k; this.world?.dispose(); setTextureScale(q.tex); setCharacterDetail(q.low, q.simple); this.gl.shadowMap.enabled = q.shadow > 0; this.world = this.boro ? new BoroWorld(this.scene, q) : this.mini === 'garba' ? new GarbaWorld(this.scene, q) : this.mini === 'manawa' ? new ManawaWorld(this.scene, q) : this.mini === 'gare' ? new GareWorld(this.scene, q) : new World(this.map, this.scene, q);
    for (const a of this.actors.values()) a.v.rebuild(); for (const h of this.heroes) h.rebuild();
  }
  quality() { this.q = profile(); this.build(); this.ratio = 1; this.resize(); }
  /** `ratio` réduit l'image quand l'appareil peine ; la surface totale est plafonnée selon le niveau. */
  private resize() { const { w, h } = view, rest = !this.session, /* à l'accueil la scène est légère : on peut l'afficher nette */ r = Math.min(devicePixelRatio, rest ? 2 : this.q.dpr, Math.sqrt((rest ? Math.max(this.q.pixels, 1.3e6) : this.q.pixels) / (w * h))) * this.ratio; this.gl.setPixelRatio(r); this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  /** Branche une partie (locale ou en ligne), ou revient à la vitrine du menu. */
  lookOf(id: number) { return this.actors.get(id)?.v.look ?? 0; }
  where(id: number) { const a = this.actors.get(id); return a ? { x: a.x, z: a.z } : null; }
  attach(s: Session | null) { this.session = s; this.ratio = 1; this.resize(); this.clear(); }
  clear() { this.tour = 0; this.falls.clear(); this.boroTime = 0; this.lean = 0; this.frames = []; this.pending = []; this.outbox = []; this.snap = null; this.me = null; this.offset = 0; this.wasLock = false; for (const a of this.actors.values()) a.v.dispose(); this.actors.clear(); for (const b of this.bubbles.values()) b.el.remove(); this.bubbles.clear(); for (const t of this.tags.values()) t.remove(); this.tags.clear(); for (const v of this.votes) v.style.display = 'none'; }

  onSnap(s: Snap) {
    const t = s.t * DT, e = new Map<number, number[]>(); for (let i = 0; i < s.e.length; i += STRIDE) e.set(s.e[i], s.e.slice(i, i + STRIDE)); const est = t - performance.now() / 1000; this.offset = this.frames.length ? Math.max(this.offset - 0.002, Math.min(est, this.offset + 0.05)) : est; if (Math.abs(est - this.offset) > 1) { this.offset = est; this.frames = []; }
    { /* réseau irrégulier : on affiche les autres un peu plus tard, pour qu'ils ne sautent pas */ const now = performance.now() / 1000, trou = this.recu ? now - this.recu : 0; this.recu = now; this.jit = Math.max(this.jit * 0.985, Math.min(0.4, trou - 0.066)); } this.frames.push({ t, e, b: s.gare?.balle }); while (this.frames.length > 12) this.frames.shift(); const first = !this.me; this.snap = s; this.me = s.me;
    if (s.me) {
      const m = s.me, old = new THREE.Vector3(this.body.x, this.body.y, this.body.z), dx = this.prev.x - old.x, dy = this.prev.y - old.y, dz = this.prev.z - old.z, dw = this.prev.yaw - this.body.yaw; this.pending = this.pending.filter((i) => i.seq > m.seq); const b: Body = { x: m.x, y: m.y, z: m.z, vy: m.vy, yaw: m.yaw, vx: m.vx, vz: m.vz, stun: m.stun };
      if (this.mini) { let T = t; if (!m.lock) for (const i of this.pending) this.step(b, i.mx, i.mz, i.jump, (T += DT)); this.boroTime = m.lock ? Math.max(this.boroTime, t) : T; } else if (!m.lock) for (const i of this.pending) stepBody(b, i.mx, i.mz, i.run, i.jump, m.role === 'police', DT, s.cell ? this.open : this.shut); const jump = first || Math.hypot(old.x - b.x, old.z - b.z) > 2.5; if (jump) this.fix.set(0, 0, 0); else this.fix.add(old.sub(new THREE.Vector3(b.x, b.y, b.z))); this.body = b; if (jump || m.lock) this.prev = { ...b }; else this.prev = { ...b, x: b.x + dx, y: b.y + dy, z: b.z + dz, yaw: b.yaw + dw };
      if (first) { this.ctl.yaw = m.yaw; this.ctl.pitch = this.mini === 'manawa' ? 0.26 : this.mini === 'gare' ? 0.3 : this.mini ? 0.42 : 0.2; this.ctl.turnedAt = 0; set({ intro: performance.now() }); } if (jump) this.focus.set(b.x, 1.4, b.z);
    }
    const now = performance.now(); if (this.session && (now - this.hudAt > 90 || first)) { this.hudAt = now; const { e: _, ...hud } = s; set({ hud }); audio.rate = this.mini && s.ph === 'play' && (s.left < 15 || (s.garba && s.garba.left <= 10) || (s.manawa && s.manawa.chefs.filter((c) => !c).length === 1)) ? 1.07 : 1; }
  }

  onEvents(l: GameEvent[]) {
    for (const e of l) {
      if (e.t === 'say') { this.say(e.id, e.text); if (e.id > 200 && this.world instanceof GareWorld) this.world.servi(); } else if (e.t === 'sfx') audio.play(e.s, e.x, e.z); else if (e.t === 'news') toast(e.text, 'news', 4600); else if (e.t === 'toast') { toast(e.text, e.tone ?? 'info', 5200); if (e.tone && e.tone !== 'info') audio.play(e.tone); }
      else { set({ verdict: e }); audio.play(e.ok ? 'good' : 'bad'); setTimeout(() => { if (get().verdict === e) set({ verdict: null }); }, 6500); }
    }
  }
  private say(id: number, text: string) { let b = this.bubbles.get(id); if (!b) { b = { el: document.createElement('div'), until: 0 }; b.el.className = 'bubble'; this.layer.append(b.el); this.bubbles.set(id, b); } b.el.textContent = text; b.until = performance.now() + 2400 + text.length * 45; }

  private place(el: HTMLElement, x: number, y: number, z: number, max: number, hide = true): boolean {
    const p = new THREE.Vector3(x, y, z), d = p.distanceTo(this.cam.position); let ok = d < max; if (ok && hide && !this.mini && rayHit(this.cam.position.x, this.cam.position.z, x, z, this.map.walls, 2) < 1) ok = false; p.project(this.cam); if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.1) ok = false;
    el.style.display = ok ? '' : 'none'; if (ok) { const k = Math.max(0.82, Math.min(1.1, 5 / d)); el.style.transform = `translate(${((p.x + 1) * view.w) / 2}px, ${((1 - p.y) * view.h) / 2}px) translate(-50%, -100%) scale(${k.toFixed(3)})`; } return ok;
  }

  private frame() {
    const now = performance.now(); if (this.q.fps < 60) { if (now < this.due - 4) return; this.due = Math.max(this.due + 1000 / this.q.fps, now); } this.flick++; const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; const st = get(), playing = !!this.session && (st.screen === 'game' || (st.screen === 'lobby' && this.mini === 'gare'));
    this.session?.tick(dt); this.crew(dt, now, playing); if (playing && this.me) this.predict(dt); buildNext(); this.camera(dt, now, playing); this.world.look(this.cam); this.draw(dt, now, playing); this.labels(now, playing);
    if (this.world instanceof BoroWorld) { const s = this.snap, W = this.world; W.rest = !playing; if ((W.sky.group.visible = !playing && get().screen !== 'look' && get().screen !== 'skin')) W.sky.place(this.cam, now, view.w, view.h, () => { const l = document.querySelector('.home .logo')?.getBoundingClientRect(), c = document.querySelector('.home .corner')?.getBoundingClientRect(); return [l?.right ?? 0, c?.left ?? view.w, c?.bottom ?? 60, l?.bottom ?? 0]; }); this.world.drive(dt, playing ? this.roadTime(now) : now / 1000, playing ? s?.boro?.ev ?? [] : []); this.gl.render(this.scene, this.cam); } else if (this.world instanceof GarbaWorld) { const G = this.snap?.garba, h = G?.plate.by ? this.actors.get(G.plate.by) : null; this.world.drive(dt, this.roadTime(now), G, h ? h.v.group : null, h?.v.anim === 'gobble'); this.gl.render(this.scene, this.cam); } else if (this.world instanceof GareWorld) { const G = this.snap?.gare, l = st.lobby; this.world.drive(dt, G, G && l?.state === 'count' ? G.votes.indexOf(Math.max(...G.votes)) : -1); this.gl.render(this.scene, this.cam); } else if (this.world instanceof ManawaWorld) { const S = this.snap?.manawa, L: Carrier[] = []; if (S) for (const [id, att, ok] of S.top) { const a = this.actors.get(id); if (a?.v.group.visible) L.push({ id, top: topOf(a.v.look), head: a.v.head, att, done: !!ok }); } this.world.drive(dt, this.roadTime(now), S, L, this.cam.position, this.focus); this.gl.render(this.scene, this.cam); } else { const f = playing && this.me ? new THREE.Vector3(this.body.x, 0, this.body.z) : new THREE.Vector3(23, 0, 17); const s = this.snap;
    this.world.update(dt, f, { dark: !!s?.dark, cell: !!s?.cell, alarm: !!s?.alarm, dance: !!s?.dance, key: this.me?.keyAt }, playing ? new THREE.Vector3(Math.sin(this.ctl.yaw), 0, Math.cos(this.ctl.yaw)) : null); this.gl.render(this.scene, this.cam); }
    // image trop lente : on réduit d'abord la résolution, puis le niveau de détail ; on remonte si tout va bien
    this.fpsN++; this.fpsT += dt; if (this.fpsT > 1) {
      const fps = this.fpsN / this.fpsT, goal = this.q.fps; this.fpsN = this.fpsT = 0; if (document.hidden) return;
      this.slow = fps < goal * 0.72 ? this.slow + 1 : 0; this.fast = fps > goal * 0.93 ? this.fast + 1 : 0;
      if (this.slow > 2) { this.slow = 0; if (this.ratio > 0.72) { this.ratio *= 0.85; this.resize(); } else if (stepDown()) this.quality(); } else if (this.fast > 12 && this.ratio < 0.8) { this.fast = 0; this.ratio = Math.min(1, this.ratio * 1.12); this.resize(); }
    }
  }

  private predict(dt: number) {
    const m = this.me!; this.acc = Math.min(this.acc + dt, 0.2);
    while (this.acc >= DT) {
      this.acc -= DT; const r = this.ctl.read(), [mx, mz] = quantize(r.mx, r.mz), B = this.body, go = mx !== 0 || mz !== 0; this.prev = { ...B }; this.moving = null;
      if (!go && !r.jump && B.y <= 0 && !B.vy && !this.mini) continue; // à l'arrêt : ni calcul, ni données
      const i: Input = { seq: ++this.seq, mx, mz, run: r.run, jump: r.jump }; if (go) this.moving = i;
      if (this.mini) { this.boroTime += DT; if (!m.lock) { const hit = this.step(B, mx, mz, i.jump, this.boroTime); if (hit) this.jolt = 1; this.pending.push(i); if (this.pending.length > 40) this.pending.shift(); } } else if (!m.lock) { stepBody(B, mx, mz, i.run, i.jump, m.role === 'police', DT, this.snap?.cell ? this.open : this.shut); this.pending.push(i); if (this.pending.length > 40) this.pending.shift(); } this.outbox.push(i); if (this.outbox.length > 10) this.outbox.shift();
    }
    if (this.outbox.length >= 2 || (this.outbox.length && !this.moving)) { this.session!.input(this.outbox); this.outbox = []; } this.fix.multiplyScalar(Math.exp(-dt * 11)); if (m.lock !== this.wasLock) { this.wasLock = m.lock; if (m.lock) this.pending = []; }
  }

  private draw(dt: number, now: number, playing: boolean) {
    if (!this.frames.length) return; { const w = Math.max(0.12, Math.min(0.32, 0.07 + this.jit)); this.retard += (w - this.retard) * Math.min(1, dt * (w > this.retard ? 3 : 0.4)); } const T = now / 1000 + this.offset - this.retard; let a = this.frames[0], b = a; for (const f of this.frames) { if (f.t <= T) a = f; b = f; if (f.t > T) break; } const k = b.t > a.t ? Math.max(0, Math.min(1, (T - a.t) / (b.t - a.t))) : 0;
    if (this.world instanceof GareWorld && b.b) { const p = a.b ?? b.b, q = b.b; this.world.balle(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k); }
    for (const [id, eb] of b.e) {
      const ea = a.e.get(id) ?? eb; let o = this.actors.get(id); if (!o) { o = { v: new CharacterView(eb[1]), x: ea[2], z: ea[4], speed: 0, seen: 0, lastStep: 0 }; this.scene.add(o.v.group); this.actors.set(id, o); } o.seen = now; o.v.setLook(eb[1]); if (this.mini === 'gare' && !!(eb[7] & FLAG.cornet) !== !!o.cornet) { if (o.cornet) { o.cornet.removeFromParent(); o.cornet = undefined; } else o.v.hand.add((o.cornet = cornet())); }
      const far = Math.hypot(eb[2] - ea[2], eb[4] - ea[4]) > 1.5, q = far ? 1 : k; let x = ea[2] + (eb[2] - ea[2]) * q, y = ea[3] + (eb[3] - ea[3]) * q, z = ea[4] + (eb[4] - ea[4]) * q, yaw = ea[5] + wrap(eb[5] - ea[5]) * q, anim: Anim = ANIMS[(k > 0.5 ? eb : ea)[6]];
      if (playing && this.me?.id === id) {
        const m = this.me, r = this.acc / DT, B = this.body, P = this.prev; x = P.x + (B.x - P.x) * r + this.fix.x; y = Math.max(0, P.y + (B.y - P.y) * r + this.fix.y); z = P.z + (B.z - P.z) * r + this.fix.z; yaw = P.yaw + wrap(B.yaw - P.yaw) * r; if ((m.boro || m.manawa) && m.lock) yaw = m.yaw;
        if (this.mini) { const has = !!m.garba?.has; if (!m.lock) { if ((B.stun ?? 0) > this.boroTime) anim = 'surprise'; else if (m.manawa ? airborne(B, this.boroTime) : B.y > 0.05) anim = has ? 'carry' : 'jump'; else if (this.moving) anim = has ? 'carryrun' : 'run'; else if (['run', 'jump', 'surprise', 'carryrun', 'carry'].includes(anim)) anim = has ? 'carry' : 'idle'; } } else if (!m.lock) { const i = this.moving, go = !!i; if (B.y > 0.05) anim = 'jump'; else if (go) anim = i!.run ? 'run' : 'walk'; else if (anim === 'walk' || anim === 'run' || anim === 'jump') anim = m.prisoner ? 'sad' : 'idle'; }
      }
      if (this.boro) { const fl = eb[7]; if (fl & FLAG.hang) y -= 1.02; if (fl & FLAG.out) { let q = this.falls.get(id); if (!q) this.falls.set(id, (q = { x, y: -0.6, z, vy: 1.5, vx: x > ROOF.x + ROOF.w - 0.3 ? 2.6 : x < ROOF.x - ROOF.w + 0.3 ? -2.6 : 0 })); if (q.y > -2.86) { q.vy -= 12 * dt; q.y = Math.max(-2.86, q.y + q.vy * dt); q.x += q.vx * dt; anim = 'panic'; } else anim = 'sad'; q.z -= B.speed * dt * (q.y > -2.86 ? 0.5 : 1); if (q.z < ROOF.z - 60) { o.v.group.visible = false; continue; } x = q.x; y = q.y; z = q.z; } }
      const g = o.v.group, sp = dt > 0 ? Math.hypot(x - o.x, z - o.z) / dt : 0; o.speed += (Math.min(6, sp) - o.speed) * Math.min(1, dt * 12); o.x = x; o.z = z; g.position.set(x, y, z); g.rotation.y += wrap(yaw - g.rotation.y) * Math.min(1, dt * 20);
      const d = Math.hypot(x - this.cam.position.x, z - this.cam.position.z); g.visible = !(playing && this.me?.id === id && this.camD < 0.75) && !(this.mini && playing && this.me?.id !== id && g.position.distanceTo(this.cam.position) < 2.3); const on = g.visible && this.world.shows(x, z); g.visible = on; const step = d < 7 ? 1 : d < 14 ? (this.q.low ? 2 : 1) : this.q.low ? 3 : 2; if (on) { o.v.distance(d); o.v.shadow(d < 11); if (d < 24) this.world.blob(x, !this.mini && y > 0.3 && anim !== 'jump' ? 0 : y, z); if ((this.flick + id) % step === 0) { if (anim === 'dance' && o.v.anim !== 'dance' && o.v.look === GBAKA && d < 16 && now - this.pouet > 2500) { this.pouet = now; audio.play('pouet', x, z); } o.v.update(dt * step, anim, o.speed); } }
      if (playing && d < 9 && (anim === 'walk' || anim === 'run' || anim === 'carryrun') && now - o.lastStep > (anim === 'walk' ? 420 : 250)) { o.lastStep = now; audio.play('step', x, z); }
    }
    for (const [id, o] of this.actors) if (now - o.seen > 400) { o.v.dispose(); this.actors.delete(id); }
  }
  /** L'équipe de l'accueil. Dans le vestiaire, seul le personnage du joueur reste. */
  private crew(dt: number, now: number, playing: boolean) {
    const sc = get().screen, look = sc === 'look' || sc === 'skin', emo = sc === 'skin' ? get().emo : null, show = sc === 'skin' && (get().danse || emo !== null); this.heroes[0].setLook(sc === 'skin' && emo === null ? skinLook(get().skin) : get().look); this.heroes.forEach((h, i) => { const on = (h.group.visible = !playing && this.boro && (!i || !look)); if (!on) return; const [x, z, yaw, A] = PLACE[i], t = now / 1000 + i * 1.7; h.group.position.set(ROOF.x + x, 0, ROOF.z + z); h.group.rotation.y = show ? yaw : look ? yaw + Math.sin(now / 1600) * 0.9 : yaw; h.update(dt, emo !== null && !i ? EMOTES[emo].anim : show ? 'dance' : sc === 'skin' ? (['wave', 'idle', 'cheer'] as const)[Math.floor(t / 3.4) % 3] : A[Math.floor(t / 3.4) % 3], 0); this.world.blob(ROOF.x + x, 0, ROOF.z + z); });
  }

  private camera(dt: number, now: number, playing: boolean) {
    const c = this.cam;
    if (this.mini === 'gare' && !this.me) { c.position.set(GARE.x, 4.6, GARE.z - 9.5); c.fov = 62; c.updateProjectionMatrix(); c.lookAt(GARE.x, 1.6, GARE.z + 4); return; }
    if (!playing || !this.me) { const w = view.w > view.h, t = now / 1000, look = get().screen === 'look' || get().screen === 'skin', p = look ? new THREE.Vector3(ROOF.x + 2.6, 1.25, ROOF.z + 8.6) : new THREE.Vector3(ROOF.x + 5 + Math.sin(t * 0.22) * 0.5, 1.9 + Math.sin(t * 0.37) * 0.12, ROOF.z + 13.4), to = look ? new THREE.Vector3(ROOF.x + (w ? 2.05 : 0.95), w ? 0.68 : 0.05, ROOF.z + (w ? 4.6 : 5.1)) : new THREE.Vector3(ROOF.x + (w ? 1.5 : -0.9), w ? -0.75 : -0.9, ROOF.z + 2.6); if (look) { const up = topOf(this.heroes[0].look) * 0.62 + (!w && get().screen === 'skin' ? 0.17 : 0); to.y += up; p.y += up; } c.position.lerp(p, 1 - Math.exp(-dt * 5)); if (c.position.distanceTo(p) > 5) c.position.copy(p); c.fov = look ? (w ? 38 : 50) : w ? 44 : 66; c.updateProjectionMatrix(); c.lookAt(to); return; }
    if (this.mini === 'manawa') return this.siteCamera(dt);
    if (this.mini) return this.roofCamera(dt, now);
    const a = this.actors.get(this.me.id); if (a) this.focus.lerp(a.v.group.position.clone().setY(a.v.group.position.y * 0.6 + 1.27), 1 - Math.exp(-dt * 20)); const { yaw, pitch, aim } = this.ctl, F = this.focus, fx = Math.sin(yaw), fz = Math.cos(yaw), side = aim ? 0.55 : 0.38;
    const s0 = rayHit(F.x, F.z, F.x - fz * side, F.z + fx * side, this.map.boxes, 2, 0.14), tx = F.x - fz * side * s0 * 0.95, tz = F.z + fx * side * s0 * 0.95, D = aim ? 1.7 : 3.3, cp = Math.cos(pitch), sp = Math.sin(pitch); let want = D * rayHit(tx, tz, tx - fx * D * cp, tz - fz * D * cp, this.map.boxes, 2, 0.16);
    if (sp > 0.01) want = Math.min(want, (this.map.H - 0.35 - F.y) / sp); if (sp < -0.01) want = Math.min(want, (F.y - 0.2) / -sp); want = Math.max(0.35, want - 0.05); this.camD += (want - this.camD) * (want < this.camD ? 1 : 1 - Math.exp(-dt * 6));
    c.position.set(tx - fx * this.camD * cp, F.y + 0.12 + this.camD * sp, tz - fz * this.camD * cp); c.lookAt(tx + fx * 4 * cp, F.y + 0.12 - sp * 4, tz + fz * 4 * cp); const run = this.moving?.run ? 4 : 0, fov = (aim ? 38 : 60) + run; c.fov += (fov - c.fov) * Math.min(1, dt * 9); c.updateProjectionMatrix(); audio.listen(F.x, F.z, yaw);
  }

  /** Un pas de déplacement selon le minijeu. Rend quelque chose si le joueur vient d'être secoué. */
  private step(b: Body, mx: number, mz: number, jump: boolean, t: number) { const m = this.me!, s = this.snap!; return m.gare ? stepGare(b, mx, mz, jump) : m.manawa ? stepSite(b, mx, mz, jump, m.manawa.dash, s.manawa!.seed, t) : m.garba ? stepYard(b, mx, mz, jump, m.garba.has, m.garba.dash, m.garba.hot, t) : stepRoof(b, mx, mz, jump, !!m.boro?.dance && !mx && !mz, t, s.boro?.ev ?? []); }
  /** Heure affichée de la route : celle du joueur tant qu'il court, celle des autres quand il regarde. */
  private roadTime(now: number) { const want = this.me?.lock || !this.me ? Math.max(0, now / 1000 + this.offset - this.retard) : this.boroTime + this.acc, at = now / 1000; this.road += Math.max(0, at - this.roadAt); this.roadAt = at; const e = want - this.road; this.road = Math.abs(e) > 0.6 ? want : this.road + e * 0.08; return this.road; }
  /** Caméra du toit : plus haute et plus large, elle penche dans les virages. Une fois tombé, elle suit le bus. */
  private roofCamera(dt: number, now: number) {
    const c = this.cam, m = this.me!, out = !!m.boro?.rank, a = this.actors.get(m.id), ev = this.snap?.boro?.ev ?? [], [fx, fz] = forceAt(ev, this.roadTime(now)), tall = view.h > view.w; const to = out || !a ? new THREE.Vector3(ROOF.x, 0.6, ROOF.z) : a.v.group.position.clone().setY(Math.max(0, a.v.group.position.y) * 0.5 + 1.1);
    { const pose = this.mini === 'gare' && !this.moving && !!a && posee(a.v.anim); this.tour += ((pose ? wrap(this.body.yaw + Math.PI - 0.42 - this.ctl.yaw) : 0) - this.tour) * (1 - Math.exp(-dt * (pose ? 3.2 : 9))); }
    this.focus.lerp(to, 1 - Math.exp(-dt * (out ? 3 : 14))); const yaw = this.ctl.yaw + this.tour, pitch = Math.max(0.02, this.ctl.pitch + (tall ? 0.08 : 0)), F = this.focus, cp = Math.cos(pitch), sp = Math.sin(pitch), fx1 = Math.sin(yaw), fz1 = Math.cos(yaw), D = out ? 11 : this.mini === 'gare' ? 6.1 : tall ? 5.4 : 4.9; this.camD += (D - this.camD) * (1 - Math.exp(-dt * 5));
    const soft = calm.matches ? 0 : 1; this.lean += (fx * 0.0026 * soft - this.lean) * (1 - Math.exp(-dt * 5)); this.jolt *= Math.exp(-dt * 7); const j = Math.sin(now / 22) * this.jolt * 0.09 * soft;
    c.position.set(F.x - fx1 * this.camD * cp, F.y + 0.3 + this.camD * sp + j, F.z - fz1 * this.camD * cp); c.lookAt(F.x + fx1 * 3 * cp, F.y + 0.3 - sp * 3, F.z + fz1 * 3 * cp); c.rotateZ(this.lean * fz1); const fov = (tall ? 66 : 62) + Math.max(-4, Math.min(4, -fz * 0.15 * fz1)) * soft; c.fov += (fov - c.fov) * Math.min(1, dt * 5); c.updateProjectionMatrix(); audio.listen(F.x, F.z, yaw);
  }

  /** Caméra du chantier : elle suit la montée, tourne toute seule aux angles et ne rentre jamais dans l'immeuble. */
  private siteCamera(dt: number) {
    const c = this.cam, m = this.me!, a = this.actors.get(m.id), B = this.body, tall = view.h > view.w, done = !!m.manawa?.done, ctl = this.ctl; if (a) this.focus.lerp(a.v.group.position.clone().setY(a.v.group.position.y + 1.25), 1 - Math.exp(-dt * 13)); const F = this.focus;
    if (F.distanceTo(new THREE.Vector3(B.x, B.y + 1.25, B.z)) > 9) F.set(B.x, B.y + 1.25, B.z); if (performance.now() - ctl.turnedAt > 1300) { const w = wrap((done ? Math.PI * 0.85 : heading(B.x, B.z, B.y)) - ctl.yaw), v = done ? 0.8 : this.moving ? 2.3 : 1.2; ctl.yaw += w * (1 - Math.exp(-dt * v)); }
    const pitch = Math.max(0.05, ctl.pitch + (tall ? 0.08 : 0.02)), cp = Math.cos(pitch), sp = Math.sin(pitch), fx = Math.sin(ctl.yaw), fz = Math.cos(ctl.yaw), D = tall ? 5.8 : 5.2, low = F.y + D * sp < BUILDING.hi + 0.8, want = low ? Math.max(1.5, D * rayHit(F.x, F.z, F.x - fx * D * cp, F.z - fz * D * cp, [BUILDING], 0.5, 0.35)) : D; this.camD += (want - this.camD) * (want < this.camD ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 4));
    this.jolt *= Math.exp(-dt * 7); const j = calm.matches ? 0 : Math.sin(performance.now() / 22) * this.jolt * 0.1; c.position.set(F.x - fx * this.camD * cp, F.y + 0.35 + this.camD * sp + j, F.z - fz * this.camD * cp); c.lookAt(F.x + fx * 3 * cp, F.y + 0.35 - sp * 3, F.z + fz * 3 * cp); const fov = (tall ? 68 : 62) + ((m.manawa?.dash ?? 0) > this.boroTime && !calm.matches ? 6 : 0); c.fov += (fov - c.fov) * Math.min(1, dt * 6); c.updateProjectionMatrix(); audio.listen(F.x, F.z, ctl.yaw);
  }

  private labels(now: number, playing: boolean) {
    for (const [id, b] of this.bubbles) { const a = this.actors.get(id), h = this.world instanceof GareWorld ? this.world.pnj(id) : null; if (h && now <= b.until) { this.place(b.el, h.x, h.y + h.top, h.z, 26); continue; } if (!a || now > b.until) { b.el.remove(); this.bubbles.delete(id); continue; } const p = a.v.group.position; this.place(b.el, p.x, p.y + (a.v.anim.startsWith('sit') || a.v.anim === 'eat' ? 1.4 : 1.86) + (this.mini === 'manawa' ? 0.42 : 0) + topOf(a.v.look) + hauteur(a.v.anim), p.z, playing ? (get().touch ? 7 : 10) : 6); }
    const s = this.snap, want = new Map<number, [string, string]>(); if (playing && s && this.me) { for (const [id, n] of s.cops) if (id !== this.me.id) want.set(id, [n, 'cop']); for (const [id, n] of this.me.mates) want.set(id, [n, 'mate']); const e = this.frames.at(-1)?.e; if (e) for (const [id, v] of e) if (v[7] & FLAG.alert) want.set(id, ['!', 'alert']); }
    const gare = this.mini === 'gare', names = new Set(get().talking.map((t) => t[1])), speaking = { has: (id: number) => (gare ? names.has(want.get(id)?.[0] ?? '') : get().talking.some((t) => t[0] === id)) };
    if (playing && gare && this.me && this.world instanceof GareWorld) { const c = this.world.crier(); if (c) this.say(...c); }
    const G = playing && gare ? s?.gare : null; if (G || this.votes.length) { const top = G ? Math.max(1, ...G.votes) : 0; for (let i = 0; i < 4; i++) { const el = (this.votes[i] ??= this.layer.appendChild(document.createElement('div'))), v = G?.votes[i] ?? 0; el.className = `vote ${v === top ? 'tete' : ''}`; if (!v) { el.style.display = 'none'; continue; } if (el.textContent !== String(v)) el.textContent = String(v); this.place(el, quaiX(i), 1.45, GARE.z + 4.9, 40, false); } }
    for (const [id, [n, c]] of want) { let el = this.tags.get(id); if (!el) { el = document.createElement('div'); this.layer.append(el); this.tags.set(id, el); } const a = this.actors.get(id), far = c === 'mate' && !!a && !this.mini && a.v.group.position.distanceTo(this.cam.position) > 11, txt = far ? '' : n; if (el.textContent !== txt) el.textContent = txt; el.className = `tag ${this.mini ? (this.snap?.garba?.plate.by === id ? 'rider holder' : 'rider') : c} ${far ? 'far' : ''} ${c !== 'alert' && speaking.has(id) ? 'talk' : ''}`; if (!a) { el.style.display = 'none'; continue; } const p = a.v.group.position; this.place(el, p.x, p.y + (this.bubbles.has(id) ? 2.24 : 1.77) + (this.mini === 'manawa' ? 0.42 : 0) + topOf(a.v.look) + hauteur(a.v.anim), p.z, gare ? 22 : this.mini ? 8.5 : c === 'mate' ? 40 : 16, c !== 'mate'); } for (const [id, el] of this.tags) if (!want.has(id)) { el.remove(); this.tags.delete(id); }
    const u = this.me?.useAt; if (playing && u && (this.me!.use || this.me!.alt)) this.place(this.marker, u[0], u[1], u[2], 8, false); else this.marker.style.display = 'none';
  }
  /** Pour les tests et les captures : affiche une image à un instant donné. */
  debug() { return { snap: this.snap, me: this.me, body: this.body, info: this.gl.info.render, seen: [...this.world.seen], q: this.q, cam: this.cam, cfg: CFG }; }
}
