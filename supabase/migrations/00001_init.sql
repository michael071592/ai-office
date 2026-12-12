-- Atrium phase 0 — initial schema
-- Applies to a clean Supabase Postgres database.
-- Source of truth for applying to Supabase. The Drizzle schema in
-- packages/shared/src/db/schema.ts mirrors this for TypeScript types.

begin;

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type workspace_role as enum ('owner', 'admin', 'member');
exception when duplicate_object then null; end $$;

do $$ begin
  create type project_status as enum ('active', 'paused', 'done', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type project_link_kind as enum ('repo', 'doc', 'chat', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type task_status as enum ('inbox', 'planned', 'in_progress', 'waiting', 'done', 'canceled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type task_priority as enum ('low', 'medium', 'high', 'urgent');
exception when duplicate_object then null; end $$;

do $$ begin
  create type assignee_type as enum ('user', 'agent');
exception when duplicate_object then null; end $$;

do $$ begin
  create type run_status as enum ('queued', 'running', 'waiting_approval', 'succeeded', 'failed', 'canceled', 'stopped');
exception when duplicate_object then null; end $$;

do $$ begin
  create type run_event_type as enum ('status', 'thought', 'tool_call', 'tool_result', 'file_change', 'message', 'cost', 'artifact', 'error');
exception when duplicate_object then null; end $$;

do $$ begin
  create type agent_engine as enum ('claude_code', 'codex', 'opencode', 'llm');
exception when duplicate_object then null; end $$;

do $$ begin
  create type autonomy_level as enum ('L0', 'L1', 'L2', 'L3');
exception when duplicate_object then null; end $$;

do $$ begin
  create type agent_status as enum ('active', 'paused');
exception when duplicate_object then null; end $$;

do $$ begin
  create type transfer_trigger as enum ('on_success', 'on_review', 'manual');
exception when duplicate_object then null; end $$;

do $$ begin
  create type approval_action_type as enum ('send_message', 'merge_pr', 'deploy', 'delete', 'spend', 'calendar_change', 'external', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type approval_status as enum ('pending', 'approved', 'rejected', 'edited');
exception when duplicate_object then null; end $$;

do $$ begin
  create type channel as enum ('telegram', 'whatsapp', 'email');
exception when duplicate_object then null; end $$;

do $$ begin
  create type message_direction as enum ('in', 'out');
exception when duplicate_object then null; end $$;

do $$ begin
  create type inbox_category as enum ('urgent', 'important', 'later', 'spam');
exception when duplicate_object then null; end $$;

do $$ begin
  create type thread_status as enum ('open', 'pending', 'closed', 'spam');
exception when duplicate_object then null; end $$;

do $$ begin
  create type memory_scope as enum ('owner', 'project', 'agent');
exception when duplicate_object then null; end $$;

do $$ begin
  create type memory_kind as enum ('fact', 'preference', 'episode', 'rule');
exception when duplicate_object then null; end $$;

do $$ begin
  create type memory_status as enum ('proposed', 'confirmed', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type automation_trigger_type as enum ('cron', 'event', 'webhook');
exception when duplicate_object then null; end $$;

do $$ begin
  create type automation_run_status as enum ('queued', 'running', 'succeeded', 'failed', 'skipped');
exception when duplicate_object then null; end $$;

do $$ begin
  create type audit_actor_type as enum ('user', 'agent', 'system');
exception when duplicate_object then null; end $$;

do $$ begin
  create type integration_kind as enum ('github', 'telegram_bot', 'telegram_mtproto', 'whatsapp', 'gmail', 'google_calendar');
exception when duplicate_object then null; end $$;

do $$ begin
  create type integration_status as enum ('disconnected', 'connected', 'error');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Helper: updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Identity & workspace
-- ---------------------------------------------------------------------------

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger workspaces_set_updated_at
before update on public.workspaces
for each row execute function public.set_updated_at();

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  locale text not null default 'ru',
  theme text not null default 'dark',
  timezone text not null default 'UTC',
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Auto-create profile on signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, locale, theme)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'locale', 'ru'),
    coalesce(new.raw_user_meta_data ->> 'theme', 'dark')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role workspace_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index if not exists workspace_members_user_id_idx on public.workspace_members(user_id);

-- ---------------------------------------------------------------------------
-- Membership helpers (SECURITY DEFINER to avoid RLS recursion)
-- ---------------------------------------------------------------------------

create or replace function public.is_workspace_member(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = ws_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_workspace_owner(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = ws_id
      and m.user_id = auth.uid()
      and m.role = 'owner'
  ) or exists (
    select 1
    from public.workspaces w
    where w.id = ws_id
      and w.owner_id = auth.uid()
  );
$$;

create or replace function public.has_workspace_role(ws_id uuid, roles workspace_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = ws_id
      and m.user_id = auth.uid()
      and m.role = any(roles)
  );
$$;

create table if not exists public.user_secrets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  encrypted_value text not null,
  nonce text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, owner_user_id, name)
);

create index if not exists user_secrets_workspace_idx on public.user_secrets(workspace_id);

create trigger user_secrets_set_updated_at
before update on public.user_secrets
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Projects & tasks
-- ---------------------------------------------------------------------------

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  description text,
  goal text,
  rules text,
  status project_status not null default 'active',
  color text not null default '#6d8cff',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_workspace_idx on public.projects(workspace_id);
create index if not exists projects_workspace_status_idx on public.projects(workspace_id, status);

create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create table if not exists public.project_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  url text not null,
  kind project_link_kind not null default 'other',
  created_at timestamptz not null default now()
);

create index if not exists project_links_project_idx on public.project_links(project_id);
create index if not exists project_links_workspace_idx on public.project_links(workspace_id);

-- Agents must exist before tasks/runs reference them.
create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  slug text not null,
  role text not null,
  engine agent_engine not null default 'llm',
  model text not null default 'claude-opus-4-5',
  system_prompt text,
  autonomy_level autonomy_level not null default 'L1',
  daily_budget_usd numeric(10,2) not null default 5.00,
  tools jsonb not null default '[]'::jsonb,
  project_ids uuid[] not null default '{}'::uuid[],
  memory_read boolean not null default true,
  memory_write boolean not null default false,
  is_template boolean not null default false,
  template_key text,
  status agent_status not null default 'active',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug)
);

