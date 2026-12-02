@echo off
setlocal
cd /d "%~dp0"
call tools\node-env.bat || exit /b 1
if not exist ".build\apps\server\cli.js" (
    echo Lancez INSTALL.bat pour compiler Perigee.
    exit /b 1
)
node .build\apps\server\cli.js serve --open
exit /b %errorlevel%
