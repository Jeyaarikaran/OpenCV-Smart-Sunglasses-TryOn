# OCTO VISION V3.0 — Windows Environment Setup Script
$ErrorActionPreference = "Stop"

function Invoke-Checked {
    param(
        [string]$Label,
        [scriptblock]$Command
    )
    & $Command
    if ($LASTEXITCODE -ne 0) {
        throw "$Label failed with exit code $LASTEXITCODE."
    }
}

$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

Write-Host "=== OCTO VISION V3.0 Setup ===" -ForegroundColor Cyan

# 1. Verify or create Python .venv without relying on Windows Store python alias
$VenvPython = Join-Path $RepoRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    Write-Host "Creating Python virtual environment via py launcher..." -ForegroundColor Yellow
    if (Get-Command py -ErrorAction SilentlyContinue) {
        Invoke-Checked "Create .venv" { py -m venv .venv }
    } else {
        throw "Python virtual environment (.venv) missing and 'py' launcher not found in PATH."
    }
}

Invoke-Checked "Python version check" { & $VenvPython --version }
Write-Host "Installing Python backend & CV engine dependencies..." -ForegroundColor Cyan
Invoke-Checked "pip upgrade" { & $VenvPython -m pip install --upgrade pip }
Invoke-Checked "Backend Python dependencies" { & $VenvPython -m pip install -r (Join-Path $RepoRoot "backend\requirements.txt") }

# 2. Verify Node.js / npm and install frontend packages
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw "npm was not found in PATH. Install Node.js 22+ from https://nodejs.org/"
}
Write-Host "Node version: $(node -v) | npm version: $(npm -v)" -ForegroundColor Gray

Push-Location (Join-Path $RepoRoot "frontend")
try {
    Write-Host "Installing frontend dependencies..." -ForegroundColor Cyan
    Invoke-Checked "Frontend npm install" { npm install }
} finally {
    Pop-Location
}

# 3. Generate eyewear SVG assets, download MediaPipe task model + copy local WASM
Write-Host "Generating eyewear SVG assets and thumbnails..." -ForegroundColor Cyan
Invoke-Checked "Asset generation" { & $VenvPython (Join-Path $RepoRoot "scripts\generate_assets.py") }

Write-Host "Downloading official MediaPipe Face Landmarker model & local WASM..." -ForegroundColor Cyan
Invoke-Checked "Model & WASM setup" { & $VenvPython (Join-Path $RepoRoot "scripts\download_models.py") }

Write-Host "Validating asset catalog integrity..." -ForegroundColor Cyan
Invoke-Checked "Asset validation" { & $VenvPython (Join-Path $RepoRoot "scripts\validate_assets.py") }

Write-Host "Setup complete! Run .\scripts\start.ps1 to launch OCTO VISION V3.0." -ForegroundColor Green
