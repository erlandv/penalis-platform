/**
 * Reader text-selection quote-sharing controller for published single posts.
 *
 * Watches user text highlights inside article content boundaries
 * (`[data-penalis-quote-start]` .. `[data-penalis-quote-end]`) and reveals a
 * single-action "Bagikan Kutipan" trigger:
 * - Desktop: floating pill positioned cleanly above (or below) the highlight.
 * - Touch / small screens: bottom-docked pill above the safe area so it never
 *   collides with native iOS/Android Copy/Share context menus.
 */

export const SELECTION_QUOTE_MIN_LENGTH = 15;
export const SELECTION_QUOTE_MAX_LENGTH = 320;
export const SELECTION_QUOTE_MAX_LINES = 8;

const EXCLUDED_SELECTOR =
  '.penalis-toc, .penalis-article-share-bar, .penalis-article-share-inline, .penalis-share-modal, .penalis-selection-share, pre, code, kbd, input, textarea, select, button, [contenteditable="true"]';

const QUOTE_ICON_SVG =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/></svg>';

/**
 * Normalize highlighted article text while preserving explicit poetry line breaks.
 */
export function normalizeSelectionQuote(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t\u00A0]+/g, ' ').trim())
    .filter((line) => line !== '')
    .join('\n')
    .trim();
}

/**
 * Validate and return a clean quote string if it falls within 15–320 characters
 * (and at most 8 lines, at least 2 words), or `null` otherwise.
 */
export function extractValidSelectionQuote(raw: string): string | null {
  const normalized = normalizeSelectionQuote(raw);
  if (normalized === '') {
    return null;
  }

  const length = Array.from(normalized).length;
  if (length < SELECTION_QUOTE_MIN_LENGTH || length > SELECTION_QUOTE_MAX_LENGTH) {
    return null;
  }

  const lines = normalized.split('\n');
  if (lines.length > SELECTION_QUOTE_MAX_LINES) {
    return null;
  }

  const words = normalized.split(/\s+/).filter(Boolean);
  if (words.length < 2) {
    return null;
  }

  return normalized;
}

export interface PopoverRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface PopoverPosition {
  left: number;
  top: number;
  placement: 'above' | 'below';
}

/**
 * Compute viewport-clamped fixed coordinates for the desktop floating pill.
 */
export function computePopoverPosition(
  selectionRect: PopoverRect,
  popoverSize: { width: number; height: number },
  viewport: { width: number; height: number },
): PopoverPosition {
  const edgeMargin = 12;
  const gap = 10;
  const stickyHeaderBuffer = 64;

  const centerX = selectionRect.left + selectionRect.width / 2;
  const rawLeft = centerX - popoverSize.width / 2;
  const maxLeft = Math.max(edgeMargin, viewport.width - popoverSize.width - edgeMargin);
  const left = Math.round(Math.min(maxLeft, Math.max(edgeMargin, rawLeft)));

  const aboveTop = selectionRect.top - popoverSize.height - gap;
  const belowTop = selectionRect.bottom + gap;

  let placement: 'above' | 'below' = 'above';
  let top = aboveTop;

  if (aboveTop < stickyHeaderBuffer && belowTop + popoverSize.height + edgeMargin <= viewport.height) {
    placement = 'below';
    top = belowTop;
  }

  const maxTop = Math.max(edgeMargin, viewport.height - popoverSize.height - edgeMargin);
  top = Math.round(Math.min(maxTop, Math.max(edgeMargin, top)));

  return { left, top, placement };
}

function closestElement(node: Node | null): Element | null {
  if (!node) {
    return null;
  }
  return node instanceof Element ? node : node.parentElement;
}

function isRangeInsideExcluded(range: Range): boolean {
  const startEl = closestElement(range.startContainer);
  const endEl = closestElement(range.endContainer);
  const commonEl = closestElement(range.commonAncestorContainer);

  if (
    startEl?.closest(EXCLUDED_SELECTOR) ||
    endEl?.closest(EXCLUDED_SELECTOR) ||
    commonEl?.closest(EXCLUDED_SELECTOR)
  ) {
    return true;
  }

  if (commonEl) {
    const excludedDescendants = commonEl.querySelectorAll(EXCLUDED_SELECTOR);
    for (let i = 0; i < excludedDescendants.length; i += 1) {
      const el = excludedDescendants[i];
      if (el && range.intersectsNode(el)) {
        return true;
      }
    }
  }

  return false;
}

interface BoundaryScope {
  articleId: string;
  startEl: HTMLElement;
  endEl: HTMLElement;
}

function collectBoundaryScopes(): BoundaryScope[] {
  const starts = document.querySelectorAll<HTMLElement>('[data-penalis-quote-start]');
  const scopes: BoundaryScope[] = [];

  starts.forEach((startEl) => {
    const articleId = startEl.dataset.penalisQuoteStart ?? '';
    if (articleId === '') {
      return;
    }
    const endEl = document.querySelector<HTMLElement>(
      `[data-penalis-quote-end="${CSS.escape(articleId)}"]`,
    );
    if (!endEl) {
      return;
    }
    scopes.push({ articleId, startEl, endEl });
  });

  return scopes;
}

