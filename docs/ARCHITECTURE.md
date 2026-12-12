# Atrium — архитектура

> Версия: фаза 0. Описывает целевую архитектуру и то, что уже заложено в фундамент.

## 1. Обзор системы

Atrium — monorepo из веб-приложения, фонового воркера и общих пакетов. Данные и авторизация —
в Supabase (Postgres). Агентные запуски выполняются в изолированных Docker-контейнерах (фаза 1+).

```
┌─────────────────────────────────────────────────────────────────────┐
│                           Браузер / PWA                             │
│  Next.js (App Router)  ·  Supabase Auth (JWT)  ·  Realtime          │
└──────────────┬──────────────────────────────┬───────────────────────┘
               │ HTTPS                        │ WebSocket (Realtime)
               ▼                              ▼
┌──────────────────────────┐      ┌───────────────────────────────────┐
│   Supabase               │      │   apps/worker (Node.js)           │
│   - Postgres + RLS       │◄────►│   - pg-boss (очередь)             │
│   - Auth + MFA (TOTP)    │      │   - оркестратор запусков          │
│   - Storage              │      │   - адаптеры агентов              │
│   - Realtime             │      │   - коннекторы (TG/Gmail/...)     │
│   - pgvector             │      │   - планировщик автоматизаций     │
└──────────────────────────┘      └──────────────┬────────────────────┘
                                                 │ dockerode
                                                 ▼
                                  ┌───────────────────────────────────┐
                                  │  Docker-контейнер запуска         │
                                  │  - git clone + ветка              │
                                  │  - агент (Claude/Codex/OpenCode)  │
                                  │  - лимиты (время/деньги/шаги)     │
                                  │  - стрим RunEvent                 │
                                  └───────────────────────────────────┘
```

## 2. Monorepo

Инструменты: **pnpm workspaces + Turborepo**.

| Пакет | Назначение |
|---|---|
| `apps/web` | Next.js App Router, TypeScript, Tailwind, PWA. Интерфейс. |
| `apps/worker` | Node.js: pg-boss, оркестратор, исполнители, коннекторы, cron. |
| `packages/shared` | Типы, Drizzle-схема, zod-схемы, enum-ы, контракт адаптера агентов. |
| `packages/ui` | Переиспользуемые UI-компоненты (кнопки, бейджи, пустые состояния). |
| `packages/mcp` | MCP-сервер Atrium на `@modelcontextprotocol/sdk` (память/задачи/проекты). |

Зависимости направлены внутрь: `apps/*` → `packages/*`, `packages/*` не зависят от `apps/*`.

## 3. Модель данных (целевое, вся схема)

Схема — источник истины в `packages/shared/src/db/schema.ts` (Drizzle). SQL-миграции — в
`supabase/migrations/`. Ниже — логическая модель.

### 3.1. Идентичность и рабочее пространство

- **workspaces** — рабочее пространство (SaaS-единица). `id, name, slug, owner_id, created_at`.
- **workspace_members** — участники. `workspace_id, user_id, role (owner|admin|member), created_at`.
- **profiles** — профиль пользователя (зеркало auth.users). `id (=auth.uid), display_name, avatar_url, locale, theme, timezone`.
- **user_secrets** — зашифрованные секреты (API-ключи провайдеров и т.п.). `workspace_id, owner_user_id, name, encrypted_value, nonce, created_at`. Значение шифруется AES-256-GCM, ключ — из `ENCRYPTION_KEY`.

Во всех таблицах ниже: `workspace_id uuid NOT NULL REFERENCES workspaces(id)` + RLS.

### 3.2. Проекты и задачи (Фаза 0)

- **projects** — `id, workspace_id, name, goal, rules, status (active|paused|done|archived), color, created_by, created_at, updated_at`.
- **project_links** — ссылки/ресурсы проекта. `project_id, title, url, kind (repo|doc|chat|other)`.
- **project_people** — люди проекта. `project_id, contact_id?, name, role, note`.
- **tasks** — `id, workspace_id, project_id?, title, description, status (inbox|planned|in_progress|waiting|done|canceled), priority (low|medium|high|urgent), assignee_type (user|agent), assignee_agent_id?, due_at, created_by, position, created_at, updated_at`.
- **task_runs** — запуск агента по задаче. `id, workspace_id, task_id, agent_id, status (queued|running|waiting_approval|succeeded|failed|canceled|stopped), branch, pr_url, preview_url, summary, cost_usd, tokens_in, tokens_out, steps, started_at, finished_at, error`.
- **run_events** — события запуска (стрим). `id, workspace_id, run_id, seq, type, payload(jsonb), created_at`.

### 3.3. Агенты (Фаза 1/4)

- **agents** — `id, workspace_id, name, slug, role, engine (claude_code|codex|opencode|llm), model, system_prompt, autonomy_level (L0|L1|L2|L3), daily_budget_usd, tools(jsonb), project_ids[], memory_read, memory_write, is_template, template_key, status (active|paused), created_at`.
- **agent_transfers** — правила передач. `workspace_id, from_agent_id, to_agent_id, trigger (on_success|on_review|manual), requires_approval`.

