@echo off
setlocal
if "%~1"=="" (
    echo Glissez une sauvegarde .sqlite3 sur RESTORE.bat ou passez son chemin.
    exit /b 2
)
set "PERIGEE_SOURCE=%~f1"
cd /d "%~dp0"
call tools\node-env.bat || exit /b 1
node .build\apps\server\cli.js restore "%PERIGEE_SOURCE%"
exit /b %errorlevel%
