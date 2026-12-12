import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  numeric,
  index,
  uniqueIndex,
  primaryKey,
  pgEnum,
  customType,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// ---------------------------------------------------------------------------
// Extensions / custom types
// ---------------------------------------------------------------------------

// pgvector column. We declare it as a custom type so Drizzle can represent it in
// the schema; the actual `vector` extension is created in the SQL migration.
export const vector = customType<{ data: number[]; driverData: string }>({
  dataType() {
    return 'vector(1536)';
  },
  toDriver(value: number[]): string {
    return JSON.stringify(value);
  },
  fromDriver(value: unknown): number[] {
    if (Array.isArray(value)) return value as number[];
    if (typeof value === 'string') {
      return JSON.parse(value) as number[];
    }
    return [];
  },
});

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const workspaceRoleEnum = pgEnum('workspace_role', ['owner', 'admin', 'member']);

export const projectStatusEnum = pgEnum('project_status', [
  'active',
  'paused',
  'done',
  'archived',
]);

export const projectLinkKindEnum = pgEnum('project_link_kind', ['repo', 'doc', 'chat', 'other']);

export const taskStatusEnum = pgEnum('task_status', [
  'inbox',
  'planned',
  'in_progress',
  'waiting',
  'done',
  'canceled',
]);

export const taskPriorityEnum = pgEnum('task_priority', ['low', 'medium', 'high', 'urgent']);

export const assigneeTypeEnum = pgEnum('assignee_type', ['user', 'agent']);

export const runStatusEnum = pgEnum('run_status', [
  'queued',
  'running',
  'waiting_approval',
  'succeeded',
  'failed',
  'canceled',
  'stopped',
]);

export const runEventTypeEnum = pgEnum('run_event_type', [
  'status',
  'thought',
  'tool_call',
  'tool_result',
  'file_change',
  'message',
  'cost',
  'artifact',
  'error',
]);

export const agentEngineEnum = pgEnum('agent_engine', [
  'claude_code',
  'codex',
  'opencode',
  'llm',
]);

export const autonomyLevelEnum = pgEnum('autonomy_level', ['L0', 'L1', 'L2', 'L3']);

export const agentStatusEnum = pgEnum('agent_status', ['active', 'paused']);

export const transferTriggerEnum = pgEnum('transfer_trigger', [
  'on_success',
  'on_review',
  'manual',
]);

export const approvalActionTypeEnum = pgEnum('approval_action_type', [
  'send_message',
  'merge_pr',
  'deploy',
  'delete',
  'spend',
  'calendar_change',
  'external',
  'other',
]);

export const approvalStatusEnum = pgEnum('approval_status', [
  'pending',
  'approved',
  'rejected',
  'edited',
]);

export const channelEnum = pgEnum('channel', ['telegram', 'whatsapp', 'email']);

export const messageDirectionEnum = pgEnum('message_direction', ['in', 'out']);

export const inboxCategoryEnum = pgEnum('inbox_category', [
  'urgent',
  'important',
  'later',
  'spam',
]);

export const threadStatusEnum = pgEnum('thread_status', ['open', 'pending', 'closed', 'spam']);

export const memoryScopeEnum = pgEnum('memory_scope', ['owner', 'project', 'agent']);

export const memoryKindEnum = pgEnum('memory_kind', ['fact', 'preference', 'episode', 'rule']);

export const memoryStatusEnum = pgEnum('memory_status', ['proposed', 'confirmed', 'rejected']);

export const automationTriggerEnum = pgEnum('automation_trigger_type', [
  'cron',
  'event',
  'webhook',
]);

export const automationRunStatusEnum = pgEnum('automation_run_status', [
  'queued',
  'running',
  'succeeded',
  'failed',
  'skipped',
]);

export const auditActorTypeEnum = pgEnum('audit_actor_type', ['user', 'agent', 'system']);

export const integrationKindEnum = pgEnum('integration_kind', [
  'github',
  'telegram_bot',
  'telegram_mtproto',
  'whatsapp',
  'gmail',
  'google_calendar',
]);

export const integrationStatusEnum = pgEnum('integration_status', [
  'disconnected',
  'connected',
  'error',
]);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};

