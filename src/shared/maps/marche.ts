import { kit, H, N, S, E, W } from './kit';
import type { GameMap, Room } from './types';

const rooms: Room[] = [
  { name: 'Grands rayons', at: 'dans les grands rayons', x0: 10, z0: 8, x1: 34, z1: 24, wall: '#f7f3ea', floor: ['#eef1f4', '#dfe4ea'], tile: 'check' },
  { name: 'Fruits et légumes', at: 'aux fruits et légumes', x0: 0, z0: 0, x1: 10, z1: 16, wall: '#6dbb4f', floor: ['#f0e6cf', '#d9c79f'], tile: 'check' },
  { name: 'Boulangerie', at: 'à la boulangerie', x0: 0, z0: 16, x1: 10, z1: 32, wall: '#e59a4b', floor: ['#fff0d6', '#c98a56'], tile: 'check' },
  { name: 'Caisses', at: 'aux caisses', x0: 10, z0: 24, x1: 34, z1: 32, wall: '#e2483d', floor: ['#eef1f4', '#dfe4ea'], tile: 'check' },
  { name: 'Produits frais', at: 'aux produits frais', x0: 10, z0: 0, x1: 34, z1: 8, wall: '#2f9fc4', floor: ['#d5ecf4', '#bfdde9'], tile: 'check' },
  { name: 'Entrepôt', at: 'dans l’entrepôt', x0: 34, z0: 0, x1: 46, z1: 11, wall: '#8d8f9c', floor: ['#a7a9b3', '#9b9da8'], tile: 'plain' },
  { name: 'Électroménager', at: 'à l’électroménager', x0: 34, z0: 11, x1: 46, z1: 22, wall: '#6a4fb3', floor: ['#cfd3da', '#c3c8d1'], tile: 'plain' },
  { name: 'Poste de sécurité', at: 'au poste de sécurité', x0: 34, z0: 22, x1: 46, z1: 32, wall: '#41507a', floor: ['#7f8bab', '#76819f'], tile: 'check' },
];
const K = kit(rooms, [[10, 4, 2.6, true], [10, 12, 3.4, true], [10, 20, 3, true], [10, 28, 2.8, true], [5, 16, 3, false], [15, 8, 3, false], [29, 8, 3, false], [15, 24, 4, false], [29, 24, 4, false], [34, 5.8, 2.6, true], [34, 16, 3.6, true], [34, 28, 2.6, true], [43, 11, 2.6, false], [38, 22, 2.8, false]]);
const { prop, deco, spot, art, look, bench, chat, cafe, plant, cage, props, spots } = K;
const pick = (x: number, z: number, yaw: number, verb: string, done: string, anim: 'shop' | 'look' = 'shop') => spot('rayon', anim, x, z, yaw, verb, done, [5, 13]);

