import { useEffect, useRef, useState } from 'react';
import { CFG } from '../../shared/config';
import { MAPS } from '../../shared/maps';
import { EMOTES, PHRASES, type Me } from '../../shared/types';
import { game, send } from '../actions';
import { get, set, useStore, type State } from '../core/store';
import { voice } from '../core/voice';
import { BoroBoard, BoroHud } from './BoroHud';
import { GarbaBoard, GarbaHud } from './GarbaHud';
import { Btn, Icon, Key, act, clock } from './kit';

type H = NonNullable<State['hud']>;

/** La consigne du moment, en une phrase courte. Elle s'affiche quelques secondes quand elle change. */
function goal(h: H, m: Me, touch: boolean) {
  const need = h.total - h.quota + 1;
  if (m.role === 'police') return h.ph === 'mix' ? 'Les Caméléons se cachent. Prépare-toi !' : m.camp > 0.6 ? 'Éloigne-toi de la cage !' : h.sealed ? 'Cage scellée : attrape les derniers !' : `Mets ${need} Caméléon${need > 1 ? 's' : ''} en cage`;
  if (m.prisoner) return h.cell ? 'La cage est ouverte : cours !' : h.sealed ? 'Cage scellée. Encourage tes complices !' : 'Un complice peut venir t’ouvrir';
  if (h.ph === 'mix') return 'Trouve vite une activité !';
  if (h.dance) return touch ? 'Tout le monde danse ! Ouvre les émotes' : 'Tout le monde danse ! Appuie sur 1';
  if (m.key) return 'Tu as la clé : ouvre la cage !';
  if (h.pris.length && !h.sealed) return 'Un complice est en cage : trouve la clé dorée';
  return 'Fais comme les visiteurs';
}

export function Hud() {
  const h = useStore((s) => s.hud), touch = useStore((s) => s.touch), panel = useStore((s) => s.panel), verdict = useStore((s) => s.verdict), intro = useStore((s) => s.intro), plan = useStore((s) => s.plan), typing = useStore((s) => s.typing), solo = useStore((s) => s.solo);
  if (!h?.me) return <div className="wait">C’est parti…</div>; if (h.boro) return <BoroHud h={h} m={h.me} />; if (h.garba) return <GarbaHud h={h} m={h.me} />;
  const m = h.me, cop = m.role === 'police', big = performance.now() - intro < 3600, sheet = !!m.q || !!panel;
  return <div className={`hud ${cop ? 'cop' : 'cam'}`}>
    <div className="top">
      <RoleChip m={m} h={h} />
      <button type="button" className="score" aria-label="Voir les joueurs" onClick={() => set({ board: true })}><b className={h.left < 30 && h.ph !== 'mix' ? 'hot' : ''}>{clock(h.left)}</b><Pips h={h} /></button>
      <div className="tools">{touch && <><Btn kind="quiet" icon="map" label="Plan" className={plan ? 'on' : ''} onClick={() => set({ plan: !plan })} /><Btn kind="quiet" icon="pause" label="Pause" onClick={() => set({ paused: true })} /></>}</div>
    </div>
    <div className="under">{touch && plan && !sheet ? <Plan m={m} /> : <Feed text={goal(h, m, touch)} clue={m.clues[0]} place={touch ? roomName(m) : ''} />}</div>
    {typing && touch && <ChatBox />}
    <div className="view">{big && <div className="intro"><Icon i={cop ? 'badge' : 'cam'} s={76} /><b>{cop ? 'Limier' : 'Caméléon'}</b><p>{cop ? 'Trouve ceux qui font semblant' : 'Fais semblant d’être un visiteur'}</p></div>}</div>
    {touch && typing ? null : touch && sheet ? <div className="sheetrow">{m.q ? <Quiz m={m} /> : <Panel />}</div> : <div className="bottom">
      <div className="left">{!solo && <Speakers />}{touch ? <Stick /> : <>{!solo && <ChatBox />}<Help /></>}</div>
      <div className="slot">{m.q ? <Quiz m={m} /> : m.prog ? <div className="prog"><span>{m.prog.label}</span><i><u style={{ width: `${m.prog.p * 100}%` }} /></i></div> : verdict ? <div className={`verdict ${verdict.ok ? 'ok' : 'ko'}`}><b>{verdict.answer}</b><span>{verdict.ok ? 'Réponse crédible' : 'Réponse louche'}</span></div>
        : <>{m.use && <button type="button" className="do" onClick={() => act({ a: 'use' })}>{touch ? <Icon i={cop ? 'ask' : 'tap'} s={22} /> : <Key k="E" />}{m.use}</button>}{m.alt && <button type="button" className={`do ${cop ? 'red' : 'soft'}`} onClick={() => act({ a: 'alt' })}>{touch ? <Icon i={cop ? 'cuffs' : 'mask'} s={22} /> : <Key k="F" />}{m.alt}</button>}</>}</div>
      <div className="right">{touch ? <Pad cop={cop} /> : panel ? <Panel /> : <Plan m={m} />}</div>
    </div>}
  </div>;
}