create index if not exists agents_workspace_idx on public.agents(workspace_id);

create trigger agents_set_updated_at
before update on public.agents
for each row execute function public.set_updated_at();

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  description text,
  status task_status not null default 'inbox',
  priority task_priority not null default 'medium',
  assignee_type assignee_type not null default 'user',
  assignee_agent_id uuid references public.agents(id) on delete set null,
  due_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_workspace_idx on public.tasks(workspace_id);
create index if not exists tasks_project_idx on public.tasks(project_id);
create index if not exists tasks_workspace_status_idx on public.tasks(workspace_id, status);
create index if not exists tasks_assignee_agent_idx on public.tasks(assignee_agent_id);

create trigger tasks_set_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

create table if not exists public.task_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  agent_id uuid references public.agents(id) on delete set null,
  status run_status not null default 'queued',
  branch text,
  pr_url text,
  preview_url text,
  summary text,
  cost_usd numeric(12,6) not null default 0,
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  steps integer not null default 0,
  started_at timestamptz,
  finished_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists task_runs_workspace_idx on public.task_runs(workspace_id);
create index if not exists task_runs_task_idx on public.task_runs(task_id);
create index if not exists task_runs_agent_idx on public.task_runs(agent_id);
create index if not exists task_runs_status_idx on public.task_runs(workspace_id, status);

create trigger task_runs_set_updated_at
before update on public.task_runs
for each row execute function public.set_updated_at();

create table if not exists public.run_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  run_id uuid not null references public.task_runs(id) on delete cascade,
  seq integer not null,
  type run_event_type not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (run_id, seq)
);

create index if not exists run_events_run_idx on public.run_events(run_id);
create index if not exists run_events_workspace_idx on public.run_events(workspace_id);

-- ---------------------------------------------------------------------------
-- 3. Agent transfers
-- ---------------------------------------------------------------------------

