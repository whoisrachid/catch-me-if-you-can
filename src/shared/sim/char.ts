import type { Anim, Body, Input, Role } from '../types';

export interface Brain {
  path: [number, number][]; i: number; speed: number; run: boolean; goal: number; until: number; fav: number;
  mode: 'free' | 'go' | 'act' | 'pause' | 'tour' | 'event' | 'job' | 'still'; done?: () => void; face?: number;
  // policiers contrôlés par l'ordinateur
  sus: Map<number, number>; target: number; nextCheck: number;
  // faux PNJ contrôlés par l'ordinateur
  nextSlip: number; nextHelp: number; danceAt: number;
}

export interface Char {
  id: number; look: number; b: Body; room: number; roomAt: number; prevRoom: number;
  anim: Anim; emote: Anim | null; emoteUntil: number;
  spot: number; spotAt: number; from: [number, number]; lastDone: string | null; lastSpot: number;
  moving: boolean; running: boolean;
  frozenUntil: number; frozenAnim: Anim; alertUntil: number; checkedUntil: number;
  brain: Brain | null;
  p: Player | null;
}

/** Données d'un participant (humain ou bot). Les simples PNJ n'en ont pas. */
export interface Player {
  key: string; name: string; bot: boolean; role: Role; queue: Input[]; seq: number; lastIn: number;
  susp: number; idle: number; walk: number; prisoner: boolean; hasKey: boolean; graceUntil: number;
  cool: number; stunUntil: number; camp: number; campTold: boolean; outfitAt: number;
  job: { kind: 'pick' | 'fuse' | 'alarm' | 'rack'; t: number; need: number; label: string } | null;
  caught: boolean; arrests: number; errors: number; rescues: number; points: number; acts: number; lastChat: number;
}

export interface Check { cop: number; target: number; until: number; q: string; opts: string[]; right: number; answer: number; revealAt: number }

export const newBrain = (now: number, speed: number, fav: number): Brain => ({
  path: [], i: 0, speed, run: false, goal: -1, until: now, fav, mode: 'free', sus: new Map(), target: -1, nextCheck: now + 14, nextSlip: now + 25, nextHelp: now + 12, danceAt: 0,
});
