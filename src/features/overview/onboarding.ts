/**
 * Pure helpers for the writer onboarding checklist on Ringkasan.
 *
 * Completion is derived directly from live server-owned Account fields
 * (`hasAvatar`, `description`, `instagram`, `counts.all`) so items check off
 * automatically the moment a writer saves their profile or creates a draft.
 */

import type { Account, AccountCounts, DashboardRole, ProfileFocus } from '../../lib/types';

export type OnboardingStepId = 'avatar' | 'bio' | 'instagram' | 'first_article';

export type OnboardingStepTarget =
  | { kind: 'profile'; field: Exclude<ProfileFocus, null> }
  | { kind: 'editor' };

export interface OnboardingStep {
  id: OnboardingStepId;
  title: string;
  description: string;
  actionLabel: string;
  completed: boolean;
  optional?: boolean;
  target: OnboardingStepTarget;
}

export interface OnboardingChecklist {
  steps: OnboardingStep[];
  completedCount: number;
  totalCount: number;
  percent: number;
  isComplete: boolean;
  isNewWriter: boolean;
}

type OnboardingAccountInput = Pick<
  Account,
  'hasAvatar' | 'avatarId' | 'description' | 'instagram' | 'counts' | 'onboardingDismissed'
>;

/**
 * Compute the onboarding checklist steps and progress from the account payload.
 *
 * Pass `counts` when Overview has loaded fresher article counts than the
 * initial `/account` payload.
 */
export function buildOnboardingChecklist(
  account: OnboardingAccountInput,
  counts?: AccountCounts,
): OnboardingChecklist {
  const effectiveCounts = counts ?? account.counts;
  const hasAvatar = account.hasAvatar ?? account.avatarId > 0;
  const hasBio = (account.description ?? '').trim() !== '';
  const hasInstagram = (account.instagram ?? '').trim() !== '';
  const hasArticle = (effectiveCounts?.all ?? 0) > 0;

  const steps: OnboardingStep[] = [
    {
      id: 'avatar',
      title: 'Pasang foto profil',
      description: 'Pasang foto agar profil kamu lebih menarik dan lebih mudah dikenali oleh pembaca.',
      actionLabel: 'Pasang foto',
      completed: hasAvatar,
      target: { kind: 'profile', field: 'avatar' },
    },
    {
      id: 'bio',
      title: 'Tulis bio singkat',
      description: 'Perkenalkan dirimu agar pembaca lebih mengenal penulis di balik karya tulismu.',
      actionLabel: 'Isi bio',
      completed: hasBio,
      target: { kind: 'profile', field: 'bio' },
    },
    {
      id: 'instagram',
      title: 'Tambahkan username Instagram',
      description: 'Membantu Senator Penalis mengenal dan menghubungi akunmu saat publikasi.',
      actionLabel: 'Isi Instagram',
      completed: hasInstagram,
      optional: true,
      target: { kind: 'profile', field: 'instagram' },
    },
    {
      id: 'first_article',
      title: 'Buat karya pertamamu',
      description: 'Tulis draft pertamamu dan submit karya untuk di-review oleh Senator Penalis.',
      actionLabel: 'Mulai menulis',
      completed: hasArticle,
      target: { kind: 'editor' },
    },
  ];

  const completedCount = steps.filter((step) => step.completed).length;
  const totalCount = steps.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 100;

  return {
    steps,
    completedCount,
    totalCount,
    percent,
    isComplete: completedCount === totalCount,
    isNewWriter: !hasArticle,
  };
}

/**
 * Whether the onboarding checklist card should render on Ringkasan.
 *
 * Shown only to active writers whose checklist is still incomplete and who
 * have not permanently dismissed the card.
 */
export function shouldShowOnboarding(
  account: OnboardingAccountInput,
  role: DashboardRole,
  counts?: AccountCounts,
): boolean {
  if (role !== 'writer') {
    return false;
  }

  if (account.onboardingDismissed === true) {
    return false;
  }

  return !buildOnboardingChecklist(account, counts).isComplete;
}