// — Grands rayons : douze gondoles, des allées et une traverse au milieu
const G: [string, string][] = [['Choisir un riz', 'Je choisissais du riz'], ['Comparer les prix', 'Je comparais les prix'], ['Prendre un jus', 'Je prenais un jus'], ['Lire l’étiquette', 'Je lisais une étiquette'], ['Choisir des biscuits', 'Je choisissais des biscuits'], ['Prendre du savon', 'Je prenais du savon']];
[13.2, 16.8, 20.4, 24, 27.6, 31.2].forEach((x, i) => { for (const z of [12.9, 19.1]) prop('gondola', x, z, 1.1, 4, 2, { k: i }); for (const s of [-1, 1]) for (const z of s > 0 ? [12.9, 19.1] : [11.9, 20.1]) pick(x + s * 1.02, z, s > 0 ? W : E, ...G[(i + (s > 0 ? 1 : 0)) % 6], z === 12.9 ? 'look' : 'shop'); });
deco('garland', 22, 16, { w: 22 });
// — Fruits et légumes
for (const [x, z, k] of [[3, 4, 0], [7, 4, 1], [3, 8.4, 2], [7, 8.4, 3]] as number[][]) { prop('stall', x, z, 2.2, 1.6, 1.1, { k }); pick(x - 0.5, z + 1.5, N, 'Tâter les fruits', 'Je tâtais les fruits'); pick(x + 0.5, z - 1.5, S, 'Choisir des légumes', 'Je choisissais des légumes'); }
prop('scale', 1, 12.4, 0.9, 0.9, 1.4); pick(2.2, 12.4, W, 'Peser les bananes', 'Je pesais des bananes'); chat(6.8, 12.6, 3); art('n', 0, 5, 3, 1.5, 2.6, 'Lire les promos', 'Je lisais les promos', 'Photographier les promos');
// — Boulangerie
prop('bakery', 1.2, 23.6, 1.2, 7, 1.3); for (const z of [21.4, 23.6, 25.8]) spot('commande', 'shop', 2.6, z, W, 'Commander du pain', 'Je commandais du pain', [5, 10]); cafe(7, 18.8, 'Je goûtais une pâtisserie'); cafe(7, 25.4, 'Je goûtais une pâtisserie'); prop('cake', 3, 30.2, 1.4, 1.4, 2); look(4.7, 30.2, 3, 30.2, 'Admirer le gâteau', 'J’admirais le gâteau'); look(3, 28.5, 3, 30.2, 'Photographier le gâteau', 'Je photographiais le gâteau', 'photo'); chat(8, 29.8, 2, 0.6);
// — Caisses
for (const x of [15, 19.4, 23.8, 28.2]) { prop('checkout', x, 28, 1, 3.2, 1.1); spot('caisse', 'shop', x + 1.15, 28.6, W, 'Passer à la caisse', 'Je passais à la caisse', [6, 12]); spot('file', 'phone', x + 1.15, 26.4, S, 'Faire la queue', 'Je faisais la queue', [6, 14]); }
deco('entrance', 22, 31.8); prop('carts', 11.4, 30.6, 1.4, 2.2, 1.1); prop('rack', 32.4, 31.3, 2, 0.6, 1.6); bench(11, 25.6, E); art('s', 32, 28.6, 2, 1.4, 2.2, 'Lire les annonces', 'Je lisais les annonces', 'Photographier les annonces');
// — Produits frais
prop('fish', 16.6, 1.4, 6, 1.4, 1.2); prop('fridge', 26.6, 0.9, 8, 1, 2.4); for (const x of [14.6, 16.6, 18.6]) pick(x, 3, N, 'Choisir un poisson', 'Je choisissais un poisson'); for (const x of [23.6, 25.6, 27.6, 29.6]) pick(x, 2.3, N, 'Ouvrir le frigo', 'Je regardais les yaourts', x > 27 ? 'look' : 'shop'); prop('freezer', 22, 5.4, 4, 1.3, 0.95); pick(21, 6.8, N, 'Fouiller les surgelés', 'Je fouillais les surgelés'); pick(23, 4, S, 'Fouiller les surgelés', 'Je fouillais les surgelés'); chat(12, 5.8, 2, 0.6);
// — Entrepôt et cage
const prison = cage(40); prop('crates', 35.4, 1.5, 1.9, 1.7, 1.9, { k: 0 }); prop('crates', 45, 2.2, 1.6, 2, 2.4, { k: 1 }); prop('crates', 36.8, 9.9, 3, 1.2, 1.5, { k: 2 }); prop('shelfmetal', 40.6, 10.3, 2.6, 0.7, 2.4); look(40.6, 8.9, 40.6, 10.3, 'Vérifier le stock', 'Je vérifiais le stock'); look(36.8, 8.6, 36.8, 9.9, 'Compter les cartons', 'Je comptais les cartons'); look(35.8, 3.4, 35.4, 1.5, 'Compter les cartons', 'Je comptais les cartons'); chat(44.6, 7.6, 2, 0.6);
// — Électroménager
prop('tvwall', 45.3, 16.4, 0.7, 7, 2.6); for (const z of [14, 16.4, 18.8]) look(43.2, z, 45.3, z, 'Regarder le match', 'Je regardais le match à la télé', 'look', [8, 20]); bench(40.6, 16.4, E, 'Je regardais le match assis'); prop('washers', 36.6, 12, 3.6, 0.9, 1.1); look(35.8, 13.3, 35.8, 12, 'Ouvrir une machine', 'Je regardais les machines à laver'); look(37.4, 13.3, 37.4, 12, 'Comparer les machines', 'Je comparais les machines à laver'); prop('fans', 36.2, 20.6, 2.6, 0.9, 1.7); look(36.2, 19.2, 36.2, 20.6, 'Profiter du ventilateur', 'Je prenais l’air au ventilateur'); chat(41, 20, 3); deco('fuse', 45.8, 21.1, { yaw: W });
// — Sécurité
prop('screens', 40, 31.3, 5, 0.8, 2.2); prop('desk', 40, 29.4, 3.6, 0.9, 1); prop('lockers', 45.4, 26.4, 0.8, 4, 2.2); prop('rack', 35.6, 31.3, 2, 0.6, 1.6); bench(44.4, 23, W); chat(36.4, 24.6, 2, 0.6); plant(34.9, 22.9);

