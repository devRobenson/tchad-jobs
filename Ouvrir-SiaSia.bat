@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est introuvable. Installez Node.js 22.13 ou une version plus recente.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm est introuvable. Reinstallez Node.js en incluant npm.
  pause
  exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
  echo Installation des dependances du projet...
  call npm install
  if errorlevel 1 (
    echo L'installation a echoue.
    pause
    exit /b 1
  )
)

start "SiaSia - serveur" cmd /k "cd /d ""%~dp0"" && npm run dev"
powershell -NoProfile -Command "$deadline=(Get-Date).AddSeconds(60); do { try { $r=Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:5173' -TimeoutSec 2; if ($r.StatusCode -eq 200) { Start-Process 'http://127.0.0.1:5173'; exit 0 } } catch { }; Start-Sleep -Seconds 1 } while ((Get-Date) -lt $deadline); exit 1"
if errorlevel 1 (
  echo Le serveur n'a pas demarre. Consultez la fenetre du serveur pour voir l'erreur.
  pause
  exit /b 1
)
