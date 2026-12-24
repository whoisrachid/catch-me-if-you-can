import { kit, H, N, S, E, W } from './kit';
import type { GameMap, Room } from './types';

const rooms: Room[] = [
  { name: 'Salle de lecture', at: 'dans la salle de lecture', x0: 12, z0: 10, x1: 32, z1: 24, wall: '#e9c98f', floor: ['#a96b3f', '#9a5f36'], tile: 'wood' },
  { name: 'Romans et contes', at: 'au rayon romans', x0: 0, z0: 0, x1: 12, z1: 16, wall: '#b5453c', floor: ['#b9834f', '#a87343'], tile: 'wood' },
  { name: 'Coin des petits', at: 'au coin des petits', x0: 0, z0: 16, x1: 12, z1: 32, wall: '#52b6c9', floor: ['#ffe08a', '#ffb3a1'], tile: 'check' },
  { name: 'Hall d’accueil', at: 'dans le hall', x0: 12, z0: 24, x1: 32, z1: 32, wall: '#f0a63c', floor: ['#f5e9d2', '#d9b98a'], tile: 'check' },
  { name: 'Sciences', at: 'au rayon sciences', x0: 12, z0: 0, x1: 32, z1: 10, wall: '#35547f', floor: ['#8fa3bd', '#8397b2'], tile: 'plain' },
  { name: 'Archives', at: 'aux archives', x0: 32, z0: 0, x1: 44, z1: 11, wall: '#8d8f9c', floor: ['#a7a9b3', '#9b9da8'], tile: 'check' },
  { name: 'Café littéraire', at: 'au café littéraire', x0: 32, z0: 11, x1: 44, z1: 21, wall: '#3e8f6b', floor: ['#fff3df', '#d98b4a'], tile: 'check' },
  { name: 'Poste de sécurité', at: 'au poste de sécurité', x0: 32, z0: 21, x1: 44, z1: 32, wall: '#41507a', floor: ['#7f8bab', '#76819f'], tile: 'check' },
];
const K = kit(rooms, [[12, 5, 2.6, true], [12, 13, 2.8, true], [12, 20, 2.8, true], [12, 28, 2.8, true], [6, 16, 2.8, false], [17, 10, 2.8, false], [27, 10, 2.8, false], [22, 24, 5, false], [32, 6.5, 2.6, true], [32, 16, 3.6, true], [32, 28, 2.6, true], [41, 11, 2.6, false], [38, 21, 2.8, false]]);
const { prop, deco, spot, art, look, bench, chat, chair, cafe, desk, plant, cage, props, spots } = K;
const shelf = (x: number, z: number, w: number, h = 2.3, sides: number[] = [1, -1]) => { prop('books', x, z, w, 0.7, h); for (const s of sides) for (const k of w > 3.5 ? [-w / 4, w / 4] : [0]) spot('livre', s > 0 ? 'read' : k > 0 ? 'look' : 'read', x + k, z + s * 1.25, s > 0 ? N : S, s < 0 && k > 0 ? 'Chercher un titre' : 'Prendre un livre et lire', s < 0 && k > 0 ? 'Je cherchais un titre' : 'Je lisais un livre', [10, 24]); };
const art2 = (s: 'n' | 's' | 'e' | 'w', at: number, al: number, w = 2, h = 1.6) => art(s, at, al, w, h, 2.05, 'Regarder l’affiche', 'Je regardais une affiche', 'Photographier l’affiche');

