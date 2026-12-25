import { useRef, useState } from 'react';
import { CHANCES, LOT_KRIKAS, SKINS, TIERS, skinLook, type Lot } from '../../shared/krikas';
import { audio } from '../core/audio';
import { set, useStore } from '../core/store';
import { porte, tirage } from '../krikas';
import { face } from './art';
import { Bar, Pop, Soft } from './Menus';
import { Coin, Purse, nb } from './Shop';
import { Btn } from './kit';

const TEINTE = ['#17a062', '#1c62b8', '#f08a12'], calme = matchMedia('(prefers-reduced-motion: reduce)');
/** Les parts de la roue : leur taille est la vraie chance. `sur` : tirage garanti, plus aucune part simple. */
const parts = (sur: boolean) => { const T = sur ? [1, 1, 1, 1, 1, 2] : [0, 1, 0, 1, 0, 1, 0, 2], n = [0, 1, 2].map((t) => T.filter((x) => x === t).length), tot = sur ? 100 - CHANCES[0] : 100; let a = 0; return T.map((tier) => { const w = ((CHANCES[tier] / n[tier]) * 360) / tot, p = { tier, a, w }; a += w; return p; }); };
const pt = (deg: number, r: number) => { const t = ((deg - 90) * Math.PI) / 180; return `${(160 + Math.cos(t) * r).toFixed(1)} ${(160 + Math.sin(t) * r).toFixed(1)}`; };

export function Tombola() {
  const c = useStore((s) => s.compte), [sur, setSur] = useState((c?.avant ?? 10) <= 1), [rot, setRot] = useState(0), [busy, setBusy] = useState(false), [lot, setLot] = useState<Lot | null>(null), [err, setErr] = useState<string | null>(null), last = useRef(0), P = parts(sur), n = c?.tickets ?? 0, avant = c?.avant ?? 10, tot = sur ? 100 - CHANCES[0] : 100, skin = SKINS.find((s) => s.id === lot?.skin);
  const go = async () => {
    setBusy(true); setErr(null); const r = await tirage(); if ('err' in r) { setBusy(false); setErr(r.err); return; }
    const L = P.filter((p) => p.tier === r.lot.tier), p = L[Math.floor(Math.random() * L.length)], but = p.a + p.w * (0.2 + Math.random() * 0.6), ms = calme.matches ? 300 : 4200; last.current = Math.ceil(last.current / 360) * 360 + 360 * (calme.matches ? 0 : 5) + 360 - but; setRot(last.current);
    if (!calme.matches) for (let i = 0; i < 16; i++) setTimeout(() => audio.play('click'), 3600 * (1 - Math.pow(1 - i / 16, 0.45)));
    setTimeout(() => { set({ compte: r.compte }); setBusy(false); setLot(r.lot); audio.play(r.lot.tier ? 'win' : 'good'); }, ms + 250);
  }, ferme = () => { setLot(null); setSur((c?.avant ?? 10) <= 1); };
  return <main className="scr tombola"><Soft g="garba" /><Bar t="Tombola du quartier" back={() => { if (!busy) set({ screen: 'shop' }); }}><Purse /></Bar><div className="in tombo"><section className="roue"><svg viewBox="0 0 320 320" aria-hidden><circle cx="160" cy="160" r="156" fill="#0b2a20" /><g style={{ transform: `rotate(${rot}deg)`, transformOrigin: '160px 160px', transition: `transform ${calme.matches ? 0.3 : 4.2}s cubic-bezier(.12,.72,.12,1)` }}>{P.map((p) => <g key={p.a}><path d={`M160 160L${pt(p.a, 148)}A148 148 0 0 1 ${pt(p.a + p.w, 148)}Z`} fill={TEINTE[p.tier]} stroke="#fff" strokeWidth="4" strokeLinejoin="round" />{p.w > 25 && <text transform={`rotate(${p.a + p.w / 2} 160 160) translate(160 66)`} textAnchor="middle" fill="#fff" fontSize="21">{TIERS[p.tier]}</text>}</g>)}{[P[P.length - 1]].map((p) => <path key="o" transform={`rotate(${p.a + p.w / 2} 160 160) translate(160 46)`} d="M0-13l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#fff" />)}</g><circle cx="160" cy="160" r="26" fill="#0b2a20" stroke="#fff" strokeWidth="5" /><path d="M160 40l-17-36h34z" fill="#ffc928" stroke="#fff" strokeWidth="4" strokeLinejoin="round" /></svg></section>
    <section className="box"><h2>{sur ? 'Rare garanti !' : 'Tes chances'}</h2><ul className="odds">{[2, 1, 0].filter((t) => !sur || t).map((t) => <li key={t} style={{ background: TEINTE[t] }}><span>{TIERS[t]}</span><b>{`${Math.round((CHANCES[t] / tot) * 100)} %`}</b></li>)}</ul><p className="sum">{err ?? (n ? `Rare garanti dans ${avant} ${avant > 1 ? 'tirages' : 'tirage'} au plus. Jamais deux fois le même skin.` : 'Fais les trois missions du jour pour gagner un ticket.')}</p>{n || busy ? <Btn kind="main" icon="ticket" disabled={busy} onClick={() => void go()}>{busy ? 'Ça tourne…' : `Tirer (${n} ${n > 1 ? 'tickets' : 'ticket'})`}</Btn> : <Btn kind="main" icon="trophy" onClick={() => set({ screen: 'missions' })}>Voir les missions</Btn>}</section></div>
    {lot && <Pop t={skin?.name ?? `+${nb(lot.k ?? 0)} krikas`} above className="lot"><div className={`prix q${lot.tier}`}>{skin ? <img src={face(skinLook(skin.id))} alt="" /> : <Coin s={96} />}<em>{TIERS[lot.tier]}</em></div><p className="lead ctr">{skin ? `« ${skin.say} »` : `Tu as déjà tous les skins de ce rang : voilà ${nb(LOT_KRIKAS[lot.tier])} krikas.`}</p>{skin ? <div className="two"><Btn onClick={ferme}>Fermer</Btn><Btn kind="main" onClick={() => { porte(skinLook(skin.id)); ferme(); }}>Porter</Btn></div> : <Btn kind="main" onClick={ferme}>Merci !</Btn>}</Pop>}</main>;
}
