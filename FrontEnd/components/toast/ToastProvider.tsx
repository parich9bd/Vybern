'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { createPortal } from 'react-dom';
import { CheckIcon, CloseIcon } from '@/components/layout/icons';
import styles from './ToastProvider.module.css';

type Kind = 'success' | 'error' | 'warning' | 'info' | 'loading';
type Toast = { id: string; kind: Kind; message: string; duration: number | null };
type ToastApi = { show(kind: Kind, message: string, id?: string): string; success(message: string): string; error(message: string): string; info(message: string): string; warning(message: string): string; loading(message: string, id?: string): string; dismiss(id: string): void };
const ToastContext = createContext<ToastApi | null>(null);
const subscribe = () => () => {};
const defaultDuration: Record<Kind, number | null> = { success: 4000, info: 4500, warning: 5500, error: null, loading: null };

function ToastIcon({ kind }: Readonly<{ kind: Kind }>) { if (kind === 'success') return <CheckIcon />; return <span aria-hidden="true">{kind === 'info' ? 'i' : kind === 'loading' ? '···' : '!'}</span>; }

export function ToastProvider({ children }: Readonly<{ children: ReactNode }>) {
  const t = useTranslations('Toast'); const [toasts, setToasts] = useState<Toast[]>([]); const timers = useRef(new Map<string, number>()); const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const dismiss = useCallback((id: string) => { const timer = timers.current.get(id); if (timer !== undefined) window.clearTimeout(timer); timers.current.delete(id); setToasts((items) => items.filter((item) => item.id !== id)); }, []);
  useEffect(() => () => { timers.current.forEach((timer) => window.clearTimeout(timer)); }, []);
  const show = useCallback((kind: Kind, message: string, requestedId?: string) => { const duplicate = toasts.find((item) => item.message === message && item.kind === kind); const id = requestedId ?? duplicate?.id ?? crypto.randomUUID(); const duration = defaultDuration[kind]; const existingTimer = timers.current.get(id); if (existingTimer !== undefined) window.clearTimeout(existingTimer); setToasts((items) => [...items.filter((item) => item.id !== id && !(item.message === message && item.kind === kind)), { id, kind, message, duration }]); if (duration !== null) timers.current.set(id, window.setTimeout(() => dismiss(id), duration)); return id; }, [dismiss, toasts]);
  const api = useMemo<ToastApi>(() => ({ show, dismiss, success: (message) => show('success', message), error: (message) => show('error', message), info: (message) => show('info', message), warning: (message) => show('warning', message), loading: (message, id) => show('loading', message, id) }), [dismiss, show]);
  const viewport = <div aria-live="polite" className={styles.viewport}>{toasts.map((toast) => <div className={`${styles.toast} ${styles[toast.kind]}`} key={toast.id} role={toast.kind === 'error' ? 'alert' : 'status'}><span className={styles.icon}><ToastIcon kind={toast.kind} /></span><span className={styles.message}>{toast.message}</span><button aria-label={t('close')} onClick={() => dismiss(toast.id)} type="button"><CloseIcon /></button>{toast.duration !== null && <span aria-hidden="true" className={styles.progress} style={{ animationDuration: `${toast.duration}ms` }} />}</div>)}</div>;
  return <ToastContext.Provider value={api}>{children}{mounted ? createPortal(viewport, document.body) : null}</ToastContext.Provider>;
}
export function useToast(): ToastApi { const value = useContext(ToastContext); if (!value) throw new Error('useToast must be used inside ToastProvider'); return value; }
