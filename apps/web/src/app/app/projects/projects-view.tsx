'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus, Pencil, Trash2, FolderKanban, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { useT } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/client';
import { recordAuditEvent } from '@/lib/audit-client';
export type ProjectRow = {
  id: string;
  name: string;
  description: string | null;
  goal: string | null;
  rules: string | null;
  status: 'active' | 'paused' | 'done' | 'archived';
  color: string;
  created_at: string;
  updated_at: string;
};

type Props = {
  workspaceId: string;
  initialProjects: ProjectRow[];
  taskCounts: Record<string, number>;
};

const STATUS_OPTIONS = ['active', 'paused', 'done', 'archived'] as const;
type ProjectStatus = (typeof STATUS_OPTIONS)[number];

const COLORS = ['#6d8cff', '#4cc38a', '#f0bf5f', '#f06a7a', '#a68bff', '#4ecdc4', '#ff8c69'];

export function ProjectsView({ workspaceId, initialProjects, taskCounts }: Props) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [projects, setProjects] = useState<ProjectRow[]>(initialProjects);
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectRow | null>(null);

  useEffect(() => {
    setProjects(initialProjects);
  }, [initialProjects]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditing(null);
      setModalOpen(true);
      return;
    }
    const editId = searchParams.get('edit');
    if (editId) {
      const p = projects.find((x) => x.id === editId);
      if (p) {
        setEditing(p);
        setModalOpen(true);
      }
    }
  }, [searchParams, projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q) ||
        (p.goal ?? '').toLowerCase().includes(q)
      );
    });
  }, [projects, query]);

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(project: ProjectRow) {
    setEditing(project);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditing(null);
    // clear query params if present
    if (searchParams.get('new') === '1' || searchParams.get('edit')) {
      router.replace('/app/projects');
    }
  }

  async function handleSave(values: {
    name: string;
    description: string;
    goal: string;
    rules: string;
    status: ProjectStatus;
    color: string;
  }) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast.error(t('errors.unauthorized'));
      return;
    }

    if (editing) {
      const { data, error } = await supabase
        .from('projects')
        .update({
          name: values.name,
          description: values.description || null,
          goal: values.goal || null,
          rules: values.rules || null,
          status: values.status,
          color: values.color,
        })
        .eq('id', editing.id)
        .eq('workspace_id', workspaceId)
        .select()
        .single();

      if (error) {
        console.error(error);
        toast.error(error.message);
        return;
      }

      setProjects((prev) => prev.map((p) => (p.id === editing.id ? (data as ProjectRow) : p)));
      await recordAuditEvent({
        workspaceId,
        action: 'project.updated',
        entityType: 'project',
        entityId: editing.id,
        payload: { name: values.name, status: values.status },
      });
      toast.success(t('projects.updated'));
    } else {
      const { data, error } = await supabase
        .from('projects')
        .insert({
          workspace_id: workspaceId,
          name: values.name,
          description: values.description || null,
          goal: values.goal || null,
          rules: values.rules || null,
          status: values.status,
          color: values.color,
          created_by: user.id,
        })
        .select()
        .single();

      if (error) {
        console.error(error);
        toast.error(error.message);
        return;
      }

      setProjects((prev) => [data as ProjectRow, ...prev]);
      await recordAuditEvent({
        workspaceId,
        action: 'project.created',
        entityType: 'project',
        entityId: (data as ProjectRow).id,
        payload: { name: values.name },
      });
      toast.success(t('projects.created'));
    }

    closeModal();
    router.refresh();
  }

  async function handleDelete(project: ProjectRow) {
    const ok = window.confirm(t('projects.deleteProjectConfirm', { name: project.name }));
    if (!ok) return;

    const supabase = createClient();
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', project.id)
      .eq('workspace_id', workspaceId);

    if (error) {
      console.error(error);
      toast.error(error.message);
      return;
    }

    setProjects((prev) => prev.filter((p) => p.id !== project.id));
    await recordAuditEvent({
      workspaceId,
      action: 'project.deleted',
      entityType: 'project',
      entityId: project.id,
      payload: { name: project.name },
    });
    toast.success(t('projects.deleted'));
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-text">{t('projects.title')}</h2>
          <p className="text-sm text-text-muted mt-1">{t('projects.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-fg hover:bg-primary-hover transition-colors self-start"
        >
          <Plus className="w-4 h-4" />
          {t('projects.newProject')}
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-text-faint absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('common.search')}
            className="w-full rounded-lg border border-border bg-bg-elev pl-9 pr-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary"
          />
        </div>
        <div className="text-xs text-text-muted">
          {filtered.length}/{projects.length}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-bg-elev/40 p-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
            <FolderKanban className="w-6 h-6" />
          </div>
          <h3 className="text-base font-medium text-text mb-1">{t('projects.empty')}</h3>
          <p className="text-sm text-text-muted max-w-md mx-auto mb-5">{t('projects.emptyHint')}</p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-fg hover:bg-primary-hover transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t('projects.newProject')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((project) => (
            <div
              key={project.id}
              className="group rounded-2xl border border-border bg-bg-elev p-5 hover:border-border-strong transition-colors"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: project.color }}
                  />
                  <Link
                    href={`/app/projects/${project.id}`}
                    className="text-base font-medium text-text hover:text-primary truncate"
                  >
                    {project.name}
                  </Link>
                </div>
                <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => openEdit(project)}
                    className="p-1.5 rounded-md text-text-muted hover:text-text hover:bg-bg-hover"
                    aria-label={t('common.edit')}
                    title={t('common.edit')}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(project)}
                    className="p-1.5 rounded-md text-text-muted hover:text-danger hover:bg-bg-hover"
                    aria-label={t('common.delete')}
                    title={t('common.delete')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-text-muted line-clamp-2 min-h-[2.5rem]">
                {project.description || project.goal || t('common.noDescription')}
              </p>

              <div className="flex items-center justify-between gap-3 mt-4 pt-4 border-t border-border">
                <StatusBadge status={project.status} label={t(`projects.status.${project.status}`)} />
                <span className="text-xs text-text-faint">
                  {t('projects.tasksCount', { count: taskCounts[project.id] ?? 0 })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <ProjectModal
          key={editing?.id ?? 'new'}
          initial={editing}
          onClose={closeModal}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function StatusBadge({ status, label }: { status: ProjectStatus; label: string }) {
  const styles: Record<ProjectStatus, string> = {
    active: 'bg-success/10 text-success border-success/20',
    paused: 'bg-warn/10 text-warn border-warn/20',
    done: 'bg-primary/10 text-primary border-primary/20',
    archived: 'bg-bg-elev-2 text-text-muted border-border',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${styles[status]}`}>
      {label}
    </span>
  );
}

function ProjectModal({
  initial,
  onClose,
  onSave,
}: {
  initial: ProjectRow | null;
  onClose: () => void;
  onSave: (values: {
    name: string;
    description: string;
    goal: string;
    rules: string;
    status: ProjectStatus;
    color: string;
  }) => Promise<void>;
}) {
  const t = useT();
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [goal, setGoal] = useState(initial?.goal ?? '');
  const [rules, setRules] = useState(initial?.rules ?? '');
  const [status, setStatus] = useState<ProjectStatus>(initial?.status ?? 'active');
  const [color, setColor] = useState(initial?.color ?? COLORS[0]!);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ name: name.trim(), description: description.trim(), goal: goal.trim(), rules: rules.trim(), status, color });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label={t('common.close')} onClick={onClose} />
      <div className="relative w-full max-w-2xl rounded-2xl border border-border bg-bg-elev shadow-2xl max-h-[calc(100vh-2rem)] overflow-y-auto panel-scroll">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-lg font-semibold text-text">
            {initial ? t('projects.editProject') : t('projects.newProject')}
          </h3>
          <button type="button" onClick={onClose} className="p-2 rounded-md text-text-muted hover:text-text hover:bg-bg-hover" aria-label={t('common.close')}>
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">{t('projects.projectName')}</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary"
              placeholder={t('projects.projectNamePlaceholder')}
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">{t('projects.projectDescription')}</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary resize-y"
              placeholder={t('projects.projectDescriptionPlaceholder')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">{t('projects.goal')}</label>
            <textarea
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary resize-y"
              placeholder={t('projects.goalPlaceholder')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">{t('projects.rules')}</label>
            <textarea
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary resize-y"
              placeholder={t('projects.rulesPlaceholder')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1.5">{t('common.status')}</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text outline-none focus:border-primary"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {t(`projects.status.${s}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1.5">{t('common.color')}</label>
              <div className="flex items-center gap-2 flex-wrap">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-8 h-8 rounded-full border-2 transition-transform ${color === c ? 'border-text scale-110' : 'border-transparent hover:scale-105'}`}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-4 py-2.5 text-sm text-text-muted hover:text-text hover:bg-bg-hover transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-fg hover:bg-primary-hover disabled:opacity-60 transition-colors"
            >
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
