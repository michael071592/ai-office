'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useT } from '@/lib/i18n';
import { LogoMark } from '@/components/ui/logo-mark';

export function MfaForm() {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/app';

  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (!aal || aal.nextLevel !== 'aal2' || aal.currentLevel === 'aal2') {
        router.replace(next);
        return;
      }
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const totp = factors?.totp?.find((f) => f.status === 'verified');
      if (!totp) {
        // No verified factor, nothing to challenge.
        router.replace(next);
        return;
      }
      if (!cancelled) {
        setFactorId(totp.id);
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router, next]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: challengeError } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: code.trim(),
      });
      if (challengeError) {
        setError(t('auth.invalidCode'));
        return;
      }
      if (data) {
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
          <h1 className="text-2xl font-semibold text-text">{t('auth.mfaTitle')}</h1>
          <p className="text-text-muted mt-2 text-sm">{t('auth.mfaSubtitle')}</p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-elev p-6 shadow-sm">
          {!ready ? (
            <p className="text-sm text-text-muted text-center py-4">{t('common.loading')}</p>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-text mb-1.5">
                  {t('auth.mfaCode')}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text tracking-[0.3em] text-center placeholder:text-text-faint outline-none focus:border-primary"
                  placeholder="000000"
                  maxLength={6}
                  required
                  autoFocus
                />
              </div>

              {error && (
                <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || code.trim().length < 6}
                className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-fg hover:bg-primary-hover disabled:opacity-60 transition-colors"
              >
                {loading ? t('auth.verifying') : t('auth.verify')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
