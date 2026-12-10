# Jalankan media-api di laptop ini (IP residensial) lalu buka tunnel publik
# lewat cloudflared — supaya musik bisa diekstrak dari IP rumah, bukan datacenter.
#
# Prasyarat satu kali:
#   winget install --id=Cloudflare.cloudflared
# Lalu jalankan dari folder mana pun:
#   powershell -ExecutionPolicy Bypass -File .\media-api\scripts\tunnel.ps1
#
# Setelah URL tunnel muncul (https://xxxx.trycloudflare.com):
#   - set MEDIA_API_URL ke URL itu di web/.env.local dan di Vercel (project web),
#   - laptop harus tetap menyala selama tunnel dipakai dari HP.
# Token dibaca dari web/.env.local dan tidak pernah dicetak.

$ErrorActionPreference = "Stop"

if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
  throw "cloudflared belum terpasang. Install dulu: winget install --id=Cloudflare.cloudflared"
}

$mediaApi = Split-Path $PSScriptRoot -Parent
$workspace = Split-Path $mediaApi -Parent

$envFile = Join-Path $workspace "web\.env.local"
if (-not (Test-Path $envFile)) { throw "web/.env.local tidak ditemukan: $envFile" }
$tokenLine = Get-Content $envFile | Where-Object { $_ -match '^MEDIA_API_TOKEN=' } | Select-Object -First 1
if (-not $tokenLine) { throw "MEDIA_API_TOKEN tidak ditemukan di web/.env.local" }
$env:MEDIA_API_TOKEN = ($tokenLine -split '=', 2)[1].Trim().Trim('"').Trim("'")
$env:PORT = "8787"
$env:APP_ORIGIN = "https://altairs-workspace.vercel.app"

Push-Location $mediaApi
try {
  npm run build
  if ($LASTEXITCODE -ne 0) { throw "Build media-api gagal (npm run build)." }
} finally {
  Pop-Location
}

Write-Host "Menjalankan media-api di port 8787..."
$server = Start-Process -FilePath "node" -ArgumentList "dist/index.js" -WorkingDirectory $mediaApi -PassThru
Start-Sleep -Seconds 3

try {
  $health = Invoke-RestMethod -Uri "http://localhost:8787/health" -TimeoutSec 10 -ErrorAction Stop
  Write-Host "media-api sehat: ok=$($health.ok)"
} catch {
  Stop-Process $server -ErrorAction SilentlyContinue
  throw "media-api tidak menjawab di http://localhost:8787 — periksa output server di atas."
}

Write-Host ""
Write-Host "Salin URL tunnel di bawah ke MEDIA_API_URL (web/.env.local + Vercel project web)."
Write-Host "Biarkan jendela ini terbuka selama memakai musik dari HP. Tekan Ctrl+C untuk berhenti."
Write-Host ""

try {
  cloudflared tunnel --url http://localhost:8787
} finally {
  Stop-Process $server -ErrorAction SilentlyContinue
  Write-Host "media-api dihentikan."
}
