param(
    [string]$RepoPath = "E:\AI-Photo-Editor",
    [string]$ReferencePath = "E:\RITM-Reference",
    [int]$Port = 8011
)
$ErrorActionPreference = 'Stop'
$py = Join-Path $ReferencePath '.venv\Scripts\python.exe'
$worker = Join-Path $RepoPath 'ai-runner\tools\ritm\ritm_n4_worker.py'
$checkpoint = Join-Path $RepoPath 'ai-runner\weights\ritm\hrnet18_cocolvis_itermask_3p.pth'
$envFile = Join-Path $RepoPath 'ai-runner\.env'
foreach ($file in @($py,$worker,$checkpoint)) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing: $file" }
}
$token = [Environment]::GetEnvironmentVariable('AI_RUNNER_TOKEN')
if ([string]::IsNullOrWhiteSpace($token) -and (Test-Path $envFile)) {
    $line = Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^\s*AI_RUNNER_TOKEN\s*=' } | Select-Object -Last 1
    if ($null -ne $line) { $token = ($line -replace '^\s*AI_RUNNER_TOKEN\s*=\s*', '').Trim().Trim('"').Trim("'") }
}
if ([string]::IsNullOrWhiteSpace($token)) { throw 'AI_RUNNER_TOKEN empty. Define the same secret that ai-runner uses.' }
if ($Port -lt 1024 -or $Port -gt 65535) { throw 'Port must be 1024..65535' }
$env:AI_RITM_TOKEN = $token
$env:AI_RITM_PORT = "$Port"
$env:AI_RITM_CHECKPOINT = $checkpoint
# Prevent an old extra PYTHONPATH pointing to ai-runner from shadowing reference imports.
$env:PYTHONPATH = $ReferencePath
Write-Host "[RITM] Starting on 127.0.0.1:$Port. Keep this terminal open." -ForegroundColor Cyan
Push-Location $ReferencePath
try { & $py $worker; if ($LASTEXITCODE -ne 0) { throw "Worker exited with $LASTEXITCODE" } }
finally { Pop-Location; Remove-Item Env:AI_RITM_TOKEN -ErrorAction SilentlyContinue }