/** Rôle, et la seule jauge utile à ce rôle. */
function RoleChip({ m, h }: { m: Me; h: H }) {
  const cop = m.role === 'police', left = h.maxErrs - h.errs;
  return <div className="chip" title={cop ? 'Gaffes restantes' : 'Niveau de drap'}><Icon i={cop ? 'badge' : 'cam'} s={30} /><div>{cop ? <><span>{left} gaffe{left > 1 ? 's' : ''}</span><i><u style={{ width: `${(left / h.maxErrs) * 100}%`, background: left > 2 ? '#7fb0ff' : '#ff5a4a' }} /></i></> : <><span>{m.prisoner ? 'En cage' : 'Drap'}</span><i><u style={{ width: `${m.prisoner ? 0 : Math.min(100, m.susp)}%`, background: m.susp > 65 ? '#ff5a4a' : m.susp > 35 ? '#ffb02e' : '#3fd584' }} /></i></>}</div>{m.key && <em><Icon i="key" s={20} /></em>}</div>;
}
/** Un point par Caméléon : vert s'il est libre, barré s'il est en cage. Le trait marque la moitié à garder. */
function Pips({ h }: { h: H }) { return <span className="pips" aria-label={`${h.alive} Caméléons libres sur ${h.total}, il en faut ${h.quota}`}>{Array.from({ length: h.total }, (_, i) => <i key={i} className={`${i < h.alive ? 'on' : ''} ${i === h.quota - 1 && h.quota < h.total ? 'goal' : ''}`} />)}</span>; }

/** Un seul message à la fois : l'annonce la plus récente, sinon la consigne quand elle vient de changer. */
const roomName = (m: Me) => MAPS[get().map].rooms.find((r) => m.x >= r.x0 && m.x < r.x1 && m.z >= r.z0 && m.z < r.z1)?.name ?? '';
function Feed({ text, clue, place }: { text: string; clue?: string; place: string }) {
  const t = useStore((s) => s.toasts), cop = useStore((s) => s.hud?.me?.role === 'police'), [show, setShow] = useState(true), last = t[t.length - 1];
  useEffect(() => { setShow(true); const k = setTimeout(() => setShow(false), 6500); return () => clearTimeout(k); }, [text]);
  const [here, setHere] = useState(false); useEffect(() => { setHere(true); const k = setTimeout(() => setHere(false), 2600); return () => clearTimeout(k); }, [place]);
  if (last) return <div key={last.id} className={`msg ${last.tone}`} role="status">{last.text}</div>;
  if (show) return <div className="msg goal">{text}</div>;
  if (here && place) return <div className="msg place">{place}</div>; // au téléphone, le plan est fermé : on dit où l'on entre
  return cop && clue ? <div className="msg clue">{clue}</div> : null;
}
function Quiz({ m }: { m: Me }) { const q = m.q!; return <div className="quiz" role="dialog" aria-label="Question piège"><b>{q.text}</b><i><u style={{ width: `${(q.left / CFG.answerTime) * 100}%` }} /></i><div>{q.opts.map((o, i) => <button type="button" key={o} onClick={() => act({ a: 'answer', i })}><Key k={String(i + 1)} />{o}</button>)}</div></div>; }

