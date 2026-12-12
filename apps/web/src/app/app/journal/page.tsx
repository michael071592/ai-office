import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentWorkspace } from '@/lib/workspace';
import { JournalView, type AuditRow } from './journal-view';

export default async function JournalPage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect('/app');

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from('audit_log')
    .select('id, actor_type, actor_id, action, entity_type, entity_id, payload, created_at')
    .eq('workspace_id', workspace.id)
    .order('created_at', { ascending: false })
    .limit(100);

  const entries = (rows ?? []) as unknown as AuditRow[];
  const actorIds = Array.from(
    new Set(entries.map((r) => r.actor_id).filter((x): x is string => Boolean(x))),
  );

  const actorNames: Record<string, string> = {};
  if (actorIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, display_name')
      .in('id', actorIds);
    for (const p of profiles ?? []) {
      const row = p as { id: string; display_name: string | null };
      actorNames[row.id] = row.display_name || row.id.slice(0, 8);
    }
  }

  return <JournalView entries={entries} actorNames={actorNames} />;
}
