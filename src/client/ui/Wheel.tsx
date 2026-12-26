import { useEffect, useRef } from 'react';
import { emoOf } from '../../shared/krikas';
import { EMOTES, LIBRES, PHRASES } from '../../shared/types';
import { audio } from '../core/audio';
import { get, set, useStore } from '../core/store';
import { local } from '../core/view';
import { maRoulette } from '../krikas';
import { geste } from './art';
import { Icon, act } from './kit';

/** Le petit dessin d'une emote : une icône, ou sa vignette si elle s'achète. */
export const Geste = ({ i, s }: { i: number; s: number }) => (i < LIBRES ? <Icon i={EMOTES[i].anim} s={s} /> : <img className={`geste q${emoOf(i)!.tier}`} src={geste(i)} alt="" draggable={false} style={{ width: s + 8, height: s + 8 }} />);

export type WheelKind = 'emotes' | 'phrases';
/** Huit directions, en partant du haut, dans le sens des aiguilles : décalage à l'écran, en pixels. */
const SPOT: [number, number][] = [[0, -94], [98, -47], [122, 0], [98, 47], [0, 94], [-98, 47], [-136, 0], [-98, -47]];
const DEAD = 20; // en dessous, on n'a encore rien choisi
const pick = (kind: WheelKind, i: number) => { act(kind === 'emotes' ? { a: 'emote', i: maRoulette()[i] } : { a: 'phrase', i }); audio.play('click'); set({ wheel: null }); };

/** Bouton de la roulette : appuyer, glisser, relâcher. Un simple appui la laisse ouverte. */
export function WheelButton({ kind, icon, label }: { kind: WheelKind; icon: string; label: string }) {
  const at = useRef<{ id: number; x: number; y: number; t: number; was: boolean } | null>(null), on = useStore((s) => s.wheel?.kind === kind);
  const stop = () => { at.current = null; set({ wheel: null }); };
  /** Fin du geste, d'où qu'elle vienne : on choisit la phrase visée, sinon la roulette reste ouverte et se touche. */
  const fini = () => { const o = at.current, w = get().wheel; if (!o) return; at.current = null; if (w && w.i >= 0) pick(kind, w.i); else set({ wheel: o.was ? null : { kind, i: -1, open: true } }); };
  // Safari sur iPhone oublie parfois de dire que le doigt est levé (notification, geste du système, bouton redessiné) : on l'apprend autrement, et rien ne reste figé
  const F = useRef({ fini, stop }); F.current = { fini, stop };
  useEffect(() => {
    if (!on) { at.current = null; return; }
    const id = () => at.current?.id, up = (e: PointerEvent) => { if (id() === e.pointerId) F.current.fini(); }, gone = (e: PointerEvent) => { if (id() === e.pointerId) F.current.stop(); }, leve = (e: TouchEvent) => { if (at.current && !e.touches.length) setTimeout(() => F.current.fini(), 0); }, cache = () => { if (at.current) F.current.stop(); };
    addEventListener('pointerup', up); addEventListener('pointercancel', gone); addEventListener('touchend', leve, true); addEventListener('touchcancel', leve, true); addEventListener('blur', cache); document.addEventListener('visibilitychange', cache);
    // un doigt vraiment posé bouge ou se lève : au bout de quatre secondes sans choix, elle s'ouvre pour de bon et se referme seule
    const k = setInterval(() => { const o = at.current; if (o && (get().wheel?.i ?? -1) < 0 && performance.now() - o.t > 4000) F.current.fini(); }, 500);
    return () => { clearInterval(k); removeEventListener('pointerup', up); removeEventListener('pointercancel', gone); removeEventListener('touchend', leve, true); removeEventListener('touchcancel', leve, true); removeEventListener('blur', cache); document.removeEventListener('visibilitychange', cache); };
  }, [on]);
  useEffect(() => () => { if (at.current) F.current.stop(); }, []);
  return <button type="button" aria-label={label} aria-expanded={on} className={`btn quiet round ${on ? 'on' : ''}`} onPointerDown={(e) => {
    e.preventDefault(); if (at.current && at.current.id === e.pointerId) return; try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } at.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), was: get().wheel?.kind === kind }; set({ wheel: { kind, i: -1, open: false } });
  }} onPointerMove={(e) => {
    const o = at.current; if (!o || o.id !== e.pointerId) return; const [x, y] = local(e.clientX - o.x, e.clientY - o.y), i = Math.hypot(x, y) < DEAD ? -1 : (Math.round(Math.atan2(x, -y) / (Math.PI / 4)) + 8) % 8, w = get().wheel;
    if (w && w.i !== i) { set({ wheel: { ...w, i } }); if (i >= 0) navigator.vibrate?.(8); }
  }} onPointerUp={(e) => { if (at.current?.id === e.pointerId) fini(); }} onPointerCancel={stop}><Icon i={icon} /></button>;
}

/** La roulette, au centre. Pendant qu'on glisse, elle ne capte rien : le joystick et la caméra restent actifs. */
export function Wheel() {
  const w = useStore((s) => s.wheel), solo = useStore((s) => s.solo), open = !!w?.open; useStore((s) => s.roue); useStore((s) => s.compte);
  useEffect(() => { if (!open) return; const k = setTimeout(() => set({ wheel: null }), 6000), out = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.('.wheel,.mini,.zone.move')) set({ wheel: null }); }; addEventListener('pointerdown', out, true); return () => { clearTimeout(k); removeEventListener('pointerdown', out, true); }; }, [open, w?.kind]);
  if (!w) return null; const R = maRoulette(), L = w.kind === 'emotes' ? R.map((i) => EMOTES[i].label) : PHRASES;
  return <div className={`wheel ${open ? 'open' : ''}`} role="menu" aria-label={w.kind === 'emotes' ? 'Émotes' : 'Phrases'}>
    {L.map((t, i) => <button type="button" role="menuitem" key={t} className={i === w.i ? 'on' : ''} style={{ left: `calc(50% + ${SPOT[i][0]}px)`, top: `calc(50% + ${SPOT[i][1]}px)` }} onClick={() => pick(w.kind, i)}>{w.kind === 'emotes' && <Geste i={R[i]} s={20} />}{t}</button>)}
    {open && w.kind === 'phrases' && !solo ? <button type="button" className="hub write" onClick={() => set({ wheel: null, typing: true })}>Écrire</button> : <button type="button" className="hub" aria-label="Fermer" onClick={() => set({ wheel: null })}><Icon i="close" s={18} /></button>}</div>;
}
