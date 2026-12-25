/**
 * Voix compressée (ADPCM IMA, 16 kHz, 4 bits) : 8 Ko par seconde de parole, rien pendant les silences.
 * Le calcul est minuscule et marche sur tous les navigateurs, même sur un petit téléphone.
 * Chaque paquet se décode seul : en perdre un ne gêne pas les suivants.
 */
/** Au salon, les voix sont numérotées à partir d'ici ; en partie, c'est le numéro du personnage. */
export const VOICE_SALON = 1000;
export const VOICE_RATE = 16000, VOICE_SAMPLES = 960; // 60 ms par paquet
export const VOICE_BYTES = 4 + VOICE_SAMPLES / 2, VOICE_SPEAKERS = 3;
const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const MOVE = [-1, -1, -1, -1, 2, 4, 6, 8];
const next = (p: number, i: number, c: number): [number, number] => { const s = STEP[i]; let d = s >> 3; if (c & 1) d += s >> 2; if (c & 2) d += s >> 1; if (c & 4) d += s; return [Math.max(-32768, Math.min(32767, c & 8 ? p - d : p + d)), Math.max(0, Math.min(88, i + MOVE[c & 7]))]; };

export class VoiceEncoder {
  private p = 0; private i = 0;
  encode(x: Float32Array): Uint8Array {
    const out = new Uint8Array(4 + (x.length >> 1)); let p = this.p, i = this.i; out[0] = p & 255; out[1] = (p >> 8) & 255; out[2] = i;
    for (let n = 0; n < x.length; n++) { const v = Math.max(-32768, Math.min(32767, Math.round(x[n] * 32767))), s = STEP[i]; let d = v - p, c = 0; if (d < 0) { c = 8; d = -d; } if (d >= s) { c |= 4; d -= s; } if (d >= s >> 1) { c |= 2; d -= s >> 1; } if (d >= s >> 2) c |= 1; [p, i] = next(p, i, c); out[4 + (n >> 1)] |= n & 1 ? c << 4 : c; }
    this.p = p; this.i = i; return out;
  }
}
export function decodeVoice(b: Uint8Array): Float32Array {
  let p = ((b[0] | (b[1] << 8)) << 16) >> 16, i = Math.min(88, b[2]); const out = new Float32Array((b.length - 4) * 2);
  for (let n = 0; n < out.length; n++) { const c = n & 1 ? b[4 + (n >> 1)] >> 4 : b[4 + (n >> 1)] & 15; [p, i] = next(p, i, c); out[n] = p / 32768; } return out;
}
