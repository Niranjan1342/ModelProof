# ModelProof Automated Test Runner
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  MODELPROOF AUTOMATED TEST SUITE EXECUTION" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

# 1. Hardhat Smart Contract Tests
Write-Host "`n[1/2] Running Hardhat Smart Contract Unit Tests..." -ForegroundColor Yellow
Set-Location contracts
npx hardhat test
if ($LASTEXITCODE -ne 0) {
    Write-Host "Smart contract tests failed!" -ForegroundColor Red
    Set-Location ..
    exit 1
}
Set-Location ..

# 2. FastAPI Backend & Security Scenarios
Write-Host "`n[2/2] Running Backend API & Security Scenarios (Pytest)..." -ForegroundColor Yellow
Set-Location backend
.\.venv\Scripts\pytest tests/ -v
if ($LASTEXITCODE -ne 0) {
    Write-Host "Backend tests failed!" -ForegroundColor Red
    Set-Location ..
    exit 1
}
Set-Location ..

Write-Host "`n============================================================" -ForegroundColor Green
Write-Host "  ALL TESTS PASSED SUCCESSFULLY! (100% VERIFIED)" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
