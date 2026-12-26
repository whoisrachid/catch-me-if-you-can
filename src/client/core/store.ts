import { useSyncExternalStore } from 'react';
import { isSkin, lisCode, type CompteVu, type Gain } from '../../shared/krikas';
import type { MiniId } from '../../shared/minis';
import type { ChatMsg, Lobby } from '../../shared/protocol';
import { EMOTES, LIBRES, type GameEvent, type Result, type Role, type Snap } from '../../shared/types';

export type Screen = 'menu' | 'solo' | 'join' | 'lobby' | 'game' | 'look' | 'shop' | 'skin' | 'missions' | 'tombola';
export interface Settings { sens: number; music: number; sound: number; gfx: 'auto' | 'eco' | 'basse' | 'moyenne' | 'haute'; learned: 'eco' | 'basse' | 'moyenne' | 'haute' | null; invert: boolean; big: boolean; left: boolean; map: string; voice: number }
export interface Toast { id: number; text: string; tone: 'good' | 'bad' | 'info' | 'news' }
export interface State {
  screen: Screen; busy: string | null; error: string | null; name: string; look: number; settings: Settings; lobby: Lobby | null; myId: string; hud: Omit<Snap, 'e'> | null; result: Result | null;
  toasts: Toast[]; verdict: Extract<GameEvent, { t: 'verdict' }> | null; chat: ChatMsg[]; paused: boolean; credits: boolean; board: boolean; panel: 'emotes' | 'phrases' | null; typing: boolean; /** roulette tactile : direction visée (-1 si aucune), ou laissée ouverte */ wheel: { kind: 'emotes' | 'phrases'; i: number; open: boolean } | null; solo: boolean; soloRole: Role | null; touch: boolean; settingsOpen: boolean; intro: number; offline: boolean; fps: number; map: string; plan: boolean; /** minijeu choisi pour l'entraînement */ mini: MiniId | null; /** nombre de bots à l'entraînement */ bots: number; /** voix d'équipe */ hear: boolean; mic: 'off' | 'ask' | 'on'; tx: boolean; talking: [number, string][]; heard: [number, string][]; muted: string[];
  /** krikas : le serveur a une base ; compte du joueur et son code secret ; gains de la dernière manche ; skin regardé, et sa danse */ krikas: boolean; compte: CompteVu | null; code: string; gain: Gain | null; skin: string; /** emote regardée en boutique (numéro), à la place d'un skin */ emo: number | null; rayon: 'skins' | 'emotes'; tiroir: 'perso' | 'skins' | 'emotes'; /** les huit places de la roulette des emotes */ roue: number[]; danse: boolean; codeOpen: boolean;
  /** qualité de la connexion : aller-retour en ms, -1 si plus rien n'arrive, null hors ligne ; joueurs présents en ce moment ; jeux déjà expliqués ; explication ouverte */ ping: number | null; enLigne: number | null; vus: string[]; aide: MiniId | 'cache' | null; /** code reçu dans un lien d'invitation */ invite: string;
}
const read = () => { try { return JSON.parse(localStorage.getItem('woyo') ?? '{}'); } catch { return {}; } };
const saved = read();
if (saved.settings && !['musee', 'biblio', 'marche', 'mariage'].includes(saved.settings.map)) delete saved.settings.map;
/** Huit numéros d'emotes connus et tous différents, sinon la roulette de départ. */
const roueSure = (r: unknown): number[] => (Array.isArray(r) && r.length === LIBRES && new Set(r).size === LIBRES && r.every((i) => Number.isInteger(i) && EMOTES[i]) ? r : EMOTES.slice(0, LIBRES).map((_, i) => i));
let s: State = {
  screen: 'menu', busy: null, error: null, name: typeof saved.name === 'string' ? saved.name : '', look: Number.isInteger(saved.look) && ((saved.look >= 0 && saved.look < 48) || isSkin(saved.look)) ? saved.look : 0,
  settings: { sens: 1, music: 0.5, sound: 0.8, gfx: 'auto', learned: null, invert: false, big: false, left: false, map: 'musee', voice: 0.9, ...(saved.settings ?? {}) }, lobby: null, myId: '', hud: null, result: null, toasts: [], verdict: null, chat: [], paused: false, credits: false, board: false, panel: null, typing: false, wheel: null, solo: false, soloRole: null,
  touch: matchMedia('(pointer: coarse)').matches, settingsOpen: false, intro: 0, offline: false, fps: 60, map: 'musee', plan: false, mini: 'boro', bots: 8, hear: false, mic: 'off', tx: false, talking: [], heard: [], muted: [], krikas: false, compte: null, code: lisCode(saved.code), gain: null, skin: 'gbaka', emo: null, rayon: 'skins', tiroir: 'perso', roue: roueSure(saved.roue), danse: false, codeOpen: false, ping: null, enLigne: null, vus: Array.isArray(saved.vus) ? saved.vus.filter((x: unknown) => typeof x === 'string') : [], aide: null, invite: '',
};
const subs = new Set<() => void>();
export const get = () => s;
export const set = (p: Partial<State>) => { s = { ...s, ...p }; if (p.name !== undefined || p.look !== undefined || p.code !== undefined || p.settings || p.vus || p.roue) try { localStorage.setItem('woyo', JSON.stringify({ name: s.name, look: s.look, code: s.code, settings: s.settings, vus: s.vus, roue: s.roue })); } catch { /* stockage indisponible : sans gravité */ } subs.forEach((f) => f()); };
export const useStore = <T,>(f: (s: State) => T): T => useSyncExternalStore((c) => { subs.add(c); return () => subs.delete(c); }, () => f(s));
let n = 0;
export const toast = (text: string, tone: Toast['tone'] = 'info', ms = 4200) => { const id = ++n; set({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }); setTimeout(() => set({ toasts: s.toasts.filter((t) => t.id !== id) }), ms); };
