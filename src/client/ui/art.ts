import { emoOf, skinOf } from '../../shared/krikas';
import type { MiniId } from '../../shared/minis';
/** Visuels des menus, tirés des vrais personnages et décors du jeu. */
const files = import.meta.glob('../assets/menu/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const at = (n: string) => files[`../assets/menu/${n}.webp`];
export type GameId = MiniId | 'cache';
export const panelArt = (g: GameId) => at(g);
export const softArt = (g: GameId) => at('fond-' + g);
/** Image d'une emote achetée. */
export const geste = (i: number) => at('e-' + emoOf(i)!.id);
/** Portrait d'un personnage d'après son look. */
export const face = (look: number) => (skinOf(look) ? at('s-' + skinOf(look)!.id) : at('p' + (look >> 2 < 12 ? look >> 2 : 13)));