// — Salle de lecture : grandes tables, globe central
desk(16.2, 13.6); desk(16.2, 20.4); desk(27.8, 13.6); desk(27.8, 20.4); prop('globe', 22, 17, 2, 2, 2.6);
look(20.1, 17, 22, 17, 'Faire tourner le globe', 'Je regardais le grand globe'); look(23.6, 18.2, 22, 17, 'Chercher un pays', 'Je cherchais un pays sur le globe'); look(22.6, 15, 22, 17, 'Photographier le globe', 'Je photographiais le globe', 'photo');
deco('rug', 22, 17, { w: 6, d: 9, c: '#8c1f2f', e: '#f0b429' }); shelf(22, 11, 3, 2.6, [1]); chat(22, 21.8, 2, 0.6); plant(12.9, 23.1); plant(31.1, 23.1); plant(12.9, 10.9); plant(31.1, 10.9);
// — Romans
shelf(4.4, 3.4, 5); shelf(4.4, 6.8, 5); shelf(4.4, 10.2, 5); shelf(4, 0.6, 5, 2.6, []); prop('armchair', 1.4, 13.6, 1, 1, 1, { yaw: E, c: '#e0a526' }); spot('lecture', 'sitread', 2.6, 13.6, E, 'S’installer dans le fauteuil', 'Je lisais dans un fauteuil', [14, 28], [1.4, 0.34, 13.6]); prop('armchair', 10.4, 14.6, 1, 1, 1, { yaw: W, c: '#1f7a78' }); spot('lecture', 'sleep', 9.2, 14.6, W, 'Faire la sieste', 'Je faisais la sieste', [12, 26], [10.4, 0.34, 14.6]);
art2('w', 0, 12, 1, 1.3); prop('lamp', 0.7, 15.3, 0.4, 0.4, 1.7); chat(10, 8.6, 2, 0.6);
// — Coin des petits : livre géant, coussins, girafe
prop('bigbook', 6, 24, 3.4, 2.6, 1.6); look(3.6, 24, 6, 24, 'Lire le livre géant', 'Je lisais le livre géant'); look(8.4, 24.6, 6, 24, 'Lire le livre géant', 'Je lisais le livre géant'); look(6.2, 26.3, 6, 24, 'Photographier le livre géant', 'Je photographiais le livre géant', 'photo');
prop('giraffe', 2, 29.6, 1.4, 1.4, 3.6); look(3.8, 28.9, 2, 29.6, 'Admirer la girafe', 'J’admirais la girafe'); look(2.6, 27.6, 2, 29.6, 'Admirer la girafe', 'J’admirais la girafe', 'photo');
for (const [x, z, c] of [[8.6, 29.4, '#e63946'], [10.2, 30.6, '#ffb703'], [7, 30.8, '#2a9d8f']] as [number, number, string][]) { prop('pouf', x, z, 0.8, 0.8, 0.5, { c }); spot('lecture', 'sitread', x, z - 1.1, N, 'Lire sur un pouf', 'Je lisais sur un pouf', [10, 22], [x, 0.24, z]); }
shelf(3, 18.6, 3.6, 1.3); prop('cubes', 10.9, 17.2, 1, 1, 1.9); deco('rug', 6, 24, { w: 8, d: 6, c: '#ff8fa3', e: '#fff' }); chat(9.6, 21.6, 3);
// — Hall
prop('desk', 22, 29.6, 4, 1, 1.1); for (const x of [21, 23]) spot('guichet', 'shop', x, 28.4, S, 'Rendre un livre', 'Je rendais un livre', [4, 9]); deco('entrance', 22, 31.8);
prop('computers', 14.6, 31.2, 3.4, 0.9, 1.3); for (const x of [13.7, 15.5]) spot('ordi', 'shop', x, 30.1, S, 'Consulter le catalogue', 'Je consultais le catalogue', [7, 16]); prop('rack', 30, 25, 2, 0.6, 1.6); bench(13.4, 25.4, E); chat(27.6, 28.4, 3); art2('s', 32, 29.4, 2, 1.5); plant(31, 31); plant(18.2, 31.1);
// — Sciences
shelf(16, 6, 4.4); shelf(22, 6, 4.4); shelf(28, 6, 4.4); prop('dino', 22, 1.8, 4.4, 1.6, 2.8); look(19.4, 3.4, 22, 1.8, 'Observer le dinosaure', 'J’observais le dinosaure'); look(24.6, 3.4, 22, 1.8, 'Observer le dinosaure', 'J’observais le dinosaure', 'photo');
art2('n', 0, 14.6, 2, 1.6); art2('n', 0, 29.4, 2, 1.6); prop('scope', 13.2, 8.8, 0.8, 0.8, 1.6); look(14.4, 8.8, 13.2, 8.8, 'Regarder les étoiles', 'Je regardais dans le télescope');
// — Archives et cage
const prison = cage(38); prop('shelfmetal', 38, 10.3, 3.4, 0.7, 2.4); prop('crates', 33.4, 1.4, 2, 1.6, 1.9, { k: 0 }); prop('crates', 43, 2, 1.6, 2, 2.4, { k: 1 }); look(38, 8.9, 38, 10.3, 'Examiner les archives', 'J’examinais les archives'); look(34, 3.2, 33.4, 1.4, 'Fouiller les cartons', 'Je fouillais les cartons'); look(42.4, 4.4, 43, 2, 'Fouiller les cartons', 'Je fouillais les cartons'); chat(34.4, 8.8, 2, 0.6);
// — Café
prop('counter', 42.8, 16, 1, 6, 1.1); for (const z of [14, 16, 18]) spot('commande', 'shop', 41.6, z, E, 'Commander au comptoir', 'Je commandais au café', [4, 8]); cafe(34.8, 13); cafe(34.8, 19.4); cafe(39, 13.4); chat(38, 17.4, 3); deco('fuse', 43.8, 20.1, { yaw: W });
// — Sécurité
prop('screens', 38, 31.3, 5, 0.8, 2.2); prop('desk', 38, 29.4, 3.6, 0.9, 1); prop('lockers', 43.4, 26, 0.8, 4, 2.2); prop('rack', 34, 22, 2, 0.6, 1.6); bench(34, 31, N); chat(41, 23.6, 2, 0.6); chair(41.4, 30.4, N, 'sleep', 'S’asseoir', 'J’attendais aux gardiens', [8, 18], -1);

