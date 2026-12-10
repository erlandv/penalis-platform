/**
 * Reactive reader for the active Penalis Light/Dark theme (`html[data-theme]`).
 *
 * Sandboxed preview/reader iframes cannot inherit parent CSS custom properties,
 * so components that render `srcDoc` HTML observe `data-theme` on `<html>` and
 * pass the active theme explicitly into `buildPreviewDocument()`.
 */

import { useEffect, useState } from 'react';

export type DocumentTheme = 'light' | 'dark';

function readDocumentTheme(): DocumentTheme {
  if (typeof document === 'undefined') {
    return 'light';
  }

  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

export function useDocumentTheme(): DocumentTheme {
  const [theme, setTheme] = useState<DocumentTheme>(readDocumentTheme);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    const root = document.documentElement;
    const sync = () => setTheme(readDocumentTheme());
    sync();

    if (typeof MutationObserver === 'undefined') {
      return;
    }

    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

    return () => observer.disconnect();
  }, []);

  return theme;
}
