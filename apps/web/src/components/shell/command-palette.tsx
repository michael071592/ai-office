'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  FolderKanban,
  KanbanSquare,
  Plus,
  ArrowRight,
  Sun,
  Bot,
  Inbox,
  ShieldCheck,
  Brain,
  Users,
  Calendar,
  Zap,
  Coins,
  ScrollText,
  Settings,
} from 'lucide-react';
import { NAV_MODULES } from '@atrium/shared';
import { useT } from '@/lib/i18n';
import { useShell } from './shell-context';
import { createClient } from '@/lib/supabase/client';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  sun: Sun,
  bot: Bot,
  kanban: KanbanSquare,
  folder: FolderKanban,
  inbox: Inbox,
  'shield-check': ShieldCheck,
  brain: Brain,
  users: Users,
  calendar: Calendar,
  zap: Zap,
  coins: Coins,
  'scroll-text': ScrollText,
  settings: Settings,
};

type Item = {
  id: string;
  kind: 'nav' | 'action' | 'project' | 'task';
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
};

export function CommandPalette() {
  const t = useT();
  const router = useRouter();
  const { workspace, commandPaletteOpen, setCommandPaletteOpen } = useShell();
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [tasks, setTasks] = useState<Array<{ id: string; title: string; status: string }>>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global keyboard shortcut.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
      if (e.key === 'Escape') {
        setCommandPaletteOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  // Load data when opened.
  useEffect(() => {
    if (!commandPaletteOpen) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 10);
    (async () => {
      try {
        const supabase = createClient();
        const [projRes, taskRes] = await Promise.all([
          supabase
            .from('projects')
            .select('id, name')
            .eq('workspace_id', workspace.id)
            .order('updated_at', { ascending: false })
            .limit(20),
          supabase
            .from('tasks')
            .select('id, title, status')
            .eq('workspace_id', workspace.id)
            .order('updated_at', { ascending: false })
            .limit(30),
        ]);
        setProjects(projRes.data ?? []);
        setTasks(taskRes.data ?? []);
      } catch (err) {
        console.error('Command palette load error', err);
      }
    })();
    return () => clearTimeout(timer);
  }, [commandPaletteOpen, workspace.id]);

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();

    const navItems: Item[] = NAV_MODULES.map((m) => ({
      id: `nav-${m.key}`,
      kind: 'nav' as const,
      label: t(`nav.${m.key}`),
      hint: m.phase > 0 ? `Phase ${m.phase}` : undefined,
      icon: ICONS[m.icon] ?? ArrowRight,
      onSelect: () => {
        router.push(m.href);
        setCommandPaletteOpen(false);
      },
    }));

    const actionItems: Item[] = [
      {
        id: 'action-new-project',
        kind: 'action',
        label: t('commandPalette.createProject'),
        icon: Plus,
        onSelect: () => {
          router.push('/app/projects?new=1');
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'action-new-task',
        kind: 'action',
        label: t('commandPalette.createTask'),
        icon: Plus,
        onSelect: () => {
          router.push('/app/tasks?new=1');
          setCommandPaletteOpen(false);
        },
      },
    ];

    const projectItems: Item[] = projects.map((p) => ({
      id: `project-${p.id}`,
      kind: 'project' as const,
      label: p.name,
      hint: t('nav.projects'),
      icon: FolderKanban,
      onSelect: () => {
        router.push(`/app/projects/${p.id}`);
        setCommandPaletteOpen(false);
      },
    }));

    const taskItems: Item[] = tasks.map((task) => ({
      id: `task-${task.id}`,
      kind: 'task' as const,
      label: task.title,
      hint: t(`tasks.status.${task.status}`),
      icon: KanbanSquare,
      onSelect: () => {
        router.push(`/app/tasks?task=${task.id}`);
        setCommandPaletteOpen(false);
      },
    }));

    const all = [...actionItems, ...navItems, ...projectItems, ...taskItems];
    if (!q) return all;
    return all.filter((item) => {
      const hay = `${item.label} ${item.hint ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [query, projects, tasks, router, setCommandPaletteOpen, t]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = items[activeIndex];
      if (item) item.onSelect();
    }
  }

  if (!commandPaletteOpen) return null;

  const groups: Array<{ key: string; label: string; kinds: Item['kind'][] }> = [
    { key: 'actions', label: t('commandPalette.actions'), kinds: ['action'] },
    { key: 'nav', label: t('commandPalette.navigation'), kinds: ['nav'] },
    { key: 'projects', label: t('commandPalette.projects'), kinds: ['project'] },
    { key: 'tasks', label: t('commandPalette.tasks'), kinds: ['task'] },
  ];

  let flatIndex = -1;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:pt-[10vh]">
      <button
        type="button"
        aria-label={t('common.close')}
        className="absolute inset-0 bg-black/50"
        onClick={() => setCommandPaletteOpen(false)}
      />
      <div className="relative w-full max-w-2xl rounded-2xl border border-border bg-bg-elev shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 border-b border-border">
          <Search className="w-4 h-4 text-text-muted shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('commandPalette.placeholder')}
            className="w-full bg-transparent py-4 text-sm text-text placeholder:text-text-faint outline-none"
          />
          <kbd className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded border border-border text-text-faint font-mono">
            Esc
          </kbd>
        </div>

        <div className="max-h-[min(60vh,28rem)] overflow-y-auto panel-scroll p-2">
          {items.length === 0 ? (
            <div className="px-3 py-8 text-center text-sm text-text-muted">
              {t('commandPalette.noResults')}
            </div>
          ) : (
            groups.map((group) => {
              const groupItems = items.filter((i) => group.kinds.includes(i.kind));
              if (groupItems.length === 0) return null;
              return (
                <div key={group.key} className="mb-2">
                  <div className="px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-text-faint">
                    {group.label}
                  </div>
                  <ul>
                    {groupItems.map((item) => {
                      flatIndex += 1;
                      const idx = flatIndex;
                      const Icon = item.icon;
                      const active = idx === activeIndex;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={item.onSelect}
                            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-left transition-colors ${
                              active
                                ? 'bg-primary/12 text-text'
                                : 'text-text-muted hover:bg-bg-hover hover:text-text'
                            }`}
                          >
                            <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-primary' : 'text-text-faint'}`} />
                            <span className="flex-1 truncate">{item.label}</span>
                            {item.hint && (
                              <span className="text-[11px] text-text-faint shrink-0">{item.hint}</span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-border px-4 py-2.5 text-[11px] text-text-faint">
          {t('commandPalette.hint')}
        </div>
      </div>
    </div>
  );
}
