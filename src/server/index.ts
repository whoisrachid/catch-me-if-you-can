import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import compression from 'compression';
import express from 'express';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { WoyoRoom } from './WoyoRoom';

const port = Number(process.env.PORT ?? 2567);
const app = express(); app.disable('x-powered-by'); app.use(compression());
app.get('/api/health', (_q, r) => { r.json({ ok: true }); });
/** Salons publics ouverts. Les salons privés n'y figurent jamais. */
app.get('/api/rooms', async (_q, r) => {
  const l = await matchMaker.query({ name: 'woyo', private: false, locked: false });
  r.json(l.filter((x) => x.clients < x.maxClients).slice(0, 30).map((x) => ({ code: x.roomId, players: x.clients, max: x.maxClients, map: x.metadata?.map ?? '' })));
});
const web = path.resolve('dist/client');
if (existsSync(web)) app.use(express.static(web, { setHeaders: (r, f) => { if (f.includes(`${path.sep}assets${path.sep}`)) r.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } }));

const server = new Server({ transport: new WebSocketTransport({ server: createServer(app), maxPayload: 8 * 1024 }), greet: false });
server.define('woyo', WoyoRoom);
await server.listen(port);
console.log(`Catch Me if you can : serveur prêt sur http://localhost:${port}`);
