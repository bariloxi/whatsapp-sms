@echo off
TITLE Gerador de Acesso - Rifa Notifier
cd /d "%~dp0"
node scripts/generate_token.js
pause
