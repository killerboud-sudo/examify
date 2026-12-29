'use client';
import { useEffect } from 'react';

type Props = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  dark?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Reusable in-app confirmation modal matching both editor (light) and exam bank (dark) themes. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'إلغاء',
  danger = false,
  busy = false,
  dark = false,
  onConfirm,
  onCancel,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="c-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="c-title"
      onClick={() => { if (!busy) onCancel(); }}
    >
      <div className={`c-dialog ${dark ? 'dark' : ''}`} onClick={(e) => e.stopPropagation()}>
        <h3 id="c-title">{title}</h3>
        <p>{message}</p>
        <div className="c-actions">
          <button type="button" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={danger ? 'c-danger' : 'primary'}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'جارٍ التنفيذ…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