function findMatchingArticleId(range: Range, scopes: BoundaryScope[]): string | null {
  for (let i = 0; i < scopes.length; i += 1) {
    const scope = scopes[i];
    if (!scope) {
      continue;
    }

    try {
      const boundary = document.createRange();
      boundary.setStartAfter(scope.startEl);
      boundary.setEndBefore(scope.endEl);

      const startsAfter = range.compareBoundaryPoints(Range.START_TO_START, boundary) >= 0;
      const endsBefore = range.compareBoundaryPoints(Range.END_TO_END, boundary) <= 0;
      if (startsAfter && endsBefore) {
        return scope.articleId;
      }
    } catch {
      // Ignore cross-document or detached-node comparisons.
    }
  }

  return null;
}

function isTouchDockViewport(): boolean {
  if (typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: coarse), (max-width: 640px)').matches;
}

export function mountSelectionQuoteShare(options: {
  enabled: boolean;
  isModalOpen: () => boolean;
  onOpenQuote: (articleId: string, quote: string, trigger: HTMLElement) => void;
}): void {
  if (!options.enabled) {
    return;
  }

  const scopes = collectBoundaryScopes();
  if (scopes.length === 0) {
    return;
  }

  const container = document.createElement('div');
  container.className = 'penalis-selection-share';
  container.setAttribute('role', 'region');
  container.setAttribute('aria-label', 'Bagikan kutipan terpilih');
  container.hidden = true;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'penalis-selection-share__btn';
  button.innerHTML = `${QUOTE_ICON_SVG}<span>Bagikan Kutipan</span>`;
  container.appendChild(button);
  document.body.appendChild(container);

  let pendingArticleId = '';
  let pendingQuote = '';
  let debounceTimer: number | null = null;
  let scrollRaf: number | null = null;

  function hide(): void {
    pendingArticleId = '';
    pendingQuote = '';
    container.hidden = true;
    container.removeAttribute('data-mode');
    container.removeAttribute('data-placement');
    container.style.left = '';
    container.style.top = '';
  }

  function evaluateSelection(): void {
    if (options.isModalOpen()) {
      hide();
      return;
    }

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      hide();
      return;
    }

    const range = selection.getRangeAt(0);
    if (range.collapsed || isRangeInsideExcluded(range)) {
      hide();
      return;
    }

    const articleId = findMatchingArticleId(range, scopes);
    if (!articleId) {
      hide();
      return;
    }

    const quote = extractValidSelectionQuote(selection.toString());
    if (!quote) {
      hide();
      return;
    }

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hide();
      return;
    }

    // Hide when the highlighted region has scrolled completely off-screen.
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      hide();
      return;
    }

    pendingArticleId = articleId;
    pendingQuote = quote;

    if (isTouchDockViewport()) {
      container.dataset.mode = 'dock';
      container.removeAttribute('data-placement');
      container.style.left = '';
      container.style.top = '';
      container.hidden = false;
      return;
    }

    container.dataset.mode = 'floating';
    container.hidden = false;
    const measured = container.getBoundingClientRect();
    const pos = computePopoverPosition(
      rect,
      {
        width: measured.width || 168,
        height: measured.height || 40,
      },
      {
        width: window.innerWidth,
        height: window.innerHeight,
      },
    );

    container.dataset.placement = pos.placement;
    container.style.left = `${pos.left}px`;
    container.style.top = `${pos.top}px`;
  }

  function scheduleEvaluate(delayMs: number): void {
    if (debounceTimer !== null) {
      window.clearTimeout(debounceTimer);
    }
    debounceTimer = window.setTimeout(() => {
      debounceTimer = null;
      evaluateSelection();
    }, delayMs);
  }

  // Prevent mousedown on desktop from clearing the user's text selection before click fires.
  button.addEventListener('mousedown', (event) => {
    event.preventDefault();
  });

  button.addEventListener('click', () => {
    const articleId = pendingArticleId;
    const quote = pendingQuote;
    if (articleId === '' || quote === '') {
      hide();
      return;
    }

    hide();
    try {
      window.getSelection()?.removeAllRanges();
    } catch {
      // Ignore selection clear errors in restricted frames.
    }
    options.onOpenQuote(articleId, quote, button);
  });

  document.addEventListener('selectionchange', () => {
    scheduleEvaluate(90);
  });

  document.addEventListener('mouseup', (event) => {
    if (event.target instanceof Node && container.contains(event.target)) {
      return;
    }
    scheduleEvaluate(20);
  });

  document.addEventListener('keyup', (event) => {
    if (event.key === 'Escape' && !container.hidden) {
      hide();
      return;
    }
    if (event.shiftKey || event.key.startsWith('Arrow')) {
      scheduleEvaluate(30);
    }
  });

  document.addEventListener(
    'touchend',
    (event) => {
      if (event.target instanceof Node && container.contains(event.target)) {
        return;
      }
      scheduleEvaluate(140);
    },
    { passive: true },
  );

  window.addEventListener(
    'scroll',
    () => {
      if (container.hidden) {
        return;
      }
      if (scrollRaf !== null) {
        return;
      }
      scrollRaf = window.requestAnimationFrame(() => {
        scrollRaf = null;
        evaluateSelection();
      });
    },
    { passive: true },
  );

  window.addEventListener('resize', () => {
    if (!container.hidden) {
      evaluateSelection();
    }
  });
}
