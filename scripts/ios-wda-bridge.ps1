param(
  [int]$Port = 8100,
  [string]$WdaBundleId = "com.facebook.WebDriverAgentRunner.xctrunner"
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "==============================================================" -ForegroundColor White
Write-Host "  PHONE COMMANDER - iOS 17..27 WDA BRIDGE (pymobiledevice3)" -ForegroundColor White
Write-Host "==============================================================" -ForegroundColor White

$py = Get-Command python -ErrorAction SilentlyContinue
if (-not $py) { $py = Get-Command python3 -ErrorAction SilentlyContinue }
if (-not $py) {
  Write-Host "[!] Chua tim thay Python trong PATH." -ForegroundColor Yellow
  Write-Host "    Cai Python 3.10+ roi chay: pip install -U pymobiledevice3"
  exit 1
}

$hasPmd3 = & $py.Source -m pymobiledevice3 version 2>$null
if ($LASTEXITCODE -ne 0) {
  Write-Host "[!] Chua cai pymobiledevice3." -ForegroundColor Yellow
  Write-Host "    Chay lenh sau de cai:" -ForegroundColor Cyan
  Write-Host "    pip install -U pymobiledevice3" -ForegroundColor White
  Write-Host ""
  Write-Host "    (Neu chi muon test giao dien dieu khien chuot iPhone khong can may that:"
  Write-Host "     chay 'npm run mock:wda' trong 1 terminal khac!)"
  exit 1
}

Write-Host "[OK] pymobiledevice3: $hasPmd3" -ForegroundColor Green
Write-Host "[*] Dang quet iPhone cam USB..." -ForegroundColor Cyan
& $py.Source -m pymobiledevice3 usbmux list

Write-Host ""
Write-Host "[*] Dang mo cong forward WDA: 127.0.0.1:$Port -> iPhone:$Port" -ForegroundColor Cyan
Write-Host "    Luu y cho iOS 17..27:" -ForegroundColor Yellow
Write-Host "    1. Bat Developer Mode tren iPhone (Cai dat -> Quyen rieng tu -> Che do nha phat trien)."
Write-Host "    2. Neu WDA chua chay tren iPhone, mo 1 terminal Admin chay: python -m pymobiledevice3 remote tunneld"
Write-Host "       sau do chay WDA bang: python -m pymobiledevice3 developer dvt xcuitest $WdaBundleId"
Write-Host "    3. Sau khi cong :$Port mo, vao Dashboard -> Thiet bi -> Ket noi iPhone -> Them cong $Port."
Write-Host ""

& $py.Source -m pymobiledevice3 usbmux forward $Port $Port