create table if not exists public.agent_transfers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  from_agent_id uuid not null references public.agents(id) on delete cascade,
  to_agent_id uuid not null references public.agents(id) on delete cascade,
  trigger transfer_trigger not null default 'on_success',
  requires_approval boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists agent_transfers_workspace_idx on public.agent_transfers(workspace_id);
create index if not exists agent_transfers_from_idx on public.agent_transfers(from_agent_id);

-- ---------------------------------------------------------------------------
-- 4. Approvals
-- ---------------------------------------------------------------------------

create table if not exists public.approval_rules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  action_type approval_action_type not null,
  match jsonb not null default '{}'::jsonb,
  label text not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists approval_rules_workspace_idx on public.approval_rules(workspace_id);

create trigger approval_rules_set_updated_at
before update on public.approval_rules
for each row execute function public.set_updated_at();

create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  run_id uuid references public.task_runs(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  agent_id uuid references public.agents(id) on delete set null,
  action_type approval_action_type not null,
  title text not null,
  summary text,
  payload jsonb not null default '{}'::jsonb,
  status approval_status not null default 'pending',
  requested_by text not null default 'system',
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  decision_note text,
  rule_id uuid references public.approval_rules(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists approvals_workspace_idx on public.approvals(workspace_id);
create index if not exists approvals_workspace_status_idx on public.approvals(workspace_id, status);
create index if not exists approvals_run_idx on public.approvals(run_id);

create trigger approvals_set_updated_at
before update on public.approvals
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Contacts & inbox
-- ---------------------------------------------------------------------------

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  display_name text not null,
  primary_email text,
  primary_phone text,
  telegram_username text,
  notes text,
  avatar_url text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists contacts_workspace_idx on public.contacts(workspace_id);
create index if not exists contacts_workspace_email_idx on public.contacts(workspace_id, primary_email);

create trigger contacts_set_updated_at
before update on public.contacts
for each row execute function public.set_updated_at();

create table if not exists public.contact_identities (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  channel channel not null,
  external_id text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (workspace_id, channel, external_id)
);

create index if not exists contact_identities_contact_idx on public.contact_identities(contact_id);

create table if not exists public.threads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  channel channel not null,
  external_thread_id text,
  contact_id uuid references public.contacts(id) on delete set null,
  subject text,
  snippet text,
  last_message_at timestamptz,
  status thread_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists threads_workspace_idx on public.threads(workspace_id);
create index if not exists threads_workspace_channel_idx on public.threads(workspace_id, channel);
create index if not exists threads_contact_idx on public.threads(contact_id);

create trigger threads_set_updated_at
before update on public.threads
for each row execute function public.set_updated_at();

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  thread_id uuid not null references public.threads(id) on delete cascade,
  direction message_direction not null,
  sender_contact_id uuid references public.contacts(id) on delete set null,
  author_agent_id uuid references public.agents(id) on delete set null,
  body_text text,
  body_html text,
  raw jsonb not null default '{}'::jsonb,
  is_draft boolean not null default false,
  approval_id uuid references public.approvals(id) on delete set null,
  external_message_id text,
  created_at timestamptz not null default now()
);

create index if not exists messages_workspace_idx on public.messages(workspace_id);
create index if not exists messages_thread_idx on public.messages(thread_id);
create index if not exists messages_thread_created_idx on public.messages(thread_id, created_at);

create table if not exists public.inbox_triage (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  category inbox_category not null,
  summary text,
  suggested_action text,
  created_at timestamptz not null default now(),
  unique (message_id)
);

create index if not exists inbox_triage_workspace_idx on public.inbox_triage(workspace_id);

-- project_people (after contacts)
create table if not exists public.project_people (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete set null,
  name text not null,
  role text,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists project_people_project_idx on public.project_people(project_id);
create index if not exists project_people_workspace_idx on public.project_people(workspace_id);

-- ---------------------------------------------------------------------------
-- 6. Memory
-- ---------------------------------------------------------------------------

create table if not exists public.memory_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  scope memory_scope not null default 'owner',
  project_id uuid references public.projects(id) on delete cascade,
  agent_id uuid references public.agents(id) on delete cascade,
  kind memory_kind not null default 'fact',
  content text not null,
  source text,
  confidence numeric(4,3) not null default 1.000,
  status memory_status not null default 'proposed',
  embedding vector(1536),
  created_by uuid references auth.users(id) on delete set null,
  confirmed_by uuid references auth.users(id) on delete set null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists memory_items_workspace_idx on public.memory_items(workspace_id);
create index if not exists memory_items_workspace_scope_idx on public.memory_items(workspace_id, scope);
create index if not exists memory_items_project_idx on public.memory_items(project_id);
-- Full-text search index (russian + english via simple)
create index if not exists memory_items_content_fts_idx
  on public.memory_items using gin (to_tsvector('simple', coalesce(content, '')));

create trigger memory_items_set_updated_at
before update on public.memory_items
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Calendar
-- ---------------------------------------------------------------------------

create table if not exists public.calendar_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null,
  encrypted_refresh_token text not null,
  nonce text not null,
  status integration_status not null default 'connected',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, email)
);

