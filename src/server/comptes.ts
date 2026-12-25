import { createHash, randomInt } from 'node:crypto';
import { SIGNES, achete, lisCode, nouveau, tire, type Compte } from '../shared/krikas';

/** Une ligne par joueur. `rev` évite que deux écritures simultanées ne s'écrasent. */
interface Ligne { data: Compte; rev: number }
interface Base { lire(id: string): Promise<Ligne | null>; creer(id: string, data: Compte): Promise<void>; /** faux : quelqu'un a écrit entre-temps */ ecrire(id: string, data: Compte, rev: number): Promise<boolean> }

/** Supabase, par son interface HTTP : rien à installer. La clé secrète ne quitte jamais le serveur. */
function supabase(url: string, cle: string): Base {
  const T = `${url.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '')}/rest/v1/joueurs`, key = cle.trim(), H: Record<string, string> = { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) };
  const go = async (q: string, o: RequestInit = {}) => { const r = await fetch(T + q, { ...o, headers: { ...H, ...(o.headers as object) }, signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error(`Supabase ${r.status} : ${(await r.text()).slice(0, 200)}`); return r; };
  return {
    lire: async (id) => ((await (await go(`?id=eq.${id}&select=data,rev`)).json()) as Ligne[])[0] ?? null,
    creer: async (id, data) => { await go('', { method: 'POST', body: JSON.stringify({ id, data }), headers: { Prefer: 'return=minimal' } }); },
    ecrire: async (id, data, rev) => ((await (await go(`?id=eq.${id}&rev=eq.${rev}&select=rev`, { method: 'PATCH', body: JSON.stringify({ data, rev: rev + 1, maj: new Date().toISOString() }), headers: { Prefer: 'return=representation' } })).json()) as unknown[]).length === 1,
  };
}
/** Base en mémoire, pour les essais : tout disparaît à l'arrêt. */
function memoire(): Base { const m = new Map<string, string>(); return { lire: async (id) => (m.has(id) ? JSON.parse(m.get(id)!) : null), creer: async (id, data) => { m.set(id, JSON.stringify({ data, rev: 0 })); }, ecrire: async (id, data, rev) => { const l = m.get(id); if (!l || JSON.parse(l).rev !== rev) return false; m.set(id, JSON.stringify({ data, rev: rev + 1 })); return true; } }; }

const { SUPABASE_URL, SUPABASE_SECRET_KEY, KRIKAS_ESSAI } = process.env;
const base: Base | null = SUPABASE_URL && SUPABASE_SECRET_KEY ? supabase(SUPABASE_URL, SUPABASE_SECRET_KEY) : KRIKAS_ESSAI ? memoire() : null;
/** L'état affiché par /api/health : absent (pas de base), pret, ou erreur. */
export let etat: 'absent' | 'pret' | 'erreur' = 'absent';
/** Essaie vraiment d'écrire : une mauvaise clé ou une table manquante se voit tout de suite. */
async function verifie() { if (!base) return; try { const l = await base.lire('essai'); if (l) { if (!(await base.ecrire('essai', l.data, l.rev)) && !(await base.lire('essai'))) throw new Error('écriture refusée'); } else await base.creer('essai', nouveau()); etat = 'pret'; } catch (e) { etat = 'erreur'; console.error('Krikas indisponibles :', (e as Error).message); } }
export const pret = verifie();
let retente = 0; const reveille = () => { if (etat === 'erreur' && Date.now() - retente > 30000) { retente = Date.now(); void verifie(); } };
export const ouvert = () => { reveille(); return etat === 'pret'; };

/** On ne garde que l'empreinte du code : même la base ne permet pas de le retrouver. */
export const idDe = (code: string) => createHash('sha256').update('ivory-guys:' + code).digest('hex');
export const lireCompte = async (id: string) => (base ? ((await base.lire(id))?.data ?? null) : null);
export async function creerCompte() { const code = Array.from({ length: 12 }, () => SIGNES[randomInt(SIGNES.length)]).join(''), c = nouveau(); await base!.creer(idDe(code), c); return { code, compte: c }; }

/** Lit, modifie, écrit ; on recommence si un autre a écrit entre-temps. */
async function change<T>(id: string, f: (c: Compte) => { ok: boolean; r: T }): Promise<{ c: Compte; r: T } | null> {
  for (let i = 0; i < 6; i++) { const l = await base!.lire(id); if (!l) return null; const { ok, r } = f(l.data); if (!ok || (await base!.ecrire(id, l.data, l.rev))) return { c: l.data, r }; await new Promise((x) => setTimeout(x, 40 + Math.random() * 120)); }
  throw new Error('compte trop sollicité');
}
/** Une panne d'écriture passagère ne doit pas faire perdre une manche : trois essais. */
export async function modifier<T>(id: string, f: (c: Compte) => T) { for (let i = 0; ; i++) try { return await change(id, (c) => ({ ok: true, r: f(c) })); } catch (e) { if (i > 1) throw e; await new Promise((x) => setTimeout(x, 800 * (i + 1))); } }
export const acheter = (id: string, skin: unknown) => change(id, (c) => { const r = achete(c, skin); return { ok: !r, r }; });
export const tirer = (id: string) => change(id, (c) => { const r = tire(c, (n) => randomInt(n)); return { ok: !!r, r }; });
export { lisCode };
