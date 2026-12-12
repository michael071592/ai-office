'use client';

import { useRouter } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useT } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/client';
import { recordAuditEvent } from '@/lib/audit-client';

export function ProjectActions({
  projectId,
  workspaceId,
}: {
  projectId: string;
  workspaceId: string;
}) {
  const t = useT();
  const router = useRouter();

  async function handleDelete() {
    const ok = window.confirm(t('projects.deleteProjectConfirm', { name: '' }));
    if (!ok) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId)
      .eq('workspace_id', workspaceId);
    if (error) {
      console.error(error);
      toast.error(error.message);
      return;
    }
    await recordAuditEvent({
      workspaceId,
      action: 'project.deleted',
      entityType: 'project',
      entityId: projectId,
      payload: {},
    });
    toast.success(t('projects.deleted'));
    router.push('/app/projects');
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => router.push(`/app/projects?edit=${projectId}`)}
        className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-text-muted hover:text-text hover:bg-bg-hover transition-colors"
      >
        <Pencil className="w-4 h-4" />
        {t('common.edit')}
      </button>
      <button
        type="button"
        onClick={handleDelete}
        className="inline-flex items-center gap-2 rounded-lg border border-danger/30 px-3 py-2 text-sm text-danger hover:bg-danger/10 transition-colors"
      >
        <Trash2 className="w-4 h-4" />
        {t('common.delete')}
      </button>
    </div>
  );
}
