@echo off
TITLE WhatsApp Notifier - SERVIDOR
cd /d "%~dp0"

echo.
echo ===========================================
echo LIMPANDO PROCESSOS ANTIGOS...
echo (Isso evita o erro de "browser already running")
taskkill /F /IM chrome.exe /T >nul 2>&1
taskkill /F /IM msedge.exe /T >nul 2>&1
echo ===========================================

echo.
echo ===========================================
echo DESEJA VER O NAVEGADOR DO WHATSAPP?
echo [1] Sim (Melhor se o QR Code nao aparecer)
echo [2] Nao (Fica em segundo plano)
echo ===========================================
set /p choice="Escolha (1 ou 2): "

if "%choice%"=="1" (
    set HEADLESS=false
    echo Iniciando com navegador VISIVEL...
) else (
    set HEADLESS=true
    echo Iniciando em segundo plano...
)

node server.js
pause
