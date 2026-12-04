/**
 * Pure helpers for the writer-dashboard Penalis Event announcement card.
 *
 * Stores only the dismissed edition ID in localStorage so writers who have
 * already registered (or opted out of one edition) can hide the banner while
 * still automatically seeing future open editions.
 */

import type { OpenEventAnnouncement } from '../../lib/types';

export const DISMISSED_EVENT_STORAGE_KEY = 'penalis_dismissed_event_id';

/**
 * Resolve the localStorage key for event banner dismissal.
 *
 * Scoped per account ID so dismissing an event banner in one writer account
 * does not hide it for another account signed into the same browser.
 */
export function dismissedEventStorageKey(accountId?: number): string {
  if (typeof accountId === 'number' && Number.isInteger(accountId) && accountId > 0) {
    return `${DISMISSED_EVENT_STORAGE_KEY}_${accountId}`;
  }

  return DISMISSED_EVENT_STORAGE_KEY;
}

function resolveStorage(override?: Pick<Storage, 'getItem' | 'setItem'> | null): Storage | null {
  if (override !== undefined) {
    return override as Storage | null;
  }
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isOpenEventDismissed(
  eventId: number,
  accountId?: number,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): boolean {
  if (!Number.isInteger(eventId) || eventId <= 0) {
    return false;
  }

  const store = resolveStorage(storage);
  if (!store) {
    return false;
  }

  try {
    return store.getItem(dismissedEventStorageKey(accountId)) === String(eventId);
  } catch {
    return false;
  }
}

export function dismissOpenEvent(
  eventId: number,
  accountId?: number,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): void {
  if (!Number.isInteger(eventId) || eventId <= 0) {
    return;
  }

  const store = resolveStorage(storage);
  if (!store) {
    return;
  }

  try {
    store.setItem(dismissedEventStorageKey(accountId), String(eventId));
  } catch {
    // Ignore quota or private-mode storage errors.
  }
}

export function formatOpenEventTitle(
  event: Pick<OpenEventAnnouncement, 'seriesName' | 'name'>,
): string {
  const series = event.seriesName.trim();
  const name = event.name.trim();

  if (series === '') {
    return name;
  }
  if (name === '' || name.toLowerCase().startsWith(series.toLowerCase())) {
    return name || series;
  }

  return `${series} — ${name}`;
}

export function buildOpenEventMetaParts(
  event: Pick<OpenEventAnnouncement, 'dateLabel' | 'timeLabel' | 'venue'>,
): string[] {
  return [event.dateLabel.trim(), event.timeLabel.trim(), event.venue.trim()].filter(
    (part) => part !== '',
  );
}
