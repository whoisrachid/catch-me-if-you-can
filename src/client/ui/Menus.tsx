import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ARCHETYPES, COP_LOOK, PLAYABLE, VARIANTS } from '../../shared/looks';
import { MAPS } from '../../shared/maps';
import { MINIS, isMini } from '../../shared/minis';
import type { RoomInfo } from '../../shared/protocol';
import type { Role } from '../../shared/types';
import { game, goOnline, home, replay, resume, send, startSolo, toLobby } from '../actions';
import { audio } from '../core/audio';
import { tier } from '../core/quality';
import { get, set, useStore, type Settings } from '../core/store';
import { local, playSideways } from '../core/view';
import { listRooms } from '../net/session';
import { face, panelArt, softArt, type GameId } from './art';
import { BORO_RULES } from './BoroHud';
import { Keys, VoiceBox } from './Hud';
import { vestiaire } from '../krikas';
import { Btn, Icon } from './kit';
import { ouvreAide } from './Aide';
import { Coin, MesEmotes, Missions, Onglets, Purse, nb } from './Shop';
import { THUMBS } from './thumbs';
import { SKINS, skinLook, skinOf } from '../../shared/krikas';

export const tap = (f: () => void) => () => { audio.unlock(); audio.play('click'); f(); };
/** Le logo : lettres une à une, aux couleurs du pays, et l'éléphant. */
const Logo = () => <div className="logo" role="img" aria-label="Ivory Guys"><b className="iv">Ivory</b><b className="gu">Guys<Icon i="elephant" s={50} /></b></div>;
export const Bar = ({ t, back, children }: { t: string; back: () => void; children?: ReactNode }) => <header className="bar"><button type="button" className="back" aria-label="Retour" onClick={tap(back)}><Icon i="back" s={26} /></button><h1>{t}</h1><div className="end-slot">{children}</div></header>;
export const Pop = ({ t, children, className = '', above }: { t: string; children: ReactNode; className?: string; above?: boolean }) => <div className={`modal ${above ? 'above' : ''}`}><div className={`sheet ${className}`}><h1>{t}</h1>{children}</div></div>;

/** Ce que les menus disent de chaque jeu. */
const BOTS = [3, 5, 8, 11];
const GAMES: GameId[] = ['boro', 'garba', 'manawa', 'cache'];
const INFO: Record<GameId, { name: string; goal: string; rules: string[]; note?: string }> = {
  boro: { name: MINIS.boro, goal: 'Reste sur le toit du bus. Le dernier à bord gagne.', rules: BORO_RULES, note: 'Dans la vraie vie, on reste dans le bus !', },
  garba: { name: MINIS.garba, goal: 'Un seul plat pour tous. Mange plus que les autres.', rules: ['Attrape le plat, puis arrête-toi pour manger.', 'L’arracher donne une bouchée et un élan pour fuir. Coincé ? Lance-le !', 'Saute par-dessus l’huile. Le piment fait courir vite, sans pouvoir manger.', 'Les 10 dernières bouchées comptent double.'], },
  manawa: { name: MINIS.manawa, goal: 'Monte l’attiéké aux chefs maçons, sans le renverser.', rules: ['Choisis ton côté : à gauche les brouettes et les planches, à droite les sacs et la grue. Sur le toit, sers un chef encore libre.', 'Chaque choc et chaque chute renversent de l’attiéké. Tantie peut te resservir.', 'Il faut une demi-bassine pour servir. Un chef ne mange qu’une fois !', 'Parmi ceux qui ont servi, la bassine la plus pleine gagne.'], note: 'Manawa : l’aide maçon, celui qui porte tout sur le chantier.' },
  cache: { name: 'Cache-cache', goal: 'Fais-toi passer pour un visiteur, ou démasque les intrus.', rules: ['Caméléon : imite les visiteurs et libère tes complices avec la clé dorée.', 'Limier : observe, questionne, puis attrape. Un vrai visiteur attrapé, c’est une gaffe.', 'Les Caméléons gagnent si la moitié est encore libre à la fin.'], },
};
const Rules = ({ id, close }: { id: GameId; close: () => void }) => <Pop t={INFO[id].name} above><p className="lead">{INFO[id].goal}</p><ul className="rules">{INFO[id].rules.map((r) => <li key={r}>{r}</li>)}</ul>{INFO[id].note && <p className="lead">{INFO[id].note}</p>}<Btn kind="main" onClick={close}>Compris</Btn></Pop>;

