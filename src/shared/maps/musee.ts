import { kit, H, N, S, E, W } from './kit';
import type { GameMap, Room } from './types';

const X = [0, 16, 32, 48], Z = [0, 11, 23, 34];
const R = (name: string, at: string, c: number, r: number, wall: string, floor: [string, string], tile: Room['tile']): Room => ({ name, at, x0: X[c], x1: X[c + 1], z0: Z[r], z1: Z[r + 1], wall, floor, tile });
const rooms: Room[] = [
  R('Salle des Portraits', 'dans la salle des Portraits', 0, 0, '#c8443c', ['#b9834f', '#a87343'], 'wood'),
  R('Salle des Masques', 'dans la salle des Masques', 1, 0, '#1f7a78', ['#e6d3b0', '#d8c29a'], 'check'),
  R('Réserve', 'dans la réserve', 2, 0, '#8d8f9c', ['#a7a9b3', '#9b9da8'], 'check'),
  R('Salle Moderne', 'dans la salle Moderne', 0, 1, '#f4efe6', ['#d9dce2', '#cfd3da'], 'plain'),
  R('Grand Hall', 'dans le Grand Hall', 1, 1, '#f3b43f', ['#f5e9d2', '#d98b4a'], 'check'),
  R('Café du musée', 'au café', 2, 1, '#ef8354', ['#fff3df', '#6fb3a6'], 'check'),
  R('Bibliothèque', 'à la bibliothèque', 0, 2, '#2f6b4f', ['#9a6238', '#8c5730'], 'wood'),
  R('Accueil et boutique', 'à la boutique', 1, 2, '#5b8bd9', ['#f2ead9', '#e2c08a'], 'check'),
  R('Poste de sécurité', 'au poste de sécurité', 2, 2, '#41507a', ['#7f8bab', '#76819f'], 'check'),
];

const K = kit(rooms, [[16, 5.5, 2.6, true], [16, 17, 4, true], [16, 28.3, 2.6, true], [32, 6.9, 2.6, true], [32, 17, 4, true], [32, 28.3, 2.6, true], [8, 11, 2.8, false], [24, 11, 5, false], [45.5, 11, 2.6, false], [8, 23, 2.8, false], [24, 23, 5, false], [39.7, 23, 2.6, false]]);
const { props, spots, prop, spot, art, look, bench, chat, chair, cage } = K;

