param([string]$RepoPath = "E:\AI-Photo-Editor")
$ErrorActionPreference = 'Stop'
$selection = Join-Path $RepoPath 'ai-runner\processors\selection.py'
$backupsDir = Join-Path $RepoPath 'ai-runner\tools\ritm\backups'
$backups = @(Get-ChildItem -LiteralPath $backupsDir -Filter 'selection_*.py' -File | Sort-Object Name -Descending)
if ($backups.Count -eq 0) { throw 'No selection backup found; refusing to overwrite anything.' }
$current = Get-Content -LiteralPath $selection -Raw
if (-not $current.Contains('# N4_RITM_BRUSH_FULL_INTEGRATION_V1')) { throw 'selection.py no longer matches this patch; manual review required.' }
Copy-Item -LiteralPath $backups[0].FullName -Destination $selection -Force
Write-Host '[OK] Reverted N4 selection.py; RITM helper remains unused. SAM remains available.' -ForegroundColor Green