export function Panel() {
  const p = useStore((s) => s.panel), solo = useStore((s) => s.solo), touch = useStore((s) => s.touch), E = p === 'emotes', L = E ? EMOTES.map((e) => e.label) : PHRASES;
  return <div className="panel"><nav><button type="button" className={E ? 'on' : ''} onClick={() => set({ panel: 'emotes' })}>Émotes{!touch && ' (T)'}</button><button type="button" className={E ? '' : 'on'} onClick={() => set({ panel: 'phrases' })}>Phrases{!touch && ' (V)'}</button>{touch && !solo && <button type="button" onClick={() => set({ panel: null, typing: true })}>Écrire</button>}<Btn kind="quiet" icon="close" label="Fermer" onClick={() => set({ panel: null })} /></nav><div>{L.map((t, i) => <button type="button" key={t} onClick={() => { act({ a: E ? 'emote' : 'phrase', i }); set({ panel: null }); }}>{!touch && <Key k={String(i + 1)} />}{E && <Icon i={EMOTES[i].anim} s={22} />}{t}</button>)}</div></div>;
}

/** Chat d'équipe : les derniers messages s'effacent seuls, le champ n'apparaît que pour écrire. */
export function ChatBox() {
  const chat = useStore((s) => s.chat), typing = useStore((s) => s.typing), touch = useStore((s) => s.touch), [t, setT] = useState(''), [, tick] = useState(0), r = useRef<HTMLInputElement>(null);
  useEffect(() => { if (typing) r.current?.focus(); }, [typing]); useEffect(() => { const k = setInterval(() => tick((n) => n + 1), 2000); return () => clearInterval(k); }, []);
  const now = Date.now(), L = chat.filter((m) => typing || now - (m.at ?? 0) < 9000).slice(touch ? -2 : -4), close = () => { set({ typing: false }); game.ctl.grab(); };
  if (!L.length && !typing) return null;
  return <div className="chatbox">{L.map((m, i) => <p key={i}><b>{m.from}</b> {m.text}</p>)}{typing && <form onSubmit={(e) => { e.preventDefault(); if (t.trim()) send('chat', t); setT(''); close(); }}><input ref={r} id="gamechat" aria-label="Ton message" value={t} maxLength={120} autoComplete="off" placeholder="Ton message" onChange={(e) => setT((e.target as HTMLInputElement).value)} onBlur={() => set({ typing: false })} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }} /></form>}</div>;
}
/** L'aide clavier ne reste que le temps de la mise en place. On la retrouve dans le menu Pause. */
function Help() { const mix = useStore((s) => s.hud?.ph === 'mix'); return mix ? <Keys /> : null; }
export const Keys = ({ mini }: { mini?: string | null }) => { const solo = useStore((s) => s.solo); return <div className="keys">{([['ZQSD', 'Bouger'], ...(mini ? [] : [['Maj', 'Courir']]), ['Espace', 'Sauter'], ['E', mini === 'boro' ? 'Danser' : mini ? 'Manger' : 'Agir'], ...(mini ? [['F', mini === 'boro' ? 'Pousser' : 'Arracher']] : []), ['T', 'Émotes'], ['V', 'Phrases'], ['Tab', 'Joueurs'], ...(solo ? [] : [['Entrée', 'Chat'], ['C', 'Parler']])] as [string, string][]).map(([k, t]) => <span key={k}><Key k={k} />{t}</span>)}</div>; };

