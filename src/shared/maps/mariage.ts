import { BRIDE, GROOM } from '../looks';
import { kit, H, N, S, E, W } from './kit';
import type { GameMap, Room } from './types';

const rooms: Room[] = [
  { name: 'Salle de bal', at: 'dans la salle de bal', x0: 0, z0: 0, x1: 20, z1: 20, wall: '#a63a6b', floor: ['#c98a56', '#b97a49'], tile: 'wood' },
  { name: 'Jardin', at: 'dans le jardin', x0: 20, z0: 12, x1: 46, z1: 26, wall: '#3f9152', floor: ['#7cc25a', '#71b651'], tile: 'grass', sky: true },
  { name: 'Entrée', at: 'à l’entrée', x0: 0, z0: 20, x1: 20, z1: 34, wall: '#e8b84b', floor: ['#fff6e5', '#e6cfa3'], tile: 'check' },
  { name: 'Buffet', at: 'au buffet', x0: 20, z0: 0, x1: 34, z1: 12, wall: '#d96c3f', floor: ['#fff0d6', '#e8c08f'], tile: 'check' },
  { name: 'Cuisine', at: 'à la cuisine', x0: 34, z0: 0, x1: 46, z1: 12, wall: '#9fb0ba', floor: ['#d3dade', '#c2cbd0'], tile: 'check' },
  { name: 'Salon des mariés', at: 'au salon des mariés', x0: 20, z0: 26, x1: 34, z1: 34, wall: '#e79bb1', floor: ['#fff3f5', '#f5cdd6'], tile: 'check' },
  { name: 'Poste de sécurité', at: 'au poste de sécurité', x0: 34, z0: 26, x1: 46, z1: 34, wall: '#41507a', floor: ['#7f8bab', '#76819f'], tile: 'check' },
];
const K = kit(rooms, [[20, 6, 2.8, true], [20, 16, 4, true], [20, 23, 2.8, true], [20, 30, 2.6, true], [10, 20, 4.4, false], [27, 12, 3.4, false], [34, 8, 2.6, true], [42, 12, 2.6, false], [27, 26, 3, false], [40, 26, 2.8, false], [34, 30, 2.6, true]]);
const { prop, deco, spot, art, look, bench, chat, chair, plant, cage, props, spots } = K;
const table = (x: number, z: number) => { prop('roundtable', x, z, 1.4, 1.4, 0.8); for (const [dx, dz, y, s] of [[-1.15, 0, E, 1], [1.15, 0, W, 1], [0, -1.15, S, -1], [0, 1.15, N, 1]] as number[][]) chair(x + dx, z + dz, y, 'eat', 'S’asseoir à table', 'Je mangeais à table', [10, 24], s, '#f6e7c1'); };
const pic = (s: 'n' | 's' | 'e' | 'w', at: number, al: number, w = 1.8, h = 1.5) => art(s, at, al, w, h, 2.05, 'Regarder les photos', 'Je regardais les photos des mariés', 'Photographier les photos');