/** Le sélecteur : un plateau au centre, les autres attendent sur les côtés. On touche, on glisse, ou on prend les flèches. */
export function GamePick({ value, onPick }: { value: GameId; onPick: (g: GameId) => void }) {
  const i = GAMES.indexOf(value), n = GAMES.length, x0 = useRef<[number, number] | null>(null), go = (d: number) => { audio.play('click'); onPick(GAMES[(i + d + n) % n]); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'ArrowLeft') go(-1); else if (e.code === 'ArrowRight') go(1); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  return <div className="pick" onPointerDown={(e) => { x0.current = [e.clientX, e.clientY]; }} onPointerUp={(e) => { const o = x0.current; x0.current = null; if (!o) return; const [dx] = local(e.clientX - o[0], e.clientY - o[1]); if (Math.abs(dx) > 45) go(dx < 0 ? 1 : -1); }}>
    {GAMES.map((g, k) => { const d = ((k - i + n + 1) % n) - 1; return <button type="button" key={g} className={`plate ${d ? 'off' : 'on'} ${Math.abs(d) > 1 ? 'away' : ''}`} style={{ '--k': d } as any} aria-pressed={!d} tabIndex={Math.abs(d) > 1 ? -1 : 0} aria-label={INFO[g].name} onClick={() => { if (d) go(d); }}><img src={panelArt(g)} alt="" draggable={false} /></button>; })}<b className="pname" key={value}>{INFO[value].name}</b></div>;
}
export const Soft = ({ g }: { g: GameId }) => <div className={`decor ${g}`} style={{ backgroundImage: `url(${softArt(g)})` }} aria-hidden />;

