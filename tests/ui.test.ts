/**
 * Ouvre le jeu sur 10 tailles d'écran et vérifie qu'aucun bloc de l'interface n'en touche un autre,
 * ne sort de l'écran ou ne coupe son texte. À lancer après `npm run build:solo` ; CHROME indique le navigateur.
 */
import { chromium } from 'playwright-core';
import { preview } from 'vite';
const srv = await preview({ preview: { port: 4199 }, build: { outDir: 'dist/solo' }, logLevel: 'silent' } as any);
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SIZES: [number, number, boolean][] = [[320, 568, true], [360, 640, true], [390, 844, true], [568, 320, true], [667, 375, true], [844, 390, true], [768, 1024, true], [1024, 768, false], [1280, 720, false], [1920, 1080, false]];
const long = 'Un Caméléon a l’allure : la tantie élégante';
const STATES: Record<string, any> = {
  simple: {}, 'deux actions': { me: { use: 'S’asseoir à la cérémonie', alt: 'Imiter le voisin' } }, 'message long': { toast: 'Dans 30 s, la cage sera scellée : dernière chance de s’évader !', me: { use: 'Photographier la pièce montée', alt: 'Imiter le voisin', key: true, susp: 80 } },
  'question piège': { toast: 'Question piège ! Réponds vite et juste.', me: { q: { text: 'Tu faisais quoi juste avant ?', opts: ['Je photographiais la pièce montée', 'J’arrangeais ma tenue', 'Je me servais au buffet'], left: 4 } } },
  émotes: { panel: 'emotes', toast: 'Le DJ : « Tout le monde sur la piste ! »' }, phrases: { panel: 'phrases' }, 'action en cours': { me: { prog: { label: 'Crochetage…', p: 0.4 } } }, limier: { me: { role: 'police', clues: [long, long], use: 'Contrôle dans 5 s', alt: 'Attraper' } }, verdict: { me: { role: 'police' }, verdict: { t: 'verdict', id: 1, q: 'x', answer: 'Je photographiais la pièce montée', ok: false } },
  plan: { plan: true, toast: 'Une abeille : Salon des mariés !' }, chat: { solo: false, typing: true, chat: ['On est ensemble, je garde la porte de la cage !', 'Y a drap, il arrive !'].map((text) => ({ from: 'Clarisse', text, at: Date.now() })) }, voix: { solo: false, set: { hear: true, mic: 'on', tx: true, talking: [[1, 'Clarisse'], [2, 'Didier B.']], heard: [[1, 'Clarisse']] }, me: { use: 'Regarder la toile', alt: 'Imiter le voisin' } }, seize: { hud: { total: 12, alive: 7, quota: 6 } },
};
let bad = 0, n = 0;
for (const big of [false, true]) for (const [w, h, touch] of SIZES) {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }); await p.goto('http://localhost:4199/#debug'); await p.waitForSelector('.logo');
  await p.evaluate(([big, touch]) => { const { get, set } = (window as any).__s; set({ touch, settings: { ...get().settings, gfx: 'eco', big } }); (window as any).__g.quality(); document.body.classList.toggle('big', big as boolean); document.body.classList.toggle('touch', touch as boolean); }, [big, touch]);
  const check = async (name: string, sel: string) => { n++; const r = await p.evaluate((sel) => {
    const E = [...document.querySelectorAll<HTMLElement>(sel)].filter((e) => e.offsetParent !== null || e.getClientRects().length).map((e) => ({ e, r: ((q: DOMRect, s: Element | null) => { if (!s || s === e || e.contains(s)) return q; const c = s.getBoundingClientRect(), l = Math.max(q.left, c.left), t = Math.max(q.top, c.top), r = Math.min(q.right, c.right), b = Math.min(q.bottom, c.bottom); return { left: l, top: t, right: r, bottom: b, width: b > t ? r - l : 0 } as DOMRect; })(e.getBoundingClientRect(), e.closest('.body')), n: (e.className || e.tagName) + ' « ' + e.innerText.slice(0, 24).replace(/\n/g, ' ') + ' »' })).filter((x) => x.r.width > 0), out: string[] = [];
    for (let i = 0; i < E.length; i++) { const a = E[i]; if (a.r.left < -1 || a.r.top < -1 || a.r.right > innerWidth + 1 || a.r.bottom > innerHeight + 1) out.push('hors écran : ' + a.n); /* les touches clavier dépassent exprès des boutons ronds */ if ((a.e.matches('.big') ? [...a.e.querySelectorAll('small')].some((x) => x.offsetWidth > a.e.clientWidth + 2) : a.e.scrollWidth > a.e.clientWidth + (a.e.matches('.logo') ? 12 : 2)) || [...a.e.querySelectorAll('span')].some((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline')) out.push('texte coupé : ' + a.n); for (let j = 0; j < i; j++) { const c = E[j]; if (a.e.contains(c.e) || c.e.contains(a.e)) continue; const x = Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left), y = Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top); if (x > 1 && y > 1) out.push(`se touchent : ${a.n} / ${c.n}`); } } return out; }, sel);
    for (const m of r) { bad++; console.log(`✗ ${w}x${h}${big ? ' grand texte' : ''}, ${name} : ${m}`); } };
  await check('accueil', '.logo,.home .btn,.tile,.home .note,.sign');
  if (process.env.SHOTS && !big) { await p.waitForTimeout(300); await p.screenshot({ path: `${process.env.SHOTS}/${w}_accueil.png` }); }
  await p.evaluate(() => (window as any).__s.set({ credits: true })); await p.waitForTimeout(80); await check('crédits', '.creditbox'); await p.evaluate(() => (window as any).__s.set({ credits: false }));
  await p.evaluate(() => (window as any).__s.set({ screen: 'solo' })); await p.waitForTimeout(80); await check('entraînement', '.head,.page>footer,.roles button,.maps button,.page');
  if (await p.evaluate(() => { const f = document.querySelector('.page footer .main')!.getBoundingClientRect(); return f.bottom > innerHeight; })) { bad++; console.log(`✗ ${w}x${h} : bouton de départ hors écran`); }
  await p.evaluate(() => (window as any).__s.set({ screen: 'look' })); await p.waitForTimeout(80); await check('personnage', '.head,.page>footer,.page');
  await p.evaluate(() => { (window as any).__s.set({ screen: 'solo' }); }); await p.waitForTimeout(60); await p.evaluate(() => (document.querySelector('.page footer .main') as HTMLElement).click()); await p.waitForSelector('.hud .card');
  await p.evaluate(() => { const g = (window as any).__g; g.session.paused = true; g.gl.setAnimationLoop(null); }); const base = await p.evaluate(() => (window as any).__s.get().hud);
  for (const [name, s] of Object.entries(STATES)) {
    await p.evaluate(([base, s]) => { const { set } = (window as any).__s, me = { ...base.me, use: undefined, alt: undefined, prisoner: false, ...s.me }; set({ hud: { ...base, ph: 'play', left: 201, ...s.hud, me }, toasts: s.toast ? [{ id: Math.random(), text: s.toast, tone: 'news' }] : [], panel: s.panel ?? null, verdict: s.verdict ?? null, plan: !!s.plan, typing: !!s.typing, chat: s.chat ?? [], solo: s.solo ?? true, mic: 'off', tx: false, talking: [], ...s.set, intro: -1e6, paused: false, board: false }); }, [base, s] as any);
    await p.waitForTimeout(320); await check(name, '.chip,.card,.tl .btn,.msg,.plan,.chatbox,.do,.prog,.verdict,.quiz,.panel,.stick,.padbtns .btn,.padbtns .big,.keys,.speak');
    if (process.env.SHOTS && !big) await p.screenshot({ path: `${process.env.SHOTS}/${w}_${name.replace(/\W/g, '')}.png` });
  }
  // — Boro d'enjaillement —
  await p.evaluate(() => { const g = (window as any).__g; (window as any).__s.set({ screen: 'solo', mini: 'boro', solo: false }); g.session.paused = false; }); await p.waitForTimeout(120); await check('boro, choix', '.head,.page>footer,.modes button,.borocard,.rules,.page');
  await p.evaluate(() => (document.querySelector('.page footer .main') as HTMLElement).click()); await p.waitForFunction(() => { const g = (window as any).__g; g.frame(); return !!(window as any).__s.get().hud?.boro; }); await p.evaluate(() => { (window as any).__g.session.paused = true; });
  const roof = await p.evaluate(() => (window as any).__s.get().hud), T0 = roof.t / 30, R: Record<string, any> = { départ: { ph: 'mix' }, virage: { ev: ['virage', 1] }, 'branche en dansant': { ev: ['branche', -1], b: { dance: true }, susp: 100 }, accroché: { b: { hang: 0.5 } }, tombé: { b: { rank: 12 }, toast: 'Didier B. a fait descendre Clarisse !' }, phrases: { panel: 'phrases' }, voix: { set: { solo: false, mic: 'on', tx: true, talking: [[1, 'Clarisse'], [2, 'Didier B.']] }, ev: ['gaz', 1] }, écrire: { set: { solo: false, typing: true, chat: [{ from: 'Clarisse', text: 'Pousse-le, il danse !', at: Date.now() }] } } };
  for (const [name, s] of Object.entries(R)) {
    await p.evaluate(([base, s, t]) => { const { set } = (window as any).__s; (window as any).__g.boroTime = t; set({ hud: { ...base, ph: s.ph ?? 'play', left: s.ph ? 3 : 71, alive: 12, total: 16, boro: { ev: s.ev ? [[1, s.ev[0], t + 0.5, 2, s.ev[1], 20]] : [] }, me: { ...base.me, susp: s.susp ?? 40, boro: { dance: false, hang: -1, used: false, rank: 0, ...s.b } } }, toasts: s.toast ? [{ id: Math.random(), text: s.toast, tone: 'news' }] : [], panel: s.panel ?? null, typing: false, solo: true, mic: 'off', tx: false, talking: [], chat: [], paused: false, board: false, ...s.set }); }, [roof, s, T0] as any);
    await p.waitForTimeout(250); await check('boro, ' + name, '.chip,.card,.tl .btn,.msg,.chatbox,.do,.panel,.stick,.padbtns .btn,.padbtns .big,.keys,.speak');
    if (process.env.SHOTS && !big) await p.screenshot({ path: `${process.env.SHOTS}/${w}_boro_${name.replace(/\W/g, '')}.png` });
  }
  // — Le dernier garba —
  await p.evaluate(() => { const g = (window as any).__g; (window as any).__s.set({ screen: 'solo', mini: 'garba', solo: false }); g.session.paused = false; }); await p.waitForTimeout(120); await check('garba, choix', '.head,.page>footer,.modes button,.borocard,.rules,.page');
  await p.evaluate(() => (document.querySelector('.page footer .main') as HTMLElement).click()); await p.waitForFunction(() => { const g = (window as any).__g; g.frame(); return !!(window as any).__s.get().hud?.garba; }); await p.evaluate(() => { (window as any).__g.session.paused = true; });
  const yard = await p.evaluate(() => (window as any).__s.get().hud), Y: Record<string, any> = { départ: { ph: 'mix' }, poursuite: { by: 3, z: { score: 12, rank: 14 } }, mange: { by: 1, z: { has: true, eat: true, score: 28, rank: 1, share: 7 } }, tantie: { by: 1, z: { has: true, hot: 99, score: 3, rank: 5, share: 2 }, left: 8 }, annonce: { by: 3, toast: 'Dernières bouchées : elles comptent double !', left: 10 }, 'plat en l’air': { by: 0 }, phrases: { by: 3, panel: 'phrases' }, voix: { by: 3, set: { solo: false, mic: 'on', tx: true, talking: [[1, 'Clarisse'], [2, 'Didier B.']] } } };
  for (const [name, s] of Object.entries(Y)) {
    await p.evaluate(([base, s]) => { const { set } = (window as any).__s; set({ hud: { ...base, ph: s.ph ?? 'play', left: s.ph ? 3 : 101, garba: { ...base.garba, left: s.left ?? 47, plate: { ...base.garba.plate, by: s.by ?? 0 } }, me: { ...base.me, garba: { has: false, dash: 0, eat: false, dance: false, hot: 0, score: 0, rank: 1, share: 0, ...s.z } } }, toasts: s.toast ? [{ id: Math.random(), text: s.toast, tone: 'news' }] : [], panel: s.panel ?? null, typing: false, solo: true, mic: 'off', tx: false, talking: [], chat: [], paused: false, board: false, ...s.set }); }, [yard, s] as any);
    await p.waitForTimeout(250); await check('garba, ' + name, '.chip,.card,.tl .btn,.msg,.chatbox,.do,.panel,.stick,.padbtns .btn,.padbtns .big,.keys,.speak');
    if (process.env.SHOTS && !big) await p.screenshot({ path: `${process.env.SHOTS}/${w}_garba_${name.replace(/\W/g, '')}.png` });
  }
  await p.close();
}
await b.close(); await srv.close(); console.log(bad ? `${bad} problèmes` : `✓ ${n} écrans vérifiés, aucun bloc ne se touche`); process.exit(bad ? 1 : 0);
