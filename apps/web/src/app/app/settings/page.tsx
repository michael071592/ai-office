import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentWorkspace } from '@/lib/workspace';
import { SettingsView } from './settings-view';

export default async function SettingsPage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect('/app');

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, locale, theme, timezone')
    .eq('id', user.id)
    .maybeSingle();

  return (
    <SettingsView
      workspace={workspace}
      user={{ id: user.id, email: user.email ?? '' }}
      initialProfile={{
        displayName: (profile?.display_name as string | null) ?? '',
        locale: ((profile?.locale as string | null) ?? 'ru') as 'ru' | 'en',
        theme: ((profile?.theme as string | null) ?? 'dark') as 'dark' | 'light',
        timezone: (profile?.timezone as string | null) ?? 'UTC',
      }}
    />
  );
}