create index if not exists calendar_accounts_workspace_idx on public.calendar_accounts(workspace_id);

create trigger calendar_accounts_set_updated_at
before update on public.calendar_accounts
for each row execute function public.set_updated_at();

create table if not exists public.calendar_events_cache (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  account_id uuid not null references public.calendar_accounts(id) on delete cascade,
  external_id text not null,
  title text,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  attendees jsonb not null default '[]'::jsonb,
  location text,
  raw jsonb not null default '{}'::jsonb,
  synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (account_id, external_id)
);

create index if not exists calendar_events_cache_workspace_starts_idx
  on public.calendar_events_cache(workspace_id, starts_at);

-- ---------------------------------------------------------------------------
-- 8. Automations
-- ---------------------------------------------------------------------------

create table if not exists public.automations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  description text,
  trigger_type automation_trigger_type not null,
  trigger_config jsonb not null default '{}'::jsonb,
  agent_id uuid references public.agents(id) on delete set null,
  instruction text not null,
  enabled boolean not null default true,
  last_run_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists automations_workspace_idx on public.automations(workspace_id);

create trigger automations_set_updated_at
before update on public.automations
for each row execute function public.set_updated_at();

create table if not exists public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  automation_id uuid not null references public.automations(id) on delete cascade,
  status automation_run_status not null default 'queued',
  task_run_id uuid references public.task_runs(id) on delete set null,
  error text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists automation_runs_workspace_idx on public.automation_runs(workspace_id);
create index if not exists automation_runs_automation_idx on public.automation_runs(automation_id);

-- ---------------------------------------------------------------------------
-- 9. Costs & audit log
-- ---------------------------------------------------------------------------

create table if not exists public.cost_ledger (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  run_id uuid references public.task_runs(id) on delete set null,
  agent_id uuid references public.agents(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  provider text not null,
  model text not null,
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  cost_usd numeric(12,6) not null default 0,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists cost_ledger_workspace_idx on public.cost_ledger(workspace_id);
create index if not exists cost_ledger_workspace_occurred_idx on public.cost_ledger(workspace_id, occurred_at);
create index if not exists cost_ledger_run_idx on public.cost_ledger(run_id);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_type audit_actor_type not null,
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  payload jsonb not null default '{}'::jsonb,
  ip text,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_workspace_created_idx on public.audit_log(workspace_id, created_at desc);
create index if not exists audit_log_entity_idx on public.audit_log(entity_type, entity_id);
create index if not exists audit_log_actor_idx on public.audit_log(actor_type, actor_id);

-- ---------------------------------------------------------------------------
-- 10. Repos & integrations
-- ---------------------------------------------------------------------------

create table if not exists public.repos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  github_installation_id text,
  full_name text not null,
  default_branch text not null default 'main',
  clone_url text,
  settings jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, full_name)
);

create index if not exists repos_workspace_idx on public.repos(workspace_id);

create trigger repos_set_updated_at
before update on public.repos
for each row execute function public.set_updated_at();

create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  kind integration_kind not null,
  status integration_status not null default 'disconnected',
  display_name text,
  encrypted_credentials text,
  nonce text,
  meta jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists integrations_workspace_idx on public.integrations(workspace_id);
