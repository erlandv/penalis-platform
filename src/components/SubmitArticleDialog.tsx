/**
 * Submission confirmation dialog with an optional message to Senators.
 *
 * Shared by the article editor and the article list so writers get the same
 * confirmation copy and optional two-way editorial note field whether they
 * submit from the editor or directly from Daftar Karya.
 */

import { useState } from 'react';

import { Dialog } from './Dialog';

export const WRITER_NOTE_MAX_LENGTH = 1000;

export function SubmitArticleDialog({
  mode,
  articleTitle,
  busy = false,
  onConfirm,
  onCancel,
}: {
  mode: 'submit' | 'resubmit';
  articleTitle: string;
  busy?: boolean;
  onConfirm: (note: string) => void;
  onCancel: () => void;
}) {
  const [note, setNote] = useState('');
  const isResubmit = mode === 'resubmit';
  const trimmedLength = note.trim().length;
  const overLimit = trimmedLength > WRITER_NOTE_MAX_LENGTH;

  const title = isResubmit
    ? 'Submit ulang revisi karya tulis?'
    : 'Submit karya tulis untuk di-review?';
  const confirmLabel = isResubmit ? 'Submit Ulang' : 'Submit Review';
  const displayTitle = articleTitle.trim() || 'Tanpa judul';

  return (
    <Dialog label={title} onClose={busy ? () => undefined : onCancel}>
      <div className="penalis-modal__content penalis-modal__content--confirm">
        <div className="penalis-modal__header">
          <h3>{title}</h3>
        </div>

        <div className="penalis-confirm__body">
          {isResubmit ? (
            <>
              <p>
                Revisi untuk <strong>{displayTitle}</strong> akan dikirim kembali ke antrean review Senator
                Penalis.
              </p>
              <p className="penalis-muted">
                Selama proses review berlangsung, karya tulis tidak dapat diubah sampai Senator memberikan
                keputusan.
              </p>
            </>
          ) : (
            <>
              <p>
                Karya tulis berjudul <strong>{displayTitle}</strong> akan dikirim ke antrean review Senator
                Penalis.
              </p>
              <p className="penalis-muted">
                Selama proses review berlangsung, karya tulis tidak dapat diubah sampai Senator memberikan
                keputusan (menyetujui untuk terbit, meminta revisi, atau menolak).
              </p>
            </>
          )}

          <label className="penalis-field penalis-submit-dialog__note" htmlFor="penalis-submit-writer-note">
            <span className="penalis-field__label">Pesan untuk Senator (opsional)</span>
            <textarea
              id="penalis-submit-writer-note"
              className="penalis-textarea"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={busy}
              maxLength={WRITER_NOTE_MAX_LENGTH}
              aria-describedby="penalis-submit-writer-note-hint penalis-submit-writer-note-error"
              aria-invalid={overLimit || undefined}
              placeholder={
                isResubmit
                  ? 'Jelaskan singkat bagian apa saja yang sudah direvisi sesuai catatan Senator...'
                  : 'Tulis pesan singkat untuk Senator, misalnya konteks tulisan atau catatan tambahan...'
              }
            />
            <span className="penalis-submit-dialog__note-meta">
              <span className="penalis-field-hint" id="penalis-submit-writer-note-hint">
                Boleh dikosongkan. Pesan akan tampil di layar review Senator dan riwayat review karya.
              </span>
              <span
                className={`penalis-submit-dialog__counter${overLimit ? ' is-over' : ''}`}
                aria-live="polite"
              >
                {trimmedLength} / {WRITER_NOTE_MAX_LENGTH.toLocaleString('id-ID')}
              </span>
            </span>
            {overLimit ? (
              <span
                id="penalis-submit-writer-note-error"
                className="penalis-field__error"
                role="alert"
              >
                Pesan untuk Senator maksimal 1.000 karakter.
              </span>
            ) : null}
          </label>
        </div>

        <div className="penalis-confirm__actions">
          <button
            type="button"
            className="penalis-button penalis-button--ghost"
            onClick={onCancel}
            disabled={busy}
          >
            Batal
          </button>
          <button
            type="button"
            className="penalis-button penalis-button--primary"
            onClick={() => onConfirm(note.trim())}
            disabled={busy || overLimit}
          >
            {busy ? 'Memproses…' : confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
