import { forceAt, type RoadEv } from '../../shared/boro/road';
import { DT } from '../../shared/config';
import type { Me } from '../../shared/types';
import { game } from '../actions';
import { set, useStore, type State } from '../core/store';
import { ChatBox, Keys, Panel, Speakers, Stick } from './Hud';
import { HudTop, RoundPad } from './hudkit';
import { Btn, Icon, Key, act } from './kit';

type H = NonNullable<State['hud']>;
/** L'ordre du moment. La flèche montre de quel côté courir, vu de la caméra. */
export function order(evs: RoadEv[], t: number): { text: string; to: [number, number] | null; hot: boolean } | null {
  const e = evs.filter((q) => q[2] - t < 1.8 && q[2] + Math.max(q[3], 0.05) > t).sort((a, b) => a[2] - b[2])[0]; if (!e) return null; const [, k, t0, , dir] = e, hot = t0 - t < 0.7;
  if (k === 'virage') return { text: 'Virage !', to: [-dir, 0], hot }; if (k === 'branche') return { text: 'Manguier !', to: [-dir, 0], hot };
  if (k === 'frein') return { text: 'Il freine !', to: [0, -1], hot }; if (k === 'gaz') return { text: 'Il accélère !', to: [0, 1], hot };
  return { text: t0 - t < 0.3 ? 'Saute !' : 'Dos d’âne…', to: null, hot };
}

export function BoroHud({ h, m }: { h: H; m: Me }) {
  const touch = useStore((s) => s.touch), panel = useStore((s) => s.panel), typing = useStore((s) => s.typing), solo = useStore((s) => s.solo), toasts = useStore((s) => s.toasts), Z = m.boro!, ev = h.boro!.ev, t = Math.max(game.boroTime, h.t * DT), o = h.ph === 'play' && !Z.rank && Z.hang < 0 ? order(ev, t) : null, last = toasts[toasts.length - 1], ready = m.susp >= 100, off = !!Z.rank || h.ph !== 'play', shake = forceAt(ev, t).some((f) => Math.abs(f) > 4);
  const yaw = game.ctl.yaw, S = Math.sin(yaw), C = Math.cos(yaw), turn = o?.to ? Math.atan2(-C * o.to[0] + S * o.to[1], S * o.to[0] + C * o.to[1]) : 0;
  return <div className="hud cam boro">
    <HudTop left={h.left} hot={h.ph === 'play' && h.left < 15} count={`${h.alive}/${h.total}`} label="à bord" chip={<div className="chip" title="Ambiance"><Icon i="dance" s={26} /><div><span>{ready ? 'Méga !' : 'Ambiance'}</span><i><u style={{ width: `${m.susp}%`, background: ready ? '#ffc928' : shake && Z.dance ? '#ff8a1f' : '#3fd584' }} /></i></div></div>}>
      {o ? <div className={`msg order ${o.hot ? 'hot' : ''}`}><span style={{ transform: `rotate(${turn}rad)` }}><Icon i="jump" s={26} /></span>{o.text}</div> : last ? <div key={last.id} className={`msg ${last.tone}`} role="status">{last.text}</div> : Z.rank ? <div className="msg goal">{Z.rank}e place. Tu regardes la fin.</div> : h.ph === 'mix' ? <div className="msg goal">Reste sur le toit le plus longtemps possible</div> : null}
    </HudTop>
    {typing && touch && <ChatBox />}
    <div className="view">{h.ph === 'mix' && <div className="intro"><b>{Math.ceil(h.left)}</b><p>{h.left > 2 ? 'Boro d’enjaillement' : 'Tenez-vous bien !'}</p></div>}</div>
    {touch && typing ? null : touch && panel ? <div className="sheetrow"><Panel /></div> : <div className="bottom">
      <div className="left">{!solo && <Speakers />}{touch ? <Stick /> : <>{!solo && <ChatBox />}{h.ph === 'mix' && <Keys mini="boro" />}</>}</div>
      <div className="slot">{Z.hang >= 0 ? <button type="button" className="do climb" onPointerDown={() => act({ a: 'use' })}>{!touch && <Key k="Espace" />}<span>Remonte ! Tape vite<i><u style={{ width: `${Z.hang * 100}%` }} /></i></span></button> : Z.rank ? <button type="button" className="do soft" onClick={() => set({ paused: true })}>{!touch && <Key k="Échap" />}Quitter</button> : null}</div>
      <div className="right">{!touch && panel ? <Panel /> : !Z.rank && <RoundPad a={{ icon: 'dance', label: 'Danser', k: 'E', look: Z.dance ? 'on' : 'green', onPress: () => act({ a: 'use' }) }} b={{ icon: 'push', label: ready ? 'Méga !' : 'Pousser', k: 'F', look: ready ? 'mega' : 'red', off: m.cool > 0 || off, onPress: () => act({ a: 'alt' }) }} />}</div>
    </div>}
  </div>;
}
export function BoroBoard({ h, m }: { h: H; m: Me }) {
  const touch = useStore((s) => s.touch);
  return <div className="modal" onClick={() => set({ board: false })}><div className="sheet"><h1>{h.alive} à bord sur {h.total}</h1><p className="lead">Le dernier sur le toit gagne. Au terminus, c’est la meilleure ambiance.</p><dl><dt>Encore sur le toit</dt><dd>{[...(m.boro!.rank ? [] : ['Toi']), ...m.mates.map(([, n]) => n)].join(', ')}</dd></dl>{touch && <Btn kind="main" onClick={() => set({ board: false })}>Fermer</Btn>}</div></div>;
}
/** Ce que le menu dit de chaque minijeu. */
export const BORO_RULES = ['Cours du côté de la flèche quand le bus tourne ou freine.', 'Saute sur les dos d’âne, évite les branches.', 'Danse pour remplir l’ambiance : pleine, elle déclenche la méga pousse.', 'Si tu glisses, tu peux remonter une seule fois.'];
