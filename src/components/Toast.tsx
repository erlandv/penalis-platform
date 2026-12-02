/**
 * Global toast stack.
 *
 * Toast rather than inline banner for the one-line confirmations — "Karya tulis
 * dihapus", "Foto profil diperbarui". An inline banner at the top of the page
 * reports an action the writer took further down, and inserting it moves
 * everything below it, which is exactly the moment the writer is looking at
 * what changed.
 *
 * The region is always mounted, even when empty: assistive technology only
 * announces changes inside a live region that already existed, so a container
 * rendered together with its first toast would be silent.
 *
 * Errors never expire (see `toastLifetime`), and every toast can be dismissed
 * by hand. Timed toasts show a circular countdown ring around the close button
 * and pause both timer and animation while hovered or focused.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { dismissToast, pushToast, toastLifetime, toastTitle, type Toast, type ToastTone } from '../lib/toasts';
import { ToastContext, type ShowToast } from './toastContext';

const RING_RADIUS = 13.5;
const RING_CIRCUMFERENCE = Number((2 * Math.PI * RING_RADIUS).toFixed(3));

function ToastToneGlyph({ tone }: { tone: ToastTone }) {
  switch (tone) {
    case 'success':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M5 10.5l3.2 3.2L15 6.8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'info':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <circle cx="10" cy="6" r="1.25" fill="currentColor" />
          <path d="M10 9.2v5.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'warning':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path d="M10 5.4v5.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="10" cy="14.3" r="1.25" fill="currentColor" />
        </svg>
      );
    case 'danger':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M6.2 6.2l7.6 7.6M13.8 6.2l-7.6 7.6"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const lifetime = toastLifetime(toast.tone);
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(lifetime);
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (lifetime <= 0 || paused) {
      return;
    }

    startedAtRef.current = Date.now();
    const timer = window.setTimeout(() => onDismiss(toast.id), remainingRef.current);

    return () => {
      window.clearTimeout(timer);
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    };
  }, [lifetime, onDismiss, paused, toast.id]);

  return (
    <div
      className={
        paused
          ? `penalis-toast penalis-toast--${toast.tone} is-paused`
          : `penalis-toast penalis-toast--${toast.tone}`
      }
      role={toast.tone === 'danger' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
    >
      <span className="penalis-toast__badge" aria-hidden="true">
        <ToastToneGlyph tone={toast.tone} />
      </span>

      <div className="penalis-toast__content">
        <p className="penalis-toast__title">{toastTitle(toast.tone)}</p>
        <p className="penalis-toast__message">{toast.message}</p>
      </div>

      <button
        type="button"
        className="penalis-toast__close"
        onClick={() => onDismiss(toast.id)}
        aria-label="Tutup pemberitahuan"
      >
        <svg className="penalis-toast__ring" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
          <circle className="penalis-toast__ring-track" cx="16" cy="16" r={RING_RADIUS} />
          {lifetime > 0 ? (
            <circle
              className="penalis-toast__ring-progress"
              cx="16"
              cy="16"
              r={RING_RADIUS}
              strokeDasharray={RING_CIRCUMFERENCE}
              style={{ animationDuration: `${lifetime}ms` }}
            />
          ) : null}
        </svg>
        <svg className="penalis-toast__close-icon" viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
          <path
            d="M4.5 4.5l7 7M11.5 4.5l-7 7"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextIdRef = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => dismissToast(current, id));
  }, []);

  const show = useCallback<ShowToast>((message, tone = 'success') => {
    nextIdRef.current += 1;
    const id = nextIdRef.current;

    setToasts((current) => pushToast(current, { id, tone, message }));
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}

      <div className="penalis-toasts" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
