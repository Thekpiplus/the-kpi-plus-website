@echo off
:: Right-click → Run as administrator
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0reset-local-mysql-root.ps1"
echo.
echo Exit code: %ERRORLEVEL%
pause
