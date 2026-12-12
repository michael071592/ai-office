'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { Shield, User, Globe, Palette, Building2, LogOut, Copy, Check } from 'lucide-react';
import { useI18n, useT } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/client';
import { recordAuditEvent } from '@/lib/audit-client';
import type { CurrentWorkspace } from '@/lib/workspace';

type ProfileState = {
  displayName: string;
  locale: 'ru' | 'en';
  theme: 'dark' | 'light';
  timezone: string;
};

export function SettingsView({
  workspace,
  user,
  initialProfile,
}: {
  workspace: CurrentWorkspace;
  user: { id: string; email: string };
  initialProfile: ProfileState;
}) {
  const t = useT();
  const router = useRouter();
  const { locale, setLocale } = useI18n();
  const { theme, setTheme } = useTheme();

  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [savingProfile, setSavingProfile] = useState(false);

  // MFA state
  const [mfaLoading, setMfaLoading] = useState(true);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollData, setEnrollData] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [disabling, setDisabling] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.mfa.listFactors();
        if (error) throw error;
        const verified = data?.totp?.find((f) => f.status === 'verified');
        if (!cancelled) {
          setMfaEnabled(Boolean(verified));
          setFactorId(verified?.id ?? null);
        }
      } catch (err) {
        console.error('MFA list error', err);
      } finally {
        if (!cancelled) setMfaLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function saveProfile() {
    setSavingProfile(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('profiles')
        .update({ display_name: displayName.trim() || null })
        .eq('id', user.id);
      if (error) throw error;
      await recordAuditEvent({
        workspaceId: workspace.id,
        action: 'settings.profile_updated',
        entityType: 'profile',
        entityId: user.id,
        payload: { display_name: displayName.trim() || null },
      });
      toast.success(t('settings.saved'));
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error(t('errors.generic'));
    } finally {
      setSavingProfile(false);
    }
  }

  async function onLocaleChange(next: 'ru' | 'en') {
    setLocale(next);
    try {
      const supabase = createClient();
      await supabase.from('profiles').update({ locale: next }).eq('id', user.id);
    } catch (err) {
      console.error('Locale save failed', err);
    }
  }

  async function onThemeChange(next: 'dark' | 'light') {
    setTheme(next);
    try {
      const supabase = createClient();
      await supabase.from('profiles').update({ theme: next }).eq('id', user.id);
    } catch (err) {
      console.error('Theme save failed', err);
    }
  }

  async function startEnroll() {
    setEnrolling(true);
    setEnrollData(null);
    setVerifyCode('');
    try {
      const supabase = createClient();
      // If there is an unverified factor, remove it first to avoid clutter.
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const unverified = (factors?.totp ?? []).filter((f) => f.status !== 'verified');
      for (const f of unverified) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Atrium',
      });
      if (error) throw error;
      if (!data) throw new Error('No data from enroll');

      setEnrollData({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
    } catch (err) {
      console.error(err);
      toast.error(t('errors.generic'));
    } finally {
      setEnrolling(false);
    }
  }

  async function confirmEnroll() {
    if (!enrollData) return;
    setVerifying(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: enrollData.factorId,
        code: verifyCode.trim(),
      });
      if (error) throw error;
      if (data) {
        setMfaEnabled(true);
        setFactorId(enrollData.factorId);
        setEnrollData(null);
        setVerifyCode('');
        await recordAuditEvent({
          workspaceId: workspace.id,
          action: 'settings.mfa_enabled',
          entityType: 'profile',
          entityId: user.id,
          payload: { factorId: enrollData.factorId },
        });
        toast.success(t('settings.mfaEnrolled'));
        router.refresh();
      }
    } catch (err) {
      console.error(err);
      toast.error(t('auth.invalidCode'));
    } finally {
      setVerifying(false);
    }
  }

  async function disableMfa() {
    if (!factorId) return;
    const ok = window.confirm(t('auth.confirmDisableMfa'));
    if (!ok) return;
    setDisabling(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;
      await recordAuditEvent({
        workspaceId: workspace.id,
        action: 'settings.mfa_disabled',
        entityType: 'profile',
        entityId: user.id,
        payload: { factorId },
      });
      setMfaEnabled(false);
      setFactorId(null);
      setEnrollData(null);
      toast.success(t('settings.mfaRemoved'));
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error(t('errors.generic'));
    } finally {
      setDisabling(false);
    }
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  async function copySecret() {
    if (!enrollData?.secret) return;
    try {
      await navigator.clipboard.writeText(enrollData.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-semibold text-text">{t('settings.title')}</h2>
        <p className="text-sm text-text-muted mt-1">{t('settings.subtitle')}</p>
      </div>

      {/* Profile */}
      <section className="rounded-2xl border border-border bg-bg-elev p-5">
        <div className="flex items-center gap-2 mb-1">
          <User className="w-4 h-4 text-primary" />
          <h3 className="text-base font-semibold text-text">{t('settings.profileSection')}</h3>
        </div>
        <p className="text-sm text-text-muted mb-4">{t('settings.profileHint')}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">{t('settings.displayName')}</label>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary"
              placeholder={t('settings.displayNamePlaceholder')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">Email</label>
            <input
              value={user.email}
              readOnly
              className="w-full rounded-lg border border-border bg-bg-elev-2 px-3 py-2.5 text-sm text-text-muted outline-none"
            />
          </div>
        </div>
        <div className="mt-4">
          <button
            type="button"
            onClick={saveProfile}
            disabled={savingProfile}
            className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-fg hover:bg-primary-hover disabled:opacity-60 transition-colors"
          >
            {savingProfile ? t('common.saving') : t('common.save')}
          </button>
        </div>
      </section>

      {/* Language & theme */}
      <section className="rounded-2xl border border-border bg-bg-elev p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Globe className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold text-text">{t('settings.locale')}</h3>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onLocaleChange('ru')}
                className={`rounded-lg px-4 py-2 text-sm border transition-colors ${
                  locale === 'ru'
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'border-border text-text-muted hover:text-text hover:bg-bg-hover'
                }`}
              >
                Русский
              </button>
              <button
                type="button"
                onClick={() => onLocaleChange('en')}
                className={`rounded-lg px-4 py-2 text-sm border transition-colors ${
                  locale === 'en'
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'border-border text-text-muted hover:text-text hover:bg-bg-hover'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <Palette className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold text-text">{t('settings.theme')}</h3>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onThemeChange('dark')}
                className={`rounded-lg px-4 py-2 text-sm border transition-colors ${
                  (theme ?? 'dark') === 'dark'
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'border-border text-text-muted hover:text-text hover:bg-bg-hover'
                }`}
              >
                {t('common.dark')}
              </button>
              <button
                type="button"
                onClick={() => onThemeChange('light')}
                className={`rounded-lg px-4 py-2 text-sm border transition-colors ${
                  theme === 'light'
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'border-border text-text-muted hover:text-text hover:bg-bg-hover'
                }`}
              >
                {t('common.light')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Security / 2FA */}
      <section className="rounded-2xl border border-border bg-bg-elev p-5">
        <div className="flex items-center gap-2 mb-1">
          <Shield className="w-4 h-4 text-primary" />
          <h3 className="text-base font-semibold text-text">{t('settings.securitySection')}</h3>
        </div>
        <p className="text-sm text-text-muted mb-4">{t('settings.securityHint')}</p>

        <div className="rounded-xl border border-border bg-bg p-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-text">{t('settings.twoFactor')}</div>
              <p className="text-sm text-text-muted mt-1">
                {mfaLoading
                  ? t('common.loading')
                  : mfaEnabled
                    ? t('settings.twoFactorEnabled')
                    : t('settings.twoFactorDisabled')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!mfaLoading && !mfaEnabled && !enrollData && (
                <button
                  type="button"
                  onClick={startEnroll}
                  disabled={enrolling}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-fg hover:bg-primary-hover disabled:opacity-60 transition-colors"
                >
                  {enrolling ? t('common.loading') : t('settings.enable2fa')}
                </button>
              )}
              {!mfaLoading && mfaEnabled && (
                <button
                  type="button"
                  onClick={disableMfa}
                  disabled={disabling}
                  className="rounded-lg border border-danger/30 px-4 py-2 text-sm text-danger hover:bg-danger/10 disabled:opacity-60 transition-colors"
                >
                  {disabling ? t('common.loading') : t('settings.disable2fa')}
                </button>
              )}
            </div>
          </div>

          {/* Enrollment flow */}
          {enrollData && (
            <div className="mt-5 border-t border-border pt-5 space-y-4">
              <div>
                <p className="text-sm font-medium text-text mb-1">{t('settings.scanQr')}</p>
                <p className="text-sm text-text-muted">{t('settings.scanQrHint')}</p>
              </div>

              <div className="flex flex-col sm:flex-row gap-6">
                <div className="rounded-xl border border-border bg-white p-3 w-fit">
                  {/* Supabase returns an SVG data URI */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={enrollData.qrCode}
                    alt="TOTP QR code"
                    className="w-44 h-44"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-text-muted uppercase tracking-wider mb-2">
                    {t('settings.manualKey')}
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="block rounded-lg border border-border bg-bg-elev-2 px-3 py-2 text-xs text-text font-mono break-all flex-1">
                      {enrollData.secret}
                    </code>
                    <button
                      type="button"
                      onClick={copySecret}
                      className="p-2 rounded-lg border border-border text-text-muted hover:text-text hover:bg-bg-hover shrink-0"
                      aria-label={t('common.copy')}
                      title={t('common.copy')}
                    >
                      {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="mt-5">
                    <label className="block text-sm font-medium text-text mb-1.5">
                      {t('settings.enterCode')}
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={verifyCode}
                        onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="flex-1 rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text tracking-[0.25em] placeholder:text-text-faint outline-none focus:border-primary"
                        placeholder={t('settings.codePlaceholder')}
                        maxLength={6}
                      />
                      <button
                        type="button"
                        onClick={confirmEnroll}
                        disabled={verifying || verifyCode.trim().length < 6}
                        className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-fg hover:bg-primary-hover disabled:opacity-60 transition-colors"
                      >
                        {verifying ? t('auth.verifying') : t('settings.confirmEnable')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEnrollData(null);
                  setVerifyCode('');
                }}
                className="text-sm text-text-muted hover:text-text"
              >
                {t('common.cancel')}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Workspace */}
      <section className="rounded-2xl border border-border bg-bg-elev p-5">
        <div className="flex items-center gap-2 mb-1">
          <Building2 className="w-4 h-4 text-primary" />
          <h3 className="text-base font-semibold text-text">{t('settings.workspaceSection')}</h3>
        </div>
        <p className="text-sm text-text-muted mb-4">{t('settings.workspaceHint')}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="text-xs text-text-faint mb-1">{t('common.name')}</div>
            <div className="text-sm text-text">{workspace.name}</div>
          </div>
          <div>
            <div className="text-xs text-text-faint mb-1">{t('settings.workspaceId')}</div>
            <div className="text-xs text-text-muted font-mono break-all">{workspace.id}</div>
          </div>
        </div>
      </section>

      {/* Danger / sign out */}
      <section className="rounded-2xl border border-border bg-bg-elev p-5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h3 className="text-sm font-semibold text-text">{t('settings.dangerZone')}</h3>
            <p className="text-sm text-text-muted mt-1">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm text-text-muted hover:text-danger hover:border-danger/30 hover:bg-danger/5 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            {t('settings.signOutEverywhere')}
          </button>
        </div>
      </section>
    </div>
  );
}
