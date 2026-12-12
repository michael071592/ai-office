@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo.
echo =========================================
echo    Atrium - запуск
echo =========================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ОШИБКА] Node.js не найден.
  echo.
  echo Что сделать:
  echo 1. Откройте сайт https://nodejs.org
  echo 2. Скачайте LTS-версию ^(зелёная кнопка^)
  echo 3. Установите её как обычную программу
  echo 4. Закройте это окно и запустите start-windows.bat ещё раз
  echo.
  pause
  exit /b 1
)

for /f "tokens=*" %%i in ('node -v') do set NODEVER=%%i
echo [OK] Node.js найден: %NODEVER%

where pnpm >nul 2>nul
if %errorlevel% neq 0 (
  echo [..] Устанавливаю pnpm ^(менеджер пакетов^)...
  call npm install -g pnpm@9.15.4
)

for /f "tokens=*" %%i in ('pnpm -v') do set PNPMVER=%%i
echo [OK] pnpm найден: %PNPMVER%

if not exist "apps\web\.env.local" (
  echo [..] Создаю файл настроек apps\web\.env.local из примера...
  copy ".env.example" "apps\web\.env.local" >nul
  echo [OK] Файл apps\web\.env.local создан.
  echo.
  echo ВАЖНО: чтобы приложение полноценно работало ^(вход, база данных^),
  echo нужно заполнить ключи Supabase в файле apps\web\.env.local.
  echo Как это сделать - написано в файле НАЧНИ_ЗДЕСЬ.md
  echo.
) else (
  echo [OK] Файл настроек apps\web\.env.local уже есть.
)

if not exist "node_modules" (
  echo [..] Устанавливаю зависимости ^(первый запуск, это может занять пару минут^)...
  call pnpm install
) else (
  echo [OK] Зависимости уже установлены.
)

echo.
echo =========================================
echo   Запускаю Atrium...
echo   Откройте в браузере: http://localhost:3000
echo =========================================
echo.
echo Чтобы остановить - закройте это окно или нажмите Ctrl+C.
echo.

start "" "http://localhost:3000"
call pnpm dev

pause
