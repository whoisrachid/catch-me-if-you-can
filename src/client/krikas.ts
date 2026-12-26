import { isMini } from '../shared/minis';
import { LIBRES } from '../shared/types';
import { beauCode, emoOf, plain, skinOf, type CompteVu, type Lot } from '../shared/krikas';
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
/* ————— Emotes : huit places dans la roulette, à remplir comme on veut ————— */
export const aMoi = (i: number, emos?: string[]) => i < LIBRES || !!emos?.includes(emoOf(i)?.id ?? '');
/** La roulette telle qu'elle marche ici et maintenant : une emote perdue de vue, ou coupée au cache-cache, laisse sa place à une emote gratuite. */
export function roulette(roue: number[], emos: string[] | undefined, cache = false): number[] { const R = roue.map((i) => (aMoi(i, emos) && !(cache && i >= LIBRES) ? i : -1)), reste = Array.from({ length: LIBRES }, (_, i) => i).filter((i) => !R.includes(i)); return R.map((i) => (i < 0 ? reste.shift()! : i)); }
export const auCache = (s: { screen: string; map: string }) => s.screen === 'game' && !isMini(s.map);
export const maRoulette = () => { const s = get(); return roulette(s.roue, s.compte?.emos, auCache(s)); };
/** Range une emote à une place ; si elle est déjà ailleurs, les deux s'échangent. */
export function range(i: number, place: number) { const s = get(), R = roulette(s.roue, s.compte?.emos), j = R.indexOf(i); if (j >= 0) R[j] = R[place]; R[place] = i; set({ roue: R }); }
/** Achat : elle prend tout de suite la place d'une emote gratuite, pour servir dès la prochaine partie. */
export async function acheteEmote(i: number): Promise<string | null> { const e = await acheteSkin(emoOf(i)!.id); if (e) return e; const R = roulette(get().roue, get().compte?.emos), j = [2, 1, 6, 5, 7, 4, 3, 0].map((x) => R.indexOf(x)).find((x) => x >= 0); if (!R.includes(i) && j !== undefined) range(i, j); return null; }
/** Ouvre « Mon perso » au bon tiroir. */
export const vestiaire = () => set({ screen: 'look', tiroir: skinOf(get().look) ? 'skins' : 'perso' });
export function porte(look: number) { set({ look }); send('look', look); }
export const copieCode = () => navigator.clipboard?.writeText(beauCode(get().code)).then(() => true).catch(() => false) ?? Promise.resolve(false);
export function recuGain(g: import('../shared/krikas').Gain) { set({ gain: g, compte: g.compte }); for (const n of g.won) toast(`Nouveau skin débloqué : ${n} !`, 'good', 6000); }
