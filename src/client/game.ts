import * as THREE from 'three';
import { CFG, DT } from '../shared/config';
import { rayHit, stepBody, wrap, type Box } from '../shared/collision';
import { COP_LOOK, VARIANTS } from '../shared/looks';
import { MAPS } from '../shared/maps';
import { ANIMS, FLAG, STRIDE, type Anim, type Body, type GameEvent, type Input, type Me, type Snap } from '../shared/types';
import { audio } from './core/audio';
import { Controls } from './core/input';
import { get, set, toast } from './core/store';
import { LocalSession, type Session } from './net/session';
import { CharacterView } from './render/character';
import { World } from './render/world';

interface Frame { t: number; e: Map<number, number[]> }
interface Actor { v: CharacterView; x: number; z: number; speed: number; seen: number; lastStep: number }
interface Bubble { el: HTMLDivElement; until: number }

/** Assemble tout : session, prédiction, interpolation, caméra et affichage. */
export class Game {
  ctl: Controls; session: Session | null = null; private demo: LocalSession; private map = MAPS.musee; private world: World; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(58, 1, 0.08, 90); private gl: THREE.WebGLRenderer;
  private frames: Frame[] = []; private offset = 0; private actors = new Map<number, Actor>(); private snap: Snap | null = null; private me: Me | null = null;
  private body: Body = { x: 24, y: 0, z: 20, vy: 0, yaw: 0 }; private prev: Body = { ...this.body }; private fix = new THREE.Vector3(); private pending: Input[] = []; private outbox: Input[] = []; private seq = 0; private acc = 0; private wasLock = false;
  private camD = 3.3; private focus = new THREE.Vector3(24, 1.4, 20); private last = performance.now(); private heroes: CharacterView[] = []; private bubbles = new Map<number, Bubble>(); private tags = new Map<number, HTMLDivElement>(); private marker: HTMLDivElement; private open: Box[]; private shut: Box[]; private fpsT = 0; private fpsN = 0; private slow = 0; private ratio = 1; private hudAt = 0;

