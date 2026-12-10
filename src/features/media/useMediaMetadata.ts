import { useState } from 'react';
import { ApiError, mediaApi } from '../../lib/api';
import { escapeHtml, htmlToPlainText } from '../../lib/html';
import type { MediaItem } from '../../lib/types';

export function useMediaMetadata() {
  const [edits, setEdits] = useState<{ alt?: string; caption?: string }>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function reset() {
    setEdits({});
    setError('');
  }

  async function save(item: MediaItem, onSaved: (updated: MediaItem) => void) {
    if (saving) return;
    const changes: { alt_text?: string; caption?: string } = {};
    if (edits.alt !== undefined && edits.alt.trim() !== item.alt) {
      changes.alt_text = edits.alt.trim();
    }
    if (edits.caption !== undefined && edits.caption.trim() !== htmlToPlainText(item.caption)) {
      changes.caption = escapeHtml(edits.caption.trim());
    }
    if (Object.keys(changes).length === 0) {
      onSaved(item);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const updated = await mediaApi.updateMetadata(item.id, changes);
      onSaved({ ...item, ...updated });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Keterangan gambar gagal disimpan.');
    } finally {
      setSaving(false);
    }
  }

  return { edits, setEdits, error, saving, reset, save };
}