// — Salle des Portraits
art('n', 0, 3, 2, 2.2); art('n', 0, 8, 2.6, 1.9); art('n', 0, 13, 2, 2.2); art('w', 0, 3.2, 2, 1.8); art('w', 0, 7.6, 2, 1.8); art('s', 11, 3.4, 2.2, 1.7); art('s', 11, 12.8, 2.2, 1.7);
bench(8, 5.4, N); prop('plant', 15.2, 0.9, 0.7, 0.7, 1.6); prop('plant', 0.9, 10.2, 0.7, 0.7, 1.6); prop('bust', 15.2, 10, 0.7, 0.7, 1.9); look(13.9, 9.3, 15.2, 10, 'Admirer le buste', "J'admirais un buste");
// — Salle des Masques
for (const [x, z, k] of [[20, 3.4, 0], [24, 2.6, 1], [28, 3.4, 2], [20, 7.8, 3], [28, 7.8, 4]]) {
  prop('mask', x, z, 0.9, 0.9, 2.2, { k }); look(x - 1.35, z + 0.7, x, z, 'Observer le masque', "J'observais un masque"); look(x + 0.5, z + 1.5, x, z, 'Observer le masque', "J'observais un masque", 'photo');
}
prop('case', 24, 6.4, 1.8, 1, 1.5); look(22.4, 6.6, 24, 6.4, 'Observer les pagnes royaux', "J'observais la vitrine"); look(25.6, 6.6, 24, 6.4, 'Observer les pagnes royaux', "J'observais la vitrine");
art('n', 0, 18.4, 1.8, 1.8); art('n', 0, 29.6, 1.8, 1.8); prop('drum', 17.2, 9.8, 0.9, 0.9, 1.1); prop('drum', 30.8, 9.9, 0.9, 0.9, 1.1);
// — Réserve et cellule
const prison = cage(40);
prop('crates', 34, 1.6, 2.2, 1.6, 1.9, { k: 0 }); prop('crates', 46.2, 1.8, 2, 2, 2.4, { k: 1 }); prop('crates', 36.4, 9.9, 3, 1.2, 1.5, { k: 2 }); prop('statue', 46.9, 6.4, 1, 1, 2.4, { k: 0 }); prop('shelfmetal', 41, 10.3, 3.4, 0.7, 2.4);
look(45.5, 6.6, 46.9, 6.4, 'Étudier la statue', "J'étudiais une statue en réserve"); look(41, 9, 41, 10.3, 'Examiner les archives', "J'examinais les archives"); look(36.4, 8.7, 36.4, 9.9, 'Regarder les caisses', 'Je regardais les caisses'); look(34.2, 3.2, 34, 1.6, 'Regarder les caisses', 'Je regardais les caisses');
chat(44.6, 9, 2, 0.6);
// — Salle Moderne
prop('bigalloco', 8, 17, 2.8, 2.8, 1.8); look(5.8, 16, 8, 17, "Contempler l'Alloco géant", "Je contemplais l'Alloco géant"); look(10.2, 18, 8, 17, "Contempler l'Alloco géant", "Je contemplais l'Alloco géant"); look(8.6, 14.7, 8, 17, "Photographier l'Alloco géant", "Je photographiais l'Alloco géant", 'photo'); look(7, 19.4, 8, 17, "Photographier l'Alloco géant", "Je photographiais l'Alloco géant", 'photo');
art('w', 0, 13.4, 2.4, 2); art('w', 0, 17, 2.4, 2); art('w', 0, 20.6, 2.4, 2); art('n', 11, 3.4, 2.4, 2); art('n', 11, 12.6, 2.4, 2); art('s', 23, 3.4, 2.4, 2); art('s', 23, 12.6, 2.4, 2);
prop('cubes', 14.6, 21.6, 1.2, 1.2, 2); prop('cubes', 14.6, 12.4, 1.2, 1.2, 2);
// — Grand Hall
prop('elephant', 24, 17, 4, 2.6, 3.6); look(20.9, 16, 24, 17, "Admirer l'éléphant", "J'admirais le grand éléphant"); look(27.2, 18, 24, 17, "Admirer l'éléphant", "J'admirais le grand éléphant"); look(23, 19.8, 24, 17, "Photographier l'éléphant", "Je photographiais l'éléphant", 'photo'); look(25.4, 14.2, 24, 17, "Photographier l'éléphant", "Je photographiais l'éléphant", 'photo');
bench(18.4, 12.4, S); bench(29.6, 21.6, N); chat(18.9, 21, 3); chat(29.4, 12.9, 3, 0.75, 1); prop('plant', 17, 14, 0.7, 0.7, 1.6); prop('plant', 31, 14, 0.7, 0.7, 1.6); prop('plant', 17, 20, 0.7, 0.7, 1.6); prop('plant', 31, 20, 0.7, 0.7, 1.6);
// — Café
prop('counter', 46.6, 17, 1, 6, 1.1); props.push({ type: 'fuse', x: 47.8, z: 21.6, yaw: W });
for (const z of [15, 17, 19]) spot('commande', 'shop', 45.4, z, E, 'Commander au comptoir', 'Je commandais au café', [4, 8]);
for (const [x, z] of [[35, 13.4], [40, 13.4], [35.2, 20.6], [41.4, 20.2]]) {
  prop('table', x, z, 1, 1, 0.8, { food: 1 }); chair(x - 0.95, z, E, 'eat', "S'asseoir et manger", 'Je mangeais au café', [10, 22], 1); chair(x + 0.95, z, W, 'eat', "S'asseoir et manger", 'Je mangeais au café', [10, 22], 1);
}
chat(38.4, 17, 3); prop('plant', 32.9, 22.2, 0.7, 0.7, 1.6);
// — Bibliothèque
for (const z of [25.6, 28.4]) { prop('books', 3.2, z, 4, 0.7, 2.3); }
prop('books', 12.4, 33.4, 5, 0.7, 2.6); prop('books', 4, 33.4, 5, 0.7, 2.6);
for (const [x, z, y] of [[2.2, 26.8, N], [4.2, 26.8, N], [2.4, 29.6, N], [4.4, 29.6, N], [11, 32.2, S], [13.6, 32.2, S], [3, 32.2, S], [5.4, 32.2, S]]) spot('livre', 'read', x, z, y, 'Prendre un livre et lire', 'Je lisais un livre', [10, 24]);
for (const [x, z] of [[11.4, 26], [11.4, 29.4]]) { prop('table', x, z, 2.4, 1, 0.8, { books: 1 }); for (const k of [-0.6, 0.6]) { chair(x + k, z - 0.95, S, 'sitread', "S'asseoir et lire", 'Je lisais à une table', [12, 26], k < 0 ? -1 : 1); chair(x + k, z + 0.95, N, 'sitread', "S'asseoir et lire", 'Je lisais à une table', [12, 26], k < 0 ? 1 : -1); } }
// — Accueil et boutique
prop('desk', 24, 31.6, 4, 1, 1.1); for (const x of [23, 25]) spot('guichet', 'shop', x, 30.4, S, 'Demander un renseignement', 'Je me renseignais au guichet', [4, 8]);
prop('gift', 18.4, 25, 2, 0.8, 1.5, { k: 0 }); prop('gift', 18.4, 31.4, 2, 0.8, 1.5, { k: 1 }); prop('gift', 29.8, 31.6, 2, 0.8, 1.5, { k: 2 });
for (const [x, z, y] of [[17.9, 26.2, N], [18.9, 26.2, N], [18, 30.2, S], [19, 30.2, S], [29.4, 30.4, S], [30.4, 30.4, S]]) spot('souvenir', 'shop', x, z, y, 'Choisir un souvenir', 'Je choisissais un souvenir', [5, 11]);
prop('rack', 30.4, 24.2, 2, 0.6, 1.6); bench(20.6, 28.3, E); chat(28, 27.6, 3); props.push({ type: 'entrance', x: 24, z: 33.8 });
// — Poste de sécurité
prop('screens', 40, 33.3, 5, 0.8, 2.2); prop('desk', 40, 31.4, 3.6, 0.9, 1); prop('lockers', 47.4, 28, 0.8, 4, 2.2); prop('rack', 34.2, 33.2, 2, 0.6, 1.6); bench(34, 25, S); prop('plant', 46.9, 24, 0.7, 0.7, 1.6);
look(43.6, 31.8, 42, 33.3, 'Regarder les écrans', 'Je demandais mon chemin aux Limiers'); chat(43.4, 27, 2, 0.6); art('e', 48, 31.8, 1.8, 1.4);


