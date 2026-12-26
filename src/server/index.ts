import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import compression from 'compression';
import express from 'express';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { WoyoRoom } from './WoyoRoom';
import { vue } from '../shared/krikas';
import { acheter, creerCompte, etat, idDe, lireCompte, lisCode, ouvert, pret, tirer } from './comptes';

const port = Number(process.env.PORT ?? 2567);
const app = express(); app.disable('x-powered-by'); app.set('trust proxy', 1); app.use(compression());
app.get('/api/health', (_q, r) => { ouvert(); r.json({ ok: true, krikas: etat }); });
/** Salons publics ouverts. Les salons privés n'y figurent jamais. */
app.get('/api/rooms', async (_q, r) => {
  const l = await matchMaker.query({ name: 'woyo', private: false, locked: false });
  r.json(l.filter((x) => x.clients < x.maxClients).slice(0, 30).map((x) => ({ code: x.roomId, players: x.clients, max: x.maxClients, map: x.metadata?.map ?? '' })));
});
/** Qui est là, en ce moment : ceux des salons, plus ceux des menus et de l'entraînement, qui font signe toutes les 15 s avec un numéro tiré au hasard, oublié aussitôt. */
const signes = new Map<string, number>();
app.post('/api/en-ligne', express.json({ limit: '200b' }), async (q, r) => {
  const now = Date.now(), id = q.body?.id; for (const [k, t] of signes) if (now - t > 40000) signes.delete(k);
  if (typeof id === 'string' && /^[a-z0-9]{8,16}$/.test(id)) { if (q.body.bye) signes.delete(id); else if (signes.size < 5000) signes.set(id, now); }
  const l = await matchMaker.query({ name: 'woyo' }).catch(() => []); r.json({ n: signes.size + l.reduce((a, x) => a + x.clients, 0) });
});
/* — Krikas — Le code voyage dans le corps de la requête, jamais dans l'adresse. */
const essais = new Map<string, { n: number; t: number }>();
/** Au plus `max` appels par adresse et par quart d'heure. Large : à Abidjan, beaucoup de téléphones partagent la même adresse. */
const limite = (nom: string, max: number): express.RequestHandler => (q, r, next) => { const k = nom + q.ip, now = Date.now(), e = essais.get(k); if (essais.size > 5000) for (const [i, v] of essais) if (now - v.t > 9e5) essais.delete(i); if (!e || now - e.t > 9e5) essais.set(k, { n: 1, t: now }); else if (++e.n > max) { r.status(429).json({ err: 'Trop d’essais. Réessaie dans un quart d’heure.' }); return; } next(); };
const compte = (f: (q: express.Request) => Promise<[number, object]>): express.RequestHandler => async (q, r) => { if (!ouvert()) { r.status(503).json({ err: 'Les krikas sont indisponibles pour le moment.' }); return; } try { const [s, b] = await f(q); r.status(s).json(b); } catch (e) { console.error('Krikas :', (e as Error).message); r.status(503).json({ err: 'Les krikas ne répondent pas. Réessaie dans un instant.' }); } };
const json = express.json({ limit: '1kb' }), inconnu: [number, object] = [404, { err: 'Code inconnu. Vérifie chaque signe.' }];
app.get('/api/krikas', (_q, r) => { r.json({ on: ouvert(), compte: vue(null) }); });
app.post('/api/compte/nouveau', limite('n', 60), json, compte(async () => { const { code, compte } = await creerCompte(); return [200, { code, compte: vue(compte) }]; }));
app.post('/api/compte', limite('l', 240), json, compte(async (q) => { const code = lisCode(q.body?.code), c = code ? await lireCompte(idDe(code)) : null; return c ? [200, { code, compte: vue(c) }] : inconnu; }));
app.post('/api/achat', limite('a', 120), json, compte(async (q) => { const code = lisCode(q.body?.code), r = code ? await acheter(idDe(code), q.body?.skin) : null; return !r ? inconnu : r.r ? [409, { err: r.r, compte: vue(r.c) }] : [200, { compte: vue(r.c) }]; }));
app.post('/api/tirage', limite('t', 120), json, compte(async (q) => { const code = lisCode(q.body?.code), r = code ? await tirer(idDe(code)) : null; return !r ? inconnu : !r.r ? [409, { err: 'Tu n’as plus de ticket.', compte: vue(r.c) }] : [200, { lot: r.r, compte: vue(r.c) }]; }));
app.use('/api', ((_e, _q, r, _n) => { r.status(400).json({ err: 'Demande illisible.' }); }) as express.ErrorRequestHandler);
const web = path.resolve('dist/client');
if (existsSync(web)) app.use(express.static(web, { setHeaders: (r, f) => { if (f.includes(`${path.sep}assets${path.sep}`)) r.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } }));

const server = new Server({ transport: new WebSocketTransport({ server: createServer(app), maxPayload: 8 * 1024, /* un wifi qui s'étouffe quelques secondes ne doit pas faire perdre le salon */ pingInterval: 3000, pingMaxRetries: 5 }), greet: false });
server.define('woyo', WoyoRoom);
await Promise.race([pret, new Promise((r) => setTimeout(r, 5000))]);
await server.listen(port);
console.log(`Ivory Guys : serveur prêt sur http://localhost:${port} (krikas : ${etat})`);
