/**
 * Taille de l'écran, orientation et gestes du navigateur.
 * Les menus suivent le téléphone. La partie se joue en paysage : on demande de tourner l'appareil.
 * Si c'est impossible (rotation bloquée par l'appli), le joueur peut choisir de tourner seulement l'image (`side`).
 * Le reste du code mesure l'écran avec `view`, jamais avec innerWidth.
 */
export const view = { w: innerWidth, h: innerHeight, turn: false, /** tactile et debout */ tall: false, side: false, game: false };
const subs = new Set<() => void>(); export const onView = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const coarse = matchMedia('(pointer: coarse)'); let typing = false, last = '';
export function layout() {
  const W = innerWidth, H = innerHeight; view.tall = coarse.matches && H > W; const turn = view.tall && view.side && view.game && !typing; view.turn = turn; view.w = turn ? H : W; view.h = turn ? W : H; const k = `${W}x${H}${turn}`; if (k === last) return; last = k;
  const s = document.getElementById('stage')!.style, c = document.documentElement.classList, { w, h } = view; s.width = w + 'px'; s.height = h + 'px'; s.transform = turn ? `translateX(${W}px) rotate(90deg)` : ''; s.setProperty('--vw', w / 100 + 'px'); s.setProperty('--vh', h / 100 + 'px');
  c.toggle('turn', turn); c.toggle('tall', h > w); c.toggle('w480', w <= 480); c.toggle('w350', w <= 350); c.toggle('flat', h <= 520 && w >= 480); c.toggle('h340', h <= 345 && w > h); subs.forEach((f) => f()); scrollTo(0, 0);
}
export const setGameView = (game: boolean) => { view.game = game; layout(); };
export const playSideways = () => { view.side = true; layout(); };
/** Un déplacement du doigt à l'écran, dans le repère de la scène. */
export const local = (dx: number, dy: number): [number, number] => (view.turn ? [dy, -dx] : [dx, dy]);
/** Sur Android, on demande le plein écran en paysage. Un iPhone l'ignore : c'est au joueur de tourner. */
export function wide() { if (!coarse.matches) return; const o = screen.orientation as ScreenOrientation & { lock?: (s: string) => Promise<void> }; try { const p = document.fullscreenElement ? Promise.resolve() : document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); p?.then(() => o?.lock?.('landscape')).catch(() => {}); } catch { /* refusé par le navigateur */ } }

const input = (t: EventTarget | null) => (t as HTMLElement | null)?.closest?.('input,select,a');
/**
 * Safari ignore « user-scalable=no » : il faut refuser le zoom geste par geste.
 * Pendant la partie, on prend la main sur tous les doigts, et l'on déclenche nous-mêmes les boutons.
 */
function noZoom() {
  const no = (e: Event) => e.preventDefault(), hard = { passive: false } as const; for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, no, hard);
  document.addEventListener('dblclick', no, hard); document.addEventListener('contextmenu', (e) => { if (coarse.matches) e.preventDefault(); });
  const held = new Map<number, HTMLButtonElement>(); let tap = 0;
  document.addEventListener('touchstart', (e) => {
    const t = e.target as HTMLElement, hud = !!t.closest?.('.hud') && !input(t); if (hud) for (const f of Array.from(e.changedTouches)) { const b = (f.target as HTMLElement).closest('button'); if (b) held.set(f.identifier, b); }
    if ((hud || e.touches.length > 1 || (view.game && t.id === 'view')) && e.cancelable) e.preventDefault();
  }, hard);
  document.addEventListener('touchmove', (e) => { if ((e.touches.length > 1 || (e.target as HTMLElement).closest?.('.hud')) && e.cancelable) e.preventDefault(); }, hard);
  const end = (e: TouchEvent) => {
    let mine = false; for (const f of Array.from(e.changedTouches)) { const b = held.get(f.identifier); held.delete(f.identifier); if (!b) continue; mine = true; const r = b.getBoundingClientRect(), m = 14; if (e.type === 'touchend' && !b.disabled && f.clientX > r.left - m && f.clientX < r.right + m && f.clientY > r.top - m && f.clientY < r.bottom + m) b.click(); }
    if (mine) return; const now = performance.now(), b = (e.target as HTMLElement).closest?.('button'); if (now - tap < 330 && !input(e.target) && e.cancelable && e.type === 'touchend') { e.preventDefault(); b?.click(); } tap = now; // double tape : on garde l'appui, pas le zoom
  }; document.addEventListener('touchend', end, hard); document.addEventListener('touchcancel', end, hard);
}
const text = (e: Event) => { const t = e.target as HTMLElement; return t.tagName === 'INPUT' && !/range|checkbox/.test((t as HTMLInputElement).type); };
export function initView() {
  layout(); noZoom(); addEventListener('resize', layout); addEventListener('orientationchange', () => { setTimeout(layout, 80); setTimeout(layout, 400); }); coarse.addEventListener?.('change', layout);
  // image tournée : le clavier du téléphone, lui, s'ouvre debout. On remet la page droite le temps d'écrire
  document.addEventListener('focusin', (e) => { if (text(e)) { typing = true; layout(); } }); document.addEventListener('focusout', (e) => { if (text(e)) { typing = false; setTimeout(layout, 120); } });
}