export const musee: GameMap = {
  id: 'musee', name: 'Grand Musée', into: 'dans le musée', from: 'du musée', mood: 'musee', W: 48, D: 34, H, rooms, walls: K.walls, boxes: K.boxes, doors: K.doors, spots, props, arts: K.arts, artSet: 'musee', prison, help: 1, extras: [],
  copSpawn: { x: 40, z: 27.4, yaw: N }, keys: [{ x: 45.8, z: 31.6 }, { x: 0.9, z: 24.2 }, { x: 45.4, z: 13 }, { x: 15, z: 14.6 }], fuse: { x: 47.1, z: 21.6, yaw: E }, alarm: { x: 24, z: 7.6, yaw: N }, racks: [{ x: 30.4, z: 25.1, yaw: N }, { x: 34.2, z: 32.3, yaw: S }],
  tour: [{ x: 8, z: 2.6, yaw: N }, { x: 2.7, z: 5.4, yaw: W }, { x: 24, z: 4.4, yaw: N }, { x: 28, z: 5.4, yaw: N }, { x: 24, z: 20.2, yaw: N }, { x: 11, z: 17, yaw: W }, { x: 3, z: 15.2, yaw: W }, { x: 5, z: 13.6, yaw: N }],
  events: [
    { kind: 'danse', news: 'Le DJ du musée : « Tout le monde danse ! »' }, { kind: 'panne', news: 'Panne de courant !' }, { kind: 'fuite', news: 'Un pigeon s’est invité : {salle} !', sfx: 'pigeon' },
    { kind: 'foule', news: 'Alloco gratuit au café !', sfx: 'ding', x: 38.4, z: 17, n: 8, r: 1.6, run: 0.5, anims: ['cheer', 'talk', 'laugh'], dur: [7, 12] },
    { kind: 'foule', news: 'Photo de groupe devant l’éléphant !', sfx: 'camera', x: 24, z: 21, n: 7, r: 1.3, anims: ['photo', 'cheer', 'cheer'], dur: [6, 9] },
    { kind: 'dispute', news: 'Dispute salle Moderne : art ou pas art ?', x: 11.4, z: 20.6, lines: ['Mais c’est de l’ART !', 'C’est de l’alloco, c’est tout !'] },
  ],
  lines: {
    npc: ['Hum, c’est profond.', 'Mon petit frère peut faire ça !', 'C’est quel prix ?', 'Chut !', 'Ça, c’est l’art même.', 'Où sont les toilettes ?', 'Vraiment, c’est joli dèh.', 'On dirait mon oncle.', 'J’ai rien compris, mais j’aime.', 'Tu as vu l’éléphant ?'],
    curator: 'Le conservateur : « La réserve n’est pas un dortoir ! »', tourGo: ['On avance, s’il vous plaît !', 'Suivez la guide !', 'Par ici, les amis !'], tourTalk: ['Et ici, un chef-d’œuvre.', 'On ne touche pas, hein !', 'L’artiste a mangé avant de peindre.'],
  },
  shot: [17.4, 1.7, 21.6, 25, 1.7, 16],
};
