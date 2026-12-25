import { VOICE_RATE, VOICE_SALON, VOICE_SAMPLES, VoiceEncoder, decodeVoice } from '../../shared/voice';
import { audio } from './audio';
import { get, set, toast } from './store';

const WORKLET = `registerProcessor('mic', class extends AudioWorkletProcessor { constructor(){super();this.b=new Float32Array(1024);this.n=0} process(i){const x=i[0][0];if(x)for(let k=0;k<x.length;k++){this.b[this.n++]=x[k];if(this.n===1024){this.port.postMessage(this.b.slice());this.n=0}}return true} });`;

/**
 * Chat vocal. Au salon, tout le monde s'entend ; en partie, chacun n'entend que son équipe.
 * Le micro est toujours coupé quand on entre dans un salon et ne s'ouvre que sur un geste du joueur.
 * Rien n'est enregistré : la voix passe par le serveur du jeu, qui choisit à qui la transmettre.
 */
class Voice {
  send: (type: string, data?: unknown) => void = () => {};
  private stream: MediaStream | null = null; private node: AudioNode | null = null; private src: MediaStreamAudioSourceNode | null = null; private enc = new VoiceEncoder(); private buf = new Float32Array(VOICE_SAMPLES); private n = 0; private acc = 0; private cnt = 0; private phase = 0;
  private loudUntil = 0; private floor = 0.006; private last: Float32Array | null = null; private lines = new Map<number, { at: number; until: number; prev: number; gain: GainNode }>(); private want = false; private closing = 0;

