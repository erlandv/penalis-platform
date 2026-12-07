/**
 * Account settings: status, username change, email change, password change,
 * notification preferences, and account deletion guidance.
 */

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';

import { accountApi, ApiError, notificationsApi } from '../../lib/api';
import { getBootstrap, syncSessionCredentials } from '../../lib/bootstrap';
import type {
  Account,
  DashboardRole,
  EditorialAction,
  FieldErrors,
  NotificationPreferences,
} from '../../lib/types';
import { isStaffRole, roleLabel } from '../../lib/permissions';
import {
  normalizeNotificationPreferences,
  NOTIFICATION_ACTIONS,
  NOTIFICATION_ACTION_LABELS,
} from '../../lib/notificationPreferences';
import { formatDate } from '../../lib/format';
import { describedBy } from '../../lib/a11y';
import { toActiveChallenge, type ActiveChallenge } from '../../lib/otp';
import { previewAuthorUrl } from '../../lib/profile';
import { PASSWORD_MIN_LENGTH, passwordMatchStatus, validateEmail, validateUsername } from '../../lib/validation';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Toggle } from '../../components/Toggle';
import { OtpForm } from '../../components/OtpForm';
import { PasswordInput } from '../../components/PasswordInput';
import { PasswordMatchHint } from '../../components/PasswordMatchHint';
import { PasswordStrengthMeter } from '../../components/PasswordStrengthMeter';
import { useToast } from '../../components/toastContext';
import { ErrorBanner, FieldError, FieldHint, Notice, PageHeading } from '../../components/ui';

function SettingsSection({
  title,
  description,
  layout = 'split',
  children,
}: {
  title: string;
  description: ReactNode;
  layout?: 'split' | 'action';
  children: ReactNode;
}) {
  return (
    <section
      className={
        layout === 'action'
          ? 'penalis-panel penalis-settings-section penalis-settings-section--action'
          : 'penalis-panel penalis-settings-section'
      }
    >
      <div className="penalis-settings-section__intro">
        <h3>{title}</h3>
        <p className="penalis-muted">{description}</p>
      </div>
      <div className="penalis-settings-section__body">{children}</div>
    </section>
  );
}

