import { beauCode, plain, skinOf, type CompteVu, type Lot } from '../shared/krikas';
import { send } from './actions';
import { audio } from './core/audio';
import { get, set, toast } from './core/store';
import { base } from './net/session';

type Rep = { err?: string; on?: boolean; code?: string; compte?: CompteVu; lot?: Lot };
async function api(url: string, body?: object): Promise<{ s: number } & Rep> { const r = await fetch(base() + url, { ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout?.(9000) }); return { s: r.status, ...((await r.json()) as Rep) }; }

/** Au lancement : le serveur a-t-il des krikas, et où en est le compte ? Sans réponse, la boutique reste cachée. */
export async function chargeKrikas() {
  if (__SOLO__) return; try { const r = await api('/api/krikas'); if (!r.on) return; let compte = r.compte!; const code = get().code; if (code) { const c = await api('/api/compte', { code }); if (c.s === 200) compte = c.compte!; else if (c.s === 404) set({ code: '' }); else return; } set({ krikas: true, compte }); habille(); } catch { /* serveur endormi ou hors ligne : on réessaiera en entrant dans un salon */ }
}
/** Un skin qui n'est pas dans le compte ne se porte pas. */
const habille = () => { const s = get(), k = skinOf(s.look); if (k && !s.compte?.own.includes(k.id)) set({ look: plain(s.look) }); };
/** Avant d'entrer dans un salon : le compte est créé tout seul, à la première partie en ligne. */
export async function monCode(): Promise<string> { if (!get().krikas) await chargeKrikas(); if (!get().krikas || get().code) return get().code; try { const r = await api('/api/compte/nouveau', {}); if (r.s === 200) set({ code: r.code!, compte: r.compte! }); } catch { /* on joue sans */ } return get().code; }
export async function recupere(code: string): Promise<string | null> { try { const r = await api('/api/compte', { code }); if (r.s !== 200) return r.err ?? 'Réessaie dans un instant.'; set({ code: r.code!, compte: r.compte!, gain: null }); habille(); audio.play('good'); return null; } catch { return 'Le serveur ne répond pas. Réessaie dans un instant.'; } }
export async function acheteSkin(id: string): Promise<string | null> { try { const r = await api('/api/achat', { code: get().code, skin: id }); if (r.compte) set({ compte: r.compte }); if (r.s !== 200) return r.err ?? 'Réessaie dans un instant.'; audio.play('win'); return null; } catch { return 'Le serveur ne répond pas. Recharge la page pour voir si l’achat est passé.'; } }
/** Rend le lot et le compte à jour ; c'est l'écran qui les montre, une fois la roue arrêtée. */
export async function tirage(): Promise<{ err: string } | { lot: Lot; compte: CompteVu }> { try { const r = await api('/api/tirage', { code: get().code }); if (r.s === 200) return { lot: r.lot!, compte: r.compte! }; if (r.compte) set({ compte: r.compte }); return { err: r.err ?? 'Réessaie dans un instant.' }; } catch { return { err: 'Le serveur ne répond pas. Recharge la page pour voir si le tirage est passé.' }; } }
export function porte(look: number) { set({ look }); send('look', look); }
export const copieCode = () => navigator.clipboard?.writeText(beauCode(get().code)).then(() => true).catch(() => false) ?? Promise.resolve(false);
export function recuGain(g: import('../shared/krikas').Gain) { set({ gain: g, compte: g.compte }); for (const n of g.won) toast(`Nouveau skin débloqué : ${n} !`, 'good', 6000); }
