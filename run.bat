@echo off
rem One-command launcher (Windows). Installs dependencies on first run, then starts
rem GitScribe in development mode. Use "run.bat --built" for the production build.
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is required ^(v20 or newer^): https://nodejs.org & exit /b 1)
if not exist node_modules call npm install
if "%~1"=="--built" (call npm start) else (call npm run dev)
