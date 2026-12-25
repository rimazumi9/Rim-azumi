import { useEffect, useRef, useState } from 'react';
import {
  X,
  Camera,
  Sun,
  Moon,
  Shield,
  Bell,
  Globe,
  Play,
  KeyRound,
  ChevronLeft,
  ChevronRight,
  User as UserIcon,
  Info,
  HelpCircle,
} from 'lucide-react';
import { api } from '../api';
import { getTranslations } from '../i18n';
import { compressImageForUpload } from '../utils/platform';
import type { CurrentUser, GlassIntensity, Language, ThemeMode } from '../types';
import { Avatar } from './Avatar';

interface SettingsModalProps {
  open: boolean;
  lang: Language;
  theme: ThemeMode;
  glassIntensity: GlassIntensity;
  currentUser: CurrentUser | null;
  onClose: () => void;
  onLanguageChange: (lang: Language) => void;
  onThemeChange: (theme: ThemeMode) => void;
  onGlassChange: (intensity: GlassIntensity) => void;
  onUserUpdated: (user: CurrentUser) => void;
  onSignedOut: () => void;
  onReplayIntro: () => void;
  onNotify: (msg: string) => void;
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full min-h-[46px] items-center justify-between gap-4 px-4 py-2 text-start"
    >
      <span className="text-sm text-[#2b2042] dark:text-violet-100">{label}</span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-gradient-to-r from-[#f04fa6] to-[#9c7dff]' : 'bg-violet-200/80 dark:bg-white/15'
        }`}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
            checked ? 'start-[22px]' : 'start-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsModal({
  open,
  lang,
  theme,
  glassIntensity,
  currentUser,
  onClose,
  onLanguageChange,
  onThemeChange,
  onGlassChange,
  onUserUpdated,
  onSignedOut,
  onReplayIntro,
  onNotify,
}: SettingsModalProps) {
  const t = getTranslations(lang);
  const ChevronIcon = lang === 'ar' ? ChevronLeft : ChevronRight;
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  const [expanded, setExpanded] = useState<'none' | 'account' | 'privacy' | 'notifications'>('none');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmDelete(false);
    setShowPasswordForm(false);
    setExpanded('none');
    if (currentUser) {
      setDisplayName(currentUser.displayName);
      setUsername(currentUser.username);
      setBio(currentUser.bio);
      setAvatarUrl(currentUser.avatarUrl);
    }
  }, [open, currentUser]);

  if (!open) return null;

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file || !currentUser) return;
    if (file.size > 15 * 1024 * 1024) {
      setError(t.imageHint);
      return;
    }
    setUploadingAvatar(true);
    setError('');
    try {
      const { dataUrl } = await compressImageForUpload(file, 512, 0.85);
      const res = await api.uploadImage(dataUrl);
      setAvatarUrl(res.url);
      const { user } = await api.updateMe({ avatarUrl: res.url });
      onUserUpdated(user);
      onNotify(t.savedSuccess);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSavingProfile(true);
    setError('');
    try {
      const { user } = await api.updateMe({ displayName, username, bio, avatarUrl });
      onUserUpdated(user);
      onNotify(t.savedSuccess);
      setExpanded('none');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateSettings = async (patch: Parameters<typeof api.updateMe>[0]['settings']) => {
    if (!currentUser || !patch) return;
    try {
      const { user } = await api.updateMe({ settings: patch });
      onUserUpdated(user);
    } catch (err) {
      onNotify((err as Error).message);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setShowPasswordForm(false);
      onNotify(t.passwordUpdated);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSignOut = async () => {
    await api.logout();
    onSignedOut();
    onClose();
  };

  const handleDeleteAccount = async () => {
    try {
      await api.deleteAccount();
      onSignedOut();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#23183c]/45 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-fade-up liquid-glass-strong relative w-full max-w-lg max-h-[93vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-gradient-to-b from-[#f3edff]/92 via-[#f8eefc]/92 to-[#edf3ff]/92 dark:from-[#1f1734]/92 dark:to-[#171128]/95 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar matching reference */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 backdrop-blur-xl bg-white/40 dark:bg-[#1f1734]/55 border-b border-white/65 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#2b2042] dark:text-white hover:bg-white/60 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
          <h2 className="text-base font-extrabold text-[#1e1633] dark:text-white">{t.settingsTitle}</h2>
          <div className="w-9" />
        </div>

        <div className="space-y-4 p-5">
          {error && (
            <p className="rounded-2xl bg-rose-500/14 border border-rose-400/30 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-200">
              {error}
            </p>
          )}

          {/* Top User Summary Card matching reference */}
          {currentUser && (
            <button
              type="button"
              onClick={() => setExpanded(expanded === 'account' ? 'none' : 'account')}
              className="liquid-glass flex w-full items-center gap-3.5 rounded-[24px] p-3.5 text-start transition-transform active:scale-[0.99]"
            >
              <Avatar src={avatarUrl} name={currentUser.displayName} size={52} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-[#1e1633] dark:text-white">
                  {currentUser.displayName}
                </p>
                <p dir="ltr" className="truncate text-xs text-[#7a6f99] dark:text-violet-200/75 text-start">
                  @{currentUser.username}
                </p>
              </div>
              <ChevronIcon className="h-4.5 w-4.5 text-[#7a6f99]" />
            </button>
          )}

          {/* Primary Grouped Settings Card */}
          <div className="liquid-glass divide-y divide-white/65 dark:divide-white/8 overflow-hidden rounded-[26px]">
            {currentUser && (
              <>
                <button
                  type="button"
                  onClick={() => setExpanded(expanded === 'account' ? 'none' : 'account')}
                  className="flex w-full min-h-[52px] items-center justify-between gap-3 px-4 text-sm font-semibold text-[#2b2042] dark:text-white"
                >
                  <span className="inline-flex items-center gap-3">
                    <UserIcon className="h-4.5 w-4.5 text-[#6c618a] dark:text-violet-300" />
                    {t.sectionAccount}
                  </span>
                  <ChevronIcon className="h-4 w-4 text-[#8c81aa]" />
                </button>

                {expanded === 'account' && (
                  <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3 bg-white/40 dark:bg-white/5 p-4">
                    <div className="flex items-center gap-3">
                      <Avatar src={avatarUrl} name={displayName || currentUser.displayName} size={56} />
                      <div>
                        <input
                          ref={avatarFileRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
                        />
                        <button
                          type="button"
                          onClick={() => avatarFileRef.current?.click()}
                          className="liquid-glass-strong inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-[#2b2042] dark:text-white"
                        >
                          <Camera className="h-3.5 w-3.5 text-[#f04fa6]" />
                          {uploadingAvatar ? t.uploading : t.changeAvatar}
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={t.displayName}
                      className="liquid-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t.username}
                      className="liquid-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-start"
                    />
                    <textarea
                      rows={2}
                      maxLength={240}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder={t.bioPlaceholder}
                      className="liquid-input w-full rounded-2xl px-3.5 py-2.5 text-sm resize-none"
                    />
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="liquid-pill-active rounded-full px-5 py-2 text-xs font-bold"
                    >
                      {savingProfile ? t.loading : t.saveChanges}
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  onClick={() => setExpanded(expanded === 'privacy' ? 'none' : 'privacy')}
                  className="flex w-full min-h-[52px] items-center justify-between gap-3 px-4 text-sm font-semibold text-[#2b2042] dark:text-white"
                >
                  <span className="inline-flex items-center gap-3">
                    <Shield className="h-4.5 w-4.5 text-[#6c618a] dark:text-violet-300" />
                    {t.sectionPrivacy}
                  </span>
                  <ChevronIcon className="h-4 w-4 text-[#8c81aa]" />
                </button>

                {expanded === 'privacy' && (
                  <div className="divide-y divide-white/55 dark:divide-white/8 bg-white/40 dark:bg-white/5">
                    <ToggleRow
                      label={t.privateSavesLabel}
                      checked={currentUser.settings.privacy.privateSaves}
                      onChange={(next) =>
                        void handleUpdateSettings({
                          privacy: { ...currentUser.settings.privacy, privateSaves: next },
                        })
                      }
                    />
                    <ToggleRow
                      label={t.showActivityLabel}
                      checked={currentUser.settings.privacy.showActivity}
                      onChange={(next) =>
                        void handleUpdateSettings({
                          privacy: { ...currentUser.settings.privacy, showActivity: next },
                        })
                      }
                    />
                    <div className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setShowPasswordForm((v) => !v)}
                        className="inline-flex items-center gap-2 text-xs font-bold text-[#7c3aed] dark:text-violet-300"
                      >
                        <KeyRound className="h-4 w-4" />
                        {t.changePassword}
                      </button>
                      {showPasswordForm && (
                        <form onSubmit={(e) => void handleChangePassword(e)} className="mt-2.5 space-y-2">
                          <input
                            type="password"
                            required={currentUser.provider === 'email'}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder={t.currentPassword}
                            dir="ltr"
                            className="liquid-input w-full rounded-xl px-3.5 py-2 text-sm text-start"
                          />
                          <input
                            type="password"
                            required
                            minLength={8}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder={t.newPassword}
                            dir="ltr"
                            className="liquid-input w-full rounded-xl px-3.5 py-2 text-sm text-start"
                          />
                          <button type="submit" className="liquid-pill-active rounded-full px-4 py-1.5 text-xs font-bold">
                            {t.saveChanges}
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setExpanded(expanded === 'notifications' ? 'none' : 'notifications')}
                  className="flex w-full min-h-[52px] items-center justify-between gap-3 px-4 text-sm font-semibold text-[#2b2042] dark:text-white"
                >
                  <span className="inline-flex items-center gap-3">
                    <Bell className="h-4.5 w-4.5 text-[#6c618a] dark:text-violet-300" />
                    {t.sectionNotifications}
                  </span>
                  <ChevronIcon className="h-4 w-4 text-[#8c81aa]" />
                </button>

                {expanded === 'notifications' && (
                  <div className="divide-y divide-white/55 dark:divide-white/8 bg-white/40 dark:bg-white/5">
                    <ToggleRow
                      label={t.notifLikesToggle}
                      checked={currentUser.settings.notifications.likes}
                      onChange={(next) =>
                        void handleUpdateSettings({
                          notifications: { ...currentUser.settings.notifications, likes: next },
                        })
                      }
                    />
                    <ToggleRow
                      label={t.notifCommentsToggle}
                      checked={currentUser.settings.notifications.comments}
                      onChange={(next) =>
                        void handleUpdateSettings({
                          notifications: { ...currentUser.settings.notifications, comments: next },
                        })
                      }
                    />
                    <ToggleRow
                      label={t.notifFollowsToggle}
                      checked={currentUser.settings.notifications.follows}
                      onChange={(next) =>
                        void handleUpdateSettings({
                          notifications: { ...currentUser.settings.notifications, follows: next },
                        })
                      }
                    />
                  </div>
                )}
              </>
            )}

            {/* Appearance Row */}
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="inline-flex items-center gap-3 text-sm font-semibold text-[#2b2042] dark:text-white">
                {theme === 'dark' ? <Moon className="h-4.5 w-4.5 text-violet-300" /> : <Sun className="h-4.5 w-4.5 text-[#f04fa6]" />}
                {t.themeLabel}
              </span>
              <div className="inline-flex rounded-full bg-white/65 dark:bg-white/10 p-0.5 border border-white/75 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => onThemeChange('light')}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                    theme === 'light' ? 'liquid-pill-active' : 'text-[#6c618a] dark:text-violet-200'
                  }`}
                >
                  {t.themeLight}
                </button>
                <button
                  type="button"
                  onClick={() => onThemeChange('dark')}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                    theme === 'dark' ? 'liquid-pill-active' : 'text-[#6c618a] dark:text-violet-200'
                  }`}
                >
                  {t.themeDark}
                </button>
              </div>
            </div>

            {/* Glass Intensity Row */}
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-sm font-semibold text-[#2b2042] dark:text-white">{t.glassLabel}</span>
              <div className="inline-flex rounded-full bg-white/65 dark:bg-white/10 p-0.5 border border-white/75 dark:border-white/10">
                {(['subtle', 'standard', 'rich'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onGlassChange(lvl)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-all ${
                      glassIntensity === lvl ? 'liquid-pill-active' : 'text-[#6c618a] dark:text-violet-200'
                    }`}
                  >
                    {lvl === 'subtle' ? t.glassSubtle : lvl === 'standard' ? t.glassStandard : t.glassRich}
                  </button>
                ))}
              </div>
            </div>

            {/* Language Row */}
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="inline-flex items-center gap-3 text-sm font-semibold text-[#2b2042] dark:text-white">
                <Globe className="h-4.5 w-4.5 text-[#6c618a] dark:text-violet-300" />
                {t.languageLabel}
              </span>
              <div className="inline-flex rounded-full bg-white/65 dark:bg-white/10 p-0.5 border border-white/75 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => onLanguageChange('ar')}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                    lang === 'ar' ? 'liquid-pill-active' : 'text-[#6c618a] dark:text-violet-200'
                  }`}
                >
                  العربية
                </button>
                <button
                  type="button"
                  onClick={() => onLanguageChange('en')}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                    lang === 'en' ? 'liquid-pill-active' : 'text-[#6c618a] dark:text-violet-200'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          </div>

          {/* Secondary Card: About App & Replay Intro */}
          <div className="liquid-glass divide-y divide-white/65 dark:divide-white/8 overflow-hidden rounded-[26px]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onReplayIntro();
              }}
              className="flex w-full min-h-[50px] items-center justify-between gap-3 px-4 text-sm font-semibold text-[#2b2042] dark:text-white"
            >
              <span className="inline-flex items-center gap-3">
                <Play className="h-4.5 w-4.5 text-[#f04fa6]" />
                {t.replayIntro}
              </span>
              <ChevronIcon className="h-4 w-4 text-[#8c81aa]" />
            </button>
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-[#2b2042] dark:text-white">
              <span className="inline-flex items-center gap-3">
                <Info className="h-4.5 w-4.5 text-[#6c618a] dark:text-violet-300" />
                {t.aboutApp}
              </span>
              <span dir="ltr" className="text-xs font-medium text-[#7a6f99]">RIM AZUMI</span>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-[#2b2042] dark:text-white">
              <span className="inline-flex items-center gap-3">
                <HelpCircle className="h-4.5 w-4.5 text-[#6c618a] dark:text-violet-300" />
                {t.helpSupport}
              </span>
              <span className="text-xs font-medium text-[#7a6f99]">24/7</span>
            </div>
          </div>

          {/* Reference Soft-Pink Pill Buttons: Log Out & Delete Account */}
          {currentUser && (
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex min-h-[48px] w-full items-center justify-center rounded-full border border-pink-200/90 bg-gradient-to-r from-[#fce7f3]/90 to-[#f3e8ff]/90 dark:border-pink-400/25 dark:from-pink-500/20 dark:to-violet-500/20 text-sm font-bold text-[#db2777] dark:text-pink-200 shadow-sm transition-transform active:scale-[0.985]"
              >
                {t.signOut}
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex min-h-[48px] w-full items-center justify-center rounded-full border border-rose-200/90 bg-gradient-to-r from-[#ffe4e6]/90 to-[#fce7f3]/90 dark:border-rose-400/25 dark:from-rose-500/20 dark:to-pink-500/20 text-sm font-bold text-[#e11d48] dark:text-rose-200 shadow-sm transition-transform active:scale-[0.985]"
                >
                  {t.deleteAccount}
                </button>
              ) : (
                <div className="rounded-[24px] border border-rose-300/60 bg-rose-500/12 p-4 text-center space-y-2.5">
                  <p className="text-xs font-semibold text-rose-700 dark:text-rose-200">{t.confirmDeleteAccount}</p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDeleteAccount()}
                      className="rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white"
                    >
                      {t.confirm}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="liquid-glass-subtle rounded-full px-5 py-2 text-xs font-semibold text-[#2b2042] dark:text-white"
                    >
                      {t.cancel}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
