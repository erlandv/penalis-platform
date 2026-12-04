/**
 * Non-blocking writer onboarding checklist card on Ringkasan.
 *
 * Guides active writers (new and returning) to complete their public profile
 * and start their first piece. Clicking a profile item navigates to Profil and
 * focuses the exact section; dismissing persists permanently on the server.
 */

import { useId, useState } from 'react';

import { accountApi, ApiError } from '../../lib/api';
import type { Account, AccountCounts, ProfileFocus } from '../../lib/types';
import { Icon } from '../../components/icons';
import { useToast } from '../../components/toastContext';
import { buildOnboardingChecklist, type OnboardingStep } from './onboarding';

export function OnboardingCard({
  account,
  counts,
  onOpenProfile,
  onOpenEditor,
  onAccountUpdated,
}: {
  account: Account;
  counts: AccountCounts;
  onOpenProfile: (focus: ProfileFocus) => void;
  onOpenEditor: () => void;
  onAccountUpdated: (account: Account) => void;
}) {
  const headingId = useId();
  const showToast = useToast();
  const [dismissing, setDismissing] = useState(false);

  const checklist = buildOnboardingChecklist(account, counts);

  if (checklist.isComplete || account.onboardingDismissed === true) {
    return null;
  }

  const handleStepClick = (step: OnboardingStep) => {
    if (step.completed) {
      return;
    }

    if (step.target.kind === 'profile') {
      onOpenProfile(step.target.field);
      return;
    }

    onOpenEditor();
  };

  const handleDismiss = async () => {
    if (dismissing) {
      return;
    }

    setDismissing(true);
    try {
      const updated = await accountApi.dismissOnboarding();
      onAccountUpdated(updated);
      showToast('Panduan langkah awal disembunyikan.');
    } catch (caught: unknown) {
      showToast(
        caught instanceof ApiError
          ? caught.message
          : 'Panduan langkah awal tidak dapat disembunyikan. Silakan coba lagi.',
        'danger',
      );
    } finally {
      setDismissing(false);
    }
  };

  const kicker = checklist.isNewWriter ? 'Langkah Awal' : 'Kelengkapan Profil';
  const headline = checklist.isNewWriter
    ? 'Selamat datang di Penalis! Lengkapi langkah awalmu'
    : 'Lengkapi profil penulismu';
  const subtitle = checklist.isNewWriter
    ? 'Lengkapi profil agar pembaca lebih mudah mengenalmu di halaman penulis dan setiap karya yang terbit.'
    : 'Beberapa informasi profil kamu masih kosong. Lengkapi sekarang atau sembunyikan panduan ini kapan saja.';

  return (
    <section className="penalis-onboarding" aria-labelledby={headingId}>
      <div className="penalis-onboarding__top">
        <div className="penalis-onboarding__eyebrow">
          <span className="penalis-onboarding__kicker">{kicker}</span>
          <span className="penalis-onboarding__counter">
            {checklist.completedCount}/{checklist.totalCount} selesai
          </span>
        </div>

        <button
          type="button"
          className="penalis-onboarding__dismiss"
          onClick={() => void handleDismiss()}
          disabled={dismissing}
          aria-label="Sembunyikan panduan lengkapi profil secara permanen"
          title="Sembunyikan permanen"
        >
          <span>{dismissing ? 'Menyembunyikan…' : 'Sembunyikan'}</span>
          <Icon name="close" />
        </button>
      </div>

      <div className="penalis-onboarding__head">
        <h3 id={headingId} className="penalis-onboarding__title">
          {headline}
        </h3>
        <p className="penalis-onboarding__subtitle penalis-muted">{subtitle}</p>
      </div>

      <div
        className="penalis-onboarding__progress"
        role="progressbar"
        aria-label="Progres langkah awal penulis"
        aria-valuenow={checklist.completedCount}
        aria-valuemin={0}
        aria-valuemax={checklist.totalCount}
        aria-valuetext={`${checklist.completedCount} dari ${checklist.totalCount} langkah selesai`}
      >
        <div
          className="penalis-onboarding__progress-fill"
          style={{ width: `${checklist.percent}%` }}
        />
      </div>

      <ul className="penalis-onboarding__list">
        {checklist.steps.map((step, index) => (
          <li key={step.id} className="penalis-onboarding__list-item">
            {step.completed ? (
              <div className="penalis-onboarding__item is-done">
                <span className="penalis-onboarding__check is-done" aria-hidden="true">
                  <Icon name="check" />
                </span>
                <span className="penalis-onboarding__item-body">
                  <span className="penalis-onboarding__item-title">{step.title}</span>
                  <span className="penalis-onboarding__item-desc">{step.description}</span>
                  <span className="penalis-onboarding__item-status">Selesai</span>
                </span>
              </div>
            ) : (
              <button
                type="button"
                className="penalis-onboarding__item"
                onClick={() => handleStepClick(step)}
              >
                <span className="penalis-onboarding__check" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="penalis-onboarding__item-body">
                  <span className="penalis-onboarding__item-title">
                    <span>{step.title}</span>
                    {step.optional ? (
                      <span className="penalis-onboarding__optional">Opsional</span>
                    ) : null}
                  </span>
                  <span className="penalis-onboarding__item-desc">{step.description}</span>
                  <span className="penalis-onboarding__item-action" aria-hidden="true">
                    <span>{step.actionLabel}</span>
                    <Icon name="chevronRight" />
                  </span>
                </span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
