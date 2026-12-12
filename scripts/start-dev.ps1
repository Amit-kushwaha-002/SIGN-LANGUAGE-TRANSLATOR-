<#
.SYNOPSIS
    Start SignBridge AI backend (FastAPI) and frontend (Vite) locally on Windows.
#>
$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $RepoRoot

function Clear-PortListener([int]$Port) {
    $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    foreach ($c in $conns) {
        if ($c.OwningProcess -and $c.OwningProcess -ne 0) {
            Write-Host "Stopping existing listener on port $Port (PID $($c.OwningProcess))..." -ForegroundColor Yellow
            Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
        }
    }
}

Clear-PortListener -Port 8000
Clear-PortListener -Port 5173

$VenvPython = Join-Path $RepoRoot "backend\.venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    throw "Backend virtualenv missing. Run .\scripts\setup.ps1 first."
}

$env:KERAS_HOME = Join-Path $RepoRoot ".keras_cache"

Write-Host "Starting FastAPI backend on http://localhost:8000 ..." -ForegroundColor Cyan
$BackendProc = Start-Process -FilePath $VenvPython `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--app-dir", "backend", "--host", "0.0.0.0", "--port", "8000" `
    -WorkingDirectory $RepoRoot `
    -PassThru `
    -WindowStyle Hidden

Write-Host "Starting Vite frontend on http://localhost:5173 ..." -ForegroundColor Cyan
$FrontendProc = Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c", "npm run dev -- --port 5173 --strictPort" `
    -WorkingDirectory (Join-Path $RepoRoot "frontend") `
    -PassThru `
    -WindowStyle Hidden

$PidFile = Join-Path $RepoRoot ".dev-pids.json"
@{
    backend_pid = $BackendProc.Id
    frontend_pid = $FrontendProc.Id
    started_at = (Get-Date).ToString("o")
} | ConvertTo-Json | Set-Content -Path $PidFile -Encoding UTF8

Start-Sleep -Seconds 3

try {
    $Health = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -TimeoutSec 5
    Write-Host "Backend Health: $($Health.status) | DB: $($Health.database)" -ForegroundColor Green
} catch {
    Write-Warning "Backend did not respond within 3s yet; it may still be initializing."
}

Write-Host "Frontend URL : http://localhost:5173" -ForegroundColor Green
Write-Host "Backend URL  : http://localhost:8000" -ForegroundColor Green
Write-Host "API Docs URL : http://localhost:8000/docs" -ForegroundColor Green
Write-Host "Run .\scripts\stop-dev.ps1 to stop both services."
