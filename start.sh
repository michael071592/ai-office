#!/bin/bash
set -e
cd "$(dirname "$0")"

echo ""
echo "========================================="
echo "   Atrium — запуск"
echo "========================================="
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[ОШИБКА] Node.js не найден."
  echo "Установите Node.js LTS с https://nodejs.org и запустите скрипт снова."
  exit 1
fi

echo "[OK] Node.js найден: $(node -v)"

if ! command -v pnpm >/dev/null 2>&1; then
  echo "[..] Устанавливаю pnpm..."
  npm install -g pnpm@9.15.4
fi

echo "[OK] pnpm найден: $(pnpm -v)"

if [ ! -f "apps/web/.env.local" ]; then
  echo "[..] Создаю apps/web/.env.local из .env.example..."
  cp .env.example apps/web/.env.local
  echo "[OK] Файл создан. Заполните ключи Supabase в apps/web/.env.local (см. НАЧНИ_ЗДЕСЬ.md)."
else
  echo "[OK] apps/web/.env.local уже есть."
fi

if [ ! -d "node_modules" ]; then
  echo "[..] Устанавливаю зависимости (первый запуск)..."
  pnpm install
else
  echo "[OK] Зависимости уже установлены."
fi

echo ""
echo "Atrium запущен: http://localhost:3000"
echo "Остановка: Ctrl+C"
echo ""

# Попытка открыть браузер (Linux)
(sleep 3 && (xdg-open "http://localhost:3000" >/dev/null 2>&1 || sensible-browser "http://localhost:3000" >/dev/null 2>&1 || true)) &

pnpm dev
