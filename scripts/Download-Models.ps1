param([string]$Backup='', [switch]$LegacyX4Fast)
$ErrorActionPreference='Stop'
$Root=Split-Path -Parent $PSScriptRoot
Push-Location $Root
try { git lfs pull; if ($LASTEXITCODE) { throw 'git lfs pull failed' } } finally { Pop-Location }
Push-Location (Join-Path $Root 'ai-runner')
try { $A=@('-m','core.hybrid_assets'); if ($Backup) {$A+=@('--backup',$Backup)}; if ($LegacyX4Fast){$A+='--legacy-x4-fast'}; & .\.venv\Scripts\python.exe @A; if ($LASTEXITCODE) {throw 'Asset setup failed'} } finally { Pop-Location }