create index if not exists integrations_workspace_kind_idx on public.integrations(workspace_id, kind);

create trigger integrations_set_updated_at
before update on public.integrations
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: enable on every table
-- ---------------------------------------------------------------------------

alter table public.workspaces enable row level security;
alter table public.profiles enable row level security;
alter table public.workspace_members enable row level security;
alter table public.user_secrets enable row level security;
alter table public.projects enable row level security;
alter table public.project_links enable row level security;
alter table public.project_people enable row level security;
alter table public.agents enable row level security;
alter table public.tasks enable row level security;
alter table public.task_runs enable row level security;
alter table public.run_events enable row level security;
alter table public.agent_transfers enable row level security;
alter table public.approval_rules enable row level security;
alter table public.approvals enable row level security;
alter table public.contacts enable row level security;
alter table public.contact_identities enable row level security;
alter table public.threads enable row level security;
alter table public.messages enable row level security;
alter table public.inbox_triage enable row level security;
alter table public.memory_items enable row level security;
alter table public.calendar_accounts enable row level security;
alter table public.calendar_events_cache enable row level security;
alter table public.automations enable row level security;
alter table public.automation_runs enable row level security;
alter table public.cost_ledger enable row level security;
alter table public.audit_log enable row level security;
alter table public.repos enable row level security;
alter table public.integrations enable row level security;

-- ---------------------------------------------------------------------------
-- RLS policies: profiles (user-global)
-- ---------------------------------------------------------------------------

create policy "profiles_select_own"
  on public.profiles for select
  using (id = auth.uid());

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (id = auth.uid());

create policy "profiles_update_own"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- no delete policy: profiles are removed via auth.users cascade

-- ---------------------------------------------------------------------------
-- RLS policies: workspaces
-- ---------------------------------------------------------------------------

create policy "workspaces_select_member"
  on public.workspaces for select
  using (public.is_workspace_member(id) or owner_id = auth.uid());

create policy "workspaces_insert_owner"
  on public.workspaces for insert
  with check (owner_id = auth.uid());

create policy "workspaces_update_owner"
  on public.workspaces for update
  using (public.is_workspace_owner(id))
  with check (public.is_workspace_owner(id));

create policy "workspaces_delete_owner"
  on public.workspaces for delete
  using (public.is_workspace_owner(id));

-- ---------------------------------------------------------------------------
-- RLS policies: workspace_members
-- ---------------------------------------------------------------------------

create policy "workspace_members_select_member"
  on public.workspace_members for select
  using (public.is_workspace_member(workspace_id) or public.is_workspace_owner(workspace_id));

create policy "workspace_members_insert_owner"
  on public.workspace_members for insert
  with check (
    public.is_workspace_owner(workspace_id)
    or (
      -- bootstrap: owner adding themselves as owner
      user_id = auth.uid()
      and exists (
        select 1 from public.workspaces w
        where w.id = workspace_id and w.owner_id = auth.uid()
      )
    )
  );

create policy "workspace_members_update_owner"
  on public.workspace_members for update
  using (public.is_workspace_owner(workspace_id))
  with check (public.is_workspace_owner(workspace_id));

create policy "workspace_members_delete_owner"
  on public.workspace_members for delete
  using (public.is_workspace_owner(workspace_id));

-- ---------------------------------------------------------------------------
-- RLS policies: user_secrets (owner only, per-user)
-- ---------------------------------------------------------------------------

create policy "user_secrets_select_own"
  on public.user_secrets for select
  using (public.is_workspace_member(workspace_id) and owner_user_id = auth.uid());

create policy "user_secrets_insert_own"
  on public.user_secrets for insert
  with check (public.is_workspace_member(workspace_id) and owner_user_id = auth.uid());

create policy "user_secrets_update_own"
  on public.user_secrets for update
  using (public.is_workspace_member(workspace_id) and owner_user_id = auth.uid())
  with check (public.is_workspace_member(workspace_id) and owner_user_id = auth.uid());

