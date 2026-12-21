param(
    [ValidateSet('train', 'resume')][string]$Mode = 'train',
    [int]$Epochs = 50,
    [ValidateSet('yolo11n', 'yolo11s')][string]$Architecture = 'yolo11n',
    [string]$Checkpoint = ''
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) { throw "Missing Python environment: $python" }
$dataset = Join-Path $projectRoot 'storage\files\datasets\construction-ppe-v1\data.yaml'
$storageRoot = Join-Path $projectRoot 'storage\files\datasets'
$runsRoot = Join-Path $projectRoot 'storage\files\runs'
New-Item -ItemType Directory -Path $runsRoot -Force | Out-Null
$log = Join-Path $runsRoot ("console-{0}-{1}.log" -f $Mode, (Get-Date -Format 'yyyyMMdd-HHmmss'))
$env:PYTHONUTF8 = '1'
$env:PYTHONPATH = Join-Path $PSScriptRoot 'src'
$env:WANDB_DISABLED = 'true'
$env:COMET_DISABLE_AUTO_LOGGING = '1'
$env:CUBLAS_WORKSPACE_CONFIG = ':4096:8'

if ($Mode -eq 'resume') {
    if (-not $Checkpoint) { throw 'Pass -Checkpoint with an existing weights\last.pt path.' }
    $arguments = @('-m', 'localvision_ai.cli', 'resume', '--checkpoint', $Checkpoint)
} else {
    if (-not (Test-Path -LiteralPath $dataset)) { throw "Missing dataset: $dataset" }
    $arguments = @('-m', 'localvision_ai.cli', 'train', '--data', $dataset,
        '--storage-root', $storageRoot, '--runs-root', $runsRoot,
        '--architecture', $Architecture, '--epochs', "$Epochs", '--imgsz', '640',
        '--batch', '8', '--workers', '2', '--device', 'cuda', '--patience', '15', '--seed', '42')
}

Write-Host "Training log: $log"
Push-Location $projectRoot
try {
    & $python @arguments *> $log
    if ($LASTEXITCODE -ne 0) { throw "Training failed with exit code $LASTEXITCODE. See $log" }
    Write-Host "Training completed. Log: $log"
} finally {
    Pop-Location
}