/** Plan des salles : il montre les lieux et toi, jamais les équipes. */
function Plan({ m: me }: { m: Me }) {
  const id = useStore((s) => s.map), m = MAPS[id], room = m.rooms.find((r) => me.x >= r.x0 && me.x < r.x1 && me.z >= r.z0 && me.z < r.z1), p = m.prison.cell;
  return <div className="plan"><svg viewBox={`-1 -1 ${m.W + 2} ${m.D + 2}`} aria-label="Plan">{m.rooms.map((r) => <rect key={r.name} x={r.x0 + 0.3} y={r.z0 + 0.3} width={r.x1 - r.x0 - 0.6} height={r.z1 - r.z0 - 0.6} rx="1" className={r === room ? 'here' : ''} />)}{m.doors.map((d, i) => <rect key={i} className="gap" x={d.x - (d.vert ? 0.5 : d.w / 2)} y={d.z - (d.vert ? d.w / 2 : 0.5)} width={d.vert ? 1 : d.w} height={d.vert ? d.w : 1} />)}<rect className="jail" x={p.x0} y={p.z0} width={p.x1 - p.x0} height={p.z1 - p.z0} rx=".6" />{me.keyAt && <circle cx={me.keyAt[0]} cy={me.keyAt[1]} r="1.300" className="gold" />}<path d="M0 -2.200L1.700 1.800 0 .9-1.700 1.800Z" className="you" transform={`translate(${me.x} ${me.z}) rotate(${180 - (me.yaw * 180) / Math.PI})`} /></svg><span>{room?.name}</span></div>;
}

/** Manette flottante : elle naît là où le pouce se pose. Le reste de l'écran oriente la caméra. */
export function Stick() {
  const ring = useRef<HTMLDivElement>(null), dot = useRef<HTMLElement>(null), o = useRef<{ id: number; x: number; y: number } | null>(null), l = useRef<{ id: number; x: number; y: number } | null>(null), c = game.ctl;
  const rest = () => { o.current = null; c.joy = { x: 0, y: 0 }; if (ring.current) ring.current.style.transform = ''; if (dot.current) dot.current.style.transform = ''; };
  useEffect(() => rest, []);
  return <><div className="zone move" onPointerDown={(e) => { if (o.current) return; const z = e.currentTarget as HTMLElement; z.setPointerCapture(e.pointerId); o.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; const b = ring.current!.getBoundingClientRect(); ring.current!.style.transform = `translate(${e.clientX - b.left - b.width / 2}px,${e.clientY - b.top - b.height / 2}px)`; }}
    onPointerMove={(e) => { if (o.current?.id !== e.pointerId) return; const dx = e.clientX - o.current.x, dy = e.clientY - o.current.y, d = Math.max(1, Math.hypot(dx, dy) / 44), x = dx / d, y = dy / d; dot.current!.style.transform = `translate(${x}px,${y}px)`; c.joy = { x: x / 44, y: y / 44 }; }} onPointerUp={(e) => { if (o.current?.id === e.pointerId) rest(); }} onPointerCancel={rest} />
    <div className="zone aim" onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); l.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; }} onPointerMove={(e) => { if (l.current?.id !== e.pointerId) return; c.look(e.clientX - l.current.x, e.clientY - l.current.y, 2.4); l.current.x = e.clientX; l.current.y = e.clientY; }} onPointerUp={() => { l.current = null; }} onPointerCancel={() => { l.current = null; }} />
    <div className="stick" ref={ring}><i ref={dot} /></div></>;
}
/** Qui parle dans l'équipe. Sur ordinateur, c'est aussi le rappel de la touche pour parler. */
export function Speakers() {
  const t = useStore((s) => s.talking), mic = useStore((s) => s.mic), tx = useStore((s) => s.tx), touch = useStore((s) => s.touch), show = mic !== 'off' && !touch;
  if (!t.length && !show) return null;
  return <div className="speak">{show && <span className={tx ? 'tx' : ''}><Icon i="mic" s={16} />{mic === 'ask' ? 'Autorise le micro' : 'Toi'}</span>}{t.slice(0, touch ? 2 : 3).map(([id, n]) => <span key={id} className="tx"><Icon i="mic" s={16} />{n}</span>)}</div>;
}
/** Réglages de la voix : tout couper, ou couper une seule personne. */
export function VoiceBox() {
  const solo = useStore((s) => s.solo), hear = useStore((s) => s.hear), heard = useStore((s) => s.heard), muted = useStore((s) => s.muted); if (solo) return null;
  return <div className="voicebox" onClick={(e) => e.stopPropagation()}><label className="check"><input id="hear" type="checkbox" checked={hear} onChange={(e) => voice.hear((e.target as HTMLInputElement).checked)} />Voix de mon équipe</label>{hear && heard.map(([id, n]) => <button type="button" key={id} className={muted.includes(id) ? 'off' : ''} onClick={() => voice.mute(id)}><Icon i={muted.includes(id) ? 'nomic' : 'mic'} s={18} />{n}<em>{muted.includes(id) ? 'Rétablir' : 'Couper'}</em></button>)}</div>;
}
function Pad({ cop }: { cop: boolean }) {
  const solo = useStore((s) => s.solo), mic = useStore((s) => s.mic), tx = useStore((s) => s.tx);
  const c = game.ctl, [run, setRun] = useState(c.touchRun), [aim, setAim] = useState(c.aim);
  return <div className="padbtns"><Btn kind="quiet" icon="smile" label="Émotes et phrases" onClick={() => set({ panel: 'emotes' })} />{cop ? <Btn kind="quiet" icon="zoom" label="Zoom" className={aim ? 'on' : ''} onClick={() => { c.aim = !c.aim; setAim(c.aim); }} /> : <Btn kind="quiet" icon="jump" label="Sauter" onClick={() => { c.jumpAt = performance.now(); }} />}{!solo && <Btn kind="quiet" icon={mic === 'on' ? 'mic' : 'nomic'} label={mic === 'on' ? 'Couper le micro' : 'Parler à mon équipe'} className={`${mic === 'on' ? 'live' : ''} ${tx ? 'tx' : ''}`} onClick={() => voice.toggle()} />}<Btn kind="quiet" icon="run" label="Courir" className={`${solo ? 'wide' : ''} ${run ? 'on' : ''}`} onClick={() => { c.touchRun = !c.touchRun; setRun(c.touchRun); }} /></div>;
}

