import { createClient } from '@/lib/supabase/server';

export type CurrentWorkspace = {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  role: 'owner' | 'admin' | 'member';
};

export async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function getCurrentWorkspace(): Promise<CurrentWorkspace | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: memberships, error } = await supabase
    .from('workspace_members')
    .select('role, workspaces(id, name, slug, owner_id)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1);

  if (error) {
    console.error('getCurrentWorkspace error', error);
    return null;
  }

  const row = memberships?.[0];
  if (!row) return null;

  // Supabase returns joined relation as object (or array depending on typing).
  const ws = row.workspaces as unknown as {
    id: string;
    name: string;
    slug: string;
    owner_id: string;
  } | null;

  if (!ws) return null;

  return {
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    ownerId: ws.owner_id,
    role: row.role as CurrentWorkspace['role'],
  };
}