  constructor() { setInterval(() => this.refresh(), 160); if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) this.close(); }); }

  /** Entrée dans un salon : micro coupé, écoute activée d'office seulement entre amis (salon privé). */
  begin(isPrivate: boolean) { this.close(); this.lines.clear(); set({ hear: isPrivate, muted: [], talking: [], heard: [] }); this.send('vl', isPrivate); }
  /** Du salon à la partie, ou l'inverse : les numéros de voix changent, le micro et l'écoute restent comme on les a laissés. */
  change() { this.lines.clear(); set({ talking: [], heard: [] }); }
  /** On quitte le salon. */
  end() { this.close(); this.lines.clear(); audio.duck = 1; set({ talking: [], heard: [], hear: false }); }
  hear(on: boolean) { set({ hear: on }); this.send('vl', on); if (!on) this.close(); }
  mute(nom: string) { const m = get().muted; set({ muted: m.includes(nom) ? m.filter((x) => x !== nom) : [...m, nom] }); }

  /** Téléphone : un appui ouvre, un appui coupe. */
  toggle() { if (get().mic === 'on' || get().mic === 'ask') this.close(); else void this.open(); }
  /** Ordinateur : on parle tant que la touche est enfoncée. */
  async hold(down: boolean) {
    this.want = down; clearTimeout(this.closing);
    if (down) { await this.open(); if (!this.want) this.pauseMic(); } else this.pauseMic();
  }
  private pauseMic() { if (get().mic !== 'on') return; for (const t of this.stream?.getTracks() ?? []) t.enabled = false; set({ mic: 'off', tx: false }); this.closing = window.setTimeout(() => this.close(), 15000); }

  private async open() {
    if (!get().hear) this.hear(true);
    if (this.stream) { for (const t of this.stream.getTracks()) t.enabled = true; set({ mic: 'on' }); return; }
    if (get().mic === 'ask') return; const md = navigator.mediaDevices, c = audio.context();
    if (!md?.getUserMedia || !c) { toast('Ce navigateur ne donne pas accès au micro. Ouvre le jeu dans Chrome ou Safari.', 'bad', 6000); return; }
    set({ mic: 'ask' });
    try {
      const s = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      if (get().mic !== 'ask' || !get().lobby) { s.getTracks().forEach((t) => t.stop()); return; }
      this.stream = s; s.getTracks()[0].onended = () => this.close(); this.src = c.createMediaStreamSource(s); const mute = c.createGain(); mute.gain.value = 0; mute.connect(c.destination);
      if (c.audioWorklet) { const u = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })); try { await c.audioWorklet.addModule(u); } finally { URL.revokeObjectURL(u); } const w = new AudioWorkletNode(c, 'mic'); w.port.onmessage = (e) => this.feed(e.data, c.sampleRate); this.node = w; }
      else { const p = c.createScriptProcessor(2048, 1, 1); p.onaudioprocess = (e) => this.feed(e.inputBuffer.getChannelData(0), c.sampleRate); this.node = p; }
      if (!this.stream) return; this.src.connect(this.node); this.node.connect(mute); this.n = 0; set({ mic: 'on' });
    } catch (e) { this.close(); const n = (e as Error)?.name; toast(n === 'NotAllowedError' ? 'Micro refusé. Autorise-le dans les réglages du navigateur pour parler.' : n === 'NotFoundError' ? 'Aucun micro trouvé.' : 'Le micro n’a pas pu démarrer.', 'bad', 6000); }
  }
  /** Coupe et rend vraiment le micro : le voyant de l'appareil s'éteint. */
  close() { clearTimeout(this.closing); this.stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); this.stream = null; this.src?.disconnect(); this.node?.disconnect(); this.src = this.node = null; this.last = null; this.loudUntil = 0; if (get().mic !== 'off' || get().tx) set({ mic: 'off', tx: false }); }

  /** Ramène le son à 16 kHz par moyenne, puis découpe en paquets. */
  feed(x: Float32Array, rate: number) {
    if (get().mic !== 'on') return; const r = VOICE_RATE / rate;
    for (let k = 0; k < x.length; k++) { this.acc += x[k]; this.cnt++; this.phase += r; if (this.phase < 1) continue; this.phase -= 1; this.buf[this.n++] = this.acc / this.cnt; this.acc = 0; this.cnt = 0; if (this.n === VOICE_SAMPLES) { this.n = 0; this.packet(this.buf.slice()); } }
  }
  /** N'envoie que si quelqu'un parle vraiment. Le paquet d'avant est joint pour ne pas manger le début des mots. */
  private packet(x: Float32Array) {
    let e = 0; for (const v of x) e += v * v; e = Math.sqrt(e / x.length); const now = performance.now(), loud = e > Math.max(0.008, this.floor * 2.6);
    this.floor += (Math.min(e, 0.05) - this.floor) * (e < this.floor ? 0.3 : 0.01); const was = now < this.loudUntil; if (loud) this.loudUntil = now + 420; const on = now < this.loudUntil; if (get().tx !== on) set({ tx: on });
    if (on) { if (!was && this.last) this.send('v', this.enc.encode(this.last)); this.send('v', this.enc.encode(x)); this.last = null; } else this.last = x;
  }

  /** Un paquet d'un coéquipier : petite réserve de 130 ms pour absorber les à-coups du réseau. */
  receive(id: number, b: Uint8Array) {
    const s = get(), c = audio.context(); if (!s.hear || !c || c.state !== 'running') return; const now = c.currentTime; let l = this.lines.get(id);
    if (!l) { const g = c.createGain(); g.connect(c.destination); this.lines.set(id, (l = { at: 0, until: 0, prev: 0, gain: g })); }
    const name = id >= VOICE_SALON ? s.lobby?.players.find((p) => p.v === id)?.name : [...(s.hud?.me?.mates ?? []), ...(s.hud?.cops ?? [])].find((m) => m[0] === id)?.[1]; if (name && !s.heard.some((h) => h[0] === id)) set({ heard: [...s.heard, [id, name]] });
    l.until = performance.now() + 380; if (name && s.muted.includes(name)) return; l.gain.gain.value = s.settings.voice * 1.25;
    if (l.at < now + 0.02) { l.at = now + 0.13; l.prev = 0; } else if (l.at > now + 0.7) return; // trop de retard : on saute pour rester en direct
    const x = decodeVoice(b), o = c.createBuffer(1, x.length * 2, VOICE_RATE * 2), d = o.getChannelData(0); let p = l.prev; for (let k = 0; k < x.length; k++) { d[k * 2] = (p + x[k]) / 2; d[k * 2 + 1] = x[k]; p = x[k]; } l.prev = p;
    const n = c.createBufferSource(); n.buffer = o; n.connect(l.gain); n.start(l.at); l.at += o.duration;
  }
  private refresh() {
    const s = get(); if (!s.lobby) return; const now = performance.now(), t = [...this.lines].filter(([id, l]) => l.until > now).map(([id]) => s.heard.find((h) => h[0] === id)).filter((h): h is [number, string] => !!h && !s.muted.includes(h[1]));
    audio.duck = t.length || s.tx ? 0.3 : 1; if (t.map((x) => x[0]).join() !== s.talking.map((x) => x[0]).join()) set({ talking: t });
  }
}
export const voice = new Voice();