### 3.4. Одобрения (Фаза 1)

- **approvals** — `id, workspace_id, run_id?, task_id?, agent_id?, action_type (send_message|merge_pr|deploy|delete|spend|calendar_change|external|other), title, summary, payload(jsonb preview), status (pending|approved|rejected|edited), requested_by, decided_by, decided_at, decision_note, rule_id?, created_at`.
- **approval_rules** — «одобрять такое всегда». `workspace_id, action_type, match(jsonb), created_by, active`.

### 3.5. Inbox и контакты (Фаза 3)

- **contacts** — `id, workspace_id, display_name, primary_email, primary_phone, telegram_username, notes, avatar_url`.
- **contact_identities** — привязки канала. `contact_id, channel (telegram|whatsapp|email), external_id, meta(jsonb)`.
- **threads** — беседа. `workspace_id, channel, external_thread_id, contact_id?, subject, last_message_at, status`.
- **messages** — `workspace_id, thread_id, direction (in|out), sender_contact_id?, author_agent_id?, body_text, body_html, raw(jsonb), is_draft, approval_id?, created_at`.
- **inbox_triage** — результат сортировки. `message_id, category (urgent|important|later|spam), summary, suggested_action`.

### 3.6. Память (Фаза 4)

- **memory_items** — `id, workspace_id, scope (owner|project|agent), project_id?, agent_id?, kind (fact|preference|episode|rule), content, source, confidence, status (proposed|confirmed|rejected), embedding vector(1536), created_at`.
- Полнотекстовый индекс по `content` + векторный индекс по `embedding` (pgvector).

### 3.7. Календарь (Фаза 5)

- **calendar_accounts** — подключённый Google-аккаунт. `workspace_id, email, encrypted_refresh_token, status`.
- **calendar_events_cache** — кэш событий. `workspace_id, account_id, external_id, title, starts_at, ends_at, attendees(jsonb), raw(jsonb)`.

### 3.8. Автоматизации (Фаза 5)

- **automations** — `id, workspace_id, name, trigger_type (cron|event|webhook), trigger_config(jsonb), agent_id, instruction, enabled, last_run_at`.
- **automation_runs** — история срабатываний.

### 3.9. Расходы и журнал (Фаза 0/1)

- **cost_ledger** — `id, workspace_id, run_id?, agent_id?, project_id?, provider, model, tokens_in, tokens_out, cost_usd, occurred_at`.
- **audit_log** — append-only журнал. `id, workspace_id, actor_type (user|agent|system), actor_id, action, entity_type, entity_id, payload(jsonb), ip, created_at`.

### 3.10. Репозитории и интеграции (Фаза 1+)

- **repos** — подключённый GitHub-репозиторий. `workspace_id, github_installation_id, full_name, default_branch, settings(jsonb)`.
- **integrations** — подключённые каналы/сервисы. `workspace_id, kind, status, encrypted_credentials, meta(jsonb)`.

## 4. RLS (Row Level Security)

Каждая таблица с данными имеет `workspace_id` и включённый RLS.

Базовый принцип:
- пользователь видит строку только если он участник workspace (`exists` в `workspace_members` по
  `workspace_id` и `user_id = auth.uid()`).
- `workspaces` виден владельцу/участнику.
- `profiles` — пользователь видит/редактирует только свой профиль.
- `audit_log` — только `INSERT` и `SELECT` для участников workspace; `UPDATE`/`DELETE` запрещены
  политиками (append-only).

Роль `service_role` (воркер) обходит RLS для фоновых операций, но воркер всегда фильтрует по
`workspace_id` явно в коде.

Миграции содержат: включение RLS, политики `select/insert/update/delete` по membership,
и отдельные ограничения для `audit_log`.

## 5. Авторизация

- Supabase Auth (email + пароль) — Фаза 0.
- MFA (TOTP) — Фаза 0: пользователь может включить TOTP в настройках; при входе, если фактор
  включён, требуется проверка кода.
- Passkeys — Фаза 6.
- Сессия — JWT Supabase, хранится в cookie (через `@supabase/ssr`).

Маршруты приложения:
- `/login` — вход.
- `/login/mfa` — проверка TOTP (если требуется).
- `/app/*` — защищённая область (требует сессию; без сессии — редирект на `/login`).

## 6. Контракт адаптера агента (Фаза 1, закладывается сейчас)

Единый интерфейс в `packages/shared`:

