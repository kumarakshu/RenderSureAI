# RenderSure AI — Safe Local Windows Startup Script
# Preserves existing .env and existing SQLite databases. Never deletes data automatically.

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  RenderSure AI — Local Startup & Health Check" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Check Node.js and npm
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $nodeCmd -or -not $npmCmd) {
  Write-Host "[ERROR] Node.js and npm are required. Install Node.js 20+ and retry." -ForegroundColor Red
  exit 1
}
$nodeVer = & node -v
$npmVer = & npm -v
Write-Host "[OK] Node.js $nodeVer | npm $npmVer" -ForegroundColor Green

# 2. Check dependencies
if (-not (Test-Path "node_modules")) {
  Write-Host "[INFO] node_modules not found. Installing dependencies via npm install..." -ForegroundColor Yellow
  & npm install
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} else {
  Write-Host "[OK] node_modules present." -ForegroundColor Green
}

# 3. Check environment configuration (never overwrite existing .env)
if (-not (Test-Path ".env")) {
  if (Test-Path ".env.example") {
    Copy-Item ".env.example" ".env"
    Write-Host "[INFO] Created .env from .env.example (Offline Demo Mode default)." -ForegroundColor Yellow
  } else {
    Write-Host "[WARN] Neither .env nor .env.example found." -ForegroundColor Yellow
  }
} else {
  Write-Host "[OK] Existing .env preserved." -ForegroundColor Green
}

# Guard against accidental live Stripe keys in .env
$envLines = Get-Content ".env" -ErrorAction SilentlyContinue
if ($envLines -match "sk_live_|pk_live_|rk_live_|STRIPE_MODE\s*=\s*['""]?live") {
  Write-Host "[ERROR] Live Stripe credentials detected in .env. RenderSure AI forbids live keys." -ForegroundColor Red
  exit 1
}

if (($envLines -join "`n") -match "STRIPE_SECRET_KEY\s*=\s*['""]?sk_test_") {
  Write-Host "[MODE] Stripe Test Mode keys detected (test-only; never real money)." -ForegroundColor Cyan
} else {
  Write-Host "[MODE] Offline Demo Mode active (zero external Stripe credentials required)." -ForegroundColor Cyan
}

# 4. Prisma Client & Safe Forward-Only Migrations
Write-Host "[INFO] Generating Prisma Client..." -ForegroundColor Gray
& npx prisma generate
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (-not (Test-Path "data")) {
  New-Item -ItemType Directory -Path "data" | Out-Null
}

$dbExisted = Test-Path "data\rendersure.db"
Write-Host "[INFO] Applying SQLite migrations safely..." -ForegroundColor Gray
& npx prisma migrate deploy
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 5. Idempotent Demo Seed (safe: upserts demo accounts/clusters without wiping existing rows)
if (-not $dbExisted) {
  Write-Host "[INFO] Fresh database initialized; running idempotent demo seed..." -ForegroundColor Yellow
  & npm run db:seed
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} else {
  Write-Host "[OK] Existing data/rendersure.db preserved (run 'npm run db:seed' manually if needed)." -ForegroundColor Green
}

# 6. Display local endpoints & warnings
Write-Host ""
Write-Host "--------------------------------------------------" -ForegroundColor DarkGray
Write-Host "  Local URL:        http://localhost:3000" -ForegroundColor Green
Write-Host "  Demo Credentials: see docs/DEMO_CREDENTIALS.md" -ForegroundColor White
Write-Host "  Notice:           GPU compute is locally simulated." -ForegroundColor Yellow
Write-Host "--------------------------------------------------" -ForegroundColor DarkGray
Write-Host ""

# 7. Start Next.js Dev Server
& npm run dev
