import type { Role } from './types';
/** Messages du salon (en dehors de la partie elle-même). */
export interface LobbyPlayer { id: string; name: string; look: number; /** à la gare en ce moment, et non dans un menu ou devant ses résultats */ la: boolean; online: boolean; /** numéro de voix dans le salon, distinct des numéros de personnage */ v: number }
export interface Lobby { code: string; host: string; isPrivate: boolean; /** jeu ou lieu de la manche en cours */ map: string; fill: number; /** lieu du cache-cache, ou 'hasard' */ lieu: string; /** l'hôte n'a pas attendu tout le monde */ force: boolean; players: LobbyPlayer[]; state: 'lobby' | 'count' | 'game'; count: number }
export interface JoinOpts { name: string; look: number; isPrivate?: boolean; /** code secret du compte krikas ; le serveur ne le renvoie à personne */ code?: string }
export interface ChatMsg { from: string; text: string; team?: Role; at?: number }
export interface RoomInfo { code: string; players: number; max: number; map: string }
export const cleanName = (s: unknown) => (typeof s === 'string' ? s.replace(/[\p{C}<>]/gu, '').trim().slice(0, 16) : '') || 'Invité';
export const cleanText = (s: unknown) => (typeof s === 'string' ? s.replace(/\p{C}/gu, '').trim().slice(0, 120) : '');
export const BOT_NAMES = ['Kouadio', 'Awa', 'Serge', 'Mariam', 'Yao', 'Fatou', 'Didier B.', 'Aya', 'Moussa', 'Affoué', 'Ismaël', 'Clarisse', 'Konan', 'Nadège', 'Abou', 'Prisca'];