// ---------------------------------------------------------------------------
// 1. Identity & workspace
// ---------------------------------------------------------------------------

export const workspaces = pgTable('workspaces', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  ownerId: uuid('owner_id').notNull(), // auth.users.id
  ...timestamps,
});

export const profiles = pgTable('profiles', {
  // Same as auth.users.id. No separate workspace_id: a user may belong to many
  // workspaces; profile is user-global. RLS restricts to auth.uid() = id.
  id: uuid('id').primaryKey(),
  displayName: text('display_name'),
  avatarUrl: text('avatar_url'),
  locale: text('locale').notNull().default('ru'),
  theme: text('theme').notNull().default('dark'),
  timezone: text('timezone').notNull().default('UTC'),
  onboardedAt: timestamp('onboarded_at', { withTimezone: true }),
  ...timestamps,
});

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull(), // auth.users.id
    role: workspaceRoleEnum('role').notNull().default('member'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.userId] }),
    index('workspace_members_user_id_idx').on(t.userId),
  ],
);

export const userSecrets = pgTable(
  'user_secrets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    ownerUserId: uuid('owner_user_id').notNull(),
    name: text('name').notNull(),
    encryptedValue: text('encrypted_value').notNull(),
    nonce: text('nonce').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('user_secrets_workspace_name_uidx').on(t.workspaceId, t.ownerUserId, t.name),
    index('user_secrets_workspace_idx').on(t.workspaceId),
  ],
);

// ---------------------------------------------------------------------------
// 2. Projects & tasks
// ---------------------------------------------------------------------------

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    goal: text('goal'),
    rules: text('rules'),
    status: projectStatusEnum('status').notNull().default('active'),
    color: text('color').notNull().default('#6d8cff'),
    createdBy: uuid('created_by').notNull(),
    ...timestamps,
  },
  (t) => [
    index('projects_workspace_idx').on(t.workspaceId),
    index('projects_workspace_status_idx').on(t.workspaceId, t.status),
  ],
);

export const projectLinks = pgTable(
  'project_links',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    url: text('url').notNull(),
    kind: projectLinkKindEnum('kind').notNull().default('other'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('project_links_project_idx').on(t.projectId)],
);

export const projectPeople = pgTable(
  'project_people',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    role: text('role'),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('project_people_project_idx').on(t.projectId)],
);

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    description: text('description'),
    status: taskStatusEnum('status').notNull().default('inbox'),
    priority: taskPriorityEnum('priority').notNull().default('medium'),
    assigneeType: assigneeTypeEnum('assignee_type').notNull().default('user'),
    assigneeAgentId: uuid('assignee_agent_id').references(() => agents.id, { onDelete: 'set null' }),
    dueAt: timestamp('due_at', { withTimezone: true }),
    createdBy: uuid('created_by').notNull(),
    position: integer('position').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index('tasks_workspace_idx').on(t.workspaceId),
    index('tasks_project_idx').on(t.projectId),
    index('tasks_workspace_status_idx').on(t.workspaceId, t.status),
    index('tasks_assignee_agent_idx').on(t.assigneeAgentId),
  ],
);

export const taskRuns = pgTable(
  'task_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'set null' }),
    status: runStatusEnum('status').notNull().default('queued'),
    branch: text('branch'),
    prUrl: text('pr_url'),
    previewUrl: text('preview_url'),
    summary: text('summary'),
    costUsd: numeric('cost_usd', { precision: 12, scale: 6 }).notNull().default('0'),
    tokensIn: integer('tokens_in').notNull().default(0),
    tokensOut: integer('tokens_out').notNull().default(0),
    steps: integer('steps').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('task_runs_workspace_idx').on(t.workspaceId),
    index('task_runs_task_idx').on(t.taskId),
    index('task_runs_agent_idx').on(t.agentId),
    index('task_runs_status_idx').on(t.workspaceId, t.status),
  ],
);

export const runEvents = pgTable(
  'run_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    runId: uuid('run_id')
      .notNull()
      .references(() => taskRuns.id, { onDelete: 'cascade' }),
    seq: integer('seq').notNull(),
    type: runEventTypeEnum('type').notNull(),
    payload: jsonb('payload').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('run_events_run_seq_uidx').on(t.runId, t.seq),
    index('run_events_run_idx').on(t.runId),
    index('run_events_workspace_idx').on(t.workspaceId),
  ],
);