export function Settings({
  account,
  role,
  onUpdated,
  onSessionRefreshed,
}: {
  account: Account;
  role: DashboardRole;
  onUpdated: (account: Account) => void;
  onSessionRefreshed?: (session: { nonce?: string; logoutUrl?: string }) => void;
}) {
  const contactUrl = getBootstrap().config?.contactUrl || '/kontak/';
  const staff = isStaffRole(role);
  /*
   * A staff account only ever receives the writer actions (a submission or a
   * resubmission); the reviewer actions are addressed to article owners. Rows
   * for kabar that can never arrive would be dead switches.
   */
  const preferenceActions: EditorialAction[] = staff
    ? NOTIFICATION_ACTIONS.filter((action) => action === 'submit' || action === 'resubmit')
    : [...NOTIFICATION_ACTIONS];
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmPasswordTouched, setConfirmPasswordTouched] = useState(false);
  // Live confirmation feedback for the change-password form. The server still
  // rejects a mismatched pair on submit; this only saves the round trip.
  const passwordMatch = passwordMatchStatus(newPassword, confirmPassword, confirmPasswordTouched);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [preferences, setPreferences] = useState<NotificationPreferences>(() =>
    normalizeNotificationPreferences(account.notificationPreferences),
  );
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefError, setPrefError] = useState('');
  const showToast = useToast();

  useEffect(() => {
    setPreferences(normalizeNotificationPreferences(account.notificationPreferences));
  }, [account.notificationPreferences]);

  const [username, setUsername] = useState('');
  const [usernamePassword, setUsernamePassword] = useState('');
  const [usernameErrors, setUsernameErrors] = useState<FieldErrors>({});
  const [usernameError, setUsernameError] = useState('');
  const [usernameSaving, setUsernameSaving] = useState(false);
  // The candidate login waiting for confirmation. Holding the value rather
  // than a boolean lets the dialog show exactly what will change.
  const [pendingUsername, setPendingUsername] = useState<string | null>(null);

  const resetUsernameForm = () => {
    setUsername('');
    setUsernamePassword('');
    setUsernameErrors({});
    setUsernameError('');
  };

  const submitUsername = (event: FormEvent) => {
    event.preventDefault();
    setUsernameError('');
    setUsernameErrors({});

    const clientErrors: FieldErrors = {};
    const usernameMessage = validateUsername(username, account.username);
    if (usernameMessage !== '') {
      clientErrors.new_username = usernameMessage;
    }
    if (usernamePassword === '') {
      // A distinct key from the email form's `current_password`: both forms
      // render a FieldError, and duplicate DOM ids would break the
      // aria-describedby wiring on whichever form came second.
      clientErrors.username_password = 'Masukkan password kamu saat ini.';
    }
    if (Object.keys(clientErrors).length > 0) {
      setUsernameErrors(clientErrors);
      return;
    }

    // Renaming updates login credentials and ends sessions on other devices, so
    // confirm the new username and profile URL before sending the request.
    setPendingUsername(username);
  };

  const confirmUsername = async () => {
    if (pendingUsername === null) {
      return;
    }

    setUsernameSaving(true);

    try {
      const result = await accountApi.changeUsername({
        new_username: pendingUsername,
        current_password: usernamePassword,
      });
      syncSessionCredentials(result);
      onSessionRefreshed?.(result);
      setPendingUsername(null);
      setUsernamePassword('');
      setUsername('');
      showToast(result.message);

      // Refresh account state with the newly issued REST nonce so the updated
      // username, display name (when following username), and author URL appear immediately.
      try {
        onUpdated(await accountApi.get());
      } catch {
        // The rename itself succeeded; the success notice remains accurate.
      }
    } catch (caught) {
      setPendingUsername(null);
      if (caught instanceof ApiError) {
        const fields: FieldErrors = { ...caught.fields };
        if (fields.current_password) {
          fields.username_password = fields.current_password;
          delete fields.current_password;
        }
        setUsernameErrors(fields);
        setUsernameError(caught.message);
      } else {
        setUsernameError('Username kamu tidak dapat diubah.');
      }
    } finally {
      setUsernameSaving(false);
    }
  };

  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailErrors, setEmailErrors] = useState<FieldErrors>({});
  const [emailError, setEmailError] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);
  // The pending code challenge. It lives in component state only, so leaving
  // the page discards the flow and the code must be requested again.
  const [emailChallenge, setEmailChallenge] = useState<ActiveChallenge | null>(null);
  const [emailCodeError, setEmailCodeError] = useState('');
  const [emailVerifying, setEmailVerifying] = useState(false);
  const [emailResuming, setEmailResuming] = useState(false);
  const [emailCancelling, setEmailCancelling] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    const minPassword = getBootstrap().config?.minPassword ?? PASSWORD_MIN_LENGTH;

    if (newPassword.length < minPassword) {
      setError(`Password baru minimal ${minPassword} karakter.`);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Password baru tidak cocok.');
      return;
    }

    setSaving(true);

    try {
      const result = await accountApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      syncSessionCredentials(result);
      onSessionRefreshed?.(result);
      showToast(result.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setConfirmPasswordTouched(false);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Password kamu tidak dapat diubah.');
    } finally {
      setSaving(false);
    }
  };

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault();
    setEmailError('');
    setEmailErrors({});

    const clientErrors: FieldErrors = {};
    const emailMessage = validateEmail(newEmail);
    if (emailMessage !== '') {
      clientErrors.new_email = emailMessage;
    }
    if (emailPassword === '') {
      clientErrors.current_password = 'Masukkan password kamu saat ini.';
    }
    if (Object.keys(clientErrors).length > 0) {
      setEmailErrors(clientErrors);
      return;
    }

    setEmailSaving(true);

    try {
      const result = await accountApi.requestEmailChange({
        new_email: newEmail.trim(),
        current_password: emailPassword,
      });
      setEmailPassword('');
      setNewEmail('');
      setEmailChallenge(toActiveChallenge(result, result.pendingEmail));

      // The server now reports the address as pending. Refresh so the panel
      // shows it without a manual reload; a failed refresh must not turn a
      // successful request into an error message.
      try {
        onUpdated(await accountApi.get());
      } catch {
        // The request itself succeeded, so the notice above stays accurate.
      }
    } catch (caught) {
      if (caught instanceof ApiError) {
        setEmailErrors(caught.fields);
        setEmailError(caught.message);
      } else {
        setEmailError('Permintaan perubahan email tidak dapat diproses.');
      }
    } finally {
      setEmailSaving(false);
    }
  };

  const verifyEmailChange = async (code: string) => {
    if (!emailChallenge) {
      return;
    }

    setEmailCodeError('');
    setEmailVerifying(true);

    try {
      const result = await accountApi.confirmEmailChange({
        challenge_id: emailChallenge.challengeId,
        code,
      });
      setEmailChallenge(null);
      // The panel re-renders with the new address as its own confirmation, so
      // this one does not need to stay on screen until the next action.
      showToast(result.message);

      // The account now reports the new address. A failed refresh must not
      // turn a successful confirmation into an error message.
      try {
        onUpdated(await accountApi.get());
      } catch {
        // The confirmation itself succeeded, so the notice stays accurate.
      }
    } catch (caught) {
      setEmailCodeError(
        caught instanceof ApiError ? caught.message : 'Kode konfirmasi tidak dapat diproses.',
      );
    } finally {
      setEmailVerifying(false);
    }
  };

  const resendEmailChange = async () => {
    if (!emailChallenge) {
      throw new Error('no challenge');
    }

    // The pending address is stored server-side, so a resend never needs the
    // browser to repeat it (or the password).
    const result = await accountApi.resendEmailChange();

    const next = toActiveChallenge(result, emailChallenge.email);
    setEmailChallenge(next);

    return { challenge_id: next.challengeId, resend_after: next.resendAfter };
  };

  const editPendingEmail = () => {
    if (emailChallenge) {
      setNewEmail(emailChallenge.email);
    }
    setEmailChallenge(null);
    setEmailCodeError('');
    setEmailError('');
    setEmailErrors({});
  };

  const resumePendingEmail = async () => {
    if (emailResuming || emailCancelling || !account.pendingEmail) {
      return;
    }

    setEmailError('');
    setEmailCodeError('');
    setEmailResuming(true);

    try {
      const result = await accountApi.resendEmailChange();
      setEmailChallenge(toActiveChallenge(result, result.pendingEmail || account.pendingEmail));
      showToast('Kode verifikasi baru telah dikirim.');
    } catch (caught) {
      if (caught instanceof ApiError) {
        setEmailError(caught.message);
        if (caught.status === 409) {
          try {
            onUpdated(await accountApi.get());
          } catch {
            // Keep the server error visible even if refresh fails.
          }
        }
      } else {
        setEmailError('Kode verifikasi tidak dapat dikirim ulang.');
      }
    } finally {
      setEmailResuming(false);
    }
  };

  const cancelEmailChange = async () => {
    if (emailCancelling || emailResuming) {
      return;
    }

    setEmailError('');
    setEmailCodeError('');
    setEmailCancelling(true);

    try {
      const updated = await accountApi.cancelEmailChange();
      setEmailChallenge(null);
      setNewEmail('');
      setEmailPassword('');
      setEmailErrors({});
      onUpdated(updated);
      showToast('Permintaan perubahan email telah dibatalkan.');
    } catch (caught) {
      const message =
        caught instanceof ApiError ? caught.message : 'Permintaan perubahan email tidak dapat dibatalkan.';
      setEmailError(message);
    } finally {
      setEmailCancelling(false);
    }
  };

  const togglePreference = (channel: keyof NotificationPreferences, action: EditorialAction, enabled: boolean) => {
    setPreferences((current) => ({
      ...current,
      [channel]: { ...current[channel], [action]: enabled },
    }));
  };

  const savePreferences = async (event: FormEvent) => {
    event.preventDefault();
    setPrefSaving(true);
    setPrefError('');

    try {
      const result = await notificationsApi.savePreferences(preferences);
      // The table is long and the save button sits below it, so a banner above
      // the table can be off-screen the moment it appears.
      showToast(result.message);
      onUpdated({ ...account, notificationPreferences: result.preferences });
    } catch (caught) {
      setPrefError(
        caught instanceof ApiError ? caught.message : 'Preferensi notifikasi tidak dapat disimpan.',
      );
    } finally {
      setPrefSaving(false);
    }
  };

  return (
    <div className="penalis-stack">
      <PageHeading
        title="Pengaturan Akun"
        description="Periksa informasi akun Penalis kamu, ubah username, email, dan password kamu di sini."
      />

      <SettingsSection
        title="Informasi Akun"
        description="Ringkasan identitas, peran, dan status akun Penalis kamu. Untuk mengubah nama tampilan, bio, atau foto profil, buka halaman Profil."
      >
        <dl className="penalis-details">
          <div>
            <dt>Username</dt>
            <dd>{account.username}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{account.email}</dd>
          </div>
          {account.pendingEmail ? (
            <div>
              <dt>Email menunggu konfirmasi</dt>
              <dd>{account.pendingEmail}</dd>
            </div>
          ) : null}
          <div>
            <dt>Peran</dt>
            <dd>
              {staff
                ? `Senator · ${roleLabel(role)}`
                : role === 'writer'
                  ? 'Penulis'
                  : 'Penulis (belum aktif)'}
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{staff ? 'Aktif sebagai Senator' : account.statusLabel}</dd>
          </div>
          {/* Verification and activation timestamps belong to the writer lifecycle only. */}
          {!staff ? (
            <>
              <div>
                <dt>Email terverifikasi</dt>
                <dd>{account.emailVerified ? 'Ya' : 'Tidak'}</dd>
              </div>
              <div>
                <dt>Terdaftar</dt>
                <dd>{account.registeredAt ? formatDate(account.registeredAt) : '—'}</dd>
              </div>
              <div>
                <dt>Diaktifkan</dt>
                <dd>{account.approvedAt ? formatDate(account.approvedAt) : '—'}</dd>
              </div>
            </>
          ) : null}
        </dl>
      </SettingsSection>

      <SettingsSection
        title="Ganti Username"
        description="Username digunakan untuk login dan alamat profil publik kamu. Jika nama tampilan kamu diatur mengikuti username, nama tampilan juga akan ikut berubah."
      >
        {usernameError ? <ErrorBanner message={usernameError} /> : null}

        {account.canChangeUsername ? (
          <form className="penalis-form penalis-form--narrow" onSubmit={submitUsername} noValidate>
            <label className="penalis-field">
              <span>Username Baru</span>
              <input
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                maxLength={50}
                aria-invalid={Boolean(usernameErrors.new_username)}
                aria-describedby={describedBy(
                  'new_username-hint',
                  username !== '' && 'new_username-url-hint',
                  usernameErrors.new_username && 'new_username-error',
                )}
                disabled={usernameSaving}
              />
              <FieldHint id="new_username-hint">
                Username saat ini: <strong>{account.username}</strong>. Nama Tampilan saat ini: <strong>{account.displayName}</strong>.
              </FieldHint>
              <FieldError errors={usernameErrors} name="new_username" />
            </label>

            {username !== '' ? (
              <div className="penalis-field">
                <label htmlFor="new_username-url-preview">Preview Link Profil</label>
                {/*
                  A read-only input rather than a paragraph: the URL is
                  something the writer may want to copy, and a form control
                  makes that possible with the keyboard and the context menu.
                  `readOnly` (not `disabled`) keeps it focusable and selectable.
                */}
                <input
                  id="new_username-url-preview"
                  type="text"
                  className="penalis-input--readonly"
                  value={previewAuthorUrl(account.authorUrl, username)}
                  readOnly
                  onFocus={(event) => event.currentTarget.select()}
                  /*
                   * Enter in a text input submits the surrounding form, which
                   * here would open the "change username and sign out"
                   * confirmation. The field is only a preview, so swallow it.
                   */
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                    }
                  }}
                />
                <FieldHint id="new_username-url-hint">
                  Link profil mengikuti username. Link profil lama kamu auto redirect ke link baru.
                </FieldHint>
              </div>
            ) : null}

            <div className="penalis-field">
              <label htmlFor="username_password">Password Saat Ini</label>
              <PasswordInput
                id="username_password"
                value={usernamePassword}
                onChange={(event) => setUsernamePassword(event.target.value)}
                autoComplete="current-password"
                aria-invalid={Boolean(usernameErrors.username_password)}
                aria-describedby={describedBy(
                  'username_password-hint',
                  usernameErrors.username_password && 'username_password-error',
                )}
                disabled={usernameSaving}
              />
              <FieldHint id="username_password-hint">
                Kami meminta password untuk memastikan perubahan ini benar-benar dari kamu.
              </FieldHint>
              <FieldError errors={usernameErrors} name="username_password" />
            </div>

            <div className="penalis-form__actions">
              <button type="submit" className="penalis-button penalis-button--primary" disabled={usernameSaving}>
                {usernameSaving ? 'Memperbarui…' : 'Ganti Username'}
              </button>
              <button
                type="button"
                className="penalis-button penalis-button--ghost"
                onClick={resetUsernameForm}
                disabled={usernameSaving}
              >
                Bersihkan
              </button>
            </div>
          </form>
        ) : (
          <p className="penalis-muted">Username akun ini belum dapat diubah. Hubungi Senator Penalis.</p>
        )}
      </SettingsSection>

      {pendingUsername !== null ? (
        <ConfirmDialog
          title="Ganti Username?"
          description={
            <>
              <p>
                Username kamu akan berubah dari <strong>{account.username}</strong> menjadi{' '}
                <strong>{pendingUsername}</strong>.
              </p>
              <p>
                Link profil baru: <strong>{previewAuthorUrl(account.authorUrl, pendingUsername)}</strong>
              </p>
              <p className="penalis-muted">
                Link profil lama tetap berfungsi dan akan redirect ke link profil baru.
              </p>
            </>
          }
          confirmLabel="Ganti Username"
          tone="warning"
          busy={usernameSaving}
          onConfirm={() => void confirmUsername()}
          onCancel={() => setPendingUsername(null)}
        />
      ) : null}

      <SettingsSection
        title="Ganti Email"
        description={
          account.canChangeEmail
            ? 'Jika kamu mengubah email, kami akan mengirim kode konfirmasi enam digit ke alamat email baru kamu. Alamat email baru tersebut tidak akan aktif sebelum dikonfirmasi.'
            : 'Alamat email digunakan untuk login dan menerima pemberitahuan dari Penalis.'
        }
      >
        {account.canChangeEmail ? (
          <>
            {emailError ? <ErrorBanner message={emailError} /> : null}

            {emailChallenge ? (
              <OtpForm
                challengeId={emailChallenge.challengeId}
                email={emailChallenge.email}
                resendAfter={emailChallenge.resendAfter}
                expiresIn={emailChallenge.expiresIn}
                maxAttempts={emailChallenge.maxAttempts}
                onVerify={verifyEmailChange}
                onResend={resendEmailChange}
                onEditEmail={editPendingEmail}
                onCancel={() => void cancelEmailChange()}
                cancelBusy={emailCancelling}
                resendNoticeText="Kode verifikasi baru telah dikirim."
                error={emailCodeError}
                busy={emailVerifying}
                verifyLabel="Konfirmasi email baru"
              />
            ) : (
              <>
                {account.pendingEmail ? (
                  <Notice tone="info">
                    <div className="penalis-pending-email">
                      <p>
                        Perubahan email ke <strong>{account.pendingEmail}</strong> sedang menunggu konfirmasi kode
                        OTP.
                      </p>
                      <div className="penalis-form__actions">
                        <button
                          type="button"
                          className="penalis-button penalis-button--primary"
                          onClick={() => void resumePendingEmail()}
                          disabled={emailResuming || emailCancelling}
                        >
                          {emailResuming ? 'Mengirim…' : 'Kirim ulang kode'}
                        </button>
                        <button
                          type="button"
                          className="penalis-button penalis-button--ghost"
                          onClick={() => void cancelEmailChange()}
                          disabled={emailCancelling || emailResuming}
                        >
                          {emailCancelling ? 'Membatalkan…' : 'Batalkan'}
                        </button>
                      </div>
                    </div>
                  </Notice>
                ) : null}

                <form className="penalis-form penalis-form--narrow" onSubmit={submitEmail} noValidate>
                <label className="penalis-field">
                  <span>Email Baru</span>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(event) => setNewEmail(event.target.value)}
                    autoComplete="email"
                    maxLength={254}
                    aria-invalid={Boolean(emailErrors.new_email)}
                    aria-describedby={describedBy(
                      'new_email-hint',
                      emailErrors.new_email && 'new_email-error',
                    )}
                  />
                  <FieldHint id="new_email-hint">Gunakan email yang benar-benar kamu miliki.</FieldHint>
                  <FieldError errors={emailErrors} name="new_email" />
                </label>

                <div className="penalis-field">
                  <label htmlFor="email_password">Password Saat Ini</label>
                  <PasswordInput
                    id="email_password"
                    value={emailPassword}
                    onChange={(event) => setEmailPassword(event.target.value)}
                    autoComplete="current-password"
                    aria-invalid={Boolean(emailErrors.current_password)}
                    aria-describedby={describedBy(
                      'email_password-hint',
                      emailErrors.current_password && 'current_password-error',
                    )}
                  />
                  <FieldHint id="email_password-hint">
                    Kami meminta password untuk memastikan perubahan ini benar-benar dari kamu.
                  </FieldHint>
                  <FieldError errors={emailErrors} name="current_password" />
                </div>

                <div className="penalis-form__actions">
                  <button type="submit" className="penalis-button penalis-button--primary" disabled={emailSaving}>
                    {emailSaving ? 'Mengirim Kode Konfirmasi…' : 'Kirim Kode Konfirmasi'}
                  </button>
                </div>
              </form>
              </>
            )}
          </>
        ) : (
          <p className="penalis-muted">
            Alamat email akun ini belum dapat diubah dari dashboard. Silakan hubungi Senator Penalis jika perlu
            diperbarui.
          </p>
        )}
      </SettingsSection>

      <SettingsSection
        title="Ganti Password"
        description="Gunakan password yang kuat, unik, dan sulit ditebak. Password minimal 12 karakter, dan sebaiknya mengandung huruf besar, huruf kecil, angka, dan simbol."
      >
        {error ? <ErrorBanner message={error} /> : null}

        <form className="penalis-form penalis-form--narrow" onSubmit={submit} noValidate>
          <div className="penalis-field">
            <label htmlFor="current_password">Password Saat Ini</label>
            <PasswordInput
              id="current_password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <div className="penalis-field">
            <label htmlFor="new_password">Password Baru</label>
            <PasswordInput
              id="new_password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              aria-describedby={newPassword === '' ? undefined : 'new_password-strength'}
              required
            />
            <PasswordStrengthMeter password={newPassword} id="new_password-strength" />
          </div>

          <div className="penalis-field">
            <label htmlFor="confirm_new_password">Konfirmasi Password Baru</label>
            <PasswordInput
              id="confirm_new_password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              onBlur={() => setConfirmPasswordTouched(true)}
              autoComplete="new-password"
              aria-describedby={passwordMatch === 'idle' ? undefined : 'confirm_new_password-match'}
              required
            />
            <PasswordMatchHint status={passwordMatch} id="confirm_new_password-match" />
          </div>

          <div className="penalis-form__actions">
            <button type="submit" className="penalis-button penalis-button--primary" disabled={saving}>
              {saving ? 'Memperbarui…' : 'Ganti Password'}
            </button>
          </div>
        </form>
      </SettingsSection>

      <SettingsSection
        title="Preferensi Notifikasi"
        description={
          staff
            ? 'Pilih kabar mana yang tetap kamu terima sebagai Senator. Mematikan salah satu kanal hanya menghentikan pengiriman kabar itu; antrean review tetap dapat dibuka dari navigasi.'
            : 'Pilih kabar mana yang tetap kamu terima. Mematikan salah satu kanal hanya menghentikan pengiriman kabar itu; status karya tulis tetap dapat dilihat di halaman Notifikasi.'
        }
      >
        <form onSubmit={(event) => void savePreferences(event)} className="penalis-preferences">
          <div className="penalis-preferences__scroll">
            <table className="penalis-preferences__table">
              <thead>
                <tr>
                  <th scope="col">Jenis kabar</th>
                  <th scope="col">Dashboard</th>
                  <th scope="col">Email</th>
                </tr>
              </thead>
              <tbody>
                {preferenceActions.map((action) => (
                  <tr key={action}>
                    <th scope="row">{NOTIFICATION_ACTION_LABELS[action]}</th>
                    <td data-label="Dashboard">
                      <Toggle
                        label={`Kabar ${NOTIFICATION_ACTION_LABELS[action]} di dashboard`}
                        checked={preferences.dashboard[action]}
                        onChange={(enabled) => togglePreference('dashboard', action, enabled)}
                        size="md"
                      />
                    </td>
                    <td data-label="Email">
                      <Toggle
                        label={`Kabar ${NOTIFICATION_ACTION_LABELS[action]} lewat email`}
                        checked={preferences.email[action]}
                        onChange={(enabled) => togglePreference('email', action, enabled)}
                        size="md"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {prefError ? <ErrorBanner message={prefError} /> : null}

          <button type="submit" className="penalis-button penalis-button--primary" disabled={prefSaving}>
            {prefSaving ? 'Menyimpan…' : 'Simpan preferensi'}
          </button>
        </form>
      </SettingsSection>

      {!staff ? (
        <SettingsSection
          title="Hapus Akun"
          description="Permintaan penghapusan akun Penalis diproses melalui Senator untuk memastikan verifikasi pemilik akun dan kejelasan status karya tulis kamu. Hubungi Senator jika kamu ingin mengajukan penghapusan akun."
          layout="action"
        >
          <a
            className="penalis-button penalis-button--ghost"
            href={contactUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Hubungi Senator
          </a>
        </SettingsSection>
      ) : null}
    </div>
  );
}
