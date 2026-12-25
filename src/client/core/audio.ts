import { get } from './store';

/** Tous les sons sont synthétisés : aucun fichier à télécharger, aucun droit à payer. */
class Audio {
  private c: AudioContext | null = null; private mus!: GainNode; private fx!: GainNode; private noise!: AudioBuffer; private next = 0; private step = 0; mode: 'menu' | 'game' | 'off' = 'menu'; /** ambiance de la map */ mood: 'musee' | 'calme' | 'marche' | 'fete' = 'musee'; private nextAmb = 0; /** baisse la musique quand quelqu'un parle */ duck = 1; private amb: GainNode | null = null; private lx = 0; private lz = 0; private ry = 0;
  unlock() {
    if (this.c) { void this.c.resume(); return; } const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return; const c = (this.c = new C()); const comp = c.createDynamicsCompressor(); comp.connect(c.destination);
    this.mus = c.createGain(); this.fx = c.createGain(); this.mus.connect(comp); this.fx.connect(comp); this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // murmure de foule : bruit filtré qui ondule
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.6; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 1.1; this.amb = c.createGain(); this.amb.gain.value = 0; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.7; lg.gain.value = 120; l.connect(lg).connect(f.frequency); s.connect(f).connect(this.amb).connect(this.fx); s.start(); l.start(); this.next = c.currentTime + 0.1; setInterval(() => { if (c.state === 'running') this.music(); }, 60);
  }
  /** Coupe le son quand le jeu passe en arrière-plan : moins de batterie. */
  sleep(on: boolean) { if (this.c) void (on ? this.c.suspend() : this.c.resume()); }
  /** Le même contexte sert aux bruitages et à la voix. */
  context() { this.unlock(); return this.c; }
  listen(x: number, z: number, yaw: number) { this.lx = x; this.lz = z; this.ry = yaw; }
  private tone(f: number, t: number, d: number, v: number, type: OscillatorType = 'sine', to?: number, out: AudioNode = this.fx) { const c = this.c!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02); }
  private hiss(t: number, d: number, v: number, f: number, out: AudioNode = this.fx, type: BiquadFilterType = 'bandpass') { const c = this.c!, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.8); s.stop(t + d); }
  /** Musique : balafon pentatonique, basse et percussions, sur un tempo dansant. */
  private music() {
    const c = this.c; if (!c) return; const S = get().settings, on = this.mode !== 'off'; this.mus.gain.setTargetAtTime(on ? S.music * this.duck * (this.mode === 'menu' ? 0.55 : { musee: 0.2, calme: 0.09, marche: 0.2, fete: 0.42 }[this.mood]) : 0, c.currentTime, 0.4); this.fx.gain.value = S.sound; this.amb!.gain.setTargetAtTime(this.mode === 'game' ? { musee: 0.05, calme: 0.016, marche: 0.075, fete: 0.08 }[this.mood] : 0.012, c.currentTime, 1);
    if (this.mode === 'game' && c.currentTime > this.nextAmb) { this.nextAmb = c.currentTime + 1.5 + Math.random() * 5; const t = c.currentTime; if (this.mood === 'marche') this.tone(1760, t, 0.09, 0.035, 'square'); else if (this.mood === 'calme') this.hiss(t, 0.16, 0.05, 3400); else if (this.mood === 'fete' && Math.random() < 0.4) for (let i = 0; i < 7; i++) this.tone(900 + (i % 2) * 260, t + i * 0.07, 0.07, 0.03, 'triangle'); }
    const dt = 60 / { musee: 116, calme: 92, marche: 112, fete: 126 }[this.mode === 'game' ? this.mood : 'musee'] / 4; while (this.next < c.currentTime + 0.15) {
      const i = this.step++, t = this.next, b = i % 16, bar = (i >> 4) % 8, N = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5], root = [98, 98, 130.81, 146.83][bar >> 1]; this.next += dt * (i % 2 ? 0.92 : 1.08);
      if (b % 4 === 0) this.tone(120, t, 0.16, 0.5, 'sine', 45, this.mus); if (b === 4 || b === 12 || (bar % 2 && b === 15)) this.hiss(t, 0.11, 0.22, 1900, this.mus); if (b % 2) this.hiss(t, 0.035, 0.09, 7500, this.mus, 'highpass'); if ([3, 6, 11, 14].includes(b)) this.tone(b % 4 === 3 ? 310 : 225, t, 0.1, 0.14, 'triangle', 170, this.mus);
      if ([0, 3, 6, 8, 11, 14].includes(b)) this.tone(root * (b === 14 ? 1.5 : 1), t, 0.2, 0.3, 'triangle', undefined, this.mus);
      const mel = [[4, -1, 3, 4, -1, 2, -1, 3, 1, -1, 2, -1, 0, -1, 1, -1], [4, -1, 5, 4, -1, 3, -1, 4, 2, -1, 3, 2, -1, 1, 0, -1], [5, -1, 4, 5, -1, 7, -1, 5, 4, -1, 3, -1, 4, -1, 2, -1], [2, 3, -1, 4, -1, 3, 2, -1, 1, -1, 0, -1, -1, 1, 2, -1]][bar % 4][b];
      if (mel >= 0 && bar < 7) { const f = N[mel]; this.tone(f, t, 0.24, 0.17, 'sine', undefined, this.mus); this.tone(f * 3.93, t, 0.06, 0.05, 'sine', undefined, this.mus); }
    }
  }
  play(s: string, x?: number, z?: number) {
    const c = this.c; if (!c || c.state !== 'running') return; const t = c.currentTime + 0.01; let v = 1, out: AudioNode = this.fx;
    if (x !== undefined && z !== undefined && c.createStereoPanner) { const dx = x - this.lx, dz = z - this.lz, d = Math.hypot(dx, dz); v = 1 / (1 + (d / 6) ** 2); if (v < 0.03) v = 0.03; const p = c.createStereoPanner(); p.pan.value = d < 0.5 ? 0 : Math.max(-0.8, Math.min(0.8, (-dx * Math.cos(this.ry) + dz * Math.sin(this.ry)) / d)); p.connect(this.fx); out = p; }
    const T = (f: number, a: number, d: number, g: number, ty: OscillatorType = 'sine', to?: number) => this.tone(f, t + a, d, g * v, ty, to, out), H = (a: number, d: number, g: number, f: number) => this.hiss(t + a, d, g * v, f, out);
    switch (s) {
      case 'click': T(620, 0, 0.07, 0.16, 'triangle', 880); break; case 'step': H(0, 0.05, 0.07, 500 + Math.random() * 300); break;
      case 'whistle': for (let i = 0; i < 9; i++) T(2300 + (i % 2) * 320, i * 0.045, 0.06, 0.16, 'square'); break; case 'check': T(700, 0, 0.1, 0.2, 'square'); T(700, 0.16, 0.1, 0.2, 'square'); break;
      case 'jail': H(0, 0.3, 0.6, 900); T(180, 0, 0.35, 0.5, 'square', 70); T(140, 0.3, 0.3, 0.4, 'square', 60); break; case 'boo': for (let i = 0; i < 4; i++) T(230 - i * 14, i * 0.03, 0.8, 0.14, 'sawtooth', 120); break;
      case 'unlock': [523, 659, 784, 1046].forEach((f, i) => T(f, i * 0.08, 0.25, 0.24, 'triangle')); H(0, 0.2, 0.4, 1800); break; case 'pick': for (let i = 0; i < 12; i++) H(i * 0.28 + Math.random() * 0.1, 0.03, 0.55, 3200); break;
      case 'key': [880, 1174, 1568].forEach((f, i) => T(f, i * 0.07, 0.3, 0.2)); break; case 'cloth': H(0, 0.3, 0.35, 2600); H(0.2, 0.25, 0.3, 3600); break; case 'dark': T(320, 0, 1.1, 0.4, 'sawtooth', 28); break;
      case 'alarm': for (let i = 0; i < 9; i++) { T(880, i, 0.45, 0.2, 'square', 1200); T(1200, i + 0.5, 0.42, 0.2, 'square', 880); } break; case 'huh': T(300, 0, 0.12, 0.3, 'triangle', 420); T(420, 0.13, 0.25, 0.35, 'triangle', 640); break;
      case 'laugh': for (let i = 0; i < 6; i++) T(420 - i * 18, i * 0.12, 0.1, 0.2, 'triangle', 330); break; case 'panic': T(500, 0, 0.7, 0.25, 'sawtooth', 1100); break; case 'dance': case 'ding': [784, 988, 1174, 1568].forEach((f, i) => T(f, i * 0.09, 0.3, 0.2, 'triangle')); break;
      case 'klaxon': for (const a of [0, 0.22, 0.44]) { T(392, a, a > 0.4 ? 0.7 : 0.15, 0.2, 'square'); T(494, a, a > 0.4 ? 0.7 : 0.15, 0.2, 'square'); } break; case 'crisse': T(1500, 0, 0.55, 0.05, 'sawtooth', 900); H(0, 0.5, 0.18, 2400); break; case 'boum': T(110, 0, 0.3, 0.7, 'sine', 40); H(0, 0.12, 0.4, 500); break; case 'pousse': T(240, 0, 0.12, 0.4, 'triangle', 90); H(0, 0.1, 0.35, 1100); break; case 'mega': T(90, 0, 0.7, 0.8, 'sine', 30); [523, 784, 1046].forEach((f, i) => T(f, i * 0.07, 0.4, 0.22, 'square')); break;
      case 'miam': H(0, 0.05, 0.35, 700); T(190, 0, 0.07, 0.3, 'triangle', 130); H(0.09, 0.05, 0.25, 900); break; case 'glisse': T(900, 0, 0.45, 0.25, 'sine', 260); H(0.1, 0.25, 0.2, 1500); break;
      case 'camera': H(0, 0.05, 0.5, 4000); H(0.09, 0.08, 0.5, 3000); break; case 'pigeon': for (let i = 0; i < 8; i++) { H(i * 0.09, 0.06, 0.4, 1300); if (i % 3 === 0) T(330, i * 0.09, 0.2, 0.2, 'sine', 270); } break;
      case 'start': [392, 392, 587].forEach((f, i) => T(f, i * 0.16, 0.3, 0.3, 'square')); break; case 'good': T(660, 0, 0.12, 0.2, 'triangle'); T(990, 0.1, 0.22, 0.2, 'triangle'); break; case 'bad': T(260, 0, 0.18, 0.26, 'sawtooth', 180); break;
      case 'win': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => { T(f, i * 0.13, 0.35, 0.26, 'triangle'); T(f / 2, i * 0.13, 0.3, 0.18, 'square'); }); break; case 'lose': [440, 415, 392, 330].forEach((f, i) => T(f, i * 0.28, 0.5, 0.26, 'sawtooth', f * 0.94)); break;
    }
  }
}
export const audio = new Audio();
