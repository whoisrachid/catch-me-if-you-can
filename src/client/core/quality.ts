import { get, set } from './store';

/** Niveaux de détail, du plus léger au plus beau. Les règles et la distance de vue sont les mêmes pour tous. */
export type Tier = 'eco' | 'basse' | 'moyenne' | 'haute';
export type Gfx = 'auto' | Tier;
export interface Profile { pixels: number; dpr: number; shadow: 0 | 1024 | 2048; low: boolean; simple: boolean; aa: boolean; fps: number; tex: number }
export const PROFILES: Record<Tier, Profile> = {
  eco: { pixels: 330e3, dpr: 1.25, shadow: 0, low: true, simple: true, aa: false, fps: 30, tex: 0.5 },
  basse: { pixels: 620e3, dpr: 1.5, shadow: 0, low: true, simple: true, aa: false, fps: 60, tex: 0.5 },
  moyenne: { pixels: 1.4e6, dpr: 1.5, shadow: 1024, low: false, simple: false, aa: true, fps: 60, tex: 1 },
  haute: { pixels: 4e6, dpr: 2, shadow: 2048, low: false, simple: false, aa: true, fps: 60, tex: 1 },
};
const ORDER: Tier[] = ['eco', 'basse', 'moyenne', 'haute'];

/** Première estimation d'après l'appareil. Ensuite, c'est la fluidité mesurée qui décide. */
function guess(): Tier {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }, mem = n.deviceMemory ?? 4, cores = n.hardwareConcurrency ?? 4;
  if (n.connection?.saveData) return 'eco';
  if (/iPhone|iPad/.test(n.userAgent) || (/Mac/.test(n.userAgent) && n.maxTouchPoints > 1)) return 'moyenne'; // Safari ne dit rien de la mémoire ; si ça peine, on redescend tout seul
  if (matchMedia('(pointer: coarse)').matches) return mem <= 3 || cores <= 4 ? 'eco' : 'basse';
  return mem <= 2 || cores <= 2 ? 'eco' : mem <= 4 && cores <= 4 ? 'basse' : 'moyenne';
}
export const tier = (): Tier => { const s = get().settings; return s.gfx === 'auto' ? s.learned ?? guess() : s.gfx; };
export const profile = () => PROFILES[tier()];
/** L'appareil peine malgré une image réduite : on descend d'un cran et on s'en souvient. */
export function stepDown(): boolean { const s = get().settings; if (s.gfx !== 'auto') return false; const i = ORDER.indexOf(tier()); if (i <= 0) return false; set({ settings: { ...s, learned: ORDER[i - 1] } }); return true; }
