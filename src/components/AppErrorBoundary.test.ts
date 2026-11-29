import { describe, expect, it } from 'vitest';

import { AppErrorBoundary } from './AppErrorBoundary';

describe('AppErrorBoundary.isDomMutationError', () => {
  it('detects Chrome/Android removeChild errors caused by browser translation', () => {
    const error = new Error(
      "Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node.",
    );
    expect(AppErrorBoundary.isDomMutationError(error)).toBe(true);
  });

  it('detects insertBefore errors caused by external DOM mutations', () => {
    const error = new Error(
      "Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be inserted is not a child of this node.",
    );
    expect(AppErrorBoundary.isDomMutationError(error)).toBe(true);
  });

  it('detects Firefox NotFoundError variants referencing removeChild', () => {
    const error = new Error('Node.removeChild: The node to be removed is not a child of this node');
    error.name = 'NotFoundError';
    expect(AppErrorBoundary.isDomMutationError(error)).toBe(true);
  });

  it('returns false for unrelated application errors', () => {
    expect(AppErrorBoundary.isDomMutationError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(AppErrorBoundary.isDomMutationError(new TypeError('Failed to fetch'))).toBe(false);
  });
});
