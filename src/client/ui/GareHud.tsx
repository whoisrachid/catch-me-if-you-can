import { useState } from 'react';
import { nomJeu } from '../../shared/gare/gare';
import { MAPS } from '../../shared/maps';
import type { Lobby } from '../../shared/protocol';
import { home, send } from '../actions';
import { set, useStore } from '../core/store';
import { voice } from '../core/voice';
import { face } from './art';
import { ChatBox, Panel, Speakers, Stick } from './Hud';
import { RoundPad } from './hudkit';
import { Btn, Icon, act } from './kit';
import { Pop, tap } from './Menus';
import { Wheel } from './Wheel';

/** La consigne du moment. Une seule à la fois, comme dans les jeux. */
function consigne(l: Lobby, votes: number[] | undefined, quais: string[], quai: number): { t: string; hot?: boolean } {
  if (l.state === 'game') return { t: 'Une manche se termine…' }; if (!votes) return { t: 'Les gbakas arrivent…' };
  if (l.state === 'count') { const top = Math.max(...votes), ex = quais.filter((_, i) => votes[i] === top); return { t: ex.length > 1 ? `Le sort choisit ! Départ dans ${l.count}` : `${nomJeu(ex[0])} ! Départ dans ${l.count}`, hot: true }; }
  if (quai < 0) return { t: 'Va dans le cercle de ton jeu' }; const on = l.players.filter((p) => p.online), reste = on.length - votes.reduce((a, b) => a + b, 0);
  if (on.length < 2) return { t: 'Invite un ami, ou lance avec des bots' }; const loin = on.filter((p) => !p.la); return { t: loin.length === 1 && reste === 1 ? `On attend ${loin[0].name}` : `On attend encore ${reste} joueur${reste > 1 ? 's' : ''}` };
}
/** Le lobby : la gare de gbakas. */
export function GareView() {
  const l = useStore((s) => s.lobby), g = useStore((s) => s.hud?.gare), m = useStore((s) => s.hud?.me?.gare), me = useStore((s) => s.myId), touch = useStore((s) => s.touch), panel = useStore((s) => s.panel), typing = useStore((s) => s.typing), toasts = useStore((s) => s.toasts), [ok, setOk] = useState(false), [liste, setListe] = useState(false); if (!l) return null;
  const c = consigne(l, g?.votes, g?.quais ?? [], m?.quai ?? -1), last = toasts[toasts.length - 1], host = l.host === me, copie = () => { navigator.clipboard?.writeText(l.code).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => {}); };
  return <><div className="hud cam gare">{touch && <Wheel />}
    <div className="top"><div className="tl"><Btn kind="quiet" icon="back" label="Quitter le salon" onClick={home} /><Btn kind="quiet" icon="user" label="Mon perso" onClick={() => set({ screen: 'look' })} /><Btn kind="quiet" icon="users" label="Joueurs et réglages du salon" onClick={() => setListe(true)} /></div>
      <div className="mid">{last ? <div key={last.id} className={`msg ${last.tone}`} role="status">{last.text}</div> : <div className={`msg ${c.hot ? 'order' : 'goal'}`} role="status">{c.t}</div>}</div>
      <button type="button" className="tr code" aria-label={`Copier le code ${l.code}`} onClick={tap(copie)}><small>Code</small><b>{ok ? 'Copié !' : l.code}</b></button></div>
    {typing && touch && <ChatBox />}
    <div className="view"></div>
    {touch && typing ? null : touch && panel ? <div className="sheetrow"><Panel /></div> : <div className="bottom"><div className="left"><Speakers />{touch ? <Stick /> : <ChatBox />}</div><div className="slot">{host && l.state !== 'game' && !(l.state === 'count' && l.force) && !typing && <Btn kind="main" icon="play" className="lancer" onClick={() => send('start')}>{l.state === 'count' ? 'Partir' : 'Lancer'}</Btn>}</div><div className="right">{!touch && panel ? <Panel /> : <RoundPad small={!touch && <Btn kind="quiet" icon="talk" label="Écrire (Entrée)" onClick={() => set({ typing: true, panel: null })} />} b={{ icon: 'dance', label: 'Danser', k: 'E', look: m?.dance ? 'on' : 'green', onPress: () => act({ a: 'use' }) }} />}</div></div>}
  </div>{liste && <Salon l={l} host={host} close={() => setListe(false)} />}</>;
}
/** Qui est là, qui l'on coupe, et pour l'hôte les réglages de la prochaine manche. */
function Salon({ l, host, close }: { l: Lobby; host: boolean; close: () => void }) {
  const me = useStore((s) => s.myId), muted = useStore((s) => s.muted), hear = useStore((s) => s.hear), free = host && l.state === 'lobby';
  return <Pop t={`${l.players.length} joueur${l.players.length > 1 ? 's' : ''}`} above className="salon"><ul className="players">{l.players.map((p) => <li key={p.id} className={!p.online ? 'off' : p.la ? 'ready' : ''}><img src={face(p.look)} alt="" /><b>{p.name}</b><span>{!p.online ? 'coupé' : p.id === l.host ? 'hôte' : p.la ? '' : 'dans un menu'}</span>{p.id !== me && <button type="button" className={`voix ${muted.includes(p.name) ? '' : 'on'}`} aria-label={muted.includes(p.name) ? `Rétablir la voix de ${p.name}` : `Couper la voix de ${p.name}`} onClick={tap(() => voice.mute(p.name))}><Icon i={muted.includes(p.name) ? 'nomic' : 'mic'} s={18} /></button>}</li>)}</ul>
    <div className="bas"><label className="line"><Icon i="mic" s={26} /><span>Entendre les voix</span><em className="sw"><input id="ecoute" type="checkbox" checked={hear} onChange={(e) => voice.hear((e.target as HTMLInputElement).checked)} /><i aria-hidden /></em></label><label><small>Participants</small><select id="fill" value={l.fill} disabled={!free} onChange={(e) => send('opts', { fill: +(e.target as HTMLSelectElement).value })}>{[0, 4, 6, 8, 10, 12, 16].map((n) => <option key={n} value={n}>{n ? `${n} en tout` : 'Sans bots'}</option>)}</select></label><label><small>Lieu du cache-cache</small><select id="lieu" value={l.lieu} disabled={!free} onChange={(e) => send('opts', { lieu: (e.target as HTMLSelectElement).value })}><option value="hasard">Au hasard</option>{Object.values(MAPS).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div><Btn kind="main" onClick={close}>Fermer</Btn></Pop>;
}
