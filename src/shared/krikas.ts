/** Les krikas : la monnaie du jeu. Elle se gagne en jouant en ligne, jamais avec de l'argent, et ne donne aucun avantage. */
import type { MiniId } from './minis';
import { LIBRES } from './types';

/* ————— Skins ————— */
export type Tier = 0 | 1 | 2;
export const TIERS = ['Simple', 'Rare', 'Légendaire'];
export interface Skin { id: string; name: string; tier: Tier; /** prix en krikas ; 0 : ne s'achète pas */ price: number; /** victoires à atteindre pour l'obtenir */ wins?: number; say: string; what: string; /** look ordinaire porté là où un skin trahirait le joueur */ base: number }
/** L'ordre fait foi : un skin est transmis comme un look, à partir de 64. On ajoute toujours à la fin. */
export const SKINS: Skin[] = [
  { id: 'complet', name: 'Pagne complet', tier: 0, price: 300, say: 'Même tissu en haut, même tissu en bas.', what: 'Chemise et pantalon taillés dans le même pagne.', base: 0 },
  { id: 'bazin', name: 'Bazin du dimanche', tier: 0, price: 300, say: 'Faut pas me salir, c’est repassé.', what: 'Le grand bazin bleu des jours de fête.', base: 9 },
  { id: 'manawa', name: 'Manawa', tier: 0, price: 500, say: 'Chef, y’a l’attiéké qui arrive\u00a0!', what: 'La combinaison et le casque du chantier.', base: 21 },
  { id: 'poulet', name: 'Poulet braisé', tier: 1, price: 1500, say: 'Attention, c’est chaud\u00a0!', what: 'Un poulet entier sur la tête. Personne ne demande pourquoi.', base: 16 },
  { id: 'supporter', name: 'Supporter', tier: 1, price: 1500, say: 'On est là, on est là\u00a0!', what: 'La tête d’éléphant, l’écharpe et le maillot.', base: 13 },
  { id: 'dore', name: 'Chef doré', tier: 1, price: 2000, say: 'Le chantier, c’est moi.', what: 'Casque en or, chaîne en or, gilet en or.', base: 33 },
  { id: 'gbaka', name: 'Homme gbaka', tier: 2, price: 5000, say: 'Y’a une place, montez\u00a0!', what: 'Quand il danse, il klaxonne et il tourne sur lui-même.', base: 0 },
  { id: 'roi', name: 'Roi du coupé-décalé', tier: 2, price: 0, wins: 25, say: 'La couronne, ça se gagne.', what: 'Quand il danse, il saute et il tourne, cape au vent.', base: 1 },
];
export const SKIN0 = 64;
export const isSkin = (look: number) => look >= SKIN0 && look < SKIN0 + SKINS.length;
export const skinOf = (look: number): Skin | undefined => SKINS[look - SKIN0];
export const skinLook = (id: string) => SKIN0 + SKINS.findIndex((s) => s.id === id);
/** Au cache-cache, un skin désignerait le joueur au milieu des visiteurs : il reprend un look ordinaire. */
export const plain = (look: number) => skinOf(look)?.base ?? look;

/* ————— Emotes : dans le même ordre que EMOTES, à partir de LIBRES ————— */
export interface Emo { id: string; tier: Tier; price: number; say: string; what: string }
export const EMOS: Emo[] = [
  { id: 'chaise', tier: 0, price: 400, say: 'Je bouge plus d’ici.', what: 'La chaise blanche du maquis et un verre bien frais.' },
  { id: 'logobi', tier: 0, price: 600, say: 'Regarde les gros bras\u00a0!', what: 'Le pas des costauds, une pose à chaque temps.' },
  { id: 'grippe', tier: 1, price: 1500, say: 'Ça me prend partout\u00a0!', what: 'La danse qui secoue comme un poulet, plumes comprises.' },
  { id: 'zaouli', tier: 1, price: 1800, say: 'Tu vois mes pieds\u00a0? Moi non plus.', what: 'Les pas les plus rapides du pays, en hommage aux danseurs gouro.' },
  { id: 'travail', tier: 1, price: 2000, say: 'C’est moi qui régale\u00a0!', what: 'Une pluie de billets. C’est pour le style, tes krikas ne bougent pas.' },
  { id: 'mots', tier: 2, price: 3000, say: 'Quand c’est doux, faut le dire.', what: '«\u00a0C’est doux\u00a0!\u00a0» s’écrit en grand au-dessus de toi.' },
  { id: 'levite', tier: 2, price: 3500, say: 'Le sol, c’est pour les autres.', what: 'Assis en tailleur, dans les airs.' },
  { id: 'trone', tier: 2, price: 5000, say: 'Approchez, mais pas trop.', what: 'Un trône en or apparaît sous toi.' },
];
export const emoOf = (i: number): Emo | undefined => EMOS[i - LIBRES];
export const emoIndex = (id: string) => LIBRES + EMOS.findIndex((e) => e.id === id);

