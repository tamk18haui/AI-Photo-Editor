$ErrorActionPreference='Stop'
Push-Location (Join-Path (Split-Path -Parent $PSScriptRoot) 'ai-runner')
try { & .\.venv\Scripts\python.exe -c 'from core.hybrid_runtime import hardware,hardware_id,native_device; import json; print(json.dumps(hardware(),indent=2)); print(hardware_id()); print(native_device())'; if($LASTEXITCODE){throw 'Hardware check failed'} } finally {Pop-Location}