// — Salle de bal : piste, scène du DJ, tables
prop('stage', 10, 1.5, 7, 2.4, 1.6); deco('dancefloor', 10, 8, { w: 8, d: 6.4 });
for (const [x, z, y] of [[7.2, 6.2, 0.6], [9.2, 6.6, N], [11.2, 6, 2.4], [12.8, 7.6, W], [7, 8.6, E], [9.4, 9.2, 0.3], [11.6, 9.6, -0.8], [13, 10.4, -2]] as number[][]) spot('danse', 'dance', x, z, y, 'Danser', 'Je dansais sur la piste', [10, 24]);
table(3, 4.4); table(17, 9.6); table(3, 10.6); table(4, 16.4); table(16, 16.4); chat(10, 14.4, 3); prop('speaker', 5.4, 1.4, 0.9, 0.9, 1.9); prop('speaker', 14.6, 1.4, 0.9, 0.9, 1.9); deco('garland', 10, 10, { w: 18 }); plant(19.1, 19.1); plant(0.9, 19.1); pic('w', 0, 7.6); pic('s', 20, 4.6);
// — Jardin : allée, arche fleurie, fontaine
prop('arch', 43.6, 19, 1, 3.4, 3); deco('rug', 36.6, 19, { w: 12.6, d: 1.5, c: '#fff', e: '#f2b8c6' });
for (const x of [34.6, 37, 39.4]) for (const z of [16, 17.3, 20.7, 22]) { deco('chair', x, z, { yaw: E, color: '#ffffff' }); K.boxes.push({ x0: x - 0.25, x1: x + 0.25, z0: z - 0.25, z1: z + 0.25, h: 0.9 }); spot('ceremonie', 'sit', x + 0.85, z, E, 'S’asseoir à la cérémonie', 'J’attendais la cérémonie', [10, 24], [x, 0.36, z]); }
look(41.9, 18, 43.6, 19, 'Admirer les mariés', 'J’admirais les mariés'); look(41.9, 20, 43.6, 19, 'Photographier les mariés', 'Je photographiais les mariés', 'photo');
prop('fountain', 26, 18.6, 3, 3, 2.2); look(23.7, 18, 26, 18.6, 'Lancer une pièce', 'Je lançais une pièce dans la fontaine', 'shop'); look(26.6, 21, 26, 18.6, 'Admirer la fontaine', 'J’admirais la fontaine'); look(28.4, 17.6, 26, 18.6, 'Photographier la fontaine', 'Je photographiais la fontaine', 'photo');
bench(30.6, 13.2, S); bench(24, 25, N); chat(31.4, 22.8, 3); chat(23, 14, 3, 0.75, 1); for (const [x, z] of [[21, 25], [32.4, 25.1], [37, 13], [45, 13], [45, 25], [35.8, 25.1]]) prop('palm', x, z, 0.8, 0.8, 4); prop('flowers', 33.4, 14.6, 1.6, 0.8, 0.7); prop('flowers', 29.6, 25.2, 1.6, 0.8, 0.7); prop('flowers', 41, 13.1, 1.6, 0.8, 0.7);
// — Entrée : cadeaux, livre d’or, gâteau
prop('presents', 3, 31.6, 3.4, 2, 1.5); look(3.4, 29.6, 3, 31.6, 'Déposer un cadeau', 'Je déposais mon cadeau', 'shop'); look(5.6, 31.4, 3, 31.6, 'Deviner les cadeaux', 'Je regardais les cadeaux'); prop('cake', 10, 27, 1.6, 1.6, 2.2); look(8.2, 27, 10, 27, 'Admirer la pièce montée', 'J’admirais la pièce montée'); look(11.8, 26.4, 10, 27, 'Photographier la pièce montée', 'Je photographiais la pièce montée', 'photo'); look(10.4, 28.9, 10, 27, 'Goûter la crème en douce', 'Je goûtais la crème en douce', 'shop');
prop('guestbook', 16.4, 22.2, 1.4, 0.8, 1.1); spot('livre', 'shop', 16.4, 23.4, N, 'Signer le livre d’or', 'Je signais le livre d’or', [6, 12]); prop('rack', 18.2, 33.2, 2, 0.6, 1.6); deco('entrance', 10, 33.8); bench(1, 25, E); chat(14.6, 30, 3); chat(4.8, 22.6, 2, 0.6); pic('w', 0, 28.6); pic('e', 20, 27); plant(13.4, 33.1); plant(6.6, 33.1);
// — Buffet
prop('buffet', 27, 4.4, 8, 1.4, 1.1); for (const x of [23.9, 25.9, 28.1, 30.1]) { spot('buffet', 'shop', x, 5.9, N, 'Se servir au buffet', 'Je me servais au buffet', [5, 11]); } for (const x of [25, 29]) spot('buffet', 'shop', x, 2.9, S, 'Reprendre de l’attiéké', 'Je reprenais de l’attiéké', [5, 11]); prop('drinks', 33, 2.4, 1, 3, 1.1); spot('boisson', 'shop', 31.7, 2.4, E, 'Prendre un bissap', 'Je prenais un bissap', [4, 9]); table(22.8, 9.6); chat(30.8, 9.2, 3); pic('n', 0, 27); plant(20.9, 0.9);
// — Cuisine et cage
const prison = cage(40); prop('stove', 45.2, 7, 1, 4.4, 1.2); prop('shelfmetal', 38, 11.3, 3, 0.7, 2.4); prop('crates', 35.4, 1.5, 1.8, 1.7, 1.9, { k: 0 }); look(43.9, 6, 45.2, 6, 'Goûter la sauce', 'Je goûtais la sauce', 'shop'); look(43.9, 8, 45.2, 8, 'Sentir la marmite', 'Je sentais la marmite'); look(38, 9.9, 38, 11.3, 'Chercher une assiette', 'Je cherchais une assiette'); look(35.8, 3.4, 35.4, 1.5, 'Compter les cageots', 'Je comptais les cageots'); chat(36.2, 6.4, 2, 0.6); deco('fuse', 45.8, 10.6, { yaw: W });
// — Salon des mariés
prop('sofa', 27, 32.8, 3, 1, 1); for (const x of [26.2, 27.8]) spot('salon', 'sit', x, 31.4, N, 'S’asseoir sur le canapé', 'Je me reposais au salon', [8, 20], [x, 0.36, 32.7]); prop('mirror', 21, 32.6, 0.8, 1.8, 2.2); look(22.4, 32.6, 21, 32.6, 'Arranger sa tenue', 'J’arrangeais ma tenue', 'shop'); prop('photobooth', 32.6, 28.2, 1.4, 1.8, 2.4); look(30.8, 28, 32.6, 28.2, 'Poser au photomaton', 'Je posais au photomaton', 'cheer'); look(30.6, 29.2, 32.6, 28.2, 'Poser au photomaton', 'Je posais au photomaton', 'wave'); chat(24, 29, 3); deco('rug', 27, 30.2, { w: 5, d: 3, c: '#d1577b', e: '#fff' });
// — Sécurité
prop('screens', 40, 33.3, 5, 0.8, 2.2); prop('desk', 40, 31.6, 3.6, 0.9, 1); prop('lockers', 45.4, 30.4, 0.8, 4, 2.2); prop('rack', 35.4, 33.2, 2, 0.6, 1.6); bench(36.6, 26.9, S); chat(43.6, 28, 2, 0.6);

