import { redirect } from 'next/navigation';
import { hasSupabaseEnv } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';
import { SetupScreen } from '@/components/setup-screen';
import { getLocale } from '@/lib/i18n/server';

export default async function Home() {
  if (!hasSupabaseEnv()) {
    const locale = await getLocale();
    return <SetupScreen locale={locale} />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect('/app');
  }
  redirect('/login');
}
