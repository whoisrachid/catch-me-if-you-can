import type { ReactNode } from 'react';
import { act as _act } from '../actions';
import { audio } from '../core/audio';
import { ICONS } from './icons';
export const act = _act;

/** Icône pleine, de la couleur du texte. Le dessin vient de `icons.ts`, jamais d'un joueur. */
export const Icon = ({ i, s = 24 }: { i: string; s?: number }) => { const [n, body] = ICONS[i] ?? ICONS.play; return <svg className="ic" viewBox={`0 0 ${n} ${n}`} width={s} height={s} aria-hidden dangerouslySetInnerHTML={{ __html: body }} />; };
export const Key = ({ k }: { k: string }) => <kbd>{k}</kbd>;
export const Btn = ({ children, onClick, kind = 'plain', icon, disabled, className = '', label }: { children?: ReactNode; onClick: () => void; kind?: 'main' | 'plain' | 'quiet'; icon?: string; disabled?: boolean; className?: string; label?: string }) =>
  <button type="button" aria-label={label} className={`btn ${kind} ${children ? '' : 'round'} ${className}`} disabled={disabled} onClick={() => { audio.unlock(); audio.play('click'); onClick(); }}>{icon && <Icon i={icon} />}{children && <span>{children}</span>}</button>;
export const clock = (s: number) => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
