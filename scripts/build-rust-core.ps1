$ErrorActionPreference = 'Stop'
$rustRoot = "D:\WIN\2026\Seminar\.tools\rust"
$env:RUSTUP_HOME = "$rustRoot\rustup"
$env:CARGO_HOME = "$rustRoot\cargo"
$env:Path = "$env:CARGO_HOME\bin;$rustRoot\llvm-mingw\bin;" + $env:Path

cargo build --release --target x86_64-pc-windows-gnullvm --manifest-path rust-core/Cargo.toml
New-Item -ItemType Directory -Force "rust-core\bin" | Out-Null
Copy-Item "rust-core\target\x86_64-pc-windows-gnullvm\release\phone-commander-core.exe" "rust-core\bin\phone-commander-core.exe" -Force
Write-Output "Built rust-core\bin\phone-commander-core.exe successfully."
