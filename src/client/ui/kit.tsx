import type { ReactNode } from 'react';
import { act as _act } from '../actions';
import { audio } from '../core/audio';
export const act = _act;

/** Icônes dessinées pour le jeu : au téléphone, elles remplacent les mots. */
const P: Record<string, ReactNode> = {
  play: <path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none" />,
  cam: <><path d="M3 14c0-5 4-8 8.500-8 4 0 6 2 9.500 2.500-.5 3-2.500 4.500-5.500 4.500" /><path d="M15.500 13c0 2-1 3.500-3 3.500H8c-2 0-3 1-3 2.300 0 1.200 1 2.200 2.200 2.200S9 20.200 9 19.300" /><circle cx="16" cy="9.300" r="1.300" fill="currentColor" stroke="none" /></>,
  badge: <><path d="M12 3l7 2.500v5.500c0 5-3.200 8.200-7 10-3.800-1.800-7-5-7-10V5.500z" /><path d="M12 8.300l1.100 2.300 2.500.3-1.800 1.700.4 2.500-2.200-1.200-2.200 1.200.4-2.500-1.800-1.700 2.500-.3z" fill="currentColor" stroke="none" /></>,
  cage: <><path d="M4 21V9a8 6 0 0 1 16 0v12zM4 14h16" /><path d="M8 21V5M12 21V3.500M16 21V5" /></>,
  run: <><circle cx="14.500" cy="4.500" r="1.900" fill="currentColor" stroke="none" /><path d="M6.500 11l3.500-3 3.500 1.500 2 3 3 .5M11 9l-1.500 5 3.500 2.500.5 5M9.500 14L7 18l-3.500.5" /></>,
  jump: <path d="M12 19V5M5.500 11.500L12 5l6.500 6.500" />,
  smile: <><circle cx="12" cy="12" r="8.500" /><path d="M8.500 14c1.800 2.600 5.200 2.600 7 0" /><path d="M9 9.500v.5M15 9.500v.5" /></>,
  chat: <path d="M4 5h16v11h-9l-4.500 4V16H4z" />,
  zoom: <><circle cx="10.500" cy="10.500" r="6.500" /><path d="M15.500 15.500L21 21" /></>,
  mic: <><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z" /><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3" /></>,
  nomic: <><path d="M9 9.500V12a3 3 0 0 0 4.800 2.400M15 11V6a3 3 0 0 0-5.800-1.100" /><path d="M5.500 11.500a6.500 6.500 0 0 0 10.800 4.900M18.500 11.500c0 .8-.1 1.500-.4 2.200M12 18v3M4 4l16 16" /></>,
  pause: <path d="M8 5v14M16 5v14" />,
  map: <><path d="M9 4L3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500z" /><path d="M9 4v13.500M15 6.500V20" /></>,
  key: <><circle cx="8" cy="8" r="4.500" /><path d="M11.500 11.500L20 20M16.500 16.500l2.500-2.500" /></>,
  gear: <><circle cx="12" cy="12" r="3.200" /><path d="M12 2.500v3.500M12 18v3.500M2.500 12H6M18 12h3.500M5.300 5.300l2.500 2.500M16.200 16.200l2.500 2.500M18.700 5.300l-2.500 2.500M7.800 16.200l-2.500 2.500" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.5-5 3.500-7 8-7s7.500 2 8 7" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  door: <><path d="M13 3H5v18h8" /><path d="M10 12h11M17 8l4 4-4 4" /></>,
  bot: <><path d="M5 9h14v10H5zM12 9V5" /><circle cx="12" cy="4" r="1.200" /><path d="M9 13v1.500M15 13v1.500" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
};
export const Icon = ({ i, s = 24 }: { i: string; s?: number }) => <svg className="ic" viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{P[i]}</svg>;
export const Key = ({ k }: { k: string }) => <kbd>{k}</kbd>;
export const Btn = ({ children, onClick, kind = 'plain', icon, disabled, className = '', label }: { children?: ReactNode; onClick: () => void; kind?: 'main' | 'plain' | 'quiet'; icon?: string; disabled?: boolean; className?: string; label?: string }) =>
  <button type="button" aria-label={label} className={`btn ${kind} ${children ? '' : 'round'} ${className}`} disabled={disabled} onClick={() => { audio.unlock(); audio.play('click'); onClick(); }}>{icon && <Icon i={icon} />}{children && <span>{children}</span>}</button>;
export const clock = (s: number) => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
