import { describe, expect, it } from 'vitest';
import {
  buildOpenEventMetaParts,
  DISMISSED_EVENT_STORAGE_KEY,
  dismissOpenEvent,
  formatOpenEventTitle,
  isOpenEventDismissed,
} from './openEvent';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe('openEvent helpers', () => {
  it('persists dismissal per edition ID and resurfaces for new editions', () => {
    const storage = createMemoryStorage();

    expect(isOpenEventDismissed(12, storage)).toBe(false);
    dismissOpenEvent(12, storage);

    expect(storage.getItem(DISMISSED_EVENT_STORAGE_KEY)).toBe('12');
    expect(isOpenEventDismissed(12, storage)).toBe(true);
    expect(isOpenEventDismissed(13, storage)).toBe(false);
  });

  it('handles invalid event IDs and missing storage safely', () => {
    const storage = createMemoryStorage();
    dismissOpenEvent(0, storage);
    expect(storage.getItem(DISMISSED_EVENT_STORAGE_KEY)).toBeNull();
    expect(isOpenEventDismissed(0, storage)).toBe(false);
    expect(isOpenEventDismissed(12, null)).toBe(false);
  });

  it('formats event titles without duplicating series names', () => {
    expect(
      formatOpenEventTitle({
        seriesName: 'Hari Raya Tulisan',
        name: 'Fragmen 2',
      }),
    ).toBe('Hari Raya Tulisan — Fragmen 2');

    expect(
      formatOpenEventTitle({
        seriesName: 'Bahas Karya',
        name: 'Bahas Karya Edisi 3',
      }),
    ).toBe('Bahas Karya Edisi 3');

    expect(
      formatOpenEventTitle({
        seriesName: '',
        name: 'Fragmen Khusus',
      }),
    ).toBe('Fragmen Khusus');
  });

  it('builds compact meta parts omitting empty fields', () => {
    expect(
      buildOpenEventMetaParts({
        dateLabel: 'Minggu, 15 Des 2026',
        timeLabel: '13:00 – 17:00 WIB',
        venue: 'Kedai Buku Bandung',
      }),
    ).toEqual(['Minggu, 15 Des 2026', '13:00 – 17:00 WIB', 'Kedai Buku Bandung']);

    expect(
      buildOpenEventMetaParts({
        dateLabel: 'Minggu, 15 Des 2026',
        timeLabel: '',
        venue: '   ',
      }),
    ).toEqual(['Minggu, 15 Des 2026']);
  });
});
