/**
 * Editorial review history timeline.
 *
 * Mirrors the clean vertical timeline used in wp-admin -> Review Karya Tulis:
 * colored status dots along a subtle vertical rail, compact `Cycle #N` pill,
 * actor + timestamp metadata, and a bordered rounded note box when a writer
 * message or Senator feedback is attached.
 */

import { formatDateTime } from '../lib/format';
import type { ReviewHistoryEntry } from '../lib/types';

export function ReviewHistoryThread({
  entries,
}: {
  entries: ReviewHistoryEntry[];
}) {
  if (entries.length === 0) {
    return <p className="penalis-muted">Belum ada riwayat review untuk karya tulis ini.</p>;
  }

  return (
    <ol className="penalis-timeline" aria-label="Riwayat review karya tulis">
      {entries.map((entry, index) => {
        const actionClass = `penalis-timeline__item--${entry.action}`;
        const hasMessage = entry.feedback.trim().length > 0;

        return (
          <li
            key={`${entry.action}-${entry.reviewCycle}-${entry.createdAt}-${index}`}
            className={`penalis-timeline__item ${actionClass}`}
          >
            <span className="penalis-timeline__dot" aria-hidden="true" />
            <div className="penalis-timeline__head">
              <span className="penalis-timeline__action">{entry.actionLabel}</span>
              {entry.reviewCycle > 0 ? (
                <span className="penalis-timeline__cycle">Cycle #{entry.reviewCycle}</span>
              ) : null}
            </div>
            <p className="penalis-timeline__meta">
              {entry.actorName}
              {entry.createdAt ? ` · ${formatDateTime(entry.createdAt)}` : ''}
            </p>
            {hasMessage ? (
              <p className="penalis-timeline__note">{entry.feedback}</p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
