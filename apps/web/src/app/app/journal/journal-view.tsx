'use client';

import { useMemo, useState } from 'react';
import { ScrollText, ChevronDown, ChevronRight, Filter } from 'lucide-react';
import { useT, useI18n } from '@/lib/i18n';

export type AuditRow = {
  id: string;
  actor_type: 'user' | 'agent' | 'system';
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  payload: Record<string, unknown>;
  created_at: string;
};

export function JournalView({
  entries,
  actorNames,
}: {
  entries: AuditRow[];
  actorNames: Record<string, string>;
}) {
  const t = useT();
  const { locale } = useI18n();
  const [filter, setFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const actionTypes = useMemo(() => {
    return Array.from(new Set(entries.map((e) => e.action))).sort();
  }, [entries]);

  const filtered = useMemo(() => {
    if (filter === 'all') return entries;
    return entries.filter((e) => e.action === filter);
  }, [entries, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-text">{t('journal.title')}</h2>
          <p className="text-sm text-text-muted mt-1">{t('journal.subtitle')}</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-bg-elev px-3 py-2 text-sm text-text-muted">
          <ScrollText className="w-4 h-4" />
          <span>{entries.length}</span>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Filter className="w-4 h-4" />
          <span>{t('journal.action')}</span>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-lg border border-border bg-bg-elev px-3 py-2 text-sm text-text outline-none focus:border-primary"
        >
          <option value="all">{t('journal.filterAll')}</option>
          {actionTypes.map((a) => (
            <option key={a} value={a}>
              {formatAction(a, locale)}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-bg-elev/40 p-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
            <ScrollText className="w-6 h-6" />
          </div>
          <h3 className="text-base font-medium text-text mb-1">{t('journal.empty')}</h3>
          <p className="text-sm text-text-muted max-w-md mx-auto">{t('journal.emptyHint')}</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-bg-elev overflow-hidden">
          <div className="hidden md:grid md:grid-cols-[180px_140px_1fr_160px_40px] gap-3 px-4 py-3 border-b border-border text-[11px] font-medium uppercase tracking-wider text-text-faint">
            <div>{t('journal.time')}</div>
            <div>{t('journal.actor')}</div>
            <div>{t('journal.action')}</div>
            <div>{t('journal.entity')}</div>
            <div />
          </div>

          <ul className="divide-y divide-border">
            {filtered.map((entry) => {
              const expanded = expandedId === entry.id;
              const actorLabel =
                entry.actor_type === 'system'
                  ? t('journal.system')
                  : entry.actor_type === 'agent'
                    ? t('journal.agent')
                    : entry.actor_id
                      ? actorNames[entry.actor_id] ?? entry.actor_id.slice(0, 8)
                      : t('journal.user');

              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : entry.id)}
                    className="w-full text-left px-4 py-3 hover:bg-bg-hover/50 transition-colors"
                  >
                    <div className="md:grid md:grid-cols-[180px_140px_1fr_160px_40px] gap-3 items-start">
                      <div className="text-xs text-text-muted font-mono">
                        {formatDateTime(entry.created_at)}
                      </div>
                      <div className="mt-1 md:mt-0">
                        <span className="inline-flex items-center rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] text-text-muted">
                          {actorLabel}
                        </span>
                      </div>
                      <div className="mt-1 md:mt-0">
                        <div className="text-sm text-text">{formatAction(entry.action, locale)}</div>
                        <div className="text-[11px] text-text-faint font-mono mt-0.5">{entry.action}</div>
                      </div>
                      <div className="mt-1 md:mt-0 text-xs text-text-muted">
                        <span className="font-mono">{entry.entity_type}</span>
                        {entry.entity_id && (
                          <span className="text-text-faint"> · {entry.entity_id.slice(0, 8)}</span>
                        )}
                      </div>
                      <div className="hidden md:flex justify-end text-text-faint">
                        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </div>
                    </div>
                  </button>
                  {expanded && (
                    <div className="px-4 pb-4">
                      <div className="rounded-lg border border-border bg-bg p-3">
                        <div className="text-[11px] font-medium uppercase tracking-wider text-text-faint mb-2">
                          {t('journal.details')}
                        </div>
                        {entry.payload && Object.keys(entry.payload).length > 0 ? (
                          <pre className="text-xs text-text-muted font-mono whitespace-pre-wrap break-words">
                            {JSON.stringify(entry.payload, null, 2)}
                          </pre>
                        ) : (
                          <p className="text-xs text-text-faint">{t('journal.noPayload')}</p>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function formatAction(action: string, locale: string): string {
  const map: Record<string, { ru: string; en: string }> = {
    'workspace.created': { ru: 'Рабочее пространство создано', en: 'Workspace created' },
    'project.created': { ru: 'Проект создан', en: 'Project created' },
    'project.updated': { ru: 'Проект обновлён', en: 'Project updated' },
    'project.deleted': { ru: 'Проект удалён', en: 'Project deleted' },
    'task.created': { ru: 'Задача создана', en: 'Task created' },
    'task.updated': { ru: 'Задача обновлена', en: 'Task updated' },
    'task.moved': { ru: 'Задача перемещена', en: 'Task moved' },
    'task.deleted': { ru: 'Задача удалена', en: 'Task deleted' },
    'settings.profile_updated': { ru: 'Профиль обновлён', en: 'Profile updated' },
    'settings.mfa_enabled': { ru: '2FA включена', en: 'MFA enabled' },
    'settings.mfa_disabled': { ru: '2FA отключена', en: 'MFA disabled' },
  };
  const entry = map[action];
  if (!entry) return action;
  return locale === 'en' ? entry.en : entry.ru;
}

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
