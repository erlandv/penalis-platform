/**
 * Dismissible announcement card on the writer Overview when a Penalis
 * community event (from `penalis-event`) is currently open for registration.
 */

import { useState } from 'react';

import { formatNumber } from '../../lib/format';
import type { OpenEventAnnouncement } from '../../lib/types';
import { Icon } from '../../components/icons';
import {
  buildOpenEventMetaParts,
  dismissOpenEvent,
  formatOpenEventTitle,
  isOpenEventDismissed,
} from './openEvent';

export function OpenEventBanner({
  event,
  accountId,
}: {
  event: OpenEventAnnouncement;
  accountId: number;
}) {
  const [dismissed, setDismissed] = useState(() => isOpenEventDismissed(event.id, accountId));

  const capacity = Math.max(1, event.capacity);
  const seats = Math.max(0, Math.min(capacity, event.remainingSeats));

  if (dismissed || seats <= 0) {
    return null;
  }

  const title = formatOpenEventTitle(event);
  const metaParts = buildOpenEventMetaParts(event);
  const isLowSeats = seats <= 10;

  const handleDismiss = () => {
    dismissOpenEvent(event.id, accountId);
    setDismissed(true);
  };

  return (
    <section className="penalis-event-banner" aria-label={`Pengumuman event: ${title}`}>
      <div className="penalis-event-banner__top">
        <div className="penalis-event-banner__eyebrow">
          <span className="penalis-event-banner__kicker">Event Penalis Selanjutnya</span>
        </div>
        <button
          type="button"
          className="penalis-event-banner__dismiss"
          onClick={handleDismiss}
          aria-label="Sembunyikan pengumuman event"
          title="Sembunyikan"
        >
          <Icon name="close" />
        </button>
      </div>

      <div className="penalis-event-banner__body">
        <div className="penalis-event-banner__info">
          <h3 className="penalis-event-banner__title">{title}</h3>
          {metaParts.length > 0 ? (
            <p className="penalis-event-banner__meta">{metaParts.join(' · ')}</p>
          ) : null}
          <p className={`penalis-event-banner__seats${isLowSeats ? ' is-low' : ''}`}>
            Kapasitas terbatas! Tersisa {formatNumber(seats)} dari {formatNumber(capacity)} slot
          </p>
        </div>

        <div className="penalis-event-banner__actions">
          <a
            href={event.url}
            target="_blank"
            rel="noopener noreferrer"
            className="penalis-button penalis-button--primary penalis-event-banner__cta"
          >
            <span>Daftar sekarang</span>
            <Icon name="externalLink" />
          </a>
        </div>
      </div>
    </section>
  );
}
