import { describe, expect, it } from 'vitest';
import {
  buildOpenEventMetaParts,
  DISMISSED_EVENT_STORAGE_KEY,
  dismissedEventStorageKey,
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
  it('persists dismissal per edition ID and account ID, isolating different accounts', () => {
    const storage = createMemoryStorage();

    expect(dismissedEventStorageKey(42)).toBe(`${DISMISSED_EVENT_STORAGE_KEY}_42`);
    expect(dismissedEventStorageKey()).toBe(DISMISSED_EVENT_STORAGE_KEY);

    expect(isOpenEventDismissed(12, 42, storage)).toBe(false);
    expect(isOpenEventDismissed(12, 99, storage)).toBe(false);
    dismissOpenEvent(12, 42, storage);

    expect(storage.getItem(`${DISMISSED_EVENT_STORAGE_KEY}_42`)).toBe('12');
    expect(isOpenEventDismissed(12, 42, storage)).toBe(true);
    expect(isOpenEventDismissed(12, 99, storage)).toBe(false);
    expect(isOpenEventDismissed(13, 42, storage)).toBe(false);
  });

  it('handles invalid event IDs and missing storage safely', () => {
    const storage = createMemoryStorage();
    dismissOpenEvent(0, 42, storage);
    expect(storage.getItem(`${DISMISSED_EVENT_STORAGE_KEY}_42`)).toBeNull();
    expect(isOpenEventDismissed(0, 42, storage)).toBe(false);
    expect(isOpenEventDismissed(12, 42, null)).toBe(false);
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
