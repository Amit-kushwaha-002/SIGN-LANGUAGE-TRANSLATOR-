<#
.SYNOPSIS
    Setup SignBridge AI local development environment on Windows PowerShell.
#>
$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $RepoRoot

Write-Host "== SignBridge AI Setup ==" -ForegroundColor Cyan

# Locate Python 3.10 or 3.11
$PythonExe = $null
foreach ($candidate in @(
    "C:\Users\$env:USERNAME\AppData\Local\Programs\Python\Python311\python.exe",
    "C:\Users\$env:USERNAME\AppData\Local\Programs\Python\Python310\python.exe",
    "python"
)) {
    if (Get-Command $candidate -ErrorAction SilentlyContinue) {
        $PythonExe = $candidate
        break
    }
}
if (-not $PythonExe) {
    throw "Python 3.10 or 3.11 is required. Please install Python and re-run."
}
Write-Host "Using Python: $PythonExe"

if (-not (Test-Path "backend\.venv\Scripts\python.exe")) {
    Write-Host "Creating backend virtual environment..."
    & $PythonExe -m venv --system-site-packages backend\.venv
}

Write-Host "Installing backend dependencies..."
& "backend\.venv\Scripts\python.exe" -m pip install -r backend\requirements.txt

Write-Host "Installing frontend dependencies..."
Push-Location frontend
npm install
Pop-Location

New-Item -ItemType Directory -Force -Path "frontend\public\mediapipe\wasm", "frontend\public\models", "models" | Out-Null
Copy-Item -Path "frontend\node_modules\@mediapipe\tasks-vision\wasm\*" -Destination "frontend\public\mediapipe\wasm\" -Force

if ((Test-Path "models\hand_landmarker.task") -and (-not (Test-Path "frontend\public\models\hand_landmarker.task"))) {
    Copy-Item "models\hand_landmarker.task" "frontend\public\models\hand_landmarker.task" -Force
}

if (-not (Test-Path ".env") -and (Test-Path ".env.example")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Created .env from .env.example"
}

Write-Host "Setup complete. Run .\scripts\start-dev.ps1 to start frontend and backend." -ForegroundColor Green
