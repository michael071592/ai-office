#!/bin/bash
set -e

# Переходим в папку, где лежит этот файл
cd "$(dirname "$0")"

echo ""
echo "========================================="
echo "   Atrium — запуск"
echo "========================================="
echo ""

# Проверка Node.js
if ! command -v node >/dev/null 2>&1; then
  echo "[ОШИБКА] Node.js не найден."
  echo ""
  echo "Что сделать:"
  echo "1. Откройте сайт https://nodejs.org"
  echo "2. Скачайте LTS-версию (зелёная кнопка)"
  echo "3. Установите её как обычную программу"
  echo "4. Закройте это окно и запустите start-mac.command ещё раз"
  echo ""
  read -p "Нажмите Enter, чтобы закрыть..."
  exit 1
fi

echo "[OK] Node.js найден: $(node -v)"

# Проверка/установка pnpm
if ! command -v pnpm >/dev/null 2>&1; then
  echo "[..] Устанавливаю pnpm (менеджер пакетов)..."
  npm install -g pnpm@9.15.4
fi

echo "[OK] pnpm найден: $(pnpm -v)"

# Создаём .env.local если его нет
if [ ! -f "apps/web/.env.local" ]; then
  echo "[..] Создаю файл настроек apps/web/.env.local из примера..."
  cp .env.example apps/web/.env.local
  echo "[OK] Файл apps/web/.env.local создан."
  echo ""
  echo "ВАЖНО: чтобы приложение полноценно работало (вход, база данных),"
  echo "нужно заполнить ключи Supabase в файле apps/web/.env.local."
  echo "Как это сделать — написано в файле НАЧНИ_ЗДЕСЬ.md"
  echo ""
else
  echo "[OK] Файл настроек apps/web/.env.local уже есть."
fi

# Установка зависимостей (только если нужно)
if [ ! -d "node_modules" ]; then
  echo "[..] Устанавливаю зависимости (первый запуск, это может занять пару минут)..."
  pnpm install
else
  echo "[OK] Зависимости уже установлены."
fi

echo ""
echo "========================================="
echo "  Запускаю Atrium..."
echo "  Откройте в браузере: http://localhost:3000"
echo "========================================="
echo ""
echo "Чтобы остановить — закройте это окно или нажмите Ctrl+C."
echo ""

# Открываем браузер через пару секунд (в фоне)
(sleep 3 && open "http://localhost:3000") &

# Запуск
pnpm dev
