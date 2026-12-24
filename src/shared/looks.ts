/** Un look = archétype * 4 + variante de couleur. Les policiers ont leur propre archétype. */
export const ARCHETYPES = [
  { key: 'gars', name: 'Le gars du quartier' },
  { key: 'commercante', name: 'La commerçante' },
  { key: 'vieux', name: 'Le vieux père' },
  { key: 'sportif', name: 'Le jeune sportif' },
  { key: 'alloco', name: "Le vendeur d'alloco" },
  { key: 'mecano', name: 'Le mécanicien' },
  { key: 'etudiante', name: "L'étudiante" },
  { key: 'chauffeur', name: 'Le chauffeur' },
  { key: 'prof', name: 'Le professeur' },
  { key: 'tantie', name: 'La tantie élégante' },
  { key: 'artiste', name: "L'artiste" },
  { key: 'touriste', name: 'Le touriste' },
  { key: 'guide', name: 'La guide' },
  { key: 'police', name: 'Le Limier' },
  { key: 'mariee', name: 'La mariée' },
  { key: 'marie', name: 'Le marié' },
] as const;
export const VARIANTS = 4;
export const PLAYABLE = 12; // les 12 premiers archétypes sont jouables
export const GUIDE_LOOK = 12 * VARIANTS;
export const BRIDE = 14 * VARIANTS, GROOM = 15 * VARIANTS;
export const COP_LOOK = 13 * VARIANTS;
