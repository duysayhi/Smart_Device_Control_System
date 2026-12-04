[CmdletBinding()]
param(
    [string]$IdentityName,
    [string]$Publisher,
    [string]$PublisherDisplayName,
    [string]$DisplayName = 'Phone Commander',
    [string]$Version = '1.0.0.0',
    [string]$PayloadVersion = '0.1.1',
    [string]$MakeAppxPath,
    [switch]$LocalTest
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$dist = Join-Path $root 'dist'
if ($LocalTest) {
    if ($IdentityName -or $Publisher -or $PublisherDisplayName) { throw 'Do not set Store identity fields with -LocalTest.' }
    $IdentityName = 'PhoneCommander.LocalTest'
    $Publisher = 'CN=Phone Commander Local Test'
    $PublisherDisplayName = 'Phone Commander Local Test'
}
if ($IdentityName -notmatch '^[A-Za-z0-9][A-Za-z0-9.-]{2,49}$' -or
    $Publisher -notmatch '^CN=[^\r\n]+$' -or [string]::IsNullOrWhiteSpace($PublisherDisplayName) -or
    [string]::IsNullOrWhiteSpace($DisplayName)) {
    throw 'Supply the Name, Publisher and Publisher display name from Partner Center, or pass -LocalTest.'
}
if ($PayloadVersion -notmatch '^\d+\.\d+\.\d+$' -or $Version -notmatch '^[1-9]\d{0,4}\.\d{1,5}\.\d{1,5}\.0$' -or
    @($Version.Split('.') | Where-Object { [int]$_ -gt 65535 }).Count) {
    throw 'The MSIX version must use the format major.minor.build.0 with valid Store version fields.'
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing
if (!$MakeAppxPath) {
    $sdk = Join-Path (Split-Path $root -Parent) '.tools/windows-sdk-signing/10.0.28000.2957'
    $MakeAppxPath = Join-Path $sdk 'makeappx.exe'
    $sdkFiles = @(
        'makeappx.exe', 'appxpackaging.dll', 'appxsip.dll', 'opcservices.dll',
        'Microsoft.Windows.Build.Appx.AppxPackaging.dll.manifest',
        'Microsoft.Windows.Build.Appx.AppxSip.dll.manifest',
        'Microsoft.Windows.Build.Appx.OpcServices.dll.manifest'
    )
    $tools = [IO.Compression.ZipFile]::OpenRead((Join-Path $sdk 'Microsoft.Windows.SDK.BuildTools.nupkg'))
    try {
        foreach ($name in $sdkFiles) {
            $target = Join-Path $sdk $name
            if (!(Test-Path -LiteralPath $target -PathType Leaf)) {
                $entry = @($tools.Entries | Where-Object { $_.FullName -match ('/x64/' + [regex]::Escape($name) + '$') })
                if ($entry.Count -ne 1) { throw "Windows SDK package is missing a unique x64 file for $name." }
                [IO.Compression.ZipFileExtensions]::ExtractToFile($entry[0], $target, $false)
            }
            if ($name.EndsWith('.dll') -and (Get-AuthenticodeSignature -LiteralPath $target).Status -ne 'Valid') {
                throw "Windows SDK dependency $name has an invalid signature."
            }
        }
    } finally {
        $tools.Dispose()
    }
}
$MakeAppxPath = (Resolve-Path -LiteralPath $MakeAppxPath).Path
$toolSignature = Get-AuthenticodeSignature -LiteralPath $MakeAppxPath
if ($toolSignature.Status -ne 'Valid' -or $toolSignature.SignerCertificate.Subject -notmatch 'Microsoft Corporation') {
    throw 'MakeAppx must have a valid Microsoft Authenticode signature.'
}

$suffix = if ($LocalTest) { '-QA' } else { '' }
$output = Join-Path $dist "Phone-Commander-$Version-Windows-x64$suffix.msix"
if (Test-Path -LiteralPath $output) { throw "MSIX already exists at $output. Use a new package version." }
$payloadZip = Join-Path $dist "Phone-Commander-$PayloadVersion-Windows-x64.zip"
$checksum = ((Get-Content -LiteralPath "$payloadZip.sha256" -Raw).Trim() -split '\s+')[0]
if ($checksum -notmatch '^[a-fA-F0-9]{64}$' -or (Get-FileHash -LiteralPath $payloadZip -Algorithm SHA256).Hash -ne $checksum) {
    throw 'Windows payload SHA-256 does not match its build manifest.'
}

$payloadArchive = [IO.Compression.ZipFile]::OpenRead($payloadZip)
try {
    foreach ($entry in $payloadArchive.Entries) {
        $path = $entry.FullName
        if (!$path.StartsWith('Phone Commander/') -or $path -match '\\|(?:^|/)\.\.(?:/|$)|(?:^|/)\.env[^/]*(?:/|$)|\.(?:jks|keystore|pfx|p12)$') {
            throw 'Unexpected path or private configuration in Windows payload.'
        }
    }
} finally { $payloadArchive.Dispose() }

$workspace = Join-Path $dist ('.pc-msix-' + [guid]::NewGuid().ToString('n'))
New-Item -ItemType Directory -Path $workspace | Out-Null
& tar.exe -xf $payloadZip -C $workspace
if ($LASTEXITCODE -ne 0) { throw 'Failed to expand Windows payload.' }
$payload = Join-Path $workspace 'Phone Commander'
$shell = Join-Path $payload 'resources/app'
foreach ($file in @('Phone Commander.exe', 'resources/phone-commander-server/server.js', 'resources/android-tools/adb.exe', 'resources/android-tools/scrcpy.exe')) {
    if (!(Test-Path -LiteralPath (Join-Path $payload $file) -PathType Leaf)) { throw "Windows payload is missing $file." }
}
foreach ($file in @('main.cjs','package.json','settings-preload.cjs','setup.css','setup.html','setup.js','startup.html','dashboard.css')) {
    Copy-Item -LiteralPath (Join-Path $root "desktop/$file") -Destination (Join-Path $shell $file)
}
$demoSource = Join-Path $root 'public/fleet-demo.html'
Copy-Item -LiteralPath $demoSource -Destination (Join-Path $payload 'resources/phone-commander-server/public/fleet-demo.html')
$demoHash = (Get-FileHash -LiteralPath $demoSource -Algorithm SHA256).Hash
$utf8 = [System.Text.UTF8Encoding]::new($false)
$runtimeId = ($checksum.Substring(0,8) + $demoHash.Substring(0,8)).ToLowerInvariant()
[IO.File]::WriteAllText((Join-Path $shell 'msix-runtime.json'), (@{id=$runtimeId} | ConvertTo-Json -Compress), $utf8)

$assets = Join-Path $payload 'Assets'
New-Item -ItemType Directory -Path $assets | Out-Null
$icon = [System.Drawing.Icon]::new((Join-Path $root 'app/favicon.ico'), 64, 64)
try {
    foreach ($asset in @{StoreLogo=50; Square44x44Logo=44; Square150x150Logo=150}.GetEnumerator()) {
        $edge = $asset.Value
        $bitmap = [System.Drawing.Bitmap]::new($edge, $edge)
        $canvas = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $canvas.Clear([System.Drawing.Color]::Transparent)
            $canvas.DrawIcon($icon, [System.Drawing.Rectangle]::new(0,0,$edge,$edge))
            $bitmap.Save((Join-Path $assets ($asset.Key + '.png')), [System.Drawing.Imaging.ImageFormat]::Png)
        } finally { $canvas.Dispose(); $bitmap.Dispose() }
    }
} finally { $icon.Dispose() }

$safePublisher = [Security.SecurityElement]::Escape($Publisher)
$safePublisherName = [Security.SecurityElement]::Escape($PublisherDisplayName)
$safeName = [Security.SecurityElement]::Escape($DisplayName)
$manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
         xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
         xmlns:uap10="http://schemas.microsoft.com/appx/manifest/uap/windows10/10"
         xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
         IgnorableNamespaces="uap uap10 rescap">
  <Identity Name="$IdentityName" Publisher="$safePublisher" Version="$Version" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>$safeName</DisplayName>
    <PublisherDisplayName>$safePublisherName</PublisherDisplayName>
    <Description>Phone Commander on Windows</Description>
    <Logo>Assets\StoreLogo.png</Logo>
  </Properties>
  <Resources><Resource Language="vi-VN" /></Resources>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Applications>
    <Application Id="PhoneCommander" Executable="Phone Commander.exe"
                 uap10:RuntimeBehavior="packagedClassicApp" uap10:TrustLevel="mediumIL">
      <uap:VisualElements DisplayName="$safeName" Description="Phone Commander on Windows"
                          BackgroundColor="transparent" Square44x44Logo="Assets\Square44x44Logo.png"
                          Square150x150Logo="Assets\Square150x150Logo.png" />
    </Application>
  </Applications>
  <Capabilities><rescap:Capability Name="runFullTrust" /></Capabilities>
</Package>
"@
[IO.File]::WriteAllText((Join-Path $payload 'AppxManifest.xml'), $manifest, $utf8)

$candidate = Join-Path $workspace 'Phone-Commander.msix'
$buildLog = Join-Path $workspace 'makeappx.log'
$errorLog = Join-Path $workspace 'makeappx-error.log'
$arguments = 'pack /d "' + $payload + '" /p "' + $candidate + '" /h SHA256'
$pack = Start-Process -FilePath $MakeAppxPath -ArgumentList $arguments -WindowStyle Hidden -PassThru -Wait `
    -RedirectStandardOutput $buildLog -RedirectStandardError $errorLog
if ($pack.ExitCode -ne 0 -or !(Test-Path -LiteralPath $candidate -PathType Leaf)) {
    Get-Content -LiteralPath $buildLog,$errorLog -Tail 12
    throw "MakeAppx validation failed. See build inputs at $workspace."
}
Move-Item -LiteralPath $candidate -Destination $output
$sha256 = (Get-FileHash -LiteralPath $output -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText("$output.sha256", "$sha256  $([IO.Path]::GetFileName($output))`n", $utf8)
[pscustomobject]@{msix=$output;identity=$IdentityName;localTest=[bool]$LocalTest;sha256=$sha256;payload=$payload} | ConvertTo-Json -Compress
