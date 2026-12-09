# OCTO VISION V3.0 — Automated Validation Script
param(
    [switch]$RunE2E
)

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
$VenvPython = Join-Path $RepoRoot ".venv\Scripts\python.exe"
Set-Location $RepoRoot

Write-Host "=== 1. Validating Eyewear Catalog & Assets ===" -ForegroundColor Cyan
Invoke-Checked "Asset generation" { & $VenvPython (Join-Path $RepoRoot "scripts\generate_assets.py") }
Invoke-Checked "Asset validation" { & $VenvPython (Join-Path $RepoRoot "scripts\validate_assets.py") }

Write-Host "=== 2. Running Python Unit & API Integration Tests (pytest) ===" -ForegroundColor Cyan
Invoke-Checked "pytest suite" { & $VenvPython -m pytest -q test_sunglasses.py tests/test_engine.py backend/tests/test_api.py }

Push-Location (Join-Path $RepoRoot "frontend")
try {
    Write-Host "=== 3. Running Frontend ESLint ===" -ForegroundColor Cyan
    Invoke-Checked "ESLint" { npm run lint }

    Write-Host "=== 4. Running Frontend Unit Tests (Vitest) ===" -ForegroundColor Cyan
    Invoke-Checked "Vitest" { npm run test }

    Write-Host "=== 5. Building Production TypeScript + Vite Bundle ===" -ForegroundColor Cyan
    Invoke-Checked "Production build" { npm run build }

    if ($RunE2E) {
        Write-Host "=== 6. Running Playwright E2E Suite ===" -ForegroundColor Cyan
        Invoke-Checked "Playwright E2E" { npm run test:e2e }
    }
} finally {
    Pop-Location
}

Write-Host "All validation checks completed successfully!" -ForegroundColor Green
