import { BORO, BORO_NAME } from './boro/road';
import { BoroSim } from './boro/sim';
import { GARBA, GARBA_NAME } from './garba/yard';
import { GarbaSim } from './garba/sim';
import { MANAWA, MANAWA_NAME } from './manawa/site';
import { ManawaSim } from './manawa/sim';
import type { Seat } from './sim/sim';

/** Les minijeux. Pour en ajouter un : ses règles, son décor, son interface, puis une ligne ici. */
export type MiniId = 'boro' | 'garba' | 'manawa';
export type MiniSim = BoroSim | GarbaSim | ManawaSim;
export const MINIS: Record<MiniId, string> = { [BORO]: BORO_NAME, [GARBA]: GARBA_NAME, [MANAWA]: MANAWA_NAME } as Record<MiniId, string>;
export const isMini = (id: unknown): id is MiniId => id === BORO || id === GARBA || id === MANAWA;
export const newMini = (id: MiniId, seats: Seat[], seed: number): MiniSim => (id === BORO ? new BoroSim(seats, seed) : id === MANAWA ? new ManawaSim(seats, seed) : new GarbaSim(seats, seed));
