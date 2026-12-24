@echo off
rem Double-click to run the family match server. Close this window to stop it.
title Fight Soccer family server
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed, or Windows cannot find it.
  echo Get the LTS version from nodejs.org, install it, then double-click this file again.
  pause
  exit /b 1
)
node server\server.js --lan %*
if errorlevel 1 (
  echo.
  echo The server stopped with a problem. The message above says why.
  pause
)