```ts
interface AgentAdapter {
  readonly engine: 'claude_code' | 'codex' | 'opencode' | 'llm';
  run(ctx: RunContext, signal: AbortSignal): AsyncIterable<RunEvent>;
}

interface RunContext {
  runId: string;
  workspaceId: string;
  task: { id: string; title: string; description: string | null };
  project: { id: string; name: string; goal: string | null; rules: string | null } | null;
  agent: { id: string; name: string; model: string; systemPrompt: string | null };
  repo?: { fullName: string; defaultBranch: string; cloneUrl: string };
  limits: { maxMinutes: number; maxUsd: number; maxSteps: number };
  secrets: Record<string, string>; // расшифрованные, только нужные агенту
}

type RunEvent =
  | { type: 'status'; status: 'queued' | 'running' | 'waiting_approval' | 'succeeded' | 'failed' | 'canceled' | 'stopped'; message?: string }
  | { type: 'thought'; text: string }
  | { type: 'tool_call'; tool: string; input: unknown; callId: string }
  | { type: 'tool_result'; callId: string; output: unknown; isError?: boolean }
  | { type: 'file_change'; path: string; diff?: string }
  | { type: 'message'; role: 'assistant'; text: string }
  | { type: 'cost'; tokensIn: number; tokensOut: number; usd: number }
  | { type: 'artifact'; kind: 'pr' | 'file' | 'link' | 'report'; title: string; url?: string; meta?: unknown }
  | { type: 'error'; message: string; fatal?: boolean };
```

Поток: `adapter.run()` → события пишутся в `run_events` (seq по порядку) и публикуются в Realtime →
UI подписывается на `run_events` по `run_id` и рисует живой лог.

Оркестратор (воркер) отвечает за: создание контейнера, передачу контекста, лимиты, запись событий,
обновление статуса `task_runs`/`tasks`, создание approval при внешнем действии.

## 7. Жизненный цикл запуска (Фаза 1)

1. Пользователь (или автоматизация) создаёт запуск по задаче.
2. Воркер ставит job в pg-boss (`run.execute`).
3. Оркестратор: берёт задачу+проект+агента, готовит `RunContext`, создаёт ветку, поднимает контейнер.
4. Адаптер стримит `RunEvent` → `run_events` + Realtime.
5. При попытке внешнего действия — событие `waiting_approval` + запись в `approvals`, запуск ждёт.
6. По завершении — статус, итоговая стоимость в `cost_ledger`, артефакты (PR/ссылки), запись в `audit_log`.
7. При превышении лимита (время/деньги/шаги) или нажатии «Остановить» — `AbortSignal` → статус `stopped`.

## 8. Безопасность

- **Секреты:** шифруются AES-256-GCM (ключ `ENCRYPTION_KEY`, 32 байта, base64). В БД хранятся
  только `encrypted_value` + `nonce`. Расшифровка — только в воркере/серверном коде.
- **RLS:** на каждой таблице, политика по membership в workspace.
- **Prompt injection:** входящие из каналов помечаются как недоверенные; агент-читатель не имеет
  инструментов отправки; внешние действия — только через approvals.
- **Изоляция кода:** Docker-контейнер на запуск, без доступа к секретам хоста, отдельная ветка,
  запрет push в `main` на уровне логики оркестратора и (позже) правил репозитория.
- **Лимиты:** `maxMinutes`, `maxUsd`, `maxSteps` на запуск; дневной бюджет агента.
- **Журнал:** `audit_log` append-only.
- **2FA:** TOTP через Supabase Auth MFA.

## 9. Интерфейс (оболочка)

- **Десктоп:** левая навигация (разделы) · центральная рабочая область · правая панель (контекст).
- **Мобильный:** нижняя панель навигации, рабочая область на весь экран, контекст — шторка/экран.
- **Темы:** тёмная по умолчанию, светлая — переключатель. CSS-переменные, класс `dark` на `<html>`.
- **i18n:** русский основной (`ru`), английский второй (`en`). Словари в `apps/web/messages/`.
- **⌘K:** командная палитра (поиск/навигация/быстрые действия).
- **Пустые состояния будущих модулей:** явная заглушка «Появится в фазе N» (не молчаливый пустой экран).

## 10. Наблюдаемость и эксплуатация

- `audit_log` — бизнес-действия.
- `run_events` — технический лог запуска агента.
- `cost_ledger` — расходы.
- Health endpoint воркера (фаза 1+).
- Бэкапы БД — средствами Supabase + экспорт (фаза 6).

## 11. Решения по фазе 0 (что реально сделано)

- Monorepo pnpm+Turborepo со всеми пакетами-каркасами.
- Полная Drizzle-схема всех таблиц продукта + SQL-миграция с RLS-политиками и индексами.
- Вход через Supabase Auth (email+пароль) + enrolment/verify TOTP (MFA).
- Оболочка: левая навигация, рабочая область, правая панель; мобильная нижняя навигация.
- Тёмная/светлая тема, переключатель, сохранение в профиле/локально.
- i18n ru/en, переключатель.
- Проекты и задачи: CRUD, Kanban с перетаскиванием статусов.
- ⌘K командная палитра.
- Журнал действий (просмотр) + запись событий при действиях фазы 0.
- Будущие разделы — пустые состояния с номером фазы.
