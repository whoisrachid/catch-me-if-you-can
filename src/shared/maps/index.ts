import { biblio } from './biblio';
import { mariage } from './mariage';
import { marche } from './marche';
import { musee } from './musee';
import type { GameMap } from './types';
/** Pour ajouter une map : créer son fichier avec `kit`, puis l'inscrire ici. */
export const MAPS: Record<string, GameMap> = { musee, biblio, marche, mariage };
