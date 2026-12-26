import type { RoadEv } from './boro/road';
import type { Plate } from './garba/yard';
export type Role = 'faux' | 'police';

export const ANIMS = [
  'idle', 'walk', 'run', 'jump', 'look', 'read', 'sit', 'sitread', 'eat', 'talk', 'dance', 'wave', 'laugh',
  'phone', 'panic', 'angry', 'point', 'surprise', 'sleep', 'arrest', 'arrested', 'control', 'cheer', 'photo', 'shop',
  'sad', 'pick', 'listen', 'carry', 'carryrun', 'gobble',
  'e_chaise', 'e_logobi', 'e_grippe', 'e_zaouli', 'e_travail', 'e_mots', 'e_levite', 'e_trone',
] as const;
export type Anim = (typeof ANIMS)[number];
export const animId = (a: Anim) => ANIMS.indexOf(a);

export const FLAG = { prisoner: 1, cop: 2, alert: 4, stunned: 8, out: 16, hang: 32, cornet: 64 };

/** Les huit premières sont à tout le monde ; les suivantes s'achètent (voir EMOS dans krikas.ts, même ordre). On ajoute toujours à la fin. */
export const EMOTES: { anim: Anim; label: string; dur: number }[] = [
  { anim: 'dance', label: 'Danser', dur: 9 },
  { anim: 'talk', label: 'Discuter', dur: 9 },
  { anim: 'phone', label: 'Téléphoner', dur: 9 },
  { anim: 'wave', label: 'Saluer', dur: 2.2 },
  { anim: 'laugh', label: 'Rire', dur: 2.6 },
  { anim: 'panic', label: 'Paniquer', dur: 3 },
  { anim: 'point', label: 'Pointer du doigt', dur: 2.4 },
  { anim: 'angry', label: 'Rouspéter', dur: 2.6 },
  { anim: 'e_chaise', label: 'Chaise du maquis', dur: 60 },
  { anim: 'e_logobi', label: 'Logobi', dur: 12 },
  { anim: 'e_grippe', label: 'Grippe aviaire', dur: 12 },
  { anim: 'e_zaouli', label: 'Pas du Zaouli', dur: 12 },
  { anim: 'e_travail', label: 'Travaillement', dur: 9 },
  { anim: 'e_mots', label: 'C’est doux\u00a0!', dur: 9 },
  { anim: 'e_levite', label: 'Lévitation', dur: 60 },
  { anim: 'e_trone', label: 'Trône du chef', dur: 60 },
];
/** Nombre d'émotes gratuites. */
export const LIBRES = 8;
/** Une emote achetée s'arrête net dès qu'on bouge ou qu'on est bousculé : on ne glisse pas assis sur un trône. */
export const posee = (a: Anim) => a.startsWith('e_');

export const PHRASES = [
  'Y a drap !', 'On est ensemble.', "C'est pas moi !", 'Vieux père, pardon !', 'Tu es suspect hein !',
  'Laisse-moi tranquille.', 'Faut pas gâter mon nom.', "Yashhh j'ai raté!",
];

export interface Input { seq: number; mx: number; mz: number; run: boolean; jump: boolean }

/** Actions ponctuelles envoyées par un client. Le serveur les valide toutes. */
export type Action =
  | { a: 'use' } // touche E
  | { a: 'alt' } // touche F
  | { a: 'emote'; i: number }
  | { a: 'phrase'; i: number }
  | { a: 'answer'; i: number };

export interface Body { x: number; y: number; z: number; vy: number; yaw: number; /** Boro : élan, et fin de l'étourdissement */ vx?: number; vz?: number; stun?: number }

/** Informations privées : envoyées uniquement au joueur concerné. */
export interface Me extends Body {
  id: number; role: Role; seq: number; lock: boolean; prisoner: boolean;
  susp: number; key: boolean; keyAt?: [number, number];
  use?: string; alt?: string; useAt?: [number, number, number];
  q?: { text: string; opts: string[]; left: number };
  prog?: { label: string; p: number };
  mates: [number, string][];
  cool: number; camp: number; clues: string[]; frozen: boolean;
  /** Boro : danse en cours, remontée (de 0 à 1, -1 si on ne pend pas), prise déjà utilisée, place finale. */
  boro?: { dance: boolean; hang: number; used: boolean; rank: number };
  /** Garba : a le plat, mange, danse, piment jusqu'à, points, place, secondes avant que la tantie s'en mêle. */
  garba?: { has: boolean; dash: number; eat: boolean; dance: boolean; hot: number; score: number; rank: number; share: number };
  /** Manawa : attiéké (sur 100), fin du sprint, attente avant le prochain, endroit du parcours, Tantie ressert, a servi un chef, place. */
  manawa?: { att: number; dash: number; cd: number; zone: number; fed: boolean; done: boolean; rank: number };
  /** Gare : danse en cours, quai devant lequel on se tient (-1 si aucun). */
  gare?: { dance: boolean; quai: number; /** à portée de l'étal de la tantie */ etal: boolean };
}

export type Phase = 'mix' | 'play' | 'end';

export interface Snap {
  t: number; ph: Phase; left: number;
  /** 8 nombres par personnage : id, look, x, y, z, yaw, anim, flags. Rien n'y trahit un faux PNJ. */
  e: number[];
  dark: boolean; cell: boolean; alarm: boolean; dance: boolean; alive: number; quota: number; sealed: boolean; pris: string[]; total: number; errs: number; maxErrs: number;
  cops: [number, string][];
  /** Boro : ce qui arrive sur la route. */ boro?: { ev: RoadEv[] };
  /** Garba : bouchées restantes, plat, piments disponibles, classement. */ garba?: { left: number; plate: Plate; pims: boolean[]; top: [number, number][] };
  /** Manawa : tirage des obstacles, qui a servi chaque chef (0 : personne), et par joueur attiéké et service. */ manawa?: { seed: number; chefs: number[]; top: [number, number, number][] };
  /** Gare (lobby) : les jeux à quai et les votes de chacun. */ gare?: { quais: string[]; votes: number[]; /** ballon : x, hauteur, z */ balle: [number, number, number] };
  me: Me | null;
}
export const STRIDE = 8;

export type GameEvent =
  | { t: 'say'; id: number; text: string }
  | { t: 'toast'; text: string; tone?: 'good' | 'bad' | 'info' }
  | { t: 'sfx'; s: string; x: number; z: number }
  | { t: 'news'; text: string }
  | { t: 'verdict'; id: number; q: string; answer: string; ok: boolean };

export interface Score { name: string; role: Role; bot: boolean; caught: boolean; arrests: number; errors: number; rescues: number; points: number; you?: boolean }
export interface Result { winner: Role; reason: string; survivors: number; faux: number; arrests: number; escapes: number; scores: Score[]; /** Minijeux : classement, du premier au dernier */ mini?: { kind: string; winner: number; order: { id: number; name: string; val: string }[]; star?: string } }