export const biblio: GameMap = {
  id: 'biblio', name: 'Bibliothèque', into: 'dans la bibliothèque', from: 'de la bibliothèque', mood: 'calme', W: 44, D: 32, H, rooms, walls: K.walls, boxes: K.boxes, doors: K.doors, spots, props, arts: K.arts, artSet: 'biblio', prison, help: 1,
  copSpawn: { x: 38, z: 25.6, yaw: N }, keys: [{ x: 11, z: 1 }, { x: 11, z: 31 }, { x: 33, z: 20.2 }, { x: 31, z: 9 }], fuse: { x: 43, z: 20.1, yaw: E }, alarm: { x: 24.6, z: 11.4, yaw: W }, racks: [{ x: 30, z: 25.9, yaw: N }, { x: 34, z: 22.9, yaw: N }],
  tour: [{ x: 7.8, z: 5, yaw: W }, { x: 6, z: 27, yaw: N }, { x: 22, z: 19.4, yaw: N }, { x: 22, z: 4.2, yaw: N }, { x: 14.6, z: 2.6, yaw: N }, { x: 26, z: 27, yaw: W }],
  extras: [{ look: 8 * 4 + 1, x: 22, z: 30.7, yaw: N, anims: ['read', 'idle', 'listen'] }, { look: 9 * 4 + 2, x: 43.7, z: 16.4, yaw: W, anims: ['shop', 'talk', 'idle'] }],
  events: [
    { kind: 'danse', news: 'Pause danse ! La bibliothécaire craque !' }, { kind: 'panne', news: 'Les néons ont lâché !' }, { kind: 'fuite', news: 'Une souris : {salle} !', sfx: 'panic' },
    { kind: 'foule', news: 'L’heure du conte commence au coin des petits !', sfx: 'ding', x: 6, z: 27.4, n: 8, r: 1.5, anims: ['listen', 'laugh', 'listen'], dur: [9, 14] },
    { kind: 'foule', news: 'Dédicace d’un auteur dans le hall !', sfx: 'camera', x: 25.6, z: 26.6, n: 8, r: 1.3, run: 0.4, anims: ['photo', 'cheer', 'talk'], dur: [7, 11] },
    { kind: 'dispute', news: 'Dispute : qui a corné la page ?', x: 24.6, z: 17.4, lines: ['C’est toi qui as corné la page !', 'Moi ? Faut pas gâter mon nom !'] },
  ],
  lines: {
    npc: ['Chuuut !', 'Ce livre-là, il est fort.', 'J’ai déjà vu le film.', 'Page 300 et rien ne se passe.', 'Tu as fini avec ça ?', 'Je révise, hein.', 'Il manque la fin !', 'Mon téléphone vibre, pardon.', 'C’est à rendre quand ?', 'Je lis juste les images.'],
    curator: 'La bibliothécaire : « Les archives ne sont pas un salon ! »', tourGo: ['On me suit, en silence !', 'Par ici, doucement !', 'On ne court pas !'], tourTalk: ['Ici, chaque livre a une histoire.', 'Chut… on écoute.', 'Celui-là, je l’ai lu douze fois.'],
  },
  shot: [13, 1.8, 22.6, 23.5, 1.4, 15.5],
};
