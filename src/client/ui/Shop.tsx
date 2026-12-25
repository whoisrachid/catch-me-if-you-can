import { useState } from 'react';
import { GAIN, SKINS, TIERS, beauCode, lisCode, plain, skinLook } from '../../shared/krikas';
import { get, set, useStore } from '../core/store';
import { audio } from '../core/audio';
import { acheteSkin, copieCode, porte, recupere } from '../krikas';
import { face } from './art';
import { Bar, Pop, Soft, tap } from './Menus';
import { Btn, Icon } from './kit';

export const nb = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
/** La pièce d'un krika. */
export const Coin = ({ s = 26 }: { s?: number }) => <svg className="coin" width={s} height={s} viewBox="0 0 64 64" aria-hidden><circle cx="32" cy="34" r="28" fill="#b86f00" /><circle cx="32" cy="30" r="28" fill="#ffc928" /><circle cx="32" cy="30" r="21.5" fill="#ffe27a" stroke="#d98c00" strokeWidth="2.5" /><path d="M24 18v24M24 31l14-13M28 27l12 15" fill="none" stroke="#8a5200" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
/** Le porte-monnaie : il ouvre la boutique, sauf quand on y est déjà. */
export function Purse({ open }: { open?: boolean }) { const on = useStore((s) => s.krikas), k = useStore((s) => s.compte?.k ?? 0); if (!on) return null; const x = <><Coin /><b>{nb(k)}</b></>; return open ? <button type="button" className="purse" aria-label={`Boutique, tu as ${k} krikas`} onClick={tap(() => set({ screen: 'shop' }))}>{x}</button> : <div className="purse" aria-label={`${k} krikas`}>{x}</div>; }
const out = () => set({ screen: get().lobby ? 'lobby' : 'menu', danse: false });