  constructor(canvas: HTMLCanvasElement, private layer: HTMLElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.gl.toneMapping = THREE.NeutralToneMapping; this.gl.toneMappingExposure = 1; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFSoftShadowMap;
    this.world = new World(this.map, this.scene); this.ctl = new Controls(canvas); this.ctl.act = (a) => this.session?.act(a); this.open = this.map.boxes; this.shut = [...this.open, this.map.prison.door];
    this.demo = this.newDemo(); this.heroes = [new CharacterView(get().look), new CharacterView(COP_LOOK + (VARIANTS > 1 ? 1 : 0))]; for (const h of this.heroes) this.scene.add(h.group);
    this.marker = document.createElement('div'); this.marker.className = 'marker'; layer.append(this.marker); this.quality(); addEventListener('resize', () => this.resize()); this.resize(); this.gl.setAnimationLoop(() => this.frame());
  }
  private newDemo() { return new LocalSession({ snap: (s) => { if (!this.session) this.onSnap(s); }, events: (e) => { if (!this.session) this.onEvents(e.filter((x) => x.t === 'say')); }, result: () => {} }, null); }
  quality() { const q = get().settings.quality; this.ratio = Math.min(devicePixelRatio, { basse: 0.8, moyenne: 1.25, haute: 2 }[q]); this.gl.shadowMap.enabled = q !== 'basse'; this.scene.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) m.needsUpdate = true; }); this.resize(); }
  private resize() { this.gl.setPixelRatio(this.ratio); this.gl.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }

  /** Branche une partie (locale ou en ligne), ou revient à la vitrine du menu. */
  attach(s: Session | null) { this.session = s; this.clear(); if (!s) this.demo = this.newDemo(); }
  clear() { this.frames = []; this.pending = []; this.outbox = []; this.snap = null; this.me = null; this.offset = 0; this.wasLock = false; for (const a of this.actors.values()) a.v.dispose(); this.actors.clear(); for (const b of this.bubbles.values()) b.el.remove(); this.bubbles.clear(); for (const t of this.tags.values()) t.remove(); this.tags.clear(); }

  onSnap(s: Snap) {
    const t = s.t * DT, e = new Map<number, number[]>(); for (let i = 0; i < s.e.length; i += STRIDE) e.set(s.e[i], s.e.slice(i, i + STRIDE)); const est = t - performance.now() / 1000; this.offset = this.frames.length ? Math.max(this.offset - 0.002, Math.min(est, this.offset + 0.05)) : est; if (Math.abs(est - this.offset) > 1) { this.offset = est; this.frames = []; }
    this.frames.push({ t, e }); while (this.frames.length > 12) this.frames.shift(); const first = !this.me; this.snap = s; this.me = s.me;
    if (s.me) {
      const m = s.me, old = new THREE.Vector3(this.body.x, this.body.y, this.body.z), dx = this.prev.x - old.x, dy = this.prev.y - old.y, dz = this.prev.z - old.z, dw = this.prev.yaw - this.body.yaw; this.pending = this.pending.filter((i) => i.seq > m.seq); const b: Body = { x: m.x, y: m.y, z: m.z, vy: m.vy, yaw: m.yaw };
      if (!m.lock) for (const i of this.pending) stepBody(b, i.mx, i.mz, i.run, i.jump, m.role === 'police', DT, s.cell ? this.open : this.shut); const jump = first || Math.hypot(old.x - b.x, old.z - b.z) > 2.5; if (jump) this.fix.set(0, 0, 0); else this.fix.add(old.sub(new THREE.Vector3(b.x, b.y, b.z))); this.body = b; if (jump || m.lock) this.prev = { ...b }; else this.prev = { ...b, x: b.x + dx, y: b.y + dy, z: b.z + dz, yaw: b.yaw + dw };
      if (first) { this.ctl.yaw = m.yaw; this.ctl.pitch = 0.2; set({ intro: performance.now() }); } if (jump) this.focus.set(b.x, 1.4, b.z);
    }
    const now = performance.now(); if (this.session && (now - this.hudAt > 90 || first)) { this.hudAt = now; const { e: _, ...hud } = s; set({ hud }); }
  }

  onEvents(l: GameEvent[]) {
    for (const e of l) {
      if (e.t === 'say') this.say(e.id, e.text); else if (e.t === 'sfx') audio.play(e.s, e.x, e.z); else if (e.t === 'news') toast(e.text, 'news', 4600); else if (e.t === 'toast') { toast(e.text, e.tone ?? 'info', 5200); if (e.tone && e.tone !== 'info') audio.play(e.tone); }
      else { set({ verdict: e }); audio.play(e.ok ? 'good' : 'bad'); setTimeout(() => { if (get().verdict === e) set({ verdict: null }); }, 6500); }
    }
  }
  private say(id: number, text: string) { let b = this.bubbles.get(id); if (!b) { b = { el: document.createElement('div'), until: 0 }; b.el.className = 'bubble'; this.layer.append(b.el); this.bubbles.set(id, b); } b.el.textContent = text; b.until = performance.now() + 2400 + text.length * 45; }

  private place(el: HTMLElement, x: number, y: number, z: number, max: number, hide = true): boolean {
    const p = new THREE.Vector3(x, y, z), d = p.distanceTo(this.cam.position); let ok = d < max; if (ok && hide && rayHit(this.cam.position.x, this.cam.position.z, x, z, this.map.walls, 2) < 1) ok = false; p.project(this.cam); if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.1) ok = false;
    el.style.display = ok ? '' : 'none'; if (ok) { const k = Math.max(0.82, Math.min(1.1, 5 / d)); el.style.transform = `translate(${((p.x + 1) * innerWidth) / 2}px, ${((1 - p.y) * innerHeight) / 2}px) translate(-50%, -100%) scale(${k.toFixed(3)})`; } return ok;
  }

  private frame() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; const st = get(), playing = !!this.session && st.screen === 'game';
    (this.session ?? this.demo).tick(dt); if (playing && this.me) this.predict(dt); this.draw(dt, now, playing); this.camera(dt, now, playing); this.labels(now, playing);
    const f = playing && this.me ? new THREE.Vector3(this.body.x, 0, this.body.z) : new THREE.Vector3(23, 0, 17); const s = this.snap;
    this.world.update(dt, f, { dark: !!s?.dark, cell: !!s?.cell, alarm: !!s?.alarm, dance: !!s?.dance, key: this.me?.keyAt }, playing ? new THREE.Vector3(Math.sin(this.ctl.yaw), 0, Math.cos(this.ctl.yaw)) : null); this.gl.render(this.scene, this.cam);
    // image trop lente : on baisse la résolution avant de perdre en fluidité
    this.fpsN++; this.fpsT += dt; if (this.fpsT > 1) { const fps = this.fpsN / this.fpsT; this.fpsN = this.fpsT = 0; if (Math.abs(fps - st.fps) > 2) set({ fps: Math.round(fps) }); this.slow = fps < 38 ? this.slow + 1 : 0; if (this.slow > 3 && this.ratio > 0.6 && !document.hidden) { this.ratio *= 0.82; this.slow = 0; this.resize(); } }
  }

  private predict(dt: number) {
    const m = this.me!; this.acc = Math.min(this.acc + dt, 0.2);
    while (this.acc >= DT) {
      this.acc -= DT; const r = this.ctl.read(), i: Input = { seq: ++this.seq, mx: Math.round(r.mx * 1000) / 1000, mz: Math.round(r.mz * 1000) / 1000, run: r.run, jump: r.jump }; this.prev = { ...this.body }; if (!m.lock) { stepBody(this.body, i.mx, i.mz, i.run, i.jump, m.role === 'police', DT, this.snap?.cell ? this.open : this.shut); this.pending.push(i); if (this.pending.length > 40) this.pending.shift(); } this.outbox.push(i);
    }
    if (this.outbox.length >= 2) { this.session!.input(this.outbox); this.outbox = []; } this.fix.multiplyScalar(Math.exp(-dt * 11)); if (m.lock !== this.wasLock) { this.wasLock = m.lock; if (m.lock) this.pending = []; }
  }

  private draw(dt: number, now: number, playing: boolean) {
    if (!this.frames.length) return; const T = now / 1000 + this.offset - 0.12; let a = this.frames[0], b = a; for (const f of this.frames) { if (f.t <= T) a = f; b = f; if (f.t > T) break; } const k = b.t > a.t ? Math.max(0, Math.min(1, (T - a.t) / (b.t - a.t))) : 0;
    for (const [id, eb] of b.e) {
      const ea = a.e.get(id) ?? eb; let o = this.actors.get(id); if (!o) { o = { v: new CharacterView(eb[1]), x: ea[2], z: ea[4], speed: 0, seen: 0, lastStep: 0 }; this.scene.add(o.v.group); this.actors.set(id, o); } o.seen = now; o.v.setLook(eb[1]);
      const far = Math.hypot(eb[2] - ea[2], eb[4] - ea[4]) > 1.5, q = far ? 1 : k; let x = ea[2] + (eb[2] - ea[2]) * q, y = ea[3] + (eb[3] - ea[3]) * q, z = ea[4] + (eb[4] - ea[4]) * q, yaw = ea[5] + wrap(eb[5] - ea[5]) * q, anim: Anim = ANIMS[(k > 0.5 ? eb : ea)[6]];
      if (playing && this.me?.id === id) {
        const m = this.me, r = this.acc / DT, B = this.body, P = this.prev; x = P.x + (B.x - P.x) * r + this.fix.x; y = Math.max(0, P.y + (B.y - P.y) * r + this.fix.y); z = P.z + (B.z - P.z) * r + this.fix.z; yaw = P.yaw + wrap(B.yaw - P.yaw) * r;
        if (!m.lock) { const i = this.pending.at(-1); const go = !!i && Math.hypot(i.mx, i.mz) > 0.05; if (B.y > 0.05) anim = 'jump'; else if (go) anim = i!.run ? 'run' : 'walk'; else if (anim === 'walk' || anim === 'run' || anim === 'jump') anim = m.prisoner ? 'sad' : 'idle'; }
      }
      const g = o.v.group, sp = dt > 0 ? Math.hypot(x - o.x, z - o.z) / dt : 0; o.speed += (Math.min(6, sp) - o.speed) * Math.min(1, dt * 12); o.x = x; o.z = z; g.position.set(x, y, z); g.rotation.y += wrap(yaw - g.rotation.y) * Math.min(1, dt * 20);
      const d = Math.hypot(x - this.cam.position.x, z - this.cam.position.z); g.visible = !(playing && this.me?.id === id && this.camD < 0.75); o.v.shadow(d < 13); if (d < 16 || (Math.floor(now / 33) + id) % 2) o.v.update(d < 16 ? dt : dt * 2, anim, o.speed);
      if (playing && d < 9 && (anim === 'walk' || anim === 'run') && now - o.lastStep > (anim === 'run' ? 250 : 420)) { o.lastStep = now; audio.play('step', x, z); }
    }
    for (const [id, o] of this.actors) if (now - o.seen > 400) { o.v.dispose(); this.actors.delete(id); }
    const scr = get().screen, show = !this.session; this.heroes[0].setLook(get().look); this.heroes.forEach((h, i) => { h.group.visible = show && (scr === 'look' || scr === 'menu' || scr === 'solo' || scr === 'join') && (i === 0 || scr !== 'look'); if (!h.group.visible) return; const t = (now / 1000) % 11; if (scr === 'look') { h.group.position.set(19.8, 0, 16.6); h.group.rotation.y = -Math.PI / 2 + Math.sin(now / 1600) * 0.9; h.update(dt, t < 3.5 ? 'wave' : t < 7 ? 'dance' : 'cheer', 0); } else { const wide = innerWidth > innerHeight; h.group.position.set(i ? 19.75 : 19.5, 0, wide ? (i ? 18.75 : 17.3) : i ? 17.55 : 16.45); h.group.rotation.y = -Math.PI / 2 + (i ? 0.3 : -0.12); h.update(dt, i ? (t < 6 ? 'angry' : 'point') : t < 4 ? 'wave' : t < 8 ? 'laugh' : 'dance', 0); } });
  }

  private camera(dt: number, now: number, playing: boolean) {
    const c = this.cam;
    if (!playing || !this.me) { const s = get().screen, w = innerWidth > innerHeight, t = now / 1000, look = s === 'look'; const p = look ? new THREE.Vector3(17.2, 1.35, w ? 15.9 : 16.6) : new THREE.Vector3(16.9, 1.5 + Math.sin(t * 0.4) * 0.05, (w ? 17.1 : 17) + Math.sin(t * 0.25) * 0.18), to = look ? new THREE.Vector3(19.8, w ? 0.98 : 0.55, w ? 15.9 : 16.6) : new THREE.Vector3(22, w ? 1.55 : 0.75, w ? 17.0 : 17); c.position.lerp(p, 1 - Math.exp(-dt * 5)); if (c.position.distanceTo(p) > 4) c.position.copy(p); c.fov = w ? 50 : 64; c.updateProjectionMatrix(); c.lookAt(to); return; }
    const a = this.actors.get(this.me.id); if (a) this.focus.lerp(a.v.group.position.clone().setY(a.v.group.position.y * 0.6 + 1.42), 1 - Math.exp(-dt * 20)); const { yaw, pitch, aim } = this.ctl, F = this.focus, fx = Math.sin(yaw), fz = Math.cos(yaw), side = aim ? 0.55 : 0.38;
    const s0 = rayHit(F.x, F.z, F.x - fz * side, F.z + fx * side, this.map.boxes, 2, 0.14), tx = F.x - fz * side * s0 * 0.95, tz = F.z + fx * side * s0 * 0.95, D = aim ? 1.7 : 3.3, cp = Math.cos(pitch), sp = Math.sin(pitch); let want = D * rayHit(tx, tz, tx - fx * D * cp, tz - fz * D * cp, this.map.boxes, 2, 0.16);
    if (sp > 0.01) want = Math.min(want, (this.map.H - 0.35 - F.y) / sp); if (sp < -0.01) want = Math.min(want, (F.y - 0.2) / -sp); want = Math.max(0.35, want - 0.05); this.camD += (want - this.camD) * (want < this.camD ? 1 : 1 - Math.exp(-dt * 6));
    c.position.set(tx - fx * this.camD * cp, F.y + 0.12 + this.camD * sp, tz - fz * this.camD * cp); c.lookAt(tx + fx * 4 * cp, F.y + 0.12 - sp * 4, tz + fz * 4 * cp); const run = this.pending.at(-1)?.run ? 4 : 0, fov = (aim ? 38 : 60) + run; c.fov += (fov - c.fov) * Math.min(1, dt * 9); c.updateProjectionMatrix(); audio.listen(F.x, F.z, yaw);
  }

  private labels(now: number, playing: boolean) {
    for (const [id, b] of this.bubbles) { const a = this.actors.get(id); if (!a || now > b.until) { b.el.remove(); this.bubbles.delete(id); continue; } const p = a.v.group.position; this.place(b.el, p.x, p.y + (a.v.anim.startsWith('sit') || a.v.anim === 'eat' ? 1.55 : 2.1), p.z, playing ? 11 : 6); }
    const s = this.snap, want = new Map<number, [string, string]>(); if (playing && s && this.me) { for (const [id, n] of s.cops) if (id !== this.me.id) want.set(id, [n, 'cop']); for (const [id, n] of this.me.mates) want.set(id, [n, 'mate']); const e = this.frames.at(-1)?.e; if (e) for (const [id, v] of e) if (v[7] & FLAG.alert) want.set(id, ['!', 'alert']); }
    for (const [id, [n, c]] of want) { let el = this.tags.get(id); if (!el) { el = document.createElement('div'); this.layer.append(el); this.tags.set(id, el); } if (el.textContent !== n) el.textContent = n; el.className = 'tag ' + c; const a = this.actors.get(id); if (!a) { el.style.display = 'none'; continue; } const p = a.v.group.position; this.place(el, p.x, p.y + (this.bubbles.has(id) ? 2.5 : 2), p.z, c === 'mate' ? 40 : 16, c !== 'mate'); } for (const [id, el] of this.tags) if (!want.has(id)) { el.remove(); this.tags.delete(id); }
    const u = this.me?.useAt; if (playing && u && (this.me!.use || this.me!.alt)) this.place(this.marker, u[0], u[1], u[2], 8, false); else this.marker.style.display = 'none';
  }
  /** Pour les tests et les captures : affiche une image à un instant donné. */
  debug() { return { snap: this.snap, me: this.me, body: this.body, info: this.gl.info.render, cam: this.cam, cfg: CFG }; }
}