export function Board() {
  const h = useStore((s) => s.hud), touch = useStore((s) => s.touch); if (!h?.me) return null; const m = h.me; if (h.boro) return <BoroBoard h={h} m={m} />; if (h.garba) return <GarbaBoard h={h} m={m} />;
  return <div className="modal" onClick={() => set({ board: false })}><div className="sheet"><h1>{h.alive} libre{h.alive > 1 ? 's' : ''}, {h.pris.length} en cage</h1><p className="lead">{m.role === 'police' ? `Mets-en ${h.total - h.quota + 1} en cage pour gagner.` : `Il faut ${h.quota} Caméléon${h.quota > 1 ? 's' : ''} libre${h.quota > 1 ? 's' : ''} à la fin.`}</p>
    <dl><dt>Limiers</dt><dd>{h.cops.map(([, n]) => n).join(', ')}</dd>{m.role === 'faux' && <><dt>Tes complices</dt><dd>{m.mates.length ? m.mates.map(([, n]) => n).join(', ') : 'Tu es seul sur ce coup !'}</dd></>}<dt>En cage</dt><dd>{h.pris.length ? h.pris.join(', ') : 'Personne pour l’instant'}</dd>{m.clues.length > 0 && <><dt>Kpakpato</dt><dd>{m.clues.join('. ')}.</dd></>}</dl><VoiceBox />{touch && <Btn kind="main" onClick={() => set({ board: false })}>Fermer</Btn>}</div></div>;
}
export const touchNow = () => get().touch;
