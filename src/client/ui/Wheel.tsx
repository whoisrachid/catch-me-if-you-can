import { useEffect, useRef } from 'react';
import { EMOTES, PHRASES } from '../../shared/types';
import { audio } from '../core/audio';
import { get, set, useStore } from '../core/store';
import { local } from '../core/view';
import { Icon, act } from './kit';

export type WheelKind = 'emotes' | 'phrases';
/** Huit directions, en partant du haut, dans le sens des aiguilles : décalage à l'écran, en pixels. */
const SPOT: [number, number][] = [[0, -94], [98, -47], [122, 0], [98, 47], [0, 94], [-98, 47], [-136, 0], [-98, -47]];
const DEAD = 20; // en dessous, on n'a encore rien choisi
const pick = (kind: WheelKind, i: number) => { act({ a: kind === 'emotes' ? 'emote' : 'phrase', i }); audio.play('click'); set({ wheel: null }); };

/** Bouton de la roulette : appuyer, glisser, relâcher. Un simple appui la laisse ouverte. */
export function WheelButton({ kind, icon, label }: { kind: WheelKind; icon: string; label: string }) {
  const at = useRef<{ id: number; x: number; y: number; was: boolean } | null>(null), on = useStore((s) => s.wheel?.kind === kind);
  const stop = () => { at.current = null; set({ wheel: null }); };
  return <button type="button" aria-label={label} aria-expanded={on} className={`btn quiet round ${on ? 'on' : ''}`} onPointerDown={(e) => {
    e.preventDefault(); if (at.current) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); at.current = { id: e.pointerId, x: e.clientX, y: e.clientY, was: get().wheel?.kind === kind }; set({ wheel: { kind, i: -1, open: false } });
  }} onPointerMove={(e) => {
    const o = at.current; if (!o || o.id !== e.pointerId) return; const [x, y] = local(e.clientX - o.x, e.clientY - o.y), i = Math.hypot(x, y) < DEAD ? -1 : (Math.round(Math.atan2(x, -y) / (Math.PI / 4)) + 8) % 8, w = get().wheel;
    if (w && w.i !== i) { set({ wheel: { ...w, i } }); if (i >= 0) navigator.vibrate?.(8); }
  }} onPointerUp={(e) => {
    const o = at.current, w = get().wheel; if (!o || o.id !== e.pointerId) return; at.current = null; if (w && w.i >= 0) pick(kind, w.i); else set({ wheel: o.was ? null : { kind, i: -1, open: true } });
  }} onPointerCancel={stop}><Icon i={icon} /></button>;
}

/** La roulette, au centre. Pendant qu'on glisse, elle ne capte rien : le joystick et la caméra restent actifs. */
export function Wheel() {
  const w = useStore((s) => s.wheel), solo = useStore((s) => s.solo), open = !!w?.open;
  useEffect(() => { if (!open) return; const k = setTimeout(() => set({ wheel: null }), 6000), out = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.('.wheel,.mini,.zone.move')) set({ wheel: null }); }; addEventListener('pointerdown', out, true); return () => { clearTimeout(k); removeEventListener('pointerdown', out, true); }; }, [open, w?.kind]);
  if (!w) return null; const L = w.kind === 'emotes' ? EMOTES.map((e) => e.label) : PHRASES;
  return <div className={`wheel ${open ? 'open' : ''}`} role="menu" aria-label={w.kind === 'emotes' ? 'Émotes' : 'Phrases'}>
    {L.map((t, i) => <button type="button" role="menuitem" key={t} className={i === w.i ? 'on' : ''} style={{ left: `calc(50% + ${SPOT[i][0]}px)`, top: `calc(50% + ${SPOT[i][1]}px)` }} onClick={() => pick(w.kind, i)}>{w.kind === 'emotes' && <Icon i={EMOTES[i].anim} s={20} />}{t}</button>)}
    {open && w.kind === 'phrases' && !solo ? <button type="button" className="hub write" onClick={() => set({ wheel: null, typing: true })}>Écrire</button> : <button type="button" className="hub" aria-label="Fermer" onClick={() => set({ wheel: null })}><Icon i="close" s={18} /></button>}</div>;
}
