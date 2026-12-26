import type { Game } from './game';
import { audio } from './core/audio';
import { voice } from './core/voice';
import { wide } from './core/view';
import { get, set, toast, type State } from './core/store';
import { LocalSession, OnlineSession, base, type Handlers } from './net/session';
import type { Action, Role } from '../shared/types';
import { monCode, recuGain } from './krikas';
import { cleanName } from '../shared/protocol';

export let game: Game; export const setGame = (g: Game) => { game = g; };
const fresh: Partial<State> = { result: null, gain: null, hud: null, verdict: null, paused: false, board: false, panel: null, wheel: null, typing: false, chat: [], error: null, aide: null };
const myName = () => cleanName(get().name || 'Joueur');

const handlers: Handlers = {
  snap: (s) => { if (get().screen === (s.gare ? 'lobby' : 'game')) game.onSnap(s); }, events: (e) => { const s = get(); if (s.screen === 'lobby' || (s.screen === 'game' && !s.result)) game.onEvents(e); },
  result: (result) => { voice.change(); const me = get().hud?.me; set({ result, toasts: [], panel: null, wheel: null, typing: false, paused: false }); game.ctl.release(); audio.play(me && (result.mini ? result.mini.winner === me.id : me.role === result.winner) ? 'win' : 'lose'); },
  lobby: (l, myId) => { const was = get().lobby?.state; set({ lobby: l, myId }); if (!was) setTimeout(() => { voice.begin(l.isPrivate); arrive(); }, 50); else arrive(); if (l.state === 'game' && was !== 'game') { game.clear(); game.setMap(l.map); set({ ...fresh, screen: 'game', solo: false, map: l.map }); audio.mode = 'game'; voice.change(); } else if (l.state === 'count' && l.count !== undefined) audio.play('click'); else if (l.state === 'lobby' && get().screen === 'game' && !get().result) toLobby(); },
  chat: (m) => { set({ chat: [...get().chat.slice(-30), { ...m, at: Date.now() }] }); audio.play('click'); }, voice: (id, b) => voice.receive(id, b), note: (t) => toast(t, 'bad'), gain: recuGain,
  status: (s) => { if (s === 'lost') { set({ offline: true }); } else if (s === 'back') { set({ offline: false }); toast('Connexion rétablie !', 'good'); } else void retour(); }, ping: (ping) => set({ ping }),
};

/** Coupure trop longue : on retourne de soi-même dans le salon s'il attend encore, sinon à l'accueil. */
async function retour() { const l = get().lobby; home(); if (l) await goOnline('join', { code: l.code }); if (get().screen === 'menu') set({ error: 'La connexion au salon a été perdue.' }); }
/** L'invitation : un lien qui ouvre le jeu sur ce salon. Le téléphone propose WhatsApp et les autres, l'ordinateur copie. Rend vrai si c'est copié. */
export async function inviter(): Promise<boolean> {
  const c = get().lobby?.code; if (!c) return false; const url = `${location.origin}/?salon=${c}`, text = `Viens jouer à Ivory Guys avec moi ! Code du salon : ${c}`;
  if (get().touch && navigator.share) { try { await navigator.share({ title: 'Ivory Guys', text, url }); return false; } catch (e) { if ((e as Error).name === 'AbortError') return false; } }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); return true; } catch { toast(`Code du salon : ${c}`, 'info', 8000); return false; }
}
/** L'explication d'un jeu, une seule fois par joueur. */
export const compris = () => { const a = get().aide; if (!a) return; set({ aide: null, vus: get().vus.includes(a) ? get().vus : [...get().vus, a] }); if (get().screen === 'game') game.ctl.grab(); };
/** Fait signe au serveur depuis les menus et l'entraînement, et reçoit le nombre de joueurs présents. */
const signe = Array.from({ length: 12 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join('');
export async function present(bye = false) { if (__SOLO__ || document.hidden) return; try { const r = await fetch(`${base()}/api/en-ligne`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(bye ? { id: signe, bye: true } : { id: get().lobby ? undefined : signe }) }), { n } = await r.json(); if (Number.isInteger(n)) set({ enLigne: n }); } catch { set({ enLigne: null }); } }

export function startSolo(role: Role | null) { audio.unlock(); wide(); const map = get().mini ?? get().settings.map; game.setMap(map); set({ ...fresh, screen: 'game', solo: true, soloRole: role, map, lobby: null }); audio.mode = 'game'; game.attach(new LocalSession(handlers, { name: myName(), look: get().look, role, players: get().bots + 1, map })); game.ctl.grab(); }
export async function goOnline(how: 'quick' | 'create' | 'join', o: { isPrivate?: boolean; code?: string } = {}) {
  audio.unlock(); wide(); if (get().busy) return; set({ busy: how === 'create' ? 'Création du salon…' : 'Connexion au salon…', error: null });
  try { game.session?.leave(); const compte = await monCode(), s = await OnlineSession.open(how, { name: myName(), look: get().look, ...o, compte, code: o.code?.toUpperCase().trim() }, handlers); game.attach(s); void present(true); if (get().lobby?.state !== 'game') { game.setMap('gare'); game.clear(); } set({ ...fresh, screen: get().lobby?.state === 'game' ? 'game' : 'lobby', solo: false }); }
  catch (e) { console.warn(e); set({ error: how === 'join' ? 'Salon introuvable, complet ou déjà en partie. Vérifie le code.' : 'Le serveur de jeu ne répond pas. Réessaie dans un instant.' }); } finally { set({ busy: null }); }
}
export function toLobby() { set({ ...fresh, chat: get().chat, screen: 'lobby' }); game.setMap('gare'); game.clear(); game.ctl.release(); audio.mode = 'menu'; }
export function home() { voice.end(); game.session?.leave(); game.setMap('boro'); game.attach(null); game.ctl.release(); set({ ...fresh, screen: 'menu', lobby: null, offline: false, solo: false, ping: null }); audio.mode = 'menu'; }
export function replay() { if (get().solo) startSolo(get().soloRole); else if (get().lobby?.state === 'game') { set({ result: null, screen: 'lobby', hud: null }); game.setMap('gare'); game.clear(); audio.mode = 'menu'; } else toLobby(); }
/** On est à l'écran de la gare, mais le serveur ne le sait pas : on le lui dit, et on recommence tant qu'il ne l'a pas noté. */
function arrive() { const s = get(), p = s.lobby?.players.find((x) => x.id === s.myId); if (s.screen === 'lobby' && p?.online && !p.la) send('la', true); }
/** Le serveur ne montre à la gare que ceux qui y sont vraiment, pas ceux qui sont dans un menu ou devant leurs résultats. */
export function decor(screen: State['screen']) { if (!get().lobby) return; if (screen === 'lobby') { game.setMap('gare'); send('la', true); } else { send('la', false); if (screen !== 'game') { game.setMap('boro'); set({ hud: null }); } } }
export const act = (a: Action) => game.session?.act(a);
voice.send = (t, d) => game.session?.send(t, d);
export const send = (t: string, d?: unknown) => game.session?.send(t, d);
export function resume() { set({ paused: false, settingsOpen: false }); game.ctl.grab(); if (game.session instanceof LocalSession) game.session.paused = false; }