export function Shop() {
  const c = useStore((s) => s.compte), look = useStore((s) => s.look);
  return <main className="scr shopper"><Soft g="garba" /><Bar t="Boutique" back={out}><Purse /></Bar><div className="in shop">{SKINS.map((s) => { const mine = c?.own.includes(s.id), on = look === skinLook(s.id); return <button type="button" key={s.id} className={`skin q${s.tier} ${on ? 'on' : ''}`} onClick={tap(() => set({ screen: 'skin', skin: s.id, danse: false }))}><img src={face(skinLook(s.id))} alt="" draggable={false} /><em>{TIERS[s.tier]}</em><b>{s.name}</b><span>{on ? 'Porté' : mine ? <><Icon i="check" s={15} />À toi</> : s.price ? <><Coin s={18} />{nb(s.price)}</> : `${s.wins} victoires`}</span></button>; })}</div>
    <footer className="foot trois"><Btn icon="trophy" onClick={() => set({ screen: 'missions' })}>Missions</Btn><Btn kind="main" icon="ticket" onClick={() => set({ screen: 'tombola' })}>{c?.tickets ? `Tombola (${c.tickets})` : 'Tombola'}</Btn><Btn icon="key" onClick={() => set({ codeOpen: true })}>Mon code</Btn></footer></main>;
}
/** Un skin, porté pour de vrai par le personnage en 3D à gauche. */
export function SkinView() {
  const id = useStore((s) => s.skin), s = SKINS.find((x) => x.id === id)!, c = useStore((x) => x.compte), look = useStore((x) => x.look), danse = useStore((x) => x.danse), l = skinLook(id), mine = !!c?.own.includes(id), on = look === l, k = c?.k ?? 0, [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const buy = async () => { setBusy(true); const e = await acheteSkin(id); setBusy(false); setErr(e); setAsk(false); if (!e) porte(l); }, miss = s.price - k;
  return <main className="scr looker skinview"><Bar t={s.name} back={() => set({ screen: 'shop', danse: false })}><Purse /></Bar><div className="in"><div className="box about"><em className={`tier q${s.tier}`}>{TIERS[s.tier]}</em><h2>{`«\u00a0${s.say}\u00a0»`}</h2><p>{s.what}</p><p className="lead">{s.wins && !mine ? `Gagne ${s.wins} parties en ligne contre de vrais joueurs (tu en es à ${c?.wins ?? 0}), ou tente la tombola.` : 'Un skin change ton style, pas ta force. Au cache-cache, tu reprends une tenue discrète.'}</p>{err && <p className="note bad" role="alert">{err}</p>}</div></div>
    <footer className="foot">{s.tier === 2 && <Btn icon="dance" onClick={() => { set({ danse: !danse }); if (!danse && id === 'gbaka') audio.play('pouet'); }}>{danse ? 'Stop' : 'Sa danse'}</Btn>}{mine ? <Btn kind="main" onClick={() => porte(on ? plain(l) : l)}>{on ? 'Enlever' : 'Porter'}</Btn> : !s.price ? <Btn kind="main" disabled onClick={() => {}}>{`${c?.wins ?? 0}/${s.wins} victoires`}</Btn> : <Btn kind="main" disabled={miss > 0} onClick={() => setAsk(true)}>{miss > 0 ? `Encore ${nb(miss)} krikas` : `Acheter ${nb(s.price)}`}</Btn>}</footer>
    {ask && <Pop t={s.name} above><p className="lead ctr">{`Il coûte ${nb(s.price)} krikas. Il t’en restera ${nb(k - s.price)}.`}</p><div className="two"><Btn disabled={busy} onClick={() => setAsk(false)}>Non</Btn><Btn kind="main" disabled={busy} onClick={() => void buy()}>{busy ? '…' : 'Acheter'}</Btn></div></Pop>}</main>;
}
/** Les missions du jour, et à côté ce que rapporte une manche (ou ce qu'elle vient de rapporter). */
export function Missions({ close }: { close?: () => void }) {
  const c = useStore((s) => s.compte), gain = useStore((s) => s.gain), g = close ? gain : null, rows: [string, string][] = g ? g.items.map(([t, n]) => [t, `+${n}`]) : [['Partie jouée', `+${GAIN.partie}`], ['Podium', `+${GAIN.podium}`], ['Première place', `+${GAIN.premier}`], ['Exploit du jeu', `+${GAIN.exploit}`], ['Première du jour', `+${GAIN.jour}`]];
  return <div className={`scr missions ${close ? 'over' : ''}`}><Soft g="manawa" /><Bar t={g ? 'Tes krikas' : 'Missions'} back={close ?? (() => set({ screen: 'shop' }))}><Purse /></Bar><div className="in pair"><section className="box"><h2>{g ? 'Tu as gagné' : 'Ce que tu gagnes'}</h2><ul className="gains">{rows.map(([t, n]) => <li key={t}><span>{t}</span><b>{n}</b></li>)}{!!g?.tickets && <li><span>Ticket de tombola</span><b className="tk"><Icon i="ticket" s={18} />{`+${g.tickets}`}</b></li>}</ul><p className="sum">{g ? <><Coin s={34} /><b>{`+${nb(g.total)}`}</b></> : 'En ligne seulement. Le podium paie face à de vrais joueurs.'}</p></section>
    <section className="box"><h2>Missions du jour</h2><ul className="todo">{c?.missions.map((m) => <li key={m.t} className={m.n >= m.goal ? 'ok' : ''}><Icon i={m.icon} s={26} /><div><span>{m.t}</span><i><s style={{ width: `${(m.n / m.goal) * 100}%` }} /></i></div><b>{m.n >= m.goal ? <><Icon i="check" s={16} />Fait</> : <><Coin s={20} />{m.pay}</>}</b></li>)}</ul><p className="sum">Les trois faites : un ticket de tombola. Ça change à minuit.</p></section></div></div>;
}
/** Le code secret : il remplace l'inscription. */
export function CodeBox() {
  const code = useStore((s) => s.code), [t, setT] = useState(''), [ok, setOk] = useState(false), [msg, setMsg] = useState<string | null>(null), [busy, setBusy] = useState(false), full = lisCode(t);
  return <Pop t="Mon code" above className="codebox">{code ? <><p className="lead ctr">Il garde tes krikas et tes skins. Note-le et ne le donne à personne.</p><button type="button" className="secret" aria-label="Copier mon code" onClick={() => void copieCode().then((y) => { setOk(y); if (y) setTimeout(() => setOk(false), 1600); })}><b>{beauCode(code)}</b><span><Icon i={ok ? 'check' : 'copy'} s={18} />{ok ? 'Copié' : 'Copier'}</span></button></> : <p className="lead ctr">Joue une partie en ligne : ton code sera créé tout seul.</p>}
    <form className="join" onSubmit={(e) => { e.preventDefault(); if (!full || busy) return; setBusy(true); void recupere(full).then((m) => { setBusy(false); setMsg(m ?? 'C’est bon, tout est revenu !'); if (!m) setT(''); }); }}><input id="secret" aria-label="Code d’un autre téléphone" placeholder="J’ai déjà un code" value={t} maxLength={16} autoComplete="off" autoCapitalize="characters" onChange={(e) => { setMsg(null); setT((e.target as HTMLInputElement).value.toUpperCase()); }} /><button className="btn" disabled={!full || busy}><span>Entrer</span></button></form>{msg && <p className="lead ctr" role="status">{msg}</p>}<Btn kind="main" onClick={() => set({ codeOpen: false })}>Fermer</Btn></Pop>;
}
