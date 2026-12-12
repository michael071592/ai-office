'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useT } from '@/lib/i18n';
import { LogoMark } from '@/components/ui/logo-mark';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[а-яё]/gi, (ch) => {
        const map: Record<string, string> = {
          а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
          и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
          с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch',
          ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
        };
        return map[ch.toLowerCase()] ?? ch;
      })
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'workspace'
  );
}

export function WorkspaceBootstrap({ defaultName }: { defaultName: string }) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState(defaultName);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const base = slugify(name);
      const slug = `${base}-${Math.random().toString(36).slice(2, 7)}`;

      const { error: rpcError } = await supabase.rpc('bootstrap_workspace', {
        p_name: name.trim(),
        p_slug: slug,
      });

      if (rpcError) {
        console.error(rpcError);
        setError(rpcError.message);
        return;
      }

      router.refresh();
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
          <h1 className="text-2xl font-semibold text-text">{t('auth.setupWorkspace')}</h1>
          <p className="text-text-muted mt-2 text-sm">{t('auth.setupWorkspaceHint')}</p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-elev p-6 shadow-sm">
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1.5">
                {t('auth.workspaceName')}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary"
                placeholder={t('auth.workspaceNamePlaceholder')}
                required
                minLength={2}
                maxLength={80}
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
              disabled={loading || name.trim().length < 2}
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-fg hover:bg-primary-hover disabled:opacity-60 transition-colors"
            >
              {loading ? t('common.creating') : t('auth.createWorkspace')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