/* ————— Une manche terminée, vue par un joueur ————— */
export interface Manche { jeu: MiniId | 'cache'; rank: number; /** participants, bots compris */ n: number; win: boolean; /** secondes sur le toit, bouchées, ou % d'attiéké (-1 : pas servi) ; au cache-cache, 1 si l'exploit est fait */ val: number; /** vrais joueurs dans la manche */ humans: number; prive: boolean }
export const GAIN = { partie: 30, premier: 90, podium: 60, victoire: 60, exploit: 25, jour: 30 };
export const EXPLOITS: Record<Manche['jeu'], [string, (v: number) => boolean]> = { boro: ['60 s sur le toit', (v) => v >= 60], garba: ['20 bouchées', (v) => v >= 20], manawa: ['Bassine à 80 %', (v) => v >= 80], cache: ['Rôle réussi', (v) => v > 0] };
/** Podium et victoire ne paient que face à au moins un autre vrai joueur : battre des bots seul ne rapporte pas. */
export function gainsOf(m: Manche, premiereDuJour: boolean): [string, number][] {
  const l: [string, number][] = [['Partie jouée', GAIN.partie]]; if (m.humans > 1) { if (m.jeu === 'cache') { if (m.win) l.push(['Victoire', GAIN.victoire]); } else if (m.rank === 1) l.push(['Première place', GAIN.premier]); else if (m.rank <= 3 && m.n > 3) l.push(['Podium', GAIN.podium]); }
  const [t, ok] = EXPLOITS[m.jeu]; if (ok(m.val)) l.push([t, GAIN.exploit]); if (premiereDuJour) l.push(['Première du jour', GAIN.jour]); return l;
}

/* ————— Missions : trois par jour, les mêmes pour tous. Abidjan vit à l'heure universelle, le jour change à minuit pile. ————— */
interface Mission { t: string; icon: string; goal: number; pay: number; /** ce que la manche apporte */ add: (m: Manche, c: Compte) => number }
const JEUX: Mission[] = [
  { t: 'Sers 2 chefs maçons', icon: 'plate', goal: 2, pay: 80, add: (m) => +(m.jeu === 'manawa' && m.val >= 0) },
  { t: 'Tiens 90 s sur le toit du Boro', icon: 'bus', goal: 90, pay: 80, add: (m) => (m.jeu === 'boro' ? Math.max(0, m.val) : 0) },
  { t: 'Mange 25 bouchées de garba', icon: 'fork', goal: 25, pay: 80, add: (m) => (m.jeu === 'garba' ? Math.max(0, m.val) : 0) },
];
const SUITE: Mission[] = [
  { t: 'Joue 3 parties', icon: 'play', goal: 3, pay: 70, add: () => 1 },
  { t: 'Joue 2 parties en salon privé', icon: 'users', goal: 2, pay: 100, add: (m) => +(m.prive && m.humans > 1) },
  { t: 'Joue à 3 jeux différents', icon: 'shuffle', goal: 3, pay: 100, add: (m, c) => +!c.vus.includes(m.jeu) },
  { t: 'Joue 5 parties', icon: 'play', goal: 5, pay: 100, add: () => 1 },
];
const EXPLOIT: Mission[] = [
  { t: 'Finis 2 fois dans les 3 premiers', icon: 'trophy', goal: 2, pay: 90, add: (m) => +(m.jeu === 'cache' ? m.win : m.rank <= 3) },
  { t: 'Réussis 2 exploits', icon: 'crown', goal: 2, pay: 90, add: (m) => +EXPLOITS[m.jeu][1](m.val) },
  { t: 'Joue une partie de cache-cache', icon: 'cam', goal: 1, pay: 70, add: (m) => +(m.jeu === 'cache') },
];
export const today = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
const missionsOf = (day: string) => { const d = Math.floor(Date.parse(day) / 864e5); return [JEUX[d % JEUX.length], SUITE[d % SUITE.length], EXPLOIT[Math.floor(d / 2) % EXPLOIT.length]]; };

/* ————— Tombola : un ticket à la première partie, puis un par jour quand les trois missions sont faites. Aucun ticket ne se vend. ————— */
/** Chances affichées et appliquées, en %, du simple au légendaire. */
export const CHANCES = [70, 25, 5];
/** Le dixième tirage d'affilée sans rare en donne un à coup sûr. */
export const GARANTI = 10;
/** Quand on a déjà tous les skins d'un rang, on reçoit des krikas : jamais deux fois la même chose. */
export const LOT_KRIKAS = [150, 750, 2500];
export interface Lot { tier: Tier; skin?: string; k?: number }
/** `r` rend un entier au hasard de 0 à n - 1. Rend null sans ticket. */
export function tire(c: Compte, r: (n: number) => number): Lot | null {
  if (!c.tickets) return null; c.tickets--; const sur = (c.sec ?? 0) >= GARANTI - 1, x = sur ? CHANCES[0] + r(100 - CHANCES[0]) : r(100), tier: Tier = x < CHANCES[0] ? 0 : x < CHANCES[0] + CHANCES[1] ? 1 : 2; c.sec = tier ? 0 : (c.sec ?? 0) + 1;
  const reste = SKINS.filter((s) => s.tier === tier && !c.own.includes(s.id)); if (!reste.length) { c.k += LOT_KRIKAS[tier]; return { tier, k: LOT_KRIKAS[tier] }; } const s = reste[r(reste.length)]; c.own.push(s.id); return { tier, skin: s.id };
}

