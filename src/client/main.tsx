import './core/polyfills';
import '@fontsource/lilita-one';
import '@fontsource-variable/nunito';
import './style.css';
import './menus.css';
import { createRoot } from 'react-dom/client';
import { Game } from './game';
import { get, set } from './core/store';
import { initView } from './core/view';
import { present, setGame } from './actions';
import { chargeKrikas } from './krikas';
import { App } from './ui/App';

const $ = (i: string) => document.getElementById(i)!;
async function boot() {
  initView();
  try { await Promise.race([document.fonts.load('40px "Lilita One"'), new Promise((r) => setTimeout(r, 2500))]); } catch { /* police de secours */ }
  try { const g = new Game($('view') as HTMLCanvasElement, $('labels')); setGame(g); if (location.hash === '#debug') { (window as any).__g = g; (window as any).__s = { get, set }; } createRoot($('ui')).render(<App />); $('boot').remove(); void chargeKrikas(); void present(); setInterval(() => void present(), 15000); document.addEventListener('visibilitychange', () => void present()); const c = /^[A-Z]{5}$/.exec((new URLSearchParams(location.search).get('salon') ?? '').toUpperCase()); if (c) { history.replaceState(null, '', location.pathname + location.hash); set({ invite: c[0], screen: 'join' }); } }
  catch (e) { console.error(e); $('boot').textContent = 'Ton navigateur ne peut pas afficher la 3D. Essaie avec Chrome, Edge ou Firefox à jour.'; }
}
void boot();
