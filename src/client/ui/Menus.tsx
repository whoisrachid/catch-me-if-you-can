import { useEffect, useState } from 'react';
import { copsFor, quotaFor } from '../../shared/config';
import { ARCHETYPES, PLAYABLE, VARIANTS } from '../../shared/looks';
import { MAPS } from '../../shared/maps';
import type { RoomInfo } from '../../shared/protocol';
import type { Role } from '../../shared/types';
import { game, goOnline, home, replay, resume, send, startSolo, toLobby } from '../actions';
import { audio } from '../core/audio';
import { tier } from '../core/quality';
import { get, set, useStore, type Settings } from '../core/store';
import { listRooms } from '../net/session';
import { Keys, VoiceBox } from './Hud';
import { Btn, Icon } from './kit';
import { THUMBS } from './thumbs';

const Logo = () => <div className="logo"><b>Catch Me</b><span>if you can</span><i aria-hidden /></div>;
const lookName = (l: number) => ARCHETYPES[l >> 2]?.name ?? '';
const Head = ({ t, back }: { t: string; back: () => void }) => <header className="head"><Btn kind="quiet" icon="close" label="Retour" onClick={back} /><h1>{t}</h1></header>;

export function MapPick({ value, onPick, locked }: { value: string; onPick: (id: string) => void; locked?: boolean }) {
  return <div className="maps">{Object.values(MAPS).filter((m) => !locked || m.id === value).map((m) => <button type="button" key={m.id} disabled={locked} className={m.id === value ? 'on' : ''} aria-pressed={m.id === value} onClick={() => { audio.play('click'); onPick(m.id); }}>{THUMBS[m.id] && <img src={THUMBS[m.id]} alt="" loading="lazy" />}<b>{m.name}</b></button>)}</div>;
}
export function Menu() {
  const err = useStore((s) => s.error), busy = useStore((s) => s.busy), name = useStore((s) => s.name);
  return <main className="menu"><Logo /><nav>
    {__SOLO__ ? <Btn kind="main" icon="play" onClick={() => set({ screen: 'solo', error: null })}>Jouer</Btn> : <><Btn kind="main" icon="play" disabled={!!busy} onClick={() => goOnline('quick')}>Jouer en ligne</Btn><div className="two"><Btn icon="plus" disabled={!!busy} onClick={() => goOnline('create', { isPrivate: true })}>Créer</Btn><Btn icon="enter" onClick={() => set({ screen: 'join', error: null })}>Rejoindre</Btn></div><Btn icon="bot" onClick={() => set({ screen: 'solo', error: null })}>S’entraîner</Btn></>}
    <div className="two"><Btn icon="user" onClick={() => set({ screen: 'look' })}>{name || 'Mon perso'}</Btn><Btn icon="gear" onClick={() => set({ settingsOpen: true })}>Réglages</Btn></div></nav>
    {(busy || err || __SOLO__) && <p className={`note ${err ? 'bad' : ''}`} role={err ? 'alert' : undefined}>{err ?? busy ?? 'Version d’essai avec des bots'}</p>}</main>;
}
export function Solo() {
  const map = useStore((s) => s.settings.map), [role, setRole] = useState<Role | null>('faux'), R: [Role | null, string, string][] = [['faux', 'cam', 'Caméléon'], ['police', 'badge', 'Limier'], [null, 'shuffle', 'Au hasard']];
  return <main className="page"><Head t="Entraînement" back={() => set({ screen: 'menu' })} /><div className="body split"><h2>Où ?</h2><MapPick value={map} onPick={(m) => set({ settings: { ...get().settings, map: m } })} /><h2>Dans quel camp ?</h2><div className="roles">{R.map(([r, i, t]) => <button type="button" key={t} className={`${r ?? 'any'} ${role === r ? 'on' : ''}`} aria-pressed={role === r} onClick={() => { audio.play('click'); setRole(r); }}><Icon i={i} s={34} /><b>{t}</b></button>)}</div><p className="lead">{role === 'police' ? 'Observe, questionne, attrape. Un vrai visiteur attrapé, c’est une gaffe.' : role === 'faux' ? 'Imite les visiteurs et libère tes complices. Il faut garder la moitié des Caméléons libres.' : 'Le jeu choisit pour toi.'}</p></div><footer><Btn kind="main" icon="play" onClick={() => startSolo(role)}>C’est parti</Btn></footer></main>;
}
export function Join() {
  const [code, setCode] = useState(''), [rooms, setRooms] = useState<RoomInfo[] | null>(null), err = useStore((s) => s.error), busy = useStore((s) => s.busy);
  useEffect(() => { let on = true; const f = () => listRooms().then((r) => on && setRooms(r)).catch(() => on && setRooms([])); f(); const t = setInterval(f, 4000); return () => { on = false; clearInterval(t); }; }, []);
  return <main className="page small"><Head t="Rejoindre" back={() => set({ screen: 'menu', error: null })} /><div className="body"><form className="join" onSubmit={(e) => { e.preventDefault(); if (code.length === 5) void goOnline('join', { code }); }}><input id="code" aria-label="Code de la partie" value={code} maxLength={5} placeholder="CODE" autoComplete="off" autoCapitalize="characters" onChange={(e) => setCode((e.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z]/g, ''))} /><button className="btn main" disabled={code.length !== 5 || !!busy}><span>Entrer</span></button></form>{err && <p className="note bad" role="alert">{err}</p>}
    <h2>Salons ouverts</h2>{rooms === null ? <p className="lead">Recherche…</p> : rooms.length ? rooms.map((r) => <button type="button" key={r.code} className="room" onClick={() => goOnline('join', { code: r.code })}><b>{r.map}</b><span>{r.players}/{r.max}</span></button>) : <p className="lead">Aucun salon ouvert pour l’instant.</p>}</div><footer><Btn icon="plus" onClick={() => goOnline('create', { isPrivate: false })}>Ouvrir un salon public</Btn></footer></main>;
}
export function Look() {
  const look = useStore((s) => s.look), lobby = useStore((s) => s.lobby), name = useStore((s) => s.name), a = look >> 2, v = look & 3, pick = (l: number) => { set({ look: l }); send('look', l); audio.play('click'); }, done = () => set({ screen: lobby ? 'lobby' : 'menu' });
  return <main className="page dock"><Head t={lookName(look)} back={done} /><div className="body">{!lobby && <label className="field">Pseudo<input id="pseudo" value={name} maxLength={16} placeholder="Joueur" onChange={(e) => set({ name: (e.target as HTMLInputElement).value })} /></label>}<div className="looks">{ARCHETYPES.slice(0, PLAYABLE).map((x, i) => <button type="button" key={x.key} className={i === a ? 'on' : ''} onClick={() => pick(i * VARIANTS + v)}>{x.name.replace(/^(Le |La |L’|L')/, '').replace(/^./, (c) => c.toUpperCase())}</button>)}</div><div className="looks four">{Array.from({ length: VARIANTS }, (_, i) => <button type="button" key={i} className={i === v ? 'on' : ''} onClick={() => pick(a * VARIANTS + i)}>Tenue {i + 1}</button>)}</div></div><footer><Btn kind="main" onClick={done}>C’est bon</Btn></footer></main>;
}
export function LobbyView() {
  const l = useStore((s) => s.lobby), me = useStore((s) => s.myId), chat = useStore((s) => s.chat), [t, setT] = useState(''), [ok, setOk] = useState(false); if (!l) return null;
  const host = l.host === me, mine = l.players.find((p) => p.id === me), total = Math.max(l.players.length, l.fill), cops = copsFor(total), wait = l.players.filter((p) => p.online && !p.ready && p.id !== l.host).length;
  return <main className="page wide"><header className="head"><Btn kind="quiet" icon="close" label="Quitter le salon" onClick={home} /><h1>Salon</h1><button type="button" className="code" onClick={() => { navigator.clipboard?.writeText(l.code).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => {}); }}><small>{ok ? 'Copié !' : 'Code'}</small><b>{l.code}</b></button></header>
    <div className="body cols"><section><MapPick value={l.map} locked={!host || l.state !== 'lobby'} onPick={(map) => send('opts', { map })} /><ul className="players">{l.players.map((p) => <li key={p.id} className={!p.online ? 'off' : p.ready || p.id === l.host ? 'ready' : ''}><b>{p.name}</b><span>{!p.online ? 'déconnecté' : p.id === l.host ? 'hôte' : p.ready ? 'prêt' : '…'}</span></li>)}</ul></section>
      <section><label className="field">Participants<select id="fill" value={l.fill} disabled={!host} onChange={(e) => send('opts', { fill: +(e.target as HTMLSelectElement).value })}>{[0, 4, 6, 8, 10, 12, 16].map((n) => <option key={n} value={n}>{n ? `${n} avec des bots` : 'Sans bots'}</option>)}</select></label><p className="lead">{total >= 2 ? `${cops} Limier${cops > 1 ? 's' : ''} contre ${total - cops} Caméléon${total - cops > 1 ? 's' : ''}, ${quotaFor(total - cops)} à garder libre${quotaFor(total - cops) > 1 ? 's' : ''}.` : 'Il faut au moins 2 participants.'}</p>
        <div className="talk"><div>{chat.slice(-20).map((m, i) => <p key={i}><b>{m.from}</b> {m.text}</p>)}</div><form onSubmit={(e) => { e.preventDefault(); if (t.trim()) send('chat', t); setT(''); }}><input id="lobbychat" aria-label="Message" placeholder="Écris un message" value={t} maxLength={120} autoComplete="off" onChange={(e) => setT((e.target as HTMLInputElement).value)} /></form></div></section></div>
    <footer><Btn icon="user" onClick={() => set({ screen: 'look' })}>Perso</Btn>{l.state === 'game' ? <Btn kind="main" disabled onClick={() => {}}>Manche en cours…</Btn> : l.state === 'count' ? <Btn kind="main" disabled onClick={() => {}}>{`Départ dans ${l.count}…`}</Btn> : host ? <Btn kind="main" icon="play" onClick={() => send('start')}>{wait ? `Attente (${wait})` : 'Lancer'}</Btn> : <Btn kind="main" onClick={() => send('ready', !mine?.ready)}>{mine?.ready ? 'Annuler' : 'Je suis prêt'}</Btn>}</footer></main>;
}
export function Pause() {
  const solo = useStore((s) => s.solo), touch = useStore((s) => s.touch); useEffect(() => { const s = game.session as { paused?: boolean } | null; if (solo && s) { s.paused = true; return () => { s.paused = false; }; } }, [solo]);
  return <div className="modal"><div className="sheet"><h1>Pause</h1>{!solo && <p className="lead">La partie continue pendant ce temps.</p>}<Btn kind="main" icon="play" onClick={resume}>Reprendre</Btn><Btn icon="gear" onClick={() => set({ settingsOpen: true })}>Réglages</Btn><Btn icon="leave" onClick={home}>Quitter la partie</Btn><VoiceBox />{!touch && <Keys />}</div></div>;
}
const NAMES = { eco: 'éco', basse: 'basse', moyenne: 'moyenne', haute: 'haute' };
export function decorate() { const s = get(), c = document.body.classList; c.toggle('big', s.settings.big); c.toggle('lefty', s.settings.left); c.toggle('touch', s.touch); }
export function SettingsView() {
  const s = useStore((x) => x.settings), touch = useStore((x) => x.touch), up = (p: Partial<Settings>) => { set({ settings: { ...s, ...p } }); if (p.gfx) { set({ settings: { ...get().settings, learned: null } }); game.quality(); } decorate(); };
  const R = (id: 'sens' | 'music' | 'sound' | 'voice', t: string, a: number, b: number) => <label className="field">{t}<input id={id} type="range" min={a} max={b} step={0.05} value={s[id]} onInput={(e) => up({ [id]: +(e.target as HTMLInputElement).value })} /></label>, C = (id: 'invert' | 'big' | 'left', t: string) => <label className="check"><input id={id} type="checkbox" checked={s[id]} onChange={(e) => up({ [id]: (e.target as HTMLInputElement).checked })} />{t}</label>;
  return <div className="modal above"><div className="sheet"><h1>Réglages</h1>{R('music', 'Musique', 0, 1)}{R('sound', 'Bruitages', 0, 1)}{!__SOLO__ && R('voice', 'Voix de l’équipe', 0, 1)}{R('sens', 'Vitesse de la caméra', 0.2, 2.5)}<label className="field">Image<select id="quality" value={s.gfx} onChange={(e) => up({ gfx: (e.target as HTMLSelectElement).value as Settings['gfx'] })}><option value="auto">Automatique ({NAMES[tier()]})</option><option value="eco">Éco, économise la batterie</option><option value="basse">Basse</option><option value="moyenne">Moyenne</option><option value="haute">Haute</option></select></label>{C('big', 'Texte plus grand')}{touch && C('left', 'Commandes pour gaucher')}{C('invert', 'Inverser haut et bas')}{document.fullscreenEnabled && <Btn onClick={() => { const d = document; void (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen()).catch(() => {}); }}>Plein écran</Btn>}<Btn kind="main" onClick={() => set({ settingsOpen: false })}>Fermer</Btn><p className="credits">Icônes : Phosphor (MIT) et <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>, par Delapouite, Lorc et DarkZaitzev (CC BY 3.0)</p></div></div>;
}
export function Results() {
  const r = useStore((s) => s.result)!, me = useStore((s) => s.hud?.me), solo = useStore((s) => s.solo), name = useStore((s) => s.name), l = useStore((s) => s.lobby), my = solo ? name || 'Joueur' : l?.players.find((p) => p.id === get().myId)?.name, win = me?.role === r.winner;
  return <div className="modal"><div className={`sheet end ${win ? 'win' : 'lose'}`}><h1>{win ? 'Victoire !' : 'Défaite…'}</h1><p className="lead">{r.reason}</p><div className="stats"><div><b>{r.survivors}/{r.faux}</b>libres</div><div><b>{r.arrests}</b>captures</div><div><b>{r.escapes}</b>évasions</div></div>
    <ol>{r.scores.map((s, i) => <li key={i} className={s.name === my && !s.bot ? 'me' : ''}><Icon i={s.role === 'police' ? 'badge' : s.caught ? 'cage' : 'cam'} s={20} /><b>{s.name}</b><em>{s.points}</em></li>)}</ol><div className="two"><Btn onClick={solo ? home : toLobby}>{solo ? 'Menu' : 'Salon'}</Btn><Btn kind="main" icon="play" onClick={replay}>Rejouer</Btn></div></div></div>;
}