export const marche: GameMap = {
  id: 'marche', name: 'Supermarché', into: 'dans le supermarché', from: 'du supermarché', mood: 'marche', W: 46, D: 32, H, rooms, walls: K.walls, boxes: K.boxes, doors: K.doors, spots, props, arts: K.arts, artSet: 'marche', prison, help: 1.35,
  copSpawn: { x: 40, z: 26, yaw: N }, keys: [{ x: 1, z: 1.2 }, { x: 0.9, z: 17.2 }, { x: 33, z: 7 }, { x: 39, z: 20.8 }], fuse: { x: 45.1, z: 21.1, yaw: E }, alarm: { x: 22, z: 24.9, yaw: N }, racks: [{ x: 32.4, z: 30.4, yaw: S }, { x: 35.6, z: 30.4, yaw: S }],
  tour: [{ x: 5, z: 6.2, yaw: N }, { x: 5, z: 2.6, yaw: N }, { x: 16.6, z: 4, yaw: N }, { x: 26.6, z: 3.4, yaw: N }, { x: 41.8, z: 13.6, yaw: E }, { x: 5, z: 28.4, yaw: W }],
  extras: [...[15, 19.4, 23.8, 28.2].map((x, i) => ({ look: [6 * 4, 1 * 4 + 2, 8 * 4 + 2, 9 * 4 + 1][i], x: x - 0.95, z: 28.4, yaw: E, anims: ['shop', 'shop', 'talk', 'idle'] as ('shop' | 'talk' | 'idle')[] })), { look: 4 * 4 + 3, x: 16.6, z: 0.45, yaw: S, anims: ['shop', 'talk', 'wave'] }, { look: 4 * 4 + 1, x: 0.42, z: 23.6, yaw: E, anims: ['shop', 'talk', 'laugh'] }],
  events: [
    { kind: 'danse', news: 'Ambiance au micro : « Tout le monde danse ! »' }, { kind: 'panne', news: 'Coupure de courant au supermarché !' }, { kind: 'fuite', news: 'Un crabe s’est échappé : {salle} !', sfx: 'panic' },
    { kind: 'foule', news: 'Promo folle à la boulangerie !', sfx: 'ding', x: 4.8, z: 21.6, n: 9, r: 1.2, run: 0.2, anims: ['cheer', 'shop', 'laugh'], dur: [7, 11] },
    { kind: 'foule', news: 'But ! Tout le monde devant les télés !', sfx: 'dance', x: 42.4, z: 16.6, n: 8, r: 1.1, run: 0.15, anims: ['cheer', 'laugh', 'cheer'], dur: [7, 11] },
    { kind: 'dispute', news: 'Dispute aux caisses : qui était là avant ?', x: 22, z: 26, lines: ['J’étais là avant toi !', 'Mon frère, fais la queue !'] },
  ],
  lines: {
    npc: ['C’est en promo ça ?', 'Tout a augmenté dèh.', 'J’ai oublié ma liste.', 'Le riz, il est où ?', 'Hé, la caisse 2 est ouverte !', 'C’est pour les enfants, hein.', 'Je regarde seulement.', 'On prend deux, on ne sait jamais.', 'Ce poisson me regarde.', 'J’étais venu pour du sel.'],
    curator: 'Le magasinier : « On ne dort pas dans l’entrepôt ! »', tourGo: ['La dégustation continue par ici !', 'Suivez-moi, c’est gratuit !', 'On avance les chariots !'], tourTalk: ['Goûtez-moi ça !', 'Aujourd’hui, tout est frais.', 'Deux achetés, un sourire offert.'],
  },
  shot: [11.4, 1.9, 23, 24, 1.1, 15],
};