// ---------------------------------------------------------------------------
// 3. Agents
// ---------------------------------------------------------------------------

export const agents = pgTable(
  'agents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    role: text('role').notNull(),
    engine: agentEngineEnum('engine').notNull().default('llm'),
    model: text('model').notNull().default('claude-opus-4-5'),
    systemPrompt: text('system_prompt'),
    autonomyLevel: autonomyLevelEnum('autonomy_level').notNull().default('L1'),
    dailyBudgetUsd: numeric('daily_budget_usd', { precision: 10, scale: 2 }).notNull().default('5.00'),
    tools: jsonb('tools').notNull().default([]),
    projectIds: uuid('project_ids').array().notNull().default(sql`'{}'::uuid[]`),
    memoryRead: boolean('memory_read').notNull().default(true),
    memoryWrite: boolean('memory_write').notNull().default(false),
    isTemplate: boolean('is_template').notNull().default(false),
    templateKey: text('template_key'),
    status: agentStatusEnum('status').notNull().default('active'),
    createdBy: uuid('created_by').notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('agents_workspace_slug_uidx').on(t.workspaceId, t.slug),
    index('agents_workspace_idx').on(t.workspaceId),
  ],
);

export const agentTransfers = pgTable(
  'agent_transfers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    fromAgentId: uuid('from_agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    toAgentId: uuid('to_agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    trigger: transferTriggerEnum('trigger').notNull().default('on_success'),
    requiresApproval: boolean('requires_approval').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('agent_transfers_workspace_idx').on(t.workspaceId),
    index('agent_transfers_from_idx').on(t.fromAgentId),
  ],
);

// ---------------------------------------------------------------------------
// 4. Approvals
// ---------------------------------------------------------------------------

export const approvals = pgTable(
  'approvals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    runId: uuid('run_id').references(() => taskRuns.id, { onDelete: 'set null' }),
    taskId: uuid('task_id').references(() => tasks.id, { onDelete: 'set null' }),
    agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'set null' }),
    actionType: approvalActionTypeEnum('action_type').notNull(),
    title: text('title').notNull(),
    summary: text('summary'),
    payload: jsonb('payload').notNull().default({}),
    status: approvalStatusEnum('status').notNull().default('pending'),
    requestedBy: text('requested_by').notNull().default('system'),
    decidedBy: uuid('decided_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decisionNote: text('decision_note'),
    ruleId: uuid('rule_id').references(() => approvalRules.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('approvals_workspace_idx').on(t.workspaceId),
    index('approvals_workspace_status_idx').on(t.workspaceId, t.status),
    index('approvals_run_idx').on(t.runId),
  ],
);

export const approvalRules = pgTable(
  'approval_rules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    actionType: approvalActionTypeEnum('action_type').notNull(),
    match: jsonb('match').notNull().default({}),
    label: text('label').notNull(),
    createdBy: uuid('created_by').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('approval_rules_workspace_idx').on(t.workspaceId)],
);

// ---------------------------------------------------------------------------
// 5. Inbox & contacts
// ---------------------------------------------------------------------------

export const contacts = pgTable(
  'contacts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    displayName: text('display_name').notNull(),
    primaryEmail: text('primary_email'),
    primaryPhone: text('primary_phone'),
    telegramUsername: text('telegram_username'),
    notes: text('notes'),
    avatarUrl: text('avatar_url'),
    createdBy: uuid('created_by').notNull(),
    ...timestamps,
  },
  (t) => [
    index('contacts_workspace_idx').on(t.workspaceId),
    index('contacts_workspace_email_idx').on(t.workspaceId, t.primaryEmail),
  ],
);

export const contactIdentities = pgTable(
  'contact_identities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id')
      .notNull()
      .references(() => contacts.id, { onDelete: 'cascade' }),
    channel: channelEnum('channel').notNull(),
    externalId: text('external_id').notNull(),
    meta: jsonb('meta').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('contact_identities_channel_external_uidx').on(
      t.workspaceId,
      t.channel,
      t.externalId,
    ),
    index('contact_identities_contact_idx').on(t.contactId),
  ],
);

