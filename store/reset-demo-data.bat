@echo off
title Travelgate store - reset demo data
cd /d "%~dp0"
echo This deletes the store database and creates it again with the catalog, test accounts and sample data.
pause
if not exist node_modules call npm install --no-fund --no-audit
start "" http://localhost:3100/
node --no-warnings server.js --reset
pause
