param()

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) {
  throw "Create ai\.venv with Python 3.11 before running this script."
}

$logDirectory = Join-Path $projectRoot 'storage\files\reports'
New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
$logPath = Join-Path $logDirectory ('cuda-install-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.log')
$env:PIP_DEFAULT_TIMEOUT = '120'
$env:PIP_RETRIES = '10'
$env:PYTHONUTF8 = '1'
$env:PIP_PROGRESS_BAR = 'on'

function Invoke-Python([string[]]$CommandArgs) {
  & $python @CommandArgs 2>&1 | Tee-Object -FilePath $logPath -Append
  if ($LASTEXITCODE -ne 0) { throw "Python command failed with exit code $LASTEXITCODE. See $logPath" }
}

Write-Host "Installation log: $logPath"
Write-Host 'pip uses its normal persistent cache; rerunning this script reuses completed downloads.'
Invoke-Python @((Join-Path $PSScriptRoot 'install-profile.py'), 'cuda')
