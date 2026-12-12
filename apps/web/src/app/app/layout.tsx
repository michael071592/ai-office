import { redirect } from 'next/navigation';
import { hasSupabaseEnv } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';
import { SetupScreen } from '@/components/setup-screen';
import { getLocale } from '@/lib/i18n/server';
import { WorkspaceBootstrap } from '@/components/workspace-bootstrap';
import { AppShell } from '@/components/shell/app-shell';
import type { CurrentWorkspace } from '@/lib/workspace';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  if (!hasSupabaseEnv()) {
    return <SetupScreen locale={locale} />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Enforce MFA: if the user has a verified TOTP factor but hasn't completed aal2, redirect.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
    redirect('/login/mfa?next=/app');
  }

  // Load profile (best-effort).
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, avatar_url, locale, theme')
    .eq('id', user.id)
    .maybeSingle();

  // Load workspace membership.
  const { data: memberships } = await supabase
    .from('workspace_members')
    .select('role, workspaces(id, name, slug, owner_id)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1);

  const membership = memberships?.[0];
  const wsRaw = membership?.workspaces as unknown as
    | { id: string; name: string; slug: string; owner_id: string }
    | null
    | undefined;

  if (!membership || !wsRaw) {
    const defaultName =
      (profile?.display_name as string | null) ||
      user.email?.split('@')[0] ||
      'My Office';
    return <WorkspaceBootstrap defaultName={`${defaultName}'s workspace`} />;
  }

  const workspace: CurrentWorkspace = {
    id: wsRaw.id,
    name: wsRaw.name,
    slug: wsRaw.slug,
    ownerId: wsRaw.owner_id,
    role: membership.role as CurrentWorkspace['role'],
  };

  return (
    <AppShell
      workspace={workspace}
      user={{
        id: user.id,
        email: user.email ?? '',
        displayName: (profile?.display_name as string | null) ?? user.email?.split('@')[0] ?? 'User',
        avatarUrl: (profile?.avatar_url as string | null) ?? null,
      }}
    >
      {children}
    </AppShell>
  );
}
