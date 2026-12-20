@echo off
setlocal
cd /d "%~dp0"
if not exist package.json goto missing
where node >nul 2>&1
if errorlevel 1 goto node
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 goto node
if not exist frontend\package.json goto missing
if not exist backend\package.json goto missing
if not exist frontend\node_modules\.bin\vite.cmd goto install
if exist backend\node_modules\.bin\tsx.cmd goto ready
:install
call npm run setup
if errorlevel 1 goto error
:ready
echo Open the local address printed below. Leave this window open for monitoring.
call npm run full
if errorlevel 1 goto error
exit /b 0
:node
echo Install Node.js 22.13 or newer from nodejs.org and reopen this file.
goto error
:missing
echo Extract the whole ZIP first. This file and package.json must be in the same folder.
:error
pause
exit /b 1
