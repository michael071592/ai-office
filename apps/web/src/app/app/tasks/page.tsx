import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentWorkspace } from '@/lib/workspace';
import { TasksView, type TaskRow, type ProjectOption } from './tasks-view';

export default async function TasksPage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect('/app');

  const supabase = await createClient();

  const [{ data: tasks }, { data: projects }] = await Promise.all([
    supabase
      .from('tasks')
      .select(
        'id, title, description, status, priority, project_id, assignee_type, due_at, position, created_at, updated_at',
      )
      .eq('workspace_id', workspace.id)
      .order('position', { ascending: true })
      .order('created_at', { ascending: false }),
    supabase
      .from('projects')
      .select('id, name, color, status')
      .eq('workspace_id', workspace.id)
      .order('name', { ascending: true }),
  ]);

  return (
    <Suspense fallback={<div className="text-sm text-text-muted">...</div>}>
      <TasksView
        workspaceId={workspace.id}
        initialTasks={(tasks ?? []) as unknown as TaskRow[]}
        projects={(projects ?? []) as unknown as ProjectOption[]}
      />
    </Suspense>
  );
}
