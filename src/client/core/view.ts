/**
 * Le jeu se joue en paysage. Sur un écran tactile tenu debout, toute la scène est tournée d'un quart de tour :
 * il suffit de tourner le téléphone, même si sa rotation automatique est verrouillée.
 * Le reste du code mesure l'écran avec `view`, jamais avec innerWidth.
 */
export const view = { w: innerWidth, h: innerHeight, turn: false };
const subs = new Set<() => void>(); export const onView = (f: () => void) => { subs.add(f); };
const coarse = matchMedia('(pointer: coarse)'); let typing = false, last = '';
export function layout() {
  const W = innerWidth, H = innerHeight, turn = coarse.matches && H > W && !typing; view.turn = turn; view.w = turn ? H : W; view.h = turn ? W : H; const k = `${W}x${H}${turn}`; if (k === last) return; last = k;
  const s = document.getElementById('stage')!.style, c = document.documentElement.classList, { w, h } = view; s.width = w + 'px'; s.height = h + 'px'; s.transform = turn ? `translateX(${W}px) rotate(90deg)` : ''; s.setProperty('--vw', w / 100 + 'px'); s.setProperty('--vh', h / 100 + 'px');
  c.toggle('turn', turn); c.toggle('w640', w <= 640 && h > w); c.toggle('w480', w <= 480); c.toggle('w380', w <= 380); c.toggle('w350', w <= 350); c.toggle('flat', h <= 520 && w >= 480); c.toggle('h340', h <= 340); subs.forEach((f) => f());
}
/** Un déplacement du doigt à l'écran, dans le repère de la scène. */
export const local = (dx: number, dy: number): [number, number] => (view.turn ? [dy, -dx] : [dx, dy]);
/** Sur Android, on demande le plein écran en paysage. Ailleurs, c'est sans effet : la scène tournée suffit. */
export function wide() { if (!coarse.matches) return; const o = screen.orientation as ScreenOrientation & { lock?: (s: string) => Promise<void> }; try { const p = document.fullscreenElement ? Promise.resolve() : document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); p?.then(() => o?.lock?.('landscape')).catch(() => {}); } catch { /* refusé par le navigateur */ } }
const text = (e: Event) => { const t = e.target as HTMLElement; return t.tagName === 'INPUT' && !/range|checkbox/.test((t as HTMLInputElement).type); };
export function initView() {
  layout(); addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250)); coarse.addEventListener?.('change', layout);
  // le clavier du téléphone s'ouvre debout : on remet la page droite le temps d'écrire
  document.addEventListener('focusin', (e) => { if (text(e)) { typing = true; layout(); } }); document.addEventListener('focusout', (e) => { if (text(e)) { typing = false; setTimeout(layout, 120); } });
}