export const mariage: GameMap = {
  id: 'mariage', name: 'Grand Mariage', into: 'au mariage', from: 'du mariage', mood: 'fete', W: 46, D: 34, H, rooms, walls: K.walls, boxes: K.boxes, doors: K.doors, spots, props, arts: K.arts, artSet: 'mariage', prison, help: 1,
  copSpawn: { x: 40, z: 29.2, yaw: N }, keys: [{ x: 1, z: 1.2 }, { x: 33, z: 32.8 }, { x: 33.2, z: 11 }, { x: 1, z: 33 }], fuse: { x: 45.1, z: 10.6, yaw: E }, alarm: { x: 10, z: 3.5, yaw: N }, racks: [{ x: 18.2, z: 32.3, yaw: S }, { x: 35.4, z: 32.3, yaw: S }],
  tour: [{ x: 41, z: 19, yaw: E }, { x: 26, z: 21.2, yaw: N }, { x: 10, z: 24.8, yaw: S }, { x: 10, z: 12.4, yaw: N }, { x: 27, z: 7, yaw: N }, { x: 31.6, z: 19, yaw: E }],
  extras: [{ look: BRIDE, x: 43.5, z: 18.3, yaw: W, anims: ['wave', 'laugh', 'idle', 'cheer'] }, { look: GROOM, x: 43.5, z: 19.7, yaw: W, anims: ['idle', 'laugh', 'wave', 'talk'] }, { look: 0, x: 10, z: 0.95, yaw: S, seat: 0.5, anims: ['dance', 'dance', 'cheer', 'point'] }, { look: 4 * 4, x: 45.55, z: 4.2, yaw: W, anims: ['shop', 'talk', 'laugh'] }],
  events: [
    { kind: 'danse', news: 'Le DJ : « Tout le monde sur la piste ! »' }, { kind: 'danse', news: 'C’est leur chanson ! Tout le monde danse !' }, { kind: 'panne', news: 'Les groupes ont lâché !' }, { kind: 'fuite', news: 'Une abeille : {salle} !', sfx: 'panic' },
    { kind: 'foule', news: 'La mariée lance le bouquet !', sfx: 'camera', x: 32.4, z: 19, n: 9, r: 1.3, run: 0.7, anims: ['cheer', 'cheer', 'panic'], dur: [7, 11] },
    { kind: 'foule', news: 'On coupe le gâteau à l’entrée !', sfx: 'ding', x: 10, z: 30.4, n: 8, r: 1.2, run: 0.4, anims: ['photo', 'cheer', 'laugh'], dur: [7, 11] },
    { kind: 'dispute', news: 'Dispute au buffet : qui a fini le poulet ?', x: 27, z: 8.4, lines: ['Il restait un morceau !', 'C’est pas moi, demande à tonton !'] },
  ],
  lines: {
    npc: ['Félicitations aux mariés !', 'Tu es de quel côté, toi ?', 'Le poulet est fini déjà ?', 'Ma chaussure me fait mal.', 'Je pleure même pas.', 'C’est mon cousin, ça.', 'On mange à quelle heure ?', 'Le DJ est chaud !', 'Belle cérémonie dèh.', 'Qui a invité celui-là ?'],
    curator: 'La cheffe : « Sortez de ma cuisine ! »', tourGo: ['La photo suivante, par ici !', 'La famille, suivez-moi !', 'On se dépêche, la lumière est belle !'], tourTalk: ['Souriez !', 'Tonton, rentre le ventre !', 'Encore une, pour maman.'],
  },
  shot: [21.4, 1.9, 23.4, 33, 1.3, 17.6],
};
