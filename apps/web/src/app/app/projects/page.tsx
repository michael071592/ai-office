import { Suspense } from 'react';
import { createClient } from '@/lib/supabase/server';
import { getCurrentWorkspace } from '@/lib/workspace';
import { ProjectsView, type ProjectRow } from './projects-view';
import { redirect } from 'next/navigation';

export default async function ProjectsPage() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect('/app');

  const supabase = await createClient();
  const { data: projects } = await supabase
    .from('projects')
    .select('id, name, description, goal, rules, status, color, created_at, updated_at')
    .eq('workspace_id', workspace.id)
    .order('updated_at', { ascending: false });

  const { data: taskRows } = await supabase
    .from('tasks')
    .select('id, project_id')
    .eq('workspace_id', workspace.id);

  const taskCounts: Record<string, number> = {};
  for (const row of taskRows ?? []) {
    const pid = (row as { project_id: string | null }).project_id;
    if (pid) taskCounts[pid] = (taskCounts[pid] ?? 0) + 1;
  }

  return (
    <Suspense fallback={<div className="text-sm text-text-muted">...</div>}>
      <ProjectsView
        workspaceId={workspace.id}
        initialProjects={(projects ?? []) as unknown as ProjectRow[]}
        taskCounts={taskCounts}
      />
    </Suspense>
  );
}
