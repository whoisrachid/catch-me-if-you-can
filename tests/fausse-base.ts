/** Imite le strict nécessaire de l'interface HTTP de Supabase, pour tester sans vrai projet. */
import { createServer } from 'node:http';
export function fausseBase(port: number, cle: string) {
  const T = new Map<string, { data: any; rev: number }>(), etat = { conflits: 0, panne: 0, appels: 0 };
  const s = createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => { etat.appels++; const u = new URL(q.url!, 'http://x'), send = (c: number, o: unknown) => setTimeout(() => { r.writeHead(c, { 'Content-Type': 'application/json' }); r.end(o === undefined ? '' : JSON.stringify(o)); }, 15);
    if (q.headers.apikey !== cle || q.headers.authorization) return send(401, { message: 'Invalid API key' }); if (u.pathname !== '/rest/v1/joueurs') return send(404, { message: 'table' }); if (etat.panne > 0) { etat.panne--; return send(500, { message: 'panne' }); }
    const id = (u.searchParams.get('id') ?? '').replace('eq.', ''), l = T.get(id); if (q.method === 'GET') return send(200, l ? [l] : []); const o = JSON.parse(b);
    if (q.method === 'POST') { if (T.has(o.id)) return send(409, {}); T.set(o.id, { data: o.data, rev: 0 }); return send(201, undefined); }
    if (q.method === 'PATCH') { if (!l || `eq.${l.rev}` !== u.searchParams.get('rev')) { etat.conflits++; return send(200, []); } T.set(id, { data: o.data, rev: o.rev }); return send(200, [{ rev: o.rev }]); } send(405, {}); }); });
  return new Promise<{ T: typeof T; etat: typeof etat; stop: () => void }>((ok) => s.listen(port, () => ok({ T, etat, stop: () => s.close() })));
}
