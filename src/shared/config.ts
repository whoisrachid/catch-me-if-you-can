/** Tous les réglages d'équilibrage du jeu, au même endroit. */
export const DT = 1 / 30; // pas de simulation (secondes)
export const SNAP_EVERY = 2; // un instantané réseau tous les 2 pas = 15 par seconde

export const CFG = {
  maxPlayers: 16,
  npcCount: 28,
  mixTime: 14, // les faux PNJ se mélangent, les policiers attendent
  roundTime: 300,
  walk: 1.9,
  run: 4.3,
  copRun: 4.7,
  jump: 4.6,
  gravity: 14,
  radius: 0.32,
  reach: 2.4, // portée d'un contrôle ou d'une arrestation
  controlCooldown: 3,
  answerTime: 6,
  arrestTime: 1.3,
  badArrestStun: 5,
  badArrestTimePenalty: 12,
  pickTime: 10, // crocheter la cellule sans clé
  keyTime: 2.5,
  cellOpenTime: 10,
  cellCooldown: 40, // après une évasion, la serrure est bloquée un moment
  lastCall: 100, // dernières secondes : la prison est scellée, plus d'évasion
  sealWarning: 30, // on prévient tout le monde avant de sceller la prison
  freedGrace: 6, // après une évasion, on ne peut pas être repris tout de suite
  clueEvery: 26, // un témoignage arrive au poste de police
  clueEveryLast: 11,
  blackoutTime: 12,
  blackoutCooldown: 70,
  alarmTime: 9,
  alarmCooldown: 50,
  outfitCooldown: 40,
  activityMin: 6, // durée minimale d'une activité pour qu'elle rapporte des points
  activityMax: 12, // nombre d'activités qui rapportent des points par manche
  campLimit: 22, // secondes qu'un policier peut passer d'affilée dans la réserve
  eventEvery: [30, 46] as [number, number],
  npcWrongAnswer: 0.08,
};

export const copsFor = (n: number) => Math.max(1, Math.round(n / 4));
export const maxErrors = (cops: number) => 2 + cops * 2;

/** Règle de la moitié : les faux PNJ gagnent s'ils sont au moins la moitié (arrondie au-dessus) en liberté à la fin. */
export const quotaFor = (faux: number) => Math.max(1, Math.ceil(faux / 2));

/** Rythme des témoignages : plus chaque policier a d'arrestations à faire pour gagner, plus la police est aidée. */
export const clueGap = (faux: number, cops: number) => {
  const need = faux - quotaFor(faux) + 1;
  return Math.max(0.3, Math.min(2.6, 4.7 / ((need * need) / cops)));
};
