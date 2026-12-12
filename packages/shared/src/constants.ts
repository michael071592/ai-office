export const TASK_STATUSES = [
  'inbox',
  'planned',
  'in_progress',
  'waiting',
  'done',
  'canceled',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_ORDER: TaskStatus[] = [
  'inbox',
  'planned',
  'in_progress',
  'waiting',
  'done',
];

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const PROJECT_STATUSES = ['active', 'paused', 'done', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const AGENT_ENGINES = ['claude_code', 'codex', 'opencode', 'llm'] as const;
export type AgentEngine = (typeof AGENT_ENGINES)[number];

export const AUTONOMY_LEVELS = ['L0', 'L1', 'L2', 'L3'] as const;
export type AutonomyLevel = (typeof AUTONOMY_LEVELS)[number];

export const RUN_STATUSES = [
  'queued',
  'running',
  'waiting_approval',
  'succeeded',
  'failed',
  'canceled',
  'stopped',
] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const APPROVAL_STATUSES = ['pending', 'approved', 'rejected', 'edited'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const APPROVAL_ACTION_TYPES = [
  'send_message',
  'merge_pr',
  'deploy',
  'delete',
  'spend',
  'calendar_change',
  'external',
  'other',
] as const;
export type ApprovalActionType = (typeof APPROVAL_ACTION_TYPES)[number];

export const WORKSPACE_ROLES = ['owner', 'admin', 'member'] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const MEMORY_SCOPES = ['owner', 'project', 'agent'] as const;
export type MemoryScope = (typeof MEMORY_SCOPES)[number];

export const MEMORY_KINDS = ['fact', 'preference', 'episode', 'rule'] as const;
export type MemoryKind = (typeof MEMORY_KINDS)[number];

export const MEMORY_STATUSES = ['proposed', 'confirmed', 'rejected'] as const;
export type MemoryStatus = (typeof MEMORY_STATUSES)[number];

export const INTEGRATION_KINDS = [
  'github',
  'telegram_bot',
  'telegram_mtproto',
  'whatsapp',
  'gmail',
  'google_calendar',
] as const;
export type IntegrationKind = (typeof INTEGRATION_KINDS)[number];

/** Modules shown in navigation with the phase they become available. */
export const NAV_MODULES = [
  { key: 'today', href: '/app/today', icon: 'sun', phase: 2 },
  { key: 'agents', href: '/app/agents', icon: 'bot', phase: 1 },
  { key: 'tasks', href: '/app/tasks', icon: 'kanban', phase: 0 },
  { key: 'projects', href: '/app/projects', icon: 'folder', phase: 0 },
  { key: 'inbox', href: '/app/inbox', icon: 'inbox', phase: 3 },
  { key: 'approvals', href: '/app/approvals', icon: 'shield-check', phase: 1 },
  { key: 'memory', href: '/app/memory', icon: 'brain', phase: 4 },
  { key: 'contacts', href: '/app/contacts', icon: 'users', phase: 3 },
  { key: 'calendar', href: '/app/calendar', icon: 'calendar', phase: 5 },
  { key: 'automations', href: '/app/automations', icon: 'zap', phase: 5 },
  { key: 'costs', href: '/app/costs', icon: 'coins', phase: 1 },
  { key: 'journal', href: '/app/journal', icon: 'scroll-text', phase: 0 },
  { key: 'settings', href: '/app/settings', icon: 'settings', phase: 0 },
] as const;

export type NavModuleKey = (typeof NAV_MODULES)[number]['key'];

export const PHASE0_READY_KEYS: NavModuleKey[] = ['tasks', 'projects', 'journal', 'settings'];
