/**
 * Writer profile: identity fields, public name preference, and profile photo.
 */

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AvatarCropper } from '../../components/AvatarCropper';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Icon } from '../../components/icons';
import { ShareCardModal } from '../../components/ShareCardModal';

import { accountApi, ApiError } from '../../lib/api';
import { getBootstrap } from '../../lib/bootstrap';
import { AVATAR_ACCEPT, validateAvatarFile } from '../../lib/crop';
import { displayNameOptions } from '../../lib/profile';
import type { Account, DisplayNameMode, FieldErrors, ProfileFocus } from '../../lib/types';
import {
  BIO_MAX_LENGTH,
  collapseBioNewlines,
  normalizeBio,
  validateBio,
  validateInstagram,
} from '../../lib/validation';
import { ErrorBanner, FieldError, FieldHint, PageHeading } from '../../components/ui';
import { useToast } from '../../components/toastContext';

export function Profile({
  account,
  onUpdated,
  focusTarget = null,
  onFocusHandled,
}: {
  account: Account;
  onUpdated: (account: Account) => void;
  focusTarget?: ProfileFocus;
  onFocusHandled?: () => void;
}) {
  const [firstName, setFirstName] = useState(account.firstName);
  const [lastName, setLastName] = useState(account.lastName);
  const [mode, setMode] = useState<DisplayNameMode>(account.displayNameMode);
  const [customName, setCustomName] = useState(account.displayNameMode === 'custom' ? account.displayName : '');
  const [instagram, setInstagram] = useState(account.instagram ?? '');
  const [description, setDescription] = useState(account.description);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const showToast = useToast();

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [cropTarget, setCropTarget] = useState<File | null>(null);
  const [confirmRemoveAvatar, setConfirmRemoveAvatar] = useState(false);
  const [showProfileCard, setShowProfileCard] = useState(false);
  const [highlightedField, setHighlightedField] = useState<ProfileFocus>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const avatarSectionRef = useRef<HTMLElement>(null);
  const avatarButtonRef = useRef<HTMLButtonElement>(null);
  const instagramFieldRef = useRef<HTMLLabelElement>(null);
  const instagramInputRef = useRef<HTMLInputElement>(null);
  const bioFieldRef = useRef<HTMLLabelElement>(null);
  const bioInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!focusTarget) {
      return;
    }

    setHighlightedField(focusTarget);

    const frame = window.requestAnimationFrame(() => {
      if (focusTarget === 'avatar') {
        avatarSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        avatarButtonRef.current?.focus({ preventScroll: true });
      } else if (focusTarget === 'instagram') {
        instagramFieldRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        instagramInputRef.current?.focus({ preventScroll: true });
      } else if (focusTarget === 'bio') {
        bioFieldRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        bioInputRef.current?.focus({ preventScroll: true });
      }

      onFocusHandled?.();
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [focusTarget, onFocusHandled]);

  useEffect(() => {
    if (!highlightedField) {
      return;
    }

    const timer = window.setTimeout(() => {
      setHighlightedField(null);
    }, 2400);

    return () => {
      window.clearTimeout(timer);
    };
  }, [highlightedField]);

  const hasAvatar = account.hasAvatar ?? account.avatarId > 0;

  const options = useMemo(
    () => displayNameOptions(firstName, lastName, account.username),
    [firstName, lastName, account.username],
  );

  // Clearing a name removes the option that depended on it. Fall back to the
  // automatic option rather than submitting a selection the server rejects.
  const selectedMode: DisplayNameMode = options.some((option) => option.mode === mode) ? mode : 'auto';

  const maxBio = getBootstrap().config?.maxBio ?? BIO_MAX_LENGTH;
  const bioLength = normalizeBio(description).length;
  const isBioOverLimit = bioLength > maxBio;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setErrors({});

    const fieldErrors: FieldErrors = {};
    const instagramError = validateInstagram(instagram);
    if (instagramError !== '') {
      fieldErrors.instagram = instagramError;
    }

    const bioError = validateBio(description, maxBio);
    if (bioError !== '') {
      fieldErrors.description = bioError;
    }

    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }

    setSaving(true);

    try {
      const normalizedBio = normalizeBio(description);
      const updated = await accountApi.updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        display_name_mode: selectedMode,
        ...(selectedMode === 'custom' ? { display_name: customName.trim() } : {}),
        instagram: instagram.trim(),
        description: normalizedBio,
      });
      onUpdated(updated);
      setCustomName(updated.displayNameMode === 'custom' ? updated.displayName : customName);
      setInstagram(updated.instagram ?? '');
      setDescription(updated.description);
      showToast('Profil kamu telah diperbarui.');
    } catch (caught) {
      if (caught instanceof ApiError) {
        setErrors(caught.fields);
        setError(caught.message);
      } else {
        setError('Profil kamu tidak dapat diperbarui.');
      }
    } finally {
      setSaving(false);
    }
  };

  const openFilePicker = () => {
    setAvatarError('');
    avatarInputRef.current?.click();
  };

  const handleAvatarFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset so choosing the same file twice still fires `change`.
    event.target.value = '';

    if (!file) {
      return;
    }

    const validationError = validateAvatarFile(file);
    if (validationError !== '') {
      setAvatarError(validationError);
      return;
    }

    setAvatarError('');
    setCropTarget(file);
  };

  const handleCroppedAvatar = async (croppedFile: File) => {
    setAvatarBusy(true);
    setAvatarError('');

    try {
      const updated = await accountApi.setAvatar(croppedFile);
      onUpdated(updated);
      setCropTarget(null);
      showToast('Foto profil kamu telah diperbarui.');
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : 'Foto profil kamu tidak dapat diperbarui.';
      setAvatarError(message);
      throw new Error(message, { cause: caught });
    } finally {
      setAvatarBusy(false);
    }
  };

  const removeAvatar = async () => {
    setAvatarBusy(true);
    setAvatarError('');

    try {
      const updated = await accountApi.removeAvatar();
      onUpdated(updated);
      setConfirmRemoveAvatar(false);
      showToast('Foto profil kamu telah dihapus.');
    } catch (caught) {
      setConfirmRemoveAvatar(false);
      setAvatarError(caught instanceof ApiError ? caught.message : 'Foto profil kamu tidak dapat dihapus.');
    } finally {
      setAvatarBusy(false);
    }
  };

  return (
    <div className="penalis-stack">
      <PageHeading
        title="Profil Penulis"
        description="Informasi profil kamu akan tampil di halaman karya tulis yang telah terbit dan juga akan tampil di halaman publik profil kamu."
        action={
          <button
            type="button"
            className="penalis-button penalis-button--ghost"
            onClick={() => setShowProfileCard(true)}
          >
            <Icon name="share" />
            <span>Bagikan Profil</span>
          </button>
        }
      />

      <section
        ref={avatarSectionRef}
        className={`penalis-avatar${highlightedField === 'avatar' ? ' is-highlighted' : ''}`}
        aria-label="Foto profil"
      >
        <img className="penalis-avatar__preview" src={account.avatarUrl} alt="" width={96} height={96} />

        <div className="penalis-avatar__body">
          <h3>Foto Profil</h3>
          <p className="penalis-muted">
            Gunakan gambar JPEG, PNG, GIF, atau WebP minimal 100 × 100 piksel (maks. 5 MB).
          </p>

          <div className="penalis-actions-row">
            <button
              ref={avatarButtonRef}
              type="button"
              className="penalis-button penalis-button--ghost"
              onClick={openFilePicker}
              disabled={avatarBusy}
            >
              Ganti foto
            </button>
            {hasAvatar ? (
              <button
                type="button"
                className="penalis-button penalis-button--danger"
                onClick={() => setConfirmRemoveAvatar(true)}
                disabled={avatarBusy}
              >
                Hapus foto
              </button>
            ) : null}
          </div>

          <input
            ref={avatarInputRef}
            type="file"
            accept={AVATAR_ACCEPT}
            className="penalis-dropzone__input"
            tabIndex={-1}
            disabled={avatarBusy}
            onChange={handleAvatarFileChange}
          />

          {avatarError ? <ErrorBanner message={avatarError} /> : null}
        </div>
      </section>

      {error ? <ErrorBanner message={error} /> : null}

      <form className="penalis-form penalis-form--narrow" onSubmit={submit} noValidate>
        <div className="penalis-field-row">
          <label className="penalis-field">
            <span>Nama Depan</span>
            <input
              type="text"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              maxLength={50}
              aria-invalid={Boolean(errors.first_name)}
            />
            <FieldHint id="first_name-hint">Opsional</FieldHint>
            <FieldError errors={errors} name="first_name" />
          </label>

          <label className="penalis-field">
            <span>Nama Belakang</span>
            <input
              type="text"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              maxLength={50}
              aria-invalid={Boolean(errors.last_name)}
            />
            <FieldHint id="last_name-hint">Opsional</FieldHint>
            <FieldError errors={errors} name="last_name" />
          </label>
        </div>

        <label className="penalis-field">
          <span>Tampilkan Nama Publik Sebagai</span>
          <select
            value={selectedMode}
            onChange={(event) => setMode(event.target.value as DisplayNameMode)}
            aria-invalid={Boolean(errors.display_name_mode)}
          >
            {options.map((option) => (
              <option key={option.mode} value={option.mode}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldHint id="display_name_mode-hint">Tampil pada karya tulis dan halaman penulis</FieldHint>
          <FieldError errors={errors} name="display_name_mode" />
        </label>

        {selectedMode === 'custom' ? (
          <label className="penalis-field">
            <span>Nama Tampilan</span>
            <input
              type="text"
              value={customName}
              onChange={(event) => setCustomName(event.target.value)}
              maxLength={80}
              aria-invalid={Boolean(errors.display_name)}
            />
            <FieldHint id="display_name-hint">2-80 karakter.</FieldHint>
            <FieldError errors={errors} name="display_name" />
          </label>
        ) : null}

        <label
          ref={instagramFieldRef}
          className={`penalis-field${highlightedField === 'instagram' ? ' is-highlighted' : ''}`}
        >
          <span>Username Instagram</span>
          <input
            ref={instagramInputRef}
            type="text"
            value={instagram}
            onChange={(event) => setInstagram(event.target.value)}
            maxLength={100}
            aria-invalid={Boolean(errors.instagram)}
          />
          <FieldHint id="instagram-hint">
            Opsional, digunakan untuk keperluan internal Senator Penalis.
          </FieldHint>
          <FieldError errors={errors} name="instagram" />
        </label>

        <label
          ref={bioFieldRef}
          className={`penalis-field${highlightedField === 'bio' ? ' is-highlighted' : ''}`}
        >
          <span>Bio</span>
          <textarea
            ref={bioInputRef}
            value={description}
            onChange={(event) => setDescription(collapseBioNewlines(event.target.value))}
            rows={5}
            maxLength={isBioOverLimit ? undefined : maxBio}
            aria-invalid={Boolean(errors.description) || isBioOverLimit}
          />
          <FieldHint id="description-hint" className={isBioOverLimit ? 'penalis-field-hint--danger' : undefined}>
            {bioLength}/{maxBio} karakter
            {isBioOverLimit
              ? ` — Bio lama kamu melebihi batas ${maxBio} karakter. Ringkas bio sebelum menyimpan perubahan profil.`
              : ''}
          </FieldHint>
          <FieldError errors={errors} name="description" />
        </label>

        <button type="submit" className="penalis-button penalis-button--primary" disabled={saving}>
          {saving ? 'Menyimpan…' : 'Simpan Profil'}
        </button>
      </form>

      {cropTarget !== null ? (
        <AvatarCropper
          imageSource={cropTarget}
          onCrop={handleCroppedAvatar}
          onCancel={() => setCropTarget(null)}
          busy={avatarBusy}
        />
      ) : null}

      {confirmRemoveAvatar ? (
        <ConfirmDialog
          title="Hapus foto profil?"
          description={<p>Foto profil kamu akan dihapus dan diganti dengan foto bawaan.</p>}
          confirmLabel="Hapus foto"
          tone="danger"
          busy={avatarBusy}
          onConfirm={() => void removeAvatar()}
          onCancel={() => setConfirmRemoveAvatar(false)}
        />
      ) : null}

      {showProfileCard ? (
        <ShareCardModal
          payload={{
            kind: 'profile',
            displayName: account.displayName,
            username: account.username,
            avatarUrl: account.avatarUrl,
            profileUrl: account.authorUrl || getBootstrap().homeUrl,
            bio: account.description,
            postCount: account.counts.publish,
            totalViews: typeof account.counts.views === 'number' ? account.counts.views : null,
            totalLikes: typeof account.counts.likes === 'number' ? account.counts.likes : null,
            joinedLabel: account.joinedLabel,
            isVerified: account.isVerified ?? (account.canWrite && account.emailVerified),
            isSenator: Boolean(account.isSenator),
          }}
          brand={{
            logoUrl: getBootstrap().brandLogoUrl,
            iconUrl: getBootstrap().brandIconUrl,
          }}
          onClose={() => setShowProfileCard(false)}
          onNotify={(message, tone) => showToast(message, tone)}
        />
      ) : null}
    </div>
  );
}
