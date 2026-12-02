@echo off
setlocal
cd /d "%~dp0"
call tools\node-env.bat || exit /b 1
node .build\apps\server\cli.js backup
exit /b %errorlevel%