export function MapPick({ value, onPick, locked }: { value: string; onPick: (id: string) => void; locked?: boolean }) {
  return <div className="maps">{Object.values(MAPS).filter((m) => !locked || m.id === value).map((m) => <button type="button" key={m.id} disabled={locked} className={m.id === value ? 'on' : ''} aria-pressed={m.id === value} onClick={tap(() => onPick(m.id))}>{THUMBS[m.id] && <img src={THUMBS[m.id]} alt="" />}<b>{m.name}</b></button>)}</div>;
}
/** L'accueil : une seule grande action, deux petites, et les réglages rangés dans un coin. */
export function Menu() {
  const err = useStore((s) => s.error), busy = useStore((s) => s.busy), name = useStore((s) => s.name), look = useStore((s) => s.look), n = useStore((s) => s.enLigne);
  return <main className="home"><Logo /><nav className="corner"><Purse open /><button type="button" className="me" onClick={tap(() => vestiaire())}><img src={face(look)} alt="" /><span>{name || 'Mon perso'}</span></button><Btn kind="quiet" icon="gear" label="Réglages" onClick={() => set({ settingsOpen: true })} /><Btn kind="quiet" icon="info" label="Crédits" onClick={() => set({ credits: true })} /></nav>
    <nav className="go">{(busy || err) && <p className={`note ${err ? 'bad' : ''}`} role={err ? 'alert' : undefined}>{err ?? busy}</p>}{n !== null && <p className="enligne" role="status">{n} joueur{n > 1 ? 's' : ''} en ligne</p>}
      {__SOLO__ ? <Btn kind="main" icon="play" className="play" onClick={() => set({ screen: 'solo', error: null })}>Jouer</Btn> : <><Btn kind="main" icon="play" className="play" disabled={!!busy} onClick={() => goOnline('quick')}>Jouer en ligne</Btn><div className="two"><Btn icon="users" disabled={!!busy} onClick={() => set({ screen: 'join', error: null })}>Entre amis</Btn><Btn icon="bot" onClick={() => set({ screen: 'solo', error: null })}>S’entraîner</Btn></div></>}
      <footer className="sign">Jeu fait par <b>@supranegus</b></footer></nav></main>;
}
export function Credits() {
  const L = ({ h, t }: { h: string; t: string }) => <a href={h} target="_blank" rel="noreferrer">{t}</a>;
  return <Pop t="Crédits" above className="creditbox"><p><b>Ivory Guys</b>, un jeu fait par <b>@supranegus</b>.</p><dl><dt>Musique</dt><dd>« Ivory Guys », morceau original composé pour le jeu</dd><dt>Icônes</dt><dd><L h="https://phosphoricons.com" t="Phosphor" /> (MIT) et <L h="https://game-icons.net" t="game-icons.net" />, par Delapouite, Lorc et DarkZaitzev (<L h="https://creativecommons.org/licenses/by/3.0/" t="CC BY 3.0" />, couleurs modifiées)</dd><dt>Polices</dt><dd>Lilita One et Nunito (SIL Open Font)</dd><dt>Technique</dt><dd>Three.js, Preact et Colyseus (MIT)</dd></dl><Btn kind="main" onClick={() => set({ credits: false })}>Fermer</Btn></Pop>;
}
/** Entraînement : on choisit son jeu ; seul le cache-cache demande un lieu et un camp. */
export function Solo() {
  const g: GameId = useStore((s) => s.mini) ?? 'cache', bots = useStore((s) => s.bots), map = useStore((s) => s.settings.map), [step, setStep] = useState(0), [rules, setRules] = useState(false), [role, setRole] = useState<Role | null>('faux');
  const R: [Role | null, string, ReactNode][] = [['faux', 'Caméléon', <img src={face(11 * VARIANTS)} alt="" />], ['police', 'Limier', <img src={face(COP_LOOK)} alt="" />], [null, 'Au hasard', <Icon i="shuffle" s={34} />]];
  if (step) return <main className="scr"><Soft g="cache" /><Bar t="Cache-cache" back={() => setStep(0)} /><div className="in pair"><section><h2>Où ?</h2><MapPick value={map} onPick={(m) => set({ settings: { ...get().settings, map: m } })} /></section><section><h2>Dans quel camp ?</h2><div className="roles">{R.map(([r, t, p]) => <button type="button" key={t} className={`${r ?? 'any'} ${role === r ? 'on' : ''}`} aria-pressed={role === r} onClick={tap(() => setRole(r))}>{p}<b>{t}</b></button>)}</div></section></div><footer className="foot"><Btn kind="main" icon="play" onClick={() => startSolo(role)}>Jouer</Btn></footer></main>;
  return <main className="scr choose"><Soft g={g} /><Bar t="Choisis ton jeu" back={() => set({ screen: 'menu' })} /><GamePick value={g} onPick={(x) => set({ mini: x === 'cache' ? null : x })} /><p className="tipbox">{INFO[g].goal}</p>
    <footer className="foot"><Btn icon="info" onClick={() => setRules(true)}>Règles</Btn><Btn kind="main" icon="play" onClick={() => (g === 'cache' ? setStep(1) : startSolo(null))}>Jouer</Btn><Btn icon="bot" label="Changer le nombre de bots" onClick={() => set({ bots: BOTS[(BOTS.indexOf(bots) + 1) % BOTS.length] })}>{`${bots} bots`}</Btn></footer>{rules && <Rules id={g} close={() => setRules(false)} />}</main>;
}
export function Join() {
  const [code, setCode] = useState(get().invite), [rooms, setRooms] = useState<RoomInfo[] | null>(null), err = useStore((s) => s.error), busy = useStore((s) => s.busy);
  useEffect(() => set({ invite: '' }), []);
  useEffect(() => { let on = true; const f = () => listRooms().then((r) => on && setRooms(r)).catch(() => on && setRooms([])); f(); const t = setInterval(f, 4000); return () => { on = false; clearInterval(t); }; }, []);
  return <main className="scr"><Soft g="garba" /><Bar t="Entre amis" back={() => set({ screen: 'menu', error: null })} /><div className="in pair friends"><section className="box"><h2>Tes amis</h2><form className="fill" onSubmit={(e) => { e.preventDefault(); if (code.length === 5) void goOnline('join', { code }); }}><p className="lead">On t’a donné un code ? Entre-le ici.</p><div className="join"><input id="code" aria-label="Code de la partie" value={code} maxLength={5} placeholder="CODE" autoComplete="off" autoCapitalize="characters" onChange={(e) => setCode((e.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z]/g, ''))} /><button className="btn" disabled={code.length !== 5 || !!busy}><span>Entrer</span></button></div>{(err || busy) && <p className={`note ${err ? 'bad' : ''}`} role="alert">{err ?? busy}</p>}</form><Btn kind="main" icon="plus" disabled={!!busy} onClick={() => goOnline('create', { isPrivate: true })}>Créer une partie</Btn></section>
    <section className="box"><h2>Salons publics</h2><div className="fill">{rooms === null ? <p className="lead">Recherche…</p> : rooms.length ? rooms.map((r) => <button type="button" key={r.code} className="room" onClick={() => goOnline('join', { code: r.code })}><b>{r.map}</b><span>{r.players}/{r.max}</span></button>) : <p className="lead">Aucun pour l’instant. Ouvre le premier !</p>}</div><Btn kind="main" icon="plus" disabled={!!busy} onClick={() => goOnline('create', { isPrivate: false })}>Ouvrir un salon</Btn></section></div></main>;
}
/** Mon perso : les personnages du jeu d'un côté, les skins achetés ou gagnés de l'autre. */
export function Look() {
  const look = useStore((s) => s.look), lobby = useStore((s) => s.lobby), name = useStore((s) => s.name), krikas = useStore((s) => s.krikas), own = useStore((s) => s.compte?.own), sk = skinOf(look), a = sk ? -1 : look >> 2, v = sk ? -1 : look & 3, pick = (l: number) => { set({ look: l }); send('look', l); audio.play('click'); }, done = () => set({ screen: lobby ? 'lobby' : 'menu' });
  const miens = krikas ? SKINS.filter((s) => own?.includes(s.id)) : [], tiroir = useStore((s) => s.tiroir), tab = krikas ? tiroir : 'perso';
  const tete = <><Bar t={tab === 'emotes' ? 'Mes emotes' : sk?.name ?? ARCHETYPES[a]?.name ?? ''} back={done}><Purse open /></Bar></>, onglets = krikas && <Onglets L={[['perso', 'Personnages'], ['skins', 'Mes skins'], ['emotes', 'Mes emotes']]} on={tab} go={(tiroir) => set({ tiroir })} />;
  if (tab === 'emotes') return <main className="scr emos">{tete}{onglets}<div className="in"><MesEmotes /></div></main>;
  return <main className="scr looker">{tete}<div className="in">{onglets}
    {tab === 'skins' ? <>{miens.length ? <div className="faces">{miens.map((s) => { const l = skinLook(s.id), on = l === look; return <button type="button" key={s.id} aria-label={s.name} aria-pressed={on} className={`q${s.tier} ${on ? 'on' : ''}`} onClick={() => pick(l)}><img src={face(l)} alt="" draggable={false} /></button>; })}</div> : <div className="vide"><p>Tu n’as pas encore de skin.</p><Btn icon="ticket" onClick={() => set({ screen: 'shop', rayon: 'skins' })}>Voir la boutique</Btn></div>}</> : <><div className="faces">{ARCHETYPES.slice(0, PLAYABLE).map((x, i) => <button type="button" key={x.key} aria-label={x.name} aria-pressed={i === a} className={`f${i % 5} ${i === a ? 'on' : ''}`} onClick={() => pick(i * VARIANTS + Math.max(0, v))}><img src={face(i * VARIANTS)} alt="" draggable={false} /></button>)}</div>
    <div className="wear"><h2>Tenue</h2>{Array.from({ length: VARIANTS }, (_, i) => <button type="button" key={i} aria-label={`Tenue ${i + 1}`} aria-pressed={i === v} className={i === v ? 'on' : ''} onClick={() => pick((sk ? sk.base >> 2 : a) * VARIANTS + i)}>{i + 1}</button>)}</div></>}</div>
    <footer className="foot">{!lobby && <input id="pseudo" aria-label="Pseudo" value={name} maxLength={16} placeholder="Ton pseudo" autoComplete="off" onChange={(e) => set({ name: (e.target as HTMLInputElement).value })} />}<Btn kind="main" onClick={done}>C’est bon</Btn></footer></main>;
}
/** Met la partie locale en attente tant que cet écran est affiché. */
const useHold = () => { const solo = useStore((s) => s.solo); useEffect(() => { const s = game.session as { paused?: boolean } | null; if (solo && s) { s.paused = true; return () => { s.paused = get().paused; }; } }, [solo]); return solo; };
export function Pause() {
  const solo = useHold(), touch = useStore((s) => s.touch), map = useStore((s) => s.map);
  return <Pop t="Pause">{!solo && <p className="lead">La partie continue pendant ce temps.</p>}<Btn kind="main" icon="play" onClick={resume}>Reprendre</Btn><div className="two"><Btn icon="aide" onClick={() => { set({ paused: false }); ouvreAide(); }}>Règles</Btn><Btn icon="gear" onClick={() => set({ settingsOpen: true })}>Réglages</Btn></div><Btn icon="leave" onClick={home}>Quitter</Btn><VoiceBox />{!touch && <Keys mini={isMini(map) ? map : null} />}</Pop>;
}
/** Téléphone debout : la partie attend qu'on le tourne. On ne tourne l'image à sa place que s'il le demande. */
export function Turn() {
  useHold(); const code = useStore((s) => (s.lobby?.isPrivate ? s.lobby.code : ''));
  return <div className="turnme" role="dialog" aria-label="Tourne ton téléphone"><Icon i="rotate" s={92} /><h1>Tourne ton téléphone</h1><p>Le jeu se joue à l’horizontale.{code && <> Code du salon : <b>{code}</b></>}</p><p className="hint">Rien ne bouge ? Sur iPhone, ouvre le centre de contrôle et désactive le verrouillage de la rotation (le cadenas).</p><Btn onClick={playSideways}>Jouer sans tourner l’écran</Btn><button type="button" className="link" onClick={tap(home)}>Quitter</button></div>;
}
const NAMES = { eco: 'éco', basse: 'basse', moyenne: 'moyenne', haute: 'haute' };
export function decorate() { const s = get(), c = document.body.classList; c.toggle('big', s.settings.big); c.toggle('lefty', s.settings.left); c.toggle('touch', s.touch); }
export function SettingsView() {
  const s = useStore((x) => x.settings), touch = useStore((x) => x.touch), up = (p: Partial<Settings>) => { set({ settings: { ...s, ...p } }); if (p.gfx) { set({ settings: { ...get().settings, learned: null } }); game.quality(); } decorate(); };
  const row = (id: string, i: string, t: string, x: ReactNode) => <label key={id} className="line"><Icon i={i} s={26} /><span>{t}</span>{x}</label>;
  const R = (id: 'sens' | 'music' | 'sound' | 'voice', i: string, t: string, a: number, b: number, c: string) => row(id, i, t, <input id={id} type="range" min={a} max={b} step={0.05} value={s[id]} style={{ '--p': `${((s[id] - a) / (b - a)) * 100}%`, '--c': c } as any} onInput={(e) => up({ [id]: +(e.target as HTMLInputElement).value })} />);
  const T = (id: string, i: string, t: string, on: boolean, f: (v: boolean) => void) => row(id, i, t, <em className="sw"><input id={id} type="checkbox" checked={on} onChange={(e) => f((e.target as HTMLInputElement).checked)} /><i aria-hidden /></em>);
  const Q: [Settings['gfx'], string][] = [['auto', 'Automatique'], ['eco', 'Éco'], ['basse', 'Simple'], ['moyenne', 'Belle'], ['haute', 'Très belle']], [full, setFull] = useState(!!document.fullscreenElement);
  const L = [R('music', 'dance', 'Musique', 0, 1, '#ff8a1f'), R('sound', 'talk', 'Bruitages', 0, 1, '#17a062'), ...(__SOLO__ ? [] : [R('voice', 'mic', 'Voix', 0, 1, '#ffc928')]), R('sens', 'zoom', 'Caméra', 0.2, 2.5, '#35a7f2')];
  const D = [T('big', 'aa', 'Texte plus grand', s.big, (big) => up({ big })), ...(touch ? [T('left', 'hand', 'Gaucher', s.left, (left) => up({ left }))] : document.fullscreenEnabled ? [T('full', 'full', 'Plein écran', full, (v) => { setFull(v); const d = document; void (v ? d.documentElement.requestFullscreen() : d.exitFullscreen()).catch(() => setFull(!v)); })] : []), T('invert', 'flip', 'Inverser haut et bas', s.invert, (invert) => up({ invert }))];
  const Pic = row('gfx', 'map', 'Image', <select id="gfx" value={s.gfx} title={`Actuellement ${NAMES[tier()]}`} onChange={(e) => up({ gfx: (e.target as HTMLSelectElement).value as Settings['gfx'] })}>{Q.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>);
  // autant de lignes de chaque côté : l'image complète la colonne la plus courte, sinon elle passe au centre
  const level = L.length === D.length, B = level ? D : [Pic, ...D];
  return <div className="scr settings"><Soft g="garba" /><Bar t="Réglages" back={() => set({ settingsOpen: false })} /><div className="in pair"><section className="box">{L}</section><section className="box">{B}</section>{level && <section className="box wide">{Pic}</section>}</div></div>;
}
export function Results() {
  const r = useStore((s) => s.result)!, me = useStore((s) => s.hud?.me), solo = useStore((s) => s.solo), name = useStore((s) => s.name), l = useStore((s) => s.lobby), my = solo ? name || 'Joueur' : l?.players.find((p) => p.id === get().myId)?.name, win = me?.role === r.winner, gain = useStore((s) => s.gain), [more, setMore] = useState(false);
  if (more && gain) return <Missions close={() => setMore(false)} />;
  const End = <div className={gain ? 'two three' : 'two'}><Btn onClick={solo ? home : toLobby}>{solo ? 'Menu' : 'Salon'}</Btn>{gain && <button type="button" className="btn won" aria-label={`Tu as gagné ${gain.total} krikas, voir le détail`} onClick={tap(() => setMore(true))}><Coin s={24} /><span>{`+${nb(gain.total)}`}</span></button>}<Btn kind="main" icon="play" onClick={replay}>Rejouer</Btn></div>;
  if (r.mini) {
    const O = r.mini.order, i = O.findIndex((o) => o.id === me?.id), kind = r.mini.kind, pod = [O[1], O[0], O[2]].filter(Boolean);
    return <Pop t={i === 0 ? ({ boro: 'Enjaillement !', manawa: 'Meilleur manawa !' }[kind] ?? 'Ventre plein !') : i < 0 ? 'Terminé' : `${i + 1}e sur ${O.length}`} className={`end ${i === 0 ? 'win' : ''}`}><p className="lead">{r.reason}{r.mini.star && ` Roi de l’ambiance : ${r.mini.star}.`}</p><div className="podwrap"><div className="podium">{pod.map((o) => { const k = O.indexOf(o); return <div key={o.id} className={`p${k} ${o.id === me?.id ? 'me' : ''}`}><img src={face(game.lookOf(o.id))} alt="" /><b>{o.name}</b><i>{k + 1}</i></div>; })}</div>
      <ol>{O.slice(3).map((o, k) => <li key={o.id} className={o.id === me?.id ? 'me' : ''}><em>{k + 4}</em><b>{o.name}</b><span>{o.val}</span></li>)}</ol></div>{End}</Pop>;
  }
  return <Pop t={win ? 'Victoire !' : 'Défaite…'} className={`end ${win ? 'win' : ''}`}><p className="lead">{r.reason}</p><div className="stats"><div><b>{r.survivors}/{r.faux}</b>libres</div><div><b>{r.arrests}</b>captures</div><div><b>{r.escapes}</b>évasions</div></div>
    <ol>{r.scores.map((s, i) => <li key={i} className={s.name === my && !s.bot ? 'me' : ''}><Icon i={s.role === 'police' ? 'badge' : s.caught ? 'cage' : 'cam'} s={20} /><b>{s.name}</b><span>{s.points}</span></li>)}</ol>{End}</Pop>;
}