create policy "user_secrets_delete_own"
  on public.user_secrets for delete
  using (public.is_workspace_member(workspace_id) and owner_user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- RLS policies: standard workspace-scoped tables (member CRUD)
-- ---------------------------------------------------------------------------


-- projects
create policy "projects_select_member"
  on public.projects for select
  using (public.is_workspace_member(workspace_id));

create policy "projects_insert_member"
  on public.projects for insert
  with check (public.is_workspace_member(workspace_id));

create policy "projects_update_member"
  on public.projects for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "projects_delete_member"
  on public.projects for delete
  using (public.is_workspace_member(workspace_id));


-- project_links
create policy "project_links_select_member"
  on public.project_links for select
  using (public.is_workspace_member(workspace_id));

create policy "project_links_insert_member"
  on public.project_links for insert
  with check (public.is_workspace_member(workspace_id));

create policy "project_links_update_member"
  on public.project_links for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "project_links_delete_member"
  on public.project_links for delete
  using (public.is_workspace_member(workspace_id));


-- project_people
create policy "project_people_select_member"
  on public.project_people for select
  using (public.is_workspace_member(workspace_id));

create policy "project_people_insert_member"
  on public.project_people for insert
  with check (public.is_workspace_member(workspace_id));

create policy "project_people_update_member"
  on public.project_people for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "project_people_delete_member"
  on public.project_people for delete
  using (public.is_workspace_member(workspace_id));


-- agents
create policy "agents_select_member"
  on public.agents for select
  using (public.is_workspace_member(workspace_id));

create policy "agents_insert_member"
  on public.agents for insert
  with check (public.is_workspace_member(workspace_id));

create policy "agents_update_member"
  on public.agents for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "agents_delete_member"
  on public.agents for delete
  using (public.is_workspace_member(workspace_id));


-- tasks
create policy "tasks_select_member"
  on public.tasks for select
  using (public.is_workspace_member(workspace_id));

create policy "tasks_insert_member"
  on public.tasks for insert
  with check (public.is_workspace_member(workspace_id));

create policy "tasks_update_member"
  on public.tasks for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "tasks_delete_member"
  on public.tasks for delete
  using (public.is_workspace_member(workspace_id));


-- task_runs
create policy "task_runs_select_member"
  on public.task_runs for select
  using (public.is_workspace_member(workspace_id));

create policy "task_runs_insert_member"
  on public.task_runs for insert
  with check (public.is_workspace_member(workspace_id));

create policy "task_runs_update_member"
  on public.task_runs for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "task_runs_delete_member"
  on public.task_runs for delete
  using (public.is_workspace_member(workspace_id));


-- run_events
create policy "run_events_select_member"
  on public.run_events for select
  using (public.is_workspace_member(workspace_id));

create policy "run_events_insert_member"
  on public.run_events for insert
  with check (public.is_workspace_member(workspace_id));

create policy "run_events_update_member"
  on public.run_events for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "run_events_delete_member"
  on public.run_events for delete
  using (public.is_workspace_member(workspace_id));


-- agent_transfers
create policy "agent_transfers_select_member"
  on public.agent_transfers for select
  using (public.is_workspace_member(workspace_id));

create policy "agent_transfers_insert_member"
  on public.agent_transfers for insert
  with check (public.is_workspace_member(workspace_id));

create policy "agent_transfers_update_member"
  on public.agent_transfers for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "agent_transfers_delete_member"
  on public.agent_transfers for delete
  using (public.is_workspace_member(workspace_id));


-- approval_rules
create policy "approval_rules_select_member"
  on public.approval_rules for select
  using (public.is_workspace_member(workspace_id));

create policy "approval_rules_insert_member"
  on public.approval_rules for insert
  with check (public.is_workspace_member(workspace_id));

create policy "approval_rules_update_member"
  on public.approval_rules for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "approval_rules_delete_member"
  on public.approval_rules for delete
  using (public.is_workspace_member(workspace_id));


-- approvals
create policy "approvals_select_member"
  on public.approvals for select
  using (public.is_workspace_member(workspace_id));

create policy "approvals_insert_member"
  on public.approvals for insert
  with check (public.is_workspace_member(workspace_id));

create policy "approvals_update_member"
  on public.approvals for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "approvals_delete_member"
  on public.approvals for delete
  using (public.is_workspace_member(workspace_id));


-- contacts
create policy "contacts_select_member"
  on public.contacts for select
  using (public.is_workspace_member(workspace_id));

create policy "contacts_insert_member"
  on public.contacts for insert
  with check (public.is_workspace_member(workspace_id));

create policy "contacts_update_member"
  on public.contacts for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "contacts_delete_member"
  on public.contacts for delete
  using (public.is_workspace_member(workspace_id));


-- contact_identities
create policy "contact_identities_select_member"
  on public.contact_identities for select
  using (public.is_workspace_member(workspace_id));

create policy "contact_identities_insert_member"
  on public.contact_identities for insert
  with check (public.is_workspace_member(workspace_id));

create policy "contact_identities_update_member"
  on public.contact_identities for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "contact_identities_delete_member"
  on public.contact_identities for delete
  using (public.is_workspace_member(workspace_id));


-- threads
create policy "threads_select_member"
  on public.threads for select
  using (public.is_workspace_member(workspace_id));

create policy "threads_insert_member"
  on public.threads for insert
  with check (public.is_workspace_member(workspace_id));

create policy "threads_update_member"
  on public.threads for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "threads_delete_member"
  on public.threads for delete
  using (public.is_workspace_member(workspace_id));


-- messages
create policy "messages_select_member"
  on public.messages for select
  using (public.is_workspace_member(workspace_id));

create policy "messages_insert_member"
  on public.messages for insert
  with check (public.is_workspace_member(workspace_id));

create policy "messages_update_member"
  on public.messages for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "messages_delete_member"
  on public.messages for delete
  using (public.is_workspace_member(workspace_id));


-- inbox_triage
create policy "inbox_triage_select_member"
  on public.inbox_triage for select
  using (public.is_workspace_member(workspace_id));

create policy "inbox_triage_insert_member"
  on public.inbox_triage for insert
  with check (public.is_workspace_member(workspace_id));

create policy "inbox_triage_update_member"
  on public.inbox_triage for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "inbox_triage_delete_member"
  on public.inbox_triage for delete
  using (public.is_workspace_member(workspace_id));


-- memory_items
create policy "memory_items_select_member"
  on public.memory_items for select
  using (public.is_workspace_member(workspace_id));

create policy "memory_items_insert_member"
  on public.memory_items for insert
  with check (public.is_workspace_member(workspace_id));

create policy "memory_items_update_member"
  on public.memory_items for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "memory_items_delete_member"
  on public.memory_items for delete
  using (public.is_workspace_member(workspace_id));


-- calendar_accounts
create policy "calendar_accounts_select_member"
  on public.calendar_accounts for select
  using (public.is_workspace_member(workspace_id));

create policy "calendar_accounts_insert_member"
  on public.calendar_accounts for insert
  with check (public.is_workspace_member(workspace_id));

create policy "calendar_accounts_update_member"
  on public.calendar_accounts for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "calendar_accounts_delete_member"
  on public.calendar_accounts for delete
  using (public.is_workspace_member(workspace_id));


-- calendar_events_cache
create policy "calendar_events_cache_select_member"
  on public.calendar_events_cache for select
  using (public.is_workspace_member(workspace_id));

create policy "calendar_events_cache_insert_member"
  on public.calendar_events_cache for insert
  with check (public.is_workspace_member(workspace_id));

create policy "calendar_events_cache_update_member"
  on public.calendar_events_cache for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "calendar_events_cache_delete_member"
  on public.calendar_events_cache for delete
  using (public.is_workspace_member(workspace_id));


-- automations
create policy "automations_select_member"
  on public.automations for select
  using (public.is_workspace_member(workspace_id));

create policy "automations_insert_member"
  on public.automations for insert
  with check (public.is_workspace_member(workspace_id));

create policy "automations_update_member"
  on public.automations for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "automations_delete_member"
  on public.automations for delete
  using (public.is_workspace_member(workspace_id));


-- automation_runs
create policy "automation_runs_select_member"
  on public.automation_runs for select
  using (public.is_workspace_member(workspace_id));

create policy "automation_runs_insert_member"
  on public.automation_runs for insert
  with check (public.is_workspace_member(workspace_id));

create policy "automation_runs_update_member"
  on public.automation_runs for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "automation_runs_delete_member"
  on public.automation_runs for delete
  using (public.is_workspace_member(workspace_id));


-- cost_ledger
create policy "cost_ledger_select_member"
  on public.cost_ledger for select
  using (public.is_workspace_member(workspace_id));

create policy "cost_ledger_insert_member"
  on public.cost_ledger for insert
  with check (public.is_workspace_member(workspace_id));

create policy "cost_ledger_update_member"
  on public.cost_ledger for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "cost_ledger_delete_member"
  on public.cost_ledger for delete
  using (public.is_workspace_member(workspace_id));


-- repos
create policy "repos_select_member"
  on public.repos for select
  using (public.is_workspace_member(workspace_id));

create policy "repos_insert_member"
  on public.repos for insert
  with check (public.is_workspace_member(workspace_id));

create policy "repos_update_member"
  on public.repos for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "repos_delete_member"
  on public.repos for delete
  using (public.is_workspace_member(workspace_id));


-- integrations
create policy "integrations_select_member"
  on public.integrations for select
  using (public.is_workspace_member(workspace_id));

create policy "integrations_insert_member"
  on public.integrations for insert
  with check (public.is_workspace_member(workspace_id));

create policy "integrations_update_member"
  on public.integrations for update
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "integrations_delete_member"
  on public.integrations for delete
  using (public.is_workspace_member(workspace_id));

-- ---------------------------------------------------------------------------
-- RLS policies: audit_log (append-only)
-- ---------------------------------------------------------------------------

create policy "audit_log_select_member"
  on public.audit_log for select
  using (public.is_workspace_member(workspace_id));

create policy "audit_log_insert_member"
  on public.audit_log for insert
  with check (public.is_workspace_member(workspace_id));

-- No update/delete policies: RLS denies by default.

-- Extra guard: block updates/deletes even for roles that might bypass RLS in dev.
create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_log is append-only';
end;
$$;

create trigger audit_log_no_update
before update on public.audit_log
for each row execute function public.prevent_audit_log_mutation();

create trigger audit_log_no_delete
before delete on public.audit_log
for each row execute function public.prevent_audit_log_mutation();

-- ---------------------------------------------------------------------------
-- Grants (Supabase roles)
-- ---------------------------------------------------------------------------

-- Supabase uses anon/authenticated roles. Grant usage on schema and tables.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated;

-- Revoke mutation on audit_log from authenticated (RLS + trigger are primary guards).
revoke update, delete on public.audit_log from authenticated;
revoke update, delete on public.audit_log from anon;

-- ---------------------------------------------------------------------------
-- Convenience: bootstrap function (creates workspace + owner membership)
-- ---------------------------------------------------------------------------
-- This is callable from the app after signup. It runs as the authenticated user
-- and creates both rows atomically.

create or replace function public.bootstrap_workspace(p_name text, p_slug text)
returns public.workspaces
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_workspace public.workspaces;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.workspaces (name, slug, owner_id)
  values (p_name, p_slug, v_user)
  returning * into v_workspace;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace.id, v_user, 'owner');

  insert into public.audit_log (workspace_id, actor_type, actor_id, action, entity_type, entity_id, payload)
  values (
    v_workspace.id,
    'user',
    v_user,
    'workspace.created',
    'workspace',
    v_workspace.id,
    jsonb_build_object('name', p_name, 'slug', p_slug)
  );

  return v_workspace;
end;
$$;

grant execute on function public.bootstrap_workspace(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Convenience: record audit event
-- ---------------------------------------------------------------------------

create or replace function public.record_audit_event(
  p_workspace_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid default null,
  p_payload jsonb default '{}'::jsonb
)
returns public.audit_log
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_row public.audit_log;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Not a workspace member';
  end if;

  insert into public.audit_log (workspace_id, actor_type, actor_id, action, entity_type, entity_id, payload)
  values (p_workspace_id, 'user', v_user, p_action, p_entity_type, p_entity_id, coalesce(p_payload, '{}'::jsonb))
  returning * into v_row;

  return v_row;
end;
$$;

grant execute on function public.record_audit_event(uuid, text, text, uuid, jsonb) to authenticated;

commit;