export const threads = pgTable(
  'threads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    channel: channelEnum('channel').notNull(),
    externalThreadId: text('external_thread_id'),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    subject: text('subject'),
    snippet: text('snippet'),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }),
    status: threadStatusEnum('status').notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('threads_workspace_idx').on(t.workspaceId),
    index('threads_workspace_channel_idx').on(t.workspaceId, t.channel),
    index('threads_contact_idx').on(t.contactId),
  ],
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    threadId: uuid('thread_id')
      .notNull()
      .references(() => threads.id, { onDelete: 'cascade' }),
    direction: messageDirectionEnum('direction').notNull(),
    senderContactId: uuid('sender_contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    authorAgentId: uuid('author_agent_id').references(() => agents.id, { onDelete: 'set null' }),
    bodyText: text('body_text'),
    bodyHtml: text('body_html'),
    raw: jsonb('raw').notNull().default({}),
    isDraft: boolean('is_draft').notNull().default(false),
    approvalId: uuid('approval_id').references(() => approvals.id, { onDelete: 'set null' }),
    externalMessageId: text('external_message_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('messages_workspace_idx').on(t.workspaceId),
    index('messages_thread_idx').on(t.threadId),
    index('messages_thread_created_idx').on(t.threadId, t.createdAt),
  ],
);

export const inboxTriage = pgTable(
  'inbox_triage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    category: inboxCategoryEnum('category').notNull(),
    summary: text('summary'),
    suggestedAction: text('suggested_action'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('inbox_triage_message_uidx').on(t.messageId),
    index('inbox_triage_workspace_idx').on(t.workspaceId),
  ],
);

// ---------------------------------------------------------------------------
// 6. Memory
// ---------------------------------------------------------------------------

export const memoryItems = pgTable(
  'memory_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    scope: memoryScopeEnum('scope').notNull().default('owner'),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'cascade' }),
    kind: memoryKindEnum('kind').notNull().default('fact'),
    content: text('content').notNull(),
    source: text('source'),
    confidence: numeric('confidence', { precision: 4, scale: 3 }).notNull().default('1.000'),
    status: memoryStatusEnum('status').notNull().default('proposed'),
    embedding: vector('embedding'),
    createdBy: uuid('created_by'),
    confirmedBy: uuid('confirmed_by'),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('memory_items_workspace_idx').on(t.workspaceId),
    index('memory_items_workspace_scope_idx').on(t.workspaceId, t.scope),
    index('memory_items_project_idx').on(t.projectId),
  ],
);

// ---------------------------------------------------------------------------
// 7. Calendar
// ---------------------------------------------------------------------------

export const calendarAccounts = pgTable(
  'calendar_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    encryptedRefreshToken: text('encrypted_refresh_token').notNull(),
    nonce: text('nonce').notNull(),
    status: integrationStatusEnum('status').notNull().default('connected'),
    createdBy: uuid('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('calendar_accounts_workspace_email_uidx').on(t.workspaceId, t.email),
    index('calendar_accounts_workspace_idx').on(t.workspaceId),
  ],
);

export const calendarEventsCache = pgTable(
  'calendar_events_cache',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => calendarAccounts.id, { onDelete: 'cascade' }),
    externalId: text('external_id').notNull(),
    title: text('title'),
    description: text('description'),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    attendees: jsonb('attendees').notNull().default([]),
    location: text('location'),
    raw: jsonb('raw').notNull().default({}),
    syncedAt: timestamp('synced_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('calendar_events_cache_account_external_uidx').on(t.accountId, t.externalId),
    index('calendar_events_cache_workspace_starts_idx').on(t.workspaceId, t.startsAt),
  ],
);

// ---------------------------------------------------------------------------
// 8. Automations
// ---------------------------------------------------------------------------

