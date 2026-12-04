param([switch]$Initialize)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$signer = Join-Path $PSScriptRoot 'sign-desktop-update.cjs'
$keyRing = Join-Path $root 'output/agent-update-signing.dpapi'
$publicPath = Join-Path $root 'desktop/update-key.cjs'

if ($Initialize) {
  if ((Test-Path -LiteralPath $keyRing) -or (Test-Path -LiteralPath $publicPath)) {
    throw 'Agent update signing keys already exist. Keep the existing keys for installed Agents.'
  }
  $pair = node.exe $signer --generate | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0 -or !$pair.privateKey -or !$pair.publicKey) { throw 'Key generation failed.' }
  $protected = ConvertFrom-SecureString -SecureString (ConvertTo-SecureString -String $pair.privateKey -AsPlainText -Force)
  $protected | Set-Content -LiteralPath $keyRing -Encoding ascii
  ('module.exports = ' + (ConvertTo-Json -InputObject $pair.publicKey -Compress) + ';') |
    Set-Content -LiteralPath $publicPath -Encoding ascii
  'Agent update signing key saved for the current Windows account.'
  exit
}

$protected = (Get-Content -LiteralPath $keyRing -Raw).Trim() | ConvertTo-SecureString
$credential = [System.Net.NetworkCredential]::new('', $protected)
$credential.Password | node.exe $signer
exit $LASTEXITCODE
