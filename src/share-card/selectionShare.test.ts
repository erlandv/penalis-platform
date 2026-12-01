import { describe, expect, it } from 'vitest';
import {
  computePopoverPosition,
  extractValidSelectionQuote,
  normalizeSelectionQuote,
  SELECTION_QUOTE_MAX_LENGTH,
  SELECTION_QUOTE_MAX_LINES,
  SELECTION_QUOTE_MIN_LENGTH,
} from './selectionShare';

describe('selectionShare pure helpers', () => {
  it('normalizes whitespace while preserving poetry line breaks', () => {
    expect(normalizeSelectionQuote('  Baris   satu \r\n\r\n  Baris\tdua  \n  ')).toBe(
      'Baris satu\nBaris dua',
    );
  });

  it('enforces 15–320 character range, 8-line cap, and multi-word guard', () => {
    expect(SELECTION_QUOTE_MIN_LENGTH).toBe(15);
    expect(SELECTION_QUOTE_MAX_LENGTH).toBe(320);
    expect(SELECTION_QUOTE_MAX_LINES).toBe(8);

    // Too short (< 15 chars)
    expect(extractValidSelectionQuote('Halo dunia!')).toBeNull();
    // Single long token without space (e.g., URL or slug)
    expect(extractValidSelectionQuote('https://penalis.com/artikel-panjang')).toBeNull();

    // Valid short prose quote (exactly 15 chars, 3 words)
    expect(extractValidSelectionQuote('Kata ini hidup!')).toBe('Kata ini hidup!');

    // Valid multi-line poetry stanza (8 lines)
    const eightLines = Array.from({ length: 8 }, (_, idx) => `Bait puisi ${idx + 1}`).join('\n');
    expect(extractValidSelectionQuote(eightLines)).toBe(eightLines);

    // Too many lines (9 lines)
    const nineLines = Array.from({ length: 9 }, (_, idx) => `Bait puisi ${idx + 1}`).join('\n');
    expect(extractValidSelectionQuote(nineLines)).toBeNull();

    // Exact upper bound (320 chars) accepted, 321 rejected
    const exact320 = `Kata ${'a'.repeat(315)}`;
    expect(exact320.length).toBe(320);
    expect(extractValidSelectionQuote(exact320)).toBe(exact320);
    expect(extractValidSelectionQuote(`${exact320}b`)).toBeNull();
  });

  it('positions floating pill above selection and flips below near top sticky headers', () => {
    const centered = computePopoverPosition(
      { top: 260, bottom: 290, left: 300, right: 500, width: 200, height: 30 },
      { width: 160, height: 40 },
      { width: 1280, height: 800 },
    );
    expect(centered).toEqual({ left: 320, top: 210, placement: 'above' });

    const nearTop = computePopoverPosition(
      { top: 48, bottom: 78, left: 300, right: 500, width: 200, height: 30 },
      { width: 160, height: 40 },
      { width: 1280, height: 800 },
    );
    expect(nearTop).toEqual({ left: 320, top: 88, placement: 'below' });

    const nearRightEdge = computePopoverPosition(
      { top: 300, bottom: 330, left: 1180, right: 1270, width: 90, height: 30 },
      { width: 160, height: 40 },
      { width: 1280, height: 800 },
    );
    expect(nearRightEdge.left).toBe(1280 - 160 - 12);
  });
});
