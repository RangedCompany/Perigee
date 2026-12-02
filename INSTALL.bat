@echo off
setlocal
cd /d "%~dp0"
call tools\node-env.bat || exit /b 1
call npm ci --no-audit --no-fund || exit /b 1
call npm run build || exit /b 1
call npm test || exit /b 1
echo Installation terminee. Ouvrez START.bat pour jouer.
