[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Photo, [string]$Backup='', [string[]]$Models=@('esr_x2','birefnet_full','gfpgan_fixed','face_parsing','mobilesam_encoder','lama','retinaface','parsenet'), [int]$Threads=4, [int]$Repeat=5, [int]$EsrSize=144, [int]$LamaHeight=512, [int]$LamaWidth=512)
$ErrorActionPreference='Stop'
$Root=Split-Path -Parent $PSScriptRoot
$Runner=Join-Path $Root 'ai-runner'
$Py=Join-Path $Runner '.venv\Scripts\python.exe'
$Photo=(Resolve-Path -LiteralPath $Photo).Path
$ArgsList=@('-m','tools.hybrid_prepare','--photo',$Photo,'--threads',"$Threads",'--repeat',"$Repeat",'--esr-size',"$EsrSize",'--lama-height',"$LamaHeight",'--lama-width',"$LamaWidth",'--models')+$Models
if ($Backup) { $ArgsList+=@('--reuse-backup',(Resolve-Path -LiteralPath $Backup).Path) }
Push-Location $Runner
try { & $Py @ArgsList; if ($LASTEXITCODE -ne 0) { throw 'One or more graphs failed. Read summary.json; unverified graphs are not enabled.' } } finally { Pop-Location }
