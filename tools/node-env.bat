@echo off
if exist ".runtime\node\node.exe" set "PATH=%CD%\.runtime\node;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
    echo Installez Node.js 24 ou 26 LTS, puis relancez cette commande.
    exit /b 1
)
node -e "process.exit(process.versions.node.match(/^(24|26)\./) ? 0 : 1)"
if errorlevel 1 (
    echo Node.js 24 ou 26 LTS est requis.
    exit /b 1
)
exit /b 0
