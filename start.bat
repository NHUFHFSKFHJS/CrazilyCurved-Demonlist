@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 18 or newer first.
  pause
  exit /b 1
)
echo Starting CrazilyCurved Demonlist...
echo Open http://localhost:3000 in your browser.
node server.cjs
pause
