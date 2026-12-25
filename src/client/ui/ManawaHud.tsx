import { M, MID } from '../../shared/manawa/site';
import type { Me } from '../../shared/types';
import { set, useStore, type State } from '../core/store';
import { ChatBox, Keys, Panel, Speakers, Stick } from './Hud';
import { HudTop, RoundPad } from './hudkit';
import { Btn, Icon, act } from './kit';

type H = NonNullable<State['hud']>;
const nameOf = (m: Me, id: number) => m.mates.find((x) => x[0] === id)?.[1] ?? '';
/** Une seule consigne à la fois, selon l'endroit du chantier. */
function tip(h: H, m: Me): { text: string; icon: string; hot?: boolean; mine?: boolean } {
  const Z = m.manawa!, free = h.manawa!.chefs.filter((c) => !c).length; if (Z.done) return { text: `Chef servi ! Bassine à ${Z.att} %`, icon: 'plate', mine: true }; if (Z.fed) return { text: Z.att < M.need ? 'Tantie te ressert…' : 'C’est bon, vas-y !', icon: 'plate', mine: true };
  if (Z.zone >= 6 && Z.att < M.need) return { text: Z.zone === 6 ? 'Bassine trop vide : va chez Tantie' : 'Trop vide ! Tantie est au parasol rouge', icon: 'plate', hot: true };
  const L = m.x > MID; return { text: ['Grimpe au chantier !', 'Évite les brouettes !', Math.abs(m.x - MID) < 9 ? 'Gauche ou droite ?' : L ? 'Côté brouettes !' : 'Côté grue !', L ? 'Saute les brouettes !' : 'Évite les cibles rouges !', L ? 'Saute sur les planches !' : 'Passe entre les briques !', L ? 'Saute sur les planches !' : 'Passe entre les briques !', 'Monte au toit !', 'Saute les tuyaux !', free === 1 ? 'Dernier chef, vite !' : 'Sers un chef maçon !'][Z.zone], icon: Z.zone === 8 ? 'plate' : 'jump', hot: Z.zone === 8 && free === 1 };
}
export function ManawaHud({ h, m }: { h: H; m: Me }) {
  const touch = useStore((s) => s.touch), panel = useStore((s) => s.panel), typing = useStore((s) => s.typing), solo = useStore((s) => s.solo), toasts = useStore((s) => s.toasts), Z = m.manawa!, g = h.manawa!, free = g.chefs.filter((c) => !c).length, last = toasts[toasts.length - 1], mix = h.ph === 'mix', o = mix ? null : tip(h, m), low = Z.att < M.need;
  return <div className={`hud cam boro manawa ${Z.done ? 'served' : ''}`}>
    <HudTop left={h.left} hot={!mix && h.left < 15} count={`${free}`} label={free > 1 ? 'chefs' : free ? 'chef !' : 'servis'} chip={<div className={`chip ${low ? 'low' : ''}`} title="Ton attiéké"><Icon i="plate" s={26} /><div><span>Attiéké</span><i className="half"><u style={{ width: `${Z.att}%`, background: low ? '#ff5a4a' : '#ffe59a' }} /></i></div></div>}>
      {last && !(o?.hot || o?.mine) ? <div key={last.id} className={`msg ${last.tone}`} role="status">{last.text}</div> : o ? <div className={`msg order ${o.hot ? 'hot' : ''} ${o.mine ? 'mine' : ''}`}><Icon i={o.icon} s={24} />{o.text}</div> : mix ? <div className="msg goal">Sers un chef maçon, là-haut !</div> : null}
    </HudTop>
    {typing && touch && <ChatBox />}
    <div className="view">{mix && <div className="intro"><b>{Math.ceil(h.left)}</b><p>{h.left > 2 ? 'Manawa Run' : 'Prêt à grimper ?'}</p></div>}</div>
    {touch && typing ? null : touch && panel ? <div className="sheetrow"><Panel /></div> : <div className="bottom">
      <div className="left">{!solo && <Speakers />}{touch ? <Stick /> : <>{!solo && <ChatBox />}{mix && <Keys mini="manawa" />}</>}</div>
      <div className="slot" />
      <div className="right">{!touch && panel ? <Panel /> : <RoundPad a={Z.done ? undefined : { icon: 'run', label: 'Foncer', k: 'E', look: Z.dash ? 'on' : 'green', off: mix || Z.cd > 0, onPress: () => act({ a: 'use' }) }} b={Z.done ? undefined : { icon: 'push', label: 'Pousser', k: 'F', look: 'red', off: mix || m.cool > 0 || h.left > M.time - M.calm, onPress: () => act({ a: 'alt' }) }} />}</div>
    </div>}
  </div>;
}
export function ManawaBoard({ h, m }: { h: H; m: Me }) {
  const touch = useStore((s) => s.touch), g = h.manawa!, free = g.chefs.filter((c) => !c).length;
  return <div className="modal" onClick={() => set({ board: false })}><div className="sheet end"><h1>{free ? `${free} chef${free > 1 ? 's' : ''} à servir` : 'Tous les chefs sont servis'}</h1><p className="lead">Parmi ceux qui ont servi, la bassine la plus pleine gagne.</p><ol>{g.top.map(([id, n, ok], k) => <li key={id} className={id === m.id ? 'me' : ''}><Icon i={ok ? 'plate' : 'run'} s={20} /><b>{k + 1}. {id === m.id ? 'Toi' : nameOf(m, id)}</b><em>{n} %</em></li>)}</ol>{touch && <Btn kind="main" onClick={() => set({ board: false })}>Fermer</Btn>}</div></div>;
}
