import { useEffect } from 'react';
import { MINIS } from '../../shared/minis';
import { compris, game } from '../actions';
import { get, set, useStore, type State } from '../core/store';
import { panelArt, type GameId } from './art';
import { Btn, Icon, Key } from './kit';

type Cmd = [icon: string, label: string, look: string, key: string];
const SAUT: Cmd = ['jump', 'Sauter', 'o', 'Espace'], BOUGE: Cmd = ['', 'Bouger', 'j', 'ZQSD'];
/** Chaque jeu en une phrase, trois conseils et ses quatre commandes. */
const AIDE: Record<GameId, { name: string; but: string; tips: [string, string][]; cmd: Cmd[] }> = {
  boro: { name: MINIS.boro, but: 'Reste sur le toit du bus. Le dernier à bord gagne.', tips: [['shuffle', 'Virage ou coup de frein ? Cours du côté de la flèche.'], ['jump', 'Saute sur les dos d’âne et évite les branches.'], ['dance', 'Danse pour remplir l’ambiance : pleine, elle offre une méga pousse.']], cmd: [BOUGE, SAUT, ['dance', 'Danser', 'v', 'E'], ['push', 'Pousser', 'r', 'F']] },
  garba: { name: MINIS.garba, but: 'Un seul plat pour tous. Mange plus que les autres.', tips: [['plate', 'Attrape le plat, puis arrête-toi pour manger.'], ['grab', 'Un autre a le plat ? Rattrape-le et arrache-le.'], ['toss', 'Coincé ? Lance le plat. Et saute par-dessus l’huile !']], cmd: [BOUGE, SAUT, ['fork', 'Manger', 'v', 'E'], ['grab', 'Arracher', 'r', 'F']] },
  manawa: { name: MINIS.manawa, but: 'Monte l’attiéké aux chefs maçons, sans le renverser.', tips: [['panic', 'Évite les brouettes et les sacs : chaque choc vide ta bassine.'], ['push', 'Pousse les autres pour renverser la leur.'], ['trophy', 'Sers un chef sur le toit. La bassine la plus pleine gagne.']], cmd: [BOUGE, SAUT, ['run', 'Foncer', 'v', 'E'], ['push', 'Pousser', 'r', 'F']] },
  cache: { name: 'Cache-cache', but: 'Fais-toi passer pour un visiteur, ou démasque les intrus.', tips: [['cam', 'Caméléon : fais comme les visiteurs, sans te faire remarquer.'], ['badge', 'Limier : questionne et attrape ceux qui font semblant.'], ['key', 'Un complice en cage ? La clé dorée le libère.']], cmd: [BOUGE, SAUT, ['run', 'Courir', 'v', 'Maj'], ['tap', 'Agir', 'r', 'E']] },
};
/** Le jeu en cours, d'après ce qu'envoie la partie. */
export const jeuDe = (h: State['hud']): GameId | null => (!h?.me || h.gare ? null : h.boro ? 'boro' : h.garba ? 'garba' : h.manawa ? 'manawa' : 'cache');
export const ouvreAide = () => { const j = jeuDe(get().hud); if (j) set({ aide: j, panel: null, wheel: null, board: false }); };

/** La première fois qu'on tombe sur un jeu, on l'explique. Après, plus jamais, sauf si le joueur touche « ? ». */
export function Accueille() {
  const j = useStore((s) => (s.screen === 'game' && !s.result ? jeuDe(s.hud) : null)), quai = useStore((s) => (s.screen === 'lobby' && s.hud?.gare ? s.hud.gare.quais[s.hud.me?.gare?.quai ?? -1] : undefined)) as GameId | undefined;
  useEffect(() => { if (j && !get().vus.includes(j)) set({ aide: j }); }, [j]);
  // à la gare, on profite de l'attente : il suffit de se poser dans le cercle d'un jeu qu'on ne connaît pas
  useEffect(() => { if (!quai || !AIDE[quai] || get().vus.includes(quai)) return; const k = setTimeout(() => { if (get().screen === 'lobby' && !get().typing && !get().settingsOpen) set({ aide: quai }); }, 700); return () => clearTimeout(k); }, [quai]);
  return null;
}
export function Aide() {
  const id = useStore((s) => s.aide)!, touch = useStore((s) => s.touch), solo = useStore((s) => s.solo), jeu = useStore((s) => s.screen === 'game'), A = AIDE[id];
  useEffect(() => { game.ctl.release(); const s = game.session as { paused?: boolean } | null; if (solo && jeu && s) s.paused = true; const k = (e: KeyboardEvent) => { if (['Enter', 'Escape', 'Space'].includes(e.code)) { e.preventDefault(); compris(); } e.stopImmediatePropagation(); }; addEventListener('keydown', k, true); return () => { removeEventListener('keydown', k, true); if (solo && s) s.paused = get().paused; }; }, []);
  return <div className="modal above"><div className="sheet aide" role="dialog" aria-label={`Comment jouer : ${A.name}`}><h1>{A.name}</h1><div className="corps"><img src={panelArt(id)} alt="" draggable={false} /><div><p className="but">{A.but}</p><ul>{A.tips.map(([i, t]) => <li key={t}><Icon i={i} s={24} /><span>{t}</span></li>)}</ul></div></div>
    <div className="cmd">{A.cmd.map(([i, t, c, k]) => <div key={t}>{touch ? <em className={c}>{i ? <Icon i={i} s={19} /> : <b />}</em> : <Key k={k} />}<span>{t}</span></div>)}</div><Btn kind="main" onClick={compris}>Compris</Btn></div></div>;
}
