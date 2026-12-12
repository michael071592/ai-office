'use client';

import Link from 'next/link';
import { Construction, ArrowLeft } from 'lucide-react';
import { useT } from '@/lib/i18n';

export function EmptyPhase({
  phase,
  featureKey,
}: {
  phase: number;
  featureKey: string;
}) {
  const t = useT();
  const feature = t(`nav.${featureKey}`);

  return (
    <div className="max-w-2xl mx-auto py-10 md:py-16">
      <div className="rounded-2xl border border-border bg-bg-elev p-8 md:p-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary mb-5">
          <Construction className="w-3.5 h-3.5" />
          {t('emptyPhase.badge', { phase })}
        </div>
        <h2 className="text-2xl font-semibold text-text mb-3">
          {t('emptyPhase.title', { phase })}
        </h2>
        <p className="text-text-muted leading-relaxed mb-6">
          {t('emptyPhase.description', { feature })}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/app/tasks"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-fg hover:bg-primary-hover transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('emptyPhase.backToTasks')}
          </Link>
          <span className="inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm text-text-muted">
            docs/ROADMAP.md
          </span>
        </div>
      </div>
    </div>
  );
}
