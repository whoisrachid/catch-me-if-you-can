import type { Box } from '../collision';
import type { Anim } from '../types';

export interface Spot {
  id: number; room: number; kind: string; anim: Anim;
  /** où l'on se place avant l'activité */ x: number; z: number; yaw: number;
  /** position pendant l'activité (chaise, banc) */ seat?: [number, number, number];
  verb: string; done: string; dur: [number, number];
}
export interface Room { name: string; at: string; x0: number; z0: number; x1: number; z1: number; wall: string; floor: [string, string]; tile: 'check' | 'wood' | 'plain' | 'carpet' }
export interface Prop { type: string; x: number; z: number; yaw?: number; [k: string]: any }
export interface Art { x: number; y: number; z: number; yaw: number; w: number; h: number; i: number }
export interface Point { x: number; z: number; yaw?: number }
/** Une map est une simple description : les règles et le rendu sont communs à toutes les maps. */
export interface GameMap {
  id: string; name: string; tagline: string; W: number; D: number; H: number;
  rooms: Room[]; walls: Box[]; boxes: Box[]; doors: { x: number; z: number; w: number; vert: boolean }[];
  spots: Spot[]; props: Prop[]; arts: Art[];
  prison: { room: number; cell: Box; door: Box; lock: Point; inside: Point };
  copSpawn: Point; keys: Point[]; fuse: Point; alarm: Point; racks: Point[]; stage: Point;
  tour: { x: number; z: number; yaw: number }[];
  events: string[];
  lines: { npc: string[]; curator: string };
}
