'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Plus,
  Search,
  GripVertical,
  Pencil,
  Trash2,
  X,
  Calendar,
  MoreHorizontal,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { useT } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/client';
import { recordAuditEvent } from '@/lib/audit-client';

export type TaskStatus = 'inbox' | 'planned' | 'in_progress' | 'waiting' | 'done' | 'canceled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  project_id: string | null;
  assignee_type: 'user' | 'agent';
  due_at: string | null;
  position: number;
  created_at: string;
  updated_at: string;
};

export type ProjectOption = {
  id: string;
  name: string;
  color: string;
  status: string;
};

type Props = {
  workspaceId: string;
  initialTasks: TaskRow[];
  projects: ProjectOption[];
};

const COLUMNS: TaskStatus[] = ['inbox', 'planned', 'in_progress', 'waiting', 'done'];
const ALL_STATUSES: TaskStatus[] = ['inbox', 'planned', 'in_progress', 'waiting', 'done', 'canceled'];
const PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];

export function TasksView({ workspaceId, initialTasks, projects }: Props) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [tasks, setTasks] = useState<TaskRow[]>(initialTasks);
  const [query, setQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskRow | null>(null);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [menuTaskId, setMenuTaskId] = useState<string | null>(null);

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  // Handle query params: ?new=1, ?task=<id>, ?project=<id>
  useEffect(() => {
    const newParam = searchParams.get('new');
    const taskParam = searchParams.get('task');
    const projectParam = searchParams.get('project');

    if (projectParam) {
      setProjectFilter(projectParam);
    }

    if (newParam === '1') {
      setEditing(null);
      setModalOpen(true);
      return;
    }
    if (taskParam) {
      const found = tasks.find((x) => x.id === taskParam);
      if (found) {
        setEditing(found);
        setModalOpen(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const projectsById = useMemo(() => {
    const map = new Map<string, ProjectOption>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((task) => {
      if (projectFilter !== 'all') {
        if (projectFilter === 'none' && task.project_id) return false;
        if (projectFilter !== 'none' && task.project_id !== projectFilter) return false;
      }
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        (task.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [tasks, query, projectFilter]);

  function openCreate(status: TaskStatus = 'inbox') {
    setEditing({
      id: '',
      title: '',
      description: '',
      status,
      priority: 'medium',
      project_id: projectFilter !== 'all' && projectFilter !== 'none' ? projectFilter : null,
      assignee_type: 'user',
      due_at: null,
      position: 0,
      created_at: '',
      updated_at: '',
    });
    setModalOpen(true);
  }

  function openEdit(task: TaskRow) {
    setEditing(task);
    setModalOpen(true);
    setMenuTaskId(null);
  }

  function closeModal() {
    setModalOpen(false);
    setEditing(null);
    if (searchParams.get('new') || searchParams.get('task')) {
      const p = searchParams.get('project');
      router.replace(p ? `/app/tasks?project=${p}` : '/app/tasks');
    }
  }

  async function persistStatus(taskId: string, newStatus: TaskStatus) {
    const supabase = createClient();
    const { error } = await supabase
      .from('tasks')
      .update({ status: newStatus })
      .eq('id', taskId)
      .eq('workspace_id', workspaceId);
    if (error) {
      console.error(error);
      toast.error(error.message);
      return false;
    }
    await recordAuditEvent({
      workspaceId,
      action: 'task.moved',
      entityType: 'task',
      entityId: taskId,
      payload: { status: newStatus },
    });
    return true;
  }

  async function moveTask(taskId: string, newStatus: TaskStatus) {
    setMenuTaskId(null);
    const prev = tasks;
    setTasks((cur) => cur.map((x) => (x.id === taskId ? { ...x, status: newStatus } : x)));
    const ok = await persistStatus(taskId, newStatus);
    if (!ok) {
      setTasks(prev);
    } else {
      toast.success(t('tasks.moved'));
      router.refresh();
    }
  }

  function onDragStart(taskId: string) {
    setDragTaskId(taskId);
  }

  function onDragOver(e: React.DragEvent, status: TaskStatus) {
    e.preventDefault();
    setDragOverColumn(status);
  }

  function onDrop(e: React.DragEvent, status: TaskStatus) {
    e.preventDefault();
    const taskId = dragTaskId;
    setDragOverColumn(null);
    setDragTaskId(null);
    if (!taskId) return;
    const task = tasks.find((x) => x.id === taskId);
    if (!task || task.status === status) return;
    void moveTask(taskId, status);
  }

  async function handleSave(values: {
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    project_id: string | null;
    due_at: string | null;
  }) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast.error(t('errors.unauthorized'));
      return;
    }

    const isNew = !editing?.id;
    if (isNew) {
      // position: place at top of column
      const maxPos = tasks
        .filter((x) => x.status === values.status)
        .reduce((m, x) => Math.max(m, x.position), 0);
      const { data, error } = await supabase
        .from('tasks')
        .insert({
          workspace_id: workspaceId,
          title: values.title,
          description: values.description || null,
          status: values.status,
          priority: values.priority,
          project_id: values.project_id,
          assignee_type: 'user',
          due_at: values.due_at,
          created_by: user.id,
          position: maxPos + 1,
        })
        .select(
          'id, title, description, status, priority, project_id, assignee_type, due_at, position, created_at, updated_at',
        )
        .single();

      if (error) {
        console.error(error);
        toast.error(error.message);
        return;
      }

      setTasks((prev) => [data as unknown as TaskRow, ...prev]);
      await recordAuditEvent({
        workspaceId,
        action: 'task.created',
        entityType: 'task',
        entityId: (data as { id: string }).id,
        payload: { title: values.title, status: values.status, project_id: values.project_id },
      });
      toast.success(t('tasks.created'));
    } else {
      const taskId = editing!.id;
      const { data, error } = await supabase
        .from('tasks')
        .update({
          title: values.title,
          description: values.description || null,
          status: values.status,
          priority: values.priority,
          project_id: values.project_id,
          due_at: values.due_at,
        })
        .eq('id', taskId)
        .eq('workspace_id', workspaceId)
        .select(
          'id, title, description, status, priority, project_id, assignee_type, due_at, position, created_at, updated_at',
        )
        .single();

      if (error) {
        console.error(error);
        toast.error(error.message);
        return;
      }

      setTasks((prev) => prev.map((x) => (x.id === taskId ? (data as unknown as TaskRow) : x)));
      await recordAuditEvent({
        workspaceId,
        action: 'task.updated',
        entityType: 'task',
        entityId: taskId,
        payload: { title: values.title, status: values.status, project_id: values.project_id },
      });
      toast.success(t('tasks.updated'));
    }

    closeModal();
    router.refresh();
  }

  async function handleDelete(task: TaskRow) {
    const ok = window.confirm(t('tasks.deleteTaskConfirm', { title: task.title }));
    if (!ok) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', task.id)
      .eq('workspace_id', workspaceId);
    if (error) {
      console.error(error);
      toast.error(error.message);
      return;
    }
    setTasks((prev) => prev.filter((x) => x.id !== task.id));
    await recordAuditEvent({
      workspaceId,
      action: 'task.deleted',
      entityType: 'task',
      entityId: task.id,
      payload: { title: task.title },
    });
    toast.success(t('tasks.deleted'));
    setMenuTaskId(null);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-text">{t('tasks.title')}</h2>
          <p className="text-sm text-text-muted mt-1">{t('tasks.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => openCreate('inbox')}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-fg hover:bg-primary-hover transition-colors self-start"
        >
          <Plus className="w-4 h-4" />
          {t('tasks.newTask')}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-text-faint absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('common.search')}
            className="w-full rounded-lg border border-border bg-bg-elev pl-9 pr-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary"
          />
        </div>
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-lg border border-border bg-bg-elev px-3 py-2.5 text-sm text-text outline-none focus:border-primary"
        >
          <option value="all">{t('projects.title')}: {t('journal.filterAll').toLowerCase()}</option>
          <option value="none">{t('common.noProject')}</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 min-w-0 xl:min-w-[1180px]">
          {COLUMNS.map((status) => {
            const colTasks = filtered.filter((x) => x.status === status);
            const isOver = dragOverColumn === status;
            return (
              <div
                key={status}
                className={`rounded-2xl border bg-bg-elev/40 flex flex-col min-w-0 ${
                  isOver ? 'border-primary/60 bg-primary/5' : 'border-border'
                }`}
                onDragOver={(e) => onDragOver(e, status)}
                onDragLeave={() => setDragOverColumn((cur) => (cur === status ? null : cur))}
                onDrop={(e) => onDrop(e, status)}
              >
                <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${statusDot(status)}`} />
                    <h3 className="text-sm font-medium text-text truncate">{t(`tasks.status.${status}`)}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-text-faint tabular-nums">{colTasks.length}</span>
                    <button
                      type="button"
                      onClick={() => openCreate(status)}
                      className="p-1 rounded-md text-text-muted hover:text-text hover:bg-bg-hover"
                      aria-label={t('tasks.newTask')}
                      title={t('tasks.newTask')}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-2 space-y-2 flex-1 kanban-col">
                  {colTasks.length === 0 ? (
                    <div className="px-2 py-6 text-center text-xs text-text-faint">
                      {t('tasks.emptyColumn')}
                    </div>
                  ) : (
                    colTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        project={task.project_id ? projectsById.get(task.project_id) ?? null : null}
                        isMenuOpen={menuTaskId === task.id}
                        onMenuToggle={() => setMenuTaskId((cur) => (cur === task.id ? null : task.id))}
                        onEdit={() => openEdit(task)}
                        onDelete={() => void handleDelete(task)}
                        onMove={(s) => void moveTask(task.id, s)}
                        onDragStart={() => onDragStart(task.id)}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {modalOpen && editing && (
        <TaskModal
          key={editing.id || 'new'}
          initial={editing}
          projects={projects}
          onClose={closeModal}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function statusDot(status: TaskStatus): string {
  switch (status) {
    case 'inbox':
      return 'bg-text-faint';
    case 'planned':
      return 'bg-primary';
    case 'in_progress':
      return 'bg-warn';
    case 'waiting':
      return 'bg-accent';
    case 'done':
      return 'bg-success';
    case 'canceled':
      return 'bg-danger';
    default:
      return 'bg-text-faint';
  }
}

function priorityBadge(priority: TaskPriority): string {
  switch (priority) {
    case 'urgent':
      return 'bg-danger/10 text-danger border-danger/20';
    case 'high':
      return 'bg-warn/10 text-warn border-warn/20';
    case 'medium':
      return 'bg-primary/10 text-primary border-primary/20';
    case 'low':
      return 'bg-bg-elev-2 text-text-muted border-border';
  }
}

function TaskCard({
  task,
  project,
  isMenuOpen,
  onMenuToggle,
  onEdit,
  onDelete,
  onMove,
  onDragStart,
}: {
  task: TaskRow;
  project: ProjectOption | null;
  isMenuOpen: boolean;
  onMenuToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onMove: (status: TaskStatus) => void;
  onDragStart: () => void;
}) {
  const t = useT();

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      className="group rounded-xl border border-border bg-bg-elev p-3 shadow-sm hover:border-border-strong transition-colors cursor-grab active:cursor-grabbing"
    >
      <div className="flex items-start gap-2">
        <div className="pt-0.5 text-text-faint shrink-0">
          <GripVertical className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={onEdit}
            className="text-sm text-text text-left hover:text-primary leading-snug w-full"
          >
            {task.title}
          </button>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${priorityBadge(task.priority)}`}>
              {t(`tasks.priority.${task.priority}`)}
            </span>
            {project && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[10px] text-text-muted max-w-full">
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: project.color }} />
                <span className="truncate">{project.name}</span>
              </span>
            )}
            {task.due_at && (
              <span className="inline-flex items-center gap-1 text-[10px] text-text-faint">
                <Calendar className="w-3 h-3" />
                {formatDate(task.due_at)}
              </span>
            )}
          </div>
        </div>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={onMenuToggle}
            className="p-1 rounded-md text-text-faint hover:text-text hover:bg-bg-hover opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
            aria-label={t('common.more')}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isMenuOpen && (
            <>
            <button type="button" className="fixed inset-0 z-10 cursor-default" aria-label="close menu" onClick={onMenuToggle} />
            <div className="absolute right-0 top-7 z-20 w-52 rounded-xl border border-border bg-bg-elev shadow-lg p-1">
              <button
                type="button"
                onClick={onEdit}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-muted hover:text-text hover:bg-bg-hover"
              >
                <Pencil className="w-4 h-4" />
                {t('common.edit')}
              </button>
              <div className="my-1 border-t border-border" />
              <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-text-faint">
                {t('tasks.moveTo')}
              </div>
              {COLUMNS.filter((s) => s !== task.status).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onMove(s)}
                  className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-muted hover:text-text hover:bg-bg-hover"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  {t(`tasks.status.${s}`)}
                </button>
              ))}
              <div className="my-1 border-t border-border" />
              <button
                type="button"
                onClick={onDelete}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-danger hover:bg-danger/10"
              >
                <Trash2 className="w-4 h-4" />
                {t('common.delete')}
              </button>
            </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TaskModal({
  initial,
  projects,
  onClose,
  onSave,
}: {
  initial: TaskRow;
  projects: ProjectOption[];
  onClose: () => void;
  onSave: (values: {
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    project_id: string | null;
    due_at: string | null;
  }) => Promise<void>;
}) {
  const t = useT();
  const isNew = !initial.id;
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(initial.status);
  const [priority, setPriority] = useState<TaskPriority>(initial.priority);
  const [projectId, setProjectId] = useState<string>(initial.project_id ?? '');
  const [dueAt, setDueAt] = useState<string>(initial.due_at ? initial.due_at.slice(0, 10) : '');
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        project_id: projectId || null,
        due_at: dueAt ? new Date(dueAt + 'T00:00:00Z').toISOString() : null,
      });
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
            {isNew ? t('tasks.newTask') : t('tasks.editTask')}
          </h3>
          <button type="button" onClick={onClose} className="p-2 rounded-md text-text-muted hover:text-text hover:bg-bg-hover" aria-label={t('common.close')}>
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">{t('tasks.taskTitle')}</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary"
              placeholder={t('tasks.taskTitlePlaceholder')}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1.5">{t('tasks.taskDescription')}</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus:border-primary resize-y"
              placeholder={t('tasks.taskDescriptionPlaceholder')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1.5">{t('common.status')}</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text outline-none focus:border-primary"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`tasks.status.${s}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1.5">{t('common.priority')}</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text outline-none focus:border-primary"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {t(`tasks.priority.${p}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1.5">{t('common.project')}</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text outline-none focus:border-primary"
              >
                <option value="">{t('common.noProject')}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1.5">{t('common.dueDate')}</label>
              <input
                type="date"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text outline-none focus:border-primary"
              />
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
              disabled={saving || !title.trim()}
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

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' });
  } catch {
    return iso;
  }
}
