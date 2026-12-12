# Atrium

Личный онлайн-офис для ИИ-агентов. Один центр, где живут агенты, проекты, задачи, каналы и одобрения.

> Статус: **Фаза 0 (Фундамент)** — каркас, схема БД, вход с 2FA, проекты/задачи (Kanban), ⌘K, журнал.

## 👉 Если вы не программист — начните отсюда

Откройте файл **[НАЧНИ_ЗДЕСЬ.md](./НАЧНИ_ЗДЕСЬ.md)** — там простая инструкция, как запустить Atrium одним двойным кликом.

**Быстрый запуск (если Node.js уже установлен):**
- **Mac:** дважды кликните `start-mac.command`
- **Windows:** дважды кликните `start-windows.bat`
- **Linux:** запустите `./start.sh`

После запуска откройте http://localhost:3000

---

## Документация

- [`НАЧНИ_ЗДЕСЬ.md`](./НАЧНИ_ЗДЕСЬ.md) — простая инструкция запуска (для не-программистов)
- [`docs/PLAN.md`](docs/PLAN.md) — продукт и модули
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — архитектура, схема БД, контракт агента, безопасность
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — фазы и критерии готовности
- [`CLAUDE.md`](CLAUDE.md) — правила для разработки

## Стек

pnpm + Turborepo · Next.js (App Router, TypeScript, Tailwind) · Supabase (Postgres, Auth+MFA, Storage, Realtime, pgvector) · Drizzle ORM · Node.js worker (pg-boss).

## Быстрый старт (технически)

### 1. Зависимости

```bash
pnpm install
```

### 2. Переменные окружения

```bash
cp .env.example apps/web/.env.local
```

Заполните `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_ANON_KEY` из настроек вашего Supabase-проекта.

### 3. База данных

Примените миграцию к вашему Supabase-проекту:

- откройте Supabase Dashboard → SQL Editor;
- вставьте содержимое `supabase/migrations/00001_init.sql` и выполните.

### 4. Запуск

```bash
pnpm dev
```

Откройте [http://localhost:3000](http://localhost:3000).

## Команды

| Команда | Что делает |
|---|---|
| `pnpm dev` | Запуск web в dev-режиме |
| `pnpm build` | Production-сборка |
| `pnpm lint` | Линт |
| `pnpm typecheck` | Проверка типов |
| `pnpm test` | Тесты |
| `pnpm format` | Форматирование |

## Структура

```
apps/web        — интерфейс (Next.js)
apps/worker     — фоновый воркер (фаза 1+)
packages/shared — типы, схема БД, контракт адаптера
packages/ui     — UI-компоненты
packages/mcp    — MCP-сервер Atrium (фаза 4)
supabase/       — SQL-миграции
docs/           — документация
```

## Деплой на Vercel

1. Импортируйте репозиторий в Vercel.
2. Установите **Root Directory** = `apps/web`.
3. Добавьте env-переменные `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Деплой. После деплоя добавьте URL в Supabase Auth → URL Configuration (Site URL + Redirect URLs).

Подробности — в [НАЧНИ_ЗДЕСЬ.md](./НАЧНИ_ЗДЕСЬ.md).

## Лицензия

Пока не определена (приватный проект).