export const automations = pgTable(
  'automations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    triggerType: automationTriggerEnum('trigger_type').notNull(),
    triggerConfig: jsonb('trigger_config').notNull().default({}),
    agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'set null' }),
    instruction: text('instruction').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    lastRunAt: timestamp('last_run_at', { withTimezone: true }),
    createdBy: uuid('created_by').notNull(),
    ...timestamps,
  },
  (t) => [index('automations_workspace_idx').on(t.workspaceId)],
);

export const automationRuns = pgTable(
  'automation_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    automationId: uuid('automation_id')
      .notNull()
      .references(() => automations.id, { onDelete: 'cascade' }),
    status: automationRunStatusEnum('status').notNull().default('queued'),
    taskRunId: uuid('task_run_id').references(() => taskRuns.id, { onDelete: 'set null' }),
    error: text('error'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('automation_runs_workspace_idx').on(t.workspaceId),
    index('automation_runs_automation_idx').on(t.automationId),
  ],
);

// ---------------------------------------------------------------------------
// 9. Costs & audit log
// ---------------------------------------------------------------------------

export const costLedger = pgTable(
  'cost_ledger',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    runId: uuid('run_id').references(() => taskRuns.id, { onDelete: 'set null' }),
    agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    tokensIn: integer('tokens_in').notNull().default(0),
    tokensOut: integer('tokens_out').notNull().default(0),
    costUsd: numeric('cost_usd', { precision: 12, scale: 6 }).notNull().default('0'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('cost_ledger_workspace_idx').on(t.workspaceId),
    index('cost_ledger_workspace_occurred_idx').on(t.workspaceId, t.occurredAt),
    index('cost_ledger_run_idx').on(t.runId),
  ],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    actorType: auditActorTypeEnum('actor_type').notNull(),
    actorId: uuid('actor_id'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: uuid('entity_id'),
    payload: jsonb('payload').notNull().default({}),
    ip: text('ip'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('audit_log_workspace_created_idx').on(t.workspaceId, t.createdAt),
    index('audit_log_entity_idx').on(t.entityType, t.entityId),
    index('audit_log_actor_idx').on(t.actorType, t.actorId),
  ],
);

// ---------------------------------------------------------------------------
// 10. Repos & integrations
// ---------------------------------------------------------------------------

export const repos = pgTable(
  'repos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    githubInstallationId: text('github_installation_id'),
    fullName: text('full_name').notNull(), // owner/repo
    defaultBranch: text('default_branch').notNull().default('main'),
    cloneUrl: text('clone_url'),
    settings: jsonb('settings').notNull().default({}),
    createdBy: uuid('created_by').notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('repos_workspace_full_name_uidx').on(t.workspaceId, t.fullName),
    index('repos_workspace_idx').on(t.workspaceId),
  ],
);

export const integrations = pgTable(
  'integrations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    kind: integrationKindEnum('kind').notNull(),
    status: integrationStatusEnum('status').notNull().default('disconnected'),
    displayName: text('display_name'),
    encryptedCredentials: text('encrypted_credentials'),
    nonce: text('nonce'),
    meta: jsonb('meta').notNull().default({}),
    createdBy: uuid('created_by').notNull(),
    ...timestamps,
  },
  (t) => [
    index('integrations_workspace_idx').on(t.workspaceId),
    index('integrations_workspace_kind_idx').on(t.workspaceId, t.kind),
  ],
);

// ---------------------------------------------------------------------------
// Inferred types (convenience)
// ---------------------------------------------------------------------------

export type Workspace = typeof workspaces.$inferSelect;
export type NewWorkspace = typeof workspaces.$inferInsert;
export type Profile = typeof profiles.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;
export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;
export type TaskRun = typeof taskRuns.$inferSelect;
export type RunEventRow = typeof runEvents.$inferSelect;
export type Agent = typeof agents.$inferSelect;
export type Approval = typeof approvals.$inferSelect;
export type Contact = typeof contacts.$inferSelect;
export type Thread = typeof threads.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type MemoryItem = typeof memoryItems.$inferSelect;
export type Automation = typeof automations.$inferSelect;
export type CostLedgerEntry = typeof costLedger.$inferSelect;
export type AuditLogEntry = typeof auditLog.$inferSelect;
export type Repo = typeof repos.$inferSelect;
export type Integration = typeof integrations.$inferSelect;
