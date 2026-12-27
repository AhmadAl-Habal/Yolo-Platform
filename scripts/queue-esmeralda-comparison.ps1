param(
    [Parameter(Mandatory = $true)][int]$SantuProcessId,
    [Parameter(Mandatory = $true)][string]$SantuRun
)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$python = Join-Path $projectRoot 'ai\.venv\Scripts\python.exe'
$env:PYTHONPATH = Join-Path $projectRoot 'ai\src'
$env:PYTHONUTF8 = '1'
$env:WANDB_DISABLED = 'true'
$env:COMET_DISABLE_AUTO_LOGGING = '1'
Write-Output "Waiting for Santu process $SantuProcessId."
Wait-Process -Id $SantuProcessId -ErrorAction SilentlyContinue
$record = Join-Path $projectRoot "storage\files\runs\$SantuRun\run.json"
if (Test-Path -LiteralPath $record) {
    $state = (Get-Content -LiteralPath $record -Raw | ConvertFrom-Json).state
    Write-Output "Santu recorded state: $state. Review its logs and evaluation artifacts."
} else { Write-Output 'Santu run metadata was unavailable.' }
Write-Output 'Starting the separate Esmeralda run; its validation and test remain separate.'
& $python -u 'scripts/train-vehicle-comparison.py' --dataset 'storage/files/datasets/vehicle-comparison/esmeralda/data.yaml' --name esmeralda --batch 4 --epochs 50
if ($LASTEXITCODE -ne 0) { throw "Esmeralda exited with code $LASTEXITCODE; see this log." }
