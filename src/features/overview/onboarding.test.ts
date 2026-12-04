import { describe, expect, it } from 'vitest';
import type { Account } from '../../lib/types';
import { buildOnboardingChecklist, shouldShowOnboarding } from './onboarding';

function makeAccount(overrides: Partial<Account> = {}): Account {
  return {
    id: 42,
    username: 'penulis_baru',
    displayName: 'Penulis Baru',
    firstName: '',
    lastName: '',
    displayNameMode: 'custom',
    avatarId: 0,
    hasAvatar: false,
    avatarUrl: 'https://example.com/default-avatar.png',
    authorUrl: 'https://example.com/author/penulis_baru/',
    email: 'baru@example.com',
    pendingEmail: '',
    canChangeEmail: true,
    canChangeUsername: true,
    description: '',
    instagram: '',
    status: 'active',
    statusLabel: 'Aktif',
    role: 'writer',
    isAdministrator: false,
    isReviewer: false,
    canWrite: true,
    canView: true,
    emailVerified: true,
    needsPassword: false,
    registeredAt: 1700000000,
    approvedAt: 1700000100,
    counts: {
      all: 0,
      publish: 0,
      draft: 0,
      pending: 0,
      changes_requested: 0,
      rejected: 0,
      views: 0,
      likes: 0,
    },
    onboardingDismissed: false,
    registrationOn: true,
    ...overrides,
  };
}

describe('onboarding helpers', () => {
  it('builds a 4-step checklist with 0% progress for a brand-new writer', () => {
    const checklist = buildOnboardingChecklist(makeAccount());

    expect(checklist.totalCount).toBe(4);
    expect(checklist.completedCount).toBe(0);
    expect(checklist.percent).toBe(0);
    expect(checklist.isComplete).toBe(false);
    expect(checklist.isNewWriter).toBe(true);
    expect(checklist.steps.map((step) => step.id)).toEqual([
      'avatar',
      'bio',
      'instagram',
      'first_article',
    ]);
    expect(checklist.steps.every((step) => !step.completed)).toBe(true);
    expect(checklist.steps.find((step) => step.id === 'instagram')?.optional).toBe(true);
  });

  it('tracks partial completion accurately and marks returning writers with articles', () => {
    const account = makeAccount({
      hasAvatar: true,
      description: 'Menulis esai dan puisi singkat.',
      instagram: '',
      counts: {
        all: 2,
        publish: 1,
        draft: 1,
        pending: 0,
      },
    });

    const checklist = buildOnboardingChecklist(account);

    expect(checklist.completedCount).toBe(3);
    expect(checklist.percent).toBe(75);
    expect(checklist.isComplete).toBe(false);
    expect(checklist.isNewWriter).toBe(false);
    expect(checklist.steps.find((step) => step.id === 'avatar')?.completed).toBe(true);
    expect(checklist.steps.find((step) => step.id === 'bio')?.completed).toBe(true);
    expect(checklist.steps.find((step) => step.id === 'instagram')?.completed).toBe(false);
    expect(checklist.steps.find((step) => step.id === 'first_article')?.completed).toBe(true);
  });

  it('ignores whitespace-only bio and instagram and falls back to avatarId when hasAvatar is omitted', () => {
    const account = makeAccount({
      hasAvatar: undefined,
      avatarId: 99,
      description: '   \n  ',
      instagram: '   ',
    });

    const checklist = buildOnboardingChecklist(account);

    expect(checklist.steps.find((step) => step.id === 'avatar')?.completed).toBe(true);
    expect(checklist.steps.find((step) => step.id === 'bio')?.completed).toBe(false);
    expect(checklist.steps.find((step) => step.id === 'instagram')?.completed).toBe(false);
  });

  it('uses fresher Overview counts override when provided', () => {
    const account = makeAccount();
    const checklist = buildOnboardingChecklist(account, {
      all: 1,
      publish: 0,
      draft: 1,
      pending: 0,
    });

    expect(checklist.steps.find((step) => step.id === 'first_article')?.completed).toBe(true);
    expect(checklist.isNewWriter).toBe(false);
  });

  it('shows onboarding only to active writers who are incomplete and have not dismissed', () => {
    const incompleteWriter = makeAccount();

    expect(shouldShowOnboarding(incompleteWriter, 'writer')).toBe(true);
    expect(shouldShowOnboarding(incompleteWriter, 'administrator')).toBe(false);
    expect(shouldShowOnboarding(incompleteWriter, 'editor')).toBe(false);
    expect(shouldShowOnboarding(incompleteWriter, 'pending')).toBe(false);
    expect(shouldShowOnboarding(incompleteWriter, 'suspended')).toBe(false);

    const dismissedWriter = makeAccount({ onboardingDismissed: true });
    expect(shouldShowOnboarding(dismissedWriter, 'writer')).toBe(false);

    const completeWriter = makeAccount({
      hasAvatar: true,
      description: 'Penulis sastra di Penalis.',
      instagram: 'penulis_baru',
      counts: { all: 1, publish: 1, draft: 0, pending: 0 },
    });
    expect(shouldShowOnboarding(completeWriter, 'writer')).toBe(false);
  });
});
