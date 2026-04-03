$ErrorActionPreference = "Stop"

$root = "c:\Users\Anis sankar V\Desktop\project vaudit"
$backendDir = Join-Path $root "vaudit_test_case_3_version"

Write-Host "Starting backend (optional)..." -ForegroundColor Cyan

$python = Get-Command python -ErrorAction SilentlyContinue
$pip = Get-Command pip -ErrorAction SilentlyContinue

if ($python -and $pip) {
  # Install deps if missing (best-effort).
  & $pip install -r (Join-Path $backendDir "requirements.txt") 2>$null | Out-Null
  & $pip install fastapi uvicorn python-multipart 2>$null | Out-Null

  $p = Start-Process -FilePath "python" -ArgumentList "app.py" -WorkingDirectory $backendDir -PassThru
  Write-Host "Backend started (PID: $($p.Id))."
  Start-Sleep -Seconds 2
} else {
  Write-Host "Python/pip not found. Frontend will still run using mock fallback." -ForegroundColor Yellow
}

Write-Host "Starting Next.js frontend..." -ForegroundColor Cyan

Set-Location $root
& npm install
& npm run dev