/* ————— Compte ————— */
export interface Compte { k: number; own: string[]; /** emotes achetées (absentes des premiers comptes) */ emos?: string[]; wins: number; games: number; day: string; prog: number[]; vus: string[]; /** tickets de tombola ; tirages d'affilée sans rare ; ticket de bienvenue déjà donné (absents des premiers comptes) */ tickets?: number; sec?: number; bon?: boolean }
export const nouveau = (): Compte => ({ k: 0, own: [], wins: 0, games: 0, day: '', prog: [0, 0, 0], vus: [] });
export interface MissionVue { t: string; icon: string; n: number; goal: number; pay: number }
/** Ce que voit le joueur. */
export interface CompteVu { k: number; own: string[]; emos: string[]; wins: number; missions: MissionVue[]; tickets: number; /** tirages restants avant le rare garanti, celui-ci compris */ avant: number }
export const vue = (c: Compte | null, day = today()): CompteVu => ({ k: c?.k ?? 0, own: c?.own ?? [], emos: c?.emos ?? [], wins: c?.wins ?? 0, tickets: c?.tickets ?? 0, avant: GARANTI - (c?.sec ?? 0), missions: missionsOf(day).map((m, i) => ({ t: m.t, icon: m.icon, goal: m.goal, pay: m.pay, n: Math.min(m.goal, c?.day === day ? c.prog[i] : 0) })) });
export interface Gain { items: [string, number][]; total: number; compte: CompteVu; /** skins débloqués par cette manche */ won: string[]; tickets: number }

/** Applique une manche au compte. Le compte reçu est modifié. */
export function encaisse(c: Compte, m: Manche, day = today()): Gain {
  const neuf = c.day !== day; if (neuf) { c.day = day; c.prog = [0, 0, 0]; c.vus = []; }
  const items = gainsOf(m, neuf), won: string[] = [], fini = () => missionsOf(day).every((q, i) => c.prog[i] >= q.goal), avant = fini(); let tickets = 0; missionsOf(day).forEach((q, i) => { const a = c.prog[i]; c.prog[i] = Math.min(q.goal, a + q.add(m, c)); if (a < q.goal && c.prog[i] >= q.goal) items.push(['Mission : ' + q.t, q.pay]); });
  if (!c.bon) { c.bon = true; tickets++; } if (!avant && fini()) tickets++; c.tickets = (c.tickets ?? 0) + tickets;
  if (!c.vus.includes(m.jeu)) c.vus.push(m.jeu); c.games++; if (m.humans > 1 && (m.jeu === 'cache' ? m.win : m.rank === 1)) c.wins++;
  for (const s of SKINS) if (s.wins && c.wins >= s.wins && !c.own.includes(s.id)) { c.own.push(s.id); won.push(s.name); }
  const total = items.reduce((a, x) => a + x[1], 0); c.k += total; return { items, total, compte: vue(c, day), won, tickets };
}
/** Achète un skin ou une emote. Rend la raison du refus, ou null. */
export function achete(c: Compte, id: unknown): string | null {
  const e = EMOS.find((x) => x.id === id); if (e) { if (c.emos?.includes(e.id)) return 'Tu l’as déjà.'; if (c.k < e.price) return 'Tu n’as pas assez de krikas.'; c.k -= e.price; c.emos = [...(c.emos ?? []), e.id]; return null; }
  const s = SKINS.find((x) => x.id === id); if (!s) return 'Ce skin n’existe pas.'; if (c.own.includes(s.id)) return 'Tu l’as déjà.'; if (!s.price) return 'Ce skin ne s’achète pas, il se gagne.'; if (c.k < s.price) return 'Tu n’as pas assez de krikas.'; c.k -= s.price; c.own.push(s.id); return null; }

/* ————— Code secret : douze signes sans confusion possible (ni O ni 0, ni I ni 1) ————— */
export const SIGNES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const lisCode = (s: unknown) => { const t = typeof s === 'string' ? s.toUpperCase().replace(/[^A-Z0-9]/g, '') : ''; return t.length === 12 && [...t].every((x) => SIGNES.includes(x)) ? t : ''; };
export const beauCode = (c: string) => c.match(/.{1,4}/g)?.join(' ') ?? '';
