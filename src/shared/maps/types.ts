import type { Box } from '../collision';
import type { Anim } from '../types';

export interface Spot {
  id: number; room: number; kind: string; anim: Anim;
  /** où l'on se place avant l'activité */ x: number; z: number; yaw: number;
  /** position pendant l'activité (chaise, banc) */ seat?: [number, number, number];
  verb: string; done: string; dur: [number, number];
}
export interface Room { name: string; at: string; x0: number; z0: number; x1: number; z1: number; wall: string; floor: [string, string]; tile: 'check' | 'wood' | 'plain' | 'carpet' | 'grass'; /** à ciel ouvert */ sky?: boolean }
export interface Prop { type: string; x: number; z: number; yaw?: number; [k: string]: any }
export interface Art { x: number; y: number; z: number; yaw: number; w: number; h: number; i: number }
export interface Point { x: number; z: number; yaw?: number }
/** Événement décrit par la map. `foule` rassemble des visiteurs, `fuite` les fait courir. */
export type MapEvent =
  | { kind: 'danse' | 'panne'; news: string }
  | { kind: 'foule'; news: string; sfx: string; x: number; z: number; n: number; r: number; run?: number; anims: Anim[]; dur: [number, number] }
  | { kind: 'dispute'; news: string; x: number; z: number; lines: [string, string] }
  | { kind: 'fuite'; news: string; sfx: string };
/** Une map est une simple description : les règles et le rendu sont communs à toutes les maps. */
export interface GameMap {
  id: string; name: string; W: number; D: number; H: number;
  /** « dans le musée », « du musée » */ into: string; from: string; mood: 'musee' | 'calme' | 'marche' | 'fete';
  rooms: Room[]; walls: Box[]; boxes: Box[]; doors: { x: number; z: number; w: number; vert: boolean }[];
  spots: Spot[]; props: Prop[]; arts: Art[]; artSet: string;
  prison: { room: number; cell: Box; door: Box; lock: Point; inside: Point };
  copSpawn: Point; keys: Point[]; fuse: Point; alarm: Point; racks: Point[];
  tour: { x: number; z: number; yaw: number }[];
  /** Personnages fixes du décor (caissière, mariés) : ils ne jouent pas et ne bougent pas. */
  extras: { look: number; x: number; z: number; yaw: number; anims: Anim[]; seat?: number }[];
  events: MapEvent[]; /** ajuste l'aide à la police selon la map */ help: number;
  lines: { npc: string[]; curator: string; tourGo: string[]; tourTalk: string[] };
  /** Où photographier la map, et où regarder. */ shot: [number, number, number, number, number, number];
}
