<#
.SYNOPSIS
    Stop SignBridge AI local development processes.
#>
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$PidFile = Join-Path $RepoRoot ".dev-pids.json"

if (Test-Path $PidFile) {
    $info = Get-Content $PidFile -Raw | ConvertFrom-Json
    foreach ($procId in @($info.backend_pid, $info.frontend_pid)) {
        if ($procId) {
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
        }
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

foreach ($port in @(8000, 5173)) {
    $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    foreach ($c in $conns) {
        if ($c.OwningProcess -and $c.OwningProcess -ne 0) {
            Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
        }
    }
}

Write-Host "Stopped SignBridge AI backend and frontend processes." -ForegroundColor Green
