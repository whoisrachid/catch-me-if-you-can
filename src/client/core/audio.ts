import { get } from './store';

/** Les bruitages sont synthétisés et la musique est originale : aucun droit à payer, aucun bruit de fond. */
class Audio {
  private c: AudioContext | null = null; private mus!: GainNode; private fx!: GainNode; private noise!: AudioBuffer; private song: AudioBufferSourceNode | null = null; /** la fin de manche accélère un peu */ rate = 1; mode: 'menu' | 'game' | 'off' = 'menu'; /** ambiance de la map */ mood: 'musee' | 'calme' | 'marche' | 'fete' = 'musee'; /** baisse la musique quand quelqu'un parle */ duck = 1; private lx = 0; private lz = 0; private ry = 0;
  unlock() {
    if (this.c) { void this.c.resume(); return; } const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return; const c = (this.c = new C()); const comp = c.createDynamicsCompressor(); comp.connect(c.destination);
    this.mus = c.createGain(); this.fx = c.createGain(); this.mus.connect(comp); this.fx.connect(comp); this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    void this.load(c); setInterval(() => { if (c.state === 'running') this.music(); }, 150);
  }
  /** Coupe le son quand le jeu passe en arrière-plan : moins de batterie. */
  sleep(on: boolean) { if (this.c) void (on ? this.c.suspend() : this.c.resume()); }
  /** Le même contexte sert aux bruitages et à la voix. */
  context() { this.unlock(); return this.c; }
  listen(x: number, z: number, yaw: number) { this.lx = x; this.lz = z; this.ry = yaw; }
  private tone(f: number, t: number, d: number, v: number, type: OscillatorType = 'sine', to?: number, out: AudioNode = this.fx) { const c = this.c!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02); }
  private hiss(t: number, d: number, v: number, f: number, out: AudioNode = this.fx, type: BiquadFilterType = 'bandpass') { const c = this.c!, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.8); s.stop(t + d); }
  /** Musique originale (tools/musique.py), chargée après le premier toucher. Elle boucle entre deux points, sans coupure. */
  private async load(c: AudioContext) {
    try { const raw = atob((await import('../assets/musique.mp3?inline')).default.split(',')[1]), b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); const s = (this.song = c.createBufferSource()); s.buffer = await new Promise<AudioBuffer>((ok, no) => { void c.decodeAudioData(b.buffer, ok, no); }); s.loop = true; s.loopStart = 0.12; s.loopEnd = 0.12 + (24 * 4 * 60) / 100; s.connect(this.mus); s.start(0, 0.12); } catch (e) { console.warn('musique indisponible', e); }
  }
  private music() {
    const c = this.c!, S = get().settings, v = this.mode === 'off' ? 0 : this.mode === 'menu' ? 0.75 : { musee: 0.38, calme: 0.26, marche: 0.38, fete: 0.6 }[this.mood]; this.mus.gain.setTargetAtTime(S.music * this.duck * v, c.currentTime, 0.4); this.fx.gain.value = S.sound; this.song?.playbackRate.setTargetAtTime(this.mode === 'game' ? this.rate : 1, c.currentTime, 0.5);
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
      case 'klaxon': for (const a of [0, 0.22, 0.44]) { T(392, a, a > 0.4 ? 0.7 : 0.15, 0.2, 'square'); T(494, a, a > 0.4 ? 0.7 : 0.15, 0.2, 'square'); } break; case 'pouet': for (const a of [0, 0.17]) { T(620, a, 0.12, 0.16, 'square', 590); T(780, a, 0.12, 0.1, 'square', 745); } break; case 'crisse': T(1500, 0, 0.55, 0.05, 'sawtooth', 900); H(0, 0.5, 0.18, 2400); break; case 'boum': T(110, 0, 0.3, 0.7, 'sine', 40); H(0, 0.12, 0.4, 500); break; case 'balle': T(170, 0, 0.12, 0.5, 'sine', 85); H(0, 0.05, 0.3, 1400); break; case 'pousse': T(240, 0, 0.12, 0.4, 'triangle', 90); H(0, 0.1, 0.35, 1100); break; case 'mega': T(90, 0, 0.7, 0.8, 'sine', 30); [523, 784, 1046].forEach((f, i) => T(f, i * 0.07, 0.4, 0.22, 'square')); break;
      case 'miam': H(0, 0.05, 0.35, 700); T(190, 0, 0.07, 0.3, 'triangle', 130); H(0.09, 0.05, 0.25, 900); break; case 'glisse': T(900, 0, 0.45, 0.25, 'sine', 260); H(0.1, 0.25, 0.2, 1500); break;
      case 'camera': H(0, 0.05, 0.5, 4000); H(0.09, 0.08, 0.5, 3000); break; case 'pigeon': for (let i = 0; i < 8; i++) { H(i * 0.09, 0.06, 0.4, 1300); if (i % 3 === 0) T(330, i * 0.09, 0.2, 0.2, 'sine', 270); } break;
      case 'start': [392, 392, 587].forEach((f, i) => T(f, i * 0.16, 0.3, 0.3, 'square')); break; case 'good': T(660, 0, 0.12, 0.2, 'triangle'); T(990, 0.1, 0.22, 0.2, 'triangle'); break; case 'bad': T(260, 0, 0.18, 0.26, 'sawtooth', 180); break;
      case 'win': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => { T(f, i * 0.13, 0.35, 0.26, 'triangle'); T(f / 2, i * 0.13, 0.3, 0.18, 'square'); }); break; case 'lose': [440, 415, 392, 330].forEach((f, i) => T(f, i * 0.28, 0.5, 0.26, 'sawtooth', f * 0.94)); break;
    }
  }
}
export const audio = new Audio();
