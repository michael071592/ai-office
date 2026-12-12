import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, FolderKanban, Target, ScrollText, ListTodo } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getCurrentWorkspace } from '@/lib/workspace';
import { getServerI18n } from '@/lib/i18n/server';
import { ProjectActions } from './project-actions';

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect('/app');

  const supabase = await createClient();
  const { data: project } = await supabase
    .from('projects')
    .select('id, name, description, goal, rules, status, color, created_at, updated_at')
    .eq('workspace_id', workspace.id)
    .eq('id', id)
    .maybeSingle();

  if (!project) notFound();

  const { data: tasks } = await supabase
    .from('tasks')
    .select('id, title, status, priority, updated_at')
    .eq('workspace_id', workspace.id)
    .eq('project_id', id)
    .order('updated_at', { ascending: false })
    .limit(50);

  const { t } = await getServerI18n();

  const statusStyles: Record<string, string> = {
    active: 'bg-success/10 text-success border-success/20',
    paused: 'bg-warn/10 text-warn border-warn/20',
    done: 'bg-primary/10 text-primary border-primary/20',
    archived: 'bg-bg-elev-2 text-text-muted border-border',
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center gap-3">
        <Link
          href="/app/projects"
          className="inline-flex items-center gap-2 text-sm text-text-muted hover:text-text"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('projects.title')}
        </Link>
      </div>

      <div className="rounded-2xl border border-border bg-bg-elev p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${project.color}22`, color: project.color as string }}
            >
              <FolderKanban className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-2xl font-semibold text-text">{project.name as string}</h2>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    statusStyles[(project.status as string)] ?? statusStyles.active
                  }`}
                >
                  {t(`projects.status.${project.status as string}`)}
                </span>
              </div>
              <p className="text-sm text-text-muted mt-2">
                {(project.description as string | null) || t('common.noDescription')}
              </p>
            </div>
          </div>
          <ProjectActions projectId={project.id as string} workspaceId={workspace.id} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-border bg-bg-elev p-5">
          <div className="flex items-center gap-2 mb-3">
            <Target className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold text-text">{t('projects.goal')}</h3>
          </div>
          <p className="text-sm text-text-muted whitespace-pre-wrap leading-relaxed">
            {(project.goal as string | null) || t('projects.noGoal')}
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-bg-elev p-5">
          <div className="flex items-center gap-2 mb-3">
            <ScrollText className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold text-text">{t('projects.rules')}</h3>
          </div>
          <p className="text-sm text-text-muted whitespace-pre-wrap leading-relaxed">
            {(project.rules as string | null) || t('projects.noRules')}
          </p>
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-bg-elev p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <ListTodo className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold text-text">{t('nav.tasks')}</h3>
            <span className="text-xs text-text-faint">{(tasks ?? []).length}</span>
          </div>
          <Link
            href={`/app/tasks?project=${id}`}
            className="text-sm text-primary hover:text-primary-hover"
          >
            {t('common.open')}
          </Link>
        </div>

        {(tasks ?? []).length === 0 ? (
          <p className="text-sm text-text-muted">{t('tasks.emptyColumn')}</p>
        ) : (
          <ul className="divide-y divide-border">
            {(tasks ?? []).map((task) => (
              <li key={task.id as string} className="py-3 flex items-center justify-between gap-3">
                <Link
                  href={`/app/tasks?task=${task.id as string}`}
                  className="text-sm text-text hover:text-primary truncate"
                >
                  {task.title as string}
                </Link>
                <span className="text-[11px] text-text-faint shrink-0">
                  {t(`tasks.status.${task.status as string}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
