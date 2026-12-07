param([switch]$Backend,[switch]$Frontend)
$ErrorActionPreference='Stop'; $Root=Split-Path -Parent $PSScriptRoot
Push-Location (Join-Path $Root 'ai-runner')
try { $env:AI_V4_RUNTIME='off'; & .\.venv\Scripts\python.exe -m pytest -q tests; if($LASTEXITCODE){throw 'Runner tests failed'} } finally {Pop-Location}
if($Backend){Push-Location (Join-Path $Root 'backend'); try { & .\mvnw.cmd test; if($LASTEXITCODE){throw 'Backend tests failed'} } finally {Pop-Location}}
if($Frontend){Push-Location (Join-Path $Root 'frontend'); try { & npm.cmd run build; if($LASTEXITCODE){throw 'Frontend build failed'} } finally {Pop-Location}}
