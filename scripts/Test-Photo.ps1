param([Parameter(Mandatory=$true)][string]$Photo,[double]$X=.5,[double]$Y=.5,[int]$MaxSide=512,[switch]$LegacyX4,[switch]$FixedNoise,[switch]$LamaROI,[ValidateSet('auto','off','cpu','gpu')][string]$Runtime='auto')
$ErrorActionPreference='Stop'; $Photo=(Resolve-Path -LiteralPath $Photo).Path
$env:AI_V4_RUNTIME=$Runtime; $env:AI_V4_GFPGAN_FIXED_NOISE=if($FixedNoise){'1'}else{'0'}; $env:AI_V4_LAMA_ROI=if($LamaROI){'1'}else{'0'}
Push-Location (Join-Path (Split-Path -Parent $PSScriptRoot) 'ai-runner')
try { $A=@('-m','tools.hybrid_smoke','--photo',$Photo,'--x',"$X",'--y',"$Y",'--max-side',"$MaxSide"); if($LegacyX4){$A+='--legacy-x4'}; & .\.venv\Scripts\python.exe @A; if($LASTEXITCODE){throw 'Photo smoke failed; read summary.json and output images'} } finally { Pop-Location }
