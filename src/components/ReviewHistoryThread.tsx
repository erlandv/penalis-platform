/**
 * Two-way editorial review conversation thread.
 *
 * Renders review history entries in chronological order (oldest -> newest) as
 * familiar messaging-style chat bubbles: the current viewer's own actions align
 * right with a soft role-tinted surface, while the other party's actions align
 * left with a clean neutral surface.
 */

import { formatDateTime } from '../lib/format';
import type { ReviewHistoryEntry } from '../lib/types';

export function ReviewHistoryThread({
  entries,
  viewer,
}: {
  entries: ReviewHistoryEntry[];
  viewer: 'writer' | 'senator';
}) {
  if (entries.length === 0) {
    return <p className="penalis-muted">Belum ada riwayat review untuk karya tulis ini.</p>;
  }

  // The REST API returns entries newest-first; reverse for natural top-to-bottom conversation flow.
  const chronological = [...entries].reverse();

  return (
    <ol className="penalis-chat-thread" aria-label="Riwayat percakapan review">
      {chronological.map((entry, index) => {
        const isWriterEntry = entry.action === 'submit' || entry.action === 'resubmit';
        const isSelf = viewer === 'writer' ? isWriterEntry : !isWriterEntry;
        const hasMessage = entry.feedback.trim().length > 0;

        return (
          <li
            key={`${entry.action}-${entry.reviewCycle}-${entry.createdAt}-${index}`}
            className={`penalis-chat-thread__item ${isSelf ? 'is-self' : 'is-other'}`}
          >
            <div className={`penalis-chat-bubble${hasMessage ? '' : ' is-event-only'}`}>
              <div className="penalis-chat-bubble__head">
                <span className="penalis-chat-bubble__action">{entry.actionLabel}</span>
                {entry.reviewCycle > 0 ? (
                  <span className="penalis-chat-bubble__cycle">Cycle {entry.reviewCycle}</span>
                ) : null}
              </div>

              {hasMessage ? (
                <p className="penalis-chat-bubble__body">{entry.feedback}</p>
              ) : null}
            </div>

            <p className="penalis-chat-thread__meta">
              {entry.actorName}
              {entry.createdAt ? ` · ${formatDateTime(entry.createdAt)}` : ''}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
