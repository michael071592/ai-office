'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useT } from '@/lib/i18n';
import { LogoMark } from '@/components/ui/logo-mark';

export function LoginForm() {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/app';

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const supabase = createClient();

      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              display_name: displayName || email.split('@')[0],
            },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
          },
        });
        if (signUpError) {
          setError(mapAuthError(signUpError.message, t));
          return;
        }
        // If email confirmation is disabled in Supabase, session exists.
        if (data.session) {
          router.push(next);
          router.refresh();
          return;
        }
        // Email confirmation required.
        setNotice(t('auth.magicSent'));
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) {
        setError(mapAuthError(signInError.message, t));
        return;
      }

      if (data.session) {
        // Check if MFA is required.
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
          router.push(`/login/mfa?next=${encodeURIComponent(next)}`);
          router.refresh();
          return;
        }
        router.push(next);
        router.refresh();
      }
    } catch (err) {
      console.error(err);
      setError(t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="flex justify-center mb-4">
            <LogoMark size={48} />
          </div>
          <h1 className="text-2xl font-semibold text-text">{t('auth.loginTitle')}</h1>
          <p className="text-text-muted mt-2 text-sm">{t('auth.loginSubtitle')}</p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-elev p-6 shadow-sm">
          <div className="flex rounded-lg bg-bg-elev-2 p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
                setNotice(null);
              }}
              className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                mode === 'signin'
                  ? 'bg-bg-elev text-text shadow-sm'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              {t('auth.signIn')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setNotice(null);
              }}
              className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                mode === 'signup'
                  ? 'bg-bg-elev text-text shadow-sm'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              {t('auth.signUp')}
            </button>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-sm font-medium text-text mb-1.5">
                  {t('auth.displayName')}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary"
                  placeholder={t('auth.displayName')}
                  autoComplete="name"
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-text mb-1.5">
                {t('auth.email')}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary"
                placeholder="you@example.com"
                required
                autoComplete="email"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1.5">
                {t('auth.password')}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary"
                placeholder="••••••••"
                required
                minLength={6}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              />
              {mode === 'signup' && (
                <p className="mt-1.5 text-xs text-text-faint">{t('auth.passwordMin')}</p>
              )}
            </div>

            {error && (
              <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                {error}
              </div>
            )}
            {notice && (
              <div className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-fg hover:bg-primary-hover disabled:opacity-60 transition-colors"
            >
              {loading
                ? mode === 'signup'
                  ? t('auth.signingUp')
                  : t('auth.signingIn')
                : mode === 'signup'
                  ? t('auth.signUp')
                  : t('auth.signIn')}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-text-faint mt-6">
          Atrium · Phase 0
        </p>
      </div>
    </div>
  );
}

function mapAuthError(message: string, t: (key: string) => string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) return t('auth.invalidCredentials');
  if (lower.includes('email not confirmed')) return t('auth.emailNotConfirmed');
  if (lower.includes('already registered') || lower.includes('already been registered')) {
    return t('auth.invalidCredentials');
  }
  return message;
}
