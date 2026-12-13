<#
.SYNOPSIS
    Starts both the FastAPI backend (:8000) and Next.js frontend (:3000) for local development.
#>
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"

Write-Host "Starting Route 53 Clone development servers..." -ForegroundColor Cyan

$BackendJob = Start-Job -ScriptBlock {
    param($Dir)
    Set-Location $Dir
    & (Join-Path $Dir ".venv\Scripts\python.exe") -m uvicorn app.main:app --reload --port 8000
} -ArgumentList $BackendDir

try {
    Set-Location $FrontendDir
    npm run dev
}
finally {
    Stop-Job $BackendJob -ErrorAction SilentlyContinue
    Remove-Job $BackendJob -ErrorAction SilentlyContinue
}
