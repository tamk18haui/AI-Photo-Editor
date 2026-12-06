[CmdletBinding()]
param([string]$Backup = '', [string]$TorchIndex = 'https://download.pytorch.org/whl/cpu', [switch]$SkipFrontend, [switch]$SkipBackend, [switch]$LegacyX4Fast, [string]$MobileSAMZip = '')
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Runner = Join-Path $Root 'ai-runner'
if ($MobileSAMZip) { $MobileSAMZip = (Resolve-Path -LiteralPath $MobileSAMZip).Path }
function Run-Native { param([string]$Exe, [string[]]$Arguments) & $Exe @Arguments; if ($LASTEXITCODE -ne 0) { throw "$Exe failed: $LASTEXITCODE" } }
Push-Location $Root
try {
    Run-Native 'git' @('lfs','pull')
    $Py = Join-Path $Runner '.venv\Scripts\python.exe'
    if (-not (Test-Path $Py)) { Run-Native 'py' @('-3.11','-m','venv',(Join-Path $Runner '.venv')) }
    Run-Native $Py @('-c','import sys; assert sys.version_info[:2]==(3,11), sys.version')
    # If supplied, use the tested versions of selected dependencies from the BACKUP interpreter.
    # This does not copy the virtual environment or arbitrary editable packages.
    $Constraint = @()
    if ($Backup) {
        $OldPy = Join-Path $Backup 'ai-runner\.venv\Scripts\python.exe'
        if (Test-Path $OldPy) {
            $Pins = & $OldPy -c "from importlib.metadata import version; names=['torch','torchvision','transformers','timm','numpy','safetensors','einops','kornia','basicsr','gfpgan','facexlib','realesrgan','mediapipe','onnxruntime','pillow','opencv-python-headless','openvino']; import importlib.metadata as m; d={i.metadata['Name'].lower().replace('_','-'):i.version for i in m.distributions()}; print('\n'.join(n+'=='+d[n] for n in names if n in d))"
            if ($LASTEXITCODE -ne 0) { throw 'Could not read tested package versions' }
            $PinFile = Join-Path $Runner 'weights\hybrid_v4\constraints-local.txt'
            New-Item -ItemType Directory -Force (Split-Path $PinFile) | Out-Null
            # CUDA installs select matching wheels independently, not the CPU pin.
            if ($TorchIndex -notmatch '/cpu/?$') { $Pins = $Pins | Where-Object { $_ -notmatch '^torch(vision)?==' } }
            $Pins | Set-Content -Encoding ascii $PinFile
            $Constraint = @('-c',$PinFile)
        }
    }
    Run-Native $Py (@('-m','pip','install','torch','torchvision','--index-url',$TorchIndex)+$Constraint)
    Push-Location $Runner
    try {
        $DepsArgs = @((Join-Path $PSScriptRoot 'install-model-deps.py'),'--runner',$Runner)
        if ($MobileSAMZip) { $DepsArgs += @('--archive',$MobileSAMZip) }
        if ($Constraint.Count -gt 0) { $DepsArgs += @('--constraint',$Constraint[1]) }
        Run-Native $Py $DepsArgs
        Run-Native $Py @('-m','pip','check')
        Run-Native $Py @('-c','from mobile_sam import SamPredictor, sam_model_registry; assert "vit_t" in sam_model_registry')
        $AssetArgs = @('-m','core.hybrid_assets'); if ($Backup) { $AssetArgs += @('--backup',$Backup) }; if ($LegacyX4Fast) { $AssetArgs += '--legacy-x4-fast' }
        Run-Native $Py $AssetArgs
        Run-Native $Py @('-m','pytest','-q','tests/test_hybrid_runtime_v4.py','tests/test_smart_selection_prompts.py','tests/test_makeup_pro_v2.py','tests/test_makeup_live_v3.py','tests/test_makeup_hybrid_v3.py')
        Run-Native $Py @('-c','from core.hybrid_runtime import configure,hardware; import json; configure(); print(json.dumps(hardware(),indent=2))')
        $Freeze = & $Py -m pip freeze
        $Freeze | Set-Content -Encoding ascii (Join-Path $Runner 'weights\hybrid_v4\pip-freeze.txt')
    } finally { Pop-Location }
    if (-not $SkipFrontend) { Push-Location (Join-Path $Root 'frontend'); try { Run-Native 'npm.cmd' @('ci'); Run-Native 'npm.cmd' @('run','build') } finally { Pop-Location } }
    if (-not $SkipBackend) { Push-Location (Join-Path $Root 'backend'); try { Run-Native '.\mvnw.cmd' @('-DskipTests','compile') } finally { Pop-Location } }
    foreach ($Part in @('backend','ai-runner')) {
        if (-not (Test-Path (Join-Path $Root "$Part\.env"))) { Write-Warning "Missing $Part\.env; configure manually from .env.example before starting" }
    }
    Write-Host 'Setup completed. No database reset. Run Prepare-Runtime.ps1 next.'
} finally { Pop-Location }
