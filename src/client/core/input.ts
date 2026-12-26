import { get, set } from './store';
import { audio } from './audio';
import { maRoulette } from '../krikas';
import { voice } from './voice';
import type { Action } from '../../shared/types';

/** Clavier, souris et tactile. On lit la position des touches : ZQSD et WASD marchent tous les deux. */
export class Controls {
  keys = new Set<string>(); yaw = 0; pitch = 0.18; /** dernière fois que le joueur a tourné la caméra lui-même */ turnedAt = 0; joy = { x: 0, y: 0 }; touchRun = false; jumpAt = 0; aim = false; private dragging = false; private pausedAt = 0; locked = false; act: (a: Action) => void = () => {};
  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => this.key(e)); addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'KeyC' && !get().solo) void voice.hold(false); if (e.code === 'Tab') set({ board: false }); }); addEventListener('blur', () => { this.keys.clear(); if (!get().touch && get().mic === 'on') void voice.hold(false); set({ board: false }); });
    el.addEventListener('mousedown', (e) => { const s = get().screen; if ((s !== 'game' && s !== 'lobby') || get().touch) return; audio.unlock(); if (e.button === 2) this.aim = s === 'game'; else if (e.button === 0) { this.dragging = true; if (s === 'game') this.grab(); /* à la gare, la souris reste libre pour les boutons */ } });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.aim = false; else this.dragging = false; }); el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('touchstart', () => { if (!get().touch) set({ touch: true }); }, { passive: true }); addEventListener('keydown', (e) => { if (get().touch && e.code.startsWith('Key') && (e.target as HTMLElement)?.tagName !== 'INPUT') set({ touch: false }); });
    addEventListener('mousemove', (e) => { if ((get().screen === 'game' || get().screen === 'lobby') && (this.locked || this.dragging)) this.look(e.movementX, e.movementY); });
    document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === el; if (this.locked && !l && get().screen === 'game' && !get().typing && !get().result && !get().panel && !get().paused && !get().aide && get().mic !== 'ask') { this.pausedAt = performance.now(); set({ paused: true }); } this.locked = l; });
  }
  look(dx: number, dy: number, k = 1) { if (Math.abs(dx) > 0.5) this.turnedAt = performance.now(); const s = get().settings, v = 0.0024 * s.sens * k * (this.aim ? 0.5 : 1); this.yaw -= Math.max(-200, Math.min(200, dx)) * v; this.pitch = Math.max(-0.75, Math.min(1.05, this.pitch + dy * v * (s.invert ? -1 : 1))); }
  /** Capture la souris ; si le navigateur refuse, on tourne la caméra en glissant. */
  grab() { if (get().touch) return; try { const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* glisser pour tourner */ } }
  release() { if (document.pointerLockElement) document.exitPointerLock(); this.keys.clear(); this.aim = false; }
  private key(e: KeyboardEvent) {
    const s = get(), gare = s.screen === 'lobby'; if ((s.screen !== 'game' && !gare) || (e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return;
    if (gare && (s.settingsOpen || s.board || s.codeOpen)) return; if (gare && e.code === 'Escape') { set({ panel: null }); return; }
    if (e.code === 'Escape') { if (performance.now() - this.pausedAt < 300) return; this.pausedAt = performance.now(); this.release(); set({ paused: !s.paused, panel: null, settingsOpen: false }); return; } if (s.paused || s.result) return; this.keys.add(e.code); const n = /^(Digit|Numpad)([1-8])$/.exec(e.code);
    if (n) { const i = +n[2] - 1; if (s.hud?.me?.q) { if (i < 3) this.act({ a: 'answer', i }); } else if (s.panel === 'phrases') { this.act({ a: 'phrase', i }); set({ panel: null }); } else { this.act({ a: 'emote', i: maRoulette()[i] }); set({ panel: null }); } }
    else if (e.code === 'KeyE') this.act({ a: 'use' }); else if (e.code === 'KeyF') this.act({ a: 'alt' }); else if (e.code === 'Space') this.jumpAt = performance.now(); else if (e.code === 'Tab') { if (!gare) set({ board: true }); }
    else if (e.code === 'KeyH' && !gare) { const h = s.hud, j = !h?.me ? null : h.boro ? 'boro' : h.garba ? 'garba' : h.manawa ? 'manawa' : 'cache'; if (j) set({ aide: j, panel: null }); }
    else if (e.code === 'KeyC' && !s.solo) void voice.hold(true);
    else if (e.code === 'KeyT') set({ panel: s.panel === 'emotes' ? null : 'emotes' }); else if (e.code === 'KeyV') set({ panel: s.panel === 'phrases' ? null : 'phrases' }); else if (e.code === 'Enter' && !s.solo) { e.preventDefault(); set({ typing: true, panel: null }); this.release(); }
  }
  /** Direction voulue dans le monde, selon l'orientation de la caméra. */
  read() {
    const s = get(); if (s.paused || s.typing || s.result || s.aide || (s.settingsOpen && s.screen === 'lobby')) return { mx: 0, mz: 0, run: false, jump: false }; const k = this.keys, d = (...c: string[]) => c.some((x) => k.has(x)) ? 1 : 0;
    const f = d('KeyW', 'ArrowUp') - d('KeyS', 'ArrowDown') - this.joy.y, r = d('KeyD', 'ArrowRight') - d('KeyA', 'ArrowLeft') + this.joy.x, S = Math.sin(this.yaw), C = Math.cos(this.yaw), l = Math.hypot(f, r), n = l > 0.15 ? 1 / l : 0;
    const jump = performance.now() - this.jumpAt < 120; if (jump) this.jumpAt = 0; return { mx: (S * f - C * r) * n, mz: (C * f + S * r) * n, run: !!d('ShiftLeft', 'ShiftRight') || this.touchRun, jump };
  }
}
