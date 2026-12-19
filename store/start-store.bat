@echo off
title Travelgate E-Business store
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install Node.js 22 LTS or newer from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing packages for the first time...
  call npm install --no-fund --no-audit
)
start "" http://localhost:3100/
node --no-warnings server.js
pause
