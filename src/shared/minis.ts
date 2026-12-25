import { BORO, BORO_NAME } from './boro/road';
import { BoroSim } from './boro/sim';
import { GARBA, GARBA_NAME } from './garba/yard';
import { GarbaSim } from './garba/sim';
import type { Seat } from './sim/sim';

/** Les minijeux. Pour en ajouter un : ses règles, son décor, son interface, puis une ligne ici. */
export type MiniId = 'boro' | 'garba';
export type MiniSim = BoroSim | GarbaSim;
export const MINIS: Record<MiniId, string> = { [BORO]: BORO_NAME, [GARBA]: GARBA_NAME } as Record<MiniId, string>;
export const isMini = (id: unknown): id is MiniId => id === BORO || id === GARBA;
export const newMini = (id: MiniId, seats: Seat[], seed: number): MiniSim => (id === BORO ? new BoroSim(seats, seed) : new GarbaSim(seats, seed));
