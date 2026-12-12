import { Suspense } from 'react';
import { hasSupabaseEnv } from '@/lib/supabase/env';
import { SetupScreen } from '@/components/setup-screen';
import { getLocale } from '@/lib/i18n/server';
import { LoginForm } from './login-form';

export default async function LoginPage() {
  const locale = await getLocale();
  if (!hasSupabaseEnv()) {
    return <SetupScreen locale={locale} />;
  }
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg" />}>
      <LoginForm />
    </Suspense>
  );
}
