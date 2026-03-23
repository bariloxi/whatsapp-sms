@echo off
TITLE WhatsappSMS - INICIAR TUDO
cd /d "%~dp0"

echo.
echo ===========================================
echo INICIANDO WHATSAPPSMS (SERVIDOR + SITE)
echo ===========================================
echo.

start cmd /k "INICIAR_WSMS_SERVIDOR.bat"
start cmd /k "INICIAR_WSMS_SITE.bat"

echo.
echo TUDO INICIADO! Pode minimizar estas janelas.
echo.
pause
