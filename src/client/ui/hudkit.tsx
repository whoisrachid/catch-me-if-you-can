import type { ReactNode } from 'react';
import { set, useStore } from '../core/store';
import { voice } from '../core/voice';
import { game } from '../actions';
import { ouvreAide } from './Aide';
import { Btn, Icon, Key, clock } from './kit';
import { Wheel, WheelButton } from './Wheel';

/** La qualité de la connexion. À la gare elle se voit toujours ; en jeu, seulement quand ça coince. */
export function Signal({ toujours }: { toujours?: boolean }) {
  const p = useStore((s) => s.ping), solo = useStore((s) => s.solo); if (p === null || solo || (!toujours && p >= 0 && p < 260)) return null;
  return <div className={`signal ${p < 0 || p >= 400 ? 'bad' : p >= 200 ? 'mid2' : ''}`} role="status"><Icon i="wifi" s={17} />{p < 0 ? 'Réseau coupé' : `${p} ms`}</div>;
}
/** Bandeau du haut, le même dans tous les jeux : pause et jauge à gauche, consigne au centre, chrono et compteur à droite. */
export function HudTop({ chip, children, left, hot, count, label, sub, tools }: { chip: ReactNode; children?: ReactNode; left: number; hot?: boolean; count: string; label: string; sub?: ReactNode; tools?: ReactNode }) {
  const touch = useStore((s) => s.touch);
  return <>{touch && <Wheel />}<div className="top"><div className="tl">{touch && <Btn kind="quiet" icon="pause" label="Pause" onClick={() => set({ paused: true })} />}{chip}{tools}{touch && <Btn kind="quiet" icon="aide" label="Comment jouer" className="regle" onClick={ouvreAide} />}</div><div className="mid">{children}</div>
    <button type="button" className="tr" aria-label="Voir les joueurs" onClick={() => set({ board: true })}><span className={`card time ${hot ? 'hot' : ''}`}><b>{clock(left)}</b></span><span className="card count"><b>{count}</b><small>{label}</small>{sub}</span></button></div><Signal /></>;
}
export interface PadItem { icon: string; label: string; k: string; onPress: () => void; look: string; off?: boolean }
/** Les boutons sous le pouce droit : le saut, énorme, dans le coin, les deux actions autour, le reste en petit. */
export function RoundPad({ a, b, small }: { a?: PadItem; b?: PadItem; small?: ReactNode }) {
  const touch = useStore((s) => s.touch), solo = useStore((s) => s.solo), mic = useStore((s) => s.mic), tx = useStore((s) => s.tx), wheel = useStore((s) => !!s.wheel);
  const R = (p: PadItem | undefined, c: string) => p ? <button type="button" aria-label={p.label} className={`big ${c} ${p.look} ${p.off ? 'wait2' : ''}`} onPointerDown={(e) => { e.preventDefault(); p.onPress(); }}><Icon i={p.icon} s={26} /><small>{p.label}</small>{!touch && <Key k={p.k} />}</button> : <i className={c} />;
  return <div className={`padbtns ${wheel ? 'busy' : ''}`}><div className="mini">{small}{touch && !solo && <Btn kind="quiet" icon={mic === 'on' ? 'mic' : 'nomic'} label={mic === 'on' ? 'Couper le micro' : 'Parler'} className={`${mic === 'on' ? 'live' : ''} ${tx ? 'tx' : ''}`} onClick={() => voice.toggle()} />}{touch ? <><WheelButton kind="emotes" icon="smile" label="Émotes" /><WheelButton kind="phrases" icon="ask" label="Phrases" /></> : <Btn kind="quiet" icon="smile" label="Émotes et phrases" onClick={() => set({ panel: 'emotes' })} />}</div>{R(a, 'a')}{R(b, 'b')}
    <button type="button" aria-label="Sauter" className="big jump" onPointerDown={(e) => { e.preventDefault(); game.ctl.jumpAt = performance.now(); }}><Icon i="jump" s={40} />{!touch && <Key k="Espace" />}</button></div>;
}
