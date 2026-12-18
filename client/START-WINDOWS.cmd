@echo off
setlocal
cd /d "%~dp0"
if not exist package.json goto missing
where node >nul 2>&1
if errorlevel 1 goto node
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 goto node
if exist node_modules\.bin\vite.cmd goto ready
call npm ci
if errorlevel 1 goto error
:ready
echo Open the local address printed below. Leave this window open for monitoring.
call npm start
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
