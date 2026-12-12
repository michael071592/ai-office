import { getDictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';

export function SetupScreen({ locale }: { locale: Locale }) {
  const m = getDictionary(locale);
  const s = m.setup;
  const isRu = locale === 'ru';

  return (
    <div className="min-h-screen bg-bg text-text flex items-center justify-center p-6">
      <div className="w-full max-w-2xl rounded-2xl border border-border bg-bg-elev p-8 shadow-lg">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-xl bg-primary/15 flex items-center justify-center text-primary font-bold text-lg">
            A
          </div>
          <div>
            <p className="text-sm text-text-muted">Atrium</p>
            <h1 className="text-2xl font-semibold">{s.missingEnvTitle}</h1>
          </div>
        </div>

        <p className="text-text-muted mb-6 leading-relaxed">{s.missingEnvBody}</p>

        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 mb-6">
          <p className="text-sm text-text">
            {isRu
              ? '👉 Откройте файл НАЧНИ_ЗДЕСЬ.md в папке проекта — там простая инструкция шаг за шагом.'
              : '👉 Open the НАЧНИ_ЗДЕСЬ.md file in the project folder — it has a simple step-by-step guide.'}
          </p>
        </div>

        <ol className="space-y-3 mb-6 list-decimal list-inside text-sm">
          <li className="text-text">
            <span className="text-text-muted">{s.step1} </span>
            <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-primary underline">supabase.com</a>
          </li>
          <li className="text-text">
            <span className="text-text-muted">{s.step2}</span>
          </li>
          <li className="text-text">
            <span className="text-text-muted">{s.step3}</span>
          </li>
          <li className="text-text">
            <span className="text-text-muted">{s.step4}</span>
          </li>
        </ol>

        <div className="rounded-xl bg-bg-elev-2 border border-border p-4">
          <p className="text-xs font-medium text-text-muted mb-2 uppercase tracking-wide">
            {s.envExample}
          </p>
          <pre className="text-xs text-text whitespace-pre-wrap font-mono leading-relaxed">{`NEXT_PUBLIC_SUPABASE_URL=https://ВАШ_ПРОЕКТ.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=ваш_anon_ключ`}</pre>
        </div>

        <div className="mt-5 text-xs text-text-faint space-y-1">
          <p>{s.docsHint}</p>
          <p>
            {isRu
              ? 'Файл настроек: apps/web/.env.local  •  Миграция: supabase/migrations/00001_init.sql'
              : 'Config file: apps/web/.env.local  •  Migration: supabase/migrations/00001_init.sql'}
          </p>
        </div>
      </div>
    </div>
  );
}
