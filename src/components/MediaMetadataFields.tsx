import { htmlToPlainText } from '../lib/html';
import type { MediaItem } from '../lib/types';
import type { useMediaMetadata } from '../features/media/useMediaMetadata';
import { ErrorBanner } from './ui';

export function MediaMetadataFields({ item, metadata, disabled }: {
  item: MediaItem;
  metadata: ReturnType<typeof useMediaMetadata>;
  disabled: boolean;
}) {
  const { edits, setEdits, error } = metadata;
  return (
    <div className="penalis-form penalis-media-picker__metadata">
      <label className="penalis-field">
        <span>Alt Text</span>
        <input className="penalis-input" disabled={disabled} value={edits.alt ?? item.alt}
          placeholder="Deskripsi isi gambar untuk screen readers"
          onChange={(event) => setEdits({ ...edits, alt: event.target.value })} />
      </label>
      <label className="penalis-field">
        <span>Caption</span>
        <input className="penalis-input" disabled={disabled} value={edits.caption ?? htmlToPlainText(item.caption)}
          placeholder="Keterangan atau kredit foto"
          onChange={(event) => setEdits({ ...edits, caption: event.target.value })} />
      </label>
      {error && <ErrorBanner message={error} />}
    </div>
  );
}
