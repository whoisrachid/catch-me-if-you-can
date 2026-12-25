import { G, plateAt } from '../../shared/garba/yard';
import { DT } from '../../shared/config';
import type { Me } from '../../shared/types';
import { game } from '../actions';
import { set, useStore, type State } from '../core/store';
import { ChatBox, Keys, Panel, Speakers, Stick } from './Hud';
import { HudTop, RoundPad } from './hudkit';
import { Btn, Icon, act } from './kit';

type H = NonNullable<State['hud']>;
const place = (n: number) => (n === 1 ? '1er' : `${n}e`);
const nameOf = (m: Me, id: number) => m.mates.find((x) => x[0] === id)?.[1] ?? '';

/** Une seule consigne à la fois. Sans le plat, la flèche montre où il est, vu de la caméra. */
function tip(h: H, m: Me): { text: string; turn: number | null; hot?: boolean } {
  const g = h.garba!, Z = m.garba!; if (Z.has) { if (Z.share <= Math.ceil(G.warn)) return { text: `Tantie s’énerve : ${Z.share}`, turn: null, hot: true }; if (Z.hot) return { text: 'Ta bouche brûle, cours !', turn: null }; return { text: Z.eat ? 'Miam !' : 'Arrête-toi et mange !', turn: null }; }
  const [x, , z] = g.plate.by ? [0, 0, 0] : plateAt(g.plate, h.t * DT), a = g.plate.by ? game.where(g.plate.by) : { x, z }; let turn: number | null = null; if (a) { const dx = a.x - m.x, dz = a.z - m.z, S = Math.sin(game.ctl.yaw), C = Math.cos(game.ctl.yaw); turn = Math.atan2(-C * dx + S * dz, S * dx + C * dz); }
  return { text: g.plate.by ? `${nameOf(m, g.plate.by)} a le plat` : 'Attrape le plat !', turn, hot: !g.plate.by };
}

export function GarbaHud({ h, m }: { h: H; m: Me }) {
  const touch = useStore((s) => s.touch), panel = useStore((s) => s.panel), typing = useStore((s) => s.typing), solo = useStore((s) => s.solo), toasts = useStore((s) => s.toasts), Z = m.garba!, g = h.garba!, last = toasts[toasts.length - 1], mix = h.ph === 'mix', o = mix ? null : tip(h, m), wait = m.cool > 0 || mix;
  return <div className="hud cam boro">
    <HudTop left={h.left} hot={!mix && h.left < 20} count={`${g.left}`} label={g.left <= G.double ? 'doubles !' : 'bouchées'} chip={<div className="chip" title="Tes bouchées"><Icon i="fork" s={26} /><div><span>{Z.score > 0 ? `${Z.score} · ${place(Z.rank)}` : 'À jeun'}</span><i><u style={{ width: `${Math.min(100, (Z.score / Math.max(1, g.top[0]?.[1] ?? 1)) * 100)}%`, background: Z.rank === 1 && Z.score ? '#ffc928' : '#3fd584' }} /></i></div></div>}>
      {o && !(last && !o.hot) ? <div className={`msg order ${o.hot ? 'hot' : ''} ${Z.has ? 'mine' : ''}`}>{o.turn !== null ? <span style={{ transform: `rotate(${o.turn}rad)` }}><Icon i="jump" s={24} /></span> : <Icon i="plate" s={24} />}{o.text}</div> : last ? <div key={last.id} className={`msg ${last.tone}`} role="status">{last.text}</div> : mix ? <div className="msg goal">Un seul plat : mange le plus de bouchées !</div> : null}
    </HudTop>
    {typing && touch && <ChatBox />}
    <div className="view">{mix && <div className="intro"><b>{Math.ceil(h.left)}</b><p>{h.left > 2 ? 'Le dernier garba' : 'Prêt à bondir ?'}</p></div>}</div>
    {touch && typing ? null : touch && panel ? <div className="sheetrow"><Panel /></div> : <div className="bottom">
      <div className="left">{!solo && <Speakers />}{touch ? <Stick /> : <>{!solo && <ChatBox />}{mix && <Keys mini="garba" />}</>}</div>
      <div className="slot" />
      <div className="right">{!touch && panel ? <Panel /> : <RoundPad a={{ icon: Z.has ? 'fork' : 'dance', label: Z.has ? 'Manger' : 'Danser', k: 'E', look: Z.eat || Z.dance ? 'on' : Z.has && !Z.hot ? 'mega' : 'green', off: Z.has && !!Z.hot, onPress: () => act({ a: 'use' }) }} b={{ icon: Z.has ? 'toss' : 'grab', label: Z.has ? 'Lancer' : 'Arracher', k: 'F', look: 'red', off: wait, onPress: () => act({ a: 'alt' }) }} />}</div>
    </div>}
  </div>;
}
export function GarbaBoard({ h, m }: { h: H; m: Me }) {
  const touch = useStore((s) => s.touch), g = h.garba!;
  return <div className="modal" onClick={() => set({ board: false })}><div className="sheet end"><h1>{g.left} bouchées au plat</h1><p className="lead">Les {G.double} dernières comptent double.</p><ol>{g.top.map(([id, n], k) => <li key={id} className={id === m.id ? 'me' : ''}><Icon i={g.plate.by === id ? 'plate' : 'fork'} s={20} /><b>{k + 1}. {id === m.id ? 'Toi' : nameOf(m, id)}</b><em>{n}</em></li>)}</ol>{touch && <Btn kind="main" onClick={() => set({ board: false })}>Fermer</Btn>}</div></div>;
}
