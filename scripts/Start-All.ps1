[CmdletBinding()]
param([ValidateSet('auto','cpu','gpu','off')][string]$Runtime='auto',[int]$Threads=4,[switch]$FixedNoise,[switch]$LamaROI,[ValidateRange(1,65535)][int]$BackendPort=8080)
$ErrorActionPreference='Stop'
$Root=Split-Path -Parent $PSScriptRoot
$Runner=Join-Path $Root 'ai-runner'; $Backend=Join-Path $Root 'backend'; $Frontend=Join-Path $Root 'frontend'
foreach ($f in @((Join-Path $Runner '.env'),(Join-Path $Backend '.env'),(Join-Path $Runner '.venv\Scripts\python.exe'))) { if (-not (Test-Path $f)) { throw "Missing: $f" } }
if ($BackendPort -in @(8010,5173)) { throw "BackendPort must differ from 8010 and 5173" }
foreach ($Port in @(8010,$BackendPort,5173)) { if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { throw "Port $Port already in use; stop existing instance first" } }
$env:AI_V4_RUNTIME=$Runtime; $env:AI_V4_THREADS="$Threads"; $env:AI_V4_GFPGAN_FIXED_NOISE=if($FixedNoise){'1'}else{'0'}; $env:AI_V4_LAMA_ROI=if($LamaROI){'1'}else{'0'}
$env:SERVER_PORT="$BackendPort"; $env:AI_RUNNER_PORT='8010'
$env:VITE_BACKEND_PROXY_TARGET="http://127.0.0.1:$BackendPort"
Start-Process powershell.exe -WorkingDirectory $Runner -ArgumentList '-NoExit','-NoProfile','-Command','& .\.venv\Scripts\python.exe run.py'
Start-Process powershell.exe -WorkingDirectory $Backend -ArgumentList '-NoExit','-NoProfile','-Command','& .\mvnw.cmd spring-boot:run'
Start-Process powershell.exe -WorkingDirectory $Frontend -ArgumentList '-NoExit','-NoProfile','-Command','npm.cmd run dev -- --port 5173 --strictPort'
Write-Host 'Started 3 terminal processes. Check startup logs and http://127.0.0.1:8010/health. MySQL and cloud/API credentials must already be configured.'
